// Bodies of the ordinary enemies that joined later: the bloated dead, the lancer and the keeper of the reliquary.
(function (DN) {
  'use strict';
  const { V, M, WeaponArt: WA } = DN, K = DN.ActorKit, { line, ring, sweep, eyes, slit, cape, panel, skirt, robe, tatters, legs, arms, pauldron, belt, chest, collar, OUTFIT, KIND } = K, [G1, G2, , G4] = K.GLOW, PI = Math.PI, sin = Math.sin, cos = Math.cos;
  const mirror = fn => { fn(1); fn(-1); }, LINEN = DN.matFrom('#8d8470', 'cloth'), SKIN = DN.matFrom('#6f7566', 'cloth'), SKULL = DN.matFrom('#a89c80', 'cloth');

  Object.assign(OUTFIT, {
    // A corpse swollen in its burial wraps. The seams have split over the belly and the gas inside is alight
    bloated(F, J, g) {
      const e = g.eye, c = J.chest, h = J.head, pv = J.pelvis, T = J.D.torso, s = { cloth: LINEN, metal: LINEN, boot: SKIN, greave: LINEN, sleeve: SKIN, glove: LINEN, hand: SKIN, light: true }, big = 1 + 0.12 * (g.raise || 0);
      legs(F, J, s, { g: 1.04, toe: 2.8 }); panel(F, J, g.cloth || 'moss', 3, 7, 1, 41, { d: 5.4, tear: 4 }); panel(F, J, g.cloth || 'moss', 3, 7.5, -1, 43, { tear: 4 }); skirt(F, J, LINEN, 4.4, { folds: 5, ridge: 0.16 });
      const B = M.at(c, [0, 1.5, 1.6]); F.lathe(c, [[-1.4, 4.4, 4], [2, 5.2, 4.6], [6, 5, 4.2], [8.4, 3.8, 3.2], [9.4, 2.6, 2.4]], LINEN, { seg: 24 }); F.ell(B, [0, 0.9 * big, 0], [6.3 * big, 5.7 * big, 5.9 * big], SKIN);
      // burial bands around the belly, and the splits between them
      for (const [u, k, m] of [[3.5, 0.84, LINEN], [0.7, 1.02, LINEN], [-3, 0.9, 'leather']]) F.path(ring(6.35 * big * k, 5.9 * big * k, a => u + 0.5 * sin(a * 2 + u), -1.9, 1.9, 16).map(p => M.ap(B, [p[0], p[1] + 0.9 * big, p[2]])), 0.85, 0.85, m, { bias: 0.5 });
      for (const [pts, r] of [[[[-0.6, 6.8, 3], [0.5, 7.2, 1.8], [-0.3, 7.3, 0.2], [0.8, 7.1, -1.6], [0, 6.2, -3.4]], 0.62], [[[0.6, 7.2, 1.6], [2.4, 6.7, 2.3], [3.9, 5.6, 1.7]], 0.42], [[[-0.3, 7.3, -0.3], [-2.2, 6.7, -1.1], [-3.8, 5.6, -0.7]], 0.42]]) { const q = pts.map(v => M.ap(B, [v[0] * big, v[1] * big, v[2] * big])); F.path(q, r * 1.8, r, 'void', { bias: 0.7, tone: 0, keep: 1 }); F.path(q, r, r * 0.5, e, { bias: 1.7, tone: 4, keep: 1 }); }
      belt(F, J, 'leather', null, 4.9); arms(F, J, s, { g: 1.16, both: true }); mirror(q => F.ell(M.at(c, [q * J.D.shW, 0, T]), [0, 0, 0], [2.9, 2.9, 2.7], SKIN, { shift: -0.2 })); tatters(F, c, 5, 4.4, T, 3, LINEN, 8);
      // small head sunk between the shoulders, jaw bound shut, light behind the eyes
      F.ell(h, [0, 0, 2.6], [3.7, 3.9, 4.1], SKIN); F.path(ring(3.9, 4.2, 5.2, 0, 2 * PI, 16).map(p => M.ap(h, p)), 0.95, 0.95, LINEN, { bias: 0.4 }); F.path(ring(3.8, 4.1, a => 0.2 + 0.7 * cos(a), 0, 2 * PI, 16).map(p => M.ap(h, p)), 0.95, 0.95, LINEN, { bias: 0.4 }); sweep(F, h, [[-3.6, 1.4, 0], [-3.9, 0.4, 3.6], [0, 0.4, 6.9], [3.9, 0.4, 3.6], [3.6, 1.4, 0]], 0.8, 0.8, LINEN, { bias: 0.3 }); mirror(q => F.ell(h, [1.5 * q, 3.7, 2.9], [1.1, 0.6, 0.9], 'void', { bias: 0.8, tone: 0, keep: 1 })); eyes(F, h, 4, 2.9, e, 1.5, 0.66);
    },
    // Rider without a horse: he wears its skull. Blackened cuirass, half a cloak, a lance with a rag of its banner
    lancer(F, J, g) {
      const C = g.cloth || 'moss', e = g.eye, c = J.chest, h = J.head, T = J.D.torso, s = { metal: 'iron', cloth: 'black', sleeve: 'black', glove: 'iron', hand: 'iron', boot: 'iron', greave: 'iron' };
      cape(F, J, C, { len: 12.5, w: 4.4, rows: 8, tear: 5 }); legs(F, J, s, { g: 0.98, toe: 3.6 }); skirt(F, J, 'leather', 5.4, { folds: 8, ridge: 0.12 }); panel(F, J, C, 2, 7.6, 1, 47, { d: 4.8, tear: 3 }); chest(F, J, 'iron', 1.04); F.path([[0, 4.9, 8], [0, 5.4, 5], [0, 4, 0.4]].map(v => M.ap(c, v)), 0.5, 0.4, 'iron', { bias: 0.6, shift: 0.8 }); belt(F, J, 'leather', 'bronze', 4.2); arms(F, J, s, { g: 1.02 });
      pauldron(F, J, -1, 3.3, 'iron', 'bronze', 2); const b = pauldron(F, J, 1, 3.9, 'iron', 'bronze', 2); F.path([[-2.6, 1, 2], [-2, 1, 4.6], [1, 1, 5]].map(v => M.ap(b, v)), 0.6, 0.35, 'iron', { bias: 0.4 }); collar(F, J, C);
      // the horse's skull: long muzzle hanging before the face, hollow sockets, a mane of torn cloth
      F.ell(h, [0, -0.6, 3.6], [4, 4.3, 4.5], 'black'); const m = M.mul(M.at(h, [0, 1.6, 6.4]), M.pitch(0.62)); F.lathe(M.mul(m, M.pitch(PI / 2)), [[-3.4, 1.4, 1.2], [-1.8, 3.3, 2.6], [1, 3.5, 2.9], [4, 2.3, 2.3], [7.4, 1.7, 1.7], [9.4, 1.5, 1.2], [10, 0.4, 0.4]], SKULL, { seg: 18 });
      mirror(q => { F.ell(m, [2.9 * q, 1.2, -0.2], [0.9, 1.5, 1.2], 'void', { bias: 0.8, tone: 0, keep: 1 }); F.ell(m, [3.3 * q, 1.5, -0.2], [0.5, 0.75, 0.7], e, { bias: 1.9, tone: 4, keep: 1 }); F.ell(m, [1.1 * q, 8.6, 1.2], [0.5, 0.8, 0.5], 'void', { bias: 0.8, tone: 0, keep: 1 }); sweep(F, m, [[2 * q, -2, 1.6], [2.8 * q, -3, 3.4], [2.6 * q, -2.6, 5]], 1, 0.2, SKULL); }); line(F, m, [[0, 0, 2.9], [0, 7, 1.7]], 0.3, 'black', { bias: 0.8 });
      tatters(F, M.at(h, [0, -1.4, 0]), 2, 3.6, 8, 4.4, C, 7, PI * 0.6, PI * 1.4, 29); eyes(F, h, 4.3, 2.4, e, 1.4, 0.56);
      const w = WA.frame(F, J.haR, J.wdir, null), at = (r, u) => M.ap(w, [r, 0, u]); F.cap(at(0, -8), at(0, 7), 0.85, 0.95, 'wood'); F.ell(w, [0, 0, -8.4], [1.4, 1.4, 1.6], 'iron'); F.lathe(M.at(w, [0, 0, 3.4]), [[-1.4, 1.1], [0, 3.3], [0.8, 3.1], [1.8, 1.3]], 'iron', { seg: 16 }); F.lathe(M.at(w, [0, 0, 5]), [[0, 1.55], [8, 1.2], [16, 0.7], [20, 0.12]], 'iron', { seg: 10, shift: 0.3 }); for (const u of [10, 14.6]) F.lathe(M.at(w, [0, 0, u]), [[-0.4, 1.6], [0.4, 1.55]], 'bronze', { seg: 10, cap: false }); F.path([at(0, 14.4), V.add(at(0, 12.6), [0, 0, -2.6]), V.add(at(0, 10.4), [0, 0, -4])], 1.3, 0.3, C, { shift: 0.3 });
    },
    // Bent under a shrine of bones carried on the back; candles burn on its roof and something looks out of its window
    warder(F, J, g) {
      const C = g.cloth || 'moss', e = g.eye, c = J.chest, h = J.head, s = { sleeve: 'black', glove: C, hand: 'pale', cuff: 'bronze', light: true }; robe(F, J, 'black', { flare: 2.8, rag: true }); panel(F, J, C, 2.2, 9, 1, 53, { d: 4.8, tear: 3 }); F.lathe(c, [[-1, 3.8, 3.4], [3, 4.3, 3.7], [6.4, 4.7, 3.9], [8.6, 2.8, 2.6]], 'black'); belt(F, J, 'bronze', null, 4); arms(F, J, s, { g: 1.04 });
      // the shrine
      const B = M.at(c, [0, -6.6, 5.4]), box = (r, d, u0, u1, m, o) => { const q = [[-r, -d], [r, -d], [r, d], [-r, d]]; for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4]; F.poly([M.ap(B, [a[0], a[1], u0]), M.ap(B, [b[0], b[1], u0]), M.ap(B, [b[0], b[1], u1]), M.ap(B, [a[0], a[1], u1])], m, o); } F.poly(q.map(v => M.ap(B, [v[0], v[1], u1])), m, o); };
      box(4.6, 3, -7, 6.4, 'wood'); box(5.3, 3.7, -7.8, -6.6, 'bronze'); box(5.3, 3.7, 6, 7.2, 'bronze'); const top = M.ap(B, [0, 0, 11.4]); for (const [a, b] of [[[-5.2, -3.6], [5.2, -3.6]], [[5.2, -3.6], [5.2, 3.6]], [[5.2, 3.6], [-5.2, 3.6]], [[-5.2, 3.6], [-5.2, -3.6]]]) F.poly([M.ap(B, [...a, 7.2]), M.ap(B, [...b, 7.2]), top], 'wood', { shift: -0.3 }); F.cap(top, M.ap(B, [0, 0, 14.2]), 0.5, 0.5, 'bronze'); F.cap(M.ap(B, [-1.2, 0, 13]), M.ap(B, [1.2, 0, 13]), 0.45, 0.45, 'bronze');
      mirror(q => { F.ell(B, [4.8 * q, 0, 0.6], [0.7, 1.9, 2.8], e, { bias: 0.8, tone: 3 }); F.ell(B, [5.2 * q, 0, 0.3], [0.8, 1.3, 1.6], 'bone', { bias: 1 }); F.cap(M.ap(B, [4.1 * q, 2.4, 7.2]), M.ap(B, [4.1 * q, 2.4, 9.6]), 0.75, 0.65, 'bone'); F.ell(B, [4.1 * q, 2.4, 10.6], [0.5, 0.5, 1], 'glowGold', { bias: 1.6, tone: 4 }); sweep(F, c, [[2.6 * q, -3, 8.6], [2.9 * q, 2.6, 8.4], [2.6 * q, 4.4, 4], [3.4 * q, -1, 0.4]], 0.65, 0.65, 'leather', { bias: 0.6 }); }); F.ell(B, [0, -3.1, 0.6], [1.9, 0.6, 2.8], e, { bias: 0.8, tone: 3 }); F.ell(B, [0, -3.5, 0.2], [1.3, 0.8, 1.6], 'bone', { bias: 1 });
      collar(F, J, C, 1.1); tatters(F, c, 5, 4.4, 7.4, 2.6, C, 9);
      // blindfolded under a low hood
      F.ell(h, [0, -0.5, 3.4], [4.5, 4.8, 4.9], C); F.ell(h, [0, 1.6, 2.8], [3.2, 3.5, 3.8], 'pale'); F.path(ring(3.5, 5.2, 3.6, -1.2, 1.2, 10).map(p => M.ap(h, p)), 1.05, 1.05, 'black', { bias: 0.6 }); eyes(F, h, 5.8, 3.5, e, 1.5, 0.5); line(F, h, [[-1, 5, 0.9], [1, 5, 0.9]], 0.3, 'void', { tone: 0, bias: 0.8 }); sweep(F, h, [[-3.8, 1.8, 0.4], [-4, 2.4, 4.6], [0, 4.4, 7.6], [4, 2.4, 4.6], [3.8, 1.8, 0.4]], 0.85, 0.85, C, { bias: 0.4, shift: 0.7 });
      // crook with a hanging censer
      const w = WA.frame(F, J.haR, J.wdir, null), at = (r, u) => M.ap(w, [r, 0, u]); F.cap(at(0, -9), at(0, 14), 0.8, 0.8, 'wood'); F.path([at(0, 14), at(0.6, 17), at(2.8, 18.2), at(4.4, 16.6)], 0.75, 0.5, 'bronze'); const q = at(4.4, 16.6), z = [0, 0, -4.2]; F.cap(q, V.add(q, z), 0.3, 0.3, 'iron'); F.ell(M.at(M.id(), V.add(q, [0, 0, -5.4])), [0, 0, 0], [1.9, 1.9, 1.7], 'bronze'); F.ell(M.at(M.id(), V.add(q, [0, 0, -5.4])), [0, 0, 0.2], [1.95, 1.95, 0.55], e, { bias: 0.7, tone: 4 });
    }
  });
  Object.assign(KIND, {
    bloated: { size: [150, 130, 75, 86], s: 1.08, hold: 'dual', hb: [32, 28], shadow: 13, dim: { shW: 6.4, stance: 1.2 }, look: G1, tw: { lean: 0.1 } },
    lancer: { reach: 25, size: [190, 160, 95, 108], s: 1.06, hold: 'pole', carry: 'spear', hb: [32, 28], shadow: 11, dim: { shW: 5.8, arm: 5.9, fore: 5.8 }, look: G2 },
    warder: { size: [160, 160, 80, 104], s: 1.02, hold: 'staff', hb: [30, 26], shadow: 12, dim: { shW: 5.2 }, look: G4, tw: { ra: 1.25, rr: 8.4, wa: 1.5, we: 1.4, lean: 0.3 } }
  });
})(typeof window !== 'undefined' ? (window.DungeonNight = window.DungeonNight || {}) : (globalThis.DungeonNight = globalThis.DungeonNight || {}));
