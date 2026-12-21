// Reconcile game rules: no drawing here, so tests can run it in Node.
// World units: each map is about 52 x 34, x to the right, z toward the player.
import { CHAPTERS, QUIZ, UPGRADES, GUIDE, TEACH } from './chapters.js';
export { CHAPTERS, QUIZ, UPGRADES, GUIDE, TEACH };

export const T = {
  dt: 0.05,
  build: 1.4,        // seconds for a tower (a copy) to go up
  warm: 3,           // warm-up after building, in chapters that have it
  grab: 0.35,        // a cold tower with no readiness check turns a visitor away this often
  rubble: 1.0,       // seconds a broken tower stays as rubble before the robot clears it
  evict: 4,          // seconds before copies on a lost machine are replaced (real default: 5 minutes)
  pull: 1.0,         // seconds before a missing model shows "can't get that model"
  backoff0: 2, backoffCap: 16, restart: 0.6,
  loop: 0.5,         // how often the robot checks plan against reality
  range: 6.5, fire: 0.62,
  vaultRange: 7, vaultFire: 0.9, vaultDmg: 2.6,
  gadgetFloor: 0.08, // weapon towers can't take a visitor below this share of its health
  startGold: 200,
  raidRange: 6,      // a raider stops this close to one of your app's towers
  raidFuse: 2,       // and its fuse burns this long before it throws (time to shoot it down)   // the least gold any chapter starts with
  jobRange: 7.5, jobFire: 1.1, jobShots: 6, jobDmg: 0.7, blast: 2.2,
  cronEvery: 8, cronShots: 2,
  beaconRange: 4.8, beaconSlow: 0.4,
  costTower: 40, // every tower runs on a machine; each machine has room for MACHINE_ROOM
  costMachine: 50, costMachineStep: 30, costJob: 30, costBell: 60,
  hpaEvery: 1.5, hpaTarget: 2.5, hpaDown: 6, // scale-down window (real default: 5 minutes)
  heartsNormal: 10,
};

// stronger visitors are slower and pay more gold
export const KINDS = {
  walker: { hp: 3, speed: 2.1, reward: 6, mem: 128 },
  runner: { hp: 2, speed: 3.6, reward: 5, mem: 128 },
  chunky: { hp: 7, speed: 1.6, reward: 12, mem: 256 },
  raider: { hp: 3, speed: 2.2, reward: 10, mem: 128 },  // throws a bomb at one of your app's towers
  brute:  { hp: 12, speed: 1.15, reward: 30, mem: 256 }, // the slow mini-boss at the end of every wave
  boss:   { hp: 30, speed: 1.05, reward: 60, mem: 256 },
};
// Weapon towers (game-only gadgets, not Kubernetes objects). They unlock as you earn gold in total.
// They wear visitors down, but only your app's towers (and its Jobs) can finish serving one.
export const GADGETS = {
  bolt:      { name: 'Bolt tower', icon: '🏹', cost: 35, unlock: 0, range: 6, fire: 0.5, dmg: 0.6, proj: 'bolt', what: 'Fast shots at one visitor.' },
  goo:       { name: 'Goo tower', icon: '🟢', cost: 45, unlock: 40, range: 5.5, fire: 1.1, dmg: 0.25, slow: 0.5, slowT: 2.5, proj: 'goo', what: 'Sticky goo slows a visitor for a few seconds.' },
  cannon:    { name: 'Cannon', icon: '💣', cost: 70, unlock: 120, range: 6.5, fire: 1.6, dmg: 1.2, splash: 2.0, proj: 'ball', what: 'Cannonballs hit everyone close together.' },
  fire:      { name: 'Fire tower', icon: '🔥', cost: 65, unlock: 200, range: 5.5, fire: 1.0, dmg: 0.3, burn: 0.5, burnT: 3, proj: 'fire', what: 'Sets a visitor on fire for 3 seconds.' },
  frost:     { name: 'Frost tower', icon: '❄️', cost: 75, unlock: 300, range: 4.5, fire: 2.4, dmg: 0.25, pulse: true, slow: 0.6, slowT: 1.6, proj: 'frost', what: 'A cold blast slows everyone around it.' },
  mortar:    { name: 'Mortar', icon: '🎯', cost: 90, unlock: 420, range: 14, fire: 3.0, dmg: 1.8, splash: 2.6, proj: 'shell', what: 'Lobs big shells very far.' },
  lightning: { name: 'Lightning tower', icon: '⚡', cost: 110, unlock: 560, range: 6, fire: 1.4, dmg: 0.9, chain: 3, proj: 'zap', what: 'Lightning jumps between 3 visitors.' },
  laser:     { name: 'Laser tower', icon: '🔴', cost: 120, unlock: 720, range: 7, fire: 0.1, dmg: 0.09, ramp: true, proj: 'laser', what: 'A beam that burns hotter the longer it stays on one visitor.' },
  sniper:    { name: 'Sniper tower', icon: '🔭', cost: 130, unlock: 900, range: 16, fire: 2.6, dmg: 3.5, strongest: true, proj: 'tracer', what: 'One huge shot at the strongest visitor, from far away.' },
  bomber:    { name: 'Bomber drone', icon: '🛸', cost: 150, unlock: 1100, range: 3.2, fire: 1.8, dmg: 1.1, splash: 2.2, fly: 3.6, proj: 'bomb', what: 'Flies circles over the road and drops bombs.' },
};
// Job catapults and CronJob bells also unlock with gold earned (their Kubernetes lesson is in Chapter 7)
export const WORKLOAD_UNLOCK = { job: 80, bell: 260 };
// how hard each model version serves; versions 1 to 6 exist, 7 to 9 don't
export const VERSION_DMG = { 1: 1, 2: 1.7, 3: 2.1, 4: 2.4, 5: 2.6, 6: 2.8 };
export const versionExists = (v) => v >= 1 && v <= 6;
export const POWERS = [
  { id: 'freeze', name: 'Time freeze', desc: 'Visitors stand still for 4 seconds.', secs: 4 },
  { id: 'boost', name: 'Robot boost', desc: 'Towers build at once and serve twice as fast for 8 seconds.', secs: 8 },
  { id: 'golden', name: 'Golden hour', desc: 'Double gold for 10 seconds.', secs: 10 },
];
export const MEM_STEPS = [128, 256, 512];
// where towers may go: anywhere on the island that is off the road but close enough to reach it
export const PLACE = { minX: -29.5, maxX: 29.5, minZ: -16, maxZ: 18.5, road: 1.7, near: 9, gap: 2.0, ends: 3.6 };
export const MACHINE_ROOM = 4; // towers each machine has room for
export const HP_SCALE = { meadow: 1, canyon: 1, snow: 1.15, swamp: 1.8, volcano: 2.2, autumn: 2.3, harbor: 2.4, caves: 2.5, sky: 2.6, keep: 2.6 };

