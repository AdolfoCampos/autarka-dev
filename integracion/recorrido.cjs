'use strict';
// Composición local F1, no API, sin contrato público ni autoridad de memoria/Skills.
const {buscar,load}=require('../brain/consultar.cjs');
const {catalogar}=require('../skills/catalogo.cjs');
const {observar}=require('../observador.cjs');
const need=(ok,c)=>{if(!ok)throw Error('STOP_INTEGRACION_'+c)};
const {validarEventos}=require('./eventos.cjs');
function contexto({consulta,skills}){
  need(typeof consulta==='string'&&consulta.trim()&&consulta.length<=240,'CONSULTA');
  need(Array.isArray(skills)&&skills.length>0&&skills.length<=8&&new Set(skills).size===skills.length&&skills.every(s=>typeof s==='string'&&/^[a-z0-9-]{1,80}$/.test(s)),'SKILLS');
  const data=load(), hallazgos=buscar(consulta,data), catalogo=catalogar();
  const elegidas=skills.map(name=>catalogo.find(s=>s.name===name));
  need(elegidas.every(Boolean),'SKILL_NO_LOCALIZADA');
  return {consulta,corte:data.corte,memoria:hallazgos.map(({id,estado,tema,fuente})=>({id,estado,tema,fuente})),skills:elegidas,autoriza_ejecucion:false};
}
function ejecutarIntegrado({bridge,kernel,ui,provider,consulta,skills}){
  need(provider?.modo==='MOCK_LOCAL'&&typeof provider.complete==='function','PROVEEDOR');
  need(typeof bridge?.perfil==='function'&&typeof bridge.ejecutar==='function','PUENTE');
  const ctx=contexto({consulta,skills}), cfg=bridge.perfil();
  // Contexto DEV nunca se mezcla con el payload comercial. El puente original controla permisos.
  const o=observar({ejecutar:bridge.ejecutar,provider,kernel,ui,cfg});
  if(o.estado!=='COMPLETADO_MOCK')return {estado:'ERROR_MOCK',contexto:ctx,eventos:o.eventos};
  const r=o.resultado;
  need(r?.origen==='OFFLINE_MOCK'&&r.modelo_conectado===false&&r.escrituras===false&&r.autoriza_ejecucion===false&&r.llamadas_mock===2&&r.cotejo==='R4A_COTEJO_PASS','RESULTADO');
  validarEventos(o.eventos);
  return {estado:'COMPLETADO_MOCK',contexto:ctx,eventos:o.eventos,resultado:r};
}
module.exports={contexto,validarEventos,ejecutarIntegrado};
