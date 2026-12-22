import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validate} from '../tools/validate_bank.mjs';

const base = q => ({topics: [{id: 't', label: 'T'}], questions: Array.from({length: 12}, (_, i) => ({
  id: `t-${i}`, topic: 't', level: 'B1', type: 'lacuna', prompt: 'Il ___ (être).', answers: ['était'], explanation: 'x', ...(i === 0 ? q : {}),
}))});

test('banco válido passa', () => assert.deepEqual(validate(base({})).errs, []));
test('resposta fora das opções falha', () => assert.ok(validate(base({type: 'escolha', options: ['a', 'b'], answers: ['c']})).errs.length));
test('trecho do erro tem de estar na frase', () => assert.ok(validate(base({type: 'erro', prompt: 'Je suis allé', options: ['Je', 'allée'], answers: ['allée']})).errs.length));
test('transforma exige instrução', () => assert.ok(validate(base({type: 'transforma', prompt: 'x'})).errs.length));
test('tópico com menos de 12 falha', () => {
  const b = base({}); b.questions.pop();
  assert.ok(validate(b).errs.some(e => e.includes('só 11')));
});
test('id repetido falha', () => {
  const b = base({}); b.questions[1].id = 't-0';
  assert.ok(validate(b).errs.some(e => e.includes('repetido')));
});

test('níveis A1 e A2 valem', () => {
  const {errs} = validate({topics: [{id: 't'}], questions: Array.from({length: 12}, (_, i) => ({id: `a-${i}`, topic: 't', level: i % 2 ? 'A1' : 'A2', type: 'lacuna', prompt: 'Io ___ (essere) qui.', answers: ['sono'], explanation: 'x'}))});
  assert.deepEqual(errs, []);
});
