// Music and sound effects, made in the browser with WebAudio (no sound files, nothing downloaded).
// The music is a short chord loop per chapter; it gets busier during a wave and a boss wave.
export function createAudio() {
  let ctx = null, master = null, musicBus = null, sfxBus = null, on = true;
  let timer = null, nextAt = 0, step = 0, key = 0, minor = false, level = 0, lastSfx = {};
  const BPM = 104, EIGHTH = 60 / BPM / 2;
  const MAJOR = [[0, 4, 7], [7, 11, 14], [9, 12, 16], [5, 9, 12]];   // I V vi IV
  const MINOR = [[0, 3, 7], [8, 12, 15], [3, 7, 10], [10, 14, 17]];  // i VI III VII
  const hz = (semi) => 220 * 2 ** ((semi + key) / 12);

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = on ? 0.8 : 0; master.connect(ctx.destination);
    musicBus = ctx.createGain(); musicBus.gain.value = 0.16; musicBus.connect(master);
    sfxBus = ctx.createGain(); sfxBus.gain.value = 0.5; sfxBus.connect(master);
    nextAt = ctx.currentTime + 0.1;
    timer = setInterval(schedule, 25);
  }
  function env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  function note(bus, f, t, dur, type, vol, opts = {}) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
    if (opts.slide) o.frequency.exponentialRampToValueAtTime(opts.slide, t + dur);
    let out = g;
    if (opts.lp) { const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = opts.lp; g.connect(fl); out = fl; }
    o.connect(g); out.connect(bus); env(g, t, opts.a || 0.01, vol, dur); o.start(t); o.stop(t + dur + (opts.a || 0.01) + 0.05);
  }
  let noiseBuf = null;
  function noise(bus, t, dur, vol, freq, type = 'bandpass') {
    if (!noiseBuf) { noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; f.type = type; f.frequency.value = freq; s.connect(f); f.connect(g); g.connect(bus); env(g, t, 0.003, vol, dur); s.start(t); s.stop(t + dur + 0.05);
  }
  function schedule() {
    if (!ctx || !on) return;
    while (nextAt < ctx.currentTime + 0.12) { playStep(step, nextAt); step = (step + 1) % 32; nextAt += EIGHTH; }
  }
  function playStep(i, t) {
    const chords = minor ? MINOR : MAJOR, ch = chords[Math.floor(i / 8) % 4], beat = i % 8;
    if (beat === 0) for (const n of ch) note(musicBus, hz(n), t, EIGHTH * 7.5, 'triangle', 0.05, { a: 0.25, lp: 1800 });
    if (beat === 0 || beat === 4) note(musicBus, hz(ch[0] - 24), t, EIGHTH * 3, 'sine', 0.22, { a: 0.01 });
    const arp = [0, 1, 2, 1, 0, 2, 1, 2][beat];
    if (level > 0 || beat % 2 === 0) note(musicBus, hz(ch[arp] + 12), t, EIGHTH * 0.9, 'square', level > 0 ? 0.035 : 0.025, { lp: 2400 });
    if (level > 0) { if (beat % 2 === 1) noise(musicBus, t, 0.04, 0.09, 8000, 'highpass'); if (beat === 0 || beat === 4) note(musicBus, 110, t, 0.12, 'sine', 0.35, { slide: 45 }); }
    if (level > 1 && (beat === 2 || beat === 6)) noise(musicBus, t, 0.09, 0.14, 1800);
  }
  const SFX = {
    build: (t) => { note(sfxBus, 520, t, 0.08, 'triangle', 0.25); note(sfxBus, 780, t + 0.07, 0.12, 'triangle', 0.25); },
    pop: (t) => note(sfxBus, 660, t, 0.06, 'sine', 0.12),
    shot: (t) => note(sfxBus, 1200, t, 0.05, 'sine', 0.06, { slide: 700 }),
    blast: (t) => { noise(sfxBus, t, 0.25, 0.5, 400, 'lowpass'); note(sfxBus, 90, t, 0.2, 'sine', 0.4, { slide: 40 }); },
    coin: (t) => { note(sfxBus, 1320, t, 0.06, 'square', 0.06, { lp: 4000 }); note(sfxBus, 1760, t + 0.05, 0.1, 'square', 0.06, { lp: 4000 }); },
    leak: (t) => note(sfxBus, 220, t, 0.3, 'sawtooth', 0.15, { slide: 90, lp: 900 }),
    start: (t) => { for (const s of [0, 4, 7]) note(sfxBus, hz(s), t, 0.5, 'sawtooth', 0.09, { a: 0.05, lp: 1600 }); },
    win: (t) => [0, 4, 7, 12].forEach((s, i) => note(sfxBus, hz(s + 12), t + i * 0.1, 0.25, 'triangle', 0.25)),
    lose: (t) => [7, 3, 0, -5].forEach((s, i) => note(sfxBus, hz(s), t + i * 0.14, 0.3, 'triangle', 0.22)),
    right: (t) => { note(sfxBus, 880, t, 0.12, 'sine', 0.3); note(sfxBus, 1320, t + 0.1, 0.25, 'sine', 0.3); },
    wrong: (t) => note(sfxBus, 160, t, 0.3, 'square', 0.12, { lp: 700 }),
    no: (t) => note(sfxBus, 200, t, 0.1, 'square', 0.1, { lp: 800 }),
    power: (t) => note(sfxBus, 300, t, 0.4, 'sawtooth', 0.12, { slide: 1500, lp: 3000 }),
    zap: (t) => { noise(sfxBus, t, 0.3, 0.35, 2500); note(sfxBus, 400, t, 0.3, 'square', 0.1, { slide: 60, lp: 1500 }); },
    oom: (t) => note(sfxBus, 500, t, 0.4, 'triangle', 0.18, { slide: 120 }),
    click: (t) => note(sfxBus, 900, t, 0.03, 'sine', 0.08),
  };
  const GAP = { shot: 0.07, coin: 0.06, pop: 0.05, blast: 0.08, leak: 0.1 };
  return {
    init,
    sfx(name) {
      if (!ctx || !on || !SFX[name]) return;
      const t = ctx.currentTime;
      if (GAP[name] && t - (lastSfx[name] || 0) < GAP[name]) return;
      lastSfx[name] = t; SFX[name](t + 0.005);
    },
    // a key and mood per chapter
    chapter(n, dark) { key = [0, 2, -3, -5, -2, 3, 5, -1, 7, 0][(n - 1) % 10]; minor = !!dark; step = 0; },
    setLevel(l) { level = l; },
    setOn(v) { on = v; if (master) master.gain.setTargetAtTime(v ? 0.8 : 0, ctx.currentTime, 0.05); if (v && ctx) nextAt = ctx.currentTime + 0.1; },
    isOn: () => on,
    state: () => (ctx ? ctx.state : 'none'),
  };
}
