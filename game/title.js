// Title screen: the only bitmap in the game, relit every frame, plus the hand-drawn logo. Positions are in pixels of the 1920x1080 picture.
(function (DN) {
  'use strict';
  const PI = Math.PI, sin = Math.sin, cos = Math.cos, W = 1920, H = 1080, clamp = v => Math.max(0, Math.min(1, v)), SRC = '/*TITLE_IMAGE*/';
  const FIRES = [{ x: 1031, y: 722, r: 330, w: 56, h: 74 }, { x: 1254, y: 612, r: 240, w: 34, h: 46 }, { x: 1901, y: 704, r: 330, w: 60, h: 66 }], EYES = [[1617, 299], [1643, 296]], CORE = [1627, 403], WINDOW = [1823, 250];
  const Title = DN.Title = { ready: false }, pic = new Image(); let art = null;

  const glows = {}, glow = (g, x, y, r, col, a) => { let c = glows[col]; if (!c) { c = glows[col] = DN.makeCanvas(128, 128); const q = c.getContext('2d'), k = q.createRadialGradient(64, 64, 0, 64, 64, 64); k.addColorStop(0, `rgba(${col},1)`); k.addColorStop(0.25, `rgba(${col},0.42)`); k.addColorStop(0.6, `rgba(${col},0.1)`); k.addColorStop(1, `rgba(${col},0)`); q.fillStyle = k; q.fillRect(0, 0, 128, 128); } g.globalAlpha = clamp(a); g.drawImage(c, x - r, y - r, r * 2, r * 2); };
  // The part of the picture one light falls on: soft ellipses [x, y, rx, ry, strength] cut out of it, tinted by the light
  function lit(spots, tint) {
    const x0 = Math.max(0, Math.floor(Math.min(...spots.map(s => s[0] - s[2])))), y0 = Math.max(0, Math.floor(Math.min(...spots.map(s => s[1] - s[3])))), w = Math.min(W, Math.ceil(Math.max(...spots.map(s => s[0] + s[2])))) - x0, h = Math.min(H, Math.ceil(Math.max(...spots.map(s => s[1] + s[3])))) - y0, m = DN.makeCanvas(w, h), g = m.getContext('2d');
    for (const [x, y, rx, ry, a] of spots) { g.save(); g.translate(x - x0, y - y0); g.scale(rx, ry); const k = g.createRadialGradient(0, 0, 0, 0, 0, 1); k.addColorStop(0, `rgba(0,0,0,${a})`); k.addColorStop(0.45, `rgba(0,0,0,${a * 0.55})`); k.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = k; g.fillRect(-1, -1, 2, 2); g.restore(); }
    const c = DN.makeCanvas(w, h), q = c.getContext('2d'); q.drawImage(pic, -x0, -y0); q.globalCompositeOperation = 'multiply'; q.fillStyle = tint; q.fillRect(0, 0, w, h); q.globalCompositeOperation = 'destination-in'; q.drawImage(m, 0, 0); return { c, m, x: x0, y: y0 };
  }
  // Seamless fog strip, laid out three times so any window of it is one draw without a seam
  function mist() { const c = DN.makeCanvas(3072, 256), g = c.getContext('2d'); for (let i = 0; i < 90; i++) { const x = DN.hash2(i, 1, 9) * 1024, y = 70 + DN.hash2(i, 2, 9) * 116, r = 26 + DN.hash2(i, 3, 9) * 44; for (const o of [-1024, 0, 1024, 2048, 3072]) { g.save(); g.translate(x + o, y); g.scale(2.6, 1); const k = g.createRadialGradient(0, 0, 0, 0, 0, r); k.addColorStop(0, 'rgba(150,158,190,0.16)'); k.addColorStop(1, 'rgba(150,158,190,0)'); g.fillStyle = k; g.fillRect(-r, -r, r * 2, r * 2); g.restore(); } } return c; }
  // Shaft of moonlight from the window to the floor; nested outlines give it soft sides
  function beam() { const c = DN.makeCanvas(960, H), g = c.getContext('2d'); for (let i = 0; i < 24; i++) { const n = i / 24, a = 0.5 - n / 2, q = (l, r) => [l + (r - l) * (0.5 - a), l + (r - l) * (0.5 + a)], [t0, t1] = q(740, 960), [b0, b1] = q(-20, 640); g.fillStyle = 'rgba(140,165,215,0.08)'; g.beginPath(); g.moveTo(t0, 60); g.lineTo(t1, 60); g.lineTo(b1, H); g.lineTo(b0, H); g.fill(); } const k = g.createLinearGradient(0, 100, 0, H - 60); k.addColorStop(0, '#000'); k.addColorStop(1, 'rgba(0,0,0,0)'); g.globalCompositeOperation = 'destination-in'; g.fillStyle = k; g.fillRect(0, 0, 960, H); return c; }
  // Tongue of a fire, bent row by row so the painted flame itself sways
  function tongue(f) { const w = f.w * 2, h = f.h + 8, c = DN.makeCanvas(w, h), m = DN.makeCanvas(w, h), g = m.getContext('2d'); g.save(); g.translate(f.w, h * 0.62); g.scale(f.w, h * 0.62); const k = g.createRadialGradient(0, 0, 0.35, 0, 0, 1); k.addColorStop(0, '#000'); k.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = k; g.fillRect(-1, -1, 2, 1.62); g.restore(); const b = g.createLinearGradient(0, h - 10, 0, h); b.addColorStop(0, '#000'); b.addColorStop(1, 'rgba(0,0,0,0)'); g.globalCompositeOperation = 'destination-in'; g.fillStyle = b; g.fillRect(0, 0, w, h); return { c, m, w, h, x: f.x - f.w, y: f.y - f.h - 8 }; }
  function prepare() {
    const base = DN.makeCanvas(W, H), g = base.getContext('2d'), fires = FIRES.map((f, i) => ({ ...f, i, layer: lit([[f.x, f.y, f.r, f.r, 1], [f.x, f.y + 40, f.r * 0.5, f.r * 0.75, 0.6]], '#d9b4ff'), tongue: tongue(f) }));
    const moon = lit([[WINDOW[0], WINDOW[1], 330, 430, 1], [1600, 330, 380, 420, 0.55], [1480, 900, 420, 240, 0.7]], '#c4d6ff'), storm = lit([[WINDOW[0], WINDOW[1], 760, 620, 1], [1450, 760, 760, 460, 0.8]], '#cfdcff');
    // Rest level sits below the painted one, so a light can both sink and flare
    g.drawImage(pic, 0, 0); for (const f of fires) { g.globalAlpha = 0.4; g.drawImage(f.layer.m, f.layer.x, f.layer.y); } g.globalAlpha = 0.32; g.drawImage(moon.m, moon.x, moon.y);
    art = { base, fires, moon, storm, mist: mist(), beam: beam() }; for (const l of [moon, storm, ...fires.map(f => f.layer)]) l.m = null; Title.ready = true;
  }
  pic.onload = prepare; pic.src = SRC;

  const noise = (t, k) => { const i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f), a = DN.hash2(i, k, 21), b = DN.hash2(i + 1, k, 21); return a + (b - a) * u; };
  // Two quick strokes and a long fade, every 17 seconds
  const bolt = T => { const t = (T + 11) % 17, s = (a, d) => t < a ? 0 : Math.exp(-(t - a) * d); return Math.max(0.7 * s(0.02, 14), s(0.24, 3.4)) * (t < 2.5 ? 1 : 0); }; Title.bolt = bolt;

  Title.draw = (ctx, T, mouse, calm) => {
    ctx.fillStyle = '#030305'; ctx.fillRect(0, 0, 1280, 720); if (!art) return;
    // The picture breathes a little and leans away from the pointer
    const z = 1.03 + (calm ? 0 : 0.008 * sin(T * 0.13)), k = 1280 / W * z, mx = Math.max(-1, Math.min(1, mouse.x / 640 - 1)), my = Math.max(-1, Math.min(1, mouse.y / 360 - 1)), slack = 1280 * (z - 1) / 2;
    ctx.save(); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.translate(-slack - mx * slack * 0.45, -slack * 0.5625 - my * slack * 0.28); ctx.scale(k, k); ctx.drawImage(art.base, 0, 0);
    const swing = calm ? 0.25 : 1, cloud = 0.62 + (noise(T * 0.22, 5) - 0.5) * 1.1 * swing;
    for (const f of art.fires) {
      const q = f.tongue, g = q.c.getContext('2d'), n = f.i * 7.3; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, q.w, q.h);
      for (let y = 0; y < q.h; y += 2) { const up = 1 - y / q.h, dx = (sin(T * 5.1 + n + up * 5) * 5 + sin(T * 8.7 + n * 2 + up * 9) * 3) * up * (f.w / 56), lift = up * (3 + 3 * sin(T * 3.3 + n)); g.drawImage(pic, q.x - dx, q.y + y + lift, q.w, 2, 0, y, q.w, 2); }
      g.globalCompositeOperation = 'destination-in'; g.drawImage(q.m, 0, 0); ctx.globalAlpha = 1; ctx.drawImage(q.c, q.x, q.y);
    }
    ctx.globalCompositeOperation = 'lighter';
    // Moonlight sinks and returns as clouds pass
    ctx.globalAlpha = clamp(cloud); ctx.drawImage(art.moon.c, art.moon.x, art.moon.y); glow(ctx, WINDOW[0], WINDOW[1], 420, '120,150,205', 0.12 * cloud);
    ctx.globalAlpha = 0.2 * clamp(cloud); ctx.drawImage(art.beam, 960, 0);
    for (const f of art.fires) {
      const n = f.i * 13, v = 0.62 + swing * ((noise(T * 7, n) - 0.5) * 0.5 + (noise(T * 1.7, n + 3) - 0.5) * 0.6); ctx.globalAlpha = clamp(v); ctx.drawImage(f.layer.c, f.layer.x, f.layer.y); glow(ctx, f.x, f.y - 6, f.r * (0.62 + 0.12 * v), '150,84,235', 0.3 * v); glow(ctx, f.x, f.y, f.w * 1.5, '214,170,255', 0.34 * v);
      for (let i = 0; i < 9; i++) { const s = DN.hash2(i, f.i, 31), p = (T * (0.22 + s * 0.2) + DN.hash2(i, f.i, 32)) % 1, r = (1 - p) * 1.6 + 0.8; ctx.globalAlpha = (1 - p) * Math.min(1, p * 8) * 0.85; ctx.fillStyle = s > 0.5 ? '#dcb8ff' : '#a873f0'; ctx.fillRect(f.x + (DN.hash2(i, f.i, 33) - 0.5) * f.w * 0.9 + sin(T * 2 + i * 2.1) * 14 * p, f.y - 10 - p * (150 + s * 130), r * 1.6, r * 1.6); }
    }
    const beat = calm ? 0.5 : 0.5 + 0.5 * sin(T * 1.5), b = bolt(T) * (calm ? 0 : 1);
    for (const [x, y] of EYES) { glow(ctx, x, y, 34 + 10 * beat, '126,86,255', 0.5 + 0.35 * beat + b * 0.3); glow(ctx, x, y, 9, '232,218,255', 0.5 + 0.4 * beat); } glow(ctx, CORE[0], CORE[1], 74 + 26 * beat, '142,66,240', 0.3 + 0.4 * beat); glow(ctx, CORE[0], CORE[1], 14, '236,206,255', 0.35 + 0.4 * beat);
    if (b > 0.01) { ctx.globalAlpha = clamp(b); ctx.drawImage(art.storm.c, art.storm.x, art.storm.y); if (b > 0.5) { ctx.globalAlpha = clamp((b - 0.5) * 1.6); ctx.drawImage(art.storm.c, art.storm.x, art.storm.y); } glow(ctx, WINDOW[0], WINDOW[1], 560, '170,195,255', 0.34 * b); }
    // Two sheets of fog slide past each other, ash falls through them
    ctx.globalCompositeOperation = 'screen'; for (const [v, y, h, s, a] of [[14, 660, 420, 1.9, 0.26], [-23, 820, 330, 1.5, 0.36]]) { const o = ((-T * v / s) % 1024 + 1024) % 1024; ctx.globalAlpha = a; ctx.drawImage(art.mist, o, 0, W / s, 256, 0, y, W, h); }
    ctx.globalCompositeOperation = 'source-over'; for (let i = 0; i < 46; i++) { const s = DN.hash2(i, 3, 41), x = (DN.hash2(i, 4, 41) * W + T * (8 + s * 20) + sin(T * 0.7 + i) * 26) % W, y = (DN.hash2(i, 5, 41) * H + T * (12 + s * 26)) % H, r = 1.2 + s * 2; ctx.globalAlpha = 0.12 + 0.3 * s * Math.abs(sin(T * 0.8 + i)); ctx.fillStyle = '#b9b6c6'; ctx.fillRect(x, y, r, r); }
    ctx.restore(); ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = false;
  };

  // Logo letters: flared stems, thin bowls and spurs, built from strokes at any size
  function letters(g, text, X0, y0, h, gap) {
    const u = h / 40, y1 = y0 + h, m = (y0 + y1) / 2, w = 6.4 * u, th = 2.2 * u, dot = (x, y) => g.fillRect(x - 0.6, y - 0.6, 1.9, 1.9); let x = X0;
    const stem = (cx, a, b, w, top, foot) => { for (let y = a; y <= b; y++) { const f = Math.max(top * Math.pow(clamp(1 - (y - a) / (7 * u)), 1.6), foot * Math.pow(clamp(1 - (b - y) / (7 * u)), 1.6)), r = w / 2 * (1 - 0.12 * sin(PI * (y - a) / (b - a))) + f * 4.2 * u; g.fillRect(cx - r, y, r * 2, 1.5); } };
    const bar = (a, b, y, w, tip = 1) => { const s = Math.sign(b - a), n = Math.abs(b - a); for (let i = 0; i <= n; i += 0.5) { const r = w / 2 + tip * 3.4 * u * Math.pow(i / n, 5); g.fillRect(a + s * i - 0.5, y - r, 1.2, r * 2); } };
    const bow = (cx, cy, rx, ry, a, b, w, thin) => { for (let q = a; q <= b; q += 0.005) { const t = thin + (w - thin) * Math.pow(Math.abs(cos(q)), 1.4); for (let o = -t / 2; o <= t / 2; o += 0.7) dot(cx + cos(q) * (rx + o), cy + sin(q) * (ry + o)); } };
    const diag = (ax, ay, bx, by, w) => { const n = Math.ceil(Math.abs(by - ay)); for (let i = 0; i <= n; i++) { const k = i / n, r = w / 2 * (1 + 0.25 * sin(PI * k)); g.fillRect(ax + (bx - ax) * k - r, ay + (by - ay) * k, r * 2, 1.5); } };
    const foot = () => { for (let i = 0; i <= 20 * u; i += 0.5) { const k = i / (20 * u), r = th * 0.55, up = 7 * u * Math.pow(k, 6); g.fillRect(x + 4 * u + i, y1 - r * 2 - up, 1, r * 2 + up); } };
    const L = {
      D() { stem(x + 5 * u, y0, y1, w, 1, 1); bow(x + 10 * u, m, 17 * u, h / 2 - th / 2, -PI / 2, PI / 2, w, th); bar(x + 4 * u, x + 11 * u, y0 + th / 2, th, 0); bar(x + 4 * u, x + 11 * u, y1 - th / 2, th, 0); return 35; },
      U() { stem(x + 5 * u, y0, m + 6 * u, w, 1, 0); stem(x + 25 * u, y0, m + 6 * u, w * 0.62, 1, 0); bow(x + 15 * u, m + 5 * u, 10 * u, h / 2 - 5 * u - th / 2, 0, PI, w * 0.8, th * 1.4); return 36; },
      N() { stem(x + 5 * u, y0, y1, w * 0.6, 1, 1); stem(x + 28 * u, y0, y1 + 3 * u, w * 0.6, 1, 0); diag(x + 5 * u, y0 + 1, x + 28 * u, y1 + 3 * u, w); return 38; },
      G() { bow(x + 17 * u, m, 15 * u, h / 2 - th / 2, PI * 0.33, PI * 1.72, w, th); stem(x + 27 * u, m + u, y1 + 5 * u, w * 0.8, 1, 0); bar(x + 27 * u, x + 19 * u, m + 2 * u, th, 0); return 37; },
      E() { stem(x + 5 * u, y0, y1, w, 1, 1); bar(x + 4 * u, x + 22 * u, y0 + th / 2, th); bar(x + 5 * u, x + 17 * u, m, th, 0.55); foot(); return 31; },
      O() { bow(x + 18 * u, m, 15.5 * u, h / 2 - th / 2, 0, 2 * PI, w, th); return 40; },
      I() { stem(x + 5 * u, y0, y1, w, 1, 1); return 15; },
      H() { stem(x + 5 * u, y0, y1, w, 1, 1); stem(x + 27 * u, y0, y1, w, 1, 1); bar(x + 5 * u, x + 27 * u, m - u, th, 0); return 37; },
      T() { stem(x + 16 * u, y0, y1 + 6 * u, w, 0, 0); for (let i = 0; i < 9 * u; i++) { const r = w / 2 * (1 - i / (9 * u)); g.fillRect(x + 16 * u - r, y1 + 6 * u + i, r * 2, 1.5); } bar(x + 16 * u, x + 31 * u, y0 + th / 2, th * 1.3); bar(x + 16 * u, x + u, y0 + th / 2, th * 1.3); return 33; },
      L() { stem(x + 5 * u, y0, y1, w, 1, 1); foot(); return 29; },
      R() { stem(x + 5 * u, y0, y1, w, 1, 1); bow(x + 11 * u, y0 + 10 * u, 11 * u, 10 * u - th / 2, -PI / 2, PI / 2, w * 0.9, th); bar(x + 4 * u, x + 12 * u, y0 + th / 2, th, 0); bar(x + 4 * u, x + 12 * u, y0 + 20 * u - th / 2, th, 0); diag(x + 13 * u, y0 + 19 * u, x + 29 * u, y1 + 3 * u, w * 0.9); return 33; },
      W() { diag(x + 3 * u, y0, x + 13 * u, y1, w); diag(x + 22 * u, y0 + 2 * u, x + 13 * u, y1, w * 0.45); diag(x + 22 * u, y0 + 2 * u, x + 31 * u, y1, w); diag(x + 41 * u, y0 - 2 * u, x + 31 * u, y1, w * 0.45); return 43; }, ' '() { return 16; }
    };
    for (const c of text) x += (L[c]() + 1.5 + gap) * u;
  }
  let url = '';
  // Drawn once at twice the size it is shown
  Title.logo = () => {
    if (url) return url; const w = 1200, h = 600, out = DN.makeCanvas(w, h), z = out.getContext('2d');
    const word = (text, x, y, size, pal, gap, metal) => {
      const m = DN.makeCanvas(w, h), a = m.getContext('2d'), c = DN.makeCanvas(w, h), g = c.getContext('2d'); a.fillStyle = '#fff'; letters(a, text, x, y, size, gap); g.drawImage(m, 0, 0); g.globalCompositeOperation = 'source-atop'; const q = g.createLinearGradient(0, y, 0, y + size * 1.15); pal.forEach((p, i) => q.addColorStop(i / (pal.length - 1), p)); g.fillStyle = q; g.fillRect(0, 0, w, h);
      if (metal) { for (let i = 0; i < 700; i++) { const r = k => DN.hash2(i, k, 51), X = r(1) * w, Y = y + r(2) * size * 1.2, n = 4 + r(3) * 26; g.strokeStyle = r(4) < 0.72 ? `rgba(10,8,14,${0.08 + r(5) * 0.3})` : `rgba(255,244,222,${0.05 + r(5) * 0.2})`; g.lineWidth = r(6) * 2.2; g.beginPath(); g.moveTo(X, Y); g.lineTo(X + (r(7) - 0.5) * n * 0.7, Y + (r(8) - 0.5) * n); g.stroke(); } for (const [dx, dy, col] of [[-2.5, -3, 'rgba(0,0,0,0.6)'], [2, 2.5, 'rgba(255,248,232,0.75)']]) { const e = DN.makeCanvas(w, h), f = e.getContext('2d'); f.fillStyle = col; f.fillRect(0, 0, w, h); f.globalCompositeOperation = 'destination-out'; f.drawImage(m, dx, dy); g.drawImage(e, 0, 0); } }
      z.shadowColor = 'rgba(0,0,0,0.95)'; z.shadowBlur = metal ? 22 : 7; z.shadowOffsetY = metal ? 5 : 2; z.drawImage(c, 0, 0);
    };
    const bone = ['#efe6d2', '#b3a797', '#5d5360']; word('DUNGEON', 24, 24, 170, bone, 0, true); word('NIGHT', 24, 242, 170, bone, 0, true); word('THE HOLLOW THRONE', 32, 500, 36, ['#c9a2ff', '#8f68cf'], 9, false); return (url = out.toDataURL());
  };
})(window.DungeonNight = window.DungeonNight || {});
