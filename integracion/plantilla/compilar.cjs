'use strict';

const plantilla = require('./plantilla.v1.json');

const MODO = 'OFFLINE_MOCK';
const PROVEEDOR = 'MOCK_LOCAL';
const BLOQUEOS = ['REAL', 'CRM', 'WHATSAPP', 'API', 'ESCRITURA', 'CONTACTO', 'GASTO', 'INSTALACION'];
const ID_MATRIZ = /^MATRIZ_DEMO(?:_[A-Z0-9]{1,16})?$/;
const ID_HIJA = /^HIJA_DEMO_[A-Z0-9]{1,16}$/;

function exigir(condicion, campo, motivo) {
  if (!condicion) throw new TypeError(`${campo}: ${motivo}`);
}

function objeto(valor, claves, campo) {
  exigir(valor && Object.getPrototypeOf(valor) === Object.prototype, campo, 'objeto requerido');
  const presentes = Reflect.ownKeys(valor);
  exigir(presentes.length === claves.length && claves.every((clave) => presentes.includes(clave)),
    campo, `claves esperadas ${claves.join(', ')}`);
  return valor;
}

function lista(valor, campo, maximo = 16) {
  exigir(Array.isArray(valor) && valor.length <= maximo, campo, `lista de hasta ${maximo} elementos`);
  return Array.from(valor);
}

function enumLocal(valor, opciones, campo) {
  exigir(opciones.includes(valor), campo, `valor permitido ${opciones.join(', ')}`);
  return valor;
}

function identificador(valor, patron, campo) {
  exigir(typeof valor === 'string' && patron.test(valor) && valor === valor.trim(), campo, 'identificador inválido');
  return valor;
}

function unicos(valores, campo) {
  exigir(new Set(valores).size === valores.length, campo, 'duplicado');
  return valores;
}

function ids(valores, patron, campo) {
  return unicos(lista(valores, campo).map((valor) => identificador(valor, patron, campo)), campo).sort();
}

function compilarPerfil(perfil, catalogo) {
  const { version, modo, skills, identidad, competenciasTransversales, puestosEspecialidad,
    conocimiento, infraestructura, gobernanza } = objeto(perfil, ['version', 'modo', 'skills', ...plantilla.capas], 'perfil');
  enumLocal(version, [plantilla.version], 'version');
  enumLocal(modo, [MODO], 'modo');

  const clavesIdentidad = ['tipo', 'instanciaId', 'duenoId', 'idioma', 'zonaHoraria'];
  const esHija = identidad?.tipo === 'HIJA';
  if (esHija) clavesIdentidad.push('matrizId');
  const datos = objeto(identidad, clavesIdentidad, 'identidad');
  const salidaIdentidad = {
    tipo: enumLocal(datos.tipo, plantilla.tipos, 'identidad.tipo'),
    instanciaId: identificador(datos.instanciaId, esHija ? ID_HIJA : ID_MATRIZ, 'identidad.instanciaId'),
    duenoId: identificador(datos.duenoId, /^DUENO_DEMO_[A-Z0-9_]{1,24}$/, 'identidad.duenoId'),
    idioma: enumLocal(datos.idioma, plantilla.idiomas, 'identidad.idioma'),
    zonaHoraria: enumLocal(datos.zonaHoraria, plantilla.zonasHorarias, 'identidad.zonaHoraria'),
  };
  if (esHija) salidaIdentidad.matrizId = identificador(datos.matrizId, ID_MATRIZ, 'identidad.matrizId');

  const faltantes = [];
  const dev = ids(skills, /^[a-z][a-z0-9-]{0,63}$/, 'skills').map((name) => {
    if (catalogo.has(name)) return { name, description: catalogo.get(name), estado: 'EN_CATALOGO_DEV' };
    faltantes.push({ capa: 'catalogoDev', id: name, estado: 'POR_VALIDAR' });
    return { name, estado: 'POR_VALIDAR' };
  });

  function referencias(valores, patron, capa) {
    return ids(valores, patron, capa).map((id) => {
      faltantes.push({ capa, id, estado: 'POR_VALIDAR' });
      return { id, estado: 'POR_VALIDAR' };
    });
  }

  const transversales = referencias(competenciasTransversales, /^COMP_DEMO_[A-Z0-9_]{1,24}$/, 'competenciasTransversales');
  const puestos = lista(puestosEspecialidad, 'puestosEspecialidad', plantilla.roles.length);
  exigir(puestos.length === plantilla.roles.length, 'puestosEspecialidad', 'se requieren los tres roles');
  const porRol = new Map(puestos.map((puesto) => {
    const { rol, referencias: declaradas } = objeto(puesto, ['rol', 'referencias'], 'puesto');
    return [enumLocal(rol, plantilla.roles, 'puesto.rol'), declaradas];
  }));
  exigir(porRol.size === puestos.length, 'puesto.rol', 'duplicado');
  const especialidades = plantilla.roles.map((rol) => ({
    rol,
    referencias: referencias(porRol.get(rol), /^(?:ESP_DEMO_[A-Z0-9_]{1,24}|MAFER_R03)$/, `puestosEspecialidad.${rol}`),
  }));

  const fuente = objeto(conocimiento, ['datosClienteId', 'referencias'], 'conocimiento');
  const datosClienteId = identificador(fuente.datosClienteId, /^DATOS_DEMO_[A-Z0-9_]{1,24}$/, 'conocimiento.datosClienteId');
  const fuentes = referencias(fuente.referencias, /^CON_DEMO_[A-Z0-9_]{1,24}$/, 'conocimiento');
  const { proveedor } = objeto(infraestructura, ['proveedor'], 'infraestructura');
  enumLocal(proveedor, [PROVEEDOR], 'infraestructura.proveedor');
  const { marco } = objeto(gobernanza, ['marco'], 'gobernanza');
  enumLocal(marco, plantilla.marcos, 'gobernanza.marco');

  return {
    estado: faltantes.length ? 'PENDIENTE' : 'PREPARADO_OFFLINE',
    alcance: 'CONFIGURACION_DESCRIPTIVA',
    instalable: false,
    autoriza_ejecucion: false,
    modo: MODO,
    identidad: salidaIdentidad,
    catalogoDev: dev,
    competenciasTransversales: transversales,
    puestosEspecialidad: especialidades,
    funcionesInternas: esHija ? [] : ['IMPLEMENTACION'],
    conocimiento: { datosClienteId, referencias: fuentes },
    infraestructura: { proveedor: PROVEEDOR },
    gobernanza: { marco, operacionesBloqueadas: [...BLOQUEOS] },
    referenciasFaltantes: faltantes,
  };
}

