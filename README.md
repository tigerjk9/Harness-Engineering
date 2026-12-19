# EduHarness Foundation
### 교육자를 위한 AI 코딩 에이전트 하네스 템플릿

[English version →](README.en.md)

---

## 하네스 엔지니어링이란?

AI에게 매번 맥락을 설명하는 대신, **AI가 일관된 품질로 일할 수 있는 환경 자체를 설계**하는 작업입니다.

| | 프롬프트 엔지니어링 | 하네스 엔지니어링 |
|---|---|---|
| 방식 | 매번 맥락을 새로 설명 | 규칙·구조로 미리 위임 |
| 결과 | 일관성 유지 어려움 | 구조적으로 일관된 품질 |

---

## 하네스의 4대 구성 요소

| 구성 요소 | 역할 | 파일 |
|---|---|---|
| 📜 헌법 | AI가 따를 규칙과 원칙 | `CLAUDE.md`, `AGENTS.md` |
| 🏗 작업 구조 | 무엇을 어떻게 만들지 설계도 | `architecture.md`, `progress.md` |
| ✅ 검증 | 결과물 품질 판단 기준 | `.husky/pre-commit`, `docs/verification-rubric.md` |
| 🔄 실행 루프 | 수정→검증→반복 자동화 | `.claude/skills/execution-loop/` |

---

## 빠른 시작 (5분)

### 1단계: 템플릿 가져오기

GitHub **"Use this template"** 버튼 → 새 리포지토리 생성

### 2단계: 한 번에 시작하기

```
/quickstart
```

환경 점검 → CLAUDE.md 초기화 → 첫 검증까지 자동으로 처리합니다. 다른 스킬을 먼저 실행할 필요 없습니다.

> 더 세밀한 초기화가 필요하면 `/edu-harness-init`를 직접 사용하세요.

### 3단계: 첫 기능 구현

```
/edu-harness 학생 퀴즈 응시 기능을 만들어줘. 형성평가로 설계해줘.
```

> 슬래시 커맨드 없이 자연어로도 트리거됩니다.
> "퀴즈 기능 만들어줘", "교사 성적 화면 추가해줘" → 자동으로 `/edu-harness` 워크플로우 실행.

### 4단계 (선택): 커밋 전 자동 검증 켜기

`.husky/pre-commit`은 husky를 연결해야 실제로 돌아갑니다. `/quickstart`가 안내하는 `npx create-next-app` 등으로 `package.json`을 만든 뒤 프로젝트 루트에서:

```bash
npm install --save-dev husky
npm pkg set scripts.prepare=husky   # 이후 npm install 때 자동으로 다시 연결
npx husky                           # git 훅 경로를 .husky로 연결 (pre-commit 파일은 그대로 둠)
```

> `npx husky init`은 `.husky/pre-commit`을 `npm test` 한 줄로 덮어씁니다. init을 쓴다면 [하네스 상세 가이드](docs/harness-guide.ko.md)의 '4. pre-commit 훅 설정' 순서를 따르세요.

---

## /edu-harness 7단계 사이클

이 한 줄이 아래 7단계를 자동으로 실행합니다.

```
계획 → 완료 조건 합의 → 교육 설계 → 구현 → 교육학 검토 → 검증 → 하네스 진화
```

| 단계 | 핵심 | 이유 |
|------|------|------|
| 1. 계획 | 영향 파일·위험 요소 파악 | 코드 작성 전 설계도 |
| 2. 완료 조건 합의 | 스프린트 계약 — "완료"의 기준 명시 | AI와 사람의 기대치 사전 정렬 |
| 3. 교육 설계 | 형성/총괄 구분, 피드백 메시지 설계 | 코드 구조가 교육 목적에 맞는지 확인 |
| 4. 구현 | 단위 테스트 + 접근성 테스트 포함 | 실제 코드 작성 |
| 5. 교육학 검토 | API↔프론트 shape 교차 확인 | 정답 노출·재시도 정책 검증 |
| 6. 검증 | `verify.sh` 6차원 자동 측정 | 점수 기반 APPROVED/REJECTED |
| 7. 하네스 진화 | `CLAUDE.md` 규칙 자동 누적 | 루프가 돌수록 AI 품질 향상 |

