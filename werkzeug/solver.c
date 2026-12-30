// Der Solver. Tutto zu zweit: Gewinnwahrscheinlichkeit für jeden Spielstand per Wertiteration.
// Regeln: Ziel 6000, danach wird die Runde zu Ende gespielt, höchster Stand gewinnt (Gleichstand = halber Sieg).
// Plus/Minus: Dem Führenden werden die 1000 Punkte sofort beim Tutto abgezogen. Sie bleiben weg, auch wenn der Zug danach scheitert.
// Karten: mit Zurücklegen gezogen (der Stapel wird vor jeder Karte neu gemischt).
// Einheiten: Punkte in 50er-Schritten (Index 1 = 50 Punkte).
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#include <omp.h>

#define NS 120          // Spielstände 0..5950
#define ZIEL 120        // 6000 Punkte
#define ICAP 400        // höchster Zugpunkte-Index der Arbeitsfelder (20000 Punkte)
#define DMAX 200        // Schlusszug-Tabelle bis 10000 Punkte Rückstand
#define FMAX 200        // Feuerwerk-Verteilung bis 10000 Punkte
#define EXTRA 80        // wie weit der Erste über 6000 hinaus noch rechnen darf (4000 Punkte)
#define MM 4            // Stufen für Plus/Minus: bis zu 3 Abzüge in einem Zug werden genau gerechnet

typedef struct { double p; int nopt; int k[7]; int pts[7]; } OptSet;
static OptSet sets[7][160];
static int nsets[7];
static double pnull[7];
static double q[7], sch[7], pF[FMAX + 1];
#define q6 (q[6])
#define s6 (sch[6])

static double W[NS][NS][2];      // W[a][b][pos]: Gewinnchance dessen, der am Zug ist (pos 0 = in der Runde zuerst dran)
static double Wold[NS][NS][2];
static double Hf[DMAX + 1];      // Gewinnchance im Schlusszug bei Rückstand d

typedef struct {
  int I, mmax;
  int nxt[MM];                   // Stufe nach einem geglückten Plus/Minus
  double bust[MM];               // Wert bei Niete oder Stop-Karte
  double win;                    // Wert des Kleeblatts
  double *stop[MM];              // stop[m][i]: Wert, wenn der Zug mit i Punkten endet
  double *U, *T[MM], *NEW[MM];
} Turn;
#define UX(t, c, m, n, i) ((t)->U[((((c) * MM + (m)) * 7 + (n)) * (ICAP + 1)) + (i)])

static Turn *turn_new(void) {
  Turn *t = calloc(1, sizeof(Turn));
  t->U = calloc((size_t)6 * MM * 7 * (ICAP + 1), sizeof(double));
  for (int m = 0; m < MM; m++) {
    t->T[m] = calloc(ICAP + 1, sizeof(double)); t->NEW[m] = calloc(ICAP + 1, sizeof(double));
    t->stop[m] = calloc(ICAP + 1, sizeof(double));
  }
  return t;
}

static long fact(int n) { long r = 1; for (int i = 2; i <= n; i++) r *= i; return r; }

static void build_sets(void) {
  for (int n = 1; n <= 6; n++) {
    nsets[n] = 0; pnull[n] = 0;
    double total = pow(6, n);
    int c[7];
    for (c[1] = 0; c[1] <= n; c[1]++)
    for (c[2] = 0; c[1] + c[2] <= n; c[2]++)
    for (c[3] = 0; c[1] + c[2] + c[3] <= n; c[3]++)
    for (c[4] = 0; c[1] + c[2] + c[3] + c[4] <= n; c[4]++)
    for (c[5] = 0; c[1] + c[2] + c[3] + c[4] + c[5] <= n; c[5]++) {
      c[6] = n - c[1] - c[2] - c[3] - c[4] - c[5];
      double ways = (double)fact(n);
      for (int f = 1; f <= 6; f++) ways /= (double)fact(c[f]);
      int best[7]; for (int k = 0; k <= 6; k++) best[k] = -1;
      for (int e = 0; e <= c[1]; e++) for (int f = 0; f <= c[5]; f++)
      for (int t2 = 0; t2 <= c[2] / 3; t2++) for (int t3 = 0; t3 <= c[3] / 3; t3++)
      for (int t4 = 0; t4 <= c[4] / 3; t4++) for (int t6 = 0; t6 <= c[6] / 3; t6++) {
        int k = e + f + 3 * (t2 + t3 + t4 + t6);
        if (k == 0) continue;
        int pts = 20 * (e / 3) + 2 * (e % 3) + 10 * (f / 3) + (f % 3) + 4 * t2 + 6 * t3 + 8 * t4 + 12 * t6;
        if (pts > best[k]) best[k] = pts;
      }
      int any = 0; for (int k = 1; k <= 6; k++) if (best[k] >= 0) any = 1;
      double p = ways / total;
      if (!any) { pnull[n] += p; continue; }
      int found = -1;
      for (int s = 0; s < nsets[n] && found < 0; s++) {
        int same = 1, o = 0;
        for (int k = 1; k <= 6; k++) {
          if (best[k] >= 0) { if (o >= sets[n][s].nopt || sets[n][s].k[o] != k || sets[n][s].pts[o] != best[k]) { same = 0; break; } o++; }
        }
        if (same && o == sets[n][s].nopt) found = s;
      }
      if (found < 0) {
        found = nsets[n]++;
        sets[n][found].p = 0; sets[n][found].nopt = 0;
        for (int k = 1; k <= 6; k++) if (best[k] >= 0) { int o = sets[n][found].nopt++; sets[n][found].k[o] = k; sets[n][found].pts[o] = best[k]; }
      }
      sets[n][found].p += p;
    }
  }
}

