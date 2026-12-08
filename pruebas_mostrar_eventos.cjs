'use strict';

const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');

const demo = path.join(__dirname, 'EVENTOS_DEMO.json');

function ejecutar(...args) {
  const resultado = spawnSync(process.execPath, [path.join(__dirname, 'mostrar_eventos.cjs'), ...args], {
    cwd: __dirname,
    encoding: 'utf8',
  });
  assert.ifError(resultado.error);
  return resultado;
}

function rechaza(...args) {
  const { status, stdout, stderr } = ejecutar(...args);
  assert.equal(status, 1);
  assert.equal(stdout, '');
  assert.equal(stderr.trim(), 'Entrada de eventos rechazada.');
}

function pruebaRechazo(nombre, modificar, serializar = JSON.stringify) {
  test(nombre, () => {
    const registro = JSON.parse(fs.readFileSync(demo, 'utf8'));
    modificar(registro);
    const directorio = fs.mkdtempSync(path.join(__dirname, 'prueba-eventos-'));
    const archivo = path.join(directorio, 'entrada.json');
    try {
      fs.writeFileSync(archivo, serializar(registro), { flag: 'wx' });
      rechaza(path.relative(__dirname, archivo));
    } finally {
      if (fs.existsSync(archivo)) fs.unlinkSync(archivo);
      fs.rmdirSync(directorio);
    }
  });
}

test('muestra la corrida válida por defecto y por ruta explícita', () => {
  for (const resultado of [ejecutar(), ejecutar(demo)]) {
    assert.equal(resultado.status, 0);
    assert.equal(resultado.stderr, '');
    assert.deepEqual(resultado.stdout.trimEnd().split(/\r?\n/), [
      '+0 ms | RECORRIDO | INICIO | OFFLINE_MOCK',
      '+891 ms | PROVEEDOR_PLAN | INICIO | OFFLINE_MOCK',
      '+891 ms | PROVEEDOR_PLAN | RESPUESTA | OFFLINE_MOCK',
      '+957 ms | PROVEEDOR_CIERRE | INICIO | OFFLINE_MOCK',
      '+957 ms | PROVEEDOR_CIERRE | RESPUESTA | OFFLINE_MOCK',
      '+957 ms | RECORRIDO | COMPLETADO | OFFLINE_MOCK',
      'Estado: PASS_OFFLINE_MOCK | Llamadas API reales: 0',
    ]);
  }
});

pruebaRechazo('secuencia alterada', (r) => { r.eventos[3].seq = 3; });
pruebaRechazo('payload inyectado', (r) => { r.eventos.at(-1).payload = 'NO_MOSTRAR'; });
pruebaRechazo('estado inválido', (r) => { r.eventos.at(-1).estado = 'NO_MOSTRAR'; });
pruebaRechazo('tipo desconocido', (r) => { r.eventos[0].tipo = 'NO_MOSTRAR'; });
pruebaRechazo('origen desconocido', (r) => { r.eventos[0].origen = 'NO_MOSTRAR'; });
pruebaRechazo('tiempo decreciente', (r) => { r.eventos.at(-1).ms -= 1; });
pruebaRechazo('clave extra en el resumen', (r) => { r.error = 'NO_MOSTRAR'; });
pruebaRechazo('resumen con llamadas reales', (r) => { r.llamadas_api_reales = 1; });
pruebaRechazo('JSON malformado', () => {}, () => '{ "NO_MOSTRAR": ');

test('rechaza una ruta fuera de alcance', () => {
  rechaza('../EVENTOS_DEMO.json');
});

test('rechaza una extensión no admitida', () => {
  rechaza('AGENTS.md');
});
