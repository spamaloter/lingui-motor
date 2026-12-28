// Monta data/bank.json a partir de data/src/ e recusa erros de formato.
// Uso: node tools/build.mjs
import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {LEVELS} from '../js/session.js';
import {normalize, clock} from '../js/check.js';
import {talOrd} from '../js/tal.js';
import {seededShuffle} from '../js/vocab.js';
import {sentences} from '../js/tekst.js';

export const HOMOPHONES = [['tre', 'træ'], ['går', 'gård'], ['lære', 'lærer'], ['vejr', 'vær', 'hver', 'værd'], ['ville', 'vilde'], ['nogen', 'nogle'], ['og', 'å']];
const TOPICS = {
  lyde: [['stoed', 'Stød'], ['bloedt-d', 'Det bløde d'], ['i-e-ae', 'i, e, æ, a'], ['runde', 'y og ø'], ['o-aa', 'o, å og r'], ['stum', 'Stumme bogstaver'], ['endelse', 'Endelser'], ['b-p', 'b og p'], ['tal', 'Tal, der ligner']],
  ord: [['skjult', 'Næsten som på tysk'], ['falsk', 'Falske venner'], ['smaaord', 'Små ord i samtalen'], ['hverdag', 'Hverdagsord']],
  saet: [['diktat', 'Skriv hele sætningen'], ['skriv', 'Skriv ordet']],
  tal: [['tal', 'Tal'], ['klokken', 'Klokken']],
  pod: [['let', 'Roligt tempo'], ['naturlig', 'Naturligt tempo']],
};
const read = (root, f) => JSON.parse(readFileSync(join(root, 'data/src', f), 'utf8'));
const slug = s => s.toLowerCase().replace(/æ/g, 'ae').replace(/ø/g, 'oe').replace(/å/g, 'aa').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Tudo o que o app pode ter de dizer sem gravação humana → voz (nic ou mic). Frases primeiro, palavras soltas no fim.
export function speech({questions, rules, texts}) {
  const num = new Map(), m = new Map(), add = (t, v) => { if (!m.has(t)) m.set(t, v ?? ([...t].reduce((a, c) => a + c.codePointAt(0), 0) % 2 ? 'nic' : 'mic')); };
  // As frases de um mesmo par de sons ficam com a mesma voz: senão se ouve a voz, não o som.
  for (const q of questions) if (q.type === 'lyd') q.options.forEach(o => add(q.sagt[o], 'nic'));
  for (const q of questions) if (q.track === 'saet' && !q.audio) add(q.say);
  // Um texto tem uma voz só; nas conversas, uma para cada pessoa.
  Object.values(texts).forEach((t, k) => t.tekst.split('\n').forEach((line, i) => sentences(line).forEach(s => add(s, (/^— /.test(line) ? i : k) % 2 ? 'mic' : 'nic'))));
  for (const q of questions) { if (q.say && !q.audio) add(q.say); if (q.ex) add(q.ex); }
  for (const r of Object.values(rules)) for (const e of r.eksempler ?? r.eks) add([e].flat().at(-1));
  for (const q of questions) if (q.type === 'tal') num.set(q.say, q.say.replace(q.tal, q.answers[0]));
  // «fire toogtredive»: o reconhecimento escreve 4.32.
  for (const q of questions) if (q.type === 'ur' && q.say && !/ (over|i|halv|kvart) /.test(q.say) && / \S+ \S+\.$/.test(q.say.slice(10))) num.set(q.say, `Klokken er ${q.answers[0].replace(/^0/, '')}.`);
  return [...m].map(([t, v]) => num.has(t) ? [t, v, num.get(t)] : [t, v]).sort((a, b) => !/ /.test(a[0]) - !/ /.test(b[0]));
}

