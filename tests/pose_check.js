// Looks for unnatural bodies in every actor, action and frame, using the solved skeleton. Needs no browser and no packages.
//   node tests/pose_check.js            fails when a limit below is broken
//   node tests/pose_check.js --list     also prints every offending frame
const fs = require('fs'), path = require('path'), vm = require('vm'), root = path.join(__dirname, '..'), window = { DungeonNight: {} }, ctx = vm.createContext({ window, console });
for (const f of ['data/art_palettes.js', 'engine/pixel.js', 'engine/rig.js', 'engine/weapon_art.js', 'engine/actor_art.js', 'engine/boss_art.js', 'engine/elite_art.js', 'engine/foe_art.js']) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx, { filename: f });
const { V, Art, WeaponArt, M } = window.DungeonNight, deg = r => r * 180 / Math.PI, ang = (a, b) => deg(Math.acos(Math.max(-1, Math.min(1, V.dot(V.norm(a), V.norm(b)))))), dist = (a, b) => V.len(V.sub(a, b));
const toSeg = (p, a, b) => { const d = V.sub(b, a), k = Math.max(0, Math.min(1, V.dot(V.sub(p, a), d) / V.dot(d, d))); return dist(p, V.add(a, V.mul(d, k))); };
const LIMIT = {
  foot: 0.35,      // how far an ankle may sink below its resting height
  float: 1.2,      // how far both feet may leave the ground outside jumps and rolls
  elbow: 28,       // smallest angle inside an elbow or knee
  wrist: 125,      // largest bend between the forearm and the weapon grip
  bend: 150,       // the rig straightens a wrist past 120 degrees; a pose that asks for more than this is written wrong
  grip: 1.6,       // how far the second hand may be from the shaft it should hold
  body: 0.74,      // a hand closer to the spine or the head than this share of its radius is inside the body
  blade: 2.6,      // smallest distance between a weapon and the middle of the head
  sunk: 2,         // how deep a weapon tip may cut into the floor while standing, walking or guarding
  jump: 7,       // furthest a hand, elbow or foot may travel in one frame outside a strike
  strike: 12.5,    // the same during a strike
  reflex: 15,      // the same while flinching or snapping into a guard
  loop: 2.6        // difference between the last and the first frame of a repeating action
};
const FAST = { slash_right: [0.3, 0.72], slash_left: [0.28, 0.72], overhead_slam: [0.36, 0.7], thrust: [0.36, 0.62], shoot: [0, 0.2], hurt: [0, 0.3], roll: [0, 1], death: [0, 0.9], draw: [0.55, 0.75], cast: [0.36, 0.7], guard: [0, 0.3], drink: [0, 0.3] };
const LOOP = ['idle', 'aim', 'walk', 'kneel'], AIR = ['roll', 'death', 'overhead_slam'], RANGED = ['rifle', 'gun', 'bow'], JOINTS = ['haR', 'haL', 'elR', 'elL', 'ftR', 'ftL'];
const seen = new Map(); let frames = 0; const list = process.argv.includes('--list');
const fail = (who, rule, frame, value) => { const k = who + ' | ' + rule, q = seen.get(k) || { n: 0, worst: 0, at: '' }; q.n++; if (Math.abs(value) >= Math.abs(q.worst)) { q.worst = value; q.at = frame; } seen.set(k, q); if (list) console.log(k, frame, value.toFixed(2)); };

