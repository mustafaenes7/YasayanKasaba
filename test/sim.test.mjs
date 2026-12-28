import test from 'node:test';
import assert from 'node:assert/strict';
import * as sim from '../public/sim.js';

function check(w) {
  const ids = new Set(w.people.map(p => p.id));
  for (const p of w.people) {
    assert.ok(Number.isFinite(p.money) && p.money >= -0.001, `para: ${p.name} ${p.money}`);
    assert.ok(Number.isFinite(p.mood), 'moral');
    if (p.partner) assert.equal(sim.byId(w, p.partner)?.partner, p.id, 'eş karşılıklı olmalı');
    assert.ok(p.parents.every(id => ids.has(id)));
    assert.ok(p.home >= 0 && p.home < 14);
    if (!sim.isAdult(p)) assert.ok(p.parents.length > 0, 'çocuk ailesiz kaldı');
    if (p.job && !p.role) assert.ok(sim.shop(w, p.job).open, 'kapalı dükkânda çalışan var');
  }
  for (const kind of Object.keys(sim.KINDS)) assert.ok(w.people.filter(p => p.job === kind && p.boss).length <= 1, 'tek patron');
}

test('aynı tohum aynı tarihi yazar, parça parça ilerletmek sonucu değiştirmez', () => {
  const a = sim.createWorld('Test', 42), b = sim.createWorld('Test', 42);
  sim.advance(a, 24 * 100);
  for (let i = 0; i < 400; i++) sim.advance(b, 6);
  assert.deepEqual(a, b);
});

test('kaydedip yüklemek sonucu değiştirmez', () => {
  const a = sim.createWorld('Test', 7);
  sim.advance(a, 24 * 30);
  const b = JSON.parse(JSON.stringify(a));
  sim.advance(a, 24 * 60); sim.advance(b, 24 * 60);
  assert.deepEqual(a, b);
});

// Uzun test parçalara bölünebilir: PART=0..2 ile her parça 10 kasaba çalıştırır
const part = process.env.PART;
const seeds = Array.from({ length: 30 }, (_, i) => i + 1).filter(s => part === undefined || s % 3 === Number(part));
test(`${seeds.length} farklı kasaba 5 yıl boyunca ayakta kalır`, () => {
  for (const seed of seeds) {
    const w = sim.createWorld('Test', seed * 7919);
    for (let d = 0; d < 560; d++) {
      sim.advance(w, 24);
      check(w);
      const open = w.shops.filter(s => s.open && !sim.KINDS[s.kind].public).length;
      assert.ok(open >= 3, `tohum ${seed} gün ${d}: ${open} dükkân`);
      assert.ok(w.people.length >= 17 && w.people.length <= 34, `nüfus ${w.people.length}`);
    }
    assert.ok(JSON.stringify(w).length < 400_000, 'kayıt çok büyüdü');
  }
});

test('ekler ünlü uyumuna uyar', () => {
  assert.equal(sim.ek('Ayşe', 'in'), "Ayşe'nin");
  assert.equal(sim.ek('Murat', 'e'), "Murat'a");
  assert.equal(sim.ek('Yusuf', 'in'), "Yusuf'un");
  assert.equal(sim.ek('Ömer', 'i'), "Ömer'i");
  assert.equal(sim.ek('Tarık', 'den'), "Tarık'tan");
  assert.equal(sim.ek('Gülay', 'le'), "Gülay'la");
});

test('program geçerli yerleri sırayla verir', () => {
  const w = sim.createWorld('Test', 3);
  for (let d = 0; d < 14; d++) for (const p of w.people) {
    const plan = sim.schedule(w, p, d);
    for (let i = 1; i < plan.length; i++) assert.ok(plan[i][0] > plan[i - 1][0]);
    for (const [, place] of plan) assert.ok(place === 'meydan' || place.startsWith('ev:') || sim.KINDS[place]);
  }
});
