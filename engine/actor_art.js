// Actor outfits and sprite baking: knight, enemies, NPC and the three bosses.
(function (DN) {
  'use strict';
  const { V, M, Forge, Rig, WeaponArt: WA, hash2: h2 } = DN, PI = Math.PI, sin = Math.sin, cos = Math.cos;
  const FRAMES = { idle: 10, aim: 10, walk: 12, roll: 14, slash_right: 16, slash_left: 16, overhead_slam: 18, thrust: 14, shoot: 8, draw: 12, cast: 14, guard: 8, drink: 10, hurt: 8, kneel: 6, death: 16 };
  const LOOPS = { idle: 1, aim: 1, walk: 1, kneel: 1 }, SWING = { slash_right: [0.38, 0.72], slash_left: [0.36, 0.72], overhead_slam: [0.47, 0.72], thrust: [0.44, 0.64] };

  // ---------- modelling helpers ----------
  const line = (F, m, pts, r, mat, o) => F.path(pts.map(p => M.ap(m, p)), r, r, mat, { keep: 1, bias: 0.6, ...o });
  // points on an upright ellipse around a bone: angle 0 is straight ahead
  const ring = (rx, ry, u, a0, a1, n = 8) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [sin(a) * rx, cos(a) * ry, typeof u === 'function' ? u(a) : u]; });
  // smooth curve through a few points
  const curve = (p, n = 10) => { const at = t => { const k = Math.min(p.length - 2, Math.floor(t * (p.length - 1))), u = t * (p.length - 1) - k, a = p[Math.max(0, k - 1)], b = p[k], c = p[k + 1], d = p[Math.min(p.length - 1, k + 2)]; return [0, 1, 2].map(i => 0.5 * (2 * b[i] + (c[i] - a[i]) * u + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * u * u + (3 * b[i] - a[i] - 3 * c[i] + d[i]) * u * u * u)); }; return Array.from({ length: n + 1 }, (_, i) => at(i / n)); };
  const sweep = (F, m, pts, r0, r1, mat, o) => F.path(curve(pts, 9).map(v => M.ap(m, v)), r0, r1, mat, o);
  // tilt towards the viewer cannot hide the eyes: always two hot pixels inside a dark slit
  function eyes(F, h, y, u, m, w = 1.6, r = 0.6) { for (const s of [1, -1]) F.ell(h, [w * s, y, u], [r, 0.4, r * 0.7], m, { bias: 1.9, tone: 4, keep: 1 }); }
  const slit = (F, h, rx, ry, u, w = 0.7, a = 1) => F.path(ring(rx, ry, q => u + Math.abs(q) * 0.5, -a, a, 10).map(q => M.ap(h, q)), w, w * 0.8, 'void', { bias: 1, tone: 0, keep: 1 });

  // ---------- cloth ----------
  function cloth(F, g, mat, out, seed, o = {}) { const H = g.length - 1, W = g[0].length - 1, end = []; for (let j = 0; j < W; j++) end.push(H - Math.floor(h2(j, 3, seed) * (o.tear || 0))); F.sheet(g, mat, { out, inner: o.inner || mat, cell: (i, j) => i >= end[j] ? { skip: true } : o.trim && i >= end[j] - 1 ? { mat: o.trim } : { shift: (o.fold || 0) * sin(j * 1.9 + seed + i * 0.12) * Math.min(1, i / 3) } }); }
  const cape = (F, J, mat, o = {}) => cloth(F, Rig.cape(J, { len: 16, w: 5, rows: 9, cols: 8, spread: 1.55, back: -1.2, ...o }), mat, M.dir(J.chest, [0, -1, 0.15]), o.seed || 5, { tear: 3.6, fold: 1.6, inner: 'black', ...o });
  // hanging panel in front (side 1) or behind (side -1)
  function panel(F, J, mat, w, len, side, seed, o = {}) {
    const p = J.p, n = 7, m = 5, g = []; for (let i = 0; i <= n; i++) { const k = i / n, r = []; for (let j = 0; j <= m; j++) { const c = j / m * 2 - 1, a = M.ap(J.pelvis, [c * w * (1 + k * (o.flare || 0.15)) + (o.x || 0), side * ((o.d || 3.6) - c * c * 0.5) + sin(j * 2.1 + seed) * 0.3 * k, 0.6]); const q = V.add(a, M.dir(p.tuck ? J.pelvis : M.id(), [sin(p.ph - i * 0.6) * k * (0.3 + p.wave) * 0.8 + (o.x || 0) * k * 0.25, side * k * 1.3 - p.flow * k * len * (side > 0 ? 0.1 : 0.6), -len * k + p.flow * k * (side > 0 ? 0 : 2)])); q[2] = Math.max(0.5, q[2]); r.push(q); } g.push(r); }
    cloth(F, g, mat, M.dir(J.pelvis, [0, side, 0.2]), seed, { tear: 2, fold: 0.9, ...o }); return g;
  }
  const onCloth = (g, i, j) => { const a = Math.min(g.length - 2, Math.max(0, Math.floor(i))), b = Math.min(g[0].length - 2, Math.max(0, Math.floor(j))), u = i - a, v = j - b; return V.lerp(V.lerp(g[a][b], g[a][b + 1], v), V.lerp(g[a + 1][b], g[a + 1][b + 1], v), u); };
  function skirt(F, J, k, len, o = {}) { const b = M.mul(M.at(J.pelvis, [0, 0, 1.6]), M.pitch(J.p.lean * 0.25)); F.lathe(b, [[0, 3.8, 3.3], [-len * 0.5, 4.7, 4.3], [-len, 5.2 + (o.flare || 0), 4.8 + (o.flare || 0)]], k, { folds: o.folds || 7, ridge: o.ridge || 0.07, seg: 28, cap: false }); }
  function robe(F, J, mat, o = {}) { const p = J.p, len = o.len || (J.pelvis.t[2] + 1), w = o.w || 1, g = [], n = 7, seg = 28; for (let i = 0; i <= n; i++) { const k = i / n, r = []; for (let j = 0; j <= seg; j++) { const a = j / seg * 2 * PI, fold = 1 + 0.1 * k * cos(a * 7 + p.ph * 0.25), R = (3.7 + k * (o.flare || 3.2)) * w * fold; r.push([J.pelvis.t[0] + sin(a) * R + sin(p.ph - i * 0.6) * k * 0.7 * (0.4 + p.wave), J.pelvis.t[1] + cos(a) * R * 0.92 - p.flow * k * k * 5, Math.max(0.3 + (o.hover || 0), J.pelvis.t[2] + 2 - (len + 1) * k + (o.rag && i === n ? 2 * Math.abs(sin(a * 5.5)) : 0))]); } g.push(r); } F.sheet(g, mat, { axis: g.map((r, i) => [J.pelvis.t[0], J.pelvis.t[1], r[0][2]]), inner: 'void', cell: (i, j) => o.trim && i === n - 1 ? { mat: o.trim } : { shift: (o.fold === undefined ? 1.1 : o.fold) * sin(j * 1.6) * i / n } }); }
  // torn strips hanging from a ring around a bone
  const tatters = (F, m, rx, ry, u, len, mat, n, a0 = 0, a1 = 2 * PI, seed = 7) => { for (let k = 0; k < n; k++) { const a = a0 + (a1 - a0) * k / Math.max(1, n - (a1 - a0 > 6 ? 0 : 1)), l = len * (0.5 + h2(k, 2, seed) * 0.8); F.path([M.ap(m, [sin(a) * rx, cos(a) * ry, u]), M.ap(m, [sin(a) * (rx + 0.5), cos(a) * (ry + 0.5), u - l])], 1.1, 0.2, mat, { shift: (k % 2) * -0.6 }); } };

  // ---------- armour ----------
  function legs(F, J, k, o = {}) {
    const g = o.g || 1, t = J.toe; for (const s of ['R', 'L']) {
      const a = J['hp' + s], n = J['kn' + s], f = J['ft' + s], boot = k.boot || k.metal, shin = k.greave || boot; F.limb(a, n, [[0, 2.3 * g], [0.5, 2.2 * g], [1, 1.7 * g]], k.cloth); if (!k.light) F.limb(V.lerp(a, n, 0.12), V.lerp(a, n, 0.9), [[0, 2.35 * g], [0.5, 2.4 * g], [1, 1.85 * g]], k.metal, { cap: false, shift: -0.2 });
      F.limb(n, f, [[0, 1.7 * g], [0.32, 1.95 * g], [0.8, 1.5 * g], [1, 1.4 * g]], shin); const kn = k.knee || k.metal; F.ell(M.at(M.id(), V.add(n, V.mul(t, 0.5))), [0, 0, 0], [1.7 * g, 1.65 * g, 1.6 * g], kn, { shift: 0.15 });
      if (!k.light) F.path([V.add(n, V.add(V.mul(t, 1.1 * g), [0, 0, -1.2])), V.add(n, V.add(V.mul(t, 1.8 * g), [0, 0, 0.2])), V.add(n, V.add(V.mul(t, 1.8 * g), [0, 0, 2 * g]))], 1 * g, 0.2, kn, { bias: 0.5, shift: 0.7 });
      F.limb(V.add(f, V.add(V.mul(t, -1.3), [0, 0, 0.1])), V.add(f, V.add(V.mul(t, (o.toe || 3.2) * g), [0, 0, -0.5])), [[0, 1.1 * g], [0.25, 1.55 * g, 1.45 * g], [0.65, 1.4 * g, 1.05 * g], [0.92, 0.85 * g, 0.55 * g], [1, 0.2, 0.2]], boot, { shift: -0.3 });
    }
  }
  // A hand is a palm, a block of curled fingers and a thumb. Gripping hands wrap around the weapon axis; free hands hang relaxed along the forearm
  function hand(F, J, s, mat, g = 1, axis = null) {
    const e = J['el' + s], w = J['ha' + s], d = V.norm(V.sub(w, e)), q = s === 'R' ? 1 : -1;
    if (axis) { const b = M.aim(w, axis, V.cross(axis, d)), side = V.dot(b.f, d) > 0 ? 1 : -1; F.ell(b, [0, -0.35 * side * g, 0], [1.25 * g, 1.2 * g, 1.5 * g], mat, { shift: -0.3 }); F.path([M.ap(b, [-1.1 * g, 0.7 * side * g, 0]), M.ap(b, [0, 1.25 * side * g, 0]), M.ap(b, [1.1 * g, 0.7 * side * g, 0])], 0.95 * g, 0.9 * g, mat, { shift: 0.4, bias: 0.4 }); return; }
    const inw = M.dir(J.trunk, [-q, 0.35, 0]), b = M.aim(w, d, inw); F.ell(b, [0, 0, 0.5 * g], [0.95 * g, 1.25 * g, 1.45 * g], mat, { shift: -0.2 }); F.path([M.ap(b, [0, 0, 1.5 * g]), M.ap(b, [0.35 * g, 0, 2.5 * g]), M.ap(b, [1.1 * g, 0, 3 * g])], 1.02 * g, 0.7 * g, mat, { shift: 0.1 }); F.path([M.ap(b, [0.5 * g, 0.8 * g, 0.4 * g]), M.ap(b, [1.2 * g, 1 * g, 1.7 * g])], 0.6 * g, 0.42 * g, mat, { shift: 0.5, bias: 0.3 });
  }
  function arms(F, J, k, o = {}) {
    const g = o.g || 1; for (const s of ['R', 'L']) {
      const a = J['sh' + s], e = J['el' + s], w = J['ha' + s], fore = k.glove || k.metal; F.limb(a, e, [[0, 1.8 * g], [0.5, 1.75 * g], [1, 1.45 * g]], k.sleeve); F.limb(e, V.lerp(e, w, 0.86), [[0, 1.5 * g], [0.35, 1.8 * g], [1, 1.4 * g]], fore); F.ell(M.at(M.id(), e), [0, 0, 0], [1.6 * g, 1.6 * g, 1.55 * g], k.light ? k.sleeve : fore, { shift: -0.2 });
      if (!k.light) F.limb(V.lerp(e, w, 0.6), V.lerp(e, w, 0.88), [[0, 1.45 * g], [1, 1.95 * g]], fore, { cap: false, shift: 0.2 }); if (k.cuff) F.limb(V.lerp(e, w, 0.8), V.lerp(e, w, 0.9), [[0, 1.95 * g], [1, 2.05 * g]], k.cuff, { cap: false });
      const held = o.free !== s && (s === 'R' || J.p.grip || o.both); hand(F, J, s, k.hand || 'iron', g, held ? J.wdir : null);
    }
  }
  // domed shoulder over softer lames
  function pauldron(F, J, s, r, mat, trim, n = 2) {
    const c = M.mul(M.at(J.chest, [s * (J.D.shW + 0.3), 0, J.D.torso + 0.3]), M.roll(s * 0.55)); for (let i = n; i >= 1; i--) { const u = -r * 0.32 - i * r * 0.42; F.lathe(M.at(c, [s * i * 0.12, 0, u]), [[-r * 0.3, r * (0.9 - i * 0.05)], [0, r * (0.96 - i * 0.05)], [r * 0.4, r * (0.86 - i * 0.05)]], mat, { cap: false, shift: -0.3 }); }
    F.lathe(c, [[-r * 0.42, r * 1.02], [0, r], [r * 0.38, r * 0.84], [r * 0.66, r * 0.52], [r * 0.8, 0.08]], mat, { cap: false }); if (trim) F.path(ring(r * 1.03, r * 1.03, -r * 0.36, 0, 2 * PI, 18).map(p => M.ap(c, p)), 0.34, 0.34, trim, { bias: 0.3 }); return c;
  }
  const spikes = (F, b, q, list, mat, o) => { for (const [p, r] of list) sweep(F, b, p.map(v => [v[0] * q, v[1], v[2]]), r, 0.12, mat, o); };
  function chest(F, J, mat, k = 1) { F.lathe(J.chest, [[-0.8, 3.7 * k, 3.2 * k], [1.6, 3.8 * k, 3.4 * k], [4.4, 5 * k, 4.2 * k, 0, 0.3], [6.4, 5.1 * k, 4.3 * k, 0, 0.3], [8, 4.2 * k, 3.6 * k], [9, 2.8 * k, 2.6 * k]], mat, { seg: 24 }); }
  function belt(F, J, mat, buckle, w = 4) { F.lathe(M.at(J.pelvis, [0, 0, 1]), [[0, w, w - 0.4], [1.5, w, w - 0.4]], mat, { seg: 22, cap: false }); if (buckle) F.ell(J.pelvis, [0, w - 0.2, 1.7], [1, 0.6, 0.95], buckle, { bias: 0.6 }); }
  const collar = (F, J, mat, k = 1) => F.lathe(M.at(J.chest, [0, 0.3, J.D.torso - 0.6]), [[-0.2, 4.1 * k, 3.7 * k], [0.8, 4 * k, 3.8 * k], [1.9, 3.3 * k, 3.4 * k], [2.8, 2.7 * k, 3 * k]], mat, { seg: 22, cap: false });
  const horns = (F, h, pts, r, mat = 'horn') => { for (const q of [1, -1]) { const k = curve(pts.map(v => [v[0] * q, v[1], v[2]]), 12).map(v => M.ap(h, v)); F.path(k, r, 0.15, mat); } };

  // ---------- helms ----------
  const visor = (F, h, mat) => { F.lathe(M.at(h, [0, 1.3, 0]), [[-2, 0.7, 1.8], [-0.5, 2.1, 3.2], [1.4, 2.8, 3.7], [2.7, 3, 3.5]], mat, { seg: 18, cap: false, shift: 0.4 }); F.path([[0, 5.1, 2.4], [0, 4.8, 0.4], [0, 3.5, -1.7]].map(q => M.ap(h, q)), 0.4, 0.34, mat, { bias: 0.7, tone: 4 }); };
  const HELM = {
    // pointed war helm; a torn hood pinned to the crown falls behind
    sallet(F, h, k, J) {
      const S = k.metal, C = k.cape, p = J.p; F.lathe(h, [[-0.8, 2.8, 3], [0.8, 3.6, 3.9], [3, 4.1, 4.4], [5.2, 3.9, 4.2], [7, 2.8, 3.2], [8.6, 1.2, 1.5], [9.8, 0.1, 0.1]], S, { seg: 24, shift: 0.2 }); visor(F, h, S); slit(F, h, 3.9, 4.6, 3.6, 0.75, 1.05); eyes(F, h, 4.6, 3.8, k.eye, 1.5); for (const q of [1, -1]) sweep(F, h, [[0, 4.9, 5.1], [2 * q, 4.2, 5.3], [4 * q, 1.4, 6.2]], 0.6, 0.5, S, { bias: 0.5, shift: 0.9 });
      F.ell(h, [0, -1.1, 3.6], [4.7, 4.6, 5.4], C, { clip: q => q[1] < 0.12, shift: -0.2 }); sweep(F, h, [[-4.4, -0.6, -0.6], [-4.7, -0.5, 3.6], [-3.2, -0.2, 7.3], [0, 0, 9], [3.2, -0.2, 7.3], [4.7, -0.5, 3.6], [4.4, -0.6, -0.6]], 0.6, 0.6, C, { shift: 0.7 });
      const g = [], w = [2.4, 3.6, 3.4, 2, 0.4]; for (let i = 0; i < 5; i++) { const y = -2.4 - i * 1.15 - p.flow * i * 0.5, z = 7.6 - i * 0.7 - i * i * 0.36 + p.flow * i * 0.4, x = sin(p.ph - i * 0.7) * 0.24 * i * (0.4 + p.wave); g.push([-1, -0.5, 0, 0.5, 1].map(q => M.ap(h, [x + q * w[i], y + Math.abs(q) * 1.4, z - Math.abs(q) * 1.2]))); } F.sheet(g, C, { out: M.dir(h, [0, -1, 0.7]), inner: C, cell: i => ({ shift: i > 2 ? 0.3 : 0 }) });
    },
    // flat-topped helm with a riveted cross
    great(F, h, k) {
      F.lathe(h, [[-2, 2.6, 3], [-0.6, 3.6, 4.2], [2.4, 4.4, 4.9], [7, 4.2, 4.7], [8.6, 3.3, 3.7]], k.metal, { seg: 20 }); F.lathe(h, [[8, 3.7, 4.1], [8.9, 3.4, 3.8]], k.trim, { cap: false }); slit(F, h, 4.4, 5, 4, 0.72, 1.1); eyes(F, h, 5, 4.2, k.eye, 1.6); F.path([[0, 4.9, 7.4], [0, 5.4, 3], [0, 4.4, -1.4]].map(q => M.ap(h, q)), 0.5, 0.42, k.trim, { bias: 0.8, keep: 1 }); sweep(F, h, [[-3.6, 3.4, 5.4], [0, 5.3, 5.3], [3.6, 3.4, 5.4]], 0.45, 0.45, k.trim, { bias: 0.7 }); for (const s of [1, -1]) F.ell(h, [2.1 * s, 4.6, 1.2], [0.5, 0.4, 0.8], 'void', { bias: 0.9, tone: 0, keep: 1 });
    },
    // deep cloth hood; only the eyes show
    hood(F, h, k) {
      const C = k.hood; F.ell(h, [0, 0.6, 3.6], [3.6, 3.8, 4.2], k.face || 'void', k.face ? {} : { tone: 0 }); F.ell(h, [0, -0.7, 4], [4.9, 5.2, 5.4], C, { inner: 'void', clip: q => q[1] < 0.3 || q[2] > 0.6 - (q[1] - 0.3) * 0.25 }); sweep(F, h, [[-4.3, 1.2, -0.6], [-4.7, 1.9, 3.4], [-2.9, 3.6, 7.2], [0, 4.8, 8.1], [2.9, 3.6, 7.2], [4.7, 1.9, 3.4], [4.3, 1.2, -0.6]], 0.85, 0.85, C, { shift: 0.7 }); sweep(F, h, [[0, -2, 8], [0, -4.6, 7], [0, -6.2, 4.4]], 2.2, 0.4, C); F.lathe(h, [[-2.6, 5.2, 4.8], [0, 4.2, 4.3]], C, { cap: false, folds: 5, ridge: 0.08 }); eyes(F, h, 4.4, 4, k.eye, 1.4);
    },
    // closed helm with swept horns
    horned(F, h, k) {
      F.lathe(h, [[-0.8, 2.8, 3], [0.8, 3.6, 3.9], [3, 4.2, 4.5], [5.4, 4, 4.3], [7.2, 2.7, 3.1], [8, 0.2, 0.2]], k.metal, { seg: 24 }); visor(F, h, k.metal); slit(F, h, 3.9, 4.6, 3.6, 0.8, 1); eyes(F, h, 4.6, 3.8, k.eye, 1.5, 0.66); horns(F, h, [[3.2, 0.4, 5.4], [6.2, 0.4, 5.8], [7.8, 0.6, 9], [6.6, 1.6, 13.4]], 1.5); sweep(F, h, [[-3.9, 1.6, 6], [0, 4.7, 5.5], [3.9, 1.6, 6]], 0.5, 0.5, k.trim, { bias: 0.5 });
    }
  };

  Object.assign(HELM, {
    // mail hood under an iron cap
    coif(F, h, k) {
      F.lathe(h, [[-2.8, 5, 4.6], [-0.6, 4.1, 4.3], [3, 4.3, 4.5], [5.4, 4, 4.3]], k.metal, { seg: 24, cap: false, folds: 12, ridge: 0.05, shift: -0.5 }); F.ell(h, [0, 1.7, 3.1], [2.8, 3.2, 3.1], 'void', { tone: 0 }); F.lathe(h, [[4.6, 4.6, 4.9], [6.4, 3.9, 4.2], [8, 2.2, 2.5], [8.8, 0.2, 0.2]], k.trim, { seg: 22 }); F.lathe(h, [[4.2, 5.4, 5.6], [5, 4.6, 4.9]], k.trim, { cap: false, shift: 0.6 }); eyes(F, h, 4.8, 3.4, k.eye, 1.4);
    },
    // plague doctor: wide hat, long beak, round glass eyes
    beak(F, h, k) {
      F.ell(h, [0, 0, 3.4], [4, 4.3, 4.6], k.hood); F.ell(h, [0, 1.2, 3.2], [3.2, 3.5, 3.6], k.metal); F.path([[0, 4, 3], [0, 7, 2], [0, 9.6, -0.4]].map(q => M.ap(h, q)), 2, 0.3, k.metal, { shift: 0.6 }); for (const q of [1, -1]) { F.ell(h, [1.9 * q, 4.2, 4], [1.25, 0.6, 1.2], k.trim, { bias: 0.6 }); F.ell(h, [1.9 * q, 4.8, 4], [0.75, 0.5, 0.75], k.eye, { bias: 1.6, tone: 3, keep: 1 }); } F.lathe(h, [[5.8, 7.6, 7.4], [6.6, 7.2, 7]], k.hood, { seg: 24, capMat: k.hood }); F.lathe(h, [[6.4, 4, 4.1], [10, 3.5, 3.6], [10.6, 2.8, 2.9]], k.hood, { seg: 20 }); F.lathe(h, [[6.8, 4.2, 4.3], [7.7, 4.1, 4.2]], k.trim, { seg: 20, cap: false }); F.lathe(h, [[-2.4, 4.8, 4.4], [0, 4, 4.1]], k.hood, { cap: false });
    },
    // candles melted onto the crown of a great helm
    candle(F, h, k) {
      F.lathe(h, [[-2, 2.6, 3], [-0.6, 3.6, 4.2], [2.4, 4.4, 4.9], [6.6, 4.1, 4.6], [8, 3, 3.4]], k.metal, { seg: 20 }); slit(F, h, 4.4, 5, 4, 0.72, 1.05); eyes(F, h, 5, 4.2, k.eye, 1.6); F.ell(h, [0, 0, 7.4], [3.9, 4.2, 1.5], 'ivory'); for (const [x, y, u] of [[-2.4, 3, 5.4], [0.8, 4, 5], [3.4, 1.6, 4.8]]) F.cap(M.ap(h, [x, y, 7.4]), M.ap(h, [x * 1.12, y * 1.1, u]), 0.8, 0.5, 'ivory', { bias: 0.5 }); for (const [x, y, l] of [[0, 0.4, 4.2], [-2.5, 0.2, 2.8], [2.5, 0.2, 3.2]]) { F.cap(M.ap(h, [x, y, 7.6]), M.ap(h, [x, y, 7.6 + l]), 1.05, 0.95, 'ivory', { shift: 0.4 }); F.cap(M.ap(h, [x, y, 8.8 + l]), M.ap(h, [x, y, 11.2 + l]), 1, 0.15, 'glowGold', { bias: 0.6 }); }
    },
    // open war helm under a crown with broken points
    crown(F, h, k) {
      F.lathe(h, [[-0.8, 2.8, 3], [0.8, 3.6, 3.9], [3, 4.1, 4.4], [5.4, 3.9, 4.2], [7.4, 2.4, 2.8], [8, 0.2, 0.2]], k.metal, { seg: 24 }); visor(F, h, k.metal); slit(F, h, 3.9, 4.6, 3.6, 0.8, 1); eyes(F, h, 4.6, 3.8, k.eye, 1.5, 0.66); F.lathe(h, [[5.2, 4.5, 4.8], [7.2, 4.7, 5]], k.trim, { seg: 24, cap: false, inner: 'void' }); for (let i = 0; i < 8; i++) { const a = i / 8 * 2 * PI + 0.2, l = [4.6, 1.4, 4.2, 3.2, 0.8, 4.4, 2, 3.8][i]; F.cap(M.ap(h, [sin(a) * 4.6, cos(a) * 4.9, 6.8]), M.ap(h, [sin(a) * 5, cos(a) * 5.3, 7.2 + l]), 1.05, 0.3, k.trim, { shift: 0.4 }); } F.ell(h, [0, 5.1, 6.2], [0.8, 0.6, 0.8], 'glowRed', { bias: 1 });
    }
  });

  // ---------- outfits ----------
  const SETS = {
    plate: { metal: 'steel', trim: 'bronze', cloth: 'iron', sleeve: 'iron', hand: 'iron', cape: 'navy', eye: 'glowGold' },
    dark: { metal: 'dark', trim: 'iron', cloth: 'black', sleeve: 'black', hand: 'black', cape: 'black', eye: 'glowCyan' },
    blood: { metal: 'blood', trim: 'gold', cloth: 'black', sleeve: 'black', hand: 'black', cape: 'crimson', eye: 'glowRed' },
    leather: { metal: 'leather', trim: 'bronze', cloth: 'black', sleeve: 'moss', hand: 'leather', cape: 'moss', eye: 'glowGold', light: true },
    gilded: { metal: 'gold', trim: 'ivory', cloth: 'leather', sleeve: 'leather', hand: 'bronze', cape: 'ivory', eye: 'glowGold' },
    abyss: { metal: 'obsidian', trim: 'gold', cloth: 'black', sleeve: 'black', hand: 'obsidian', cape: 'violet', eye: 'glowViolet' },
    gambeson: { metal: 'bone', trim: 'leather', cloth: 'leather', sleeve: 'bone', hand: 'leather', cape: 'leather', eye: 'glowGold', light: true },
    drowned: { metal: 'pale', trim: 'bronze', cloth: 'moss', sleeve: 'iron', hand: 'iron', cape: 'pale', eye: 'glowCyan' },
    thorn: { metal: 'iron', trim: 'wood', cloth: 'moss', sleeve: 'black', hand: 'iron', cape: 'moss', eye: 'glowGreen' },
    blackknight: { metal: 'dark', trim: 'blood', cloth: 'black', sleeve: 'black', hand: 'dark', cape: 'crimson', eye: 'glowRed' },
    nightfall: { metal: DN.matFrom('#2a3558', 'metal', 0.1), trim: 'steel', cloth: 'black', sleeve: 'black', hand: 'obsidian', cape: 'black', eye: 'glowWhite' },
    mail: { metal: 'iron', trim: 'steel', cape: 'leather', eye: 'glowGold' }, plague: { metal: 'bone', trim: 'bronze', cape: 'black', eye: 'glowGreen' }, wax: { metal: 'bronze', trim: 'iron', cape: 'ivory', eye: 'glowGold' }, fallen: { metal: 'dark', trim: 'gold', cape: 'crimson', eye: 'glowRed' },
    bonewalk: { metal: 'bone' }, hunter: { metal: 'moss', light: true }, ember: { metal: 'iron' }, frost: { metal: 'pale' }
  };
  // What makes a suit more than a recoloured one: drawn over the shared plate
  const DECK = {
    gambeson(F, J) { const c = J.chest; for (const x of [-3, -1, 1, 3]) line(F, c, [[x, 4 - Math.abs(x) * 0.3, 7], [x, 4.7 - Math.abs(x) * 0.25, 4], [x * 0.9, 3.8 - Math.abs(x) * 0.2, 0.4]], 0.34, 'leather', { tone: 1 }); skirt(F, J, 'bone', 5, { folds: 9, ridge: 0.09 }); sweep(F, c, [[4.2, 2, 7], [0.6, 4.7, 4.4], [-3.6, 3, 1]], 0.7, 0.7, 'crimson', { bias: 0.8 }); },
    drowned(F, J) { const c = J.chest; for (const q of [1, -1]) sweep(F, c, [[4.6 * q, 1.4, 7.8], [1.4 * q, 4.6, 5.2], [-3 * q, 3.6, 1.6]], 0.75, 0.75, 'iron', { bias: 0.8, shift: 0.6 }); for (const [x, y, u, r] of [[0, 4.9, 4.2, 1.3], [-3.4, 3.4, 5.8, 0.9], [2.9, 3.8, 2.6, 0.8]]) F.ell(c, [x, y, u], [r, r * 0.7, r], 'bronze', { bias: 0.9 }); tatters(F, J.pelvis, 4.6, 4.2, 0.6, 6, 'moss', 9); },
    thorn(F, J, A, pads) { const c = J.chest; for (const [q, b] of [[1, pads[0]], [-1, pads[1]]]) spikes(F, b, q, [[[[0.6, 0.8, 1.6], [2.6, 1, 3.6], [3.2, 0.6, 6.4]], 1.15], [[[2, -0.6, 0.6], [4.6, -0.8, 1.6], [6, -0.6, 3.8]], 1], [[[0.4, 2, 0.6], [1.4, 4, 1.6], [1.8, 5, 3.4]], 0.9]], 'wood', { shift: 0.7 }); sweep(F, c, [[-4.6, 1.6, 7], [-1, 4.7, 5.8], [2.2, 4.7, 3.4], [-1.6, 4.3, 1.2]], 0.8, 0.6, 'wood', { bias: 0.8, shift: 0.5 }); for (const [x, u] of [[-2.4, 6], [1.4, 4.2], [0, 1.8]]) F.cap(M.ap(c, [x, 4.6, u]), M.ap(c, [x + 0.7, 6.6, u + 1.1]), 0.6, 0.1, 'bone', { bias: 0.6 }); },
    // scorched plate that still burns inside; tall shoulder guards
    blackknight(F, J, A, pads) { const c = J.chest; for (const [q, b] of [[1, pads[0]], [-1, pads[1]]]) { F.path([[2 * q, 2.6, -0.4], [2.7 * q, 1.2, 3.2], [2.7 * q, -1.4, 3.8], [1.6 * q, -3, 1.6]].map(p => M.ap(b, p)), 1.1, 0.9, 'dark', { shift: 0.9 }); F.path([[-0.4 * q, 3.1, -0.2], [1.6 * q, 2.8, -0.6]].map(p => M.ap(b, p)), 0.45, 0.35, 'glowRed', { bias: 1, tone: 2, keep: 1 }); } line(F, c, [[0, 4.8, 7], [-0.8, 5, 5], [0.7, 4.9, 3.4], [-0.2, 4.2, 1.2]], 0.55, 'glowRed', { bias: 1.1, tone: 2 }); line(F, c, [[0.7, 4.9, 5], [2.6, 4.2, 6]], 0.4, 'glowRed', { bias: 1.1, tone: 1 }); },
    // a moonless night: feathered collar, a thin moon on the breast, stars in the cloak
    nightfall(F, J, A, pads) { const c = J.chest, T = J.D.torso; for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.42 + PI, l = 4.8 - Math.abs(i - 4) * 0.35; F.path([M.ap(c, [sin(a) * 3.8, cos(a) * 3.6, T]), M.ap(c, [sin(a) * 5.4, cos(a) * 5, T + l * 0.6]), M.ap(c, [sin(a) * 6.4, cos(a) * 6, T + l])], 1.25, 0.2, 'black', { shift: i % 2 ? 0.8 : -0.2 }); } F.path(Array.from({ length: 8 }, (_, i) => { const a = 0.7 + i / 7 * 3.9; return M.ap(c, [cos(a) * 2, 4.9, 4.7 + sin(a) * 2]); }), 0.35, 0.5, 'glowWhite', { bias: 1.1, tone: 3, keep: 1 }); for (const b of pads) for (const [x, u] of [[-1, 0.4], [1.2, -0.6]]) F.ell(b, [x, 2.8, u], [0.35, 0.35, 0.35], 'glowBlue', { bias: 1.4, tone: 4, keep: 1 }); }
  };
  const SOLE = {
    bonewalk(F, J) { for (const s of ['R', 'L']) for (const k of [0.3, 0.55, 0.8]) F.ell(M.at(M.id(), V.add(V.lerp(J['kn' + s], J['ft' + s], k), V.mul(J.toe, 1.5))), [0, 0, 0], [1.3, 0.7, 0.55], 'bone', { bias: 0.5, shift: 1 }); },
    hunter(F, J) { for (const s of ['R', 'L']) { const a = J['kn' + s], b = J['ft' + s]; F.limb(V.lerp(a, b, 0.12), V.lerp(a, b, 0.38), [[0, 2.5], [1, 2]], 'leather', { cap: false, shift: 0.4 }); F.limb(V.lerp(a, b, 0.7), V.lerp(a, b, 0.8), [[0, 1.8], [1, 1.8]], 'bronze', { cap: false }); } },
    ember(F, J) { for (const s of ['R', 'L']) { const f = J['ft' + s], t = J.toe; F.cap(V.add(f, V.add(V.mul(t, -1.2), [0, 0, -0.6])), V.add(f, V.add(V.mul(t, 2.8), [0, 0, -0.7])), 0.75, 0.6, 'glowRed', { tone: 3, bias: 0.8, keep: 1 }); F.cap(V.add(V.lerp(J['kn' + s], f, 0.3), V.mul(t, 1.7)), V.add(V.lerp(J['kn' + s], f, 0.8), V.mul(t, 1.4)), 0.45, 0.3, 'glowRed', { tone: 2, bias: 0.9, keep: 1 }); } },
    frost(F, J) { for (const s of ['R', 'L']) { const p = V.lerp(J['kn' + s], J['ft' + s], 0.35), o = V.mul(M.id().r, s === 'R' ? 1 : -1); for (const [k, l] of [[0, 4], [1.6, 3], [3, 2.2]]) { const q = V.add(p, V.add(V.mul(o, 1.3), [0, 0, -k])); F.cap(q, V.add(q, V.add(V.mul(o, l * 0.55), [0, -0.4, l * 0.8])), 0.95, 0.1, 'glowBlue', { tone: 2 }); } } }
  };

  function wield(F, J, look, side = 'R', dir = J.wdir) { if (!look) return; const b = WA.frame(F, J['ha' + side], dir, ['pistol', 'rifle', 'cannon', 'crossbow', 'ballista'].includes(look.style) ? [0, 0, 1] : ['scythe', 'kingblade'].includes(look.style) ? [1, 0.8, -0.2] : ['axe', 'bow', 'cleavers', 'katana', 'warpick', 'claws', 'harp', 'twinflame', 'fangaxe'].includes(look.style) ? [0, 1, -0.4] : null); WA.draw(F, b, look.style === 'crossbow' || look.style === 'ballista' ? { ...look, _side: V.norm(V.cross(dir, [0, 0, 1])) } : look); }

  const OUTFIT = {
    knight(F, J, g) {
      const A = SETS[g.armor] || SETS.plate, H = SETS[g.helmSet] || A, B = SETS[g.boots] || (DN.MAT[g.boots] ? { metal: g.boots } : A), c = J.chest, pv = J.pelvis, D = J.D, C = A.cape, S = A.metal, free = g.flask ? 'L' : null, pads = [];
      cape(F, J, C, { len: A.light ? 12 : 16.5, rows: 10, cols: 10, back: -1.3, tear: 4.6, fold: 1.8 }); legs(F, J, { ...A, metal: B.metal, light: B.light }, { g: 0.92 });
      F.lathe(M.at(pv, [0, 0, 1.2]), [[0, 3.9, 3.4], [-2, 4.6, 4], [-4, 5, 4.5]], A.cloth, { seg: 24, cap: false }); if (!A.light) for (const q of [1, -1]) F.lathe(M.mul(M.at(pv, [q * 3.5, 0.9, 0.4]), M.roll(-q * 0.25)), [[-4.4, 0.4, 0.7], [-3, 1.6, 2.4], [0.6, 1.3, 2.2]], S, { cap: false });
      panel(F, J, C, 1.9, 8.6, 1, 11, { d: 4.5, tear: 3, fold: 1.1 }); panel(F, J, C, 2.8, 8, -1, 14, { d: 4, tear: 3 }); chest(F, J, S); sweep(F, c, [[-4.2, 2.6, 4], [0, 4.6, 2.6], [4.2, 2.6, 4]], 0.4, 0.4, A.trim, { bias: 0.7, tone: 3 }); belt(F, J, 'leather', A.trim);
      if (A.light) sweep(F, c, [[-4.4, 1.6, 7.6], [0, 4.7, 5], [3.6, 3, 1]], 0.65, 0.65, 'black', { bias: 0.6 }); arms(F, J, { ...A, glove: S }, { g: 0.95, free }); if (A.light) for (const q of [1, -1]) F.ell(c, [q * (D.shW + 0.2), 0, D.torso + 0.2], [2.5, 2.6, 2], S);
      else { pads[0] = pauldron(F, J, 1, 3.2, S, A.trim, 2); const b = pads[1] = pauldron(F, J, -1, 3.3, S, A.trim, 2); tatters(F, b, 2.8, 2.8, -1.4, 2.8, C, 5, -2.6, -0.1, 9); } collar(F, J, C); tatters(F, c, 4, 4.3, D.torso - 0.9, 1.3, C, 6, -1.4, 1.4, 7);
      if (DECK[g.armor]) DECK[g.armor](F, J, A, pads); if (SOLE[g.boots]) SOLE[g.boots](F, J);
      const s = { ...H, cape: C, hood: H.cape }; (HELM[g.helm] || HELM.sallet)(F, J.head, s, J); if (g.flask) { const b = M.aim(J.haL, M.dir(J.head, [0, -0.5, 1]), J.head.r); F.ell(b, [0, 0, 1.4], [1.6, 1.6, 1.7], 'blood', { bias: 1 }); F.cap(M.ap(b, [0, 0, 2.6]), M.ap(b, [0, 0, 4]), 0.6, 0.6, 'bone', { bias: 1 }); } wield(F, J, g.weapon);
      if (!g.flask && g.weapon && ['cleavers', 'claws', 'twinflame'].includes(g.weapon.style)) wield(F, J, { ...g.weapon, off: true }, 'L', V.norm(V.add(J.wdir, M.dir(J.chest, [-0.9, 0, 0]))));
    },
    // Drowned legionary: corroded bronze over mail, a broken crest, a black iron tower shield
    shieldbearer(F, J, g) {
      const s = { metal: 'bronze', cloth: 'iron', sleeve: 'iron', glove: 'bronze', boot: 'iron', greave: 'bronze', hand: 'iron' }, h = J.head; cape(F, J, g.cloth || 'moss', { len: 12, rows: 7, tear: 4 }); legs(F, J, s, { g: 0.98 }); skirt(F, J, 'leather', 5.4, { folds: 8, ridge: 0.1 }); chest(F, J, 'bronze', 1.05); belt(F, J, 'leather', 'iron', 4.2); arms(F, J, s, { both: true }); pauldron(F, J, 1, 3.4, 'iron', 'bronze', 2); pauldron(F, J, -1, 3.4, 'iron', 'bronze', 2); collar(F, J, g.cloth || 'moss');
      F.lathe(h, [[-1.6, 3, 3.2], [0.6, 4.2, 4.5], [4, 4.7, 5], [6.6, 4, 4.4], [8.6, 2.2, 2.6], [9.2, 0.2, 0.2]], 'bronze', { seg: 24 }); F.lathe(h, [[-2.8, 4.7, 4.5], [-0.4, 4.3, 4.6]], 'bronze', { cap: false, clip: 0, shift: -0.4 }); slit(F, h, 4.4, 5, 3.6, 0.8, 0.95); F.path([[0, 5.2, 3], [0, 5, 0.4], [0, 4.6, -1.4]].map(q => M.ap(h, q)), 0.65, 0.6, 'void', { bias: 0.9, tone: 0, keep: 1 }); eyes(F, h, 5, 3.8, g.eye, 1.7, 0.66);
      sweep(F, h, [[0, 3.8, 8.6], [0, 0.6, 11.2], [0, -4, 9.6], [0, -6.4, 5]], 1.3, 0.8, 'crimson'); wield(F, J, { style: 'spear', bladeColor: '#7d7a70', trim: 'iron' }); shield(F, J);
    },
    // Hooded hunter wrapped in a torn cloak
    marksman(F, J, g) {
      const C = g.cloth || 'moss', s = { metal: 'leather', cloth: 'black', sleeve: 'black', glove: 'leather', boot: 'leather', hood: C, eye: g.eye, light: true, hand: 'leather' }, c = J.chest; cape(F, J, C, { len: 13, w: 4.6, rows: 8, tear: 5 }); legs(F, J, s, { g: 0.86 }); skirt(F, J, C, 5.6, { folds: 5, ridge: 0.1 }); chest(F, J, 'leather', 0.86); sweep(F, c, [[3.8, 2, 7.8], [0.4, 3.9, 4.6], [-3, 2.8, 1]], 0.65, 0.65, 'black', { bias: 0.6 }); belt(F, J, 'black', 'iron', 3.6); arms(F, J, s, { g: 0.88 });
      F.cap(M.ap(c, [-3.2, -4, 0.6]), M.ap(c, [1.8, -4.4, 8.4]), 1.6, 1.9, 'leather'); for (let i = 0; i < 3; i++) F.cap(M.ap(c, [1.2 + i * 0.9, -4.4 - (i % 2), 8]), M.ap(c, [2.4 + i, -4.6 - (i % 2), 11.2]), 0.6, 0.6, i % 2 ? 'bone' : 'iron'); collar(F, J, C, 1.05); tatters(F, c, 4.4, 4.2, J.D.torso - 0.4, 2.6, C, 9); HELM.hood(F, J.head, s); wield(F, J, { style: 'crossbow', bladeColor: '#5b6470', accentColor: g.glow });
    },
    // Faceless priest: heavy robe, bone mask, tall split hood
    acolyte(F, J, g) {
      const C = g.cloth || 'violet', c = J.chest, h = J.head; robe(F, J, C, { flare: 3, rag: true }); panel(F, J, 'ivory', 1.5, 9.4, 1, 23, { d: 4.6, tear: 2 }); F.lathe(c, [[-1, 3.6, 3.2], [3, 4, 3.5], [6.4, 4.5, 3.8], [8.6, 2.8, 2.6]], C); belt(F, J, 'bronze', null, 3.8); arms(F, J, { sleeve: C, glove: C, hand: 'pale', cuff: 'bronze', light: true }, { g: 1.05 });
      F.lathe(M.at(c, [0, 0, 5.8]), [[0, 6.2, 4.9], [2.8, 3.4, 3.2]], 'black', { cap: false, folds: 8, ridge: 0.05 }); tatters(F, c, 6, 4.8, 6.2, 2.4, 'black', 10); F.ell(h, [0, -0.6, 3.8], [4.6, 4.9, 5], C); F.lathe(h, [[6, 4.3, 4.6], [9.6, 3.6, 3.4], [13, 2, 1.6], [15.6, 0.2, 0.2]], C, { seg: 18 }); F.ell(h, [0, 1.5, 3.2], [3.4, 3.7, 4.2], 'bone', { shift: 1.6 }); for (const q of [1, -1]) F.ell(h, [1.5 * q, 4.9, 3.8], [0.95, 0.5, 0.8], 'void', { bias: 0.8, tone: 0, keep: 1 }); eyes(F, h, 5, 3.8, g.eye, 1.5, 0.56); sweep(F, h, [[-3.8, 1.8, 1], [-3.8, 2.4, 5], [0, 4.2, 7.8], [3.8, 2.4, 5], [3.8, 1.8, 1]], 0.7, 0.7, C, { bias: 0.4, shift: 0.7 }); line(F, h, [[0, 4.5, 6.6], [0, 5, 0.6]], 0.34, 'void', { tone: 0, bias: 0.8 }); wield(F, J, { style: 'staff', accentColor: g.glow, trim: 'bronze' });
    },
    // Raider: scarred leather, one iron shoulder, horned bone mask, a cleaver in each hand
    raider(F, J, g) {
      const s = { metal: 'leather', cloth: 'black', boot: 'leather', sleeve: 'flesh', glove: 'black', hand: 'leather', light: true }, c = J.chest, h = J.head; legs(F, J, s, { g: 1 }); skirt(F, J, 'crimson', 5.4, { folds: 5, ridge: 0.14 }); panel(F, J, 'crimson', 2.2, 8, 1, 17, { d: 4.6, tear: 3 }); panel(F, J, 'black', 2.8, 8, -1, 19, { tear: 3 }); chest(F, J, 'leather', 1.05); sweep(F, c, [[-4.6, 1.6, 8], [0, 4.8, 5], [4, 3, 1]], 0.9, 0.9, 'black', { bias: 0.6 }); belt(F, J, 'black', 'bone', 4.2); arms(F, J, s, { g: 1.08, both: true });
      const b = pauldron(F, J, 1, 3.5, 'iron', null, 2); for (const [a, l] of [[0, 3.6], [1, 2.8]]) F.path([M.ap(b, [a * 1.6, 0, 2.2 - a]), M.ap(b, [a * 1.6 + 1.6 + a, 0, 2.2 - a + l])], 0.95, 0.15, 'bone'); collar(F, J, 'crimson'); tatters(F, c, 4.4, 4, J.D.torso - 0.4, 2.2, 'crimson', 9);
      F.ell(h, [0, -0.6, 4], [4.4, 4.7, 4.8], 'black'); F.lathe(M.at(h, [0, 0.8, 0]), [[-1.4, 1.4, 2.8], [0.6, 2.8, 4], [4, 4, 4.4], [6.8, 3, 3.6], [8, 0.4, 0.6]], 'bone', { seg: 20, shift: 0.8 }); for (const q of [1, -1]) F.ell(h, [1.75 * q, 4.7, 4], [1.15, 0.6, 0.85], 'void', { bias: 0.8, tone: 0, keep: 1 }); eyes(F, h, 5, 4, g.eye, 1.75, 0.62); line(F, h, [[0, 5.2, 1.4], [0, 4.6, -0.2]], 0.5, 'void', { tone: 0, bias: 0.8 }); horns(F, h, [[3, 1, 6.4], [5.4, 1.4, 7.4], [6.2, 2.6, 10.8]], 1.2, 'horn');
      const k = { style: 'cleavers', bladeColor: '#6e6a68' }; wield(F, J, k); wield(F, J, k, 'L', V.norm(V.add(J.wdir, M.dir(c, [-0.9, 0, 0]))));
    },
    // Black knight with swept horns and a two-handed axe
    elite(F, J, g) {
      const s = { metal: 'obsidian', trim: 'gold', cloth: 'black', sleeve: 'black', hand: 'obsidian', eye: g.eye }, c = J.chest; cape(F, J, 'violet', { len: 17, w: 5.6, rows: 10, back: -1.6 }); legs(F, J, s, { g: 1.08, toe: 3.6 }); skirt(F, J, 'black', 5.4, { folds: 6, ridge: 0.1 }); for (const q of [1, -1]) F.lathe(M.mul(M.at(J.pelvis, [q * 3.8, 1, 0.6]), M.roll(-q * 0.28)), [[-5.4, 0.4, 0.7], [-3.4, 1.8, 2.5], [0.6, 1.5, 2.3]], 'obsidian', { cap: false }); panel(F, J, 'violet', 2, 9.6, 1, 27, { d: 4.8, tear: 3 }); chest(F, J, 'obsidian', 1.12); belt(F, J, 'leather', 'gold', 4.3);
      F.path([[0, 5, 8], [0, 5.4, 5.4]].map(v => M.ap(c, v)), 0.2, 0.9, g.eye, { bias: 1, tone: 3, keep: 1 }); F.path([[0, 5.4, 5.4], [0, 4.8, 3.2]].map(v => M.ap(c, v)), 0.9, 0.15, g.eye, { bias: 1, tone: 3, keep: 1 }); arms(F, J, s, { g: 1.1 }); for (const q of [1, -1]) spikes(F, pauldron(F, J, q, 3.9, 'obsidian', 'gold', 2), q, [[[[-0.6, 1, 2.8], [2.2, 0.4, 3.2], [5.2, -0.6, 6]], 1.35]], 'obsidian', { shift: 0.5, bias: 0.3 }); collar(F, J, 'violet'); HELM.horned(F, J.head, s); wield(F, J, { style: 'greataxe', bladeColor: '#5d5a72', accentColor: g.glow });
    },
    // Wandering merchant bent under an enormous pack, lantern on a crook
    merchant(F, J, g) {
      const C = 'moss', c = J.chest, s = { sleeve: C, glove: C, hand: 'leather', cuff: 'bronze', light: true }; robe(F, J, C, { flare: 2.4, rag: true }); panel(F, J, 'leather', 2.6, 7.4, 1, 31, { d: 4.6 }); F.lathe(c, [[-1, 3.8, 3.4], [3, 4.4, 3.8], [6.4, 4.7, 4], [8.6, 2.8, 2.6]], C); belt(F, J, 'leather', 'gold', 4); arms(F, J, s);
      F.ell(c, [0, -7.4, 5.4], [6.6, 4.8, 7.4], 'leather'); F.cap(M.ap(c, [-5.8, -7.4, 13]), M.ap(c, [5.8, -7.4, 13]), 2, 2, 'crimson'); for (const x of [-2.8, 2.8]) sweep(F, c, [[x, -3, 11], [x, -10, 13], [x, -12.6, 6], [x, -10, -0.6]], 0.6, 0.6, 'black', { bias: 0.6 }); F.ell(c, [6.6, -6.6, 4.4], [2.2, 2.3, 2.8], 'clay'); F.lathe(M.at(c, [6.6, -6.6, 6.6]), [[0, 1.2], [1.4, 1.4]], 'clay');
      const l = M.ap(c, [-6.2, -4, 14.4]), sw = sin(J.p.ph) * 0.6, L = V.add(l, [-1.8 + sw, 1.8, -4.4]), id = M.at(M.id(), L); F.path([M.ap(c, [-4, -7, 7]), l, V.add(l, [-1.4, 1.2, 1]), V.add(l, [-1.8 + sw * 0.5, 1.7, -0.6]), V.add(L, [0, 0, 2.4])], 0.65, 0.4, 'wood'); F.ell(id, [0, 0, 0], [1.7, 1.7, 2.1], 'glowGold'); F.lathe(M.at(id, [0, 0, 1.6]), [[0, 2.1], [1.4, 0.3]], 'bronze'); F.lathe(M.at(id, [0, 0, -2.4]), [[0, 1.8], [0.8, 2]], 'bronze'); HELM.hood(F, J.head, { hood: C, eye: 'glowGold' });
    },

    // Floor 1: a hunched keeper with a tombstone chained to the back and a funeral bell on a pole
    gravekeeper(F, J, g) {
      const e = g.eye, c = J.chest, h = J.head, D = J.D, C = 'moss', s = { metal: 'iron', cloth: 'black', sleeve: 'black', glove: 'iron', hand: 'iron' }; cape(F, J, C, { len: 17, w: 6.6, rows: 10, cols: 12, tear: 5, spread: 1.5, back: -1 }); legs(F, J, s, { g: 1.14, toe: 3.8 }); robe(F, J, C, { len: 7, flare: 2.6, w: 1.1, rag: true }); panel(F, J, 'black', 2.6, 9.6, 1, 43, { d: 5.4, tear: 3 });
      F.lathe(c, [[-0.8, 4.2, 3.6], [2, 4.4, 3.8], [5, 5.8, 4.7, 0, 0.3], [7.4, 5.9, 4.7, 0, 0.2], [9.4, 3.6, 3.2]], 'iron', { seg: 26 }); F.path(ring(2.6, 5.1, a => 4.6 + 2.2 * cos(a * 2), -0.6, 0.6, 6).map(v => M.ap(c, v)), 1.5, 1.5, 'void', { bias: 0.4, tone: 0 }); F.ell(c, [0, 5, 5.6], [1.5, 1, 1.9], e, { bias: 0.9, keep: 1 }); for (const x of [-1.2, 1.2]) line(F, c, [[x, 5.4, 8], [x, 5.8, 5.6], [x, 5.2, 3]], 0.42, 'iron', { bias: 2, tone: 3 });
      const T = M.mul(M.at(c, [0, -6.4, 1]), M.pitch(-0.12)); F.box(T, [0, 0, 5], [6.4, 1.8, 8.6], 'stone1'); F.lathe(M.mul(M.at(T, [0, 1.8, 13.4]), M.pitch(-PI / 2)), [[0, 6.4, 5], [3.6, 6.4, 5]], 'stone1', { seg: 20 }); for (const v of [[[0, -2, 14.6], [0, -2, 5]], [[-2.8, -2, 11.8], [2.8, -2, 11.8]]]) line(F, T, v, 0.75, 'void', { tone: 0, bias: 0.5 }); for (let i = 0; i < 2; i++) line(F, T, [[-3.6, -2, 2 - i * 2.6], [3 - i * 1.6, -2, 2 - i * 2.6]], 0.45, e, { tone: 2 });
      { const k = curve([[6, -1.6, 9.4], [3.6, 4.4, 8.6], [-1, 5.8, 3.4], [-4.6, 3.6, -0.4]], 7); k.forEach((v, i) => F.ell(c, v, i % 2 ? [0.75, 0.6, 1.1] : [1.2, 0.7, 0.8], 'iron', { bias: 1.4, shift: i % 2 ? -0.5 : 0.6 })); } arms(F, J, s, { g: 1.22 }); for (const q of [1, -1]) { const b = pauldron(F, J, q, 4.1, 'iron', null, 2); F.ell(b, [0, -0.2, 0.8], [4.1, 4.1, 3.2], C, { clip: v => v[2] > -0.1 }); tatters(F, b, 3.9, 3.9, 0.6, 4, C, 9); }
      // deep cowl over a bare skull, ringed by a circlet of grave nails
      F.ell(h, [0, 0.9, 3.6], [3.5, 4.2, 4.2], 'bone', { shift: 1.5 }); F.lathe(M.at(h, [0, 1.6, 0]), [[-1.6, 1.5, 2.4], [0.8, 2.4, 3]], 'bone', { shift: 1 }); for (const q of [1, -1]) F.ell(h, [1.6 * q, 4.7, 3.8], [1.15, 0.8, 1.1], 'void', { bias: 0.8, tone: 0, keep: 1 }); eyes(F, h, 5.1, 3.8, e, 1.6, 0.66); F.ell(h, [0, 5.1, 2], [0.5, 0.5, 0.8], 'void', { bias: 0.8, tone: 0, keep: 1 }); line(F, h, [[-1.4, 4.6, 0.2], [1.4, 4.6, 0.2]], 0.35, 'void', { tone: 0, bias: 0.8 });
      F.ell(h, [0, -0.9, 4.4], [5.4, 5.8, 5.8], C, { inner: 'void', clip: q => q[1] < 0.3 || q[2] > 0.62 }); sweep(F, h, [[-4.6, 1.4, -1], [-5, 2.2, 3.6], [-3.2, 4, 8], [0, 5, 9], [3.2, 4, 8], [5, 2.2, 3.6], [4.6, 1.4, -1]], 1, 1, C, { shift: 0.7 }); F.lathe(h, [[-3, 6.4, 5.6], [0, 4.7, 4.7]], C, { cap: false, folds: 6, ridge: 0.08 }); for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.42; F.path([M.ap(h, [sin(a) * 4.8, 0.8, 4.6 + cos(a) * 5]), M.ap(h, [sin(a) * 6.8, 0.6, 4.6 + cos(a) * 8.6])], 0.8, 0.15, 'iron'); }
      wield(F, J, { style: 'bell', bladeColor: '#7a6a45', accentColor: g.glow });
    },
    // Floor 2: a hovering prelate with a second pair of praying arms, before a halo of blades
    archbishop(F, J, g) {
      const e = g.eye, c = J.chest, h = J.head, hub = M.ap(c, [0, -4.4, 11]), up = J.p.ph * 0.16, d = (a, r) => V.add(hub, M.dir(c, [cos(a) * r, 0, sin(a) * r])); for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * PI + up; F.path([d(a, 9), d(a, i % 2 ? 13 : 16.6)], 1.15, 0.12, 'gold'); } for (let i = 0; i < 28; i++) F.cap(d(i / 28 * 2 * PI, 9.2), d((i + 1) / 28 * 2 * PI, 9.2), 1, 1, i % 7 ? 'gold' : e);
      cape(F, J, 'crimson', { len: 19, w: 5.6, rows: 10, cols: 12, spread: 1.7, tear: 5 }); robe(F, J, 'crimson', { len: 14, flare: 4.6, rag: true, hover: 0.4 }); robe(F, J, 'black', { len: 6.4, flare: 1.8, w: 1.08, rag: true }); panel(F, J, 'ivory', 2, 13, 1, 53, { d: 5, tear: 3 }); for (const q of [1, -1]) panel(F, J, 'gold', 0.5, 11, 1, 54, { d: 4.6, x: q * 2.6, tear: 1 }); F.lathe(c, [[-1, 3.8, 3.3], [2.4, 4.2, 3.6], [6.4, 5, 4.2], [8.8, 3, 2.8]], 'crimson'); belt(F, J, 'gold', null, 4.1);
      F.lathe(M.at(c, [0, 0, 5.8]), [[0, 7, 5.4], [3.2, 3.4, 3.2]], 'ivory', { cap: false, folds: 9, ridge: 0.05 }); F.path(ring(7.1, 5.5, 5.8, 0, 2 * PI, 24).map(v => M.ap(c, v)), 0.5, 0.5, 'gold', { bias: 0.4 }); F.ell(c, [0, 5.4, 5.6], [1.4, 0.8, 1.7], 'gold', { bias: 0.7 }); F.ell(c, [0, 6, 5.6], [0.8, 0.5, 1.1], e, { bias: 1.4, keep: 1 }); arms(F, J, { sleeve: 'crimson', glove: 'crimson', hand: 'pale', cuff: 'gold', light: true }, { g: 1.12 });
      for (const q of [1, -1]) { const a = M.ap(c, [4.4 * q, 0.6, 4]), sp = g.raise || 0, t = M.ap(c, [(0.8 + sp * 8) * q, 6.6 - sp * 2, 3.2 + sp * 9]), r = Rig.ik(a, t, 5.2, 5, M.dir(c, [q, 0.2, -0.8])); F.limb(a, r[0], [[0, 1.6], [1, 1.4]], 'crimson'); F.limb(r[0], r[1], [[0, 1.4], [1, 2]], 'crimson'); F.path([r[1], V.add(r[1], M.dir(c, [-0.25 * q, 0.5, 1.4])), V.add(r[1], M.dir(c, [-0.35 * q, 0.6, 2.8]))], 1, 0.5, 'pale'); }
      // veiled mask under a tall mitre
      F.ell(h, [0, -0.6, 3.8], [4.6, 4.9, 5], 'crimson'); F.ell(h, [0, 1.5, 3.3], [3.5, 3.8, 4.4], 'ivory', { shift: 1.3 }); for (const q of [1, -1]) { F.ell(h, [1.5 * q, 5, 3.8], [1, 0.5, 0.7], 'void', { bias: 0.7, tone: 0, keep: 1 }); line(F, h, [[1.5 * q, 5.2, 3], [1.7 * q, 4.7, 0.4]], 0.4, 'blood', { bias: 0.9, tone: 2 }); } eyes(F, h, 5.2, 3.8, e, 1.5, 0.6); F.lathe(h, [[6, 4.4, 4.6], [10.4, 5.2, 3.4], [15, 3.6, 1.9], [18.6, 0.3, 0.3]], 'ivory', { seg: 18 }); F.lathe(h, [[5.8, 4.7, 4.9], [7.4, 4.9, 4.8]], 'gold', { cap: false }); line(F, h, [[0, 4.6, 7], [0, 3.6, 11], [0, 2.2, 16]], 0.6, 'gold', { bias: 0.8 }); line(F, h, [[-2.8, 3.4, 11.4], [0, 4, 11.4], [2.8, 3.4, 11.4]], 0.55, 'gold', { bias: 0.9 });
      wield(F, J, { style: 'scythe', bladeColor: '#8f8a86', accentColor: g.glow });
    },
    // Floor 3: a dark knight on a demon king's scale, the crown forged into the horned helm. The hidden phase unfolds wings and sets the horns alight
    sovereign(F, J, g) {
      const w = g.wings || 0, c = J.chest, pv = J.pelvis, h = J.head, P = 'obsidian', G = 'bronze', A = w ? 'glowRed' : g.eye, C = w ? 'membrane' : 'crimson';
      if (w) wings(F, J, w, g.flap || 0); else cape(F, J, C, { len: 26, w: 7.4, rows: 13, cols: 14, spread: 1.7, back: -2.6, seed: 21, tear: 4, fold: 1.8 });
      legs(F, J, { metal: P, cloth: 'black' }, { g: 1.2, toe: 4.4 }); F.lathe(M.at(pv, [0, 0, 1.4]), [[0, 4.4, 3.8], [-3, 5.3, 4.7], [-5, 5.7, 5.2]], 'black', { seg: 26, cap: false }); panel(F, J, C, 4.8, 13, -1, 41, { d: 4, flare: 0.3, tear: 3, fold: 1.2 }); { const q = panel(F, J, C, 2.1, 13.5, 1, 35, { d: 5.4, tear: 2.6, fold: 0.8 }); for (const j of [0.35, 4.65]) F.path([0.5, 2.5, 4.5, 6.4].map(i => onCloth(q, i, j)), 0.4, 0.4, G, { bias: 0.6, keep: 1 }); }
      for (const q of [1, -1]) for (let i = 0; i < 2; i++) { const b = M.mul(M.at(pv, [q * (3.4 + i * 1.6), 2.5 - i * 2.4, 0.8]), M.roll(-q * (0.2 + i * 0.16))); F.lathe(b, [[-8 + i, 0.3, 0.5], [-5.4 + i, 1.7, 1.5], [-2, 2, 1.8], [0.6, 1.6, 1.5]], P, { seg: 14, cap: false, shift: i ? -0.2 : 0.1 }); }
      F.lathe(c, [[-0.8, 4, 3.4], [1.8, 4, 3.6], [4.6, 5.7, 4.8, 0, 0.4], [7.8, 6.7, 5.3, 0, 0.4], [10.4, 5.4, 4.3], [12, 3.2, 3]], P, { seg: 26 }); F.path(ring(4.2, 3.8, a => 1.4 + Math.abs(a) * 0.5, -1.2, 1.2, 10).map(q => M.ap(c, q)), 0.4, 0.4, P, { tone: 1, bias: 0.5 });
      for (const q of [1, -1]) { sweep(F, c, [[0.7 * q, 5.4, 3.6], [2.6 * q, 5.3, 5.6], [4.6 * q, 4.2, 8], [5.4 * q, 2.4, 10]], 1, 0.4, P, { bias: 0.6, shift: 0.9 }); sweep(F, c, [[0.3 * q, 4.6, 2.8], [3 * q, 4.6, 4.2], [5.8 * q, 2.4, 6.6]], 0.4, 0.4, G, { bias: 0.7, keep: 1, tone: 3 }); }
      F.path([[0, 5.3, 9.8], [0, 5.7, 7.2], [0, 5.3, 4]].map(v => M.ap(c, v)), 1, 0.9, 'void', { bias: 0.8, tone: 0 }); for (const [a, b] of [[[0, 5.7, 9.4], [0, 6, 7.2]], [[0, 5.7, 4.4], [0, 6, 7.2]]]) F.path([M.ap(c, a), M.ap(c, b)], 0.15, 0.95, A, { bias: 1.4, tone: 3, keep: 1 }); F.ell(c, [0, 6.3, 7.3], [0.6, 0.3, 0.8], A, { bias: 1.9, tone: 5, keep: 1 }); F.lathe(M.at(pv, [0, 0, 1]), [[0, 4.5, 4], [1.8, 4.4, 3.9]], P, { seg: 22, cap: false, shift: -0.5 }); F.ell(pv, [0, 4.2, 1.9], [1.7, 0.8, 1.5], G, { bias: 0.6 });
      arms(F, J, { metal: P, sleeve: 'black', hand: P, cuff: G }, { g: 1.28 }); for (const s of ['R', 'L']) { const e = J['el' + s], d = V.norm(V.sub(J['ha' + s], e)), u = V.norm(V.sub(e, J['sh' + s])); F.path([V.add(e, V.mul(u, 0.4)), V.add(e, V.add(V.mul(u, 2), V.mul(d, -0.7))), V.add(e, V.add(V.mul(u, 3), V.mul(d, -2)))], 1.3, 0.15, P, { shift: 0.3 }); }
      { const q = [], n = 14; for (let i = 0; i <= 3; i++) { const k = i / 3, r = []; for (let j = 0; j <= n; j++) { const a = 0.95 + j / n * (2 * PI - 1.9), t = 4.4 + 1.7 * Math.abs(cos(j / n * 3 * PI)); r.push(M.ap(c, [sin(a) * (4.8 + k * 2.6), cos(a) * (3.9 + k * 2.2), 10.4 + k * t])); } q.push(r); } F.sheet(q, C, { out: M.dir(c, [0, -1, 0.1]), inner: 'black', cell: i => i === 2 ? { shift: 0.5 } : {} }); F.path(q[3], 0.5, 0.5, G, { keep: 1 }); }
      for (const [q, r] of [[-1, 4.9], [1, 4.7]]) spikes(F, pauldron(F, J, q, r, P, G, 3), q, [[[[-1.6, 1.6, r * 0.72], [1.4, 1.2, r * 0.86], [4.6, 0, r * 0.9], [7.4, -1.2, r * 1.75]], 1.75], [[[2.2, 0.6, r * 0.18], [5.4, -0.2, r * 0.1], [7.6, -1, r * 0.72]], 1.4]], P, { shift: 0.4, bias: 0.3 });
      F.lathe(h, [[-1.4, 3, 3.2], [0.4, 3.8, 4], [3, 4.4, 4.7], [5.6, 4.2, 4.6], [7.6, 2.9, 3.4], [8.6, 0.2, 0.2]], P, { seg: 26 }); F.lathe(M.at(h, [0, 1.2, 0]), [[-3.2, 0.5, 1.6], [-1.2, 2.2, 3.4], [1, 3, 3.9], [2.6, 3.1, 3.7]], P, { seg: 20, cap: false, shift: 0.25 }); for (const q of [1, -1]) { sweep(F, h, [[0.5 * q, 5, 2.9], [2 * q, 4.7, 3.6], [3.7 * q, 3.2, 5]], 1.05, 0.7, 'void', { bias: 0.8, tone: 0, keep: 1 }); sweep(F, h, [[0.95 * q, 5.1, 2.9], [2.1 * q, 4.8, 3.5], [3.4 * q, 3.7, 4.6]], 0.75, 0.4, A, { bias: 3, tone: 3, keep: 1 }); F.ell(h, [1.6 * q, 5.1, 3.25], [0.55, 0.3, 0.45], A, { bias: 3.6, tone: 5, keep: 1 }); } F.path([[0, 5.4, 3.4], [0, 5.2, 0.8], [0, 3, -3]].map(v => M.ap(h, v)), 0.42, 0.34, P, { bias: 0.9, tone: 4 });
      for (const q of [1, -1]) { const k = curve([[3.4 * q, 0.6, 5.4], [6.6 * q, 0.2, 5.6], [9.2 * q, -0.4, 8.4], [9.4 * q, -0.4, 12.6], [7.2 * q, 0.6, 17]], 14).map(v => M.ap(h, v)); F.path(k, 2.1, 0.15, 'horn'); F.ell(M.at(M.id(), k[2]), [0, 0, 0], [2, 2, 2], G); if (w) F.path(k.slice(8), 1.15, 0.3, A, { bias: 0.8, tone: 3 }); }
      for (let i = -2; i <= 2; i++) { const a = i * 0.52, u = [6.2, 3.8, 2.6][Math.abs(i)]; F.path([M.ap(h, [sin(a) * 4.3, cos(a) * 4.6, 6.2]), M.ap(h, [sin(a) * 4.5, cos(a) * 4.4, 6.8 + u])], i ? 0.95 : 1.1, 0.15, G, { bias: 0.4 }); } F.path(ring(4.5, 4.9, 6.2, -1.5, 1.5, 12).map(v => M.ap(h, v)), 0.5, 0.5, G, { bias: 0.5 }); wield(F, J, { style: 'kingblade', accentColor: w ? '#dc2626' : g.glow });
    }
  };
  function shield(F, J) {
    const o = J.haL, fw = V.norm(M.dir(J.trunk, [-0.12, 1, 0.06])), r = V.norm(V.cross(fw, [0, 0, 1])), u = V.cross(r, fw), g = [], pt = (a, h, d) => V.add(o, V.add(V.add(V.mul(r, sin(a) * 6.4), V.mul(fw, cos(a) * 3.4 - 1.4 + (d || 0))), V.mul(u, h))); for (let i = 0; i <= 8; i++) { const h = 8.4 - i * 2.1, w = i === 0 ? 0.82 : i === 8 ? 0.7 : 1, row = []; for (let j = 0; j <= 8; j++) row.push(pt((j / 4 - 1) * 1.15 * w, h + (i ? 0 : -Math.abs(j - 4) * 0.25))); g.push(row); }
    F.sheet(g, 'crimson', { out: fw, inner: 'wood', cell: (i, j) => i === 0 || i === 7 || j === 0 || j === 7 ? { mat: 'iron', shift: 0.5 } : { shift: j < 3 ? 0.4 : j > 4 ? -0.6 : 0 } }); F.path([pt(0, 6.6, 0.4), pt(0, -7, 0.4)], 0.7, 0.7, 'iron', { shift: 0.6 }); F.ell({ r, f: fw, u, t: pt(0, 1, 0.3) }, [0, 0, 0], [2.1, 1.5, 2.1], 'bronze');
  }
  function wings(F, J, open, flap) {
    const c = J.chest; for (const s of [1, -1]) {
      const y = flap * 4, o = 0.35 + 0.65 * open, P = (r, f, u) => M.ap(c, [s * (2 + r * o), f, 8 + u * (0.5 + 0.5 * open)]), root = P(0, -3.4, 0), wr = P(10, -7, 12.4 + y), tips = [P(29, -10, 17 + y * 1.8), P(32, -11, 3.5 + y * 1.3), P(25, -10, -9 + y * 0.6), P(13.5, -8, -14)], end = P(3, -4, -9);
      const cols = []; for (let i = 0; i < 4; i++) { cols.push(tips[i]); const nx = i < 3 ? tips[i + 1] : end, m = V.lerp(tips[i], nx, 0.5); cols.push(V.add(V.lerp(m, wr, 0.27), M.dir(c, [0, 1.8, 0]))); } cols.push(end); const g = []; for (let i = 0; i <= 5; i++) g.push(cols.map((q, j) => { const k = i / 5, b = V.lerp(j === cols.length - 1 ? V.lerp(wr, root, Math.min(1, 1.4 - k)) : wr, q, k); return V.add(b, M.dir(c, [0, (j % 2 ? 1 : 0) * sin(k * PI) * 1.8, 0])); }));
      F.sheet(g, 'membrane', { out: M.dir(c, [0, 1, 0.3]), inner: 'membrane', cell: i => ({ inner: 'membrane', shift: i >= 4 ? 1.1 : i >= 2 ? 0.45 : -0.2 }) }); F.poly([root, wr, end], 'membrane', { shift: -0.4 }); F.cap(root, wr, 1.9, 1.5, 'membrane', { shift: -1.2, bias: 0.8 }); for (const t of tips) { const m = V.add(V.lerp(wr, t, 0.55), M.dir(c, [0, 0, 1.1])); F.cap(wr, m, 1.05, 0.8, 'membrane', { shift: -1.5, bias: 1 }); F.cap(m, t, 0.8, 0.3, 'membrane', { shift: -1.5, bias: 1 }); F.cap(t, V.add(t, M.dir(c, [s * 0.8, 0, -1.8])), 0.5, 0.1, 'bone'); } F.cap(wr, V.add(wr, M.dir(c, [s * 1.4, 1, 4.6])), 1.2, 0.15, 'bone'); F.cap(V.lerp(root, wr, 0.3), V.lerp(root, wr, 0.9), 0.35, 0.35, 'glowRed', { bias: 2.6, tone: 2 });
    }
  }

  // ---------- registry ----------
  const G1 = { eye: 'glowCyan', glow: '#22b8b8' }, G2 = { eye: 'glowRed', glow: '#dc2626' }, G3 = { eye: 'glowGold', glow: '#eb9b1f' }, G4 = { eye: 'glowViolet', glow: '#9444ec' };
  // reach: length of the weapon in the hand
  const KIND = {
    knight: { size: [150, 130, 75, 88], s: 1, hold: 'one', hb: [28, 24], shadow: 9 },
    shieldbearer: { reach: 24, size: [150, 130, 75, 88], s: 1.02, hold: 'shield', hb: [34, 28], shadow: 11, dim: { shW: 6 }, look: G1, tw: { we: 0.8, wa: 0.4 } },
    marksman: { size: [130, 120, 65, 80], s: 0.94, hold: 'rifle', carry: 'crossbow', hb: [28, 24], shadow: 8, dim: { shW: 4.8 }, look: { ...G1 } },
    acolyte: { size: [130, 130, 65, 90], s: 0.94, hold: 'staff', hb: [28, 24], shadow: 9, dim: { shW: 4.8 }, look: { ...G4 }, tw: { ra: 1.25, rr: 8.4, wa: 1.5, we: 1.4 } },
    raider: { reach: 13, size: [140, 120, 70, 80], s: 1.04, hold: 'dual', carry: 'cleavers', hb: [32, 26], shadow: 10, dim: { shW: 6 }, look: G2, tw: { lean: 0.4, hip: 7.6 } },
    elite: { reach: 24, size: [200, 180, 100, 122], s: 1.32, hold: 'two', carry: 'greataxe', hb: [44, 36], shadow: 15, dim: { shW: 6.4, arm: 5.9, fore: 5.7 }, look: G4 },
    merchant: { size: [140, 130, 70, 92], s: 1.04, hold: 'one', hb: [44, 30], shadow: 13, tw: { lean: 0.5, hip: 7.4, ra: 0.5, rr: 6, rh: 3, la: -0.5, lr: 6, lh: 0 } },
    gravekeeper: { reach: 22, size: [260, 230, 130, 160], s: 2.02, hold: 'two', hb: [64, 64], shadow: 27, dim: { shW: 6.8, arm: 6, fore: 6 }, look: G1, tw: { lean: 0.5, hip: 8, we: 0.42, wa: 0.95, grip: 0, ra: 1.05, rr: 7.4 }, slow: 1 },
    archbishop: { reach: 23, size: [270, 260, 135, 188], s: 1.94, hold: 'pole', hb: [64, 64], shadow: 24, dim: { shW: 5.8, arm: 6, fore: 6 }, look: G2, tw: { hip: 13, lean: 0.06, grip: 0, ra: 1.35, rr: 9, we: 1.3, wa: 1.5, la: -1.1, lr: 8.4, lh: 3 }, hover: 1 },
    sovereign: { reach: 30.5, size: [330, 280, 165, 190], s: 1.66, hold: 'pole', hb: [64, 64], shadow: 28, dim: { torso: 10.4, shW: 7.4, arm: 7, fore: 6.8, thigh: 7.4, shin: 7.8, neck: 12.9, leg: 1.55, hipW: 2.9, stance: 1.2 }, look: G4, tw: { grip: 0, ra: 1.3, rr: 8, we: 1.3, wa: 1.5, la: -1.3, lr: 7.4, lh: -2.2, lean: 0.12 } }
  };
  const cache = new DN.LRU(2600), smearSpan = 0.13, DIRS = 16;
  const dirOf = f => ((Math.round(f / (2 * PI) * DIRS) % DIRS) + DIRS) % DIRS;

  function poseOf(k, anim, t, hold, style = k.carry) { const p = Rig.pose(anim, t, hold, style); if (k.tw && (anim === 'idle' || anim === 'walk' || k.hover)) { const b = { ...Rig.pose('idle', 0, hold) }, atk = !(anim === 'idle' || anim === 'walk'); for (const q in k.tw) { if (atk && q !== 'hip' && q !== 'grip') continue; const d = k.tw[q] - (q === 'grip' ? 0 : (q in b ? b[q] : 0)); if (q === 'grip') p.grip = k.tw.grip; else p[q] += d; } } if (k.hover) { p.lift += sin(t * 2 * PI) * 0.7; } return p; }

  // smear follows the true path of the weapon, so any motion gets a matching arc
  function smear(k, s, body, hold, t) {
    const win = SWING[s.anim]; if (!win || t < win[0] || t > win[1] || !s.wl) return null; const n = 16, st = s.weapon || {}, col = s.glow || st.accentColor || '#cfe6ff', mat = DN.matFrom(col, 'glow'), F = new Forge(...k.size, s.a, k.s, body); const pts = [];
    for (let i = 0; i <= n; i++) { const tt = Math.max(win[0] - 0.02, t - i / n * smearSpan), J = Rig.solve(poseOf(k, s.anim, tt, hold, st.style), k.dim); pts.push([J.haR, J.wdir]); }
    if (V.len(V.sub(V.add(pts[0][0], V.mul(pts[0][1], s.wl)), V.add(pts[n][0], V.mul(pts[n][1], s.wl)))) < 5) { F.free(); return null; }
    if (s.anim === 'thrust') { const [h, d] = pts[0], tip = V.add(h, V.mul(d, s.wl + 2)); F.cap(V.add(h, V.mul(d, 1)), tip, 0.3, 1.5, mat, { tone: 2 }); F.cap(V.add(h, V.mul(d, 7)), V.add(tip, V.mul(d, 2)), 0.2, 0.9, mat, { tone: 4 }); F.cap(tip, V.add(tip, V.mul(d, 6)), 0.9, 0.1, mat, { tone: 5 }); }
    else { const sweep = Math.acos(Math.max(-1, Math.min(1, V.dot(pts[0][1], pts[n][1])))), thin = 0.92 - 0.5 * Math.min(1, sweep / 2.3); const g = pts.map(([h, d], i) => { const a = i / n, r0 = s.wl * (thin + (0.92 - thin) * a), r1 = s.wl * (1.1 - 0.06 * a); return [0, 0.3, 0.62, 0.86, 1].map(q => V.add(h, V.mul(d, r0 + (r1 - r0) * q))); }); F.sheet(g, mat, { cell: (i, j) => { const a = i / n, v = 5.4 - a * 5.2 - (3 - j) * 0.75; return { tone: v < 0 ? 0 : Math.min(5, Math.round(v)), skip: v < -0.9 }; } }); }
    const b = F.finish(); F.free(); return b;
  }

  function bake(s) {
    const k = KIND[s.kind], d = dirOf(s.facing), anim = s.anim || 'idle', N = FRAMES[anim] || 8, loop = LOOPS[anim], fi = loop ? Math.floor((s.t % 1 + 1) % 1 * N) : Math.min(N - 1, Math.floor(s.t * N)), t = loop ? fi / N : fi / (N - 1);
    const g = s.gear || {}, wp = s.kind === 'knight' ? s.weapon : null, w = s.wings ? Math.round(s.wings * 6) / 6 : 0, key = [s.kind, d, anim, fi, g.helm, g.armor, g.boots, g.helmSet, wp && wp.style + wp.bladeColor + wp.accentColor + wp.trim + wp.lit, w, s.variant].join('|');
    return cache.get(key, () => {
      const a = d / DIRS * 2 * PI, hold = wp ? WA.HOLD[wp.style] || 'one' : k.hold, J = k.frame ? k.frame(anim, t) : Rig.solve(poseOf(k, anim, t, hold, wp ? wp.style : undefined), k.dim, a), F = new Forge(...k.size, a, k.s), look = { ...(k.look || {}), ...(VARIANT[s.variant] || {}), helm: g.helm, armor: g.armor, boots: g.boots, helmSet: g.helmSet, weapon: wp, wings: w, flap: sin(t * 2 * PI), flask: anim === 'drink', raise: anim === 'cast' ? sin(t * PI) : 0 };
      if (s.kind !== 'knight' || !wp) look.weapon = wp; OUTFIT[s.kind](F, J, look); const b = F.finish();
      const wl = s.kind === 'knight' ? (wp ? WA.LEN[wp.style] : 0) : k.reach || 0; b.smear = smear(k, { anim, a, wl, weapon: wp, glow: s.kind === 'knight' ? null : w ? '#ff5a36' : look.glow }, F, hold, t); F.free(); return b;
    });
  }
  const VARIANT = { f1: G1, f2: { ...G2, cloth: 'crimson' }, f3: { ...G3, cloth: 'ivory' }, f4: { ...G4, cloth: 'violet' } };

  const shadows = {};
  function shadow(r) { return shadows[r] || (shadows[r] = (() => { const h = Math.max(3, Math.round(r * 0.42)), P = new DN.Pix(r * 2 + 2, h * 2 + 2); for (let y = 0; y < P.h; y++) for (let x = 0; x < P.w; x++) { const q = Math.hypot((x + 0.5 - r - 1) / r, (y + 0.5 - h - 1) / h); if (q <= 1) P.px(x, y, '#030208', q < 0.72 ? 150 : 90); } return P.toCanvas(); })()); }

  // Stateless entry point. (x, y) is always the bottomCenter pivot
  function drawActor(ctx, s) {
    const k = KIND[s.kind], b = bake(s), px = s.px || DN.PX, al = s.alpha === undefined ? 1 : s.alpha, L = s.layer;
    if (L !== 'fx') { const sh = shadow(k.shadow); if (s.shadow !== false) DN.blit(ctx, sh, k.shadow + 1, Math.round(k.shadow * 0.42) + 1, s.x, s.y, px, al); DN.blit(ctx, b.c, b.ox, b.oy, s.x, s.y, px, al); if (s.flash) DN.blit(ctx, DN.tinted(b.c, s.flash === true ? '#fff6e0' : s.flash), b.ox, b.oy, s.x, s.y, px, al * (s.flashAlpha || 0.85)); }
    if (L !== 'body') { if (b.glow) DN.blit(ctx, b.glow.c, b.glow.ox, b.glow.oy, s.x, s.y, px, al); if (b.smear) DN.blit(ctx, b.smear.c, b.smear.ox, b.smear.oy, s.x, s.y, px, al); }
    return b;
  }
  // Solved joints of any frame, for the pose check
  const jointsOf = (kind, anim, t, style) => KIND[kind].frame ? KIND[kind].frame(anim, t) : Rig.solve(poseOf(KIND[kind], anim, t, style ? WA.HOLD[style] : KIND[kind].hold, style), KIND[kind].dim);
  // Modelling helpers for other files that add bodies (engine/boss_art.js, engine/elite_art.js). A body that is not a person brings its own skeleton as `frame(anim, t)`
  DN.ActorKit = { line, ring, curve, sweep, eyes, slit, cloth, cape, panel, onCloth, skirt, robe, tatters, legs, hand, arms, pauldron, spikes, chest, belt, collar, horns, wield, HELM, OUTFIT, KIND, GLOW: [G1, G2, G3, G4] };
  DN.Art = Object.assign(DN.Art || {}, { jointsOf, drawActor, bakeActor: bake, KIND, FRAMES, HELMS: Object.keys(HELM), SETS });
})(typeof window !== 'undefined' ? (window.DungeonNight = window.DungeonNight || {}) : (globalThis.DungeonNight = globalThis.DungeonNight || {}));
