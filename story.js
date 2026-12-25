import { upload } from '@vercel/blob/client';
import { makeMorph } from './morph.js';
import { makeForm } from './form.js';

let form = null;
const $ = (id) => document.getElementById(id);
const clamp01 = (x) => Math.min(Math.max(x, 0), 1);
const ease = (x) => x * x * (3 - 2 * x);
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

let bmp1 = null, bmp2 = null, url1 = '', url2 = '';
let A = null, B = null, tiles = [];
let phrases = [], person = '', msg1 = '', msg2 = '';
let shown = false, t0 = 0, mx = 0, my = 0, lastPtr = -99, DPR = 1;
let target = 0, prog = 0, touchY = null, startBouquet = () => {};

/* ---- form: second photo + quote (added from JS) ---- */
$('link').previousElementSibling.insertAdjacentHTML('beforebegin', `
    <label class="file" for="photo2"><span id="photo2Label">📷 Choose second photo<span style="display:block;margin-top:4px;font-weight:400;font-size:12px;opacity:.55">Optional, but recommended for a more beautiful experience</span></span></label>
  <input id="photo2" type="file" accept="image/*" hidden />
     <textarea id="msg2" rows="2" placeholder="Type a message for your friend or special person" maxlength="300" style="border-radius:14px;border:1px solid rgba(255,140,200,.4);padding:14px;font:500 15px Poppins,sans-serif;background:rgba(255,255,255,.06);color:#fff;outline:none;resize:none"></textarea>`);
$('intro').style.cssText += ';align-items:flex-start;overflow-y:auto';
document.querySelector('.card').style.margin = 'auto';

