#!/usr/bin/env bash
# scaffold-next.sh — 하네스 파일을 지키면서 이 폴더에 Next.js 앱을 만듭니다.
#
# create-next-app 은 CLAUDE.md·README.md 같은 파일이 있는 폴더에서 실행을 거부합니다.
# 그래서 임시 폴더에 만든 뒤, 이미 있는 파일은 덮어쓰지 않고 옮깁니다.
#
# 사용법: bash .claude/hooks/scaffold-next.sh [앱-이름] [--no-install]

ROOT="$(cd "$(dirname "$0")/../.." && pwd)" && cd "$ROOT" || exit 1
NAME=app; INSTALL=true
for a in "$@"; do case "$a" in --no-install) INSTALL=false ;; *) NAME="$a" ;; esac; done

case "$NAME" in *[!a-z0-9._-]*|[._-]*|'') echo "❌ 앱 이름은 영문 소문자·숫자·하이픈만 쓸 수 있습니다: $NAME"; exit 1 ;; esac
[ -f package.json ] && { echo "❌ package.json 이 이미 있습니다 — 기존 프로젝트를 덮어쓰지 않습니다."; exit 1; }
command -v npx >/dev/null 2>&1 || { echo "❌ Node.js 20 이상이 필요합니다: https://nodejs.org"; exit 1; }

TMP=$(mktemp -d) || exit 1
trap 'rm -rf "$TMP"' EXIT
(cd "$TMP" && npx --yes create-next-app@latest "$NAME" --ts --tailwind --eslint --app --src-dir \
  --import-alias "@/*" --use-npm --disable-git --skip-install --yes) || { echo "❌ create-next-app 실패"; exit 1; }
[ -f "$TMP/$NAME/package.json" ] || { echo "❌ create-next-app 결과를 찾을 수 없습니다"; exit 1; }

while IFS= read -r -d '' f; do
  rel=${f#"$TMP/$NAME/"}
  if [ ! -e "$rel" ]; then
    mkdir -p "$(dirname "$rel")" && mv "$f" "$rel" || exit 1
  elif [ "$rel" = .gitignore ]; then
    { echo; echo "# Next.js"; grep -vxFf .gitignore "$f" | grep -v '^#' | grep -v '^[[:space:]]*$'; echo '!.env.example'; } >> .gitignore
  elif [ "$rel" = AGENTS.md ] && ! grep -q 'BEGIN:nextjs-agent-rules' AGENTS.md; then
    { echo; cat "$f"; } >> AGENTS.md   # 설치된 Next.js 버전의 문서를 읽으라는 안내
  else
    echo "  유지: $rel (하네스 파일을 그대로 둠)"
  fi
done < <(find "$TMP/$NAME" -type f -print0)

npm pkg set scripts.typecheck="tsc --noEmit" scripts.prepare=husky devDependencies.husky="^9" || exit 1
if $INSTALL; then
  [ -d .git ] || git init -q
  npm install || { echo "❌ npm install 실패 — 네트워크를 확인하고 npm install 을 다시 실행하세요."; exit 1; }
  echo "✅ Next.js 준비 완료 (커밋 전 검증도 켜졌습니다). 실행: npm run dev"
else
  echo "✅ Next.js 파일 생성 완료. 다음: npm install"
fi
