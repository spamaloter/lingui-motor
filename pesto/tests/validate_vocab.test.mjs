import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateVocab} from '../tools/build_vocab.mjs';

const ok = () => ({id: 'v-caleche', track: 'vocab', topic: 'casa', level: 'C1', type: 'sens', word: 'calesse', pos: 's. m.',
  contexts: [{text: 'Il calesse aspettava.', form: 'calesse', pt: 'A caleche esperava.'}], options: ['a', 'b', 'c', 'd'], optionsPt: ['1', '2', '3', '4'], answers: ['a'],
  explanation: 'Carrozza a cavalli.', synonym: '', translation: 'caleche'});
const bank = (...qs) => ({topics: [{id: 'casa', label: 'Casa'}], questions: qs});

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

test('nível A1 e posto numérico passam', () => assert.deepEqual(validateVocab(bank({...ok(), level: 'A1', rank: 1250})).errs, []));
test('nível C2 não existe no Pesto', () => assert.ok(validateVocab(bank({...ok(), level: 'C2'})).errs.length));
test('posto não numérico falha', () => assert.ok(validateVocab(bank({...ok(), rank: 'alto'})).errs.length));
test('faixa é deduzida do posto na lista de frequência', async () => {
  const {bandOf} = await import('../tools/build_vocab.mjs');
  assert.equal(bandOf(300), 'base');
  assert.equal(bandOf(4000), 'frequente');
  assert.equal(bandOf(9000), 'raro');
});
test('faixas e temas em italiano', async () => {
  const {BANDS, TOPICS} = await import('../tools/build_vocab.mjs');
  assert.deepEqual(BANDS.map(b => b.id), ['base', 'frequente', 'raro']);
  assert.ok(TOPICS.some(t => t.id === 'viaggio') && TOPICS.every(t => !/[A-Z]/.test(t.id)));
});

test('classes italianas são aceitas', () => {
  for (const pos of ['s. f. pl.', 'agg.', 'avv.', 'inter.', 'cong.', 'loc.']) assert.deepEqual(validateVocab(bank({...ok(), pos})).errs, [], pos);
});
test('classe francesa falha', () => assert.ok(validateVocab(bank({...ok(), pos: 'n. f.'})).errs.length));
test('forma dentro de outra palavra falha', () => assert.ok(validateVocab(bank({...ok(), contexts: [{text: 'I calessetti.', form: 'calesse'}]})).errs.length));
test('opções iguais após normalizar falham', () => assert.ok(validateVocab(bank({...ok(), options: ['a', 'A.', 'c', 'd']})).errs.length));

import {styleOptions} from '../tools/build_vocab.mjs';
test('opções começam em minúscula e a resposta acompanha', () => {
  const q = styleOptions({...ok(), options: ['Carrozza a cavalli', 'Piccolo armadio', 'ONU sigla', 'd'], answers: ['Carrozza a cavalli']});
  assert.deepEqual(q.options, ['carrozza a cavalli', 'piccolo armadio', 'ONU sigla', 'd']);
  assert.deepEqual(q.answers, ['carrozza a cavalli']);
});

test('opções sem tradução completa falham', () => {
  assert.ok(validateVocab(bank({...ok(), optionsPt: undefined})).errs.length);
  assert.ok(validateVocab(bank({...ok(), optionsPt: ['1', '2', ' ', '4']})).errs.length);
});
test('traduções das opções são ligadas pelo texto, na ordem das opções', async () => {
  const {addOptionsPt} = await import('../tools/build_vocab.mjs');
  assert.deepEqual(addOptionsPt(ok(), {'v-caleche': {d: 'D', c: 'C', b: 'B', a: 'A'}}).optionsPt, ['A', 'B', 'C', 'D']);
  assert.deepEqual(addOptionsPt(ok(), {}).optionsPt, ['', '', '', '']);
});

import {addContextPt} from '../tools/build_vocab.mjs';
test('frase sem tradução falha', () => assert.ok(validateVocab(bank({...ok(), contexts: [{text: 'Il calesse aspettava.', form: 'calesse'}]})).errs.some(e => e.includes('frasi-pt'))));
test('tradução da frase é ligada pelo texto: frase mudada fica sem tradução', () => {
  const table = {'v-caleche': {'Il calesse aspettava.': 'A caleche esperava.'}};
  assert.equal(addContextPt(ok(), table).contexts[0].pt, 'A caleche esperava.');
  assert.equal(addContextPt({...ok(), contexts: [{text: 'Un calesse aspettava.', form: 'calesse'}]}, table).contexts[0].pt, '');
});
