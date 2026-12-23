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
 function endpoint(c,target){
  let h=c.h,u=c.u;
  for(let j=0;j<12;j++){
   u=u*Math.exp(-1/19.2)+clip(8*(target-h),-1.8,1.8)/.96;
   if(Math.abs(u)>=1){const sign=Math.sign(u);u-=sign;h=clip(h+.008*sign,0,1);}
  }
  return h;
 }
 function features(t,h){
  const start=slope(t.cells.map(c=>c.h),t.x,t.y);
  const end=slope(h,t.x+.05*t.vx,t.y+.05*t.vy);
  return [[t.vx,start[0],end[0]],[t.vy,start[1],end[1]]];
 }
 function control(t){
  const dx=t.tx-t.x,dy=t.ty-t.y,scale=Math.min(1.65,1.25/Math.max(.001,Math.hypot(dx,dy)));
  const locked=t.cells.find(c=>t.diagnosed.has(c.id));
  const offset=locked?locked.h:.5+(t.steps%240<36?.035:t.steps%240<72?-.035:0);
  let best=Infinity,choice;
  for(const ax of [-.22,-.11,-.05,0,.05,.11,.22])for(const ay of [-.22,-.11,-.05,0,.05,.11,.22]){
   const cmd=t.cells.map(c=>clip(offset-ax*(c.x-(locked?.x??0))-ay*(c.y-(locked?.y??0)),0,1));
   const h=t.cells.map((c,i)=>endpoint(c,cmd[i]));
   const [vx,vy]=features(t,h).map(([v,g,k])=>weights[0]*v+weights[1]*g+weights[2]*k);
   const cost=(vx-scale*dx)**2+(vy-scale*dy)**2+.3*(ax*ax+ay*ay)+.075*cmd.reduce((s,v,i)=>s+(v-t.cells[i].h)**2,0);
   if(cost<best){
    best=cost;choice={cmd,h,x:clip(t.x+.05*(vx+t.vx)),y:clip(t.y+.05*(vy+t.vy))};
   }
  }
  return choice;
 }
 function attach(t){
  const tick=t.tick.bind(t);
  t.diagnosed=new Set();t.strikes=Array(9).fill(0);t.forecast=null;
  t.tick=()=>{
   if(t.steps%12===0){
    t.forecast=control(t);t.heightCommand=t.forecast.cmd;
   }
   tick();
   if(t.steps%12)return;
   t.predictionError=40*Math.hypot(t.x-t.forecast.x,t.y-t.forecast.y);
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
