import {addDays, RETRY} from './srs.js';
import {buildTesto} from './testi.js';

// Monta treinos: uma parte de vencidas, depois novas puxando pelos tópicos fracos,
// depois as de revisão mais próxima. Ordem final evita repetir tópico em sequência.

export function topicStats(questions, progress, key = 'topic') {
  const st = {};
  for (const q of questions) {
    const t = st[q[key]] ??= {total: 0, seen: 0, right: 0, answered: 0, mastered: 0};
    t.total++;
    const p = progress[q.id];
    if (p && p.seen > 0) {
      t.seen++;
      t.answered += p.seen;
      t.right += p.right;
      if (p.mastered) t.mastered++;
    }
  }
  const out = {};
  for (const [k, t] of Object.entries(st)) {
    out[k] = {total: t.total, seen: t.seen, pct: t.answered ? Math.round(100 * t.right / t.answered) : null, mastered: t.mastered};
  }
  return out;
}

function pickNew(fresh, stats, k, rand) {
  const pools = {};
  for (const q of fresh) (pools[q.topic] ??= []).push(q);
  const out = [];
  while (out.length < k) {
    const topics = Object.keys(pools).filter(t => pools[t].length);
    if (!topics.length) break;
    const w = topics.map(t => 1 + (1 - (stats[t]?.pct ?? 50) / 100));
    let r = rand() * w.reduce((a, b) => a + b, 0), i = 0;
    while (i < topics.length - 1 && (r -= w[i]) > 0) i++;
    const pool = pools[topics[i]];
    out.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
  }
  return out;
}

function spread(items, rand, key = 'topic') {
  const rest = [...items], out = [];
  while (rest.length) {
    const last = out.at(-1)?.[key];
    const ok = rest.map((q, i) => i).filter(i => rest[i][key] !== last);
    const from = ok.length ? ok : rest.map((q, i) => i);
    out.push(rest.splice(from[Math.floor(rand() * from.length)], 1)[0]);
  }
  return out;
}

// Novas por faixa (band), sorteando a faixa de cada vaga pelo peso da mistura;
// dentro da faixa, a mais frequente primeiro (a lista chega ordenada por freq).
function pickMixed(sorted, mix, k, rand) {
  const pools = {};
  for (const q of sorted) (pools[q.band] ??= []).push(q);
  const out = [];
  while (out.length < k) {
    const bands = Object.keys(pools).filter(b => pools[b].length);
    if (!bands.length) break;
    const w = bands.map(b => mix[b] ?? 0.05);
    let r = rand() * w.reduce((a, b) => a + b, 0), i = 0;
    while (i < bands.length - 1 && (r -= w[i]) > 0) i++;
    out.push(pools[bands[i]].shift());
  }
  return out;
}

export const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1'];
export const UNLOCK_AT = 0.7;
// Níveis de onde saem as questões novas: o escolhido e os de baixo; o seguinte abre
// quando 70% dos liberados já foram vistos. Sem nível escolhido: tudo.
export function allowedLevels(questions, progress, level) {
  const top = LEVELS.indexOf(level);
  if (top < 0) return new Set(questions.map(q => q.level));
  let upto = top;
  while (upto < LEVELS.length - 1) {
    const pool = questions.filter(q => LEVELS.indexOf(q.level) <= upto);
    const seen = pool.filter(q => progress[q.id]?.seen > 0).length;
    if (!pool.length || seen / pool.length < UNLOCK_AT) break;
    upto++;
  }
  return new Set(LEVELS.slice(0, upto + 1));
}

// Mistura de faixas do vocabulário por nível da pessoa.
export function mixFor(level) {
  if (level === 'B1') return {base: 0.3, frequente: 0.6, raro: 0.1};
  if (level === 'B2' || level === 'C1') return {base: 0.1, frequente: 0.6, raro: 0.3};
  return {base: 0.8, frequente: 0.2, raro: 0};
}

// Parte do treino que a revisão pode ocupar enquanto houver novas. Sem esse limite, quem
// faz 40 palavras num dia só revê essas 40 quando elas vencem, todas juntas.
export const REVIEW = {daily: 1 / 2, more: 1 / 3};

