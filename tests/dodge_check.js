// Proves that every boss and elite attack can be survived untouched. For each pattern it searches for a run of plain moves and rolls,
// with starting gear and real stamina, that takes no damage from the first warning until everything the pattern left behind is gone.
// It also fails a pattern that cannot hit a player who just stands there.
// Elites are tested attack by attack at their fastest (enraged and blessed) and with the scattering shots, and then in whole fights:
// alone and in every pair that data/world.js lets into a duel.
//   node tests/dodge_check.js [boss id, elite kind or pattern, comma separated] [--clash] [--long]
//   --clash: also fights the pairs that are kept apart, to see whether they still have to be
//   --long: 25 second fights from 16 starts each, for a new elite or a new pair
const path = require('path'), launch = require('./browser'), url = 'file:///' + path.join(__dirname, '..', 'index.html').replace(/\\/g, '/'), args = process.argv.slice(2), clash = args.includes('--clash'), names = args.find(a => !a.startsWith('--')), only = names ? names.split(',') : null;
const long = args.includes('--long'), TRIES = 700, SEEDS = [11, 47], FIGHT = long ? { seconds: 25, tries: 4000, seeds: [11, 47, 3, 8, 21, 60, 77, 90] } : { seconds: 9, tries: 2500, seeds: SEEDS };

// Shared by both kinds of test. attempt(plan) plays a list of [direction, roll] steps and says when it was hit, or that it got through
const tools = () => {
  const I = DungeonNight.Core.Input, KEYS = ['', 'W', 'WD', 'D', 'SD', 'S', 'SA', 'A', 'WA'], SEG = window.SEG = 12;
  const seeded = window.seeded = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  window.follow = (plan, f) => { const s = plan[Math.floor(f / SEG)] || [0, 0]; if (f % SEG === 0 && s[1]) T.press('Space'); T.keys(KEYS[s[0]]); };
  window.search = (attempt, seed, tries) => {
    const dice = seeded(seed * 13 + 5), any = () => [Math.floor(dice() * 9), dice() < 0.3 ? 1 : 0]; let best = [], at = -1, n = 0, done = false;
    for (; n < tries && !done; n++) { const plan = [...best]; if (n) { const last = Math.floor(at / SEG), from = Math.max(0, last - (dice() < 0.6 ? 4 : dice() < 0.8 ? 9 : 25)); for (let i = from; i <= last; i++) if (dice() < 0.55 || i >= best.length) plan[i] = any(); plan.length = last + 1; } const q = attempt(plan); if (q.ok !== undefined) done = true; else if (q.hit >= at) { at = q.hit; best = plan; } }
    return { done, n, idle: n > 1, at: (at / 60).toFixed(1) };
  };
  DungeonNight.Render.draw = () => {}; DungeonNight.UI.update = () => {};
};

