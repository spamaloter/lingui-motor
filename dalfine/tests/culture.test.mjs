import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateCulture} from '../tools/build_culture.mjs';

const ok = {id: 'c-table-x', family: 'table', kind: 'deduire', prompt: 'p', options: ['a', 'b', 'c', 'd'], answers: ['a'], explanation: 'e'};
test('banco de cultura válido passa', () => assert.deepEqual(validateCulture([ok]), []));
test('resposta fora das opções, família e tipo inválidos são erros', () => {
  const errs = validateCulture([{...ok, answers: ['z']}, {...ok, id: 'c-table-y', family: 'sport'}, {...ok, id: 'c-table-z', kind: 'quiz'}]);
  assert.equal(errs.length, 3);
});
test('id repetido é erro', () => assert.equal(validateCulture([ok, ok]).length, 1));
