'use strict';
const fs=require('node:fs');
const path=require('node:path');
function validar(data){
 if(!data||data.version!==1||typeof data.corte!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(data.corte)||!Array.isArray(data.registros)||data.registros.length>500)throw Error("MEMORIA_INVALIDA");
 const ids=new Set();
 for(const r of data.registros){
  if(!r||typeof r.id!=="string"||!/^[A-Z][A-Z0-9]*-\d{3}$/.test(r.id)||ids.has(r.id)||!["VIGENTE","VERIFICADO","PENDIENTE","PROPUESTA"].includes(r.estado)||!["tema","texto","fuente"].every(k=>typeof r[k]==="string"&&r[k].trim()&&r[k].length<=600)||!Array.isArray(r.etiquetas)||r.etiquetas.length>20||!r.etiquetas.every(t=>typeof t==="string"&&t.length<=80))throw Error("REGISTRO_INVALIDO");
  ids.add(r.id);
 }
 return data;
}
function buscar(query,data){
 if(typeof query!=="string"||query.length>240)throw Error("CONSULTA_INVALIDA");
 validar(data);
 const words=s=>[...new Set(s.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().match(/[a-z0-9]+/g)||[])];
 const stop=new Set("que de el la los las un una en y o para por con se es al del me como cual sobre necesito saber".split(" "));
 const terms=words(query).filter(w=>!stop.has(w));
 if(!terms.length)return [];
 return data.registros.map(r=>{
  const tags=new Set(words(r.etiquetas.join(" "))),title=new Set(words(r.id+" "+r.tema)),body=new Set(words(r.texto));
  return {r,score:terms.reduce((n,t)=>n+(tags.has(t)?4:0)+(title.has(t)?3:0)+(body.has(t)?1:0),0)};
 }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score||(a.r.id<b.r.id?-1:1)).slice(0,3).map(x=>({id:x.r.id,estado:x.r.estado,tema:x.r.tema,texto:x.r.texto,fuente:x.r.fuente}));
}
function load(){return validar(JSON.parse(fs.readFileSync(path.join(__dirname,'memoria.json'),'utf8')))}
if(require.main===module){
 try{
  const query=process.argv.slice(2).join(' ');
  if(!query.trim())throw Error('USO: node brain/consultar.cjs "consulta"');
  const data=load();
  console.log(JSON.stringify({version:data.version,corte:data.corte,aviso:'Proyección técnica; verificar vigencia en maestros CENTRAL. No autoriza acciones.',resultados:buscar(query,data)},null,2));
 }catch(e){console.error(e.message);process.exitCode=1}
}
module.exports={buscar,validar,load};
