// Actor outfits and sprite baking: knight, enemies, NPC and the three bosses.
(function (DN) {
  'use strict';
  const { V, M, Forge, Rig, WeaponArt: WA } = DN, PI = Math.PI, sin = Math.sin, cos = Math.cos;
  const FRAMES = { idle: 10, walk: 12, roll: 14, slash_right: 16, slash_left: 16, overhead_slam: 18, thrust: 14, shoot: 8, draw: 10, cast: 14, guard: 8, drink: 10, hurt: 6, kneel: 6, death: 16 };
  const LOOPS = { idle: 1, walk: 1, kneel: 1 }, SWING = { slash_right: [0.38, 0.72], slash_left: [0.36, 0.72], overhead_slam: [0.47, 0.72], thrust: [0.44, 0.64] };

  // ---------- shared garment pieces ----------
  function eyes(F, h, y, u, m, w = 1.9, r = 0.62) { for (const s of [1, -1]) F.ell(h, [w * s, y, u], [r, 0.5, r * 0.85], m, { bias: 1.4, tone: 4 }); }
  const HELM = {
    sallet(F, h, k, J) {
      F.ell(h, [0, -0.3, 5], [5.4, 5.9, 5.5], k.metal); F.ell(h, [0, 1.8, 2.2], [4.5, 4.9, 3.7], k.metal, { shift: -0.7 }); F.ell(h, [0, -0.3, 2.3], [5.8, 6, 1.1], k.metal, { clip: q => q[1] < 0.45 });
      F.ell(h, [0, 2.3, 5.5], [5, 4.5, 0.75], k.trim, { bias: 0.9, clip: q => q[1] > 0.3 }); F.ell(h, [0, 2.4, 4.3], [4.9, 4.6, 1.15], 'void', { bias: 1, tone: 0, clip: q => q[1] > 0.3 }); eyes(F, h, 6.7, 4.3, k.eye, 1.9, 0.72);
      F.cap(M.ap(h, [0, 6.5, 0.6]), M.ap(h, [0, 6.9, 3.2]), 0.5, 0.5, k.trim, { bias: 0.4 });
      for (const s of [1, -1]) for (let i = 0; i < 2; i++) F.ell(h, [2.3 * s, 5.8 - i * 0.4, 2.3 - i * 1.3], [0.45, 0.4, 0.4], 'void', { bias: 1, tone: 0 });
      for (let i = 0; i < 7; i++) { const a = -0.55 + i * 0.36, b = a + 0.36; F.cap(M.ap(h, [0, cos(a + 0.4) * 6.2, 5 + sin(a + 0.4) * 5.8]), M.ap(h, [0, cos(b + 0.4) * 6.2, 5 + sin(b + 0.4) * 5.8]), 0.6, 0.6, k.trim); }
      const p = J.p; let a = M.ap(h, [0, -1.6, 10.6]); for (let i = 1; i <= 6; i++) { const b = M.ap(h, [sin(p.ph - i * 0.7) * 0.28 * i * (0.4 + p.wave), -1.6 - i * 1.75, 11.6 + sin(i * 0.52) * 2.1 - i * i * 0.27 + p.flow * i * 0.35]); F.cap(a, b, 1.7 - i * 0.12, 1.55 - i * 0.18, k.plume); a = b; }
    },
    great(F, h, k) {
      F.lathe(h, [[-1.6, 4.5, 4.9], [2, 5.4, 5.9], [8, 5.3, 5.7], [10.4, 4.1, 4.4]], k.metal, { seg: 14 }); F.lathe(h, [[-1.8, 4.7, 5.1], [-0.8, 5, 5.4]], k.trim, { cap: false, seg: 14 });
      F.ell(h, [0, 0.5, 5.6], [5.2, 5.7, 0.8], 'void', { bias: 0.9, tone: 0, clip: q => q[1] > 0.3 }); eyes(F, h, 6, 5.6, k.eye, 2);
      F.cap(M.ap(h, [0, 5.7, -1]), M.ap(h, [0, 5.4, 9.6]), 0.55, 0.55, k.trim, { bias: 0.6 }); F.cap(M.ap(h, [-3.4, 4.7, 6.9]), M.ap(h, [3.4, 4.7, 6.9]), 0.4, 0.4, k.trim, { bias: 1 });
      for (const s of [1, -1]) for (let i = 0; i < 3; i++) F.ell(h, [(1.7 + (i % 2) * 1.2) * s, 5.6, 3.2 - i * 1.2], [0.4, 0.4, 0.4], 'void', { bias: 0.9, tone: 0 });
    },
    hood(F, h, k) {
      F.ell(h, [0, 0.6, 3.8], [3.8, 3.9, 4.3], k.face || 'void', k.face ? {} : { tone: 0 }); F.ell(h, [0, -0.7, 4.4], [5.7, 6.1, 6.1], k.hood, { inner: 'void', clip: q => !(q[1] > 0.38 && q[2] < 0.6 && Math.abs(q[0]) < 0.72) }); F.ell(h, [0, -4.6, 7], [2.3, 3.4, 2.5], k.hood);
      F.lathe(h, [[-3, 6, 5.4], [0, 4.6, 4.6]], k.hood, { cap: false, folds: 5, ridge: 0.06 }); eyes(F, h, 4.4, 4.2, k.eye, 1.5);
    },
    horned(F, h, k, J) {
      HELM.sallet(F, h, { ...k, plume: k.plume }, J); for (const s of [1, -1]) { let a = M.ap(h, [4.6 * s, 0.4, 7]); for (let i = 1; i <= 5; i++) { const b = M.ap(h, [(4.6 + 3.4 * sin(i * 0.42)) * s, 0.4 + i * 0.5, 7 + i * 1.75]); F.cap(a, b, 1.5 - i * 0.24, 1.3 - i * 0.24, 'bone'); a = b; } }
    },
    crown(F, h, k, J) {
      F.ell(h, [0, -0.2, 5], [5.5, 6, 5.7], k.metal); F.ell(h, [0, 1.9, 2.4], [4.2, 4.7, 4], k.metal, { shift: -0.4 }); F.ell(h, [0, 2.4, 4.5], [4.7, 4.3, 1], 'void', { bias: 0.9, tone: 0, clip: q => q[1] > 0.35 }); eyes(F, h, 6.4, 4.6, k.eye, 2, 0.8);
      F.lathe(h, [[6.4, 6, 6.5], [8, 6.1, 6.6]], k.trim, { cap: false, seg: 20 }); for (let i = 0; i < 9; i++) { const a = i / 9 * 2 * PI, tall = i % 2 ? 3.6 : 6.4; F.cap(M.ap(h, [sin(a) * 6, cos(a) * 6.4, 7.6]), M.ap(h, [sin(a) * 6.9, cos(a) * 7.4, 8 + tall]), 0.95, 0.15, k.trim); } F.ell(h, [0, 6.9, 7.2], [0.9, 0.6, 1], k.eye, { bias: 1 });
    }
  };
  function legs(F, J, k, o = {}) {
    const g = o.g || 1; for (const s of ['R', 'L']) { const h = J['hp' + s], n = J['kn' + s], f = J['ft' + s]; F.cap(h, n, 2.3 * g, 1.9 * g, k.cloth); F.cap(n, f, 1.85 * g, 1.6 * g, k.boot); F.ell(M.at(M.id(), n), [0, 0.5, 0], [1.75 * g, 1.75 * g, 1.75 * g], k.knee || k.metal); F.cap(V.add(f, V.mul(J.toe, -0.9)), V.add(f, V.mul(J.toe, 2.5 * g)), 1.65 * g, 1.25 * g, k.boot); if (k.greave) F.cap(V.add(V.lerp(n, f, 0.25), V.mul(J.toe, 0.8)), V.add(V.lerp(n, f, 0.85), V.mul(J.toe, 0.7)), 1.15 * g, 1 * g, k.greave); }
  }
  function arms(F, J, k, o = {}) { const g = o.g || 1; for (const s of ['R', 'L']) { const a = J['sh' + s], e = J['el' + s], h = J['ha' + s]; F.cap(a, e, 1.9 * g, 1.6 * g, k.sleeve); F.cap(e, V.lerp(e, h, 0.8), 1.6 * g, 1.95 * g, k.glove); F.cap(h, h, 1.75 * g, 1.75 * g, k.hand || 'leather'); } }
  function pauldrons(F, J, k, r = 3.2) { for (const s of [1, -1]) { const c = M.mul(M.at(J.chest, [s * (J.D.shW + 0.5), 0, J.D.torso + 0.5]), M.roll(s * 0.5)); F.ell(c, [0, 0, -1.5], [r * 0.9, r * 0.95, r * 0.8], k.metal, { shift: -0.6 }); F.ell(c, [0, 0, 0], [r, r * 1.05, r * 0.82], k.metal, { clip: q => q[2] > -0.35 }); F.lathe(M.at(c, [0, 0, -1.15]), [[0, r * 0.98, r * 1.02], [0.7, r * 1.02, r * 1.06]], k.trim, { cap: false, seg: 14 }); } }
  function skirt(F, J, k, len, o = {}) { const p = J.p, b = M.mul(M.at(J.pelvis, [0, 0, 1.6]), M.pitch(p.lean * 0.25)); F.lathe(b, [[0, 3.8, 3.3], [-len * 0.5, 4.7, 4.3], [-len, 5.3 + (o.flare || 0), 4.9 + (o.flare || 0)]], k, { folds: o.folds || 7, ridge: o.ridge || 0.07, seg: 28, cap: false }); }
  function tabard(F, J, mat, w, len, side = 1, trim) { const p = J.p, g = [], n = 5; for (let i = 0; i <= n; i++) { const k = i / n, r = [], fw = p.tuck ? 1 : 0; for (const c of [-1, -0.3, 0.3, 1]) { const a = M.ap(J.pelvis, [c * w * (1 + k * 0.15), side * 3.9, 1.2]); r.push(V.add(a, M.dir(fw ? J.pelvis : M.id(), [sin(p.ph - i * 0.7) * k * (0.3 + p.wave) * 0.7, side * k * 0.9 - p.flow * k * len * (side > 0 ? 0.12 : 0.7), -len * k + p.flow * k * (side > 0 ? 0 : 2.2)]))); } g.push(r); } F.sheet(g, mat, { out: M.dir(J.pelvis, [0, side, 0.2]), inner: mat, cell: trim ? (i) => i === n - 1 ? { mat: trim } : {} : null }); }
  function robe(F, J, mat, o = {}) { const p = J.p, len = o.len || (J.pelvis.t[2] + 1), w = o.w || 1, g = [], n = 6, seg = 26; for (let i = 0; i <= n; i++) { const k = i / n, r = []; for (let j = 0; j <= seg; j++) { const a = j / seg * 2 * PI, fold = 1 + 0.08 * k * cos(a * 7 + p.ph * 0.25) + (o.rag && i === n ? 0.05 * cos(a * 13) : 0), R = (3.7 + k * (o.flare || 3.2)) * w * fold; r.push([J.pelvis.t[0] + sin(a) * R + sin(p.ph - i * 0.6) * k * 0.7 * (0.4 + p.wave), J.pelvis.t[1] + cos(a) * R * 0.92 - p.flow * k * k * 5, Math.max(0.3 + (o.hover || 0), J.pelvis.t[2] + 2 - (len + 1) * k + (o.rag && i === n ? 1.6 * Math.abs(sin(a * 6.5)) : 0))]); } g.push(r); } F.sheet(g, mat, { axis: g.map((r, i) => [J.pelvis.t[0], J.pelvis.t[1], r[0][2]]), inner: 'void', cell: o.trim ? i => i === n - 1 ? { mat: o.trim } : {} : null }); }
  const capeOf = (F, J, mat, o) => F.sheet(Rig.cape(J, o), mat, { out: M.dir(J.chest, [0, -1, 0.15]), inner: o.inner || mat, cell: (i, j) => i === (o.rows || 7) - 1 && (j * 7 + 3) % 5 < 2 && o.rag !== false ? { skip: true } : o.trim && i >= (o.rows || 7) - 1 ? { mat: o.trim } : {} });

  // ---------- outfits ----------
  const SETS = {
    plate: { metal: 'steel', trim: 'gold', cloth: 'black', sleeve: 'iron', glove: 'steel', boot: 'steel', greave: 'steel', cape: 'crimson', plume: 'crimson', tabard: 'crimson', eye: 'glowGold' },
    dark: { metal: 'dark', trim: 'bronze', cloth: 'black', sleeve: 'black', glove: 'dark', boot: 'dark', greave: 'dark', cape: 'navy', plume: 'navy', tabard: 'navy', eye: 'glowCyan' },
    blood: { metal: 'blood', trim: 'gold', cloth: 'black', sleeve: 'dark', glove: 'blood', boot: 'blood', greave: 'blood', cape: 'black', plume: 'ivory', tabard: 'black', eye: 'glowRed' },
    leather: { metal: 'leather', trim: 'bronze', cloth: 'black', sleeve: 'moss', glove: 'leather', boot: 'leather', cape: 'moss', plume: 'moss', tabard: 'moss', eye: 'glowGold', light: true },
    gilded: { metal: 'gold', trim: 'ivory', cloth: 'black', sleeve: 'bronze', glove: 'gold', boot: 'bronze', greave: 'gold', cape: 'ivory', plume: 'ivory', tabard: 'ivory', eye: 'glowGold' },
    abyss: { metal: 'obsidian', trim: 'gold', cloth: 'black', sleeve: 'dark', glove: 'obsidian', boot: 'obsidian', greave: 'obsidian', cape: 'violet', plume: 'violet', tabard: 'violet', eye: 'glowViolet' }
  };
  function wield(F, J, look, side = 'R', dir = J.wdir) { if (!look) return; const b = WA.frame(F, J['ha' + side], dir, ['pistol', 'rifle', 'cannon', 'crossbow'].includes(look.style) ? [0, 0, 1] : look.style === 'scythe' || look.style === 'halberd' ? [1, 0.8, -0.2] : ['axe', 'bow', 'cleavers', 'katana'].includes(look.style) ? [0, 1, -0.4] : null); WA.draw(F, b, look.style === 'crossbow' ? { ...look, _side: V.norm(V.cross(dir, [0, 0, 1])) } : look); }

  const OUTFIT = {
    knight(F, J, g) {
      const s = SETS[g.armor] || SETS.plate, hs = { ...s, ...(SETS[g.helmSet] || {}), hood: s.cape }; capeOf(F, J, s.cape, { len: 15.5, w: 5, trim: s.light ? null : s.cape });
      legs(F, J, { ...s, boot: g.boots || s.boot, greave: g.boots ? null : s.greave, knee: s.trim }); skirt(F, J, s.light ? s.cape : s.metal, 5.2, { folds: 6, ridge: 0.09 }); tabard(F, J, s.tabard, 1.9, 8.2, 1, s.trim);
      F.ell(J.trunk, [0, 0.1, 1.6], [3.9, 3.3, 3.2], s.sleeve); F.lathe(M.at(J.pelvis, [0, 0, 1]), [[0, 4, 3.6], [1.3, 4, 3.6]], 'leather', { cap: false }); F.ell(J.pelvis, [0, 3.7, 1.6], [1.1, 0.6, 1], s.trim, { bias: 0.5 });
      F.ell(J.chest, [0, 0.4, 5.4], [5, 4.2, 4.1], s.metal); F.ell(J.chest, [0, 1.5, 6.2], [3.7, 3.6, 2.6], s.metal, { shift: 0.4 }); F.cap(M.ap(J.chest, [0, 4.9, 3.4]), M.ap(J.chest, [0, 4.7, 7.4]), 0.45, 0.45, s.trim, { bias: 0.5 });
      F.lathe(M.at(J.chest, [0, 0.2, 7.8]), [[0, 4.4, 3.8], [1.7, 3.1, 3]], s.trim, { cap: false }); arms(F, J, s); pauldrons(F, J, s, s.light ? 2.6 : 3.3); (HELM[g.helm] || HELM.sallet)(F, J.head, hs, J);
      if (g.weapon) wield(F, J, g.weapon); if (g.weapon && g.weapon.style === 'cleavers') wield(F, J, g.weapon, 'L', V.norm(V.add(J.wdir, M.dir(J.chest, [-0.8, 0, 0])))); if (g.flask) { F.cap(J.haL, V.add(J.haL, M.dir(J.head, [0, 0.4, 2])), 1.5, 1, 'glowGold'); F.cap(V.add(J.haL, M.dir(J.head, [0, 0.4, 2])), V.add(J.haL, M.dir(J.head, [0, 0.8, 3.6])), 0.7, 0.7, 'bone'); }
    },
    shieldbearer(F, J, g) {
      const s = { metal: 'bronze', trim: 'iron', cloth: 'black', sleeve: 'bone', glove: 'bronze', boot: 'bronze', hand: 'bone', eye: g.eye, knee: 'iron' }; legs(F, J, s, { g: 0.95 }); skirt(F, J, 'leather', 6, { folds: 9, ridge: 0.12 });
      F.ell(J.trunk, [0, 0.1, 2], [3.9, 3.4, 3.4], 'black'); F.ell(J.chest, [0, 0.4, 5.2], [5.2, 4.2, 4], 'bronze'); for (let i = 0; i < 3; i++) F.lathe(M.at(J.chest, [0, 0.3, 2.6 + i * 1.7]), [[0, 5 + i * 0.1, 4.2], [0.6, 5.1 + i * 0.1, 4.3]], 'iron', { cap: false }); arms(F, J, s); pauldrons(F, J, { metal: 'iron', trim: 'bronze' }, 3.4);
      const h = J.head; F.ell(h, [0, 0.8, 3.4], [3.8, 4, 4], 'bone'); F.ell(h, [0, -0.2, 5.6], [5.3, 5.7, 5], 'bronze', { clip: q => q[2] > -0.25 || (q[1] < 0.1) }); F.box(h, [0, 4.9, 3.4], [0.6, 0.5, 2.6], 'bronze'); for (const q of [1, -1]) F.box(h, [3.7 * q, 2.6, 1.8], [0.6, 1.8, 2.6], 'bronze'); eyes(F, h, 4.4, 3.9, s.eye, 1.9, 0.75);
      for (let i = -4; i <= 4; i++) F.cap(M.ap(h, [i * 0.95, -0.4, 10]), M.ap(h, [i * 1.35, -0.8, 13.2 - Math.abs(i) * 0.35]), 0.85, 0.7, 'crimson');
      wield(F, J, { style: 'spear', bladeColor: '#a08a68', trim: 'iron' }); shield(F, J);
    },
    marksman(F, J, g) {
      const s = { metal: 'leather', trim: 'iron', cloth: 'black', sleeve: 'moss', glove: 'leather', boot: 'leather', hood: g.cloth || 'moss', eye: g.eye, face: null }; capeOf(F, J, s.hood, { len: 10, w: 4.4, rows: 5 }); legs(F, J, s, { g: 0.84 }); skirt(F, J, s.hood, 5.4, { folds: 5, ridge: 0.12 });
      F.ell(J.trunk, [0, 0, 2], [3.3, 2.8, 3.4], 'black'); F.ell(J.chest, [0, 0.2, 5], [4.2, 3.4, 3.8], 'leather'); F.cap(M.ap(J.chest, [3.8, 2.4, 8]), M.ap(J.chest, [-3, 3, 1]), 0.6, 0.6, 'iron', { bias: 0.8 }); arms(F, J, s, { g: 0.86 });
      F.cap(M.ap(J.chest, [-3.4, -4, 1]), M.ap(J.chest, [1.6, -4.4, 8.4]), 1.7, 1.9, 'wood'); for (let i = 0; i < 3; i++) F.cap(M.ap(J.chest, [1.2 + i * 0.9, -4.4 - (i % 2), 8]), M.ap(J.chest, [2.4 + i, -4.6 - (i % 2), 11.4]), 0.4, 0.6, i % 2 ? 'ivory' : 'crimson'); HELM.hood(F, J.head, s); wield(F, J, { style: 'crossbow', bladeColor: '#6f7b93', accentColor: g.glow });
    },
    acolyte(F, J, g) {
      robe(F, J, g.cloth || 'violet', { trim: 'gold', flare: 3 }); F.ell(J.chest, [0, 0, 4.6], [4.3, 3.6, 4.6], g.cloth || 'violet'); tabard(F, J, 'ivory', 1.5, 9, 1, 'gold'); const s = { sleeve: g.cloth || 'violet', glove: g.cloth || 'violet', hand: 'pale' }; arms(F, J, s, { g: 1.05 });
      F.lathe(M.at(J.chest, [0, 0, 6]), [[0, 6.4, 5], [2.8, 3.4, 3.2]], 'ivory', { cap: false, folds: 8, ridge: 0.05 }); const h = J.head; F.ell(h, [0, -0.4, 3.8], [4.6, 5, 4.9], g.cloth || 'violet'); F.ell(h, [0, 1.6, 3.4], [3.5, 3.7, 4.2], 'ivory'); for (const q of [1, -1]) { F.ell(h, [1.5 * q, 5, 3.9], [0.9, 0.5, 0.8], 'void', { bias: 0.6, tone: 0 }); F.ell(h, [1.5 * q, 5.2, 3.9], [0.4, 0.4, 0.4], g.eye, { bias: 1.4, tone: 4 }); F.cap(M.ap(h, [1.5 * q, 5, 2.8]), M.ap(h, [1.6 * q, 4.8, 0.6]), 0.3, 0.3, 'blood', { bias: 0.8 }); }
      F.lathe(h, [[6, 4.2, 4.4], [9.6, 5, 3.2], [14, 3.2, 1.6], [16, 0.3, 0.3]], 'ivory', { seg: 14 }); F.cap(M.ap(h, [0, 3.6, 7]), M.ap(h, [0, 2.2, 14]), 0.5, 0.4, 'gold', { bias: 0.8 }); F.cap(M.ap(h, [-2.2, 3.2, 10.4]), M.ap(h, [2.2, 3.2, 10.4]), 0.4, 0.4, 'gold', { bias: 0.9 }); wield(F, J, { style: 'staff', accentColor: g.glow });
    },
    raider(F, J, g) {
      const s = { cloth: 'leather', boot: 'leather', knee: 'bone', sleeve: 'flesh', glove: 'ivory', hand: 'flesh', eye: g.eye }; legs(F, J, s, { g: 0.95 }); skirt(F, J, 'crimson', 5.6, { folds: 5, ridge: 0.16 }); F.ell(J.trunk, [0, 0.2, 2], [3.5, 3, 3.2], 'flesh'); F.ell(J.chest, [0, 0.4, 5], [5.1, 4, 4.2], 'flesh'); F.cap(M.ap(J.chest, [-4.6, 2.6, 7.6]), M.ap(J.chest, [3.4, 3.4, 1.6]), 0.9, 0.9, 'leather', { bias: 0.6 }); arms(F, J, s, { g: 1.06 });
      F.ell(J.chest, [J.D.shW + 0.4, 0, J.D.torso + 0.8], [3.3, 3.2, 2.6], 'iron'); for (let i = 0; i < 3; i++) F.cap(M.ap(J.chest, [J.D.shW + i * 1.1 - 0.4, 0, J.D.torso + 2.6]), M.ap(J.chest, [J.D.shW + 0.8 + i * 1.6, 0, J.D.torso + 6 - i]), 0.8, 0.15, 'bone');
      const h = J.head; F.ell(h, [0, -0.2, 4], [4.8, 5.1, 4.8], 'flesh'); F.ell(h, [0, 1.2, 4.4], [4.4, 4.7, 4.5], 'bone', { clip: q => q[1] > -0.1 }); for (const q of [1, -1]) { F.ell(h, [1.9 * q, 5.2, 4.6], [1.15, 0.6, 0.9], 'void', { bias: 0.7, tone: 0 }); F.ell(h, [1.9 * q, 5.4, 4.5], [0.55, 0.4, 0.5], s.eye, { bias: 1.6, tone: 4 }); F.cap(M.ap(h, [3.4 * q, 1.6, 7]), M.ap(h, [6.2 * q, 3.6, 11.4]), 1.3, 0.2, 'bone'); } for (let i = -1; i <= 1; i++) F.cap(M.ap(h, [i * 1.2, 5.4, 1.8]), M.ap(h, [i * 1.2, 5.4, 0.4]), 0.35, 0.25, 'void', { bias: 0.8, tone: 0 });
      const c = { style: 'cleavers', bladeColor: '#8a7f7a' }; wield(F, J, c); wield(F, J, c, 'L', V.norm(V.add(J.wdir, M.dir(J.chest, [-0.9, 0, 0]))));
    },
    elite(F, J, g) {
      const s = { metal: 'obsidian', trim: 'gold', cloth: 'black', sleeve: 'dark', glove: 'obsidian', boot: 'obsidian', greave: 'dark', eye: g.eye, plume: 'violet', knee: 'gold' }; capeOf(F, J, 'violet', { len: 16, w: 5.8 }); legs(F, J, s, { g: 1.08 }); skirt(F, J, 'obsidian', 6, { folds: 6, ridge: 0.13 }); tabard(F, J, 'violet', 2, 9, 1, 'gold');
      F.ell(J.trunk, [0, 0, 1.8], [4.2, 3.6, 3.4], 'dark'); F.ell(J.chest, [0, 0.4, 5.4], [5.9, 4.6, 4.5], 'obsidian'); F.ell(J.chest, [0, 4.6, 5.6], [1.2, 0.9, 1.6], g.eye, { bias: 0.8 }); for (const q of [1, -1]) F.cap(M.ap(J.chest, [1.4 * q, 4.6, 5.4]), M.ap(J.chest, [4 * q, 3.4, 7.6]), 0.35, 0.35, g.eye, { bias: 0.9, tone: 2 }); arms(F, J, s, { g: 1.12 }); pauldrons(F, J, s, 4.1);
      for (const q of [1, -1]) for (let i = 0; i < 2; i++) F.cap(M.ap(J.chest, [(J.D.shW + 1 + i * 1.6) * q, -0.4, J.D.torso + 3]), M.ap(J.chest, [(J.D.shW + 2.6 + i * 3) * q, -1, J.D.torso + 7.4 - i * 2]), 1, 0.15, 'gold'); HELM.horned(F, J.head, s, J); wield(F, J, { style: 'greataxe', bladeColor: '#6d6390', accentColor: g.glow });
    },
    merchant(F, J, g) {
      const s = { cloth: 'leather', boot: 'leather', knee: 'leather', sleeve: 'moss', glove: 'moss', hand: 'leather', hood: 'moss', eye: 'glowGold', face: 'void' }; robe(F, J, 'moss', { flare: 2.4, trim: 'bronze', rag: true }); F.ell(J.chest, [0, 0, 4.4], [4.7, 4, 4.4], 'moss'); arms(F, J, s); tabard(F, J, 'leather', 2.6, 7, 1, 'bronze');
      const c = J.chest; F.ell(c, [0, -7.6, 5.4], [6.8, 4.8, 7.6], 'leather'); F.box(c, [0, -7.6, 13.2], [5.6, 2, 1.5], 'crimson'); F.ell(c, [-5.6, -7.6, 13.2], [1.4, 2, 1.6], 'ivory'); F.ell(c, [5.6, -7.6, 13.2], [1.4, 2, 1.6], 'ivory'); for (const u of [2.6, 7]) F.lathe(M.at(c, [0, -7.6, u]), [[0, 7, 5], [1, 7.1, 5.1]], 'bronze', { cap: false }); F.ell(c, [6.8, -6.6, 5], [2.3, 2.4, 2.8], 'clay');
      const l = V.add(M.ap(c, [-6.4, -4, 14]), [0, 0, 0]), sw = sin(J.p.ph) * 0.6; F.cap(M.ap(c, [-4, -7, 8]), l, 0.6, 0.5, 'wood'); F.cap(l, V.add(l, [-1.6 + sw * 0.4, 1.6, 1]), 0.5, 0.5, 'wood'); const L = V.add(l, [-1.6 + sw, 1.8, -4]); F.cap(V.add(l, [-1.6, 1.6, 1]), V.add(L, [0, 0, 2.4]), 0.25, 0.25, 'iron'); F.ell(M.at(M.id(), L), [0, 0, 0], [1.7, 1.7, 2.1], 'glowGold'); F.ell(M.at(M.id(), L), [0, 0, 2.2], [1.8, 1.8, 0.7], 'bronze'); F.ell(M.at(M.id(), L), [0, 0, -2.1], [1.8, 1.8, 0.6], 'bronze');
      HELM.hood(F, J.head, s); F.cap(M.ap(J.head, [0, 4, 3]), M.ap(J.head, [0, 9.4, 0.4]), 1.9, 0.4, 'bone'); F.lathe(J.head, [[7.6, 9, 9], [8.6, 5.2, 5.4], [12.6, 3.6, 3.8]], 'leather', { seg: 20 }); F.lathe(J.head, [[8.5, 5.4, 5.6], [9.7, 5, 5.2]], 'crimson', { cap: false });
    },

    // Floor 1: hunched gravekeeper carrying his own tombstone, wielding a funeral bell
    gravekeeper(F, J, g) {
      const e = g.eye; capeOf(F, J, 'moss', { len: 17, w: 6.6, spread: 1.5, back: -1 }); legs(F, J, { cloth: 'black', boot: 'iron', knee: 'bone' }, { g: 1.05 }); skirt(F, J, 'moss', 8.6, { folds: 9, ridge: 0.14, flare: 0.8 }); tabard(F, J, 'leather', 2.4, 9, 1, 'iron');
      const c = J.chest; F.ell(J.trunk, [0, 0, 2.2], [4, 3.4, 3.6], 'void', { tone: 1 }); F.ell(c, [0, 0.6, 5.4], [5.4, 4.2, 4], 'void', { tone: 1 }); F.ell(c, [0, 1.6, 4.6], [2.6, 2.4, 2.8], e); for (let i = 0; i < 4; i++) for (const q of [1, -1]) { let a = M.ap(c, [0.3 * q, 5.1, 2 + i * 1.75]); for (let j = 1; j <= 4; j++) { const t = j / 4 * 1.7, b = M.ap(c, [sin(t) * 6.1 * q, 0.4 + cos(t) * 4.8, 2 + i * 1.75 + sin(t) * 0.8]); F.cap(a, b, 0.6, 0.55, 'bone', { bias: 0.6 }); a = b; } } F.cap(M.ap(c, [0, 5.3, 2.6]), M.ap(c, [0, 5, 8.4]), 0.75, 0.9, 'bone', { bias: 0.7 });
      const T = M.mul(M.at(c, [0, -6.4, 1]), M.pitch(-0.12)); F.box(T, [0, 0, 5], [6.6, 1.7, 9], 'stone1'); F.lathe(M.mul(M.at(T, [0, 1.7, 14]), M.pitch(-PI / 2)), [[0, 6.6, 5], [3.4, 6.6, 5]], 'stone1', { seg: 20 }); F.box(T, [0, -1.9, 9], [0.8, 0.4, 5], 'void', { tone: 1 }); F.box(T, [0, -1.9, 11], [3, 0.4, 0.8], 'void', { tone: 1 }); for (let i = 0; i < 3; i++) F.cap(M.ap(T, [-3.6, -2, 4 - i * 2.2]), M.ap(T, [3.4 - i, -2, 4 - i * 2.2]), 0.35, 0.35, e, { tone: 2 });
      for (let i = 0; i <= 8; i++) { const t = i / 8; F.ell(c, [6.4 - 12.6 * t, 3.4 + sin(t * PI) * 2, 9 - 7 * t], [0.95, 0.7, 0.8], 'iron', { bias: 1.4 }); } arms(F, J, { sleeve: 'bone', glove: 'iron', hand: 'bone' }, { g: 1.12 }); for (const q of [1, -1]) F.ell(c, [q * (J.D.shW + 0.4), 0, J.D.torso + 0.6], [3.6, 3.4, 2.8], 'moss');
      const h = J.head; F.ell(h, [0, 1.2, 3.8], [3.9, 4.6, 4.4], 'bone'); F.box(h, [0, 3.6, -0.2], [2.3, 1.7, 1], 'bone'); for (const q of [1, -1]) { F.ell(h, [1.7 * q, 5, 4], [1.25, 0.8, 1.2], 'void', { bias: 0.6, tone: 0 }); F.ell(h, [1.7 * q, 5.3, 3.9], [0.65, 0.5, 0.65], e, { bias: 1.4 }); } F.ell(h, [0, 5.6, 2.2], [0.6, 0.5, 0.7], 'void', { bias: 0.6, tone: 0 }); for (let i = -2; i <= 2; i++) F.cap(M.ap(h, [i * 0.8, 5.3, 1.2]), M.ap(h, [i * 0.8, 5.3, 0.2]), 0.25, 0.25, 'void', { bias: 0.8, tone: 0 });
      F.ell(h, [0, -0.9, 4.6], [5.7, 6, 6], 'moss', { inner: 'void', clip: q => !(q[1] > 0.3 && q[2] < 0.55 && Math.abs(q[0]) < 0.78) }); F.lathe(h, [[-3.4, 6.6, 5.8], [0, 4.8, 4.8]], 'moss', { cap: false, folds: 6, ridge: 0.08 }); for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.5; F.cap(M.ap(h, [sin(a) * 4.6, 2.2, 7 + cos(a) * 2.6]), M.ap(h, [sin(a) * 7, 2.6, 7.4 + cos(a) * 5.6]), 0.65, 0.15, 'iron'); }
      wield(F, J, { style: 'bell', bladeColor: '#8f7a45', accentColor: g.glow });
    },
    // Floor 2: hovering four-armed archbishop behind a halo of blades
    archbishop(F, J, g) {
      const e = g.eye, c = J.chest, hub = M.ap(c, [0, -4.4, 11]), up = J.p.ph * 0.16; for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * PI + up, d = r => V.add(hub, M.dir(c, [cos(a) * r, 0, sin(a) * r])); F.cap(d(9.4), d(i % 2 ? 13 : 16.6), 1, 0.12, 'gold'); } for (let i = 0; i < 32; i++) { const a = i / 32 * 2 * PI, b = (i + 1) / 32 * 2 * PI; F.cap(V.add(hub, M.dir(c, [cos(a) * 9.2, 0, sin(a) * 9.2])), V.add(hub, M.dir(c, [cos(b) * 9.2, 0, sin(b) * 9.2])), 0.8, 0.8, i % 4 ? 'gold' : e); }
      capeOf(F, J, 'crimson', { len: 19, w: 5.6, spread: 1.7, inner: 'black' }); robe(F, J, 'crimson', { len: 14, flare: 4.6, rag: true, hover: 0.4 }); robe(F, J, 'ivory', { len: 6.4, flare: 1.6, w: 1.08, trim: 'gold' }); tabard(F, J, 'ivory', 2, 13, 1, 'gold'); F.ell(c, [0, 0, 4.6], [4.8, 3.8, 4.8], 'crimson'); F.ell(c, [0, 3.7, 5.4], [1.3, 0.8, 1.6], e, { bias: 0.8 }); F.lathe(M.at(c, [0, 0, 6]), [[0, 7, 5.4], [3, 3.4, 3.2]], 'ivory', { cap: false, folds: 9, ridge: 0.06 }); F.lathe(M.at(c, [0, 0, 5.6]), [[0, 7.1, 5.5], [0.8, 6.9, 5.3]], 'gold', { cap: false });
      arms(F, J, { sleeve: 'crimson', glove: 'ivory', hand: 'pale' }, { g: 1.1 }); for (const q of [1, -1]) { const a = M.ap(c, [4.4 * q, 0.6, 4]), sp = g.raise || 0, h = M.ap(c, [(0.7 + sp * 8) * q, 6.4 - sp * 2, 3.4 + sp * 9]), r = Rig.ik(a, h, 5.2, 5, M.dir(c, [q, 0.2, -0.8])); F.cap(a, r[0], 1.5, 1.4, 'crimson'); F.cap(r[0], r[1], 1.5, 1.7, 'crimson'); F.cap(r[1], V.add(r[1], M.dir(c, [-0.2 * q, 0.6, 1.8])), 1.1, 0.5, 'pale'); }
      const h = J.head; F.ell(h, [0, -0.4, 3.8], [4.7, 5, 5], 'crimson'); F.ell(h, [0, 1.6, 3.4], [3.5, 3.8, 4.4], 'ivory'); for (const q of [1, -1]) { F.ell(h, [1.5 * q, 5.1, 4], [0.95, 0.5, 0.6], 'void', { bias: 0.6, tone: 0 }); F.ell(h, [1.5 * q, 5.3, 4], [0.5, 0.4, 0.4], e, { bias: 1.4 }); F.cap(M.ap(h, [1.5 * q, 5.2, 3.2]), M.ap(h, [1.8 * q, 4.7, 0]), 0.4, 0.4, 'glowRed', { bias: 0.9, tone: 1 }); } F.ell(h, [0, 5.4, 6], [0.8, 0.5, 0.8], e, { bias: 1 });
      F.lathe(h, [[6, 4.4, 4.6], [10.4, 5.8, 3.4], [16, 3.8, 1.8], [18.6, 0.3, 0.3]], 'ivory', { seg: 16 }); F.lathe(h, [[6, 4.6, 4.8], [7.2, 4.9, 4.7]], 'gold', { cap: false }); F.cap(M.ap(h, [0, 4, 7]), M.ap(h, [0, 2.3, 16.4]), 0.6, 0.5, 'gold', { bias: 0.8 }); F.cap(M.ap(h, [-2.8, 3.4, 11.6]), M.ap(h, [2.8, 3.4, 11.6]), 0.5, 0.5, 'gold', { bias: 0.9 }); wield(F, J, { style: 'scythe', bladeColor: '#c9b8a8', accentColor: g.glow });
    },
    // Floor 3: crowned usurper; the hidden phase unfolds demon wings and burning horns
    sovereign(F, J, g) {
      const w = g.wings || 0, e = w ? 'glowRed' : g.eye, s = { metal: 'obsidian', trim: 'gold', cloth: 'black', sleeve: 'dark', glove: 'obsidian', boot: 'obsidian', greave: 'obsidian', knee: 'gold', eye: e }, c = J.chest; if (w) wings(F, J, w, g.flap || 0); else capeOf(F, J, 'violet', { len: 18, w: 6.4, spread: 1.7, trim: 'gold' });
      legs(F, J, s, { g: 1.1 }); skirt(F, J, 'obsidian', 7, { folds: 6, ridge: 0.13 }); tabard(F, J, w ? 'membrane' : 'violet', 2.2, 10.4, 1, 'gold'); tabard(F, J, w ? 'membrane' : 'violet', 2.6, 10, -1, 'gold'); F.ell(J.trunk, [0, 0, 1.8], [4.1, 3.5, 3.4], 'dark'); F.lathe(M.at(J.pelvis, [0, 0, 1]), [[0, 4.3, 3.8], [1.5, 4.3, 3.8]], 'gold', { cap: false }); F.ell(c, [0, 0.4, 5.6], [6, 4.7, 4.6], 'obsidian'); for (const q of [1, -1]) { F.ell(c, [2.7 * q, 2.4, 6.6], [2.9, 2.9, 2.5], 'obsidian', { shift: 0.4 }); F.cap(M.ap(c, [0.4 * q, 5, 2.4]), M.ap(c, [5 * q, 2.6, 5]), 0.45, 0.4, 'gold', { bias: 0.7 }); F.cap(M.ap(c, [1.4 * q, 5.2, 6]), M.ap(c, [4.6 * q, 3.8, 8.4]), 0.35, 0.3, e, { bias: 0.9, tone: 2 }); }
      F.ell(c, [0, 4.8, 6], [1.5, 1.1, 2], e, { bias: 0.9 }); F.lathe(M.at(c, [0, 0, 8]), [[0, 4.8, 4.2], [2.2, 4, 3.8]], 'gold', { cap: false }); arms(F, J, s, { g: 1.15 }); pauldrons(F, J, s, 4.3); for (const q of [1, -1]) for (let i = 0; i < 3; i++) F.cap(M.ap(c, [(J.D.shW - 0.4 + i * 1.9) * q, -0.6, J.D.torso + 3.2 - i * 0.6]), M.ap(c, [(J.D.shW + 1 + i * 3.3) * q, -1.8, J.D.torso + 9.4 - i * 2.4]), 1.1, 0.12, i % 2 ? 'gold' : 'obsidian');
      HELM.crown(F, J.head, s, J); if (w) for (const q of [1, -1]) { let a = M.ap(J.head, [4.2 * q, 0.6, 7.6]); for (let i = 1; i <= 7; i++) { const b = M.ap(J.head, [(4.2 + 4.8 * sin(i * 0.4)) * q, 0.6 - i * 0.35 + (i > 4 ? (i - 4) * 0.9 : 0), 7.6 + i * 1.7]); F.cap(a, b, 1.8 - i * 0.22, 1.6 - i * 0.22, i > 4 ? 'glowRed' : 'membrane'); a = b; } } wield(F, J, { style: 'halberd', bladeColor: w ? '#b8433a' : '#8f86b8', accentColor: w ? '#dc2626' : g.glow });
    }
  };
  function shield(F, J) { const o = J.haL, fw = V.norm(M.dir(J.trunk, [-0.12, 1, 0.06])), r = V.norm(V.cross(fw, [0, 0, 1])), u = V.cross(r, fw), g = [], pt = (a, h, d) => V.add(o, V.add(V.add(V.mul(r, sin(a) * 6.4), V.mul(fw, cos(a) * 3.4 - 1.4 + (d || 0))), V.mul(u, h))); for (let i = 0; i <= 8; i++) { const h = 8.4 - i * 2.1, w = i === 0 ? 0.82 : i === 8 ? 0.7 : 1, row = []; for (let j = 0; j <= 8; j++) row.push(pt((j / 4 - 1) * 1.15 * w, h + (i ? 0 : -Math.abs(j - 4) * 0.25))); g.push(row); } F.sheet(g, 'crimson', { out: fw, inner: 'wood', cell: (i, j) => i === 0 || i === 7 || j === 0 || j === 7 ? { mat: 'bronze' } : {} }); F.cap(pt(0, 7, 0.4), pt(0, -7, 0.4), 0.6, 0.6, 'bronze'); F.cap(pt(-0.9, 1, 0.4), pt(0.9, 1, 0.4), 0.6, 0.6, 'bronze'); F.ell({ r, f: fw, u, t: pt(0, 1, 0.3) }, [0, 0, 0], [2.1, 1.5, 2.1], 'bronze'); }
  function wings(F, J, open, flap) {
    const c = J.chest; for (const s of [1, -1]) {
      const y = flap * 4, o = 0.35 + 0.65 * open, P = (r, f, u) => M.ap(c, [s * (2 + r * o), f, 8 + u * (0.5 + 0.5 * open)]), root = P(0, -3.4, 0), wr = P(10, -7, 12.4 + y), tips = [P(29, -10, 17 + y * 1.8), P(32, -11, 3.5 + y * 1.3), P(25, -10, -9 + y * 0.6), P(13.5, -8, -14)], end = P(3, -4, -9);
      const cols = []; for (let i = 0; i < 4; i++) { cols.push(tips[i]); const nx = i < 3 ? tips[i + 1] : end, m = V.lerp(tips[i], nx, 0.5); cols.push(V.add(V.lerp(m, wr, 0.27), M.dir(c, [0, 1.8, 0]))); } cols.push(end); const g = []; for (let i = 0; i <= 5; i++) g.push(cols.map((q, j) => { const k = i / 5, b = V.lerp(j === cols.length - 1 ? V.lerp(wr, root, Math.min(1, 1.4 - k)) : wr, q, k); return V.add(b, M.dir(c, [0, (j % 2 ? 1 : 0) * sin(k * PI) * 1.8, 0])); }));
      F.sheet(g, 'membrane', { out: M.dir(c, [0, 1, 0.3]), inner: 'membrane', cell: i => ({ inner: 'membrane', shift: i >= 4 ? 1.1 : i >= 2 ? 0.45 : -0.2 }) }); F.poly([root, wr, end], 'membrane', { shift: -0.4 }); F.cap(root, wr, 1.9, 1.5, 'membrane', { shift: -1.2, bias: 0.8 }); for (const t of tips) { const m = V.add(V.lerp(wr, t, 0.55), M.dir(c, [0, 0, 1.1])); F.cap(wr, m, 1.05, 0.8, 'membrane', { shift: -1.5, bias: 1 }); F.cap(m, t, 0.8, 0.3, 'membrane', { shift: -1.5, bias: 1 }); F.cap(t, V.add(t, M.dir(c, [s * 0.8, 0, -1.8])), 0.5, 0.1, 'bone'); } F.cap(wr, V.add(wr, M.dir(c, [s * 1.4, 1, 4.6])), 1.2, 0.15, 'bone'); F.cap(V.lerp(root, wr, 0.3), V.lerp(root, wr, 0.9), 0.35, 0.35, 'glowRed', { bias: 2.6, tone: 2 });
    }
  }

  // ---------- registry ----------
  const G1 = { eye: 'glowCyan', glow: '#22b8b8' }, G2 = { eye: 'glowRed', glow: '#dc2626' }, G3 = { eye: 'glowViolet', glow: '#9444ec' };
  const KIND = {
    knight: { size: [150, 130, 75, 88], s: 1, hold: 'one', hb: [28, 24], shadow: 9 },
    shieldbearer: { size: [150, 130, 75, 88], s: 1.02, hold: 'shield', hb: [34, 28], shadow: 11, dim: { shW: 6 }, look: G1, tw: { we: 0.8, wa: 0.4 } },
    marksman: { size: [130, 120, 65, 80], s: 0.94, hold: 'rifle', hb: [28, 24], shadow: 8, dim: { shW: 4.8 }, look: { ...G1 } },
    acolyte: { size: [130, 130, 65, 90], s: 0.94, hold: 'staff', hb: [28, 24], shadow: 9, dim: { shW: 4.8 }, look: { ...G3 }, tw: { ra: 1.25, rr: 8.4, wa: 1.5, we: 1.4 } },
    raider: { size: [140, 120, 70, 80], s: 1.04, hold: 'dual', hb: [32, 26], shadow: 10, dim: { shW: 6 }, look: G2, tw: { lean: 0.4, hip: 7.6 } },
    elite: { size: [200, 180, 100, 122], s: 1.32, hold: 'two', hb: [44, 36], shadow: 15, dim: { shW: 6.6 }, look: G3 },
    merchant: { size: [140, 130, 70, 92], s: 1.04, hold: 'one', hb: [44, 30], shadow: 13, tw: { lean: 0.5, hip: 7.4, ra: 0.5, rr: 6, rh: 3, la: -0.5, lr: 6, lh: 0 } },
    gravekeeper: { size: [260, 230, 130, 160], s: 2.02, hold: 'two', hb: [64, 64], shadow: 27, dim: { shW: 6.8, arm: 6, fore: 6 }, look: G1, tw: { lean: 0.5, hip: 8, we: 0.42, wa: 0.95, grip: 0, ra: 1.05, rr: 7.4 }, slow: 1 },
    archbishop: { size: [270, 260, 135, 188], s: 1.94, hold: 'pole', hb: [64, 64], shadow: 24, dim: { shW: 5.8, arm: 6, fore: 6 }, look: G2, tw: { hip: 13, lean: 0.06, grip: 0, ra: 1.35, rr: 9, we: 1.3, wa: 1.5, la: -1.1, lr: 8.4, lh: 3 }, hover: 1 },
    sovereign: { size: [330, 280, 165, 190], s: 2.08, hold: 'pole', hb: [64, 64], shadow: 28, dim: { shW: 6.8, arm: 5.8, fore: 5.6 }, look: G3, tw: { grip: 0, ra: 1.3, rr: 8.8, we: 1.25, wa: 1.5 } }
  };
  const cache = new DN.LRU(2600), smearSpan = 0.13, DIRS = 16;
  const dirOf = f => ((Math.round(f / (2 * PI) * DIRS) % DIRS) + DIRS) % DIRS;

  function poseOf(k, anim, t, hold, a = 0) { const p = Rig.pose(anim, t, hold); if (k.tw && (anim === 'idle' || anim === 'walk' || k.hover)) { const b = { ...Rig.pose('idle', 0, hold) }, atk = !(anim === 'idle' || anim === 'walk'); for (const q in k.tw) { if (atk && q !== 'hip' && q !== 'grip') continue; const d = k.tw[q] - (q === 'grip' ? 0 : (q in b ? b[q] : 0)); if (q === 'grip') p.grip = k.tw.grip; else p[q] += d; } } if (k.size[0] === 150 && !k.dim && (anim === 'idle' || anim === 'walk') && ['one', 'two', 'pole'].includes(hold)) p.wa += 0.95 * sin(a) * sin(a) - 0.2; /* swing the blade clear of the body in front/back views */ if (k.hover) { p.lift += sin(t * 2 * PI) * 0.7; } return p; }

  // smear follows the true path of the weapon, so any motion gets a matching arc
  function smear(k, s, body, hold, t) {
    const win = SWING[s.anim]; if (!win || t < win[0] || t > win[1] || !s.wl) return null; const n = 16, st = s.weapon || {}, col = s.glow || st.accentColor || '#cfe6ff', mat = DN.matFrom(col, 'glow'), F = new Forge(...k.size, s.a, k.s); F.z.set(body.z); const pts = [];
    for (let i = 0; i <= n; i++) { const tt = Math.max(win[0] - 0.02, t - i / n * smearSpan), J = Rig.solve(poseOf(k, s.anim, tt, hold), k.dim); pts.push([J.haR, J.wdir]); }
    if (V.len(V.sub(V.add(pts[0][0], V.mul(pts[0][1], s.wl)), V.add(pts[n][0], V.mul(pts[n][1], s.wl)))) < 5) return null;
    if (s.anim === 'thrust') { const [h, d] = pts[0], tip = V.add(h, V.mul(d, s.wl + 2)); F.cap(V.add(h, V.mul(d, 1)), tip, 0.3, 1.5, mat, { tone: 2 }); F.cap(V.add(h, V.mul(d, 7)), V.add(tip, V.mul(d, 2)), 0.2, 0.9, mat, { tone: 4 }); F.cap(tip, V.add(tip, V.mul(d, 6)), 0.9, 0.1, mat, { tone: 5 }); }
    else { const sweep = Math.acos(Math.max(-1, Math.min(1, V.dot(pts[0][1], pts[n][1])))), thin = 0.92 - 0.5 * Math.min(1, sweep / 2.3); const g = pts.map(([h, d], i) => { const a = i / n, r0 = s.wl * (thin + (0.92 - thin) * a), r1 = s.wl * (1.1 - 0.06 * a); return [0, 0.3, 0.62, 0.86, 1].map(q => V.add(h, V.mul(d, r0 + (r1 - r0) * q))); }); F.sheet(g, mat, { cell: (i, j) => { const a = i / n, v = 5.4 - a * 5.2 - (3 - j) * 0.75; return { tone: v < 0 ? 0 : Math.min(5, Math.round(v)), skip: v < -0.9 }; } }); }
    return F.glowLayer();
  }

  function bake(s) {
    const k = KIND[s.kind], d = dirOf(s.facing), anim = s.anim || 'idle', N = FRAMES[anim] || 8, loop = LOOPS[anim], fi = loop ? Math.floor((s.t % 1 + 1) % 1 * N) : Math.min(N - 1, Math.floor(s.t * N)), t = loop ? fi / N : fi / (N - 1);
    const g = s.gear || {}, wp = s.kind === 'knight' ? s.weapon : null, w = s.wings ? Math.round(s.wings * 6) / 6 : 0, key = [s.kind, d, anim, fi, g.helm, g.armor, g.boots, g.helmSet, wp && wp.style + wp.bladeColor + wp.accentColor + wp.trim, w, s.variant].join('|');
    return cache.get(key, () => {
      const a = d / DIRS * 2 * PI, hold = wp ? WA.HOLD[wp.style] || 'one' : k.hold, p = poseOf(k, anim, t, hold, a), J = Rig.solve(p, k.dim, a), F = new Forge(...k.size, a, k.s), look = { ...(k.look || {}), ...(VARIANT[s.variant] || {}), helm: g.helm, armor: g.armor, boots: g.boots, helmSet: g.helmSet, weapon: wp, wings: w, flap: sin(t * 2 * PI), flask: anim === 'drink', raise: anim === 'cast' ? sin(t * PI) : 0 };
      if (s.kind !== 'knight' || !wp) look.weapon = wp; OUTFIT[s.kind](F, J, look); const b = F.finish(); b.glow = F.glowLayer();
      const wl = s.kind === 'knight' ? (wp ? WA.LEN[wp.style] : 0) : { shieldbearer: 24, raider: 13, elite: 24, gravekeeper: 22, archbishop: 23, sovereign: 26 }[s.kind] || 0; b.smear = smear(k, { anim, a, wl, weapon: wp, glow: s.kind === 'knight' ? null : w ? '#ff5a36' : look.glow }, F, hold, t); return b;
    });
  }
  const VARIANT = { f1: G1, f2: { ...G2, cloth: 'crimson' }, f3: { ...G3, cloth: 'violet' } };

  const shadows = {};
  function shadow(r) { return shadows[r] || (shadows[r] = (() => { const h = Math.max(3, Math.round(r * 0.42)), P = new DN.Pix(r * 2 + 2, h * 2 + 2); for (let y = 0; y < P.h; y++) for (let x = 0; x < P.w; x++) { const q = Math.hypot((x + 0.5 - r - 1) / r, (y + 0.5 - h - 1) / h); if (q <= 1) P.px(x, y, '#030208', q < 0.72 ? 150 : 90); } return P.toCanvas(); })()); }

  // Stateless entry point. (x, y) is always the bottomCenter pivot
  function drawActor(ctx, s) {
    const k = KIND[s.kind], b = bake(s), px = s.px || DN.PX, al = s.alpha === undefined ? 1 : s.alpha, L = s.layer;
    if (L !== 'fx') { const sh = shadow(k.shadow); if (s.shadow !== false) DN.blit(ctx, sh, k.shadow + 1, Math.round(k.shadow * 0.42) + 1, s.x, s.y, px, al); DN.blit(ctx, b.c, b.ox, b.oy, s.x, s.y, px, al); if (s.flash) DN.blit(ctx, DN.tinted(b.c, s.flash === true ? '#fff6e0' : s.flash), b.ox, b.oy, s.x, s.y, px, al * (s.flashAlpha || 0.85)); }
    if (L !== 'body') { if (b.glow) DN.blit(ctx, b.glow.c, b.glow.ox, b.glow.oy, s.x, s.y, px, al); if (b.smear) DN.blit(ctx, b.smear.c, b.smear.ox, b.smear.oy, s.x, s.y, px, al); }
    return b;
  }
  DN.Art = Object.assign(DN.Art || {}, { drawActor, bakeActor: bake, KIND, FRAMES, HELMS: Object.keys(HELM), SETS });
})(typeof window !== 'undefined' ? (window.DungeonNight = window.DungeonNight || {}) : (globalThis.DungeonNight = globalThis.DungeonNight || {}));
