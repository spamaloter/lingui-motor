// Correção: maiúsculas, espaços e pontuação final não contam. Quem não tem teclado dinamarquês
// pode escrever æ como ae ou ä, ø como oe ou ö, å como aa.
export function normalize(s) {
  return String(s ?? '').normalize('NFC').toLowerCase()
    .replace(/[æä]/g, 'ae').replace(/[øö]/g, 'oe').replace(/å/g, 'aa')
    .replace(/[\u00a0\u202f\s]+/g, ' ').trim().replace(/[.!?…,]+$/, '').trim();
}
const digits = s => String(s ?? '').replace(/[\s.]/g, '');

// «5:39», «05.39», «0539», «5 39» → minutos desde a meia-noite.
export function clock(s) {
  const t = String(s ?? '').trim();
  const m = /^(\d{1,2})\s*[:.,\s]\s*(\d{2})$/.exec(t) ?? /^(\d{1,2})(\d{2})$/.exec(t);
  if (!m || +m[1] > 24 || +m[2] > 59) return null;
  return (+m[1] % 24) * 60 + +m[2];
}

// Ditado: compara palavra por palavra. Maiúsculas e pontuação não contam.
export const words = s => normalize(String(s ?? '').replace(/[.,!?…:;"«»()–-]+/g, ' ')).split(' ').filter(Boolean);
const near = (a, b) => {   // diferença de uma letra
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i);
};
// → [{word, ok, given}] para cada palavra da frase, na maior sequência comum.
export function compare(target, given) {
  const t = String(target).split(/\s+/).map(w => ({word: w, n: words(w).join(' ')})).filter(w => w.n), g = words(given).join(' ').split(' ').filter(Boolean);
  const T = t.flatMap((w, i) => w.n.split(' ').map(n => ({n, i}))), L = Array.from({length: T.length + 1}, () => Array(g.length + 1).fill(0));
  for (let i = T.length - 1; i >= 0; i--) for (let j = g.length - 1; j >= 0; j--) L[i][j] = T[i].n === g[j] ? 1 + L[i + 1][j + 1] : Math.max(L[i + 1][j], L[i][j + 1]);
  const bad = new Set(); let i = 0, j = 0, extra = 0;
  while (i < T.length) {
    if (j < g.length && T[i].n === g[j]) { i++; j++; }
    else if (j < g.length && L[i][j + 1] >= L[i + 1][j]) { j++; extra++; }
    else bad.add(T[i++].i);
  }
  return {parts: t.map((w, k) => ({word: w.word, ok: !bad.has(k)})), extra: extra + g.length - j};
}
export function checkDictation(target, given) {
  const {parts, extra} = compare(target, given), bad = parts.filter(p => !p.ok);
  if (!bad.length && !extra) return {ok: true};
  // Um só erro de uma letra numa palavra comprida é erro de digitação, não de ouvido.
  if (bad.length === 1 && extra === 1) {
    const w = words(bad[0].word).join(' '), all = words(target), odd = words(given).filter(x => !all.includes(x));
    if (w.length >= 5 && odd.length === 1 && near(w, odd[0])) return {ok: true, typo: true};
  }
  return {ok: false};
}

// Ajuda no ditado: mostra as palavrinhas de ligação e deixa uma lacuna para cada uma das outras.
const SMAA = new Set(`og men eller at som der det den de en et i på til af for fra med om ved jeg du han hun vi man mig dig ham hende os jer dem sig min mit din dit sin er var har havde skal vil kan må ikke så nu hvad hvem hvor hvornår hvorfor når hvis da fordi`.split(' '));
export function hint(sentence) {
  const t = String(sentence).split(/\s+/).filter(w => /\p{L}|\d/u.test(w)), bare = w => w.toLowerCase().replace(/[^\p{L}\d]/gu, '');
  if (t.length < 3) return '';
  let shown = t.map((w, i) => i).filter(i => SMAA.has(bare(t[i])));
  if (!shown.length) shown = [0];
  // No máximo três palavras em cinco; saem primeiro as do meio.
  const mid = (t.length - 1) / 2;
  while (shown.length > Math.floor(t.length * .6)) { const out = shown.reduce((a, b) => Math.abs(b - mid) < Math.abs(a - mid) ? b : a); shown = shown.filter(i => i !== out); }
  return t.map((w, i) => shown.includes(i) ? w : w.replace(/[\p{L}\d](?:.*[\p{L}\d])?/u, '____')).join(' ');
}

export const sameSet = (a, b) => a.length === b.length && a.every(x => b.includes(x));

// given: texto; no podcast, a lista de palavras marcadas.
export function check(q, given) {
  if (q.type === 'pod') return {ok: Array.isArray(given) && sameSet(given, q.answers)};
  if (q.type === 'diktat') return checkDictation(q.say, given);
  if (q.type === 'tal') return {ok: digits(given) !== '' && digits(given) === q.answers[0]};
  if (q.type === 'ur') {
    // Quem fala pode dizer a hora em 12 ou 24 horas.
    const g = clock(given), a = clock(q.answers[0]);
    return {ok: g !== null && g % 720 === a % 720};
  }
  const g = normalize(given);
  return {ok: !!g && q.answers.some(a => normalize(a) === g)};
}
