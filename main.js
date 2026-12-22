import * as THREE from 'three';
import { upload } from '@vercel/blob/client';
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp01 = (x) => Math.min(Math.max(x, 0), 1);
const easeOutBack = (x) => { const c1 = 1.1, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
const easeInOut = (x) => x * x * (3 - 2 * x);
const $ = (id) => document.getElementById(id);
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

document.body.style.cssText += ';touch-action:manipulation;user-select:none;-webkit-user-select:none';

/* shared finale state */
let finaleStarted = false, bitmap = null, layers = null;
let phrases = [], person = '', finalMsg = '', uploadedUrl = '';
let photoShown = false, photoT0 = 0, mx = 0, my = 0, lastPtr = -99, DPR = 1;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 100);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
document.body.appendChild(renderer.domElement);

function fit() {
  const aspect = innerWidth / innerHeight;
  camera.aspect = aspect;
  camera.position.set(0, 1.4, Math.max(11.5, 7.4 / aspect));
  camera.lookAt(0, -0.4, 0);
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
}
fit();
addEventListener('resize', fit);

scene.add(new THREE.AmbientLight(0xffffff, 0.55));
const key = new THREE.DirectionalLight(0xffffff, 1.05);
key.position.set(4, 7, 8);
scene.add(key);
const rim = new THREE.DirectionalLight(0xffb3d6, 0.45);
rim.position.set(-6, 2, -5);
scene.add(rim);

/* ---------------- UI text ---------------- */
const ui = document.createElement('div');
ui.style.cssText = 'position:fixed;left:0;right:0;bottom:7%;text-align:center;color:#ffd1e6;font:500 18px/1.4 system-ui,sans-serif;letter-spacing:.08em;opacity:0;transition:opacity .9s;pointer-events:none;text-shadow:0 0 14px #ff5fae;padding:0 20px';
document.body.appendChild(ui);
function say(t) {
  ui.style.opacity = 0;
  setTimeout(() => { ui.textContent = t; ui.style.opacity = 1; }, 400);
}

/* ---------------- textures ---------------- */
function lancePath(x, w, h) {
  const m = w / 2;
  x.beginPath();
  x.moveTo(m, h * 0.985);
  x.bezierCurveTo(w * 0.27, h * 0.86, 0, h * 0.64, w * 0.024, h * 0.45);
  x.bezierCurveTo(w * 0.055, h * 0.25, w * 0.35, h * 0.1, m, h * 0.012);
  x.bezierCurveTo(w * 0.65, h * 0.1, w * 0.945, h * 0.25, w * 0.976, h * 0.45);
  x.bezierCurveTo(w, h * 0.64, w * 0.73, h * 0.86, m, h * 0.985);
  x.closePath();
}

