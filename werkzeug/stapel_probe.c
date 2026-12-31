// Gegenprobe für den echten Stapel ohne jede Näherung: Lagen millionenfach zu Ende spielen (README „Der echte Stapel“).
//
//   gcc -O3 -march=native -ffast-math -fopenmp -o /tmp/probe werkzeug/stapel_probe.c -lm
//   cd /tmp                                         # braucht W2.bin von solver.c
//   ./probe lagen 80 > lagen.txt                    # Entscheidungen aus zufälligen Partien, je zwei Möglichkeiten
//   ./probe spielen 4e6 lagen.txt > stapel-gespielt.txt    # jede Möglichkeit so oft zu Ende gespielt, danach nach tests/ kopieren
//   ./probe start 1e7                               # ganze Partien ab 0 : 0
//
// Beide Seiten spielen danach nach der Tabelle, ohne Karten zu zählen. Das verschenkt je Partie rund 0,1 Prozentpunkte, bei
// beiden Möglichkeiten gleich viel – für den Unterschied zwischen ihnen fällt es nicht ins Gewicht.
// Je Zeile: Stand, Gegner (50er-Schritte), Position, letzter Zug?, Karte, Karten im Stapel, davon je Art (11 Zahlen),
// dann zwei Möglichkeiten (0 aufhören, 1 weiterwürfeln, 2 neue Karte; Würfel; Punkte / 50), Unterschied, Zufallsfehler.
#define main solver_main
#include "solver.c"
#undef main
#include <stdint.h>
#define NC 11
static const int VOLL[NC] = {5,5,5,5,5,5,10,5,5,5,1};
static const int BON[5] = {4, 6, 8, 10, 12};

typedef struct { int I; float *u, *st, *neu; } Zug;     // u[(c*7+n)*(I+1)+i]
static Zug Z[NS][NS][2], F[NS + 1 + DMAX + 400];        // F[d + NS]: letzter Zug bei Rückstand d
static Turn **ts;

static void ablegen(Zug *z, const Turn *t) {
  int I = z->I = t->I, L = I + 1; z->u = malloc(sizeof(float) * 42 * L); z->st = malloc(sizeof(float) * L); z->neu = malloc(sizeof(float) * L);
  for (int c = 0; c < 6; c++) for (int n = 1; n <= 6; n++) for (int i = 0; i <= I; i++) z->u[(c * 7 + n) * L + i] = (float)UX(t, c, 0, n, i);
  for (int i = 0; i <= I; i++) { z->st[i] = (float)t->stop[0][i]; z->neu[i] = (float)t->NEW[0][i]; }
}

static uint64_t rs[2];
#pragma omp threadprivate(rs)
static inline uint64_t rot(uint64_t x, int k) { return (x << k) | (x >> (64 - k)); }
static inline uint64_t zieh(void) { uint64_t s0 = rs[0], s1 = rs[1], r = s0 + s1; s1 ^= s0; rs[0] = rot(s0, 55) ^ s1 ^ (s1 << 14); rs[1] = rot(s1, 36); return r; }
static inline double rnd(void) { return (zieh() >> 11) * (1.0 / 9007199254740992.0); }

// Wurf mit n Würfeln: Nummer der Menge oder -1 (Niete). Tabelle mit 6^n Einträgen, exakt.
static int16_t *WURF[7]; static int WURFZ[7];
static void baue_wurf(void) {
  for (int n = 1; n <= 6; n++) {
    int tot = 1; for (int i = 0; i < n; i++) tot *= 6; WURFZ[n] = tot; WURF[n] = malloc(2 * tot); int x = 0;
    for (int s = 0; s < nsets[n]; s++) { int k = (int)lround(sets[n][s].p * tot); for (int q = 0; q < k; q++) WURF[n][x++] = s; }
    int k0 = (int)lround(pnull[n] * tot); for (int q = 0; q < k0; q++) WURF[n][x++] = -1;
    if (x != tot) { fprintf(stderr, "Würfe n=%d: %d statt %d\n", n, x, tot); exit(1); }
  }
}
static double pFs[FMAX + 1];

