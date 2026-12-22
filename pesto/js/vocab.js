// Vocabulário: escolhe a frase do livro e separa a palavra a destacar.

const escapeRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function pickContext(q, seen = 0) {
  const list = q.contexts || [];
  if (!list.length) return {before: '', word: '', after: ''};
  const i = Number.isInteger(seen) && seen >= 0 ? seen % list.length : 0;
  const {text, form, pt} = list[i];
  const tr = pt ? {pt} : {};
  const re = new RegExp(`(^|[^\\p{L}])(${escapeRe(form)})(?![\\p{L}])`, 'iu');
  const m = re.exec(text);
  if (!m) return {before: text, word: '', after: '', ...tr};
  const at = m.index + m[1].length;
  return {before: text.slice(0, at), word: m[2], after: text.slice(at + m[2].length), ...tr};
}

// Ordem embaralhada, mas fixa para cada questão (semente = id).
export function seededShuffle(items, seed) {
  let h = 2166136261;
  for (const ch of String(seed)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const rand = () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// Tradução de uma opção (as traduções seguem a ordem do banco, não a da tela).
export const optionPt = (q, option) => q.optionsPt?.[q.options.indexOf(option)] ?? '';

// Ordem das opções: muda a cada aparição (semente = id + vezes vista), fixa dentro de uma.
export function optionOrder(options, id, seen = 0) {
  return seededShuffle(options, `${id}:${Number.isInteger(seen) ? seen : 0}`);
}
