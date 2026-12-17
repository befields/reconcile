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
// It always follows the on-screen guide steps (Show me), then runs the plan for each level:
// plan: { levelId: { ops: [[t, op, field, value], …], keep: true } }; t is level time after the guide.
// ops: set (nudge until the draft matches), apply, tap (a copy by hand). keep: tap empty slots to hold 3 copies (by-hand level).
const BOT = (plan) => {
  const RC = window.RC, S = () => RC.S, log = [];
  const setTo = (k, v) => { for (let i = 0; i < 12 && S().draft[k] !== v; i++) { const o = k === 'image' ? S().imageOptions : k === 'mem' ? [128, 256, 512] : null; const d = k === 'replicas' ? Math.sign(v - S().draft.replicas) : k === 'probe' ? (v ? 1 : -1) : Math.sign(o.indexOf(v) - o.indexOf(S().draft[k])); RC.nudge(k, d); } };
  const GUIDE = { robot: [['set', 'replicas', 3], ['apply']], version: [['set', 'image', 'shop:1.5'], ['apply']] };
  const why = () => { if (S().phase === 'why') { log.push(document.getElementById('card').innerText); RC.act('resume'); } };
  let guard = 0;
  while (S().phase !== 'end' && guard++ < 40) {
    const ph = S().phase;
    if (ph === 'level') {
      RC.act('go'); const L = S().levels[S().li], P = plan[L.id] || {}, ops = (P.ops || []).slice();
      for (const [op, k, v] of GUIDE[L.id] || []) { if (op === 'set') setTo(k, v); else RC.apply(); why(); }
      let n = 0;
      while (S().phase === 'play' && n++ < 4000) {
        RC.advance(0.25); why();
        while (ops.length && S().gi >= S().guide.length && S().wt >= ops[0][0] && S().phase === 'play') {
          const [, op, k, v] = ops.shift(); if (op === 'set') setTo(k, v); if (op === 'apply') RC.apply(); if (op === 'tap') RC.tapPod(S().pods[0]); why();
        }
        if (P.keep && S().phase === 'play') { const t = RC.targets().find((x) => x.slot); if (t) RC.tapSlot(t.slot); }
      }
    } else if (ph === 'between') { log.push(document.getElementById('card').innerText); RC.act('next'); }
    else if (ph === 'why') { why(); }
    else break;
  }
  const s = S();
  return { bossWin: s.win.boss && s.win.boss.s / s.win.boss.d, phase: s.phase, results: s.results.map((r) => [r.id, r.ok, r.stars]), misses: s.misses.map((m) => [m.id, m.second]), boss: (s.boss || []).map((b) => [b.kind, b.ok, b.second]), end: document.getElementById('card').innerText, log, taps: s.taps, levels: s.levels.map((w) => w.id) };
};
const GOOD = {
  byhand: { keep: true },
  robot: { ops: [[9, 'set', 'replicas', 6], [9.1, 'apply']] },
  node: { ops: [[12.5, 'set', 'replicas', 6], [12.6, 'apply']] },
  version: { ops: [[5, 'set', 'image', 'shop:1.5'], [5.1, 'apply']] },
  memory: { ops: [[2.5, 'set', 'mem', 256], [2.6, 'apply']] },
  ready: { ops: [[0.5, 'set', 'probe', true], [0.6, 'apply']] },
  boss: { ops: [[0.2, 'set', 'replicas', 8], [0.3, 'apply'], [12.3, 'set', 'mem', 512], [12.4, 'apply'], [21.5, 'set', 'image', 'shop:1.5'], [21.6, 'apply']] },
};
// "Follow the obvious button": whatever happens, raise replicas and press Apply.
const MORE = Object.fromEntries(['robot', 'node', 'version', 'memory', 'ready', 'boss'].map((id) => [id, { ops: [1, 4, 7, 10, 13, 16].flatMap((t) => [[t, 'set', 'replicas', Math.min(8, 4 + t / 4 | 0)], [t + 0.1, 'apply']]) }]));
MORE.byhand = { keep: true };
// Test helper (in page): play the current level through without doing anything, guide skipped.
const SKIP = () => { RC.act('go'); RC.S.gi = RC.S.guide.length; while (RC.S.phase === 'play') RC.advance(1); RC.act('next'); };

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
    const lines = await p.evaluate(() => RC.S.levels.flatMap((w) => w.learn));
    const missing = lines.filter((l) => !readme.includes(l.replace(/[’']/g, "'")));
    check(missing.length === 0, `README lists every level objective (${missing.join(' | ')})`);
    const t = await p.evaluate(() => document.getElementById('card').innerText);
    check(/No Kubernetes knowledge needed/.test(t), 'the title says no Kubernetes knowledge is needed');

    // Level 1 starts with a show card, and has you do the controller's job by hand.
    const l1 = await p.evaluate(() => { RC.act('start'); return document.getElementById('card').innerText; });
    check(/Level 1 of 7: By hand/.test(l1) && /In this level you’ll learn to/.test(l1), 'every level opens with a card that says what you’ll learn (level 1)');
    const hand = await p.evaluate(() => { RC.act('go'); const n = () => RC.S.pods.filter((x) => x.state !== 'Terminating').length; const before = n(); RC.advance(2.5); const after = n(); const slot = RC.targets().find((x) => x.slot); RC.tapSlot(slot.slot); return { before, after, now: n(), starts: RC.S.handStarts, auto: RC.S.auto }; });
    check(!hand.auto && hand.after === hand.before - 1 && hand.now === hand.after + 1 && hand.starts === 1, `by hand: a copy stops and nothing replaces it until you tap an empty slot (${JSON.stringify(hand)})`);
    const idleHand = await p.evaluate(() => { while (RC.S.phase === 'play') RC.advance(1); return [RC.S.results[0].stars, Math.round(RC.S.win.all.s / RC.S.win.all.d * 100)]; });
    check(idleHand[0] === 1 && idleHand[1] < 65, `by hand, doing nothing lets the shop fall over (${idleHand[1]}% open, ${idleHand[0]} star)`);
    const l2 = await p.evaluate(() => { RC.act('next'); return document.getElementById('card').innerText; });
    check(/Meet the robot/.test(l2) && /plan/.test(l2) && /Show me/.test(l2), 'level 2 introduces the robot and the plan with a guided “Show me”');
    const guide = await p.evaluate(() => { RC.act('go'); const b0 = document.getElementById('banner').innerText; const t0 = RC.S.wt; RC.advance(6); return { b0, waited: RC.S.wt === t0 && RC.S.gi === 0 }; });
    check(/Step 1/.test(guide.b0) && guide.waited, 'the guide waits for you: the challenge doesn’t start until you’ve tried the step');
    // Tapping a copy once the robot is in charge: the why card pauses play and stays (at least 5 s, until the player moves on).
    await p.evaluate(() => RC.tapPod(RC.S.pods[0]));
    const t0 = await p.evaluate(() => RC.S.t);
    await wait(5600);
    const tapState = await p.evaluate(() => ({ phase: RC.S.phase, t: RC.S.t, card: document.getElementById('card').innerText, on: document.getElementById('overlay').classList.contains('on') }));
    check(tapState.on && tapState.phase === 'why' && /Hands off the copies/.test(tapState.card) && /plan/.test(tapState.card), 'tapping a copy once the robot runs things shows the hands-off why card');
    check(tapState.t === t0, `play stays paused under the why card for 5.6 s (sim time ${t0.toFixed(2)} → ${tapState.t.toFixed(2)})`);
    // Kubernetes words appear only once earned.
    const words = await p.evaluate(() => { RC.act('resume'); const a = document.querySelector('.dial .lab').innerText; RC.S.gi = RC.S.guide.length; while (RC.S.phase === 'play') RC.advance(1); const card = document.getElementById('card').innerText; RC.act('next'); RC.act('go'); RC.advance(0.5); return { a, card, b: document.querySelector('.dial .lab').innerText, yaml: getComputedStyle(document.getElementById('yamlWrap')).display }; });
    check(!/replicas/.test(words.a) && /replicas/.test(words.b), `plan labels are plain English first and gain the Kubernetes word once earned (“${words.a}” → “${words.b}”)`);
    check(/Words you just earned/.test(words.card) && /controller/.test(words.card) && /desired state/.test(words.card), 'after level 2 the card names pod, node, replicas, Deployment, desired state and controller');
    // The plan card never points at the answer: no dial looks different because of the trouble.
    const dials = await p.evaluate(() => { RC.S.memNeed = 400; RC.S.unlocked = ['replicas', 'image', 'mem', 'probe']; RC.S.auto = true; RC.advance(4); return [...document.querySelectorAll('.dial')].map((x) => x.className.replace(' sel', '')); });
    check(dials.every((c) => c === 'dial'), `during an OOM loop no plan setting is highlighted (${dials.join(' ')})`);

    // A player who understands: every level held, nothing missed, the end card still teaches.
    await p.evaluate(() => { RC.startRound(false); });
    const good = await p.evaluate(BOT, GOOD);
    check(good.levels.join(',') === 'byhand,robot,node,version,memory,ready,boss', `the full round has 7 levels (${good.levels.join(',')})`);
    check(good.results.filter(([id, ok]) => !ok && id !== 'boss').length === 0, `the good player holds every level (${JSON.stringify(good.results)})`);
    check(good.boss.every(([, ok]) => ok) && good.results.find(([id]) => id === 'boss')[1], `the good player passes the final level and every check in it (open ${Math.round(good.bossWin * 100)}%, ${JSON.stringify(good.boss)})`);
    check(good.misses.length === 0 && /Nothing missed/.test(good.end) && /You can now/.test(good.end), 'a clean round ends with “You can now…” and nothing missed');
    check(/One question/.test(good.end) && /Next:/.test(good.end) && /kubernetes\.io|docs\.redhat\.com/.test(good.end), 'the end card asks a check question, names the next step and links the docs');

    // A player who only follows the guide steps: every challenge is missed, comes back in the final level, and the end card teaches each one.
    await p.evaluate(() => RC.startRound(false));
    const idle = await p.evaluate(BOT, {});
    const missedIds = idle.misses.map(([id]) => id);
    check(['robot', 'node', 'version', 'memory', 'ready'].every((id) => missedIds.includes(id)), `doing nothing misses every challenge (${missedIds.join(', ')})`);
    check(missedIds.every((id) => idle.boss.some(([k, , second]) => k === id && second)), `every miss comes back in the final level (${JSON.stringify(idle.boss)})`);
    check((idle.end.match(/Right move:/g) || []).length >= 5 && /second try/.test(idle.end), 'the end card lists every miss with the right move and its second try');
    check(idle.log.some((t) => /What happened:/.test(t) && /Next time:/.test(t)), 'a missed level says what happened and what to do, before the next level');

    // Following the obvious control (raise replicas, apply) does not win: the version, memory and readiness levels need understanding.
    await p.evaluate(() => RC.startRound(false));
    const more = await p.evaluate(BOT, MORE);
    const lost = more.results.filter(([, ok]) => !ok).map(([id]) => id);
    check(lost.includes('version') && lost.includes('memory') && lost.includes('ready'), `raising replicas every time loses the version, memory and readiness levels (${lost.join(', ')})`);
    check(more.log.some((t) => /memory limit/.test(t) && /can’t fix this/.test(t)), 'adding copies into an out-of-memory loop gets a why card about the memory limit');
    await p.close();

    // Booth (short) mode keeps the by-hand start, the key lessons, a check question and the teaching end card.
    const bp = await open('reconcile.html', '?booth=1&seed=3');
    const booth = await bp.evaluate(() => { RC.act('start'); return null; }).then(() => bp.evaluate(BOT, {}));
    check(booth.levels.join(',') === 'byhand,robot,memory,boss', `booth mode plays by hand, the robot and memory, then second tries (${booth.levels.join(',')})`);
    check(/One question/.test(booth.end) && /Right move:/.test(booth.end) && /You can now/.test(booth.end), 'booth mode ends with the teaching end card and a check question');
    const boothGood = await bp.evaluate(() => { RC.startRound(true); return null; }).then(() => bp.evaluate(BOT, GOOD));
    check(boothGood.misses.length === 0 && !boothGood.results.some(([id]) => id === 'boss'), `a clean booth round skips the second-try level (${JSON.stringify(boothGood.results)})`);
    await bp.close();
  }

  if (groups.includes('ui')) {
    // Keyboard only: start, start a copy by hand, change replicas, apply, pause, theme, motion.
    const p = await open('reconcile.html', '?seed=5');
    await p.keyboard.press('Enter'); await wait(150); await p.keyboard.press('Enter'); await wait(150);
    check(await p.evaluate(() => RC.S.phase === 'play'), 'Enter starts the round and the first level');
    const slotIdx = await p.evaluate(() => { window.RC_MANUAL = true; RC.advance(2.5); return RC.targets().findIndex((x) => x.slot); });
    await p.focus('#board'); for (let i = 0; i < slotIdx; i++) await p.keyboard.press(']');
    await p.keyboard.press('x'); await wait(100);
    check(await p.evaluate(() => RC.S.handStarts === 1), 'on the cluster, ] picks an empty slot and X starts a copy by hand');
    await p.evaluate((skip) => { window.RC_MANUAL = false; RC.S.wt = 99; RC.advance(0.1); RC.act('next'); RC.act('go'); }, null);
    await p.focus('#board');
    await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowRight'); await p.keyboard.press('Enter'); await wait(100);
    check(await p.evaluate(() => RC.S.spec.replicas === 3 && RC.S.applies === 1), 'arrow keys change copies and Enter applies the plan');
    await p.keyboard.press('p'); check(await p.evaluate(() => RC.S.phase === 'pause'), 'P pauses');
    await p.keyboard.press('Escape'); check(await p.evaluate(() => RC.S.phase === 'play'), 'Escape resumes');
    await p.keyboard.press('l'); check(await p.evaluate(() => document.documentElement.dataset.theme === 'light'), 'L switches to light');
    await p.keyboard.press('l'); await p.keyboard.press('m'); check(await p.evaluate(() => document.getElementById('bMotion').textContent === 'Motion off'), 'M pauses motion');
    await p.keyboard.press('m');
    await p.focus('#board'); await p.keyboard.press('x'); await wait(100);
    check(await p.evaluate(() => RC.S.phase === 'why' && RC.S.taps === 1), 'with the robot in charge, X on a copy gets the hands-off why card');
    await p.keyboard.press('Escape');
    const small = await p.evaluate(() => [...document.querySelectorAll('#plan button')].filter((x) => x.getBoundingClientRect().height < 40).length);
    check(small === 0, 'every plan button is at least 40 px tall');
    await p.close();
    // Screenshots: by hand (level 1) and out of memory (level 5), desktop and phone, dark and light.
    for (const [name, vp] of [['desktop', { width: 1366, height: 768 }], ['phone', { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }]]) {
      for (const theme of ['dark', 'light']) {
        const s = await open('reconcile.html', '?seed=11', vp);
        await s.evaluate((th) => { if (document.documentElement.dataset.theme !== th) document.getElementById('bTheme').click(); window.RC_MANUAL = true; RC.startRound(false); RC.act('go'); RC.advance(16.5); }, theme);
        await wait(300); await s.screenshot({ path: path.join(out, `${name}-${theme}-byhand.png`), fullPage: name === 'phone' });
        const over1 = await s.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
        await s.evaluate((skip) => { const SK = new Function(`return (${skip})`)(); RC.S.wt = 99; RC.advance(0.1); RC.act('next'); for (let i = 0; i < 3; i++) SK(); RC.act('go'); RC.advance(5); }, SKIP.toString());
        await wait(300); await s.screenshot({ path: path.join(out, `${name}-${theme}-memory.png`), fullPage: name === 'phone' });
        const over2 = await s.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
        check(!over1 && !over2, `${name} ${theme}: nothing overflows sideways`);
        await s.close();
      }
    }
    // The level card picture and the end card fit on a phone.
    const ph = await open('reconcile.html', '?seed=2', { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    await ph.evaluate(() => { RC.act('start'); RC.S.wt = 99; RC.act('go'); RC.advance(0.1); RC.act('next'); });
    await wait(200); await ph.screenshot({ path: path.join(out, 'phone-dark-card.png') });
    check(await ph.evaluate(() => document.getElementById('card').scrollWidth <= document.getElementById('card').clientWidth + 1), 'phone: the level card picture fits');
    await ph.close();
  }
  check(errs.length === 0, `no page errors (${errs.slice(0, 3).join(' | ')})`);
  await b.close();
  console.log(fails.length ? `\n${fails.length} FAILED` : '\nall passed');
  process.exit(fails.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
