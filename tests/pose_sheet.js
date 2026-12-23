// Pose sheets for the human half of the pose check: every body, its key frames and eight directions, enlarged.
//   node tests/pose_sheet.js [kind,kind]      output: tests/captures/pose_<kind>.png
//   "weapons" is an extra sheet: how the knight carries every weapon, in eight directions and while walking
const launch = require('./browser'), path = require('path'), fs = require('fs'), url = 'file:///' + path.join(__dirname, '..', 'index.html').replace(/\\/g, '/'), only = process.argv[2] && process.argv[2].split(',');
(async () => {
  const b = await launch(), p = await b.newPage({ viewport: { width: 1280, height: 720 } }); let bad = 0; p.on('pageerror', e => { bad++; console.log(e.stack.slice(0, 300)); }); await p.goto(url); fs.mkdirSync(path.join(__dirname, 'captures'), { recursive: true });
  for (const kind of await p.evaluate(() => { DungeonNight.manual = true; return ['weapons', ...Object.keys(DungeonNight.Art.KIND)]; })) {
    if (only && !only.includes(kind)) continue;
    const data = await p.evaluate(kind => {
      const A = DungeonNight.Art, all = kind === 'weapons', looks = {}; if (all) { kind = 'knight'; for (const w of DungeonNight.Items.WEAPONS) looks[w.visual.style] = looks[w.visual.style] || w.visual; } const k = A.KIND[kind], big = k.size[0] > 210, px = big ? 2 : 3, W = big ? 230 : 160, H = big ? 270 : 190, base = big ? 60 : 50, rows = all ? Object.keys(looks).map(n => [n, [...Array.from({ length: 8 }, (_, i) => ['idle', 0.2, i / 8 * 2 * Math.PI]), ...[0, 0.25, 0.5, 0.75].map(t => ['walk', t, 0.4])]]) : [['turn', Array.from({ length: 8 }, (_, i) => ['idle', 0.2, i / 8 * 2 * Math.PI])]];
      if (!all) for (const [a, ts] of [['walk', [0, 0.25, 0.5, 0.75]], ['slash_right', [0.2, 0.36, 0.5, 0.62]], ['slash_left', [0.2, 0.34, 0.48, 0.62]], ['overhead_slam', [0.2, 0.4, 0.54, 0.7]], ['thrust', [0.3, 0.5, 0.6, 0.8]], ['cast', [0.2, 0.4, 0.65, 0.85]], ['guard', [0.1, 0.4]], ['hurt', [0.2, 0.5]], ['kneel', [0.5]], ['death', [0.2, 0.5, 1]]]) rows.push([a, ts.map(t => [a, t, 0.85])]);
      if (kind === 'knight' && !all) rows.push(['roll', [0.1, 0.25, 0.4, 0.55, 0.7, 0.9].map(t => ['roll', t, 0.4])], ['drink', [0.2, 0.5, 0.8].map(t => ['drink', t, 1])]);
      const c = document.createElement('canvas'); c.width = W * (all ? 12 : 8); c.height = H * rows.length; const x = c.getContext('2d'); x.fillStyle = '#23252e'; x.fillRect(0, 0, c.width, c.height); x.font = '700 14px sans-serif'; x.imageSmoothingEnabled = false;
      rows.forEach(([name, f], j) => { x.fillStyle = '#8a8796'; x.fillText(name, 8, j * H + 18); f.forEach(([anim, t, facing], i) => { x.save(); x.beginPath(); x.rect(i * W, j * H, W, H); x.clip(); A.drawActor(x, { kind, x: (i + 0.5) * W, y: (j + 1) * H - base, facing, anim, t, px, weapon: all ? looks[name] : kind === 'knight' ? { style: 'greatsword' } : undefined }); x.restore(); }); }); return c.toDataURL();
    }, kind);
    fs.writeFileSync(path.join(__dirname, 'captures', `pose_${kind}.png`), Buffer.from(data.split(',')[1], 'base64'));
  }
  await b.close(); process.exit(bad ? 1 : 0);
})();
