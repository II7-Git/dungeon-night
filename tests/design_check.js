// Compares the numbers in docs/design/GAME_DESIGN.md with the game. The document is the only place the targets are written.
//   node tests/design_check.js      needs no browser and no packages
const fs = require('fs'), path = require('path'), vm = require('vm'), root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
const doc = read('docs/design/GAME_DESIGN.md').replace(/\r\n/g, '\n'), fails = []; let checks = 0;
const near = (a, b) => Math.abs(a - b) < 1e-6, num = s => parseFloat(String(s).replace(/,/g, ''));
const same = (what, got, want) => { checks++; if (!(typeof want === 'number' ? near(got, want) : got === want)) fails.push(`${what}: game ${got}, design ${want}`); };
const within = (what, got, [lo, hi]) => { checks++; if (!(got >= lo - 1e-6 && got <= hi + 1e-6)) fails.push(`${what}: game ${+got.toFixed(3)}, design ${lo}~${hi}`); };
const range = s => { const m = String(s).match(/([\d.,]+)(?:~([\d.,]+))?/); return m ? [num(m[1]), num(m[2] || m[1])] : [NaN, NaN]; };
// A sentence or row the check relies on must stay in the document, otherwise the check would silently stop working
const find = (what, re) => { const m = doc.match(re); if (!m) { checks++; fails.push(`${what}: not found in GAME_DESIGN.md`); } return m; };
const row = (what, re) => { const l = doc.split('\n').find(q => q.startsWith('|') && re.test(q)); if (!l) { checks++; fails.push(`${what}: no table row in GAME_DESIGN.md`); return null; } return l.split('|').slice(1, -1).map(q => q.trim()); };

// ---------- the real game modules with drawing and sound stubbed out ----------
const quiet = new Proxy({}, { get: () => () => ({}) }), store = {}, window = { DungeonNight: {}, localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } } };
const ctx = vm.createContext({ window, console }), DN = window.DungeonNight, load = f => vm.runInContext(read(f), ctx, { filename: f });
['data/art_palettes.js', 'engine/pixel.js', 'data/items.js', 'data/world.js', 'engine/core.js', 'engine/settings.js'].forEach(load); DN.Art = quiet; DN.Audio = quiet; ['game/dungeon.js', 'game/state.js', 'game/combat.js', 'game/ai.js', 'game/elite_ai.js', 'game/boss_ai.js'].forEach(load);
const W = DN.World, I = DN.Items, G = DN.Game, S = DN.state;

