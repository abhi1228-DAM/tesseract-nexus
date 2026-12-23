'use strict';
const LoopBase=typeof module!=='undefined'?require('../adaptive/twin').AdaptiveTwin:AdaptiveTwin;
const loopZone=i=>3*Math.floor(i/27)+Math.floor(i%9/3);
class Mission extends LoopBase{
 constructor({damping=true,loss=.06,scripted=true,networkSeed=705, ...opts}={}){
  super({...opts,size:9,mode:'event'});
  if(!Number.isFinite(loss)||loss<0||loss>1)throw Error('Invalid loss');
  this.damping=damping;this.rest=false;this.meanPose=null;this.loss=loss;this.scripted=scripted;this.networkSeed=networkSeed;this.clock=0;
  this.zones=Array.from({length:9},()=>({queue:[],last:-100,held:true,down:false,packet:null}));
  this.dropped=0;this.sent=0;this.traceRows=[];this.log=[];this.linkHold=0;this.lastMode='';
  this.note('Mission initialized');
 }
 randomLink(){this.networkSeed=(1664525*this.networkSeed+1013904223)>>>0;return this.networkSeed/4294967296;}
 note(text){this.log.unshift({time:+this.time.toFixed(3),text});if(this.log.length>200)this.log.pop();}
 link(id,down){
  const z=this.zones[id];z.down=down;z.queue=[];
  this.note('Zone '+(id+1)+(down?' disconnected':' reconnected'));
 }
 get online(){return this.zones.filter(z=>!z.held).length;}
 get stage(){return !this.pose()?'Vision hold':this.online<9?'Link hold':this.phase==='Scan'?'Diagnosing':'Transport';}
 exchange(desired){
  const k=++this.clock;
  for(const z of this.zones){
   const miss=this.randomLink()<this.loss,delay=1+Math.floor(2*this.randomLink());
   this.sent++;
   if(miss||z.down)this.dropped++;else z.queue.push({seq:k,due:k+delay,desired});
   // Shared two-tick playback deadline. No late packet can overwrite a newer one.
   for(const p of z.queue)if(p.due<=k&&p.seq<=k-2&&p.seq>z.last){z.packet=p.desired;z.last=p.seq;}
   z.queue=z.queue.filter(p=>p.seq>k-2);
   z.held=k-z.last>6;
  }
 }
 transportCommand(){
  return this.cells.map(c=>this.zones[loopZone(c.id)].packet?.[c.id]??.5);
 }
 finishScan(){
  super.finishScan();this.nextScan=this.time+8;
  this.note('Probe '+this.probeCount+' · flagged '+([...this.diagnosed].map(i=>i+1).join(', ')||'none'));
  this.flush();
 }
 flush(){for(const z of this.zones){z.queue=[];z.packet=null;}}
 updateActuators(shape){
  const valid=!!this.pose();
  let requested=this.cells.map(()=>.5);
  if(valid&&this.phase==='Transport'){
   requested=super.transportCommand();
   const p=this.pose(),m=this.meanPose??p;
   this.meanPose={x:.88*m.x+.12*p.x,y:.88*m.y+.12*p.y};
   const distance=Math.hypot(this.meanPose.x-this.tx,this.meanPose.y-this.ty);
   // Hysteresis suppresses noisy control reversals near the destination.
   this.rest=this.damping&&this.diagnosed.size===0&&distance<(this.rest?.19:.105);
   if(this.rest)requested.fill(.5);
  }else{this.rest=false;this.meanPose=null;}
  this.exchange(requested);
  if(!valid||this.online<9){
   if(this.online<9)this.linkHold+=1/30;
   if(this.phase==='Scan'&&this.scanIndex)this.beginScan('Interrupted probe');
   this.command.fill(.5);
   // A local interlock invalidates every queued motion, including packets in transit.
   for(const z of this.zones){z.packet=null;for(const p of z.queue)p.desired=this.command.slice();}
   for(const c of this.cells){
    const id=c.id,old=c.h;
    c.h=loopD.actuator(old,.5,this.actual.get(id)??this.gains[id],loopD.DIAG_DT);
    this.observed[id]=this.sensors[id].read(c.h);this.travel+=8*Math.abs(old-c.h);c.flash=0;
   }
   this.rest=false;this.meanPose=null;this.needPlan=true;return;
  }
  if(this.needPlan){this.plan();this.needPlan=false;}
  // A synchronized local probe runs only while the camera and all links are healthy.
  super.updateActuators(shape);
 }
 tick(){
  if(this.scripted){
   if(this.steps===360){this.inject(40);this.note('Fixture jammed cell 41');}
   if(this.steps===720){this.manualOcclusion=true;this.note('Camera covered');}
   if(this.steps===900){this.manualOcclusion=false;this.note('Camera uncovered');}
   if(this.steps===1440)this.link(2,true);
   if(this.steps===1680)this.link(2,false);
   if(this.steps===1920&&this.actual.has(40)){this.toggle(40);this.note('Fixture released cell 41');}
  }
  super.tick();
  if(this.steps%4===0){
   const mode=this.stage;
   if(mode!==this.lastMode){this.note(mode);this.lastMode=mode;}
  }
  if(this.steps%12===0){
   const p=this.pose();
   this.traceRows.push([this.time,this.stage,p?.x??'',p?.y??'',p?.radius===undefined?'':40*p.radius,this.online,this.sent,this.dropped,this.probeCount,[...this.diagnosed].map(i=>i+1).join('|'),this.error*40,this.speed*40,this.travel]);
   if(this.traceRows.length>6000)this.traceRows.shift();
  }
 }
}
const loopD=typeof module!=='undefined'?require('../intelligence/diagnosis'):{actuator,DIAG_DT};
if(typeof module!=='undefined')module.exports={Mission};
