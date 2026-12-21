// Reconcile 3D scene: one island diorama per chapter, drawn with three.js. All art is made here from shapes; no image files.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { makePath, T, versionExists, MACHINE_ROOM, GADGETS } from './sim.js';

// mulberry32; increment 0x6D2B79F5 in two halves (see src/sim.js).
function rng(seed) { let a = seed >>> 0; return () => { a = (a + (0x6D2B << 16 | 0x79F5)) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
let R = rng(11);
const rr = (a, b) => a + (b - a) * R();
const pickOf = (arr) => arr[Math.floor(R() * arr.length)];

const ISLAND = { w: 62, d: 40 };
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0, ...o });
const glowMat = (color, intensity = 2, o = {}) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, roughness: 0.3, ...o });

// crystal colour for each model version
export const VERSION_COLOR = { 1: 0x2ee6c8, 2: 0x4aa8ff, 3: 0xb070ff, 4: 0xffc23d, 5: 0xff6fb5, 6: 0x7dff6a };

// ---------------------------------------------------------------- themes
export const THEMES = {
  meadow:  { ground: [0x6fc24a, 0x4fa83c, 0x8fd35a], cliff: 0x9a6b43, turf: 0x4fa83c, road: [0xbeb6a6, 0xa89e8c, 0xcdc6b6], bed: 0x7d6a52, sea: 0x4fb4d8, seaKind: 'water', fog: 0xbfe6f5, sky: ['#9fdcff', '#e8f7ff'], tuft: [0x5fb846, 0x83cc52], flowers: true, weather: null },
  canyon:  { ground: [0xe2a35f, 0xcf8a4a, 0xedbb7a], cliff: 0xb4552f, turf: 0xc9773d, road: [0xd3be9a, 0xc1a87d, 0xd8caae], bed: 0x9a6a3e, sea: 0xd99a5e, seaKind: 'sand', fog: 0xf3d2a6, sky: ['#ffbf80', '#ffe9cc'], tuft: [0xb8a24c, 0x9c8a3a], flowers: false, weather: 'dust' },
  // snow is nearly white, so it gets less light and less glow, a blue-grey tint and darker roads, or the map washes out
  snow:    { ground: [0xc9d6e4, 0xb9c8d9, 0xd6e0eb], cliff: 0x6f86a0, turf: 0xbccbdc, road: [0x7d8896, 0x6b7684, 0x8c96a2], bed: 0x5e6b7a, sea: 0x7fc4e2, seaKind: 'ice', fog: 0xb4c8dc, exposure: 0.8, sunMul: 0.7, bloom: 0.12, sky: ['#b8d8f0', '#f4fbff'], tuft: [0xc8d8e6, 0xb2c6d6], flowers: false, weather: 'snow' },
  swamp:   { ground: [0x5d7a3a, 0x4a6530, 0x6f8c45], cliff: 0x4a3c2a, turf: 0x48622f, road: [0x948d74, 0x7c7662, 0xa39c84], bed: 0x4a4434, sea: 0x3f5a46, seaKind: 'murk', fog: 0xa9bfa2, fogNear: 45, sky: ['#9fb89c', '#dbe8d4'], tuft: [0x6b8a3a, 0x7d9c40], flowers: false, weather: 'fireflies' },
  volcano: { ground: [0x4a4044, 0x3a3236, 0x5a4e50], cliff: 0x2a2224, turf: 0x3a3034, road: [0x796f69, 0x615954, 0x8a8079], bed: 0x2e2626, sea: 0xff5a1a, seaKind: 'lava', fog: 0x5a3a34, sky: ['#5a2a2a', '#c86a3a'], tuft: [0x5a4a40, 0x6a5a48], flowers: false, weather: 'embers' },
  autumn:  { ground: [0xc9a44a, 0xb5883a, 0x8fa846], cliff: 0x8a5a33, turf: 0xa8823a, road: [0xbeb6a6, 0xaa9e87, 0xcac1b0], bed: 0x7d6a52, sea: 0x4f9ec8, seaKind: 'water', fog: 0xf0d8b0, sky: ['#ffcf8f', '#fff2dc'], tuft: [0xc28a3a, 0xa8a040], flowers: false, weather: 'leaves' },
  harbor:  { ground: [0xdcc48a, 0xcfb274, 0x8cc250], cliff: 0xc9a46a, turf: 0xe0c27e, road: [0xbeb093, 0xac9a7b, 0xcdc1a8], bed: 0x9a8160, sea: 0x2fb8d8, seaKind: 'water', fog: 0xc8eef8, sky: ['#7fd4ff', '#e6f9ff'], tuft: [0x8cc456, 0xa8d060], flowers: true, weather: null },
  caves:   { ground: [0x3e3458, 0x332a4a, 0x4a3f66], cliff: 0x241d36, turf: 0x2f2744, road: [0x6b6480, 0x57506e, 0x7b7492], bed: 0x231c33, sea: 0x18122a, seaKind: 'void', fog: 0x1a1430, fogNear: 50, sky: ['#120c22', '#2a2048'], tuft: [0x4a3f70, 0x5a4a88], flowers: false, weather: 'fireflies', dark: true },
  sky:     { ground: [0x7fd06a, 0x62bc54, 0x9ae07c], cliff: 0x9a7a5a, turf: 0x5fb24e, road: [0xccc6ba, 0xb6b0a1, 0xd8d4cc], bed: 0x8a7a66, sea: 0xffffff, seaKind: 'cloud', fog: 0xdff2ff, sky: ['#6ec2ff', '#e6f6ff'], tuft: [0x6cc456, 0x90d866], flowers: true, weather: 'clouds' },
  keep:    { ground: [0x9aa0a6, 0x868c93, 0x6fb04a], cliff: 0x6a6a72, turf: 0x5f9c44, road: [0xbcb7ac, 0xa6a093, 0xcac5ba], bed: 0x6a645a, sea: 0x3f8fc0, seaKind: 'water', fog: 0xc6dcef, sky: ['#8fc6ff', '#eef6ff'], tuft: [0x5fb846, 0x83cc52], flowers: true, weather: null, courtyard: true },
};

