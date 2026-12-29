// 라이트맵 계산기: 각 면에 닿는 빛(직접광 + 여러 번 튕긴 빛)을 경로추적으로 계산한다.
// 입력: export.mjs가 만든 float 스트림. 출력: W*H*4 float (rgb = E/π, a = 유효).
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
#include <stdint.h>
#include <omp.h>
typedef struct { float x, y, z; } V;
static inline V v3(float x, float y, float z) { return (V){x, y, z}; }
static inline V add(V a, V b) { return v3(a.x + b.x, a.y + b.y, a.z + b.z); }
static inline V sub(V a, V b) { return v3(a.x - b.x, a.y - b.y, a.z - b.z); }
static inline V mul(V a, float s) { return v3(a.x * s, a.y * s, a.z * s); }
static inline V had(V a, V b) { return v3(a.x * b.x, a.y * b.y, a.z * b.z); }
static inline float dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline V cross(V a, V b) { return v3(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x); }
static inline V norm(V a) { float l = sqrtf(dot(a, a)); return l > 0 ? mul(a, 1 / l) : a; }
static inline float lum(V a) { return .2126f * a.x + .7152f * a.y + .0722f * a.z; }

static float *D; static size_t P0; static float F(void) { return D[P0++]; } static V FV(void) { float x = F(), y = F(), z = F(); return v3(x, y, z); }
typedef struct { V a, e1, e2, n; int m; } Tri; typedef struct { int k; float a[6]; } Look; // k 1: 라이트맵 좌표 3쌍, 2: 꼭짓점 번호 3개
typedef struct { V alb, emi; int flag; } Mat;            // flag 1: 햇빛이 통과
typedef struct { V p, d, I; float ci, co; } Spot;
typedef struct { V lo, hi; int l, r, first, n; } Node;
typedef struct { int type, x, y, w, h, nu, nv, nl; float lu, lv; V O, U, Vv, N; float *pos; int *ln; float *lp; } Chart;
static Tri *T; static Look *K; static float *Q; static Mat *M; static Spot *S; static Node *B; static Chart *C; static int nT, nM, nC, nS, nB, W, H, SPP;
static V sky, sunD, sunE; static float sunA; static int *EI; static float *EC, ETOT; static int nE;

