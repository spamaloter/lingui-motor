import {check, compare, hint} from './check.js';
import {markKnown, record, RETRY, scheduleTwin, todayLocal} from './srs.js';
import {allowedLevels, buildDaily, buildMix, buildTopic, LEVELS, MIX, pickTwin, topicStats} from './session.js';
import {openStore} from './store.js';
import {CLOUD} from './config.js';
import {cloudApi} from './cloud.js';
import {adoptOwner, clearProgress, session} from './account.js';
import {esc, ficheHtml} from './fiche.js';
import {optionOrder} from './vocab.js';
import {lessonSteps, tally} from './progresso.js';
import {createVoce} from './voce.js';
import {createLyd} from './lyd.js';
import {playable, resolve} from './item.js';
import {buildText, byText, isRead, recordText} from './laes.js';
import {sentences} from './tekst.js';

const app = document.getElementById('app');
const TRACKS = {saet: 'Diktat', lyde: 'Lyde', ord: 'Ord', tal: 'Tal', gram: 'Grammatik', laes: 'Læsning', pod: 'Podcast'};
const ASK = {lyd: 'Hvilket ord hører du?', ord: 'Hvad betyder ordet?', diktat: 'Skriv det, du hører', skriv: 'Skriv ordet, der mangler', tal: 'Skriv tallet', ur: 'Hvad er klokken?', pod: 'Hvilke ord hører du?',
  gluk: 'Skriv ordet i den rigtige form', gvalg: 'Hvad passer?', gfejl: 'Hvor er fejlen?', laes: 'Læs, og svar'};
const INTRO = {
  saet: 'Hør sætningen, og skriv den.',
  lyde: 'Ord, der næsten lyder ens, i en hel sætning.',
  ord: 'Hør ordet i en sætning, og find betydningen.',
  tal: 'Tal og klokkeslæt i normalt tempo.',
  gram: 'Der, hvor dansk ikke er som tysk.',
  laes: 'Nyheder fra Danmark, fakta, samtaler og et eventyr.',
  pod: 'Hør et stykke af en podcast. Hvilke ord bliver sagt?',
};
const LEVEL_TEXT = {
  A1: 'Jeg er lige begyndt.',
  A2: 'Jeg kan klare enkle samtaler og korte tekster.',
  B1: 'Jeg klarer hverdagen, men folk taler for hurtigt.',
  B2: 'Jeg forstår det meste og vil have detaljerne med.',
};
const EAR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/></svg>';
const BOOK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M4 21.5V5.5M8 7h8"/></svg>';
const N = 15, N_POD = 5, DAILY = 'Dagens træning', LEVEL_DOC = 'cfg-level';

let bank = {topics: {}, rules: {}, texts: {}, tale: {}, links: [], questions: []};
let banks = {}, byId = {}, progress = {}, store = null, warn = false, level = null, authLost = false, installEvt = null;
let state = {view: 'home', track: 'saet', from: 'home'};

const write$ = (k, v) => { try { localStorage.setItem(k, v); } catch { /* sem armazenamento */ } };
const read$ = k => { try { return localStorage.getItem(k); } catch { return null; } };
const voce = createVoce(undefined, {get: () => read$('smor-voce'), set: n => write$('smor-voce', n)});
const lyd = createLyd({voce, tale: t => bank.tale[t]});
const canSay = t => !!bank.tale[t] || voce.available();
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const $ = id => document.getElementById(id);
const on = (id, f) => { const el = $(id); if (el) el.onclick = f; };
const each = (sel, f) => app.querySelectorAll(sel).forEach(f);
const show = html => { app.innerHTML = html; };
const top = () => window.scrollTo(0, 0);
const header = () => '<header><p class="brand">Smør</p><p class="tag">dansk for dig, der kan tysk</p></header>';

// ---------- lyd ----------
const usable = track => (banks[track] ?? []).filter(q => playable(q, voce.available(), bank.tale));
const needsVoice = () => !voce.available() && bank.questions.some(q => !playable(q, false, bank.tale));
const voiceNote = () => needsVoice() ? `<details class="novoice"><summary>Din telefon eller computer har ingen dansk stemme</summary><div>
  <p>De fleste opgaver virker alligevel. Sådan får du resten med:</p>
  <ul><li><b>iPhone, iPad, Mac:</b> Indstillinger → Tilgængelighed → Oplæst indhold → Stemmer → Dansk.</li>
  <li><b>Android:</b> Indstillinger → Tekst til tale → Installér stemmedata → Dansk.</li>
  <li><b>Windows:</b> Åbn siden i Microsoft Edge.</li></ul>
  <p>Hent så siden igen.</p></div></details>` : '';
const playerHtml = q => `<div class="player">
    <button class="play" id="hear" aria-label="${q.type === 'pod' ? 'Afspil fra podcasten' : 'Hør igen'}">${EAR}</button>
    <div><button class="tr" id="hear2">${q.type === 'pod' ? 'Afspil fra podcasten' : 'Hør igen'}</button>
    <button class="tr" id="slow">Langsomt</button>
    ${!q.audio && !bank.tale[q.src.text] && voce.count() > 1 ? '<button class="tr" id="voice">Skift stemme</button>' : ''}</div>
  </div><p class="err" id="lyderr" role="status"></p>`;
