# EduHarness 검증 루브릭 (Verification Rubric)

> 이 루브릭은 EduHarness의 모든 검증 판단 기준입니다.
> `.claude/skills/verify/SKILL.md`와 `.husky/pre-commit`이 이 기준을 따릅니다.
> 마지막 업데이트: 2026-12-30

---

## 심각도 기준

| 심각도 | 의미 | 처리 방식 |
|---|---|---|
| 🔴 **CRITICAL** | 학생 피해, 데이터 유출, 보안 취약점 | **커밋 차단** — 즉시 수정 필수 |
| 🟡 **HIGH** | 교육적 품질 저하, 접근성 위반 | PR 머지 전 수정 필수 |
| 🟢 **MEDIUM** | 개선 권장, 사용자 경험 영향 | 다음 스프린트 수용 가능 |

**합격 조건:**
- CRITICAL 항목: 0개 (하나라도 있으면 자동 실패)
- HIGH 항목: 0개 (예외 인정 시 documented reason 필수)
- MEDIUM 항목: 80% 이상 통과

---

## 자동으로 검사하는 항목

`bash .claude/skills/verify/verify.sh`가 아래 17개 규칙을 검사하고, 문제마다 `파일:줄`과 고치는 법을 출력합니다. `--full`은 lint·tsc·test 결과를 HIGH 항목으로 더합니다. 표에 없는 항목은 독립 검토 에이전트와 사람이 확인합니다.

| 규칙 ID | 심각도 | 잡는 것 | 잡지 않는 것 |
|---------|--------|---------|--------------|
| `answer-exposure` | 🔴 | API 응답 본문과 서버 액션 반환값에 키나 값으로 실린 정답 필드, 정답 열을 조회한 결과나 정답이 든 데이터 파일을 그대로 응답하는 경우(Prisma 스키마를 읽어 `select` 없는 조회도 포함), 브라우저로 내려가는 코드(`"use client"`와 거기서 import한 파일·JSON), 클라이언트 컴포넌트로 넘기는 prop | 서버 안에서 정답과 비교하거나 채점 함수에 넘기는 코드, `where`·`omit` 조건, 정답을 꺼내 버리는 구조분해, 화면에서 채점 결과를 읽는 코드, 교사·관리자 화면, 타입만 import한 경우 |
| `hardcoded-secret` | 🔴 | 이름이 key·token·secret·password인 값, 알려진 키 형식(`sk-`·`github_pat_`·JWT 등), DB 접속 주소에 든 비밀번호, `process.env.X \|\| "기본값"`, `NEXT_PUBLIC_`이 붙은 비밀값. `*.config.*` 파일도 검사 | `process.env`, 라벨·경로·저장소 키 이름·CSS 클래스 같은 문자열, `showPassword` 같은 화면 상태 이름, Supabase anon 키, localhost 접속 주소 |
| `negative-feedback` | 🟡 | "틀렸습니다", "틀렸어!", "오답이에요", "Wrong answer" 등 학생을 위축시키는 문구 | 주석, "저장에 실패했습니다" 같은 시스템 오류, "틀린 답도 괜찮아요" 같은 격려 |
| `img-alt` | 🟡 | `alt` 없는 `<img>`·`next/image` (태그 단위) | `alt=""`인 장식 이미지 |
| `quiz-fieldset` | 🟡 | `<fieldset>`·`role="radiogroup"` 없이 나열한 선택지 | 퀴즈와 무관한 목록, 가져다 쓰는 부모 컴포넌트가 묶어 주는 경우 |
| `feedback-live` | 🟡 | `aria-live`·`role="status"` 없이 화면에 그리는 피드백 | 교사용 목록의 피드백 열, 부모가 `aria-live`로 감싸는 경우 |
| `quiz-type` | 🟡 | `FORMATIVE`/`SUMMATIVE`(대소문자 무관) 구분이 없는 Quiz 모델·타입 | Quiz 모델이 없는 프로젝트 |
| `console-log` `ts-any` `long-file` `long-function` `deep-nesting` | 🟢 | 디버그 출력, `any`, 800줄 넘는 파일, 50줄(컴포넌트 120줄) 넘는 함수, 제어문 5단계 중첩 | JSX 들여쓰기, 문자열 속 단어 |
| `mutation` | 🟢 | state나 인자를 `push`·`sort` 등으로 직접 변경 | 함수 안에서 새로 만든 배열, `router.push()` |
| `async-boundary` | 🟢 | 오류 처리가 없는 API 라우트·서버 액션·이벤트 핸들러 | 호출자에게 오류를 넘기는 내부 함수 |
| `progressbar` `grade-audit` `deficit-progress` | 🟢 | 역할 없는 진도바, 감사 기록 없는 성적 변경, "N개 남았습니다" | |