typedef struct { int st[2], schluss, dran; int n[NC], N; } Sp;

// Spielt den Zug ab "Punkte i, Karte c, n Würfel" (n = 0: neue Karte ziehen) zu Ende. Gibt 1 zurück, wenn das Spiel durch Kleeblatt gewonnen ist, sonst 0; *pi = Punkte des Zugs.
static int zug(Sp *s, int c, int n, int i, int *pi) {
  const int ich = s->dran;
  for (;;) {
    if (n == 0) {
      if (s->N == 0) { for (int q = 0; q < NC; q++) s->n[q] = VOLL[q]; s->N = 56; }
      int x = (int)(((zieh() >> 32) * (uint64_t)s->N) >> 32); c = 0; while (x >= s->n[c]) x -= s->n[c++]; s->n[c]--; s->N--;
      if (c == 6) { *pi = 0; return 0; }
      if (c == 7) { double y = rnd(); int lo = 0, hi = FMAX; while (lo < hi) { int m = (lo + hi) / 2; if (pFs[m] > y) hi = m; else lo = m + 1; } *pi = i + lo; return 0; }
      if (c == 10) { *pi = 0; return rnd() < q6 * q6; }
      if (c == 8) { if (rnd() >= q6) { *pi = 0; return 0; } i += 20; int *g = &s->st[1 - ich]; if (*g >= s->st[ich] && *g > 0) *g = *g < 20 ? 0 : *g - 20; }
      else if (c == 9) { if (rnd() >= s6) { *pi = 0; return 0; } i += 40; }
      else { n = 6; continue; }
      const Zug *z = s->schluss ? &F[s->st[1 - ich] - s->st[ich] + NS] : &Z[s->st[ich]][s->st[1 - ich]][ich];
      if (i > z->I || z->st[i] >= z->neu[i]) { *pi = i; return 0; }
      continue;      // n bleibt 0: noch eine Karte
    }
    const Zug *z = s->schluss ? &F[s->st[1 - ich] - s->st[ich] + NS] : &Z[s->st[ich]][s->st[1 - ich]][ich];
    const int I = z->I, L = I + 1;
    int k = WURF[n][(int)(((zieh() >> 32) * (uint64_t)WURFZ[n]) >> 32)];
    if (k < 0) { *pi = 0; return 0; }
    const OptSet *S = &sets[n][k]; float best = -1; int bj = 0, br = 0, ba = 0;
    for (int o = 0; o < S->nopt; o++) {
      int j = i + S->pts[o], r = n - S->k[o]; float a, b;
      if (r > 0) { if (j > I) { a = z->st[I]; b = -1; } else { a = z->st[j]; b = z->u[(c * 7 + r) * L + j]; } }
      else { j = c < 5 ? j + BON[c] : 2 * j; if (j > I) { a = z->st[I]; b = -1; } else { a = z->st[j]; b = z->neu[j]; } }
      if (a > best) { best = a; bj = j; br = r; ba = 0; }
      if (b > best) { best = b; bj = j; br = r; ba = 1; }
    }
    i = bj; if (!ba) { *pi = i; return 0; }
    n = br;          // 0: Tutto und neue Karte
  }
}
// Rest der Partie; Ergebnis aus Sicht von Platz ich
static double partie(Sp *s, int ich, int art, int c, int r, int i) {
  int pi = i, klee = 0;
  if (art == 1) klee = zug(s, c, r, i, &pi); else if (art == 2) klee = zug(s, -1, 0, i, &pi);
  for (;;) {
    if (klee) return s->dran == ich ? 1 : 0;
    s->st[s->dran] += pi;
    if (s->schluss || (s->dran == 1 && s->st[1] >= ZIEL)) { int d = s->st[ich] - s->st[1 - ich]; return d > 0 ? 1 : (d == 0 ? 0.5 : 0); }
    if (s->dran == 0 && s->st[0] >= ZIEL) s->schluss = 1;
    s->dran = 1 - s->dran;
    klee = zug(s, -1, 0, 0, &pi);
  }
}

