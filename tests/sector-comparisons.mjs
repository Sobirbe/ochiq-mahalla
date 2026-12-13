// Run with node tests/sector-comparisons.mjs. Load the browser ES module without changing package type.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../web/site-model.js',import.meta.url));
const {comparisons}=await import('data:text/javascript;base64,'+source.toString('base64'));
const data={rows:[],priority:{}};
function add(id,count,award,verified=true,excluded=0,district='a'){
 const row=[id,id,district,100,null,null,null,null,[1,1,300],award,[0,0,null],null,excluded,verified];
 data.rows.push(row);
 data.priority[id]=[[100,count,0],null]
}
for(let i=0;i<7;i++)add('near'+i,0,[0,0,null]);
add('low',20,[1,1,100]);
add('tie',20,[1,1,200]);
add('high',20,[1,1,300]);
add('missing',20,[0,0,null]);
add('partial',20,[2,1,100]);
add('unverified',20,[0,0,null],false);
add('excluded',80,[1,1,10000],true,1);
for(let i=0;i<3;i++)add('small'+i,i,i===2?[1,1,300]:[0,0,null],true,0,'b');
const f=comparisons(data,false,0);
for(const [id,key] of Object.entries({low:'below',tie:'equal',high:'above',missing:'check',partial:'uncertain',unverified:'uncertain',small2:'uncertain'})){
 assert.ok(f.get(id)[key],id)
}
assert.equal(f.get('low').sectorMid,2);
assert.equal(f.get('low').sectorN,3);
assert.equal(f.get('excluded').count,null);
for(const values of [f,comparisons(data,true,0),comparisons(data,false,1)]){
 for(const x of values.values()){
  assert.equal(['above','below','equal','check','uncertain'].filter(k=>x[k]).length,Number(x.high))
 }
}
