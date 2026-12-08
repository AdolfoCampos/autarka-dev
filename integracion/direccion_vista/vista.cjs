'use strict';

const objetivo = 'PREPARAR_INCORPORACION_DEMO_001';
const modo = 'OFFLINE_MOCK';
const limites = {
  modelo_conectado: false,
  crm_write: false,
  external_action: false,
  autorizaEjecucion: false,
  instalacion: false,
  f05: 'NO_EJECUTADO',
  f07: 'NO_EJECUTADO',
};

// Patrones cerrados para las tres proyecciones F1 r0.59 de este fixture.
const inicio = [
  ['Dirección', 'RECIBIR_OBJETIVO', 'ACEPTADO_LOCAL'],
  ['Dirección', 'CONSULTAR_BRAIN', 'LECTURA_LOCAL'],
  ['Dirección', 'DELEGAR_RECEPCION', 'PROPUESTA_LOCAL'],
];
const pasoComercial = [
  ['Recepción', 'SELECCIONAR_FICHA_A03', 'FIXTURE_LOCAL'],
  ['Dirección', 'DELEGAR_COMERCIAL', 'PROPUESTA_LOCAL'],
];
const informe = ['Dirección', 'EMITIR_INFORME', 'LOCAL_NO_AUTORIZANTE'];
const casos = {
  completa: {
    estado: 'PREPARACION_INTERNA',
    resumen: 'Dirección propuso agrupar los pendientes. Asignaciones registradas en CRM: ninguna.',
    pasos: [...inicio, ...pasoComercial,
      ['Comercial', 'EVALUAR_FICHA_CON_R058', 'PREPARACION_INTERNA'],
      ['Dirección', 'AGRUPAR_PENDIENTES', 'PROPUESTO_NO_ASIGNADO_CRM'], informe],
  },
  faltante: {
    estado: 'FALTANTES',
    resumen: 'Comercial dejó la evaluación pendiente. Dirección registró un escalamiento o una pregunta por el dato faltante.',
    pasos: [...inicio, ...pasoComercial,
      ['Comercial', 'EVALUAR_FICHA_CON_R058', 'FALTANTES'],
      ['Dirección', 'ESCALAR_O_PEDIR_FALTANTE', 'FALTANTES'], informe],
  },
  ajena: {
    estado: 'STOP',
    resumen: 'Recepción rechazó el origen del expediente. Comercial quedó sin iniciar.',
    pasos: [...inicio,
      ['Recepción', 'VALIDAR_ORIGEN', 'RECHAZADO'],
      ['Dirección', 'DETENER', 'EXPEDIENTE_AJENO']],
  },
};

function exigir(condicion, campo) {
  if (!condicion) throw new TypeError(`STOP_VISTA · ${campo}`);
}

function leerObjeto(valor, claves, campo) {
  exigir(valor !== null && typeof valor === 'object' && Object.getPrototypeOf(valor) === Object.prototype, `${campo}: objeto requerido`);
  const descriptores = Object.getOwnPropertyDescriptors(valor);
  exigir(Reflect.ownKeys(descriptores).length === claves.length && claves.every((clave) =>
    Object.hasOwn(descriptores, clave) && Object.hasOwn(descriptores[clave], 'value')), `${campo}: campos inválidos`);
  return Object.fromEntries(claves.map((clave) => [clave, descriptores[clave].value]));
}

function leerLista(valor, cantidad, campo) {
  exigir(Array.isArray(valor) && valor.length === cantidad && Reflect.ownKeys(valor).length === cantidad + 1, `${campo}: lista inválida`);
  return Array.from({ length: cantidad }, (_, indice) => {
    const descriptor = Object.getOwnPropertyDescriptor(valor, indice);
    exigir(descriptor && Object.hasOwn(descriptor, 'value'), `${campo}: elemento inválido`);
    return descriptor.value;
  });
}

function renderizarVista(ejemplos, caso) {
  exigir(typeof caso === 'string' && Object.hasOwn(casos, caso), 'caso no admitido');
  const validados = new Map();
  for (const entrada of leerLista(ejemplos, Object.keys(casos).length, 'ejemplos')) {
    const proyeccion = leerObjeto(entrada, ['modo', 'objetivo', 'caso', 'estado', 'traza', 'limites'], 'proyección');
    const nombre = proyeccion.caso;
    exigir(typeof nombre === 'string' && Object.hasOwn(casos, nombre) && !validados.has(nombre), 'caso inválido o duplicado');
    exigir(proyeccion.modo === modo && proyeccion.objetivo === objetivo && proyeccion.estado === casos[nombre].estado, `${nombre}: modo, objetivo o estado`);

    const limitesLeidos = leerObjeto(proyeccion.limites, Object.keys(limites), `${nombre}.limites`);
    for (const [clave, esperado] of Object.entries(limites)) {
      exigir(limitesLeidos[clave] === esperado, `${nombre}.limites.${clave}`);
    }

    const patrones = casos[nombre].pasos;
    const pasos = leerLista(proyeccion.traza, patrones.length, `${nombre}.traza`).map((entradaPaso, indice) => {
      const campo = `${nombre}.traza[${indice}]`;
      const paso = leerObjeto(entradaPaso, ['orden', 'rol', 'accion', 'estado'], campo);
      const [rol, accion, estado] = patrones[indice];
      exigir(paso.orden === indice + 1 && paso.rol === rol && paso.accion === accion && paso.estado === estado, `${campo}: paso distinto al esperado`);
      return paso;
    });
    validados.set(nombre, pasos);
  }

  const lineas = validados.get(caso).map(({ orden, rol, accion, estado }) =>
    `${String(orden).padStart(2, '0')}. ${rol} · ${accion} → ${estado}`);
  return [
    `${modo} · Orden ${objetivo} · Caso ${caso}`,
    '', ...lineas, '',
    `Estado final · ${casos[caso].estado}`,
    casos[caso].resumen,
    '',
    'Modelo conectado false · CRM escrito false · Acción externa false',
    'Instalación false · Autorización false · F05 NO_EJECUTADO · F07 NO_EJECUTADO',
    'Proyección sintética de diagnóstico local r0.59.',
    '',
  ].join('\n');
}

module.exports = { renderizarVista };