function hear(q, slow = false) {
  const err = $('lyderr');
  if (err) err.textContent = '';
  $('hear')?.classList.add('on');
  const off = () => $('hear')?.classList.remove('on');
  lyd.play(q.src, {slow, onEnd: off, onError: () => {
    off();
    if ($('lyderr')) $('lyderr').textContent = q.type === 'pod' ? 'Vi kan ikke hente lyden lige nu. Er du på nettet?' : 'Der er ingen dansk stemme på dette apparat.';
  }});
}
function bindPlayer(q) {
  on('hear', () => hear(q)); on('hear2', () => hear(q)); on('slow', () => hear(q, true));
  on('voice', () => { voce.next(); hear(q); });
}
const bindChips = () => each('[data-hear]', b => { b.disabled = !canSay(b.dataset.hear); b.onclick = () => lyd.play({text: b.dataset.hear}); });
const bindFiles = () => each('[data-lyd]', b => { b.onclick = () => lyd.play({audio: b.dataset.lyd}); });
voce.onChange(() => { if (['home', 'section'].includes(state.view) && bank.questions.length) render(); });
voce.ready();

// ---------- niveau ----------
const savedLevel = () => [progress[LEVEL_DOC]?.level, read$('smor-level')].find(l => LEVELS.includes(l)) ?? null;
function setLevel(l) {
  level = l;
  write$('smor-level', l);
  progress[LEVEL_DOC] = {level: l};
  store.put(LEVEL_DOC, {level: l});
}
const levelsOf = track => allowedLevels(banks[track], progress, level);
function renderLevelChoice(first) {
  show(`${header()}
    <h1>${first ? 'Velkommen' : 'Dit niveau'}</h1>
    <p class="sub">Hvor godt kan du dansk? Du kan altid skifte.</p>
    <ul class="levels">${LEVELS.map(l => `<li><button class="topic level" data-level="${l}" aria-pressed="${l === level}"><span>${l}</span><small>${esc(LEVEL_TEXT[l])}</small></button></li>`).join('')}</ul>
    ${first ? '' : '<div class="actions"><button class="btn ghost" id="back">Tilbage</button></div>'}`);
  each('[data-level]', b => { b.onclick = () => { setLevel(b.dataset.level); render(); }; });
  on('back', render);
}

// ---------- forside ----------
const goHome = () => { lyd.stop(); state = {view: 'home', track: state.track, from: 'home'}; render(); top(); };
const goSection = t => { lyd.stop(); state = {view: 'section', track: t, from: t}; render(); top(); };
const doors = () => `<nav class="doors">${Object.entries(TRACKS).map(([k, v]) => `<button data-door="${k}">${v}</button>`).join('')}</nav>`;
const bindDoors = () => each('[data-door]', b => { b.onclick = () => goSection(b.dataset.door); });
const levelNote = () => `niveau ${level} · <button class="link" id="level">skift</button>`;
const dbNote = () => (authLost ? '<p class="note"><button class="link" data-account>Log ind igen</button> for at gemme på alle dine enheder.</p>' : '')
  + (!warn || authLost ? '' : `<p class="note">Ingen forbindelse: dine svar bliver her og sendes senere.</p>`);

function tallyHtml() {
  const t = tally(bank.questions.filter(q => q.track !== 'laes'), banks.laes, progress);
  if (!t.answers) return `<p class="note center">Her kan du se, hvor langt du er, når du har trænet første gang.</p>`;
  const parts = [['learned', t.learned, 'lært'], ['moving', t.moving, 'på vej'], ['again', t.again, 'prøv igen']];
  return `<div class="tally"><b>${t.right}</b> ${t.right === 1 ? 'rigtigt svar' : 'rigtige svar'}<small>ud af ${t.answers}</small>
    ${t.learned + t.moving + t.again ? `<div class="path" aria-hidden="true">${parts.filter(p => p[1]).map(([k, n]) => `<i class="${k}" style="flex-grow:${n}"></i>`).join('')}</div>
    <p class="legend">${parts.map(([k, n, label]) => `<span class="${k}">${n} ${label}</span>`).join('')}</p>` : ''}</div>`;
}
const dailyItems = () => {
  const b = Object.fromEntries(Object.keys(MIX).map(k => [k, usable(k)]));
  return buildMix(b, progress, todayLocal(), Math.random, {levels: Object.fromEntries(Object.keys(MIX).map(k => [k, levelsOf(k)]))});
};
function installNote() {
  if (!CLOUD || matchMedia('(display-mode: standalone)').matches || navigator.standalone) return '';
  if (installEvt) return '<p class="note center"><button class="link" id="install">Installér appen</button></p>';
  if (/iPhone|iPad|iPod/.test(navigator.userAgent)) return `<p class="note center">Installér på iPhone: Del, og så »Føj til hjemmeskærm«.</p>`;
  return '';
}
function accountNote() {
  if (!CLOUD) return '';
  const s = session.get();
  return `<p class="note center">${s ? `${esc(s.email)} · <button class="link" data-account>konto</button>` : '<button class="link" data-account>Opret en konto</button> og fortsæt på alle dine enheder · <button class="link" data-about>om Smør</button>'}</p>`;
}
function bindFooter() {
  each('[data-account]', b => { b.onclick = () => goAccount(); });
  each('[data-about]', b => { b.onclick = () => { state = {view: 'landing', track: state.track, from: 'home'}; render(); top(); }; });
  on('install', async () => { const e = installEvt; installEvt = null; await e?.prompt?.(); render(); });
}
function renderHome() {
  if (!level) return renderLevelChoice(true);
  const items = dailyItems(), review = items.filter(q => progress[q.id]?.seen > 0).length;
  const count = Object.keys(MIX).map(k => [items.filter(q => q.track === k).length, TRACKS[k].toLowerCase()]).filter(([n]) => n).map(([n, l]) => `${n} ${l}`).join(' · ');
  show(`${header()}${voiceNote()}
    <section class="daily"><div><strong>${DAILY}</strong><span>${count}${review ? `. ${review} til repetition` : ''}</span></div>
      <button class="btn" id="go-daily">Begynd</button></section>
    ${tallyHtml()}${dbNote()}
    <h2 class="doors-title">Vælg selv</h2>${doors()}
    <p class="note center">${levelNote()}</p>${accountNote()}${installNote()}`);
  bindDoors(); bindFooter();
  on('level', () => renderLevelChoice(false));
  on('go-daily', () => startQuiz(DAILY, items));
}

