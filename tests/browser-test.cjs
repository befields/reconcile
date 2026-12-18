// Browser tests (headless Chrome, WebGL via SwiftShader). Run through hub-remote: node tests/browser-test.cjs
// Checks the page runs offline with no errors, the title teaches, a wave can be played with the real controls,
// mistakes give a why card that stays 5 s with play paused, the knowledge check gates the next chapter,
// and takes screenshots of several chapters on desktop and phone, light and dark.
'use strict';
const puppeteer = require('puppeteer-core');
const path = require('path'), fs = require('fs');
const ROOT = path.join(__dirname, '..');
const out = path.join(ROOT, 'shots'); fs.mkdirSync(out, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const fails = [];
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) fails.push(what); };

(async () => {
  const browser = await puppeteer.launch({
    executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome-stable', headless: 'new',
    args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });
  const open = async (file, vp = { width: 1440, height: 900 }, scheme = 'light') => {
    const page = await browser.newPage();
    const errors = [], requests = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.setRequestInterception(true);
    page.on('request', (r) => { if (!r.url().startsWith('file:') && !r.url().startsWith('data:')) requests.push(r.url()); r.continue(); });
    await page.setViewport(vp);
    await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: scheme }]);
    await page.evaluateOnNewDocument(() => localStorage.clear());
    await page.goto('file://' + path.join(ROOT, file.split('?')[0]) + (file.includes('?') ? '?' + file.split('?')[1] : ''));
    await wait(1500);
    return { page, errors, requests };
  };

  for (const file of ['reconcile.html', 'reconcile-open.html']) {
    const { page, errors, requests } = await open(file);
    const tt = await page.evaluate(() => ({ on: RC.title() && getComputedStyle(document.getElementById('title')).display !== 'none', text: document.getElementById('title').innerText, name: document.getElementById('tName').textContent, focus: document.activeElement.id }));
    check(tt.on && /Kubernetes and OpenShift/.test(tt.text) && /Play/.test(tt.text) && tt.focus === 'tPlay', `${file}: the title screen shows, says what you'll learn, and Play has focus (focus: ${tt.focus || 'none'})`);
    check(file === 'reconcile.html' ? tt.name === 'Red Hat Reconcile: Tower Defense' : tt.name === 'Reconcile: Tower Defense', `${file}: the title is named ${tt.name}`);
    if (file === 'reconcile.html') await page.screenshot({ path: path.join(out, 'title.png') });
    await page.click('#tChapters'); await wait(300);
    const t = await page.$eval('#card', (e) => e.innerText);
    check(/What you'll learn/.test(t) && /How to play/.test(t), `${file}: Chapters says what you'll learn and how to play`);
    check(errors.length === 0, `${file}: no errors (${errors.slice(0, 3).join(' | ')})`);
    check(requests.length === 0, `${file}: no network requests (${requests.slice(0, 3).join(' ')})`);
    const brand = await page.$$eval('img[alt="Red Hat"]', (x) => x.length);
    check(file === 'reconcile.html' ? brand > 0 : brand === 0, `${file}: Red Hat logo only in the Red Hat edition`);
    await page.close();
  }

  // the title screen: the live island plays behind it, arrows move between the buttons, Esc comes back, Enter plays
  {
    const { page, errors } = await open('reconcile.html');
    const demo = await page.evaluate(() => ({ ch: RC.G.ch.id, phase: RC.G.S.phase, hud: getComputedStyle(document.getElementById('hud')).display }));
    check(demo.ch === 'volcano' && demo.phase === 'wave' && demo.hud === 'none', `the title shows Ember Peak playing a wave behind it, with the game panels hidden (${JSON.stringify(demo)})`);
    await page.keyboard.press('ArrowDown'); await wait(100);
    check(await page.evaluate(() => document.activeElement.id === 'tChapters'), 'arrow down moves to Chapters');
    await page.keyboard.press('Enter'); await wait(300);
    check(await page.evaluate(() => RC.modal() === 'title' && /Back to the title/.test(document.getElementById('card').innerText)), 'Enter on Chapters opens the chapter list, with a way back');
    await page.keyboard.press('Escape'); await wait(200);
    check(await page.evaluate(() => RC.modal() === null && RC.title() && document.activeElement.id === 'tPlay'), 'Esc goes back to the title with Play focused');
    await page.keyboard.press('g'); await wait(200);
    check(await page.evaluate(() => RC.modal() === 'book'), 'G opens the Field Guide from the title');
    await page.keyboard.press('Escape'); await wait(200);
    const before = await page.evaluate(() => document.documentElement.dataset.theme);
    await page.keyboard.press('l'); await wait(100);
    check(await page.evaluate((b) => document.documentElement.dataset.theme !== b, before), 'L switches light and dark on the title');
    await page.keyboard.press('l'); await wait(100);
    await page.keyboard.press('Enter'); await wait(400);
    const st = await page.evaluate(() => ({ title: RC.title(), modal: RC.modal(), ch: RC.G.ch.id, hud: getComputedStyle(document.getElementById('hud')).display }));
    check(!st.title && st.modal === 'intro' && st.ch === 'meadow' && st.hud !== 'none', `Enter plays: chapter 1 opens on the game screen (${JSON.stringify(st)})`);
    check(errors.length === 0, `title screen: no errors (${errors.slice(0, 2).join(' | ')})`);
    await page.close();
  }

  // play chapter 1, wave 1 with the controls
  {
    const { page, errors } = await open('reconcile.html');
    await page.evaluate(() => RC.knowAll());   // the Field Guide is tested on its own below
    await page.click('#tChapters'); await wait(200);
    await page.click('[data-chapter="0"]'); await wait(300);
    check((await page.$eval('#card', (e) => e.innerText)).includes("What you'll learn"), 'chapter card says what you will learn');
    await page.click('[data-close]'); await wait(300);
    const banner = await page.$eval('#banner', (e) => e.innerText);
    check(/You'll learn/.test(banner) && /Start wave/.test(banner), 'build banner shows the lesson and Start wave');
    await page.screenshot({ path: path.join(out, 'meadow-build.png') });
    // try to start with no tower: refused
    await page.keyboard.press('Space'); await wait(200);
    check(await page.evaluate(() => RC.G.S.phase === 'build'), 'wave 1 does not start without a tower');
    // tap the road: refused; tap the ground next to it: a tower
    const rp = await page.evaluate(() => { const q = RC.G.S.paths[0].at(14); return RC.V().toScreen(q.x, 0, q.z); });
    await page.mouse.click(rp.x, rp.y); await wait(200);
    check(await page.evaluate(() => RC.G.copies().length === 0 && /road/.test(document.getElementById('toast').innerText)), 'tapping the road does not build, and says why');
    const p = await page.evaluate(() => { const s = RC.G.suggest(); return RC.V().toScreen(s.x, 0, s.z); });
    await page.mouse.click(p.x, p.y); await wait(200);
    check(await page.evaluate(() => RC.G.copies().length === 1), 'tapping the ground next to the road builds a tower');
    const roster = await page.$eval('#palette', (e) => e.innerText);
    check(/Catapult/.test(roster) && /Bolt tower/.test(roster) && /Bomber drone/.test(roster) && /🔒 at \d+ gold earned/.test(roster), 'the build panel lists the towers and weapons, with the gold each needs to unlock');
    check(await page.evaluate(() => document.querySelectorAll('#hud img[alt="Red Hat"]').length === 1), 'HUD shows one Red Hat logo (the white-letter one)');
    // the menu can be closed again without losing the game
    await page.click('#bMenu'); await wait(200);
    check(await page.evaluate(() => RC.modal() === 'title' && !!document.getElementById('bResume')), 'the menu has a Back to the game button');
    await page.click('#bResume'); await wait(200);
    check(await page.evaluate(() => RC.modal() === null && RC.G.copies().length === 1), 'Back to the game keeps your progress');
    await page.keyboard.press('Escape'); await wait(150); await page.keyboard.press('Escape'); await wait(150);
    check(await page.evaluate(() => RC.modal() === null), 'Esc opens and closes the menu');
    check(await page.evaluate(() => RC.audio() === 'running' || RC.audio() === 'suspended'), `sound starts after the first tap (${await page.evaluate(() => RC.audio())})`);
    await page.click('#bStart'); await wait(300);
    await page.evaluate(() => RC.step(4));
    await wait(400);
    // a weapon: place a Bolt tower, tap it, upgrade it
    const bp = await page.evaluate(() => { RC.G.S.gold += 300; const s = RC.G.suggest(); const r = RC.G.placeAt(s.x, s.z, 'bolt'); return r.ok ? RC.V().toScreen(s.x, 1, s.z) : null; });
    check(!!bp, 'a Bolt tower can be placed next to the road');
    await page.evaluate(() => RC.step(1)); await wait(300);
    const boltId = await page.evaluate(() => RC.G.S.towers.find((t) => t.kind === 'bolt').id);
    await page.evaluate((id) => RC.towerCard(id), boltId); await wait(200);
    check(await page.evaluate(() => RC.modal() === 'tower' && /Upgrade/.test(document.getElementById('card').innerText)), 'tapping a weapon opens its upgrade and sell card');
    await page.click('[data-tup]'); await wait(200);
    check(await page.evaluate((id) => RC.G.towerById(id).lv === 2, boltId), 'upgrading a weapon raises its level');
    await page.click('[data-close]'); await wait(200);
    // a quick question pops up during the wave; a right answer pays gold
    check(await page.evaluate(() => RC.quick()), 'a quick question bubble appears during a wave');
    const g0 = await page.evaluate(() => RC.G.S.gold);
    await page.click('#quickQ'); await wait(300);
    check(await page.evaluate(() => RC.modal() === 'quiz' && /Quick question/.test(document.getElementById('card').innerText)), 'the bubble opens a quick question, and play pauses');
    const qa0 = await page.evaluate(() => RC.G.quickQuestion().a);
    await page.click(`[data-ans="${qa0}"]`); await wait(800);
    check(await page.evaluate((g) => RC.G.S.gold === g + RC.G.quickReward(), g0), 'a right quick answer pays gold');
    await page.click('[data-close]'); await wait(200);
    await page.evaluate(() => RC.step(2)); await wait(300);
    await page.screenshot({ path: path.join(out, 'meadow-wave.png') });
    await page.evaluate(() => { for (let i = 0; i < 60 && RC.G.S.phase === 'wave'; i++) RC.step(2); });
    await wait(1200);
    const won = await page.evaluate(() => [RC.G.S.phase, RC.modal(), document.getElementById('card').innerText]);
    check(won[0] === 'won' && won[1] === 'won' && /Kubernetes calls it/.test(won[2]), `wave 1 won and the card names the Kubernetes word (${won[0]}/${won[1]})`);
    await page.screenshot({ path: path.join(out, 'meadow-won.png') });
    await page.click('#bNext'); await wait(300);
    // wave 2: a question; answer it wrong: why card stays 5 s and play is paused
    await page.click('#bQuiz'); await wait(300);
    const qa = await page.evaluate(() => RC.G.question().a);
    await page.click(`[data-ans="${(qa + 1) % 3}"]`); await wait(900);
    const w = await page.evaluate(() => [RC.modal(), document.getElementById('whyOk').disabled, document.getElementById('card').innerText]);
    check(w[0] === 'why' && w[1] === true && /right answer/.test(w[2]) && /Why/.test(w[2]), 'a wrong answer shows a why card with the right answer, locked at first');
    await page.screenshot({ path: path.join(out, 'why-card.png') });
    const t0 = await page.evaluate(() => RC.G.S.t);
    await page.waitForFunction(() => !document.getElementById('whyOk').disabled, { timeout: 20000 });
    const held = await page.evaluate(() => RC_WHY.unlocked - RC_WHY.opened);
    check(held >= 5000, `why card stays locked at least 5 s (${Math.round(held)} ms)`);
    check(await page.evaluate((a) => RC.G.S.t === a, t0), 'play stayed paused under the why card');
    await page.click('#whyOk'); await wait(200);
    check(await page.evaluate(() => RC.G.S.quizQueue.length > 0 && RC.G.S.misses.length === 1), 'the missed question goes back in the queue');
    check(errors.length === 0, `no errors while playing (${errors.slice(0, 3).join(' | ')})`);
    // knowledge check: a miss is explained and asked again; all right opens chapter 2
    await page.evaluate(() => { RC.closeModal(); RC.knowledgeCheck(); });
    await page.click('#bCheck'); await wait(200);
    let asked = 0, wrongOnce = false;
    for (let i = 0; i < 8 && (await page.evaluate(() => RC.modal())) === 'quiz'; i++) {
      const a = await page.evaluate(() => { const q = document.querySelector('#card p b').innerText; return RC.QUIZ[Object.keys(RC.QUIZ).find((k) => RC.QUIZ[k].q === q)].a; });
      asked++;
      if (!wrongOnce) { wrongOnce = true; await page.click(`[data-ans="${(a + 1) % 3}"]`); await wait(800); await page.evaluate(() => RC.skipWhy()); await wait(200); continue; }
      await page.click(`[data-ans="${a}"]`); await wait(800);
      if ((await page.evaluate(() => RC.modal())) === 'right') { await page.click('[data-close]'); await wait(200); }
    }
    const end = await page.evaluate(() => [RC.modal(), document.getElementById('card').innerText, (JSON.parse(localStorage.getItem('reconcile-v3') || '{}').mastered || [])]);
    if (end[0] !== 'end') console.log('DEBUG knowledge check:', asked, end[0], end[1].slice(0, 300));
    check(asked === 5, `knowledge check re-asks the missed question (asked ${asked})`);
    check(end[0] === 'end' && /You can now/.test(end[1]) && /right answer/.test(end[1]) && /Go deeper/.test(end[1]) && /Next: Chapter 2/.test(end[1]), 'end card: you can now, misses with the right answer, go deeper, next chapter');
    check(end[2].includes('meadow'), 'passing the check masters chapter 1');
    await page.screenshot({ path: path.join(out, 'end-card.png') });
    await page.close();
  }

  // booth mode: every chapter open, nothing saved. Easy: the same game, slower.
  {
    const { page, errors } = await open('reconcile.html?booth');
    await page.evaluate(() => RC.knowAll());
    await page.click('#tChapters'); await wait(200);
    check(await page.$eval('[data-chapter="9"]', (b) => !b.disabled), 'booth mode: every chapter is open');
    await page.click('#easy'); await wait(100);
    await page.click('[data-chapter="0"]'); await wait(200); await page.click('[data-close]'); await wait(200);
    await page.evaluate(() => { const p = RC.G.suggest(); RC.G.placeAt(p.x, p.z, 'copy'); RC.G.start(); });
    // measure against the game's own clock, over at least 2 seconds of it, so a slow or busy test machine
    // (few frames a second) doesn't skew the number
    await page.waitForFunction(() => RC.G.S.t > 0, { timeout: 30000 });
    const t0 = await page.evaluate(() => [RC.G.S.t, RC.clock()]);
    // the wave moves from its first frames: game time keeps up with the clock from the start (it once stood still
    // for seconds, paying back a negative first frame)
    check(t0[0] >= t0[1] * 0.6 - 0.15, `the wave starts moving at once (game ${t0[0].toFixed(2)} s after ${t0[1].toFixed(2)} s of play)`);
    await page.waitForFunction((c) => RC.clock() - c >= 2, { timeout: 90000, polling: 100 }, t0[1]);
    const t1 = await page.evaluate(() => [RC.G.S.t, RC.clock()]);
    const rate = (t1[0] - t0[0]) / (t1[1] - t0[1]);
    check(rate > 0.4 && rate < 0.75, `Easy runs the game slower (game seconds per real second: ${rate.toFixed(2)})`);
    check(await page.evaluate(() => localStorage.getItem('reconcile-v3') === null), 'booth mode saves nothing');
    check(errors.length === 0, `booth: no errors (${errors.slice(0, 2).join(' | ')})`);
    await page.close();
  }

  // Field Guide: an idea is introduced on a card before any question asks about it
  {
    const { page, errors } = await open('reconcile.html');
    await page.click('#tChapters'); await wait(200);
    await page.click('[data-chapter="0"]'); await wait(300); await page.click('[data-close]'); await wait(300);
    const c1 = await page.evaluate(() => [RC.modal(), document.getElementById('card').innerText]);
    check(c1[0] === 'guide' && /pod/.test(c1[1]) && /field guide/i.test(c1[1]), 'chapter 1 opens with the Field Guide card for a pod');
    await page.screenshot({ path: path.join(out, 'guide-card.png') });
    await page.click('[data-close]'); await wait(200);
    check(await page.evaluate(() => RC.modal() === null && RC.guide().includes('pod')), 'the card goes into the Field Guide');
    await page.evaluate(() => { const p = RC.G.suggest(); RC.G.placeAt(p.x, p.z, 'copy'); RC.G.advance(3); }); await wait(200);
    await page.evaluate(() => RC.G.start()); await wait(300);
    await page.evaluate(() => RC.step(1)); await wait(400);
    const c2 = await page.evaluate(() => [RC.modal(), document.getElementById('card').innerText]);
    check(c2[0] === 'guide' && /new arrival/i.test(c2[1]) && /request/.test(c2[1]), `the first visitor through the gate gets an arrival card (${c2[0]}: ${String(c2[1]).slice(0, 80).replace(/\n/g, ' ')})`);
    const t0 = await page.evaluate(() => RC.G.S.t); await wait(600);
    check(await page.evaluate((a) => RC.G.S.t === a, t0), 'play pauses while a card is open');
    await page.click('[data-close]'); await wait(200);
    await page.keyboard.press('g'); await wait(200);
    const bk = await page.evaluate(() => [RC.modal(), document.getElementById('card').innerText]);
    check(bk[0] === 'book' && /pod/.test(bk[1]) && /request/.test(bk[1]), 'G opens the Field Guide with every card seen');
    await page.keyboard.press('Escape'); await wait(200);
    // a chapter's question only comes once its card has been shown
    const gate = await page.evaluate(() => { RC.startChapter(1, { quiet: true }); RC.G.S.wi = 1; const before = RC.G.question(); RC.G.learn('pending'); const after = RC.G.question(); return [before, after && after.c]; });
    check(gate[0] === null && gate[1] === 'pending', 'no question before its card; one comes after it');
    check(errors.length === 0, `field guide: no errors (${errors.slice(0, 2).join(' | ')})`);
    await page.close();
  }

  // attract mode: idle on the title and the game plays itself; ?demo=1 starts and loops it; any input ends it and does
  // nothing else; it never saves; reduced motion keeps it from starting by itself
  {
    // its own page: storage seeded before the game loads (the usual open() clears it), and every write counted
    const openDemo = async (file, { reduced = false, vp = { width: 1440, height: 900 } } = {}) => {
      const page = await browser.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(String(e)));
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
      await page.setViewport(vp);
      if (reduced) await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
      await page.evaluateOnNewDocument(() => {
        if (!sessionStorage.getItem('seeded')) {
          localStorage.clear();
          localStorage.setItem('reconcile-v3', JSON.stringify({ theme: 'light', motion: true, sound: true, easy: false, stars: 2, earned: 55, guide: ['pod'], ups: {}, mastered: [], best: {}, power: null }));
          localStorage.setItem('example-other-key', 'left alone');
          sessionStorage.setItem('seeded', '1');
        }
        window.__writes = 0;
        for (const f of ['setItem', 'removeItem', 'clear']) { const o = Storage.prototype[f]; Storage.prototype[f] = function (...a) { window.__writes++; return o.apply(this, a); }; }
      });
      await page.goto('file://' + path.join(ROOT, file.split('?')[0]) + (file.includes('?') ? '?' + file.split('?')[1] : ''));
      return { page, errors };
    };
    const snap = (page) => page.evaluate(() => JSON.stringify(Object.keys(localStorage).sort().map((k) => [k, localStorage.getItem(k)])) + '|' + JSON.stringify(Object.keys(sessionStorage).sort().map((k) => [k, sessionStorage.getItem(k)])) + '|' + document.cookie);

    // run the demo's own clock from the test (RC.hold + RC.tick: the same frame code, 20 frames a second, drawn once at
    // the end), so a busy machine drawing few real frames can't make it time out
    const run = (page, sec, until) => page.evaluate((sec, until) => { const f = { wave: () => RC.G.S.phase === 'wave' && RC.G.S.t > 3, asked: () => RC.G.S.asked.length > 0, end: () => RC.demoStep() === 'end', over: () => !RC.demo() }[until] || (() => false); for (let i = 0; i < sec * 20 && !f(); i += 10) RC.tick(0.05, 10, false); RC.tick(0.05); return f(); }, sec, until);

    for (const file of ['reconcile.html', 'reconcile-open.html']) {
      const { page, errors } = await openDemo(`${file}?demo=1`);
      await page.waitForFunction(() => window.RC && RC.demo(), { timeout: 30000 }).catch(() => {});
      const s0 = await snap(page);
      const st = await page.evaluate(() => ({ demo: RC.demo(), title: RC.title(), ch: RC.G.ch.id, wi: RC.G.S.wi, hud: getComputedStyle(document.getElementById('hud')).display, label: getComputedStyle(document.getElementById('demoLabel')).display, text: document.getElementById('demoLabel').innerText }));
      check(st.demo && !st.title && st.ch === 'meadow' && st.wi === 3 && st.hud !== 'none', `${file}?demo=1: the demo starts straight away on Chapter 1, wave 4, with the game screen (${JSON.stringify(st)})`);
      check(st.label !== 'none' && /DEMO/.test(st.text) && /press any key/.test(st.text), `${file}?demo=1: the DEMO · press any key label shows (${st.label}, ${st.text})`);
      // on its own real frames, the player starts working the plan (+ on Towers I want) within seconds
      const live = await page.waitForFunction(() => RC.G.S.draft.want > 0, { timeout: 45000, polling: 100 }).then(() => true, () => false);
      check(live, `${file}: on its own clock the demo player starts changing the plan (Towers I want ${await page.evaluate(() => RC.G.S.draft.want)})`);
      await page.evaluate(() => RC.hold(true));
      // the scripted player really plays: it raises the plan to 4 and applies it, the robot builds, the wave runs
      await run(page, 30, 'wave');
      const p1 = await page.evaluate(() => ({ phase: RC.G.S.phase, want: RC.G.S.plan.want, up: RC.G.copies().filter((t) => t.state === 'up').length, t: RC.G.S.t, served: RC.G.S.earned }));
      await run(page, 3);
      const p2 = await page.evaluate(() => ({ t: RC.G.S.t, served: RC.G.S.earned, demo: RC.demo() }));
      check(p1.phase === 'wave' && p1.want === 4 && p1.up >= 4 && p2.t > p1.t && p2.served >= p1.served && p2.demo, `${file}: the demo player sets the plan to 4, the robot builds 4 towers, and the wave plays on (${JSON.stringify(p1)} → ${JSON.stringify(p2)})`);
      if (file === 'reconcile.html') {
        await page.screenshot({ path: path.join(out, 'demo-wave.png') });
        // a right answer to a quick question, as a good player would
        await run(page, 30, 'asked');
        const qa = await page.evaluate(() => RC.G.S.asked.map((a) => a.right));
        check(qa.length > 0 && qa.every(Boolean), `the demo player answers its quick question right (${JSON.stringify(qa)})`);
      }
      check(await snap(page) === s0 && await page.evaluate(() => window.__writes === 0), `${file}: nothing is written to storage while the demo plays (writes: ${await page.evaluate(() => window.__writes)})`);
      // Enter would press Play on the title: here it only ends the demo
      await page.keyboard.press('Enter'); await wait(300);
      const ex = await page.evaluate(() => ({ demo: RC.demo(), title: RC.title(), modal: RC.modal(), ch: RC.G.ch.id, label: getComputedStyle(document.getElementById('demoLabel')).display, focus: document.activeElement.id }));
      check(!ex.demo && ex.title && ex.modal === null && ex.ch === 'volcano' && ex.label === 'none' && ex.focus === 'tPlay', `${file}: a key press ends the demo and goes back to the title without starting a game (${JSON.stringify(ex)})`);
      check(await snap(page) === s0 && await page.evaluate(() => window.__writes === 0), `${file}: storage is byte-for-byte the same after the demo`);
      // after input, ?demo=1 stops looping: 3 s of title later it still shows the title
      await page.evaluate(() => RC.tick(0.05, 60));
      check(await page.evaluate(() => !RC.demo() && RC.title()), `${file}: after a key press the loop stops and the title stays`);
      // a click where Play will appear ends the demo and doesn't press Play
      await page.evaluate(() => { RC.startDemo(); RC.tick(0.05, 20); });
      check(await page.evaluate(() => RC.demo()), `${file}: the demo can start again from the title`);
      // where Play sits on the title at 1440 × 900 (the title is hidden while the demo runs)
      await page.mouse.click(420, 650); await wait(300);
      const ck = await page.evaluate(() => ({ demo: RC.demo(), title: RC.title(), modal: RC.modal(), ch: RC.G.ch.id }));
      check(!ck.demo && ck.title && ck.modal === null && ck.ch === 'volcano', `${file}: a click ends the demo and is not passed on to the title (${JSON.stringify(ck)})`);
      check(await snap(page) === s0 && await page.evaluate(() => window.__writes === 0), `${file}: storage is still unchanged after a second demo`);
      check(errors.length === 0, `${file} demo: no errors (${errors.slice(0, 2).join(' | ')})`);
      await page.close();
    }

    // the loop: the demo goes back to the title, then starts again after about 2 s
    {
      const { page, errors } = await openDemo('reconcile.html?demo=1');
      await page.waitForFunction(() => window.RC && RC.demo(), { timeout: 30000 }).catch(() => {});
      await page.evaluate(() => { RC.hold(true); RC.stopDemo(); RC.tick(0.05, 30); });
      const back = await page.evaluate(() => ({ demo: RC.demo(), title: RC.title() }));
      await page.evaluate(() => RC.tick(0.05, 15));
      check(!back.demo && back.title && await page.evaluate(() => RC.demo()), `?demo=1 loops: back to the title, then the demo again after 2 s (${JSON.stringify(back)})`);
      check(errors.length === 0, `demo loop: no errors (${errors.slice(0, 2).join(' | ')})`);
      await page.close();
    }
    // ?label=0 hides the label
    {
      const { page } = await openDemo('reconcile.html?demo=1&label=0');
      await page.waitForFunction(() => window.RC && RC.demo(), { timeout: 30000 }).catch(() => {});
      const l = await page.evaluate(() => ({ demo: RC.demo(), label: getComputedStyle(document.getElementById('demoLabel')).display }));
      check(l.demo && l.label === 'none', `?demo=1&label=0: the demo runs with no label (${JSON.stringify(l)})`);
      await page.close();
    }
    // idle on the title (shortened with the test-only ?idle=3, counted in title frames): the demo starts by itself; a tap ends it, on a phone too
    {
      const { page, errors } = await openDemo('reconcile.html?idle=3', { vp: { width: 390, height: 844, isMobile: true, hasTouch: true } });
      await page.waitForFunction(() => window.RC && RC.title(), { timeout: 30000 }).catch(() => {});
      const early = await page.evaluate(() => { RC.hold(true); RC.tick(0.05, 30); return RC.demo(); });
      await page.evaluate(() => RC.tick(0.05, 40));
      check(!early && await page.evaluate(() => RC.demo()), 'idle on the title: the demo starts by itself (not before the idle time)');
      await page.screenshot({ path: path.join(out, 'demo-390.png') });
      await page.touchscreen.tap(195, 500); await wait(300);
      check(await page.evaluate(() => !RC.demo() && RC.title() && RC.modal() === null), 'a tap ends the demo and goes back to the title');
      check(errors.length === 0, `idle demo: no errors (${errors.slice(0, 2).join(' | ')})`);
      await page.close();
    }
    // reduced motion: the demo does not start by itself, but ?demo=1 still works
    {
      const { page } = await openDemo('reconcile.html?idle=2', { reduced: true });
      await page.waitForFunction(() => window.RC && RC.title(), { timeout: 30000 }).catch(() => {});
      await page.evaluate(() => { RC.hold(true); RC.tick(0.05, 100); });
      check(await page.evaluate(() => !RC.demo() && RC.title()), 'with reduced motion the demo does not start by itself (5 s of title with ?idle=2)');
      await page.close();
      const r2 = await openDemo('reconcile.html?demo=1', { reduced: true });
      await r2.page.waitForFunction(() => window.RC && RC.demo(), { timeout: 30000 }).catch(() => {});
      check(await r2.page.evaluate(() => RC.demo()), 'with reduced motion ?demo=1 still starts the demo');
      await r2.page.close();
    }
    // a whole demo run: it plays the wave to the end, shows the cleared card, goes back to the title, and saves nothing
    {
      const { page, errors } = await openDemo('reconcile.html?demo=1&label=0');
      await page.waitForFunction(() => window.RC && RC.demo(), { timeout: 30000 }).catch(() => {});
      await page.evaluate(() => RC.hold(true));
      const s0 = await snap(page);
      await run(page, 60, 'end');
      const w = await page.evaluate(() => ({ step: RC.demoStep(), phase: RC.G.S.phase, hearts: RC.G.S.hearts, modal: RC.modal(), card: document.getElementById('card').innerText.slice(0, 40) }));
      check(w.step === 'end' && w.phase === 'won' && w.hearts >= 8 && w.modal === 'won', `a whole demo wins its wave like a good player (${JSON.stringify(w)})`);
      await run(page, 6, 'over');
      check(await page.evaluate(() => !RC.demo() && RC.title()), 'after the wave the demo goes back to the title by itself');
      check(await snap(page) === s0 && await page.evaluate(() => window.__writes === 0), 'a whole demo run leaves storage byte-for-byte the same');
      check(errors.length === 0, `whole demo: no errors (${errors.slice(0, 2).join(' | ')})`);
      await page.close();
    }
  }

  // screenshots of other chapters, desktop and phone, light and dark
  const shots = [['canyon', 1, { width: 1440, height: 900 }, 'light'], ['volcano', 4, { width: 1440, height: 900 }, 'dark'], ['caves', 7, { width: 1280, height: 800 }, 'light'], ['harbor', 6, { width: 390, height: 844, isMobile: true, hasTouch: true }, 'light'], ['keep', 9, { width: 390, height: 844, isMobile: true, hasTouch: true }, 'dark']];
  for (const [id, i, vp, scheme] of shots) {
    const { page, errors } = await open('reconcile.html', vp, scheme);
    await page.evaluate((n, dark) => { RC.knowAll(); RC.startChapter(n, { quiet: true }); if (dark) document.getElementById('bTheme').click(); }, i, scheme === 'dark');
    await page.evaluate(() => { RC.G.S.gold = 9999; RC.G.S.phase = 'build'; for (let i = 0; i < 3; i++) RC.G.buyMachine(); RC.G.setDraft('want', 8); RC.G.apply(); RC.step(6); RC.G.S.earnedBefore = 99999; for (const k of ['goo', 'cannon', 'fire', 'frost', 'mortar', 'lightning', 'laser', 'sniper', 'bomber', 'bolt']) { const p = RC.G.suggest(); if (p) RC.G.placeAt(p.x, p.z, k); } RC.step(4); RC.G.start(); RC.step(6); });
    await wait(1500);
    await page.screenshot({ path: path.join(out, `${id}-${vp.width}-${scheme}.png`) });
    check(errors.length === 0, `${id}: no errors (${errors.slice(0, 2).join(' | ')})`);
    await page.close();
  }
  await browser.close();
  console.log(fails.length ? `\n${fails.length} FAILED` : '\nall passed');
  process.exit(fails.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
