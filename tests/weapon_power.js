// Measures every weapon against training dummies with the real combat code and checks it against the range of its grade.
// Score: damage per second on one dummy (70%) and per dummy on a group of three (30%), basic attacks plus the skill on cooldown.
// Ranged weapons count 1.5 times, because they are fired from safety. Lifesteal, bullet clearing and poise are not in the score.
// The ranges come from the grade table in docs/design/GAME_DESIGN.md.   node tests/weapon_power.js
const fs = require('fs'), path = require('path'), launch = require('./browser'), url = 'file:///' + path.join(__dirname, '..', 'index.html').replace(/\\/g, '/');
const doc = fs.readFileSync(path.join(__dirname, '..', 'docs', 'design', 'GAME_DESIGN.md'), 'utf8'), range = ko => { const m = doc.match(new RegExp(`^\\| ${ko} \\| (?:(\\d+)~(\\d+)|(\\d+) (미만|이상)) \\|`, 'm')); if (!m) throw new Error('no score range for ' + ko); return m[1] ? [+m[1], +m[2]] : m[4] === '미만' ? [0, +m[3]] : [+m[3], 1e9]; };
const RANGE = { Common: range('일반'), Rare: range('희귀'), Epic: range('영웅'), Legendary: range('전설'), Unique: range('고유') }, BOSS = range('보스 전용 고유'), SEC = 30, SEEDS = [3, 21], PAGES = 4;

const measure = ({ ids, SEC, SEEDS }) => {
  const D = DungeonNight, S = D.state, G = D.Game, C = D.Combat, T = window.T, HP = 1e12, AT = [[0, 0], [34, -44], [34, 44]]; D.Render.draw = () => {}; D.UI.update = () => {};
  const seeded = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const dps = (id, n) => {
    let sum = 0; for (const seed of SEEDS) {
      Math.random = seeded(seed); T.start(seed); G.equip(D.Items.make(id), 0); const r = S.dungeon.rooms.find(q => q.type === 'boss'); T.enter(r); r.traps = []; r.solids = []; const b = S.activeBoss, w = C.weapon(), p = S.player, L = [b], dist = w.proj ? 200 : Math.min(70, w.range * 0.75);
      for (let i = 1; i < n; i++) { const e = Object.assign(Object.create(Object.getPrototypeOf(b)), b); S.enemies.push(e); L.push(e); }
      const pin = () => L.forEach((e, i) => Object.assign(e, { x: 600 + AT[i][0], y: 360 + AT[i][1], act: null, cd: 99, ultT: 99, stunT: 9, staggerT: 0, maxPoise: 1e15, transT: 0, spawnT: 0, invul: false, defense: 0, kx: 0, ky: 0 })); for (const e of L) e.hp = e.maxHp = HP;
      for (let f = 0; f < SEC * 60; f++) { pin(); p.x = 600 - dist; p.y = 364; p.hp = S.stats.maxHp; p.iframe = 1; T.aim(600, 334); D.Core.Input.mouse.lp = false; if (!(w.cdT > 0) && (!p.act || p.act.type !== 'skill')) T.press('KeyQ'); else if (f % 2 === 0) T.click(); G.update(1 / 60); }
      sum += L.reduce((a, e) => a + HP - e.hp, 0) / SEC / n;
    } return sum / SEEDS.length;
  };
  return ids.map(id => { const w = D.Items.byId[id], one = dps(id, 1), three = dps(id, 3); return { name: w.name, grade: w.rarity, starter: !!w.starter, boss: !!w.bossOnly, one, three, score: (one * 0.7 + three * 0.3) * (w.category === 'ranged' ? 1.5 : 1) }; });
};

(async () => {
  const b = await launch(), open = async () => { const p = await b.newPage(); await p.goto(url); await p.evaluate(require('./bot')); return p; }, first = await open(), ids = await first.evaluate(() => DungeonNight.Items.WEAPONS.map(w => w.id)), rows = [];
  await Promise.all(Array.from({ length: PAGES }, async (_, i) => { const p = i ? await open() : first; rows.push(...await p.evaluate(measure, { ids: ids.filter((_, k) => k % PAGES === i), SEC, SEEDS })); })); await b.close();
  let bad = 0; for (const r of rows.sort((a, c) => c.score - a.score)) { const [lo, hi] = r.boss ? BOSS : RANGE[r.grade], ok = r.starter || (r.score >= lo && r.score < hi); if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${r.score.toFixed(0).padStart(4)}  ${r.grade.padEnd(9)} ${r.name}  one ${r.one.toFixed(0)}, each of three ${r.three.toFixed(0)}${r.starter ? ', starter' : ''}`); }
  console.log(bad ? `WEAPON POWER FAIL (${bad})` : `WEAPON POWER PASS (${rows.length} weapons)`); process.exit(bad ? 1 : 0);
})();
