// Reconcile tests (headless Chrome). Groups: smoke, learning, ui. Run: node tests/game-test.cjs [groups…]
// The learning group checks the arcade learning standard: you win only by understanding, mistakes
// teach with a why card that stays, misses come back, and every end screen teaches.
'use strict';
const puppeteer = require('puppeteer-core');
const path = require('path'), fs = require('fs');
const ROOT = path.join(__dirname, '..');
const url = (f, q = '') => 'file://' + path.join(ROOT, f) + q;
const out = path.join(ROOT, 'shots'); fs.mkdirSync(out, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const fails = [];
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) fails.push(what); };
const groups = process.argv.slice(2).length ? process.argv.slice(2) : ['smoke', 'learning', 'ui'];

// A bot that plays inside the page through the same functions the controls call.
// plan: { waveId: [[t, op, field, value], …] }, ops: set (nudge until the draft matches), apply, tap
const BOT = (plan) => {
  const RC = window.RC, S = () => RC.S, log = [];
  const setTo = (k, v) => { for (let i = 0; i < 12 && S().draft[k] !== v; i++) { const o = k === 'image' ? S().imageOptions : k === 'mem' ? [128, 256, 512] : null; const d = k === 'replicas' ? Math.sign(v - S().draft.replicas) : k === 'probe' ? (v ? 1 : -1) : Math.sign(o.indexOf(v) - o.indexOf(S().draft[k])); RC.nudge(k, d); } };
  let guard = 0;
  while (S().phase !== 'end' && guard++ < 40) {
    const ph = S().phase;
    if (ph === 'wave') { RC.act('go'); const W = S().waves[S().wi]; const acts = (plan[W.id] || []).slice();
      let t = 0; for (const [at, op, k, v] of acts) { RC.advance(at - t); t = at; if (S().phase !== 'play') break; if (op === 'set') setTo(k, v); if (op === 'apply') RC.apply(); if (op === 'tap') RC.tapPod(S().pods[0]); if (S().phase === 'why') { log.push(document.getElementById('card').innerText); RC.act('resume'); } }
      while (S().phase === 'play') RC.advance(1);
    } else if (ph === 'between') { log.push(document.getElementById('card').innerText); RC.act('next'); }
    else if (ph === 'why') { log.push(document.getElementById('card').innerText); RC.act('resume'); while (S().phase === 'play') RC.advance(1); }
    else break;
  }
  const s = S();
  return { phase: s.phase, results: s.results.map((r) => [r.id, r.ok]), misses: s.misses.map((m) => [m.id, m.second]), boss: (s.boss || []).map((b) => [b.kind, b.ok, b.second]), end: document.getElementById('card').innerText, log, taps: s.taps, waves: s.waves.map((w) => w.id) };
};
const GOOD = {
  delete: [[0.2, 'set', 'replicas', 3], [0.3, 'apply']],
  spike: [[0.3, 'set', 'replicas', 6], [0.4, 'apply']],
  image: [[0.5, 'set', 'image', 'shop:1.5'], [0.6, 'apply'], [11.5, 'set', 'image', 'shop:1.5'], [11.6, 'apply']],
  oom: [[2.5, 'set', 'mem', 256], [2.6, 'apply']],
  ready: [[0.5, 'set', 'probe', true], [0.6, 'apply']],
  boss: [[0.2, 'set', 'replicas', 8], [0.3, 'apply'], [12.3, 'set', 'mem', 512], [12.4, 'apply'], [21.5, 'set', 'image', 'shop:1.5'], [21.6, 'apply']],
};
// "Follow the obvious button": whatever happens, raise replicas and press Apply.
const MORE = Object.fromEntries(['delete', 'spike', 'node', 'image', 'oom', 'ready', 'boss'].map((id) => [id, [1, 4, 7, 10, 13, 16].flatMap((t) => [[t, 'set', 'replicas', Math.min(8, 2 + t / 3 | 0)], [t + 0.1, 'apply']])]));

