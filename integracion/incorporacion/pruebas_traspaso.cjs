'use strict';

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');
const { catalogar } = require('../../skills/catalogo.cjs');
const { compilarOficinas } = require('../plantilla/compilar.cjs');
const plantilla = require('../plantilla/plantilla.v1.json');
const matriz = require('../plantilla/matriz_demo.json');
const expediente = require('./expediente_demo_001.json');
const { generarTraspaso } = require('./traspaso.cjs');

const catalogo = catalogar();

function traspaso(entrada = expediente, previa) {
  return generarTraspaso(entrada, catalogo, previa);
}

test('prellena por referencia y mapea una ficha válida al compilador existente', () => {
  const resultado = traspaso();
  assert.equal(resultado.estado, 'CANDIDATO_OFFLINE');
  assert.equal(resultado.expedienteId, 'EXP_DEMO_001');
  assert.deepEqual(resultado.f01.respuestas, expediente.f01.respuestas);
  assert.equal(Object.keys(resultado.f01.respuestas).length, 8);
  assert.equal(resultado.f02.prellenadoF01Ref, resultado.f01.ref);
  assert.ok(!Object.hasOwn(resultado.f02, 'respuestas'));
  assert.deepEqual(resultado.f02.fuentes, expediente.f02.fuentes);
  const { perfil, oficina, versionManifiesto } = resultado.f03.candidato;
  assert.equal(resultado.f03.ref, expediente.f03.ref);
  assert.equal(perfil.identidad.instanciaId, 'HIJA_DEMO_001');
  assert.equal(perfil.identidad.matrizId, matriz.identidad.instanciaId);
  assert.equal(perfil.identidad.duenoId, expediente.f02.duenoId);
  assert.equal(perfil.identidad.idioma, expediente.f02.idioma);
  assert.equal(perfil.identidad.zonaHoraria, expediente.f02.zonaHoraria);
  assert.deepEqual(perfil.conocimiento.referencias, ['CON_DEMO_001_CATALOGO']);
  assert.notEqual(perfil.conocimiento.datosClienteId, matriz.conocimiento.datosClienteId);
  assert.deepEqual(perfil.competenciasTransversales, []);
  const compilado = compilarOficinas([matriz, perfil], catalogo);
  assert.equal(versionManifiesto, compilado.version);
  assert.deepEqual(oficina, compilado.oficinas.find(({ identidad }) => identidad.tipo === 'HIJA'));
  assert.equal(oficina.estado, 'PENDIENTE');
  assert.equal(oficina.instalable, false);
  assert.equal(oficina.autoriza_ejecucion, false);
  assert.deepEqual(resultado.motivosStop, []);
});

test('conserva las decisiones como información y mantiene la exención y F04 como propuestas', () => {
  const resultado = traspaso();
  assert.equal(resultado.f01.propuestaLocal, 'CONDICIONADO');
  assert.equal(resultado.f01.revisionHumanaSimulada.resultado, 'APTO');
  assert.deepEqual(resultado.f04, {
    ...expediente.f04, estado: 'PROPUESTA_NO_AUTORIZANTE', autorizaEjecucion: false,
  });
  const propuesta = resultado.propuestaInterna;
  assert.deepEqual(propuesta.exencion, { tipo: 'EXENTO_PILOTO', estado: 'PROPUESTA', importe: 0, moneda: 'MXN' });
  assert.deepEqual(propuesta.exclusiones, ['PAGO', 'FACTURA', 'CONTRATACION', 'COBRO', 'ENVIO', 'ACCESO', 'DATO_REAL', 'INSTALACION']);
  assert.deepEqual(propuesta.derivacion, { desde: 'Dirección', hacia: 'IMPLEMENTACION', estado: 'PROPUESTA' });
  assert.equal(propuesta.faltantesRef, resultado.f03.ref);
  for (const campo of ['duracion', 'mensualidad', 'condiciones', 'privacidad', 'autorizacion']) {
    assert.ok(resultado.f03.faltantes.some((pendiente) => pendiente.campo === campo && pendiente.motivo === 'POR_VALIDAR'));
  }
  assert.ok(resultado.f03.faltantes.some(({ ref, motivo }) => ref === 'CON_DEMO_001_CATALOGO' && motivo === 'POR_VALIDAR'));
  for (const puerta of ['f05', 'f06', 'f07']) assert.ok(!Object.hasOwn(resultado, puerta));
});

