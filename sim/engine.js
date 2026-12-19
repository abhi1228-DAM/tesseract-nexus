// Units: cell pitches and seconds. One fixed integration step per tick.
const dt=1/120, clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
class Surface {
 constructor(n=13,pulse=true){
  this.n=n; this.r=(n-1)/2; this.pulse=pulse
  this.cells=Array.from({length:n*n},(_,i)=>({x:i%n-this.r,y:Math.floor(i/n)-this.r,h:0,v:0,flash:0,bad:false}))
  this.reset()
 }
 reset(){
  Object.assign(this,{x:-.68*this.r,y:.37*this.r,tx:.65*this.r,ty:-.41*this.r,vx:0,vy:0,time:0,travel:0,events:0,hold:0,arrived:null})
  for(let c of this.cells)Object.assign(c,{v:0,h:0,flash:0})
 }
 get error(){return Math.hypot(this.tx-this.x,this.ty-this.y)}
 height(x,y){
  // Smooth interpolation across the ball's contact patch.
  let z=0,w=0
  for(let c of this.cells){
   let d=(x-c.x)**2+(y-c.y)**2
   if(d>9)continue
   let a=Math.exp(-d/.86)
   z+=a*c.h;w+=a
  }
  return z/w
 }
 tick(wave=false){
  this.time+=dt
  let gx=(this.x-this.tx)*.16+this.vx*.28,gy=(this.y-this.ty)*.16+this.vy*.28
  let k=Math.max(1,Math.hypot(gx,gy)/.47)
  for(let c of this.cells){
   let dx=c.x-this.x,dy=c.y-this.y
   let target=wave? .83+.8*Math.cos(Math.hypot(c.x,c.y)*1.1-this.time*3):
    .87+.85*Math.tanh((gx*dx+gy*dy)/k)*Math.exp(-(dx*dx+dy*dy)/14)
   let drive=clamp((target-c.h)*7,-2.4,2.4)
   c.flash*=.86
   if(c.bad)continue
   // Signed leaky integrate-and-fire encoder. A spike moves the pin one increment.
   if(this.pulse){
    c.v=c.v*Math.exp(-dt/.18)+drive*dt/.024
    if(Math.abs(c.v)<1)continue
    drive=Math.sign(c.v)*.024/dt
    c.v-=Math.sign(c.v); c.flash=1;this.events++
   }
   let h=clamp(c.h+drive*dt,0,1.75)
   this.travel+=Math.abs(h-c.h); c.h=h
  }
  if(wave)return
  // Small-slope rolling sphere approximation, viscous drag and damped edges.
  for(let a of ['x','y']){
   let x=this.x,y=this.y,u=a==='x'?.05:0,v=.05-u
   let slope=(this.height(x+u,y+v)-this.height(x-u,y-v))/.1
   let vel=this['v'+a]+dt*(-26*slope-1.25*this['v'+a])
   let next=this[a]+dt*vel
   if(Math.abs(next)>this.r)vel*=-.22
   this[a]=clamp(next,-this.r,this.r);this['v'+a]=vel
  }
  this.hold=this.error<.25&&Math.hypot(this.vx,this.vy)<.18?this.hold+dt:0
  if(this.hold>=.5&&this.arrived===null)this.arrived=this.time
 }
}
if(typeof module!=='undefined')module.exports=Surface