판정에서 `SETUP_REQUIRED`(검사할 코드 없음)와 `ERROR`(검사 실행 실패, 없는 경로 지정)는 합격이 아닙니다.

**검사 범위**: `node_modules`·`__tests__`·`__mocks__`·`generated`와 테스트 파일(`*.test.*`·`*.spec.*`)은 건너뜁니다. `tests`·`test`·`e2e`·`docs`·`public`·`build`·`dist`·`out`·`coverage`는 프로젝트 맨 위(또는 `package.json`이 있는 폴더 바로 아래)에 있을 때만 건너뜁니다. `src/app/test/page.tsx`나 `src/components/test/` 같은 폴더는 검사합니다.

**형성평가에서 제출한 뒤 정답을 공개하는 경우**: 아래 세 가지가 코드로 드러나면 `answer-exposure`로 잡지 않고, 공개하는 위치를 `ℹ️`로 알려 줍니다. 총괄평가에서는 `isCorrect`를 포함해 어떤 정답 필드도 허용하지 않습니다.

1. 학생이 낸 답을 정답과 견주는 처리 안이고, 견주는 코드와 같은 갈래다(`POST`·`PUT`·`PATCH`, 서버 액션). 문항을 내려주기만 하는 API는 해당하지 않습니다.
2. 서버가 id로 조회한 평가 유형을 `quiz.type === "FORMATIVE"`로 확인한 자리다. `if`, 삼항, `&&`, 먼저 돌려보내기(`if (quiz.type !== "FORMATIVE") return …`), 조건을 담은 `const`를 알아봅니다. `body.type`처럼 요청에서 온 값은 학생이 바꿀 수 있어 인정하지 않고, `=== "SUMMATIVE"`로만 걸러 낸 나머지도 인정하지 않습니다.
3. 응답에 필드를 골라 담았다. 정답과 함께 나가는 나머지 값도 봅니다. 문항을 통째로(`quiz`, `...q`, `questions[i + 1]`, `shuffle(questions)`, `payload.next = 문항`) 보내면 답하지 않은 문항의 정답까지 나가므로 잡고, `q.id`·`q.prompt`처럼 꺼낸 필드, 비교·계산식, 안내 문구, 채점 결과는 통과합니다.

알아보지 못한 모양은 허용하지 않습니다. `switch (quiz.type)`, `isFormative(quiz)`, `nextQuestion: toPublic(next)`처럼 규칙을 지켰는데도 걸리면 위의 모양으로 바꿔 쓰거나 이유를 적은 `harness-ignore`를 답니다. 다음 문항을 함께 보낼 때는 `{ id: next.id, prompt: next.prompt }`처럼 그 자리에서 필드를 고르세요. 채점은 정답 필드와 학생이 낸 값의 비교(`q.correctAnswerId === body.answer`)나 `gradeQuiz(quiz, answers)`·`checkAnswer(q, answer)` 같은 이름의 호출로 알아봅니다. 조회 함수는 `load`·`find`·`get`·`fetch` 등으로 시작하는 이름이거나 `db`·`prisma`·`supabase` 호출이어야 서버 값으로 봅니다.

