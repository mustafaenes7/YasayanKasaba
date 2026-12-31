// Kasaba haritası: durağan zemin önbellekte, kişiler ve ışık her karede çizilir.
import { LAYOUT, KINDS, hash, schedule, seasonOf, isMarketDay, isAdult, relOf, byId } from './sim.js';

export const W = 1000, H = 1130;
const STREETS = [262, 492, 722, 952];
const COLS = [88, 218, 348, 652, 782, 912];
const AVENUE = 500;
const SQUARE = { x: 500, y: 606 };
const WALK = 0.7; // yürüyüş kaç kasaba saati sürer

const streetY = (row, x) => STREETS[row] + Math.sin(x / 135 + row * 1.7) * 9;
const avenueX = y => AVENUE + Math.sin(y / 150) * 10;

// ---------- Yerler ----------
export const PLACES = {};
let homeNo = 0;
LAYOUT.forEach((row, r) => row.forEach((kind, c) => {
  const id = kind === 'ev' ? `ev:${homeNo++}` : kind;
  PLACES[id] = { id, kind, row: r, x: COLS[c], y: streetY(r, COLS[c]) - 20 };
}));
PLACES.meydan = { id: 'meydan', kind: 'meydan', x: SQUARE.x, y: SQUARE.y };

const routes = new Map();
function route(from, to) {
  const k = `${from}|${to}`;
  if (routes.has(k)) return routes.get(k);
  const a = PLACES[from], b = PLACES[to], pts = [[a.x, a.y]];
  const along = (row, x1, x2) => {
    const n = Math.max(1, Math.round(Math.abs(x2 - x1) / 30));
    for (let i = 0; i <= n; i++) { const x = x1 + (x2 - x1) * i / n; pts.push([x, streetY(row, x)]); }
  };
  const down = (y1, y2) => {
    const n = Math.max(1, Math.round(Math.abs(y2 - y1) / 30));
    for (let i = 0; i <= n; i++) { const y = y1 + (y2 - y1) * i / n; pts.push([avenueX(y), y]); }
  };
  if (a.row !== undefined && a.row === b.row) along(a.row, a.x, b.x);
  else {
    if (a.row !== undefined) along(a.row, a.x, AVENUE);
    down(a.row !== undefined ? STREETS[a.row] : a.y, b.row !== undefined ? STREETS[b.row] : b.y);
    if (b.row !== undefined) along(b.row, AVENUE, b.x);
  }
  pts.push([b.x, b.y]);
  const len = [0];
  for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const out = { pts, len };
  routes.set(k, out);
  return out;
}

// Dışarıda duranlar için yerin önünde kişiye özel bir nokta
function spot(place, p) {
  const a = hash(p.look, 5), b = hash(p.look, 9);
  if (place === 'meydan') {
    const ang = p.id * 2.39996, r = 30 + (p.id * 0.618 % 1) * 40; // altın açı: eşit dağılım
    return [SQUARE.x + Math.cos(ang) * r, SQUARE.y + Math.sin(ang) * r * 0.62];
  }
  const at = PLACES[place];
  return [at.x + (a < 0.5 ? -1 : 1) * (16 + b * 34), at.y + 6 + a * 8];
}

// Kişinin o andaki yeri; evdeyse hidden
export function whereIs(w, p) {
  // Oyuncu, konuştuğu kişinin yanında biraz oyalanır
  const near = p.id === w.me && w.player.near, host = near && near.d === w.day && w.clock < near.t && byId(w, near.id);
  if (host) { const at = whereIs(w, host); return { ...at, x: at.x + 17, y: at.y + 1 }; }
  const h = w.clock, plan = schedule(w, p);
  let i = plan.length - 1;
  while (i > 0 && plan[i][0] > h) i--;
  const [start, place] = plan[i], prev = i > 0 ? plan[i - 1][1] : place;
  if (prev !== place && h - start < WALK) {
    const { pts, len } = route(prev, place);
    const d = (h - start) / WALK * len.at(-1);
    let j = 1;
    while (j < len.length - 1 && len[j] < d) j++;
    const t = (d - len[j - 1]) / (len[j] - len[j - 1] || 1);
    const lane = (hash(p.look, 3) - 0.5) * 12;
    return { x: pts[j - 1][0] + (pts[j][0] - pts[j - 1][0]) * t, y: pts[j - 1][1] + (pts[j][1] - pts[j - 1][1]) * t + lane, walking: true, place };
  }
  const [x, y] = spot(place, p);
  return { x, y, place, hidden: place.startsWith('ev:') };
}

