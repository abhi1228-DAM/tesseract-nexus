# V0.5 — planar camera calibration and read-only lab bridge

Run from repository root:

```sh
python3 physical/serve.py
```

Open http://127.0.0.1:8875/ in Safari or Chrome. The server binds only to loopback and serves six explicitly allowed files. Use Ctrl+C to stop it. No package installation, cloud account, motor interface, audio capture or external requests. The workbench starts with a labelled synthetic fixture; it never starts your camera automatically.

## Real-camera workflow (no powered robotics necessary)

1. Print the target via the **Printable 9-point calibration target** link, at 100% scale, and measure the corner-centre rectangle. Enter measured width and height. A camera pointed at a stationary flat workspace is needed; built-in MacBook cameras may not give a convenient angle. A still photograph is also supported (local in-browser decoding).
2. Choose **Start camera** yourself, permit camera access if comfortable, and point the camera at the target only. Keep camera, target and focus fixed. Freeze the calibration view, then click landmarks 1–9 in order. Four corner points fit a projective homography; five independent midpoint/centre points check it.
3. **Fit & verify** accepts only proposed RMS ≤3 mm and max ≤5 mm. This is a condition for enabling passive observation, not a certification of accuracy. Verify additional known positions before interpreting measurements. Moving the camera, workspace or changing image resolution requires recalibration. Changing dimensions invalidates the fit.
4. Place a small red paper marker on the same plane. **Track marker** displays measured position and exports derived coordinates/statuses. The marker needs enough pixels and red chromatic contrast. No independent identity tracking exists: multiple plausible blobs are rejected, but merging or red backgrounds can fool detection. Absent or ambiguous markers produce no current position. Stale frames blank the reading after 450 ms in live mode. A raised object is not planar and will have parallax error. Stop camera before leaving the workspace.
5. Use **Export calibration JSON / CSV** only for local research. Images remain in browser memory and are never uploaded or persisted. CSV contains source labels, relative processing timestamps, observation status and millimetre coordinates, not actual capture hardware timestamps or camera latency. Calibration export includes a flag explicitly indicating that physical validation has not been established.

## Controller transcript inspector

This is a passive offline parser for the existing NEXUS/1 response sequence. It checks initial IDLE, ARMED, consecutive ACK sequences within the existing 1450–1550 µs envelope and final OFF. It rejects unexpected replies and faults. A successful check means format/sequence only; ACK reports pulse request/output state, not measured actuator height, torque, current, or safe state. The app has no serial API, never opens USB, and never issues firmware commands. Do not connect physical motion to this workbench. Physical trials require separate supervised hardware bring-up and measured calibration.

## Reproduce synthetic benchmark

```sh
node physical/benchmark.js
node tests/physical.js
python3 tests/physical_server.py
```

30 seeded planar perspective projections and simulated landmark errors of up to .45 px per axis. Each layout has six visible, one hidden, and one distractor frame (240 total). Four corner points fit; remaining five independent landmarks are checked. Ground-truth coordinates are used for evaluator only.

- 30/30 calibration checks passed.
- 180/180 visible frames observed; mean error 0.215 simulated mm, maximum 0.475 simulated mm.
- 30/30 hidden frames rejected.
- 29/30 distractor frames rejected. One merged blob was accepted as an observation (case 7, 4.4047 simulated mm error); detection cannot guarantee identity in overlap.
- These are exploratory synthetic results, not measured camera accuracy. No actual footage or physical actuator experiments were collected. Lens distortion, defocus, non-planar objects, rolling shutter, camera timestamp latency, exposure and real clutter remain unvalidated.

All rows are in physical/trials.csv. Existing V0.1–V0.4 modules are unchanged. V0.5 deliberately does not feed its pose to physical servo control.
