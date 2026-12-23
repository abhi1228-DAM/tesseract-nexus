# Titanium 3 × 3 predictive control

[Launch locally](http://127.0.0.1:8880/lab/mission#titanium) with Studio running or open Nexus-Mission.html and choose Titanium. Choose a servo, press **Jam**, and watch the pin stop. The map outlines the detected fault in red. The cyan ring marks the next predicted ball position, white marks the target and orange marks the simulated ball. **Release** restores the pin. On narrow screens open the telemetry sidebar. **1,000 trial results** shows a fixed benchmark, independent of the current run.

## Paired simulation benchmark

| Measure | Original adaptive controller | Predictive controller |
|---|---:|---:|
| No fault | 247/250 | 250/250 |
| One pin frozen at its current height | 391/750 | 748/750 |
| All cases | 638/1,000 | 998/1,000 |
| Mean final position error | 8.534 mm | 0.467 mm |
| Mean total actuator travel per run | 8.04 mm | 70.42 mm |

Each controller ran the same 1,000 seeded scenarios for ten seconds at 120 Hz. Each must hold position within 5 mm at speed below 5 mm/s for the last 60 ticks. Start and target are distinct tile centres, drag varies from 1 to 2.2 per second, and jams begin at ticks 36–145. A jam freezes the pin without changing the destination. The comparison uses the original adaptive controller with the same frozen actuator and no target reset. Seed 4851267 was run after tuning on separate seeds. This compares complete controllers and does not isolate the effect of learning.

**Limits.** The new controller moved the pins about 8.8 times as far. More travel may mean more wear. No current, power, backlash, encoder noise, communication delay, multi-pin faults or physical tests were measured. Trials 537 and 663 failed the final hold with servo 9 frozen and the centre targeted. Their final distances were 0.713 and 0.160 mm. A small final error alone does not establish stable control.

## Model and recovery

A linear model fitted to 27,991 unclipped axis observations from 600 simulated random drive runs predicts velocity from current velocity, current surface slope and estimated slope after actuation. It integrates velocity over 100 ms. Every 12 ticks the controller evaluates 49 commanded tilts, trading off velocity tracking, tilt and actuator movement. The mean 100 ms position error was 0.0173 mm versus 0.0818 mm for clipped constant velocity, evaluated on the same predictive-controller trajectories. These are ideal short-horizon simulation errors.

A common height pulse checks motion even near rest. Two consecutive height residuals above 0.004 normalized stroke trigger detection. The controller anchors its commanded plane at the measured height of the locked cell. It reads simulated heights and pulse accumulators. The injected fault flag freezes the plant and is used for the injection UI, not the diagnosis. All 750 jams were detected, averaging 0.356 seconds after injection, with zero false alerts in these runs. Compensation keeps using the other eight pins and does not repair hardware.

## Reproduce from the repository root

Run with Node.js and Python 3.

```sh
node unified/train-control.js
node unified/benchmark-control.js
node tests/titanium.js
python3 unified/build.py
```

[Scenario data](../unified/control.csv) · [Aggregate results](../unified/control.json)

CSV indices are zero-based, row-major. Jam index −1 means healthy. The at column is the injection tick. Detected and settled times are seconds from injection and from run start respectively. Settled time is the end of the first half-second of the final uninterrupted hold, averaged only over successful runs. Travel sums absolute movement across all nine pins. Blank fields indicate unavailable measurements.
