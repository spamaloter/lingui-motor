// Junta data/src/grammatica/*.json em data/questions.json, com as regras (punti),
// as fichas (schede) e as famílias de temas (meta/groups.json).
// Uso: node tools/build_bank.mjs
import {readFileSync, writeFileSync, readdirSync, existsSync} from 'node:fs';
import {parseTabelle} from './tabelle.mjs';

const jsons = dir => existsSync(dir) ? readdirSync(dir).filter(f => f.endsWith('.json')).sort().map(f => [f, JSON.parse(readFileSync(`${dir}/${f}`, 'utf8'))]) : [];
const files = jsons('data/src/grammatica');
const out = {topics: [], questions: []};
for (const [, b] of files) { out.topics.push(...(b.topics || [])); out.questions.push(...(b.questions || [])); }

// data/src/punti/*.json: {topics: {tema: {point: rótulo}}, map: {questão: point}} — a regra de cada questão, para a gêmea.
const map = {}, labels = {};
for (const [, b] of jsons('data/src/punti')) {
  for (const [t, ps] of Object.entries(b.topics || {})) for (const [id, label] of Object.entries(ps)) labels[id] = {topic: t, label};
  Object.assign(map, b.map || {});
}
const fail = msg => { console.log(msg); process.exit(1); };
const noPoint = [];
for (const q of out.questions) {
  const pt = map[q.id];
  if (!pt) { noPoint.push(q.id); continue; }
  if (labels[pt]?.topic !== q.topic) fail(`Regra ${pt} não é do tema de ${q.id}`);
  q.point = pt;
}
if (noPoint.length) console.log(`Sem regra (${noPoint.length}): ${noPoint.slice(0, 10).join(', ')}`);
out.points = labels;
// data/src/schede/*.json: explicação completa de cada regra («Vedi la regola»).
out.fiches = {};
for (const [, b] of jsons('data/src/schede')) Object.assign(out.fiches, b);
// data/src/tabelle.txt: tabelas de conjugação, pronomes etc., mostradas na ficha.
const tab = parseTabelle(readFileSync('data/src/tabelle.txt', 'utf8'));
out.tables = tab.tables;
for (const [id, t] of Object.entries(tab.points)) {
  if (!out.fiches[id]) fail(`tabelle.txt: regra inexistente ${id}`);
  Object.assign(out.fiches[id], t);
}
if (existsSync('data/src/meta/groups.json')) {
  out.groups = JSON.parse(readFileSync('data/src/meta/groups.json', 'utf8'));
  const inGroups = out.groups.flatMap(g => g.topics);
  const ids = out.topics.map(t => t.id);
  const bad = [...ids.filter(id => inGroups.filter(x => x === id).length !== 1), ...inGroups.filter(id => !ids.includes(id))];
  if (bad.length) fail('Grupos inconsistentes: ' + [...new Set(bad)].join(', '));
}
const noFiche = Object.keys(labels).filter(id => !out.fiches[id]);
if (noFiche.length) console.log(`Regras sem ficha (${noFiche.length}): ${noFiche.slice(0, 10).join(', ')}`);

writeFileSync('data/questions.json', JSON.stringify(out).replace(/\},\{"id"/g, '},\n{"id"'));
console.log(`${out.questions.length} questões de ${files.length} arquivos`);
