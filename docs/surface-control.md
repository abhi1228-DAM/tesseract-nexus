# V0.8 · Surface control

Open Nexus-Surface.html offline. Use Run fault demo with the default settings. At 5 simulated seconds cell 41 jams. Zone 3 loses its link from 11 to 14 s. At 20 s the fixture releases the jam. Watch for the alarm to clear after six good samples. Select any tile or zone to inspect height. Manual failure changes cancel the timed script. Restore all releases all jams and links. Pause freezes simulated time. Presentation hides controls until Escape or Exit presentation.

## Model

Each of nine zones controls a 3 × 3 group at 30 Hz with independent clock drift. Sequence-numbered updates arrive at 10 Hz with 1–6 ticks of transit delay and configurable independent loss. Zones ignore reordered old packets and request 4 mm neutral after more than 15 ticks since the most recently received packet's send timestamp. Immediate sets the local phase clock to the received timestamp. Scheduled compensates transit time using the exact simulation clock. Recovery adds nearest-neighbor correction. Shared simulation time and instantaneous neighbor exchange are optimistic assumptions.

Cells move at most 0.42 mm per tick within the simulated 0–8 mm stroke. Five consecutive immobile readings with error above 0.25 mm trigger a stall. Six readings within 0.1 mm clear it. Detection reads simulated motion and command residuals. Recovery distributes the stalled cell's signed height deficit equally to available orthogonal neighbors, clipping to the stroke. It cannot release a mechanical jam. Height is exaggerated in the isometric view. This is a separate simulation with no actual device, camera, payload or transport controller.

## Reproduce

Run `node coordination/benchmark.js`, `python3 coordination/build.py`, then `node tests/surface.js`. On macOS run `swift tools/verify_surface.swift Nexus-Surface.html`.

Each policy runs 3 patterns × 8 seeds for 30 seconds with 6% loss and the same scripted faults. Mean cell RMS, absolute summed height error and active-zone clock error use 10 Hz samples during the jam (5–20 s). Travel is summed over the entire run. Summed height can hide local errors. In these fixtures recovery improves summed height error while scheduled alone yields lower per-cell RMS. Clearing an alarm reflects recovery after simulated release. Observations are synthetic. Live exports contain the most recent 6000 samples. Benchmark CSV contains 72 seeded runs.

## Surface Studio 2.0

Open Studio and select Surface studio. Change Height to Target to inspect commanded positions, or Deviation to colour the actual surface by signed tracking error. Blue indicates below target and coral above. The selected tile chart covers up to six seconds. Find largest gap selects the maximum absolute difference between actual and commanded height at the displayed instant. The RMS readout uses the ideal wave, so it can differ from tracking error during compensation.

After a fault demo, drag the bottom timeline to inspect up to 30 seconds at 10 samples per second. Return to live restores the original run and its previous play state. Experiment inputs are locked during historical inspection. The CSV contains the live run. Tile heights are exaggerated and all data is simulated.
