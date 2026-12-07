import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

/* =========================================================
   SOLAR SYSTEM — scroll-driven journey from the Sun outward
   ========================================================= */

const isMobile = matchMedia('(max-width: 860px)').matches;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const PATH_LEN = 380;            // camera travels z: 0 → -PATH_LEN
const RED = new THREE.Color(0xff3b2f);
const BLUE = new THREE.Color(0x3aa8ff);
const FOG_RED = new THREE.Color(0x0d0203);
const FOG_BLUE = new THREE.Color(0x01040a);

// deterministic random so every visit looks the same
let _seed = 1337;
const rand = () => ((_seed = (_seed * 16807) % 2147483647) - 1) / 2147483646;
const rr = (a, b) => a + rand() * (b - a);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

/* ---------------- Loader ---------------- */
const loaderFill = document.getElementById('loader-fill');
const loaderPct = document.getElementById('loader-pct');
document.body.classList.add('is-loading');
let loadShown = 0;
function setLoad(v) {
  loadShown = Math.max(loadShown, v);
  loaderFill.style.width = `${loadShown}%`;
  loaderPct.textContent = String(Math.round(loadShown)).padStart(3, '0');
}

/* ---------------- Renderer ---------------- */
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isMobile, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile ? 1.5 : 1.75));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
scene.background = FOG_RED.clone();
scene.fog = new THREE.FogExp2(FOG_RED.clone(), 0.016);

const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 1200);
camera.position.set(0, 1, 12);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.85, 0.6, 0.32);
composer.addPass(bloom);
composer.addPass(new OutputPass());

/* ---------------- Lights ---------------- */
scene.add(new THREE.HemisphereLight(0xff6a50, 0x150202, 1.1));
const camLight = new THREE.PointLight(0xff4a35, 40, 80, 1.4);
scene.add(camLight);
const sunLight = new THREE.PointLight(0xffa070, 150, 90, 1.6);
sunLight.position.set(0, 4, -24);
scene.add(sunLight);
const keyLight = new THREE.DirectionalLight(0xffd0c0, 1.2);
keyLight.position.set(10, 20, 15);
scene.add(keyLight);

/* ---------------- Texture helpers ---------------- */
function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}

// grayscale circuit traces used as emissive map on towers
function circuitEmissive() {
  return canvasTex(256, 512, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    g.lineCap = 'square';
    for (let i = 0; i < 46; i++) {
      let x = Math.round(rr(0, w) / 8) * 8, y = Math.round(rr(0, h) / 8) * 8;
      g.strokeStyle = `rgba(255,255,255,${rr(0.35, 1)})`;
      g.lineWidth = rand() < 0.2 ? 2.5 : 1.2;
      g.beginPath(); g.moveTo(x, y);
      const steps = 2 + Math.floor(rand() * 5);
      for (let s = 0; s < steps; s++) {
        const len = rr(16, 110);
        const dir = Math.floor(rand() * 4);
        if (dir === 0) y += len; else if (dir === 1) y -= len;
        else if (dir === 2) { x += len * 0.6; y += len * 0.6; } else x += rand() < 0.5 ? len : -len;
        g.lineTo(x, y);
      }
      g.stroke();
      g.fillStyle = '#fff';
      g.beginPath(); g.arc(x, y, 2.5, 0, Math.PI * 2); g.fill();
    }
    // glowing slots
    for (let i = 0; i < 18; i++) {
      g.fillStyle = `rgba(255,255,255,${rr(0.5, 1)})`;
      g.fillRect(rr(0, w), rr(0, h), rr(3, 30), rr(2, 5));
    }
  }, false);
}

// diffuse panels for towers
function panelDiffuse() {
  return canvasTex(256, 512, (g, w, h) => {
    g.fillStyle = '#8a8a8a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) {
      const v = Math.floor(rr(70, 170));
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(Math.round(rr(0, w)), Math.round(rr(0, h)), rr(20, 120), rr(10, 160));
    }
    g.strokeStyle = 'rgba(0,0,0,0.55)'; g.lineWidth = 2;
    for (let i = 0; i < 24; i++) g.strokeRect(rr(0, w), rr(0, h), rr(20, 140), rr(20, 200));
    g.fillStyle = 'rgba(0,0,0,0.6)';
    for (let i = 0; i < 30; i++) g.fillRect(rr(0, w), rr(0, h), rr(4, 18), rr(4, 18));
  }, false);
}

function glowSprite(inner = 'rgba(255,255,255,1)', mid = 'rgba(255,90,60,0.5)') {
  return canvasTex(256, 256, (g, w) => {
    const grd = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    grd.addColorStop(0, inner);
    grd.addColorStop(0.18, mid);
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(0, 0, w, w);
  });
}

const dotTex = canvasTex(64, 64, (g, w) => {
  const grd = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.35, 'rgba(255,255,255,0.8)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, w, w);
});

// periodic smooth noise for planet maps (wraps horizontally)
function makeNoise() {
  const terms = [];
  for (let i = 0; i < 14; i++) {
    terms.push({ kx: 1 + Math.floor(rand() * (2 + i)), ky: rr(0.5, 2 + i * 0.7), px: rr(0, 6.28), py: rr(0, 6.28), a: 1 / (1 + i * 0.6), w: rr(0.5, 2.5) });
  }
  return (u, v) => {
    let s = 0, n = 0;
    for (const t of terms) {
      s += t.a * Math.sin(u * Math.PI * 2 * t.kx + t.px + t.w * Math.sin(v * Math.PI * t.ky + t.py)) * Math.sin(v * Math.PI * t.ky * 1.7 + t.py + Math.cos(u * Math.PI * 2 * t.kx));
      n += t.a;
    }
    return 0.5 + 0.5 * (s / n) * 1.6;
  };
}

function gradientLUT(stops) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 1;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 256, 0);
  stops.forEach(([t, col]) => grd.addColorStop(t, col));
  g.fillStyle = grd; g.fillRect(0, 0, 256, 1);
  return g.getImageData(0, 0, 256, 1).data;
}

