# decision-log.md — 아키텍처 결정 기록 (ADR)

> **목적**: 프로젝트의 중요한 기술적·설계적 결정을 구조화된 형식으로 기록합니다.
> 결정의 맥락, 이유, 대안, 결과를 남겨 미래의 팀원(또는 AI 에이전트)이 "왜 이렇게 됐는가"를 이해할 수 있도록 합니다.
>
> **작성 시점**: 아키텍처 변경, 기술 스택 선택, 중요한 트레이드오프 결정 시
> **progress.md 연결**: `decisions_taken` 앵커 필드에 이 파일의 ADR ID를 참조하세요

---

## ADR 작성 형식

```markdown
## ADR-NNN: [결정 제목]

**날짜**: YYYY-MM-DD
**상태**: ACTIVE | SUPERSEDED(ADR-XXX) | DEPRECATED

### 맥락 (Context)
[이 결정이 필요했던 배경과 문제 상황]

### 결정 (Decision)
[우리가 선택한 것]

### 고려한 대안 (Alternatives Considered)
- **대안 A**: [설명] — 선택 안 한 이유: [이유]
- **대안 B**: [설명] — 선택 안 한 이유: [이유]

### 결과 (Consequences)
- **긍정적**: [이 결정으로 얻는 것]
- **부정적**: [이 결정으로 감수하는 것]
- **중립**: [변화는 있지만 좋고 나쁨 없는 것]
```

---

## Status 정의

| Status | 의미 |
|--------|------|
| **ACTIVE** | 현재 유효한 결정. 코드베이스에 반영됨 |
| **SUPERSEDED(ADR-XXX)** | ADR-XXX로 대체됨. 더 이상 유효하지 않음 |
| **DEPRECATED** | 더 이상 유효하지 않으나 대체 ADR 없이 폐기됨 |

---

## 실제 예시 ADR

## ADR-001: 하네스 설계 — verify.sh REJECTED를 src/ 없는 템플릿의 정상 상태로 정의

**날짜**: 2026-04-04
**상태**: SUPERSEDED(ADR-003)

### 맥락 (Context)
EduHarness는 GitHub Template Repository로 배포됩니다. 새로 clone한 사용자는 `src/` 디렉토리가 없는 상태에서 시작합니다. verify.sh는 `src/` 없으면 Dim 2 (isCorrect 노출 검사)가 H_TOTAL++만 하고 H_PASS를 올리지 않아 HIGH < 100% → VERDICT=REJECTED가 됩니다.

### 결정 (Decision)
VERDICT=REJECTED를 "미구현 템플릿 프로젝트의 정상 상태"로 정의합니다. verify.sh를 수정해서 src/ 없을 때 APPROVED를 반환하도록 만들지 않습니다.

### 고려한 대안 (Alternatives Considered)
- **대안 A**: src/ 없으면 APPROVED 반환 — 선택 안 한 이유: 실제로 구현이 없는데 합격을 주면 하네스가 무의미해짐
- **대안 B**: src/ 없으면 SKIPPED 판정 추가 — 선택 안 한 이유: 새 VERDICT 추가는 settings.json, docs 등 여러 파일 변경 필요. 복잡성 증가 대비 이점 적음

### 결과 (Consequences)
- **긍정적**: "왜 REJECTED인가?"라는 질문이 생기면 항상 "미구현 때문"이라는 명확한 답이 있음
- **부정적**: 새 사용자가 처음 verify.sh 실행 시 REJECTED를 보고 당황할 수 있음
- **중립**: docs/example-walkthrough.md에서 이 동작을 설명함 (2026-12-30부터 앱이 없으면 `SETUP_REQUIRED`로 판정한다)

---

## ADR-002: 하네스 설계 — CLAUDE.md를 AI 자율 수정 가능, verify.sh는 사용자 승인 필수

**날짜**: 2026-04-04
**상태**: ACTIVE

### 맥락 (Context)
AI가 코딩 작업 중 새 패턴을 발견했을 때 하네스를 즉시 업데이트하고 싶습니다. 그러나 verify.sh 채점 기준을 AI가 자율 변경하면 "목표를 달성하기 위해 채점 기준을 낮추는" Goodhart's Law 문제가 발생합니다.

### 결정 (Decision)
CLAUDE.md(규칙 문서)는 AI 자율 수정 허용. verify.sh(채점 기준)은 사용자 승인 필수.

### 고려한 대안 (Alternatives Considered)
- **대안 A**: 둘 다 AI 자율 수정 — 선택 안 한 이유: Goodhart's Law — AI가 점수를 올리기 위해 기준을 낮출 위험
- **대안 B**: 둘 다 사용자 승인 — 선택 안 한 이유: CLAUDE.md 규칙 발견이 즉각 반영되지 않으면 하네스 진화가 느려짐

