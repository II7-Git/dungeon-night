// Humanoid rig: keyframed poses -> solved joints. Every pose is authored, never a rotated bitmap.
(function (DN) {
  'use strict';
  const { V, M } = DN, PI = Math.PI, sin = Math.sin, cos = Math.cos;
  const clamp = (x, a, b) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t;
  const EASE = { io: t => t * t * (3 - 2 * t), in: t => t * t * t, out: t => 1 - Math.pow(1 - t, 3), lin: t => t, raise: t => 1 - (1 - t) * (1 - t), hit: t => t * t };

  // Neutral combat stance. Angles: +azimuth = character right. hand R: ra(azimuth) rr(reach) rh(height); weapon: wa, we(elevation)
  const BASE = { hip: 8.6, rx: 0, ry: 0, lean: 0.16, side: 0, twist: 0.22, hy: -0.1, hp: 0.04, ra: 0.85, rr: 6.6, rh: 1.2, la: -0.7, lr: 6, lh: 1.6, wa: 0.7, we: 0.35, frx: 3.4, fry: -2.4, frz: 0, flx: -3.4, fly: 2.8, flz: 0, flow: 0.12, wave: 0.35, tuck: 0, spin: 0, lift: 0, sq: 0 };
  // Weapon hold profiles override the neutral stance
  const HOLD = {
    one: {}, shield: { la: -0.25, lr: 6.4, lh: 2.6, twist: 0.1 },
    two: { ra: 0.5, rr: 7.2, rh: 0, wa: 0.55, we: -0.35, grip: 1, twist: 0.35, frx: 3.8, flx: -3.8 },
    pole: { ra: 1.05, rr: 6.6, rh: 1.4, wa: 0.75, we: 1.12, grip: 1, gripAt: -6, twist: 0.3 },
    gun: { stiff: 1, ra: 0.25, rr: 8.6, rh: 4.4, wa: 0, we: 0, la: -0.5, lr: 5.2, lh: 1.6, twist: -0.25 },
    rifle: { stiff: 1, ra: 0.6, rr: 4.4, rh: 3.6, wa: -0.06, we: 0, grip: 1, gripAt: 7, twist: 0.4 },
    bow: { stiff: 1, ra: -0.1, rr: 8.4, rh: 4.2, wa: 0, we: 1.35, la: -0.1, lr: 6.2, lh: 4, twist: -0.5 },
    staff: { ra: 0.75, rr: 6.8, rh: 2.4, wa: 0.2, we: 1.35, twist: 0.15 }, dual: { ra: 0.9, rr: 6.4, rh: 0.8, wa: 0.4, we: 0.1, la: -0.9, lr: 6.4, lh: 0.8, twist: 0.05 }
  };
  // How each weapon is carried while standing and walking. HOLD above is the fighting grip that every action passes through.
  const TRAIL = { ra: 1.5, rr: 5.8, rh: -1.5, wa: 2.7, we: -0.31, grip: 1, twist: 0.55, hy: -0.42, lean: 0.2, frx: 3.8, flx: -3.6 }; // dragged low behind the right hip
  const SHOULDER = { ra: 1.0, rr: 5.4, rh: 4.2, wa: 2.85, we: 0.62, twist: 0.12, lean: 0.12, la: -1.0, lr: 6, lh: -1.6 }; // haft over the right shoulder
  const UPRIGHT = { ra: 1.35, rr: 6.6, rh: 2.8, wa: 1.3, we: 1.46, grip: 0, twist: 0.1, lean: 0.08, la: -0.95, lr: 6, lh: -1.6 };
  const CARRY = {
    sword: { ra: 1.1, rr: 5.8, rh: -0.8, wa: 2.5, we: 1.22, twist: 0.08, lean: 0.06, hy: 0, la: -1.25, lr: 5, lh: -2.4 }, // knight's carry: upright against the shoulder, left hand at the belt
    dagger: { ra: 0.95, rr: 6.4, rh: -0.8, wa: 0.9, we: -0.35, lean: 0.28, hip: 8, la: -0.6, lr: 6.2, lh: 1.4 },
    katana: { ra: 1.55, rr: 6.4, rh: -2.4, wa: 2.1, we: -0.32, grip: 0, twist: 0.3, hy: -0.2, la: -1.15, lr: 4.8, lh: -2.6 },
    greatsword: TRAIL, kingblade: TRAIL, verdict: TRAIL, axe: SHOULDER, greataxe: { ...SHOULDER, grip: 0 }, hammer: { ...SHOULDER, grip: 0 }, scythe: { ...SHOULDER, grip: 0 },
    spear: UPRIGHT, needle: UPRIGHT, sunstaff: UPRIGHT,
    rapier: { ra: 0.9, rr: 6.8, rh: -1, wa: 0.75, we: -0.42, twist: 0.3, lean: 0.04, hip: 8.9, la: -1.5, lr: 5.2, lh: -1.6 }, // a fencer at rest, point low
    twinblade: { ra: 1.4, rr: 6.4, rh: -1.8, wa: 0.35, we: 0.2, grip: 0, twist: 0.15, la: -0.95, lr: 6, lh: -1.4 },
    cleavers: { ra: 1.2, rr: 6.4, rh: -2, wa: 0.55, we: -0.4, la: -1.2, lr: 6.4, lh: -2 },
    bow: { ra: 1.05, rr: 6.4, rh: -1.8, wa: 0.5, we: 0.75, twist: 0.05, la: -0.95, lr: 6, lh: -1.4 },
    pistol: { ra: 1.0, rr: 6.4, rh: -1.4, wa: 0.35, we: -0.75, twist: 0.1, la: -0.95, lr: 6, lh: -1.4 },
    rifle: { rh: 1.4, wa: -0.75, we: -0.5, twist: 0.3 }, crossbow: { rh: 1.4, wa: -0.75, we: -0.5, twist: 0.3 }, cannon: { rh: 0.4, wa: -0.6, we: -0.42, twist: 0.3 }
  };
  // Weapons that share the carry of their family
  Object.assign(CARRY, { broken: CARRY.sword, shovel: UPRIGHT, mace: SHOULDER, warpick: SHOULDER, candelabra: UPRIGHT, claws: CARRY.cleavers, harp: { ...CARRY.bow, we: 1 }, chakram: CARRY.katana, ballista: CARRY.cannon, twinflame: CARRY.cleavers, trident: UPRIGHT, souleater: TRAIL, mythbreaker: TRAIL, fangaxe: { ...SHOULDER, grip: 0 } });
  // Keyed tracks: [time, ease-into, partial pose]
  const TRACK = {
    slash_right: [[0, 'io', {}], [0.26, 'raise', { ra: 1.75, rr: 6.4, rh: 4.6, wa: 2.5, we: 0.55, twist: 1.05, lean: 0.02, hip: 8.9, ry: -1.2, hy: -0.75, flow: 0.05, la: -0.2, lr: 6.5, lh: 3 }], [0.36, 'io', { ra: 1.8, wa: 2.65, we: 0.6, twist: 1.12, hip: 8.3, ry: -1.4 }], [0.56, 'hit', { ra: -0.75, rr: 7.6, rh: 1.2, wa: -1.75, we: -0.12, twist: -0.75, lean: 0.42, hip: 7.2, ry: 2.6, fry: 6.4, fly: -4.4, hy: 0.55, flow: 0.75, la: -1.9, lr: 6, lh: 1 }], [0.74, 'out', { ra: -0.95, wa: -2.15, we: -0.02, twist: -0.9, hip: 7, lean: 0.44, flow: 0.3 }], [1, 'io', {}]],
    slash_left: [[0, 'io', { ra: -0.75, wa: -1.75, we: 0, twist: -0.75, fry: 5, fly: -4, lean: 0.3 }], [0.24, 'raise', { ra: -1.05, rr: 6, rh: 4.4, wa: -2.7, we: 0.4, twist: -1.05, lean: 0.04, hip: 8.6, ry: -0.6, hy: 0.7, la: -1.5, lr: 5, lh: 2, fry: 1, fly: -1 }], [0.34, 'io', { wa: -2.85, we: 0.45 }], [0.55, 'hit', { ra: 1.35, rr: 7.8, rh: 1.6, wa: 1.95, we: 0.02, twist: 0.95, lean: 0.4, hip: 7.3, ry: 2.4, fry: -4.4, fly: 6.2, hy: -0.6, la: -1.2, lr: 6.4, lh: 2, flow: 0.8 }], [0.74, 'out', { ra: 1.5, wa: 2.3, we: 0.1, twist: 1.05, flow: 0.3 }], [1, 'io', {}]],
    overhead_slam: [[0, 'io', {}], [0.36, 'io', { ra: 0.3, rr: 5.4, rh: 12.8, wa: 0.1, we: 2.5, twist: 0.25, lean: -0.24, hip: 9.7, ry: -1.6, hp: -0.12, flow: 0.05, la: -0.75, lr: 6.4, lh: 9, fry: -3.6, fly: 4.2, flz: 2.4 }], [0.42, 'io', { we: 2.75, rh: 13.2, hip: 10, lift: 1.5 }], [0.58, 'hit', { ra: 0.05, rr: 8.6, rh: -2, wa: 0, we: -0.42, twist: -0.12, lean: 0.86, hip: 6, ry: 3.4, fry: -5.2, fly: 7.2, flz: 0, lift: 0, hp: 0.05, flow: 1, la: -0.4, lr: 6.6, lh: -1 }], [0.8, 'out', { we: -0.38, lean: 0.8, hip: 5.8, flow: 0.25 }], [1, 'io', {}]],
    thrust: [[0, 'io', {}], [0.3, 'raise', { ra: 1.6, rr: 5.2, rh: 3, wa: 0.05, we: 0.06, twist: 0.95, lean: -0.04, hip: 7.8, ry: -2, hy: -0.7, flow: 0.05 }], [0.4, 'io', { rr: 5.6, ry: -2.4 }], [0.52, 'hit', { ra: 0.12, rr: 10, rh: 3, wa: 0, we: -0.02, twist: -0.5, lean: 0.42, hip: 6.8, ry: 3.6, fry: 7.6, fly: -5.4, hy: 0.4, flow: 1, la: -2.2, lr: 6, lh: 2 }], [0.72, 'lin', { flow: 0.4 }], [1, 'io', {}]],
    shoot: [[0, 'io', { we: 0 }], [0.12, 'in', { ra: 0.4, rr: 6.4, rh: 5.6, we: 0.5, lean: -0.1, ry: -1.4, flow: 0.4, hp: -0.1 }], [0.45, 'out', { we: 0.16, lean: 0.06 }], [1, 'io', {}]],
    draw: [[0, 'io', {}], [0.3, 'io', { la: -0.1 }], [0.6, 'out', { la: 0.9, lr: 4.6, lh: 4.4, twist: -0.75, lean: 0, hip: 8 }], [0.68, 'in', { la: 1.7, lr: 6, lh: 4.6, lean: 0.12 }], [1, 'io', {}]],
    cast: [[0, 'io', {}], [0.4, 'io', { ra: 0.6, rr: 6, rh: 9, wa: 0.1, we: 1.6, lean: -0.18, hip: 9.4, la: -0.8, lr: 7.4, lh: 7.6, hp: -0.2, flow: 0.5 }], [0.65, 'hit', { ra: 0.3, rr: 9, rh: 6, wa: 0, we: 0.75, lean: 0.36, hip: 7.6, la: -0.35, lr: 9, lh: 4.4, flow: 0.8, hp: 0.1 }], [1, 'io', {}]],
    guard: [[0, 'io', {}], [0.18, 'out', { ra: 0.15, rr: 6.8, rh: 4.4, wa: -1.35, we: 0.42, twist: -0.1, lean: 0.24, hip: 7.2, la: -0.6, lr: 6.8, lh: 5.4, frx: 4, flx: -4 }], [0.68, 'lin', {}], [1, 'io', {}]],
    drink: [[0, 'io', {}], [0.25, 'out', { la: -0.12, lr: 4.4, lh: 8.4, hp: -0.38, lean: -0.1, twist: 0.1, ra: 1.3, rr: 6, rh: -1, wa: 1, we: -0.6 }], [0.62, 'lin', { hp: -0.5, lh: 9 }], [1, 'io', {}]],
    hurt: [[0, 'lin', {}], [0.2, 'out', { lean: -0.42, hp: -0.36, twist: 0.5, hip: 7.8, ry: -2.6, ra: 1.5, rr: 6.6, rh: 5, la: -1.05, lr: 9, lh: 3.4, we: 0.8, fly: 4.4, fry: -4.4, flow: -0.5 }], [1, 'lin', {}]],
    kneel: [[0, 'io', { hip: 4.4, lean: 0.62, hp: 0.4, ra: 0.75, rr: 6, rh: -2.6, wa: 0.3, we: 0.15, la: -0.5, lr: 5.4, lh: -3, frx: 3.4, fry: -5, frz: 0, flx: -3.2, fly: 4.6, flow: 0 }], [0.5, 'io', { hip: 3.9, lean: 0.7 }], [1, 'io', { hip: 4.4, lean: 0.62 }]],
    death: [[0, 'lin', {}], [0.2, 'out', { lean: -0.4, hp: -0.4, hip: 7.6, ra: 1.6, rr: 7, rh: 4, la: -1.5, lr: 7, lh: 5, flow: -0.4 }], [0.48, 'in', { hip: 4, lean: 0.5, hp: 0.6, ra: 1.1, rr: 5.6, rh: -3, la: -0.9, lr: 5, lh: -3, wa: 1.2, we: -0.4, fry: -5, fly: -3.6, flow: 0.1 }], [0.62, 'lin', { lean: 0.62 }], [0.84, 'in', { hip: 2.6, lean: 1.45, side: 0.15, hp: 0.2, ra: 0.9, rr: 8.4, rh: -1, la: -0.6, lr: 8, lh: -1, wa: 0.9, we: 0, fry: -9, fly: -8, flow: 0.9 }], [1, 'lin', { hip: 2.6 }]]
  };

  // An empty first or last key is the carried stance; everything between builds on the fighting grip
  function sample(keys, t, base, rest) {
    let prev = Object.keys(keys[0][2]).length ? { ...base, ...keys[0][2] } : { ...rest }, chain = { ...base, ...keys[0][2] }, pt = keys[0][0];
    for (let i = 1; i < keys.length; i++) { const [kt, e, p] = keys[i], next = i === keys.length - 1 && !Object.keys(p).length ? { ...rest } : { ...chain, ...p }; if (t <= kt) { const k = EASE[e](clamp((t - pt) / (kt - pt), 0, 1)), r = {}; for (const q in next) r[q] = typeof next[q] === 'number' && typeof prev[q] === 'number' ? mix(prev[q], next[q], k) : next[q]; return r; } prev = chain = next; pt = kt; }
    return prev;
  }

  // Dive -> shoulder contact -> tight tuck -> rising crouch. The spine curls, limbs fold, the feet plant again.
  function rollPose(b, t) {
    const p = { ...b }, dive = EASE.out(clamp(t / 0.2, 0, 1)), tuck = EASE.io(clamp((t - 0.1) / 0.18, 0, 1)) * (1 - EASE.io(clamp((t - 0.72) / 0.2, 0, 1))), rise = EASE.io(clamp((t - 0.72) / 0.28, 0, 1));
    p.spin = t < 0.14 ? 0.7 * (t / 0.14) : t < 0.8 ? 0.7 + (2 * PI - 0.7) * (1 - Math.pow(1 - (t - 0.14) / 0.66, 1.12)) : 2 * PI;
    p.tuck = tuck; p.hip = mix(mix(b.hip, 6.4, dive), mix(5.4, b.hip, rise), t < 0.5 ? 0 : 1); p.hip = mix(p.hip, 5.1, tuck);
    p.lift = 1.8 * sin(PI * clamp(t / 0.34, 0, 1)) * (1 - tuck * 0.5);
    p.lean = mix(mix(b.lean, 0.8, dive), mix(0.7, b.lean, rise), t < 0.5 ? 0 : 1) + tuck * 0.55; p.hp = tuck * 0.75; p.twist = b.twist * (1 - tuck); p.hy = 0;
    p.ra = mix(mix(b.ra, 0.35, dive), b.ra, rise); p.la = mix(mix(b.la, -0.35, dive), b.la, rise); p.rr = mix(mix(b.rr, 9, dive), 4.6, tuck); p.lr = mix(mix(b.lr, 9, dive), 4.4, tuck); p.rh = mix(mix(b.rh, 3, dive), -1.5, tuck); p.lh = mix(mix(b.lh, 3, dive), -1.5, tuck);
    p.wa = mix(b.wa, 1.35, Math.max(tuck, dive * (1 - rise))); p.we = mix(b.we, 0.1, tuck); p.grip = 0;
    p.fry = mix(mix(b.fry, -7.5, dive), t > 0.5 ? mix(-3.5, b.fry, rise) : -7.5, t > 0.5 ? 1 : 0); p.fly = mix(mix(b.fly, -4.5, dive), t > 0.5 ? mix(4.6, b.fly, rise) : -4.5, t > 0.5 ? 1 : 0); p.frz = t < 0.5 ? 2.5 * dive : 0;
    p.flow = t < 0.3 ? 0.9 : mix(0.2, 0.7, rise) * (1 - rise * 0.6); p.wave = 0.6; return p;
  }

  function pose(anim, t, hold = 'one', style) {
    const free = anim === 'drink' ? { grip: 0 } : { grip: HOLD[hold].grip || 0 }, base = { ...BASE, ...HOLD[hold], ...free }, b = anim === 'aim' ? base : { ...base, ...CARRY[style], ...(anim === 'drink' ? free : {}) }, w = t * 2 * PI; let p;
    if (anim === 'idle' || anim === 'aim') { p = { ...b }; const s = sin(w); p.hip += s * 0.42 - 0.2; p.lean += s * 0.025; p.rh += sin(w - 0.7) * 0.55; p.lh += sin(w - 0.6) * 0.5; p.we += sin(w - 0.9) * 0.05; p.hp += sin(w - 0.4) * 0.03; p.ph = w; return p; }
    if (anim === 'walk') {
      p = { ...b }; const s = sin(w), c = cos(w); p.hip = b.hip + 0.2 + Math.abs(c) * 1.3 - 0.7; p.lean = b.lean + 0.17; p.side = s * 0.07; p.twist = b.twist + s * 0.26;
      p.fry = c * 5.6; p.frz = Math.max(0, -s) * 3.4; p.fly = -c * 5.6; p.flz = Math.max(0, s) * 3.4; p.frx = 2.5; p.flx = -2.5;
      p.ra = b.ra - c * 0.16; p.rh = b.rh + Math.abs(s) * 0.8; p.we = b.we + sin(2 * w - 0.8) * 0.07; if (!b.grip) { p.la = b.la - c * 0.55; p.lr = b.lr + 0.4; } p.flow = 0.6 + 0.1 * sin(2 * w); p.wave = 1; p.hp = b.hp + 0.03 * sin(2 * w); p.ph = w * 2; return p;
    }
    if (anim === 'roll') { p = rollPose(b, t); p.ph = w * 2; return p; }
    const key = anim === 'shoot' && hold === 'bow' ? 'draw' : anim; p = sample(TRACK[key] || TRACK.hurt, t, base, b); p.ph = w * 1.5; return p;
  }

  function ik(a, target, l1, l2, pole) {
    let d = V.sub(target, a), L = V.len(d) || 0.001; const m = l1 + l2 - 0.02, c = (l1 + l2) * 0.3; /* a joint never folds shut */ if (L > m || L < c) { const w = Math.min(m, Math.max(c, L)); d = V.mul(d, w / L); L = w; } const n = V.mul(d, 1 / L), x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
    const q = V.norm(V.sub(pole, V.mul(n, V.dot(pole, n)))); return [V.add(a, V.add(V.mul(n, x), V.mul(q, h))), V.add(a, d)];
  }
  const DIM = { hipW: 2.5, torso: 7.6, shW: 5.6, arm: 5.2, fore: 5, thigh: 5.4, shin: 5.6, neck: 9.4 };

  // Resolve a pose into joint frames in model space
  function solve(p, dim, face) {
    const D = dim ? { ...DIM, ...dim } : DIM, J = { p, D }; const hipZ = p.hip * (D.leg || 1) + p.lift, spin = p.spin;
    const root = M.mul({ r: [1, 0, 0], f: [0, 1, 0], u: [0, 0, 1], t: [p.rx, p.ry, hipZ] }, M.pitch(spin)); J.pelvis = root;
    if (p.tuck) root.t = V.lerp(root.t, V.sub([p.rx, p.ry, 7.4 + p.lift * 0.5], M.dir(root, [0, 2, 4])), p.tuck); // spin about the centre of the ball, never below the floor
    const c0 = M.mul(M.mul(M.at(root, [0, 0, 1.2]), M.pitch(p.lean)), M.roll(p.side)); J.trunk = c0; J.chest = M.mul(c0, M.yaw(p.twist));
    const hb = M.at(J.chest, [0, 0.5, D.neck]); J.head = M.mul({ ...c0, t: hb.t }, M.mul(M.yaw(p.hy), M.pitch(-p.lean * (1 - p.tuck) * 0.92 + p.hp)));
    if (face !== undefined) { const a = -0.36 * (1 - p.tuck), x = [-sin(face), cos(face), 0], c = cos(a), s = sin(a), rot = v => V.add(V.add(V.mul(v, c), V.mul(V.cross(x, v), s)), V.mul(x, V.dot(x, v) * (1 - c))); J.head = { r: rot(J.head.r), f: rot(J.head.f), u: rot(J.head.u), t: J.head.t }; } // cheat the face towards the camera
    const sh = s => M.ap(J.chest, [s * D.shW, 0, D.torso]); J.shR = sh(1); J.shL = sh(-1);
    const k = (D.arm + D.fore) / 10.2, hand = (a, r, h) => M.ap(c0, [sin(a) * r * k * (D.shW / 5.6 * 0.35 + 0.65), cos(a) * r * k, h * k + D.torso - 5.4]);
    let wd = M.dir(root, [sin(p.wa) * cos(p.we), cos(p.wa) * cos(p.we), sin(p.we)]); J.wdir = wd;
    let hR = hand(p.ra, p.rr, p.rh), at = (p.gripAt || -3.4) * k; const reach = D.arm + D.fore - 0.1, gap = q => V.len(V.sub(V.add(hR, V.mul(wd, q)), J.shL)) - reach;
    if (p.grip) for (let i = 0; i < 8 && gap(at) > 0; i++) { /* two hands on one shaft: slide the rear hand, then bring the weapon closer */ let b = at; for (let q = 2; q <= 7; q += 0.5) { const c = Math.sign(at) * q * k; if (gap(c) < gap(b) - 0.01 && gap(b) > 0) b = c; } at = b; if (gap(at) > 0) hR = V.lerp(hR, V.sub(J.shL, V.mul(wd, at)), Math.min(0.3, gap(at) / reach + 0.03) * p.grip); }
    const eR = ik(J.shR, hR, D.arm, D.fore, M.dir(J.chest, [0.8, -0.7, -0.55])); J.elR = eR[0]; J.haR = eR[1];
    if (!p.stiff && !p.tuck) { const fa = V.norm(V.sub(J.haR, J.elR)), c = V.dot(fa, wd), lim = cos(2.1); J.bend = Math.acos(clamp(c, -1, 1)); if (c < lim) { const side = V.sub(wd, V.mul(fa, c)), n = V.len(side) > 0.01 ? V.norm(side) : J.chest.u; wd = J.wdir = V.add(V.mul(fa, lim), V.mul(n, sin(2.1))); } } // a wrist only bends so far
    const own = hand(p.la, p.lr, p.lh); let hL = p.grip ? V.lerp(own, V.add(J.haR, V.mul(wd, at)), p.grip) : own; /* a partial grip is a hand on its way to or from the shaft */
    if (p.grip && !p.tuck) { const c = M.ap(J.chest, [0, 0, D.torso * 0.6]), w = V.sub(hL, c), q = Math.hypot(V.dot(w, J.chest.r) / (4.4 * D.shW / 5.6), V.dot(w, J.chest.f) / 3.6, V.dot(w, J.chest.u) / (D.torso * 0.62)); const lim = p.grip < 1 ? 1 : 0.8; if (q < lim) hL = V.add(hL, V.mul(J.chest.f, Math.sqrt(Math.max(0, lim * lim - q * q + Math.pow(V.dot(w, J.chest.f) / 3.6, 2))) * 3.6 - V.dot(w, J.chest.f))); } // passing in front of the chest, not through it
    const eL = ik(J.shL, hL, D.arm, D.fore, M.dir(J.chest, [-0.8, -0.7, -0.55])); J.elL = eL[0]; J.haL = eL[1];
    const leg = (s, x, y, z) => {
      const h = M.ap(root, [s * D.hipW, 0, -0.4]), g = [x * (D.stance || 1) + p.rx * 0.3, y * (D.stance || 1), z + 1.1], tk = M.ap(root, [s * 2.3, 4.2 + (s > 0 ? 0.6 : -0.4), -3.2]), f = V.lerp(g, tk, p.tuck);
      const r = ik(h, f, D.thigh, D.shin, V.lerp([s * 0.35, 1, 0.1], M.dir(root, [s * 0.3, 0.8, 0.9]), p.tuck)); return [h, r[0], r[1]];
    };
    [J.hpR, J.knR, J.ftR] = leg(1, p.frx, p.fry, p.frz); [J.hpL, J.knL, J.ftL] = leg(-1, p.flx, p.fly, p.flz);
    J.toe = M.dir(root, [0, p.tuck, 0]); J.toe = V.norm(V.lerp([0, 1, 0], M.dir(root, [0, 0.4, -1]), p.tuck)); return J;
  }

  // Cloth: sheet hanging from the shoulders with lagged travelling waves; hugs the back while tucked
  function cape(J, o) {
    const p = J.p, W = o.cols || 6, H = o.rows || 7, len = o.len, hw = o.w, spread = o.spread || 1.45, g = [];
    for (let i = 0; i <= H; i++) {
      const k = i / H, row = [];
      for (let j = 0; j <= W; j++) {
        const c = j / W * 2 - 1, top = M.ap(J.chest, [c * hw, -1.2 - (1 - c * c) * 2 + (o.back || 0), J.D.torso + 1.1]);
        const bl = Math.max(0, p.flow), sway = sin(p.ph - i * 0.75 + c * 0.9) * (0.35 + p.wave) * k * 1.5, down = len * k * (1 - bl * 0.32), back = len * (Math.pow(k, 1.25) * bl * 0.95 + 0.1 * k) + (o.kick || 0) * k;
        const hang = [top[0] + c * hw * (spread - 1) * k + sin(p.ph * 0.5 - i * 0.6) * k * p.wave * 0.9, top[1] - back + sway * 0.8 + (p.flow < 0 ? -p.flow * 6 * k : 0) - (1 - c * c) * (0.8 + 2.4 * bl) * k + c * c * 1.6 * k + (j % 2 ? 0.75 : -0.75) * Math.min(1, k * 1.6), Math.max(0.5 + (j % 2) * 0.35, top[2] - down + sway * 0.5 * bl)];
        const a = k * 2.4 - 0.4, hug = M.ap(J.chest, [c * hw * 1.15, -(3.8 + 0.9 * sin(a + 1)) + Math.max(0, a - 1) * 3.6, J.D.torso + 1 - k * 13]); row.push(V.lerp(hang, hug, p.tuck));
      } g.push(row);
    } return g;
  }
  DN.Rig = { pose, solve, cape, ik, HOLD, CARRY, clamp, mix, EASE };
})(typeof window !== 'undefined' ? (window.DungeonNight = window.DungeonNight || {}) : (globalThis.DungeonNight = globalThis.DungeonNight || {}));
