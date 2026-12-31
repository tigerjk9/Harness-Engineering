# CLAUDE.md — EduHarness Foundation

> 코드 문제는 훅이 자동으로 잡아 알려 줍니다. 이 파일에는 훅이 대신할 수 없는 판단 기준만 둡니다.

---

## 프로젝트 목적

**[YOUR_PROJECT_NAME]** — 교육자를 위한 웹 애플리케이션
- 대상 사용자: [예: 초등학교 교사, 대학생, 온라인 강사]
- 핵심 기능: [예: 퀴즈 생성, 학습 진도 추적, 수업 자료 관리]
- 배포 환경: [예: Vercel, AWS, 로컬 서버]

---

## 일하는 순서

1. 이어서 하는 작업이면 `progress.md`를, 구조를 바꾸거나 새 기능을 만들 때는 `architecture.md`를 먼저 읽는다.
2. 새 기능·화면·API를 만들어 달라는 요청이면 **코드를 쓰기 전에 Skill 도구로 `edu-harness`를 부른다.** 사용자가 `/edu-harness`를 입력하지 않았거나 계획을 이미 승인했어도 부른다. 한두 줄 수정이나 질문에는 부르지 않는다. 단, 수업에 쓸 퀴즈·한 줄 정리·의견 모으기를 새로 만들거나 그 셋 사이에서 활동을 바꾸려는 것이면 `start`를, 만든 앱을 학생 기기에서 열게 해 달라면 `handout`을 부른다.
3. 3개 이상 파일을 바꾸면 계획과 완료 조건을 먼저 보여 주고 승인받는다. 승인은 한 번이면 된다.
4. 여러 파일을 바꾸기 전에 체크포인트를 만든다. 작업 파일은 그대로 남는다.
5. 끝낼 때 `verify.sh --full`을 돌리고, 결과와 변경 요약을 한 줄로 알린다. 기능을 마쳤으면 `progress.md`도 고친다.

실행해 보지 않은 것을 "될 것 같다"고 말하지 않는다. 못 한 것이 있으면 못 했다고 쓴다.

---

## 코딩 규칙

- TypeScript, 함수형 컴포넌트. `any` 대신 구체 타입이나 `unknown` + 타입 가드
- state와 인자를 직접 바꾸지 않는다. 함수 안에서 새로 만든 배열에 `push`하는 것은 괜찮다
- API 라우트·서버 액션·이벤트 핸들러에서 오류를 처리하고, 내부 함수는 호출자에게 넘긴다. 오류 메시지에 민감 정보를 넣지 않는다
- 비밀 정보는 `process.env`로만 읽는다. `NEXT_PUBLIC_`이 붙은 값은 브라우저에 공개된다
- 파일 800줄, 일반 함수 50줄, 컴포넌트 120줄, 제어문 중첩 4단계 이하
- 접근성(WCAG 2.1 AA): `<img>` alt, 아이콘 버튼 aria-label, 키보드만으로 사용, 색상 대비 4.5:1 이상

---

## 먼저 물어볼 것

되돌리기 어려운 일은 실행 전에 사용자에게 확인한다.

- 파일 영구 삭제, `git push --force`, 데이터베이스 스키마 변경
- 인증·권한 로직, 환경 변수, 외부 API 설정 변경
- 학생 데이터를 외부로 보내는 코드
- 검증 기준(`.claude/skills/verify/`, `docs/verification-rubric.md`) 변경. 점수를 올리려고 기준을 낮추지 않는다

---

## 막혔을 때

같은 문제가 두 번 고쳐지지 않으면 같은 방법을 반복하지 말고 원인을 다시 찾는다. 여러 파일이 엉켰다면 되돌린다.

```bash
bash .claude/hooks/harness-checkpoint.sh checkpoint "[기능명] 구현 전"
bash .claude/hooks/harness-checkpoint.sh list
bash .claude/hooks/harness-checkpoint.sh restore [번호]   # 되돌리기 직전 상태도 자동 저장됨
```

컨텍스트가 길어졌거나 세션을 옮길 때는 `progress.md`의 컨텍스트 앵커를 채운다. 시간이나 컨텍스트를 이유로 합의한 기능을 줄이지 않는다.

---

