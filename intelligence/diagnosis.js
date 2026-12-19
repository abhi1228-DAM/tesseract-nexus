'use strict';
// Independent virtual actuator plant, sensor channel and temporal LIF encoder.
const DIAG_DT=1/30, SCAN_SAMPLES=48, DCLAMP=(x,a,b)=>Math.max(a,Math.min(b,x));
function rng(seed){
 let s=seed>>>0;return ()=>{s=(Math.imul(1664525,s)+1013904223)>>>0;return s/4294967296;};
}
function normal(r){return Math.sqrt(-2*Math.log(Math.max(r(),1e-12)))*Math.cos(2*Math.PI*r());}
function probe(k){return k<12?.78:k<30?.22:k<42?.76:.5;}
function actuator(h,cmd,gain,dt=DIAG_DT){
 return DCLAMP(h+DCLAMP(8*(cmd-h),-1.8,1.8)*gain*dt,0,1);
}
class Sensor{
 constructor({noise=.006,bias=0,delay=2,seed=1,initial=.5}={}){
  this.noise=noise;this.bias=bias;this.queue=Array(delay+1).fill(initial);this.rand=rng(seed);
 }
 read(h){this.queue.push(h);return DCLAMP(this.queue.shift()+this.bias+this.noise*normal(this.rand),0,1);}
}
// Fixed heterogeneous recurrent LIF network. The logistic readout learns weights
// from firing rates. No actual lock/fault state is supplied to this network.
class SpikeEncoder{
 constructor(){
  this.n=24;this.v=Array(this.n).fill(0);this.last=Array(this.n).fill(0);this.count=Array(this.n).fill(0);
  this.t=0;this.prev=null;
 }
 step(cmd,measurement){
  const r=Math.abs(cmd-measurement),mv=this.prev===null?0:Math.abs(measurement-this.prev),delta=this.prev===null?0:measurement-this.prev;
  this.prev=measurement;
  // Residual, responsiveness, tracking direction, and command amplitude.
  const f=[DCLAMP(r*2.5,0,1),DCLAMP(mv*14,0,1),DCLAMP((cmd-measurement)*delta*70,-1,1),Math.abs(cmd-.5)*3];
  const next=[];
  for(let i=0;i<this.n;i++){
   const group=Math.floor(i/6),threshold=.65+(i%6)*.105;
   let input=group===0?f[0]*.8:group===1?f[1]*.95:group===2?Math.max(0,f[2])*.95:Math.max(0,f[0]-f[1])*.95;
   input+=.09*f[3]+.10*this.last[(i+23)%24]-.08*this.last[(i+12)%24];
   this.v[i]=Math.max(0,.80*this.v[i]+input);
   next[i]=this.v[i]>=threshold?1:0;if(next[i]){this.v[i]-=threshold;this.count[i]++;}
  }
  this.last=next;this.t++;
 }
 vector(){return this.count.map(x=>x/Math.max(1,this.t));}
}
function probability(features,weights){
 if(weights.length!==features.length+1)throw Error('invalid readout');
 let p=weights[0];for(let i=0;i<features.length;i++)p+=weights[i+1]*features[i];
 return 1/(1+Math.exp(-DCLAMP(p,-40,40)));
}
function meanWindow(a,l,h){return a.slice(l,h).reduce((s,v)=>s+v,0)/(h-l);}
function makeExamples(seed,n,holdout=false){
 let r=rng(seed),rows=[];
 for(let i=0;i<n;i++){
  let label=i%2,kind=label?(i%4===1?'stuck':'weak'):'healthy';
  let gain=label?(kind==='stuck'?0:r()*(holdout?.16:.12)):(holdout?.62:.7)+r()*(holdout?.78:.60);
  let h=.12+r()*.76;
  const sensor=new Sensor({initial:h,noise:(holdout?.003:.002)+r()*(holdout?.017:.012),bias:(r()-.5)*.035,delay:1+Math.floor(r()*(holdout?5:3)),seed:Math.floor(r()*2**32)});
  let enc=new SpikeEncoder(),residual=0,observed=[];
  for(let k=0;k<SCAN_SAMPLES;k++){
   const cmd=probe(k);h=actuator(h,cmd,gain);let measured=sensor.read(h);
   enc.step(cmd,measured);observed.push(measured);residual+=Math.abs(cmd-measured)/SCAN_SAMPLES;
  }
  rows.push({label,kind,features:enc.vector(),residual,excursion:Math.abs(meanWindow(observed,8,12)-meanWindow(observed,26,30))});
 }
 return rows;
}
if(typeof module!=='undefined')module.exports={rng,normal,probe,actuator,Sensor,SpikeEncoder,probability,makeExamples,SCAN_SAMPLES,DIAG_DT,meanWindow};
