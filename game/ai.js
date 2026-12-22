// Enemy and boss behaviour: role steering, telegraphed step sequences, phases and the boss life cycle.
(function (DN) {
  'use strict';
  const { moveAndSlide, findSafePlacement, clampRoom } = DN.Core, S = DN.state, G = DN.Game, C = DN.Combat, W = DN.World, A = DN.AI = {}, PI = Math.PI, sin = Math.sin, cos = Math.cos, sfx = id => DN.Audio.play(id), rnd = (a, b) => a + Math.random() * (b - a);
  const toP = e => Math.atan2(S.player.y - 8 - (e.y - 8), S.player.x - e.x), distP = e => Math.hypot(S.player.x - e.x, S.player.y - e.y);

  A.makeEnemy = (s, room) => { const d = W.ENEMIES[s.kind], f = W.FLOOR_SCALE[room.floor], hp = Math.round(d.maxHp * f.hp * G.mod('enemyHp')), el = s.kind === 'elite'; return { id: s.id, kind: s.kind, variant: 'f' + room.floor, name: d.name[room.floor - 1], role: d.role, x: s.x, y: s.y, w: d.hitbox.width, h: d.hitbox.height, tall: el ? 92 : 62, hp, maxHp: hp, poise: 0, maxPoise: Math.round(d.maxPoise * (1 + (room.floor - 1) * 0.35) * G.mod('enemyHp')), poiseHold: 0, defense: d.defense * (1 + (room.floor - 1) * 0.4), damage: d.damage * f.dmg, speed: d.moveSpeed, attacks: d.attacks, shield: d.shield || 0, elite: el, mod: s.mod || null, facing: PI / 2, act: null, cd: rnd(0.7, 1.9), stunT: 0, staggerT: 0, guardT: 0, slowT: 0, hymnT: 0, spawnT: 0.6, flash: 0, kx: 0, ky: 0, animT: Math.random() * 3, anim: 'idle', at: 0, strafe: Math.random() < 0.5 ? 1 : -1, lastHit: 9, nudge: 0 }; };
  A.makeBoss = (floor, room) => { const d = W.BOSSES[floor], hp = Math.round(d.maxHp * G.mod('enemyHp')), q = findSafePlacement(room, room.w / 2, room.h * 0.4, 60, { half: 34, reserve: false }); room.env = null; return { id: room.id + '_boss', def: d, bossId: d.id, boss: true, kind: d.kind, name: d.name, title: d.title, x: q.x, y: q.y, w: 64, h: 64, tall: 150, hp, maxHp: hp, poise: 0, maxPoise: Math.round(d.maxPoise * G.mod('enemyHp')), poiseHold: 0, defense: d.defense, damage: d.damage, speed: d.moveSpeed, phase: 1, facing: PI / 2, act: null, cd: 1.6, ultT: d.ultimateCooldown * 0.55, last: null, stunT: 0, staggerT: 0, guardT: 0, slowT: 0, hymnT: 0, spawnT: 1.2, transT: 0, flash: 0, kx: 0, ky: 0, animT: 0, anim: 'idle', at: 0, wings: 0, lastHit: 9, nudge: 0, invul: false, dying: false, dieT: 0, strafe: 1 }; };

  // ---------- step helpers ----------
  const step = (anim, wind, rec, shape, o = {}) => ({ anim, wind, rec, shape, dmg: 1, parry: true, track: true, ...o });
  const cone = (e, r, arc, off = 0) => () => ({ k: 'cone', x: e.x, y: e.y - 8, a: e.facing + off, r, arc }), line = (e, len, w, off = 0) => () => ({ k: 'line', x: e.x, y: e.y - 8, a: e.facing + off, len, w }), circ = (e, r, fwd = 0) => () => ({ k: 'circle', x: e.x + cos(e.facing) * fwd, y: e.y - 8 + sin(e.facing) * fwd, r });
  const bullet = (e, a, speed, o = {}) => { const v = speed * G.mod('enemySpeed'); return C.shoot({ x: e.x + cos(a) * (e.w * 0.6), y: e.y - (e.boss ? 50 : 26) + sin(a) * 14, vx: cos(a) * v, vy: sin(a) * v, owner: 'e', src: e, r: 7, life: 3, kind: 'orb', color: glow(e), dmg: e.damage * 0.8, ...o }); };
  const glow = e => e.boss ? (e.phase === 3 ? '#ff5a36' : e.phase === 2 && e.def.floor === 3 ? '#c07dff' : ['#5ce6d6', '#ff5a5a', '#c07dff'][e.def.floor - 1]) : { f1: '#5ce6d6', f2: '#ff6b5a', f3: '#c07dff' }[e.variant]; A.glow = glow;
  const mark = (e, x, y, r, warn, dmg, o = {}) => S.zones.push({ kind: 'mark', owner: 'e', x, y, r, t: 0, warn, life: 0, color: o.color || glow(e), fn: () => { S.zones.push({ kind: 'blast', x, y, r, t: 0, life: 0.32, color: o.color || glow(e), owner: 'fx' }); sfx('boom'); if (Math.hypot(S.player.x - x, S.player.y - 8 - y) < r) C.hurtPlayer(dmg, { x, y, parry: false }); if (o.linger) C.lingering(x, y, r * 0.7, o.linger, dmg * 0.3, { color: o.color || glow(e), modifiers: [] }, 'e'); if (e.boss) breakPillars(x, y, r); } });
  const ring = (e, o = {}) => S.zones.push({ kind: 'ring', ring: true, owner: 'e', x: e.x, y: e.y - 8, r: 24, band: 30, grow: 300 * G.mod('enemySpeed'), t: 0, life: 2.7, color: glow(e), dmg: e.damage * 0.9, ...o });
  function breakPillars(x, y, r) { for (const s of S.currentRoom.solids) if (!s.gone && (s.kind === 'pillar' || s.breakable) && Math.hypot(s.x - x, s.y - 10 - y) < r + 10) G.breakSolid(s); }
  const inRoom = (x, y) => ({ x: Math.max(50, Math.min(S.currentRoom.w - 50, x)), y: Math.max(50, Math.min(S.currentRoom.h - 30, y)) });

  // ---------- regular attacks ----------
  A.ATTACKS = {
    spear_thrust: { range: 108, run: e => [step('thrust', 0.72, 0.5, line(e, 118, 34))] },
    shield_bash: { range: 74, run: e => [step('guard', 0.5, 0.5, cone(e, 78, 1.7), { dmg: 0.8, lunge: 60, open: true })] },
    aimed_bolt: { range: 460, min: 0, run: e => [step('idle', 0.85, 0.12, line(e, 520, 10), { fire: () => { bullet(e, e.facing, 470, { kind: 'arrow', r: 6 }); sfx('arrow'); } }), step('shoot', 0.02, 0.45, null, { fire: () => {} })] },
    triple_bolt: { range: 420, run: e => [step('idle', 0.95, 0.12, cone(e, 260, 0.66), { fire: () => { for (const o of [-0.26, 0, 0.26]) bullet(e, e.facing + o, 360, { kind: 'arrow', r: 6 }); sfx('arrow'); } }), step('shoot', 0.02, 0.5, null, { fire: () => {} })] },
    hex_circle: { range: 420, run: e => [step('cast', 0.55, 0.6, null, { fire: () => { const q = inRoom(S.player.x + S.player.mvx * 40, S.player.y - 8 + S.player.mvy * 40); mark(e, q.x, q.y, 58, 0.85, e.damage, { linger: 2.4 }); sfx('magic'); } })] },
    war_hymn: { range: 900, run: e => [step('cast', 0.95, 0.5, null, { fire: () => { sfx('heal'); for (const a of S.enemies) if (!a.boss && Math.hypot(a.x - e.x, a.y - e.y) < 330) { a.hymnT = 6; a.hp = Math.min(a.maxHp, a.hp + a.maxHp * 0.12); G.spark(a.x, a.y - 20, 10, [glow(e), '#fff'], 80, 120); } } })] },
    leap_slash: { range: 190, min: 70, run: e => [step('overhead_slam', 0.62, 0.55, circ(e, 58, 110), { leap: 118, dmg: 1.15 })] },
    cleaver_rush: { range: 82, run: e => [step('slash_right', 0.46, 0.18, cone(e, 84, 1.9), { lunge: 40, dmg: 0.8 }), step('slash_left', 0.3, 0.5, cone(e, 84, 1.9), { lunge: 40, dmg: 0.8 })] },
    great_sweep: { range: 128, run: e => [step('slash_right', 0.82, 0.26, cone(e, 136, 2.5), { lunge: 30 }), step('slash_left', 0.5, 0.6, cone(e, 136, 2.5), { lunge: 30 })] },
    earth_splitter: { range: 230, run: e => [step('overhead_slam', 0.98, 0.8, line(e, 250, 62), { dmg: 1.35, heavy: true, fire2: () => { S.shake = 7; sfx('boom'); } })] },
    shadow_charge: { range: 420, min: 150, run: e => [step('thrust', 0.8, 0.6, line(e, 340, 56), { charge: { dist: 320, speed: 760 }, dmg: 1.2 })] }
  };

  // ---------- boss patterns ----------
  const strike3 = (b, wind) => step('overhead_slam', wind, 0.6, circ(b, 104, 96), { dmg: 1.3, heavy: true, fire2: () => { S.shake = 9; sfx('boom'); } });
  A.PATTERNS = {
    bell_sweep: { range: 190, run: b => [step('slash_right', 0.95, 0.55, cone(b, 188, 2.4), { lunge: 40, heavy: true })] },
    tomb_slam: { range: 230, run: b => [step('overhead_slam', 1.15, 0.85, circ(b, 104, 104), { dmg: 1.3, heavy: true, fire2: () => { S.shake = 10; sfx('boom'); const a = b.facing; for (let i = 1; i < 4; i++) { const q = inRoom(b.x + cos(a) * (104 + i * 92), b.y - 8 + sin(a) * (104 + i * 92)); mark(b, q.x, q.y, 46, 0.25 + i * 0.2, b.damage * 0.8); } } })] },
    ghost_toll: { range: 900, run: b => [step('cast', 0.95, 0.7, null, { fire: () => { sfx('ult'); const n = b.phase > 1 ? 16 : 12, o = Math.random(); for (let i = 0; i < n; i++) bullet(b, (i + o) / n * 2 * PI, 210, { r: 9, life: 4 }); } })] },
    double_bell_slam: { range: 240, run: b => [strike3(b, 1.0), step('overhead_slam', 0.62, 0.9, circ(b, 128, 90), { dmg: 1.4, heavy: true, fire2: () => { S.shake = 11; sfx('boom'); ring(b, { life: 1.3, dmg: b.damage * 0.7 }); } })] },
    grave_spikes: { range: 900, run: b => [step('cast', 0.7, 0.9, null, { fire: () => { sfx('door'); for (let i = 0; i < 7; i++) { const q = i === 0 ? { x: S.player.x, y: S.player.y - 8 } : inRoom(S.player.x + rnd(-250, 250), S.player.y + rnd(-170, 170)); mark(b, q.x, q.y, 48, 0.8 + i * 0.13, b.damage * 0.85); } } })] },
    scythe_arc: { range: 215, run: b => [step('slash_right', 0.85, 0.2, cone(b, 208, 2.2), { lunge: 60 }), step('slash_left', 0.62, 0.55, cone(b, 208, 2.2), { lunge: 60 })] },
    blood_fan: { range: 900, run: b => { const vol = (n, off) => step('cast', off ? 0.42 : 0.75, off ? 0.55 : 0.1, null, { fire: () => { sfx('magic'); for (let i = 0; i < n; i++) bullet(b, b.facing + (i - (n - 1) / 2) * 0.17 + off, 290, { r: 8 }); } }); return b.phase > 1 ? [vol(8, 0), vol(9, 0.08), vol(8, 0)] : [vol(7, 0), vol(8, 0.08)]; } },
    blood_pools: { range: 900, run: b => [step('cast', 0.7, 0.8, null, { fire: () => { for (let i = 0; i < 4; i++) { const q = i ? inRoom(S.player.x + rnd(-200, 200), S.player.y + rnd(-140, 140)) : { x: S.player.x, y: S.player.y - 8 }; mark(b, q.x, q.y, 66, 0.9 + i * 0.16, b.damage * 0.8, { linger: 5, color: '#c21f25' }); } } })] },
    scythe_boomerang: { range: 900, run: b => [step('slash_left', 0.9, 0.9, line(b, 420, 60), { fire: () => { sfx('heavy'); for (const o of [-0.28, 0.28]) { const a = b.facing + o; C.shoot({ x: b.x, y: b.y - 40, vx: cos(a) * 620, vy: sin(a) * 620, r: 24, life: 2, kind: 'wave', color: glow(b), owner: 'e', src: b, dmg: b.damage, boomerang: true, pierce: 99 }); } } })] },
    crimson_rain: { range: 900, run: b => [step('cast', 0.7, 1, null, { fire: () => { for (let i = 0; i < 14; i++) { const q = i % 4 === 0 ? inRoom(S.player.x + rnd(-40, 40), S.player.y + rnd(-30, 30)) : inRoom(rnd(60, S.currentRoom.w - 60), rnd(60, S.currentRoom.h - 40)); mark(b, q.x, q.y, 54, 0.75 + i * 0.14, b.damage * 0.8, { color: '#dc2626' }); } } })] },
    dash_reap: { range: 520, min: 90, run: b => [step('thrust', 0.7, 0.32, line(b, 380, 70), { charge: { dist: 360, speed: 980 } }), step('slash_right', 0.52, 0.6, circ(b, 172), { dmg: 1.1, heavy: true })] },
    delayed_sweeping_cleave: { range: 220, run: b => [step('slash_right', 1.25, 0.6, cone(b, 214, 2.7), { lunge: 60, dmg: 1.15, heavy: true, delayed: true })] },
    two_hit_combo_thrust: { range: 300, run: b => [step('thrust', 0.8, 0.16, line(b, 250, 56), { lunge: 90 }), step('thrust', 0.44, 0.6, line(b, 290, 56), { lunge: 120, dmg: 1.1 })] },
    abyss_orb_fan: { range: 900, run: b => [step('cast', 0.8, 0.6, null, { fire: () => { sfx('magic'); for (let i = 0; i < 9; i++) bullet(b, b.facing + (i - 4) * 0.2, 250, { r: 10, homing: 0.5, life: 3.6 }); } })] },
    delayed_triple_cleave: { range: 230, run: b => [step('slash_right', 0.9, 0.12, cone(b, 214, 2.3), { lunge: 60 }), step('slash_left', 0.42, 0.12, cone(b, 214, 2.3), { lunge: 60 }), step('overhead_slam', 1.05, 0.8, circ(b, 134, 90), { dmg: 1.4, heavy: true, delayed: true, fire2: () => { S.shake = 11; sfx('boom'); if (b.phase === 3) ring(b); } })] },
    pillar_breaker_charge: { range: 900, min: 120, run: b => [step('thrust', 0.95, 0.9, line(b, 640, 84), { charge: { dist: 620, speed: 1020, smash: true }, dmg: 1.25, parry: false })] },
    abyss_nova_ring: { range: 900, run: b => [step('cast', 0.9, 1.1, null, { fire: () => { sfx('ult'); ring(b); G.later(0.7, () => { if (!b.dying) ring(b); }); for (let i = 0; i < 12; i++) bullet(b, i / 12 * 2 * PI, 170, { r: 9, life: 4 }); } })] },
    gravity_rune_rain: { range: 900, run: b => [step('cast', 0.75, 1.1, null, { fire: () => { const q = { x: S.player.x, y: S.player.y - 8 }; S.zones.push({ kind: 'vortex', owner: 'e', x: q.x, y: q.y, r: 170, pullP: 88, pullR: 210, t: 0, life: 2.4, color: glow(b) }); mark(b, q.x, q.y, 92, 1.9, b.damage * 1.15); for (let i = 0; i < 7; i++) { const z = inRoom(q.x + rnd(-260, 260), q.y + rnd(-190, 190)); mark(b, z.x, z.y, 50, 0.9 + i * 0.2, b.damage * 0.75); } } })] },
    demon_wing_shockwave: { range: 900, run: b => [step('cast', 0.85, 0.9, cone(b, 420, 1.35), { dmg: 1.05, parry: false, fire2: () => { sfx('roar'); S.shake = 9; for (let i = 0; i < 11; i++) bullet(b, b.facing + (i - 5) * 0.15, 380, { r: 9 }); } })] },
    crimson_meteor_barrage: { range: 900, run: b => [step('cast', 0.8, 1.1, null, { fire: () => { sfx('ult'); for (let i = 0; i < 16; i++) { const q = i % 3 === 0 ? inRoom(S.player.x + rnd(-50, 50), S.player.y + rnd(-40, 40)) : inRoom(rnd(60, S.currentRoom.w - 60), rnd(60, S.currentRoom.h - 40)); mark(b, q.x, q.y, 62, 0.8 + i * 0.15, b.damage * 0.8, { color: '#ff5a36', linger: i % 4 === 0 ? 4 : 0 }); } } })] },
    delayed_abyssal_cross: { range: 900, run: b => { const cross = o => () => ({ k: 'multi', list: [0, 1, 2, 3].map(i => ({ k: 'line', x: b.x, y: b.y - 8, a: o + i * PI / 2, len: 620, w: 58 })) }); const go = (o, w, r) => step('overhead_slam', w, r, cross(o), { dmg: 1.15, parry: false, track: false, heavy: true, fire2: () => { S.shake = 9; sfx('boom'); } }); const a = b.facing; return [go(a, 1.15, 0.1), go(a + PI / 4, 0.7, 0.8)]; } }
  };
  const safeSpots = n => { const out = []; for (let i = 0; i < n; i++) { let q; for (let t = 0; t < 30; t++) { const a = rnd(0, 6.28), d = rnd(130, 260); q = inRoom(S.player.x + cos(a) * d, S.player.y + sin(a) * d); if (out.every(o => Math.hypot(o.x - q.x, o.y - q.y) > 160) && !S.currentRoom.solids.some(s => !s.gone && Math.hypot(s.x - q.x, s.y - 12 - q.y) < 60)) break; } out.push({ ...q, r: 62 }); } return out; };
  const judgement = (b, name, wind, mult, spots, after) => { S.ult = { name, t: 0, dur: wind, safe: safeSpots(spots), hint: '빛나는 문양 안으로 피하거나 체간을 무너뜨려라' }; sfx('ult'); return [step('cast', wind, 1.3, null, { track: false, ult: true, parry: false, fire: () => { const p = S.player, ok = S.ult && S.ult.safe.some(q => Math.hypot(p.x - q.x, p.y - 8 - q.y) < q.r); S.ult = null; S.shake = 14; sfx('boom'); S.zones.push({ kind: 'blast', x: b.x, y: b.y, r: 900, t: 0, life: 0.5, color: glow(b), owner: 'fx' }); if (!ok) C.hurtPlayer(b.damage * mult, { x: b.x, y: b.y, parry: false }); if (after) after(); } })]; };
  A.ULTIMATES = {
    funeral_knell: b => { S.ult = { name: '마지막 조종', t: 0, dur: 1.7, safe: [], hint: '퍼지는 종소리를 굴러서 통과하라' }; sfx('ult'); return [step('cast', 1.7, 2.4, null, { track: false, ult: true, parry: false, fire: () => { S.ult = null; const go = () => { if (!b.dying) { ring(b, { dmg: b.damage * 1.2 }); sfx('toll'); S.shake = 6; } }; go(); G.later(0.85, go); G.later(1.7, go); } })]; },
    crimson_mass: b => judgement(b, '진홍의 미사', 3.5, 2.1, 2, () => { for (let i = 0; i < 18; i++) bullet(b, i / 18 * 2 * PI, 200, { r: 8, life: 4 }); }),
    abyssal_cataclysm_judgment: b => judgement(b, b.phase === 3 ? '지옥불 대심판' : '심연 대격변의 심판', b.phase === 3 ? 3.2 : 3.8, b.phase === 3 ? 2.5 : 2.2, b.phase === 3 ? 1 : 2, () => { if (b.phase === 3) { ring(b); G.later(0.7, () => { if (!b.dying) ring(b); }); } })
  };
  G.later = (t, fn) => S.zones.push({ kind: 'timer', owner: 'e', x: 0, y: 0, r: 0, t: 0, warn: t, life: 0, fn });

  // ---------- step runner ----------
  A.begin = (e, steps) => { e.act = { steps, i: 0, t: 0, fired: false, shape: null }; };
  function runAct(e, dt) {
    const a = e.act, s = a.steps[a.i], quick = e.boss ? [1, 1, 0.9, 0.84][e.phase] : e.mod === 'berserk' && e.hp < e.maxHp * 0.5 ? 0.76 : 1, wind = s.wind * (s.ult ? 1 : quick) / (e.hymnT > 0 ? 1.12 : 1); let vx = 0, vy = 0; a.t += dt; a.wind = wind;
    if (!a.fired) {
      if (s.track && a.t < wind * 0.62) e.facing += C.angDiff(toP(e), e.facing) * Math.min(1, dt * 7); if (s.shape && (a.t < wind * 0.62 || !a.shape)) { a.shape = s.shape(); if (s.leap) { const d = Math.min(s.leap, Math.max(20, distP(e))); a.shape = { k: 'circle', x: e.x + cos(e.facing) * d, y: e.y - 8 + sin(e.facing) * d, r: a.shape.r }; } } if (s.charge) a.dir = e.facing; if (S.ult && s.ult) S.ult.t = a.t;
      if (s.leap && a.t > wind * 0.62) { const d = Math.hypot(a.shape.x - e.x, a.shape.y + 8 - e.y); if (d > 24) { const v = d / Math.max(0.05, wind - a.t) * 0.8; vx = (a.shape.x - e.x) / d * Math.min(900, v); vy = (a.shape.y + 8 - e.y) / d * Math.min(900, v); } }
      if (a.t >= wind) { a.fired = true; a.t = 0; a.hitP = false; const dm = e.damage * s.dmg * (e.hymnT > 0 ? 1.25 : 1); if (s.fire) s.fire(); else if (!s.charge) { sfx(s.heavy ? 'heavy' : 'swing'); if (C.inShape(a.shape, S.player.x, S.player.y - 8)) { const r = C.hurtPlayer(dm, { x: e.x, y: e.y, e, parry: s.parry }); if (r === true && e.mod === 'vampiric') e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.08); if (e.act !== a) return [0, 0]; } if (s.heavy && e.boss) { const q = a.shape.k === 'circle' ? a.shape : null; if (q) breakPillars(q.x, q.y, q.r - 20); } } if (s.fire2) s.fire2(); if (s.charge) sfx('heavy'); if (e.mod === 'split_barrage' && a.i === a.steps.length - 1) for (let i = 0; i < 8; i++) bullet(e, i / 8 * 2 * PI + 0.2, 190, { r: 6, dmg: e.damage * 0.5 }); }
    } else {
      if (s.lunge && a.t < 0.12) { vx = cos(e.facing) * s.lunge / 0.12; vy = sin(e.facing) * s.lunge / 0.12; }
      if (s.charge) { const T = s.charge.dist / s.charge.speed; if (a.t < T) { vx = cos(a.dir) * s.charge.speed; vy = sin(a.dir) * s.charge.speed; if (!a.hitP && Math.abs(S.player.x - e.x) < e.w / 2 + 26 && Math.abs(S.player.y - e.y) < e.h / 2 + 22) { a.hitP = true; const r = C.hurtPlayer(e.damage * s.dmg, { x: e.x, y: e.y, e, parry: s.parry }); if (e.act !== a) return [0, 0]; } } }
      if (a.t >= s.rec + (s.charge ? s.charge.dist / s.charge.speed : 0)) { a.i++; a.t = 0; a.fired = false; a.shape = null; if (a.i >= a.steps.length) { e.act = null; return [0, 0]; } }
    }
    return [vx, vy];
  }
  const meleeBusy = () => S.enemies.filter(e => e.act && e.role !== 'marksman' && e.role !== 'support').length;

  function think(e, dt) { // steering by role; returns desired velocity
    const p = S.player, d = distP(e), a = toP(e), sp = e.speed * G.mod('enemySpeed') * (e.hymnT > 0 ? 1.2 : 1) * (e.mod === 'berserk' && e.hp < e.maxHp * 0.5 ? 1.4 : 1); e.facing += C.angDiff(a, e.facing) * Math.min(1, dt * 6); e.cd -= dt; if (p.dead) return [0, 0];
    if (e.cd <= 0) { const opts = e.attacks.filter(k => { const q = A.ATTACKS[k]; return d < q.range && d >= (q.min || 0) && (k !== 'war_hymn' || S.enemies.length > 1); }); if (opts.length && (e.role === 'marksman' || e.role === 'support' || e.elite || meleeBusy() < 2)) { const k = opts[Math.floor(Math.random() * opts.length)]; A.begin(e, A.ATTACKS[k].run(e)); e.cd = e.elite ? rnd(0.9, 1.6) : rnd(1.5, 2.7); return [0, 0]; } }
    let want = 0, side = 0; if (e.role === 'marksman' || e.role === 'support') { const near = e.role === 'support' ? 300 : 250; want = d < near ? -1 : d > near + 120 ? 1 : 0; side = want ? 0.35 : 0.55; } else { const stop = e.elite ? 88 : e.role === 'vanguard' ? 78 : 62; want = d > stop ? 1 : d < stop * 0.6 ? -0.4 : 0; side = d < 170 ? 0.45 : 0.1; if (meleeBusy() >= 2 && d < 150) want = -0.3; }
    return [(cos(a) * want - sin(a) * side * e.strafe) * sp, (sin(a) * want + cos(a) * side * e.strafe) * sp];
  }
  function bossThink(b, dt) {
    const d = distP(b), a = toP(b), sp = b.speed * [1, 1, 1.15, 1.35][b.phase] * G.mod('enemySpeed'); b.facing += C.angDiff(a, b.facing) * Math.min(1, dt * 4.5); b.cd -= dt; b.ultT -= dt; if (S.player.dead) return [0, 0];
    if (b.cd <= 0) { if (b.ultT <= 0 && b.def.ultimatePattern) { b.ultT = b.def.ultimateCooldown * (b.phase === 3 ? 0.8 : 1); b.cd = 1.2; A.begin(b, A.ULTIMATES[b.def.ultimatePattern](b)); return [0, 0]; } const list = b.phase === 3 ? b.def.hiddenPhasePatterns : b.phase === 2 ? b.def.phase2Patterns : b.def.phase1Patterns, ok = list.filter(k => { const q = A.PATTERNS[k]; return d < q.range && d >= (q.min || 0) && k !== b.last; }); if (ok.length) { const k = ok[Math.floor(Math.random() * ok.length)]; b.last = k; b.cd = rnd(0.55, 1.15) * [1, 1.15, 0.9, 0.7][b.phase]; A.begin(b, A.PATTERNS[k].run(b)); return [0, 0]; } }
    const want = d > 120 ? 1 : 0; return [(cos(a) * want - sin(a) * 0.25 * b.strafe) * sp, (sin(a) * want + cos(a) * 0.25 * b.strafe) * sp];
  }

  // ---------- boss phases ----------
  function enterPhase2(b) { b.phase = 2; b.act = null; S.ult = null; b.invul = true; b.transT = 1.4; b.transKind = 'phase2'; b.poise = 0; b.staggerT = 0; b.stunT = 0; S.currentRoom.env = b.def.phase2EnvEffect; S.projs.sweep(q => q.owner === 'p'); sfx('roar'); S.shake = 10; G.showBanner(b.def.floor === 3 ? '왕관이 불타오른다' : '의식이 깊어진다', '#d8a8ff', 1.8); }
  function enterHidden(b) { b.act = null; S.ult = null; b.invul = true; b.hp = 0; b.poise = 0; b.staggerT = 0; b.stunT = 0; b.transT = 4.6; b.transKind = 'hidden'; b.transLen = 4.6; S.projs.clear(); S.zones.length = 0; S.slow = 0.8; S.shake = 8; sfx('exec'); }
  A.bossDown = b => { if (b.dying || b.transT > 0) return; if (b.phase === 1 && b.def.hasPhase2) { b.hp = 1; enterPhase2(b); return; } if (b.phase === 2 && b.def.hasHiddenPhase) { enterHidden(b); return; } b.dying = true; b.invul = true; b.dieT = 0; b.hp = 0; b.act = null; S.ult = null; S.projs.clear(); S.zones.length = 0; for (const e of S.enemies) if (e !== b) e.dead = true; S.slow = 1.1; S.shake = 14; S.player.iframe = Math.max(S.player.iframe, 2); sfx('tollGold'); G.showBanner('심연의 주인이 쓰러졌다', '#d9bd72', 3.4); };
  function bossTransition(b, dt) {
    b.transT -= dt; if (b.transKind === 'phase2') { b.anim = 'cast'; b.at = Math.min(0.6, (1.4 - b.transT) / 1.4); if (Math.random() < 0.5) G.spark(b.x, b.y - 40, 2, [glow(b), '#fff'], 200, 160); if (b.transT <= 0) { b.invul = false; b.cd = 0.4; b.transT = 0; } return; }
    const q = b.transLen - b.transT; b.anim = q < 1.5 ? 'kneel' : 'cast'; b.at = q < 1.5 ? 0.5 : Math.min(0.62, (q - 1.5) / 2.4);
    if (q >= 1.5 && b.phase !== 3) { b.phase = 3; b.poise = 0; b.name = b.def.hiddenPhaseTitle; b.title = '왕관을 버린 것'; S.currentRoom.env = b.def.hiddenPhaseEnvEffect; sfx('roar'); S.shake = 14; G.showBanner(b.def.hiddenPhaseTitle, '#ff8a5c', 2.6, '심연이 거꾸로 흐른다'); }
    if (b.phase === 3) { const k = Math.min(1, (q - 1.5) / 2.6); b.wings = k; b.hp = Math.max(b.hp, Math.round(b.maxHp * b.def.hiddenPhaseHpRefill * k)); G.spark(b.x, b.y - 30, 2, ['#ff5a36', '#dc2626', '#ffbf7a'], 260, 200); S.shake = Math.max(S.shake, 3); }
    if (b.transT <= 0) { b.transT = 0; b.hp = Math.round(b.maxHp * b.def.hiddenPhaseHpRefill); b.wings = 1; b.invul = false; b.cd = 0.5; b.ultT = 12; }
  }

  A.update = dt => {
    const p = S.player, room = S.currentRoom; if (S.ult && !S.activeBoss) S.ult = null;
    for (const e of [...S.enemies]) {
      if (e.dead) continue; for (const k of ['flash', 'guardT', 'slowT', 'hymnT']) if (e[k] > 0) e[k] = Math.max(0, e[k] - dt); e.animT += dt; e.lastHit += dt; let vx = 0, vy = 0;
      if (e.dying) { e.dieT += dt; e.anim = 'death'; e.at = Math.min(1, e.dieT / 1.2); if (Math.random() < 0.7) G.spark(e.x + rnd(-30, 30), e.y - rnd(10, 90), 3, [glow(e), '#fff', '#4a4552'], 180, 160); if (e.dieT >= 1.7) G.finishBoss(e); continue; }
      if (e.boss && e.transT > 0) { bossTransition(e, dt); continue; } if (e.boss && e.phase === 1 && e.def.hasPhase2 && e.hp <= e.maxHp * e.def.phase2Threshold && e.hp > 0) { enterPhase2(e); continue; }
      if (e.spawnT > 0) { e.spawnT -= dt; e.anim = 'idle'; e.at = e.animT / 1.8; continue; }
      if (e.bleed) { e.bleed.t -= dt; e.bleed.a = (e.bleed.a || 0) + e.bleed.d * dt * 2; if (e.bleed.a >= 1) { const n = Math.floor(e.bleed.a); e.bleed.a -= n; if (!e.invul) e.hp -= n; if (Math.random() < 0.2) G.spark(e.x, e.y - 16, 1, ['#9a2529'], 60); } if (e.bleed.t <= 0) e.bleed = null; if (e.hp <= 0) { if (e.boss) { A.bossDown(e); continue; } e.dead = true; } }
      if (e.poiseHold > 0) e.poiseHold -= dt; else if (e.staggerT <= 0) e.poise = Math.max(0, e.poise - e.maxPoise * 0.07 * dt); const slow = e.slowT > 0 ? 0.55 : 1;
      if (e.staggerT > 0) { e.staggerT -= dt; e.anim = 'kneel'; e.at = (e.animT / 2) % 1; if (e.staggerT <= 0) { e.staggerT = 0; e.poise = 0; e.execed = false; e.cd = 0.5; } } else if (e.stunT > 0) { e.stunT -= dt; e.anim = 'hurt'; e.at = 0.25; }
      else if (e.act) { const r = runAct(e, dt * slow); vx = r[0]; vy = r[1]; const a = e.act; if (a) { const s = a.steps[a.i], sw = { slash_right: 0.46, slash_left: 0.45, overhead_slam: 0.5, thrust: 0.46, cast: 0.55, shoot: 0.02, guard: 0.3 }[s.anim] || 0.4; e.anim = s.anim; if (s.anim === 'idle') e.at = 0; else if (!a.fired) e.at = Math.min(sw - 0.02, sw * Math.min(1, a.t / (a.wind * (s.delayed ? 0.5 : 0.85)))); else e.at = Math.min(0.999, sw + (1 - sw) * Math.min(1, a.t / Math.max(0.3, s.rec))); } }
      else { const r = e.boss ? bossThink(e, dt) : think(e, dt); vx = r[0] * slow; vy = r[1] * slow; const mv = Math.hypot(vx, vy) > 12; e.anim = mv ? 'walk' : 'idle'; e.at = mv ? e.animT / (e.boss ? 1.1 : 0.72) : e.animT / 1.8; if (e.mod === 'flame_trail' && mv && (e.trailT = (e.trailT || 0) + dt) > 0.4) { e.trailT = 0; C.lingering(e.x, e.y, 28, 2.6, e.damage * 0.4, { color: '#ff7a2c', modifiers: [] }, 'e'); } }
      if (!e.boss || !e.act) for (const o of S.enemies) if (o !== e && !o.dead) { const dx = e.x - o.x, dy = e.y - o.y, d = Math.hypot(dx, dy) || 1, m = (e.w + o.w) / 2 + 8; if (d < m) { vx += dx / d * (m - d) * 6; vy += dy / d * (m - d) * 6; } }
      if (e.nudge > 0) { e.nudge -= dt; const a = toP(e) + e.strafe * 1.4; vx = cos(a) * e.speed; vy = sin(a) * e.speed; } vx += e.kx; vy += e.ky; const dm = Math.pow(0.0015, dt); e.kx *= dm; e.ky *= dm; const act = e.act, ch = act && act.fired && act.steps[act.i].charge;
      const res = moveAndSlide(e, vx * dt, vy * dt, room, { breaks: ch || e.boss ? s => G.breakSolid(s) : null, onSolid: s => { if (e.boss && s.kind === 'pillar' && ch && ch.smash) { G.breakSolid(s); C.addPoise(e, 30); return 'ignore'; } } }); if ((res.hitX || res.hitY) && !act && !(e.nudge > 0)) { e.nudge = 0.45; if (Math.random() < 0.4) e.strafe *= -1; }
      if (!isFinite(e.x) || !isFinite(e.y)) { e.x = room.w / 2; e.y = room.h / 2; } clampRoom(e, room);
    }
    for (const e of S.enemies.filter(q => q.dead)) { C.killFx(e); G.onKill(e); } S.enemies = S.enemies.filter(e => !e.dead);
  };
})(window.DungeonNight = window.DungeonNight || {});
