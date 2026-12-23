'use strict';
const vSummary=/*SUMMARY*/[],vCsv=/*CSV*/"";
const $=id=>document.getElementById(id),vLabels={filtered:'V0.4 α–β',fixed:'Fixed Kalman',adaptive:'Adaptive Kalman'};
let twin,renderer,playing=true,view='assembled',autoFault=false,lastSeq=-1;
const pixel=$('camera').getContext('2d'),plot=$('plot').getContext('2d');
function fresh(){
 const mixed=$('scenario').value==='mixed';
 twin=new AdaptiveTwin({estimator:$('policy').value,stress:$('condition').value,mode:'event',faults:mixed?[{id:30,position:.15},{id:41,gain:.10,position:.7}]:[],seed:8101,cameraSeed:771});
 autoFault=mixed;lastSeq=-1;pixel.clearRect(0,0,80,80);metrics();
}
try{renderer=new Renderer($('scene'));}catch(e){$('errorText').textContent=e.message;$('err').style.display='block';}
$('policy').onchange=$('condition').onchange=$('scenario').onchange=$('reset').onclick=fresh;
$('run').onclick=()=>{playing=!playing;metrics();};
$('cover').onclick=()=>{twin.manualOcclusion=!twin.manualOcclusion;metrics();};
$('jam').onclick=()=>{twin.toggle(40);metrics();};
for(const b of $('views').querySelectorAll('button'))b.onclick=()=>{view=b.dataset.view;for(const q of $('views').querySelectorAll('button'))q.classList.toggle('on',q===b);};
let down,canvas=$('scene');
canvas.onpointerdown=e=>{if(!renderer)return;canvas.setPointerCapture(e.pointerId);down={x:e.clientX,y:e.clientY,yaw:renderer.yaw,pitch:renderer.pitch};};
canvas.onpointermove=e=>{if(down&&renderer){renderer.yaw=down.yaw+(e.clientX-down.x)*.009;renderer.pitch=clamp(down.pitch+(e.clientY-down.y)*.006,.16,1.45);}};
canvas.onpointerup=e=>{if(down&&renderer&&Math.hypot(e.clientX-down.x,e.clientY-down.y)<5){const id=renderer.pick(e.offsetX,e.offsetY);if(id!==null)twin.setTarget(twin.cells[id].x,twin.cells[id].y);}down=null;};
canvas.onpointercancel=()=>down=null;
canvas.addEventListener('wheel',e=>{if(renderer){e.preventDefault();renderer.zoom=clamp(renderer.zoom*Math.exp(e.deltaY*.001),.42,2.5);}},{passive:false});
function download(name,csv){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500);}
$('export').onclick=()=>download('nexus-v06-run.csv','time_s,true_x_pitch,true_y_pitch,estimate_x_pitch,estimate_y_pitch,nominal_radius_mm,noise_sigma_mm,nis,rejected,guard,tracking_error_mm\n'+twin.adaptiveRows.map(r=>r.join(',')).join('\n'));
$('results').onclick=()=>download('nexus-v06-benchmark.csv',vCsv);
$('bench').innerHTML=vSummary.map(r=>'<tr><td>'+r.condition+'</td><td>'+vLabels[r.vision]+'</td><td>'+r.success+'/'+r.n+'</td><td>'+r.mean_error_mm.toFixed(2)+' mm</td><td>'+(r.mean_tracking_mm===null?'N/A':r.mean_tracking_mm.toFixed(2)+' mm')+'</td><td>'+r.mean_guard_s.toFixed(2)+' s</td><td>'+r.mean_travel_mm.toFixed(1)+' mm</td><td>'+(r.mean_coverage_pct===null?'N/A':r.mean_coverage_pct.toFixed(1)+'%')+'</td><td>'+(r.mean_radius_mm===null?'N/A':r.mean_radius_mm.toFixed(1)+' mm')+'</td></tr>').join('');
function metrics(){
 const p=twin.pose(),f=twin.lastReceived,d=twin.measurement,e=twin.filter.estimate?.(twin.time);
 $('radius').textContent=e?(e.radius*40).toFixed(1):'—';$('noise').textContent=twin.filter.r===undefined?'—':(Math.sqrt(twin.filter.r)*40).toFixed(1);$('rejected').textContent=twin.filter.rejected;$('coverage').textContent=twin.uncertaintyN?(100*twin.covered/twin.uncertaintyN).toFixed(1)+'%':'—';
 $('status').textContent=!playing?'PAUSED':!p?'VISION HOLD · NEUTRAL':twin.phase==='Scan'?'TRACKING · PIN PROBE':'TRACKING · TRANSPORT';
 $('status').classList.toggle('statehold',!p);$('run').textContent=playing?'Pause':'Run';$('cover').textContent=twin.manualOcclusion?'Uncover camera':'Cover camera';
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
function loop(now){acc+=Math.max(0,Math.min(.2,(now-prev)/1000));prev=now;while(acc>=DT){acc-=DT;if(playing){if(autoFault&&twin.time>=8){twin.inject(49,0);autoFault=false;}twin.tick();}}if(now-lastRender>=33){if(renderer)renderer.draw(twin,'transport',view);metrics();lastRender=now;}requestAnimationFrame(loop);}
requestAnimationFrame(loop);
