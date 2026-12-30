"""Baut js/daten.js aus der Ausgabe des Solvers (werkzeug/solver.c).

    gcc -O2 -fopenmp -o /tmp/solver werkzeug/solver.c -lm
    (cd /tmp && ./solver)                      # schreibt W2.bin und Hf2.txt, dauert einige Minuten
    python3 werkzeug/daten_bauen.py /tmp/W2.bin /tmp/Hf2.txt

Die Gewinnchancen stehen mit 16 Bit je Wert (base64) in der Datei, die Schlusszug-Tabelle mit acht Stellen.
"""
import base64
import pathlib
import struct
import sys

quelle_w, quelle_h = sys.argv[1], sys.argv[2]
roh = open(quelle_w, "rb").read()
werte = struct.unpack("<%dd" % (len(roh) // 8), roh)
assert len(werte) == 120 * 120 * 2 and all(0 <= w <= 1 for w in werte)
b = bytearray()
for w in werte:
    q = int(round(w * 65535))
    b += bytes((q & 255, q >> 8))
hf = [float(x) for x in open(quelle_h).read().split()]
assert len(hf) == 201
ziel = pathlib.Path(__file__).resolve().parent.parent / "js" / "daten.js"
with open(ziel, "w", encoding="utf-8") as f:
    f.write("/*\n * Die große Tabelle des Solvers: Gewinnchance dessen, der am Zug ist, für alle Stände von 0 bis 5.950\n")
    f.write(" * (120 x 120 x 2 Werte, je 16 Bit, base64). Reihenfolge: [eigener Stand][Stand des Gegners][0 = würfelt in der\n")
    f.write(" * Runde zuerst, 1 = danach]. Gerechnet mit werkzeug/solver.c (README „Der Solver“). Nicht von Hand ändern.\n */\n")
    f.write('export const W_B64 = "' + base64.b64encode(bytes(b)).decode() + '";\n\n')
    f.write("/** Schlusszug: Chance, einen Rückstand noch aufzuholen (mehr Punkte: Sieg, genau gleich: halber Sieg). SCHLUSS[Rückstand / 50] */\n")
    f.write("export const SCHLUSS = [" + ", ".join("%.8f" % x for x in hf) + "];\n")
print("js/daten.js geschrieben:", len(base64.b64encode(bytes(b))), "Zeichen Tabelle")