// ---------- Renkler ----------
const SKIN = ['#f2cfae', '#e3b48b', '#cf9a6c', '#b57e55'];
const HAIR = ['#2b211d', '#4a3426', '#7a4e2b', '#a8743c', '#1f1f26'];
const SHIRT = ['#d8432e', '#2f7f8f', '#e0a029', '#6a5aa8', '#4f8a4b', '#c65b7c', '#3b5f9e', '#e3e0d4', '#a5522d'];
export function lookOf(p) {
  const c = (arr, n) => arr[Math.floor(hash(p.look, n) * arr.length)];
  return { skin: c(SKIN, 11), hair: p.age > 54 ? '#b9b5ae' : c(HAIR, 12), shirt: c(SHIRT, 13), beard: p.sex === 'm' && isAdult(p) && hash(p.look, 14) < 0.45, scarf: p.sex === 'f' && hash(p.look, 15) < 0.2 };
}
const GROUND = [
  { grass: '#9cc069', dark: '#86ad57', tree: ['#5f9a4c', '#76ad55', '#e7a9bd'], field: '#a98a55', crop: '#8fc05a' },
  { grass: '#a9bf5f', dark: '#94ac4f', tree: ['#4c8443', '#5f9548', '#6fa04e'], field: '#b8924f', crop: '#e4bd4c' },
  { grass: '#b5ac5f', dark: '#a0964f', tree: ['#c8702f', '#d99a35', '#a9502c'], field: '#94703f', crop: '#c79a4a' },
  { grass: '#e6ecee', dark: '#d2dcdf', tree: ['#7f9a92', '#93aaa4', '#6f8c86'], field: '#cfd4d2', crop: '#dfe5e4' },
];
const ROOFS = ['#b8503a', '#c76a42', '#8f4a3c', '#5d6f86', '#a75a4c', '#6d7f5c'];
const WALLS = ['#f3e7cf', '#efd9bd', '#e6e3d4', '#f0ddd0', '#dfe5dc'];

// ---------- Çizim yardımcıları ----------
function poly(g, color, ...pts) {
  g.fillStyle = color; g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath(); g.fill();
}
function box(g, color, x, y, w, h, r = 0) {
  g.fillStyle = color; g.beginPath();
  if (r) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h);
  g.fill();
}
function oval(g, color, x, y, rx, ry) { g.fillStyle = color; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); }

function tree(g, x, y, s, colors, n) {
  oval(g, 'rgba(30,40,30,.18)', x + 4, y + 1, 15 * s, 5 * s);
  box(g, '#6d4f38', x - 2 * s, y - 12 * s, 4 * s, 13 * s);
  const c = colors[Math.floor(hash(n, 1) * colors.length)];
  if (hash(n, 2) < 0.35) {
    const pine = colors[0] === '#c8702f' ? '#5f7f45' : colors[hash(n, 1) < 0.5 ? 0 : 1];
    for (let i = 0; i < 3; i++) poly(g, pine, [x - (14 - i * 3) * s, y - (10 + i * 11) * s], [x + (14 - i * 3) * s, y - (10 + i * 11) * s], [x, y - (30 + i * 11) * s]);
  } else {
    oval(g, c, x, y - 24 * s, 14 * s, 15 * s);
    oval(g, 'rgba(255,255,255,.14)', x - 4 * s, y - 29 * s, 7 * s, 7 * s);
  }
}

