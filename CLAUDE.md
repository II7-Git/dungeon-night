# Dungeon Night

2D 쿼터뷰 도트 다크 판타지 로그라이트 웹 게임. 바닐라 JS와 Canvas로 만들고 `index.html` 하나로 배포한다.

## 작업 전에 읽을 문서
- [docs/WORKFLOW.md](docs/WORKFLOW.md): 브랜치, PR, 리뷰, 병합 절차. **작업을 시작하기 전에 반드시 읽는다.**
- 기획 문서: 게임에 영향을 주는 작업은 **구현 전에 해당 문서를 읽고 어긋나지 않는지 확인한다.**
  - [docs/design/GAME_DESIGN.md](docs/design/GAME_DESIGN.md): 규칙, 전투, 적, 아이템, 성장, 밸런스
  - [docs/design/ART.md](docs/design/ART.md): 화풍, 움직임, UI, 소리
  - [docs/design/TECH.md](docs/design/TECH.md): 구조와 기술 제약
- [Progress.md](Progress.md): 코드 지도, 주요 선택과 이유, 개발 이력
- [docs/QA_AND_BUG_LOG.md](docs/QA_AND_BUG_LOG.md): 좌표계·데이터 키·API 계약, 버그 기록 (해당 부분을 고칠 때)

## 작업 방식 요약
- 모든 작업은 `dev`에서 `feature/기능명`, `fix/문제명`, `chore/작업명`으로 분기하고 PR로 `dev`에 합친다. 출시용 브랜치는 WORKFLOW 1번에 있다. `dev`와 `main`에 직접 커밋하지 않는다.
- 게임 변경은 CI를 통과하고, 위험한 변경이면 `code-reviewer` 리뷰도 통과해야 Claude가 `dev`에 병합한다. 리뷰가 필요한 변경은 WORKFLOW 0번에 있다.
- 기능 개발 중에는 그 기능의 검사만 돌린다. 전체 테스트는 `main`에 반영하기 전에 돌린다.
- PR과 커밋 제목은 `Feat: …`, `Fix: …`처럼 종류를 붙여 기능을 요약하고, PR 본문은 양식의 모든 항목을 채운다. 종류는 WORKFLOW 2번에 있다.
- 문서, `Package/`, 버전만 바뀌면 테스트와 리뷰 에이전트를 생략하고 Claude가 diff를 직접 확인한다.
- `main` 반영과 버전 태그는 사용자가 그때마다 승인해야 한다.

## 기획 준수
- 기획에 어긋나거나 문서에 없는 대형 기능은 구현하지 않고 먼저 사용자에게 묻는다.
- 사용자가 기획을 정하거나 바꾸면 그 결정이 우선이다. 같은 PR에서 해당 기획 문서와 변경 기록을 고친다. 코드가 바뀌지 않는 결정도 대화에만 두지 않고 문서에 남긴다.
- 구현에 맞추려고 기획 문서를 바꾸지 않는다. 기획 수치 검사(`tests/design_check.js`)가 실패해도 마찬가지다.
- `docs/design/ORIGINAL_PROMPT.md`는 보관용 원문이며 현재 기준이 아니다.

## 명령
- `npm run build`: 소스를 `index.html`로 묶는다.
- `npm run test:feature`: 빌드 후 바뀐 파일과 관련된 검사만 실행 (기능 개발 중)
- `npm test`: 전체 테스트 (로컬 약 1~2분, `main` 반영 전)
- `npm run check`: 규칙 차단, 기획 수치, 자세 검사 (수 초, 브라우저 불필요. `npm test`에도 포함)
- `npm run test:run`: 실제 입력 완주 테스트 (약 2~3분, `main` 반영 전)
- `npm run package`: `Package/` 공유용 압축 파일 생성 (사용자가 요청할 때와 `main` 반영 때만)

## 코드 규칙
- `index.html`과 `Package/`는 생성물이다. 직접 고치지 않는다.
- 외부 런타임 의존성을 추가하지 않는다. `file://`로 열어도 동작해야 한다.
- 코드·주석·파일명은 영어, 게임 화면의 글은 한국어 다크 판타지 어조로 쓴다.
- 게임과 코드에 다른 게임의 이름이나 고유 명칭을 쓰지 않는다.
- 능력치는 `recalculateStats()`에서만 계산하고, 저장은 `SafeStorage`만 사용한다.
- 캡처 이미지(`tests/captures/`)는 커밋하지 않는다. 필요할 때 스크립트로 다시 만든다.
- 캐릭터 모델이나 동작을 고치면 ART.md 9번의 자세 검사(자동 + 눈)를 거친다.
- 미완성 표시나 빈 함수를 남기지 않는다.
- 파일은 경로를 지정해 스테이징한다. `git add -A`와 `git add .`는 쓰지 않는다.
