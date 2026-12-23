import {check} from './check.js';
import {markKnown, record, recordCulture, respace, RETRY, scheduleTwin, todayLocal} from './srs.js';
import {allowedLevels, buildCulture, buildDaily, buildMix, buildTopic, MIX, mixFor, pickTwin, topicStats} from './session.js';
import {openStore} from './store.js';
import {CLOUD, SITE_URL} from './config.js';
import {cloudApi} from './cloud.js';
import {adoptOwner, clearProgress, importProgress, session} from './account.js';
import {ficheHtml} from './fiche.js';
import {pickContext, optionOrder} from './vocab.js';
import {lessonSteps, tally} from './progres.js';

const app = document.getElementById('app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const ASK = {lacuna: 'Complétez', escolha: 'Choisissez la bonne réponse', erro: 'Où est l’erreur ?', transforma: 'Réécrivez la phrase', sens: 'Que signifie ce mot ici ?'};
const KEYS = ['é', 'è', 'ê', 'à', 'â', 'ù', 'û', 'ç', 'î', 'ï', 'ô', 'œ', 'ë'];
const TRACKS = {grammaire: 'Grammaire', vocab: 'Vocabulaire', culture: 'Culture'};
// Culture : a instrução depende do tipo de pergunta.
const CUE = {lire: 'Lisez, puis répondez', deduire: 'Déduisez', legende: 'Vrai ou légende ?'};
const HINT = {erro: 'Touchez le passage fautif.'};
const EYE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
const BOOK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M4 21.5V5.5M8 7h8"/></svg>';
const N = 15;

const banks = {grammaire: {topics: [], questions: []}, vocab: {topics: [], questions: []}, culture: {families: [], questions: []}};
let byId = {};
let progress = {};
let store = null;
let warn = false;
let state = {view: 'home', track: 'grammaire', from: 'home'};
let pending = null;   // estado recebido do claude.hot enquanto o carregamento não termina

const hot = window.claude?.hot;
hot?.snapshot?.(() => pending ?? state);

const plural = (n, one, many) => `${n} ${n > 1 ? many : one}`;
const header = () => `<header><p class="brand">Dalfine</p><p class="tag">exercices de langue</p></header>`;
const topicsOf = track => banks[track].topics;
const trackOf = q => (q.track === 'vocab' || q.track === 'culture' ? q.track : 'grammaire');
const familyLabel = id => banks.culture.families.find(f => f.id === id)?.label ?? '';
const bandLabel = id => banks.vocab.bands?.find(b => b.id === id)?.label ?? '';

function rememberTrack(t) {
  try { localStorage.setItem('dalfine-track', t); } catch { /* sans stockage */ }
}
function savedTrack() {
  try { const t = localStorage.getItem('dalfine-track'); return TRACKS[t] ? t : 'grammaire'; } catch { return 'grammaire'; }
}

// Contexte affiché : fixé par le nombre de réponses AVANT celle-ci, pour ne pas changer après la correction.
function vocabContext(q, res) {
  const seen = res ? (res.before?.seen ?? 0) : (progress[q.id]?.seen ?? 0);
  return pickContext(q, seen);
}
function bookOf(q, res) {
  const list = q.contexts || [];
  const seen = res ? (res.before?.seen ?? 0) : (progress[q.id]?.seen ?? 0);
  return list.length ? list[Number.isInteger(seen) && seen >= 0 ? seen % list.length : 0].book ?? '' : '';
}
function promptHtml(q, res) {
  if (q.type === 'sens') {
    const c = vocabContext(q, res);
    const text = c.before + c.word + c.after;
    const cls = /^[«—–-]/.test(text.trim()) ? '' : ' class="quote"';
    return `<span${cls}>${esc(c.before)}<mark>${esc(c.word)}</mark>${esc(c.after)}</span>`;
  }
  if (q.type === 'culture') return esc(q.prompt).replace(/\n/g, '<br>');
  return esc(q.prompt).replace(/_{3,}/g, '<u>&nbsp;</u>');
}
// Ordem das opções: muda a cada aparição, fixa enquanto a questão está na tela.
const optionsOf = (q, res) => q.type === 'erro' || q.kind === 'legende' ? q.options
  : optionOrder(q.options, q.id, res ? (res.before?.seen ?? 0) : (progress[q.id]?.seen ?? 0));

// ---------- écrans ----------

const LEVELS = [
  ['B1', 'Je me débrouille, mais la grammaire de base me trahit encore.'],
  ['B2', 'Je lis et je parle avec aisance, avec des erreurs qui reviennent.'],
  ['C1', 'Je vise la précision des grands textes et du DALF.'],
];
let level = null;   // niveau choisi par la personne
const LEVEL_DOC = 'cfg-level';
function savedLevel() {
  const fromDb = progress[LEVEL_DOC]?.level;
  if (LEVELS.some(([l]) => l === fromDb)) return fromDb;
  try { const l = localStorage.getItem('dalfine-level'); return LEVELS.some(([x]) => x === l) ? l : null; } catch { return null; }
}
function setLevel(l) {
  level = l;
  try { localStorage.setItem('dalfine-level', l); } catch { /* sans stockage */ }
  progress[LEVEL_DOC] = {level: l};
  store.put(LEVEL_DOC, {level: l});
}
// Options du tirage : niveaux ouverts en grammaire, dosage des niveaux de mots en vocabulaire.
const drawOpts = track => track === 'vocab'
  ? {order: 'freq', mix: mixFor(level)}
  : {levels: allowedLevels(banks.grammaire.questions, progress, level)};
// Bilan : les bonnes réponses (visibles dès la première leçon) et le chemin vers « maîtrisée ».
function tallyHtml() {
  const t = tally([...banks.grammaire.questions, ...banks.vocab.questions], banks.culture.questions, progress);
  if (!t.answers) return '<p class="note center">Après le premier entraînement, vos progrès s’afficheront ici.</p>';
  const parts = [['learned', t.learned, t.learned > 1 ? 'maîtrisées' : 'maîtrisée'], ['moving', t.moving, 'en bonne voie'], ['again', t.again, 'à retenter']];
  return `<div class="tally"><b>${t.right}</b> ${t.right > 1 ? 'bonnes réponses' : 'bonne réponse'}<small>sur ${t.answers}</small>
    ${t.learned + t.moving + t.again ? `<div class="path" aria-hidden="true">${parts.filter(p => p[1]).map(([k, n]) => `<i class="${k}" style="flex-grow:${n}"></i>`).join('')}</div>
    <p class="legend">${parts.map(([k, n, label]) => `<span class="${k}">${n} ${label}</span>`).join('')}</p>
    <details class="when"><summary>Quand une question est-elle maîtrisée ?</summary><p>Quand vous répondez juste trois fois de suite, à des jours espacés : aujourd’hui, une semaine plus tard, puis encore deux semaines après. À la moindre erreur, on repart de zéro. Cela vaut pour la grammaire et le vocabulaire.</p></details>` : ''}</div>`;
}

function renderLevelChoice(first) {
  app.innerHTML = `${header()}
    <h1>${first ? 'Pour commencer' : 'Votre niveau'}</h1>
    <p class="sub">${first ? 'Où en êtes-vous en français ? L’entraînement s’adapte, et vous pourrez changer plus tard.' : 'L’entraînement du jour s’adapte à ce choix.'}</p>
    <ul class="levels">${LEVELS.map(([l, d]) => `<li><button class="topic level" data-level="${l}" aria-pressed="${l === level}"><span>${l}</span><small>${esc(d)}</small></button></li>`).join('')}</ul>
    ${first ? '' : '<div class="actions"><button class="btn ghost" id="back">Retour</button></div>'}`;
  app.querySelectorAll('[data-level]').forEach(b => b.onclick = () => { setLevel(b.dataset.level); render(); });
  const back = document.getElementById('back');
  if (back) back.onclick = () => render();
}

const goHome = () => { state = {view: 'home', track: state.track, from: 'home'}; render(); window.scrollTo(0, 0); };
const goSection = t => { state = {view: 'section', track: t, from: t}; rememberTrack(t); render(); window.scrollTo(0, 0); };
const doors = () => `<nav class="doors">${Object.entries(TRACKS).map(([k, v]) => `<button data-door="${k}">${v}</button>`).join('')}</nav>`;
const bindDoors = () => app.querySelectorAll('[data-door]').forEach(b => b.onclick = () => goSection(b.dataset.door));
const levelNote = () => `niveau ${level} · <button class="link" id="level">changer</button>`;
const dbNote = () => (authLost ? '<p class="note">Votre session a expiré : <button class="link" data-account>reconnectez-vous</button> pour retrouver votre progression partout.</p>' : '')
  + (!warn || authLost ? '' : CLOUD
    ? '<p class="note">Pas de connexion : vos réponses restent sur cet appareil et partiront dès le retour du réseau.</p>'
    : '<p class="note">La connexion à la base de la page a échoué : votre progression est enregistrée sur cet appareil et sera envoyée à la prochaine ouverture.</p>');

// ---------- compte (site) et passage du claude.ai vers le site ----------
const api = CLOUD ? cloudApi() : null;
let authLost = false;
let installEvt = null;
const welcomed = () => { try { return localStorage.getItem('dalfine-welcomed') === '1'; } catch { return true; } };
const markWelcomed = () => { try { localStorage.setItem('dalfine-welcomed', '1'); } catch { /* sans stockage */ } };
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function installNote() {
  if (!CLOUD || standalone()) return '';
  if (installEvt) return '<p class="note center"><button class="link" id="install">Installer l’appli sur cet appareil</button></p>';
  if (isIos()) return '<p class="note center">Pour l’installer sur l’iPhone : <b>Partager</b>, puis <b>Sur l’écran d’accueil</b>.</p>';
  return '';
}
function accountNote() {
  if (!CLOUD) return '<p class="note center"><button class="link" id="export">Emporter ma progression sur le site</button></p>';
  const s = session.get();
  return s
    ? `<p class="note center">${esc(s.email)} · <button class="link" data-account>compte</button></p>`
    : '<p class="note center"><button class="link" data-account>Créer un compte</button> pour retrouver votre progression sur tous vos appareils · <button class="link" data-about>à propos</button></p>';
}
function bindFooter() {
  app.querySelectorAll('[data-account]').forEach(b => b.onclick = () => goAccount());
  app.querySelectorAll('[data-about]').forEach(b => b.onclick = () => { state = {view: 'landing', track: state.track, from: 'home'}; render(); window.scrollTo(0, 0); });
  const ex = document.getElementById('export');
  if (ex) ex.onclick = () => { state = {view: 'export', track: state.track, from: 'home'}; render(); window.scrollTo(0, 0); };
  const ins = document.getElementById('install');
  if (ins) ins.onclick = async () => { const e = installEvt; installEvt = null; await e?.prompt?.(); render(); };
}
const goAccount = (mode = 'login', from = 'home') => { state = {view: 'account', track: state.track, from, mode}; render(); window.scrollTo(0, 0); };
async function openProgress() {
  if (!CLOUD) return openStore(() => { warn = true; if (state.view === 'home') render(); });
  const s = session.get();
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
  wrong: 'E-mail ou mot de passe incorrect.',
  exists: 'Ce compte existe déjà : connectez-vous.',
  bad_email: 'Cette adresse e-mail ne semble pas valide.',
  weak_password: 'Le mot de passe doit avoir au moins 8 caractères.',
  locked: 'Trop d’essais. Réessayez dans un quart d’heure.',
  network: 'Pas de connexion. Réessayez quand le réseau sera revenu.',
  mismatch: 'Les deux mots de passe ne sont pas identiques.',
};
function renderAccount() {
  const s = session.get();
  const first = !s && !welcomed();
  if (s) {
    app.innerHTML = `${header()}
      <h1>Votre compte</h1>
      <p class="sub">Connecté : ${esc(s.email)}. Votre progression vous suit sur tous les appareils où vous ouvrez ce compte.</p>
      ${installNote()}
      <details class="explore"><summary>Importer une progression</summary>
        <p class="note">Collez ici le texte copié dans Dalfine sur claude.ai (lien « Emporter ma progression sur le site »).</p>
        <form class="form" id="imp"><textarea id="imptext" rows="5" required></textarea>
        <p class="err" id="imperr" role="alert"></p>
        <button class="btn" type="submit">Importer</button></form>
      </details>
      <div class="actions"><button class="btn ghost" id="back">Retour à l’accueil</button></div>
      <p class="note center"><button class="link" id="logout">Se déconnecter</button></p>`;
    document.getElementById('back').onclick = goHome;
    document.getElementById('logout').onclick = async () => {
      await store.flush?.();
      const left = store.pending?.() ?? 0;
      if (left && !confirm(`${plural(left, 'réponse n’a', 'réponses n’ont')} pas encore été ${left > 1 ? 'envoyées' : 'envoyée'} (pas de connexion). En vous déconnectant, vous les perdrez. Se déconnecter quand même ?`)) return;
      store.close?.();
      await api.logout(s.token).catch(() => {});
      session.clear();
      clearProgress();
      authLost = false;
      await reloadProgress();
      goHome();
    };
    document.getElementById('imp').onsubmit = async e => {
      e.preventDefault();
      const out = document.getElementById('imperr');
      try {
        const {merged, changed} = importProgress(document.getElementById('imptext').value.trim(), progress);
        const items = Object.fromEntries(changed.map(id => [id, merged[id]]));
        progress = merged;
        await store.putMany?.(items);
        level = savedLevel();
        out.textContent = changed.length ? `${plural(changed.length, 'réponse importée', 'réponses importées')}.` : 'Rien de nouveau : cette progression était déjà là.';
      } catch {
        out.textContent = 'Ce texte n’est pas une progression Dalfine. Recopiez-le en entier.';
      }
    };
    bindFooter();
    return;
  }
  const signup = state.mode === 'signup';
  const fromLanding = state.from === 'landing';
  app.innerHTML = `${header()}
    <div class="back"><button class="link" id="authback">← Retour</button></div>
    <h1>${first ? 'Bienvenue' : 'Votre compte'}</h1>
    <p class="sub">Avec un compte, votre progression vous suit du téléphone à l’ordinateur.</p>
    <nav class="tabs" role="tablist">
      <button role="tab" data-mode="login" aria-selected="${!signup}">Se connecter</button>
      <button role="tab" data-mode="signup" aria-selected="${signup}">Créer un compte</button>
    </nav>
    <form class="form" id="auth" novalidate>
      <label>Adresse e-mail<input type="email" id="email" autocomplete="email" inputmode="email" required></label>
      <label>Mot de passe<input type="password" id="pw" autocomplete="${signup ? 'new-password' : 'current-password'}" minlength="8" required></label>
      ${signup ? '<label>Répétez le mot de passe<input type="password" id="pw2" autocomplete="new-password" minlength="8" required></label>' : ''}
      <p class="err" id="err" role="alert"></p>
      <button class="btn" type="submit">${signup ? 'Créer mon compte' : 'Se connecter'}</button>
    </form>
    ${signup ? '<p class="note">Aucun e-mail ne vous sera envoyé, et il n’y a pas de récupération automatique : gardez votre mot de passe.</p>' : ''}
    <p class="note center"><button class="link" id="skip">${first ? 'Continuer sans compte' : 'Retour à l’accueil'}</button> · <button class="link" data-about>découvrir Dalfine</button></p>
    ${first ? '<p class="note center">Sans compte, la progression reste sur cet appareil.</p>' : ''}`;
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
      app.innerHTML = `${header()}<p class="sub">Chargement de votre progression…</p>`;
      await reloadProgress();
      goHome();
    } catch (x) {
      err.textContent = AUTH_ERR[x?.code] ?? 'Le serveur n’a pas répondu. Réessayez dans un instant.';
      btn.disabled = false;
    }
  };
}