// ---------- floors, enemies, bosses ----------
const FLOORS = Array.from({ length: W.LAST_FLOOR }, (_, i) => i + 1);
for (const f of FLOORS) { const r = row('floor ' + f, new RegExp(`^\\| ${f} \\| ${DN.THEME[f].name} \\|`)); if (r) { within(`floor ${f} enemy health scale`, W.FLOOR_SCALE[f].hp, range(r[2])); within(`floor ${f} enemy damage scale`, W.FLOOR_SCALE[f].dmg, range(r[3])); } }
for (const f of FLOORS) { const n = W.BOSS_FLOOR[f], r = row(`floor ${f} boss`, new RegExp(`^\\| ${f}층 보스 \\|`)); if (!r) continue; const [hp, bars] = r[1].split('×'); same(`floor ${f} boss health`, n.maxHp, num(hp)); same(`floor ${f} boss damage`, n.damage, num(r[2])); for (const b of W.bossesOn(f)) same(`${b.name} health bars`, b.hasHiddenPhase ? 1 + b.hiddenPhaseHpRefill : 1, num(bars || 1)); }
{ const m = find('flinch', /최대 체력의 ([\d.]+)%보다 큰 피해를 받으면/); if (m) same('flinch share', W.FLINCH * 100, num(m[1])); }
// Letters the window font lacks fall back to another face in the middle of a word. Rebuild with tools/ui_font.py
{ const has = new Set(read('src/ui_font.txt')), src = ['data', 'engine', 'game'].flatMap(d => fs.readdirSync(path.join(__dirname, '..', d)).filter(f => f.endsWith('.js')).map(f => read(`${d}/${f}`))).join(''); same('letters missing from the window font', [...new Set(src)].filter(c => c >= '가' && c <= '힣' && !has.has(c)).join(''), ''); }
// Every boss in the game is listed as ready, and every boss listed as ready is in the game
for (const b of W.BOSSES) { const r = row(b.name, new RegExp(`^\\| ${b.name} \\|`)); if (r) { same(`${b.name} state`, r[2], '있음'); same(`${b.name} floor`, b.floors[0], num(r[1])); } }
same('bosses marked as ready', W.BOSSES.length, (doc.match(/^\| [^|]+ \| \d \| 있음 \|/gm) || []).length);
{ const m = find('second phase', /체력 (\d+)%의 2페이즈/); if (m) for (const b of W.BOSSES) { same(`${b.name} second phase`, b.hasPhase2, true); same(`${b.name} second phase threshold`, b.phase2Threshold, m[1] / 100); } }
{ const e = Object.values(W.ENEMIES), n = e.filter(q => !['elite', 'beast'].includes(q.role)), m = find('elite health', /일반 적의 ([\d.~]+)배 체력/), s = find('shield', /정면 피해 (\d+)% 감소/); if (m) for (const l of e.filter(q => q.role === 'elite')) within(`${l.kind} health against the average enemy`, l.maxHp / (n.reduce((a, q) => a + q.maxHp, 0) / n.length), range(m[1])); if (s) same('shieldbearer reduction', W.ENEMIES.shieldbearer.shield, s[1] / 100); }
for (const f of FLOORS) { const r = row(`floor ${f} crowd`, new RegExp(`^\\| ${f}층 적 \\|`)); if (r) { for (const s of W.SQUADS[f]) same(`floor ${f} squad size`, s.length, num(r[1])); same(`floor ${f} escort`, W.CROWD.escort[f], num(r[2])); same(`floor ${f} melee at once`, W.CROWD.melee[f], num(r[3])); same(`floor ${f} ranged at once`, W.CROWD.ranged[f], num(r[4])); } }
{ const m = find('late rooms', /문 (\d+)개 이상 떨어진 전투 방/), t = find('time trial', /\| (\d+)초 안에 적을/); if (m) same('late rooms', W.CROWD.late, num(m[1])); if (t) same('time trial', W.EVENTS.time_attack.timer, num(t[1])); }
// The elites of each floor are the ones the document lists
{ const list = [...doc.matchAll(/^\| ([^|]+) \| ([\d~]+) \| 정예 \|/gm)].map(m => [m[1].trim(), range(m[2])]); same('elites listed', list.length, Object.values(W.ENEMIES).filter(q => q.role === 'elite').length); for (const f of FLOORS) same(`elites on floor ${f}`, W.elitesOn(f).length, list.filter(([, [a, b]]) => f >= a && f <= b).length); }

// ---------- items ----------
for (const [what, re, list] of [['weapons', /^\| 무기 \| 2칸/, I.WEAPONS], ['armor', /^\| 방어구 /, I.ARMORS], ['accessories', /^\| 장신구 \| 1칸/, I.ACCESSORIES], ['potions', /^\| 물약 \| 1칸/, I.POTIONS]]) { const r = row(what, re); if (r) { within(`${what} minimum`, list.length, [num(r[2]), Infinity]); same(`${what} count`, list.length, num(r[3])); } }
{ const hit = c => { const l = I.WEAPONS.filter(w => w.category === c); return l.reduce((a, w) => a + w.poiseDamage * w.comboSteps.reduce((q, s) => q + s.poiseMult, 0) / w.comboSteps.length, 0) / l.length; }, m = find('melee poise', /원거리의 ([\d.~]+)배인 체간 피해/); if (m) within('melee poise damage against ranged', hit('melee') / hit('ranged'), range(m[1])); }
// Every skill waits as long as its archetype asks for
{ const TYPE = { switch: '원소 전환', dash: '돌진', wave: '검기', spin: '회전', slam: '내려찍기', barrage: '탄막', zone: '장판', pull: '끌어당김', snipe: '저격', orbit: '공전', buff: '강화' }, rows = Object.fromEntries(Object.entries(TYPE).map(([k, ko]) => [k, row(`${ko} cooldown`, new RegExp(`^\\| ${ko} \\| [\\d~]+ \\|`))])); for (const w of I.WEAPONS) { const r = rows[w.skill.archetype]; if (r) within(`${w.name} skill cooldown`, w.skillCooldown, range(r[1])); else { checks++; fails.push(`${w.name}: no cooldown range for ${w.skill.archetype}`); } } }

