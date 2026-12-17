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
