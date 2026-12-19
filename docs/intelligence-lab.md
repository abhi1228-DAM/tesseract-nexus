# V0.3 • Learned actuator diagnosis and fault-aware virtual transport

Open `Nexus-Intelligence.html` offline. V0.1 and V0.2 are unchanged. Choose an experiment, inspect a cell in the health grid and toggle an injected jam. The red tile indicates a diagnosed fault; amber outlines in the health grid show ground truth for evaluation. Click **Scan now** to run another virtual probe. Mixed faults introduces a third jam at 8 simulated seconds. Pause and export the run, diagnosis or benchmark CSV. All motion is virtual. No USB commands.

## Architecture and limitations

- 9 × 9 simulated pin plant with bounded first-order velocity dynamics, heterogeneous actuator response, synthetic biases, observation noise and 1–4 additional sample delays.
- A 48-sample, 30 Hz excitation sequence (1.6 s) produces noisy command/height observations. A 24-unit recurrent fixed-weight LIF encoder extracts firing rates. Its logistic readout uses 25 learned weights, trained by batch gradient descent. Only observed pin heights and commands enter the detector. This is a learned readout over a fixed spiking network, not end-to-end spiking-network training or a reinforcement-learning policy.
- The virtual plant owns the actual fault map. The controller replans only from detected cells (except the explicitly labelled known-fault oracle). A projected gradient allocator adjusts working pin targets to approximate the requested surface gradient. It uses the noisy observed heights of diagnosed cells. The normal command loop uses exact virtual ball pose and velocity; camera tracking is not implemented.
- The event-triggered policy starts with an active probe, then monitors filtered command/observation residuals with a manually chosen threshold and cooldown. It performs a full audit after 26 seconds without a completed scan. It can detect only observable faults and can lag between scans. Full-array probes add substantial movement and may perturb the rolling ball. Never apply these virtual probes to real hardware without separate engineering validation.
- This is still a reduced-order interpolated-surface model. It omits rigid-body contact, tile edge geometry, actual motor torque, thermal limits, payload load and power. Summed pin travel and spike counts are motion/computation proxies, not electrical energy measurements.

## Reproduce the synthetic study

```sh
node intelligence/train.js
node intelligence/benchmark.js
python3 intelligence/build.py
node tests/intelligence.js
node tests/twin.js
python3 tests/calibration.py
python3 tests/check.py
open Nexus-Intelligence.html
```

Training uses 1,200 labelled simulated probes. A separate 300-sequence validation set selects the diagnostic thresholds for the learned readout and handcrafted baselines. The 600-sequence synthetic test has a different seed and a broader sensor noise/delay and actuator gain distribution. These are exploratory simulation results (the fixed seeds and outcomes are visible during development). No measured hardware or undisclosed independent physical validation.

| Diagnostic rule | Accuracy | False positives | False negatives |
|---|---:|---:|---:|
| LIF learned readout | 99.0% | 4 | 2 |
| Mean absolute residual threshold | 71.7% | 170 | 0 |
| Displacement threshold | 99.7% | 2 | 0 |

The displacement rule slightly outperforms the learned readout on this synthetic test. The benefit of the spiking representation therefore remains an open research question.

## Transport study

144 paired 48-second trials: 8 start directions × 3 scenarios × 6 policies. Healthy, initial centre jam, and mixed initial jam + weak actuator with a third jam at 8 seconds. Drag and noise vary across cases. Success requires the final continuous half-second to remain under 8.8 mm position error and 6 mm/s speed. The blind and oracle methods do not scan. Oracle receives the injected state immediately solely for comparison. It is not a deployable diagnostic. Detection-delay values measure time from the actual injection to first completed classification containing that cell; absent detections remain absent. No CPU energy measurements.

The event-triggered LIF policy completed 24/24 exploratory runs and detected 32/32 independent injection events. Maximum delay was 21.2 s. The periodic LIF and displacement-threshold policies also completed 24/24 in this set. Event triggering reduced mean simulated travel across those paired scenarios by approximately 45%, compared with periodic LIF, but still used more motion than blind/oracle control. Those policies lack equivalent diagnosis overhead. Full `intelligence/trials.csv` and `intelligence/summary.json` preserve failures and costs.

## Next physical milestone

Use the existing single-cell mechanical geometry and supervised low-voltage bench documentation. Calibrate one servo and obtain actual measured stroke, lag, and repeatability. Record measured command-response sequences with a suitable verified position sensor. Only after collecting measurements should the synthetic model be updated and the diagnostic accuracy tested on a held-out physical dataset. The 81-cell software cannot control physical hardware, and no real-world claims are made.
