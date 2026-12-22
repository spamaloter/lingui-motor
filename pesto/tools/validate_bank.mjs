// Uso: node tools/validate_bank.mjs data/questions.json
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {LEVELS} from '../js/session.js';

export function validate(bank) {
  const errs = [];
  const topics = new Set((bank.topics || []).map(t => t.id));
  if (!topics.size) errs.push('sem tópicos');
  const seen = new Set();
  const perTopic = {};
  for (const q of bank.questions || []) {
    const at = `[${q.id}]`;
    if (!/^[a-z0-9-]+$/.test(q.id || '')) errs.push(`${at} id inválido`);
    if (seen.has(q.id)) errs.push(`${at} id repetido`);
    seen.add(q.id);
    if (!topics.has(q.topic)) errs.push(`${at} tópico desconhecido: ${q.topic}`);
    if (!LEVELS.includes(q.level)) errs.push(`${at} nível inválido: ${q.level}`);
    if (!['lacuna', 'escolha', 'erro', 'transforma'].includes(q.type)) errs.push(`${at} tipo inválido: ${q.type}`);
    if (!q.prompt) errs.push(`${at} sem prompt`);
    if (!q.explanation) errs.push(`${at} sem explicação`);
    if (!Array.isArray(q.answers) || !q.answers.length || q.answers.some(a => !String(a).trim())) errs.push(`${at} sem resposta`);
    if (q.type === 'lacuna' && !/_{3,}/.test(q.prompt || '')) errs.push(`${at} lacuna sem ___`);
    if (q.type === 'escolha' && !/_{3,}/.test(q.prompt || '')) errs.push(`${at} escolha sem ___`);
    if (q.type === 'escolha' || q.type === 'erro') {
      if (!Array.isArray(q.options) || q.options.length < 2) errs.push(`${at} precisa de opções`);
      else {
        if (new Set(q.options).size !== q.options.length) errs.push(`${at} opções repetidas`);
        for (const a of q.answers || []) if (!q.options.includes(a)) errs.push(`${at} resposta fora das opções: ${a}`);
        if (q.answers?.length !== 1) errs.push(`${at} escolha/erro deve ter uma resposta só`);
      }
      if (q.type === 'erro') for (const o of q.options || []) if (!(q.prompt || '').includes(o)) errs.push(`${at} trecho não está na frase: ${o}`);
    }
    if (q.type === 'transforma' && !q.instruction) errs.push(`${at} transforma sem instrução`);
    perTopic[q.topic] = (perTopic[q.topic] || 0) + 1;
  }
  for (const t of topics) if ((perTopic[t] || 0) < 12) errs.push(`tópico ${t} tem só ${perTopic[t] || 0} questões`);
  return {errs, perTopic, total: seen.size};
}

// Só roda como comando direto, não quando outro script importa validate().
if (process.argv[2] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const bank = JSON.parse(readFileSync(process.argv[2], 'utf8'));
  const {errs, perTopic, total} = validate(bank);
  if (errs.length) { console.log(errs.join('\n')); console.log(`FALHOU: ${errs.length} problemas`); process.exit(1); }
  const lv = {}, ty = {};
  for (const q of bank.questions) { lv[q.level] = (lv[q.level] || 0) + 1; ty[q.type] = (ty[q.type] || 0) + 1; }
  console.log(JSON.stringify({perTopic, lv, ty}));
  console.log(`OK ${total} questões`);
}