function planetTex({ stops, bands = 0, turb = 1, polar = null, spot = null }) {
  const W = isMobile ? 256 : 512, H = W / 2;
  const noise = makeNoise();
  const lut = gradientLUT(stops);
  return canvasTex(W, H, (g) => {
    const img = g.createImageData(W, H);
    for (let y = 0; y < H; y++) {
      const v = y / H;
      for (let x = 0; x < W; x++) {
        const u = x / W;
        let val = noise(u, v);
        if (bands) val = 0.5 + 0.5 * Math.sin(v * bands * Math.PI + (val - 0.5) * turb * 6);
        if (polar && (v < polar || v > 1 - polar)) val = 1;
        if (spot) {
          const dx = (u - spot.u) * 2, dy = (v - spot.v) * 3.2;
          const d = Math.sqrt(dx * dx + dy * dy);
          if (d < spot.r) val = spot.val + (1 - d / spot.r) * 0.08;
        }
        const k = Math.floor(clamp(val, 0, 0.999) * 256) * 4;
        const i = (y * W + x) * 4;
        img.data[i] = lut[k]; img.data[i + 1] = lut[k + 1]; img.data[i + 2] = lut[k + 2]; img.data[i + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
  });
}

function textSprite(text, { size = 64, color = '#f4ecea', sub = '' } = {}) {
  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  const font = `${size}px Michroma, sans-serif`;
  g.font = font;
  const w = Math.ceil(g.measureText(text).width) + 40;
  c.width = w; c.height = Math.ceil(size * (sub ? 2.1 : 1.5));
  g.font = font; g.fillStyle = color; g.textBaseline = 'top';
  g.shadowColor = 'rgba(255,80,60,0.8)'; g.shadowBlur = 18;
  g.fillText(text, 20, size * 0.15);
  if (sub) {
    g.font = `${size * 0.32}px "Space Mono", monospace`;
    g.fillStyle = 'rgba(244,236,234,0.65)'; g.shadowBlur = 0;
    g.fillText(sub, 22, size * 1.35);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false });
  const s = new THREE.Sprite(m);
  const scale = 0.012;
  s.scale.set(c.width * scale, c.height * scale, 1);
  return s;
}

/* =========================================================
   PLANET ANCHORS — where each planet sits and when the camera visits it
   (p0,p1 must match data-range of the planet cards in index.html)
   ========================================================= */
const PLANETS = {
  mercury: { pos: new THREE.Vector3(-5, 1.5, -80),  r: 0.9,  d: 6.5,  p0: 0.135, p1: 0.185, au: 0.39 },
  venus:   { pos: new THREE.Vector3(-4, 0.5, -100),  r: 1.6,  d: 10.3, p0: 0.185, p1: 0.235, au: 0.72 },
  earth:   { pos: new THREE.Vector3(-5, 1.5, -124), r: 1.75, d: 11.1, p0: 0.235, p1: 0.285, au: 1.0 },
  mars:    { pos: new THREE.Vector3(-4, 0.5, -146), r: 1.2,  d: 8.1,  p0: 0.285, p1: 0.335, au: 1.52 },
  jupiter: { pos: new THREE.Vector3(-5, 4, -295),   r: 7,    d: 30,   p0: 0.55,  p1: 0.625, au: 5.2 },
  saturn:  { pos: new THREE.Vector3(-6, 0, -335),   r: 4.6,  d: 30,   p0: 0.625, p1: 0.7,   au: 9.54 },
  uranus:  { pos: new THREE.Vector3(-3, 1.5, -385), r: 3.6,  d: 22,   p0: 0.78,  p1: 0.86,  au: 19.2 },
  neptune: { pos: new THREE.Vector3(-3, 1.5, -425), r: 5,    d: 26,   p0: 0.86,  p1: 1.0,   au: 30.07 },
};

/* =========================================================
   WORLD
   ========================================================= */
const groups = {};          // for distance culling
const animated = [];        // per-frame callbacks (t, dt, p)

/* ---------- Stars ---------- */
function buildStars() {
  const N = isMobile ? 1500 : 3500;
  const pos = new Float32Array(N * 3);
  const col = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const r = rr(150, 600);
    const th = rr(0, Math.PI * 2), ph = Math.acos(rr(-1, 1));
    pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
    pos[i * 3 + 1] = r * Math.cos(ph) * 0.6 + 40;
    pos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th) - PATH_LEN / 2;
    const c = new THREE.Color().setHSL(rand() < 0.7 ? 0.02 : 0.58, 0.6, rr(0.6, 0.95));
    col.set([c.r, c.g, c.b], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({ size: 1.4, map: dotTex, vertexColors: true, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending });
  scene.add(new THREE.Points(geo, mat));
}

/* ---------- Hero: voxel sun ---------- */
let sun;
function buildSun() {
  const group = new THREE.Group();
  group.position.set(0, 3.2, -24);
  scene.add(group);
  groups.sun = group;

  const N = isMobile ? 900 : 1700;
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, transparent: true });
  const mesh = new THREE.InstancedMesh(geo, mat, N);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const data = [];
  const c = new THREE.Color();
  for (let i = 0; i < N; i++) {
    const ring = rand() < 0.55;           // donut of debris vs. inner shell
    let dir, radius;
    if (ring) {
      const a = rr(0, Math.PI * 2);
      const tube = rr(-1, 1) * rr(0.3, 1.8);
      dir = new THREE.Vector3(Math.cos(a), Math.sin(a), rr(-0.25, 0.25)).normalize();
      radius = 9 + tube;
    } else {
      dir = new THREE.Vector3(rr(-1, 1), rr(-1, 1), rr(-1, 1)).normalize();
      radius = rr(1.2, 3.2);
    }
    const hot = rand();
    if (hot > 0.95) c.setRGB(3, 2.4, 2);           // white-hot
    else if (hot > 0.78) c.setRGB(2.4, 0.6, 0.25);    // orange
    else c.setRGB(rr(0.6, 1.5), rr(0.05, 0.16), rr(0.03, 0.08)); // deep red
    mesh.setColorAt(i, c);
    data.push({
      dir, radius,
      size: ring ? rr(0.25, 0.75) : rr(0.18, 0.5),
      speed: rr(0.08, 0.35) * (rand() < 0.5 ? -1 : 1),
      phase: rr(0, Math.PI * 2),
      spin: new THREE.Vector3(rr(-1, 1), rr(-1, 1), rr(-1, 1)),
      scatter: new THREE.Vector3(rr(-1, 1), rr(-1, 1), rr(-0.6, 0.2)).normalize().multiplyScalar(rr(14, 50)),
    });
  }
  group.add(mesh);

  // hot core glow
  const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowSprite('rgba(255,220,190,0.9)', 'rgba(255,70,30,0.3)'), blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true }));
  core.scale.set(7, 7, 1);
  group.add(core);
  const flare = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowSprite('rgba(255,90,60,0.35)', 'rgba(255,30,10,0.08)'), blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true }));
  flare.scale.set(34, 34, 1);
  group.add(flare);

  const dummy = new THREE.Object3D();
  const tmp = new THREE.Vector3();
  sun = { group, mesh, core, flare };
  animated.push((t, dt, p) => {
    if (!group.visible) return;
    const blast = smooth(0.004, 0.06, p);             // scatter as we launch
    const ease = blast * blast;
    group.rotation.z = t * 0.05;
    for (let i = 0; i < N; i++) {
      const d = data[i];
      const a = t * d.speed + d.phase;
      const breathe = 1 + Math.sin(t * 1.3 + d.phase) * 0.04;
      tmp.copy(d.dir).multiplyScalar(d.radius * breathe);
      // orbit around z axis
      const ca = Math.cos(a * 0.4), sa = Math.sin(a * 0.4);
      const x = tmp.x * ca - tmp.y * sa, y = tmp.x * sa + tmp.y * ca;
      dummy.position.set(x, y, tmp.z).addScaledVector(d.scatter, ease);
      dummy.rotation.set(d.spin.x * t, d.spin.y * t, d.spin.z * t);
      dummy.scale.setScalar(d.size * (1 - blast * 0.9));
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mat.opacity = 1 - smooth(0.01, 0.045, p);
    const pulse = 1 + Math.sin(t * 2.1) * 0.06;
    core.scale.setScalar(7 * pulse * (1 - blast * 0.7));
    flare.material.opacity = 1 - blast;
    core.material.opacity = 1 - blast * 0.8;
  });
}

