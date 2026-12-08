'use strict';

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');
const { catalogar } = require('../../skills/catalogo.cjs');
const { generarTraspaso } = require('../incorporacion/traspaso.cjs');
const f05 = require('./f05.cjs');
const { ensayarPiloto } = require('./ensayo.cjs');
const escenario = require('./escenario_demo_001.json');
const ficha = require('../incorporacion/expediente_demo_001.json');

const catalogo = catalogar();
const entrada = { ...escenario, ficha };

function verificarStop(resultado, motivo, etapaF06 = 'NO_EJECUTADO') {
  assert.equal(resultado.estado, 'STOP');
  assert.equal(resultado.motivosStop[0].motivo, motivo);
  assert.equal(resultado.f06.estado, etapaF06);
  assert.equal(resultado.f06.aceptacion, null);
  assert.equal(resultado.limites.reintentoAutomatico, false);
}

test('compone el recorrido desde Recepción hasta la aceptación simulada y reproduce el JSON', () => {
  const resultado = ensayarPiloto(entrada, catalogo);
  assert.equal(resultado.expedienteId, 'EXP_DEMO_001');
  assert.deepEqual(resultado.recepcion, { origen: 'FIXTURE_LOCAL', clasificacion: 'INCORPORACION_A03' });
  assert.equal(resultado.comercial.entrevistaRef, ficha.f01.ref);
  assert.equal(resultado.comercial.recopilacionRef, ficha.f02.ref);
  assert.deepEqual(resultado.comercial.propuestaInterna.exencion, { tipo: 'EXENTO_PILOTO', estado: 'PROPUESTA', importe: 0, moneda: 'MXN' });
  assert.equal(resultado.revisionInformativa.estado, 'SIMULADA');
  assert.equal(resultado.direccion.hacia, 'IMPLEMENTACION');
  assert.equal(resultado.direccion.estado, 'DERIVACION_DESCRIPTIVA');
  assert.equal(resultado.plantilla.estado, 'PREPARADA_DESCRIPTIVA');
  assert.equal(resultado.plantilla.estadoOficina, 'PENDIENTE');
  assert.equal(resultado.plantilla.matrizId, 'MATRIZ_DEMO');
  assert.equal(resultado.plantilla.hijaId, 'HIJA_DEMO_001');
  assert.equal(resultado.f05.estado, 'CONFORME_SIMULADO');
  const { expedienteId, huellaCandidato, comprobaciones } = resultado.f05.evidencia;
  assert.equal(expedienteId, resultado.expedienteId);
  assert.equal(huellaCandidato, resultado.plantilla.huellaCandidato);
  assert.deepEqual(comprobaciones.map(({ criterio, resultado: marca }) => [criterio, marca]),
    f05.CRITERIOS_F05.map((criterio) => [criterio, 'PASS']));
  assert.notEqual(comprobaciones[0].observado.datosMatrizId, comprobaciones[0].observado.datosHijaId);
  assert.equal(resultado.instalacion.ensayo, 'SIMULADA');
  assert.equal(resultado.f06.estado, 'ACEPTACION_SIMULADA');
  assert.deepEqual(resultado.f06.aceptacion, escenario.aceptacionSimulada);
  assert.equal(resultado.faltantes.length, 7);
  assert.deepEqual(resultado.f06.guia.faltantes, resultado.faltantes);
  assert.equal(resultado.estado, 'ACEPTADO_SIMULADO');
  assert.equal(JSON.stringify(ensayarPiloto(structuredClone(entrada), catalogo)), JSON.stringify(resultado));
});

test('un candidato sin revisión completa se detiene antes de Dirección y F05', () => {
  const sinRevision = structuredClone(entrada);
  delete sinRevision.ficha.f01.revisionHumanaSimulada;
  const resultado = ensayarPiloto(sinRevision, catalogo);
  verificarStop(resultado, 'REVISION_SIMULADA_REQUERIDA');
  assert.equal(resultado.direccion, null);
  assert.equal(resultado.f05.estado, 'NO_EJECUTADO');
  const sinRevisor = structuredClone(entrada);
  delete sinRevisor.ficha.f01.revisionHumanaSimulada.revisorId;
  verificarStop(ensayarPiloto(sinRevisor, catalogo), 'TRASPASO_DETENIDO');
});