// opts.review = parte de revisão (padrão: REVIEW.more).
// opts.order = 'freq': as novas entram da mais frequente para a menos frequente (vocabulário).
export function buildDaily(questions, progress, today, n = 15, rand = Math.random, opts = {}) {
  const stats = topicStats(questions, progress);
  const seen = questions.filter(q => progress[q.id]);
  const byDue = (a, b) => progress[a.id].due.localeCompare(progress[b.id].due);
  // Vencimento mais antigo primeiro; no mesmo dia, as erradas antes das acertadas.
  const byNeed = (a, b) => byDue(a, b) || (progress[a.id].streak ?? 0) - (progress[b.id].streak ?? 0);
  let room = Math.ceil(n * (opts.review ?? REVIEW.more));
  // Gêmea agendada e nunca feita é novidade para a pessoa: não gasta vaga de revisão.
  const due = seen.filter(q => progress[q.id].due <= today).sort(byNeed)
    .filter(q => !(progress[q.id].seen > 0) || room-- > 0).slice(0, n);
  const k = n - due.length;
  const unseen = questions.filter(q => !progress[q.id]);
  const byFreq = (a, b) => (b.freq ?? 0) - (a.freq ?? 0);
  const pick = (pool, m) => opts.order === 'freq'
    ? (opts.mix ? pickMixed(pool.sort(byFreq), opts.mix, m, rand) : pool.sort(byFreq).slice(0, m))
    : pickNew(pool, stats, m, rand);
  // Níveis ainda fechados só entram se os liberados não bastarem.
  const open = opts.levels ? unseen.filter(q => opts.levels.has(q.level)) : unseen;
  const first = pick(open, k);
  const fresh = first.length < k && opts.levels
    ? [...first, ...pick(unseen.filter(q => !opts.levels.has(q.level)), k - first.length)]
    : first;
  const taken = new Set([...due, ...fresh].map(q => q.id));
  const fill = seen.filter(q => !taken.has(q.id)).sort(byNeed).slice(0, n - due.length - fresh.length);
  return spread([...due, ...fresh, ...fill], rand);
}

export function buildTopic(questions, progress, topic, today, n = 15, rand = Math.random, key = 'topic', opts = {}) {
  return buildDaily(questions.filter(q => q[key] === topic), progress, today, n, rand, opts);
}

// Gêmea de uma questão errada: mesma regra (point), senão mesmo tema.
// Prefere nunca vista; senão a vista cuja revisão vem primeiro depois do prazo da gêmea.
export function pickTwin(questions, progress, q, today, rand = Math.random) {
  const soon = addDays(today, RETRY);
  const choose = pool => {
    const unseen = pool.filter(x => !progress[x.id]);
    if (unseen.length) return unseen[Math.floor(rand() * unseen.length)];
    const later = pool.filter(x => progress[x.id].due > soon)
      .sort((a, b) => progress[a.id].due.localeCompare(progress[b.id].due));
    return later[0] ?? null;
  };
  const others = questions.filter(x => x.id !== q.id && x.topic === q.topic);
  return (q.point && choose(others.filter(x => x.point === q.point))) || choose(others) || null;
}

// Cultura: nunca vistas primeiro (sorteadas, famílias alternadas); quando acabam,
// voltam as vistas há mais tempo.
export function buildCulture(questions, progress, n = 15, rand = Math.random) {
  const unseen = spread(questions.filter(q => !(progress[q.id]?.seen > 0)), rand, 'family').slice(0, n);
  const old = questions.filter(q => progress[q.id]?.seen > 0)
    .sort((a, b) => progress[a.id].last.localeCompare(progress[b.id].last))
    .slice(0, n - unseen.length);
  return [...unseen, ...spread(old, rand, 'family')];
}

// Treino do dia: um texto (3 perguntas), depois gramática, vocabulário e cultura, nessa ordem.
// Vaga que um banco não consegue preencher passa para a gramática (ou, se ela faltar, ao vocabulário).
export const MIX = {testi: 3, grammatica: 5, vocab: 5, cultura: 2};
// Linha da home: o que o treino de hoje traz de fato (o texto conta uma vez) e quantas já vistas voltam.
export function mixSummary(items, progress) {
  const by = t => items.filter(q => (q.track ?? 'grammatica') === t);
  const texts = new Set(by('testi').map(q => q.textId)).size;
  const parts = [
    texts && `${texts} ${texts === 1 ? 'testo' : 'testi'}`,
    by('grammatica').length && `${by('grammatica').length} grammatica`,
    by('vocab').length && `${by('vocab').length} ${by('vocab').length === 1 ? 'parola' : 'parole'}`,
    by('cultura').length && `${by('cultura').length} cultura`,
  ].filter(Boolean);
  return {text: parts.join(' · '), review: items.filter(q => progress[q.id]?.seen > 0).length};
}

export function buildMix(banks, progress, today, rand = Math.random, opts = {}) {
  const vOpts = {review: REVIEW.daily, ...opts.vocab}, gOpts = {review: REVIEW.daily, ...opts.grammatica};
  const t = buildTesto(banks.testi ?? [], progress, today, opts.testi).slice(0, MIX.testi);
  const c = buildCulture(banks.cultura ?? [], progress, MIX.cultura, rand);
  let v = buildDaily(banks.vocab ?? [], progress, today, MIX.vocab, rand, vOpts);
  const gWant = MIX.grammatica + (MIX.testi - t.length) + (MIX.cultura - c.length) + (MIX.vocab - v.length);
  const g = buildDaily(banks.grammatica ?? [], progress, today, gWant, rand, gOpts);
  if (g.length < gWant) v = buildDaily(banks.vocab ?? [], progress, today, MIX.vocab + gWant - g.length, rand, vOpts);
  return [...t, ...g, ...v, ...c];
}
