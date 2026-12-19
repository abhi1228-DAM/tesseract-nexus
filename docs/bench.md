# Bench guide • one unloaded positional servo

## Before buying parts

Use the included offline replay first. If your university has a lab, borrow one board and one compatible servo for the first experiment. The design assumes a **classic ESP32-DevKitC V4 with ESP32-WROOM-32E**. A different ESP32 family can have different USB and pin functions. Check the actual board markings before wiring. The illustration is conceptual.

| Item | Qty | Requirement |
|---|---:|---|
| ESP32 DevKitC and data cable | 1 | USB serial, GPIO18 and GPIO27 accessible |
| Normally open momentary button | 1 | Hold to enable, release to stop sending pulses |
| Positional hobby servo | 1 | Documented 50 Hz, neutral at 1500 µs, accepts 1450–1550 µs and 3.3 V signal. Avoid continuous-rotation models. |
| Separate regulated low-voltage servo supply | 1 | Match the servo voltage and specified peak or stall current. Use current limiting and leads rated for the load. |
| Accessible power switch | 1 | DC rated for the supply and load. Disconnects the servo positive lead independently of software. |
| Test equipment | as needed | Insulated connections, fixed bench support, multimeter, logic analyser or oscilloscope, calliper |

If the servo lacks a reliable specification, pause before energising it. Never connect mains wiring. Use a finished, enclosed low-voltage supply. Have a lab supervisor check the setup before first power.

## 1 · Board only

Leave the servo **disconnected**. With the USB cable unplugged, connect a normally open pushbutton between IO27 and GND. Leave it released. Connect the Mac by USB. The board receives power by USB only.

1. In Arduino IDE, use the [Espressif installation guide](https://docs.espressif.com/projects/arduino-esp32/en/latest/installing.html). Stable Boards Manager URL is `https://espressif.github.io/arduino-esp32/package_esp32_index.json`.
2. Install **esp32 by Espressif Systems**, stable 3.x. Choose the classic **ESP32 Dev Module** matching your board and the correct USB port. Open `firmware/nexus_cell/nexus_cell.ino` with the adjacent header in place.
3. Verify before upload. Upload with no motor connected. Close Serial Monitor so Python can own the port. For command-line verification see [tools](../tools/README.md).
4. Run the listing twice, with the board unplugged and plugged in. Use only the USB serial entry that appears. Replace the example below with that exact port.

```sh
python3 nexus.py ports
PORT=/dev/cu.usbserial-EXAMPLE
python3 nexus.py probe --port "$PORT"
```

The probe performs HELLO and STOP only. Expect “OFF acknowledged”. If it fails, leave the motor disconnected. Check the port, release the button, close other serial applications and ensure the board has completed booting. Do not guess ports.

## 2 · Verify signal before adding a servo

If available, attach a compatible high-impedance logic analyser to IO18 and common ground, with power disconnected while changing connections. Keep the motor unplugged.

```sh
python3 nexus.py neutral --port "$PORT" --enable
```

Start with the button **released**. Hold it only at the prompt. Expect a 20 ms period and about 1.5 ms high for two seconds, followed by no more pulses. Repeat and release early to check that the output stops. The host may report a cancellation as a communication error. Releasing and pressing again must not restart the session. Verify loss of commands on the unloaded setup. Use the desktop watchdog tests if you lack measurement equipment. USB disconnection can remove board power, so it is not a reliable timing measurement of the watchdog.

## 3 · Wire one servo

Disconnect USB and switch the external supply off before changing wiring. Secure the servo body and remove its horn, link and payload. Check the actual connector pinout using its datasheet.

| From | To |
|---|---|
| Mac USB | DevKit USB only |
| DevKit **IO18** | Servo signal input, only if compatible with 3.3 V |
| DevKit **IO27** | Momentary button terminal A |
| DevKit GND | Button terminal B and external supply negative reference |
| External supply negative | Servo ground via its own return lead |
| External supply positive | Physical cutoff switch, then servo positive |

Keep the external positive rail **separate** from the board. Do not connect it to VIN, 5V, 3V3, any GPIO or USB. Servo current should return directly to its supply. Do not route motor current through the development board. A software stop does not remove servo power. Some servos hold their last position or twitch on power-up. Keep fingers clear and use the physical power switch if anything behaves unexpectedly.

## 4 · First powered run

1. Check supply polarity and voltage with a meter. Keep the shaft free and cutoff within reach. Power the board over USB. Confirm the disarmed probe again. Then power the unloaded servo.
2. Repeat the neutral command. Opening the port may reset the board. The initial neutral command can move the shaft significantly from its unknown starting angle. Stop for chatter, heat, unexpected current, brownout or binding.
3. Release the button and switch off the servo supply after each trial. After the neutral and release checks pass, repeat the setup for the following six-second bench wave with no linkage.

```sh
python3 nexus.py wave --port "$PORT" --enable
```

The host reads the checked-in centre-cell trace. You may see only a small motion. Avoid widening limits to force more travel. Only a measured calibration can establish which pulse gives which height.

## Engineering references

- [DevKitC pins and mutually exclusive supply options](https://docs.espressif.com/projects/esp-dev-kits/en/latest/esp32/esp32-devkitc/user_guide.html)
- [Arduino-ESP32 LEDC peripheral](https://docs.espressif.com/projects/arduino-esp32/en/latest/api/ledc.html) and [API header](https://github.com/espressif/arduino-esp32/blob/master/cores/esp32/esp32-hal-ledc.h)
- [Pololu on servo power, signal reference and pulse timing](https://www.pololu.com/blog/16/electrical-characteristics-of-servos-and-introduction-to-the-servo-control-interface)
- [Adafruit on separate servo power](https://learn.adafruit.com/adafruits-raspberry-pi-lesson-8-using-a-servo-motor/hardware)

Always verify your exact parts. The bench timing limits are project choices and are not certified safety functions.
