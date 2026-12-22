import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pickContext} from '../js/vocab.js';

const q = ctx => ({contexts: ctx});

test('forma flexionada é destacada', () => assert.deepEqual(
  pickContext(q([{text: 'Elle gourmandait sa bonne.', form: 'gourmandait'}]), 0),
  {before: 'Elle ', word: 'gourmandait', after: ' sa bonne.'}));

test('ocorrência isolada, não dentro de outra palavra', () => assert.deepEqual(
  pickContext(q([{text: "alors il vit l'or", form: 'or'}]), 0),
  {before: "alors il vit l'", word: 'or', after: ''}));

test('apóstrofo tipográfico antes da palavra', () => assert.equal(
  pickContext(q([{text: 'L’apothicaire avait emmené Justin.', form: 'apothicaire'}]), 0).before, 'L’'));

test('roda os contextos', () => {
  const c = q([{text: 'un marmot ici', form: 'marmot'}, {text: 'deux marmots là', form: 'marmots'}]);
  assert.deepEqual([0, 1, 2].map(s => pickContext(c, s).word), ['marmot', 'marmots', 'marmot']);
});

test('forma ausente não quebra', () => assert.deepEqual(
  pickContext(q([{text: 'Rien ici.', form: 'calèche'}]), 0), {before: 'Rien ici.', word: '', after: ''}));

test('maiúscula no início da frase', () => assert.equal(
  pickContext(q([{text: 'Calèche et cheval attendaient.', form: 'calèche'}]), 0).word, 'Calèche'));

test('forma com hífen', () => assert.equal(
  pickContext(q([{text: 'Le tour d’une plate-bande, puis rien.', form: 'plate-bande'}]), 0).after, ', puis rien.'));

test('seen inválido cai no primeiro contexto', () => {
  const q = {contexts: [{text: 'Une calèche passe.', form: 'calèche'}, {text: 'La calèche.', form: 'calèche'}]};
  assert.equal(pickContext(q, -1).before, 'Une ');
  assert.equal(pickContext(q, NaN).before, 'Une ');
});

test('tradução de uma opção: acha pelo texto, mesmo com a ordem embaralhada na tela', async () => {
  const {optionPt} = await import('../js/vocab.js');
  const q = {options: ['riva sabbiosa', 'centro storico'], optionsPt: ['beira de areia', 'centro histórico']};
  assert.equal(optionPt(q, 'centro storico'), 'centro histórico');
  assert.equal(optionPt({options: ['a']}, 'a'), '');
});

test('pickContext traz a tradução da frase mostrada', () => {
  const q = {contexts: [{text: 'La gara è domani.', form: 'gara', pt: 'A competição é amanhã.'}, {text: 'Una gara.', form: 'gara', pt: 'Uma competição.'}]};
  assert.equal(pickContext(q, 0).pt, 'A competição é amanhã.');
  assert.equal(pickContext(q, 1).pt, 'Uma competição.');
});