// ---------- page d'accueil du site, pour qui n'a pas encore de compte ----------
const DEMO = ['g1-subjonctif-13', 'v-maugreer', 'c-histoire-marseillaise'];
let demoAt = 0;
const fmt = n => n.toLocaleString('fr-FR').replace(/\u202f/g, '\u00a0');
function renderLanding() {
  const g = banks.grammaire.questions, v = banks.vocab.questions, c = banks.culture.questions;
  const rules = new Set(g.map(q => q.point).filter(Boolean)).size;
  app.innerHTML = `
    <header class="hero">
      <p class="brand big">Dalfine</p>
      <p class="tag">exercices de langue</p>
      <h1 class="pitch">Le français avancé,<br>un quart d’heure par jour.</h1>
      <p class="sub">Pour qui parle déjà français et veut viser juste : les tournures qui trahissent encore, les mots des grands romans, la culture qui ne s’apprend pas dans les manuels.</p>
      <div class="cta"><button class="btn" data-go="signup">Commencer gratuitement</button><button class="btn ghost" data-go="login">J’ai déjà un compte</button></div>
    </header>
    <section class="taste"><h2 class="doors-title">Essayez</h2><div id="demo"></div></section>
    <section class="pillars">
      <article><h3>Grammaire</h3><p class="n">${fmt(g.length)}</p><p>questions sur ${fmt(rules)} règles, du B1 au C1 : subjonctif, concordance des temps, pronoms relatifs… Chaque erreur ouvre sa fiche.</p></article>
      <article><h3>Vocabulaire</h3><p class="n">${fmt(v.length)}</p><p>mots tirés de sept classiques, de Flaubert à Maupassant, à deviner dans leur phrase d’origine.</p></article>
      <article><h3>Culture</h3><p class="n">${fmt(c.length)}</p><p>questions pour réfléchir, pas pour réciter : verlan, table, histoire, poésie. Vrai ou légende ?</p></article>
    </section>
    <section class="how"><h2 class="doors-title">Comment ça marche</h2>
      <ol class="steps">
        <li><b>Chaque jour, quinze questions</b> qui mélangent grammaire, vocabulaire et culture, à votre niveau.</li>
        <li><b>Ce que vous ratez revient</b> : trois jours plus tard, une question jumelle sur la même règle, puis à intervalles de plus en plus longs, jusqu’à ce que ce soit acquis.</li>
        <li><b>Envie d’en faire plus ?</b> Continuez à votre rythme, par section ou par thème.</li>
      </ol>
    </section>
    <ul class="perks"><li>Gratuit, sans publicité</li><li>S’installe sur le téléphone et marche sans connexion</li><li>Votre progression vous suit sur tous vos appareils</li></ul>
    <div class="cta center"><button class="btn" data-go="signup">Créer mon compte</button></div>
    <p class="note center"><button class="link" id="skip">Essayer sans compte</button> : la progression reste alors sur cet appareil.</p>`;
  app.querySelectorAll('[data-go]').forEach(b => b.onclick = () => goAccount(b.dataset.go, 'landing'));
  document.getElementById('skip').onclick = () => { markWelcomed(); goHome(); };
  renderDemo();
}
function renderDemo(picked) {
  const box = document.getElementById('demo');
  const q = byId[DEMO[demoAt % DEMO.length]];
  if (!box || !q) return;
  const t = trackOf(q);
  const cue = t === 'culture' ? CUE[q.kind] : ASK[q.type];
  const done = picked !== undefined;
  const ok = done && picked === q.answers[0];
  box.innerHTML = `<div class="demo">
    <p class="ask">${TRACKS[t]}${q.level ? ' · ' + esc(q.level) : ''}</p>
    <p class="cue">${esc(cue)}</p>
    <div class="prompt${t === 'culture' ? ' long' : ''}" lang="fr">${promptHtml(q)}</div>
    <div class="opts">${optionsOf(q).map(o => `<button class="${!done ? '' : o === q.answers[0] ? 'right' : o === picked ? 'wrong' : 'off'}" data-demo="${esc(o)}"${done ? ' disabled' : ''}>${esc(o)}</button>`).join('')}</div>
    ${done ? `<div class="fb"><p><b>${ok ? 'Juste.' : 'Faux.'}</b> ${q.type === 'sens' ? `« ${esc(q.word)} » : ` : ''}${esc(q.explanation)}</p></div>
      <div class="actions"><button class="btn ghost" id="demo-next">Une autre question</button></div>` : ''}
  </div>`;
  box.querySelectorAll('[data-demo]').forEach(b => b.onclick = () => renderDemo(b.dataset.demo));
  const nx = document.getElementById('demo-next');
  if (nx) nx.onclick = () => { demoAt++; renderDemo(); };
}

