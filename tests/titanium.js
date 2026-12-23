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