다음은 검사하지 못하므로, `ℹ️`가 나오면 독립 검토에서 일부만 답해 제출해 보고 확인하세요.

- 학생이 **답을 낸 문항만** 담았는지
- 유형을 확인한 퀴즈와 정답을 꺼낸 퀴즈가 같은지
- `choices`·`options`를 통째로 보낼 때 보기마다 정답 여부가 들었는지. Prisma 스키마에 `isCorrect`로 있거나 같은 파일에서 `chosen.isCorrect`처럼 읽을 때만 잡으므로 `choices.map((c) => ({ id: c.id, text: c.text }))`로 골라 담으세요
- 이름이 단수인 필드(`set.extra`)에 문항이 통째로 들어 있는지
- 채점처럼 보이는 비교나 호출이 정말 채점인지 (`scoreAttempt(quiz, seed)`)

화면에서는 서버가 이렇게 공개한 이름을 채점 결과에서 읽는 코드(`result.correctAnswerId`, `results.map((r) => r.correctAnswerId)`, `POST`로 제출해 받은 `data.correctAnswerId`)만 잡지 않습니다. 문항·선택지에서 읽거나 어디서 온 값인지 알아보지 못하면 잡습니다.

**한계**: 정규식으로 코드 모양을 보는 검사입니다. 다음은 알아보지 못합니다.

- Supabase·Drizzle 등 Prisma가 아닌 조회에서 통째로 가져온 결과
- `Promise.all`·`$transaction`으로 받은 결과, 선언과 대입이 떨어진 변수(`let q; q = …`)
- `results[q.id] = …`나 `reduce`로 모은 목록, Prisma로 조회한 문항을 하나씩 `push`한 목록
- 다른 함수를 거쳐 나가는 정답(`json(shuffle(qs))`, `json(toDTO(q))`)
- 보기(`choices`·`options`) 없이 혼자 쓰인 `answer`처럼 뜻이 넓은 이름의 필드. 보기와 나란히 적힌 데이터에서는 `keyChoiceId`처럼 정답을 뜻하는 말(answer·correct·key·solution·right)이 이름에 들어 있고 값이 보기 중 하나를 가리키면 정답으로 봅니다. `studentAnswer`처럼 학생이 낸 답은 제외하고, 정답을 뜻하는 말이 전혀 없는 이름은 `target`·`expected` 등 일부만 잡습니다. `answerIndex`는 값이 적혀 있거나 문항에서 꺼낼 때(`q.answerIndex`) 잡습니다

다른 파일의 함수나 객체에서 가져온 문항은 예외입니다. `Promise.all`로 받거나, 나중에 대입하거나, `push`로 모으거나, `shuffle`처럼 순서만 섞는 함수를 거쳐도 따라가 봅니다. 클라이언트 컴포넌트의 prop, API 응답, 서버 액션의 반환값에 모두 적용됩니다. 그래도 알아보지 못하는 모양은 `docs/PRD.md`의 "알려진 한계"에 있습니다.

통과했다고 정답 노출이 없다는 뜻은 아니므로 독립 검토(evaluator)가 실제 응답을 확인합니다.

**예외**: 의도한 코드가 걸리면 그 줄이나 바로 윗줄에 `// harness-ignore 규칙ID: 이유`를 적습니다. 이유가 없으면 적용되지 않고, 적용된 예외는 실행할 때마다 출력됩니다.

**기준을 바꿀 때**: 오탐이나 미탐을 발견하면 `.claude/tests/cases.mjs`에 사례를 먼저 추가하고 `verify.mjs`를 고친 뒤 `node --test .claude/tests/verify.test.mjs`로 확인합니다. 기준 변경은 사람이 승인합니다.

---

## 차원 1 — 기술 검증 (Technical)

코드 품질, 타입 안전성, 테스트 커버리지