function renderExport() {
  app.innerHTML = `${header()}
    <h1>Emporter ma progression</h1>
    <p class="sub">Dalfine a maintenant son site, qu’on peut installer sur le téléphone : <a href="${SITE_URL}" target="_blank" rel="noopener">${SITE_URL.replace('https://', '')}</a>.</p>
    <ol class="steps"><li>Copiez le texte ci-dessous.</li><li>Ouvrez le site et créez un compte.</li><li>Dans « compte », ouvrez « Importer une progression » et collez.</li></ol>
    <textarea class="dump" id="dump" rows="6" readonly>${esc(JSON.stringify(progress))}</textarea>
    <div class="actions"><button class="btn" id="copy">Copier</button><button class="btn ghost" id="back">Retour</button></div>
    <p class="note center" id="copied" role="status"></p>`;
  document.getElementById('back').onclick = goHome;
  document.getElementById('copy').onclick = async () => {
    const t = document.getElementById('dump');
    let ok = false;
    try { await navigator.clipboard.writeText(t.value); ok = true; } catch { t.select(); try { ok = document.execCommand('copy'); } catch { ok = false; } }
    document.getElementById('copied').textContent = ok ? 'Copié.' : 'Sélectionnez le texte et copiez-le à la main.';
  };
}

// Accueil : un seul entraînement du jour qui mélange les trois sections, puis les trois portes.
function renderHome() {
  if (!level) return renderLevelChoice(true);
  const today = todayLocal();
  const daily = () => buildMix(
    {grammaire: banks.grammaire.questions, vocab: banks.vocab.questions, culture: banks.culture.questions},
    progress, today, Math.random, {grammaire: drawOpts('grammaire'), vocab: drawOpts('vocab')});
  const review = daily().filter(q => trackOf(q) !== 'culture' && progress[q.id]?.seen > 0).length;
  app.innerHTML = `${header()}
    <section class="daily">
      <div><strong>Entraînement du jour</strong>
        <span>${MIX.grammaire} grammaire · ${MIX.vocab} vocabulaire · ${MIX.culture} culture${review ? ` — dont ${plural(review, 'à revoir', 'à revoir')}` : ''}</span></div>
      <button class="btn" id="go-daily">Commencer</button>
    </section>
    ${tallyHtml()}
    ${dbNote()}
    <h2 class="doors-title">Continuer à mon rythme</h2>
    ${doors()}
    <p class="note center">${levelNote()}</p>
    ${accountNote()}
    ${installNote()}`;
  bindDoors();
  bindFooter();
  document.getElementById('level').onclick = () => renderLevelChoice(false);
  document.getElementById('go-daily').onclick = () => startQuiz('Entraînement du jour', daily());
}

