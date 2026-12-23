const Wave=require('../unified/field'),assert=require('node:assert/strict');
for(const mode of ['Impulse','Interference','Vortex','Ripple']){
 const w=new Wave();w.mode=mode;w.cells[9].bad=true;w.pulse(40);
 for(let i=0;i<4320;i++){
  w.tick();assert(w.cells.every(c=>c.h>=0&&c.h<=1&&Number.isFinite(c.v)));
  if(i===30)assert(Math.abs(w.cells[41].h-.5)>.001);
 }
 assert.equal(w.cells[9].h,.5);
 if(mode==='Impulse')assert(w.cells.every(c=>Math.abs(c.h-.5)<1e-6));
}
console.log('PASS four wave modes, bounded heights, decay, locked cell');