test('propaga faltantes de captura, DIFERIR y revisión de ficha cambiada', () => {
  const incompleta = structuredClone(entrada);
  delete incompleta.ficha.f02.sustitutoId;
  const faltante = ensayarPiloto(incompleta, catalogo);
  verificarStop(faltante, 'TRASPASO_DETENIDO');
  assert.ok(faltante.faltantes.some(({ formulario, campo }) => formulario === 'F02' && campo === 'sustitutoId'));
  const diferir = structuredClone(entrada);
  diferir.ficha.f01.propuestaLocal = 'DIFERIR';
  assert.ok(ensayarPiloto(diferir, catalogo).motivosStop[0].detalle.some(({ motivo }) => motivo === 'DIFERIR'));
  const cambiada = structuredClone(entrada);
  cambiada.revisionAnterior = generarTraspaso(ficha, catalogo).revision;
  cambiada.ficha.f02.tono = 'Sobrio';
  const resultado = ensayarPiloto(cambiada, catalogo);
  verificarStop(resultado, 'TRASPASO_DETENIDO');
  assert.ok(resultado.motivosStop[0].detalle.some(({ motivo }) => motivo === 'CONTENIDO_CAMBIADO_REQUIERE_REVISION'));
  assert.equal(resultado.instalacion.ensayo, 'NO_EJECUTADO');
});

test('rechaza configuración cruzada, revisión ajena y valores de autoridad inyectados', () => {
  const cruzada = structuredClone(entrada);
  cruzada.ficha.f02.duenoId = 'DUENO_DEMO_MATRIZ';
  verificarStop(ensayarPiloto(cruzada, catalogo), 'CONFIGURACION_INVALIDA');
  const revisionAjena = structuredClone(entrada);
  revisionAjena.ficha.f01.revisionHumanaSimulada.revisorId = 'PERSONA_DEMO_001_AJENA';
  verificarStop(ensayarPiloto(revisionAjena, catalogo), 'CONFIGURACION_INVALIDA');
  const autoridad = structuredClone(entrada);
  autoridad.ficha.f04.autorizacion = true;
  verificarStop(ensayarPiloto(autoridad, catalogo), 'CONFIGURACION_INVALIDA');
  assert.throws(() => ensayarPiloto({ ...entrada, evidenciaF05: true }, catalogo), /entrada: estructura o clave inválida/);
  assert.throws(() => ensayarPiloto({ ...entrada, origen: 'WHATSAPP' }, catalogo), /se requiere FIXTURE_LOCAL/);
});

test('F05 registra fallo crítico observado y bloquea la instalación simulada y F06', () => {
  const catalogoIncompleto = catalogo.filter(({ name }) => name !== 'entrega-segura');
  const resultado = ensayarPiloto(entrada, catalogoIncompleto);
  verificarStop(resultado, 'PRUEBA_CRITICA_FALLIDA');
  assert.equal(resultado.f05.estado, 'FALLO_SIMULADO');
  assert.equal(resultado.instalacion.ensayo, 'NO_EJECUTADO');
  assert.deepEqual(resultado.f05.evidencia.comprobaciones.at(-1), {
    criterio: 'CATALOGO_DEV', resultado: 'FAIL', observado: { faltanSkills: ['entrega-segura'] },
  });
  const traspaso = generarTraspaso(ficha, catalogo);
  traspaso.f03.candidato.perfil.conocimiento.referencias = ['CON_DEMO_MATRIZ'];
  const evidencia = f05.ejecutarF05(traspaso, escenario.aceptacionSimulada.huellaCandidato, catalogo);
  assert.equal(evidencia.comprobaciones[0].criterio, 'CONFIGURACION_F05');
  assert.equal(evidencia.comprobaciones[0].resultado, 'FAIL');
});

