// Branching floor generator and room layouts.
(function (DN) {
  'use strict';
  const { makeSolid, findSafePlacement } = DN.Core, W = DN.World, DIR = { north: [0, -1, 'south'], south: [0, 1, 'north'], east: [1, 0, 'west'], west: [-1, 0, 'east'] };
  const pick = (r, a) => a[Math.floor(r() * a.length)], shuffle = (r, a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  function generate(floor, seed) {
    for (let tries = 0; ; tries++) {
      const r = DN.rng((seed + tries * 7919 + floor * 104729) >>> 0), rooms = [], grid = {}, key = (x, y) => x + ',' + y; let ok = true;
      const add = (x, y, type, o = {}) => { const id = `f${floor}_r${rooms.length}`, m = { id, floor, depth: 0, gridX: x, gridY: y, type, eventType: null, eventState: 'IDLE', eventTimer: 0, doors: { north: null, south: null, east: null, west: null }, cleared: false, visited: false, killedEnemyIds: [], seed: Math.floor(r() * 1e9), w: 1160, h: 560, ...o }; rooms.push(m); grid[key(x, y)] = m; return m; };
      const link = (a, b, d) => { a.doors[d] = b.id; b.doors[DIR[d][2]] = a.id; };
      const extend = (from, type, o, bias) => { const ds = shuffle(r, bias || ['east', 'east', 'north', 'south', 'west']); for (const d of ds) { const x = from.gridX + DIR[d][0], y = from.gridY + DIR[d][1]; if (grid[key(x, y)]) continue; const m = add(x, y, type, { ...o, depth: from.depth + 1 }); link(from, m, d); return m; } return null; };
      const start = add(0, 0, floor === 1 ? 'hub' : 'start'), combats = 3 + Math.floor(r() * 2), seq = Array(combats).fill('combat'); seq[1 + Math.floor(r() * (combats - 1))] = 'elite'; let cur = start; const mids = [];
      for (const t of [...seq, 'sanctuary', 'boss']) { cur = extend(cur, t, t === 'boss' ? { w: 1320, h: 720 } : {}, t === 'boss' ? ['north', 'east', 'south', 'west'] : null); if (!cur) { ok = false; break; } if (t === 'combat' || t === 'elite') mids.push(cur); }
      if (!ok) continue;
      const want = shuffle(r, Object.keys(W.EVENTS)); if (!want.slice(0, 2).includes('merchant') && r() < 0.6) { want.splice(want.indexOf('merchant'), 1); want.unshift('merchant'); }
      const n = Math.min(10 - rooms.length, 2 + (r() < 0.6 ? 1 : 0)); let spare = 10 - rooms.length - n, made = 0;
      for (const host of shuffle(r, [...mids, ...mids])) { if (made >= n) break; let h = host; if (spare > 0 && r() < 0.5) { const c = extend(h, 'combat', {}, ['north', 'south', 'west', 'east']); if (!c) continue; h = c; spare--; } const e = extend(h, 'event', { eventType: want[made] }, ['north', 'south', 'west', 'east']); if (e) { e.eventTimer = W.EVENTS[e.eventType].timer || 0; made++; } else if (h !== host) { ok = false; break; } }
      if (!ok || made < 2 || rooms.length < 8 || rooms.length > 10) continue;
      const boss = rooms.find(m => m.type === 'boss'), foes = DN.World.bossesOn(floor); boss.bossId = foes[Math.floor(DN.rng((seed ^ 0x2b71) >>> 0)() * foes.length)].id; // its own stream, so it does not change the layout
      return { floor, seed, rooms, byId: Object.fromEntries(rooms.map(m => [m.id, m])), startRoom: start };
    }
  }

  const BACK = ['marksman', 'acolyte', 'warder', 'lancer']; // stand behind the others
  // Deterministic contents; fixtures reserve space before anything else is placed
  function furnish(room, o = {}) {
    const r = DN.rng(room.seed), cx = room.w / 2, cy = room.h / 2, th = room.floor; room.solids = []; room.reserved = []; room.props = []; room.traps = []; room.spawns = []; room.fixtures = []; room.sigil = room.type === 'boss' || room.type === 'hub' || room.eventType === 'sacrifice_shrine'; room.furnished = true; room.broken = room.broken || {};
    const solid = (kind, x, y, w, h, ex) => { const s = makeSolid(kind, x, y, w, h, ex); room.solids.push(s); return s; };
    const fixture = (kind, x, y, w, h, gap, ex = {}) => { const p = findSafePlacement(room, x, y, gap, { half: w / 2, tag: kind }), f = { kind, x: p.x, y: p.y, w, h, ...ex }; if (w && !ex.flat) solid(kind, p.x, p.y, w, h, { fixture: f }); room.fixtures.push(f); return f; };
    const pillars = list => list.forEach(([x, y], i) => { const id = 'p' + i; if (room.broken[id]) { room.props.push({ kind: 'rubble', x, y }); return; } const p = findSafePlacement(room, x, y, 64, { half: 22, tag: 'pillar' }); solid('pillar', p.x, p.y, 44, 32, { id }); });
    const breakables = (n, spots) => { for (let i = 0; i < n; i++) { const [x, y] = spots ? spots[i % spots.length] : pick(r, [[90, 90], [room.w - 90, 90], [90, room.h - 60], [room.w - 90, room.h - 60], [90, cy - 130], [room.w - 90, cy + 130]]), p = findSafePlacement(room, x + (r() - 0.5) * 120, y + (r() - 0.5) * 60, 48, { half: 13, tag: 'breakable' }), k = pick(r, ['urn', 'urn', 'barrel', 'candles']), id = 'b' + i; if (!room.broken[id]) solid(k, p.x, p.y, 26, 22, { id, breakable: true }); } };
    const luck = DN.rng(room.seed ^ 0x5f3a), grade = list => { let q = luck(), i = 0; while (i < list.length - 1 && (q -= list[i].odds[room.floor - 1]) > 0) i++; return i; }; // its own stream, so room layouts do not depend on it
    const LAY = [[[0.27, 0.36], [0.73, 0.36], [0.27, 0.82], [0.73, 0.82]], [[0.3, 0.58], [0.7, 0.58], [0.5, 0.36]], [[0.22, 0.4], [0.4, 0.8], [0.6, 0.36], [0.78, 0.76]], [[0.35, 0.4], [0.65, 0.78]]].map(l => l.map(([x, y]) => [x * room.w, y * room.h]));
    const NAVE = [0.24, 0.5, 0.76].flatMap(x => [[x * room.w, 0.34 * room.h], [x * room.w, 0.8 * room.h]]); // two rows of columns, for the cathedral
    const fight = room.type === 'combat' || room.type === 'elite' || ['time_attack', 'double_elite'].includes(room.eventType);
    if (room.type === 'hub') { fixture('altar', cx - 330, cy - 40, 72, 34, 110); fixture('covenant', cx + 330, cy - 40, 54, 34, 110); ['wpn_dawn_sword', 'wpn_ember_pistol', 'wpn_worn_greatsword'].forEach((id, i) => fixture('rack', cx + (i - 1) * 124, cy - 10, 40, 24, 110, { weaponId: id })); fixture('brazier', cx - 470, 120, 28, 22, 110); fixture('brazier', cx + 470, 120, 28, 22, 110); breakables(5, [[80, room.h - 60], [room.w - 80, room.h - 60]]); }
    else if (room.type === 'start') { fixture('brazier', cx - 240, 130, 28, 22, 64); fixture('brazier', cx + 240, 130, 28, 22, 64); breakables(5); }
    else if (room.type === 'sanctuary') { fixture('bonfire', cx - 60, cy + 10, 44, 28, 96); fixture('statue', cx - 340, 130, 34, 26, 96); fixture('statue', cx + 340, 130, 34, 26, 96); if (r() < 0.55) { room.hasMerchant = true; stall(room, r, cx + 270, cy + 20, fixture); } breakables(3); }
    else if (room.eventType === 'merchant') { room.hasMerchant = true; fixture('brazier', cx - 380, 130, 28, 22, 96); fixture('brazier', cx + 380, 130, 28, 22, 96); stall(room, r, cx, cy - 70, fixture); breakables(4); }
    else if (room.eventType === 'treasure') { fixture('chest', cx - 90, cy, 44, 28, 96, { tier: grade(W.CHESTS) }); if (r() < 0.6) fixture('chest', cx + 90, cy, 44, 28, 96, { tier: grade(W.CHESTS) }); fixture('statue', cx - 300, 140, 34, 26, 96); fixture('statue', cx + 300, 140, 34, 26, 96); breakables(6); }
    else if (room.eventType === 'sacrifice_shrine') { fixture('shrine', cx, cy, 72, 34, 110, { tier: grade(W.SHRINES) }); fixture('brazier', cx - 220, 150, 28, 22, 96); fixture('brazier', cx + 220, 150, 28, 22, 96); breakables(4); }
    else if (room.type === 'boss') { pillars([[0.22, 0.32], [0.78, 0.32], [0.22, 0.8], [0.78, 0.8]].map(([x, y]) => [x * room.w, y * room.h])); fixture('brazier', 90, 90, 28, 22, 64); fixture('brazier', room.w - 90, 90, 28, 22, 64); }
    if (fight) {
      pillars(pick(r, th === 3 ? [...LAY, NAVE] : LAY)); breakables(4 + Math.floor(r() * 3));
      const kinds = th === 1 ? ['spikes', 'mire'] : th === 2 ? ['spikes', 'mire', 'powder'] : th === 3 ? ['spikes', 'holy', 'powder'] : ['spikes', 'ash', 'powder']; const nt = 2 + Math.floor(r() * 2);
      for (let i = 0; i < nt; i++) { const k = kinds[i % kinds.length], p = findSafePlacement(room, room.w * (0.2 + r() * 0.6), room.h * (0.35 + r() * 0.5), 72, { half: 34, tag: k }); if (k === 'powder') { if (!room.broken['x' + i]) solid('powder', p.x, p.y, 28, 22, { id: 'x' + i, explosive: true, breakable: true }); } else room.traps.push({ kind: k, x: p.x, y: p.y, r: k === 'spikes' ? 40 : 54, phase: r() * 3 }); }
      const mk = (kind, i, x, y, ex = {}) => { const p = findSafePlacement(room, x, y, 60, { half: 22, tag: 'spawn', reserve: true }); room.spawns.push({ id: `${room.id}_e${i}`, kind, x: p.x, y: p.y, ...ex }); };
      const mods = shuffle(r, Object.keys(W.ELITE_MODS)), squad = pick(r, W.SQUADS[th]), draw = DN.rng(room.seed ^ 0x3c91), here = W.elitesOn(th), first = pick(draw, here), rivals = here.filter(k => !W.eliteClash(first, k)), escort = W.ENEMIES[first].escort === undefined ? W.CROWD.escort[th] : W.ENEMIES[first].escort, late = room.type === 'combat' && room.depth >= W.CROWD.late ? [pick(draw, squad)] : []; // elites are drawn from their own stream too
      if (room.eventType === 'double_elite') { mk(first, 0, cx - 130, cy - 60, { mod: mods[0] }); mk(rivals.length ? pick(draw, rivals) : first, 1, cx + 130, cy - 60, { mod: mods[1] }); }
      else { const list = room.type === 'elite' ? [first, ...shuffle(draw, squad).slice(0, escort)] : [...squad, ...late]; list.forEach((k, i) => { const back = BACK.includes(k); mk(k, i, cx + (r() - 0.5) * (back ? 640 : 380), cy + (r() - 0.5) * 260, k === first && room.type === 'elite' ? { mod: mods[0] } : {}); }); }
      // Sworn crowds: more of the same squad. They pay nothing, the oath already does
      const more = Math.round(room.spawns.length * (DN.Game.mod('enemyCount') - 1)), base = room.spawns.length; for (let i = 0; i < more; i++) { const k = pick(draw, squad); mk(k, base + i, cx + (draw() - 0.5) * (BACK.includes(k) ? 700 : 520), cy + (draw() - 0.5) * 300, { extra: true }); }
    }
    return room;
  }
  function stall(room, r, x, y, fixture) { fixture('merchant', x, y - 40, 44, 30, 96); const n = 3 + Math.floor(r() * 2); room.stock = room.stock || null; room.stallSize = n; for (let i = 0; i < n; i++) fixture('stand', x + (i - (n - 1) / 2) * 84, y + 74, 0, 0, 72, { flat: true, index: i }); fixture('restock', x + 100, y - 40, 0, 0, 72, { flat: true }); }
  function bfs(d) { const seen = new Set([d.startRoom.id]), q = [d.startRoom]; while (q.length) { const m = q.shift(); for (const k in m.doors) if (m.doors[k] && !seen.has(m.doors[k])) { seen.add(m.doors[k]); q.push(d.byId[m.doors[k]]); } } return seen; }
  DN.Dungeon = { generate, furnish, bfs, DIR, pick, shuffle };
})(window.DungeonNight = window.DungeonNight || {});
