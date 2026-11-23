import test from 'node:test';
import assert from 'node:assert/strict';
import { wantsCalc, CALC_DECKS } from '../js/calcpad.js';

test('計算メモは理科の calc カードだけ', () => {
  assert.deepEqual(CALC_DECKS, ['rika']);
  assert.equal(wantsCalc({ calc: true }, { id: 'rika' }), true);
  assert.equal(wantsCalc({}, { id: 'rika' }), false);
  assert.equal(wantsCalc({ calc: true }, { id: 'shakai' }), false);
  assert.equal(wantsCalc({ calc: true }, { id: 'sansu' }, ['rika', 'sansu']), true); // ほかの教科にも広げられる
  assert.equal(wantsCalc(null, { id: 'rika' }), false);
});
