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
 uniform mat4 vp;uniform vec3 offset,focus;varying vec3 p,n;varying float mat;
 void main(){p=pos+offset;n=nor;mat=kind;gl_Position=vp*vec4(p-focus,1.);}`);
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
   c=vec3(.025,.66,.62)*(.47+.7*light)+vec3(.028,.08,.085)*N.y+fres*.19+shine*.36;
   c*=1.-.46*exp(-4.*distance(p.xz,ball.xz));
   if(fault>.5&&mat>1.)c=warm;
  }else if(mat<1.5)c=vec3(.93,.96,1.)*chrome;
  else if(mat<3.5||abs(mat-5.)<.1){
   c=vec3(.015,.019,.024)+vec3(.066,.071,.081)*light+fres*.093+.048*strip+.045*line;
   if(N.y>.9)c*=.58+.42*smoothstep(.18,.48,length(fract(p.xz+.5)-.5));
  }else if(mat>5.5){
   vec2 q=abs(p.xz)-4.7;
   float edge=length(max(q,vec2(0.)));
   c=vec3(.925,.922,.904)-.32*exp(-1.45*edge)-.18*exp(-.38*edge);
  }
  gl_FragColor=vec4(c,1.);return;
 }
 float fog=smoothstep(6.,16.,distance(eye,p));
 gl_FragColor=vec4(mix(c,vec3(.012,.041,.063),fog*.85),1.);
 }`);
 gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pr));
 gl.useProgram(pr);gl.enable(gl.DEPTH_TEST);gl.clearColor(.006,.023,.039,1);
 const u={};for(const key of ['vp','offset','focus','eye','ball','fault','ti'])u[key]=gl.getUniformLocation(pr,key);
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
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
 for(const [name,num,off] of [['pos',3,0],['nor',3,12],['kind',1,24]]){
  const j=gl.getAttribLocation(pr,name);gl.enableVertexAttribArray(j);gl.vertexAttribPointer(j,num,gl.FLOAT,false,28,off);
 }
 return {gl,u,count,ballCount:endBall-count,endBall,endBase,endSocket,end:data.length/7};
}
function drawNight(){
 const {gl,u,count,ballCount}=flightGL,ratio=Math.min(1.65,devicePixelRatio||1);
 const w=Math.max(1,Math.round(flightCanvas.clientWidth*ratio)),h=Math.max(1,Math.round(flightCanvas.clientHeight*ratio));
 if(flightCanvas.width!==w||flightCanvas.height!==h){flightCanvas.width=w;flightCanvas.height=h;}
 const d=flightDist*Math.max(1,(titanium?1.03:.78)*h/w),a=flightYaw,b=flightPitch;
 const eye=[d*Math.sin(a)*Math.cos(b),d*Math.sin(b),d*Math.cos(a)*Math.cos(b)];
 const ball=[twin.x,1.2*twin.field(twin.x,twin.y).h+.414,twin.y];
 const focus=follow?[twin.x,ball[1]-.34,twin.y]:[0,.52,0];
 const vp=camera(eye,w/h);
 for(let j=0;j<16;j+=4){vp[j]+=(titanium?0:w>h?.115:0)*vp[j+3];vp[j+1]+=(titanium?.21:w>h?.005:-.2)*vp[j+3];}
 gl.uniform1f(u.ti,titanium?1:0);
 if(titanium)gl.clearColor(.925,.922,.904,1);else gl.clearColor(.006,.023,.039,1);
 gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 gl.uniformMatrix4fv(u.vp,false,vp);gl.uniform3fv(u.focus,focus);gl.uniform3fv(u.eye,eye.map((x,i)=>x+focus[i]));gl.uniform3fv(u.ball,ball);
 if(titanium){
  const {endBall,endBase,endSocket,end}=flightGL;
  gl.uniform3f(u.offset,0,0,0);gl.drawArrays(gl.TRIANGLES,endBall,endBase-endBall);
  for(const c of twin.cells){
   gl.uniform3f(u.offset,c.x,0,c.y);gl.drawArrays(gl.TRIANGLES,endBase,endSocket-endBase);
  }
  for(const i of [-1,1])for(const j of [-1,1]){
   gl.uniform3f(u.offset,i*4.53,0,j*4.53);gl.drawArrays(gl.TRIANGLES,endSocket,end-endSocket);
  }
  drawElevation();
 }
 for(const c of twin.cells){
  gl.uniform3f(u.offset,c.x,c.h*1.2,c.y);gl.uniform1f(u.fault,twin.diagnosed.has(c.id)?1:0);gl.drawArrays(gl.TRIANGLES,0,count);
 }
 gl.uniform3fv(u.offset,ball);gl.drawArrays(gl.TRIANGLES,count,ballCount);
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
 const g=mapCanvas.getContext('2d'),xy=x=>180+40*x;
 g.clearRect(0,0,360,360);
 for(const c of twin.cells){
  g.strokeStyle=twin.diagnosed.has(c.id)?'#ff6645':'#3e5969';g.lineWidth=2;
  g.fillStyle='rgba(22,146,185,'+c.h*.34+')';g.beginPath();g.roundRect(xy(c.x)-17,xy(c.y)-17,34,34,5);g.fill();g.stroke();
 }
 g.strokeStyle='#51e5ff';g.lineWidth=4;g.beginPath();
 for(const [x,y] of twin.trace.slice(-90))g.lineTo(xy(x),xy(y));g.stroke();
 g.strokeStyle='white';g.beginPath();g.arc(xy(twin.tx),xy(twin.ty),14,0,Math.PI*2);g.stroke();
 g.fillStyle='#ffac31';g.beginPath();g.arc(xy(twin.x),xy(twin.y),10,0,Math.PI*2);g.fill();
 for(const [key,v] of Object.entries({nfX:twin.x,nfY:twin.y,nfV:twin.speed,nfE:twin.error}))$(key).textContent=(40*v).toFixed(1);
 $('nfStatus').textContent=(playing?(twin.steps<200?'Initial sensor scan':twin.stage):'Paused')+'  /  '+twin.time.toFixed(1)+' s';
 $('nfPlay').textContent=playing?'Ⅱ':'▶';$('nfPlay').setAttribute('aria-label',playing?'Pause':'Resume');
 $('tourRoute').setAttribute('aria-pressed',String(autoRoute));$('nfCam').textContent=follow?'Overview':'Follow';
}
function drawElevation(){
 const g=$('elevation').getContext('2d'),row=clamp(Math.round(twin.y)+4,0,8);
 $('rowNumber').textContent='Row '+(row+1);
 g.clearRect(0,0,540,148);
 for(let i=0;i<9;i++){
  const c=twin.cells[row*9+i],x=30+i*60,y=101-c.h*91;
  const chrome=g.createLinearGradient(x-11,0,x+11,0);
  ['#40474b','#fff','#929a9d','#34383d'].forEach((v,j)=>chrome.addColorStop(j/3,v));
  g.fillStyle=chrome;g.fillRect(x-11,y,22,138-y);
  g.fillStyle='#108e88';g.beginPath();g.roundRect(x-26,y,52,17,6);g.fill();
 }
 g.fillStyle='#101519';g.fillRect(0,132,540,16);
}
function setFlight(on,metal=false){
 if(on===flying)return;
 if(on&&!flightGL){try{flightGL=initFlight();}catch(e){alert(e.message);return;}}
 if(on){
  titanium=metal;follow=!metal;flightPitch=metal?.57:.32;flightDist=metal?14.6:5.9;flightYaw=metal?.58:.48;
  const mini=mapCanvas.parentElement;
  if(metal)$('tiPanel').append(mini);else $('night').append(mini);
  $('night').classList.toggle('titanium',metal);
  $('finish').textContent=metal?'Titanium · Simulation':'Night Flight · Simulation';
 }
 flying=on;document.body.classList.toggle('flying',on);lastRender=-Infinity;
 if(on){$('nfExit').focus();drawNight();}
 else{autoRoute=false;$('launchNight').focus({preventScroll:true});metrics();}
}
function advanceRoute(delta){
 waypoint=(waypoint+delta+route.length)%route.length;twin.setTarget(...route[waypoint]);routeStart=twin.time;
}
$('launchTi').onclick=()=>setFlight(true,true);
$('launchNight').onclick=()=>setFlight(true);
$('nfExit').onclick=()=>{setFlight(false);if(['#night','#titanium'].includes(location.hash))location.hash='';};
$('nfRestart').onclick=()=>{fresh();waypoint=0;routeStart=0;playing=true;};
$('nfPlay').onclick=()=>playing=!playing;
$('nfNext').onclick=()=>advanceRoute(1);$('nfPrev').onclick=()=>advanceRoute(-1);
$('tourRoute').onclick=()=>{autoRoute=!autoRoute;if(autoRoute)advanceRoute(1);};
$('nfCam').onclick=()=>{follow=!follow;flightDist=follow?5.9:titanium?14.6:14;flightPitch=follow?.32:titanium?.57:.79;flightYaw=.48;};
mapCanvas.onclick=e=>{
 const r=mapCanvas.getBoundingClientRect();autoRoute=false;
 twin.setTarget(Math.floor(9*(e.clientX-r.left)/r.width)-4,Math.floor(9*(e.clientY-r.top)/r.height)-4);
};
flightCanvas.onpointerdown=e=>{flightCanvas.setPointerCapture(e.pointerId);flightDrag=[e.clientX,e.clientY,flightYaw,flightPitch];};
flightCanvas.onpointermove=e=>{if(flightDrag){flightYaw=flightDrag[2]+.007*(e.clientX-flightDrag[0]);flightPitch=clamp(flightDrag[3]+.006*(e.clientY-flightDrag[1]),.15,1.48);}};
flightCanvas.onpointerup=flightCanvas.onpointercancel=()=>flightDrag=null;
flightCanvas.onwheel=e=>{e.preventDefault();flightDist=clamp(flightDist*Math.exp(e.deltaY*.001),3,20);};
document.addEventListener('keydown',e=>{if(flying&&e.key==='Escape')$('nfExit').click();});
if(location.hash==='#titanium'){autoRoute=true;setFlight(true,true);}
if(location.hash==='#night'){autoRoute=true;setFlight(true);}
