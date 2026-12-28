// Placar da home e do fim da lição: mostra o caminho até «imparata», não só a chegada.
// Imparata = três acertos seguidos em dias diferentes (srs.js) ou «La conosco già».

// study: gramática e vocabulário (repetição espaçada); other: textos e cultura (só contam respostas).
export function tally(study, other, progress) {
  const t = {answers: 0, right: 0, learned: 0, moving: 0, again: 0};
  const add = q => {
    const p = progress[q.id];
    if (!(p?.seen > 0)) return null;
    t.answers += p.seen;
    t.right += p.right;
    return p;
  };
  for (const q of study) {
    const p = add(q);
    if (p) t[p.mastered ? 'learned' : p.streak > 0 ? 'moving' : 'again']++;
  }
  other.forEach(add);
  return t;
}

export function lessonSteps(results, progress) {
  const out = {steps: 0, learned: 0};
  for (const r of results.filter(Boolean)) {
    const p = progress[r.id];
    if (!p || p.streak === undefined) continue;
    if (p.mastered && !r.before?.mastered) out.learned++;
    else if (p.streak > (r.before?.streak ?? 0)) out.steps++;
  }
  return out;
}
