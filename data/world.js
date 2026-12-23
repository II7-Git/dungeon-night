// Enemies, bosses, meta progression, covenants and event rooms.
(function (DN) {
  'use strict';
  const N = (kind, name, role, hp, poise, defense, damage, moveSpeed, hitbox, attacks, o = {}) => ({ kind, name, role, maxHp: hp, maxPoise: poise, defense, damage, moveSpeed, hitbox: { width: hitbox[0], height: hitbox[1] }, attacks, ...o });
  const ENEMIES = {
    shieldbearer: N('shieldbearer', ['납골당 방패병', '핏빛 방패병', '성당 방패병', '심연 방패병'], 'vanguard', 62, 30, 12, 13, 92, [34, 28], ['spear_thrust', 'shield_bash'], { shield: 0.65 }),
    marksman: N('marksman', ['묘지 사수', '참회하는 사수', '눈가린 사수', '공허 사수'], 'marksman', 36, 14, 0, 11, 104, [28, 24], ['aimed_bolt', 'triple_bolt']),
    acolyte: N('acolyte', ['망자의 사제', '피의 사제', '침묵의 사제', '심연의 사제'], 'support', 42, 16, 4, 12, 88, [28, 24], ['hex_circle', 'war_hymn']),
    raider: N('raider', ['굶주린 돌격병', '피에 취한 돌격병', '광신의 돌격병', '타락한 돌격병'], 'raider', 48, 20, 4, 14, 142, [32, 26], ['leap_slash', 'cleaver_rush']),
    // Swollen with grave gas: bursts beside the player, and again if it is cut down. The blast does not care who stands in it
    bloated: N('bloated', ['부푼 망자', '피로 부푼 망자', '촛농에 잠긴 망자', '심연에 부푼 망자'], 'burster', 44, 40, 0, 12, 118, [32, 28], ['burst']),
    // Keeps its distance and runs the player down
    lancer: N('lancer', ['녹슨 돌격창병', '핏빛 돌격창병', '성전의 돌격창병', '심연의 돌격창병'], 'lancer', 58, 26, 10, 15, 122, [32, 28], ['lance_charge', 'lance_sweep'], { keep: 215 }),
    // Halves the damage its allies take for as long as it stands
    warder: N('warder', ['유골함지기', '성혈함지기', '성물함지기', '심연의 함지기'], 'support', 54, 22, 6, 11, 80, [30, 26], ['ward_hymn', 'relic_ring']),
    elite: N('elite', ['무덤 집행관', '진홍 집행관', '성전 집행관', '왕좌의 집행관'], 'elite', 245, 90, 16, 24, 100, [44, 36], ['great_sweep', 'earth_splitter', 'shadow_charge']),
    // Elites that belong to a floor. floors: where they appear (names follow the same order), escort: ordinary enemies beside them, keep: distance they like to hold
    bellkeeper: N('bellkeeper', ['금 간 종의 묘지기'], 'elite', 245, 90, 16, 24, 84, [44, 36], ['toll_waves', 'hammer_toll', 'knell_swing'], { floors: [1] }),
    houndmaster: N('houndmaster', ['피사냥개 조련사'], 'elite', 225, 84, 14, 22, 108, [40, 32], ['call_hounds', 'set_on', 'whip_crack', 'whip_sweep'], { floors: [2], escort: 1, keep: 190 }),
    torturer: N('torturer', ['녹슨 사슬의 고문관', '핏빛 사슬의 고문관'], 'elite', 245, 90, 16, 24, 94, [46, 36], ['chain_drag', 'hook_sweep', 'iron_slam'], { floors: [1, 2] }),
    // shield: share of frontal damage taken away, mirror: throws shots back and opens only to a parry or from behind, turn: how fast it turns
    paladin: N('paladin', ['거울 방패의 성기사'], 'elite', 225, 90, 14, 24, 88, [44, 36], ['shield_rush', 'oath_cleave', 'mirror_rays'], { floors: [3], shield: 0.8, mirror: true, turn: 2.2 }),
    // reel: seconds it is thrown off balance when an attack is parried or seen through
    swordsman: N('swordsman', ['공허를 걷는 검객'], 'elite', 210, 84, 8, 24, 116, [38, 32], ['void_step_cut', 'offbeat_flurry', 'rift_cross'], { floors: [4], reel: 1.5 }),
    witch: N('witch', ['잿불을 뿌리는 마녀', '꺼지지 않는 재의 마녀'], 'elite', 205, 78, 6, 22, 100, [36, 30], ['ash_bloom', 'cinder_fan', 'ember_wall', 'ash_step'], { floors: [3, 4], escort: 1, keep: 290 }),
    // Called by the houndmaster only: never placed in a room, worth nothing
    hound: N('hound', ['피사냥개'], 'beast', 30, 12, 0, 10, 168, [32, 24], ['hound_lunge', 'hound_bite'])
  };
  const elitesOn = floor => Object.values(ENEMIES).filter(e => e.role === 'elite' && (!e.floors || e.floors.includes(floor))).map(e => e.kind);
  // Pairs that never share a duel: together their warnings leave no way through
  const ELITE_CLASH = [];
  const eliteClash = (a, b) => a === b || ELITE_CLASH.some(q => q.includes(a) && q.includes(b));
  // Ordinary rooms of each floor. Deeper floors field more bodies and mixes that need an answer: who hides behind whom, who has to fall first
  const SQUADS = {
    1: [['shieldbearer', 'marksman', 'acolyte', 'raider'], ['raider', 'raider', 'acolyte', 'bloated'], ['shieldbearer', 'marksman', 'marksman', 'bloated'], ['shieldbearer', 'shieldbearer', 'acolyte', 'marksman'], ['raider', 'bloated', 'bloated', 'marksman']],
    2: [['lancer', 'shieldbearer', 'marksman', 'marksman', 'raider'], ['lancer', 'lancer', 'acolyte', 'bloated', 'raider'], ['shieldbearer', 'shieldbearer', 'acolyte', 'marksman', 'lancer'], ['raider', 'raider', 'raider', 'acolyte', 'bloated'], ['bloated', 'bloated', 'lancer', 'marksman', 'acolyte']],
    3: [['warder', 'shieldbearer', 'raider', 'raider', 'marksman', 'bloated'], ['warder', 'lancer', 'lancer', 'marksman', 'marksman', 'shieldbearer'], ['lancer', 'acolyte', 'raider', 'raider', 'bloated', 'bloated'], ['warder', 'shieldbearer', 'shieldbearer', 'acolyte', 'marksman', 'lancer'], ['raider', 'raider', 'lancer', 'acolyte', 'marksman', 'marksman']],
    4: [['warder', 'acolyte', 'raider', 'raider', 'lancer', 'shieldbearer', 'marksman'], ['warder', 'lancer', 'lancer', 'lancer', 'marksman', 'marksman', 'bloated'], ['warder', 'shieldbearer', 'shieldbearer', 'marksman', 'marksman', 'raider', 'acolyte'], ['raider', 'raider', 'lancer', 'bloated', 'bloated', 'bloated', 'acolyte'], ['warder', 'warder', 'raider', 'raider', 'lancer', 'marksman', 'shieldbearer']]
  };
  // late: rooms this many doors from the start hold one more. escort: ordinary enemies beside an elite. melee, ranged: how many may attack at once
  const CROWD = { late: 3, escort: { 1: 2, 2: 2, 3: 3, 4: 3 }, melee: { 1: 2, 2: 2, 3: 3, 4: 3 }, ranged: { 1: 2, 2: 2, 3: 3, 4: 3 } };
  const ELITE_MODS = { berserk: { name: '광폭화', color: '#ff4d4d' }, flame_trail: { name: '화염 궤적', color: '#ff8a3c' }, split_barrage: { name: '분열 탄막', color: '#c07dff' }, vampiric: { name: '흡혈 오라', color: '#e0315a' } };
  const LAST_FLOOR = 4;
  // Multipliers for regular enemies on each floor
  const FLOOR_SCALE = { 1: { hp: 1.25, dmg: 1.5, poise: 1, defense: 1 }, 2: { hp: 2.1, dmg: 2.05, poise: 1.23, defense: 1.27 }, 3: { hp: 3, dmg: 2.7, poise: 1.47, defense: 1.53 }, 4: { hp: 5, dmg: 3.6, poise: 1.7, defense: 1.8 } };
  // A hit above this share of maximum health makes the player flinch. Lower, and weak hits chain into each other
  const FLINCH = 0.14;
  // A boss takes its strength from the floor it stands on, so every boss of a floor is held to the same standard
  const BOSS_FLOOR = { 1: { maxHp: 1500, maxPoise: 150, defense: 10, damage: 27 }, 2: { maxHp: 3400, maxPoise: 215, defense: 18, damage: 36 }, 3: { maxHp: 5400, maxPoise: 265, defense: 27, damage: 47 }, 4: { maxHp: 6300, maxPoise: 300, defense: 35, damage: 57 } };
  const B = (id, kind, name, title, floors, glow, o) => ({ id, kind, name, title, floors, glow, hitbox: { width: 64, height: 64 }, hasPhase2: true, phase2Threshold: 0.5, hasHiddenPhase: false, moveSpeed: 95, ...o });
  // floors: where the boss can appear
  const BOSSES = [
    B('boss_gravebearer', 'gravekeeper', '무덤을 짊어진 자, 오르반', '마지막 장례를 치르는 종지기', [1], '#5ce6d6', { phase2Line: '종소리가 그대의 이름을 부른다', moveSpeed: 84, ultimatePattern: 'funeral_knell', ultimateCooldown: 26, phase2EnvEffect: { torchColor: 'violet', glow: '#9444ec', ambientTint: 'rgba(16,10,40,0.58)', particle: '#a9fff0' }, phase1Patterns: ['bell_sweep', 'tomb_slam', 'ghost_toll', 'layered_toll'], phase2Patterns: ['double_bell_slam', 'grave_spikes', 'ghost_toll', 'layered_toll', 'bell_sweep', 'pillar_breaker_charge'], signatureDropId: 'wpn_funeral_bell' }),
    B('boss_embalmer', 'embalmer', '망자를 꿰는 자, 이졸트', '산 자의 수의를 짓는 장의사', [1], '#5ce6d6', { phase2Line: '바늘이 산 자의 살을 찾는다', moveSpeed: 98, ultimatePattern: 'shroud_rite', ultimateCooldown: 27, phase2EnvEffect: { torchColor: 'violet', glow: '#7a5cd8', ambientTint: 'rgba(14,10,36,0.58)', particle: '#e6d8b0' }, phase1Patterns: ['silent_stitch', 'shroud_sweep', 'needle_volley', 'needle_web'], phase2Patterns: ['silent_stitch', 'shroud_sweep', 'needle_volley', 'needle_web', 'needle_trail', 'spider_pounce'], signatureDropId: 'wpn_shroud_needle' }),
    B('boss_crimson_prelate', 'archbishop', '핏빛 대주교 베르나딘', '네 손으로 기도하는 자', [2], '#ff5a5a', { phase2Line: '잔을 들라, 피의 미사가 시작된다', moveSpeed: 110, ultimatePattern: 'crimson_mass', ultimateCooldown: 28, phase2EnvEffect: { torchColor: 'violet', glow: '#c0315a', ambientTint: 'rgba(40,4,24,0.56)', particle: '#ff5a5a' }, phase1Patterns: ['scythe_arc', 'blood_fan', 'blood_pools', 'blood_thorns'], phase2Patterns: ['scythe_boomerang', 'blood_thorns', 'crimson_rain', 'dash_reap', 'blood_fan', 'scythe_arc'], signatureDropId: 'wpn_crimson_reaper' }),
    B('boss_countess', 'countess', '피를 마시는 백작부인, 로자벨', '식지 않는 잔의 주인', [2], '#ff5a5a', { phase2Line: '잔이 넘치고, 그림자가 일어선다', moveSpeed: 132, ultimatePattern: 'crimson_banquet', ultimateCooldown: 27, phase2EnvEffect: { torchColor: 'red', glow: '#d0304a', ambientTint: 'rgba(40,4,18,0.56)', particle: '#ff5a5a' }, phase1Patterns: ['rapier_flurry', 'crimson_step', 'wine_fan', 'waltz'], phase2Patterns: ['echo_flurry', 'echo_dance', 'blood_rose', 'wine_fan', 'waltz'], signatureDropId: 'wpn_countess_rapier' }),
    B('boss_fallen_saint', 'saint', '타락한 성녀, 에스텔라', '대답 없는 하늘에 기도하는 자', [3], '#ffe08a', { phase2Line: '하늘이 마침내 대답한다', moveSpeed: 104, ultimatePattern: 'last_prayer', ultimateCooldown: 29, phase2EnvEffect: { torchColor: 'gold', glow: '#ffcf4a', ambientTint: 'rgba(30,22,10,0.54)', particle: '#fff0c4' }, phase1Patterns: ['censer_swing', 'holy_rain', 'feather_storm', 'sweeping_light'], phase2Patterns: ['censer_swing', 'holy_rain', 'hanging_feathers', 'sweeping_light', 'bursting_star', 'descending_grace'], signatureDropId: 'wpn_fallen_grace' }),
    B('boss_blind_judge', 'judge', '눈먼 심판관, 오스발트', '죄의 무게를 듣는 자', [3], '#ffe08a', { phase2Line: '불이 꺼지고, 판결만 남는다', moveSpeed: 96, ultimatePattern: 'final_verdict', ultimateCooldown: 28, phase2EnvEffect: { torchColor: 'blue', glow: '#6f8fd8', ambientTint: 'rgba(6,8,20,0.68)', particle: '#c9d4f0' }, phase1Patterns: ['verdict_combo', 'headsman_rush', 'law_lines', 'listening_taps'], phase2Patterns: ['endless_sentence', 'snuffed_verdict', 'headsman_rush', 'law_lines', 'listening_taps', 'tilting_scales'], signatureDropId: 'wpn_blind_verdict' }),
    B('boss_abyss_sovereign', 'sovereign', '심연의 찬탈자 말코르', '꺼지지 않는 왕관의 주인', [4], '#c07dff', {
      phase2Line: '왕관이 불타오른다',
      moveSpeed: 118, ultimatePattern: 'abyssal_cataclysm_judgment', ultimateCooldown: 30, phase2EnvEffect: { torchColor: 'violet', glow: '#a855f7', ambientTint: 'rgba(24,6,40,0.60)', particle: '#c07dff' },
      phase1Patterns: ['delayed_sweeping_cleave', 'two_hit_combo_thrust', 'abyss_orb_fan'], phase2Patterns: ['delayed_triple_cleave', 'pillar_breaker_charge', 'abyss_nova_ring', 'gravity_rune_rain', 'usurper_chain'],
      hasHiddenPhase: true, hiddenPhaseTitle: '타락한 심연의 마왕', hiddenPhaseHpRefill: 1, hiddenPhaseVisual: { addDemonWings: true, wingColor: '#7f1d1d', auraColor: '#dc2626' }, hiddenPhaseEnvEffect: { torchColor: 'red', glow: '#ef4444', ambientTint: 'rgba(36,4,10,0.58)', particle: '#ff7a3c' },
      hiddenPhasePatterns: ['demon_wing_shockwave', 'crimson_meteor_barrage', 'delayed_abyssal_cross', 'delayed_triple_cleave', 'cataclysm_chain'], signatureDropId: 'wpn_sovereign_greatsword' })
  ];
  const bossesOn = floor => BOSSES.filter(b => b.floors.includes(floor));
  const S = (id, name, key, step, max, cost, fmt) => ({ id, name, key, step, max, cost, fmt });
  const STATS = [S('maxHp', '최대 체력', 'maxHp', 12, 8, 18, '+12'), S('maxStamina', '최대 스태미나', 'maxStamina', 8, 6, 16, '+8'), S('attackPower', '기본 공격력', 'attackPower', 0.8, 8, 24, '+8%'), S('defense', '기본 방어력', 'defense', 5, 6, 18, '+5'), S('moveSpeed', '이동 속도', 'moveSpeed', 6, 5, 20, '+6')];
  // lore: a line of flavour, text: what it does, in plain words
  const T = (id, name, cost, lore, text, stats) => ({ id, name, cost, lore, text, stats: stats || null });
  const TRAITS = [
    T('unyielding', '불굴의 의지', 90, '무릎은 꺾여도 뜻은 꺾이지 않는다', '한 판에 한 번, 쓰러진 자리에서 체력 25%로 부활'),
    T('spare_lantern', '여분의 등불', 80, '꺼진 불 곁에 새 불을 둔다', '최대 목숨 +1', { maxLives: 1 }),
    T('desperate_hunger', '사투의 갈망', 60, '벼랑 끝에서야 칼이 웃는다', '체력 35% 이하에서 피해 +25%'),
    T('greedy_eye', '탐욕의 시선', 70, '죽은 자의 주머니는 깊다', '전투 방의 전리품 확률과 등급 상승'),
    T('keen_edge', '예리한 일격', 55, '칼끝은 틈을 기억한다', '치명타 확률 +8%', { critChance: 0.08 }),
    T('fatal_verdict', '치명적 심판', 60, '급소에는 변명이 없다', '치명타 배율 +0.35', { critMult: 0.35 }),
    T('chosen_arms', '선별된 무구', 50, '벼려진 쇠가 주인을 고른다', '시작 무기 하나를 희귀 등급으로 강화'),
    T('blood_drinker', '피의 흡수', 65, '쓰러진 자의 온기를 거둔다', '적 처치 시 체력 3 회복'),
    T('still_mind', '명경지수', 70, '고요한 물에는 칼도 비친다', '패링과 간파의 판정 시간 증가'),
    T('abyss_hunter', '심연 사냥꾼', 85, '큰 짐승일수록 깊이 찔러라', '보스·정예에게 피해 +15%, 스킬 재사용 15% 가속')
  ];
  const UTILS = [
    T('restock', '상인 재입고', 40, '돈 앞에서는 망자도 짐을 푼다', '상점마다 한 번, 골드로 물건 교체'),
    T('extra_chalice', '여분의 성배', 45, '한 모금이 하루를 더 벌어 준다', '시작 물약 횟수 +1'),
    T('travel_funds', '여비 지원', 35, '떠난 이들이 남긴 동전 몇 닢', '60골드를 지니고 출정'),
    T('dismantle', '무구 분해', 45, '쇠에 밴 피를 도로 거둔다', '바닥의 장비를 [F]로 분해해 피의 조각 획득')
  ];
  // Covenants are sworn in levels. `bonus` is the settlement bonus per level, `mod` the multiplier step per level, `lore` a line of flavour, `text` the effect at a level
  const Q = (id, name, max, bonus, o) => ({ id, name, max, bonus, mod: {}, stats: null, ...o }), LIMIT = [0, 10, 8, 6.5, 5, 4], /* after the limit: a share of max health every few seconds; seconds left at least after a retry */ LIMIT_RULE = { grace: 60, every: 3, drain: 0.04 }, CAP = ['', '고유', '전설 이상', '영웅 이상', '희귀 이상'];
  const COVENANTS = [
    Q('blood_frenzy', '피의 광기', 5, 0.08, { lore: '저들도 피 냄새를 맡았다', mod: { enemyDamage: 0.2 }, text: l => `적 공격력 +${l * 20}%` }),
    Q('iron_trial', '강철의 시련', 5, 0.08, { lore: '무른 적에게서는 배울 것이 없다', mod: { enemyHp: 0.2 }, text: l => `적과 보스의 체력, 체간 +${l * 20}%` }),
    Q('gathering_dead', '몰려드는 망자', 5, 0.06, { lore: '문을 열기도 전에 그들이 먼저 와 있다', mod: { enemyCount: 0.2 }, text: l => `방에 나오는 적의 수 +${l * 20}%. 늘어난 적은 골드와 조각을 주지 않음` }),
    Q('swift_curse', '신속의 저주', 5, 0.06, { lore: '죽음이 걸음을 재촉한다', mod: { enemySpeed: 0.08 }, text: l => `적의 이동과 탄 속도 +${l * 8}%` }),
    Q('dry_chalice', '메마른 성배', 5, 0.05, { lore: '잔은 비고 목은 탄다', mod: { heal: -0.15 }, text: l => `물약 회복량 -${l * 15}%` }),
    Q('last_sand', '꺼지는 모래', 5, 0.06, { lore: '모래는 누구도 기다리지 않는다', limit: LIMIT, text: l => `한 층에 ${LIMIT[l]}분. 넘기면 체력이 계속 감소` }),
    Q('rusted_oath', '녹슨 맹세', 4, 0.06, { lore: '이름난 칼은 모두 녹슬었다', cap: 1, text: l => `${CAP[l]} 등급 무기가 나오지 않음` }),
    Q('heavy_breath', '무거운 숨', 5, 0.05, { lore: '숨마다 납이 섞인다', mod: { staminaRegen: -0.1 }, text: l => `스태미나 회복 속도 -${l * 10}%` }),
    Q('dull_senses', '무뎌진 감각', 5, 0.05, { lore: '손끝이 한 박자 늦게 깨닫는다', mod: { window: -0.12 }, text: l => `패링, 간파, 막은 직후 받아치기 판정 -${l * 12}%` }),
    Q('greed_toll', '탐욕의 통행세', 5, 0.03, { lore: '지나려거든 금을 바쳐라', mod: { price: 0.3 }, text: l => `상점 가격 +${l * 30}%` }),
    Q('dim_lantern', '꺼져가는 등불', 2, 0.15, { lore: '남은 불씨를 제 손으로 끈다', stats: { maxLives: -1 }, text: l => `목숨 -${l}` })
  ];
  // Share of the raw shard value that is actually earned on each floor: quitting early pays little, going deep pays more
  const SHARD_RATE = { 1: 0.08, 2: 0.12, 3: 0.17, 4: 0.22 }, SALVAGE_RATE = { 1: 0.5, 2: 0.65, 3: 0.8, 4: 1 };
  // Rewards. min: lowest grade that can appear, lift: each grade above common is this much likelier than the one below it, on top of the floor's own odds
  const BOSS_LOOT = { signature: 0.25, min: 2, lift: 3 };
  // odds: share of each tier on floors 1 to 4
  const CHESTS = [
    { name: '낡은 궤짝', odds: [0.6, 0.5, 0.4, 0.3], min: 1, lift: 1, color: '#c9b28a', glow: '#b98a4a' },
    { name: '철제 보물함', odds: [0.3, 0.36, 0.39, 0.42], min: 1, lift: 1.6, color: '#a9c4dc', glow: '#8fb4d8' },
    { name: '왕가의 성궤', odds: [0.1, 0.14, 0.21, 0.28], min: 2, lift: 2, color: '#ffcf4a', glow: '#ffcf4a' }
  ];
  // cost: share of current health, item: chance of gear instead of the blessing, blessing: attack power for the floor
  const SHRINES = [
    { name: '메마른 성소', odds: [0.6, 0.5, 0.4, 0.3], cost: 0.25, item: 0.55, blessing: 0.2, min: 2, lift: 1, color: '#e08a7a' },
    { name: '굶주린 성소', odds: [0.3, 0.36, 0.39, 0.42], cost: 0.45, item: 0.75, blessing: 0.3, min: 2, lift: 2, color: '#ff5a4a' },
    { name: '울부짖는 성소', odds: [0.1, 0.14, 0.21, 0.28], cost: 0.7, item: 1, blessing: 0, min: 3, lift: 2, color: '#ff2f3f' }
  ];
  // foe, elite, boss, chest: gold given, as [base, per floor]. price: what each grade costs, times [base + per floor]
  const GOLD = { foe: [2, 1], elite: [12, 2], boss: [40, 15], chest: [14, 6], clutter: [2, 1], price: { Common: 30, Rare: 56, Epic: 100, Legendary: 165, Unique: 260 }, rise: [0.8, 0.2] };
  const EVENTS = { time_attack: { name: '모래시계의 시련', goal: '모래가 다하기 전에 모두 쓰러뜨려라', timer: 50 }, treasure: { name: '잊힌 보물고', goal: '' }, merchant: { name: '방랑 상인', goal: '' }, double_elite: { name: '쌍정예 결투', goal: '두 강자를 쓰러뜨려라' }, sacrifice_shrine: { name: '희생의 성소', goal: '' } };
  const ROOM_NAME = { hub: '등불이 남은 거처', start: '어둠의 어귀', combat: '망자의 방', elite: '이름난 망자의 방', sanctuary: '마지막 쉼터', boss: '심연의 문턱' };
  DN.World = { BOSS_LOOT, CHESTS, SHRINES, GOLD, ENEMIES, SQUADS, CROWD, elitesOn, ELITE_CLASH, eliteClash, ELITE_MODS, LAST_FLOOR, FLOOR_SCALE, FLINCH, BOSS_FLOOR, BOSSES, bossesOn, STATS, TRAITS, UTILS, COVENANTS, LIMIT_RULE, SHARD_RATE, SALVAGE_RATE, EVENTS, ROOM_NAME, BASE: { maxHp: 100, maxStamina: 100, attackPower: 10, defense: 5, moveSpeed: 190, critChance: 0.05, critMult: 1.6, maxLives: 2 } };
})(window.DungeonNight = window.DungeonNight || {});
