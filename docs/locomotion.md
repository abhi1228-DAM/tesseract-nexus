# Adaptive locomotion · single-foot lab

Open Nexus-Locomotion.html directly or start Studio with `python3 studio/serve.py --port 8881` and open [Foot lab](http://127.0.0.1:8881/sole).

![Single-foot WebKit preview](sole.jpg)

## Try the centre stone

Press **Reset experiment**. The terrain changes every five seconds. Turn off **Terrain sweep** to keep the 6 mm stone under P5. The three models are always evaluated in parallel. Changing the model switches the 3D scene and force map. Use **Underside** to hide the terrain and inspect the treads. **Export CSV** saves a snapshot of all 27 model-pad combinations.

With 45 N applied to a level fixture and a neutral start, the peak pad forces after five simulated seconds are:

| Contact model | Peak normal force |
|---|---:|
| Stiff reference | 45.00 N |
| Passive spring | 21.00 N |
| Adaptive spring trim | 5.32 N |
| Adaptive with P5 trim fixed at neutral | 10.33 N |

Locking freezes the selected actuator at its current trim, leaving its spring free to move. Locking after adaptation can produce a different result. The test script locks at neutral. A centred load can show zero centre-of-pressure offset even if a single contact carries everything. Always check the number of contacts and peak force together.

## Assumptions

Nine vertical contacts occupy a 34 × 52 mm pitch grid. Positive trim extends a pad. At each step the solver finds the vertical level at which the sum of k × max(0, ground + trim − level) equals the chosen load. The rigid reference uses a finite 60 N/mm stiffness. The two spring designs use 3 N/mm. These are illustrative parameters, not material measurements.

At 60 simulated updates per second the adaptive controller moves each unlocked trim toward equal load, with ±4 mm bounds and a 9 mm/s limit. It uses ideal force feedback. The map marks the force-weighted horizontal contact location. The contact counter uses a 0.1 N threshold. Orange identifies the selected pad. Red identifies a locked actuator. All readouts are in model units. The drawing doubles vertical displacement for visibility.

An external fixture holds the ankle level and supplies the required reaction moments. Terrain switches are instantaneous. The model excludes inertia, friction, slip, impact, sensor noise, foot rotation, leg motion and whole-body balance. This is a contact study, not a gait controller or a load-rated mechanical design. No motor commands are sent.

## Reproduce

```sh
python3 locomotion/build.py
node tests/sole.js
python3 tests/studio.py
# macOS
swift tools/verify_sole.swift
```

The 750 combinations cover five profiles, five relief settings, three loads and ten lock choices. The checks cover force conservation, nonnegative contact force, nonpenetration, centre-of-pressure bounds, flat-ground symmetry, trim travel and speed, and locked trim. They are software checks, not 750 walking trials.
