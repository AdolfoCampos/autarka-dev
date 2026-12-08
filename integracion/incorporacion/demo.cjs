'use strict';

const { catalogar } = require('../../skills/catalogo.cjs');
const { generarTraspaso } = require('./traspaso.cjs');
const expediente = require('./expediente_demo_001.json');

if (require.main === module) {
  try {
    process.stdout.write(`${JSON.stringify(generarTraspaso(expediente, catalogar()), null, 2)}\n`);
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  }
}
