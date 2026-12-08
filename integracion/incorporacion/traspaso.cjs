'use strict';

const { createHash } = require('node:crypto');
const { compilarOficinas } = require('../plantilla/compilar.cjs');
const plantilla = require('../plantilla/plantilla.v1.json');
const matriz = require('../plantilla/matriz_demo.json');

const DECISIONES = ['APTO', 'CONDICIONADO', 'DIFERIR'];
const PENDIENTE = 'POR_VALIDAR';
// Selección específica del fixture piloto 001; no es una regla comercial general.
const ESPECIALIDAD_PILOTO = Object.freeze({ '001': 'MAFER_R03' });

function exigir(condicion, campo, motivo) {
  if (!condicion) throw new TypeError(`${campo}: ${motivo}`);
}

function objeto(valor, claves, campo) {
  exigir(valor && Object.getPrototypeOf(valor) === Object.prototype, campo, 'objeto requerido');
  exigir(Reflect.ownKeys(valor).every((clave) => claves.includes(clave)), campo, 'clave inesperada');
  return valor;
}

function enumLocal(valor, opciones, campo) {
  exigir(opciones.includes(valor), campo, 'valor inválido');
  return valor;
}

function token(valor, patron, campo) {
  exigir(typeof valor === 'string' && valor === valor.trim() && patron.test(valor), campo, 'identificador inválido o cruzado');
  return valor;
}

function texto(valor, campo) {
  exigir(typeof valor === 'string' && valor.length > 0 && valor.length <= 240 &&
    valor === valor.trim() && !/[\x00-\x1f\x7f]/.test(valor), campo, 'texto descriptivo inválido');
  return valor;
}

