'use strict';

const { generarTraspaso } = require('../incorporacion/traspaso.cjs');
const { huellaDeCandidato, ejecutarF05, CRITERIOS_F05, OPERACIONES_BLOQUEADAS } = require('./f05.cjs');

function validarClaves(datos, claves, campo) {
  if (!datos || Object.getPrototypeOf(datos) !== Object.prototype ||
      Reflect.ownKeys(datos).some((clave) => !claves.includes(clave))) {
    throw new TypeError(`${campo}: estructura o clave inválida`);
  }
}

function validarEntrada(entrada) {
  validarClaves(entrada, ['origen', 'ficha', 'revisionAnterior', 'aceptacionSimulada', 'interrupcion'], 'entrada');
  if (entrada.origen !== 'FIXTURE_LOCAL') throw new TypeError('entrada.origen: se requiere FIXTURE_LOCAL');
  if (entrada.interrupcion != null && !['F05', 'F06'].includes(entrada.interrupcion)) {
    throw new TypeError('entrada.interrupcion: se requiere F05 o F06');
  }
  const aceptacion = entrada.aceptacionSimulada;
  if (aceptacion != null) {
    validarClaves(aceptacion, ['modo', 'decision', 'expedienteId', 'huellaCandidato', 'aceptanteId'], 'aceptacionSimulada');
    if (aceptacion.modo !== 'SIMULADA' || !['ACEPTAR', 'NO_ACEPTAR'].includes(aceptacion.decision) ||
        typeof aceptacion.expedienteId !== 'string' || !/^EXP_DEMO_[0-9]{3}$/.test(aceptacion.expedienteId) ||
        typeof aceptacion.huellaCandidato !== 'string' || !/^[0-9a-f]{64}$/.test(aceptacion.huellaCandidato) ||
        typeof aceptacion.aceptanteId !== 'string' || !/^PERSONA_DEMO_[0-9]{3}_[A-Z0-9_]{1,16}$/.test(aceptacion.aceptanteId)) {
      throw new TypeError('aceptacionSimulada: declaración explícita incompleta o inválida');
    }
  }
}

