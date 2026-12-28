// Voz dinamarquesa do próprio aparelho (Web Speech API). Sem voz da-*, só as gravações tocam.
// No Chrome/Android a lista de vozes chega vazia e só se completa no evento voiceschanged.

// Vozes Eloquence do Mac: robóticas e com o mesmo nome em todas as línguas; só em último caso.
const ROBOT = /^(eddy|flo|grandma|grandpa|nonna|nonno|reed|rocko|sandy|shelley)\b/i;

// remoteFirst: a voz da internet (por exemplo, as do Edge) antes da do aparelho.
export function danishVoices(voices, remoteFirst = false) {
  const rank = v => (ROBOT.test(v.name || '') ? 4 : 0) + (/^da[-_]DK$/i.test(v.lang) ? 0 : 2) + (!!v.localService !== remoteFirst ? 0 : 1);
  return (voices || []).filter(v => /^da([-_]|$)/i.test(v.lang || '')).sort((a, b) => rank(a) - rank(b));
}
export const pickVoice = voices => danishVoices(voices)[0] ?? null;

const MAX = 220;
// Divide em frases; frase longa demais quebra na última vírgula ou espaço antes do limite.
export function chunks(text) {
  const out = [];
  for (let s of String(text).replace(/\s+/g, ' ').trim().match(/[^.!?…]+[.!?…»"]*\s*/g) ?? []) {
    s = s.trim();
    while (s.length > MAX) {
      const cut = Math.max(s.lastIndexOf(', ', MAX), s.lastIndexOf('; ', MAX));
      const at = cut > MAX / 3 ? cut + 1 : (s.lastIndexOf(' ', MAX) > 0 ? s.lastIndexOf(' ', MAX) : MAX);
      out.push(s.slice(0, at).trim()); s = s.slice(at).trim();
    }
    if (s) out.push(s);
  }
  return out;
}

// memory: guarda o nome da voz escolhida neste aparelho.
// mac: no Mac o Chrome, quando não consegue carregar a voz do sistema, fala com a voz padrão (em geral, inglês)
// sem avisar; a voz da internet não passa por aí. O Safari não tem vozes da internet: para ele nada muda.
export function createVoce(synth = globalThis.speechSynthesis, memory = {get: () => null, set: () => {}}, {
  mac = /Mac/i.test(globalThis.navigator?.platform ?? ''), online = () => globalThis.navigator?.onLine !== false} = {}) {
  let list = [], voice = null;
  const subs = [];
  const refresh = () => {
    const was = Math.min(list.length, 2);
    list = synth ? danishVoices(synth.getVoices(), mac && online()) : [];
    voice = list.find(v => v.name === memory.get()) ?? list[0] ?? null;
    if (Math.min(list.length, 2) !== was) subs.forEach(cb => cb());
  };
  if (synth) { refresh(); synth.addEventListener?.('voiceschanged', refresh); }
  return {
    available: () => !!voice,
    count: () => list.length,
    // Passa à voz dinamarquesa seguinte e lembra a escolha.
    next() {
      refresh();
      if (list.length < 2) return;
      voice = list[(list.indexOf(voice) + 1) % list.length];
      memory.set(voice.name);
    },
    // Espera um pouco pelas vozes que chegam atrasadas.
    ready: () => new Promise(res => {
      if (!synth || voice) return res(!!voice);
      let n = 0;
      const t = setInterval(() => { refresh(); if (voice || ++n >= 10) { clearInterval(t); res(!!voice); } }, 200);
    }),
    onChange: cb => subs.push(cb),
    // Em pedaços por frase: o Chrome de computador corta uma fala longa com voz em rede por volta de 15 s.
    speak(text, {slow = false, onEnd} = {}) {
      // Relê a lista a cada fala: com um objeto de voz velho o navegador pode cair na voz padrão, em inglês.
      refresh();
      if (!synth || !voice) return;
      synth.cancel();
      const say = (parts, v) => {
        // Se a voz da internet falhar, a do aparelho continua da mesma frase.
        const spare = v.localService ? null : list.find(x => x.localService);
        let switched = false;
        parts.forEach((part, i) => {
          const u = new SpeechSynthesisUtterance(part);
          const last = i === parts.length - 1;
          u.lang = 'da-DK';
          u.voice = v;
          u.rate = slow ? 0.75 : 1;
          if (onEnd && last) u.onend = onEnd;
          u.onerror = e => {
            if (switched) return;
            if (spare && !/^(canceled|interrupted)$/.test(e?.error)) {
              switched = true;
              synth.cancel();
              say(parts.slice(i), spare);
            } else if (last) onEnd?.();
          };
          synth.speak(u);
        });
      };
      say(chunks(text), voice);
    },
    speaking: () => !!synth?.speaking,
    stop() { synth?.cancel(); },
  };
}