// Page d'une section : encore 15 questions de cette section, et l'exploration par thème.
function renderSection() {
  if (!level) return renderLevelChoice(true);
  const track = state.track;
  const qs = banks[track].questions;
  const today = todayLocal();
  const culture = track === 'culture';
  const known = qs.filter(q => progress[q.id]);
  const done = known.filter(q => progress[q.id].seen > 0).length;   // gêmeas agendadas ainda não contam
  let line;
  if (culture) {
    const left = qs.length - done;
    line = left ? plural(Math.min(N, left), 'découverte', 'découvertes') : 'Tout est vu : les plus anciennes reviennent';
  } else {
    // Conta num sorteio de verdade, para a frase dizer o que o treino traz.
    const sample = buildDaily(qs, progress, today, N, Math.random, drawOpts(track));
    const seenIn = sample.filter(q => progress[q.id]?.seen > 0);
    const fresh = sample.length - seenIn.length;
    const review = seenIn.filter(q => progress[q.id].due <= today).length;
    const [one, many, newOne, newMany] = track === 'vocab'
      ? ['mot', 'mots', 'mot nouveau', 'mots nouveaux']
      : ['question', 'questions', 'question nouvelle', 'questions nouvelles'];
    line = review
      ? `${plural(review, `${one} à revoir`, `${many} à revoir`)}${fresh ? ` et ${plural(fresh, newOne.split(' ')[1], newMany.split(' ')[1])}` : ''}`
      : fresh ? plural(fresh, newOne, newMany) : 'Révision libre';
  }
  const unit = {vocab: ['mot vu', 'mots vus'], grammaire: ['question faite', 'questions faites'], culture: ['question vue', 'questions vues']}[track];
  const intro = {
    vocab: 'Les mots des grands classiques, à deviner d’après leur phrase.',
    grammaire: 'Les points de grammaire qui résistent, du B1 au C1.',
    culture: 'Poésie, table, histoire, verlan : des questions pour réfléchir, pas pour réciter.',
  }[track];
  const open = allowedLevels(banks.grammaire.questions, progress, level);
  const next = LEVELS.map(([l]) => l).find(l => !open.has(l));
  const lockNote = track === 'grammaire' && next ? ` · les questions ${next} s’ouvriront quand vous aurez vu 70 % des autres` : '';
  const key = culture ? 'family' : 'topic';
  const st = topicStats(qs, progress, key);
  const row = t => {
    const s = st[t.id] || {total: 0, seen: 0, pct: null, mastered: 0};
    if (!s.total) return '';
    const label = culture ? `${s.seen}/${s.total} vues`
      : s.pct === null ? `${s.total} ${track === 'vocab' ? 'mots' : 'questions'}` : `${s.seen}/${s.total} ${track === 'vocab' ? 'vus' : 'vues'}${s.mastered ? ` · ${s.mastered} ${track === 'vocab' ? 'maîtrisé' : 'maîtrisée'}${s.mastered > 1 ? 's' : ''}` : ''} · ${s.pct} % de réussite`;
    const pct = n => Math.round(100 * n / s.total);
    return `<li><button class="topic" data-id="${esc(t.id)}"><span>${esc(t.label)}</span><small>${esc(label)}</small>
      <span class="bar">${culture ? '' : `<i class="seen" style="width:${pct(s.seen)}%"></i>`}<i style="width:${pct(culture ? s.seen : s.mastered)}%"></i></span></button></li>`;
  };
  // Gramática: temas agrupados em famílias; vocabulário e cultura: lista simples.
  const themes = culture ? banks.culture.families : topicsOf(track);
  const groups = banks[track].groups;
  const byTopic = Object.fromEntries(themes.map(t => [t.id, t]));
  const items = groups
    ? groups.map(g => `<h3 class="family">${esc(g.label)}</h3><ul class="topics">${g.topics.map(id => byTopic[id] ? row(byTopic[id]) : '').join('')}</ul>`).join('')
    : `<ul class="topics">${themes.map(row).join('')}</ul>`;
  app.innerHTML = `${header()}
    <div class="back"><button class="link" id="home">← Entraînement du jour</button></div>
    <nav role="tablist">${Object.entries(TRACKS).map(([k, v]) => `<button role="tab" data-track="${k}" aria-selected="${k === track}">${v}</button>`).join('')}</nav>
    <p class="sub">${intro}</p>
    ${qs.length ? `<section class="daily">
      <div><strong>Encore ${N} questions</strong><span>${line}</span></div>
      <button class="btn" id="go-more">Commencer</button>
    </section>` : '<p class="sub">Les questions arrivent bientôt.</p>'}
    ${dbNote()}
    <p class="note center">${plural(done, unit[0], unit[1])} sur ${qs.length}${culture ? '' : ` · ${levelNote()}${lockNote}`}</p>
    ${qs.length ? `<details class="explore"><summary>Explorer par thème</summary>${items}</details>` : ''}`;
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
  state = {view: 'quiz', track: state.track, from: state.view === 'section' ? state.track : 'home', title, ids: qs.map(q => q.id), i: 0, results: [], draft: ''};
  render();
  window.scrollTo(0, 0);
}