const wc = document.createElement('canvas');
wc.id = 'wordphoto';
wc.style.touchAction = 'none';
document.body.appendChild(wc);
const wctx = wc.getContext('2d');
const tmp = document.createElement('canvas');
const tctx = tmp.getContext('2d');
const morph = makeMorph(wc);
const hint = document.createElement('div');
hint.textContent = 'scroll down please ↓';
hint.style.cssText = 'position:fixed;top:18px;left:0;right:0;z-index:10;text-align:center;color:#ffd1e6;font:500 16px Poppins,sans-serif;text-shadow:0 0 12px #ff5fae;pointer-events:none;opacity:0;transition:opacity .6s';
document.body.appendChild(hint);
document.head.insertAdjacentHTML('beforeend', `<style>
  #env { position:fixed; left:50%; bottom:80px; transform:translateX(-50%); z-index:12; display:none; background:none; border:0; cursor:pointer; color:#ffd9ea; font:500 14px Poppins,sans-serif; text-shadow:0 0 12px #ff5fae; white-space:nowrap; }
    #env span { display:block; margin-bottom:8px; animation:shake 3s ease-in-out infinite; }
  @keyframes shake { 0%,70%,100% { transform:rotate(0) } 78% { transform:rotate(-5deg) } 86% { transform:rotate(4deg) } 93% { transform:rotate(-2deg) } }
  #popup { position:fixed; inset:0; z-index:25; display:none; align-items:center; justify-content:center; padding:24px; background:rgba(0,0,0,.8); }
  #popup.open { display:flex; }
  .envl { position:absolute; width:240px; height:150px; pointer-events:none; animation:envOut .5s ease-in 1.8s forwards; }
  .envl i { position:absolute; left:0; right:0; top:0; bottom:0; border-radius:8px; }
    .envl .back { background:linear-gradient(#8a4563,#5c2943); box-shadow:inset 0 0 0 1px #e2bd93; }
  .envl .paper { left:14px; right:14px; top:10px; bottom:10px; z-index:1; background:#fff1f3; box-shadow:inset 0 0 0 1px #e2bd93; animation:rise .6s ease-out 1.1s forwards; }
  .envl .front { z-index:2; background:linear-gradient(#a4526f,#6e3150); clip-path:polygon(0 0,50% 55%,100% 0,100% 100%,0 100%); }
  .envl .flap { bottom:42%; z-index:3; background:linear-gradient(#c56d8a,#94466a); clip-path:polygon(0 0,100% 0,50% 100%); transform-origin:top; animation:flap .6s ease-in-out .5s forwards; }
  .envl .seal { position:absolute; left:50%; top:54px; margin-left:-31px; z-index:4; animation:sealOff .4s ease-in .1s forwards; }
  @keyframes sealOff { to { opacity:0; transform:scale(1.5) } }
  .letter { max-width:360px; max-height:75vh; overflow-y:auto; padding:30px 26px; border-radius:12px; background:linear-gradient(#fff6f4,#fbe3e8); outline:1px solid #cf9f70; outline-offset:-10px; box-shadow:0 0 40px rgba(224,82,122,.35); color:#6e2342; text-align:center; font:500 26px/1.45 'Cormorant Garamond',serif; overflow-wrap:anywhere; opacity:0; animation:letterIn .8s cubic-bezier(.2,.9,.3,1.15) 2s forwards; }
  .letter small { display:block; margin-top:16px; font:400 11px Poppins,sans-serif; opacity:.55; }
  @keyframes flap { 50% { z-index:3 } 51% { z-index:0 } to { transform:perspective(600px) rotateX(180deg); z-index:0 } }
  @keyframes rise { to { transform:translateY(-95px) } }
  @keyframes envOut { to { opacity:0; transform:translateY(80px) scale(.9) } }
  @keyframes letterIn { from { opacity:0; transform:translateY(-60px) scale(.4) } to { opacity:1; transform:none } }
</style>`);
document.body.insertAdjacentHTML('beforeend', `
  <button id="env"><span><svg viewBox="0 0 96 66" width="96" height="66">
  <defs>
    <linearGradient id="eb" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#8a4563"/><stop offset="1" stop-color="#5c2943"/></linearGradient>
    <linearGradient id="ef" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#b9647f"/><stop offset="1" stop-color="#8d4262"/></linearGradient>
  </defs>
  <rect x="1" y="1" width="94" height="64" rx="6" fill="url(#eb)" stroke="#e2bd93"/>
  <path d="M3 63L38 34M93 63L58 34" fill="none" stroke="#e2bd93" opacity=".6"/>
  <path d="M3 3L48 40L93 3Z" fill="url(#ef)" stroke="#e2bd93" stroke-linejoin="round"/>
  <path d="M39 41Q25 39 22 51Q35 54 42 46ZM57 41Q71 39 74 51Q61 54 54 46Z" fill="#6fa070"/>
  <g fill="#f28ba6" stroke="#b83d63"><circle cx="48" cy="31" r="7"/><circle cx="55" cy="36" r="7"/><circle cx="52" cy="44" r="7"/><circle cx="44" cy="44" r="7"/><circle cx="41" cy="36" r="7"/></g>
  <circle cx="48" cy="38" r="8" fill="#e0527a"/>
  <path d="M43 39a5 5 0 1 1 7 4M46 38a2.5 2.5 0 1 1 3 2" fill="none" stroke="#fff0f4" stroke-width="1.4" stroke-linecap="round"/>
</svg></span>A message for you</button>
  <div id="popup">
    <div class="envl"><i class="back"></i><i class="paper"></i><i class="front"></i><i class="flap"></i><svg class="seal" viewBox="27 17 42 42" width="62" height="62"><g fill="#f28ba6" stroke="#b83d63"><circle cx="48" cy="31" r="7"/><circle cx="55" cy="36" r="7"/><circle cx="52" cy="44" r="7"/><circle cx="44" cy="44" r="7"/><circle cx="41" cy="36" r="7"/></g><circle cx="48" cy="38" r="8" fill="#e0527a"/><path d="M43 39a5 5 0 1 1 7 4M46 38a2.5 2.5 0 1 1 3 2" fill="none" stroke="#fff0f4" stroke-width="1.4" stroke-linecap="round"/></svg></div>
        <div class="letter">
<svg viewBox="18 20 60 36" width="90" height="54"><path d="M39 41Q25 39 22 51Q35 54 42 46ZM57 41Q71 39 74 51Q61 54 54 46Z" fill="#6fa070"/><g fill="#f28ba6" stroke="#b83d63"><circle cx="48" cy="31" r="7"/><circle cx="55" cy="36" r="7"/><circle cx="52" cy="44" r="7"/><circle cx="44" cy="44" r="7"/><circle cx="41" cy="36" r="7"/></g><circle cx="48" cy="38" r="8" fill="#e0527a"/><path d="M43 39a5 5 0 1 1 7 4M46 38a2.5 2.5 0 1 1 3 2" fill="none" stroke="#fff0f4" stroke-width="1.4" stroke-linecap="round"/></svg><p id="popText"></p><small>band karne ke liye tap karo</small></div>
  </div>`);
