// Kasabanın simülasyon motoru. DOM'a dokunmaz; tarayıcıda, Node'da veya sunucuda aynı çalışır.
// Rastgelelik dünyanın içinde saklanan tohumdan gelir: aynı dünya + aynı süre = aynı sonuç.

export const VERSION = 1;
export const REAL_MS_PER_DAY = 3_600_000; // gerçek 1 saat = kasabada 1 gün
export const DAYS_PER_SEASON = 28;
export const SEASONS = ['İlkbahar', 'Yaz', 'Sonbahar', 'Kış'];
export const MAX_CATCHUP_DAYS = 730;

const WAGE = 11;
const TAX = 0.15;
const INPUT_COST = 0.35;
const MONEY_TARGET = 7000;

// ---------- Rastgelelik ----------
export function rnd(w) {
  w.rng = (w.rng + 0x6d2b79f5) | 0;
  let t = w.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const range = (w, a, b) => a + rnd(w) * (b - a);
export const int = (w, a, b) => Math.floor(range(w, a, b + 1));
export const pick = (w, arr) => arr[Math.floor(rnd(w) * arr.length)];
export const chance = (w, p) => rnd(w) < p;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Dünyanın durumunu değiştirmeyen sabit karma (günlük programlar, görünüş için)
export function hash(...nums) {
  let h = 2166136261;
  for (const n of nums) {
    h = Math.imul(h ^ (n | 0), 16777619);
    h ^= h >>> 13;
    h = Math.imul(h, 0x5bd1e995);
    h ^= h >>> 15;
  }
  return (h >>> 0) / 4294967296;
}

// ---------- Türkçe ekler ----------
const VOWELS = 'aeıioöuü';
function harmony(name) {
  const last = [...name.toLocaleLowerCase('tr')].filter(c => VOWELS.includes(c)).pop() ?? 'e';
  const back = 'aıou'.includes(last);
  const round = 'oöuü'.includes(last);
  return { two: back ? 'a' : 'e', four: back ? (round ? 'u' : 'ı') : (round ? 'ü' : 'i') };
}
export function ek(name, type) {
  const { two, four } = harmony(name);
  const end = name.toLocaleLowerCase('tr').slice(-1);
  const vowel = VOWELS.includes(end);
  const d = 'fstkçşhp'.includes(end) ? 't' : 'd';
  const s = {
    in: (vowel ? 'n' : '') + four + 'n',
    e: (vowel ? 'y' : '') + two,
    i: (vowel ? 'y' : '') + four,
    den: d + two + 'n',
    de: d + two,
    le: (vowel ? 'y' : '') + 'l' + two,
  }[type];
  return `${name}'${s}`;
}

// ---------- Sabit veriler ----------
const NAMES_F = ['Ayşe', 'Zeynep', 'Elif', 'Defne', 'Nermin', 'Sevgi', 'Hatice', 'Leyla', 'Gülay', 'Meryem', 'Perihan', 'Suna', 'Yıldız', 'Nazlı', 'Feride', 'Şükran', 'Derya', 'Bahar', 'Melike', 'İpek', 'Asuman', 'Hale', 'Çiğdem', 'Ferda', 'Aylin', 'Gonca'];
const NAMES_M = ['Murat', 'Kemal', 'Hasan', 'Orhan', 'Cemal', 'Rıza', 'Tahsin', 'Selim', 'Yusuf', 'Halil', 'Nuri', 'Ferit', 'Bekir', 'Tuncay', 'İlyas', 'Vedat', 'Sabri', 'Kerem', 'Ömer', 'Cevdet', 'Necati', 'Emin', 'Tarık', 'Burhan', 'Aziz', 'Poyraz'];
const SURNAMES = ['Karaca', 'Demirel', 'Yalçın', 'Toprak', 'Aksu', 'Balcı', 'Sönmez', 'Uçar', 'Kılınç', 'Pınar', 'Dağlı', 'Ersoy', 'Güneş', 'Kocatepe', 'Irmak', 'Çınar', 'Tekin', 'Bozkır', 'Özgür', 'Sarı', 'Değirmenci', 'Akbulut', 'Yörük', 'Kaya'];

export const TRAITS = {
  caliskan: 'Çalışkan', tembel: 'Rahatına düşkün', comert: 'Cömert', cimri: 'Eli sıkı',
  kavgaci: 'Kavgacı', sakin: 'Sakin', dedikoducu: 'Dedikoducu', romantik: 'Romantik',
  hirsli: 'Hırslı', maceraci: 'Maceracı', alingan: 'Alıngan', sakaci: 'Şakacı',
};
const OPPOSITE = { caliskan: 'tembel', tembel: 'caliskan', comert: 'cimri', cimri: 'comert', kavgaci: 'sakin', sakin: 'kavgaci', alingan: 'sakaci', sakaci: 'alingan' };

// cat: halkın ne için geldiği, exp: kişi başı günlük dış satış, own: "...'nin fırını"
export const KINDS = {
  ciftlik: { label: 'Çiftlik', own: 'çiftliği', cat: null, exp: 17, max: 4, boss: 'Çiftçi', worker: 'Çiftlik işçisi' },
  firin: { label: 'Fırın', own: 'fırını', cat: 'food', exp: 0, max: 2, boss: 'Fırıncı', worker: 'Fırın çalışanı' },
  bakkal: { label: 'Bakkal', own: 'bakkalı', cat: 'food', exp: 0, max: 2, boss: 'Bakkal', worker: 'Tezgâhtar' },
  balikci: { label: 'Balıkhane', own: 'balıkhanesi', cat: 'food', exp: 11, max: 2, boss: 'Balıkçı', worker: 'Tayfa' },
  kahve: { label: 'Kahvehane', own: 'kahvehanesi', cat: 'fun', exp: 0, max: 2, boss: 'Kahveci', worker: 'Garson' },
  terzi: { label: 'Terzi', own: 'terzihanesi', cat: 'goods', exp: 7, max: 2, boss: 'Terzi', worker: 'Terzi kalfası' },
  demirci: { label: 'Demirci', own: 'demirhanesi', cat: 'goods', exp: 8, max: 2, boss: 'Demirci', worker: 'Demirci kalfası' },
  hekim: { label: 'Muayenehane', own: 'muayenehanesi', cat: 'health', exp: 0, max: 1, boss: 'Hekim', worker: 'Hemşire' },
  belediye: { label: 'Belediye', cat: null, exp: 0, max: 2, public: true },
  okul: { label: 'Okul', cat: null, exp: 0, max: 1, public: true },
};
export const PUBLIC_ROLES = { baskan: ['belediye', 'Belediye başkanı'], bekci: ['belediye', 'Bekçi'], ogretmen: ['okul', 'Öğretmen'] };

// Harita yerleşimi: 4 sokak, her birinde 6 parsel. 'ev' konut.
export const LAYOUT = [
  ['ciftlik', 'ev', 'demirci', 'okul', 'ev', 'ev'],
  ['ev', 'ev', 'bakkal', 'belediye', 'ev', 'hekim'],
  ['ev', 'ev', 'firin', 'kahve', 'ev', 'ev'],
  ['ev', 'ev', 'terzi', 'ev', 'ev', 'balikci'],
];

// ---------- Sorgular ----------
export const byId = (w, id) => w.people.find(p => p.id === id);
export const shop = (w, kind) => w.shops.find(s => s.kind === kind);
export const isAdult = p => p.age >= 18;
export const full = p => `${p.name} ${p.surname}`;
export const seasonOf = day => Math.floor(day / DAYS_PER_SEASON) % 4;
export const yearOf = day => Math.floor(day / (DAYS_PER_SEASON * 4)) + 1;
export const dateText = day => `${(day % DAYS_PER_SEASON) + 1} ${SEASONS[seasonOf(day)]}, ${yearOf(day)}. yıl`;
export const isMarketDay = day => day % 7 === 6;

const key = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`);
export const relOf = (w, a, b) => w.rel[key(a, b)] ?? { v: 0, s: '' };
export function relMut(w, a, b) { return (w.rel[key(a, b)] ??= { v: 0, s: '', d: w.day }); }

export const has = (p, t) => p.traits.includes(t);
export const workersOf = (w, kind) => w.people.filter(p => p.job === kind && !p.boss);
export const ownerOf = (w, kind) => w.people.find(p => p.job === kind && p.boss);
export const kin = (a, b) => a.fam === b.fam || a.partner === b.id || a.parents.includes(b.id) || b.parents.includes(a.id);

export function jobTitle(w, p) {
  if (!isAdult(p)) return 'Öğrenci';
  if (p.role) return PUBLIC_ROLES[p.role][1];
  if (p.job) return p.boss ? KINDS[p.job].boss : KINDS[p.job].worker;
  return 'İşsiz';
}
export function shopName(w, kind) {
  const o = ownerOf(w, kind);
  return o ? `${ek(o.name, 'in')} ${KINDS[kind].own}` : KINDS[kind].label;
}
export function relationsOf(w, id) {
  const list = [];
  for (const [k, r] of Object.entries(w.rel)) {
    const [a, b] = k.split('-').map(Number);
    if (a !== id && b !== id) continue;
    const other = byId(w, a === id ? b : a);
    if (other) list.push({ other, v: r.v, s: r.s });
  }
  return list.sort((x, y) => y.v - x.v);
}

// ---------- Oyuncu ----------
export const MAX_ENERGY = 6, DAILY_ENERGY = 3;
export const ORDERS = { calis: 'İşine bak', sosyal: 'İnsan içine karış', uzak: 'Beladan uzak dur' };
export const mePerson = w => (w.me ? byId(w, w.me) : undefined);
const isMe = (w, p) => p.id === w.me;

export function addPlayer(w, o) {
  const p = newPerson(w, { sex: o.sex, age: clamp(Math.round(o.age) || 28, 18, 70), surname: o.surname, home: emptiestHome(w) });
  Object.assign(p, { name: o.name, traits: [...o.traits], look: o.look, money: 160, mood: 62 });
  w.me = p.id;
  w.player = { energy: DAILY_ENERGY, order: 'sosyal', talked: {}, deeds: {}, near: null, since: w.day };
  remember(w, p, `${ek(w.name, 'e')} taşındı`);
  report(w, Math.floor(w.clock), 7, 'yeni', `Kasabaya yeni biri geldi: ${full(p)}`, `${p.age} yaşında, tek bavulla indi. Meydandaki herkes dönüp baktı.`, [p], 'Otobüsten tek bavulla indi');
  return p;
}
export const canPairTraits = (a, b) => a !== b && OPPOSITE[a] !== b;

// ---------- Kuruluş ----------
function newPerson(w, o = {}) {
  const sex = o.sex ?? pick(w, ['f', 'm']);
  const used = new Set(w.people.map(p => p.name));
  const pool = (sex === 'f' ? NAMES_F : NAMES_M).filter(n => !used.has(n));
  const traits = [];
  while (traits.length < 2) {
    const t = pick(w, Object.keys(TRAITS));
    if (!traits.includes(t) && !traits.includes(OPPOSITE[t])) traits.push(t);
  }
  const p = {
    id: w.nextId++, name: pick(w, pool.length ? pool : (sex === 'f' ? NAMES_F : NAMES_M)), surname: o.surname ?? pick(w, SURNAMES),
    sex, age: o.age ?? int(w, 21, 62), traits, money: Math.round(range(w, 120, 380)), mood: int(w, 45, 70),
    job: null, boss: false, role: null, home: o.home ?? 0, fam: o.fam ?? w.nextFam++, partner: null, parents: o.parents ?? [],
    low: 0, idle: 0, mem: [], look: int(w, 1, 1e9),
  };
  w.people.push(p);
  return p;
}

export function createWorld(name, seed) {
  const w = {
    version: VERSION, name, seed, rng: seed | 0, day: 0, clock: 8, nextId: 1, nextFam: 1,
    people: [], rel: {}, news: [], history: [], treasury: 200, weather: 'gunesli',
    shops: Object.keys(KINDS).map(kind => ({ kind, open: true, cash: 0, rep: 60, red: 0, closedDay: 0, today: 0 })),
    stats: { weddings: 0, bankrupt: 0, left: 0, came: 0, fights: 0 },
  };
  const names = [...SURNAMES];
  const takeSurname = () => names.splice(Math.floor(rnd(w) * names.length), 1)[0];
  let home = 0;
  for (let i = 0; i < 6; i++, home++) {
    const surname = takeSurname();
    const a = newPerson(w, { sex: 'f', surname, home, age: int(w, 28, 55) });
    const b = newPerson(w, { sex: 'm', surname, home, age: int(w, 28, 58) });
    marry(w, a, b, true);
    if (i < 5) newPerson(w, { surname, home, age: int(w, 7, 14), fam: a.fam, parents: [a.id, b.id] }).money = 0;
  }
  for (let i = 0; i < 4; i++, home++) {
    const surname = takeSurname();
    const a = newPerson(w, { surname, home, age: int(w, 21, 40) });
    const b = newPerson(w, { surname, home, age: int(w, 21, 40), fam: a.fam });
    Object.assign(relMut(w, a.id, b.id), { v: int(w, 25, 70) });
  }
  for (let i = 0; i < 3; i++, home++) newPerson(w, { surname: takeSurname(), home });

  const free = w.people.filter(isAdult).sort((a, b) => hash(a.look) - hash(b.look));
  for (const kind of Object.keys(KINDS)) {
    if (KINDS[kind].public) continue;
    const s = shop(w, kind);
    s.cash = int(w, 150, 320); s.rep = int(w, 45, 75);
    Object.assign(free.pop(), { job: kind, boss: true });
  }
  for (const role of Object.keys(PUBLIC_ROLES)) Object.assign(free.pop(), { job: PUBLIC_ROLES[role][0], role });
  for (const kind of ['ciftlik', 'ciftlik', 'ciftlik', 'firin', 'bakkal', 'kahve', 'demirci', 'balikci', 'terzi']) free.pop().job = kind;

  const adults = w.people.filter(isAdult);
  for (const a of adults) for (const b of adults) {
    if (a.id < b.id && !w.rel[key(a.id, b.id)] && chance(w, 0.34)) relMut(w, a.id, b.id).v = int(w, -58, 62);
  }
  report(w, 8, 10, 'kurulus', `${w.name} kuruldu`, `${w.people.length} kişi, 14 ev ve 8 dükkânla ${w.name} hayata başladı. Bundan sonrasını kimse bilmiyor.`, []);
  for (const p of w.people) remember(w, p, `${ek(w.name, 'in')} ilk günü`);
  record(w);
  return w;
}

// ---------- Olay kaydı ----------
export function report(w, hour, weight, kind, title, body, people, memory) {
  const ids = people.map(p => p.id);
  w.news.push({ d: w.day, h: hour, w: weight, k: kind, t: title, b: body, p: ids });
  for (const p of people) remember(w, p, memory ?? title);
}
export function remember(w, p, text) {
  p.mem.push({ d: w.day, t: text });
  if (p.mem.length > 14) p.mem.shift();
}
function trimNews(w) {
  if (w.news.length <= 420) return;
  // Son 40 günü olduğu gibi tut, daha eskilerden yalnızca önemlileri sakla
  const recent = w.news.filter(n => n.d > w.day - 40 && (n.w > 1 || n.d > w.day - 32));
  const old = w.news.filter(n => n.d <= w.day - 40).sort((a, b) => b.w - a.w || b.d - a.d).slice(0, 120);
  w.news = [...old.sort((a, b) => a.d - b.d), ...recent.slice(-260)];
}

export const totalMoney = w => w.treasury + w.people.reduce((t, p) => t + p.money, 0) + w.shops.reduce((t, s) => t + Math.max(0, s.cash), 0);

function record(w) {
  const adults = w.people.filter(isAdult);
  w.history.push({
    d: w.day, wx: w.weather, pop: w.people.length, money: Math.round(adults.reduce((t, p) => t + p.money, 0) / adults.length),
    mood: Math.round(w.people.reduce((t, p) => t + p.mood, 0) / w.people.length),
    open: w.shops.filter(s => s.open && !KINDS[s.kind].public).length, jobless: adults.filter(p => !p.job).length,
  });
  if (w.history.length > 120) w.history.shift();
}

// ---------- Bir gün ----------
export function simulateDay(w) {
  if (w.player) w.player.energy = Math.min(MAX_ENERGY, w.player.energy + DAILY_ENERGY);
  for (const s of w.shops) s.today = 0;
  stepWeather(w);
  stepExports(w);
  stepSpending(w);
  stepWages(w);
  stepBusinesses(w);
  stepSocial(w);
  stepRomance(w);
  stepIncidents(w);
  stepMood(w);
  stepMigration(w);
  fillPublicRoles(w);
  writeShorts(w);
  w.day++;
  record(w);
  trimNews(w);
}

// Saati ilerletir; gece yarısını her geçişte o gün hesaplanır. Kaç gün geçtiğini döndürür.
export function advance(w, hours) {
  w.clock += clamp(hours, 0, MAX_CATCHUP_DAYS * 24);
  let days = 0;
  while (w.clock >= 24) { w.clock -= 24; simulateDay(w); days++; }
  return days;
}

function stepWeather(w) {
  const s = seasonOf(w.day);
  const r = rnd(w);
  w.weather = s === 3 ? (r < 0.4 ? 'karli' : r < 0.65 ? 'bulutlu' : r < 0.72 ? 'firtina' : 'gunesli')
    : r < [0.3, 0.1, 0.35][s] ? 'yagmurlu' : r < [0.5, 0.2, 0.6][s] ? 'bulutlu' : r > 0.985 ? 'firtina' : 'gunesli';
}

function stepExports(w) {
  const demand = clamp(2 - totalMoney(w) / MONEY_TARGET, 0.4, 1.7);
  const season = [1.05, 1.3, 1.25, 0.6][seasonOf(w.day)];
  for (const s of w.shops) {
    const k = KINDS[s.kind];
    if (!s.open || !k.exp) continue;
    const crew = w.people.filter(p => p.job === s.kind);
    let skill = crew.reduce((t, p) => t + (has(p, 'caliskan') ? 1.25 : has(p, 'tembel') ? 0.75 : 1), 0);
    if (s.kind === 'ciftlik') skill *= season * (w.weather === 'firtina' ? 0.3 : 1);
    if (s.kind === 'balikci' && w.weather === 'firtina') skill = 0;
    s.today += k.exp * skill * demand * range(w, 0.75, 1.25);
  }
}

function payShop(w, p, cat, amount) {
  const options = w.shops.filter(s => s.open && KINDS[s.kind].cat === cat);
  if (!options.length || p.money < 1) return;
  const sum = Math.min(amount, p.money);
  let best = null, bestScore = -Infinity;
  for (const s of options) {
    const o = ownerOf(w, s.kind);
    const like = o && o.id !== p.id ? relOf(w, p.id, o.id).v : 10;
    if (like < -55 && options.length > 1) continue; // küs olduğu dükkâna gitmez
    const score = s.rep * 0.5 + like * 0.3 + rnd(w) * 60;
    if (score > bestScore) { bestScore = score; best = s; }
  }
  if (!best) return;
  p.money -= sum;
  best.today += sum * (1 - INPUT_COST);
}

function stepSpending(w) {
  for (const p of w.people) {
    if (!isAdult(p)) {
      const parent = p.parents.map(id => byId(w, id)).filter(Boolean).sort((a, b) => b.money - a.money)[0];
      if (parent) payShop(w, parent, 'food', 3);
      continue;
    }
    const thrift = has(p, 'cimri') ? 0.7 : has(p, 'comert') ? 1.25 : 1;
    const wealth = clamp(p.money / 250, 0.4, 2.6);
    payShop(w, p, 'food', 4 + 1.5 * wealth);
    if (chance(w, 0.6)) payShop(w, p, 'fun', 3.2 * thrift * wealth);
    if (chance(w, 0.12)) payShop(w, p, 'goods', 13 * thrift * wealth);
    if (chance(w, seasonOf(w.day) === 3 ? 0.06 : 0.03)) payShop(w, p, 'health', 24);
  }
}

function stepWages(w) {
  if (w.treasury < 400) w.treasury += 14; // devlet ödeneği
  for (const s of w.shops) {
    if (KINDS[s.kind].public || !s.open) continue;
    const tax = s.today * TAX;
    w.treasury += tax;
    s.cash += s.today - tax;
    for (const p of workersOf(w, s.kind)) {
      if (s.cash > -60) { s.cash -= WAGE; p.money += WAGE; }
    }
    const o = ownerOf(w, s.kind);
    if (!o) continue;
    const draw = s.cash > 90 ? 6 + Math.min(24, (s.cash - 90) * 0.12) : s.cash > 15 ? 5 : 0;
    s.cash -= draw; o.money += draw;
  }
  const me = mePerson(w);
  if (me && w.player.order === 'calis') me.money += me.job ? 3 : 7; // fazla mesai ya da ufak tefek işler
  for (const p of w.people) {
    if (p.role && w.treasury > WAGE) { w.treasury -= WAGE; p.money += WAGE; }
    if (p.money > 600) { const t = (p.money - 600) * 0.004; p.money -= t; w.treasury += t; }
    if (isAdult(p) && !p.job && p.money < 40 && w.treasury > 60) { w.treasury -= 6; p.money += 6; }
  }
}

export function fire(w, p) { p.job = null; p.boss = false; p.role = null; p.idle = 0; }

function stepBusinesses(w) {
  for (const s of w.shops) {
    const k = KINDS[s.kind];
    if (k.public) continue;
    if (!s.open) { tryReopen(w, s); continue; }
    const o = ownerOf(w, s.kind);
    if (!o) { closeShop(w, s, null); continue; }

    s.rep = clamp(s.rep + range(w, -1.6, 1.6) + (has(o, 'caliskan') ? 0.3 : has(o, 'tembel') ? -0.3 : 0) + (55 - s.rep) * 0.01, 10, 98);

    if (chance(w, 0.008)) {
      const cost = int(w, 90, 260);
      s.cash -= cost;
      const what = { ciftlik: 'traktörü bozuldu', firin: 'fırının bacası çöktü', bakkal: 'deposunu su bastı', balikci: 'ağları parçalandı', kahve: 'ocağı yandı', terzi: 'dikiş makinesi kilitlendi', demirci: 'körüğü patladı', hekim: 'ilaç dolabı devrildi' }[s.kind];
      report(w, 11, 4, 'aksilik', `${ek(o.name, 'in')} ${what}`, `${shopName(w, s.kind)} için masraf ${cost} lira. ${has(o, 'sakaci') ? '"Buna da şükür, bina ayakta," dedi.' : 'Tamir birkaç gün sürecek.'}`, [o]);
    } else if (chance(w, 0.004)) {
      s.rep = clamp(s.rep + 18, 10, 98); s.cash += 70;
      report(w, 14, 4, 'basari', `${shopName(w, s.kind)} dilden dile dolaşıyor`, `Komşu kasabalardan bile gelen var. ${full(o)} siparişlere yetişemiyor.`, [o]);
    }

    if (s.cash < 0 && o.money > 260) { o.money -= 60; s.cash += 60; }
    if (s.cash < 0) s.red++; else s.red = Math.max(0, s.red - 2);

    const crew = workersOf(w, s.kind);
    if (s.red === 5 && crew.length) {
      const out = crew.sort((a, b) => relOf(w, o.id, a.id).v - relOf(w, o.id, b.id).v)[0];
      fire(w, out);
      changeRel(w, o, out, -30);
      report(w, 17, 5, 'isten', `${full(out)} işten çıkarıldı`, `${shopName(w, s.kind)} zor günler geçiriyor. ${out.name}, ${ek(o.name, 'e')} kırgın.`, [out, o]);
    }
    if (s.red > 11) { closeShop(w, s, o); continue; }

    if (s.cash > 170 && crew.length < k.max - 1 && chance(w, 0.2)) {
      const seekers = w.people.filter(p => isAdult(p) && !p.job && !isMe(w, p) && relOf(w, o.id, p.id).v > -40);
      if (seekers.length) {
        const p = seekers.sort((a, b) => relOf(w, o.id, b.id).v - relOf(w, o.id, a.id).v)[0];
        p.job = s.kind; p.idle = 0;
        changeRel(w, o, p, 10);
        report(w, 9, 3, 'is', `${full(p)} iş buldu`, `${ek(p.name, 'in')} yeni adresi ${shopName(w, s.kind)}.`, [p, o]);
      }
    }
  }
  for (const p of w.people) if (isAdult(p) && !p.job) p.idle++;
}

function closeShop(w, s, o) {
  const name = shopName(w, s.kind);
  const crew = workersOf(w, s.kind);
  s.open = false; s.closedDay = w.day; s.cash = 0; s.red = 0;
  crew.forEach(p => fire(w, p));
  if (o) {
    fire(w, o);
    o.mood = clamp(o.mood - 25, 0, 100);
    w.stats.bankrupt++;
    const tail = crew.length ? ` ${crew.map(p => p.name).join(' ve ')} da işsiz kaldı.` : '';
    report(w, 18, 9, 'iflas', `${name} kepenk indirdi`, `Haftalardır zarar eden ${full(o)} sonunda pes etti.${tail}`, [o, ...crew], `${name} battı`);
  } else {
    report(w, 18, 6, 'iflas', `${KINDS[s.kind].label} sahipsiz kaldı`, 'Kapıda kilit var. Kasabalı yeni bir işletmeci bekliyor.', crew);
  }
}

function tryReopen(w, s) {
  const closed = w.day - s.closedDay;
  if (closed < 6) return;
  const free = w.people.filter(p => isAdult(p) && !p.boss && !p.role && !isMe(w, p));
  let p = free.filter(x => x.money > (has(x, 'hirsli') || has(x, 'maceraci') ? 200 : 320)).sort((a, b) => b.money - a.money)[0];
  let body;
  if (p && chance(w, 0.12)) {
    p.money -= 160;
    body = `${full(p)} birikimini ortaya koydu. "Bu kasabanın buna ihtiyacı var," diyor.`;
  } else if (closed > 25 && w.treasury > 240 && free.length && chance(w, 0.15)) {
    p = free.sort((a, b) => (a.job ? 1 : 0) - (b.job ? 1 : 0) || b.mood - a.mood)[0];
    w.treasury -= 160;
    body = `Belediye kredi verdi, anahtarı ${full(p)} aldı.`;
  } else return;
  openShop(w, s, p, body);
}

export function openShop(w, s, p, body) {
  const oldJob = p.job;
  Object.assign(p, { job: s.kind, boss: true, role: null, idle: 0 });
  Object.assign(s, { open: true, cash: 160, rep: int(w, 48, 68), red: 0 });
  p.mood = clamp(p.mood + 15, 0, 100);
  report(w, 10, 8, 'acilis', `${shopName(w, s.kind)} açıldı`, body + (oldJob ? ` Eski işi olan ${KINDS[oldJob].label.toLocaleLowerCase('tr')} arkasından el salladı.` : ''), [p]);
}

// ---------- İlişkiler ----------
export function changeRel(w, a, b, delta) {
  const r = relMut(w, a.id, b.id);
  r.v = clamp(r.v + delta, -100, 100);
  if (r.s === 'es' || r.s === 'sevgili' || kin(a, b)) return r;
  if (r.s !== 'dost' && r.v >= 68) {
    r.s = 'dost'; r.d = w.day;
    report(w, 19, 3, 'dostluk', `${a.name} ile ${b.name} artık ayrılmaz ikili`, pick(w, ['Kahvehanede aynı masadan kalkmıyorlar.', 'Akşam yürüyüşlerinde hep yan yanalar.', 'Birinin derdi, ötekinin derdi oldu.']), [a, b], `${a.name} ve ${b.name} dost oldu`);
  } else if (r.s === 'dost' && r.v < 35) {
    r.s = '';
    report(w, 19, 4, 'soguma', `${a.name} ile ${ek(b.name, 'in')} arası soğudu`, 'Sebebini ikisi de söylemiyor. Kahvehanede artık ayrı masalardalar.', [a, b]);
  } else if (r.s !== 'dusman' && r.v <= -62) {
    r.s = 'dusman'; r.d = w.day;
    report(w, 16, 6, 'dusmanlik', `${a.name} ile ${b.name} düşman oldu`, pick(w, ['Karşılaşınca yol değiştiriyorlar.', 'Aynı sokakta oturmaları kasabalıyı tedirgin ediyor.', 'Araya girmek isteyen olmadı.']), [a, b], `${a.name} ve ${b.name} düşman oldu`);
  } else if (r.s === 'dusman' && r.v > -25) r.s = '';
  return r;
}

function compat(a, b) {
  let c = 0;
  for (const t of a.traits) {
    if (b.traits.includes(t)) c += 1.3;
    if (b.traits.includes(OPPOSITE[t])) c -= 1.6;
  }
  for (const p of [a, b]) {
    if (has(p, 'kavgaci')) c -= 1.5;
    if (has(p, 'alingan')) c -= 0.7;
    if (has(p, 'sakin') || has(p, 'sakaci')) c += 0.6;
    if (has(p, 'comert')) c += 0.6;
  }
  return c + (hash(a.look, b.look) + hash(b.look, a.look) - 1) * 3.2; // açıklanamayan kimya
}

const RUMORS = [['gizlice kasabadan taşınacakmış', 'Bavulunu görenler var.'], ['yastık altında servet saklıyormuş', 'Yastığını yeni değiştirdiği biliniyor.'], ['geceleri nehirde biriyle buluşuyormuş', 'Buluştuğu kişinin adı her masada farklı.'], ['tavlada hile yapıyormuş', 'Eski rakipleri hesapları yeniden yapıyor.'], ['meğer hiç okula gitmemiş', 'Diploması olduğunu ısrarla söylüyor.'], ['gençliğinde ünlü bir şarkıcıymış', 'Kimse plağını bulamadı.'], ['belediyeye şikâyet mektupları yazıyormuş', 'El yazısı karşılaştırılıyor.'], ['kendi yemeğini komşusununki diye övüyormuş', 'Tarif isteyenler köşeye sıkıştırdı.'], ['borcunu inkâr ediyormuş', 'Alacaklı kim, o da belli değil.']];
const FIGHTS = ['park yeri', 'ödenmeyen bir borç', 'tavla oyunu', 'bahçe sınırı', 'yıllar önceki bir söz', 'bir tabak baklava', 'gürültü', 'yanlış anlaşılan bir şaka'];

function stepSocial(w) {
  const adults = w.people.filter(isAdult);
  for (const r of Object.values(w.rel)) if (!r.s) r.v *= 0.994;
  const order = w.player?.order;
  for (const a of adults) {
    const me = isMe(w, a);
    // Oyuncu yokken karakteri talimata göre yaşar; kavgacı biri talimatı pek dinlemez
    const meets = me ? (order === 'sosyal' ? 2 : chance(w, 0.5) ? 1 : 0) : has(a, 'dedikoducu') || has(a, 'sakaci') ? 2 : 1;
    for (let i = 0; i < meets; i++) {
      const near = adults.filter(b => b !== a && (b.home === a.home || (a.job && b.job === a.job)));
      const b = near.length && chance(w, 0.4) ? pick(w, near) : pick(w, adults.filter(x => x !== a));
      if (!b) continue;
      const mine = me || isMe(w, b), careful = mine && order === 'uzak' && !has(mePerson(w), 'kavgaci');
      const mood = (a.mood + b.mood - 105) / 26 + (me && order === 'sosyal' ? 1.2 : 0);
      const r = changeRel(w, a, b, compat(a, b) + mood + range(w, -5, 5.4) + (kin(a, b) ? 0.8 : 0));

      if (r.v < -22 && chance(w, (has(a, 'kavgaci') ? 0.07 : 0.018) * (careful ? 0.2 : 1))) {
        const why = pick(w, FIGHTS);
        w.stats.fights++;
        changeRel(w, a, b, -14);
        a.mood = clamp(a.mood - 6, 0, 100); b.mood = clamp(b.mood - 8, 0, 100);
        report(w, int(w, 15, 21), 5, 'kavga', `${a.name} ile ${b.name} birbirine girdi`, `Kavganın sebebi: ${why}. ${pick(w, ['Bekçi zor ayırdı.', 'İkisi de geri adım atmıyor.', 'Kahvehanede üç bardak kırıldı.'])}`, [a, b], `${a.name} ve ${b.name} kavga etti: ${why}`);
      } else if (r.v < -45 && chance(w, 0.018)) {
        const third = pick(w, adults.filter(x => x !== a && x !== b && (has(x, 'sakin') || has(x, 'comert'))));
        if (third) {
          relMut(w, a.id, b.id).v = 12; relMut(w, a.id, b.id).s = '';
          changeRel(w, a, third, 10); changeRel(w, b, third, 10);
          report(w, 20, 6, 'barisma', `${a.name} ile ${b.name} barıştı`, `${third.name} ikisini aynı sofraya oturttu. İlk çayı ${a.name} doldurdu.`, [a, b, third], `${third.name}, ${a.name} ile ${ek(b.name, 'i')} barıştırdı`);
        }
      } else if (!me && r.v > 15 && b.money < 30 && a.money > 160 && !has(a, 'cimri') && chance(w, 0.12)) {
        const sum = int(w, 25, 70);
        a.money -= sum; b.money += sum;
        changeRel(w, a, b, 16);
        report(w, 13, 4, 'yardim', `${a.name}, ${ek(b.name, 'e')} el uzattı`, `Zor günler geçiren ${b.name} için ${sum} lira. "Lafı bile olmaz," dedi.`, [a, b], `${a.name}, ${ek(b.name, 'e')} ${sum} lira verdi`);
      } else if (has(a, 'dedikoducu') && !careful && chance(w, 0.02)) {
        const victim = pick(w, adults.filter(x => x !== a && x !== b && !kin(a, x)));
        if (victim) {
          changeRel(w, b, victim, -12); changeRel(w, a, victim, -10);
          victim.mood = clamp(victim.mood - 8, 0, 100);
          const [what, note] = pick(w, RUMORS);
          report(w, 18, 3, 'dedikodu', `Dediler ki ${victim.name} ${what}`, `${note} Lafı ilk çıkaranın ${a.name} olduğu konuşuluyor.`, [victim, a, b], `${a.name}, ${victim.name} hakkında dedikodu çıkardı`);
        }
      }
    }
  }
}

export function marry(w, a, b, silent) {
  a.partner = b.id; b.partner = a.id;
  Object.assign(relMut(w, a.id, b.id), { v: Math.max(relOf(w, a.id, b.id).v, silent ? int(w, 40, 90) : 85), s: 'es', d: w.day });
}

export function emptiestHome(w) {
  const count = Array(14).fill(0);
  w.people.forEach(p => count[p.home]++);
  return count.indexOf(Math.min(...count));
}

export function wedding(w, a, b) {
  marry(w, a, b);
  const target = emptiestHome(w);
  if (!w.people.some(p => p.home === target)) { a.home = target; b.home = target; } else b.home = a.home;
  w.stats.weddings++;
  for (const p of w.people) p.mood = clamp(p.mood + 5, 0, 100);
  a.mood = b.mood = 95;
  report(w, 19, 9, 'dugun', `${a.name} ile ${b.name} evlendi`, `Meydanda davullar gece yarısına kadar susmadı. ${full(a)} ve ${full(b)} yeni bir hayata başladı.`, [a, b], `${a.name} ve ${b.name} evlendi`);
}
export function startLove(w, a, c) {
  a.partner = c.id; c.partner = a.id;
  Object.assign(relMut(w, a.id, c.id), { s: 'sevgili', d: w.day, v: Math.max(65, relOf(w, a.id, c.id).v) });
  a.mood = clamp(a.mood + 20, 0, 100); c.mood = clamp(c.mood + 20, 0, 100);
  report(w, 21, 6, 'ask', `${a.name} ile ${c.name} el ele görüldü`, pick(w, ['Nehir kenarında uzun uzun yürüdüler.', 'Kahvehanede herkes sustu, onlar fark etmedi bile.', 'Kasabanın en iyi saklanan sırrı artık sır değil.']), [a, c], `${a.name} ve ${c.name} sevgili oldu`);
}
export const canLove = (a, b) => isAdult(a) && isAdult(b) && a.sex !== b.sex && !kin(a, b) && Math.abs(a.age - b.age) < 16;

function stepRomance(w) {
  for (const a of w.people.filter(p => isAdult(p))) {
    if (a.partner) {
      const b = byId(w, a.partner);
      if (a.id > b.id) continue;
      const r = relMut(w, a.id, b.id);
      r.v = clamp(r.v + (45 - r.v) * 0.012, -100, 100); // birlikte yaşamak bağı canlı tutar
      if (r.s === 'sevgili') {
        if (!isMe(w, a) && !isMe(w, b) && r.v > 70 && w.day - r.d > 12 && chance(w, 0.06)) {
          wedding(w, a, b);
        } else if (r.v < 25) {
          a.partner = b.partner = null; r.s = ''; r.v = -10;
          a.mood -= 15; b.mood -= 15;
          report(w, 21, 5, 'ayrilik', `${a.name} ile ${ek(b.name, 'in')} yolları ayrıldı`, 'Köprüde son bir kez konuştukları görüldü.', [a, b], `${a.name} ve ${b.name} ayrıldı`);
        }
      } else if (r.v < -25 && chance(w, 0.05)) {
        a.partner = b.partner = null; r.s = ''; r.v = -40;
        b.home = emptiestHome(w);
        a.mood -= 20; b.mood -= 20;
        report(w, 12, 8, 'bosanma', `${a.name} ile ${b.name} boşandı`, `${b.name} eşyalarını toplayıp başka bir eve taşındı. Kasaba ikiye bölündü.`, [a, b], `${a.name} ve ${b.name} boşandı`);
      }
      continue;
    }
    if (isMe(w, a) || !chance(w, has(a, 'romantik') ? 0.12 : 0.05)) continue;
    const c = w.people.filter(b => !b.partner && !isMe(w, b) && canLove(a, b) && relOf(w, a.id, b.id).v > 42)
      .sort((x, y) => relOf(w, a.id, y.id).v - relOf(w, a.id, x.id).v)[0];
    if (c) startLove(w, a, c);
  }
}

// ---------- Beklenmedik olaylar ----------
function stepIncidents(w) {
  const adults = w.people.filter(isAdult);
  const mayor = w.people.find(p => p.role === 'baskan');
  const guard = w.people.find(p => p.role === 'bekci');

  const thief = adults.find(p => !isMe(w, p) && p.money < 8 && p.mood < 40 && (has(p, 'kavgaci') || has(p, 'maceraci') || has(p, 'hirsli')));
  if (thief && chance(w, 0.06)) {
    const targets = w.shops.filter(s => s.open && !KINDS[s.kind].public && s.kind !== thief.job && s.cash > 60);
    const s = targets.length && pick(w, targets);
    const o = s && ownerOf(w, s.kind);
    if (o && o !== thief) {
      const sum = Math.round(Math.min(s.cash * 0.4, 90));
      if (guard && guard !== thief && chance(w, 0.55)) {
        changeRel(w, o, thief, -45); thief.mood = clamp(thief.mood - 15, 0, 100);
        report(w, 3, 8, 'hirsizlik', `${ek(guard.name, 'den')} suçüstü`, `${full(thief)}, ${shopName(w, s.kind)} kapısında yakalandı. "Başka çarem yoktu," dedi.`, [thief, o, guard], `${thief.name} hırsızlık yaparken yakalandı`);
      } else {
        s.cash -= sum; thief.money += sum;
        report(w, 3, 7, 'hirsizlik', `${shopName(w, s.kind)} soyuldu`, `Kasadan ${sum} lira eksik. Bekçinin elinde tek ipucu: çamurlu bir ayak izi.`, [o], `Dükkânı soyuldu, ${sum} lira gitti`);
        remember(w, thief, `Kimse bilmiyor: ${shopName(w, s.kind)} kasasını o soydu`);
      }
    }
  }

  if (w.weather === 'firtina') {
    const p = pick(w, adults), cost = int(w, 20, 70);
    p.money = Math.max(0, p.money - cost);
    report(w, 4, 6, 'firtina', `Fırtına ${ek(p.name, 'in')} çatısını uçurdu`, `Gece boyunca rüzgâr dinmedi, balıkçılar denize çıkamadı. Tamir ${cost} lira tutacak.`, [p]);
  }

  if (w.treasury > 460) {
    w.treasury -= 380;
    const share = 380 / adults.length;
    adults.forEach(p => { p.money += share; p.mood = clamp(p.mood + 9, 0, 100); });
    report(w, 15, 7, 'senlik', `${w.name} şenlik yaptı`, `Kasası dolan belediye meydana sofralar kurdu${mayor ? `. ${mayor.name} ilk halayı çekti` : ''}.`, mayor ? [mayor] : []);
  }

  if (chance(w, 0.12)) {
    const p = pick(w, adults);
    const kids = w.people.filter(x => !isAdult(x));
    const roll = int(w, 0, kids.length ? 7 : 5);
    if (roll === 0) { const g = int(w, 60, 220); p.money += g; p.mood = clamp(p.mood + 15, 0, 100); report(w, 11, 6, 'define', `${p.name} bahçesinde eski paralar buldu`, `Domates dikerken küreği bir kutuya çarptı. İçinden ${g} lira değerinde gümüş çıktı.`, [p]); }
    if (roll === 1) { p.money = Math.max(0, p.money - 35); p.mood = clamp(p.mood - 10, 0, 100); report(w, 9, 3, 'hastalik', `${p.name} yatağa düştü`, 'Komşular kapısına sırayla çorba bırakıyor.', [p]); }
    if (roll === 2) { p.mood = clamp(p.mood + 12, 0, 100); report(w, 17, 3, 'yarisma', `Tavla turnuvasını ${p.name} kazandı`, 'Finalde üst üste üç kez düşeş attı. Zarlar inceleniyor.', [p]); }
    if (roll === 3) report(w, 7, 2, 'tuhaf', `${p.name} nehirde tuhaf bir ışık gördü`, 'Balıkçılar "ay ışığıdır" diyor. Ama o gece ay yoktu.', [p]);
    if (roll === 4) report(w, 10, 2, 'kedi', `${ek(p.name, 'in')} kedisi üç gün sonra döndü`, 'Boynunda kimsenin tanımadığı mavi bir kurdele vardı.', [p]);
    if (roll === 5) { p.mood = clamp(p.mood + 8, 0, 100); report(w, 20, 2, 'muzik', `${p.name} meydanda bağlama çaldı`, 'Kimse çaldığını bilmiyordu. Üç kez tekrar istediler.', [p]); }
    if (roll === 6) { const k = pick(w, kids); report(w, 12, 3, 'okul', `${k.name} okulda birinci oldu`, `Öğretmeni "geleceğin başkanı" dedi. ${k.name} ise dondurmacı olmak istiyor.`, [k]); }
    if (roll === 7) { const k = pick(w, kids); report(w, 16, 2, 'cocuk', `${k.name} çan kulesine tırmandı`, 'İndirmek için merdiven bulunana kadar bütün kasabaya el salladı.', [k]); }
  }
}

function stepMood(w) {
  const social = {};
  for (const [k, r] of Object.entries(w.rel)) {
    const v = r.s === 'dost' ? 2 : r.s === 'dusman' ? -3 : r.v * 0.01;
    for (const id of k.split('-')) social[id] = (social[id] ?? 0) + v;
  }
  for (const p of w.people) {
    let t = 54;
    if (isAdult(p)) {
      t += p.money > 250 ? 10 : p.money < 20 ? -18 : p.money < 70 ? -6 : 0;
      if (!p.job) t -= 9;
      if (p.partner) t += relOf(w, p.id, p.partner).v * 0.14;
      t += social[p.id] ?? 0;
    } else t += 10;
    if (has(p, 'sakaci') || has(p, 'sakin')) t += 4;
    if (has(p, 'alingan')) t -= 5;
    if (w.weather === 'gunesli') t += 3;
    if (w.weather === 'firtina') t -= 6;
    p.mood = clamp(p.mood + (t - p.mood) * 0.09 + range(w, -3, 3), 2, 100);
    p.low = p.mood < 32 ? p.low + 1 : Math.max(0, p.low - 2);
  }
}

function removePerson(w, p) {
  w.people = w.people.filter(x => x !== p);
  for (const k of Object.keys(w.rel)) if (k.split('-').map(Number).includes(p.id)) delete w.rel[k];
  for (const x of w.people) {
    if (x.partner === p.id) x.partner = null;
    x.parents = x.parents.filter(id => id !== p.id);
  }
}

function stepMigration(w) {
  const adults = w.people.filter(isAdult);
  const sad = adults.find(p => (p.low > 24 || (p.idle > 45 && p.money < 25)) && !p.role && !isMe(w, p) && (!p.partner || p.partner !== w.me));
  if (sad && adults.length > 17 && chance(w, 0.08)) {
    // Eş ve çocuklar birlikte gider; başkasının da çocuğuysa ve o kalıyorsa çocuk kalır
    const partner = sad.partner && relOf(w, sad.id, sad.partner).s === 'es' ? byId(w, sad.partner) : null;
    const goes = [sad];
    if (partner && !partner.boss && !partner.role) goes.push(partner);
    const stays = p => p.parents.some(id => w.people.some(x => x.id === id && !goes.includes(x)));
    for (const k of w.people) if (!isAdult(k) && k.parents.some(id => goes.some(g => g.id === id)) && !stays(k)) goes.push(k);
    if (sad.boss) { const s = shop(w, sad.job); closeShop(w, s, null); }
    w.stats.left += goes.length;
    const friend = relationsOf(w, sad.id).find(r => r.s === 'dost')?.other;
    report(w, 6, 8, 'goc', goes.length > 1 ? `${sad.surname} ailesi kasabadan ayrıldı` : `${full(sad)} kasabadan ayrıldı`,
      `Sabahın ilk otobüsüyle ${goes.map(p => p.name).join(', ')} yola çıktı. ${friend ? `${friend.name} durakta uzun süre el salladı.` : 'Durakta uğurlayan kimse yoktu.'}`, friend && !goes.includes(friend) ? [friend] : [], `${sad.name} kasabadan gitti`);
    goes.forEach(p => removePerson(w, p));
  }
  if (w.people.length < 27 && chance(w, 0.035 * (28 - w.people.length))) {
    const home = emptiestHome(w);
    const taken = new Set(w.people.map(p => p.surname));
    const p = newPerson(w, { home, age: int(w, 21, 48), surname: pick(w, SURNAMES.filter(s => !taken.has(s))) });
    p.money = int(w, 180, 460);
    w.stats.came++;
    remember(w, p, `${ek(w.name, 'e')} taşındı`);
    report(w, 11, 6, 'yeni', `Kasabaya yeni biri geldi: ${full(p)}`, `${p.age} yaşında, tek bavulla indi. Geldiği yeri soranlara "${pick(w, ['Uzaklardan', 'Denizin ötesinden', 'Uzun hikâye', 'Artık önemi yok'])}," diyor.`, [p], `${ek(w.name, 'e')} geldi`);
  }
}

// Büyük olay az olduğunda gazeteyi dolduran, gerçek duruma dayalı kısa haberler
function writeShorts(w) {
  const today = w.news.filter(n => n.d === w.day).length;
  const adults = w.people.filter(isAdult), out = [];
  const add = (t, b, ...p) => out.push({ d: w.day, h: 20, w: 1, k: 'kisa', t, b, p: p.map(x => x.id) });
  const pairs = Object.entries(w.rel).map(([k, r]) => { const [a, b] = k.split('-').map(id => byId(w, Number(id))); return { a, b, r }; })
    .filter(({ a, b, r }) => a && b && !r.s && isAdult(a) && isAdult(b) && !kin(a, b));

  const crush = pairs.filter(({ a, b, r }) => r.v > 28 && !a.partner && !b.partner && a.sex !== b.sex);
  if (crush.length) { const { a, b } = pick(w, crush); add(...pick(w, [[`${a.name}, ${ek(b.name, 'in')} sokağından üç kez geçti`, 'Soranlara "Yolumun üstü," demiş.'], [`${a.name} ile ${b.name} aynı anda sustu`, 'Kahvehane halkı birbirine baktı.'], [`${ek(b.name, 'e')} isimsiz bir demet papatya`, `${ek(a.name, 'in')} bahçesindeki papatyalar eksilmiş.`]]), a, b); }
  const tense = pairs.filter(({ r }) => r.v < -24);
  if (tense.length) { const { a, b } = pick(w, tense); add(pick(w, [`${a.name} ile ${ek(b.name, 'in')} arası gergin`, `${a.name}, ${ek(b.name, 'e')} selam vermedi`, `${a.name} ve ${b.name} aynı kuyruğa giremiyor`]), pick(w, ['Ufak bir kıvılcım yetecek gibi.', 'Eski defterler kapanmamış.', 'Bekçi gözünü ikisinden ayırmıyor.']), a, b); }
  const weak = w.shops.filter(s => s.open && s.red > 3);
  if (weak.length) { const s = pick(w, weak), o = ownerOf(w, s.kind); if (o) add(`${ek(o.name, 'in')} ışığı gece geç saatlere kadar yandı`, `${shopName(w, s.kind)} zarar ediyor. Hesap defteri masadan kalkmıyor.`, o); }
  const best = w.shops.filter(s => s.open && !KINDS[s.kind].public).sort((a, b) => b.today - a.today)[0];
  if (best) { const o = ownerOf(w, best.kind); if (o) add(`Günün en çok kazananı: ${shopName(w, best.kind)}`, `Gün sonunda kasaya ${Math.round(best.today)} lira girdi.`, o); }
  const sad = adults.filter(p => p.mood < 34);
  if (sad.length) { const p = pick(w, sad); add(`${ek(p.name, 'i')} neşelendirmek gerek`, pick(w, ['Köprüde uzun uzun suya baktı.', 'Kahvehanede çayını soğuttu, içmeden kalktı.', 'Otobüs saatlerini sorduğu söyleniyor.']), p); }
  const idle = adults.filter(p => !p.job && p.idle > 8);
  if (idle.length) { const p = pick(w, idle); add(`${full(p)} iş arıyor`, `${p.idle} gündür işsiz. "${has(p, 'tembel') ? 'Acelem yok' : has(p, 'hirsli') ? 'Kendi dükkânımı açacağım' : 'Ne iş olsa yaparım'}," diyor.`, p); }
  const rich = [...adults].sort((a, b) => b.money - a.money)[0];
  if (rich.money > 450) add(`Kasabanın en varlıklısı ${full(rich)}`, has(rich, 'cimri') ? 'Yine de çayın parasını ödememiş.' : has(rich, 'comert') ? 'Kahvehanede herkesin hesabını kapattı.' : 'Parayı ne yapacağını kimseye söylemiyor.', rich);
  add(...pick(w, {
    gunesli: [['Çamaşırlar öğlene kadar kurudu', 'Bütün sokaklar bembeyaz çarşaflarla doldu.'], ['Nehir kenarı doldu taştı', 'Gölge kapmak isteyen erken geliyor.']],
    bulutlu: [['Bulutlar gitmek bilmedi', 'Yağmur bekleyen çiftçi gözünü gökten ayırmadı.']],
    yagmurlu: [['Yağmur tarlalara yaradı', 'Çocuklar su birikintilerinden memnun, anneler değil.'], ['Meydandaki çeşme taştı', 'Kimse kapatmayı akıl edemedi.']],
    karli: [['Meydana kardan adam dikildi', 'Burnundaki havucun kimin olduğu araştırılıyor.'], ['Kar yolları kapattı', 'Fırının önünde uzun bir kuyruk oluştu.']],
    firtina: [['Rüzgâr bütün şapkaları topladı', 'Kayıp şapkalar belediyeden alınabilir.']],
  }[w.weather]));
  const count = Math.max(0, 3 - today);
  for (let i = 0; i < count && out.length; i++) w.news.push(out.splice(Math.floor(rnd(w) * out.length), 1)[0]);
}

function fillPublicRoles(w) {
  for (const role of Object.keys(PUBLIC_ROLES)) {
    if (w.people.some(p => p.role === role)) continue;
    const c = w.people.filter(p => isAdult(p) && !p.boss && !p.role && !isMe(w, p)).sort((a, b) => (a.job ? 1 : 0) - (b.job ? 1 : 0) || b.mood - a.mood)[0];
    if (!c) continue;
    Object.assign(c, { job: PUBLIC_ROLES[role][0], role, idle: 0 });
    report(w, 10, 5, 'gorev', `${full(c)} göreve başladı`, `Yeni unvanı: ${PUBLIC_ROLES[role][1].toLocaleLowerCase('tr')}.`, [c]);
  }
}

// ---------- Günlük program (haritada kim nerede) ----------
// Yer: 'ev:3', 'meydan' veya dükkân türü. Yalnızca okur, dünyayı değiştirmez.
export function schedule(w, p, day = w.day) {
  const h = n => hash(p.look, day, n);
  const home = `ev:${p.home}`;
  // Bekçi geceyi devriyede geçirir, gündüz uyur
  if (p.role === 'bekci') return [[0, 'meydan'], [1.5, 'balikci'], [3, 'firin'], [4.5, 'belediye'], [6.5, home], [16 + h(1), 'belediye'], [20, 'okul'], [21.5, 'kahve'], [23, 'meydan']];
  const kahve = shop(w, 'kahve').open ? 'kahve' : 'meydan';
  const plan = [[0, home]];
  const wake = 7.2 + h(1) * 1.6;
  if (isMarketDay(day)) {
    plan.push([wake + 1.5, 'meydan'], [14 + h(2) * 2, h(3) < 0.5 ? kahve : home]);
  } else if (!isAdult(p)) {
    plan.push([8.4 + h(1) * 0.3, 'okul'], [14.5, 'meydan']);
  } else if (p.job && shop(w, p.job).open) {
    plan.push([wake, p.job], [16.8 + h(2) * 1.4, h(3) < 0.42 ? kahve : h(3) < 0.7 ? 'meydan' : 'bakkal']);
  } else {
    plan.push([wake + 1.5, h(2) < 0.5 ? 'meydan' : kahve], [12.5 + h(4), home], [15.5 + h(5), h(3) < 0.5 ? kahve : 'meydan']);
  }
  plan.push([19.3 + h(6) * 2.6, home]);
  return plan;
}

// ---------- Özet ----------
export function digest(w, fromDay, limit = 6) {
  return w.news.filter(n => n.d >= fromDay && n.w > 1 && n.k !== 'kurulus').sort((a, b) => b.w - a.w || b.d - a.d).slice(0, limit);
}

export function isValidWorld(w) {
  return !!w && w.version === VERSION && typeof w.name === 'string' && Array.isArray(w.people) && w.people.length > 0
    && Array.isArray(w.news) && Array.isArray(w.shops) && w.shops.length === Object.keys(KINDS).length
    && Number.isFinite(w.day) && Number.isFinite(w.clock) && Number.isFinite(w.rng) && !!w.rel
    && (!w.me || (!!mePerson(w) && !!w.player && !!w.player.talked && !!w.player.deeds));
}
