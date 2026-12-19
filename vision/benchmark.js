'use strict';
const {VisionTwin}=require('./vision-twin'),fs=require('node:fs'),path=require('node:path');
const rows=[];
for(let i=0;i<8;i++){
 const a=i*Math.PI/4+.31,start=[-3.2*Math.cos(a),-3.2*Math.sin(a)],target=start.map(x=>-x);
 for(const condition of ['clear','latency','occluded'])for(const scenario of ['healthy','mixed'])for(const vision of ['ideal','raw','filtered']){
  const faults=scenario==='healthy'?[]:[{id:30,position:.15},{id:41,gain:.10,position:.7}];
  const t=new VisionTwin({vision,condition,mode:'event',faults,start,target,seed:8101+i,cameraSeed:771+i,drag:1.4+i*.05});
  for(let k=0;k<5760;k++){if(scenario==='mixed'&&k===960)t.inject(49,0);t.tick();}
  rows.push({case:i,condition,scenario,vision,settled:t.hold>=.5,error_mm:+(40*t.error).toFixed(3),mean_tracking_mm:t.trackN?+(t.trackSum/t.trackN).toFixed(3):'',max_tracking_mm:t.trackN?+t.trackMax.toFixed(3):'',guard_s:+t.guardTime.toFixed(3),received_frames:t.frames-t.queue.length,accepted_frames:t.validFrames,travel_mm:+t.travel.toFixed(2),scans:t.probeCount,final_detected:t.diagnosed.size,settle_s:t.arrived===null?'':+t.arrived.toFixed(3)});
 }
}
const summary=[];
for(const condition of ['clear','latency','occluded'])for(const vision of ['ideal','raw','filtered']){
 const r=rows.filter(v=>v.condition===condition&&v.vision===vision),mean=k=>+(r.reduce((s,v)=>s+v[k],0)/r.length).toFixed(2);
 summary.push({condition,vision,n:r.length,success:r.filter(v=>v.settled).length,mean_error_mm:mean('error_mm'),mean_tracking_mm:vision==='ideal'?null:mean('mean_tracking_mm'),mean_guard_s:mean('guard_s'),mean_travel_mm:mean('travel_mm'),mean_scans:mean('scans')});
}
const keys=Object.keys(rows[0]);fs.writeFileSync(path.join(__dirname,'trials.csv'),[keys.join(','),...rows.map(r=>keys.map(k=>r[k]).join(','))].join('\n')+'\n');
fs.writeFileSync(path.join(__dirname,'summary.json'),JSON.stringify(summary,null,2)+'\n');console.table(summary);
