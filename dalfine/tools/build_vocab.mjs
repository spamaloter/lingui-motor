// Uso: node tools/build_vocab.mjs  → junta data/src/vocab/lote-*.json em data/vocab.json
import {readFileSync, writeFileSync, readdirSync} from 'node:fs';
import {pickContext} from '../js/vocab.js';
import {normalize} from '../js/check.js';

export const TOPICS = [
  {id: 'maison', label: 'Maison, objets, table'},
  {id: 'vetements', label: 'Vêtements et parures'},
  {id: 'metiers', label: 'Métiers et outils'},
  {id: 'campagne', label: 'Campagne et nature'},
  {id: 'corps', label: 'Corps et santé'},
  {id: 'sentiments', label: 'Sentiments et états d’âme'},
  {id: 'caractere', label: 'Caractère et conduite'},
  {id: 'societe', label: 'Argent, Église, société'},
  {id: 'actions', label: 'Verbes d’action'},
  {id: 'qualites', label: 'Qualités et manières'},
];
export const BANDS = [
  {id: 'frequent', label: 'Mots fréquents'},
  {id: 'litteraire', label: 'Mots littéraires'},
  {id: 'rare', label: 'Mots rares'},
];
// Frequência do lema no corpus de livros do Lexique (por milhão).
export const bandOf = freq => (freq >= 10 ? 'frequent' : freq >= 3 ? 'litteraire' : 'rare');
const POS = ['n. m.', 'n. f.', 'n. m. pl.', 'n. f. pl.', 'v.', 'v. pron.', 'adj.', 'adv.'];

export function validateVocab(bank) {
  const errs = [];
  const topics = new Set(bank.topics.map(t => t.id));
  const seen = new Set();
  for (const q of bank.questions) {
    const at = `[${q.id}]`;
    if (!/^v-[a-z0-9-]+$/.test(q.id || '')) errs.push(`${at} id inválido`);
    if (seen.has(q.id)) errs.push(`${at} id repetido`);
    seen.add(q.id);
    if (q.track !== 'vocab' || q.type !== 'sens') errs.push(`${at} track/type`);
    if (!topics.has(q.topic)) errs.push(`${at} tema desconhecido: ${q.topic}`);
    if (!['B2', 'C1', 'C2'].includes(q.level)) errs.push(`${at} nível`);
    if (q.freq !== undefined && typeof q.freq !== 'number') errs.push(`${at} freq não numérica`);
    if (!POS.includes(q.pos)) errs.push(`${at} classe: ${q.pos}`);
    for (const k of ['word', 'explanation', 'translation']) if (!String(q[k] ?? '').trim()) errs.push(`${at} sem ${k}`);
    if (!Array.isArray(q.contexts) || !q.contexts.length) errs.push(`${at} sem contexto`);
    else q.contexts.forEach((c, i) => {
      // A forma precisa aparecer como palavra inteira, senão o app não consegue destacá-la.
      if (!c.form || !c.text?.includes(c.form) || !pickContext(q, i).word) errs.push(`${at} forma fora do contexto: ${c.form}`);
    });
    if (!Array.isArray(q.options) || q.options.length !== 4) errs.push(`${at} precisa de 4 opções`);
    else {
      if (new Set(q.options.map(normalize)).size !== 4) errs.push(`${at} opções repetidas`);
      if (q.answers?.length !== 1 || !q.options.includes(q.answers[0])) errs.push(`${at} resposta fora das opções`);
    }
  }
  return {errs, total: seen.size};
}

// Opções em minúscula inicial (siglas, com a 2ª letra maiúscula, ficam como estão).
const lowerFirst = o => (/^\p{Lu}\p{Ll}/u.test(o) ? o[0].toLowerCase() + o.slice(1) : o);
export function styleOptions(q) {
  return {...q, options: q.options.map(lowerFirst), answers: q.answers.map(lowerFirst)};
}

const LOCKED = ['id', 'track', 'type', 'contexts'];

// Aplica as correções da revisão (fix/drop) sem alterar os lotes de origem.
export function applyReview(questions, changes) {
  const byId = new Map(questions.map(q => [q.id, {...q}]));
  for (const c of changes) {
    if (!byId.has(c.id)) throw new Error(`revisão: id inexistente ${c.id}`);
    if (c.action === 'drop') byId.delete(c.id);
    else if (c.action === 'fix') {
      const bad = Object.keys(c.set || {}).filter(k => LOCKED.includes(k));
      if (bad.length) throw new Error(`revisão: ${c.id} tenta mudar ${bad.join(', ')}`);
      Object.assign(byId.get(c.id), c.set);
    } else throw new Error(`revisão: ação desconhecida ${c.action}`);
  }
  return questions.map(q => byId.get(q.id)).filter(Boolean);
}

if (process.argv[1]?.endsWith('build_vocab.mjs')) {
  const dir = 'data/src/vocab';
  const questions = readdirSync(dir).filter(f => /^(lote|band)-.*\.json$/.test(f)).sort()
    .flatMap(f => JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')).questions);
  const changes = readdirSync(dir).filter(f => /^revisao-.*\.json$/.test(f)).sort()
    .flatMap(f => JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')).changes);
  const reviewed = applyReview(questions, changes);
  console.log(`revisão: ${changes.filter(c => c.action === 'fix').length} correções, ${changes.filter(c => c.action === 'drop').length} cortes`);
  reviewed.splice(0, reviewed.length, ...reviewed.map(styleOptions));
  for (const q of reviewed) {
    q.band = bandOf(q.freq);
    // Os lotes «lote-*» (palavras raras) vieram todos de Madame Bovary.
    for (const c of q.contexts) c.book ??= 'Madame Bovary';
  }
  reviewed.sort((a, b) => (b.freq ?? 0) - (a.freq ?? 0));
  const bank = {topics: TOPICS, bands: BANDS, questions: reviewed};
  const {errs, total} = validateVocab(bank);
  if (errs.length) { console.log(errs.join('\n')); console.log(`FALHOU: ${errs.length} problemas`); process.exit(1); }
  writeFileSync('data/vocab.json', JSON.stringify(bank).replace(/\},\{"id"/g, '},\n{"id"'));
  const per = {};
  for (const q of reviewed) per[q.topic] = (per[q.topic] || 0) + 1;
  console.log(JSON.stringify(per));
  console.log(`OK ${total} palavras`);
}
