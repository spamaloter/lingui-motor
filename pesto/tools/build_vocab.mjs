// Uso: node tools/build_vocab.mjs  → junta data/src/vocab/lote-*.json em data/vocab.json
import {readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync} from 'node:fs';
import {pickContext} from '../js/vocab.js';
import {normalize} from '../js/check.js';

export const TOPICS = [
  {id: 'viaggio', label: 'In viaggio: treni, alberghi, strade'},
  {id: 'tavola', label: 'A tavola e a fare la spesa'},
  {id: 'casa', label: 'Casa e oggetti'},
  {id: 'citta', label: 'Città, negozi e servizi'},
  {id: 'corpo', label: 'Corpo e salute'},
  {id: 'persone', label: 'Famiglia, amici, rapporti'},
  {id: 'animo', label: 'Stati d’animo e carattere'},
  {id: 'lavoro', label: 'Lavoro, scuola e soldi'},
  {id: 'natura', label: 'Natura e tempo atmosferico'},
  {id: 'tempo', label: 'Quando, quanto, come'},
  {id: 'azioni', label: 'Verbi di tutti i giorni'},
  {id: 'parlato', label: 'Parole della conversazione'},
  {id: 'notizie', label: 'Cronaca e notizie'},
];
export const BANDS = [
  {id: 'base', label: 'Parole di base'},
  {id: 'frequente', label: 'Parole frequenti'},
  {id: 'raro', label: 'Parole meno comuni'},
];
// Faixa pelo posto do lema na lista de frequência das legendas (it_50k).
export {bandOfRank as bandOf} from './vocab_candidatas.mjs';
import {bandOfRank, levelOfRank} from './vocab_candidatas.mjs';
import {LEVELS} from '../js/session.js';
const POS = ['s. m.', 's. f.', 's. m. pl.', 's. f. pl.', 'v.', 'v. pron.', 'agg.', 'avv.', 'inter.', 'cong.', 'prep.', 'pron.', 'loc.'];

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
    if (!LEVELS.includes(q.level)) errs.push(`${at} nível`);
    if (q.rank !== undefined && typeof q.rank !== 'number') errs.push(`${at} posto não numérico`);
    if (!POS.includes(q.pos)) errs.push(`${at} classe: ${q.pos}`);
    for (const k of ['word', 'explanation', 'translation']) if (!String(q[k] ?? '').trim()) errs.push(`${at} sem ${k}`);
    if (!Array.isArray(q.contexts) || !q.contexts.length) errs.push(`${at} sem contexto`);
    else q.contexts.forEach((c, i) => {
      // A forma precisa aparecer como palavra inteira, senão o app não consegue destacá-la.
      if (!c.form || !c.text?.includes(c.form) || !pickContext(q, i).word) errs.push(`${at} forma fora do contexto: ${c.form}`);
      if (!String(c.pt ?? '').trim()) errs.push(`${at} frase sem tradução (data/src/vocab/frasi-pt.json)`);
    });
    if (!Array.isArray(q.options) || q.options.length !== 4) errs.push(`${at} precisa de 4 opções`);
    else {
      if (new Set(q.options.map(normalize)).size !== 4) errs.push(`${at} opções repetidas`);
      if (q.optionsPt?.length !== 4 || q.optionsPt.some(t => !String(t ?? '').trim())) errs.push(`${at} opções sem tradução (data/src/vocab/opzioni-pt.json)`);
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

// Traduções das opções: {id: {opção: tradução}}, ligadas pelo texto para acusar opção trocada sem tradução nova.
export const addOptionsPt = (q, table) => ({...q, optionsPt: q.options.map(o => table[q.id]?.[o] ?? '')});

// Traduções das frases: {id: {frase: tradução}}, também ligadas pelo texto.
export const addContextPt = (q, table) => ({...q, contexts: q.contexts.map(c => ({...c, pt: table[q.id]?.[c.text] ?? ''}))});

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
  if (!existsSync(dir)) mkdirSync(dir, {recursive: true});
  const questions = readdirSync(dir).filter(f => /^lote-.*\.json$/.test(f)).sort()
    .flatMap(f => JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')).questions);
  const changes = readdirSync(dir).filter(f => /^revisao-.*\.json$/.test(f)).sort()
    .flatMap(f => JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')).changes);
  const reviewed = applyReview(questions, changes);
  console.log(`revisão: ${changes.filter(c => c.action === 'fix').length} correções, ${changes.filter(c => c.action === 'drop').length} cortes`);
  const pt = JSON.parse(readFileSync(`${dir}/opzioni-pt.json`, 'utf8'));
  const frasi = JSON.parse(readFileSync(`${dir}/frasi-pt.json`, 'utf8'));
  reviewed.splice(0, reviewed.length, ...reviewed.map(styleOptions).map(q => addContextPt(addOptionsPt(q, pt), frasi)));
  for (const q of reviewed) { q.band = bandOfRank(q.rank); q.level ??= levelOfRank(q.rank); }
  reviewed.sort((a, b) => (a.rank ?? 1e9) - (b.rank ?? 1e9));
  const bank = {topics: TOPICS, bands: BANDS, questions: reviewed};
  const {errs, total} = validateVocab(bank);
  if (errs.length) { console.log(errs.join('\n')); console.log(`FALHOU: ${errs.length} problemas`); process.exit(1); }
  writeFileSync('data/vocab.json', JSON.stringify(bank).replace(/\},\{"id"/g, '},\n{"id"'));
  const per = {};
  for (const q of reviewed) per[q.topic] = (per[q.topic] || 0) + 1;
  console.log(JSON.stringify(per));
  console.log(`OK ${total} palavras`);
}
