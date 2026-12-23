import {check} from './check.js';
import {markKnown, record, recordCulture, respace, RETRY, scheduleTwin, todayLocal} from './srs.js';
import {allowedLevels, buildCulture, buildDaily, buildMix, buildTopic, LEVELS, MIX, mixFor, mixSummary, pickTwin, topicStats} from './session.js';
import {buildTesto, isStarted, recordTesto, testQuestions} from './testi.js';
import {openStore} from './store.js';
import {CLOUD} from './config.js';
import {cloudApi} from './cloud.js';
import {adoptOwner, clearProgress, session} from './account.js';
import {ficheHtml} from './fiche.js';
import {optionPt, pickContext, optionOrder} from './vocab.js';
import {lessonSteps, tally} from './progresso.js';
import {createVoce} from './voce.js';

const app = document.getElementById('app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const ASK = {lacuna: 'Completa', escolha: 'Scegli la risposta giusta', erro: 'Dov’è l’errore?', transforma: 'Riscrivi la frase', sens: 'Che cosa vuol dire qui?', testo: 'Leggi, poi rispondi'};
const KEYS = ['à', 'è', 'é', 'ì', 'ò', 'ù'];
const TRACKS = {grammatica: 'Grammatica', vocab: 'Parole', testi: 'Testi', cultura: 'Cultura'};
const CUE = {leggi: 'Leggi, poi rispondi', deduci: 'Deduci', leggenda: 'Vero o leggenda?'};
const HINT = {erro: 'Tocca il pezzo sbagliato.'};
const KIND = {dialogo: 'Dialogo', messaggio: 'Messaggio', notizia: 'Notizia', intervista: 'Intervista', avviso: 'Avviso', racconto: 'Racconto', letteratura: 'Letteratura'};
const EYE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
const BOOK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M4 21.5V5.5M8 7h8"/></svg>';
const EAR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/></svg>';
const N = 15;
const DAILY = 'Allenamento del giorno';

const banks = {
  grammatica: {topics: [], questions: []}, vocab: {topics: [], questions: []},
  cultura: {families: [], questions: []}, testi: {texts: [], questions: []},
};
let byId = {};
let textById = {};
let progress = {};
let store = null;
let warn = false;
let state = {view: 'home', track: 'grammatica', from: 'home'};

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const header = () => `<header><p class="brand">Pesto</p><p class="tag">l’italiano vero, ogni giorno</p></header>`;
const trackOf = q => (TRACKS[q.track] ? q.track : 'grammatica');
const familyLabel = id => banks.cultura.families.find(f => f.id === id)?.label ?? '';
const bandLabel = id => banks.vocab.bands?.find(b => b.id === id)?.label ?? '';
const write$ = (k, v) => { try { localStorage.setItem(k, v); } catch { /* senza memoria */ } };
const read$ = k => { try { return localStorage.getItem(k); } catch { return null; } };
const voce = createVoce(undefined, {get: () => read$('pesto-voce'), set: n => write$('pesto-voce', n)});

const rememberTrack = t => write$('pesto-track', t);
const savedTrack = () => (TRACKS[read$('pesto-track')] ? read$('pesto-track') : 'grammatica');

// Contesto mostrato: fissato dal numero di risposte PRIMA di questa, per non cambiare dopo la correzione.
const seenBefore = (q, res) => (res ? (res.before?.seen ?? 0) : (progress[q.id]?.seen ?? 0));
// Un solo occhio, dopo la risposta: traduce la frase (o la domanda), le opzioni e, nella cultura, la spiegazione.
const OPTS_PT = {sens: 'Vedi la traduzione della frase e delle opzioni', culture: 'Vedi la traduzione di tutto'};
const vocabContext = (q, res) => pickContext(q, seenBefore(q, res));

function promptHtml(q, res) {
  if (q.type === 'sens') {
    const c = vocabContext(q, res);
    return `<span>${esc(c.before)}<mark>${esc(c.word)}</mark>${esc(c.after)}</span>`;
  }
  if (q.type === 'culture' || q.type === 'testo') return esc(q.prompt).replace(/\n/g, '<br>');
  return esc(q.prompt).replace(/_{3,}/g, '<u>&nbsp;</u>');
}
// Ordine delle opzioni: cambia a ogni apparizione, fisso mentre la domanda è sullo schermo.
const optionsOf = (q, res) => q.type === 'erro' || q.kind === 'leggenda' ? q.options : optionOrder(q.options, q.id, seenBefore(q, res));

// ---------- voce ----------
// O espaço da voz existe sempre; os botões entram nele quando há voz italiana (sem redesenhar a tela).
const VOCE_BTNS = () => `<button class="tr" data-say="1">${EAR}<span>Ascolta</span></button><button class="tr" data-say="slow">Piano</button>${voce.count() > 1 ? '<button class="tr" data-say="next">Cambia voce</button>' : ''}`;
const sayButtons = text => `<span class="voce" data-text="${esc(text)}">${voce.available() ? VOCE_BTNS() : ''}</span>`;
function bindVoce() {
  app.querySelectorAll('.voce').forEach(box => box.querySelectorAll('[data-say]').forEach(b => b.onclick = e => {
    e.preventDefault();
    // Un secondo tocco mentre parla la ferma.
    if (b.dataset.say === 'next') voce.next();
    else if (voce.speaking()) { voce.stop(); return; }
    voce.speak(box.dataset.text, {slow: b.dataset.say === 'slow'});
  }));
}
// Le voci arrivano in ritardo su Android: quando arrivano, mette i tasti negli spazi già pronti.
voce.onChange(() => {
  app.querySelectorAll('.voce').forEach(box => { box.innerHTML = voce.available() ? VOCE_BTNS() : ''; });
  bindVoce();
});
voce.ready();

// ---------- livelli ----------
const LEVEL_TEXT = {
  A1: 'Parto da zero o quasi: voglio le basi.',
  A2: 'Capisco frasi semplici, ma sbaglio articoli e verbi.',
  B1: 'In viaggio me la cavo, ma la grammatica mi tradisce.',
  B2: 'Leggo e parlo con una certa facilità, con errori che tornano.',
  C1: 'Cerco la precisione: giornali, romanzi, sfumature.',
};
let level = null;
const LEVEL_DOC = 'cfg-level';
function savedLevel() {
  const fromDb = progress[LEVEL_DOC]?.level;
  if (LEVELS.includes(fromDb)) return fromDb;
  const l = read$('pesto-level');
  return LEVELS.includes(l) ? l : null;
}
function setLevel(l) {
  level = l;
  write$('pesto-level', l);
  progress[LEVEL_DOC] = {level: l};
  store.put(LEVEL_DOC, {level: l});
}
// Opzioni dell'estrazione: livelli aperti in grammatica e testi, dosaggio delle fasce nelle parole.
function drawOpts(track) {
  if (track === 'vocab') return {order: 'freq', mix: mixFor(level)};
  if (track === 'testi') return {levels: allowedLevels(banks.testi.questions, progress, level)};
  return {levels: allowedLevels(banks.grammatica.questions, progress, level)};
}
// Placar: risposte giuste (crescono dalla prima lezione) e il cammino verso «imparata».
function tallyHtml() {
  const t = tally([...banks.grammatica.questions, ...banks.vocab.questions], [...banks.testi.questions, ...banks.cultura.questions], progress);
  if (!t.answers) return '<p class="note center">Dopo il primo allenamento, qui vedrai i tuoi progressi.</p>';
  const parts = [['learned', t.learned, t.learned === 1 ? 'imparata' : 'imparate'], ['moving', t.moving, 'in cammino'], ['again', t.again, 'da riprovare']];
  return `<div class="tally"><b>${t.right}</b> ${t.right === 1 ? 'risposta giusta' : 'risposte giuste'}<small>su ${t.answers}</small>
    ${t.learned + t.moving + t.again ? `<div class="path" aria-hidden="true">${parts.filter(p => p[1]).map(([k, n]) => `<i class="${k}" style="flex-grow:${n}"></i>`).join('')}</div>
    <p class="legend">${parts.map(([k, n, label]) => `<span class="${k}">${n} ${label}</span>`).join('')}</p>
    <details class="when"><summary>Quando una cosa è imparata?</summary><p>Quando rispondi bene tre volte di fila, in giorni distanti: oggi, una settimana dopo e altre due settimane dopo. Se sbagli, si ricomincia. Vale per la grammatica e per le parole.</p></details>` : ''}</div>`;
}

function renderLevelChoice(first) {
  app.innerHTML = `${header()}
    <h1>${first ? 'Per cominciare' : 'Il tuo livello'}</h1>
    <p class="sub">${first ? 'A che punto sei con l’italiano? L’allenamento si adatta, e potrai cambiare dopo.' : 'L’allenamento del giorno si adatta a questa scelta.'}</p>
    <ul class="levels">${LEVELS.map(l => `<li><button class="topic level" data-level="${l}" aria-pressed="${l === level}"><span>${l}</span><small>${esc(LEVEL_TEXT[l])}</small></button></li>`).join('')}</ul>
    ${first ? '' : '<div class="actions"><button class="btn ghost" id="back">Indietro</button></div>'}`;
  app.querySelectorAll('[data-level]').forEach(b => b.onclick = () => { setLevel(b.dataset.level); render(); });
  const back = document.getElementById('back');
  if (back) back.onclick = () => render();
}

const goHome = () => { state = {view: 'home', track: state.track, from: 'home'}; render(); window.scrollTo(0, 0); };
const goSection = t => { state = {view: 'section', track: t, from: t}; rememberTrack(t); render(); window.scrollTo(0, 0); };
const doors = () => `<nav class="doors">${Object.entries(TRACKS).map(([k, v]) => `<button data-door="${k}">${v}</button>`).join('')}</nav>`;
const bindDoors = () => app.querySelectorAll('[data-door]').forEach(b => b.onclick = () => goSection(b.dataset.door));
const levelNote = () => `livello ${level} · <button class="link" id="level">cambia</button>`;
const dbNote = () => (authLost ? '<p class="note">La sessione è scaduta: <button class="link" data-account>accedi di nuovo</button> per ritrovare i tuoi progressi ovunque.</p>' : '')
  + (!warn || authLost ? '' : '<p class="note">Niente connessione: le risposte restano su questo dispositivo e partiranno appena torna la rete.</p>');

// ---------- account ----------
const api = CLOUD ? cloudApi() : null;
let authLost = false;
let installEvt = null;
const welcomed = () => !CLOUD || read$('pesto-welcomed') === '1';
const markWelcomed = () => write$('pesto-welcomed', '1');
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function installNote() {
  if (!CLOUD || standalone()) return '';
  if (installEvt) return '<p class="note center"><button class="link" id="install">Installa l’app su questo dispositivo</button></p>';
  if (isIos()) return '<p class="note center">Per installarla sull’iPhone: <b>Condividi</b>, poi <b>Aggiungi alla schermata Home</b>.</p>';
  return '';
}
function accountNote() {
  if (!CLOUD) return '';
  const s = session.get();
  return s
    ? `<p class="note center">${esc(s.email)} · <button class="link" data-account>account</button></p>`
    : '<p class="note center"><button class="link" data-account>Crea un account</button> per ritrovare i progressi su tutti i dispositivi · <button class="link" data-about>che cos’è Pesto</button></p>';
}
function bindFooter() {
  app.querySelectorAll('[data-account]').forEach(b => b.onclick = () => goAccount());
  app.querySelectorAll('[data-about]').forEach(b => b.onclick = () => { state = {view: 'landing', track: state.track, from: 'home'}; render(); window.scrollTo(0, 0); });
  const ins = document.getElementById('install');
  if (ins) ins.onclick = async () => { const e = installEvt; installEvt = null; await e?.prompt?.(); render(); };
}
const goAccount = (mode = 'login', from = 'home') => { state = {view: 'account', track: state.track, from, mode}; render(); window.scrollTo(0, 0); };
async function openProgress() {
  const s = CLOUD ? session.get() : null;
  if (!s) return openStore(() => {}, {localOnly: true});
  return openStore(() => { warn = true; if (state.view === 'home') render(); }, {
    remote: api.remote(s.token),
    onAuthLost: () => { session.clear(); authLost = true; openStore(() => {}, {localOnly: true}).then(s2 => { store = s2; if (state.view === 'home') render(); }); },
  });
}
async function reloadProgress() {
  warn = false;
  store?.close?.();
  store = await openProgress();
  progress = respace(await store.all(), id => byId[id]?.track === 'vocab');
  level = savedLevel();
}
const AUTH_ERR = {
  wrong: 'E-mail o password sbagliati.',
  exists: 'Questo account esiste già: accedi.',
  bad_email: 'Questo indirizzo e-mail non sembra valido.',
  weak_password: 'La password deve avere almeno 8 caratteri.',
  locked: 'Troppi tentativi. Riprova fra un quarto d’ora.',
  network: 'Niente connessione. Riprova quando torna la rete.',
  mismatch: 'Le due password non sono uguali.',
};
function renderAccount() {
  const s = session.get();
  const first = !s && !welcomed();
  if (s) {
    app.innerHTML = `${header()}
      <h1>Il tuo account</h1>
      <p class="sub">Collegato: ${esc(s.email)}. I tuoi progressi ti seguono su tutti i dispositivi dove apri questo account.</p>
      ${installNote()}
      <div class="actions"><button class="btn ghost" id="back">Torna all’inizio</button></div>
      <p class="note center"><button class="link" id="logout">Esci</button></p>`;
    document.getElementById('back').onclick = goHome;
    document.getElementById('logout').onclick = async () => {
      await store.flush?.();
      const left = store.pending?.() ?? 0;
      if (left && !confirm(`${plural(left, 'risposta non è stata inviata', 'risposte non sono state inviate')} (niente connessione). Se esci, le perdi. Vuoi uscire lo stesso?`)) return;
      store.close?.();
      await api.logout(s.token).catch(() => {});
      session.clear();
      clearProgress();
      authLost = false;
      await reloadProgress();
      goHome();
    };
    bindFooter();
    return;
  }
  const signup = state.mode === 'signup';
  const fromLanding = state.from === 'landing';
  app.innerHTML = `${header()}
    <div class="back"><button class="link" id="authback">← ${fromLanding ? 'Indietro' : DAILY}</button></div>
    <h1>${first ? 'Benvenuto' : 'Il tuo account'}</h1>
    <p class="sub">Con un account, i progressi ti seguono dal telefono al computer.</p>
    <nav class="tabs" role="tablist">
      <button role="tab" data-mode="login" aria-selected="${!signup}">Accedi</button>
      <button role="tab" data-mode="signup" aria-selected="${signup}">Crea un account</button>
    </nav>
    <form class="form" id="auth" novalidate>
      <label>Indirizzo e-mail<input type="email" id="email" autocomplete="email" inputmode="email" required></label>
      <label>Password<input type="password" id="pw" autocomplete="${signup ? 'new-password' : 'current-password'}" minlength="8" required></label>
      ${signup ? '<label>Ripeti la password<input type="password" id="pw2" autocomplete="new-password" minlength="8" required></label>' : ''}
      <p class="err" id="err" role="alert"></p>
      <button class="btn" type="submit">${signup ? 'Crea il mio account' : 'Accedi'}</button>
    </form>
    ${signup ? '<p class="note">Non ti mandiamo nessuna e-mail e non c’è un recupero automatico: tieni da parte la password.</p>' : ''}
    <p class="note center"><button class="link" id="skip">${first ? 'Continua senza account' : 'Torna all’inizio'}</button> · <button class="link" data-about>scopri Pesto</button></p>
    ${first ? '<p class="note center">Senza account, i progressi restano su questo dispositivo.</p>' : ''}`;
  app.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { state = {...state, mode: b.dataset.mode}; render(); });
  document.getElementById('skip').onclick = () => { markWelcomed(); goHome(); };
  document.getElementById('authback').onclick = () => {
    if (fromLanding) { state = {view: 'landing', track: state.track, from: 'home'}; render(); window.scrollTo(0, 0); }
    else goHome();
  };
  bindFooter();
  document.getElementById('auth').onsubmit = async e => {
    e.preventDefault();
    const err = document.getElementById('err');
    const btn = e.target.querySelector('button[type=submit]');
    const email = document.getElementById('email').value.trim();
    const pw = document.getElementById('pw').value;
    if (signup && pw !== document.getElementById('pw2').value) { err.textContent = AUTH_ERR.mismatch; return; }
    btn.disabled = true;
    err.textContent = '';
    try {
      const r = signup ? await api.signup(email, pw) : await api.login(email, pw);
      adoptOwner(r.email);
      session.set(r);
      markWelcomed();
      authLost = false;
      app.innerHTML = `${header()}<p class="sub">Carico i tuoi progressi…</p>`;
      await reloadProgress();
      goHome();
    } catch (x) {
      err.textContent = AUTH_ERR[x?.code] ?? 'Il server non ha risposto. Riprova fra un attimo.';
      btn.disabled = false;
    }
  };
}

