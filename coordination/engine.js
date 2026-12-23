'use strict';
const bound=x=>Math.max(0,Math.min(8,x));
class SurfaceNetwork{
 constructor({seed=11,pattern='Ripple',policy='Scheduled',loss=.06}={}){
  this.seed=seed;this.pattern=pattern;this.policy=policy;this.loss=loss;this.frame=0;
  this.cells=Array.from({length:81},(_,i)=>({id:i,x:i%9,y:Math.floor(i/9),zone:Math.floor(i/27)*3+Math.floor(i%9/3),h:4,target:4,jam:false,alarm:false,miss:0,ok:0,offset:0}));
  this.zones=Array.from({length:9},()=>({queue:[],last:-1,clock:0,rate:0,offline:false}));
  this.sent=0;this.lost=0;this.events=[];this.rows=[];this.travel=0;
  for(const z of this.zones){z.clock=this.rand()*.3-.15;z.rate=(this.rand()-.5)*.012;}
  this.log('Nine zones online');
 }
 rand(){this.seed=(1664525*this.seed+1013904223)>>>0;return this.seed/4294967296;}
 get time(){return this.frame/30;}
 log(text){this.events.unshift({time:this.time,text});this.events.length=Math.min(40,this.events.length);}
 toggle(i){const c=this.cells[i];c.jam=!c.jam;this.log('Cell '+(i+1)+(c.jam?' jam injected':' jam released'));}
 isolate(i){const z=this.zones[i];z.offline=!z.offline;z.queue=[];this.log('Zone '+(i+1)+(z.offline?' link down':' link restored'));}
 wave(c,t){
  const x=c.x-4,y=c.y-4;
  const phase=this.pattern==='Sweep'?x*.8+y*.32:this.pattern==='Spiral'?Math.atan2(y,x)+Math.hypot(x,y)*.8:Math.hypot(x,y)*1.12;
  return 4+3.3*Math.cos(phase-t*2.2);
 }
 tick(){
  this.frame++;const now=this.time;
  for(const z of this.zones){
   z.clock+=(1+z.rate)/30;
   if(this.frame%3===1){
    this.sent++;const drop=this.rand()<this.loss,delay=1+Math.floor(this.rand()*6);
    if(z.offline||drop)this.lost++;else z.queue.push({seq:this.frame,due:this.frame+delay});
   }
   for(const msg of z.queue)if(msg.due===this.frame&&msg.seq>z.last){
    z.last=msg.seq;
    // A shared simulation timebase supplies measured transit time for scheduled playback.
    z.clock=(this.policy==='Immediate'?msg.seq:this.frame)/30;
   }
   z.queue=z.queue.filter(m=>m.due>this.frame);
   const holding=z.last<0||this.frame-z.last>15;
   if(z.hold!==undefined&&holding!==z.hold)this.log('Zone '+(this.zones.indexOf(z)+1)+(holding?' timed out':' synchronized'));
   z.hold=holding;
  }
  // Only locally observed residuals from adjacent cells are exchanged.
  const offsets=new Float64Array(81);
  if(this.policy==='Recovery')for(const c of this.cells)if(c.alarm&&!this.zones[c.zone].hold){
   const peers=this.cells.filter(p=>Math.abs(p.x-c.x)+Math.abs(p.y-c.y)===1&&!p.alarm&&!this.zones[p.zone].hold);
   for(const p of peers)offsets[p.id]+=(this.wave(c,this.zones[c.zone].clock)-c.h)/peers.length;
  }
  let error=0,net=0,alarms=0,active=0,phase=0;
  for(const c of this.cells){
   const z=this.zones[c.zone],ideal=this.wave(c,now);
   c.offset=offsets[c.id];c.target=z.hold?4:bound(this.wave(c,z.clock)+c.offset);
   const prev=c.h,step=Math.max(-.42,Math.min(.42,c.target-c.h));
   if(!c.jam)c.h+=step;
   this.travel+=Math.abs(c.h-prev);
   if(!z.hold){
    const stuck=Math.abs(c.target-c.h)>.25&&Math.abs(c.h-prev)<.001;
    c.miss=stuck?c.miss+1:0;c.ok=!stuck&&Math.abs(c.target-c.h)<.1?c.ok+1:0;
    if(!c.alarm&&c.miss>=5){c.alarm=true;this.log('Cell '+(c.id+1)+' stalled');}
    if(c.alarm&&c.ok>=6){c.alarm=false;this.log('Cell '+(c.id+1)+' tracking restored');}
   }else c.ok=c.miss=0;
   error+=(ideal-c.h)**2;net+=ideal-c.h;alarms+=Number(c.alarm);
  }
  for(const z of this.zones)if(!z.hold){active++;phase+=Math.abs(z.clock-now);}
  this.stats={rms:Math.sqrt(error/81),volume:Math.abs(net),lag:active?1000*phase/active:null,active,alarms};
  if(this.frame%3===0){this.rows.push([now,this.stats.rms,this.stats.volume,this.stats.lag,active,alarms,this.travel,this.sent,this.lost]);if(this.rows.length>6000)this.rows.shift();}
 }
}
if(typeof module!=='undefined')module.exports={SurfaceNetwork};