static void tabellen(void) {
  build_sets(); build_chances(); baue_wurf(); double sum = 0; for (int f = 0; f <= FMAX; f++) { sum += pF[f]; pFs[f] = sum; }
  FILE *f = fopen("W2.bin", "rb"); if (!f || fread(W, 8, (size_t)NS * NS * 2, f) != (size_t)NS * NS * 2) { fprintf(stderr, "W2.bin fehlt (werkzeug/solver.c)\n"); exit(1); } fclose(f);
  int nth = omp_get_max_threads(); ts = malloc(sizeof(Turn *) * nth); for (int i = 0; i < nth; i++) ts[i] = turn_new();
  Hf[0] = 1;
  #pragma omp parallel for schedule(dynamic, 1)
  for (int d = 1; d <= DMAX; d++) Hf[d] = final_turn(d, ts[omp_get_thread_num()]);
  #pragma omp parallel for schedule(dynamic, 1)
  for (int d = -NS; d <= DMAX + 300; d++) { Turn *t = ts[omp_get_thread_num()]; final_turn(d, t); ablegen(&F[d + NS], t); }
  #pragma omp parallel for collapse(2) schedule(dynamic, 8)
  for (int a = 0; a < NS; a++) for (int b = 0; b < NS; b++) for (int p = 0; p < 2; p++) { Turn *t = ts[omp_get_thread_num()]; eval_state(a, b, p, t); ablegen(&Z[a][b][p], t); }
}

static void saeen(uint64_t x) { rs[0] = 991 + x * 1000003; rs[1] = 31337 + x; for (int q = 0; q < 50; q++) zieh(); }

// Eine Partie nach der Tabelle; an zufälligen Stellen kommt die Entscheidung auf die Liste.
static int lagen_aus_partie(int noch) {
  static const int B5[5] = {4, 6, 8, 10, 12};
  Sp s = {{0, 0}, 0, 0, {0}, 0}; for (int q = 0; q < NC; q++) s.n[q] = VOLL[q]; s.N = 56; int da = 0;
  for (;;) {
    const int ich = s.dran; int i = 0, n = 0, c = -1;
    for (;;) {
      if (n == 0) {
        if (s.N == 0) { for (int q = 0; q < NC; q++) s.n[q] = VOLL[q]; s.N = 56; }
        int x = (int)(((zieh() >> 32) * (uint64_t)s.N) >> 32); c = 0; while (x >= s.n[c]) x -= s.n[c++]; s.n[c]--; s.N--;
        if (c == 6) { i = 0; break; }
        if (c == 7) { double y = rnd(); int q = 0; while (q < FMAX && pFs[q] <= y) q++; i += q; break; }
        if (c == 10) { if (rnd() < q6 * q6) return da; i = 0; break; }
        if (c == 8) { if (rnd() >= q6) { i = 0; break; } i += 20; int *g = &s.st[1 - ich]; if (*g >= s.st[ich] && *g > 0) *g = *g < 20 ? 0 : *g - 20; }
        else if (c == 9) { if (rnd() >= s6) { i = 0; break; } i += 40; }
        else n = 6;
      }
      const Zug *z = s.schluss ? &F[s.st[1 - ich] - s.st[ich] + NS] : &Z[s.st[ich]][s.st[1 - ich]][ich]; const int I = z->I, L = I + 1;
      int art[16], r[16], j[16], m = 0; float w[16];
      if (n == 0) { if (i > I) break; art[0] = 0; r[0] = 0; j[0] = i; w[0] = z->st[i]; art[1] = 2; r[1] = 0; j[1] = i; w[1] = z->neu[i]; m = 2; }
      else {
        int k = WURF[n][(int)(((zieh() >> 32) * (uint64_t)WURFZ[n]) >> 32)]; if (k < 0) { i = 0; break; }
        const OptSet *S = &sets[n][k];
        for (int o = 0; o < S->nopt; o++) {
          int jj = i + S->pts[o], rr = n - S->k[o]; if (rr == 0) jj = c < 5 ? jj + B5[c] : 2 * jj;
          art[m] = 0; r[m] = rr; j[m] = jj; w[m++] = z->st[jj > I ? I : jj];
          if (jj <= I) { art[m] = rr ? 1 : 2; r[m] = rr; j[m] = jj; w[m++] = rr ? z->u[(c * 7 + rr) * L + jj] : z->neu[jj]; }
        }
      }
      int b = 0; for (int q = 1; q < m; q++) if (w[q] > w[b]) b = q;
      double schief = fabs((double)s.n[6] / (s.N ? s.N : 56) - 10.0 / 56);
      if (m > 1 && da < noch && rnd() < (schief > 0.08 ? 0.02 : 0.004)) {
        int q = (int)(rnd() * m); if (q != b && w[b] - w[q] < 0.04 && j[q] <= I && j[b] <= I) {
          printf("%d %d %d %d %d %d ", s.st[ich], s.st[1 - ich], ich, s.schluss, c, s.N); for (int k = 0; k < NC; k++) printf(" %d", s.n[k]);
          printf("  %d %d %d  %d %d %d\n", art[b], r[b], j[b], art[q], r[q], j[q]); da++;
        }
      }
      i = j[b]; if (art[b] == 0) break;
      n = art[b] == 2 ? 0 : r[b];
    }
    s.st[ich] += i;
    if (s.schluss || (ich == 1 && s.st[1] >= ZIEL)) return da;
    if (ich == 0 && s.st[0] >= ZIEL) s.schluss = 1;
    s.dran = 1 - ich;
  }
}

