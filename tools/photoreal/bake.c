#define TRI(q) (P[4*(q)+2].x==P[4*(q)+3].x&&P[4*(q)+2].y==P[4*(q)+3].y&&P[4*(q)+2].z==P[4*(q)+3].z)   /* a triangle is a quad with its last corner doubled: light it the way the game draws it */
// Lightmap baker. Every quad has its own rectangle in the atlas. Each pass gathers sky + the previous pass at the hit point.
// Direct sun is left out at the texel itself (the viewer adds it with a sharp shadow map) but is included in every bounce.
// gcc -O3 -march=native -ffast-math -fopenmp bake.c -lm -o bake
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#include <stdint.h>
typedef struct{float x,y,z;}V;
static inline V v(float a,float b,float c){return (V){a,b,c};}
static inline V sub(V a,V b){return v(a.x-b.x,a.y-b.y,a.z-b.z);}
static inline V add(V a,V b){return v(a.x+b.x,a.y+b.y,a.z+b.z);}
static inline V mul(V a,float s){return v(a.x*s,a.y*s,a.z*s);}
static inline float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
static inline V cross(V a,V b){return v(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x);}
static inline V norm(V a){return mul(a,1/sqrtf(dot(a,a)+1e-20f));}
typedef struct{V a,e1,e2;int q;}Tri; typedef struct{V lo;int l;V hi;int n;}Node;
static Tri*T;static Node*nd;static int nn=0,nt=0;static float*cen;static int*id;static V*blo,*bhi;
static float ar(V l,V h){V d=sub(h,l);return d.x*d.y+d.y*d.z+d.z*d.x;}
static inline V mn(V a,V b){return v(fminf(a.x,b.x),fminf(a.y,b.y),fminf(a.z,b.z));}
static inline V mx(V a,V b){return v(fmaxf(a.x,b.x),fmaxf(a.y,b.y),fmaxf(a.z,b.z));}
static void build(int k,int s,int e){V lo=v(1e9,1e9,1e9),hi=v(-1e9,-1e9,-1e9),cl=lo,ch=hi;
 for(int i=s;i<e;i++){lo=mn(lo,blo[id[i]]);hi=mx(hi,bhi[id[i]]);V c=*(V*)(cen+3*id[i]);cl=mn(cl,c);ch=mx(ch,c);}
 nd[k].lo=lo;nd[k].hi=hi;if(e-s<=4){nd[k].l=s;nd[k].n=e-s;return;}
 float best=1e30;int ba=-1,bb=0;for(int a=0;a<3;a++){float l=(&cl.x)[a],w=(&ch.x)[a]-l;if(w<1e-6)continue;V bl[16],bh[16];int bc[16]={0};for(int b=0;b<16;b++){bl[b]=v(1e9,1e9,1e9);bh[b]=v(-1e9,-1e9,-1e9);}
  for(int i=s;i<e;i++){int b=(cen[3*id[i]+a]-l)/w*15.99f;bc[b]++;bl[b]=mn(bl[b],blo[id[i]]);bh[b]=mx(bh[b],bhi[id[i]]);}
  float ra[16];int rc[16];V L=v(1e9,1e9,1e9),H=v(-1e9,-1e9,-1e9);int c=0;for(int b=15;b>0;b--){L=mn(L,bl[b]);H=mx(H,bh[b]);c+=bc[b];ra[b]=c?ar(L,H):0;rc[b]=c;}
  L=v(1e9,1e9,1e9);H=v(-1e9,-1e9,-1e9);c=0;for(int b=0;b<15;b++){L=mn(L,bl[b]);H=mx(H,bh[b]);c+=bc[b];if(!c||!rc[b+1])continue;float q=ar(L,H)*c+ra[b+1]*rc[b+1];if(q<best){best=q;ba=a;bb=b;}}}
 int m;if(ba<0)m=(s+e)/2;else{float l=(&cl.x)[ba],w=(&ch.x)[ba]-l;int i=s,j=e-1;while(i<=j){int b=(cen[3*id[i]+ba]-l)/w*15.99f;if(b<=bb)i++;else{int t=id[i];id[i]=id[j];id[j]=t;j--;}}m=i;}
 int L=nn;nn+=2;nd[k].l=L;nd[k].n=0;build(L,s,m);build(L+1,m,e);}
