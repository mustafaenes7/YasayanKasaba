// Oyuncu raporu: rastgele oynanınca neler oluyor, kaç farklı söz duyuluyor
import * as sim from '../public/sim.js';
process.env.NODE_TEST_CONTEXT ??= 'child';
const { play } = await import('./talk.test.mjs');
const seen = {};
for (let s = 1; s <= 8; s++) {
  const w = play(s * 17, 60, seen), me = sim.mePerson(w), r = sim.relationsOf(w, me.id);
  console.log(`#${s} para ${Math.round(me.money)} moral ${Math.round(me.mood)} iş ${sim.jobTitle(w, me)} dost ${r.filter(x => x.v > 40).length} küs ${r.filter(x => x.v < -30).length} eş ${me.partner ? r.find(x => x.other.id === me.partner)?.s : '-'}`);
}
// İyi niyetli oyuncu: borçsuz, kibar, hedefli
const talk = await import('../public/talk.js');
const GOOD = ['evlen', 'acil', 'is', 'devir', 'flort', 'sevgi', 'ozur', 'nasil', 'fikir', 'haber', 'hediye'];
for (let s = 1; s <= 10; s++) {
  const w = sim.createWorld('T', s * 23); sim.advance(w, 24 * 10);
  sim.addPlayer(w, { name: 'Deniz', surname: 'Yolcu', sex: s % 2 ? 'f' : 'm', age: 32, look: s, traits: ['sakin', 'romantik'] });
  const at = {};
  for (let d = 0; d < 90; d++) {
    w.clock = 12; const me = sim.mePerson(w);
    if (!me.job && me.money < 60) talk.gig(w);
    while (w.player.energy > 0) {
      const c0 = w.people.filter(p => !talk.talkBlock(w, p) && sim.isAdult(p)).sort((a, b) => sim.relOf(w, me.id, b.id).v + (sim.canLove(me, b) && !b.partner ? 40 : 0) + (b.boss && !me.job ? 60 : 0) - sim.relOf(w, me.id, a.id).v - (sim.canLove(me, a) && !a.partner ? 40 : 0) - (a.boss && !me.job ? 60 : 0))[0];
      if (!c0) break;
      const c = talk.startTalk(w, c0.id);
      while (!c.over) { const o = c.options, i = GOOD.map(g => o.findIndex(x => x.id === g && talk.canPick(w, x))).find(i => i >= 0) ?? (o[0].id === 'bye' || !talk.canPick(w, o[0]) || o[0].id === 'hakaret' ? o.length - 1 : 0); talk.choose(w, c, i); }
      if (me.job) at.is ??= d; if (me.boss) at.dukkan ??= d; if (me.partner) at.ask ??= d; if (me.partner && sim.relOf(w, me.id, me.partner).s === 'es') at.dugun ??= d;
    }
    sim.advance(w, 24);
  }
  const me = sim.mePerson(w); console.log(`iyi oyuncu #${s} para ${Math.round(me.money)} moral ${Math.round(me.mood)} ${sim.jobTitle(w, me)} gün:`, JSON.stringify(at));
}
console.log('farklı söz', seen.lines.size, 'kulak misafiri', seen.ear.size, JSON.stringify(seen.opts));