function ensayarPiloto(entrada, catalogo) {
  validarEntrada(entrada);
  const resultado = {
    version: 1,
    expedienteId: null,
    modo: 'OFFLINE_MOCK',
    estado: 'STOP',
    recepcion: { origen: entrada.origen, clasificacion: 'INCORPORACION_A03' },
    comercial: null,
    revisionInformativa: { estado: 'PENDIENTE' },
    direccion: null,
    plantilla: { estado: 'NO_EJECUTADO' },
    faltantes: [],
    f05: { estado: 'NO_EJECUTADO', instanciaReal: 'NO_EJECUTADO', evidencia: null },
    instalacion: { ensayo: 'NO_EJECUTADO', instanciaReal: 'NO_EJECUTADO' },
    f06: { estado: 'NO_EJECUTADO', instanciaReal: 'NO_EJECUTADO', guia: null, aceptacion: null },
    f07: { estado: 'NO_EJECUTADO', pendiente: 'CASO_REAL_AUTORIZADO_Y_ACEPTADO' },
    limites: { autorizaEjecucionReal: false, reintentoAutomatico: false, operacionesBloqueadas: [...OPERACIONES_BLOQUEADAS] },
    costeIncremental: { importe: 0, moneda: 'MXN' },
    motivosStop: [],
  };

  function detener(etapa, motivo, detalle) {
    resultado.estado = 'STOP';
    resultado.motivosStop.push({ etapa, motivo, ...(detalle ? { detalle } : {}) });
    return resultado;
  }

  let traspaso;
  try {
    traspaso = generarTraspaso(entrada.ficha, catalogo, entrada.revisionAnterior);
  } catch (error) {
    if (error instanceof TypeError) return detener('F01–F04', 'CONFIGURACION_INVALIDA', error.message);
    return detener('F01–F04', 'TRASPASO_INDETERMINADO');
  }
  resultado.expedienteId = traspaso.expedienteId;
  resultado.comercial = {
    entrevistaRef: traspaso.f01.ref,
    recopilacionRef: traspaso.f02.ref,
    propuestaLocal: traspaso.f01.propuestaLocal,
    propuestaInterna: traspaso.propuestaInterna,
  };
  resultado.faltantes = traspaso.f03.faltantes;
  const revision = traspaso.f01.revisionHumanaSimulada;
  const aprobadorId = traspaso.f01.respuestas.usuarioAprobador?.aprobadorId;
  if (revision) resultado.revisionInformativa = { estado: 'SIMULADA', ...revision };
  if (traspaso.estado !== 'CANDIDATO_OFFLINE' || !traspaso.f03.candidato || traspaso.motivosStop.length) {
    return detener('F01–F04', 'TRASPASO_DETENIDO', traspaso.motivosStop);
  }
  if (!['APTO', 'CONDICIONADO'].includes(revision?.resultado) || !aprobadorId || revision.revisorId !== aprobadorId) {
    return detener('F01', 'REVISION_SIMULADA_REQUERIDA');
  }

  const { oficina } = traspaso.f03.candidato;
  const huellaCandidato = huellaDeCandidato(traspaso);
  resultado.direccion = { ...traspaso.propuestaInterna.derivacion, estado: 'DERIVACION_DESCRIPTIVA' };
  resultado.plantilla = {
    estado: 'PREPARADA_DESCRIPTIVA', ref: traspaso.f03.ref, huellaCandidato,
    matrizId: oficina.identidad.matrizId, hijaId: oficina.identidad.instanciaId, estadoOficina: oficina.estado,
  };
  if (entrada.interrupcion === 'F05') {
    resultado.f05.estado = 'INDETERMINADO';
    return detener('F05', 'INTERRUPCION_AMBIGUA');
  }

  let evidencia;
  try {
    evidencia = ejecutarF05(traspaso, huellaCandidato, catalogo);
  } catch {
    resultado.f05.estado = 'INDETERMINADO';
    return detener('F05', 'INTERRUPCION_AMBIGUA');
  }
  if (!Array.isArray(evidencia?.comprobaciones) || evidencia.comprobaciones.length === 0) {
    resultado.f05.estado = 'INDETERMINADO';
    return detener('F05', 'EVIDENCIA_AUSENTE');
  }
  if (evidencia.expedienteId !== resultado.expedienteId || evidencia.huellaCandidato !== huellaCandidato) {
    resultado.f05.estado = 'INDETERMINADO';
    return detener('F05', 'EVIDENCIA_CRUZADA');
  }
  resultado.f05.evidencia = evidencia;
  if (evidencia.comprobaciones.some((prueba) => prueba?.resultado === 'FAIL')) {
    resultado.f05.estado = 'FALLO_SIMULADO';
    return detener('F05', 'PRUEBA_CRITICA_FALLIDA');
  }
  const completa = evidencia.comprobaciones.length === CRITERIOS_F05.length &&
    CRITERIOS_F05.every((criterio, indice) => {
      const prueba = evidencia.comprobaciones[indice];
      return prueba?.criterio === criterio && prueba.resultado === 'PASS' && prueba.observado !== null &&
        typeof prueba.observado === 'object' && !Array.isArray(prueba.observado) &&
        Object.keys(prueba.observado).length > 0;
    });
  if (!completa) {
    resultado.f05.estado = 'INDETERMINADO';
    return detener('F05', 'EVIDENCIA_INCOMPLETA');
  }

  resultado.f05.estado = 'CONFORME_SIMULADO';
  resultado.instalacion.ensayo = 'SIMULADA';
  if (entrada.interrupcion === 'F06') {
    resultado.f06.estado = 'INDETERMINADO';
    return detener('F06', 'INTERRUPCION_AMBIGUA');
  }

  const aceptacion = entrada.aceptacionSimulada;
  if (aceptacion && (aceptacion.expedienteId !== resultado.expedienteId || aceptacion.huellaCandidato !== huellaCandidato ||
      aceptacion.aceptanteId !== aprobadorId)) {
    return detener('F06', 'ACEPTACION_CRUZADA');
  }
  const aceptado = aceptacion?.decision === 'ACEPTAR';
  resultado.f06 = {
    ...resultado.f06,
    estado: aceptado ? 'ACEPTACION_SIMULADA' : 'PENDIENTE',
    guia: {
      expedienteId: resultado.expedienteId, huellaCandidato, alcance: 'REVISION_DESCRIPTIVA_OFFLINE', faltantes: resultado.faltantes,
      instrucciones: ['Cotejar la identidad y las comprobaciones F05.', 'Revisar los faltantes POR_VALIDAR antes de cualquier liberación.'],
      limites: ['SIN_ACCESO', 'SIN_INSTALACION_REAL', 'SIN_AUTORIZACION_REAL'],
    },
    aceptacion: aceptacion ? { ...aceptacion } : null,
  };
  resultado.estado = aceptado ? 'ACEPTADO_SIMULADO' : 'PENDIENTE_ACEPTACION';
  return resultado;
}

module.exports = { ensayarPiloto };
