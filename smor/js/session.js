import {addDays, RETRY} from './srs.js';
import {buildText} from './laes.js';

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

export const LEVELS = ['A1', 'A2', 'B1', 'B2'];
export const UNLOCK_AT = 0.7;
// Níveis de onde saem as questões novas: só o escolhido (quem está no A2 não quer «Hvor kommer du fra?»);
// o seguinte abre quando 70% dos liberados já foram vistos. Sem nível escolhido: tudo.
export function allowedLevels(questions, progress, level) {
  const top = LEVELS.indexOf(level);
  if (top < 0) return new Set(questions.map(q => q.level));
  let upto = top;
  while (upto < LEVELS.length - 1) {
    const pool = questions.filter(q => LEVELS.indexOf(q.level) >= top && LEVELS.indexOf(q.level) <= upto);
    const seen = pool.filter(q => progress[q.id]?.seen > 0).length;
    if (pool.length && seen / pool.length < UNLOCK_AT) break;
    upto++;
  }
  return new Set(LEVELS.slice(top, upto + 1));
}

// Parte do treino que a revisão pode ocupar enquanto houver novas. Sem esse limite, quem
// faz 40 palavras num dia só revê essas 40 quando elas vencem, todas juntas.
export const REVIEW = {daily: 1 / 2, more: 1 / 3};

// opts.review = parte de revisão (padrão: REVIEW.more).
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
  const pick = (pool, m) => pickNew(pool, stats, m, rand);
  // Níveis ainda fechados só entram se os liberados não bastarem.
  const open = opts.levels ? unseen.filter(q => opts.levels.has(q.level)) : unseen;
  const fresh = pick(open, k);
  // Se faltar, os níveis fechados mais próximos primeiro.
  if (opts.levels) {
    const at = [...opts.levels].map(l => LEVELS.indexOf(l)), far = l => Math.min(...at.map(i => Math.abs(i - LEVELS.indexOf(l))));
    for (let d = 1; d < LEVELS.length && fresh.length < k; d++) fresh.push(...pick(unseen.filter(q => !opts.levels.has(q.level) && far(q.level) === d), k - fresh.length));
  }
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

// Treino do dia: 8 de escuta (sons, palavras, ditado, números), 4 de gramática e um texto com 3 perguntas.
// Podcast fica à parte: precisa de internet. Vaga que um banco não consegue preencher passa para os outros.
export const MIX = {lyde: 2, ord: 1, saet: 4, tal: 1, gram: 4, laes: 3};
export function buildMix(banks, progress, today, rand = Math.random, opts = {}) {
  const total = Object.values(MIX).reduce((a, b) => a + b, 0);
  const draw = (k, n) => k === 'laes' ? buildText(banks.laes ?? [], progress, today, opts.levels?.laes).slice(0, n)
    : buildDaily(banks[k] ?? [], progress, today, n, rand, {review: REVIEW.daily, levels: opts.levels?.[k]});
  const out = Object.fromEntries(Object.entries(MIX).map(([k, n]) => [k, draw(k, n)]));
  for (const k of ['saet', 'gram', 'ord', 'tal', 'lyde']) {
    const missing = total - Object.values(out).flat().length;
    if (missing > 0) out[k] = draw(k, out[k].length + missing);
  }
  return Object.keys(MIX).flatMap(k => out[k]);
}
