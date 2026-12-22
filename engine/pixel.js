// Pixel forge: rasterises posed parts straight into tiny pixel buffers with quantised ramps and hand-style outlines.
(function (DN) {
  'use strict';
  DN.PX = 2; // CSS pixels per art pixel
  const PITCH = 0.48, SP = Math.sin(PITCH), CP = Math.cos(PITCH);
  const L = norm([-0.52, -0.44, 0.74]), RIM = norm([0.75, -0.35, -0.35]);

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
    // w,h: buffer size; ox,oy: bottomCenter inside the buffer; face: facing in radians; s: model scale
    constructor(w, h, ox, oy, face, s = 1) {
      this.w = w; this.h = h; this.ox = ox; this.oy = oy; this.s = s; const n = w * h;
      this.z = new Float32Array(n).fill(-1e9); this.tone = new Int8Array(n); this.mat = new Array(n).fill(null); this.part = new Uint16Array(n); this.pid = 1; this.x0 = w; this.y0 = h; this.x1 = -1; this.y1 = -1;
      const c = Math.cos(face), k = Math.sin(face);
      this.A = [[-k, c, 0], [c * SP, k * SP, -CP], [c * CP, k * CP, SP]];
      this.eye = [c * CP, k * CP, SP];
    }
    v(p) { const A = this.A, s = this.s; return [(A[0][0] * p[0] + A[0][1] * p[1]) * s + this.ox, (A[1][0] * p[0] + A[1][1] * p[1] + A[1][2] * p[2]) * s + this.oy, (A[2][0] * p[0] + A[2][1] * p[1] + A[2][2] * p[2]) * s]; }
    d(p) { const A = this.A; return [A[0][0] * p[0] + A[0][1] * p[1], A[1][0] * p[0] + A[1][1] * p[1] + A[1][2] * p[2], A[2][0] * p[0] + A[2][1] * p[1] + A[2][2] * p[2]]; }
    put(x, y, z, n, m, o) {
      if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; const i = y * this.w + x; z += o.bias || 0; if (z <= this.z[i]) return;
      let t; if (o.tone !== undefined) t = o.tone; else {
        const l = n[0] * L[0] + n[1] * L[1] + n[2] * L[2]; let v;
        if (m.k === 'metal') { v = 0.16 + 0.56 * Math.max(0, l) + 0.07 * l; if (l > 0.9) v += 0.3; else if (l > 0.78) v += 0.1; } else if (m.k === 'glow') v = 0.45 + 0.5 * n[2]; else v = 0.17 + 0.54 * Math.max(0, l) + 0.09 * l;
        const r = n[0] * RIM[0] + n[1] * RIM[1] + n[2] * RIM[2]; if (r > 0.62 && m.k !== 'glow') v += 0.2;
        t = Math.floor(v * 6 + (o.shift || 0));
      }
      if (x < this.x0) this.x0 = x; if (x > this.x1) this.x1 = x; if (y < this.y0) this.y0 = y; if (y > this.y1) this.y1 = y;
      this.z[i] = z; this.tone[i] = t < 0 ? 0 : t > 5 ? 5 : t; this.mat[i] = m; this.part[i] = o.part || this.pid;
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
      if (o.spine !== false) for (let i = 0; i < rows.length - 1; i++) { const p = rows[i], q = rows[i + 1]; this.cap(M.ap(b, [(p[1] + p[2]) / 2, 0, p[0]]), M.ap(b, [(q[1] + q[2]) / 2, 0, q[0]]), 0.1, 0.1, mat, { tone: o.spineTone === undefined ? 4 : o.spineTone, bias: (o.bias || 0) + th, part: this.pid }); }
    }
    // Contour pass + trim. Returns { c, ox, oy } with the pivot relative to the trimmed canvas
    finish(o = {}) {
      const { w, h, z, tone, mat, part, s } = this; if (this.x1 < 0) return null;
      const X0 = Math.max(0, this.x0 - 1), Y0 = Math.max(0, this.y0 - 1), X1 = Math.min(w - 1, this.x1 + 1), Y1 = Math.min(h - 1, this.y1 + 1), out = new Pix(X1 - X0 + 1, Y1 - Y0 + 1), T = new Int8Array(tone), nb = [1, -1, w, -w];
      const inner = (x, y) => x > 0 && y > 0 && x < w - 1 && y < h - 1;
      // merge orphan pixels into their cluster, then darken where one part overlaps another
      for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
        const i = y * w + x, m = mat[i]; if (!m || m.k === 'glow' || !inner(x, y)) continue; let same = 0, e = 0, c = 0, ct = -1;
        for (let q = 0; q < 4; q++) { const j = i + nb[q]; if (!mat[j]) continue; if (mat[j] === m) { if (tone[j] === tone[i]) same++; else if (tone[j] === ct) c++; else if (ct < 0) { ct = tone[j]; c = 1; } } if (part[j] !== part[i]) { const dz = z[j] - z[i]; if (dz > 3.2 * s) e = 3; else if (dz > 1.1 * s && e < 1) e = 1; } }
        if (!same && c >= 3) T[i] = ct; if (e) T[i] = Math.max(0, Math.min(T[i] - e, e === 3 ? 1 : 3));
      }
      const oc = o.outline || '#07060c';
      for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
        const i = y * w + x; if (mat[i]) { out.px(x - X0, y - Y0, mat[i].ramp[T[i]]); continue; } if (o.outline === false) continue;
        if ((x > 0 && mat[i - 1] && mat[i - 1].k !== 'glow') || (x < w - 1 && mat[i + 1] && mat[i + 1].k !== 'glow') || (y > 0 && mat[i - w] && mat[i - w].k !== 'glow') || (y < h - 1 && mat[i + w] && mat[i + w].k !== 'glow')) out.px(x - X0, y - Y0, oc);
      }
      return { c: out.toCanvas(), ox: this.ox - X0, oy: this.oy - Y0 };
    }
    // Emissive pixels only, for the post-lighting pass
    glowLayer() { if (this.x1 < 0) return null; const { x0, y0, x1, y1, w, mat } = this, out = new Pix(x1 - x0 + 1, y1 - y0 + 1); let any = false; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const i = y * w + x; if (mat[i] && mat[i].k === 'glow') { any = true; out.px(x - x0, y - y0, mat[i].ramp[this.tone[i]]); } } return any ? { c: out.toCanvas(), ox: this.ox - x0, oy: this.oy - y0 } : null; }
  }
  // Build a hue-shifted ramp from one key colour: shadows drift to indigo, lights to warm white
  function matFrom(hex, k = 'metal') { const id = hex + k; if (DN.MAT[id]) return id; const c = rgb(hex), mx = (a, b, t) => '#' + [0, 1, 2].map(i => Math.round(a[i] + (b[i] - a[i]) * t).toString(16).padStart(2, '0')).join(''), D = [12, 8, 24], W = [255, 248, 226]; DN.MAT[id] = { ramp: k === 'glow' ? [mx(c, D, 0.6), mx(c, D, 0.28), hex, mx(c, W, 0.35), mx(c, W, 0.7), '#ffffff'] : [mx(c, D, 0.9), mx(c, D, 0.7), mx(c, D, 0.42), mx(c, D, 0.12), mx(c, W, 0.32), mx(c, W, 0.78)], k }; return id; }

  class LRU { constructor(n) { this.n = n; this.m = new Map(); } get(k, make) { let v = this.m.get(k); if (v !== undefined) { this.m.delete(k); this.m.set(k, v); return v; } v = make(); this.m.set(k, v); if (this.m.size > this.n) this.m.delete(this.m.keys().next().value); return v; } clear() { this.m.clear(); } }
  const tints = new WeakMap();
  function tinted(c, color) { let t = tints.get(c); if (!t) tints.set(c, t = {}); if (!t[color]) { const k = canvas(c.width, c.height), g = k.getContext('2d'); g.drawImage(c, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, k.width, k.height); t[color] = k; } return t[color]; }
  function blit(ctx, c, ox, oy, x, y, px = DN.PX, alpha = 1) { if (!c) return; ctx.imageSmoothingEnabled = false; const a = ctx.globalAlpha; if (alpha !== 1) ctx.globalAlpha = a * alpha; ctx.drawImage(c, Math.round(x) - ox * px, Math.round(y) - oy * px, c.width * px, c.height * px); ctx.globalAlpha = a; }
  Object.assign(DN, { matFrom, V, M, Pix, Forge, LRU, rng, hash2, noise, rgb, makeCanvas: canvas, tinted, blit });
})(typeof window !== 'undefined' ? (window.DungeonNight = window.DungeonNight || {}) : (globalThis.DungeonNight = globalThis.DungeonNight || {}));
