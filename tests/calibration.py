import csv
import importlib.util
from pathlib import Path
import tempfile
import unittest
root=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('cal',root/'hardware/analyse_calibration.py')
cal=importlib.util.module_from_spec(spec);spec.loader.exec_module(cal)
class CalibrationTest(unittest.TestCase):
    def test_blank(self):
        self.assertEqual(cal.analyse(root/'hardware/calibration.csv')['status'],'no measured data')
    def test_fixture(self):
        # Explicitly synthetic dataset to test calculations, never a physical measurement.
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/'fixture.csv'
            with p.open('w',newline='') as f:
                w=csv.writer(f);w.writerow(['cell','cycle','direction','point','pulse_us','height_mm'])
                for i in range(1,11):
                    for direction in ('up','down'):
                        for j in range(1,6):
                            w.writerow(['centre',i,direction,j,1460+(j-1)*20,j+.01*i+(.1 if direction=='up' else 0)])
            r=cal.analyse(p)['cells'][0]
            self.assertTrue(r['complete_five_setpoints'])
            self.assertTrue(r['repeatability_target_met'])
            self.assertEqual(r['points'][0]['hysteresis_mm'],.1)
            with p.open('a') as f:f.write('centre,1,up,1,1460,1.1\n')
            with self.assertRaises(ValueError):cal.analyse(p)
if __name__=='__main__':unittest.main(verbosity=2)
