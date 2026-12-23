'use strict';
const $=id=>document.getElementById(id), canvas=$('scene'),modes=['Rigid','Passive','Adaptive'];
let render,mode='Adaptive',selected=4,lock=-1,time=0,auto=true,paused=false,seq=0;
let offsets=Array(9).fill(0),ground,state,rows,load,profile='Stone',height=6;
const sweep=['Stone','Ledge','Rubble','Crossfall','Flat'];
for(const name of Object.keys(Sole.profiles))$('profile').add(new Option(name,name));
$('profile').value=profile;
const pads=Sole.layout.map((_,i)=>{
 const b=document.createElement('button');$('map').append(b);
 b.onclick=()=>{selected=i;update()};return b;
});
try{render=new Renderer(canvas)}catch(e){$('fallback').hidden=false;console.warn(e)}
let yaw,pitch,zoom,drag;
function home(){yaw=-.78;pitch=.21;zoom=1}
home();
$('home').onclick=home;
$('side').onclick=()=>{yaw=-Math.PI/2;pitch=.045;zoom=.93};
$('under').onclick=()=>{yaw=0;pitch=-1.53;zoom=1.13};
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,yaw,pitch]};
canvas.onpointermove=e=>{if(drag){yaw=drag[2]-(e.clientX-drag[0])*.009;pitch=Math.max(-1.54,Math.min(1.54,drag[3]+(e.clientY-drag[1])*.009))}};
canvas.onpointerup=canvas.onpointercancel=()=>drag=null;
canvas.onwheel=e=>{e.preventDefault();zoom=Math.max(.55,Math.min(1.8,zoom*Math.exp(e.deltaY*.001)))};
function draw(){
 if(!render)return;
 const {gl,vpLoc,eyeLoc}=render;
 const dpr=Math.min(1.5,devicePixelRatio||1),w=Math.round(canvas.clientWidth*dpr),h=Math.round(canvas.clientHeight*dpr);
 if(!w||!h)return;
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
 const d=8.45*zoom*Math.max(1,.93*h/w),eye=[Math.sin(yaw)*Math.cos(pitch)*d,Math.sin(pitch)*d,Math.cos(yaw)*Math.cos(pitch)*d];
 gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 const vp=camera(eye,w/h);for(let j=0;j<16;j+=4)vp[j+1]+=.07*vp[j+3];gl.uniformMatrix4fv(vpLoc,false,vp);gl.uniform3fv(eyeLoc,eye);
 const m=new Mesh(),dark=[.095,.133,.176],metal=[.49,.57,.65],white=[.76,.8,.82],teal=[.068,.63,.57];
 const rod=(a,b,r,c)=>m.rod(a,b,r,c,.8,16);
 // Round the tread and chassis corners without changing contact locations.
 function plate(x,y,z,w,h,l,r,color){
  const pts=[];
  for(let k=0;k<4;k++)for(let j=0;j<=4;j++){
   const a=(k+j/4)*Math.PI/2;
   pts.push([x+([1,-1,-1,1][k])*(w/2-r)+r*Math.cos(a),z+(k<2?1:-1)*(l/2-r)+r*Math.sin(a)]);
  }
  const v=(i,side)=>[pts[i][0],y+side*h/2,pts[i][1]];
  for(let i=0;i<pts.length;i++){
   const j=(i+1)%pts.length;
   m.quad(v(i,-1),v(i,1),v(j,1),v(j,-1),color,.48);
   for(const side of [-1,1])m.triangle([x,y+side*h/2,z],v(i,side),v(j,side),[0,side,0],color,.42);
  }
 }
 const y0=-1.72,deck=y0+1.75+state.level/17;
 if(pitch>-.2){
  m.box(0,y0-.34,0,42,.05,42,[.058,.085,.112],2);
  for(const [i,p] of Sole.layout.entries()){
   const top=y0+ground[i]/17;
   m.box(p.x/34,(top+y0-.32)/2,p.z/34,.985,top-y0+.32,1.512,ground[i]>0?[.34,.36,.39]:[.18,.21,.25]);
  }
 }
 // Circular ankle joint and lower shin on a fixed, level frame.
 plate(0,deck,0,3.03,.23,4.63,.33,[.16,.21,.28]);
 plate(0,deck+.14,0,2.87,.095,4.46,.28,metal);
 plate(0,deck+.25,0,2.75,.16,4.29,.26,dark);
 for(const side of [-1,1]){
  m.box(side*.77,deck+.68,0,.22,.75,1.24,dark,.7);
  rod([side*.65,deck+1,0],[side*.92,deck+1,0],.62,dark);
  rod([side*.92,deck+1,0],[side*.99,deck+1,0],.48,metal);
  rod([side*.99,deck+1,0],[side*1.02,deck+1,0],.39,C.black);
  rod([side*1.02,deck+1,0],[side*1.04,deck+1,0],.22,teal);
  for(const t of [-1,1])rod([side*1.22,deck+.32,t*1.86],[side*1.22,deck+.36,t*1.86],.087,metal);
 }
 rod([-.64,deck+1,0],[.64,deck+1,0],.51,white);
 rod([0,deck+1.16,0],[0,deck+2.4,0],.47,metal);
 rod([0,deck+1.72,0],[0,deck+2.9,0],.62,white);
 rod([0,deck+1.78,0],[0,deck+1.9,0],.64,dark);
 rod([0,deck+2.9,0],[0,deck+2.94,0],.46,C.black);
 for(const [i,p] of Sole.layout.entries()){
  const x=p.x/34,z=p.z/34,y=y0+state.bottom[i]/17;
  const color=lock===i?C.fault:state.force[i]>.1?teal:[.13,.32,.36];
  plate(x,y+.11,z,.91,.22,1.43,.14,color);
  plate(x,y+.26,z,.82,.08,1.32,.12,dark);
  if(selected===i)m.box(x,y+.31,z,.8,.035,1.3,C.gold);
  const end=deck-.4-(mode==='Adaptive'?offsets[i]/17:0);
  rod([x,deck-.1,z],[x,end,z],.33,[.17,.22,.29]);
  rod([x,end,z],[x,end+.055,z],.32,metal);
  rod([x,y+.31,z],[x,end,z],.136,metal);
  if(mode!=='Rigid'){
   // A helical wire mesh around the guide.
   const point=(j,k)=>{
    const a=j*Math.PI/5,b=k*Math.PI/3,r=.225+.035*Math.cos(b);
    return [x+r*Math.cos(a),y+.36+(end-y-.4)*j/40+.035*Math.sin(b),z+r*Math.sin(a)];
   };
   for(let j=0;j<40;j++)for(let k=0;k<6;k++)m.quad(point(j,k),point(j,k+1),point(j+1,k+1),point(j+1,k),white,.8);
  }
 }
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(m.a),gl.DYNAMIC_DRAW);gl.drawArrays(gl.TRIANGLES,0,m.a.length/10);
}
function solve(){
 height=+$('height').value;load=+$('load').value;
 ground=Sole.terrain(profile,height);
 rows=modes.map(name=>Sole.solve(ground,offsets,load,name));
 state=rows[modes.indexOf(mode)];
}
function update(){
 solve();
 $('hVal').textContent=height+' mm';$('lVal').textContent=load+' N';
 $('hint').textContent=(paused?'Paused':auto?'Terrain sweep':'Fixed terrain')+' / '+time.toFixed(1)+' s';
 $('title').textContent=profile+' · '+mode;
 $('peak').textContent=state.peak.toFixed(1)+' N';$('touch').textContent=state.contacts+' / 9';
 $('offset').textContent=Math.hypot(state.x,state.z).toFixed(1)+' mm';
 $('cop').style.left=(50+state.x/102*100)+'%';$('cop').style.top=(50+state.z/156*100)+'%';
 pads.forEach((b,i)=>{
  const f=state.force[i],r=f/(load/9);
  b.style.background=r<.02?'#182532':r>1.5?'#964428':'hsl(174,58%,'+(16+12*r)+'%)';
  b.className=(selected===i?'chosen ':'')+(lock===i?'jam':'');
  b.innerHTML='<span>P'+(i+1)+(i===lock?' LOCK':'')+'</span>'+f.toFixed(1);
 });
 $('detail').textContent='P'+(selected+1)+' · Ground '+ground[selected].toFixed(1)+' mm';
 $('info').textContent='P'+(selected+1)+' trim '+offsets[selected].toFixed(2)+' mm. '+(lock<0?'Select a pad on the map.':'P'+(lock+1)+' trim fixed. Spring still moves.');
 $('lock').disabled=mode!=='Adaptive';
 if(mode!=='Adaptive')$('info').textContent='Switch to Adaptive to lock a trim actuator. All three models run in parallel.';
 $('lock').textContent=lock<0?'Lock pad '+(selected+1):'Release pad '+(lock+1);
 $('lock').classList.toggle('locked',lock>=0);
 $('rows').innerHTML=rows.map((r,i)=>'<div class="'+(modes[i]===mode?'active':'')+'">'+modes[i]+'<b>'+r.peak.toFixed(1)+' N</b><u><s style="width:'+100*r.peak/load+'%"></s></u></div>').join('');
 $('demo').classList.toggle('on',auto);
 $('pause').textContent=paused?'Resume':'Pause';
 document.querySelectorAll('#modes button').forEach(b=>b.classList.toggle('on',b.textContent===mode));
}
function advance(){
 time+=1/60;
 if(auto&&Math.floor((time+1e-7)/5)!==seq){
  seq=Math.floor((time+1e-7)/5);profile=sweep[seq%sweep.length];$('profile').value=profile;
 }
 solve();offsets=Sole.step(offsets,rows[2],load,lock,1/60);
}
document.querySelectorAll('#modes button').forEach(b=>b.onclick=()=>{mode=b.textContent;update()});
$('pause').onclick=()=>{paused=!paused;update()};
$('lock').onclick=()=>{lock=lock<0?selected:-1;update()};
$('profile').onchange=()=>{auto=false;profile=$('profile').value;update()};
$('height').oninput=$('load').oninput=()=>{auto=false;update()};
$('demo').onclick=()=>{auto=!auto;if(auto){seq=0;time=0;profile=$('profile').value=sweep[0]}update()};
$('reset').onclick=()=>{offsets.fill(0);time=seq=0;selected=4;lock=-1;auto=true;paused=false;mode='Adaptive';profile=$('profile').value='Stone';$('height').value=6;$('load').value=45;home();update()};
$('save').onclick=()=>{
 solve();
 const lines=['simulation_s,terrain,mode,load_N,pad,x_mm,z_mm,ground_mm,trim_mm,locked,force_N,cop_x_mm,cop_z_mm'];
 rows.forEach((r,j)=>Sole.layout.forEach((p,i)=>lines.push([time,profile,modes[j],load,i+1,p.x,p.z,ground[i],j===2?offsets[i]:0,j===2&&lock===i,r.force[i],r.x,r.z].join(','))));
 const a=document.createElement('a');a.download='Nexus-sole.csv';a.href=URL.createObjectURL(new Blob([lines.join('\n')],{type:'text/csv'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
let last=performance.now(),acc=0,paint=-Infinity;
function frame(now){
 if(!paused)acc+=Math.min(.15,(now-last)/1000);last=now;
 while(acc>=1/60){advance();acc-=1/60}
 if(now-paint>=40){update();draw();paint=now}
 requestAnimationFrame(frame);
}
update();requestAnimationFrame(frame);
