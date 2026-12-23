// Pixel forge: rasterises posed parts at two or three times the final size, then resolves them into flat pixel clusters with hard tone steps and drawn contours.
(function (DN) {
  'use strict';
  DN.PX = 2; // CSS pixels per art pixel
  const PITCH = 0.48, SP = Math.sin(PITCH), CP = Math.cos(PITCH);
  const L = norm([-0.62, -0.6, 0.5]), pool = {};

  function norm(a) { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  const V = {
    norm, add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k], lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len: a => Math.hypot(a[0], a[1], a[2])
  };
  // Bone frames: r = character right, f = forward, u = up, t = origin
  const M = {
    id: () => ({ r: [1, 0, 0], f: [0, 1, 0], u: [0, 0, 1], t: [0, 0, 0] }),
    dir: (m, p) => [m.r[0] * p[0] + m.f[0] * p[1] + m.u[0] * p[2], m.r[1] * p[0] + m.f[1] * p[1] + m.u[1] * p[2], m.r[2] * p[0] + m.f[2] * p[1] + m.u[2] * p[2]],
    ap: (m, p) => V.add(M.dir(m, p), m.t),
    mul: (a, b) => ({ r: M.dir(a, b.r), f: M.dir(a, b.f), u: M.dir(a, b.u), t: M.ap(a, b.t) }),
    at: (m, p) => ({ r: m.r, f: m.f, u: m.u, t: M.ap(m, p) }),
    pitch: a => { const c = Math.cos(a), s = Math.sin(a); return { r: [1, 0, 0], f: [0, c, -s], u: [0, s, c], t: [0, 0, 0] }; },
    yaw: a => { const c = Math.cos(a), s = Math.sin(a); return { r: [c, -s, 0], f: [s, c, 0], u: [0, 0, 1], t: [0, 0, 0] }; },
    roll: a => { const c = Math.cos(a), s = Math.sin(a); return { r: [c, 0, -s], f: [0, 1, 0], u: [s, 0, c], t: [0, 0, 0] }; },
    aim: (o, dir, edge) => { const u = norm(dir); let r = V.sub(edge, V.mul(u, V.dot(edge, u))); r = norm(r); return { r, u, f: V.cross(u, r), t: o }; }
  };

  function rng(seed) { let a = (seed * 2654435761) >>> 0 || 1; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function hash2(x, y, s) { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  function noise(x, y, s) { const xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); const a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s), c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s); return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy; }
  const rgbCache = {};
  function rgb(h) { return rgbCache[h] || (rgbCache[h] = [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]); }
  function canvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); return c; }

  // Flat 2D painter used for tiles, flames and UI
  class Pix {
    constructor(w, h) { this.w = w; this.h = h; this.d = new Uint8ClampedArray(w * h * 4); }
    px(x, y, c, a = 255) { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; const i = (y * this.w + x) * 4, q = rgb(c), d = this.d; if (a >= 255 || !d[i + 3]) { d[i] = q[0]; d[i + 1] = q[1]; d[i + 2] = q[2]; d[i + 3] = a; } else { const k = a / 255; d[i] += (q[0] - d[i]) * k; d[i + 1] += (q[1] - d[i + 1]) * k; d[i + 2] += (q[2] - d[i + 2]) * k; } }
    rect(x, y, w, h, c, a) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, c, a); }
    line(x0, y0, x1, y1, c, a) { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (let i = 0; i <= n; i++) this.px(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), c, a); }
    has(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h && this.d[(y * this.w + x) * 4 + 3] > 0; }
    outline(c) { const add = []; for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (!this.has(x, y) && (this.has(x - 1, y) || this.has(x + 1, y) || this.has(x, y - 1) || this.has(x, y + 1))) add.push(x, y); for (let i = 0; i < add.length; i += 2) this.px(add[i], add[i + 1], c); return this; }
    toCanvas() { const c = canvas(this.w, this.h); c.getContext('2d').putImageData(new ImageData(this.d, this.w, this.h), 0, 0); return c; }
  }

  class Forge {
    // w,h: final size in art pixels; ox,oy: bottomCenter inside it; face: facing in radians; s: model scale; occ: a finished Forge of the same size that hides what lies behind it
    constructor(w, h, ox, oy, face, s = 1, occ = null) {
      const SS = this.SS = s > 1.5 ? 2 : 3; // large bodies need fewer samples per pixel
      this.W = w; this.H = h; this.OX = ox; this.OY = oy; this.S = s; this.w = w * SS; this.h = h * SS; this.ox = ox * SS; this.oy = oy * SS; this.s = s * SS; this.occ = occ && occ.z; const n = this.w * this.h, b = (pool[n] || (pool[n] = [])).pop();
      Object.assign(this, b || { z: new Float32Array(n).fill(-1e9), tone: new Int8Array(n), mat: new Uint8Array(n), part: new Uint16Array(n), lit: new Float32Array(n), keep: new Uint8Array(n) }); this.mats = [null]; this.pid = 1; this.x0 = this.w; this.y0 = this.h; this.x1 = -1; this.y1 = -1;
      const c = Math.cos(face), k = Math.sin(face);
      this.A = [[-k, c, 0], [c * SP, k * SP, -CP], [c * CP, k * CP, SP]];
      this.eye = [c * CP, k * CP, SP];
    }
    // Hand the buffers back once nothing reads them any more
    free() { const { z, tone, mat, part, lit, keep, w } = this; for (let y = this.y0; y <= this.y1; y++) { const a = y * w + this.x0, b = y * w + this.x1 + 1; z.fill(-1e9, a, b); mat.fill(0, a, b); } pool[w * this.h].push({ z, tone, mat, part, lit, keep }); this.z = this.mat = null; }
    v(p) { const A = this.A, s = this.s; return [(A[0][0] * p[0] + A[0][1] * p[1]) * s + this.ox, (A[1][0] * p[0] + A[1][1] * p[1] + A[1][2] * p[2]) * s + this.oy, (A[2][0] * p[0] + A[2][1] * p[1] + A[2][2] * p[2]) * s]; }
    d(p) { const A = this.A; return [A[0][0] * p[0] + A[0][1] * p[1], A[1][0] * p[0] + A[1][1] * p[1] + A[1][2] * p[2], A[2][0] * p[0] + A[2][1] * p[1] + A[2][2] * p[2]]; }
    // o: bias pulls towards the viewer, tone fixes the ramp step, shift nudges it, keep lets a thin detail win its pixel
    put(x, y, z, n, m, o) {
      if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; const i = y * this.w + x; z += (o.bias || 0) * this.SS; if (z <= this.z[i] || (this.occ && z <= this.occ[i])) return;
      if (x < this.x0) this.x0 = x; if (x > this.x1) this.x1 = x; if (y < this.y0) this.y0 = y; if (y > this.y1) this.y1 = y;
      let id = this.mats.indexOf(m); if (id < 0) id = this.mats.push(m) - 1;
      this.z[i] = z; this.mat[i] = id; this.part[i] = o.part || this.pid; this.tone[i] = o.tone === undefined ? -1 : Math.max(0, Math.min(5, o.tone)); this.keep[i] = o.keep ? 1 : 0; this.lit[i] = n[0] * L[0] + n[1] * L[1] + n[2] * L[2] + (o.shift || 0) * 0.3;
    }
    ell(b, c, rad, mat, o = {}) {
      const m = DN.MAT[mat]; this.pid++; const C = this.v(M.ap(b, c)), ax = [this.d(b.r), this.d(b.f), this.d(b.u)], R = [rad[0] * this.s, rad[1] * this.s, rad[2] * this.s];
      const ex = Math.hypot(ax[0][0] * R[0], ax[1][0] * R[1], ax[2][0] * R[2]), ey = Math.hypot(ax[0][1] * R[0], ax[1][1] * R[1], ax[2][1] * R[2]);
      const q1 = [ax[0][2] / R[0], ax[1][2] / R[1], ax[2][2] / R[2]], qa = V.dot(q1, q1), clip = o.clip;
      for (let y = Math.floor(C[1] - ey); y <= C[1] + ey; y++) for (let x = Math.floor(C[0] - ex); x <= C[0] + ex; x++) {
        const dx = x + 0.5 - C[0], dy = y + 0.5 - C[1], q0 = [(ax[0][0] * dx + ax[0][1] * dy) / R[0], (ax[1][0] * dx + ax[1][1] * dy) / R[1], (ax[2][0] * dx + ax[2][1] * dy) / R[2]];
        const qb = V.dot(q0, q1), D = qb * qb - qa * (V.dot(q0, q0) - 1); if (D < 0) continue; const sq = Math.sqrt(D);
        for (let side = 1; side >= -1; side -= 2) {
          const t = (-qb + side * sq) / qa, q = [q0[0] + t * q1[0], q0[1] + t * q1[1], q0[2] + t * q1[2]]; if (clip && !clip(q)) continue;
          const a = q[0] / R[0], e = q[1] / R[1], g = q[2] / R[2]; let n = norm([ax[0][0] * a + ax[1][0] * e + ax[2][0] * g, ax[0][1] * a + ax[1][1] * e + ax[2][1] * g, ax[0][2] * a + ax[1][2] * e + ax[2][2] * g]);
          if (side < 0) this.put(x, y, C[2] + t, V.mul(n, -1), DN.MAT[o.inner || mat], { shift: -2, bias: o.bias }); else this.put(x, y, C[2] + t, n, m, o); break;
        }
      }
    }
    // Tapered limb: a run of shaded discs, always at least one pixel wide
    cap(a, b, ra, rb, mat, o = {}) {
      const m = DN.MAT[mat]; this.pid++; const p = this.v(a), q = this.v(b), n = Math.max(1, Math.ceil(V.len(V.sub(q, p)) * 1.6));
      for (let i = 0; i <= n; i++) {
        const k = i / n, x0 = p[0] + (q[0] - p[0]) * k, y0 = p[1] + (q[1] - p[1]) * k, z0 = p[2] + (q[2] - p[2]) * k, r = (ra + (rb - ra) * k) * this.s;
        if (r < 0.75) { this.put(Math.floor(x0), Math.floor(y0), z0 + r, [-0.3, -0.5, 0.8], m, o); continue; }
        for (let y = Math.floor(y0 - r); y <= y0 + r; y++) for (let x = Math.floor(x0 - r); x <= x0 + r; x++) { const dx = (x + 0.5 - x0) / r, dy = (y + 0.5 - y0) / r, d2 = dx * dx + dy * dy; if (d2 <= 1) { const nz = Math.sqrt(1 - d2); this.put(x, y, z0 + nz * r, [dx, dy, nz], m, o); } }
      }
    }
    tri(a, b, c, na, nb, nc, mat, o = {}) { // view-space vertices
      const m = DN.MAT[mat], x0 = Math.floor(Math.min(a[0], b[0], c[0])), x1 = Math.ceil(Math.max(a[0], b[0], c[0])), y0 = Math.floor(Math.min(a[1], b[1], c[1])), y1 = Math.ceil(Math.max(a[1], b[1], c[1]));
      const ar = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (Math.abs(ar) < 1e-4) return;
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
        const px = x + 0.5, py = y + 0.5, w1 = ((px - a[0]) * (c[1] - a[1]) - (py - a[1]) * (c[0] - a[0])) / ar, w2 = ((b[0] - a[0]) * (py - a[1]) - (b[1] - a[1]) * (px - a[0])) / ar, w0 = 1 - w1 - w2;
        if (w0 < -0.001 || w1 < -0.001 || w2 < -0.001) continue; let n = norm([na[0] * w0 + nb[0] * w1 + nc[0] * w2, na[1] * w0 + nb[1] * w1 + nc[1] * w2, na[2] * w0 + nb[2] * w1 + nc[2] * w2]), mm = m, oo = o;
        if (n[2] < 0) { n = V.mul(n, -1); if (o.inner) { mm = DN.MAT[o.inner]; oo = { shift: -1.2, bias: o.bias }; } } this.put(x, y, a[2] * w0 + b[2] * w1 + c[2] * w2, n, mm, oo);
      }
    }
    // Grid of model-space points -> smooth shaded sheet (capes, wings, robes)
    sheet(g, mat, o = {}) {
      this.pid++; const H = g.length, W = g[0].length, P = g.map(r => r.map(p => this.v(p))), N = [];
      for (let i = 0; i < H; i++) { N.push([]); for (let j = 0; j < W; j++) { const u = V.sub(P[i][Math.min(W - 1, j + 1)], P[i][Math.max(0, j - 1)]), v = V.sub(P[Math.min(H - 1, i + 1)][j], P[Math.max(0, i - 1)][j]); let n = norm(V.cross(u, v)); N[i].push(n); } }
      if (o.out || o.axis) { let sg = 0; for (let i = 0; i < H; i++) for (let j = 0; j < W; j++) sg += V.dot(N[i][j], o.axis ? V.sub(P[i][j], this.v(o.axis[i])) : this.d(o.out)); if (sg < 0) for (const r of N) for (let j = 0; j < W; j++) r[j] = V.mul(r[j], -1); }
      for (let i = 0; i < H - 1; i++) for (let j = 0; j < W - 1; j++) { const op = o.cell ? { ...o, ...o.cell(i, j) } : o; if (op.skip) continue; this.tri(P[i][j], P[i][j + 1], P[i + 1][j], N[i][j], N[i][j + 1], N[i + 1][j], op.mat || mat, op); this.tri(P[i][j + 1], P[i + 1][j + 1], P[i + 1][j], N[i][j + 1], N[i + 1][j + 1], N[i + 1][j], op.mat || mat, op); }
    }
    poly(pts, mat, o = {}) { this.pid++; const P = pts.map(p => this.v(p)); const n = norm(V.cross(V.sub(P[1], P[0]), V.sub(P[2], P[0]))); for (let i = 1; i < P.length - 1; i++) this.tri(P[0], P[i], P[i + 1], n, n, n, mat, o); }
    box(b, c, h, mat, o = {}) {
      const q = (r, f, u) => this.v(M.ap(b, [c[0] + r * h[0], c[1] + f * h[1], c[2] + u * h[2]])), face = (a, e, g, i, n) => { n = this.d(n); if (n[2] <= 0) return; this.tri(a, e, g, n, n, n, mat, o); this.tri(a, g, i, n, n, n, mat, o); };
      this.pid++; const neg = V.mul; face(q(1, -1, -1), q(1, 1, -1), q(1, 1, 1), q(1, -1, 1), b.r); face(q(-1, -1, -1), q(-1, 1, -1), q(-1, 1, 1), q(-1, -1, 1), neg(b.r, -1));
      face(q(-1, 1, -1), q(1, 1, -1), q(1, 1, 1), q(-1, 1, 1), b.f); face(q(-1, -1, -1), q(1, -1, -1), q(1, -1, 1), q(-1, -1, 1), neg(b.f, -1)); face(q(-1, -1, 1), q(1, -1, 1), q(1, 1, 1), q(-1, 1, 1), b.u); face(q(-1, -1, -1), q(1, -1, -1), q(1, 1, -1), q(-1, 1, -1), neg(b.u, -1));
    }
    // Revolved profile [[u, radiusR, radiusF], ...] with optional ridge modulation
    lathe(b, prof, mat, o = {}) {
      const seg = o.seg || 18, g = prof.map(p => { const r = []; for (let j = 0; j <= seg; j++) { const a = j / seg * 6.28318, k = 1 + (o.ridge ? o.ridge * Math.cos(a * (o.folds || 8)) * (o.ridgeAt ? o.ridgeAt(p[0]) : 1) : 0); r.push(M.ap(b, [Math.sin(a) * p[1] * k + (p[3] || 0), Math.cos(a) * (p[2] === undefined ? p[1] : p[2]) * k + (p[4] || 0), p[0]])); } return r; });
      this.sheet(g, mat, { inner: 'void', ...o, axis: prof.map(p => M.ap(b, [p[3] || 0, p[4] || 0, p[0]])) });
      if (o.cap !== false) { const t = prof[prof.length - 1][0] > prof[0][0] ? prof[prof.length - 1] : prof[0]; if (t[1] > 0.4) { this.pid++; const c = this.v(M.ap(b, [0, 0, t[0]])), n = this.d(b.u), row = g[t === prof[0] ? 0 : prof.length - 1].map(p => this.v(p)); if (n[2] > 0) for (let j = 0; j < seg; j++) this.tri(c, row[j], row[j + 1], n, n, n, o.capMat || mat, { tone: o.capTone, shift: o.shift }); } }
    }
    // Bevelled 2D blade: rows [u, left, right] in the r-u plane; the two halves catch light differently
    blade(b, rows, mat, o = {}) {
      this.pid++; const th = o.th === undefined ? 0.5 : o.th; for (let i = 0; i < rows.length - 1; i++) for (const side of [0, 1]) {
        const p = rows[i], q = rows[i + 1], mid = r => (r[1] + r[2]) / 2, e = side ? 2 : 1, a = this.v(M.ap(b, [mid(p), th, p[0]])), c = this.v(M.ap(b, [mid(q), th, q[0]])), d = this.v(M.ap(b, [q[e], 0, q[0]])), f = this.v(M.ap(b, [p[e], 0, p[0]]));
        const t = o.tones ? o.tones[side] : undefined, op = { tone: t, bias: o.bias, part: this.pid }, n = [side ? 0.5 : -0.6, -0.4, 0.7]; this.tri(a, c, d, n, n, n, mat, op); this.tri(a, d, f, n, n, n, mat, op);
      }
      if (o.edge) this.path(rows.map(r => M.ap(b, [Math.abs(r[2]) > Math.abs(r[1]) ? r[2] : r[1], 0, r[0]])), 0.5, 0.5, mat, { tone: 4, bias: (o.bias || 0) + 0.4, keep: 1 });
      if (o.spine !== false) for (let i = 0; i < rows.length - 1; i++) { const p = rows[i], q = rows[i + 1]; this.cap(M.ap(b, [(p[1] + p[2]) / 2, 0, p[0]]), M.ap(b, [(q[1] + q[2]) / 2, 0, q[0]]), 0.1, 0.1, mat, { tone: o.spineTone === undefined ? 4 : o.spineTone, bias: (o.bias || 0) + th, part: this.pid }); }
    }
    // Limb from a to b. prof: [[0..1 along the bone, half width, half depth], ...]
    limb(a, b, prof, mat, o = {}) { const d = V.sub(b, a), len = V.len(d) || 0.01; this.lathe(M.aim(a, d, o.edge || [1, 0.02, 0.01]), prof.map(([k, r, f]) => [k * len, r, f === undefined ? r : f]), mat, { seg: 14, ...o }); }
    // Tapered stroke through a list of points, drawn as one part
    path(pts, r0, r1, mat, o = {}) { const n = pts.length - 1, part = ++this.pid; for (let i = 0; i < n; i++) this.cap(pts[i], pts[i + 1], r0 + (r1 - r0) * i / n, r0 + (r1 - r0) * (i + 1) / n, mat, { ...o, part }); }
    // Resolve to art pixels. Returns { c, ox, oy, glow } with the pivot relative to the trimmed canvas; glow holds the emissive pixels for the pass above the darkness
    finish() {
      if (this.x1 < 0) return null; const { W, H, w, mats, S, SS } = this, least = SS === 3 ? 4 : 2, X0 = Math.max(0, Math.floor(this.x0 / SS) - 1), X1 = Math.min(W - 1, Math.floor(this.x1 / SS) + 1), Y0 = Math.max(0, Math.floor(this.y0 / SS) - 1), Y1 = Math.min(H - 1, Math.floor(this.y1 / SS) + 1), cw = X1 - X0 + 1, ch = Y1 - Y0 + 1, R = cw + 2, n = R * (ch + 2);
      const mat = new Uint8Array(n), part = new Uint16Array(n), z = new Float32Array(n).fill(-1e9), lv = new Float32Array(n), fix = new Int8Array(n).fill(-1), T = new Int8Array(n), nb = [1, -1, R, -R], far = 0.9 * S, id = [], wt = [], ct = [], li = [], at = [], each = fn => { for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const i = (y + 1) * R + x + 1; if (mat[i]) fn(i, y); } };
      // 1. each art pixel takes the part that covers most of it, never a blend
      for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
        let m = 0, cover = 0, thin = false; const sx = (X0 + x) * SS, sy = (Y0 + y) * SS;
        for (let b = 0; b < SS; b++) for (let a = 0; a < SS; a++) { const i = (sy + b) * w + sx + a; if (!this.mat[i]) continue; cover++; const p = this.part[i], k = this.keep[i]; let q = 0; while (q < m && id[q] !== p) q++; if (q === m) { id[m] = p; wt[m] = ct[m] = li[m] = 0; at[m++] = i; } wt[q] += k ? 2.6 : 1; ct[q]++; li[q] += this.lit[i]; if (this.z[i] > this.z[at[q]]) at[q] = i; if (k) thin = true; }
        if (cover < (thin ? least >> 1 : least)) continue; let q = 0; for (let j = 1; j < m; j++) if (wt[j] > wt[q]) q = j; const i = (y + 1) * R + x + 1; mat[i] = this.mat[at[q]]; part[i] = id[q]; z[i] = this.z[at[q]] / SS; lv[i] = li[q] / ct[q]; fix[i] = this.tone[at[q]];
      }
      // 2. few, hard tone steps, slightly darker towards the ground
      each((i, y) => { if (fix[i] >= 0) { T[i] = fix[i]; return; } const l = lv[i] - 0.34 * Math.pow(y / ch, 1.6), k = mats[mat[i]].k; T[i] = k === 'glow' ? (l > 0.5 ? 4 : l > 0 ? 3 : 2) : k === 'metal' ? (l > 0.76 ? 4 : l > 0.42 ? 3 : l > 0.05 ? 2 : 1) : l > 0.62 ? 3 : l > 0.12 ? 2 : 1; });
      // 3. absorb stray pixels into the surrounding cluster
      for (let it = 0; it < 2; it++) { const C = new Int8Array(T); each(i => { if (fix[i] >= 0) return; const cnt = [0, 0, 0, 0, 0, 0]; for (const q of nb) if (part[i + q] === part[i] && mat[i + q] === mat[i]) cnt[C[i + q]]++; if (cnt[C[i]] <= 1) { let b = 0; for (let j = 1; j < 6; j++) if (cnt[j] > cnt[b]) b = j; if (cnt[b] >= 2) T[i] = b; } }); }
      // 4. contour light on the lit side, contour shadow where another part overlaps
      const D = new Int8Array(T), glows = j => mats[mat[j]].k === 'glow'; each(i => {
        if (fix[i] >= 0 || glows(i)) return; const open = q => !mat[i + q] || (part[i + q] !== part[i] && z[i] - z[i + q] > far * 0.5), under = q => mat[i + q] && !glows(i + q) && part[i + q] !== part[i] && z[i + q] - z[i] > far;
        if (under(-R) || under(-1)) D[i] = Math.max(1, T[i] - 1); else if (under(1) || under(R)) D[i] = Math.max(0, T[i] - 1); else if ((open(-R) || open(-1)) && lv[i] > -0.1) D[i] = Math.min(5, T[i] + (mats[mat[i]].k === 'metal' ? 1 + (open(-R) && lv[i] > 0.35 ? 1 : 0) : 1)); else if (open(1) && open(R)) D[i] = Math.max(0, T[i] - 1);
        if (!mat[i + 1] && D[i] < 2) D[i]++;
      });
      // 5. outline in the darkest shade of the part it surrounds, never a uniform black line
      const out = new Pix(cw, ch); let glow = null; for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const i = (y + 1) * R + x + 1; if (mat[i]) { const m = mats[mat[i]], c = m.ramp[D[i]]; out.px(x, y, c); if (m.k === 'glow') (glow || (glow = new Pix(cw, ch))).px(x, y, c); continue; } let q = 0; for (const k of nb) if (mat[i + k] && !glows(i + k)) q = mat[i + k]; if (q) out.px(x, y, mats[q].ramp[0]); }
      const ox = this.OX - X0, oy = this.OY - Y0; return { c: out.toCanvas(), ox, oy, glow: glow && { c: glow.toCanvas(), ox, oy } };
    }
  }
  // Build a hue-shifted ramp from one key colour: shadows drift to indigo, lights to warm white
  // wear pulls a clean item colour towards cold iron
  function matFrom(hex, k = 'metal', wear = 0) { const id = hex + k + wear; if (DN.MAT[id]) return id; const c = rgb(hex).map((v, i) => v + ([58, 64, 74][i] - v) * wear), mx = (a, b, t) => '#' + [0, 1, 2].map(i => Math.round(a[i] + (b[i] - a[i]) * t).toString(16).padStart(2, '0')).join(''), D = [12, 8, 24], W = [255, 248, 226]; DN.MAT[id] = { ramp: k === 'glow' ? [mx(c, D, 0.6), mx(c, D, 0.28), hex, mx(c, W, 0.35), mx(c, W, 0.7), '#ffffff'] : [mx(c, D, 0.9), mx(c, D, 0.7), mx(c, D, 0.42), mx(c, D, 0.12), mx(c, W, 0.32), mx(c, W, 0.78)], k }; return id; }

  class LRU { constructor(n) { this.n = n; this.m = new Map(); } get(k, make) { let v = this.m.get(k); if (v !== undefined) { this.m.delete(k); this.m.set(k, v); return v; } v = make(); this.m.set(k, v); if (this.m.size > this.n) this.m.delete(this.m.keys().next().value); return v; } clear() { this.m.clear(); } }
  const tints = new WeakMap();
  function tinted(c, color) { let t = tints.get(c); if (!t) tints.set(c, t = {}); if (!t[color]) { const k = canvas(c.width, c.height), g = k.getContext('2d'); g.drawImage(c, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, k.width, k.height); t[color] = k; } return t[color]; }
  function blit(ctx, c, ox, oy, x, y, px = DN.PX, alpha = 1) { if (!c) return; ctx.imageSmoothingEnabled = false; const a = ctx.globalAlpha; if (alpha !== 1) ctx.globalAlpha = a * alpha; ctx.drawImage(c, Math.round(x) - ox * px, Math.round(y) - oy * px, c.width * px, c.height * px); ctx.globalAlpha = a; }
  Object.assign(DN, { matFrom, V, M, Pix, Forge, LRU, rng, hash2, noise, rgb, makeCanvas: canvas, tinted, blit });
})(typeof window !== 'undefined' ? (window.DungeonNight = window.DungeonNight || {}) : (globalThis.DungeonNight = globalThis.DungeonNight || {}));
