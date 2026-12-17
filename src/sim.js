// Reconcile game rules: no drawing here, so tests can run it in Node.
// World units: each map is about 52 x 34, x to the right, z toward the player.
import { CHAPTERS, QUIZ, UPGRADES } from './chapters.js';
export { CHAPTERS, QUIZ, UPGRADES };

export const T = {
  dt: 0.05,
  build: 1.4,        // seconds for a tower (a copy) to go up
  warm: 3,           // warm-up after building, in chapters that have it
  grab: 0.6,         // a cold tower with no readiness check turns a visitor away this often
  rubble: 1.0,       // seconds a broken tower stays as rubble before the robot clears it
  evict: 4,          // seconds before copies on a lost machine are replaced (real default: 5 minutes)
  pull: 1.0,         // seconds before a missing model shows "can't get that model"
  backoff0: 2, backoffCap: 16, restart: 0.6,
  loop: 0.5,         // how often the robot checks plan against reality
  range: 6.5, fire: 0.62,
  vaultRange: 7, vaultFire: 0.9, vaultDmg: 2.6,
  jobRange: 7.5, jobFire: 1.1, jobShots: 6, jobDmg: 0.7, blast: 2.2,
  cronEvery: 8, cronShots: 2,
  beaconRange: 4.8, beaconSlow: 0.4,
  costTower: 40, costMachine: 50, costMachineStep: 30, costJob: 30, costBell: 60,
  hpaEvery: 1.5, hpaTarget: 2.5, hpaDown: 6, // scale-down window (real default: 5 minutes)
  heartsNormal: 10,
};

export const KINDS = {
  walker: { hp: 3, speed: 4.2, reward: 5, mem: 128 },
  runner: { hp: 2, speed: 6.6, reward: 4, mem: 128 },
  chunky: { hp: 7, speed: 3.1, reward: 9, mem: 256 },
  boss:   { hp: 30, speed: 2.4, reward: 40, mem: 256 },
};
// how hard each model version serves; versions 1 to 6 exist, 7 to 9 don't
export const VERSION_DMG = { 1: 1, 2: 1.7, 3: 2.1, 4: 2.4, 5: 2.6, 6: 2.8 };
export const versionExists = (v) => v >= 1 && v <= 6;
export const POWERS = [
  { id: 'freeze', name: 'Time freeze', desc: 'Visitors stand still for 4 seconds.', secs: 4 },
  { id: 'boost', name: 'Robot boost', desc: 'Towers build at once and serve twice as fast for 8 seconds.', secs: 8 },
  { id: 'golden', name: 'Golden hour', desc: 'Double gold for 10 seconds.', secs: 10 },
];
export const MEM_STEPS = [128, 256, 512];
export const SPOT_OFFSETS = [[-1.5, -1.4], [1.5, -1.4], [-1.5, 1.4], [1.5, 1.4]];
export const HP_SCALE = { meadow: 1, canyon: 1, snow: 1.15, swamp: 1.8, volcano: 2.2, autumn: 2.3, harbor: 2.4, caves: 2.5, sky: 2.6, keep: 2.6 };