/* ---------- Corridor of circuit monoliths ---------- */
let towerMat, groundMat;
function buildCorridor() {
  const diff = panelDiffuse();
  const emi = circuitEmissive();
  towerMat = new THREE.MeshStandardMaterial({
    color: 0xb3362a, map: diff, emissive: RED.clone(), emissiveMap: emi, emissiveIntensity: 1.0,
    roughness: 0.55, metalness: 0.35,
  });
  const N = isMobile ? 120 : 220;
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), towerMat, N);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < N; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const z = rr(-58, -PATH_LEN - 120);
    const lane = rand();
    const x = side * (lane < 0.55 ? rr(13, 22) : rr(22, 48));
    const h = lane < 0.55 ? rr(14, 70) : rr(25, 110);
    const w = rr(3, 9), d = rr(3, 9);
    const hanging = rand() < 0.12;
    dummy.position.set(x, hanging ? 26 + h / 2 : -10 + h / 2, z);
    dummy.rotation.set(0, rand() < 0.3 ? rr(-0.3, 0.3) : 0, 0);
    dummy.scale.set(w, h, d);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  scene.add(mesh);

  // vertical light pipes between towers
  const pipeMat = new THREE.MeshBasicMaterial({ color: RED.clone().multiplyScalar(2.2) });
  const pipes = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 1, 0.12), pipeMat, 60);
  for (let i = 0; i < 60; i++) {
    const side = rand() < 0.5 ? -1 : 1;
    const h = rr(20, 80);
    dummy.position.set(side * rr(11, 30), -10 + h / 2, rr(-40, -PATH_LEN - 110));
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, h, 1);
    dummy.updateMatrix();
    pipes.setMatrixAt(i, dummy.matrix);
  }
  scene.add(pipes);
  groups.pipeMat = pipeMat;

  // ground with circuit grid
  const gTex = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,255,255,0.18)'; g.lineWidth = 1;
    for (let i = 0; i <= w; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); }
    g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 2;
    for (let i = 0; i < 14; i++) {
      let x = Math.round(rr(0, w) / 32) * 32, y = Math.round(rr(0, h) / 32) * 32;
      g.beginPath(); g.moveTo(x, y);
      for (let s = 0; s < 4; s++) { if (rand() < 0.5) x += rr(-128, 128); else y += rr(-128, 128); g.lineTo(x, y); }
      g.stroke();
    }
  }, false);
  gTex.wrapS = gTex.wrapT = THREE.RepeatWrapping;
  gTex.repeat.set(12, 40);
  groundMat = new THREE.MeshStandardMaterial({ color: 0x1a0505, emissive: RED.clone(), emissiveMap: gTex, emissiveIntensity: 0.55, roughness: 0.3, metalness: 0.7 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, PATH_LEN * 2), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -10, -PATH_LEN / 2 - 40);
  scene.add(ground);
}