static void build_chances(void) {
  q[0] = 1;
  for (int n = 1; n <= 6; n++) {
    double v = 0;
    for (int s = 0; s < nsets[n]; s++) {
      double b = 0;
      for (int o = 0; o < sets[n][s].nopt; o++) { double x = q[n - sets[n][s].k[o]]; if (x > b) b = x; }
      v += sets[n][s].p * b;
    }
    q[n] = v;
  }
  sch[0] = 1;
  for (int k = 1; k <= 6; k++) {
    long total = 1; for (int i = 0; i < k; i++) total *= 6;
    double dist[7] = {0};
    for (long r = 0; r < total; r++) {
      long x = r; int seen = 0;
      for (int i = 0; i < k; i++) { int f = x % 6; x /= 6; if (f < k) seen |= 1 << f; }
      dist[__builtin_popcount(seen)] += 1.0 / (double)total;
    }
    double v = 0;
    for (int m = 1; m <= k; m++) { double b = 0; for (int j = 1; j <= m; j++) if (sch[k - j] > b) b = sch[k - j]; v += dist[m] * b; }
    sch[k] = v;
  }
  // Feuerwerk: Verteilung der Punkte bis zur Niete (alles Gültige muss zur Seite, nach Tutto wieder sechs Würfel)
  static double dist[7][FMAX + 1];
  memset(dist, 0, sizeof(dist)); memset(pF, 0, sizeof(pF));
  dist[6][0] = 1;
  for (int f = 0; f <= FMAX; f++) for (int n = 1; n <= 6; n++) {
    double mass = dist[n][f];
    if (mass == 0) continue;
    if (f == FMAX) { pF[f] += mass; continue; }
    pF[f] += mass * pnull[n];
    for (int s = 0; s < nsets[n]; s++) {
      int o = sets[n][s].nopt - 1;
      int r = n - sets[n][s].k[o]; if (r == 0) r = 6;
      int f2 = f + sets[n][s].pts[o]; if (f2 > FMAX) f2 = FMAX;
      dist[r][f2] += mass * sets[n][s].p;
    }
  }
}

// Zug-DP: Wert zu Beginn des Zugs (neue Karte bei 0 Punkten).
static double solve_turn(Turn *t) {
  static const int bonus[5] = {4, 6, 8, 10, 12};
  const int I = t->I;
  for (int i = I; i >= 0; i--) {
    for (int m = t->mmax - 1; m >= 0; m--) {
      const double *st = t->stop[m];
      const double *Tm = t->T[m];
      const double bust = t->bust[m];
      for (int c = 0; c < 6; c++) {
        for (int n = 1; n <= 6; n++) {
          double v = pnull[n] * bust;
          const OptSet *S = sets[n];
          for (int s = 0; s < nsets[n]; s++) {
            double best = -1e300;
            for (int o = 0; o < S[s].nopt; o++) {
              int j = i + S[s].pts[o];
              int r = n - S[s].k[o];
              double x;
              if (r > 0) {
                if (j > I) x = st[I];
                else { double u = UX(t, c, m, r, j); x = st[j] > u ? st[j] : u; }
              } else {
                int jj = c < 5 ? j + bonus[c] : 2 * j;
                x = jj > I ? st[I] : Tm[jj];
              }
              if (x > best) best = x;
            }
            v += S[s].p * best;
          }
          UX(t, c, m, n, i) = v;
        }
      }
      double fw = 0;
      for (int f = 0; f <= FMAX; f++) { if (pF[f] == 0) continue; int j = i + f; fw += pF[f] * st[j > I ? I : j]; }
      int mm = t->nxt[m];
      int jp = i + 20; double pmT = jp > I ? t->stop[mm][I] : t->T[mm][jp];
      double pm = q6 * pmT + (1 - q6) * bust;
      int js = i + 40; double stT = js > I ? st[I] : Tm[js];
      double str = s6 * stT + (1 - s6) * bust;
      double kl = q6 * q6 * t->win + (1 - q6 * q6) * bust;
      double usum = 0; for (int c = 0; c < 6; c++) usum += UX(t, c, m, 6, i);
      double nw = (10 * bust + 5 * usum + 5 * fw + 5 * pm + 5 * str + kl) / 56.0;
      t->NEW[m][i] = nw;
      t->T[m][i] = st[i] > nw ? st[i] : nw;
    }
  }
  return t->NEW[0][0];
}

