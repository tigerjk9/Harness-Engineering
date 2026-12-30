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

Node.js 20 이상과 git이 있는 컴퓨터에서 Claude Code를 열고 입력합니다.

```
/quickstart
```

환경 점검, Next.js 앱 생성, `CLAUDE.md` 채우기, 커밋 전 검증 켜기, 첫 검증까지 한 번에 진행합니다. 프로젝트 이름과 교육 앱 여부만 답하면 됩니다.

> 이 폴더에는 이미 파일이 있어서 `npx create-next-app .`이 실패합니다. `/quickstart`는 `bash .claude/hooks/scaffold-next.sh`로 하네스 파일을 지키면서 앱을 만듭니다.

### 3단계: 첫 기능 구현

```
/edu-harness 학생 퀴즈 응시 기능을 만들어줘. 형성평가로 설계해줘.
```

"퀴즈 기능 만들어줘"처럼 평소 말로 요청해도 같은 절차로 진행합니다.

---

## 자동으로 일어나는 일

`.claude/settings.json`의 훅이 Claude의 작업을 지켜봅니다. 문제가 없으면 아무 말도 하지 않습니다.

| 시점 | 하는 일 |
|------|---------|
| 세션 시작 | 현재 검증 결과, 끝나지 않은 루프, 마지막 체크포인트를 Claude에게 알립니다 |
| 파일을 고친 직후 | 그 파일의 CRITICAL·HIGH 문제를 `파일:줄`과 고치는 법으로 알립니다. Claude가 바로 고칩니다 |
| 작업을 마치려 할 때 | 바뀐 파일에 CRITICAL·HIGH가 남아 있으면 한 번 되돌려 보냅니다 |
| 커밋할 때 | `verify.sh --full`(정적 검사 + lint + tsc + test)이 REJECTED면 커밋을 막습니다 |
| 푸시·PR | GitHub Actions가 같은 검사를 다시 돌립니다 |

---

## /edu-harness가 하는 일

```
계획·완료 조건 합의 → 교육 설계 → 구현 → 독립 검토 → 검증 → 정리
```

| 단계 | 내용 |
|------|------|
| 1. 계획과 완료 조건 | 영향 파일, 위험, "완료"의 기준을 한 번에 보여 주고 승인받습니다 |
| 2. 교육 설계 | 형성/총괄 구분, 재시도, 정답 공개 시점, 피드백 문구를 정합니다 |
| 3. 구현 | 체크포인트를 만든 뒤 테스트와 함께 구현합니다 |
| 4. 독립 검토 | 구현하지 않은 별도 에이전트(evaluator, pedagogy-reviewer)가 완료 조건과 교육적 적절성을 확인합니다 |
| 5. 검증 | `verify.sh --full` |
| 6. 정리 | `progress.md`를 고치고, 반복될 실수가 있었다면 `CLAUDE.md`에 규칙 한 줄을 더합니다 |

코드 수정은 AI에게 맡기고 검증 기준은 사람이 승인합니다. 기준 파일을 고치려 하면 Claude Code가 먼저 묻습니다.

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

`/quickstart`에서 교육 앱이 아니라고 답하면 `CLAUDE.md`의 교육 도메인 섹션을 지웁니다. 정답 노출이나 피드백 문구 검사는 해당 코드가 없으면 걸리지 않으므로 따로 끌 필요가 없습니다.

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
│   ├── verification-rubric.md       # 검증 기준 (자동 검사 17종 + 사람이 확인할 항목)
│   ├── wcag-checklist.md            # WCAG 접근성 체크리스트
│   ├── decision-log.md              # 아키텍처 결정 기록 (ADR)
│   ├── harness-audit.md             # 분기별 하네스 감사 체크리스트
│   ├── harness-audit-results.md     # 감사 결과 기록
│   └── PRD.md                       # 제품 요구사항 문서
│
├── .husky/pre-commit      # ✅ 커밋 전 verify --full
├── .github/workflows/harness.yml   # ✅ 푸시·PR 때 같은 검사 + 하네스 자체 테스트
│
└── .claude/
    ├── settings.json      # 훅 등록(세션 시작·파일 수정 후·종료 전) + 권한
    ├── agents/            # 🤖 역할별 서브에이전트 7개 (AGENTS.md 역할과 1:1)
    ├── hooks/
    │   ├── harness-hook.mjs      # 🔗 훅 본체
    │   ├── harness-checkpoint.sh # 💾 저장·되돌리기 (작업 파일을 건드리지 않음)
    │   ├── scaffold-next.sh      # 🚀 하네스를 지키며 Next.js 앱 생성
    │   ├── system-check.sh       # 🔧 환경 진단
    │   ├── harness-health.sh     # 🩺 전체 상태
    │   └── harness-evolve.sh     # 📝 규칙 변경 기록
    ├── skills/
    │   ├── quickstart/           # 🚀 처음 한 번
    │   ├── edu-harness/          # 🎓 기능 구현
    │   ├── verify/               # ✅ 검증 엔진 (verify.mjs) + 실행 래퍼 (verify.sh)
    │   ├── execution-loop/       # 🔄 통과할 때까지 수정
    │   ├── objective-loop/       # 🎯 수치 목표까지 개선
    │   └── edu-harness-init/     # 🔧 문서를 코드에 다시 맞춤
    └── tests/             # 🧪 검증 엔진·훅 회귀 테스트 (오탐·미탐 사례 모음)
```

---

## 스킬 카탈로그

| 스킬 | 사용 시점 |
|------|-----------|
| `/quickstart` | 템플릿을 받은 직후 한 번 |
| `/edu-harness` | 새 기능을 만들 때 |
| `/verify` | 지금 상태를 검사할 때 |
| `/execution-loop` | REJECTED나 테스트 실패를 통과할 때까지 고칠 때 |
| `/objective-loop` | 점수·성능 같은 수치 목표까지 올릴 때 |
| `/edu-harness-init` | 문서를 현재 코드에 다시 맞출 때 |

### 주요 명령어

```bash
bash .claude/skills/verify/verify.sh          # 정적 검사: 문제마다 파일:줄과 고치는 법
bash .claude/skills/verify/verify.sh --full   # + lint · tsc · test
bash .claude/hooks/harness-checkpoint.sh checkpoint "라벨"   # 현재 상태 저장
bash .claude/hooks/harness-checkpoint.sh restore [번호]      # 되돌리기 (취소 가능)
bash .claude/hooks/harness-health.sh          # 전체 상태
```

출력 예:

```
🔴 CRITICAL [answer-exposure] 정답 노출 (1건)
   src/app/api/quiz/route.ts:12  응답 본문에 correctAnswerId
   → 응답·브라우저 코드에서 정답 필드를 빼고 서버에서 채점한 결과(score, message)만 보내세요.
CRITICAL_FAIL=1 HIGH=5/5 MEDIUM=10/10 SCORE=80 VERDICT=REJECTED
```

정적 검사가 잡는 것은 패턴으로 드러나는 문제뿐입니다. 재시도 버튼이 실제로 동작하는지, 문구가 학생 연령에 맞는지는 독립 검토 단계와 사람이 확인합니다. 의도한 코드가 걸리면 그 줄에 `// harness-ignore 규칙ID: 이유`를 적습니다.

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
