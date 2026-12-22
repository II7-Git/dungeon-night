# Dungeon Night — 계약 · QA · 버그 로그 (단일 공유 문서)

## Part 1. 핵심 계약

### 1.1 좌표 · 기준점 · 해상도
- 월드 1 unit = CSS 1px. 메인 캔버스 `1280×720` 이상 × `devicePixelRatio`(최대 2). 아트 1도트 = `DN.PX`(2) CSS px.
- 모든 개체의 기준점은 **`bottomCenter`**(발밑 접지 중심). `entity.x, entity.y` = 이 점.
- 논리 히트박스 = 접지면 기준 AABB: `left = x - w/2`, `right = x + w/2`, `top = y - h`, `bottom = y`.

| 개체 | w×h | 개체 | w×h |
| :-- | :-- | :-- | :-- |
| player | 28×24 | shieldbearer | 34×28 |
| marksman | 28×24 | acolyte (사제) | 28×24 |
| raider (돌격병) | 32×26 | elite (집행관), bellkeeper (묘지기), paladin (성기사) | 44×36 |
| hound (사냥개) | 32×24 | houndmaster (조련사) | 40×32 |
| torturer (고문관) | 46×36 | swordsman (검객) | 38×32 |
| witch (마녀) | 36×30 | | |
| boss (모든 층) | 64×64 | merchant | 44×30 |
| pillar | 44×32 | urn / barrel | 26×22 |
| brazier | 28×22 | chest | 44×28 |

- `facing`은 라디안. `0`=오른쪽, `π/2`=화면 아래(정면), `-π/2`=화면 위(후면). 스프라이트는 16방향으로 양자화.

### 1.2 데이터 객체 키
- **Weapon** `id,name,category(melee|ranged|hybrid),rarity,damage,poiseDamage,attackSpeed,staminaCost,staminaPayback,range,rmbAction,comboWindow,skillName,skillCooldown,skill{archetype,modifiers[],chain?,color,mult},visual{style,bladeColor,accentColor,glint},comboSteps[{motion,dmgMult,poiseMult,lunge,arcDeg,stagger}],description`
- `description`은 문학적 설명만 담는다. 효과 문장은 `ui.js`(`skillText`, `EFF`, `potionText`)가 데이터에서 만든다. 특성·편의·서약은 `lore`(설명)와 `text`(효과)를 따로 둔다.
- **Reward tier** `name,odds[floor],min,lift,color` + chest `glow` / shrine `cost,item,blessing` (`World.CHESTS`, `World.SHRINES`); fixtures keep the index in `tier`. Boss: `signatureDropId`, `World.BOSS_LOOT{signature,min,lift}`
- **Armor** `id,name,slot(helm|chest|boots),rarity,stats{},visual{style,ramp},description`
- **Weapon 추가 키 (선택)** `finisher{kind,speed,r,mult,n,spread,burn,slow}`, `proj.boomerang`, `effects{}`, `elements{fire,ice: {name,color,finisher}}`. `elements`가 있으면 깨어 있는 원소는 장비 개체의 `visual.lit`에 있음. `effects.rollCrit`의 값은 세기가 아니라 재사용 시간(초)이라 두 장비에 함께 두지 않음
- **Accessory** `id,name,rarity,stats{},effects{},description` (무기와 방어구도 `effects{}`를 가질 수 있고 `G.effect(k)`가 장착한 것을 모두 더함)
- **Potion** `id,name,rarity,maxCharges,heal,effect,description` · 런타임 `charges`
- **Enemy** `id,name,role(vanguard|marksman|support|raider|burster|lancer|elite|beast),floor,maxHp,maxPoise,defense,damage,moveSpeed,hitbox,attacks[],visual` · 정예 선택 키 `floors[]`(나오는 층), `escort`(함께 나오는 일반 적 수), `keep`(지키는 거리, 돌격창병도 씀), `mirror`(투사체를 되돌리는 방패), `turn`(도는 속도), `reel`(간파·패링 뒤 비틀거리는 초) · 런타임 `master`(사냥개의 주인), `rest{}`(공격별 대기 시간), `extra`(서약으로 늘어난 적), `wardT`·`wardBy`(함지기의 보호와 그 주인), `spent`(이미 터진 부푼 망자)
- **Boss** [최초 프롬프트](design/ORIGINAL_PROMPT.md) 3장 [4]의 키 전체 + 런타임 `phase(1|2|3),hp,poise,state`
- **Room** `id("f{floor}_r{n}"),floor,gridX,gridY,depth(시작 방에서의 문 수),type,eventType,eventState,eventTimer,doors{north,south,east,west},cleared,visited,killedEnemyIds[]`
- **MetaProgression** `version,bloodShards,stats{maxHp,maxStamina,attackPower,defense,moveSpeed},traits{},utils{},covenants{id:단계}` (version 2. 이전 저장의 `covenants[]`는 불러올 때 각 1단계로 변환)
- **RunState** `state,currentFloor,currentRoom,dungeon,activeBoss,player,equipment,remainingLives,selfReviveUsed,pendingBloodShards,shardCarry,floorT,drainT,gold,covenants{id:단계},checkpoint,settled`

