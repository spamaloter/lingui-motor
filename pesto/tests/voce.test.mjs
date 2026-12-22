import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pickVoice, createVoce} from '../js/voce.js';

const V = (lang, name, localService = true) => ({lang, name, localService});

test('escolhe it-IT local antes de it-CH ou remota', () => {
  assert.equal(pickVoice([V('en-US', 'a'), V('it-CH', 'b'), V('it-IT', 'c', false), V('it-IT', 'd')]).name, 'd');
  assert.equal(pickVoice([V('it-CH', 'b')]).name, 'b');
  assert.equal(pickVoice([V('it_IT', 'e')]).name, 'e');
  assert.equal(pickVoice([V('en-US', 'a')]), null);
});

function fakeSynth(voices = []) {
  const s = {voices, spoken: [], cancels: 0, listeners: [],
    getVoices: () => s.voices,
    addEventListener: (ev, cb) => { if (ev === 'voiceschanged') s.listeners.push(cb); },
    speak: u => s.spoken.push(u), cancel: () => { s.cancels++; }};
  return s;
}
globalThis.SpeechSynthesisUtterance ??= class { constructor(text) { this.text = text; } };

test('vozes chegam depois (voiceschanged): fica pronta e avisa', async () => {
  const s = fakeSynth([]);
  const v = createVoce(s);
  let changed = 0;
  v.onChange(() => changed++);
  assert.equal(v.available(), false);
  s.voices = [V('it-IT', 'Alice')];
  s.listeners.forEach(cb => cb());
  assert.equal(v.available(), true);
  assert.equal(changed, 1);
  assert.equal(await v.ready(), true);
});

test('sem voz italiana: indisponível', async () => {
  const v = createVoce(fakeSynth([V('en-US', 'a')]));
  assert.equal(v.available(), false);
});

test('fala em italiano; lento = 0.75; nova fala cancela a anterior', () => {
  const s = fakeSynth([V('it-IT', 'Alice')]);
  const v = createVoce(s);
  v.speak('Ciao, come stai?');
  v.speak('Piano, per favore.', {slow: true});
  assert.equal(s.cancels, 2);
  assert.deepEqual(s.spoken.map(u => [u.text, u.lang, u.rate, u.voice.name]), [['Ciao, come stai?', 'it-IT', 1, 'Alice'], ['Piano, per favore.', 'it-IT', 0.75, 'Alice']]);
});

test('texto longo vai em pedaços por frase (o Chrome corta falas longas) e só o último avisa o fim', () => {
  const s = fakeSynth([V('it-IT', 'Alice')]);
  const v = createVoce(s);
  const frase = 'Questa è una frase abbastanza lunga per il test della voce italiana. ';
  let ended = 0;
  v.speak(frase.repeat(12), {onEnd: () => ended++});
  assert.ok(s.spoken.length >= 4);
  assert.ok(s.spoken.every(u => u.text.length <= 220));
  assert.equal(s.spoken.map(u => u.text).join(' ').replace(/\s+/g, ' ').trim(), frase.repeat(12).trim());
  s.spoken.slice(0, -1).forEach(u => u.onend?.());
  assert.equal(ended, 0);
  s.spoken.at(-1).onend();
  assert.equal(ended, 1);
});

test('frase sem pontuação longa demais também é quebrada, nas vírgulas ou espaços', () => {
  const s = fakeSynth([V('it-IT', 'Alice')]);
  createVoce(s).speak(Array.from({length: 80}, (_, i) => `parola${i}`).join(' '));
  assert.ok(s.spoken.length >= 3 && s.spoken.every(u => u.text.length <= 220));
});

test('speaking() diz se está falando', () => {
  const s = fakeSynth([V('it-IT', 'Alice')]);
  const v = createVoce(s);
  assert.equal(v.speaking(), false);
  s.speaking = true;
  assert.equal(v.speaking(), true);
});

test('sem speechSynthesis no navegador: indisponível e não quebra', async () => {
  const v = createVoce(undefined);
  assert.equal(v.available(), false);
  assert.equal(await v.ready(), false);
  v.speak('x'); v.stop();
});

test('vozes robóticas do Mac (Eddy, Flo…) só em último caso', () => {
  assert.equal(pickVoice([V('it-IT', 'Eddy (Italiano (Italia))'), V('it-IT', 'Google italiano', false)]).name, 'Google italiano');
  assert.equal(pickVoice([V('it-IT', 'Flo')]).name, 'Flo');
});

