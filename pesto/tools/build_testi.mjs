// Junta data/src/testi/*.json em data/testi.json e confere cada texto.
// Uso: node tools/build_testi.mjs
import {readFileSync, writeFileSync, readdirSync, existsSync} from 'node:fs';
import {LEVELS} from '../js/session.js';

export const KINDS = ['dialogo', 'messaggio', 'notizia', 'intervista', 'avviso', 'racconto', 'letteratura'];
const SOURCE = ['author', 'work', 'year', 'license', 'url'];
const countWords = s => (String(s).match(/[\p{L}\p{N}’']+/gu) || []).length;

export function validateTesti(bank) {
  const errs = [];
  const ids = new Set();
  const uniq = (id, at) => { if (ids.has(id)) errs.push(`${at} id repetido: ${id}`); ids.add(id); };
  for (const t of bank.texts || []) {
    const at = `[${t.id}]`;
    if (!/^t-[a-z0-9-]+$/.test(t.id || '')) errs.push(`${at} id inválido (t-...)`);
    uniq(t.id, at);
    if (!LEVELS.includes(t.level)) errs.push(`${at} nível inválido: ${t.level}`);
    if (!KINDS.includes(t.kind)) errs.push(`${at} tipo inválido: ${t.kind}`);
    if (!t.title) errs.push(`${at} sem título`);
    const n = countWords(t.body);
    if (n < 60 || n > 320) errs.push(`${at} ${n} palavras (de 60 a 320)`);
    if (!t.own) {
      if (SOURCE.some(k => !t.source?.[k])) errs.push(`${at} texto de terceiro sem fonte completa (${SOURCE.join(', ')})`);
      if (['A1', 'A2'].includes(t.level)) errs.push(`${at} A1–A2 só com texto escrito para o app (own: true)`);
    }
    if (!Array.isArray(t.questions) || t.questions.length !== 3) errs.push(`${at} precisa de 3 perguntas`);
    for (const q of t.questions || []) {
      const qa = `${at}[${q.id}]`;
      uniq(q.id, qa);
      if (!String(q.id).startsWith(t.id + '-')) errs.push(`${qa} id deve começar com ${t.id}-`);
      if (!q.prompt || !q.explanation) errs.push(`${qa} sem enunciado ou explicação`);
      if (!Array.isArray(q.options) || q.options.length < 3 || q.options.length > 4 || new Set(q.options).size !== q.options.length) errs.push(`${qa} precisa de 3 ou 4 opções diferentes`);
      if (q.answers?.length !== 1) errs.push(`${qa} deve ter uma resposta só`);
      else if (!q.options?.includes(q.answers[0])) errs.push(`${qa} resposta fora das opções`);
    }
  }
  return errs;
}

if ((process.argv[1] ?? '').endsWith('build_testi.mjs')) {
  const dir = 'data/src/testi';
  const texts = existsSync(dir) ? readdirSync(dir).filter(f => f.endsWith('.json')).sort()
    .flatMap(f => JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')).texts || []) : [];
  const order = t => LEVELS.indexOf(t.level);
  texts.sort((a, b) => order(a) - order(b));
  const errs = validateTesti({texts});
  if (errs.length) { console.log(errs.join('\n')); console.log(`FALHOU: ${errs.length} problemas`); process.exit(1); }
  writeFileSync('data/testi.json', JSON.stringify({kinds: KINDS, texts}));
  const per = {};
  for (const t of texts) per[t.level] = (per[t.level] || 0) + 1;
  console.log(JSON.stringify(per));
  console.log(`OK ${texts.length} textos`);
}
