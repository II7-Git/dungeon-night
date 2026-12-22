// In-page helpers shared by the probes: a simple autopilot and invariant monitors. Injected as a function.
module.exports = () => {
  const D = window.DungeonNight, S = D.state, G = D.Game, I = D.Core.Input, T = window.T = {}, errs = T.errs = []; D.manual = true;
  T.frame = (dt = 1 / 60) => { const p0 = S.player, x = p0 && p0.x, y = p0 && p0.y, room = S.currentRoom, fl = S.currentFloor; const kb = p0 ? Math.hypot(p0.kx, p0.ky) : 0; D.frame(dt); const p = S.player; if (!p) return;
    if (p === p0 && room === S.currentRoom && Math.hypot(p.x - x, p.y - y) > Math.max(24, (1400 + kb * 1.5) * dt)) errs.push(`teleport ${x},${y}->${p.x},${p.y} ${p.act && p.act.type}`); for (const e of [p, ...S.enemies]) for (const k of ['x', 'y', 'hp']) if (!Number.isFinite(e[k])) errs.push(`NaN ${k}`); const r = S.currentRoom; for (const e of [p, ...S.enemies]) if (e.x < 0 || e.x > r.w || e.y < 0 || e.y > r.h) errs.push(`bounds ${e.kind || 'player'} ${e.x},${e.y}`); if (r.floor !== S.currentFloor) errs.push('floor mismatch');
    const a = p.act; if (a && !['guard', 'aim'].includes(a.type) && a.t > 1.5) errs.push(`lock ${a.type}`); };
  T.run = (sec, fn) => { for (let i = 0; i < sec * 60; i++) { if (fn && fn(i) === false) return i; T.frame(); } return -1; };
  T.press = k => { I.pressed[k] = true; }; T.keys = o => { for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD']) I.keys[k] = o.includes(k[3]); };
  T.aim = (x, y) => { I.mouse.x = x - S.cam.x; I.mouse.y = y - S.cam.y; }; T.click = () => { I.mouse.lp = true; }; T.rclick = () => { I.mouse.rp = true; };
  T.toward = (x, y, tol = 6) => { const p = S.player; let s = ''; if (x - p.x > tol) s += 'D'; if (p.x - x > tol) s += 'A'; if (y - p.y > tol) s += 'S'; if (p.y - y > tol) s += 'W'; T.keys(s); return !s; };
  T.fight = i => { const p = S.player; let b = null, bd = 1e9; for (const e of S.enemies) { const d = Math.hypot(e.x - p.x, e.y - p.y); if (d < bd) { bd = d; b = e; } } if (!b) { T.keys(''); return false; } T.aim(b.x, b.y - 26); const w = D.Combat.weapon(), reach = w && w.proj ? 330 : 58; if (bd > reach) T.toward(b.x, b.y + 4); else T.keys(''); if (bd < reach + 26) { if (i % 9 === 0) T.click(); if (i % 97 === 0) T.press('KeyQ'); } if (i % 61 === 0) T.press('Space'); if (p.hp < S.stats.maxHp * 0.4 && i % 50 === 0) T.press('KeyR'); return true; };
  T.start = seed => { G.newHub(seed); T.frame(); }; T.enter = room => { if (!S.run.departed) G.depart(); G.enterRoom(room, null); };
};