// ---------- pagina di presentazione, per chi non ha ancora un account ----------
let demoAt = 0;
const fmt = n => n.toLocaleString('it-IT').replace(/[\u202f.]/g, '\u00a0');
// Una domanda per sezione: grammatica a scelta, una parola, una domanda sul testo A1 più corto, cultura.
function demoIds() {
  const g = banks.grammatica.questions.find(q => q.type === 'escolha' && (q.level === 'A2' || q.level === 'B1'));
  const v = banks.vocab.questions[0];
  const t = banks.testi.texts.filter(x => x.level === 'A1').sort((a, b) => a.body.length - b.body.length)[0];
  const c = banks.cultura.questions.find(q => q.kind === 'leggenda') ?? banks.cultura.questions[0];
  return [g, v, t && t.questions[0], c].filter(Boolean).map(q => q.id);
}
function renderLanding() {
  const g = banks.grammatica.questions, v = banks.vocab.questions, t = banks.testi.texts, c = banks.cultura.questions;
  const rules = new Set(g.map(q => q.point).filter(Boolean)).size;
  app.innerHTML = `
    <header class="hero">
      <p class="brand big">Pesto</p>
      <p class="tag">l’italiano vero, ogni giorno</p>
      <h1 class="pitch">L’italiano che non si indovina,<br> un quarto d’ora al giorno.</h1>
      <p class="sub">Chi parla portoghese capisce già metà dell’italiano, e proprio per questo non lo parla. Qui niente domande ovvie: le trappole della grammatica, le parole che non somigliano a niente, testi veri da leggere e ascoltare. Per viaggiare, seguire un telegiornale, aprire un romanzo.</p>
      <div class="cta"><button class="btn" data-go="signup">Comincia gratis</button><button class="btn ghost" data-go="login">Ho già un account</button></div>
    </header>
    <section class="taste"><h2 class="doors-title">Prova</h2><div id="demo"></div></section>
    <section class="pillars">
      <article><h3>Grammatica</h3><p class="n">${fmt(g.length)}</p><p>domande su ${fmt(rules)} regole, dalle basi al C1: articoli, <i>ci</i> e <i>ne</i>, pronomi, congiuntivo. Ogni errore apre la sua scheda.</p></article>
      <article><h3>Parole</h3><p class="n">${fmt(v.length)}</p><p>parole del parlato e dei telegiornali, scelte fra quelle che un brasiliano non indovina: falsi amici, modi di dire, <i>mica</i> e <i>magari</i>.</p></article>
      <article><h3>Testi</h3><p class="n">${fmt(t.length)}</p><p>dialoghi di viaggio, notizie, racconti di Pirandello e Svevo, da leggere e ascoltare con la voce del telefono.</p></article>
      <article><h3>Cultura</h3><p class="n">${fmt(c.length)}</p><p>domande per ragionare, non per recitare: tavola, dialetti, gesti, storia. Vero o leggenda?</p></article>
    </section>
    <section class="how"><h2 class="doors-title">Come funziona</h2>
      <ol class="steps">
        <li><b>Ogni giorno, quindici domande</b>: un testo da leggere e ascoltare, poi grammatica, parole e cultura, al tuo livello.</li>
        <li><b>Quello che sbagli torna</b>: dopo tre giorni una domanda gemella sulla stessa regola, poi a intervalli sempre più lunghi, finché non è tuo.</li>
        <li><b>Vuoi fare di più?</b> Continua al tuo ritmo, per sezione o per tema.</li>
      </ol>
    </section>
    <ul class="perks"><li>Gratis, senza pubblicità</li><li>Si installa sul telefono e funziona senza connessione</li><li>I progressi ti seguono su tutti i dispositivi</li></ul>
    <div class="cta center"><button class="btn" data-go="signup">Crea il mio account</button></div>
    <p class="note center"><button class="link" id="skip">Prova senza account</button>: i progressi restano su questo dispositivo.</p>`;
  app.querySelectorAll('[data-go]').forEach(b => b.onclick = () => goAccount(b.dataset.go, 'landing'));
  document.getElementById('skip').onclick = () => { markWelcomed(); goHome(); };
  renderDemo();
}
function renderDemo(picked) {
  const box = document.getElementById('demo');
  const ids = demoIds();
  const q = byId[ids[demoAt % (ids.length || 1)]];
  if (!box || !q) return;
  const t = trackOf(q);
  const cue = q.type === 'culture' ? CUE[q.kind] : ASK[q.type];
  const done = picked !== undefined;
  const ok = done && picked === q.answers[0];
  box.innerHTML = `<div class="demo">
    <p class="ask">${TRACKS[t]}${q.level ? ' · ' + esc(q.level) : ''}</p>
    ${q.type === 'testo' ? textBox(textById[q.textId], true) : ''}
    <p class="cue">${esc(cue)}</p>
    <div class="prompt${q.type === 'culture' || q.type === 'testo' ? ' long' : ''}" lang="it">${promptHtml(q)}</div>
    <div class="opts">${optionsOf(q).map(o => `<button class="${!done ? '' : o === q.answers[0] ? 'right' : o === picked ? 'wrong' : 'off'}" data-demo="${esc(o)}"${done ? ' disabled' : ''}>${esc(o)}</button>`).join('')}</div>
    ${done ? `<div class="fb"><p><b>${ok ? 'Giusto.' : 'Sbagliato.'}</b> ${q.type === 'sens' ? `<i>${esc(q.word)}</i>: ` : ''}${esc(q.explanation)}</p></div>
      <div class="actions"><button class="btn ghost" id="demo-next">Un’altra domanda</button></div>` : ''}
  </div>`;
  box.querySelectorAll('[data-demo]').forEach(b => b.onclick = () => renderDemo(b.dataset.demo));
  bindVoce();
  const nx = document.getElementById('demo-next');
  if (nx) nx.onclick = () => { demoAt++; renderDemo(); };
}

