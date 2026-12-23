'use strict';
(()=>{
 const id=location.pathname==='/camera/'?'camera':location.pathname.split('/').pop();
 const sim=['mission','surface','diagnosis','vision','adaptive'].includes(id);
 const get=k=>document.getElementById(k);
 let resume=false,visible=true;
 function refresh(){if(sim){if(id==='surface')render();else metrics();}}
 function active(on){
  if(!on&&visible){
   if(sim){resume=playing;playing=false;refresh();}
   if(id==='camera')stopCamera();
  }
  if(on&&!visible&&sim){playing=resume;refresh();}
  visible=on;
 }
 function snapshot(){
  const common={lab:id,source:'simulation'};
  if(id==='mission'&&activeField)return {...common,state:'Kinetic lab',detail:wave.mode+' · '+wave.time.toFixed(1)+' s · tile '+(selected+1)+' · transport suspended',mode:wave.mode,time_s:wave.time,drive:wave.strength,locked:wave.cells.filter(c=>c.bad).map(c=>c.id+1),heights_mm:wave.cells.map(c=>8*c.h)};
  if(id==='mission')return {...common,state:playing?twin.stage:'Paused',detail:twin.time.toFixed(1)+' s · '+twin.online+'/9 zones · '+twin.diagnosed.size+' flagged · '+(40*twin.error).toFixed(1)+' mm error',time_s:twin.time,profile:get('scenario').value,online:twin.online,probes:twin.probeCount,diagnosed:[...twin.diagnosed].map(i=>i+1),target_error_mm:40*twin.error,guard_s:twin.guardTime,link_hold_s:twin.linkHold,valid_frames:twin.validFrames,updates:twin.filter.updates};
  if(id==='surface'){
   const s=net.stats;
   return {...common,state:savedRun?'Replay':playing?'Running':'Paused',detail:net.pattern+' · '+s.active+'/9 zones · '+s.alarms+' stalls · '+s.rms.toFixed(2)+' mm RMS',
    time_s:net.time,policy:net.policy,pattern:net.pattern,loss:net.loss,online_zones:s.active,stalls:s.alarms,rms_mm:s.rms,total_height_error_mm:s.volume,
    selected_cell:selected+1,selected_height_mm:net.cells[selected].h,hold_zones:net.zones.flatMap((z,i)=>z.hold?[i+1]:[]),demo};
  }
  if(id==='cell')return {...common,source:report.source,state:report.repeatability,detail:report.samples+'/100 measurements · Physical validation unverified',measurements:report.samples,worst_range_mm:report.worst_range_mm,check_rmse_mm:report.check_rmse_mm};
  if(id==='camera')return {...common,source,state:stream?'Camera on':source==='camera'?'Camera stopped':source==='image'?'Still image':'Synthetic fixture',detail:get('state').textContent+' · '+observer.rows.length+' readings',mode,check_rms_mm:cal?.rms??null,observations:observer.rows.length};
  return {...common,state:playing?'Running':'Paused',detail:twin.phase+' · '+twin.diagnosed.size+' diagnosed · '+(twin.error*40).toFixed(1)+' mm target error',time_s:twin.time,policy:twin.estimator??twin.vision??twin.policy,diagnosed_cells:[...twin.diagnosed],target_error_mm:twin.error*40,guard_s:twin.guardTime??null};
 }
 function guide(on){
  if(id!=='surface')return;
  if(on){
   get('pattern').value='Ripple';get('policy').value='Recovery';get('loss').value='6';get('lossText').textContent='6%';start(true);
  }else if(demo)restore();
  lock(on);
 }
 function lock(on){
  if(id!=='surface')return;
  document.body.classList.toggle('studio-demo',on);
  for(const k of ['pattern','policy','loss','jam','link','repair','reset'])get(k).disabled=on;
 }
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&parent!==window&&parent.document.body.classList.contains('present'))parent.document.getElementById('focus').click();});
 window.nexusLab={snapshot,active,guide,lock,present:on=>{document.body.classList.toggle('studio-present',on);refresh();}};
 if(parent!==window)parent.labReady(id,window);
})();