루프가 돌수록 `HARNESS_CHANGELOG.md`에 규칙이 쌓이고, 루브릭 허점을 발견하면 수정을 제안합니다.
**코드 수정은 AI에게 위임하고, 루브릭은 사람이 최종 승인**하는 구조가 Goodhart's Law 함정을 막습니다.

---

## 바로 써보기

```
# 퀴즈 응시 (형성평가)
/edu-harness 학생이 객관식 퀴즈를 응시하는 기능을 만들어줘. 형성평가로 설계해줘.

# 퀴즈 응시 (총괄평가)
/edu-harness 기말고사 형식의 퀴즈 응시 기능을 만들어줘. 총괄평가로 설계해줘.

# 교사 성적 관리
/edu-harness 교사가 학생 성적을 조회하고 수정하는 화면을 만들어줘.

# 학생 로그인/회원가입
/edu-harness 학생 로그인과 회원가입 기능을 만들어줘. 만 14세 미만 보호자 동의 플로우 포함해줘.

# 레슨 목록 페이지
/edu-harness 학생이 수강 가능한 레슨 목록 페이지를 만들어줘. 진도율 표시 포함.

# 학습 진도 대시보드
/edu-harness 학생 학습 진도 대시보드를 만들어줘. 성장 중심 표현으로 설계해줘.
```

---

## 교육 앱이 아닌 경우

EduHarness의 기반 구조(헌법·검증·실행 루프)는 모든 프로젝트에 사용할 수 있습니다.

`/edu-harness-init` 초기화 시 Q2에 N으로 답하면 `CLAUDE.md`에서 교육 도메인 섹션을 자동으로 제거합니다.
`verify.sh`의 `[EDU-DOMAIN]` 검사들은 관련 파일(퀴즈·피드백 컴포넌트)이 없을 때 자동으로 통과됩니다.

```
/edu-harness-init
# Q2: 교육 앱인가요? → N
# → CLAUDE.md 교육 도메인 섹션 삭제, 코딩 규칙·검증 구조 유지
```

---

## 파일 구조

