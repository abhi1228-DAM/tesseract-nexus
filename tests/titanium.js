const assert=require('node:assert/strict');
const {Twin}=require('../twin/model'),{attach}=require('../unified/predict');
for(let jam=-1;jam<9;jam++){
 const t=attach(new Twin({size:3,start:[-1,0],target:[1,0]}));
 let frozen;
 for(let step=0;step<1200;step++){
  if(step===64&&jam>=0){frozen=t.cells[jam].h;t.cells[jam].bad=true;}
  t.tick();
  if(frozen!==undefined)assert.equal(t.cells[jam].h,frozen);
  assert(t.heightCommand.every(h=>h>=0&&h<=1));
  assert(Number.isFinite(t.forecast.x+t.forecast.y));
  if(step<64)assert.equal(t.diagnosed.size,0);
 }
 assert.deepEqual([...t.diagnosed],jam<0?[]:[jam]);
 assert(t.error*40<=5&&t.speed*40<5,'Must settle');
}
const report=require('../unified/control.json');
assert.equal(report.all.n,1000);
assert(report.all.new.forecastMM<report.all.new.inertiaMM);
assert(report.jam.new.success>report.jam.base.success);
console.log('Titanium passed: all nine jam positions, healthy control, forecasts, command limits and benchmark checks.');
// Reproduce the original two failures, including the full final half-second.
for(const [id,start,at,drag] of [[537,[-1,0],72,1.2247539151459932],[663,[0,-1],67,1.593233060464263]]){
 const t=attach(new Twin({size:3,start,target:[0,0],drag}));
 for(let i=0;i<1200;i++){
  if(i===at)t.cells[8].bad=true;
  t.tick();
  if(i>=1140)assert(t.error*40<=5&&t.speed*40<5,'Hold failed in '+id);
 }
 assert(t.diagnosed.has(8)&&t.travel<10,'Recovery or travel regression in '+id);
 for(let i=0;i<5;i++)t.tick();
 t.cells[8].bad=false;t.resetObserver();t.setTarget(1,1);
 for(let i=0;i<1200;i++)t.tick();
 assert(t.diagnosed.size===0&&t.error*40<=5,'Release failed in '+id);
}
for(const {all} of [report,require('../unified/control-holdout.json')]){
 assert.equal(all.new.success,1000);
 assert.equal(all.new.detected,750);
 assert.equal(all.new.falseAlarms,0);
 assert(all.new.travelMM<all.base.travelMM);
}
console.log('Hold regressions, release, travel and second seed passed.');