function renderSection() {
  if (!level) return renderLevelChoice(true);
  if (state.track === 'laes') return renderTexts();
  const track = state.track, all = banks[track], qs = usable(track), today = todayLocal(), pod = track === 'pod';
  const n = pod ? N_POD : N, opts = {levels: levelsOf(track)};
  const st = topicStats(all, progress), done = all.filter(q => progress[q.id]?.seen > 0).length;
  const row = t => {
    const s = st[t.id];
    if (!s) return '';
    const pct = x => Math.round(100 * x / s.total);
    return `<li><button class="topic" data-id="${esc(t.id)}"><span>${esc(t.label)}</span><small>${s.seen}/${s.total}${s.mastered ? ` · ${s.mastered} lært` : ''}${s.pct === null ? '' : ` · ${s.pct}% rigtige`}</small>
      <span class="bar"><i class="seen" style="width:${pct(s.seen)}%"></i><i style="width:${pct(s.mastered)}%"></i></span></button></li>`;
  };
  show(`${header()}
    <div class="back"><button class="link" id="home">← ${DAILY}</button></div>
    <nav role="tablist">${Object.entries(TRACKS).map(([k, v]) => `<button role="tab" data-track="${k}" aria-selected="${k === track}">${v}</button>`).join('')}</nav>
    <p class="sub">${pod && !all.length ? 'Danske podcasts, du kan høre videre med. Hver har en lille opgave.' : INTRO[track]}</p>${voiceNote()}
    ${qs.length ? `<section class="daily"><div><strong>${pod ? 'Lyt til podcasts' : `${Math.min(n, qs.length)} opgaver mere`}</strong><span>${pod ? 'Kræver internet' : 'Blandet'}</span></div><button class="btn" id="go-more">Begynd</button></section>`
      : pod && !all.length ? '' : `<p class="sub">Her skal dit apparat have en dansk stemme.</p>`}
    ${pod && qs.length ? `<p class="note">Lyden kommer direkte fra podcastens egen server, når du trykker på afspil. De kan se din IP-adresse. Smør gemmer ingen afsnit.</p>` : ''}
    ${dbNote()}
    ${all.length ? `<p class="note center">${done} ud af ${all.length} prøvet · ${levelNote()}</p>` : ''}
    ${qs.length ? `<h2>Emner</h2><ul class="topics">${bank.topics[track].map(row).join('')}</ul>` : ''}
    ${pod && bank.links.length ? `<h2>Hør videre</h2><ul class="links">${bank.links.map(l => `<li><a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.name)}</a><small>${esc(l.who)}</small><p>${esc(l.about)}</p><p><b>Opgave:</b> ${esc(l.task)}</p></li>`).join('')}</ul>` : ''}`);
  on('home', goHome);
  on('level', () => renderLevelChoice(false));
  each('[data-track]', b => { b.onclick = () => goSection(b.dataset.track); });
  on('go-more', () => startQuiz(TRACKS[track], buildDaily(qs, progress, today, n, Math.random, opts)));
  each('.topic[data-id]', b => { b.onclick = () => startQuiz(bank.topics[track].find(t => t.id === b.dataset.id).label, buildTopic(qs, progress, b.dataset.id, today, n, Math.random, 'topic', opts)); });
}

