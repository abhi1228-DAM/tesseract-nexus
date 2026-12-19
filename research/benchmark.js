// Deterministic, paired experiments. Each run has a fixed 36-second observation window.
// Run from the repository root: node research/benchmark.js
const fs=require('node:fs'),path=require('node:path');
const {Twin,DT,linkage,pivot,PITCH_MM}=require('../twin/model');
const cases=[];
for(let i=0;i<8;i++){
 const a=i*Math.PI/4;const r=3.2,start=[-r*Math.cos(a),-r*Math.sin(a)],target=start.map(v=>-v);
 cases.push({id:i,scenario:'healthy',start,target,faults:[]});
 cases.push({id:i,scenario:'centre locked',start,target,faults:[40]});
 cases.push({id:i,scenario:'offset locked',start,target,faults:[30,41]});
}
const modes=['analog','spike','adaptive'],rows=[];
for(const c of cases)for(const mode of modes){
 const t=new Twin({size:9,mode,...c});for(let i=0;i<4320;i++)t.tick();
 rows.push({case:c.id,scenario:c.scenario,mode,settled:t.arrived!==null&&t.error<.22&&t.speed<.15,
  settle_s:t.arrived===null?'':+t.arrived.toFixed(3),error_mm:+(t.error*PITCH_MM).toFixed(3),
  pin_travel_mm:+t.travel.toFixed(2),ball_travel_mm:+t.distance.toFixed(2),
  spikes:t.spikes,near_fault_s:+t.faultExposure.toFixed(3)});
}
const summary=[];
for(const scenario of [...new Set(cases.map(c=>c.scenario))])for(const mode of modes){
 let r=rows.filter(c=>c.scenario===scenario&&c.mode===mode),success=r.filter(c=>c.settled);
 summary.push({scenario,mode,n:r.length,success:success.length,
  mean_settle_s:success.length?+(success.reduce((s,c)=>s+c.settle_s,0)/success.length).toFixed(2):null,
  mean_error_mm:+(r.reduce((s,c)=>s+c.error_mm,0)/r.length).toFixed(2),
  mean_pin_travel_mm:+(r.reduce((s,c)=>s+c.pin_travel_mm,0)/r.length).toFixed(2)});
}
let dir=__dirname,columns=Object.keys(rows[0]);
fs.writeFileSync(path.join(dir,'trials.csv'),[columns.join(','),...rows.map(r=>columns.map(c=>r[c]).join(','))].join('\n')+'\n');
fs.writeFileSync(path.join(dir,'summary.json'),JSON.stringify(summary,null,2)+'\n');
console.table(summary);