function windows(kind) {
  // [x, y, w, h] kapı eşiğine göre; gece bunlar yanar
  if (kind === 'belediye') return [[-32, -44, 10, 14], [-15, -44, 10, 14], [7, -44, 10, 14], [24, -44, 10, 14]];
  if (kind === 'okul') return [[-36, -34, 12, 15], [-20, -34, 12, 15], [10, -34, 12, 15], [26, -34, 12, 15]];
  if (kind === 'ciftlik') return [[-30, -30, 11, 11], [19, -30, 11, 11]];
  if (kind === 'ev') return [[-25, -30, 12, 13], [13, -30, 12, 13]];
  return [[-33, -31, 20, 18], [13, -31, 20, 18]];
}

function building(g, pl, w, season) {
  const { x, y, kind, id } = pl, n = Math.round(x * 7 + y), ev = kind === 'ev';
  const s = ev ? null : w.shops.find(q => q.kind === kind);
  const open = !s || s.open;
  const half = { belediye: 42, okul: 44, ciftlik: 40, ev: 31 }[kind] ?? 38;
  const wall = kind === 'ciftlik' ? '#b5503c' : { belediye: '#e9e2d0', okul: '#f0cf7a', hekim: '#eef0ea' }[kind] ?? WALLS[Math.floor(hash(n, 3) * WALLS.length)];
  const roof = { belediye: '#4d7a76', okul: '#a4503a', hekim: '#6b8fa0', ciftlik: '#6e3a30' }[kind] ?? ROOFS[Math.floor(hash(n, 4) * ROOFS.length)];
  const top = kind === 'belediye' ? 56 : 42;

  oval(g, 'rgba(30,40,30,.2)', x + 6, y + 1, half + 10, 9);
  box(g, wall, x - half, y - top, half * 2, top);
  box(g, 'rgba(0,0,0,.07)', x + half - 9, y - top, 9, top);
  const peak = kind === 'ciftlik' ? 38 : 30;
  poly(g, roof, [x - half - 7, y - top + 2], [x + half + 7, y - top + 2], [x + half - 15, y - top - peak], [x - half + 15, y - top - peak]);
  if (season === 3) poly(g, '#f6f9fa', [x - half + 2, y - top - 12], [x + half - 2, y - top - 12], [x + half - 15, y - top - peak - 2], [x - half + 15, y - top - peak - 2]);
  else poly(g, 'rgba(255,255,255,.12)', [x - half + 4, y - top - 14], [x + half - 4, y - top - 14], [x + half - 15, y - top - peak], [x - half + 15, y - top - peak]);
  if (ev || kind === 'firin' || kind === 'demirci') box(g, '#7b5a4a', x + half - 26, y - top - peak - 8, 9, 18);

  box(g, open ? '#6b4530' : '#4b4b4b', x - 7, y - 24, 14, 24, 2);
  for (const [wx, wy, ww, wh] of windows(kind)) {
    box(g, '#fffaf0', x + wx - 1.5, y + wy - 1.5, ww + 3, wh + 3, 1);
    box(g, open ? '#7fa6b3' : '#8b7355', x + wx, y + wy, ww, wh);
    if (!open) { g.strokeStyle = '#5b4632'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x + wx, y + wy + 3); g.lineTo(x + wx + ww, y + wy + wh - 3); g.stroke(); }
  }

  if (kind === 'belediye') {
    box(g, '#e9e2d0', x - 11, y - 116, 22, 34); poly(g, roof, [x - 15, y - 115], [x + 15, y - 115], [x, y - 138]);
    oval(g, '#fff', x, y - 101, 7, 7); g.strokeStyle = '#333'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x, y - 106); g.lineTo(x, y - 101); g.lineTo(x + 3.5, y - 99); g.stroke();
  } else if (kind === 'okul') {
    box(g, '#8c8c86', x + 30, y - 112, 2, 42); poly(g, '#d8432e', [x + 32, y - 112], [x + 50, y - 107], [x + 32, y - 101]);
  } else if (kind === 'ciftlik') {
    g.strokeStyle = '#f3e7cf'; g.lineWidth = 2; g.strokeRect(x - 13, y - 28, 26, 28); g.beginPath(); g.moveTo(x - 13, y - 28); g.lineTo(x + 13, y); g.moveTo(x + 13, y - 28); g.lineTo(x - 13, y); g.stroke();
  } else if (!ev) {
    const col = { firin: '#d9822b', bakkal: '#3f8f5b', balikci: '#2f7fa3', kahve: '#8a4b2f', terzi: '#9c4f86', demirci: '#4a525c', hekim: '#c9423a' }[kind];
    for (let i = 0; i < 8; i++) box(g, i % 2 ? '#fffaf0' : open ? col : '#8d8d88', x - half - 2 + i * (half * 2 + 4) / 8, y - 42, (half * 2 + 4) / 8, 9);
  }
  // Tabela
  if (!ev) {
    const text = open ? KINDS[kind].label : 'KAPALI';
    g.font = '700 11px system-ui, sans-serif'; g.textAlign = 'center';
    const tw = g.measureText(text).width + 12, ty = kind === 'belediye' || kind === 'okul' || kind === 'ciftlik' ? y - top - 14 : y - 58;
    box(g, open ? '#1f2f33' : '#7a2b22', x - tw / 2, ty - 8, tw, 16, 4);
    g.fillStyle = '#fff'; g.fillText(text, x, ty + 4);
  }
  if (ev && !w.people.some(p => `ev:${p.home}` === id)) {
    box(g, '#f3e7cf', x + 34, y - 18, 28, 13, 2); box(g, '#6d4f38', x + 47, y - 6, 2, 9);
    g.fillStyle = '#7a2b22'; g.font = '700 8px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('KİRALIK', x + 48, y - 8.5);
  }
}

