# Dungeon Night

2D 쿼터뷰 HD-2D 도트 다크 판타지 소울라이크 로그라이트 웹 게임. 외부 런타임 의존성이 없습니다.

## 실행
`index.html`을 브라우저로 열면 됩니다. 서버와 설치가 필요 없습니다.

## 조작
WASD 이동 · 마우스 조준 · 좌클릭 공격 · 우클릭 무기별 보조 행동 · Space 구르기 · Q 스킬 · R 물약 · 1/2/Tab 무기 교체 · E 상호작용 · F 분해 · Esc 일시정지 (설정: 음량, 전체 화면, 화면 흔들림, 피해 숫자, 번쩍임 줄이기, 지도 불투명도·크기)

## 개발
```
npm install
npm run build   # 소스를 index.html 하나로 묶음
npm run test:feature   # 바뀐 기능의 검사
npm test        # 전체 테스트
npm run package # Package/ 공유용 압축 파일 생성
```
- 기획: `docs/design/` (게임, 아트, 프로그래밍)
- 작업 절차(브랜치, PR, 리뷰): `docs/WORKFLOW.md`
- 개발 흐름과 선택 기록: `Progress.md`
- 계약 · QA 로그: `docs/QA_AND_BUG_LOG.md`
- 아트 초안(Gate 1-A): `tests/art_preview.html`
