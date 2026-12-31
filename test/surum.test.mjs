import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stamp, RE } from '../tools/surum.mjs';
test('sw.js parmak izleri güncel (değilse: node tools/surum.mjs)', () => {
  assert.equal(readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8').replace(/\r/g, '').match(RE)?.[0], stamp());
});
