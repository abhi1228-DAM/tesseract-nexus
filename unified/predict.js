// Titanium: learned 100 ms forward dynamics, evaluated at 10 Hz.
// The controller sees encoder heights, pulse accumulators and ball state only.
const TitaniumControl=(()=>{
 const clip=(x,a=-1,b=1)=>Math.min(b,Math.max(a,x));
 const weights=/*FIT*/[0.8266922633,-1.5792354151,-1.855614285];
 function slope(h,x,y){
  let w=0,z=0,a=0,b=0,c=0,d=0;
  for(let i=0;i<9;i++){
   const dx=i%3-1-x,dy=Math.floor(i/3)-1-y,q=Math.exp(-(dx*dx+dy*dy)/.85);
   w+=q;z+=q*h[i];a+=q*dx;b+=q*dy;c+=q*dx*h[i];d+=q*dy*h[i];
  }
  return [(c-a*z/w)*2/(.85*w),(d-b*z/w)*2/(.85*w)];
 }
 // Nominal pulse drive, including the same rate limit and quantization as Twin.
 function endpoint(c,target,state){
  let h=c.h,u=c.u;
  for(let j=0;j<12;j++){
   u=u*Math.exp(-1/19.2)+clip(8*(target-h),-1.8,1.8)/.96;
   if(Math.abs(u)>=1){const sign=Math.sign(u);u-=sign;h=clip(h+.008*sign,0,1);}
  }
  if(state)state.u=u;
  return h;
 }
 function features(t,h){
  const start=slope(t.cells.map(c=>c.h),t.x,t.y);
  const end=slope(h,t.x+.05*t.vx,t.y+.05*t.vy);
  return [[t.vx,start[0],end[0]],[t.vy,start[1],end[1]]];
 }
 function control(t){
  const dx=t.tx-t.x,dy=t.ty-t.y;
  const locked=t.cells.find(c=>t.diagnosed.has(c.id));
  // Toggle a small common height bias to exercise otherwise stationary pins.
  const offset=locked?locked.h:.5+(Math.floor(t.steps/300)%2?.008:-.008);
  const speed=Math.hypot(t.vx,t.vy),distance=Math.hypot(dx,dy);
  // Brake to a flat plane near the goal instead of reversing tilt each sample.
  t.coast=distance<.025&&speed<.044 || t.coast&&distance<.045&&speed<.07;
  const gain=Math.min(1.25,.72/Math.max(.001,distance));
  const ax=gain*dx,ay=gain*dy;
  const tiltX=.054*ax-.065*t.vx,tiltY=.054*ay-.065*t.vy;
  let best=Infinity,choice;
  for(const factor of t.coast?[0]:[0,.45,.8,1,1.4,2]){
   const cmd=t.cells.map(c=>clip(offset-factor*(tiltX*(c.x-(locked?.x??0))+tiltY*(c.y-(locked?.y??0))),0,1));
   // Confirm an unexpected missed pulse by requesting a distinct displacement.
   for(const c of t.cells)if(t.strikes[c.id]===1)cmd[c.id]=c.h+(c.h>.5?-.028:.028);
   const h=t.cells.map((c,i)=>endpoint(c,cmd[i]));
   const [vx,vy]=features(t,h).map(([v,g,k])=>weights[0]*v+weights[1]*g+weights[2]*k);
   const travel=h.reduce((s,v,i)=>s+Math.abs(v-t.cells[i].h),0);
   const cost=(vx-(.75*t.vx+.25*ax))**2+(vy-(.75*t.vy+.25*ay))**2+.009*travel;
   if(cost<best){
    best=cost;choice={cmd,h,x:clip(t.x+.05*(vx+t.vx)),y:clip(t.y+.05*(vy+t.vy))};
   }
  }
  return choice;
 }
 function attach(t){
  const tick=t.tick.bind(t);
  // Propagate nominal pulse state even if the physical encoder stops moving.
  const drive=t.cells.map(c=>({h:c.h,u:c.u}));
  t.diagnosed=new Set();t.strikes=Array(9).fill(0);t.forecast=null;
  t.resetObserver=()=>{
   t.strikes.fill(0);t.diagnosed.clear();t.detectedAt=null;
   t.cells.forEach((c,i)=>{drive[i].u=c.u;});
   // Rejoin at the next complete control interval after a manual release.
   t.skipResidual=t.steps%12!==0;
  };
  t.tick=()=>{
   if(t.steps%12===0){
    t.forecast=control(t);t.heightCommand=t.forecast.cmd;
    t.cells.forEach((c,i)=>{
     drive[i].h=c.h;
     t.forecast.h[i]=endpoint(drive[i],t.heightCommand[i],drive[i]);
    });
   }
   tick();
   if(t.steps%12)return;
   t.predictionError=40*Math.hypot(t.x-t.forecast.x,t.y-t.forecast.y);
   if(t.skipResidual){t.skipResidual=false;return;}
   for(const c of t.cells){
    const i=c.id;
    if(t.diagnosed.has(i))continue;
    t.strikes[i]=Math.abs(c.h-t.forecast.h[i])>.004?t.strikes[i]+1:0;
    if(t.strikes[i]>=2){t.diagnosed.add(i);t.detectedAt=t.time;}
   }
  };
  return t;
 }
 return {attach,features,endpoint,weights};
})();
if(typeof module!=='undefined')module.exports=TitaniumControl;