function makePetalTexture() {
  const W = 256, H = 512;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d');
  lancePath(x, W, H);
  x.save(); x.clip();
  x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
  const rg = x.createRadialGradient(128, 300, 8, 128, 300, 210);
  rg.addColorStop(0, '#ff1f84'); rg.addColorStop(0.45, '#ff5fae');
  rg.addColorStop(0.8, 'rgba(255,170,215,0.55)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = rg; x.fillRect(0, 0, W, H);
  const lg = x.createLinearGradient(0, 512, 0, 380);
  lg.addColorStop(0, 'rgba(210,235,120,1)'); lg.addColorStop(1, 'rgba(210,235,120,0)');
  x.fillStyle = lg; x.fillRect(0, 380, W, 132);
  x.strokeStyle = 'rgba(190,0,95,0.55)'; x.lineWidth = 5;
  x.beginPath(); x.moveTo(128, 505); x.lineTo(128, 80); x.stroke();
  x.strokeStyle = 'rgba(255,255,255,0.35)'; x.lineWidth = 2;
  for (const off of [-26, 26]) { x.beginPath(); x.moveTo(128, 480); x.quadraticCurveTo(128 + off * 1.2, 300, 128 + off * 0.5, 120); x.stroke(); }
  for (let i = 0; i < 120; i++) {
    const y = rnd(170, 450), spread = 18 + (450 - y) * 0.1 + 28;
    x.fillStyle = `rgba(150,0,70,${rnd(0.45, 0.9)})`;
    x.beginPath(); x.arc(128 + rnd(-spread, spread), y, rnd(1.3, 3.6), 0, 7); x.fill();
  }
  const tg = x.createLinearGradient(0, 0, 0, 120);
  tg.addColorStop(0, 'rgba(255,255,255,0.95)'); tg.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = tg; x.fillRect(0, 0, W, 120);
  x.restore();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

function makeLeafTexture() {
  const W = 128, H = 384;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d');
  lancePath(x, W, H);
  x.save(); x.clip();
  const g = x.createLinearGradient(0, H, 0, 0);
  g.addColorStop(0, '#1f6b34'); g.addColorStop(1, '#4cae5c');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.strokeStyle = 'rgba(210,255,200,0.55)'; x.lineWidth = 3;
  x.beginPath(); x.moveTo(64, H * 0.97); x.lineTo(64, H * 0.06); x.stroke();
  x.strokeStyle = 'rgba(210,255,200,0.2)'; x.lineWidth = 1.5;
  for (let i = 0; i < 12; i++) {
    const y = H * (0.9 - i * 0.07);
    x.beginPath(); x.moveTo(64, y); x.lineTo(14, y - 40); x.moveTo(64, y); x.lineTo(114, y - 40); x.stroke();
  }
  x.restore();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeWingTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  const path = () => {
    x.beginPath(); x.moveTo(2, 128);
    x.bezierCurveTo(30, 40, 120, 0, 240, 16);
    x.bezierCurveTo(252, 70, 222, 120, 150, 136);
    x.bezierCurveTo(218, 158, 222, 226, 150, 244);
    x.bezierCurveTo(80, 254, 20, 206, 2, 142);
    x.closePath();
  };
  path(); x.save(); x.clip();
  const g = x.createLinearGradient(0, 0, 250, 0);
  g.addColorStop(0, '#0630a8'); g.addColorStop(0.45, '#1670f0'); g.addColorStop(1, '#4fd2ff');
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  const rg = x.createRadialGradient(100, 90, 5, 100, 90, 120);
  rg.addColorStop(0, 'rgba(190,245,255,0.6)'); rg.addColorStop(1, 'rgba(190,245,255,0)');
  x.fillStyle = rg; x.fillRect(0, 0, 256, 256);
  x.strokeStyle = 'rgba(0,20,90,0.45)'; x.lineWidth = 1.6;
  for (const [ex, ey] of [[240, 24], [238, 72], [212, 114], [205, 172], [150, 238], [90, 228]]) {
    x.beginPath(); x.moveTo(6, 134); x.lineTo(ex, ey); x.stroke();
  }
  path(); x.lineWidth = 26; x.strokeStyle = '#05060f'; x.stroke();
  x.fillStyle = '#fff';
  for (const [dx, dy, r] of [[228, 34, 4], [236, 62, 3.5], [226, 92, 3.5], [206, 118, 3], [214, 172, 3.5], [206, 202, 3.5], [180, 228, 3.2], [140, 238, 3]]) {
    x.beginPath(); x.arc(dx, dy, r, 0, 7); x.fill();
  }
  x.restore();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* ---------------- lily ---------------- */
function makePetalGeo(len, width, curl) {
  const g = new THREE.PlaneGeometry(width, len, 8, 18);
  g.translate(0, len / 2, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) / len, e = p.getX(i) / (width / 2);
    p.setZ(i, curl * t * t * t * len + 0.05 * len * t * t
      - 0.22 * width * e * e * (0.3 + 0.7 * t)
      + 0.03 * Math.sin(t * 11) * Math.abs(e));
  }
  g.computeVertexNormals();
  return g;
}

const petalTex = makePetalTexture();
const petalMats = [0.82, 0.9, 1].map((s) => new THREE.MeshLambertMaterial({
  map: petalTex, color: new THREE.Color(s, s, s), side: THREE.DoubleSide, alphaTest: 0.5,
}));
const outerGeo = makePetalGeo(0.95, 0.62, 0.6);
const innerGeo = makePetalGeo(0.9, 0.72, 0.65);

const filGeo = new THREE.CylinderGeometry(0.007, 0.01, 0.6, 5).translate(0, 0.3, 0);
const antherGeo = new THREE.SphereGeometry(0.035, 10, 10).scale(1, 2.6, 1).translate(0, 0.6, 0);
const pistilGeo = new THREE.CylinderGeometry(0.01, 0.014, 0.7, 5).translate(0, 0.35, 0);
const stigmaGeo = new THREE.SphereGeometry(0.03, 10, 10).translate(0, 0.7, 0);
const filMat = new THREE.MeshLambertMaterial({ color: 0xeee8b8 });
const antherMats = [0xb83a0c, 0xcf4510, 0x9c2f08].map((c) => new THREE.MeshLambertMaterial({ color: c }));
const stigmaMat = new THREE.MeshLambertMaterial({ color: 0xa9d98a });

function makeLily(openness) {
  const group = new THREE.Group();
  const petals = [], arms = [];
  for (let k = 0; k < 6; k++) {
    const outer = k % 2 === 0;
    const pivot = new THREE.Object3D();
    pivot.rotation.y = (k / 6) * Math.PI * 2 + rnd(-0.08, 0.08);
    const mesh = new THREE.Mesh(outer ? outerGeo : innerGeo, petalMats[Math.floor(Math.random() * 3)]);
    mesh.rotation.z = rnd(-0.12, 0.12);
    pivot.add(mesh); group.add(pivot);
    petals.push({ mesh, outer, open: ((outer ? 1.3 : 1.05) + rnd(-0.15, 0.15)) * openness, phase: rnd(0, 6) });
  }
  for (let k = 0; k < 7; k++) {
    const pistil = k === 6;
    const pivot = new THREE.Object3D();
    pivot.rotation.y = (k / 6) * Math.PI * 2 + rnd(-0.25, 0.25);
    const arm = new THREE.Object3D();
    arm.add(new THREE.Mesh(pistil ? pistilGeo : filGeo, filMat));
    const tip = new THREE.Mesh(pistil ? stigmaGeo : antherGeo, pistil ? stigmaMat : antherMats[k % 3]);
    if (!pistil) tip.rotation.z = rnd(-0.5, 0.5);
    arm.add(tip); pivot.add(arm); group.add(pivot);
    arms.push({ arm, open: pistil ? 0.1 : 0.2 + rnd(0, 0.22) });
  }
  return { group, petals, arms };
}

/* ---------------- bouquet ---------------- */
const bouquet = new THREE.Group();
scene.add(bouquet);
const base = new THREE.Group(); // wrapper, ribbon, leaves, buds
bouquet.add(base);

const centre = new THREE.Vector3(0, -0.4, 0);
const up = new THREE.Vector3(0, 1, 0);
const COUNT = 26, MAX_POLAR = 1.45, GOLDEN = Math.PI * (3 - Math.sqrt(5));
const lilies = [];
for (let i = 0; i < COUNT; i++) {
  const cosP = 1 - ((i + 0.5) / COUNT) * (1 - Math.cos(MAX_POLAR));
  const polar = Math.acos(cosP), az = i * GOLDEN;
  const dir = new THREE.Vector3(Math.sin(polar) * Math.cos(az), cosP, Math.sin(polar) * Math.sin(az));
  const lily = makeLily(rnd(0.85, 1.08));
  lily.group.position.copy(centre).addScaledVector(dir, rnd(1.75, 2.45) + (polar > 1 ? 0.15 : 0));
  lily.group.quaternion.setFromUnitVectors(up, dir);
  lily.group.rotateX(rnd(-0.28, 0.28));
  lily.group.rotateZ(rnd(-0.28, 0.28));
  lily.group.rotateY(rnd(0, Math.PI * 2));
  lily.baseScale = rnd(0.8, 1.0);
  lily.delay = (polar / MAX_POLAR) * 0.4 + rnd(0, 0.2);
  bouquet.add(lily.group);
  lilies.push(lily);
}

// buds on the rim
const budGeo = new THREE.SphereGeometry(0.17, 14, 14).scale(1, 2.8, 1).translate(0, 0.45, 0);
const budMat = new THREE.MeshLambertMaterial({ color: 0xe9b7c9 });
const sepalMat = new THREE.MeshLambertMaterial({ color: 0x9fcf8a });
for (let i = 0; i < 10; i++) {
  const a = (i / 10) * Math.PI * 2 + rnd(-0.2, 0.2), polar = rnd(1.3, 1.7);
  const dir = new THREE.Vector3(Math.sin(polar) * Math.cos(a), Math.cos(polar), Math.sin(polar) * Math.sin(a));
  const bud = new THREE.Group();
  bud.add(new THREE.Mesh(budGeo, budMat));
  const sepal = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.35, 8).translate(0, 0.15, 0), sepalMat);
  bud.add(sepal);
  bud.position.copy(centre).addScaledVector(dir, 2.15);
  bud.quaternion.setFromUnitVectors(up, dir);
  bud.rotateX(rnd(-0.2, 0.2));
  base.add(bud);
}

