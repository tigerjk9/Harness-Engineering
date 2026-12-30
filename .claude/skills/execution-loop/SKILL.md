---
name: execution-loop
description: >
  verify가 REJECTED이거나 테스트·린트가 실패할 때, 통과할 때까지 고치고 다시 확인하는 루프.
  "REJECTED 고쳐줘", "통과할 때까지 반복해줘", "keep fixing until it passes" 같은 요청에 사용한다.
  새 기능은 /edu-harness, 점수를 특정 수치까지 올리는 일은 /objective-loop.
---

# execution-loop — 통과할 때까지 고치기

## 시작

1. `.execution-loop-state`가 있고 "완료"가 아니면 이어서 한다.
2. 완료 조건을 정한다. 기본은 `verify.sh --full`이 REJECTED가 아닌 것. `_workspace/contract.md`가 있으면 그 조건도 포함한다.
3. 체크포인트를 만든다: `bash .claude/hooks/harness-checkpoint.sh checkpoint "루프 시작"`

## 반복 (최대 5회)

1. `bash .claude/skills/verify/verify.sh --full`을 돌려 파일:줄 목록을 받는다.
2. CRITICAL → HIGH → 테스트·타입 오류 → MEDIUM 순으로, 원인이 같은 것끼리 묶어 고친다.
3. 다시 돌려 줄어든 항목과 새로 생긴 항목을 확인한다.
4. 상태를 남긴다: `echo "루프 N/5 — [기능명] — 남은 문제: …" > .execution-loop-state`

| 상황 | 대응 |
|------|------|
| 같은 항목이 두 번 연속 남음 | 같은 수정을 반복하지 않는다. 가정을 적고 코드를 다시 읽어 원인부터 찾는다 |
| 고칠수록 문제가 늘어남 | 체크포인트로 되돌리고 다른 방법으로 다시 한다 |
| 규칙이 틀렸다고 판단됨(오탐) | 이유를 적은 `harness-ignore`를 달고 사용자에게 알린다. 검증 스크립트는 고치지 않는다 |
| 도구·권한·네트워크 문제 | 코드를 바꾸지 말고 그대로 알린다 |

테스트를 지우거나 건너뛰게 하거나, 규칙을 피하려고 이름·문구만 바꾸는 것은 통과가 아니다.

## 끝

- 통과: `echo "완료 — [기능명] — VERDICT=…" > .execution-loop-state`
- 5회 안에 통과하지 못함: 멈추고 남은 항목, 시도한 방법, 필요한 결정을 사용자에게 알린다.

보고에는 반복 횟수, 고친 것, 남은 것, 마지막 verify 줄을 넣는다.
