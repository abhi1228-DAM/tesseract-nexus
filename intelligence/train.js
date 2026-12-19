'use strict';
const {probability,makeExamples}=require('./diagnosis');
const fs=require('node:fs'),path=require('node:path');
const train=makeExamples(617,1200),validation=makeExamples(981,300,true),test=makeExamples(2109,600,true);
const weights=Array(25).fill(0),history=[];
for(let epoch=0;epoch<500;epoch++){
 let grad=Array(25).fill(0),loss=0;
 for(const row of train){
  let p=probability(row.features,weights),e=p-row.label;
  grad[0]+=e;for(let j=0;j<24;j++)grad[j+1]+=e*row.features[j];
  loss-=row.label*Math.log(Math.max(p,1e-12))+(1-row.label)*Math.log(Math.max(1-p,1e-12));
 }
 for(let j=0;j<25;j++)weights[j]-=.4*(grad[j]/train.length+(j?.001*weights[j]:0));
 if(epoch%50===0||epoch===499)history.push({epoch,loss:+(loss/train.length).toFixed(6)});
}
function metrics(rows,predict){
 let tp=0,fp=0,tn=0,fn=0;
 for(const row of rows){let pred=predict(row);if(row.label){if(pred)tp++;else fn++;}else if(pred)fp++;else tn++;}
 return {n:rows.length,tp,fp,tn,fn,accuracy:(tp+tn)/rows.length,precision:tp/(tp+fp||1),recall:tp/(tp+fn||1)};
}
// Select each predictor's decision threshold only on validation; test stays held out.
function select(values,fn){return values.map(threshold=>({threshold,m:metrics(validation,r=>fn(r)>=threshold)}))
 .sort((a,b)=>(b.m.accuracy-a.m.accuracy)||(a.m.fp-b.m.fp)||b.threshold-a.threshold)[0].threshold;}
const threshold=select(Array.from({length:51},(_,i)=>.25+i*.01),r=>probability(r.features,weights));
const residualThreshold=select(Array.from({length:36},(_,i)=>.08+i*.006),r=>r.residual);
const excursionThreshold=select(Array.from({length:51},(_,i)=>.45+i*.010),r=>-r.excursion+1);
const model={version:'0.3',features:24,weights,threshold,residualThreshold,excursionThreshold,
 train:{seed:617,n:train.length},validation:{seed:981,n:validation.length},test:{seed:2109,n:test.length},history,
 metrics:{lif:metrics(test,r=>probability(r.features,weights)>=threshold),residual:metrics(test,r=>r.residual>=residualThreshold),excursion:metrics(test,r=>1-r.excursion>=excursionThreshold)},
 note:'Synthetic probe sequences only. Learned logistic readout of fixed recurrent LIF reservoir. No physical sensor validation.'};
fs.writeFileSync(path.join(__dirname,'model.json'),JSON.stringify(model,null,2)+'\n');
console.log(JSON.stringify({threshold,residualThreshold,history,metrics:model.metrics},null,2));
