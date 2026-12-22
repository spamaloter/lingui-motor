import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ficheHtml} from '../js/fiche.js';

const f = {quando: 'Racconto scritto <passato>', forma: 'parlare → parlò', esempi: ['Entrò.', 'Sorrise.'], trappole: ['Poco usato nel parlato del Nord.'], vedi: 'b'};
const labels = {a: {label: 'Passato remoto'}, b: {label: 'Imperfetto & co'}};

test('ficha mostra rótulo, seções e exemplos, com texto escapado', () => {
  const h = ficheHtml(f, 'a', labels);
  assert.match(h, /Passato remoto/);
  assert.match(h, /Racconto scritto &lt;passato&gt;/);
  assert.equal((h.match(/<li/g) || []).length, 3);
  assert.match(h, /Imperfetto &amp; co/);
});

test('ficha sem forma nem voir omite essas seções', () => {
  const h = ficheHtml({...f, forma: '', vedi: undefined}, 'a', labels);
  assert.doesNotMatch(h, /Come si forma/);
  assert.doesNotMatch(h, /confondere/);
});

test('sem ficha: nada', () => assert.equal(ficheHtml(undefined, 'a', labels), ''));
