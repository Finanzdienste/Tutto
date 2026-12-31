// Der echte Stapel: Wie stark hängt die Gewinnchance daran, was noch im Stapel liegt? (README „Der echte Stapel“)
//
// Für jeden möglichen Rest des Stapels eine eigene Tabelle gibt es nicht, das wären Milliarden. Es reicht aber zu wissen, was
// ein bisschen mehr von jeder Kartenart ausmacht: Weicht der Anteil der Karte c im Rest um δ(c) vom vollen Stapel ab, dann
// verschiebt sich die Gewinnchance um Summe δ(c) · Wirkung(c). Die Wirkung hängt am Spielstand und daran, wie viele Züge die
// Abweichung anhält, bis neu gemischt wird (K = 1, 2, …). Genau diese Ableitungen rechnet das Programm, rückwärts durch den
// Zug wie solver.c, für alle 28.800 Stände.
//
//   gcc -O3 -march=native -ffast-math -fopenmp -o /tmp/stapel werkzeug/stapel.c -lm
//   (cd /tmp && ./stapel 44)                      # braucht W2.bin von solver.c, 20 Minuten auf zwei Kernen
//   python3 werkzeug/stapel_bauen.py /tmp         # verpackt es nach js/stapeldaten.js
//
// Ausgabe: antwort.bin [K][Stand][Gegner][Position][11] float; erste.bin dasselbe, wenn nur die erste Karte des nächsten Zugs
// betroffen ist (es liegt noch genau eine im Stapel); schluss.bin je Rückstand im letzten Zug [Chance, 11 × Chance bei erster
// Karte c, 11 × Wirkung] double.
#define main solver_main
#include "solver.c"
#undef main
#define NC 11
#define NV 16
static const int VOLL[NC] = {5,5,5,5,5,5,10,5,5,5,1};
typedef float vf[NV];

static float (*dVneu)[NS][2][NV], (*dValt)[NS][2][NV], (*G)[NS][2][NV];
static double dHf[DMAX + 1][NV];     // Ableitung der Schlusszug-Chance nach dem Anteil
static double fHf[DMAX + 1][NC];     // Schlusszug-Chance, wenn die erste Karte c ist

typedef struct { Turn *t; vf *dU, *dst[MM], *dT[MM], *dN[MM]; float dbust[MM][NV]; double v0[NC]; } TD;
#define DU(x, c, m, n, i) ((x)->dU[((((c) * MM + (m)) * 7 + (n)) * (ICAP + 1)) + (i)])
static TD *td_new(void) {
  TD *x = calloc(1, sizeof(TD)); x->t = turn_new();
  x->dU = aligned_alloc(64, sizeof(vf) * 6 * MM * 7 * (ICAP + 1));
  for (int m = 0; m < MM; m++) { x->dst[m] = aligned_alloc(64, sizeof(vf) * (ICAP + 1)); x->dT[m] = aligned_alloc(64, sizeof(vf) * (ICAP + 1)); x->dN[m] = aligned_alloc(64, sizeof(vf) * (ICAP + 1)); }
  return x;
}

