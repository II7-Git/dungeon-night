// Attacks of the elites that belong to a floor. Shared step helpers come from ai.js; who appears where is in data/world.js.
(function (DN) {
  'use strict';
  const S = DN.state, G = DN.Game, A = DN.AI, C = DN.Combat, { findSafePlacement } = DN.Core, sin = Math.sin, cos = Math.cos, sfx = id => DN.Audio.play(id), { step, cone, line, circ, ring, inRoom, rnd, toP } = A.kit, glow = A.glow;
  const pack = e => S.enemies.filter(q => q.master === e && !q.dead);
  // What an elite set in motion stops with it: dead, staggered or replaced by the next room
  const downed = e => e.dead || e.staggerT > 0 || !S.enemies.includes(e);
  const tether = (e, to, life, o = {}) => S.zones.push({ kind: 'tether', owner: 'fx', src: e, x: e.x, y: e.y, to, r: 0, t: 0, life, color: '#8a8494', ...o });
  // A toll that stands still for `from` seconds and then spreads. gap: where the ring is broken, w: half its width
  const toll = (e, from, gap, o = {}) => { ring(e, { from, gap, r: 40, grow: 250 * G.mod('enemySpeed'), life: from + 2.1, off: z => z.t < z.from && downed(e), ...o }); G.later(from, () => { if (!downed(e)) { sfx('toll'); S.shake = Math.max(S.shake, 4); } }, e); };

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
    iron_slam: { range: 125, run: e => [step('overhead_slam', 0.8, 0.3, circ(e, 66, 66), { heavy: true, dmg: 1.1, fire2: () => { S.shake = 6; sfx('boom'); } }), step('overhead_slam', 0.62, 0.85, circ(e, 78, 72), { heavy: true, dmg: 1.2, fire2: () => { S.shake = 7; sfx('boom'); } })] }
  });
})(window.DungeonNight = window.DungeonNight || {});
