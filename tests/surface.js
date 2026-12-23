const assert=require('node:assert/strict'),{SurfaceNetwork}=require('../coordination/engine');
const sim=new SurfaceNetwork({policy:'Recovery',loss:0});
function advance(n){for(let i=0;i<n;i++){sim.tick();assert(sim.cells.every(c=>c.h>=0&&c.h<=8&&c.target>=0&&c.target<=8));}}
advance(90);assert.equal(sim.stats.active,9);assert.equal(sim.stats.alarms,0);
sim.toggle(40);const h=sim.cells[40].h;advance(60);assert.equal(sim.cells[40].h,h);assert(sim.cells[40].alarm);
assert(sim.cells.some(c=>c.offset!==0));assert(sim.cells.filter(c=>c.offset!==0).every(c=>Math.abs(c.x-4)+Math.abs(c.y-4)===1));
sim.isolate(2);advance(25);assert.equal(sim.stats.active,8);assert(sim.cells.filter(c=>c.zone===2).every(c=>c.target===4));
sim.isolate(2);sim.toggle(40);advance(90);assert.equal(sim.stats.active,9);assert.equal(sim.stats.alarms,0);
sim.loss=1;advance(40);assert.equal(sim.stats.active,0);assert.equal(sim.stats.lag,null);
const results=require('../coordination/summary.json');assert.equal(results.length,3);assert(results.every(r=>r.detected===24&&r.recovered===24));assert(results[2].sum<results[1].sum);assert(results[1].rms<results[0].rms);
console.log('Surface tests passed: cell bounds, stall response, adjacent compensation, zone isolation, reconnect, total packet loss and benchmark.');