/* ---------- Light streaks ---------- */
let streaks;
function buildStreaks() {
  const N = reduceMotion ? 6 : isMobile ? 14 : 26;
  const geo = new THREE.BoxGeometry(1, 0.05, 0.05);
  const items = [];
  for (let i = 0; i < N; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.5, 0.35), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const m = new THREE.Mesh(geo, mat);
    m.userData = { v: 0, life: 0 };
    scene.add(m);
    items.push(m);
  }
  const respawn = (m) => {
    const dir = rand() < 0.5 ? 1 : -1;
    const len = rr(8, 28);
    m.scale.set(len, rr(0.6, 1.8), 1);
    m.position.set(camera.position.x - dir * rr(40, 70), camera.position.y + rr(-7, 9), camera.position.z - rr(24, 75));
    m.rotation.set(0, rr(-0.35, 0.35), rr(-0.08, 0.08));
    m.userData.v = dir * rr(40, 110);
    m.userData.life = rr(0, 1.6);
  };
  items.forEach(respawn);
  streaks = { items };
  animated.push((t, dt, p) => {
    const on = smooth(0.04, 0.08, p);
    for (const m of items) {
      m.visible = on > 0.01;
      if (m.userData.life > 0) { m.userData.life -= dt; m.material.opacity = 0; continue; }
      const dirVec = new THREE.Vector3(1, 0, 0).applyEuler(m.rotation);
      m.position.addScaledVector(dirVec, m.userData.v * dt);
      m.material.opacity = 0.85 * on;
      if (Math.abs(m.position.x - camera.position.x) > 90 || m.position.z > camera.position.z + 5) respawn(m);
    }
  });
}

