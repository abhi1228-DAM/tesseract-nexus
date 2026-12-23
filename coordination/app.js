'use strict';
const $=id=>document.getElementById(id),summary=/*SUMMARY*/[],csv=/*CSV*/"";
let net,selected=40,playing=true,topView=false,rotation=0,hits=[],demo=false;
const canvas=$('scene'),zoneButtons=[];
function start(auto=false){
 net=new SurfaceNetwork({pattern:$('pattern').value,policy:$('policy').value,loss:+$('loss').value/100});
 selected=40;playing=true;demo=auto;net.tick();if(auto)net.log('Fault demo started');render();
}
function step(){
 if(demo){
  if(net.frame===150||net.frame===600)net.toggle(40);
  if(net.frame===330||net.frame===420)net.isolate(2);
  if(net.frame===660){demo=false;net.log('Fault demo complete');}
 }
 net.tick();
}
function prepare(c){
 const w=c.clientWidth,h=c.clientHeight,r=Math.min(2,window.devicePixelRatio||1);
 if(c.width!==Math.round(w*r)||c.height!==Math.round(h*r)){c.width=Math.round(w*r);c.height=Math.round(h*r);}
 const g=c.getContext('2d');g.setTransform(r,0,0,r,0,0);g.clearRect(0,0,w,h);return {g,w,h};
}
function draw(){
 const {g,w,h}=prepare(canvas);hits=[];
 const unit=topView?Math.min(w,h)/10:Math.min(w/19.8,h/11.7);
 const xy=(x,y,z)=>topView?[w/2+unit*x,h/2+unit*y]:[w/2+unit*(x-y),h/2+unit*(.51*(x+y)+.82-z)];
 function poly(pts,color,stroke=null,line=1){
  const path=new Path2D();pts.forEach(([x,y],i)=>i?path.lineTo(x,y):path.moveTo(x,y));path.closePath();
  g.fillStyle=color;g.fill(path);if(stroke){g.lineWidth=line;g.strokeStyle=stroke;g.stroke(path);}return path;
 }
 const corners=(x,y,z,r)=>[[x-r,y-r],[x+r,y-r],[x+r,y+r],[x-r,y+r]].map(([a,b])=>xy(a,b,z));
 if(!topView){
  g.shadowColor='#030914';g.shadowBlur=24;g.shadowOffsetY=14;poly(corners(0,0,-.19,4.73),'#060b13');g.shadowBlur=g.shadowOffsetY=0;
  const u=corners(0,0,0,4.73),v=corners(0,0,-.24,4.73);
  for(const i of [1,2])poly([u[i],u[i+1],v[i+1],v[i]],'#253d59','#425875');
 }
 poly(corners(0,0,0,4.73),'#0e1b2b','#53708b');
 const ordered=net.cells.map(c=>{let x=c.x-4,y=c.y-4;for(let i=0;i<rotation;i++)[x,y]=[-y,x];return {c,x,y};}).sort((a,b)=>a.x+a.y-b.x-b.y);
 for(const {c,x,y} of ordered){
  const z=.24+c.h*.17,base=corners(x,y,0,.455),cap=corners(x,y,z,.455),zone=net.zones[c.zone];
  const fill=c.alarm?'#ff806d':zone.hold?'#edb558':Math.abs(c.offset)>.02?'#b598fb':'hsl('+(220-c.h*7.2)+' 65% '+(43+c.h*2.6)+'%)';
  if(!topView)for(const i of [1,2]){
   const face=[cap[i],cap[i+1],base[i+1],base[i]];
   poly(face,fill);poly(face,i===1?'#06102296':'#061022bd','#132539');
  }
  const path=poly(cap,fill,c.id===selected?'white':'#b8ecff59',c.id===selected?2.6:.75);
  hits.push({path,id:c.id});
  if(c.id===selected||topView&&unit>27){
   const [cx,cy]=xy(x,y,z);g.fillStyle='#051627';g.textAlign='center';g.font='bold '+Math.max(9,Math.min(13,unit*.34))+'px ui-monospace,monospace';g.fillText(c.id+1,cx,cy+4);
  }
 }
}
function graph(){
 const {g,w,h}=prepare($('chart')),data=net.rows.slice(-300),max=Math.max(1,Math.ceil(Math.max(0,...data.map(r=>r[1]))*2)/2);
 g.font='11px ui-monospace,monospace';g.fillStyle='#a1b3c9';g.lineWidth=1;
 for(let i=0;i<=4;i++){const y=12+(h-33)*i/4;g.strokeStyle='#2a394e';g.beginPath();g.moveTo(49,y);g.lineTo(w-5,y);g.stroke();g.fillText((max*(4-i)/4).toFixed(2),3,y+4);}
 g.beginPath();data.forEach((r,i)=>g.lineTo(49+i*(w-54)/299,12+(h-33)*(1-r[1]/max)));g.strokeStyle='#70ead4';g.lineWidth=2;g.stroke();
 g.fillText('mm',3,h-2);g.fillText((data[0]?.[0]||0).toFixed(1)+' s',49,h-2);g.fillText(((data[0]?.[0]||0)+29.9).toFixed(1)+' s',w-60,h-2);
}
function render(){
 const s=net.stats,c=net.cells[selected],z=net.zones[c.zone];
 $('run').textContent=playing?'Pause':'Resume';$('clock').textContent=(!playing?'PAUSED · ':demo?'DEMO · ':'RUNNING · ')+net.time.toFixed(1)+' s';
 $('active').textContent=s.active+' / 9';$('rms').textContent=s.rms.toFixed(2)+' mm';$('sum').textContent=s.volume.toFixed(2)+' mm';$('alarms').textContent=s.alarms+' / 81';
 $('lag').textContent=s.lag===null?'No clocks':'Δ '+s.lag.toFixed(2)+' ms';
 zoneButtons.forEach((b,i)=>{const a=net.zones[i];b.className=(i===c.zone?'active ':'')+(a.hold||a.offline?'down':'');b.textContent='Z'+(i+1)+' · '+(a.offline?'Off':a.hold?'Hold':'On');});
 $('cell').textContent='Cell '+(selected+1)+' · Z'+(c.zone+1);$('cellState').textContent=c.alarm?'Stalled':z.hold?'Holding':Math.abs(c.offset)>.02?'Compensating':'Tracking';
 $('height').textContent=c.h.toFixed(2)+' mm actual · '+c.target.toFixed(2)+' mm target';
 $('jam').textContent=c.jam?'Release jam':'Jam cell';$('link').textContent=z.offline?'Restore zone':'Disconnect zone';
 $('demo').textContent=demo?'End demo':'Run fault demo';
 $('events').innerHTML=net.events.slice(0,12).map(e=>'<div><small>'+e.time.toFixed(2)+' s</small>'+e.text+'</div>').join('');
 draw();graph();
}
function restore(){demo=false;for(const c of net.cells)if(c.jam)net.toggle(c.id);net.zones.forEach((z,i)=>{if(z.offline)net.isolate(i);});render();}
for(let i=0;i<9;i++){const b=document.createElement('button');b.onclick=()=>{selected=10+3*(i%3)+27*Math.floor(i/3);render();};$('zones').append(b);zoneButtons.push(b);}
canvas.onclick=e=>{const r=canvas.getBoundingClientRect(),g=canvas.getContext('2d'),x=(e.clientX-r.left)*canvas.width/r.width,y=(e.clientY-r.top)*canvas.height/r.height;
 const hit=hits.slice().reverse().find(h=>g.isPointInPath(h.path,x,y));if(hit){selected=hit.id;render();}};
