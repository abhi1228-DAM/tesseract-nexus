'use strict';
const ATBase=typeof module!=='undefined'?require('../vision/vision-twin').VisionTwin:VisionTwin;
const ATKalman=typeof module!=='undefined'?require('./filter').AdaptiveKalman:AdaptiveKalman;
class AdaptiveTwin extends ATBase{
 constructor({estimator='adaptive',stress='clear',cameraSeed=77,...opts}={}){
  if(!['filtered','fixed','adaptive'].includes(estimator)||!['clear','variable','occluded'].includes(stress))throw Error('Invalid adaptive experiment');
  super({...opts,vision:'filtered',condition:stress==='variable'?'latency':stress,cameraSeed});
  this.estimator=estimator;this.stress=stress;
  if(estimator!=='filtered')this.filter=new ATKalman({adaptive:estimator==='adaptive'});
  // Extra synthetic acquisition disturbance; all controllers get the same seeded
  // noise sequence per scenario. The detector sees only raster pixels.
  let rng=(cameraSeed^0x1234abcd)>>>0;
  const rand=()=>{rng=(1664525*rng+1013904223)>>>0;return rng/4294967296;};
  const capture=this.camera.capture.bind(this.camera);
  this.camera.capture=(x,y,t,o)=>{
   const noisy=stress!=='clear'&&((t>=8&&t<20)||(t>=30&&t<40));
   const sigma=noisy?.14:.013;
   const dx=(rand()+rand()+rand()+rand()-2)*sigma,dy=(rand()+rand()+rand()+rand()-2)*sigma;
   const burst=rand(),angle=rand()*Math.PI*2;
   const outlier=noisy&&burst<.012?.65:0;
   return capture(x+dx+outlier*Math.cos(angle),y+dy+outlier*Math.sin(angle),t,o);
  };
  this.covered=0;this.uncertaintyN=0;this.radiusSum=0;this.adaptiveRows=[];
 }
 tick(){
  super.tick();
  if(this.steps%6===0){
   const p=this.pose(),e=this.filter.estimate?.(this.time),err=p?Math.hypot(p.x-this.x,p.y-this.y):null;
   if(p&&e){this.uncertaintyN++;this.covered+=err<=e.radius?1:0;this.radiusSum+=e.radius;}
   this.adaptiveRows.push([this.time,this.x,this.y,p?.x??'',p?.y??'',e?e.radius*40:'',this.filter.r===undefined?'':Math.sqrt(this.filter.r)*40,this.filter.nis??'',this.filter.rejected,p?0:1,err===null?'':err*40]);
   if(this.adaptiveRows.length>14400)this.adaptiveRows.shift();
  }
 }
}
if(typeof module!=='undefined')module.exports={AdaptiveTwin};
