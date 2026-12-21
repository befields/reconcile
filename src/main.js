// Reconcile: the game screen. Rules are in sim.js, the 3D world in scene.js, chapters and questions in chapters.js.
import { createGame, CHAPTERS, QUIZ, UPGRADES, POWERS, T, KINDS, versionExists, GADGETS, WORKLOAD_UNLOCK, GUIDE } from './sim.js';
import { createScene } from './scene.js';
import { createAudio } from './sound.js';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const STORE = 'reconcile-v3';
// booth mode (add ?booth to the address): every chapter is open, nothing is saved, each visitor starts fresh
const BOOTH = /[?&#]booth\b/.test(location.search + location.hash);
const SAVE = Object.assign({ theme: 'light', motion: true, sound: true, easy: false, stars: 0, earned: 0, guide: [], ups: {}, mastered: [], best: {}, power: null }, BOOTH ? {} : (() => { try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch (e) { return {}; } })());
// the attract demo (below) never saves: every write goes through here, and it checks demoActive
const save = () => { if (BOOTH || demoActive) return; try { localStorage.setItem(STORE, JSON.stringify(SAVE)); } catch (e) {} };
// Easy slows the whole game down evenly: same rules and same balance, more time to read and react
const EASY_SPEED = 0.6;
const reduceMotion = () => !SAVE.motion || matchMedia('(prefers-reduced-motion: reduce)').matches;

// where to go deeper for each chapter (all checked in docs/facts.md)
const K = 'https://kubernetes.io/docs/';
const DEEPER = {
  meadow: [['Pods', K + 'concepts/workloads/pods/'], ['Deployments', K + 'concepts/workloads/controllers/deployment/'], ['Controllers', K + 'concepts/architecture/controller/'], ['Deployments (OpenShift)', 'https://docs.redhat.com/en/documentation/openshift_container_platform/5.0/develop-deployments_kube_deployments']],
  canyon: [['Nodes', K + 'concepts/architecture/nodes/'], ['Pod lifecycle: Pending', K + 'concepts/workloads/pods/pod-lifecycle/'], ['Taint-based evictions', K + 'concepts/scheduling-eviction/taint-and-toleration/']],
  snow: [['Rolling updates', K + 'concepts/workloads/controllers/deployment/'], ['Rolling strategy (OpenShift)', 'https://docs.redhat.com/en/documentation/openshift_container_platform/5.0/develop-deployments_rolling_strategy'], ['Scaling (OpenShift)', 'https://docs.redhat.com/en/documentation/openshift_container_platform/5.0/develop-deployments_scaling_manually']],
  swamp: [['Rolling back a Deployment', K + 'concepts/workloads/controllers/deployment/']],
  volcano: [['Resource management', K + 'concepts/configuration/manage-resources-containers/'], ['Assign memory resources', K + 'tasks/configure-pod-container/assign-memory-resource/'], ['Pod lifecycle: restarts', K + 'concepts/workloads/pods/pod-lifecycle/']],
  autumn: [['Liveness, readiness and startup probes', K + 'concepts/configuration/liveness-readiness-startup-probes/']],
  harbor: [['Jobs', K + 'concepts/workloads/controllers/job/'], ['CronJob', K + 'concepts/workloads/controllers/cron-jobs/']],
  caves: [['DaemonSet', K + 'concepts/workloads/controllers/daemonset/']],
  sky: [['StatefulSets', K + 'concepts/workloads/controllers/statefulset/']],
  keep: [['Horizontal Pod Autoscaling', K + 'concepts/workloads/autoscaling/horizontal-pod-autoscale/'], ['Horizontal pod autoscalers (OpenShift)', 'https://docs.redhat.com/en/documentation/openshift_container_platform/5.0/optimize-nodes_pods_autoscaling_about']],
};
const KIND_INFO = {
  walker: ['Walker', '#5aa9ff'], runner: ['Runner (fast)', '#ffa13d'], chunky: ['Chunky (heavy order)', '#b26bff'], boss: ['Boss', '#ff5470'],
};

// ---------------------------------------------------------------- sound
const AUDIO = createAudio();
AUDIO.setOn(SAVE.sound !== false);
const SFX = (n) => AUDIO.sfx(n);
// browsers only allow sound after the player touches the page
['pointerdown', 'keydown'].forEach((t) => document.addEventListener(t, () => AUDIO.init(), { capture: true }));
function toggleSound() {
  SAVE.sound = !AUDIO.isOn(); AUDIO.setOn(SAVE.sound); save();
  const b = $('#bSound'); b.textContent = SAVE.sound ? '🔊' : '🔇'; b.setAttribute('aria-label', SAVE.sound ? 'Sound on' : 'Sound off');
}

// ---------------------------------------------------------------- setup
const canvas = $('#board');
let V;
try { V = createScene(canvas); } catch (e) { $('#nogl').style.display = 'flex'; throw e; }
document.documentElement.dataset.theme = SAVE.theme; document.documentElement.dataset.motion = SAVE.motion ? 'on' : 'off';
V.setNight(SAVE.theme === 'dark'); V.setMotion(!reduceMotion()); V.setTilt(!reduceMotion());

let G = null, chIndex = 0, speed = 1, paused = false, modal = null, placeKind = 'copy', hover = null, lastEvents = [];
let shownHandsOff = false, quizAsked = false, wrongStreak = 0;
const toasts = [];

let playing = false; // a chapter has been picked and is in progress
function startChapter(i, opts = {}) {
  leaveTitle();
  chIndex = i;
  playing = !opts.quiet;
  acc = 0; // a new game starts with no time owed or banked from the one before
  const ch = CHAPTERS[i];
  G = createGame({ chapter: ch.id, stars: SAVE.stars, ups: SAVE.ups, power: SAVE.power || undefined, earned: SAVE.earned || 0, known: SAVE.guide || [], seed: 7 });
  guideQueue.length = 0;
  quickNext = 14; quickShown = null; seenUnlock = new Set(ROSTER.filter((r) => G.unlocked(r.k)).map((r) => r.k));
  V.loadChapter(ch);
  AUDIO.chapter(ch.n, ['swamp', 'volcano', 'caves'].includes(ch.id));
  V.setNight(SAVE.theme === 'dark');
  const th = V.theme();
  document.body.style.background = `linear-gradient(180deg, ${th.dark || SAVE.theme === 'dark' ? '#0d1530' : th.sky[0]}, ${th.dark || SAVE.theme === 'dark' ? '#24305a' : th.sky[1]})`;
  placeKind = 'copy'; kc = null; shownHandsOff = false; quizAsked = false;
  $('#chName').textContent = `· Chapter ${ch.n}: ${ch.name}`;
  closeModal();
  if (!opts.quiet) chapterIntro();
  renderAll();
}

// ---------------------------------------------------------------- title screen
// Behind the title, Ember Peak plays itself: a few towers and weapons hold off a wave while the camera drifts.
// None of it counts: no cards, questions, toasts or saves. Play starts your next chapter for real.
let titling = false;
const DEMO_CH = CHAPTERS.findIndex((c) => c.id === 'volcano');
function demoGame() {
  G = createGame({ chapter: CHAPTERS[DEMO_CH].id, known: SAVE.guide || [], seed: 11 });
  G.S.earnedBefore = 1e6; G.S.gold = 1e6;
  for (let i = 0; i < 3; i++) G.buyMachine();
  G.nudge('mem', 1); G.nudge('mem', 1);
  G.setDraft('want', 8); G.apply();
  for (let i = 0, n = Math.round(6 / T.dt); i < n; i++) G.step(T.dt);
  for (const k of ['fire', 'lightning', 'laser', 'frost', 'goo', 'cannon']) { const p = G.suggest(); if (p) G.placeAt(p.x, p.z, k); }
  // let the weapons finish building and the first visitors reach the road before anyone sees it
  const run = (sec) => { for (let i = 0, n = Math.round(sec / T.dt); i < n; i++) G.step(T.dt); };
  run(10); G.start(); run(7);
}
function showTitle() {
  if (modal) closeModal();
  titling = true; playing = false; chIndex = DEMO_CH; acc = 0; idle = 0;
  V.loadChapter(CHAPTERS[DEMO_CH]);
  demoGame();
  AUDIO.chapter(CHAPTERS[DEMO_CH].n, true);
  V.setNight(SAVE.theme === 'dark');
  document.body.style.background = '#140604';
  document.body.classList.add('titling'); V.setTitle(true); fitTitle();
  // focus Play now, so the keyboard works before the first (slow) frame is drawn, and again once the page settles
  if (!modal) $('#tPlay').focus({ preventScroll: true });
  setTimeout(() => { if (titling && !modal) $('#tPlay').focus(); }, 30);
}
function leaveTitle() { if (!titling) return; titling = false; document.body.classList.remove('titling'); V.setTitle(false); }
// the next chapter to play: the first one not passed yet
function titlePlay() { const m = new Set(SAVE.mastered); const i = CHAPTERS.findIndex((c) => !m.has(c.id)); startChapter(i < 0 ? 0 : i); }
// keep the logo and menu in proportion on any screen: left side on wide screens, centred on tall ones
function fitTitle() {
  const el = $('#title'), col = $('#title .tcol'); if (!el || !col) return;
  const w = innerWidth, h = innerHeight, wide = w / h > 1.2;
  const colH = wide ? 880 : 1300;
  const s = Math.min(h / (colH + 20), (wide ? w * 0.6 : w) / 860);
  const left = (wide ? w * 0.3 : w / 2) - 410 * s, top = (h - colH * s) / 2;
  col.style.transform = `translate(${Math.max(0, left)}px, ${top}px) scale(${s})`;
  el.classList.toggle('narrow', !wide);
}
addEventListener('resize', fitTitle);
function titleFocus(d) { const bs = [...document.querySelectorAll('#title .menu button')]; const i = bs.indexOf(document.activeElement); bs[(i + d + bs.length) % bs.length].focus(); }

// ---------------------------------------------------------------- attract mode
// Leave the title alone for 20 s and the game plays itself, like an arcade cabinet: Chapter 1, wave 4 ("Write the
// plan"), played by a scripted good player with the real controls: raise Towers I want to 4, Apply, let the robot
// build, start the wave, answer a quick question right, and clear the wave. Any key, click, tap or gamepad button
// ends it at once and goes back to the title, and that input does nothing else. Nothing is saved while it runs.
//   ?demo=1          start the demo straight away and loop it (title for 2 s, then the demo), for recording
//   ?demo=1&label=0  the same without the "DEMO · press any key" label
//   ?idle=<seconds>  test only: a shorter idle time before the demo starts
// It never starts by itself with reduced motion (the M setting or prefers-reduced-motion); ?demo=1 still works.
const QS = new URLSearchParams(location.search);
const DEMO_URL = QS.get('demo') === '1';
const DEMO_LABEL = QS.get('label') !== '0';
const IDLE = Number(QS.get('idle')) > 0 ? Number(QS.get('idle')) : 20;   // seconds
const DEMO_SPEED = 2;      // the game's own ×2 speed, so a whole wave fits in about half a minute
const DEMO_MAX = 50;       // seconds: a safety stop, whatever happens
// idle time is counted in the title's own frames (at most 0.1 s a frame, like the game clock), so a page that is
// hidden, or a machine too busy to draw, doesn't start the demo out of the blue
let demoActive = false, demoLoop = DEMO_URL, demo = null, idle = 0;
const demoCh = CHAPTERS.findIndex((c) => c.id === 'meadow');
function startDemo() {
  if (demoActive || !titling || modal) return;
  leaveTitle();
  demoActive = true;
  demo = { t: 0, step: 'nudge', wait: 1.2, saved: JSON.stringify(SAVE) };
  if (DEMO_URL) AUDIO.setOn(false);
  document.body.classList.add('demo');
  $('#demoLabel').hidden = !DEMO_LABEL;
  chIndex = demoCh; playing = false; acc = 0; planFold = null; kc = null;
  const ch = CHAPTERS[demoCh];
  // every Field Guide card counts as seen, so no card interrupts; then straight to wave 4, as a player who got there
  G = createGame({ chapter: ch.id, known: Object.keys(GUIDE), seed: 7 });
  for (let i = 0; i < 3; i++) { G.S.phase = 'won'; G.next(); }
  V.loadChapter(ch);
  AUDIO.chapter(ch.n, false);
  V.setNight(SAVE.theme === 'dark');
  const th = V.theme(), dark = th.dark || SAVE.theme === 'dark';
  document.body.style.background = `linear-gradient(180deg, ${dark ? '#0d1530' : th.sky[0]}, ${dark ? '#24305a' : th.sky[1]})`;
  $('#chName').textContent = `· Chapter ${ch.n}: ${ch.name}`;
  renderAll();
}
function stopDemo() {
  if (!demoActive) return;
  demoActive = false;
  // belt and braces: whatever the demo touched in memory goes back as it was, so a later save can't carry it
  const keep = JSON.parse(demo.saved); for (const k of Object.keys(SAVE)) if (!(k in keep)) delete SAVE[k]; Object.assign(SAVE, keep);
  demo = null;
  document.body.classList.remove('demo');
  $('#demoLabel').hidden = true;
  $('#toast').replaceChildren(); $('#float').replaceChildren();
  AUDIO.setOn(SAVE.sound !== false && !demoLoop);
  showTitle();
}
// the scripted player: one step at a time, timed in real seconds, so it reads like someone playing
function demoTick(dt) {
  const d = demo; d.t += dt; d.wait -= dt;
  if (d.t > DEMO_MAX) { stopDemo(); return; }
  if (d.wait > 0) return;
  const S = G.S, flash = (field) => { const el = document.querySelector(`#plan [data-field="${field}"]`); if (el) { el.classList.add('kfocus'); setTimeout(() => el.classList.remove('kfocus'), 350); } };
  switch (d.step) {
    case 'nudge':   // press + on Towers I want until it says 4, as the wave's card asks
      if (S.draft.want < 4) { G.nudge('want', 1); SFX('click'); renderPlan(); flash('want'); d.wait = 0.55; }
      else { d.step = 'apply'; d.wait = 0.6; }
      break;
    case 'apply': doApply(); SFX('click'); d.step = 'build'; d.wait = 0.5; break;
    case 'build':   // wait for the robot to build all four (or a few seconds), then start
      if (G.copies().filter((t) => t.state === 'up').length >= 4 || (d.built = (d.built || 0) + 1) > 12) { d.step = 'start'; d.wait = 0.8; } else d.wait = 0.25;
      break;
    case 'start': doStart(); d.step = 'play'; d.qAt = 9; d.wait = 0.25; break;
    case 'play':
      if (S.phase === 'won') { d.step = 'won'; d.wait = 0.6; break; }
      if (S.phase !== 'wave') { stopDemo(); return; }
      d.qAt -= 0.25;
      if (d.qAt <= 0 && !d.asked) { const q = G.quickQuestion(); if (q) { d.asked = true; d.q = q; quizCard(q, null, 'quick'); d.step = 'answer'; d.wait = 1.8; break; } }
      d.wait = 0.25;
      break;
    case 'answer': {  // pick the right answer, the same way answerQuiz marks it, then go back to the wave
      const q = d.q;
      $('#card').querySelectorAll('[data-ans]').forEach((b) => { b.disabled = true; if (+b.dataset.ans === q.a) b.classList.add('right'); });
      G.answerQuick(q.id, q.a); SFX('right'); renderHud();
      d.step = 'back'; d.wait = 1.6;
      break;
    }
    case 'back': closeModal(); d.step = 'play'; d.wait = 0.25; break;
    case 'won': waveWon(); d.step = 'end'; d.wait = 4; break;
    case 'end': stopDemo(); return;
    default:
  }
}
// what the game does with its own events, minus everything that saves or teaches: sounds, gold and a few toasts
function demoEvents(events) {
  for (const e of events) {
    const snd = { shot: 'shot', blast: 'blast', served: 'coin', leak: 'leak', 'wave-start': 'start', build: 'pop', fuse: 'no', zap: 'zap' }[e.type];
    if (snd) SFX(snd);
    if (e.type === 'break') toast('💥 A raider\'s bomb broke a tower! The robot builds a new one.');
    if (e.type === 'leak') floatText('−♥', null, '#ff6b6b');
    if (e.type === 'served' && !reduceMotion()) floatGold(e);
    if (e.type === 'won') SFX('win');
  }
  if (events.some((e) => ['build', 'ready', 'remove', 'break', 'apply'].includes(e.type))) { renderPlan(); renderPalette(); }
}
// any input on the title restarts the idle clock; during the demo it ends the demo and is swallowed whole
const PRESS = ['keydown', 'pointerdown', 'mousedown', 'touchstart', 'wheel', 'contextmenu'];
const RELEASE = ['keyup', 'pointerup', 'mouseup', 'touchend', 'click', 'dblclick', 'auxclick'];
let swallowKeys = new Set(), swallowUntil = 0;
const eat = (e) => { e.stopImmediatePropagation(); if (e.cancelable) e.preventDefault(); };
for (const type of PRESS) addEventListener(type, (e) => {
  idle = 0;
  if (!demoActive) { if (type !== 'wheel') demoLoop = false; return; }
  eat(e);
  if (type === 'keydown') swallowKeys.add(e.code || e.key); else swallowUntil = performance.now() + 1000;
  demoLoop = false; stopDemo();
}, { capture: true, passive: false });
for (const type of RELEASE) addEventListener(type, (e) => {
  if (type === 'keyup') { if (swallowKeys.delete(e.code || e.key)) eat(e); return; }
  if (performance.now() < swallowUntil) { eat(e); if (type === 'click') swallowUntil = 0; }
}, { capture: true, passive: false });
// held keys repeat: keep eating the one that ended the demo until it is let go
addEventListener('keydown', (e) => { if (swallowKeys.has(e.code || e.key) && e.repeat) eat(e); }, { capture: true });
addEventListener('pointermove', () => { if (!demoLoop) idle = 0; }, { capture: true, passive: true });
function demoIdle(dt) {
  if (!titling || modal || demoActive) return;
  idle += dt;
  if (demoLoop) { if (idle >= 2) startDemo(); return; }
  if (!reduceMotion() && idle >= IDLE) startDemo();
}

// ---------------------------------------------------------------- loop
let last = performance.now(), acc = 0, time = 0, loopClock = 0;
function frame(now) {
  // never negative: the first frame's timestamp can be older than the moment the script finished loading, and a
  // negative step used to leave the game clock seconds in debt, so the first wave stood still until it was paid back
  const dt = Math.max(0, Math.min(0.1, (now - last) / 1000)); last = now;
  if (!held) tick(dt, true);
  requestAnimationFrame(frame);
}
// one frame of the game; tests can hold the clock and call it themselves (RC.tick), so a busy machine can't skew them
let held = false;
function tick(dt, draw) {
  if (G && demoActive) {
    const events = [];
    if (!modal) { acc += dt * DEMO_SPEED; while (acc >= T.dt) { G.step(T.dt); events.push(...G.S.events); acc -= T.dt; } demoEvents(events); }
    time += modal ? dt * 0.2 : dt;
    V.sync(G, modal ? 0 : dt * DEMO_SPEED, time, events);
    if (!modal) renderLive();
    AUDIO.setLevel(G.S.phase === 'wave' ? 1 : 0);
    pollPad();
    if (demoActive) demoTick(dt);
  } else if (G && titling) {
    const events = [];
    if (!modal) {
      acc += dt; while (acc >= T.dt) { G.step(T.dt); events.push(...G.S.events); acc -= T.dt; }
      if (G.S.phase !== 'wave') { if (G.S.phase === 'build' && G.S.wi < G.ch.waves.length - 1) { G.next(); G.start(); } if (G.S.phase !== 'wave') demoGame(); }
    }
    time += dt; V.sync(G, modal ? 0 : dt, time, events); pollPad(); demoIdle(dt);
  } else if (G) {
    const running = !paused && !modal;
    const events = [];
    if (running) {
      acc += dt * speed * (SAVE.easy ? EASY_SPEED : 1); loopClock += dt;
      while (acc >= T.dt) { G.step(T.dt); events.push(...G.S.events); acc -= T.dt; }
      handleEvents(events);
    }
    time += running ? dt : dt * 0.2;
    V.sync(G, running ? dt * speed : 0, time, events);
    pollPad();
    if (running) { renderLive(); quickTick(dt * speed * (SAVE.easy ? EASY_SPEED : 1)); }
    AUDIO.setLevel(G.S.phase === 'wave' ? (G.wave().boss ? 2 : 1) : 0);
  }
  if (draw) V.render();
}

// ---------------------------------------------------------------- events from the game
function handleEvents(events) {
  for (const e of events) {
    const snd = { shot: 'shot', blast: 'blast', served: 'coin', leak: 'leak', 'wave-start': 'start', 'node-down': 'zap', oom: 'oom', power: 'power', 'no-gold': 'no', build: 'pop', 'job-done': 'pop' }[e.type];
    if (snd) SFX(snd);
    if (e.type === 'won') { SFX('win'); setTimeout(() => waveWon(), 500); }
    if (e.type === 'lost') { SFX('lose'); setTimeout(() => waveLost(), 300); }
    if (e.type === 'break') toast('💥 A raider\'s bomb broke a tower!');
    if (e.type === 'remove' && e.unfinished && !G.S._removeToast) { G.S._removeToast = 1; toast('The plan wants fewer towers now, so the robot removed one that was not finished yet. Kubernetes removes unfinished (Pending) and newest pods first.'); }
    if (e.type === 'spawn' && GUIDE[e.kind] && !G.knows(e.kind)) queueCard(e.kind);
    if (e.type === 'fuse') { SFX('no'); if (!G.S._fuseToast) { G.S._fuseToast = 1; toast('💣 A raider is lighting its fuse! Shoot it down in 2 seconds or it breaks a tower. Weapons can stop raiders.'); } }
    if (e.type === 'zap') SFX('zap');
    if (e.type === 'pulse') SFX('click');
    if (e.type === 'upgrade-tower') SFX('power');
    if (e.type === 'sell') SFX('coin');
    if (e.type === 'served' || e.type === 'won' || e.type === 'lost') saveEarned();
    if (e.type === 'node-down') toast('⚡ A machine lost power!');
    if (e.type === 'node-up') toast('The machine is back. (It comes back empty.)');
    if (e.type === 'push') toast(`A teammate set Model to ${e.version}…`);
    if (e.type === 'pullfail') { if (!G.S._pullToast) { G.S._pullToast = 1; toast(`New towers can't get model ${G.S.plan.ver}: it doesn't exist.`); } }
    if (e.type === 'oom') { if (!G.S._oomToast) { G.S._oomToast = 1; toast('A tower ran out of memory serving a heavy order.'); } }
    if (e.type === 'dropped') { if (!G.S._dropToast) { G.S._dropToast = 1; toast('A cold tower turned a visitor away!'); } }
    if (e.type === 'autoscale') toast(`Autoscaler: Towers I want → ${e.want}`);
    if (e.type === 'job-done') toast('Job complete: the catapult packs up.');
    if (e.type === 'cron') {}
    if (e.type === 'leak') floatText('−♥', null, '#ff6b6b');
    if (e.type === 'served' && !reduceMotion()) floatGold(e);
    if (e.type === 'hands-off') handsOff();
    if (e.type === 'no-gold') toast('Not enough gold.');
    if (e.type === 'power') toast(`${POWERS.find((p) => p.id === e.id).name}!`);
  }
  if (events.some((e) => e.type === 'served')) checkUnlocks();
  if (guideQueue.length) setTimeout(showGuide, 0);
  if (events.some((e) => ['build', 'ready', 'remove', 'machine', 'break', 'node-down', 'node-up', 'apply', 'autoscale', 'oom', 'pullfail', 'evict', 'daemon'].includes(e.type))) { renderPlan(); renderPalette(); }
}
function floatGold(e) {
  const p = lastVisitorPos[e.id]; if (!p) return;
  floatText(`+${e.reward}`, p);
}
const lastVisitorPos = {};
function floatText(txt, p, color) {
  const f = $('#float'); const s = document.createElement('span'); s.textContent = txt;
  if (!p) { const end = G.S.paths[0].points.at(-1); p = V.toScreen(end[0], 3, end[1]); }
  s.style.left = `${p.x}px`; s.style.top = `${p.y}px`; if (color) s.style.color = color;
  f.appendChild(s); setTimeout(() => s.remove(), 1000);
}

function toast(msg) {
  const box = $('#toast'); const d = document.createElement('div'); d.textContent = msg; box.appendChild(d);
  while (box.children.length > 3) box.firstChild.remove();
  setTimeout(() => d.remove(), 3200);
}

// ---------------------------------------------------------------- HUD and panels
function renderAll() { renderHud(); renderPlan(); renderPalette(); renderBanner(); renderLive(); }
function renderHud() {
  if (!G) return;
  const S = G.S;
  $('#hearts').textContent = S.hearts; $('#gold').textContent = S.gold; $('#stars').textContent = S.stars;
  $('#wave').textContent = `Wave ${S.wi + 1}/${G.ch.waves.length}`;
}
let liveKey = '';
function renderLive() {
  renderHud();
  const S = G.S;
  for (const r of S.reqs) { const p = G.posOf(r); lastVisitorPos[r.id] = V.toScreen(p.x, 1.6, p.z); }
  const tk = $('#ticker');
  const on = S.phase === 'wave';
  tk.classList.toggle('on', on);
  if (on) {
    const left = S.spawnList.length + S.reqs.length;
    const key = `${left}|${JSON.stringify(S.power)}|${JSON.stringify(S.fx)}`;
    if (key !== liveKey) {
      liveKey = key;
      tk.innerHTML = `<span class="msg">${esc(G.wave().title)} · ${left} visitors left</span>` + POWERS.map((p, i) => `<button data-power="${p.id}" ${S.power[p.id] > 0 && !(S.fx[p.id] > 0) ? '' : 'disabled'} title="${esc(p.desc)} (${'ZXC'[i]})">${['❄', '⚡', '✦'][i]} <span class="nm">${esc(p.name)}</span> ×${S.power[p.id]}</button>`).join('');
    }
  }
  if (S.vault.want || G.has('vault')) renderPlanStatus();
}

// every kind of tower in the game. Weapons and workloads unlock by the total gold you have earned; Beacons and Vaults come from the plan.
const ROSTER = [
  { k: 'copy', icon: '🏰', name: 'App tower', word: 'pod', what: 'Serves one visitor at a time. Its crystal colour is its model. Only app towers (and Vaults, catapults and bells) serve visitors.' },
  { k: 'job', icon: '🪨', name: 'Catapult', word: 'Job', cost: () => T.costJob, unlock: WORKLOAD_UNLOCK.job, what: 'Hits a whole group. Fires 6 volleys, then its job is done.' },
  { k: 'bell', icon: '🔔', name: 'Bell tower', word: 'CronJob', cost: () => T.costBell, unlock: WORKLOAD_UNLOCK.bell, what: `Fires a volley every ${T.cronEvery} s, again and again.` },
  { k: 'beacon', icon: '🔮', name: 'Beacon', word: 'DaemonSet', tool: 'daemon', what: 'Slows visitors near it. One goes on every machine, from the plan.' },
  { k: 'vault', icon: '🏦', name: 'Vault', word: 'StatefulSet', tool: 'vault', what: 'A strong tower that stores gold and keeps it when replaced. Set in the plan.' },
  ...Object.entries(GADGETS).map(([k, g]) => ({ k, icon: g.icon, name: g.name, weapon: true, cost: () => g.cost, unlock: g.unlock, what: g.what })),
];
let seenUnlock = new Set();
function checkUnlocks() {
  for (const r of ROSTER) if (r.unlock != null && !seenUnlock.has(r.k) && G.unlocked(r.k)) { seenUnlock.add(r.k); toast(`🔓 Unlocked: ${r.icon} ${r.name}!`); SFX('power'); renderPalette(); }
}
function saveEarned() { if (!G || BOOTH) return; const e = G.earned(); if (e > (SAVE.earned || 0)) { SAVE.earned = e; save(); } }
function renderPalette() {
  const p = $('#palette');
  if (!G || G.S.phase === 'done') { p.innerHTML = ''; return; }
  const S = G.S;
  const rows = [], weapons = [];
  const place = [];
  const earned = G.earned();
  for (const r of ROSTER) {
    if (r.tool && !G.has(r.tool)) continue;              // Beacons and Vaults appear in the chapters that teach them
    const open = r.unlock == null || G.unlocked(r.k);
    let sub, canPick = false;
    if (!open) sub = `🔒 at ${r.unlock} gold earned (${earned})`;
    else if (r.k === 'copy') { if (G.canHand()) { sub = `${T.costTower} gold · needs machine room`; canPick = true; } else if (S.plan.on) { sub = 'The robot builds these from the plan. Tap the map to mark a spot.'; canPick = true; } else sub = 'Not used in this wave'; }
    else if (r.cost) { sub = `${r.cost()} gold`; canPick = true; }
    else sub = r.k === 'beacon' ? 'Turn it on in the plan' : 'Set how many in the plan';
    if (canPick) place.push(r.k);
    const key = canPick && place.length <= 10 ? ` (key ${place.length % 10})` : '';
    const name = r.word ? `${r.name} (${r.word})` : r.name;
    const btn = `<button ${canPick ? `data-place="${r.k}"` : 'disabled'} class="${placeKind === r.k && canPick ? 'sel' : ''} ${open ? '' : 'locked'}" title="${esc(r.what)}${key}">${r.icon}<span>${esc(name)}<small>${esc(sub)}</small></span></button>`;
    (r.weapon ? weapons : rows).push(btn);
  }
  if (!place.includes(placeKind)) placeKind = place[0] || 'copy';
  V.setPlacing(place.length > 0);
  const used = S.towers.filter((t) => t.machine && !S.machines.find((m) => m.id === t.machine)?.down && t.state !== 'gone').length;
  const machineBtn = G.canMachine() ? `<button id="bBuyMachine" class="gold" title="Each machine has room for 4 app towers">🖥️<span>Buy a machine · ${G.machineCost()} gold<small>Room for 4 more app towers</small></span></button>` : '';
  p.innerHTML = `<h3>Your app</h3>${rows.join('')}<div class="room">🖥️ ${S.machines.length} machine${S.machines.length > 1 ? 's' : ''} · room used ${used}/${used + G.roomLeft()}</div>${machineBtn}
    <h3>Weapons</h3><p class="note">Weapons wear visitors down. Only your app serves them, so you still need app towers. Weapons need no machine room. Tap one to upgrade or sell it.</p><div class="weapons">${weapons.join('')}</div>`;
  paletteKeys = place;
}
let paletteKeys = [];

// ---------------------------------------------------------------- Field Guide
// Every idea gets a card before any question asks about it: visitors when they first walk in, tools when a wave teaches them.
const guideQueue = [];
function learnCard(id) { G.learn(id); if (!SAVE.guide.includes(id)) { SAVE.guide.push(id); save(); } }
function queueCard(id) { if (!guideQueue.includes(id) && !G.knows(id)) guideQueue.push(id); }
function teachWave() { for (const c of G.teachNow()) queueCard(c); showGuide(); }
function showGuide() {
  if (!G || modal || !guideQueue.length) return;
  const id = guideQueue.shift();
  if (G.knows(id)) { showGuide(); return; }
  learnCard(id);
  guideCard(id, () => { renderAll(); showGuide(); });
}
function guideCard(id, onClose, kicker) {
  const g = GUIDE[id], arrival = g.kind === 'arrival';
  SFX('click');
  openModal(`<div class="guide-kicker">${esc(kicker || (arrival ? '🚪 New arrival · added to your Field Guide' : '📖 New in your Field Guide'))}</div><div class="guide-icon">${g.icon}</div>
    <h1 id="cardTitle" style="text-align:center">${esc(g.title)}</h1>
    <p style="text-align:center">${arrival ? 'It stands for' : 'Kubernetes word'}: <span class="word">${esc(g.word)}</span></p>
    ${g.text.map((t) => `<p>${esc(t)}</p>`).join('')}
    <div class="btns"><button class="key" data-close data-autofocus>Got it</button></div>`, 'guide', onClose);
}
function guideNote(qd) {
  const g = qd.c && GUIDE[qd.c]; if (!g) return '';
  return `<div class="guide-note">📖 From your Field Guide: <b>${esc(g.title)}</b>. ${esc(g.text.join(' '))}</div>`;
}
function guideBook() {
  if (!G) return;
  const seen = Object.keys(GUIDE).filter((k) => G.knows(k));
  const sect = (title, list) => list.length ? `<h3>${title}</h3>${list.map((k) => `<p><b>${GUIDE[k].icon} ${esc(GUIDE[k].title)}</b> <span class="word">${esc(GUIDE[k].word)}</span><br>${esc(GUIDE[k].text.join(' '))}</p>`).join('')}` : '';
  openModal(`<h1 id="cardTitle">📖 Field Guide</h1><p>${seen.length} of ${Object.keys(GUIDE).length} cards. New cards appear as you play.</p>
    <div class="guide-list">${seen.length ? sect('Your tools', seen.filter((k) => GUIDE[k].kind !== 'arrival')) + sect('Who comes through the gate', seen.filter((k) => GUIDE[k].kind === 'arrival')) : '<p>Nothing yet: start a wave.</p>'}</div>
    <div class="btns"><button class="key" data-close data-autofocus>Close</button></div>`, 'book');
}

// tap a weapon to upgrade or sell it
function towerCard(id) {
  const t = G.towerById(id); if (!t) return;
  const g = GADGETS[t.kind], up = G.towerUpgradeCost(id), sell = G.sellValue(id);
  openModal(`<h1 id="cardTitle">${g.icon} ${esc(g.name)} · level ${t.lv}</h1><p>${esc(g.what)}</p>
    <p>${up != null ? `Upgrade to level ${t.lv + 1}: more damage${t.lv === 1 ? ' and range' : ', range and speed'}.` : 'Fully upgraded.'}</p>
    <div class="btns">${up != null ? `<button class="gold" data-tup="${id}" ${G.S.gold < up ? 'disabled' : ''} data-autofocus>⬆ Upgrade · ${up} gold</button>` : ''}<button data-tsell="${id}">Sell · +${sell} gold</button><button class="key" data-close>Close</button></div>`, 'tower');
}

// quick questions pop up during a wave: answer for gold (and a power-up every second right answer)
let quickNext = 14, quickShown = null;
function quickTick(dt) {
  const S = G.S, bub = $('#quickQ');
  if (S.phase !== 'wave') { if (quickShown) { quickShown = null; bub.classList.remove('on'); } return; }
  if (quickShown) { quickShown.left -= dt; if (quickShown.left <= 0) { quickShown = null; bub.classList.remove('on'); quickNext = 12; } return; }
  quickNext -= dt;
  if (quickNext <= 0 && G.quickQuestion()) {
    quickShown = { left: 10 };
    bub.innerHTML = `❓ <span>Quick question! <b>+${G.quickReward()} gold</b></span><small>tap or press Q</small>`;
    bub.classList.add('on'); SFX('click');
  }
}
function askQuick() {
  const q = G.quickQuestion(); if (!q || !quickShown) return;
  quickShown = null; $("#quickQ").classList.remove("on"); quickNext = 15;
  quizCard(q, () => renderAll(), 'quick');
}

// on phones the plan folds away during a wave; tap its title to open or fold it
let planFold = null;
const narrow = () => matchMedia('(max-width: 900px)').matches;
const planMin = () => (planFold != null ? planFold : narrow() && G && G.S.phase === 'wave');
// the plan board: only the rows this wave has taught so far
function renderPlan() {
  const el = $('#plan');
  if (!G || !G.S.plan.on) { el.classList.remove('on'); el.innerHTML = ''; return; }
  el.classList.add('on');
  const S = G.S, H = G.wave().hint || {};
  const rows = [];
  const dial = (field, lab, small, val, hint) => `<div class="dial ${hint ? 'hint' : ''}" data-field="${field}"><div class="lab">${lab} <small>${small}</small></div><div class="ctl"><button data-nudge="${field}" data-d="-1" aria-label="Less ${lab}">−</button><span class="val">${val}</span><button data-nudge="${field}" data-d="1" aria-label="More ${lab}">+</button></div></div>`;
  const toggle = (field, lab, small, on, hint) => `<div class="dial ${hint ? 'hint' : ''}" data-field="${field}"><div class="lab">${lab} <small>${small}</small></div><div class="ctl"><button data-toggle="${field}" style="flex:1" aria-pressed="${on}">${on ? 'On ✓' : 'Off'}</button></div></div>`;
  const learned = (id) => chIndex > 0 || S.wi > G.ch.waves.findIndex((w) => w.id === id);
  if (!S.auto.on || !G.has('auto')) rows.push(dial('want', 'Towers I want', learned('plan') ? '(replicas)' : '', S.draft.want, H.want && S.draft.want < H.want));
  if (G.has('version')) rows.push(dial('ver', 'Model', '(image version)', S.draft.ver, H.version && S.draft.ver !== H.version));
  if (G.has('memory')) rows.push(dial('mem', 'Memory per tower', '(memory limit)', S.draft.mem, H.mem && S.draft.mem < H.mem));
  if (G.has('ready')) rows.push(toggle('ready', 'Wait until ready', '(readiness probe)', S.draft.ready, H.ready && !S.draft.ready));
  if (G.has('vault')) rows.push(dial('vault', 'Vaults I want', '(StatefulSet replicas)', S.vault.draft, H.vault && S.vault.draft < H.vault));
  if (G.has('auto')) {
    rows.push(toggle('autoOn', 'Autoscaler', '(HorizontalPodAutoscaler)', S.auto.draftOn, H.auto && !S.auto.draftOn));
    if (S.auto.draftOn) { rows.push(dial('autoMin', 'Fewest towers', '(minReplicas)', S.auto.draftMin)); rows.push(dial('autoMax', 'Most towers', '(maxReplicas)', S.auto.draftMax)); }
  }
  const daemon = G.has('daemon') ? `<div class="dial ${H.daemon && !S.daemon.on ? 'hint' : ''}"><div class="lab">Beacon on every machine <small>(DaemonSet)</small></div><div class="ctl"><button data-daemon style="flex:1" aria-pressed="${S.daemon.on}">${S.daemon.on ? 'On ✓' : 'Off'}</button></div></div>` : '';
  const vaultBtn = G.has('vault') ? `<button id="collect" class="gold">Collect vault gold</button>` : '';
  el.classList.toggle('min', planMin());
  el.innerHTML = `<h2 id="planHead" role="button" tabindex="0" aria-expanded="${!planMin()}">The plan <small style="font-size:13px;font-weight:400">${learned('plan') ? '(Deployment)' : ''}</small></h2><p class="sub">Change the plan, press Apply, and the robot makes it true.</p>${rows.join('')}<button id="apply" class="key ${G.dirty() ? 'dirty' : ''}" ${G.dirty() ? '' : ''}>Apply (A)</button>${daemon}${vaultBtn}<div id="status"></div>`;
  renderPlanStatus();
}
function renderPlanStatus() {
  const st = $('#status'); if (!st || !G) return;
  const S = G.S, cs = G.copies();
  const n = (s) => cs.filter((t) => t.state === s).length;
  const bits = [`<span>Running <b>${n('up')}</b>/${S.plan.want}</span>`];
  if (n('building')) bits.push(`<span>Building ${n('building')}</span>`);
  if (n('warming')) bits.push(`<span>Warming ${n('warming')}</span>`);
  if (S.pending) bits.push(`<span style="color:#ffb38a">Waiting for room ${S.pending}${chIndex > 0 || S.wi > 0 ? ' (Pending)' : ''}</span>`);
  if (n('pullfail')) bits.push(`<span style="color:#ff9b9b">Can't get model ${n('pullfail')}</span>`);
  if (n('oom')) bits.push(`<span style="color:#ff9b9b">Out of memory ${n('oom')}</span>`);
  if (n('lost')) bits.push(`<span style="color:#ffb38a">On a down machine ${n('lost')}</span>`);
  if (S.vault.want) bits.push(`<span>Vaults ${G.vaults().filter((t) => t.state === 'up').length}/${S.vault.want} · stored ${Object.values(S.vaultStore).reduce((a, b) => a + b, 0)}g</span>`);
  const html = bits.join('');
  if (st.innerHTML !== html) st.innerHTML = html;
  const ap = $('#apply'); if (ap) ap.classList.toggle('dirty', G.dirty());
}

function renderBanner() {
  const b = $('#banner');
  if (!G || G.S.phase !== 'build' || modal) { b.innerHTML = ''; return; }
  const w = G.wave(), S = G.S;
  const counts = {};
  for (const gr of w.groups) counts[gr.type] = (counts[gr.type] || 0) + gr.count;
  const preview = Object.entries(counts).map(([k, n]) => `<span class="chip"><span class="dot" style="background:${KIND_INFO[k][1]}"></span>${n} ${esc(KIND_INFO[k][0])}</span>`).join('');
  const extras = [];
  if (w.breaks) extras.push(`<span class="chip">💥 ${w.breaks.length} towers will break</span>`);
  if (w.nodeDown) extras.push('<span class="chip">⚡ a machine will go down</span>');
  if (w.push) extras.push('<span class="chip">🧑‍💻 a teammate will change the model</span>');
  const q = G.question();
  const gateMsg = w.gate === 'tower' && !G.copies().length ? '<b>Build a tower first.</b>' : '';
  b.innerHTML = `<h2>${w.boss ? '👑 ' : ''}Wave ${S.wi + 1}: ${esc(w.title)}</h2><p class="learn">You'll learn: ${esc(w.learn)}</p><ol>${w.card.map((c) => `<li>${esc(c)}</li>`).join('')}</ol>
    <div class="preview"><b>Coming:</b> ${preview} ${extras.join(' ')}</div>
    <div class="row">${q ? `<button id="bQuiz" class="gold" title="Q">★ Answer a question: earn a star and a power-up</button>` : ''}<button id="bStart" class="go" ${gateMsg ? 'disabled' : ''} title="Space">Start wave ▶</button> ${gateMsg}</div>`;
}

// ---------------------------------------------------------------- cards
function openModal(html, kind, onClose) {
  modal = { kind, onClose };
  $('#card').innerHTML = html;
  $('#overlay').classList.add('on');
  renderBanner();
  const f = $('#card').querySelector('[data-autofocus]') || $('#card').querySelector('button:not([disabled])');
  if (f) setTimeout(() => f.focus(), 30);
}
function closeModal() {
  const m = modal; modal = null;
  $('#overlay').classList.remove('on');
  renderAll();
  if (titling) $('#tPlay').focus({ preventScroll: true }); else canvas.focus({ preventScroll: true });
  if (m && m.onClose) m.onClose();
}
// a "why" card: stays at least 5 seconds with the game paused
function whyCard(title, body, btn = 'Got it', after) {
  openModal(`<h1 id="cardTitle">${title}</h1>${body}<div class="bar"><i id="whyBar"></i></div><div class="btns"><button id="whyOk" class="key" disabled>${btn}</button></div>`, 'why', after);
  const t0 = performance.now(); const bar = $('#whyBar'), ok = $('#whyOk'); window.RC_WHY = { opened: t0, unlocked: 0 };
  const tick = () => { if (!modal || modal.kind !== 'why') return; const k = Math.min(1, (performance.now() - t0) / 5000); bar.style.width = `${k * 100}%`; if (k >= 1) { ok.disabled = false; ok.focus(); window.RC_WHY.unlocked = performance.now(); } else requestAnimationFrame(tick); };
  tick();
}

function titleScreen() {
  const mastered = new Set(SAVE.mastered);
  const list = CHAPTERS.map((c, i) => {
    const open = BOOTH || i === 0 || mastered.has(CHAPTERS[i - 1].id) || mastered.has(c.id);
    return `<button data-chapter="${i}" class="${mastered.has(c.id) ? 'done' : ''}" ${open ? '' : 'disabled'}><b>${c.n}. ${esc(c.name)}</b>${esc(c.topic)}${mastered.has(c.id) ? ' ✓' : open ? '' : ' 🔒'}</button>`;
  }).join('');
  const resume = titling ? `<div class="btns" style="margin-top:0"><button class="key" id="bResume">◀ Back to the title</button><span style="font-size:14px">or pick a chapter below.</span></div>` : playing ? `<div class="btns" style="margin-top:0"><button class="key" id="bResume" data-autofocus>▶ Back to Chapter ${chIndex + 1}</button><span style="font-size:14px">or pick a chapter below to start it from the beginning.</span></div>` : '';
  openModal(`${window.RC_LOGO || ''}<h1 id="cardTitle">Reconcile: Tower Defense</h1>${resume}
    <p><b>A tower defense game about how Kubernetes and OpenShift keep apps running.</b> No tech knowledge needed: every idea is explained in plain words first, one at a time.</p>
    <h2>What you'll learn</h2>
    <ul><li>Your app runs as <b>copies</b> (pods) on <b>machines</b> (nodes).</li><li>You write a <b>plan</b> (desired state) and <b>robots</b> (controllers) make it true. You don't fix things by hand.</li><li>Updates, rollbacks, memory, health checks, jobs, beacons on every machine, vaults that remember, and autoscaling.</li></ul>
    <h2>How to play</h2>
    <ul><li>Visitors walk the road to your shop. Towers serve them before they get there. Each one who reaches the shop unhappy costs a heart.</li><li>Between waves, read the card, build, change the plan, then press <b>Start wave</b>.</li><li>Answer questions to earn <b>stars</b> (spend them on upgrades that last all game) and <b>power-ups</b>.</li><li>At the end of each chapter there's a short knowledge check. Pass it to open the next chapter.</li></ul>
    <p style="font-size:14px">Mouse or touch: tap the ground next to the road to build; mouse wheel or pinch zooms, right-drag or two fingers move the view. Keyboard: arrows + Enter on the map, Space to start, A to apply, 1–3 to choose what to build, Q question, U upgrades, Z/X/C power-ups, F speed, P pause, S sound, L day/night, M motion. Gamepad: d-pad + A, Start, bumpers change the plan, X applies.</p>
    <h2>Chapters</h2><div class="chapters">${list}</div>
    <div class="btns"><label style="display:flex;align-items:center;gap:6px;font-weight:700"><input type="checkbox" id="easy" ${SAVE.easy ? 'checked' : ''}> Easy mode: the whole game runs slower, so you have more time to think. The rules stay the same.</label>${BOOTH ? '<p style="font-size:14px"><b>Booth mode:</b> pick any chapter. Each one takes about 5 minutes.</p>' : ''}</div>`, 'title');
}

function chapterIntro() {
  const ch = G.ch;
  openModal(`<h1 id="cardTitle">Chapter ${ch.n}: ${esc(ch.name)}</h1><p><b>${esc(ch.topic)}</b></p><h2>What you'll learn</h2><ul>${ch.learn.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>
    <p>${ch.waves.length} waves. The last one is a boss wave that tests everything in this chapter. Then a short knowledge check opens Chapter ${ch.n + 1 <= 10 ? ch.n + 1 : '—'}.</p>
    <div class="btns"><button class="key" data-close data-autofocus>Let's go</button></div>`, 'intro', teachWave);
}

function waveWon() {
  if (!G || G.S.phase !== 'won' || G.S._card === 'won' + G.S.wi) return;
  if (modal) { setTimeout(waveWon, 400); return; }
  const S = G.S, w = G.wave(), r = S.results[S.wi];
  S._card = 'won' + S.wi;
  const [plain, real, expl] = w.word;
  const last = S.wi >= G.ch.waves.length - 1;
  openModal(`<h1 id="cardTitle">Wave ${S.wi + 1} cleared! ${'★'.repeat(r.stars)}${'☆'.repeat(3 - r.stars)}</h1>
    <p>You just used: <b>${esc(plain)}</b>. Kubernetes calls it <span class="word">${esc(real)}</span>.</p><p>${esc(expl)}</p>
    ${r.leaks ? `<p>${r.leaks} visitor${r.leaks > 1 ? 's' : ''} left unhappy.</p>` : '<p>Every visitor was served. Perfect!</p>'}
    <div class="btns"><button class="key" id="bNext" data-autofocus>${last ? 'Knowledge check →' : 'Next wave →'}</button></div>`, 'won');
}
function waveLost() {
  if (!G || G.S.phase !== 'lost' || G.S._card === 'lost' + G.S.losses) return;
  if (modal) { setTimeout(waveLost, 400); return; }
  const w = G.wave();
  G.S._card = 'lost' + G.S.losses; // not the wave clock: a retry can lose again at the very same second
  whyCard(`Wave ${G.S.wi + 1} lost`, `<p>Too many visitors left unhappy.</p><div class="why"><b>Why:</b> ${esc(w.why)}</div><p>The wave starts again from where it began, so you can try it with what you just learned.</p>`, 'Try again', () => { G.next(); renderAll(); });
}
function handsOff() {
  if (shownHandsOff) { toast('Hands off! Change the plan instead.'); return; }
  shownHandsOff = true;
  whyCard('Hands off the towers!', `<p>The robot looks after the towers now. Building or fixing one by hand would just fight the robot.</p><div class="why"><b>Do this instead:</b> change the plan (Towers I want, Model…) and press <b>Apply</b>. The robot makes reality match. In Kubernetes you change the Deployment, not the pods.</div>`);
  G.S.misses.push({ kind: 'hands', q: 'Fixing a tower by hand while the robot runs the plan', right: 'Change the plan and Apply', why: 'Controllers own the pods. You change the desired state; they do the work.' });
}

function quizCard(qd, onDone, mode = 'wave') {
  const order = qd.opts.map((o, i) => i);
  openModal(`<h1 id="cardTitle">${mode === 'check' ? 'Knowledge check' : mode === 'quick' ? `Quick question · +${G.quickReward()} gold` : `Big question · ★ + ${G.bigReward()} gold + power-up`}</h1>${mode === 'check' ? `<p style="font-size:14px">${qd.progress}</p>` : ''}<p style="font-size:20px"><b>${esc(qd.q)}</b></p>
    <div class="opts">${order.map((i) => `<button data-ans="${i}">${'ABC'[i]}. ${esc(qd.opts[i])}</button>`).join('')}</div>`, 'quiz');
  modal.quiz = { qd, onDone, mode };
}
function answerQuiz(i) {
  const { qd, onDone, mode } = modal.quiz;
  const right = i === qd.a;
  SFX(right ? 'right' : 'wrong');
  $('#card').querySelectorAll('[data-ans]').forEach((b) => { b.disabled = true; const k = +b.dataset.ans; if (k === qd.a) b.classList.add('right'); else if (k === i) b.classList.add('wrong'); });
  if (mode === 'quick') {
    const res = G.answerQuick(qd.id, i);
    renderHud();
    if (res.right) {
      const p = res.power ? POWERS.find((x) => x.id === res.power) : null;
      setTimeout(() => openModal(`<h1 id="cardTitle">Right! +${res.gold} gold</h1><p>${esc(qd.why)}</p>${p ? `<p>Bonus power-up: <b>${esc(p.name)}</b></p>` : '<p>Get the next one right for a bonus power-up.</p>'}<div class="btns"><button class="key" data-close data-autofocus>Back to the wave</button></div>`, 'right', onDone), 500);
    } else {
      setTimeout(() => whyCard('Not quite', `<p><b>${esc(qd.q)}</b></p><p>The right answer: <b>${esc(qd.opts[qd.a])}</b></p><div class="why"><b>Why:</b> ${esc(qd.why)}</div>${guideNote(qd)}<p>This question will come back soon.</p>`, 'Got it', onDone), 500);
    }
  } else if (mode === 'wave') {
    const res = G.answer(qd.id, i);
    renderHud();
    if (res.right) {
      wrongStreak = 0;
      const p = POWERS[(G.S.powerTurn - 1) % POWERS.length];
      setTimeout(() => openModal(`<h1 id="cardTitle">Right! ★</h1><p>${esc(qd.why)}</p><p>You earned <b>1 star</b>, <b>${G.bigReward()} gold</b> and a power-up: <b>${esc(p.name)}</b> (${esc(p.desc)})</p><div class="btns"><button class="key" data-close data-autofocus>Nice</button><button class="gold" id="bUps2">Spend stars</button></div>`, 'right', onDone), 600);
    } else {
      setTimeout(() => whyCard('Not quite', `<p><b>${esc(qd.q)}</b></p><p>The right answer: <b>${esc(qd.opts[qd.a])}</b></p><div class="why"><b>Why:</b> ${esc(qd.why)}</div>${guideNote(qd)}<p>This question will come back later in the chapter.</p>`, 'Got it', onDone), 600);
    }
  } else {
    setTimeout(() => onDone(right), 500);
  }
}

// the knowledge check at the end of a chapter: every question must be answered right; misses are explained and asked again
function knowledgeCheck() {
  const list = G.checkList();
  const queue = list.slice();
  let rightCount = 0;
  const firstTry = new Set(list.map((q) => q.id));
  const next = () => {
    if (!queue.length) { chapterEnd(firstTry); return; }
    const qd = queue.shift();
    if (qd.c && !G.knows(qd.c)) { learnCard(qd.c); guideCard(qd.c, () => { queue.unshift(qd); next(); }, 'Quick recap before the question'); return; }
    quizCard({ ...qd, progress: `${rightCount} of ${list.length} right · get them all right to open the next chapter` }, (right) => {
      if (right) { rightCount++; openModal(`<h1 id="cardTitle">Right!</h1><p>${esc(qd.why)}</p><div class="btns"><button class="key" data-close data-autofocus>Next</button></div>`, 'right', next); }
      else {
        firstTry.delete(qd.id);
        G.S.misses.push({ kind: 'check', id: qd.id, q: qd.q, right: qd.opts[qd.a], why: qd.why });
        queue.push(qd);
        whyCard('Not yet', `<p><b>${esc(qd.q)}</b></p><p>The right answer: <b>${esc(qd.opts[qd.a])}</b></p><div class="why"><b>Why:</b> ${esc(qd.why)}</div>${guideNote(qd)}<p>You'll get this question again at the end of the check.</p>`, 'OK', next);
      }
    }, 'check');
  };
  openModal(`<h1 id="cardTitle">Knowledge check</h1><p>Before Chapter ${G.ch.n + 1 <= 10 ? G.ch.n + 1 : 'the end'}, let's make sure the ideas stuck. ${list.length} questions. Miss one, and you'll see why and get it again.</p><div class="btns"><button class="key" id="bCheck" data-autofocus>Start</button></div>`, 'checkIntro');
  modal.start = next;
}

function chapterEnd(firstTry) {
  const ch = G.ch, S = G.S;
  if (!SAVE.mastered.includes(ch.id)) SAVE.mastered.push(ch.id);
  const total = S.results.reduce((a, r) => a + (r ? r.stars : 0), 0);
  SAVE.best[ch.id] = Math.max(SAVE.best[ch.id] || 0, total);
  SAVE.stars = S.stars; SAVE.ups = S.ups; SAVE.power = S.power; if (!BOOTH) SAVE.earned = Math.max(SAVE.earned || 0, G.earned());
  save();
  const misses = S.misses.filter((m, i, a) => a.findIndex((x) => (x.id || x.wave || x.q) === (m.id || m.wave || m.q)) === i);
  const nextCh = CHAPTERS[chIndex + 1];
  openModal(`<h1 id="cardTitle">Chapter ${ch.n} mastered! ${'★'.repeat(Math.round(total / ch.waves.length))}</h1>
    <h2>You can now…</h2><ul>${ch.learn.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>
    ${misses.length ? `<h2>What you missed, and the right answer</h2><ul>${misses.map((m) => m.kind === 'wave' ? `<li><b>Wave "${esc(m.title)}"</b>: ${esc(m.why)}</li>` : `<li><b>${esc(m.q)}</b> → ${esc(m.right)}. ${esc(m.why)}</li>`).join('')}</ul>` : '<p>No misses this chapter. 🎉</p>'}
    <h2>Go deeper</h2><ul>${(DEEPER[ch.id] || []).map(([t, u]) => `<li><a href="${u}" target="_blank" rel="noopener">${esc(t)}</a></li>`).join('')}</ul>
    <p>Stars to spend: <span class="stars">★ ${S.stars}</span></p>
    <div class="btns">${nextCh ? `<button class="key" id="bNextCh" data-autofocus>Next: Chapter ${nextCh.n}, ${esc(nextCh.name)} (${esc(nextCh.topic)}) →</button>` : '<p><b>You finished every chapter. You know how Kubernetes keeps apps running!</b></p>'}<button class="gold" id="bUps2">★ Upgrades</button><button id="bMenu2">Chapters</button><button id="bReplay">Play again</button></div>`, 'end');
}

function upgradesCard(back) {
  const S = G.S;
  openModal(`<h1 id="cardTitle">Upgrades <span class="stars">★ ${S.stars}</span></h1><p>Stars come from right answers. Upgrades last for the whole game. (Upgrades are a game reward, not a Kubernetes feature.)</p>
    <div class="ups">${UPGRADES.map((u) => { const lv = S.ups[u.id] || 0; const cost = G.upgradeCost(u.id); return `<div class="u"><div><b>${esc(u.name)}</b><br><small>${esc(u.desc)}</small></div><span class="lv">${'●'.repeat(lv)}${'○'.repeat(u.max - lv)}</span><button class="gold" data-up="${u.id}" ${lv >= u.max || S.stars < cost ? 'disabled' : ''}>${lv >= u.max ? 'Max' : `★ ${cost}`}</button></div>`; }).join('')}</div>
    <h2>Power-ups</h2><p>Each right answer also gives a one-shot power-up to use during a wave: ${POWERS.map((p) => `<b>${esc(p.name)}</b> ×${S.power[p.id]} (${esc(p.desc)})`).join(', ')}.</p>
    <div class="btns"><button class="key" data-close data-autofocus>Done</button></div>`, 'ups', back);
}

// ---------------------------------------------------------------- input
document.addEventListener('click', (e) => {
  const t = e.target.closest('button,[data-chapter],input');
  if (e.target.closest('#planHead')) { planFold = !planMin(); renderPlan(); return; }
  if (!t) return;
  if (t.id === 'easy') { SAVE.easy = t.checked; save(); return; }
  if (t.dataset.chapter != null) { startChapter(+t.dataset.chapter); return; }
  if (t.dataset.close != null) { closeModal(); return; }
  if (t.dataset.ans != null && modal && modal.quiz) { answerQuiz(+t.dataset.ans); return; }
  if (t.dataset.up) { G.buyUpgrade(t.dataset.up); SAVE.stars = G.S.stars; SAVE.ups = G.S.ups; save(); const back = modal.onClose; modal = null; upgradesCard(back); renderHud(); return; }
  if (t.dataset.tup) { G.upgradeTower(+t.dataset.tup); const id = +t.dataset.tup; modal = null; towerCard(id); renderHud(); return; }
  if (t.dataset.tsell) { G.sellTower(+t.dataset.tsell); closeModal(); renderAll(); return; }
  if (t.id === 'quickQ' || t.closest('#quickQ')) { askQuick(); return; }
  if (t.dataset.place) { placeKind = t.dataset.place; renderPalette(); return; }
  if (t.dataset.power) { G.usePower(t.dataset.power); liveKey = ''; return; }
  if (t.dataset.nudge) { G.nudge(t.dataset.nudge, +t.dataset.d); renderPlan(); return; }
  if (t.dataset.toggle) { G.nudge(t.dataset.toggle, 0); renderPlan(); return; }
  if (t.dataset.daemon != null) { G.setDaemon(!G.S.daemon.on); renderPlan(); return; }
  switch (t.id) {
    case 'whyOk': closeModal(); break;
    case 'apply': doApply(); break;
    case 'collect': { const n = G.collectVaults(); toast(n ? `Collected ${n} gold from the vaults.` : 'The vaults are empty.'); renderHud(); renderPlan(); break; }
    case 'bStart': doStart(); break;
    case 'bBuyMachine': { const r = G.buyMachine(); if (r.ok) { SFX('build'); toast('New machine! Room for 4 more towers.'); } renderAll(); break; }
    case 'bZoomIn': V.zoomBy(1.15); break;
    case 'bZoomOut': V.zoomBy(1 / 1.15); break;
    case 'bQuiz': askQuestion(); break;
    case 'bNext': planFold = null; closeModal(); if (G.S.wi >= G.ch.waves.length - 1) knowledgeCheck(); else { G.next(); renderAll(); teachWave(); } break;
    case 'bCheck': modal.start(); break;
    case 'bNextCh': startChapter(chIndex + 1); break;
    case 'bReplay': startChapter(chIndex); break;
    case 'bMenu': case 'bMenu2': titleScreen(); break;
    case 'bUps': case 'bUps2': if (G) upgradesCard(modal && modal.kind === 'end' ? () => chapterEnd() : undefined); break;
    case 'bSpeed': speed = speed === 1 ? 2 : 1; t.textContent = `×${speed}`; break;
    case 'bPause': paused = !paused; t.textContent = paused ? '▶' : 'II'; t.setAttribute('aria-label', paused ? 'Resume' : 'Pause'); break;
    case 'bTheme': toggleTheme(); break;
    case 'bMotion': toggleMotion(); break;
    case 'bSound': toggleSound(); break;
    case 'bGuide': guideBook(); break;
    case 'bResume': closeModal(); break;
    case 'tPlay': titlePlay(); break;
    case 'tChapters': titleScreen(); break;
    case 'tGuide': guideBook(); break;
    default:
  }
});
function doApply() {
  if (!G.S.plan.on) return;
  const r = G.apply();
  if (r.ok) toast(r.rollout ? 'Applied: the robot swaps the towers over, a few at a time.' : `Applied: the robot aims for ${G.S.plan.want} towers.`);
  renderPlan();
}
function doStart() {
  if (!G || G.S.phase !== 'build' || modal) return;
  if (G.dirty()) toast('You changed the plan but did not press Apply.');
  const r = G.start();
  planFold = null;
  if (!r.ok && r.reason === 'need-tower') { toast('Build a tower first: tap the ground next to the road.'); return; }
  renderAll();
}
function askQuestion() {
  if (G && G.S.phase === 'wave') { askQuick(); return; }
  const q = G.question(); if (!q) return;
  quizCard(q, () => { renderAll(); });
}
function toggleTheme() {
  SAVE.theme = SAVE.theme === 'dark' ? 'light' : 'dark'; save();
  document.documentElement.dataset.theme = SAVE.theme; V.setNight(SAVE.theme === 'dark');
  $('#bTheme').textContent = SAVE.theme === 'dark' ? 'Day' : 'Night';
  if (G) { const th = V.theme(); const dark = th.dark || SAVE.theme === 'dark'; document.body.style.background = `linear-gradient(180deg, ${dark ? '#0d1530' : th.sky[0]}, ${dark ? '#24305a' : th.sky[1]})`; }
}
function toggleMotion() {
  SAVE.motion = !SAVE.motion; save();
  V.setMotion(!reduceMotion()); V.setTilt(!reduceMotion()); document.documentElement.dataset.motion = SAVE.motion ? 'on' : 'off';
  $('#bMotion').textContent = SAVE.motion ? 'Motion on' : 'Motion off';
}

// tapping the map
// what a tap on the map does: a spot (a tower or a marked pad) or empty ground
function useTarget(tg) {
  if (!tg || !G || modal) return;
  if (tg.kind === 'spot') {
    const r = G.tapSpot(tg.id);
    if (r.reason === 'gadget') { towerCard(r.tower); return; }
    if (r.unmark) toast('Mark removed.');
    else if (r.ok) SFX('build');
    renderAll(); return;
  }
  if (tg.kind === 'ground') {
    const kind = placeKind;
    const r = G.placeAt(tg.x, tg.z, kind);
    if (r.ok) { SFX('build'); if (r.mark) toast('Spot marked: the robot builds here next time it needs one.'); }
    else if (r.reason === 'blocked') { SFX('no'); const d = G.roadDist(tg.x, tg.z); toast(d < 1.7 ? "That's the road: visitors walk there. Build next to it." : d > 9 ? 'Too far from the road for a tower to reach. Build closer.' : 'Too close to another tower (or the gate or shop).'); }
    else if (r.reason === 'gold') { SFX('no'); }
    else if (r.reason === 'room') { SFX('no'); toast(G.canMachine() ? 'Your machines are full: each has room for 4 app towers (pods need room on a node). Buy a machine, or build weapons: they need no room.' : 'Your machines are full: each has room for 4 app towers (pods need room on a node). Weapons need no room, so build those.'); }
    else if (r.reason === 'locked' && kind !== 'copy') toast('Not unlocked yet: earn more gold.');
    else if (r.reason === 'locked') toast(G.S.plan.on ? 'The robot builds towers now. Change the plan instead.' : 'Pick something to build first.');
    else if (r.reason === 'marks') toast('You have 6 marked spots waiting already.');
    renderAll();
  }
}
let drag = null; const touches = new Map(); let pinch = 0;
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointerdown', (e) => {
  touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (e.button === 1 || e.button === 2) drag = { x: e.clientX, y: e.clientY };
  if (touches.size === 2) { const [a, b] = [...touches.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); drag = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, two: true }; }
});
canvas.addEventListener('pointermove', (e) => {
  if (!G) return;
  if (touches.has(e.pointerId)) touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (drag && drag.two && touches.size === 2) {
    const [a, b] = [...touches.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); const c = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    if (pinch) V.zoomBy(d / pinch); pinch = d; V.panBy(c.x - drag.x, c.y - drag.y); drag.x = c.x; drag.y = c.y; drag.moved = true; return;
  }
  if (drag && !drag.two) { V.panBy(e.clientX - drag.x, e.clientY - drag.y); drag.x = e.clientX; drag.y = e.clientY; return; }
  hover = V.pick(e.clientX, e.clientY); V.showCursor(hover, G, rangeForPlace()); canvas.style.cursor = hover ? 'pointer' : 'default';
});
const endPointer = (e) => { touches.delete(e.pointerId); if (touches.size < 2) pinch = 0; if (!touches.size || (drag && !drag.two)) setTimeout(() => { drag = null; }, 0); };
canvas.addEventListener('pointerup', endPointer); canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('pointerleave', () => { hover = null; if (G) V.showCursor(null, G); });
canvas.addEventListener('click', (e) => { if (drag && (drag.two || drag.moved)) return; if (e.button !== 0) return; const tg = V.pick(e.clientX, e.clientY); if (tg) useTarget(tg); });
canvas.addEventListener('wheel', (e) => { e.preventDefault(); V.zoomBy(e.deltaY < 0 ? 1.1 : 1 / 1.1); }, { passive: false });
function rangeForPlace() { return placeKind === 'job' || placeKind === 'bell' ? T.jobRange : T.range + 0.6 * (G ? G.S.ups.range : 0); }

