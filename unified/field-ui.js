const wave=new WaveField();
let activeField=false,orbit=true,selected=40,fieldTime=0,fieldAccum=0,previousCamera;
const scope=$('scope').getContext('2d');
function toggleField(on){
 if(on===activeField||!renderer)return;
 activeField=on;document.body.classList.toggle('field',on);
 if(on){
  previousCamera=[renderer.yaw,renderer.pitch,renderer.zoom];
  renderer.yaw=.6;renderer.pitch=.62;renderer.zoom=.87;
  fieldTime=performance.now();fieldAccum=0;
  $('leaveField').focus({preventScroll:true});
 }else{
  [renderer.yaw,renderer.pitch,renderer.zoom]=previousCamera;
  $('launchField').focus({preventScroll:true});
 }
 lastRender=-Infinity;prev=performance.now();
}
$('launchField').onclick=()=>toggleField(true);
$('leaveField').onclick=()=>toggleField(false);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&activeField)toggleField(false);});
function orbitMode(on){orbit=on;$('orbit').setAttribute('aria-pressed',String(on));$('orbit').textContent=on?'Orbit on':'Orbit off';}
orbitMode(!matchMedia('(prefers-reduced-motion: reduce)').matches);
$('orbit').onclick=()=>orbitMode(!orbit);
$('drive').oninput=()=>{wave.strength=+$('drive').value/100;$('driveLabel').textContent=$('drive').value+'%';};
$('impact').onclick=()=>wave.pulse(selected);
$('pin').onclick=()=>{const c=wave.cells[selected];c.bad=!c.bad;c.v=0;};
$('clearField').onclick=()=>{for(const c of wave.cells){c.h=.5;c.v=0;c.bad=false;}wave.time=0;selected=40;};
for(const b of document.querySelectorAll('[data-wave]'))b.onclick=()=>{
 wave.mode=b.dataset.wave;
 for(const a of document.querySelectorAll('[data-wave]'))a.setAttribute('aria-pressed',String(a===b));
 if(wave.mode==='Impulse')wave.pulse(selected);
};
function drawField(now){
 const elapsed=Math.max(0,Math.min(.15,(now-fieldTime)/1000));fieldTime=now;
 if(!document.hidden&&(!window.nexusLab||!window.frameElement?.hidden)){
  fieldAccum+=elapsed;
  while(fieldAccum>=1/120){wave.tick();fieldAccum-=1/120;}
  if(orbit&&!down)renderer.yaw+=elapsed*.105;
 }
 wave.selected=selected;renderer.draw(wave,'wave','field');
 const cell=wave.cells[selected];
 $('probeId').textContent=String(selected+1).padStart(2,'0');
 $('probeH').textContent=(8*cell.h).toFixed(2);
 $('pin').textContent=cell.bad?'Release tile':'Lock tile';
 $('locked').textContent=wave.cells.filter(c=>c.bad).length+' locked';
 $('waveTime').textContent=wave.time.toFixed(1)+' s';
 const row=Math.floor(selected/9);
 $('slice').textContent='Row '+(row+1)+' · height';
 scope.clearRect(0,0,270,96);
 for(let i=0;i<9;i++){
  const c=wave.cells[9*row+i],h=84*c.h;
  scope.fillStyle='#384448';scope.fillRect(i*30+3,5,23,85);
  scope.fillStyle=c.bad?'#ff7661':c.id===selected?'#e2ff96':'#4ec9b6';scope.fillRect(i*30+3,90-h,23,h);
 }
}
if(location.hash==='#kinetic')toggleField(true);
