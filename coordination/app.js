'use strict';
const $=id=>document.getElementById(id),summary=/*SUMMARY*/[],csv=/*CSV*/"";
let net,selected=40,playing=true,topView=false,rotation=0,hits=[],demo=false;
const canvas=$('scene'),zoneButtons=[];
const frames30=[];
let savedRun=null,cursor=-1,resumeRun=false;
function recordFrame(){
 if(net.frame%3!==0&&frames30.length)return;
 frames30.push({time:net.time,pattern:net.pattern,policy:net.policy,loss:net.loss,stats:{...net.stats},cells:net.cells.map(c=>({...c})),zones:net.zones.map(({offline,hold})=>({offline,hold})),events:net.events.slice(0,12)});
 if(frames30.length>301)frames30.shift();
}
function lockReplay(on){
 for(const id of ['pattern','policy','loss','jam','link','repair','run','demo'])$(id).disabled=on;
}
function inspectFrame(){
 if(demo||!frames30.length)return;
 if(!savedRun){savedRun=net;resumeRun=playing;playing=false;lockReplay(true);}
 cursor=+$('scrub').value;
 const f=frames30[cursor];net={...f,rows:savedRun.rows.filter(r=>r[0]<=f.time)};
 render();
}
function backLive(){
 if(!savedRun)return;
 net=savedRun;savedRun=null;playing=resumeRun;cursor=-1;lockReplay(false);render();
}
$('scrub').oninput=inspectFrame;$('live').onclick=backLive;
$('lens').onchange=render;
$('peak').onclick=()=>{selected=net.cells.reduce((a,c)=>Math.abs(c.h-c.target)>Math.abs(a.h-a.target)?c:a).id;render();};
$('tune').onclick=()=>$('settings').hidden=!$('settings').hidden;
$('closePanel').onclick=()=>$('settings').hidden=true;
document.addEventListener('keydown',e=>{if(e.key==='Escape')$('settings').hidden=true;});
function scopeView(c){
 const end=savedRun?cursor:frames30.length-1;
 $('probeName').textContent='Tile '+(selected+1)+' / Z'+(c.zone+1);
 $('probeValue').textContent=c.h.toFixed(2)+' mm';
 $('probeGoal').textContent='Target '+c.target.toFixed(2)+' · Δ '+(c.h-c.target).toFixed(2)+' mm';
 $('modeName').textContent=net.pattern+' / 81 tiles';
 $('scaleText').textContent=($('lens').value==='Deviation'?'Blue below · Coral above target':'Blue 0 mm → Mint 8 mm')+'   /   Height amplified · Simulation';
 const g=$('trend').getContext('2d');g.clearRect(0,0,348,118);
 for(const [k,col] of [['h','#70ead4'],['target','#ffbe70']]){
  g.strokeStyle=col;g.lineWidth=k==='h'?4:2;g.setLineDash(k==='h'?[]:[7,6]);g.beginPath();
  for(let i=Math.max(0,end-59);i<=end;i++)g.lineTo(346-(end-i)*5.8,112-frames30[i].cells[selected][k]*13);
  g.stroke();
 }
 $('scrub').max=frames30.length-1;$('scrub').value=end;$('scrub').disabled=demo||frames30.length<2;
 $('live').disabled=!savedRun;
 $('windowLabel').textContent=demo?'Replay available after demo':'Drag to inspect · '+frames30[0].time.toFixed(1)+'–'+frames30.at(-1).time.toFixed(1)+' s · RMS error';
 if(savedRun)$('clock').textContent='REPLAY · '+net.time.toFixed(1)+' s';
 const t=$('tape').getContext('2d');t.clearRect(0,0,1200,42);
 const max=Math.max(.1,...frames30.map(f=>f.stats.rms)),gap=1200/frames30.length;
 frames30.forEach((f,i)=>{const h=5+32*f.stats.rms/max;t.fillStyle=f.stats.active<9?'#ffbc68':f.stats.alarms?'#fe8979':'#439cbb';t.fillRect(i*gap,40-h,Math.max(1,gap-.9),h);});
}
function start(auto=false){
 if(savedRun)backLive();frames30.length=0;
 net=new SurfaceNetwork({pattern:$('pattern').value,policy:$('policy').value,loss:+$('loss').value/100});
 selected=40;playing=true;demo=auto;net.tick();recordFrame();if(auto)net.log('Fault demo started');render();
}
function step(){
 if(demo){
  if(net.frame===150||net.frame===600)net.toggle(40);
  if(net.frame===330||net.frame===420)net.isolate(2);
  if(net.frame===660){demo=false;net.log('Fault demo complete');}
 }
 net.tick();recordFrame();
}
function prepare(c){
 const w=c.clientWidth,h=c.clientHeight,r=Math.min(2,window.devicePixelRatio||1);
 if(c.width!==Math.round(w*r)||c.height!==Math.round(h*r)){c.width=Math.round(w*r);c.height=Math.round(h*r);}
 const g=c.getContext('2d');g.setTransform(r,0,0,r,0,0);g.clearRect(0,0,w,h);return {g,w,h};
}
let yaw=Math.PI/4,tilt=.535,zoom=1,orbit=false,drag=null,hover=-1,cutaway=false;
function draw(){
 const {g,w,h}=prepare(canvas);hits=[];
 if(!w||!h)return;
 const a=topView?0:yaw,cs=Math.cos(a),sn=Math.sin(a),rise=topView?1:Math.sin(tilt),up=topView?0:Math.cos(tilt);
 const extent=9.65*(Math.abs(cs)+Math.abs(sn)),lift=cutaway&&!topView?1:0;
 const unit=zoom*Math.min((w>900?w*.68:w)/(extent+.7),h/(extent*rise+(1.76+lift)*up+.35));
 const xy=(x,y,z)=>[w/2+unit*(x*cs-y*sn),h/2+unit*(rise*(x*sn+y*cs)+up*(.66+lift/2-z))];
 const corners=(x,y,z,r)=>[[-r,-r],[r,-r],[r,r],[-r,r]].map(([u,v])=>xy(x+u,y+v,z));
 function poly(pts,color,stroke,line=1){
  const path=new Path2D();pts.forEach(([x,y],i)=>i?path.lineTo(x,y):path.moveTo(x,y));path.closePath();
  if(color){g.fillStyle=color;g.fill(path);}if(stroke){g.lineWidth=line;g.strokeStyle=stroke;g.stroke(path);}return path;
 }
 function sides(lo,hi,fill){
  if(topView)return;
  const faces=[-cs,sn,cs,-sn];
  faces.forEach((depth,i)=>{
   if(depth<=.0001)return;
   const j=(i+1)%4,pts=[hi[i],hi[j],lo[j],lo[i]];
   poly(pts,fill);
   const shade=g.createLinearGradient(...hi[i],...lo[i]);
   shade.addColorStop(0,i%2?'#08172980':'#0611229c');shade.addColorStop(1,'#04101ee0');
   poly(pts,shade,'#071629aa',.65);
  });
 }
 if(!topView){
  g.save();g.translate(w/2,h/2+unit*up*.66);g.scale(1,rise);
  for(const r of [6.85,7.02,7.7]){
   g.beginPath();g.arc(0,0,unit*r,0,2*Math.PI);g.strokeStyle='#5ba3cd51';g.lineWidth=1;g.stroke();
  }
  for(let i=0;i<120;i++){g.rotate(Math.PI/60);g.fillStyle=i%10?'#639abe69':'#83e9ff';g.fillRect(7.2*unit,0,unit*(i%10?.08:.29),1.8);}
  g.restore();
 }
 const base=corners(0,0,0,4.72);
 g.save();g.shadowColor='#030811';g.shadowBlur=24;g.shadowOffsetY=13;
 poly(corners(0,0,-.2,4.72),'#091222');g.restore();
 sides(corners(0,0,-.22,4.72),base,'#487899');
 poly(base,'#0d1b2c','#537492');
 g.save();g.shadowColor='#45f1db';g.shadowBlur=8;
 poly(corners(0,0,.012,4.65),null,'#59e9d8ab',1.3);g.restore();
 const sorted=net.cells.map(c=>({c,x:c.x-4,y:c.y-4})).sort((a,b)=>(a.x-b.x)*sn+(a.y-b.y)*cs);
 for(const {c,x,y} of sorted){
  const targetMode=$('lens').value==='Target',level=targetMode?c.target:c.h,z=.21+level*.174+lift,zone=net.zones[c.zone],r=.457;
  const err=Math.min(1,Math.abs(c.h-c.target)/2);
  const fill=$('lens').value==='Deviation'?'hsl('+(c.h<c.target?207:10)+' '+(12+80*err)+'% '+(26+37*err)+'%)':c.alarm?'#ff806d':zone.hold?'#edb558':Math.abs(c.offset)>.02?'#b598fb':'hsl('+(220-level*7.2)+' 65% '+(43+level*2.6)+'%)';
  if(lift){
   sides(corners(x,y,0,.33),corners(x,y,.55,.33),'#516e90');
   sides(corners(x,y,.55,.12),corners(x,y,z-.18,.12),'#c3dded');
   poly(corners(x,y,.55,.33),null,'#8fa8b9');
  }
  const cap=corners(x,y,z,r),rim=corners(x,y,z-.055,r+.012);
  sides(corners(x,y,lift?z-.23:0,r+.012),rim,fill);
  sides(rim,cap,fill);
  if(!topView&&lift){
   const centre=xy(x,y,z-.25);g.fillStyle='#74eaff';g.fillRect(centre[0]-2,centre[1],4,3);
  }
  const path=poly(cap,fill,'#bdfaff77',.8);
  const sheen=g.createLinearGradient(...cap[0],...cap[2]);
  sheen.addColorStop(0,'#ecffff31');sheen.addColorStop(1,'#04203a19');poly(cap,sheen);
  if(c.id===selected||c.id===hover){
   g.save();g.shadowBlur=9;g.shadowColor='#88fff5';poly(cap,null,c.id===selected?'#fff':'#acefec',c.id===selected?2.6:1.6);g.restore();
  }
  hits.push({path,id:c.id});
  if(c.id===selected||topView&&unit>27){
   const [cx,cy]=xy(x,y,z);g.fillStyle='#061522';g.textAlign='center';g.textBaseline='middle';g.font='bold '+Math.max(9,Math.min(14,unit*.31))+'px ui-monospace,monospace';g.fillText(c.id+1,cx,cy);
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
 scopeView(c);draw();graph();
}
function restore(){demo=false;for(const c of net.cells)if(c.jam)net.toggle(c.id);net.zones.forEach((z,i)=>{if(z.offline)net.isolate(i);});render();}
for(let i=0;i<9;i++){const b=document.createElement('button');b.onclick=()=>{selected=10+3*(i%3)+27*Math.floor(i/3);render();};$('zones').append(b);zoneButtons.push(b);}
function pickTile(e){
 const r=canvas.getBoundingClientRect(),g=canvas.getContext('2d');
 if(!r.width||!r.height)return;
 return hits.slice().reverse().find(h=>g.isPointInPath(h.path,(e.clientX-r.left)*canvas.width/r.width,(e.clientY-r.top)*canvas.height/r.height));
}
function setOrbit(on){orbit=on;$('orbit3d').classList.toggle('on',on);$('orbit3d').setAttribute('aria-pressed',String(on));}
function view(top){
 topView=top;setOrbit(false);yaw=Math.PI/4;tilt=.535;zoom=1;
 $('top').classList.toggle('on',top);$('iso').classList.toggle('on',!top);
 if(top){cutaway=false;$('cut').classList.remove('on');$('cut').setAttribute('aria-pressed','false');}
 render();
}
canvas.onpointerdown=e=>{drag={x:e.clientX,y:e.clientY,yaw,tilt,moved:false};canvas.setPointerCapture(e.pointerId);};
canvas.onpointermove=e=>{
 if(!drag){const id=pickTile(e)?.id??-1;if(id!==hover){hover=id;draw();}return;}
 if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>4)drag.moved=true;
 if(!drag.moved||topView)return;
 setOrbit(false);hover=-1;yaw=drag.yaw+(e.clientX-drag.x)*.009;tilt=Math.max(.24,Math.min(1.46,drag.tilt+(e.clientY-drag.y)*.007));draw();
};
canvas.onpointerup=e=>{if(drag&&!drag.moved){const hit=pickTile(e);if(hit)selected=hit.id;}drag=null;render();};
canvas.onpointercancel=()=>drag=null;
canvas.onpointerleave=()=>{hover=-1;draw();};
canvas.addEventListener('wheel',e=>{if(!e.ctrlKey&&!e.shiftKey)return;e.preventDefault();zoom=Math.max(.65,Math.min(2.2,zoom*Math.exp(-e.deltaY*.003)));draw();},{passive:false});
$('top').onclick=()=>view(true);$('iso').onclick=()=>view(false);
$('turn').onclick=()=>{if(topView)view(false);setOrbit(false);yaw+=Math.PI/2;draw();};
$('orbit3d').onclick=()=>{if(topView)view(false);setOrbit(!orbit);};
$('cut').onclick=()=>{if(topView)view(false);cutaway=!cutaway;$('cut').classList.toggle('on',cutaway);$('cut').setAttribute('aria-pressed',String(cutaway));draw();};
$('run').onclick=()=>{playing=!playing;render();};$('reset').onclick=()=>start();
$('demo').onclick=()=>demo?restore():start(true);$('repair').onclick=restore;
$('jam').onclick=()=>{demo=false;net.toggle(selected);render();};$('link').onclick=()=>{demo=false;net.isolate(net.cells[selected].zone);render();};
for(const k of ['policy','pattern'])$(k).onchange=()=>{net[k]=$(k).value;net.log('Changed '+k+' to '+net[k]);render();};
$('loss').oninput=()=>{net.loss=+$('loss').value/100;$('lossText').textContent=$('loss').value+'%';};
$('focus').onclick=()=>{$('focus').textContent=document.body.classList.toggle('focus')?'Exit presentation':'Presentation';render();};
window.onkeydown=e=>{if(e.key==='Escape'&&document.body.classList.contains('focus'))$('focus').click();};
function save(name,text){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'text/csv'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);}
$('export').onclick=()=>save('nexus-run.csv','time_s,rms_mm,total_height_error_mm,clock_error_ms,online,alarms,travel_mm,sent,lost\n'+(savedRun||net).rows.map(r=>r.join(',')).join('\n'));
$('results').onclick=()=>save('nexus-trials.csv',csv);
$('bench').innerHTML=summary.map(r=>'<tr>'+[r.policy==='Recovery'?'Scheduled + recovery':r.policy,r.rms+' mm',r.sum+' mm',r.lag+' ms',r.detected+'/24',r.recovered+'/24'].map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('');
start();window.onresize=render;
let previous=performance.now(),acc=0;
function loop(t){if(orbit&&!drag&&!document.hidden&&canvas.clientWidth){yaw+=Math.min(100,t-previous)*.00018;if(!playing)draw();}acc+=Math.min(200,t-previous);previous=t;let changed=false;while(acc>=1000/30){acc-=1000/30;if(playing){step();changed=true;}}if(changed)render();requestAnimationFrame(loop);}
requestAnimationFrame(loop);
