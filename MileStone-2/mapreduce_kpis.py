"""MapReduce job: total impressions, clicks, spend, conversions and revenue per platform.

Run it two ways:
  1) In parallel on this computer, from Python:   run_job("data/ads_1m.csv")
  2) As a Hadoop Streaming job, or a Unix pipe for testing:
       cat data/ads_10k.csv | python3 mapreduce_kpis.py map | sort | python3 mapreduce_kpis.py reduce
"""
import math
import os
import sys
from itertools import groupby
from multiprocessing import Pool

# CSV columns: date,campaign,platform,impressions,clicks,spend,conversions,revenue,age,gender,city,device
KEY_COLUMN = 2                  # platform
VALUE_COLUMNS = slice(3, 8)     # impressions ... revenue


def mapper(line):
    """One CSV line in, one (key, values) pair out."""
    parts = line.split(",")
    return parts[KEY_COLUMN], [float(x) for x in parts[VALUE_COLUMNS]]


def reducer(key, values_list):
    """All the value lists for one key in, their column totals out."""
    return key, [sum(column) for column in zip(*values_list)]


def map_task(split):
    """Map one block of the file, and combine (add up) the pairs before sending them on."""
    path, start, end = split
    with open(path, "rb") as f:
        f.seek(start)
        block = f.read(end - start) + f.readline()   # finish the last line of the block
    lines = block.decode("utf-8").split("\n")
    if start > 0:
        lines = lines[1:]           # the first (partial) line belongs to the previous block
    combined = {}
    for line in lines:
        if not line or line.startswith("date,"):
            continue                # skip blank lines and the header
        key, values = mapper(line)
        if key in combined:
            combined[key] = [a + b for a, b in zip(combined[key], values)]
        else:
            combined[key] = values
    return combined


def run_job(path, workers=None, block_mb=32):
    workers = workers or os.cpu_count()
    size = os.path.getsize(path)
    n_blocks = max(workers, math.ceil(size / (block_mb * 1e6)))
    edges = [size * i // n_blocks for i in range(n_blocks + 1)]
    splits = [(path, edges[i], edges[i + 1]) for i in range(n_blocks)]

    with Pool(workers) as pool:                       # MAP + COMBINE, in parallel
        map_outputs = pool.map(map_task, splits)

    shuffled = {}                                     # SHUFFLE: group by key
    for output in map_outputs:
        for key, values in output.items():
            shuffled.setdefault(key, []).append(values)

    return dict(reducer(key, values) for key, values in sorted(shuffled.items()))   # REDUCE


if __name__ == "__main__":                            # Hadoop Streaming mode
    if sys.argv[1] == "map":
        for line in sys.stdin:
            line = line.rstrip("\n")
            if line and not line.startswith("date,"):
                key, values = mapper(line)
                print(key, *values, sep="\t")
    elif sys.argv[1] == "reduce":                     # input arrives sorted by key
        rows = (line.rstrip("\n").split("\t") for line in sys.stdin)
        for key, group in groupby(rows, key=lambda r: r[0]):
            key, totals = reducer(key, [[float(v) for v in r[1:]] for r in group])
            print(key, *totals, sep="\t")
