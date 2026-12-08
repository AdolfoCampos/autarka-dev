'use strict';

const fs = require('node:fs');
const path = require('node:path');

const estadosPorTipo = new Map([
  ['RECORRIDO', ['INICIO', 'COMPLETADO', 'ERROR']],
  ['PROVEEDOR_PLAN', ['INICIO', 'RESPUESTA', 'ERROR']],
  ['PROVEEDOR_CIERRE', ['INICIO', 'RESPUESTA', 'ERROR']],
]);

function tieneClavesExactas(objeto, claves) {
  return objeto !== null && typeof objeto === 'object' && !Array.isArray(objeto)
    && Object.keys(objeto).length === claves.length
    && claves.every((clave) => Object.hasOwn(objeto, clave));
}

function dentroDe(raiz, archivo) {
  const relativo = path.relative(raiz, archivo);
  return relativo !== '' && relativo !== '..' && !relativo.startsWith('..' + path.sep)
    && !path.isAbsolute(relativo) && !relativo.includes(':');
}

function leerEntrada(nombre) {
  const ruta = path.resolve(__dirname, nombre);
  if (!dentroDe(__dirname, ruta) || path.extname(ruta) !== '.json') {
    throw new Error();
  }

  let componente = __dirname;
  for (const segmento of path.relative(__dirname, ruta).split(path.sep)) {
    componente = path.join(componente, segmento);
    if (fs.lstatSync(componente).isSymbolicLink()) throw new Error();
  }

  const raiz = fs.realpathSync.native(__dirname);
  const archivo = fs.realpathSync.native(ruta);
  if (!dentroDe(raiz, archivo) || path.extname(archivo) !== '.json'
    || !fs.statSync(archivo).isFile()) {
    throw new Error();
  }

  const contenido = new TextDecoder('utf-8', { fatal: true }).decode(fs.readFileSync(archivo));
  return JSON.parse(contenido);
}

function formatear(registro) {
  if (!tieneClavesExactas(registro, [
    'estado', 'llamadas_mock', 'llamadas_api_reales', 'escrituras_celdas_postfixture',
    'escrituras_propiedades_postfixture', 'modelo_conectado', 'autoriza_ejecucion',
    'cotejo_mock', 'eventos',
  ]) || registro.estado !== 'PASS_OFFLINE_MOCK'
    || !Number.isSafeInteger(registro.llamadas_mock) || registro.llamadas_mock < 0
    || registro.llamadas_api_reales !== 0 || registro.escrituras_celdas_postfixture !== 0
    || registro.escrituras_propiedades_postfixture !== 0 || registro.modelo_conectado !== false
    || registro.autoriza_ejecucion !== false || registro.cotejo_mock !== 'R4A_COTEJO_PASS'
    || !Array.isArray(registro.eventos) || registro.eventos.length === 0) {
    throw new Error();
  }

  let anterior = 0;
  const lineas = registro.eventos.map((evento, indice) => {
    if (!tieneClavesExactas(evento, ['seq', 'tipo', 'estado', 'origen', 'ms'])
      || evento.seq !== indice + 1 || evento.origen !== 'OFFLINE_MOCK'
      || !estadosPorTipo.get(evento.tipo)?.includes(evento.estado)
      || !Number.isSafeInteger(evento.ms) || evento.ms < anterior) {
      throw new Error();
    }
    anterior = evento.ms;
    return `+${evento.ms} ms | ${evento.tipo} | ${evento.estado} | OFFLINE_MOCK`;
  });
  lineas.push(`Estado: ${registro.estado} | Llamadas API reales: ${registro.llamadas_api_reales}`);
  return lineas.join('\n');
}

try {
  if (process.argv.length > 3) throw new Error();
  console.log(formatear(leerEntrada(process.argv[2] ?? 'EVENTOS_DEMO.json')));
} catch {
  console.error('Entrada de eventos rechazada.');
  process.exitCode = 1;
}