// ---------- rewards ----------
{ const GRADE = { 희귀: 1, 영웅: 2, 전설: 3, 고유: 4 }, m = find('boss weapon', /(\d+)% 확률로 전용 무기, 나머지는 (..) 이상/), l = find('boss odds', /기본 확률보다 ([\d.]+)배씩/); if (m) { same('boss weapon chance', W.BOSS_LOOT.signature, m[1] / 100); same('boss lowest grade', W.BOSS_LOOT.min, GRADE[m[2]]); } if (l) same('boss lift', W.BOSS_LOOT.lift, num(l[1]));
  for (const t of [...W.CHESTS, ...W.SHRINES]) { const r = row(t.name, new RegExp(`^\\| ${t.name} \\|`)); if (!r) continue; same(`${t.name} odds`, t.odds.map(q => Math.round(q * 100)).join('·') + '%', r[1]); same(`${t.name} lowest grade`, t.min, GRADE[r[2]]); same(`${t.name} lift`, t.lift, num(r[3])); if (t.cost) { same(`${t.name} cost`, t.cost, num(r[4]) / 100); same(`${t.name} gear chance`, t.item, num(r[5]) / 100); same(`${t.name} blessing`, t.blessing, (num(r[6]) || 0) / 100); } }
  for (const list of [W.CHESTS, W.SHRINES]) for (const f of FLOORS.map(q => q - 1)) within('tier odds add up', list.reduce((a, t) => a + t.odds[f], 0), [1, 1]); }