// leaves
const leafMat = new THREE.MeshLambertMaterial({ map: makeLeafTexture(), side: THREE.DoubleSide, alphaTest: 0.5 });
const leafGeo = makePetalGeo(2.0, 0.6, 0.5);
for (let i = 0; i < 18; i++) {
  const a = (i / 18) * Math.PI * 2 + rnd(-0.15, 0.15);
  const pivot = new THREE.Object3D();
  pivot.position.set(Math.cos(a) * 1.85, -0.4, Math.sin(a) * 1.85);
  pivot.rotation.y = Math.PI / 2 - a;
  const leaf = new THREE.Mesh(leafGeo, leafMat);
  leaf.rotation.x = rnd(1.05, 1.45);
  pivot.add(leaf); base.add(pivot);
}

// pleated satin wrapper
const wrapGeo = new THREE.CylinderGeometry(2.0, 0.25, 3.1, 200, 24, true);
const wp = wrapGeo.attributes.position;
const wcol = new Float32Array(wp.count * 3);
for (let i = 0; i < wp.count; i++) {
  const x = wp.getX(i), y = wp.getY(i), z = wp.getZ(i);
  const h = (y + 1.55) / 3.1;
  const ang = Math.atan2(z, x);
  const pleat = Math.sin(ang * 18) * 0.5 + Math.sin(ang * 7 + 1.3) * 0.2;
  const f = 1 + (0.02 + 0.05 * h) * pleat;
  wp.setX(i, x * f); wp.setZ(i, z * f);
  const shade = 0.86 + 0.14 * pleat + 0.08 * h;
  wcol.set([shade, 0.72 * shade, 0.84 * shade], i * 3);
}
wrapGeo.setAttribute('color', new THREE.BufferAttribute(wcol, 3));
wrapGeo.computeVertexNormals();
const wrapper = new THREE.Mesh(wrapGeo, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
wrapper.position.y = -1.85;
base.add(wrapper);

// ribbon + bow
const ribbonMat = new THREE.MeshLambertMaterial({ color: 0xe0457b, side: THREE.DoubleSide });
const RY = -1.6, RR = 0.25 + 1.75 * ((RY + 3.4) / 3.1);
const band = new THREE.Mesh(new THREE.TorusGeometry(RR + 0.06, 0.06, 10, 100), ribbonMat);
band.rotation.x = Math.PI / 2; band.position.y = RY;
base.add(band);
const bow = new THREE.Group();
bow.position.set(0, RY, RR + 0.1);
bow.scale.setScalar(1.4);
for (const s of [-1, 1]) {
  const loop = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.045, 8, 28), ribbonMat);
  loop.scale.set(1.3, 1, 0.6); loop.position.x = s * 0.24; loop.rotation.z = s * 0.35;
  bow.add(loop);
  const tail = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.7), ribbonMat);
  tail.position.set(s * 0.12, -0.38, 0); tail.rotation.z = s * 0.25;
  bow.add(tail);
}
bow.add(new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 12), ribbonMat));
base.add(bow);

