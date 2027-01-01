# EduHarness Foundation — PRD (Product Requirements Document)

> 마지막 업데이트: 2026-12-31

---

## 1. 프로젝트 개요

### 목적

수업에 쓸 웹앱을 Claude Code로 만들 때, 만든 결과가 학생에게 나가기 전에 같은 기준으로 점검되게 하는 **하네스(Harness) GitHub 템플릿**을 제공한다. 규칙 문서, 스킬, 훅, 검증 엔진, 수업 앱 틀로 이루어진다.

### 대상 사용자

| 사용자 | 쓰는 길 |
|---|---|
| 코딩을 해 본 적 없는 교사 | `/start`로 수업 앱 틀(형성평가 퀴즈, 수업 끝 한 줄 정리, 의견 모으기) 가운데 하나를 만들고, `/handout`으로 학생 기기에서 연다 |
| 개발을 하는 교육자, 에듀테크 개발자 | `/quickstart`로 프로젝트를 설정하고, 틀에 없는 기능을 `/edu-harness`로 만든다 |

학생은 Claude를 쓰지 않는다. 교사가 만든 앱만 연다.

### 범위 밖

- 수업 앱 틀은 번호나 별명만 받는 연습용 도구다. 로그인과 성적 처리는 틀에 없다.
- 틀로 만든 앱을 인터넷에 올릴 때(Vercel, Upstash) 올리는 명령은 Claude가 실행하고, 가입, 로그인, 약관 동의는 교사가 직접 한다. 이 경로는 실제로 올려 확인하지 못했다.

---

## 2. 정규 레퍼런스 프레임워크

이 프로젝트는 다음 하네스 엔지니어링 원문 프레임워크를 정규(canonical) 기준으로 삼는다.

### 4대 구성 요소

| 구성 요소 | 정의 | EduHarness 구현 |
|---|---|---|
| 📜 **헌법 (Constitution)** | AI가 반드시 따라야 할 규칙과 원칙 | `CLAUDE.md`, `AGENTS.md` |
| 🏗 **작업 구조 (Work Structure)** | 무엇을 어떻게 만들지 정의하는 설계도 | `architecture.md`, `progress.md` |
| ✅ **검증 (Verification)** | 결과물 품질을 판단하는 기준 | `.claude/skills/verify/`(검증 엔진), `.claude/settings.json`의 훅, `.husky/pre-commit`, `.github/workflows/harness.yml`, `docs/verification-rubric.md` |
| 🔄 **실행 루프 (Execution Loop)** | 수정→검증→반복의 워크플로우 | `.claude/skills/execution-loop/`, `.claude/skills/objective-loop/` |

### 2계층 구조

```
레포지토리 하네스 (Repository Harness) — 회사 취업 규칙
  .claude/ 폴더 전체: 어떤 교육 프로젝트에도 적용 가능한 공통 원칙

  └── 애플리케이션 하네스 (Application Harness) — 팀 업무 매뉴얼
        루트 4개 파일: 이 프로젝트 전용 규칙
```

### 핵심 철학

| 철학 | 정의 | 구현 위치 |
|---|---|---|
| 암묵지→명시지 | 머릿속 "당연한 것"을 AI가 읽을 수 있는 규칙으로 변환 | `docs/customization-guide.ko.md` |
| 위임형 상사 모델 | 목표·기준 제시, 방법은 AI에게 위임 | `docs/harness-guide.ko.md`, `docs/customization-guide.ko.md` |
| 살아있는 문서 | 하네스는 출발점, 사용하면서 진화 | `docs/customization-guide.ko.md`, `HARNESS_CHANGELOG.md` |

---

## 3. 전체 파일 목록 및 역할

### 애플리케이션 하네스 (사용자가 채워야 할 파일)

| 파일 | 역할 | 원문 구성 요소 |
|---|---|---|
| `CLAUDE.md` | AI 핵심 규칙서. 프로젝트 목적, 일하는 순서, 코딩 규칙, 교육 도메인 규칙 | 헌법 |
| `AGENTS.md` | 에이전트 7개의 역할과 도구 권한 | 헌법 |
| `architecture.md` | 시스템 구조 템플릿. 기술 스택, 데이터 모델 | 작업 구조 |
| `progress.md` | 진행 상태. 컨텍스트 앵커, 진행 중, 다음 할 일, 알려진 이슈 | 작업 구조 |

### 레포지토리 하네스 (공통 — 수정 최소화)

**스킬** (`.claude/skills/`)

