#pragma once

#include <stdint.h>
#include <stdio.h>
#include <string.h>

// Implemented by the Arduino sketch or the desktop test driver.
bool writePulse(uint16_t microseconds);
void disablePwm();
void reply(const char *line);

namespace nexus {
constexpr uint16_t neutral = 1500;
constexpr uint16_t minPulse = 1450;
constexpr uint16_t maxPulse = 1550;
constexpr uint32_t timeoutMs = 300;
constexpr uint32_t sessionMs = 10000;
constexpr uint32_t readyMs = 15000;
constexpr uint32_t stepMs = 20;
constexpr uint16_t stepUs = 5;

class Controller {
 public:
  void tick(uint32_t now, bool held) {
    if (!held) {
      pressed = false;
    } else if (!pressed) {
      pressed = true;
      pressedAt = now;
    }
    if (ready && now - helloAt >= readyMs) ready = false;
    if (!armed) return;
    if (!pressed) return fail("ERR RELEASED");
    if (now - lastSet >= timeoutMs) return fail("ERR TIMEOUT");
    if (now - start >= sessionMs) return fail("ERR LIMIT");
    // Do not catch up in bursts if the loop stalls.
    if (now - lastStep < stepMs) return;
    lastStep = now;
    int delta = int(target) - int(current);
    if (delta == 0) return;
    const int limit = stepUs;
    current += delta < -limit ? -limit : (delta > limit ? limit : delta);
    if (!writePulse(current)) fail("ERR OUTPUT");
  }

  // Strict ASCII, LF terminator. A corrupt line is discarded through LF.
  void receive(char ch, uint32_t now, bool held) {
    tick(now, held);
    if (discard) {
      if (ch == '\n') discard = false;
      return;
    }
    if (ch == '\n') {
      buf[used] = 0;
      used = 0;
      command(now);
      return;
    }
    if (ch < ' ' || ch > '~' || used >= sizeof(buf)-1) {
      discard = true;
      used = 0;
      return fail("ERR FRAME");
    }
    buf[used++] = ch;
  }

  bool active() const { return armed; }
  uint16_t outputUs() const { return armed ? current : 0; }

 private:
  bool armed = false, ready = false, pressed = false, discard = false;
  uint32_t helloAt = 0, pressedAt = 0, lastSet = 0, start = 0, lastStep = 0;
  uint16_t current = neutral, target = neutral, expected = 0;
  char buf[24] = {};
  unsigned used = 0;

  void stop() {
    disablePwm();
    ready = armed = false;
    current = target = neutral;
    expected = 0;
  }

  void fail(const char *reason) {
    stop();
    reply(reason);
  }

  static int fourDigits(const char *p) {
    int v = 0;
    for (int i=0; i<4; ++i) {
      if (p[i] < '0' || p[i] > '9') return -1;
      v = 10*v + (p[i]-'0');
    }
    return v;
  }

  void command(uint32_t now) {
    if (!strcmp(buf, "STOP")) {
      stop();
      return reply("OFF");
    }
    if (!strcmp(buf, "HELLO")) {
      stop();
      if (pressed) return reply("ERR HELD");
      helloAt = now;
      ready = true;
      return reply("NEXUS/1 IDLE");
    }
    if (!strcmp(buf, "ARM")) {
      if (!ready || armed) return fail("ERR STATE");
      if (!pressed || now - pressedAt < 50) return reply("WAIT");
      ready = false;
      start = lastStep = lastSet = now;
      if (!writePulse(neutral)) return fail("ERR OUTPUT");
      armed = true;
      return reply("ARMED");
    }
    if (strlen(buf) != 13 || strncmp(buf, "SET ", 4) || buf[8] != ' ')
      return fail("ERR FRAME");
    if (!armed) return fail("ERR STATE");
    const int seq = fourDigits(buf+4);
    const int us = fourDigits(buf+9);
    if (seq != expected) return fail("ERR SEQ");
    if (us < minPulse || us > maxPulse) return fail("ERR RANGE");
    ++expected;
    target = uint16_t(us);
    lastSet = now;
    char msg[24];
    snprintf(msg, sizeof(msg), "ACK %04d %04d", seq, int(current));
    reply(msg);
  }
};
}  // namespace nexus