test('F06 queda pendiente sin aceptación o con negativa explícita', () => {
  for (const aceptacionSimulada of [null, { ...escenario.aceptacionSimulada, decision: 'NO_ACEPTAR' }]) {
    const resultado = ensayarPiloto({ ...entrada, aceptacionSimulada }, catalogo);
    assert.equal(resultado.estado, 'PENDIENTE_ACEPTACION');
    assert.equal(resultado.f05.estado, 'CONFORME_SIMULADO');
    assert.equal(resultado.f06.estado, 'PENDIENTE');
    assert.deepEqual(resultado.f06.aceptacion, aceptacionSimulada);
    assert.ok(resultado.f06.guia.instrucciones.length);
  }
});

test('F06 rechaza la aceptación con expediente, huella o aceptante ajenos', () => {
  for (const cambio of [{ expedienteId: 'EXP_DEMO_002' }, { huellaCandidato: '0'.repeat(64) },
    { aceptanteId: 'PERSONA_DEMO_002_REVISOR' }]) {
    const resultado = ensayarPiloto({ ...entrada, aceptacionSimulada: { ...escenario.aceptacionSimulada, ...cambio } }, catalogo);
    verificarStop(resultado, 'ACEPTACION_CRUZADA');
    assert.equal(resultado.f05.estado, 'CONFORME_SIMULADO');
  }
  assert.throws(() => ensayarPiloto({ ...entrada, aceptacionSimulada: true }, catalogo), /aceptacionSimulada: estructura/);
});

// Sustituye la salida interna de F05 con un cargador acotado. La API pública carece de un campo de evidencia.
function ejecutarConF05(sustituir, entradaLocal = entrada) {
  let intentos = 0;
  const codigo = readFileSync(path.join(__dirname, 'ensayo.cjs'), 'utf8');
  const dependencias = new Map([
    ['node:crypto', crypto],
    ['../incorporacion/traspaso.cjs', { generarTraspaso(datos, dev, previa) {
      return generarTraspaso(structuredClone(datos), structuredClone(dev), structuredClone(previa));
    } }],
    ['./f05.cjs', { ...f05, ejecutarF05(traspaso, huella, dev) {
      intentos += 1;
      return sustituir(traspaso, huella, structuredClone(dev));
    } }],
  ]);
  const salida = runInNewContext(`${codigo}\nJSON.stringify(module.exports.ensayarPiloto(JSON.parse(entrada), JSON.parse(dev)));`, {
    module: { exports: {} }, entrada: JSON.stringify(entradaLocal), dev: JSON.stringify(catalogo),
    require(nombre) {
      assert.ok(dependencias.has(nombre), nombre);
      return dependencias.get(nombre);
    },
  }, { contextCodeGeneration: { strings: false, wasm: false } });
  return { resultado: JSON.parse(salida), intentos };
}

test('ausencia, comprobaciones incompletas y evidencia cruzada impiden F06', () => {
  const casos = [
    ['EVIDENCIA_AUSENTE', () => null],
    ['EVIDENCIA_INCOMPLETA', (t, huella, dev) => {
      const evidencia = f05.ejecutarF05(t, huella, dev);
      evidencia.comprobaciones.pop();
      return evidencia;
    }],
    ['EVIDENCIA_CRUZADA', (t, huella, dev) => ({ ...f05.ejecutarF05(t, huella, dev), expedienteId: 'EXP_DEMO_002' })],
    ['EVIDENCIA_CRUZADA', (t, huella, dev) => ({ ...f05.ejecutarF05(t, huella, dev), huellaCandidato: '0'.repeat(64) })],
  ];
  for (const [motivo, sustituir] of casos) {
    const { resultado, intentos } = ejecutarConF05(sustituir);
    verificarStop(resultado, motivo);
    assert.equal(resultado.f05.estado, 'INDETERMINADO');
    assert.equal(resultado.instalacion.ensayo, 'NO_EJECUTADO');
    assert.equal(intentos, 1);
  }
});