/* ---------- Chapter 1: rocky worlds ---------- */
function buildRocky() {
  const group = new THREE.Group();
  scene.add(group);
  groups.rocky = group;
  const defs = [
    { name: 'MERCURY', sub: '0.39 AU', r: PLANETS.mercury.r, pos: PLANETS.mercury.pos.toArray(), tex: { stops: [[0, '#3b3532'], [0.5, '#7a706a'], [1, '#c2b8ae']] } },
    { name: 'VENUS', sub: '0.72 AU', r: PLANETS.venus.r, pos: PLANETS.venus.pos.toArray(), tex: { stops: [[0, '#8a5a22'], [0.5, '#d9a35b'], [1, '#f6e1b0']], bands: 7, turb: 1.6 } },
    { name: 'EARTH', sub: '1.00 AU', r: PLANETS.earth.r, pos: PLANETS.earth.pos.toArray(), tex: { stops: [[0, '#0b2a6b'], [0.48, '#1f5fb5'], [0.53, '#2f7a3b'], [0.7, '#8a7a4a'], [0.85, '#c9b98a'], [1, '#ffffff']], polar: 0.07 } },
    { name: 'MARS', sub: '1.52 AU', r: PLANETS.mars.r, pos: PLANETS.mars.pos.toArray(), tex: { stops: [[0, '#5a1a0c'], [0.5, '#b4441f'], [1, '#e48a5a']], polar: 0.05 } },
  ];
  const planets = [];
  for (const d of defs) {
    const mat = new THREE.MeshStandardMaterial({ map: planetTex(d.tex), roughness: 0.9, metalness: 0, emissive: 0x220806, emissiveIntensity: 0.6 });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(d.r, 48, 32), mat);
    mesh.position.set(...d.pos);
    mesh.rotation.z = 0.3;
    group.add(mesh);
    // HUD ring
    const ring = new THREE.Mesh(new THREE.RingGeometry(d.r * 1.55, d.r * 1.58, 96), new THREE.MeshBasicMaterial({ color: new THREE.Color(2, 0.6, 0.5), side: THREE.DoubleSide, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
    ring.position.copy(mesh.position);
    ring.rotation.x = Math.PI / 2.3;
    group.add(ring);
    const label = textSprite(d.name, { size: 56, sub: d.sub });
    label.position.set(d.pos[0] - d.r * 0.6, d.pos[1] + d.r + 1.1, d.pos[2]);
    group.add(label);
    planets.push({ mesh, ring, label });
  }
  // energy particle stream threading the planets
  const pts = defs.map((d) => new THREE.Vector3(...d.pos).add(new THREE.Vector3(d.r * 1.2, -d.r * 1.3, 0)));
  pts.unshift(new THREE.Vector3(-22, 4, -58));
  pts.push(new THREE.Vector3(10, -1, -165));
  const curve = new THREE.CatmullRomCurve3(pts);
  const N = isMobile ? 350 : 800;
  const pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
  const off = [], jitter = [];
  for (let i = 0; i < N; i++) {
    off.push(rand());
    jitter.push(new THREE.Vector3(rr(-1, 1), rr(-1, 1), rr(-1, 1)).multiplyScalar(rr(0.05, 0.6)));
    const c = rand() < 0.6 ? new THREE.Color(1.5, 1.45, 1.6) : new THREE.Color(0.4, 1.1, 1.6);
    col.set([c.r, c.g, c.b], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const stream = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.16, map: dotTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  group.add(stream);
  const v = new THREE.Vector3();
  animated.push((t, dt) => {
    if (!group.visible) return;
    planets.forEach((pl, i) => {
      pl.mesh.rotation.y += dt * (0.15 + i * 0.05);
      pl.ring.rotation.z += dt * 0.2;
      pl.label.material.opacity = smooth(16, 26, camera.position.distanceTo(pl.mesh.position));
    });
    for (let i = 0; i < N; i++) {
      const u = (off[i] + t * 0.05) % 1;
      curve.getPoint(u, v).add(jitter[i]);
      pos[i * 3] = v.x; pos[i * 3 + 1] = v.y; pos[i * 3 + 2] = v.z;
    }
    geo.attributes.position.needsUpdate = true;
  });
}

/* ---------- Chapter 2: asteroid belt ---------- */
function buildBelt() {
  const group = new THREE.Group();
  scene.add(group);
  groups.belt = group;

  // central voxel cluster (a captured asteroid made of blocks)
  const cluster = new THREE.Group();
  cluster.position.set(7, 2, -218);
  group.add(cluster);
  const cubeGeo = new THREE.BoxGeometry(0.92, 0.92, 0.92);
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xff8f86, emissiveIntensity: 0.12, roughness: 0.5 });
  const cells = [];
  for (let x = -4; x <= 4; x++) for (let y = -3; y <= 3; y++) for (let z = -2; z <= 2; z++) {
    const d = Math.sqrt((x / 4.5) ** 2 + (y / 3.4) ** 2 + (z / 2.5) ** 2);
    if (d < 1 && rand() > d * 0.55) cells.push([x, y, z]);
  }
  const inst = new THREE.InstancedMesh(cubeGeo, whiteMat, cells.length);
  const dummy = new THREE.Object3D();
  const cellData = cells.map(([x, y, z]) => ({ base: new THREE.Vector3(x, y, z), ph: rr(0, 6.28) }));
  cluster.add(inst);

  // translucent red hull blocks around the cluster
  const hullMat = new THREE.MeshStandardMaterial({ color: 0xff3020, emissive: 0xff2010, emissiveIntensity: 0.35, transparent: true, opacity: 0.18, roughness: 0.2, depthWrite: false });
  const edgeMat = new THREE.LineBasicMaterial({ color: new THREE.Color(2.2, 0.5, 0.4), transparent: true, opacity: 0.8 });
  for (let i = 0; i < 9; i++) {
    const s = [rr(2.5, 6), rr(2.5, 5), rr(2.5, 5)];
    const box = new THREE.Mesh(new THREE.BoxGeometry(...s), hullMat);
    box.position.set(rr(-7, 7), rr(-4, 4), rr(-3, 3));
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(box.geometry), edgeMat);
    box.add(edges);
    cluster.add(box);
  }

  // scattered asteroids
  const N = isMobile ? 260 : 600;
  const rockGeo = new THREE.IcosahedronGeometry(1, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x8a3a32, emissive: 0x3a0806, roughness: 0.85, flatShading: true });
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, N);
  const rockData = [];
  for (let i = 0; i < N; i++) {
    const p = new THREE.Vector3(rr(-34, 34), rr(-8, 14), rr(-172, -244));
    if (Math.abs(p.x) < 3 && Math.abs(p.y) < 3) p.x += 6;
    rockData.push({ p, s: rr(0.15, 1.3) * (rand() < 0.08 ? 2.2 : 1), r: new THREE.Vector3(rr(0, 6), rr(0, 6), rr(0, 6)), w: rr(-0.6, 0.6) });
  }
  group.add(rocks);

  // little glowing voxel debris
  const bitsN = isMobile ? 90 : 180;
  const bits = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff }), bitsN);
  const bitData = [];
  const bc = new THREE.Color();
  for (let i = 0; i < bitsN; i++) {
    bitData.push({ p: new THREE.Vector3(rr(-25, 30), rr(-6, 12), rr(-180, -244)), s: rr(0.1, 0.45), ph: rr(0, 6.28) });
    bits.setColorAt(i, rand() < 0.8 ? bc.setRGB(1.6, 0.25, 0.2) : bc.setRGB(1.8, 1.7, 1.7));
  }
  group.add(bits);

  animated.push((t) => {
    if (!group.visible) return;
    cluster.rotation.y = Math.sin(t * 0.25) * 0.5 + t * 0.06;
    cluster.rotation.x = Math.sin(t * 0.18) * 0.15;
    cellData.forEach((c, i) => {
      const w = Math.sin(t * 1.2 + c.ph) * 0.12;
      dummy.position.copy(c.base).multiplyScalar(1 + w * 0.15);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
    rockData.forEach((r, i) => {
      dummy.position.copy(r.p);
      dummy.position.y += Math.sin(t * 0.4 + i) * 0.3;
      dummy.rotation.set(r.r.x + t * r.w, r.r.y + t * r.w * 0.7, r.r.z);
      dummy.scale.setScalar(r.s);
      dummy.updateMatrix();
      rocks.setMatrixAt(i, dummy.matrix);
    });
    rocks.instanceMatrix.needsUpdate = true;
    bitData.forEach((b, i) => {
      dummy.position.copy(b.p);
      dummy.position.x += Math.sin(t * 0.5 + b.ph) * 1.5;
      dummy.position.y += Math.cos(t * 0.7 + b.ph) * 0.8;
      dummy.rotation.set(t + b.ph, t * 0.7, 0);
      dummy.scale.setScalar(b.s);
      dummy.updateMatrix();
      bits.setMatrixAt(i, dummy.matrix);
    });
    bits.instanceMatrix.needsUpdate = true;
  });
}

/* ---------- Chapter 3: gas giants ---------- */
function buildGiants() {
  const group = new THREE.Group();
  scene.add(group);
  groups.giants = group;

  const jup = new THREE.Mesh(
    new THREE.SphereGeometry(7, 64, 48),
    new THREE.MeshStandardMaterial({
      map: planetTex({ stops: [[0, '#5a2c18'], [0.3, '#a8643a'], [0.55, '#e8c7a0'], [0.75, '#c58552'], [1, '#f4e6d0']], bands: 14, turb: 0.9, spot: { u: 0.3, v: 0.62, r: 0.09, val: 0.12 } }),
      roughness: 0.8, emissive: 0x200604, emissiveIntensity: 0.5,
    })
  );
  jup.position.copy(PLANETS.jupiter.pos);
  jup.rotation.z = 0.05;
  group.add(jup);
  const jGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowSprite('rgba(255,170,120,0.35)', 'rgba(255,90,50,0.12)'), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  jGlow.scale.set(26, 26, 1);
  jGlow.position.copy(jup.position);
  group.add(jGlow);

  const sat = new THREE.Group();
  sat.position.copy(PLANETS.saturn.pos);
  sat.rotation.set(0.35, 0, 0.42);
  group.add(sat);
  const satBody = new THREE.Mesh(
    new THREE.SphereGeometry(4.6, 64, 48),
    new THREE.MeshStandardMaterial({ map: planetTex({ stops: [[0, '#6b5434'], [0.5, '#d6b77e'], [1, '#f6e7bf']], bands: 10, turb: 0.5 }), roughness: 0.8, emissive: 0x1a0a04, emissiveIntensity: 0.5 })
  );
  sat.add(satBody);
  const ringTex = canvasTex(512, 8, (g, w, h) => {
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const a = (0.35 + 0.65 * Math.abs(Math.sin(u * 40) * Math.sin(u * 7.3))) * (u > 0.62 && u < 0.67 ? 0.05 : 1) * smooth(0, 0.08, u) * (1 - smooth(0.92, 1, u));
      g.fillStyle = `rgba(240,${200 + Math.floor(u * 40)},${160 + Math.floor(u * 50)},${a})`;
      g.fillRect(x, 0, 1, h);
    }
  });
  const ringGeo = new THREE.RingGeometry(6, 11, 128, 1);
  // remap UVs radially so the strip texture maps inner→outer
  const rp = ringGeo.attributes.position, ruv = ringGeo.attributes.uv;
  for (let i = 0; i < rp.count; i++) {
    const r = Math.hypot(rp.getX(i), rp.getY(i));
    ruv.setXY(i, (r - 6) / 5, 0.5);
  }
  const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ map: ringTex, side: THREE.DoubleSide, transparent: true, depthWrite: false }));
  ring.rotation.x = Math.PI / 2;
  sat.add(ring);

  // orbital paths
  const orbitMat = new THREE.LineBasicMaterial({ color: new THREE.Color(1.8, 0.4, 0.3), transparent: true, opacity: 0.5 });
  [12, 16].forEach((r, i) => {
    const pts = new THREE.EllipseCurve(0, 0, r, r * 0.9).getPoints(160).map((p) => new THREE.Vector3(p.x, 0, p.y));
    const line = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), orbitMat);
    line.position.copy(jup.position);
    line.rotation.set(0.25 + i * 0.1, 0, 0.1);
    group.add(line);
  });
  // tiny moons orbiting Jupiter
  const moons = [];
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(rr(0.3, 0.6), 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(2, 1.6, 1.4) }));
    group.add(m);
    moons.push({ m, r: 9.5 + i * 2.2, s: 0.5 / (1 + i * 0.5), ph: rr(0, 6.28) });
  }

  animated.push((t, dt) => {
    if (!group.visible) return;
    jup.rotation.y += dt * 0.12;
    satBody.rotation.y += dt * 0.1;
    moons.forEach((o) => {
      const a = t * o.s + o.ph;
      o.m.position.set(jup.position.x + Math.cos(a) * o.r, jup.position.y + Math.sin(a) * o.r * 0.25, jup.position.z + Math.sin(a) * o.r * 0.9);
    });
  });
}

