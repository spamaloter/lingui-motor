import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildDaily, buildTopic, topicStats} from '../js/session.js';

const TOPICS = ['a', 'b', 'c', 'd'];
const bank = Array.from({length: 40}, (_, i) => ({
  id: `q${i}`, topic: TOPICS[i % 4], level: 'B1', type: 'lacuna', prompt: 'x', answers: ['y'], explanation: 'z',
}));
const TODAY = '2026-12-21';

function seeded(seed) {
  return () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
}
const ids = qs => qs.map(q => q.id);
const P = (o = {}) => ({streak: 0, due: TODAY, seen: 1, right: 0, mastered: false, ...o});

test('vencidas entram todas', () => {
  const progress = {q0: P(), q1: P({due: '2026-12-01'}), q2: P(), q3: P(), q4: P()};
  const out = ids(buildDaily(bank, progress, TODAY, 15, seeded(1)));
  for (const id of Object.keys(progress)) assert.ok(out.includes(id), id);
});

test('nunca vistas completam até 15, sem repetir', () => {
  const out = ids(buildDaily(bank, {}, TODAY, 15, seeded(2)));
  assert.equal(out.length, 15);
  assert.equal(new Set(out).size, 15);
});

test('tudo dominado e no futuro ainda dá 15', () => {
  const progress = Object.fromEntries(bank.map(q => [q.id, P({mastered: true, streak: 3, due: '2027-01-30', right: 3, seen: 3})]));
  assert.equal(buildDaily(bank, progress, TODAY, 15, seeded(3)).length, 15);
});

test('ids que sumiram do banco são ignorados', () => {
  const out = ids(buildDaily(bank, {'nao-existe': P()}, TODAY, 15, seeded(4)));
  assert.equal(out.length, 15);
  assert.ok(!out.includes('nao-existe'));
});

test('tópico fraco recebe mais questões novas que o forte', () => {
  // a: 1 vista com 20% (simulado), b: 1 vista com 90%; o resto nunca visto.
  const progress = {
    q0: P({seen: 10, right: 2, due: '2027-06-01'}),
    q1: P({seen: 10, right: 9, due: '2027-06-01'}),
  };
  let a = 0, b = 0;
  for (let s = 1; s <= 200; s++) {
    for (const q of buildDaily(bank, progress, TODAY, 15, seeded(s))) {
      if (q.topic === 'a') a++; if (q.topic === 'b') b++;
    }
  }
  assert.ok(a > b, `a=${a} b=${b}`);
});

test('evita duas do mesmo tópico seguidas quando dá', () => {
  const out = buildDaily(bank, {}, TODAY, 15, seeded(5));
  for (let i = 1; i < out.length; i++) assert.notEqual(out[i].topic, out[i - 1].topic, `posição ${i}`);
});

test('buildTopic só devolve o tópico pedido', () => {
  const out = buildTopic(bank, {}, 'c', TODAY, 15, seeded(6));
  assert.equal(out.length, 10);
  assert.ok(out.every(q => q.topic === 'c'));
});

test('buildTopic põe vencidas primeiro', () => {
  const out = buildTopic(bank, {q2: P()}, 'c', TODAY, 5, seeded(7));
  assert.ok(ids(out).includes('q2'));
});

test('topicStats: pct arredondado e null sem respostas', () => {
  const st = topicStats(bank, {q0: P({seen: 3, right: 2}), q4: P({seen: 3, right: 0, mastered: false}), q8: P({seen: 3, right: 3, mastered: true})});
  assert.deepEqual(st.a, {total: 10, seen: 3, pct: 56, mastered: 1});
  assert.deepEqual(st.b, {total: 10, seen: 0, pct: null, mastered: 0});
});

