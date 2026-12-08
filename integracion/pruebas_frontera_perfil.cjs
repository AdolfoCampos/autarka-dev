'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { ejecutarIntegrado } = require('./recorrido.cjs');
const { consulta, skills } = require('./perfil_demo.json');
const muestra = require('../EVENTOS_DEMO.json');

function escenario({ leerPuente, leerNucleo } = {}) {
  const pasos = [];
  const payloads = [];
  const cfg = { perfil_nucleo: 'MIANUARIO' };
  const marcadorAlcance = 'METADATO_SINTETICO_SOLO_NUCLEO';
  const ui = { perfil: 'MIANUARIO' };
  const salidaMock = {
    origen: 'OFFLINE_MOCK', modelo_conectado: false, escrituras: false,
    autoriza_ejecucion: false, llamadas_mock: muestra.llamadas_mock, cotejo: muestra.cotejo_mock,
  };
  const kernel = {
    r4a_scope_() {
      pasos.push('kernel.r4a_scope_');
      assert.equal(this, kernel);
      return leerNucleo ? leerNucleo() : { perfil: 'MIANUARIO', marcadorAlcance };
    },
  };
  const bridge = {
    perfil() {
      pasos.push('bridge.perfil');
      assert.equal(this, bridge);
      return leerPuente ? leerPuente() : cfg;
    },
    ejecutar(entrada) {
      pasos.push('bridge.ejecutar');
      assert.deepEqual(Object.keys(entrada).sort(), ['cfg', 'kernel', 'provider', 'ui']);
      assert.equal(entrada.cfg, cfg);
      assert.equal(entrada.kernel, kernel);
      assert.equal(entrada.ui, ui);
      // Sigue el patrón PLAN/CIERRE del mock local del observador.
      entrada.provider.complete('PLAN', { solicitud: 'SINTETICA' });
      entrada.provider.complete('CIERRE', {});
      return salidaMock;
    },
  };
  const provider = {
    modo: 'MOCK_LOCAL', perfil: 'MIANUARIO',
    complete(etapa, payload) {
      pasos.push('provider.complete');
      payloads.push({ etapa, payload });
      return '{}';
    },
  };
  return { entrada: { bridge, kernel, ui, provider, consulta, skills }, pasos, payloads, salidaMock, marcadorAlcance };
}

function verificarStop({ entrada, pasos, payloads }, codigo, lecturas) {
  assert.throws(() => ejecutarIntegrado(entrada), (error) => {
    assert.equal(error.message, `STOP_INTEGRACION_${codigo}`);
    assert.equal(Object.hasOwn(error, 'eventos'), false);
    return true;
  });
  assert.deepEqual(pasos, lecturas);
  assert.equal(pasos.filter((paso) => paso === 'bridge.ejecutar').length, 0);
  assert.equal(pasos.filter((paso) => paso === 'provider.complete').length, 0);
  assert.deepEqual(payloads, []);
}

const ambasLecturas = ['bridge.perfil', 'kernel.r4a_scope_'];

test('rechaza el núcleo AUTARKA ante el puente MIANUARIO aunque UI y proveedor declaren MIANUARIO', () => {
  verificarStop(escenario({ leerNucleo: () => ({ perfil: 'AUTARKA' }) }), 'PERFIL_INCOMPATIBLE', ambasLecturas);
});

test('rechaza la ausencia del método de alcance o del núcleo', () => {
  const sinMetodo = escenario();
  delete sinMetodo.entrada.kernel.r4a_scope_;
  verificarStop(sinMetodo, 'ALCANCE_NUCLEO', ['bridge.perfil']);
  const sinNucleo = escenario();
  delete sinNucleo.entrada.kernel;
  verificarStop(sinNucleo, 'ALCANCE_NUCLEO', ['bridge.perfil']);
});

test('rechaza alcances ausentes, malformados o con identidad implícita', () => {
  const valores = [undefined, null, 'MIANUARIO', {}, { perfil: 1 }, { perfil: 'MIANUARIO ' },
    Object.assign([], { perfil: 'MIANUARIO' }), Object.create({ perfil: 'MIANUARIO' }),
    { get perfil() { throw Error('DETALLE_SINTETICO'); } }];
  for (const valor of valores) {
    verificarStop(escenario({ leerNucleo: () => valor }), 'ALCANCE_NUCLEO', ambasLecturas);
  }
});

test('una excepción de alcance se detiene tras una sola lectura y sin exponer su detalle', () => {
  const datos = escenario({ leerNucleo() { throw Error('DETALLE_SINTETICO'); } });
  verificarStop(datos, 'ALCANCE_NUCLEO', ambasLecturas);
});

test('rechaza método o perfil de puente ausentes y lecturas fallidas', () => {
  const sinMetodo = escenario();
  delete sinMetodo.entrada.bridge.perfil;
  verificarStop(sinMetodo, 'PERFIL_PUENTE', []);
  for (const valor of [undefined, {}, { perfil_nucleo: true }, { perfil_nucleo: 'MIANUARIO ' }]) {
    verificarStop(escenario({ leerPuente: () => valor }), 'PERFIL_PUENTE', ['bridge.perfil']);
  }
  const fallida = escenario({ leerPuente() { throw Error('DETALLE_SINTETICO'); } });
  verificarStop(fallida, 'PERFIL_PUENTE', ['bridge.perfil']);
});

test('rechaza perfiles de puente fuera de MIANUARIO aun si el núcleo coincidiría', () => {
  for (const perfil of ['AUTARKA', 'MIANUARIO_001']) {
    const datos = escenario({ leerPuente: () => ({ perfil_nucleo: perfil }), leerNucleo: () => ({ perfil }) });
    verificarStop(datos, 'PERFIL_PUENTE_NO_SOPORTADO', ['bridge.perfil']);
  }
});

test('MIANUARIO compatible conserva la salida y los eventos de un recorrido mock local', () => {
  const datos = escenario();
  const resultado = ejecutarIntegrado(datos.entrada);
  assert.deepEqual(datos.pasos, [...ambasLecturas, 'bridge.ejecutar', 'provider.complete', 'provider.complete']);
  assert.deepEqual(datos.payloads, [{ etapa: 'PLAN', payload: { solicitud: 'SINTETICA' } }, { etapa: 'CIERRE', payload: {} }]);
  assert.deepEqual(Object.keys(resultado).sort(), ['contexto', 'estado', 'eventos', 'resultado']);
  assert.equal(resultado.estado, 'COMPLETADO_MOCK');
  assert.deepEqual(resultado.resultado, datos.salidaMock);
  assert.equal(resultado.contexto.autoriza_ejecucion, false);
  const sinTiempo = (eventos) => eventos.map(({ ms, ...evento }) => evento);
  assert.deepEqual(sinTiempo(resultado.eventos), sinTiempo(muestra.eventos));
  assert.ok(!JSON.stringify(resultado).includes(datos.marcadorAlcance));
});
