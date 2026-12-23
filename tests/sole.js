'use strict';
const assert=require('node:assert/strict'),{solve,step,terrain,profiles}=require('../locomotion/model');
const near=(x,y)=>assert(Math.abs(x-y)<1e-7,x+' vs '+y);
const zero=Array(9).fill(0);
let count=0;
for(const name in profiles)for(const height of [0,3,6,8,12])for(const load of [18,45,90])for(let lock=-1;lock<9;lock++){
 const ground=terrain(name,height);let trim=zero;
 function check(s){
  near(s.force.reduce((a,b)=>a+b),load);
  assert(Math.abs(s.x)<=34.0001&&Math.abs(s.z)<=52.0001);
  s.force.forEach((f,i)=>{
   assert(f>=0&&s.bottom[i]>=ground[i]);
   if(f>0)near(s.bottom[i],ground[i]);
  });
  if(name==='Flat'||!height){near(s.peak,load/9);near(s.x,0);near(s.z,0)}
 }
 for(const mode of ['Rigid','Passive'])check(solve(ground,trim,load,mode));
 for(let n=0;n<240;n++){
  const state=solve(ground,trim,load,'Adaptive');
  check(state);
  const next=step(trim,state,load,lock,1/60);
  next.forEach((x,i)=>assert(Math.abs(x)<=4&&Math.abs(x-trim[i])<=.150001));
  if(lock>=0)near(next[lock],trim[lock]);
  trim=next;
 }
 count++;
}
for(const lock of [-1,4]){
 let trim=zero;
 const ground=terrain('Stone',6);
 for(let n=0;n<300;n++)trim=step(trim,solve(ground,trim,45,'Adaptive'),45,lock,1/60);
 const s=solve(ground,trim,45,'Adaptive');
 console.log('6 mm stone, 45 N, lock',lock,'peak N',s.peak,'contacts',s.contacts);
 if(lock===4)near(s.peak,31/3);else {assert(s.peak<5.5);assert.equal(s.contacts,9);}
}
console.log(count,'load, terrain and lock combinations passed');
