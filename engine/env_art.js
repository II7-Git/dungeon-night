// Environment art: flames, props, baked 2.5D rooms, decals and glow textures.
(function (DN) {
  'use strict';
  const { V, M, Pix, Forge, noise, hash2, rng, rgb, makeCanvas, blit, LRU } = DN, PI = Math.PI, sin = Math.sin, cos = Math.cos, I = M.id();
  const T = 16, WALL = 46; // art pixels: tile grid and wall face height
  const FLAME = { cyan: 'glowCyan', blue: 'glowBlue', red: 'glowRed', gold: 'glowGold', violet: 'glowViolet', white: 'glowWhite', green: 'glowGreen' };
  const cache = new LRU(900);

  // ---------- fire: looping noise carved by a teardrop, quantised to 5 tones ----------
  const FN = 16;
  function flameFrame(size, color, f) {
    return cache.get(`fl${size}${color}${f}`, () => {
      const w = Math.round(size * 1.5) + 4, h = Math.round(size * 2.1) + 6, P = new Pix(w, h), ramp = DN.MAT[FLAME[color]].ramp, cx = w / 2, by = h - 2, t = f / FN;
      const loop = (x, y) => { const a = noise(x, y + t * 6, 7), b = noise(x, y + t * 6 - 6, 7); return a * (1 - t) + b * t; };
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const v = (by - y) / (h - 3), sway = (loop(0.5, v * 2.2) - 0.5) * size * 0.75 * v, dx = Math.abs(x + 0.5 - cx - sway) / (size * 0.62), body = 1 - dx / Math.max(0.05, Math.pow(Math.max(0, 1 - v), 0.62) * (v < 0.16 ? 0.62 + v * 2.4 : 1)); if (v < 0) continue;
        const e = body + (loop(x * 5.2 / size, v * 5) - 0.52) * (0.5 + v * 1.5) - v * 0.18; if (e > 0.06) P.px(x, y, ramp[e > 0.82 ? 5 : e > 0.6 ? 4 : e > 0.36 ? 3 : e > 0.18 ? 2 : 1]);
      }
      const r = rng(f % 4 + 3); for (let i = 0; i < 3; i++) { const ph = (t + i / 3) % 1, x = cx + sin(ph * 5 + i * 2) * size * 0.4 + (r() - 0.5), y = by - size * 0.7 - ph * size * 1.4; if (y > 0) P.px(x, y, ramp[ph < 0.5 ? 4 : 2]); }
      return { c: P.toCanvas(), ox: Math.round(cx), oy: by };
    });
  }
  function drawFlame(ctx, s) { const f = Math.floor((s.time || 0) * 14 + (s.phase || 0)) % FN, b = flameFrame(s.size || 9, s.color || 'gold', f); blit(ctx, b.c, b.ox, b.oy, s.x, s.y, s.px || DN.PX, s.alpha === undefined ? 1 : s.alpha); }

  // Banded radial glow, baked once per colour/radius (keeps the light itself on the pixel grid)
  function glowTex(r, color) { return cache.get(`gl${r}${color}`, () => { const c = makeCanvas(r * 2, r * 2), g = c.getContext('2d'), im = g.createImageData(r * 2, r * 2), q = rgb(color); for (let y = 0; y < r * 2; y++) for (let x = 0; x < r * 2; x++) { const d = Math.hypot(x + 0.5 - r, y + 0.5 - r) / r; if (d >= 1) continue; const k = Math.pow(1 - d, 1.7) * 12, b = Math.floor(k), a = (b + (k - b > ((x + y * 2) % 4 + 0.5) / 4 ? 1 : 0)) / 12, i = (y * r * 2 + x) * 4; im.data[i] = q[0]; im.data[i + 1] = q[1]; im.data[i + 2] = q[2]; im.data[i + 3] = Math.min(255, a * 255); } g.putImageData(im, 0, 0); return c; }); }
  function drawGlow(ctx, s) { const px = s.px || DN.PX, r = Math.max(2, Math.round(s.radius / px)), c = glowTex(r, s.color); const o = ctx.globalCompositeOperation; ctx.globalCompositeOperation = s.op || 'lighter'; blit(ctx, c, r, r, s.x, s.y, px, s.alpha === undefined ? 0.5 : s.alpha); ctx.globalCompositeOperation = o; }

  // Darkness layer on the art-pixel grid. lights: [{x, y, radius, alpha}] in screen px
  let dark = null;
  function drawDarkness(ctx, s) {
    const px = s.px || DN.PX, w = Math.ceil(s.w / px), h = Math.ceil(s.h / px); if (!dark || dark.width !== w || dark.height !== h) dark = makeCanvas(w, h); const g = dark.getContext('2d'); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, w, h); g.fillStyle = s.ambient; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'destination-out';
    for (const l of s.lights) { const r = Math.max(2, Math.round(l.radius / px)); g.globalAlpha = l.alpha === undefined ? 1 : l.alpha; g.drawImage(glowTex(r, '#ffffff'), Math.round(l.x / px) - r, Math.round(l.y / px) - r); g.drawImage(glowTex(r, '#ffffff'), Math.round(l.x / px) - r, Math.round(l.y / px) - r); }
    g.globalAlpha = 1; ctx.imageSmoothingEnabled = false; ctx.drawImage(dark, 0, 0, w * px, h * px);
  }

  // ---------- props ----------
  const stoneOf = f => DN.THEME[f || 1].stone, at = (r, f, u) => ({ ...I, t: [r, f, u] });
  const PROP = {
    pillar(F, o) { const s = stoneOf(o.floor); F.box(I, [0, 0, 1.6], [9.5, 8, 1.6], s); F.box(I, [0, 0, 4.2], [8, 6.8, 1.1], s); F.lathe(I, [[5, 6.6], [6.6, 5.6], [30, 5.2], [32, 6.2]], s, { seg: 24, folds: 8, ridge: 0.05 }); F.lathe(I, [[17, 5.9], [19, 5.9]], 'gold', { cap: false }); F.box(I, [0, 0, 33.4], [8, 6.8, 1.4], s); F.box(I, [0, 0, 36], [9.5, 8, 1.5], s); F.ell(I, [0, 6, 24], [2.4, 1.4, 2.8], 'bone'); for (const q of [1, -1]) F.ell(I, [0.95 * q, 7.3, 24.2], [0.6, 0.4, 0.7], 'void', { bias: 1, tone: 0 }); F.box(I, [0, 6.6, 21.2], [1.3, 0.8, 0.8], 'bone'); },
    rubble(F, o) { const s = stoneOf(o.floor); F.box(I, [0, 0, 1.6], [9.5, 8, 1.6], s); F.lathe(I, [[3, 6.6], [8, 5.6], [11, 4.6], [13, 1]], s, { seg: 9 }); const r = rng(5); for (let i = 0; i < 9; i++) F.box(M.at(M.yaw(r() * 3), [r() * 22 - 11, r() * 12 - 5, 1]), [0, 0, 0], [1.4 + r() * 1.6, 1.4, 1.2 + r()], s); },
    urn(F) { F.lathe(I, [[0, 3.4], [2, 5], [6, 6.6], [10, 6], [12.4, 3.6], [14, 3.4], [15.4, 4.8]], 'clay', { capMat: 'void', capTone: 0 }); F.lathe(I, [[6.4, 6.8], [8, 6.7]], 'crimson', { cap: false }); F.lathe(I, [[9.4, 6.5], [10, 6.4]], 'gold', { cap: false }); for (const q of [1, -1]) { F.cap([5.6 * q, 0, 10], [7.6 * q, 0, 12.6], 0.8, 0.8, 'clay'); F.cap([7.6 * q, 0, 12.6], [4 * q, 0, 14], 0.8, 0.7, 'clay'); } },
    barrel(F) { F.lathe(I, [[0, 5.4], [4, 6.6], [9, 6.8], [13, 6.2], [15.4, 5.4]], 'wood', { seg: 24, folds: 12, ridge: 0.035 }); for (const u of [2.4, 11.6]) F.lathe(I, [[u, 6.7], [u + 1.6, 6.9]], 'iron', { cap: false }); F.box(I, [0, 0, 15.6], [3.6, 0.4, 0.2], 'wood', { shift: -1.5 }); },
    // Three grades: a battered crate, an iron-bound coffer, a crowned reliquary
    chest(F, o) {
      const g = o.tier || 0, [body, trim, z0] = [['wood', 'iron', 0], ['iron', 'steel', 0], ['obsidian', 'gold', 3.4]][g], hw = [9, 10, 10][g], B = at(0, 0, z0);
      const lid = o.open ? M.mul(M.at(B, [0, -6, 9]), M.pitch(-1.75)) : M.at(B, [0, -6, 9]), bow = (x, w, r, m) => F.lathe(M.mul(M.at(lid, [x, 6, 0]), M.roll(PI / 2)), [[0, r, r + 1], [w, r, r + 1]], m, { seg: 20 });
      if (g === 2) { F.box(I, [0, 0, 0.9], [12.4, 8, 0.9], stoneOf(o.floor)); for (const x of [-9.4, 9.4]) for (const y of [-5, 5.4]) F.ell(I, [x, y, 2.8], [1.7, 1.7, 1.7], 'gold'); }
      F.box(B, [0, 0, 4.4], [hw, 6, 4.4], body); bow(-hw, hw * 2, 5.2, body);
      for (const x of g === 0 ? [-6.4, 6.4] : [-hw + 1, 0, hw - 1]) { const w = g === 0 ? 0.8 : 1.1; F.box(B, [x, 0, 4.4], [w, 6.4, 4.6], trim); bow(x - w, w * 2, 5.7, trim); }
      if (g === 0) { for (const u of [3, 5.8]) F.box(B, [0, 6.1, u], [8.8, 0.2, 0.3], 'void', { tone: 1 }); F.box(M.mul(M.at(B, [2.4, 6.6, 4.4]), M.roll(0.5)), [0, 0, 0], [3.6, 0.4, 0.8], 'wood', { shift: 1 }); }
      if (g > 0) for (const x of [-hw / 2, hw / 2]) for (const u of [2, 6.6]) F.ell(B, [x, 6.2, u], [0.8, 0.6, 0.8], trim, { bias: 0.4 });
      if (g === 2) { F.box(B, [0, 0, 8.6], [10.6, 6.6, 0.7], 'gold'); F.box(B, [0, 0, 0.6], [10.6, 6.6, 0.7], 'gold'); for (const x of [-hw / 2, hw / 2]) F.ell(B, [x, 6.4, 4.4], [1.5, 0.7, 1.7], 'glowRed', { tone: 3, bias: 0.5 }); }
      if (o.open) { F.box(B, [0, 0, 8.9], [hw - 1.4, 4.8, 0.3], g ? 'glowGold' : 'void', { tone: g ? 3 : 1 }); const r = rng(9); for (let i = 0; i < [5, 16, 22][g]; i++) F.ell(B, [r() * 15 - 7.5, r() * 8 - 4, 9.4 + (g === 2 ? r() * 1.6 : 0)], [1.2, 1.2, 0.7], 'gold'); return; }
      F.box(B, [0, 6.6, 8], [2, 0.7, 2.4], trim); F.ell(B, [0, 7.6, 7.6], [0.7, 0.5, 1], 'void', { tone: 0, bias: 1 });
      if (g === 2) for (let i = -2; i <= 2; i++) { const h = [4.6, 3, 2.2][Math.abs(i)]; F.cap([i * 2.3, 0, z0 + 14.6], [i * 2.7, 0, z0 + 15.4 + h], 0.9, 0.35, 'gold'); if (!i) F.ell(I, [0, 1, z0 + 16.6], [1, 0.8, 1.2], 'glowRed', { tone: 4, bias: 1 }); }
    },
    // The more blood it asks for, the worse it looks: a dry basin, an altar fed with bones, a thing that waits with open arms
    shrine(F, o) {
      const g = o.tier || 0, s = stoneOf(o.floor), wet = o.off ? 'crimson' : 'glowRed', skull = (x, y, u, k = 1, m = 'bone') => { F.ell(I, [x, y, u], [2.1 * k, 1.9 * k, 2.2 * k], m); F.box(I, [x, y + 0.8 * k, u - 2 * k], [1.2 * k, 0.9 * k, 0.8 * k], m); for (const q of [1, -1]) F.ell(I, [x + 0.85 * q * k, y + 1.7 * k, u - 0.1 * k], [0.6 * k, 0.5 * k, 0.75 * k], 'void', { tone: 0, bias: 1.2 }); };
      const drip = (x, u0, u1, y = 7.4) => { F.cap([x, y, u0], [x, y + 0.2, u1], 0.7, 0.5, 'crimson', { bias: 0.6 }); F.ell(I, [x, y + 0.2, u1], [0.9, 0.6, 1], 'crimson', { bias: 0.7 }); };
      if (g === 0) {
        F.box(I, [0, 0, 1.4], [14, 8, 1.4], s); F.lathe(I, [[2.6, 6], [5, 4.4], [10, 4]], s, { folds: 6, ridge: 0.06 }); F.lathe(I, [[10, 4.6], [12, 8], [15, 9.6], [16, 9.6]], s, { seg: 18, capMat: wet, capTone: 1 }); drip(-3, 14, 8.6, 7.8); F.box(M.mul(M.at(I, [10.4, 5, 3.2]), M.yaw(0.5)), [0, 0, 0], [2, 1.4, 1.1], s); return;
      }
      F.ell(I, [0, 4, 0.3], [g === 1 ? 19 : 22, g === 1 ? 10 : 12, 0.5], 'crimson', { shift: -1 }); F.box(I, [0, 0, 1.4], [17, 9, 1.4], s); F.box(I, [0, 0, 7], [13, 6.6, 4.4], s); F.box(I, [0, 0, 12.4], [16, 8.6, 1.4], s); F.box(I, [0, 0, 13.9], [g === 1 ? 8 : 13, 8.4, 0.25], 'crimson'); for (const [x, u] of g === 1 ? [[-6, 6], [2, 3.6], [6.4, 8]] : [[-11, 5], [-6, 2.8], [6, 2.4], [11, 6]]) drip(x, 13.4, u, 8.4);
      if (g === 1) {
        for (const q of [1, -1]) { for (let i = 0; i < 4; i++) { const h = 17 + i * 3.6; F.path([[q * (13 - i), -5, 13], [q * (15.4 - i * 0.6), -4, h], [q * (10.4 - i * 1.2), -1, h + 6 + i]], 1.15 - i * 0.1, 0.4, 'bone'); } skull(9.6 * q, 5.6, 16, 1.05); skull(14 * q, 6.6, 3, 1); }
        F.lathe(at(0, 1, 14), [[0, 2.4], [1.6, 1.4], [4, 4.8], [7, 6]], 'iron', { capMat: wet, capTone: 2, folds: 8, ridge: 0.05 }); skull(0, 7.6, 7.4, 1.3); return;
      }
      // hooded mourner rising out of the altar, split open, arms spread over it
      F.lathe(at(0, -3, 13), [[0, 9.4, 5.4], [7, 6.6, 4.6], [16, 7.6, 4.8], [21, 4, 3.6]], 'black', { folds: 9, ridge: 0.09 });
      F.ell(I, [0, 0.4, 23], [2.9, 3.4, 7], 'void', { tone: 0 }); for (let i = 0; i < 5; i++) for (const q of [1, -1]) F.path([[4.2 * q, 0.6, 18.4 + i * 2.6], [3 * q, 3.6, 18 + i * 2.6], [0.8 * q, 4.2, 17.2 + i * 2.6]], 0.75, 0.35, 'bone', { bias: 0.4 }); F.ell(I, [0, 3, 22.4], [1.5, 1, 1.9], wet, { tone: o.off ? 2 : 4, bias: 1 });
      F.ell(I, [0, -2, 37], [5.4, 5, 6], 'black'); F.ell(I, [0, 0.8, 36], [3.7, 3.2, 4.6], 'void', { tone: 0 }); for (const q of [1, -1]) F.ell(I, [1.75 * q, 4.1, 37.2], [0.75, 0.5, 0.9], wet, { tone: o.off ? 1 : 4, bias: 1.4 }); F.ell(I, [0, 3.7, 33.6], [1.6, 0.8, 2.4], 'void', { tone: 0, bias: 1.2 }); for (const q of [1, -1]) F.box(I, [1.7 * q, 3, 33.8], [0.4, 0.5, 2.2], 'bone', { bias: 0.6 });
      for (const q of [1, -1]) {
        F.path([[6 * q, -2, 31], [13.4 * q, -1, 34.6]], 2.5, 1.9, 'black'); F.path([[13.4 * q, -1, 34.6], [18.4 * q, 3, 27.4]], 1.05, 0.9, 'bone'); for (let i = -1; i <= 1; i++) F.path([[18.4 * q, 3, 27.4], [(19.6 + i * 1.7) * q, 4.8, 25], [(19 + i * 2) * q, 5.6, 21.6]], 0.65, 0.3, 'bone');
        F.path([[13.4 * q, -1, 33.4], [13 * q, -1, 27], [14.4 * q, -1, 22]], 1.5, 0.3, 'black'); skull(10.4 * q, 6, 16, 1.05); skull(15.2 * q, 7.6, 3, 1.05); skull(8.4 * q, 9.4, 2.4, 0.9); F.cap([13.6 * q, 1, 13.6], [13.6 * q, 1, 18], 1.3, 1.1, 'ivory');
      }
      skull(0, 7.8, 7.4, 1.5);
    },
    brazier(F) { for (let i = 0; i < 3; i++) { const a = i / 3 * 2 * PI + 0.52; F.cap([sin(a) * 6.6, cos(a) * 6, 0], [sin(a) * 2.6, cos(a) * 2.4, 10], 0.8, 0.9, 'iron'); F.ell(I, [sin(a) * 6.8, cos(a) * 6.2, 0.7], [1.3, 1.3, 0.9], 'bronze'); } F.lathe(I, [[4, 2.4], [5, 2.6]], 'bronze'); F.lathe(I, [[9, 3], [11, 6], [14, 7.8], [15.4, 8]], 'iron', { capMat: 'void', capTone: 1, folds: 8, ridge: 0.03 }); F.lathe(I, [[14.6, 8.4], [16, 8.6]], 'bronze', { cap: false }); for (let i = 0; i < 8; i++) { const a = i / 8 * 2 * PI; F.cap([sin(a) * 8.3, cos(a) * 8.3, 15.6], [sin(a) * 9.4, cos(a) * 9.4, 18.6], 0.8, 0.15, 'iron'); } },
    sconce(F) { F.box(I, [0, -1, 5], [2.2, 0.8, 4.4], 'iron'); F.cap([0, 0, 4], [0, 3.4, 5.4], 0.8, 0.9, 'iron'); F.lathe(at(0, 3.6, 5.4), [[0, 1.4], [2.6, 3], [3.6, 3.1]], 'bronze', { capMat: 'void', capTone: 0 }); },
    candles(F) { const r = [[0, 0, 9], [-4, 1.4, 6], [3.6, 1.8, 4.6], [-1.4, 4, 3.4], [5.6, -1.4, 7]]; F.ell(I, [0.4, 1, 0.4], [8, 5.6, 0.9], 'ivory'); for (const [x, y, h] of r) { F.cap([x, y, 0.4], [x, y, h], 1.5, 1.3, 'ivory'); F.ell(I, [x, y, h + 1.6], [0.35, 0.35, 0.4], 'void', { tone: 1 }); } },
    bonfire(F, o) { const r = rng(3); for (let i = 0; i < 14; i++) { const a = i / 14 * 2 * PI; F.ell(I, [sin(a) * 11, cos(a) * 9.4, 1], [2.3, 2, 1.9], stoneOf(o.floor)); } F.ell(I, [0, 0, 0.6], [9.4, 8, 1.4], 'black'); for (let i = 0; i < 9; i++) { const a = r() * 6.3; F.cap([sin(a) * 7, cos(a) * 6, 0.8], [sin(a + 2.6) * 3, cos(a + 2.6) * 3, 2.8], 0.9, 0.8, i % 3 ? 'bone' : 'wood'); } F.ell(I, [5.4, 4.6, 2.4], [2, 2, 2], 'bone'); F.blade(M.aim([0, 0, 4], [0.12, 0, 1], [1, 0, 0]), [[-3, -1.1, 1.1], [17, -1.2, 1.2]], 'iron'); const h = M.aim([0, 0, 4], [0.12, 0, 1], [1, 0, 0]); F.cap(M.ap(h, [-5, 0, 17.6]), M.ap(h, [5, 0, 17.6]), 1, 1, 'bronze'); F.cap(M.ap(h, [0, 0, 18]), M.ap(h, [0, 0, 24]), 0.9, 0.9, 'leather'); F.ell(h, [0, 0, 25], [1.6, 1.4, 1.6], 'bronze'); },
    altar(F, o) { const s = stoneOf(o.floor); F.box(I, [0, 0, 1.4], [18, 10, 1.4], s); F.box(I, [0, 0, 7], [14, 7, 4.4], s); F.box(I, [0, 0, 12.4], [16.4, 8.8, 1.4], s); F.box(I, [0, 7.2, 7], [3.4, 0.4, 3.6], 'crimson'); F.box(I, [0, 0, 13.9], [5, 9, 0.2], 'crimson'); F.lathe(at(0, 0, 14), [[0, 2.2], [1.6, 1], [4, 1], [6, 4.6], [9, 5.4]], 'gold', { capMat: 'glowRed', capTone: 1 }); for (const q of [1, -1]) { F.cap([12.6 * q, 2, 13.6], [12.6 * q, 2, 18 + q], 1.4, 1.3, 'ivory'); F.cap([9.6 * q, -3, 13.6], [9.6 * q, -3, 20 - q], 1.3, 1.2, 'ivory'); F.ell(I, [11 * q, 7.4, 8], [1.8, 1.2, 2.2], 'bone'); } },
    covenant(F, o) { const s = stoneOf(o.floor); F.box(I, [0, 0, 1.4], [13, 9, 1.4], s); F.lathe(I, [[2.6, 6.4], [5, 4.6], [12, 4], [14, 6]], s, { folds: 6, ridge: 0.06 }); const b = M.mul(at(0, 1, 16), M.pitch(-0.45)); F.box(b, [0, 0, 0], [9.6, 6.6, 0.9], 'leather'); for (const q of [1, -1]) { F.box(M.mul(M.at(b, [4.6 * q, 0, 1.3]), M.roll(q * -0.08)), [0, 0, 0], [4.4, 5.8, 0.7], 'ivory'); for (let i = 0; i < 4; i++) F.cap(M.ap(b, [2 * q, 3.6 - i * 2.4, 2.2]), M.ap(b, [7.2 * q, 3.6 - i * 2.4, 2.2]), 0.3, 0.3, 'glowRed', { tone: 1, bias: 0.6 }); } F.cap([8, -3, 16], [11, -4, 26], 0.5, 0.9, 'ivory'); F.lathe(I, [[7, 5.2], [8.4, 5.2]], 'iron', { cap: false }); },
    pedestal(F, o) { const s = stoneOf(o.floor); F.box(I, [0, 0, 1.4], [9, 6.4, 1.4], s); F.box(I, [0, 0, 5.6], [6.4, 4.6, 3], s); F.box(I, [0, 0, 9.4], [8.4, 6, 1.1], s); F.box(I, [0, 4.8, 5.6], [2.2, 0.3, 1.8], 'gold'); },
    powder(F) { F.lathe(I, [[0, 5.4], [4, 6.4], [9, 6.6], [13, 6], [15, 5.2]], 'iron', { seg: 20, capMat: 'glowRed', capTone: 1 }); for (const u of [2.6, 11]) F.lathe(I, [[u, 6.6], [u + 1.5, 6.8]], 'bronze', { cap: false }); F.ell(I, [0, 6.4, 7.4], [2.2, 0.8, 2.2], 'glowRed', { tone: 2 }); for (const q of [1, -1]) F.ell(I, [0.9 * q, 7.1, 7.8], [0.5, 0.4, 0.6], 'void', { tone: 0, bias: 1 }); },
    grave(F, o) { F.box(I, [0, 0, 6], [6, 2, 6], stoneOf(o.floor)); F.lathe(M.mul(at(0, 2, 12), M.pitch(-PI / 2)), [[0, 6, 5], [4, 6, 5]], stoneOf(o.floor), { seg: 18 }); F.box(I, [0, 2.2, 10], [0.8, 0.4, 4], 'void', { tone: 1 }); F.box(I, [0, 2.2, 11.4], [2.6, 0.4, 0.8], 'void', { tone: 1 }); },
    statue(F, o) { const s = stoneOf(o.floor); F.box(I, [0, 0, 3], [8, 7, 3], s); F.box(I, [0, 0, 7], [6.6, 5.8, 1.2], s); F.lathe(at(0, 0, 8), [[0, 6, 5], [8, 4.4, 4], [15, 5.2, 4], [18, 3, 3]], s, { folds: 7, ridge: 0.07 }); F.ell(I, [0, 0.6, 28.6], [4, 4.4, 4.6], s); F.ell(I, [0, 2, 28], [2.6, 3.2, 3], 'void', { tone: 1 }); for (const q of [1, -1]) F.cap([5 * q, 0, 23], [1 * q, 5.4, 19], 1.7, 1.5, s); F.blade(M.aim([0, 6.4, 20], [0, 0, -1], [1, 0, 0]), [[-1, -1.4, 1.4], [10, -1.1, 1.1], [12.4, 0, 0]], s); F.cap([-3.4, 6.4, 21], [3.4, 6.4, 21], 0.9, 0.9, s); }
  };
  const PSIZE = { pillar: [70, 80, 60], brazier: [60, 60, 46], altar: [70, 70, 50], covenant: [60, 70, 52], shrine: [80, 88, 66], statue: [60, 80, 62] };
  const FIRE = { brazier: [[0, 0, -14, 11]], bonfire: [[0, 0, -3, 12]], sconce: [[0, 0, -7, 7]], candles: [[0, 0, -9, 3], [-4, 1, -7, 3], [4, 1, -5, 3], [-1, 2, -4, 3], [6, -1, -7, 3]], altar: [[-13, 1, -17, 3], [13, 1, -18, 3], [-10, -1, -19, 3], [10, -1, -17, 3]] };
  const SHRINE_FIRE = [[[0, 0, -11, 6]], [[0, 1, -16, 8]], [[-14, 1, -15, 4], [14, 1, -15, 4]]]; // flames grow with the grade
  function bakeProp(s) { return cache.get(`pr${s.kind}${s.floor || 1}${s.open ? 1 : 0}${s.tier || 0}${s.kind === 'shrine' && s.off ? 'x' : ''}`, () => { const z = PSIZE[s.kind] || [64, 64, 48], F = new Forge(z[0], z[1], z[0] >> 1, z[2], PI / 2); /* face the viewer: mirror r so +r is screen right */ F.A = F.A.map(r => [-r[0], r[1], r[2]]); PROP[s.kind](F, s); const b = F.finish(); F.free(); return b; }); }

  function portal(ctx, s) {
    const px = s.px || DN.PX, f = Math.floor((s.time || 0) * 12) % 24, ramp = DN.MAT[{ 1: 'glowRed', 2: 'glowBlue', 3: 'glowViolet' }[s.floor || 1]].ramp;
    const b = cache.get(`po${f}${s.floor}`, () => { const w = 44, h = 58, P = new Pix(w, h), cx = 22, cy = 30, t = f / 24; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const dx = (x + 0.5 - cx) / 17, dy = (y + 0.5 - cy) / 25, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx); if (d > 1.12) continue; const sw = sin(a * 3 + d * 9 - t * 2 * PI * 3), rim = d > 0.86; if (rim) { if (d < 1.0 + 0.09 * sin(a * 8 + t * 2 * PI * 2)) P.px(x, y, ramp[d < 0.92 ? 5 : d < 1 ? 3 : 1]); } else P.px(x, y, sw > 0.72 ? ramp[3] : sw > 0.3 ? ramp[1] : d < 0.25 ? '#08040f' : ramp[0]); } return P.toCanvas(); });
    blit(ctx, b, 22, 54, s.x, s.y, px, s.alpha);
  }
  function drawProp(ctx, s) {
    const px = s.px || DN.PX, L = s.layer; if (s.kind === 'portal') { if (L !== 'body') portal(ctx, s); return; }
    const b = bakeProp(s); if (L !== 'fx') blit(ctx, b.c, b.ox, b.oy, s.x, s.y, px); if (L !== 'body') { if (b.glow) blit(ctx, b.glow.c, b.glow.ox, b.glow.oy, s.x, s.y, px); const col = s.flame || DN.THEME[s.floor || 1].flame; (s.kind === 'shrine' ? SHRINE_FIRE[s.tier || 0] : FIRE[s.kind] || []).forEach(([x, y, u, z], i) => { if (!s.off) drawFlame(ctx, { x: s.x + x * px, y: s.y + (y + u) * px, time: s.time || 0, phase: i * 5 + (s.x % 7), size: z, color: s.kind === 'candles' || s.kind === 'altar' ? 'gold' : s.kind === 'shrine' ? 'red' : col, px }); }); }
  }

  // ---------- 2.5D room baking ----------
  const shade = (h, k) => { const c = rgb(h), t = k > 0 ? [235, 225, 205] : [6, 4, 14], a = Math.abs(k); return '#' + c.map((v, i) => Math.round(v + (t[i] - v) * a).toString(16).padStart(2, '0')).join(''); };
  function floorTiles(P, x0, y0, w, h, th, seed) {
    const st = DN.MAT[th.stone].ramp, base = [shade(st[1], 0.05), shade(st[2], -0.32), shade(st[2], -0.18), shade(st[2], -0.05)], R = rng(seed), used = new Set(), gw = Math.ceil(w / T), gh = Math.ceil(h / T);
    P.rect(x0, y0, w, h, th.mortar);
    for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) {
      if (used.has(gx + gy * 999)) continue; let sw = 1, sh = 1; const q = R(); if (q < 0.3 && gx + 1 < gw && !used.has(gx + 1 + gy * 999)) sw = 2; else if (q < 0.42 && gy + 1 < gh) sh = 2; else if (q < 0.52 && gx + 1 < gw && gy + 1 < gh && !used.has(gx + 1 + gy * 999)) sw = sh = 2;
      for (let j = 0; j < sh; j++) for (let i = 0; i < sw; i++) used.add(gx + i + (gy + j) * 999);
      const X = x0 + gx * T, Y = y0 + gy * T, W = Math.min(sw * T, x0 + w - X) - 1, H = Math.min(sh * T, y0 + h - Y) - 1, tone = R(), sunk = R() < 0.07, chip = [R(), R(), R(), R()].map(v => v < 0.35 ? 2 + (v * 9 | 0) : 1);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const cs = [x + y, W - 1 - x + y, x + H - 1 - y, W - 1 - x + H - 1 - y]; if (cs[0] < chip[0] || cs[1] < chip[1] || cs[2] < chip[2] || cs[3] < chip[3]) continue;
        const n = noise((X + x) / 9, (Y + y) / 9, seed) * 0.82 + noise((X + x) / 3.2, (Y + y) / 3.2, seed + 1) * 0.18; let l = 0.8 + tone * 1.2 + (n - 0.5) * 1.5 - (sunk ? 1 : 0); let c = base[Math.max(0, Math.min(3, Math.round(l)))];
        if (y === 0 || x === 0) c = shade(c, sunk ? -0.35 : 0.13); else if (y === H - 1 || x === W - 1) c = shade(c, -0.38); else if (y === 1 && hash2(X + x, Y, 3) < 0.4) c = shade(c, 0.06); else if (hash2(X + x, Y + y, 11) < 0.007) c = shade(c, -0.3);
        P.px(X + x, Y + y, c);
      }
      if (R() < 0.2) { let x = X + 3 + R() * (W - 6), y = Y + 1, a = 1.2 + R(); for (let i = 0; i < W * 0.9; i++) { a += (R() - 0.5) * 1.1; x += cos(a); y += Math.abs(sin(a)); if (x < X + 1 || x > X + W - 2 || y > Y + H - 2) break; P.px(x, y, th.mortar); if (R() < 0.6) P.px(x + 1, y, shade(base[3], 0.12)); } }
    }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const n = noise((x0 + x) / 26, (y0 + y) / 26, seed + 9) * 0.7 + noise((x0 + x) / 5, (y0 + y) / 5, seed + 5) * 0.3; if (n > 0.64) { const d = n > 0.7 ? 120 : 70; if (n > 0.67 || (x + y) % 2) P.px(x0 + x, y0 + y, th.stain[n > 0.72 ? 1 : 0], d); } }
  }
  function wallFace(P, x0, y0, w, h, th, seed) {
    const st = DN.MAT[th.stone].ramp, R = rng(seed + 77); P.rect(x0, y0, w, h, th.mortar); let y = 5, row = 0;
    while (y < h - 6) { const bh = [8, 7, 9, 8][row % 4], bhh = Math.min(bh, h - 6 - y); let x = -(R() * 10 | 0); while (x < w) { const bw = 11 + (R() * 9 | 0), tn = R(), miss = R() < 0.008; for (let j = 0; j < bhh - 1; j++) for (let i = 0; i < bw - 1; i++) { const X = x + i; if (X < 0 || X >= w || miss) continue; if ((i === 0 || i === bw - 2) && (j === 0 || j === bhh - 2)) continue; const v = j / bhh, g = 1 - (y + j) / h, n = noise((x0 + X) / 5, (y0 + y + j) / 5, seed); let l = 1.05 + g * 1.3 + tn * 0.75 + (n - 0.5) * 0.8; if (j === 0) l += 0.95; if (i === 0) l += 0.35; if (j === bhh - 2) l -= 1.1; if (i === bw - 2) l -= 0.5; P.px(x0 + X, y0 + y + j, st[Math.max(0, Math.min(4, Math.round(l)))]); } x += bw; } y += bh; row++; }
    for (let x = 0; x < w; x++) { for (let j = 0; j < 5; j++) P.px(x0 + x, y0 + j, st[j === 0 ? 5 : j === 1 ? 4 : j === 2 ? 3 : j === 3 ? 2 : 0]); if (x % 14 === 0) { P.px(x0 + x, y0 + 1, st[1]); P.px(x0 + x, y0 + 2, st[1]); } for (let j = 0; j < 6; j++) P.px(x0 + x, y0 + h - 6 + j, st[j === 0 ? 4 : j < 3 ? 3 : j < 5 ? 2 : 0]); if (x % 18 === 3) for (let j = 0; j < 6; j++) P.px(x0 + x, y0 + h - 6 + j, st[0]); }
  }
  function archNiche(P, cx, y0, h, th, kind, seed) { // gothic pointed recess, window or door
    const st = DN.MAT[th.stone].ramp, hw = kind === 'door' ? 15 : 9, top = y0 + (kind === 'door' ? 5 : 8), bot = y0 + h - (kind === 'door' ? 0 : 7); const inside = (x, y, g) => { const dx = Math.abs(x - cx) - g, sp = top + hw * 1.25; if (y > sp) return dx < hw; const k = (sp - y) / (hw * 1.35); return y >= top - g && dx < hw * Math.sqrt(Math.max(0, 1 - k * k * 0.9)) * (1 - k * 0.12); };
    for (let y = y0; y < bot; y++) for (let x = cx - hw - 5; x <= cx + hw + 5; x++) { if (inside(x, y, 0)) { const v = (y - top) / (bot - top); P.px(x, y, kind === 'door' ? (v > 0.75 ? shade(st[0], -0.2) : '#050409') : v < 0.25 ? '#050409' : shade(st[0], -0.35)); } else if (inside(x, y, 3.4) && y > y0 + 1) { const e = inside(x, y, 1.2); P.px(x, y, st[e ? 2 : x < cx ? 5 : 4]); if (hash2(x >> 2, y >> 2, seed) < 0.2) P.px(x, y, st[3]); } }
    if (kind === 'glass') { // a broken stained window with cold light behind it
      const C = [['#16294a', '#274a7c', '#6fa6d8'], ['#33191f', '#6a2a33', '#b5594f'], ['#3a2a14', '#7a5a24', '#d8b45c'], ['#1a2f2c', '#2f5a52', '#7fb0a0']], R = rng(seed + cx), hole = [cx - 4 + R() * 8, top + 9 + R() * 12];
      for (let y = top; y < bot; y++) for (let x = cx - hw; x <= cx + hw; x++) { if (!inside(x, y, 0)) continue; const u = x - cx, v = y - top, rose = Math.hypot(u, v - 9), lead = u === 0 || (rose > 5.2 && rose < 6.4) || (rose >= 6.4 && (v + Math.abs(u)) % 8 === 0) || Math.abs(u) === hw - 1; if (Math.hypot(x - hole[0], (y - hole[1]) * 0.8) < 3.4 + hash2(x, y, seed) * 2.2) { P.px(x, y, '#0a1222'); continue; } if (lead) { P.px(x, y, '#07080d'); continue; } const q = rose <= 5.2 ? 2 : Math.floor(hash2((u + 40) >> 2, (v + Math.abs(u)) >> 3, seed + cx) * 4), l = hash2(x, y, 5) < 0.12 ? 2 : v / (bot - top) + hash2(x >> 1, y >> 1, 8) * 0.35 < 0.72 ? 1 : 0; P.px(x, y, C[q][l]); }
    }
    if (kind === 'skull') { const b = DN.MAT.bone.ramp, y = bot - 1; for (const [dx, dy, s] of [[-4, 0, 1], [4, 0, 1], [0, -5, 1]]) { for (let j = 0; j < 6; j++) for (let i = -2; i <= 2; i++) { if ((j === 0 || j === 5) && Math.abs(i) === 2) continue; P.px(cx + dx + i, y + dy - 5 + j, b[j > 3 ? 2 : i < 0 ? 4 : 3]); } P.px(cx + dx - 1, y + dy - 3, '#050409'); P.px(cx + dx + 1, y + dy - 3, '#050409'); P.px(cx + dx, y + dy, '#050409'); } }
  }
  function banner(P, cx, y, len, th, seed) { const c = DN.MAT[th.banner].ramp, g = DN.MAT.gold.ramp; P.rect(cx - 9, y - 2, 19, 2, g[2]); P.rect(cx - 9, y - 2, 19, 1, g[4]); P.px(cx - 10, y - 2, g[5]); P.px(cx + 10, y - 2, g[5]); for (let j = 0; j < len; j++) for (let i = -7; i <= 7; i++) { const cut = j > len - 8 && Math.abs(((i + 7) % 7) - 3) < (j - len + 8) * 0.55; if (cut || (j > len - 4 && hash2(i, j, seed) < 0.3)) continue; const f = sin(i * 0.85 + j * 0.05); let t = f > 0.4 ? 3 : f > -0.4 ? 2 : 1; if (Math.abs(i) === 6) t = 9; P.px(cx + i, y + j, t === 9 ? g[j % 4 < 2 ? 3 : 2] : c[t]); } const m = ['..#..', '.###.', '#.#.#', '..#..', '.###.', '..#..', '..#..', '.#.#.']; m.forEach((r, j) => [...r].forEach((q, i) => { if (q === '#') P.px(cx - 2 + i, y + 8 + j, g[j < 4 ? 4 : 3]); })); }

  const rooms = new Map(); let renderedRoomKey = null;
  // room: { id, floor, w, h, doors:{north,south,east,west}, seed } sizes in world px. Returned canvas is in art pixels.
  function getRoomArt(room) {
    const key = `${room.floor}_${room.id}`; renderedRoomKey = key; if (rooms.has(key)) return rooms.get(key);
    const th = DN.THEME[room.floor], st = DN.MAT[th.stone].ramp, px = DN.PX, W = Math.round(room.w / px), H = Math.round(room.h / px), B = 14, P = new Pix(W + B * 2, H + WALL + B * 2), fx = B, fy = B + WALL, seed = room.seed || 1, d = room.doors || {}, cx = B + (W >> 1), my = fy + (H >> 1), torches = [];
    P.rect(0, 0, P.w, P.h, '#050409'); floorTiles(P, fx, fy, W, H, th, seed);
    const cap = (x, y, w, h) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const n = noise((x + i) / 4, (y + j) / 4, seed + 3), e = (x + i + ((y + j) >> 3) * 7) % 17 === 0 || (y + j) % 8 === 0; P.px(x + i, y + j, e ? st[0] : st[n > 0.62 ? 2 : 1]); } };
    cap(0, 0, P.w, B); wallFace(P, fx, B, W, WALL, th, seed); cap(0, 0, B, P.h); cap(P.w - B, 0, B, P.h); cap(0, P.h - B, P.w, B);
    for (let y = B; y < P.h - B; y++) { P.px(B - 1, y, st[4]); P.px(B - 2, y, st[2]); P.px(P.w - B, y, st[3]); P.px(P.w - B + 1, y, st[2]); } for (let x = B; x < P.w - B; x++) { P.px(x, B - 1, st[3]); P.px(x, P.h - B, st[5]); P.px(x, P.h - B + 1, st[3]); }
    // ambient occlusion where the floor meets the walls
    for (let y = 0; y < 12; y++) for (let x = 0; x < W; x++) if (y < 5 || (x + y) % 2) P.px(fx + x, fy + y, '#05040a', y < 3 ? 170 : y < 7 ? 105 : 55); for (let y = 0; y < H; y++) for (let x = 0; x < 5; x++) { P.px(fx + x, fy + y, '#05040a', 120 - x * 22); P.px(fx + W - 1 - x, fy + y, '#05040a', 90 - x * 16); }
    const step = 46, n = Math.floor((W / 2 - 24) / step), R = rng(seed + 5); for (let i = 1; i <= n; i++) for (const s of [-1, 1]) { const x = cx + s * i * step; if (i % 2) { torches.push({ x: (x - B) * px, y: -20 * px }); } else if (R() < (th.windows ? 0.75 : 0.55)) archNiche(P, x, B, WALL, th, th.windows ? 'glass' : 'skull', seed); else banner(P, x, B + 8, 27, th, seed); }
    if (d.north) archNiche(P, cx, B, WALL, th, 'door', seed); else banner(P, cx, B + 7, 30, th, seed);
    const gate = (x, y, w, h) => { floorTiles(P, x, y, w, h, th, seed + 21); }; if (d.south) { gate(cx - 15, P.h - B, 31, B); for (const s of [-1, 1]) for (let j = 0; j < B; j++) for (let i = 0; i < 4; i++) P.px(cx + s * (16 + i), P.h - B + j, st[i === 0 ? 5 : i === 1 ? 4 : 2]); }
    for (const [k, x] of [['west', 0], ['east', P.w - B]]) if (d[k]) { gate(x, my - 15, B, 31); for (const s of [-1, 1]) for (let i = 0; i < B; i++) for (let j = 0; j < 4; j++) P.px(x + i, my + s * (16 + j), st[j === 0 ? 5 : j === 1 ? 4 : 2]); }
    if (room.sigil) { const cxm = B + W / 2, cym = fy + H / 2, rr = Math.min(W, H) * 0.3; for (let a = 0; a < 900; a++) { const t = a / 900 * 2 * PI; for (const [q, c] of [[rr, 0.24], [rr - 1, -0.4], [rr * 0.82, 0.16], [rr * 0.8, -0.35]]) if (hash2(a >> 3, q | 0, seed) > 0.24) P.px(cxm + cos(t) * q, cym + sin(t) * q * 0.72, shade(st[2], c), 200); } for (let i = 0; i < 8; i++) { const t = i / 8 * 2 * PI, u = (i + 3) / 8 * 2 * PI; for (let k = 0; k < 140; k++) { const e = k / 140; if (hash2(k >> 2, i, seed) > 0.4) P.px(cxm + (cos(t) * (1 - e) + cos(u) * e) * rr * 0.8, cym + (sin(t) * (1 - e) + sin(u) * e) * rr * 0.58, shade(st[2], 0.16), 110); } } }
    const art = { canvas: P.toCanvas(), key, ox: B, oy: B + WALL, torches, pillars: [] }; rooms.set(key, art); return art;
  }
  const clearRoomArtCache = () => { rooms.clear(); renderedRoomKey = null; };

  // Traps are flat floor art: spikes (state 0 hidden, 1 warning, 2 out), mire and ash
  function drawTrap(ctx, s) {
    const b = cache.get(`tr${s.kind}${s.state || 0}${s.floor}${s.r}`, () => { const R = Math.round(s.r / 2), P = new Pix(R * 2 + 4, R * 2 + 12), cx = R + 2, cy = R + 10, st = DN.MAT[DN.THEME[s.floor].stone].ramp;
      if (s.kind === 'spikes') { const h = Math.round(R * 0.8); for (let y = -h; y <= h; y++) for (let x = -R; x <= R; x++) { const e = Math.abs(x) === R || Math.abs(y) === h; P.px(cx + x, cy + y, e ? st[4] : Math.abs(x) === R - 1 || Math.abs(y) === h - 1 ? st[0] : shade(st[1], s.state === 1 ? 0.06 : -0.15)); } const m = DN.MAT.steel.ramp; for (let j = 0; j < 4; j++) for (let i = 0; i < 5; i++) { const x = cx - R + 5 + i * Math.floor((R * 2 - 9) / 4), y = cy - h + 6 + j * Math.floor((h * 2 - 10) / 3), n = [0, 3, 9][s.state]; P.rect(x - 1, y - 1, 3, 2, '#050409'); for (let k = 0; k < n; k++) { const w = k > n * 0.6 ? 0 : 1; P.px(x, y - k, m[k === n - 1 ? 5 : 3]); if (w) { P.px(x - 1, y - k, m[4]); P.px(x + 1, y - k, m[1]); } } } }
      else { const c = s.kind === 'ash' ? ['#1b1826', '#2a2536', '#3a3348', '#574a72'] : s.kind === 'holy' ? ['#1a2740', '#2b4468', '#4d78a0', '#b9d8ea'] : s.floor === 2 ? ['#2a0610', '#470c18', '#651420', '#96282d'] : ['#0e1d1c', '#17302b', '#24473a', '#4d7a56']; for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { const d = Math.hypot(x, y * 1.12) / R + (noise((x + 90) / 6, (y + 90) / 6, 5) - 0.5) * 0.55; if (d > 0.92) continue; const n = noise((x + 50) / 5, (y + 50) / 3, 8); P.px(cx + x, cy + y, c[d > 0.8 ? 0 : n > 0.72 ? 3 : n > 0.5 ? 2 : 1], 235); } }
      return { c: P.toCanvas(), ox: cx, oy: cy }; });
    blit(ctx, b.c, b.ox, b.oy, s.x, s.y, 2);
  }
  // Locked gate for each side; w/h in art pixels
  function drawGate(ctx, s) { const side = s.dir === 'north', horiz = s.dir === 'south', b = cache.get(`gt${s.dir}${s.color}`, () => { const w = side || horiz ? 31 : 12, h = side ? 39 : horiz ? 12 : 31, P = new Pix(w, h), k = DN.MAT.iron.ramp, g = DN.MAT[DN.matFrom(s.color, 'glow')].ramp; if (side) { for (let x = 1; x < w; x += 6) for (let y = Math.max(0, Math.round(Math.pow(Math.abs(x - 15) / 15, 2.4) * 22)); y < h; y++) { P.px(x, y, k[4]); P.px(x + 1, y, k[2]); } for (const y of [14, 27]) for (let x = 0; x < w; x++) { P.px(x, y, k[3]); P.px(x, y + 1, k[1]); } } else for (let j = 0; j < (horiz ? w : h); j += 5) for (let i = 0; i < 12; i++) { const X = horiz ? j : i, Y = horiz ? i : j; P.px(X, Y, k[4]); P.px(X + (horiz ? 1 : 0), Y + (horiz ? 0 : 1), k[2]); } P.outline('#07060c'); const cx = w >> 1, cy = side ? 21 : h >> 1; for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) if (Math.abs(x) + Math.abs(y) <= 3) P.px(cx + x, cy + y, g[Math.abs(x) + Math.abs(y) === 3 ? 1 : Math.abs(x) + Math.abs(y) > 1 ? 2 : 4]); return P.toCanvas(); }); ctx.imageSmoothingEnabled = false; ctx.drawImage(b, Math.round(s.x - b.width), Math.round(s.y - b.height * (side ? 2 : 1)), b.width * 2, b.height * 2); }
  // Rotated projectile sprites on the pixel grid
  function projSprite(kind, color, r, dir) { return cache.get(`pj${kind}${color}${r}${dir}`, () => { const g = DN.MAT[DN.matFrom(color, 'glow')].ramp, a = dir / 32 * PI * 2, R = Math.round(kind === 'wave' ? r * 0.75 + 4 : kind === 'orb' ? r / 2 + 3 : 13), P = new Pix(R * 2 + 1, R * 2 + 1); for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { const u = x * cos(a) + y * sin(a), v = -x * sin(a) + y * cos(a); let t = -1; if (kind === 'orb') { const d = Math.hypot(x, y) / (r / 2 + 1.4); t = d < 0.42 ? 5 : d < 0.68 ? 3 : d < 0.9 ? 2 : d < 1.12 ? 0 : -1; } else if (kind === 'wave') { const q = r * 0.62, cxv = Math.hypot(u + q * 0.7, v), inn = Math.hypot(u + q * 1.35, v * 0.94); if (cxv < q * 1.25 && inn > q * 1.28 && Math.abs(v) < q * 1.15) t = cxv > q * 1.1 ? 5 : cxv > q * 0.95 ? 3 : cxv > q * 0.78 ? 2 : 1; } else if (kind === 'arrow') { if (u > -11 && u < 9 && Math.abs(v) < 0.75) t = u > 5 ? 5 : u < -7 ? 3 : 2; if (u > 5 && u < 11 && Math.abs(v) < (11 - u) * 0.5) t = 5; if (u < -8 && u > -12 && Math.abs(v) < 2) t = 1; } else if (kind === 'shell') { const d = Math.hypot(u * 0.75, v) / (r / 2 + 1); t = d < 0.5 ? 5 : d < 0.8 ? 3 : d < 1.1 ? 1 : -1; if (t < 0 && u < 0 && u > -11 && Math.abs(v) < 2.4 + u * 0.18) t = 1; } else { if (Math.abs(v) < 1.1 && u > -7 && u < 5) t = u > 0 ? 5 : u > -4 ? 3 : 1; } if (t >= 0) P.px(R + x, R + y, g[t]); } return { c: P.toCanvas(), o: R }; }); }

  // Pixel burst ring (frame 0..7) and whirl crescent (frame 0..11): hue ramp, noisy edge and ordered-dither fade
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  function fxSprite(kind, color, r, frame) { r = Math.round(r / 4) * 4; return cache.get(`fx${kind}${color}${r}${frame}`, () => { const g = DN.MAT[DN.matFrom(color, 'glow')].ramp, R = Math.round(r / 2), P = new Pix(R * 2 + 5, R * 2 + 5), o = R + 2, q = frame / 8, spin = kind === 'spin', rho = spin ? R : R * (0.35 + 0.65 * Math.sqrt(q)), th = spin ? 0 : 3 + (1 - q) * R * 0.22, head = frame / 12 * PI * 2;
    for (let y = -R - 1; y <= R + 1; y++) for (let x = -R - 1; x <= R + 1; x++) { const d = Math.hypot(x, y), b = BAYER[(y & 3) * 4 + (x & 3)] / 16, a = Math.atan2(y, x); let w = th, fade = q, rr = rho; if (spin) { const lag = ((head - a) % (PI * 2) + PI * 2) % (PI * 2), k = lag / (PI * 1.55); if (k > 1) continue; w = (1 - k) * R * 0.3 + 1; fade = k * 0.9; rr = R - k * R * 0.12; } else rr += (noise((a + 4) * 5, frame, 3) - 0.5) * (2 + R * 0.08); const u = (rr - d) / w; if (u < 0 || u > 1) { if (!spin && d < rr && frame < 4 && b < 0.3 - q * 0.6) P.px(o + x, o + y, g[2], 200); continue; } if (b < (fade - 0.25) * 1.25 + u * 0.35 - 0.2) continue; P.px(o + x, o + y, g[u < 0.16 ? 5 : u < 0.4 ? 4 : u < 0.68 ? 3 : 2]); }
    return { c: P.toCanvas(), o }; }); }

  // Permanent floor decals, stamped straight into the baked room
  function stampDecal(room, s) {
    const a = getRoomArt(room), g = a.canvas.getContext('2d'), px = DN.PX, R = rng(s.seed || 1), X = Math.round(s.x / px) + a.ox, Y = Math.round(s.y / px) + a.oy, put = (x, y, c, al) => { if (X + x < a.ox || Y + y < a.oy || X + x >= a.canvas.width - 14 || Y + y >= a.canvas.height - 14) return; g.globalAlpha = al; g.fillStyle = c; g.fillRect(Math.round(X + x), Math.round(Y + y), 1, 1); };
    if (s.kind === 'blood') { const c = s.colors || ['#2a0610', '#4a0b16', '#6d1420']; for (let i = 0; i < 6; i++) { const ox = (R() - 0.5) * 13, oy = (R() - 0.5) * 8, r = 1.5 + R() * 4.4; for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (Math.hypot(x, y * 1.5) < r + (R() - 0.5)) put(ox + x, oy + y, c[Math.hypot(x, y) < r * 0.5 ? 1 : 0], 0.85); } for (let i = 0; i < 26; i++) { const t = (s.angle || 0) + (R() - 0.5) * 1.3, d = 6 + R() * R() * 26; put(cos(t) * d, sin(t) * d * 0.7, c[1 + (R() < 0.4 ? 1 : 0)], 0.9); if (R() < 0.5) put(cos(t) * d + 1, sin(t) * d * 0.7, c[0], 0.9); } }
    else if (s.kind === 'slash') { const t = s.angle || 0; for (let i = -16; i <= 16; i++) { const b = (1 - i * i / 260) * 3.4; put(cos(t) * i - sin(t) * b, (sin(t) * i + cos(t) * b) * 0.72, '#07060c', 0.95); put(cos(t) * i - sin(t) * b, (sin(t) * i + cos(t) * b) * 0.72 + 1, '#8a93a0', Math.abs(i) < 11 ? 0.45 : 0.15); } }
    else if (s.kind === 'scorch') { const r = 13; for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { const d = Math.hypot(x, y * 1.45) / r + (noise(x / 3 + 9, y / 3 + 9, s.seed || 1) - 0.5) * 0.7; if (d < 0.9 && (d < 0.6 || (x + y) % 2)) put(x, y, d < 0.35 ? '#040308' : '#0c090d', d < 0.6 ? 0.8 : 0.5); } for (let i = 0; i < 7; i++) put((R() - 0.5) * 16, (R() - 0.5) * 10, '#c25a24', 0.8); }
    else for (let i = 0; i < 15; i++) { const x = (R() - 0.5) * 26, y = (R() - 0.5) * 15, c = DN.MAT[s.mat || 'clay'].ramp, w = 1 + (R() * 3 | 0); for (let k = 0; k < w; k++) { put(x + k, y, c[4 - k % 2], 1); put(x + k, y + 1, c[2], 1); put(x + k, y + 2, '#06050a', 0.7); } }
    g.globalAlpha = 1;
  }
  DN.Art = Object.assign(DN.Art || {}, { drawTrap, drawGate, projSprite, fxSprite, drawFlame, drawGlow, drawDarkness, drawProp, bakeProp, getRoomArt, clearRoomArtCache, stampDecal, glowTex, getRenderedRoomKey: () => renderedRoomKey, WALL, BORDER: 14, PROPS: Object.keys(PROP) });
})(typeof window !== 'undefined' ? (window.DungeonNight = window.DungeonNight || {}) : (globalThis.DungeonNight = globalThis.DungeonNight || {}));
