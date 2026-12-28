// Læsning: um texto com três perguntas. Pergunta acertada está encerrada; errada, volta em 3 dias com o texto.
// Um texto começado e largado volta antes de um novo.
import {addDays} from './srs.js';

export const RETRY_DAYS = 3;
export function recordText(prev, ok, today) {
  const p = prev ?? {seen: 0, right: 0};
  const base = {seen: p.seen + 1, right: p.right + (ok ? 1 : 0), last: today};
  return ok ? {...base, done: true} : {...base, due: addDays(today, RETRY_DAYS)};
}
export function byText(questions) {
  const m = new Map();
  for (const q of questions) m.set(q.text, [...(m.get(q.text) ?? []), q]);
  return [...m.values()];
}
export const isRead = (qs, progress) => qs.every(q => progress[q.id]?.done);
export function buildText(questions, progress, today, levels) {
  const open = qs => qs.filter(q => { const p = progress[q.id]; return !p || (!p.done && (p.due ?? today) <= today); });
  const texts = byText(questions), begun = qs => qs.some(q => progress[q.id]);
  const back = texts.filter(qs => begun(qs) && open(qs).length);
  if (back.length) return open(back[0]);
  const fresh = texts.filter(qs => !begun(qs));
  return (levels && fresh.find(qs => levels.has(qs[0].level))) || (levels ? [] : fresh[0]) || [];
}
