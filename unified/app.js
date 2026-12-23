'use strict';
const vSummary=/*SUMMARY*/[],vCsv=/*CSV*/"";
const $=id=>document.getElementById(id),vLabels={filtered:'V0.4 α–β',fixed:'Fixed Kalman',adaptive:'Adaptive Kalman'};
let twin,renderer,playing=true,view='assembled',lastSeq=-1,playback=1,inspectedCell=40;
const pixel=$('camera').getContext('2d'),plot=$('plot').getContext('2d');
const zoneButtons=Array.from({length:9},(_,i)=>{
 const b=document.createElement('button');$('links').append(b);
 b.onclick=()=>{twin.link(i,!twin.zones[i].down);metrics();};return b;
});
const healthCells=Array.from({length:81},(_,i)=>{const e=document.createElement('span');e.textContent=i+1;e.tabIndex=0;e.setAttribute('role','button');e.onclick=()=>{inspectedCell=i;metrics();};e.onkeydown=event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();e.click();}};$('healthGrid').append(e);return e;});
for(const b of document.querySelectorAll('[data-tab]'))b.onclick=()=>{for(const q of document.querySelectorAll('[data-tab]'))q.setAttribute('aria-pressed',String(q===b));for(const e of document.querySelectorAll('[data-pane]'))e.hidden=e.dataset.pane!==b.dataset.tab;};
$('telemetryMount').append($('telemetryStats'));$('telemetrySource').remove();
function setHomeView(){if(renderer){renderer.yaw=.65;renderer.pitch=.76;renderer.zoom=.80;}}
$('speed-select').onchange=()=>{playback=Number($('speed-select').value);};
$('homeView').onclick=setHomeView;
$('present').onclick=()=>{const on=document.body.classList.toggle('present');$('present').textContent=on?'Exit presentation':'Present';};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('present'))$('present').click();});
function fresh(){
 const profile=$('scenario').value;
 twin=new Mission({scripted:profile!=='Reference',stress:profile.startsWith('Noisy')?'variable':'clear',damping:!profile.endsWith('baseline')});
 $('brief').textContent=twin.scripted?'3 s · jam cell 41 / 6–7.5 s · camera covered / 12–14 s · zone 3 offline / 16 s · jam released. Manual changes can affect the run.':'No scheduled faults. Select a cell on the surface to change destination.';
 lastSeq=-1;pixel.clearRect(0,0,80,80);metrics();
}
try{renderer=new Renderer($('scene'),'workstation');setHomeView();}catch(e){$('errorText').textContent=e.message;$('err').style.display='block';}
$('scenario').onchange=$('reset').onclick=fresh;
$('run').onclick=()=>{playing=!playing;metrics();};
$('cover').onclick=()=>{twin.manualOcclusion=!twin.manualOcclusion;metrics();};
$('jam').onclick=()=>{twin.toggle(40);metrics();};
for(const b of $('views').querySelectorAll('button'))b.onclick=()=>{view=b.dataset.view;for(const q of $('views').querySelectorAll('button'))q.classList.toggle('on',q===b);};
let down,canvas=$('scene');
canvas.onpointerdown=e=>{if(!renderer)return;canvas.setPointerCapture(e.pointerId);down={x:e.clientX,y:e.clientY,yaw:renderer.yaw,pitch:renderer.pitch};};
canvas.onpointermove=e=>{if(down&&renderer){if(activeField&&Math.hypot(e.clientX-down.x,e.clientY-down.y)>4)orbitMode(false);renderer.yaw=down.yaw+(e.clientX-down.x)*.009;renderer.pitch=clamp(down.pitch+(e.clientY-down.y)*.006,.16,1.45);}};
canvas.onpointerup=e=>{if(down&&renderer&&Math.hypot(e.clientX-down.x,e.clientY-down.y)<5){const id=renderer.pick(e.offsetX,e.offsetY);if(activeField&&id!==null){selected=id;wave.pulse(id);}else if(id!==null)twin.setTarget(twin.cells[id].x,twin.cells[id].y);}down=null;};
canvas.onpointercancel=()=>down=null;
canvas.addEventListener('wheel',e=>{if(renderer){e.preventDefault();renderer.zoom=clamp(renderer.zoom*Math.exp(e.deltaY*.001),.42,2.5);}},{passive:false});
function download(name,csv){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500);}
$('export').onclick=()=>download('mission.csv','time_s,stage,estimated_x_pitch,estimated_y_pitch,radius_mm,zones_online,sent,dropped,probes,diagnosed_cells,true_error_mm,true_speed_mm_s,total_travel_mm\n'+twin.traceRows.map(r=>r.join(',')).join('\n'));
$('results').onclick=()=>download('mission-trials.csv',vCsv);
const reserved=vSummary.find(r=>r.profile==='Reserved'),baseline=vSummary.find(r=>r.profile==='Reserved baseline');
if(reserved&&baseline)$('comparison').innerHTML=[baseline,reserved].map((r,i)=>'<div class="bench-card"><small>'+ (i?'Reserved · damping enabled':'Reserved · baseline')+'</small><b>'+r.settled+' / 12 settled</b><div class="bar"><i style="width:'+100*r.settled/12+'%"></i></div><small>Mean final error '+r.error.toFixed(2)+' mm</small></div>').join('');
$('bench').innerHTML=vSummary.map(r=>'<tr>'+[r.profile,r.settled+'/12',r.error+' mm',...[r.detected,r.cleared,r.resumed].map(n=>r.profile==='Reference'?'—':n+'/12'),r.falseFlags].map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('');
function metrics(){
 $('ballSpeed').textContent=(twin.speed*40).toFixed(1);
 $('settleState').textContent=twin.hold>=.5?'Settled ≥ 0.5 s':twin.rest?'Neutral near target':'Below 6 mm/s to settle';
 $('linkState').textContent=twin.online===9?'All online':(9-twin.online)+' held';
 $('missionProgress').style.width=Math.min(100,twin.time/36*100)+'%';
 $('clockLabel').textContent=twin.time.toFixed(1)+' / 36 s';
 $('milestones').hidden=!twin.scripted;
 $('timelineNote').textContent=twin.scripted?'Scheduled events · manual controls can change this run.':'Reference run · no scheduled faults.';
 for(const e of $('milestones').children)e.classList.toggle('done',twin.time>=Number(e.dataset.time));
 $('jam').textContent=twin.actual.has(40)?'Release tile 41':'Jam tile 41';
 healthCells.forEach((e,i)=>{const zone=3*Math.floor(i/27)+Math.floor(i%9/3),f=twin.diagnosed.has(i),a=twin.actual.has(i),h=twin.zones[zone].held;e.className=[h?'held':'',f?'flagged':'',a?'jammed':'',i===inspectedCell?'selected':''].join(' ');const title='Tile '+(i+1)+' · zone '+(zone+1)+(f?' · flagged':'')+(a?' · injected jam':'')+(h?' · held':'');if(e.title!==title)e.title=title;});
 const c=twin.cells[inspectedCell],zone=3*Math.floor(inspectedCell/27)+Math.floor(inspectedCell%9/3);
 $('selectedCell').textContent='Tile '+(inspectedCell+1)+' · Zone '+(zone+1);
 $('selectedDetail').textContent='Height '+(c.h*8).toFixed(2)+' mm of nominal stroke · '+(twin.diagnosed.has(inspectedCell)?'Flagged':'No diagnosis')+' · '+(twin.actual.has(inspectedCell)?'Injected jam':'No injected jam')+' · '+(twin.zones[zone].held?'Zone held':'Zone online');
 $('sensor').textContent=twin.measurement?'Marker visible':'No marker';
 $('filterState').textContent=twin.pose()?'Tracking':'Hold';$('filterState').parentElement.classList.toggle('warning',!twin.pose());$('linkState').parentElement.classList.toggle('warning',twin.online<9);$('sensor').parentElement.classList.toggle('warning',!twin.measurement);
 $('diagnostic').textContent=twin.phase==='Scan'?'Probe '+twin.scanIndex+'/48':twin.diagnosed.size+' flagged';
 $('network').textContent=twin.online+' / 9';
 $('packets').textContent=twin.dropped+' of '+twin.sent+' packets lost';
 $('log').textContent=twin.log.slice(0,8).map(x=>x.time.toFixed(2)+' s   '+x.text).join('\n');
 zoneButtons.forEach((b,i)=>{const z=twin.zones[i];b.className=z.down||z.held?'lost':'';b.textContent='Z'+(i+1)+' · '+(z.down?'Off':z.held?'Hold':'On');});
 const p=twin.pose(),f=twin.lastReceived,d=twin.measurement,e=twin.filter.estimate?.(twin.time);
 $('radius').textContent=e?(e.radius*40).toFixed(1):'—';$('noise').textContent=twin.filter.r===undefined?'—':(Math.sqrt(twin.filter.r)*40).toFixed(1);$('rejected').textContent=twin.filter.rejected;$('coverage').textContent=twin.uncertaintyN?(100*twin.covered/twin.uncertaintyN).toFixed(1)+'%':'—';
 $('status').textContent=playing?(twin.rest&&twin.stage==='Transport'?'SETTLING':twin.stage.toUpperCase()):'PAUSED';
 $('status').classList.toggle('statehold',!p||twin.online<9);$('run').textContent=playing?'Pause':'Run';$('cover').textContent=twin.manualOcclusion?'Uncover camera':'Cover camera';
 $('simTime').textContent=twin.time.toFixed(2)+' s';$('error').textContent=(twin.error*40).toFixed(1);$('tracking').textContent=p&&twin.vision!=='ideal'?(Math.hypot(p.x-twin.x,p.y-twin.y)*40).toFixed(1):'—';
 $('guard').textContent=twin.guardTime.toFixed(1);$('faults').textContent=twin.diagnosed.size+' / '+twin.actual.size;$('route').textContent=twin.routeState;
 $('age').textContent=f?Math.round((twin.time-f.captureTime)*1000)+' ms':'—';$('frames').textContent=twin.validFrames+' / '+(twin.frames-twin.queue.length);
 $('estimate').textContent=p?(p.x*40).toFixed(0)+', '+(p.y*40).toFixed(0)+' mm':'Unavailable';$('blob').textContent=d?d.area+' px':'No unique blob';
 if(f&&f.seq!==lastSeq){pixel.putImageData(new ImageData(f.data,f.width,f.height),0,0);if(d){pixel.strokeStyle='#70e8cc';pixel.lineWidth=.7;pixel.strokeRect(d.u-4,d.v-4,8,8);}lastSeq=f.seq;}
 plot.clearRect(0,0,540,230);plot.strokeStyle='#2c4555';for(const y of [15,65,115,165,215]){plot.beginPath();plot.moveTo(0,y);plot.lineTo(540,y);plot.stroke();}
 const data=twin.adaptiveRows.slice(-120);
 plot.fillStyle='#70e8cc24';for(let i=0;i<data.length;i++){const r=data[i];if(r[3]===''||r[5]==='')continue;const half=r[5]/40/Math.sqrt(5.991)*1.96*25;plot.fillRect(i*540/119,115-25*r[3]-half,540/119+1,2*half);}
 for(const [k,color] of [[1,'#ffc578'],[3,'#70e8cc']]){plot.strokeStyle=color;plot.lineWidth=2.5;plot.beginPath();let open=false;data.forEach((r,i)=>{if(r[k]===''){open=false;return;}const x=i*540/119,y=115-25*r[k];if(open)plot.lineTo(x,y);else plot.moveTo(x,y);open=true;});plot.stroke();}
}
fresh();let prev=performance.now(),acc=0,lastRender=-Infinity;
function loop(now){if(activeField){prev=now;if(now-lastRender>=32){drawField(now);lastRender=now;}requestAnimationFrame(loop);return;}acc+=Math.max(0,Math.min(.2,(now-prev)/1000))*playback;prev=now;while(acc>=DT){acc-=DT;if(playing){activePlant().tick();}}if(now-lastRender>=33){if(flying){
 const twin=activePlant();
 if(playing&&autoRoute&&twin.time-routeStart>3&&(twin.hold>.8||twin.time-routeStart>10))advanceRoute(1);
 drawNight();
}else{if(renderer)renderer.draw(twin,'transport',view);metrics();}
lastRender=now;}requestAnimationFrame(loop);}
// The browser can paint between script tags on a streamed page.
// Start after both the kinetic and flight controllers have initialized.
document.addEventListener('DOMContentLoaded',()=>{
 prev=performance.now();
 requestAnimationFrame(loop);
},{once:true});
