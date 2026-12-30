---
name: objective-loop
description: >
  측정할 수 있는 수치 목표까지 개선을 반복한다. "verify 점수 90 이상으로", "LCP 2.5초 이하로", "커버리지 80%까지" 같은 요청에 사용한다.
  단순히 REJECTED를 통과시키는 일은 /execution-loop.
---

# objective-loop — 수치 목표까지 개선하기

## 1. 목표를 숫자로

"좋게", "빠르게"로는 시작하지 않는다. 무엇을 어떤 명령으로 재는지, 지금 값과 목표 값을 정한다.

| 목표 | 재는 방법 |
|------|-----------|
| verify 점수 | `measure.sh` (아래) |
| 테스트 커버리지 | 테스트 도구의 coverage 출력 |
| LCP | Lighthouse. 같은 조건에서 3번 재어 중앙값 |
| 교육적 적절성 | `pedagogy-reviewer`의 🔴·🟡 개수 |

바꿀 수 있는 범위(화면, 로직, 기술)와 바꾸면 안 되는 것도 함께 정한다.

## 2. 기준점

```bash
bash .claude/skills/objective-loop/measure.sh baseline "시작"
bash .claude/hooks/harness-checkpoint.sh checkpoint "objective-loop 시작"
```

## 3. 반복 (최대 5회)

1. 효과가 가장 클 것 같은 시도 **하나**를 고르고 이유를 적는다.
2. 고친다.
3. 잰다: `bash .claude/skills/objective-loop/measure.sh check "루프 N: 시도한 것"`
4. 나빠졌으면 되돌린다. 두 번 연속 그대로면 다른 층(화면 ↔ 로직 ↔ 기술)을 시도한다.

기록은 `objective-loop-log.md`에 자동으로 쌓인다. 5회 안에 닿지 못하면 멈추고 사용자에게 방향을 묻는다.

## 4. 점수가 진짜인지 확인 (끝내기 전 필수)

측정값이 목표가 되면 좋은 측정값이기를 멈춘다(굿하트의 법칙). Agent 도구로 `evaluator`를 불러 변경 내용만 주고 묻는다.

- 문구나 이름만 바꿔 규칙을 피한 것은 없는가?
- 다른 품질(사용성, 속도, 접근성)이 나빠지지 않았는가?
- 검사가 통과한 기능이 실제로 동작하는가? 버튼이 있는 것과 눌러서 되는 것은 다르다.

우회가 발견되면 점수에서 뺀 뒤 제대로 고친다. 검증 기준에 빈틈이 있으면 `.claude/tests/cases.mjs`에 넣을 사례와 함께 **제안**하고, 사용자가 승인해야 바꾼다.

## 5. 보고

목표, 시작 값 → 마지막 값, 시도별 변화, 우회 확인 결과, 기준 변경 제안(없으면 없음).
