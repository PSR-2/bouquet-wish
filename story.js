import { upload } from '@vercel/blob/client';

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
  <label class="file" for="photo2"><span id="photo2Label">📷 Second photo (optional)</span></label>
  <input id="photo2" type="file" accept="image/*" hidden />
  <input id="msg2" type="text" placeholder="Quote for second photo" value="Thank you for always being nice to me" maxlength="80" autocomplete="off" />`);
$('intro').style.cssText += ';align-items:flex-start;overflow-y:auto';
document.querySelector('.card').style.margin = 'auto';

const wc = document.createElement('canvas');
wc.id = 'wordphoto';
wc.style.touchAction = 'none';
document.body.appendChild(wc);
const wctx = wc.getContext('2d');
const tmp = document.createElement('canvas');
const tctx = tmp.getContext('2d');

const hint = document.createElement('div');
hint.textContent = 'scroll down please ↓';
hint.style.cssText = 'position:fixed;top:18px;left:0;right:0;z-index:10;text-align:center;color:#ffd1e6;font:500 16px Poppins,sans-serif;text-shadow:0 0 12px #ff5fae;pointer-events:none;opacity:0;transition:opacity .6s';
document.body.appendChild(hint);

async function readImage(file) {
  try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch { return await createImageBitmap(file); }
}

/* ---- photo made of words ---- */
function buildLayers(bitmap) {
  const cw = wc.width, ch = wc.height;
  const sc = Math.min((cw * 0.94) / bitmap.width, (ch * 0.74) / bitmap.height);
  const rw = Math.floor(bitmap.width * sc), rh = Math.floor(bitmap.height * sc);
  const rx = Math.floor((cw - rw) / 2), ry =Math.floor((ch * 0.96 - rh) / 2);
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

  const fs = Math.max(5.5, rh / 150), rowH = fs * 0.95;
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
  DPR = Math.min(devicePixelRatio || 1, 2);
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
  prog += (target - prog) * 0.1;
  if (Math.abs(target - prog) < 0.002) prog = target;
  if (B && prog > 0 && prog < 1) drawMorph();
  else drawReveal(B && prog >= 1 ? B : A, now);
  if (B) {
    const q = $('quote');
    if (q) {
      const side = prog < 0.5 ? '1' : '2';
      if (q.dataset.side !== side) {
        q.dataset.side = side;
        q.innerHTML = side === '1' ? `<div class="w1">${esc(msg1)}</div>`
          : `<div class="w1" style="font-size:clamp(30px,8vw,52px)">${esc(msg2)}</div>`;
      }
      q.style.opacity = Math.abs(1 - 2 * prog);
    }
    hint.style.opacity = now - t0 > 5 && target < 0.05 ? 1 : 0;
  }
})();

/* ---- scroll (mouse wheel + finger swipe) ---- */
const canScroll = () => shown && B && performance.now() / 1000 - t0 > 5;
const move = (d) => { if (canScroll()) target = clamp01(target + d / (innerHeight * 0.8)); };
addEventListener('wheel', (e) => move(e.deltaY), { passive: true });
function point(e) { mx = e.clientX * DPR; my = e.clientY * DPR; lastPtr = performance.now() / 1000; }
wc.addEventListener('pointerdown', (e) => { touchY = e.clientY; point(e); });
wc.addEventListener('pointermove', (e) => {
  point(e);
  if (e.pointerType === 'touch' && touchY !== null) { move(touchY - e.clientY); touchY = e.clientY; }
});
addEventListener('pointerup', () => { touchY = null; });

export function showFinale() {
  const title = $('title');
  title.innerHTML = `<div id="quote"><div class="w1">${esc(msg1)}</div></div>` + (person ? `<div class="w2">${esc(person)}</div>` : '');
  if (A) {
    shown = true; t0 = performance.now() / 1000;
    wc.style.display = 'block';
    wc.style.transformOrigin = '50% 38%';
    wc.animate([{ opacity: 0, transform: 'scale(3.6)' }, { opacity: 1, transform: 'scale(1)' }],
      { duration: 5200, easing: 'cubic-bezier(.22,.7,.2,1)', fill: 'forwards' });
    title.className = 'photo';
  } else title.className = 'center';
  requestAnimationFrame(() => requestAnimationFrame(() => title.classList.add('show')));
  setTimeout(() => $('again').classList.add('show'), 6000);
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
  $('go').addEventListener('click', () => begin(val('wish'), val('name'), val('msg'), val('msg2')));
  $('again').addEventListener('click', () => location.reload());

  $('link').addEventListener('click', async () => {
    const btn = $('link');
    btn.disabled = true;
    try {
      const q = new URLSearchParams();
      if (val('name')) q.set('name', val('name'));
      q.set('wish', val('wish') || 'Happy Birthday');
      if (val('msg')) q.set('msg', val('msg'));
      btn.textContent = '⏳ Uploading...';
      if (bmp1) q.set('photo', url1 || (url1 = await uploadPhoto(bmp1)));
      if (bmp1 && bmp2) {
        q.set('photo2', url2 || (url2 = await uploadPhoto(bmp2)));
        q.set('msg2', val('msg2'));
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

  let rt;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (A) build(); }, 400); });

  const qs = new URLSearchParams(location.search);
  if (qs.has('name') || qs.has('wish') || qs.has('photo')) {
    $('again').textContent = '↻ Replay the wish';
    (async () => {
      [bmp1, bmp2] = await Promise.all([loadRemote(qs.get('photo')), loadRemote(qs.get('photo2'))]);
      begin(qs.get('wish') || 'Happy Birthday', (qs.get('name') || '').slice(0, 24),
        (qs.get('msg') || '').slice(0, 60), (qs.get('msg2') || '').slice(0, 80));
    })();
  }
}