// keyboard / gamepad cursor: moves over the map one step at a time; Enter places or taps
const screenDir = ([sx, sy]) => (V.rotated() ? [sy, -sx] : [sx, sy]);
let kc = null;
function moveCursor(dx, dz) {
  if (!G) return;
  if (!kc) { const p = G.suggest() || { x: 0, z: 0 }; kc = { x: p.x, z: p.z }; }
  else { kc.x = Math.max(-30, Math.min(30, kc.x + dx * 1.5)); kc.z = Math.max(-17, Math.min(19, kc.z + dz * 1.5)); }
  V.showCursor(cursorTarget(), G, rangeForPlace());
}
function cursorTarget() {
  if (!kc) return null;
  const sp = G.spots().find((p) => Math.hypot(p.x - kc.x, p.z - kc.z) < 1.2);
  return sp ? { kind: 'spot', id: sp.id } : { kind: 'ground', x: kc.x, z: kc.z };
}

document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key;
  if (modal) {
    if (modal.quiz && ['1', '2', '3', 'a', 'b', 'c'].includes(k.toLowerCase())) { const i = { 1: 0, 2: 1, 3: 2, a: 0, b: 1, c: 2 }[k.toLowerCase()]; const btn = $(`#card [data-ans="${i}"]`); if (btn && !btn.disabled) answerQuiz(i); e.preventDefault(); return; }
    if (k === 'Escape' && (['intro', 'right', 'ups', 'tower', 'book'].includes(modal.kind) || (modal.kind === 'title' && (playing || titling)))) { closeModal(); e.preventDefault(); }
    if (k === 'l' || k === 'L') toggleTheme();
    if (k === 'm' || k === 'M') toggleMotion();
    if (k === 's' || k === 'S') toggleSound();
    return;
  }
  if (titling) {
    const lk = k.toLowerCase();
    if (k === 'Enter' || k === ' ') { if (!(document.activeElement && document.activeElement.closest('#title button'))) { titlePlay(); e.preventDefault(); } }
    else if (k === 'ArrowDown' || k === 'ArrowUp') { titleFocus(k === 'ArrowDown' ? 1 : -1); e.preventDefault(); }
    else if (lk === 'c') titleScreen();
    else if (lk === 'g') guideBook();
    else if (lk === 'l') toggleTheme();
    else if (lk === 'm') toggleMotion();
    else if (lk === 's') toggleSound();
    return;
  }
  if (e.target.closest && e.target.closest('input')) return;
  const map = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  if (map[k] && document.activeElement === canvas) { moveCursor(...screenDir(map[k])); e.preventDefault(); return; }
  if (k === 'Enter' && document.activeElement === canvas) { if (kc) useTarget(cursorTarget()); else moveCursor(0, 0); e.preventDefault(); return; }
  if (k === ' ') { if (G && G.S.phase === 'build') { doStart(); e.preventDefault(); } return; }
  const lk = k.toLowerCase();
  if (lk === 'a') doApply();
  else if (k === '+' || k === '=') { G.nudge('want', 1); renderPlan(); }
  else if (k === '-' || k === '_') { G.nudge('want', -1); renderPlan(); }
  else if (lk === 'q') askQuestion();
  else if (lk === 'u') upgradesCard();
  else if (lk === 'f') $('#bSpeed').click();
  else if (lk === 'p') $('#bPause').click();
  else if (lk === 'l') toggleTheme();
  else if (lk === 'm') toggleMotion();
  else if (lk === 's') toggleSound();
  else if (lk === 'g') guideBook();
  else if (k === 'Escape') titleScreen();
  else if (/^[0-9]$/.test(k)) { const pk = paletteKeys[(+k + 9) % 10]; if (pk) { placeKind = pk; renderPalette(); } }
  else if (['z', 'x', 'c'].includes(lk)) { G.usePower(POWERS['zxc'.indexOf(lk)].id); liveKey = ''; }
});

