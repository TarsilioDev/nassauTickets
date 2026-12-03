import test from 'node:test';
import assert from 'node:assert/strict';
import {
  escolherProximoTipo, montarCodigo, podeTransitar, dentroDoExpediente, textoDeAudio,
} from '../src/services/regras.js';

test('alternância [SP] -> [SE|SG] -> [SP] -> [SE|SG]', () => {
  const fila = { SP: 2, SE: 1, SG: 3 };
  let ultimo = null;
  const chamadas = [];
  for (let i = 0; i < 6; i++) {
    const disp = Object.keys(fila).filter((t) => fila[t] > 0);
    const t = escolherProximoTipo(disp, ultimo);
    if (!t) break;
    fila[t]--;
    ultimo = t === 'SP' ? 'SP' : 'OUTRAS';
    chamadas.push(t);
  }
  assert.deepEqual(chamadas, ['SP', 'SE', 'SP', 'SG', 'SG', 'SG']);
});

test('SE vem antes de SG depois de uma SP', () => {
  assert.equal(escolherProximoTipo(['SG', 'SE'], 'SP'), 'SE');
});

test('sem SP na fila, chama SE/SG mesmo na vez de SP', () => {
  assert.equal(escolherProximoTipo(['SG'], null), 'SG');
  assert.equal(escolherProximoTipo(['SG', 'SE'], 'OUTRAS'), 'SE');
});

test('sem SE/SG na vez deles, chama SP', () => {
  assert.equal(escolherProximoTipo(['SP'], 'SP'), 'SP');
});

test('fila vazia retorna null', () => {
  assert.equal(escolherProximoTipo([], null), null);
});

test('numeração YYMMDD-PPSQ', () => {
  assert.equal(montarCodigo(new Date(2026, 11, 2), 'SP', 7), '261202-SP007');
  assert.equal(montarCodigo(new Date(2027, 0, 9), 'SG', 123), '270109-SG123');
});

test('máquina de estados', () => {
  assert.ok(podeTransitar('AGUARDANDO', 'CHAMADA'));
  assert.ok(podeTransitar('CHAMADA_NOVAMENTE', 'NAO_COMPARECEU'));
  assert.ok(!podeTransitar('CHAMADA', 'ATENDIDA'));
  assert.ok(!podeTransitar('ATENDIDA', 'CHAMADA'));
});

test('expediente 7h às 17h', () => {
  assert.ok(dentroDoExpediente(new Date(2026, 11, 2, 7, 0)));
  assert.ok(!dentroDoExpediente(new Date(2026, 11, 2, 6, 59)));
  assert.ok(!dentroDoExpediente(new Date(2026, 11, 2, 17, 0)));
});

test('áudio da última chamada', () => {
  const t = textoDeAudio({ tipo: 'SP', sequencia: 3, guiche: 2, ultimaChamada: true });
  assert.match(t, /^Última chamada\./);
  assert.match(t, /guichê 2/);
});
