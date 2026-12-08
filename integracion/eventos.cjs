'use strict';
// Valida solo el recorrido R4-A/N01 MOCK_LOCAL; no autentica procedencia.
const need=(ok,c)=>{if(!ok)throw Error('STOP_INTEGRACION_'+c)};
const secuencia=Object.freeze(['RECORRIDO:INICIO','PROVEEDOR_PLAN:INICIO',
  'PROVEEDOR_PLAN:RESPUESTA','PROVEEDOR_CIERRE:INICIO',
  'PROVEEDOR_CIERRE:RESPUESTA','RECORRIDO:COMPLETADO']);
function validarEventos(eventos){
  need(Array.isArray(eventos)&&eventos.length===secuencia.length,'EVENTOS');
  let anterior=0;
  for(let i=0;i<eventos.length;i++){
    const v=eventos[i];
    need(v&&typeof v==='object'&&!Array.isArray(v)&&typeof v.tipo==='string'&&typeof v.estado==='string'&&Object.keys(v).sort().join('|')==='estado|ms|origen|seq|tipo'&&v.seq===i+1&&v.origen==='OFFLINE_MOCK'&&v.tipo+':'+v.estado===secuencia[i]&&Number.isSafeInteger(v.ms)&&v.ms>=anterior,'EVENTO');
    anterior=v.ms;
  }
  return eventos;
}
module.exports={validarEventos};