// tilt-shift: blur grows toward the top and bottom of the screen, like a photo of a model
const TiltShader = {
  uniforms: { tDiffuse: { value: null }, delta: { value: new THREE.Vector2(1, 0) }, amount: { value: 1.3 }, center: { value: 0.53 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 delta; uniform float amount; uniform float center; varying vec2 vUv;
    void main(){
      float d = abs(vUv.y - center); float r = smoothstep(0.2, 0.56, d) * amount;
      vec4 c = vec4(0.0); float tot = 0.0;
      for (float i = -4.0; i <= 4.0; i += 1.0) { float w = exp(-i*i/8.0); c += texture2D(tDiffuse, vUv + delta * i * r) * w; tot += w; }
      gl_FragColor = c / tot;
    }`,
};

export function createScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.45;
  scene.fog = new THREE.Fog(0xbfe6f5, 75, 150);

  const camera = new THREE.PerspectiveCamera(30, 16 / 9, 1, 400);
  const camTarget = new THREE.Vector3(0, 0, 1.2);
  const camHome = new THREE.Vector3(0, 0, 1.2); let zoom = 1; // 1 = default view; bigger = closer

  const hemi = new THREE.HemisphereLight(0xdff1ff, 0x5a7d3a, 0.95); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.6);
  sun.position.set(-22, 38, 20); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -36, right: 36, top: 26, bottom: -26, near: 1, far: 110 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04; sun.shadow.radius = 4;
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xbcd8ff, 0.5); fill.position.set(22, 14, -12); scene.add(fill);

  const shadowAll = (o) => o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });

  // ---------- shared pieces ----------
  const stoneMat = mat(0xb9b0a0, { roughness: 0.8 });
  const woodMat = mat(0x9b6a3e, { roughness: 0.75 });
  const woodDark = mat(0x6f4a2a, { roughness: 0.8 });
  const trunkMat = mat(0x8a5a33, { roughness: 0.8 });
  const leafGeo = new THREE.IcosahedronGeometry(1, 3);
  const trimMat = mat(0x5a6470, { roughness: 0.4, metalness: 0.4 });
  const labelCache = new Map();

  // ---------- text helpers ----------
  function textTexture(text, o = {}) {
    const c = document.createElement('canvas'); c.width = o.w || 512; c.height = o.h || 128;
    const ctx = c.getContext('2d'); const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const draw = (t, opt = o) => {
      ctx.clearRect(0, 0, c.width, c.height);
      ctx.fillStyle = opt.color || '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const lines = String(t).split('\n'); const size = opt.size || 64;
      lines.forEach((ln, i) => { ctx.font = `800 ${i === 0 && opt.titleSize ? opt.titleSize : size}px system-ui, sans-serif`; ctx.fillText(ln, c.width / 2, c.height / 2 + (i - (lines.length - 1) / 2) * size * 1.15); });
      tex.needsUpdate = true;
    };
    draw(text); tex.draw = draw; return tex;
  }
  function labelSprite(text, color = '#fff', bg = 'rgba(30,26,22,0.74)') {
    const key = `${text}|${color}|${bg}`;
    let tex = labelCache.get(key);
    let aspect;
    if (!tex) {
      const c = document.createElement('canvas'); c.width = 1024; c.height = 176; const ctx = c.getContext('2d');
      ctx.font = '800 84px system-ui, sans-serif'; const w = Math.min(1000, ctx.measureText(text).width + 90);
      ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect((1024 - w) / 2, 20, w, 136, 60); ctx.fill();
      ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, 512, 92);
      tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.userData = { w };
      labelCache.set(key, tex);
    }
    aspect = tex.userData.w / 176;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, depthTest: false, transparent: true }));
    sp.renderOrder = 10;
    sp.userData.aspect = aspect;
    sp.scale.set(0.56 * 1024 / 176, 0.56, 1);
    return sp;
  }
  function setLabel(holder, key, text, color, y, h = 0.62) {
    if (holder.userData[key + 'Text'] === text) return;
    if (holder.userData[key]) { holder.remove(holder.userData[key]); holder.userData[key].material.dispose(); holder.userData[key] = null; }
    holder.userData[key + 'Text'] = text;
    if (!text) return;
    const sp = labelSprite(text, color);
    sp.scale.set(h * 1024 / 176, h, 1); sp.position.y = y;
    holder.add(sp); holder.userData[key] = sp;
  }

  // ---------- per-chapter world ----------
  let world = null, theme = THEMES.meadow, paths = [], chapter = null;
  let sea = null, weather = null, torches = [], winMat = null, swirls = [], lavaMats = [], boardTex = null, board = null, glowBits = [];
  const sites = new Map(), machines = new Map(), towers = new Map(), visitors = new Map();
  const pickables = [];
  let roadDist = () => 99, nearSite = () => false, rackSlots = [], propsGroup = null;
  const pads = new Map();

  // Removed objects (towers, visitors, machines, pads) free what they hold on the GPU. Many models share
  // geometry and materials, so free() only queues the object; once a frame flushFree() disposes the
  // geometry and materials that nothing left in the scene still uses (and never those marked shared).
  // Material textures stay: the label textures are cached and reused.
  const freeQ = [];
  function free(root) { if (root) freeQ.push(root); }
  function flushFree() {
    if (!freeQ.length) return;
    const used = new Set(); scene.traverse((o) => { if (o.geometry) used.add(o.geometry); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => used.add(m)); });
    for (const root of freeQ.splice(0)) root.traverse((o) => {
      if (o.geometry && !o.geometry.userData.shared && !used.has(o.geometry)) o.geometry.dispose();
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { if (!m.userData?.shared && !used.has(m)) m.dispose(); });
    });
  }
  function disposeWorld() {
    if (!world) return;
    scene.remove(world);
    flushFree();
    world.traverse((o) => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); if (o.material && !o.material.userData?.shared) { (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { if (m.map && !labelCache.has(m.map)) {} m.dispose(); }); } });
    sites.clear(); machines.clear(); towers.clear(); visitors.clear(); pads.clear(); pickables.length = 0;
    torches = []; swirls = []; lavaMats = []; glowBits = []; fx.length = 0;
    robotQ.length = 0; robotTask = null;
  }

  function loadChapter(ch) {
    disposeWorld();
    chapter = ch; theme = THEMES[ch.theme] || THEMES.meadow;
    R = rng(ch.n * 977 + 13);
    world = new THREE.Group(); scene.add(world);
    paths = ch.paths.map(makePath);
    const segs = paths.flatMap((p) => p.seg);
    roadDist = (x, z) => {
      let best = 1e9;
      for (const s of segs) { const dx = s.x1 - s.x0, dz = s.z1 - s.z0, L = dx * dx + dz * dz; let f = ((x - s.x0) * dx + (z - s.z0) * dz) / L; f = Math.max(0, Math.min(1, f)); best = Math.min(best, Math.hypot(x - (s.x0 + dx * f), z - (s.z0 + dz * f))); }
      return best;
    };
    nearSite = (x, z) => z < -16.4 && Math.abs(x) < 29; // the row of machine racks along the back
    // frame the roads: centre the camera on them
    { const pts = ch.paths.flat(); const xs = pts.map((q) => q[0]), zs = pts.map((q) => q[1]);
      camHome.set((Math.min(...xs) + Math.max(...xs)) / 2, 0, (Math.min(...zs) + Math.max(...zs)) / 2 + 1.2); camTarget.copy(camHome); zoom = 1; }
    rackSlots = [];
    for (let x = -26.5; x <= 26.5 && rackSlots.length < 14; x += 3.4) if (roadDist(x, -18.3) > 2.8) rackSlots.push(x);
    const ends = paths.map((p) => { const e = p.points[p.points.length - 1], q = p.points[p.points.length - 2]; const dir = Math.atan2(e[0] - q[0], e[1] - q[1]); return { x: e[0] + Math.sin(dir) * 2.6, z: e[1] + Math.cos(dir) * 2.6, dir }; });
    const starts = paths.map((p) => { const s = p.points[0], q = p.points[1]; const dir = Math.atan2(q[0] - s[0], q[1] - s[1]); return { x: s[0] + Math.sin(dir) * 0.6, z: s[1] + Math.cos(dir) * 0.6, dir }; });
    const shopAt = ends[0];
    const keepOut = (x, z, r) => Math.hypot(x - shopAt.x, z - shopAt.z) < 4.5 + r || starts.some((s) => Math.hypot(x - s.x, z - s.z) < 4 + r);
    const free = (x, z, r = 1.2) => roadDist(x, z) > 2.2 + r && !nearSite(x, z, 4 + r * 0.4) && Math.abs(x) < ISLAND.w / 2 - 1.2 && Math.abs(z) < ISLAND.d / 2 - 1.2 && !keepOut(x, z, r);
    const scatter = (n, r, fn, tries = 500) => { for (let i = 0, k = 0; i < tries && k < n; i++) { const x = rr(-29, 29), z = rr(-18.5, 18.5); if (free(x, z, r)) { fn(x, z); k++; } } };

    buildIsland(theme);
    buildRoad(theme);
    const props = new THREE.Group(); world.add(props); propsGroup = props;
    const add = (o) => { shadowAll(o); props.add(o); return o; };
    PROPS[ch.theme]?.({ add, free, scatter, theme, props, roadDist, ends, starts });
    // grass tufts and flowers
    const tuftGeo = new THREE.ConeGeometry(0.07, 0.55, 4); tuftGeo.translate(0, 0.27, 0);
    const tufts = new THREE.InstancedMesh(tuftGeo, mat(0xffffff, { roughness: 0.8 }), 2600);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3(), cc = new THREE.Color();
    let tn = 0;
    if (!theme.courtyard || true) for (let i = 0; i < 9000 && tn < 2600; i++) {
      const x = rr(-30.5, 30.5), z = rr(-19.5, 19.5);
      if (roadDist(x, z) < 1.7 || nearSite(x, z, 3.6) || keepOut(x, z, -1)) continue;
      if (theme.courtyard && Math.abs(z) < 12 && Math.abs(x) < 26 && R() < 0.85) continue;
      q.setFromEuler(new THREE.Euler(rr(-0.35, 0.35), R() * 6, rr(-0.35, 0.35)));
      m4.compose(v.set(x, 0, z), q, sc.setScalar(rr(0.6, 1.25)));
      tufts.setMatrixAt(tn, m4); tufts.setColorAt(tn, cc.set(pickOf(theme.tuft))); tn++;
    }
    tufts.count = tn; tufts.receiveShadow = true; world.add(tufts);
    if (theme.flowers) {
      const flowers = new THREE.InstancedMesh(new THREE.SphereGeometry(0.11, 8, 6), mat(0xffffff, { roughness: 0.5 }), 260);
      let fn = 0;
      for (let i = 0; i < 3000 && fn < 260; i++) { const x = rr(-29, 29), z = rr(-18, 18); if (!free(x, z, 0)) continue; m4.compose(v.set(x, 0.22, z), q.identity(), sc.setScalar(rr(0.7, 1.2))); flowers.setMatrixAt(fn, m4); flowers.setColorAt(fn, cc.set(pickOf([0xffffff, 0xffe66b, 0xff8fb1, 0xb59bff]))); fn++; }
      flowers.count = fn; world.add(flowers);
    }
    starts.forEach((s) => buildPortal(s));
    buildShop(shopAt);
    buildBoard();
    buildWeather(theme.weather);
    world.add(robot); robot.visible = false; robot.position.set(0, 6, 12);
    world.add(cursor, rangeRing);
    applyLight();
  }

  function buildIsland(th) {
    const seaMat = th.seaKind === 'lava' ? glowMat(0xff5a1a, 0.7, { roughness: 0.6 })
      : th.seaKind === 'cloud' ? mat(0xffffff, { roughness: 1, transparent: true, opacity: 0.0 })
        : th.seaKind === 'void' ? mat(0x0c0818, { roughness: 1 })
          : th.seaKind === 'sand' ? mat(th.sea, { roughness: 1 })
            : mat(th.sea, { roughness: th.seaKind === 'ice' ? 0.1 : 0.16, metalness: 0.05, transparent: true, opacity: 0.94 });
    if (th.seaKind === 'lava') lavaMats.push(seaMat);
    sea = new THREE.Mesh(new THREE.CircleGeometry(170, 64), seaMat);
    sea.rotation.x = -Math.PI / 2; sea.position.y = th.seaKind === 'sand' ? -4.4 : -3.4; sea.receiveShadow = true; world.add(sea);
    if (th.seaKind === 'cloud') {
      // a carpet of clouds under the island
      const cm = mat(0xffffff, { roughness: 1 });
      for (let i = 0; i < 70; i++) { const a = R() * Math.PI * 2, r = rr(30, 70); const c = new THREE.Mesh(leafGeo, cm); c.position.set(Math.cos(a) * r * 1.2, rr(-9, -5), Math.sin(a) * r * 0.8); c.scale.set(rr(4, 9), rr(1.6, 3), rr(3, 6)); world.add(c); }
      for (let i = 0; i < 14; i++) { const c = new THREE.Mesh(leafGeo, cm); c.position.set(rr(-30, 30), rr(-8, -6.5), rr(-20, 20)); c.scale.set(rr(4, 8), 2, rr(3, 5)); world.add(c); }
      // small floating islets
      for (let i = 0; i < 6; i++) { const g = new THREE.Group(); const s = rr(1.5, 3.2); const top = new THREE.Mesh(new THREE.CylinderGeometry(s, s * 0.9, 0.6, 18), mat(th.ground[0])); const rock = new THREE.Mesh(new THREE.ConeGeometry(s * 0.9, s * 1.8, 14), mat(th.cliff)); rock.rotation.x = Math.PI; rock.position.y = -s * 0.95 - 0.3; g.add(top, rock); const a = R() * Math.PI * 2; g.position.set(Math.cos(a) * rr(38, 50), rr(-3, 3), Math.sin(a) * rr(26, 34)); shadowAll(g); world.add(g); }
    }
    const cliff = new THREE.Mesh(new RoundedBoxGeometry(ISLAND.w, 5, ISLAND.d, 4, 1.6), mat(th.cliff, { roughness: 0.9 }));
    cliff.position.y = -2.7; cliff.receiveShadow = true; world.add(cliff);
    if (th.seaKind === 'cloud') { const under = new THREE.Mesh(new THREE.ConeGeometry(ISLAND.w * 0.42, 14, 10), mat(th.cliff, { roughness: 0.95 })); under.rotation.x = Math.PI; under.scale.z = ISLAND.d / ISLAND.w; under.position.y = -11.5; world.add(under); }
    const strata = new THREE.Mesh(new RoundedBoxGeometry(ISLAND.w - 0.6, 1.2, ISLAND.d - 0.6, 3, 0.5), mat(new THREE.Color(th.cliff).multiplyScalar(0.72).getHex(), { roughness: 0.95 }));
    strata.position.y = -3.6; world.add(strata);
    const turf = new THREE.Mesh(new RoundedBoxGeometry(ISLAND.w + 0.3, 0.9, ISLAND.d + 0.3, 4, 0.42), mat(th.turf, { roughness: 0.85 }));
    turf.position.y = -0.46; turf.receiveShadow = true; world.add(turf);
    const gtop = new THREE.PlaneGeometry(ISLAND.w - 0.4, ISLAND.d - 0.4, 248, 160);
    gtop.rotateX(-Math.PI / 2);
    const gc = []; const gp = gtop.attributes.position;
    const cA = new THREE.Color(th.ground[0]), cB = new THREE.Color(th.ground[1]), cC = new THREE.Color(th.ground[2]), cD = new THREE.Color(th.bed).lerp(new THREE.Color(th.ground[0]), 0.4);
    const tile = new THREE.Color(th.ground[1]);
    for (let i = 0; i < gp.count; i++) {
      const x = gp.getX(i), z = gp.getZ(i);
      const n = Math.sin(x * 0.35 + Math.sin(z * 0.21) * 2) * 0.5 + Math.sin(z * 0.43 - x * 0.12) * 0.35 + Math.sin(x * 1.7 + z * 1.3) * 0.15;
      let c;
      if (th.courtyard && Math.abs(z) < 12.5 && Math.abs(x) < 27) {
        // paved courtyard: checker tiles
        const k = (Math.floor(x / 1.6) + Math.floor(z / 1.6)) & 1;
        c = (k ? cA : tile).clone().lerp(cC, 0.02);
      } else c = cA.clone().lerp(n > 0 ? cC : cB, Math.abs(n) * 0.9);
      const rd = roadDist(x, z);
      if (rd < 2.2) c.lerp(cD, 0.8 * Math.max(0, Math.min(1, 1 - (rd - 1.4) / 0.8)));
      gc.push(c.r, c.g, c.b);
      gp.setY(i, rd > 2.4 && !nearSite(x, z, 3.9) && !th.courtyard ? Math.max(0, n) * (th.seaKind === 'ice' ? 0.35 : 0.18) : 0);
    }
    gtop.setAttribute('color', new THREE.Float32BufferAttribute(gc, 3));
    gtop.computeVertexNormals();
    const ground = new THREE.Mesh(gtop, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: th.seaKind === 'ice' ? 0.55 : 0.88 }));
    ground.receiveShadow = true; world.add(ground);
  }

  function buildRoad(th) {
    const stoneGeo = new RoundedBoxGeometry(0.78, 0.34, 0.78, 2, 0.13);
    const stones = [];
    const seen = new Set();
    const put = (x, z, rot) => { const k = `${Math.round(x / 0.7)},${Math.round(z / 0.7)}`; if (seen.has(k)) return; seen.add(k); stones.push([x + rr(-0.05, 0.05), z + rr(-0.05, 0.05), rot + rr(-0.12, 0.12)]); };
    for (const p of paths) {
      for (let d = 0; d < p.len + 0.6; d += 0.86) {
        const a = p.at(Math.min(p.len, d)); const nx = Math.cos(a.dir), nz = -Math.sin(a.dir);
        for (let k = -1; k <= 1; k++) put(a.x + nx * k * 0.86, a.z + nz * k * 0.86, a.dir);
      }
      for (let i = 1; i < p.points.length - 1; i++) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) put(p.points[i][0] + a * 0.86, p.points[i][1] + b * 0.86, 0);
    }
    const road = new THREE.InstancedMesh(stoneGeo, mat(0xffffff, { roughness: 0.78 }), stones.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3(), cc = new THREE.Color();
    stones.forEach(([x, z, rot], i) => {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot);
      sc.set(rr(0.92, 1.05), rr(0.7, 1.1), rr(0.92, 1.05));
      m4.compose(v.set(x, 0.05 + rr(-0.03, 0.03), z), q, sc);
      road.setMatrixAt(i, m4);
      cc.set(th.road[0]).lerp(new THREE.Color(R() < 0.5 ? th.road[1] : th.road[2]), R() * 0.8);
      road.setColorAt(i, cc);
    });
    road.receiveShadow = true; road.castShadow = true; world.add(road);
    for (const p of paths) for (const s of p.seg) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.12, s.len + 3.1), mat(th.bed, { roughness: 1 }));
      b.position.set((s.x0 + s.x1) / 2, 0.0, (s.z0 + s.z1) / 2); b.rotation.y = Math.atan2(s.x1 - s.x0, s.z1 - s.z0); b.receiveShadow = true; world.add(b);
    }
  }

  function buildPortal(s) {
    const portal = new THREE.Group();
    const caves = theme.dark;
    const pm = caves ? mat(0x4a3f66, { roughness: 0.85 }) : stoneMat;
    for (const sx of [-1.9, 1.9]) { const pil = new THREE.Mesh(new RoundedBoxGeometry(0.9, 3.4, 0.9, 2, 0.15), pm); pil.position.set(sx, 1.7, 0); portal.add(pil); }
    const arch = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.42, 10, 24, Math.PI), pm); arch.position.y = 3.3; portal.add(arch);
    const sm = new THREE.MeshStandardMaterial({ color: 0x8a5cff, emissive: 0x7a4cff, emissiveIntensity: 1.6, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
    const swirl = new THREE.Mesh(new THREE.CircleGeometry(1.5, 32), sm); swirl.position.y = 2.4; swirl.scale.set(1, 1.35, 1); portal.add(swirl);
    portal.position.set(s.x, 0, s.z); portal.rotation.y = s.dir; shadowAll(portal); swirl.castShadow = false; world.add(portal);
    swirls.push({ swirl, sm });
  }

  function buildShop(at) {
    const shop = new THREE.Group();
    const keep = theme.courtyard;
    const wallMat = mat(keep ? 0xd8d2c6 : 0xf4e6cc, { roughness: 0.7 });
    const roofMat = mat(keep ? 0x3d5fb0 : theme.dark ? 0x7a4cff : 0xcf4b3f, { roughness: 0.5 });
    const body = new THREE.Mesh(new RoundedBoxGeometry(4.2, keep ? 4.2 : 3.0, 4.4, 3, 0.25), wallMat); body.position.y = keep ? 2.1 : 1.5; shop.add(body);
    if (keep) {
      for (const z of [-2.6, 2.6]) { const tw = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.2, 6, 16), wallMat); tw.position.set(0, 3, z); shop.add(tw); const cone = new THREE.Mesh(new THREE.ConeGeometry(1.4, 2.4, 16), roofMat); cone.position.set(0, 7.2, z); shop.add(cone); }
    } else { const roof = new THREE.Mesh(new THREE.ConeGeometry(3.6, 2.4, 4), roofMat); roof.position.y = 4.2; roof.rotation.y = Math.PI / 4; shop.add(roof); }
    const base = new THREE.Mesh(new RoundedBoxGeometry(4.8, 0.5, 5.0, 2, 0.15), stoneMat); base.position.y = 0.25; shop.add(base);
    const door = new THREE.Mesh(new RoundedBoxGeometry(0.2, 1.9, 1.4, 2, 0.08), woodDark); door.position.set(-2.1, 1.25, 0); shop.add(door);
    winMat = new THREE.MeshStandardMaterial({ color: 0xffe9a8, emissive: 0xffc860, emissiveIntensity: 0.25 });
    for (const z of [-1.4, 1.4]) { const w = new THREE.Mesh(new RoundedBoxGeometry(0.15, 0.8, 0.8, 2, 0.06), winMat); w.position.set(-2.1, 2.0, z); shop.add(w); }
    const sign = new THREE.Mesh(new RoundedBoxGeometry(0.15, 0.9, 2.4, 2, 0.08), woodMat); sign.position.set(-2.25, keep ? 3.6 : 3.35, 0); shop.add(sign);
    const signTex = textTexture('YOUR APP', { w: 512, h: 192, size: 92, color: '#fff6dc' });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.8), new THREE.MeshBasicMaterial({ map: signTex, transparent: true }));
    face.position.set(-2.34, sign.position.y, 0); face.rotation.y = -Math.PI / 2; shop.add(face);
    for (const z of [-3.0, 3.0]) {
      const tg = new THREE.Group();
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 1.8, 8), woodDark); post.position.y = 0.9; tg.add(post);
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.2, 0.35, 12), mat(0x5c4636, { metalness: 0.3 })); bowl.position.y = 1.9; tg.add(bowl);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.7, 10), new THREE.MeshStandardMaterial({ color: 0xffb347, emissive: 0xff8a1f, emissiveIntensity: 3 })); flame.position.y = 2.35; tg.add(flame);
      const light = new THREE.PointLight(0xff9a3c, 5, 9, 1.6); light.position.y = 2.5; tg.add(light);
      tg.position.set(-3.0, 0, z); shop.add(tg); torches.push({ flame, light });
    }
    shop.position.set(at.x, 0, at.z); shop.rotation.y = at.dir - Math.PI / 2;
    shadowAll(shop); face.castShadow = false; world.add(shop);
  }

  function buildBoard() {
    board = new THREE.Group();
    boardTex = textTexture('', { w: 512, h: 320 });
    const p1 = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 2.6, 8), woodDark); p1.position.set(-1.3, 1.3, 0); board.add(p1);
    const p2 = p1.clone(); p2.position.x = 1.3; board.add(p2);
    const panel = new THREE.Mesh(new RoundedBoxGeometry(3.2, 2.0, 0.18, 2, 0.08), woodMat); panel.position.y = 2.0; board.add(panel);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 1.8), new THREE.MeshBasicMaterial({ map: boardTex, transparent: true })); face.position.set(0, 2.0, 0.1); board.add(face);
    // a free spot near the front for the board
    let best = null;
    for (let i = 0; i < 400; i++) { const x = rr(-18, 18), z = rr(12, 17.5); if (roadDist(x, z) > 3.4 && !nearSite(x, z, 4.6)) { best = [x, z]; break; } }
    if (!best) best = [-24, 16];
    board.position.set(best[0], 0, best[1]); board.rotation.y = -0.12; shadowAll(board); board.visible = false; world.add(board);
    board.userData.home = new THREE.Vector3(best[0], 4.8, best[1] + 0.8);
  }

  // ---------- machines and their stone circles ----------
  const plinthGeo = new THREE.CylinderGeometry(0.92, 1.0, 0.3, 28);
  const ringGeo = new THREE.TorusGeometry(0.9, 0.07, 8, 40);
  const platGeo = new RoundedBoxGeometry(6.0, 0.55, 5.6, 3, 0.2);
  const platMat = mat(0x9fa6ad, { roughness: 0.55, metalness: 0.15 });
  const platDown = mat(0x4a4e54, { roughness: 0.7, metalness: 0.1 });
  // each machine has a colour; towers wear a ring in the colour of the machine they run on
  const MCOL = [0x4fc3ff, 0xff8a3d, 0x7ddc5a, 0xd77dff, 0xffd84a, 0xff6b9a, 0x5ae0c8, 0xb0b8ff, 0xff5a5a, 0x9ad94a, 0xffb0d0, 0x6ab0ff, 0xe0a060, 0xa0e0ff];
  const mcolMats = {};
  const mcolMat = (n) => { const c = MCOL[(n - 1) % MCOL.length]; if (!mcolMats[c]) mcolMats[c] = new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.35, roughness: 0.35 }); return mcolMats[c]; };
  const rackMat = mat(0x3a4048, { roughness: 0.45, metalness: 0.35 });
  const rackDown = mat(0x23262b, { roughness: 0.7, metalness: 0.1 });
  // a machine: a server rack along the back of the island
  function buildMachine(sm, animate) {
    const i = sm.n - 1;
    const x = rackSlots[i % Math.max(1, rackSlots.length)] ?? (-26 + i * 3.4), z = -18.3;
    const g = new THREE.Group(); g.position.set(x, 0, z);
    const base = new THREE.Mesh(new RoundedBoxGeometry(2.7, 0.3, 1.7, 2, 0.08), trimMat); base.position.y = 0.15; g.add(base);
    const body = new THREE.Mesh(new RoundedBoxGeometry(2.4, 2.6, 1.4, 3, 0.14), rackMat); body.position.y = 1.6; g.add(body);
    const stripe = new THREE.Mesh(new RoundedBoxGeometry(2.46, 0.24, 1.46, 2, 0.08), mcolMat(sm.n)); stripe.position.y = 2.95; g.add(stripe);
    const leds = [];
    for (let r = 0; r < MACHINE_ROOM; r++) {
      const slot = new THREE.Mesh(new RoundedBoxGeometry(2.0, 0.42, 0.08, 1, 0.04), mat(0x20252b, { roughness: 0.4 })); slot.position.set(0, 0.7 + r * 0.55, 0.71); g.add(slot);
      const l = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshStandardMaterial({ color: 0x555a60, emissive: 0x000000, emissiveIntensity: 2 })); l.position.set(0.75, 0.7 + r * 0.55, 0.78); g.add(l); leds.push(l);
    }
    const label = labelSprite(sm.name, '#eaf2ff'); label.position.set(0, 3.7, 0); label.scale.set(0.55 * label.userData.aspect, 0.55, 1); g.add(label);
    shadowAll(g); label.castShadow = false;
    world.add(g);
    if (animate) { g.scale.setScalar(0.01); g.userData.grow = 0; puff(x, z, 0xe0e6ee, 18); }
    const m = { group: g, body, leds, down: false, x, z };
    machines.set(sm.id, m);
    return m;
  }
  // a spot: a stone pad wherever a tower stands (or where you marked one for the robot)
  const padGeo = new THREE.CylinderGeometry(1.0, 1.1, 0.3, 28);
  function buildPad(sp) {
    const g = new THREE.Group(); g.position.set(sp.x, 0, sp.z);
    const p = new THREE.Mesh(padGeo, stoneMat); p.position.y = 0.15; g.add(p);
    const band = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.08, 8, 36), trimMat); band.rotation.x = Math.PI / 2; band.position.y = 0.3; g.add(band);
    const ringMat = new THREE.MeshStandardMaterial({ color: 0xbffcf0, emissive: 0x2ee6c8, emissiveIntensity: 1.2, transparent: true, opacity: 0.9 });
    const ring = new THREE.Mesh(ringGeo, ringMat); ring.rotation.x = Math.PI / 2; ring.position.y = 0.34; g.add(ring);
    const hit = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 3.6, 16), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.y = 1.8; hit.userData = { kind: 'spot', id: sp.id }; g.add(hit); pickables.push(hit);
    shadowAll(g); world.add(g);
    g.scale.setScalar(0.01); g.userData.grow = 0;
    // clear trees and rocks off the new pad
    if (propsGroup) for (const o of propsGroup.children) if (Math.hypot(o.position.x - sp.x, o.position.z - sp.z) < 1.9) o.visible = false;
    const pad = { group: g, ring, band, hit };
    pads.set(sp.id, pad);
    return pad;
  }

  // ---------- tower models ----------
  const towerBodyGeo = new THREE.CylinderGeometry(0.72, 0.86, 2.0, 18);
  const towerTopGeo = new THREE.CylinderGeometry(0.92, 0.8, 0.36, 18);
  const merlonGeo = new RoundedBoxGeometry(0.34, 0.36, 0.34, 2, 0.06);
  const crystalGeo = new THREE.OctahedronGeometry(0.42, 0);
  const bandGeo = new THREE.TorusGeometry(0.8, 0.06, 6, 24);
  const towerMat = mat(0xe6dccb, { roughness: 0.7 });
  const towerMat2 = mat(0xcdbfa8, { roughness: 0.75 });
  const crystalOff = new THREE.MeshStandardMaterial({ color: 0x8b9aa0, roughness: 0.4 });
  const crystalMats = {};
  const crystalMat = (ver) => { const c = VERSION_COLOR[ver] || 0xff4d4d; if (!crystalMats[c]) crystalMats[c] = new THREE.MeshStandardMaterial({ color: new THREE.Color(c).lerp(new THREE.Color(0xffffff), 0.45), emissive: c, emissiveIntensity: 1.8, roughness: 0.15, metalness: 0.1 }); return crystalMats[c]; };
  const greyMat = mat(0x8a8f96, { roughness: 0.8 });
  function makeCopy() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(towerBodyGeo, towerMat); body.position.y = 1.0; g.add(body);
    const band = new THREE.Mesh(bandGeo, towerMat2); band.rotation.x = Math.PI / 2; band.position.y = 0.55; g.add(band);
    const door = new THREE.Mesh(new RoundedBoxGeometry(0.4, 0.62, 0.2, 2, 0.06), woodDark); door.position.set(0, 0.36, 0.8); g.add(door);
    const top = new THREE.Mesh(towerTopGeo, towerMat2); top.position.y = 2.18; g.add(top);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; const m = new THREE.Mesh(merlonGeo, towerMat); m.position.set(Math.cos(a) * 0.74, 2.5, Math.sin(a) * 0.74); m.rotation.y = -a; g.add(m); }
    const crystal = new THREE.Mesh(crystalGeo, crystalMat(1)); crystal.position.y = 3.1; crystal.scale.set(1, 1.5, 1); g.add(crystal);
    shadowAll(g);
    g.userData = { crystal, body, top: 3.1 };
    return g;
  }
  function makeVault() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new RoundedBoxGeometry(1.7, 1.8, 1.7, 3, 0.2), mat(0xd9cdb6, { roughness: 0.6 })); body.position.y = 0.9; g.add(body);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.85, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xffc94a, { metalness: 0.75, roughness: 0.25 })); dome.position.y = 1.8; g.add(dome);
    const door = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.12, 20), mat(0x7a7f88, { metalness: 0.7, roughness: 0.3 })); door.rotation.x = Math.PI / 2; door.position.set(0, 0.85, 0.86); g.add(door);
    const crystal = new THREE.Mesh(crystalGeo, crystalMat(4)); crystal.position.y = 2.95; crystal.scale.setScalar(0.8); g.add(crystal);
    const coins = new THREE.Group(); g.add(coins); coins.position.set(0.95, 0.1, 0.6);
    shadowAll(g);
    g.userData = { crystal, body, top: 2.95, coins };
    return g;
  }
  function makeCatapult(bell) {
    const g = new THREE.Group();
    if (bell) {
      for (const x of [-0.7, 0.7]) { const p = new THREE.Mesh(new RoundedBoxGeometry(0.22, 2.6, 0.22, 2, 0.05), woodMat); p.position.set(x, 1.3, 0); g.add(p); }
      const beam = new THREE.Mesh(new RoundedBoxGeometry(1.8, 0.24, 0.3, 2, 0.06), woodDark); beam.position.y = 2.65; g.add(beam);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(1.3, 0.8, 4), mat(0xcf4b3f)); roof.position.y = 3.2; roof.rotation.y = Math.PI / 4; g.add(roof);
      const bellG = new THREE.Group(); bellG.position.y = 2.5; g.add(bellG);
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.55, 0.8, 18, 1, true), mat(0xd9a441, { metalness: 0.8, roughness: 0.25, side: THREE.DoubleSide })); b.position.y = -0.45; bellG.add(b);
      const clock = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.06, 20), mat(0xfff6dc)); clock.rotation.x = Math.PI / 2; clock.position.set(0, 1.4, 0.13); g.add(clock);
      const hand = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.26, 0.02), mat(0x222222)); hand.position.set(0, 1.4, 0.18); g.add(hand);
      const base = new THREE.Mesh(new RoundedBoxGeometry(1.8, 0.3, 1.2, 2, 0.08), stoneMat); base.position.y = 0.15; g.add(base);
      shadowAll(g); g.userData = { arm: bellG, hand, top: 3.4, bell: true };
      return g;
    }
    const base = new THREE.Mesh(new RoundedBoxGeometry(1.6, 0.4, 1.1, 2, 0.08), woodMat); base.position.y = 0.45; g.add(base);
    for (const [x, z] of [[-0.6, 0.6], [0.6, 0.6], [-0.6, -0.6], [0.6, -0.6]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.14, 14), woodDark); w.rotation.x = Math.PI / 2; w.position.set(x, 0.3, z); g.add(w); }
    const frame = new THREE.Mesh(new RoundedBoxGeometry(0.2, 1.0, 1.0, 2, 0.05), woodMat); frame.position.set(-0.2, 1.1, 0); g.add(frame);
    const armG = new THREE.Group(); armG.position.set(-0.2, 1.3, 0); g.add(armG);
    const arm = new THREE.Mesh(new RoundedBoxGeometry(1.9, 0.14, 0.14, 2, 0.04), woodDark); arm.position.x = 0.6; armG.add(arm);
    const cup = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), woodDark); cup.rotation.x = Math.PI; cup.position.set(1.5, 0.1, 0); armG.add(cup);
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2, 0), stoneMat); rock.position.set(1.5, 0.22, 0); armG.add(rock);
    armG.rotation.z = -0.35;
    shadowAll(g); g.userData = { arm: armG, top: 2.4 };
    return g;
  }
  function makeBeacon() {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 2.6, 10), mat(0x5a6470, { metalness: 0.6, roughness: 0.3 })); pole.position.y = 1.3; g.add(pole);
    const orbM = glowMat(0x9a7dff, 2.4);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.42, 20, 14), orbM); orb.position.y = 2.9; g.add(orb);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.05, 8, 30), glowMat(0xc9b8ff, 1.5)); ring.position.y = 2.9; ring.rotation.x = Math.PI / 2; g.add(ring);
    const zone = new THREE.Mesh(new THREE.CircleGeometry(T.beaconRange, 48), new THREE.MeshBasicMaterial({ color: 0x9a7dff, transparent: true, opacity: 0.12, depthWrite: false }));
    zone.rotation.x = -Math.PI / 2; zone.position.y = -0.6; g.add(zone);
    shadowAll(g); zone.castShadow = false; zone.receiveShadow = false;
    g.userData = { orb, ring, zone, top: 3.4 };
    return g;
  }
  function makeRubble() {
    const g = new THREE.Group();
    for (let i = 0; i < 7; i++) { const r = new THREE.Mesh(new THREE.DodecahedronGeometry(rr(0.18, 0.38), 0), towerMat); r.position.set(rr(-0.7, 0.7), 0.15, rr(-0.7, 0.7)); r.rotation.set(R() * 6, R() * 6, R() * 6); g.add(r); }
    const c = new THREE.Mesh(crystalGeo, crystalOff); c.position.set(0.2, 0.2, 0.1); c.rotation.z = 1.1; c.scale.setScalar(0.8); g.add(c);
    shadowAll(g); return g;
  }
  function makeScaffold() {
    const g = new THREE.Group(); const wm = mat(0xc7975c);
    for (const [x, z] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.6, 0.1), wm); p.position.set(x, 1.3, z); g.add(p); }
    for (const y of [0.9, 1.8]) { for (const [a, b, r] of [[0, 0.8, 0], [0, -0.8, 0], [0.8, 0, 1], [-0.8, 0, 1]]) { const bar = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.08, 0.08), wm); bar.position.set(a, y, b); bar.rotation.y = r ? Math.PI / 2 : 0; g.add(bar); } }
    shadowAll(g); return g;
  }

  // ---------- visitors ----------
  const bodyGeo = new THREE.SphereGeometry(0.5, 24, 18);
  const eyeGeo = new THREE.SphereGeometry(0.13, 12, 10);
  const pupilGeo = new THREE.SphereGeometry(0.07, 10, 8);
  const footGeo = new THREE.SphereGeometry(0.15, 10, 8);
  const eyeMat = mat(0xffffff, { roughness: 0.3 }), pupilMat = mat(0x1b1b2a, { roughness: 0.2 });
  const KIND_LOOK = {
    walker: { color: 0x5aa9ff, belly: 0xd8ecff, scale: 0.95 },
    runner: { color: 0xffa13d, belly: 0xffe6c4, scale: 0.78 },
    chunky: { color: 0xb26bff, belly: 0xeedcff, scale: 1.3 },
    boss:   { color: 0xff5470, belly: 0xffd6de, scale: 2.2 },
    raider: { color: 0x5f9a3a, belly: 0xdff0c8, scale: 0.95 },
    brute:  { color: 0x9a5f3a, belly: 0xf0d8c0, scale: 1.7 },
  };
  const kindMats = {};
  for (const [k, l] of Object.entries(KIND_LOOK)) kindMats[k] = { body: mat(l.color, { roughness: 0.38 }), belly: mat(l.belly, { roughness: 0.45 }) };
  const envelopeMat = mat(0xffffff, { roughness: 0.5 });
  const slowRingMat = new THREE.MeshBasicMaterial({ color: 0xb59bff, transparent: true, opacity: 0.6, depthWrite: false });
  const gooRingMat = new THREE.MeshBasicMaterial({ color: 0x6dff4a, transparent: true, opacity: 0.75, depthWrite: false });
  const iceMat = new THREE.MeshStandardMaterial({ color: 0xbfe9ff, transparent: true, opacity: 0.45, roughness: 0.1 });
  function makeVisitor(type) {
    const L = KIND_LOOK[type], M = kindMats[type];
    const g = new THREE.Group(); const inner = new THREE.Group(); g.add(inner);
    const b = new THREE.Mesh(bodyGeo, M.body); b.position.y = 0.55; b.scale.set(1, 0.92, 1); inner.add(b);
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.36, 18, 12), M.belly); belly.position.set(0, 0.48, 0.24); belly.scale.set(1, 0.9, 0.6); inner.add(belly);
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(eyeGeo, eyeMat); e.position.set(s * 0.17, 0.72, 0.4); inner.add(e);
      const p = new THREE.Mesh(pupilGeo, pupilMat); p.position.set(s * 0.17, 0.72, 0.51); inner.add(p);
    }
    const feet = [-1, 1].map((s) => { const f = new THREE.Mesh(footGeo, M.body); f.position.set(s * 0.22, 0.1, 0.05); f.scale.set(1, 0.7, 1.3); inner.add(f); return f; });
    if (type === 'chunky') { const box = new THREE.Mesh(new RoundedBoxGeometry(0.6, 0.45, 0.45, 2, 0.06), mat(0xc08a52)); box.position.set(0, 1.2, 0); inner.add(box); }
    else if (type === 'raider') { const bomb = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 10), mat(0x22252a, { roughness: 0.4 })); bomb.position.y = 1.25; inner.add(bomb); const fuse = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), glowMat(0xffa030, 3)); fuse.position.y = 1.55; inner.add(fuse); inner.userData.bomb = [bomb, fuse]; }
    else if (type === 'brute') { for (const sx of [-1, 1]) { const horn = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.45, 8), mat(0xf4ead8)); horn.position.set(sx * 0.3, 1.05, 0); horn.rotation.z = -sx * 0.5; inner.add(horn); } const helm = new THREE.Mesh(new THREE.SphereGeometry(0.4, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x8a8f96, { metalness: 0.6, roughness: 0.35 })); helm.position.y = 0.82; inner.add(helm); }
    else if (type === 'boss') { const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.2, 5, 1, true), mat(0xffc94a, { metalness: 0.7, roughness: 0.25, side: THREE.DoubleSide })); crown.position.y = 1.05; inner.add(crown); }
    else { const env = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.3, 0.06, 2, 0.03), envelopeMat); env.position.set(0, 1.25, 0); inner.add(env); }
    const slowRing = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.05, 6, 24), slowRingMat); slowRing.rotation.x = Math.PI / 2; slowRing.position.y = 0.08; slowRing.visible = false; g.add(slowRing);
    const ice = new THREE.Mesh(new THREE.SphereGeometry(0.75, 14, 10), iceMat); ice.position.y = 0.6; ice.visible = false; g.add(ice);
    g.scale.setScalar(L.scale * 1.6); // big enough to read at a glance
    shadowAll(g); slowRing.castShadow = false; ice.castShadow = false;
    const hb = new THREE.Group();
    const bg = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.12), new THREE.MeshBasicMaterial({ color: 0x1b1b2a, transparent: true, opacity: 0.6, depthWrite: false }));
    const fg = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.08), new THREE.MeshBasicMaterial({ color: 0x5dff8a, depthWrite: false }));
    fg.position.z = 0.001; hb.add(bg, fg); hb.position.y = 1.65; hb.visible = false; g.add(hb);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.8, 10), glowMat(0xff7a20, 2.5, { transparent: true, opacity: 0.85 })); flame.position.y = 1.5; flame.visible = false; g.add(flame);
    g.userData = { inner, feet, hb, fg, slowRing, ice, flame };
    return g;
  }

  // ---------- robot (the controller) ----------
  const robot = new THREE.Group();
  {
    const shell = new THREE.Mesh(new THREE.CapsuleGeometry(0.55, 0.5, 8, 18), mat(0xf5f7fa, { roughness: 0.25, metalness: 0.1 })); shell.rotation.z = Math.PI / 2; robot.add(shell);
    const visor = new THREE.Mesh(new RoundedBoxGeometry(0.9, 0.42, 0.2, 2, 0.1), new THREE.MeshStandardMaterial({ color: 0x14202a, roughness: 0.2 })); visor.position.set(0, 0.08, 0.5); robot.add(visor);
    for (const s of [-1, 1]) { const eye = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), new THREE.MeshStandardMaterial({ color: 0xbffcf0, emissive: 0x2ee6c8, emissiveIntensity: 3 })); eye.position.set(s * 0.18, 0.1, 0.61); robot.add(eye); }
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.4, 6), trimMat); mast.position.y = 0.7; robot.add(mast);
    const prop = new THREE.Mesh(new RoundedBoxGeometry(1.8, 0.05, 0.22, 2, 0.02), mat(0x3c4650)); prop.position.y = 0.92; robot.add(prop); robot.userData.prop = prop;
    const beam = new THREE.Mesh(new THREE.ConeGeometry(1.0, 3.0, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0x2ee6c8, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }));
    beam.position.y = -1.7; robot.add(beam); robot.userData.beam = beam; beam.visible = false;
    shadowAll(robot); beam.castShadow = false;
    robot.traverse((o) => { if (o.material) o.material.userData = { shared: true }; if (o.geometry) o.geometry.userData.shared = true; });
  }
  const robotQ = []; let robotTask = null;

  // ---------- effects ----------
  const fx = [];
  const sparkGeo = new THREE.SphereGeometry(0.1, 6, 5);
  const beamGeo = new THREE.CylinderGeometry(0.06, 0.06, 1, 6, 1, true); beamGeo.translate(0, 0.5, 0); beamGeo.rotateX(Math.PI / 2);
  const coinGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.06, 16); coinGeo.rotateX(Math.PI / 2);
  const coinMat = mat(0xffc94a, { metalness: 0.8, roughness: 0.25, emissive: 0x7a5200, emissiveIntensity: 0.3 });
  [sparkGeo, beamGeo, coinGeo, leafGeo].forEach((gg) => { gg.userData.shared = true; }); coinMat.userData = { shared: true };
  function burst(x, y, z, color, n = 10, speed = 3) {
    if (!motion) n = Math.min(n, 3);
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color, transparent: true }));
      m.position.set(x, y, z); world.add(m);
      fx.push({ m, life: 0.6 + R() * 0.3, t: 0, vel: new THREE.Vector3(rr(-1, 1), rr(0.6, 1.6), rr(-1, 1)).multiplyScalar(speed), grav: 6 });
    }
  }
  function puff(x, z, color = 0xd8d2c4, n = 12, y = 1) {
    if (!motion) n = Math.min(n, 4);
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(rr(0.25, 0.45), 8, 6), new THREE.MeshStandardMaterial({ color, transparent: true, roughness: 1 }));
      m.position.set(x + rr(-0.6, 0.6), y + rr(-0.4, 0.4), z + rr(-0.6, 0.6)); world.add(m);
      fx.push({ m, life: 1.0, t: 0, vel: new THREE.Vector3(rr(-0.8, 0.8), rr(0.4, 1.2), rr(-0.8, 0.8)), grav: 0, grow: 1.2 });
    }
  }
  function coin(x, z) {
    const m = new THREE.Mesh(coinGeo, coinMat); m.position.set(x, 1.4, z); world.add(m);
    fx.push({ m, life: 0.9, t: 0, vel: new THREE.Vector3(0, 3.2, 0), grav: 3, spin: 10, keepMat: true });
  }
  function shot(from, to, color) {
    const m = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false }));
    const a = new THREE.Vector3(from.x, from.y, from.z), b = new THREE.Vector3(to.x, 0.9, to.z);
    m.position.copy(a); m.lookAt(b); m.scale.set(1, 1, a.distanceTo(b)); world.add(m);
    fx.push({ m, life: 0.16, t: 0, fade: true });
    burst(b.x, b.y, b.z, color, 3, 1.5);
  }
  function blast(fromX, fromZ, x, z, r) {
    // a rock flies over, then a ring of dust
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), stoneMat); world.add(rock);
    fx.push({ m: rock, life: 0.42, t: 0, arc: { a: new THREE.Vector3(fromX, 2.2, fromZ), b: new THREE.Vector3(x, 0.4, z) }, keepMat: true,
      done: () => {
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.5, 40), new THREE.MeshBasicMaterial({ color: 0xffe2a8, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
        ring.rotation.x = -Math.PI / 2; ring.position.set(x, 0.3, z); world.add(ring);
        fx.push({ m: ring, life: 0.45, t: 0, ring: r });
        puff(x, z, 0xd9c8a0, 8, 0.6); burst(x, 0.6, z, 0xffd27a, 8, 3);
      } });
  }

  // ---------- weapon towers (gadgets) ----------
  const ironMat = mat(0x3a3f46, { metalness: 0.7, roughness: 0.3 });
  const copperMat = mat(0xd08a4a, { metalness: 0.8, roughness: 0.3 });
  const pipMat = glowMat(0xffd25a, 1.6);
  function makeGadget(kind) {
    const g = new THREE.Group(), aim = new THREE.Group(); g.add(aim);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.95, 0.5, 20), stoneMat); base.position.y = 0.25; g.add(base);
    let top = 2;
    const add = (o, x, y, z, parent = g) => { o.position.set(x, y, z); parent.add(o); return o; };
    if (kind === 'bolt') {
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.6, 1.5, 12), woodMat), 0, 1.2, 0);
      aim.position.y = 2.1; add(new THREE.Mesh(new RoundedBoxGeometry(0.3, 0.3, 1.3, 2, 0.05), woodDark), 0, 0, 0.1, aim); add(new THREE.Mesh(new RoundedBoxGeometry(1.4, 0.12, 0.16, 1, 0.04), woodDark), 0, 0, 0.4, aim); add(new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.4, 8), glowMat(0xffe066, 1.5)), 0, 0, 0.9, aim).rotation.x = Math.PI / 2; top = 2.4;
    } else if (kind === 'goo') {
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 1.3, 16), new THREE.MeshStandardMaterial({ color: 0x7dff5a, emissive: 0x2a9a1a, emissiveIntensity: 0.9, transparent: true, opacity: 0.85, roughness: 0.15 })), 0, 1.15, 0);
      add(new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.08, 8, 24), ironMat), 0, 1.8, 0).rotation.x = Math.PI / 2;
      aim.position.y = 1.95; add(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 0.9, 10), ironMat), 0, 0.1, 0.35, aim).rotation.x = Math.PI / 2.6; top = 2.2;
    } else if (kind === 'cannon') {
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.8, 0.7, 16), mat(0x8a7a66)), 0, 0.85, 0);
      aim.position.y = 1.4; add(new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12), ironMat), 0, 0, 0, aim); add(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 1.2, 14), ironMat), 0, 0.15, 0.55, aim).rotation.x = Math.PI / 2.3; top = 1.8;
    } else if (kind === 'fire') {
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.35, 1.2, 10), ironMat), 0, 1.0, 0);
      add(new THREE.Mesh(new THREE.ConeGeometry(0.7, 0.6, 14, 1, true), ironMat), 0, 1.85, 0).rotation.x = Math.PI;
      const fl = add(new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.0, 12), glowMat(0xff7a20, 3)), 0, 2.4, 0); g.userData.flame = fl; top = 2.8;
    } else if (kind === 'frost') {
      const ice = new THREE.MeshStandardMaterial({ color: 0xcff4ff, emissive: 0x5ad0ff, emissiveIntensity: 1.1, roughness: 0.1, transparent: true, opacity: 0.92 });
      add(new THREE.Mesh(new THREE.OctahedronGeometry(0.6, 0), ice), 0, 1.7, 0).scale.set(0.8, 2.0, 0.8);
      for (const a of [0, 2.1, 4.2]) { const c = add(new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0), ice), Math.cos(a) * 0.55, 0.9, Math.sin(a) * 0.55); c.scale.set(0.7, 1.6, 0.7); }
      top = 3;
    } else if (kind === 'mortar') {
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.85, 0.4, 16), mat(0x6a6058)), 0, 0.7, 0);
      aim.position.y = 1.0; add(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 1.0, 16, 1, true), ironMat), 0, 0.35, 0.1, aim).rotation.x = -0.35; top = 1.7;
    } else if (kind === 'lightning') {
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.25, 2.2, 10), ironMat), 0, 1.5, 0);
      for (let i = 0; i < 3; i++) add(new THREE.Mesh(new THREE.TorusGeometry(0.45 - i * 0.08, 0.07, 8, 24), copperMat), 0, 1.0 + i * 0.55, 0).rotation.x = Math.PI / 2;
      g.userData.zorb = add(new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), glowMat(0x7ae8ff, 2.6)), 0, 2.85, 0); top = 3.1;
    } else if (kind === 'laser') {
      add(new THREE.Mesh(new RoundedBoxGeometry(0.7, 1.8, 0.7, 2, 0.1), mat(0xdfe4ea, { metalness: 0.5, roughness: 0.25 })), 0, 1.4, 0);
      aim.position.y = 2.5; add(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.7, 14), ironMat), 0, 0, 0.2, aim).rotation.x = Math.PI / 2; add(new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), glowMat(0xff3040, 3)), 0, 0, 0.6, aim); top = 2.6;
    } else if (kind === 'sniper') {
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.5, 2.8, 12), mat(0x8a96a0, { metalness: 0.3 })), 0, 1.7, 0);
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.45, 0.3, 12), ironMat), 0, 3.1, 0);
      aim.position.y = 3.35; add(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.7, 8), ironMat), 0, 0, 0.6, aim).rotation.x = Math.PI / 2; add(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.5, 8), glowMat(0x9affc0, 1.4)), 0, 0.18, 0.2, aim).rotation.x = Math.PI / 2; top = 3.5;
    } else if (kind === 'bomber') {
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.08, 24), mat(0x2f343a)), 0, 0.54, 0);
      add(new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.05, 6, 24), glowMat(0xffd25a, 1.2)), 0, 0.6, 0).rotation.x = Math.PI / 2;
      const drone = new THREE.Group();
      add(new THREE.Mesh(new THREE.SphereGeometry(0.45, 16, 10), mat(0xff8a3d, { roughness: 0.3 })), 0, 0, 0, drone).scale.set(1.3, 0.6, 1);
      for (const [x, z] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) { add(new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.03, 16), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45 })), x, 0.18, z, drone); }
      add(new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), mat(0x22252a)), 0, -0.3, 0, drone);
      g.userData.drone = drone; top = 1;
    }
    const pips = new THREE.Group(); g.add(pips); g.userData.pips = pips;
    shadowAll(g);
    Object.assign(g.userData, { aim, top });
    return g;
  }
  function setPips(model, lv) {
    const p = model.userData.pips; if (!p || p.children.length === lv) return;
    while (p.children.length) { const c = p.children[0]; p.remove(c); c.geometry.dispose(); }
    for (let i = 0; i < lv; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), pipMat); m.position.set(-0.3 + i * 0.3, 0.55, 0.9); p.add(m); }
  }

  // ---------- big, bright projectiles ----------
  const projGeo = { orb: new THREE.SphereGeometry(0.3, 14, 10), small: new THREE.SphereGeometry(0.2, 10, 8), bolt: new RoundedBoxGeometry(0.16, 0.16, 0.9, 1, 0.05) };
  Object.values(projGeo).forEach((gg) => { gg.userData.shared = true; });
  const PROJ = {
    copy: { geo: 'orb', speed: 26, arc: 0 }, vault: { geo: 'orb', speed: 22, arc: 0, color: 0xffd25a },
    bolt: { geo: 'bolt', speed: 34, arc: 0, color: 0xffe066 }, goo: { geo: 'orb', speed: 16, arc: 1.5, color: 0x6dff4a, scale: 1.2 },
    ball: { geo: 'orb', speed: 18, arc: 1.8, color: 0x30343a, glow: false }, fire: { geo: 'orb', speed: 20, arc: 0.6, color: 0xff7a20, scale: 1.2 },
    shell: { geo: 'orb', speed: 12, arc: 7, color: 0x30343a, glow: false, scale: 1.3 }, bomb: { geo: 'small', speed: 9, arc: 0, color: 0x22252a, glow: false },
    raid: { geo: 'small', speed: 12, arc: 2.5, color: 0x22252a, glow: false, scale: 1.3 },
  };
  function projectile(style, from, targetFn, color, onHit) {
    const P = PROJ[style] || PROJ.copy;
    const c = color ?? P.color ?? 0xffffff;
    const m = new THREE.Mesh(projGeo[P.geo], P.glow === false ? mat(c, { roughness: 0.4 }) : new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(1.6) }));
    m.scale.setScalar(P.scale || 1);
    m.position.set(from.x, from.y, from.z); world.add(m);
    const start = m.position.clone(); const dist = start.distanceTo(targetFn());
    fx.push({ m, life: Math.max(0.12, dist / P.speed), t: 0, home: { start, targetFn, arc: P.arc }, trail: P.glow === false ? null : c, onHit });
  }
  function laserBeam(color = 0xff3040) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1, 8, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.8), transparent: true, opacity: 0.95, depthWrite: false }));
    m.geometry.translate(0, 0.5, 0); m.geometry.rotateX(Math.PI / 2); m.visible = false; world.add(m); return m;
  }
  function line(a, b, color, life = 0.2, w = 0.1) {
    const m = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.8), transparent: true, opacity: 0.95, depthWrite: false }));
    m.position.copy(a); m.lookAt(b); m.scale.set(w / 0.06, w / 0.06, a.distanceTo(b)); world.add(m);
    fx.push({ m, life, t: 0, fade: true });
  }
  function zigzag(a, b, color) {
    let prev = a.clone();
    for (let i = 1; i <= 5; i++) { const p = a.clone().lerp(b, i / 5); if (i < 5) p.add(new THREE.Vector3(rr(-0.4, 0.4), rr(-0.3, 0.3), rr(-0.4, 0.4))); line(prev, p, color, 0.22, 0.09); prev = p; }
    burst(b.x, b.y, b.z, color, 5, 2);
  }
  function ringPulse(x, z, r, color) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.6, 1, 48), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(x, 0.4, z); world.add(ring); fx.push({ m: ring, life: 0.5, t: 0, ring: r / 2 });
  }

  // hover / keyboard cursor
  const cursor = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.1, 8, 40), new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.95, depthWrite: false }));
  cursor.rotation.x = Math.PI / 2; cursor.visible = false;
  const rangeRing = new THREE.Mesh(new THREE.RingGeometry(0.985, 1, 80), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide }));
  rangeRing.rotation.x = -Math.PI / 2; rangeRing.visible = false;
  [cursor, rangeRing].forEach((o) => { o.geometry.userData.shared = true; o.material.userData = { shared: true }; });

  // ---------- weather ----------
  function buildWeather(kind) {
    weather = null;
    if (!kind || kind === 'clouds') {
      if (kind === 'clouds') {
        const cm = mat(0xffffff, { roughness: 1, transparent: true, opacity: 0.85 });
        const cl = [];
        for (let i = 0; i < 6; i++) { const c = new THREE.Group(); for (let k = 0; k < 4; k++) { const p = new THREE.Mesh(leafGeo, cm); p.position.set(k * 1.6 - 2.4, rr(-0.3, 0.4), rr(-0.6, 0.6)); p.scale.setScalar(rr(1.1, 1.8)); c.add(p); } c.position.set(rr(-40, 40), rr(9, 13), rr(-24, 6)); world.add(c); cl.push(c); }
        weather = { kind, clouds: cl };
      }
      return;
    }
    const n = kind === 'snow' ? 420 : kind === 'leaves' ? 160 : kind === 'embers' ? 260 : kind === 'dust' ? 200 : 120;
    const geo = new THREE.BufferGeometry(); const pos = new Float32Array(n * 3); const seed = new Float32Array(n);
    for (let i = 0; i < n; i++) { pos[i * 3] = rr(-32, 32); pos[i * 3 + 1] = rr(0, 18); pos[i * 3 + 2] = rr(-22, 22); seed[i] = R() * 10; }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const color = { snow: 0xeaf2fa, leaves: 0xe8803a, embers: 0xffa040, dust: 0xf0c890, fireflies: 0xfff27a }[kind];
    const size = { snow: 0.18, leaves: 0.4, embers: 0.18, dust: 0.16, fireflies: 0.26 }[kind];
    const m = new THREE.PointsMaterial({ color, size, transparent: true, opacity: kind === 'dust' ? 0.5 : kind === 'snow' ? 0.75 : 0.9, depthWrite: false, blending: kind === 'embers' || kind === 'fireflies' ? THREE.AdditiveBlending : THREE.NormalBlending });
    const pts = new THREE.Points(geo, m); world.add(pts);
    weather = { kind, pts, pos, seed, n };
  }
  function stepWeather(dt, time) {
    if (!weather || !motion) return;
    if (weather.clouds) { weather.clouds.forEach((c, i) => { c.position.x += dt * (0.6 + i * 0.1); if (c.position.x > 44) c.position.x = -44; }); return; }
    const { pos, seed, n, kind } = weather;
    for (let i = 0; i < n; i++) {
      const k = i * 3;
      if (kind === 'snow') { pos[k + 1] -= dt * (1.2 + (seed[i] % 1)); pos[k] += Math.sin(time + seed[i]) * dt * 0.4; }
      else if (kind === 'leaves') { pos[k + 1] -= dt * 1.1; pos[k] += Math.sin(time * 1.5 + seed[i]) * dt * 1.4 + dt * 0.6; }
      else if (kind === 'embers') { pos[k + 1] += dt * (1 + (seed[i] % 1)); pos[k] += Math.sin(time * 2 + seed[i]) * dt * 0.5; }
      else if (kind === 'dust') { pos[k] += dt * 4; pos[k + 1] = 0.5 + (seed[i] % 3) + Math.sin(time + seed[i]) * 0.3; }
      else { pos[k] += Math.sin(time * 0.7 + seed[i]) * dt * 0.8; pos[k + 1] = 0.8 + (seed[i] % 3) + Math.sin(time * 1.3 + seed[i] * 2) * 0.6; pos[k + 2] += Math.cos(time * 0.6 + seed[i]) * dt * 0.8; }
      if (pos[k + 1] < 0) pos[k + 1] = 18; if (pos[k + 1] > 18) pos[k + 1] = 0;
      if (pos[k] > 32) pos[k] = -32;
    }
    weather.pts.geometry.attributes.position.needsUpdate = true;
    if (kind === 'fireflies') weather.pts.material.opacity = 0.6 + Math.sin(time * 3) * 0.3;
  }

  // ---------- post effects ----------
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.28, 0.4, 0.97); composer.addPass(bloom);
  const tiltH = new ShaderPass(TiltShader); const tiltV = new ShaderPass(TiltShader);
  composer.addPass(tiltH); composer.addPass(tiltV);
  composer.addPass(new OutputPass());

  let W = 1, H = 1;
  let rotated = false;
  function resize() {
    const r = canvas.parentElement.getBoundingClientRect();
    W = Math.max(1, r.width); H = Math.max(1, r.height);
    renderer.setSize(W, H, false); composer.setSize(W, H);
    const aspect = W / H;
    camera.aspect = aspect;
    const dist = 68 / zoom;
    // portrait screens: turn the camera so the island's long side runs down the screen
    rotated = aspect < 0.9;
    if (rotated) {
      camera.fov = Math.min(66, 2 * Math.atan(0.3 / aspect) * 180 / Math.PI);
      camera.position.set(dist * 0.6, dist * 0.8, 0).add(camTarget);
    } else {
      camera.fov = aspect > 1.55 ? 30 : Math.min(58, 30 * (1.55 / aspect) ** 0.9);
      camera.position.set(0, dist * 0.8, dist * 0.6).add(camTarget);
    }
    camera.lookAt(camTarget);
    camera.updateProjectionMatrix();
    const px = renderer.getPixelRatio();
    tiltH.uniforms.delta.value.set(1 / (W * px), 0); tiltV.uniforms.delta.value.set(0, 1 / (H * px));
  }

  // ---------- light and theme ----------
  let night = false, motion = true, tiltOn = true;
  function applyLight() {
    const n = night || theme.dark;
    hemi.intensity = n ? 0.34 : 0.95; hemi.color.set(n ? 0x6b7fbf : 0xdff1ff); hemi.groundColor.set(n ? 0x1d2a1a : 0x5a7d3a);
    sun.intensity = (n ? 0.6 : (theme === THEMES.volcano ? 1.6 : 2.0)) * (n ? 1 : (theme.sunMul || 1)); sun.color.set(n ? 0x9fb4ff : theme === THEMES.volcano ? 0xffb080 : 0xfff0d8);
    fill.intensity = n ? 0.25 : 0.5;
    scene.environmentIntensity = n ? 0.18 : 0.45;
    scene.fog.color.set(n ? (theme.dark ? 0x120c22 : 0x152036) : theme.fog);
    scene.fog.near = (theme.fogNear || 75) + 30; scene.fog.far = (theme.fogNear || 75) + 130;
    if (winMat) winMat.emissiveIntensity = n ? 2.2 : 0.25;
    torches.forEach((t) => { t.light.userData.base = n ? 14 : 5; });
    bloom.strength = n ? 0.75 : theme === THEMES.volcano ? 0.65 : (theme.bloom ?? 0.45);
    renderer.toneMappingExposure = n ? 0.95 : (theme.exposure || 0.95);
  }
  function setNight(n) { night = n; applyLight(); }

  // ---------- sync from game state ----------
  const vec = new THREE.Vector3();
  const easeBack = (k) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); };
  const STATUS = {
    warming: ['warming up…', '#ffe9a8'], pullfail: ["can't get that model", '#ff9b9b'], oom: ['out of memory', '#ff9b9b'],
    lost: ['machine down', '#ffb38a'], broken: ['broken', '#ff9b9b'], done: ['job complete ✓', '#bfffd0'],
  };

  function sync(G, dt, time, events) {
    const S = G.S;
    // machines (server racks): lights show how much room is used
    const ids = S.machines.map((m) => m.id);
    for (const sm of S.machines) if (!machines.has(sm.id)) buildMachine(sm, time > 1 && machines.size > 0);
    for (const [id, m] of machines) if (!ids.includes(id)) { world.remove(m.group); free(m.group); machines.delete(id); }
    for (const sm of S.machines) {
      const m = machines.get(sm.id); if (!m) continue;
      if (m.group.userData.grow != null) { m.group.userData.grow += dt * 2.2; const k = Math.min(1, m.group.userData.grow); m.group.scale.setScalar(easeBack(k)); if (k >= 1) delete m.group.userData.grow; }
      if (m.down !== sm.down) { m.down = sm.down; m.body.material = sm.down ? rackDown : rackMat; if (sm.down) puff(m.x, m.z, 0x555a60, 16); setLabel(m.group, 'downTag', sm.down ? '⚡ machine down' : '', '#ffb38a', 4.4, 0.8); }
      const used = S.towers.filter((t) => t.machine === sm.id && t.kind !== 'beacon' && t.state !== 'gone').length;
      m.leds.forEach((l, i) => {
        const on = i < used;
        l.material.color.set(sm.down ? 0xff5a5a : on ? 0x7dffb0 : 0x555a60); l.material.emissive.set(sm.down ? 0xff2a2a : on ? 0x39ff8a : 0x000000);
        l.material.emissiveIntensity = sm.down ? (Math.sin(time * 8) > 0 ? 2.5 : 0.2) : on ? (motion ? 1.4 + Math.sin(time * 6 + i * 1.7) * 0.6 : 1.6) : 0;
      });
    }
    // spots (stone pads)
    const spotIds = new Set(S.spots.map((p) => p.id));
    for (const sp of S.spots) if (!pads.has(sp.id)) buildPad(sp);
    for (const [id, pd] of pads) if (!spotIds.has(id)) { world.remove(pd.group); free(pd.group); const i = pickables.indexOf(pd.hit); if (i >= 0) pickables.splice(i, 1); pads.delete(id); }
    for (const sp of S.spots) {
      const pd = pads.get(sp.id);
      if (pd.group.userData.grow != null) { pd.group.userData.grow += dt * 4; const k = Math.min(1, pd.group.userData.grow); pd.group.scale.setScalar(easeBack(k)); if (k >= 1) delete pd.group.userData.grow; }
      const t = G.towerOn(sp.id);
      pd.ring.visible = (!t && sp.by === 'player') || (t && t.state === 'broken' && G.canHand());
      pd.ring.material.emissiveIntensity = 0.8 + (motion ? Math.sin(time * 4) * 0.5 : 0);
      const mid = t && t.machine ? S.machines.find((m) => m.id === t.machine) : null;
      pd.band.material = mid ? mcolMat(mid.n) : trimMat;
    }
    // towers
    const seen = new Set();
    for (const t of S.towers) {
      seen.add(t.id);
      let v = towers.get(t.id);
      if (!v) {
        const model = GADGETS[t.kind] ? makeGadget(t.kind) : t.kind === 'vault' ? makeVault() : t.kind === 'job' ? makeCatapult(false) : t.kind === 'bell' ? makeCatapult(true) : t.kind === 'beacon' ? makeBeacon() : makeCopy();
        v = { group: new THREE.Group(), model, rubble: null, scaffold: t.kind === 'beacon' ? null : makeScaffold(), state: null, ver: null };
        v.group.position.set(t.x, 0.3, t.z);
        v.group.add(model); if (v.scaffold) v.group.add(v.scaffold);
        world.add(v.group); towers.set(t.id, v);
        if (t.by === 'robot' && t.state === 'building' && (t.kind === 'copy')) robotQ.push({ x: t.x, z: t.z, id: t.id });
        if (t.kind === 'vault' && t.state === 'building') robotQ.push({ x: t.x, z: t.z, id: t.id });
        if (model.userData.drone) world.add(model.userData.drone);
        if (t.kind === 'laser') v.beam = laserBeam();
        if (t.name) setLabel(v.group, 'name', t.name, '#ffe9a8', (model.userData.top || 3) + 1.1, 0.55);
      }
      const ud = v.model.userData;
      // say what a stuck tower is waiting for, so a half-built tower never looks like a bug
      if (t.kind === 'copy' || t.kind === 'vault') {
        const st = t.state === 'pullfail' ? `⛔ Model ${t.ver} doesn't exist` : t.state === 'warming' ? '⏳ Warming up' : t.state === 'lost' ? '⚡ Machine down' : t.state === 'oom' ? `💥 Out of memory · restart in ${Math.max(1, Math.ceil(t.wait - t.t))} s` : t.state === 'building' && t.restarts ? '🔁 Restarting' : '';
        setLabel(v.group, 'st', st, t.state === 'warming' ? '#ffe9a8' : '#ffb4b4', (ud.top || 3) + (t.name ? 2.0 : 1.3), 0.5);
      }
      if (GADGETS[t.kind]) {
        setPips(v.model, t.lv || 1);
        if (ud.drone) { const a = S.phase === 'wave' ? null : 0; ud.drone.position.set(t.fx ?? t.x, 3.6 + (motion ? Math.sin(time * 3 + t.id) * 0.2 : 0), t.fz ?? t.z); if (a === 0 && t.fx == null) ud.drone.position.set(t.x, 1.4, t.z); if (motion) ud.drone.rotation.y += dt * 2; }
        if (ud.flame && motion) ud.flame.scale.set(1, 0.85 + Math.sin(time * 18 + t.id) * 0.2, 1);
        if (ud.zorb && motion) ud.zorb.material.emissiveIntensity = 2 + Math.sin(time * 9 + t.id) * 1;
        if (v.beam) {
          const tv = t.tgt != null ? visitors.get(t.tgt) : null;
          v.beam.visible = !!tv && S.phase === 'wave';
          if (tv) { const a = new THREE.Vector3(t.x, 2.8, t.z), b = tv.position.clone(); b.y += 0.9; v.beam.position.copy(a); v.beam.lookAt(b); const w = 1 + (t.heat || 0) * 0.6; v.beam.scale.set(w, w, a.distanceTo(b)); if (ud.aim) ud.aim.lookAt(b.x, ud.aim.getWorldPosition(vec).y, b.z); }
        }
      }
      if (v.state !== t.state) {
        if (t.state === 'broken') {
          v.model.visible = false; if (v.scaffold) v.scaffold.visible = false; v.rubble = makeRubble(); v.group.add(v.rubble);
          puff(t.x, t.z, 0xcfc6b5, 14); burst(t.x, 2, t.z, 0xff6b6b, 10, 3);
        }
        if (t.state === 'up' && (v.state === 'building' || v.state === 'warming')) burst(t.x, (ud.top || 3), t.z, 0x9ffff0, 14, 3);
        if (t.state === 'oom') { puff(t.x, t.z, 0x6a6a6a, 10, 3); burst(t.x, 3, t.z, 0xff5050, 10, 3); }
        if (t.state === 'pullfail') burst(t.x, 2, t.z, 0xff5050, 6, 2);
        v.state = t.state;
        const st = STATUS[t.state];
        const label = t.state === 'pullfail' ? `can't get model ${t.ver}` : st ? st[0] : '';
        setLabel(v.group, 'status', label, st ? st[1] : '#fff', (ud.top || 3) + 0.4, 0.62);
      }
      if (t.state === 'oom' && v.group.userData.status) {
        const left = Math.max(0, Math.ceil(t.wait - t.t));
        const txt = t.t > 0.8 ? `rebooting · ${left}s` : 'out of memory';
        if (v.group.userData.statusText !== txt) { v.group.userData.statusText = null; setLabel(v.group, 'status', txt, '#ff9b9b', (ud.top || 3) + 0.4, 0.62); }
      }
      if (t.kind === 'copy' && ud.crystal && v.ver !== t.ver) { v.ver = t.ver; ud.crystal.material = crystalMat(t.ver); }
      const building = t.state === 'building' || t.state === 'pullfail';
      if (building) {
        const k = t.state === 'pullfail' ? 0.35 : Math.min(1, t.t / T.build);
        v.model.visible = true; if (v.scaffold) v.scaffold.visible = true;
        v.model.scale.set(1, Math.max(0.05, k), 1);
        if (ud.crystal) ud.crystal.material = crystalOff;
      } else if (t.state !== 'broken') {
        if (v.scaffold) v.scaffold.visible = false;
        v.model.visible = true;
        const shrink = t.state === 'done' ? Math.max(0.01, 1 - t.t) : 1;
        v.model.scale.set(shrink, shrink, shrink);
        const lit = t.state === 'up';
        if (ud.crystal) {
          ud.crystal.material = lit ? (t.kind === 'vault' ? crystalMat(4) : crystalMat(t.ver)) : t.state === 'warming' ? (Math.sin(time * 8) > 0 ? crystalMat(t.ver) : crystalOff) : crystalOff;
          ud.crystal.position.y = ud.top + (motion && lit ? Math.sin(time * 2 + t.id) * 0.12 : 0);
          if (motion && lit) ud.crystal.rotation.y += dt * 1.6;
        }
        if (ud.orb) { ud.orb.scale.setScalar(1 + (motion ? Math.sin(time * 3) * 0.08 : 0)); if (motion) ud.ring.rotation.z += dt; }
        if (ud.hand) ud.hand.rotation.z = -((t.cronT ?? 0) / T.cronEvery) * Math.PI * 2;
        if (ud.arm && !ud.bell) ud.arm.rotation.z += ((-0.35) - ud.arm.rotation.z) * Math.min(1, dt * 4);
        if (ud.arm && ud.bell) ud.arm.rotation.z *= 0.92;
        if (ud.coins) {
          const n = Math.min(8, Math.floor((S.vaultStore[t.ord] || 0) / 4));
          if (ud.coins.children.length !== n) { while (ud.coins.children.length > n) { const c = ud.coins.children[ud.coins.children.length - 1]; ud.coins.remove(c); c.geometry.dispose(); } while (ud.coins.children.length < n) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.07, 14), coinMat); c.position.y = ud.coins.children.length * 0.08; ud.coins.add(c); } }
        }
        // greyed out when the machine is down
        v.model.traverse((o) => { if (o.isMesh && o !== ud.crystal && o !== ud.zone) { if (t.state === 'lost') { if (!o.userData.orig) { o.userData.orig = o.material; o.material = greyMat; } } else if (o.userData.orig) { o.material = o.userData.orig; o.userData.orig = null; } } });
      }
    }
    for (const [id, v] of towers) if (!seen.has(id)) { if (v.model.userData.drone) { world.remove(v.model.userData.drone); free(v.model.userData.drone); } if (v.beam) { world.remove(v.beam); free(v.beam); } if (v.state === 'up' || v.state === 'building' || v.state === 'warming' || v.state === 'pullfail') puff(v.group.position.x, v.group.position.z, 0xe8e2d4, 6); world.remove(v.group); free(v.group); towers.delete(id); }

    // visitors
    const vs = new Set();
    const frozen = S.fx && S.fx.freeze > 0;
    for (const r of S.reqs) {
      vs.add(r.id);
      let v = visitors.get(r.id);
      if (!v) { v = makeVisitor(r.type); world.add(v); visitors.set(r.id, v); }
      const p = G.posOf(r);
      const lane = Math.sin(r.wob * 3.1) * 0.55;
      const nx = Math.cos(p.dir), nz = -Math.sin(p.dir);
      v.position.set(p.x + nx * lane, 0.12, p.z + nz * lane);
      let dr = p.dir - v.rotation.y; while (dr > Math.PI) dr -= Math.PI * 2; while (dr < -Math.PI) dr += Math.PI * 2;
      v.rotation.y += dr * Math.min(1, dt * 10);
      const u = v.userData;
      if (motion && !frozen) {
        const ph = time * (r.speed * 2.2) * (r.slowed ? 0.6 : 1) + r.wob;
        u.inner.position.y = Math.abs(Math.sin(ph)) * 0.16;
        u.inner.rotation.z = Math.sin(ph) * 0.08;
        u.feet[0].position.z = 0.05 + Math.sin(ph) * 0.14; u.feet[1].position.z = 0.05 - Math.sin(ph) * 0.14;
      }
      u.slowRing.visible = !!r.slowed; u.ice.visible = frozen;
      u.slowRing.material = r.gooed ? gooRingMat : slowRingMat;
      u.flame.visible = r.burnT > 0; if (u.flame.visible && motion) u.flame.scale.set(1, 0.8 + Math.sin(time * 20 + r.id) * 0.25, 1);
      if (!r.thrown && r.aim != null && u.inner.userData.bomb) { const k = 1.6 + Math.sin(time * 18) * 0.6; u.inner.userData.bomb[1].scale.setScalar(motion ? k * 1.5 : 2.2); }
      if (r.thrown && u.inner.userData.bomb) { u.inner.userData.bomb.forEach((o) => { o.visible = false; }); }
      u.hb.visible = r.hp < r.max;
      u.fg.scale.x = Math.max(0.001, r.hp / r.max); u.fg.position.x = -0.43 * (1 - r.hp / r.max);
      u.hb.quaternion.copy(camera.quaternion);
    }
    for (const [id, v] of visitors) if (!vs.has(id)) { world.remove(v); free(v); visitors.delete(id); }

    // robot and plan board
    robot.visible = S.plan.on; board.visible = S.plan.on;
    if (S.plan.on) {
      const live = G.copies().length;
      const lines = [`THE PLAN`, `Towers I want: ${S.plan.want}`, `Running: ${live}${S.pending ? ` · waiting ${S.pending}` : ''}`];
      if (G.has('version') || S.plan.ver > 1) lines.push(`Model ${S.plan.ver}${G.memOn() ? ` · Memory ${S.plan.mem}` : ''}`);
      const key = lines.join('|');
      if (board.userData.key !== key) { board.userData.key = key; boardTex.draw(lines.join('\n'), { size: 46, titleSize: 58, color: '#fff3d6' }); }
      if (!robotTask && robotQ.length) robotTask = robotQ.shift();
      if (robotTask) { const tv = S.towers.find((x) => x.id === robotTask.id); if (!tv || tv.state !== 'building') robotTask = null; }
      const home = board.userData.home.clone(); home.y += motion ? Math.sin(time * 2) * 0.2 : 0;
      const goal = robotTask ? vec.set(robotTask.x, 4.6, robotTask.z) : home;
      robot.position.lerp(goal, Math.min(1, dt * 4));
      robot.userData.beam.visible = !!robotTask && robot.position.distanceTo(goal) < 1.2;
      if (motion) robot.userData.prop.rotation.y += dt * 30;
      robot.rotation.y = Math.sin(time * 0.7) * 0.25;
    }

    // events -> effects
    for (const e of events) {
      if (e.type === 'shot') {
        const v = towers.get(e.from); const r = S.reqs.find((x) => x.id === e.to);
        const t = S.towers.find((x) => x.id === e.from);
        if (v && r && t) {
          const top = v.model.userData.top || 3, ud2 = v.model.userData;
          const tvis = visitors.get(r.id); const tgt = () => (tvis ? tvis.position.clone().setY(0.9) : new THREE.Vector3(e.x ?? t.x, 0.9, e.z ?? t.z));
          if (ud2.aim) { const tp = tgt(); ud2.aim.lookAt(tp.x, ud2.aim.getWorldPosition(vec).y, tp.z); }
          const style = e.proj || (t.kind === 'vault' ? 'vault' : 'copy');
          const color = style === 'copy' ? (VERSION_COLOR[t.ver] || 0x9ffff0) : undefined;
          const from = ud2.drone ? ud2.drone.position.clone() : new THREE.Vector3(t.x, top + 0.5, t.z);
          if (style === 'tracer') { line(from, tgt(), 0xb0ffd0, 0.3, 0.14); burst(tgt().x, 1, tgt().z, 0xffffff, 10, 4); }
          else {
            const hitAt = e.x != null ? new THREE.Vector3(e.x, 0.6, e.z) : null;
            projectile(style, from, hitAt && (style === 'shell' || style === 'ball' || style === 'bomb') ? () => hitAt : tgt, color, (p) => {
              if (e.r) { ringPulse(p.x, p.z, e.r, style === 'bomb' || style === 'shell' || style === 'ball' ? 0xffb050 : 0xffffff); puff(p.x, p.z, 0x6a6058, 6, 0.6); burst(p.x, 0.8, p.z, 0xffa030, 12, 4); }
              else burst(p.x, p.y, p.z, style === 'goo' ? 0x6dff4a : style === 'fire' ? 0xff7a20 : (color ?? 0xffffff), 7, 2.5);
            });
          }
        }
      }
      if (e.type === 'blast') { const t = S.towers.find((x) => x.id === e.from); const v = towers.get(e.from); if (t) blast(t.x, t.z, e.x, e.z, e.r); if (v && v.model.userData.arm) v.model.userData.arm.rotation.z = v.model.userData.bell ? 0.6 : 0.9; }
      if (e.type === 'zap') { const t = S.towers.find((x) => x.id === e.from); if (t) { let a = new THREE.Vector3(t.x, 3, t.z); for (const id of e.ids) { const vv = visitors.get(id); if (!vv) continue; const b = vv.position.clone().setY(0.9); zigzag(a, b, 0x8af0ff); a = b; } } }
      if (e.type === 'fuse') { const t = S.towers.find((x) => x.id === e.to); const rv = visitors.get(e.id); if (t) ringPulse(t.x, t.z, 3, 0xff3030); if (rv && t) line(rv.position.clone().setY(1.4), new THREE.Vector3(t.x, 1.5, t.z), 0xff4040, 2, 0.05); }
      if (e.type === 'pulse') { const t = S.towers.find((x) => x.id === e.from); if (t) { ringPulse(t.x, t.z, e.r, 0x9ae6ff); burst(t.x, 2.5, t.z, 0xcff4ff, 12, 4); } }
      if (e.type === 'bomb') { const rv = visitors.get(e.from); const t = S.towers.find((x) => x.id === e.to); if (rv && t) projectile('raid', rv.position.clone().setY(1.4), () => new THREE.Vector3(t.x, 1.5, t.z), undefined, (p) => { ringPulse(p.x, p.z, 1.6, 0xff6040); burst(p.x, 1.5, p.z, 0xff6040, 16, 5); }); }
      if (e.type === 'cron') { const v = towers.get(e.id); if (v) v.model.userData.arm.rotation.z = 0.7; }
      if (e.type === 'served') { const v = visitors.get(e.id); if (v) { burst(v.position.x, 0.9, v.position.z, 0xfff2a8, 12, 2.6); coin(v.position.x, v.position.z); } }
      if (e.type === 'dropped') { const v = visitors.get(e.id); if (v) puff(v.position.x, v.position.z, 0xff9b9b, 8); }
      if (e.type === 'leak') { const e2 = paths[e.path || 0]; const end = e2.points[e2.points.length - 1]; burst(end[0], 1.5, end[1], 0xff6b6b, 16, 3); }
      if (e.type === 'power' && e.id === 'boost') burst(0, 6, 0, 0x9ffff0, 30, 8);
    }

    // effects
    for (let i = fx.length - 1; i >= 0; i--) {
      const f = fx[i]; f.t += dt;
      if (f.home) {
        const k = Math.min(1, f.t / f.life), tp = f.home.targetFn();
        f.m.position.lerpVectors(f.home.start, tp, k); f.m.position.y += Math.sin(k * Math.PI) * f.home.arc;
        if (f.m.geometry === projGeo.bolt) f.m.lookAt(tp);
        if (f.trail && motion && R() < 0.7) { const sp = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color: f.trail, transparent: true })); sp.position.copy(f.m.position); sp.scale.setScalar(1.4); world.add(sp); fx.push({ m: sp, life: 0.25, t: 0 }); }
        if (f.t >= f.life && f.onHit) f.onHit(f.m.position.clone());
      }
      if (f.arc) { const k = Math.min(1, f.t / f.life); f.m.position.lerpVectors(f.arc.a, f.arc.b, k); f.m.position.y += Math.sin(k * Math.PI) * 3; }
      if (f.vel) { f.m.position.addScaledVector(f.vel, dt); if (f.grav) f.vel.y -= f.grav * dt; }
      if (f.spin) f.m.rotation.y += f.spin * dt;
      if (f.grow) f.m.scale.multiplyScalar(1 + dt * f.grow);
      if (f.ring) { const k = f.t / f.life; f.m.scale.setScalar(1 + k * f.ring * 2); }
      const k = 1 - f.t / f.life;
      if (f.m.material && f.m.material.transparent && !f.keepMat) f.m.material.opacity = Math.max(0, k) * (f.fade ? 0.9 : 1);
      if (f.t >= f.life) { world.remove(f.m); if (!f.keepMat) f.m.material.dispose?.(); if (f.done) f.done(); fx.splice(i, 1); }
    }

    if (motion) swirls.forEach(({ swirl, sm }) => { swirl.rotation.z += dt * 1.5; sm.emissiveIntensity = 1.4 + Math.sin(time * 3) * 0.4; });
    torches.forEach((t, i) => { const f = motion ? 1 + Math.sin(time * 13 + i) * 0.08 + Math.sin(time * 7.3 + i * 2) * 0.06 : 1; t.flame.scale.set(f, f * 1.1, f); t.light.intensity = (t.light.userData.base || 5) * f; });
    lavaMats.forEach((m, i) => { m.emissiveIntensity = 0.65 + (motion ? Math.sin(time * 1.5 + i) * 0.2 : 0); });
    glowBits.forEach((g, i) => { g.material.emissiveIntensity = g.userData.base + (motion ? Math.sin(time * 2 + i) * 0.5 : 0); });
    if (motion && sea && theme.seaKind === 'water') sea.position.y = -3.4 + Math.sin(time * 0.8) * 0.04;
    stepWeather(dt, time);
  }

  // title screen camera: the island sits right of centre (the logo and menu are on the left) and the camera drifts slowly around it
  let titleCam = false;
  function setTitle(on) { titleCam = on; if (!on) { camera.clearViewOffset(); resize(); } }
  function aimTitle() {
    const t = motion ? performance.now() / 1000 : 0;
    const a = Math.sin(t * 0.07) * 0.32;
    const wide = W / H > 1.2;
    const r = wide ? 46 : 64, h = wide ? 30 : 46;
    camera.position.set(Math.sin(a) * r, h, Math.cos(a) * r + 2);
    camera.lookAt(0, 0, 2);
    camera.fov = wide ? 34 : 52;
    if (wide) camera.setViewOffset(W, H, -W * 0.17, 0, W, H); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }
  function render() { flushFree(); if (titleCam) aimTitle(); tiltH.enabled = tiltV.enabled = tiltOn; composer.render(); }

  // ---------- picking ----------
  const ray = new THREE.Raycaster(); const ndc = new THREE.Vector2();
  let placing = false;
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  function pick(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects(pickables, false);
    if (hits.length) return hits[0].object.userData;
    // empty ground
    const p = new THREE.Vector3();
    if (!ray.ray.intersectPlane(groundPlane, p)) return null;
    if (Math.abs(p.x) > 31 || Math.abs(p.z) > 20) return null;
    return { kind: 'ground', x: p.x, z: p.z };
  }
  const okCol = new THREE.Color(0x7dff9a), badCol = new THREE.Color(0xff6b6b), selCol = new THREE.Color(0xffe066);
  function showCursor(target, G, rangeFor) {
    if (!target) { cursor.visible = false; rangeRing.visible = false; return; }
    let x, z, col = selCol, showRange = true;
    if (target.kind === 'spot') { const sp = G.spots().find((q) => q.id === target.id); if (!sp) { cursor.visible = false; rangeRing.visible = false; return; } x = sp.x; z = sp.z; }
    else if (target.kind === 'ground') { x = target.x; z = target.z; const ok = G.canPlace(x, z); col = ok ? okCol : badCol; showRange = ok; }
    else { cursor.visible = false; rangeRing.visible = false; return; }
    cursor.visible = true; cursor.position.set(x, 0.4, z); cursor.scale.setScalar(0.85); cursor.material.color.copy(col);
    rangeRing.visible = showRange; rangeRing.position.set(x, 0.16, z); rangeRing.scale.setScalar(rangeFor || T.range);
  }
  // zoom in and out (mouse wheel, pinch, buttons) and pan (drag with the right mouse button or two fingers)
  function zoomBy(f) { zoom = Math.max(0.9, Math.min(1.9, zoom * f)); if (zoom <= 1.0) camTarget.copy(camHome); resize(); }
  function panBy(dxPx, dyPx) {
    if (zoom <= 1.0) return;
    const k = (68 / zoom) * 0.0016;
    if (rotated) { camTarget.z += dxPx * k; camTarget.x -= dyPx * k; } else { camTarget.x -= dxPx * k; camTarget.z -= dyPx * k; }
    camTarget.x = Math.max(-24, Math.min(24, camTarget.x)); camTarget.z = Math.max(-14, Math.min(16, camTarget.z)); resize();
  }
  function toScreen(x, y, z) { vec.set(x, y, z).project(camera); return { x: (vec.x * 0.5 + 0.5) * W, y: (-vec.y * 0.5 + 0.5) * H }; }

  window.addEventListener('resize', resize);
  resize();
  return {
    renderer, scene, camera, sync, render, resize, pick, showCursor, toScreen, setNight, loadChapter, zoomBy, panBy,
    setMotion: (m) => { motion = m; }, setTilt: (t) => { tiltOn = t; }, setPlacing: (p) => { placing = p; },
    theme: () => theme, rotated: () => rotated, setTitle,
  };
}