/* ---------- Chapter 4: the edge (Neptune) ---------- */
function buildNeptune() {
  const group = new THREE.Group();
  scene.add(group);
  groups.neptune = group;
  const nep = new THREE.Mesh(
    new THREE.SphereGeometry(5, 64, 48),
    new THREE.MeshStandardMaterial({ map: planetTex({ stops: [[0, '#0a1e5a'], [0.5, '#2f6fe0'], [1, '#9fd4ff']], bands: 6, turb: 0.7, spot: { u: 0.6, v: 0.42, r: 0.06, val: 0.08 } }), roughness: 0.7, emissive: 0x041640, emissiveIntensity: 0.4 })
  );
  nep.position.copy(PLANETS.neptune.pos);
  group.add(nep);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowSprite('rgba(120,190,255,0.22)', 'rgba(40,120,255,0.1)'), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
  glow.scale.set(17, 17, 1);
  glow.position.copy(nep.position);
  group.add(glow);
  const nepLight = new THREE.PointLight(0x4fb4ff, 0, 80, 1.2);
  nepLight.position.set(4, 6, -405);
  group.add(nepLight);

  // faint ring of blue voxels around it
  const N = 220;
  const bits = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 1.3, 2.2) }), N);
  const d = new THREE.Object3D();
  const data = [];
  for (let i = 0; i < N; i++) data.push({ a: rr(0, 6.28), r: rr(8, 10), y: rr(-0.4, 0.4), s: rr(0.06, 0.2) });
  group.add(bits);

  animated.push((t, dt, p) => {
    if (!group.visible) return;
    nep.rotation.y += dt * 0.08;
    nepLight.intensity = smooth(0.84, 0.95, p) * 40;
    data.forEach((b, i) => {
      const a = b.a + t * 0.12;
      d.position.set(nep.position.x + Math.cos(a) * b.r, nep.position.y + b.y + Math.sin(a) * b.r * 0.22, nep.position.z + Math.sin(a) * b.r);
      d.rotation.set(t, t, 0);
      d.scale.setScalar(b.s);
      d.updateMatrix();
      bits.setMatrixAt(i, d.matrix);
    });
    bits.instanceMatrix.needsUpdate = true;
  });
}

/* ---------- Chapter 4: Uranus ---------- */
function buildUranus() {
  const group = new THREE.Group();
  scene.add(group);
  groups.uranus = group;
  const tilt = new THREE.Group();
  tilt.position.copy(PLANETS.uranus.pos);
  tilt.rotation.set(0.25, 0, THREE.MathUtils.degToRad(98));   // lying on its side
  group.add(tilt);
  const body = new THREE.Mesh(
    new THREE.SphereGeometry(PLANETS.uranus.r, 64, 48),
    new THREE.MeshStandardMaterial({ map: planetTex({ stops: [[0, '#5fb9c4'], [0.5, '#9fe0e6'], [1, '#d4f6f6']], bands: 5, turb: 0.3, polar: 0.06 }), roughness: 0.75, emissive: 0x0a3a44, emissiveIntensity: 0.5 })
  );
  tilt.add(body);
  // faint narrow rings
  const ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.7, 1.1, 1.3), side: THREE.DoubleSide, transparent: true, opacity: 0.35, depthWrite: false });
  [[5.4, 5.48], [5.9, 6.05], [6.5, 6.56]].forEach(([a, b]) => {
    const ring = new THREE.Mesh(new THREE.RingGeometry(a, b, 128), ringMat);
    ring.rotation.x = Math.PI / 2;
    tilt.add(ring);
  });
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowSprite('rgba(150,240,240,0.25)', 'rgba(60,180,200,0.1)'), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
  glow.scale.set(13, 13, 1);
  glow.position.copy(PLANETS.uranus.pos);
  group.add(glow);
  animated.push((t, dt) => { if (group.visible) body.rotation.y += dt * 0.15; });
}

