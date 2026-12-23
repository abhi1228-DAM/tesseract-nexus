# Tesseract Nexus Studio V0.9

Run `python3 studio/serve.py --open` from the repository root. The read-only server listens on 127.0.0.1 port 8880. If already running, open http://127.0.0.1:8880/ directly. For a foreground launch use Ctrl+C to stop. No external packages required.

## Guided demonstration

Select Surface demo to start a fresh 22-second surface run with Ripple, scheduled neighbor recovery and 6% simulated packet loss. This resets the current surface experiment. Select Present to hide navigation and emphasize the surface. At 5 simulated seconds the centre cell jams. At 11 seconds zone 3 disconnects and the zone times out. The link returns at 14 seconds. The simulated fixture releases the jam at 20 seconds. The controller can compensate while the jam persists. Mechanical release is scripted. The timeline follows simulated time, so pausing the run pauses the guide. End demo restores injected faults and links. Use Exit presentation or Escape to return.

## Working across labs

Mission control combines four models on one simulated plant. The six earlier labs run independently. Surface control models nine synchronized zones. Fault diagnosis uses simulated pin probes. Vision tracking and adaptive control compare camera estimators. Camera calibration supports synthetic, still image and opt-in live input. Single-cell tests analyze a worksheet or synthetic fixtures. The shell displays status from the active lab and suspends inactive motion simulations. It preserves each lab's state until the page is refreshed. Switching away from camera calibration stops its camera stream. Recalibrate after restarting the camera.

Save snapshot captures the active lab's status and selected numerical measurements. The guided run also captures each stage. Export snapshots saves a local JSON file with UTC capture times and source labels. No images or full CSV contents are included. Use each lab's own export control for detailed data. Reloading the page clears snapshots. The original standalone labs remain available, including their separate benchmarks. No automatic data transfer from camera measurements to motor commands exists.

## Verification

Run `python3 tests/studio.py`. With the server listening on the default port, run `swift tools/verify_studio.swift` on macOS to exercise navigation, background pause, synthetic camera startup, snapshot collection, presentation and the timed fault demo. Run `node tests/surface.js` for coordination regression checks. Physical measurements and validation still require a separate experiment.
