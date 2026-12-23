'use strict';
const {Mission}=require('./engine'),fs=require('node:fs'),path=require('node:path');
const rows=[],summary=[];
for(const profile of ['Reference','Compound','Noisy baseline','Noisy','Reserved baseline','Reserved']){
 for(let i=0;i<12;i++){
  const reserved=profile.startsWith('Reserved'),offset=reserved?500:0,a=i*Math.PI/6+(reserved?.39:.18),start=[-3.2*Math.cos(a),-3.2*Math.sin(a)];
  const t=new Mission({scripted:profile!=='Reference',damping:!profile.endsWith('baseline'),stress:reserved||profile.startsWith('Noisy')?'variable':'clear',seed:3100+i+offset,cameraSeed:4700+i+offset,networkSeed:9100+i+offset,start,target:start.map(x=>-x)});
  let detected=null,cleared=null,vision=false,link=false,restored=false,early=false;
  for(let k=0;k<4320;k++){
   t.tick();
   if(t.time<3&&t.diagnosed.has(40))early=true;
   if(t.time>=3&&t.time<16&&t.diagnosed.has(40)&&!early&&detected===null)detected=t.time-3;
   if(t.time>=16&&detected!==null&&!t.diagnosed.has(40)&&cleared===null)cleared=t.time-16;
   if(k>=780&&k<900&&!t.pose())vision=true;
   if(k>=1500&&k<1680&&t.zones[2].held)link=true;
   if(k>1680&&link&&t.online===9&&t.pose()&&t.phase==='Transport')restored=true;
  }
  rows.push({profile,seed:i,settled:t.hold>=.5,final_mm:+(40*t.error).toFixed(3),track_mm:t.trackN?+(t.trackSum/t.trackN).toFixed(3):null,detected_s:detected===null?null:+detected.toFixed(3),clear_s:cleared===null?null:+cleared.toFixed(3),vision_hold:vision,link_hold:link,resumed:restored,scans:t.probeCount,false_flags:t.diagnoses.reduce((s,d)=>s+d.predicted.filter(id=>!d.actual.includes(id)).length,0)});
 }
 const r=rows.filter(x=>x.profile===profile),count=k=>r.filter(x=>x[k]).length;
 summary.push({profile,settled:count('settled'),detected:r.filter(x=>x.detected_s!==null).length,cleared:r.filter(x=>x.clear_s!==null).length,resumed:count('resumed'),vision:count('vision_hold'),link:count('link_hold'),falseFlags:r.reduce((s,x)=>s+x.false_flags,0),error:+(r.reduce((s,x)=>s+x.final_mm,0)/12).toFixed(2)});
}
const keys=Object.keys(rows[0]);fs.writeFileSync(path.join(__dirname,'trials.csv'),[keys.join(','),...rows.map(r=>keys.map(k=>r[k]??'').join(','))].join('\n')+'\n');
fs.writeFileSync(path.join(__dirname,'summary.json'),JSON.stringify(summary,null,2)+'\n');console.table(summary);