function renderQuiz() {
  const q = byId[state.ids[state.i]];
  if (!q) { state.i++; return state.i >= state.ids.length ? finish() : renderQuiz(); }
  const res = state.results[state.i];
  const total = state.ids.length;
  const topic = q.type === 'sens' ? bandLabel(q.band) : q.type === 'culture' ? familyLabel(q.family) : topicsOf(trackOf(q)).find(t => t.id === q.topic)?.label ?? '';
  // No treino do dia, o nome da seção diz em que bloco se está.
  const block = state.title === 'Entraînement du jour' ? ` · ${TRACKS[trackOf(q)]}` : '';
  let body;
  if (q.type === 'escolha' || q.type === 'erro' || q.type === 'sens' || q.type === 'culture') {
    body = `<div class="opts">${optionsOf(q, res).map(o => {
      let cls = '';
      if (res) cls = check(q, o).ok ? 'right' : o === res.given ? 'wrong' : 'off';
      return `<button data-opt="${esc(o)}" class="${cls}" ${res ? 'disabled' : ''}>${esc(o)}</button>`;
    }).join('')}</div>
    ${q.type === 'sens' && !res ? '<div class="actions"><button class="btn ghost" id="known">Je connais ce mot</button></div>' : ''}`;
  } else {
    const attrs = `autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" lang="fr" ${res ? 'disabled' : ''}`;
    const value = res ? res.given : state.draft;
    const field = q.type === 'transforma'
      ? `<textarea id="ans" ${attrs}>${esc(value)}</textarea>`
      : `<input id="ans" type="text" ${attrs} value="${esc(value)}">`;
    body = `${field}
      ${res ? '' : `<div class="keys">${KEYS.map(k => `<button data-key="${k}" tabindex="-1">${k}</button>`).join('')}</div>
      <div class="actions"><button class="btn" id="answer">Valider</button><button class="btn ghost" id="skip">Je ne sais pas</button></div>`}`;
  }
  app.innerHTML = `
    <div class="top"><span>${esc(state.title)}${block} · ${state.i + 1}/${total}</span><button id="quit">Quitter</button></div>
    <div class="progress"><i style="width:${100 * (state.i + (res ? 1 : 0)) / total}%"></i></div>
    <article>
      <div class="ask">${esc(topic)}${q.level ? ` · ${esc(q.level)}` : ''}</div>
      <p class="cue">${q.type === 'culture' ? CUE[q.kind] : ASK[q.type]}</p>
      ${q.instruction ? `<p class="instr">${esc(q.instruction)}</p>` : ''}
      ${HINT[q.type] && !res ? `<p class="hint">${HINT[q.type]}</p>` : ''}
      <p class="prompt${q.type === 'culture' ? ' long' : ''}" lang="fr">${promptHtml(q, res)}</p>
      ${q.type === 'sens' && bookOf(q, res) ? `<p class="src">— <i>${esc(bookOf(q, res))}</i></p>` : ''}
      ${body}
      ${res ? feedback(q, res) : ''}
    </article>`;
  bindQuiz(q, res);
}

