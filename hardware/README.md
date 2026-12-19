# Mechanical study

Open `surface.scad` in OpenSCAD. Select `count=1` for the first cell, or `count=3` and `vary=true` to see an array. Use `part="guide"` or `part="slider"` to inspect individual shapes. Dimensions are millimetres. The 3 × 3 layout is 138 mm square. Pitch is 40 mm and caps are 36 mm. The guide slot is 7.7 mm for a nominal 7 mm stem. Verify clearance on a small coupon before making a mechanism.

An 8 mm crank and 20 mm connecting rod would move the pivot through a theoretical 8 mm between −30° and +30°. This geometry study and the limited pulse demo are independent. The electronics code makes no assumption about pulse-to-angle conversion. The model is missing servo-specific mounts, retainers, clearances for actual fasteners, cable and power routing, guards and end stops. **Do not fabricate the whole assembly from this study.**

## From one cell to a row

1. Measure the actual servo body, ears, spline centre, horn holes and cable clearance. Replace the placeholder block. Add screw holes, retention, mechanical limits and a guard in CAD.
2. Check full travel by hand with the linkage disconnected from the servo. Verify the slider does not jam or drop if unpowered. Test a loose guide and cap before adding the rod.
3. Only after the unloaded electrical checks, use the measured neutral shaft position to design the linkage alignment. Work with power off while making adjustments. Start unloaded, guard the linkage and establish the permitted pulse range under supervision.
4. Use a copy of `calibration.csv` under `runs/` to log measured height relative to a fixed datum. Start at neutral. Select five validated setpoints. Sweep both directions for ten cycles. The sheet contains blank measurement fields and no invented readings. The included wave is not a calibration sweep. A separate measured, guarded step-and-hold routine is still needed for that test.
5. For each setpoint and direction, calculate the maximum minus minimum observed height. Aim for less than 0.5 mm across the ten repetitions. Also compare mean heights in opposite directions to estimate backlash. These are proposed criteria. Investigate friction and supply sag if results vary.
6. Only copy the mechanism into a row after single-cell tests pass. Recalculate power needs from measured simultaneous load. Verify board isolation, fuse sizing, current limits and cutoff with the lab. Add a flexible cover before ball experiments and repeat the calibration.

The [illustration](../docs/hardware-concept.png) shows one possible enclosure. The SCAD model is the editable size study.
