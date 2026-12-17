import { createGame, CHAPTERS, T, versionExists } from '../src/sim.js';
// Test players: a good player who uses each lesson, and one who leaves one lesson step out.
// NEED is how many towers a good player uses per wave; UPS the upgrades they would have by then.
export const NEED = { meadow:[1,2,3,4,4], canyon:[6,8,8,11], snow:[8,8,10,12], swamp:[9,10,12], volcano:[9,10,12], autumn:[10,11,13], harbor:[8,9,12], caves:[10,12,14], sky:[10,12,14], keep:[12,13,16] };
// upgrades a player who answers every question right would have at the start of each chapter
export const UPS = [{},{dmg:1,range:1,rate:1,coins:1},{dmg:2,range:1,rate:1,blast:1,slow:1,coins:1},{dmg:2,range:2,rate:2,blast:1,slow:1,coins:1},{dmg:2,range:2,rate:2,blast:1,slow:1,coins:2},{dmg:2,range:2,rate:2,blast:2,slow:2,coins:2},{dmg:3,range:2,rate:2,blast:2,slow:2,coins:2},{dmg:3,range:2,rate:3,blast:2,slow:2,coins:2},{dmg:3,range:3,rate:3,blast:2,slow:2,coins:2},{dmg:3,range:3,rate:3,blast:2,slow:2,coins:3}];
// play one wave with n towers; skip = the one lesson step left out
export function playWave(chId, wi, n, mult, skip='', ups) {
  const ch = CHAPTERS.find(c=>c.id===chId);
  const saved = ch.waves.map(w=>w.hp);
  ch.waves[wi].hp = mult;
  const G = createGame({ chapter: chId, ups: ups ?? UPS[ch.n-1] });
  const S = G.S;
  // jump to the wave with the right state
  for (let i=0;i<wi;i++){ S.phase='won'; G.next(); }
  const w = G.wave(), H = w.hint||{};
  S.gold = 99999; S.power = { freeze:0, boost:0, golden:0 };
  const extra = (G.has('job')||G.has('cron')) ? 2 : 0;
  const vaultN = G.has('vault') && skip!=='vault' ? Math.min(4, Math.max(2, Math.floor(n/3))) : 0;
  const need = n + extra;
  while (S.machines.length * 4 < need + 4 && G.has('machine') && skip!=='machine') G.buyMachine();
  const placeBest = (kind) => { const p = G.suggest(); if (p) G.placeAt(p.x, p.z, kind); };
  if (G.has('hand')) for (let i=G.copies().length;i<n;i++) placeBest('copy');
  const good = () => { let v = S.plan.ver; if (!versionExists(v)) v = S._good || 1; return v; };
  const set = (inWave) => {
    if (versionExists(S.plan.ver)) S._good = S.plan.ver;
    if (!S.plan.on) return;
    if (skip!=='plan') G.setDraft('want', n - vaultN);
    if (G.has('version') && skip!=='version') { if (H.version) G.setDraft('ver', H.version); if (!versionExists(S.draft.ver)) G.setDraft('ver', good()); }
    if (G.has('memory') && skip!=='memory') G.setDraft('mem', 512);
    if (G.has('ready') && skip!=='ready') G.setDraft('ready', true);
    if (G.has('vault')) G.setDraft('vault', vaultN);
    if (G.has('auto') && skip!=='auto') { G.setDraft('autoMax', 20); G.setDraft('autoOn', true); G.setDraft('autoMin', 4); G.setDraft('autoMax', n); }
    if (G.has('daemon') && skip!=='daemon' && !S.daemon.on) G.setDaemon(true);
    if (G.dirty()) G.apply();
  };
  set(false);
  if (G.has('cron') && skip!=='cron') placeBest('bell');
  // let the robot build before the wave
  G.advance(12); // the build phase has no timer: let the robot finish
  const r = G.start();
  let k=0;
  while (S.phase==='wave' && k++<8000) {
    G.step(T.dt);
    if (k%4===0) {
      set(true);
      if (G.has('hand') && skip!=='rebuild') for (const t of S.towers) if (t.state==='broken') G.tapSpot(t.spot);
      if (G.has('job') && skip!=='job' && S.reqs.length>6 && S.towers.filter(t=>t.kind==='job').length<1) placeBest('job');
    }
  }
  ch.waves.forEach((w2,i)=>{ w2.hp = saved[i]; });
  return { won: S.phase==='won', hearts: S.hearts, t: S.t };
}
