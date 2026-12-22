// Interpretazione: textos com três perguntas. Uma pergunta acertada está encerrada;
// errada, volta em 3 dias junto com o texto. Um texto começado e largado volta antes de um novo.
import {addDays} from './srs.js';
import {LEVELS} from './session.js';

export const RETRY_DAYS = 3;

export function testQuestions(texts) {
  return texts.flatMap(t => t.questions.map(q => ({...q, textId: t.id, level: t.level, track: 'testi', type: 'testo', topic: t.kind})));
}

export function recordTesto(prev, ok, today) {
  const p = prev ?? {seen: 0, right: 0};
  const base = {seen: p.seen + 1, right: p.right + (ok ? 1 : 0), last: today};
  return ok ? {...base, done: true} : {...base, due: addDays(today, RETRY_DAYS)};
}

const pendingOf = (t, progress, today) => t.questions.filter(q => {
  const p = progress[q.id];
  return !p || (!p.done && (p.due ?? today) <= today);
});
const startedAt = (t, progress) => t.questions.map(q => progress[q.id]?.last).filter(Boolean).sort()[0];
export const isStarted = (t, progress) => !!startedAt(t, progress);

// opts.levels: níveis abertos (os fechados só entram quando os abertos acabaram).
export function buildTesto(texts, progress, today, opts = {}) {
  const flat = new Map(testQuestions(texts).map(q => [q.id, q]));
  const take = t => pendingOf(t, progress, today).map(q => flat.get(q.id));
  const started = texts.filter(t => startedAt(t, progress) && pendingOf(t, progress, today).length)
    .sort((a, b) => startedAt(a, progress).localeCompare(startedAt(b, progress)));
  if (started.length) return take(started[0]);
  const fresh = texts.filter(t => !startedAt(t, progress));
  // Do nível aberto mais alto para baixo (quem escolhe B1 começa em B1); na ordem do arquivo dentro do nível.
  const open = opts.levels ? fresh.filter(t => opts.levels.has(t.level)) : fresh;
  const rank = t => LEVELS.indexOf(t.level);
  const t = [...open].sort((a, b) => rank(b) - rank(a))[0] ?? fresh[0];
  return t ? take(t) : [];
}
