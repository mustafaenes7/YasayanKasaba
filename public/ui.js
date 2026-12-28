import * as sim from './sim.js';
import { TownMap, PLACES, whereIs, lookOf } from './map.js';

const KEY = 'yasayan-kasaba:v1';
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const lira = n => `${Math.round(n).toLocaleString('tr-TR')} ₺`;
const WEATHER = { gunesli: 'Güneşli', bulutlu: 'Bulutlu', yagmurlu: 'Yağmurlu', karli: 'Karlı', firtina: 'Fırtına' };
const wide = matchMedia('(min-width: 900px)');
const moodWord = m => (m > 80 ? 'Havalara uçuyor' : m > 64 ? 'Keyfi yerinde' : m > 48 ? 'İdare ediyor' : m > 32 ? 'Canı sıkkın' : 'Çok mutsuz');
const moodColor = m => (m > 64 ? 'var(--good)' : m > 40 ? 'var(--mid)' : 'var(--bad)');

let w = null, last = Date.now(), speed = 1, issue = null, sheet = null, seenDay = 0;

// ---------- Kayıt ----------
function save() {
  if (!w) return;
  try { localStorage.setItem(KEY, JSON.stringify({ last, seenDay, world: w })); }
  catch { toast('Kayıt yapılamadı. Tarayıcının depolama alanı dolu olabilir.'); }
}
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && sim.isValidWorld(s.world)) { w = s.world; last = Number(s.last) || Date.now(); seenDay = s.seenDay ?? w.day; return true; }
  } catch { /* bozuk kayıt: yeni kasaba ekranı açılır */ }
  return false;
}

// ---------- Zaman ----------
function tick() {
  const now = Date.now(), diff = now - last;
  last = now;
  if (diff <= 0) return; // cihaz saati geri alınmış
  const away = diff > 30_000, from = w.day;
  const days = sim.advance(w, diff / sim.REAL_MS_PER_DAY * 24 * (away ? 1 : speed));
  if (!days) return;
  save();
  if (sheet?.person && !sim.byId(w, sheet.person)) closeSheet();
  refresh();
  if (away) showDigest(from, w.day - from);
}

function frame(t) {
  if (w) {
    tick();
    if (wide.matches || document.body.dataset.tab === 'harita') map.draw(w, t);
    drawHud();
  }
  requestAnimationFrame(frame);
}