| 심각도 | 항목 | 측정 방법 |
|---|---|---|
| 🟡 HIGH | ESLint 오류 0개 | `npm run lint` 실행 결과 |
| 🟡 HIGH | TypeScript 타입 오류 0개 | `npx tsc --noEmit` 결과 |
| 🟡 HIGH | 테스트 실패 0개 | `npm test` 결과 |
| 🟢 MEDIUM | 신규 코드 단위 테스트 존재 | 변경된 함수/컴포넌트에 `.test.ts` 파일 확인 |
| 🟢 MEDIUM | 파일 800줄 이하 | 자동 (`long-file`) |
| 🟢 MEDIUM | 함수 50줄 이하 (컴포넌트 120줄) | 자동 (`long-function`) |
| 🟢 MEDIUM | console.log 없음 (프로덕션) | 자동 (`console-log`) |

---

## 차원 2 — 평가 무결성 (Assessment Integrity) 🔴

교육 시스템의 신뢰도와 직결. 위반 시 즉시 커밋 차단.

### 총괄평가 관련

| 심각도 | 항목 | 측정 방법 |
|---|---|---|
| 🔴 CRITICAL | 제출 전후 모두 API 응답에 `isCorrect` 미포함 | 자동 (`answer-exposure`) |
| 🔴 CRITICAL | 제출 전후 모두 API 응답에 `correctAnswerId` 미포함 | 자동 (`answer-exposure`) |
| 🔴 CRITICAL | 채점 로직이 서버에만 존재 | API route 파일에만 채점 코드 확인 |
| 🟡 HIGH | `quiz.type` 필드 존재 (`FORMATIVE` or `SUMMATIVE`) | DB 스키마 + API 응답 확인 |
| 🟡 HIGH | 총괄평가 `maxAttempts === 1` | Quiz 설정 확인 |
| 🟡 HIGH | 시드 기반 문항 랜덤화 구현 | `shuffleWithSeed(array, studentId + quizId)` 패턴 확인 |
| 🟡 HIGH | 응시 중 이탈 시 자동 저장 | 세션 복구 로직 확인 |

### 형성평가 관련

| 심각도 | 항목 | 측정 방법 |
|---|---|---|
| 🟡 HIGH | 형성평가 `maxAttempts === null` (무제한) | Quiz 설정 확인 |
| 🟡 HIGH | 형성평가 `showAnswerAfter === "IMMEDIATELY"` | Quiz 설정 확인 |
| 🔴 CRITICAL | 제출한 뒤에만, 답을 낸 문항의 정답만 공개 | 제출 전은 자동 (`answer-exposure`), 답을 낸 문항인지는 실제 응답으로 확인 |
| 🟡 HIGH | 오답 즉시 피드백 + 힌트 제공 | UI 확인 |
| 🟡 HIGH | 재시도 버튼 항상 표시 | UI 컴포넌트 확인 |

### 성적 감사

| 심각도 | 항목 | 측정 방법 |
|---|---|---|
| 🟡 HIGH | 성적 변경 시 GradeAuditLog 생성 | `updateGrade()` 함수에 auditLog.create 존재 확인 |
| 🟢 MEDIUM | 응시 시 문항 버전 기록 | `Progress.questionVersion` 필드 저장 확인 |
| 🟢 MEDIUM | 문항 직접 수정 금지 — 버전 생성 패턴 | `question.update()` 대신 `questionVersion.create()` 확인 |

---

## 차원 3 — 심리 안전 (Psychological Safety) 🎓

학생의 학습 의욕과 자존감에 직접 영향. `docs/education-principles.md` 섹션 4 기준.

