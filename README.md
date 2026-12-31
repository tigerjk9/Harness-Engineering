<div align="center">

# EduHarness Foundation

**수업에 쓸 웹앱을 말로 만들고, 학생에게 내보내기 전에 점검까지 맡기는 Claude Code 템플릿**

[압축 파일로 받기](https://github.com/tigerjk9/Harness-Engineering/archive/refs/heads/main.zip) · [템플릿으로 내 저장소 만들기](https://github.com/tigerjk9/Harness-Engineering/generate) · [English](README.en.md)

<img src="docs/images/quiz-hint.jpg" width="230" alt="형성평가 퀴즈 학생 화면. 답이 틀리면 힌트를 보여 주고 다시 풀기 버튼이 나온다">&nbsp;
<img src="docs/images/ticket-student.jpg" width="230" alt="수업 끝 한 줄 정리 학생 화면. 이해 정도를 새싹 세 단계로 고르고 한 줄을 쓴다">&nbsp;
<img src="docs/images/poll-student.jpg" width="230" alt="의견 모으기 학생 화면. 질문에 생각을 고르고 까닭을 쓴다">

</div>

Claude에게 `/start`라고 입력하고 수업 이야기에 답하면, 위 세 가지 가운데 하나가 선생님 컴퓨터에서 열립니다. 코드는 Claude가 씁니다. 정답이 학생 화면에 새지 않는지는 점검 도구가 확인합니다.

두 부류가 씁니다.

- **코딩을 해 본 적 없는 선생님**: `/start` 하나로 수업 앱을 만들고, `학생에게 나눠 줘`로 교실에서 엽니다. 바로 아래부터 읽으면 됩니다.
- **개발을 하는 교육자·에듀테크 개발자**: 틀에 없는 기능을 `/edu-harness`로 만들고, 훅과 검증 도구를 자기 프로젝트에 맞게 고칩니다. [개발하는 분께](#개발하는-분께)로 가면 됩니다.

## 준비물

| | 무엇 | 비고 |
|---|---|---|
| Claude | [Claude 데스크톱 앱](https://code.claude.com/docs/en/desktop-quickstart)의 Code 탭, 또는 Claude Code CLI | **유료 요금제가 필요합니다.** 무료 요금제에는 Claude Code가 들어 있지 않습니다. Pro는 월 20달러, 연간 결제는 200달러입니다([요금 안내](https://claude.com/pricing), 2026-12-31 확인) |
| Node.js | [nodejs.org](https://nodejs.org)에서 LTS(20 이상) 설치 | 앱을 실행하는 데 씁니다 |
| Git | [git-scm.com](https://git-scm.com)에서 설치 | Claude가 앱을 만들고 저장할 때 씁니다 |
| 인터넷 | 만들고 고치는 동안 | Claude와 대화하고 앱의 뼈대를 내려받습니다 |

Node.js와 Git의 설치 화면은 기본값 그대로 넘기면 됩니다. 설치한 뒤에는 Claude를 완전히 껐다가 다시 엽니다. 학교 컴퓨터는 설치에 관리자 권한이 필요할 수 있습니다.

> [!NOTE]
> Claude는 만 18세 이상만 쓸 수 있습니다. 학생은 Claude를 쓰지 않습니다. 선생님이 만든 앱만 엽니다.

## 세 단계로 시작하기

**1. 템플릿을 받습니다.**

[압축 파일](https://github.com/tigerjk9/Harness-Engineering/archive/refs/heads/main.zip)을 받아 문서 폴더 같은 곳에 풉니다. 풀린 폴더 안에 같은 이름의 폴더가 또 있으면 안쪽 폴더를 씁니다. `CLAUDE.md` 파일이 바로 보이는 폴더가 맞습니다.

GitHub를 쓰는 분은 [템플릿으로 내 저장소 만들기](https://github.com/tigerjk9/Harness-Engineering/generate)로 저장소를 만들어 `git clone`으로 받아도 됩니다.

**2. Claude에서 그 폴더를 엽니다.**

데스크톱 앱이라면 Code 탭에서 작업 위치를 Local로 두고 받은 폴더를 고릅니다. 폴더를 신뢰할지 물으면 허용합니다. 허용해야 이 템플릿의 자동 점검이 돕니다.

**3. `/start`를 입력합니다.**

```
/start
```

Claude가 어떤 활동인지, 몇 학년 무슨 과목의 어떤 내용인지 묻습니다. 답하고 나면 앱의 뼈대를 내려받고(3~5분), 수업 내용을 채워 보여 줍니다. 문제와 정답이 맞는지는 선생님이 확인합니다. 도중에 Claude가 명령을 실행해도 되는지 물으면 허용합니다.

끝나면 주소 두 개와 선생님 암호를 받습니다. 주소는 보통 아래와 같고, 3000번을 다른 프로그램이 쓰고 있으면 숫자가 달라집니다.

| | 주소 | 누가 |
|---|---|---|
| 학생 화면 | `http://127.0.0.1:3000` | 학생이 답을 내는 곳 |
| 선생님 화면 | `http://127.0.0.1:3000/teacher` | 응답을 모아 보는 곳. 암호를 넣어야 열립니다 |

이 주소는 선생님 컴퓨터에서만, Claude가 앱을 켜 둔 동안만 열립니다. 같은 와이파이의 다른 기기에서는 열리지 않습니다. 다음 날에는 같은 폴더를 Claude에서 열고 `앱 다시 열어 줘`라고 말합니다. 학생 기기에서 열려면 [학생에게 나눠 주기](#학생에게-나눠-주기)를 봅니다.

## 바로 쓰는 틀 세 가지

세 틀 모두 번호나 별명만 받습니다. 로그인이 없고, 학생의 실명이나 학번을 묻지 않습니다.

### 형성평가 퀴즈

객관식 문제를 한 화면에 하나씩 풉니다. 틀리면 "아직 아니에요"와 힌트가 나오고 몇 번이든 다시 풉니다. 맞히면 까닭을 설명해 줍니다. 문제 순서는 학생마다 섞고, 같은 기기에서 다시 열면 같은 순서로 나옵니다. 문제가 적으면 순서가 같은 학생도 있습니다. 채점은 서버에서 합니다. 답을 낸 문제에 대해서만, 틀리면 힌트를 맞히면 설명을 학생 화면으로 보냅니다.

<p>
<img src="docs/images/quiz-start.jpg" width="200" alt="퀴즈 시작 화면. 번호나 별명을 쓰고 시작한다">&nbsp;
<img src="docs/images/quiz-done.jpg" width="200" alt="퀴즈를 모두 풀면 새싹이 꽃을 피운 화면이 나온다">&nbsp;
<img src="docs/images/quiz-teacher.jpg" width="430" alt="선생님 화면. 참여한 학생 수, 문제별로 한 번에 맞힌 학생 수 막대, 학생별 푼 문제 수가 보인다">
</p>

선생님 화면에서는 문제마다 한 번에 맞힌 학생이 몇 명인지 봅니다. 막대가 짧은 문제가 다시 짚을 문제입니다. 선생님 화면의 문제 번호는 적힌 순서라서 학생이 푸는 순서와 다를 수 있습니다. 수업 중에는 "1번 문제" 대신 문제 내용으로 말해 주세요.

### 수업 끝 한 줄 정리

수업을 마치기 전에 오늘 배운 것을 한 줄로 쓰고, 이해 정도를 새싹 세 단계(아직 어려워요, 조금 알 것 같아요, 친구에게 설명할 수 있어요)로 고릅니다.

<p>
<img src="docs/images/ticket-teacher.jpg" width="560" alt="한 줄 정리 선생님 화면. 이해 정도별로 학생이 쓴 한 줄이 묶여 보인다">
</p>

선생님 화면은 "아직 어려워요"를 고른 학생의 글부터 보여 줍니다.

### 의견 모으기

질문 하나에 생각을 고르고 까닭을 씁니다. 까닭은 쓰지 않아도 됩니다. 선생님 화면에서 보기별 인원을 막대로, 까닭을 그 아래에 봅니다. 학급 회의나 토론의 출발점으로 씁니다.

<p>
<img src="docs/images/poll-teacher.jpg" width="560" alt="의견 모으기 선생님 화면. 보기별 인원 막대와 학생이 쓴 까닭이 보인다">
</p>

> 화면 속 문제와 응답은 시연용으로 넣은 것입니다.

## 고칠 때 하는 말

만든 뒤에는 평소 말로 고칩니다.

| 하고 싶은 일 | 이렇게 말합니다 |
|---|---|
| 문제 내용 바꾸기 | `3번 문제를 더 쉬운 말로 바꿔 줘` |
| 문제 늘리기 | `문제를 5개로 늘려 줘` |
| 모두 같은 순서로 풀기 | `문제를 적힌 순서대로 나오게 해 줘` |
| 다른 단원으로 | `내용을 분수의 덧셈으로 바꿔 줘` |
| 다른 활동으로 | `의견 모으기로 바꿔 줘` |
| 다음 날 다시 열기 | `앱 다시 열어 줘` |
| 암호를 잊었을 때 | `선생님 암호 알려 줘` |
| 학생 기기에서 열기 | `학생에게 나눠 줘` |

수업 내용은 `src/lesson/content.ts` 한 파일에 있습니다. 직접 열어 고쳐도 됩니다.

폴더 하나에 앱은 하나입니다. 활동을 바꾸면 지금 화면이 새 활동으로 바뀌고, 쓰던 내용은 `.lesson-backup/` 폴더에 남습니다. 두 앱을 함께 쓰려면 압축 파일을 다른 폴더에 한 번 더 풉니다. 이미 응답을 받은 뒤에 문제나 보기를 바꾸면, 퀴즈와 의견 모으기는 고치기 전에 받은 응답을 결과에서 빼고 몇 개를 뺐는지 선생님 화면에 알려 줍니다. 깨끗하게 시작하려면 "응답 모두 지우기"를 누릅니다.

틀에 없는 기능은 `문제마다 제한 시간 30초를 넣어 줘`처럼 말합니다. Claude가 계획을 먼저 보여 주고, 승인받은 뒤 만듭니다.

## 학생에게 나눠 주기

`학생에게 나눠 줘`라고 말하면 Claude가 점검을 다시 돌린 뒤 두 방법 가운데 고르게 합니다.

| | 교실 와이파이로 열기 | 인터넷에 올리기 |
|---|---|---|
| 가입 | 필요 없음 | Vercel 계정과 응답 저장소(Upstash) 연결 |
| 열리는 곳 | 선생님 컴퓨터와 같은 와이파이 | 어디서나 |
| 열려 있는 동안 | 선생님 컴퓨터가 켜져 있는 동안 | 계속 |
| 응답이 저장되는 곳 | 선생님 컴퓨터의 `.data/` 폴더 | 선생님이 연결한 저장소 |

어느 쪽이든 선생님 화면에 학생용 주소와 QR이 나옵니다. "QR만 크게 띄우기"를 누른 화면을 TV나 빔프로젝터에 보여 줍니다. 그 화면에는 학생 별명과 응답이 나오지 않습니다. 응답 목록은 선생님만 보는 화면에서 엽니다.

교실 와이파이로 열어 둔 동안 내용을 고쳤다면 Claude에게 다시 열어 달라고 해야 바뀐 내용이 보입니다.

> [!WARNING]
> **교실 와이파이 방식**은 학교 와이파이가 기기끼리의 연결을 막아 두면 열리지 않습니다. 수업 전에 휴대폰 한 대로 먼저 열어 보세요. Windows가 네트워크 액세스를 허용할지 물으면 허용해야 합니다.
>
> **인터넷에 올리는 방식**은 이 템플릿을 만들면서 실제로 올려 보지 못했습니다. 가입, 로그인, 약관 동의는 선생님이 직접 합니다. Vercel 무료 요금제의 약관은 "personal or non-commercial use"로만 쓰도록 정하고 있습니다([약관](https://vercel.com/legal/terms)). 수업에 쓰는 것이 여기에 드는지는 약관에 적혀 있지 않으니 학교 방침과 함께 판단하세요.

### 학생 정보

- 앱이 받는 것은 번호나 별명, 학생이 낸 답, 낸 시각입니다. 퀴즈는 고른 보기가 아니라 맞았는지만 남깁니다. 기기마다 무작위 식별값 하나를 브라우저에 저장해 같은 기기의 응답을 한 학생으로 셉니다.
- 수업이 끝나면 선생님 화면의 "응답 모두 지우기"로 지웁니다.
- 응답은 3,000건까지 받습니다. 퀴즈는 답을 한 번 낼 때마다 1건입니다.
- 선생님 암호 칸은 입력하는 글자를 가립니다. "암호 보이게 하기"는 학생이 화면을 보지 않을 때만 누르세요.
- 로그인이 없는 도구입니다. 주소를 아는 사람은 누구나 응답을 보낼 수 있고, 다른 친구의 별명을 쓸 수도 있습니다. 결과는 수업을 돕는 참고 자료로 보고 성적에는 쓰지 마세요. 장난 응답이 쌓이면 "응답 모두 지우기"로 비우고 다시 받습니다.
- 학생 여럿이 태블릿 한 대를 돌려 쓸 때는, 다 낸 화면에 나오는 "다음 친구 차례예요"(퀴즈는 "다음 친구가 풀게요")를 누르고 넘겨줍니다. 누르지 않고 이어서 내면 같은 학생으로 세어져, 한 줄 정리와 의견은 앞 친구의 것이 지워집니다.
- 퀴즈의 정답은 `src/lesson/content.ts`에 그대로 적혀 있습니다. 이 폴더를 GitHub에 올린다면 비공개 저장소로 하거나 수업이 끝난 뒤에 올리세요.

## 점검이 하는 일

Claude가 파일을 고칠 때마다 점검 도구가 그 파일을 읽고, 문제가 있으면 Claude에게 파일과 줄 번호를 알려 줍니다. Claude는 그 자리에서 고칩니다. 선생님에게는 결과만 전합니다.

잡는 것의 예:

- 정답이 학생 브라우저로 가는 코드
- "틀렸습니다", "오답"처럼 학생을 위축시키는 문구
- 화면 낭독기가 읽지 못하는 그림과 선택지
- 코드에 그대로 적힌 비밀번호나 키

점검이 보지 못하는 것도 있습니다. 문제의 내용이 교과에 맞는지, 문구가 학년에 맞는지는 선생님이 확인해야 합니다. 전체 기준은 [docs/verification-rubric.md](docs/verification-rubric.md)에 있습니다.

## 확인한 것과 못 한 것

2026-12-31, Windows 11과 Node.js 22에서 확인했습니다. macOS 항목은 GitHub Actions에서 확인했습니다.

| 확인한 것 | 방법 |
|---|---|
| 압축 파일로 받은 폴더에서 뼈대 만들기 → 틀 넣기 → 점검 → 빌드 | git 저장소가 아닌 폴더에서 세 틀을 차례로 실행 |
| 세 틀의 학생 화면과 선생님 화면 | 휴대폰 폭(375px)과 데스크톱에서 직접 눌러 제출하고 결과 확인. 퀴즈는 키보드만으로 끝까지 풀어 봄. "다음 친구 차례예요"를 누르고 낸 응답이 다른 학생으로 세어지는 것도 확인 |
| 답 받기, 결과 정리, 지우기, 잘못된 요청 거절 | 빌드한 앱을 켜서 확인하는 스크립트(`node .claude/tests/lesson-smoke.mjs quiz`, `ticket`, `poll`) |
| 학생 기기로 가는 것에 정답·설명·힌트가 없음 | 같은 스크립트가 학생 화면의 응답과 빌드 결과물(`.next/static`, 미리 만든 화면)에서 검색 |
| 선생님 암호 없이는 응답을 볼 수도 지울 수도 없음 | 암호 없이, 틀린 암호로 요청 |
| `npm run dev`는 이 컴퓨터에서만 열림 | 켠 뒤 같은 컴퓨터의 내부 주소로 접속해 거부되는지 확인 |
| 교실 와이파이 방식 | 같은 컴퓨터에서 내부 주소(`http://`로 시작하는 주소)로 열어, QR 화면과 한 기기가 한 학생으로 세어지는지 확인 |
| 인터넷 저장소에 저장·조회·삭제 | Upstash와 같은 방식으로 응답하는 시험용 서버에 연결 |
| 실제 Claude 대화에서 `/start`의 전체 흐름 | 압축을 푼 것과 같은 새 폴더에서 화면 없이 도는 Claude Code 세션(Sonnet) 하나를 세 번 이어 감. `/start` → 활동·학년·과목을 답함 → 문제를 확인하고 "좋아요". 초등 3학년 분수 퀴즈가 만들어졌고, 점검 통과와 상태 저장 뒤 주소와 암호를 받음. 만들어진 앱에 답을 내고 선생님 화면 결과까지 확인 |
| macOS에서 뼈대 만들기 → 틀 넣기 → 점검 → 빌드 → 켜서 확인 | GitHub Actions의 macOS 실행기(Apple Silicon, Node.js 22)가 세 틀을 차례로 실행. Linux 실행기도 같은 단계를 돌림 |
| 하네스 자체 테스트 501개 | `node --test .claude/tests/verify.test.mjs .claude/tests/hooks.test.mjs .claude/tests/lesson-kit.test.mjs` |

코드와 보안은 만든 사람과 다른 검토자가 따로 읽었고, 고친 뒤 한 번 더 확인받았습니다. 고치지 않고 남긴 것은 [학생 정보](#학생-정보)와 아래 표에 적었습니다.

| 못 한 것 | 이유 |
|---|---|
| 실제 Claude 대화에서 `학생에게 나눠 줘`의 흐름 | 스킬이 시키는 명령은 직접 실행했지만, 대화로는 돌려 보지 않았습니다 |
| Claude 데스크톱 앱 화면에서의 `/start` | 화면 없이 도는 세션으로만 확인했습니다. 명령을 허용할지 묻는 창은 보지 못했습니다 |
| 다른 기기(학생 휴대폰)에서 교실 와이파이로 접속 | 한 컴퓨터에서만 확인했습니다. 학교 와이파이 환경은 저마다 다릅니다 |
| Vercel에 올리기와 실제 Upstash 연결 | 계정이 필요한 단계라 실행하지 않았습니다 |
| macOS에서 브라우저로 화면 눌러 보기, `npm run dev`, 교실 와이파이 방식, Claude 대화 | 맥에서 직접 써 보지 않았습니다. GitHub Actions의 틀 작업은 뼈대 만들기부터 켜서 확인하는 스크립트까지만 돌립니다 |
| 학생 30명이 실제 기기로 동시에 접속 | 한 컴퓨터에서 요청 30개를 한꺼번에 다섯 번 보내 150건이 모두 저장되는 것만 확인했습니다 |
| 응답을 일부러 쏟아붓는 장난 | 막는 장치가 없습니다. 3,000건이 차면 지우고 다시 받아야 합니다 |

문제를 만나면 [Issue](https://github.com/tigerjk9/Harness-Engineering/issues)로 알려 주세요.

---

## 개발하는 분께

### 하네스 엔지니어링

AI에게 매번 맥락을 설명하는 대신, AI가 일관된 품질로 일할 수 있는 환경을 설계하는 작업입니다.

| | 프롬프트 엔지니어링 | 하네스 엔지니어링 |
|---|---|---|
| 방식 | 매번 맥락을 새로 설명 | 규칙·구조로 미리 위임 |
| 결과 | 일관성 유지 어려움 | 같은 기준으로 검사한 결과 |

이 템플릿은 네 가지로 이루어져 있습니다.

| 구성 요소 | 역할 | 파일 |
|---|---|---|
| 규칙 | AI가 따를 규칙과 원칙 | `CLAUDE.md`, `AGENTS.md` |
| 작업 구조 | 무엇을 어떻게 만들지 | `architecture.md`, `progress.md` |
| 검증 | 결과물 품질 판단 기준 | `.claude/skills/verify/`, `.husky/pre-commit`, `docs/verification-rubric.md` |
| 실행 루프 | 수정 → 검증 → 반복 | `.claude/skills/execution-loop/` |

### 빠른 시작

Node.js 20 이상과 git이 있는 컴퓨터에서 Claude Code를 열고 입력합니다.

```
/quickstart
```

환경 점검, Next.js 앱 생성, `CLAUDE.md` 채우기, 커밋 전 검증 켜기, 첫 검증까지 진행합니다. 프로젝트 이름, 교육 앱 여부, 앱을 지금 만들지만 답하면 됩니다. 이 폴더에는 이미 파일이 있어서 `npx create-next-app .`이 실패하므로, `bash .claude/hooks/scaffold-next.sh`가 하네스 파일을 지키면서 앱을 만듭니다.

그다음부터는 기능을 요청합니다.

```
/edu-harness 학생이 객관식 퀴즈를 응시하는 기능을 만들어줘. 형성평가로 설계해줘.
```

"퀴즈 기능 만들어줘"처럼 평소 말로 요청해도 같은 절차로 진행합니다.

<details>
<summary>요청 예시 더 보기</summary>

```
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

</details>

### 자동으로 일어나는 일

`.claude/settings.json`의 훅이 Claude의 작업을 지켜봅니다. 문제가 없으면 아무 말도 하지 않습니다.

| 시점 | 하는 일 |
|------|---------|
| 세션 시작 | 현재 검증 결과, 끝나지 않은 루프, 마지막 체크포인트를 Claude에게 알립니다 |
| 파일을 고친 직후 | 그 파일의 CRITICAL·HIGH 문제를 `파일:줄`과 고치는 법으로 알립니다. Claude가 바로 고칩니다 |
| 작업을 마치려 할 때 | 바뀐 파일에 CRITICAL·HIGH가 남아 있으면 한 번 되돌려 보냅니다 |
| 커밋할 때 | `verify.sh --full`(정적 검사 + lint + tsc + test)이 REJECTED면 커밋을 막습니다 |
| 푸시·PR | GitHub Actions가 같은 검사를 다시 돌립니다 |

### /edu-harness가 하는 일

| 단계 | 내용 |
|------|------|
| 1. 계획과 완료 조건 | 영향 파일, 위험, "완료"의 기준을 한 번에 보여 주고 승인받습니다 |
| 2. 교육 설계 | 형성/총괄 구분, 재시도, 정답 공개 시점, 피드백 문구를 정합니다 |
| 3. 구현 | 체크포인트를 만든 뒤 테스트와 함께 구현합니다 |
| 4. 독립 검토 | 구현하지 않은 별도 에이전트(evaluator, pedagogy-reviewer)가 완료 조건과 교육적 적절성을 확인합니다 |
| 5. 검증 | `verify.sh --full` |
| 6. 정리 | `progress.md`를 고치고, 반복될 실수가 있었다면 `CLAUDE.md`에 규칙 한 줄을 더합니다 |

코드 수정은 AI에게 맡기고 검증 기준은 사람이 승인합니다. 기준 파일을 고치려 하면 Claude Code가 먼저 묻습니다.

### 스킬

| 스킬 | 사용 시점 |
|------|-----------|
| `/start` | 수업 앱 틀로 바로 만들 때 (코딩을 몰라도 됨) |
| `/handout` | 만든 앱을 학생 기기에서 열 때 |
| `/quickstart` | 개발 프로젝트로 처음 설정할 때 한 번 |
| `/edu-harness` | 새 기능을 만들 때 |
| `/verify` | 지금 상태를 검사할 때 |
| `/execution-loop` | REJECTED나 테스트 실패를 통과할 때까지 고칠 때 |
| `/objective-loop` | 점수·성능 같은 수치 목표까지 올릴 때 |
| `/edu-harness-init` | 문서를 현재 코드에 다시 맞출 때 |

### 명령어

```bash
bash .claude/skills/verify/verify.sh          # 정적 검사: 문제마다 파일:줄과 고치는 법
bash .claude/skills/verify/verify.sh --full   # + lint · tsc · test
bash .claude/hooks/harness-checkpoint.sh checkpoint "라벨"   # 현재 상태 저장
bash .claude/hooks/harness-checkpoint.sh restore [번호]      # 되돌리기 (취소 가능)
bash .claude/hooks/harness-health.sh          # 전체 상태
bash .claude/hooks/system-check.sh            # 환경 점검
```

수업 앱 틀은 `lesson-kit.mjs`가 다룹니다. 앱(`package.json`)이 있어야 합니다.

```bash
node .claude/hooks/lesson-kit.mjs list            # 틀 목록
node .claude/hooks/lesson-kit.mjs add quiz        # 틀 넣기 (quiz | ticket | poll)
node .claude/hooks/lesson-kit.mjs status          # 지금 상태 (JSON)
node .claude/hooks/lesson-kit.mjs code            # 선생님 암호 보기 (--new 로 새로 만들기)
npm run class                                     # 빌드한 뒤 같은 와이파이에서 열리게 실행
```

`add`는 직접 고친 파일을 덮어쓰지 않습니다. 고친 파일이 있으면 목록을 보여 주고 멈추며, `--force`를 주면 `.lesson-backup/`에 이름 끝에 `.bak`를 붙여 남기고 바꿉니다. 앱을 처음 만들 때 생긴 기본 화면도 바꾸기 전에 같은 폴더에 남깁니다. `package.json`의 `dev`가 `next dev`로 시작하고 주소 옵션(`-H`)이 없으면 `-H 127.0.0.1`을 붙입니다. 개발 화면은 수업 내용 파일을 들여다볼 수 있는 주소를 함께 열기 때문에 다른 기기에 열어 주지 않습니다. 응답은 `.data/responses.json`에, 선생님 암호는 `.env.local`의 `TEACHER_CODE`에 둡니다. 둘 다 `.gitignore`에 들어갑니다. `KV_REST_API_URL`과 `KV_REST_API_TOKEN`이 있으면 파일 대신 Upstash Redis에 저장합니다.

검증 출력 예:

```
🔴 CRITICAL [answer-exposure] 정답 노출 (1건)
   src/app/api/quiz/route.ts:12  응답 본문에 correctAnswerId
   → 응답·브라우저 코드에서 정답 필드를 빼고 서버에서 채점한 결과(score, message)만 보내세요.
CRITICAL_FAIL=1 HIGH=5/5 MEDIUM=10/10 SCORE=80 VERDICT=REJECTED
```

정적 검사가 잡는 것은 패턴으로 드러나는 문제뿐입니다. 재시도 버튼이 실제로 동작하는지, 문구가 학생 연령에 맞는지는 독립 검토 단계와 사람이 확인합니다. 의도한 코드가 걸리면 그 줄에 `// harness-ignore 규칙ID: 이유`를 적습니다. 형성평가에서 답을 낸 뒤 그 문항의 정답을 보여 주는 코드는 `ℹ️`로 알리기만 하고 막지 않습니다.

### 파일 구조

<details>
<summary>펼쳐 보기</summary>

```
├── CLAUDE.md              # AI 핵심 규칙 (프로젝트 목적 + 코딩 규칙 + 교육 도메인)
├── AGENTS.md              # 에이전트 7개 역할 + 도구 권한
├── architecture.md        # 기술 스택, 디렉토리, 데이터 모델
├── progress.md            # 현재 상태, 다음 할 일, 컨텍스트 앵커
├── HARNESS_CHANGELOG.md   # 하네스 변경 이력
│
├── docs/
│   ├── example-walkthrough.md       # 처음 따라 하기 (수업 앱 틀)
│   ├── customization-guide.ko.md    # 하네스 구축 가이드
│   ├── harness-guide.ko.md          # 하네스 상세 가이드
│   ├── education-principles.md      # 교육학 원칙
│   ├── verification-rubric.md       # 검증 기준 (자동 검사 17종 + 사람이 확인할 항목)
│   ├── wcag-checklist.md            # 접근성 체크리스트
│   ├── decision-log.md              # 결정 기록
│   ├── harness-audit.md             # 분기별 하네스 감사 체크리스트
│   └── images/                      # README 화면
│
├── .husky/pre-commit      # 커밋 전 verify --full
├── .github/workflows/harness.yml   # 푸시·PR 때 같은 검사 + 자체 테스트 + 수업 앱 틀 빌드
│
└── .claude/
    ├── settings.json      # 훅 등록 + 권한
    ├── agents/            # 역할별 서브에이전트 7개
    ├── hooks/
    │   ├── harness-hook.mjs      # 훅 본체
    │   ├── harness-checkpoint.sh # 저장·되돌리기
    │   ├── scaffold-next.sh      # 하네스를 지키며 Next.js 앱 생성
    │   ├── lesson-kit.mjs        # 수업 앱 틀 넣기·암호·교실에서 열기
    │   ├── system-check.sh       # 환경 점검
    │   ├── harness-health.sh     # 전체 상태
    │   └── harness-evolve.sh     # 규칙 변경 기록
    ├── templates/lesson/  # 수업 앱 틀 (base + quiz · ticket · poll)
    ├── skills/
    │   ├── start/                # 수업 앱 처음 만들기
    │   ├── handout/              # 학생에게 나눠 주기
    │   ├── quickstart/           # 개발 프로젝트 초기 설정
    │   ├── edu-harness/          # 기능 구현
    │   ├── verify/               # 검증 엔진 (verify.mjs) + 실행 래퍼 (verify.sh)
    │   ├── execution-loop/       # 통과할 때까지 수정
    │   ├── objective-loop/       # 수치 목표까지 개선
    │   └── edu-harness-init/     # 문서를 코드에 다시 맞춤
    └── tests/             # 검증 엔진·훅·수업 앱 틀 테스트
```

</details>

### 교육 앱이 아닌 경우

`/quickstart`에서 교육 앱이 아니라고 답하면 `CLAUDE.md`의 교육 도메인 섹션을 지웁니다. 정답 노출이나 피드백 문구 검사는 해당 코드가 없으면 걸리지 않으므로 따로 끌 필요가 없습니다.

### 하네스 강도

| 강도 | 상황 | AI 자율성 |
|---|---|---|
| 엄격 | 결제·인증, 학생 데이터, 총괄평가 | 낮음. 매 단계 승인 |
| 균형 | 일반 교육 기능 개발 | 권장 |
| 느슨 | 아이디어 스케치, 초기 프로토타입 | 높음 |

### 더 읽을 것

- [처음 따라 하기](docs/example-walkthrough.md)
- [하네스 커스터마이징 가이드](docs/customization-guide.ko.md)
- [하네스 상세 가이드](docs/harness-guide.ko.md)
- [스킬 목록](.claude/skills/README.md)
- [English Guide](docs/harness-guide.en.md)

## 만든 사람과 라이선스

[tigerjk9](https://github.com/tigerjk9)가 만들었습니다. [MIT License](LICENSE)로 공개합니다. 개선 제안과 수업에서 써 본 경험은 [Issue](https://github.com/tigerjk9/Harness-Engineering/issues)로 보내 주세요.