test('topicStats agrupa por outra chave', () => {
  const qs = [{id: 'a', topic: 't', band: 'rare'}, {id: 'b', topic: 't', band: 'frequent'}];
  const st = topicStats(qs, {a: {seen: 1, right: 1, mastered: true}}, 'band');
  assert.deepEqual(Object.keys(st).sort(), ['frequent', 'rare']);
  assert.equal(st.rare.mastered, 1);
});
test('ordem por frequência: novas mais frequentes primeiro', () => {
  const qs = Array.from({length: 20}, (_, i) => ({id: 'w' + i, topic: 't' + (i % 3), freq: i}));
  const got = buildDaily(qs, {}, '2026-12-21', 5, Math.random, {order: 'freq'}).map(q => q.freq).sort((a, b) => b - a);
  assert.deepEqual(got, [19, 18, 17, 16, 15]);
});
test('buildTopic filtra por outra chave', () => {
  const qs = [{id: 'a', topic: 't', band: 'rare'}, {id: 'b', topic: 't', band: 'frequent'}];
  assert.deepEqual(buildTopic(qs, {}, 'rare', '2026-12-21', 15, Math.random, 'band').map(q => q.id), ['a']);
});

import {pickTwin} from '../js/session.js';

const rb = [
  {id: 'r1', topic: 'a', point: 'a-x'}, {id: 'r2', topic: 'a', point: 'a-x'},
  {id: 'r3', topic: 'a', point: 'a-x'}, {id: 'r4', topic: 'a', point: 'a-y'},
  {id: 'r5', topic: 'b', point: 'b-z'},
];

test('gêmea: mesma regra, nunca vista, antes de tudo', () => {
  const pr = {r1: P(), r2: P({due: '2027-02-01'})};
  assert.equal(pickTwin(rb, pr, rb[0], TODAY, seeded(1)).id, 'r3');
});

test('gêmea: sem inédita na regra, a vista de revisão mais próxima depois de amanhã', () => {
  const pr = {r1: P(), r2: P({due: '2027-02-01'}), r3: P({due: '2027-01-05'})};
  assert.equal(pickTwin(rb, pr, rb[0], TODAY, seeded(1)).id, 'r3');
});

test('gêmea: ignora as que já voltam amanhã', () => {
  const pr = {r1: P(), r2: P({due: '2026-12-22'}), r3: P({due: '2026-12-21'})};
  assert.equal(pickTwin(rb, pr, rb[0], TODAY, seeded(1)).id, 'r4');
});

test('gêmea: regra sem par cai no tema, nunca em outro tema', () => {
  assert.equal(pickTwin(rb, {}, rb[3], TODAY, seeded(1)).topic, 'a');
  assert.equal(pickTwin(rb, {}, rb[4], TODAY, seeded(1)), null);
});

test('gêmea: questão sem regra usa o tema', () => {
  const qs = [{id: 's1', topic: 'a'}, {id: 's2', topic: 'a'}];
  assert.equal(pickTwin(qs, {}, qs[0], TODAY, seeded(1)).id, 's2');
});

import {allowedLevels, mixFor, LEVELS} from '../js/session.js';

const lv = LEVELS.flatMap(l => Array.from({length: 10}, (_, i) => ({id: `${l}-${i}`, topic: 'a', level: l})));
const seenFirst = n => Object.fromEntries(lv.slice(0, n).map(q => [q.id, P()]));

test('cinco níveis, do A1 ao C1', () => assert.deepEqual(LEVELS, ['A1', 'A2', 'B1', 'B2', 'C1']));

test('nível A1: começa só pelo A1', () =>
  assert.deepEqual([...allowedLevels(lv, {}, 'A1')], ['A1']));

test('nível A1: A2 abre com 70% do A1 visto; B1 com 70% de A1+A2', () => {
  assert.deepEqual([...allowedLevels(lv, seenFirst(7), 'A1')], ['A1', 'A2']);
  assert.deepEqual([...allowedLevels(lv, seenFirst(14), 'A1')], ['A1', 'A2', 'B1']);
});

