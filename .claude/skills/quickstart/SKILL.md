---
name: quickstart
description: >
  EduHarness 템플릿을 처음 받았을 때 한 번 실행하는 초기 설정. 환경 점검, 앱 생성, CLAUDE.md 채우기, 첫 검증.
  "/quickstart", "방금 clone 했어", "프로젝트 설정해 줘", "how do I get started" 같은 요청에 사용한다.
  코딩을 모르는 선생님이 수업에 쓸 앱(퀴즈·한 줄 정리·의견 모으기)을 바로 만들려는 것이면 start 를 쓴다.
---

# quickstart — 처음 시작하기

## 1. 환경 점검

```bash
bash .claude/hooks/system-check.sh
```

❌가 있으면 해결 방법을 알려 주고 멈춘다. ⚠️는 계속한다.

## 2. 질문 (한 번에)

- 프로젝트 이름
- 교육 앱인가?
- (`package.json`이 없으면) Next.js 앱을 지금 만들까? 인터넷에서 패키지를 내려받고 몇 분 걸린다고 알린다.

이미 답이 있거나 `CLAUDE.md`가 채워져 있으면 묻지 않는다.

## 3. 앱 만들기 (동의했을 때만)

```bash
bash .claude/hooks/scaffold-next.sh [영문-소문자-이름]
```

`npx create-next-app .`은 이 폴더에서 실패하므로 쓰지 않는다. 이 스크립트는 하네스 파일을 덮어쓰지 않고, 커밋 전 검증(husky)까지 켠다. 한글 이름이면 영문 소문자 이름을 정해서 쓴다.

## 4. 문서 채우기

- `CLAUDE.md`: `[YOUR_PROJECT_NAME]`, `package.json`의 scripts에 있는 명령어. 없는 명령 줄은 지운다.
- `architecture.md`: 이름, 실제로 설치된 기술 스택, 날짜.
- 대상 사용자·핵심 기능·배포 환경은 사용자가 말한 것만 쓰고, 모르면 `미정`으로 둔다. 지어내지 않는다.
- 교육 앱이 아니면 `CLAUDE.md`의 "교육 도메인 특수 규칙" 섹션을 지운다.

## 5. 첫 검증과 안내

```bash
bash .claude/skills/verify/verify.sh --full
```

결과를 그대로 보여 주고, 문제가 있으면 무엇인지 설명한다. 마지막에 다음 할 일을 안내한다.

1. 지금 상태를 커밋할지 묻는다. 원하면 `git status`로 바뀐 파일을 확인하고, 올릴 파일을 하나씩 지정해 커밋한다(`git add -A`는 `.env.local` 같은 파일까지 담을 수 있어 쓰지 않는다).
2. `/edu-harness [만들고 싶은 기능]`. 수업에 바로 쓸 퀴즈·한 줄 정리·의견 모으기라면 `/start`가 빠르다.