static double eval_state(int a, int b, int pos, Turn *t) {
  int I = ZIEL - a + (pos == 0 ? EXTRA : 0);
  if (I > ICAP) I = ICAP;
  t->I = I; t->win = 1.0;
  int bm[MM]; bm[0] = b; t->mmax = 1;
  for (int m = 0; m < MM; m++) {
    if (m + 1 < MM && bm[m] >= a && bm[m] > 0) { bm[m + 1] = bm[m] - 20 < 0 ? 0 : bm[m] - 20; t->nxt[m] = m + 1; t->mmax = m + 2; }
    else { t->nxt[m] = m; break; }
  }
  for (int m = 0; m < t->mmax; m++) {
    double bust = 1.0 - W[bm[m]][a][1 - pos];
    t->bust[m] = bust;
    double *st = t->stop[m];
    st[0] = bust;
    for (int i = 1; i <= I; i++) {
      int a2 = a + i; double v;
      if (a2 >= ZIEL) {
        if (pos == 1) v = 1.0;
        else { int d = a2 - bm[m]; v = d > DMAX ? 1.0 : 1.0 - Hf[d]; }
      } else v = 1.0 - W[bm[m]][a2][1 - pos];
      st[i] = v;
    }
  }
  return solve_turn(t);
}

// Schlusszug: Chance, einen Rückstand von d aufzuholen (mehr Punkte: Sieg, genau gleich: halber Sieg).
// Ein Plus/Minus-Tutto zieht dem Führenden sofort 1000 ab, solange er noch vorn liegt oder gleichauf ist.
static double final_turn(int d, Turn *t) {
  t->I = d + 1 > ICAP ? ICAP : (d + 1 < 1 ? 1 : d + 1); t->win = 1; t->mmax = 1;
  for (int m = 0; m < MM; m++) {
    int dm = d - 20 * m;
    if (m + 1 < MM && dm >= 0) { t->nxt[m] = m + 1; t->mmax = m + 2; } else { t->nxt[m] = m; break; }
  }
  for (int m = 0; m < t->mmax; m++) {
    int dm = d - 20 * m;
    t->bust[m] = dm < 0 ? 1.0 : (dm == 0 ? 0.5 : 0.0);
    t->stop[m][0] = t->bust[m];
    for (int i = 1; i <= t->I; i++) t->stop[m][i] = i > dm ? 1.0 : (i == dm ? 0.5 : 0.0);
  }
  return solve_turn(t);
}

