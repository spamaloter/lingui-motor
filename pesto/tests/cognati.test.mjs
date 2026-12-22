import {test} from 'node:test';
import assert from 'node:assert/strict';
import {similar, transparent, mergeJudged, bandOfRank} from '../tools/vocab_candidatas.mjs';

test('semelhança: cognato transparente alto, palavra sem parente baixo', () => {
  assert.ok(similar('telefono', 'telefone') >= 0.75);
  assert.ok(similar('importante', 'importante') === 1);
  assert.ok(similar('burro', 'manteiga') < 0.4);
  assert.ok(similar('città', 'cidade') < 0.75);
});

test('transparente: qualquer tradução parecida derruba, salvo falso amigo', () => {
  assert.equal(transparent({lemma: 'problema', pt: 'problema', cat: 'senza-parente'}), true);
  assert.equal(transparent({lemma: 'telefono', pt: 'telefone; celular', cat: 'senza-parente'}), true);
  assert.equal(transparent({lemma: 'burro', pt: 'manteiga', cat: 'falso-amico'}), false);
  assert.equal(transparent({lemma: 'squisito', pt: 'delicioso', cat: 'falso-amico'}), false);
  assert.equal(transparent({lemma: 'subito', pt: 'já; imediatamente', cat: 'senza-parente'}), false);
  assert.equal(transparent({lemma: 'qualcosa', pt: 'algo', cat: 'trasparente'}), true);
});

test('juntar julgamentos: mesmo lema em fatias diferentes fica com o menor posto', () => {
  const out = mergeJudged([
    [{lemma: 'andare', rank: 40, cat: 'senza-parente', pt: 'ir'}],
    [{lemma: 'andare', rank: 900, cat: 'senza-parente', pt: 'ir'}, {lemma: 'mica', rank: 700, cat: 'particella', pt: 'nem um pouco'}],
  ]);
  assert.deepEqual(out.map(x => [x.lemma, x.rank]), [['andare', 40], ['mica', 700]]);
});

test('faixa pelo posto na lista de frequência', () => {
  assert.equal(bandOfRank(300), 'base');
  assert.equal(bandOfRank(4000), 'frequente');
  assert.equal(bandOfRank(9000), 'raro');
  assert.equal(bandOfRank(undefined), 'frequente');
});

test('nível pelo posto: A1 até 1000, A2 até 2000, B1 até 4500, B2 até 7000, depois C1', async () => {
  const {levelOfRank} = await import('../tools/vocab_candidatas.mjs');
  assert.deepEqual([1, 1000, 1001, 2000, 2001, 4500, 4501, 7000, 7001, 12000].map(levelOfRank),
    ['A1', 'A1', 'A2', 'A2', 'B1', 'B1', 'B2', 'B2', 'C1', 'C1']);
  assert.equal(levelOfRank(undefined), 'B1');
});

test('exemplo italiano dentro da tradução não conta como parente', () => {
  assert.equal(transparent({lemma: 'via', pt: 'rua; embora (andare via)', cat: 'senza-parente'}), false);
  assert.equal(transparent({lemma: 'solito', pt: 'costumeiro; di solito = geralmente', cat: 'senza-parente'}), false);
  assert.equal(transparent({lemma: 'scorso', pt: 'passado (settimana scorsa)', cat: 'senza-parente'}), false);
  assert.equal(transparent({lemma: 'chiave', pt: 'chave', cat: 'senza-parente'}), true);
});
