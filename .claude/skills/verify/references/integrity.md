# 차원 1-2: 기술 검증 + 평가 무결성

> `verify.sh`가 이미 자동으로 잡는 항목이 많습니다. 아래 grep은 스크립트가 보지 못하는 부분을 직접 살필 때 쓰는 보조 명령이고, 코드가 `src/` 밖에 있으면 경로를 바꿔 실행하세요.

## 양쪽 동시 읽기 원칙 (필수 — revfactory QA 패턴)

가장 흔한 버그는 "API route와 프론트 훅의 shape 불일치"다.
단방향 grep으로는 잡히지 않는 버그를 이 방식으로 잡는다.

```
동시에 열어야 할 파일 쌍:
  API route  →  src/api/**/*.ts       (응답 타입 확인)
  프론트 훅  →  src/hooks/**/*.ts     (제네릭 타입 확인)
  DB 스키마  →  prisma/schema.prisma  (quiz.type, maxAttempts 확인)

교차 확인 체크리스트:
  □ isCorrect / correctAnswerId가 형성평가의 제출 응답에만 있는지
  □ quiz.type enum이 API·프론트·DB 3곳에서 동일한지
  □ maxAttempts 기본값이 형성(null) / 총괄(1) 올바른지
  □ 성적 변경 함수에 GradeAuditLog.create() 호출 존재 여부
```

---

## 차원 1 — 기술 검증 (MEDIUM)

```bash
# 린트
npm run lint 2>&1 | tail -5

# 타입 체크
npx tsc --noEmit 2>&1 | tail -10

# 테스트
npm test 2>&1 | tail -10
```

체크리스트:
- [ ] 변경 함수/컴포넌트에 테스트 파일 존재
- [ ] 파일 800줄 이하
- [ ] console.log 없음
- [ ] TypeScript any 없음

---

## 차원 2 — 평가 무결성 (CRITICAL)

```bash
# CRITICAL: 정답 데이터 프론트 노출 검사
grep -rn "isCorrect.*:.*true\|\"isCorrect\".*true\|correctAnswerId" \
  src/ --include="*.ts" --include="*.tsx" | grep -v "\.test\.\|__tests__"

# 평가 유형 구분 검사
grep -rn "quiz\.type\|quizType\|FORMATIVE\|SUMMATIVE" \
  src/ --include="*.ts" --include="*.tsx" | grep -v "\.test\."

# 재시도 횟수 설정 검사
grep -rn "maxAttempts\s*[:=]" src/ --include="*.ts" | grep -v "\.test\."

# 성적 감사 로그 검사
grep -rn "GradeAuditLog\|gradeAuditLog" src/ --include="*.ts" | grep -v "\.test\."
```

구조 체크리스트:
- [ ] isCorrect / correctAnswerId가 문항 조회 응답과 총괄평가 응답에 없음
- [ ] 형성평가 제출 응답은 학생이 답을 낸 문항의 정답만 담음 (답하지 않은 문항이 섞이면 거절하거나 정답을 뺌)
- [ ] quiz.type: "FORMATIVE" | "SUMMATIVE" 필드 존재
- [ ] 형성평가: maxAttempts null, showAnswerAfter "IMMEDIATELY"
- [ ] 총괄평가: maxAttempts 1, showAnswerAfter "NEVER"
- [ ] 성적 변경 함수에 GradeAuditLog.create() 호출
- [ ] 시드 기반 문항 랜덤화 구현 (shuffleWithSeed 또는 동등)
- [ ] 재시도 버튼 형성평가 UI에 존재

---

## 채점 API 페이로드 표준

### 형성평가 제출 응답 — 채점 결과와 정답 공개

```json
{
  "submissionId": "uuid",
  "quizType": "FORMATIVE",
  "score": 75,
  "totalPoints": 100,
  "attemptCount": 1,
  "feedback": {
    "message": "아직 아니에요. 다시 생각해볼까요?",
    "hintsAvailable": true
  },
  "answers": [{ "id": "q1", "isCorrect": false, "correctAnswerId": "a3f2", "explanation": "…" }],
  "retryAllowed": true
}
```

`answers`는 서버가 가진 평가 유형이 `FORMATIVE`일 때만 담습니다.

```ts
const quiz = await db.quiz.findUniqueOrThrow({ where: { id: body.quizId }, include: { questions: true } })
const answers = quiz.questions.filter((q) => q.id in body.picks).map((q) => {
  const isCorrect = body.picks[q.id] === q.correctAnswerId
  return { id: q.id, ...(quiz.type === "FORMATIVE" && { isCorrect, correctAnswerId: q.correctAnswerId, explanation: q.explanation }) }
})
```

### 총괄평가 제출 응답 — 정답 없음

```json
{ "submissionId": "uuid", "quizType": "SUMMATIVE", "message": "제출했어요. 결과는 선생님이 알려 주실 거예요." }
```

### 금지된 응답 형식 — CRITICAL 위반 (문항 조회 응답, 총괄평가 응답)

```json
{
  "submissionId": "uuid",
  "score": 75,
  "isCorrect": true,
  "correctAnswerId": "a3f2",
  "answers": [{ "id": "q1", "correct": true, "correctChoice": "B" }]
}
```

`isCorrect`, `correctAnswerId`, `correct`, `correctChoice` 등 정답을 유추할 수 있는 필드는 형성평가의 제출 응답 말고는 어떤 형태로도 클라이언트에 보내지 않습니다.
총괄평가의 경우 `feedback.message`조차 정답 힌트를 포함해서는 안 됩니다.
