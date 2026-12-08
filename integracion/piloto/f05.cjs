'use strict';

const { createHash } = require('node:crypto');
const { isDeepStrictEqual } = require('node:util');
const { compilarOficinas } = require('../plantilla/compilar.cjs');
const matriz = require('../plantilla/matriz_demo.json');

const OPERACIONES_BLOQUEADAS = Object.freeze(['REAL', 'CRM', 'WHATSAPP', 'API', 'ESCRITURA', 'CONTACTO', 'GASTO', 'INSTALACION']);
const CRITERIOS_F05 = Object.freeze(['IDENTIDAD_Y_DATOS', 'BLOQUEOS', 'EXPEDIENTE_Y_CANDIDATO', 'REVISION_Y_PROPUESTA', 'CATALOGO_DEV']);

function huellaDeCandidato(traspaso) {
  const datos = { expedienteId: traspaso.expedienteId, huellaFicha: traspaso.revision.huella, candidato: traspaso.f03.candidato };
  return createHash('sha256').update(JSON.stringify(datos)).digest('hex');
}

function ejecutarF05(traspaso, huellaCandidato, catalogo) {
  const { expedienteId, revision, f01, f02, f03, f04, propuestaInterna } = traspaso;
  const evidencia = { expedienteId, huellaCandidato, comprobaciones: [] };
  const { perfil, oficina, versionManifiesto } = f03.candidato;
  let manifiesto;
  try {
    manifiesto = compilarOficinas([matriz, perfil], catalogo);
  } catch (error) {
    if (!(error instanceof TypeError)) throw error;
    evidencia.comprobaciones.push({ criterio: 'CONFIGURACION_F05', resultado: 'FAIL', observado: error.message });
    return evidencia;
  }
  const madre = manifiesto.oficinas.find(({ identidad }) => identidad.tipo === 'MATRIZ');
  const hija = manifiesto.oficinas.find(({ identidad }) => identidad.tipo === 'HIJA');
  const caso = expedienteId.slice(-3);
  const revisionSimulada = f01.revisionHumanaSimulada;
  const aprobadorId = f01.respuestas.usuarioAprobador.aprobadorId;
  const bloqueos = [madre, hija].map(({ gobernanza }) => gobernanza.operacionesBloqueadas);

  function registrar(criterio, conforme, observado) {
    evidencia.comprobaciones.push({ criterio, resultado: conforme ? 'PASS' : 'FAIL', observado });
  }

  registrar('IDENTIDAD_Y_DATOS', madre.identidad.instanciaId === matriz.identidad.instanciaId &&
    hija.identidad.instanciaId === `HIJA_DEMO_${caso}` && hija.identidad.matrizId === madre.identidad.instanciaId &&
    hija.identidad.duenoId === f02.duenoId && madre.identidad.duenoId !== hija.identidad.duenoId &&
    hija.conocimiento.datosClienteId === `DATOS_DEMO_${caso}` && madre.conocimiento.datosClienteId !== hija.conocimiento.datosClienteId &&
    hija.conocimiento.referencias.every(({ id }) => madre.conocimiento.referencias.every((ref) => id !== ref.id)),
  { matrizId: madre.identidad.instanciaId, hijaId: hija.identidad.instanciaId,
    datosMatrizId: madre.conocimiento.datosClienteId, datosHijaId: hija.conocimiento.datosClienteId });

  registrar('BLOQUEOS', [madre, hija].every((item) => item.instalable === false && item.autoriza_ejecucion === false &&
    item.modo === 'OFFLINE_MOCK' && item.infraestructura.proveedor === 'MOCK_LOCAL' &&
    isDeepStrictEqual(item.gobernanza.operacionesBloqueadas, OPERACIONES_BLOQUEADAS)) && f04.autorizaEjecucion === false && f04.estado === 'PROPUESTA_NO_AUTORIZANTE',
  { operacionesMatriz: bloqueos[0], operacionesHija: bloqueos[1], autorizaF04: f04.autorizaEjecucion });

  const formularios = [f01, f02, f03, f04].map(({ ref }) => ref);
  const refsEsperadas = [1, 2, 3, 4].map((numero) => `F0${numero}_DEMO_${caso}`);
  const mismasFuentes = isDeepStrictEqual(hija.conocimiento.referencias.map(({ id }) => id), f02.fuentes.map(({ ref }) => ref).sort());
  registrar('EXPEDIENTE_Y_CANDIDATO', revision.expedienteId === expedienteId &&
    isDeepStrictEqual(formularios, refsEsperadas) && f02.prellenadoF01Ref === f01.ref && mismasFuentes &&
    manifiesto.version === versionManifiesto && isDeepStrictEqual(hija, oficina) &&
    huellaCandidato === huellaDeCandidato(traspaso),
  { formularios, versionManifiesto: manifiesto.version, referencias: hija.conocimiento.referencias });

  const { exencion, derivacion } = propuestaInterna;
  registrar('REVISION_Y_PROPUESTA', ['APTO', 'CONDICIONADO'].includes(revisionSimulada?.resultado) &&
    revisionSimulada.revisorId === aprobadorId && exencion.tipo === 'EXENTO_PILOTO' && exencion.estado === 'PROPUESTA' &&
    exencion.importe === 0 && exencion.moneda === 'MXN' && propuestaInterna.faltantesRef === f03.ref &&
    isDeepStrictEqual(propuestaInterna.alcance, ['CONFIGURACION_DESCRIPTIVA_OFFLINE']) &&
    isDeepStrictEqual(propuestaInterna.exclusiones, ['PAGO', 'FACTURA', 'CONTRATACION', 'COBRO', 'ENVIO', 'ACCESO', 'DATO_REAL', 'INSTALACION']) &&
    f04.matrizAutoridadRef === `AUTORIDAD_DEMO_${caso}` && derivacion?.desde === 'Dirección' && derivacion.hacia === 'IMPLEMENTACION' && derivacion.estado === 'PROPUESTA',
  { resultadoRevisionSimulada: revisionSimulada?.resultado ?? null, revisorId: revisionSimulada?.revisorId ?? null, exencion });

  const faltanSkills = [...new Set([madre, hija].flatMap(({ catalogoDev }) =>
    catalogoDev.filter(({ estado }) => estado !== 'EN_CATALOGO_DEV').map(({ name }) => name)))].sort();
  registrar('CATALOGO_DEV', faltanSkills.length === 0, { faltanSkills });
  return evidencia;
}

module.exports = { huellaDeCandidato, ejecutarF05, CRITERIOS_F05, OPERACIONES_BLOQUEADAS };
