'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {Twin,linkage,pivot,DT}=require('../twin/model');
for(let i=0;i<=100;i++){
 const h=i/100,a=linkage(h);
 assert(Math.abs(a.pivotZ-(pivot(-30)+8*h))<1e-6);
 assert(Math.abs(Math.hypot(a.x,a.pivotZ-a.tipZ)-20)<1e-8);
 assert(a.angle>=-30&&a.angle<=30);
}
const results={};
for(const mode of ['analog','spike','adaptive'])for(const faults of [[],[40]]){
 const t=new Twin({mode,faults});
 for(let i=0;i<4320;i++)t.tick();
 assert(t.cells.every(c=>c.h>=0&&c.h<=1&&(!c.bad||c.h===0)));
 assert(Number.isFinite(t.error));assert(t.x>=-t.r&&t.x<=t.r&&t.y>=-t.r&&t.y<=t.r);
 assert.equal(t.spikes===0,mode==='analog');
 if(!faults.length)assert(t.error<.22&&t.arrived!==null);
 results[mode+faults]=t.error;
 if(faults.length&&mode==='adaptive')assert(t.error<.22&&t.arrived!==null);
}
assert(results['adaptive40']<results['spike40']);
for(let size of [3,5,7,9,13]){
 let t=new Twin({size});for(let i=0;i<120;i++)t.tick('wave');
 const id=Math.floor(t.cells.length/2),h=t.cells[id].h;t.toggle(id);
 for(let i=0;i<120;i++)t.tick('wave');assert.equal(t.cells[id].h,h);
 t.toggle(id);for(let i=0;i<120;i++)t.tick('calibration');
 assert(Number.isFinite(t.field(t.x,t.y).h));assert(t.cells.every(c=>c.h>=0&&c.h<=1));
}
assert.throws(()=>new Twin({size:8}));assert.throws(()=>new Twin({leak:0}));
const b=JSON.parse(fs.readFileSync('research/summary.json'));
assert.equal(b.reduce((s,x)=>s+x.n,0),72);
assert(b.every(x=>x.success>=0&&x.success<=x.n));
const tuned=JSON.parse(fs.readFileSync('research/tuning.json'));
assert.equal(tuned.holdout.selected.n,6);
assert(tuned.holdout.selected.score<tuned.holdout.baseline.score);
console.log('Twin dynamics • geometry • benchmarks • tuning passed');

// Exercise the actual HTML's JavaScript against a narrow WebGL/DOM stub.
// This checks application wiring, vertex data and control transitions, not GPU rasterization.
let draws=0,geometry=0,raf,outputs={};
let gl=new Proxy({},{
 get:(o,k)=>({
  getShaderParameter:()=>true,getProgramParameter:()=>true,createShader:()=>({}),createProgram:()=>({}),createBuffer:()=>({}),
  getAttribLocation:()=>0,getUniformLocation:()=>({}),
  bufferData:(target,values)=>{assert(values.every(Number.isFinite));geometry=values.length;},
  drawArrays:(mode,offset,count)=>{assert(count>0&&count===geometry/10);draws++;}
 }[k]??(()=>{}))
});
let ctx=new Proxy({},{get:()=>()=>{}});
let el=id=>{
 if(outputs[id])return outputs[id];
 let obj={value:id==='profile'?'baseline':'9',style:{},classList:{toggle(){},contains(){return false;}},
 textContent:'',innerHTML:'',clientWidth:800,clientHeight:600,getContext:type=>type==='webgl'?gl:ctx,
 addEventListener(){},querySelectorAll(){return []}};
 return outputs[id]=obj;
};
const env={document:{getElementById:el,addEventListener(){},body:{classList:{toggle(){},contains(){return false;}}}},
 requestAnimationFrame:cb=>{raf=cb},performance:{now:()=>0},devicePixelRatio:1,console};
let html=fs.readFileSync('Nexus-3D.html','utf8');
for(let m of html.matchAll(/<script>\s*([\s\S]*?)<\/script>/g))vm.runInNewContext(m[1],env);
assert(raf);
raf(50);assert(draws>0);assert(outputs.bench.innerHTML.includes('8/8'));
outputs.fault.onclick();assert.equal(outputs.faultCount.textContent,1);
outputs.profile.value='tuned';outputs.profile.onchange();raf(100);
outputs.size.onchange({target:{value:3}});raf(170);assert(outputs.sceneInfo.textContent.includes('3 × 3'));
outputs.run.onclick();assert(outputs.status.textContent.includes('PAUSED'));
console.log('Twin WebGL data and UI smoke passed');