static int cmpAxis; static V *cen;
static void bounds(int *id, int n, V *lo, V *hi) {
  *lo = v3(1e9, 1e9, 1e9); *hi = v3(-1e9, -1e9, -1e9);
  for (int i = 0; i < n; i++) { Tri *t = &T[id[i]]; V p[3] = {t->a, add(t->a, t->e1), add(t->a, t->e2)};
    for (int k = 0; k < 3; k++) { lo->x = fminf(lo->x, p[k].x); lo->y = fminf(lo->y, p[k].y); lo->z = fminf(lo->z, p[k].z); hi->x = fmaxf(hi->x, p[k].x); hi->y = fmaxf(hi->y, p[k].y); hi->z = fmaxf(hi->z, p[k].z); } }
}
static float area(V lo, V hi) { V d = sub(hi, lo); return d.x < 0 ? 0 : d.x * d.y + d.y * d.z + d.z * d.x; }
static float ax(V a, int k) { return k == 0 ? a.x : k == 1 ? a.y : a.z; }
static int build(int *id, int n, int base) {
  int me = nB++; Node *q = &B[me]; bounds(id, n, &q->lo, &q->hi); q->first = base; q->n = n; q->l = q->r = -1;
  if (n <= 3) return me;
  V clo = v3(1e9, 1e9, 1e9), chi = v3(-1e9, -1e9, -1e9);
  for (int i = 0; i < n; i++) { V c = cen[id[i]]; clo.x = fminf(clo.x, c.x); clo.y = fminf(clo.y, c.y); clo.z = fminf(clo.z, c.z); chi.x = fmaxf(chi.x, c.x); chi.y = fmaxf(chi.y, c.y); chi.z = fmaxf(chi.z, c.z); }
  float best = 1e30; int bk = -1, bs = 0; enum { NB = 16 };
  for (int k = 0; k < 3; k++) {
    float a = ax(clo, k), b = ax(chi, k); if (b - a < 1e-5f) continue;
    V l[NB], h[NB]; int c[NB]; for (int i = 0; i < NB; i++) { l[i] = v3(1e9, 1e9, 1e9); h[i] = v3(-1e9, -1e9, -1e9); c[i] = 0; }
    for (int i = 0; i < n; i++) { int s = (int)((ax(cen[id[i]], k) - a) / (b - a) * NB); if (s >= NB) s = NB - 1; V lo, hi; bounds(&id[i], 1, &lo, &hi); c[s]++;
      l[s].x = fminf(l[s].x, lo.x); l[s].y = fminf(l[s].y, lo.y); l[s].z = fminf(l[s].z, lo.z); h[s].x = fmaxf(h[s].x, hi.x); h[s].y = fmaxf(h[s].y, hi.y); h[s].z = fmaxf(h[s].z, hi.z); }
    for (int s = 1; s < NB; s++) { V l0 = v3(1e9, 1e9, 1e9), h0 = v3(-1e9, -1e9, -1e9), l1 = l0, h1 = h0; int c0 = 0, c1 = 0;
      for (int i = 0; i < NB; i++) { V *lo = i < s ? &l0 : &l1, *hi = i < s ? &h0 : &h1; if (!c[i]) continue; if (i < s) c0 += c[i]; else c1 += c[i];
        lo->x = fminf(lo->x, l[i].x); lo->y = fminf(lo->y, l[i].y); lo->z = fminf(lo->z, l[i].z); hi->x = fmaxf(hi->x, h[i].x); hi->y = fmaxf(hi->y, h[i].y); hi->z = fmaxf(hi->z, h[i].z); }
      if (!c0 || !c1) continue; float cost = area(l0, h0) * c0 + area(l1, h1) * c1; if (cost < best) { best = cost; bk = k; bs = s; } } }
  int mid;
  if (bk < 0 || best >= area(q->lo, q->hi) * n * 1.0f) { if (n <= 8) return me; if (bk < 0) { mid = n / 2; goto split; } }
  { float a = ax(clo, bk), b = ax(chi, bk); int i = 0, j = n; while (i < j) { int s = (int)((ax(cen[id[i]], bk) - a) / (b - a) * NB); if (s >= NB) s = NB - 1; if (s < bs) i++; else { int t = id[i]; id[i] = id[--j]; id[j] = t; } } mid = i; if (mid == 0 || mid == n) mid = n / 2; }
split:;
  int l = build(id, mid, base), r = build(id + mid, n - mid, base + mid); q = &B[me]; q->l = l; q->r = r; q->n = 0; return me;
}
static inline int slab(Node *q, V o, V i, float tm, float *tn) {
  float a = (q->lo.x - o.x) * i.x, b = (q->hi.x - o.x) * i.x, c = (q->lo.y - o.y) * i.y, d = (q->hi.y - o.y) * i.y, e = (q->lo.z - o.z) * i.z, f = (q->hi.z - o.z) * i.z;
  float t0 = fmaxf(fmaxf(fminf(a, b), fminf(c, d)), fminf(e, f)), t1 = fminf(fminf(fmaxf(a, b), fmaxf(c, d)), fmaxf(e, f)); *tn = t0; return t1 >= fmaxf(t0, 0) && t0 < tm;
}
static inline float isectb(Tri *t, V o, V d, float *bu, float *bv) {
  V p = cross(d, t->e2); float det = dot(t->e1, p), inv = 1 / det; V s = sub(o, t->a); *bu = dot(s, p) * inv; V q = cross(s, t->e1); *bv = dot(d, q) * inv; return 0;
}
static inline float isect(Tri *t, V o, V d) {
  V p = cross(d, t->e2); float det = dot(t->e1, p); if (fabsf(det) < 1e-12f) return -1; float inv = 1 / det; V s = sub(o, t->a); float u = dot(s, p) * inv; if (u < 0 || u > 1) return -1;
  V q = cross(s, t->e1); float v = dot(d, q) * inv; if (v < 0 || u + v > 1) return -1; return dot(t->e2, q) * inv;
}
static inline V invd(V d) { return v3(1 / (fabsf(d.x) < 1e-9f ? 1e-9f : d.x), 1 / (fabsf(d.y) < 1e-9f ? 1e-9f : d.y), 1 / (fabsf(d.z) < 1e-9f ? 1e-9f : d.z)); }
static int hit(V o, V d, float *tout) {
  V i = invd(d); float tm = 1e9; int id = -1, st[64], sp = 0; st[sp++] = 0; float tn;
  while (sp) { Node *q = &B[st[--sp]]; if (!slab(q, o, i, tm, &tn)) continue;
    if (q->l < 0) { for (int k = q->first; k < q->first + q->n; k++) { float t = isect(&T[k], o, d); if (t > 2e-4f && t < tm) { tm = t; id = k; } } }
    else { float a, b; int ha = slab(&B[q->l], o, i, tm, &a), hb = slab(&B[q->r], o, i, tm, &b); if (ha && hb) { if (a < b) { st[sp++] = q->r; st[sp++] = q->l; } else { st[sp++] = q->l; st[sp++] = q->r; } } else if (ha) st[sp++] = q->l; else if (hb) st[sp++] = q->r; } }
  *tout = tm; return id;
}
static int occ(V o, V d, float tm, int sun) {
  V i = invd(d); int st[64], sp = 0; st[sp++] = 0; float tn;
  while (sp) { Node *q = &B[st[--sp]]; if (!slab(q, o, i, tm, &tn)) continue;
    if (q->l < 0) { for (int k = q->first; k < q->first + q->n; k++) { if (sun && (M[T[k].m].flag & 1)) continue; float t = isect(&T[k], o, d); if (t > 2e-4f && t < tm) return 1; } }
    else { st[sp++] = q->l; st[sp++] = q->r; } }
  return 0;
}
typedef struct { uint64_t s; } R;
static inline float rnd(R *r) { r->s = r->s * 6364136223846793005ULL + 1442695040888963407ULL; uint32_t x = (uint32_t)(((r->s >> 18) ^ r->s) >> 27), k = r->s >> 59; x = (x >> k) | (x << ((-k) & 31)); return (x >> 8) * (1.0f / 16777216.0f); }
static inline void basis(V n, V *a, V *b) { V u = fabsf(n.y) < .9f ? v3(0, 1, 0) : v3(1, 0, 0); *a = norm(cross(u, n)); *b = cross(n, *a); }
static inline V cosdir(V n, float u, float v) { V a, b; basis(n, &a, &b); float r = sqrtf(u), p = 6.2831853f * v; return norm(add(add(mul(a, r * cosf(p)), mul(b, r * sinf(p))), mul(n, sqrtf(fmaxf(0, 1 - u))))); }
static V dArea(V p, V n, R *r, int K) {
  if (!nE) return v3(0, 0, 0);
  float ws = 0; V bw = {0}, bL = {0}; float bd = 0, bf = 0;
  for (int c = 0; c < K; c++) {
    float x = rnd(r) * ETOT; int lo = 0, hi = nE - 1; while (lo < hi) { int m = (lo + hi) / 2; if (EC[m] < x) lo = m + 1; else hi = m; }
    Tri *t = &T[EI[lo]]; float a = sqrtf(rnd(r)), b = rnd(r); V q = add(t->a, add(mul(t->e1, a * (1 - b)), mul(t->e2, a * b))), w = sub(q, p); float d2 = dot(w, w), d = sqrtf(d2); w = mul(w, 1 / d);
    float cs = dot(n, w), cl = -dot(t->n, w); if (cs <= 0 || cl <= 0) continue;
    V L = M[t->m].emi; float f = cs * cl / fmaxf(d2, .04f) * ETOT * .3183099f; ws += f; if (rnd(r) * ws < f) { bw = w; bd = d; bf = f; bL = mul(L, 1 / lum(L)); }
  }
  if (bf <= 0 || occ(p, bw, bd * .999f - 1e-3f, 0)) return v3(0, 0, 0); float k = ws / K; return mul(bL, k > 30 ? 30 : k);
}
static V dSun(V p, V n, R *r) {
  if (lum(sunE) <= 0) return v3(0, 0, 0); V a, b; basis(sunD, &a, &b); float q = sunA * sqrtf(rnd(r)), f = 6.2831853f * rnd(r);
  V w = norm(add(sunD, add(mul(a, q * cosf(f)), mul(b, q * sinf(f))))); float c = dot(n, w); if (c <= 0 || occ(p, w, 1e6, 1)) return v3(0, 0, 0); return mul(sunE, c * .3183099f);
}
static V dSpot(V p, V n, R *r, int i) {
  Spot *s = &S[i]; V q = add(s->p, v3((rnd(r) - .5f) * .1f, 0, (rnd(r) - .5f) * .1f)), w = sub(q, p); float d2 = dot(w, w), d = sqrtf(d2); w = mul(w, 1 / d); float c = dot(n, w), k = -dot(s->d, w);
  if (c <= 0 || k <= s->co) return v3(0, 0, 0); if (occ(p, w, d - .02f, 0)) return v3(0, 0, 0); float f = (k - s->co) / (s->ci - s->co); if (f > 1) f = 1; f = f * f * (3 - 2 * f); return mul(s->I, f * c / d2 * .3183099f);
}
// 부딪힌 자리에 저장해 둔 빛(E/π)을 읽는다
static int look(int id, V o, V d, V *e) {
  Look *k = &K[id]; if (!k->k) return 0; float u, v; isectb(&T[id], o, d, &u, &v); float w = 1 - u - v, sw = 0; V s = v3(0, 0, 0);
  if (k->k == 2) { float b[3] = {w, u, v}; for (int i = 0; i < 3; i++) { float *q = Q + 4 * ((size_t)W * H + (size_t)k->a[2 * i]); float g = b[i] * q[3]; if (g > 0) { s = add(s, mul(v3(q[0], q[1], q[2]), g)); sw += g; } } }
  else { float x = w * k->a[0] + u * k->a[2] + v * k->a[4], y = w * k->a[1] + u * k->a[3] + v * k->a[5]; int i = (int)x, j = (int)y; if (i < 0) i = 0; if (j < 0) j = 0; if (i > W - 2) i = W - 2; if (j > H - 2) j = H - 2; x -= i; y -= j;
    for (int c = 0; c < 4; c++) { float *q = Q + 4 * ((size_t)(j + (c >> 1)) * W + i + (c & 1)); float g = ((c & 1) ? x : 1 - x) * ((c >> 1) ? y : 1 - y) * q[3]; if (g > 0) { s = add(s, mul(v3(q[0], q[1], q[2]), g)); sw += g; } } }
  if (sw < 1e-4f) return 0; *e = mul(s, 1 / sw); return 1;
}
static V trace(V p, V d, R *r, int *back) {
  float t; int id = hit(p, d, &t); if (id < 0) return sky; Tri *q = &T[id]; Mat *m = &M[q->m]; float s = dot(d, q->n); if (s > 0 && t < 1.2f && !(m->flag & 2)) *back = 1; else if (t < .055f) *back = 1000;
  V e; if (!look(id, p, d, &e)) { V n = s > 0 ? mul(q->n, -1) : q->n; p = add(add(p, mul(d, t)), mul(n, 1e-3f)); e = K[id].k ? v3(0, 0, 0) : add(dArea(p, n, r, 2), dSun(p, n, r)); }
  return had(m->alb, e);
}
static int inside(Chart *c, float u, float v) {
  int in = 0, o = 0; for (int l = 0; l < c->nl; l++) { int n = c->ln[l], x = 0; for (int i = 0, j = n - 1; i < n; j = i++) { float *a = c->lp + 2 * (o + i), *b = c->lp + 2 * (o + j); if ((a[1] > v) != (b[1] > v) && u < (b[0] - a[0]) * (v - a[1]) / (b[1] - a[1]) + a[0]) x = !x; } o += n; in ^= x; } return in;
}
static int surf(Chart *c, float u, float v, V *p, V *n) { // u,v 미터
  if (c->type == 1) { if (!inside(c, u, v)) return 0; *p = add(c->O, add(mul(c->U, u), mul(c->Vv, v))); *n = c->N; return 1; }
  float a = u / c->lu * c->nu, b = v / c->lv * c->nv; int i = (int)a, j = (int)b; if (i >= c->nu) i = c->nu - 1; if (j >= c->nv) j = c->nv - 1; if (i < 0) i = 0; if (j < 0) j = 0; a -= i; b -= j;
  int w = c->nu + 1; V *g = (V *)c->pos, q0 = g[j * w + i], q1 = g[j * w + i + 1], q2 = g[(j + 1) * w + i], q3 = g[(j + 1) * w + i + 1];
  V du = add(mul(sub(q1, q0), 1 - b), mul(sub(q3, q2), b)), dv = add(mul(sub(q2, q0), 1 - a), mul(sub(q3, q1), a));
  *p = add(add(mul(q0, (1 - a) * (1 - b)), mul(q1, a * (1 - b))), add(mul(q2, (1 - a) * b), mul(q3, a * b))); *n = norm(cross(du, dv)); return dot(*n, *n) > .5f;
}
int main(int ac, char **av) {
  FILE *f = fopen(av[1], "rb"); fseek(f, 0, SEEK_END); size_t z = ftell(f); rewind(f); D = malloc(z); if (fread(D, 1, z, f) != z) return 1; fclose(f); SPP = atoi(av[3]);
  W = F(); H = F(); nM = F(); nT = F(); nC = F(); nS = F(); sky = FV(); sunD = norm(FV()); sunE = FV(); sunA = F();
  M = calloc(nM, sizeof *M); for (int i = 0; i < nM; i++) { M[i].alb = FV(); M[i].emi = FV(); M[i].flag = F(); }
  Tri *T0 = calloc(nT, sizeof *T0); Look *K0 = calloc(nT, sizeof *K0); T = T0; cen = malloc(nT * sizeof *cen); int *id = malloc(nT * sizeof *id);
  for (int i = 0; i < nT; i++) { V a = FV(), b = FV(), c = FV(); T[i].a = a; T[i].e1 = sub(b, a); T[i].e2 = sub(c, a); T[i].n = norm(cross(T[i].e1, T[i].e2)); T[i].m = F(); K0[i].k = F(); for (int j = 0; j < 6; j++) K0[i].a[j] = F(); cen[i] = mul(add(a, add(b, c)), 1 / 3.f); id[i] = i; }
  C = calloc(nC, sizeof *C); for (int i = 0; i < nC; i++) { Chart *c = &C[i]; c->type = F(); c->x = F(); c->y = F(); c->w = F(); c->h = F(); c->lu = F(); c->lv = F();
    if (c->type == 0) { c->nu = F(); c->nv = F(); c->pos = D + P0; P0 += 3 * (c->nu + 1) * (c->nv + 1); }
    else { c->O = FV(); c->U = FV(); c->Vv = FV(); c->N = FV(); c->nl = F(); c->ln = malloc(c->nl * sizeof(int)); int s = 0; for (int l = 0; l < c->nl; l++) s += c->ln[l] = F(); c->lp = D + P0; P0 += 2 * s; } }
  S = calloc(nS + 1, sizeof *S); for (int i = 0; i < nS; i++) { S[i].p = FV(); S[i].d = norm(FV()); S[i].I = FV(); S[i].ci = F(); S[i].co = F(); }
  B = malloc((2 * nT + 2) * sizeof *B); build(id, nT, 0); Tri *T1 = malloc(nT * sizeof *T1); K = malloc(nT * sizeof *K); for (int i = 0; i < nT; i++) { T1[i] = T0[id[i]]; K[i] = K0[id[i]]; } T = T1;
  EI = malloc(nT * sizeof(int)); EC = malloc(nT * sizeof(float)); for (int i = 0; i < nT; i++) { float l = lum(M[T[i].m].emi); if (l > 0) { V c = cross(T[i].e1, T[i].e2); ETOT += l * .5f * sqrtf(dot(c, c)); EI[nE] = i; EC[nE++] = ETOT; } }
  int nV = F(); float *VP = D + P0; size_t NT = (size_t)W * H + nV; float *out = calloc(NT * 4, sizeof(float)); int total = 0; for (int i = 0; i < nC; i++) total += C[i].h; double t0 = omp_get_wtime(); int vs = ac > 4 ? atoi(av[4]) : SPP;
  int *rc = malloc(total * sizeof(int)), *rj = malloc(total * sizeof(int)); { int k = 0; for (int i = 0; i < nC; i++) for (int j = 0; j < C[i].h; j++) { rc[k] = i; rj[k++] = j; } }
  int chunks = (nV + 255) / 256, FS = SPP, FV_ = vs, NP = 6; Q = out;
  for (int pass = 0; pass <= NP; pass++) { // 앞의 여섯 번은 빛이 튕기는 만큼 저장값을 채우고, 마지막에 촘촘하게 모은다
  if (pass == NP) { out = calloc(NT * 4, sizeof(float)); SPP = FS; vs = FV_; } else SPP = vs = pass ? 10 : 16;
  #pragma omp parallel for schedule(dynamic, 2)
  for (int q = 0; q < total + chunks; q++) {
    Chart *c = q < total ? &C[rc[q]] : 0; int j = c ? rj[q] : 0, i0 = c ? 0 : (q - total) * 256, i1 = c ? c->w : (i0 + 256 < nV ? i0 + 256 : nV), spp = c ? SPP : vs;
    for (int i = i0; i < i1; i++) {
      size_t at = c ? (size_t)(c->y + j) * W + c->x + i : (size_t)W * H + i; R r = {(uint64_t)at * 0x9E3779B97F4A7C15ULL + 12345 + (uint64_t)pass * 7919}; for (int k = 0; k < 3; k++) rnd(&r); float r1 = rnd(&r), r2 = rnd(&r); V L = v3(0, 0, 0); int n = 0, bk = 0, cl = 0, tries = 0;
      float du = 0, dv = 0, eu = 0, ev = 0; if (c) { du = c->lu / (c->w - 1); dv = c->lv / (c->h - 1); eu = fminf(.012f, c->lu * .2f); ev = fminf(.012f, c->lv * .2f); }
      for (int s = 0; s < spp; s++) {
        V p, nn; if (c) { float u = (i + rnd(&r) - .5f) * du, v = (j + rnd(&r) - .5f) * dv; u = fminf(fmaxf(u, eu), c->lu - eu); v = fminf(fmaxf(v, ev), c->lv - ev); if (!surf(c, u, v, &p, &nn)) { if (++tries > 24 && !n) break; continue; } } else { float *g = VP + 6 * i; p = v3(g[0], g[1], g[2]); nn = v3(g[3], g[4], g[5]); }
        n++; p = add(p, mul(nn, 1.5e-3f)); L = add(L, add(dArea(p, nn, &r, 8), dSun(p, nn, &r))); if (nS && !(s & 7)) for (int k = 0; k < nS; k++) L = add(L, mul(dSpot(p, nn, &r, k), 8));
        float a = r1 + (s + 1) * .7548776662f, b = r2 + (s + 1) * .5698402910f; int back = 0; L = add(L, trace(p, cosdir(nn, a - floorf(a), b - floorf(b)), &r, &back)); bk += back == 1; cl += back == 1000;
      }
      float *o = out + 4 * at; if (n && bk < n * .45f && cl + bk < n * .56f) { o[0] = L.x / n; o[1] = L.y / n; o[2] = L.z / n; o[3] = 1; }
    }
  }
  }
  f = fopen(av[2], "wb"); fwrite(out, 16, NT, f); fclose(f); fprintf(stderr, "tris %d charts %d verts %d emit %d spots %d  %.1fs\n", nT, nC, nV, nE, nS, omp_get_wtime() - t0); return 0;
}
