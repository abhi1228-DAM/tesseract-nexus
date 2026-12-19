#!/usr/bin/env python3
"""Tesseract Nexus • offline replay and a one-servo USB bench tool for macOS/Linux."""
import argparse
import csv
import glob
import json
import os
from pathlib import Path
import re
import select
import subprocess
import sys
import tempfile
import termios
import time
import tty

ROOT = Path(__file__).resolve().parent
TEMPLATE = ROOT / 'bench' / 'replay.html'
TRACE = ROOT / 'bench' / 'wave.json'
BUILD = ROOT / 'build'
DT = .05


def valid_wave(frames):
    if not isinstance(frames, list) or len(frames) != 120:
        raise ValueError("Expected a six-second trace")
    for i, f in enumerate(frames):
        if not isinstance(f, dict) or f.get('ms') != i*50:
            raise ValueError("Invalid frame timestamp")
        h = f.get('heights')
        if not isinstance(h, list) or len(h) != 9 or not all(
                type(v) in (float, int) and 0 <= v <= 1.75 for v in h):
            raise ValueError("Invalid surface")
        v = f.get('target')
        if type(v) is not int or not 1460 <= v <= 1540 or v != int(1460.5+80*h[4]/1.75):
            raise ValueError("Unexpected pulse mapping")
    return frames


def packet(index, target):
    if type(target) is not int or not 1460 <= target <= 1540 or not 0 <= index <= 9999:
        raise ValueError('Command outside the bench range')
    return f'SET {index:04d} {target:04d}'


def read_ack(line, index):
    match = re.fullmatch(fr'ACK {index:04d} ([0-9]{{4}})', line)
    if not match or not 1450 <= int(match[1]) <= 1550:
        raise RuntimeError(f'Invalid reply for step {index}: {line!r}')
    return int(match[1])


def replay(exe, frames):
    # Pretend the bench button is pressed 1 ms after the disarmed handshake.
    script = ['0 0 HELLO', '1 1', '60 1 ARM']
    for i, f in enumerate(frames):
        script.append(f"{60+f['ms']} 1 {packet(i, f['target'])}")
    script.append('6060 1 STOP')
    data = subprocess.check_output([str(exe)], input='\n'.join(script)+'\n', text=True)
    rows = data.splitlines()
    if (len(rows) != len(script) or rows[:3] != ['0 NEXUS/1 IDLE', '0 -', '1500 ARMED']
            or rows[-1] != '0 OFF'):
        raise RuntimeError("Unexpected controller handshake or shutdown")
    result = []
    for i, f in enumerate(frames):
        pwm, ack = rows[i+3].split(' ', 1)
        output = read_ack(ack, i)
        if int(pwm) != output:
            raise RuntimeError("Driver and controller disagree")
        result.append(dict(f, output=output))
    return result


def build_trace():
    frames = valid_wave(json.loads(subprocess.check_output(['node', str(ROOT/'bench/trajectory.js')])))
    with tempfile.TemporaryDirectory() as tmp:
        binary = Path(tmp)/'receiver'
        subprocess.run(['c++', '-std=c++17', '-Wall', '-Wextra', '-Werror', '-pedantic',
                        str(ROOT/'bench/desktop.cpp'), '-o', str(binary)], check=True)
        return replay(binary, frames)


def render(frames):
    return TEMPLATE.read_text(encoding='utf-8').replace('/*FRAMES*/[]', json.dumps(frames,separators=(',',':')))


def demo():
    print('Offline only • 3 × 3 simulation → centre cell → desktop controller', flush=True)
    frames = build_trace()
    BUILD.mkdir(exist_ok=True)
    page = BUILD / 'Bench.html'
    page.write_text(render(frames), encoding='utf-8')
    with (BUILD/'bench.csv').open('w', newline='') as f:
        writer = csv.writer(f)
        writer.writerow(['time_ms', 'centre_sim_units', 'request_us', 'controller_us'])
        for r in frames:
            writer.writerow([r['ms'], r['heights'][4], r['target'], r['output']])
    out = [r['output'] for r in frames]
    print(f'{len(frames)} ACKs • {min(out)}–{max(out)} µs • STOP acknowledged • PWM off')
    print(f'Open {page}')