test('detiene el traspaso ante datos de captura faltantes y formularios ausentes', () => {
  const entrada = structuredClone(expediente);
  delete entrada.f01.respuestas.resultadoMetrica;
  entrada.f02.sustitutoId = null;
  delete entrada.f02.fuentes[0].version;
  delete entrada.f04;
  const resultado = traspaso(entrada);
  assert.equal(resultado.estado, 'STOP');
  assert.equal(resultado.f03.candidato, null);
  assert.equal(resultado.propuestaInterna.derivacion, null);
  assert.equal(resultado.f04.ref, null);
  for (const [formulario, campo] of [['F01', 'respuestas.resultadoMetrica'], ['F02', 'sustitutoId'],
    ['F02', 'fuentes[0].version'], ['F04', 'ref'], ['F04', 'matrizAutoridadRef']]) {
    assert.ok(resultado.motivosStop.some((motivo) => motivo.formulario === formulario && motivo.campo === campo));
    assert.ok(resultado.f03.faltantes.some((motivo) => motivo.formulario === formulario && motivo.campo === campo));
  }
  const vacia = traspaso({ expedienteId: 'EXP_DEMO_001' });
  assert.equal(vacia.estado, 'STOP');
  assert.deepEqual([...new Set(vacia.motivosStop.map(({ formulario }) => formulario))], ['F01', 'F02', 'F03', 'F04']);
});

test('detiene cuando falta la fuente de catálogo referida o cuando F01 decide DIFERIR', () => {
  const sinFuente = traspaso({ ...expediente, f02: { ...expediente.f02, fuentes: [] } });
  assert.equal(sinFuente.estado, 'STOP');
  assert.ok(sinFuente.motivosStop.some(({ campo }) => campo === 'fuentes.catalogoF01'));
  for (const f01 of [
    { ...expediente.f01, propuestaLocal: 'DIFERIR' },
    { ...expediente.f01, revisionHumanaSimulada: { ...expediente.f01.revisionHumanaSimulada, resultado: 'DIFERIR' } },
  ]) {
    const resultado = traspaso({ ...expediente, f01 });
    assert.equal(resultado.estado, 'STOP');
    assert.deepEqual(resultado.motivosStop, [{ formulario: 'F01', motivo: 'DIFERIR' }]);
    assert.equal(resultado.f03.candidato, null);
  }
  const soloRevision = { ...expediente, f01: { ...expediente.f01, propuestaLocal: null } };
  assert.equal(traspaso(soloRevision).estado, 'CANDIDATO_OFFLINE');
});

test('repite el mismo expediente y mantiene STOP si cambió frente a la huella anterior', () => {
  const inicial = traspaso();
  assert.deepEqual(traspaso(structuredClone(expediente), inicial.revision), inicial);
  const cambio = { ...expediente, f02: { ...expediente.f02, tono: 'Conciso y formal' } };
  const resultado = traspaso(cambio, inicial.revision);
  assert.equal(resultado.expedienteId, inicial.expedienteId);
  assert.equal(resultado.estado, 'STOP');
  assert.deepEqual(resultado.revision, inicial.revision);
  assert.deepEqual(resultado.motivosStop, [{ formulario: 'F03', motivo: 'CONTENIDO_CAMBIADO_REQUIERE_REVISION' }]);
  assert.equal(resultado.f03.candidato, null);
  assert.deepEqual(traspaso(cambio, resultado.revision), resultado);
});

