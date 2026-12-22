// Repetição espaçada: errou → amanhã; acertos seguidos espaçam 1, 3, 7, 14 dias.
const INTERVALS = [1, 3, 7, 14];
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

// retry: dias até a questão errada voltar (7 quando uma gêmea da mesma regra volta amanhã).
export function record(prev, ok, today, retry = 1) {
  const p = prev ?? {streak: 0, due: today, seen: 0, right: 0, mastered: false};
  // Acerto antes do vencimento não conta como passo do intervalo.
  if (ok && today < p.due) return {...p, seen: p.seen + 1, right: p.right + 1};
  const streak = ok ? p.streak + 1 : 0;
  const days = ok ? INTERVALS[Math.min(streak, INTERVALS.length) - 1] : retry;
  return {
    streak,
    due: addDays(today, days),
    seen: p.seen + 1,
    right: p.right + (ok ? 1 : 0),
    mastered: streak >= MASTERED_AT,
  };
}

// « Je connais » : a palavra sai do treino por 180 dias, contada como vista, acertada e dominada.
export const KNOWN_DAYS = 180;
export function markKnown(prev, today) {
  const p = prev ?? {seen: 0, right: 0};
  return {streak: 3, due: addDays(today, KNOWN_DAYS), seen: p.seen + 1, right: p.right + 1, mastered: true, known: true};
}

// Gêmea: outra questão da mesma regra, marcada para amanhã; não conta como vista.
export function scheduleTwin(prev, today, from) {
  const p = prev ?? {streak: 0, due: today, seen: 0, right: 0, mastered: false};
  return {...p, due: addDays(today, 1), twinOf: from};
}

// Cultura: descoberta, não repetição — só conta vista e acerto, sem vencimento nem domínio.
export function recordCulture(prev, ok, today) {
  const p = prev ?? {seen: 0, right: 0};
  return {seen: p.seen + 1, right: p.right + (ok ? 1 : 0), last: today, culture: true};
}
