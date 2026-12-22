import {test} from 'node:test';
import assert from 'node:assert/strict';
import {check, normalize} from '../js/check.js';

const q = {type: 'lacuna', answers: ["j'étais"]};

test('apóstrofo tipográfico vale', () => assert.equal(check(q, 'j’étais').ok, true));
test('maiúscula, espaço e ponto final não contam', () => assert.equal(check(q, "  J'étais. ").ok, true));
test('acento conta e é sinalizado', () => assert.deepEqual(check(q, "j'etais"), {ok: false, accentOnly: true}));
test('œ e oe equivalem', () => assert.equal(check({type: 'lacuna', answers: ['sœur']}, 'soeur').ok, true));
test('escolha compara pelo texto da opção', () => assert.equal(check({type: 'escolha', answers: ['dont']}, 'dont').ok, true));
test('erro de verdade', () => assert.deepEqual(check(q, 'je suis'), {ok: false, accentOnly: false}));
test('qualquer resposta aceita da lista vale', () => assert.equal(check({type: 'lacuna', answers: ['a', 'b c']}, 'B  c').ok, true));
test('resposta vazia é erro sem aviso de acento', () => assert.deepEqual(check(q, '   '), {ok: false, accentOnly: false}));
test('normalize junta espaços duplos internos', () => assert.equal(normalize('il  a   été'), 'il a été'));

test('transforma ignora vírgula esquecida', () => assert.equal(
  check({type: 'transforma', answers: ["Si tu m'avais appelé, je serais venu"]}, "Si tu m'avais appelé je serais venu").ok, true));
test('lacuna aceita o pronome elidido digitado junto', () => assert.equal(
  check({type: 'lacuna', prompt: "Quand j'___ (être) enfant.", answers: ['étais']}, 'J’étais').ok, true));
test('lacuna aceita a palavra anterior digitada junto', () => assert.equal(
  check({type: 'lacuna', prompt: 'Hier soir, nous ___ (regarder) un film.', answers: ['regardions']}, 'nous regardions').ok, true));
test('lacuna: vírgula ainda conta fora de transforma', () => assert.equal(
  check({type: 'lacuna', prompt: 'x ___', answers: ['a b']}, 'a, b').ok, false));

test('italiano: lacuna depois de l\' aceita a palavra sozinha ou com o artigo', () => {
  const it = {type: 'lacuna', prompt: "Ho visto l'___ di Marco.", answers: ['amico']};
  for (const g of ['amico', "l'amico", 'l’amico']) assert.equal(check(it, g).ok, true, g);
});
test('italiano: apóstrofo tipográfico em all’una', () =>
  assert.equal(check({type: 'lacuna', prompt: 'Ci vediamo ___.', answers: ["all'una"]}, 'all’una').ok, true));
test('italiano: perche sem acento não vale, mas avisa que é só o acento', () =>
  assert.deepEqual(check({type: 'lacuna', prompt: '___ non vieni?', answers: ['Perché']}, 'perche'), {ok: false, accentOnly: true}));

test("«E'» no lugar de «È» é quase (hábito de quem não tem acento no teclado)", () => {
  const q = {type: 'lacuna', prompt: '___ già partito il treno?', answers: ['È']};
  assert.deepEqual(check(q, "E'"), {ok: false, accentOnly: true});
  assert.deepEqual(check({type: 'transforma', prompt: 'x', answers: ['Lui è qui e perché no']}, "lui e' qui e perche' no"), {ok: false, accentOnly: true});
});

test("«pò» no lugar de «po'» é quase", () =>
  assert.deepEqual(check({type: 'lacuna', prompt: 'Mi dai un ___ di acqua?', answers: ["po'"]}, 'pò'), {ok: false, accentOnly: true}));

test("apóstrofo de verdade não vira acento: «l'amico» continua certo", () =>
  assert.deepEqual(check({type: 'lacuna', prompt: 'Ho visto ___ di Marco.', answers: ["l'amico"]}, "l'amico"), {ok: true, accentOnly: false}));