/* ---------------- butterfly ---------------- */
const wingMat = new THREE.MeshBasicMaterial({ map: makeWingTexture(), transparent: true, alphaTest: 0.08, side: THREE.DoubleSide });
const wingGeo = new THREE.PlaneGeometry(1, 1).translate(0.5, 0, 0);
const butterfly = new THREE.Group();
butterfly.add(new THREE.Mesh(
  new THREE.CapsuleGeometry(0.035, 0.45, 4, 8),
  new THREE.MeshBasicMaterial({ color: 0x0a0a14 })
));
const wings = [];
for (const s of [1, -1]) {
  const pivot = new THREE.Group();
  const mesh = new THREE.Mesh(wingGeo, wingMat);
  mesh.scale.set(0.9 * s, 0.9, 1);
  pivot.add(mesh); butterfly.add(pivot);
  wings.push({ pivot, s });
}
butterfly.scale.setScalar(0);
scene.add(butterfly);
const flyPos = (t) => new THREE.Vector3(
  2.9 * Math.cos(0.55 * t) + 0.5 * Math.sin(1.7 * t),
  2.4 + 0.8 * Math.sin(0.8 * t) + 0.25 * Math.sin(2.3 * t),
  3 + 1.3 * Math.sin(0.55 * t)
);

/* ---------------- sparkle dust ---------------- */
const SP = 300, sp = new Float32Array(SP * 3);
for (let i = 0; i < SP; i++) sp.set([rnd(-5, 5), rnd(-4, 5), rnd(-3, 4)], i * 3);
const sparkGeo = new THREE.BufferGeometry();
sparkGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
const sparkles = new THREE.Points(sparkGeo, new THREE.PointsMaterial({
  color: 0xffffff, size: 0.05, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false,
}));
scene.add(sparkles);

