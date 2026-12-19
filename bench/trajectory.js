// Map the original virtual surface into a deliberately small, open-loop
// bench envelope. This is a demonstration scale, not a height calibration.
const Surface = require('../sim/engine.js')
const s = new Surface(3, true)
const frames = []
// Warm up the surface before taking samples.
for (let i=0; i<120; i++) s.tick(true)
for (let i=0; i<120; i++) {
  for (let j=0; j<6; j++) s.tick(true)
  const heights = s.cells.map(c=>Number(c.h.toFixed(4)))
  const centre = heights[4]
  if (!(centre>=0 && centre<=1.75)) throw Error('Unexpected simulation value')
  const target = Math.round(1460 + 80*centre/1.75)
  frames.push({ms:i*50, heights, target})
}
process.stdout.write(JSON.stringify(frames))
