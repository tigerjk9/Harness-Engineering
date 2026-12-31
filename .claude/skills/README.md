# EduHarness 스킬

| 언제 | 스킬 |
|------|------|
| 수업에 쓸 앱을 바로 만들 때 (코딩을 몰라도 됨) | `/start` |
| 만든 앱을 학생 기기에서 열 때 | `/handout` |
| 개발 프로젝트로 처음 설정할 때 한 번 | `/quickstart` |
| 새 기능을 만들 때 | `/edu-harness [기능]` |
| 지금 상태를 검사할 때 | `/verify` |
| REJECTED·테스트 실패를 고칠 때 | `/execution-loop` |
| 수치 목표까지 올릴 때 | `/objective-loop [목표]` |
| 문서를 현재 코드에 다시 맞출 때 | `/edu-harness-init` |

선생님은 `/start` 한 번, 그다음부터는 평소 말로 고치고 "학생에게 나눠 줘"라고 하면 됩니다. 개발하는 분은 `/quickstart` 한 번, 그다음부터 `/edu-harness`를 씁니다. 나머지는 필요할 때 안에서 불립니다.

## 스크립트

```bash
bash .claude/skills/verify/verify.sh            # 정적 검사
bash .claude/skills/verify/verify.sh --full     # + lint · tsc · test
node .claude/hooks/lesson-kit.mjs list          # 수업 앱 틀 목록 (add · status · code · class)
bash .claude/skills/objective-loop/measure.sh baseline "시작"
bash .claude/skills/objective-loop/measure.sh check "루프 1"
node --test .claude/tests/verify.test.mjs .claude/tests/hooks.test.mjs .claude/tests/lesson-kit.test.mjs   # 하네스 자체 테스트
node .claude/tests/lesson-smoke.mjs quiz   # 빌드한 수업 앱을 켜서 확인 (quiz | ticket | poll, 응답이 없는 앱에서)
```