function compilarOficinas(perfiles, descriptoresDev) {
  const entradas = lista(perfiles, 'perfiles');
  exigir(entradas.length > 0, 'perfiles', 'se requiere al menos un perfil');
  // El adaptador obtiene los descriptores de catalogar(), fuera del compilador.
  const descriptores = lista(descriptoresDev, 'catalogoDev', 256);
  const catalogo = new Map(descriptores.map((descriptor) => {
    exigir(descriptor && Object.getPrototypeOf(descriptor) === Object.prototype, 'catalogoDev', 'descriptor inválido');
    const { name, description } = descriptor;
    identificador(name, /^[a-z][a-z0-9-]{0,63}$/, 'catalogoDev.name');
    exigir(typeof description === 'string' && description.trim().length > 0 && description.length <= 2048 && !/[\x00-\x1f\x7f]/.test(description), 'catalogoDev.description', 'texto descriptivo inválido');
    return [name, description];
  }));
  exigir(catalogo.size === descriptoresDev.length, 'catalogoDev', 'duplicado');
  const oficinas = entradas.map((perfil) => compilarPerfil(perfil, catalogo));
  const instancias = unicos(oficinas.map(({ identidad }) => identidad.instanciaId), 'identidad.instanciaId');
  unicos(oficinas.map(({ identidad }) => identidad.duenoId), 'identidad.duenoId');
  unicos(oficinas.map(({ conocimiento }) => conocimiento.datosClienteId), 'conocimiento.datosClienteId');
  // Las referencias CON_DEMO son conocimiento particular, no Skills comunes.
  unicos(oficinas.flatMap(({ conocimiento }) => conocimiento.referencias.map(({ id }) => id)), 'conocimiento.referencias');
  const porInstancia = new Map(oficinas.map((oficina) => [oficina.identidad.instanciaId, oficina]));
  for (const { identidad } of oficinas) {
    if (identidad.tipo === 'HIJA') {
      exigir(porInstancia.get(identidad.matrizId)?.identidad.tipo === 'MATRIZ', 'identidad.matrizId', 'matriz ausente en el lote');
    }
  }
  return { version: plantilla.version, oficinas: instancias.sort().map((id) => porInstancia.get(id)) };
}

module.exports = { compilarOficinas };
