#!/usr/bin/env bash
# harness-checkpoint.sh — 작업 상태를 저장하고 되돌립니다.
#
# 사용법:
#   bash .claude/hooks/harness-checkpoint.sh checkpoint [라벨]
#   bash .claude/hooks/harness-checkpoint.sh list
#   bash .claude/hooks/harness-checkpoint.sh restore [번호]   # 번호 생략 = 가장 최근
#   bash .claude/hooks/harness-checkpoint.sh clear
#
# - checkpoint 는 작업 파일을 건드리지 않습니다. 커밋되지 않은 변경과 새 파일까지 그대로 찍어
#   refs/harness/checkpoints/ 에 보관합니다 (브랜치·스테이징·git stash 와 무관).
# - restore 는 되돌리기 직전 상태를 먼저 자동 저장하므로, 되돌린 것도 다시 되돌릴 수 있습니다.
# - .gitignore 대상(.env.local, node_modules 등)은 저장하지도 되돌리지도 않습니다.
#   예외: 되돌릴 체크포인트에 들어 있던 파일은 그 뒤 .gitignore 에 넣었더라도 덮어쓰기 전에 백업합니다.
# - 안에 따로 git 저장소가 있는 폴더(.git 이 든 하위 폴더)는 저장되지 않습니다. 저장할 때 경고합니다.
# - 커밋 이력(HEAD)은 바꾸지 않습니다.

REFS="refs/harness/checkpoints"
CMD=${1:-list}

ROOT=$(git rev-parse --show-toplevel 2>/dev/null) || { echo "  ❌ git 저장소가 아닙니다 (git init 먼저)"; exit 1; }
cd "$ROOT" || exit 1

fail() { echo "  ❌ $1" >&2; exit 1; }

# 현재 작업 폴더를 커밋 객체로 만들고 SHA 를 출력 (실제 인덱스는 건드리지 않음)
#   $1 메시지   $2 (선택) 이 커밋에 있던 파일은 지금 .gitignore 대상이어도 함께 담음
snapshot() {
  local idx tree parent err links
  idx=$(mktemp) || return 1
  cp "$(git rev-parse --git-path index)" "$idx" 2>/dev/null || rm -f "$idx"
  if ! err=$(GIT_INDEX_FILE="$idx" git add -A . 2>&1); then
    rm -f "$idx"; echo "$err" | sed 's/^/     /' >&2; return 1
  fi
  if [ -n "$2" ]; then
    git ls-tree -r -z --name-only "$2" | while IFS= read -r -d '' p; do
      if [ -f "$p" ]; then printf '%s\0' "$p"; fi
    done | GIT_INDEX_FILE="$idx" GIT_LITERAL_PATHSPECS=1 git add -f --pathspec-from-file=- --pathspec-file-nul 2>/dev/null
  fi
  tree=$(GIT_INDEX_FILE="$idx" git write-tree 2>/dev/null)
  rm -f "$idx"
  [ -n "$tree" ] || return 1
  links=$(git ls-tree -r "$tree" | awk -F'\t' '$1 ~ /^160000 /{ print "     " $2 }')
  if [ -n "$links" ]; then
    echo "  ⚠️  따로 git 저장소인 폴더는 저장되지 않습니다 (그 폴더의 .git 을 지우면 함께 저장됩니다):" >&2
    echo "$links" >&2
  fi
  parent=$(git rev-parse -q --verify HEAD)
  GIT_AUTHOR_NAME=harness GIT_AUTHOR_EMAIL=harness@localhost \
  GIT_COMMITTER_NAME=harness GIT_COMMITTER_EMAIL=harness@localhost \
    git commit-tree "$tree" ${parent:+-p "$parent"} -m "$1"
}

