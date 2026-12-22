// Uso: node tools/check_part.mjs data/src/g-N.json
// Valida um arquivo novo de gramática sozinho, contra os temas do banco atual, e acusa frases repetidas.
import {readFileSync} from 'node:fs';
import {validate} from './validate_bank.mjs';

const part = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const bank = JSON.parse(readFileSync('data/questions.json', 'utf8'));
// Se a família já foi compilada no banco, compara só com as outras (senão tudo vira "repetido").
const own = new Set((part.topics || []).map(t => t.id));
const base = {...bank, questions: bank.questions.filter(q => !own.has(q.topic))};
const errs = [];
if (part.lang !== 'it') errs.push('falta "lang": "it" no arquivo');
const {errs: e} = validate({topics: [...base.topics, ...(part.topics || [])], questions: part.questions || []});
errs.push(...e.filter(x => !/^tópico .* tem só/.test(x)));
const norm = s => s.toLowerCase().replace(/[^\p{L}]+/gu, ' ').trim();
const old = new Map(base.questions.map(q => [norm(q.prompt), q.id]));
const ids = new Set(base.questions.map(q => q.id));
const mine = new Set();
for (const q of part.questions || []) {
  if (ids.has(q.id)) errs.push(`[${q.id}] id já existe no banco`);
  const k = norm(q.prompt);
  if (old.has(k)) errs.push(`[${q.id}] frase igual a ${old.get(k)}`);
  if (mine.has(k)) errs.push(`[${q.id}] frase repetida no arquivo`);
  mine.add(k);
}

const per = {};
for (const q of part.questions || []) per[q.topic] = (per[q.topic] || 0) + 1;
console.log(JSON.stringify(per));
console.log(errs.length ? errs.join('\n') + `\nFALHOU: ${errs.length}` : `OK ${(part.questions || []).length} questões`);