test('na hora de falar usa o objeto de voz atual do navegador, não um guardado antes', () => {
  const s = fakeSynth([V('it-IT', 'Alice')]);
  const v = createVoce(s);
  const nova = V('it-IT', 'Alice');
  s.voices = [V('en-US', 'Samantha'), nova];
  v.speak('Ciao.');
  assert.equal(s.spoken[0].voice, nova);
});

test('se a voz italiana sumiu, não fala (em vez de falar em inglês)', () => {
  const s = fakeSynth([V('it-IT', 'Alice')]);
  const v = createVoce(s);
  s.voices = [V('en-US', 'Samantha')];
  v.speak('Ciao.');
  assert.equal(s.spoken.length, 0);
  assert.equal(v.available(), false);
});

test('trocar de voz: roda entre as italianas e lembra a escolha', () => {
  const s = fakeSynth([V('it-IT', 'Alice'), V('en-US', 'Samantha'), V('it-IT', 'Luca')]);
  let saved = null;
  const memory = {get: () => saved, set: n => { saved = n; }};
  const v = createVoce(s, memory);
  assert.equal(v.count(), 2);
  v.next(); v.speak('Uno.');
  assert.equal(s.spoken.at(-1).voice.name, 'Luca');
  assert.equal(saved, 'Luca');
  const again = createVoce(s, memory);
  again.speak('Due.');
  assert.equal(s.spoken.at(-1).voice.name, 'Luca');
  again.next(); again.speak('Tre.');
  assert.equal(s.spoken.at(-1).voice.name, 'Alice');
});

test('segunda voz italiana chega depois: avisa, para o botão de trocar aparecer', () => {
  const s = fakeSynth([V('it-IT', 'Alice')]);
  const v = createVoce(s);
  let changed = 0;
  v.onChange(() => changed++);
  s.voices = [V('it-IT', 'Alice'), V('it-IT', 'Luca')];
  s.listeners.forEach(cb => cb());
  assert.equal(changed, 1);
});

// Chrome no Mac: se a voz do sistema não carrega, ele fala com a voz padrão (inglês). A do Google não depende do Mac.
const MAC = () => [V('it-IT', 'Alice'), V('it-IT', 'Google italiano', false), V('en-US', 'Samantha')];

test('no Mac a voz da internet vem antes da do sistema; fora do Mac, não', () => {
  const s = fakeSynth(MAC());
  createVoce(s, undefined, {mac: true, online: () => true}).speak('Ciao.');
  assert.equal(s.spoken.at(-1).voice.name, 'Google italiano');
  createVoce(s, undefined, {mac: false, online: () => true}).speak('Ciao.');
  assert.equal(s.spoken.at(-1).voice.name, 'Alice');
});

test('no Mac sem internet: usa a do sistema', () => {
  const s = fakeSynth(MAC());
  createVoce(s, undefined, {mac: true, online: () => false}).speak('Ciao.');
  assert.equal(s.spoken.at(-1).voice.name, 'Alice');
});

test('no Mac a voz escolhida em «Cambia voce» continua valendo', () => {
  const s = fakeSynth(MAC());
  createVoce(s, {get: () => 'Alice', set() {}}, {mac: true, online: () => true}).speak('Ciao.');
  assert.equal(s.spoken.at(-1).voice.name, 'Alice');
});

test('se a voz da internet falha, continua da mesma frase com a do sistema, uma vez só', () => {
  const s = fakeSynth(MAC());
  let ended = 0;
  createVoce(s, undefined, {mac: true, online: () => true}).speak('Uno. Due.', {onEnd: () => ended++});
  const [, due] = s.spoken;
  due.onerror({error: 'network'});
  assert.deepEqual(s.spoken.slice(2).map(u => [u.text, u.voice.name]), [['Due.', 'Alice']]);
  assert.equal(ended, 0);
  s.spoken.at(-1).onerror({error: 'synthesis-failed'});
  assert.equal(s.spoken.length, 3);
  assert.equal(ended, 1);
});

test('parar a fala não dispara a voz reserva', () => {
  const s = fakeSynth(MAC());
  createVoce(s, undefined, {mac: true, online: () => true}).speak('Uno.');
  s.spoken[0].onerror({error: 'canceled'});
  s.spoken[0].onerror({error: 'interrupted'});
  assert.equal(s.spoken.length, 1);
});