// ---------- inizio ----------
const dailyItems = () => buildMix(
  {testi: banks.testi.texts, grammatica: banks.grammatica.questions, vocab: banks.vocab.questions, cultura: banks.cultura.questions},
  progress, todayLocal(), Math.random, {testi: drawOpts('testi'), grammatica: drawOpts('grammatica'), vocab: drawOpts('vocab')});
function startDaily() {
  startQuiz(DAILY, dailyItems());
}
function renderHome() {
  if (!level) return renderLevelChoice(true);
  const {text: mixText, review} = mixSummary(dailyItems(), progress);
  app.innerHTML = `${header()}
    <section class="daily">
      <div><strong>${DAILY}</strong>
        <span>${mixText}${review ? ` — ${review} da ripassare` : ''}</span></div>
      <button class="btn" id="go-daily">Comincia</button>
    </section>
    ${tallyHtml()}
    ${dbNote()}
    <h2 class="doors-title">Continua al mio ritmo</h2>
    ${doors()}
    <p class="note center">${levelNote()}</p>
    ${accountNote()}
    ${installNote()}`;
  bindDoors();
  bindFooter();
  document.getElementById('level').onclick = () => renderLevelChoice(false);
  document.getElementById('go-daily').onclick = startDaily;
}

// Pagina della sezione Testi: un altro testo, e l'elenco per livello.
function textStatus(t) {
  const ps = t.questions.map(q => progress[q.id]);
  if (ps.every(p => !p)) return {label: 'da leggere', width: 0};
  const done = ps.filter(p => p?.done).length;
  if (done === ps.length) return {label: 'letto', width: 100};
  return {label: ps.some(p => p && !p.done) ? 'da rileggere' : 'cominciato', width: Math.round(100 * done / ps.length)};
}
const tabs = track => `<nav role="tablist">${Object.entries(TRACKS).map(([k, v]) => `<button role="tab" data-track="${k}" aria-selected="${k === track}">${v}</button>`).join('')}</nav>`;
function renderTesti(intro) {
  const texts = banks.testi.texts;
  const next = buildTesto(texts, progress, todayLocal(), drawOpts('testi'));
  const nextText = next.length ? textById[next[0].textId] : null;
  const read = texts.filter(t => textStatus(t).label === 'letto').length;
  const byLevel = LEVELS.map(l => [l, texts.filter(t => t.level === l)]).filter(([, ts]) => ts.length);
  app.innerHTML = `${header()}
    <div class="back"><button class="link" id="home">← ${DAILY}</button></div>
    ${tabs('testi')}
    <p class="sub">${intro}</p>
    ${nextText ? `<section class="daily">
      <div><strong>${isStarted(nextText, progress) ? 'Da finire' : 'Un altro testo'}</strong><span>${esc(nextText.title)} · ${esc(nextText.level)}</span></div>
      <button class="btn" id="go-more">${isStarted(nextText, progress) ? 'Riprendi' : 'Comincia'}</button>
    </section>` : !texts.length ? '<p class="sub">I testi arrivano presto.</p>' : read === texts.length ? '<p class="sub">Hai letto tutto: scegli un testo da rileggere.</p>' : '<p class="sub">Per oggi niente testi nuovi: quelli da rileggere tornano fra qualche giorno.</p>'}
    ${dbNote()}
    <p class="note center">${plural(read, 'testo letto', 'testi letti')} su ${texts.length} · ${levelNote()}</p>
    ${texts.length ? `<details class="explore"><summary>Tutti i testi</summary>${byLevel.map(([l, ts]) => `<h3 class="family">${l}</h3><ul class="topics">${ts.map(t => {
      const s = textStatus(t);
      return `<li><button class="topic" data-text="${esc(t.id)}"><span>${esc(t.title)}</span><small>${esc(KIND[t.kind] ?? '')} · ${s.label}</small><span class="bar"><i style="width:${s.width}%"></i></span></button></li>`;
    }).join('')}</ul>`).join('')}</details>` : ''}`;
  document.getElementById('home').onclick = goHome;
  app.querySelectorAll('[data-track]').forEach(b => b.onclick = () => goSection(b.dataset.track));
  document.getElementById('level').onclick = () => renderLevelChoice(false);
  const go = document.getElementById('go-more');
  if (go) go.onclick = () => startQuiz(TRACKS.testi, next);
  app.querySelectorAll('[data-text]').forEach(b => b.onclick = () => {
    const t = textById[b.dataset.text];
    startQuiz(t.title, testQuestions([t]));
  });
}

