// Mirror the sketch through a pseudo-terminal. The test driver presses a
// synthetic button after HELLO. This file never goes on the microcontroller.
#include "../firmware/nexus_cell/nexus_cell.ino"
#include <string>
int main() {
  setup();
  assert(!simulatedTimer && !dutyReg);
  std::string line;
  while (std::getline(std::cin, line)) {
    for (char c : line) Serial.pending.push_back(c);
    Serial.pending.push_back('\n');
    while (Serial.available()) loop();
    if (line == "HELLO") {
      buttonHeld = true;
      loop();
    }
    if (line == "STOP") {
      assert(!simulatedTimer && !dutyReg);
      return 0;
    }
  }
  return 1;
}