(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
  const errs = [];
  const open = async (f, q, vp = { width: 1366, height: 768 }) => {
    const p = await b.newPage(); p.on('pageerror', (e) => errs.push(`${f}: ${e}`)); p.on('console', (m) => { if (m.type() === 'error') errs.push(`${f}: ${m.text()}`); });
    const reqs = []; p.on('request', (r) => reqs.push(r.url())); p.reqs = reqs;
    await p.setViewport(vp); await p.evaluateOnNewDocument(() => localStorage.clear()); await p.goto(url(f, q)); await wait(300); return p;
  };

  if (groups.includes('smoke')) {
    for (const f of ['reconcile.html', 'reconcile-open.html']) {
      const p = await open(f, '');
      const t = await p.evaluate(() => document.getElementById('card').innerText);
      check(/You’ll learn/.test(t) && /How to play/.test(t), `${f}: the title says what you’ll learn and how to play`);
      check(p.reqs.every((u) => u.startsWith('file:') || u.startsWith('data:')), `${f}: no network requests (${p.reqs.filter((u) => !/^(file|data):/.test(u)).join(' ')})`);
      const logos = await p.evaluate(() => [...document.querySelectorAll('img')].filter((i) => /Red Hat/.test(i.alt)).length);
      check(f === 'reconcile.html' ? logos > 0 : logos === 0, `${f}: ${f === 'reconcile.html' ? 'shows' : 'shows no'} Red Hat logo (${logos})`);
      await p.close();
    }
  }

  if (groups.includes('learning')) {
    const p = await open('reconcile.html', '?seed=7');
    const readme = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8').replace(/[’']/g, "'");
    const lines = await p.evaluate(() => RC.S.waves.flatMap((w) => w.learn));
    const missing = lines.filter((l) => !readme.includes(l.replace(/[’']/g, "'")));
    check(missing.length === 0, `README lists every wave objective (${missing.join(' | ')})`);

    // A player who understands: every wave held, nothing missed, the end card still teaches.
    await p.evaluate(() => { RC.act('start'); });
    const good = await p.evaluate(BOT, GOOD);
    check(good.results.filter(([id, ok]) => !ok && id !== 'boss').length === 0, `the good player holds every wave (${JSON.stringify(good.results)})`);
    check(good.boss.every(([, ok]) => ok), `the good player passes every boss check (${JSON.stringify(good.boss)})`);
    check(good.misses.length === 0 && /Nothing missed/.test(good.end) && /You can now/.test(good.end), 'a clean round ends with “You can now…” and nothing missed');
    check(/One question/.test(good.end) && /Next:/.test(good.end) && /kubernetes\.io|docs\.redhat\.com/.test(good.end), 'the end card asks a check question, names the next step and links the docs');

    // A player who does nothing: every lesson is missed, comes back in the boss wave, and the end card teaches each one.
    await p.evaluate(() => RC.startRound(false));
    const idle = await p.evaluate(BOT, {});
    const missedIds = idle.misses.map(([id]) => id);
    check(['delete', 'spike', 'node', 'image', 'oom', 'ready'].every((id) => missedIds.includes(id)), `doing nothing misses every wave (${missedIds.join(', ')})`);
    check(missedIds.filter((id) => id !== 'boss').every((id) => idle.boss.some(([k, , second]) => k === id && second)), `every miss comes back in the boss wave (${JSON.stringify(idle.boss)})`);
    check((idle.end.match(/Right move:/g) || []).length >= 6 && /second try/.test(idle.end), 'the end card lists every miss with the right move and its second try');
    check(idle.log.some((t) => /^Missed:/m.test(t) && /Next time:/.test(t)), 'a missed wave says what happened and what to do, before the next wave');

    // Following the obvious control (raise replicas, apply) does not win: the release and memory waves need understanding.
    await p.evaluate(() => RC.startRound(false));
    const more = await p.evaluate(BOT, MORE);
    const lost = more.results.filter(([, ok]) => !ok).map(([id]) => id);
    check(lost.includes('image') && lost.includes('oom') && lost.includes('ready'), `raising replicas every time loses the image, memory and readiness waves (${lost.join(', ')})`);
    check(more.log.some((t) => /memory limit/.test(t) && /can’t fix this/.test(t)), 'adding replicas into an OOM loop gets a why card about the memory limit');

    // Tapping a pod: the why card pauses play and stays (at least 5 s, until the player moves on).
    await p.evaluate(() => { RC.startRound(false); RC.act('go'); RC.advance(1); RC.tapPod(RC.S.pods[0]); });
    const t0 = await p.evaluate(() => RC.S.t);
    await wait(5600);
    const tapState = await p.evaluate(() => ({ phase: RC.S.phase, t: RC.S.t, card: document.getElementById('card').innerText, on: document.getElementById('overlay').classList.contains('on') }));
    check(tapState.on && tapState.phase === 'why' && /Hands off the pods/.test(tapState.card) && /desired state/.test(tapState.card), 'tapping a pod shows the hands-off why card');
    check(tapState.t === t0, `play stays paused under the why card for 5.6 s (sim time ${t0.toFixed(2)} → ${tapState.t.toFixed(2)})`);

    // The plan card never points at the answer: no dial looks different because of the trouble.
    const dials = await p.evaluate(() => { RC.act('resume'); RC.S.memNeed = 400; RC.S.unlocked = ['replicas', 'image', 'mem', 'probe']; RC.advance(4); const d = [...document.querySelectorAll('.dial')]; return d.map((x) => x.className.replace(' sel', '')); });
    check(dials.every((c) => c === 'dial'), `during an OOM loop no plan setting is highlighted (${dials.join(' ')})`);
    await p.close();

    // Booth (short) mode keeps the key mistake, a check question and the teaching end card.
    const bp = await open('reconcile.html', '?booth=1&seed=3');
    const booth = await bp.evaluate(() => { RC.act('start'); return null; }).then(() => bp.evaluate(BOT, {}));
    check(booth.waves.join(',') === 'delete,image,oom,boss', `booth mode plays the pod, release and memory waves, then second tries (${booth.waves.join(',')})`);
    check(/One question/.test(booth.end) && /Right move:/.test(booth.end) && /You can now/.test(booth.end), 'booth mode ends with the teaching end card and a check question');
    const boothGood = await bp.evaluate(() => { RC.startRound(true); return null; }).then(() => bp.evaluate(BOT, GOOD));
    check(boothGood.misses.length === 0 && !boothGood.results.some(([id]) => id === 'boss'), `a clean booth round skips the second-try wave (${JSON.stringify(boothGood.results)})`);
    await bp.close();
  }

  if (groups.includes('ui')) {
    // Keyboard only: start, change replicas, apply, pause, theme, motion.
    const p = await open('reconcile.html', '?seed=5');
    await p.keyboard.press('Enter'); await wait(150); await p.keyboard.press('Enter'); await wait(150);
    check(await p.evaluate(() => RC.S.phase === 'play'), 'Enter starts the round and the first wave');
    await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowRight'); await p.keyboard.press('Enter'); await wait(100);
    check(await p.evaluate(() => RC.S.spec.replicas === 3 && RC.S.applies === 1), 'arrow keys change replicas and Enter applies it');
    await p.keyboard.press('p'); check(await p.evaluate(() => RC.S.phase === 'pause'), 'P pauses');
    await p.keyboard.press('Escape'); check(await p.evaluate(() => RC.S.phase === 'play'), 'Escape resumes');
    await p.keyboard.press('l'); check(await p.evaluate(() => document.documentElement.dataset.theme === 'light'), 'L switches to light');
    await p.keyboard.press('l'); await p.keyboard.press('m'); check(await p.evaluate(() => document.getElementById('bMotion').textContent === 'Motion off'), 'M pauses motion');
    await p.keyboard.press('m');
    await p.focus('#board'); await p.keyboard.press('x'); await wait(100);
    check(await p.evaluate(() => RC.S.phase === 'why' && RC.S.taps === 1), 'on the cluster, X tries to fix a pod by hand and gets the why card');
    await p.keyboard.press('Escape');
    // touch-size buttons
    const small = await p.evaluate(() => [...document.querySelectorAll('#plan button')].filter((x) => x.getBoundingClientRect().height < 40).length);
    check(small === 0, 'every plan button is at least 40 px tall');
    await p.close();
    // Screenshots in wave 5 with an OOM loop, desktop and phone, dark and light.
    for (const [name, vp] of [['desktop', { width: 1366, height: 768 }], ['phone', { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }]]) {
      for (const theme of ['dark', 'light']) {
        const s = await open('reconcile.html', '?seed=11', vp);
        await s.evaluate((th) => { if (document.documentElement.dataset.theme !== th) document.getElementById('bTheme').click(); RC.startRound(false);
          for (let i = 0; i < 4; i++) { RC.act('go'); RC.S.spec.replicas = RC.S.draft.replicas = 4; while (RC.S.phase === 'play') { RC.advance(1); if (RC.S.wt > 12) RC.S.spec.image = RC.S.draft.image = 'shop:1.5'; } RC.act('next'); }
          RC.act('go'); RC.advance(6); }, theme);
        await wait(300); await s.screenshot({ path: path.join(out, `${name}-${theme}.png`), fullPage: name === 'phone' });
        const over = await s.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
        check(!over, `${name} ${theme}: nothing overflows sideways`);
        await s.close();
      }
    }
  }
  check(errs.length === 0, `no page errors (${errs.slice(0, 3).join(' | ')})`);
  await b.close();
  console.log(fails.length ? `\n${fails.length} FAILED` : '\nall passed');
  process.exit(fails.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