| 심각도 | 항목 | 측정 방법 |
|---|---|---|
| 🟡 HIGH | "틀렸습니다" 문자열 없음 | 자동 (`negative-feedback`) |
| 🟡 HIGH | "오답입니다" 문자열 없음 | 자동 (`negative-feedback`) |
| 🟡 HIGH | "실패" 단독 표시 없음 | 오답 피드백 UI 검토 |
| 🟡 HIGH | 진도 표시가 성장 중심 | "아직 N개 남았습니다" ❌ → "N개 완료!" ✅ |
| 🟢 MEDIUM | 격려 메시지 사용 | "아직 아니에요", "다시 도전해봐요" 등 |
| 🟢 MEDIUM | 오류 메시지가 수정 방법 안내 | "오류 발생" ❌ → "다시 시도하거나 [방법]을 확인하세요" ✅ |
| 🟢 MEDIUM | 반 평균 비교 표시 없음 | 학습 대시보드 UI 확인 |
| 🟢 MEDIUM | 재시도 횟수 카운터 미표시 (형성평가) | UI 확인 |

---

## 차원 4 — 접근성 (Accessibility WCAG 2.1 AA)

2026년 4월 법적 의무. `docs/wcag-checklist.md` 전체 기준 참조.

| 심각도 | 항목 | 측정 방법 |
|---|---|---|
| 🟡 HIGH | 모든 `<img>`에 `alt` 속성 | 자동 (`img-alt`) |
| 🟡 HIGH | 버튼/링크에 텍스트 또는 `aria-label` | 아이콘 전용 버튼 확인 |
| 🟡 HIGH | 색상 대비 일반 텍스트 4.5:1 이상 | 디자인 시스템 색상 확인 |
| 🟡 HIGH | 키보드로 모든 기능 이용 가능 | Tab키 테스트 |
| 🟡 HIGH | 색상만으로 정보 전달 ❌ | 오류/성공 상태에 아이콘/텍스트 병행 |
| 🟢 MEDIUM | 폼 입력에 `<label>` 연결 | `htmlFor` 속성 확인 |
| 🟢 MEDIUM | 포커스 시각적 표시 | `:focus-visible` 스타일 확인 |
| 🟢 MEDIUM | 인터랙티브 요소 최소 44×44px | CSS 확인 |
| 🟢 MEDIUM | 동영상 자막 제공 | `<video>` 태그 → `<track kind="captions">` 확인 |
| 🟢 MEDIUM | 화면 판독기 논리적 순서 | DOM 구조 확인 |

---

## 차원 5 — 데이터 보호 (Data Privacy)

한국 개인정보보호법 + 미성년자 특별 규정. `docs/education-principles.md` 섹션 5 기준.

| 심각도 | 항목 | 측정 방법 |
|---|---|---|
| 🔴 CRITICAL | 비밀 정보 하드코딩 없음 | 자동 (`hardcoded-secret`) |
| 🔴 CRITICAL | 학생 데이터 제3자 전송 코드 없음 | 외부 API 호출 코드 확인 |
| 🟡 HIGH | 만 14세 미만 보호자 동의 분기 존재 | 회원가입 플로우 확인 |
| 🟡 HIGH | 불필요한 개인정보 필드 없음 (최소 수집) | DB 스키마 확인 |
| 🟡 HIGH | 환경 변수로 민감 정보 관리 | `process.env.*` 패턴 확인 |
| 🟢 MEDIUM | 오류 메시지에 민감 정보 미포함 | catch 블록 오류 메시지 확인 |
| 🟢 MEDIUM | 학생 ID가 URL에 노출 최소화 | API 라우트 패턴 확인 |

---

## 차원 6 — 성능 (Performance)

교육 현장의 다양한 네트워크 환경 고려.

| 심각도 | 항목 | 측정 방법 |
|---|---|---|
| 🟡 HIGH | LCP(최대 콘텐츠풀 페인트) 2.5초 이하 | Lighthouse 측정 또는 목표 설정 |
| 🟢 MEDIUM | 이미지/동영상 CDN 경유 | `src` URL 패턴 확인 |
| 🟢 MEDIUM | 불필요한 리렌더링 없음 | React DevTools 또는 코드 리뷰 |
| 🟢 MEDIUM | 코드 스플리팅 적용 | Next.js dynamic import 또는 React.lazy 확인 |
| 🟢 MEDIUM | 모바일 반응형 768px, 480px | 브라우저 개발자 도구 확인 |

