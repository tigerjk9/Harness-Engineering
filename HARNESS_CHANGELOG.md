# HARNESS_CHANGELOG.md — 하네스 진화 기록

> `CLAUDE.md` 규칙이 바뀐 커밋에서 pre-commit 훅이 자동으로 기록합니다.
> 하네스가 어떻게 성장했는지 한눈에 볼 수 있습니다.
>
> 형식: YYYY-MM-DD | 수정 파일 | 추가된 규칙 | 발견 맥락

---

## 규칙 추가 이력

| 날짜 | 파일 | 추가된 규칙 | 발견 맥락 |
|------|------|------------|-----------|
| _(사용자 프로젝트의 첫 `/edu-harness` 실행 후 여기에 기록이 쌓입니다)_ | | | |

---

## 예시 — 실제 프로젝트에서 이렇게 쌓입니다

> 아래는 예시입니다. 실제 프로젝트에서 이 레포지토리를 사용하면 자동으로 채워집니다.

| 날짜 | 파일 | 추가된 규칙 | 발견 맥락 |
|------|------|------------|-----------|
| 2026-01-15 | CLAUDE.md | 초기 하네스 설정 완료 — EduQuiz Mini 프로젝트 | /quickstart 실행 |
| 2026-01-22 | verify.sh | QuizCard fieldset 검사 추가 — aria 접근성 위반 발견 | QuizCard 구현 중 스크린리더 테스트 |
| 2026-02-08 | CLAUDE.md | 형성평가 재시도 버튼 필수 규칙 추가 | 교육학 검토에서 학생 좌절 패턴 발견 |
| 2026-03-01 | verification-rubric.md | GradeAuditLog 감사 로그 MEDIUM 항목 추가 | 성적 변경 버그 발생 후 추적 필요성 확인 |

---

## 이 파일 사용법

- AI가 자동으로 기록합니다 — 직접 편집하지 않아도 됩니다
- 직접 편집하거나 삭제해도 됩니다
- 규칙이 쌓일수록 이 파일이 **하네스의 성장 연대기**가 됩니다
- 다음 프로젝트 시작 시 이 파일을 보면 어떤 패턴이 반복됐는지 알 수 있습니다

---

## 템플릿 유지보수 기록

> 템플릿 자체의 변경 기록입니다. 위 '규칙 추가 이력'(사용자 프로젝트용) 집계에는 들어가지 않습니다.