// Læsning: næste tekst og listen over alle tekster.
function renderTexts() {
  const qs = banks.laes, all = byText(qs), next = buildText(qs, progress, todayLocal(), levelsOf('laes')), title = q => bank.texts[q.text].titel;
  const status = t => isRead(t, progress) ? 'læst' : t.some(q => progress[q.id]) ? 'læs igen' : '';
  show(`${header()}
    <div class="back"><button class="link" id="home">← ${DAILY}</button></div>
    <nav role="tablist">${Object.entries(TRACKS).map(([k, v]) => `<button role="tab" data-track="${k}" aria-selected="${k === 'laes'}">${v}</button>`).join('')}</nav>
    <p class="sub">${INTRO.laes}</p>
    ${next.length ? `<section class="daily"><div><strong>${esc(title(next[0]))}</strong><span>${next[0].level}</span></div><button class="btn" id="go-more">Læs</button></section>` : '<p class="sub">Ingen nye tekster på dit niveau i dag. Vælg selv en herunder.</p>'}
    ${dbNote()}
    <p class="note center">${all.filter(t => isRead(t, progress)).length} ud af ${all.length} læst · ${levelNote()}</p>
    ${LEVELS.map(l => [l, all.filter(t => t[0].level === l)]).filter(([, t]) => t.length).map(([l, t]) => `<h2>${l}</h2><ul class="topics">${t.map(x => `<li><button class="topic" data-text="${esc(x[0].text)}"><span>${esc(title(x[0]))}</span><small>${esc(bank.texts[x[0].text].slags)}${status(x) ? ' · ' + status(x) : ''}</small></button></li>`).join('')}</ul>`).join('')}`);
  on('home', goHome);
  on('level', () => renderLevelChoice(false));
  each('[data-track]', b => { b.onclick = () => goSection(b.dataset.track); });
  on('go-more', () => startQuiz(title(next[0]), next));
  each('[data-text]', b => { b.onclick = () => { const t = qs.filter(q => q.text === b.dataset.text); startQuiz(title(t[0]), t); }; });
}
function textHtml(id) {
  const t = bank.texts[id], k = t.kilde;
  return `<section class="tekst"><h2>${esc(t.titel)}</h2>
    <p><button class="tr" id="laeshoejt">${EAR}<span>Hør teksten</span></button></p>
    ${t.tekst.split('\n').map(p => `<p>${esc(p)}</p>`).join('')}
    ${k ? `<p class="credit">${esc(k.hvem)}: <a href="${esc(k.url)}" target="_blank" rel="noopener">${esc(k.vaerk)}</a> (${esc(k.aar)}), ${esc(k.licens)}, ${esc(k.aendret)}.</p>` : '<p class="credit">Skrevet til Smør.</p>'}</section>`;
}

// ---------- opgave ----------
function startQuiz(title, qs) {
  if (!qs.length) return;
  state = {view: 'quiz', track: state.track, from: state.view === 'section' ? state.track : 'home', title, ids: qs.map(q => q.id), i: 0, results: [], draft: '', picked: [], hint: false};
  render(); top(); autoplay();
}
const seenBefore = (q, res) => (res ? res.before?.seen : progress[q.id]?.seen) ?? 0;
const current = (i = state.i) => { const q = byId[state.ids[i]], res = state.results[i]; return [resolve(q, seenBefore(q, res)), res]; };
const gapHtml = (q, res) => `${esc(q.before)}${res ? `<mark>${esc(q.answers[0])}</mark>` : '<u>&nbsp;</u>'}${esc(q.after)}`;

const promptHtml = (q, res) => q.type === 'gluk' || q.type === 'gvalg' ? esc(q.prompt).replace('___', res ? `<mark>${esc(q.answers[0])}</mark>` : '<u>&nbsp;</u>') : esc(q.prompt);

