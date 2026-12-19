const $=id=>document.getElementById(id), canvas=$('view'),ctx=canvas.getContext('2d'),chart=$('trace').getContext('2d')
let s=new Surface(),wave=false,paused=false,locking=false,angle=.6,tilt=.58,points=[],path=[],log=[],frame=0,auto=0
function restart(){
 let old=s;s=new Surface(+$('size').value,old.pulse)
 if(old.n===s.n)old.cells.forEach((c,i)=>s.cells[i].bad=c.bad)
 path=[];log=[];frame=0;auto=0;locking=false;paused=false;sync()
}
function sync(){
 for(let [id,on] of Object.entries({pulse:s.pulse,analog:!s.pulse,route:!wave,wave,lock:locking}))$(id).classList.toggle('on',on)
 $('lock').textContent=locking?'Done locking':'Lock a pin'
 $('hint').textContent=(locking?'Click to lock or release':wave?'Radial displacement':'Click to target')+'  ·  Drag to orbit'
 $('play').textContent=paused?'▶ Run':'Ⅱ Pause'
 $('metric').textContent=wave?'Centre height':'Target error'
 $('note').textContent=s.pulse?'Each pin accumulates a command until it fires a movement pulse. LIF means leaky integrate-and-fire.':'The same steering law drives each pin continuously. Compare settling time and total pin travel in the CSV.'
}
$('size').onchange=$('reset').onclick=restart
$('play').onclick=()=>{paused=!paused;sync()}
$('lock').onclick=()=>{locking=!locking;sync()}
$('clear').onclick=()=>{s.cells.forEach(c=>c.bad=false);locking=false;sync()}
for(let id of ['pulse','analog','wave','route'])$(id).onclick=()=>{
 if(['pulse','analog'].includes(id))s.pulse=id==='pulse';else wave=id==='wave'
 restart()
}
$('show').onclick=()=>{$('show').textContent=document.body.classList.toggle('show')?'Exit presentation':'Present ⤢';locking=false;sync()}
onkeydown=e=>{if(e.target.tagName==='SELECT')return
 if(e.key==='Escape'&&document.body.classList.contains('show'))$('show').click()
 if(e.key===' '){e.preventDefault();$('play').click()}
 if(e.key==='r')restart();if(e.key==='p')$('show').click()}
function aim(x,y){s.tx=x;s.ty=y;s.arrived=null;s.hold=0;auto=0;path=[]}
let start
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);start=[e.clientX,e.clientY,angle,tilt]}
canvas.onpointermove=e=>{if(start){angle=start[2]+(e.clientX-start[0])*.007;tilt=clamp(start[3]+(e.clientY-start[1])*.005,.26,1.33)}}
canvas.onpointerup=e=>{
 if(start&&Math.hypot(e.clientX-start[0],e.clientY-start[1])<5){
 let hit=points.slice().reverse().find(([c,p])=>ctx.isPointInPath(p,e.offsetX*ratio,e.offsetY*ratio))
 if(hit){let c=hit[0];if(locking)c.bad=!c.bad;else if(!wave)aim(c.x,c.y)}
 }start=null}