test('rechaza identidades cruzadas de formularios, dueño, fuente, responsable y revisión', () => {
  assert.throws(() => traspaso({ ...expediente, f03: { ref: 'F03_DEMO_002' } }), /F03.ref: valor inválido/);
  assert.throws(() => traspaso({ ...expediente, f02: { ...expediente.f02, duenoId: matriz.identidad.duenoId } }), /F02.duenoId: valor inválido/);
  assert.throws(() => traspaso({ ...expediente, f02: { ...expediente.f02, titularId: 'PERSONA_DEMO_002_TITULAR' } }), /F02.titularId: identificador inválido o cruzado/);
  const cruzada = [{ ...expediente.f02.fuentes[0], ref: 'CON_DEMO_002_CATALOGO' }];
  assert.throws(() => traspaso({ ...expediente, f02: { ...expediente.f02, fuentes: cruzada } }), /F02.fuentes\[0\].ref: identificador inválido o cruzado/);
  const duplicadas = [expediente.f02.fuentes[0], expediente.f02.fuentes[0]];
  assert.throws(() => traspaso({ ...expediente, f02: { ...expediente.f02, fuentes: duplicadas } }), /F02.fuentes.ref: referencia duplicada/);
  assert.throws(() => traspaso(expediente, { expedienteId: 'EXP_DEMO_002', huella: '0'.repeat(64) }), /revisionAnterior.expedienteId: valor inválido/);
});

test('rechaza aprobación, permiso, pago o aceptación externa inyectados', () => {
  assert.throws(() => traspaso({ ...expediente, f04: { ...expediente.f04, permiso: true } }), /F04: clave inesperada/);
  assert.throws(() => traspaso({ ...expediente, propuestaInterna: { pago: 0 } }), /ficha: clave inesperada/);
  assert.throws(() => traspaso({ ...expediente, f05: { aprobado: true } }), /ficha: clave inesperada/);
  const entrada = structuredClone(expediente);
  entrada.f02.fuentes[0].estado = 'APROBADO';
  assert.throws(() => traspaso(entrada), /F02.fuentes\[0\].estado: valor inválido/);
  entrada.f02.fuentes[0].estado = 'POR_VALIDAR';
  entrada.f01.respuestas.catalogoPreciosCondiciones.precios = 1;
  assert.throws(() => traspaso(entrada), /F01.respuestas.catalogoPreciosCondiciones.precios: valor inválido/);
  entrada.f01.respuestas.catalogoPreciosCondiciones.precios = 'POR_VALIDAR';
  entrada.f01.revisionHumanaSimulada.autoriza = true;
  assert.throws(() => traspaso(entrada), /F01.revisionHumanaSimulada: clave inesperada/);
});

test('la salida y la huella son deterministas y no modifican la ficha ni la matriz', () => {
  const entrada = Object.fromEntries(Object.entries(structuredClone(expediente)).reverse());
  entrada.f01.respuestas = Object.fromEntries(Object.entries(entrada.f01.respuestas).reverse());
  const antes = structuredClone(matriz);
  const primera = traspaso(entrada);
  assert.equal(JSON.stringify(primera), JSON.stringify(traspaso()));
  primera.f02.fuentes[0].estado = 'ALTERADO';
  assert.deepEqual(entrada, expediente);
  assert.deepEqual(matriz, antes);
  assert.equal(traspaso().f02.fuentes[0].estado, 'POR_VALIDAR');
});

test('traspasa en memoria con dependencias acotadas y omite la compilación ante STOP', () => {
  const codigo = readFileSync(path.join(__dirname, 'traspaso.cjs'), 'utf8');
  let compilaciones = 0;
  const dependencias = new Map([
    ['node:crypto', { createHash: crypto.createHash }],
    ['../plantilla/compilar.cjs', { compilarOficinas(perfiles, dev) {
      compilaciones += 1;
      return compilarOficinas(JSON.parse(JSON.stringify(perfiles)), JSON.parse(JSON.stringify(dev)));
    } }],
    ['../plantilla/matriz_demo.json', matriz],
    ['../plantilla/plantilla.v1.json', plantilla],
  ]);
  const salida = runInNewContext(`${codigo}
    const generar = module.exports.generarTraspaso;
    const dev = JSON.parse(catalogo);
    const incompleta = generar({ expedienteId: 'EXP_DEMO_001' }, dev);
    const completa = generar(JSON.parse(ficha), dev);
    JSON.stringify([incompleta.estado, completa]);`, {
    module: { exports: {} },
    ficha: JSON.stringify(expediente),
    catalogo: JSON.stringify(catalogo),
    require(nombre) {
      assert.ok(dependencias.has(nombre), nombre);
      return dependencias.get(nombre);
    },
  }, { contextCodeGeneration: { strings: false, wasm: false } });
  assert.equal(compilaciones, 1);
  assert.equal(salida, JSON.stringify(['STOP', traspaso()]));
});
