// Fit pooled X/Y velocity regression from disjoint random stimulation runs.
const {Twin}=require('../twin/model'),{features,endpoint}=require('./predict');
let seed=7141;
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
const m=Array.from({length:3},()=>[0,0,0,0]);
let count=0;
for(let n=0;n<600;n++){
 const t=new Twin({size:3,start:[2*rand()-1,2*rand()-1],drag:1+1.2*rand()});
 for(let j=0;j<25;j++){
  t.heightCommand=t.cells.map(()=>.2+.6*rand());
  const f=features(t,t.cells.map(c=>endpoint(c,t.heightCommand[c.id])));
  for(let k=0;k<12;k++)t.tick();
  for(let axis=0;axis<2;axis++){
   if(Math.abs(axis?t.y:t.x)>=1)continue; // ignore clipping at the walls
   const row=[...f[axis],axis?t.vy:t.vx];count++;
   for(let i=0;i<3;i++)for(let k=0;k<4;k++)m[i][k]+=row[i]*row[k];
  }
 }
}
for(let i=0;i<3;i++){
 const pivot=m[i][i];if(Math.abs(pivot)<1e-9)throw Error('Singular fit');
 m[i]=m[i].map(x=>x/pivot);
 for(let j=0;j<3;j++)if(i!==j)m[j]=m[j].map((x,k)=>x-m[j][i]*m[i][k]);
}
const weights=m.map(row=>+row[3].toFixed(10));
console.log({count,weights});
const fs=require('fs'),p=__dirname+'/predict.js';
fs.writeFileSync(p,fs.readFileSync(p,'utf8').replace(/(\/\*FIT\*\/)\[[^\]]+\]/,'$1'+JSON.stringify(weights)));
