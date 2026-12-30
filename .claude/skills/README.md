# EduHarness 스킬

| 언제 | 스킬 |
|------|------|
| 템플릿을 처음 받았을 때 한 번 | `/quickstart` |
| 새 기능을 만들 때 | `/edu-harness [기능]` |
| 지금 상태를 검사할 때 | `/verify` |
| REJECTED·테스트 실패를 고칠 때 | `/execution-loop` |
| 수치 목표까지 올릴 때 | `/objective-loop [목표]` |
| 문서를 현재 코드에 다시 맞출 때 | `/edu-harness-init` |

보통은 `/quickstart` 한 번, 그다음부터 `/edu-harness`만 쓰면 됩니다. 나머지는 필요할 때 안에서 불립니다.

## 스크립트

```bash
bash .claude/skills/verify/verify.sh            # 정적 검사
bash .claude/skills/verify/verify.sh --full     # + lint · tsc · test
bash .claude/skills/objective-loop/measure.sh baseline "시작"
bash .claude/skills/objective-loop/measure.sh check "루프 1"
node --test .claude/tests/verify.test.mjs .claude/tests/hooks.test.mjs   # 하네스 자체 테스트
```
