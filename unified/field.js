// A separate damped spring lattice for the interactive mode. No device output.
class WaveField {
 constructor(){
  this.size=9;this.cells=Array.from({length:81},(_,id)=>({id,x:id%9-4,y:Math.floor(id/9)-4,h:.5,v:0,bad:false}));
  this.acc=new Float64Array(81);this.time=0;this.mode='Ripple';this.strength=.85;
 }
 pulse(id){
  const o=this.cells[id];if(!o)return;
  for(const c of this.cells)if(!c.bad)c.v+=this.strength*6*Math.exp(-((c.x-o.x)**2+(c.y-o.y)**2)/1.4);
 }
 tick(){
  this.time+=1/120;
  for(const c of this.cells){
   const {id,x,y,h,v}=c,r=Math.hypot(x,y),t=this.time;
   let lap=0;
   for(const j of [x>-4?id-1:-1,x<4?id+1:-1,y>-4?id-9:-1,y<4?id+9:-1])if(j>=0)lap+=this.cells[j].h-h;
   let drive=0;
   if(this.mode==='Ripple')drive=48*Math.cos(1.24*r-4*t);
   if(this.mode==='Vortex')drive=45*Math.sin(2*Math.atan2(y,x)+.72*r-3*t)*Math.min(1,r);
   if(this.mode==='Interference')drive=24*(Math.cos(1.3*Math.hypot(x+3,y)-4*t)+Math.cos(1.3*Math.hypot(x-3,y)-4.5*t));
   this.acc[id]=52*lap-38*(h-.5)-4.4*v+this.strength*drive;
  }
  for(const c of this.cells){
   if(c.bad){c.v=0;continue;}
   c.v+=this.acc[c.id]/120;c.h+=c.v/120;
   if(c.h<0||c.h>1){c.h=Math.min(1,Math.max(0,c.h));c.v=0;}
  }
 }
}
if(typeof module!=='undefined')module.exports=WaveField;
