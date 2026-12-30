---
name: edu-harness-init
description: 이미 설정한 프로젝트의 CLAUDE.md·architecture.md를 현재 코드에 맞춰 다시 채운다. "/edu-harness-init"이라고 하거나 하네스 재설정을 요청할 때 사용한다. 처음 시작은 /quickstart.
---

# edu-harness-init — 하네스 다시 맞추기

처음이라면 `/quickstart`를 대신 실행한다. 이미 쓰던 프로젝트라면:

1. `package.json`, 폴더 구조, 스키마를 읽어 `CLAUDE.md`(명령어)와 `architecture.md`(스택·디렉토리·데이터 모델)에서 실제와 다른 부분을 찾는다.
2. 바꿀 내용을 보여 주고 승인받은 뒤 고친다. 사용자가 직접 추가한 규칙은 지우지 않는다.
3. 교육 앱이 아니라고 하면 `CLAUDE.md`의 "교육 도메인 특수 규칙" 섹션을 지운다.
4. `bash .claude/hooks/system-check.sh`로 확인한다.
