# V0.4 — visual feedback control

Open `Nexus-Vision.html` from the repository in Safari or another WebGL-capable browser. No server, camera permissions, hardware, Gazebo or network required. This is simulation only.

## Experiment

The virtual 9×9 surface and independent actuator fault models from V0.3 are retained. A synthetic overhead camera produces 80×80 RGBA rasters at 20 Hz, with affine projection, red ball, jitter, sparse pixel noise, small distractor blobs and configurable acquisition-to-delivery delay. Three exact virtual calibration landmarks define an affine inverse. This is not a physical camera calibration or perspective/lens model. The detector applies RGB chromatic thresholds and 4-connected component sizing; it rejects zero or multiple plausible blobs. Objects other than the synthetic coloured ball are not supported.

Controllers use the same event-triggered LIF actuator diagnosis, reduced gains (.07 and .12) and gradient allocation:
- Ideal: true simulated pose/velocity (reference only).
- Raw: latest calibrated centroid, unsmoothed finite-difference-like velocity (bounded), no latency prediction.
- Filtered: alpha-beta estimator with alpha=.7, beta=.30, velocity bounded to ±3 pitches/s, extrapolation to current simulation time. A .9-pitch innovation gate rejects implausible jumps; after gaps >.65 s, the next accepted centroid reinitializes velocity.

Only the virtual camera generator, plant, renderer and evaluator know true ball pose. For the visual controllers routing, waypoint advancement and gradient allocation use the estimated pose. After .45 simulation seconds since the last accepted capture, control requests neutral pin heights and pauses scans; on reacquisition it replans. A supervised physical test would require additional independently validated safeguards. Neutral height does not guarantee stopping or prevent drift on a faulted surface.

## Reproduce

```sh
node vision/benchmark.js
python3 vision/build.py
node tests/vision.js
open Nexus-Vision.html
```

The benchmark pairs 8 start/target orientations, 2 actuator profiles (healthy and two initial faults plus a third jam at 8 s), 3 camera conditions and 3 feedback methods. Each run lasts 48 simulated seconds. Clear delay 60 ms, delayed 180 ms with distractors, occluded 120 ms with distractors, dimming and scheduled blackouts at 5–6.5 and 16–18 s. Each method shares seeds and plant parameters per case. Successful settling means the true object's final hold is at least 0.5 s within 8.8 mm and below 6 mm/s. The reported first settle time may precede subsequent motion; final hold determines success. All 144 trials, including failures, are saved to trials.csv.

| Feedback | Clear | Delayed | Occluded | Total |
|---|---:|---:|---:|---:|
| Ideal pose | 16/16 | 16/16 | 16/16 | 48/48 |
| Raw centroid | 0/16 | 1/16 | 2/16 | 3/48 |
| Predictive filter | 16/16 | 12/16 | 16/16 | 44/48 |

Mean final error for predictive feedback: 0.97, 1.06, 1.18 mm respectively. Four delayed cases failed the final settling rule despite low final position error. Mean tracking error is conditioned on available estimates (1.55, 2.73, 2.12 mm); mean guard durations are .07, .18, 3.07 s. Predictive feedback reduces simulated pin travel relative to raw feedback, but uses substantially more movement than the ideal reference. These seeds and tuning were explored during development; this is not independent held-out validation. No physical robot, real camera, contact mechanics, energy measurements or competition outcome has been verified.

## Next physical validation
Before motor integration, acquire and label actual camera footage using a stationary colour marker, estimate calibration residuals and latency, and test occlusion recovery offline. Compare measured results against this synthetic model before enabling supervised low-force hardware experiments.
