// Dedicated scene for the mission's actual state. All dimensions in cell pitches.
let titanium=false,flying=false,flightGL,autoRoute=false,waypoint=0,flightYaw=.48,flightPitch=.32,flightDist=5.9,follow=true,flightDrag,routeStart=0;
const route=[[3.2,0],[0,3],[-3,-2],[2.5,2.5],[-3.2,0]];
const flightCanvas=$('flightScene'),mapCanvas=$('overhead');
function initFlight(){
 const gl=flightCanvas.getContext('webgl',{alpha:false,antialias:true});
 if(!gl)throw Error('Night Flight requires WebGL');
 const pr=gl.createProgram();
 function shader(kind,source){
  const sh=gl.createShader(kind);gl.shaderSource(sh,source);gl.compileShader(sh);
  if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));gl.attachShader(pr,sh);
 }
 shader(gl.VERTEX_SHADER,`attribute vec3 pos,nor;attribute float kind;
 uniform float angle;uniform mat4 vp;uniform vec3 offset,focus;varying vec3 p,n;varying float mat;
 void main(){float a=cos(angle),b=sin(angle);mat3 rot=mat3(a,b,0.,-b,a,0.,0.,0.,1.);
 p=rot*pos+offset;n=rot*nor;mat=kind;gl_Position=vp*vec4(p-focus,1.);}`);
 shader(gl.FRAGMENT_SHADER,`precision highp float;
 varying vec3 p,n;varying float mat; uniform vec3 eye,ball;uniform float fault,ti;
 void main(){
 vec3 N=normalize(n),V=normalize(eye-p),R=reflect(-V,N);
 float fres=pow(1.-max(dot(N,V),0.),3.);
 float strip=pow(max(0.,1.-abs(R.y-.22)),18.);
 float line=pow(max(0.,1.-abs(R.x+.58)),33.);
 float shine=pow(max(0.,dot(R,normalize(vec3(-.5,.85,.3)))),38.);
 float glow=exp(-2.9*length(p-ball));
 vec3 frost=vec3(.04,.72,1.),warm=vec3(1.,.39,.025);
 vec3 c=vec3(.034,.062,.087)+vec3(.038,.057,.079)*max(N.y,0.)+fres*.23+shine*.43;
 if(mat>0.5)c=vec3(.04,.075,.1)+vec3(.58,.76,.91)*(strip+line+.07)+fres*.28;
 if(mat>1.5)c=mix(vec3(.04,.92,1.45),vec3(1.4,.12,.015),fault);
 if(mat>2.5)c=vec3(.025,.041,.056)+vec3(.21,.28,.36)*(strip+line);
 c+=warm*glow*3.1+frost*fres*.11;
 if(mat<.5)c+=frost*.19*pow(1.-N.y,2.);
 if(mat>.5&&mat<1.5)c+=frost*.22;
 if(mat>3.5)c=vec3(.63,.18,.006)+warm*(fres*2.+.32-N.y*.44)+vec3(.75,.62,.38)*strip+vec3(1.,.93,.68)*(shine*2.+pow(max(0.,dot(R,normalize(vec3(.62,.8,-.4)))),80.)+fres*.42);
 if(ti>.5){
  float light=max(0.,dot(N,normalize(vec3(-.46,1.,.52))));
  float chrome=.18+.66*strip+.52*line+.19*abs(R.x)+.22*cos(R.x*10.);
  if(mat<.5||abs(mat-2.)<.1){
   c=vec3(.08,.49,.48)*(.43+.63*light)+vec3(.028,.08,.085)*N.y+fres*.19+shine*.36;
   c*=1.-.78*exp(-2.1*dot(p.xz-ball.xz,p.xz-ball.xz));
   if(fault>.5&&mat>1.)c=warm;
  }else if(mat<1.5)c=vec3(.93,.96,1.)*chrome;
  else if(mat<3.5||abs(mat-5.)<.1){
   c=vec3(.015,.019,.024)+vec3(.066,.071,.081)*light+fres*.093+.048*strip+.045*line;
   if(N.y>.9)c*=.58+.42*smoothstep(.18,.48,length(fract(p.xz+.5)-.5));
  }else if(mat>11.5){
   gl_FragColor=vec4(.56,.77,.98,.021+.055*strip+.04*line+.12*pow(1.-abs(dot(N,V)),3.));return;
  }else if(mat>6.5){
   c=mat<7.5?vec3(.04,.21,.59):mat<8.5?vec3(.93,.95,1.):mat<9.5?vec3(.91,.17,.04):mat<10.5?vec3(.95,.61,.1):vec3(.055);
   c=c*(.42+.68*light)+fres*.14+shine*.4;
  }else if(mat>5.5){
   vec2 q=abs(p.xz)-4.7;
   float edge=length(max(q,vec2(0.)));
   vec2 grid=abs(fract(p.xz*.5)-.5);
   c=(vec3(.055,.077,.103)+vec3(.16,.21,.26)*exp(-.085*length(p.xz+vec2(-3.,7.)))+.036*(1.-smoothstep(.0,.009,min(grid.x,grid.y))))*(1.-.86*exp(-.86*edge));
  }else{
   c=vec3(1.,.42,.055)*(.5+.69*light)+fres*.26+shine*.11;
  }
  float grain=fract(sin(dot(gl_FragCoord.xy,vec2(12.99,78.23)))*43758.54)-.5;
  gl_FragColor=vec4(c+grain*(mat==4.?.095:.026),1.);return;
 }
 float fog=smoothstep(6.,16.,distance(eye,p));
 gl_FragColor=vec4(mix(c,vec3(.012,.041,.063),fog*.85),1.);
 }`);
 gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pr));
 gl.useProgram(pr);gl.enable(gl.DEPTH_TEST);gl.clearColor(.006,.023,.039,1);
 const u={};for(const key of ['vp','offset','focus','eye','ball','fault','ti','angle'])u[key]=gl.getUniformLocation(pr,key);
 const data=[];
 function face(a,b,c,d,m){
  const n=V.norm(V.cross(V.sub(b,a),V.sub(c,a)));
  for(const v of [a,b,c,a,c,d])data.push(...v,...n,m);
 }
 function ring(size,r,y){
  const pts=[];
  for(let k=0;k<4;k++)for(let i=0;i<=5;i++){
   const a=(k+i/5)*Math.PI/2;
   pts.push([(k===0||k===3?1:-1)*(size-r)+r*Math.cos(a),y,(k<2?1:-1)*(size-r)+r*Math.sin(a)]);
  }return pts;
 }
 function layer(s,r,y,S,R,Y,m){
  const a=ring(s,r,y),b=ring(S,R,Y);
  for(let i=0;i<a.length;i++){const j=(i+1)%a.length;face(a[i],b[i],b[j],a[j],m);}
 }
 layer(.24,.239,-2.4,.24,.239,-.36,1);
 layer(.34,.12,-.4,.398,.14,-.33,3);
 layer(.398,.14,-.33,.398,.14,-.105,1);
 layer(.398,.14,-.105,.416,.14,-.06,2);
 layer(.416,.14,-.06,.416,.14,-.035,0);
 layer(.416,.14,-.035,.372,.11,0,0);

 layer(.372,.11,0,.002,.001,.002,0);
 const count=data.length/7;
 const sphere=new Mesh();sphere.sphere(0,0,0,.409,C.gold);
 for(let i=0;i<sphere.a.length;i+=10)data.push(...sphere.a.slice(i,i+6),4);
 const endBall=data.length/7;
 // Machined plate with a double bevel, dark lower lip and studio floor.
 layer(4.72,.33,-1.86,4.86,.37,-1.72,5);
 layer(4.86,.37,-1.72,4.86,.37,-.88,5);
 layer(4.86,.37,-.88,4.79,.32,-.81,5);
 layer(4.79,.32,-.81,.001,.0005,-.81,5);
 face([-150,-1.88,-150],[-150,-1.88,150],[150,-1.88,150],[150,-1.88,-150],6);
 const endBase=data.length/7;
 layer(.32,.319,-.81,.32,.319,-.76,3);
 layer(.32,.319,-.76,.285,.284,-.735,1);
 layer(.285,.284,-.735,.232,.231,-.735,3);
 const endSocket=data.length/7;
 layer(.075,.074,-.81,.075,.074,-.792,1);
 layer(.075,.074,-.792,.036,.035,-.792,1);
 layer(.036,.035,-.792,.001,.0005,-.792,3);
 const end=data.length/7;
 // Prototype geometry, in pitches of the underlying 9 × 9 simulation.
 const parts={};
 function part(name,build){
  const start=data.length/7,m=new Mesh();
  build(m);
  for(let i=0;i<m.a.length;i+=10)data.push(...m.a.slice(i,i+6),m.a[i+9]);
  parts[name]=[start,data.length/7-start];
 }
 const metal=1,black=3,blue=7,white=8;
 part('frame',m=>{
  const box=(...v)=>m.box(...v,C.black,black),rod=(a,b,r,k)=>m.rod(a,b,r,C.black,k);
  m.box(0,-2.88,1.41,2.38,.1,1.06,C.teal,0);
  box(0,-2.77,1.41,.68,.13,.66);
  for(const side of [-1,1])for(let j=-8;j<=8;j++)
   m.box(j*.131,-2.84,1.41+side*.44,.048,.26,.056,C.silver,1);
  for(let k=0;k<3;k++){
   const a=[-4.34,-4.18+k*.12,1.8],b=[-.94,-3.15+k*.12,1.68];
   rod(a,b,.055,9+k);rod(b,[.92,b[1],1.68],.055,9+k);
   rod([.92,b[1],1.68],[4.34,a[1],1.8],.055,9+k);
  }
  box(0,-4.82,0,10,.45,10);
  for(const i of [-1,1]){
   box(i*4.78,-.27,0,.3,.35,9.45);
   for(const j of [-1,1]){
    const x=i*4.76,z=j*4.76;
    box(x,-2.31,z,.48,4.66,.48);
    rod([x,.02,z],[x,.09,z],.17,metal);rod([x,.09,z],[x,.1,z],.075,black);
    rod([x,-5,z],[x,-5.24,z],.24,black);
    for(const y of [-.55,-4.3])rod([x,y,z+j*.23],[x,y,z+j*.31],.105,metal);
   }
   for(const z of [-4.55,0]){
    rod([i*4.78,-4.6,z],[i*4.78,-.4,z+4.55],.18,black);
    rod([i*4.78,-.4,z],[i*4.78,-4.6,z+4.55],.18,black);
   }
  }
  for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
   const x=i*3,z=j*3;
   box(x,-4.48,z,1.94,.24,1.35);
   m.box(x,-3.82,z,1.38,1.16,1,C.blue,blue);
   m.box(x,-3.44,z,1.75,.12,1.08,C.blue,blue);
   rod([x,-3.65,z+.46],[x,-3.65,z+.68],.3,blue);
   for(const s of [-1,1])rod([x+s*.78,-4.38,z],[x+s*.78,-3.31,z],.068,metal);
   for(let k=0;k<3;k++){
    const a=[x+.65,-3.92+k*.095,z],b=[x+1.09,-4.37+k*.095,z+.2];
    rod(a,b,.044,9+k);rod(b,[x+1.09,b[1],z-1.55],.044,9+k);
   }
  }
 });
 part('shield',m=>{
  m.box(0,-2.38,5,9.08,4.18,.04,C.white,12);
  for(const y of [-.29,-4.47])m.rod([-4.54,y,5],[4.54,y,5],.025,C.white,1);
  for(const x of [-4.54,4.54])m.rod([x,-4.47,5],[x,-.29,5],.025,C.white,1);
 });
 part('cap',m=>{
  layer(1.38,.19,-.36,1.47,.23,-.28,0);
  layer(1.47,.23,-.28,1.47,.23,-.064,0);
  layer(1.47,.23,-.064,1.42,.2,-.01,2);
  layer(1.42,.2,-.01,1.38,.19,0,0);
  layer(1.38,.19,0,.001,.0005,0,0);
  m.box(0,-.36,0,2.74,.04,2.74,C.black,3);
 });
 part('slider',m=>{
  m.box(0,-.54,0,1.36,.32,1.4,C.black,3);
  m.box(0,-1.39,.52,.38,1.46,.34,C.silver,1);
  m.rod([0,-2,.5],[0,-2,.98],.128,C.silver,1);
 });
 part('link',m=>m.rod([0,0,0],[2.12,0,0],.065,C.silver,1));
 part('horn',m=>{
  m.rod([0,0,0],[.77,0,0],.12,C.white,white);
  for(const x of [0,.77]){
   m.rod([x,0,-.13],[x,0,.13],x?.15:.22,C.white,white);
   m.rod([x,0,.13],[x,0,.17],.085,C.silver,1);
  }
 });
 part('orange',m=>{
  m.sphere(0,0,0,1.03,C.gold);
  for(let i=9;i<m.a.length;i+=10)m.a[i]=4;
 });
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
 for(const [name,num,off] of [['pos',3,0],['nor',3,12],['kind',1,24]]){
  const j=gl.getAttribLocation(pr,name);gl.enableVertexAttribArray(j);gl.vertexAttribPointer(j,num,gl.FLOAT,false,28,off);
 }
 return {gl,u,count,ballCount:endBall-count,endBall,endBase,endSocket,end,parts};
}
let exploded=false,prototypePlant;
const capRoute=[[1,0],[0,1],[-1,-1],[1,1],[-1,0]];
function activePlant(){return flying&&titanium?prototypePlant:twin;}
function startPrototype(){
 prototypePlant=TitaniumControl.attach(new Twin({size:3,start:[-1,0],target:capRoute[0]}));
 waypoint=routeStart=0;autoRoute=true;
}
function drawPrototype(heights){
 const {gl,u,parts}=flightGL;
 function draw(name,x=0,y=0,z=0,angle=0){
  gl.uniform1f(u.angle,angle);gl.uniform3f(u.offset,x,y,z);
  gl.drawArrays(gl.TRIANGLES,...parts[name]);
 }
 draw('frame');
 heights.forEach((h,i)=>{
  const x=(i%3-1)*3,z=(Math.floor(i/3)-1)*3,lift=h*1.2;
  gl.uniform1f(u.fault,prototypePlant.diagnosed.has(i)?1:0);
  draw('cap',x,lift+(exploded?1.7:0),z);
  draw('slider',x,lift,z);
  // Two rigid links meet at the elbow between the motor and the vertical slide.
  const span=1.65+lift,angle=Math.asin((span*span+.77**2-2.12**2)/(2*span*.77));
  draw('horn',x,-3.65,z+.8,angle);
  draw('link',x,lift-2,z+.8,Math.atan2(.77*Math.sin(angle)-span,.77*Math.cos(angle)));
 });
 if(!exploded){
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
  gl.depthMask(false);draw('shield');gl.depthMask(true);gl.disable(gl.BLEND);
 }
}
function drawNight(){
 const {gl,u,count,ballCount}=flightGL,ratio=Math.min(1.65,devicePixelRatio||1);
 const w=Math.max(1,Math.round(flightCanvas.clientWidth*ratio)),h=Math.max(1,Math.round(flightCanvas.clientHeight*ratio));
 if(flightCanvas.width!==w||flightCanvas.height!==h){flightCanvas.width=w;flightCanvas.height=h;}
 const d=flightDist*Math.max(1,(titanium?1.03:.78)*h/w),a=flightYaw,b=flightPitch;
 const eye=[d*Math.sin(a)*Math.cos(b),d*Math.sin(b),d*Math.cos(a)*Math.cos(b)];
 const twin=activePlant(),proto=titanium,heights=proto?twin.cells.map(c=>c.h):null;
 // One prototype pitch spans three scene units. Telemetry stays in physical units.
 const bx=proto?3*twin.x:twin.x,by=proto?3*twin.y:twin.y;
 const lift=proto?Math.max(...heights.map((h,i)=>{
  const gap=Math.hypot(Math.max(0,Math.abs(bx-(i%3-1)*3)-1.47),Math.max(0,Math.abs(by-(Math.floor(i/3)-1)*3)-1.47));
  return gap>1.03?-1:h*1.2+Math.sqrt(1.03**2-gap*gap);
 })):0;
 const ball=proto?[bx,lift+(exploded?1.7:0),by]:[twin.x,1.2*twin.field(twin.x,twin.y).h+.414,twin.y];
 const focus=follow?[bx,ball[1]-.34,by]:proto?[0,exploded?-.55:-1.28,0]:[0,.52,0];
 const vp=camera(eye,w/h);
 for(let j=0;j<16;j+=4){vp[j]+=(titanium?0:w>h?.115:0)*vp[j+3];vp[j+1]+=(proto?.11:titanium?.14:w>h?.005:-.2)*vp[j+3];}
 gl.uniform1f(u.ti,titanium?1:0);
 if(titanium)gl.clearColor(.055,.077,.103,1);else gl.clearColor(.006,.023,.039,1);
 gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 gl.uniformMatrix4fv(u.vp,false,vp);gl.uniform3fv(u.focus,focus);gl.uniform3fv(u.eye,eye.map((x,i)=>x+focus[i]));gl.uniform3fv(u.ball,ball);
 if(titanium){
  gl.uniform1f(u.angle,0);gl.uniform1f(u.fault,0);
  gl.uniform3f(u.offset,0,-3.37,0);gl.drawArrays(gl.TRIANGLES,flightGL.endBase-6,6);
  drawPrototype(heights);
  drawElevation();
 }
 if(!proto)for(const c of twin.cells){
  gl.uniform3f(u.offset,c.x,c.h*1.2,c.y);gl.uniform1f(u.fault,twin.diagnosed.has(c.id)?1:0);gl.drawArrays(gl.TRIANGLES,0,count);
 }
 gl.uniform3fv(u.offset,ball);if(proto)gl.drawArrays(gl.TRIANGLES,...flightGL.parts.orange);else gl.drawArrays(gl.TRIANGLES,count,ballCount);
 // Pin a label to a visible actuator using the actual view-projection matrix.
 let best=null;
 for(const c of twin.cells){
  const x=c.x-focus[0],y=c.h*1.2-focus[1],z=c.y-focus[2];
  const project=k=>vp[k]*x+vp[k+4]*y+vp[k+8]*z+vp[k+12];
  const depth=project(3);if(depth<=0)continue;
  const px=.5+.5*project(0)/depth,py=.5-.5*project(1)/depth;
  const score=Math.hypot(px-.72,py-.635);
  if(!best||score<best.score)best={px,py,score,c};
 }
 const tag=$('nfPin');tag.hidden=titanium||!best||best.score>.115||w<h;
 if(!tag.hidden){
  tag.style.left=best.px*100+'%';tag.style.top=best.py*100+'%';
  tag.textContent='TILE '+(best.c.id+1)+'  /  '+(best.c.h*8).toFixed(2)+' mm';
 }
 const g=mapCanvas.getContext('2d'),pitch=360/twin.size,half=pitch/2-3,xy=x=>180+pitch*x;
 g.clearRect(0,0,360,360);
 for(const c of twin.cells){
  g.strokeStyle=twin.diagnosed?.has(c.id)?'#ff6645':'#3e5969';g.lineWidth=2;
  g.fillStyle='rgba(22,146,185,'+c.h*.34+')';g.beginPath();g.roundRect(xy(c.x)-half,xy(c.y)-half,2*half,2*half,8);g.fill();g.stroke();
 }
 g.strokeStyle='#51e5ff';g.lineWidth=4;g.beginPath();
 for(const [x,y] of twin.trace.slice(-90))g.lineTo(xy(x),xy(y));g.stroke();
 g.strokeStyle='white';g.beginPath();g.arc(xy(twin.tx),xy(twin.ty),14,0,Math.PI*2);g.stroke();
 if(titanium&&twin.forecast){
  g.strokeStyle='#66ffe5';g.lineWidth=3;g.beginPath();
  g.arc(xy(twin.forecast.x),xy(twin.forecast.y),17,0,Math.PI*2);g.stroke();
 }
 g.fillStyle='#ffac31';g.beginPath();g.arc(xy(twin.x),xy(twin.y),10,0,Math.PI*2);g.fill();
 for(const [key,v] of Object.entries({nfX:twin.x,nfY:twin.y,nfV:twin.speed,nfE:twin.error}))$(key).textContent=(40*v).toFixed(1);
 $('nfStatus').textContent=(playing?(titanium?'Transport':twin.steps<200?'Initial sensor scan':twin.stage):'Paused')+'  /  '+twin.time.toFixed(1)+' s';
 $('nfPlay').textContent=playing?'Ⅱ':'▶';$('nfPlay').setAttribute('aria-label',playing?'Pause':'Resume');
 $('tourRoute').setAttribute('aria-pressed',String(autoRoute));$('nfCam').textContent=follow?'Overview':'Follow';
}
function drawElevation(){
 const twin=prototypePlant;
 $('tiSplit').textContent=exploded?'Assemble':'Explode';
 $('tiSplit').setAttribute('aria-pressed',String(exploded));
 $('tiName').textContent=exploded?'Exploded view':'Servo assembly';
 $('tiMode').textContent='3 × 3 · Predictive control';
 const f=twin.forecast;
 $('tiAhead').textContent=f?[f.x,f.y].map(v=>(v*40).toFixed(1)).join(' / ')+' mm':'Initializing';
 const id=[...twin.diagnosed][0],jam=twin.cells.some(c=>c.bad);
 $('tiJam').textContent=jam?'Release':'Jam';
 $('tiServo').disabled=jam;
 const status=id===undefined?(jam?'Testing response':'9 available'):'S'+(id+1)+' locked · '+(twin.hold>=.5?'At target':'Compensating');
 if($('tiHealth').textContent!==status)$('tiHealth').textContent=status;
 $('tiLive').textContent=playing?'Running':'Paused';
 $('tiPath').textContent=autoRoute?'Auto · '+(waypoint+1)+' / 5':'Manual';
 const g=$('elevation').getContext('2d'),row=clamp(Math.round(twin.y)+1,0,2);
 $('rowNumber').textContent='Row '+(row+1);
 g.clearRect(0,0,540,148);
 for(let i=0;i<3;i++){
  const c=twin.cells[row*3+i],x=90+i*180,y=101-c.h*91;
  const chrome=g.createLinearGradient(x-11,0,x+11,0);
  ['#40474b','#fff','#929a9d','#34383d'].forEach((v,j)=>chrome.addColorStop(j/3,v));
  g.fillStyle=chrome;g.fillRect(x-11,y,22,138-y);
  g.fillStyle='#108e88';g.beginPath();g.roundRect(x-78,y,156,17,6);g.fill();
 }
 g.fillStyle='#101519';g.fillRect(0,132,540,16);
}
function setFlight(on,metal=false){
 if(on===flying)return;
 if(on&&!flightGL){try{flightGL=initFlight();}catch(e){alert(e.message);return;}}
 if(on){
  titanium=metal;follow=!metal;flightPitch=.32;flightDist=5.9;flightYaw=.48;if(metal){startPrototype();tiHome();}
  $('mapTitle').textContent=metal?'Overhead · 3 × 3':'Overhead · 9 × 9';
  document.querySelector('.nf-note').textContent='Drag to orbit · Click map to steer · Simulated position · Vertical travel amplified '+(metal?'2×':'6×');
  const mini=mapCanvas.parentElement;
  if(metal){$('tiPanel').append(mini);$('tiStats').append(document.querySelector('.nf-data'));autoRoute=true;}
  else {$('night').append(mini,document.querySelector('.nf-data'));}
  $('night').classList.toggle('titanium',metal);
  $('finish').textContent=metal?'Titanium · Simulation':'Night Flight · Simulation';
 }
 flying=on;document.body.classList.toggle('flying',on);lastRender=-Infinity;
 if(on){$('nfExit').focus();drawNight();}
 else{autoRoute=false;$('launchNight').focus({preventScroll:true});metrics();}
}
function advanceRoute(delta){
 const twin=activePlant(),points=titanium?capRoute:route;
 waypoint=(waypoint+delta+points.length)%points.length;twin.setTarget(...points[waypoint]);routeStart=twin.time;
}
$('launchTi').onclick=()=>setFlight(true,true);
$('launchNight').onclick=()=>setFlight(true);
$('nfExit').onclick=()=>{setFlight(false);if(['#night','#titanium'].includes(location.hash))location.hash='';};
$('nfRestart').onclick=()=>{if(titanium)startPrototype();else fresh();waypoint=0;routeStart=0;playing=true;};
$('nfPlay').onclick=()=>playing=!playing;
$('nfNext').onclick=()=>advanceRoute(1);$('nfPrev').onclick=()=>advanceRoute(-1);
$('tourRoute').onclick=()=>{autoRoute=!autoRoute;if(autoRoute)advanceRoute(1);};
$('nfCam').onclick=()=>{if(titanium&&follow)return tiHome();follow=!follow;flightDist=follow?5.9:titanium?14.6:14;flightPitch=follow?.32:titanium?.57:.79;flightYaw=.48;};
mapCanvas.onclick=e=>{
 const r=mapCanvas.getBoundingClientRect();autoRoute=false;
 const twin=activePlant(),coord=f=>clamp(Math.floor(twin.size*f)-twin.r,-twin.r,twin.r);
 twin.setTarget(coord((e.clientX-r.left)/r.width),coord((e.clientY-r.top)/r.height));
};
flightCanvas.onpointerdown=e=>{flightCanvas.setPointerCapture(e.pointerId);flightDrag=[e.clientX,e.clientY,flightYaw,flightPitch];};
flightCanvas.onpointermove=e=>{if(flightDrag){flightYaw=flightDrag[2]+.007*(e.clientX-flightDrag[0]);flightPitch=clamp(flightDrag[3]+.006*(e.clientY-flightDrag[1]),.15,1.48);}};
flightCanvas.onpointerup=flightCanvas.onpointercancel=()=>flightDrag=null;
flightCanvas.onwheel=e=>{e.preventDefault();flightDist=clamp(flightDist*Math.exp(e.deltaY*.001),3,20);};
document.addEventListener('keydown',e=>{if(flying&&e.key==='Escape'&&!$('tiResults').open)$('nfExit').click();});
function tiHome(){
 follow=false;flightYaw=-.49;flightPitch=exploded?.26:.41;
 flightDist=exploded?18.8:16.8;
}
$('tiSplit').onclick=()=>{exploded=!exploded;tiHome();};
$('tiHome').onclick=tiHome;
$('tiMenu').onclick=()=>{
 const closed=$('night').classList.toggle('fold');
 $('tiMenu').setAttribute('aria-expanded',String(!closed));
};
function placeControls(){
 if(innerWidth<=900)$('tiPanel').prepend($('tiCard'));
 else $('night').append($('tiCard'));
}
window.addEventListener('resize',placeControls);placeControls();
for(let i=0;i<9;i++)$('tiServo').add(new Option('Servo '+(i+1),i));
$('tiServo').value='4';
$('tiJam').onclick=()=>{
 const t=prototypePlant,c=t.cells[Number($('tiServo').value)];
 c.bad=!c.bad;t.hold=0;t.arrived=null;t.strikes.fill(0);t.diagnosed.clear();
 if(!c.bad)t.resetObserver();
};
const results=/*CONTROL*/null;
$('tiReport').onclick=()=>{
 const pct=(a,n)=>(100*a/n).toFixed(1)+'%';
 const rows=['healthy','jam','all'].map((k,i)=>{
  const r=results[k];return '<tr><td>'+['Healthy','One jam','Overall'][i]+' ('+r.n+')</td><td>'+pct(r.base.success,r.n)+'</td><td>'+pct(r.new.success,r.n)+'</td></tr>';
 });
 const r=results.all;
 $('tiNumbers').innerHTML='<p>Fixed test set · 10 seconds per run. Success requires staying within 5 mm at under 5 mm/s for the last half second.</p><table><tr><th>Cases</th><th>Original</th><th>Predictive</th></tr>'+rows.join('')+
 '<tr><td>Mean final error</td><td>'+r.base.finalMM.toFixed(2)+' mm</td><td>'+r.new.finalMM.toFixed(2)+' mm</td></tr><tr><td>Total travel per run</td><td>'+r.base.travelMM.toFixed(1)+' mm</td><td>'+r.new.travelMM.toFixed(1)+' mm</td></tr></table><p>Detected '+r.new.detected+' of 750 jams. Mean detection delay '+r.new.detectS.toFixed(2)+' s. Simulated feedback only. Physical performance is untested.</p>';
 $('tiResults').showModal();
};
$('tiClose').onclick=()=>$('tiResults').close();
if(innerWidth<=900)$('tiMenu').click();
if(location.hash==='#titanium'){autoRoute=true;setFlight(true,true);}
if(location.hash==='#night'){autoRoute=true;setFlight(true);}