// ---------------------------------------------------------------- props for each theme
function tree(add, x, z, s, leafColors, trunk = 0x8a5a33) {
  const t = new THREE.Group();
  const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, 1.6, 10), mat(trunk, { roughness: 0.8 })); tr.position.y = 0.8; t.add(tr);
  const lm = mat(pickOf(leafColors), { roughness: 0.7 });
  const lg = new THREE.IcosahedronGeometry(1, 3);
  [[0, 2.2, 0, 1.25], [0.55, 1.85, 0.3, 0.85], [-0.5, 1.95, -0.2, 0.9], [0.1, 2.95, 0.05, 0.85]].forEach(([a, b, c, r]) => { const l = new THREE.Mesh(lg, lm); l.position.set(a, b, c); l.scale.setScalar(r); t.add(l); });
  t.position.set(x, 0, z); t.scale.setScalar(s); t.rotation.y = R() * 6; return add(t);
}
function pine(add, x, z, s, snowy = false, color = 0x2d7d45) {
  const t = new THREE.Group();
  const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 1, 8), mat(0x7a4f2e)); tr.position.y = 0.5; t.add(tr);
  const pm = mat(color, { roughness: 0.7 }); const sm = mat(0xffffff, { roughness: 0.6 });
  [[1.5, 1.1, 1.6], [1.15, 1.0, 2.4], [0.8, 0.9, 3.1]].forEach(([r, h, y]) => { const c = new THREE.Mesh(new THREE.ConeGeometry(r, h * 1.6, 12), pm); c.position.y = y; t.add(c); if (snowy) { const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.62, h * 0.7, 12), sm); cap.position.y = y + h * 0.5; t.add(cap); } });
  t.position.set(x, 0, z); t.scale.setScalar(s); return add(t);
}
function bush(add, x, z, s, colors, berries = true) {
  const b = new THREE.Group(); const lm = mat(pickOf(colors), { roughness: 0.7 }); const lg = new THREE.IcosahedronGeometry(1, 2);
  for (let i = 0; i < 3; i++) { const l = new THREE.Mesh(lg, lm); l.position.set(rr(-0.5, 0.5), 0.45, rr(-0.4, 0.4)); l.scale.setScalar(rr(0.45, 0.7)); b.add(l); }
  if (berries && R() < 0.5) for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), mat(R() < 0.5 ? 0xff6f91 : 0xfff2a8)); f.position.set(rr(-0.6, 0.6), rr(0.5, 0.95), rr(-0.5, 0.5)); b.add(f); }
  b.position.set(x, 0, z); b.scale.setScalar(s); return add(b);
}
function rock(add, x, z, s, color = 0xa59f94) {
  const g = new THREE.DodecahedronGeometry(0.6, 1); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * rr(0.85, 1.15), p.getY(i) * rr(0.6, 0.9), p.getZ(i) * rr(0.85, 1.15));
  g.computeVertexNormals();
  const r = new THREE.Mesh(g, mat(color, { roughness: 0.85 })); r.position.set(x, 0.18 * s, z); r.scale.setScalar(s); r.rotation.y = R() * 6; return add(r);
}
function fenceRow(add, z, x0, x1, color = 0x9b6a3e) {
  const fm = mat(color, { roughness: 0.75 });
  for (let x = x0; x <= x1; x += 2.2) {
    const post = new THREE.Mesh(new RoundedBoxGeometry(0.28, 1.0, 0.28, 2, 0.06), fm); post.position.set(x, 0.5, z); add(post);
    if (x + 2.2 <= x1) { const rail = new THREE.Mesh(new RoundedBoxGeometry(2.2, 0.16, 0.12, 2, 0.05), fm); rail.position.set(x + 1.1, 0.7, z); add(rail); const r2 = rail.clone(); r2.position.y = 0.38; add(r2); }
  }
}
function barrel(add, x, z) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.95, 16), mat(0xa0683a, { roughness: 0.6 })); b.position.set(x, 0.48, z); const band = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.04, 6, 20), mat(0x555a60, { metalness: 0.6, roughness: 0.4 })); band.rotation.x = Math.PI / 2; band.position.y = 0.25; const b2 = band.clone(); b2.position.y = -0.25; b.add(band, b2); return add(b); }
function crate(add, x, z, r = 0) { const c = new THREE.Mesh(new RoundedBoxGeometry(0.9, 0.9, 0.9, 2, 0.06), mat(0xc08a52, { roughness: 0.7 })); c.position.set(x, 0.45, z); c.rotation.y = r; return add(c); }