const env = $('env'), popup = $('popup');
env.addEventListener('click', () => { $('popText').textContent = msg2; popup.classList.add('open'); });
popup.addEventListener('click', () => popup.classList.remove('open'));
function showEnvelope(on) {
  env.style.display = on && msg2 ? 'block' : 'none';
  const q = $('quote');
  env.style.bottom = !B && q ? Math.max(80, innerHeight - q.getBoundingClientRect().top + 16) + 'px' : '';
}
async function readImage(file) {
  try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch { return await createImageBitmap(file); }
}

/* ---- photo made of words ---- */
function buildLayers(bitmap) {
  const cw = wc.width, ch = wc.height;
  const sc = Math.min((cw * 0.94) / bitmap.width, (ch * 0.74) / bitmap.height);
  const rw = Math.floor(bitmap.width * sc), rh = Math.floor(bitmap.height * sc);
  const rx = Math.floor((cw - rw) / 2), ry = Math.floor((ch * 0.96 - rh) / 2);
  const s = document.createElement('canvas'); s.width = rw; s.height = rh;
  const sx = s.getContext('2d', { willReadFrequently: true });
  sx.drawImage(bitmap, 0, 0, rw, rh);
  const px = sx.getImageData(0, 0, rw, rh).data;

  const hist = new Uint32Array(256);
  for (let i = 0; i < px.length; i += 4) hist[(0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]) | 0]++;
  let acc = 0, lo = 0, hi = 255;
  for (let i = 0; i < 256; i++) { acc += hist[i]; if (acc > rw * rh * 0.03) { lo = i; break; } }
  acc = 0;
  for (let i = 255; i >= 0; i--) { acc += hist[i]; if (acc > rw * rh * 0.01) { hi = i; break; } }
  if (hi - lo < 30) { lo = 0; hi = 255; }

  const fs = Math.max(6, rh / 110), rowH = fs * 0.95;
  const unit = phrases.map((p) => (person ? p + ' ' + person : p)).join('   ') + '   ';
  const base = document.createElement('canvas'), col = document.createElement('canvas');
  base.width = col.width = cw; base.height = col.height = ch;
  const bx = base.getContext('2d'), cx = col.getContext('2d');
  for (const c of [bx, cx]) { c.fillStyle = '#000'; c.fillRect(0, 0, cw, ch); c.font = `700 ${fs}px Arial, sans-serif`; }

  for (let r = 0; r < Math.floor(rh / rowH); r++) {
    const y = r * rowH + fs;
    let x = 0, idx = (r * 7) % unit.length;
    while (x < rw) {
      const chr = unit[idx++ % unit.length];
      const w = bx.measureText(chr).width;
      if (chr !== ' ') {
        const i = (Math.min(rh - 1, (y - fs * 0.35) | 0) * rw + Math.min(rw - 1, (x + w / 2) | 0)) * 4;
        const R = px[i], G = px[i + 1], Bl = px[i + 2];
        const lum = 0.299 * R + 0.587 * G + 0.114 * Bl;
        const t = ease(clamp01((lum - lo) / (hi - lo)));
        if (t > 0.07) {
          const g = (t * 255) | 0;
          bx.fillStyle = `rgb(${g},${g},${g})`;
          bx.fillText(chr, rx + x, ry + y);
          const k = lum > 1 ? (t * 255) / lum : 1;
          const f = (v) => Math.min(255, Math.max(0, g + (v * k - g) * 1.4)) | 0;
          cx.fillStyle = `rgb(${f(R)},${f(G)},${f(Bl)})`;
          cx.fillText(chr, rx + x, ry + y);
        }
      }
      x += w;
    }
  }
  return { base, col, rx, ry, rw, rh };
}

function build() {
  if (!bmp1) return;
  DPR = Math.min(3, Math.max(2.5, devicePixelRatio || 1)); // extra sharp for zoom
  resetZoom();
  wc.width = tmp.width = Math.floor(innerWidth * DPR);
  wc.height = tmp.height = Math.floor(innerHeight * DPR);
  wc.style.width = innerWidth + 'px'; wc.style.height = innerHeight + 'px';
  A = buildLayers(bmp1);
  B = bmp2 ? buildLayers(bmp2) : null;
  // small word pieces that fly from photo 1 to photo 2
  const NX = 60, NY = 80;
  tiles = [];
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    tiles.push({ i: i / NX, j: j / NY, u: 1 / NX, v: 1 / NY, d: Math.random() * 0.3,
      ox: (Math.random() - 0.5) * wc.width * 0.9, oy: (Math.random() - 0.5) * wc.height * 0.6 });
  }
  wctx.drawImage(A.base, 0, 0);
    if (B) morph?.set(A, B, tiles, wc.width, wc.height);
}

