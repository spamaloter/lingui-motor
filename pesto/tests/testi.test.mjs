import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateTesti} from '../tools/build_testi.mjs';
import {testQuestions, buildTesto, recordTesto} from '../js/testi.js';
import {buildMix, MIX} from '../js/session.js';

const TODAY = '2026-12-22';
const words = n => Array.from({length: n}, (_, i) => `parola${i}`).join(' ');
const Q = (id, k) => ({id: `${id}-${k}`, prompt: 'Perché?', options: ['a', 'b', 'c'], answers: ['a'], explanation: 'Nel testo: «…».'});
const T = (id, level, extra = {}) => ({id, level, kind: 'dialogo', title: 'Al bar', body: words(150), own: true,
  questions: [1, 2, 3].map(k => Q(id, k)), ...extra});

test('validação: texto certo passa', () => assert.deepEqual(validateTesti({texts: [T('t-bar', 'A1')]}), []));

test('validação: exige 3 perguntas', () => {
  const t = T('t-x', 'B1');
  t.questions.pop();
  assert.ok(validateTesti({texts: [t]}).some(e => /3 perguntas/.test(e)));
});

test('validação: A1–A2 só com texto escrito para o app', () =>
  assert.ok(validateTesti({texts: [T('t-y', 'A2', {own: false, source: {author: 'X', work: 'Y', year: 1920, license: 'Pubblico dominio', url: 'https://it.wikisource.org/'}})]})
    .some(e => /A1–A2/.test(e))));

test('validação: texto de terceiro sem fonte completa é erro', () =>
  assert.ok(validateTesti({texts: [T('t-z', 'B2', {own: false, kind: 'letteratura', source: {author: 'Pirandello'}})]})
    .some(e => /fonte/.test(e))));

test('validação: tamanho entre 60 e 320 palavras; resposta entre as opções', () => {
  const t = T('t-w', 'B1', {body: words(10)});
  t.questions[0].answers = ['z'];
  const errs = validateTesti({texts: [t]});
  assert.ok(errs.some(e => /palavras/.test(e)) && errs.some(e => /fora das opções/.test(e)));
});

test('perguntas achatadas carregam o texto, o nível e a seção', () => {
  const qs = testQuestions([T('t-bar', 'A1')]);
  assert.equal(qs.length, 3);
  assert.deepEqual([qs[0].textId, qs[0].level, qs[0].track, qs[0].type], ['t-bar', 'A1', 'testi', 'testo']);
});

const texts = [T('t1', 'A1'), T('t2', 'A1'), T('t3', 'B1')];

test('sem progresso: o primeiro texto ainda não lido dos níveis abertos, inteiro', () => {
  const out = buildTesto(texts, {}, TODAY, {levels: new Set(['A1'])});
  assert.deepEqual(out.map(q => q.id), ['t1-1', 't1-2', 't1-3']);
});

test('nível escolhido alto: o primeiro texto é do nível mais alto aberto, não do A1', () => {
  const ts = [T('a', 'A1'), T('b', 'A2'), T('c', 'B1'), T('d', 'B1'), T('e', 'B2')];
  const out = buildTesto(ts, {}, TODAY, {levels: new Set(['A1', 'A2', 'B1'])});
  assert.deepEqual(out.map(q => q.textId), ['c', 'c', 'c']);
});

test('texto começado e largado no meio volta só com as perguntas que faltam', () => {
  const progress = {'t2-1': recordTesto(undefined, true, '2026-12-20')};
  const out = buildTesto(texts, progress, TODAY, {levels: new Set(['A1'])});
  assert.deepEqual(out.map(q => q.id), ['t2-2', 't2-3']);
});

test('pergunta errada vencida faz o texto voltar com ela', () => {
  const progress = Object.fromEntries(['t1-1', 't1-2', 't1-3'].map(id => [id, recordTesto(undefined, true, '2026-12-01')]));
  progress['t1-2'] = recordTesto(undefined, false, '2026-12-19');
  const out = buildTesto(texts, progress, TODAY, {levels: new Set(['A1'])});
  assert.deepEqual(out.map(q => q.id), ['t1-2']);
});

