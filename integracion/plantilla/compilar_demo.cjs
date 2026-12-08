'use strict';

const { catalogar } = require('../../skills/catalogo.cjs');
const { compilarOficinas } = require('./compilar.cjs');
const matriz = require('./matriz_demo.json');
const hija = require('./hija_demo_001.json');

if (require.main === module) {
  try {
    process.stdout.write(`${JSON.stringify(compilarOficinas([matriz, hija], catalogar()), null, 2)}\n`);
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  }
}