function proyectar(entrada) {
  const ficha = objeto(entrada, ['expedienteId', 'f01', 'f02', 'f03', 'f04'], 'ficha');
  const expedienteId = token(ficha.expedienteId, /^EXP_DEMO_[0-9]{3}$/, 'expedienteId');
  const caso = expedienteId.slice(-3);
  const faltantes = [];
  const persona = new RegExp(`^PERSONA_DEMO_${caso}_[A-Z0-9_]{1,16}$`);
  const fuente = new RegExp(`^CON_DEMO_${caso}_[A-Z0-9_]{1,16}$`);
  const dueno = `DUENO_DEMO_${caso}`;

  function capturar(formulario, campo, valor, validar) {
    if (valor == null) {
      faltantes.push({ formulario, campo, motivo: 'FALTANTE' });
      return null;
    }
    return validar(valor, `${formulario}.${campo}`);
  }

  function formulario(id, campos) {
    const datos = objeto(ficha[id.toLowerCase()] ?? {}, ['ref', ...campos], id);
    const ref = capturar(id, 'ref', datos.ref, (valor, campo) => enumLocal(valor, [`${id}_DEMO_${caso}`], campo));
    return { datos, ref };
  }

  const clavesF01 = ['ofertaFlujo', 'procesoProblema', 'volumenAproximado', 'catalogoPreciosCondiciones',
    'canalHerramientas', 'usuarioAprobador', 'restricciones', 'resultadoMetrica'];
  const { datos: compatibilidad, ref: refF01 } = formulario('F01', ['respuestas', 'propuestaLocal', 'revisionHumanaSimulada']);
  const respuestas = objeto(compatibilidad.respuestas ?? {}, clavesF01, 'F01.respuestas');
  const validarRespuesta = {
    volumenAproximado(valor, campo) {
      exigir(Number.isSafeInteger(valor) && valor >= 0 && valor <= 1000000, campo, 'volumen inválido');
      return valor;
    },
    catalogoPreciosCondiciones(valor, campo) {
      const datos = objeto(valor, ['ref', 'precios', 'condiciones'], campo);
      return {
        ref: capturar('F01', 'catalogo.ref', datos.ref, (id, etiqueta) => token(id, fuente, etiqueta)),
        precios: enumLocal(datos.precios ?? PENDIENTE, [PENDIENTE], `${campo}.precios`),
        condiciones: enumLocal(datos.condiciones ?? PENDIENTE, [PENDIENTE], `${campo}.condiciones`),
      };
    },
    usuarioAprobador(valor, campo) {
      const datos = objeto(valor, ['usuarioId', 'aprobadorId'], campo);
      return Object.fromEntries(['usuarioId', 'aprobadorId'].map((clave) => [clave,
        capturar('F01', `usuarioAprobador.${clave}`, datos[clave], (id, etiqueta) => token(id, persona, etiqueta))]));
    },
  };
  const propuestaLocal = enumLocal(compatibilidad.propuestaLocal ?? null, [null, ...DECISIONES], 'F01.propuestaLocal');
  let revisionHumanaSimulada = null;
  if (compatibilidad.revisionHumanaSimulada != null) {
    const revision = objeto(compatibilidad.revisionHumanaSimulada, ['resultado', 'revisorId'], 'F01.revisionHumanaSimulada');
    revisionHumanaSimulada = {
      resultado: capturar('F01', 'revisionHumanaSimulada.resultado', revision.resultado,
        (valor, campo) => enumLocal(valor, DECISIONES, campo)),
      revisorId: capturar('F01', 'revisionHumanaSimulada.revisorId', revision.revisorId,
        (valor, campo) => token(valor, persona, campo)),
    };
  }
  if (!propuestaLocal && !revisionHumanaSimulada) {
    faltantes.push({ formulario: 'F01', campo: 'decision', motivo: 'FALTANTE' });
  }
  const f01 = {
    ref: refF01,
    respuestas: Object.fromEntries(clavesF01.map((clave) => [clave,
      capturar('F01', `respuestas.${clave}`, respuestas[clave], validarRespuesta[clave] ?? texto)])),
    propuestaLocal,
    revisionHumanaSimulada,
  };

  // La revisión es simulada, pero el actor debe coincidir con el aprobador declarado.
  if (f01.revisionHumanaSimulada?.revisorId && f01.respuestas.usuarioAprobador?.aprobadorId) {
    exigir(f01.revisionHumanaSimulada.revisorId === f01.respuestas.usuarioAprobador.aprobadorId,
      'F01.revisionHumanaSimulada.revisorId', 'no coincide con aprobador declarado');
  }

  const validadoresF02 = {
    duenoId: (valor, campo) => enumLocal(valor, [dueno], campo),
    titularId: (valor, campo) => token(valor, persona, campo),
    sustitutoId: (valor, campo) => token(valor, persona, campo),
    idioma: (valor, campo) => enumLocal(valor, plantilla.idiomas, campo),
    zonaHoraria: (valor, campo) => enumLocal(valor, plantilla.zonasHorarias, campo),
    identidad: texto,
    tono: texto,
    canalPrevisto: texto,
    restricciones: texto,
    ejemploFicticio: texto,
  };
  const { datos: recopilacion, ref: refF02 } = formulario('F02', [...Object.keys(validadoresF02), 'fuentes']);
  const f02 = {
    ref: refF02,
    prellenadoF01Ref: refF01,
    ...Object.fromEntries(Object.entries(validadoresF02).map(([clave, validar]) => [clave,
      capturar('F02', clave, recopilacion[clave], validar)])),
  };
  exigir(!f02.titularId || f02.titularId !== f02.sustitutoId, 'F02.sustitutoId', 'debe ser distinto del titular');
  const validadoresFuente = {
    tipo: (valor, campo) => enumLocal(valor, ['CATALOGO', 'CONOCIMIENTO'], campo),
    ref: (valor, campo) => token(valor, fuente, campo),
    version: (valor, campo) => token(valor, /^v[0-9]{1,4}(?:\.[0-9]{1,4})?$/, campo),
    duenoId: validadoresF02.duenoId,
    aprobadorId: (valor, campo) => token(valor, persona, campo),
    estado: (valor, campo) => enumLocal(valor, [PENDIENTE], campo),
  };
  const fuentes = recopilacion.fuentes ?? [];
  exigir(Array.isArray(fuentes) && fuentes.length <= 16, 'F02.fuentes', 'se requiere una lista de hasta 16 fuentes');
  // El orden de captura permite localizar faltantes de fuentes incompletas por índice.
  f02.fuentes = Array.from(fuentes, (valor, indice) => {
    const campo = `fuentes[${indice}]`;
    const datos = objeto(valor, Object.keys(validadoresFuente), `F02.${campo}`);
    return Object.fromEntries(Object.entries(validadoresFuente).map(([clave, validar]) => [clave,
      capturar('F02', `${campo}.${clave}`, datos[clave], validar)]));
  });
  const refs = f02.fuentes.map(({ ref }) => ref).filter(Boolean);
  exigir(new Set(refs).size === refs.length, 'F02.fuentes.ref', 'referencia duplicada');
  const refCatalogo = f01.respuestas.catalogoPreciosCondiciones?.ref;
  if (refCatalogo && !f02.fuentes.some(({ ref, tipo }) => ref === refCatalogo && tipo === 'CATALOGO')) {
    faltantes.push({ formulario: 'F02', campo: 'fuentes.catalogoF01', motivo: 'FALTANTE' });
  }

  const { ref: refF03 } = formulario('F03', []);
  const { datos: autoridad, ref: refF04 } = formulario('F04', ['matrizAutoridadRef']);
  const matrizAutoridadRef = capturar('F04', 'matrizAutoridadRef', autoridad.matrizAutoridadRef,
    (valor, campo) => enumLocal(valor, [`AUTORIDAD_DEMO_${caso}`], campo));
  return { expedienteId, caso, f01, f02, f03: { ref: refF03 }, f04: { ref: refF04, matrizAutoridadRef }, faltantes };
}