function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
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
    nextId: 1, bought: 0, loopAcc: 0, pending: 0, vaultPending: 0,
    misses: [], results: [], waveLeaks: 0, served: 0, events: [],
    snapshot: null, handTaps: 0, quizQueue: ch.quiz.slice(), quizDone: false, asked: [],
    power: Object.assign({ freeze: 1, boost: 0, golden: 0 }, opts.power || {}), fx: { freeze: 0, boost: 0, golden: 0 }, powerTurn: 0,
  };
  let rand = rng(S.seed + ch.n * 101);
  const ev = (type, data = {}) => S.events.push({ type, ...data });
  const wave = () => ch.waves[S.wi];
  const has = (tool) => (wave().tools || []).includes(tool);
  const memOn = () => !!(ch.memory || wave().memory);
  const warmOn = () => !!ch.warm || (ch.id === 'keep' && wave().boss);

  // ---------- machines and spots ----------
  function addMachine(id) {
    const sd = ch.sites.find((s) => s.id === id);
    const n = S.machines.length + 1;
    const m = { id, x: sd.x, z: sd.z, name: `Machine ${n}`, down: false, spots: SPOT_OFFSETS.map(([dx, dz], i) => ({ id: `${id}${i}`, x: sd.x + dx, z: sd.z + dz, machine: id })) };
    S.machines.push(m);
    ev('machine', { id });
    return m;
  }
  const allSpots = () => S.machines.flatMap((m) => m.spots);
  const spotById = (id) => allSpots().find((s) => s.id === id);
  const machineOf = (spotId) => S.machines.find((m) => m.spots.some((s) => s.id === spotId));
  const towerOn = (spotId) => S.towers.find((t) => t.spot === spotId && t.state !== 'gone');
  const copies = () => S.towers.filter((t) => t.kind === 'copy' && t.state !== 'gone' && t.state !== 'broken');
  const vaults = () => S.towers.filter((t) => t.kind === 'vault' && t.state !== 'gone' && t.state !== 'broken');
  const isAvail = (t) => t.state === 'up';
  const tplKey = (o) => `${o.ver}|${memOn() ? o.mem : '-'}|${o.ready ? 1 : 0}`;

  function newTower(kind, spotId, extra = {}) {
    const sp = spotId ? spotById(spotId) : null;
    const t = { id: S.nextId++, kind, spot: spotId, x: sp ? sp.x : extra.x, z: sp ? sp.z : extra.z, machine: sp ? sp.machine : extra.machine,
      state: 'building', t: 0, cd: 0, ver: S.plan.ver, mem: S.plan.mem, ready: S.plan.ready, tpl: tplKey(S.plan), restarts: 0, ...extra };
    S.towers.push(t);
    ev('build', { id: t.id, kind });
    return t;
  }
  // a free stone circle on the working machine with the fewest towers
  function freeSpot() {
    const o = S.machines.filter((m) => !m.down).map((m) => ({ m, n: m.spots.filter((s) => towerOn(s.id)).length, open: m.spots.filter((s) => !towerOn(s.id)) }))
      .filter((x) => x.open.length).sort((a, b) => a.n - b.n);
    return o.length ? o[0].open[0].id : null;
  }

  // ---------- wave setup ----------
  function startChapter() {
    S.gold = ch.gold;
    (ch.startMachines || ['A']).forEach(addMachine);
    if (ch.startWant) {
      S.plan = { on: true, want: ch.startWant, ver: ch.startVersion || 1, mem: 128, ready: false };
      S.draft = { ...S.plan };
      for (let i = 0; i < ch.startWant; i++) { const sp = freeSpot(); if (!sp) break; const t = newTower('copy', sp, { by: 'robot' }); t.state = 'up'; }
    }
  }

  function setupWave() {
    const w = wave();
    S.phase = 'build'; S.t = 0; S.reqs = []; S.waveLeaks = 0; S.quizDone = false;
    S.maxHearts = T.heartsNormal;
    S.hearts = S.maxHearts;
    S.towers = S.towers.filter((t) => t.state !== 'gone' && t.state !== 'done' && !(t.state === 'broken' && t.by !== 'hand'));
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
    for (const gr of w.groups) for (let i = 0; i < gr.count; i++) S.spawnList.push({ at: gr.at + i * gr.gap, type: gr.type, path: Math.min(gr.path || 0, paths.length - 1) });
    S.spawnList.sort((a, b) => a.at - b.at);
    S.breaks = (w.breaks || []).slice();
    S.downs = (w.nodeDown || []).map((d) => ({ ...d }));
    S.push = w.push ? { ...w.push } : null;
    S.snapshot = JSON.stringify({
      gold: S.gold, bought: S.bought, machines: S.machines.map((m) => m.id), plan: S.plan, draft: S.draft, vault: S.vault, vaultStore: S.vaultStore, daemon: S.daemon,
      auto: { on: S.auto.on, min: S.auto.min, max: S.auto.max },
      towers: S.towers.filter((t) => t.kind !== 'beacon' && t.state !== 'broken').map((t) => ({ kind: t.kind, spot: t.spot, ver: t.ver, mem: t.mem, ready: t.ready, tpl: t.tpl, by: t.by, ord: t.ord, name: t.name, shots: t.shots, cronT: t.cronT })),
    });
    ev('wave-ready', { wi: S.wi });
  }

  function restoreSnapshot() {
    const s = JSON.parse(S.snapshot);
    S.gold = s.gold; S.bought = s.bought; S.plan = s.plan; S.draft = s.draft; S.vault = s.vault; S.vaultStore = s.vaultStore; S.daemon = s.daemon;
    Object.assign(S.auto, s.auto, { draftOn: s.auto.on, draftMin: s.auto.min, draftMax: s.auto.max, recs: [] });
    S.machines = []; s.machines.forEach((id) => addMachine(id));
    S.towers = s.towers.map((t) => { const sp = spotById(t.spot); return { id: S.nextId++, ...t, x: sp.x, z: sp.z, machine: sp.machine, state: 'up', t: 0, cd: 0, restarts: 0 }; });
    ev('reset');
  }

  // ---------- player actions ----------
  const api = {};
  api.canHand = () => has('hand');
  api.canMachine = () => has('machine');
  api.has = has;
  api.memOn = memOn;

  // Tap a stone circle (or the tower on it). `kind` is what the player has selected to place.
  api.tapSpot = (spotId, kind = 'copy') => {
    if (S.phase === 'won' || S.phase === 'lost' || S.phase === 'done') return { ok: false };
    const sp = spotById(spotId);
    if (!sp) return { ok: false };
    const m = machineOf(spotId);
    const t = towerOn(spotId);
    if (kind === 'job' || kind === 'bell') {
      if (!has(kind === 'job' ? 'job' : 'cron')) return { ok: false, reason: 'locked' };
      if (t || m.down) return { ok: false, reason: 'taken' };
      const cost = kind === 'job' ? T.costJob : T.costBell;
      if (S.gold < cost) { ev('no-gold'); return { ok: false, reason: 'gold' }; }
      S.gold -= cost;
      newTower(kind, spotId, kind === 'job' ? { shots: T.jobShots } : { cronT: 2, shots: 0 });
      return { ok: true };
    }
    if (!api.canHand()) {
      S.handTaps++;
      ev('hands-off', { spot: spotId, tower: !!t });
      return { ok: false, reason: 'hands-off' };
    }
    if (t && t.state !== 'broken') return { ok: false, reason: 'taken' };
    if (S.gold < T.costTower) { ev('no-gold'); return { ok: false, reason: 'gold' }; }
    if (t) S.towers = S.towers.filter((x) => x !== t);
    S.gold -= T.costTower;
    newTower('copy', spotId, { by: 'hand' });
    return { ok: true };
  };

  // each extra machine in a chapter costs a bit more
  api.machineCost = () => T.costMachine + T.costMachineStep * S.bought;
  api.buyMachine = (siteId) => {
    if (!api.canMachine()) return { ok: false, reason: 'locked' };
    if (!ch.sites.some((s) => s.id === siteId)) return { ok: false };
    if (S.machines.some((m) => m.id === siteId)) return { ok: false, reason: 'owned' };
    const cost = api.machineCost();
    if (S.gold < cost) { ev('no-gold'); return { ok: false, reason: 'gold' }; }
    S.gold -= cost; S.bought++;
    addMachine(siteId);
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
    const id = S.quizQueue[0];
    return id ? { id, ...QUIZ[id] } : null;
  };
  api.answer = (id, choice) => {
    const q = QUIZ[id]; if (!q) return null;
    S.quizDone = true;
    S.quizQueue = S.quizQueue.filter((x) => x !== id);
    const right = choice === q.a;
    S.asked.push({ id, right });
    if (right) {
      S.stars++; S.gold += 20;
      const kind = POWERS[S.powerTurn++ % POWERS.length].id; S.power[kind]++;
      ev('star', { power: kind });
    }
    else { S.quizQueue.push(id); S.misses.push({ kind: 'quiz', id, q: q.q, right: q.opts[q.a], why: q.why }); }
    return { right, why: q.why, answer: q.opts[q.a] };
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
    const create = (n) => { for (let i = 0; i < n; i++) { const sp = freeSpot(); if (!sp) { pend += n - i; break; } newTower('copy', sp, { by: 'robot' }); } };
    const remove = (list) => list.forEach((t) => { t.state = 'gone'; ev('remove', { id: t.id }); });
    if (!old.length) {
      if (fresh.length < want) create(want - fresh.length);
      else if (fresh.length > want) remove(fresh.slice().sort((a, b) => (isAvail(a) - isAvail(b)) || b.id - a.id).slice(0, fresh.length - want));
    } else {
      // rolling update: new copies up to want + surge in total; old ones go while enough stay available
      const room = Math.max(0, Math.min(want - fresh.length, want + surge - all.length));
      if (room > 0) create(room);
      const now = copies();
      const newNotAvail = now.filter((t) => t.tpl === key && !isAvail(t)).length;
      let canRemove = now.length - (want - unav) - newNotAvail;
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
      const sp = freeSpot();
      if (!sp) { S.vaultPending = want - o; return; }
      newTower('vault', sp, { ord: o, name: `vault-${o}` });
      if (!(S.vaultStore[o] >= 0)) S.vaultStore[o] = 0;
      return;
    }
  }

  function daemonController() {
    for (const m of S.machines) {
      const b = S.towers.find((t) => t.kind === 'beacon' && t.machine === m.id && t.state !== 'gone');
      if (S.daemon.on && !m.down && !b) newTower('beacon', null, { x: m.x, z: m.z, machine: m.id });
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
    if (live) autoscaler(dt);
    S.loopAcc += dt;
    if (S.loopAcc >= T.loop) { S.loopAcc = 0; deploymentController(); if (has('vault') || S.vault.want) vaultController(); daemonController(); }
    if (!live) return;

    S.t += dt;
    for (const k of Object.keys(S.fx)) if (S.fx[k] > 0) S.fx[k] = Math.max(0, S.fx[k] - dt);
    if (S.fx.boost > 0) for (const t of S.towers) { if (t.state === 'building' && versionExists(t.ver)) t.t += dt * 6; if (t.state === 'warming') t.t += dt * 6; }
    while (S.spawnList.length && S.spawnList[0].at <= S.t) {
      const s = S.spawnList.shift(); const k = KINDS[s.type];
      let hp = k.hp * hpScale * (wave().hp || 1) * (s.type === 'boss' ? 1 + 0.12 * ch.n : 1);
      const mem = s.type === 'boss' && ch.id === 'volcano' ? 512 : k.mem;
      S.reqs.push({ id: S.nextId++, type: s.type, path: s.path, d: 0, hp, max: hp, speed: k.speed, mem, wob: rand() * 6 });
      ev('spawn', { type: s.type });
    }
    while (S.breaks.length && S.breaks[0] <= S.t) { S.breaks.shift(); breakOne(); }
    for (const d of S.downs) {
      if (!d.done && d.t <= S.t) {
        d.done = true;
        const cand = S.machines.filter((m) => !m.down).sort((a, b) => S.towers.filter((t) => t.machine === b.id).length - S.towers.filter((t) => t.machine === a.id).length);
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
      let sp = r.speed;
      r.slowed = false;
      if (beacons.length) { const p = posOf(r); if (beacons.some((b) => inRange(b, p, T.beaconRange))) { sp *= 1 - slow; r.slowed = true; } }
      if (S.fx.freeze > 0) sp = 0;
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
        for (const r of S.reqs) { if (r.hp <= 0 || r.done) continue; if (inRange(t, posOf(r), rg) && (!best || r.d > best.d)) best = r; }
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
      if (r.hp <= 0) { r.done = true; const g2 = Math.round(KINDS[r.type].reward * coinMul); S.gold += g2; S.served++; ev('served', { id: r.id, type: r.type, reward: g2 }); }
      else if (r.d >= paths[r.path].len) { r.done = true; S.hearts -= r.type === 'boss' ? 5 : 1; S.waveLeaks++; ev('leak', { id: r.id, path: r.path }); }
    }
    S.reqs = S.reqs.filter((r) => !r.done);

    if (S.hearts <= 0) {
      S.hearts = 0; S.phase = 'lost';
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
  api.spots = allSpots;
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