const inPage = ({ boss, floor, phase, name, seeds, tries }) => {
  const D = DungeonNight, S = D.state, G = D.Game, A = D.AI, W = D.World, I = D.Core.Input, real = Math.random, out = [];
  const isUlt = !A.PATTERNS[name], pat = A.PATTERNS[name] || { range: 900 };
  for (const seed of seeds) for (const far of [0, 1, 2]) /* close, far, driven into a corner */ {
    Math.random = seeded(seed); T.start(seed); G.equip(D.Items.make('wpn_dawn_sword'), 0); if (floor > 1) G.transitionToFloor(floor); const r = S.dungeon.rooms.find(q => q.type === 'boss'); r.bossId = boss; T.enter(r); r.traps = []; const b = S.activeBoss, p = S.player, solids = [...r.solids], gone = solids.map(s => s.gone), corner = far === 2, dist = far ? Math.min(330, pat.range * 0.8) : Math.max(110, (pat.min || 0) + 15); b.def = { ...b.def, hasPhase2: false }; b.hp = b.maxHp = 9e9;
    const attempt = plan => {
      Math.random = seeded(seed * 77 + far); r.solids = [...solids]; solids.forEach((s, i) => { s.gone = gone[i]; }); S.zones.length = 0; S.projs.clear(); S.pickups.length = 0; S.ult = null; S.hitstop = S.slow = 0;
      Object.assign(b, { x: r.w / 2, y: r.h * 0.42, act: null, phase, spawnT: 0, transT: 0, stunT: 0, staggerT: 0, poise: 0, cd: 99, ultT: 99, invul: false, dying: false, kx: 0, ky: 0, nudge: 0, wings: phase === 3 ? 1 : 0, last: null }); const a0 = seed % 2 ? 1.9 : 0.6;
      Object.assign(p, { x: b.x + Math.cos(a0) * dist, y: b.y + Math.sin(a0) * dist * 0.8, act: null, buffer: null, st: S.stats.maxStamina, stDelay: 0, hp: 1e6, iframe: 0, kx: 0, ky: 0, dead: false, slowT: 0, mvx: 0, mvy: 0 }); if (corner) { p.x = seed % 2 && seed > 20 ? r.w - 40 : 40; p.y = r.h - 24; const d = Math.max(150, (pat.min || 0) + 15); b.x = p.x + (p.x < 100 ? 1 : -1) * d * 0.8; b.y = p.y - d * 0.6; } b.facing = Math.atan2(p.y - b.y, p.x - b.x); I.clear(); A.begin(b, isUlt ? A.ULTIMATES[name](b) : pat.run(b));
      const mine = z => z.owner === 'e' || z.kind === 'echo'; let f = 0; for (; f < 900; f++) { b.cd = b.ultT = 99; follow(plan, f); G.update(1 / 60); if (p.hp < 1e6) return { hit: f }; if (!b.act && !S.zones.some(mine) && !S.projs.live.some(q => q.owner === 'e')) break; } return f < 900 ? { ok: f } : { hit: f };
    };
    out.push({ seed, far, ...search(attempt, seed, tries) });
  }
  Math.random = real; return out;
};

// Elites in a room of their floor. name: one attack, begun by hand; without it they fight for `seconds` by their own rules
const elites = ({ list, floor, name, seconds, seeds, tries }) => {
  const D = DungeonNight, S = D.state, G = D.Game, A = D.AI, I = D.Core.Input, real = Math.random, out = [];
  for (const seed of seeds) for (const far of name ? [0, 1, 2] : [0, 2]) {
    Math.random = seeded(seed); T.start(seed); G.equip(D.Items.make('wpn_dawn_sword'), 0); if (floor > 1) G.transitionToFloor(floor); const r = S.dungeon.rooms.find(q => q.type === 'elite'); T.enter(r); r.traps = []; const p = S.player, solids = [...r.solids], gone = solids.map(s => s.gone), q = name ? A.ATTACKS[name] : { range: 260 }, dist = far ? Math.min(330, q.range * 0.8) : Math.max(100, (q.min || 0) + 15), a0 = seed % 2 ? 1.9 : 0.6;
    const attempt = plan => {
      Math.random = seeded(seed * 77 + far); r.solids = [...solids]; solids.forEach((s, i) => { s.gone = gone[i]; }); S.zones.length = 0; S.projs.clear(); S.pickups.length = 0; S.hitstop = S.slow = 0; I.clear();
      S.enemies = list.map(([kind, mod], i) => { const e = A.makeEnemy({ id: null, kind, x: r.w / 2 + (i ? 150 : 0), y: r.h * 0.42 + (i ? -30 : 0), mod }, r); Object.assign(e, { spawnT: 0, animT: 0, maxHp: 9e9, hp: 4e9, maxPoise: 9e9 }); if (name) { e.cd = 99; e.hymnT = 9; } return e; }); const e = S.enemies[0];
      Object.assign(p, { x: e.x + Math.cos(a0) * dist, y: e.y + Math.sin(a0) * dist * 0.8, act: null, buffer: null, pull: null, st: S.stats.maxStamina, stDelay: 0, hp: 1e6, iframe: 0, kx: 0, ky: 0, dead: false, slowT: 0, mvx: 0, mvy: 0 }); if (far === 2) { p.x = seed > 20 ? r.w - 40 : 40; p.y = r.h - 24; S.enemies.forEach((q, i) => { const d = Math.max(150, dist * 0.7) + i * 90; q.x = p.x + (p.x < 100 ? 1 : -1) * d * 0.8; q.y = p.y - d * 0.6; }); } for (const q of S.enemies) q.facing = Math.atan2(p.y - q.y, p.x - q.x);
      if (name) A.begin(e, q.run(e)); const end = name ? 900 : seconds * 60; let f = 0; for (; f < end; f++) { if (name) e.cd = 99; follow(plan, f); G.update(1 / 60); if (p.hp < 1e6) return { hit: f }; if (name && (!e.act || e.dead) && !S.zones.some(z => z.owner === 'e' && z.kind !== 'field') && !S.projs.live.some(q => q.owner === 'e')) return { ok: f }; } return name ? { hit: f } : { ok: f };
    };
    out.push({ seed, far, ...search(attempt, seed, tries) });
  }
  Math.random = real; return out;
};

