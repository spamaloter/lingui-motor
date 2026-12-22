import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ficheHtml} from '../js/fiche.js';

const f = {quand: 'Récit écrit <passé>', forme: 'parler → il parla', exemples: ['Il entra.', 'Elle sourit.'], pieges: ['Pas à l’oral.'], voir: 'b'};
const labels = {a: {label: 'Passé simple'}, b: {label: 'Imparfait & co'}};

test('ficha mostra rótulo, seções e exemplos, com texto escapado', () => {
  const h = ficheHtml(f, 'a', labels);
  assert.match(h, /Passé simple/);
  assert.match(h, /Récit écrit &lt;passé&gt;/);
  assert.equal((h.match(/<li/g) || []).length, 3);
  assert.match(h, /Imparfait &amp; co/);
});

test('ficha sem forma nem voir omite essas seções', () => {
  const h = ficheHtml({...f, forme: '', voir: undefined}, 'a', labels);
  assert.doesNotMatch(h, /Comment la former/);
  assert.doesNotMatch(h, /confondre/);
});

test('sem ficha: nada', () => assert.equal(ficheHtml(undefined, 'a', labels), ''));