// gamepad
let padPrev = {};
function pollPad() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : []; const gp = [...pads].find((p) => p);
  if (!gp) return;
  const b = (i) => gp.buttons[i] && gp.buttons[i].pressed;
  const press = (i) => { const now = b(i), was = padPrev[i]; padPrev[i] = now; return now && !was; };
  const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
  // a gamepad counts as input too: on the title it restarts the idle clock, in the demo it ends it, and the button
  // that did it is marked as already down, so it doesn't also press Play when the title comes back
  const anyPad = gp.buttons.some((x) => x && x.pressed) || Math.abs(ax) > 0.6 || Math.abs(ay) > 0.6;
  if (anyPad) {
    if (!demoActive) idle = 0;
    if (demoActive || demoLoop) {
      const wasDemo = demoActive; demoLoop = false;
      if (wasDemo) { gp.buttons.forEach((x, i) => { padPrev[i] = !!(x && x.pressed); }); padPrev.l = padPrev.r = padPrev.u = padPrev.d = 1; stopDemo(); return; }
    }
  }
  if (demoActive) return;
  const dir = press(14) || (ax < -0.6 && !padPrev.l && (padPrev.l = 1)) ? [-1, 0] : press(15) || (ax > 0.6 && !padPrev.r && (padPrev.r = 1)) ? [1, 0] : press(12) || (ay < -0.6 && !padPrev.u && (padPrev.u = 1)) ? [0, -1] : press(13) || (ay > 0.6 && !padPrev.d && (padPrev.d = 1)) ? [0, 1] : null;
  if (Math.abs(ax) < 0.3) { padPrev.l = 0; padPrev.r = 0; } if (Math.abs(ay) < 0.3) { padPrev.u = 0; padPrev.d = 0; }
  if (modal) {
    if (press(0)) { const f = document.activeElement && document.activeElement.closest('#card button') ? document.activeElement : $('#card button:not([disabled])'); if (f) f.click(); }
    if (dir) { const bs = [...document.querySelectorAll('#card button:not([disabled])')]; const i = bs.indexOf(document.activeElement); const n = bs[(i + (dir[0] + dir[1] > 0 ? 1 : -1) + bs.length) % bs.length]; if (n) n.focus(); }
    return;
  }
  if (titling) {
    if (dir && dir[1]) titleFocus(dir[1]);
    if (press(0)) { const f = document.activeElement && document.activeElement.closest('#title button'); if (f) f.click(); else titlePlay(); }
    if (press(9)) titlePlay();
    return;
  }
  if (dir) moveCursor(...screenDir(dir));
  if (press(0)) { if (kc) useTarget(cursorTarget()); else moveCursor(0, 0); }
  if (press(9)) doStart();
  if (press(4)) { G.nudge('want', -1); renderPlan(); }
  if (press(5)) { G.nudge('want', 1); renderPlan(); }
  if (press(2)) doApply();
  if (press(3)) askQuestion();
}