| 스킬 | 역할 | 부르는 사람 |
|---|---|---|
| `start` | 수업 이야기만 묻고 수업 앱 틀로 앱을 만들어 연다 | 교사 |
| `handout` | 만든 앱을 교실 와이파이나 인터넷으로 학생 기기에서 열게 한다 | 교사 |
| `quickstart` | 환경 점검, 앱 생성, `CLAUDE.md` 채우기, 첫 검증. 처음 한 번 | 개발자 |
| `edu-harness` | 새 기능: 계획과 완료 조건 → 교육 설계 → 구현 → 독립 검토 → 검증 → 정리 | 개발자 |
| `verify` | 검증 실행과, 스크립트가 못 보는 항목의 확인 방법 | 필요할 때 |
| `execution-loop` | REJECTED나 테스트 실패를 통과할 때까지 수정 (최대 5회) | 필요할 때 |
| `objective-loop` | 수치 목표까지 개선 (최대 5회). `measure.sh`로 잰다 | 필요할 때 |
| `edu-harness-init` | `CLAUDE.md`와 `architecture.md`를 현재 코드에 다시 맞춘다 | 필요할 때 |

**검증**

| 파일 | 역할 |
|---|---|
| `.claude/skills/verify/verify.mjs` | 의존성 없는 Node.js 정적 검증 엔진. 규칙 17개를 검사해 문제마다 `파일:줄`과 고치는 법을 출력한다. 판정은 APPROVED, CONDITIONAL, REJECTED, SETUP_REQUIRED, ERROR |
| `.claude/skills/verify/verify.sh` | 엔진 실행 래퍼. `--full`은 lint, tsc, test를 함께 돌린다 |
| `.claude/skills/objective-loop/measure.sh` | baseline/check 모드로 점수와 변화량을 잰다 |
| `docs/verification-rubric.md` | 검증 기준. 자동 검사 17종과 사람이 확인할 항목 |

**훅과 스크립트** (`.claude/settings.json`과 `.claude/hooks/`)

| 파일 | 역할 |
|---|---|
| `.claude/settings.json` | 훅 등록(SessionStart, PostToolUse, Stop)과 권한. `.claude/skills/verify/`를 고치려 하면 먼저 묻고, `.env` 파일 읽기는 막는다 |
| `harness-hook.mjs` | 훅 본체. 세션 시작 때 상태를 알리고, 고친 파일의 CRITICAL·HIGH를 `파일:줄`로 알리고, 남아 있으면 종료를 한 번 되돌린다 |
| `harness-checkpoint.sh` | 작업 폴더를 별도 ref에 저장하고 되돌린다 |
| `scaffold-next.sh` | 하네스 파일을 지키면서 Next.js 앱을 만든다 |
| `lesson-kit.mjs` | 수업 앱 틀 넣기(`add`), 상태(`status`), 선생님 암호(`code`), 교실에서 열기(`class`) |
| `system-check.sh`, `harness-health.sh` | 환경 점검, 전체 상태 |
| `harness-evolve.sh` | `CLAUDE.md` 규칙이 바뀐 커밋을 `HARNESS_CHANGELOG.md`에 기록한다 |

**수업 앱 틀** (`.claude/templates/lesson/`)

| 폴더 | 내용 |
|---|---|
| `base/` | 세 틀이 함께 쓰는 것. 선생님 화면, 응답 저장(`store.ts`), 선생님 암호 확인, QR, 학생 식별값 |
| `quiz/` | 형성평가 퀴즈. 서버에서 채점하고, 답을 낸 문제에 대해서만 힌트나 설명을 보낸다 |
| `ticket/` | 수업 끝 한 줄 정리. 한 줄과 이해 정도 세 단계 |
| `poll/` | 의견 모으기. 보기 하나와 까닭 |

**그 밖**

| 파일 | 역할 |
|---|---|
| `.claude/agents/` | 역할별 서브에이전트 7개 (planner, coder, evaluator, reviewer, tester, pedagogy-reviewer, harness-auditor) |
| `.husky/pre-commit` | 커밋 전에 `verify.sh --full --strict`. REJECTED면 커밋을 막는다 |
| `.github/workflows/harness.yml` | 푸시(main)와 PR에서 자체 테스트(Linux, Windows, macOS), 검증, 수업 앱 틀 빌드와 실행 확인(Linux, macOS) |
| `.claude/tests/` | 검증 엔진, 훅, 수업 앱 틀의 자체 테스트(2027-01-01 기준 505개)와 빌드한 앱을 켜서 확인하는 `lesson-smoke.mjs` |
| `.claude/skills/README.md` | 스킬 목록 |
| `LICENSE` | MIT |

