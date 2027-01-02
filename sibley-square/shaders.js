// One forward shader for everything: traced bounce light from the lightmap + one crisp sun + reflections.
export const VERT = `
attribute vec4 tangent4; attribute vec2 luv; attribute vec4 extra;
uniform mat4 shadowM; uniform float time;
varying vec3 vP,vN,vT; varying float vS; varying vec2 vUv,vL; varying vec4 vX;
void main(){
  vec3 p=position; vUv=uv; vL=luv; vX=extra; vN=normal; vT=tangent4.xyz; vS=tangent4.w<0.?-1.:1.;
  #ifdef FLAG
  float u=extra.x/255.; p+=normal*(sin(time*2.6-u*7.+position.z*2.)*.07+sin(time*4.3-u*13.)*.03)*u;
  #endif
  vP=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;

export const FRAG = `
precision highp float; precision highp sampler2DShadow;
uniform sampler2D tC,tN,tMacro,tLight,tVis,tSky,tRS,tRN,tRW,tRE; uniform sampler2DShadow tShadow;
uniform mat4 shadowM; uniform vec3 sunDir,sunCol,tint; uniform vec2 tile; uniform float lightMax,skyMax,roughBase,metal,time,final,capture,shadowTexel,exposure;
varying vec3 vP,vN,vT; varying float vS; varying vec2 vUv,vL; varying vec4 vX;
#include <tonemapping_pars_fragment>
const float PI=3.14159265;
float h1(float n){return fract(sin(n*127.1)*43758.5453);} float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
vec3 sky(vec3 d,float lod){
  float el=asin(clamp(d.z,0.,1.)); float az=atan(d.y,d.x); vec2 q=vec2(fract(az/6.2831853+1.),.004+.992*el/1.5707963);
  // explicit gradients avoid the seam where azimuth wraps
  vec3 c=textureLod(tSky,q,lod).rgb; c=pow(c,vec3(2.2))*skyMax;
  float below=clamp(-d.z*9.,0.,1.); return mix(c,vec3(.24,.235,.23),below);
}
float shadow(vec3 P,vec3 N){
  vec4 s=shadowM*vec4(P+N*.035,1.); vec3 c=s.xyz*.5+.5; if(c.x<0.||c.y<0.||c.x>1.||c.y>1.||c.z>1.)return 1.;
  float r=0.; float k=shadowTexel*1.05;
  for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)r+=texture(tShadow,vec3(c.xy+vec2(float(i),float(j))*k,c.z-.00022));
  return r/9.;
}
float D(float nh,float a){float a2=a*a,d=nh*nh*(a2-1.)+1.;return a2/(PI*d*d);}
float Vis(float nv,float nl,float a){float k=a*.5;return .25/((nv*(1.-k)+k)*(nl*(1.-k)+k));}
vec4 wall(sampler2D t,vec3 P,vec3 R,vec3 o,vec3 n,vec3 u,float u0,float u1){   // street wall seen in a mirror
  float dn=dot(R,n); if(dn>-.0005)return vec4(0.); float s=dot(o-P,n)/dn; if(s<0.)return vec4(0.); vec3 h=P+R*s; float a=(dot(h,u)-u0)/(u1-u0),b=h.z/56.;
  if(a<0.||a>1.||b>1.||b<0.)return vec4(0.); return textureLod(t,vec2(a,b),clamp(log2(max(s,1.)*.02),0.,4.));
}
vec3 mirror(vec3 P,vec3 R,float lod){
  vec3 s=sky(R,lod); if(capture>.5)return s; vec4 w=vec4(0.);
  if(R.y<0.&&P.y>-12.)w=wall(tRS,P,R,vec3(0.,-30.5,0.),vec3(0.,1.,0.),vec3(-1.,0.,0.),-150.,60.);
  else if(R.y>0.&&P.y<-12.)w=wall(tRN,P,R,vec3(0.,0.,0.),vec3(0.,-1.,0.),vec3(1.,0.,0.),-60.,150.);
  if(w.a<.5){ vec4 q=vec4(0.); if(R.x<0.&&P.x>-10.)q=wall(tRW,P,R,vec3(-20.4,0.,0.),vec3(1.,0.,0.),vec3(0.,1.,0.),-60.,70.);
    else if(R.x>0.&&P.x<-10.)q=wall(tRE,P,R,vec3(0.,0.,0.),vec3(-1.,0.,0.),vec3(0.,-1.,0.),-70.,60.); w=mix(q,w,w.a); }
  vec3 g=vec3(.17,.165,.155); if(R.z<0.){float t=-P.z/R.z; vec3 h=P+R*t; if(h.y>-30.5&&h.y<0.)return g*(.75+.5*shadow(h+vec3(0.,0.,.3),vec3(0.,0.,1.)));if(h.x>-20.4&&h.x<0.)return g;}
  return mix(s,w.rgb/max(w.a,.01),w.a);
}
#ifdef GLASS
vec3 room(vec3 P,vec3 V,vec3 N,vec3 T,float day){
  float id=floor(vX.x+.5); float kind=floor(vX.y+.5); bool shop=kind>1.5; float lit=mod(kind+.5,2.)>1.?1.:0.;
  vec3 W=shop?vec3(7.2,5.3,9.):vec3(5.6,3.55,7.);
  vec3 r=vec3(dot(V,T),V.z,-dot(V,N)); vec3 p=vec3(clamp(vUv.x,.02,W.x-.02),clamp(vUv.y,.02,W.y-.02),0.);
  vec3 ir=1./(abs(r)+1e-5)*sign(r+1e-9); vec3 far=mix(vec3(0.),W,step(0.,r)); vec3 t3=(far-p)*ir; float t=min(min(t3.x,t3.y),t3.z); vec3 h=p+r*t;
  float f=h1(id+floor(vP.z)*3.); vec3 wallc=mix(vec3(.62,.60,.55),mix(vec3(.45,.47,.48),vec3(.66,.55,.42),f),step(.45,f)); vec3 c; vec3 em=vec3(0.);
  vec3 lamp=mix(vec3(1.,.93,.82),vec3(1.,.78,.52),shop?.7:step(.7,h1(id*1.7)));
  if(t==t3.y){ if(r.y>0.){c=vec3(.62); vec2 q=vec2(h.x/1.85,h.z/2.6); vec2 g=fract(q); float s=smoothstep(.42,.44,g.x)*smoothstep(.58,.56,g.x)*smoothstep(.12,.14,g.y)*smoothstep(.88,.86,g.y); em=lamp*s*lit*1.5; vec2 e=abs(fract(h.xz/.61)-.5); c*=1.-.12*step(.47,max(e.x,e.y));}
    else c=mix(vec3(.16,.14,.12),vec3(.30,.27,.23),h1(id*2.3))*(.8+.2*h2(floor(h.xz/.6))); }
  else if(t==t3.z){ c=wallc; float d=step(.30,fract(h.x/W.x+f))*step(fract(h.x/W.x+f),.47)*step(h.y,2.2); c=mix(c,vec3(.10,.08,.07),d); float pic=step(.6,fract(h.x/W.x+f))*step(fract(h.x/W.x+f),.86)*step(1.1,h.y)*step(h.y,2.); c=mix(c,vec3(.25,.2+.2*f,.3),pic*.7);}
  else c=wallc*.9;
  float dep=h.z; float amb=(lit>.5?.15:.012)+day*.085*exp(-dep/2.0)*(.6+.4*h.y/W.y); vec3 col=c*amb*mix(vec3(1.),lamp,lit*.6);
  // desks, shelves and mannequin-height clutter as two silhouettes in depth
  for(int i=0;i<2;i++){ float z=i==0?1.25+f:3.4+f; float tt=(z-p.z)/max(r.z,1e-4); if(tt>0.&&tt<t){ vec3 q=p+r*tt; float cell=floor(q.x/(shop?.8:1.1)+float(i)*3.7); float hh=(shop?.9:.72)+h1(cell+id)*(shop?1.0:.55); float gap=step(.12,fract(q.x/(shop?.8:1.1)+float(i)*3.7)); if(q.y<hh&&gap>.5&&h1(cell*3.1+id)>.3){ vec3 o=mix(vec3(.07,.065,.06),vec3(.34,.28,.22)*vec3(1.,.6+.6*h1(cell),.5+.8*h1(cell+4.)),h1(cell+9.)*.8); col=o*((lit>.5?.15:.012)+day*.10*exp(-z/2.0)); em=vec3(0.); t=tt; } } }
  return col+em;
}
#endif
float palpha=1.;
void main(){
  vec3 N=normalize(gl_FrontFacing||GLASSF>0?vN:-vN); vec3 V=normalize(vP-cameraPosition); float dist=length(vP-cameraPosition);
  vec3 T=normalize(vT-N*dot(vT,N)); vec3 B=cross(N,T)*vS;
  vec3 L=pow(texture2D(tLight,vL).rgb,vec3(2.2))*lightMax; float ao=texture2D(tVis,vL).r; vec3 col;
  float gnl=dot(N,sunDir); float sh=gnl>0.?shadow(vP,N):0.;
  #ifdef GLASS
    float id=floor(vX.x+.5); vec2 w=vUv+id*3.1;                                            // plate glass is never quite flat: long, smooth waves
    vec3 bump=vec3(sin(w.x*2.3+1.7*sin(w.y*1.1+id))+.6*sin(w.x*4.9-w.y*2.2),0.,sin(w.y*2.7+1.5*sin(w.x*1.4+id*2.))+.5*sin(w.y*5.3+w.x*1.9))*.0008;
    vec3 n=normalize(N+T*(bump.x+(h1(id)-.5)*.007)+B*(bump.z+(h1(id+7.)-.5)*.007));
    vec3 R=reflect(V,n); float c=clamp(-dot(V,n),0.,1.); float F=.20+.80*pow(1.-c,5.);     // coated double glazing
    vec3 refl=mirror(vP,R,0.); float s=pow(max(dot(R,sunDir),0.),2600.)*140.*sh; 
    float day=clamp(dot(L,vec3(.4))*1.1+sh*gnl*.8,0.,2.); vec3 rm=room(vP,V,N,T,day)*vec3(.86,.93,.90);
    float cover=vX.z/255.; float edge=1.-cover; float sd=cover>.01?smoothstep(edge-.004,edge+.004,vX.w/255.)*(.96):0.;
    vec3 cloth=vec3(.60,.57,.50)*(.9+.2*h1(id*5.))*(L*.75+sunCol*sh*max(gnl,0.)*.42+.03); rm=mix(rm,cloth,sd);
    float dirt=texture2D(tMacro,vUv*vec2(.31,.23)+id).r; col=rm*(1.-F)+refl*F*mix(1.,.80,dirt)+s*sunCol+(L+sunCol*sh*max(gnl,0.)*.35)*.022*dirt;
    #ifdef LAMP
    #endif
  #else
    vec2 q=vUv/tile; vec3 a=pow(texture2D(tC,q).rgb,vec3(2.2)); vec3 nm=texture2D(tN,q).rgb; vec3 m=texture2D(tMacro,vUv*.043).rgb,m2=texture2D(tMacro,vUv*.0113+.37).rgb;
    #ifdef BRICK
      vec2 q2=q+vec2(.5,.40625); float rw=floor(vUv.y/.05); vec2 cell=vec2(floor((vUv.x+mod(rw,2.)*.1525)/.305)*.305,rw*.05); float bl=textureLod(tMacro,cell*.021,0.).b; if(bl>.5){vec2 gx=dFdx(q),gy=dFdy(q); a=pow(textureGrad(tC,q2,gx,gy).rgb,vec3(2.2)); nm=textureGrad(tN,q2,gx,gy).rgb;}   // whole-brick jump, joints stay aligned
    #endif
    vec2 nxy=(nm.rg-.5)*2.; float rough=nm.b; 
    #ifdef PLAIN
      a=a/.21*.5*tint*1.9; a=mix(tint,a,.8); rough=clamp(roughBase+(rough-.5)*.35,.08,1.);
    #else
      a*=tint;
    #endif
    #ifdef NOTEX
      nxy=vec2(0.); a=mix(a,tint,.75); rough=roughBase;
    #endif
    float up=N.z; a*=.80+.26*m.r+.14*m2.r;
    float wallf=1.-abs(up);
    #ifdef WEATHER
      float st=texture2D(tMacro,vec2(vUv.x*.16,vUv.y*.012)).g; float soot=(1.-smoothstep(.15,.95,ao)); 
      a*=mix(1.,.50+.30*st,soot*.85*wallf); a*=1.-.17*wallf*smoothstep(.55,.85,st); float splash=exp(-max(vP.z-.14,0.)*2.2)*wallf; a*=1.-splash*.34*(.5+m.r);
    #endif
    #ifdef ROAD
      float lane=0.; if(vP.y<-5.2&&vP.y>-22.6){ float y=mod(-vP.y-5.2,2.9)/2.9; lane=smoothstep(.25,.5,y)*smoothstep(1.,.75,y);} 
      float pt=texture2D(tMacro,vP.xy*vec2(.012,.031)).r; a*=.86+.30*pt-.13*lane*m.r; a=mix(a,a*.60,smoothstep(.66,.74,texture2D(tMacro,vP.xy*.023+.2).r)*.5); a*=1.18; rough-=.10*lane;
      float gut=smoothstep(.9,0.,min(abs(vP.y+5.2),abs(vP.y+22.6))); a*=1.-.35*gut*step(-3.,vP.x);
    #endif
    #ifdef PAINT
      float wear=texture2D(tMacro,vP.xy*.37).b*.6+texture2D(tMacro,vP.xy*.09).r*.6; float grain=texture2D(tN,vP.xy/1.1).b; palpha=(1.-smoothstep(.93,1.16,wear*.55+grain*.62))*.95; a*=.80+.3*grain;
    #endif
    #ifdef WALK
      a*=.90+.22*m2.g; 
    #endif
    nxy*=clamp(1.6-dist*.012,.35,1.)*step(.0,1.); float nz=sqrt(max(.04,1.-dot(nxy,nxy))); vec3 n=normalize(T*nxy.x+B*nxy.y+N*nz);
    float bent=1.+.55*dot(n-N,vec3(0.,0.,1.))+.10*dot(n-N,sunDir); float nl=max(dot(n,sunDir),0.)*smoothstep(-.02,.10,gnl);
    #ifdef FLAG
      nl=abs(dot(n,sunDir)); sh=max(sh,.0); nl=.25+.6*nl; sh=shadow(vP,sunDir);
    #endif
    vec3 direct=sunCol*nl*sh; vec3 R=reflect(V,n); vec3 H=normalize(sunDir-V); float nv=max(-dot(n,V),.02),nh=max(dot(n,H),0.),vh=max(dot(H,-V),0.); float al=max(rough*rough,.012);
    vec3 F0=mix(vec3(.04),a,metal); float fr=pow(1.-nv,5.); vec3 Fe=F0+(max(vec3(1.-rough),F0)-F0)*fr; 
    vec3 env=rough<.45?mirror(vP,R,rough*8.):sky(normalize(R+vec3(0.,0.,.25)),6.+rough*2.)*(1.15-rough); env*=smoothstep(0.,.7,ao)*mix(1.,min(1.,dot(L,vec3(.6))/.25),.6);
    vec3 spec=Fe*env*(1.-rough*.72)+sunCol*sh*nl*D(nh,al)*Vis(nv,max(dot(n,sunDir),.02),al)*(F0+(1.-F0)*pow(1.-vh,5.))*PI*.32;
    col=a*(1.-metal)*(L*bent+direct)+spec;
    #ifdef DIALM
      col=pow(texture2D(tC,vUv).rgb,vec3(2.2))*(L+direct)*.95;
    #endif
    #ifdef WHITE
      if(vX.y>8.5&&vX.y<9.5)col=vec3(.02,2.4,1.25);
    #endif
  #endif
  float hz=1.-exp(-max(dist-40.,0.)*.00095); vec3 fogc=sky(normalize(vec3(V.xy,.05)),5.); col=mix(col,fogc*.92,hz);
  if(final>.5){
    col=AgXToneMapping(col*exposure); vec3 g=col; float l=dot(g,vec3(.2126,.7152,.0722)); g=mix(vec3(l),g,1.09); g=pow(max(g,0.),vec3(1.24))*1.06; col=clamp(g,0.,1.);
    col=mix(col*12.92,1.055*pow(max(col,1e-5),vec3(1./2.4))-.055,step(.0031308,col)); col+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;
  }
  gl_FragColor=vec4(col,palpha);
}`;

export const CARV = `attribute vec4 col; varying vec3 vP,vN; varying vec4 vC; void main(){vP=position;vN=normal;vC=col;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`;
// role in col.a: 0 paint, 1 gloss, 2 glass, 3 trim, 4 metal, 5 lamp
export const CARF = FRAG.slice(0, FRAG.indexOf('#ifdef GLASS')).replace(/varying vec3 vP,vN,vT;.*/, 'varying vec3 vP,vN; varying vec4 vC;')+`
void main(){
  vec3 N=normalize(vN),V=normalize(vP-cameraPosition); if(dot(N,V)>0.)N=normalize(N-V*dot(N,V)*1.02); float k=floor(vC.a*8.+.5); vec3 a=pow(vC.rgb,vec3(2.2)); float dist=length(vP-cameraPosition);
  float gnl=dot(N,sunDir),sh=gnl>0.?shadow(vP+N*.03,N):0.; float low=smoothstep(.05,.9,vP.z); float side=.72+.28*N.z;
  vec3 up=sky(vec3(sunDir.xy*.2,1.),8.)*.9; vec3 amb=mix(vec3(.12,.115,.105),up,clamp(N.z*.5+.5,0.,1.))*mix(.35,1.,low)*side;
  vec3 dirt=vec3(.20,.18,.155); if(k<2.)a=mix(a,dirt,(1.-smoothstep(.25,.75,vP.z))*.28);
  vec3 R=reflect(V,N); float c=max(-dot(V,N),0.),F=.04+.96*pow(1.-c,5.); vec3 H=normalize(sunDir-V); float nh=max(dot(N,H),0.); vec3 col;
  float ro=k<1.?.10:k<2.?.2:k<3.?.05:k<4.?.8:k<5.?.3:.12; if(k==3.)F*=.25; vec3 env=mirror(vP,R,ro*7.)*mix(.45,1.,low);
  if(k==2.){a=vec3(.012,.014,.015);F=F*1.6+.02;} vec3 base=a*(amb+sunCol*max(gnl,0.)*sh);
  if(k==4.){vec3 f=mix(vec3(.45),vec3(1.),pow(1.-c,5.))*(.35+a);col=base*.4+env*f*.75;} else col=base*(1.-F)+env*F;
  if(k<1.)col+=a*env*.10; col+=sunCol*sh*min(D(nh,max(ro*ro,.004))*.018,6.)*step(0.,gnl)*(k==3.?.05:1.);
  if(k==5.)col+=a*.12;
  float hz=1.-exp(-max(dist-40.,0.)*.00095); col=mix(col,sky(normalize(vec3(V.xy,.05)),5.)*.92,hz);
  if(final>.5){ col=AgXToneMapping(col*exposure); float l=dot(col,vec3(.2126,.7152,.0722)); col=clamp(pow(max(mix(vec3(l),col,1.09),0.),vec3(1.24))*1.06,0.,1.); col=mix(col*12.92,1.055*pow(max(col,1e-5),vec3(1./2.4))-.055,step(.0031308,col)); }
  gl_FragColor=vec4(col,1.); }`;

export const SKYV = `varying vec3 d; void main(){ vec4 p=vec4(position.xy,1.,1.); vec4 w=inverse(projectionMatrix)*p; d=(inverse(viewMatrix)*vec4(w.xyz/w.w,0.)).xyz; gl_Position=p.xyww; gl_Position.z=gl_Position.w*.99999; }`;
export const SKYF = `precision highp float; varying vec3 d; uniform sampler2D tSky; uniform vec3 sunDir; uniform float skyMax,exposure;
#include <tonemapping_pars_fragment>
void main(){ vec3 n=normalize(d); float el=asin(clamp(n.z,0.,1.)); vec2 q=vec2(fract(atan(n.y,n.x)/6.2831853+1.),.004+.992*el/1.5707963); vec3 c=pow(textureLod(tSky,q,0.).rgb,vec3(2.2))*skyMax;
 float m=max(dot(n,sunDir),0.); c+=vec3(1.,.93,.8)*(pow(m,900.)*2.5+smoothstep(.99994,.99998,m)*30.)*.8;
 col_: c=AgXToneMapping(c*exposure); float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,1.12); c=clamp(pow(max(c,0.),vec3(1.24))*1.06,0.,1.); c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));
 c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.; gl_FragColor=vec4(c,1.); }`.replace('col_: ','');
