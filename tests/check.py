"""Run from anywhere using python3 tests/check.py. No hardware or network."""
import contextlib
import io
import json
import os
from pathlib import Path
import pty
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import nexus

def compile_cpp(src, dest):
    subprocess.run(['c++', '-std=c++17', '-Wall', '-Wextra', '-Werror', '-pedantic',
                    '-I', str(ROOT/'tests'), str(ROOT/src), '-o', str(dest)], check=True)


class Tests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        cls.addClassCleanup(cls.tmp.cleanup)
        cls.path = Path(cls.tmp.name)
        for src in ['bench/desktop', 'tests/serial', 'tests/faults']:
            compile_cpp(src+'.cpp', cls.path/Path(src).name)

    def drive(self, *extra, armed=True):
        pre = ['0 0 HELLO', '1 1', '60 1 ARM'] if armed else []
        return subprocess.check_output([self.path/'desktop'], text=True,
            input='\n'.join([*pre, *extra])+'\n').splitlines()[len(pre):]

    def test_simulator_regression(self):
        sim = ROOT/'sim'
        self.assertEqual(subprocess.check_output(['node','test.js'],cwd=sim),
                         (sim/'trials.csv').read_bytes())
        subprocess.run(['node','smoke.js'], cwd=sim, check=True)

    def test_replay_ui(self):
        subprocess.run(['node','tests/replay.js'], cwd=ROOT, check=True)

    def test_trace(self):
        generated = json.loads(subprocess.check_output(['node',ROOT/'bench/trajectory.js']))
        frames = nexus.valid_wave(json.loads(nexus.TRACE.read_text()))
        self.assertEqual(frames, generated)
        out = nexus.replay(self.path/'desktop', frames)
        self.assertTrue(all(1450<=f['output']<=1550 for f in out))
        self.assertTrue(any(f['target']!=f['output'] for f in out))
        self.assertEqual(nexus.render(out),(ROOT/'Nexus-Bench.html').read_text(encoding='utf-8'))

    def test_corrupt_inputs(self):
        frames = json.loads(nexus.TRACE.read_text())
        for key,value in [('target',1580),('target',True),('heights',[float('nan')]*9),('ms',33)]:
            with self.assertRaises(ValueError):
                nexus.valid_wave([{**frames[0],key:value}]+frames[1:])
        for reply in ['ACK 0001 1500','ERR TIMEOUT','ACK 0000 0000','ACK 0000 1500 junk']:
            with self.assertRaises(RuntimeError):
                nexus.read_ack(reply,0)

    def test_arm_sequence(self):
        self.assertEqual(self.drive('0 1 HELLO','1 1 ARM','2 1 SET 0000 1500',armed=False),
                         ['0 ERR HELD','0 ERR STATE','0 ERR STATE'])
        self.assertEqual(self.drive('0 0 HELLO','1 0 ARM','2 1 ARM','52 1 ARM',armed=False),
                         ['0 NEXUS/1 IDLE','0 WAIT','0 WAIT','1500 ARMED'])
        self.assertEqual(self.drive('0 0 HELLO','1 1','15000 1 ARM',armed=False)[-1],
                         '0 ERR STATE')

    def test_last_valid_request_only(self):
        self.assertEqual(self.drive('61 1 SET 0000 1550','80 1','120 1','360 1','361 1'),
                         ['1500 ACK 0000 1500','1505 -','1515 -','1550 -','0 ERR TIMEOUT'])

    def test_release_does_not_restart(self):
        self.assertEqual(self.drive('65 0','140 1','210 1 ARM','220 1 SET 0000 1500'),
                         ['0 ERR RELEASED','0 -','0 ERR STATE','0 ERR STATE'])

    def test_malformed_or_replayed(self):
        for frame in ['SET 0000 1451x','SET 0000 1500\r','SET 0000 15a0',
                      'SET 0000 1449','SET 0000 1551','a'*48,'SET 0001 1500','ARM']:
            self.assertTrue(self.drive('65 1 '+frame)[0].startswith('0 ERR'),frame)
        self.assertEqual(self.drive('65 1 SET 0000 1500','70 1 SET 0000 1500')[-1],
                         '0 ERR SEQ')

    def test_time_limit(self):
        lines = [f'{60+100*i} 1 SET {i:04d} 1500' for i in range(100)]
        self.assertEqual(self.drive(*lines,'10060 1')[-1],'0 ERR LIMIT')

    def test_faults_and_rollover(self):
        subprocess.run([self.path/'faults'],check=True)

    def test_cli_interlock(self):
        for mode in ['neutral','wave']:
            r = subprocess.run([sys.executable,str(ROOT/'nexus.py'),mode,'--port','/dev/cu.fake'],
                               capture_output=True,text=True)
            self.assertEqual(r.returncode,2)
            self.assertIn('--enable',r.stderr)

    def test_stop_on_bad_ack(self):
        class Broken:
            def __init__(self): self.calls=[]
            def exchange(self,cmd,*args):
                self.calls.append(cmd)
                return {'HELLO':'NEXUS/1 IDLE','ARM':'ARMED','STOP':'OFF'}.get(cmd,'ACK 0003 1500')
        b = Broken()
        with contextlib.redirect_stdout(io.StringIO()), self.assertRaises(RuntimeError):
            nexus.send_run(b,[1500])
        self.assertEqual(b.calls,['HELLO','ARM','SET 0000 1500','STOP'])

    def test_usb_protocol_using_local_pty(self):
        # No external devices. Real termios I/O runs against a desktop sketch build.
        master, slave = pty.openpty()
        try:
            with nexus.SerialPort(os.ttyname(slave),boot_delay=0) as link:
                proc = subprocess.Popen([self.path/'serial'],stdin=master,stdout=master)
                try:
                    targets = [f['target'] for f in json.loads(nexus.TRACE.read_text())]
                    with contextlib.redirect_stdout(io.StringIO()):
                        nexus.send_run(link,targets)
                    self.assertEqual(proc.wait(timeout=2),0)
                finally:
                    if proc.poll() is None:
                        proc.kill()
                        proc.wait()
        finally:
            os.close(master)
            os.close(slave)


if __name__ == '__main__':
    unittest.main(verbosity=2)
