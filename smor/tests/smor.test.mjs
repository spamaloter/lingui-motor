import test from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {check, checkDictation, compare} from '../js/check.js';
import {allowedLevels, buildDaily, buildMix, MIX} from '../js/session.js';
import {buildText, recordText} from '../js/laes.js';
import {sentences} from '../js/tekst.js';
import {playable} from '../js/item.js';
import {createLyd} from '../js/lyd.js';
import {build} from '../tools/build.mjs';

const {bank, errs} = build(join(import.meta.dirname, '..'));
const T = k => bank.questions.filter(q => q.track === k), today = '2026-12-28';

test('ditado: maiúsculas, pontuação e teclado sem æøå não contam', () => {
  assert.equal(checkDictation('Hvor lang tid tager det?', 'hvor lang tid tager det').ok, true);
  assert.equal(checkDictation('Må jeg få en øl?', 'maa jeg faa en oel').ok, true);
  assert.equal(checkDictation('Hans-Kurt giver aldrig op.', 'hans kurt giver aldrig op').ok, true);
});
test('ditado: palavra errada, a mais ou a menos é erro; uma letra numa palavra comprida, não', () => {
  assert.equal(checkDictation('Jeg ved det ikke.', 'jeg var det ikke').ok, false);
  assert.equal(checkDictation('Jeg ved det ikke.', 'jeg ved ikke').ok, false);
  assert.equal(checkDictation('Jeg ved det ikke.', 'jeg ved det nu ikke').ok, false);
  assert.equal(checkDictation('Selvfølgelig har han ret.', 'selvfølglig har han ret').typo, true);
  assert.equal(checkDictation('Hun har en hund.', 'hun har en hun').ok, false);
  assert.equal(checkDictation('Jeg ved det ikke.', '').ok, false);
});
test('ditado: marca só as palavras erradas', () => {
  assert.deepEqual(compare('Kan du sige det igen?', 'kan du sie det igen').parts.filter(p => !p.ok).map(p => p.word), ['sige']);
});
test('toda frase de ditado, copiada, é aceita', () => {
  for (const q of T('saet').filter(q => q.type === 'diktat')) assert.equal(check(q, q.say).ok, true, q.id);
});
test('níveis: quem escolhe A2 não recebe novas do A1, e o B1 abre com 70%', () => {
  const qs = T('saet');
  assert.deepEqual([...allowedLevels(qs, {}, 'A2')], ['A2']);
  const p = Object.fromEntries(qs.filter(q => q.level === 'A2').map(q => [q.id, {seen: 1, right: 1, due: '2027-06-01', streak: 1}]));
  assert.deepEqual([...allowedLevels(qs, p, 'A2')], ['A2', 'B1']);
  for (const q of buildDaily(qs, {}, today, 15, Math.random, {levels: new Set(['A2'])})) assert.equal(q.level, 'A2');
  const poucas = [{id: 'a', topic: 't', level: 'A1'}, {id: 'b', topic: 't', level: 'B1'}, {id: 'c', topic: 't', level: 'B2'}];
  assert.deepEqual(buildDaily(poucas, {}, today, 1, Math.random, {levels: new Set(['B1'])}).map(q => q.id), ['b']);
});
test('frases simples estão no A1', () => {
  for (const s of ['Hvor kommer du fra?', 'God dag, hvordan har du det?', 'Hvordan har du det?']) assert.equal(T('saet').find(q => q.say === s).level, 'A1', s);
});
test('treino do dia: 8 de escuta, 4 de gramática, um texto inteiro, no nível escolhido', () => {
  const banks = Object.fromEntries(Object.keys(MIX).map(k => [k, T(k)]));
  for (const l of ['A1', 'A2', 'B1', 'B2']) {
    const levels = Object.fromEntries(Object.keys(MIX).map(k => [k, allowedLevels(banks[k], {}, l)])), items = buildMix(banks, {}, today, Math.random, {levels});
    const n = f => items.filter(f).length;
    assert.equal(items.length, 15);
    assert.equal(n(q => q.track === 'gram'), 4); assert.equal(n(q => q.track === 'laes'), 3);
    assert.equal(new Set(items.filter(q => q.track === 'laes').map(q => q.text)).size, 1);
    assert.ok(items.every(q => q.level === l), l);
  }
});
test('texto: errada volta em 3 dias, certa encerra', () => {
  const qs = T('laes'), a = buildText(qs, {}, today, new Set(['B1']));
  assert.equal(a.length, 3);
  const p = {[a[0].id]: recordText(null, true, today), [a[1].id]: recordText(null, false, today), [a[2].id]: recordText(null, true, today)};
  assert.notEqual(buildText(qs, p, today, new Set(['B1']))[0].text, a[0].text);
  assert.deepEqual(buildText(qs, p, '2026-12-31', new Set(['B1'])).map(q => q.id), [a[1].id]);
});
test('conteúdo sem erros, toda regra com questão, todo texto de terceiro com fonte e licença', () => {
  assert.deepEqual(errs, []);
  for (const k of Object.keys(bank.rules).filter(k => k.startsWith('g-'))) assert.ok(T('gram').some(q => q.point === k), k);
  for (const [id, t] of Object.entries(bank.texts)) if (t.kilde) for (const f of ['hvem', 'vaerk', 'aar', 'licens', 'url', 'id', 'aendret']) assert.ok(t.kilde[f], id + f);
});
test('frases do texto: nada se perde', () => {
  const letters = s => s.replace(/[^\p{L}\d]/gu, '');
  for (const t of Object.values(bank.texts)) assert.equal(letters(sentences(t.tekst).join('')), letters(t.tekst), t.titel);
});
test('voz do app: usada antes da voz do aparelho, que fica de reserva', () => {
  const said = [], made = [];
  const voce = {available: () => true, stop() {}, speak: (t, o) => { said.push(t); o.onEnd?.(); }};
  const mk = () => { const a = {play: () => Promise.resolve(), pause() {}}; made.push(a); return a; };
  const lyd = createLyd({voce, tale: t => ({hund: 'data/tale/x.m4a'})[t], makeAudio: mk});
  lyd.play({text: 'hund'}); assert.equal(made[0].src, 'data/tale/x.m4a'); assert.deepEqual(said, []);
  made[0].onerror(); assert.deepEqual(said, ['hund']);
  lyd.play({text: 'kat'}); assert.deepEqual(said, ['hund', 'kat']);
  assert.equal(playable({type: 'lyd', sagt: {x: 'a', y: 'b'}}, false, {a: 1}), false);
  assert.equal(playable({type: 'lyd', sagt: {x: 'a', y: 'b'}}, false, {a: 1, b: 1}), true);
});
