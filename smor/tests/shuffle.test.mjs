import {test} from 'node:test';
import assert from 'node:assert/strict';
import {seededShuffle} from '../js/vocab.js';

test('mesma semente, mesma ordem', () => assert.deepEqual(seededShuffle(['a', 'b', 'c', 'd'], 'x1'), seededShuffle(['a', 'b', 'c', 'd'], 'x1')));
test('não perde nem duplica itens', () => assert.deepEqual([...seededShuffle(['a', 'b', 'c', 'd'], 'q')].sort(), ['a', 'b', 'c', 'd']));
test('não altera o original', () => { const o = ['a', 'b', 'c']; seededShuffle(o, 'z'); assert.deepEqual(o, ['a', 'b', 'c']); });
test('a primeira opção nem sempre fica em primeiro', () => {
  const firsts = new Set(Array.from({length: 40}, (_, i) => seededShuffle(['a', 'b', 'c', 'd'], 'id' + i)[0]));
  assert.ok(firsts.size >= 3);
});

import {optionOrder} from '../js/vocab.js';

test('ordem das opções muda entre aparições e é fixa numa mesma', () => {
  const o = ['a', 'b', 'c', 'd'];
  assert.deepEqual(optionOrder(o, 'q9', 0), optionOrder(o, 'q9', 0));
  const seen = new Set([0, 1, 2, 3, 4, 5].map(s => optionOrder(o, 'q9', s).join('')));
  assert.ok(seen.size > 1);
});