/* =========================================================
   CAMERA PATH  (progress p → position)
   ========================================================= */
// Keyframes: { p, cam, look }. Built from PLANETS so the camera stops at each
// planet with the planet on the left (landscape) or at the top (portrait).
let CAM_KEYS = [];
const V = (x, y, z) => new THREE.Vector3(x, y, z);
function planetKeys(pl, portrait) {
  const out = [];
  const pad = 0.012;
  [[pl.p0 + pad, 1.07], [pl.p1 - pad, 0.93]].forEach(([p, k]) => {
    const D = pl.d * k * (portrait ? 1.35 : 1);
    const cam = portrait
      ? V(pl.pos.x, pl.pos.y + pl.r * 0.15, pl.pos.z + D)
      : V(pl.pos.x + D * 0.18, pl.pos.y + pl.r * 0.25, pl.pos.z + D);
    const look = portrait
      ? V(pl.pos.x, pl.pos.y - D * 0.3, pl.pos.z)
      : V(pl.pos.x + D * 0.5, pl.pos.y, pl.pos.z);
    out.push({ p, cam, look });
  });
  return out;
}
function buildCamKeys() {
  const portrait = window.innerWidth < window.innerHeight;
  const P = PLANETS;
  const k = [
    { p: 0.0,   cam: V(0, 1.2, 12),   look: V(0, 3.2, -24) },
    { p: 0.05,  cam: V(0, 1.5, -12),  look: V(0, 2, -45) },
    { p: 0.09,  cam: V(3, 2.6, -42),  look: V(-4, 1, -100) },
    { p: 0.122, cam: V(3.5, 2.2, -52), look: V(-4.5, 1, -105) },
    ...planetKeys(P.mercury, portrait),
    ...planetKeys(P.venus, portrait),
    ...planetKeys(P.earth, portrait),
    ...planetKeys(P.mars, portrait),
    { p: 0.37,  cam: V(2, 2, -158),   look: V(4, 2, -210) },
    { p: 0.425, cam: V(-1, 1.5, -190), look: V(portrait ? 7 : 4, 2, -218) },
    { p: 0.475, cam: V(2, 2.5, -232), look: V(0, 3, -290) },
    { p: 0.505, cam: V(5, 4, -248),   look: V(-4, 2.5, -305) },
    { p: 0.537, cam: V(5, 4, -253),   look: V(-4, 2.5, -308) },
    ...planetKeys(P.jupiter, portrait),
    ...planetKeys(P.saturn, portrait),
    { p: 0.735, cam: V(6, 4, -350),   look: V(-3, 1.5, -405) },
    { p: 0.767, cam: V(5.5, 3.6, -356), look: V(-3, 1.5, -410) },
    ...planetKeys(P.uranus, portrait),
    ...planetKeys(P.neptune, portrait),
  ];
  k[k.length - 1].p = 1.0;
  CAM_KEYS = k;
}
function camAt(p, outCam, outLook) {
  p = clamp(p, 0, 1);
  let i = 0;
  while (i < CAM_KEYS.length - 2 && p > CAM_KEYS[i + 1].p) i++;
  const a = CAM_KEYS[i], b = CAM_KEYS[i + 1];
  const t = clamp((p - a.p) / (b.p - a.p));
  const e = (1 - Math.cos(Math.PI * t)) / 2;
  outCam.lerpVectors(a.cam, b.cam, e);
  outLook.lerpVectors(a.look, b.look, e);
}

/* =========================================================
   UI: overlays, nav, progress
   ========================================================= */
const panels = [...document.querySelectorAll('.panel')].map((el) => {
  const [a, b] = el.dataset.range.split(',').map(Number);
  return { el, a, b };
});
const progressFill = document.getElementById('progress-fill');
const distanceEl = document.getElementById('distance');
const pills = [...document.querySelectorAll('.nav .pill[data-jump]')];
const heroTitle = document.getElementById('hero-title');
heroTitle.innerHTML = [...heroTitle.textContent].map((ch, i) => `<span class="ch" style="animation-delay:${0.25 + i * 0.05}s">${ch === ' ' ? '&nbsp;' : ch}</span>`).join('');

function maxScroll() { return document.documentElement.scrollHeight - window.innerHeight; }
document.querySelectorAll('[data-jump]').forEach((el) => el.addEventListener('click', (e) => {
  e.preventDefault();
  window.scrollTo({ top: Number(el.dataset.jump) * maxScroll(), behavior: 'smooth' });
  document.querySelector('.nav').classList.remove('open');
}));
document.getElementById('menu-btn').addEventListener('click', () => document.querySelector('.nav').classList.toggle('open'));

// planet index (bottom-left)
const planetIndex = document.getElementById('planet-index');
const indexLinks = [...planetIndex.querySelectorAll('a')].map((el) => ({ el, pl: PLANETS[el.dataset.target] }));
indexLinks.forEach(({ el, pl }) => el.addEventListener('click', (e) => {
  e.preventDefault();
  window.scrollTo({ top: (pl.p0 + 0.02) * maxScroll(), behavior: 'smooth' });
}));

// real distance from the Sun shown on the right rail
const AU_KEYS = [[0, 0], [0.09, 0.15], ...Object.values(PLANETS).map((pl) => [(pl.p0 + pl.p1) / 2, pl.au]), [1, 30.07]]
  .sort((x, y) => x[0] - y[0]);
AU_KEYS.splice(AU_KEYS.findIndex((k) => k[1] === 5.2), 0, [0.42, 2.7]);   // asteroid belt
function auAt(p) {
  for (let i = 0; i < AU_KEYS.length - 1; i++) {
    const [p0, a0] = AU_KEYS[i], [p1, a1] = AU_KEYS[i + 1];
    if (p <= p1) return a0 + (a1 - a0) * clamp((p - p0) / (p1 - p0));
  }
  return 30.07;
}