function renderQuiz() {
  const [q, res] = current(), total = state.ids.length, silent = q.track === 'gram' || q.track === 'laes';
  const topic = bank.topics[q.track].find(t => t.id === q.topic)?.label ?? '';
  let body;
  if (q.options) {
    const pod = q.type === 'pod';
    body = `<div class="opts${pod ? ' pick' : ''}">${(q.type === 'gfejl' ? q.options : optionOrder(q.options, q.id, seenBefore(q, res))).map(o => {
      const right = q.answers.includes(o), given = pod ? (res ? res.given : state.picked).includes(o) : res?.given === o;
      const cls = !res ? '' : right ? 'right' : given ? 'wrong' : 'off';
      const gloss = res && typeof q.de === 'object' && q.de[o] ? `<span class="pt" lang="de" hidden>${esc(q.de[o])}</span>` : '';
      const btn = `<button data-opt="${esc(o)}" class="${cls}" lang="da"${pod ? ` aria-pressed="${given}"` : ''}${res ? ' disabled' : ''}>${esc(o)}${gloss}</button>`;
      return res && q.type === 'lyd' ? `<div class="pair">${btn}<button class="chip" data-hear="${esc(q.sagt[o])}" aria-label="Hør ${esc(o)}">${EAR}</button></div>` : btn;
    }).join('')}</div>
    ${pod && !res ? '<div class="actions"><button class="btn" id="answer">Svar</button></div>' : ''}
    ${q.type === 'ord' && !res ? '<div class="actions"><button class="btn ghost" id="known">Jeg kender ordet</button></div>' : ''}`;
  } else {
    const num = q.type === 'tal' || q.type === 'ur';
    body = `${q.type === 'diktat' && !res ? `<p class="prompt" id="hintline" lang="da" aria-live="polite">${state.hint ? esc(hint(q.say)) : ''}</p>` : ''}<input id="ans" type="text" class="${q.type === 'diktat' ? 'wide' : ''}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" lang="da" aria-label="${ASK[q.type]}" ${num ? 'inputmode="numeric"' : ''} ${q.type === 'ur' ? 'placeholder="14:30"' : ''} value="${esc(res ? res.given : state.draft)}" ${res ? 'disabled' : ''}>
      ${res ? '' : `${num ? '' : `<div class="keys">${['æ', 'ø', 'å'].map(k => `<button data-key="${k}" tabindex="-1">${k}</button>`).join('')}</div>`}
      <div class="actions"><button class="btn" id="answer">Svar</button>${q.type === 'diktat' && hint(q.say) && !state.hint ? '<button class="btn ghost" id="hint">Vis nogle ord</button>' : ''}<button class="btn ghost" id="skip">Det ved jeg ikke</button></div>`}`;
  }
  show(`<div class="top"><span>${esc(state.title)} · ${state.i + 1}/${total}</span><button id="quit">Stop</button></div>
    <div class="progress"><i style="width:${100 * (state.i + (res ? 1 : 0)) / total}%"></i></div>
    <article>
      <div class="ask">${esc(TRACKS[q.track])}: ${esc(topic)} · ${q.level}</div>
      ${q.type === 'laes' ? textHtml(q.text) : ''}
      <h1 class="cue">${ASK[q.type]}</h1>
      ${q.type === 'pod' && !res ? `<p class="hint">Tryk på alle de ord, du hører. Du kan høre stykket igen og igen.</p>` : ''}
      ${silent ? '' : playerHtml(q)}
      ${q.type === 'ord' ? `<p class="prompt">${esc(q.word)}</p>` : ''}
      ${q.type === 'skriv' ? `<p class="prompt">${gapHtml(q, res)}</p>` : ''}
      ${silent ? `<p class="prompt">${promptHtml(q, res)}</p>` : ''}
      ${body}${res ? feedback(q, res) : ''}
    </article>`);
  bindQuiz(q, res);
}

// Tysk står kun bag en knap: resten er på dansk.
const tysk = q => q.type === 'ord' ? `${q.word}: ${q.de}. ${q.exDe}` : typeof q.de === 'string' ? q.de : '';
function diktatHtml(q, res) {
  const {parts} = compare(q.say, res.given);
  return `<p class="diktat">${parts.map(p => p.ok ? esc(p.word) : `<mark>${esc(p.word)}</mark>`).join(' ')}</p>${res.ok && parts.some(p => !p.ok) ? '<p class="hint">Næsten: der er en lille stavefejl.</p>' : ''}`;
}
const markWord = (s, w) => esc(s).replace(new RegExp(`(?<![\\p{L}])${w}(?![\\p{L}])`, 'iu'), '<mark>$&</mark>');
function feedback(q, res) {
  const say = t => `<button class="chip" data-hear="${esc(t)}" aria-label="Hør">${EAR}</button>`;
  const gram = () => `<p>${esc(q.forklaring)}</p>${q.say ? `<p>${say(q.say)} <span>${esc(q.say)}</span></p>` : ''}`;
  const lines = {
    lyd: () => `<div class="ans">${markWord(q.say, q.answers[0])}</div><p>${esc(q.note)}</p>`,
    ord: () => `<div class="ans">${esc(q.word)}: ${esc(q.answers[0])}</div>${q.note ? `<p>${esc(q.note)}</p>` : ''}<p>${q.ordlyd ? `<button class="chip" data-lyd="${esc(q.ordlyd)}">${esc(q.word)}</button> ` : ''}<span>${esc(q.ex)}</span></p>`,
    diktat: () => diktatHtml(q, res) + (q.kilde ? `<p class="credit">${esc(q.kilde)}</p>` : ''),
    skriv: () => q.kilde ? `<p class="credit">${esc(q.kilde)}</p>` : '',
    tal: () => `<div class="ans">${esc(q.answers[0])}: ${esc(q.tal)}</div>`,
    ur: () => `<div class="ans">${esc(q.answers[0])}${q.say ? `: ${esc(q.say)}` : ''}</div>`,
    pod: () => `<p class="credit">Fra <a href="${esc(q.page)}" target="_blank" rel="noopener">${esc(q.show)}: ${esc(q.episode)}</a></p>`,
    gluk: gram, gvalg: gram, gfejl: gram, laes: gram,
  }[q.type]();
  const de = tysk(q);
  return `<div class="fb ${res.ok ? 'ok' : 'bad'}" role="status"><h3>${res.known ? 'Godt, det kommer først igen om et halvt år.' : res.helped ? 'Rigtigt, med lidt hjælp.' : res.ok ? 'Rigtigt.' : 'Ikke helt.'}</h3>${lines}
      ${bank.rules[q.point] ? `<button class="tr" id="rule" aria-expanded="false">${BOOK}<span>Se reglen</span></button>` : ''}
      ${de || q.type === 'pod' || q.type === 'lyd' ? '<button class="tr" id="tysk" aria-expanded="false">På tysk</button>' : ''}
      ${de ? `<p class="pt" lang="de" hidden>${esc(de)}</p>` : ''}<div id="fiche"></div></div>
    <div class="actions"><button class="btn" id="next">${state.i + 1 < state.ids.length ? 'Videre' : 'Se resultatet'}</button></div>`;
}