// Wie solve_turn, dazu die Ableitung nach den elf Anteilen (dU, dT, dN). v0: der Wert je erster Karte am Anfang des Zugs.
static double solve_d(TD *x) {
  static const int bonus[5] = {4, 6, 8, 10, 12};
  Turn *t = x->t; const int I = t->I;
  for (int i = I; i >= 0; i--) for (int m = t->mmax - 1; m >= 0; m--) {
    const double *st = t->stop[m], *Tm = t->T[m]; const double bust = t->bust[m];
    double v[NC];
    for (int c = 0; c < 6; c++) for (int n = 1; n <= 6; n++) {
      double val = pnull[n] * bust; const OptSet *S = sets[n];
      vf acc __attribute__((aligned(64)));
      for (int q = 0; q < NV; q++) acc[q] = (float)pnull[n] * x->dbust[m][q];
      for (int s = 0; s < nsets[n]; s++) {
        double best = -1e300; const float *src = 0;
        for (int o = 0; o < S[s].nopt; o++) {
          int j = i + S[s].pts[o], r = n - S[s].k[o]; double w; const float *q;
          if (r > 0) {
            if (j > I) { w = st[I]; q = x->dst[m][I]; }
            else { double u = UX(t, c, m, r, j); if (st[j] > u) { w = st[j]; q = x->dst[m][j]; } else { w = u; q = DU(x, c, m, r, j); } }
          } else {
            int jj = c < 5 ? j + bonus[c] : 2 * j;
            if (jj > I) { w = st[I]; q = x->dst[m][I]; } else { w = Tm[jj]; q = x->dT[m][jj]; }
          }
          if (w > best) { best = w; src = q; }
        }
        val += S[s].p * best;
        const float pp = (float)S[s].p; for (int q = 0; q < NV; q++) acc[q] += pp * src[q];
      }
      UX(t, c, m, n, i) = val;
      memcpy(DU(x, c, m, n, i), acc, sizeof(vf));
      if (n == 6) v[c] = val;
    }
    double fw = 0; vf dfw __attribute__((aligned(64))) = {0};
    for (int f = 0; f <= FMAX; f++) { if (pF[f] == 0) continue; int j = i + f; if (j > I) j = I; fw += pF[f] * st[j];
      const float pp = (float)pF[f]; const float *q = x->dst[m][j]; for (int z = 0; z < NV; z++) dfw[z] += pp * q[z]; }
    int mm = t->nxt[m];
    int jp = i + 20, js = i + 40;
    double pmT = jp > I ? t->stop[mm][I] : t->T[mm][jp], stT = js > I ? st[I] : Tm[js];
    v[6] = bust; v[7] = fw; v[8] = q6 * pmT + (1 - q6) * bust; v[9] = s6 * stT + (1 - s6) * bust; v[10] = q6 * q6 * t->win + (1 - q6 * q6) * bust;
    double nw = 0; for (int c = 0; c < NC; c++) nw += VOLL[c] / 56.0 * v[c];
    t->NEW[m][i] = nw;
    {
      const float *dpm = jp > I ? x->dst[mm][I] : x->dT[mm][jp], *dsr = js > I ? x->dst[m][I] : x->dT[m][js];
      vf d __attribute__((aligned(64))) = {0};
      for (int c = 0; c < 6; c++) { const float *q = DU(x, c, m, 6, i); for (int z = 0; z < NV; z++) d[z] += 5.0f / 56 * q[z]; }
      const float Q = (float)q6, SS = (float)s6;
      for (int z = 0; z < NV; z++) d[z] += (10 * x->dbust[m][z] + 5 * dfw[z] + 5 * (Q * dpm[z] + (1 - Q) * x->dbust[m][z]) + 5 * (SS * dsr[z] + (1 - SS) * x->dbust[m][z]) + (1 - Q * Q) * x->dbust[m][z]) / 56;
      for (int c = 0; c < NC; c++) d[c] += (float)(v[c] - nw);     // Mittel über den vollen Stapel = 0
      memcpy(x->dN[m][i], d, sizeof(vf));
      memcpy(x->dT[m][i], st[i] > nw ? x->dst[m][i] : d, sizeof(vf));
    }
    t->T[m][i] = st[i] > nw ? st[i] : nw;
    if (i == 0 && m == 0) memcpy(x->v0, v, sizeof(v));
  }
  return t->NEW[0][0];
}

static double stand_d(int a, int b, int pos, TD *x, int K) {
  Turn *t = x->t;
  int I = ZIEL - a + (pos == 0 ? EXTRA : 0); if (I > ICAP) I = ICAP;
  t->I = I; t->win = 1; int bm[MM]; bm[0] = b; t->mmax = 1;
  for (int m = 0; m < MM; m++) {
    if (m + 1 < MM && bm[m] >= a && bm[m] > 0) { bm[m + 1] = bm[m] - 20 < 0 ? 0 : bm[m] - 20; t->nxt[m] = m + 1; t->mmax = m + 2; }
    else { t->nxt[m] = m; break; }
  }
  for (int m = 0; m < t->mmax; m++) {
    double *st = t->stop[m]; t->bust[m] = st[0] = 1.0 - W[bm[m]][a][1 - pos];
    for (int z = 0; z < NV; z++) x->dbust[m][z] = K > 1 ? -dValt[bm[m]][a][1 - pos][z] : 0;
    memcpy(x->dst[m][0], x->dbust[m], sizeof(vf));
    for (int i = 1; i <= I; i++) {
      int a2 = a + i;
      memset(x->dst[m][i], 0, sizeof(vf));
      if (a2 >= ZIEL) {
        if (pos == 1) st[i] = 1.0;
        else { int d = a2 - bm[m]; st[i] = d > DMAX ? 1.0 : 1.0 - Hf[d]; if (K > 1 && d <= DMAX) for (int z = 0; z < NC; z++) x->dst[m][i][z] = (float)-dHf[d][z]; }
      } else { st[i] = 1.0 - W[bm[m]][a2][1 - pos]; if (K > 1) for (int z = 0; z < NC; z++) x->dst[m][i][z] = -dValt[bm[m]][a2][1 - pos][z]; }
    }
  }
  return solve_d(x);
}