// for tests
window.RC = {
  get G() { return G; }, title: () => titling, showTitle, CHAPTERS, QUIZ, T, KINDS, versionExists, V: () => V, startChapter, titleScreen, knowledgeCheck,
  guide: () => SAVE.guide.slice(), guideBook, teachWave, knowAll: () => { SAVE.guide = Object.keys(GUIDE); if (G) SAVE.guide.forEach((k) => G.learn(k)); },
  quick: () => { quickNext = 0; quickTick(0); return !!quickShown; }, askQuick, towerCard,
  demo: () => demoActive, demoStep: () => demo && demo.step, startDemo, stopDemo,
  hold: (on) => { held = !!on; last = performance.now(); }, tick: (dt, n = 1, draw = true) => { for (let i = 0; i < n; i++) tick(dt, draw && i === n - 1); },
  modal: () => modal && modal.kind, clock: () => loopClock, audio: () => AUDIO.state(), closeModal, answer: (i) => answerQuiz(i), skipWhy: () => { const ok = $('#whyOk'); if (ok) { ok.disabled = false; ok.click(); } },
  step: (sec) => { const n = Math.round(sec / T.dt); const ev = []; for (let i = 0; i < n; i++) { G.step(T.dt); ev.push(...G.S.events); } handleEvents(ev); renderAll(); return ev; },
};

$('#bTheme').textContent = SAVE.theme === 'dark' ? 'Day' : 'Night';
$('#bMotion').textContent = SAVE.motion ? 'Motion on' : 'Motion off';
$('#bSound').textContent = SAVE.sound !== false ? '🔊' : '🔇';
showTitle();
if (DEMO_URL) startDemo();
requestAnimationFrame(frame);
