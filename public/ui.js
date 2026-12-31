import * as sim from './sim.js';
import * as talk from './talk.js';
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
  if (sheet?.talk || sheet?.ear) { if (diff <= 30_000) return; closeSheet(); } // konuşurken zaman durur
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
  const me = sim.mePerson(w);
  set('#me-chip', me ? `${me.name}: ${w.player.energy} hamle` : 'Kasabaya taşın');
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
const personRow = (p, extra = '') => `<button class="row" data-person="${p.id}">${face(p)}<span class="row-main"><b>${esc(sim.full(p))}</b><small>${esc((p.id === w.me ? 'Sen, ' : '') + (extra || sim.jobTitle(w, p)))}</small></span><i class="mood" style="background:${moodColor(p.mood)}" title="${moodWord(p.mood)}"></i></button>`;

// ---------- Paneller ----------
function refresh() {
  let tab = document.body.dataset.tab;
  if (tab === 'harita' && wide.matches) tab = 'gazete';
  document.querySelectorAll('.tabs button').forEach(b => (b.ariaCurrent = b.dataset.tab === tab ? 'page' : null));
  if (tab === 'gazete') seenDay = w.day;
  $('#news-dot').hidden = seenDay >= w.day;
  const y = $('#panel').scrollTop;
  $('#panel').innerHTML = tab === 'gazete' ? paper() : tab === 'halk' ? folk() : tab === 'kasaba' ? town() : tab === 'ben' ? mine() : '';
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
// Şu an birinin yanında duran kişi: kulak misafirliği için
function companion(p) {
  const at = whereIs(w, p);
  if (at.hidden) return null;
  return w.people.filter(o => o !== p && o.id !== w.me).map(o => ({ o, q: whereIs(w, o) }))
    .filter(({ q }) => !q.hidden && Math.hypot(q.x - at.x, q.y - at.y) < 60)
    .sort((a, b) => Math.hypot(a.q.x - at.x, a.q.y - at.y) - Math.hypot(b.q.x - at.x, b.q.y - at.y))[0]?.o ?? null;
}
const feeling = v => (v > 65 ? 'Seni çok seviyor' : v > 28 ? 'Seni seviyor' : v > 8 ? 'Sana ısınıyor' : v > -10 ? 'Seni pek tanımıyor' : v > -40 ? 'Senden hoşlanmıyor' : 'Sana düşman');

function meActions(p) {
  if (p.id === w.me) return '<button class="btn wide primary" data-act="me">Bana ait her şey</button>';
  if (!w.me) return '<button class="btn wide primary" data-act="me">Konuşmak için kasabaya taşın</button>';
  const block = talk.talkBlock(w, p), pal = companion(p), v = sim.relOf(w, w.me, p.id).v;
  return `<p class="feeling">${feeling(v)}</p>
    <button class="btn wide primary" data-talk="${p.id}" ${block ? 'disabled' : ''}>${esc(sim.ek(p.name, 'le'))} konuş</button>
    ${block ? `<p class="lede why">${esc(block)}</p>` : ''}${block?.includes('uyuyor') ? '<button class="btn wide" data-act="sleep">Sabaha kadar uyu</button>' : ''}
    ${pal ? `<button class="btn wide" data-ear="${p.id}-${pal.id}" ${talk.eavesdropBlock(w) ? 'disabled' : ''}>${esc(sim.ek(pal.name, 'le'))} ne konuşuyor, dinle</button>` : ''}`;
}

function drawTalk(el) {
  const c = sheet.talk, p = sim.byId(w, c.who), me = sim.mePerson(w), v = sim.relOf(w, me.id, p.id).v;
  el.innerHTML = `<div class="talk"><div class="who">${face(p, 60)}<div><h2>${esc(p.name)}</h2><p>${esc(sim.jobTitle(w, p))}, ${moodWord(p.mood).toLocaleLowerCase('tr')}</p><p class="now">${feeling(v)}</p></div></div>
    <div class="log" role="log">${c.log.map(l => `<p class="${l.by}">${esc(l.t)}</p>`).join('')}</div>
    <div class="options">${c.over ? '<button class="btn wide primary" data-act="endtalk">Yoluna devam et</button>'
    : c.options.map((o, i) => `<button class="opt" data-opt="${i}" ${talk.canPick(w, o) ? '' : 'disabled'}><span>${esc(o.t)}</span>${o.cost ? `<small>${lira(o.cost)}${talk.canPick(w, o) ? '' : ', paran yetmiyor'}</small>` : ''}</button>`).join('')}</div></div>`;
  el.scrollTop = el.scrollHeight;
}
function drawEar(el) {
  const e = sheet.ear, a = sim.byId(w, e.a), b = sim.byId(w, e.b);
  el.innerHTML = `<div class="talk"><h2>${esc(a.name)} ile ${esc(b.name)}</h2><p class="lede">${e.hushed ? 'Seni fark ettiler.' : 'Seni fark etmediler.'}</p>
    <div class="log" role="log">${e.lines.map(([id, t]) => { const p = sim.byId(w, id); return `<div class="heard ${id === e.a ? '' : 'other'}">${face(p, 34)}<p class="npc"><b>${esc(p.name)}</b>${esc(t)}</p></div>`; }).join('')}</div>
    <button class="btn wide primary" data-act="endtalk">Uzaklaş</button></div>`;
}
function beginTalk(id) {
  const c = talk.startTalk(w, id);
  if (!c) return refresh();
  openSheet({ talk: c }); map.selected = id; save();
}
function pickOption(i) {
  talk.choose(w, sheet.talk, i); save(); drawSheet();
  $('#sheet .options button')?.focus({ preventScroll: true });
}
function beginEar(pair) {
  const [a, b] = pair.split('-').map(Number), e = talk.eavesdrop(w, a, b);
  if (e) { openSheet({ ear: e }); save(); }
}

// ---------- Ben ----------
function mine() {
  const me = sim.mePerson(w);
  if (!me) return `<div class="pad"><h2>Sen de taşın</h2><p class="lede">${esc(w.name)} seni bekliyor. Kendi karakterinle insanlarla konuşur, iş bulur, dost ya da düşman edinirsin. Uygulama kapalıyken karakterin kendi hayatını sürdürür.</p><button class="btn wide primary" data-act="join">Karakterini oluştur</button></div>`;
  const e = w.player.energy, rels = sim.relationsOf(w, me.id), empty = w.shops.filter(s => !s.open);
  const near = w.people.filter(p => p !== me && !talk.talkBlock(w, p) && !whereIs(w, p).hidden).sort((a, b) => sim.relOf(w, me.id, b.id).v - sim.relOf(w, me.id, a.id).v);
  const can = !me.boss && me.money >= talk.SHOP_PRICE && e > 1;
  return `<div class="pad"><div class="who">${face(me, 68)}<div><h2>${esc(sim.full(me))}</h2><p>${me.age} yaşında, ${esc(sim.jobTitle(w, me).toLocaleLowerCase('tr'))}</p><p class="now">${esc(activity(me))}</p></div></div>
    <dl class="facts"><div><dt>Hamle</dt><dd>${e}</dd></div><div><dt>Paran</dt><dd>${lira(me.money)}</dd></div><div><dt>Moralin</dt><dd>${Math.round(me.mood)}</dd></div></dl>
    <p class="lede">Her kasaba günü ${sim.DAILY_ENERGY} hamle gelir, en çok ${sim.MAX_ENERGY} birikir. Konuşmak, dinlemek ve günlük iş birer hamle.</p>
    <div class="actions"><button class="btn" data-act="gig" ${e ? '' : 'disabled'}>Günlük iş yap</button><button class="btn" data-act="sleep">Sabaha kadar uyu</button>${me.job && !me.boss ? '<button class="btn danger" data-act="quit">İşten ayrıl</button>' : ''}</div>
    <h2>Sen yokken ne yapsın?</h2><div class="orders" role="group" aria-label="Karakterine talimat">${Object.entries(sim.ORDERS).map(([k, t]) => `<button data-order="${k}" aria-pressed="${w.player.order === k}">${t}</button>`).join('')}</div>
    ${sim.has(me, 'kavgaci') ? '<p class="lede">Kavgacı biri olduğun için beladan uzak durma talimatını dinlemez.</p>' : ''}
    ${empty.length ? `<h2>Sahipsiz dükkânlar</h2><div class="rows">${empty.map(s => `<div class="row"><span class="row-main"><b>${sim.KINDS[s.kind].label}</b><small>${talk.SHOP_PRICE} ₺ ve 2 hamle</small></span><button class="btn" data-buy="${s.kind}" ${can ? '' : 'disabled'}>Devral</button></div>`).join('')}</div>` : ''}
    <h2>Şu an konuşabileceklerin</h2>${near.length ? `<div class="rows">${near.map(p => personRow(p)).join('')}</div>` : `<p class="lede">${e ? 'Dışarıda kimse yok. Halk sekmesinden evdekilere uğrayabilirsin.' : 'Bugünlük hamlen bitti.'}</p>`}
    ${rels.length ? `<h2>Seninle araları</h2><div class="rows">${rels.filter(r => Math.abs(r.v) > 8).map(r => personRow(r.other, r.s === 'es' ? 'Eşin' : r.s === 'sevgili' ? 'Sevgilin' : feeling(r.v))).join('')}</div>` : ''}
    <h2>Hatırladıkların</h2><ol class="annals">${[...me.mem].reverse().map(m => `<li><b>${esc(m.t)}</b><small>${sim.dateText(m.d)}</small></li>`).join('')}</ol></div>`;
}

function showJoin() {
  const looks = Array.from({ length: 10 }, () => 1 + Math.floor(Math.random() * 1e9));
  dialog.className = 'create'; dialog.dataset.locked = '';
  dialog.innerHTML = `<form method="dialog" id="join-form"><h2>Otobüsten kim iniyor?</h2>
    <div class="two"><div><label for="me-name">Adın</label><input id="me-name" maxlength="12" required autocomplete="off"></div><div><label for="me-surname">Soyadın</label><input id="me-surname" maxlength="14" required autocomplete="off"></div></div>
    <div class="two"><div><label for="me-age">Yaşın</label><input id="me-age" type="number" min="18" max="70" value="28" required inputmode="numeric"></div>
    <fieldset><legend>Cinsiyetin</legend><div class="chips"><label><input type="radio" name="sex" value="f" required><span>Kadın</span></label><label><input type="radio" name="sex" value="m"><span>Erkek</span></label></div></fieldset></div>
    <fieldset><legend>Görünüşün</legend><div class="faces" id="me-faces"></div></fieldset>
    <fieldset><legend>İki huyun</legend><div class="chips">${Object.entries(sim.TRAITS).map(([k, t]) => `<label><input type="checkbox" name="trait" value="${k}"><span>${t}</span></label>`).join('')}</div></fieldset>
    <p class="warn" id="me-warn" role="alert" hidden></p>
    <button class="btn wide primary">Kasabaya taşın</button><button type="button" class="btn wide" data-act="cancel">Şimdilik izleyeceğim</button></form>`;
  const form = $('#join-form');
  const faces = () => {
    const now = form.look?.value, sex = form.sex.value || 'm', age = Number(form['me-age'].value) || 28;
    $('#me-faces').innerHTML = looks.map((look, i) => `<label><input type="radio" name="look" value="${look}" ${String(look) === now || (!now && !i) ? 'checked' : ''} aria-label="Görünüş ${i + 1}">${face({ look, sex, age, mood: 62 }, 52)}</label>`).join('');
  };
  form.addEventListener('change', e => {
    if (e.target.name === 'sex' || e.target.id === 'me-age') faces();
    if (e.target.name === 'trait') {
      const on = [...form.querySelectorAll('[name=trait]:checked')].map(x => x.value);
      form.querySelectorAll('[name=trait]').forEach(x => (x.disabled = !x.checked && (on.length > 1 || on.some(t => !sim.canPairTraits(t, x.value)))));
    }
  });
  faces();
  if (!dialog.open) dialog.showModal();
}
function join() {
  const f = $('#join-form'), name = $('#me-name').value.trim(), surname = $('#me-surname').value.trim(), warn = t => { $('#me-warn').textContent = t; $('#me-warn').hidden = false; };
  const traits = [...f.querySelectorAll('[name=trait]:checked')].map(x => x.value);
  if (!name || !surname) return warn('Adını ve soyadını yaz.');
  if (traits.length !== 2) return warn('İki huy seçmelisin.');
  if (w.people.some(p => p.name.toLocaleLowerCase('tr') === name.toLocaleLowerCase('tr'))) return warn(`Kasabada zaten bir ${name} var. Karışmasın diye başka bir ad seç.`);
  sim.addPlayer(w, { name, surname, sex: f.sex.value, age: Number($('#me-age').value), look: Number(f.look.value), traits });
  save(); dialog.close(); go('ben'); toast(`${sim.ek(w.name, 'e')} hoş geldin ${name}! İlk hamlen birine selam vermek olsun.`);
}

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
  if (sheet.talk) return drawTalk(el);
  if (sheet.ear) return drawEar(el);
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
      ${meActions(p)}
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
  const top = sim.digest(w, from, 4), mem = (sim.mePerson(w)?.mem ?? []).filter(m => m.d >= from).slice(-3);
  if (dialog.open) dialog.close();
  dialog.className = 'paper';
  dialog.innerHTML = `<h2 class="masthead">Sen yokken</h2><p class="dateline"><span>${days} gün geçti</span><span>${sim.dateText(w.day)}</span></p>
    ${top.length ? top.map((n, i) => story({ ...n, p: [] }, i === 0)).join('') : '<article class="story lead"><h3>Pek bir şey olmadı</h3><p>Kasaba seni sakin karşılıyor.</p></article>'}
    ${mem.length ? `<aside class="ads"><h4>Bu arada sen</h4>${mem.map(m => `<p>${esc(m.t)}</p>`).join('')}</aside>` : ''}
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
  me: () => { if (w.me) go('ben'); else showJoin(); }, join: showJoin,
  endtalk: () => { closeSheet(); refresh(); },
  gig: () => { const t = talk.gig(w); if (t) toast(t); save(); refresh(); },
  quit: () => { if (confirm('İşinden ayrılmak istediğine emin misin?')) { talk.quitJob(w); save(); refresh(); } },
  sleep: () => { sim.advance(w, (w.clock < 7.5 ? 8 : 32) - w.clock); save(); refresh(); toast('Günaydın! Yeni bir gün başladı.'); },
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
  else if (d.talk) beginTalk(Number(d.talk));
  else if (d.opt) pickOption(Number(d.opt));
  else if (d.ear) beginEar(d.ear);
  else if (d.buy) { if (talk.buyVacant(w, d.buy)) toast('Dükkân artık senin. Hayırlı olsun!'); save(); refresh(); }
  else if (d.order) { w.player.order = d.order; save(); refresh(); }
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
  if (e.target.id === 'join-form') return join();
  const name = $('#name').value.trim();
  if (!name) return;
  dialog.dataset.locked = '';
  start(sim.createWorld(name, (Math.random() * 2 ** 31) | 0));
  showJoin();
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