function bindQuiz(q, res) {
  on('quit', leaveQuiz);
  bindPlayer(q); bindChips(); bindFiles();
  on('laeshoejt', () => {
    const b = $('laeshoejt'), was = b.classList.contains('on');
    lyd.stop(); b.classList.toggle('on', !was); b.querySelector('span').textContent = was ? 'Hør teksten' : 'Stop';
    if (!was) lyd.playAll(sentences(bank.texts[q.text].tekst).map(text => ({text})), {gap: 350, onStep: i => { if (i < 0 && $('laeshoejt')) { $('laeshoejt').classList.remove('on'); $('laeshoejt').querySelector('span').textContent = 'Hør teksten'; } }});
  });
  if (res) {
    on('next', goNext);
    $('next').focus({preventScroll: true});
    on('tysk', () => {
      const b = $('tysk'), open = b.getAttribute('aria-expanded') === 'true';
      b.setAttribute('aria-expanded', String(!open));
      each('.pt', e => { e.hidden = open; });
    });
    on('rule', () => {
      const b = $('rule'), open = b.getAttribute('aria-expanded') === 'true';
      $('fiche').innerHTML = open ? '' : ficheHtml(bank.rules[q.point]);
      b.setAttribute('aria-expanded', String(!open));
      b.querySelector('span').textContent = open ? 'Se reglen' : 'Skjul reglen';
      bindChips();
    });
    return;
  }
  on('known', () => save(q, q.answers[0], markKnown(progress[q.id], todayLocal()), {ok: true, known: true}));
  if (q.type === 'pod') {
    each('[data-opt]', b => { b.onclick = () => {
      const o = b.dataset.opt, had = state.picked.includes(o);
      state.picked = had ? state.picked.filter(x => x !== o) : [...state.picked, o];
      b.setAttribute('aria-pressed', String(!had));
    }; });
    on('answer', () => answer(q, state.picked));
    return;
  }
  each('[data-opt]', b => { b.onclick = () => answer(q, b.dataset.opt); });
  const f = $('ans');
  if (!f) return;
  f.focus({preventScroll: true});
  const submit = () => { if (f.value.trim()) answer(q, f.value); else f.focus(); };
  f.oninput = () => { state.draft = f.value; };
  f.onkeydown = e => { if (e.key === 'Enter' && !e.repeat) { e.preventDefault(); submit(); } };
  on('answer', submit);
  on('skip', () => answer(q, ''));
  on('hint', () => { state.hint = true; $('hintline').textContent = hint(q.say); $('hint').remove(); f.focus(); });
  each('[data-key]', b => {
    b.onmousedown = e => e.preventDefault();
    b.onclick = () => { f.setRangeText(b.dataset.key, f.selectionStart, f.selectionEnd, 'end'); state.draft = f.value; f.focus(); };
  });
}

function save(q, given, p, extra) {
  const before = progress[q.id] ?? null;
  progress[q.id] = p;
  store.put(q.id, p);
  state.results[state.i] = {id: q.id, given, before, ...extra};
  state.draft = ''; state.picked = []; state.hint = false;
  lyd.stop();
  render();
}
function answer(q, given) {
  const {ok} = check(q, given), today = todayLocal();
  if (q.type === 'laes') return save(q, given, recordText(progress[q.id], ok, today), {ok});
  // Erro: em 3 dias volta outra questão do mesmo som ou da mesma regra; esta, em uma semana.
  const twin = !ok && ['lyde', 'gram'].includes(q.track) ? pickTwin(usable(q.track), progress, q, today) : null;
  save(q, given, record(progress[q.id], ok, today, twin ? 7 : RETRY, state.hint), {ok, helped: ok && state.hint});
  if (twin) { progress[twin.id] = scheduleTwin(progress[twin.id], today, q.id); store.put(twin.id, progress[twin.id]); }
  // Ouvir a forma escolhida e a certa, com uma pausa (Lee & Lyster 2016, doi 10.1111/lang.12167).
  if (!ok && q.type === 'lyd') lyd.playAll([{text: q.sagt[given]}, {text: q.say}]);
}
function autoplay() {
  if (state.view !== 'quiz' || state.results[state.i]) return;
  const [q] = current();
  if (!['pod'].includes(q.type) && q.track !== 'gram' && q.track !== 'laes') hear(q);   // o podcast só carrega quando a pessoa pede
}
function goNext() {
  const last = current()[0];
  lyd.stop();
  if (++state.i >= state.ids.length) state.view = 'done';
  render();
  // Mesmo texto: fica na pergunta, sem voltar ao começo.
  if (state.view === 'quiz' && last.text && current()[0].text === last.text) app.querySelector('h1.cue')?.scrollIntoView({block: 'start'}); else top();
  autoplay();
}
const leaveQuiz = () => (state.from !== 'home' ? goSection(state.from) : goHome());