### 결과 (Consequences)
- **긍정적**: 채점 기준의 무결성 유지. CLAUDE.md는 빠르게 진화
- **부정적**: verify.sh 업데이트 시 마찰 발생 (의도적 마찰)
- **중립**: harness-evolve.sh가 이 구분을 자동으로 강제함

---

## ADR-003: 검사할 코드가 없으면 합격도 불합격도 아닌 SETUP_REQUIRED

**날짜**: 2026-12-30
**상태**: ACTIVE

### 맥락 (Context)
이전 검증은 `src/` 폴더만 검사했다. `--src-dir` 없이 만든 Next.js 앱(`app/`)은 파일이 하나도 검사되지 않았는데 SCORE=100 APPROVED가 나왔고, 정답과 API 키가 노출된 코드도 통과했다.

### 결정 (Decision)
프로젝트 전체에서 코드 파일을 찾는다. 검사한 파일이 0개면 `SETUP_REQUIRED`, 검사를 실행하지 못하면 `ERROR`를 내고 둘 다 합격으로 취급하지 않는다.

### 고려한 대안 (Alternatives Considered)
- **검사 폴더를 설정 파일로 지정**: 설정을 빠뜨리면 같은 문제가 조용히 재발한다

### 결과 (Consequences)
- **긍정적**: "검사하지 않음"이 "통과"로 보이는 일이 없다
- **부정적**: `scripts/` 같은 보조 코드도 검사 대상이 된다 (`console-log`는 `scripts/`에서 제외)

---

## ADR-004: 훅은 고친 파일만 검사하고, 문제가 있을 때만 말한다

**날짜**: 2026-12-30
**상태**: ACTIVE

### 맥락 (Context)
이전 훅은 프롬프트마다 환경 진단과 전체 검증을 돌려 매번 3초 넘게 기다리게 했고(Windows 실측 3.6초), 같은 상태 줄을 반복해 넣었다. Bash 실행 뒤에만 검사해서 파일 편집은 놓쳤고, 알림에는 판정만 있고 어느 파일의 무엇이 문제인지 없었다.

### 결정 (Decision)
세션 시작 때 한 번 상태를 알린다. Edit·Write 직후 그 파일의 CRITICAL·HIGH만 `파일:줄`과 고치는 법으로 알린다. 종료 전에 바뀐 파일에 CRITICAL·HIGH가 남아 있으면 한 번 되돌려 보낸다. 문제가 없으면 아무것도 출력하지 않는다. MEDIUM은 훅에서 다루지 않고 verify·pre-commit에서 본다.

### 결과 (Consequences)
- **긍정적**: 프롬프트 지연이 없고, 문제는 생긴 직후 고쳐진다
- **부정적**: 훅이 Node.js에 의존한다 (없으면 훅은 건너뛰고 verify.sh가 ERROR를 낸다)

---

## ADR-005: 체크포인트는 git stash가 아니라 별도 ref에 스냅숏으로 저장

**날짜**: 2026-12-30
**상태**: ACTIVE

### 맥락 (Context)
`git stash push -u`로 만든 체크포인트는 저장하는 순간 작업 파일을 치워 버렸고, 변경이 없는 깨끗한 상태에서는 만들어지지 않아 "구현 전에 저장하고 실패하면 되돌린다"는 용도로 쓸 수 없었다.

### 결정 (Decision)
임시 인덱스로 작업 폴더 전체를 커밋 객체로 만들어 `refs/harness/checkpoints/`에 둔다. 작업 파일·스테이징·브랜치·stash는 건드리지 않는다. 되돌릴 때는 직전 상태를 먼저 저장한다.

### 결과 (Consequences)
- **긍정적**: 언제든 저장할 수 있고, 되돌린 것도 다시 되돌릴 수 있다
- **중립**: `.gitignore` 대상(`.env.local`, `node_modules`)은 저장하지도 되돌리지도 않는다. 다만 되돌릴 체크포인트에 들어 있던 파일은 나중에 `.gitignore`에 넣었더라도 덮어쓰기 전에 백업한다
- **부정적**: 안에 따로 git 저장소가 있는 폴더는 저장되지 않는다(저장할 때 경고). 되살릴 경로에 보관되지 않는 파일(또는 그런 파일이 든 폴더)이 놓여 있으면 되돌리지 않고 멈춘다

---

## ADR 추가 방법

새 결정이 생기면:
```
1. ADR-NNN 번호 할당 (이전 번호 + 1)
2. 위 형식으로 이 파일에 추가
3. progress.md 컨텍스트 앵커의 decisions_taken 필드 업데이트
4. git commit -m "docs: ADR-NNN [결정 제목 한 줄 요약]"
```