/* ---------------- burst ---------------- */
let state = 'bloom'; // bloom -> ready -> burst -> done
let burstT0 = 0;
const flyers = [];

function burst(now) {
  state = 'burst';
  burstT0 = now;
  ui.style.opacity = 0;
  scene.updateMatrixWorld(true);

  for (const l of lilies) {
    scene.attach(l.group);
    const dir = l.group.position.clone().sub(centre).normalize();
    flyers.push({
      obj: l.group, s0: l.group.scale.x, age: 0, wait: rnd(0, 0.25), life: rnd(4.2, 5.4),
      v: dir.multiplyScalar(rnd(3, 6)).add(new THREE.Vector3(rnd(-1, 1), rnd(1, 3.5), rnd(2.5, 6.5))),
      spin: new THREE.Vector3(rnd(-1.8, 1.8), rnd(-1.8, 1.8), rnd(-1.8, 1.8)),
      gravity: 0.9, drag: 0.35, flutter: false,
    });
  }
  for (let i = 0; i < 170; i++) {
    const m = new THREE.Mesh(i % 2 ? outerGeo : innerGeo, petalMats[i % 3]);
    const s = rnd(0.5, 0.9);
    const dir = new THREE.Vector3().randomDirection();
    dir.y = Math.abs(dir.y) * 0.6 + 0.2; dir.normalize();
    m.position.copy(centre).addScaledVector(dir, rnd(0.8, 2.2));
    m.rotation.set(rnd(0, 6), rnd(0, 6), rnd(0, 6));
    m.scale.setScalar(s); m.visible = false;
    scene.add(m);
    flyers.push({
      obj: m, s0: s, age: 0, wait: rnd(0, 0.7), life: rnd(3.5, 6),
      v: dir.clone().multiplyScalar(rnd(2, 5)).add(new THREE.Vector3(0, rnd(0.5, 2), rnd(1.5, 6))),
      spin: new THREE.Vector3(rnd(-3, 3), rnd(-3, 3), rnd(-3, 3)),
      gravity: 1.4, drag: 0.8, flutter: true, ph: rnd(0, 6),
    });
  }
  scene.attach(base);
  flyers.push({
    obj: base, s0: 1, age: 0, wait: 0.1, life: 2.2,
    v: new THREE.Vector3(0, -2, 2), spin: new THREE.Vector3(0.3, 0.2, 0.4),
    gravity: 3, drag: 0, flutter: false,
  });
}

// double tap / double click
let lastTap = 0, lx = 0, ly = 0;
addEventListener('pointerup', (e) => {
  const n = performance.now();
  if (n - lastTap < 350 && Math.hypot(e.clientX - lx, e.clientY - ly) < 50) {
    lastTap = 0;
    if (state === 'ready') burst(n / 1000);
  } else { lastTap = n; lx = e.clientX; ly = e.clientY; }
});

/* ---------------- animation ---------------- */
let start = Number.MAX_SAFE_INTEGER;
const DURATION = 4;
let last = performance.now();

