const Surface=require('./engine'),assert=require('node:assert/strict')
console.log('size,mode,locked,trial,first_settle_s,final_error_cells,travel_cells,spikes')
for(let n of [3,13])for(let pulse of [true,false])for(let fault of [false,true])for(let j=0;j<8;j++){
 let s=new Surface(n,pulse)
 if(fault)s.cells[(n*n-1)/2].bad=true
 s.tx=s.r*.8*Math.cos(j*Math.PI/4);s.ty=s.r*.8*Math.sin(j*Math.PI/4)
 for(let i=0;i<1200;i++)s.tick()
 assert(s.cells.every(c=>c.h>=0&&c.h<=1.75&&(!c.bad||c.h===0)))
 assert(Number.isFinite(s.error)&&s.events>0===pulse)
 if(!fault)assert(s.arrived&&s.error<.25)
 console.log([n,pulse?'pulse':'analog',+fault,j,s.arrived?.toFixed(3)??'timeout',s.error.toFixed(4),s.travel.toFixed(2),s.events].join(','))
}