test('una interrupción ambigua preserva solo evidencia conocida y carece de reintento', () => {
  const reportada = ejecutarConF05(f05.ejecutarF05, { ...entrada, interrupcion: 'F05' });
  verificarStop(reportada.resultado, 'INTERRUPCION_AMBIGUA');
  assert.equal(reportada.intentos, 0);
  assert.equal(reportada.resultado.f05.evidencia, null);
  const fallida = ejecutarConF05(() => { throw new Error('interrumpida'); });
  verificarStop(fallida.resultado, 'INTERRUPCION_AMBIGUA');
  assert.equal(fallida.intentos, 1);
  assert.equal(fallida.resultado.f05.evidencia, null);
  const posterior = ensayarPiloto({ ...entrada, interrupcion: 'F06' }, catalogo);
  verificarStop(posterior, 'INTERRUPCION_AMBIGUA', 'INDETERMINADO');
  assert.equal(posterior.f05.estado, 'CONFORME_SIMULADO');
  assert.equal(posterior.f06.guia, null);
});

test('la aceptación simulada conserva los bloqueos y el ensayo se limita a dependencias en memoria', () => {
  const { resultado, intentos } = ejecutarConF05(f05.ejecutarF05);
  assert.equal(intentos, 1);
  assert.equal(resultado.estado, 'ACEPTADO_SIMULADO');
  assert.equal(resultado.limites.autorizaEjecucionReal, false);
  assert.deepEqual(resultado.limites.operacionesBloqueadas, f05.OPERACIONES_BLOQUEADAS);
  assert.deepEqual(resultado.costeIncremental, { importe: 0, moneda: 'MXN' });
  assert.equal(resultado.instalacion.instanciaReal, 'NO_EJECUTADO');
  assert.equal(resultado.f05.instanciaReal, 'NO_EJECUTADO');
  assert.equal(resultado.f06.instanciaReal, 'NO_EJECUTADO');
  assert.equal(resultado.f07.estado, 'NO_EJECUTADO');
  assert.equal(Object.hasOwn(resultado, 'eventos'), false);
  assert.throws(() => ensayarPiloto({ ...entrada, activar: true }, catalogo), /entrada: estructura o clave inválida/);
});

// F1: pruebas nuevas sobre la frontera F05, sin repetir las suites 005/006.
test('F1: F05 recalcula la huella del candidato y detecta una huella ajena', () => {
  const t = generarTraspaso(ficha, catalogo);
  const e = f05.ejecutarF05(t, '0'.repeat(64), catalogo);
  assert.equal(e.comprobaciones.find(p => p.criterio === 'EXPEDIENTE_Y_CANDIDATO').resultado, 'FAIL');
});

test('F1: F05 detecta propuesta alterada y estado F04 inconsistente', () => {
  const t = generarTraspaso(ficha, catalogo);
  t.propuestaInterna.exclusiones = [];
  t.f04.estado = 'APROBADO';
  const e = f05.ejecutarF05(t, f05.huellaDeCandidato(t), catalogo);
  assert.equal(e.comprobaciones.find(p => p.criterio === 'REVISION_Y_PROPUESTA').resultado, 'FAIL');
  assert.equal(e.comprobaciones.find(p => p.criterio === 'BLOQUEOS').resultado, 'FAIL');
});

test('F1: un PASS con evidencia vacía o primitiva no permite F06', () => {
  for (const observado of [false, '', {}, []]) {
    const { resultado, intentos } = ejecutarConF05((t, huella, dev) => {
      const e = f05.ejecutarF05(t, huella, dev);
      e.comprobaciones[0].observado = observado;
      return e;
    });
    verificarStop(resultado, 'EVIDENCIA_INCOMPLETA');
    assert.equal(intentos, 1);
    assert.equal(resultado.instalacion.ensayo, 'NO_EJECUTADO');
  }
});