// mulberry32. The increment 0x6D2B79F5 is written in two halves so the minified
// build has no 10-digit decimal that scanners read as a Unix timestamp.
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + (0x6D2B << 16 | 0x79F5)) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function makePath(points) {
  const seg = []; let len = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const [x0, z0] = points[i], [x1, z1] = points[i + 1];
    const l = Math.hypot(x1 - x0, z1 - z0);
    seg.push({ x0, z0, x1, z1, len: l, from: len }); len += l;
  }
  const at = (d) => {
    if (d <= 0) { const s = seg[0]; return { x: s.x0, z: s.z0, dir: Math.atan2(s.x1 - s.x0, s.z1 - s.z0) }; }
    for (const s of seg) if (d <= s.from + s.len) { const f = (d - s.from) / s.len; return { x: s.x0 + (s.x1 - s.x0) * f, z: s.z0 + (s.z1 - s.z0) * f, dir: Math.atan2(s.x1 - s.x0, s.z1 - s.z0) }; }
    const s = seg[seg.length - 1]; return { x: s.x1, z: s.z1, dir: Math.atan2(s.x1 - s.x0, s.z1 - s.z0) };
  };
  return { points, seg, len, at };
}

export function createGame(opts = {}) {
  const ch = typeof opts.chapter === 'object' ? opts.chapter : CHAPTERS.find((c) => c.id === opts.chapter) || CHAPTERS[0];
  const paths = ch.paths.map(makePath);
  const hpScale = HP_SCALE[ch.id] ?? 1;
  const S = {
    ch, paths, seed: opts.seed ?? 7,
    wi: 0, phase: 'build', t: 0, gold: 0, hearts: 0, maxHearts: 0,
    machines: [], towers: [], reqs: [],
    plan: { on: false, want: 0, ver: 1, mem: 128, ready: false },
    draft: { want: 0, ver: 1, mem: 128, ready: false },
    vault: { want: 0, draft: 0 }, vaultStore: {},
    daemon: { on: false },
    auto: { on: false, min: 4, max: 10, draftOn: false, draftMin: 4, draftMax: 10, acc: 0, recs: [] },
    stars: opts.stars ?? 0, ups: Object.assign({ dmg: 0, range: 0, rate: 0, blast: 0, slow: 0, coins: 0 }, opts.ups || {}),
    spots: [], nextSpot: 1, earned: 0, earnedBefore: opts.earned || 0,
    nextId: 1, bought: 0, loopAcc: 0, pending: 0, vaultPending: 0,
    misses: [], results: [], waveLeaks: 0, served: 0, events: [],
    snapshot: null, handTaps: 0, quizQueue: ch.quiz.slice(), quizDone: false, asked: [],
    power: Object.assign({ freeze: 1, boost: 0, golden: 0 }, opts.power || {}), fx: { freeze: 0, boost: 0, golden: 0 }, powerTurn: 0,
  };
  let rand = rng(S.seed + ch.n * 101);
  const ev = (type, data = {}) => S.events.push({ ...data, type }); // type last: data can't overwrite it
  const wave = () => ch.waves[S.wi];
  const has = (tool) => (wave().tools || []).includes(tool);
  const memOn = () => !!(ch.memory || wave().memory);
  const warmOn = () => !!ch.warm || (ch.id === 'keep' && wave().boss);

  // ---------- machines, spots and placement ----------
  // A machine (node) is room for MACHINE_ROOM towers. A spot is a place on the map where one tower stands.
  const segs = paths.flatMap((p) => p.seg);
  const roadDist = (x, z) => {
    let best = 1e9;
    for (const g of segs) { const dx = g.x1 - g.x0, dz = g.z1 - g.z0, L = dx * dx + dz * dz; let f = ((x - g.x0) * dx + (z - g.z0) * dz) / L; f = Math.max(0, Math.min(1, f)); best = Math.min(best, Math.hypot(x - (g.x0 + dx * f), z - (g.z0 + dz * f))); }
    return best;
  };
  const endPts = paths.flatMap((p) => [p.points[0], p.points[p.points.length - 1]]);
  const groundOk = (x, z) => x >= PLACE.minX && x <= PLACE.maxX && z >= PLACE.minZ && z <= PLACE.maxZ
    && endPts.every(([ex, ez]) => Math.hypot(x - ex, z - ez) > PLACE.ends) && (() => { const d = roadDist(x, z); return d >= PLACE.road && d <= PLACE.near; })();
  const clearOf = (x, z) => S.spots.every((p) => Math.hypot(p.x - x, p.z - z) >= PLACE.gap);
  // good places for the robot to build, best road coverage first
  const cover = (x, z) => { let c = 0; for (const p of paths) for (let d = 0; d < p.len; d += 0.5) { const q = p.at(d); if ((q.x - x) ** 2 + (q.z - z) ** 2 <= T.range * T.range) c++; } return c; };
  let goodSpots = null;
  const candidates = () => {
    if (!goodSpots) {
      goodSpots = [];
      for (let x = PLACE.minX; x <= PLACE.maxX; x += 1) for (let z = PLACE.minZ; z <= PLACE.maxZ; z += 1) if (groundOk(x, z)) goodSpots.push({ x, z, c: cover(x, z) });
      goodSpots.sort((a, b) => b.c - a.c);
    }
    return goodSpots;
  };

  // the best free place, spreading towers out a little so they don't all bunch in one corner
  function bestFree() {
    let best = null, bs = -1;
    for (const q of candidates()) {
      if (q.c <= bs) break;
      if (!clearOf(q.x, q.z)) continue;
      const near = S.spots.filter((p) => (p.x - q.x) ** 2 + (p.z - q.z) ** 2 < 20).length;
      const sc = q.c * (1 - 0.15 * Math.min(4, near));
      if (sc > bs) { bs = sc; best = q; }
    }
    return best;
  }
  function addMachine() {
    const n = S.machines.length + 1;
    const m = { id: `M${n}`, name: `Machine ${n}`, n, down: false };
    S.machines.push(m);
    ev('machine', { id: m.id });
    return m;
  }
  const spotById = (id) => S.spots.find((p) => p.id === id);
  const towerOn = (spotId) => S.towers.find((t) => t.spot === spotId && t.state !== 'gone');
  const copies = () => S.towers.filter((t) => t.kind === 'copy' && t.state !== 'gone' && t.state !== 'broken');
  const vaults = () => S.towers.filter((t) => t.kind === 'vault' && t.state !== 'gone' && t.state !== 'broken');
  const isAvail = (t) => t.state === 'up';
  const tplKey = (o) => `${o.ver}|${memOn() ? o.mem : '-'}|${o.ready ? 1 : 0}`;
  // towers that take room on a machine (beacons are small helpers and take none in this game)
  const usedOn = (m) => S.towers.filter((t) => t.machine === m.id && t.kind !== 'beacon' && t.state !== 'gone').length;
  // the working machine with the most free room
  function machineWithRoom() {
    const o = S.machines.filter((m) => !m.down && usedOn(m) < MACHINE_ROOM).sort((a, b) => usedOn(a) - usedOn(b) || a.n - b.n);
    return o[0] || null;
  }
  const roomLeft = () => S.machines.filter((m) => !m.down).reduce((a, m) => a + MACHINE_ROOM - usedOn(m), 0);
  function addSpot(x, z, by) { const sp = { id: `P${S.nextSpot++}`, x, z, by }; S.spots.push(sp); return sp; }
  // a spot for the robot: a free spot the player marked, else the best free place near the road
  function freeSpot() {
    const mine = S.spots.find((p) => p.by === 'player' && !towerOn(p.id));
    if (mine) return mine.id;
    const c = bestFree();
    return c ? addSpot(c.x, c.z, 'robot').id : null;
  }
  function newTower(kind, spotId, extra = {}) {
    const sp = spotId ? spotById(spotId) : null;
    const t = { id: S.nextId++, kind, spot: spotId, x: sp ? sp.x : extra.x, z: sp ? sp.z : extra.z, machine: null,
      state: 'building', t: 0, cd: 0, ver: S.plan.ver, mem: S.plan.mem, ready: S.plan.ready, tpl: tplKey(S.plan), restarts: 0, ...extra };
    S.towers.push(t);
    ev('build', { id: t.id, kind });
    return t;
  }
  // a tower the robot (or you) puts up: needs room on a machine and a spot
  function placeTower(kind, extra = {}) {
    const m = machineWithRoom(); if (!m) return null;
    const sp = freeSpot(); if (!sp) return null;
    return newTower(kind, sp, { machine: m.id, ...extra });
  }
  // robot spots with nothing on them are cleared away
  const tidySpots = () => { S.spots = S.spots.filter((p) => p.by === 'player' || towerOn(p.id)); };

  // ---------- wave setup ----------
  function startChapter() {
    S.gold = Math.max(T.startGold, ch.gold);   // every chapter starts with at least 200 gold
    for (let i = 0; i < (ch.startMachines || ['A']).length; i++) addMachine();
    if (ch.startWant) {
      S.plan = { on: true, want: ch.startWant, ver: ch.startVersion || 1, mem: 128, ready: false };
      S.draft = { ...S.plan };
      for (let i = 0; i < ch.startWant; i++) { const t = placeTower('copy', { by: 'robot' }); if (!t) break; t.state = 'up'; }
    }
  }

  function setupWave() {
    const w = wave();
    S.phase = 'build'; S.t = 0; S.reqs = []; S.waveLeaks = 0; S.quizDone = false;
    S.maxHearts = T.heartsNormal;
    S.hearts = S.maxHearts;
    S.towers = S.towers.filter((t) => t.state !== 'gone' && t.state !== 'done' && !(t.state === 'broken' && t.by !== 'hand'));
    tidySpots();
    S.machines.forEach((m) => { m.down = false; });
    S.towers.forEach((t) => { if (t.state === 'lost') t.state = 'up'; if (t.kind === 'bell') { t.cronT = 2; t.shots = 0; } });
    if (has('plan') && !S.plan.on) {
      S.plan.on = true;
      S.towers = S.towers.filter((t) => t.state !== 'broken');
      const n = copies().length;
      S.plan.want = n; S.draft = { ...S.plan };
      S.towers.forEach((t) => { t.by = 'robot'; t.tpl = tplKey(S.plan); });
    }
    // some waves start from a set model or memory, to show a change from scratch
    if (w.startVersion || w.startMem) {
      if (w.startVersion) S.plan.ver = w.startVersion;
      if (w.startMem) S.plan.mem = w.startMem;
      S.draft = { ...S.draft, ver: S.plan.ver, mem: S.plan.mem };
      copies().forEach((t) => { t.ver = S.plan.ver; t.mem = S.plan.mem; t.tpl = tplKey(S.plan); t.state = 'up'; t.restarts = 0; });
    }
    // towers that were already running keep matching the plan's settings
    copies().forEach((t) => { if (t.state === 'up' && t.ver === S.plan.ver && t.mem === S.plan.mem && t.ready === S.plan.ready) t.tpl = tplKey(S.plan); });
    S.spawnList = [];
    for (const gr of w.groups) for (let i = 0; i < gr.count; i++) S.spawnList.push({ at: (gr.at + i * gr.gap) * 0.8, type: gr.type, path: Math.min(gr.path || 0, paths.length - 1) });
    S.spawnList.sort((a, b) => a.at - b.at);
    // towers only break when a raider attacks them: each old break time sends a raider
    S.breaks = [];
    for (const at of w.breaks || []) S.spawnList.push({ at: Math.max(0, at - 3), type: 'raider', path: 0 });
    // every wave ends with a slow mini-boss (boss waves have their own boss)
    if (!w.boss && S.spawnList.length) S.spawnList.push({ at: Math.max(...S.spawnList.map((x) => x.at)) + 3, type: 'brute', path: 0 });
    S.spawnList.sort((a, b) => a.at - b.at);
    S.downs = (w.nodeDown || []).map((d) => ({ ...d }));
    S.push = w.push ? { ...w.push } : null;
    S.snapshot = JSON.stringify({
      gold: S.gold, bought: S.bought, machines: S.machines.length, spots: S.spots, nextSpot: S.nextSpot, plan: S.plan, draft: S.draft, vault: S.vault, vaultStore: S.vaultStore, daemon: S.daemon,
      auto: { on: S.auto.on, min: S.auto.min, max: S.auto.max },
      towers: S.towers.filter((t) => t.kind !== 'beacon' && t.state !== 'broken').map((t) => ({ kind: t.kind, spot: t.spot, machine: t.machine, x: t.x, z: t.z, lv: t.lv, spent: t.spent, ver: t.ver, mem: t.mem, ready: t.ready, tpl: t.tpl, by: t.by, ord: t.ord, name: t.name, shots: t.shots, cronT: t.cronT })),
    });
    ev('wave-ready', { wi: S.wi });
  }

  function restoreSnapshot() {
    const s = JSON.parse(S.snapshot);
    S.gold = s.gold; S.bought = s.bought; S.plan = s.plan; S.draft = s.draft; S.vault = s.vault; S.vaultStore = s.vaultStore; S.daemon = s.daemon;
    Object.assign(S.auto, s.auto, { draftOn: s.auto.on, draftMin: s.auto.min, draftMax: s.auto.max, recs: [] });
    S.machines = []; for (let i = 0; i < s.machines; i++) addMachine();
    S.spots = s.spots; S.nextSpot = s.nextSpot;
    S.towers = s.towers.map((t) => ({ id: S.nextId++, ...t, state: 'up', t: 0, cd: 0, restarts: 0 }));
    tidySpots();
    ev('reset');
  }

  // ---------- player actions ----------
  const api = {};
  api.canHand = () => has('hand');
  api.canMachine = () => has('machine');
  api.has = has;
  api.memOn = memOn;

  const over = () => S.phase === 'won' || S.phase === 'lost' || S.phase === 'done';
  const costOf = (kind) => (GADGETS[kind] ? GADGETS[kind].cost : kind === 'job' ? T.costJob : kind === 'bell' ? T.costBell : T.costTower);
  const earnedAll = () => S.earnedBefore + S.earned;
  // what you can place: weapon towers and workloads unlock by gold earned in total
  api.unlocked = (kind) => (GADGETS[kind] ? earnedAll() >= GADGETS[kind].unlock : kind in WORKLOAD_UNLOCK ? earnedAll() >= WORKLOAD_UNLOCK[kind] || has(kind === 'job' ? 'job' : 'cron') : true);
  api.earned = earnedAll;
  // can a new tower go here? (on the island, off the road, near enough to reach it, not on another tower)
  api.canPlace = (x, z) => groundOk(x, z) && clearOf(x, z);
  api.roomLeft = roomLeft;
  api.roadDist = roadDist;
  // the place the robot would build next (for test players and hints)
  api.suggest = () => { const c = bestFree(); return c ? { x: c.x, z: c.z } : null; };

  // Tap empty ground. `kind` is what the player has selected: a tower (a copy), a Job catapult or a CronJob bell.
  // With the plan on, towers come from the plan: tapping ground with a tower selected marks a spot where the robot may build.
  api.placeAt = (x, z, kind = 'copy') => {
    if (over()) return { ok: false };
    if (!api.canPlace(x, z)) return { ok: false, reason: 'blocked' };
    if (GADGETS[kind]) {
      if (!api.unlocked(kind)) return { ok: false, reason: 'locked' };
      const g = GADGETS[kind];
      if (S.gold < g.cost) { ev('no-gold'); return { ok: false, reason: 'gold' }; }
      S.gold -= g.cost;
      const sp = addSpot(x, z, 'player');
      newTower(kind, sp.id, { lv: 1, spent: g.cost, by: 'hand' });
      return { ok: true };
    }
    if (kind === 'job' || kind === 'bell') {
      if (!api.unlocked(kind)) return { ok: false, reason: 'locked' };
    } else if (!api.canHand()) {
      if (!S.plan.on) return { ok: false, reason: 'locked' };
      if (S.spots.filter((p) => p.by === 'player' && !towerOn(p.id)).length >= 6) return { ok: false, reason: 'marks' };
      addSpot(x, z, 'player'); S.loopAcc = T.loop; ev('mark', {});
      return { ok: true, mark: true };
    }
    const cost = costOf(kind);
    if (S.gold < cost) { ev('no-gold'); return { ok: false, reason: 'gold' }; }
    const m = machineWithRoom();
    if (!m) { ev('no-room'); return { ok: false, reason: 'room' }; }
    S.gold -= cost;
    const sp = addSpot(x, z, 'player');
    newTower(kind, sp.id, kind === 'job' ? { shots: T.jobShots, machine: m.id } : kind === 'bell' ? { cronT: 2, shots: 0, machine: m.id } : { by: 'hand', machine: m.id });
    return { ok: true };
  };
  // Tap a spot or the tower on it.
  api.tapSpot = (spotId) => {
    if (over()) return { ok: false };
    const sp = spotById(spotId); if (!sp) return { ok: false };
    const t = towerOn(spotId);
    if (!t) { if (sp.by === 'player' && S.plan.on && !api.canHand()) { S.spots = S.spots.filter((p) => p !== sp); return { ok: true, unmark: true }; } return { ok: false }; }
    if (GADGETS[t.kind]) return { ok: false, reason: 'gadget', tower: t.id };
    if (t.kind === 'copy' && !api.canHand()) { S.handTaps++; ev('hands-off', { spot: spotId, tower: true }); return { ok: false, reason: 'hands-off' }; }
    if (t.state !== 'broken' || t.kind !== 'copy') return { ok: false, reason: 'taken' };
    if (S.gold < T.costTower) { ev('no-gold'); return { ok: false, reason: 'gold' }; }
    S.gold -= T.costTower;
    S.towers = S.towers.filter((x) => x !== t);
    newTower('copy', spotId, { by: 'hand', machine: t.machine });
    return { ok: true };
  };

  // weapon towers: upgrade to level 3, or sell for part of what you paid
  api.towerUpgradeCost = (id) => { const t = S.towers.find((x) => x.id === id); return t && GADGETS[t.kind] && t.lv < 3 ? Math.round(GADGETS[t.kind].cost * 0.8 * t.lv) : null; };
  api.upgradeTower = (id) => {
    const t = S.towers.find((x) => x.id === id); const c = api.towerUpgradeCost(id);
    if (c == null) return { ok: false, reason: 'max' };
    if (S.gold < c) { ev('no-gold'); return { ok: false, reason: 'gold' }; }
    S.gold -= c; t.lv++; t.spent += c; ev('upgrade-tower', { id }); return { ok: true };
  };
  api.sellValue = (id) => { const t = S.towers.find((x) => x.id === id); return t && GADGETS[t.kind] ? Math.round(t.spent * 0.6) : 0; };
  api.sellTower = (id) => {
    const t = S.towers.find((x) => x.id === id); if (!t || !GADGETS[t.kind]) return { ok: false };
    S.gold += api.sellValue(id); t.state = 'gone'; S.spots = S.spots.filter((p) => p.id !== t.spot); ev('sell', { id }); return { ok: true };
  };
  api.towerById = (id) => S.towers.find((x) => x.id === id);

  // each extra machine in a chapter costs a bit more
  api.machineCost = () => T.costMachine + T.costMachineStep * S.bought;
  api.buyMachine = () => {
    if (!api.canMachine()) return { ok: false, reason: 'locked' };
    const cost = api.machineCost();
    if (S.gold < cost) { ev('no-gold'); return { ok: false, reason: 'gold' }; }
    S.gold -= cost; S.bought++;
    addMachine();
    S.loopAcc = T.loop;
    return { ok: true };
  };

  api.setDraft = (field, val) => {
    if (field === 'want') S.draft.want = Math.max(0, Math.min(20, val));
    if (field === 'ver') S.draft.ver = Math.max(1, Math.min(9, val));
    if (field === 'mem') S.draft.mem = MEM_STEPS.includes(val) ? val : S.draft.mem;
    if (field === 'ready') S.draft.ready = !!val;
    if (field === 'vault') S.vault.draft = Math.max(0, Math.min(8, val));
    if (field === 'autoOn') S.auto.draftOn = !!val;
    if (field === 'autoMin') S.auto.draftMin = Math.max(1, Math.min(S.auto.draftMax, val));
    if (field === 'autoMax') S.auto.draftMax = Math.max(S.auto.draftMin, Math.min(20, val));
  };
  api.nudge = (field, d) => {
    if (field === 'mem') { const i = MEM_STEPS.indexOf(S.draft.mem); api.setDraft('mem', MEM_STEPS[Math.max(0, Math.min(2, i + d))]); return; }
    if (field === 'ready' || field === 'autoOn') { api.setDraft(field, !(field === 'ready' ? S.draft.ready : S.auto.draftOn)); return; }
    const cur = { want: S.draft.want, ver: S.draft.ver, vault: S.vault.draft, autoMin: S.auto.draftMin, autoMax: S.auto.draftMax }[field];
    api.setDraft(field, cur + d);
  };
  api.dirty = () => S.plan.on && ((!S.auto.on && S.draft.want !== S.plan.want) || S.draft.ver !== S.plan.ver || S.draft.mem !== S.plan.mem || S.draft.ready !== S.plan.ready
    || S.vault.draft !== S.vault.want || S.auto.draftOn !== S.auto.on || S.auto.draftMin !== S.auto.min || S.auto.draftMax !== S.auto.max);
  api.apply = () => {
    if (!S.plan.on) return { ok: false };
    const before = tplKey(S.plan);
    if (!S.auto.on || !S.auto.draftOn) S.plan.want = S.draft.want;
    if (has('version')) S.plan.ver = S.draft.ver;
    if (has('memory')) S.plan.mem = S.draft.mem;
    if (has('ready')) S.plan.ready = S.draft.ready;
    if (has('vault')) S.vault.want = S.vault.draft;
    if (has('auto')) {
      S.auto.on = S.auto.draftOn; S.auto.min = S.auto.draftMin; S.auto.max = S.auto.draftMax;
      if (S.auto.on) { S.plan.want = Math.max(S.auto.min, Math.min(S.auto.max, S.plan.want)); S.draft.want = S.plan.want; S.auto.recs = []; }
    }
    const rollout = tplKey(S.plan) !== before;
    ev('apply', { want: S.plan.want, rollout });
    S.loopAcc = T.loop;
    return { ok: true, rollout };
  };
  api.setDaemon = (on) => { if (!has('daemon')) return { ok: false }; S.daemon.on = !!on; S.loopAcc = T.loop; ev('daemon', { on: S.daemon.on }); return { ok: true }; };
  api.collectVaults = () => { let n = 0; for (const k of Object.keys(S.vaultStore)) { n += S.vaultStore[k]; S.vaultStore[k] = 0; } S.gold += n; if (n) ev('collect', { n }); return n; };

  // ---------- questions and upgrades ----------
  api.question = () => {
    if (S.quizDone || S.phase !== 'build' || (S.wi === 0 && ch.n === 1)) return null;
    const id = S.quizQueue.find((x) => !S.rightIds.includes(x) && knows(x));
    return id ? { id, ...QUIZ[id] } : null;
  };
  api.answer = (id, choice) => {
    const q = QUIZ[id]; if (!q) return null;
    S.quizDone = true;
    S.quizQueue = S.quizQueue.filter((x) => x !== id);
    const right = choice === q.a;
    S.asked.push({ id, right });
    if (right) {
      S.rightIds.push(id);
      S.stars++; S.gold += api.bigReward();
      const kind = POWERS[S.powerTurn++ % POWERS.length].id; S.power[kind]++;
      ev('star', { power: kind });
    }
    else { S.quizQueue.push(id); S.misses.push({ kind: 'quiz', id, q: q.q, right: q.opts[q.a], why: q.why }); }
    return { right, why: q.why, answer: q.opts[q.a] };
  };
  // between waves a right answer pays big: a star, gold and a power-up
  api.bigReward = () => 80 + 15 * ch.n;
  // quick questions pop up during a wave: this chapter's questions first, then earlier chapters' for review
  // (the big between-wave questions are kept apart, so the same question doesn't keep coming back)
  const shuffled = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const earlier = CHAPTERS.filter((c) => c.n < ch.n);
  // Every question in the chapter's bank can come up, between waves or during a wave. One answered right isn't asked
  // again in the chapter (the knowledge check at the end goes over the key ones); a missed one comes back.
  S.rightIds = [];
  // Field Guide cards seen so far (kept across chapters by the page); a question waits until its card was shown
  S.known = [...(opts.known || [])];
  const knows = (id) => S.known.includes(QUIZ[id].c);
  api.learn = (card) => { if (GUIDE[card] && !S.known.includes(card)) S.known.push(card); };
  api.knows = (card) => S.known.includes(card);
  api.teachNow = () => (TEACH[`${ch.id}/${wave().id}`] || []);
  S.quizQueue = shuffled([...ch.quiz, ...(ch.quick || [])]);
  S.quickQueue = [...shuffled([...(ch.quick || []), ...ch.quiz]), ...shuffled(earlier.flatMap((c) => [...(c.quick || []), ...c.quiz]))];
  const refillQuick = () => {
    const recent = new Set(S.asked.slice(-8).map((a) => a.id));
    const all = [...(ch.quick || []), ...ch.quiz, ...earlier.flatMap((c) => [...(c.quick || []), ...c.quiz])];
    const fresh = all.filter((id) => knows(id) && !recent.has(id) && !S.rightIds.includes(id));
    S.quickQueue = shuffled(fresh.length ? fresh : all.filter((id) => knows(id) && !recent.has(id)));
  };
  api.quickReward = () => 30 + 5 * ch.n;
  api.quickQuestion = () => { if (S.phase !== 'wave') return null; S.quickQueue = S.quickQueue.filter((x) => !S.rightIds.includes(x) || !ch.quiz.concat(ch.quick || []).includes(x)); if (!S.quickQueue.some(knows)) refillQuick(); const id = S.quickQueue.find(knows); return id ? { id, ...QUIZ[id] } : null; };
  api.answerQuick = (id, choice) => {
    const q = QUIZ[id]; if (!q) return null;
    S.quickQueue = S.quickQueue.filter((x) => x !== id);
    const right = choice === q.a;
    S.asked.push({ id, right, quick: true });
    let power = null;
    if (right) { S.rightIds.push(id); S.gold += api.quickReward(); S.quickRight = (S.quickRight || 0) + 1; if (S.quickRight % 2 === 0) { power = POWERS[S.powerTurn++ % POWERS.length].id; S.power[power]++; } ev('quick-right', { power }); }
    else { S.quickQueue.splice(Math.min(3, S.quickQueue.length), 0, id); S.misses.push({ kind: 'quiz', id, q: q.q, right: q.opts[q.a], why: q.why }); }
    return { right, why: q.why, answer: q.opts[q.a], gold: right ? api.quickReward() : 0, power };
  };
  // power-ups: one-shot help during a wave (a game reward, not a Kubernetes feature)
  api.usePower = (id) => {
    const p = POWERS.find((x) => x.id === id);
    if (!p || S.phase !== 'wave' || !(S.power[id] > 0) || S.fx[id] > 0) return { ok: false };
    S.power[id]--; S.fx[id] = p.secs; ev('power', { id });
    return { ok: true };
  };
  api.upgradeCost = (id) => (S.ups[id] || 0) + 1;
  api.buyUpgrade = (id) => {
    const u = UPGRADES.find((x) => x.id === id); if (!u) return { ok: false };
    if ((S.ups[id] || 0) >= u.max) return { ok: false, reason: 'max' };
    const cost = api.upgradeCost(id);
    if (S.stars < cost) return { ok: false, reason: 'stars' };
    S.stars -= cost; S.ups[id] = (S.ups[id] || 0) + 1; ev('upgrade', { id });
    return { ok: true };
  };

  api.start = () => {
    if (S.phase !== 'build') return { ok: false };
    if (wave().gate === 'tower' && !copies().length) return { ok: false, reason: 'need-tower' };
    S.phase = 'wave'; S.t = 0;
    ev('wave-start', { wi: S.wi });
    return { ok: true };
  };

  api.next = () => {
    if (S.phase === 'won') {
      if (S.wi >= ch.waves.length - 1) { S.phase = 'done'; ev('done'); return; }
      S.wi++; setupWave();
    } else if (S.phase === 'lost') {
      restoreSnapshot(); setupWave();
    }
  };

  // ---------- the robots (controllers) ----------
  function deploymentController() {
    if (!S.plan.on) return;
    const want = S.plan.want;
    const key = tplKey(S.plan);
    const all = copies();
    const fresh = all.filter((t) => t.tpl === key), old = all.filter((t) => t.tpl !== key);
    const surge = Math.ceil(want * 0.25), unav = Math.floor(want * 0.25);
    let pend = 0;
    const create = (n) => { for (let i = 0; i < n; i++) { if (!placeTower('copy', { by: 'robot' })) { pend += n - i; break; } } };
    const remove = (list) => list.forEach((t) => { const unfinished = !isAvail(t) && t.state !== 'pullfail'; t.state = 'gone'; ev('remove', { id: t.id, unfinished }); });
    if (!old.length) {
      if (fresh.length < want) create(want - fresh.length);
      else if (fresh.length > want) remove(fresh.slice().sort((a, b) => (isAvail(a) - isAvail(b)) || b.id - a.id).slice(0, fresh.length - want));
    } else {
      // rolling update: new copies up to want + surge in total; old ones go while enough stay available
      const room = Math.max(0, Math.min(want - fresh.length, want + surge - all.length));
      if (room > 0) create(room);
      const now = copies();
      // like a Deployment's maxUnavailable: count the copies that are really available (an old copy that
      // isn't up doesn't count), and remove old ones only while at least want - unav stay available
      let canRemove = now.filter(isAvail).length - (want - unav);
      const oldSorted = old.slice().sort((a, b) => (isAvail(a) - isAvail(b)) || b.id - a.id);
      const drop = [];
      for (const t of oldSorted) {
        if (!isAvail(t)) { drop.push(t); continue; }      // unhealthy old copies go first
        if (canRemove > 0) { drop.push(t); canRemove--; }
      }
      remove(drop);
      if (now.length - drop.length < want) pend += 0;
    }
    S.pending = pend;
  }

  function vaultController() {
    const want = S.vault.want;
    const live = vaults();
    S.vaultPending = 0;
    for (const t of live.filter((x) => x.ord >= want)) { t.state = 'gone'; ev('remove', { id: t.id }); }
    // created in order: the next one waits until all before it are ready
    for (let o = 0; o < want; o++) {
      const t = live.find((x) => x.ord === o);
      if (t) { if (!isAvail(t)) return; continue; }
      if (!placeTower('vault', { ord: o, name: `vault-${o}` })) { S.vaultPending = want - o; return; }
      if (!(S.vaultStore[o] >= 0)) S.vaultStore[o] = 0;
      return;
    }
  }

  function daemonController() {
    for (const m of S.machines) {
      const b = S.towers.find((t) => t.kind === 'beacon' && t.machine === m.id && t.state !== 'gone');
      if (S.daemon.on && !m.down && !b) { const sp = freeSpot(); if (sp) newTower('beacon', sp, { machine: m.id }); }
      if (b && (!S.daemon.on || m.down)) b.state = 'gone';
    }
  }

  function autoscaler(dt) {
    if (!S.auto.on || !S.plan.on) return;
    S.auto.acc += dt; if (S.auto.acc < T.hpaEvery) return; S.auto.acc = 0;
    const cur = Math.max(1, copies().length);
    const busy = S.reqs.length / cur;           // visitors on the road per tower
    let want = Math.ceil(cur * busy / T.hpaTarget);
    want = Math.max(S.auto.min, Math.min(S.auto.max, want));
    S.auto.recs.push({ t: S.t, want });
    S.auto.recs = S.auto.recs.filter((r) => S.t - r.t <= T.hpaDown);
    // up at once; down only to the highest recommendation in the window
    const target = want >= S.plan.want ? want : Math.max(...S.auto.recs.map((r) => r.want));
    if (target !== S.plan.want) { S.plan.want = target; S.draft.want = target; ev('autoscale', { want: target }); }
  }

  function breakOne() {
    const up = S.towers.filter((t) => t.state === 'up' && (t.kind === 'copy' || t.kind === 'vault'));
    if (!up.length) return;
    const t = up[Math.floor(rand() * up.length)];
    t.state = 'broken'; t.t = 0;
    ev('break', { id: t.id });
  }

  const dmgMul = () => 1 + 0.18 * S.ups.dmg;
  const rangeOf = (t) => (t.kind === 'vault' ? T.vaultRange : t.kind === 'job' || t.kind === 'bell' ? T.jobRange : t.kind === 'beacon' ? T.beaconRange : T.range) + (t.kind === 'beacon' ? 0 : 0.6 * S.ups.range);
  const fireOf = (t) => (t.kind === 'vault' ? T.vaultFire : T.fire) * (1 - 0.1 * S.ups.rate);
  const posOf = (r) => paths[r.path].at(r.d);
  const inRange = (t, p, rg) => (p.x - t.x) ** 2 + (p.z - t.z) ** 2 <= rg * rg;

  // weapon-tower damage: wears a visitor down, but never finishes it
  // weapons can't finish a visitor (only your app serves them), but they can finish a raider: raiders attack, they aren't served
  const gHit = (r, d) => { r.hp = r.type === 'raider' ? r.hp - d : Math.max(r.hp - d, Math.min(r.hp, r.max * T.gadgetFloor)); };

  function step(dt) {
    S.events.length = 0;
    const live = S.phase === 'wave';
    // tower lifecycles
    for (const t of S.towers) {
      t.t += dt;
      if (t.state === 'building') {
        const bt = t.kind === 'copy' && t.restarts ? T.restart : t.kind === 'beacon' ? 0.8 : T.build;
        if (t.kind === 'copy' && !versionExists(t.ver)) { if (t.t >= T.pull) { t.state = 'pullfail'; t.t = 0; ev('pullfail', { id: t.id }); } continue; }
        if (t.t >= bt) {
          t.t = 0;
          if (warmOn() && (t.kind === 'copy' || t.kind === 'vault') && !t.restarts) t.state = 'warming';
          else { t.state = 'up'; ev('ready', { id: t.id }); }
        }
      } else if (t.state === 'warming' && t.t >= T.warm) { t.state = 'up'; t.t = 0; ev('ready', { id: t.id }); }
      else if (t.state === 'broken' && t.by !== 'hand' && t.t >= T.rubble) t.state = 'gone';
      else if (t.state === 'oom' && t.t >= t.wait) { t.state = 'building'; t.t = 0; }
      else if (t.state === 'lost' && t.t >= T.evict) { t.state = 'gone'; ev('evict', { id: t.id }); }
      else if (t.state === 'done' && t.t >= 1) t.state = 'gone';
    }
    S.towers = S.towers.filter((t) => t.state !== 'gone');
    tidySpots();
    if (live) autoscaler(dt);
    S.loopAcc += dt;
    if (S.loopAcc >= T.loop) { S.loopAcc = 0; deploymentController(); if (has('vault') || S.vault.want) vaultController(); daemonController(); }
    if (!live) return;

    S.t += dt;
    for (const k of Object.keys(S.fx)) if (S.fx[k] > 0) S.fx[k] = Math.max(0, S.fx[k] - dt);
    if (S.fx.boost > 0) for (const t of S.towers) { if (t.state === 'building' && versionExists(t.ver)) t.t += dt * 6; if (t.state === 'warming') t.t += dt * 6; }
    while (S.spawnList.length && S.spawnList[0].at <= S.t) {
      const s = S.spawnList.shift(); const k = KINDS[s.type];
      let hp = k.hp * hpScale * (s.type === 'raider' ? Math.min(1.5, wave().hp || 1) : (wave().hp || 1)) * (s.type === 'boss' ? 1 + 0.12 * ch.n : 1);
      const mem = s.type === 'boss' && ch.id === 'volcano' ? 512 : k.mem;
      S.reqs.push({ id: S.nextId++, type: s.type, path: s.path, d: 0, hp, max: hp, speed: k.speed * (ch.walk || 1), mem, wob: rand() * 6 });
      ev('spawn', { kind: s.type });
    }
    while (S.breaks.length && S.breaks[0] <= S.t) { S.breaks.shift(); breakOne(); }
    for (const d of S.downs) {
      if (!d.done && d.t <= S.t) {
        d.done = true;
        const cand = S.machines.filter((m) => !m.down).sort((a, b) => usedOn(b) - usedOn(a));
        if (cand.length) {
          const m = cand[0]; m.down = true; d.m = m.id;
          S.towers.forEach((t) => { if (t.machine === m.id && t.state !== 'gone') { if (t.kind === 'beacon') t.state = 'gone'; else { t.state = 'lost'; t.t = 0; } } });
          ev('node-down', { id: m.id });
        }
      }
      if (d.done && !d.up && d.back <= S.t && d.m) { d.up = true; const m = S.machines.find((x) => x.id === d.m); if (m) { m.down = false; ev('node-up', { id: m.id }); } }
    }
    if (S.push && S.push.t <= S.t && !S.push.done) { S.push.done = true; S.plan.ver = S.push.version; S.draft.ver = S.push.version; ev('push', { version: S.push.version }); S.loopAcc = T.loop; }

    // movement, slowed near beacons
    const slow = T.beaconSlow + 0.1 * S.ups.slow;
    const beacons = S.towers.filter((t) => t.kind === 'beacon' && t.state === 'up');
    for (const r of S.reqs) {
      let sp = r.speed, cut = 0;
      r.slowed = false;
      if (beacons.length) { const p = posOf(r); if (beacons.some((b) => inRange(b, p, T.beaconRange))) cut = slow; }
      if (r.slowT > 0) { r.slowT -= dt; cut = Math.max(cut, r.slowAmt); r.gooed = true; } else r.gooed = false;
      if (cut > 0) { sp *= 1 - cut; r.slowed = true; }
      if (r.burnT > 0) { r.burnT -= dt; gHit(r, r.burnDps * dt); }
      if (S.fx.freeze > 0) sp = 0;
      // a raider stops near one of your app's towers and lights its fuse; shoot it down before the fuse burns out
      if (r.type === 'raider' && !r.thrown) {
        const p = posOf(r);
        if (r.aim == null) {
          const tg = S.towers.find((t) => (t.kind === 'copy' || t.kind === 'vault') && (t.state === 'up' || t.state === 'warming') && inRange(t, p, T.raidRange));
          if (tg) { r.aim = wave().quickFuse ? 0.4 : T.raidFuse; r.target = tg.id; ev('fuse', { id: r.id, to: tg.id }); }
        }
        if (r.aim != null) {
          sp = 0; r.aim -= dt;
          if (r.aim <= 0) {
            r.thrown = true;
            const tg = S.towers.find((t) => t.id === r.target && (t.state === 'up' || t.state === 'warming'));
            if (tg) { tg.state = 'broken'; tg.t = 0; ev('bomb', { from: r.id, to: tg.id }); ev('break', { id: tg.id }); }
          }
        }
      }
      r.d += sp * dt;
    }
    for (const t of S.towers) {
      if (t.kind === 'copy' || t.kind === 'vault') {
        if (t.state === 'warming' && !t.ready) {
          // no readiness check: visitors are sent to the cold tower and turned away
          t.cd -= dt; if (t.cd > 0) continue;
          const r = S.reqs.find((x) => x.hp > 0 && !x.done && inRange(t, posOf(x), T.range * 0.8));
          if (r) { r.done = true; r.dropped = true; S.hearts--; S.waveLeaks++; t.cd = T.grab; ev('dropped', { id: r.id, from: t.id }); }
          continue;
        }
        if (t.state !== 'up') continue;
        t.cd -= dt; if (t.cd > 0) continue;
        let best = null; const rg = rangeOf(t);
        // a raider with its fuse lit comes first, then whoever is furthest along the road
        const urgent = (r) => (r.type === 'raider' && r.aim != null && !r.thrown ? 1 : 0);
        for (const r of S.reqs) { if (r.hp <= 0 || r.done) continue; if (inRange(t, posOf(r), rg) && (!best || urgent(r) > urgent(best) || (urgent(r) === urgent(best) && r.d > best.d))) best = r; }
        if (!best) continue;
        if (t.kind === 'copy' && memOn() && best.mem > t.mem) {
          // the heavy order needs more memory than the plan allows: out of memory
          t.restarts++; t.state = 'oom'; t.t = 0; t.wait = Math.min(T.backoffCap, T.backoff0 * 2 ** (t.restarts - 1));
          ev('oom', { id: t.id, wait: t.wait }); continue;
        }
        const dmg = (t.kind === 'vault' ? T.vaultDmg : VERSION_DMG[t.ver] || 1) * dmgMul();
        best.hp -= dmg; t.cd = fireOf(t) * (S.fx.boost > 0 ? 0.5 : 1);
        if (t.kind === 'vault') S.vaultStore[t.ord] = (S.vaultStore[t.ord] || 0) + 1;
        ev('shot', { from: t.id, to: best.id, kind: t.kind });
      } else if (GADGETS[t.kind]) {
        if (t.state !== 'up') continue;
        const g = GADGETS[t.kind], lvMul = 1 + 0.5 * (t.lv - 1);
        const rg = g.range + 0.6 * (t.lv - 1) + 0.6 * S.ups.range;
        let ox = t.x, oz = t.z;
        if (g.fly) { const a = S.t * 0.9 + t.id; ox = t.x + Math.cos(a) * g.fly; oz = t.z + Math.sin(a) * g.fly; t.fx = ox; t.fz = oz; }
        const dmg = g.dmg * hpScale * dmgMul() * lvMul * (S.fx.boost > 0 ? 1.5 : 1);
        const alive = S.reqs.filter((r) => r.hp > 0 && !r.done);
        const near = alive.map((r) => ({ r, p: posOf(r) })).filter((x) => (x.p.x - ox) ** 2 + (x.p.z - oz) ** 2 <= rg * rg);
        if (g.ramp) {
          // laser: stays on one visitor and heats up
          let cur = near.find((x) => x.r.id === t.tgt);
          if (!cur) { cur = near.sort((a, b) => b.r.d - a.r.d)[0]; t.heat = 0; t.tgt = cur ? cur.r.id : null; if (cur) ev('beam', { from: t.id, to: cur.r.id }); }
          if (cur) { t.heat = Math.min(3, (t.heat || 0) + dt); gHit(cur.r, dmg * (1 + t.heat) * dt / g.fire); }
          continue;
        }
        t.cd -= dt; if (t.cd > 0) continue;
        if (!near.length) continue;
        const target = g.strongest ? near.sort((a, b) => b.r.hp - a.r.hp)[0] : near.sort((a, b) => b.r.d - a.r.d)[0];
        t.cd = g.fire * (1 - 0.1 * S.ups.rate) * (1 - 0.08 * (t.lv - 1)) * (S.fx.boost > 0 ? 0.5 : 1);
        if (g.pulse) {
          for (const x of near) { gHit(x.r, dmg); x.r.slowT = g.slowT; x.r.slowAmt = Math.max(x.r.slowAmt || 0, g.slow); }
          ev('pulse', { from: t.id, r: rg }); continue;
        }
        if (g.chain) {
          const hit = [target]; let last = target;
          while (hit.length < g.chain) { const nx = near.filter((x) => !hit.includes(x)).sort((a, b) => ((a.p.x - last.p.x) ** 2 + (a.p.z - last.p.z) ** 2) - ((b.p.x - last.p.x) ** 2 + (b.p.z - last.p.z) ** 2))[0]; if (!nx || (nx.p.x - last.p.x) ** 2 + (nx.p.z - last.p.z) ** 2 > 16) break; hit.push(nx); last = nx; }
          hit.forEach((x, i) => gHit(x.r, dmg * (1 - 0.2 * i)));
          ev('zap', { from: t.id, ids: hit.map((x) => x.r.id) }); continue;
        }
        if (g.splash) {
          for (const x of alive) { const p = posOf(x); if ((p.x - target.p.x) ** 2 + (p.z - target.p.z) ** 2 <= g.splash * g.splash) gHit(x, dmg); }
          ev('shot', { from: t.id, to: target.r.id, kind: t.kind, proj: g.proj, x: target.p.x, z: target.p.z, ox, oz, r: g.splash }); continue;
        }
        gHit(target.r, dmg);
        if (g.slow) { target.r.slowT = g.slowT; target.r.slowAmt = Math.max(target.r.slowAmt || 0, g.slow); }
        if (g.burn) { target.r.burnT = g.burnT; target.r.burnDps = g.burn * hpScale * dmgMul() * lvMul; }
        ev('shot', { from: t.id, to: target.r.id, kind: t.kind, proj: g.proj });
      } else if (t.kind === 'job' || t.kind === 'bell') {
        if (t.state !== 'up') continue;
        if (t.kind === 'bell') { t.cronT -= dt; if (t.cronT <= 0) { t.cronT = T.cronEvery; t.shots = T.cronShots; ev('cron', { id: t.id }); } }
        if (!t.shots) continue;
        t.cd -= dt; if (t.cd > 0) continue;
        // aim where the most visitors are bunched up
        const rad = T.blast + 0.6 * S.ups.blast; const rg = rangeOf(t);
        let best = null, bestN = 0;
        const cand = S.reqs.filter((r) => r.hp > 0 && !r.done).map((r) => ({ r, p: posOf(r) })).filter((x) => inRange(t, x.p, rg));
        for (const a of cand) { let n = 0; for (const b of cand) if ((a.p.x - b.p.x) ** 2 + (a.p.z - b.p.z) ** 2 <= rad * rad) n++; if (n > bestN) { bestN = n; best = a; } }
        if (!best) continue;
        for (const b of cand) if ((best.p.x - b.p.x) ** 2 + (best.p.z - b.p.z) ** 2 <= rad * rad) b.r.hp -= T.jobDmg * hpScale * dmgMul();
        t.cd = t.kind === 'bell' ? 0.8 : T.jobFire; t.shots--;
        ev('blast', { from: t.id, x: best.p.x, z: best.p.z, r: rad });
        if (t.kind === 'job' && t.shots <= 0) { t.state = 'done'; t.t = 0; ev('job-done', { id: t.id }); }
      }
    }
    const coinMul = (1 + 0.25 * S.ups.coins) * (S.fx.golden > 0 ? 2 : 1);
    for (const r of S.reqs) {
      if (r.done) continue;
      if (r.hp <= 0) { r.done = true; const g2 = Math.round(KINDS[r.type].reward * coinMul); S.gold += g2; S.earned += g2; S.served++; ev('served', { id: r.id, visitor: r.type, reward: g2 }); }
      else if (r.d >= paths[r.path].len) { r.done = true; S.hearts -= r.type === 'boss' ? 5 : 1; S.waveLeaks++; ev('leak', { id: r.id, path: r.path }); }
    }
    S.reqs = S.reqs.filter((r) => !r.done);

    if (S.hearts <= 0) {
      S.hearts = 0; S.phase = 'lost'; S.losses = (S.losses || 0) + 1;
      const w = wave();
      S.misses.push({ kind: 'wave', wave: w.id, title: w.title, why: w.why });
      ev('lost', { wi: S.wi });
    } else if (!S.spawnList.length && !S.reqs.length) {
      S.phase = 'won';
      const left = S.hearts / S.maxHearts;
      const stars = left >= 1 ? 3 : left >= 0.6 ? 2 : 1;
      S.results[S.wi] = { stars, leaks: S.waveLeaks };
      ev('won', { wi: S.wi, stars });
    }
  }

  // the knowledge check at the end of a chapter: every question of the chapter, right, before the next chapter opens
  api.checkList = () => ch.quiz.map((id) => ({ id, ...QUIZ[id] }));
  api.S = S;
  api.ch = ch;
  api.wave = wave;
  api.spots = () => S.spots;
  api.machineWithRoom = machineWithRoom;
  api.towerOn = towerOn;
  api.copies = copies;
  api.vaults = vaults;
  api.rangeOf = rangeOf;
  api.posOf = posOf;
  api.step = step;
  api.advance = (sec) => { const out = []; const n = Math.round(sec / T.dt); for (let i = 0; i < n; i++) { step(T.dt); out.push(...S.events); } return out; };
  api.reseed = (s) => { rand = rng(s); };
  startChapter();
  setupWave();
  return api;
}