// Pagina di una sezione: altre 15 domande di questa sezione, ed esplorazione per tema.
function renderSection() {
  if (!level) return renderLevelChoice(true);
  const track = state.track;
  const intro = {
    vocab: 'Parole del parlato, dei viaggi e dei telegiornali, da capire nella loro frase.',
    grammatica: 'Dalle basi alle sfumature: le regole dove il portoghese inganna.',
    cultura: 'Tavola, dialetti, gesti, storia: domande per ragionare, non per recitare.',
    testi: 'Dialoghi, notizie, racconti: leggi, ascolta, rispondi.',
  }[track];
  if (track === 'testi') return renderTesti(intro);
  const qs = banks[track].questions;
  const today = todayLocal();
  const culture = track === 'cultura';
  const known = qs.filter(q => progress[q.id]);
  const done = known.filter(q => progress[q.id].seen > 0).length;   // gemelle in programma non contano ancora
  let line;
  if (culture) {
    const left = qs.length - done;
    line = left ? plural(Math.min(N, left), 'scoperta', 'scoperte') : 'Hai visto tutto: tornano le più vecchie';
  } else {
    // Conta num sorteio de verdade, para a frase dizer o que o treino traz.
    const sample = buildDaily(qs, progress, today, N, Math.random, drawOpts(track));
    const seenIn = sample.filter(q => progress[q.id]?.seen > 0);
    const fresh = sample.length - seenIn.length;
    const review = seenIn.filter(q => progress[q.id].due <= today).length;
    const [one, many, newOne, newMany] = track === 'vocab'
      ? ['parola', 'parole', 'parola nuova', 'parole nuove']
      : ['domanda', 'domande', 'domanda nuova', 'domande nuove'];
    line = review
      ? `${plural(review, `${one} da ripassare`, `${many} da ripassare`)}${fresh ? ` e ${plural(fresh, newOne.split(' ')[1], newMany.split(' ')[1])}` : ''}`
      : fresh ? plural(fresh, newOne, newMany) : 'Ripasso libero';
  }
  const unit = {vocab: ['parola vista', 'parole viste'], grammatica: ['domanda fatta', 'domande fatte'], cultura: ['domanda vista', 'domande viste']}[track];
  const open = allowedLevels(banks.grammatica.questions, progress, level);
  const next = LEVELS.find(l => !open.has(l));
  const lockNote = track === 'grammatica' && next ? ` · le domande ${next} si apriranno quando avrai visto il 70% delle altre` : '';
  const key = culture ? 'family' : 'topic';
  const st = topicStats(qs, progress, key);
  const row = t => {
    const s = st[t.id] || {total: 0, seen: 0, pct: null, mastered: 0};
    if (!s.total) return '';
    const label = culture ? `${s.seen}/${s.total} viste`
      : s.pct === null ? `${s.total} ${track === 'vocab' ? 'parole' : 'domande'}` : `${s.seen}/${s.total} viste${s.mastered ? ` · ${s.mastered} imparate` : ''} · ${s.pct}% giuste`;
    const pct = n => Math.round(100 * n / s.total);
    return `<li><button class="topic" data-id="${esc(t.id)}"><span>${esc(t.label)}</span><small>${esc(label)}</small>
      <span class="bar">${culture ? '' : `<i class="seen" style="width:${pct(s.seen)}%"></i>`}<i style="width:${pct(culture ? s.seen : s.mastered)}%"></i></span></button></li>`;
  };
  const themes = culture ? banks.cultura.families : banks[track].topics;
  const groups = banks[track].groups;
  const byTopic = Object.fromEntries(themes.map(t => [t.id, t]));
  const items = groups
    ? groups.map(g => `<h3 class="family">${esc(g.label)}</h3><ul class="topics">${g.topics.map(id => byTopic[id] ? row(byTopic[id]) : '').join('')}</ul>`).join('')
    : `<ul class="topics">${themes.map(row).join('')}</ul>`;
  app.innerHTML = `${header()}
    <div class="back"><button class="link" id="home">← ${DAILY}</button></div>
    ${tabs(track)}
    <p class="sub">${intro}</p>
    ${qs.length ? `<section class="daily">
      <div><strong>Altre ${N} domande</strong><span>${line}</span></div>
      <button class="btn" id="go-more">Comincia</button>
    </section>` : '<p class="sub">Le domande arrivano presto.</p>'}
    ${dbNote()}
    <p class="note center">${plural(done, unit[0], unit[1])} su ${qs.length}${culture ? '' : ` · ${levelNote()}${lockNote}`}</p>
    ${qs.length ? `<details class="explore"><summary>Esplora per tema</summary>${items}</details>` : ''}`;
  document.getElementById('home').onclick = goHome;
  app.querySelectorAll('[data-track]').forEach(b => b.onclick = () => goSection(b.dataset.track));
  const lv = document.getElementById('level');
  if (lv) lv.onclick = () => renderLevelChoice(false);
  const draw = list => culture ? buildCulture(list, progress, N) : buildDaily(list, progress, today, N, Math.random, drawOpts(track));
  const go = document.getElementById('go-more');
  if (go) go.onclick = () => startQuiz(TRACKS[track], draw(qs));
  app.querySelectorAll('.topic[data-id]').forEach(b => b.onclick = () => {
    const t = themes.find(x => x.id === b.dataset.id);
    startQuiz(t.label, culture ? buildCulture(qs.filter(q => q.family === t.id), progress, N)
      : buildTopic(qs, progress, t.id, today, N, Math.random, 'topic', drawOpts(track)));
  });
}

