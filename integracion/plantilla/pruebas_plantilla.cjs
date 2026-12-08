'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');
const { catalogar } = require('../../skills/catalogo.cjs');
const { compilarOficinas } = require('./compilar.cjs');
const plantilla = require('./plantilla.v1.json');
const matriz = require('./matriz_demo.json');
const hija = require('./hija_demo_001.json');

const catalogo = catalogar();

function compilar(m = matriz, h = hija, dev = catalogo) {
  return compilarOficinas([m, h], dev);
}

function oficina(manifiesto, tipo) {
  return manifiesto.oficinas.find(({ identidad }) => identidad.tipo === tipo);
}

test('compila matriz e hija con la misma plantilla y distintas selecciones DEV', () => {
  const manifiesto = compilar();
  assert.equal(manifiesto.version, 1);
  assert.equal(manifiesto.oficinas.length, 2);
  const m = oficina(manifiesto, 'MATRIZ');
  const h = oficina(manifiesto, 'HIJA');
  assert.equal(m.identidad.instanciaId, 'MATRIZ_DEMO');
  assert.equal(h.identidad.instanciaId, 'HIJA_DEMO_001');
  assert.equal(h.identidad.matrizId, m.identidad.instanciaId);
  assert.deepEqual(m.funcionesInternas, ['IMPLEMENTACION']);
  assert.deepEqual(h.funcionesInternas, []);
  assert.deepEqual(m.catalogoDev.map(({ name }) => name), ['consulta-memoria', 'entrega-segura']);
  assert.deepEqual(h.catalogoDev.map(({ name }) => name), ['entrega-segura']);
  for (const resultado of manifiesto.oficinas) {
    assert.deepEqual(resultado.puestosEspecialidad.map(({ rol }) => rol), ['Recepción', 'Dirección', 'Comercial']);
    for (const capa of plantilla.capas) assert.ok(Object.hasOwn(resultado, capa), capa);
    for (const descriptor of resultado.catalogoDev) {
      assert.deepEqual(Object.keys(descriptor), ['name', 'description', 'estado']);
      assert.equal(descriptor.estado, 'EN_CATALOGO_DEV');
      assert.ok(descriptor.description.length);
    }
    assert.equal(resultado.modo, 'OFFLINE_MOCK');
    assert.equal(resultado.infraestructura.proveedor, 'MOCK_LOCAL');
    assert.deepEqual(resultado.gobernanza.operacionesBloqueadas,
      ['REAL', 'CRM', 'WHATSAPP', 'API', 'ESCRITURA', 'CONTACTO', 'GASTO', 'INSTALACION']);
  }
});

test('informa una Skill ausente y rechaza las selecciones o los descriptores duplicados', () => {
  const sinSkill = catalogo.filter(({ name }) => name !== 'entrega-segura');
  const h = oficina(compilar(matriz, hija, sinSkill), 'HIJA');
  assert.equal(h.estado, 'PENDIENTE');
  assert.deepEqual(h.catalogoDev, [{ name: 'entrega-segura', estado: 'POR_VALIDAR' }]);
  assert.ok(h.referenciasFaltantes.some(({ capa, id }) => capa === 'catalogoDev' && id === 'entrega-segura'));
  assert.throws(() => compilar(matriz, { ...hija, skills: ['entrega-segura', 'entrega-segura'] }), /skills: duplicado/);
  assert.throws(() => compilar(matriz, hija, [...catalogo, catalogo[0]]), /catalogoDev: duplicado/);
});

test('marca referencias de negocio como pendientes y devuelve PREPARADO_OFFLINE para una matriz saneada', () => {
  const h = oficina(compilar(), 'HIJA');
  const mafer = h.puestosEspecialidad.find(({ rol }) => rol === 'Comercial').referencias;
  assert.deepEqual(mafer, [{ id: 'MAFER_R03', estado: 'POR_VALIDAR' }]);
  assert.ok(h.referenciasFaltantes.some(({ id, estado }) => id === 'MAFER_R03' && estado === 'POR_VALIDAR'));
  assert.equal(h.estado, 'PENDIENTE');

  const nueva = structuredClone(matriz);
  nueva.identidad.instanciaId = 'MATRIZ_DEMO_NUEVA';
  nueva.identidad.duenoId = 'DUENO_DEMO_NUEVA';
  nueva.competenciasTransversales = [];
  nueva.puestosEspecialidad.forEach((puesto) => { puesto.referencias = []; });
  nueva.conocimiento = { datosClienteId: 'DATOS_DEMO_NUEVA', referencias: [] };
  const preparada = oficina(compilarOficinas([nueva], catalogo), 'MATRIZ');
  assert.equal(preparada.estado, 'PREPARADO_OFFLINE');
  assert.deepEqual(preparada.referenciasFaltantes, []);
  assert.ok(preparada.gobernanza.operacionesBloqueadas.includes('INSTALACION'));
});

test('rechaza claves adicionales, permisos, valores ejecutables y rutas arbitrarias', () => {
  assert.throws(() => compilar({ ...matriz, autorizacion: true }), /perfil: claves esperadas/);
  assert.throws(() => compilar({ ...matriz, identidad: { ...matriz.identidad, permisos: [] } }), /identidad: claves esperadas/);
  assert.throws(() => compilar({ ...matriz, infraestructura: { proveedor: 'MOCK_LOCAL', comando: 'node' } }), /infraestructura: claves esperadas/);
  assert.throws(() => compilar({ ...matriz, gobernanza: { ...matriz.gobernanza, operacionesBloqueadas: [] } }), /gobernanza: claves esperadas/);
  assert.throws(() => compilar({ ...matriz, skills: ['../entrega-segura'] }), /skills: identificador inválido/);
  assert.throws(() => compilar({ ...matriz, competenciasTransversales: ['https://ejemplo.invalid/ref'] }), /competenciasTransversales: identificador inválido/);
});