int main(int argc, char **argv) {
  build_sets(); build_chances();
  int ns = 0, no = 0; for (int n = 1; n <= 6; n++) { ns += nsets[n]; for (int s = 0; s < nsets[n]; s++) no += sets[n][s].nopt; }
  double fmean = 0; for (int f = 0; f <= FMAX; f++) fmean += pF[f] * 50 * f;
  fprintf(stderr, "Mengen %d, Optionen %d, q6 %.6f, s6 %.6f, Feuerwerk-Schnitt %.1f, Niete6 %.4f\n", ns, no, q6, s6, fmean, pnull[6]);

  // Selbsttest: Punkteschnitt-Modus muss die bekannte Rechnung treffen (365.65 pro Zug, Tutto-Grenze 950, Grenze 3 Würfel Bonus 400 = 400)
  {
    Turn *t = turn_new(); t->I = ICAP; t->win = 6000; t->mmax = 1; t->nxt[0] = 0; t->bust[0] = 0;
    for (int i = 0; i <= ICAP; i++) t->stop[0][i] = 50.0 * i;
    double v = solve_turn(t);
    int thr = 0; while (thr <= ICAP && t->NEW[0][thr] > t->stop[0][thr]) thr++;
    int th3 = 0; while (th3 <= ICAP && UX(t, 2, 0, 3, th3) > t->stop[0][th3]) th3++;
    fprintf(stderr, "Selbsttest: Schnitt pro Zug %.2f, Tutto-Grenze %d, Grenze 3 Würfel (Bonus 400) %d\n", v, thr * 50, th3 * 50);
  }

  {
    Turn *t = turn_new();
    Hf[0] = 1;
    for (int d = 1; d <= DMAX; d++) Hf[d] = final_turn(d, t);
    fprintf(stderr, "Schlusszug: Hf[50]=%.4f Hf[300]=%.4f Hf[500]=%.4f Hf[1000]=%.4f Hf[2000]=%.4f Hf[4000]=%.5f\n", Hf[1], Hf[6], Hf[10], Hf[20], Hf[40], Hf[80]);
  }
  if (argc > 1 && strcmp(argv[1], "test") == 0) return 0;

  for (int a = 0; a < NS; a++) for (int b = 0; b < NS; b++) { W[a][b][0] = 0.5; W[a][b][1] = 0.5; }
  int warm = 0;
  if (argc > 1) {
    FILE *f = fopen(argv[1], "rb");
    if (f) { if (fread(W, sizeof(double), (size_t)NS * NS * 2, f) == (size_t)NS * NS * 2) warm = 1; fclose(f); }
  }
  memcpy(Wold, W, sizeof(W));
  fprintf(stderr, "Start %s\n", warm ? "mit alter Tabelle" : "kalt");
  int nth = omp_get_max_threads();
  Turn **ts = malloc(sizeof(Turn *) * nth);
  for (int i = 0; i < nth; i++) ts[i] = turn_new();
  double t0 = omp_get_wtime(); long evals = 0;
  for (int sweep = 1; sweep <= 200; sweep++) {
    double gmax = 0;
    for (int tsum = 2 * (NS - 1); tsum >= 0; tsum--) {
      int alo = tsum - (NS - 1) > 0 ? tsum - (NS - 1) : 0, ahi = tsum < NS - 1 ? tsum : NS - 1;
      if (!warm && sweep == 1)
        for (int a = alo; a <= ahi; a++) { int b = tsum - a; if (a + 1 < NS && b + 1 < NS) { W[a][b][0] = W[a + 1][b + 1][0]; W[a][b][1] = W[a + 1][b + 1][1]; } }
      #pragma omp parallel for schedule(dynamic, 1) reduction(max:gmax) reduction(+:evals)
      for (int a = alo; a <= ahi; a++) {
        int b = tsum - a;
        if (a > b) continue;
        Turn *t = ts[omp_get_thread_num()];
        for (int it = 0; it < 4; it++) {
          double d = 0, v;
          v = eval_state(a, b, 0, t); d = fmax(d, fabs(v - W[a][b][0])); W[a][b][0] = v;
          v = eval_state(b, a, 1, t); d = fmax(d, fabs(v - W[b][a][1])); W[b][a][1] = v;
          v = eval_state(a, b, 1, t); d = fmax(d, fabs(v - W[a][b][1])); W[a][b][1] = v;
          v = eval_state(b, a, 0, t); d = fmax(d, fabs(v - W[b][a][0])); W[b][a][0] = v;
          evals += 4;
          if (it == 0 && d > gmax) gmax = d;
          if (d < 1e-13) break;
        }
      }
    }
    fprintf(stderr, "Durchgang %d: größte Änderung %.3e, %.0f s, %ld Zug-Rechnungen\n", sweep, gmax, omp_get_wtime() - t0, evals);
    { FILE *fz = fopen("W2.tmp", "wb"); fwrite(W, sizeof(double), (size_t)NS * NS * 2, fz); fclose(fz); rename("W2.tmp", "W2.bin"); }
    if (gmax < 1e-10) break;
  }
  double dmax = 0; int da = 0, db = 0, dp = 0;
  for (int a = 0; a < NS; a++) for (int b = 0; b < NS; b++) for (int p = 0; p < 2; p++) {
    double d = fabs(W[a][b][p] - Wold[a][b][p]); if (d > dmax) { dmax = d; da = a; db = b; dp = p; }
  }
  fprintf(stderr, "fertig nach %.0f s. W(0,0): zuerst %.5f, danach %.5f. Größter Abstand zur Starttabelle %.5f bei (%d,%d,%d)\n",
          omp_get_wtime() - t0, W[0][0][0], W[0][0][1], dmax, da * 50, db * 50, dp);
  FILE *f = fopen("W2.bin", "wb"); fwrite(W, sizeof(double), (size_t)NS * NS * 2, f); fclose(f);
  f = fopen("Hf2.txt", "w"); for (int d = 0; d <= DMAX; d++) fprintf(f, "%.10f\n", Hf[d]); fclose(f);
  f = fopen("pF2.txt", "w"); for (int i = 0; i <= FMAX; i++) fprintf(f, "%.12f\n", pF[i]); fclose(f);
  f = fopen("chancen2.txt", "w"); for (int n = 0; n <= 6; n++) fprintf(f, "%.12f %.12f %.12f\n", q[n], sch[n], n ? pnull[n] : 0.0); fclose(f);
  return 0;
}
