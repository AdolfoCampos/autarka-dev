'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { catalogar } = require('../../skills/catalogo.cjs');
const { generarTraspaso } = require('./traspaso.cjs');
const expediente = require('./expediente_demo_001.json');
const catalogo = catalogar();
const run = (f, previa) => generarTraspaso(f, catalogo, previa);
test('F1: un revisor del mismo expediente pero distinto del aprobador declarado se rechaza', () => {
  const f = structuredClone(expediente);
  f.f01.revisionHumanaSimulada.revisorId = f.f02.titularId;
  assert.throws(() => run(f), /no coincide con aprobador declarado/);
});
test('F1: segundo expediente no hereda Mafer ni conocimiento del piloto', () => {
  const f = JSON.parse(JSON.stringify(expediente).replaceAll('_001', '_002'));
  const a = run(expediente), b = run(f);
  assert.equal(b.estado, 'CANDIDATO_OFFLINE');
  assert.equal(b.f03.candidato.perfil.identidad.instanciaId, 'HIJA_DEMO_002');
  assert.notEqual(a.f03.candidato.perfil.conocimiento.datosClienteId, b.f03.candidato.perfil.conocimiento.datosClienteId);
  assert.deepEqual(b.f03.candidato.perfil.conocimiento.referencias, ['CON_DEMO_002_CATALOGO']);
  assert.deepEqual(b.f03.candidato.perfil.puestosEspecialidad.find(x => x.rol === 'Comercial').referencias, []);
  assert.equal(b.f03.candidato.oficina.instalable, false);
  assert.equal(b.f03.candidato.oficina.autoriza_ejecucion, false);
});
test('F1: propuesta sin revisión sigue siendo descriptiva, nunca aceptación', () => {
  const f = structuredClone(expediente);
  delete f.f01.revisionHumanaSimulada;
  const r = run(f);
  assert.equal(r.estado, 'CANDIDATO_OFFLINE');
  assert.equal(r.f01.revisionHumanaSimulada, null);
  assert.equal(r.f04.autorizaEjecucion, false);
  assert.equal(r.f03.candidato.oficina.instalable, false);
  assert.equal(r.propuestaInterna.derivacion.estado, 'PROPUESTA');
});
