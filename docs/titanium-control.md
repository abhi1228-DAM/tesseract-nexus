# Titanium 3 × 3 predictive control

[Launch locally](http://127.0.0.1:8880/lab/mission#titanium) with Studio running or open Nexus-Mission.html and choose Titanium. Choose a servo, press **Jam**, and watch the pin stop. The map outlines the detected fault in red. The cyan ring marks the next predicted ball position, white marks the target and orange marks the simulated ball. **Release** restores the pin. On narrow screens open the telemetry sidebar. **1,000 trial results** shows a fixed benchmark, independent of the current run.

## Paired simulation benchmark

| Measure | Original adaptive | Previous predictive (1362cbc) | Reduced travel |
|---|---:|---:|---:|
| No fault | 247/250 | 250/250 | 250/250 |
| Single frozen actuator | 391/750 | 748/750 | 750/750 |
| All cases | 638/1,000 | 998/1,000 | 1,000/1,000 |
| Mean final position error | 8.534 mm | 0.467 mm | 1.165 mm |
| Mean time to settle, successes only | 7.38 s | 2.75 s | 5.12 s |
| Mean detection delay | — | 0.356 s | 0.980 s |
| Mean total pin travel | 8.04 mm | 70.42 mm | 7.52 mm |

The controller reduces total travel by 89.3% relative to the previous predictive version. This costs speed and precision. Relative to the original adaptive baseline, the reduction is specific to the mix of cases. With no faults the new version travels 8.92 mm versus 7.71 mm. With a jam it travels 7.06 mm versus 8.16 mm. Travel measures summed absolute pin displacement and does not measure power or wear.

Each pair runs for 10 seconds at 120 Hz from distinct randomly selected tile centres. Drag is sampled from 1 to 2.2 per second. One pin freezes at its current position on a tick between 36 and 145 in the jam cases. The target is unchanged. Both controllers must keep error at most 5 mm and speed below 5 mm/s over all 60 final samples.

Seed 4851267 is a regression set used for tuning. In trials 537 and 663, servo 9 froze on the way to the centre. Repeated tilt reversals caused late speed excursions above 5 mm/s. Both now pass the entire hold and each uses 7.616 mm of travel. These exact cases are in the automated tests.

**Independent check.** A second seed (87120401), run after tuning with the same simulator and scenario distributions, produced 1,000/1,000 successes versus 592/1,000 for the original adaptive baseline. Mean travel was 7.62 versus 8.31 mm. Mean final error was 1.14 mm. The controller identified all 750 jams in each set, with no false alarms. These trials do not cover arbitrary fault times, multiple jams, camera uncertainty, backlash or real hardware.

## How it works

A linear model fitted to 27,991 unclipped axis samples predicts velocity 100 ms ahead from velocity and initial and estimated final slopes. The controller compares six tilt strengths along a direction determined by target error and velocity. It penalizes movement and switches to a flat plane near the goal. Different entry and exit thresholds limit repeated reversals. Mean 100 ms forecast error was 0.011 mm versus 0.021 mm for clipped constant velocity on the same regression trajectories.

A small common height offset alternates every 2.5 s to test otherwise idle pins. A separate nominal pulse accumulator predicts movement even when the measured pin stops. A missed pulse triggers a confirmation command. Two consecutive residuals above 0.004 normalized stroke trigger compensation around the locked height. The controller uses simulated encoder feedback. It does not repair the jam.

## Physical validation remains pending

The repository includes a single-cell bench and [calibration workflow](cell-validation.md). The 3 × 3 controller has no measured encoder or ball traces. USB emulation, camera fixtures and synthetic calibration tests check software only. A hardware comparison needs calibrated travel for each pin, time-aligned measured ball positions and heights, and a supervised physical test setup. Record measurement uncertainty and missing frames before interpreting a 5 mm threshold.

## Reproduce from the repository root

Run with Node.js and Python 3.

```sh
node unified/train-control.js
node unified/benchmark-control.js
node unified/benchmark-control.js --holdout
node tests/titanium.js
python3 unified/build.py
```

[Second set](../unified/control-holdout.csv) · [Second summary](../unified/control-holdout.json) · [Scenario data](../unified/control.csv) · [Aggregate results](../unified/control.json)

CSV indices are zero-based, row-major. Jam index −1 means healthy. The at column is the injection tick. Detected and settled times are seconds from injection and from run start respectively. Settled time is the end of the first half-second of the final uninterrupted hold, averaged only over successful runs. Travel sums absolute movement across all nine pins. Blank fields indicate unavailable measurements.