### 문서

| 파일 | 역할 |
|---|---|
| `README.md`, `README.en.md` | 교사가 먼저 읽는 안내와 개발자용 안내. 확인한 것과 못 한 것의 표는 `README.md`에 있다 |
| `docs/example-walkthrough.md` | 처음 따라 하기. 수업 앱 틀로 퀴즈를 만들어 교실에서 열 때까지 |
| `docs/customization-guide.ko.md`, `.en.md` | 하네스 구축 시작 가이드 |
| `docs/harness-guide.ko.md`, `.en.md` | 하네스 상세 사용 가이드 |
| `docs/education-principles.md` | 교육학 원칙. 형성/총괄, Bloom's, UDL, 심리 안전 |
| `docs/wcag-checklist.md` | WCAG 2.1 AA 체크리스트 |
| `docs/verification-rubric.md` | 검증 기준 |
| `docs/decision-log.md` | 결정 기록(ADR) |
| `docs/harness-audit.md`, `docs/harness-audit-results.md` | 분기별 하네스 감사 체크리스트와 결과 기록 |
| `HARNESS_CHANGELOG.md` | 사용자 프로젝트의 규칙 추가 이력과 템플릿 유지보수 기록 |

---

## 4. 교육 도메인 특수 요구사항

규칙의 원문은 `CLAUDE.md`의 "교육 도메인 특수 규칙"이다. 아래는 요약이다.

### 형성평가 vs 총괄평가 (가장 중요)

| 항목 | 형성평가 | 총괄평가 |
|---|---|---|
| 목적 | 학습 과정 피드백 | 학습 결과 측정 |
| 재시도 | 무제한 | 불가 |
| 즉각 피드백 | 필수 | 점수와 안내만 제출 후 일괄 |
| API 정답 공개 | 제출한 뒤에만 허용 | **절대 금지** |
| 성적 반영 | 낮은 가중치 | 정식 반영 |

### 평가 무결성

- 총괄평가 API 응답에 `isCorrect`를 포함해 어떤 정답 필드도 담지 않는다
- 형성평가는 채점하는 API에서, 서버가 가진 평가 유형을 확인한 자리에서, 학생이 답을 낸 문항의 필드만 골라 담는다. 요청 값(`body.type`)으로 평가 유형을 판단하지 않는다
- 채점은 서버에서만 수행
- 시드 기반 문항 랜덤화 (재현 가능)
- GradeAuditLog — 성적 변경 시 불변 감사 로그

### 학습 안전 환경 (Psychological Safety)

```
❌ 금지: "틀렸습니다.", "오답입니다. 0점."
✅ 권장: "아직 아니에요. 다시 생각해볼까요?", "이번엔 맞지 않았어요. 힌트를 볼까요?"
```

### 미성년자 데이터 보호

- 만 14세 미만: 보호자 동의 플로우 필수
- 최소 수집 원칙
- 학습 목적 외 데이터 활용 금지

### 수업 앱 틀이 받는 학생 정보

- 번호나 별명, 학생이 낸 답, 낸 시각만 받는다. 실명, 학번, 연락처를 받는 칸이 없다
- 퀴즈는 고른 보기가 아니라 맞았는지만 남긴다
- 기기마다 무작위 식별값 하나를 브라우저에 저장해 같은 기기의 응답을 한 학생으로 센다
- 학생은 1,000명까지 받고, 선생님 화면의 "응답 모두 지우기"로 지운다. 한 학생은 결과에 쓰는 응답만 남기고, 한 인터넷 주소에서 새 학생은 10분에 200명까지 받는다

---

## 5. 개발 이력

### v1.0 (2026-03-28) — 초기 구축

**구현 내용:**
- CLAUDE.md (교육 도메인 규칙 포함)
- AGENTS.md (Planner/Coder/Reviewer/Tester/Pedagogy Reviewer)
- architecture.md (교육 도메인 엔티티 포함)
- progress.md
- 스킬 3개: edu-component, accessibility, progress-update
- 스킬 2개 추가: assessment-design, learning-flow
- docs: education-principles.md, harness-guide.ko/en.md, wcag-checklist.md
- .husky/pre-commit, .claude/settings.json
- README.md, README.en.md

**프레임워크:** 4대 기둥 (Context/Constraint/Verification/Feedback)

---

### v2.0 (2026-03-29) — 원문 프레임워크 정렬

**배경:** 사용자가 하네스 엔지니어링 원문을 제공하여 프레임워크 불일치 발견

**갭 분석 결과:**

