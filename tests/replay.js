const fs = require('node:fs'), assert = require('node:assert/strict'), vm = require('node:vm')
const html = fs.readFileSync('Nexus-Bench.html','utf8')
const fields = {}
for (const m of html.matchAll(/ id="(\w+)"/g)) fields[m[1]] = {setAttribute(){}}
let frame
const env = {
  matchMedia:()=>({matches:false}), performance:{now:()=>0},
  document:{getElementById:id=>fields[id]}, requestAnimationFrame:fn=>frame=fn
}
vm.runInNewContext(html.split('<script>')[1].split('</script>')[0],env)
assert.equal(fields.tx.textContent,'SET 0000 1467')
assert.equal(fields.rx.textContent,'ACK 0000 1500')
for(let i=1;i<=120;i++) {
  frame(i*50)
  assert(!fields.model.innerHTML.includes('NaN'))
}
assert.equal(fields.rx.textContent,'OFF')
fields.play.onclick()
assert.equal(fields.play.textContent,'Pause')
fields.scrub.oninput({target:{value:70}})
assert(fields.tx.textContent.startsWith('SET 0070 '))
assert.equal(fields.play.textContent,'Play')
