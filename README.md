# Tesseract Nexus
http://127.0.0.1:8880/lab/mission#

## V1.0 — Mission control

Launch `python3 studio/serve.py --open` at http://127.0.0.1:8880/ or open `Nexus-Mission.html` offline. One virtual plant integrates synthetic vision, adaptive estimation, learned pin diagnosis and nine-zone transport. The Compound run includes a jam, camera blackout, link outage and scripted release. In the reserved noisy trials, 8/12 runs settled, 11/12 jams were detected before release, and one false flag occurred. [Experiment methods and limitations](docs/mission.md).

**Title.** The long-term goal is a 3 × 3 surface that can roll a lightweight ball towards a target. This checkpoint connects the existing wave simulation to a single guarded servo command. No physical board, motor or ball has been tested.

## Project ownership and development

**:** [Abhilash B](https://github.com/abhi1228-DAM).

Tesseract Nexus. The initial simulator, firmware, CAD study and automated tests were developed with Codex assistance. Future contributions will document the design decisions, experiments and physical hardware validation as the project evolves.

## V0.3 — Intelligence laboratory

Open [Nexus-Intelligence.html](Nexus-Intelligence.html) locally. V0.3 adds a learned readout over recurrent LIF features, delayed noisy sensor feedback, independent virtual faults, gradient allocation and event-triggered diagnosis. Inject faults in the health grid and compare diagnostic policies.

Read the [research guide](docs/intelligence-lab.md), [learned model and classification metrics](intelligence/model.json), [144 paired transport trials](intelligence/trials.csv) and [summary](intelligence/summary.json). The simple displacement baseline slightly outperforms LIF on the synthetic classification test. Event-triggered scans reduce simulated motion versus periodic scans but can detect faults late. Physical validation remains pending.

## V0.2 — Interactive 3D mechanics laboratory

Open [Nexus-3D.html](Nexus-3D.html) locally for the new WebGL simulator. Explore the 3 × 3 to 13 × 13 arrays, mechanical linkage motion, spiking activity, fault injection, live telemetry and a paired controller benchmark. The original bench is unchanged.

See the [digital twin research guide](docs/digital-twin.md), [72 virtual transport trials](research/trials.csv), [benchmark summary](research/summary.json) and [LIF encoder parameter search](research/tuning.json). The plant is a reduced-order approximation. Physical experiments remain pending.

## Try it on a Mac without parts

Open **[Nexus-Bench.html](Nexus-Bench.html)** from the extracted folder in a browser. It needs no server, USB access or installation. The gold tile is the centre of the simulated 3 × 3 array. Drag the time slider to see the target, the rate-limited command and the serial message at each step. The replay stops after six seconds. You can export a CSV or play it again.

For the original free-form ball experiment, open [sim/Tesseract-Nexus.html](sim/Tesseract-Nexus.html). Choose 3 × 3 and click a tile. This mode stays in simulation.

![Proposed nine-tile mechanical assembly with clear panel](docs/hardware-concept.png)

*Design concept only. The illustration suggests the appearance of a future assembly. Use the wiring guide and the measured part dimensions for engineering decisions.*

## Rebuild the experiment

Use Python 3.10+, Node 18+ and a C++17 compiler. On a Mac, Apple Command Line Tools provide the compiler. Neither Python packages nor Node packages are required. Run these commands inside the project directory.

```sh
python3 nexus.py demo
open build/Bench.html
python3 tests/check.py
```

The demo sends 120 commands to the **desktop** build of the same C++ control logic used by the ESP32. It checks the replies and the final OFF state and writes `build/bench.csv`. Tests include a local pseudo-terminal and a simulated button. No command above opens a physical serial port. Tests do not compile the ESP32 binary.

| Step | Implementation | What to observe |
|---|---|---|
| 1 | [Surface model](sim/engine.js) | Local leaky integrate-and-fire encoders update simulated cell heights at 120 Hz. |
| 2 | [Wave sampler](bench/trajectory.js) | After a one-second warmup, take every sixth sample. Select centre cell 4 of 0–8. |
| 3 | [Mac host](nexus.py) | Map the demo to bounded requests, check sequence numbers, stop on a missed reply. |
| 4 | [Controller](firmware/nexus_cell/Controller.h) | Check button and timeout. Limit the change in commanded pulse width. |
| 5 | [Device sketch](firmware/nexus_cell/nexus_cell.ino) | On the future board, generate one 50 Hz servo signal. |
| 6 | [Calibration sheet](hardware/calibration.csv) | Compare pulses with actual tile height measured in millimetres. |

The command map is illustrative. There is no physical height sensor, trained network, camera tracking, nine-channel control or closed-loop ball transport yet.

## Next build decisions

1. **Today** — Reproduce the demo and inspect [the editable mechanical concept](hardware/surface.scad). No hardware purchase needed.
2. **Board only** — Verify the sketch with the Espressif toolchain, upload with the motor disconnected, and run the disarmed identity check in [the bench guide](docs/bench.md).
3. **One unloaded servo** — Verify its pulse specification and electrical requirements. Test neutral, release, timeout and then the small wave.
4. **One slider** — Use the [mechanical checklist](hardware/README.md) and measure motion before copying any part.
5. **One row, then nine** — Redesign the power distribution for the measured load, add channels and individual calibration, then add camera feedback. Only then attempt physical ball transport.

See [wire format and limits](docs/protocol.md) and the [original simulator experiments](sim/README.md). Repository maintenance and optional private GitHub setup are in [tools/README.md](tools/README.md).

## V0.4 — Vision Lab

Open `Nexus-Vision.html` for the synthetic overhead camera, pixel segmentation, predictive pose estimator, adaptive surface control and camera-loss guard. The paired 144-trial experiment compares ideal, raw visual and predictive visual feedback. Predictive vision settled in 44/48 trials, raw visual feedback in 3/48, and the ideal reference in 48/48. Four delayed-camera predictive trials failed the final settling criterion. All results are synthetic and exploratory.

Reproduce: `node vision/benchmark.js`, `python3 vision/build.py`, `node tests/vision.js`. See [Vision Lab methods and limitations](docs/vision-lab.md).

## V0.5 — Camera calibration and laboratory bridge

Run `python3 physical/serve.py` and open http://127.0.0.1:8875/. The local-only workbench supports opt-in camera observation, still-image import, a printable nine-point planar target, four-point homography with five check landmarks, coordinate/status export and offline NEXUS/1 transcript inspection. No motor commands or serial connection.

Reproduce: `node physical/benchmark.js`, `node tests/physical.js`, `python3 tests/physical_server.py`. Synthetic validation: 180/180 visible frames observed, 0.215 mm mean synthetic position error, 30/30 hidden and 29/30 distractor frames rejected. Actual camera and physical hardware remain unverified. See [methods and limitations](docs/physical-lab.md).

## V0.6 — Adaptive uncertainty lab

Open `Nexus-Adaptive.html`. This offline simulation compares alpha-beta, fixed Kalman and online covariance-adaptive Kalman estimators under identical seeded camera disturbances. The adaptive variant reduces variable-noise mean tracking error from 5.91 to 4.64 simulated mm, but settles in 36/48 trials versus the original controller's 43/48. All 144 trials and failures are included. No physical hardware control or measured camera validation.

Reproduce: `node adaptive/benchmark.js`, `python3 adaptive/build.py`, `node tests/adaptive.js`. See [methods, results and limitations](docs/adaptive-lab.md).

## V0.7 — Single-cell validation

Open `Nexus-Cell.html` offline to inspect a calibration CSV, compare paired directions and test the final two cycles against the first eight. The stable and drift demos are synthetic. Physical validation awaits measured data. See [methods and limitations](docs/cell-validation.md).

## V0.8 — Surface control dashboard

Open `Nexus-Surface.html` and select **Run fault demo**. Inspect 81 simulated cells in nine synchronized zones, change packet loss, disconnect a zone and compare scheduled playback with neighbor compensation. The 72-run study reports both individual cell error and total height error. [Experiment details and limitations](docs/surface-control.md).

## V0.9 — Nexus Studio

Run `python3 studio/serve.py --open` to launch the unified dashboard at http://127.0.0.1:8880/. Switch among six labs, run a guided surface fault demonstration and export cross-lab snapshots. Each lab retains its own independent experiment. [Studio guide and verification](docs/studio.md).