---

## 검증 점수 계산

```
CRITICAL 항목 중 실패 개수 = C_fail
HIGH 항목 통과율 = H_pass / H_total × 100%
MEDIUM 항목 통과율 = M_pass / M_total × 100%

최종 판정:
  APPROVED   → C_fail = 0 AND H_pass율 = 100% AND M_pass율 ≥ 80%
  CONDITIONAL → C_fail = 0 AND H_pass율 = 100% AND M_pass율 < 80%
               (MEDIUM 미통과 항목 다음 스프린트 기술 부채로 기록)
  REJECTED   → C_fail > 0 OR H_pass율 < 100%
```

---

## 루브릭 진화 프로세스

> 루브릭은 한 번 만들고 끝나는 문서가 아닙니다.
> objective-loop이 돌면서 루브릭 자체도 고도화됩니다.

### 루브릭이 진화해야 하는 상황

| 상황 | 예시 | 처리 |
|------|------|------|
| grep 우회 패턴 발견 | "틀렸습니다" → "틀린 것 같네요"로 통과 | 패턴 목록 확장 |
| proxy 타당성 의심 | 버튼 DOM 존재 ≠ 실제 클릭 작동 | 조건 강화 |
| 새 교육 패턴 발견 | 루프 중 반복적으로 같은 문제 발생 | 새 항목 추가 |
| 역효과 관찰 | 점수는 올랐는데 실제 UX 나빠짐 | 항목 재설계 |

### 루브릭 변경 원칙

```
코드 변경   → AI가 자율 결정 (objective-loop 내에서)
rubric 변경 → 반드시 사람이 검토·승인
```

이것이 Goodhart's Law를 방어하는 핵심 메커니즘입니다.
AI는 rubric을 최적화하는 방향으로 탐색하므로,
rubric이 실제 목표를 정확히 반영해야만 올바른 방향으로 수렴합니다.

### 루브릭 버전 관리

루브릭을 변경할 때마다 git 커밋으로 기록하세요:

```bash
git add docs/verification-rubric.md
git commit -m "harness-evolve: rubric [항목명] 강화

변경 이유: [Goodhart's Law 우회 패턴 발견 / 새 교육 패턴 / proxy 타당성]
변경 전: [기존 항목]
변경 후: [새 항목]
발견 경위: objective-loop N회차 루브릭 건강 검사"
```

이 커밋 히스토리가 **하네스의 진화 기록**이자
미래 모델 학습의 **데이터**가 됩니다.

---

## 검증 보고서 형식

```
검증 결과: [기능명]
날짜: YYYY-MM-DD
검증자: [Reviewer 에이전트 또는 사람 이름]

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
차원 1. 기술 검증       ✅ PASS  (HIGH 3/3, MEDIUM 4/5)
차원 2. 평가 무결성     ✅ PASS  (CRITICAL 3/3, HIGH 5/5)
차원 3. 심리 안전       🟡 WARN  (HIGH 3/4 — 재시도 횟수 카운터 발견)
차원 4. 접근성          ✅ PASS  (HIGH 5/5, MEDIUM 7/8)
차원 5. 데이터 보호     ✅ PASS  (CRITICAL 2/2, HIGH 3/3)
차원 6. 성능            🟡 WARN  (HIGH 0/1 — LCP 3.2초 → 개선 필요)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
최종: CONDITIONAL (HIGH 미통과 1개 — LCP 수정 후 재검증)

🔴 즉시 수정 필요:
  없음

🟡 HIGH 미통과 항목:
  - [차원 6] LCP 3.2초 → 목표 2.5초 이하 (이미지 최적화 필요)
  - [차원 3] 재시도 횟수 카운터 표시 → 형성평가에서 제거 필요

기술 부채 등록 (MEDIUM):
  - [차원 1] console.log 2개 발견 — 다음 스프린트 제거
```