const COMMON = ['idle', 'walk', 'hurt', 'kneel', 'death'], ALL = ['slash_right', 'slash_left', 'overhead_slam', 'thrust', 'cast'], USED = { shieldbearer: ['thrust', 'guard'], marksman: ['aim', 'shoot'], acolyte: ['cast'], raider: ['slash_right', 'slash_left', 'overhead_slam'], merchant: [], bloated: ['cast'], lancer: ['thrust', 'slash_right'], warder: ['cast'], hound: ['thrust', 'slash_right'] }, HERO = ['roll', 'guard', 'drink', 'thrust', 'cast'];
// Actions the game really plays for this body
const uses = (kind, hold) => [...COMMON, ...(kind !== 'knight' ? USED[kind] || ALL : ['rifle', 'gun'].includes(hold) ? [...HERO, 'aim', 'shoot'] : hold === 'bow' ? [...HERO, 'aim', 'draw'] : [...HERO, 'slash_right', 'slash_left', 'overhead_slam'])];
const cast = Object.keys(Art.KIND).filter(k => k !== 'knight' && !Art.KIND[k].frame).map(k => [k, Art.KIND[k].hold, k]); for (const w of Object.keys(WeaponArt.HOLD)) if (w !== 'bell') cast.push(['knight', WeaponArt.HOLD[w], 'knight/' + w, w]);
for (const [kind, hold, name, style] of cast) for (const anim of uses(kind, hold)) {
  const n = Art.FRAMES[anim], reach = style ? WeaponArt.LEN[style] : Art.KIND[kind].reach || 0, loop = LOOP.includes(anim), hover = Art.KIND[kind].hover, who = `${name} ${anim}`; let prev = null, first = null;
  for (let i = 0; i < n; i++) {
    const t = loop ? i / n : i / (n - 1), J = Art.jointsOf(kind, anim, t, style), D = J.D, at = `frame ${i}`; frames++; const calm = !['roll', 'death'].includes(anim), size = (D.arm + D.fore) / 10.2;
    if (calm && !hover) { const low = Math.min(J.ftR[2], J.ftL[2]); if (low < 1.1 - LIMIT.foot) fail(who, 'foot below the floor', at, 1.1 - low); if (!AIR.includes(anim) && low > 1.1 + LIMIT.float) fail(who, 'both feet in the air', at, low - 1.1); }
    for (const s of ['R', 'L']) {
      const e = ang(V.sub(J['sh' + s], J['el' + s]), V.sub(J['ha' + s], J['el' + s])), k = ang(V.sub(J['hp' + s], J['kn' + s]), V.sub(J['ft' + s], J['kn' + s])); if (e < LIMIT.elbow) fail(who, `elbow ${s} folded shut`, at, e); if (k < LIMIT.elbow && calm) fail(who, `knee ${s} folded shut`, at, k);
      if (calm) { const c = M.ap(J.chest, [0, 0, D.torso * 0.6]), w = V.sub(J['ha' + s], c), x = V.dot(w, J.chest.r) / (4.4 * D.shW / 5.6), y = V.dot(w, J.chest.f) / 3.6, z = V.dot(w, J.chest.u) / (D.torso * 0.62), q = Math.hypot(x, y, z); if (q < LIMIT.body) fail(who, `hand ${s} inside the chest`, at, q); const hd = dist(J['ha' + s], M.ap(J.head, [0, 0, 3.6])) / 4.6; if (hd < LIMIT.body) fail(who, `hand ${s} inside the head`, at, hd); }
    }
    if (calm && !RANGED.includes(hold)) { const w = ang(V.sub(J.haR, J.elR), J.wdir); if (w > LIMIT.wrist) fail(who, 'wrist bent back', at, w); }
    if (calm && J.bend && deg(J.bend) > LIMIT.bend) fail(who, 'pose asks for a broken wrist', at, deg(J.bend));
    if (J.p.grip > 0.99) { // below that the hand is travelling
      const d = V.sub(J.haL, J.haR), off = V.len(V.sub(d, V.mul(J.wdir, V.dot(d, J.wdir)))); if (off > LIMIT.grip) fail(who, 'second hand off the shaft', at, off); }
    if (calm) { const h = M.ap(J.head, [0, 0, 3.6]), d = toSeg(h, V.add(J.haR, V.mul(J.wdir, 2)), V.add(J.haR, V.mul(J.wdir, 11 * size))); if (d < LIMIT.blade) fail(who, 'weapon through the head', at, d); }
    if (['idle', 'walk', 'guard'].includes(anim)) { const z = J.haR[2] + J.wdir[2] * reach; if (z < -LIMIT.sunk) fail(who, 'weapon in the floor', at, z); }
    const f = FAST[anim], fast = f && t >= f[0] && t <= f[1] + 1 / n, move = q => Math.max(...JOINTS.map(j => dist(V.sub(J[j], J.pelvis.t), V.sub(q[j], q.pelvis.t)))) / size; if (prev && calm) { const m = move(prev); if (m > (!fast ? LIMIT.jump : anim === 'hurt' || anim === 'guard' ? LIMIT.reflex : LIMIT.strike)) fail(who, fast ? 'strike skips' : 'sudden jump', at, m); } first = first || J; prev = J; if (loop && i === n - 1) { const m = move(first); if (m > (anim === 'walk' ? LIMIT.jump : LIMIT.loop)) fail(who, 'loop does not close', at, m); }
  }
}
// Bodies on four legs: the same questions, asked of their own skeleton
const beasts = Object.keys(Art.KIND).filter(k => Art.KIND[k].frame), LEGS = ['foreR', 'foreL', 'hindR', 'hindL'];
for (const kind of beasts) for (const anim of ['idle', 'walk', 'hurt', 'death', ...USED[kind]]) {
  const n = Art.FRAMES[anim], loop = LOOP.includes(anim), who = `${kind} ${anim}`; let prev = null, first = null;
  for (let i = 0; i < n; i++) {
    const t = loop ? i / n : i / (n - 1), J = Art.jointsOf(kind, anim, t), at = `frame ${i}`, calm = anim !== 'death'; frames++; if (J.body.t[2] < 2.6) fail(who, 'body in the floor', at, J.body.t[2]); if (J.head.t[2] < 2) fail(who, 'head in the floor', at, J.head.t[2]); if (dist(J.head.t, M.ap(J.body, [0, 5.2, 0.8])) < 4) fail(who, 'head inside the chest', at, dist(J.head.t, M.ap(J.body, [0, 5.2, 0.8])));
    if (calm && anim !== 'thrust' && Math.min(...LEGS.map(k => J[k][2][2])) > 1 + LIMIT.float) fail(who, 'all feet in the air', at, Math.min(...LEGS.map(k => J[k][2][2])));
    for (const k of LEGS) { const [a, b, c] = J[k], q = ang(V.sub(a, b), V.sub(c, b)); if (Math.min(b[2], c[2]) < 0.6) fail(who, k + ' below the floor', at, Math.min(b[2], c[2])); if (calm && q < LIMIT.elbow) fail(who, k + ' folded shut', at, q); }
    const move = q => Math.max(dist(V.sub(J.head.t, J.body.t), V.sub(q.head.t, q.body.t)), ...LEGS.flatMap(k => [1, 2].map(j => dist(V.sub(J[k][j], J.body.t), V.sub(q[k][j], q.body.t))))), f = FAST[anim], fast = f && t >= f[0] && t <= f[1] + 1 / n; if (prev) { const m = move(prev); if (m > (fast ? LIMIT.strike : LIMIT.jump)) fail(who, 'sudden jump', at, m); } first = first || J; prev = J; if (loop && i === n - 1) { const m = move(first); if (m > (anim === 'walk' ? LIMIT.jump : LIMIT.loop)) fail(who, 'loop does not close', at, m); }
  }
}
for (const [k, q] of seen) console.log(`- ${k}: ${q.n} frame(s), worst ${q.worst.toFixed(2)} at ${q.at}`);
console.log(seen.size ? `POSE CHECK FAILED: ${seen.size} problem(s) in ${frames} frames` : `poses ok: ${cast.length + beasts.length} bodies, ${frames} frames`); process.exit(seen.size ? 1 : 0);
