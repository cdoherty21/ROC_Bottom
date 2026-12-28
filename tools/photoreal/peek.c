// Depth-buffered flat-colour picture of quads, for peek.py. No light bake, no textures.
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
static float *rd(const char *f, long *n) { FILE *h = fopen(f, "rb"); fseek(h, 0, SEEK_END); long s = ftell(h); rewind(h); float *b = malloc(s); if (fread(b, 1, s, h) != (size_t)s) exit(1); fclose(h); *n = s/4; return b; }
int main(int c, char **a) {                                     // tris.f32: 9 camera-space floats (x right, y up, z forward) + rgb; w h focal
  long n; float *t = rd(a[1], &n); int W = atoi(a[3]), H = atoi(a[4]); float F = atof(a[5]); float *z = calloc(W*H, 4); unsigned char *o = malloc(W*H*3);
  for (int i = 0; i < W*H; i++) { o[i*3] = 226; o[i*3+1] = 196; o[i*3+2] = 160; }
  for (long k = 0; k+12 <= n; k += 12) {
    float *p = t+k, q[4][3]; int m = 0;
    for (int i = 0; i < 3; i++) { float *A = p+i*3, *B = p+(i+1)%3*3, e = .1f; if (A[2] > e) { q[m][0] = A[0]; q[m][1] = A[1]; q[m++][2] = A[2]; } if ((A[2] > e) != (B[2] > e)) { float s = (e-A[2])/(B[2]-A[2]); q[m][0] = A[0]+(B[0]-A[0])*s; q[m][1] = A[1]+(B[1]-A[1])*s; q[m++][2] = e; } }
    for (int j = 1; j+1 < m; j++) {
      float *v[3] = {q[0], q[j], q[j+1]}, x[3], y[3], d[3]; for (int i = 0; i < 3; i++) { d[i] = 1/v[i][2]; x[i] = W/2.f+v[i][0]*F*d[i]; y[i] = H/2.f-v[i][1]*F*d[i]; }
      float D = (x[1]-x[0])*(y[2]-y[0])-(x[2]-x[0])*(y[1]-y[0]); if (fabsf(D) < 1e-6f) continue;
      int x0 = fmaxf(0, floorf(fminf(x[0], fminf(x[1], x[2])))), x1 = fminf(W-1, ceilf(fmaxf(x[0], fmaxf(x[1], x[2])))), y0 = fmaxf(0, floorf(fminf(y[0], fminf(y[1], y[2])))), y1 = fminf(H-1, ceilf(fmaxf(y[0], fmaxf(y[1], y[2]))));
      for (int Y = y0; Y <= y1; Y++) for (int X = x0; X <= x1; X++) { float u = ((X+.5f-x[0])*(y[2]-y[0])-(x[2]-x[0])*(Y+.5f-y[0]))/D, w = ((x[1]-x[0])*(Y+.5f-y[0])-(X+.5f-x[0])*(y[1]-y[0]))/D; if (u < 0 || w < 0 || u+w > 1) continue; float s = d[0]+u*(d[1]-d[0])+w*(d[2]-d[0]); if (s > z[Y*W+X]) { z[Y*W+X] = s; for (int i = 0; i < 3; i++) o[(Y*W+X)*3+i] = p[9+i]; } }
    } }
  FILE *h = fopen(a[2], "wb"); fwrite(o, 1, W*H*3, h); fclose(h); return 0; }
