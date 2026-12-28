// Denge raporu: node test/denge.mjs [yıl]
import * as sim from '../public/sim.js';
const years = Number(process.argv[2] ?? 3);
const kinds = {};
let days = 0;
for (let seed = 1; seed <= 12; seed++) {
  const w = sim.createWorld('Deneme', seed * 101);
  let minOpen = 9, sumOpen = 0, sumJobless = 0;
  for (let d = 0; d < years * 112; d++) {
    sim.advance(w, 24);
    w.news.filter(n => n.d === w.day - 1 && n.w > 1).forEach(n => (kinds[n.k] = (kinds[n.k] ?? 0) + 1));
    const h = w.history.at(-1);
    minOpen = Math.min(minOpen, h.open); sumOpen += h.open; sumJobless += h.jobless; days++;
  }
  const h = w.history.at(-1), n = years * 112;
  const st = Object.values(w.rel).reduce((o, r) => ((o[r.s || '-'] = (o[r.s || '-'] ?? 0) + 1), o), {});
  console.log(`#${seed} nüfus ${h.pop} para ${h.money} moral ${h.mood} dükkân ort ${(sumOpen / n).toFixed(1)} min ${minOpen} işsiz ${(sumJobless / n).toFixed(1)} kasa ${Math.round(w.treasury)} ${JSON.stringify(w.stats)} ${JSON.stringify(st)}`);
}
console.log('100 günde olay:', Object.entries(kinds).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${(v / days * 100).toFixed(1)}`).join(', '));
