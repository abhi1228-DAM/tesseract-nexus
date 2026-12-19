'use strict';
// V0.3 experimental virtual plant. Use only in simulation.
const BaseTwin=typeof module!=='undefined'?require('../twin/model').Twin:Twin;
const D=typeof module!=='undefined'?require('./diagnosis'):{rng,normal,probe,actuator,Sensor,SpikeEncoder,probability,SCAN_SAMPLES,DIAG_DT,meanWindow};
const MODEL=typeof module!=='undefined'?require('./model.json'):/*MODEL*/null;
const RDT=1/120,RM=40,RS=8,lim=(v,a,b)=>Math.max(a,Math.min(b,v));
class ResearchTwin extends BaseTwin{
 constructor({size=9,mode='event',faults=[],seed=881,start,target,drag=1.6,noise=.009}={}){
  super({size,mode:'adaptive',start,target,drag});
  this.policy=mode;
  if(!['learned','event','residual','excursion','oracle','blind'].includes(mode))throw Error('invalid policy');
  this.seed=seed;this.rand=D.rng(seed);this.noise=noise;
  this.actual=new Map();this.diagnosed=new Set();this.diagnoses=[];this.audit=[];this.trueFaultStart=new Map();
  this.scanIndex=0;this.phase='Scan';this.nextScan=12;this.probeCount=0;this.controlTick=0;
  this.gains=this.cells.map(()=>.76+this.rand()*.48);
  this.sensors=this.cells.map((c,i)=>new D.Sensor({noise,bias:(this.rand()-.5)*.028,delay:1+Math.floor(this.rand()*4),seed:seed*173+i,initial:c.h}));
  this.observed=this.cells.map(c=>c.h);this.risk=this.cells.map(()=>0);this.earliestScan=0;this.scanReason='Startup';
  this.command=this.cells.map(()=>.5);this.encoders=this.cells.map(()=>new D.SpikeEncoder());this.residual=this.cells.map(()=>0);this.scanMeasurements=this.cells.map(()=>[]);
  for(const fault of faults){if(typeof fault==='number')this.inject(fault,0);else this.inject(fault.id,fault.gain??0,fault.position);}
  if(this.policy==='oracle'||this.policy==='blind'){this.phase='Transport';this.applyMap(this.policy==='oracle'?[...this.actual.keys()]:[]);}
 }
 inject(id,gain=0,position){
  if(!this.cells[id]||!Number.isFinite(gain)||gain<0||gain>.2)throw Error('invalid injection');
  if(position!==undefined){if(!Number.isFinite(position)||position<0||position>1||this.time!==0)throw Error('invalid initial position');this.cells[id].h=position;this.observed[id]=position;this.sensors[id].queue.fill(position);}
  this.actual.set(id,gain);this.trueFaultStart.set(id,this.time);this.audit.push({time:this.time,kind:'injected',id,gain});
  if(this.policy==='oracle')this.applyMap([...this.actual.keys()]);
 }
 toggle(id){
  if(this.actual.has(id)){this.actual.delete(id);this.trueFaultStart.delete(id);this.audit.push({time:this.time,kind:'released',id});if(this.policy==='oracle')this.applyMap([...this.actual.keys()]);}
  else this.inject(id,0);
 }
 clearFaults(){for(const id of [...this.actual.keys()])this.toggle(id);}
 applyMap(ids){
  this.diagnosed=new Set(ids);for(const c of this.cells)c.bad=this.diagnosed.has(c.id);
  this.plan();
 }
 beginScan(reason='Manual'){
  if(this.policy==='oracle'||this.policy==='blind')return;
  this.phase='Scan';this.scanReason=reason;this.scanIndex=0;this.encoders=this.cells.map(()=>new D.SpikeEncoder());this.residual=this.cells.map(()=>0);this.scanMeasurements=this.cells.map(()=>[]);
 }
 finishScan(){
  let ids=[],scores=[];
  for(let i=0;i<this.cells.length;i++){
   let p=D.probability(this.encoders[i].vector(),MODEL.weights);
   const excursion=Math.abs(D.meanWindow(this.scanMeasurements[i],8,12)-D.meanWindow(this.scanMeasurements[i],26,30));
   const flagged=this.policy==='residual'?this.residual[i]>=MODEL.residualThreshold:this.policy==='excursion'?1-excursion>=MODEL.excursionThreshold:p>=MODEL.threshold;
   if(flagged)ids.push(i);
   scores.push(p);
  }
  this.applyMap(ids);this.probeCount++;
  this.diagnoses.push({time:this.time,reason:this.scanReason,predicted:ids.slice(),actual:[...this.actual.keys()].sort((a,b)=>a-b),scores});
  for(const id of ids)this.audit.push({time:this.time,kind:'diagnosed',id,score:scores[id]});
  this.phase='Transport';this.nextScan=this.time+(this.policy==='event'?26:12);this.earliestScan=this.time+3;this.risk.fill(0);
 }
 // Inverse gradient allocation. Only inferred stuck pins use sensor-derived
 // heights; actual injection state is not available to the controller.
 allocate(gx,gy){
  let w=0,wx=0,wy=0,terms=[];
  for(const c of this.cells){let dx=c.x-this.x,dy=c.y-this.y,d=dx*dx+dy*dy;
   let a=d<=12?Math.exp(-d/.85):0,ax=2*dx*a/.85,ay=2*dy*a/.85;
   w+=a;wx+=ax;wy+=ay;terms.push({a,ax,ay,dx,dy,d});
  }
  for(const t of terms){t.x=(t.ax*w-t.a*wx)/(w*w);t.y=(t.ay*w-t.a*wy)/(w*w);}
  let mag=Math.max(1,Math.hypot(gx,gy)/.32);gx/=mag;gy/=mag;
  let h=terms.map((t,i)=>this.cells[i].bad?this.observed[i]:lim(.5+.48*Math.tanh((gx*t.dx+gy*t.dy)*1.9)*Math.exp(-t.d/12),.04,.96));
  for(let iter=0;iter<30;iter++){
   let x=0,y=0;for(let i=0;i<h.length;i++){x+=terms[i].x*h[i];y+=terms[i].y*h[i];}
   let ex=x-gx,ey=y-gy;
   if(Math.hypot(ex,ey)<.009)break;
   for(let i=0;i<h.length;i++)if(!this.cells[i].bad)h[i]=lim(h[i]-.72*(terms[i].x*ex+terms[i].y*ey),.03,.97);
  }
  return h;
 }
 transportCommand(shape){
  while(this.goals.length>1&&Math.hypot(this.x-this.goals[0][0],this.y-this.goals[0][1])<.4)this.goals.shift();
  const [tx,ty]=this.goals[0]??[this.tx,this.ty];
  let gx=.13*(this.x-tx)+.23*this.vx,gy=.13*(this.y-ty)+.23*this.vy;
  if(this.routeState==='No path'){gx=.35*this.vx;gy=.35*this.vy;}
  if(shape==='wave')return this.cells.map(c=>.5+.42*Math.cos(Math.hypot(c.x,c.y)*1.7-3*this.time));
  if(shape==='calibration')return this.cells.map(c=>c.id===Math.floor(this.cells.length/2)?.5+.42*Math.sin(this.time*1.4):.5);
  return this.allocate(gx,gy);
 }
 updateActuators(shape){
  if(this.phase==='Transport'&&shape==='transport'&&this.policy!=='oracle'&&this.policy!=='blind'){
   if(this.time>=this.nextScan)this.beginScan('Periodic audit');
   else if(this.policy==='event'&&this.time>=this.earliestScan&&this.risk.some((v,id)=>v>.12&&!this.diagnosed.has(id)))this.beginScan('Tracking residual');
  }
  const scanning=this.phase==='Scan';
  if(scanning)this.command.fill(D.probe(this.scanIndex));else this.command=this.transportCommand(shape);
  for(const c of this.cells){
   const i=c.id,old=c.h,target=this.command[i];
   // This is the virtual plant boundary; the actual fault is used only here
   // (plus oracle experiment and outcome reporting), never in learned allocation.
   c.h=D.actuator(c.h,target,this.actual.get(i)??this.gains[i],D.DIAG_DT);
   this.observed[i]=this.sensors[i].read(c.h);
   if(!scanning)this.risk[i]=.95*this.risk[i]+.05*Math.abs(target-this.observed[i]);
   c.flash=Math.min(1,Math.abs(c.h-old)*55);this.travel+=Math.abs(c.h-old)*RS;
   if(scanning){this.encoders[i].step(target,this.observed[i]);this.spikes+=this.encoders[i].last.reduce((a,b)=>a+b,0);this.scanMeasurements[i].push(this.observed[i]);this.residual[i]+=Math.abs(target-this.observed[i])/D.SCAN_SAMPLES;}
  }
  if(scanning&&++this.scanIndex===D.SCAN_SAMPLES)this.finishScan();
 }
 tick(shape='transport'){
  this.steps++;this.time+=RDT;
  if(this.steps%4===0)this.updateActuators(shape);
  if(shape==='transport'){
   const {gx,gy}=this.field(this.x,this.y),gain=9.81/(RM/1000)*5/7*RS/RM;
   this.vx+=RDT*(-gain*gx-this.drag*this.vx);this.vy+=RDT*(-gain*gy-this.drag*this.vy);
   const nx=this.x+RDT*this.vx,ny=this.y+RDT*this.vy,x=lim(nx,-this.r,this.r),y=lim(ny,-this.r,this.r);
   this.distance+=Math.hypot(x-this.x,y-this.y)*RM;this.x=x;this.y=y;
   if(x!==nx)this.vx=0;if(y!==ny)this.vy=0;
   this.faultExposure+=[...this.actual].some(([id])=>Math.hypot(x-this.cells[id].x,y-this.cells[id].y)<1)?RDT:0;
   this.hold=this.error<.22&&this.speed<.15?this.hold+RDT:0;
   if(this.hold>=.5&&this.arrived===null)this.arrived=this.time;
   if(this.steps%12===0){
    this.trace.push([x,y]);if(this.trace.length>240)this.trace.shift();
    this.samples.push([this.time,this.error*RM,this.speed*RM,this.spikes,this.travel,this.faultExposure,this.tx,this.ty,[...this.diagnosed].join('|')]);
    if(this.samples.length>7200)this.samples.shift();
   }
  }
 }
}
if(typeof module!=='undefined')module.exports={ResearchTwin,MODEL};
