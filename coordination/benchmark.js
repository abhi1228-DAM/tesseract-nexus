const {SurfaceNetwork}=require('./engine'),fs=require('node:fs'),path=require('node:path');
const rows=[],summary=[];
for(const policy of ['Immediate','Scheduled','Recovery']){
 for(const pattern of ['Ripple','Sweep','Spiral'])for(let seed=1;seed<=8;seed++){
  const n=new SurfaceNetwork({policy,pattern,seed});let detected=null,clear=null,peak=0;
  for(let k=0;k<900;k++){
   if(k===150||k===600)n.toggle(40);
   if(k===330||k===420)n.isolate(2);
   n.tick();if(k>=150&&n.cells[40].alarm&&detected===null)detected=n.time-5;
   if(k>=600&&!n.cells[40].alarm&&detected!==null&&clear===null)clear=n.time-20;
   peak=Math.max(peak,n.stats.alarms);
  }
  const part=n.rows.filter(r=>r[0]>5&&r[0]<=20),avg=i=>part.reduce((s,r)=>s+r[i],0)/part.length;
  rows.push({policy,pattern,seed,mean_rms_mm:avg(1),mean_abs_sum_mm:avg(2),mean_lag_ms:avg(3),detection_s:detected,recovery_s:clear,peak_alarms:peak,travel_mm:n.travel});
 }
 const subset=rows.filter(r=>r.policy===policy),avg=k=>+(subset.reduce((s,r)=>s+r[k],0)/subset.length).toFixed(3);
 summary.push({policy,rms:avg('mean_rms_mm'),sum:avg('mean_abs_sum_mm'),lag:avg('mean_lag_ms'),travel:avg('travel_mm'),detected:subset.filter(r=>r.detection_s!==null).length,recovered:subset.filter(r=>r.recovery_s!==null).length});
}
fs.writeFileSync(path.join(__dirname,'summary.json'),JSON.stringify(summary,null,2)+'\n');
const keys=Object.keys(rows[0]);fs.writeFileSync(path.join(__dirname,'trials.csv'),[keys.join(','),...rows.map(r=>keys.map(k=>r[k]).join(','))].join('\n')+'\n');console.table(summary);