renderer.setAnimationLoop(() => {
  const nowMs = performance.now();
  const now = nowMs / 1000;
  const dt = Math.min((nowMs - last) / 1000, 0.05);
  last = nowMs;
  const time = (nowMs - start) / 1000;

  if (state === 'bloom' && time > DURATION + 0.6) { state = 'ready'; say('double tap ✨'); }

  // lily bloom + gentle sway
  for (const l of lilies) {
    const p = clamp01((time / DURATION - l.delay) / 0.5);
    if (state === 'bloom' || state === 'ready') l.group.scale.setScalar(l.baseScale * (0.82 + 0.18 * easeInOut(p)));
    for (const pt of l.petals) {
      const pp = easeOutBack(clamp01((p - (pt.outer ? 0 : 0.14)) / 0.86));
      const sway = Math.sin(now * 1.3 + pt.phase) * 0.03 * clamp01(p);
      pt.mesh.rotation.x = 0.08 + (pt.open - 0.08) * pp + sway;
    }
    const ap = easeInOut(clamp01((p - 0.35) / 0.65));
    for (const a of l.arms) a.arm.rotation.x = 0.04 + (a.open - 0.04) * ap;
  }

  if (state === 'bloom' || state === 'ready') {
    bouquet.rotation.y = Math.sin(now / 2.6) * 0.45;
    bouquet.position.y = Math.sin(now * 1.1) * 0.03;
  }

  // flying things after burst
  if (state === 'burst') {
    if (!finaleStarted && now - burstT0 > 2.4) { finaleStarted = true; showFinale(); }
    let alive = 0;
    for (const f of flyers) {
      f.age += dt;
      const a = f.age - f.wait;
      if (a < 0) continue;
      f.obj.visible = true;
      f.v.multiplyScalar(1 - f.drag * dt);
      f.v.y -= f.gravity * dt;
      if (f.flutter) { f.v.x += Math.sin(a * 3 + f.ph) * 2 * dt; f.v.z += Math.cos(a * 2.3 + f.ph) * 1.2 * dt; }
      f.obj.position.addScaledVector(f.v, dt);
      f.obj.rotation.x += f.spin.x * dt;
      f.obj.rotation.y += f.spin.y * dt;
      f.obj.rotation.z += f.spin.z * dt;
      const fade = easeInOut(clamp01((f.life - a) / 1.0));
      const grow = f.obj === base ? 1 : easeOutBack(clamp01(a / 0.3));
      f.obj.scale.setScalar(Math.max(f.s0 * fade * Math.min(grow, 1.15), 0.0001));
      if (a < f.life) alive++;
    }
    sparkles.rotation.y += dt * 0.5;
    if (alive === 0) {
      for (const f of flyers) scene.remove(f.obj);
      flyers.length = 0;
      state = 'done';
    }
  }

  // butterfly
  const appear = easeInOut(clamp01((time - 3) / 1.2));
  const away = state === 'burst' || state === 'done' ? clamp01((now - burstT0) / 1.6) : 0;
  butterfly.scale.setScalar(appear * (1 - away));
  const pos = flyPos(now);
  pos.y += away * away * 7;
  butterfly.position.copy(pos);
  const ahead = flyPos(now + 0.05);
  butterfly.rotation.set(-0.35, Math.sin(now * 0.8) * 0.35, -(ahead.x - pos.x) * 3);
  const flap = 0.55 + 0.6 * Math.sin(now * (15 + 3 * Math.sin(now * 0.5)));
  for (const w of wings) w.pivot.rotation.y = flap * w.s;

  sparkles.material.opacity = 0.5 + 0.25 * Math.sin(now * 2);
  renderer.render(scene, camera);
});

/* ================= start form + word-photo finale ================= */
$('photo').addEventListener('change', async (e) => {
  const f = e.target.files[0];
  if (!f) return;
  try { bitmap = await createImageBitmap(f, { imageOrientation: 'from-image' }); }
  catch { bitmap = await createImageBitmap(f); }
  $('photoLabel').textContent = '✓ ' + f.name;
   uploadedUrl = '';
});

$('go').addEventListener('click', () => {
  phrases = $('wish').value.split(',').map((s) => s.trim()).filter(Boolean);
  if (!phrases.length) phrases = ['Happy Birthday'];
  person = $('name').value.trim();
  finalMsg = $('msg').value.trim() || phrases[0];
  $('intro').classList.add('hide');
  start = performance.now() + 900;
  if (bitmap) setTimeout(buildLayers, 300);
});
$('again').addEventListener('click', () => location.reload());

const wc = document.createElement('canvas');
wc.id = 'wordphoto';
document.body.appendChild(wc);
const wctx = wc.getContext('2d');
const tmp = document.createElement('canvas');
const tctx = tmp.getContext('2d');