function renderDone() {
  const res = state.results.filter(Boolean), right = res.filter(r => r.ok).length;
  const wrong = res.filter(r => !r.ok).map(r => resolve(byId[r.id], r.before?.seen ?? 0));
  const {steps, learned} = lessonSteps(res, progress);
  const gains = [learned && `${learned} lært`, steps && `${steps} på vej`].filter(Boolean).join(' · ');
  const text = q => q.type === 'pod' ? `${esc(q.show)}: ${q.answers.map(esc).join(', ')}` : q.type === 'skriv' ? gapHtml(q, true) : q.track === 'gram' ? promptHtml(q, true) : esc(q.type === 'laes' ? q.prompt : q.say ?? q.answers[0]);
  const gloss = q => q.type === 'ord' || q.type === 'tal' || q.type === 'ur' || q.type === 'laes' ? q.answers[0] : q.track === 'gram' ? q.forklaring : '';
  const hearable = q => q.track !== 'laes' && (q.src.audio || (q.src.text && canSay(q.src.text)));
  show(`${header()}<h1>${esc(state.title)}</h1><div class="score">${right}/${res.length}</div>
    ${gains ? `<p class="gains">${gains}</p>` : ''}
    <p class="sub">${wrong.length ? 'Det, der var forkert, kommer igen om nogle dage.' : 'Alt rigtigt!'}</p>
    ${wrong.length ? `<h2>Se igen</h2><ul class="review">${wrong.map((q, i) => `<li>${hearable(q) ? `<button class="chip" data-again="${i}" aria-label="Hør igen">${EAR}</button> ` : ''}<span>${text(q)}</span><div class="meta">${esc(gloss(q))}</div></li>`).join('')}</ul>` : ''}
    <h2 class="doors-title">Vælg selv</h2>${doors()}
    <div class="actions"><button class="btn ghost" id="home">Til forsiden</button></div>`);
  each('[data-again]', b => { b.onclick = () => lyd.play(wrong[+b.dataset.again].src); });
  bindDoors();
  on('home', goHome);
}

// ---------- konto ----------
const api = CLOUD ? cloudApi() : null;
const welcomed = () => !CLOUD || read$('smor-welcomed') === '1';
const markWelcomed = () => write$('smor-welcomed', '1');
const goAccount = (mode = 'login') => { state = {view: 'account', track: state.track, from: 'home', mode}; render(); top(); };
const localStore = () => openStore(() => {}, {localOnly: true});
async function openProgress() {
  const s = CLOUD ? session.get() : null;
  if (!s) return localStore();
  return openStore(() => { warn = true; if (state.view === 'home') render(); }, {
    remote: api.remote(s.token),
    onAuthLost: () => { session.clear(); authLost = true; localStore().then(x => { store = x; if (state.view === 'home') render(); }); },
  });
}
async function reloadProgress() {
  warn = false;
  store?.close?.();
  store = await openProgress();
  progress = {...await store.all()};
  level = savedLevel();
}
const AUTH_ERR = {
  wrong: 'E-mail eller adgangskode er forkert.', exists: 'Kontoen findes allerede: log ind.', bad_email: 'E-mailadressen ser ikke rigtig ud.',
  weak_password: 'Adgangskoden skal have mindst 8 tegn.', locked: 'For mange forsøg. Prøv igen senere.', network: 'Ingen forbindelse. Prøv igen, når du er på nettet.', mismatch: 'De to adgangskoder er ikke ens.',
};
function renderAccount() {
  const s = session.get();
  if (s) {
    show(`${header()}<h1>Din konto</h1><p class="sub">${esc(s.email)}</p>
      <div class="actions"><button class="btn ghost" id="back">Til forsiden</button></div><p class="note center"><button class="link" id="logout">Log ud</button></p>`);
    on('back', goHome);
    on('logout', async () => {
      await store.flush?.();
      const left = store.pending?.() ?? 0;
      if (left && !confirm(`${plural(left, 'svar', 'svar')} er ikke gemt endnu og forsvinder, hvis du logger ud. Vil du logge ud alligevel?`)) return;
      store.close?.();
      await api.logout(s.token).catch(() => {});
      session.clear(); clearProgress(); authLost = false;
      await reloadProgress();
      goHome();
    });
    return;
  }
  const signup = state.mode === 'signup';
  show(`${header()}<h1>Din konto</h1><p class="sub">Med en konto kan du fortsætte på alle dine enheder.</p>
    <nav class="tabs" role="tablist"><button role="tab" data-mode="login" aria-selected="${!signup}">Log ind</button><button role="tab" data-mode="signup" aria-selected="${signup}">Opret konto</button></nav>
    <form class="form" id="auth" novalidate>
      <label>E-mail<input type="email" id="email" autocomplete="email" required></label>
      <label>Adgangskode<input type="password" id="pw" autocomplete="${signup ? 'new-password' : 'current-password'}" required></label>
      ${signup ? '<label>Gentag adgangskoden<input type="password" id="pw2" autocomplete="new-password" required></label>' : ''}
      <p class="err" id="err" role="alert"></p><button class="btn" type="submit">${signup ? 'Opret konto' : 'Log ind'}</button></form>
    ${signup ? `<p class="note">Vi sender ingen e-mails, og vi kan ikke lave en ny adgangskode til dig. Pas godt på den.</p>` : ''}
    <p class="note center"><button class="link" id="skip">Fortsæt uden konto</button></p>`);
  each('[data-mode]', b => { b.onclick = () => goAccount(b.dataset.mode); });
  on('skip', () => { markWelcomed(); goHome(); });
  $('auth').onsubmit = async e => {
    e.preventDefault();
    const err = $('err'), btn = e.target.querySelector('button[type=submit]'), email = $('email').value.trim(), pw = $('pw').value;
    if (signup && pw !== $('pw2').value) { err.textContent = AUTH_ERR.mismatch; return; }
    btn.disabled = true; err.textContent = '';
    try {
      const r = signup ? await api.signup(email, pw) : await api.login(email, pw);
      adoptOwner(r.email); session.set(r); markWelcomed(); authLost = false;
      await reloadProgress();
      goHome();
    } catch (x) { err.textContent = AUTH_ERR[x?.code] ?? 'Serveren svarer ikke. Prøv igen om lidt.'; btn.disabled = false; }
  };
}

