import {test} from 'node:test';
import assert from 'node:assert/strict';
import {check, clock, hint, normalize, words} from '../js/check.js';
const skriv = a => ({type: 'skriv', answers: [a]});
test('maiúsculas, espaços e ponto final não contam', () => assert.ok(check(skriv('hjælpe'), '  Hjælpe. ').ok));
test('sem teclado dinamarquês: ae/ä, oe/ö, aa', () => {
  for (const g of ['hjaelpe', 'hjälpe']) assert.ok(check(skriv('hjælpe'), g).ok);
  for (const g of ['moebel', 'möbel']) assert.ok(check(skriv('møbel'), g).ok);
  assert.ok(check(skriv('når'), 'naar').ok);
  assert.ok(!check(skriv('når'), 'nar').ok);
});
test('vazio é erro', () => { for (const type of ['skriv', 'tal', 'ur']) assert.ok(!check({type, answers: ['1']}, ' ').ok); });
test('número: ignora espaço e ponto de milhar', () => {
  assert.ok(check({type: 'tal', answers: ['1250']}, '1.250').ok);
  assert.ok(!check({type: 'tal', answers: ['60']}, '30').ok);
});
test('hora: vários jeitos de escrever, 12 ou 24 horas', () => {
  const q = {type: 'ur', answers: ['20:18']};
  for (const g of ['20:18', '20.18', '2018', '8:18', '08 18']) assert.ok(check(q, g).ok, g);
  for (const g of ['20:19', '18:20', '20', '20:75', 'abc']) assert.ok(!check(q, g).ok, g);
  assert.equal(clock('24:00'), 0);
});
test('podcast: todas as certas e nenhuma a mais, em qualquer ordem', () => {
  const q = {type: 'pod', answers: ['a', 'b']};
  assert.ok(check(q, ['b', 'a']).ok);
  for (const g of [['a'], ['a', 'b', 'c'], [], 'a']) assert.ok(!check(q, g).ok);
});
test('å, ø e æ não se confundem entre si', () => assert.equal(new Set(['å', 'ø', 'æ', 'a', 'o'].map(normalize)).size, 5));
test('ajuda no ditado: palavrinhas à vista, lacuna para as outras', async () => {
  assert.equal(hint('Hvad sker der lige for dig?'), 'Hvad ____ ____ ____ for dig?');
  assert.equal(hint('Undgå det, hvis du kan.'), '____ det, ____ du kan.');
  assert.equal(hint('Kør nu!'), '');
  const {questions} = JSON.parse((await import('node:fs')).readFileSync(new URL('../data/bank.json', import.meta.url), 'utf8'));
  for (const q of questions.filter(q => q.type === 'diktat')) {
    const h = hint(q.say); if (!h) continue;
    assert.equal(h.split(' ').length, q.say.split(/\s+/).filter(w => words(w).length).length, h);
    assert.ok(h.includes('____') && /\p{L}/u.test(h), h);
  }
});