function buildLayers() {
  const W = innerWidth, H = innerHeight;
  DPR = Math.min(devicePixelRatio || 1, 2);
  const cw = Math.floor(W * DPR), ch = Math.floor(H * DPR);
  wc.width = tmp.width = cw; wc.height = tmp.height = ch;
  wc.style.width = W + 'px'; wc.style.height = H + 'px';

  // fit the photo
  const sc = Math.min((cw * 0.94) / bitmap.width, (ch * 0.8) / bitmap.height);
  const rw = Math.floor(bitmap.width * sc), rh = Math.floor(bitmap.height * sc);
  const rx = Math.floor((cw - rw) / 2), ry = Math.floor((ch * 0.9 - rh) / 2);

  const s = document.createElement('canvas'); s.width = rw; s.height = rh;
  const sx = s.getContext('2d', { willReadFrequently: true });
  sx.drawImage(bitmap, 0, 0, rw, rh);
  const px = sx.getImageData(0, 0, rw, rh).data;

  // auto-levels so the face has strong contrast
  const hist = new Uint32Array(256);
  for (let i = 0; i < px.length; i += 4) hist[(0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]) | 0]++;
  const total = rw * rh;
  let acc = 0, lo = 0, hi = 255;
  for (let i = 0; i < 256; i++) { acc += hist[i]; if (acc > total * 0.03) { lo = i; break; } }
  acc = 0;
  for (let i = 255; i >= 0; i--) { acc += hist[i]; if (acc > total * 0.01) { hi = i; break; } }
  if (hi - lo < 30) { lo = 0; hi = 255; }
  const tone = (v) => { let t = Math.min(Math.max((v - lo) / (hi - lo), 0), 1); t = t * t * (3 - 2 * t); return Math.pow(t, 0.95); };

  // letters, one by one, each coloured by the photo pixel under it
  const fs = Math.max(5.5, rh / 150), rowH = fs * 0.95;
  const unit = phrases.map((p) => (person ? p + ' ' + person : p)).join('   ') + '   ';
  const baseC = document.createElement('canvas'); baseC.width = cw; baseC.height = ch;
  const colC = document.createElement('canvas'); colC.width = cw; colC.height = ch;
  const bx = baseC.getContext('2d'), cx = colC.getContext('2d');
  for (const c of [bx, cx]) { c.fillStyle = '#000'; c.fillRect(0, 0, cw, ch); c.font = `700 ${fs}px Arial, sans-serif`; }
  const widths = {};
  const wOf = (c) => widths[c] ?? (widths[c] = bx.measureText(c).width);
  const rows = Math.floor(rh / rowH);

  for (let r = 0; r < rows; r++) {
    const y = r * rowH + fs;
    let x = 0, idx = (r * 7) % unit.length;
    while (x < rw) {
      const chr = unit[idx % unit.length]; idx++;
      const w = wOf(chr);
      if (chr !== ' ') {
        const i = (Math.min(rh - 1, (y - fs * 0.35) | 0) * rw + Math.min(rw - 1, (x + w / 2) | 0)) * 4;
        const R = px[i], G = px[i + 1], B = px[i + 2];
        const lum = 0.299 * R + 0.587 * G + 0.114 * B;
        const t = tone(lum);
        if (t > 0.07) {
          const g = (t * 255) | 0;
          bx.fillStyle = `rgb(${g},${g},${g})`;
          bx.fillText(chr, rx + x, ry + y);
          const k = lum > 1 ? (t * 255) / lum : 1;
          const f = (v) => Math.min(255, Math.max(0, g + (v * k - g) * 1.4)) | 0;
          cx.fillStyle = `rgb(${f(R)},${f(G)},${f(B)})`;
          cx.fillText(chr, rx + x, ry + y);
        }
      }
      x += w;
    }
  }
  layers = { base: baseC, col: colC, cw, ch, rx, ry, rw, rh };
  wctx.drawImage(baseC, 0, 0);
}

function pointer(e) { mx = e.clientX * DPR; my = e.clientY * DPR; lastPtr = performance.now() / 1000; }
wc.addEventListener('pointermove', pointer);
wc.addEventListener('pointerdown', pointer);

