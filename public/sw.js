// İki satırı elle değiştirme: dosyalar değişince "node tools/surum.mjs" yazar.
const HASHES = {"./":"e0cc21fc5623fbb7","styles.css":"ee010447ed75802d","ui.js":"445e48df6446c162","map.js":"ffb79fab0fdb0aae","sim.js":"1cbf8fcf8ac7e867","talk.js":"4d984fd32a433a47","manifest.json":"b5335fc7ee03b2ab"};
const VERSION = 'c053bb2b';
const CACHE = `kasaba-${VERSION}`;
const ICONS = ['icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];

// Sunucunun ara belleği yayından sonra bir süre eski dosya verebilir. Parmak izi tutmazsa kurulum
// başarısız olur: eski sürüm bütün hâlde çalışmaya devam eder, tarayıcı sonraki açılışta yeniden dener.
async function store(cache, asset) {
  const r = await fetch(asset, { cache: 'reload' });
  if (!r.ok) throw new Error(`${asset}: ${r.status}`);
  if (HASHES[asset]) {
    const text = (await r.clone().text()).replace(/\r/g, '');
    const sum = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
    const hex = [...sum].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 16);
    if (hex !== HASHES[asset]) throw new Error(`${asset}: eski sürüm geldi`);
  }
  await cache.put(asset, r);
}
self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE).then(c => Promise.all([...Object.keys(HASHES), ...ICONS].map(a => store(c, a)))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('kasaba-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true })).then(hit => hit || fetch(e.request)));
});