function drawStatic(g, w) {
  const season = seasonOf(w.day), c = GROUND[season];
  box(g, c.grass, 0, 0, W, H);
  for (let i = 0; i < 260; i++) oval(g, c.dark, hash(i, 1) * W, hash(i, 2) * H, 4 + hash(i, 3) * 22, 2 + hash(i, 4) * 7);

  // Tarla
  for (let i = 0; i < 7; i++) {
    const y = 34 + i * 16;
    poly(g, c.field, [18, y], [410, y - 8], [410, y + 3], [18, y + 11]);
    if (season !== 3) for (let x = 26; x < 402; x += 9) box(g, c.crop, x, y - 5 - (x - 18) / 48, 3, 8 + (season === 1 ? 4 : 0));
  }

  // Nehir ve köprü
  g.fillStyle = season === 3 ? '#a9cbd6' : '#4f9db8'; g.beginPath(); g.moveTo(0, 1022);
  for (let x = 0; x <= W; x += 20) g.lineTo(x, 1022 + Math.sin(x / 90) * 10);
  for (let x = W; x >= 0; x -= 20) g.lineTo(x, 1096 + Math.sin(x / 110 + 1) * 9);
  g.closePath(); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2;
  for (let i = 0; i < 26; i++) { const x = hash(i, 8) * W, y = 1040 + hash(i, 9) * 42; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 9, y - 4, x + 18, y); g.stroke(); }

  // Yollar
  const road = (color, width) => {
    g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round'; g.lineJoin = 'round';
    STREETS.forEach((_, r) => { g.beginPath(); for (let x = 40; x <= 960; x += 20) g[x === 40 ? 'moveTo' : 'lineTo'](x, streetY(r, x)); g.stroke(); });
    g.beginPath(); for (let y = 180; y <= H + 10; y += 20) g[y === 180 ? 'moveTo' : 'lineTo'](avenueX(y), y); g.stroke();
  };
  road(season === 3 ? '#bfc7c8' : '#c4a877', 38); road(season === 3 ? '#d6dcdc' : '#dcc598', 31);
  box(g, '#8a6242', AVENUE - 30, 1016, 60, 90, 4);
  for (let y = 1020; y < 1104; y += 9) box(g, '#a87c56', AVENUE - 28, y, 56, 7);
  box(g, '#6d4b32', AVENUE - 33, 1012, 6, 98, 2); box(g, '#6d4b32', AVENUE + 27, 1012, 6, 98, 2);

  // İskele ve kayık
  box(g, '#8a6242', 868, 1006, 16, 56); box(g, '#8a6242', 850, 1050, 52, 12);
  poly(g, '#d8432e', [916, 1050], [972, 1050], [960, 1066], [926, 1066]); box(g, '#f3e7cf', 916, 1048, 56, 4);

  // Meydan
  oval(g, season === 3 ? '#c3caca' : '#c9b48c', SQUARE.x, SQUARE.y, 84, 54); oval(g, season === 3 ? '#e1e6e6' : '#e6d5b0', SQUARE.x, SQUARE.y, 77, 48);

  // Ağaçlar: binalardan ve yollardan uzak noktalar
  const items = Object.values(PLACES).filter(p => p.kind !== 'meydan').map(p => ({ y: p.y, draw: () => building(g, p, w, season) }));
  for (let i = 0; i < 420; i++) {
    const x = 14 + hash(i, 21) * (W - 28), y = 150 + hash(i, 22) * 850;
    if (Math.abs(x - AVENUE) < 48 || STREETS.some((_, r) => Math.abs(y - 8 - streetY(r, x)) < 32) || Math.hypot(x - SQUARE.x, (y - SQUARE.y) * 1.5) < 100) continue;
    if (Object.values(PLACES).some(p => p.kind !== 'meydan' && Math.abs(p.x - x) < 60 && y > p.y - 96 && y < p.y + 70)) continue;
    items.push({ y, draw: () => tree(g, x, y, 0.8 + hash(i, 23) * 0.5, c.tree, i) });
  }
  for (let i = 0; i < 16; i++) { const x = 440 + hash(i, 31) * 550, y = 60 + hash(i, 32) * 90; items.push({ y, draw: () => tree(g, x, y, 1 + hash(i, 33) * 0.5, c.tree, i + 900) }); }
  items.sort((a, b) => a.y - b.y).forEach(i => i.draw());
}

