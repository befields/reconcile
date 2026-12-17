import { createGame, CHAPTERS, T, versionExists } from '../src/sim.js';
// Test players: a good player who uses each lesson, and one who leaves one lesson step out.
// NEED is how many towers a good player uses per wave; UPS the upgrades they would have by then.
export const NEED = { meadow:[1,2,3,4,4], canyon:[6,8,8,11], snow:[8,8,10,12], swamp:[9,10,12], volcano:[9,10,12], autumn:[10,11,13], harbor:[8,9,12], caves:[10,12,14], sky:[10,12,14], keep:[12,13,16] };
// upgrades a player who answers every question right would have at the start of each chapter
export const UPS = [{},{dmg:1,range:1,rate:1,coins:1},{dmg:2,range:1,rate:1,blast:1,slow:1,coins:1},{dmg:2,range:2,rate:2,blast:1,slow:1,coins:1},{dmg:2,range:2,rate:2,blast:1,slow:1,coins:2},{dmg:2,range:2,rate:2,blast:2,slow:2,coins:2},{dmg:3,range:2,rate:2,blast:2,slow:2,coins:2},{dmg:3,range:2,rate:3,blast:2,slow:2,coins:2},{dmg:3,range:3,rate:3,blast:2,slow:2,coins:2},{dmg:3,range:3,rate:3,blast:2,slow:2,coins:3}];
function cov(G, sp){ let c=0; for(const p of G.S.paths) for(let d=0;d<p.len;d+=0.5){const q=p.at(d); if((q.x-sp.x)**2+(q.z-sp.z)**2<=T.range**2)c+=0.5;} return c; }
function siteCov(G, s){ return [[-1.5,-1.4],[1.5,-1.4],[-1.5,1.4],[1.5,1.4]].reduce((a,[dx,dz])=>a+cov(G,{x:s.x+dx,z:s.z+dz}),0); }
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
  const sites = ch.sites.filter(s=>!S.machines.some(m=>m.id===s.id)).sort((a,b)=>siteCov(G,b)-siteCov(G,a));
  while (G.spots().length < need + 4 && sites.length && G.has('machine')) G.buyMachine(sites.shift().id);
  if (G.has('hand')) {
    const free = G.spots().filter(s=>!G.towerOn(s.id)).sort((a,b)=>cov(G,b)-cov(G,a));
    for (let i=G.copies().length;i<n && free.length;i++) G.tapSpot(free.shift().id);
  }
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
  if (G.has('cron') && skip!=='cron') { for (let i=0;i<1;i++){ const f=G.spots().filter(s=>!G.towerOn(s.id)).sort((a,b)=>cov(G,b)-cov(G,a))[0]; if (f) G.tapSpot(f.id,'bell'); } }
  // let the robot build before the wave
  G.advance(3);
  const r = G.start();
  let k=0;
  while (S.phase==='wave' && k++<8000) {
    G.step(T.dt);
    if (k%4===0) {
      set(true);
      if (G.has('hand') && skip!=='rebuild') for (const t of S.towers) if (t.state==='broken') G.tapSpot(t.spot);
      if (G.has('job') && skip!=='job' && S.reqs.length>6 && S.towers.filter(t=>t.kind==='job').length<1) { const f=G.spots().filter(s=>!G.towerOn(s.id)).sort((a,b)=>cov(G,b)-cov(G,a))[0]; if (f) G.tapSpot(f.id,'job'); }
    }
  }
  ch.waves.forEach((w2,i)=>{ w2.hp = saved[i]; });
  return { won: S.phase==='won', hearts: S.hearts, t: S.t };
}
