// Um só jeito de tocar: gravação do app, trecho de podcast (do servidor dele) ou voz do aparelho.
// src: {text} | {audio, text?} | {audio, start, end}
export function createLyd({voce, tale = () => undefined, makeAudio = () => new Audio(), later = (f, ms) => setTimeout(f, ms), forget = t => clearTimeout(t)}) {
  let el = null, turn = 0, timer = null, busy = false;

  function stop() {
    turn++;
    busy = false;
    forget(timer);
    voce.stop();
    if (el) { el.pause(); el = null; }
  }

  function play(src, {slow = false, onEnd, onError} = {}) {
    stop();
    if (!src.audio && tale(src.text)) src = {...src, audio: tale(src.text)};
    const mine = turn;
    const live = () => mine === turn;
    const done = () => { if (!live()) return; busy = false; if (el) { el.pause(); el = null; } onEnd?.(); };
    const speak = () => {
      if (!voce.available()) { busy = false; onError?.(); return; }
      busy = true;
      voce.speak(src.text, {slow, onEnd: done});
    };
    if (!src.audio) return speak();
    // Se a gravação não abre: a voz do aparelho no lugar, uma vez só; podcast não tem substituto.
    let failed = false;
    const fail = () => {
      if (!live() || failed) return;
      failed = true;
      forget(timer);
      el = null; busy = false;
      if (src.text) speak(); else onError?.();
    };
    busy = true;
    el = makeAudio();
    const a = el;
    a.preload = 'auto';
    a.playbackRate = slow ? 0.75 : 1;
    a.preservesPitch = true;
    a.onended = done;
    a.onerror = fail;
    const clip = src.end !== undefined;
    if (clip) {
      a.onloadedmetadata = () => { if (live()) a.currentTime = src.start; };
      const watch = () => {
        if (!live()) return;
        if (a.currentTime >= src.end) return done();
        timer = later(watch, 60);
      };
      timer = later(watch, 60);
    }
    a.src = src.audio;
    Promise.resolve(a.play()).catch(e => { if (e?.name === 'AbortError') return; fail(); });
  }

  // Uma fonte depois da outra (depois do erro: a certa e a escolhida).
  function playAll(list, {gap = 700, onStep} = {}) {
    const step = i => {
      if (i >= list.length) return onStep?.(-1);
      onStep?.(i);
      play(list[i], {onEnd: () => { timer = later(() => step(i + 1), gap); }, onError: () => onStep?.(-1)});
    };
    step(0);
  }
  return {play, playAll, stop, playing: () => busy};
}
