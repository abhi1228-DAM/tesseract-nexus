'use strict';
const VisionBase=typeof module!=='undefined'?require('../intelligence/research-twin').ResearchTwin:ResearchTwin;
const VCam=typeof module!=='undefined'?require('./camera'):{RasterCamera,PoseFilter,detect};
const VParent=typeof module!=='undefined'?require('../twin/model').Twin:Twin;
class VisionTwin extends VisionBase{
 constructor({vision='filtered',condition='clear',cameraSeed=77,...opts}={}){
  super(opts);
  if(!['filtered','raw','ideal'].includes(vision)||!['clear','latency','occluded'].includes(condition))throw Error('invalid vision config');
  this.vision=vision;this.condition=condition;this.camera=new VCam.RasterCamera(cameraSeed);this.filter=new VCam.PoseFilter(vision);
  this.queue=[];this.nextFrame=0;this.lastReceived=null;this.measurement=null;this.manualOcclusion=false;this.stale=false;
  this.frames=0;this.validFrames=0;this.guardTime=0;this.trackSum=0;this.trackN=0;this.trackMax=0;this.history=[];this.replans=0;
  this.plan();
 }
 pose(){
  if(this.vision==='ideal')return{x:this.x,y:this.y,vx:this.vx,vy:this.vy,age:0};
  return this.filter?.at(this.time)??null;
 }
 plan(){
  // Base constructor calls plan before the camera exists. Never initialize from truth.
  const p=this.pose();if(!p){this.goals=[];this.routeState='Awaiting vision';return;}
  const planner={x:p.x,y:p.y,tx:this.tx,ty:this.ty,r:this.r,mode:this.mode,cells:this.cells,faultDistance:VParent.prototype.faultDistance};
  VParent.prototype.plan.call(planner);this.goals=planner.goals;this.routeState=planner.routeState;this.replans=(this.replans??0)+1;
 }
 allocate(gx,gy){
  // Parent inverse allocator sees the estimated pose on a transient controller object.
  // Plant state is never overwritten and no controller receives injected fault IDs.
  const p=this.pose();if(!p)return this.cells.map(()=>.5);
  const controller={x:p.x,y:p.y,cells:this.cells,observed:this.observed};
  return VisionBase.prototype.allocate.call(controller,gx,gy);
 }
 transportCommand(){
  const p=this.pose();if(!p)return this.cells.map(()=>.5);
  while(this.goals.length>1&&Math.hypot(p.x-this.goals[0][0],p.y-this.goals[0][1])<.4)this.goals.shift();
  const [tx,ty]=this.goals[0]??[this.tx,this.ty];
  let gx=.07*(p.x-tx)+.12*p.vx,gy=.07*(p.y-ty)+.12*p.vy;
  if(this.routeState==='No path'){gx=.35*p.vx;gy=.35*p.vy;}
  return this.allocate(gx,gy);
 }
 cameraStep(){
  if(this.time+1e-8>=this.nextFrame){
   const hidden=this.manualOcclusion||(this.condition==='occluded'&&((this.time>=5&&this.time<6.5)||(this.time>=16&&this.time<18)));
   const f=this.camera.capture(this.x,this.y,this.time,{hidden,clutter:this.condition!=='clear',dim:this.condition==='occluded'});
   const delay=this.condition==='clear'?.06:this.condition==='latency'?.18:.12;
   this.queue.push({f,arrival:this.time+delay});this.nextFrame+=.05;this.frames++;
  }
  while(this.queue.length&&this.queue[0].arrival<=this.time+1e-8){
   const {f}=this.queue.shift();this.lastReceived=f;
   const d=VCam.detect(f);this.measurement=d;
   if(d){const [x,y]=this.camera.calibration.unproject(d.u,d.v);if(this.filter.observe(x,y,f.captureTime))this.validFrames++;}
  }
  const p=this.pose(),lost=!p;
  if(lost){this.guardTime+=1/120;if(!this.stale){this.stale=true;this.routeState='Vision hold';if(this.phase==='Scan')this.beginScan('Reacquired vision');}}
  else if(this.stale||this.routeState==='Awaiting vision'){this.stale=false;this.plan();}
  if(p&&this.vision!=='ideal'){const e=Math.hypot(p.x-this.x,p.y-this.y)*40;this.trackSum+=e;this.trackN++;this.trackMax=Math.max(this.trackMax,e);}
 }
 updateActuators(shape){
  if(!this.pose()){
   // Stop differential transport/probing and request neutral height in the simulated plant.
   // This does not guarantee that the ball stops, particularly with jammed cells.
   this.command.fill(.5);
   for(const c of this.cells){const i=c.id,old=c.h;c.h=VD.actuator(c.h,.5,this.actual.get(i)??this.gains[i],VD.DIAG_DT);this.observed[i]=this.sensors[i].read(c.h);c.flash=Math.min(1,Math.abs(c.h-old)*55);this.travel+=Math.abs(c.h-old)*8;}
   return;
  }
  super.updateActuators(shape);
 }
 tick(){
  this.cameraStep();super.tick();
  if(this.steps%12===0){const p=this.pose();this.history.push([this.time,this.x,this.y,p?.x??'',p?.y??'',p?Math.hypot(p.x-this.x,p.y-this.y)*40:'',p?.age??'',this.error*40,this.stale?1:0,this.diagnosed.size]);if(this.history.length>7200)this.history.shift();}
 }
}
const VD=typeof module!=='undefined'?require('../intelligence/diagnosis'):{actuator,DIAG_DT};
if(typeof module!=='undefined')module.exports={VisionTwin};