function drawMorph() {
  wctx.fillStyle = '#000';
  wctx.fillRect(0, 0, wc.width, wc.height);
  wctx.globalCompositeOperation = 'lighter';
  const box = (L, t) => {
    const x = L.rx + Math.floor(t.i * L.rw), y = L.ry + Math.floor(t.j * L.rh);
    return [x, y, L.rx + Math.floor((t.i + t.u) * L.rw + 1e-6) - x, L.ry + Math.floor((t.j + t.v) * L.rh + 1e-6) - y];
  };
  for (const t of tiles) {
    const m = ease(clamp01((prog - t.d) / 0.7));
    const a = box(A, t), b = box(B, t);
    const burst = Math.sin(Math.PI * m);
    const d = a.map((v, k) => v + (b[k] - v) * m);
    d[0] += t.ox * burst; d[1] += t.oy * burst;
    if (m < 1) { wctx.globalAlpha = 1 - m; wctx.drawImage(A.base, ...a, ...d); }
    if (m > 0) { wctx.globalAlpha = m; wctx.drawImage(B.base, ...b, ...d); }
  }
  wctx.globalAlpha = 1;
  wctx.globalCompositeOperation = 'source-over';
}

function drawReveal(L, now) {
  const cw = wc.width, ch = wc.height;
  let x = mx, y = my;
  if (now - lastPtr > 2.5) {
    const t = now - t0;
    x = L.rx + L.rw * (0.5 + 0.38 * Math.sin(t * 0.5));
    y = L.ry + L.rh * (0.45 + 0.3 * Math.sin(t * 0.37 + 1));
  }
  const R = Math.min(cw, ch) * 0.2;
  wctx.drawImage(L.base, 0, 0);
  tctx.globalCompositeOperation = 'source-over';
  tctx.clearRect(0, 0, cw, ch);
  tctx.drawImage(L.col, 0, 0);
  tctx.globalCompositeOperation = 'destination-in';
  const g = tctx.createRadialGradient(x, y, 0, x, y, R);
  g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.55, 'rgba(0,0,0,.8)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  tctx.fillStyle = g; tctx.fillRect(0, 0, cw, ch);
  wctx.drawImage(tmp, 0, 0);
}
(function loop() {
  requestAnimationFrame(loop);
  if (!shown || !A) return;
  const now = performance.now() / 1000;
  if (form) {
    if (form(now - t0, A.base, A)) return;
    form = null;
  }
  prog += (target - prog) * 0.1;
  if (Math.abs(target - prog) < 0.002) prog = target;
   const moving = B && prog > 0 && prog < 1;
  if (!(moving && morph?.draw(prog))) {
    morph?.hide();
    if (moving) drawMorph(); // fallback without WebGL
    else drawReveal(B && prog >= 1 ? B : A, now);
  }
  if (B) {
    const q = $('quote');
        if (q) q.style.opacity = clamp01(1 - 2 * prog);
    showEnvelope(prog > 0.98);
    hint.style.opacity = now - t0 > 5 && target < 0.05 ? 1 : 0;
  }
})();

/* ---- scroll + zoom (double tap / pinch, drag to move) ---- */
const view = { z: 1, x: 0, y: 0 }, goal = { z: 1, x: 0, y: 0 };
const fingers = new Map();
let tapAt = 0, tapX = 0, tapY = 0, downX = 0, downY = 0;

const ready = () => shown && performance.now() / 1000 - t0 > 5.3;
const move = (d) => { if (ready() && B && !popup.classList.contains('open')) target = clamp01(target + d / (innerHeight * 1.6)); };

function setGoal(z, x, y) {
  goal.z = Math.min(Math.max(z, 1), 4.5);
  goal.x = Math.min(0, Math.max(x, innerWidth * (1 - goal.z)));
  goal.y = Math.min(0, Math.max(y, innerHeight * (1 - goal.z)));
}
// zoom so that the point under the finger stays in place
function zoomAt(z, cx, cy, fromX = cx, fromY = cy) {
  const k = Math.min(Math.max(z, 1), 4.5) / goal.z;
  setGoal(z, cx - (fromX - goal.x) * k, cy - (fromY - goal.y) * k);
}
function resetZoom() { setGoal(1, 0, 0); }

