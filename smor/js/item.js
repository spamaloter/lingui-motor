// O que se ouve e o que é certo em cada questão. Nos sons, a palavra muda a cada aparição, e vem sempre numa frase:
// sozinhas, «hun» e «hund» quase não se distinguem nem para um dinamarquês.
import {seededShuffle} from './vocab.js';

export function resolve(q, seen = 0) {
  if (q.type !== 'lyd') return {...q, src: {audio: q.audio, text: q.say, ...(q.end !== undefined ? {start: q.start, end: q.end} : {})}};
  const order = seededShuffle(q.options, `${q.id}:ordem:${Math.floor(seen / q.options.length)}`);
  const word = order[seen % order.length];
  return {...q, say: q.sagt[word], answers: [word], src: {text: q.sagt[word]}};
}

// Sem voz dinamarquesa no aparelho, só servem as questões com gravação.
// tale: frase → arquivo com a voz do app.
export const playable = (q, hasVoice, tale = {}) => hasVoice || !!q.audio || ['gram', 'laes'].includes(q.track)
  || (q.type === 'lyd' ? Object.values(q.sagt).every(o => tale[o]) : !!tale[q.say]);