function feedback(q, res) {
  const free = q.type === 'lacuna' || q.type === 'transforma';
  const head = res.known ? 'Mot connu : il ne reviendra pas avant six mois.' : res.ok ? (res.overruled ? 'Comptée comme juste.' : 'Juste.') : (res.accentOnly ? 'Presque : seul l’accent est faux.' : 'Faux.');
  const actions = `<div class="actions">
      <button class="btn" id="next">${state.i + 1 < state.ids.length ? 'Suivante' : 'Voir le résultat'}</button>
      ${!res.ok && free && res.given.trim() && res.before !== undefined ? '<button class="btn ghost" id="overrule">Compter comme juste</button>' : ''}
      ${res.known ? '<button class="btn ghost" id="unknown">Annuler</button>' : ''}
    </div>`;
  if (q.type === 'sens') {
    return `<div class="fb ${res.ok ? 'ok' : 'bad'}" role="status">
      <h3>${head}</h3>
      <p><b>${esc(q.word)}</b>, <span class="pos">${esc(q.pos)}</span> — ${esc(q.explanation)}</p>
      ${q.synonym ? `<p class="meta"><i>syn.</i> ${esc(q.synonym)}</p>` : ''}
      <button class="tr" id="tr" aria-expanded="false">${EYE}<span>Voir la traduction</span></button>
    </div>${actions}`;
  }
  if (q.type === 'culture') {
    return `<div class="fb ${res.ok ? 'ok' : 'bad'}" role="status">
      <h3>${res.ok ? 'Juste.' : 'Faux.'}</h3>
      ${res.ok ? '' : `<div class="ans">${esc(q.answers[0])}</div>`}
      <h4 class="saviez">Le saviez-vous ?</h4>
      <p>${esc(q.explanation)}</p>
    </div>${actions}`;
  }
  const expected = q.type === 'erro' ? `Passage fautif : ${esc(q.answers[0])}` : esc(q.answers[0]);
  const others = free && q.answers.length > 1 ? `<p class="meta">Accepté aussi : ${q.answers.slice(1).map(esc).join(' · ')}</p>` : '';
  return `<div class="fb ${res.ok ? 'ok' : 'bad'}" role="status">
      <h3>${head}</h3>
      ${res.ok && !res.overruled ? '' : `<div class="ans">${expected}</div>`}
      ${others}
      <p>${esc(q.explanation)}</p>
      ${banks.grammaire.fiches?.[q.point] ? `<button class="tr" id="rule" aria-expanded="false">${BOOK}<span>Voir la règle</span></button><div id="fiche"></div>` : ''}
    </div>${actions}`;
}

