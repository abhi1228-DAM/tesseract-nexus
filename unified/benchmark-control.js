const fs=require('fs'),{Twin}=require('../twin/model'),{attach}=require('./predict');
const holdout=process.argv.includes('--holdout');
let seed=holdout?87120401:4851267;
const output=__dirname+(holdout?'/control-holdout':'/control');
function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
const pos=i=>[i%3-1,Math.floor(i/3)-1];
function run(config,enhanced){
 const {start,target,drag,jam,at}=config;
 const t=new Twin({size:3,start:pos(start),target:pos(target),drag});
 if(enhanced)attach(t);
 let first=null,err=0,cv=0,frames=0,wrong=false;
 for(let k=0;k<1200;k++){
  if(k===at&&jam>=0){t.cells[jam].bad=true;t.hold=0;t.arrived=null;}
  if(k%12===0){
   var x=Math.max(-1,Math.min(1,t.x+.1*t.vx)),y=Math.max(-1,Math.min(1,t.y+.1*t.vy));
  }
  t.tick();
  if(k%12===11&&enhanced){
   err+=t.predictionError;cv+=40*Math.hypot(x-t.x,y-t.y);frames++;
   if([...t.diagnosed].some(i=>i!==jam||k<at))wrong=true;
  }
  if(t.error<=.125&&t.speed<.125&&(jam<0||k>=at)){
   if(first===null)first=k;
  }else first=null;
  if(!Number.isFinite(t.error+t.speed+err))throw Error('Nonfinite state');
 }
 const success=first!==null&&first<=1140;
 return {success,settled:success?(first+60)/120:null,finalMM:t.error*40,
 detected:enhanced&&t.diagnosed.has(jam)?t.detectedAt-at/120:null,wrong,
 forecastMM:frames?err/frames:null,inertiaMM:frames?cv/frames:null,travelMM:t.travel};
}
const rows=[];
for(let id=0;id<1000;id++){
 const start=Math.floor(9*random()),target=(start+1+Math.floor(8*random()))%9;
 const config={id,start,target,drag:1+1.2*random(),jam:id<250?-1:(id-250)%9,at:36+Math.floor(110*random())};
 rows.push({...config,base:run(config,false),new:run(config,true)});
}
const round=x=>+x.toFixed(4);
const summary={};
for(const [name,group] of [['healthy',rows.slice(0,250)],['jam',rows.slice(250)],['all',rows]]){
 const result=summary[name]={n:group.length};
 for(const key of ['base','new']){
  const r=group.map(row=>row[key]);
  function mean(field){const a=r.map(x=>x[field]).filter(x=>x!==null);return a.length?round(a.reduce((a,b)=>a+b,0)/a.length):null;}
  result[key]={success:r.filter(x=>x.success).length,finalMM:mean('finalMM'),settledS:mean('settled'),travelMM:mean('travelMM')};
  if(key==='new')Object.assign(result[key],{detected:r.filter(x=>x.detected!==null).length,falseAlarms:r.filter(x=>x.wrong).length,detectS:mean('detected'),forecastMM:mean('forecastMM'),inertiaMM:mean('inertiaMM')});
 }
}
const columns=Object.keys(rows[0].base);
const csv=['id,start,target,drag,jam,at,'+['base','new'].flatMap(k=>columns.map(c=>k+'_'+c)).join(',')];
for(const {id,start,target,drag,jam,at,base,new:improved} of rows)
 csv.push([id,start,target,drag,jam,at,...[base,improved].flatMap(r=>columns.map(c=>typeof r[c]==='number'?round(r[c]):r[c]))].join(','));
fs.writeFileSync(output+'.csv',csv.join('\n')+'\n');
fs.writeFileSync(output+'.json',JSON.stringify(summary,null,2)+'\n');
console.log(summary);
