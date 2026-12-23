/* Tesseract Nexus: fixed-step reduced-order rolling dynamics, millimetre CAD geometry.
   Cell units for x/y; normalized 0..1 actuator stroke. This is a virtual plant. */
'use strict';
const PITCH_MM=40, STROKE_MM=8, DT=1/120;
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const hypot=Math.hypot;
function pivot(deg) {
 const a=deg*Math.PI/180, x=-8+8*Math.cos(a);
 return 21+8*Math.sin(a)+Math.sqrt(400-x*x);
}
const LOW=pivot(-30);
function linkage(h) {
 let lo=-30,hi=30;
 for(let j=0;j<24;j++){const m=(lo+hi)/2;if(pivot(m)<LOW+STROKE_MM*clamp(h,0,1))lo=m;else hi=m;}
 const a=(lo+hi)/2, rad=a*Math.PI/180;
 return {angle:a,x:-8+8*Math.cos(rad),tipZ:21+8*Math.sin(rad),pivotZ:pivot(a)};
}
class Twin {
 constructor({size=9,mode='adaptive',faults=[],start,target,drag=1.6,leak=.16,pulseStep=.008}={}) {
  if(![3,5,7,9,13].includes(size)||!['analog','spike','adaptive'].includes(mode))throw Error('invalid config');
  if(!Number.isFinite(drag)||drag<.5||drag>4||!Number.isFinite(leak)||leak<.04||leak>.6||!Number.isFinite(pulseStep)||pulseStep<.002||pulseStep>.015)throw Error('invalid dynamics');
  this.pulseStep=pulseStep;this.size=size;this.r=(size-1)/2;this.mode=mode;this.drag=drag;this.leak=leak;
  this.cells=Array.from({length:size*size},(_,id)=>({id,x:id%size-this.r,y:Math.floor(id/size)-this.r,h:.5,u:0,flash:0,bad:false}));
  this.goals=[];this.reset(start,target);
  for(const id of faults){if(!this.cells[id])throw Error('invalid fault');this.cells[id].bad=true;this.cells[id].h=0;}
  this.plan();
 }
 reset(start,target) {
  let r=this.r;
  this.x=start?.[0]??-.8*r;this.y=start?.[1]??0;
  this.tx=target?.[0]??.8*r;this.ty=target?.[1]??0;
  this.vx=this.vy=this.time=this.travel=this.spikes=this.hold=this.distance=this.faultExposure=0;
  this.arrived=null;this.trace=[];this.samples=[];this.steps=0;
  for(const c of this.cells){c.h=c.bad?0:.5;c.u=0;c.flash=0;}
  this.plan();
 }
 get error(){return hypot(this.x-this.tx,this.y-this.ty);}
 get speed(){return hypot(this.vx,this.vy);}
 faultDistance(x,y){let d=Infinity;for(const c of this.cells)if(c.bad)d=Math.min(d,hypot(x-c.x,y-c.y));return d;}
 setTarget(x,y){this.tx=clamp(x,-this.r,this.r);this.ty=clamp(y,-this.r,this.r);this.hold=0;this.arrived=null;this.plan();}
 toggle(id){const c=this.cells[id];if(!c)return;c.bad=!c.bad;c.u=0;this.hold=0;this.arrived=null;this.plan();}
 // Find a sequence of half-pitch waypoints with a clearance penalty.
 plan(){
  this.goals=[];this.routeState='Direct';
  if(this.mode!=='adaptive'||!this.cells.some(c=>c.bad))return;
  const n=this.r*4+1,ix=x=>clamp(Math.round((x+this.r)*2),0,n-1);
  const xy=id=>[id%n/2-this.r,Math.floor(id/n)/2-this.r];
  const start=ix(this.y)*n+ix(this.x),end=ix(this.ty)*n+ix(this.tx);
  const open=new Map([[start,0]]),cost=new Map([[start,0]]),parent=new Map();
  const heuristic=id=>{const [x,y]=xy(id);return hypot(x-this.tx,y-this.ty);};
  while(open.size){
   let cur=-1,best=Infinity;
   for(const [id,g] of open){let f=g+heuristic(id);if(f<best){best=f;cur=id;}}
   if(cur===end)break;
   open.delete(cur);
   const cx=cur%n,cy=Math.floor(cur/n),[x,y]=xy(cur);
   for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]){
    const a=cx+dx,b=cy+dy;if(a<0||a>=n||b<0||b>=n)continue;
    const id=b*n+a,[px,py]=xy(id),d=this.faultDistance(px,py);
    // Permit escape when starting close to a fault, but penalize close approaches.
    const mid=this.faultDistance((x+px)/2,(y+py)/2);
    if((d<2.3||mid<2.3)&&id!==end&&this.faultDistance(x,y)>=2.3)continue;
    const weight=hypot(dx,dy)*.5*(1+20*Math.exp(-(Math.min(d,mid)**2)/1.8));
    const g=cost.get(cur)+weight;
    if(g<(cost.get(id)??Infinity)){cost.set(id,g);open.set(id,g);parent.set(id,cur);}
   }
  }
  if(start!==end&&!parent.has(end)){this.routeState='No path';return;}
  let ids=[],c=end;while(c!==start){ids.push(c);c=parent.get(c);}
  const pts=ids.reverse().map(xy);
  // Drop consecutive collinear waypoints.
  let prev=xy(start);
  for(let i=0;i<pts.length;i++){
   let p=pts[i],q=pts[i+1];
   if(!q||Math.abs((p[0]-prev[0])*(q[1]-p[1])-(p[1]-prev[1])*(q[0]-p[0]))>1e-6){this.goals.push(p);prev=p;}
  }
  this.goals.push([this.tx,this.ty]);this.routeState='Routed';
 }
 // Exact gradient of a Gaussian-interpolated surface, local finite support.
 field(x,y) {
  let z=0,w=0,zx=0,zy=0,wx=0,wy=0;
  for(const c of this.cells){let dx=c.x-x,dy=c.y-y,d=dx*dx+dy*dy;if(d>12)continue;
   let a=Math.exp(-d/.85),ax=2*dx*a/.85,ay=2*dy*a/.85;
   w+=a;z+=a*c.h;wx+=ax;wy+=ay;zx+=ax*c.h;zy+=ay*c.h;
  }
  return {h:z/w,gx:(zx*w-z*wx)/(w*w),gy:(zy*w-z*wy)/(w*w)};
 }
 tick(shape='transport'){
  this.time+=DT;this.steps++;
  while(this.goals.length>1&&hypot(this.x-this.goals[0][0],this.y-this.goals[0][1])<.42)this.goals.shift();
  const [tx,ty]=this.goals[0]??[this.tx,this.ty];
  let gx=.12*(this.x-tx)+.22*this.vx,gy=.12*(this.y-ty)+.22*this.vy;
  if(this.routeState==='No path'&&shape==='transport'){gx=.35*this.vx;gy=.35*this.vy;}
  const k=Math.max(1,hypot(gx,gy)/.45);
  for(const c of this.cells){
   const dx=c.x-this.x,dy=c.y-this.y,d=dx*dx+dy*dy;
   let desired=.5+.48*Math.tanh((gx*dx+gy*dy)/k)*Math.exp(-d/12);
   if(shape==='wave')desired=.5+.46*Math.cos(hypot(c.x,c.y)*1.7-3*this.time);
   if(shape==='calibration')desired=c.id===Math.floor(this.cells.length/2)?.5+.45*Math.sin(this.time*1.4):.5;
   if(this.mode==='adaptive'&&shape==='transport'){
    // Lower neighbouring functioning pins slightly to soften the gradient of a locked low cell.
    let correction=0;
    for(let oy=-1;oy<=1;oy++)for(let ox=-1;ox<=1;ox++){
     if(!ox&&!oy)continue;let i=c.x+ox+this.r,j=c.y+oy+this.r;
     if(i<0||j<0||i>=this.size||j>=this.size)continue;
     let n=this.cells[j*this.size+i];if(n.bad)correction+=(n.h-.5)*.06;
    }
    desired+=correction;
   }
   if(this.heightCommand && shape==="transport")desired=this.heightCommand[c.id];
   c.flash*=.88;
   if(c.bad)continue;
   let drive=clamp(8*(clamp(desired,0,1)-c.h),-1.8,1.8);
   if(this.mode!=='analog'){
    c.u=c.u*Math.exp(-DT/this.leak)+drive*DT/this.pulseStep;
    if(Math.abs(c.u)<1)continue;
    let sign=Math.sign(c.u);c.u-=sign;drive=sign*this.pulseStep/DT;this.spikes++;c.flash=1;
   }
   let h=clamp(c.h+drive*DT,0,1);this.travel+=Math.abs(h-c.h)*STROKE_MM;c.h=h;
  }
  if(shape==='transport'){
   let {gx,gy}=this.field(this.x,this.y),gain=9.81/(PITCH_MM/1000)*5/7*STROKE_MM/PITCH_MM;
   this.vx+=DT*(-gain*gx-this.drag*this.vx);this.vy+=DT*(-gain*gy-this.drag*this.vy);
   const nx=this.x+DT*this.vx,ny=this.y+DT*this.vy;
   const x=clamp(nx,-this.r,this.r),y=clamp(ny,-this.r,this.r);
   this.distance+=hypot(x-this.x,y-this.y)*PITCH_MM;this.x=x;this.y=y;
   if(x!==nx)this.vx=0;if(y!==ny)this.vy=0;
   if(this.faultDistance(x,y)<1)this.faultExposure+=DT;
   this.hold=this.error<.22&&this.speed<.15?this.hold+DT:0;
   if(this.hold>=.5&&this.arrived===null)this.arrived=this.time;
   if(this.steps%12===0){
    this.trace.push([x,y]);if(this.trace.length>240)this.trace.shift();
    this.samples.push([this.time,this.error*PITCH_MM,this.speed*PITCH_MM,this.spikes,this.travel,this.faultExposure,this.tx,this.ty,this.cells.filter(c=>c.bad).map(c=>c.id).join("|")]);
    if(this.samples.length>7200)this.samples.shift();
   }
  }
 }
}
if(typeof module!=='undefined')module.exports={Twin,linkage,pivot,DT,PITCH_MM,STROKE_MM};