| 원문 개념 | v1.0 | v2.0 |
|---|---|---|
| 실행 루프 | ❌ 없음 | ✅ `.claude/skills/execution-loop/SKILL.md` |
| 2계층 구조 | ❌ 혼재 | ✅ 전체 문서에 반영 |
| 1인 조직화 철학 | ❌ 없음 | ✅ README.md / README.en.md |
| 위임형 상사 모델 | ❌ 없음 | ✅ README, customization-guide, harness-guide |
| 안묵지→명시지 프로세스 | 🟡 [괄호] 뿐 | ✅ `docs/customization-guide.ko.md` 5단계 |
| 원문 4대 구성 요소 용어 | ❌ 우리 용어만 | ✅ 원문 용어 + 기술 기둥 매핑 테이블 |

**신규 파일:**
- `docs/customization-guide.ko.md` — 하네스 구축 시작 가이드
- `.claude/skills/execution-loop/SKILL.md` — 실행 루프 스킬

**수정 파일:**
- README.md, README.en.md — 원문 철학 + 2계층 구조 + 4대 구성 요소 반영
- AGENTS.md — 실행 루프 섹션 + 종료 조건 추가
- docs/harness-guide.ko.md — 2계층 구조, 위임형 상사 모델 추가
- CLAUDE.md — 계층 안내 주석 추가

---

### v3.0 (2026-03-29) — 5-스킬 재편 + 실행 가능 스크립트

**배경:** 8개 스킬이 사용자 인지 부하로 작용. "텍스트만 있는 하네스" 약점 발견.

**핵심 변경:**

| 항목 | 이전 (v2.0) | 이후 (v3.0) |
|---|---|---|
| 스킬 수 | 8개 (모두 동등) | 5개 (2 진입점 + 3 내부) |
| 실행 방식 | 텍스트 지침만 | bash 스크립트 (verify.sh, measure.sh) |
| 점수 측정 | 수동 | `measure.sh baseline/check` 자동 |
| 학습 자료 | 없음 | example-walkthrough.md (SCORE 20→96 시연) |
| 범용 분리 | 없음 | [UNIVERSAL] / [EDU-DOMAIN] 태그 |

**신규 파일 (5개):**
- `.claude/skills/edu-harness/SKILL.md` — 유일한 사용자 진입점
- `.claude/skills/verify/verify.sh` — 결정론적 점수화 스크립트
- `.claude/skills/objective-loop/measure.sh` — delta 측정 스크립트
- `.claude/skills/README.md` — 스킬 카탈로그
- `docs/example-walkthrough.md` — EduQuiz Mini 실전 워크스루

**삭제 (5개):** assessment-design, learning-flow, edu-component, accessibility, progress-update (내용은 edu-harness/SKILL.md에 흡수)

**수정 (6개):** verify/SKILL.md, objective-loop/SKILL.md, CLAUDE.md, .husky/pre-commit, README.md, AGENTS.md

---

### v3.1 (2026-03-29) — MD 파일 구조화 + GitHub 배포

**배경:** 헌법 파일(CLAUDE.md, AGENTS.md)이 AI가 매 작업마다 읽기에 불필요한 노이즈 포함. README.md도 철학적 서술 비중 과다.

**핵심 변경:**

| 파일 | 이전 | 이후 | 감소 |
|------|------|------|------|
| `CLAUDE.md` | 201줄 | 129줄 | -36% |
| `AGENTS.md` | 279줄 | 130줄 | -53% |
| `README.md` | 233줄 | 123줄 | -47% |

**제거 항목 (AI 성능에 영향 없음):**
- CLAUDE.md: 코딩 규칙 코드 예시 블록, 교육 규칙 서술 단락
- AGENTS.md: 역할별 활성화 예시 코드블록, 실행 루프·Objective Loop 설명 (SKILL.md와 완전 중복)
- README.md: 철학적 서술 단락, 중복 예시

**유지 항목:** 모든 실질 규칙, 출력 형식, 제약사항, 워크플로우 다이어그램

**추가:**
- `.gitignore`: `.bkit/`, `docs/.pdca-status.json`, `docs/.pdca-snapshots/`, `.claude/settings.local.json` 제외 (플러그인 자동 생성 파일)
- GitHub 배포: `tigerjk9/Harness-Engineering` 커밋+푸쉬 완료

---

### v4.0 (2026-04-03) — 자동화 메커니즘 5종 완성 + 비교 우위 확보

**배경:** revfactory/harness 벤치마크 비교 분석 → 성능·사용성 양면 개선 랄프 루프 실행

**벤치마크 결과:**

