# HARNESS_CHANGELOG.md — 하네스 진화 기록

> AI가 `/edu-harness` 스킬의 **HARNESS UPDATE** 단계에서 자동으로 기록합니다.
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
| 2026-12-19 | `.claude/settings.json`, `.claude/hooks/harness-hook.sh`, `.claude/agents/*`, `.husky/pre-commit`, README·docs | 훅을 프로젝트 루트 기준으로 실행, `SETUP_REQUIRED` 판정 잘림·delta 기본값 수정, REJECTED일 때만 Claude에 알림(additionalContext). 읽기 전용 에이전트 5개에 `tools:` 제한. pre-commit REJECTED 원인 안내 보강. 문서 사실 오류(husky 순서, 없는 `/harness` 스킬, 링크, 워크스루 점수) 정정, README 파일 트리·pre-commit 활성화 안내 갱신 | repo-forge 순찰 |
