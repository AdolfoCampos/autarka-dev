'use strict';
const {performance}=require('node:perf_hooks');
// Observador candidato: solo eventos de una corrida OFFLINE_MOCK. Sin red ni efectos de negocio.
// No es esquema compartido F7/F8, ni contrato público, ni prueba de autorización.
function observar({ejecutar,provider,kernel,ui,cfg}) {
  if(typeof ejecutar!=='function'||provider?.modo!=='MOCK_LOCAL'||typeof provider.complete!=='function') throw Error('STOP_OBSERVADOR_MODO');
  const start=performance.now(), eventos=[];
  const add=(tipo,estado)=>eventos.push(Object.freeze({seq:eventos.length+1,tipo,estado,origen:'OFFLINE_MOCK',ms:Math.round(performance.now()-start)}));
  add('RECORRIDO','INICIO');
  const wrapped={modo:'MOCK_LOCAL',complete(stage,payload){
    if(stage!=='PLAN'&&stage!=='CIERRE') throw Error('STOP_OBSERVADOR_ETAPA');
    const tipo=stage==='PLAN'?'PROVEEDOR_PLAN':'PROVEEDOR_CIERRE';
    add(tipo,'INICIO');
    try { const r=provider.complete(stage,payload);add(tipo,'RESPUESTA');return r; }
    catch(e){add(tipo,'ERROR');throw e;}
  }};
  try {
    const resultado=ejecutar({provider:wrapped,kernel,ui,cfg});
    if(resultado?.origen!=='OFFLINE_MOCK'||resultado.modelo_conectado!==false||resultado.escrituras!==false||resultado.autoriza_ejecucion!==false) throw Error('STOP_OBSERVADOR_RESULTADO');
    add('RECORRIDO','COMPLETADO');
    return {estado:'COMPLETADO_MOCK',eventos,resultado};
  } catch(e){add('RECORRIDO','ERROR');return {estado:'ERROR_MOCK',eventos};}
}
module.exports={observar};