### 1.3 상태 전환 API
- `transitionToFloor(n)`은 전환 가드 아래 원자적으로 실행: ① `clearRoomArtCache()` + 층 단위 객체·`activeBoss`·입력 잠금 정리 → ② `currentFloor` 갱신·던전 생성·체크포인트 → ③ `enterRoom(startRoom)`(시작 방 1개만 베이킹, 카메라 스냅) → ④ 배너·미니맵. 장비·목숨·`pendingBloodShards`·골드·서약은 건드리지 않는다.
- 포탈은 `portal.used = true`로 즉시 소비하고, 실제 전환은 프레임 말에 1회 수행한다.
- 보스 수명주기: `INTRO → FIGHT(phase n) → DYING → null`. `DYING` 종료 시 `activeBoss = null`, `room.boss = null`, 바닥 데칼만 남긴다.
- 스탯은 `recalculateStats()`가 6계층에서 매번 재합산한다. `currentHp`는 이 과정에서 절대 증가하지 않는다.

### 1.4 Stateless Draw API (Artist → Developer)
렌더러는 스냅샷만 받아 그리며 게임 상태를 읽거나 바꾸지 않는다. `x, y`는 항상 `bottomCenter`.

| 함수 | 스냅샷 |
| :-- | :-- |
| `Art.drawActor(ctx, s)` | `{kind,x,y,facing,anim,t,gear?,weapon?,flash?,flashAlpha?,alpha?,wings?,variant?,layer?}` |
| `Art.drawProp(ctx, s)` | `{kind,x,y,time?,floor?,open?,layer?}` |
| `Art.drawFlame(ctx, s)` | `{x,y,time,size,color}` |
| `Art.drawGlow(ctx, s)` | `{x,y,radius,color,alpha}` |
| `Art.getRoomArt(room)` | `{id,floor,w,h,doors,seed}` → `{canvas,key}` (키 `` `${floor}_${room.id}` ``) |
| `Art.jointsOf(kind, anim, t, style?)` | 그리지 않고 관절 위치만 계산. 자세 검사용 |
| `Art.stampDecal(room, s)` | `{kind,x,y,seed,angle}` |
| `Art.clearRoomArtCache()` | — |
| `Art.icon(kind, opts)` | 도트 아이콘 캔버스 |

- `anim`: `idle, aim, walk, roll, slash_right, slash_left, overhead_slam, thrust, shoot, cast, guard, drink, hurt, kneel, death`. `t`는 `0..1` 진행률(루프 동작은 1주기).
- `layer`: `"body"`(어둠 아래) / `"fx"`(어둠 위: 스미어·발광부) / 생략 시 둘 다.

## Part 2. 체크리스트 & 버그 로그

### 게이트 진행
- [x] Gate 1-A 아트 초안 → **사용자 승인 완료** (2026-12-22, 수정 요청 없음)
- [x] Gate 1-B 수직 슬라이스 (허브→무기→전투→보스 1층, `tests/fuzz.js` 자동 전투 불변식 위반 0건)
- [x] Gate 2 전체 볼륨 (무기 30 · 방어구 13 · 장신구 10 · 물약 9 · 보스 3 · 이벤트 5, 모든 공격·패턴·궁극기·스킬 실행 확인)
- [x] Gate 3 번들 검증 13종 · 불변식 프로브 5종 · UI 겹침 · 최종 완주 주행

