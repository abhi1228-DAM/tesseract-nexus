'use strict';
const {phCalibrate,phDemo,PhysicalObserver}=require('./core'),fs=require('node:fs'),path=require('node:path');
const rows=[];
for(let i=0;i<30;i++){
 const d=phDemo(5100+i),clicks=d.landmarks.map(([x,y],j)=>[x+.45*Math.sin(13*i+7*j),y+.45*Math.cos(11*i+5*j)]),cal=phCalibrate(clicks,160,120,d.width,d.height);
 const observer=new PhysicalObserver();observer.setCalibration(cal);
 for(let j=0;j<8;j++){
  const x=.15+.7*((j*37+i*11)%89)/88,y=.15+.7*((j*19+i*17)%83)/82,mode=j===6?'hidden':j===7?'ambiguous':'visible';
  const r=observer.observe(d.render(x,y,{hidden:mode==='hidden',ambiguous:mode==='ambiguous'}),j*67);
  rows.push({case:i,sample:j,mode,cal_rms_mm:+cal.rms.toFixed(4),cal_pass:cal.passed,status:r.status,error_mm:r.position?+Math.hypot(r.position[0]-160*x,r.position[1]-120*y).toFixed(4):''});
 }
}
const visible=rows.filter(r=>r.mode==='visible'),obs=visible.filter(r=>r.status==='OBSERVED'),errors=obs.map(r=>r.error_mm);
const summary={trials:30,frames:rows.length,calibration_pass:rows.filter(r=>r.sample===0&&r.cal_pass).length,visible_frames:visible.length,observed:obs.length,mean_error_mm:+(errors.reduce((s,x)=>s+x,0)/errors.length).toFixed(3),max_error_mm:+Math.max(...errors).toFixed(3),hidden_rejected:rows.filter(r=>r.mode==='hidden'&&r.status==='NO MARKER').length,ambiguous_rejected:rows.filter(r=>r.mode==='ambiguous'&&r.status==='AMBIGUOUS').length};
const keys=Object.keys(rows[0]);fs.writeFileSync(path.join(__dirname,'trials.csv'),[keys.join(','),...rows.map(r=>keys.map(k=>r[k]).join(','))].join('\n')+'\n');
fs.writeFileSync(path.join(__dirname,'summary.json'),JSON.stringify(summary,null,2)+'\n');console.log(summary);
