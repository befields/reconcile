// Rules tests (Node, no browser): node tests/sim-test.mjs
import { createGame, CHAPTERS, QUIZ, T, KINDS, versionExists, GUIDE, TEACH } from '../src/sim.js';
const ALLC = Object.keys(GUIDE);
import { playWave, NEED } from './players.mjs';
const fails = [];
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) fails.push(what); };

// 1. A player who uses each lesson wins every wave of every chapter.
let total = 0;
for (const ch of CHAPTERS) ch.waves.forEach((w, wi) => {
  const r = playWave(ch.id, wi, NEED[ch.id][wi], w.hp);
  total += r.t;
  check(r.won, `${ch.id}/${w.id}: the good player wins (hearts ${r.hearts}, ${r.t.toFixed(0)} s)`);
});
// 2. You can only win by understanding: leave the lesson out and the wave is lost.
const SKIP = { 'meadow/break': 'rebuild', 'meadow/plan': 'plan', 'canyon/room': 'machine', 'snow/v2': 'version', 'snow/live': 'version', 'swamp/stuck': 'version', 'swamp/safe': 'version', 'swamp/boss': 'version', 'volcano/oom': 'memory', 'volcano/loop': 'memory', 'volcano/boss': 'memory', 'autumn/cold': 'ready', 'harbor/job': 'job', 'caves/beacon': 'daemon' };
for (const [k, skip] of Object.entries(SKIP)) {
  const [id, wid] = k.split('/'); const ch = CHAPTERS.find((c) => c.id === id); const wi = ch.waves.findIndex((w) => w.id === wid);
  const r = playWave(id, wi, NEED[id][wi], ch.waves[wi].hp, skip);
  check(!r.won, `${k}: leaving out "${skip}" loses the wave`);
}
// 3. Wave play time per chapter stays short (a chapter is about 5 minutes with reading).
for (const ch of CHAPTERS) {
  const t = ch.waves.reduce((a, w, wi) => a + playWave(ch.id, wi, NEED[ch.id][wi], w.hp).t, 0);
  check(t <= 330, `${ch.id}: waves take ${t.toFixed(0)} s in total`);
}
// 4. Questions: a wrong answer records the miss and the question comes back later in the chapter.
{
  const G = createGame({ chapter: 'canyon', known: ALLC });
  const q = G.question(); check(!!q, 'chapter 2 offers a question in the build phase');
  const wrong = (q.a + 1) % q.opts.length;
  const r = G.answer(q.id, wrong);
  check(!r.right && G.S.misses.some((m) => m.id === q.id), 'a wrong answer is recorded as a miss');
  check(G.S.quizQueue.at(-1) === q.id, 'the missed question goes back in the queue');
  check(G.question() === null, 'one question per build phase');
  const before = G.S.stars, gold = G.S.gold;
  G.S.phase = 'won'; G.next();
  const q2 = G.question(); G.answer(q2.id, q2.a);
  check(G.S.stars === before + 1 && G.S.gold === gold + G.bigReward(), 'a right answer between waves gives a star and big gold');
  check(Object.values(G.S.power).reduce((a, b) => a + b, 0) === 2, 'a right answer gives a power-up');
  check(G.checkList().length === 4 && G.checkList().every((x) => QUIZ[x.id]), 'the knowledge check asks all 4 chapter questions');
}
// 5. Every chapter's questions exist and have a why.
for (const ch of CHAPTERS) check(ch.quiz.every((id) => QUIZ[id] && QUIZ[id].why && QUIZ[id].opts[QUIZ[id].a]), `${ch.id}: questions are complete`);
// 6. Hands off: once the robot runs the plan, tapping a tower by hand doesn't build and says why.
{
  const G = createGame({ chapter: 'meadow' });
  check(G.start().ok === false, 'wave 1 waits until you build a tower');
  { const rp = G.S.paths[0].at(12); check(G.placeAt(rp.x, rp.z, 'copy').reason === 'blocked', 'you cannot build on the road'); }
  const p = G.suggest();
  check(G.placeAt(p.x, p.z, 'copy').ok && G.copies().length === 1, 'wave 1: you build a tower by hand anywhere next to the road');
  check(G.placeAt(p.x + 0.5, p.z, 'copy').reason === 'blocked', 'you cannot build on top of another tower');
  check(G.placeAt(-29, 18, 'copy').reason === 'blocked', 'you cannot build far from the road');
  while (!G.has('plan')) { G.S.phase = 'won'; G.next(); }
  const r = G.tapSpot(G.copies()[0].spot);
  check(r.reason === 'hands-off' && G.S.events.some((e) => e.type === 'hands-off'), 'with the plan on, tapping a tower by hand is refused with a hands-off event');
  const q = G.suggest(); const m = G.placeAt(q.x, q.z, 'copy');
  G.setDraft('want', G.S.plan.want + 1); G.apply(); G.advance(3);
  check(m.mark && G.towerOn(G.spots().find((s) => s.by === 'player' && Math.hypot(s.x - q.x, s.z - q.z) < 0.01).id), 'with the plan on, a spot you mark is where the robot builds next');
}
// Machines are room: 4 towers each; with no room, the robot's extra copies wait as Pending.
{
  const G = createGame({ chapter: 'canyon' }); const S = G.S;
  G.setDraft('want', S.machines.length * 4 + 3); G.apply(); G.advance(3);
  check(S.pending === 3 && G.copies().length === S.machines.length * 4, `no room: 3 copies wait as Pending (${S.pending})`);
  S.gold = 999; G.buyMachine(); G.advance(3);
  check(S.pending === 0, 'a new machine gives them room');
}
// 7. Versions 7 to 9 don't exist; towers asking for them can't start.
check(versionExists(6) && !versionExists(7), 'versions 1-6 exist, 7+ do not');
// 8. Rolling update keeps most towers serving: never below want - 25% (rounded down) while it swaps.
{
  const G = createGame({ chapter: 'snow' }); const S = G.S;
  G.setDraft('want', 8); G.apply(); G.advance(10);
  G.setDraft('ver', 2); G.apply();
  let low = 99; for (let i = 0; i < 400; i++) { G.step(T.dt); low = Math.min(low, G.copies().filter((t) => t.state === 'up').length); }
  check(low >= 8 - 2, `rolling update: at least 6 of 8 towers stay up (lowest ${low})`);
  check(G.copies().filter((t) => t.state === 'up' && t.ver === 2).length === 8, 'rolling update finishes with 8 towers on model 2');
}
// 8b. ...and an old copy that is already down doesn't count as available: with two old copies down,
// the rolling update removes those first and keeps the 6 that still serve until new ones are up.
{
  const G = createGame({ chapter: 'snow' }); const S = G.S;
  G.setDraft('want', 8); G.apply(); G.advance(10);
  G.copies().slice(0, 2).forEach((t) => { t.state = 'oom'; });
  G.setDraft('ver', 2); G.apply();
  let low = 99; for (let i = 0; i < 400; i++) { G.step(T.dt); low = Math.min(low, G.copies().filter((t) => t.state === 'up').length); }
  check(low >= 8 - 2, `rolling update with 2 old copies down: never fewer than 6 serving (lowest ${low})`);
}
// 8c. Events keep their own name: a served visitor is a "served" event (coins, sounds and unlocks listen for it).
{
  const G = createGame({ chapter: 'meadow' }); G.S.gold = 9999;
  for (let i = 0; i < 4; i++) { const p = G.suggest(); G.placeAt(p.x, p.z, 'copy'); }
  G.advance(10); G.start();
  const evs = G.advance(30);
  check(evs.some((e) => e.type === 'served' && e.visitor && e.reward > 0) && !evs.some((e) => e.type in KINDS), `served events are named "served" and carry the visitor's kind (${evs.filter((e) => e.type === 'served').length} served)`);
}
// 8d. Losing the same wave again at the very same second still counts as a new loss (the retry card keys on it).
{
  const G = createGame({ chapter: 'meadow' }); const S = G.S;
  const p0 = G.suggest(); G.placeAt(p0.x, p0.z, 'copy'); G.advance(10);
  G.start(); S.hearts = 0; G.step(T.dt);
  const t1 = S.t, n1 = S.losses; G.next(); const p1 = G.suggest(); G.placeAt(p1.x, p1.z, 'copy'); G.advance(10); G.start(); S.hearts = 0; G.step(T.dt);
  check(S.phase === 'lost' && n1 === 1 && S.losses === 2 && S.t === t1, `a second loss at the very same second is counted separately (t ${t1.toFixed(2)} then ${S.t.toFixed(2)}, losses ${S.losses})`);
}
// Weapon towers: unlock by gold earned, wear visitors down but never finish them, upgrade and sell.
{
  const G = createGame({ chapter: 'meadow' }); const S = G.S;
  check(G.unlocked('bolt') && !G.unlocked('bomber'), 'the Bolt tower is open from the start; the Bomber needs gold earned first');
  check(createGame({ chapter: 'meadow', earned: 1200 }).unlocked('bomber'), 'earning 1200 gold in total unlocks the Bomber drone');
  check(createGame({ chapter: 'meadow', earned: 100 }).unlocked('job'), 'Job catapults unlock with gold too, not by chapter');
  S.gold = 500; const p = G.suggest(); check(G.placeAt(p.x, p.z, 'bolt').ok, 'you can place a Bolt tower next to the road');
  const b = S.towers.find((t) => t.kind === 'bolt'); G.advance(2);
  const c = G.towerUpgradeCost(b.id); check(G.upgradeTower(b.id).ok && b.lv === 2 && S.gold === 500 - 35 - c, 'a weapon tower upgrades with gold');
  const before = S.gold; check(G.sellTower(b.id).ok && S.gold > before, 'a weapon tower can be sold');
  const q = G.suggest(); G.placeAt(q.x, q.z, 'sniper'); // locked
  check(!S.towers.some((t) => t.kind === 'sniper'), 'locked towers cannot be placed');
  // only weapon towers, no app towers: nobody gets served, but visitors are worn down
  const H = createGame({ chapter: 'meadow', earned: 5000 }); H.S.gold = 9999;
  for (let i = 0; i < 6; i++) { const s2 = H.suggest(); H.placeAt(s2.x, s2.z, 'cannon'); }
  const s3 = H.suggest(); H.placeAt(s3.x, s3.z, 'copy'); H.S.towers.find((t) => t.kind === 'copy').state = 'gone'; H.step(0.05);
  H.advance(2); H.start(); let low = 1; for (let i = 0; i < 600 && H.S.phase === 'wave'; i++) { H.step(0.05); for (const r of H.S.reqs) low = Math.min(low, r.hp / r.max); }
  check(H.S.served === 0 && low >= 0.079, `weapon towers alone wear visitors down (to ${Math.round(low * 100)}%) but serve nobody`);
}
// Towers only break when a raider attacks; every normal wave ends with a slow mini-boss.
{
  const G = createGame({ chapter: 'meadow' });
  check(G.S.spawnList.at(-1).type === 'brute' && KINDS.brute.speed < KINDS.walker.speed, 'a wave ends with a slow mini-boss');
  while (G.wave().id !== 'break') { G.S.phase = 'won'; G.next(); }
  check(G.S.spawnList.filter((x) => x.type === 'raider').length === 3, 'the "Copies break" wave sends raiders to break towers');
  check(KINDS.brute.reward > KINDS.walker.reward && KINDS.boss.reward > KINDS.brute.reward, 'stronger visitors pay more gold');
}
// Questions during a wave pay gold; questions between waves pay much more.
{
  const G = createGame({ chapter: 'canyon', known: ALLC }); const S = G.S;
  check(G.quickQuestion() === null, 'no quick questions in the build phase');
  const p = G.suggest(); S.gold = 999; G.setDraft('want', 4); G.apply(); G.advance(4); G.start();
  const q = G.quickQuestion(); const g0 = S.gold; const r = G.answerQuick(q.id, q.a);
  check(r.right && S.gold === g0 + G.quickReward(), 'a right quick question during a wave pays gold');
  const q2 = G.quickQuestion(); G.answerQuick(q2.id, (q2.a + 1) % 3);
  check(S.quickQueue.includes(q2.id), 'a missed quick question comes back');
  check(G.bigReward() > 2 * G.quickReward(), 'a question between waves pays much more');
  void p;
}
// Quick questions come from their own pool, so they don't repeat the between-wave questions; the pool never runs dry.
{
  for (const ch of CHAPTERS) {
    check((ch.quick || []).length >= 5 && ch.quick.every((id) => QUIZ[id] && !ch.quiz.includes(id)), `${ch.id}: at least 9 questions in its bank (${ch.quick.length + ch.quiz.length})`);
    const G = createGame({ chapter: ch.id, known: ALLC }); G.S.gold = 9999; { const s = G.suggest(); G.placeAt(s.x, s.z, "copy"); G.advance(4); } G.start();
    const bank = [...ch.quick, ...ch.quiz];
    check(G.S.quickQueue.slice(0, bank.length).every((id) => bank.includes(id)), `${ch.id}: a wave asks this chapter's questions first`);
    check(createGame({ chapter: ch.id }).S.gold >= 200, `${ch.id}: starts with at least 200 gold`);
    const seen = [];
    for (let i = 0; i < 30; i++) { const q = G.quickQuestion(); if (!q) break; seen.push(q.id); G.answerQuick(q.id, q.a); }
    check(seen.length === 30, `${ch.id}: quick questions keep coming (${seen.length})`);
    const repeatsClose = seen.some((id, i) => seen.slice(Math.max(0, i - 4), i).includes(id));
    check(!repeatsClose, `${ch.id}: a question answered right doesn't come back within the next 4`);
  }
  // a question answered right isn't asked again in the chapter, between waves or during them
  {
    const G = createGame({ chapter: 'snow', known: ALLC }); G.S.gold = 9999; G.start();
    const q = G.quickQuestion(); G.answerQuick(q.id, q.a);
    G.S.phase = 'build'; G.S.quizDone = false;
    const seenBig = [];
    for (let i = 0; i < 8; i++) { G.S.quizDone = false; const b = G.question(); if (!b) break; seenBig.push(b.id); G.answer(b.id, b.a); }
    check(!seenBig.includes(q.id) && new Set(seenBig).size === seenBig.length, `between-wave questions skip ones already answered right (${seenBig.length} asked)`);
  }
  // raiders light a fuse first: shoot one down in time and no tower breaks
  {
    const G = createGame({ chapter: 'canyon' }); const S = G.S; S.gold = 9999;
    G.setDraft('want', 4); G.apply(); G.advance(12); G.start();
    S.spawnList = [{ at: 0, type: 'raider', path: 0 }];
    let fused = null;
    for (let i = 0; i < 2000 && !fused; i++) { G.step(T.dt); fused = S.reqs.find((r) => r.type === 'raider' && r.aim != null); }
    check(!!fused, 'a raider stops and lights its fuse near a tower');
    fused.hp = 0;
    let broke = false; for (let i = 0; i < 100; i++) { G.step(T.dt); if (S.events.some((e) => e.type === 'break')) broke = true; }
    check(!broke, 'a raider shot down before its fuse runs out breaks nothing');
  }
  // Field Guide: every question needs a card; every card a question needs is taught in a wave (or by an arrival);
  // playing the chapters in order, a question never comes before its card, and every wave from the 2nd has one to ask
  {
    check(Object.values(QUIZ).every((q) => GUIDE[q.c]), 'every question is tied to a Field Guide card');
    const taught = new Set(Object.values(TEACH).flat());
    check(Object.values(QUIZ).every((q) => taught.has(q.c)), 'every card a question needs is taught by some wave');
    const known = [];
    let early = 0, empty = [];
    for (const ch of CHAPTERS) {
      const G = createGame({ chapter: ch.id, known: known.slice() });
      ch.waves.forEach((w, wi) => {
        G.S.wi = wi; G.S.phase = 'build'; G.S.quizDone = false;
        for (const c of TEACH[`${ch.id}/${w.id}`] || []) { G.learn(c); if (!known.includes(c)) known.push(c); }
        const q = G.question();
        if (q && !known.includes(q.c)) early++;
        if (!q && !(ch.n === 1 && wi === 0)) empty.push(`${ch.id}/${w.id}`);
        if (q) G.answer(q.id, q.a);
      });
      check(ch.quiz.every((id) => known.includes(QUIZ[id].c)), `${ch.id}: its knowledge check only asks about cards already shown`);
    }
    check(early === 0, 'no question comes before its card');
    check(empty.length === 0, `every wave from the 2nd has a question to ask (${empty.join(', ')})`);
  }
  const ids = Object.keys(QUIZ); check(ids.length >= 90, `the game has ${ids.length} questions`);
  check(Object.values(QUIZ).every((q) => q.opts.length === 3 && q.a >= 0 && q.a < 3 && q.why), 'every question has 3 options, an answer and a why');
}
console.log(`\nwave play time, all chapters: ${(total / 60).toFixed(1)} min`);
console.log(fails.length ? `\n${fails.length} FAILED` : '\nall passed');
process.exit(fails.length ? 1 : 0);
