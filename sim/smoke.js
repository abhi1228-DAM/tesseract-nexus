// Exercise the UI logic in Node without a rendering engine.
const fs=require('fs'),vm=require('vm'),assert=require('assert')
const ids={},noop=()=>{},context=new Proxy({createRadialGradient:()=>({addColorStop:noop}),isPointInPath:()=>true},{get:(t,k)=>t[k]??noop})
for(const [,id] of fs.readFileSync('index.html','utf8').matchAll(/ id=(\w+)/g))ids[id]={clientWidth:800,clientHeight:600,getContext:()=>context,classList:{toggle:noop},value:'13',click(){this.onclick()}}
let blob,cb
const env={devicePixelRatio:2,Path2D:class{lineTo(){}closePath(){}},performance:{now:()=>0},document:{getElementById:id=>ids[id],body:{classList:{contains:()=>false}},createElement:()=>({click:noop})},requestAnimationFrame:f=>cb=f,Blob,URL:{createObjectURL:b=>blob=b},setTimeout:noop}
vm.runInNewContext(['engine.js','ui.js'].map(f=>fs.readFileSync(f,'utf8')).join('\n'),env)
cb(100);ids.lock.click();ids.view.setPointerCapture=noop
let e={clientX:1,clientY:1};ids.view.onpointerdown(e);ids.view.onpointerup(e);cb(200)
assert.equal(ids.faults.textContent,1)
ids.clear.click();ids.analog.click();ids.size.value=3;ids.size.onchange();ids.wave.click();cb(300);ids.save.click()
blob.text().then(csv=>assert(csv.includes('3,analog,wave')))
ids.route.click();ids.pulse.click();ids.play.click();cb(400);assert(ids.live.textContent.includes('Paused'))
console.log('UI logic smoke test passed')
