'use strict';
const {ResearchTwin}=require('./research-twin'),fs=require('node:fs'),path=require('node:path');
const rows=[];
const policies=['blind','residual','excursion','learned','event','oracle'];
for(let i=0;i<8;i++){
 const a=i*Math.PI/4+.17,r=3.2,start=[-r*Math.cos(a),-r*Math.sin(a)],target=start.map(v=>-v);
 for(const scenario of ['healthy','centre jam','mixed faults']){
  const faults=scenario==='healthy'?[]:scenario==='centre jam'?[{id:40,gain:0,position:.08}]:[{id:30,gain:0,position:.15},{id:41,gain:.10,position:.7}];
  for(const mode of policies){
   const t=new ResearchTwin({size:9,mode,faults,start,target,seed:7007+i,noise:.009+i*.001,drag:1.4+i*.05});
   for(let step=0;step<5760;step++){if(scenario==='mixed faults'&&step===960)t.inject(49,0);t.tick();}
   let settled=t.hold>=.5;
   let tp=0,fp=0,fn=0,tn=0;
   for(const d of t.diagnoses)for(let id=0;id<t.cells.length;id++){
    let a=d.actual.includes(id),p=d.predicted.includes(id);
    if(a&&p)tp++;else if(a)fn++;else if(p)fp++;else tn++;
   }
   const injected=t.audit.filter(e=>e.kind==='injected');
   const delays=injected.map(e=>{let match=t.diagnoses.find(d=>d.time>=e.time&&d.predicted.includes(e.id));return match?match.time-e.time:null;});
   rows.push({case:i,scenario,mode,settled,settle_s:t.arrived===null?'':+t.arrived.toFixed(3),error_mm:+(t.error*40).toFixed(3),travel_mm:+t.travel.toFixed(2),spikes:t.spikes,near_fault_s:+t.faultExposure.toFixed(3),scans:t.probeCount,detected_events:delays.filter(d=>d!==null).length,injected_events:injected.length,max_detect_delay_s:delays.some(d=>d!==null)?+Math.max(...delays.filter(d=>d!==null)).toFixed(3):'',tp,fp,fn,tn});
  }
 }
}
let summary=[];
for(const scenario of ['healthy','centre jam','mixed faults'])for(const mode of policies){
 let rs=rows.filter(r=>r.scenario===scenario&&r.mode===mode),n=rs.length,sum=k=>rs.reduce((s,r)=>s+r[k],0);
 summary.push({scenario,mode,n,success:rs.filter(r=>r.settled).length,mean_error_mm:+(sum('error_mm')/n).toFixed(2),mean_travel_mm:+(sum('travel_mm')/n).toFixed(2),injected:sum('injected_events'),detected:sum('detected_events'),max_detect_delay_s:rs.some(r=>r.max_detect_delay_s!=='')?Math.max(...rs.filter(r=>r.max_detect_delay_s!=='').map(r=>r.max_detect_delay_s)):null,tp:sum('tp'),fp:sum('fp'),fn:sum('fn'),tn:sum('tn')});
}
let keys=Object.keys(rows[0]);
fs.writeFileSync(path.join(__dirname,'trials.csv'),[keys.join(','),...rows.map(r=>keys.map(k=>r[k]).join(','))].join('\n')+'\n');
fs.writeFileSync(path.join(__dirname,'summary.json'),JSON.stringify(summary,null,2)+'\n');console.table(summary);