| 날짜 | 파일 | 변경 | 맥락 |
|------|------|------|------|
| 2026-12-19 | `.claude/settings.json`, `.claude/hooks/harness-hook.sh`, `.claude/agents/*`, `.husky/pre-commit`, README·docs | 훅을 프로젝트 루트 기준으로 실행, `SETUP_REQUIRED` 판정 잘림·delta 기본값 수정, REJECTED일 때만 Claude에 알림(additionalContext). 읽기 전용 에이전트 5개에 `tools:` 제한. pre-commit REJECTED 원인 안내 보강. 문서 사실 오류(husky 순서, 없는 `/harness` 스킬, 링크, 워크스루 점수) 정정, README 파일 트리·pre-commit 활성화 안내 갱신 | 템플릿 정비 |
| 2026-12-20 | `.claude/skills/verify/verify.sh`, `.claude/skills/objective-loop/measure.sh`, `.claude/skills/execution-loop/SKILL.md`, `.husky/pre-commit`, `.gitignore` 대상 파일 | verify.sh 셸 버그만 수정(검사 기준·배점·판정 규칙은 그대로): GNU xargs 빈 입력 때문에 `<img>` 없는 TSX 프로젝트가 REJECTED 되던 오탐 제거, 공백·따옴표가 든 경로를 검사에서 빠뜨리던 문제(CRITICAL 포함) 수정, 800줄 검사의 `total` 오필터 수정, awk·grep `\s` → `[[:space:]]`. measure.sh·execution-loop의 `VERDICT=[A-Z]+` 잘림과 `grep -c \|\| echo 0` 수정. pre-commit의 해당 오탐 안내 제거. `.gitignore`에 있던 `.omc/`·`docs/.pdca-snapshots/` 추적 해제(파일은 로컬에 유지) | 소유자 요청 |
| 2026-12-30 | `.claude/skills/verify/verify.mjs`(신규), `.claude/hooks/*`, `.claude/settings.json`, 스킬 6개, `CLAUDE.md`, `progress.md`, `.husky/pre-commit`, `.github/workflows/harness.yml`(신규), `.claude/tests/`(신규), 문서 | 검증 엔진을 Node로 다시 작성: 프로젝트 전체 검사(`src/` 고정 해제), 문제마다 파일:줄과 고치는 법 출력, 주석·문자열 구분, 정답 노출을 응답 본문·클라이언트 번들 기준으로 판정, JS/JSX 포함, 검사 대상 없음을 합격으로 치지 않음, 이유를 적는 `harness-ignore` 예외. **검사 기준이 바뀌었습니다**(항목 수 HIGH 5·MEDIUM 10 고정, 오탐·미탐 사례는 `.claude/tests/cases.mjs`). 훅을 세션 시작·파일 수정 후·종료 전으로 교체(프롬프트마다 3초 넘게 걸리던 검사 제거). 체크포인트를 stash 대신 별도 ref 스냅숏으로 교체. `scaffold-next.sh` 추가. 스킬과 `CLAUDE.md`를 줄이고 독립 검토를 서브에이전트 호출로 명시. CI와 회귀 테스트 추가 | 소유자 요청 |
| 2026-12-30 | `.claude/skills/verify/verify.mjs`, `verify.sh`, `.claude/hooks/harness-checkpoint.sh`, `harness-hook.mjs`, `.husky/pre-commit`, `.claude/settings.json`, `.gitignore`, `.claude/tests/` | 독립 검토에서 나온 결함 수정. 검증: 링크 경로에서 검사 없이 통과하던 문제, `app/test/` 같은 라우트를 건너뛰던 문제, JSX 본문의 `image/*`·`Don't` 뒤 코드가 가려지던 문제, 변수·`map`·펼침·`new Response`·서버 액션 반환·prop 값·JSON import로 나가는 정답 미탐, 채점 함수 인자·`filter`·구조분해를 정답 노출로 보던 오탐, 비밀값·문구·접근성 규칙의 오탐과 미탐, 없는 경로를 합격으로 치던 문제. `--full`은 tsc 전에 `next typegen`을 돌린다(새로 만든 Next 16 앱이 커밋되지 않던 문제). 체크포인트: 나중에 `.gitignore`에 넣은 파일이나 폴더 자리에 놓인 무시 파일이 되돌리기에서 사라지던 문제, 중첩 git 저장소 경고. pre-commit: 스테이징한 내용 기준 검사 추가 | 별도 검토자가 두 차례 재현한 결함. 회귀 사례 96개, 스크립트 테스트 15개로 고정 |
| 2026-12-30 | `.claude/skills/verify/verify.mjs`, `CLAUDE.md`, `.claude/skills/edu-harness/SKILL.md`, `.claude/tests/` | `answerIndex`·`correctOptionIndex`·`rightAnswer`와, 보기 옆에 적힌 `answer`도 정답으로 판정. 새 기능 요청이면 코드를 쓰기 전에 Skill 도구로 `edu-harness`를 부르도록 안내 문구를 고침 | 실제 Claude 세션 시험. 정답 필드 이름으로 `answerIndex`를 골랐는데 검증이 알아보지 못했고, 평범한 말로 요청하자 스킬을 부르지 않아 체크포인트와 독립 검토가 빠졌음. 회귀 사례 11개 추가(모두 107개) |
| 2026-12-30 | `.claude/hooks/harness-hook.mjs`, `.claude/skills/verify/verify.mjs`, `.claude/tests/` | 이름이 같은 개인 스킬(`~/.claude/skills`)이 프로젝트 스킬을 가리면 세션 시작 때 알리고, 프로젝트의 `SKILL.md`를 직접 읽게 함. 보기 옆에 적힌 `correct`·`solution`·`key` 번호도 정답으로 판정 | 두 번째 세션 시험. `edu-harness`를 불렀지만 전역에 있던 옛 버전이 실행돼 체크포인트와 독립 검토가 빠졌음. 이번에는 정답 필드 이름이 `key`였음. 회귀 사례 3개, 스크립트 테스트 1개 추가(모두 110개, 16개) |
| 2026-12-30 | `.claude/skills/verify/verify.mjs`, `.claude/agents/evaluator.md`, `.claude/tests/` | 정답 이름이 낯설어도 값으로 판정. 문항 데이터에서 `keyChoiceId`처럼 정답을 뜻하는 말이 든 필드의 값이 보기 중 하나를 가리키면 정답으로 보고(`studentAnswer` 같은 학생 답안은 제외), 그 이름을 다른 파일의 응답에서도 찾음. evaluator는 명령을 하나씩 실행하고, 이어 붙인 명령이 막히면 나눠서 다시 실행 | 세 번째 세션 시험. 새 절차가 독립 검토까지 끝까지 돌았지만, 정답 이름이 `keyChoiceId`라 검증기가 알아보지 못했고 evaluator는 첫 명령이 권한에 막히자 코드만 읽었음. 회귀 사례 30개 추가(모두 140개) |
| 2026-12-31 | `CLAUDE.md`, `.claude/skills/verify/verify.mjs`, `docs/verification-rubric.md`, `.claude/skills/*/references/`, `.claude/tests/` | 정답 공개를 형성평가에서 제출한 뒤에만 허용. 채점하는 처리 안에서 서버가 가진 평가 유형을 `FORMATIVE`로 확인하고 필드를 골라 담으면 `harness-ignore` 없이 통과. 총괄평가의 `showAnswerAfter`는 `"NEVER"`로 통일 | 세 번째 세션 시험에서 교육 검토자가 지적. 정답을 바로 공개하라는 규칙과 응답에 담지 말라는 규칙이 부딪쳐, 만든 퀴즈가 몇 번을 풀어도 정답을 알려 주지 않았음. 회귀 사례 110개 추가 |
| 2026-12-31 | `.claude/skills/verify/verify.mjs`, `docs/verification-rubric.md`, `.claude/tests/` | 보기를 섞거나 걸러서 통째로 보내는 응답(`next.choices.sort(…)`)과, `push`로 모은 채점 결과를 평가 유형 확인 없이 보내는 응답을 정답 노출로 판정. 정답률 계산(`getPassRate`)과 다른 함수의 `push`가 걸리던 문제 수정. 경로를 지정해 검사해도 Prisma 스키마를 읽음. 회귀 사례 19개 추가 | 병합 뒤 독립 검토에서 지적. 보기마다 정답 여부가 든 구조에서 아직 풀지 않은 문항의 정답이 나갔고, 총괄평가 결과를 `push`로 모으면 예전부터 알아보지 못했음 |
| 2026-12-31 | `.claude/skills/start/`·`handout/`(신규), `.claude/hooks/lesson-kit.mjs`(신규), `.claude/templates/lesson/`(신규), `.claude/tests/lesson-kit.test.mjs`(신규), `CLAUDE.md`, `.claude/skills/quickstart/`·`edu-harness/`, `.claude/hooks/system-check.sh`·`harness-hook.mjs`, `.claude/settings.json`, `.github/workflows/harness.yml`, README·docs | 코딩을 모르는 선생님용 진입로 추가. `/start`가 수업 이야기만 묻고 수업 앱 틀(형성평가 퀴즈·수업 끝 한 줄 정리·의견 모으기)로 앱을 만들어 띄움. `/handout`이 교실 와이파이나 인터넷으로 학생 기기에서 열게 함. `CLAUDE.md`에 두 스킬로 가는 조건 한 줄 추가. 환경 점검은 Node.js 20 기준으로 맞추고, 앱이 없는 새 템플릿에서 정상인 상태를 경고하지 않음. `/quickstart`의 `git add -A` 안내 삭제. CI에 틀 테스트와 실제 앱 빌드 추가. README를 선생님이 먼저 읽는 순서로 다시 씀 | 설치·비용·여는 법·나눠 주는 법 안내가 없고 첫 화면이 개발 용어여서, 개발을 모르는 선생님이 쓰기 어렵다는 지적. Vercel에 올리는 경로와 다른 기기의 교실 와이파이 접속은 확인하지 못함 |
| 2026-12-31 | `.claude/hooks/lesson-kit.mjs`, `.claude/templates/lesson/`, `.claude/tests/lesson-smoke.mjs`(신규), `.claude/tests/lesson-kit.test.mjs`, `.claude/skills/start/`·`handout/`, `.github/workflows/harness.yml`, README | 수업 앱 틀을 독립 검토(코드, 보안)에 맡기고 지적을 반영. `npm run dev`를 이 컴퓨터에서만 열리게 함(`next dev -H 127.0.0.1`). 응답 파일은 없을 때만 빈 것으로 보고, 깨진 파일은 이름을 바꿔 남김. 문제나 보기를 고치기 전에 받은 응답은 결과에서 빼고 몇 개인지 알림. 요청은 크기를 확인한 뒤 읽고, 없는 보기는 받지 않음. 선생님 암호는 8자, 입력 칸은 가림. `.gitignore`는 git에 물어 확인하고 이미 올라간 파일을 알림. 기본 화면도 바꾸기 전에 백업. 교실 모드는 켜진 개발 서버를 알아챔. 화면이 바뀔 때 키보드 자리를 옮김. 앱을 켜서 확인하는 스크립트를 CI에 추가 | 보안 검토: 개발 서버가 같은 와이파이에 열려 있었고, 개발용 주소로 `content.ts`(정답 포함)를 읽을 수 있었음. 저장 파일을 한 번 읽지 못하면 다음 저장이 모은 응답을 덮어썼음. 코드 검토: 윈도우에서 `npm run dev`가 켜진 채 `npm run class`를 돌리면 개발 서버로 연결됐고, 문제를 지우면 "4/3"처럼 셌음. 틀 도구 테스트 16개 → 22개(모두 311개) |
| 2026-12-31 | `.claude/templates/lesson/`, `.claude/hooks/lesson-kit.mjs`, `.claude/tests/`, README, `.claude/skills/handout/` | 다 낸 화면에 "다음 친구 차례예요" 단추 추가(한 기기를 돌려 쓸 때 다음 학생을 따로 셈). `next dev --turbopack`처럼 옵션이 붙은 dev 명령에도 `-H 127.0.0.1`을 붙이고, 주소를 직접 정한 명령은 알림. 백업 파일은 `.bak`로 남김. 크기를 알려 주지 않는 요청도 정해진 크기까지만 읽음. 받기만 하는 평가는 모두 답하면 "끝까지 완료"로 셈. QR을 크게 띄우거나 양식으로 돌아올 때 키보드 자리 유지 | 수정분 독립 확인. README가 "화면을 닫고 다시 열라"고 안내했지만 기기 번호가 브라우저에 남아 있어 그대로였고, 뒤 학생의 응답이 앞 학생 것을 덮어썼음. 린트가 `.lesson-backup/`의 백업 파일까지 검사했음. 틀 도구 테스트 22개 → 24개(모두 313개) |
| 2026-12-31 | `.github/workflows/harness.yml`, README | CI의 `lesson-kit` 작업을 Linux와 macOS에서 실행. README "확인한 것과 못 한 것" 표의 macOS 줄을 확인한 것으로 옮기고, 맥에서 직접 써 보지 않은 것(브라우저로 화면 눌러 보기, `npm run dev`, 교실 와이파이 방식, Claude 대화)은 못 한 것으로 남김 | 틀을 넣어 빌드하고 켜 보는 단계가 Linux에서만 돌고 있었음. macOS 실행기(Apple Silicon)에서 세 틀 모두 통과 |
| 2026-12-31 | `docs/PRD.md`, `docs/decision-log.md` | PRD를 지금 저장소에 맞춤: 대상 사용자 두 부류, 파일 목록(스킬 8개, 검증 엔진, 훅, 수업 앱 틀, CI, 자체 테스트), 2026년 12월 이력, 결정 표, 끝난 것과 알려진 한계. 개발 이력의 v3.1을 날짜순으로 옮김. 결정 기록에 ADR-006~011 추가(검증 엔진 재작성, 형성평가 정답 공개, 교사용 진입로, 로그인 없는 틀, 개발 서버 주소, 틀의 정답 노출 방어) | PRD의 갱신 날짜와 개발 이력이 2026-04-03에 멈춰 있었고 `/edu-harness`를 유일한 진입점으로 적고 있었고, 이미 있는 CI와 LICENSE가 미완료로 남아 있었음. 2026-12-30 이후의 결정 가운데 ADR로 남지 않은 것이 있었음 |
| 2026-12-31 | `.claude/skills/verify/verify.mjs`, `.claude/tests/cases.mjs`, `docs/PRD.md`, `docs/decision-log.md` | 서버 페이지가 다른 파일의 함수가 돌려준 값(`getQuiz()`)이나 가져온 객체의 속성(`quiz.questions`)으로 문항을 정답째 클라이언트 컴포넌트의 prop에 넘기면 정답 노출로 판정. 변수, 구조분해, `Promise.all`, 순서 섞기, 모음 파일을 거친 경우도 따라감. 필드를 골라 담은 것과 서버 컴포넌트에 넘기는 것은 잡지 않음 | `/edu-harness`로 만든 앱에서 이런 코드가 APPROVED로 통과했음. 고치기 전 엔진으로 새 회귀 사례가 실패하는 것을 먼저 확인 |
| 2026-12-31 | `.claude/skills/verify/verify.mjs`, `.claude/tests/cases.mjs`, `docs/PRD.md`, `docs/decision-log.md` | API와 서버 액션이 다른 파일의 함수가 돌려준 값이나 가져온 객체의 속성으로 문항을 정답째 응답하면(`Response.json(getQuiz())`) 정답 노출로 판정. `{ data: … }`에 담은 응답도 봄. 형성평가에서 제출한 뒤 공개하는 코드와, 다른 파일에서 필드를 골라 만든 결과는 잡지 않음. prop 규칙에 남아 있던 오탐(타입을 단언하고 정답을 지우는 코드, `switch`의 모든 갈래에서 골라 담는 코드, 펼쳐서 다시 대입하는 코드 등) 수정 | prop으로 넘기는 것만 잡고 API가 응답하는 것은 APPROVED로 통과했음 |
| 2026-12-31 | `.claude/templates/lesson/quiz/`, `.claude/tests/`, `.claude/skills/start/`, README·docs | 퀴즈 틀이 학생 번호를 시드로 삼아 문항 순서를 학생마다 다르게 냄. 같은 기기에서는 늘 같은 순서. 내용 파일의 `shuffleQuestions: false`로 끌 수 있음 | `CLAUDE.md`의 규칙 3(시드 기반 문항 랜덤화)을 저장소의 틀이 지키지 않고 있었음 |
| 2026-12-31 | `.claude/templates/lesson/`, `.claude/hooks/lesson-kit.mjs`, `.claude/tests/`, `.claude/skills/handout/`, README·docs | 한 학생은 결과에 쓰는 응답만 남기고, 한 인터넷 주소에서 새 학생은 10분에 200명까지 받음. 상한을 응답 3,000건에서 학생 1,000명으로 바꿈. 응답을 모두 지우면 깨져서 치워 둔 파일도 지움. 선생님 암호가 8자보다 짧으면 알림. `lesson-smoke.mjs`가 쏟아붓는 경우와 인터넷 저장소를 쓰는 경우도 확인 | 한 기기가 17초 만에 응답 3,000건을 채워 다른 학생의 답이 거절되는 것을 확인했음 |
| 2027-01-01 | `.claude/skills/handout/`, `.claude/hooks/lesson-kit.mjs`, `.claude/tests/`, README·docs | `/handout`이 앱이 저절로 꺼지는 때, 클라우드에서는 교실 와이파이로 열 수 없는 것, 문제가 예시 그대로인 것을 먼저 알림. 정답이 든 파일을 나눠 주자고 하지 않고, 수업이 끝나면 결과를 봤는지 묻고 끔. `status`에 `exampleContent`와 `remote`를 더함 | 실제 Claude와 선생님 역할로 대화하며 다섯 가지가 빠지거나 늦는 것을 확인했음 |