class SerialPort:
    """One local POSIX tty. No port discovery or reconnect on the motion path."""
    def __init__(self, path, boot_delay=2.5):
        self.path, self.boot_delay = path, boot_delay

    def __enter__(self):
        self.fd = os.open(self.path, os.O_RDWR | os.O_NOCTTY | os.O_NONBLOCK)
        try:
            if not os.isatty(self.fd):
                raise ValueError("Not a serial terminal")
            import fcntl
            if hasattr(termios, "TIOCEXCL"):
                fcntl.ioctl(self.fd, termios.TIOCEXCL)
            tty.setraw(self.fd, termios.TCSANOW)
            conf = termios.tcgetattr(self.fd)
            conf[2] = termios.CS8 | termios.CREAD | termios.CLOCAL
            conf[4] = conf[5] = termios.B115200
            termios.tcsetattr(self.fd, termios.TCSANOW, conf)
            time.sleep(self.boot_delay)  # USB serial adapters can reset the board.
            termios.tcflush(self.fd, termios.TCIOFLUSH)
            return self
        except BaseException:
            os.close(self.fd)
            raise

    def __exit__(self, *args):
        os.close(self.fd)

    def exchange(self, command, timeout=.18):
        data = (command+'\n').encode('ascii')
        end = time.monotonic()+timeout
        if os.write(self.fd, data) != len(data):
            raise RuntimeError('Incomplete write')
        line = bytearray()
        while len(line) < 64:
            left = end - time.monotonic()
            if left <= 0 or not select.select([self.fd], [], [], left)[0]:
                raise TimeoutError(f'No complete reply for {command}')
            ch = os.read(self.fd, 1)
            if not ch:
                raise ConnectionError('USB disconnected')
            if ch == b'\n':
                return line.rstrip(b'\r').decode('ascii')
            line += ch
        raise RuntimeError('Reply too long')


def send_run(link, targets):
    if link.exchange('HELLO', .7) != 'NEXUS/1 IDLE':
        raise RuntimeError('No idle Nexus v1 device. Release the button and check the port.')
    try:
        if targets:
            print('Press and HOLD the enable button now. Release to cancel.', flush=True)
            deadline = time.monotonic()+12
            while True:
                if time.monotonic() >= deadline:
                    raise TimeoutError('Button not pressed in time')
                state = link.exchange('ARM')
                if state == 'ARMED':
                    break
                if state != 'WAIT':
                    raise RuntimeError(f'Arm failed: {state}')
                time.sleep(.08)
            print('Armed • pulse commands only • no position feedback', flush=True)
            started = time.monotonic()
            for i, target in enumerate(targets):
                delay = started + i*DT - time.monotonic()
                if delay < -.045:
                    raise TimeoutError('Host late. Ending motion instead of catching up.')
                if delay > 0:
                    time.sleep(delay)
                if time.monotonic() - (started+i*DT) > .045:
                    raise TimeoutError('Missed send deadline')
                value = read_ack(link.exchange(packet(i, target)), i)
                if i%10 == 0:
                    print(f'{i*DT:5.2f} s    target {target} µs    controller {value} µs', flush=True)
            time.sleep(DT)
    finally:
        # Do not mask an earlier USB exception. Hardware timeout is independent.
        failed = sys.exc_info()[0] is not None
        try:
            if link.exchange('STOP') != 'OFF':
                raise RuntimeError('Missing OFF reply')
        except (OSError, RuntimeError, ValueError):
            print('Shutdown unconfirmed. Release enable and cut servo power.', file=sys.stderr)
            if not failed:
                raise
    print('OFF acknowledged. Release enable and switch off the servo supply.')


def run():
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    sub = parser.add_subparsers(dest='cmd', required=True)
    sub.add_parser('demo', help='Rebuild the offline replay using Node and a C++17 compiler')
    sub.add_parser('ports', help='List possible serial devices without opening them')
    for name in ['probe', 'neutral', 'wave']:
        p = sub.add_parser(name, allow_abbrev=False, help={
            'probe':'Disarmed identity check', 'neutral':'Hold 1500 µs for two seconds',
            'wave':'Replay the centre cell for six seconds'}[name])
        p.add_argument('--port', required=True)
        if name != 'probe':
            p.add_argument('--enable', action='store_true', required=True,
                           help='Confirm an unloaded, checked bench setup')
    args = parser.parse_args()
    if args.cmd == 'demo':
        return demo()
    if args.cmd == 'ports':
        ports = sorted(path for pattern in ['/dev/cu.*', '/dev/ttyUSB*', '/dev/ttyACM*']
                       for path in glob.glob(pattern))
        print('\n'.join(ports) or 'No matching serial ports.')
        return
    if not re.fullmatch(r'/dev/(cu\.[A-Za-z0-9._-]+|tty(USB|ACM)[0-9]+)', args.port):
        parser.error('Specify the exact USB serial device shown by ports.')
    targets = []
    if args.cmd == 'neutral':
        targets = [1500]*40
    elif args.cmd == 'wave':
        frames = valid_wave(json.loads(TRACE.read_text()))
        targets = [f['target'] for f in frames]
    print('Keep enable released until prompted. Keep the power switch within reach.', flush=True)
    with SerialPort(args.port) as port:
        send_run(port, targets)


if __name__ == '__main__':
    try:
        run()
    except KeyboardInterrupt:
        sys.exit('Interrupted. Release enable and switch off servo power.')
    except (RuntimeError, ValueError, OSError, subprocess.CalledProcessError) as e:
        sys.exit(f'Nexus stopped: {e}')
