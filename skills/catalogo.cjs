'use strict';

const fs = require('node:fs');
const path = require('node:path');

const espacio = path.resolve(__dirname, '..');

function esDirectorio(ruta) {
  return fs.lstatSync(ruta, { throwIfNoEntry: false })?.isDirectory() === true;
}

function leerMetadatos(contenido, ruta) {
  const cabecera = /^\uFEFF?---[ \t]*\r?\n([\s\S]*?)^---[ \t]*(?=\r?$)/m;
  const bloque = cabecera.exec(contenido);
  const metadatos = {};
  const invalido = () => new Error(`Metadatos inválidos en ${ruta}`);

  if (!bloque || bloque.index !== 0) throw invalido();
  for (const linea of bloque[1].split(/\r?\n/)) {
    if (linea.trim() === '') continue;
    const campo = /^(name|description):[ \t]+(.+)$/.exec(linea);
    if (!campo) throw invalido();

    const [, clave, valor] = campo;
    if (Object.hasOwn(metadatos, clave)) throw invalido();
    const texto = valor.trim();
    if (texto.startsWith('"')) {
      try {
        metadatos[clave] = JSON.parse(texto);
      } catch {
        throw invalido();
      }
    } else if (/^'(?:[^']|'')*'$/.test(texto)) {
      metadatos[clave] = texto.slice(1, -1).replaceAll("''", "'");
    } else {
      if (/^[\[\]{}>,|*&!#@`%"']|^[-?:](?:\s|$)|:\s|\s#/.test(texto)) throw invalido();
      metadatos[clave] = texto;
    }
    if (!metadatos[clave].trim() || /[\x00-\x1f\x7f]/.test(metadatos[clave])) throw invalido();
  }
  if (!metadatos.name || !metadatos.description) throw invalido();
  return metadatos;
}

function catalogar(raiz = espacio) {
  const relativa = path.relative(espacio, path.resolve(raiz));
  const partes = relativa ? relativa.split(path.sep) : [];
  if (path.isAbsolute(relativa) || partes[0] === '..') throw new Error('Raíz fuera del espacio autorizado');

  let directorio = espacio;
  for (const parte of [...partes, '.agents', 'skills']) {
    directorio = path.join(directorio, parte);
    if (!esDirectorio(directorio)) return [];
  }

  const descriptores = new Map();
  for (const entrada of fs.readdirSync(directorio).sort()) {
    const carpeta = path.join(directorio, entrada);
    if (!esDirectorio(carpeta)) continue;

    const archivo = path.join(carpeta, 'SKILL.md');
    if (!fs.lstatSync(archivo, { throwIfNoEntry: false })?.isFile()) continue;
    const ruta = `.agents/skills/${entrada}/SKILL.md`;
    const { name, description } = leerMetadatos(fs.readFileSync(archivo, 'utf8'), ruta);
    if (descriptores.has(name)) throw new Error(`Skill duplicada: ${JSON.stringify(name)} en ${ruta}`);
    descriptores.set(name, { name, description, ruta });
  }
  return [...descriptores.keys()].sort().map((name) => descriptores.get(name));
}

if (require.main === module) {
  try {
    process.stdout.write(`${JSON.stringify(catalogar(), null, 2)}\n`);
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  }
}

module.exports = { catalogar };