// ---------- præsentation ----------
function renderLanding() {
  const n = t => banks[t].length;
  show(`<header class="hero"><p class="brand big">Smør</p><p class="tag">dansk for dig, der kan tysk</p>
      <h1 class="pitch">Du kan tysk. Så kan du snart også dansk.</h1>
      <p class="sub">Mange ord ligner. Men dansk lyder anderledes, og nogle regler er omvendt. Smør træner netop det: lyt, skriv, læs.</p>
      <p class="sub" lang="de"><small>Dänisch für alle, die Deutsch sprechen. Alles auf Dänisch, Deutsch nur auf Wunsch.</small></p>
      <div class="cta"><button class="btn" id="try">Begynd gratis</button><button class="btn ghost" id="login">Log ind</button></div></header>
    ${voiceNote()}
    <section class="pillars">
      <article><h3>Diktat</h3><p class="n">${n('saet')}</p><p>Hør en sætning, og skriv den. Mange er indtalt af mennesker.</p></article>
      <article><h3>Lyde, ord og tal</h3><p class="n">${n('lyde') + n('ord') + n('tal')}</p><p>Hører du forskel på <i>hun</i> og <i>hund</i>?</p></article>
      <article><h3>Grammatik</h3><p class="n">${n('gram')}</p><p>Der, hvor man let gør det på tysk: <i>fordi jeg ikke har tid</i>.</p></article>
      <article><h3>${n('pod') ? 'Læsning og podcast' : 'Læsning'}</h3><p class="n">${byText(banks.laes).length + n('pod')}</p><p>${n('pod') ? 'Rigtige nyheder og stykker af rigtige podcasts.' : 'Rigtige nyheder fra Danmark, fakta og et eventyr.'}</p></article>
    </section>
    <ul class="perks"><li>Gratis, uden reklamer</li><li>Virker også uden net, undtagen podcast</li></ul>`);
  on('try', () => { markWelcomed(); goHome(); });
  on('login', () => goAccount('login'));
}

function render() {
  const v = state.view;
  if (v === 'quiz') renderQuiz();
  else if (v === 'done') renderDone();
  else if (v === 'section') renderSection();
  else if (v === 'landing' && CLOUD) renderLanding();
  else if (v === 'account' && CLOUD) renderAccount();
  else renderHome();
}

document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && !e.repeat && state.view === 'quiz' && state.results[state.i] && !e.target.closest?.('button, input, a, summary')) { e.preventDefault(); goNext(); }
});

async function start() {
  try {
    const r = await fetch('data/bank.json');
    if (!r.ok) throw new Error(r.status);
    bank = await r.json();
  } catch { show(`${header()}<p class="sub">Vi kan ikke hente opgaverne. Hent siden igen.</p>`); return; }
  banks = Object.fromEntries(Object.keys(TRACKS).map(k => [k, bank.questions.filter(q => q.track === k)]));
  byId = Object.fromEntries(bank.questions.map(q => [q.id, q]));
  await reloadProgress();   // nada é gravado antes de ler o que já existe
  if (CLOUD && !session.get() && !welcomed()) state = {view: 'landing', track: 'saet', from: 'home'};
  render();
}
if (CLOUD) {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  addEventListener('online', () => { store?.flush?.().then(() => { if (warn && !store.pending?.()) { warn = false; if (state.view === 'home') render(); } }); });
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; if (state.view === 'home') render(); });
}
start();