const FADE = 0.014;
function updateUI(p) {
  for (const { el, a, b } of panels) {
    const fin = a <= 0 ? 1 : smooth(a - FADE / 2, a + FADE / 2, p);
    const fout = b >= 1 ? 1 : 1 - smooth(b - FADE / 2, b + FADE / 2, p);
    const o = Math.min(fin, fout);
    el.style.opacity = o.toFixed(3);
    el.style.visibility = o > 0.001 ? 'visible' : 'hidden';
    const shift = (1 - o) * (p < (a + b) / 2 ? 30 : -30);
    const inner = el.querySelector('.panel-inner');
    if (inner) inner.style.translate = `0 ${shift}px`;
  }
  progressFill.style.height = `${(p * 100).toFixed(1)}%`;
  distanceEl.textContent = `${auAt(p).toFixed(2)} AU`;
  let best = 0;
  pills.forEach((el, i) => { if (p + 0.005 >= Number(el.dataset.jump)) best = i; });
  pills.forEach((el, i) => el.classList.toggle('active', i === best));
  indexLinks.forEach(({ el, pl }) => {
    el.classList.toggle('active', p >= pl.p0 && p < pl.p1 + (pl.p1 >= 1 ? 1 : 0));
    el.classList.toggle('passed', p >= pl.p1 && pl.p1 < 1);
  });
  planetIndex.classList.toggle('show', p > 0.12);
  document.body.classList.toggle('phase-blue', p > 0.78);
}

/* =========================================================
   LOOP
   ========================================================= */
const mouse = new THREE.Vector2();
const mouseS = new THREE.Vector2();
window.addEventListener('pointermove', (e) => {
  mouse.set((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
});

let progress = 0;
let target = 0;
function readScroll() { const m = maxScroll(); target = m > 0 ? clamp(window.scrollY / m) : 0; }
window.addEventListener('scroll', readScroll, { passive: true });

const camPos = new THREE.Vector3();
const lookPos = new THREE.Vector3();
const lookSmooth = new THREE.Vector3(0, 2, -24);
const tmpColor = new THREE.Color();
const clock = new THREE.Clock();
let prevX = 0;

function cull() {
  const z = camera.position.z;
  const vis = (g, near, far) => { if (g) g.visible = z < near && z > far; };
  vis(groups.sun, 40, -60);
  vis(groups.rocky, -25, -150);
  vis(groups.belt, -120, -285);
  vis(groups.giants, -215, -372);
  vis(groups.uranus, -300, -520);
  vis(groups.neptune, -300, -520);
}

function tick() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  progress += (target - progress) * (1 - Math.exp(-dt * 4.5));
  const p = progress;

  // camera
  camAt(p, camPos, lookPos);
  mouseS.lerp(mouse, 1 - Math.exp(-dt * 3));
  camera.position.set(camPos.x + mouseS.x * 0.9, camPos.y - mouseS.y * 0.5 + Math.sin(t * 0.6) * 0.12, camPos.z);
  lookSmooth.lerp(lookPos, 1 - Math.exp(-dt * 8));
  camera.lookAt(lookSmooth);
  const vx = (camPos.x - prevX) / Math.max(dt, 1e-3);
  prevX = camPos.x;
  camera.rotation.z += clamp(-vx * 0.004, -0.08, 0.08);
  camLight.position.copy(camera.position).add(new THREE.Vector3(0, 4, 3));

  // red → blue at the edge of the system
  const blue = smooth(0.72, 0.86, p);
  tmpColor.copy(FOG_RED).lerp(FOG_BLUE, blue);
  scene.fog.color.copy(tmpColor);
  scene.background.copy(tmpColor);
  scene.fog.density = 0.016 + (1 - smooth(0.02, 0.09, p)) * 0.022 - blue * 0.007;
  tmpColor.copy(RED).lerp(BLUE, blue);
  towerMat.emissive.copy(tmpColor);
  towerMat.color.setRGB(0.42, 0.11, 0.08).lerp(new THREE.Color(0.1, 0.25, 0.55), blue);
  towerMat.emissiveIntensity = 1.0 - blue * 0.55;
  groundMat.emissive.copy(tmpColor);
  groups.pipeMat.color.copy(tmpColor).multiplyScalar(2.2);
  camLight.color.copy(tmpColor);
  for (const s of streaks.items) s.material.color.copy(tmpColor).multiplyScalar(2.6).addScalar(0.3);

  cull();
  for (const fn of animated) fn(t, dt, p);

  updateUI(p);
  composer.render();
  requestAnimationFrame(tick);
}

function onResize() {
  const w = window.innerWidth, h = window.innerHeight;
  camera.aspect = w / h;
  camera.fov = w < h ? 70 : 55;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);
  buildCamKeys();
  bloom.resolution.set(w * (isMobile ? 0.5 : 1), h * (isMobile ? 0.5 : 1));
  readScroll();
}
window.addEventListener('resize', onResize);

/* =========================================================
   BOOT — build step by step so the loader can breathe
   ========================================================= */
const steps = [buildStars, buildSun, buildCorridor, buildStreaks, buildRocky, buildBelt, buildGiants, buildUranus, buildNeptune];
async function boot() {
  setLoad(4);
  try { await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 2500))]); } catch (_) { /* ignore */ }
  for (let i = 0; i < steps.length; i++) {
    steps[i]();
    setLoad(10 + ((i + 1) / steps.length) * 80);
    await new Promise((r) => requestAnimationFrame(r));
  }
  onResize();
  readScroll();
  progress = target;
  renderer.compile(scene, camera);
  setLoad(100);
  tick();
  setTimeout(() => {
    document.getElementById('loader').classList.add('done');
    document.body.classList.remove('is-loading');
    heroTitle.classList.add('in');
  }, 350);
}
boot();
