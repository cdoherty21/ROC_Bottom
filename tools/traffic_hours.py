"""Read FHWA 2025 TMAS volumes for the four lanes at NY 31 station 004341."""
from collections import defaultdict
from datetime import date
from pathlib import Path
from zipfile import ZipFile
import sys


def profiles(folder):
    paths = sorted(Path(folder).glob('???_2025_ccs_data.zip'))
    assert len(paths) == 12
    days = defaultdict(dict)
    for archive in paths:
        with ZipFile(archive) as z:
            with z.open(next(f for f in z.namelist() if f.startswith('NY_') and f.endswith('.VOL'))) as f:
                for line in f:
                    fields = line.strip().split(b'|')
                    if fields[3] != b'004341' or fields[1] != b'36':
                        continue
                    day = date(*map(int,fields[6:9]))
                    lane = (int(fields[4]),int(fields[5]))
                    assert day.year == 2025 and lane not in days[day]
                    if len(fields)==36 and all(n.isdigit() for n in fields[12:]):
                        days[day][lane] = list(map(int,fields[12:]))
    groups = [[],[]]
    for day, lanes in days.items():
        if set(lanes)=={(3,1),(3,2),(7,1),(7,2)}:
            groups[day.weekday()>=5].append(list(map(sum,zip(*lanes.values()))))
    for group in groups:
        print(len(group), 'complete days', [round(sum(hour)/len(group),2) for hour in zip(*group)])


if __name__=='__main__':
    profiles(sys.argv[1])