| 차원 | revfactory/harness | EduHarness v3.x | EduHarness v4.0 |
|------|:-----------------:|:--------------:|:--------------:|
| 성능 | 65/100 | 72/100 | **85/100** |
| 직관적 사용성 | 78/100 | 74/100 | **85/100** |

**자동화 메커니즘 5종 완성:**

| 파일 | 변경 | 효과 |
|------|------|------|
| `verify.sh v2.1` | 파일 목록 1회 수집 + `--full` 모드 추가 | ~40% 속도 향상, lint/tsc/test 통합 |
| `pre-commit` | 6→9 체크 (verify --full, 파일 크기, harness-evolve) | CONDITIONAL 커밋 허용, REJECTED 차단 |
| `settings.json` | PostToolUse VERDICT 실시간 표시 | Write/Edit마다 `SCORE=N VERDICT=X` 즉시 확인 |
| `.claude/hooks/system-check.sh` | 신규 — 11개 항목 환경 진단 | 세션 시작 시 자동 실행 |
| `.claude/hooks/harness-evolve.sh` | 신규 — CLAUDE.md staged 시 CHANGELOG 자동 기록 | 하네스 자기진화 이력 자동 추적 |

**UX 개선:**

- `edu-harness-init` 재설계: 10질문 → **2질문 + package.json 자동 감지 + lazy-fill**
- `/harness` 스텁 삭제 → `/edu-harness` 단일 진입점으로 통일
- `harness-init` → `edu-harness-init` 이름 통일
- README "바로 써보기" 6개 copy-paste 예시 추가
- AGENTS.md 모델 라우팅 컬럼 추가 (opus/sonnet 역할 분리)

---

### 2026-04-04 ~ 2026-12-13 — 이 문서에 따로 적지 않은 변경

v4.0 뒤부터 2026-12-13까지의 변경은 이 문서에 이어 적지 않았다. 아래는 커밋 메시지에서 옮긴 것이다. 이 기간의 커밋은 v5.0부터 v11.0까지의 번호를 따로 썼다.

| 날짜 | 변경 |
|---|---|
| 2026-04-04 | 하네스 고도화 커밋 여러 건(온보딩 통합, 도구 권한 매트릭스, 문서 현행화), `harness-init` 스킬을 `edu-harness-init`으로 통합 |
| 2026-04-26 | `/quickstart` 진입점, 에이전트 파일 7개, 영어 가이드 추가 |
| 2026-12-13 | PR #1: 체크포인트 복원, 규칙 기록, pre-commit의 공백 경로, Windows 줄바꿈 수정 |

---

### 2026-12-19 ~ 2026-12-31 — 검증 엔진 재작성 + 선생님용 시작 길

**배경:** 템플릿을 실제 Claude 세션에서 써 본 결과와 독립 검토에서 나온 문제를 고쳤고, 개발을 모르는 교사가 쓰기 어렵다는 지적을 받아 교사용 진입로를 더했다. 변경마다의 맥락은 `HARNESS_CHANGELOG.md`의 템플릿 유지보수 기록에 있다.

| 날짜 | PR | 변경 |
|---|---|---|
| 2026-12-19~20 | #2 | 훅을 프로젝트 루트 기준으로 실행, REJECTED일 때만 Claude에 알림, 읽기 전용 에이전트의 도구 제한, 문서의 사실 오류 정정 |
| 2026-12-20 | #3 | `verify.sh`의 셸 버그 수정(검사 기준은 그대로) |
| 2026-12-30 | #4 | 검증 엔진을 Node.js(`verify.mjs`)로 다시 작성. 훅을 세션 시작, 파일 수정 후, 종료 전으로 교체. 체크포인트를 stash 대신 별도 ref 스냅숏으로 교체. `scaffold-next.sh`, 회귀 테스트, CI 추가 |
| 2026-12-31 | #5 | 형성평가에서 제출한 뒤의 정답 공개를 허용 |
| 2026-12-31 | #6 | 섞어 보낸 보기와 `push`로 모은 채점 결과의 정답 노출을 잡음 |
| 2026-12-31 | #7 | 교사용 `/start`와 `/handout`, 수업 앱 틀 3개, `lesson-kit.mjs`, 교사가 먼저 읽는 순서로 다시 쓴 README, CI의 `lesson-kit` 작업 |
| 2026-12-31 | #8 | CI의 `lesson-kit` 작업을 macOS에서도 실행 |
| 2026-12-31 | #9 | PRD와 결정 기록 갱신 |
| 2026-12-31 | #10 | 검증 엔진이 다른 파일의 함수나 객체 속성에서 온 문항을 prop으로 넘기는 코드를 잡음 |
| 2026-12-31 | #11 | 같은 문항을 API나 서버 액션이 그대로 응답하는 코드도 잡음 |
| 2026-12-31 | #12, #13 | 검증 기준의 한계 설명을 지금 엔진에 맞춤, 하네스 가이드에 `/start`와 `/handout` 안내 추가 |
| 2026-12-31 | #14 | 퀴즈 틀이 학생마다 문항 순서를 섞음. 내용 파일에서 끌 수 있음 |
| 2026-12-31 | #15 | 수업 앱 틀이 한 학생의 반복 응답과 새 학생 번호를 바꿔 가며 쏟아붓는 응답을 막음 |
| 2027-01-01 | #16 | 실제 Claude 대화로 `학생에게 나눠 줘`를 확인하고 찾은 안내의 빈틈 다섯 가지를 고침 |

