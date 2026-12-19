'use strict';
const benchmark=/*SUMMARY*/[];
const benchmarkCsv=/*CSV*/"";
const tuning=/*TUNING*/null;
const $=id=>document.getElementById(id);
let twin=new Twin(),shape='transport',view='assembled',playing=true,pickFault=false,renderer;
function status(){
 $('sceneInfo').textContent=twin.size+' × '+twin.size+' / 40 mm pitch';
 $('faultCount').textContent=twin.cells.filter(c=>c.bad).length;
 $('fault').classList.toggle('on',twin.cells[Math.floor(twin.cells.length/2)].bad);
 $('select').classList.toggle('on',pickFault);
 $('hint').textContent=pickFault?'Click a cell to lock or release':'Drag to orbit · Scroll to zoom · Click to target';
 $('status').textContent=playing?'● SIMULATED':'● PAUSED';
 $('run').textContent=playing?'Pause':'Run';
}
function fresh(mode=twin.mode,size=twin.size,keep=true){
 const faults=keep&&size===twin.size?twin.cells.filter(c=>c.bad).map(c=>c.id):[];
 const params=$("profile").value==="tuned"&&tuning?tuning.selected:{};
 twin=new Twin({mode,size,faults,...params});status();
}
try{renderer=new Renderer($('scene'));}catch(e){$('errorText').textContent=e.message;$('err').style.display='block';}
function buttons(id,key,fn){for(const b of $(id).querySelectorAll('button'))b.onclick=()=>{
 for(const n of $(id).querySelectorAll('button'))n.classList.toggle('on',n===b);fn(b.dataset[key]);};}
buttons('modes','shape',s=>{shape=s;fresh();});
buttons('controls','mode',m=>fresh(m));
buttons('views','view',v=>{view=v;});
$('size').onchange=e=>fresh(twin.mode,+e.target.value,false);
$('profile').onchange=()=>fresh();
$('run').onclick=()=>{playing=!playing;status();};
$('reset').onclick=()=>fresh();
$('fault').onclick=()=>{const c=twin.cells[Math.floor(twin.cells.length/2)];twin.toggle(c.id);if(c.bad)c.h=0;twin.plan();status();};
$('release').onclick=()=>{for(const c of twin.cells)c.bad=false;twin.plan();status();};
$('select').onclick=()=>{pickFault=!pickFault;status();};
$('present').onclick=()=>{const on=document.body.classList.toggle('present');$('present').textContent=on?'Exit presentation':'Presentation';};
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&document.body.classList.contains('present'))$('present').click();
 if(e.target.tagName==='SELECT'||e.target.tagName==='BUTTON')return;
 if(e.key===' '){e.preventDefault();$('run').click();}
 if(e.key==='r')$('reset').click();
});
let start,canvas=$('scene');
canvas.onpointerdown=e=>{if(!renderer)return;canvas.setPointerCapture(e.pointerId);start={x:e.clientX,y:e.clientY,yaw:renderer.yaw,pitch:renderer.pitch};};
canvas.onpointermove=e=>{if(start&&renderer){renderer.yaw=start.yaw+(e.clientX-start.x)*.009;renderer.pitch=clamp(start.pitch+(e.clientY-start.y)*.006,.16,1.45);}};
canvas.onpointerup=e=>{
 if(start&&renderer&&hypot(e.clientX-start.x,e.clientY-start.y)<5){
  let id=renderer.pick(e.offsetX,e.offsetY);if(id!==null){let c=twin.cells[id];
   if(pickFault||e.shiftKey){twin.toggle(id);status();}else if(shape==='transport'&&!c.bad){twin.setTarget(c.x,c.y);}}
 }start=null;
};
canvas.onpointercancel=()=>start=null;
canvas.addEventListener('wheel',e=>{if(renderer){e.preventDefault();renderer.zoom=clamp(renderer.zoom*Math.exp(e.deltaY*.001),.42,2.5);}}, {passive:false});
function download(name,csv){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);}
$('export').onclick=()=>download('nexus-virtual-run.csv','size,controller,leak_s,step,time_s,error_mm,ball_speed_mm_s,spikes,pin_travel_mm,near_fault_s,target_x,target_y,locked_ids\n'+twin.samples.map(s=>[twin.size,twin.mode,twin.leak,twin.pulseStep,...s.map(v=>typeof v==='number'?v.toFixed(4):v)].join(',')).join('\n'));
$('results').onclick=()=>download('nexus-benchmarks.csv',benchmarkCsv);
const labels={analog:'Continuous',spike:'LIF pulse',adaptive:'Adaptive LIF + route'};
$('bench').innerHTML=benchmark.map(b=>`<tr><td>${b.scenario}</td><td>${labels[b.mode]}</td><td>${b.success}/${b.n}<span class="bar"><i style="width:${100*b.success/b.n}%"></i></span></td><td>${b.mean_error_mm.toFixed(1)} mm</td><td>${b.mean_settle_s===null?'—':b.mean_settle_s+' s'}</td></tr>`).join('');
if(tuning){let a=tuning.holdout.baseline,b=tuning.holdout.selected;$('tuning').textContent=`Baseline and tuned each completed ${a.success}/${a.n} and ${b.success}/${b.n} trials. Mean simulated pin travel ${a.travel_mm} → ${b.travel_mm} mm; mean final error ${a.error_mm} → ${b.error_mm} mm. Choose Tuned to explore the trade-off.`;}
const ctx=$('plot').getContext('2d');
function metrics(){
 $('simTime').textContent=twin.time.toFixed(2)+' s';
 $('error').textContent=shape==='transport'?(twin.error*40).toFixed(1):'—';
 $('travel').textContent=twin.travel.toFixed(0);$('spikes').textContent=twin.spikes.toLocaleString();
 $('route').textContent=twin.routeState;
 let cell=twin.cells[Math.floor(twin.cells.length/2)];$('cellInfo').textContent='Centre '+(cell.h*8).toFixed(2)+' mm';
 $('state').textContent=shape!=='transport'?'Shape mode':twin.hold>=.5?'Settled':twin.routeState==='No path'?'No path':'Tracking';
 $('state').classList.toggle('fail',twin.routeState==='No path');
 ctx.clearRect(0,0,540,160);ctx.strokeStyle='#2c4555';ctx.lineWidth=2;
 for(let y of [20,65,110,150]){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(540,y);ctx.stroke();}
 const data=twin.samples.slice(-120),max=Math.max(20,...data.map(x=>x[1]));
 ctx.beginPath();data.forEach((p,i)=>ctx.lineTo(i*540/119,150-p[1]/max*130));ctx.strokeStyle='#70e8cc';ctx.lineWidth=3;ctx.stroke();
}
let prev=performance.now(),acc=0,lastRender=-Infinity;
function loop(now){
 acc+=Math.max(0,Math.min(.20,(now-prev)/1000));prev=now;
 while(acc>=DT){acc-=DT;if(playing)twin.tick(shape);}
 if(now-lastRender>=32||lastRender<0){if(renderer)renderer.draw(twin,shape,view);metrics();lastRender=now;}
 requestAnimationFrame(loop);
}
status();metrics();requestAnimationFrame(loop);
