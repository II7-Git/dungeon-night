// Item tables built from compact factories. Damage numbers assume attackPower 10 = 100%.
(function (DN) {
  'use strict';
  const W = (id, name, category, rarity, damage, poiseDamage, attackSpeed, staminaCost, staminaPayback, range, rmbAction, skillName, skillCooldown, skill, visual, comboSteps, desc, extra = {}) =>
    ({ id, name, slot: 'weapon', category, rarity, damage, poiseDamage, attackSpeed, staminaCost, staminaPayback, range, rmbAction, comboWindow: 0.65, skillName, skillCooldown, skill, visual, comboSteps, description: desc, ...extra });
  const K = (archetype, modifiers, color, mult, chain) => ({ archetype, modifiers, color, mult, ...(chain ? { chain } : {}) });
  const V = (style, bladeColor, accentColor, glint) => ({ style, bladeColor, accentColor, glint: !!glint });
  const st = (motion, dmgMult, poiseMult, lunge, arcDeg, stagger) => ({ motion, dmgMult, poiseMult, lunge, arcDeg, stagger });
  const LIGHT = [st('slash_right', 1, 1, 12, 110, 0.15), st('slash_left', 1.1, 1.1, 14, 115, 0.2), st('overhead_slam', 1.5, 1.7, 22, 130, 0.5)];
  const HEAVY = [st('slash_right', 1, 1, 14, 115, 0.2), st('slash_left', 1.15, 1.2, 18, 125, 0.25), st('overhead_slam', 1.55, 1.8, 26, 150, 0.6)];
  const SPEAR = [st('thrust', 1, 1, 14, 50, 0.15), st('thrust', 1.1, 1.1, 18, 50, 0.2), st('slash_left', 1.5, 1.7, 14, 170, 0.5)];
  const QUICK = [st('slash_right', 0.9, 0.9, 10, 100, 0.1), st('slash_left', 1, 1, 12, 100, 0.1), st('thrust', 1.55, 1.6, 26, 60, 0.4)];
  const TWO = [st('slash_right', 1, 1, 14, 140, 0.25), st('overhead_slam', 1.6, 1.8, 24, 150, 0.6)];
  const SHOT = [st('shoot', 1, 1, 0, 0, 0.05)], CAST = [st('cast', 1, 1, 0, 0, 0.1)];
  const P = (kind, speed, r, o = {}) => ({ proj: { kind, speed, r, n: 1, spread: 0, life: 1.1, ...o } });
  const m = 'melee', g = 'ranged', h = 'hybrid', C = 'Common', R = 'Rare', E = 'Epic', L = 'Legendary', U = 'Unique';
  const WEAPONS = [
    W('wpn_dawn_sword', '여명의 장검', m, C, 16, 11, 1.25, 12, 5, 64, 'parry', '여명 가르기', 10, K('wave', ['pierce'], '#ffe2a0', 1.8), V('sword', '#b9c4cc', '#ffe2a0'), LIGHT, '해 뜨는 쪽을 향해 맹세하던 기사들의 검. 맹세는 잊혔으나 칼날은 아직 동쪽을 기억한다.', { starter: true }),
    W('wpn_ember_pistol', '그을린 단총', g, C, 11, 5, 2.1, 7, 0, 420, 'aim', '속사', 12, K('barrage', ['pierce'], '#ff8a3c', 0.75), V('pistol', '#7d8794', '#ff8a3c'), SHOT, '화형대의 불씨로 벼린 총. 방아쇠를 당길 때마다 재가 된 이들의 기침 소리가 난다.', { starter: true, ...P('bullet', 620, 5) }),
    W('wpn_worn_greatsword', '이름 지워진 대검', m, C, 28, 19, 0.85, 20, 8, 76, 'heavy', '대지 강타', 13, K('slam', ['stagger'], '#c9b28a', 2.2), V('greatsword', '#8d97a0', '#c9b28a'), HEAVY, '주인의 이름이 새겨졌던 자리는 닳아 없어졌다. 남은 것은 무게뿐이다.', { starter: true }),
    W('wpn_thorn_dagger', '가시 단검', m, C, 10, 6, 1.95, 8, 4, 50, 'parry', '그림자 도약', 8, K('dash', ['bleed'], '#c86a7a', 1.4), V('dagger', '#a7b0b8', '#c86a7a'), QUICK, '버려진 정원에서 자란 쇠. 스친 상처는 작으나 좀처럼 아물 줄을 모른다.'),
    W('wpn_patrol_spear', '마지막 순찰병의 창', m, C, 15, 11, 1.15, 12, 5, 92, 'guard', '꿰뚫는 돌진', 9, K('dash', ['pierce', 'stagger'], '#d8c48a', 1.7), V('spear', '#a08a68', '#d8c48a'), SPEAR, '순찰대는 돌아오지 않았다. 창 한 자루만이 초소로 돌아왔고, 자루는 아직 따뜻했다고 한다.'),
    W('wpn_penitent_bow', '속죄의 활', g, R, 17, 7, 1.15, 10, 0, 480, 'aim', '참회의 화살비', 14, K('barrage', ['fan'], '#e8dcb0', 0.8), V('bow', '#72482c', '#e8dcb0'), SHOT, '죄인은 하늘을 향해 용서를 쏘아 올렸다. 돌아온 것은 언제나 화살뿐이었다.', P('arrow', 680, 5)),
    W('wpn_war_axe', '성문을 가른 도끼', m, R, 20, 15, 1.02, 15, 6, 62, 'heavy', '회전 도끼날', 12, K('spin', ['stagger'], '#d49a6a', 1), V('axe', '#8a93a0', '#d49a6a'), LIGHT, '공성의 마지막 밤, 이름 없는 병사가 이 도끼로 성문을 열었다. 안에는 지킬 것이 아무것도 없었다.'),
    W('wpn_blood_katana', '핏빛 곡도', m, R, 23, 13, 1.4, 12, 5, 70, 'parry', '혈월참', 11, K('dash', ['bleed', 'reset_on_kill'], '#ff5a5a', 1.8), V('katana', '#d9a0a0', '#ff5a5a'), QUICK, '첫 주인은 달이 붉던 밤에 벗을 베었다. 그날의 빛이 아직 칼날에 고여 있다.'),
    W('wpn_reliquary_hammer', '성구 망치', m, E, 34, 27, 0.78, 22, 9, 70, 'heavy', '심판의 종소리', 14, K('slam', ['delayed_blast', 'stagger'], '#ffcf4a', 1.8), V('hammer', '#b9a26a', '#ffcf4a'), TWO, '성인의 유골을 봉한 망치. 내려칠 때마다 안에 든 것이 한 박자 늦게 대답한다.'),
    W('wpn_butcher_cleavers', '굶주린 도살칼', m, R, 17, 11, 1.75, 11, 5, 54, 'parry', '난도질', 11, K('spin', ['lifesteal'], '#d14c3d', 0.85), V('cleavers', '#8a7f7a', '#d14c3d'), QUICK, '고기를 썰던 칼은 언제부터인가 주인의 손까지 탐하기 시작했다.'),
    W('wpn_ripple_crossbow', '파문 쇠뇌', g, E, 26, 11, 0.95, 13, 0, 520, 'aim', '파열 볼트', 13, K('snipe', ['delayed_blast'], '#9444ec', 2.3), V('crossbow', '#6f7b93', '#9444ec'), SHOT, '고요한 못에 던진 돌처럼, 이 쇠뇌가 남긴 상처는 뒤늦게 번져 나간다.', P('arrow', 760, 6, { pierce: 1 })),
    W('wpn_starfall_staff', '별무리 지팡이', g, C, 18, 8, 1.2, 11, 0, 420, 'aim', '공전하는 별', 16, K('orbit', ['clear_bullets'], '#7dd3fc', 0.65), V('staff', '#7dd3fc', '#7dd3fc'), CAST, '하늘에서 쫓겨난 작은 별들이 이 지팡이를 고향으로 여긴다. 그 빛은 오래전에 죽었다.', P('orb', 420, 8, { homing: 2.2 })),
    W('wpn_judgement_rifle', '심판의 장총', g, E, 36, 15, 0.7, 17, 0, 640, 'aim', '단죄의 일격', 16, K('snipe', ['pierce', 'stagger'], '#ffcf4a', 3.2), V('rifle', '#7d8794', '#ffcf4a'), SHOT, '재판관은 멀리서 방아쇠를 당겼다. 죄인의 얼굴을 보면 망설이게 되는 까닭이다.', P('bullet', 900, 5, { pierce: 1 })),
    W('wpn_harvest_scythe', '수확의 낫', m, R, 24, 16, 1, 15, 6, 86, 'heavy', '끌어당기는 수확', 13, K('pull', ['bleed'], '#84e36b', 1.6), V('scythe', '#a7c4b0', '#84e36b'), HEAVY, '흉년의 마을은 이삭 대신 다른 것을 거두었다. 낫은 그 계절을 잊지 못한다.'),
    W('wpn_executioner_axe', '말 없는 처형인의 도끼', m, L, 41, 30, 0.8, 22, 9, 76, 'heavy', '참수 회전', 16, K('spin', ['stagger', 'clear_bullets'], '#ff7a45', 1.6), V('greataxe', '#8f8a94', '#ff7a45'), HEAVY, '두건을 쓴 자는 평생 한마디도 하지 않았다. 도끼가 그를 대신해 판결을 읽었다.', { canCutProjectiles: true }),
    W('wpn_flame_cannon', '화장터의 포신', g, L, 40, 18, 0.65, 19, 0, 460, 'aim', '불바다', 16, K('zone', ['burn'], '#ff7a2c', 0.75), V('cannon', '#6b6570', '#ff7a2c'), SHOT, '죽은 이가 너무 많아지자, 사람들은 화장터의 가마를 떼어 포신으로 삼았다.', P('shell', 480, 9, { explode: 62 })),
    W('wpn_twin_fang', '쌍두사의 칼날', m, E, 25, 17, 1.45, 13, 6, 72, 'parry', '송곳니 폭풍', 12, K('spin', ['advance', 'bleed'], '#5ce6d6', 0.9), V('twinblade', '#9fc4c4', '#5ce6d6'), LIGHT, '한 몸에 달린 두 머리는 끝내 화해하지 못했다. 그 다툼이 휘두르는 자의 힘이 된다.'),
    W('wpn_frost_oath', '서리 맹세검', h, L, 27, 17, 1.2, 13, 6, 68, 'parry', '서리 장막', 14, K('zone', ['slow'], '#8fd4ff', 0.9), V('sword', '#bfeaff', '#7dd3fc'), LIGHT, '얼어붙은 호수 아래에서 건진 검. 맹세를 나눈 두 손이 아직 자루를 쥐고 있었다.', { finisher: { kind: 'wave', speed: 460, r: 18, mult: 0.8 } }),
    W('wpn_storm_spear', '폭풍의 창', h, L, 26, 18, 1.2, 14, 6, 98, 'guard', '낙뢰 투창', 12, K('wave', ['pierce', 'chain_blast'], '#ffe86b', 1.9), V('spear', '#c8c49a', '#ffe86b'), SPEAR, '번개를 기다리며 산정에 선 자가 있었다. 그가 타 버린 자리에 창만 곧게 서 있었다.', { finisher: { kind: 'arrow', speed: 640, r: 9, mult: 0.7 } }),
    W('wpn_plague_bow', '역병의 활', g, L, 27, 11, 1.2, 12, 0, 500, 'aim', '역병 구름', 14, K('zone', ['bleed', 'slow'], '#9acb4a', 0.7), V('bow', '#5a6b3a', '#9acb4a'), SHOT, '병든 도시가 성벽 너머로 쏘아 보낸 마지막 인사. 답장은 오지 않았다.', P('arrow', 640, 5, { n: 3, spread: 0.2, split: 0.5 })),
    W('wpn_bone_staff', '뼈 성서의 지팡이', g, E, 25, 11, 1.15, 13, 0, 440, 'aim', '망자의 행렬', 12, K('barrage', ['homing', 'lifesteal'], '#e6d8b0', 0.8), V('staff', '#d6c7a0', '#e6bd7e'), CAST, '읽어 줄 이 없는 기도문을 뼈에 새겼다. 망자들은 제 이름이 불릴 때마다 돌아본다.', P('orb', 380, 8, { homing: 3.2 })),
    W('wpn_eclipse_greatsword', '월식의 대검', m, L, 44, 30, 0.9, 22, 9, 80, 'heavy', '월식 회귀 참격', 13, K('wave', ['boomerang_return', 'pull_in'], '#38bdf8', 1.6, 'slam_shockwave'), V('greatsword', '#7dd3fc', '#38bdf8', true), HEAVY, '해가 가려진 동안에만 벼릴 수 있었던 검. 베고 지나간 어둠은 반드시 주인에게 돌아온다.'),
    W('wpn_funeral_bell', '장송의 종망치', m, U, 47, 36, 0.76, 24, 10, 76, 'heavy', '마지막 조종', 17, K('slam', ['stagger', 'clear_bullets'], '#5ce6d6', 1.8, 'nova'), V('hammer', '#a8925a', '#22b8b8', true), TWO, '오르반은 온 마을의 장례를 치렀다. 마지막 종은 그 자신의 몫이었으나, 울려 줄 이가 없었다.', { bossOnly: true }),
    W('wpn_crimson_reaper', '핏빛 미사의 낫', m, U, 42, 26, 1.05, 17, 7, 92, 'heavy', '피의 전례', 15, K('pull', ['hp_cost', 'lifesteal'], '#dc2626', 1.9, 'spin_reap'), V('scythe', '#d9a0a0', '#dc2626', true), HEAVY, '대주교의 미사에는 포도주가 쓰이지 않았다. 신도들은 잔이 따뜻한 까닭을 묻지 않았다.', { bossOnly: true }),
    W('wpn_shroud_needle', '수의를 꿰는 바늘', m, U, 35, 24, 1.2, 14, 6, 100, 'guard', '산 자의 바느질', 13, K('dash', ['pierce', 'bleed', 'slow'], '#5ce6d6', 1.8, 'nova'), V('needle', '#c9c2ae', '#5ce6d6', true), SPEAR, '이졸트는 산 자의 치수를 눈대중으로 재었다. 그 바늘은 한 번도 틀린 적이 없다.', { bossOnly: true }),
    W('wpn_countess_rapier', '식지 않는 세검', m, U, 31, 18, 1.7, 12, 6, 78, 'parry', '핏빛 무도', 11, K('dash', ['bleed', 'lifesteal'], '#dc2626', 1.7, 'wave_cross'), V('rapier', '#d9b8b8', '#dc2626', true), QUICK, '백작부인은 무도회가 끝나기 전에 늘 상대를 바꾸었다. 칼날은 아직 그들의 체온을 지닌다.', { bossOnly: true }),
    W('wpn_fallen_grace', '추락한 은총', g, U, 34, 14, 1.2, 13, 0, 470, 'aim', '하늘의 대답', 16, K('zone', ['burn', 'clear_bullets'], '#ffcf4a', 1.9, 'nova'), V('sunstaff', '#d9bd72', '#ffcf4a', true), CAST, '성녀는 평생 하늘을 향해 물었다. 마침내 내려온 대답은 그 날개를 태웠다.', { bossOnly: true, ...P('orb', 460, 9, { homing: 2.8 }) }),
    W('wpn_blind_verdict', '눈먼 판결', m, U, 50, 35, 0.86, 22, 9, 88, 'heavy', '두 번째 판결', 16, K('slam', ['delayed_blast', 'stagger'], '#ffcf4a', 1.9, 'slam_shockwave'), V('verdict', '#8b96a3', '#ffcf4a', true), HEAVY, '오스발트는 스스로 빛을 버렸다. 보지 않으면 모든 목이 같은 무게로 들린다.', { bossOnly: true }),
    W('wpn_star_devourer', '별을 삼킨 지팡이', g, L, 36, 15, 1.25, 14, 0, 460, 'aim', '붕괴하는 별', 16, K('pull', ['clear_bullets'], '#c07dff', 1.7, 'nova'), V('staff', '#c07dff', '#9444ec', true), CAST, '별 하나가 사라진 밤, 점성가도 함께 사라졌다. 지팡이 끝의 어둠은 아직 배가 고프다.', P('orb', 440, 10, { homing: 2.6, pierce: 1 })),
    W('wpn_twin_moon', '쌍월', m, L, 34, 20, 1.55, 13, 6, 74, 'parry', '쌍월 난무', 12, K('dash', ['reset_on_kill', 'clear_bullets'], '#ffd9ec', 1.7, 'wave_cross'), V('katana', '#e8dcf4', '#ff9ac8', true), QUICK, '하나의 하늘에 달이 둘 떴던 밤이 있었다. 그중 하나는 이 칼이 베어 냈다고 전해진다.', { canCutProjectiles: true }),
    W('wpn_sovereign_greatsword', '찬탈자의 흑대검', h, U, 56, 38, 1.05, 18, 8, 100, 'heavy', '왕좌의 붕괴', 16, K('wave', ['pierce', 'lingering', 'lifesteal'], '#c07dff', 2.1, 'slam_shockwave'), V('kingblade', '#3b3f58', '#c07dff', true), HEAVY, '왕을 벤 검은 왕관보다 무거웠다. 말코르는 그 무게를 내려놓는 법을 끝내 배우지 못했다.', { bossOnly: true, finisher: { kind: 'wave', speed: 480, r: 22, mult: 0.8 } }),
    W('wpn_last_cannon', '종언의 포신', g, U, 62, 26, 0.7, 20, 0, 520, 'aim', '종언의 불꽃', 22, K('snipe', ['burn', 'delayed_blast'], '#ff4d4d', 2.7, 'nova'), V('cannon', '#7a3a3a', '#ff4d4d', true), SHOT, '마지막 전쟁을 끝내기 위해 만들어졌다. 전쟁은 끝났다. 남은 이가 없었으므로.', P('shell', 540, 11, { explode: 84 })),
    W('wpn_daybringer', '새벽을 부르는 검', h, U, 44, 27, 1.35, 13, 7, 74, 'parry', '첫 번째 새벽', 20, K('buff', ['radiant'], '#ffec9c', 1.6, 'wave_cross'), V('sword', '#fff0c0', '#ffcf4a', true), LIGHT, '긴 밤의 끝에서 누군가 이 검을 들어 올렸다. 그날 이후, 새벽은 빚을 갚듯 찾아온다.', { finisher: { kind: 'wave', speed: 520, r: 20, mult: 1 } }),
    W('wpn_blood_king', '피의 왕의 쌍도', m, U, 33, 19, 1.9, 11, 6, 62, 'parry', '왕의 향연', 14, K('spin', ['hp_cost', 'lifesteal', 'bleed'], '#ff3b3b', 1.2, 'spin_reap'), V('cleavers', '#c04848', '#ff3b3b', true), QUICK, '왕은 적의 피로 잔을 채우고, 모자라면 제 피로 마저 채웠다. 잔치는 아직 끝나지 않았다.'),
    W('wpn_broken_oath', '부러진 기사의 검', m, C, 14, 10, 1.5, 9, 5, 48, 'parry', '남은 반쪽의 맹세', 8, K('dash', ['stagger'], '#b8c0c8', 1.6), V('broken', '#9aa3ab', '#b8c0c8'), QUICK, '검이 부러지던 날 기사는 울지 않았다. 남은 반쪽을 쥐고, 남은 길을 걸었을 뿐이다.'),
    W('wpn_grave_shovel', '묘지기의 삽', m, C, 17, 16, 0.95, 15, 7, 78, 'heavy', '흙을 덮는 손', 11, K('slam', ['slow'], '#a08a68', 1.8), V('shovel', '#7f7a72', '#a08a68'), HEAVY, '산 자를 위해 판 구덩이는 없었다. 다만 몇몇은 너무 일찍 누웠다.'),
    W('wpn_penitent_mace', '참회자의 철퇴', m, R, 21, 20, 1.05, 15, 7, 58, 'heavy', '무릎 꿇리는 죄', 11, K('slam', ['stagger', 'slow'], '#d8b070', 1.8), V('mace', '#7d7682', '#d8b070'), LIGHT, '제 등을 내리치던 쇠가 어느 날 방향을 바꾸었다. 죄는 여전히 갚아지지 않았다.'),
    W('wpn_raven_pick', '까마귀 부리', m, R, 18, 18, 1.15, 13, 6, 60, 'parry', '눈을 쪼는 새', 10, K('dash', ['bleed', 'stagger'], '#9aa8c8', 1.7), V('warpick', '#5f6675', '#9aa8c8'), LIGHT, '전장이 고요해지면 까마귀가 내려앉는다. 이 부리는 고요를 기다리지 않는다.', { effects: { fullHpDamage: 0.2 } }),
    W('wpn_witch_candelabra', '마녀의 촛대', g, R, 20, 8, 1.1, 12, 0, 420, 'aim', '촛농의 고리', 14, K('zone', ['burn', 'slow'], '#ffb45a', 0.75), V('candelabra', '#8a7a5a', '#ffb45a'), CAST, '화형대에 오르던 밤, 마녀는 제 불을 먼저 켜 두었다. 촛불은 바람에도 비에도 눕지 않는다.', P('orb', 400, 8, { n: 3, spread: 0.26, split: 0.42 })),
    W('wpn_wolf_claws', '늑대의 손톱', m, E, 24, 11, 1.75, 9, 5, 50, 'parry', '굶주린 도약', 10, K('dash', ['bleed', 'reset_on_kill'], '#c9ced6', 1.6), V('claws', '#aeb6c0', '#c9ced6'), QUICK, '늑대를 흉내 내던 사냥꾼이 있었다. 겨울이 끝났을 때, 마을에는 늑대만이 돌아왔다.', { effects: { frenzy: 0.06 } }),
    W('wpn_drowned_harp', '물에 잠긴 하프', g, E, 21, 10, 1.15, 12, 0, 440, 'aim', '가라앉은 자장가', 13, K('barrage', ['fan', 'slow'], '#6fd0d8', 0.7), V('harp', '#6f7f78', '#6fd0d8'), SHOT, '배가 가라앉은 뒤에도 연주는 멎지 않았다. 듣는 이가 물결뿐이어도 노래는 끝을 알지 못한다.', P('wave', 380, 12, { n: 2, spread: 0.18, split: 0.62, pierce: 2 })),
    W('wpn_returning_crescent', '돌아오는 초승달', g, E, 21, 9, 1.05, 12, 0, 420, 'aim', '흩어지는 달무리', 16, K('orbit', ['clear_bullets', 'bleed'], '#cfd8ff', 0.5), V('chakram', '#c2c9dc', '#cfd8ff'), CAST, '던진 이는 떠났으나 달은 제 손을 찾아 돌아온다. 빈손을 만나면, 다시 한번 밤을 돈다.', P('disc', 640, 11, { boomerang: true, pierce: 9, life: 1.6 })),
    W('wpn_giant_ballista', '거인 사냥꾼의 노포', g, E, 29, 20, 0.56, 18, 0, 660, 'aim', '성벽을 꿰는 말뚝', 17, K('snipe', ['stagger', 'bleed'], '#d8a860', 3), V('ballista', '#7b7468', '#d8a860'), SHOT, '성벽에 걸려 있던 것을 떼어 어깨에 멨다. 거인이 사라진 뒤로는 겨눌 하늘만 남았다.', { effects: { longshot: 0.6 }, ...P('arrow', 860, 7, { pierce: 2 }) }),
    W('wpn_fire_ice_dance', '불과 얼음의 춤', m, L, 26, 15, 1.6, 11, 6, 62, 'parry', '엇갈리는 춤', 5, K('switch', [], '#ff7a2c', 1), { ...V('twinflame', '#a88a7c', '#ff7a2c'), lit: 'fire' }, QUICK, '한 자루는 불타는 왕궁에서, 한 자루는 얼어붙은 왕릉에서 나왔다. 둘은 서로를 미워하기에 결코 떨어지지 않는다.', { elements: {
      fire: { name: '불', color: '#ff7a2c', finisher: { kind: 'wave', speed: 440, r: 20, mult: 0.8, burn: 0.25 } },
      ice: { name: '얼음', color: '#7dd3fc', finisher: { kind: 'arrow', speed: 640, r: 9, mult: 0.4, n: 3, spread: 0.2, slow: true } }
    } }),
    W('wpn_sunken_trident', '가라앉은 왕의 삼지창', m, L, 31, 21, 1.1, 14, 6, 96, 'guard', '밀려오는 심해', 14, K('pull', ['slow', 'stagger'], '#4fc3d9', 1.9, 'wave_cross'), V('trident', '#7fa8a4', '#4fc3d9'), SPEAR, '왕은 바다를 다스렸으나 바다는 그것을 알지 못했다. 왕관은 떠올랐고, 창은 떠오르지 않았다.', { finisher: { kind: 'arrow', speed: 600, r: 9, mult: 0.35, n: 3, spread: 0.24 } }),
    W('wpn_soul_eater', '영혼을 먹는 검', m, L, 40, 26, 0.95, 18, 8, 82, 'heavy', '삼켜진 이들의 비명', 15, K('spin', ['advance', 'lifesteal'], '#8fe0b0', 0.85, 'nova'), V('souleater', '#6b7a80', '#8fe0b0', true), HEAVY, '날밑에 박힌 눈은 벤 자의 얼굴을 빠짐없이 기억한다. 밤이 깊으면 그 이름을 하나씩 되뇐다.', { effects: { souls: 0.05 } }),
    W('wpn_myth_breaker', '신화 파괴자의 대검', m, U, 58, 42, 0.86, 23, 10, 88, 'heavy', '신전이 무너진 날', 18, K('slam', ['delayed_blast', 'stagger'], '#ffd98a', 2.1, 'slam_shockwave'), V('mythbreaker', '#a8a29a', '#ffd98a', true), HEAVY, '무너진 신상의 등뼈를 깎아 검으로 삼았다. 노래 속의 거인도, 제단 위의 신도, 베이고 나면 한 줌의 돌이었다.', { effects: { giantbane: 0.25 } }),
    W('wpn_sun_fang', '해를 삼킨 이빨', m, U, 56, 36, 0.98, 20, 9, 80, 'heavy', '빛을 물어뜯다', 16, K('wave', ['chain_blast', 'stagger'], '#ffb03a', 2, 'spin_reap'), V('fangaxe', '#7a6a5a', '#ffb03a', true), HEAVY, '늑대는 해를 물었고 세상은 어두워졌다. 이빨이 뽑힌 뒤에도, 해는 아직 놓여나지 못했다.', { effects: { finisherHeal: 0.03 } })
  ];
  const A = (id, name, slot, rarity, stats, visual, description, effects = {}) => ({ id, name, slot, rarity, stats, visual, description, effects });
  const ARMORS = [
    A('arm_watch_sallet', '파수꾼의 투구', 'helm', C, { defense: 6, maxHp: 8 }, { helm: 'sallet', set: 'plate', mat: 'steel' }, '교대할 이가 오지 않은 지 오래다. 그럼에도 투구는 여전히 문 쪽을 바라본다.'),
    A('arm_pilgrim_hood', '순례자의 두건', 'helm', R, { maxStamina: 18, critChance: 0.04 }, { helm: 'hood', set: 'leather', mat: 'moss' }, '성지에 닿은 자는 없었다. 다만 두건만이 다음 순례자에게 대물림되었다.'),
    A('arm_warden_helm', '묵시의 대투구', 'helm', E, { defense: 15, maxHp: 22 }, { helm: 'great', set: 'dark', mat: 'dark' }, '좁은 눈구멍으로 종말을 본 자는 두 번 다시 투구를 벗지 않았다.'),
    A('arm_horned_visage', '뿔 돋친 짐승의 투구', 'helm', L, { attackPower: 2, critMult: 0.25, defense: 8 }, { helm: 'horned', set: 'blood', mat: 'blood' }, '쓰러뜨린 짐승의 뿔을 투구에 박았다. 밤이면 누가 누구를 썼는지 알 수 없게 된다.'),
    A('arm_scout_leather', '밤 척후의 가죽옷', 'chest', C, { defense: 8, moveSpeed: 8 }, { set: 'leather', mat: 'leather' }, '척후는 발소리를 버리고, 그림자를 버리고, 끝내 돌아올 길마저 버렸다.'),
    A('arm_blacksteel', '식은 흑철 판금', 'chest', R, { defense: 18, maxHp: 15 }, { set: 'dark', mat: 'dark' }, '대장장이는 불이 꺼진 뒤에도 망치질을 멈추지 않았다. 식은 쇠에 그 고집이 배어 있다.'),
    A('arm_bloodiron', '피를 먹인 판금', 'chest', E, { defense: 18, attackPower: 1.5, maxHp: 20 }, { set: 'blood', mat: 'blood' }, '담금질에 물 대신 피를 썼다. 전장의 냄새를 맡으면 판금은 스스로 붉어진다.'),
    A('arm_gilded_saint', '성자의 금갑', 'chest', L, { defense: 26, maxHp: 35, maxStamina: 10 }, { set: 'gilded', mat: 'gold' }, '안쪽에 빼곡히 새긴 기도는 모두 같은 말로 끝난다. 저를 보지 마소서.'),
    A('arm_abyss_mail', '심연의 갑주', 'chest', U, { defense: 32, maxHp: 45, attackPower: 2 }, { set: 'abyss', mat: 'obsidian' }, '이것을 입은 자의 그림자는 둘이 된다. 먼저 걷는 쪽이 누구인지는 아무도 모른다.'),
    A('arm_worn_boots', '끝나지 않은 순례의 장화', 'boots', C, { moveSpeed: 10, defense: 2 }, { boots: 'leather', mat: 'leather' }, '밑창은 다섯 번 갈았고 주인은 여섯 번 바뀌었다. 길은 아직 끝나지 않았다.'),
    A('arm_iron_greaves', '행군하는 망자의 각반', 'boots', R, { moveSpeed: 14, defense: 8 }, { boots: 'iron', mat: 'iron' }, '왕의 군대는 죽어서도 걸음을 멈추라는 명을 받지 못했다.'),
    A('arm_windstep', '바람을 딛는 장화', 'boots', E, { moveSpeed: 28, maxStamina: 12 }, { boots: 'navy', mat: 'navy' }, '발자국이 한 박자 늦게 남는다. 뒤쫓던 자들은 늘 빈자리만을 찾아냈다.'),
    A('arm_nightstride', '밤을 걷는 군화', 'boots', U, { moveSpeed: 34, defense: 12, critChance: 0.06 }, { boots: 'obsidian', mat: 'obsidian' }, '어둠이 먼저 길을 비킨다. 두려워서인지 반가워서인지는 알 길이 없다.'),
    A('arm_mail_coif', '사슬 두건', 'helm', C, { defense: 4, maxStamina: 10 }, { helm: 'coif', set: 'mail', mat: 'iron' }, '고리 하나마다 병사 하나의 이름을 붙였다. 녹슨 고리부터 차례로 잊혔다.'),
    A('arm_plague_mask', '역병 의사의 가면', 'helm', R, { defense: 6, critChance: 0.03 }, { helm: 'beak', set: 'plague', mat: 'bone' }, '부리에는 마른 꽃을 채웠다. 의사는 끝내 병을 고치지 못했으나, 냄새만은 이겨 냈다.', { bleedDamage: 0.5 }),
    A('arm_wax_helm', '촛농 덮인 투구', 'helm', E, { defense: 11, maxHp: 15 }, { helm: 'candle', set: 'wax', mat: 'bronze' }, '기도가 끝날 때까지 투구를 벗지 않기로 했다. 촛농이 눈구멍 가까이 흘러내렸을 때도 기도는 길었다.', { skillDamage: 0.2 }),
    A('arm_broken_crown', '부서진 왕관', 'helm', L, { defense: 12, maxHp: 20, attackPower: 1 }, { helm: 'crown', set: 'fallen', mat: 'dark' }, '왕관은 둘로 갈라졌고 왕국도 그러했다. 이것을 쓴 자의 귀에는 아직 무릎 꿇는 소리가 들린다.', { execution: 0.6 }),
    A('arm_gambeson', '전장을 건넌 솜갑옷', 'chest', C, { defense: 7, maxHp: 12 }, { set: 'gambeson', mat: 'bone', cut: 'gambeson' }, '기운 자리가 처음의 천보다 많다. 바늘을 쥐었던 손도 여럿이었다.'),
    A('arm_drowned_mail', '익사한 수도사의 사슬옷', 'chest', R, { defense: 15, maxStamina: 12 }, { set: 'drowned', mat: 'pale', cut: 'drowned' }, '수도원이 잠기던 날 종은 물속에서도 울렸다. 사슬 사이로 아직 물이 새어 나온다.', { killStamina: 12 }),
    A('arm_thorn_king', '가시나무 왕의 갑옷', 'chest', E, { defense: 20, maxHp: 18 }, { set: 'thorn', mat: 'iron', cut: 'thorn' }, '숲은 왕을 품에 안았고, 다시는 놓아주지 않았다. 다가오는 이는 모두 그 포옹을 나누어 받는다.', { thorns: 1.5 }),
    A('arm_black_knight', '흑기사의 갑옷', 'chest', L, { defense: 22, attackPower: 2.5, maxHp: 15 }, { set: 'blackknight', mat: 'dark', cut: 'blackknight' }, '불타는 성에서 홀로 걸어 나온 기사가 있었다. 갑옷은 검게 그을었고, 불은 아직 안에서 꺼지지 않았다.', { parryFury: 0.35 }),
    A('arm_black_night', '검은 밤의 갑옷', 'chest', U, { defense: 26, maxHp: 30, moveSpeed: 14, critMult: 0.3 }, { set: 'nightfall', mat: 'navy', cut: 'nightfall' }, '달도 별도 뜨지 않은 밤을 두드려 펴서 지었다. 입은 자의 자리에는 사람 대신 어둠이 서 있다.', { rollCrit: 4 }),
    A('arm_bone_greaves', '뼈마디 각반', 'boots', C, { moveSpeed: 8, maxHp: 10 }, { boots: 'bonewalk', mat: 'dark', cut: 'bonewalk' }, '걸을 때마다 달그락거린다. 어느 쪽 뼈가 내는 소리인지는 묻지 않는 편이 낫다.'),
    A('arm_hunter_boots', '사냥꾼의 장화', 'boots', R, { moveSpeed: 14, maxStamina: 6 }, { boots: 'hunter', mat: 'moss', cut: 'hunter' }, '젖은 낙엽 위에서도 소리가 나지 않는다. 사냥감이 마지막으로 들은 것은 제 숨소리였다.', { rollCost: 5 }),
    A('arm_ember_treads', '불씨를 밟는 장화', 'boots', E, { moveSpeed: 20, defense: 6 }, { boots: 'ember', mat: 'iron', cut: 'ember' }, '불탄 마을을 끝까지 걸어간 이의 신. 밑창에 밴 불은 그 길을 아직 다 걷지 못했다.', { rollFire: 0.3 }),
    A('arm_frozen_river', '얼어붙은 강의 각반', 'boots', L, { moveSpeed: 26, defense: 12 }, { boots: 'frost', mat: 'pale', cut: 'frost' }, '강은 건너던 군대를 품은 채 얼었다. 봄은 여러 번 왔으나 강은 녹지 않았다.', { dodgeFrost: 1 })
  ];
  const X = (id, name, rarity, stats, effects, color, description, icon = 'ring') => ({ id, name, slot: 'accessory', rarity, stats, effects, color, icon, description });
  const ACCESSORIES = [
    X('acc_oak_ring', '옛 숲의 떡갈나무 반지', C, { maxHp: 18 }, {}, '#84e36b', '불타 사라진 숲의 마지막 가지로 깎았다. 봄이 오면 희미하게 싹 내음이 난다.'),
    X('acc_swift_feather', '떨어지지 않는 깃털', R, { maxStamina: 10 }, { dodgeRefund: 12, dodgeWindow: 0.05 }, '#7dd3fc', '하늘을 잃은 새가 남긴 깃. 손을 놓아도 바닥에 닿는 법이 없다.', 'amulet'),
    X('acc_mirror_seal', '거울 인장', R, { defense: 6 }, { parryWindow: 0.06, parryPoise: 0.4 }, '#cfe6ff', '거울 속의 기사는 언제나 한발 먼저 칼을 들어 올린다.'),
    X('acc_breaker_band', '뼈를 부수는 고리', E, {}, { poiseMult: 0.35 }, '#ffcf4a', '거인의 손가락에서 빼낸 고리. 이것을 쥔 주먹은 제 힘을 알지 못한다.'),
    X('acc_ember_heart', '꺼져가는 심장', E, { attackPower: 1 }, { lowHpDamage: 0.4 }, '#ff7a45', '재 속에서 아직 뛰고 있던 심장. 죽음이 가까울수록 더욱 세차게 타오른다.', 'amulet'),
    X('acc_glass_oath', '유리 맹세', E, { maxHpPct: -0.25, attackPowerPct: 0.3 }, {}, '#ff5a8a', '깨어질 것을 알고도 맺은 맹세가 가장 눈부시게 빛난다.'),
    X('acc_hunter_eye', '잠들지 않는 사냥꾼의 눈', R, { critChance: 0.1 }, {}, '#ebc34a', '사냥꾼은 죽기 전에 한쪽 눈을 남겼다. 눈은 아직 사냥감을 좇는다.'),
    X('acc_blood_chalice', '피의 성배 목걸이', L, {}, { lifesteal: 0.04 }, '#dc2626', '목마른 성배는 주인을 가리지 않는다. 다만 빈 채로 있는 것을 견디지 못할 뿐이다.', 'amulet'),
    X('acc_time_shard', '멈춘 시간의 조각', L, { moveSpeed: 8 }, { cooldown: 0.25 }, '#9444ec', '종탑이 무너지던 순간이 굳어 조각이 되었다. 귀를 대면 끝나지 않은 종소리가 들린다.', 'amulet'),
    X('acc_abyss_signet', '심연의 인장', U, { attackPowerPct: 0.18, critMult: 0.4, critChance: 0.08 }, { poiseMult: 0.15 }, '#c07dff', '너무 오래 들여다본 자의 손끝을, 이제는 심연이 이끈다.'),
    X('acc_prayer_beads', '닳은 기도 구슬', C, { maxStamina: 12 }, {}, '#c8a878', '구슬은 엄지 모양으로 닳았다. 무엇을 빌었는지는 구슬도 듣지 못했다.', 'beads'),
    X('acc_soldier_tag', '병사의 인식표', C, { defense: 5, maxHp: 8 }, {}, '#a7b0b8', '이름은 칼로 그어 지워져 있다. 돌아갈 곳을 스스로 지운 자의 것이다.', 'tag'),
    X('acc_nailed_charm', '못 박힌 부적', R, { defense: 4 }, { thorns: 1 }, '#ff5a5a', '저주를 막으려 못을 박았다. 못이 박힌 것은 부적만이 아니었다.', 'nail'),
    X('acc_ash_censer', '재의 향로', R, { maxHp: 10 }, { killStamina: 15 }, '#ffb45a', '장례마다 피우던 향이 아직 남아 있다. 누군가 쓰러질 때마다 연기가 한 번 숨을 쉰다.', 'censer'),
    X('acc_twin_serpent', '쌍둥이 뱀 팔찌', E, {}, { skillReset: 0.25 }, '#84e36b', '한 마리가 삼키면 다른 한 마리가 뱉는다. 둘의 다툼에 손목의 주인은 끼어들 수 없다.', 'serpent'),
    X('acc_raven_talon', '까마귀 발톱', E, { critChance: 0.04 }, { fullHpDamage: 0.35 }, '#9aa8c8', '까마귀는 가장 먼저 내려앉아 가장 좋은 것을 가져간다.', 'talon'),
    X('acc_undying_ember', '꺼지지 않는 불씨', L, { attackPower: 1 }, { killBlast: 1.2 }, '#ff7a2c', '재를 아무리 덮어도 불씨는 다음 장작을 찾는다. 장작이 비명을 지르는지는 개의치 않는다.', 'cinder'),
    X('acc_day_night', '낮과 밤의 고리', U, { attackPowerPct: 0.12, maxHp: 20 }, { highHpDamage: 0.25, lowHpLeech: 0.08 }, '#ffcf4a', '낮은 싸우라 하고 밤은 살아남으라 한다. 고리는 두 목소리가 맞물린 자리에서 태어났다.', 'eclipse')
  ];
  const F = (id, name, rarity, maxCharges, heal, effect, color, description) => ({ id, name, slot: 'potion', rarity, maxCharges, heal, effect, color, description });
  const POTIONS = [
    F('pot_ash_chalice', '잿빛 성배', C, 3, 0.4, null, '#dc2626', '꺼진 제단마다 하나씩 놓여 있던 잔. 재 맛이 나지만 상처는 아문다.'),
    F('pot_thin_blood', '묽어진 피', C, 5, 0.22, null, '#c04838', '너무 많은 입이 나누어 마신 탓에 이제는 물에 가깝다.'),
    F('pot_vigor', '들숨의 영약', R, 3, 0.32, { stamina: 100, buff: { maxStamina: 25 }, dur: 10 }, '#3ab54f', '물에 잠긴 수도원의 마지막 들숨을 병에 담았다. 뚜껑을 열면 먼 성가가 들린다.'),
    F('pot_rage', '광전사의 쓴잔', R, 3, 0.25, { buff: { attackPowerPct: 0.25 }, dur: 8 }, '#ff7a2c', '쓴맛이 가시기 전까지는 누구의 말도 들리지 않는다.'),
    F('pot_stone', '석상의 눈물', R, 3, 0.35, { buff: { defense: 40 }, dur: 8 }, '#8a93a0', '성당의 석상은 해마다 한 방울을 흘렸다. 마신 이의 살갗은 잠시 그 고요를 닮는다.'),
    F('pot_quicksilver', '흐르는 수은', E, 3, 0.3, { buff: { moveSpeed: 50 }, dur: 8, cooldown: 1 }, '#a9fff0', '연금술사는 영생 대신 빠른 걸음을 얻었다. 그는 아직도 어딘가를 달리고 있다.'),
    F('pot_nova', '금이 간 성배', E, 3, 0.35, { nova: 3 }, '#ffcf4a', '가두어 둔 빛이 새어 나온다. 입술에 닿기 전에 기도를 마치는 편이 좋다.'),
    F('pot_kings_wine', '왕의 포도주', L, 2, 0.75, { buff: { critChance: 0.2 }, dur: 10 }, '#9a1f4a', '왕의 잔에는 언제나 독이 들어 있었다. 왕은 그것까지 즐겨 마셨다.'),
    F('pot_phoenix_tear', '불사조의 눈물', U, 3, 0.55, { regen: 0.05, dur: 8 }, '#ffec9c', '재에서 태어난 새는 단 한 번, 제 둥지를 떠나며 울었다.')
  ];
  const ALL = [...WEAPONS, ...ARMORS, ...ACCESSORIES, ...POTIONS], byId = Object.fromEntries(ALL.map(i => [i.id, i]));
  let uid = 1; const make = (id, o) => { const d = byId[id]; const it = { ...d, uid: uid++, ...o }; if (it.slot === 'potion' && it.charges === undefined) it.charges = it.maxCharges; return it; };
  DN.Items = { WEAPONS, ARMORS, ACCESSORIES, POTIONS, ALL, byId, make, RANK: [C, R, E, L, U], KO: { Common: '일반', Rare: '희귀', Epic: '영웅', Legendary: '전설', Unique: '고유' }, SLOT: { weapon: '무기', helm: '투구', chest: '갑옷', boots: '신발', accessory: '장신구', potion: '물약' } };
})(window.DungeonNight = window.DungeonNight || {});
