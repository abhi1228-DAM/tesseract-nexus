// Espressif Arduino-ESP32 3.x, classic ESP32 DevKitC. One positional servo only.
#include <Arduino.h>
#include "Controller.h"

#if !defined(CONFIG_IDF_TARGET_ESP32)
#error "Review pin assignments and board type. This sketch targets the classic ESP32 only."
#endif

constexpr uint8_t signalPin = 18;
constexpr uint8_t enablePin = 27; // Normally open momentary switch to GND
constexpr uint8_t bits = 14;
static bool attached = false;
static nexus::Controller controller;

void disablePwm() {
  if (attached) {
    ledcWrite(signalPin, 0);
    ledcDetach(signalPin);
    attached = false;
  }
  pinMode(signalPin, OUTPUT);
  digitalWrite(signalPin, LOW);
}

bool writePulse(uint16_t us) {
  if (!attached) attached = ledcAttach(signalPin, 50, bits);
  if (!attached) return false;
  const uint32_t duty = (uint32_t(us)*(1UL<<bits) + 10000UL)/20000UL;
  return ledcWrite(signalPin, duty);
}

void reply(const char *message) {
  Serial.println(message);
}

void setup() {
  disablePwm();
  pinMode(enablePin, INPUT_PULLUP);
  Serial.begin(115200);
}

void loop() {
  controller.tick(millis(), digitalRead(enablePin) == LOW);
  // One byte per pass keeps polling the button and the watchdog.
  if (Serial.available() > 0) {
    const int ch = Serial.read();
    if (ch >= 0) controller.receive(char(ch), millis(), digitalRead(enablePin) == LOW);
  }
}
