# V0.2 • Digital twin and virtual experiments

Open `Nexus-3D.html` on the Mac. No server, packages, network or Gazebo. Drag to orbit, scroll to zoom, click a tile to change destination. The exploded view shows the generic servo housing, crank, connecting rod and slider. Choose 3 × 3 and Cell mode to study the centre slider. Presentation mode hides the sidebar, Escape returns to the lab. The original V0.1 bench remains at `Nexus-Bench.html`.

## Reproduce

From the project root, with Node and Python already installed:

```sh
node research/benchmark.js
node research/tune.js
python3 twin/build.py
node tests/twin.js
python3 tests/calibration.py
python3 tests/check.py
open Nexus-3D.html
```

The WebGL renderer uses the same nominal dimensions as `hardware/surface.scad`. The inverse crank-angle solution is obtained by bisection from the monotonic −30° to +30° stroke. Its 8 mm travel is a geometric study, independent of real servo pulse width. Rendered motors are placeholder housings. The ball uses a Gaussian-interpolated height field rather than individual tile contact. The plant approximates small-slope rolling acceleration with gravity and linear drag, and clamps the ball at the boundary. Tile gaps, membrane compliance, friction, motor torque, missed steps, dynamic contact, backlash, encoder and camera errors are omitted.

## Controllers

- Direct continuous updates each pin's height with a rate-limited proportional command.
- LIF uses independent signed leaky integrate-and-fire encoders. A threshold crossing generates a discrete height step.
- Adaptive uses the LIF encoders plus a grid-based route search with clearance penalties and a neighbouring pin correction around known faults. The planner uses exact virtual position and a known health map. It does not autonomously diagnose physical hardware.

In all modes the outer plant feedback is centralized. The encoders are not a trained recurrent spiking network.

## Experiments

`research/trials.csv` contains 72 paired experiments (8 directions × 3 fault conditions × 3 controllers). All use a 9 × 9 surface, equal start/target radii, identical dynamics and a 36-second run. Success requires a past half-second below 8.8 mm error and 6 mm/s speed, and the same limits at the final sample. Faults are known locks at zero stroke. The eight single-centre faults are solved by adaptive mode; the two-offset-cell condition succeeds on only three of eight routes. All failures are included. This is a deterministic model benchmark, not physical validation.

`research/tune.js` searches nine encoder parameter pairs using six training and six distinct held-out scenarios. Its lower-is-better objective weighs settling, failure, motion and event count. The selected profile reduces average commanded travel and spike count on held-out trials, with larger residual error. It is an encoder parameter search, not training synaptic weights. The original default remains the baseline; the lab offers the tuned profile explicitly. Pin travel and spike count are proxies, not electrical energy. Actual energy comparisons require calibrated supply measurements.

## Hardware preparation

Review `hardware/surface.scad` and the existing bench documentation. There is no automatic path from the 3D interface to USB. The original one-cell command replay remains bounded and separate. All real hardware experiments remain pending. Use only supervised, low-voltage lab testing with a suitable enclosed supply and existing bench safeguards. Do not drive nine actuators from the single-cell firmware.

After supervised measurements, copy the blank calibration CSV and fill in the recorded heights. Analyse with:

```sh
python3 hardware/analyse_calibration.py runs/measurements.csv
```

The script reports directional repeatability and hysteresis and checks completeness. It does not generate servo commands or invent data. The next hardware milestones are the unloaded one-servo verification, one slider and its measured stroke map, and a row before a 3 × 3 array. Camera tracking, physical closed-loop control and safety review are separate steps.
