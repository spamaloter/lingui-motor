// Uso: node tools/check_part.mjs data/src/g-N.json
// Valida um arquivo novo de gramática sozinho, contra os temas do banco atual, e acusa frases repetidas.
import {readFileSync} from 'node:fs';
import {validate} from './validate_bank.mjs';

const part = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const base = JSON.parse(readFileSync('data/questions.json', 'utf8'));
const errs = [];
if (part.lang !== 'fr') errs.push('falta "lang": "fr" no arquivo');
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
for (const t of part.topics || []) if (!t.fr) errs.push(`tema ${t.id} sem "fr": true`);
const per = {};
for (const q of part.questions || []) per[q.topic] = (per[q.topic] || 0) + 1;
console.log(JSON.stringify(per));
console.log(errs.length ? errs.join('\n') + `\nFALHOU: ${errs.length}` : `OK ${(part.questions || []).length} questões`);
