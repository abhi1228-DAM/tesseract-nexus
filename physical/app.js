'use strict';
const $=id=>document.getElementById(id),canvas=$('image'),ctx=canvas.getContext('2d'),video=$('video'),plot=$('plot').getContext('2d');
const capture=document.createElement('canvas'),cap=capture.getContext('2d',{willReadFrequently:true});
let stream=null,source='synthetic',frame=null,clicks=[],cal=null,observer=new PhysicalObserver(),fixture=null,mode='idle',requested=0,startTime=0,lastVideo=-1,lastFrameTime=0,summary=null;
function note(s){$('notice').textContent=s;}
function state(s){$('state').textContent=s;}
function copyFrame(f){return new ImageData(new Uint8ClampedArray(f.data),f.width,f.height);}
function clearCalibration(){clicks=[];cal=null;observer=new PhysicalObserver();$('rms').textContent=$('max').textContent='—';$('calStatus').textContent='Not calibrated. Four fit points plus five unused check points.';$('track').disabled=true;$('exportCal').disabled=true;clearObservation();updatePoints();drawPlot();}
function clearObservation(){$('x').textContent=$('y').textContent='—';$('tracking').textContent='—';$('count').textContent='No current observation';}
function stopCamera(){requested++;if(stream){stream.getTracks().forEach(t=>t.stop());stream=null;}video.srcObject=null;$('start').disabled=false;$('stop').disabled=true;if(source==='camera'){mode='idle';clearObservation();state('CAMERA STOPPED');note('Camera stopped. No fresh observation. Start again and recalibrate. Export the previous session before restarting.');$('track').disabled=true;$('freeze').disabled=true;}}
function setSource(s){source=s;$('source').textContent=s==='synthetic'?'SYNTHETIC FIXTURE':s==='camera'?'LIVE CAMERA • LOCAL':'LOCAL STILL IMAGE';}
function setFrame(f){frame=f;$('freeze').disabled=false;if(canvas.width!==f.width||canvas.height!==f.height){canvas.width=f.width;canvas.height=f.height; if(cal){clearCalibration();mode=source==='camera'?'preview':'calibrate';note('Image resolution changed. Recalibrate before tracking.');}} $('cameraInfo').textContent=f.width+' × '+f.height;draw();}
function draw(result=null){
 if(!frame)return;ctx.putImageData(copyFrame(frame),0,0);
 ctx.lineWidth=1.5;ctx.font='10px system-ui';for(let i=0;i<clicks.length;i++){const [x,y]=clicks[i];ctx.strokeStyle=i<4?'#76e3ca':'#ffca85';ctx.beginPath();ctx.arc(x,y,5,0,2*Math.PI);ctx.stroke();ctx.fillStyle=ctx.strokeStyle;ctx.fillText(i+1,x+6,y-5);}
 if(result?.blob){const [x,y,w,h]=result.blob.bounds;ctx.strokeStyle=result.position?'#76e3ca':'#ffca85';ctx.strokeRect(x-2,y-2,w+4,h+4);}
}
function updatePoints(){
 $('points').innerHTML=PH_LAYOUT.map(([x,y],i)=>'<i class="'+(i<clicks.length?'done':i===clicks.length?'next':'')+'" style="left:'+ (13+x*74)+'%;top:'+(13+y*74)+'%">'+(i+1)+'</i>').join('');
 $('step').textContent=clicks.length===9?'9 of 9 points':'Point '+(clicks.length+1)+' of 9';
 $('instruction').textContent=clicks.length===9?'Fit the transformation and verify the five check points.':mode==='calibrate'?'Click the centre of landmark '+(clicks.length+1)+' on the frozen image.':'Freeze the view to start calibration.';
 $('fit').disabled=clicks.length!==9;$('undo').disabled=!clicks.length;$('reset').disabled=!clicks.length;
}
function freeze(){if(!frame)return;mode='calibrate';clearCalibration();state('CALIBRATION FRAME');note('Click landmarks 1–9 in order. The camera image is frozen for calibration.');updatePoints();draw();}
function fit(){
 try{
  const w=+$('width').value,h=+$('height').value;if(w<20||w>500||h<20||h>500)throw Error('Measured dimensions must be 20–500 mm');
  cal=phCalibrate(clicks,w,h,frame.width,frame.height);observer=new PhysicalObserver();observer.setCalibration(cal);
  $('rms').textContent=cal.rms.toFixed(2);$('max').textContent=cal.max.toFixed(2);
  $('calStatus').textContent=cal.passed?'Check points within proposed tolerance (RMS ≤3 mm, max ≤5 mm).':'Check points exceed tolerance. Re-click the points; tracking remains disabled.';
  $('calStatus').className=cal.passed?'good':'warn';$('track').disabled=!cal.passed;$('exportCal').disabled=!cal.passed;
  mode='calibrate';state(cal.passed?'CALIBRATION CHECKED':'CHECK FAILED');
 }catch(e){cal=null;observer=new PhysicalObserver();$('track').disabled=true;$('exportCal').disabled=true;$('calStatus').textContent=e.message;$('calStatus').className='warn';}
}
function track(){if(!cal?.passed)return;mode='track';startTime=performance.now();lastVideo=-1;state(source==='camera'?'LIVE OBSERVATION':source==='synthetic'?'SYNTHETIC OBSERVATION':'STILL IMAGE OBSERVATION');note(source==='camera'?'Tracking a red marker on the fixed calibration plane. No motor control.':source==='synthetic'?'Synthetic trajectory only. Use Start camera for physical footage.':'Single still image; this is not live feedback.');if(source==='image'){observe(frame,performance.now());mode='still';}}
function observe(f,t){const r=observer.observe(f,t);lastFrameTime=t;if(source==='camera')state('LIVE OBSERVATION');draw(r);$('x').textContent=r.position?r.position[0].toFixed(1):'—';$('y').textContent=r.position?r.position[1].toFixed(1):'—';$('tracking').textContent=r.status;$('count').textContent=r.count+' candidate(s)';$('tracking').className=r.position?'good':'warn';drawPlot();}
function drawPlot(){const w=720,h=220;plot.clearRect(0,0,w,h);plot.strokeStyle='#38525c';plot.strokeRect(26,15,w-52,h-35);if(!cal)return;let open=false;plot.beginPath();plot.strokeStyle='#76e3ca';plot.lineWidth=2;for(const r of observer.rows.slice(-300)){if(r.x_mm===null){open=false;continue;}const x=26+r.x_mm/cal.w*(w-52),y=15+r.y_mm/cal.h*(h-35);if(open)plot.lineTo(x,y);else plot.moveTo(x,y);open=true;}plot.stroke();}
function demo(){stopCamera();setSource('synthetic');mode='calibrate';fixture=phDemo(120);clearCalibration();$('width').value=160;$('height').value=120;setFrame(fixture.render(.35,.55));clicks=fixture.landmarks.map(p=>p.slice());updatePoints();draw();fit();track();}
function readVideo(){if(video.readyState<2||!video.videoWidth||video.currentTime===lastVideo)return null;lastVideo=video.currentTime;const scale=Math.min(1,320/Math.max(video.videoWidth,video.videoHeight));capture.width=Math.max(1,Math.round(video.videoWidth*scale));capture.height=Math.max(1,Math.round(video.videoHeight*scale));cap.drawImage(video,0,0,capture.width,capture.height);return cap.getImageData(0,0,capture.width,capture.height);}
$('start').onclick=async()=>{
 if(!navigator.mediaDevices?.getUserMedia){note('Camera API unavailable. Open the local HTTP workbench in Safari or Chrome, or load a still image.');return;}
 stopCamera();const token=++requested;$('start').disabled=true;note('Waiting for camera permission…');
 try{const s=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:1280},height:{ideal:720}},audio:false});if(token!==requested){s.getTracks().forEach(t=>t.stop());return;}stream=s;video.srcObject=s;await video.play();if(token!==requested)return;setSource('camera');clearCalibration();frame=null;ctx.clearRect(0,0,canvas.width,canvas.height);$('freeze').disabled=true;mode='preview';lastVideo=-1;state('LIVE PREVIEW');$('stop').disabled=false;note('Point the camera only at a flat calibration workspace. Freeze the target, then click landmarks.');}
 catch(e){if(token===requested){stopCamera();note('Camera unavailable: '+e.message+'. You can use a local image instead.');}}
};
$('stop').onclick=stopCamera;
$('file').onchange=async()=>{const file=$('file').files[0];if(!file)return;if(file.size>20*1024*1024){note('Choose an image below 20 MB.');return;}stopCamera();const token=requested,url=URL.createObjectURL(file);try{const im=new Image();im.src=url;await im.decode();if(requested!==token)return;const scale=Math.min(1,320/Math.max(im.width,im.height));capture.width=Math.round(im.width*scale);capture.height=Math.round(im.height*scale);cap.drawImage(im,0,0,capture.width,capture.height);setSource('image');clearCalibration();setFrame(cap.getImageData(0,0,capture.width,capture.height));freeze();}catch(e){note('Unable to decode image.');}finally{URL.revokeObjectURL(url);$('file').value='';}};
canvas.onclick=e=>{if(mode!=='calibrate'||clicks.length>=9||!frame)return;const r=canvas.getBoundingClientRect(),scale=Math.min(r.width/canvas.width,r.height/canvas.height),x=(e.clientX-r.left-(r.width-canvas.width*scale)/2)/scale,y=(e.clientY-r.top-(r.height-canvas.height*scale)/2)/scale;if(x<0||y<0||x>=canvas.width||y>=canvas.height)return;clicks.push([x,y]);updatePoints();draw();};
$('freeze').onclick=freeze;$('fit').onclick=fit;$('track').onclick=track;$('demo').onclick=demo;
$('reset').onclick=freeze;$('undo').onclick=()=>{if(clicks.length){clicks.pop();cal=null;observer=new PhysicalObserver();$('track').disabled=true;$('exportCal').disabled=true;$('rms').textContent=$('max').textContent='—';$('calStatus').textContent='Calibration changed. Fit again.';clearObservation();mode='calibrate';updatePoints();draw();}};
for(const id of ['width','height'])$(id).oninput=()=>{if(cal){cal=null;observer=new PhysicalObserver();$('track').disabled=true;$('exportCal').disabled=true;clearObservation();$('rms').textContent=$('max').textContent='—';$('calStatus').textContent='Dimensions changed. Fit again.';mode='calibrate';state('REFIT REQUIRED');}};
function download(name,value,type){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([value],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);}
$('exportCal').onclick=()=>{if(!cal?.passed)return;download('nexus-v05-'+source+'-calibration.json',JSON.stringify({source,dimensions_mm:[cal.w,cal.h],image_size:[cal.width,cal.height],matrix:cal.matrix,landmarks:clicks,check_errors_mm:cal.errors,rms_mm:cal.rms,max_mm:cal.max,physical_validation:false},null,2),'application/json');};
$('exportLog').onclick=()=>download('nexus-v05-'+source+'-observations.csv','source,time_ms,status,x_mm,y_mm,age_ms,candidates\n'+observer.rows.map(r=>[source,r.time_ms,r.status,r.x_mm??'',r.y_mm??'',r.age_ms??'',r.candidates].join(',')).join('\n'),'text/csv');
$('example').onclick=()=>{$('transcript').value='NEXUS/1 IDLE\nARMED\nACK 0000 1500\nACK 0001 1504\nACK 0002 1507\nOFF';$('auditResult').textContent='Synthetic example loaded.';};
$('audit').onclick=()=>{try{const r=phAudit($('transcript').value);$('auditResult').textContent=(r.passed?'FORMAT CHECK PASSED':'CHECK FAILED')+'\nACKs: '+r.acks+' · pulse: '+(r.min??'—')+'–'+(r.max??'—')+' µs\n'+(r.errors.length?r.errors.join('\n'):'Final OFF present. Offline check only.');$('auditResult').className='report '+(r.passed?'good':'warn');}catch(e){$('auditResult').textContent=e.message;}};
window.addEventListener('pagehide',stopCamera);
let last=0;function loop(now){if(now-last>=66){last=now;if(source==='synthetic'&&mode==='track'){const s=(now-startTime)/1000;setFrame(fixture.render(.5+.32*Math.cos(s*.7),.5+.3*Math.sin(s*.7),{hidden:s%16>12&&s%16<14}));observe(frame,now);}else if(source==='camera'&&stream&&['preview','track'].includes(mode)){const f=readVideo();if(f){setFrame(f);if(mode==='track')observe(frame,now);}else if(mode==='track'&&now-lastFrameTime>450){clearObservation();state('STALE FRAME');}}}requestAnimationFrame(loop);}
fetch('summary.json').then(r=>{if(!r.ok)throw Error('summary');return r.json();}).then(s=>{summary=s;$('benchmark').innerHTML=[['Visible frames',s.observed+'/'+s.visible_frames],['Mean position error',s.mean_error_mm+' mm'],['Occlusion rejection',s.hidden_rejected+'/30'],['Ambiguity rejection',s.ambiguous_rejected+'/30']].map(([k,v])=>'<div><span>'+k+'</span><strong>'+v+'</strong></div>').join('');}).catch(()=>$('benchmark').textContent='Run node physical/benchmark.js to regenerate results.');
demo();requestAnimationFrame(loop);
