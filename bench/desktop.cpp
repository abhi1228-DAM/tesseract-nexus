// Runs the device controller with a virtual clock and a simulated button.
// Each input line is "time_ms held [wire command]". No GPIO or serial access.
#include "../firmware/nexus_cell/Controller.h"
#include <iostream>
#include <sstream>
#include <string>

static uint16_t pwm = 0;
static std::string response;
bool writePulse(uint16_t us) { pwm = us; return true; }
void disablePwm() { pwm = 0; }
void reply(const char *message) {
  if (!response.empty()) response += "|";
  response += message;
}

int main() {
  nexus::Controller cell;
  uint32_t now = 0;
  bool held = false;
  std::string line;
  while (std::getline(std::cin, line)) {
    std::istringstream row(line);
    uint32_t next;
    int button;
    if (!(row >> next >> button) || next < now || next > 60000 || (button!=0 && button!=1))
      return 2;
    std::string cmd;
    std::getline(row, cmd);
    response.clear();
    while (now < next) {
      ++now;
      if (now < next) cell.tick(now, held);
    }
    held = button == 1;
    cell.tick(now, held);
    if (!cmd.empty()) {
      for (char c : cmd.substr(1)) cell.receive(c, now, held);
      cell.receive('\n', now, held);
    }
    if (pwm != cell.outputUs()) return 3;
    std::cout << pwm << " " << (response.empty() ? "-" : response) << std::endl;
  }
}
