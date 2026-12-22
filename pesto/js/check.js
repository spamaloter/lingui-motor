// Correção de respostas: tolera maiúsculas, espaços, apóstrofo tipográfico,
// ligaduras e pontuação final; acentos contam. Em "transforma", vírgula e
// ponto e vírgula não contam; na lacuna, aceita a palavra anterior digitada junto.

export function normalize(s) {
  return String(s ?? '')
    .normalize('NFC')
    .replace(/[’‘ʼ`´]/g, "'")
    .replace(/œ/gi, 'oe')
    .replace(/æ/gi, 'ae')
    .replace(/[\u00a0\u202f]/g, ' ')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[.!?…]+$/, '')
    .trim();
}

// Para o «quasi»: vogal + apóstrofo no fim da palavra (E', perche') vale como vogal acentuada,
// e po' ≈ pò; depois disso os acentos saem.
const stripAccents = s => s
  .replace(/([aeiou])'(?=\s|$)/g, '$1')
  .normalize('NFD').replace(/\p{M}/gu, '');
const loose = s => s.replace(/\s*[,;:]\s*/g, ' ').replace(/\s+/g, ' ').trim();

// Formas aceitáveis do que a pessoa digitou.
function variants(question, g) {
  const out = [g];
  if (question.type === 'lacuna') {
    const pre = normalize(String(question.prompt ?? '').split(/_{3,}/)[0]);
    const tok = pre.match(/(\S+)$/)?.[1];
    if (tok && tok.endsWith("'") && g.startsWith(tok)) out.push(g.slice(tok.length).trim());
    else if (tok && g.startsWith(tok + ' ')) out.push(g.slice(tok.length + 1));
  }
  return out;
}

export function check(question, given) {
  const g = normalize(given);
  if (!g) return {ok: false, accentOnly: false};
  const form = question.type === 'transforma' ? loose : s => s;
  const answers = question.answers.map(a => form(normalize(a)));
  const tries = variants(question, g).map(form);
  if (tries.some(t => answers.includes(t))) return {ok: true, accentOnly: false};
  const free = question.type === 'lacuna' || question.type === 'transforma';
  const bare = answers.map(stripAccents);
  const accentOnly = free && tries.some(t => bare.includes(stripAccents(t)));
  return {ok: false, accentOnly};
}
