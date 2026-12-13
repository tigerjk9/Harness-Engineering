#!/usr/bin/env bash
# harness-evolve.sh — CLAUDE.md 변경 감지 → HARNESS_CHANGELOG.md 자동 기록
#
# 사용법:
#   bash .claude/hooks/harness-evolve.sh          # pre-commit에서 자동 호출
#   bash .claude/hooks/harness-evolve.sh --manual  # 수동 실행 (git staged 없이도 동작)
#
# 작동 원리:
#   git diff --cached -- CLAUDE.md 으로 staged 변경 추출
#   추가된 줄(+로 시작)에서 첫 번째 의미 있는 규칙 줄을 파싱
#   HARNESS_CHANGELOG.md "## 규칙 추가 이력" 첫 번째 테이블에 자동 추가 (python3 불필요)

MANUAL=false
[ "$1" = "--manual" ] && MANUAL=true

DATE=$(date +%Y-%m-%d)
CHANGELOG="HARNESS_CHANGELOG.md"
TRACK_PATTERN=(CLAUDE.md AGENTS.md docs/*.md .claude/skills/verify/verify.sh)

# 수동 모드: 비교할 이전 커밋이 없으면 (첫 커밋 저장소) 안내 후 종료
if $MANUAL && ! git rev-parse -q --verify HEAD~1 >/dev/null 2>&1; then
  echo "  ℹ️  harness-evolve: 이전 커밋(HEAD~1)이 없어 비교할 변경이 없습니다 — 건너뜀"
  exit 0
fi

# staged 변경 추출 (추가된 줄만, 메타줄 제외)
if $MANUAL; then
  # 수동 모드: 마지막 커밋과 현재 HEAD 비교
  NEW_LINES=$(git diff HEAD~1 -- "${TRACK_PATTERN[@]}" 2>/dev/null \
    | grep "^+" | grep -v "^+++" \
    | grep -v "^+#\|^+---\|^+$\|^+>\|^+ *$" \
    | sed 's/^+//' \
    | grep -v "^[[:space:]]*$" \
    | head -5)
else
  # 자동 모드: staged 변경 감지
  NEW_LINES=$(git diff --cached -- "${TRACK_PATTERN[@]}" 2>/dev/null \
    | grep "^+" | grep -v "^+++" \
    | grep -v "^+#\|^+---\|^+$\|^+>\|^+ *$" \
    | sed 's/^+//' \
    | grep -v "^[[:space:]]*$" \
    | head -5)
fi

# 변경 없으면 종료
if [ -z "$NEW_LINES" ]; then
  exit 0
fi

# 첫 번째 의미 있는 줄을 규칙 요약으로 사용 (80자 이내)
RULE_SUMMARY=$(echo "$NEW_LINES" | head -1 | sed 's/^[[:space:]]*//' | cut -c1-80)
# 마크다운 테이블이 깨지지 않도록 | 를 \| 로 이스케이프
RULE_CELL=$(printf '%s\n' "$RULE_SUMMARY" | sed 's/|/\\|/g')

# 컨텍스트 (호출 출처)
if $MANUAL; then
  CTX="manual harness-evolve"
else
  CTX="pre-commit harness-evolve"
fi

# 변경된 파일 감지
if $MANUAL; then
  CHANGED_FILE=$(git diff HEAD~1 --name-only 2>/dev/null | grep -E "CLAUDE\.md|AGENTS\.md|docs/.*\.md|verify\.sh" | head -1 || echo "CLAUDE.md")
else
  CHANGED_FILE=$(git diff --cached --name-only 2>/dev/null | grep -E "CLAUDE\.md|AGENTS\.md|docs/.*\.md|verify\.sh" | head -1 || echo "CLAUDE.md")
fi
CHANGED_FILE=${CHANGED_FILE:-CLAUDE.md}
ENTRY="| $DATE | $CHANGED_FILE | $RULE_CELL | $CTX |"

# HARNESS_CHANGELOG.md가 없으면 생성
if [ ! -f "$CHANGELOG" ]; then
  cat 2>/dev/null > "$CHANGELOG" << 'EOF'
# HARNESS_CHANGELOG.md — 하네스 진화 기록

> AI가 규칙을 추가할 때마다 자동으로 여기에 기록합니다.
>
> 형식: YYYY-MM-DD | 수정 파일 | 추가된 규칙 | 발견 맥락

---

## 규칙 추가 이력

| 날짜 | 파일 | 추가된 규칙 | 발견 맥락 |
|------|------|------------|-----------|
EOF
fi


# 같은 날짜·파일·규칙 행이 이미 있으면 중복 기록하지 않음
if [ -f "$CHANGELOG" ] && grep -qF "| $DATE | $CHANGED_FILE | $RULE_CELL |" "$CHANGELOG"; then
  echo "  ℹ️  HARNESS_CHANGELOG.md 이미 기록됨 — 건너뜀: $RULE_SUMMARY"
  exit 0
fi

# awk로 "## 규칙 추가 이력" 아래 첫 번째 테이블에 추가 (예시 테이블은 건드리지 않음)
#   - 플레이스홀더 행이 있으면 교체, 없으면 테이블 마지막 행 뒤에 추가
#   - 엔트리는 ENVIRON으로 전달 (awk -v는 \| 같은 이스케이프를 변형함)
TMP_FILE="$CHANGELOG.tmp.$$"
HEADER_ROW="| 날짜 | 파일 | 추가된 규칙 | 발견 맥락 |"
SEP_ROW="|------|------|------------|-----------|"
if [ -f "$CHANGELOG" ] && HE_ENTRY="$ENTRY" HE_HEAD="$HEADER_ROW" HE_SEP="$SEP_ROW" awk '
  BEGIN { e = ENVIRON["HE_ENTRY"]; done = 0; sec = 0; intab = 0 }
  done { print; next }
  /^## 규칙 추가 이력/ { sec = 1; print; next }
  sec && /^\|/ {
    intab = 1
    if (index($0, "(규칙이 추가되면") || index($0, "_(사용자 프로젝트의 첫")) { print e; done = 1; next }
    print; next
  }
  sec && intab { print e; done = 1; print; next }
  sec && /^## / { print ENVIRON["HE_HEAD"]; print ENVIRON["HE_SEP"]; print e; print ""; done = 1; print; next }
  { print }
  END {
    if (!done) {
      if (!sec) { print ""; print "## 규칙 추가 이력"; print "" }
      if (!intab) { print ENVIRON["HE_HEAD"]; print ENVIRON["HE_SEP"] }
      print e
    }
  }
' "$CHANGELOG" > "$TMP_FILE" 2>/dev/null && cat "$TMP_FILE" 2>/dev/null > "$CHANGELOG"; then
  rm -f "$TMP_FILE"
else
  rm -f "$TMP_FILE" 2>/dev/null
  echo "  ❌ HARNESS_CHANGELOG.md 업데이트 실패 — 파일 쓰기 권한/경로를 확인하세요" >&2
  exit 1
fi

echo "  📝 HARNESS_CHANGELOG.md 업데이트: $RULE_SUMMARY ($DATE)"