int main(int argc, char **argv) {
  if (argc < 3) { fprintf(stderr, "probe lagen Anzahl | probe spielen Partien lagen.txt | probe start Partien\n"); return 1; }
  tabellen(); const long n = (long)atof(argv[2]);
  if (!strcmp(argv[1], "lagen")) { saeen(2027); for (long z = 0; z < n; ) z += lagen_aus_partie(1); return 0; }
  if (!strcmp(argv[1], "start")) {
    double s1 = 0;
    #pragma omp parallel reduction(+:s1)
    { saeen(7 + omp_get_thread_num());
      #pragma omp for
      for (long g = 0; g < n; g++) { Sp s = {{0, 0}, 0, 0, {0}, 0}; s1 += partie(&s, 0, 2, -1, 0, 0); } }
    printf("Ab 0 : 0 mit echtem Stapel gewinnt der Erste %.3f %% +- %.3f (Tabelle: %.3f %%)\n", 100 * s1 / n, 50 / sqrt(n), 100 * W[0][0][0]); return 0;
  }
  FILE *f = fopen(argv[3], "r"); int a, b, pos, sch, c, dn, D[NC], A[3], B[3];
  if (!f) { fprintf(stderr, "%s fehlt\n", argv[3]); return 1; }
  for (long z = 0; fscanf(f, "%d %d %d %d %d %d", &a, &b, &pos, &sch, &c, &dn) == 6; z++) {
    for (int q = 0; q < NC; q++) if (fscanf(f, "%d", &D[q]) != 1) return 1;
    if (fscanf(f, "%d %d %d %d %d %d", &A[0], &A[1], &A[2], &B[0], &B[1], &B[2]) != 6) return 1;
    double sa = 0, sb = 0;
    #pragma omp parallel reduction(+:sa, sb)
    { saeen(1000 * (z + 1) + omp_get_thread_num());
      #pragma omp for
      for (long g = 0; g < n; g++) for (int w = 0; w < 2; w++) {
        const int *X = w ? B : A; Sp s; s.st[pos] = a; s.st[1 - pos] = b; s.schluss = sch; s.dran = pos; s.N = dn; memcpy(s.n, D, sizeof(D));
        double v = partie(&s, pos, X[0], c, X[1], X[2]); if (w) sb += v; else sa += v;
      } }
    sa /= n; sb /= n;
    printf("%d %d %d %d %d %d ", a, b, pos, sch, c, dn); for (int q = 0; q < NC; q++) printf(" %d", D[q]);
    printf("  %d %d %d  %d %d %d  %.5f %.5f\n", A[0], A[1], A[2], B[0], B[1], B[2], sa - sb, sqrt((sa * (1 - sa) + sb * (1 - sb)) / n)); fflush(stdout);
  }
  return 0;
}