> ⚠️ **교육 앱이 아니라면 아래 섹션(교육 도메인 특수 규칙) 전체를 삭제하세요.**

---

## 교육 도메인 특수 규칙

### 규칙 1 — 형성평가 vs 총괄평가 반드시 구분

| 구분 | 형성평가 Formative | 총괄평가 Summative |
|------|-------------------|-------------------|
| 재시도 | **허용 (권장)** | 불가 |
| 즉각 피드백 | **필수** | 점수와 안내만 제출 후 일괄 |
| 정답 공개 | **제출한 뒤** 바로 | API 응답에 담지 않음 |
| `maxAttempts` | `null` (무제한) | `1` |
| `showAnswerAfter` | `"IMMEDIATELY"` | `"NEVER"` |

- DB에 `quiz.type: "FORMATIVE" | "SUMMATIVE"` 필드 필수
- 형성평가에 총괄평가 로직 적용 = CRITICAL 오류

### 규칙 2 — 학습 안전 환경 (Psychological Safety)

금지 메시지 → 권장 대체:
- "틀렸습니다" → "아직 아니에요. 다시 생각해볼까요?"
- "오답입니다. 0점" → "이번엔 맞지 않았어요. 힌트를 볼까요?"
- "제한 시간 초과" → "시간이 다 됐어요. 다음엔 더 잘 할 수 있을 거예요."
- "학습 완료율 30%" → "벌써 3개 레슨을 마쳤어요!" (성장 중심 표현)
- 형성평가 재시도 버튼 **항상** 제공

### 규칙 3 — 평가 무결성

- 정답 데이터(`isCorrect`, `correctAnswerId`, `answerIndex` 등)를 API 응답이나 브라우저로 내려가는 코드에 넣지 않는다
- 채점은 서버에서만 하고 결과(점수, 메시지, 힌트)만 보낸다
- 유일한 예외: 형성평가는 **제출한 뒤** 채점하는 API에서 정답과 설명을 공개한다. 서버가 가진 평가 유형을 확인한 자리에서, 학생이 답을 낸 문항의 필드만 골라 담는다
  `...(quiz.type === "FORMATIVE" && { isCorrect, correctAnswerId: q.correctAnswerId })`
- 총괄평가는 제출한 뒤에도 정답을 응답에 담지 않는다. 평가 유형을 요청 값(`body.type`)으로 판단하지 않는다
- 문항 순서: 학생마다 시드(seed) 기반 랜덤화 — 재현 가능해야 함
- 성적 변경: `GradeAuditLog` 테이블에 기록 (누가, 언제, 이유)

### 규칙 4 — 교육 콘텐츠 버저닝

- 응시된 문항(Question) 직접 수정 금지 → 새 버전 생성 후 신규 Quiz에 연결
- 기존 Progress/Score는 응시 당시 버전으로 영구 보존

### 규칙 5 — 미성년자 데이터

- 만 14세 미만: 회원가입 시 보호자 동의 플로우 필수
- 수집 최소화: 학습에 직접 필요한 항목만 (이름, 학교, 학번)
- 학생 데이터 제3자 제공 코드 작성 시 → 즉시 중단, 사용자 확인

---

## 주요 명령어

```bash
# ── 프로젝트 명령어 (실제 값으로 교체) ──
[YOUR_DEV_COMMAND]        # 개발 서버
[YOUR_TEST_COMMAND]       # 테스트
[YOUR_LINT_COMMAND]       # 린트
[YOUR_TYPECHECK_COMMAND]  # 타입 체크
[YOUR_BUILD_COMMAND]      # 빌드

# ── 하네스 명령어 ──
bash .claude/skills/verify/verify.sh          # 정적 검사: 파일:줄과 고치는 법 출력
bash .claude/skills/verify/verify.sh --full   # + lint · tsc · test
bash .claude/hooks/harness-health.sh          # 전체 상태
```

## 참고 문서

- `AGENTS.md` 역할 분리 · `docs/education-principles.md` 평가·Bloom·UDL 원칙
- `docs/verification-rubric.md` 검증 기준 · `docs/wcag-checklist.md` 접근성
- `docs/decision-log.md` 결정의 이유 · `docs/example-walkthrough.md` 사용 예
