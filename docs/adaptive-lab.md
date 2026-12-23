# V0.6 — uncertainty-aware adaptive state estimation

Open `Nexus-Adaptive.html` from the repository in Safari or a WebGL-capable browser. No server, USB, camera permission, or external network. Existing V0.1–V0.5 preserved.

## Methods

The controller and raster camera are inherited from V0.4. Three feedback methods: unchanged alpha-beta filter, fixed Kalman filter, and adaptive Kalman filter. A constant-velocity state model has two independent identical covariance blocks (x/vx and y/vy) and continuous white acceleration noise q=1.5 in pitch units. Measurement variance starts at R=.0025 pitch². Predictions use capture timestamps, extrapolate to current simulation time, and update covariance with Joseph form. The two-dimensional innovation gate uses NIS=13.82 and a .9-pitch absolute bound. Duplicate/out-of-order/nonfinite measurements are rejected. After a gap greater than .65 s, the next observation reinitializes velocity to zero.

Adaptive variant updates R using .96 previous R + .04 bounded innovation covariance estimate, clipped between .0004 and .045 pitch². This is a simple online covariance-matching heuristic, not a trained neural network. The nominal 95% circular confidence radius is sqrt(5.991 * position variance). The controller abstains when age exceeds .45 s or radius exceeds .45 pitches (18 mm), and requests neutral pin heights. Nominal coverage is evaluated only at available estimates; it is not guaranteed calibrated and assumes an isotropic Gaussian model. Neutral height does not guarantee physical stopping. The dashboard plots an approximate marginal 95% X band and separately reports the circular radius.

## Reproduce

```sh
node adaptive/benchmark.js
python3 adaptive/build.py
node tests/adaptive.js
open Nexus-Adaptive.html
```

144 paired 48-second simulation runs: 8 directions, healthy/mixed actuator faults, 3 camera profiles, 3 estimators. Seeds 9201–9208 and 1551–1558. All use event-triggered LIF pin diagnosis, the same plant, gains and initial conditions. Added seeded acquisition jitter before raster generation in all profiles; variable/occluded profiles temporarily increase jitter from t=8–20 and 30–40 s and introduce occasional .65-pitch outliers. Clear latency 60 ms, variable 180 ms, occluded 120 ms with two inherited blackouts. True pose is used only in simulated camera/plant, rendering and metrics. Control sees detected pixel centroids and observed pin heights. Benchmark success is final hold >=.5 s within 8.8 mm and below 6 mm/s. All trials including failures in trials.csv.

| Feedback | Clear | Variable noise | Occluded | Total |
|---|---:|---:|---:|---:|
| Alpha-beta | 15/16 | 13/16 | 15/16 | 43/48 |
| Fixed Kalman | 14/16 | 8/16 | 14/16 | 36/48 |
| Adaptive Kalman | 15/16 | 7/16 | 14/16 | 36/48 |

Adaptive versus alpha-beta mean tracking error 4.64 vs 5.91 mm under variable noise, 3.49 vs 4.69 mm under occlusion. Mean adaptive pin travel 7990 vs 10782 mm under variable noise; 6288 vs 10144 mm under occlusion (sum of actuator travel, not energy). Compared with fixed Kalman, adaptive variable-noise rejected measurements 8.69 vs 26.56 per run; nominal empirical coverage 98.65% vs 96.53%. These values exceed nominal 95%, so covariance is conservative on these available samples. Both Kalman variants have fewer completed transports than alpha-beta. This is a genuine trade-off, not a replacement claim. All metrics are exploratory, synthetic only; no hardware, physical camera, battery use, or independently held-out validation. Further work should use reserved seeds, separate settling logic and independently measured camera residuals. No automated physical control.