function person(g, p, at, time, selected) {
  const k = lookOf(p), s = isAdult(p) ? 1 : 0.74;
  const step = at.walking ? Math.sin(time / 90 + p.id) : 0, bob = at.walking ? Math.abs(step) * 1.6 : Math.sin(time / 700 + p.id * 2) * 0.5;
  g.save(); g.translate(at.x, at.y); g.scale(s, s);
  if (selected) { g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.ellipse(0, 0, 13, 6, 0, 0, 7); g.stroke(); }
  oval(g, 'rgba(20,25,30,.28)', 0, 0, 8, 3);
  g.translate(0, -bob);
  box(g, '#3a3f4a', -4 + step * 1.5, -6, 3.4, 6, 1); box(g, '#3a3f4a', 0.6 - step * 1.5, -6, 3.4, 6, 1);
  box(g, k.shirt, -6, -17, 12, 12.5, 4);
  if (p.sex === 'f') poly(g, k.shirt, [-5, -9], [5, -9], [7.5, -3], [-7.5, -3]);
  oval(g, k.scarf ? k.shirt : k.hair, 0, -22.5, 6.4, 6.4);
  oval(g, k.skin, 0, -21, 5, 5);
  if (k.beard) { g.fillStyle = k.hair; g.beginPath(); g.arc(0, -20.4, 4.9, 0.25, Math.PI - 0.25); g.fill(); }
  box(g, '#26201d', -2.6, -22, 1.4, 1.8); box(g, '#26201d', 1.2, -22, 1.4, 1.8);
  g.restore();
}

function bubble(g, x, y, text, color) {
  oval(g, '#fff', x, y, 10, 9); poly(g, '#fff', [x - 3, y + 7], [x + 4, y + 7], [x - 1, y + 13]);
  g.fillStyle = color; g.font = '700 12px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(text, x, y + 4);
}

const mix = (a, b, t) => a + (b - a) * t;
function darkness(h) { // 0 gündüz, 1 gece
  if (h < 5 || h >= 21.5) return 1;
  if (h < 7.5) return 1 - (h - 5) / 2.5;
  if (h > 18.5) return (h - 18.5) / 3;
  return 0;
}

// ---------- Harita bileşeni ----------
export class TownMap {
  constructor(canvas, onTap) {
    this.canvas = canvas; this.g = canvas.getContext('2d'); this.onTap = onTap;
    this.cam = null; this.selected = null; this.follow = false; this.sheet = document.createElement('canvas'); this.sheetKey = '';
    this.pointers = new Map(); this.still = matchMedia('(prefers-reduced-motion: reduce)');
    this.bind();
    new ResizeObserver(() => this.resize()).observe(canvas);
    this.resize();
  }