**이전 버전에서 바뀐 것:**

| 항목 | 이전 | 지금 |
|---|---|---|
| 사용자 진입점 | 개발자용 `/quickstart`와 `/edu-harness` | 교사용 `/start`와 `/handout`이 더해짐 |
| 검증 엔진 | bash 스크립트(`verify.sh`), `src/`만 검사, 점수와 판정만 출력 | Node.js(`verify.mjs`), 프로젝트 전체 검사, 문제마다 `파일:줄`과 고치는 법 출력 |
| 검사할 코드가 없을 때 | 파일을 하나도 검사하지 않고 APPROVED가 나오는 경우가 있었음 | SETUP_REQUIRED (합격이 아님) |
| 훅 | 프롬프트마다 환경 진단과 전체 검증 | 고친 파일만 검사하고 문제가 있을 때만 알림 |
| 체크포인트 | `git stash` | `refs/harness/checkpoints/`의 스냅숏 |
| 자체 테스트와 CI | 없음 | 자체 테스트 505개, GitHub Actions 작업 3종 |
| 형성평가 정답 공개 | 응답에 담지 못함 | 제출한 뒤, 답을 낸 문항만 |

---

## 6. 기술적 결정 사항

날짜순 기록이다. 뒤의 결정이 앞의 결정을 바꾼 경우 뒤의 것이 유효하다. 2026-12-30 이후의 결정은 이유와 결과를 `docs/decision-log.md`에 ADR로 적었다.

