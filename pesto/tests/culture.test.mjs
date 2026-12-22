import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateCulture, addPt} from '../tools/build_culture.mjs';

const ok = {id: 'c-cucina-x', family: 'cucina', kind: 'deduci', prompt: 'p', options: ['a', 'b', 'c', 'd'], answers: ['a'], explanation: 'e',
  promptPt: 'P', optionsPt: ['A', 'B', 'C', 'D'], explanationPt: 'E'};
test('banco de cultura válido passa', () => assert.deepEqual(validateCulture([ok]), []));
test('resposta fora das opções, família e tipo inválidos são erros', () => {
  const errs = validateCulture([{...ok, answers: ['z']}, {...ok, id: 'c-cucina-y', family: 'sport'}, {...ok, id: 'c-cucina-z', kind: 'quiz'}]);
  assert.equal(errs.length, 3);
});
test('id repetido é erro', () => assert.equal(validateCulture([ok, ok]).length, 1));

test('falta de tradução da pergunta, de uma opção ou da explicação é erro', () => {
  for (const bad of [{promptPt: ''}, {optionsPt: ['A', 'B', '', 'D']}, {explanationPt: undefined}])
    assert.ok(validateCulture([{...ok, ...bad}]).some(e => e.includes('pt.json')), JSON.stringify(bad));
});
test('traduções são ligadas pelo texto italiano: texto mudado fica sem tradução', () => {
  const table = {'c-cucina-x': {p: 'P', a: 'A', b: 'B', c: 'C', d: 'D', e: 'E'}};
  const {promptPt, optionsPt, explanationPt, ...bare} = ok;
  assert.deepEqual(addPt(bare, table), ok);
  assert.equal(addPt({...bare, prompt: 'novo'}, table).promptPt, '');
});
