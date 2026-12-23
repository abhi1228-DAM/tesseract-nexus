'use strict';
function parseCSV(text){
 if(text.length>500000)throw Error('File exceeds 500,000 characters');
 const rows=[];let row=[],v='',quoted=false,closed=false;
 text=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
 for(let i=0;i<text.length;i++){
  const c=text[i];
  if(quoted){if(c!=='"')v+=c;else if(text[i+1]==='"'){v+='"';i++;}else{quoted=false;closed=true;}continue;}
  if(c===','||c==='\n'){row.push(v.trim());closed=false;v='';if(c==='\n'){rows.push(row);row=[];}}
  else if(closed)throw Error('Unexpected text after quoted field');
  else if(c==='"'){if(v)throw Error('Unexpected quote');quoted=true;}
  else v+=c;
 }
 if(quoted)throw Error('Unclosed quote');
 if(row.length||v||closed)rows.push([...row,v.trim()]);
 return rows.filter(r=>r.length>1||r[0]);
}
function assess(text,source='Imported CSV · unverified'){
 const [header,...rows]=parseCSV(text);
 if(!header||new Set(header).size!==header.length||!['cell','cycle','direction','point','pulse_us','height_mm'].every(k=>header.includes(k)))throw Error('Use the Nexus calibration CSV headers');
 const num=s=>{if(!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(s)||!Number.isFinite(+s))throw Error('Invalid numeric measurement');return +s;};
 const seen=new Set(),data=[],pulses=new Map();let cell='',partial=0;
 for(const [i,row] of rows.entries()){
  if(row.length!==header.length)throw Error('Column count mismatch at record '+(i+1));
  const r=Object.fromEntries(header.map((k,j)=>[k,row[j]])),c=num(r.cycle),j=num(r.point),d=r.direction;
  if(!cell)cell=r.cell;
  if(!cell||cell!==r.cell||!Number.isInteger(c)||c<1||c>10||!Number.isInteger(j)||j<1||j>5||!['up','down'].includes(d))throw Error('Check cell, cycle, direction and point at record '+(i+1));
  const id=[c,j,d].join('/');if(seen.has(id))throw Error('Duplicate sample '+id);seen.add(id);
  const ms=r.settling_ms?num(r.settling_ms):null;if(ms!==null&&ms<0)throw Error('Negative settling time');
  const pulse=r.pulse_us?num(r.pulse_us):null,h=r.height_mm?num(r.height_mm):null;
  if(pulse!==null){
   if(!Number.isInteger(pulse)||pulse<1450||pulse>1550)throw Error('Pulse outside existing bench range');
   if(pulses.has(j)&&pulses.get(j)!==pulse)throw Error('Inconsistent pulse for point '+j);
   pulses.set(j,pulse);
  }
  if(h===null||pulse===null){if(h!==null||pulse!==null||ms!==null)partial++;continue;}
  data.push({c,j,d,h,ms});
 }
 if(new Set(pulses.values()).size!==pulses.size)throw Error('Each point needs a distinct pulse');
 const mean=a=>a.length?a.reduce((s,v)=>s+v/a.length,0):null;
 const points=[],gaps=[],ranges=[],residuals=[];
 for(let j=1;j<=5;j++){
  const point={point:j,pulse_us:pulses.get(j)??null};
  for(const d of ['up','down']){
   const group=data.filter(r=>r.j===j&&r.d===d),heights=group.map(r=>r.h);
   const train=group.filter(r=>r.c<=8),check=group.filter(r=>r.c>8);
   const expected=train.length===8?mean(train.map(r=>r.h)):null;
   if(expected!==null)for(const r of check)residuals.push(r.h-expected);
   const spread=heights.length===10?Math.max(...heights)-Math.min(...heights):null;
   if(spread!==null)ranges.push(spread);
   point[d]={count:heights.length,min_mm:heights.length?Math.min(...heights):null,max_mm:heights.length?Math.max(...heights):null,mean_mm:mean(heights),range_mm:spread};
  }
  point.gap_mm=point.up.count===10&&point.down.count===10?Math.abs(point.up.mean_mm-point.down.mean_mm):null;
  if(point.gap_mm!==null)gaps.push(point.gap_mm);
  points.push(point);
 }
 const complete=data.length===100,times=data.filter(r=>r.ms!==null).map(r=>r.ms).sort((a,b)=>a-b);
 const result={source,cell,physical_validation:'Unverified',samples:data.length,missing:100-data.length,partial,complete,
  repeatability:!complete?'Pending':Math.max(...ranges)<=.5+1e-12?'Within proposed range':'Outside proposed range',
  worst_range_mm:complete?Math.max(...ranges):null,max_direction_gap_mm:complete?Math.max(...gaps):null,
  check_rmse_mm:complete?Math.sqrt(mean(residuals.map(x=>x*x))):null,check_count:residuals.length,
  settling_samples:times.length,p95_settling_ms:times.length?times[Math.ceil(.95*times.length)-1]:null,points};
 JSON.stringify(result,(_,v)=>{if(typeof v==='number'&&!Number.isFinite(v))throw Error('Measurement overflow');return v;});
 return result;
}
function example(csv,drift=false){
 return parseCSV(csv).map((r,i)=>{if(i){r[4]=String(1440+20*r[3]);r[5]=String(+r[3]+.01*r[1]+(r[2]==='up'?.1:0)+(drift&&i===91?.7:0));r[6]=String(100+i);r[7]='SYNTHETIC';}return r.join(',');}).join('\n');
}
if(typeof module!=='undefined')module.exports={assess,parseCSV,example};