| 날짜 | 결정 | 이유 |
|---|---|---|
| 2026-03-28 | GitHub Template Repository 방식 선택 | 원문에서 명시적으로 GitHub 권장; "Use this template" 버튼으로 쉬운 복사 |
| 2026-03-28 | 교육 도메인 특수 규칙을 CLAUDE.md에 직접 포함 | AI 에이전트가 자동 로드하므로 별도 참조 불필요 |
| 2026-03-28 | Bloom's taxonomy + UDL + GradeAuditLog + QuestionVersion 포함 | 교육 웹앱과 일반 웹앱의 핵심 차별점 |
| 2026-03-29 | 원문 4대 구성 요소를 정규 프레임워크로 채택 | 사용자 제공 원문이 canonical; 기술 기둥은 구현 관점으로 병기 |
| 2026-03-29 | 실행 루프 최대 5회 제한 | 무한 루프 방지, 5회 후 사용자 판단 개입 |
| 2026-03-29 | 8스킬 → 5스킬 재편 | 사용자는 2개만 기억; 나머지는 내부 오케스트레이션 |
| 2026-03-29 | verify.sh + measure.sh bash 스크립트 | AI 해석 비결정론 제거 — 같은 코드 = 같은 점수 |
| 2026-03-29 | objective-loop = 탐색 문제 + Goodhart's Law 방어 | rubric이 목표가 되는 순간의 퇴화 방지; rubric 변경은 사람 승인 필수 |
| 2026-03-29 | 헌법 파일 경량화 — 코드 예시·서술 단락 제거 | AI가 매 작업마다 읽는 파일은 규칙만; 예시는 교육 효과 없이 컨텍스트만 소비 |
| 2026-03-29 | AGENTS.md에서 스킬 중복 섹션 제거 | 실행 루프·Objective Loop 설명은 SKILL.md가 단일 진실 소스; AGENTS.md는 역할 정의만 담당 |
| 2026-04-03 | verify.sh quick/full 2-mode 분리 | settings.json hook은 quick(빠름)으로, pre-commit + /edu-harness는 full(정확)으로 — 속도와 정확성 모두 확보 |
| 2026-04-03 | harness-init 10질문 → 2질문 + lazy-fill | 프론트-로딩 안티패턴 제거; 기술 스택·사용자 설명은 첫 /edu-harness 실행 시 자동 추론 |
| 2026-04-03 | /harness 스텁 삭제, /edu-harness 단일 진입점 | 명명 혼동 제거; edu- 접두사로 교육 도메인 특화 명확화 |
| 2026-04-03 | system-check.sh 환경 진단 도구 추가 | 세션 시작 전 런타임·하네스 파일·npm 스크립트 11개 항목 자동 검증 |
| 2026-12-30 | 검사할 코드가 없으면 SETUP_REQUIRED (ADR-003) | 파일을 하나도 검사하지 않고 APPROVED가 나왔음 |
| 2026-12-30 | 훅은 고친 파일만 검사하고 문제가 있을 때만 알림 (ADR-004) | 프롬프트마다 3초 넘게 걸렸고 어느 파일의 무엇이 문제인지 알려 주지 않았음 |
| 2026-12-30 | 체크포인트를 별도 ref의 스냅숏으로 저장 (ADR-005) | stash는 작업 파일을 치웠고 깨끗한 상태에서는 만들어지지 않았음 |
| 2026-12-30 | 검증 엔진을 Node.js로 다시 작성, verify.sh는 래퍼 (ADR-006) | bash 스크립트는 `src/`만 검사했고 문제의 위치를 알려 주지 않았음 |
| 2026-12-31 | 형성평가는 제출한 뒤 답을 낸 문항의 정답을 공개 (ADR-007) | 정답을 바로 공개하라는 규칙과 응답에 담지 말라는 규칙이 부딪쳤음 |
| 2026-12-31 | 교사용 진입로는 미리 만든 수업 앱 틀을 넣는 방식 (ADR-008) | 개발을 모르는 교사가 쓰기 어렵다는 지적 |
| 2026-12-31 | 수업 앱 틀은 로그인 없이 번호나 별명만 받음 (ADR-009) | 가입 없이 수업 시간에 바로 쓰고, 실명이나 학번을 받지 않기 위해 |
| 2026-12-31 | 개발 서버는 이 컴퓨터에서만 열고 학생 기기에는 빌드한 앱을 엶 (ADR-010) | 개발 서버가 같은 와이파이에 열려 정답이 든 파일을 읽을 수 있었음 |
| 2026-12-31 | 틀의 정답 노출은 타입과 켜서 확인하는 스크립트로 막음 (ADR-011) | 당시 검증 엔진이 함수가 돌려준 값이나 객체의 속성으로 문항을 통째로 넘기는 prop을 잡지 못했음. 같은 날 규칙을 더함 |
| 2026-12-31 | 장난 응답은 자리와 속도로 줄이고 선생님 암호는 잠그지 않음 (ADR-012) | 한 기기가 17초 만에 응답 자리를 다 채웠고, 암호를 잠그면 학생이 선생님 화면을 잠글 수 있음 |

---

## 7. 미완료 / 다음 단계

### 끝난 것

- [x] GitHub 원격 리포지토리 생성 (`tigerjk9/Harness-Engineering`)
- [x] Template Repository 설정 완료 (2026-04-03)
- [x] 파일 크기(800줄 초과) 검사 (`long-file` 규칙)
- [x] GitHub Actions CI (`.github/workflows/harness.yml`, 2026-12-30)
- [x] LICENSE 파일 추가 (MIT)
- [x] `docs/customization-guide.en.md` (영어 버전)

### 확인하지 못한 것

`README.md`의 "확인한 것과 못 한 것" 표가 기준이다. 2027-01-01 기준으로 실제 Claude 대화에서 인터넷에 올리기, 데스크톱 앱 화면에서의 `/start`, 다른 기기의 교실 와이파이 접속, Vercel 배포와 실제 Upstash 연결, 맥에서 직접 써 보기, 학생 30명의 실제 기기 동시 접속이 남아 있다.

### 알려진 한계

