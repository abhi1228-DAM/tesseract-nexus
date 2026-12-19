"""Offline analysis of measured calibration data. Never sends servo commands."""
import argparse
import csv
import json
import math
from collections import defaultdict
from pathlib import Path
from statistics import mean


def analyse(path):
    groups = defaultdict(list)
    incomplete = 0
    seen = set()
    with Path(path).open(newline='') as f:
        for row in csv.DictReader(f):
            required = ['cell', 'cycle', 'direction', 'point', 'pulse_us', 'height_mm']
            if not all(row.get(k, '').strip() for k in required):
                incomplete += 1
                continue
            direction = row['direction']
            if direction not in ('up', 'down'):
                raise ValueError('direction must be up or down')
            k = row['cell'], int(row['cycle']), direction, int(row['point'])
            if k in seen or k[1] < 1 or not 1 <= k[3] <= 5:
                raise ValueError('duplicate or invalid trial')
            seen.add(k)
            pulse, h = float(row['pulse_us']), float(row['height_mm'])
            if not (math.isfinite(pulse) and math.isfinite(h) and 1450 <= pulse <= 1550):
                raise ValueError('measurement outside the current bench pulse range or non-finite')
            groups[(row['cell'], pulse, direction)].append(h)
    if not groups:
        return {'status': 'no measured data', 'blank_or_incomplete': incomplete}
    cells = defaultdict(dict)
    for (cell, pulse, direction), values in groups.items():
        cells[cell].setdefault(pulse, {})[direction] = dict(
            count=len(values), mean_mm=round(mean(values), 4),
            repeatability_mm=round(max(values)-min(values), 4))
    output = []
    for cell, points in sorted(cells.items()):
        result = []
        for pulse, values in sorted(points.items()):
            up, down = values.get('up'), values.get('down')
            gap = abs(up['mean_mm']-down['mean_mm']) if up and down else None
            result.append(dict(pulse_us=pulse, directions=values,
                               hysteresis_mm=round(gap, 4) if gap is not None else None))
        paired = len(result) == 5 and all(
            set(p['directions']) == {'up', 'down'} and
            all(d['count'] == 10 for d in p['directions'].values()) for p in result)
        # Proposed repeatability target only. Never use it as motor authorization.
        repeatable = paired and all(
            d['repeatability_mm'] <= .5 for p in result for d in p['directions'].values())
        output.append(dict(cell=cell, complete_five_setpoints=paired,
                           repeatability_target_met=repeatable, points=result))
    return {'status': 'analysis only', 'blank_or_incomplete': incomplete, 'cells': output}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('csv')
    args = parser.parse_args()
    try:
        print(json.dumps(analyse(args.csv), indent=2, allow_nan=False))
    except (ValueError, KeyError, OSError) as e:
        parser.exit(2, f'Calibration rejected: {e}\n')