  resize() {
    const r = this.canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    this.dpr = Math.min(devicePixelRatio || 1, 2);
    this.vw = r.width; this.vh = r.height;
    this.canvas.width = Math.round(r.width * this.dpr); this.canvas.height = Math.round(r.height * this.dpr);
    this.min = Math.max(r.width / W, r.height / H);
    this.cam ??= { x: SQUARE.x, y: SQUARE.y, z: this.min };
    this.clampCam();
  }
  clampCam() {
    const c = this.cam;
    c.z = Math.max(this.min, Math.min(3.2, c.z));
    const hw = this.vw / 2 / c.z, hh = this.vh / 2 / c.z;
    c.x = Math.max(hw, Math.min(W - hw, c.x)); c.y = Math.max(hh, Math.min(H - hh, c.y));
  }
  toWorld(sx, sy) { return [this.cam.x + (sx - this.vw / 2) / this.cam.z, this.cam.y + (sy - this.vh / 2) / this.cam.z]; }
  zoomAt(sx, sy, f) {
    const [wx, wy] = this.toWorld(sx, sy);
    this.cam.z = Math.max(this.min, Math.min(3.2, this.cam.z * f));
    this.cam.x = wx - (sx - this.vw / 2) / this.cam.z; this.cam.y = wy - (sy - this.vh / 2) / this.cam.z;
    this.clampCam();
  }
  focus(x, y, z = 1.7) { this.cam.x = x; this.cam.y = y; this.cam.z = Math.max(this.cam.z, z); this.clampCam(); }