- 검증 엔진은 다음 경우에 문항이 정답째 나가도 잡지 못한다 (2026-12-31 확인). 수업 앱 틀은 타입과 `lesson-smoke.mjs`로 막는다 (ADR-011)
  - 서버 컴포넌트가 prop으로 받은 문항을 다시 클라이언트 컴포넌트에 넘길 때
  - 다른 파일의 함수나 상수가 `{ id: q.id, correctChoiceId: q.correctChoiceId }`처럼 정답 필드를 골라 적은 목록을 만들고, API가 평가 유형을 확인하지 않은 채 그대로 응답할 때. 채점 결과와 모양이 같아 구별하지 못한다. 낱말 목록으로 만든 문항(`words.map((w) => ({ prompt: w.word, …, answer: 0 }))`)도 같다
  - 객체나 클래스의 메서드가 돌려준 문항(`quizService.getAll()`), 이름만으로 하는 일을 알 수 없는 함수를 거친 문항
  - 대괄호로 꺼낸 문항(`quiz["questions"]`), `Promise.all(quiz.questions.map(async …))`로 만든 목록
  - 언어별로 나눈 문항 묶음을 번호로 고른 뒤 언어로 꺼낼 때(`units[step][lang]`). 문항 하나에서 언어별 글을 고른 것(`cards[step][lang]`)과 모양이 같아 구별하지 못한다
  - 정답 필드를 지우는 코드(`delete q.answer`, `q.answer = undefined`)가 같은 함수에 있을 때. 사본에서 지웠는지 구별하지 않으므로, 사본만 지우고 원본을 넘기면 놓친다
  - 가져온 컴포넌트가 어느 파일인지 찾지 못할 때(`tsconfig.json`의 `baseUrl`을 쓴 `components/Player`)
- 검증 엔진에 폴더나 파일을 인자로 주면 그 밖의 파일은 읽지 않으므로, 다른 파일에서 가져온 문항을 알아보지 못한다. 인자 없이 돌린 전체 검사로 판정한다
- 수업 앱 틀에는 로그인이 없어 주소를 아는 사람은 누구나 응답을 보낼 수 있다. 한 학생 번호가 차지하는 자리와 한 인터넷 주소에서 새로 들어오는 학생 수는 막지만, 교실 와이파이 방식에서 `X-Forwarded-For`를 꾸미면 피할 수 있다. 새 학생 제한을 일부러 채우면 같은 주소의 다른 새 학생이 최대 10분 막힌다 (ADR-009, ADR-012)
- 선생님 암호는 잇따라 틀려도 잠기지 않는다. 학생이 일부러 틀려 선생님 화면을 잠그는 것을 피하려고 정한 것이다 (ADR-012)
- 퀴즈 틀은 문항 순서만 섞고 보기 순서는 섞지 않는다. 순서는 기기에 저장한 학생 번호로 정하므로, 저장을 막은 브라우저에서는 새로 열 때마다 달라진다

### 추후 고려

- [ ] WCAG 2.2 업데이트 (WCAG 2.1 → 2.2, 9개 신규 기준)
- [ ] UDL 3.0 업데이트 (정체성·소속감 원칙)
- [ ] .github/ISSUE_TEMPLATE/ (이슈 템플릿)
- [ ] CONTRIBUTING.md 추가
- [ ] package.json + lint-staged 설정
- [ ] example-walkthrough.en.md (영어 버전)

---

## 8. 검증 기준

이 템플릿이 성공적인지 판단하는 기준:

| # | 기준 | 확인하는 방법 |
|---|---|---|
| 1 | 코딩을 모르는 교사가 README만 읽고 `/start`로 수업 앱을 연다 | `/start` 흐름은 화면 없이 도는 Claude Code 세션에서 한 번 확인(README 표). 교사가 README만 읽고 따라 하는 것과 데스크톱 앱 화면은 확인하지 못함 |
| 2 | 답을 내기 전에 학생 기기로 가는 것에 정답, 힌트, 설명이 없다 | `lesson-smoke.mjs`가 퀴즈 틀의 학생 화면과 빌드 결과물에서 정답 필드 이름(`correctChoiceId`)과 힌트, 설명 문장을 검색하고 CI가 돌림. 다른 두 틀에는 정답이 없음 |
| 3 | AI 에이전트가 형성평가에 재시도 금지 로직을 적용하지 않는다 | 독립 검토(pedagogy-reviewer)와 사람. 정적 검사로는 알 수 없음 |
| 4 | 총괄평가 API 응답에 정답이 포함되지 않는다 | 검증 엔진의 `answer-exposure` 규칙과 회귀 사례, 독립 검토에서 실제 응답 확인 |
| 5 | 실행 루프가 5회 이내에 합격 기준을 충족한다 | `/execution-loop`가 5회에서 멈추고 사용자에게 알림. 5회 안에 통과한 비율을 잰 기록은 없음 |
| 6 | 개발자가 `/quickstart`로 애플리케이션 하네스를 구축한다 | 뼈대 만들기와 검증은 CI가 돌림. `/quickstart` 대화 흐름을 확인한 기록은 없음 |