export function build(root) {
  const errs = [];
  const need = (ok, id, msg) => { if (!ok) errs.push(`[${id}] ${msg}`); };
  const audio = f => existsSync(join(root, 'data/lyd', f)) ? `data/lyd/${f}` : undefined;
  const rules = read(root, 'regler.json');

  // Exemplo de regra: [palavra, frase que a contém]. Palavra solta, sem contexto, ninguém distingue.
  for (const [k, r] of Object.entries(rules)) for (const [w, s] of r.eksempler ?? []) need(s?.includes(' ') && new RegExp(`(?<![\\p{L}])${w}(?![\\p{L}])`, 'iu').test(s), k, `exemplo sem frase: ${w}`);
  const lyde = read(root, 'lyde.json').items.map(([topic, level, words, note]) => ({
    id: 'l-' + words.map(w => slug(w[0])).join('-'), track: 'lyde', type: 'lyd', topic, point: topic, level,
    options: words.map(w => w[0]), de: Object.fromEntries(words.map(w => [w[0], w[1]])), sagt: Object.fromEntries(words.map(w => [w[0], w[2]])), note}));
  // Respostas erradas: explicações de outras palavras da mesma classe, de nível parecido.
  const O = read(root, 'ord.json').items;
  const ord = O.map(([word, da, tysk, klasse, topic, level, ex, exDe, note]) => {
    const id = 'o-' + slug(word), lv = l => Math.abs(LEVELS.indexOf(l) - LEVELS.indexOf(level));
    const wrong = seededShuffle(O.filter(x => x[0] !== word && x[3] === klasse), id).sort((a, b) => lv(a[5]) - lv(b[5])).slice(0, 3).map(x => x[1]);
    return {id, track: 'ord', type: 'ord', topic, point: 'tale', level, say: ex, word, options: [da, ...wrong], answers: [da], de: tysk, note: note ?? undefined, ex, exDe, ordlyd: audio(`ord-${slug(word)}.m4a`)};
  });
  const saet = read(root, 'saetninger.json').items.map(([rec, text, de, gap, level, kilde]) => {
    const id = 's-' + (rec ?? slug(text).slice(0, 60)), at = text.search(new RegExp(`(?<![\\p{L}])${gap}(?![\\p{L}])`, 'u'));
    need(at >= 0, id, `«${gap}» não está na frase`);
    const long = text.split(' ').length > 9, type = long ? 'skriv' : 'diktat';
    const q = {id, track: 'saet', type, topic: type, point: 'tale', level, say: text, de, answers: [long ? gap : text], kilde: kilde ?? undefined};
    if (long) Object.assign(q, {before: text.slice(0, at), after: text.slice(at + gap.length)});
    if (rec !== null) { q.audio = audio(`saet-${rec}.m4a`); need(q.audio, id, 'sem o arquivo da gravação'); }
    return q;
  });
  const G = read(root, 'grammatik.json'), T = read(root, 'tekster.json');
  for (const [k, r] of Object.entries(G.regler)) rules['g-' + k] = {...r, kilde: r.kilde ? G.kilder[r.kilde] : undefined};
  const n = {};
  const gram = G.opgaver.map(([rule, level, form, prompt, answers, wrong, forklaring, de]) => {
    const id = `g-${rule}-${n[rule] = (n[rule] ?? 0) + 1}`, r = G.regler[rule];
    need(r, id, 'regra desconhecida');
    need(form === 'fejl' || prompt.split('___').length === 2, id, 'falta a lacuna');
    need((form === 'luk') === !wrong, id, 'opções');
    let options = wrong ? [...answers, ...wrong] : undefined;
    if (form === 'fejl') { for (const o of options) need(prompt.toLowerCase().includes(o.toLowerCase()), id, `«${o}» não está na frase`); options.sort((a, b) => prompt.indexOf(a) - prompt.indexOf(b)); }
    const say = form === 'fejl' ? undefined : prompt.replace('___', answers[0]).replace(/ ?\([^)]*\) ?/g, ' ').trim();
    return {id, track: 'gram', type: 'g' + form, topic: r?.emne, point: 'g-' + rule, level, prompt, say, options, answers, forklaring, de};
  });
  const texts = {};
  const laes = T.tekster.flatMap(t => {
    const k = t.kilde;
    texts[t.id] = {titel: t.titel, slags: T.slags[t.slags], tekst: t.tekst, kilde: k ? {hvem: k[0], vaerk: k[1], aar: k[2], licens: k[3], url: /^https/.test(k[4]) ? k[4] : 'https://huggingface.co/datasets/danish-foundation-models/danish-gigaword', id: k[4], aendret: k[5]} : null};
    need(T.slags[t.slags], t.id, 'tipo de texto'); need(t.spg.length === 3, t.id, 'são três perguntas'); need(!k || k.length === 6, t.id, 'fonte incompleta');
    return t.spg.map(([prompt, a, wrong, forklaring, de], i) => ({id: `x-${t.id}-${i + 1}`, track: 'laes', type: 'laes', topic: t.slags, level: t.niveau, text: t.id, prompt, options: [a, ...wrong], answers: [a], forklaring, de}));
  });
  const t = read(root, 'tal.json');
  const tal = [
    ...t.tal.map(([n, level]) => ({id: `t-${n}`, track: 'tal', type: 'tal', topic: 'tal', point: 'tal', level, say: `Det koster ${talOrd(n)} kroner.`, tal: talOrd(n), answers: [String(n)], ordlyd: audio(`ord-${slug(talOrd(n))}.m4a`)})),
    ...t.klokken.map(([rec, time, level]) => ({id: `u-${rec}`, track: 'tal', type: 'ur', topic: 'klokken', point: 'klokken', level, answers: [time], audio: audio(`ur-${rec}.m4a`)})),
    ...t.sagt.map(([say, time, level]) => ({id: `u-${slug(say)}`, track: 'tal', type: 'ur', topic: 'klokken', point: 'klokken', level, say: `Klokken er ${say}.`, answers: [time]})),
  ];
  const P = existsSync(join(root, 'data/src/podcast.json')) ? read(root, 'podcast.json') : {shows: {}, links: [], clips: []};
  const pod = P.clips.map(([ep, start, end, said, not]) => {
    const e = P.episodes[ep], show = P.shows[e?.show];
    const id = `p-${ep}-${Math.round(start)}`;
    need(show, id, 'programa desconhecido');
    need(/^https:\/\//.test(e?.audio ?? ''), id, 'áudio tem de vir do servidor do programa');
    need(end - start >= 5 && end - start <= 20, id, `trecho de ${(end - start).toFixed(1)} s`);
    return {id, track: 'pod', type: 'pod', topic: show?.topic, point: 'tale', level: show?.level, audio: e?.audio, start, end, options: [...said, ...not], answers: said,
      de: Object.fromEntries([...said, ...not].map(w => { need(P.de[w], id, `«${w}» sem tradução`); return [w, P.de[w]]; })), show: show?.name, episode: e?.title, page: e?.page};
  });

  TOPICS.gram = G.emner; TOPICS.laes = Object.entries(T.slags);
  const all = [...lyde, ...ord, ...saet, ...tal, ...gram, ...laes, ...pod], seen = new Set();
  for (const q of all) {
    need(/^[a-z0-9-]{3,80}$/.test(q.id), q.id, 'id inválido');
    need(!seen.has(q.id), q.id, 'id repetido'); seen.add(q.id);
    need(LEVELS.includes(q.level), q.id, `nível ${q.level}`);
    need(TOPICS[q.track].some(x => x[0] === q.topic), q.id, `tema ${q.topic}`);
    need(q.track === 'laes' || rules[q.point], q.id, `sem ficha ${q.point}`);
    need(q.de || q.track === 'tal', q.id, 'falta a tradução');   // «På tysk»; nos números, a resposta basta
    need(q.say || q.audio || q.type === 'lyd' || ['gram', 'laes'].includes(q.track), q.id, 'nada para ouvir');
    if (q.options) {
      const n = q.options.map(normalize);
      need(new Set(n).size === n.length, q.id, 'opções repetidas');
      need(n.length >= 2, q.id, 'poucas opções');
      if (['lyd', 'pod'].includes(q.type)) for (const h of HOMOPHONES) need(n.filter(w => h.map(normalize).includes(w)).length < 2, q.id, `homófonos entre as opções: ${h}`);
    }
    // Som em contexto: a frase tem a palavra certa e nenhuma das outras, senão há duas respostas.
    if (q.type === 'lyd') for (const w of q.options) {
      const has = o => new RegExp(`(?<![\\p{L}])${o}(?![\\p{L}])`, 'iu').test(q.sagt[w] ?? '');
      need(has(w), q.id, `«${w}» não está na frase`); need(!q.options.some(o => o !== w && has(o)), q.id, `outra opção na frase: ${q.sagt[w]}`);
    }
    if (q.type === 'ur') need(clock(q.answers[0]) !== null, q.id, 'hora inválida');
    for (const k of Object.keys(q)) if (q[k] === undefined) delete q[k];
  }
  const topics = Object.fromEntries(Object.entries(TOPICS).map(([k, v]) => [k, v.map(([id, label]) => ({id, label}))]));
  // Voz do app: frase → arquivo (tools/tale.py). O que ainda não foi gravado fica com a voz do aparelho.
  const done = existsSync(join(root, 'data/tale/liste.json')) ? JSON.parse(readFileSync(join(root, 'data/tale/liste.json'), 'utf8')) : {};
  const want = speech({questions: all, rules, texts}), tale = {};
  for (const [w] of want) if (done[w] && existsSync(join(root, 'data/tale', done[w]))) tale[w] = `data/tale/${done[w]}`;
  // Par com uma frase recusada: as duas ficam com a voz do aparelho.
  for (let cut = true; cut;) { cut = false; for (const q of lyde) { const s = Object.values(q.sagt); if (s.some(o => tale[o]) && !s.every(o => tale[o])) { s.forEach(o => delete tale[o]); cut = true; } } }
  return {errs, want, bank: {topics, rules, texts, links: P.links, tale, questions: all}};
}

if ((process.argv[1] ?? '').endsWith('build.mjs')) {
  const root = join(import.meta.dirname, '..'), {errs, bank, want} = build(root);
  if (errs.length) { console.log(errs.join('\n')); console.log(`FALHOU: ${errs.length} problemas`); process.exit(1); }
  writeFileSync(join(root, 'data/bank.json'), JSON.stringify(bank));
  if (process.argv.includes('--ord')) { writeFileSync(process.argv.at(-1), JSON.stringify(want)); console.log(want.length, 'frases'); }
  const c = {}; for (const q of bank.questions) { const k = c[q.track] ??= {n: 0, gravadas: 0}; k.n++; if (q.audio) k.gravadas++; k[q.level] = (k[q.level] ?? 0) + 1; }
  console.log('OK', JSON.stringify(c), `voz do app: ${Object.keys(bank.tale).length}/${want.length}`);
}