// ---------- altar and covenants ----------
{ const m = find('stat upgrades', /기본 강화 (\d+)종 \((\d+~\d+)단계/); if (m) { same('stat upgrades', W.STATS.length, num(m[1])); for (const s of W.STATS) within(`${s.name} levels`, s.max, range(m[2])); } }
for (const [what, re, list] of [['traits', /영구 특성 (\d+)종/, W.TRAITS], ['utilities', /던전 편의 (\d+)종/, W.UTILS]]) { const m = find(what, re); if (m) same(what, list.length, num(m[1])); for (const t of list) { checks++; if (!doc.includes(t.name)) fails.push(`${t.name}: not in GAME_DESIGN.md`); } }
for (const c of W.COVENANTS) {
  const r = row(c.name, new RegExp(`^\\| ${c.name} \\| \\d+ \\|`)); if (!r) continue; same(`${c.name} levels`, c.max, num(r[1])); const step = r[2].match(/([+-])([\d.]+)(%?)씩/), mods = Object.values(c.mod);
  if (step && step[3]) same(`${c.name} step`, mods.length === 1 ? mods[0] : NaN, (step[1] === '-' ? -1 : 1) * step[2] / 100); else if (step) same(`${c.name} step`, (c.stats || {}).maxLives, (step[1] === '-' ? -1 : 1) * step[2]);
  else if (c.limit) same(`${c.name} minutes`, c.limit.slice(1).join('·'), (r[2].match(/[\d.]+(?:·[\d.]+)+/) || ['?'])[0]); else same(`${c.name} grade step`, c.cap, /한 단계씩/.test(r[2]) ? 1 : NaN);
}
{ const names = [...doc.slice(doc.indexOf("### 피의 서약")).matchAll(/^\| ([^|]+) \| \d+ \| /gm)].map(m => m[1].trim()), known = W.COVENANTS.map(c => c.name); for (const n of names) if (!/^\d+$/.test(n)) { checks++; if (!known.includes(n)) fails.push(`${n}: in the design but not in the game`); } }

// ---------- lives and retry ----------
G.loadMeta(); G.newHub(1); { const m = find('lives', /목숨\(기본 (\d+)\)/), h = find('retry health', /최대 체력의 (\d+)%보다 낮으면/); if (m) same('starting lives', S.run.remainingLives, num(m[1])); if (h) { S.player.hp = 1; G.setCheckpoint(S.currentRoom); same('retry health', S.run.checkpoint.hp / S.stats.maxHp, h[1] / 100); } }

// ---------- blood shards: clear every room of many runs through the real reward code ----------
// Gold picked up on the way and the price of everything the shops had on sale
const purse = { got: 0, sale: 0 }, collect = () => { for (const k of S.pickups) if (k.type === 'gold') purse.got += k.v; S.pickups.length = 0; };
function clearRun(seed) {
  G.newHub(seed); G.equip(I.make('wpn_dawn_sword'), 0); G.depart();
  for (const f of FLOORS) {
    if (f > 1) G.transitionToFloor(f);
    const bossLast = [...S.dungeon.rooms].sort((x, y) => (x.type === 'boss') - (y.type === 'boss'));
    for (const r of bossLast) {
      G.enterRoom(r, null); for (const q of r.stock || []) purse.sale += q.price; for (const q of [...r.solids]) if (q.breakable && !q.explosive) G.breakSolid(q); for (const q of r.fixtures) if (q.kind === 'chest') purse.got += G.goldFor('chest', f);
      if (r.type === 'boss') { G.finishBoss(S.activeBoss); S.state = 'PLAYING'; collect(); continue; }
      for (const e of [...S.enemies]) { S.enemies = S.enemies.filter(q => q !== e); G.onKill(e); }
      G.checkClear(); collect();
    }
  }
  return S.run.pendingBloodShards;
}
function costOfEverything() {
  let cost = 0; for (const q of W.STATS) for (let k = 0; k < q.max; k++) { S.meta.stats[q.id] = k; cost += G.costOf('stat', q.id); }
  for (const q of W.TRAITS) cost += G.costOf('trait', q.id);
  for (const q of W.UTILS) cost += G.costOf('util', q.id);
  return cost;
}
{
  const N = 150; let sum = 0; for (let s = 1; s <= N; s++) sum += clearRun(s * 31);
  const cost = costOfEverything(); for (const c of W.COVENANTS) S.run.covenants[c.id] = c.max;
  const plain = sum / N / cost * 100, full = plain * G.settleRate(), m = find('shards per clear', /전체 강화 비용의 (\d+~\d+)%, 모든 서약 최대는 (\d+~\d+)%/);
  if (m) { within('shards per clear, % of all upgrades', plain, range(m[1])); within('shards per clear with every covenant at maximum, %', full, range(m[2])); }
  { const g = find('gold', /상점 물건 전부의 (\d+~\d+)%/), share = purse.got / purse.sale * 100; if (g) within('gold against everything on sale, %', share, range(g[1])); console.log(`gold per clear buys ${share.toFixed(0)}% of everything on sale`); }
  console.log(`shards per clear: ${plain.toFixed(1)}% of ${cost}, ${full.toFixed(1)}% with every covenant`);
}

fails.forEach(f => console.log('FAIL ' + f)); console.log(fails.length ? `DESIGN FAIL (${fails.length} of ${checks})` : `DESIGN PASS (${checks} checks)`); process.exit(fails.length ? 1 : 0);