static inline float slab(const Node*n,V o,V i,float t){float a=(n->lo.x-o.x)*i.x,b=(n->hi.x-o.x)*i.x,c=(n->lo.y-o.y)*i.y,d=(n->hi.y-o.y)*i.y,e=(n->lo.z-o.z)*i.z,f=(n->hi.z-o.z)*i.z;
 float n0=fmaxf(fmaxf(fminf(a,b),fminf(c,d)),fmaxf(fminf(e,f),0)),f0=fminf(fminf(fmaxf(a,b),fmaxf(c,d)),fminf(fmaxf(e,f),t));return n0<=f0?n0:1e30f;}
static int trace(V o,V d,float*tm,float*U,float*W,int any){V i=v(1/(fabsf(d.x)<1e-9f?1e-9f:d.x),1/(fabsf(d.y)<1e-9f?1e-9f:d.y),1/(fabsf(d.z)<1e-9f?1e-9f:d.z));
 int st[64],sp=0,h=-1;float t=*tm;int k=0;if(slab(nd,o,i,t)>1e29f)return -1;
 for(;;){Node*n=nd+k;if(n->n){for(int a=n->l;a<n->l+n->n;a++){Tri*r=T+a;V p=cross(d,r->e2);float de=dot(r->e1,p);if(fabsf(de)<1e-12f)continue;float q=1/de;V s=sub(o,r->a);float u=dot(s,p)*q;if(u<0||u>1)continue;V x=cross(s,r->e1);float w=dot(d,x)*q;if(w<0||u+w>1)continue;float z=dot(r->e2,x)*q;if(z>1e-4f&&z<t){t=z;h=a;*U=u;*W=w;if(any)return h;}}
   if(!sp)break;k=st[--sp];}
  else{float a=slab(nd+n->l,o,i,t),b=slab(nd+n->l+1,o,i,t);int l=n->l,r=l+1;if(a>b){float z=a;a=b;b=z;int y=l;l=r;r=y;}if(a>1e29f){if(!sp)break;k=st[--sp];}else{if(b<1e29f)st[sp++]=r;k=l;}}}
 *tm=t;return h;}
