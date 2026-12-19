'use strict';
const summary=/*SUMMARY*/[];
const benchmarkCsv=/*CSV*/"";
const $=id=>document.getElementById(id);
const specs={healthy:[],centre:[{id:40,position:.08}],mixed:[{id:30,position:.15},{id:41,gain:.10,position:.7}]};
let twin,renderer,playing=true,view='assembled',selected=40,autoFault=false,shape='transport';
const labels={blind:'No diagnosis',residual:'Residual threshold',excursion:'Travel threshold',learned:'Periodic LIF',event:'Event-triggered LIF',oracle:'Known faults'};
function fresh(){
 twin=new ResearchTwin({mode:$('policy').value||'event',faults:specs[$('scenario').value]??specs.mixed,seed:7007});
 autoFault=$('scenario').value==='mixed';selected=40;metrics();
}
try{renderer=new Renderer($('scene'));}catch(e){$('errorText').textContent=e.message;$('err').style.display='block';}
$('health').innerHTML=Array.from({length:81},(_,i)=>`<button data-id="${i}" title="Inspect cell ${i}" aria-label="Inspect cell ${i}">${i}</button>`).join('');
const buttons=[...$('health').querySelectorAll('button')];
for(const btn of buttons)btn.onclick=()=>{selected=+btn.dataset.id;metrics();};
for(const btn of $('views').querySelectorAll('button'))btn.onclick=()=>{view=btn.dataset.view;for(const b of $('views').querySelectorAll('button'))b.classList.toggle('on',b===btn);};
$('scenario').onchange=$('policy').onchange=$('reset').onclick=fresh;
$('scan').onclick=()=>{if(twin.phase!=='Scan')twin.beginScan();metrics();};
$('inject').onclick=()=>{twin.toggle(selected);metrics();};
$('run').onclick=()=>{playing=!playing;metrics();};
$('present').onclick=()=>{const on=document.body.classList.toggle('present');$('present').textContent=on?'Exit presentation':'Presentation';};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('present'))$('present').click();});
let down,canvas=$('scene');
canvas.onpointerdown=e=>{if(!renderer)return;canvas.setPointerCapture(e.pointerId);down={x:e.clientX,y:e.clientY,yaw:renderer.yaw,pitch:renderer.pitch};};
canvas.onpointermove=e=>{if(down&&renderer){renderer.yaw=down.yaw+(e.clientX-down.x)*.009;renderer.pitch=clamp(down.pitch+(e.clientY-down.y)*.006,.16,1.45);}};
canvas.onpointerup=e=>{if(down&&renderer&&Math.hypot(e.clientX-down.x,e.clientY-down.y)<5){let id=renderer.pick(e.offsetX,e.offsetY);if(id!==null){selected=id;if(!twin.diagnosed.has(id))twin.setTarget(twin.cells[id].x,twin.cells[id].y);metrics();}}down=null;};
canvas.onpointercancel=()=>down=null;
canvas.addEventListener('wheel',e=>{if(renderer){e.preventDefault();renderer.zoom=clamp(renderer.zoom*Math.exp(e.deltaY*.001),.42,2.5);}},{passive:false});
function download(name,csv){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);}
$('export').onclick=()=>download('nexus-v03-run.csv','time_s,error_mm,ball_speed_mm_s,diagnostic_spikes,pin_travel_mm,near_fault_s,target_x,target_y,diagnosed_ids\n'+twin.samples.map(s=>s.join(',')).join('\n'));
$('audit').onclick=()=>download('nexus-v03-diagnosis.csv','time_s,reason,injected_ids,diagnosed_ids,cell,score\n'+twin.diagnoses.flatMap(d=>d.scores.map((p,i)=>[d.time,d.reason,d.actual.join('|'),d.predicted.join('|'),i,p].join(','))).join('\n'));
$('results').onclick=()=>download('nexus-v03-benchmarks.csv',benchmarkCsv);
$('classifier').innerHTML=Object.entries(MODEL.metrics).map(([name,m])=>`<div class="metric"><label>${name==='lif'?'LIF readout':name==='excursion'?'Travel threshold':'Residual threshold'}</label><b>${(m.accuracy*100).toFixed(1)}%</b><small>TP ${m.tp} · FP ${m.fp} · FN ${m.fn} · TN ${m.tn}</small></div>`).join('');
$('training').textContent=`Learned readout: ${MODEL.weights.length} weights · ${MODEL.train.n} training and ${MODEL.validation.n} validation sequences · training loss ${MODEL.history[0].loss.toFixed(3)} → ${MODEL.history.at(-1).loss.toFixed(3)}. The simple travel threshold is slightly more accurate on this synthetic held-out set.`;
$('bench').innerHTML=summary.map(b=>`<tr><td>${b.scenario}</td><td>${labels[b.mode]}</td><td>${b.success}/${b.n}<span class="bar"><i style="width:${100*b.success/b.n}%"></i></span></td><td>${b.mean_error_mm.toFixed(2)} mm</td><td>${b.mean_travel_mm.toFixed(1)} mm</td><td>${['blind','oracle'].includes(b.mode)?'—':b.detected+'/'+b.injected}</td><td>${b.max_detect_delay_s===null?'—':b.max_detect_delay_s.toFixed(1)+' s'}</td></tr>`).join('');
const ctx=$('plot').getContext('2d');
function metrics(){
 $('status').textContent=playing?'● SIMULATED':'● PAUSED';$('run').textContent=playing?'Pause':'Run';
 $('state').textContent=twin.phase==='Scan'?'Probing '+twin.scanIndex+'/48':twin.hold>=.5?'Settled':twin.routeState==='No path'?'No path':'Transport';
 $('progress').style.width=(twin.phase==='Scan'?100*twin.scanIndex/48:100)+'%';
 $('error').textContent=(twin.error*40).toFixed(1);$('travel').textContent=twin.travel.toFixed(0);
 $('counts').textContent=twin.diagnosed.size+' / '+twin.actual.size;$('spikes').textContent=twin.spikes.toLocaleString();
 $('scans').textContent=twin.probeCount+' scans';$('route').textContent=twin.routeState;$('simTime').textContent=twin.time.toFixed(2)+' s';
 $('scan').disabled=twin.phase==='Scan'||['blind','oracle'].includes(twin.policy);
 $('selectedId').textContent='Cell '+selected;
 let c=twin.cells[selected],latest=twin.diagnoses.at(-1);
 $('detail').textContent='Command '+(twin.command[selected]*8).toFixed(2)+' mm · sensed '+(twin.observed[selected]*8).toFixed(2)+' mm · actual '+(c.h*8).toFixed(2)+' mm'+(latest?' · LIF '+(latest.scores[selected]*100).toFixed(0)+'%':'');
 for(const btn of buttons){let id=+btn.dataset.id;btn.classList.toggle('actual',twin.actual.has(id));btn.classList.toggle('detected',twin.diagnosed.has(id));btn.classList.toggle('selected',id===selected);}
 $('timeline').textContent=twin.diagnoses.length?twin.diagnoses.slice(-5).reverse().map(d=>d.time.toFixed(1)+'s · '+d.reason+' · map ['+d.predicted.join(', ')+'] / truth ['+d.actual.join(', ')+']').join('\n'):'No completed probe';
 ctx.clearRect(0,0,540,160);ctx.strokeStyle='#2c4555';ctx.lineWidth=2;
 for(let y of [20,65,110,150]){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(540,y);ctx.stroke();}
 const data=twin.samples.slice(-120),max=Math.max(20,...data.map(x=>x[1]));
 ctx.beginPath();data.forEach((p,i)=>ctx.lineTo(i*540/119,150-p[1]/max*130));ctx.strokeStyle='#70e8cc';ctx.lineWidth=3;ctx.stroke();
}
fresh();
let prev=performance.now(),acc=0,lastRender=-Infinity;
function loop(now){
 acc+=Math.max(0,Math.min(.20,(now-prev)/1000));prev=now;
 while(acc>=DT){acc-=DT;if(playing){if(autoFault&&twin.time>=8){twin.inject(49,0);autoFault=false;}twin.tick();}}
 if(now-lastRender>=32||lastRender<0){if(renderer)renderer.draw(twin,shape,view);metrics();lastRender=now;}
 requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