(async () => {
  const b = await launch(), t0 = Date.now(), open = async () => { const p = await b.newPage(); p.on('pageerror', e => { console.log('page error: ' + e.stack.slice(0, 300)); process.exitCode = 1; }); await p.goto(url); await p.evaluate(require('./bot')); await p.evaluate(tools); return p; };
  const first = await open(), jobs = (await first.evaluate(() => DungeonNight.World.BOSSES.flatMap(d => [[1, d.phase1Patterns], [2, [...d.phase2Patterns, d.ultimatePattern]], [3, d.hasHiddenPhase ? [...d.hiddenPhasePatterns, d.ultimatePattern] : []]].flatMap(([phase, l]) => l.map(name => ({ boss: d.id, floor: d.floors[0], phase, name })))))).filter(j => !only || only.includes(j.boss) || only.includes(j.name));
  const duels = (await first.evaluate(clash => {
    const W = DungeonNight.World, E = W.ENEMIES, out = [], first = k => k === 'hound' ? first('houndmaster') : (E[k].floors || [1])[0];
    for (const e of Object.values(E)) { const big = ['elite', 'beast'].includes(e.role); for (const name of e.attacks) if (name !== 'war_hymn' && !DungeonNight.AI.ATTACKS[name].when) for (const mod of big ? ['berserk', 'split_barrage'] : [undefined]) out.push({ list: [[e.kind, mod]], floor: first(e.kind), name }); }
    for (let floor = 1; floor <= W.LAST_FLOOR; floor++) { const l = W.elitesOn(floor); l.forEach((a, i) => { out.push({ list: [[a, 'berserk']], floor }); for (const b of l.slice(i + 1)) if (clash || !W.eliteClash(a, b)) out.push({ list: [[a, 'berserk'], [b, 'split_barrage']], floor }); }); } return out;
  }, clash)).map(j => ({ ...j, boss: j.list.map(q => q.join(' ')).join(' + '), phase: 'floor ' + j.floor, elite: true, name: j.name || '', label: j.name || 'fight' })).filter(j => !only || only.includes(j.name) || j.list.some(q => only.includes(q[0]))); await first.close();
  // An ultimate that asks for an action other than dodging is proven in verify_bundle.js instead
  const ACT = ['shroud_rite'], todo = [...jobs.filter(j => !ACT.includes(j.name)), ...duels], title = j => j.elite ? `${j.phase} ${j.boss} ${j.label}` : `${j.boss} phase ${j.phase} ${j.name}`; let next = 0, bad = 0; const rows = [];
  await Promise.all(Array.from({ length: 5 }, async () => { let p = await open(); while (next < todo.length) { const j = todo[next++], r = await (j.elite ? p.evaluate(elites, { ...j, seconds: FIGHT.seconds, seeds: j.name ? SEEDS : FIGHT.seeds, tries: j.name ? TRIES : FIGHT.tries }) : p.evaluate(inPage, { ...j, seeds: SEEDS, tries: TRIES })); rows.push([j, r]); } await p.close(); }));
  for (const [j, r] of rows.sort((x, y) => todo.indexOf(x[0]) - todo.indexOf(y[0]))) { const f = r.filter(q => !q.done); if (!r.some(q => q.idle)) { bad++; console.log(`FAIL ${title(j)}: never hits a player who stands still`); } if (f.length) bad++; if (f.length || only) console.log(`${f.length ? 'FAIL' : 'ok  '} ${title(j)}: ${r.map(q => `${['near', 'far', 'corner'][q.far]} ${q.done ? q.n + ' tries' : 'never past ' + q.at + 's'}`).join(', ')}`); }
  await b.close(); console.log(bad ? `DODGE FAIL (${bad} of ${todo.length} patterns)` : `DODGE PASS (${todo.length} patterns)`, `${((Date.now() - t0) / 1000).toFixed(0)}s`); if (bad) process.exitCode = 1;
})();
