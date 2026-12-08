'use strict';

const { catalogar } = require('../../skills/catalogo.cjs');
const { ensayarPiloto } = require('./ensayo.cjs');
const escenario = require('./escenario_demo_001.json');
const ficha = require('../incorporacion/expediente_demo_001.json');

if (require.main === module) {
  try {
    const inicio = process.hrtime.bigint();
    const resultado = ensayarPiloto({ ...escenario, ficha }, catalogar());
    const tiempoLocalMs = Number(process.hrtime.bigint() - inicio) / 1e6;
    process.stdout.write(`${JSON.stringify(resultado, null, 2)}\n`);
    if (process.argv.includes('--medir')) process.stderr.write(`${JSON.stringify({ tiempoLocalMs })}\n`);
    if (resultado.estado === 'STOP') process.exitCode = 1;
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  }
}