function startQuiz(title, qs) {
  if (!qs.length) return;
  state = {view: 'quiz', track: state.track, from: state.view === 'section' ? state.track : 'home', title, ids: qs.map(q => q.id), i: 0, results: [], draft: ''};
  render();
  window.scrollTo(0, 0);
}

// Il testo sopra la domanda: aperto alla prima domanda di quel testo, poi chiuso (si riapre).
const paragraphs = s => String(s).split(/\n{2,}/).map(p => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('');
function credit(t) {
  if (t.own || !t.source) return '';
  const s = t.source;
  return `<p class="credit">${esc(s.author)}, <i>${esc(s.work)}</i> (${esc(s.year)}) · <a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.license)}</a></p>`;
}
function textBox(t, open) {
  if (!t) return '';
  return `<details class="testo"${open ? ' open' : ''}><summary>${open ? esc(KIND[t.kind] ?? 'Testo') : 'Rileggi il testo'}</summary>
    <h3>${esc(t.title)}</h3>
    ${sayButtons(`${t.title}. ${t.body}`)}
    <div class="corpo" lang="it">${paragraphs(t.body)}</div>
    ${t.glossa ? `<p class="meta">${esc(t.glossa)}</p>` : ''}
    ${credit(t)}
  </details>`;
}

function renderQuiz() {
  const q = byId[state.ids[state.i]];
  if (!q) { state.i++; return state.i >= state.ids.length ? finish() : renderQuiz(); }
  const res = state.results[state.i];
  const total = state.ids.length;
  const t = trackOf(q);
  const topic = q.type === 'sens' ? bandLabel(q.band) : q.type === 'culture' ? familyLabel(q.family)
    : q.type === 'testo' ? '' : banks.grammatica.topics.find(x => x.id === q.topic)?.label ?? '';
  const block = state.title === DAILY ? ` · ${TRACKS[t]}` : '';
  const firstOfText = q.type === 'testo' && byId[state.ids[state.i - 1]]?.textId !== q.textId;
  const choice = ['escolha', 'erro', 'sens', 'culture', 'testo'].includes(q.type);
  let body;
  if (choice) {
    body = `<div class="opts">${optionsOf(q, res).map(o => {
      let cls = '';
      if (res) cls = check(q, o).ok ? 'right' : o === res.given ? 'wrong' : 'off';
      return `<button data-opt="${esc(o)}" class="${cls}" ${res ? 'disabled' : ''}>${esc(o)}</button>`;
    }).join('')}</div>
    ${OPTS_PT[q.type] && res && q.optionsPt ? `<button class="tr" id="opts-pt" aria-expanded="false">${EYE}<span>${OPTS_PT[q.type]}</span></button>` : ''}
    ${q.type === 'sens' && !res ? '<div class="actions"><button class="btn ghost" id="known">La conosco già</button></div>' : ''}`;
  } else {
    const attrs = `autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" lang="it" ${res ? 'disabled' : ''}`;
    const value = res ? res.given : state.draft;
    const field = q.type === 'transforma'
      ? `<textarea id="ans" ${attrs}>${esc(value)}</textarea>`
      : `<input id="ans" type="text" ${attrs} value="${esc(value)}">`;
    body = `${field}
      ${res ? '' : `<div class="keys">${KEYS.map(k => `<button data-key="${k}" tabindex="-1">${k}</button>`).join('')}</div>
      <div class="actions"><button class="btn" id="answer">Conferma</button><button class="btn ghost" id="skip">Non lo so</button></div>`}`;
  }
  const context = q.type === 'sens' ? vocabContext(q, res) : null;
  app.innerHTML = `
    <div class="top"><span>${esc(state.title)}${block} · ${state.i + 1}/${total}</span><button id="quit">Esci</button></div>
    <div class="progress"><i style="width:${100 * (state.i + (res ? 1 : 0)) / total}%"></i></div>
    <article>
      ${topic || q.level ? `<div class="ask">${esc(topic)}${topic && q.level ? ' · ' : ''}${esc(q.level ?? '')}</div>` : ''}
      ${q.type === 'testo' ? textBox(textById[q.textId], firstOfText) : ''}
      <p class="cue">${q.type === 'culture' ? CUE[q.kind] : q.type === 'testo' ? 'Rispondi' : ASK[q.type]}</p>
      ${q.instruction ? `<p class="instr">${esc(q.instruction)}</p>` : ''}
      ${HINT[q.type] && !res ? `<p class="hint">${HINT[q.type]}</p>` : ''}
      <p class="prompt${q.type === 'culture' || q.type === 'testo' ? ' long' : ''}" lang="it">${promptHtml(q, res)}</p>
      ${context ? sayButtons(context.before + context.word + context.after) : ''}
      ${body}
      ${res ? feedback(q, res) : ''}
    </article>`;
  bindQuiz(q, res);
  bindVoce();
}

const ruleLabel = q => (banks.grammatica.fiches[q.point]?.tables ? 'Vedi la regola e la tabella' : 'Vedi la regola');

function feedback(q, res) {
  const free = q.type === 'lacuna' || q.type === 'transforma';
  const head = res.known ? 'Parola conosciuta: non tornerà prima di sei mesi.' : res.ok ? (res.overruled ? 'Contata come giusta.' : 'Giusto.') : (res.accentOnly ? 'Quasi: è sbagliato solo l’accento.' : 'Sbagliato.');
  const actions = `<div class="actions">
      <button class="btn" id="next">${state.i + 1 < state.ids.length ? 'Avanti' : 'Vedi il risultato'}</button>
      ${!res.ok && free && res.given.trim() && res.before !== undefined ? '<button class="btn ghost" id="overrule">Conta come giusta</button>' : ''}
      ${res.known ? '<button class="btn ghost" id="unknown">Annulla</button>' : ''}
    </div>`;
  if (q.type === 'sens') {
    return `<div class="fb ${res.ok ? 'ok' : 'bad'}" role="status">
      <h3>${head}</h3>
      <p><b>${esc(q.word)}</b>, <span class="pos">${esc(q.pos)}</span> — ${esc(q.explanation)}</p>
      ${q.synonym ? `<p class="meta"><i>sin.</i> ${esc(q.synonym)}</p>` : ''}
      ${q.translation ? `<button class="tr" id="tr" aria-expanded="false">${EYE}<span>Vedi la traduzione</span></button>` : ''}
    </div>${actions}`;
  }
  if (q.type === 'culture' || q.type === 'testo') {
    return `<div class="fb ${res.ok ? 'ok' : 'bad'}" role="status">
      <h3>${res.ok ? 'Giusto.' : 'Sbagliato.'}</h3>
      ${res.ok ? '' : `<div class="ans">${esc(q.answers[0])}</div>`}
      ${q.type === 'culture' ? '<h4 class="saviez">Lo sapevi?</h4>' : ''}
      <p class="spiega">${esc(q.explanation)}</p>
    </div>${actions}`;
  }
  const expected = q.type === 'erro' ? `Pezzo sbagliato: ${esc(q.answers[0])}` : esc(q.answers[0]);
  const others = free && q.answers.length > 1 ? `<p class="meta">Va bene anche: ${q.answers.slice(1).map(esc).join(' · ')}</p>` : '';
  return `<div class="fb ${res.ok ? 'ok' : 'bad'}" role="status">
      <h3>${head}</h3>
      ${res.ok && !res.overruled ? '' : `<div class="ans">${expected}</div>`}
      ${others}
      <p>${esc(q.explanation)}</p>
      ${banks.grammatica.fiches?.[q.point] ? `<button class="tr" id="rule" aria-expanded="false">${BOOK}<span>${ruleLabel(q)}</span></button><div id="fiche"></div>` : ''}
    </div>${actions}`;
}

function bindQuiz(q, res) {
  document.getElementById('quit').onclick = leaveQuiz;
  if (res) {
    const next = document.getElementById('next');
    next.onclick = goNext;
    next.focus({preventScroll: true});
    const tr = document.getElementById('tr');
    if (tr) tr.onclick = () => {
      // La traduzione entra nella pagina solo al clic.
      tr.querySelector('span').innerHTML = `<span class="tr-text" lang="pt-BR">${esc(q.translation)}</span>`;
      tr.setAttribute('aria-expanded', 'true');
      tr.disabled = true;
      next.focus({preventScroll: true});
    };
    const op = document.getElementById('opts-pt');
    if (op) op.onclick = () => {
      const open = op.getAttribute('aria-expanded') === 'true';
      app.querySelectorAll('.opts .pt, .frase-pt').forEach(x => x.remove());
      const under = (sel, text) => { if (!open && text) app.querySelector(sel)?.insertAdjacentHTML('afterend', `<p class="frase-pt" lang="pt-BR">${esc(text).replace(/\n/g, '<br>')}</p>`); };
      under('.prompt', q.type === 'culture' ? q.promptPt : vocabContext(q, res).pt);
      under('.spiega', q.explanationPt);
      if (!open) app.querySelectorAll('[data-opt]').forEach(b => b.insertAdjacentHTML('beforeend', `<span class="pt" lang="pt-BR">${esc(optionPt(q, b.dataset.opt))}</span>`));
      op.setAttribute('aria-expanded', String(!open));
      op.querySelector('span').textContent = open ? OPTS_PT[q.type] : 'Nascondi la traduzione';
    };
    const rule = document.getElementById('rule');
    if (rule) rule.onclick = () => {
      const open = rule.getAttribute('aria-expanded') === 'true';
      document.getElementById('fiche').innerHTML = open ? '' : ficheHtml(banks.grammatica.fiches[q.point], q.point, banks.grammatica.points, banks.grammatica.tables);
      rule.setAttribute('aria-expanded', String(!open));
      rule.querySelector('span').textContent = open ? ruleLabel(q) : 'Nascondi la regola';
    };
    const un = document.getElementById('unknown');
    if (un) un.onclick = () => {
      // Torna allo stato di prima; una parola nuova resta da ripassare oggi.
      const p = res.before ?? {streak: 0, due: todayLocal(), seen: 0, right: 0, mastered: false};
      progress[q.id] = p;
      store.put(q.id, p);
      state.results[state.i] = undefined;
      render();
    };
    const ov = document.getElementById('overrule');
    if (ov) ov.onclick = () => {
      const p = record(res.before ?? undefined, true, todayLocal());
      progress[q.id] = p;
      store.put(q.id, p);
      Object.assign(res, {ok: true, overruled: true});
      render();
    };
    return;
  }
  app.querySelectorAll('[data-opt]').forEach(b => b.onclick = () => answer(q, b.dataset.opt));
  const kn = document.getElementById('known');
  if (kn) kn.onclick = () => {
    const before = progress[q.id];
    const p = markKnown(before, todayLocal());
    progress[q.id] = p;
    store.put(q.id, p);
    state.results[state.i] = {id: q.id, given: q.answers[0], ok: true, known: true, before: before ?? null};
    render();
  };
  const field = document.getElementById('ans');
  if (!field) return;
  field.focus();
  const submit = () => { if (field.value.trim()) answer(q, field.value); else field.focus(); };
  field.oninput = () => { state.draft = field.value; };
  field.onkeydown = e => {
    if (e.key === 'Enter' && !e.repeat && (q.type === 'lacuna' || e.ctrlKey || e.metaKey)) { e.preventDefault(); submit(); }
  };
  document.getElementById('answer').onclick = submit;
  document.getElementById('skip').onclick = () => answer(q, '');
  app.querySelectorAll('[data-key]').forEach(b => {
    b.onmousedown = e => e.preventDefault();
    b.onclick = () => {
      const s = field.selectionStart ?? field.value.length, e = field.selectionEnd ?? s;
      field.value = field.value.slice(0, s) + b.dataset.key + field.value.slice(e);
      field.selectionStart = field.selectionEnd = s + 1;
      state.draft = field.value;
      field.focus();
    };
  });
}

function answer(q, given) {
  const r = check(q, given);
  const before = progress[q.id];
  const today = todayLocal();
  const save = p => { progress[q.id] = p; store.put(q.id, p); };
  if (q.type === 'culture' || q.type === 'testo') {
    // Cultura: non torna. Testo: giusta = chiusa; sbagliata = torna fra 3 giorni con il testo.
    save(q.type === 'culture' ? recordCulture(before, r.ok, today) : recordTesto(before, r.ok, today));
    state.results[state.i] = {id: q.id, given, ok: r.ok, before: before ?? null};
    return render();
  }
  // Grammatica: sbagliata → fra 3 giorni un'altra domanda della stessa regola; questa torna fra una settimana.
  const twin = !r.ok && trackOf(q) === 'grammatica' ? pickTwin(banks.grammatica.questions, progress, q, today) : null;
  save(record(before, r.ok, today, twin ? 7 : RETRY));
  if (twin) {
    const t = scheduleTwin(progress[twin.id], today, q.id);
    progress[twin.id] = t;
    store.put(twin.id, t);
  }
  state.results[state.i] = {id: q.id, given, ok: r.ok, accentOnly: r.accentOnly, before: before ?? null, twin: twin?.id};
  state.draft = '';
  render();
}

function goNext() {
  voce.stop();
  state.i++;
  if (state.i >= state.ids.length) return finish();
  render();
  window.scrollTo(0, 0);
}

function finish() {
  state.view = 'done';
  render();
  window.scrollTo(0, 0);
}

function leaveQuiz() {
  voce.stop();
  if (state.from && state.from !== 'home' && TRACKS[state.from]) goSection(state.from);
  else goHome();
}

function renderDone() {
  const res = state.results.filter(Boolean);
  const right = res.filter(r => r.ok).length;
  const wrong = res.filter(r => !r.ok).map(r => [byId[r.id], r]).filter(([q]) => q);
  const tracks = new Set(wrong.map(([q]) => trackOf(q)));
  const notes = [];
  if (tracks.has('grammatica')) notes.push('Per ogni errore di grammatica, fra tre giorni ti aspetta un’altra domanda sulla stessa regola; questa tornerà fra una settimana.');
  if (tracks.has('vocab')) notes.push('Le parole sbagliate torneranno fra tre giorni, in un’altra frase.');
  if (tracks.has('testi')) notes.push('Il testo tornerà fra tre giorni con le domande sbagliate.');
  const {steps, learned} = lessonSteps(res, progress);
  const gains = [learned && `${plural(learned, 'cosa imparata', 'cose imparate')}`, steps && `${plural(steps, 'cosa', 'cose')} in cammino: un passo in più verso «imparata»`].filter(Boolean).join(' · ');
  const reviewable = wrong.filter(([q]) => q.type !== 'culture');
  app.innerHTML = `${header()}
    <h1>${esc(state.title)}</h1>
    <div class="score">${right}/${res.length}</div>
    ${gains ? `<p class="gains">${gains}</p>` : ''}
    <p class="sub">${wrong.length ? notes.join(' ') || 'La cultura non si ripassa: le domande sbagliate non torneranno per un bel po’.' : 'Nessun errore, bravo!'}</p>
    ${reviewable.length ? `<h2>Da rivedere</h2><ul class="review">${reviewable.map(([q, r]) => q.type === 'sens'
      ? `<li><div><b>${esc(q.word)}</b>, <i>${esc(q.pos)}</i></div><div class="a">${esc(q.answers[0])}</div><div class="meta" lang="it">${promptHtml(q, r)}</div></li>`
      : `<li><div lang="it">${promptHtml(q, r)}</div><div class="a">${q.type === 'erro' ? 'Pezzo sbagliato: ' : ''}${esc(q.answers[0])}</div><div class="meta">${esc(q.explanation)}</div></li>`).join('')}</ul>` : ''}
    <h2 class="doors-title">Continua al mio ritmo</h2>
    ${doors()}
    <div class="actions"><button class="btn ghost" id="home">Torna all’inizio</button></div>`;
  bindDoors();
  document.getElementById('home').onclick = goHome;
}

function render() {
  if (state.view === 'quiz') renderQuiz();
  else if (state.view === 'done') renderDone();
  else if (state.view === 'section') renderSection();
  else if (state.view === 'landing' && CLOUD) renderLanding();
  else if (state.view === 'account' && CLOUD) renderAccount();
  else renderHome();
}

document.addEventListener('keydown', e => {
  const busy = e.target.closest?.('button, input, textarea, a, select, summary');
  if (e.key === 'Enter' && !e.repeat && state.view === 'quiz' && state.results[state.i] && !busy) {
    e.preventDefault();
    goNext();
  }
});

// ---------- avvio ----------
async function load(url, empty) {
  try {
    const r = await fetch(url);
    if (!r.ok) throw new Error(url);
    return await r.json();
  } catch (e) {
    if (empty) return empty;
    throw e;
  }
}

async function start() {
  try {
    const [g, v, c, t] = await Promise.all([load('data/questions.json'), load('data/vocab.json', {topics: [], questions: []}),
      load('data/cultura.json', {families: [], questions: []}), load('data/testi.json', {texts: []})]);
    banks.grammatica = g;
    banks.vocab = v;
    banks.cultura = c;
    banks.testi = {...t, questions: testQuestions(t.texts)};
  } catch {
    app.innerHTML = `${header()}<p class="sub">Non riesco a caricare le domande. Ricarica la pagina.</p>`;
    return;
  }
  textById = Object.fromEntries(banks.testi.texts.map(t => [t.id, t]));
  byId = Object.fromEntries([...banks.grammatica.questions, ...banks.vocab.questions, ...banks.cultura.questions, ...banks.testi.questions].map(q => [q.id, q]));
  app.innerHTML = `${header()}<p class="sub">Carico i tuoi progressi…</p>`;
  // Niente viene salvato prima che i progressi salvati siano letti.
  await reloadProgress();
  state = {view: 'home', track: savedTrack(), from: 'home'};
  if (CLOUD && !session.get() && !welcomed()) state = {view: 'landing', track: state.track, from: 'home'};
  render();
}

if (CLOUD) {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  addEventListener('online', () => { store?.flush?.().then(() => { if (warn && !store.pending?.()) { warn = false; if (state.view === 'home') render(); } }); });
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; if (['home', 'account'].includes(state.view)) render(); });
}
start();
