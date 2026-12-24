/* screen 2: bouquet chunna */
const $ = (id) => document.getElementById(id);
const flowers = [['lily', '🌸', 'Lily'], ['rose', '🌹', 'Rose'], ['sunflower', '🌻', 'Sunflower'], ['daisy', '🌼', 'Daisy']];
document.body.dataset.flower = 'lily';

document.head.insertAdjacentHTML('beforeend', `<style>
  #picker { color:#ece8e3; gap:12px; }
  #picker h1 { font:500 38px/1.1 'Cormorant Garamond', serif; color:#ece8e3; text-shadow:none; margin-bottom:8px; }
  #picker .grid { display:grid; grid-template-columns:1fr 1fr; gap:12px; }
  #picker .flower { background:none; border:1px solid #332d33; border-radius:100px 100px 10px 10px; padding:22px 8px 14px; margin:0; color:#ece8e3; font:500 18px 'Cormorant Garamond', serif; }
  #picker .flower.on { border-color:#d9a5b3; background:rgba(217,165,179,.08); }
  #picker #go { background:#d9a5b3; color:#1d1519; border-radius:8px; margin-top:8px; }
  #picker #link { background:none !important; border:1px solid #4a424a !important; border-radius:8px; color:#ece8e3; }
  #picker .back { background:none; border:0; color:#a49ca3; }
  #picker button:focus-visible { outline:2px solid #ece8e3; outline-offset:3px; }
</style>`);

const form = document.querySelector('#intro .card');
const next = document.createElement('button');
next.type = 'button';
next.textContent = 'Choose your bouquet 💐';
$('go').before(next);
const styles = { // wrapper, ribbon, petal, centre
  lily: ['#e9a8c4', '#e0457b', '#ff6fae', '#c2410c'],
  rose: ['#4a3448', '#f43f5e', '#d6193f', '#7a0a20'],
  sunflower: ['#c49a6c', '#7a4a22', '#ffc21a', '#5a3210'],
  daisy: ['#b9a7e8', '#7c5cd6', '#ffffff', '#ffb300'],
};

function art(id) {
  const [wrap, ribbon, petal, core] = styles[id];
  const head = ([x, y]) => {
    if (id === 'rose') return `<circle cx="${x}" cy="${y}" r="11" fill="${petal}"/><path d="M${x - 6} ${y}a6 6 0 1 1 6 6M${x - 3} ${y}a3 3 0 1 0 3-3" fill="none" stroke="${core}" stroke-width="1.8"/>`;
    const [n, rx, ry] = { lily: [6, 3.6, 8], sunflower: [12, 2.6, 7], daisy: [10, 2.2, 7] }[id];
    let p = '';
    for (let i = 0; i < n; i++) p += `<ellipse cx="${x}" cy="${y - ry + 1}" rx="${rx}" ry="${ry}" fill="${petal}" transform="rotate(${i * 360 / n} ${x} ${y})"/>`;
    return p + `<circle cx="${x}" cy="${y}" r="${id === 'sunflower' ? 5.5 : 3}" fill="${core}"/>`;
  };
  const heads = [[32, 30], [50, 22], [68, 30], [24, 47], [42, 43], [60, 43], [76, 47]].map(head).join('');
  return `<svg viewBox="0 0 100 110" style="display:block;width:100%;height:110px;margin-bottom:6px">
    <path d="M30 60Q2 55 4 34Q24 40 36 58ZM70 60Q98 55 96 34Q76 40 64 58Z" fill="#3f8f4a"/>
    ${heads}
    <path d="M14 52Q50 70 86 52L55 106H45Z" fill="${wrap}"/>
    <path d="M30 79Q50 86 70 79M50 83l-9 15M50 83l9 15" fill="none" stroke="${ribbon}" stroke-width="4"/>
  </svg>`;
}
const picker = document.createElement('div');
picker.id = 'picker';
picker.className = 'card';
picker.style.cssText = 'display:none;margin:auto';
picker.innerHTML = `<h1>Pick a bouquet</h1><div class="grid">${flowers.map(([id, icon, label]) =>
  `<button type="button" class="flower" data-id="${id}">${art(id)}${label}</button>`).join('')}</div>`;

const back = document.createElement('button');
back.type = 'button';
back.className = 'back';
back.textContent = '← Back';
picker.append($('go'), $('link'), back); // purane buttons, events ke saath
$('intro').appendChild(picker);

const cards = picker.querySelectorAll('.flower');
function select(id) {
  setTimeout(() => dispatchEvent(new Event('flowerchange')));
  document.body.dataset.flower = id;
  cards.forEach((c) => c.classList.toggle('on', c.dataset.id === id));
}
cards.forEach((c) => c.addEventListener('click', () => select(c.dataset.id)));
const wanted = new URLSearchParams(location.search).get('flower');
select(Object.hasOwn(styles, wanted) ? wanted : 'lily');

function show(second) {
  form.style.display = second ? 'none' : '';
  picker.style.display = second ? '' : 'none';
  $('intro').scrollTop = 0;
}
next.addEventListener('click', () => show(true));
back.addEventListener('click', () => show(false));