canvas.onpointercancel=()=>start=null
let ratio=1
function draw(){
 let W=canvas.clientWidth,H=canvas.clientHeight
 ratio=Math.min(2,devicePixelRatio)
 if(canvas.width!==Math.round(W*ratio)||canvas.height!==Math.round(H*ratio)){canvas.width=Math.round(W*ratio);canvas.height=Math.round(H*ratio)}
 ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,W,H)
 let a=Math.cos(angle),b=Math.sin(angle),t=Math.sin(tilt),u=Math.cos(tilt)
 let scale=Math.min(W/(s.n*1.46+1.7),(H-86)/(s.n*1.43*t+3.2*u+1))
 const P=(x,y,z)=>[W/2+scale*(a*x-b*y),H*.51+scale*((b*x+a*y)*t-(z-.66)*u)]
 function poly(v,color,edge){
 let p=new Path2D();v.forEach(q=>p.lineTo(...q));p.closePath()
 ctx.fillStyle=color;ctx.fill(p);if(edge){ctx.strokeStyle=edge;ctx.stroke(p)}return p}
 function block(x,y,z,base,r,col,side,edge){
 let corners=[[-r,-r],[r,-r],[r,r],[-r,r]]
 let top=corners.map(([i,j])=>P(x+i,y+j,z)),bot=corners.map(([i,j])=>P(x+i,y+j,base))
 for(let i=0;i<4;i++){let j=(i+1)%4
 if([ -a,b,a,-b ][i]>0)poly([top[i],top[j],bot[j],bot[i]],side[i%2],'#0c243443')}
 return poly(top,col,edge)}
 function ring(x,y,z,r,col,width){
 ctx.beginPath();ctx.ellipse(...P(x,y,z),r*scale,r*scale*t,0,0,7);ctx.strokeStyle=col;ctx.lineWidth=width;ctx.stroke();ctx.lineWidth=1}
 ctx.lineWidth=1;ctx.strokeStyle='#85c5e511'
 for(let i=-24;i<=24;i++){ctx.beginPath();ctx.moveTo(...P(i,-24,-1));ctx.lineTo(...P(i,24,-1));ctx.moveTo(...P(-24,i,-1));ctx.lineTo(...P(24,i,-1));ctx.stroke()}
 ctx.shadowColor='#0009';ctx.shadowBlur=32;ctx.shadowOffsetY=16
 block(0,0,-.4,-.8,s.n/2+.19,'#1a3b4f',['#112b39','#081722'],'#5a889a')
 ctx.shadowBlur=ctx.shadowOffsetY=0
 block(0,0,-.29,-.4,s.n/2+.12,'#112b39',['#49ddcd','#259da9'])
 points=[]
 for(let c of [...s.cells].sort((l,r)=>(l.x-r.x)*b+(l.y-r.y)*a)){
 let h=c.h,f=c.flash
 let p=block(c.x,c.y,h,-.29,.466,c.bad?'#f47468':`hsl(${200-h*17},${52+f*30}%,${27+h*27+9*f}%)`,c.bad?['#853b47','#602831']:['#1e6276','#104355'],'#b6fcff70')
 points.push([c,p])
 if(f>.3||c.bad)poly([[0,-.09],[.09,0],[0,.09],[-.09,0]].map(([x,y])=>P(c.x+x,c.y+y,h)),c.bad?'#45151b':'#e0fffc')
 }
 if(wave)return
 let z=s.height(s.tx,s.ty)+.14
 ring(s.tx,s.ty,z,.47,'#ffffff',2);ring(s.tx,s.ty,z,.64+.12*Math.sin(s.time*5),'#fff9',1)
 for(let [x,y] of path){ctx.fillStyle='#ffdf8b99';ctx.beginPath();ctx.arc(...P(x,y,s.height(x,y)+.12),1.9,0,7);ctx.fill()}
 let h=s.height(s.x,s.y),r=.46*scale,[X,Y]=P(s.x,s.y,h+.46)
 ctx.beginPath();ctx.ellipse(...P(s.x,s.y,h),r*1.2,r*t,0,0,7);ctx.fillStyle='#041c2a80';ctx.fill()
 let g=ctx.createRadialGradient(X-r*.37,Y-r*.48,r*.04,X,Y,r)
 ;['#ffffff','#fff1ab','#ffbc48','#dd671c','#783016','#ffd476'].forEach((c,i)=>g.addColorStop([0,.16,.49,.76,.94,1][i],c))
 ctx.fillStyle=g;ctx.beginPath();ctx.arc(X,Y,r,0,7);ctx.fill()
}
function sample(){
 let value=wave?s.cells[(s.n*s.n-1)/2].h:s.error
 log.push([s.time,value,s.x,s.y,s.tx,s.ty,s.events,s.travel,s.cells.filter(c=>c.bad).map(c=>c.x+':'+c.y).join('|'),s.hold>=.5?1:0])
 if(!wave){path.push([s.x,s.y]);if(path.length>60)path.shift()}
}
function info(){
 let data=log.slice(-120).map(r=>r[1]),peak=Math.max(.5,...data)
 chart.clearRect(0,0,530,136);chart.fillStyle='#dce9ea'
 for(let i=0;i<=4;i++)chart.fillRect(0,10+i*29,530,1)
 chart.beginPath();data.forEach((v,i)=>chart.lineTo(i*529/119,126-112*v/peak))
 chart.lineWidth=4;chart.strokeStyle='#008f89';chart.stroke()
 $('value').textContent=(wave?s.cells[(s.n*s.n-1)/2].h:s.error).toFixed(3)
 $('count').textContent=s.events.toLocaleString();$('faults').textContent=s.cells.filter(c=>c.bad).length
 $('clock').textContent=s.time.toFixed(1)+' s  /  '+s.n+' × '+s.n
 $('live').textContent='● '+(paused?'Paused':'Simulation')+' / '+(s.pulse?'LIF':'Continuous')
 $('status').textContent=wave?'Wave':s.hold>=.5?'Settled':'Tracking'
}
$('save').onclick=()=>{
 let a=document.createElement('a'),csv='grid,mode,experiment,seconds,'+(wave?'center_height':'error')+',x,y,target_x,target_y,spikes,travel,locked_xy,settled\n'+log.map(r=>[s.n,s.pulse?'lif':'analog',wave?'wave':'transport',...r].join(',')).join('\n')
 a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download='nexus-'+Date.now()+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
let last=performance.now(),acc=0
function loop(now){
 acc+=Math.min(.1,(now-last)/1000);last=now
 while(acc>=dt){acc-=dt;if(!paused){
 s.tick(wave);if(++frame%6===0)sample()
 if(!wave&&s.hold>1.8&&document.body.classList.contains('show'))aim(-s.tx,-s.ty||s.r*.6)
 }}
 draw();info();requestAnimationFrame(loop)
}
sync();sample();requestAnimationFrame(loop)
