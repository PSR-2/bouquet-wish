/* chune hue phool ke hisaab se bouquet badalna */
import * as THREE from 'three';

// layers: [petals ki ginti, kitna khulta hai, size]
const STYLES = {
  rose: { wrap: '#4a3448', ribbon: '#f43f5e', base: '#6b0018', tip: '#e8264f', bud: '#c81e45', core: '#7a0a20', coreSize: 0.1,
    len: 0.75, width: 0.75, curl: [0.2, -0.15], layers: [[6, 1.2, 1], [5, 0.75, 0.86], [4, 0.42, 0.7], [3, 0.15, 0.52]] },
  sunflower: { wrap: '#c49a6c', ribbon: '#7a4a22', base: '#e88a00', tip: '#ffdd33', bud: '#8fae3a', core: '#4a2608', coreSize: 0.34,
    len: 0.85, width: 0.26, curl: [0.12, 0.08], layers: [[13, 1.45, 1], [11, 1.25, 0.85]] },
  daisy: { wrap: '#b9a7e8', ribbon: '#7c5cd6', base: '#f1e9c8', tip: '#ffffff', bud: '#f4f0ff', core: '#ffb300', coreSize: 0.22,
    len: 0.78, width: 0.2, curl: [0.08, 0.05], layers: [[12, 1.45, 1], [10, 1.28, 0.85]] },
};

const coreGeo = new THREE.SphereGeometry(1, 16, 12);
const textures = {};
let saved;

function petalTexture(id) {
  if (textures[id]) return textures[id];
  const s = STYLES[id];
  const c = document.createElement('canvas');
  c.width = 128; c.height = 256;
  const x = c.getContext('2d');
  x.beginPath();
  if (id === 'rose') {
    x.moveTo(64, 254);
    x.bezierCurveTo(-20, 190, -10, 10, 64, 16);
    x.bezierCurveTo(138, 10, 148, 190, 64, 254);
  } else x.ellipse(64, 128, 62, 126, 0, 0, Math.PI * 2);
  const g = x.createLinearGradient(0, 256, 0, 0);
  g.addColorStop(0, s.base); g.addColorStop(0.8, s.tip);
  x.fillStyle = g; x.fill();
  if (id === 'rose') { x.strokeStyle = 'rgba(255,150,175,.7)'; x.lineWidth = 6; x.stroke(); }
  x.strokeStyle = 'rgba(0,0,0,.12)'; x.lineWidth = 2;
  for (const dx of [-24, 0, 24]) { x.beginPath(); x.moveTo(64, 240); x.quadraticCurveTo(64 + dx, 150, 64 + dx, 50); x.stroke(); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return (textures[id] = t);
}

export function setFlower(id, p) {
  // pehli baar lily ko yaad rakh lo, taaki wapas aa sake
  saved ||= {
    geo: [p.outerGeo.clone(), p.innerGeo.clone()], map: p.petalMats[0].map,
    bud: p.budMat.color.clone(), ribbon: p.ribbonMat.color.clone(),
    wrap: p.wrapGeo.attributes.color.array.slice(),
    lilies: p.lilies.map((l) => ({ kids: [...l.group.children], petals: l.petals, arms: l.arms })),
  };
  const s = Object.hasOwn(STYLES, id) ? STYLES[id] : null; // null = lily

  // petal shape aur rang (burst wale petals bhi yahi use karte hain)
  const geos = s ? s.curl.map((curl) => p.makePetalGeo(s.len, s.width, curl)) : saved.geo;
  [p.outerGeo, p.innerGeo].forEach((g, i) => { g.dispose(); g.copy(geos[i]); g.computeBoundingSphere(); });
  const map = s ? petalTexture(id) : saved.map;
  for (const m of p.petalMats) { m.map = m.emissiveMap = map; m.needsUpdate = true; }

  // wrapper, ribbon, buds
  s ? p.budMat.color.set(s.bud) : p.budMat.color.copy(saved.bud);
  s ? p.ribbonMat.color.set(s.ribbon) : p.ribbonMat.color.copy(saved.ribbon);
  const col = p.wrapGeo.attributes.color;
  const wrap = s && new THREE.Color(s.wrap);
  for (let i = 0; i < col.count; i++) {
    const [r, g, b] = saved.wrap.slice(i * 3, i * 3 + 3);
    s ? col.setXYZ(i, wrap.r * r, wrap.g * r, wrap.b * r) : col.setXYZ(i, r, g, b);
  }
  col.needsUpdate = true;

  // phool dobara banao
  const coreMat = s && new THREE.MeshLambertMaterial({ color: s.core });
  p.lilies.forEach((l, n) => {
    l.group.clear();
    if (!s) {
      const o = saved.lilies[n];
      l.group.add(...o.kids); l.petals = o.petals; l.arms = o.arms;
      return;
    }
    l.petals = []; l.arms = [];
    s.layers.forEach(([count, open, size], k) => {
      for (let i = 0; i < count; i++) {
        const pivot = new THREE.Object3D();
        pivot.rotation.y = ((i + k * 0.5) / count) * Math.PI * 2;
        const mesh = new THREE.Mesh(k < 2 ? p.outerGeo : p.innerGeo, p.petalMats[(i + k) % 3]);
        mesh.scale.setScalar(size);
        pivot.add(mesh); l.group.add(pivot);
        l.petals.push({ mesh, outer: k < 2, open, phase: Math.random() * 6 });
      }
    });
    const core = new THREE.Mesh(coreGeo, coreMat);
    core.scale.set(s.coreSize, s.coreSize * 0.5, s.coreSize);
    core.position.y = 0.04;
    l.group.add(core);
  });
}