```
edu-harness/
├── CLAUDE.md              # 📜 헌법 — AI 핵심 규칙 (프로젝트 목적 + 코딩 규칙 + 교육 도메인)
├── AGENTS.md              # 📜 헌법 — 에이전트 7개 역할 + 도구 권한 매트릭스
├── architecture.md        # 🏗 설계 — 기술 스택, 디렉토리, 데이터 모델
├── progress.md            # 🏗 진행 — 현재 상태, 다음 할 일, 컨텍스트 앵커
├── HARNESS_CHANGELOG.md   # 하네스 진화 이력 (커밋 시 자동 기록)
├── LICENSE                # MIT License
│
├── docs/
│   ├── example-walkthrough.md       # ⭐ 실전 워크스루 (처음이라면 여기부터)
│   ├── customization-guide.ko.md    # 하네스 구축 가이드 (한국어)
│   ├── customization-guide.en.md    # Harness build guide (English)
│   ├── harness-guide.ko.md          # 하네스 상세 가이드 (한국어)
│   ├── harness-guide.en.md          # Harness detailed guide (English)
│   ├── education-principles.md      # 교육학 원칙 참조
│   ├── verification-rubric.md       # 6차원 검증 루브릭 (Dim1~Dim6)
│   ├── wcag-checklist.md            # WCAG 접근성 체크리스트
│   ├── decision-log.md              # 아키텍처 결정 기록 (ADR)
│   ├── harness-audit.md             # 분기별 하네스 감사 체크리스트
│   ├── harness-audit-results.md     # 감사 결과 기록
│   └── PRD.md                       # 제품 요구사항 문서
│
├── .husky/
│   └── pre-commit         # ✅ 커밋 전 자동 검증 (정답 노출·비밀값 차단 + verify)
│
└── .claude/
    ├── settings.json      # 훅 등록 — Bash 실행 후 verify, 프롬프트마다 상태 요약
    ├── agents/            # 🤖 역할별 서브에이전트 7개 (AGENTS.md 역할과 1:1)
    │   ├── planner.md · coder.md · evaluator.md · reviewer.md
    │   └── tester.md · pedagogy-reviewer.md · harness-auditor.md
    ├── hooks/
    │   ├── harness-hook.sh       # 🔗 settings.json 훅 실행 스크립트
    │   ├── harness-health.sh     # 🩺 전체 상태 대시보드
    │   ├── system-check.sh       # 🔧 환경 진단 (19항목)
    │   ├── harness-checkpoint.sh # 💾 Level 2 자기 복구 (git stash)
    │   └── harness-evolve.sh     # 📝 규칙 변경 자동 기록
    └── skills/
        ├── README.md             # 스킬 카탈로그
        ├── quickstart/           # 🚀 원클릭 시작 (환경점검+초기화+검증 one-shot)
        ├── edu-harness/          # 🎓 기능 구현 진입점 (7단계 사이클)
        ├── edu-harness-init/     # 🔧 세밀한 하네스 초기화 (2질문)
        ├── execution-loop/       # 🔄 합격 기준까지 반복
        ├── objective-loop/       # 🎯 수치 목표까지 반복 + 하네스 진화
        └── verify/               # ✅ 6차원 검증
```

---

## 스킬 카탈로그

| 스킬 | 용도 | 사용 시점 |
|------|------|-----------|
| `/quickstart` | **원클릭 시작** — 환경 점검·초기화·첫 검증 one-shot | **클론 직후 맨 처음** |
| `/edu-harness-init` | 세밀한 하네스 초기 설정 | quickstart 후 재설정 필요 시 |
| `/edu-harness` | 7단계 기능 구현 워크플로우 | 모든 기능 구현 |
| `/execution-loop` | 합격 기준 충족까지 자동 반복 | REJECTED 시 |
| `/objective-loop` | 수치 목표 달성 + 하네스 진화 | 점수 개선 목표 시 |
| `/verify` | 6차원 품질 검증 | 단독 검증 |

### 주요 명령어

```bash
bash .claude/hooks/harness-health.sh          # 🩺 전체 상태 한눈에 보기
bash .claude/skills/verify/verify.sh          # 📊 코드 품질 점수 (빠름)
bash .claude/skills/verify/verify.sh --full   # 📊 전체 검증 (lint+tsc+test)
bash .claude/hooks/system-check.sh            # 🔧 환경 진단
```

---

## 하네스 강도 선택

| 강도 | 상황 | AI 자율성 |
|---|---|---|
| 엄격 | 결제·인증, 학생 데이터, 총괄평가 | 낮음 — 매 단계 승인 |
| 균형 | 일반 교육 기능 개발 | **권장** |
| 느슨 | 아이디어 스케치, 초기 프로토타입 | 높음 |

---

## 더 알아보기

- [실전 워크스루: EduQuiz Mini](docs/example-walkthrough.md) ⭐ 처음이라면 여기부터
- [하네스 커스터마이징 가이드](docs/customization-guide.ko.md)
- [하네스 상세 가이드](docs/harness-guide.ko.md)
- [스킬 카탈로그](.claude/skills/README.md)
- [English Guide](docs/harness-guide.en.md)

---

## 기여하기

1. ⭐ **Star**를 눌러주세요
2. 개선 사항은 **Issue**로 제안해주세요
3. 교육 현장 사용 경험은 **Discussions**에 공유해주세요

[MIT License](LICENSE)
