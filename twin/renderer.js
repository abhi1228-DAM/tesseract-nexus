'use strict';
// Small WebGL renderer with true perspective, depth testing, directional lighting,
// procedural brushed metal, orbit camera and geometry derived from the CAD study.
const V={
 sub:(a,b)=>a.map((v,i)=>v-b[i]),dot:(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),
 cross:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],
 norm:a=>{let l=Math.hypot(...a)||1;return a.map(v=>v/l)}
};
function multiply(a,b){let c=new Float32Array(16);for(let i=0;i<4;i++)for(let j=0;j<4;j++)for(let k=0;k<4;k++)c[i*4+j]+=a[k*4+j]*b[i*4+k];return c;}
function camera(eye,aspect){
 const z=V.norm(eye),x=V.norm(V.cross([0,1,0],z)),y=V.cross(z,x);
 const view=[x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-V.dot(x,eye),-V.dot(y,eye),-V.dot(z,eye),1];
 const f=1/Math.tan(.46),near=.05,far=300;
 return multiply([f/aspect,0,0,0,0,f,0,0,0,0,(far+near)/(near-far),-1,0,0,2*far*near/(near-far),0],view);
}
const C={
 teal:[.12,.61,.59],silver:[.54,.65,.68], dark:[.09,.14,.19],blue:[.10,.24,.40],
 black:[.06,.09,.12],ivory:[.76,.78,.73],gold:[.93,.58,.20],fault:[.82,.19,.20],
 cyan:[.13,.94,.82],wire:[.15,.33,.33],floor:[.11,.15,.19],white:[.90,.96,1]
};
class Mesh {
 constructor(){this.a=[];}
 triangle(a,b,c,n,color,m=0){for(let p of [a,b,c])this.a.push(...p,...n,...color,m);}
 quad(a,b,c,d,color,m=0){let n=V.norm(V.cross(V.sub(b,a),V.sub(c,a)));this.triangle(a,b,c,n,color,m);this.triangle(a,c,d,n,color,m);}
 box(x,y,z,w,h,d,c,m=.15){
  const a=[x-w/2,y-h/2,z-d/2],b=[x+w/2,y-h/2,z-d/2],e=[x-w/2,y+h/2,z-d/2],f=[x+w/2,y+h/2,z-d/2],
  g=[x-w/2,y+h/2,z+d/2],j=[x+w/2,y+h/2,z+d/2],k=[x-w/2,y-h/2,z+d/2],l=[x+w/2,y-h/2,z+d/2];
  this.quad(e,g,j,f,c,m);this.quad(a,b,l,k,c,m);this.quad(k,l,j,g,c,m);this.quad(b,a,e,f,c,m);this.quad(a,k,g,e,c,m);this.quad(l,b,f,j,c,m);
 }
 rod(a,b,r,color,m=.5,segments=10){
  const u=V.norm(V.sub(b,a)),p=V.norm(V.cross(u,Math.abs(u[1])>.95?[1,0,0]:[0,1,0])),q=V.cross(u,p);
  function pt(origin,t){return origin.map((v,i)=>v+r*(p[i]*Math.cos(t)+q[i]*Math.sin(t)));}
  for(let i=0;i<segments;i++){let t=i*2*Math.PI/segments,s=(i+1)*2*Math.PI/segments,A=pt(a,t),B=pt(a,s),D=pt(b,t),E=pt(b,s);
   this.quad(A,B,E,D,color,m);this.triangle(a,B,A,u.map(v=>-v),color,m);this.triangle(b,D,E,u,color,m);}
 }
 sphere(x,y,z,r,c){
  let p=(u,v)=>[Math.sin(u)*Math.cos(v),Math.cos(u),Math.sin(u)*Math.sin(v)];
  let put=n=>this.a.push(x+r*n[0],y+r*n[1],z+r*n[2],...n,...c,.65);
  for(let i=0;i<16;i++)for(let j=0;j<28;j++){
   let u=i*Math.PI/16,v=2*j*Math.PI/28,U=(i+1)*Math.PI/16,W=2*(j+1)*Math.PI/28;
   for(let n of [p(u,v),p(U,v),p(U,W),p(u,v),p(U,W),p(u,W)])put(n);
  }
 }
 ring(x,y,z,r,color,width=.022){for(let i=0;i<48;i++){let a=i*Math.PI/24,b=(i+1)*Math.PI/24;
   const p=(t,s)=>[x+s*Math.cos(t),y,z+s*Math.sin(t)];
   this.quad(p(a,r-width),p(b,r-width),p(b,r),p(a,r),color,.1);}
 }
}
class Renderer {
 constructor(canvas,appearance='default'){
  this.workstation=appearance==='workstation';this.canvas=canvas;let gl=this.gl=canvas.getContext('webgl',{antialias:true,alpha:false});
  if(!gl)throw Error('WebGL is unavailable');
  function shader(type,src){let s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
  const vs=`attribute vec3 pos,nor,col; attribute float metal;uniform mat4 vp;
 varying vec3 p,n,c;varying float m;void main(){p=pos;n=nor;c=col;m=metal;gl_Position=vp*vec4(pos,1.);}`;
  const fs=`precision mediump float;
 varying vec3 p,n,c;varying float m;uniform vec3 eye;uniform float studio;
 void main(){vec3 N=normalize(n);vec3 L=normalize(vec3(-.55,1.,.38));vec3 B=normalize(vec3(.8,.45,-.8));vec3 H=normalize(L+normalize(eye-p));
 float d=max(dot(N,L),0.);float b=max(dot(N,B),0.);
 float s=pow(max(dot(N,H),0.),mix(28.,84.,min(m,1.)));
 vec3 base=c;if(m>1.5){vec2 g=abs(fract(p.xz+.5)-.5);float line=step(.47,max(g.x,g.y));base=mix(base,vec3(.22,.30,.34),line*.4);}
 vec3 color=base*(.45+.62*d+.18*b)+vec3(1.,.96,.87)*s*(.18+.6*min(m,1.));
 if(studio>.5&&m>1.5){float vignette=smoothstep(4.,23.,length(p.xz));float shadow=(1.-smoothstep(4.5,7.2,max(abs(p.x),abs(p.z))))*.44;color=mix(vec3(.16,.175,.174)*(1.-shadow),vec3(.068,.075,.075),vignette);}
 float fog=smoothstep(14.,60.,length(eye-p));vec3 fogColor=studio>.5?vec3(.085,.093,.092):vec3(.065,.095,.125);gl_FragColor=vec4(mix(color,fogColor,fog*.65),1.);}`;
  let pr=gl.createProgram();gl.attachShader(pr,shader(gl.VERTEX_SHADER,vs));gl.attachShader(pr,shader(gl.FRAGMENT_SHADER,fs));gl.linkProgram(pr);
  if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pr));this.pr=pr;
  gl.useProgram(pr);gl.uniform1f(gl.getUniformLocation(pr,'studio'),this.workstation?1:0);this.buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.buf);
  for(let [name,n,off] of [['pos',3,0],['nor',3,12],['col',3,24],['metal',1,36]]){
   let i=gl.getAttribLocation(pr,name);gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,40,off);}
  this.vpLoc=gl.getUniformLocation(pr,'vp');this.eyeLoc=gl.getUniformLocation(pr,'eye');
  this.yaw=.70;this.pitch=.68;this.zoom=1;this.hits=[];
  gl.enable(gl.DEPTH_TEST);this.workstation?gl.clearColor(.065,.071,.071,1):gl.clearColor(.055,.083,.112,1);
 }
 draw(t,shape,view='assembled',grid=true){
  const gl=this.gl,canvas=this.canvas,ratio=Math.min(devicePixelRatio||1,1.5),w=Math.max(1,Math.round(canvas.clientWidth*ratio)),h=Math.max(1,Math.round(canvas.clientHeight*ratio));
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
  const field=view==='field',side=t.size+.45,dist=(t.size*1.55+4)*this.zoom*Math.max(1,1.15/(w/h));
  const eye=[Math.sin(this.yaw)*Math.cos(this.pitch)*dist,Math.sin(this.pitch)*dist,Math.cos(this.yaw)*Math.cos(this.pitch)*dist];
  this.vp=camera(eye,w/h);if(this.workstation){const shift=field?.13:view==='exploded'?.015:.12;for(let j=0;j<16;j+=4)this.vp[j+1]+=shift*this.vp[j+3];}gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.uniformMatrix4fv(this.vpLoc,false,this.vp);gl.uniform3fv(this.eyeLoc,eye);
  const m=new Mesh(),Y=mm=>mm/40-.92,industrial=this.workstation;
  m.box(0,Y(-3),0,120,.02,120,C.floor,grid?2:0);
  m.box(0,Y(1.5),0,side,3/40,side,industrial?[.15,.17,.18]:C.dark,.5);
  if(industrial){
   // Representative base enclosure and hardware finish; visual only.
   m.box(0,Y(-.8),0,side+.13,.13,side+.13,[.21,.23,.24],.75);
   for(let i of [-1,1]){m.box(i*(side/2-.02),Y(3.5),0,.035,.055,side-.24,[.45,.56,.24],.2);m.box(0,Y(3.5),i*(side/2-.02),side-.24,.055,.035,[.45,.56,.24],.2);}
  }
  if(field){
   for(const sign of [-1,1]){
    m.box(0,-.82,sign*4.73,9.42,.12,.04,[.39,.81,.69]);
    m.box(sign*4.73,-.82,0,.04,.12,9.42,[.39,.81,.69]);
   }
   for(const radius of [6.9,7.05,8.6])m.ring(0,-.975,0,radius,[.25,.39,.38],.018);
   for(let k=0;k<60;k++){
    const a=k*Math.PI/30;
    m.box(Math.cos(a)*7.26,-.97,Math.sin(a)*7.26,.045,.02,.045,k%5?[.34,.45,.46]:[.65,.93,.55]);
   }
  }
  // Rail frame and supporting posts.
  for(let i of [-1,1]){m.box(i*(side/2-.07),Y(25),0,.14,1.1,side,C.dark,.4);
   for(let j of [-1,1]){m.rod([i*(side/2-.12),Y(3),j*(side/2-.12)],[i*(side/2-.12),Y(50),j*(side/2-.12)],.075,C.silver,.72);
    m.rod([i*(side/2-.12),Y(50),j*(side/2-.12)],[i*(side/2-.12),Y(52),j*(side/2-.12)],.055,C.ivory,.7);}}
  if(view==='assembled'||view==='signals'){
   // Horizontal guide bars between tiles with openings represented by gaps.
   for(let k=0;k<=t.size;k++){let z=k-t.size/2;m.box(0,Y(54.5),z,side,.225,.08,C.silver,.45);m.box(z,Y(54.5),0,.08,.225,side,C.silver,.45);}
  }
  this.hits=[];
  for(const c of t.cells){
   let x=c.x,z=c.y,a=linkage(c.h),lift=view==='exploded'?.85:0,top=Y(a.pivotZ+32)+lift;
   if(field){
    const h=c.h,y=.03+1.6*h;
    const rgb=c.bad?[1,.27,.17]:[.09+.73*h*h,.34+.61*h,.48+.35*Math.sin(h*3.9)];
    m.box(x,(y-.95)/2,z,.91,y+.65,.91,[.12,.17,.20],.8);
    m.box(x,y-.15,z,.9,.10,.9,rgb,.25);
    m.box(x,y-.077,z,.94,.086,.94,[.26,.34,.36],.65);
    m.box(x,y-.02,z,.89,.04,.89,rgb,.44);
    if(c.id===t.selected){m.ring(x,y+.025,z,.34,[1,1,.93],.045);m.ring(x,y+.026,z,.125,[1,1,.93],.125);}
    this.hits.push({id:c.id,point:[x,y,z]});continue;
   }
   let cap=c.bad?C.fault:view==='signals'?C.teal.map((v,i)=>v*(.4+.8*c.flash)+.12*c.flash):industrial?[.48,.53,.54].map(v=>v*(.88+.23*c.h)):C.teal.map(v=>v*(.78+.3*c.h));
   if(industrial&&view==='signals'&&!c.bad)cap=[.40,.62,.22].map(v=>v*(.55+.85*c.flash));
   // Generic servo block, shaft, crank and exact 20 mm linkage.
   m.box(x-.1375,Y(16),z+.25,.575,.65,.30,industrial?[.12,.14,.15]:C.blue,.32);
   m.box(x-.138,Y(6),z+.25,.67,.09,.36,C.black,.22);
   m.rod([x-.2,Y(21),z+.1],[x-.2,Y(21),z-.12],.075,C.silver,.7);
   m.rod([x-.2,Y(21),z-.02],[x+a.x/40,Y(a.tipZ),z-.02],.044,C.ivory,.1);
   m.rod([x+a.x/40,Y(a.tipZ),z-.09],[x,Y(a.pivotZ),z-.09],.033,C.silver,.72);
   m.rod([x,Y(a.pivotZ),z-.13],[x,Y(a.pivotZ),z+.04],.035,C.gold,.6);
   m.box(x,Y(a.pivotZ+12.5),z,.175,31/40,.175,C.silver,.72);
   if(view==='exploded')m.rod([x,Y(a.pivotZ+27),z],[x,top-.10,z],.009,C.wire,0);
   m.box(x,industrial?top-.082:top-.055,z,.90,.11,.90,industrial?cap.map(v=>v*.70):cap,.38);
   m.box(x,top-.013,z,.86,.026,.86,cap.map(v=>v*1.08),industrial?.66:.33);
   if(c.flash>.22&&view==='signals')m.box(x,top+.006,z,.10,.012,.10,C.cyan,.1);
   if(c.bad)m.box(x,top+.008,z,.15,.016,.09,C.gold,.1);
   this.hits.push({id:c.id,point:[x,top+.02,z]});
  }
  if(shape==='transport'&&view!=='exploded'){
   const base=(x,z)=>Y(LOW+STROKE_MM*t.field(x,z).h+32);
   m.ring(t.tx,base(t.tx,t.ty)+.08,t.ty,.36,industrial?[.68,.95,.35]:C.white,.035);
   let route=[[t.x,t.y],...t.goals];
   if(view==='signals'||t.mode==='adaptive')for(let i=1;i<route.length;i++){
    const [x,z]=route[i-1],[a,b]=route[i];let n=Math.ceil(hypot(a-x,b-z)*3);
    for(let j=0;j<n;j++){let f=j/n,px=x+(a-x)*f,pz=z+(b-z)*f;m.ring(px,base(px,pz)+.11,pz,.055,C.cyan,.018);}
   }
   for(let i=Math.max(0,t.trace.length-75);i<t.trace.length;i+=2){let [x,z]=t.trace[i];m.ring(x,base(x,z)+.09,z,.045,C.gold,.018);}
   const r=.41,by=base(t.x,t.y);
   m.ring(t.x,by+.015,t.y,.37,C.black,.065);m.sphere(t.x,by+r,t.y,r,C.gold);
  }
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(m.a),gl.DYNAMIC_DRAW);gl.drawArrays(gl.TRIANGLES,0,m.a.length/10);
 }
 pick(x,y){
  let best=null,d=Infinity,M=this.vp;
  if(!M)return null;
  for(const c of this.hits){let [a,b,z]=c.point,w=M[3]*a+M[7]*b+M[11]*z+M[15];if(w<=0)continue;
   let X=((M[0]*a+M[4]*b+M[8]*z+M[12])/w+1)*this.canvas.clientWidth/2,
   Y=(1-(M[1]*a+M[5]*b+M[9]*z+M[13])/w)*this.canvas.clientHeight/2;
   let e=hypot(X-x,Y-y);if(e<d){d=e;best=c.id;}}
  return d<Math.max(14,this.canvas.clientWidth/16)?best:null;
 }
}
