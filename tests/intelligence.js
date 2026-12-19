'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {makeExamples,SpikeEncoder,probability,SCAN_SAMPLES}=require('../intelligence/diagnosis');
const {ResearchTwin,MODEL}=require('../intelligence/research-twin');
assert.equal(MODEL.weights.length,25);assert(MODEL.weights.some(v=>Math.abs(v)>.1));
assert(MODEL.history.at(-1).loss<MODEL.history[0].loss*.1);
let held=makeExamples(MODEL.test.seed,MODEL.test.n,true),correct=0;
for(const row of held){
 const p=probability(row.features,MODEL.weights);assert(p>=0&&p<=1);
 if((p>=MODEL.threshold)===Boolean(row.label))correct++;
}
assert.equal(correct,MODEL.metrics.lif.tp+MODEL.metrics.lif.tn);
assert.equal(MODEL.metrics.excursion.n,600);
assert(MODEL.metrics.excursion.accuracy>=MODEL.metrics.lif.accuracy);
// Ground-truth injection must never prepopulate the learned diagnosis.
const t=new ResearchTwin({mode:'event',faults:[{id:40,position:.08}],seed:7007});
assert.equal(t.diagnosed.size,0);assert.equal(t.actual.size,1);
for(let k=0;k<192;k++)t.tick();
assert(t.diagnosed.has(40));assert.equal(t.probeCount,1);assert(t.cells.every(c=>Number.isFinite(c.h)&&c.h>=0&&c.h<=1));
t.inject(30,0);assert(!t.diagnosed.has(30));let previous=t.spikes;
t.beginScan();for(let k=0;k<192;k++)t.tick();
assert(t.diagnosed.has(30));assert(t.spikes>=previous);
t.toggle(30);assert(t.diagnosed.has(30));
t.beginScan();for(let k=0;k<192;k++)t.tick();assert(!t.diagnosed.has(30));
let b=JSON.parse(fs.readFileSync('intelligence/summary.json'));
assert.equal(b.reduce((s,x)=>s+x.n,0),144);
for(let scenario of ['healthy','centre jam','mixed faults']){
 let event=b.find(x=>x.mode==='event'&&x.scenario===scenario),periodic=b.find(x=>x.mode==='learned'&&x.scenario===scenario);
 assert(event.success===event.n);assert(event.detected===event.injected);assert(event.mean_travel_mm<periodic.mean_travel_mm);
}
console.log('Learned readout, held-out replay, independent faults, release and paired experiments passed');

// Browser data/JS wiring with mock DOM and GL. Actual rendering is separately tested on Mac.
let frames=0,geometry=0,raf,outputs={};
let gl=new Proxy({},{get:(o,k)=>({
 getShaderParameter:()=>true,getProgramParameter:()=>true,createShader:()=>({}),createProgram:()=>({}),createBuffer:()=>({}),
 getAttribLocation:()=>0,getUniformLocation:()=>({}),
 bufferData:(target,values)=>{assert(values.every(Number.isFinite));geometry=values.length;},
 drawArrays:(mode,offset,count)=>{assert(count>0&&count===geometry/10);frames++;}
}[k]??(()=>{}))});
let ctx=new Proxy({},{get:()=>()=>{}});
function el(id){return outputs[id]??(outputs[id]={value:id==='policy'?'event':id==='scenario'?'mixed':'',style:{},classList:{toggle(){},contains(){return false;}},
 textContent:'',innerHTML:'',clientWidth:800,clientHeight:600,getContext:type=>type==='webgl'?gl:ctx,addEventListener(){},querySelectorAll(){return []}});}
const env={document:{getElementById:el,addEventListener(){},body:{classList:{toggle(){},contains(){return false;}}}},
 requestAnimationFrame:cb=>raf=cb,performance:{now:()=>0},devicePixelRatio:1,console};
for(const m of fs.readFileSync('Nexus-Intelligence.html','utf8').matchAll(/<script>\s*([\s\S]*?)<\/script>/g))vm.runInNewContext(m[1],env);
raf(50);assert(frames>0);assert(outputs.bench.innerHTML.includes('8/8'));assert(outputs.classifier.innerHTML.includes('99.0%'));
outputs.inject.onclick();assert(outputs.counts.textContent.endsWith('/ 3'));
outputs.scenario.value='healthy';outputs.scenario.onchange();assert.equal(outputs.counts.textContent,'0 / 0');
outputs.run.onclick();assert(outputs.status.textContent.includes('PAUSED'));
console.log('Intelligence WebGL data and controls smoke passed');