static inline uint32_t rn(uint32_t*s){uint32_t x=*s;x^=x<<13;x^=x>>17;x^=x<<5;return *s=x;}
static inline float rf(uint32_t*s){return (rn(s)>>8)*(1/16777216.f);}
static void*rd(const char*p,long*n){FILE*f=fopen(p,"rb");if(!f){perror(p);exit(1);}fseek(f,0,2);*n=ftell(f);rewind(f);void*b=malloc(*n);if(fread(b,1,*n,f)!=*n)exit(1);fclose(f);return b;}
int main(int c,char**A){ // dir atlas sx sy sz sunR sunG sunB skyW skyH spp1 spp2 spp3
 char p[512];long n;const char*D=A[1];int S=atoi(A[2]);V sun=norm(v(atof(A[3]),atof(A[4]),atof(A[5])));float sc[3]={atof(A[6]),atof(A[7]),atof(A[8])};int sw=atoi(A[9]),sh=atoi(A[10]);
 snprintf(p,512,"%s/P.f32",D);V*P=rd(p,&n);int Q=n/48;snprintf(p,512,"%s/N.f32",D);V*N=rd(p,&n);snprintf(p,512,"%s/rect.i32",D);int*R=rd(p,&n);snprintf(p,512,"%s/alb.f32",D);float*alb=rd(p,&n);snprintf(p,512,"%s/sky.f32",D);float*sky=rd(p,&n);
 T=malloc(sizeof(Tri)*2*Q);Tri*T0=malloc(sizeof(Tri)*2*Q);cen=malloc(24*Q);blo=malloc(24*Q);bhi=malloc(24*Q);id=malloc(8*Q);
 for(int q=0;q<Q;q++)for(int k=0;k<2;k++){V a=P[4*q],b=P[4*q+1+k],d=P[4*q+2+k];Tri t={a,sub(b,a),sub(d,a),q*2+k};V x=cross(t.e1,t.e2);if(dot(x,x)<1e-14f||alb[4*q+3]>.5f)continue;   // cloth does not block the bake
  T0[nt]=t;blo[nt]=mn(a,mn(b,d));bhi[nt]=mx(a,mx(b,d));V m=mul(add(blo[nt],bhi[nt]),.5f);((V*)cen)[nt]=m;id[nt]=nt;nt++;}
 nd=malloc(sizeof(Node)*2*nt+64);nn=1;build(0,0,nt);for(int i=0;i<nt;i++)T[i]=T0[id[i]];fprintf(stderr,"%d tris %d nodes\n",nt,nn);
 long SS=(long)S*S;float*L=calloc(SS,12),*L2=calloc(SS,12),*V0=calloc(SS,4),*sv=calloc(SS,4);
 V*FN=malloc(12*Q);for(int q=0;q<Q;q++)FN[q]=norm(cross(sub(P[4*q+2],P[4*q]),sub(P[4*q+3],P[4*q+1])));
 for(int ps=0;ps<3;ps++){int spp=atoi(A[11+ps]);
 #pragma omp parallel for schedule(dynamic,32)
 for(int q=0;q<Q;q++){int x0=R[4*q],y0=R[4*q+1],w=R[4*q+2],h=R[4*q+3];uint32_t rs=q*2654435761u+ps*77773u+1;rn(&rs);V fn=FN[q];
  for(int j=0;j<h;j++)for(int i=0;i<w;i++){float es=.12f/(w-1),et=.12f/(h-1),s=(float)i/(w-1),t=(float)j/(h-1);s=s<es?es:s>1-es?1-es:s;t=t<et?et:t>1-et?1-et:t;
   float b0=(1-s)*(1-t),b1=s*(1-t),b2=s*t,b3=(1-s)*t;if(TRI(q)){float v=t<s?t:s;b0=1-s;b1=s-v;b2=v;b3=0;}V o=add(add(mul(P[4*q],b0),mul(P[4*q+1],b1)),add(mul(P[4*q+2],b2),mul(P[4*q+3],b3)));
   V nr=norm(add(add(mul(N[4*q],b0),mul(N[4*q+1],b1)),add(mul(N[4*q+2],b2),mul(N[4*q+3],b3))));if(dot(nr,fn)<0)nr=mul(nr,-1);
   o=add(o,mul(fn,.002f));long px=(long)(y0+j)*S+x0+i;float U,W;
   if(ps==0){float nl=dot(nr,sun),tm=1e9;sv[px]=nl>0&&trace(o,sun,&tm,&U,&W,1)<0?nl:0;continue;}
  }}
 #pragma omp parallel for schedule(dynamic,32)
 for(int q=0;q<Q;q++){int x0=R[4*q],y0=R[4*q+1],w=R[4*q+2],h=R[4*q+3];uint32_t rs=q*2654435761u+ps*99991u+7;rn(&rs);rn(&rs);V fn=FN[q];
  for(int j=0;j<h;j++)for(int i=0;i<w;i++){float es=.12f/(w-1),et=.12f/(h-1),s0=(float)i/(w-1),t0=(float)j/(h-1);long px=(long)(y0+j)*S+x0+i;float sum[3]={0,0,0},vis=0;int back=0;
   float ju=rf(&rs),jv=rf(&rs);V nr0;
   for(int k=0;k<spp;k++){float s=s0+(rf(&rs)-.5f)*.7f/(w-1),t=t0+(rf(&rs)-.5f)*.7f/(h-1);s=s<es?es:s>1-es?1-es:s;t=t<et?et:t>1-et?1-et:t;
    float b0=(1-s)*(1-t),b1=s*(1-t),b2=s*t,b3=(1-s)*t;if(TRI(q)){float v=t<s?t:s;b0=1-s;b1=s-v;b2=v;b3=0;}V o=add(add(mul(P[4*q],b0),mul(P[4*q+1],b1)),add(mul(P[4*q+2],b2),mul(P[4*q+3],b3)));
    nr0=norm(add(add(mul(N[4*q],b0),mul(N[4*q+1],b1)),add(mul(N[4*q+2],b2),mul(N[4*q+3],b3))));if(dot(nr0,fn)<0)nr0=mul(nr0,-1);
    o=add(o,mul(fn,.002f));V tx=fabsf(nr0.z)<.9f?norm(cross(nr0,v(0,0,1))):norm(cross(nr0,v(1,0,0))),ty=cross(nr0,tx);
    float u1=(k+.5f)/spp+ju;u1-=floorf(u1);float u2=k*.6180339887f+jv;u2-=floorf(u2);float r=sqrtf(u1),ph=6.2831853f*u2;V d=add(add(mul(tx,r*cosf(ph)),mul(ty,r*sinf(ph))),mul(nr0,sqrtf(1-u1)));
    if(dot(d,fn)<.001f){d=sub(d,mul(fn,2*dot(d,fn)));}
    float tm=1e9,U,W;int H=trace(o,d,&tm,&U,&W,0);vis+=H<0?1:fminf(tm/1.6f,1);
    if(H<0){if(d.z>0){float az=atan2f(d.y,d.x);if(az<0)az+=6.2831853f;int sx=az/6.2831853f*sw,sy=(1-asinf(fminf(d.z,1))/1.5707963f)*sh;if(sx>=sw)sx=sw-1;if(sy>=sh)sy=sh-1;if(sy<0)sy=0;float*g=sky+3*(sy*sw+sx);for(int a=0;a<3;a++)sum[a]+=g[a];}else for(int a=0;a<3;a++)sum[a]+=.18f;continue;}
    int qk=T[H].q,hq=qk>>1;if(dot(FN[hq],d)>0&&alb[4*hq+3]<.5f){back++;continue;}
    float hs,ht;if(qk&1){hs=U;ht=U+W;}else{hs=U+W;ht=W;} int*r2=R+4*hq;int lx=r2[0]+(int)(hs*(r2[2]-1)+.5f),ly=r2[1]+(int)(ht*(r2[3]-1)+.5f);long lp=(long)ly*S+lx;
    for(int a=0;a<3;a++)sum[a]+=alb[4*hq+a]*(L[3*lp+a]+sc[a]*sv[lp]);}
   float iv=1.f/spp;if(back>spp*.35f){L2[3*px]=-1;V0[px]=-1;}else{for(int a=0;a<3;a++)L2[3*px+a]=sum[a]/(spp-back);V0[px]=vis/(spp-back);}}
  // fill texels that sit inside other geometry from their neighbours
  for(int it=0;it<6;it++){int bad=0;for(int j=0;j<h;j++)for(int i=0;i<w;i++){long px=(long)(y0+j)*S+x0+i;if(L2[3*px]>=0)continue;float s[4]={0};int m=0;for(int b=-1;b<2;b++)for(int a=-1;a<2;a++){int X=i+a,Y=j+b;if(X<0||Y<0||X>=w||Y>=h)continue;long z=(long)(y0+Y)*S+x0+X;if(L2[3*z]<0)continue;for(int e=0;e<3;e++)s[e]+=L2[3*z+e];s[3]+=V0[z];m++;}
    if(m){for(int e=0;e<3;e++)L2[3*px+e]=s[e]/m;V0[px]=s[3]/m;}else bad++;}if(!bad)break;if(it==5)for(int j=0;j<h;j++)for(int i=0;i<w;i++){long px=(long)(y0+j)*S+x0+i;if(L2[3*px]<0){L2[3*px]=L2[3*px+1]=L2[3*px+2]=0;V0[px]=0;}}}}
  float*t=L;L=L2;L2=t;fprintf(stderr,"pass %d done (%d rays per texel)\n",ps,spp);}
 // edge-aware smoothing inside each chart
 for(int q=0;q<Q;q++){int x0=R[4*q],y0=R[4*q+1],w=R[4*q+2],h=R[4*q+3];for(int j=0;j<h;j++)for(int i=0;i<w;i++){long px=(long)(y0+j)*S+x0+i;float s[3]={0},m=0,l0=L[3*px]+L[3*px+1]+L[3*px+2];for(int b=-2;b<3;b++)for(int a=-2;a<3;a++){int X=i+a,Y=j+b;if(X<0||Y<0||X>=w||Y>=h)continue;long z=(long)(y0+Y)*S+x0+X;float l=L[3*z]+L[3*z+1]+L[3*z+2],r=(l-l0)/(.10f*l0+.01f),g=expf(-r*r-(a*a+b*b)*.22f);for(int e=0;e<3;e++)s[e]+=g*L[3*z+e];m+=g;}for(int e=0;e<3;e++)L2[3*px+e]=s[e]/m;}}
 snprintf(p,512,"%s/light.f32",D);FILE*f=fopen(p,"wb");fwrite(L2,12,SS,f);fclose(f);snprintf(p,512,"%s/vis.f32",D);f=fopen(p,"wb");fwrite(V0,4,SS,f);fclose(f);return 0;}
