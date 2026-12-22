import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseTabelle} from '../tools/tabelle.mjs';
import {tableHtml, ficheHtml} from '../js/fiche.js';

const src = `# commento
## pron | Pronomi
= | diretto | con…
io | mi | me
tu | ti | te
> Una nota.
@ regola-a: pron.c2 -forma
@ regola-b: pron.r1`;

test('lê tabela, nota e ligação com a regra', () => {
  const {tables, points} = parseTabelle(src);
  assert.deepEqual(tables.pron, {title: 'Pronomi', head: ['', 'diretto', 'con…'], rows: [['io', 'mi', 'me'], ['tu', 'ti', 'te']], note: 'Una nota.'});
  assert.deepEqual(points['regola-a'], {tables: [{id: 'pron', col: 2}], noForma: true});
  assert.deepEqual(points['regola-b'], {tables: [{id: 'pron', row: 1}]});
});

test('erros de digitação param o build: linha torta, tabela inexistente, destaque fora', () => {
  assert.throws(() => parseTabelle(src + '\n## x | X\n= | a\nb | c | d'), /x/);
  assert.throws(() => parseTabelle(src + '\n@ r: nada'), /nada/);
  assert.throws(() => parseTabelle(src + '\n@ r: pron.c3'), /pron/);
  assert.throws(() => parseTabelle(src + '\n@ regola-a: pron'), /regola-a/);
});

test('tabela na tela: cabeçalhos, coluna destacada, negrito e texto escapado', () => {
  const h = tableHtml({title: 'T <1>', head: ['', 'a', 'b'], rows: [['io', 'parl*o*', '<x>']]}, {col: 1});
  assert.match(h, /T &lt;1&gt;/);
  assert.match(h, /<th scope="row">io<\/th><td class="hl">parl<b>o<\/b><\/td><td>&lt;x&gt;<\/td>/);
  assert.match(h, /<th scope="col" class="hl">a<\/th>/);
});

test('linha destacada', () => assert.match(tableHtml({title: '', head: ['', 'a'], rows: [['x', '1'], ['y', '2']]}, {row: 2}), /<tr class="hl"><th scope="row">y/));

test('ficha: a tabela vem antes do texto e pode substituir «Come si forma»', () => {
  const f = {quando: 'Q', forma: 'F lunga', esempi: ['e'], trappole: ['t'], tables: [{id: 'pron', col: 1}], noForma: true};
  const h = ficheHtml(f, 'a', {a: {label: 'A'}}, parseTabelle(src).tables);
  assert.ok(h.indexOf('<table') < h.indexOf('Quando si usa'));
  assert.doesNotMatch(h, /F lunga/);
});

test('arquivo real: toda ligação aponta para uma regra que existe; toda tabela é usada', () => {
  const {tables, points} = parseTabelle(readFileSync('data/src/tabelle.txt', 'utf8'));
  const bank = JSON.parse(readFileSync('data/questions.json', 'utf8'));
  assert.deepEqual(Object.keys(points).filter(p => !bank.fiches[p]), []);
  const used = new Set(Object.values(points).flatMap(p => p.tables.map(t => t.id)));
  assert.deepEqual(Object.keys(tables).filter(t => !used.has(t)), []);
  assert.deepEqual(bank.fiches['pronomi-diretti-indiretti-indiretto'].tables, [{id: 'pronomi', col: 2}]);
});

test('tabela com palavras compridas ganha letra menor para caber no celular', () => {
  const t = w => ({title: '', head: ['', 'a', 'b', 'c'], rows: [['loro', w, w, w]]});
  assert.match(tableHtml(t('prenderebbero')), /<div class="tab fitta">/);
  assert.match(tableHtml(t('mi')), /<div class="tab">/);
});
