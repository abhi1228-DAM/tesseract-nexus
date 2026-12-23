'use strict';
const {AdaptiveTwin}=require('./twin'),fs=require('node:fs'),path=require('node:path');
const rows=[];
for(let i=0;i<8;i++){
 const a=i*Math.PI/4+.47,start=[-3.2*Math.cos(a),-3.2*Math.sin(a)],target=start.map(x=>-x);
 for(const stress of ['clear','variable','occluded'])for(const scenario of ['healthy','mixed'])for(const estimator of ['filtered','fixed','adaptive']){
  const faults=scenario==='healthy'?[]:[{id:30,position:.15},{id:41,gain:.10,position:.7}];
  const t=new AdaptiveTwin({estimator,stress,mode:'event',faults,start,target,seed:9201+i,cameraSeed:1551+i,drag:1.4+i*.05});
  for(let k=0;k<5760;k++){if(scenario==='mixed'&&k===960)t.inject(49,0);t.tick();}
  rows.push({case:i,stress,scenario,estimator,settled:t.hold>=.5,error_mm:+(40*t.error).toFixed(3),mean_tracking_mm:t.trackN?+(t.trackSum/t.trackN).toFixed(3):null,guard_s:+t.guardTime.toFixed(3),rejected:t.filter.rejected,accepted:t.filter.accepted??t.validFrames,coverage_pct:t.uncertaintyN?+(100*t.covered/t.uncertaintyN).toFixed(2):null,mean_radius_mm:t.uncertaintyN?+(40*t.radiusSum/t.uncertaintyN).toFixed(3):null,travel_mm:+t.travel.toFixed(2),scans:t.probeCount});
 }
}
const summary=[];
for(const stress of ['clear','variable','occluded'])for(const estimator of ['filtered','fixed','adaptive']){
 const r=rows.filter(v=>v.stress===stress&&v.estimator===estimator),mean=k=>{const v=r.map(x=>x[k]).filter(x=>x!==null);return v.length?+(v.reduce((s,x)=>s+x,0)/v.length).toFixed(2):null;};
 summary.push({condition:stress,vision:estimator,n:r.length,success:r.filter(v=>v.settled).length,mean_error_mm:mean('error_mm'),mean_tracking_mm:mean('mean_tracking_mm'),mean_guard_s:mean('guard_s'),mean_travel_mm:mean('travel_mm'),mean_coverage_pct:mean('coverage_pct'),mean_radius_mm:mean('mean_radius_mm'),mean_rejected:mean('rejected')});
}
const keys=Object.keys(rows[0]);fs.writeFileSync(path.join(__dirname,'trials.csv'),[keys.join(','),...rows.map(r=>keys.map(k=>r[k]??'').join(','))].join('\n')+'\n');
fs.writeFileSync(path.join(__dirname,'summary.json'),JSON.stringify(summary,null,2)+'\n');console.table(summary);