function drawWordPhoto(now) {
  if (!layers) return;
  const { base: baseC, col, cw, ch, rx, ry, rw, rh } = layers;
  let x = mx, y = my;
  if (now - lastPtr > 2.5) { // auto-sweep until the user touches
    const t = now - photoT0;
    x = rx + rw * (0.5 + 0.38 * Math.sin(t * 0.5));
    y = ry + rh * (0.45 + 0.3 * Math.sin(t * 0.37 + 1));
  }
  const R = Math.min(cw, ch) * 0.2;
  wctx.globalCompositeOperation = 'source-over';
  wctx.drawImage(baseC, 0, 0);
  tctx.globalCompositeOperation = 'source-over';
  tctx.clearRect(0, 0, cw, ch);
  tctx.drawImage(col, 0, 0);
  tctx.globalCompositeOperation = 'destination-in';
  const g = tctx.createRadialGradient(x, y, 0, x, y, R);
  g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.55, 'rgba(0,0,0,.8)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  tctx.fillStyle = g; tctx.fillRect(0, 0, cw, ch);
  wctx.drawImage(tmp, 0, 0);
  wctx.globalCompositeOperation = 'lighter';
  const s = wctx.createRadialGradient(x, y, 0, x, y, R * 0.7);
  s.addColorStop(0, 'rgba(255,190,120,.22)'); s.addColorStop(1, 'rgba(255,190,120,0)');
  wctx.fillStyle = s; wctx.fillRect(0, 0, cw, ch);
  wctx.globalCompositeOperation = 'source-over';
}
(function loop() { requestAnimationFrame(loop); if (photoShown) drawWordPhoto(performance.now() / 1000); })();

function showFinale() {
  const title = $('title');
  title.innerHTML = `<div class="w1">${esc(finalMsg || phrases[0])}</div>` + (person ? `<div class="w2">${esc(person)}</div>` : '');
  if (layers) {
    photoShown = true; photoT0 = performance.now() / 1000;
    wc.style.display = 'block';
    wc.style.transformOrigin = '50% 38%';
    wc.animate(
      [{ opacity: 0, transform: 'scale(3.6)' }, { opacity: 1, transform: 'scale(1)' }],
      { duration: 5200, easing: 'cubic-bezier(.22,.7,.2,1)', fill: 'forwards' }
    );
    title.className = 'photo';
  } else title.className = 'center';
  requestAnimationFrame(() => requestAnimationFrame(() => title.classList.add('show')));
  setTimeout(() => $('again').classList.add('show'), 6000);
}

let rt;
addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (layers && bitmap) buildLayers(); }, 400); });
/* ===== friend link ===== */
async function uploadPhoto() {
  const sc = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bitmap.width * sc);
  c.height = Math.round(bitmap.height * sc);
  c.getContext('2d').drawImage(bitmap, 0, 0, c.width, c.height);
  const blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.85));
  const result = await upload('photo.jpg', blob, {
    access: 'public',
    handleUploadUrl: '/api/upload',
    contentType: 'image/jpeg',
  });
  return result.url;
}

$('link').addEventListener('click', async () => {
  const btn = $('link');
  btn.disabled = true;
  try {
    const q = new URLSearchParams();
    const n = $('name').value.trim(), w = $('wish').value.trim(), m = $('msg').value.trim();
    if (n) q.set('name', n);
    q.set('wish', w || 'Happy Birthday');
    if (m) q.set('msg', m);
    if (bitmap) {
      btn.textContent = '⏳ Uploading photo...';
      if (!uploadedUrl) uploadedUrl = await uploadPhoto();
      q.set('photo', uploadedUrl);
    }
    const url = location.origin + '/?' + q.toString();
    try { await navigator.clipboard.writeText(url); btn.textContent = '✓ Link copied'; }
    catch { prompt('Copy this link:', url); btn.textContent = '✓ Link ready'; }
  } catch (err) {
    console.error(err);
    btn.textContent = '✗ Upload failed, try again';
  }
  btn.disabled = false;
  setTimeout(() => (btn.textContent = '🔗 Copy friend link'), 2500);
});

/* ===== friend opens the link: form skipped, bouquet starts directly ===== */
const qs = new URLSearchParams(location.search);
if (qs.has('name') || qs.has('wish') || qs.has('photo')) {
  phrases = (qs.get('wish') || 'Happy Birthday').split(',').map((s) => s.trim()).filter(Boolean);
  if (!phrases.length) phrases = ['Happy Birthday'];
  person = (qs.get('name') || '').slice(0, 24);
  finalMsg = (qs.get('msg') || '').slice(0, 60) || phrases[0];
  const p = qs.get('photo');
  (async () => {
        if (p && /^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\//i.test(p)) {
            $('again').textContent = '↻ Replay the wish';
      try {
        const blob = await (await fetch(p)).blob();
        try { bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' }); }
        catch { bitmap = await createImageBitmap(blob); }
      } catch {}
    }
    $('intro').classList.add('hide');
    start = performance.now() + 900;
    if (bitmap) setTimeout(buildLayers, 300);
  })();
}