save() {
  local sha last next
  sha=$(snapshot "$1" "$2") || return 1
  last=$(git for-each-ref --sort=-refname --count=1 --format='%(refname:lstrip=3)' "$REFS")
  next=$(printf '%04d' $((10#${last:-0} + 1)))
  git update-ref "$REFS/$next" "$sha" || return 1
  echo "$next"
}

case "$CMD" in
  checkpoint)
    LABEL=${2:-"checkpoint"}
    N=$(save "$LABEL") || fail "저장하지 못했습니다"
    echo "  ✅ 체크포인트 $N 저장: $LABEL (작업 파일은 그대로입니다)"
    echo "  되돌리기: bash .claude/hooks/harness-checkpoint.sh restore $N"
    ;;

  restore)
    if [ -n "$2" ]; then
      case "$2" in *[!0-9]*) fail "번호로 지정하세요. 목록: harness-checkpoint.sh list" ;; esac
      N=$(printf '%04d' "$((10#$2))")
    else
      N=$(git for-each-ref --sort=-refname --count=1 --format='%(refname:lstrip=3)' "$REFS")
    fi
    TARGET=$(git rev-parse -q --verify "$REFS/$N^{commit}") || fail "체크포인트를 찾을 수 없습니다: ${N:-(없음)}"
    LABEL=$(git log -1 --format=%s "$TARGET")
    BACKUP=$(save "되돌리기 직전 (→ $N)" "$TARGET") || fail "현재 상태를 저장하지 못해 중단했습니다"
    NOW="$REFS/$BACKUP"

    # 덮어쓰기 전에 확인: 파일을 되살릴 자리에 폴더가 있고, 그 안에 백업되지 않는 파일(.gitignore 대상)이 있으면 중단
    while IFS= read -r -d '' p; do
      # 되살릴 파일의 윗단계 경로에 파일이 놓여 있는데 방금 만든 백업에 없으면(.gitignore 대상) 덮어쓰면 사라짐
      d=$(dirname "$p")
      while [ "$d" != "." ] && [ "$d" != "/" ]; do
        if [ -e "$d" ] && [ ! -d "$d" ] && ! git cat-file -e "$NOW:$d" 2>/dev/null; then
          git update-ref -d "$NOW"
          fail "'$d' 파일은 체크포인트가 보관하지 않는데(.gitignore 대상) 되돌리면 폴더로 바뀌어 사라집니다. 옮기거나 이름을 바꾼 뒤 다시 실행하세요."
        fi
        d=$(dirname "$d")
      done
      [ -d "$p" ] && [ ! -L "$p" ] || continue
      KEEP=$(GIT_LITERAL_PATHSPECS=1 git ls-files -o -i --exclude-standard -- "$p" | head -3)
      if [ -n "$KEEP" ] || [ -e "$p/.git" ]; then
        git update-ref -d "$NOW"
        echo "$KEEP" | sed 's/^/     /' >&2
        fail "'$p' 폴더에 체크포인트가 보관하지 않는 파일이 있어 되돌리지 않았습니다. 폴더를 옮기거나 이름을 바꾼 뒤 다시 실행하세요."
      fi
    done < <(git diff --no-renames --name-only -z --diff-filter=d "$NOW" "$TARGET")

    # 체크포인트 이후에 새로 생긴 파일 제거 → 바뀌거나 지워진 파일 복구
    git diff --no-renames --name-only -z --diff-filter=A "$TARGET" "$NOW" | while IFS= read -r -d '' p; do
      if [ -d "$p" ] && [ ! -L "$p" ]; then continue; fi   # 따로 git 저장소인 폴더는 건드리지 않음
      rm -f -- "$p" || exit 1
    done || fail "파일 정리 실패 — 직전 상태는 $BACKUP 에 있습니다"
    IDX=$(mktemp) && rm -f "$IDX"
    GIT_INDEX_FILE="$IDX" git read-tree "$TARGET" &&
      git diff --no-renames --name-only -z --diff-filter=d "$NOW" "$TARGET" | GIT_INDEX_FILE="$IDX" git checkout-index -f -z --stdin
    STATUS=$?
    rm -f "$IDX"
    [ $STATUS -eq 0 ] || fail "복구 실패 — 직전 상태는 $BACKUP 에 있습니다"
    echo "  ✅ 체크포인트 $N 으로 되돌렸습니다: $LABEL"
    echo "  취소하려면: bash .claude/hooks/harness-checkpoint.sh restore $BACKUP"
    ;;

  list)
    LIST=$(git for-each-ref --sort=-refname --format='  %(refname:lstrip=3)  %(committerdate:format:%Y-%m-%d %H:%M)  %(contents:subject)' "$REFS")
    echo "${LIST:-  (저장된 체크포인트 없음)}"
    # 이전 버전(git stash 방식)의 기록 안내
    [ -s .harness-checkpoint ] && echo "  ℹ️  이전 버전의 체크포인트가 git stash 에 남아 있을 수 있습니다: git stash list"
    exit 0
    ;;

  clear)
    git for-each-ref --format='delete %(refname)' "$REFS" | git update-ref --stdin || fail "삭제 실패"
    echo "  ✅ 체크포인트를 모두 지웠습니다 (작업 파일은 그대로입니다)"
    ;;

  *)
    echo "  사용법: bash .claude/hooks/harness-checkpoint.sh [checkpoint 라벨 | list | restore [번호] | clear]"
    exit 1
    ;;
esac
