// Repetição espaçada: errou → 3 dias; acertos seguidos espaçam 7, 14, 30, 60 dias.
// Nada volta de um dia para o outro.
const INTERVALS = [7, 14, 30, 60];
export const RETRY = 3;
const MASTERED_AT = 3;

export function addDays(date, n) {
  const [y, m, d] = date.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return t.toISOString().slice(0, 10);
}

export function todayLocal() {
  const t = new Date();
  const p = x => String(x).padStart(2, '0');
  return `${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())}`;
}

// retry: dias até a questão errada voltar (7 quando uma gêmea da mesma regra volta antes).
// helped: acertou com ajuda. Conta como acerto, mas não avança no intervalo e volta em 3 dias.
export function record(prev, ok, today, retry = RETRY, helped = false) {
  const p = prev ?? {streak: 0, due: today, seen: 0, right: 0, mastered: false};
  // Acerto antes do vencimento não conta como passo do intervalo.
  if (ok && today < p.due) return {...p, seen: p.seen + 1, right: p.right + 1};
  if (ok && helped) return {...p, due: addDays(today, RETRY), seen: p.seen + 1, right: p.right + 1, last: today};
  const streak = ok ? p.streak + 1 : 0;
  const days = ok ? INTERVALS[Math.min(streak, INTERVALS.length) - 1] : retry;
  return {
    streak,
    due: addDays(today, days),
    seen: p.seen + 1,
    right: p.right + (ok ? 1 : 0),
    mastered: streak >= MASTERED_AT,
    last: today,
  };
}

// Respostas gravadas sem « last » são de quando o intervalo era 1, 3, 7, 14 (e 1 para erro):
// acha o dia da resposta e remarca pelo intervalo de hoje. Gramática errada fica como está
// (já voltava em 7 dias, por causa da gêmea).
const OLD_INTERVALS = [1, 3, 7, 14];
export function respace(progress, isVocab) {
  return Object.fromEntries(Object.entries(progress).map(([id, p]) => {
    if (!(p?.seen > 0) || !p.due || p.last || p.known || p.twinOf || p.streak === undefined) return [id, p];
    if (!p.streak && !isVocab(id)) return [id, p];
    const step = (list, wrong) => p.streak ? list[Math.min(p.streak, list.length) - 1] : wrong;
    const last = addDays(p.due, -step(OLD_INTERVALS, 1));
    return [id, {...p, last, due: addDays(last, step(INTERVALS, RETRY))}];
  }));
}

// « Je connais » : a palavra sai do treino por 180 dias, contada como vista, acertada e dominada.
export const KNOWN_DAYS = 180;
export function markKnown(prev, today) {
  const p = prev ?? {seen: 0, right: 0};
  return {streak: 3, due: addDays(today, KNOWN_DAYS), seen: p.seen + 1, right: p.right + 1, mastered: true, known: true};
}

// Gêmea: outra questão da mesma regra, marcada para daqui a 3 dias; não conta como vista.
export function scheduleTwin(prev, today, from) {
  const p = prev ?? {streak: 0, due: today, seen: 0, right: 0, mastered: false};
  return {...p, due: addDays(today, RETRY), twinOf: from};
}

// Cultura: descoberta, não repetição — só conta vista e acerto, sem vencimento nem domínio.
export function recordCulture(prev, ok, today) {
  const p = prev ?? {seen: 0, right: 0};
  return {seen: p.seen + 1, right: p.right + (ok ? 1 : 0), last: today, culture: true};
}
