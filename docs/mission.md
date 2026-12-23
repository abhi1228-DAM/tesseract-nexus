# Nexus Studio 1.0 • Mission control

Launch with `python3 studio/serve.py --open` (loopback port 8880). Alternatively open Nexus-Mission.html directly. Mission control starts the Compound profile automatically. Reset restarts it. The six earlier labs remain independent comparison tools. The Surface demo button opens the earlier ripple experiment. Use Mission control for the integrated run.

## Titanium

Open [Titanium](http://127.0.0.1:8880/lab/mission#titanium) with Studio running, or select Titanium in Mission control.

![Titanium servo assembly with telemetry sidebar](titanium.jpg)

The 3 × 3 concept groups the simulated 9 × 9 surface into nine zones. Each teal cap displays its zone’s mean height. Ball motion and telemetry still use the original 81-cell model. The visible ball sits above the grouped caps and vertical travel is amplified 6×. The linkages illustrate motion only. This view does not validate real servos or predict the dynamics of a nine-servo prototype.

- Choose **Explode** to lift the caps and remove the front cover. Choose **Assemble** to restore it.
- Choose **9 × 9 array** to see the individual cells during the same run.
- Toggle the sidebar with **☰**. Select a destination on its map or enable **Auto route**. The elevation chart follows the nearest row of the underlying array.
- Drag to orbit, scroll to zoom, or select **Follow** to track the ball. **Recenter** restores the default view.

## One simulated plant

A 20 Hz synthetic raster camera observes one rolling object. Pixel segmentation and the adaptive Kalman filter estimate pose and covariance. The planner uses the estimate and diagnosed fault map to allocate height commands across 81 pins. Nine virtual zones accept commands at 30 Hz with 6% packet loss and one or two ticks of delay. A shared two-tick playback deadline aligns deliveries. Missing packets retain the most recent command until its age exceeds six ticks. Any expired zone or invalid pose requests neutral across all pins and invalidates queued motion. The simulation replans on recovery. Neutral can still allow drift.

The same actuator heights shape the rolling dynamics at 120 Hz. Noisy pin readings feed the recurrent spiking encoder and trained readout. Synchronized 48-sample probes run locally after a shared start, with periodic checks after eight seconds and earlier residual triggers. Interrupted scans restart. The coordinator assumes ideal clock alignment, direct sensor telemetry and a common hold signal. The simulation uses the earlier models with a new transport packet scheduler. The previous ripple generator does not drive the object. The actual jam map and true ball pose are used by the fixture, simulator and evaluator. The planner sees estimated pose and diagnosed faults.

The default run jams cell 41 at 3 s, covers the camera from 6 to 7.5 s, disconnects zone 3 from 12 to 14 s, then mechanically releases the simulated jam at 16 s. Recovery means the controller resumes transport and later revises its fault map. The release itself is scripted. Controls allow further link outages, camera occlusion, centre jam and target changes. After the script the loop continues. Export up to 6000 recent samples at 10 Hz or save a Studio snapshot. All inputs are synthetic. No USB, physical motion or camera permissions are used in Mission control.

## Experiment

Run `node unified/benchmark.js`, `python3 unified/build.py`, `node tests/mission.js` and `python3 tests/studio.py`. With the server running, `swift tools/verify_studio.swift` checks the integrated dashboard and previous labs on macOS.

Each of six profiles uses 12 directions and 36 simulated seconds. Reference omits scheduled failures. Compound combines the three failures. Noisy adds variable jitter, clutter and 180 ms camera latency. Baselines disable a settling rule that smooths estimated position and requests neutral inside 0.105 pitches until outward drift reaches 0.19 pitches, provided no cells are flagged. This rule was developed after inspecting the initial runs. Reserved profiles change all seeds by 500 and angular offset from 0.18 to 0.39 radians. They are a small synthetic follow-up with the same dynamics. Dashboard runs are interactive examples with their own seeds.

Success requires the final half-second continuously within 8.8 mm of target at less than 6 mm/s. Resumption measures return to transport after the outage. Diagnosis is counted only before release. False flags count predicted cells absent from the fixture at scan completion. The reserved adaptive run settled in 8/12 cases versus 0/12 without the settling rule, with 11/12 jams identified before release and one false flag. Baseline and reserved profile names refer to controller settings and evaluation splits. Trial CSV seed column is the direction index used to derive seeds in the benchmark script. No physical performance is established.

## Mission Control 1.1

The refreshed dashboard preserves the original simulation and benchmark data. It shows live target error, ball speed and the current settling condition, network status, the feedback pipeline, a tile-level diagnostic map and a scripted-event timeline. The map distinguishes diagnosed faults, injected jams and held zones; injected faults and ball truth remain display-only. Playback speed changes wall-clock pacing, not the fixed simulation step. Present mode hides experiment controls and plots; press Escape to leave it. Reset view restores the default orbit and zoom. The reserved benchmark comparison is read from the recorded summary. To exercise the standalone dashboard on macOS run `swift tools/verify_mission_ui.swift Nexus-Mission.html`.

## Mission Control 1.2

The workstation skin uses graphite panels, green status cues, a larger neutral-metal 3D model and a tabbed inspector. Diagnostics lets the operator select a tile to inspect its simulated stroke, diagnosis, injected fault and zone status. Telemetry preserves the original filter metrics. The new material finish and enclosure accents are illustrative render geometry and have no influence on the simulation or physical validation. The shared renderer retains its default appearance for other labs.

## Kinetic lab 1.3

Select Kinetic lab in Mission Control. Use Ripple, Vortex or Interference for continuous drive, or Impulse to observe decay. Tap a tile to excite the lattice and select its row. Lock tile holds the selected height until release. Drag to orbit manually. Exit lab resumes transport. Studio snapshots include all 81 simulated heights.

The lab uses a separate damped spring lattice with four-neighbour coupling, 120 Hz integration and bounded stroke. Vertical motion is magnified eightfold for visibility. The model is illustrative and independent of the transport benchmark. Run node tests/field.js for regression checks.

## Night Flight

Use the Studio Night Flight link for a separate simulation with automatic destinations, or enter from Mission Control to keep the current mission. The arrow controls select waypoints. Auto route advances after sustained settling or ten seconds and is intended for demonstration only. Selecting a target on the map disables the automatic route. Restart resets the current profile. Exit disables automatic routing and retains the current destination.

The overhead trace, ball coordinates and tile callout use simulation truth. The view uses sixfold vertical exaggeration and illustrative piston geometry. These graphics do not represent measured hardware or change benchmark results.
