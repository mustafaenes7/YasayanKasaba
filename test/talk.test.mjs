import test from 'node:test';
import assert from 'node:assert/strict';
import * as sim from '../public/sim.js';
import * as talk from '../public/talk.js';

const player = (w, i) => sim.addPlayer(w, { name: 'Deniz', surname: 'Yolcu', sex: i % 2 ? 'f' : 'm', age: 24 + i, look: 1000 + i, traits: [['kavgaci', 'romantik'], ['sakin', 'comert'], ['sakaci', 'hirsli'], ['dedikoducu', 'tembel']][i % 4] });
const clean = t => { assert.ok(typeof t === 'string' && t.length > 1, `boş söz: ${t}`); assert.ok(!/undefined|NaN|null|\[object|''/.test(t), `bozuk söz: ${t}`); };

function check(w) {
  const me = sim.mePerson(w);
  assert.ok(me, 'oyuncu kasabada kalmalı');
  assert.ok(w.player.energy >= 0 && w.player.energy <= sim.MAX_ENERGY);
  for (const p of w.people) {
    assert.ok(Number.isFinite(p.money) && p.money >= -0.001, `para ${p.name} ${p.money}`);
    if (p.partner) assert.equal(sim.byId(w, p.partner)?.partner, p.id);
    if (p.job && !p.role) assert.ok(sim.shop(w, p.job).open, 'kapalı dükkânda çalışan');
  }
  for (const k of Object.keys(sim.KINDS)) assert.ok(w.people.filter(p => p.job === k && p.boss).length <= 1);
}

// Rastgele oynayan bir oyuncu: her gün konuşur, dinler, dükkân alır
export function play(seed, days, seen = {}) {
  const w = sim.createWorld('Test', seed);
  sim.advance(w, 24 * 12);
  player(w, seed);
  const r = n => Math.floor(sim.hash(seed, w.day, seen.n = (seen.n ?? 0) + 1) * n);
  for (let d = 0; d < days; d++) {
    w.clock = 10 + r(10);
    while (w.player.energy > 0) {
      if (r(4) === 0) {
        const e = talk.eavesdrop(w, w.people.filter(p => p.id !== w.me)[r(8)].id, w.people.filter(p => p.id !== w.me)[8 + r(8)].id);
        for (const [id, t] of e.lines) { assert.ok(sim.byId(w, id)); clean(t); (seen.ear ??= new Set()).add(t); }
        continue;
      }
      const open = w.people.filter(p => !talk.talkBlock(w, p));
      const c = talk.startTalk(w, open[r(open.length)].id);
      let guard = 0;
      while (!c.over) {
        assert.ok(c.options.length >= 1 && c.options.length <= 5 && guard++ < 6);
        const ok = c.options.map((o, i) => i).filter(i => talk.canPick(w, c.options[i]));
        c.options.forEach(o => clean(o.t));
        const i = ok[r(ok.length)];
        (seen.opts ??= {})[c.options[i].id ?? 'konu'] = (seen.opts[c.options[i].id ?? 'konu'] ?? 0) + 1;
        talk.choose(w, c, i);
        check(w);
      }
      c.log.forEach(l => { clean(l.t); if (l.by === 'npc') (seen.lines ??= new Set()).add(l.t); });
    }
    const shut = w.shops.find(s => !s.open);
    if (shut) talk.buyVacant(w, shut.kind);
    if (r(40) === 0) talk.quitJob(w);
    w.player.order = Object.keys(sim.ORDERS)[r(3)];
    sim.advance(w, 24);
    check(w);
  }
  return w;
}

test('20 rastgele oyuncu 150 gün boyunca kasabayı bozmaz', () => { for (let s = 1; s <= 20; s++) play(s * 13, 150); });

test('oyunculu kasaba kaydedilip yüklenince aynı ilerler', () => {
  const a = play(5, 40), b = JSON.parse(JSON.stringify(a));
  assert.ok(sim.isValidWorld(b));
  sim.advance(a, 24 * 90); sim.advance(b, 24 * 90);
  assert.deepEqual(a, b);
});

test('oyuncu yokken karakteri evlenmez, dükkân açmaz, gitmez', () => {
  for (let s = 1; s <= 15; s++) {
    const w = sim.createWorld('Test', s * 7); const me = player(w, s);
    sim.advance(w, 24 * 300);
    assert.ok(sim.mePerson(w)); assert.equal(sim.mePerson(w).partner, null); assert.equal(sim.mePerson(w).job, null);
    assert.equal(w.player.energy, sim.MAX_ENERGY); assert.equal(me.id, w.me);
  }
});

test('aynı kişiyle günde bir kez, uyurken hiç konuşulmaz', () => {
  const w = sim.createWorld('Test', 3); player(w, 1);
  const p = w.people.find(x => x.id !== w.me && x.role !== 'bekci' && sim.isAdult(x));
  w.clock = 3; assert.match(talk.talkBlock(w, p), /uyuyor/);
  w.clock = 12; assert.ok(talk.startTalk(w, p.id)); assert.equal(talk.startTalk(w, p.id), null);
  assert.equal(w.player.energy, 2);
});