(function zoomLoop() {
  requestAnimationFrame(zoomLoop);
  if (!ready()) return;
  for (const k of ['z', 'x', 'y']) view[k] += (goal[k] - view[k]) * 0.14;
  wc.style.transformOrigin = '0 0';
  wc.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.z})`;
  $('title').style.opacity = goal.z > 1 ? 0 : '';
  if (goal.z > 1) hint.style.opacity = 0;
    env.style.visibility = goal.z > 1 ? 'hidden' : '';
})();

function point(e) {
  const r = wc.getBoundingClientRect();
  mx = (e.clientX - r.left) * wc.width / r.width;
  my = (e.clientY - r.top) * wc.height / r.height;
  lastPtr = performance.now() / 1000;
}

addEventListener('wheel', (e) => {
  if (goal.z > 1) zoomAt(goal.z * Math.exp(-e.deltaY * 0.002), e.clientX, e.clientY);
  else move(e.deltaY);
}, { passive: true });

wc.addEventListener('pointerdown', (e) => {
  wc.setPointerCapture(e.pointerId);
  fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  downX = e.clientX; downY = e.clientY;
  point(e);
});

wc.addEventListener('pointermove', (e) => {
  point(e);
  const old = fingers.get(e.pointerId);
  if (!old) return;
  const now = { x: e.clientX, y: e.clientY };
  const other = [...fingers].find(([id]) => id !== e.pointerId)?.[1];
  fingers.set(e.pointerId, now);
  if (other) {
    if (!ready()) return;
    const d0 = Math.hypot(old.x - other.x, old.y - other.y) || 1;
    const d1 = Math.hypot(now.x - other.x, now.y - other.y);
    zoomAt(goal.z * d1 / d0, (now.x + other.x) / 2, (now.y + other.y) / 2, (old.x + other.x) / 2, (old.y + other.y) / 2);
  } else if (goal.z > 1) setGoal(goal.z, goal.x + now.x - old.x, goal.y + now.y - old.y);
  else if (e.pointerType === 'touch') move(old.y - now.y);
});

function release(e) {
  fingers.delete(e.pointerId);
  if (e.type !== 'pointerup' || fingers.size || !ready()) return;
  if (Math.hypot(e.clientX - downX, e.clientY - downY) > 12) return;
  const t = performance.now();
  if (t - tapAt < 350 && Math.hypot(e.clientX - tapX, e.clientY - tapY) < 50) {
    tapAt = 0;
    if (goal.z > 1) resetZoom(); else zoomAt(3.5, e.clientX, e.clientY);
  } else { tapAt = t; tapX = e.clientX; tapY = e.clientY; }
}
wc.addEventListener('pointerup', release);
wc.addEventListener('pointercancel', release);

let timers = [];
function resetFinale() {
  timers.forEach(clearTimeout); timers = [];
  shown = false; form = null; target = prog = 0;
  resetZoom(); Object.assign(view, goal);
  wc.style.display = ''; wc.style.transform = '';
  morph?.hide();
  $('title').className = ''; $('title').innerHTML = ''; $('title').style.opacity = '';
  $('again').classList.remove('show');
  showEnvelope(false); popup.classList.remove('open');
  hint.style.opacity = 0;
}

export function showFinale() {
  const title = $('title');
  title.innerHTML = `<div id="quote"><div class="w1">${esc(msg1)}</div></div>` + (person ? `<div class="w2">${esc(person)}</div>` : '');
  if (A) {
    shown = true; t0 = performance.now() / 1000;
    wc.style.display = 'block';
    form = makeForm(wctx, phrases, person);
    form(0, A.base, A);
    wc.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 900 });
    title.className = 'photo';
  } else title.className = 'center';
  timers.push(setTimeout(() => title.classList.add('show'), A ? 4600 : 50));
  timers.push(setTimeout(() => $('again').classList.add('show'), 6000));
  if (!B) timers.push(setTimeout(() => showEnvelope(true), 7000));
}

/* ---- form, friend link ---- */
for (const [id, label, set] of [['photo', 'photoLabel', (b) => { bmp1 = b; url1 = ''; }], ['photo2', 'photo2Label', (b) => { bmp2 = b; url2 = ''; }]]) {
  $(id).addEventListener('change', async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    set(await readImage(f));
    $(label).textContent = '✓ ' + f.name;
  });
}

function begin(wish, name, m1, m2) {
  phrases = wish.split(',').map((s) => s.trim()).filter(Boolean);
  if (!phrases.length) phrases = ['Happy Birthday'];
  person = name; msg1 = m1 || phrases[0]; msg2 = m2;
  $('intro').classList.add('hide');
  startBouquet();
  setTimeout(build, 300);
}

async function uploadPhoto(bitmap) {
  const sc = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bitmap.width * sc); c.height = Math.round(bitmap.height * sc);
  c.getContext('2d').drawImage(bitmap, 0, 0, c.width, c.height);
  const blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.85));
  return (await upload('photo.jpg', blob, { access: 'public', handleUploadUrl: '/api/upload', contentType: 'image/jpeg' })).url;
}

async function loadRemote(u) {
  if (!u || !/^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\//i.test(u)) return null;
  try { return await readImage(await (await fetch(u)).blob()); } catch { return null; }
}

export function initStory(onStart) {
  startBouquet = onStart;
  const val = (id) => $(id).value.trim();
  const bar = document.createElement('button');
  bar.textContent = '👀 This is a preview. Tap to get your friend link';
  bar.style.cssText = 'position:fixed;top:68px;left:50%;transform:translateX(-50%);z-index:13;display:none;width:max-content;max-width:90vw;padding:9px 16px;border:0;border-radius:20px;background:#ff2f8e;color:#fff;font:500 12px Poppins,sans-serif;cursor:pointer';
  document.body.appendChild(bar);

  let previewed = false;
  const replay = document.createElement('button');
  replay.type = 'button';
  replay.textContent = '↻ Replay preview';
  replay.style.cssText = 'width:100%;padding:14px;border-radius:8px;border:1px solid rgba(255,255,255,.2);background:transparent;color:#fff;font:500 15px Poppins,sans-serif;cursor:pointer';
  replay.addEventListener('click', () => {
    resetFinale();
    begin(val('wish'), val('name'), val('msg'), val('msg2'));
    bar.style.display = 'block';
  });
  $('go').addEventListener('click', () => {
    if (previewed) { $('intro').classList.add('hide'); return; }
    previewed = true;
    begin(val('wish'), val('name'), val('msg'), val('msg2'));
    bar.style.display = 'block';
  });
  bar.addEventListener('click', () => {
    $('intro').classList.remove('hide');
    $('go').textContent = '↩ Back to preview';
    $('go').after(replay);
    $('intro').scrollTop = $('intro').scrollHeight;
  });
  $('again').addEventListener('click', () => location.reload());

  $('link').addEventListener('click', async () => {
    const btn = $('link');
    btn.disabled = true;
    try {
      const q = new URLSearchParams();
      if (val('name')) q.set('name', val('name'));
      q.set('wish', val('wish') || 'Happy Birthday');
      q.set('flower', document.body.dataset.flower || 'lily');
      if (val('msg')) q.set('msg', val('msg'));
      btn.textContent = '⏳ Uploading...';
      if (bmp1) q.set('photo', url1 || (url1 = await uploadPhoto(bmp1)));
      if (bmp1 && bmp2) {
        q.set('photo2', url2 || (url2 = await uploadPhoto(bmp2)));
      }
      if (val('msg2')) q.set('msg2', val('msg2'));
      const url = location.origin + '/?' + q.toString();
            try {
        await navigator.clipboard.writeText(url);
        btn.textContent = '✓ Link copied';
        alert('Link copied to your clipboard! Share the link 💐');
      } catch {
        // auto-copy block ho gaya, user khud copy kare
        btn.textContent = '✓ Link ready';
        prompt('Copy this link and share it 💐', url);
      }
    } catch (err) {
      console.error(err);
      btn.textContent = '✗ Upload failed, try again';
    }
    btn.disabled = false;
    setTimeout(() => (btn.textContent = '💌 Share with friend'), 4000);
  });

  let rt;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (A) build(); }, 400); });

  const qs = new URLSearchParams(location.search);
  if (qs.has('name') || qs.has('wish') || qs.has('photo')) {
    $('again').textContent = '↻ Replay the wish';
    (async () => {
      [bmp1, bmp2] = await Promise.all([loadRemote(qs.get('photo')), loadRemote(qs.get('photo2'))]);
      begin(qs.get('wish') || 'Happy Birthday', (qs.get('name') || '').slice(0, 24),
        (qs.get('msg') || '').slice(0, 60), (qs.get('msg2') || '').slice(0, 300));
    })();
  }
}