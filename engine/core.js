// Core services: safe storage, input, object pools, collision, spawn placement.
(function (DN) {
  'use strict';
  const SafeStorage = { mem: {}, ok: true, get(k) { try { const v = window.localStorage.getItem(k); if (v !== null) return v; } catch (e) { this.ok = false; } return k in this.mem ? this.mem[k] : null; }, set(k, v) { this.mem[k] = String(v); try { window.localStorage.setItem(k, v); this.ok = true; } catch (e) { this.ok = false; } }, remove(k) { delete this.mem[k]; try { window.localStorage.removeItem(k); } catch (e) { this.ok = false; } } };

  class Pool { constructor(make, max = 600) { this.make = make; this.max = max; this.live = []; this.free = []; } spawn(o) { if (this.live.length >= this.max) this.live.shift().dead = true; const e = this.free.pop() || {}; for (const k in e) delete e[k]; Object.assign(e, this.make(), o); this.live.push(e); return e; } sweep(fn) { for (const e of [...this.live]) if (!e.dead && fn(e) === false) e.dead = true; this.live = this.live.filter(e => !e.dead || (this.free.push(e), false)); } clear() { for (const e of this.live) { e.dead = true; this.free.push(e); } this.live = []; } }

  // ---------- input ----------
  const Input = { keys: {}, pressed: {}, mouse: { x: 640, y: 360, l: false, r: false, lp: false, rp: false }, canvas: null };
  const down = c => !!Input.keys[c], take = c => { const v = Input.pressed[c]; Input.pressed[c] = false; return !!v; };
  Input.down = down; Input.take = take; Input.clear = () => { Input.pressed = {}; Input.mouse.lp = Input.mouse.rp = false; }; Input.release = () => { Input.keys = {}; Input.mouse.l = Input.mouse.r = false; Input.clear(); };
  Input.attach = (canvas, root) => {
    Input.canvas = canvas; canvas.tabIndex = 0; const M = Input.mouse;
    const at = e => { const r = canvas.getBoundingClientRect(); M.x = (e.clientX - r.left) / (r.width || 1) * 1280; M.y = (e.clientY - r.top) / (r.height || 1) * 720; };
    window.addEventListener('contextmenu', e => e.preventDefault());
    window.addEventListener('keydown', e => { if (['Tab', 'Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) { if (!(e.target && e.target.tagName === 'BUTTON' && e.code !== 'Tab' && DN.state && DN.state.state !== 'PLAYING')) e.preventDefault(); if (DN.state && ['PLAYING', 'HUB'].includes(DN.state.state)) canvas.focus(); } if (!e.repeat) { Input.keys[e.code] = true; Input.pressed[e.code] = true; } if (DN.Audio) DN.Audio.unlock(); });
    window.addEventListener('keyup', e => { Input.keys[e.code] = false; });
    root.addEventListener('mousemove', at);
    root.addEventListener('mousedown', e => { at(e); if (DN.Audio) DN.Audio.unlock(); if (e.target.closest && e.target.closest('button,.modal')) return; e.preventDefault(); canvas.focus(); if (e.button === 0) { M.l = true; M.lp = true; } if (e.button === 2) { M.r = true; M.rp = true; } });
    window.addEventListener('mouseup', e => { if (e.button === 0) M.l = false; if (e.button === 2) M.r = false; });
    window.addEventListener('blur', () => { Input.release(); if (DN.Game && DN.state.state === 'PLAYING') DN.Game.pause(); });
  };

  // ---------- collision: bottomCenter AABBs, sub-stepped slide ----------
  const MAX_STEP = 6;
  const box = (e, x = e.x, y = e.y) => ({ l: x - e.w / 2, r: x + e.w / 2, t: y - e.h, b: y });
  const hit = (a, b) => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;
  function clampRoom(e, room) { const x = Math.max(e.w / 2, Math.min(room.w - e.w / 2, e.x)), y = Math.max(e.h, Math.min(room.h, e.y)); const c = x !== e.x || y !== e.y; e.x = x; e.y = y; return c; }
  // Moves along X then Y. A solid only ever pushes back to the face that was entered, never to the far side.
  function moveAndSlide(e, dx, dy, room, o = {}) {
    if (!isFinite(dx) || !isFinite(dy)) return { hitX: false, hitY: false }; const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / MAX_STEP)), sx = dx / n, sy = dy / n, res = { hitX: false, hitY: false, solid: null };
    for (let i = 0; i < n; i++) for (const axis of ['x', 'y']) {
      const step = axis === 'x' ? sx : sy; if (!step) continue; const before = box(e); e[axis] += step;
      for (const s of room.solids) { if (s.gone || s.owner === e) continue; const b = s.box, now = box(e); if (!hit(now, b)) continue; if (o.breaks && s.breakable) { o.breaks(s); continue; } if (hit(before, b)) continue; res.solid = s; if (o.onSolid && o.onSolid(s) === 'ignore') continue; if (axis === 'x') { e.x = step > 0 ? b.l - e.w / 2 : b.r + e.w / 2; res.hitX = true; } else { e.y = step > 0 ? b.t : b.b + e.h; res.hitY = true; } }
      if (clampRoom(e, room)) { if (axis === 'x') res.hitX = true; else res.hitY = true; }
    } return res;
  }
  function makeSolid(kind, x, y, w, h, o = {}) { return { kind, x, y, w, h, box: { l: x - w / 2, r: x + w / 2, t: y - h, b: y }, ...o }; }

  // ---------- spawn-only placement. Never used by runtime movement ----------
  const doorPoints = r => { const o = {}; if (r.doors.north) o.north = [r.w / 2, 0]; if (r.doors.south) o.south = [r.w / 2, r.h]; if (r.doors.west) o.west = [0, r.h / 2]; if (r.doors.east) o.east = [r.w, r.h / 2]; return o; };
  const DOOR_SAFE = 64;
  function placeFree(room, x, y, gap, half) { if (x < 40 || x > room.w - 40 || y < 48 || y > room.h - 22) return false; const D = doorPoints(room); for (const k in D) if (Math.hypot(x - D[k][0], y - D[k][1]) < DOOR_SAFE + half + 14) return false; for (const p of room.reserved) if (Math.hypot(x - p.x, y - p.y) < Math.max(gap, p.gap || 0)) return false; for (const s of room.solids) if (!s.gone && x + half > s.box.l && x - half < s.box.r && y > s.box.t - 2 && y - 24 < s.box.b + 2) return false; return true; }
  function findSafePlacement(room, x, y, gap = 56, o = {}) {
    const half = o.half || 16; let best = null; for (let r = 0; r <= 900 && !best; r += 16) { const n = r ? Math.ceil(r * 6.28 / 32) : 1; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + r * 0.7, px = Math.round(x + Math.cos(a) * r), py = Math.round(y + Math.sin(a) * r); if (placeFree(room, px, py, gap, half)) { best = { x: px, y: py }; break; } } }
    best = best || { x: Math.max(60, Math.min(room.w - 60, x)), y: Math.max(60, Math.min(room.h - 40, y)) }; if (o.reserve !== false) { best.gap = gap; best.tag = o.tag; room.reserved.push(best); } return best;
  }
  DN.Core = { SafeStorage, Pool, Input, MAX_STEP, box, hit, clampRoom, moveAndSlide, makeSolid, doorPoints, findSafePlacement, placeFree, DOOR_SAFE };
})(window.DungeonNight = window.DungeonNight || {});