const set = (sel, text) => { const el = $(sel); if (el.textContent !== text) el.textContent = text; };
function drawHud() {
  const m = Math.floor(w.clock * 60);
  set('#town-name', w.name);
  set('#town-date', sim.dateText(w.day) + (sim.isMarketDay(w.day) ? ', pazar kuruldu' : ''));
  set('#town-clock', `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);
  set('#town-weather', w.weather === 'gunesli' && (w.clock < 6 || w.clock > 20.5) ? 'Açık gece' : WEATHER[w.weather]);
}

// ---------- Portre ----------
function face(p, size = 44) {
  const k = lookOf(p), long = p.sex === 'f';
  const mouth = p.mood > 60 ? 'M18 31q6 6 12 0' : p.mood > 38 ? 'M19 32h10' : 'M18 34q6-6 12 0';
  return `<svg class="face" width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true">
    <rect width="48" height="48" rx="14" fill="${k.shirt}" opacity=".28"/>
    ${long ? `<rect x="11" y="13" width="26" height="27" rx="12" fill="${k.scarf ? k.shirt : k.hair}"/>` : ''}
    <path d="M8 48c1-10 8-13 16-13s15 3 16 13z" fill="${k.shirt}"/><circle cx="24" cy="24" r="11" fill="${k.skin}"/>
    <path d="M12.5 24C11 12 18 9 24 9s13 3 11.5 15C33 18 30 16.5 24 16.500S15 18 12.5 24z" fill="${k.scarf ? k.shirt : k.hair}"/>
    ${k.beard ? `<path d="M13 26q0 12 11 12t11-12q-3 4-11 4t-11-4z" fill="${k.hair}"/>` : ''}
    <circle cx="20" cy="24" r="1.5" fill="#26201d"/><circle cx="28" cy="24" r="1.5" fill="#26201d"/>
    <path d="${mouth}" fill="none" stroke="${k.beard ? '#fff' : '#7a3b30'}" stroke-width="1.8" stroke-linecap="round"/></svg>`;
}
const personRow = (p, extra = '') => `<button class="row" data-person="${p.id}">${face(p)}<span class="row-main"><b>${esc(sim.full(p))}</b><small>${esc(extra || sim.jobTitle(w, p))}</small></span><i class="mood" style="background:${moodColor(p.mood)}" title="${moodWord(p.mood)}"></i></button>`;

// ---------- Paneller ----------
function refresh() {
  let tab = document.body.dataset.tab;
  if (tab === 'harita' && wide.matches) tab = 'gazete';
  document.querySelectorAll('.tabs button').forEach(b => (b.ariaCurrent = b.dataset.tab === tab ? 'page' : null));
  if (tab === 'gazete') seenDay = w.day;
  $('#news-dot').hidden = seenDay >= w.day;
  const y = $('#panel').scrollTop;
  $('#panel').innerHTML = tab === 'gazete' ? paper() : tab === 'halk' ? folk() : tab === 'kasaba' ? town() : '';
  $('#panel').scrollTop = y;
  if (sheet) drawSheet();
}
function go(tab) {
  document.body.dataset.tab = tab; issue = null; closeSheet(); refresh(); $('#panel').scrollTop = 0;
}

function story(n, lead) {
  const people = n.p.map(id => sim.byId(w, id)).filter(Boolean).slice(0, 3);
  return `<article class="story ${lead ? 'lead' : ''}">
    <h3>${esc(n.t)}</h3><p>${esc(n.b)}</p>
    ${people.length ? `<div class="cast">${people.map(p => `<button data-person="${p.id}">${face(p, 26)}${esc(p.name)}</button>`).join('')}</div>` : ''}</article>`;
}

function paper() {
  const newest = Math.max(0, w.day - 1), day = issue ?? newest;
  const news = w.news.filter(n => n.d === day).sort((a, b) => b.w - a.w);
  const h = w.history.find(x => x.d === day + 1);
  const oldest = Math.max(0, w.day - 30);
  const jobs = w.shops.filter(s => s.open && !sim.KINDS[s.kind].public && s.cash > 170 && sim.workersOf(w, s.kind).length < sim.KINDS[s.kind].max - 1);
  const closed = w.shops.filter(s => !s.open);
  return `<div class="paper">
    <div class="issue-nav"><button data-issue="${day - 1}" ${day <= oldest ? 'disabled' : ''}>Önceki sayı</button><button data-issue="${day + 1}" ${day >= newest ? 'disabled' : ''}>Sonraki sayı</button></div>
    <h2 class="masthead">${esc(w.name)} Postası</h2>
    <p class="dateline"><span>Sayı ${day + 1}</span><span>${sim.dateText(day)}</span><span>${WEATHER[h?.wx ?? w.weather]}</span></p>
    ${news.length ? news.map((n, i) => story(n, i === 0)).join('') : '<article class="story lead"><h3>Kasabada sakin bir gün</h3><p>Muhabirimiz bütün gün meydanda bekledi. Bir güvercin kondu, bir güvercin uçtu.</p></article>'}
    ${day === newest && (jobs.length || closed.length) ? `<aside class="ads"><h4>İlanlar</h4>
      ${jobs.map(s => `<p>${esc(sim.shopName(w, s.kind))} için eleman aranıyor.</p>`).join('')}
      ${closed.map(s => `<p>Devren kiralık: ${sim.KINDS[s.kind].label.toLocaleLowerCase('tr')}. Belediyeye başvurun.</p>`).join('')}</aside>` : ''}
  </div>`;
}

function folk() {
  const by = (a, b) => a.name.localeCompare(b.name, 'tr');
  const adults = w.people.filter(sim.isAdult).sort(by), kids = w.people.filter(p => !sim.isAdult(p)).sort(by);
  return `<div class="pad"><h2>${w.people.length} kişi yaşıyor</h2><p class="lede">Sağdaki renk moralini gösterir. Hikâyesi için birine dokun.</p>
    <div class="rows">${adults.map(p => personRow(p)).join('')}</div>
    ${kids.length ? `<h2>Çocuklar</h2><div class="rows">${kids.map(p => personRow(p, `${p.age} yaşında, öğrenci`)).join('')}</div>` : ''}</div>`;
}

function chart(field, label, format, color) {
  const pts = w.history.slice(-60), v = pts.map(p => p[field]);
  if (pts.length < 3) return `<figure class="chart"><figcaption>${label}<b>${format(v.at(-1))}</b></figcaption><p class="lede">Grafik birkaç gün sonra oluşacak.</p></figure>`;
  const min = Math.min(...v), span = Math.max(...v) - min || 1;
  const line = v.map((n, i) => `${(i / (v.length - 1) * 296 + 2).toFixed(1)},${(62 - (n - min) / span * 54).toFixed(1)}`);
  return `<figure class="chart"><figcaption>${label}<b>${format(v.at(-1))}</b></figcaption>
    <svg viewBox="0 0 300 66" role="img" aria-label="${label}: son ${v.length} günde en düşük ${format(min)}, en yüksek ${format(min + span)}"><polyline points="${line.join(' ')}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>
    <p class="scale"><span>Son ${v.length} gün</span><span>${format(min)} ile ${format(Math.max(...v))} arası</span></p></figure>`;
}
const health = s => (!s.open ? ['Kapalı', 'var(--muted)'] : s.red > 4 ? ['Batmak üzere', 'var(--bad)'] : s.cash < 40 ? ['Zor durumda', 'var(--mid)'] : s.cash > 170 ? ['Çok iyi', 'var(--good)'] : ['İyi', 'var(--good)']);

function town() {
  const h = w.history.at(-1), best = [...w.news].sort((a, b) => b.w - a.w || b.d - a.d).slice(0, 8);
  return `<div class="pad"><h2>${esc(w.name)} bugün</h2>
    <dl class="facts"><div><dt>Nüfus</dt><dd>${h.pop}</dd></div><div><dt>İşsiz</dt><dd>${h.jobless}</dd></div><div><dt>Düğün</dt><dd>${w.stats.weddings}</dd></div><div><dt>Kavga</dt><dd>${w.stats.fights}</dd></div><div><dt>İflas</dt><dd>${w.stats.bankrupt}</dd></div><div><dt>Belediye kasası</dt><dd>${lira(w.treasury)}</dd></div></dl>
    ${chart('mood', 'Ortalama moral', n => `${Math.round(n)}/100`, 'var(--accent)')}${chart('money', 'Kişi başı para', lira, 'var(--teal)')}
    <h2>Dükkânlar</h2><div class="rows">${w.shops.filter(s => !sim.KINDS[s.kind].public).map(s => { const [t, c] = health(s); return `<button class="row" data-place="${s.kind}"><span class="row-main"><b>${esc(sim.shopName(w, s.kind))}</b><small>${s.open ? `${sim.workersOf(w, s.kind).length} çalışan` : 'Yeni sahibini bekliyor'}</small></span><span class="state" style="--c:${c}">${t}</span></button>`; }).join('')}</div>
    <h2>Unutulmayanlar</h2><ol class="annals">${best.map(n => `<li><b>${esc(n.t)}</b><small>${sim.dateText(n.d)}</small></li>`).join('')}</ol>
    <h2>Kayıt</h2><p class="lede">Kasaba yalnızca bu cihazda duruyor. Tarayıcı verisini silmeden ya da cihaz değiştirmeden önce yedek al.</p>
    <div class="actions"><button class="btn" data-act="export">Yedek al</button><button class="btn" data-act="import">Yedekten yükle</button><button class="btn danger" data-act="new">Yeni kasaba kur</button></div></div>`;
}

// ---------- Ayrıntı ----------
function openSheet(s) { sheet = s; map.selected = s.person ?? null; map.follow = false; drawSheet(); $('#sheet').scrollTop = 0; }
function closeSheet() { sheet = null; map.selected = null; map.follow = false; $('#sheet').hidden = true; document.body.classList.remove('has-sheet'); }

function activity(p) {
  const at = whereIs(w, p), place = at.place;
  if (p.role === 'bekci' && !at.hidden && (w.clock > 20 || w.clock < 6.5)) return 'Gece devriyesinde';
  const name = place === 'meydan' ? 'meydan' : place.startsWith('ev:') ? 'ev' : sim.shopName(w, place);
  if (at.walking) return place === 'meydan' ? 'Meydana doğru yürüyor' : place.startsWith('ev:') ? 'Evine dönüyor' : `Yolda: ${name}`;
  if (at.hidden) return w.clock > 22.5 || w.clock < 7 ? 'Evinde uyuyor' : 'Evinde';
  return place === 'meydan' ? 'Meydanda' : p.job === place ? 'İşinin başında' : `Şu an burada: ${name}`;
}

function drawSheet() {
  const el = $('#sheet'); el.hidden = false; document.body.classList.add('has-sheet');
  const close = '<button class="close" data-act="close" aria-label="Kapat">&times;</button>';
  if (sheet.person) {
    const p = sim.byId(w, sheet.person), rels = sim.relationsOf(w, p.id);
    const partner = p.partner && sim.byId(w, p.partner);
    const group = (title, list) => (list.length ? `<h3>${title}</h3><div class="people">${list.map(r => `<button data-person="${r.other.id}">${face(r.other, 34)}<span>${esc(r.other.name)}</span></button>`).join('')}</div>` : '');
    const family = rels.filter(r => r.s === 'es' || r.other.fam === p.fam || r.other.parents.includes(p.id));
    for (const o of w.people) if (o !== p && (p.parents.includes(o.id) || o.parents.includes(p.id) || o.fam === p.fam) && !family.some(r => r.other === o)) family.push({ other: o });
    const others = rels.filter(r => !family.some(f => f.other === r.other));
    el.innerHTML = `${close}<div class="who">${face(p, 68)}<div><h2>${esc(sim.full(p))}</h2><p>${p.age} yaşında, ${esc(sim.jobTitle(w, p).toLocaleLowerCase('tr'))}</p><p class="now">${esc(activity(p))}</p></div></div>
      <div class="meter"><span>${moodWord(p.mood)}</span><i><b style="width:${p.mood}%;background:${moodColor(p.mood)}"></b></i></div>
      <p class="tags">${p.traits.map(t => `<span>${sim.TRAITS[t]}</span>`).join('')}${sim.isAdult(p) ? `<span>${lira(p.money)}</span>` : ''}${partner ? `<span>${sim.relOf(w, p.id, partner.id).s === 'es' ? 'Evli' : `Sevgilisi ${esc(partner.name)}`}</span>` : ''}</p>
      <button class="btn wide" data-act="follow">Haritada takip et</button>
      ${group('Ailesi', family)}${group('Sevdikleri', others.filter(r => r.v > 35).slice(0, 5))}${group('Geçinemedikleri', others.filter(r => r.v < -28).reverse().slice(0, 5))}
      <h3>Hatırladıkları</h3>${p.mem.length ? `<ol class="annals">${[...p.mem].reverse().map(m => `<li><b>${esc(m.t)}</b><small>${sim.dateText(m.d)}</small></li>`).join('')}</ol>` : '<p class="lede">Henüz anlatacak bir şeyi yok.</p>'}`;
  } else {
    const pl = PLACES[sheet.place], ev = pl.kind === 'ev';
    const crew = w.people.filter(p => (ev ? `ev:${p.home}` === pl.id : p.job === pl.kind)).sort((a, b) => b.boss - a.boss || b.age - a.age);
    const s = !ev && sim.shop(w, pl.kind), pub = s && sim.KINDS[pl.kind].public;
    const names = [...new Set(crew.filter(sim.isAdult).map(p => p.surname))];
    el.innerHTML = `${close}<h2>${ev ? (names.length ? `${esc(names.join(' ve '))} evi` : 'Boş ev') : esc(sim.shopName(w, pl.kind))}</h2>
      ${s && !pub ? `<p class="lede">${s.open ? `Kasada ${lira(s.cash)} var. Dünkü geliri ${lira(s.today)}.` : `${sim.dateText(s.closedDay)} gününden beri kapalı.`}</p>${s.open ? `<div class="meter"><span>İtibarı</span><i><b style="width:${s.rep}%;background:var(--teal)"></b></i></div>` : ''}` : ''}
      ${pl.kind === 'belediye' ? `<p class="lede">Kasasında ${lira(w.treasury)} var. Yeterince birikince şenlik düzenler.</p>` : ''}
      ${crew.length ? `<div class="rows">${crew.map(p => personRow(p)).join('')}</div>` : '<p class="lede">Şu an kimse yok.</p>'}`;
  }
}

// ---------- Pencereler ----------
const dialog = $('#dialog');
function toast(text) {
  document.querySelector('.toast')?.remove();
  const t = document.createElement('div'); t.className = 'toast'; t.role = 'status'; t.textContent = text; document.body.append(t);
  setTimeout(() => t.remove(), 4000);
}

function showDigest(from, days) {
  const top = sim.digest(w, from, 4);
  if (dialog.open) dialog.close();
  dialog.className = 'paper';
  dialog.innerHTML = `<h2 class="masthead">Sen yokken</h2><p class="dateline"><span>${days} gün geçti</span><span>${sim.dateText(w.day)}</span></p>
    ${top.length ? top.map((n, i) => story({ ...n, p: [] }, i === 0)).join('') : '<article class="story lead"><h3>Pek bir şey olmadı</h3><p>Kasaba seni sakin karşılıyor.</p></article>'}
    <button class="btn wide primary" data-act="enter">Kasabaya gir</button>`;
  dialog.showModal(); dialog.scrollTop = 0;
}

const IDEAS = ['Çınaraltı', 'Yelkenli', 'Tuzluçayır', 'Kuşkonmaz', 'Eskiköprü', 'Ayvalıdere', 'Rüzgârlı', 'Taşhan'];
function showCreate(cancel) {
  dialog.className = 'create'; dialog.dataset.locked = cancel ? '' : '1';
  dialog.innerHTML = `<form method="dialog" id="create-form"><h2>Kasabanın adı ne olsun?</h2>
    <p>İçinde 28 kişi yaşayacak. Gerçek hayatta bir saat, orada bir gün. Uygulamayı kapatsan da hayat sürecek.</p>
    <label for="name">Kasaba adı</label><input id="name" maxlength="18" required autocomplete="off" value="${IDEAS[Math.floor(Math.random() * IDEAS.length)]}">
    ${cancel ? '<p class="warn">Şimdiki kasaba silinecek. Saklamak istersen önce yedek al.</p>' : ''}
    <button class="btn wide primary">${cancel ? 'Eskisini sil ve yenisini kur' : 'Kasabayı kur'}</button>
    ${cancel ? '<button type="button" class="btn wide" data-act="cancel">Vazgeç</button>' : ''}</form>`;
  if (!dialog.open) dialog.showModal();
}

function start(world, at = Date.now()) {
  w = world; last = at; seenDay = w.day; issue = null; setSpeed(1);
  map.sheetKey = ''; closeSheet(); document.body.dataset.tab = 'harita'; save(); refresh();
}
function setSpeed(n) {
  speed = n; document.querySelectorAll('.speed button').forEach(b => (b.ariaPressed = String(Number(b.dataset.speed) === n)));
}

function exportTown() {
  save();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([localStorage.getItem(KEY)], { type: 'application/json' }));
  a.download = `kasaba-gun-${w.day}.json`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

// ---------- Olaylar ----------
const ACTIONS = {
  close: closeSheet, export: exportTown, import: () => $('#import-file').click(), new: () => showCreate(true),
  cancel: () => dialog.close(), enter: () => dialog.close(),
  follow: () => {
    const p = sim.byId(w, sheet.person), at = whereIs(w, p), spot = at.hidden ? PLACES[at.place] : at;
    if (document.body.dataset.tab !== 'harita' && !wide.matches) document.body.dataset.tab = 'harita';
    $('#sheet').hidden = true; document.body.classList.remove('has-sheet'); sheet = null; refresh();
    map.selected = p.id; map.focus(spot.x, spot.y, 2); map.follow = true;
  },
};
document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  if (d.act) ACTIONS[d.act]();
  else if (d.person) openSheet({ person: Number(d.person) });
  else if (d.place) openSheet({ place: d.place });
  else if (d.issue) { issue = Number(d.issue); refresh(); $('#panel').scrollTop = 0; }
  else if (d.speed) setSpeed(Number(d.speed));
  else if (d.tab) go(d.tab);
});
dialog.addEventListener('cancel', e => { if (dialog.dataset.locked === '1') e.preventDefault(); });
dialog.addEventListener('close', () => { if (!w) showCreate(false); });
dialog.addEventListener('submit', e => {
  e.preventDefault();
  const name = $('#name').value.trim();
  if (!name) return;
  dialog.dataset.locked = '';
  start(sim.createWorld(name, (Math.random() * 2 ** 31) | 0));
  dialog.close();
});
$('#import-file').addEventListener('change', async e => {
  const file = e.target.files[0]; e.target.value = '';
  if (!file) return;
  try {
    const s = JSON.parse(await file.text());
    if (!sim.isValidWorld(s.world)) throw new Error();
    if (!confirm(`"${s.world.name}" yüklenecek ve şimdiki kasabanın yerine geçecek. Devam edilsin mi?`)) return;
    start(s.world, Math.min(Number(s.last) || Date.now(), Date.now()));
  } catch { toast('Bu dosya bir kasaba yedeği değil ya da bozulmuş.'); }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && sheet && !dialog.open) closeSheet(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
addEventListener('pagehide', save);
wide.addEventListener('change', () => w && refresh());
setInterval(() => { if (w && sheet?.person && !document.hidden) { const n = $('#sheet .now'); if (n) n.textContent = activity(sim.byId(w, sheet.person)); } }, 1000);

const map = new TownMap($('#map'), hit => openSheet(hit));
if (load()) refresh(); else showCreate(false);
requestAnimationFrame(frame);

if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
