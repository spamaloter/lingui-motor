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