  bind() {
    const el = this.canvas, pos = e => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    let moved = 0;
    el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); if (!this.pointers.size) moved = 0; this.pointers.set(e.pointerId, pos(e)); });
    el.addEventListener('pointermove', e => {
      const old = this.pointers.get(e.pointerId);
      if (!old) return;
      const now = pos(e), dx = now[0] - old[0], dy = now[1] - old[1];
      if (this.pointers.size === 1) {
        moved += Math.hypot(dx, dy);
        if (moved > 6) { this.follow = false; this.cam.x -= dx / this.cam.z; this.cam.y -= dy / this.cam.z; this.clampCam(); }
      } else {
        moved = 99;
        const other = [...this.pointers].find(([id]) => id !== e.pointerId)[1];
        const d0 = Math.hypot(old[0] - other[0], old[1] - other[1]), d1 = Math.hypot(now[0] - other[0], now[1] - other[1]);
        if (d0 > 0) this.zoomAt((now[0] + other[0]) / 2, (now[1] + other[1]) / 2, d1 / d0);
      }
      this.pointers.set(e.pointerId, now);
    });
    const up = (e, tap) => {
      if (this.pointers.delete(e.pointerId) && tap && !this.pointers.size && moved <= 6) this.tap(...pos(e));
    };
    el.addEventListener('pointerup', e => up(e, true));
    el.addEventListener('pointercancel', e => up(e, false));
    el.addEventListener('wheel', e => { e.preventDefault(); this.zoomAt(...pos(e), Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
  }

  tap(sx, sy) {
    if (!this.world) return;
    const [x, y] = this.toWorld(sx, sy), reach = Math.max(16, 22 / this.cam.z);
    let best = null, bd = reach;
    for (const { p, at } of this.visible ?? []) { const d = Math.hypot(at.x - x, at.y - 12 - y); if (d < bd) { bd = d; best = p; } }
    if (best) return this.onTap({ person: best.id });
    const pl = Object.values(PLACES).find(q => q.kind !== 'meydan' && Math.abs(q.x - x) < 46 && y < q.y + 8 && y > q.y - 90);
    if (pl) this.onTap({ place: pl.id });
  }

  draw(w, time) {
    if (!this.vw) return;
    this.world = w;
    const g = this.g, season = seasonOf(w.day);
    const key = [season, w.shops.map(s => +s.open).join(''), [...new Set(w.people.map(p => p.home))].sort().join('.')].join('|');
    if (key !== this.sheetKey) {
      this.sheet.width = W * 2; this.sheet.height = H * 2;
      const sg = this.sheet.getContext('2d'); sg.scale(2, 2);
      drawStatic(sg, w); this.sheetKey = key;
    }

    const all = w.people.map(p => ({ p, at: whereIs(w, p) }));
    const sel = all.find(a => a.p.id === this.selected);
    if (this.follow && sel) {
      const at = sel.at.hidden ? PLACES[sel.at.place] : sel.at;
      this.cam.x += (at.x - this.cam.x) * 0.08; this.cam.y += (at.y - this.cam.y) * 0.08; this.clampCam();
    }
    const { x, y, z } = this.cam, k = z * this.dpr;
    g.setTransform(k, 0, 0, k, (this.vw / 2 - x * z) * this.dpr, (this.vh / 2 - y * z) * this.dpr);
    g.drawImage(this.sheet, 0, 0, W, H);

    if (isMarketDay(w.day) && w.clock > 8 && w.clock < 16) {
      [[-62, -20, '#d8432e'], [62, -20, '#2f7f8f'], [-58, 26, '#e0a029'], [58, 26, '#6a5aa8']].forEach(([dx, dy, c]) => {
        const sx = SQUARE.x + dx, sy = SQUARE.y + dy;
        box(g, '#a87c56', sx - 15, sy - 9, 30, 9); for (let i = 0; i < 5; i++) box(g, i % 2 ? '#fff' : c, sx - 17 + i * 6.8, sy - 26, 6.8, 9); box(g, '#6d4b32', sx - 16, sy - 18, 2, 18); box(g, '#6d4b32', sx + 14, sy - 18, 2, 18);
      });
    }

    // Çeşme
    oval(g, '#8d9a9c', SQUARE.x, SQUARE.y, 19, 11); oval(g, '#6fb6cc', SQUARE.x, SQUARE.y - 1, 15, 8); box(g, '#a8b2b3', SQUARE.x - 3, SQUARE.y - 20, 6, 20, 2);

    this.visible = all.filter(a => !a.at.hidden).sort((a, b) => a.at.y - b.at.y);
    for (const { p, at } of this.visible) person(g, p, at, this.still.matches ? 0 : time, p.id === this.selected);

    // Baca dumanı
    if (!this.still.matches) for (const pl of Object.values(PLACES)) {
      const on = pl.kind === 'ev' ? (season === 3 || darkness(w.clock) > 0.4) && all.some(a => a.at.hidden && a.at.place === pl.id)
        : (pl.kind === 'firin' || pl.kind === 'demirci') && w.clock > 6 && w.clock < 17 && w.shops.find(s => s.kind === pl.kind).open;
      if (!on) continue;
      const half = pl.kind === 'ev' ? 31 : 38;
      for (let i = 0; i < 4; i++) { const t = (time / 3200 + i / 4 + hash(pl.x)) % 1; oval(g, `rgba(240,240,240,${0.42 * (1 - t)})`, pl.x + half - 21 + Math.sin(t * 5 + i) * 5 + t * 12, pl.y - 82 - t * 44, 4 + t * 8, 4 + t * 7); }
    }

    // Gece: önce karartma, sonra ışıklar
    const dark = darkness(w.clock);
    const gray = { bulutlu: 0.1, yagmurlu: 0.18, firtina: 0.32, karli: 0.05 }[w.weather] ?? 0;
    if (dark > 0 || gray) {
      g.globalCompositeOperation = 'multiply';
      g.fillStyle = `rgb(${mix(255, 92, dark) - gray * 200},${mix(255, 106, dark) - gray * 170},${mix(255, 164, dark) - gray * 120})`;
      g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over';
    }
    if (dark > 0.35) {
      const a = Math.min(1, (dark - 0.35) * 2);
      const busy = new Set(all.filter(q => !q.at.walking).map(q => q.at.place));
      for (const pl of Object.values(PLACES)) {
        if (pl.kind === 'meydan' || !busy.has(pl.id) || (w.clock > 23.2 || w.clock < 5.6)) continue;
        for (const [wx, wy, ww, wh] of windows(pl.kind)) box(g, `rgba(255,206,110,${a})`, pl.x + wx, pl.y + wy, ww, wh);
        this.glow(pl.x, pl.y - 18, 62, a * 0.42);
      }
      for (const [lx, ly] of [[454, 560], [548, 560], [452, 655], [550, 655], [468, 296], [534, 470], [466, 760], [534, 930]]) {
        box(g, '#2c3236', lx - 1.5, ly - 30, 3, 30); oval(g, `rgba(255,226,150,${a})`, lx, ly - 32, 4, 4); this.glow(lx, ly - 22, 58, a * 0.5);
      }
    }
    const guard = dark > 0.35 && this.visible.find(a => a.p.role === 'bekci');
    if (guard) { this.glow(guard.at.x, guard.at.y - 10, 48, 0.6); oval(g, '#ffe6a0', guard.at.x + 8, guard.at.y - 9, 2.6, 3.2); }
    this.precipitation(w, time);

    for (let i = 0; i < this.visible.length; i++) {
      const { p, at } = this.visible[i];
      const near = this.visible.find(o => o.p.id > p.id && Math.hypot(o.at.x - at.x, o.at.y - at.y) < 26);
      if (near && hash(p.id, near.p.id, Math.floor(time / 4000)) < 0.24) {
        const r = relOf(w, p.id, near.p.id);
        const [t, c] = r.s === 'es' || r.s === 'sevgili' ? ['♥', '#d8432e'] : r.v < -25 ? ['!', '#c0392b'] : r.v > 40 ? ['♪', '#2f7f8f'] : ['…', '#555'];
        bubble(g, at.x + 9, at.y - 38, t, c);
      }
      if (p.id === w.me) this.label('Sen', at.x, at.y + 13, '#c93f2a');
      else if (p.id === this.selected || z > 1.9) this.label(p.name, at.x, at.y + 13);
    }
    if (sel?.at.hidden) { const h = PLACES[sel.at.place]; this.label(sel.p.id === w.me ? 'Evdesin' : `${sel.p.name} evde`, h.x, h.y + 14); }
  }

  glow(x, y, r, a) {
    const g = this.g, gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(255,200,110,${a})`); gr.addColorStop(1, 'rgba(255,200,110,0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  label(text, x, y, color = 'rgba(20,30,34,.82)') {
    const g = this.g; g.font = '700 9.5px system-ui, sans-serif'; g.textAlign = 'center';
    const tw = g.measureText(text).width + 9;
    box(g, color, x - tw / 2, y - 7, tw, 13, 4); g.fillStyle = '#fff'; g.fillText(text, x, y + 3);
  }
  precipitation(w, time) {
    const snow = w.weather === 'karli', rain = w.weather === 'yagmurlu' || w.weather === 'firtina';
    if ((!snow && !rain) || this.still.matches) return;
    const g = this.g, storm = w.weather === 'firtina', n = storm ? 200 : 130;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.strokeStyle = 'rgba(215,232,242,.5)'; g.lineWidth = 1.2; g.fillStyle = 'rgba(255,255,255,.88)';
    g.beginPath();
    for (let i = 0; i < n; i++) {
      const sp = snow ? 0.035 + hash(i, 2) * 0.03 : 0.55 + hash(i, 2) * 0.25;
      const y = (hash(i, 3) * this.vh + time * sp) % (this.vh + 20) - 10;
      const x = (hash(i, 4) * this.vw + (snow ? Math.sin(time / 1400 + i) * 14 : -y * (storm ? 0.4 : 0.12)) + this.vw) % this.vw;
      if (snow) { g.moveTo(x + 2, y); g.arc(x, y, 1.2 + hash(i, 5) * 1.6, 0, 7); }
      else { g.moveTo(x, y); g.lineTo(x - (storm ? 5 : 1.6), y + 12); }
    }
    snow ? g.fill() : g.stroke();
    const { x, y, z } = this.cam, k = z * this.dpr;
    g.setTransform(k, 0, 0, k, (this.vw / 2 - x * z) * this.dpr, (this.vh / 2 - y * z) * this.dpr);
  }
}
