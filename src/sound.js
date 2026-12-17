// Music and sound effects, made in the browser with WebAudio (no sound files, nothing downloaded).
// Each chapter has its own driving "mission" track: its own tempo, key, chord loop, lead sound and drum groove.
// Building time plays the groove; a wave adds the lead melody and full drums; a boss wave goes all out.
const TRACKS = [
  // bpm, key (semitones from A), minor?, chords (scale-degree roots + quality), lead wave, bass style, drum style
  { bpm: 132, key: 0,  minor: false, prog: [[0, 'M'], [7, 'M'], [9, 'm'], [5, 'M']], lead: 'square',   bass: 'octave', drums: 'four' },   // 1 meadow
  { bpm: 138, key: -3, minor: true,  prog: [[0, 'm'], [8, 'M'], [3, 'M'], [10, 'M']], lead: 'sawtooth', bass: 'gallop', drums: 'rock' },   // 2 canyon
  { bpm: 140, key: 2,  minor: true,  prog: [[0, 'm'], [10, 'M'], [8, 'M'], [7, 'M']], lead: 'square',   bass: 'eighth', drums: 'four' },   // 3 snow
  { bpm: 134, key: -5, minor: true,  prog: [[0, 'm'], [5, 'm'], [8, 'M'], [7, 'M']], lead: 'triangle', bass: 'gallop', drums: 'break' },  // 4 swamp
  { bpm: 148, key: -2, minor: true,  prog: [[0, 'm'], [1, 'M'], [0, 'm'], [10, 'M']], lead: 'sawtooth', bass: 'octave', drums: 'rock' },   // 5 volcano
  { bpm: 136, key: 3,  minor: false, prog: [[0, 'M'], [5, 'M'], [7, 'M'], [5, 'M']], lead: 'square',   bass: 'eighth', drums: 'break' },  // 6 autumn
  { bpm: 142, key: 5,  minor: false, prog: [[0, 'M'], [9, 'm'], [5, 'M'], [7, 'M']], lead: 'sawtooth', bass: 'octave', drums: 'four' },   // 7 harbor
  { bpm: 144, key: -1, minor: true,  prog: [[0, 'm'], [8, 'M'], [10, 'M'], [7, 'M']], lead: 'square',   bass: 'gallop', drums: 'rock' },   // 8 caves
  { bpm: 150, key: 7,  minor: false, prog: [[0, 'M'], [4, 'm'], [5, 'M'], [7, 'M']], lead: 'sawtooth', bass: 'eighth', drums: 'four' },   // 9 sky
  { bpm: 154, key: 0,  minor: true,  prog: [[0, 'm'], [8, 'M'], [3, 'M'], [7, 'M']], lead: 'sawtooth', bass: 'gallop', drums: 'rock' },   // 10 keep
];
const DRUMS = {
  //        16 steps: k = kick, s = snare
  four:  { k: 'x...x...x...x...', s: '....x.......x...' },
  rock:  { k: 'x.x...x.x.x...x.', s: '....x.......x..x' },
  break: { k: 'x.....x...x.....', s: '....x..x.x..x...' },
};

