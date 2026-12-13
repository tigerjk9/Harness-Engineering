#!/usr/bin/env bash
# harness-checkpoint.sh — Level 2 자기 복구: git stash 기반 체크포인트 & 롤백
#
# 사용법:
#   bash .claude/hooks/harness-checkpoint.sh checkpoint [label]
#   bash .claude/hooks/harness-checkpoint.sh restore [--force]
#   bash .claude/hooks/harness-checkpoint.sh list
#   bash .claude/hooks/harness-checkpoint.sh clear
#
# 하네스 엔지니어링 Level 2 자기 복구:
#   Level 1: 오류 컨텍스트 확인 후 재시도 (execution-loop)
#   Level 2: 마지막 체크포인트로 롤백 → 다른 전략으로 재시도 ← 이 스크립트
#
# 권장 사용 시점:
#   - edu-harness 단계 3 (BUILD) 시작 전
#   - 3개 이상 파일에 영향을 미치는 변경 전
#   - execution-loop 시작 전

CMD=${1:-list}
LABEL=${2:-"checkpoint-$(date +%H%M%S)"}
CHECKPOINT_FILE=".harness-checkpoint"
DATE=$(date '+%Y-%m-%d %H:%M:%S')
FORCE=false
for _a in "$@"; do [ "$_a" = "--force" ] && FORCE=true; done

# 메타데이터 형식: "날짜 | stash 커밋 SHA | 라벨"
# (구 버전은 SHA 대신 stash@{N} 위치를 저장했음 — 복원 시 라벨로 찾음)
trim() { sed 's/^[[:space:]]*//; s/[[:space:]]*$//'; }