static double schluss_d(int d, TD *x) {
  Turn *t = x->t;
  t->I = d + 1 > ICAP ? ICAP : (d + 1 < 1 ? 1 : d + 1); t->win = 1; t->mmax = 1;
  for (int m = 0; m < MM; m++) { int dm = d - 20 * m; if (m + 1 < MM && dm >= 0) { t->nxt[m] = m + 1; t->mmax = m + 2; } else { t->nxt[m] = m; break; } }
  for (int m = 0; m < t->mmax; m++) {
    int dm = d - 20 * m; t->bust[m] = dm < 0 ? 1.0 : (dm == 0 ? 0.5 : 0.0); t->stop[m][0] = t->bust[m];
    memset(x->dbust[m], 0, sizeof(vf));
    for (int i = 0; i <= t->I; i++) { if (i) t->stop[m][i] = i > dm ? 1.0 : (i == dm ? 0.5 : 0.0); memset(x->dst[m][i], 0, sizeof(vf)); }
  }
  return solve_d(x);
}

int main(int argc, char **argv) {
  int KMAX = argc > 1 ? atoi(argv[1]) : 12;
  build_sets(); build_chances();
  FILE *f = fopen("W2.bin", "rb"); if (!f || fread(W, sizeof(double), (size_t)NS * NS * 2, f) != (size_t)NS * NS * 2) return 1; fclose(f);
  int nth = omp_get_max_threads(); TD **xs = malloc(sizeof(TD *) * nth); for (int i = 0; i < nth; i++) xs[i] = td_new();
  Hf[0] = 1; for (int z = 0; z < NC; z++) fHf[0][z] = 1;
  #pragma omp parallel for schedule(dynamic, 1)
  for (int d = 1; d <= DMAX; d++) { TD *x = xs[omp_get_thread_num()]; Hf[d] = schluss_d(d, x); for (int z = 0; z < NC; z++) { dHf[d][z] = x->dN[0][0][z]; fHf[d][z] = x->v0[z]; } }
  f = fopen("schluss.bin", "wb"); for (int d = 0; d <= DMAX; d++) { fwrite(&Hf[d], 8, 1, f); fwrite(fHf[d], 8, NC, f); fwrite(dHf[d], 8, NC, f); } fclose(f);
  fprintf(stderr, "Schlusszug fertig: Hf[10]=%.4f, erste Karte Stop %.4f, Ableitung nach Stop %.4f\n", Hf[10], fHf[10][6], dHf[10][6]);
  dVneu = aligned_alloc(64, sizeof(float) * NS * NS * 2 * NV); dValt = aligned_alloc(64, sizeof(float) * NS * NS * 2 * NV); G = aligned_alloc(64, sizeof(float) * NS * NS * 2 * NV);
  memset(dValt, 0, sizeof(float) * NS * NS * 2 * NV); memset(G, 0, sizeof(float) * NS * NS * 2 * NV); memset(dVneu, 0, sizeof(float) * NS * NS * 2 * NV);
  FILE *fa = fopen("antwort.bin", "wb");
  double t0 = omp_get_wtime();
  for (int K = 1; K <= KMAX; K++) {
    double fehler = 0, groesste = 0;
    #pragma omp parallel for collapse(2) schedule(dynamic, 4) reduction(max:fehler) reduction(max:groesste)
    for (int a = 0; a < NS; a++) for (int b = 0; b < NS; b++) for (int pos = 0; pos < 2; pos++) {
      TD *x = xs[omp_get_thread_num()];
      double w = stand_d(a, b, pos, x, K); fehler = fmax(fehler, fabs(w - W[a][b][pos]));
      memcpy(dVneu[a][b][pos], x->dN[0][0], sizeof(vf));
      for (int z = 0; z < NC; z++) groesste = fmax(groesste, fabs(dVneu[a][b][pos][z] - dValt[a][b][pos][z]));
      if (K == 1) for (int z = 0; z < NC; z++) G[a][b][pos][z] = (float)(x->v0[z] - w);
    }
    for (int a = 0; a < NS; a++) for (int b = 0; b < NS; b++) for (int p = 0; p < 2; p++) fwrite(dVneu[a][b][p], 4, NC, fa);
    fflush(fa);
    if (K == 1) { f = fopen("erste.bin", "wb"); for (int a = 0; a < NS; a++) for (int b = 0; b < NS; b++) for (int p = 0; p < 2; p++) fwrite(G[a][b][p], 4, NC, f); fclose(f); }
    fprintf(stderr, "K=%d nach %.0f s: Tabelle stimmt auf %.1e, größte Änderung %.4f; Stand 0:0 zuerst, Ableitung nach Stop %.4f (erste Karte %.4f), Stand 3000:3000 %.4f\n",
            K, omp_get_wtime() - t0, fehler, groesste, dVneu[0][0][0][6], G[0][0][0][6], dVneu[60][60][0][6]);
    void *h = dValt; dValt = dVneu; dVneu = h;
  }
  fclose(fa);
  return 0;
}