export function createAudio() {
  let ctx = null, master = null, musicBus = null, sfxBus = null, on = true;
  let timer = null, nextAt = 0, step = 0, level = 0, lastSfx = {}, track = TRACKS[0], melody = [], darkMode = false;
  const SIXTEENTH = () => 60 / track.bpm / 4;
  const hz = (semi) => 220 * 2 ** ((semi + track.key) / 12);
  const chordOf = (root, q) => [root, root + (q === 'm' ? 3 : 4), root + 7];

  // A catchy, repeatable melody per chapter: chord tones on strong beats, scale steps in between, fixed by seed.
  function makeMelody(seed) {
    let a = seed * 9301 + 49297; const r = () => ((a = (a * 9301 + 49297) % 233280) / 233280);
    const scale = track.minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11];
    const rhythm = ['x.xx.x.xx.x.x.x.', 'x..x..x.x.xxx...', 'x.x.xx.x.x.xx.x.'][seed % 3];
    const out = [];
    for (let bar = 0; bar < 4; bar++) {
      const [root, q] = track.prog[bar], ch = chordOf(root, q);
      for (let i = 0; i < 16; i++) {
        if (rhythm[i] !== 'x') { out.push(null); continue; }
        let n;
        if (i % 4 === 0) n = ch[Math.floor(r() * 3)];
        else { const base = scale[Math.floor(r() * scale.length)]; n = base + (base < root - 2 ? 12 : 0); }
        if (bar === 3 && i >= 12) n = ch[0] + (i === 12 ? 7 : 12);   // lift into the loop again
        out.push(n + 12);
      }
    }
    return out;
  }

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = on ? 0.8 : 0; master.connect(ctx.destination);
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.15; comp.connect(master);
    musicBus = ctx.createGain(); musicBus.gain.value = 0.22; musicBus.connect(comp);
    sfxBus = ctx.createGain(); sfxBus.gain.value = 0.5; sfxBus.connect(master);
    nextAt = ctx.currentTime + 0.1;
    timer = setInterval(schedule, 25);
  }
  function env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  function note(bus, f, t, dur, type, vol, opts = {}) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
    if (opts.slide) o.frequency.exponentialRampToValueAtTime(opts.slide, t + dur);
    if (opts.detune) o.detune.value = opts.detune;
    let out = g;
    if (opts.lp) { const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = opts.lp; if (opts.q) fl.Q.value = opts.q; g.connect(fl); out = fl; }
    o.connect(g); out.connect(bus); env(g, t, opts.a || 0.005, vol, dur); o.start(t); o.stop(t + dur + (opts.a || 0.005) + 0.05);
  }
  let noiseBuf = null;
  function noise(bus, t, dur, vol, freq, type = 'bandpass') {
    if (!noiseBuf) { noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; f.type = type; f.frequency.value = freq; s.connect(f); f.connect(g); g.connect(bus); env(g, t, 0.002, vol, dur); s.start(t); s.stop(t + dur + 0.05);
  }
  function schedule() {
    if (!ctx || !on) return;
    while (nextAt < ctx.currentTime + 0.12) { playStep(step, nextAt); step = (step + 1) % 64; nextAt += SIXTEENTH(); }
  }
  const kick = (t, v = 0.7) => { note(musicBus, 150, t, 0.16, 'sine', v, { slide: 42 }); noise(musicBus, t, 0.01, 0.2, 3000, 'highpass'); };
  const snare = (t, v = 0.32) => { noise(musicBus, t, 0.14, v, 1900); note(musicBus, 220, t, 0.07, 'triangle', v * 0.6, { slide: 140 }); };
  const hat = (t, v = 0.07, open = false) => noise(musicBus, t, open ? 0.12 : 0.03, v, 9000, 'highpass');
  function playStep(i, t) {
    const S16 = SIXTEENTH(), bar = Math.floor(i / 16), s = i % 16;
    const [root, q] = track.prog[bar], ch = chordOf(root, q), D = DRUMS[track.drums];
    // drums: always driving; busier in a wave, all-out for a boss
    if (D.k[s] === 'x' || (level > 1 && s % 4 === 2 && bar % 2 === 1)) kick(t);
    if (D.s[s] === 'x') snare(t, level > 0 ? 0.34 : 0.22);
    if (level > 0 ? true : s % 2 === 0) hat(t, s % 4 === 2 ? 0.1 : 0.055, s === 14 && level > 0);
    if (s === 0 && bar === 0 && level > 0) noise(musicBus, t, 0.6, 0.16, 6000, 'highpass');   // crash at the top of the loop
    if (level > 1 && bar === 3 && s >= 12) { note(musicBus, [196, 165, 130, 110][s - 12], t, 0.14, 'sine', 0.4, { slide: 70 }); }  // tom fill
    // bass: punchy and moving
    const bassPat = { octave: [0, 12, 0, 12], gallop: [0, null, 0, 0], eighth: [0, null, 0, null] }[track.bass];
    const bn = bassPat[s % 4];
    if (bn != null) note(musicBus, hz(ch[0] + bn - 24), t, S16 * 0.9, 'sawtooth', 0.16, { lp: 520 + level * 260, q: 6 });
    // power-chord stabs on the offbeats
    if (s % 8 === 4 || (level > 0 && s % 8 === 6)) for (const n of [ch[0], ch[2]]) note(musicBus, hz(n), t, S16 * 1.4, 'sawtooth', 0.035, { lp: 1600, detune: n === ch[0] ? -6 : 6 });
    // pulsing arpeggio
    const arp = [0, 1, 2, 1][s % 4] + (s % 8 >= 4 ? 0 : 0);
    if (s % 2 === 0 || level > 0) note(musicBus, hz(ch[arp] + 12), t, S16 * 0.7, 'square', level > 0 ? 0.03 : 0.022, { lp: 2600 });
    // lead melody in waves (doubled an octave up for a boss)
    const m = melody[i];
    if (level > 0 && m != null) {
      note(musicBus, hz(m), t, S16 * 1.6, track.lead, 0.07, { lp: 3800, detune: -5 });
      note(musicBus, hz(m), t, S16 * 1.6, track.lead, 0.04, { lp: 3800, detune: 7 });
      if (level > 1) note(musicBus, hz(m + 12), t, S16 * 1.2, 'square', 0.03, { lp: 5000 });
    }
  }
  const SFX = {
    build: (t) => { note(sfxBus, 520, t, 0.08, 'triangle', 0.25); note(sfxBus, 780, t + 0.07, 0.12, 'triangle', 0.25); },
    pop: (t) => note(sfxBus, 660, t, 0.06, 'sine', 0.12),
    shot: (t) => note(sfxBus, 1200, t, 0.05, 'sine', 0.06, { slide: 700 }),
    blast: (t) => { noise(sfxBus, t, 0.25, 0.5, 400, 'lowpass'); note(sfxBus, 90, t, 0.2, 'sine', 0.4, { slide: 40 }); },
    coin: (t) => { note(sfxBus, 1320, t, 0.06, 'square', 0.06, { lp: 4000 }); note(sfxBus, 1760, t + 0.05, 0.1, 'square', 0.06, { lp: 4000 }); },
    leak: (t) => note(sfxBus, 220, t, 0.3, 'sawtooth', 0.15, { slide: 90, lp: 900 }),
    start: (t) => { [0, 7, 12].forEach((s, i) => note(sfxBus, hz(s), t + i * 0.08, 0.35, 'sawtooth', 0.1, { lp: 2400 })); noise(sfxBus, t + 0.24, 0.5, 0.2, 5000, 'highpass'); },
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
    chapter(n, dark) { track = TRACKS[(n - 1) % TRACKS.length]; darkMode = !!dark; melody = makeMelody(n * 7 + 3); step = 0; },
    track: () => ({ bpm: track.bpm, key: track.key, drums: track.drums }),
    setLevel(l) { level = l; },
    setOn(v) { on = v; if (master) master.gain.setTargetAtTime(v ? 0.8 : 0, ctx.currentTime, 0.05); if (v && ctx) nextAt = ctx.currentTime + 0.1; },
    isOn: () => on,
    state: () => (ctx ? ctx.state : 'none'),
  };
}
