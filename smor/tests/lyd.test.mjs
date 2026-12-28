import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createLyd} from '../js/lyd.js';
import {playable, resolve} from '../js/item.js';
function setup({voice = true, playFails} = {}) {
  const spoken = [], els = [], timers = [];
  const voce = {available: () => voice, stop() {}, speak: (text, o) => spoken.push({text, ...o})};
  const makeAudio = () => { const a = {currentTime: 0, paused: true, play() { a.paused = false; return playFails ? Promise.reject(playFails) : Promise.resolve(); }, pause() { a.paused = true; }}; els.push(a); return a; };
  const lyd = createLyd({voce, makeAudio, later: f => { timers.push(f); return f; }, forget: f => { const i = timers.indexOf(f); if (i >= 0) timers.splice(i, 1); }});
  return {lyd, spoken, els, tick: () => timers.splice(0).forEach(f => f())};
}
const soon = () => new Promise(r => setImmediate(r));
test('texto usa a voz do aparelho; gravação usa o arquivo, devagar a 0,75', () => {
  const s = setup();
  s.lyd.play({text: 'hund'});
  s.lyd.play({audio: 'x.m4a', text: 'y'}, {slow: true});
  assert.equal(s.spoken.length, 1);
  assert.deepEqual([s.els[0].src, s.els[0].playbackRate], ['x.m4a', .75]);
});
test('trecho de podcast começa no início e para no fim', () => {
  const s = setup(); let ended = 0;
  s.lyd.play({audio: 'https://p/ep.mp3', start: 60, end: 70}, {onEnd: () => ended++});
  s.els[0].onloadedmetadata(); assert.equal(s.els[0].currentTime, 60);
  s.els[0].currentTime = 69; s.tick(); assert.equal(ended, 0);
  s.els[0].currentTime = 70.1; s.tick();
  assert.equal(ended, 1); assert.ok(s.els[0].paused); assert.ok(!s.lyd.playing());
});
test('gravação falha: voz do aparelho, uma vez só; podcast falha: avisa', async () => {
  const s = setup({playFails: {name: 'NotSupportedError'}});
  s.lyd.play({audio: 'x', text: 'hej'}); s.els[0].onerror(); await soon();
  assert.deepEqual(s.spoken.map(x => x.text), ['hej']);
  let err = 0;
  s.lyd.play({audio: 'p', start: 1, end: 9}, {onError: () => err++}); await soon();
  assert.equal(err, 1); assert.equal(s.spoken.length, 1);
});
test('parar não dispara fim nem voz reserva', async () => {
  const s = setup({playFails: {name: 'AbortError'}}); let n = 0;
  s.lyd.play({audio: 'x', text: 'hej'}, {onEnd: () => n++, onError: () => n++});
  s.lyd.stop(); s.els[0].onended(); s.els[0].onerror(); await soon();
  assert.equal(n + s.spoken.length, 0);
});
test('uma depois da outra; parar interrompe a fila', () => {
  const s = setup();
  s.lyd.playAll([{text: 'a'}, {text: 'b'}, {text: 'c'}]);
  s.spoken[0].onEnd(); s.tick(); s.spoken[1].onEnd(); s.lyd.stop(); s.tick();
  assert.deepEqual(s.spoken.map(x => x.text), ['a', 'b']);
});
test('sem voz: avisa', () => { let e = 0; setup({voice: false}).lyd.play({text: 'a'}, {onError: () => e++}); assert.equal(e, 1); });
test('sons: a palavra tocada varia, passa por todas e fica fixa numa mesma aparição', () => {
  const q = {id: 'l-x', type: 'lyd', options: ['a', 'b', 'c'], sagt: {a: 'en a', b: 'en b', c: 'en c'}};
  for (let r = 0; r < 5; r++) assert.equal(new Set([0, 1, 2].map(i => resolve(q, r * 3 + i).say)).size, 3);
  assert.deepEqual(resolve(q, 4), resolve(q, 4));
  assert.equal(resolve(q, 1).say, 'en ' + resolve(q, 1).answers[0]);
});
test('sem voz só valem as gravadas', () => { assert.ok(playable({audio: 'x'}, false)); assert.ok(!playable({}, false)); assert.ok(playable({}, true)); });
