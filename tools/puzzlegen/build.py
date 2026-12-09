#!/usr/bin/env python3
"""Turn generator output (one or more .jsonl files) into src/06_puzdata.js.

Usage:  python3 build.py OUT.js VERSION file1.jsonl [file2.jsonl ...]

- removes duplicates (same position)
- keeps one-move puzzles that aren't mates to at most 15% of the set
- spreads the difficulty estimates evenly over ratings 500–2400 (keeping their order),
  so every level has plenty of puzzles
"""
import json, random, sys

out, version, files = sys.argv[1], int(sys.argv[2]), sys.argv[3:]
seen, P = set(), []
for f in files:
    for line in open(f):
        line = line.strip()
        if not line:
            continue
        p = json.loads(line)
        k = p["f"].split(" ")[0] + p["f"].split(" ")[1]
        if k in seen:
            continue
        seen.add(k)
        P.append(p)

rnd = random.Random(7)
one = [p for p in P if len(p["m"]) == 1 and "mate" not in p]
rest = [p for p in P if p not in one]
rnd.shuffle(one)
cap = int(0.15 * (len(rest) / 0.85))
P = rest + one[:cap]

P.sort(key=lambda p: (p["r"], rnd.random()))
n = len(P)
for i, p in enumerate(P):
    p["r"] = int(round((500 + 1900 * i / max(1, n - 1) + rnd.randint(-25, 25)) / 10) * 10)
rnd.shuffle(P)          # the site picks by rating; order in the file doesn't matter
P.sort(key=lambda p: p["r"])

with open(out, "w") as fh:
    fh.write("/* MateIQ puzzles — generated with Stockfish 16 by tools/puzzlegen (do not edit by hand) */\n")
    fh.write("const ZDV=%d;\n" % version)
    fh.write("const ZD=" + json.dumps(P, separators=(",", ":")) + ";\n")

from collections import Counter
print(n, "puzzles")
print("moves:", sorted(Counter((len(p["m"]) + 1) // 2 for p in P).items()))
print("themes:", Counter(t for p in P for t in p["t"]).most_common())
print("ratings:", sorted(Counter(p["r"] // 200 * 200 for p in P).items()))
