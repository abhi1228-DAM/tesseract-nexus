'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {RasterCamera,PoseFilter,detect,calibrate}=require('../vision/camera');
const {VisionTwin}=require('../vision/vision-twin');
const {project,unproject}=new RasterCamera(4).calibration;
for(const p of [[0,0],[-3.2,2.1],[3.5,-3.5]]){const q=unproject(...project(...p));assert(Math.hypot(q[0]-p[0],q[1]-p[1])<1e-9);}
assert.throws(()=>calibrate([{x:0,y:0,u:0,v:0},{x:1,y:1,u:1,v:1},{x:2,y:2,u:2,v:2}]));
const cam=new RasterCamera(21);
let f=cam.capture(1.2,-2.3,0,{clutter:true,dim:true}),d=detect(f);assert(d);let loc=cam.calibration.unproject(d.u,d.v);assert(Math.hypot(loc[0]-1.2,loc[1]+2.3)<.12);
assert.equal(detect(cam.capture(1.2,-2.3,.05,{hidden:true,clutter:true})),null);
f=cam.capture(1.2,-2.3,.1);for(let y=12;y<17;y++)for(let x=12;x<17;x++)f.data.set([240,40,20,255],4*(y*f.width+x));assert.equal(detect(f),null);
const pf=new PoseFilter();assert.equal(pf.at(0),null);assert(pf.observe(0,0,0));assert(pf.observe(.1,0,.1));assert(pf.at(.2).x>pf.last.x);assert(!pf.observe(4,4,.2));assert.equal(pf.at(.6),null);assert(pf.observe(2,2,.9));assert.equal(pf.at(.9).x,2);
const t=new VisionTwin({vision:'filtered',condition:'clear',mode:'event'});
assert.equal(t.pose(),null);for(let i=0;i<360;i++)t.tick();assert(t.pose());assert(t.validFrames>30);
// No ground-truth position in route/gradient computation for visual mode.
const before=t.pose(),cmd=t.transportCommand();t.x+=.6;t.y-=.4;t.vx+=.25;assert.deepEqual(t.pose(),before);assert.deepEqual(t.transportCommand(),cmd);
t.x-=.6;t.y+=.4;t.vx-=.25;
t.manualOcclusion=true;for(let i=0;i<120;i++)t.tick();assert.equal(t.pose(),null);assert(t.command.every(x=>x===.5));assert(t.guardTime>.4);
t.manualOcclusion=false;for(let i=0;i<120;i++)t.tick();assert(t.pose());assert(t.replans>=2);assert(t.history.some(r=>r[8]===1));
const summary=require('../vision/summary.json');assert.equal(summary.length,9);assert.equal(summary.reduce((s,r)=>s+r.n,0),144);
const csv=fs.readFileSync(path.join(__dirname,'../vision/trials.csv'),'utf8').trim().split('\n');assert.equal(csv.length,145);
assert.equal(summary.filter(r=>r.vision==='filtered').reduce((s,r)=>s+r.success,0),44);
assert.equal(summary.filter(r=>r.vision==='raw').reduce((s,r)=>s+r.success,0),3);
const html=fs.readFileSync(path.join(__dirname,'../Nexus-Vision.html'),'utf8');assert(!html.includes('<script src='));assert(html.includes('class VisionTwin'));assert(html.includes('class RasterCamera'));
console.log('VISION: calibration, RGB segmentation, ambiguity rejection, timestamp gate, pose isolation, neutral guard, recovery, 144-trial report and standalone bundle passed.');
