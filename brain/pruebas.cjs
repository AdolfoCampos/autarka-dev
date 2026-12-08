'use strict';
const {buscar,validar,load}=require('./consultar.cjs');
function pruebas(buscar,validar,data){
 let pass=0;const check=(name,ok)=>{if(!ok)throw Error("FAIL "+name);pass++;};
 const throws=fn=>{try{fn();return false}catch{return true}};
 check("acento",buscar("integración",data)[0]?.id==="ARQ-001");
 check("pendiente",buscar("NVIDIA",data)[0]?.estado==="PENDIENTE");
 check("repositorio",buscar("github",data)[0]?.id==="DEV-001");
 check("sin coincidencia",buscar("zxqv9876",data).length===0);
 check("palabras vacías",buscar("de la y",data).length===0);
 check("límite",buscar("memoria seguridad github nvidia eventos arquitectura",data).length===3);
 check("consulta inválida",throws(()=>buscar("x".repeat(241),data)));
 check("fuentes",buscar("memoria",data).every(r=>r.fuente&&r.estado));
 const before=JSON.stringify(data);buscar("CRM",data);check("no mutación",JSON.stringify(data)===before);
 check("duplicado",throws(()=>validar({...data,registros:[...data.registros,data.registros[0]]})));
 check("estado inválido",throws(()=>validar({...data,registros:[{...data.registros[0],estado:"AUTORIZADO"}]})));
 return pass;
}
console.log(pruebas(buscar,validar,load())+' PASS / 0 FAIL');
