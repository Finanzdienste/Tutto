"""Verpackt die Ausgabe von werkzeug/stapel.c nach js/stapeldaten.js (README „Der echte Stapel“).

    python3 werkzeug/stapel_bauen.py /tmp            # Ordner mit antwort.bin, erste.bin und schluss.bin; braucht numpy

Ausgerechnet sind 55 Kartenzahlen x 11 Kartenarten x 28.800 Stände, zusammen 17 Millionen Werte. Fast alles davon steckt in
wenigen Mustern (Singulärwertzerlegung, RANG = 12), und jedes Muster ist über die Stände glatt: Es reicht ein Gitter, das zum
Ziel hin feiner wird (KNOTEN). So passt es in 45 kB. Was dabei verloren geht, druckt das Programm am Ende.

    Wirkung(Karte, Karten im Stapel, Stand) = Summe über die Muster: GEWICHT[Muster][Karte][Stützstelle] * FELD[Muster][Stand]
"""
import base64
import math
import os
import pathlib
import sys

import numpy as np

ordner = pathlib.Path(sys.argv[1])
NS, NC, RANG = 120, 11, 12
KNOTEN = np.array([*range(0, 80, 8), *range(80, 100, 4), *range(100, 110, 2), *range(110, 120)])
STUETZ = [*range(1, 23), 24, 26, 28, 31, 34, 38, 42, 46, 50, 55]
VOLL = np.array([5, 5, 5, 5, 5, 5, 10, 5, 5, 5, 1])
P = VOLL / 56
MEHR = 0.041                       # so viele Karten braucht ein Zug im Schnitt über die erste hinaus (nach einem Tutto)

A = np.fromfile(ordner / 'antwort.bin', dtype=np.float32).reshape(-1, NS, NS, 2, NC).astype(np.float64)
ERSTE = np.fromfile(ordner / 'erste.bin', dtype=np.float32).reshape(NS, NS, 2, NC).astype(np.float64)
KMAX = A.shape[0]


def wirkung(n):
    """Wirkung je Stand und Karte, wenn noch n Karten im Stapel liegen: gemittelt darüber, wie viele Züge sie reichen."""
    if n == 1:
        return ERSTE
    k = np.arange(1, n + 1)
    lg = np.array([-MEHR * x + (n - x) * math.log(MEHR * x) - math.lgamma(n - x + 1) for x in k])
    w = np.exp(lg - lg.max())
    w /= w.sum()
    out = np.zeros((NS, NS, 2, NC))
    for x, g in zip(k, w):
        if g > 1e-6:
            out += g * (A[x - 1] if x <= KMAX else 0.5 * (A[KMAX - 1] + A[KMAX - 2]))
    return out


def schwankung(n):
    """So stark schwankt der Anteil jeder Karte, wenn n Karten übrig sind (Ziehen ohne Zurücklegen)."""
    return np.sqrt(P * (1 - P) / n * (56 - n) / 55)


alle = {n: wirkung(n) for n in range(1, 56)}
gewicht = {n: schwankung(n) * (1.0 if n >= 24 else 0.55) for n in alle}      # eine Partie zu zweit braucht im Schnitt 32 Karten
i = np.arange(NS)[:, None] - np.arange(NS)[None, :]
dichte = np.sqrt(0.15 + np.exp(-(i / 35.0) ** 2 / 2))[:, :, None].repeat(2, 2)      # weit auseinander liegen die Stände selten
M = np.concatenate([(alle[n] * gewicht[n]).transpose(3, 0, 1, 2).reshape(NC, -1) for n in alle])
MD = M * dichte.reshape(-1)
ev, Q = np.linalg.eigh(MD @ MD.T)
Q = Q[:, np.argsort(ev)[::-1][:RANG]]
Q *= np.where(Q.sum(0) < 0, -1, 1)                                               # Vorzeichen festlegen
muster = (Q.T @ M).reshape(RANG, NS, NS, 2)

R = np.zeros((NS, len(KNOTEN)))                                                  # Gitter -> alle Stände, geradlinig dazwischen
for a in range(NS):
    j = min(np.searchsorted(KNOTEN, a, side='right') - 1, len(KNOTEN) - 2)
    t = (a - KNOTEN[j]) / (KNOTEN[j + 1] - KNOTEN[j])
    R[a, j], R[a, j + 1] = 1 - t, t
RP = np.linalg.pinv(R)
g = np.einsum('ia,rabp,jb->rpij', RP, muster, RP)
gmax = np.abs(g).max(axis=(1, 2, 3))
feld = np.round(g / gmax[:, None, None, None] * 127).astype(np.int8)

