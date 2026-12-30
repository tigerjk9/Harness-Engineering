#!/usr/bin/env bash
# EduHarness verify.sh v3 — 검증 엔진(verify.mjs) 실행 래퍼
#
# 사용법:
#   bash .claude/skills/verify/verify.sh            # 정적 검사 (빠름)
#   bash .claude/skills/verify/verify.sh --full     # + lint · tsc · test
#   옵션 전체: verify.mjs 머리말 참조 (--files, --json, --quiet, --strict, --self-critique)
#
# 문제마다 파일:줄과 고치는 법을 출력하고, 마지막 줄은 항상 다음 형식입니다.
#   CRITICAL_FAIL=N HIGH=통과/전체 MEDIUM=통과/전체 SCORE=N VERDICT=X
#
# VERDICT:
#   APPROVED        CRITICAL 0, HIGH 전부 통과, MEDIUM 80% 이상
#   CONDITIONAL     CRITICAL 0, HIGH 전부 통과, MEDIUM 80% 미만
#   REJECTED        CRITICAL 또는 HIGH 문제 있음
#   SETUP_REQUIRED  검사할 코드 파일이 없음 (합격이 아님)
#   ERROR           검사를 실행하지 못함 (합격이 아님)

DIR="$(cd "$(dirname "$0")" && pwd)"

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js 18 이상이 필요합니다: https://nodejs.org" >&2
  echo "CRITICAL_FAIL=0 HIGH=0/0 MEDIUM=0/0 SCORE=0 VERDICT=ERROR"
  exit 2
fi

# 엔진을 불러올 수 있는지 먼저 확인 (파일이 깨졌거나 실행되지 않으면 합격처럼 보이지 않게)
if [ "$(node "$DIR/verify.mjs" --check-only 2>/dev/null)" != "VERDICT=OK" ]; then
  echo "검증 엔진을 실행하지 못했습니다: node \"$DIR/verify.mjs\" --check-only 로 오류를 확인하세요." >&2
  echo "CRITICAL_FAIL=0 HIGH=0/0 MEDIUM=0/0 SCORE=0 VERDICT=ERROR"
  exit 2
fi

node "$DIR/verify.mjs" "$@"
