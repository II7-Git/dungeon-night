# 아트 작업 과정

[← README로 돌아가기](../README.md)

캐릭터와 아이템은 모두 코드로 그렸습니다. Claude Code가 초안을 만들면 제가 보고 고칠 점을 정했고, 승인한 화풍을 나머지 모델에 적용했습니다. 항목을 누르면 펼쳐집니다.

## 1. 화풍을 정한 과정

같은 기사와 보스를 7번 다시 그려 비교했습니다. 각 그림의 왼쪽 "지금"은 v1.0의 모델입니다.

<details open>
<summary><b>7차 · 승인한 화풍</b></summary>

굵고 평평한 도트와 닳은 금속의 질감으로 정했습니다. 기사는 투구 장식 대신 푸른 두건을, 보스는 왕관 대신 뿔투구와 흑대검을 갖췄습니다. 왼쪽에 6차가 함께 있습니다.

<img src="images/art/draft_7.webp" alt="6차와 7차 초안 비교" width="860">
</details>

<details>
<summary><b>1차, 2차 · 만화 같은 느낌에서 어두운 회화풍으로</b></summary>

1차는 비율과 색이 만화 같아 반려했습니다. 2차는 어두운 회화풍으로 바꿔 그렸습니다.

<img src="images/art/draft_1.webp" alt="1차와 2차 초안" width="860">
</details>

<details>
<summary><b>3차 · 3D 뼈대를 도트로 바꾸는 방식</b></summary>

방향과 동작이 많아 3D 뼈대에서 도트를 만드는 방식을 시험했습니다. 모습이 기괴해 비율을 다시 잡았고, 도트의 굵기는 굵은 쪽(B)으로 이어 갔습니다.

<img src="images/art/draft_3.webp" alt="3차 초안" width="860">
</details>

<details>
<summary><b>4차, 5차 · 비율과 옆모습, 뒷모습</b></summary>

비율을 고치고, 돌아섰을 때도 자연스러운지 함께 확인했습니다.

<img src="images/art/draft_5.webp" alt="4차와 5차 초안" width="860">
</details>

## 2. 보스와 적

보스 3종으로 시작해, 화풍을 바꾸고 7종까지 늘렸습니다.

**현재 보스 7종**

<img src="images/art/bosses.webp" alt="현재 보스 7종" width="860">

<details>
<summary><b>보스의 움직임</b></summary>

<img src="images/art/boss_motion.webp" alt="보스 4종의 공격 동작" width="860">
</details>

<details>
<summary><b>처음 만든 보스 (v1.0)</b></summary>

위에서부터 앞, 옆, 뒷모습입니다. 맨 오른쪽은 마지막 보스의 변신한 모습입니다.

<img src="images/art/bosses_v1.webp" alt="v1.0의 보스 모델" width="860">
</details>

<details>
<summary><b>정예 7종과 일반 적</b></summary>

층에 따라 색과 이름이 바뀌는 적이 있습니다. 사냥개는 조련사가 부르는 적이라 종류 수에 넣지 않았습니다.

<img src="images/art/elites.webp" alt="정예 7종" width="860">
<img src="images/art/foes.webp" alt="일반 적 7종과 사냥개" width="860">
</details>

## 3. 플레이어의 동작

자세 몇 개를 정하면 그 사이의 움직임과 무기 궤적을 코드가 만듭니다. 무기를 바꿔도 같은 뼈대를 씁니다.

<img src="images/art/player_motion.webp" alt="플레이어의 동작 8가지" width="860">

<details>
<summary><b>실제 게임에서의 공격, 스킬, 구르기, 패링</b></summary>

한 줄이 한 동작이며, 왼쪽에서 오른쪽으로 시간이 흐릅니다. 위에서부터 연속 공격, 강공격, 무기 스킬 3종, 구르기, 패링, 쌍월의 스킬입니다.

<img src="images/art/combat_motion.webp" alt="게임 안의 동작을 시간 순서로 나열한 화면" width="860">
</details>

어색한 동작은 [자세 검사](../tests/pose_check.js)로 먼저 찾고, 크게 뽑은 그림을 눈으로 다시 확인했습니다.

## 4. 아이템

테두리와 이름의 색은 등급입니다: 일반(회색), 희귀(파랑), 영웅(보라), 전설(노랑), 고유(빨강).

<details>
<summary><b>무기 48종</b></summary>

<img src="images/art/weapons.webp" alt="무기 48종" width="860">
</details>

<details>
<summary><b>방어구 26종, 장신구 18종</b></summary>

<img src="images/art/gear.webp" alt="방어구와 장신구" width="860">
</details>

<details>
<summary><b>무기를 추가할 때 검토한 초안</b></summary>

그림, 이야기, 능력치를 카드로 모아 검토했습니다. 당시의 초안이라 수치가 현재 게임과 다를 수 있습니다.

<img src="images/art/item_cards.webp" alt="새 무기의 카드 초안" width="860">
</details>

## 5. 시작 화면

도트로 초안 세 장을 만들어 왕좌 구도를 골랐습니다. 더 사실적인 분위기가 필요해 최종 그림은 Google Gemini로 만들고, 불꽃과 번개 같은 조명 효과를 코드로 더했습니다.

<details>
<summary><b>초안 세 장과 최종 화면</b></summary>

| 왕좌 (선택한 구도) | 성문 |
| :--: | :--: |
| <img src="images/art/title_throne.webp" alt="왕좌 초안"> | <img src="images/art/title_gate.webp" alt="성문 초안"> |
| **대결** | **최종 화면** |
| <img src="images/art/title_duel.webp" alt="대결 초안"> | <img src="images/title.webp" alt="최종 시작 화면"> |
</details>