$('run').onclick=()=>{playing=!playing;render();};$('reset').onclick=()=>start();
$('demo').onclick=()=>demo?restore():start(true);$('repair').onclick=restore;
$('jam').onclick=()=>{demo=false;net.toggle(selected);render();};$('link').onclick=()=>{demo=false;net.isolate(net.cells[selected].zone);render();};
for(const k of ['policy','pattern'])$(k).onchange=()=>{net[k]=$(k).value;net.log('Changed '+k+' to '+net[k]);render();};
$('loss').oninput=()=>{net.loss=+$('loss').value/100;$('lossText').textContent=$('loss').value+'%';};
function view(top){topView=top;$('top').classList.toggle('on',top);$('iso').classList.toggle('on',!top);render();}
$('top').onclick=()=>view(true);$('iso').onclick=()=>view(false);$('turn').onclick=()=>{rotation=(rotation+1)%4;draw();};
$('focus').onclick=()=>{$('focus').textContent=document.body.classList.toggle('focus')?'Exit presentation':'Presentation';render();};
window.onkeydown=e=>{if(e.key==='Escape'&&document.body.classList.contains('focus'))$('focus').click();};
function save(name,text){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'text/csv'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);}
$('export').onclick=()=>save('nexus-run.csv','time_s,rms_mm,total_height_error_mm,clock_error_ms,online,alarms,travel_mm,sent,lost\n'+net.rows.map(r=>r.join(',')).join('\n'));
$('results').onclick=()=>save('nexus-trials.csv',csv);
$('bench').innerHTML=summary.map(r=>'<tr>'+[r.policy==='Recovery'?'Scheduled + recovery':r.policy,r.rms+' mm',r.sum+' mm',r.lag+' ms',r.detected+'/24',r.recovered+'/24'].map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('');
start();window.onresize=render;
let previous=performance.now(),acc=0;
function loop(t){acc+=Math.min(200,t-previous);previous=t;let changed=false;while(acc>=1000/30){acc-=1000/30;if(playing){step();changed=true;}}if(changed)render();requestAnimationFrame(loop);}
requestAnimationFrame(loop);