test('registro: acerto encerra a pergunta; erro a traz de volta em 3 dias', () => {
  const bad = recordTesto(undefined, false, TODAY);
  assert.deepEqual(bad, {seen: 1, right: 0, last: TODAY, due: '2026-12-25'});
  assert.deepEqual(recordTesto(bad, true, '2026-12-25'), {seen: 2, right: 1, last: '2026-12-25', done: true});
});

test('erro ainda não vencido: o texto espera e entra o próximo', () => {
  const progress = Object.fromEntries(['t1-1', 't1-3'].map(id => [id, recordTesto(undefined, true, '2026-12-21')]));
  progress['t1-2'] = recordTesto(undefined, false, '2026-12-21');
  assert.deepEqual(buildTesto(texts, progress, TODAY, {levels: new Set(['A1'])}).map(q => q.id), ['t2-1', 't2-2', 't2-3']);
});

test('nível fechado só entra quando os abertos acabaram; sem textos, nada', () => {
  const progress = Object.fromEntries(['t1', 't2'].flatMap(t => [1, 2, 3].map(k => [`${t}-${k}`, recordTesto(undefined, true, TODAY)])));
  assert.deepEqual(buildTesto(texts, progress, TODAY, {levels: new Set(['A1'])}).map(q => q.textId), ['t3', 't3', 't3']);
  assert.deepEqual(buildTesto([], {}, TODAY, {}), []);
});

function seeded(seed) {
  return () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
}
const gram = Array.from({length: 40}, (_, i) => ({id: `g${i}`, topic: ['a', 'b'][i % 2], level: 'A1', type: 'lacuna'}));
const voc = Array.from({length: 40}, (_, i) => ({id: `v${i}`, topic: 't', track: 'vocab', type: 'sens', band: 'base', freq: 40 - i}));
const cult = Array.from({length: 10}, (_, i) => ({id: `c${i}`, family: ['x', 'y'][i % 2], track: 'cultura', type: 'culture'}));

test('treino do dia: texto primeiro (3), depois 5 + 5 + 2', () => {
  assert.deepEqual(MIX, {testi: 3, grammatica: 5, vocab: 5, cultura: 2});
  const out = buildMix({testi: texts, grammatica: gram, vocab: voc, cultura: cult}, {}, TODAY, seeded(1), {testi: {levels: new Set(['A1'])}});
  assert.equal(out.length, 15);
  assert.deepEqual(out.slice(0, 3).map(q => q.textId), ['t1', 't1', 't1']);
  assert.equal(out.slice(3).map(q => q.id[0]).join(''), 'ggggg' + 'vvvvv' + 'cc');
});

test('treino do dia: sem textos, as vagas vão para a gramática', () => {
  const out = buildMix({testi: [], grammatica: gram, vocab: voc, cultura: cult}, {}, TODAY, seeded(2));
  assert.equal(out.length, 15);
  assert.equal(out.filter(q => q.id[0] === 'g').length, 8);
});

test('treino do dia: texto com só 2 perguntas faltando passa 1 vaga para a gramática', () => {
  const progress = {'t1-1': recordTesto(undefined, true, '2026-12-20')};
  const out = buildMix({testi: texts, grammatica: gram, vocab: voc, cultura: cult}, progress, TODAY, seeded(3), {testi: {levels: new Set(['A1'])}});
  assert.equal(out.length, 15);
  assert.equal(out.filter(q => q.textId).length, 2);
  assert.equal(out.filter(q => q.id[0] === 'g').length, 6);
});

import {isStarted} from '../js/testi.js';

test('texto começado: isStarted distingue «Riprendi» de texto novo', () => {
  const t = T('tx', 'A1');
  assert.equal(isStarted(t, {}), false);
  assert.equal(isStarted(t, {'tx-2': recordTesto(undefined, true, TODAY)}), true);
});
