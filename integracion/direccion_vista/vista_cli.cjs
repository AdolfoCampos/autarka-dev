'use strict';

const { renderizarVista } = require('./vista.cjs');

if (require.main === module) {
  try {
    const argumentos = process.argv.slice(2);
    if (argumentos.length !== 1) throw new TypeError('STOP_VISTA · Uso: node vista_cli.cjs completa|faltante|ajena');
    const ejemplos = require('./EJEMPLOS_R059.json');
    process.stdout.write(renderizarVista(ejemplos, argumentos[0]));
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  }
}
