import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talOrd} from '../js/tal.js';
test('números por extenso', () => {
  const t = {0: 'nul', 1: 'en', 12: 'tolv', 20: 'tyve', 21: 'enogtyve', 25: 'femogtyve', 50: 'halvtreds', 57: 'syvoghalvtreds', 60: 'tres', 74: 'fireoghalvfjerds', 80: 'firs', 99: 'nioghalvfems',
    100: 'et hundrede', 125: 'et hundrede og femogtyve', 250: 'to hundrede og halvtreds', 1250: 'et tusind to hundrede og halvtreds', 1005: 'et tusind og fem', 2000: 'to tusind'};
  for (const [n, w] of Object.entries(t)) assert.equal(talOrd(+n), w);
});
test('de 0 a 999 não há dois iguais', () => assert.equal(new Set(Array.from({length: 1000}, (_, i) => talOrd(i))).size, 1000));
test('fora do alcance: erro', () => { for (const n of [-1, 1.5, 10000]) assert.throws(() => talOrd(n)); });
