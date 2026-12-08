'use strict';

const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');
const { renderizarVista } = require('./vista.cjs');
const ejemplos = require('./EJEMPLOS_R059.json');

const cli = path.join(__dirname, 'vista_cli.cjs');
const casos = [['completa', 8, 'PREPARACION_INTERNA'], ['faltante', 8, 'FALTANTES'], ['ajena', 5, 'STOP']];

for (const [caso, cantidad, estado] of casos) {
  test(`muestra ${caso} con ${cantidad} pasos y estado final ${estado}`, () => {
    const salida = renderizarVista(ejemplos, caso);
    const proyeccion = ejemplos.find((entrada) => entrada.caso === caso);
    const pasos = salida.split('\n').filter((linea) => /^\d{2}\. /.test(linea));
    assert.equal(pasos.length, cantidad);
    assert.deepEqual(pasos, proyeccion.traza.map(({ orden, rol, accion, estado: estadoPaso }) =>
      `${String(orden).padStart(2, '0')}. ${rol} · ${accion} → ${estadoPaso}`));
    assert.match(salida, /^OFFLINE_MOCK · Orden PREPARAR_INCORPORACION_DEMO_001/);
    assert.ok(salida.includes(`Estado final · ${estado}`));
    assert.match(salida, /Modelo conectado false · CRM escrito false · Acción externa false/);
    assert.match(salida, /Instalación false · Autorización false · F05 NO_EJECUTADO · F07 NO_EJECUTADO/);
    if (caso === 'completa') {
      assert.match(salida, /PROPUESTO_NO_ASIGNADO_CRM/);
      assert.doesNotMatch(salida, /piloto completado/i);
    }
    if (caso === 'faltante') {
      assert.match(salida, /ESCALAR_O_PEDIR_FALTANTE/);
      assert.doesNotMatch(salida, /AGRUPAR_PENDIENTES|PREPARACION_INTERNA/);
    }
    if (caso === 'ajena') {
      assert.match(salida, /Recepción · VALIDAR_ORIGEN → RECHAZADO/);
      assert.match(salida, /Comercial quedó sin iniciar/);
      assert.doesNotMatch(salida, /DELEGAR_COMERCIAL|EVALUAR_FICHA_CON_R058/);
    }
  });
}

function rechazar(cambiar, error = /STOP_VISTA/) {
  const entradas = structuredClone(ejemplos);
  cambiar(entradas);
  assert.throws(() => renderizarVista(entradas, 'completa'), error);
}

test('rechaza prefijos truncados, pasos repetidos y secuencias alteradas', () => {
  rechazar((datos) => datos[0].traza.pop(), /completa\.traza: lista inválida/);
  rechazar((datos) => { datos[0].traza[4] = datos[0].traza[3]; }, /traza\[4\]: paso distinto/);
  rechazar((datos) => { datos[0].traza[1].orden = '2'; }, /traza\[1\]: paso distinto/);
  rechazar((datos) => datos[1].traza.reverse(), /faltante\.traza\[0\]: paso distinto/);
  rechazar((datos) => { datos[2].traza.push(datos[0].traza[5]); }, /ajena\.traza: lista inválida/);
});

test('rechaza cambios en rol, acción, estado de paso y estado final', () => {
  for (const [campo, valor] of [['rol', 'Comercial'], ['accion', 'DELEGAR_COMERCIAL'], ['estado', 'FIXTURE_LOCAL']]) {
    rechazar((datos) => { datos[0].traza[2][campo] = valor; }, /traza\[2\]: paso distinto/);
  }
  rechazar((datos) => { datos[0].estado = 'COMPLETADO'; }, /completa: modo, objetivo o estado/);
});

test('rechaza casos duplicados, objetivos y modos ajenos y selectores inexactos', () => {
  rechazar((datos) => { datos[1] = datos[0]; }, /caso inválido o duplicado/);
  rechazar((datos) => { datos[0].caso = 'otra'; }, /caso inválido o duplicado/);
  rechazar((datos) => { datos[0].objetivo = 'OTRA_ORDEN'; }, /completa: modo, objetivo o estado/);
  rechazar((datos) => { datos[0].modo = 'REAL'; }, /completa: modo, objetivo o estado/);
  for (const selector of [undefined, 'Completa', 'completa ', 'toString', './completa']) {
    assert.throws(() => renderizarVista(ejemplos, selector), /caso no admitido/);
  }
});

test('rechaza límites ausentes, alterados y valores de falso por coerción', () => {
  rechazar((datos) => { delete datos[0].limites; }, /proyección: campos inválidos/);
  rechazar((datos) => { delete datos[0].limites.crm_write; }, /limites: campos inválidos/);
  for (const clave of Object.keys(ejemplos[0].limites)) {
    rechazar((datos) => { datos[0].limites[clave] = true; }, /completa\.limites\./);
  }
  rechazar((datos) => { datos[0].limites.crm_write = 'false'; }, /limites\.crm_write/);
  rechazar((datos) => { datos[0].limites.f07 = 'EJECUTADO'; }, /limites\.f07/);
});

test('rechaza objetos malformados y campos adicionales en cualquier nivel', () => {
  for (const datos of [null, {}, '[]', [null, null, null]]) {
    assert.throws(() => renderizarVista(datos, 'completa'), /STOP_VISTA/);
  }
  rechazar((datos) => { datos[0].comando = 'ejecutar'; }, /proyección: campos inválidos/);
  rechazar((datos) => { datos[0].limites.api = false; }, /limites: campos inválidos/);
  rechazar((datos) => { datos[0].traza[0].payload = {}; }, /traza\[0\]: campos inválidos/);
  rechazar((datos) => { delete datos[0].traza[0]; datos[0].traza.extra = 1; }, /traza: elemento inválido/);
  rechazar((datos) => { datos[0].traza[0] = 1; }, /traza\[0\]: objeto requerido/);
});

test('rechaza accesores sin invocarlos y renderiza sin modificar el fixture', () => {
  let lecturas = 0;
  const acceso = () => { lecturas += 1; };
  rechazar((datos) => { Object.defineProperty(datos[0], 'objetivo', { get: acceso }); }, /proyección: campos inválidos/);
  rechazar((datos) => { Object.defineProperty(datos[0].traza, '0', { get: acceso }); }, /traza: elemento inválido/);
  assert.equal(lecturas, 0);
  const antes = JSON.stringify(ejemplos);
  const codigo = readFileSync(path.join(__dirname, 'vista.cjs'), 'utf8');
  const salida = runInNewContext(`${codigo}\nmodule.exports.renderizarVista(JSON.parse(fixture), 'completa');`, {
    module: { exports: {} }, fixture: antes,
  }, { contextCodeGeneration: { strings: false, wasm: false } });
  assert.equal(salida, renderizarVista(ejemplos, 'completa'));
  assert.equal(JSON.stringify(ejemplos), antes);
});

test('CLI usa el caso exacto, imprime sólo la vista y deja stdout vacío ante rechazo', () => {
  const ejecutar = (...args) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8' });
  for (const [caso] of casos) {
    const resultado = ejecutar(caso);
    assert.equal(resultado.status, 0);
    assert.equal(resultado.stderr, '');
    assert.equal(resultado.stdout, renderizarVista(ejemplos, caso));
  }
  for (const args of [[], ['COMPLETA'], ['../EJEMPLOS_R059.json'], ['completa', 'ajena']]) {
    const resultado = ejecutar(...args);
    assert.equal(resultado.status, 1);
    assert.equal(resultado.stdout, '');
    assert.match(resultado.stderr, /^STOP_VISTA/);
  }
});
