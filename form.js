/* wahi words jo photo banate hain: camera peeche -> photo (5 sec) */
const clamp01 = (x) => Math.min(Math.max(x, 0), 1);
const ease = (x) => x * x * (3 - 2 * x);

export function makeForm(wctx, phrases, person) {
  let words, hero, z0, fs;

  // story.js ke buildLayers jaisa hi layout
  function layout(box) {
    const { rx, ry, rw, rh } = box;
    const W = wctx.canvas.width, H = wctx.canvas.height;
    fs = Math.max(6, rh / 110);
    const rowH = fs * 0.95, rows = Math.floor(rh / rowH), mid = Math.floor(rows * 0.4);
    const unit = phrases.map((p) => (person ? p + ' ' + person : p)).join('   ') + '   ';
    wctx.font = `700 ${fs}px Arial, sans-serif`;
    const cache = {};
    const width = (c) => (cache[c] ??= wctx.measureText(c).width);
    words = []; hero = null;

    for (let r = 0; r < rows; r++) {
      let line = '', x = 0, idx = (r * 7) % unit.length;
      const xs = [];
      while (x < rw) {
        const c = unit[idx++ % unit.length];
        xs.push(x); line += c; x += width(c);
      }
      xs.push(x);
      const y = ry + r * rowH + fs;
      const add = (from, len) => {
        const w = { t: line.slice(from, from + len), x: rx + xs[from], y, w: xs[from + len] - xs[from] };
        words.push(w);
        return w;
      };

      let from = -1, len = 0;
      if (r === mid) {
        for (let i = line.indexOf(phrases[0]); i >= 0; i = line.indexOf(phrases[0], i + 1)) {
          if (from < 0 || Math.abs(xs[i] - rw / 2) < Math.abs(xs[from] - rw / 2)) from = i;
        }
        if (from >= 0) len = phrases[0].length;
      }
      for (const m of line.matchAll(/[^ ]+/g)) {
        if (from >= 0 && m.index >= from && m.index < from + len) continue;
        add(m.index, m[0].length);
      }
      if (from >= 0) hero = add(from, len);
    }
    hero ??= words[Math.floor(words.length / 2)];
    z0 = Math.max(2, (W * 0.82) / hero.w);
    const hx = hero.x + hero.w / 2;
    for (const w of words) {
      const d = Math.hypot(w.x + w.w / 2 - hx, w.y - hero.y) / Math.hypot(rw, rh);
      w.at = 0.8 + 1.6 * Math.sqrt(d) + Math.random() * 0.4;
    }
  }

  // s = seconds; jab tak animation chal rahi hai, true
  return (s, photo, box) => {
    if (!words) layout(box);
    const W = wctx.canvas.width, H = wctx.canvas.height;
    const p = ease(clamp01((s - 1) / 4));
    const z = Math.pow(z0, 1 - p);
    const fx = hero.x + hero.w / 2, fy = hero.y - fs * 0.35;
    const tx = W / 2 + (fx - W / 2) * p - fx * z;
    const ty = H / 2 + (fy - H / 2) * p - fy * z;
    const k = ease(clamp01((3.5 - z) / 2)); // 0 = words, 1 = photo

    wctx.save();
    wctx.fillStyle = '#000';
    wctx.fillRect(0, 0, W, H);

    if (k < 1) {
      wctx.setTransform(z, 0, 0, z, tx, ty);
      wctx.font = `700 ${fs}px Arial, sans-serif`;
      wctx.fontKerning = 'none';
      wctx.fillStyle = '#d8d8d8';
      for (const w of words) {
        if (w === hero) continue;
        const a = clamp01((s - w.at) / 0.5) * (1 - k);
        const sx = tx + w.x * z, sy = ty + w.y * z;
        if (a <= 0 || sx > W || sx + w.w * z < 0 || sy < 0 || sy - fs * z > H) continue;
        wctx.globalAlpha = a;
        wctx.fillText(w.t, w.x, w.y);
      }
      // bada wish word
      const glow = 1 - clamp01((s - 1.5) / 1.5);
      wctx.globalAlpha = ease(clamp01(s / 0.7)) * (1 - k);
      wctx.fillStyle = '#fff';
      wctx.shadowColor = '#fff';
      wctx.shadowBlur = W * 0.04 * glow;
      wctx.fillText(hero.t, hero.x, hero.y);
      wctx.shadowBlur = 0;
    }

    if (k > 0) {
      wctx.setTransform(1, 0, 0, 1, 0, 0);
      wctx.globalAlpha = k;
      wctx.globalCompositeOperation = 'lighter';
      wctx.drawImage(photo, tx, ty, W * z, H * z);
    }
    wctx.restore();
    return s < 5;
  };
}