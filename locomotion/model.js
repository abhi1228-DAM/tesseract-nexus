// Quasi-static vertical loading of a level sole. All distances in mm, force in N.
const Sole=(()=>{
 const layout=Array.from({length:9},(_,i)=>({x:(i%3-1)*34,z:(Math.floor(i/3)-1)*52}));
 const profiles={
  Flat:[0,0,0,0,0,0,0,0,0],
  Stone:[0,0,0,0,1,0,0,0,0],
  Ledge:[1,1,1,0,0,0,0,0,0],
  Crossfall:[1,.5,0,1,.5,0,1,.5,0],
  Rubble:[.35,0,.7,.18,1,.27,0,.56,.12]
 };
 function terrain(name,height){return profiles[name].map(x=>x*height)}
 function solve(ground,offset,load,mode){
  // A high but finite contact stiffness regularizes the rigid reference.
  const k=mode==='Rigid'?60:3;
  const h=ground.map((v,i)=>v+(mode==='Adaptive'?offset[i]:0));
  let hi=Math.max(...h),lo=hi-load/k;
  for(let n=0;n<44;n++){
   const q=(lo+hi)/2;
   if(h.reduce((s,v)=>s+k*Math.max(0,v-q),0)>load)lo=q;else hi=q;
  }
  const level=(lo+hi)/2;
  const force=h.map(v=>k*Math.max(0,v-level));
  const moment=axis=>force.reduce((s,f,i)=>s+layout[i][axis]*f,0)/load;
  return {level,force,x:moment('x'),z:moment('z'),peak:Math.max(...force),
   contacts:force.filter(f=>f>.1).length,
   bottom:h.map((v,i)=>Math.max(ground[i],ground[i]+level-v))};
 }
 function step(offset,state,load,lock,dt){
  // Equalize measured normal forces. No terrain height is passed to the controller.
  return offset.map((v,i)=>{
   if(i===lock)return v;
   const speed=Math.max(-9,Math.min(9,(load/9-state.force[i])*1.5));
   return Math.max(-4,Math.min(4,v+dt*speed));
  });
 }
 return {layout,profiles,terrain,solve,step};
})();
if(typeof module!=='undefined')module.exports=Sole;
