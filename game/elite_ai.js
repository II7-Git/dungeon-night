// Attacks of the elites that belong to a floor. Shared step helpers come from ai.js; who appears where is in data/world.js.
(function (DN) {
  'use strict';
  const S = DN.state, G = DN.Game, A = DN.AI, C = DN.Combat, { findSafePlacement } = DN.Core, sin = Math.sin, cos = Math.cos, sfx = id => DN.Audio.play(id), { strip, step, cone, line, circ, ring, bullet, mark, inRoom, rnd, toP } = A.kit, glow = A.glow;
  const pack = e => S.enemies.filter(q => q.master === e && !q.dead);
  // What an elite set in motion stops with it: dead, staggered or replaced by the next room
  const downed = e => e.dead || e.staggerT > 0 || !S.enemies.includes(e);
  const tether = (e, to, life, o = {}) => S.zones.push({ kind: 'tether', owner: 'fx', src: e, x: e.x, y: e.y, to, r: 0, t: 0, life, color: '#8a8494', ...o });
  // A toll that stands still for `from` seconds and then spreads. gap: where the ring is broken, w: half its width
  const toll = (e, from, gap, o = {}) => { ring(e, { from, gap, r: 40, grow: 250 * G.mod('enemySpeed'), life: from + 2.1, off: z => z.t < z.from && downed(e), ...o }); G.later(from, () => { if (!downed(e)) { sfx('toll'); S.shake = Math.max(S.shake, 4); } }, e); };

  // Gone in one place and standing in another; an afterimage stays behind. The strike always waits until it can be seen again
  const warp = (e, x, y) => { S.zones.push({ kind: 'after', owner: 'fx', actor: e.kind, x: e.x, y: e.y, facing: e.facing, anim: e.anim, at: e.at, t: 0, life: 0.4, color: glow(e) }); G.spark(e.x, e.y - 24, 12, [glow(e), '#ffffff'], 130, 60); const r = inRoom(x, y), q = findSafePlacement(S.currentRoom, r.x, r.y, 30, { half: e.w / 2, reserve: false }); e.x = q.x; e.y = q.y; e.facing = toP(e); G.spark(e.x, e.y - 24, 16, [glow(e), '#ffffff'], 170, 80); sfx('roll'); };
  const EMBER = '#ff7a2c', FIRES = 9;
  // Burning ground of the witch. The oldest fire goes out when there are too many, so there is always somewhere to stand
  const scorch = (e, x, y, r, life) => { C.lingering(x, y, r, life, e.damage * 0.3, { color: EMBER, modifiers: [] }, 'e'); const z = S.zones[S.zones.length - 1]; z.src = e; z.off = () => !S.enemies.includes(e); const l = S.zones.filter(q => q.kind === 'field' && q.src === e && !q.dead); if (l.length > FIRES) l[0].dead = true; };
  const through = (x, y, a, len, w) => ({ k: 'line', x: x - cos(a) * len / 2, y: y - sin(a) * len / 2, a, len, w });

  Object.assign(A.ATTACKS, {
    // ---------- bellkeeper: rings that come off the beat, each broken somewhere else ----------
    toll_waves: { range: 420, rest: 5, run: e => [step('cast', 0.9, 1.9, null, { fire: () => { const side = Math.random() < 0.5 ? 1 : -1, a = toP(e); let g = a + side * rnd(0.7, 1); [0.3, 1, 1.35].forEach((t, i) => { toll(e, t, { a: g, w: 0.42 }); g += (i ? 1 : -1) * side * rnd(0.7, 1.1); }); } })] },
    hammer_toll: { range: 165, run: e => [step('overhead_slam', 0.86, 0.95, circ(e, 82, 62), { dmg: 1.25, heavy: true, fire2: () => { S.shake = 7; sfx('boom'); toll(e, 0.42, null, { x: e.x + cos(e.facing) * 62, y: e.y - 8 + sin(e.facing) * 62, dmg: e.damage * 0.7, life: 1.3 }); } })] },
    knell_swing: { range: 130, run: e => [step('slash_right', 0.7, 0.3, cone(e, 132, 2.2), { lunge: 30 }), step('slash_left', 0.92, 0.65, cone(e, 142, 2.4), { lunge: 34, delayed: true, dmg: 1.15 })] },

    // ---------- houndmaster: the hounds close in while the whip keeps the player moving ----------
    call_hounds: { range: 900, rest: 11, when: e => e.calls < 3 && !pack(e).length, run: e => [step('cast', 0.95, 0.6, null, { fire: () => { e.calls++; sfx('roar'); for (const s of [1, -1]) { const a = e.facing + s * 1.2, q = findSafePlacement(S.currentRoom, e.x + cos(a) * 74, e.y + sin(a) * 60, 34, { half: 16, reserve: false }), h = A.makeEnemy({ id: null, kind: 'hound', x: q.x, y: q.y, master: e }, S.currentRoom); h.cd = s > 0 ? 0.7 : 1.5; h.strafe = s; S.enemies.push(h); G.spark(q.x, q.y - 8, 14, [glow(e), '#3a2a2c'], 120, 100); } } })] },
    set_on: { range: 420, rest: 6, when: e => pack(e).length > 0, run: e => [step('slash_right', 0.6, 0.7, null, { fire: () => { sfx('swing'); const a = toP(e), q = inRoom(e.x + cos(a) * 130, e.y + sin(a) * 130); tether(e, [q.x, q.y - 30], 0.3, { whip: true, color: '#7a4a38' }); pack(e).forEach((h, i) => { h.cd = i * 0.75; h.hymnT = Math.max(h.hymnT, 3); }); } })] },
    whip_crack: { range: 262, min: 90, run: e => [step('overhead_slam', 0.74, 0.55, line(e, 270, 30), { fire2: () => { const a = e.facing; tether(e, [e.x + cos(a) * 262, e.y - 8 + sin(a) * 262], 0.28, { whip: true, color: '#7a4a38' }); G.spark(e.x + cos(a) * 262, e.y + sin(a) * 262, 8, ['#fff', glow(e)], 120); } })] },
    whip_sweep: { range: 160, run: e => [step('slash_left', 0.72, 0.6, cone(e, 165, 2.3), { fire2: () => { const a = e.facing; tether(e, [e.x + cos(a - 0.7) * 150, e.y - 8 + sin(a - 0.7) * 150], 0.26, { whip: true, color: '#7a4a38' }); } })] },
    hound_lunge: { range: 205, min: 74, run: e => [step('thrust', 0.6, 0.55, line(e, 176, 34), { charge: { dist: 165, speed: 640 } })] },
    hound_bite: { range: 74, run: e => [step('slash_right', 0.5, 0.5, cone(e, 64, 1.5), { lunge: 16, dmg: 0.9 })] },

    // ---------- torturer: chained, dragged in, crushed. The drag is the opening ----------
    chain_drag: {
      range: 350, min: 120, rest: 4.5, run: e => {
        const steps = [step('thrust', 0.85, 1.05, line(e, 372, 36), {
          dmg: 0.4, light: true, fire2: () => { const a = e.facing; sfx('heavy'); if (!S.player.pull) tether(e, [e.x + cos(a) * 366, e.y - 8 + sin(a) * 366], 0.45); },
          onHit: () => { const p = S.player; if (p.dead || (p.act && p.act.type === 'guard')) return; C.startPull(e, 0.55); tether(e, [p.x, p.y], 0.55); steps[0].rec = 0.42; steps.push(step('overhead_slam', 0.62, 0.85, circ(e, 74, 58), { dmg: 1.3, heavy: true, fire2: () => { S.shake = 7; sfx('boom'); } })); }
        })]; return steps;
      }
    },
    // Swung at arm's length: standing close is as safe as standing far
    hook_sweep: { range: 185, run: e => [step('slash_right', 0.88, 0.75, () => ({ k: 'ring', x: e.x, y: e.y - 8, r0: 84, r1: 186 }), { fire2: () => { const a = e.facing; for (const o of [-1.2, 0.4, 2]) tether(e, [e.x + cos(a + o) * 178, e.y - 8 + sin(a + o) * 178], 0.24); } })] },
    iron_slam: { range: 125, run: e => [step('overhead_slam', 0.8, 0.3, circ(e, 66, 66), { heavy: true, dmg: 1.1, fire2: () => { S.shake = 6; sfx('boom'); } }), step('overhead_slam', 0.62, 0.85, circ(e, 78, 72), { heavy: true, dmg: 1.2, fire2: () => { S.shake = 7; sfx('boom'); } })] },

    // ---------- paladin: the shield covers the front, so every attack ends turned away from someone who moved ----------
    shield_rush: { range: 400, min: 130, run: e => [step('guard', 0.85, 1.05, line(e, 330, 62), { charge: { dist: 300, speed: 700 }, dmg: 1.1 })] },
    oath_cleave: { range: 145, run: e => [step('slash_right', 0.78, 0.3, cone(e, 138, 2.2), { lunge: 24 }), step('overhead_slam', 0.85, 1, line(e, 205, 54), { delayed: true, heavy: true, dmg: 1.25, fire2: () => { S.shake = 6; sfx('boom'); } })] },
    mirror_rays: { range: 460, rest: 6, run: e => [step('cast', 0.8, 2.1, null, { fire: () => { sfx('magic'); const a = toP(e), off = () => downed(e), fan = (list, t) => list.forEach(o => strip(e, { k: 'line', x: e.x, y: e.y - 8, a: a + o, len: 460, w: 24 }, t, e.damage * 0.85, { off, sound: 'magic' })); fan([-0.84, -0.42, 0, 0.42, 0.84], 0.8); G.later(0.55, () => { if (!downed(e)) fan([-1.05, -0.63, -0.21, 0.21, 0.63, 1.05], 0.8); }, e); } })] },

    // ---------- swordsman: steps through the void and strikes off the beat. Parried or seen through, it reels ----------
    void_step_cut: { range: 440, run: e => [step('cast', 0.45, 0.04, null, { fire: () => { const p = S.player, a = toP(e) + rnd(-0.7, 0.7); warp(e, p.x + cos(a) * 92, p.y + sin(a) * 74); } }), step('slash_right', 0.66, 0.95, cone(e, 134, 2.1), { lunge: 26, dmg: 1.15 })] },
    offbeat_flurry: { range: 145, run: e => [step('slash_right', 0.64, 0.14, cone(e, 130, 2), { lunge: 28, dmg: 0.9 }), step('slash_left', 0.42, 0.2, cone(e, 130, 2), { lunge: 28, dmg: 0.9 }), step('cast', 0.3, 0.04, null, { fire: () => { const p = S.player, a = toP(e) + e.strafe * 1.7; warp(e, p.x + cos(a) * 118, p.y + sin(a) * 92); } }), step('thrust', 1, 1.1, line(e, 215, 36), { delayed: true, lunge: 70, dmg: 1.25 })] },
    rift_cross: { range: 460, rest: 5.5, run: e => [step('slash_left', 0.75, 1.6, null, { fire: () => { sfx('magic'); const p = S.player, x = p.x, y = p.y - 8, a = rnd(0, Math.PI), off = () => downed(e), cut = (o, t) => [0, Math.PI / 2].forEach(k => strip(e, through(x, y, a + o + k, 340, 34), t, e.damage, { off, sound: 'heavy' })); cut(0, 0.8); G.later(0.6, () => { if (!downed(e)) cut(Math.PI / 4, 0.85); }, e); } })] },

    // ---------- witch: takes the floor away piece by piece ----------
    ash_bloom: { range: 540, rest: 4, run: e => [step('cast', 0.7, 0.8, null, { fire: () => { const p = S.player, a = rnd(0, 6.28); [[p.mvx * 50, p.mvy * 50], [cos(a) * 125, sin(a) * 100], [-cos(a) * 125, -sin(a) * 100]].forEach(([x, y], i) => { const q = inRoom(p.x + x, p.y - 8 + y); mark(e, q.x, q.y, 52, 0.9 + i * 0.25, e.damage, { color: EMBER, then: (u, v) => scorch(e, u, v, 38, 5.5) }); }); } })] },
    cinder_fan: { range: 460, run: e => { const fan = (n, w) => { sfx('magic'); const a = toP(e); for (let i = 0; i < n; i++) bullet(e, a + (i / (n - 1) - 0.5) * w, 235, { color: EMBER, dmg: e.damage * 0.7 }); }; return [step('cast', 0.75, 0.1, null, { fire: () => fan(7, 1.7) }), step('cast', 0.6, 0.9, null, { fire: () => fan(6, 1.42) })]; } },
    ember_wall: { range: 480, min: 110, rest: 8, run: e => [step('slash_right', 0.75, 1, null, { fire: () => { sfx('magic'); const p = S.player, x = p.x, y = p.y - 8, a = toP(e) + Math.PI / 2, off = () => downed(e); strip(e, through(x, y, a, 370, 46), 0.95, e.damage, { color: EMBER, off, sound: 'boom' }); G.later(0.95, () => { if (!downed(e)) for (let i = -2; i <= 2; i++) { const u = x + cos(a) * i * 72, v = y + sin(a) * i * 72; if (u > 20 && v > 10 && u < S.currentRoom.w - 20 && v < S.currentRoom.h - 10) scorch(e, u, v, 30, 4.5); } }, e); } })] },
    // Cornered, she bursts and is gone. The wait before it is the time to strike
    ash_step: { range: 125, rest: 7, run: e => [step('cast', 0.7, 0.2, circ(e, 98), { parry: false, dmg: 0.9, fire2: () => { sfx('boom'); G.spark(e.x, e.y - 16, 26, [EMBER, '#ffcf4a', '#4a4552'], 240, 120); } }), step('cast', 0.25, 0.7, null, { fire: () => { const p = S.player; let best = null, far = -1; for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * Math.PI, q = inRoom(e.x + cos(a) * 270, e.y + sin(a) * 270), d = Math.hypot(q.x - p.x, q.y - p.y); if (d > far) { far = d; best = q; } } warp(e, best.x, best.y); } })] }
  });
})(window.DungeonNight = window.DungeonNight || {});
