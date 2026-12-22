# Dungeon Night

2D 쿼터뷰 도트 다크 판타지 로그라이트 웹 게임. 바닐라 JS와 Canvas로 만들고 `index.html` 하나로 배포한다.

## 작업 전에 읽을 문서
- [docs/WORKFLOW.md](docs/WORKFLOW.md): 브랜치, PR, 리뷰, 병합 절차. **작업을 시작하기 전에 반드시 읽는다.**
- [Progress.md](Progress.md): 코드 지도, 주요 선택과 이유, 개발 이력
- [docs/QA_AND_BUG_LOG.md](docs/QA_AND_BUG_LOG.md): 좌표계·데이터 키·API 계약, 버그 기록 (해당 부분을 고칠 때)

## 작업 방식 요약
- 모든 작업은 `dev`에서 `feature/기능명`으로 분기하고 PR로 `dev`에 합친다. `dev`와 `main`에 직접 커밋하지 않는다.
- 게임 변경은 CI와 `code-reviewer` 리뷰를 모두 통과하면 Claude가 `dev`에 병합한다.
- 문서, `Package/`, 버전만 바뀌면 테스트와 리뷰 에이전트를 생략하고 Claude가 diff를 직접 확인한다.
- `main` 반영과 버전 태그는 사용자가 그때마다 승인해야 한다.

## 명령
- `npm run build`: 소스를 `index.html`로 묶는다.
- `npm test`: 빌드 후 번들 검증 (로컬 약 15초, GitHub에서는 준비 포함 약 3~4분)
- `npm run test:run`: 실제 입력 완주 테스트 (약 2~3분, `main` 반영 전)
- `npm run package`: `Package/` 공유용 압축 파일 생성 (사용자가 요청할 때와 `main` 반영 때만)

## 코드 규칙
- `index.html`과 `Package/`는 생성물이다. 직접 고치지 않는다.
- 외부 런타임 의존성을 추가하지 않는다. `file://`로 열어도 동작해야 한다.
- 코드·주석·파일명은 영어, 게임 화면의 글은 한국어 다크 판타지 어조로 쓴다.
- 다른 게임의 이름이나 고유 명칭을 쓰지 않는다.
- 능력치는 `recalculateStats()`에서만 계산하고, 저장은 `SafeStorage`만 사용한다.
- 캡처 이미지(`tests/captures/`)는 커밋하지 않는다. 필요할 때 스크립트로 다시 만든다.
- 미완성 표시나 빈 함수를 남기지 않는다.
- 파일은 경로를 지정해 스테이징한다. `git add -A`와 `git add .`는 쓰지 않는다.
