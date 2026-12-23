'use strict';
const el=id=>document.getElementById(id);
const labs=[
 ['mission','Mission control','INTEGRATED','M3 5H21V17H3Z M8 21H16 M12 17V21 M6 11H9L11 8 14 14 16 11H18'],
 ['surface','Surface control','COORDINATION','M2 8 12 3 22 8 12 13Z M2 12 12 17 22 12 M2 16 12 21 22 16'],
 ['diagnosis','Fault diagnosis','COORDINATION','M2 12H7L10 4 14 20 17 12H22'],
 ['vision','Vision tracking','PERCEPTION','M2 12Q12 -3 22 12Q12 27 2 12Z M15 12A3 3 0 1 1 9 12A3 3 0 1 1 15 12'],
 ['adaptive','Adaptive control','PERCEPTION','M3 20V4 M3 20H22 M6 15L10 9 14 13 21 5'],
 ['camera','Camera calibration','VALIDATION','M3 7H7L9 4H15L17 7H21V20H3Z M16 13A4 4 0 1 1 8 13A4 4 0 1 1 16 13'],
 ['cell','Single-cell tests','VALIDATION','M6 4H18V21H6Z M9 3H15V6H9Z M9 13L11 15 16 10']
];
const frames=new Map(),buttons=new Map(),records=[];
let current='',tour=false,launch=false,present=false,lastCategory='',feedbackTimer;
labs.push(labs.shift());
for(const [id,name,category,path] of labs){
 if(lastCategory!==category){const l=document.createElement('label');l.textContent=category;el('labs').append(l);lastCategory=category;}
 const b=document.createElement('button');
 b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+path+'"/></svg>'+name;
 b.onclick=()=>navigate(id);buttons.set(id,b);el('labs').append(b);
}
function api(id=current){return frames.get(id)?.contentWindow?.nexusLab;}
function feedback(text){clearTimeout(feedbackTimer);el('feedback').textContent=text;feedbackTimer=setTimeout(()=>el('feedback').textContent='',3300);}
function snapshot(reason){
 const data=api()?.snapshot();if(!data)return;
 records.push({captured_at:new Date().toISOString(),reason,...data});
 el('download').disabled=false;el('download').textContent='Export snapshots ('+records.length+')';
 if(reason==='manual')feedback('Snapshot saved in this session');
}
function navigate(id){
 if(!buttons.has(id))id='surface';
 if(id!=='surface')launch=false;
 if(current&&current!==id){
  if(tour)finish(false);
  api()?.active(false);frames.get(current).hidden=true;
 }
 current=id;
 const [,name,category]=labs.find(l=>l[0]===id);
 el('title').textContent=name;el('category').textContent=category;document.title=name+' · Nexus Studio';
 for(const [key,b] of buttons)b.setAttribute('aria-current',String(key===id));
 if(!frames.has(id)){
  const f=document.createElement('iframe');f.title=name;f.src=id==='camera'?'/camera/':'/lab/'+id;
  if(id==='camera')f.allow='camera';
  frames.set(id,f);el('frames').append(f);
  setTimeout(()=>{if(id===current&&!api())el('status').textContent='Lab unavailable · reload the page';},8000);
 }
 const f=frames.get(id);f.hidden=false;api()?.active(true);api()?.present(present);
 if(location.hash!=='#'+id)history.replaceState(null,'','#'+id);
 el('status').textContent='Opening lab…';el('detail').textContent='';el('capture').disabled=!api();
 update();
}
window.labReady=(id,child)=>{
 if(frames.get(id)?.contentWindow!==child)return;
 child.nexusLab.active(id===current&&!(document.hidden&&id==='camera'));
 if(id===current){child.nexusLab.present(present);el('capture').disabled=false;if(launch&&id==='surface')begin();update();}
};
function begin(){
 launch=true;if(current!=='surface')navigate('surface');
 if(!api())return;
 launch=false;tour=true;api().guide(true);
 el('tour').hidden=false;el('guide').disabled=true;el('guide').textContent='Demo running';
 snapshot('demo start');update();
}
function finish(complete){
 snapshot(complete?'demo complete':'demo stopped');api('surface')?.guide(false);
 tour=false;el('tour').hidden=true;el('guide').disabled=false;el('guide').textContent='Run fault demo';
 feedback(complete?'Demo complete · snapshots saved':'Demo stopped');
}
let stageIndex=-1;
const stages=[
 [0,'Baseline','Watch nine zones follow the ripple.'],
 [5,'Cell 41 jammed','Purple neighbors compensate for the stalled cell.'],
 [11,'Zone 3 offline','Its nine cells move toward neutral after timeout.'],
 [14,'Zone reconnected','Zone 3 resynchronizes when fresh packets arrive.'],
 [20,'Jam released','The alarm clears after six good measurements.']
];
function update(){
 const a=api();if(!a)return;
 const s=a.snapshot();
 el('status').textContent=s.state;el('detail').textContent=s.detail;
 if(tour&&current==='surface'){
  const i=stages.reduce((j,r,k)=>s.time_s>=r[0]?k:j,0);
  if(i!==stageIndex){stageIndex=i;el('stage').textContent=stages[i][1];el('hint').textContent=stages[i][2];if(i)snapshot(stages[i][1]);}
  el('progress').value=s.time_s;
  if(!s.demo)finish(s.time_s>=22);
 }
}
el('guide').onclick=()=>{stageIndex=-1;begin();};
el('end').onclick=()=>finish(false);
el('capture').onclick=()=>snapshot('manual');
el('download').onclick=()=>{
 const a=document.createElement('a');a.download='nexus-session.json';a.href=URL.createObjectURL(new Blob([JSON.stringify({version:'1.4',records},null,2)],{type:'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500);
};
el('focus').onclick=()=>{present=document.body.classList.toggle('present');el('focus').textContent=present?'Exit presentation':'Present';api()?.present(present);};
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&present)el('focus').click();});
window.addEventListener('hashchange',()=>navigate(location.hash.slice(1)));
document.addEventListener('visibilitychange',()=>{if(document.hidden&&current==='camera')api()?.active(false);else if(!document.hidden)api()?.active(true);});
window.addEventListener('pagehide',()=>api()?.active(false));
window.addEventListener('pageshow',()=>api()?.active(true));
navigate(location.hash.slice(1));setInterval(update,200);
