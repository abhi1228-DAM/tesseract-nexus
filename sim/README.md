# Tesseract Nexus 0.1 • Abhilash B

An offline experiment in moving an object by controlling the shape of its support. The research question is whether local pulse control can preserve tracking accuracy while reducing actuator activity. This version establishes a baseline. No hardware is connected.

## Run and present

Open Tesseract-Nexus.html in a browser. No installation, server, network or Gazebo required. Press P to hide the controls and enable automatic return trips. Drag to rotate. Space pauses, R resets and Escape exits presentation. Select Radial wave to show the actuators alone. The sphere is absent in that mode.

For a live experiment, start with Transport and 13 × 13. Click a pin to aim. The white ring is the target, the amber dots show recent positions and the trace shows up to six seconds of error with automatic vertical scaling. Bright pin centres indicate recent pulses. Choose Lock a pin, click the top of a pin and finish locking. Red pins freeze at their current heights. Reset keeps the fault locations and sets all heights to zero. Use Release all to clear them. A grid size change clears the faults. Controller and experiment changes restart the run. Export before restarting. The CSV samples every 50 ms of simulated time. The fault list uses x:y pairs separated by pipes.

## Reproduce the benchmark

From the extracted folder in Terminal, run the following with Node installed.

    node test.js > repeat.csv
    diff trials.csv repeat.csv
    node smoke.js

The original 64 trials use two sizes, two controllers, eight equally spaced target angles at 80% radius and either no fault or one centre pin locked at zero before startup. Each trial starts at (-0.68r,0.37r) and lasts ten simulated seconds. First settle requires error below 0.25 pitch and speed below 0.18 pitch/s for half a second. Results are deterministic. Inspect final error separately for drift. There were 32/32 successful healthy runs and 12/32 successful fault runs. The remaining failures are part of the dataset. No evidence yet of energy savings or superiority. The UI starts with a different target. The smoke test uses mocked canvas methods and cannot check appearance.

## How the model works

engine.js runs at 120 Hz. A global position and velocity feedback law produces a local tilt under the sphere. Each pin receives a height setpoint. Continuous mode uses proportional rate control. Spiking mode integrates the rate command with an exponential leak and emits signed steps at threshold. This is a bank of independent LIF encoders without learned synapses. The transport policy still uses exact global state. ui.js projects the pin geometry onto Canvas and handles interaction. Edit these files and open index.html to develop. Run python3 build.py to rebuild the standalone HTML.

All lengths use pin pitch. The model estimates slope by differencing a smooth height field and approximates rolling acceleration with drag and edge damping. The sphere can bridge gaps artificially. The simulation omits impacts, lift-off, realistic friction, backlash, load and communication delays. Height exaggeration and the gravity coefficient are illustrative. Never send these values directly to a motor. Pin travel is a motion metric, not electrical energy.

## Build towards nine physical cells

1. Start with one guided vertical slider. Sketch a 40 mm square cell with a 36 mm rounded cap, a captive guide and an initial 8 mm travel goal. Use a small positional servo and crank linkage below the guide. Check clearance through the full stroke in CAD. Keep moving linkages enclosed. These are prototype dimensions, not fabrication drawings.
2. For one cell, arrange a microcontroller development board, one servo, a suitable regulated actuator supply, a physical power cutoff and a ruler or digital calliper. Use the university lab for the power and mechanical review. Select voltage and current limits from the exact parts before wiring. Do not power motors from laptop USB. No nine-motor purchase is needed yet.
3. Measure five equally spaced commands up and down for ten cycles with no payload. Record command, height in mm, direction, response time and repeat number. Aim for less than 0.5 mm repeatability error before replication. Measure backlash separately. Set physical limits and implement a watchdog before networking.
4. Build a row of three. Check alignment, adjacent cap clearance and synchronisation. Add a flexible cover and a light foam ball wider than one pitch. Measure the slope at which it begins moving. The cover changes the mechanics. Fit the simulator to those measurements.
5. Replicate the row twice. Add an overhead camera with four corner markers to map image coordinates to the array. Start with a stationary tracking test. Log measurement error and latency. Add per-pin position sensing before closing the loop. Validate a central continuous controller first.
6. Compare continuous and pulse control over identical routes. Record completion, settling time, failed moves, travel and measured supply energy per successful trip. Count idle power separately. The first research upgrade is a local neighbour-based controller that avoids a dead pin. Compare it against the saved failed cases before increasing the grid size.

## First week

Day 1 • Reproduce the tests and inspect a timeout.
Day 2 • Plot target error and actuator travel for both controllers on identical routes.
Day 3 • Change the leak time constant in a copy and rerun all trials.
Days 4–5 • Model one slider in CAD and identify available lab components.
Days 6–7 • Review the linkage and plan the single-cell calibration experiment.
