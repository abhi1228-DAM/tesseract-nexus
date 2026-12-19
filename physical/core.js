'use strict';
// V0.5 planar calibration. No hardware commands or network access.
const PH_LAYOUT=[[0,0],[1,0],[1,1],[0,1],[.5,0],[1,.5],[.5,1],[0,.5],[.5,.5]];
const phDist=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
function phSolve(A,b){
 const n=b.length,m=A.map((row,i)=>[...row,b[i]]);
 for(let j=0;j<n;j++){
  let k=j;for(let i=j+1;i<n;i++)if(Math.abs(m[i][j])>Math.abs(m[k][j]))k=i;
  if(Math.abs(m[k][j])<1e-9)throw Error('Degenerate point geometry');
  [m[j],m[k]]=[m[k],m[j]];const d=m[j][j];for(let c=j;c<=n;c++)m[j][c]/=d;
  for(let i=0;i<n;i++)if(i!==j){const t=m[i][j];for(let c=j;c<=n;c++)m[i][c]-=t*m[j][c];}
 }
 return m.map(r=>r[n]);
}
function phProject(h,x,y){
 const d=h[6]*x+h[7]*y+1;if(Math.abs(d)<1e-8)return null;
 const p=[(h[0]*x+h[1]*y+h[2])/d,(h[3]*x+h[4]*y+h[5])/d];
 return p.every(Number.isFinite)?p:null;
}
function phCalibrate(clicks,w,h,width,height){
 if(![w,h,width,height].every(x=>Number.isFinite(x)&&x>0)||width<32||height<32||clicks.length!==9)throw Error('Nine valid landmarks required');
 if(clicks.some(p=>p.length!==2||!p.every(Number.isFinite)||p[0]<0||p[0]>=width||p[1]<0||p[1]>=height))throw Error('Landmark outside image');
 // Reject folded, nearly collinear, reversed-order or tiny corner configurations.
 const fit=clicks.slice(0,4),cross=[];
 for(let i=0;i<4;i++){const a=fit[i],b=fit[(i+1)%4],c=fit[(i+2)%4];cross.push((b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]));}
 if(!cross.every(v=>v>width*height*.005)&&!cross.every(v=>v< -width*height*.005))throw Error('Corner order or area invalid');
 const A=[],b=[];
 for(let i=0;i<4;i++){const [u,v]=clicks[i].map((x,j)=>x/(j?height:width)),[x,y]=PH_LAYOUT[i];A.push([u,v,1,0,0,0,-x*u,-x*v],[0,0,0,u,v,1,-y*u,-y*v]);b.push(x,y);}
 const matrix=phSolve(A,b);
 const map=(u,v)=>{const q=phProject(matrix,u/width,v/height);return q?[q[0]*w,q[1]*h]:null;};
 const errors=clicks.slice(4).map((p,i)=>{const q=map(...p);return q?phDist(q,[PH_LAYOUT[i+4][0]*w,PH_LAYOUT[i+4][1]*h]):Infinity;});
 const rms=Math.sqrt(errors.reduce((s,x)=>s+x*x,0)/errors.length),max=Math.max(...errors);
 return {matrix,w,h,width,height,errors,rms,max,passed:rms<=3&&max<=5,map};
}
function phDetect(frame){
 const {width:w,height:h,data}=frame;if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||data.length!==w*h*4)throw Error('Malformed frame');
 const mask=new Uint8Array(w*h);
 for(let i=0;i<mask.length;i++){const j=i*4;mask[i]=data[j]>75&&data[j]-data[j+1]>40&&data[j]-data[j+2]>40&&data[j]>1.45*data[j+1]&&data[j]>1.45*data[j+2]?1:0;}
 const candidates=[],min=Math.max(12,Math.round(w*h*.00015)),max=w*h*.07;
 for(let i=0;i<mask.length;i++)if(mask[i]){
  const queue=[i];mask[i]=0;let sx=0,sy=0,x0=w,y0=h,x1=0,y1=0;
  for(let k=0;k<queue.length;k++){const p=queue[k],x=p%w,y=Math.floor(p/w);sx+=x;sy+=y;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
   for(const q of [x>0?p-1:-1,x<w-1?p+1:-1,y>0?p-w:-1,y<h-1?p+w:-1])if(q>=0&&mask[q]){mask[q]=0;queue.push(q);}
  }
  const bw=x1-x0+1,bh=y1-y0+1,area=queue.length;
  if(area>=min&&area<=max&&x0>0&&y0>0&&x1<w-1&&y1<h-1&&bw/bh>.4&&bw/bh<2.5&&area/(bw*bh)>.35)candidates.push({u:sx/area,v:sy/area,area,bounds:[x0,y0,bw,bh]});
 }
 return {blob:candidates.length===1?candidates[0]:null,count:candidates.length};
}
class PhysicalObserver{
 constructor(){this.cal=null;this.last=null;this.rows=[];this.start=null;}
 setCalibration(cal){this.cal=cal;this.last=null;}
 observe(frame,t){
  const {blob,count}=phDetect(frame);
  let status='UNCALIBRATED',position=null;
  if(this.cal?.passed&&frame.width===this.cal.width&&frame.height===this.cal.height){
   if(count!==1)status=count?'AMBIGUOUS':'NO MARKER';
   else{const p=this.cal.map(blob.u,blob.v);if(p&&p[0]>=0&&p[0]<=this.cal.w&&p[1]>=0&&p[1]<=this.cal.h){position=p;status='OBSERVED';this.last={position:p,t};}else status='OUTSIDE PLANE';}
  }else if(this.cal?.passed)status='RESOLUTION CHANGED';
  if(this.start===null)this.start=t;
  const age=this.last?Math.max(0,t-this.last.t):null;
  this.rows.push({time_ms:Math.round(t-this.start),status,x_mm:position?+position[0].toFixed(3):null,y_mm:position?+position[1].toFixed(3):null,age_ms:age===null?null:Math.round(age),candidates:count});
  if(this.rows.length>6000)this.rows.shift();
  return {status,position,blob,count,age};
 }
}
// Offline transcript inspector. ACK reports controller pulse, never physical height.
function phAudit(raw){
 if(typeof raw!=='string'||raw.length>250000)throw Error('Transcript too large');
 const lines=raw.trim().split(/\r?\n/).filter(Boolean),errors=[];let state='START',acks=0,expected=0,min=Infinity,max=-Infinity;
 for(let i=0;i<lines.length;i++){const s=lines[i].trim(),m=/^ACK (\d{4}) (\d{4})$/.exec(s);
  if(s==='NEXUS/1 IDLE'&&state==='START')state='IDLE';
  else if(s==='WAIT'&&state==='IDLE'){}
  else if(s==='ARMED'&&state==='IDLE')state='ARMED';
  else if(m&&state==='ARMED'){const seq=+m[1],us=+m[2];if(seq!==expected)errors.push('Line '+(i+1)+': sequence mismatch');expected++;if(us<1450||us>1550)errors.push('Line '+(i+1)+': pulse outside bench envelope');acks++;min=Math.min(min,us);max=Math.max(max,us);}
  else if(s==='OFF'&&['IDLE','ARMED'].includes(state))state='OFF';
  else errors.push('Line '+(i+1)+': unexpected reply or fault');
 }
 if(state!=='OFF')errors.push('Missing final OFF acknowledgement');
 if(!acks)errors.push('No acknowledged samples');
 return {passed:!errors.length,acks,min:acks?min:null,max:acks?max:null,errors,state};
}
function phDemo(seed=120){
 let s=seed>>>0;const rand=()=>{s=(1664525*s+1013904223)>>>0;return s/4294967296;};
 const width=320,height=240,angle=(rand()-.5)*.12;
 const a=231+rand()*18,b=angle*160,c=38+rand()*10,d=-angle*120,e=166+rand()*12,f=32+rand()*7,g=.08+rand()*.15,k=-.1+rand()*.08;
 const warp=(x,y)=>phProject([a,b,c,d,e,f,g,k],x,y);
 const landmarks=PH_LAYOUT.map(p=>warp(...p));
 const base=new Uint8ClampedArray(width*height*4);
 for(let i=0;i<width*height;i++){const n=Math.floor(rand()*8);base.set([30+n,42+n,49+n,255],4*i);}
 const render=(x,y,{hidden=false,ambiguous=false}={})=>{
  const data=base.slice();
  function disc(u,v,r,col){for(let j=Math.max(0,Math.floor(v-r));j<=Math.min(height-1,Math.ceil(v+r));j++)for(let i=Math.max(0,Math.floor(u-r));i<=Math.min(width-1,Math.ceil(u+r));i++)if((i-u)**2+(j-v)**2<=r*r)data.set(col,4*(j*width+i));}
  // Nine white landmark dots; red marker is independent of calibration points.
  for(const p of landmarks)disc(...p,3,[222,227,230,255]);
  if(!hidden)disc(...warp(x,y),7,[225,49,40,255]);
  if(ambiguous)disc(...warp(.75,.2),7,[220,45,40,255]);
  return {width,height,data};
 };
 return {width,height,landmarks,render,warp};
}
if(typeof module!=='undefined')module.exports={PH_LAYOUT,phCalibrate,phDetect,PhysicalObserver,phAudit,phDemo};
