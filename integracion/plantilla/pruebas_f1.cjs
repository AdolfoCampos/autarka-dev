'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {compilarOficinas}=require('./compilar.cjs');
const {catalogar}=require('../../skills/catalogo.cjs');
const m=require('./matriz_demo.json'),h=require('./hija_demo_001.json'),c=catalogar();
test('F1: rechaza referencia particular cruzada con IDs de datos distintos',()=>{
 const otra=structuredClone(h);otra.conocimiento.referencias=[...m.conocimiento.referencias];
 assert.throws(()=>compilarOficinas([m,otra],c),/conocimiento.referencias: duplicado/);
});
test('F1: rechaza descripcion mutable, vacia y de control',()=>{
 for(const description of [{a:1},'', '\ntexto', 'a'.repeat(2049)]){
  const mal=c.map((x,i)=>i?x:{...x,description});
  assert.throws(()=>compilarOficinas([m,h],mal),/catalogoDev.description/);
 }
});
test('F1: rechaza descriptor y nombre invalidos',()=>{
 assert.throws(()=>compilarOficinas([m,h],[null]),/catalogoDev/);
 assert.throws(()=>compilarOficinas([m,h],[{name:'../x',description:'texto'}]),/catalogoDev.name/);
});
test('F1: aun un manifiesto preparado no instala ni concede autoridad',()=>{
 const limpio=structuredClone(m);limpio.competenciasTransversales=[];limpio.puestosEspecialidad.forEach(x=>x.referencias=[]);limpio.conocimiento.referencias=[];
 const o=compilarOficinas([limpio],c).oficinas[0];
 assert.equal(o.estado,'PREPARADO_OFFLINE');assert.equal(o.alcance,'CONFIGURACION_DESCRIPTIVA');assert.equal(o.instalable,false);assert.equal(o.autoriza_ejecucion,false);assert.ok(o.gobernanza.operacionesBloqueadas.includes('INSTALACION'));
});
