// Coarse parameter search for the independent LIF encoders. Training and evaluation
// sets use different directions, target radii and drag values. No hardware deployment.
const {Twin,PITCH_MM}=require('../twin/model');
const fs=require('node:fs'),path=require('node:path');
function make(angles,r,drag){
 return angles.flatMap(a=>[[],[40]].map(faults=>{
  let c=Math.cos(a),s=Math.sin(a);return {start:[-r*c,-r*s],target:[r*c,r*s],drag,faults};
 }));
}
const train=make([.21,1.78,3.36],3.35,1.6),holdout=make([.54,2.11,3.69],3.1,1.8);
function evaluate(params,cases){
 let total=0,success=0,travel=0,spikes=0,error=0;
 for(let c of cases){
  let t=new Twin({mode:'adaptive',size:9,...params,...c});
  for(let i=0;i<4320;i++)t.tick();
  let ok=t.arrived!==null&&t.error<.22&&t.speed<.15;
  if(ok)success++;travel+=t.travel;spikes+=t.spikes;error+=t.error*PITCH_MM;
  total+=(ok?t.arrived:100+t.error*20)+t.travel*.035+t.spikes*.001;
 }
 return {success,n:cases.length,score:+(total/cases.length).toFixed(4),travel_mm:+(travel/cases.length).toFixed(3),
  spikes:Math.round(spikes/cases.length),error_mm:+(error/cases.length).toFixed(3)};
}
let baseline={leak:.16,pulseStep:.008},candidates=[];
for(let leak of [.08,.16,.32])for(let pulseStep of [.004,.008,.012]){
 let params={leak,pulseStep};candidates.push({params,train:evaluate(params,train)});
}
candidates.sort((a,b)=>a.train.score-b.train.score);
let selected=candidates[0].params;
let results={baseline,selected,candidates,holdout:{baseline:evaluate(baseline,holdout),selected:evaluate(selected,holdout)},
 note:'Simulation-only encoder parameter tuning. A lower score is better; completion, settling time, travel and event count are included. No measured electrical energy or learned synaptic weights.'};
fs.writeFileSync(path.join(__dirname,'tuning.json'),JSON.stringify(results,null,2)+'\n');console.log(JSON.stringify({selected,holdout:results.holdout},null,2));