### 버그 로그
| ID | 게이트 | 내용 | 상태 |
| :-- | :-- | :-- | :-- |
| A-01 | 1-A | 투구 정수리가 얼굴을 가려 눈구멍이 안 보임 → 머리를 카메라 쪽으로 보정 | [FIXED] |
| A-02 | 1-A | 구르기 중 몸이 접지선 아래로 꺼짐 → 웅크린 몸 중심으로 회전축 이동 | [FIXED] |
| A-03 | 1-A | 측면 보행에서 망토가 선처럼 얇아짐 → 어깨를 감싸는 곡면과 주름 추가 | [FIXED] |
| A-04 | 1-A | 정면·후면 자세에서 무기가 몸에 묻힘 → 방향별 무기 각도 보정 → 이후 무기군별 드는 자세(`Rig.CARRY`)로 대체 | [FIXED] |
| A-05 | 1-A | 합성 화면이 과하게 어두움 → 어둠 상한 0.50~0.55로 하향, 광원 반경 확대 | [FIXED] |
| A-06 | 1-A | 보스 체력 바와 장비 슬롯 겹침 → 상단 중앙으로 이동 | [FIXED] |
| A-07 | 1-A | 동전 아이콘 깨짐, 큰 무기 아이콘이 슬롯 밖으로 잘림 | [FIXED] |
| B-01 | 1-B | 풀 순회 중 보스 사망이 투사체 풀을 비우면 빈 칸이 생길 수 있음 → 스냅샷 순회로 변경 | [FIXED] |
| B-02 | 1-B | 보스 확정 전리품 ID를 잘못 참조해 처치 직후 예외 → `b.def.guaranteedDropId` | [FIXED] |
| B-03 | 1-B | 타이틀 문구가 보스 날개와 겹침 → 두 줄 배치 | [FIXED] |
| B-04 | 1-B | 밝은 벽 위에서 보스 이름·궁극기 안내가 묻힘 → 어두운 띠 추가 | [FIXED] |
| C-01 | 3 | 폭발·회전 참격·경고 장판이 단색 벡터 도형이라 도트 화면과 어긋남 → 6톤 램프 픽셀 스프라이트와 디더 채움으로 교체 | [FIXED] |
| C-02 | 3 | 내려찍기의 피격 시점이 검 궤적보다 빠름 → 타격 시점을 0.50에서 0.54로 이동, 강타 스킬은 0.55 | [FIXED] |
| D-01 | 아트 교체 | 양손 무기 뒷손 이탈, 머리를 지나는 손, 꺾인 손목, 순간 이동하는 물약 동작 → 뼈대에서 관절 한계와 자루 잡기를 보정, `tests/pose_check.js` 추가 | [FIXED] |
| D-02 | 1~2층 보스 | 겹치는 종소리의 간격이 플레이어의 이동에 따라 좁아져 피할 수 없는 경우 발생 → 종마다 울리는 시점을 플레이어와의 거리로 계산, `tests/dodge_check.js` 추가 | [FIXED] |
| C-03 | 3 | 보스 궁극기의 안전 문양이 보스 몸 아래에 생길 수 있음 → 보스에게서 130px 이상 떨어뜨림 | [FIXED] |

### Gate 1-A 자체 검수 (`node tests/capture_preview.js`)
- 콘솔 에러 0건, 메인 캔버스 버퍼 1280×720, 캡처 7장은 `v1.0` 커밋의 `tests/captures/`.
- 사용자 피드백: 2026-12-22 "좋아, 진행해" — 수정 요청 없이 승인

### Gate 3 시각 검수 (`node tests/scenes.js`, `node tests/motion_sheet.js`)
자체 채점이며 10점 만점입니다.

| 항목 | 개선 전 | 개선 후 | 근거 |
| :-- | :-- | :-- | :-- |
| A 픽셀 일관성 | 7 | 9 | 이펙트도 배경·캐릭터와 같은 도트 격자와 색 램프를 사용 |
| B 동작 | 8 | 9 | 타격 시점과 무기 궤적이 일치 |
| C 가독성 | 7 | 9 | 경고 장판이 디더 방식이라 겹친 캐릭터가 비쳐 보임, 보스 이름 뒤 어두운 띠 |

비교 캡처(`v1.0` 커밋에 보관): [동작 전](https://github.com/II7-Git/dungeon-night/blob/3d68240/tests/captures/g_motion_before.png) ↔ [후](https://github.com/II7-Git/dungeon-night/blob/3d68240/tests/captures/g_motion.png), [보스 전](https://github.com/II7-Git/dungeon-night/blob/3d68240/tests/captures/g_boss3_before.png) ↔ [후](https://github.com/II7-Git/dungeon-night/blob/3d68240/tests/captures/g_boss3.png)

### Gate 3 성능 (`node tests/perf.js`)
헤드리스 브라우저에서 잰 프레임당 스크립트 시간은 평균 0.7ms, 최대 7.1ms, 방 진입 시 최대 51ms입니다. 실제 화면 출력 시간은 포함하지 않습니다. 화풍 교체 뒤에는 평균 1.6ms, 최대 12ms, 방 진입 시 최대 49ms입니다.

### Gate 3 최종 완주 주행 (`node tests/final_run.js`)
실제 키보드·마우스 입력으로 진행했고, 보조는 적 체력을 낮추는 것뿐입니다.
```
[run 6s] title, sealed door, weapon ok
[death 8s] title, sealed door, weapon ok
[run 30s] floor 1: reached the boss room through 6 doors
[run 35s] floor 1: 무덤을 짊어진 자, 오르반 defeated, phases 1>2, body and HUD gone
[run 38s] floor 2: HUD "2층 · 핏빛 제단", key 2_f2_r0, mean pixel change 21.2, run data kept
[death 57s] boss-fight death, retry, reset and run end all clean
[run 67s] floor 2: reached the boss room through 5 doors
[run 73s] floor 2: 핏빛 대주교 베르나딘 defeated, phases 1>2, body and HUD gone
[run 77s] floor 3: HUD "3층 · 심연의 왕좌", key 3_f3_r0, mean pixel change 16.7, run data kept
[run 98s] floor 3: reached the boss room through 5 doors
[run 111s] floor 3: 타락한 심연의 마왕 defeated, phases 1>2>3, body and HUD gone
[run 116s] cleared, settled 508 shards, back in the hub
[run 116s] no console errors
FULL RUN PASS in 117s
5ba8b3960c7327ffc3d6c4c7303752d0da07ed67826fe5cf44a2cbdc72ee0e1b *index.html

[exited with code 0]
```
