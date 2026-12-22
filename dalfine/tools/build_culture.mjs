// Monta data/culture.json a partir de data/src/culture/<família>.json e confere o banco.
// O campo `verif` (nota do redator para o revisor) não vai para o app.
import {readFileSync, writeFileSync, existsSync} from 'node:fs';

export const FAMILIES = [
  {id: 'litterature', label: 'Poésie et littérature'},
  {id: 'table', label: 'À table'},
  {id: 'histoire', label: 'Histoire et légendes'},
  {id: 'verlan', label: 'Verlan et argot'},
  {id: 'curiosites', label: 'Curiosités'},
];
const KINDS = new Set(['lire', 'deduire', 'legende']);

export function validateCulture(questions) {
  const errors = [], seen = new Set();
  for (const q of questions) {
    const at = q.id ?? '(sem id)';
    if (!/^c-[a-z]+-[a-z0-9-]+$/.test(q.id ?? '')) errors.push(`${at}: id inválido`);
    if (seen.has(q.id)) errors.push(`${at}: id repetido`);
    seen.add(q.id);
    if (!FAMILIES.some(f => f.id === q.family)) errors.push(`${at}: família ${q.family}`);
    if (!KINDS.has(q.kind)) errors.push(`${at}: kind ${q.kind}`);
    if (!q.prompt?.trim() || !q.explanation?.trim()) errors.push(`${at}: enunciado ou explicação vazios`);
    const o = q.options ?? [];
    if (o.length < 2 || o.length > 4 || new Set(o).size !== o.length) errors.push(`${at}: opções`);
    if (q.answers?.length !== 1 || !o.includes(q.answers[0])) errors.push(`${at}: resposta fora das opções`);
  }
  return errors;
}

if ((process.argv[1] ?? '').endsWith('build_culture.mjs')) {
  const questions = [];
  for (const f of FAMILIES) {
    const p = `data/src/culture/${f.id}.json`;
    if (!existsSync(p)) { console.log(`falta ${p}`); continue; }
    for (const q of JSON.parse(readFileSync(p, 'utf8')).questions) {
      const {verif, ...rest} = q;
      questions.push({...rest, track: 'culture', type: 'culture'});
    }
  }
  const errors = validateCulture(questions);
  if (errors.length) { console.log(errors.join('\n')); process.exit(1); }
  writeFileSync('data/culture.json', JSON.stringify({families: FAMILIES, questions}) + '\n');
  const longest = questions.filter(q => q.answers[0].length === Math.max(...q.options.map(o => o.length))).length;
  console.log(`OK ${questions.length} questões de cultura · certa mais longa em ${Math.round(100 * longest / (questions.length || 1))}%`);
}
