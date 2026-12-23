'use strict';
// Independent, identical 2x2 position/velocity covariance blocks for x and y.
// Units: cell pitches, seconds. All updates use observation timestamps only.
class AdaptiveKalman{
 constructor({adaptive=true,q=1.5,r=.0025,maxAge=.45,maxRadius=.45}={}){
  this.adaptive=adaptive;this.q=q;this.r=r;this.initialR=r;this.maxAge=maxAge;this.maxRadius=maxRadius;this.last=null;this.rejected=0;this.accepted=0;this.nis=null;this.updates=0;
 }
 predict(t){
  if(!this.last||t<this.last.t)return null;
  const dt=t-this.last.t,{x,y,vx,vy,a,b,c}=this.last,q=this.q;
  return {x:x+vx*dt,y:y+vy*dt,vx,vy,a:a+2*dt*b+dt*dt*c+q*dt**3/3,b:b+dt*c+q*dt**2/2,c:c+q*dt,t};
 }
 observe(x,y,t){
  if(![x,y,t].every(Number.isFinite))return false;
  if(this.last&&t<=this.last.t)return false;
  if(!this.last||t-this.last.t>.65){
   this.last={x,y,vx:0,vy:0,a:this.r,b:0,c:.5,t};this.accepted++;this.nis=null;return true;
  }
  const p=this.predict(t),dx=x-p.x,dy=y-p.y,s=p.a+this.r;
  this.nis=(dx*dx+dy*dy)/s;
  // 99.9% chi-square gate, plus absolute innovation bound to prevent large jumps.
  if(this.nis>13.82||Math.hypot(dx,dy)>.9){this.rejected++;return false;}
  const kp=p.a/s,kv=p.b/s;
  // Joseph form, numerically stable for positive R.
  const a=(1-kp)**2*p.a+kp*kp*this.r;
  const b=(1-kp)*(p.b-kv*p.a)+kp*kv*this.r;
  const c=p.c-2*kv*p.b+kv*kv*(p.a+this.r);
  this.last={x:p.x+kp*dx,y:p.y+kp*dy,vx:p.vx+kv*dx,vy:p.vy+kv*dy,a,b,c,t};
  if(this.adaptive){
   // Innovation covariance matching. Bound the update and smooth to avoid
   // interpreting a single noisy innovation as a permanent camera change.
   const sample=Math.max(.0004,Math.min(.045,(dx*dx+dy*dy)/2-p.a));
   this.r=.96*this.r+.04*sample;this.updates++;
  }
  this.accepted++;return true;
 }
 estimate(t){
  const p=this.predict(t);if(!p)return null;
  return {...p,age:t-this.last.t,radius:Math.sqrt(5.991*Math.max(0,p.a))};
 }
 at(t){
  const p=this.estimate(t);
  if(!p||p.age>this.maxAge||p.radius>this.maxRadius)return null;
  return {...p,x:Math.max(-4,Math.min(4,p.x)),y:Math.max(-4,Math.min(4,p.y))};
 }
}
if(typeof module!=='undefined')module.exports={AdaptiveKalman};
