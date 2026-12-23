// Title theme: strings, a men's choir, horns, drums and a church bell over 24 slow bars in D minor, synthesised with no sound files.
// It is rendered off the main thread two bars at a time, a little ahead of the playhead, and the tails overlap, so the loop has no seam.
(function (DN) {
  'use strict';
  const BAR = 4, BARS = 24, SPAN = 2, PART = BAR * SPAN, PARTS = BARS / SPAN, TAIL = 7, RATE = 24000, LEVEL = 1.4, hz = m => 440 * 2 ** ((m - 69) / 12);
  // Bass, tenor, alto, soprano of each bar, with a dark step to E flat before the returns
  const CHORDS = [[38, 57, 62, 65], [38, 57, 62, 64], [34, 58, 62, 65], [31, 58, 62, 67], [33, 57, 62, 65], [39, 58, 63, 67], [33, 57, 62, 64], [33, 57, 61, 64],
    [38, 57, 65, 69], [34, 58, 65, 70], [29, 57, 65, 72], [36, 55, 64, 72], [31, 58, 67, 70], [38, 57, 65, 69], [27, 58, 67, 70], [33, 57, 64, 73],
    [38, 57, 65, 74], [38, 58, 65, 74], [38, 58, 67, 70], [37, 57, 64, 69], [36, 57, 65, 69], [34, 57, 62, 65], [31, 58, 64, 67], [33, 57, 61, 64]];
  // Bar, beat, note, beats
  const LINE = [[4, 0, 57, 3], [4, 3, 60, 1], [5, 0, 58, 4], [6, 0, 57, 6], [8, 0, 62, 3], [8, 3, 64, 1], [9, 0, 65, 3], [9, 3, 62, 1], [10, 0, 69, 2], [10, 2, 67, 1], [10, 3, 65, 1], [11, 0, 67, 4], [12, 0, 70, 3], [12, 3, 69, 1], [13, 0, 69, 2], [13, 2, 65, 2], [14, 0, 67, 2], [14, 2, 63, 2], [15, 0, 64, 3], [15, 3, 61, 1], [16, 0, 62, 6], [20, 0, 65, 3], [20, 3, 64, 1], [21, 0, 62, 4], [22, 0, 58, 3], [22, 3, 55, 1], [23, 0, 57, 3.6]];
  // Bar, note, loudness, side
  const BELLS = [[0, 50, 0.3, 0.1], [4, 50, 0.2, -0.3], [8, 50, 0.34, 0], [12, 43, 0.24, 0.3], [16, 50, 0.32, -0.1], [18, 57, 0.1, 0.6], [20, 50, 0.2, 0.2]], HITS = [[0, 0.5], [8, 0.9], [12, 0.6], [16, 0.8]];
  const RISE = [0.5, 0.55, 0.6, 0.65, 0.7, 0.75, 0.7, 0.8, 0.95, 1, 1, 1, 1.05, 1, 1.05, 0.95, 0.85, 0.75, 0.7, 0.65, 0.6, 0.6, 0.55, 0.5];
  const random = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
  let room;
  // A stone nave (a tail that loses its highs as it fades) and plain noise, made once
  const makeRoom = ac => { const rnd = random(7), n = RATE * 6, hall = ac.createBuffer(2, n, RATE), hiss = ac.createBuffer(1, RATE * 2, RATE), h = hiss.getChannelData(0); for (let c = 0; c < 2; c++) { const d = hall.getChannelData(c); let l = 0; for (let i = 0; i < n; i++) { const t = i / RATE; l += (rnd() * 2 - 1 - l) * (1 - (0.95 - 0.55 * Math.exp(-t * 0.9)) ** (44100 / RATE)); d[i] = l * Math.exp(-t * 1.05) * Math.min(1, t / 0.03); } } for (let i = 0; i < h.length; i++) h[i] = rnd() * 2 - 1; return { hall, hiss }; };

  function compose(ac, part) {
    room = room || makeRoom(ac); const rnd = random(101 + part * 7), first = part * SPAN, here = b => b >= first && b < first + SPAN, when = b => (b - first) * BAR;
    const G = (v, to) => { const g = ac.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }, F = (type, f, q, to) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; if (to) b.connect(to); return b; }, P = (x, to) => { const p = ac.createStereoPanner(); p.pan.value = x; p.connect(to); return p; };
    const mix = F('highshelf', 1400, 0.7, F('highpass', 42, 0.7, ac.destination)); mix.gain.value = 5; const verb = ac.createConvolver(); verb.buffer = room.hall; verb.connect(G(0.75, mix));
    const send = F('highpass', 170, 0.5, verb), bus = (v, wet = 1) => { const g = G(v); g.connect(G(0.6, mix)); g.connect(G(wet, send)); return g; }, strings = bus(0.85), choir = bus(1.1), low = bus(0.8, 0.35), solo = bus(0.7), bells = bus(0.7), brass = bus(0.85), drums = bus(0.75, 0.8);
    const osc = (type, f, t, d, to, cents = 0) => { const q = ac.createOscillator(); q.type = type; q.frequency.value = f; q.detune.value = cents; q.connect(to); q.start(t); q.stop(t + d); return q; }, hiss = (t, d, to) => { const b = ac.createBufferSource(); b.buffer = room.hiss; b.loop = true; b.connect(to); b.start(t, rnd()); b.stop(t + d); };
    const swell = (g, t, d, v, a, r) => { const p = g.gain, off = t + Math.max(a, d - r * 0.3); p.setValueAtTime(0, t); p.linearRampToValueAtTime(v * 0.7, t + a * 0.6); p.linearRampToValueAtTime(v, t + a); p.setValueAtTime(v, off); p.setTargetAtTime(0, off, r / 3); };
    // Sections share one slow tremble per bar; the lead has its own
    const shared = {}, wobble = (list, t, d, rate, cents, late, own) => { const k = [t, cents, Math.round(rate * 2)].join(); let g = own ? null : shared[k]; if (!g) { g = G(0); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(cents, t + late); osc('sine', rate, t, d, g); if (!own) shared[k] = g; } list.forEach(q => g.connect(q.detune)); };
    // Three slightly untuned saws under a filter that opens with the bow
    const string = (m, t, v, pan) => { const g = G(0, P(pan, strings)), f = F('lowpass', 320, 0.4, g), e = BAR + 2.6, top = 700 + v * 1500 + (m - 50) * 14; f.frequency.setValueAtTime(320, t); f.frequency.linearRampToValueAtTime(top, t + BAR * 0.45); f.frequency.linearRampToValueAtTime(top * 0.55, t + BAR + 1); swell(g, t, BAR, v, 1.5, 2.4); wobble([-9, 2, 8].map(c => osc('sawtooth', hz(m), t, e, f, c + rnd() * 3)), t, e, 4.7 + rnd(), 5, 1.6); };
    // A buzzing source through the resonances of an "oh" that opens towards "ah"
    const voice = (m, t, v, pan) => { const g = G(0, P(pan, choir)), src = G(1), e = BAR + 3; [[420, 618, 1, 4.2], [780, 1050, 0.5, 5.4], [2500, 2680, 0.13, 6.6], [3200, 3290, 0.06, 7.2]].forEach(([a, b, k, q]) => { const f = F('bandpass', a, q, G(k, g)); f.frequency.setValueAtTime(a, t); f.frequency.linearRampToValueAtTime(b, t + BAR * 0.6); f.frequency.linearRampToValueAtTime(a, t + BAR + 1); src.connect(f); }); swell(g, t, BAR, v, 1.8, 2.8); for (let i = 0; i < 3; i++) wobble([osc('sawtooth', hz(m), t + i * 0.04, e, src, (i - 1) * 11 + rnd() * 6 - 3)], t, e, 4.6 + i * 0.5 + rnd() * 0.5, 13, 1.2); hiss(t, e, G(0.05, src)); };
    const drone = (m, t, v) => { const g = G(0, low), f = F('lowpass', 380, 0.5, g), e = BAR + 2.4; swell(g, t, BAR, v, 1, 2.2); osc('sawtooth', hz(m), t, e, f, -4); osc('sawtooth', hz(m), t, e, f, 5); osc('sine', hz(m), t, e, G(m < 34 ? 0.55 : 0.75, g)); osc('triangle', hz(m + 12), t, e, G(0.6, g)); if (m > 36) osc('sine', hz(m - 12), t, e, G(0.35, g)); };
    // The melody: a cello, with a horn an octave below
    const lead = (m, t, d, v) => { const g = G(0, P(-0.12, solo)), f = F('lowpass', 1500, 0.6, g), body = F('peaking', 320, 1.2, f), h = G(0, P(0.2, brass)), l = F('lowpass', 700, 0.8, h), e = d + 1.2; body.gain.value = 5; swell(g, t, d + 0.15, v, Math.min(0.45, d * 0.35), 1.1); wobble([osc('sawtooth', hz(m), t, e, body, -3), osc('sawtooth', hz(m), t, e, body, 4), osc('triangle', hz(m), t, e, body)], t, e, 5.3, 14, Math.min(1.1, d * 0.6), true); swell(h, t, d + 0.1, v * 0.9, 0.3, 0.9); osc('sawtooth', hz(m - 12), t, e, l, -5); osc('sawtooth', hz(m - 12), t, e, l, 6); };
    // The minor third above the strike note is what makes a church bell mournful
    const bell = (m, t, v, pan) => { const p = P(pan, bells); [[0.5, 1, 11], [1, 0.8, 7.5], [1.19, 0.55, 5.5], [1.5, 0.3, 4], [2, 0.55, 4.4], [2.51, 0.22, 2.6], [2.66, 0.2, 2.4], [3.01, 0.2, 2], [4.17, 0.13, 1.3], [5.43, 0.08, 0.9]].forEach(([r, k, d]) => { const g = G(0, p); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * k, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + d); osc('sine', hz(m) * r, t, d, g, rnd() * 4 - 2); }); };
    const boom = (t, v, f = 62) => { const g = G(0, drums), h = G(0, F('lowpass', 240, 0.7, drums)); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8); const q = osc('sine', f, t, 1.9, g); q.frequency.setValueAtTime(f * 1.7, t); q.frequency.exponentialRampToValueAtTime(f, t + 0.09); h.gain.setValueAtTime(v * 0.7, t); h.gain.exponentialRampToValueAtTime(0.0001, t + 0.22); hiss(t, 0.25, h); };
    const horn = (m, t, v, pan) => { const g = G(0, P(pan, brass)), f = F('lowpass', 220, 1, g); f.frequency.setValueAtTime(220, t); f.frequency.linearRampToValueAtTime(1300, t + BAR * 0.7); f.frequency.linearRampToValueAtTime(420, t + BAR + 0.4); swell(g, t, BAR, v, BAR * 0.55, 1.2); [-7, 0, 7].forEach(c => osc('sawtooth', hz(m), t, BAR + 1.6, f, c)); };
    CHORDS.forEach((c, b) => {
      if (!here(b)) return; const t = when(b), v = RISE[b], full = b >= 8 && b < 16, k = b < 8 ? 0.55 : full ? 1 : b < 20 ? 0.9 : 0.6; drone(c[0], t, 0.3 * v); if (full) string(c[0] + 12, t, 0.1 * v, 0.3); c.slice(1).forEach((m, i) => { string(m, t, [0.12, 0.11, 0.12][i] * v, [0.45, -0.4, -0.65][i]); if (b >= 2) voice(m - (i === 2 && !full ? 12 : 0), t, 0.2 * k * v, [-0.5, 0.5, 0.1][i]); });
      if (full) { voice(c[1] - 12, t, 0.2 * v, -0.2); boom(t, 0.75, 58); boom(t + 2.5, 0.34, 66); boom(t + 3, 0.5, 62); } if (full || b === 7) { horn(c[0] + 12, t, 0.15 * v, 0.35); horn(c[1] - (c[1] > 57 ? 12 : 0), t, 0.11 * v, 0.5); } if (b === 7) for (let i = 0; i < 24; i++) boom(t + 1 + i * 0.125, 0.05 + i * 0.017, 73);
    });
    LINE.forEach(([b, q, m, d]) => here(b) && lead(m, when(b) + q, d, 0.17 * (b < 8 ? 0.6 : b < 16 ? 1 : 0.7))); BELLS.forEach(([b, m, v, p]) => here(b) && bell(m, when(b), v, p)); HITS.forEach(([b, v]) => here(b) && boom(when(b), v));
  }
  const render = async part => { const ac = new OfflineAudioContext(2, RATE * (PART + TAIL), RATE); compose(ac, part); const buf = await ac.startRendering(), n = RATE / 2; for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); for (let i = 1; i <= n; i++) d[d.length - i] *= i / n; } return buf; };

  let song = null, busy = false, storm = 9;
  const M = { PART, PARTS, LEVEL, render, playing: () => !!song };
  const start = a => { const out = a.ac.createGain(); out.gain.value = LEVEL; out.connect(a.music); song = { out, part: 0, at: 0, parts: [] }; };
  const stop = a => { const { out } = song, t = a.ac.currentTime; song = null; out.gain.setValueAtTime(LEVEL, t); out.gain.linearRampToValueAtTime(0, t + 2.5); setTimeout(() => out.disconnect(), 3000); DN.Audio.rest(1.8); };
  // The parts (about 35 MB) go with the song when the title is left, and are made again on return.
  // Called every frame: plays while the title is up, fades once it is left
  M.tick = (title, T) => {
    const a = DN.Audio.live(); if (!a) return; if (!title) { if (song) stop(a); return; } if (!song) start(a);
    const s = song, p = DN.Title.stormAge(T); if (p >= 0.9 && p < 2 && storm < 0.9 && !DN.Settings.v.calm) DN.Audio.play('thunder'); storm = p;
    const now = a.ac.currentTime, buf = s.parts[s.part];
    if (buf && s.at < now + 0.5) { const n = a.ac.createBufferSource(), at = Math.max(s.at, now + 0.05); n.buffer = buf; n.connect(s.out); n.start(at); s.at = at + PART; s.part = (s.part + 1) % PARTS; }
    const want = [0, 1].map(i => (s.part + i) % PARTS).find(i => !s.parts[i]); if (want === undefined || busy) return;
    busy = true; M.render(want).then(b => { s.parts[want] = b; busy = false; }, () => { s.parts[want] = a.ac.createBuffer(1, 1, RATE); busy = false; });
  };
  DN.TitleMusic = M;
})(window.DungeonNight = window.DungeonNight || {});