function bindQuiz(q, res) {
  document.getElementById('quit').onclick = leaveQuiz;
  if (res) {
    const next = document.getElementById('next');
    next.onclick = goNext;
    next.focus();
    const tr = document.getElementById('tr');
    if (tr) tr.onclick = () => {
      // La traduction n'entre dans la page qu'au clic.
      tr.querySelector('span').innerHTML = `<span class="tr-text" lang="pt-BR">${esc(q.translation)}</span>`;
      tr.setAttribute('aria-expanded', 'true');
      tr.disabled = true;
      next.focus();
    };
    const rule = document.getElementById('rule');
    if (rule) rule.onclick = () => {
      const open = rule.getAttribute('aria-expanded') === 'true';
      document.getElementById('fiche').innerHTML = open ? '' : ficheHtml(banks.grammaire.fiches[q.point], q.point, banks.grammaire.points);
      rule.setAttribute('aria-expanded', String(!open));
      rule.querySelector('span').textContent = open ? 'Voir la règle' : 'Masquer la règle';
    };
    const un = document.getElementById('unknown');
    if (un) un.onclick = () => {
      // Volta ao estado anterior; uma palavra nova fica para revisar hoje.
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
      const s = field.selectionStart ?? field.value.length, t = field.selectionEnd ?? s;
      field.value = field.value.slice(0, s) + b.dataset.key + field.value.slice(t);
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
  if (q.type === 'culture') {
    // Culture : on ne la fait pas revenir ; on note seulement qu'elle a été vue.
    const p = recordCulture(before, r.ok, today);
    progress[q.id] = p;
    store.put(q.id, p);
    state.results[state.i] = {id: q.id, given, ok: r.ok, before: before ?? null};
    return render();
  }
  // Gramática: errou → em 3 dias vem outra questão da mesma regra; esta volta em uma semana.
  const twin = !r.ok && trackOf(q) === 'grammaire' ? pickTwin(banks.grammaire.questions, progress, q, today) : null;
  const p = record(before, r.ok, today, twin ? 7 : RETRY);
  progress[q.id] = p;
  store.put(q.id, p);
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

// Saída do questionário: volta para a seção de onde veio, ou para o início.
function leaveQuiz() {
  if (state.from && state.from !== 'home' && TRACKS[state.from]) goSection(state.from);
  else goHome();
}

function renderDone() {
  const res = state.results.filter(Boolean);
  const right = res.filter(r => r.ok).length;
  const wrong = res.filter(r => !r.ok).map(r => [byId[r.id], r]).filter(([q]) => q);
  const tracks = new Set(wrong.map(([q]) => trackOf(q)));
  const notes = [];
  if (tracks.has('grammaire')) notes.push('Pour chaque erreur de grammaire, une autre question sur la même règle vous attend dans trois jours ; celle-ci reviendra dans une semaine.');
  if (tracks.has('vocab')) notes.push('Les mots ratés reviendront dans trois jours, dans une autre phrase quand le livre en offre une.');
  const {steps, learned} = lessonSteps(res, progress);
  const gains = [learned && plural(learned, 'question maîtrisée', 'questions maîtrisées'), steps && `${plural(steps, 'question', 'questions')} en bonne voie : un pas de plus vers « maîtrisée »`].filter(Boolean).join(' · ');
  const reviewable = wrong.filter(([q]) => q.type !== 'culture');
  app.innerHTML = `${header()}
    <h1>${esc(state.title)}</h1>
    <div class="score">${right}/${res.length}</div>
    ${gains ? `<p class="gains">${gains}</p>` : ''}
    <p class="sub">${wrong.length ? notes.join(' ') || 'La culture ne se révise pas : les questions ratées ne reviendront pas avant longtemps.' : 'Aucune erreur, bravo.'}</p>
    ${reviewable.length ? `<h2>À revoir</h2><ul class="review">${reviewable.map(([q, r]) => q.type === 'sens'
      ? `<li><div><b>${esc(q.word)}</b>, <i>${esc(q.pos)}</i></div><div class="a">${esc(q.answers[0])}</div><div class="meta" lang="fr">${promptHtml(q, r)}</div></li>`
      : `<li><div lang="fr">${promptHtml(q, r)}</div><div class="a">${q.type === 'erro' ? 'Passage fautif : ' : ''}${esc(q.answers[0])}</div><div class="meta">${esc(q.explanation)}</div></li>`).join('')}</ul>` : ''}
    <h2 class="doors-title">Continuer à mon rythme</h2>
    ${doors()}
    <div class="actions"><button class="btn ghost" id="home">Retour à l’accueil</button></div>`;
  bindDoors();
  document.getElementById('home').onclick = goHome;
}

function render() {
  if (state.view === 'quiz') renderQuiz();
  else if (state.view === 'done') renderDone();
  else if (state.view === 'section') renderSection();
  else if (state.view === 'landing' && CLOUD) renderLanding();
  else if (state.view === 'account' && CLOUD) renderAccount();
  else if (state.view === 'export' && !CLOUD) renderExport();
  else renderHome();
}

document.addEventListener('keydown', e => {
  const busy = e.target.closest?.('button, input, textarea, a, select');
  if (e.key === 'Enter' && !e.repeat && state.view === 'quiz' && state.results[state.i] && !busy) {
    e.preventDefault();
    goNext();
  }
});

// ---------- démarrage ----------

async function load(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(url);
  return r.json();
}

async function start(saved) {
  if (saved?.view) pending = saved;
  try {
    const [g, v, c] = await Promise.all([load('data/questions.json'), load('data/vocab.json').catch(() => ({topics: [], questions: []})),
      load('data/culture.json').catch(() => ({families: [], questions: []}))]);
    banks.grammaire = g;
    banks.vocab = v;
    banks.culture = c;
  } catch {
    app.innerHTML = `${header()}<p class="sub">Impossible de charger les questions. Rechargez la page.</p>`;
    return;
  }
  byId = Object.fromEntries([...banks.grammaire.questions, ...banks.vocab.questions, ...banks.culture.questions].map(q => [q.id, q]));
  app.innerHTML = `${header()}<p class="sub">Chargement de votre progression…</p>`;
  // Rien n'est enregistré avant que la progression sauvegardée soit lue.
  await reloadProgress();
  if (!CLOUD) warn = warn || store.kind === 'local';
  state.track = savedTrack();
  if ((saved?.view === 'quiz' || saved?.view === 'done') && Array.isArray(saved.ids)) state = {track: savedTrack(), from: 'home', ...saved};
  else if (saved?.view === 'section' && TRACKS[saved.track]) state = {view: 'section', track: saved.track, from: saved.track};
  else state = {view: 'home', track: state.track, from: 'home'};
  if (CLOUD && !session.get() && !welcomed()) state = {view: 'landing', track: state.track, from: 'home'};
  pending = null;
  render();
}

if (CLOUD) {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  addEventListener('online', () => { store?.flush?.().then(() => { if (warn && !store.pending?.()) { warn = false; if (state.view === 'home') render(); } }); });
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; if (['home', 'account'].includes(state.view)) render(); });
}
hot?.ready ? hot.ready(start) : start(hot?.data ?? {});
