/* "Choose another bouquet": details bachao, page reload, seedha bouquet screen */
const $ = (id) => document.getElementById(id);
const TEXT = ['name', 'wish', 'msg', 'msg2'];
const PHOTOS = ['photo', 'photo2'];

// photos bhi rakhni hain, isliye IndexedDB (sirf isi browser mein)
function store(run) {
  return new Promise((ok, fail) => {
    const open = indexedDB.open('bouquet-wish', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('form');
    open.onerror = () => fail(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction('form', 'readwrite');
      const req = run(tx.objectStore('form'));
      tx.oncomplete = () => { open.result.close(); ok(req.result); };
      tx.onerror = () => fail(tx.error);
    };
  });
}

async function restore() {
  const data = await store((s) => s.get('draft'));
  if (!data) return;
  await store((s) => s.delete('draft'));
  for (const id of TEXT) $(id).value = data[id];
  for (const id of PHOTOS) {
    if (!data[id]) continue;
    const list = new DataTransfer();
    list.items.add(data[id]);
    $(id).files = list.files;
    $(id).dispatchEvent(new Event('change'));
  }
  document.querySelector(`#picker .flower[data-id="${data.flower}"]`)?.click();
  [...document.querySelectorAll('#intro button')].find((b) => b.textContent.startsWith('Choose your'))?.click();
}

if (!document.documentElement.classList.contains('skip')) { // friend link par nahi
  const btn = document.createElement('button');
  btn.textContent = '💐 Choose another bouquet';
  btn.style.cssText = 'position:fixed;top:calc(max(14px, env(safe-area-inset-top)) + 46px);right:14px;z-index:11;display:none;background:rgba(0,0,0,.45);color:#ffd9ea;border:1px solid rgba(255,140,200,.4);border-radius:20px;padding:8px 14px;font:500 13px Poppins,sans-serif;cursor:pointer';
  document.body.appendChild(btn);

  // "Make another" ke saath hi dikhe
  new MutationObserver(() => {
    btn.style.display = $('again').classList.contains('show') ? 'block' : 'none';
  }).observe($('again'), { attributes: true, attributeFilter: ['class'] });

  btn.addEventListener('click', async () => {
    const data = { flower: document.body.dataset.flower };
    for (const id of TEXT) data[id] = $(id).value;
    for (const id of PHOTOS) data[id] = $(id).files[0] || null;
    try {
      await store((s) => s.put(data, 'draft'));
      location.reload();
    } catch (err) {
      console.error(err);
      btn.textContent = '✗ Could not save details';
    }
  });

  restore().catch(console.error);
}