// Cloudy afternoon sky, ray-marched once. Output: W x H float RGB, rows = elevation 90..0 deg, columns = azimuth from +X.
// gcc -O3 -march=native -ffast-math -fopenmp sky.c -lm -o sky && ./sky out.f32 W H sx sy sz
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <stdint.h>
typedef struct{float x,y,z;}V;
static inline float h3(int x,int y,int z){uint32_t h=x*374761393u+y*668265263u+z*2147483647u*3u+z*1274126177u;h=(h^(h>>13))*1274126177u;h^=h>>16;return (h&0xffffff)/16777215.f;}
static inline float sm(float t){return t*t*t*(t*(t*6-15)+10);}
static float vn(float x,float y,float z){float fx=floorf(x),fy=floorf(y),fz=floorf(z);int X=fx,Y=fy,Z=fz;x=sm(x-fx);y=sm(y-fy);z=sm(z-fz);
 #define L(a,b,t) ((a)+((b)-(a))*(t))
 return L(L(L(h3(X,Y,Z),h3(X+1,Y,Z),x),L(h3(X,Y+1,Z),h3(X+1,Y+1,Z),x),y),L(L(h3(X,Y,Z+1),h3(X+1,Y,Z+1),x),L(h3(X,Y+1,Z+1),h3(X+1,Y+1,Z+1),x),y),z);}
static float fbm(float x,float y,float z,int o){float s=0,a=.5,t=0;for(int i=0;i<o;i++){s+=a*vn(x,y,z);t+=a;float nx=1.6f*x+1.2f*y,ny=-1.2f*x+1.6f*y;x=nx+17.3f;y=ny+9.1f;z=z*2.03f+5.7f;a*=.5f;}return s/t;}
static const float B=1.35,T=2.5;
static float dens(V p,int o){float h=(p.z-B)/(T-B);if(h<=0||h>=1)return 0;
 float c=fbm(p.x*.17f+3.1f,p.y*.17f+8.2f,1.5f,3);                 // where the cloud fields are
 float e=.70f-.62f*(c-.36f)*1.9f;                                  // threshold
 float prof=powf(h,.35f)*(1-h)*1.75f; if(prof>1)prof=1;
 float wx=.35f*fbm(p.x*.8f,p.y*.8f,p.z*.8f+40,2);
 float n=fbm(p.x*.75f+wx,p.y*.75f+wx,p.z*1.15f,o);
 float d=n*(.62f+.38f*prof)-e+.03f; d*=5.2f*prof; return d<0?0:d>1?1:d;}
int main(int c,char**v){int W=atoi(v[2]),H=atoi(v[3]);V s={atof(v[4]),atof(v[5]),atof(v[6])};float l=sqrtf(s.x*s.x+s.y*s.y+s.z*s.z);s.x/=l;s.y/=l;s.z/=l;
 float*o=malloc(12l*W*H);const float SUN[3]={2.35,2.08,1.70},AMB[3]={.40,.50,.66};
 #pragma omp parallel for schedule(dynamic,4)
 for(int j=0;j<H;j++)for(int i=0;i<W;i++){float el=(1-(j+.5f)/H)*M_PI/2,az=(i+.5f)/W*2*M_PI;V d={cosf(el)*cosf(az),cosf(el)*sinf(az),sinf(el)};
  float mu=d.x*s.x+d.y*s.y+d.z*s.z,k=powf(1-d.z,4.2f),k2=powf(1-d.z,14.f);
  float sky[3]={.095f+.36f*k+.12f*k2,.215f+.40f*k+.08f*k2,.50f+.27f*k+.0f*k2};
  float g=.76f,m=(1-g*g)/powf(1+g*g-2*g*mu,1.5f)*.030f, r=.75f*(1+mu*mu);
  for(int a=0;a<3;a++)sky[a]=sky[a]*(.62f+.38f*r)+m*(float[]){1.05,.95,.80}[a];
  // high streaks
  float z=9.f/(d.z+.05f),X=d.x*z,Y=d.y*z;float w=fbm(X*.05f,Y*.05f,7,3)*5;float ci=fbm(X*.10f+Y*.05f+w*.45f,(Y*.42f-X*.21f)+w,3,6)*fbm(X*.045f+9,Y*.045f,11,3);
  ci=ci-.265f;ci=ci<0?0:ci*3.2f;ci=ci>.62f?.62f:ci;ci*=fminf(1,d.z*4);
  float cl=.80f+.9f*m*4;for(int a=0;a<3;a++)sky[a]=sky[a]*(1-ci)+ci*cl*(float[]){1.0,.985,.965}[a];
  // cumulus deck
  float t0=B/(d.z+.02f),t1=T/(d.z+.02f);if(t1>60)t1=60;float tr=1,L[3]={0,0,0};
  if(t0<45){int N=72+(int)(60*(1-d.z));float dt=(t1-t0)/N,jit=h3(i,j,5);
   float ph=.0f;{float g1=.62f,g2=-.18f;ph=.72f*(1-g1*g1)/powf(1+g1*g1-2*g1*mu,1.5f)+.28f*(1-g2*g2)/powf(1+g2*g2-2*g2*mu,1.5f);if(ph>3.2f)ph=3.2f;}
   for(int q=0;q<N&&tr>.015f;q++){float t=t0+(q+jit)*dt;V p={d.x*t,d.y*t,d.z*t};if(p.z<=B)p.z=B+.001f;float D=dens(p,6);if(D<=.002f)continue;
    float tau=0,st=.05f;for(int a=0;a<6;a++){V y={p.x+s.x*st,p.y+s.y*st,p.z+s.z*st};tau+=dens(y,4)*st*1.0f;st*=1.65f;}
    float h=(p.z-B)/(T-B),sg=D*15.f;float at=exp(-sg*dt);
    float dl=expf(-tau*13)*ph*.55f+expf(-tau*3.4f)*.30f+expf(-tau*.9f)*.10f; float pw=1-.55f*expf(-D*7);
    for(int a=0;a<3;a++){float e=SUN[a]*dl*pw+AMB[a]*(.42f+.62f*h);L[a]+=tr*(1-at)*e*.62f;}
    tr*=at;}
   float haze=1-expf(-t0*.055f);for(int a=0;a<3;a++)L[a]=L[a]*(1-haze)+(1-tr)*haze*sky[a]*1.04f;}
  for(int a=0;a<3;a++)o[3*(j*(long)W+i)+a]=sky[a]*tr+L[a];}
 FILE*f=fopen(v[1],"wb");fwrite(o,12,(long)W*H,f);fclose(f);return 0;}
