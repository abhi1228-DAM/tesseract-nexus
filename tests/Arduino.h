#pragma once
// Narrow stub for the desktop test. No claim of electrical or board compatibility.
#include <cassert>
#include <chrono>
#include <deque>
#include <iostream>
#include <stdint.h>

#define CONFIG_IDF_TARGET_ESP32 1
enum { LOW = 0, HIGH = 1, OUTPUT = 2, INPUT_PULLUP = 3 };
static bool buttonHeld = false;
static bool simulatedTimer = false;
static uint32_t dutyReg = 0;
inline uint32_t millis() {
  using namespace std::chrono;
  return uint32_t(duration_cast<milliseconds>(steady_clock::now().time_since_epoch()).count());
}
inline void pinMode(int p, int m) {
  assert((p == 18 && m == OUTPUT) || (p == 27 && m == INPUT_PULLUP));
}
inline void digitalWrite(int p, int level) { assert(p == 18 && level == LOW); }
inline int digitalRead(int p) { assert(p == 27); return buttonHeld ? LOW : HIGH; }
inline bool ledcAttach(int p, int hz, int bits) {
  assert(!simulatedTimer && p == 18 && hz == 50 && bits == 14);
  simulatedTimer = true;
  return true;
}
inline bool ledcWrite(int p, uint32_t v) {
  assert(simulatedTimer && p == 18 && (!v || (v >= 1188 && v <= 1270)));
  dutyReg = v;
  return true;
}
inline bool ledcDetach(int p) {
  assert(simulatedTimer && p == 18 && !dutyReg);
  simulatedTimer = false;
  return true;
}
struct Console {
  std::deque<char> pending;
  void begin(int rate) { assert(rate == 115200); }
  int available() { return int(pending.size()); }
  int read() { int x = pending.front(); pending.pop_front(); return x; }
  void println(const char *msg) { std::cout << msg << "\r\n" << std::flush; }
};
static Console Serial;
