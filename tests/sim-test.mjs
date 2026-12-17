// Rules tests (Node, no browser): node tests/sim-test.mjs
import { createGame, CHAPTERS, QUIZ, T, versionExists } from '../src/sim.js';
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
  const G = createGame({ chapter: 'canyon' });
  const q = G.question(); check(!!q, 'chapter 2 offers a question in the build phase');
  const wrong = (q.a + 1) % q.opts.length;
  const r = G.answer(q.id, wrong);
  check(!r.right && G.S.misses.some((m) => m.id === q.id), 'a wrong answer is recorded as a miss');
  check(G.S.quizQueue.at(-1) === q.id, 'the missed question goes back in the queue');
  check(G.question() === null, 'one question per build phase');
  const before = G.S.stars, gold = G.S.gold;
  G.S.phase = 'won'; G.next();
  const q2 = G.question(); G.answer(q2.id, q2.a);
  check(G.S.stars === before + 1 && G.S.gold === gold + 20, 'a right answer gives a star and 20 gold');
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
console.log(`\nwave play time, all chapters: ${(total / 60).toFixed(1)} min`);
console.log(fails.length ? `\n${fails.length} FAILED` : '\nall passed');
process.exit(fails.length ? 1 : 0);
