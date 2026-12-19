#include "../firmware/nexus_cell/Controller.h"
#include <cassert>
#include <string>

static bool ok = true;
static int output = 0;
static std::string last;
bool writePulse(uint16_t us) { output = us; return ok; }
void disablePwm() { output = 0; }
void reply(const char *msg) { last = msg; }

int main() {
  nexus::Controller c;
  auto send = [&](uint32_t time, bool held, std::string message) {
    for (char ch : message + "\n") c.receive(ch, time, held);
  };
  auto arm = [&](uint32_t time) {
    send(time,false,"HELLO");
    c.tick(time+1,true);
    send(time+51,true,"ARM");
    assert(c.active() && output == 1500);
  };
  arm(0);
  ok = false;
  send(55,true,"SET 0000 1510");
  c.tick(80,true);
  assert(last == "ERR OUTPUT" && !output && !c.active());
  ok = true;
  // Check rollover of millis and recovery from a corrupt binary line.
  uint32_t t = UINT32_MAX-80;
  arm(t);
  c.tick(50,true);
  assert(c.active());
  c.tick(270,true);
  assert(last == "ERR TIMEOUT" && !output);
  arm(500);
  send(600,true,std::string("SET 0000 1510\0",14));
  assert(last == "ERR FRAME" && !output);
}
