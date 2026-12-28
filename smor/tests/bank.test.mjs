import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {build} from '../tools/build.mjs';
import {check} from '../js/check.js';
import {resolve} from '../js/item.js';
const root = fileURLToPath(new URL('..', import.meta.url));
const {errs, bank} = build(root);
test('conteúdo sem erros e bank.json em dia', () => {
  assert.deepEqual(errs, []);
  assert.deepEqual(JSON.parse(readFileSync(root + 'data/bank.json', 'utf8')), JSON.parse(JSON.stringify(bank)));
});
test('a resposta certa de cada questão é aceita e as outras opções não', () => {
  for (const raw of bank.questions) for (const seen of [0, 1, 2]) {
    const q = resolve(raw, seen);
    assert.ok(check(q, q.type === 'pod' ? q.answers : q.answers[0]).ok, q.id);
    if (q.type !== 'pod') for (const o of q.options ?? []) if (o !== q.answers[0]) assert.ok(!check(q, o).ok, `${q.id}: ${o}`);
  }
});
test('todo áudio do app tem fonte registrada e é usado', () => {
  const kilder = readFileSync(root + 'data/lyd/KILDER.md', 'utf8'), used = new Set(bank.questions.flatMap(q => [q.audio, q.ordlyd]));
  for (const f of readdirSync(root + 'data/lyd').filter(f => f.endsWith('.m4a'))) {
    assert.ok(used.has('data/lyd/' + f), `sem uso: ${f}`);
    if (f.startsWith('ord-')) assert.ok(kilder.includes(f), f);
  }
});
test('podcast: só endereço, tempos e palavras soltas; servidores liberados na CSP; nada da DR tocado', () => {
  const csp = /media-src ([^;]+)/.exec(readFileSync(root + 'site/_headers', 'utf8'))?.[1] ?? '';
  for (const q of bank.questions.filter(q => q.type === 'pod')) {
    for (const w of q.options) assert.ok(!/\s/.test(w), `${q.id}: ${w}`);
    assert.ok(csp.includes(new URL(q.audio).host), q.audio);
    assert.ok(!/(^|\.)dr\.dk$/.test(new URL(q.audio).host));
    assert.ok(q.page && q.show && q.episode, q.id);
  }
});