W = np.stack([Q[(n - 1) * NC:n * NC].T / gewicht[n] for n in STUETZ], axis=2)       # [Muster][Karte][Stützstelle]
W -= (W * P[None, :, None]).sum(1, keepdims=True)                                 # voller Stapel: keine Wirkung
W *= gmax[:, None, None] / 127
wmax = np.abs(W).max(axis=(1, 2))
gew = np.round(W / wmax[:, None, None] * 32767).astype('<i2')

S = np.fromfile(ordner / 'schluss.bin', dtype=np.float64).reshape(201, 1 + 2 * NC)[:, 1 + NC:].copy()
S[0] = 0
S -= (S * P).sum(1, keepdims=True)
schluss = np.round(S * 32767).astype('<i2')

b64 = lambda x: base64.b64encode(x.tobytes()).decode()
ziel = pathlib.Path(__file__).resolve().parent.parent / 'js' / 'stapeldaten.js'
with open(ziel, 'w', encoding='utf-8') as f:
    f.write('/*\n * Der echte Stapel: Wie sich die Gewinnchance verschiebt, je nachdem, was noch im Stapel liegt. Gerechnet mit\n')
    f.write(' * werkzeug/stapel.c, verpackt mit werkzeug/stapel_bauen.py, ausgepackt in js/logik.js (nachZug). Nicht von Hand ändern.\n */\n')
    f.write(f'export const RANG = {RANG};\n')
    f.write('/** Stände (50er-Schritte), zu denen Werte da sind; dazwischen geradlinig. */\n')
    f.write(f'export const KNOTEN = {[int(x) for x in KNOTEN]};\n')
    f.write('/** Karten im Stapel, zu denen Gewichte da sind. */\n')
    f.write(f'export const STUETZ = {STUETZ};\n')
    f.write('/** [Muster][Position][eigener Stand][Stand des Gegners], je 8 Bit. */\n')
    f.write(f'export const FELD_B64 = "{b64(feld)}";\n')
    f.write('/** [Muster][Karte][Stützstelle], je 16 Bit, mal GEWICHT_MASS[Muster]. */\n')
    f.write(f"export const GEWICHT_MASS = [{', '.join('%.6g' % (x / 32767) for x in wmax)}];\n")
    f.write(f'export const GEWICHT_B64 = "{b64(gew)}";\n')
    f.write('/** Letzter Zug: [Rückstand / 50][Karte], je 16 Bit, geteilt durch 32767. */\n')
    f.write(f'export const SCHLUSS_KARTE_B64 = "{b64(schluss)}";\n')
print('js/stapeldaten.js geschrieben:', os.path.getsize(ziel), 'Byte')


def aus_der_app(n):
    """Dieselbe Wirkung, wie die App sie auspackt."""
    z = min(max(np.searchsorted(STUETZ, n, side='right') - 1, 0), len(STUETZ) - 2)
    t = (n - STUETZ[z]) / (STUETZ[z + 1] - STUETZ[z])
    w = (gew[:, :, z] * (1 - t) + gew[:, :, z + 1] * t) * (wmax[:, None] / 32767)
    return np.einsum('ai,cpij,bj->abpc', R, np.einsum('rc,rpij->cpij', w, feld.astype(np.float64)), R)


rng = np.random.default_rng(1)
karten = np.repeat(np.arange(NC), VOLL)
for n in (3, 8, 15, 20, 25, 35, 45):
    e2 = t2 = 0
    app = aus_der_app(n)
    for _ in range(40):
        d = np.bincount(rng.permutation(karten)[:n], minlength=NC) / n - P
        soll = alle[n] @ d
        e2 += (((app @ d - soll) * dichte) ** 2).sum() / (dichte ** 2).sum()
        t2 += ((soll * dichte) ** 2).sum() / (dichte ** 2).sum()
    print(f'  noch {n:2d} Karten: Die Chance verschiebt sich um {100 * math.sqrt(t2 / 40):.2f} Prozentpunkte, durchs Verpacken fehlen {100 * math.sqrt(e2 / 40):.3f}')
if len(sys.argv) > 2:                                                            # zum Nachmessen: beide Tabellen ausgeschrieben
    with open(ordner / 'app.bin', 'wb') as fa, open(ordner / 'genau.bin', 'wb') as fg:
        for n in range(1, 56):
            fa.write(aus_der_app(n).astype('<f4').tobytes())
            fg.write(alle[n].astype('<f4').tobytes())