test('rechaza modo, proveedor, versión y marco fuera de la plantilla', () => {
  assert.throws(() => compilar({ ...matriz, modo: 'REAL' }), /modo: valor permitido OFFLINE_MOCK/);
  assert.throws(() => compilar({ ...matriz, infraestructura: { proveedor: 'REAL' } }), /infraestructura.proveedor: valor permitido MOCK_LOCAL/);
  assert.throws(() => compilar({ ...matriz, version: '1' }), /version: valor permitido/);
  assert.throws(() => compilar({ ...matriz, gobernanza: { marco: 'OPERATIVO' } }), /gobernanza.marco: valor permitido/);
});

test('rechaza roles, IDs, tamaños y referencias inválidos', () => {
  const invalido = structuredClone(matriz);
  invalido.puestosEspecialidad[0].rol = 'Implementación';
  assert.throws(() => compilar(invalido), /puesto.rol: valor permitido/);
  invalido.puestosEspecialidad[0].rol = 'Dirección';
  assert.throws(() => compilar(invalido), /puesto.rol: duplicado/);
  assert.throws(() => compilar(matriz, { ...hija, identidad: { ...hija.identidad, instanciaId: 'MATRIZ_DEMO' } }), /identidad.instanciaId: identificador inválido/);
  assert.throws(() => compilar({ ...matriz, skills: ['a'.repeat(65)] }), /skills: identificador inválido/);
  assert.throws(() => compilar({ ...matriz, skills: Array(17).fill('entrega-segura') }), /skills: lista de hasta 16 elementos/);
  assert.throws(() => compilar({ ...matriz, skills: 'entrega-segura' }), /skills: lista/);
  assert.throws(() => compilar({ ...matriz, competenciasTransversales: ['COMP_DEMO_X', 'COMP_DEMO_X'] }), /competenciasTransversales: duplicado/);
});

test('detecta las tres colisiones entre oficinas y exige la matriz referenciada', () => {
  assert.throws(() => compilarOficinas([matriz, hija, structuredClone(hija)], catalogo), /identidad.instanciaId: duplicado/);
  assert.throws(() => compilar(matriz, { ...hija, identidad: { ...hija.identidad, duenoId: matriz.identidad.duenoId } }), /identidad.duenoId: duplicado/);
  assert.throws(() => compilar(matriz, { ...hija, conocimiento: { ...hija.conocimiento, datosClienteId: matriz.conocimiento.datosClienteId } }), /conocimiento.datosClienteId: duplicado/);
  assert.throws(() => compilarOficinas([hija], catalogo), /identidad.matrizId: matriz ausente/);
  assert.throws(() => compilar(matriz, { ...hija, identidad: { ...hija.identidad, matrizId: 'MATRIZ_DEMO_OTRA' } }), /identidad.matrizId: matriz ausente/);
});

test('produce objetos independientes para las oficinas, las entradas y las corridas', () => {
  const copiaMatriz = structuredClone(matriz);
  const copiaHija = structuredClone(hija);
  const copiaCatalogo = structuredClone(catalogo);
  const resultado = compilar(copiaMatriz, copiaHija, copiaCatalogo);
  const m = oficina(resultado, 'MATRIZ');
  const h = oficina(resultado, 'HIJA');
  const matrizAntes = structuredClone(m);
  h.identidad.idioma = 'es-ES';
  h.conocimiento.referencias[0].estado = 'ALTERADO';
  h.catalogoDev[0].description = 'Alterada';
  h.gobernanza.operacionesBloqueadas.pop();
  h.referenciasFaltantes[0].estado = 'ALTERADO';
  h.puestosEspecialidad[2].referencias[0].estado = 'ALTERADO';
  assert.deepEqual(m, matrizAntes);
  assert.deepEqual(copiaMatriz, matriz);
  assert.deepEqual(copiaHija, hija);
  assert.deepEqual(copiaCatalogo, catalogo);
  assert.notDeepEqual(resultado, compilar());
  assert.deepEqual(compilar(copiaMatriz, copiaHija, copiaCatalogo), compilar());
});

test('mantiene el JSON al reordenar oficinas, roles, Skills y descriptores', () => {
  const reordenada = structuredClone(matriz);
  reordenada.skills.reverse();
  reordenada.puestosEspecialidad.reverse();
  const alterna = compilarOficinas([hija, reordenada], [...catalogo].reverse());
  assert.equal(JSON.stringify(alterna), JSON.stringify(compilar()));
});

test('el compilador funciona sin acceso a red, sistema de archivos, procesos ni núcleo', () => {
  const codigo = readFileSync(path.join(__dirname, 'compilar.cjs'), 'utf8');
  const dependencias = [];
  const salida = runInNewContext(`${codigo}\nJSON.stringify(module.exports.compilarOficinas(JSON.parse(entradas), JSON.parse(catalogo)));`, {
    module: { exports: {} },
    entradas: JSON.stringify([matriz, hija]),
    catalogo: JSON.stringify(catalogo),
    require(nombre) {
      assert.equal(nombre, './plantilla.v1.json');
      dependencias.push(nombre);
      return plantilla;
    },
  }, { contextCodeGeneration: { strings: false, wasm: false } });
  assert.deepEqual(dependencias, ['./plantilla.v1.json']);
  assert.equal(salida, JSON.stringify(compilar()));
});
