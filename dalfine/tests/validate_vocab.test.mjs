import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateVocab} from '../tools/build_vocab.mjs';

const ok = () => ({id: 'v-caleche', track: 'vocab', topic: 'maison', level: 'C1', type: 'sens', word: 'calèche', pos: 'n. f.',
  contexts: [{text: 'La calèche attendait.', form: 'calèche'}], options: ['a', 'b', 'c', 'd'], answers: ['a'],
  explanation: 'Voiture à cheval.', synonym: '', translation: 'caleche'});
const bank = (...qs) => ({topics: [{id: 'maison', label: 'Maison'}], questions: qs});

test('banco válido passa', () => assert.deepEqual(validateVocab(bank(ok())).errs, []));
test('id com acento falha', () => assert.ok(validateVocab(bank({...ok(), id: 'v-calèche'})).errs.length));
test('resposta fora das opções falha', () => assert.ok(validateVocab(bank({...ok(), answers: ['z']})).errs.length));
test('forma ausente do contexto falha', () => assert.ok(validateVocab(bank({...ok(), contexts: [{text: 'Rien.', form: 'calèche'}]})).errs.length));
test('opções repetidas falham', () => assert.ok(validateVocab(bank({...ok(), options: ['a', 'a', 'c', 'd']})).errs.length));
test('tradução vazia falha', () => assert.ok(validateVocab(bank({...ok(), translation: ' '})).errs.length));
test('tema desconhecido falha', () => assert.ok(validateVocab(bank({...ok(), topic: 'xyz'})).errs.length));
test('id repetido falha', () => assert.ok(validateVocab(bank(ok(), ok())).errs.some(e => e.includes('repetido'))));

import {applyReview} from '../tools/build_vocab.mjs';
test('revisão corrige campos e remove palavras', () => {
  const qs = [ok(), {...ok(), id: 'v-autre'}];
  const out = applyReview(qs, [{id: 'v-caleche', action: 'fix', set: {translation: 'carruagem'}}, {id: 'v-autre', action: 'drop'}]);
  assert.equal(out.length, 1);
  assert.equal(out[0].translation, 'carruagem');
  assert.equal(qs[0].translation, 'caleche');
});
test('revisão com id inexistente falha', () => assert.throws(() => applyReview([ok()], [{id: 'v-nada', action: 'drop'}])));
test('revisão não pode mudar contextos', () => assert.throws(() => applyReview([ok()], [{id: 'v-caleche', action: 'fix', set: {contexts: []}}])));

test('nível B2 e freq numérica passam', () => assert.deepEqual(validateVocab(bank({...ok(), level: 'B2', freq: 12.5})).errs, []));
test('freq não numérica falha', () => assert.ok(validateVocab(bank({...ok(), freq: 'muito'})).errs.length));
test('faixa é deduzida da frequência', async () => {
  const {bandOf} = await import('../tools/build_vocab.mjs');
  assert.equal(bandOf(15), 'frequent');
  assert.equal(bandOf(3), 'litteraire');
  assert.equal(bandOf(undefined), 'rare');
});

test('classe no plural é aceita', () => assert.deepEqual(validateVocab(bank({...ok(), pos: 'n. f. pl.'})).errs, []));
test('forma dentro de outra palavra falha', () => assert.ok(validateVocab(bank({...ok(), contexts: [{text: 'Les calèchesses.', form: 'calèche'}]})).errs.length));
test('opções iguais após normalizar falham', () => assert.ok(validateVocab(bank({...ok(), options: ['a', 'A.', 'c', 'd']})).errs.length));

import {styleOptions} from '../tools/build_vocab.mjs';
test('opções começam em minúscula e a resposta acompanha', () => {
  const q = styleOptions({...ok(), options: ['Voiture à cheval', 'Petite armoire', 'ONU sigle', 'd'], answers: ['Voiture à cheval']});
  assert.deepEqual(q.options, ['voiture à cheval', 'petite armoire', 'ONU sigle', 'd']);
  assert.deepEqual(q.answers, ['voiture à cheval']);
});
