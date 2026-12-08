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
function leerIdentidad(leer,campo,codigo){
  let datos, perfil;
  try {
    datos=leer();
    if(datos&&typeof datos==='object'&&!Array.isArray(datos)){
      perfil=Object.getOwnPropertyDescriptor(datos,campo)?.value;
    }
  } catch {
    need(false,codigo);
  }
  need(typeof perfil==='string'&&/^[A-Z][A-Z0-9_]*$/.test(perfil)&&perfil===perfil.trim(),codigo);
  return {datos,perfil};
}
function ejecutarIntegrado({bridge,kernel,ui,provider,consulta,skills}){
  need(provider?.modo==='MOCK_LOCAL'&&typeof provider.complete==='function','PROVEEDOR');
  need(typeof bridge?.ejecutar==='function','PUENTE');
  const ctx=contexto({consulta,skills});
  const {datos:cfg,perfil:perfilPuente}=leerIdentidad(()=>bridge.perfil(),'perfil_nucleo','PERFIL_PUENTE');
  need(perfilPuente==='MIANUARIO','PERFIL_PUENTE_NO_SOPORTADO');
  const {perfil:perfilNucleo}=leerIdentidad(()=>kernel.r4a_scope_(),'perfil','ALCANCE_NUCLEO');
  need(perfilNucleo===perfilPuente,'PERFIL_INCOMPATIBLE');
  // Contexto DEV nunca se mezcla con el payload comercial. El puente original controla permisos.
  const o=observar({ejecutar:bridge.ejecutar,provider,kernel,ui,cfg});
  if(o.estado!=='COMPLETADO_MOCK')return {estado:'ERROR_MOCK',contexto:ctx,eventos:o.eventos};
  const r=o.resultado;
  need(r?.origen==='OFFLINE_MOCK'&&r.modelo_conectado===false&&r.escrituras===false&&r.autoriza_ejecucion===false&&r.llamadas_mock===2&&r.cotejo==='R4A_COTEJO_PASS','RESULTADO');
  validarEventos(o.eventos);
  return {estado:'COMPLETADO_MOCK',contexto:ctx,eventos:o.eventos,resultado:r};
}
module.exports={contexto,validarEventos,ejecutarIntegrado};
