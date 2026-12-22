// Vocabulário: fatias da lista de frequência para o julgamento em lote, filtro de cognatos e junção.
// Uso: node tools/vocab_candidatas.mjs fatias   → data/vocab_lotes/fatia-N.txt (posto<TAB>forma)
//      node tools/vocab_candidatas.mjs juntar   → data/vocab_candidatas.tsv a partir de data/vocab_lotes/julgado-*.tsv
import {readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync} from 'node:fs';

const bare = s => String(s).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z]/g, '');
function lev(a, b) {
  const d = Array.from({length: b.length + 1}, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = d[0];
    d[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const t = d[j];
      d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = t;
    }
  }
  return d[b.length];
}
// 1 = iguais (sem acento); 0 = nada em comum.
export function similar(a, b) {
  const x = bare(a), y = bare(b);
  if (!x || !y) return 0;
  return 1 - lev(x, y) / Math.max(x.length, y.length);
}
export const CUT = 0.75;
// Transparente: o juiz disse, ou alguma tradução é quase a mesma palavra (exceto falso amigo).
export function transparent({lemma, pt, cat}) {
  if (cat === 'trasparente') return true;
  if (cat === 'falso-amico') return false;
  // Só as traduções: tira parênteses e trechos com «=», onde o juiz às vezes põe o exemplo italiano.
  const terms = String(pt).replace(/\([^)]*\)/g, ' ').split(/[;,/]/).filter(t => !t.includes('=')).map(t => t.trim()).filter(Boolean);
  return terms.some(t => similar(lemma, t) >= CUT || t.split(/\s+/).some(w => similar(lemma, w) >= CUT));
}
export function mergeJudged(lists) {
  const by = new Map();
  for (const x of lists.flat()) {
    const k = x.lemma.trim().toLowerCase();
    const old = by.get(k);
    if (!old || (x.rank ?? Infinity) < (old.rank ?? Infinity)) by.set(k, {...x, lemma: k});
  }
  return [...by.values()].sort((a, b) => (a.rank ?? 1e9) - (b.rank ?? 1e9));
}
export const bandOfRank = r => (r === undefined || r === null || Number.isNaN(r) ? 'frequente' : r <= 2000 ? 'base' : r <= 7000 ? 'frequente' : 'raro');

export const levelOfRank = r => (!Number.isFinite(r) ? 'B1' : r <= 1000 ? 'A1' : r <= 2000 ? 'A2' : r <= 4500 ? 'B1' : r <= 7000 ? 'B2' : 'C1');

const cmd = (process.argv[1] ?? '').endsWith('vocab_candidatas.mjs') ? process.argv[2] : null;
if (cmd === 'fatias') {
  const rows = readFileSync('fontes_brutas/vocab/it_50k.txt', 'utf8').trim().split('\n').map(l => l.trim().split(' ')[0]);
  const cuts = [[1, 1500], [1501, 3000], [3001, 4800], [4801, 7000], [7001, 9500], [9501, 13000]];
  mkdirSync('data/vocab_lotes', {recursive: true});
  cuts.forEach(([a, b], i) => {
    const lines = [];
    for (let r = a; r <= b; r++) if (/^[a-zàèéìòù']{2,}$/.test(rows[r - 1] ?? '')) lines.push(`${r}\t${rows[r - 1]}`);
    writeFileSync(`data/vocab_lotes/fatia-${i + 1}.txt`, lines.join('\n') + '\n');
    console.log(`fatia-${i + 1}: postos ${a}–${b}, ${lines.length} formas`);
  });
} else if (cmd === 'juntar') {
  const files = readdirSync('data/vocab_lotes').filter(f => /^julgado-.*\.tsv$/.test(f)).sort();
  const lists = files.map(f => readFileSync(`data/vocab_lotes/${f}`, 'utf8').trim().split('\n').filter(l => l && !l.startsWith('lemma\t'))
    .map(l => { const [lemma, rank, cat, pt, note = ''] = l.split('\t'); return {lemma, rank: rank ? +rank : undefined, cat, pt, note}; }));
  const all = mergeJudged(lists);
  const keep = all.filter(x => !transparent(x));
  const out = ['lemma\trank\tband\tcat\tpt\tnote', ...keep.map(x => [x.lemma, x.rank ?? '', bandOfRank(x.rank), x.cat, x.pt, x.note].join('\t'))];
  writeFileSync('data/vocab_candidatas.tsv', out.join('\n') + '\n');
  const per = {};
  for (const x of keep) per[bandOfRank(x.rank)] = (per[bandOfRank(x.rank)] || 0) + 1;
  console.log(`${all.length} lemas julgados, ${all.length - keep.length} transparentes fora, ${keep.length} candidatas`, JSON.stringify(per));
}
