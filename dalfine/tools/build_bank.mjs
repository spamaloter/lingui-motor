// Junta data/src/*.json em data/questions.json.
// data/src/fr.json (se existir) traz rótulos, instruções e explicações em francês
// que substituem os textos originais; falta de tradução é erro.
// Arquivos com "lang": "fr" já vêm em francês e não passam pelo fr.json.
import {readFileSync, writeFileSync, readdirSync, existsSync} from 'node:fs';

const files = readdirSync('data/src').filter(f => f.endsWith('.json') && f !== 'fr.json').sort();
// data/src/points/*.json: regra (point) de cada questão, para a questão gêmea.
const points = existsSync('data/src/points') ? readdirSync('data/src/points').filter(f => f.endsWith('.json')).sort() : [];
const out = {topics: [], questions: []};
const legacy = new Set();   // questões de arquivos-fonte em português, que dependem do fr.json
for (const f of files) {
  const b = JSON.parse(readFileSync('data/src/' + f, 'utf8'));
  out.topics.push(...(b.topics || []));
  out.questions.push(...(b.questions || []));
  if (b.lang !== 'fr') for (const q of b.questions || []) legacy.add(q.id);
}

if (existsSync('data/src/fr.json')) {
  const fr = JSON.parse(readFileSync('data/src/fr.json', 'utf8'));
  const missing = [];
  for (const t of out.topics) if (!t.fr) fr.topics[t.id] ? (t.label = fr.topics[t.id]) : missing.push('topic ' + t.id);
  for (const q of out.questions.filter(x => legacy.has(x.id))) {
    fr.explanations[q.id] ? (q.explanation = fr.explanations[q.id]) : missing.push('explanation ' + q.id);
    if (q.instruction) fr.instructions[q.id] ? (q.instruction = fr.instructions[q.id]) : missing.push('instruction ' + q.id);
  }
  if (missing.length) { console.log('Sem tradução:\n' + missing.join('\n')); process.exit(1); }
}

const map = {}, labels = {};
for (const f of points) {
  const b = JSON.parse(readFileSync('data/src/points/' + f, 'utf8'));
  for (const [t, ps] of Object.entries(b.topics || {})) for (const [id, label] of Object.entries(ps)) labels[id] = {topic: t, label};
  Object.assign(map, b.map || {});
}
const noPoint = [];
for (const q of out.questions) {
  const pt = map[q.id];
  if (!pt) { if (points.length) noPoint.push(q.id); continue; }
  if (labels[pt]?.topic !== q.topic) { console.log(`Regra ${pt} não é do tema de ${q.id}`); process.exit(1); }
  q.point = pt;
}
if (noPoint.length) console.log(`Sem regra (${noPoint.length}): ${noPoint.slice(0, 10).join(', ')}`);
out.points = labels;
// data/src/fiches/*.json: explicação completa de cada regra («Voir la règle»).
out.fiches = {};
if (existsSync('data/src/fiches')) for (const f of readdirSync('data/src/fiches').filter(x => x.endsWith('.json')).sort())
  Object.assign(out.fiches, JSON.parse(readFileSync('data/src/fiches/' + f, 'utf8')));
// data/src/meta/groups.json: famílias de temas na página inicial; todo tema em exatamente uma.
if (existsSync('data/src/meta/groups.json')) {
  out.groups = JSON.parse(readFileSync('data/src/meta/groups.json', 'utf8'));
  const inGroups = out.groups.flatMap(g => g.topics);
  const ids = out.topics.map(t => t.id);
  const bad = [...ids.filter(id => inGroups.filter(x => x === id).length !== 1), ...inGroups.filter(id => !ids.includes(id))];
  if (bad.length) { console.log('Grupos inconsistentes: ' + [...new Set(bad)].join(', ')); process.exit(1); }
}
const noFiche = Object.keys(labels).filter(id => !out.fiches[id]);
if (Object.keys(out.fiches).length && noFiche.length) console.log(`Regras sem ficha (${noFiche.length}): ${noFiche.slice(0, 10).join(', ')}`);

writeFileSync('data/questions.json', JSON.stringify(out, null, 0).replace(/\},\{"id"/g, '},\n{"id"'));
console.log(`${out.questions.length} questões de ${files.length} arquivos`);