test('nível B2: começa do A1 ao B2', () =>
  assert.deepEqual([...allowedLevels(lv, {}, 'B2')], ['A1', 'A2', 'B1', 'B2']));

test('nível C1: tudo liberado; sem nível: tudo liberado', () => {
  assert.equal(allowedLevels(lv, {}, 'C1').size, 5);
  assert.equal(allowedLevels(lv, {}, undefined).size, 5);
});

test('novas só dos níveis liberados enquanto houver', () => {
  const out = buildDaily(lv, {}, TODAY, 15, seeded(5), {levels: new Set(['A1', 'A2'])});
  assert.ok(out.every(q => q.level === 'A1' || q.level === 'A2'));
  assert.equal(out.length, 15);
});

test('níveis liberados esgotados: completa com os outros', () => {
  const out = buildDaily(lv, {}, TODAY, 15, seeded(6), {levels: new Set(['A1'])});
  assert.equal(out.length, 15);
  assert.equal(out.filter(q => q.level === 'A1').length, 10);
});

const vb = ['base', 'frequente', 'raro'].flatMap((band, k) =>
  Array.from({length: 30}, (_, i) => ({id: `${band}-${i}`, topic: 't' + (i % 3), band, freq: 30 - 10 * k - i / 10})));

test('vocabulário no C1: mistura as três faixas, mais frequentes de cada faixa primeiro', () => {
  const out = buildDaily(vb, {}, TODAY, 15, seeded(7), {order: 'freq', mix: mixFor('C1')});
  const by = b => out.filter(q => q.band === b);
  assert.ok(by('raro').length >= 1 && by('frequente').length >= 2);
  for (const b of ['base', 'frequente', 'raro']) {
    const got = by(b).map(q => q.id).sort((x, y) => +x.split('-')[1] - +y.split('-')[1]);
    assert.deepEqual(got, got.map((_, i) => `${b}-${i}`));
  }
});

test('vocabulário: A1 quase só palavras de base; C1 com mais raras que o B1', () => {
  assert.ok(mixFor('A1').base >= 0.8);
  assert.ok(mixFor('C1').raro > mixFor('B1').raro);
});

// Quem fez 40 palavras ontem tem 40 vencidas hoje: a revisão não pode tomar o treino inteiro.
const many = Array.from({length: 80}, (_, i) => ({id: `w${i}`, topic: TOPICS[i % 4], freq: 80 - i}));
const yesterday = Object.fromEntries(many.slice(0, 40).map((q, i) => [q.id, P({streak: i % 2, right: i % 2})]));
const old = (qs, progress) => qs.filter(q => progress[q.id]?.seen > 0);

test('mais 15: no máximo um terço de revisão enquanto houver novas', () => {
  const out = buildDaily(many, yesterday, TODAY, 15, seeded(1), {order: 'freq'});
  assert.equal(out.length, 15);
  assert.equal(old(out, yesterday).length, 5);
});

test('revisão: vencimento mais antigo primeiro; no mesmo dia, as erradas antes', () => {
  const pr = {...yesterday, w1: P({streak: 1, right: 1, due: '2026-12-10'})};
  const got = old(buildDaily(many, pr, TODAY, 15, seeded(2), {order: 'freq'}), pr);
  assert.ok(got.some(q => q.id === 'w1'));
  assert.ok(got.filter(q => q.id !== 'w1').every(q => pr[q.id].streak === 0));
});

test('sem novas, a revisão ocupa o treino todo', () => {
  const seenOnly = many.slice(0, 40);
  assert.equal(old(buildDaily(seenOnly, yesterday, TODAY, 15, seeded(3)), yesterday).length, 15);
});

test('gêmea marcada para hoje, nunca feita, não gasta vaga de revisão', () => {
  const pr = {...yesterday, w70: P({seen: 0, twinOf: 'w0'})};
  const out = buildDaily(many, pr, TODAY, 15, seeded(4));
  assert.ok(ids(out).includes('w70'));
  assert.equal(old(out, pr).length, 5);
});
