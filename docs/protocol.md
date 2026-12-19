# Nexus/1 • one cell

115200 baud, 8 data bits, no parity, one stop bit. The host sends printable ASCII with LF only. The sketch replies with CRLF. One request outstanding. Decimal sequence and width fields are exactly four digits each. The device accepts at most 23 bytes before LF. A corrupt frame is discarded through LF and disables output. The host treats an unexpected or missing response as a failed run.

| Request | Expected response | Meaning |
|---|---|---|
| `HELLO` | `NEXUS/1 IDLE` | Disarms, resets sequence, requires released button. Opens a 15 s window. |
| `ARM` | `WAIT` then `ARMED` on a subsequent poll | Requires 50 ms of continuous button press after HELLO. Starts at 1500 µs. |
| `SET 0000 1467` | `ACK 0000 1500` | Accepts the target, replies with the current controller pulse before it finishes slewing. |
| `STOP` | `OFF` | Disables PWM, clears arming state. A new HELLO is required. |

A button release, lost command stream for 300 ms, 10 s session limit, invalid frame, stale sequence, out-of-range value or driver error disables the output. The firmware polls the button and timeout in the main loop. Blocking firmware, electrical faults, and a mechanically jammed motor require independent intervention. The button is a software interlock. The separate supply switch cuts power.

## Why the charts differ

The original engine updates at 120 Hz. Every six simulation ticks the host takes the centre coordinate of a row-major 3 × 3 array and computes `round(1460 + 80 × h / 1.75)` µs. The range is a demonstration envelope. The firmware accepts 1450–1550 µs and changes the output command by at most 5 µs per 20 ms. The first pulse after arming is a direct move to neutral. Maximum commanded slew after that is 250 µs/s. No continuous automatic retry is allowed.

The replay starts at virtual time zero immediately after ARM. Each ACK reports a requested PWM value at the time of receipt. It does not report the measured waveform, angle, torque or physical height. Hardware PWM has finite clock resolution. Never equate simulation height with millimetres. Use a camera or encoder for actual motion feedback.