case "$CMD" in

  checkpoint)
    # 변경 사항이 있는지 확인
    CHANGES=$(git status --porcelain 2>/dev/null | wc -l | tr -d ' ')

    if [ "$CHANGES" -eq 0 ]; then
      echo "  ℹ️  harness-checkpoint: 변경 사항 없음 — 체크포인트 생성 불필요"
      exit 0
    fi

    # git stash에 저장
    STASH_MSG="harness-checkpoint: $LABEL ($DATE)"
    BEFORE_SHA=$(git rev-parse -q --verify refs/stash 2>/dev/null)
    git stash push -u -m "$STASH_MSG" 2>/dev/null
    STASH_EXIT=$?
    # 위치(stash@{0})가 아닌 커밋 SHA를 저장 — 이후 다른 stash가 생겨도 정확히 찾음
    STASH_SHA=$(git rev-parse -q --verify refs/stash 2>/dev/null)

    if [ $STASH_EXIT -eq 0 ] && [ -n "$STASH_SHA" ] && [ "$STASH_SHA" != "$BEFORE_SHA" ]; then
      # 체크포인트 메타데이터 저장
      echo "$DATE | $STASH_SHA | $LABEL" >> "$CHECKPOINT_FILE"

      echo ""
      echo "  ✅ 체크포인트 저장 완료"
      echo "  📌 라벨: $LABEL"
      echo "  📦 stash: stash@{0} ($(echo "$STASH_SHA" | cut -c1-7))"
      echo "  📋 변경 파일: $CHANGES개"
      echo ""
      echo "  롤백하려면: bash .claude/hooks/harness-checkpoint.sh restore"
    else
      echo "  ❌ 체크포인트 저장 실패 — git stash 오류"
      exit 1
    fi
    ;;

  restore)
    # 마지막 체크포인트 복원
    if [ ! -f "$CHECKPOINT_FILE" ] || [ ! -s "$CHECKPOINT_FILE" ]; then
      echo "  ⚠️  저장된 체크포인트 없음"
      exit 0
    fi

    LAST=$(tail -1 "$CHECKPOINT_FILE")
    LAST_DATE=$(echo "$LAST" | cut -d'|' -f1 | trim)
    LAST_ID=$(echo "$LAST" | cut -d'|' -f2 | tr -d ' ')
    LAST_LABEL=$(echo "$LAST" | cut -d'|' -f3- | trim)

    # 저장된 SHA와 일치하는 현재 stash@{n} 찾기
    case "$LAST_ID" in
      stash@*)
        # 구 형식: stash 메시지(라벨 + 날짜)로 찾기
        LAST_STASH=$(git stash list --format='%gd %gs' 2>/dev/null \
          | grep -F "harness-checkpoint: $LAST_LABEL ($LAST_DATE)" | head -1 | cut -d' ' -f1) ;;
      *)
        LAST_STASH=$(git stash list --format='%gd %H' 2>/dev/null \
          | awk -v sha="$LAST_ID" '$2 == sha { print $1; exit }') ;;
    esac

    echo ""
    echo "  ⏪ 체크포인트 복원 중..."
    echo "  📌 대상: $LAST_LABEL"
    case "$LAST_ID" in
      stash@*) echo "  📦 stash: ${LAST_STASH:-?}" ;;
      *)       echo "  📦 stash: ${LAST_STASH:-?} ($(echo "$LAST_ID" | cut -c1-7))" ;;
    esac
    echo ""

    if [ -z "$LAST_STASH" ]; then
      echo "  ❌ 복원 실패 — 이 체크포인트의 stash를 찾을 수 없습니다"
      echo "  (이미 복원되었거나 git stash drop/clear로 삭제되었을 수 있습니다)"
      echo "  다른 stash를 잘못 복원하지 않도록 중단합니다."
      echo "  수동 확인: git stash list"
      exit 1
    fi

    # 현재 변경사항이 있으면 중단 (--force로 강제 진행 가능)
    CURRENT_CHANGES=$(git status --porcelain 2>/dev/null | wc -l | tr -d ' ')
    if [ "$CURRENT_CHANGES" -gt 0 ]; then
      echo "  ⚠️  현재 $CURRENT_CHANGES개 변경 사항이 있습니다."
      echo "  이 변경사항은 복원 시 유실되거나 충돌할 수 있습니다."
      if ! $FORCE; then
        echo "  복원을 중단합니다. 변경 사항을 커밋하거나 정리한 뒤 다시 실행하세요."
        echo "  그래도 진행하려면: bash .claude/hooks/harness-checkpoint.sh restore --force"
        exit 1
      fi
      echo "  --force 지정 — 그대로 진행합니다."
    fi

    if git stash pop "$LAST_STASH" 2>/dev/null; then
      # 마지막 줄 제거 (python3 없이 — Windows Git Bash 호환)
      sed '$d' "$CHECKPOINT_FILE" > "$CHECKPOINT_FILE.tmp" && mv "$CHECKPOINT_FILE.tmp" "$CHECKPOINT_FILE"
      echo "  ✅ 복원 완료: $LAST_LABEL"
    else
      echo "  ❌ 복원 실패 — git stash pop 오류"
      echo "  수동 확인: git stash list"
      exit 1
    fi
    ;;

  list)
    echo ""
    echo "  📋 하네스 체크포인트 목록"
    echo "  =========================="
    if [ ! -f "$CHECKPOINT_FILE" ] || [ ! -s "$CHECKPOINT_FILE" ]; then
      echo "  (저장된 체크포인트 없음)"
    else
      echo ""
      while IFS= read -r line; do
        echo "  • $line"
      done < "$CHECKPOINT_FILE"
      echo ""
      echo "  git stash 전체 목록: git stash list"
    fi
    echo ""
    ;;

  clear)
    if [ -f "$CHECKPOINT_FILE" ]; then
      rm "$CHECKPOINT_FILE"
      echo "  ✅ 체크포인트 메타데이터 초기화 완료 (git stash는 유지됨)"
    else
      echo "  ℹ️  초기화할 체크포인트 없음"
    fi
    ;;

  *)
    echo "  사용법: bash .claude/hooks/harness-checkpoint.sh [checkpoint|restore|list|clear] [label]"
    echo ""
    echo "  명령:"
    echo "    checkpoint [label]  — 현재 상태를 체크포인트로 저장"
    echo "    restore [--force]   — 마지막 체크포인트로 롤백 (--force: 변경 사항이 있어도 진행)"
    echo "    list                — 체크포인트 목록 표시"
    echo "    clear               — 체크포인트 메타데이터 초기화"
    exit 1
    ;;
esac
