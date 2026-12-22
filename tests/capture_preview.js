// Gate 1-A captures: node tests/capture_preview.js  -> tests/captures/*.png
const path = require('path'), launch = require('./browser');
(async () => {
  const b = await launch(), out = path.join(__dirname, 'captures'), url = 'file:///' + path.join(__dirname, 'art_preview.html').replace(/\\/g, '/'), errs = [];
  const p = await b.newPage({ viewport: { width: 1320, height: 900 } }); p.on('pageerror', e => errs.push(e.stack)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.goto(url + '?freeze=0.4');
  for (const [f, t] of [[1, 2.06], [2, 3.4], [4, 3.41]]) { await p.evaluate(([t, f]) => window.__seek(t, f), [t, f]); await p.locator('#stage').screenshot({ path: path.join(out, `scene_floor${f}.png`) }); }
  await p.evaluate(() => window.__seek(1.3, 1)); await p.locator('.bar').evaluate(e => e.style.position = 'static'); for (const id of ['knight', 'foes', 'bosses', 'env']) await p.locator('#' + id).screenshot({ path: path.join(out, id + '.png') });
  const st = await p.evaluate(() => window.__state());
  // live frame pacing
  await p.goto(url); await p.waitForTimeout(1500); const fps = await p.evaluate(() => new Promise(r => { let n = 0, t0 = performance.now(), worst = 0, l = t0; requestAnimationFrame(function f(t) { n++; worst = Math.max(worst, t - l); l = t; t - t0 < 4000 ? requestAnimationFrame(f) : r({ fps: Math.round(n / (t - t0) * 1000), worstMs: Math.round(worst) }); }); }));
  console.log(JSON.stringify({ buffer: st, ...fps, errors: errs })); await b.close(); process.exit(errs.length || st.w < 1280 ? 1 : 0);
})();
