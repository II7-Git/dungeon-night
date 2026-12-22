// Proves that every boss attack can be survived untouched. For each pattern it searches for a run of plain moves and rolls,
// with starting gear and real stamina, that takes no damage from the first warning until everything the pattern left behind is gone.
// It also fails a pattern that cannot hit a player who just stands there.
//   node tests/dodge_check.js [boss id or pattern, comma separated]
const path = require('path'), launch = require('./browser'), url = 'file:///' + path.join(__dirname, '..', 'index.html').replace(/\\/g, '/'), only = process.argv[2] ? process.argv[2].split(',') : null;
const TRIES = 700, SEEDS = [11, 47];

const inPage = ({ boss, floor, phase, name, seeds, tries }) => {
  const D = DungeonNight, S = D.state, G = D.Game, A = D.AI, W = D.World, I = D.Core.Input, KEYS = ['', 'W', 'WD', 'D', 'SD', 'S', 'SA', 'A', 'WA'], SEG = 12, real = Math.random, out = [];
  const seeded = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const isUlt = !A.PATTERNS[name], pat = A.PATTERNS[name] || { range: 900 }; D.Render.draw = () => {}; D.UI.update = () => {};
  for (const seed of seeds) for (const far of [0, 1, 2]) /* close, far, driven into a corner */ {
    Math.random = seeded(seed); T.start(seed); G.equip(D.Items.make('wpn_dawn_sword'), 0); if (floor > 1) G.transitionToFloor(floor); const r = S.dungeon.rooms.find(q => q.type === 'boss'); r.bossId = boss; T.enter(r); r.traps = []; const b = S.activeBoss, p = S.player, solids = [...r.solids], gone = solids.map(s => s.gone), corner = far === 2, dist = far ? Math.min(330, pat.range * 0.8) : Math.max(110, (pat.min || 0) + 15); b.def = { ...b.def, hasPhase2: false }; b.hp = b.maxHp = 9e9;
    const attempt = plan => {
      Math.random = seeded(seed * 77 + far); r.solids = [...solids]; solids.forEach((s, i) => { s.gone = gone[i]; }); S.zones.length = 0; S.projs.clear(); S.pickups.length = 0; S.ult = null; S.hitstop = S.slow = 0;
      Object.assign(b, { x: r.w / 2, y: r.h * 0.42, act: null, phase, spawnT: 0, transT: 0, stunT: 0, staggerT: 0, poise: 0, cd: 99, ultT: 99, invul: false, dying: false, kx: 0, ky: 0, nudge: 0, wings: phase === 3 ? 1 : 0, last: null }); const a0 = seed % 2 ? 1.9 : 0.6;
      Object.assign(p, { x: b.x + Math.cos(a0) * dist, y: b.y + Math.sin(a0) * dist * 0.8, act: null, buffer: null, st: S.stats.maxStamina, stDelay: 0, hp: 1e6, iframe: 0, kx: 0, ky: 0, dead: false, slowT: 0, mvx: 0, mvy: 0 }); if (corner) { p.x = seed % 2 && seed > 20 ? r.w - 40 : 40; p.y = r.h - 24; const d = Math.max(150, (pat.min || 0) + 15); b.x = p.x + (p.x < 100 ? 1 : -1) * d * 0.8; b.y = p.y - d * 0.6; } b.facing = Math.atan2(p.y - b.y, p.x - b.x); I.clear(); A.begin(b, isUlt ? A.ULTIMATES[name](b) : pat.run(b));
      const mine = z => z.owner === 'e' || z.kind === 'echo'; let f = 0; for (; f < 900; f++) { b.cd = b.ultT = 99; const s = plan[Math.floor(f / SEG)] || [0, 0]; if (f % SEG === 0 && s[1]) T.press('Space'); T.keys(KEYS[s[0]]); G.update(1 / 60); if (p.hp < 1e6) return { hit: f }; if (!b.act && !S.zones.some(mine) && !S.projs.live.some(q => q.owner === 'e')) break; } return f < 900 ? { ok: f } : { hit: f };
    };
    const dice = seeded(seed * 13 + 5), any = () => [Math.floor(dice() * 9), dice() < 0.3 ? 1 : 0]; let best = [], at = -1, n = 0, done = false;
    for (; n < tries && !done; n++) { const plan = [...best]; if (n) { const last = Math.floor(at / SEG), from = Math.max(0, last - (dice() < 0.6 ? 4 : 9)); for (let i = from; i <= last; i++) if (dice() < 0.55 || i >= best.length) plan[i] = any(); plan.length = last + 1; } const q = attempt(plan); if (q.ok !== undefined) done = true; else if (q.hit >= at) { at = q.hit; best = plan; } }
    out.push({ seed, far, done, n, idle: n > 1, at: (at / 60).toFixed(1) });
  }
  Math.random = real; return out;
};

(async () => {
  const b = await launch(), t0 = Date.now(), open = async () => { const p = await b.newPage(); p.on('pageerror', e => { console.log('page error: ' + e.stack.slice(0, 300)); process.exitCode = 1; }); await p.goto(url); await p.evaluate(require('./bot')); return p; };
  const first = await open(), jobs = (await first.evaluate(() => DungeonNight.World.BOSSES.flatMap(d => [[1, d.phase1Patterns], [2, [...d.phase2Patterns, d.ultimatePattern]], [3, d.hasHiddenPhase ? [...d.hiddenPhasePatterns, d.ultimatePattern] : []]].flatMap(([phase, l]) => l.map(name => ({ boss: d.id, floor: d.floors[0], phase, name })))))).filter(j => !only || only.includes(j.boss) || only.includes(j.name)); await first.close();
  // An ultimate that asks for an action other than dodging is proven in verify_bundle.js instead
  const ACT = ['shroud_rite'], todo = jobs.filter(j => !ACT.includes(j.name)); let next = 0, bad = 0; const rows = [];
  await Promise.all(Array.from({ length: 5 }, async () => { let p = await open(); while (next < todo.length) { const j = todo[next++], r = await p.evaluate(inPage, { ...j, seeds: SEEDS, tries: TRIES }); rows.push([j, r]); } await p.close(); }));
  for (const [j, r] of rows.sort((x, y) => todo.indexOf(x[0]) - todo.indexOf(y[0]))) { const f = r.filter(q => !q.done); if (!r.some(q => q.idle)) { bad++; console.log(`FAIL ${j.boss} phase ${j.phase} ${j.name}: never hits a player who stands still`); } if (f.length) bad++; if (f.length || only) console.log(`${f.length ? 'FAIL' : 'ok  '} ${j.boss} phase ${j.phase} ${j.name}: ${r.map(q => `${['near', 'far', 'corner'][q.far]} ${q.done ? q.n + ' tries' : 'never past ' + q.at + 's'}`).join(', ')}`); }
  await b.close(); console.log(bad ? `DODGE FAIL (${bad} of ${todo.length} patterns)` : `DODGE PASS (${todo.length} patterns)`, `${((Date.now() - t0) / 1000).toFixed(0)}s`); if (bad) process.exitCode = 1;
})();