const PROPS = {
  meadow({ add, scatter }) {
    const greens = [0x3f9a3a, 0x52ad3d, 0x2f8a3e, 0x67b843];
    scatter(30, 1.4, (x, z) => (R() < 0.3 ? pine(add, x, z, rr(0.8, 1.2)) : tree(add, x, z, rr(0.8, 1.2), greens)));
    scatter(28, 0.6, (x, z) => bush(add, x, z, rr(0.7, 1.1), greens));
    scatter(18, 0.3, (x, z) => rock(add, x, z, rr(0.4, 1.0)));
    fenceRow(add, 19.2, -26, 26);
    scatter(3, 0.6, (x, z) => barrel(add, x, z));
  },
  canyon({ add, scatter }) {
    const red = [0xc0582f, 0xd06a3a, 0xa84a28];
    // mesas: stacked rounded slabs
    scatter(9, 3.2, (x, z) => { const g = new THREE.Group(); const h = rr(2.5, 6); const w = rr(2.5, 4.5); for (let i = 0; i < 3; i++) { const s = new THREE.Mesh(new RoundedBoxGeometry(w * (1 - i * 0.18), h / 3, w * (0.9 - i * 0.15), 3, 0.3), mat(pickOf(red), { roughness: 0.9 })); s.position.y = h / 6 + (i * h) / 3; g.add(s); } g.position.set(x, 0, z); g.rotation.y = R() * 3; add(g); });
    scatter(22, 0.8, (x, z) => { const g = new THREE.Group(); const cm = mat(0x4f9a4a, { roughness: 0.6 }); const h = rr(1.4, 2.6); const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, h, 6, 12), cm); b.position.y = h / 2 + 0.3; g.add(b); for (const s of [-1, 1]) if (R() < 0.8) { const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.6, 5, 10), cm); arm.position.set(s * 0.5, h * 0.55, 0); g.add(arm); const el = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.3, 5, 10), cm); el.rotation.z = Math.PI / 2; el.position.set(s * 0.32, h * 0.38, 0); g.add(el); } if (R() < 0.4) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), mat(0xff6f91)); f.position.y = h + 0.8; g.add(f); } g.position.set(x, 0, z); g.rotation.y = R() * 6; add(g); });
    scatter(26, 0.3, (x, z) => rock(add, x, z, rr(0.4, 1.2), pickOf([0xb8673e, 0xc98a5a, 0x9a5a38])));
    scatter(10, 0.4, (x, z) => bush(add, x, z, rr(0.5, 0.8), [0x9a8a3a, 0x8a7a30], false));
  },
  snow({ add, scatter }) {
    scatter(40, 1.3, (x, z) => pine(add, x, z, rr(0.7, 1.3), true, pickOf([0x2a6e4a, 0x336f58, 0x245e44])));
    scatter(20, 0.4, (x, z) => rock(add, x, z, rr(0.5, 1.2), pickOf([0xc4d4e4, 0xaebfd2])));
    // snowmen
    scatter(3, 0.8, (x, z) => { const g = new THREE.Group(); const w = mat(0xffffff, { roughness: 0.5 }); [[0.7, 0.6], [0.5, 1.5], [0.35, 2.2]].forEach(([r, y]) => { const s = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), w); s.position.y = y; g.add(s); }); const nose = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.35, 8), mat(0xff8a2a)); nose.rotation.x = Math.PI / 2; nose.position.set(0, 2.2, 0.4); g.add(nose); const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.28, 0.4, 14), mat(0x222a33)); hat.position.y = 2.6; g.add(hat); g.position.set(x, 0, z); add(g); });
    // ice crystals
    scatter(10, 0.6, (x, z) => { const c = new THREE.Mesh(new THREE.OctahedronGeometry(rr(0.4, 0.8), 0), new THREE.MeshStandardMaterial({ color: 0xc8f0ff, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.85 })); c.position.set(x, 0.6, z); c.scale.y = 1.8; c.rotation.y = R() * 3; add(c); });
  },
  swamp({ add, scatter }) {
    // murky pools with lily pads
    scatter(12, 1.8, (x, z) => { const r = rr(1.2, 2.4); const pool = new THREE.Mesh(new THREE.CircleGeometry(r, 28), mat(0x2f4a3a, { roughness: 0.08, metalness: 0.2 })); pool.rotation.x = -Math.PI / 2; pool.position.set(x, 0.04, z); pool.scale.y = rr(0.6, 1); add(pool); for (let i = 0; i < 3; i++) { const lp = new THREE.Mesh(new THREE.CircleGeometry(0.28, 12, 0.3, Math.PI * 1.8), mat(0x5aa04a)); lp.rotation.x = -Math.PI / 2; lp.position.set(x + rr(-r, r) * 0.6, 0.07, z + rr(-r, r) * 0.4); add(lp); } });
    // dead trees
    scatter(14, 1.2, (x, z) => { const g = new THREE.Group(); const m = mat(0x5a4a3a, { roughness: 0.9 }); const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.32, 3, 7), m); tr.position.y = 1.5; tr.rotation.z = rr(-0.15, 0.15); g.add(tr); for (let i = 0; i < 3; i++) { const br = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.12, 1.4, 6), m); br.position.set(rr(-0.4, 0.4), rr(1.8, 2.8), 0); br.rotation.z = rr(-1.2, 1.2); g.add(br); } g.position.set(x, 0, z); g.rotation.y = R() * 6; add(g); });
    // mushrooms
    scatter(26, 0.4, (x, z) => { const g = new THREE.Group(); const h = rr(0.3, 0.8); const st = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, h, 8), mat(0xf1e6cf)); st.position.y = h / 2; g.add(st); const cap = new THREE.Mesh(new THREE.SphereGeometry(rr(0.25, 0.45), 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(pickOf([0xd94a3a, 0xe08a3a, 0x9a5ad0]))); cap.position.y = h; g.add(cap); g.position.set(x, 0, z); add(g); });
    scatter(16, 0.6, (x, z) => bush(add, x, z, rr(0.6, 1), [0x4a6a30, 0x5a7a34], false));
  },
  volcano({ add, scatter, free }) {
    // a big volcano in a free corner
    const corner = [[-24, 14], [24, 14], [-24, -14], [24, -14], [0, -15]].find(([x, z]) => free(x, z, 3.5)) || [-24, 14];
    const v = new THREE.Group(); const vm = mat(0x3a3034, { roughness: 0.95 });
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 5.5, 7, 16), vm); cone.position.y = 3.5; v.add(cone);
    const lava = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 0.3, 16), glowMat(0xff5a1a, 2.4)); lava.position.y = 7; v.add(lava);
    const pl = new THREE.PointLight(0xff6a2a, 20, 20, 1.5); pl.position.y = 8; v.add(pl);
    v.position.set(corner[0], 0, corner[1]); add(v);
    // lava rivers: glowing strips
    scatter(7, 1.6, (x, z) => { const l = rr(3, 6); const strip = new THREE.Mesh(new RoundedBoxGeometry(l, 0.12, 0.7, 2, 0.05), glowMat(0xff6a1a, 1.6)); strip.position.set(x, 0.04, z); strip.rotation.y = R() * 3; strip.receiveShadow = false; add(strip); strip.castShadow = false; });
    scatter(30, 0.4, (x, z) => rock(add, x, z, rr(0.5, 1.4), pickOf([0x2a2224, 0x3a3034, 0x4a3e40])));
    scatter(10, 1, (x, z) => { const g = new THREE.Group(); const m = mat(0x2a2020); const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.25, 2.4, 6), m); tr.position.y = 1.2; g.add(tr); g.position.set(x, 0, z); add(g); });
    scatter(8, 0.5, (x, z) => { const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.4, 0), glowMat(0xff8a3a, 1.2)); c.position.set(x, 0.4, z); c.scale.y = 1.6; add(c); });
  },
  autumn({ add, scatter }) {
    const fall = [0xe0702a, 0xd9482a, 0xf0a830, 0xc8a030, 0xb5502a];
    scatter(36, 1.4, (x, z) => tree(add, x, z, rr(0.8, 1.25), fall, 0x6a4428));
    scatter(20, 0.6, (x, z) => bush(add, x, z, rr(0.6, 1), fall, false));
    // pumpkins
    scatter(16, 0.4, (x, z) => { const g = new THREE.Group(); const p = new THREE.Mesh(new THREE.SphereGeometry(0.4, 16, 12), mat(0xf07a1a, { roughness: 0.5 })); p.scale.y = 0.75; p.position.y = 0.3; g.add(p); const st = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.2, 6), mat(0x4a6a20)); st.position.y = 0.65; g.add(st); g.position.set(x, 0, z); add(g); });
    // hay bales
    scatter(6, 0.8, (x, z) => { const h = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 1.1, 16), mat(0xe6c65a, { roughness: 0.9 })); h.rotation.z = Math.PI / 2; h.position.set(x, 0.6, z); h.rotation.y = R() * 3; add(h); });
    fenceRow(add, 19.2, -26, 26, 0x8a5a33);
  },
  harbor({ add, scatter }) {
    // palms
    scatter(20, 1.2, (x, z) => { const g = new THREE.Group(); const tm = mat(0x9a7a4a); let px = 0; for (let i = 0; i < 6; i++) { const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.6, 8), tm); px += 0.08; seg.position.set(px, 0.3 + i * 0.55, 0); seg.rotation.z = -0.1; g.add(seg); } const lm = mat(0x3fa43a, { roughness: 0.6 }); for (let k = 0; k < 6; k++) { const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.35, 2.4, 4), lm); leaf.position.set(px, 3.4, 0); leaf.rotation.set(0, (k / 6) * Math.PI * 2, 1.15); leaf.translateY(1); g.add(leaf); } g.position.set(x, 0, z); g.rotation.y = R() * 6; add(g); });
    scatter(10, 0.5, (x, z) => crate(add, x, z, R()));
    scatter(6, 0.5, (x, z) => barrel(add, x, z));
    // docks and boats out on the water
    const dm = mat(0x9b6a3e, { roughness: 0.8 });
    for (const [x, z, r] of [[-12, 21.5, 0], [10, 21.5, 0], [33, 4, Math.PI / 2]]) {
      const dock = new THREE.Group();
      const deck = new THREE.Mesh(new RoundedBoxGeometry(2.6, 0.25, 7, 2, 0.06), dm); deck.position.set(0, -0.6, 2.5); dock.add(deck);
      for (const [a, b] of [[-1.1, 0], [1.1, 0], [-1.1, 5], [1.1, 5]]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 3, 8), dm); p.position.set(a, -1.8, b); dock.add(p); }
      const boat = new THREE.Group(); const hull = new THREE.Mesh(new THREE.CapsuleGeometry(0.9, 2.4, 6, 12), mat(pickOf([0xcf4b3f, 0x3d6fd0, 0xf0f0f0]))); hull.rotation.x = Math.PI / 2; hull.scale.set(1, 1, 0.5); boat.add(hull); const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3, 6), dm); mast.position.y = 1.6; boat.add(mast); const sail = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2), new THREE.MeshStandardMaterial({ color: 0xfff6e6, side: THREE.DoubleSide })); sail.position.set(0, 1.9, 0.3); sail.rotation.y = Math.PI / 2; boat.add(sail);
      boat.position.set(2.4, -2.9, 4); dock.add(boat);
      dock.position.set(x, 0, z); dock.rotation.y = r; add(dock);
    }
    // lighthouse
    const lh = new THREE.Group(); const lw = mat(0xffffff), lr = mat(0xd94a3a);
    for (let i = 0; i < 4; i++) { const s = new THREE.Mesh(new THREE.CylinderGeometry(1.1 - i * 0.12, 1.2 - i * 0.12, 1.5, 18), i % 2 ? lr : lw); s.position.y = 0.75 + i * 1.5; lh.add(s); }
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 10), glowMat(0xfff2a0, 3)); lamp.position.y = 6.6; lh.add(lamp);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.8, 0.9, 16), lr); cap.position.y = 7.4; lh.add(cap);
    lh.position.set(-28, 0, 17); add(lh);
  },
  caves({ add, scatter, props }) {
    // glowing crystal clusters and mushrooms in the dark
    const cols = [0x7a5cff, 0x3fe0ff, 0xff5ad0, 0x5affb0];
    scatter(26, 0.8, (x, z) => { const g = new THREE.Group(); const c = pickOf(cols); const m = glowMat(c, 1.6, { roughness: 0.1, metalness: 0.2 }); m.userData.base = 1.6; for (let i = 0; i < 4; i++) { const k = new THREE.Mesh(new THREE.OctahedronGeometry(rr(0.25, 0.6), 0), m); k.scale.y = rr(1.8, 3); k.position.set(rr(-0.5, 0.5), k.scale.y * 0.3, rr(-0.5, 0.5)); k.rotation.set(rr(-0.4, 0.4), R() * 3, rr(-0.4, 0.4)); g.add(k); } g.position.set(x, 0, z); add(g); });
    scatter(24, 0.4, (x, z) => { const g = new THREE.Group(); const h = rr(0.3, 0.9); const st = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, h, 8), mat(0xcfc4ff)); st.position.y = h / 2; g.add(st); const cap = new THREE.Mesh(new THREE.SphereGeometry(rr(0.25, 0.4), 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), glowMat(pickOf([0x5affd0, 0x9a7dff]), 1.1)); cap.position.y = h; g.add(cap); g.position.set(x, 0, z); add(g); });
    scatter(26, 0.6, (x, z) => { const s = new THREE.Mesh(new THREE.ConeGeometry(rr(0.4, 0.9), rr(1.5, 3.5), 7), mat(0x3a3056, { roughness: 0.9 })); s.position.set(x, s.geometry.parameters.height / 2, z); add(s); });
    void props;
  },
  sky({ add, scatter }) {
    const greens = [0x4fae3a, 0x62bc46, 0x3f9a3a];
    scatter(24, 1.4, (x, z) => tree(add, x, z, rr(0.8, 1.15), greens));
    scatter(20, 0.6, (x, z) => bush(add, x, z, rr(0.6, 1), greens));
    scatter(12, 0.3, (x, z) => rock(add, x, z, rr(0.4, 0.9), 0xc8c0b0));
    // windmills
    scatter(2, 2, (x, z) => { const g = new THREE.Group(); const body = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.2, 4, 12), mat(0xf4ead6)); body.position.y = 2; g.add(body); const roof = new THREE.Mesh(new THREE.ConeGeometry(1.1, 1.2, 12), mat(0xcf4b3f)); roof.position.y = 4.6; g.add(roof); const hub = new THREE.Group(); hub.position.set(0, 3.8, 1.05); for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new RoundedBoxGeometry(0.35, 2.6, 0.06, 2, 0.02), mat(0xfff6e6)); b.position.y = 1.3; const arm = new THREE.Group(); arm.rotation.z = (i * Math.PI) / 2; arm.add(b); hub.add(arm); } g.add(hub); g.userData.spin = hub; g.position.set(x, 0, z); g.rotation.y = R() * 6; add(g); });
  },
  keep({ add, scatter }) {
    // castle wall along the back with towers and banners
    const wm = mat(0xb8b2a6, { roughness: 0.8 });
    for (let x = -28; x <= 28; x += 4) {
      const w = new THREE.Mesh(new RoundedBoxGeometry(4.1, 3, 1.2, 2, 0.1), wm); w.position.set(x, 1.5, -19); add(w);
      const m = new THREE.Mesh(new RoundedBoxGeometry(0.8, 0.7, 1.2, 2, 0.08), wm); m.position.set(x - 1, 3.35, -19); add(m);
      if (Math.abs(x) % 12 === 0) { const t = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.5, 5, 16), wm); t.position.set(x, 2.5, -19); add(t); const c = new THREE.Mesh(new THREE.ConeGeometry(1.7, 2.2, 16), mat(0x3d5fb0)); c.position.set(x, 6.1, -19); add(c); const ban = new THREE.Mesh(new THREE.PlaneGeometry(1, 1.8), new THREE.MeshStandardMaterial({ color: 0xd94a3a, side: THREE.DoubleSide })); ban.position.set(x, 3, -17.7); add(ban); }
    }
    // hedges and statues around the courtyard
    scatter(14, 0.9, (x, z) => { if (Math.abs(z) < 12.5 && Math.abs(x) < 27) return; const h = new THREE.Mesh(new RoundedBoxGeometry(rr(1.6, 3), 1, 1, 3, 0.35), mat(0x3f8a3a, { roughness: 0.75 })); h.position.set(x, 0.5, z); h.rotation.y = R() < 0.5 ? 0 : Math.PI / 2; add(h); });
    scatter(8, 0.9, (x, z) => { const g = new THREE.Group(); const sm2 = mat(0xd8d2c6); const base = new THREE.Mesh(new RoundedBoxGeometry(0.9, 0.8, 0.9, 2, 0.08), sm2); base.position.y = 0.4; g.add(base); const b = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12), sm2); b.position.y = 1.2; g.add(b); g.position.set(x, 0, z); add(g); });
    scatter(10, 1.2, (x, z) => { if (Math.abs(z) < 12.5 && Math.abs(x) < 27) return; tree(add, x, z, rr(0.8, 1.1), [0x3f9a3a, 0x52ad3d]); });
    // lamp posts
    scatter(8, 0.5, (x, z) => { const g = new THREE.Group(); const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.4, 8), mat(0x333840, { metalness: 0.6 })); p.position.y = 1.2; g.add(p); const l = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), glowMat(0xffe0a0, 1.5)); l.position.y = 2.5; g.add(l); g.position.set(x, 0, z); add(g); });
  },
};
