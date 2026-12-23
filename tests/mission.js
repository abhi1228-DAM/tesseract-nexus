'use strict';
const assert=require('node:assert/strict'),{Mission}=require('../unified/engine');
const t=new Mission(),seen=new Set();
for(let i=0;i<4320;i++){
 t.tick();
 if(t.steps%4===0){
  seen.add(t.stage);assert(t.cells.every(c=>c.h>=0&&c.h<=1));
  if(t.online<9||!t.pose())assert(t.command.every(v=>v===.5));
 }
 if(i===400)assert(t.actual.has(40)&&!t.diagnosed.has(40));
 if(i===800)assert(!t.pose());
 if(i===1500)assert(t.zones[2].held&&t.diagnosed.has(40));
 if(i===2700)assert(!t.actual.has(40)&&!t.diagnosed.has(40));
}
assert.equal(seen.size,4);assert(t.filter.updates>0&&t.probeCount>=3&&t.online===9&&t.dropped>0);
const n=new Mission({scripted:false,loss:1});
for(let i=0;i<360;i++)n.tick();
assert.equal(n.online,0);assert.equal(n.probeCount,0);assert(n.command.every(x=>x===.5));
n.loss=0;for(let i=0;i<360;i++)n.tick();
assert.equal(n.online,9);assert(n.probeCount>0);
const pose=n.pose(),cmd=n.transportCommand();n.x+=.5;n.vy+=.3;
assert.deepEqual(n.pose(),pose);assert.deepEqual(n.transportCommand(),cmd);
const s=require('../unified/summary.json');assert.equal(s.length,6);assert(s.slice(1).every(x=>x.resumed===12&&x.vision===12&&x.link===12));
assert(s[5].settled>s[4].settled);
console.log('Mission passed: timing, neutral hold, learned diagnosis, camera loss, link recovery, total packet loss, truth isolation and results.');