function candidatoHija(caso, f02) {
  return {
    version: plantilla.version,
    modo: 'OFFLINE_MOCK',
    skills: ['entrega-segura'],
    identidad: {
      tipo: 'HIJA', instanciaId: `HIJA_DEMO_${caso}`, matrizId: matriz.identidad.instanciaId,
      duenoId: f02.duenoId, idioma: f02.idioma, zonaHoraria: f02.zonaHoraria,
    },
    competenciasTransversales: [],
    puestosEspecialidad: plantilla.roles.map((rol) => ({ rol, referencias: rol === 'Comercial' && Object.hasOwn(ESPECIALIDAD_PILOTO, caso) ? [ESPECIALIDAD_PILOTO[caso]] : [] })),
    conocimiento: { datosClienteId: `DATOS_DEMO_${caso}`, referencias: f02.fuentes.map(({ ref }) => ref) },
    infraestructura: { proveedor: 'MOCK_LOCAL' },
    gobernanza: { marco: 'DESCRIPTIVO_OFFLINE' },
  };
}

function generarTraspaso(entrada, descriptoresDev, revisionAnterior = null) {
  const { expedienteId, caso, f01, f02, f03, f04, faltantes } = proyectar(entrada);
  const huella = createHash('sha256').update(JSON.stringify({ expedienteId, f01, f02, f03, f04 })).digest('hex');
  const revision = { expedienteId, huella };
  // El llamador puede aportar una huella previa de este expediente. No se conserva historial.
  const motivosStop = [...faltantes];
  if (revisionAnterior !== null) {
    const previa = objeto(revisionAnterior, ['expedienteId', 'huella'], 'revisionAnterior');
    enumLocal(previa.expedienteId, [expedienteId], 'revisionAnterior.expedienteId');
    token(previa.huella, /^[a-f0-9]{64}$/, 'revisionAnterior.huella');
    if (previa.huella !== huella) {
      motivosStop.push({ formulario: 'F03', motivo: 'CONTENIDO_CAMBIADO_REQUIERE_REVISION' });
      revision.huella = previa.huella;
    }
  }
  if (f01.propuestaLocal === 'DIFERIR' || f01.revisionHumanaSimulada?.resultado === 'DIFERIR') {
    motivosStop.push({ formulario: 'F01', motivo: 'DIFERIR' });
  }

  let candidato = null;
  if (motivosStop.length === 0) {
    const perfil = candidatoHija(caso, f02);
    const manifiesto = compilarOficinas([matriz, perfil], descriptoresDev);
    const oficina = manifiesto.oficinas.find(({ identidad }) => identidad.instanciaId === perfil.identidad.instanciaId);
    candidato = { perfil, versionManifiesto: manifiesto.version, oficina };
    faltantes.push(...oficina.referenciasFaltantes.map(({ capa, id }) => ({ formulario: 'F03', campo: capa, ref: id, motivo: PENDIENTE })));
  }
  faltantes.push(
    ...['duracion', 'mensualidad', 'condiciones'].map((campo) => ({ formulario: 'F01', campo, motivo: PENDIENTE })),
    { formulario: 'F02', campo: 'privacidad', motivo: PENDIENTE },
    { formulario: 'F04', campo: 'autorizacion', motivo: PENDIENTE },
  );
  return {
    expedienteId,
    estado: candidato ? 'CANDIDATO_OFFLINE' : 'STOP',
    revision,
    f01,
    f02,
    f03: { ...f03, candidato, faltantes },
    f04: { ...f04, estado: 'PROPUESTA_NO_AUTORIZANTE', autorizaEjecucion: false },
    motivosStop,
    propuestaInterna: {
      alcance: ['CONFIGURACION_DESCRIPTIVA_OFFLINE'],
      exclusiones: ['PAGO', 'FACTURA', 'CONTRATACION', 'COBRO', 'ENVIO', 'ACCESO', 'DATO_REAL', 'INSTALACION'],
      exencion: { tipo: 'EXENTO_PILOTO', estado: 'PROPUESTA', importe: 0, moneda: 'MXN' },
      faltantesRef: f03.ref,
      derivacion: candidato ? { desde: 'Dirección', hacia: 'IMPLEMENTACION', estado: 'PROPUESTA' } : null,
    },
  };
}

module.exports = { generarTraspaso };
