#!/usr/bin/env bash
# harness-hook.sh — .claude/settings.json 훅이 부르는 스크립트
#
# 사용법 (settings.json 에서 호출):
#   bash "${CLAUDE_PROJECT_DIR:-.}/.claude/hooks/harness-hook.sh" post-tool   # PostToolUse
#   bash "${CLAUDE_PROJECT_DIR:-.}/.claude/hooks/harness-hook.sh" prompt      # UserPromptSubmit
#
# - 어느 하위 폴더에서 불려도 프로젝트 루트(이 파일 기준 ../..)로 이동한 뒤 검사합니다.
# - post-tool: 정상일 때는 아무것도 출력하지 않습니다.
#   VERDICT=REJECTED 일 때만 Claude 에게 전달되는 JSON(hookSpecificOutput.additionalContext)을 출력합니다.
#   (PostToolUse 의 일반 stdout 은 Claude 에게 전달되지 않습니다.)
# - prompt: 출력한 내용이 그대로 Claude 의 컨텍스트에 추가됩니다(UserPromptSubmit 규약).

ROOT="$(cd "$(dirname "$0")/../.." && pwd)" || exit 0
cd "$ROOT" || exit 0

VERIFY_SH=".claude/skills/verify/verify.sh"

verify_line() {
  bash "$VERIFY_SH" 2>/dev/null | tail -1
}

# 밑줄이 들어간 판정(SETUP_REQUIRED)까지 잘리지 않게 [A-Z_]+ 로 추출
verdict_of() {
  printf '%s\n' "$1" | grep -oE 'VERDICT=[A-Z_]+' | cut -d= -f2
}

json_escape() {
  printf '%s' "$1" | sed -e 's/\\/\\\\/g' -e 's/"/\\"/g' | tr -d '\n\r\t'
}

case "${1:-}" in
  post-tool)
    RESULT=$(verify_line)
    if [ "$(verdict_of "$RESULT")" = "REJECTED" ]; then
      MSG="harness verify: $RESULT — 실패 항목을 고친 뒤 다시 확인하세요. 상세: bash $VERIFY_SH (docs/verification-rubric.md)"
      printf '{"hookSpecificOutput":{"hookEventName":"PostToolUse","additionalContext":"%s"}}\n' "$(json_escape "$MSG")"
    fi
    exit 0
    ;;

  prompt)
    bash .claude/hooks/system-check.sh --brief 2>/dev/null

    VERIFY=$(verify_line | grep -oE 'SCORE=[0-9]+ VERDICT=[A-Z_]+')
    [ -n "$VERIFY" ] || VERIFY='SCORE=? VERDICT=?'

    LOOP=$(cat .execution-loop-state 2>/dev/null)
    [ -n "$LOOP" ] || LOOP='없음'

    DELTA=$(tail -3 objective-loop-log.md 2>/dev/null | grep -oE 'delta: [+-][0-9]+' | tail -1 | cut -d' ' -f2)
    [ -n "$DELTA" ] || DELTA='없음'

    CHECKPOINT=$(tail -1 .harness-checkpoint 2>/dev/null | cut -d'|' -f3- | sed -e 's/^ *//' -e 's/ *$//')
    [ -n "$CHECKPOINT" ] || CHECKPOINT='없음'

    echo "  📊 verify: $VERIFY | 루프: $LOOP | delta: $DELTA | 체크포인트: $CHECKPOINT"
    echo "  💡 세션 시작: progress.md 앵커 → architecture.md 순으로 읽은 후 시작하세요"
    exit 0
    ;;

  *)
    echo "사용법: bash .claude/hooks/harness-hook.sh [post-tool|prompt]" >&2
    exit 0
    ;;
esac
