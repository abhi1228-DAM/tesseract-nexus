'use strict';
// Synthetic raster camera: RGB data is the only input to the detector.
// Units are cell pitches and simulation seconds, not real-world measurements.
const VC_SIZE=80,VC_DT=.05;
const vclamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function vcRng(seed){let s=seed>>>0;return()=>{s=(1664525*s+1013904223)>>>0;return s/4294967296;};}
function calibrate(points){
 const [p,q,r]=points;
 const dx=q.x-p.x,dy=q.y-p.y,ex=r.x-p.x,ey=r.y-p.y,det=dx*ey-dy*ex;
 if(Math.abs(det)<1e-9)throw Error('degenerate calibration');
 const a=((q.u-p.u)*ey-(r.u-p.u)*dy)/det,b=(dx*(r.u-p.u)-ex*(q.u-p.u))/det;
 const c=((q.v-p.v)*ey-(r.v-p.v)*dy)/det,d=(dx*(r.v-p.v)-ex*(q.v-p.v))/det;
 const u0=p.u-a*p.x-b*p.y,v0=p.v-c*p.x-d*p.y,inv=a*d-b*c;
 if(Math.abs(inv)<1e-9)throw Error('singular camera');
 return {project:(x,y)=>[u0+a*x+b*y,v0+c*x+d*y],unproject:(u,v)=>[(d*(u-u0)-b*(v-v0))/inv,(-c*(u-u0)+a*(v-v0))/inv]};
}
class RasterCamera{
 constructor(seed=41){
  this.random=vcRng(seed);this.size=VC_SIZE;this.frame=null;this.seq=0;
  const a=8.3,b=.37,c=-.28,d=8.05,u0=39.5,v0=39.5;
  this.project=(x,y)=>[u0+a*x+b*y,v0+c*x+d*y];
  this.calibrationPoints=[[-4,-4],[4,-4],[-4,4]].map(([x,y])=>{const [u,v]=this.project(x,y);return{x,y,u,v};});
  this.calibration=calibrate(this.calibrationPoints);
  this.base=new Uint8ClampedArray(this.size*this.size*4);
  for(let y=0;y<this.size;y++)for(let x=0;x<this.size;x++){const i=4*(y*this.size+x),g=(x%8===0||y%8===0)?48:27;this.base.set([g,g+14,g+20,255],i);}
 }
 capture(x,y,time,{hidden=false,clutter=false,dim=false}={}){
  const data=this.base.slice(),n=this.size,rand=this.random;
  const disc=(u,v,r,color)=>{for(let j=Math.max(0,Math.floor(v-r));j<=Math.min(n-1,Math.ceil(v+r));j++)for(let i=Math.max(0,Math.floor(u-r));i<=Math.min(n-1,Math.ceil(u+r));i++){if((i-u)**2+(j-v)**2<=r*r)data.set(color,4*(j*n+i));}};
  // Random pixel noise and red speckles; dimming preserves the target chromaticity.
  for(let k=0;k<90;k++){const idx=4*Math.floor(rand()*n*n);data.set([Math.floor(rand()*256),Math.floor(rand()*.6),Math.floor(rand()*.6),255],idx);}
  const [u,v]=this.project(x,y);
  if(!hidden)disc(u+(rand()-.5)*.6,v+(rand()-.5)*.6,2.9,dim?[132,33,26,255]:[235,67,38,255]);
  if(clutter){disc(13,15,1.15,[250,36,20,255]);disc(65,63,1.2,[230,40,20,255]);}
  this.frame={data,width:n,height:n,captureTime:time,seq:++this.seq};return this.frame;
 }
}
// 4-connected components; isolated red pixels and small distractors rejected.
// Two plausible blobs are ambiguous: abstain instead of choosing a target.
function detect(frame){
 const {width:w,height:h,data}=frame,mask=new Uint8Array(w*h);
 if(data.length!==w*h*4)throw Error('invalid image');
 for(let i=0;i<mask.length;i++){const j=i*4;mask[i]=data[j]>=100&&data[j]>1.65*data[j+1]&&data[j]>1.65*data[j+2]?1:0;}
 const candidates=[];
 for(let i=0;i<mask.length;i++)if(mask[i]){
  const queue=[i];mask[i]=0;let sx=0,sy=0;
  for(let k=0;k<queue.length;k++){const p=queue[k],x=p%w,y=Math.floor(p/w);sx+=x;sy+=y;
   for(const q of [x>0?p-1:-1,x<w-1?p+1:-1,y>0?p-w:-1,y<h-1?p+w:-1])if(q>=0&&mask[q]){mask[q]=0;queue.push(q);}
  }
  if(queue.length>=14&&queue.length<=47)candidates.push({u:sx/queue.length,v:sy/queue.length,area:queue.length});
 }
 return candidates.length===1?candidates[0]:null;
}
class PoseFilter{
 constructor(mode='filtered'){this.mode=mode;this.last=null;this.rejected=0;}
 observe(x,y,t){
  if(![x,y,t].every(Number.isFinite))return false;
  if(!this.last){this.last={x,y,vx:0,vy:0,t};return true;}
  const p=this.last,dt=t-p.t;if(dt<=0)return false;
  if(dt>.65){this.last={x,y,vx:0,vy:0,t};return true;}
  const px=p.x+p.vx*dt,py=p.y+p.vy*dt,ex=x-px,ey=y-py;
  if(Math.hypot(ex,ey)>.9){this.rejected++;return false;}
  const alpha=this.mode==='raw'?1:.7,beta=this.mode==='raw'?1:.30;
  this.last={x:px+alpha*ex,y:py+alpha*ey,vx:vclamp(p.vx+beta*ex/dt,-3,3),vy:vclamp(p.vy+beta*ey/dt,-3,3),t};return true;
 }
 at(t){
  if(!this.last)return null;const p=this.last,age=t-p.t;
  if(age<0||age>.45)return null;
  const dt=this.mode==='raw'?0:age;
  return {x:vclamp(p.x+p.vx*dt,-4,4),y:vclamp(p.y+p.vy*dt,-4,4),vx:p.vx,vy:p.vy,age};
 }
}
if(typeof module!=='undefined')module.exports={RasterCamera,PoseFilter,detect,calibrate};
