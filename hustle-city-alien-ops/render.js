'use strict';
// The picture: one lit pass into an off-screen image, then light shafts, glow, tone and the visor.
// Light comes from a low sun with real shadows, from light baked into the world with its bounces, from mirrors of the
// surroundings captured on the spot, and from up to six live lights (muzzle flash, plasma, fire).
const Render=(()=>{
let gl,cv,W=0,H=0,Qy,U={},P={},T={},fbo={},frame,quadVAO,white,ready=false;
const F=new Float32Array(16*4+4*9+4*12+8),stats={draws:0,tris:0};
const QUALITY={
 // sm: sun shadow size, dm: moving shadow size, tex: widest model picture, mirror: share of the screen for water reflections (0 = none), rays: steps in the light shafts
 low:   {name:'Phone, light',scale:.62,maxPx:620000,ms:0,sm:1536,dm:768,taps:1,mirror:0,rays:0,bloom:3,tex:512,lights:2,fires:0,aniso:4,cube:64,parts:.4,detail:1,steps:5,scope:.9,plants:.45,far:.6,near:.62},
 phone: {name:'Phone',scale:.85,maxPx:1150000,ms:4,sm:2048,dm:1024,taps:6,mirror:.46,rays:8,bloom:4,tex:1024,lights:3,fires:1,aniso:4,cube:128,parts:.7,detail:1,steps:8,walk:0,scope:1,plants:.62,far:.7,near:.72},
 high:  {name:'High',scale:1,maxPx:2300000,ms:4,sm:4096,dm:2048,taps:12,mirror:.72,rays:16,bloom:5,tex:2048,lights:4,fires:2,aniso:8,cube:256,parts:1,detail:1,steps:14,ssr:13,scope:1.3,plants:1,far:1,near:1},
 ultra: {name:'Xbox and big screen',scale:1,maxPx:3700000,ms:4,sm:4096,dm:2048,taps:18,mirror:.9,rays:24,bloom:6,tex:2048,lights:6,fires:2,aniso:8,cube:256,parts:1.3,detail:1,steps:20,ssr:18,scope:1.5,plants:1,far:1.35,near:1.35}};
// everything the picture needs to know about the place
const env={sun:V3.nrm([-.62,.30,.60]),sunC:[7.4,5.0,3.2],fog:[.185,.190,.196],fogD:.0018,fogH:.09,fogY:0,sunFog:[.34,.25,.18],water:-.06,amb:13,expo:.99,sky:null,shadowBox:null,probes:[],glow:0};
const view={cam:M34.id(),fov:1.1,near:.09,far:420,scoped:0,hurt:0,breath:0,vig:1,flash:0,time:0,low:0,visor:1,dirt:.5,emp:0};
const FRAME=`layout(std140) uniform Frame{mat4 VP;mat4 SM;mat4 DM;vec4 cam;vec4 sun;vec4 sunC;vec4 fogC;vec4 fogK;vec4 sunF;vec4 misc;vec4 misc2;vec4 fwd;vec4 Lp[6];vec4 Lc[6];vec4 Fi[2];};
`;
const COMMON=`
vec3 hueOf(float t){vec3 c=mix(vec3(.40,.45,.53),vec3(.66,.60,.52),smoothstep(.16,.24,t));c=mix(c,vec3(1.16,.92,.62),smoothstep(.36,.43,t));c=mix(c,vec3(.86,.65,.47),smoothstep(.56,.62,t));c=mix(c,vec3(1.10,1.02,.86),smoothstep(.76,.82,t));return mix(c,vec3(.52,.40,.31),smoothstep(.92,.96,t));}

// Colours are stored squeezed (0..1) so that smoothing of edges and ten bits per channel both work well.
vec3 enc(vec3 c){c=max(c,0.);return sqrt(c/(1.+c));}
vec3 dec(vec3 e){e*=e;return e/max(1.-e,.012);}
`;
const LIT=`${COMMON}
uniform highp sampler2DShadow uSh,uDy;
#if TAPS>1
uniform highp sampler2D uShZ,uDyZ;
#endif
uniform samplerCube uEnv;uniform vec4 uBox[2];
float ggx(float nh,float a){float a2=a*a,d=nh*nh*(a2-1.)+1.;return a2/(3.14159*d*d+1e-6);}
float vis(float nl,float nv,float a){float k=a*.5+.0001;return .25/((nl*(1.-k)+k)*(nv*(1.-k)+k));}
float ign(){return fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));}
#if TAPS>1
// soft sun: first look how far away the thing is that blocks the light, then blur by that. sharp where a foot meets the ground, wide under a high ledge
// M: metres to the shadow picture and back (one over width, depth of the box), tx: size of its dots
float soft(highp sampler2DShadow m,highp sampler2D raw,mat4 B,vec3 p,vec3 n,float sl,float base,float tx,float look){
 vec3 a=(B*vec4(p+n*(base+base*3.*sl),1.)).xyz*.5+.5;if(any(lessThan(a,vec3(.002)))||any(greaterThan(a,vec3(.998))))return 1.;
 vec3 rx=vec3(B[0].x,B[1].x,B[2].x),ry=vec3(B[0].y,B[1].y,B[2].y),rz=vec3(B[0].z,B[1].z,B[2].z);vec2 im=vec2(length(rx),length(ry))*.5;float zm=1./(length(rz)*.5),j=ign()*6.2832,zb=0.,k=0.,tm=tx/min(im.x,im.y),bz=(.012+tm*.6*sl)/zm;
 vec2 e0=vec2(cos(j),sin(j));for(int i=0;i<SEEK;i++){float f=(float(i)+.5)/float(SEEK),t=float(i)*2.39996;vec2 d=vec2(cos(t)*e0.x-sin(t)*e0.y,sin(t)*e0.x+cos(t)*e0.y)*sqrt(f)*look*im;float z=textureLod(raw,a.xy+d,0.).r;if(z<a.z-bz-sqrt(f)*look*sl*.9/zm){zb+=z;k+=1.;}}
 if(k<.5)return texture(m,a-vec3(0.,0.,bz));if(k>float(SEEK)-.5)return 0.;
 float w=clamp((a.z-zb/k)*zm*.030,tm*.9,look);a=(B*vec4(p+n*(base+(base*3.+w*.7)*sl),1.)).xyz*.5+.5;float r=0.;
 for(int i=0;i<TAPS;i++){float f=(float(i)+.5)/float(TAPS),t=float(i)*2.39996;vec2 d=vec2(cos(t)*e0.x-sin(t)*e0.y,sin(t)*e0.x+cos(t)*e0.y)*sqrt(f)*w*im;r+=texture(m,vec3(a.xy+d,a.z-bz));}
 return r/float(TAPS);}
#endif
float sunlit(vec3 p,vec3 n){
 float sl=1.-clamp(dot(n,sun.xyz),0.,1.);
#if TAPS>1
 float s=soft(uSh,uShZ,SM,p,n,sl,.02,1./SMS,.55);if(s<=.002)return 0.;
 vec3 b=(DM*vec4(p,1.)).xyz*.5+.5;float ed=smoothstep(0.,.05,min(min(b.x,1.-b.x),min(b.y,1.-b.y)));if(ed>0.)s=min(s,mix(1.,soft(uDy,uDyZ,DM,p,n,sl,.008,1./DMS,.22),ed));
 return s;
#else
 vec3 a=(SM*vec4(p+n*(.02+.07*sl),1.)).xyz*.5+.5;float s=1.;
 if(all(greaterThan(a,vec3(.001)))&&all(lessThan(a,vec3(.999))))s=texture(uSh,a-vec3(0.,0.,.0004));
 if(s<=.002)return 0.;
 vec3 b=(DM*vec4(p+n*(.008+.03*sl),1.)).xyz*.5+.5;
 if(all(greaterThan(b,vec3(.002)))&&all(lessThan(b,vec3(.998))))s=min(s,mix(1.,texture(uDy,b-vec3(0.,0.,.0007)),smoothstep(0.,.05,min(min(b.x,1.-b.x),min(b.y,1.-b.y)))));
 return s;
#endif
}
vec3 envAt(vec3 r,float ro,vec3 p){
 // bend the mirror ray to the walls of the captured room
 if(uBox[0].w>0.){vec3 a=(uBox[1].xyz-p)/r,b=(uBox[0].xyz-p)/r,m=max(a,b);float t=min(min(m.x,m.y),m.z);vec3 c=(uBox[0].xyz+uBox[1].xyz)*.5;c.y=uBox[1].w;r=normalize(p+r*t-c);}
 return dec(textureLod(uEnv,r,sqrt(ro)*misc2.w).rgb);}
// mist that lies in the low places and drifts: thicker here, gone there
float low(vec3 p,float l){float y=max(min(p.y,cam.y)-fogK.w,0.);if(y>2.4)return 0.;vec2 q=mix(cam.xz,p.xz,.72)*.13;float t=misc.y*.05,m=sin(q.x*1.7+t+1.3*sin(q.y*.9-t*.7))+sin(q.y*2.1-t*1.3+1.1*sin(q.x*1.2+t));return min(l,40.)*.0060*smoothstep(-.1,1.6,m)*exp(-y*1.5);}
vec3 haze(vec3 c,vec3 p){vec3 d=p-cam.xyz;float l=length(d);d/=max(l,.001);
 // under the surface colour drowns: red first, then the rest
 if(misc.w>0.&&p.y<fogK.w&&cam.y>fogK.w){float wl=(fogK.w-p.y)*(1.+.42/sqrt(.44+.56*d.y*d.y));vec3 k=exp(-wl*vec3(1.75,.70,.98));c=c*k*mix(1.,.74,smoothstep(0.,.05,fogK.w-p.y))+vec3(.0030,.0062,.0052)*(1.-k.g);}
 float a=max(cam.y-fogK.z,-4.)*fogK.y,b=max(p.y-fogK.z,-4.)*fogK.y,h=b-a;float rho=abs(h)<.01?exp(-.5*(a+b)):(exp(-a)-exp(-b))/h;
 float f=1.-exp(-max(l-1.,0.)*fogK.x*(.25+.75*rho)-low(p,l));float g=max(dot(d,sun.xyz),0.);
 vec3 k=fogC.rgb*(1.-.35*max(-d.y,0.))+sunF.rgb*(pow(g,5.)*.55+pow(g,48.)*1.1);
 return mix(c,k,clamp(f,0.,.985));}
#ifdef SSR
uniform sampler2D uLastC;uniform highp sampler2D uLastD;uniform mat4 uPV;
float metres(float z){return 2.*NEARZ*FARZ/(FARZ+NEARZ-(z*2.-1.)*(FARZ-NEARZ));}
vec4 onScreen(vec3 p,vec3 d){float t=.07,t0=0.;for(int i=0;i<SSR;i++){vec4 k=uPV*vec4(p+d*t,1.);if(k.w<.12)break;vec2 u=k.xy/k.w*.5+.5;if(any(lessThan(u,vec2(0.)))||any(greaterThan(u,vec2(1.))))break;float z=textureLod(uLastD,u,0.).r,D=metres(z);
  if(z>.06&&z<.99999&&k.w>D&&k.w-D<.10+(t-t0)*1.6){float a=t0,b=t;for(int j=0;j<5;j++){float m=(a+b)*.5;k=uPV*vec4(p+d*m,1.);u=k.xy/k.w*.5+.5;if(k.w>metres(textureLod(uLastD,u,0.).r))b=m;else a=m;}
   vec2 e=smoothstep(vec2(0.),vec2(.10),u)*smoothstep(vec2(0.),vec2(.10),1.-u);D=metres(textureLod(uLastD,u,0.).r);return vec4(min(dec(textureLod(uLastC,u,0.).rgb),vec3(12.)),e.x*e.y*smoothstep(.45,.1,abs(k.w-D))*smoothstep(18.,9.,t));}
  t0=t;t*=1.38;}return vec4(0.);}
#endif
// the fires themselves, seen in the metal: the mirror ray is followed to the sheet of flame, and the same moving tongues are drawn there
vec3 flames(vec3 p,vec3 r,float ro){vec3 c=vec3(0.);
#if FIRES>0
 for(int i=0;i<FIRES;i++){if(float(i)>=misc.z)break;vec4 f=Fi[i];vec2 d=f.xz-p.xz;float D=length(d);if(D>16.)continue;vec2 nf=d/max(D,.05);float den=dot(r.xz,nf);if(den<.04)continue;float t=max(D,.05)/den;vec3 h=p+r*t;float bl=.03+ro*ro*min(t,4.)*1.1/f.w,x=dot(h.xz-f.xz,vec2(-nf.y,nf.x))/(f.w*.80),y=(h.y-f.y)/(f.w*(1.45+min(t,2.)*1.1));if(abs(x)>1.3+bl||y<-.2-bl||y>1.2+bl)continue;
  float T=misc.y+float(i)*7.3,xs=x+.15*sin(y*6.-T*8.)*y+.10*sin(y*13.-T*13.+2.)*y,top=.50+.26*sin(xs*4.9+T*5.1)+.25*sin(xs*12.7-T*7.3)+.10*sin(xs*27.+T*11.),b=smoothstep(top+.04+bl,top*.35-bl,y)*smoothstep(1.+bl,.5-bl*.5,abs(xs))*smoothstep(-.10-bl,.08,y);
  c+=mix(vec3(2.4,.50,.06),vec3(9.,4.6,1.4),b*b)*b/(1.+bl*bl*2.5);}
#endif
 return c;}
struct Mat{vec3 al;float ro,me,ao,em;};float gSelf=1.,gCoat=0.;
// n: detailed normal, N: smooth normal, E: light arriving from all round, so: how open the mirror direction is
// what a rough metal still gets from all round it, where the nearest probe is too far off to know
float gFill=0.;
vec3 light(Mat m,vec3 n,vec3 N,vec3 V,vec3 p,vec3 E,float so){
 vec3 gx=dFdx(n),gy=dFdy(n);float va=min(.30*(dot(gx,gx)+dot(gy,gy)),.16);float ro=clamp(m.ro,.045,1.),a=sqrt(ro*ro*ro*ro+va);ro=sqrt(a);float nv=clamp(dot(n,V),.02,1.);vec3 f0=mix(vec3(.04),m.al,m.me),dif=m.al*(1.-m.me);
 float gr=pow(1.-nv,5.);vec3 FE=f0+(max(vec3(1.-ro),f0)-f0)*gr;vec3 c=dif*(1.-FE)*E*m.ao;
 // light that bounces more than once between the tiny bumps of a rough metal is not lost
 vec3 turns=1.+f0*(a*.75);
 float nl=dot(n,sun.xyz);if(nl>0.&&dot(N,sun.xyz)>-.15){float s=sunlit(p,N)*smoothstep(-.15,.1,dot(N,sun.xyz))*gSelf;if(s>0.){vec3 h=normalize(sun.xyz+V);float vh=max(dot(V,h),0.);vec3 fr=f0+(1.-f0)*pow(1.-vh,5.);
  c+=sunC.rgb*s*nl*(dif*(1.-fr)*.3183+fr*min(ggx(max(dot(n,h),0.),max(a,.004)),180.)*vis(nl,nv,a)*turns);}}
 for(int i=0;i<LIGHTS;i++){if(i>=int(misc.x))break;vec3 d=Lp[i].xyz-p;float r2=dot(d,d),R=Lp[i].w;if(r2>R*R)continue;float r=sqrt(r2);vec3 l=d/max(r,.001);float q=dot(n,l);if(q<=0.)continue;float w=1.-r2/(R*R);vec3 k=Lc[i].rgb*(w*w/(r2+.05));vec3 h=normalize(l+V);
  float al2=clamp(a+.045/r,.03,1.);vec3 fl=f0+(1.-f0)*pow(1.-max(dot(V,h),0.),5.);c+=k*q*(dif*(1.-fl)*.3183*Lc[i].a+fl*min(ggx(max(dot(n,h),0.),al2),60.)*vis(q,nv,al2)*turns);}
 vec3 r=reflect(-V,n);r=normalize(mix(r,n,a*.5));vec3 F=FE*turns;
 float o=clamp(pow(nv+m.ao,exp2(-16.*a-1.))-1.+m.ao,0.,1.)*so;
 vec3 ev=max(envAt(r,ro,p),E*(gFill*smoothstep(.10,.45,ro)));
#ifdef SSR
 if(ro<.40&&max(F.r,F.b)*o>.02){vec4 k=onScreen(p+N*.03,r);ev=mix(ev,k.rgb,k.a*smoothstep(.40,.20,ro));}
#endif
 c+=ev*F*o;if(ro<.66)c+=flames(p,r,ro)*F*max(m.ao,.35);
#if DETAIL
 // a clear coat over the paint: a second, sharp mirror on top
 if(gCoat>.01){vec3 rc=reflect(-V,normalize(mix(n,N,.80)));float nc=clamp(dot(normalize(mix(n,N,.80)),V),0.,1.),fc=(.060+.94*pow(1.-nc,5.))*gCoat;c=c*(1.-fc)+envAt(rc,.07,p)*fc*so*m.ao+flames(p,rc,.10)*(fc*2.2+.05*gCoat);for(int i=0;i<LIGHTS;i++){if(i>=int(misc.x))break;vec3 d=Lp[i].xyz-p;float r2=dot(d,d),R=Lp[i].w;if(r2>R*R)continue;float rr=sqrt(r2);vec3 l=d/max(rr,.001),h=normalize(l+V);float w=1.-r2/(R*R);c+=Lc[i].rgb*(w*w/(r2+.05))*max(dot(n,l),0.)*fc*min(ggx(max(dot(n,h),0.),clamp(.03+.04/rr,.03,.3)),60.)*.3;}if(nl>0.){vec3 h=normalize(sun.xyz+V);c+=sunC.rgb*sunlit(p,N)*nl*fc*min(ggx(max(dot(n,h),0.),.018+va),160.)*.25;}}
#endif
 return c;}
`;
const head=(o={})=>`#version 300 es
precision highp float;precision highp int;precision highp sampler2DArray;precision mediump samplerCube;
#define TAPS ${Qy.taps}
#define SEEK ${Qy.taps>8?7:5}
#define SMS ${Qy.sm}.
#define DMS ${Qy.dm}.
#define LIGHTS ${Qy.lights}
#define DETAIL ${Qy.detail}
#define WALK ${Qy.walk??1}
#define FIRES ${Qy.fires}
#define STEPS ${Qy.steps}
#define NEARZ ${view.near.toFixed(3)}
#define FARZ ${view.far.toFixed(1)}
${Object.entries(o).map(([k,v])=>`#define ${k} ${v}\n`).join('')}${FRAME}`;
const OCT=`vec3 oct(vec2 e){vec3 n=vec3(e,1.-abs(e.x)-abs(e.y));if(n.z<0.)n.xy=(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.);return normalize(n);}`;
// ---- the world: surfaces from a stack of material pictures, light from the baked sheet
const worldVS=`layout(location=0) in vec3 aP;layout(location=1) in vec2 aQ;layout(location=2) in vec4 aN;layout(location=3) in vec2 aL;uniform vec4 uMt[60];
out vec3 vW,vN;out float vE;out vec2 vL;flat out ivec2 vK;flat out vec4 vA,vB,vC;void main(){vW=aP*128.;vN=aN.xyz;vE=aN.w;vL=aL;vK=ivec2(aQ+.5);vA=uMt[vK.x*3];vB=uMt[vK.x*3+1];vC=uMt[vK.x*3+2];gl_Position=VP*vec4(vW,1.);}`;
const worldFS=`in vec3 vW,vN;in float vE;in vec2 vL;flat in ivec2 vK;flat in vec4 vA,vB,vC;out vec4 o;
uniform sampler2DArray uAlb,uRel;uniform sampler2D uLm,uLd,uGrain,uWear,uSkin,uPool;
${LIT}
// where the bed of the river shines: a few strong places, patches between them, thin veins. the light baker uses the same lines
float bedS(vec2 p){vec2 a=p-vec2(-2.4,21.5),b=p-vec2(1.6,57.),c=p-vec2(-1.6,70.),d=p-vec2(.2,85.5),e=p-vec2(.9,8.);return exp(-dot(a,a)/4.4)+exp(-dot(b,b)/6.2)+exp(-dot(c,c)/4.6)+exp(-dot(d,d)/7.)+.8*exp(-dot(e,e)/2.4);}
float bedG(vec2 p){float x=p.x,z=p.y,s=sin(x*.9+1.3*sin(z*.37))*sin(z*.61+1.1*sin(x*.53)+.7)+.5*sin(x*.41+z*.23+2.);
 float v=pow(1.-abs(sin(x*.55+1.9*sin(z*.31+.6)+.6*sin(z*1.7))),9.)*smoothstep(-.3,.7,sin(x*.33-z*.19+1.)),w=pow(1.-abs(sin(z*.47+1.6*sin(x*.6+1.1)+.5*sin(x*2.1))),9.)*smoothstep(0.,.9,sin(x*.27+z*.24));
 return .50*smoothstep(.62,1.25,s)+.62*(v+w)+1.15*bedS(p);}
uniform sampler2D uRp;uniform vec4 uRc;
// dripstone as a height: thin rings it grew in, folds that wander as they run down, and pits. seen from the side it faces, so nothing is drawn out along it
vec3 gW;float gF=0.;float tri(vec3 p,float k){return texture(uGrain,p.zy*k).r*gW.x+texture(uGrain,p.xz*k+.37).g*gW.y+texture(uGrain,p.xy*k+.71).b*gW.z;}
float gC;float drip(vec3 p){float w=tri(p,.46),y=p.y+(w-.5)*.10,a=y/.085+sin(y*2.3)*1.1,q=floor(a),f=a-q,rn=fract(sin(q*78.2)*4375.5);float ring=f*(1.-smoothstep(.72,1.,f))*(.25+rn);
 float fo=gF>.5?texture(uGrain,p.xz*1.05+p.y*vec2(.13,.17)).r:tri(p,.83);gC=ring*.35+fo;return .016*ring+.045*fo+.013*tri(p,1.9)+.005*texture(uGrain,p.xy*6.3+p.zy*4.1).r;}
// something long swims down there, dark against the light
float eel(vec2 p,float t,float s){float L=4.6,z=mod(t*1.05*s+31.*s,150.)-22.,a=(z-p.y),u=a/L;if(u<0.||u>1.)return 0.;float c=2.7*sin(p.y*.058)+1.3*sin(p.y*.131+2.2)-1.05+s*1.6*sin(p.y*.21+s),w=.30*sin(u*8.-t*2.6)*(.25+u);float r=.26*pow(1.-u,.6)*smoothstep(0.,.08,u);return smoothstep(r+.05,r*.7,abs(p.x-c-w));}
// the bed as the moving surface lets you see it: its light slides and swims, more the deeper it lies
vec3 bedL(vec3 p,float up){float dp=fogK.w-p.y,t=misc.y;vec2 q=p.xz;vec2 a=texture(uGrain,q*.19+vec2(t*.021,-t*.013)).rg-.5,b=texture(uGrain,q.yx*.43+vec2(-t*.017,t*.024)).gb-.5;vec2 r=a*.9+b*.6;
 vec2 rc=(q-uRc.xy)/uRc.z;float in1=1.-smoothstep(.40,.49,max(abs(rc.x),abs(rc.y)));if(in1>0.){vec2 k=(texture(uRp,q/uRc.z).rg-.5)*2.;r+=k/(1.+1.2*length(k))*in1*1.5;}
 q+=r*min(dp,.9)*.62;float g=bedG(q);if(g<.01)return vec3(0.);
 vec3 g1=texture(uGrain,q*.115+.2).rgb,g2=texture(uGrain,q*.47).rgb;float w=abs(g1.r-.5)+abs(g2.g-.5)*.35,cr=1.-smoothstep(.0,.085,w),pt=smoothstep(.42,.66,g1.g*.55+g2.r*.45);
 g=g*(.16+.62*pt+1.35*cr)*(1.-.94*max(eel(p.xz+r*.3,t,1.),eel(p.xz+r*.3,t+63.,-.8)));
 return mix(vec3(.02,.62,.22),vec3(.62,1.25,.42),clamp(g*.62-.12,0.,1.))*g*smoothstep(.02,.30,dp)*mix(.15,1.,up);}
// how far each picture is raised, in metres: asphalt, paving, stone, ship plate, brick ...
const float HD[16]=float[16](.030,.022,.034,.120,.022,0.,0.,.02,.05,.012,.030,0.,0.,.004,.13,0.);
// the net of light under and beside moving water: where two sets of ripples meet, light gathers in a line
float net(vec2 p,float t,float ld){vec2 a=textureLod(uGrain,p*.21+vec2(t*.011,t*.008),ld).rg,b=textureLod(uGrain,p.yx*.27+.4-vec2(t*.010,-t*.012),ld).gb;float x=abs(a.x+b.x-.963),y=abs(a.y+b.y-.963);x=max(1.-x*8.,0.);y=max(1.-y*8.,0.);return x*x*x+y*y*y*.8;}
vec2 slope(vec2 e){e=e*2.-1.;return e/sqrt(max(1.-dot(e,e),.12));}
vec3 two(vec3 a,vec3 b){return clamp((a+b-.963)*.7071+.4815,0.,1.);}
int gA;float gT,gMix,gMud;
// ground is three things at once: the old surface, rubble lying on it, and mud in the hollows. the higher one shows
vec3 hAll(vec2 q,float ld2){float a=textureLod(uRel,vec3(q/gT,float(gA)),ld2).a;if(gMix<-1.5)return vec3(a,0.,0.);float b=textureLod(uRel,vec3(q/2.7+.37,14.),ld2).a,rb=.30+b*.95-(1.-gMix)*1.25,md=.10+textureLod(uRel,vec3(q/2.9+.11,8.),ld2).a*.62-(1.-gMud)*.95;a=.42+a*.20;return vec3(max(a,max(rb,md)),smoothstep(-.05,.05,rb-max(a,md)),smoothstep(-.06,.06,md-max(a,rb)));}
void main(){
#ifdef CLIP
 if(vW.y<fogK.w)discard;
#endif
 vec3 N=normalize(vN),V=normalize(cam.xyz-vW);float dist=length(cam.xyz-vW)*sun.w;
 vec4 l0=texture(uLm,vL);vec3 E=l0.rgb*l0.rgb*LMR*misc2.z+vec3(.020,.022,.025);vec3 ld=texture(uLd,vL).rgb*2.-1.;
 int a=vK.y;vec3 T=a==1?vec3(0.,0.,-1.):a==2?vec3(0.,0.,1.):a==4?vec3(-1.,0.,0.):vec3(1.,0.,0.),B=a==0?vec3(0.,0.,1.):vec3(0.,1.,0.);
 vec2 w0=vec2(dot(vW,T),dot(vW,B)),w=w0,GX=dFdx(w0),GY=dFdy(w0);const mat2 RQ=mat2(.7986,.6018,-.6018,.7986);vec3 g1=two(textureGrad(uGrain,w0*.071,GX*.071,GY*.071).rgb,textureGrad(uGrain,RQ*w0*.0437+.37,RQ*GX*.0437,RQ*GY*.0437).rgb);float pw=max(length(GX),length(GY));
 float hgt=1.,cav=1.,self=1.,mask=0.;vec2 wn=vec2(0.);
#ifndef LITE
 // real depth: walk the view ray down into the cracks and broken-out patches
 mask=vC.y*smoothstep(.30,.62,g1.b*.65+g1.r*.45);
 if(mask>.0015){vec2 px=w0*.29;float lod=log2(max(length(abs(GX)+abs(GY))*261.,1.)),fd=mask*smoothstep(17.,6.,dist);
#if DETAIL && WALK
  if(fd>.0004){vec3 vt=vec3(dot(V,T),dot(V,B),max(dot(V,N),.18));vec2 st=-vt.xy/vt.z*fd*.29/float(STEPS);float z=1.,h=textureLod(uWear,px,lod).r,ph=h;vec2 q=px;for(int i=0;i<STEPS;i++){if(h>=z)break;ph=h;z-=1./float(STEPS);q+=st;h=textureLod(uWear,q,lod).r;}
   float d1=h-z,d0=z+1./float(STEPS)-ph;float t=d1/max(d1+d0,.0001);q-=st*t;w+=(q-px)/.29;px=q;
   // the low sun reaches into a crack only so far
   vec3 st3=vec3(dot(sun.xyz,T),dot(sun.xyz,B),dot(sun.xyz,N));if(st3.z>.03){float h0=textureLod(uWear,px,lod).r;vec2 s2=st3.xy/max(st3.z,.12)*fd*.29*.16;for(int i=1;i<6;i++){float hh=textureLod(uWear,px+s2*float(i),lod).r;self=min(self,1.-smoothstep(.03,.16,hh-(h0+.16*float(i))));}}}
#endif
  vec3 wr=textureLod(uWear,px,lod).rgb;float k=smoothstep(60.,9.,dist)*min(mask*30.,1.);hgt=mix(1.,wr.r,k);wn=(wr.gb*2.-1.)*k*1.25;cav=mix(1.,smoothstep(.02,.80,wr.r),k);}
#endif
 gA=int(vB.x+.5);gT=vB.y;gMix=-2.;gMud=-2.;bool grd=N.y>.45&&(vK.x==0||vK.x==1||vK.x==8||vK.x==5);
 if(grd){vec3 g0=textureGrad(uGrain,w0*.0173+.4,((w0+GX)*.0173+.4-w0*.0173+.4),((w0+GY)*.0173+.4-w0*.0173+.4)).rgb;float side=smoothstep(5.6,9.5,abs(vW.x))*step(vW.z,46.);float lo=1.-smoothstep(.0,.55,dot(l0.rgb,vec3(1.)));
  gMix=clamp(smoothstep(.36,.68,g0.r*.62+g1.g*.42+.22*side+.10*lo)+(vK.x==8?.62:vK.x==5?-.12:0.),0.,1.);gMud=clamp(smoothstep(.50,.68,g0.b*.7+g1.r*.32+(vK.x==8?.05:0.))-(vK.x==5?.4:0.),0.,1.);}
 vec3 mixv=vec3(1.,0.,0.);float hN=1.,wetG=0.,ledge=0.;
#ifndef LITE
 {float D0=grd?.17:HD[gA];if(D0>.001&&vA.w<.3&&vA.w>=0.){float lodh=log2(max(length(abs(GX)+abs(GY))/gT*1024.,1.));
#if DETAIL && WALK
  float fd=D0*smoothstep(26.,11.,dist);
  if(fd>.002){vec3 vt=vec3(dot(V,T),dot(V,B),max(dot(V,N),.16));vec2 st=-vt.xy/vt.z*fd/float(STEPS);float z=1.,h=hAll(w,lodh).x,ph=h;vec2 q=w;for(int i=0;i<STEPS;i++){if(h>=z)break;ph=h;z-=1./float(STEPS);q+=st;h=hAll(q,lodh).x;}
   float d1=h-z,d0=z+1./float(STEPS)-ph;q-=st*(d1/max(d1+d0,.0001));w=q;h=hAll(q,lodh).x;
   vec3 s3=vec3(dot(sun.xyz,T),dot(sun.xyz,B),dot(sun.xyz,N));if(s3.z>.03){vec2 s2=s3.xy/max(s3.z,.16)*fd*.10;for(int i=1;i<6;i++){float hh=hAll(q+s2*float(i),lodh).x;self=min(self,1.-smoothstep(.02,.14,hh-(h+.10*float(i))));}}}
#endif
  mixv=hAll(w,lodh);hN=mixv.x;float hb=hAll(w,lodh+4.5).x;ledge=(hN-hb);cav*=clamp(1.+ledge*2.6,.30,1.12);}}
#endif
 vec3 uv=vec3(w/vB.y,vB.x);vec3 al=textureGrad(uAlb,uv,GX/vB.y,GY/vB.y).rgb,rl=textureGrad(uRel,uv,GX/vB.y,GY/vB.y).rgb;
#ifndef LITE
 if(grd){if(mixv.y>.004){vec3 u2=vec3(w/2.7+.37,14.);al=mix(al,textureGrad(uAlb,u2,GX/2.7,GY/2.7).rgb/max(sqrt(vA.rgb),vec3(.3)),mixv.y);rl=mix(rl,textureGrad(uRel,u2,GX/2.7,GY/2.7).rgb,mixv.y);}
  if(mixv.z>.004){vec3 u2=vec3(w/2.9+.11,8.);al=mix(al,textureGrad(uAlb,u2,GX/2.9,GY/2.9).rgb/max(sqrt(vA.rgb),vec3(.3)),mixv.z);rl=mix(rl,textureGrad(uRel,u2,GX/2.9,GY/2.9).rgb,mixv.z);}
  // rain has been: water stands in the low places, and the rest is damp
  float g7=textureGrad(uGrain,w0*.031+.2,((w0+GX)*.031+.2-w0*.031+.2),((w0+GY)*.031+.2-w0*.031+.2)).b*.7+g1.b*.3;wetG=smoothstep(.40,.62,g7+gMud*.12);wetG=max(wetG,fwd.w*(.45+.35*g7));}
#else
 if(grd){al=mix(al,textureGrad(uAlb,vec3(w/2.7+.37,14.),(vec3((w+GX)/2.7+.37,14.)-vec3(w/2.7+.37,14.)).xy,(vec3((w+GY)/2.7+.37,14.)-vec3(w/2.7+.37,14.)).xy).rgb,smoothstep(.4,.7,gMix));}
#endif
 vec3 g2=textureGrad(uGrain,w*.53+.3,((w+GX)*.53+.3-w*.53+.3),((w+GY)*.53+.3-w*.53+.3)).rgb,g3=textureGrad(uGrain,mat2(.87,.5,-.5,.87)*w*1.7,(mat2(.87,.5,-.5,.87)*(w+GX)*1.7-mat2(.87,.5,-.5,.87)*w*1.7),(mat2(.87,.5,-.5,.87)*(w+GY)*1.7-mat2(.87,.5,-.5,.87)*w*1.7)).rgb;
 vec3 nT=vec3(0.);bool org=vK.x==10;if(org){vec3 b3=pow(abs(N),vec3(5.));b3/=b3.x+b3.y+b3.z;vec3 q=vW/vB.y;vec2 ux=q.zy,uy=q.xz,uz=q.xy;vec4 rx=texture(uRel,vec3(ux,vB.x)),ry=texture(uRel,vec3(uy,vB.x)),rz=texture(uRel,vec3(uz,vB.x));al=texture(uAlb,vec3(ux,vB.x)).rgb*b3.x+texture(uAlb,vec3(uy,vB.x)).rgb*b3.y+texture(uAlb,vec3(uz,vB.x)).rgb*b3.z;rl=rx.rgb*b3.x+ry.rgb*b3.y+rz.rgb*b3.z;vec2 sx=rx.xy*2.-1.,sy=ry.xy*2.-1.,sz=rz.xy*2.-1.;nT=vec3(0.,sx.y,sx.x)*b3.x+vec3(sy.x,0.,sy.y)*b3.y+vec3(sz.x,sz.y,0.)*b3.z;}
 Mat m;al*=al;if(grd)al=mix(al,vec3(dot(al,vec3(.33,.45,.22)))*vec3(1.05,1.,.90),.50)*.70;vec3 tint=vA.rgb;al*=tint;al*=.70+.60*mix(g1.r,g2.g,.3);
 m.ro=clamp(rl.z*1.02+.10*(g2.b-.5),.08,1.);m.me=vB.z;m.em=max(vA.w,0.);if(vK.x==3)m.ro=.62+.36*m.ro;bool paint=vA.w<0.;gCoat=0.;m.ao=1.;float up=N.y*.5+.5,wall=1.-abs(N.y);
 vec3 n=N;vec2 bb=slope(rl.xy)*max(vB.w,1.)*1.12*mix(.45,1.,smoothstep(.06,.55,length(abs(GX)+abs(GY))/vB.y*1024.));
 // age. metal: paint lifts, rust blooms under it and bleeds down. stone and brick: stains, salt, moss in the damp
 float run=two(textureGrad(uGrain,vec2(w.x*.42,w.y*.031),vec2(GX.x*.42,GX.y*.031),vec2(GY.x*.42,GY.y*.031)).bbb,textureGrad(uGrain,vec2(w.x*.171+.3,w.y*.019+.6),vec2(GX.x*.171,GX.y*.019),vec2(GY.x*.171,GY.y*.019)).bbb).r;
 if(vK.x>=18||vK.x==10){gW=pow(abs(N),vec3(4.));gW/=gW.x+gW.y+gW.z;if(vK.x==19){run=.5+(run-.5)*.2;gF=1.;}}
 bool plate=vK.x==9||vK.x==17,sheet=paint||vK.x==6||vK.x==7||vK.x==13||vK.x==14;
 if(sheet){ // sheet steel: paint and its clear coat on top, a thin edge of primer, scale and rust that lift in flakes, and bright bare metal where it is rubbed, folded or torn
  float near=smoothstep(34.,6.,dist),burnt=paint?0.:1.,zinc=vK.x==6||paint?0.:1.;vec2 wr2=mat2(.6,.8,-.8,.6)*w;
  vec3 fl=textureGrad(uSkin,mat2(.53,.85,-.85,.53)*w*1.9,(mat2(.53,.85,-.85,.53)*(w+GX)*1.9-mat2(.53,.85,-.85,.53)*w*1.9),(mat2(.53,.85,-.85,.53)*(w+GY)*1.9-mat2(.53,.85,-.85,.53)*w*1.9)).rgb,fm=textureGrad(uSkin,mat2(.87,-.5,.5,.87)*w*.83,(mat2(.87,-.5,.5,.87)*(w+GX)*.83-mat2(.87,-.5,.5,.87)*w*.83),(mat2(.87,-.5,.5,.87)*(w+GY)*.83-mat2(.87,-.5,.5,.87)*w*.83)).rgb;
  vec3 rA=textureGrad(uAlb,vec3(w*.77,7.),(vec3((w+GX)*.77,7.)-vec3(w*.77,7.)).xy,(vec3((w+GY)*.77,7.)-vec3(w*.77,7.)).xy).rgb,rB=textureGrad(uAlb,vec3(wr2*.19+.3,7.),(vec3((wr2+mat2(.6,.8,-.8,.6)*GX)*.19+.3,7.)-vec3(wr2*.19+.3,7.)).xy,(vec3((wr2+mat2(.6,.8,-.8,.6)*GY)*.19+.3,7.)-vec3(wr2*.19+.3,7.)).xy).rgb;vec4 rR=textureGrad(uRel,vec3(w*.77,7.),(vec3((w+GX)*.77,7.)-vec3(w*.77,7.)).xy,(vec3((w+GY)*.77,7.)-vec3(w*.77,7.)).xy);rA*=rA;rB*=rB;
  float zone=smoothstep(.015,.16,dot(rB,vec3(.4,.4,.2)));vec3 ru=rA*mix(.40,1.05,zone);ru=mix(ru,vec3(dot(ru,vec3(.45,.4,.15)))*vec3(1.25,.92,.70),.30);ru=mix(ru,vec3(dot(ru,vec3(.5,.4,.1)))*vec3(1.,.80,.68),.25*(1.-zone));float ruR=clamp(rR.z*mix(.72,1.12,zone),.3,1.),ruM=0.;
  // bare steel, drawn out along the panel
  float br=textureGrad(uGrain,vec2(w.x*.31,w.y*7.3),(vec2((w+GX).x*.31,(w+GX).y*7.3)-vec2(w.x*.31,w.y*7.3)),(vec2((w+GY).x*.31,(w+GY).y*7.3)-vec2(w.x*.31,w.y*7.3))).r;vec3 stA=vec3(.58,.57,.55)*(.72+.42*br+.2*(g3.g-.5));float stR=.13+.20*g3.r+.12*br;
  // how far the rust has come
  float low=smoothstep(.85,.15,vW.y-fogK.w)*wall,q=g1.g*.26+g2.r*.42+g3.b*.20+g2.g*.12+(run-.5)*.22*wall+low*.09-vE*.05+(rR.a-.5)*.16;
  float th=mix(mix(.590,.405,burnt),.505,zinc),ew=.5*pw,rs=smoothstep(th-ew,th+.010+ew,q),pr=smoothstep(th-.020-ew,th-.012+ew,q+(g3.g-.5)*.020)*(1.-rs);
  vec3 tn=burnt>.5?mix(vec3(.055,.082,.080),vec3(.130,.100,.070),smoothstep(.4,.6,g1.r)):tint;if(zinc>.5)tn=vK.x==13?vec3(.27,.275,.28):clamp(al*1.1,vec3(.02),vec3(.5));vec2 bz=(rl.xy*2.-1.)*zinc*1.3;float fade=smoothstep(.35,1.,up)*(.45+.55*g1.r);
  vec3 col=mix(tn,vec3(dot(tn,vec3(.4,.4,.2)))*1.1+.010,.10+.34*fade+.35*burnt*(1.-zinc))*(.62+.38*g1.g);al=col*(.80+.30*g2.g)*(1.+near*(fl.r-.5)*.5);m.me=zinc;m.ro=mix(mix(.30+.12*fl.g,.62,burnt),.36+.22*g3.b,zinc);
  float peel=smoothstep(.590-ew,.610+ew,g1.r*.42+g2.b*.42+up*.17);al=mix(al,col*1.18+.04,peel*.7);m.ro=mix(m.ro,.60,peel);
  al=mix(al,mix(vec3(.080,.040,.026),vec3(.17,.155,.14),smoothstep(.45,.70,g3.g)),pr*.85);m.me*=1.-pr;m.ro=mix(m.ro,.66,pr);
  float bleed=smoothstep(.54,.82,run)*wall*(1.-rs);al=mix(al,al*vec3(.62,.36,.22)+vec3(.010,.004,.001),bleed*.7);
  al=mix(al,ru,rs);m.ro=mix(m.ro,ruR,rs);m.me=mix(m.me,ruM,rs);
  // rubbed edges and folds, long scratches, and places where the scale has come away
  float ek=vE*1.05+(g3.r-.5)*.42+(g2.b-.5)*.40+(rR.a-.5)*.45,edge=smoothstep(.34,.50,ek),line=clamp(max(fl.b*.9,fm.b)*1.7*smoothstep(.44,.60,g2.g),0.,1.)*near,off=smoothstep(.600-ew,.622+ew,g2.b*.42+g3.r*.30+g1.b*.28+(rR.a-.5)*-.26)*rs;
  float bare=clamp(max(edge,max(line*.85,off*mix(.55,.9,burnt))),0.,1.);float tarn=smoothstep(.35,.7,g3.b*.6+g2.r*.4);vec3 bs=mix(stA,mix(stA*vec3(.34,.27,.22),ru*1.3,.45),tarn);
  al=mix(al,bs,bare);m.me=mix(m.me,mix(1.,.55,tarn),bare);m.ro=mix(m.ro,mix(stR,.50,tarn*.8),bare);
  // dirt in the folds, road grime along the sills
  float pitd=smoothstep(-.08,-.55,vE),gr=clamp(smoothstep(.46,.76,g1.b*.5+g2.r*.35+up*.18)*.42+low*(.25+.4*g2.g),0.,.7)*(1.-bare*.8);al=mix(al,vec3(.050,.043,.035)*(.6+.8*g3.g),max(gr,pitd*.8));m.ro=mix(m.ro,.93,max(gr,pitd));m.me*=1.-max(gr*.9,pitd);m.ao*=1.-.55*pitd;
  // relief: flakes, pits, and the step where paint and scale end
  bb=(rR.xy*2.-1.)*rs*(1.-bare*.6)*2.1+(fl.rr-.5)*vec2(.07,-.05)*near*(1.-rs)+(g2.rg-.5)*.06*(1.-rs)+vec2(line*.18,-line*.30)+(g3.rg-.5)*bare*.045+bz;
  {float hL=(1.-rs)*(1.-pr*.5)*(1.-bare)*1.4-off*.9;vec2 wx=GX,wy=GY;float dt=wx.x*wy.y-wx.y*wy.x,hx=dFdx(hL),hy=dFdy(hL);vec2 gh=vec2(hx*wy.y-hy*wx.y,hy*wx.x-hx*wy.x)/(abs(dt)<1e-9?1e-9:dt);float gl2=length(gh);bb-=gh*.0022*near*min(1.,420./max(gl2,1.));}
  gCoat=(1.-burnt)*(1.-max(gr*.6,pitd))*(1.-peel)*(1.-rs)*(1.-pr)*(1.-bare)*(1.-.35*fade);}
 else if(plate){ // the ship: a dark alloy, blued and bronzed where it ran hot, rubbed bright on every edge, with scale and city dust baked on
  float near=smoothstep(60.,10.,dist),hh=textureGrad(uRel,uv,GX/vB.y,GY/vB.y).a,inn=vK.x==17?1.:0.;vec3 fm=textureGrad(uSkin,mat2(.87,-.5,.5,.87)*w*.62,(mat2(.87,-.5,.5,.87)*(w+GX)*.62-mat2(.87,-.5,.5,.87)*w*.62),(mat2(.87,-.5,.5,.87)*(w+GY)*.62-mat2(.87,-.5,.5,.87)*w*.62)).rgb,fl=textureGrad(uSkin,mat2(.53,.85,-.85,.53)*w*1.6,(mat2(.53,.85,-.85,.53)*(w+GX)*1.6-mat2(.53,.85,-.85,.53)*w*1.6),(mat2(.53,.85,-.85,.53)*(w+GY)*1.6-mat2(.53,.85,-.85,.53)*w*1.6)).rgb;
  vec3 rA=textureGrad(uAlb,vec3(mat2(.6,.8,-.8,.6)*w*.45,7.),(vec3(mat2(.6,.8,-.8,.6)*(w+GX)*.45,7.)-vec3(mat2(.6,.8,-.8,.6)*w*.45,7.)).xy,(vec3(mat2(.6,.8,-.8,.6)*(w+GY)*.45,7.)-vec3(mat2(.6,.8,-.8,.6)*w*.45,7.)).xy).rgb;vec4 rR=textureGrad(uRel,vec3(mat2(.6,.8,-.8,.6)*w*.45,7.),(vec3(mat2(.6,.8,-.8,.6)*(w+GX)*.45,7.)-vec3(mat2(.6,.8,-.8,.6)*w*.45,7.)).xy,(vec3(mat2(.6,.8,-.8,.6)*(w+GY)*.45,7.)-vec3(mat2(.6,.8,-.8,.6)*w*.45,7.)).xy);rA*=rA;float st=textureGrad(uGrain,vec2(w.x*.17,w.y*2.9),(vec2((w+GX).x*.17,(w+GX).y*2.9)-vec2(w.x*.17,w.y*2.9)),(vec2((w+GY).x*.17,(w+GY).y*2.9)-vec2(w.x*.17,w.y*2.9))).g,pl=fract(sin(dot(floor(N*3.1+.5),vec3(12.99,78.23,37.72)))*4375.5);
  vec3 g0=textureGrad(uGrain,w0*.023+.17,((w0+GX)*.023+.17-w0*.023+.17),((w0+GY)*.023+.17-w0*.023+.17)).rgb;float ht=g0.r*.60+g1.g*.24+g2.b*.12+(pl-.5)*.05;vec3 tc=mix(vec3(.105,.112,.125),vec3(.36,.225,.095),smoothstep(.47,.53,ht));tc=mix(tc,vec3(.150,.115,.150),smoothstep(.55,.585,ht));tc=mix(tc,vec3(.075,.130,.260),smoothstep(.60,.64,ht));tc=mix(tc,vec3(.13,.165,.18),smoothstep(.69,.75,ht));
  al=mix(vec3(.36,.37,.395),tc*1.75,.50)*(.66+.50*st+.25*(g3.r-.5))*(.70+.62*pl);m.me=.90;m.ro=.16+.17*g3.g+.13*st-.05*inn;
  float sc=smoothstep(.585,.66,g1.g*.45+g2.r*.35+rR.a*.30+(run-.5)*.22*wall-vE*.06);al=mix(al,mix(rA,vec3(dot(rA,vec3(.4))),.45)*mix(vec3(.85,.80,.78),vec3(.6),inn),sc*.85);m.ro=mix(m.ro,clamp(rR.z*1.05,.4,1.),sc);m.me*=1.-.85*sc;
  float ek=vE*1.1+(g3.r-.5)*.5+(g2.b-.5)*.5+(hh-.6)*.35,edge=smoothstep(.36,.54,ek),line=clamp(max(fl.b*.8,fm.b)*1.7*smoothstep(.46,.62,g2.g),0.,1.)*near;float bare=clamp(max(edge*.95,line*.7),0.,1.)*(1.-sc*.35);
  al=mix(al,vec3(.58,.565,.54)*(.62+.6*st),bare);m.ro=mix(m.ro,.20+.24*g3.b,bare);m.me=mix(m.me,1.,bare);
  float sm2=smoothstep(.26,.08,hh)*.75,pit=smoothstep(-.12,-.6,vE);sm2=max(sm2,pit*.8);al=mix(al,vec3(.018,.016,.015),sm2);m.ro=mix(m.ro,.92,sm2);m.me*=1.-sm2;m.ao*=1.-.5*sm2;
  float bleed=smoothstep(.58,.85,run)*wall*(1.-bare);al=mix(al,al*vec3(.60,.46,.36),bleed*.6);
  bb=bb*.85+(rR.xy*2.-1.)*sc*1.5+vec2(line*.2,-line*.3)+(g3.rg-.5)*.10+(g2.rg-.5)*.12;}
 else if(vC.z>.01){float r=g1.g*.55+g2.r*.42+g3.b*.16+(run-.5)*.5*wall;float k=smoothstep(.60-.22*vC.z,.70-.22*vC.z,r),lip=smoothstep(.555-.22*vC.z,.60-.22*vC.z,r)*(1.-k);vec3 ru=mix(vec3(.118,.054,.026),vec3(.050,.030,.022),g3.r)*(.55+.9*g2.g);al=mix(al*(1.+.25*(g3.g-.5)),vec3(.27,.26,.25)*(.7+.6*g3.r),lip*.75);al=mix(al,ru,k);m.ro=mix(mix(m.ro,.34,lip*.6),.93,k);m.me=mix(max(m.me,lip*.8),0.,k);bb+=(g3.rg-.5)*(k*1.5+lip*.8);float bleed=smoothstep(.55,.85,run)*wall*(1.-k);al=mix(al,al*vec3(.72,.42,.27),bleed*.7);}
 else if(m.em<.01){float st=smoothstep(.50,.74,g1.b*.6+g2.g*.45);al*=1.-.34*st*vC.w;float salt=smoothstep(.62,.76,g1.g*.55+run*.35+g3.g*.14)*wall;al=mix(al,vec3(.34,.33,.31)*(.7+.5*g3.r),salt*.45*vC.w);
  float damp=max(smoothstep(.55,.95,up)*.75,smoothstep(2.2,.0,vW.y)*wall),ms=smoothstep(.565,.70,g1.r*.5+g2.b*.38+g3.g*.2+damp*.12+(1.-hgt)*.35)*damp*vC.w;al=mix(al,mix(vec3(.026,.038,.012),vec3(.070,.080,.026),g3.r)*(.6+.8*g3.b),ms*(up>.8?.62:.85));m.ro=mix(m.ro,.95,ms);bb+=(g3.gb-.5)*ms*1.6;}
#ifndef LITE
 if(!sheet&&!plate&&vB.z>.3&&m.em<.01){float nr=smoothstep(20.,4.,dist);if(nr>.01){ // bare metal: pits, dents and long scratches
   vec3 p1=textureGrad(uSkin,mat2(.80,.60,-.60,.80)*w*1.7,(mat2(.80,.60,-.60,.80)*(w+GX)*1.7-mat2(.80,.60,-.60,.80)*w*1.7),(mat2(.80,.60,-.60,.80)*(w+GY)*1.7-mat2(.80,.60,-.60,.80)*w*1.7)).rgb,p2=textureGrad(uSkin,mat2(.34,-.94,.94,.34)*w*.71,(mat2(.34,-.94,.94,.34)*(w+GX)*.71-mat2(.34,-.94,.94,.34)*w*.71),(mat2(.34,-.94,.94,.34)*(w+GY)*.71-mat2(.34,-.94,.94,.34)*w*.71)).rgb;float pit=max(p1.g,p2.g*.8),sl=max(p1.b,p2.b)*(.4+.6*g2.r);p1.b=p1.r;p1.g=mix(p1.r,p2.r,.5);
   al*=1.+nr*(-.55*pit+.55*sl+(p1.b-.5)*.40);m.ro=clamp(m.ro+nr*(pit*.30-sl*.16+(p1.g-.5)*.18),.12,1.);bb+=nr*((p1.rg-.5)*vec2(.7,-.7)*(1.+1.6*pit)+vec2(sl*.25,-sl*.35)+(g2.rg-.5)*.35);}}
 if(vC.y>.03&&m.em<.01){float md=smoothstep(55.,12.,dist);if(md>.01){ // poured stone: boards it was cast in, bolt holes, a coarse broken skin, stains from the bars inside
   vec3 w2=textureGrad(uWear,mat2(.80,.60,-.60,.80)*w0*.83,(mat2(.80,.60,-.60,.80)*(w0+GX)*.83-mat2(.80,.60,-.60,.80)*w0*.83),(mat2(.80,.60,-.60,.80)*(w0+GY)*.83-mat2(.80,.60,-.60,.80)*w0*.83)).rgb;al*=1.+md*(smoothstep(.15,.75,w2.r)-.80)*.75;bb+=md*(w2.gb*2.-1.)*.85;
   if((vK.x==2||vK.x==5)&&wall>.6){float pz=smoothstep(.46,.52,g1.b),v=w.y/.23,pid=floor(v),ph=fract(sin(pid*41.3+floor(w.x*.41+pid*.37)*17.7)*917.3),e=min(fract(v),1.-fract(v))*.23,seam=smoothstep(.012,.002,e);vec3 wd=textureGrad(uGrain,vec2(w.x*.11+ph,w.y*2.6),(vec2((w+GX).x*.11+ph,(w+GX).y*2.6)-vec2(w.x*.11+ph,w.y*2.6)),(vec2((w+GY).x*.11+ph,(w+GY).y*2.6)-vec2(w.x*.11+ph,w.y*2.6))).rgb;
    al*=1.+md*pz*((ph-.5)*.30+(wd.r-.5)*.34-seam*.55);bb+=md*pz*vec2((wd.g-.5)*.25,(wd.b-.5)*.8+(fract(v)<.5?1.:-1.)*seam*.9);
    vec2 bh=(fract(w/vec2(1.22,.92)+.5)-.5)*vec2(1.22,.92);float bl=length(bh),bo=smoothstep(.030,.020,bl),rk=smoothstep(.030,.008,abs(bh.x+(g2.r-.5)*.03))*smoothstep(-.46,-.02,bh.y)*step(bh.y,0.);al*=1.-md*bo*.85;al=mix(al,al*vec3(.62,.38,.24),md*rk*.8);m.ao*=1.-bo*.7*md;}
   float bar=smoothstep(.60,.86,run)*smoothstep(.50,.66,g1.r)*wall;al=mix(al,al*vec3(.80,.50,.32),bar*.75*md);}}
#endif
 // up close: sand, small stones and pinholes in the cement
 if(vK.x==12){float gr=smoothstep(.40,.75,g1.g*.5+g2.r*.4+run*.2);al=mix(vec3(.010,.013,.013),vec3(.16,.14,.115)*(.6+.7*g3.g),gr*.55);m.ro=mix(.06,.70,gr);m.me=0.;bb=(g1.rg-.5)*.05;gCoat=.35*(1.-gr);m.ro=max(m.ro,.10);}
 else if(m.em<.01&&vC.z<.01&&!sheet&&!plate){float nr=smoothstep(17.,3.,dist);if(nr>.01){vec3 g4=textureGrad(uSkin,mat2(.80,.60,-.60,.80)*w*.93,(mat2(.80,.60,-.60,.80)*(w+GX)*.93-mat2(.80,.60,-.60,.80)*w*.93),(mat2(.80,.60,-.60,.80)*(w+GY)*.93-mat2(.80,.60,-.60,.80)*w*.93)).rgb,g5=textureGrad(uSkin,mat2(.34,-.94,.94,.34)*w*2.3,(mat2(.34,-.94,.94,.34)*(w+GX)*2.3-mat2(.34,-.94,.94,.34)*w*2.3),(mat2(.34,-.94,.94,.34)*(w+GY)*2.3-mat2(.34,-.94,.94,.34)*w*2.3)).rgb;float pin=max(g4.g,g5.g*.8),st2=smoothstep(.60,.70,g4.r);al*=1.+nr*((g5.r-.5)*.85+(g4.r-.5)*.75-pin*.50+st2*.16);bb+=nr*(vec2(g5.r-.5,.5-g4.r)*1.35+vec2(g4.r-.5,g5.r-.5)*.8-pin*.3);m.ro=clamp(m.ro-nr*st2*.18,.2,1.);}}
 // broken stone is paler inside; cracks hold black dirt
 al=mix(al,al*1.35+.012,smoothstep(.80,.62,hgt)*smoothstep(.30,.5,hgt)*.8);al*=mix(.16,1.,smoothstep(.12,.55,hgt));m.ro=mix(m.ro,.96,1.-smoothstep(.5,.8,hgt));
 bb+=wn;float so1=1.;
#if DETAIL
 {vec3 t1=normalize(T-N*dot(T,N)),b1=normalize(B-N*dot(B,N));n=normalize(N+t1*bb.x+b1*bb.y);
  if(org){float dn=smoothstep(30.,6.,dist),k1=tri(vW,1.7),k2=tri(vW+5.,5.3);vec3 dx=dFdx(vW),dy=dFdy(vW),r1=cross(dy,N),r2=cross(N,dx);float dt=dot(dx,r1),H=k1*.030+k2*.008;vec3 gd=sign(dt)*(dFdx(H)*r1+dFdy(H)*r2);n=normalize(N+nT*1.5+(n-N)*.25-gd/max(abs(dt),1e-12)*min(1.,dn)*.9);
   // ridges are rubbed pale and dry, hollows stay dark and damp
   float cv=clamp(vE*1.2+(k1-.5)*.7,-1.,1.);al*=mix(1.,.70+.42*smoothstep(-.5,.5,cv)+.30*(k2-.5),dn);m.ao*=mix(.55,1.,smoothstep(-.8,.1,cv));m.ro=mix(m.ro,clamp(.36+.30*k1+.12*cv,.2,.8),.7);}}
#endif
#ifndef LITE
 {float tp=length(abs(GX)+abs(GY))/vB.y*1024.;m.ro=sqrt(sqrt(m.ro*m.ro*m.ro*m.ro+.055*smoothstep(1.,14.,tp)*max(vB.w,.4)));}
 if(!sheet&&!plate&&vC.z<.01&&m.em<.01&&vK.x!=3&&vK.x!=12&&vB.z<.3){ // no two blocks come from the same quarry, and none stayed clean
  vec3 l1=textureGrad(uGrain,w0*.0213+.61,((w0+GX)*.0213+.61-w0*.0213+.61),((w0+GY)*.0213+.61-w0*.0213+.61)).rgb;float pc=fract(sin(dot(floor(N*2.3+.5),vec3(12.99,78.23,37.72)))*43758.5),own=(vK.x==8||vK.x==5||vK.x==2)?.34:.10;float t=clamp((l1.g*.55+g1.r*.45-.5)*1.9+.56+(pc-.5)*own*1.6,0.,1.);
  float lu=dot(al,vec3(.33,.45,.22)),fresh=smoothstep(.30,.8,lu*2.2)*smoothstep(.56,.70,g3.b*.5+g2.b*.5);al=mix(al,al*hueOf(t)*1.02,vK.x==0?.62:.92);al=mix(al,vec3(.34,.29,.215)*(.7+.5*g3.r),fresh*.55);
  // rust from the bars, soot where it burned, and the green line the water leaves
  float rk=smoothstep(.56,.78,run*.7+g1.b*.35)*wall;al=mix(al,al*vec3(.92,.50,.26),rk*.7);
  float so=smoothstep(.60,.76,l1.b*.6+g2.r*.42);al*=1.-.62*so;
  float wl=vW.y-fogK.w+(g2.g-.5)*.5,alg=mix(smoothstep(.16,.02,wl),smoothstep(.70,.10,wl),wall);al=mix(al,al*vec3(.40,.44,.30)+vec3(.004,.007,.002),alg*(grd?.55:.85));m.ro=mix(m.ro,.34+.3*g3.g,alg*.7);}
#endif
 if(misc.w>0.&&(vK.x==4||vK.x==18||vK.x==19||vK.x==8)){float yb=vW.y+.10*vW.x-.05*vW.z+(texture(uGrain,vW.xz*.021).r-.5)*2.4,b1=texture(uGrain,vec2(yb*.115,.31+vW.x*.004)).g,b2=texture(uGrain,vec2(yb*.61,.77+vW.z*.006)).r,bd=vK.x==8?.5:b1*.65+b2*.35;
  vec3 tn=mix(vec3(.60,.53,.49),vec3(1.16,1.02,.88),smoothstep(.34,.64,bd));tn=mix(tn,vec3(1.02,.80,.60),smoothstep(.57,.72,b2*.6+g1.b*.4)*.65);tn=mix(tn,vec3(.44,.42,.43),smoothstep(.60,.76,texture(uGrain,vW.xz*.037+vW.y*.05).b*.6+g1.g*.4)*.75);
  if(vK.x==19){float yw=vW.y+(g1.r-.5)*.55+(texture(uGrain,vW.xz*.31).g-.5)*.35;float rg=texture(uGrain,vec2(yw*.052,.13+vW.x*.01)).b;tn=mix(vec3(1.05,.93,.78),vec3(.78,.62,.46),smoothstep(.44,.70,rg*.7+g1.g*.3));tn*=mix(.80,1.08,smoothstep(.38,.60,texture(uGrain,vec2(yw*.19,.6+vW.z*.02)).r));}
  al*=tn;float ww=smoothstep(.36,.66,run*.62+g1.g*.30+g2.r*.10)*(vK.x==8?.4:1.);ww=max(ww,.9*smoothstep(1.0,.05,vW.y-fogK.w+(g1.r-.5)*.9));m.ro=mix(m.ro,.13+.20*g3.g,ww*.88);al*=1.-.34*ww;gCoat=max(gCoat,ww*.55);{float lu=dot(al,vec3(.34,.45,.21));al=mix(al,vec3(lu)*vec3(1.06,1.,.90),.62)*1.18;}
#if DETAIL
  if(vK.x>=18){float dn=smoothstep(34.,9.,dist);if(dn>.01){float h0=drip(vW),c0=gC;{vec3 dx=dFdx(vW),dy=dFdy(vW),r1=cross(dy,N),r2=cross(N,dx);float dt=dot(dx,r1);vec3 gr=sign(dt)*(dFdx(h0)*r1+dFdy(h0)*r2)/max(abs(dt),1e-12);n=normalize(n-gr*min(1.,3./max(length(gr),.01))*1.4*dn);}float cr=vK.x==19?smoothstep(.36,.62,c0):.25+.75*smoothstep(.36,.78,c0);if(vK.x==19){cr=cr*.55+.45*smoothstep(-.75,.35,vE);vec3 k=vec3(g1.r*.5+g1.g*.5,tri(vW+3.1,.9),g3.g);float bd=vW.y+(k.x-.5)*.8+vE*.12,b3=texture(uGrain,vec2(bd*.33,.41)).g*.6+texture(uGrain,vec2(bd*1.3,.77)).r*.4;
    // cream and honey bands, rust where iron came through
    vec3 cl=mix(vec3(.255,.175,.105),vec3(.44,.375,.28),smoothstep(.40,.60,b3));cl=mix(cl,vec3(.20,.115,.060),smoothstep(.57,.70,k.x*.7+k.y*.3)*.55);al=mix(al,cl*(.80+.28*k.z+.22*(k.y-.5)),.90*dn);m.ro=mix(m.ro,mix(.15,.34,k.y),.85*dn);gCoat=max(gCoat,.70*dn);}al*=mix(1.,mix(.42,1.08,cr),dn);m.ao*=mix(1.,mix(.4,1.,cr),dn);}}
#endif
 }
 // soot and dust: dust lies on what faces up, dark runs hang below edges
 float dust=smoothstep(.45,.8,g1.g*.7+g2.r*.45)*smoothstep(.55,.95,up)*vC.x*(sheet||plate?.35:1.)*(1.-smoothstep(-.06,.03,ledge)*.85)*(1.-wetG*.8);al=mix(al,vec3(.150,.132,.108)*(.7+.6*g2.g),dust*.38);m.ro=mix(m.ro,.95,dust*.6);m.me*=1.-dust*.6;gCoat*=1.-dust*.8;
 al*=mix(1.,.40+.85*run,(sheet||plate?.25:.65)*(1.-up)*(1.-m.em));
 {float pud=wetG*(grd?1.:0.)*smoothstep(.52,.40,hN+g2.r*.05),dm=wetG*(grd?1.:0.)*.75;al*=1.-.42*dm;m.ro=mix(m.ro,.42,dm*.7);al=mix(al,al*.45,pud);m.ro=mix(m.ro,.07,pud);n=normalize(mix(n,N,pud*.96));cav=mix(cav,1.,pud*.5);self=mix(self,1.,pud*.4);}
 // wet ground near the water line
 float wet=(1.-smoothstep(.015,.17,vW.y-(1.-hgt)*vC.y*2.-fogK.w+(g2.r-.5)*.11))*smoothstep(.5,.9,N.y);al*=1.-.52*wet;m.ro=mix(m.ro,.16+.25*g2.b,wet*.9);n=normalize(mix(n,N,wet*.65));
 // a surface is metal or it is not: only worn borders lie between. nothing real is blacker than soot or whiter than fresh plaster, and metal mirrors at least a third of the light
 m.me=smoothstep(.20,.60,m.me);{float hi=max(al.r,max(al.g,al.b));vec3 lo=al*max(1.,.30/max(hi,.02));al=mix(max(al,vec3(.020)),lo,m.me);al=min(al,vec3(.86));}
 m.al=al;m.ao*=cav;so1=self;float k=length(ld);vec3 D=ld/max(k,.02);k=min(k,1.);
 float g0=max(dot(N,D),0.),gn=max(dot(n,D),0.);E*=mix(1.,clamp((gn+.18)/(g0+.18),.3,1.9),k*.85);
 float lum=dot(E,vec3(.3,.5,.2));
#ifdef LITE
 vec3 c=m.al*(1.-m.me*.6)*E;float nl=max(dot(N,sun.xyz),0.);if(nl>0.)c+=m.al*(1.-m.me*.5)*sunC.rgb*nl*.3183*sunlit(vW,N);
#else
 gSelf=so1;vec3 c=light(m,n,N,V,vW,E,clamp(lum*1.1+.06,0.,1.));
 {float wh=vW.y-fogK.w;if(wh<2.2&&dist<34.){float pool=textureLod(uPool,(vW.xz+vec2(24.,12.))*vec2(1./48.,1./124.),0.).a;if(pool>.03){vec3 rv=vec3(-sun.x,sun.y,-sun.z),wp=wh>0.?vW-rv*(wh/rv.y):vW+sun.xyz*(-wh/sun.y);
  float gl=wh>0.?max(dot(n,rv),0.)*.50*exp(-wh*.9):max(dot(n,sun.xyz),0.)*.85*exp(wh*2.2);if(gl>.004){vec3 k3=(SM*vec4(wp+vec3(0.,.05,0.),1.)).xyz*.5+.5;float s1=all(lessThan(abs(k3-.5),vec3(.499)))?texture(uSh,k3-vec3(0.,0.,.0008)):0.;
   vec2 cp=wh>0.?wp.xz+vec2(dot(vW,vec3(.3,.9,.3)))*.35:vW.xz;c+=m.al*(1.-m.me)*sunC.rgb*(.3183*pool*max(s1,.10)*gl*smoothstep(34.,22.,dist))*net(cp*1.6,misc.y*2.6,clamp(log2(max(pw*260.,1.)),0.,6.))*3.4;}}}}
#endif
 c+=al*m.em*m.em*misc2.y*14.;
#ifndef LITE
 {float wh=vW.y-fogK.w;if(misc.w>0.&&wh>0.&&wh<3.4&&dist<26.){vec2 bp=vW.xz-N.xz*wh*.7;float bs=min(bedS(bp)*.9+.22,1.3)*exp(-wh*.75)*smoothstep(26.,16.,dist)*(.55-.45*N.y);if(bs>.01)c+=min(al,vec3(.13))*(1.-.75*m.me)*vec3(.10,1.,.36)*bs*(.25+net(bp*1.1+vW.y*.5,misc.y*2.2,clamp(log2(max(pw*230.,1.)),0.,6.))*9.)*2.6;}} // the shining river throws its ripples on the rock beside it
#endif
 if(misc.w>0.&&vW.y<fogK.w-.01)c+=bedL(vW,smoothstep(.25,.8,N.y))*misc.w*(.55+.45*hgt);
 o=vec4(enc(haze(c,vW)),1.);}`;
// ---- the broken city behind the street: windows are cut here, with depth, floor by floor
const backVS=`layout(location=0) in vec3 aP;layout(location=1) in vec4 aN;layout(location=2) in vec2 aO;out vec3 vW;out vec2 vO;flat out vec3 vN;flat out int vK;void main(){vW=aP*300.;vN=aN.xyz;vO=aO;vK=int(aN.w*127.+.5);gl_Position=VP*vec4(vW,1.);}`;
const backFS=`in vec3 vW;in vec2 vO;flat in vec3 vN;flat in int vK;out vec4 o;uniform sampler2DArray uAlb,uRel;uniform sampler2D uGrain,uWear;
${COMMON}
float low(vec3 p,float l){return 0.;}
vec3 haze(vec3 c,vec3 p){vec3 d=p-cam.xyz;float l=length(d);d/=max(l,.001);float a=max(cam.y-fogK.z,-4.)*fogK.y,b=max(p.y-fogK.z,-4.)*fogK.y,h=b-a;float rho=abs(h)<.01?exp(-.5*(a+b)):(exp(-a)-exp(-b))/h;float f=1.-exp(-max(l-1.,0.)*fogK.x*(.25+.75*rho)*.95-low(p,l));float g=max(dot(d,sun.xyz),0.);vec3 k=fogC.rgb*(1.-.35*max(-d.y,0.))+sunF.rgb*(pow(g,5.)*.55+pow(g,48.)*1.1);return mix(c,k,clamp(f,0.,.985));}
void main(){
#ifdef CLIP
 if(vW.y<fogK.w)discard;
#endif
 // the houses are real shapes now, down to the window frames. this only says what they are made of
 vec3 N=normalize(vN),V=normalize(cam.xyz-vW);if(dot(N,V)<0.)N=-N;vec3 an=abs(N);vec2 w=an.y>.6?vW.xz:an.x>an.z?vW.zy:vW.xy;float far=length(cam.xyz-vW);
 vec3 g1=texture(uGrain,w*.013).rgb,g2=texture(uGrain,w*.11).rgb,g3=texture(uGrain,w*.47+.3).rgb,wr=texture(uWear,w*.085).rgb;
 bool brick=vK==1||vK==4||vK==12;float ly=vK==7?3.:vK==9?12.:vK==6&&N.y>.25&&vW.y<16.?14.:vK==6||vK==8||vK==13?2.:brick?4.:vK==0||vK==3||vK==5?9.:2.;vec3 uvw=vec3(w/(ly==4.?1.9:ly==3.?9.:ly==2.?4.2:3.4),ly);vec3 al=texture(uAlb,uvw).rgb,rl=texture(uRel,uvw).rgb;al*=al;float me=0.;
 const vec3 TN[6]=vec3[6](vec3(.92,.86,.76),vec3(.80,.72,.66),vec3(.86,.88,.90),vec3(1.05,.95,.78),vec3(.66,.62,.60),vec3(.72,.78,.72));
 if(vK<6)al*=TN[vK];else if(vK==6||vK==8)al*=vK==6&&vW.y<16.?mix(vec3(.27,.255,.24),vec3(.25,.165,.13),smoothstep(.50,.68,g2.g*.6+g1.b*.4)):mix(vec3(.60,.55,.49),vec3(.20,.175,.15),smoothstep(.36,.64,g1.g*.5+g2.r*.5));else if(vK==9){al=mix(vec3(.030,.028,.027),vec3(.105,.045,.022),smoothstep(.42,.62,g2.r*.6+g3.g*.4))*(.6+.8*g3.r);}else if(vK==10)al=vec3(.012,.015,.016);else if(vK==14)al=vec3(.06,.03,.02);else if(vK==15)al=mix(vec3(.045,.075,.085),vec3(.10,.085,.065),step(.55,fract(sin(dot(floor(vW.xz/19.+.5),vec2(12.7,91.3)))*417.)))*(.6+.7*g3.g);else if(vK==11)al=mix(vec3(.17,.14,.10),vec3(.11,.105,.10),step(.5,g1.g))*(.5+.8*g3.r);else if(vK==12)al*=vec3(.95,.85,.78);else if(vK==13)al*=mix(vec3(.62,.60,.52),vec3(.45,.40,.36),smoothstep(.4,.6,g1.b));
 if(vK<6||vK==8||vK==13){vec2 hs=floor(vW.xz/19.+.5);float hv=fract(sin(dot(hs,vec2(41.7,289.3)))*917.3);vec3 hu=hueOf(clamp(hv*.75+.15+(g1.b-.5)*.35,0.,1.));al*=mix(vec3(1.),hu*1.12,brick?.35:.85);}
 al*=.55+.85*g1.r;
 // plaster has come off in sheets: brick, or bare stone, under it
 float hgt=0.;if(vK==0||vK==3||vK==5){float pf=smoothstep(.555,.575,g1.b*.52+g2.b*.40+g3.r*.12);vec3 u2=vec3(w/1.9,4.);vec3 bk=texture(uAlb,u2).rgb;al=mix(al,bk*bk*vec3(.72,.66,.62)*(.6+.6*g1.g),pf);rl=mix(rl,texture(uRel,u2).rgb,pf);hgt-=pf*.06;}
 // rain has run down for years, soot sits where it burned
 float run=texture(uGrain,vec2(w.x*.16,w.y*.012)).b,run2=texture(uGrain,vec2(w.x*.55,w.y*.03+.3)).g;float side=1.-an.y;al*=mix(1.,.38+.95*run,.78*side)*mix(1.,.62+.6*run2,.6*side);
 float soot=smoothstep(.56,.74,texture(uGrain,vW.xz*.009+vW.y*.004).g*.6+texture(uGrain,w*.021+.6).r*.45);al*=1.-.74*soot;
 al*=.62+.48*smoothstep(.12,.55,wr.r);
 // green on the ledges and climbing from below
 float gr=smoothstep(.54,.68,g1.g*.6+g2.r*.45+.14*smoothstep(26.,0.,vW.y)-.06)*(an.y>.5?.9:smoothstep(26.,2.,vW.y))*vO.x;if(vK!=7&&vK!=9&&vK!=10&&vK!=13&&N.y>-.4){vec3 lf=texture(uGrain,w*.55).rgb;al=mix(al,mix(vec3(.012,.018,.006),vec3(.048,.060,.020),lf.g)*(.4+1.2*lf.r),gr*.85);hgt+=gr*lf.g*.12;}
 vec2 sl=(rl.xy-.5)*1.5+(wr.gb-.5)*1.1;float nf=smoothstep(190.,30.,far);vec3 Tx=an.y>.6?vec3(1.,0.,0.):an.x>an.z?vec3(0.,0.,1.):vec3(1.,0.,0.),Ty=an.y>.6?vec3(0.,0.,1.):vec3(0.,1.,0.);
 vec3 px3=dFdx(vW),py3=dFdy(vW),r1=cross(py3,N),r3=cross(N,px3);float dt=dot(px3,r1);vec3 gH=sign(dt)*(dFdx(hgt)*r1+dFdy(hgt)*r3)/max(abs(dt),1e-5);gH*=min(1.,1.6/max(length(gH),1e-4));vec3 n=normalize(N+(Tx*sl.x+Ty*sl.y)*nf-gH*.85*nf);
 float ao=vO.x*vO.x*.75+vO.x*.25;vec3 E=(mix(vec3(.10,.088,.075),vec3(.40,.43,.50),n.y*.5+.5)+fogC.rgb*.3)*(ao*.88+.12)*2.5;float dl=max(dot(n,sun.xyz),0.)*smoothstep(.2,.8,vO.y);
 vec3 c=al*E*1.75+al*sunC.rgb*dl*.3183*1.25;
 if(vK==10){vec3 R=reflect(-V,normalize(N+vec3(g2.r-.5,g2.g-.5,g2.b-.5)*.10));float fr=.05+.95*pow(1.-max(dot(N,V),0.),4.);c+=mix(fogC.rgb*.7,vec3(.13,.17,.23)*1.3,clamp(R.y*1.6,0.,1.))*(fr+.16)*(.25+.75*ao)+sunC.rgb*pow(max(dot(R,sun.xyz),0.),90.)*smoothstep(.2,.8,vO.y)*.5;}
 if(vK==14){float fl=.62+.22*sin(misc.y*7.+w.x*1.7)+.16*sin(misc.y*13.+w.y*2.3),sp=smoothstep(.25,.75,g3.g*.6+g2.r*.5+.18*sin(misc.y*3.+w.x*3.));c+=vec3(3.4,1.05,.20)*fl*sp;}
 if(vK==9)c=mix(c,fogC.rgb*.55,.62*smoothstep(45.,150.,far)); // rods thinner than a dot melt into the haze instead of sparkling
 o=vec4(enc(haze(c,vW)),1.);}`;
// ---- plants and loose stone, many copies of a few shapes
const floraVS=`layout(location=0) in vec3 aP;layout(location=1) in vec4 aN;layout(location=2) in vec2 aU;layout(location=4) in vec4 iA;layout(location=5) in vec4 iB;layout(location=6) in vec4 iC;layout(location=7) in vec4 iD;
out vec3 vW,vN;out vec2 vU;out vec4 vD;out float vDp;flat out float vF;uniform mat4 uVP;uniform vec4 uFar;
void main(){vec3 p=aP*8.;float w=aN.w*2.;vF=w<-1.5?2.:w<-.5?1.:0.;vDp=vF<.5&&w<0.?1.+w*2.:1.;vec3 q=vec3(dot(iA.xyz,p),dot(iB.xyz,p),dot(iC.xyz,p)),b=vec3(iA.w,iB.w,iC.w);
 if(w>0.){float ph=b.x*.35+b.z*.27,t=misc.y;float g=sin(t*1.1+ph)*.6+sin(t*2.7+ph*2.3+p.y*2.)*.3+sin(t*7.1+p.x*19.+p.z*17.)*.10;q+=vec3(.85,-.12,.5)*g*w*uFar.y*(.35+length(iA.xyz)*.65);}
 float d=length(b-cam.xyz);q*=uFar.x>0.?smoothstep(uFar.x,uFar.x*.78,d):1.;vW=q+b;vec3 n=vec3(dot(iA.xyz,aN.xyz),dot(iB.xyz,aN.xyz),dot(iC.xyz,aN.xyz));vN=n;vU=aU;vD=iD;gl_Position=uVP*vec4(vW,1.);}`;
const floraFS=`in vec3 vW,vN;in vec2 vU;in vec4 vD;in float vDp;flat in float vF;out vec4 o;uniform sampler2D uC,uN,uGrain;
${LIT}
void main(){
#ifdef CLIP
 if(vW.y<fogK.w)discard;
#endif
 vec3 p1=dFdx(vW),p2=dFdy(vW);vec2 t1=dFdx(vU),t2=dFdy(vU);float a=1.;vec3 al;if(vF<1.5){a=texture(uN,vU).r;{vec2 tz=vec2(textureSize(uN,0)),d1=dFdx(vU)*tz,d2=dFdy(vU)*tz;a*=1.+.24*clamp(.5*log2(max(max(dot(d1,d1),dot(d2,d2)),1.)),0.,5.);}a=clamp((a-.45)/max(fwidth(a),.08)+.5,0.,1.);if(a<.08)discard;al=texture(uC,vU).rgb;al*=al;al*=mix(vec3(1.),vD.w>0.?vec3(1.25,1.02,.62):vec3(.62,.74,.60),abs(vD.w)*.85);al=mix(vec3(dot(al,vec3(.3,.55,.15))),al,.62)*vec3(.74,.68,.62)*(.62+.38*smoothstep(-1.,1.,vD.w));}
 vec3 N=normalize(vN),V=normalize(cam.xyz-vW);
 if(vF>1.5){vec2 g=abs(N.y)>.6?vW.xz:vW.xy+vW.zy;vec3 k=texture(uGrain,g*1.7).rgb;al=vec3(.150,.140,.126)*mix(vec3(.9),hueOf(fract(vD.w*37.7+.2)),.8)*(.45+1.1*k.g)*(.7+.6*k.b);}
 if(dot(N,V)<0.)N=-N;float vn=0.;
#if DETAIL
 if(vF<.5){float lu=dot(al,vec3(.35,.5,.15));vec2 e=vec2(1.2/1024.,0.);float b0=dot(textureLod(uC,vU,0.).rgb,vec3(.33)),bx=dot(textureLod(uC,vU+e.xy,0.).rgb,vec3(.33))-b0,by=dot(textureLod(uC,vU+e.yx,0.).rgb,vec3(.33))-b0;float nr=smoothstep(7.,1.,length(cam.xyz-vW));float hs=dot(p1,cross(p2,N))<0.?-1.:1.;vec3 T=normalize(cross(p2,N)*t1.x+cross(N,p1)*t2.x+1e-9),B=normalize(cross(p2,N)*t1.y+cross(N,p1)*t2.y+1e-9);N=normalize(N-(T*bx+B*by)*5.*nr*hs);vn=smoothstep(.0,.10,b0-dot(textureLod(uC,vU,4.).rgb,vec3(.33)))*nr;}
#endif
 vec3 E=vD.rgb*misc2.z*(.80+.42*N.y)+vec3(.02,.022,.025);float s=sunlit(vW,N*.4+vec3(0.,.5,0.));float nl=dot(N,sun.xyz);float dps=clamp(vDp,.30,1.);E*=dps;s*=smoothstep(.05,.8,dps);
 vec3 c=al*E;
 if(vF<.5){float back=max(-nl,0.)*.55+.12;c+=sunC.rgb*s*.3183*(al*max(nl,0.)+al*vec3(1.15,1.2,.50)*(1.-.55*vn)*back*(.35+1.2*pow(max(dot(-V,sun.xyz),0.),4.)));
  vec3 h=normalize(sun.xyz+V);c+=sunC.rgb*s*max(nl,0.)*.035*min(ggx(max(dot(N,h),0.),.16),8.);c+=E*.030*pow(1.-max(dot(N,V),0.),3.);}
 else c+=al*sunC.rgb*s*max(nl,0.)*.3183;
 if(vF==1.)c+=vec3(.50,1.,.10)*smoothstep(.86,.97,1.-fract(vU.y*4.))*1.5;
 for(int i=0;i<LIGHTS;i++){if(i>=int(misc.x))break;vec3 d=Lp[i].xyz-vW;float r2=dot(d,d),R=Lp[i].w;if(r2>R*R)continue;float w=1.-r2/(R*R);c+=al*Lc[i].rgb*w*w/(r2+.05)*.3183*(.35+.65*max(dot(N,d/sqrt(r2)),0.));}
 o=vec4(enc(haze(c,vW)),a);}`;
const floraDFS=`in vec2 vU;in vec3 vW,vN;in vec4 vD;flat in float vF;uniform sampler2D uN;void main(){if(vF<1.5&&texture(uN,vU).r<.45)discard;}`;
// ---- what lies on the ground: thousands of broken pieces, each its own shape, lit like everything else
const debVS=`layout(location=0) in vec3 aP;layout(location=1) in vec4 aN;layout(location=4) in vec4 iA;layout(location=5) in vec4 iB;layout(location=6) in vec4 iC;layout(location=7) in vec4 iD;
out vec3 vW,vN,vQ,vO;out float vH;flat out vec4 vD;flat out int vK;flat out vec3 vT,vB;uniform mat4 uVP;uniform vec4 uFar;
void main(){vec3 p=aP*4.;vec3 b=vec3(iA.w,iB.w,iC.w);float d=length(b-cam.xyz),k=uFar.x>0.?smoothstep(uFar.x,uFar.x*.82,d):1.;p*=k;vec3 q=vec3(dot(iA.xyz,p),dot(iB.xyz,p),dot(iC.xyz,p));vW=q+b;vH=q.y;vN=vec3(dot(iA.xyz,aN.xyz),dot(iB.xyz,aN.xyz),dot(iC.xyz,aN.xyz));vQ=p*length(iA.xyz)+iD.w*5.;vO=aN.xyz;vD=iD;vK=int(aN.w*127.+.5);{vec3 a=abs(aN.xyz),t=a.x>max(a.y,a.z)?vec3(0.,0.,1.):vec3(1.,0.,0.),b=a.x>max(a.y,a.z)||a.y<=a.z?vec3(0.,1.,0.):vec3(0.,0.,1.);vT=vec3(dot(iA.xyz,t),dot(iB.xyz,t),dot(iC.xyz,t));vB=vec3(dot(iA.xyz,b),dot(iB.xyz,b),dot(iC.xyz,b));}gl_Position=uVP*vec4(vW,1.);}`;
const debFS=`in vec3 vW,vN,vQ,vO;in float vH;flat in vec4 vD;flat in int vK;flat in vec3 vT,vB;out vec4 o;uniform sampler2DArray uAlb,uRel;uniform sampler2D uGrain;
${LIT}
void main(){vec3 N=normalize(vN),V=normalize(cam.xyz-vW);if(dot(N,V)<0.)N=-N;vec3 a=abs(vO);vec2 u=a.x>max(a.y,a.z)?vQ.zy:a.y>a.z?vQ.xz:vQ.xy;vec3 g=texture(uGrain,u*.9+vD.w).rgb,g2=texture(uGrain,u*3.7).rgb,al;Mat m;m.me=0.;m.ro=.9;m.em=0.;m.ao=1.;vec2 b=vec2(0.);float ly=vK==0?2.:vK==3?3.:vK==6?0.:vK==7?11.:-1.;
 if(ly>=0.){vec3 uv=vec3(u/(vK==3?2.6:vK==0?1.7:1.3),ly);al=texture(uAlb,uv).rgb;al*=al;vec3 rl=texture(uRel,uv).rgb;b=(rl.xy-.5)*2.4;m.ro=clamp(rl.z,.25,1.);if(vK==0){float br2=smoothstep(.55,.68,g2.b*.6+g.r*.4);al*=hueOf(fract(vD.w*57.31))*1.12;al=mix(al,vec3(.36,.305,.225)*(.6+.7*g2.r),br2*.38);al*=.62+.62*fract(vD.w*91.7);}else if(vK==7){float rs=smoothstep(.36,.62,g.g*.7+g2.r*.35);al=mix(al*vec3(.62,.60,.56),vec3(.115,.045,.020)*(.6+.9*g2.g),rs);m.me=0.;m.ro=mix(.55,.92,rs);}else if(vK==3){float br=smoothstep(.56,.68,g2.b*.55+g.g*.45),t=fract(vD.w*13.7);al=mix(mix(vec3(.40,.41,.42),t<.4?vec3(.26,.16,.07):t<.7?vec3(.07,.11,.20):vec3(.12,.12,.125),.7)*(.5+.9*g.r),vec3(.44,.43,.41),br*.7);m.me=t>=.7?1.:br;m.ro=mix(.38+.2*g2.g,.24,br);}}
 else if(vK==1){float mo=smoothstep(.60,.72,g.b*.6+g2.g*.45);al=mix(mix(vec3(.175,.066,.045),vec3(.115,.052,.040),fract(vD.w*9.1))*(.55+.9*g2.r),vec3(.25,.235,.205)*(.7+.5*g2.b),mo);b=(g2.rg-.5)*.9;}
 else if(vK==2){vec3 uv=vec3(u*1.3,7.);al=texture(uAlb,uv).rgb;al*=al;vec4 rl=texture(uRel,uv);b=(rl.xy-.5)*3.;float br=smoothstep(.62,.72,g2.b*.6+rl.a*.5);al=mix(al,vec3(.56,.55,.53)*(.6+.6*g.g),br);m.ro=mix(rl.z,.32,br);m.me=br;}
 else if(vK==4){al=vec3(.02,.028,.028);m.ro=.08;b=(g.rg-.5)*.05;}
 else{float st=texture(uGrain,vec2(u.x*.35,u.y*6.)).g;al=mix(vec3(.055,.042,.031),vec3(.175,.145,.110),st)*(.7+.6*g.r);b=vec2(0.,st-.5)*.9;}
 // dust and damp on top, dirt where it meets the ground
 float up=N.y;al=mix(al,vec3(.120,.096,.066)*(.7+.6*g2.g),smoothstep(.45,.9,up)*smoothstep(.40,.66,g.g)*.34*(vK==4?0.:1.));float ms=smoothstep(.62,.78,g.b*.7+.25*up+g2.r*.12);if(vK<2)al=mix(al,vec3(.030,.040,.013)*(.6+g2.b),ms*.7);
 {float wl=vW.y-fogK.w+(g.b-.5)*.3,wt=smoothstep(.40,.06,wl);al=mix(al,al*vec3(.36,.38,.28),wt*(vK<4?.9:.4));m.ro=mix(m.ro,.22+.3*g2.r,wt*.8);}float low=smoothstep(-.02,.20,vH);al*=.74+.26*low;m.al=clamp(al,vec3(.020),vec3(.86));m.ao=.58+.42*low;
 vec3 t1=normalize(vT-N*dot(vT,N)+1e-5),t2=normalize(vB-N*dot(vB,N)+1e-5);vec3 n=normalize(N+t1*b.x+t2*b.y);
 vec3 E=(vD.rgb*misc2.z*(.85+.42*n.y)+vec3(.015,.017,.02));gCoat=0.;gSelf=1.;vec3 c=light(m,n,N,V,vW+N*.03+sun.xyz*.05,E,clamp(dot(E,vec3(.4))+.05,0.,1.));o=vec4(enc(haze(c,vW)),1.);}`;
// ---- squad, aliens, guns and loose things: one baked picture set each, turned by their bones
const modelVS=`layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec2 aU;layout(location=3) in vec4 aB;layout(location=4) in vec4 aW;
#ifdef INST
uniform highp sampler2D uInst;uniform int uFirst;flat out vec4 vS0,vS1,vS2,vG,vF,vQ;
#define BN(i) texelFetch(uInst,ivec2(i,uFirst+gl_InstanceID),0)
#else
uniform vec4 uBn[BONES*3];
#define BN(i) uBn[i]
#endif
uniform float uSc;uniform mat4 uVP;out vec3 vW,vN;out vec2 vU;out vec3 vX,vY,vZ,vO;out float vCut;
#ifdef INST
flat out vec4 vW0,vW1,vW2;
#endif
void main(){vec4 r0=vec4(0.),r1=vec4(0.),r2=vec4(0.);vCut=0.;for(int i=0;i<4;i++){float w=aW[i];if(w>0.){int b=int(aB[i]+.5)*3;vec4 a0=BN(b);r0+=a0*w;r1+=BN(b+1)*w;r2+=BN(b+2)*w;if(dot(a0.xyz,a0.xyz)<.01)vCut+=w;}}
 vec4 p=vec4(aP*uSc,1.);vO=p.xyz;vW=vec3(dot(r0,p),dot(r1,p),dot(r2,p));vN=vec3(dot(r0.xyz,aN),dot(r1.xyz,aN),dot(r2.xyz,aN));vX=r0.xyz;vY=r1.xyz;vZ=r2.xyz;vU=aU;vec3 pp=vW;if(misc.w>0.&&vW.y<fogK.w&&cam.y>fogK.w){float d=fogK.w-vW.y;pp.y+=d*.20;float t=misc.y;pp.xz+=vec2(sin(vW.z*9.+t*2.3+d*7.),cos(vW.x*8.-t*1.9+d*6.))*.030*min(d*4.,1.);}gl_Position=uVP*vec4(pp,1.);
#ifdef INST
 vS0=BN(84);vS1=BN(85);vS2=BN(86);vG=BN(87);vF=BN(88);vQ=BN(89);vW0=BN(90);vW1=BN(91);vW2=BN(92);
#endif
}`;
const modelFS=`in vec3 vW,vN,vO;in vec2 vU;in vec3 vX,vY,vZ;in float vCut;out vec4 o;uniform sampler2D uC,uN,uM;
#ifdef INST
flat in vec4 vS0,vS1,vS2,vG,vF,vQ;vec3 uSH[4];const vec4 uTint=vec4(1.,1.,1.,0.);
#define uGlow vG
#define uFx vF
#define uK vQ
flat in vec4 vW0,vW1,vW2;
#define WD0 vW0
#define WD1 vW1
#define WD2 vW2
#else
uniform vec4 uWd[3];
#define WD0 uWd[0]
#define WD1 uWd[1]
#define WD2 uWd[2]
uniform vec3 uSH[4];uniform vec4 uTint,uGlow;uniform vec4 uFx,uK;
#endif
uniform sampler2D uGrain;
${LIT}
// where the bed of the river shines: a few strong places, patches between them, thin veins. the light baker uses the same lines
float bedS(vec2 p){vec2 a=p-vec2(-2.4,21.5),b=p-vec2(1.6,57.),c=p-vec2(-1.6,70.),d=p-vec2(.2,85.5),e=p-vec2(.9,8.);return exp(-dot(a,a)/4.4)+exp(-dot(b,b)/6.2)+exp(-dot(c,c)/4.6)+exp(-dot(d,d)/7.)+.8*exp(-dot(e,e)/2.4);}
float bedG(vec2 p){float x=p.x,z=p.y,s=sin(x*.9+1.3*sin(z*.37))*sin(z*.61+1.1*sin(x*.53)+.7)+.5*sin(x*.41+z*.23+2.);
 float v=pow(1.-abs(sin(x*.55+1.9*sin(z*.31+.6)+.6*sin(z*1.7))),9.)*smoothstep(-.3,.7,sin(x*.33-z*.19+1.)),w=pow(1.-abs(sin(z*.47+1.6*sin(x*.6+1.1)+.5*sin(x*2.1))),9.)*smoothstep(0.,.9,sin(x*.27+z*.24));
 return .50*smoothstep(.62,1.25,s)+.62*(v+w)+1.15*bedS(p);}

#ifdef NEAR
uniform float uWet;uniform vec4 uTube;
#endif
void main(){
#ifdef INST
 uSH[0]=vS0.xyz;uSH[1]=vec3(vS0.w,vS1.xy);uSH[2]=vec3(vS1.zw,vS2.x);uSH[3]=vS2.yzw;
#endif
#ifdef CLIP
 if(vW.y<fogK.w)discard;
#endif
 vec3 t=texture(uN,vU).rgb*2.-1.;vec3 N=normalize(vN+1e-7),n=normalize(vec3(dot(vX,t),dot(vY,t),dot(vZ,t))+1e-7);vec3 V=normalize(cam.xyz-vW);
#ifndef NEAR
 if(vCut>.02){vec3 fN=normalize(cross(dFdx(vW),dFdy(vW))+1e-9);if(dot(fN,V)<0.)fN=-fN;N=fN;n=normalize(mix(n,fN,smoothstep(.02,.4,vCut)));}
#endif

 if(dot(n,V)<0.)n=normalize(n-V*dot(n,V)*1.02);
 vec3 c0=texture(uC,vU).rgb,q=texture(uM,vU).rgb;
#ifdef NEAR
 if(uTube.w<0.&&length(gl_FragCoord.xy-.5*uTube.yz)<uTube.x)discard;
 if(uTube.x>0.&&uTube.w>0.&&vO.z>-.02&&length(vec2(vO.x,vO.y-uTube.y))*(uTube.w+uTube.z)/(vO.z+uTube.z)<uTube.x)discard;
 if(uK.w>.5&&q.g<.25&&q.b>.14&&q.b<.37)discard; // you can see through the sight
#endif

#if DETAIL
 {vec3 a=abs(t);vec2 g=a.x>max(a.y,a.z)?vO.zy:a.y>a.z?vO.xz:vO.xy;float k=smoothstep(3.5,.6,length(cam.xyz-vW)*sun.w*uFx.w+.0)*(q.b>.5?0.:1.);vec3 d=texture(uGrain,g*uK.x).rgb-.5;n=normalize(n+(d.rgb*.55+(texture(uGrain,g*uK.x*3.7).gbr-.5)*.4)*k*mix(.16,.5,smoothstep(.55,.9,q.g)));c0*=1.+(d.r+d.g)*.35*k;q.g=clamp(q.g+d.b*.22*k,0.,1.);}
#endif
float wetS=0.;
#if DETAIL
 if(uK.z>.5&&q.b<.5){ // shell: pitted, with rings of growth. skin between the plates: folded and wet
  vec3 a=abs(t);vec2 g=(a.x>max(a.y,a.z)?vO.zy:a.y>a.z?vO.xz:vO.xy)/uK.z;float lum=dot(c0,vec3(.33));float sk=smoothstep(.36,.22,lum),nr=smoothstep(14.,2.,length(cam.xyz-vW)*sun.w);mat2 rm=mat2(.80,.60,-.60,.80);vec3 h1=texture(uGrain,g*4.3).rgb,h2=texture(uGrain,rm*g*21.).rgb,h3=texture(uGrain,rm*rm*g*53.).rgb;
  float ring=sin((h1.r*2.2+g.y*7.+h1.g)*26.),pit=smoothstep(.60,.74,h2.b);vec3 sn=normalize(n+((h2-.5)*.20+(h3-.5)*.16)*nr);vec3 sc=c0*(1.+nr*((h3.r-.5)*.16+(h2.g-.5)*.12))*(1.-.10*pit*nr);
  float fold=sin((g.x*1.3+h1.b*.9)*60.+h1.r*8.);vec3 kn=normalize(n+(vec3(fold,h2.r-.5,h2.g-.5)*vec3(.10,.30,.30))*nr);float vein=smoothstep(.055,.0,abs(h1.g-.5))+.7*smoothstep(.05,.0,abs(h2.r-.5));vec3 kc=c0*(.86+.28*h2.b)+vec3(.030,.004,.008)*vein*nr;
  n=mix(sn,kn,sk);c0=mix(sc,kc,sk);wetS=sk;q.g=mix(clamp(q.g+.08*(h2.r-.5),.28,1.),clamp(q.g*.9+.10*(h3.g-.5),.16,.6),sk);}
#endif
Mat m;m.al=c0*c0*mix(vec3(1.),uTint.rgb,uTint.a);float gw=0.,gs=0.;
float ich=0.;
#ifdef NEAR
 if(q.b>.10&&q.b<.5){vec3 px=dFdx(vO),py=dFdy(vO),nx=dFdx(t),ny=dFdy(t);float cu=(dot(nx,px)+dot(ny,py))/max(dot(px,px)+dot(py,py),1e-10)*uFx.w;vec3 a=abs(t);vec2 g=a.x>max(a.y,a.z)?vO.zy:a.y>a.z?vO.xz:vO.xy;vec3 k1=texture(uGrain,g*uK.x*1.7).rgb,k2=texture(uGrain,g*uK.x*5.1).rgb,k3=texture(uGrain,vec2(g.x*uK.x*1.6,g.y*uK.x*26.)).rgb;
  gw=smoothstep(60.,260.,cu)*smoothstep(.34,.56,k1.r*.55+k2.g*.45);gs=smoothstep(.70,.80,k3.r*.62+k1.b*.40)*.6;m.al*=.86+.28*k1.g;}
#endif
m.ao=q.r*q.r*.55+q.r*.45;{float tl=clamp(length(t),.5,1.);q.g=sqrt(sqrt(q.g*q.g*q.g*q.g+min(max((1.-tl)/tl-.02,0.)*1.6,.35)));}m.ro=q.g;m.me=smoothstep(.30,.72,q.b*2.318);m.em=smoothstep(.56,1.,q.b);if(q.b>.5)m.me=0.;{float hi=max(m.al.r,max(m.al.g,m.al.b));m.al=mix(max(m.al,vec3(.018)),m.al*max(1.,.165/max(hi,.02)),m.me);}
#ifdef NEAR
 // gunmetal: a dark, cool, tight-grained finish. the light on it is what it mirrors, not a colour of its own
 if(uK.w>.5&&q.b<.5){float hi=max(m.al.r,max(m.al.g,m.al.b)),lu=dot(m.al,vec3(.33));m.al=mix(m.al,vec3(lu)*vec3(.93,1.,1.08),.80*smoothstep(.30,.12,hi));m.al*=1.-.62*(1.-m.me)*smoothstep(.035,.075,hi)*smoothstep(.30,.15,hi);m.ro=clamp(m.ro*.82-.02,.16,.95);}
#endif
 {float w1=max(gw,gs*.55);m.al=mix(m.al,vec3(.40,.395,.385),w1*.55);m.ro=mix(m.ro,.34,w1*.7);m.me=mix(m.me,1.,w1*.8);}
 // where the shell has been shot away: wet flesh, vessels, and the light they carry
#ifndef NEAR
 if(uK.z>.5){float fl=smoothstep(.10,.32,vCut);vec3 fp=mix(vO,vW,step(.02,vCut))/uK.z,a=abs(n);vec2 g=a.x>max(a.y,a.z)?fp.zy:a.y>a.z?fp.xz:fp.xy;
  if(vCut>.02||WD0.w+WD1.w+WD2.w>0.){vec3 h1=texture(uGrain,g*1.9).rgb,h2=texture(uGrain,g*7.3).rgb;float ed=(h1.r-.5)*.8+(h2.g-.5)*.45,rim=0.;vec4 W3[3];W3[0]=WD0;W3[1]=WD1;W3[2]=WD2;for(int i=0;i<3;i++)if(W3[i].w>0.){float d=length(vO-W3[i].xyz)/W3[i].w+ed;fl=max(fl,smoothstep(1.,.88,d));rim=max(rim,smoothstep(1.22,1.,d));}
   m.al*=1.-.6*rim*(1.-fl);if(fl>.001){float ves=smoothstep(.07,.0,abs(h1.g-.5)),fat=smoothstep(.56,.74,h2.r*.6+h1.b*.4);vec3 fa=mix(vec3(.075,.008,.014),vec3(.26,.045,.045),smoothstep(.34,.68,h2.b*.55+h1.r*.45));fa=mix(fa,vec3(.30,.24,.09),fat*.45);
    m.al=mix(m.al,fa,fl);m.ro=mix(m.ro,.12+.16*h2.g,fl);m.me*=1.-fl;m.em*=1.-fl;m.ao=mix(m.ao,.45+.6*h1.r,fl);n=normalize(n+((h1-.5)*1.5+(h2-.5)*1.25)*fl);wetS=max(wetS,fl);ich=fl*(ves*.8+smoothstep(.62,.80,h2.g)*.45);}}}
#endif
 // glints shimmer when bumps are smaller than a pixel: widen them instead
 vec3 dn=fwidth(n);m.ro=sqrt(min(1.,m.ro*m.ro+min(.12,.10*dot(dn,dn))));
 if(uFx.x>0.){float h=fract(sin(dot(floor(vO*90.),vec3(12.9,78.2,37.7)))*43758.5);if(h<uFx.x)discard;m.em=max(m.em,step(h,uFx.x+.06));}
 vec3 E=misc2.z*max(uSH[0]*1.12+uSH[1]*n.x+uSH[2]*n.y+uSH[3]*n.z,uSH[0]*.42)+vec3(.045,.050,.060);
#ifdef NEAR
 E=mix(E,vec3(dot(E,vec3(.3,.55,.15)))*vec3(.93,1.,1.10),.45)*.40+.012;gFill=.15;
#endif
#ifndef NEAR
 gFill=.30;
#endif
#ifdef NEAR
 float wetN=0.;if(uWet>.01){vec3 a=abs(t);vec2 g=(a.x>max(a.y,a.z)?vO.zy:a.y>a.z?vO.xz:vO.xy)*uFx.w;float up=n.y*.5+.5;wetN=uWet*mix(.45,1.,up);m.al*=1.-.30*wetN*(1.-m.me);m.ro=mix(m.ro,m.ro*.55,wetN*.8);
  for(int L=0;L<2;L++){float K=L==0?170.:310.;vec2 q0=g*K,ci=floor(q0);vec3 h=fract(sin(vec3(dot(ci,vec2(127.1,311.7)),dot(ci,vec2(269.5,183.3)),dot(ci,vec2(419.2,371.9))))*43758.5453);vec2 d=fract(q0)-.5-(h.xy-.5)*.5;float R=(.13+.22*h.z)*step(1.-.62*wetN*up,h.x),l=length(d)/max(R,.001);if(l<1.){vec3 e=a.x>max(a.y,a.z)?vec3(0.,d.y,d.x):a.y>a.z?vec3(d.x,0.,d.y):vec3(d.x,d.y,0.);n=normalize(n+(vX*e.x+vY*e.y+vZ*e.z)/max(R,.01)*.75);m.ro=.05;m.me*=.3;wetN=1.2;}}}
#endif
#ifdef LITE
 vec3 c=m.al*E*m.ao+m.al*sunC.rgb*max(dot(n,sun.xyz),0.)*.3183*sunlit(vW,N);
#else
 gCoat=max(uK.y*smoothstep(.74,.42,m.ro)*(1.-m.me),wetS*.9);
#ifdef NEAR
 gCoat=max(gCoat,wetN*.8);
#endif
vec3 c=light(m,n,N,V,vW,E,clamp(dot(uSH[0],vec3(.35))*2.6+.2,0.,1.));
#endif
#if DETAIL
#ifndef LITE
 // light that goes in and comes out again: round the edge of the shade everywhere, and right through where the skin is thin
 if(uK.z>.5&&q.b<.5){float nl=dot(n,sun.xyz),thin=mix(.10,.85,wetS)*mix(.45,1.,m.ao);vec3 in3=mix(vec3(.95,.50,.24),vec3(1.,.20,.12),wetS)*(m.al*1.6+.014);vec4 k4=SM*vec4(vW+N*.12+sun.xyz*.06,1.);vec3 k3=k4.xyz*.5+.5;float s1=all(lessThan(abs(k3-.5),vec3(.499)))?texture(uSh,k3-vec3(0.,0.,.0008)):1.;
  float wrap=max((nl+.5)/1.5,0.)-max(nl,0.),back=pow(max(dot(-V,normalize(sun.xyz+n*.4)),0.),3.)*1.5;c+=sunC.rgb*s1*.3183*in3*(wrap*(.25+.75*wetS)+back*thin);
  for(int i=0;i<LIGHTS;i++){if(i>=int(misc.x))break;vec3 d=Lp[i].xyz-vW;float r2=dot(d,d),R=Lp[i].w;if(r2>R*R)continue;float w=1.-r2/(R*R),x=dot(n,d/sqrt(r2));c+=Lc[i].rgb*(w*w/(r2+.05))*.3183*in3*max((x+.5)/1.5-max(x,0.),0.)*thin;}
  c+=E*in3*.12*thin*(1.-m.ao*.6);}
#endif
#endif
 c+=vec3(.42,.95,.06)*ich*(.10+.055*uGlow.a);c+=uGlow.rgb*m.em*uGlow.a;c+=uGlow.rgb*uFx.y*pow(1.-max(dot(n,V),0.),2.5);c=mix(c,vec3(3.,.5,.2),uFx.z*pow(1.-max(dot(n,V),0.),1.5));
#ifdef NEAR
 o=vec4(enc(c),1.);
#else
 if(misc.w>0.){float h=vW.y-fogK.w,gw=texture(uGrain,vW.xz*1.7+vW.y).g;c*=mix(.50,1.,smoothstep(.03,.30,h+(gw-.5)*.18));c*=mix(.35,1.,smoothstep(.0,.035,abs(h)));if(h>0.)c+=vec3(.010,.060,.026)*bedS(vW.xz)*misc.w*exp(-h*1.5)*(.55-.45*N.y);}
 o=vec4(enc(haze(c,vW)),1.);
#endif
}`;
const skyVS=`out vec3 vD;uniform mat4 uInv;void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;vec4 q=uInv*vec4(p,1.,1.);vD=q.xyz/q.w-cam.xyz;gl_Position=vec4(p,1.,1.);}`;
const skyFS=`in vec3 vD;out vec4 o;uniform sampler2D uSky;uniform float uSkyK;${COMMON}
void main(){vec3 d=normalize(vD);float a=atan(d.x,d.z)*.15915494+.5;vec2 gx=vec2(dFdx(a),dFdx(d.y)),gy=vec2(dFdy(a),dFdy(d.y));gx.x-=round(gx.x);gy.x-=round(gy.x);float v=asin(clamp(d.y,-1.,1.))*.63661977;v=sqrt(max(v,0.));
 vec3 c=dec(textureLod(uSky,vec2(a,.004+.992*v),0.).rgb);float g=max(dot(d,sun.xyz),0.);if(uSkyK<1.5)c+=sunC.rgb*(smoothstep(.99965,.9999,g)*7.+pow(g,900.)*.9);
 float h=1.-exp(-fogK.x*(1./max(d.y+.035,.02))*3.2);vec3 k=fogC.rgb+sunF.rgb*(pow(g,5.)*.55+pow(g,48.)*1.1);c=mix(c,k,clamp(h,0.,1.));o=vec4(enc(c*uSkyK),1.);}`;
// ---- still water in the craters and gutters
const waterVS=`layout(location=0) in vec4 aP;out vec3 vW;out float vD;void main(){vW=vec3(aP.x,fogK.w,aP.y);vD=aP.z;gl_Position=VP*vec4(vW,1.);}`;
const waterFS=`in vec3 vW;in float vD;out vec4 o;uniform sampler2D uGrain,uMir,uRip,uFlow;uniform float uMirOn;uniform vec4 uVpx,uWc,uWf,uCv[8];
// how far to the nearest block that stands in the water
float stone(vec2 p){float d=9.;for(int i=0;i<4;i++){if(uCv[i+4].z<.5)break;vec2 q=p-uCv[i].xy,a=uCv[i].zw;q=abs(vec2(dot(q,a),dot(q,vec2(-a.y,a.x))))-uCv[i+4].xy;d=min(d,length(max(q,0.))+min(max(q.x,q.y),0.));}return d;}
${LIT}
// a ray that would leave the picture folds back in instead of smearing its last row
vec2 edgeIn(vec2 a){a=abs(a);return clamp(1.-abs(1.-a),.001,.999);}
vec2 wav(vec2 p,float t){vec3 a=texture(uGrain,p*.19).rgb,b=texture(uGrain,p.yx*.57+.31).rgb,c=texture(uGrain,p*1.45+vec2(t*.03,-t*.021)).rgb;return(a.rg-.5)*.95+(b.gb-.5)*.70+(c.rb-.5)*.38;}
void main(){vec3 V=normalize(cam.xyz-vW);float t=misc.y,l=length(cam.xyz-vW)*sun.w;
 // the current: a map of which way the water runs, bent round everything that stands in it. two copies of the surface slide along it and swap
 vec4 fw=texture(uFlow,(vW.xz-uWf.xy)*uWf.zw);vec2 fl=(fw.rg-.5)*2.*1.6;float sp=length(fl),n0=texture(uGrain,vW.xz*.05).g*.6;float p1=fract(t*.31+n0),p2=fract(t*.31+n0+.5),k=abs(p1-.5)*2.;
 vec2 dr=vec2(t*.021,-t*.013);vec2 w1=wav(vW.xz-fl*(p1-.5)*3.2+dr,t),w2=wav(vW.xz-fl*(p2-.5)*3.2+dr+7.3,t);vec2 r=mix(w1,w2,k)*(.055+.105*min(sp,1.3))*smoothstep(-.01,.10,vD);
 // rings from feet, shots and drips, worked out as real waves
 vec2 rc=(vW.xz-uWc.xy)/uWc.z;float in1=1.-smoothstep(.40,.49,max(abs(rc.x),abs(rc.y)));float rh=0.;if(in1>0.){vec4 rp=texture(uRip,vW.xz/uWc.z);vec2 q=(rp.rg-.5)*2.;r+=q/(1.+1.5*length(q))*in1*.62;rh=(rp.b-.5)*2.*in1;}
 float sd=l<24.?stone(vW.xz):9.,sh=exp(-max(sd,0.)*4.5),lap=0.;if(sd<.9){float w9=sd+(texture(uGrain,vW.xz*.9+t*.03).r-.5)*.16;lap=smoothstep(.075,.02,abs(w9-.035-.02*sin(t*1.7+vW.x*3.)))*smoothstep(.35,.62,texture(uGrain,vW.xz*1.9-t*.02).g);r+=(texture(uGrain,vW.xz*1.1+t*vec2(.05,-.04)).rg-.5)*.10*sh;}
 r/=(1.+l*.028);vec3 n=normalize(vec3(r.x,1.,r.y));float nv=max(dot(n,V),.01),fr=.045+.955*pow(1.-nv,3.7);
 vec3 R=reflect(-V,n);R.y=abs(R.y)+.01;vec3 c;
 if(uMirOn>.5){vec2 s=gl_FragCoord.xy*uVpx.zw,d=r*vec2(.62,1.05)/(1.+l*.045);float b=(.0016+.012*min(sp,1.))*(.5+length(r)*4.);
  c=dec(texture(uMir,edgeIn(s+d)).rgb)*.5+dec(texture(uMir,edgeIn(s+d*1.35+vec2(0.,b))).rgb)*.25+dec(texture(uMir,edgeIn(s+d*.7-vec2(0.,b))).rgb)*.25;}else c=envAt(R,.03,vW);
 {vec2 r2=r*2.6;vec3 R2=reflect(-V,normalize(vec3(r2.x,1.,r2.y)));R2.y=abs(R2.y)+.01;c+=flames(vW,R2,.20+length(r))*.62*smoothstep(-.035,.065,r.x*.6+r.y);}
 float s=sunlit(vW,vec3(0.,1.,0.));vec3 h=normalize(sun.xyz+V);c+=sunC.rgb*s*min(ggx(max(dot(n,h),0.),.016),320.)*.14*fr*4.;
 if(misc.w>0.){float eg=smoothstep(0.,.05,vD+rh*.02),a=clamp(fr*.86+.02,0.,.93),f0=texture(uGrain,(vW.xz-fl*(p1-.5)*3.2)*.83).b*.62+texture(uGrain,vW.xz*2.7-fl*t*.2).g*.38,fm=smoothstep(.72-.16*fw.b,.86-.10*fw.b,f0)*fw.b*.35*eg;
  c*=1.+clamp(rh,-.5,.5)*.4;c*=1.-.45*sh;fm=max(fm,lap*.45);a=max(a,sh*.30);c=mix(c,vec3(.10,.115,.10)*(.4+.6*fogC.b*3.),fm);o=vec4(enc(haze(c,vW)),eg*max(a,fm));return;}
 // silt: the deeper, the browner; light that gets in comes back a little green
 float edge=smoothstep(0.,.045,vD+rh*.02),deep=1.-exp(-vD*3.4);vec3 body=mix(vec3(.066,.062,.044),vec3(.030,.041,.034),deep)*(.55+.45*fogC.b*3.)+sunC.rgb*s*vec3(.0045,.006,.003);body*=1.+clamp(rh,-.4,.4)*.7+dot(r,sun.xz)*1.6;body*=1.-.62*sh;c*=1.-.35*sh;
 // foam and scum ride the current and gather where it squeezes past things
 float f1=texture(uGrain,(vW.xz-fl*(p1-.5)*3.2)*.83).b,f2=texture(uGrain,(vW.xz-fl*(p2-.5)*3.2)*.83+.37).b,fo=mix(f1,f2,k)*.62+texture(uGrain,vW.xz*2.7-fl*t*.2).g*.38;float foam=smoothstep(.66-.17*fw.b,.80-.10*fw.b,fo+.05*rh)*(.10+.75*fw.b)*smoothstep(.0,.06,vD)*.8;foam=max(foam,lap*.55);
 c=mix(body,c,clamp(fr*1.10+.02,0.,1.));vec3 fc=vec3(.42,.41,.35)*(.30+.35*fogC.b*3.)+sunC.rgb*s*.045;c=mix(c,fc,clamp(foam,0.,.7));
 o=vec4(enc(haze(c,vW)),edge*clamp(fr*1.4+.30+.68*deep+foam,0.,1.));}`;
const depthVS=`layout(location=0) in vec3 aP;uniform mat4 uVP;void main(){gl_Position=uVP*vec4(aP*128.,1.);}`;
const modelDepthVS=`layout(location=0) in vec3 aP;layout(location=3) in vec4 aB;layout(location=4) in vec4 aW;
#ifdef INST
uniform highp sampler2D uInst;uniform int uFirst;
#define BN(i) texelFetch(uInst,ivec2(i,uFirst+gl_InstanceID),0)
#else
uniform vec4 uBn[BONES*3];
#define BN(i) uBn[i]
#endif
uniform float uSc;uniform mat4 uVP;
void main(){vec4 r0=vec4(0.),r1=vec4(0.),r2=vec4(0.);for(int i=0;i<4;i++){float w=aW[i];if(w>0.){int b=int(aB[i]+.5)*3;r0+=BN(b)*w;r1+=BN(b+1)*w;r2+=BN(b+2)*w;}}vec4 p=vec4(aP*uSc,1.);gl_Position=uVP*vec4(dot(r0,p),dot(r1,p),dot(r2,p),1.);}`;
const nullFS=`void main(){}`;
const fullVS=`out vec2 q;void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*2.;q=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;
// light shafts: walk from the eye to the surface and ask the sun shadow at each step
const rayFS=`in vec2 q;out vec4 o;uniform highp sampler2D uDepth;uniform highp sampler2DShadow uSh;uniform mat4 uInv;${COMMON}
// always the exact middle of a dot of the depth picture: half a dot off drew stripes across flat ground
vec3 at(vec2 u,out float z){vec2 sz=vec2(textureSize(uDepth,0));u=(floor(u*sz+.25)+.5)/sz;z=textureLod(uDepth,u,0.).r;vec4 p=uInv*vec4(u*2.-1.,z*2.-1.,1.);return p.xyz/p.w;}
float dl=0.;
float gaps(vec2 u,vec3 p,float z,float j){if(z<.06||z>.99999)return 1.;vec2 px=1./vec2(textureSize(uDepth,0));float a,l=length(p-cam.xyz);vec3 r=at(u+vec2(px.x,0.),a)-p,k=p-at(u-vec2(px.x,0.),a),t=at(u+vec2(0.,px.y),a)-p,b=p-at(u-vec2(0.,px.y),a);vec3 X=dot(r,r)<dot(k,k)?r:k,Y=dot(t,t)<dot(b,b)?t:b,n=normalize(cross(X,Y));if(dot(n,cam.xyz-p)<0.)n=-n;
 float o=0.,asp=px.y/px.x;// how much of the light here comes straight from the sun or a fire: narrow gaps do not dim that part
 {vec3 k3=(SM*vec4(p+n*.09,1.)).xyz*.5+.5;float v=1.,nl=max(dot(n,sun.xyz),0.);if(nl>0.&&all(greaterThan(k3,vec3(.001)))&&all(lessThan(k3,vec3(.999))))v=texture(uSh,k3-vec3(0.,0.,.0005));dl=sunC.g*nl*v*.3183;for(int i=0;i<6;i++){if(i>=int(misc.x))break;vec3 q=Lp[i].xyz-p;float r2=dot(q,q),R=Lp[i].w;if(r2<R*R){float w=1.-r2/(R*R);dl+=Lc[i].g*(w*w/(r2+.05))*max(dot(n,q)/sqrt(r2),0.)*.3183;}}}
 for(int i=0;i<AOS;i++){float f=(float(i)+.5+j)/float(AOS),an=float(i)*2.39996+j*6.2832,R=mix(.07,.85,f*f),s=clamp(R*.62/l,px.y*1.5,.24);vec2 e=vec2(cos(an)/asp,sin(an))*s;float z2;vec3 v=at(u+e,z2)-p;if(z2<.06)continue;float d2=dot(v,v);o+=max(dot(v,n)-.011*l-.014,0.)/(d2+.03*R+.004)*sqrt(d2)*(1.-smoothstep(R*1.2,R*2.4,sqrt(d2)));}
 o=clamp(1.-o*2.9/float(AOS),0.,1.);o=o*o*.55+o*.45;o=mix(1.,o,.9/(.9+dl));return mix(o,1.,smoothstep(50.,120.,l));}
float deep(float z){return log2(1.+2.*NEARZ*FARZ/(FARZ+NEARZ-(z*2.-1.)*(FARZ-NEARZ)))*.115;}
void main(){float z;vec4 p=vec4(at(q,z),1.);vec3 d=p.xyz-cam.xyz;float l=min(length(d),70.);d=normalize(d);
 float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))+misc.y*.0)),s=0.,w=0.,n=float(RAYS);
 for(int i=0;i<RAYS;i++){float t=(float(i)+j)/n;t=t*t*l;vec3 a=cam.xyz+d*t;vec3 k=(SM*vec4(a,1.)).xyz*.5+.5;float h=exp(-max(a.y-fogK.z,-2.)*fogK.y*.7)*(.55+1.5*smoothstep(-.1,1.5,sin(a.x*.22+misc.y*.05+1.3*sin(a.z*.12))+sin(a.z*.27-misc.y*.065))*exp(-max(a.y-fogK.w,0.)*.75)*exp(-t*.03)),dt=2.*sqrt(t/l+.0001)*l/n;w+=dt*h;float v=1.;if(all(greaterThan(k,vec3(0.)))&&all(lessThan(k,vec3(1.))))v=texture(uSh,k);s+=v*dt*h;}
 // smoke round a fire glows with it: how near this line of sight passes, and how much air lies there
 float fs=0.;for(int i=0;i<2;i++){if(float(i)>=misc.z)break;vec4 f=Fi[i];vec3 e=f.xyz+vec3(0.,f.w*.7,0.)-cam.xyz;float t=dot(e,d),r=sqrt(max(dot(e,e)-t*t,0.))+.35*f.w,x=(atan((l-t)/r)+atan(t/r))/r;fs+=max(x,0.)*exp(-max(r-.6,0.)*1.1)*.026*f.w*f.w*(.85+.15*sin(misc.y*9.+float(i)*3.));}
 float g=dot(d,sun.xyz),ph=.10+.9*pow(max(g*.5+.5,0.),9.);o=vec4(clamp(s*fogK.x*ph*2.0,0.,1.),gaps(q,p.xyz,z,j),z<.06?0.:deep(z),min(fs,1.));}`;
const downFS=`in vec2 q;out vec4 o;uniform sampler2D uT;uniform vec4 uPx;${COMMON}
void main(){vec3 c=vec3(0.);float w=0.;
#ifdef FIRST
 // keep only what is brighter than the paper white of the scene
 for(int i=0;i<4;i++){vec2 d=vec2(float(i&1)*2.-1.,float(i>>1)*2.-1.)*uPx.xy;vec3 s=min(dec(texture(uT,q+d).rgb),vec3(24.));float l=max(s.r,max(s.g,s.b)),k=1./(1.+l);w+=k;float e=max(l-1.7,0.);e=min(e*e*.8,max(l-2.1,0.)+.0)+0.;c+=s*(e/max(l,.001))*k;}c/=w;
#else
 c=dec(texture(uT,q).rgb)*4.;for(int i=0;i<4;i++){vec2 d=vec2(float(i&1)*2.-1.,float(i>>1)*2.-1.)*uPx.xy;c+=dec(texture(uT,q+d).rgb);}c/=8.;
#endif
 o=vec4(enc(c),1.);}`;
const upFS=`in vec2 q;out vec4 o;uniform sampler2D uT,uU;uniform vec4 uPx;${COMMON}
void main(){vec3 c=vec3(0.);vec2 e=uPx.xy;c+=dec(texture(uT,q+vec2(-2.,0.)*e).rgb)+dec(texture(uT,q+vec2(2.,0.)*e).rgb)+dec(texture(uT,q+vec2(0.,2.)*e).rgb)+dec(texture(uT,q+vec2(0.,-2.)*e).rgb);c+=2.*(dec(texture(uT,q+e).rgb)+dec(texture(uT,q-e).rgb)+dec(texture(uT,q+vec2(e.x,-e.y)).rgb)+dec(texture(uT,q+vec2(-e.x,e.y)).rgb));o=vec4(enc(c/12.*.92+dec(texture(uU,q).rgb)),1.);}`;
const postFS=`in vec2 q;out vec4 o;uniform sampler2D uT,uB,uR,uGrain;uniform highp sampler2D uDepth;uniform vec4 uPx,uV,uV2,uV3;uniform mat4 uMV;${COMMON}
float deep(float z){return log2(1.+2.*NEARZ*FARZ/(FARZ+NEARZ-(z*2.-1.)*(FARZ-NEARZ)))*.115;}
vec3 aces(vec3 c){const mat3 A=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);c=A*c;c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);return clamp(B*c,0.,1.);}
void main(){vec2 p=q-.5;p.x*=uPx.z;float r2=dot(p,p);vec2 u=q;
 // the visor glass bends the very edge of the view, and drops of water on it bend a little more
 float vis=uV.x;vec2 dr=vec2(0.);
 u+=-(q-.5)*r2*.028*vis;
#if DROPS
 // rain on the visor: beads that sit, and heavy ones that run down, swallow them and leave a wet track. each is a small lens, so the street stands in it upside down
 float bead=0.;if(uV3.y>.01){float T=misc.y,ed=smoothstep(.02,.20,r2);vec2 sq=vec2(uPx.z,1.);
  for(int L=0;L<2;L++){float K=L==0?15.:27.;vec2 g0=q*sq*K,ci=floor(g0);vec3 h=fract(sin(vec3(dot(ci,vec2(127.1,311.7)),dot(ci,vec2(269.5,183.3)),dot(ci,vec2(419.2,371.9)))+float(L)*7.)*43758.5453);float life=fract(T*(.05+.06*h.z)+h.x),on=step(1.-uV3.y*(.07+.58*ed),h.z)*smoothstep(0.,.05,life)*smoothstep(1.,.72,life);vec2 c0=fract(g0)-.5-(h.xy-.5)*.56;float R=(.12+.20*h.y)*on,l=length(c0*vec2(1.,.9))/max(R,.001);if(l<1.){float z=sqrt(1.-l*l);dr-=c0/K/sq*(2.1+1.6*(1.-z));bead=max(bead,smoothstep(1.,.70,l));}}
  float cx=floor(q.x*uPx.z*9.),h1=fract(sin(cx*91.7)*4375.5),h2=fract(sin(cx*37.1+4.)*9137.3),fall=T*(.05+.07*h2)+h1*9.,run=fract(fall),wob=sin(run*21.+h1*40.)*.16*(1.-run);if(h2<uV3.y*.75){vec2 c1=vec2(fract(q.x*uPx.z*9.)-.5-(h1-.5)*.4-wob,(q.y-(1.15-run*1.3))*9.);float R=.17+.08*h1,l=length(c1*vec2(1.,c1.y>0.?.62:1.))/R;if(l<1.){dr-=c1/9./sq*2.6;bead=max(bead,smoothstep(1.,.75,l));}float tr=smoothstep(.085,.03,abs(c1.x))*step(0.,c1.y)*smoothstep(4.6,0.,c1.y);dr+=vec2(c1.x*tr*.05,0.);bead=max(bead,tr*.30);}
  dr*=mix(.75,1.,ed);u+=dr;u=clamp(u,.001,.999);}
#endif
 vec4 g=vec4(texture(uGrain,q*vec2(uPx.z,1.)*1.3).rgb,1.);
 float ca=(.0012+.0015*uV.z)*r2*2.4*vis;vec3 e;e.r=texture(uT,u+(q-.5)*ca).r;e.g=texture(uT,u).g;e.b=texture(uT,u-(q-.5)*ca).b;
 // behind a sight the picture is brought to a finer edge, never past the brightness of what stands around it
 if(uV3.w>.01){vec2 z=uPx.xy;vec3 a=texture(uT,u+vec2(z.x,0.)).rgb,b1=texture(uT,u-vec2(z.x,0.)).rgb,c1=texture(uT,u+vec2(0.,z.y)).rgb,d1=texture(uT,u-vec2(0.,z.y)).rgb,lo=min(e,min(min(a,b1),min(c1,d1))),hi=max(e,max(max(a,b1),max(c1,d1)));e=clamp(e+(e-(a+b1+c1+d1)*.25)*uV3.w*1.7,lo*.96,hi*1.03);}
 vec3 c=dec(e);
#if BLUR>0
 // a fast turn smears the street a little, never the gun or what you hold it on
 if(uV3.x>.001){float zb=textureLod(uDepth,u,0.).r;if(zb>.06){vec4 k=uMV*vec4(u*2.-1.,zb*2.-1.,1.);vec2 v=(u-(k.xy/k.w*.5+.5))*uV3.x;float l=length(v*vec2(uPx.z,1.)),mx=.017;v*=min(1.,mx/max(l,1e-5))*smoothstep(.0012,.006,l)*smoothstep(.0,.05,r2+.012);if(l>.0012){vec3 a=c;float w=1.;float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;for(int i=0;i<BLUR;i++){vec2 x=clamp(u+v*((float(i)+.5+j)/float(BLUR)-.5),.001,.999);float z=textureLod(uDepth,x,0.).r,k2=z>.06?1.:0.;a+=dec(textureLod(uT,x,0.).rgb)*k2;w+=k2;}c=a/w;}}}
#endif
#if DROPS
 // streaks, in three depths, hidden by whatever stands nearer than they are
 if(fwd.w>.01&&uV3.z>.01){float zr=textureLod(uDepth,u,0.).r,D=zr<.06?.3:2.*NEARZ*FARZ/(FARZ+NEARZ-(zr*2.-1.)*(FARZ-NEARZ));vec3 rc=fogC.rgb*.42+sunF.rgb*.06+dec(textureLod(uB,u,0.).rgb)*.9;for(int i=0;i<3;i++){float f=float(i),dl2=1.6+f*f*2.6;if(D<dl2)continue;vec2 k=vec2((q.x-.5)*uPx.z*(26.+f*24.)+q.y*(1.4+f*.6),q.y*(1.5+f*1.1)+misc.y*(4.6-f*.7));float c0=floor(k.x),h=fract(sin(c0*127.1+f*31.)*43758.5);k.y+=h*17.;float c1=floor(k.y),h3=fract(sin(c0*269.5+c1*183.3+f*7.)*43758.5);float a=smoothstep(.42,.05,abs(fract(k.x)-.5+(h3-.5)*.5))*smoothstep(0.,.35,fract(k.y))*smoothstep(.85,.6,fract(k.y))*step(1.-.42*fwd.w,h3);c+=rc*a*(.16-.035*f)*uV3.z;}}
#endif
#if EDGE
 {vec2 px=uPx.xy*.75;const vec3 k=vec3(.3,.6,.1);vec3 A=texture(uT,u+vec2(-px.x,-px.y)).rgb,B=texture(uT,u+vec2(px.x,-px.y)).rgb,C=texture(uT,u+vec2(-px.x,px.y)).rgb,D=texture(uT,u+px).rgb;float a=dot(A,k),b2=dot(B,k),c2=dot(C,k),d=dot(D,k),lo=min(min(a,b2),min(c2,d)),hi=max(max(a,b2),max(c2,d));vec2 g=vec2((c2+d)-(a+b2),(a+c2)-(b2+d));g/=max(min(abs(g.x),abs(g.y))+.03*(a+b2+c2+d),.004);g=clamp(g,-4.,4.)*uPx.xy;vec3 m=.5*(texture(uT,u-g*.166).rgb+texture(uT,u+g*.166).rgb);c=mix(c,dec(m),smoothstep(.04,.16,(hi-lo)/max(hi,.02)));}
#endif
#if RAYS>0
 // smooth over sixteen neighbours, but only those at the same depth: no dark rims round the gun, people or leaves
 float z0=textureLod(uDepth,u,0.).r,dz=z0<.06?0.:deep(z0),sw=0.;vec3 s=vec3(0.);{vec2 px2=uPx.xy*2.,b0=(floor(u/px2-.5)+.5)*px2;for(int i=-1;i<3;i++)for(int j=-1;j<3;j++){vec4 k=textureLod(uR,b0+vec2(float(i),float(j))*px2,0.);float w=max(1.-abs(k.b-dz)/.022,.002);s+=k.rga*w;sw+=w;}}s/=sw;c*=mix(s.g,1.,smoothstep(1.6,4.5,dot(c,vec3(.33))));c+=sunF.rgb*s.r*.78+vec3(1.,.40,.11)*s.z;
#endif
 vec3 b=dec(texture(uB,u).rgb);float smear=smoothstep(.52,.78,g.r*.6+g.g*.4);c+=b*(.22+.55*smear*uV.w*vis);
 c*=misc2.x;
 // what lands on the glass when one comes apart right in front of you. it runs down and clears fast
 if(uV2.z>.004){vec2 gq=(q-.5)*vec2(uPx.z,1.);gq.y+=(1.-uV2.z)*.10;gq+=uV2.w*vec2(7.3,3.1);vec3 a1=texture(uGrain,gq*.75).rgb,a2=texture(uGrain,gq*2.9).rgb;float gm=a1.r*.62+a2.g*.38+clamp((r2-.16)*.5,-.10,.14),th=.90-.30*uV2.z,gs=smoothstep(th,th+.05,gm);c=mix(c,c*vec3(.34,.50,.07)+vec3(.035,.070,.003)+vec3(.5,.6,.35)*smoothstep(th+.02,th+.05,gm)*smoothstep(th+.09,th+.05,gm)*.10,gs*.88);}
 // breath on the glass, thickest low down
 float br=uV.y*smoothstep(.55,-.1,q.y+(g.g-.5)*.25)*(.6+.5*g.b);c=mix(c,vec3(dot(b,vec3(.4))+.22),br*.42);
 c=mix(c,vec3(dot(c,vec3(.25,.6,.15))),uV2.y*.75);c+=vec3(.55,.02,.0)*uV.z*smoothstep(.08,.75,r2)*(.7+.6*g.r);
 c*=1.-smoothstep(.22,1.15,r2)*.5;c+=uV2.x;
 // one exposure, then open the deep shade a little as light, so colour stays true, then the ACES film curve, then the exact screen curve
 c*=vec3(.785,.776,.764);{float l=dot(c,vec3(.27,.67,.06));c*=1.+.85/(1.+l*26.);}
 c=aces(c);c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));
 // grade: strong contrast with true colour. shade leans a touch cool, sunlit parts keep their warmth, pale colours gain more than strong ones
 {float L=dot(c,vec3(.3,.56,.14));vec3 k=c*c*(3.-2.*c);c=mix(c,k,.36);float mx=max(c.r,max(c.g,c.b)),mn=min(c.r,min(c.g,c.b)),L2=dot(c,vec3(.3,.56,.14));c=mix(vec3(L2),c,1.+.34*(1.-(mx-mn)/max(mx,.05)));c+=vec3(-.006,.000,.009)*(1.-smoothstep(.0,.45,L))*smoothstep(.02,.12,L);c=max(c-.004,0.);}
 uvec2 hs=uvec2(gl_FragCoord.xy)*uvec2(1597334677u,3812015801u);uint h1=(hs.x^hs.y^uint(fract(misc.y*.37)*65536.)*2654435769u)*1597334677u;h1^=h1>>15;h1*=2246822519u;h1^=h1>>13;float n=float(h1>>8)*5.9604645e-8;c+=(n-.5)*.007;o=vec4(c,1.);}`;
// ---- helpers
// every shader is handed over first and only asked about later, so the browser can build them side by side instead of one after the other
const todo=new Set();
function prog(vs,fs,o={}){const p=gl.createProgram(),l=[];for(const[t,s]of[[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){const h=gl.createShader(t);gl.shaderSource(h,head(o)+s);gl.compileShader(h);gl.attachShader(p,h);l.push(h)}gl.linkProgram(p);const u={p,wait:l};todo.add(u);return u}
let par;async function built(watch){if(par===undefined)par=gl.getExtension('KHR_parallel_shader_compile')||0;const n=todo.size;let k=0;for(const u of[...todo]){if(par)for(let i=0;i<4000&&gl.getProgramParameter(u.p,par.COMPLETION_STATUS_KHR||0x91B1)===false;i++)await new Promise(r=>setTimeout(r,8));done(u);watch&&watch(++k/n);if(!par||k%6===0)await new Promise(r=>setTimeout(r,0))}}
function done(u){const l=u.wait,p=u.p;u.wait=null;todo.delete(u);if(!gl.getProgramParameter(p,gl.LINK_STATUS)){for(const h of l)if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))throw Error('Shader: '+gl.getShaderInfoLog(h));throw Error('Shader link: '+gl.getProgramInfoLog(p))}for(const h of l)gl.deleteShader(h);
 const b=gl.getUniformBlockIndex(p,'Frame');if(b!==4294967295&&b!==-1)gl.uniformBlockBinding(p,b,0);gl.useProgram(p);const SLOT={uAlb:0,uRel:1,uLm:2,uLd:3,uGrain:4,uSh:5,uDy:6,uEnv:7,uC:8,uN:9,uM:10,uSky:11,uShZ:11,uDyZ:12,uMir:10,uDepth:13,uT:14,uB:15,uR:12,uU:15,uPt:8,uWear:13,uSkin:14,uLastC:8,uLastD:10,uRip:2,uRp:15,uPool:9,uFlow:3,uInst:15};
 const n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);for(let i=0;i<n;i++){const a=gl.getActiveUniform(p,i),k=a.name.replace(/\[0\]$/,''),l=gl.getUniformLocation(p,a.name);u[k]=l;if(k in SLOT)gl.uniform1i(l,SLOT[k])}cur=null;return u}
function tex(w,h,f,filt,wrapm=gl.CLAMP_TO_EDGE){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,1,f,w,h);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,filt);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,filt);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,wrapm);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,wrapm);return t}
let gy=null;const grey=()=>{if(!gy){gy=tex(1,1,gl.RGBA8,gl.NEAREST);gl.bindTexture(gl.TEXTURE_2D,gy);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([128,128,0,255]))}return gy};
// small pictures that change every frame, wrapping round at the edges
function live(k,w,h,d,wrap){let t=T[k];if(!t){t=T[k]=tex(w,h,gl.RGBA8,gl.LINEAR,wrap?gl.REPEAT:gl.CLAMP_TO_EDGE)}gl.activeTexture(gl.TEXTURE0+2);gl.bindTexture(gl.TEXTURE_2D,t);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,d)}
const levels=(w,h)=>floor(Math.log2(max(w,h)))+1;
function picture(im,o={}){const t=gl.createTexture(),w=im.width,h=im.height;gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,o.mip===false?1:levels(w,h),gl.RGBA8,w,h);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,im);if(im.close)im.close();const R=o.repeat?gl.REPEAT:gl.CLAMP_TO_EDGE;gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,o.wrapS||R);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,R);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,o.mip===false?gl.LINEAR:gl.LINEAR_MIPMAP_LINEAR);if(o.mip!==false){gl.generateMipmap(gl.TEXTURE_2D);if(o.most!==undefined)gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAX_LEVEL,o.most);aniso(gl.TEXTURE_2D)}return t}
let anExt;function aniso(t){if(anExt===undefined)anExt=gl.getExtension('EXT_texture_filter_anisotropic');if(anExt&&Qy.aniso>1)gl.texParameterf(t,anExt.TEXTURE_MAX_ANISOTROPY_EXT,min(Qy.aniso,gl.getParameter(anExt.MAX_TEXTURE_MAX_ANISOTROPY_EXT)||1))}
// a sheet of n x n cells -> a stack of layers
function stack(im,n,cell,hi){const c=document.createElement('canvas'),sz=im.width/n;cell=cell||sz;c.width=c.height=cell;const x=c.getContext('2d',{willReadFrequently:true});const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D_ARRAY,t);gl.texStorage3D(gl.TEXTURE_2D_ARRAY,levels(cell,cell),gl.RGBA8,cell,cell,n*n);for(let i=0;i<n*n;i++){x.drawImage(im,(i%n)*sz,floor(i/n)*sz,sz,sz,0,0,cell,cell);if(hi){const a=x.getImageData(0,0,cell,cell).data,hs=hi.width/n;x.drawImage(hi,(i%n)*hs,floor(i/n)*hs,hs,hs,0,0,cell,cell);const b=x.getImageData(0,0,cell,cell).data,d=new Uint8Array(cell*cell*4);d.set(a);for(let j=0;j<d.length;j+=4)d[j+3]=b[j];gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,i,cell,cell,1,gl.RGBA,gl.UNSIGNED_BYTE,d)}else gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,i,cell,cell,1,gl.RGBA,gl.UNSIGNED_BYTE,c)}
 gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_T,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.generateMipmap(gl.TEXTURE_2D_ARRAY);aniso(gl.TEXTURE_2D_ARRAY);return t}
function target(w,h,f=gl.RGB10_A2,filt=gl.LINEAR){const t=tex(w,h,f,filt),b=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,b);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);return{t,b,w,h}}
function shadowMap(s){const t=tex(s,s,gl.DEPTH_COMPONENT24,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL);const b=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,b);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,t,0);gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);return{t,b,s}}
const bindT=(slot,t,k=gl.TEXTURE_2D)=>{gl.activeTexture(gl.TEXTURE0+slot);gl.bindTexture(k,t)};
let cur=null;const use=p=>{if(p.wait)done(p);if(cur!==p){gl.useProgram(p.p);cur=p}return p};
// ---- set-up
function init(canvas,q,ctx){cv=canvas;Qy=typeof q==='string'?QUALITY[q]:q;gl=ctx||cv.getContext('webgl2',{antialias:false,alpha:false,depth:false,stencil:false,powerPreference:'high-performance',preserveDrawingBuffer:false});if(!gl)throw Error('This browser has no 3D graphics (WebGL 2). Try the newest Chrome, Edge or Safari.');
 build();return gl}
function build(){cur=null;const lm={LMR:'6.0'};
 P={world:prog(worldVS,worldFS,Qy.ssr?{...lm,SSR:Qy.ssr}:lm),model:prog(modelVS,modelFS,{BONES:28}),near:prog(modelVS,modelFS,{BONES:28,NEAR:1}),modelI:prog(modelVS,modelFS,{BONES:28,INST:1}),mdepthI:prog(modelDepthVS,nullFS,{INST:1}),modelCI:prog(modelVS,modelFS,{BONES:28,LITE:1,CLIP:1,INST:1}),sky:prog(skyVS,skyFS),depth:prog(depthVS,nullFS),mdepth:prog(modelDepthVS,nullFS,{BONES:28}),water:prog(waterVS,waterFS),
  down0:prog(fullVS,downFS,{FIRST:1}),down:prog(fullVS,downFS),up:prog(fullVS,upFS),post:prog(fullVS,postFS,{RAYS:Qy.rays,EDGE:Qy.ms?0:1,DROPS:Qy.ssr?1:Qy.rays?1:0,BLUR:Qy.rays>8?7:Qy.rays?4:0}),worldL:prog(worldVS,worldFS,{...lm,LITE:1}),modelL:prog(modelVS,modelFS,{BONES:28,LITE:1}),back:prog(backVS,backFS),backC:prog(backVS,backFS,{CLIP:1}),flora:prog(floraVS,floraFS),floraC:prog(floraVS,floraFS,{CLIP:1}),floraD:prog(floraVS,floraDFS),deb:prog(debVS,debFS),debD:prog(debVS,nullFS),worldC:prog(worldVS,worldFS,{...lm,LITE:1,CLIP:1}),modelC:prog(modelVS,modelFS,{BONES:28,LITE:1,CLIP:1})};
 if(Qy.rays)P.ray=prog(fullVS,rayFS,{RAYS:Qy.rays,AOS:Qy.rays>8?14:8});
 frame=gl.createBuffer();gl.bindBuffer(gl.UNIFORM_BUFFER,frame);gl.bufferData(gl.UNIFORM_BUFFER,F.byteLength,gl.DYNAMIC_DRAW);gl.bindBufferBase(gl.UNIFORM_BUFFER,0,frame);quadVAO=gl.createVertexArray();
 T.sh=shadowMap(Qy.sm);T.dy=shadowMap(Qy.dm);white=tex(1,1,gl.RGBA8,gl.NEAREST);gl.bindTexture(gl.TEXTURE_2D,white);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));W=H=0;ready=true}
// looking through a sight brings the fine plants and rubble with it
const lod=()=>clamp(view.zoom||1,1,(view.scoped||0)>.5?4.5:2);
let RK=1,fboS=null,ring=0;
function resize(w,h,k=1){RK=k;const s=min(Qy.scale*k,sqrt(Qy.maxPx*k*k/(w*h)));const nw=max(16,round(w*s)&~1),nh=max(16,round(h*s)&~1);if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;gl._resize&&gl._resize(w,h)}if(nw===W&&nh===H)return;W=nw;H=nh;
 free(fbo);free(fboS);fboS=null;fbo=make(W,H)}
function free(fbo){if(!fbo)return;for(const k2 in fbo){const f=fbo[k2];for(const g of Array.isArray(f)?f:[f]){g.t&&gl.deleteTexture(g.t);g.d&&gl.deleteTexture(g.d);g.b&&gl.deleteFramebuffer(g.b);g.rc&&gl.deleteRenderbuffer(g.rc);g.rd&&gl.deleteRenderbuffer(g.rd)}}}
function make(W,H){const fbo={};
 const m=fbo.main=target(W,H);m.d=tex(W,H,gl.DEPTH_COMPONENT24,gl.NEAREST);gl.bindFramebuffer(gl.FRAMEBUFFER,m.b);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,m.d,0);
 if(Qy.ms){const b=gl.createFramebuffer(),rc=gl.createRenderbuffer(),rd=gl.createRenderbuffer(),n=min(Qy.ms,gl.getParameter(gl.MAX_SAMPLES));gl.bindFramebuffer(gl.FRAMEBUFFER,b);gl.bindRenderbuffer(gl.RENDERBUFFER,rc);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,n,gl.RGB10_A2,W,H);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,rc);gl.bindRenderbuffer(gl.RENDERBUFFER,rd);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,n,gl.DEPTH_COMPONENT24,W,H);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,rd);fbo.ms={b,rc,rd}}
 if(Qy.mirror){const w2=round(W*Qy.mirror),h2=round(H*Qy.mirror),t=fbo.mir=target(w2,h2);t.rd=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,t.rd);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w2,h2);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,t.rd)}
 if(Qy.rays)fbo.ray=target(max(8,W>>1),max(8,H>>1),gl.RGBA8);fbo.dn=[];fbo.up=[];let w2=W,h2=H;for(let i=0;i<Qy.bloom;i++){w2=max(2,w2>>1);h2=max(2,h2>>1);fbo.dn.push(target(w2,h2));if(i<Qy.bloom-1)fbo.up.push(target(w2,h2))}return fbo}
// ---- models
function model(h,c,n,m){const vao=gl.createVertexArray(),vb=gl.createBuffer(),ib=gl.createBuffer();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,h.data.v,gl.STATIC_DRAW);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,h.data.i,gl.STATIC_DRAW);
 const A=(i,k,t,nm,o)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,k,t,nm,24,o)};A(0,3,gl.SHORT,true,0);A(1,3,gl.BYTE,true,8);A(2,2,gl.UNSIGNED_SHORT,true,12);A(3,4,gl.UNSIGNED_BYTE,false,16);A(4,4,gl.UNSIGNED_BYTE,true,20);gl.bindVertexArray(null);
 return{vao,n:h.ni,it:h.data.i.BYTES_PER_ELEMENT===2?gl.UNSIGNED_SHORT:gl.UNSIGNED_INT,scale:h.scale,joints:h.joints,parent:h.parent,lo:h.lo,hi:h.hi,c:picture(c),nm:picture(n),m:picture(m),name:h.name}}
async function loadModel(name,big,most){const cap=im=>im,shrink=im=>shrinkTo(im,min(Qy.tex,most||4096)),S=big&&Qy.tex>1024?'2':'';const[b,c,n,m]=await Promise.all([Load.bin(name+'.bin'),Load.img(name+'_c'+S+'.webp'),Load.img(name+'_n'+S+'.jpg'),Load.img(name+'_m'+S+'.jpg')]);void S;return model(Load.unpack(b),cap(shrink(c)),shrink(n),shrink(m))}
function shrinkTo(im,n){if(im.width<=n)return im;const c=document.createElement('canvas');c.width=c.height=n;const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(im,0,0,n,n);im.close&&im.close();return c}
// ---- the world mesh: {chunks:[{first,count,lo,hi}], v, i}
const old=[];const keepB=b=>{old.push(b);return b};
function world(h){blind();if(T.world){for(const v of[T.world.vao,T.world.wv,T.world.sv])v&&gl.deleteVertexArray(v);for(const b of old)gl.deleteBuffer(b);old.length=0}const vao=gl.createVertexArray(),vb=keepB(gl.createBuffer()),ib=keepB(gl.createBuffer());gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,h.data.v,gl.STATIC_DRAW);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,h.data.i,gl.STATIC_DRAW);const A=(i,k,t,n,o)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,k,t,n,16,o)};A(0,3,gl.SHORT,true,0);A(1,2,gl.UNSIGNED_BYTE,false,6);A(2,4,gl.BYTE,true,8);A(3,2,gl.UNSIGNED_SHORT,true,12);gl.bindVertexArray(null);
 let sv=null,sn=0;if(h.data.si&&h.data.si.length){sv=gl.createVertexArray();gl.bindVertexArray(sv);const b=keepB(gl.createBuffer()),i=keepB(gl.createBuffer());gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,h.data.sv,gl.STATIC_DRAW);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,i);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,h.data.si,gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.SHORT,true,8,0);sn=h.data.si.length;gl.bindVertexArray(null)}
 // per material: tint+glow / picture, size, metal, relief / dust, depth of the cracks, rust, stains
 const DEEP=[.075,.055,.06,.018,.035,.05,0,0,0,0,0,0,0,0,0,0,0,0],RUST=[0,0,0,0,0,0,1,.75,0,0,0,0,0,.62,.8,.7,.5,0],AGE=[.6,.9,1,1,1,1,0,0,.4,0,.3,0,.6,0,0,0,0,0];const u=new Float32Array(60*4);h.mats=h.mats.map((m,i)=>{m=[...m];const x={0:[0,2.6,1.02,.98,.92],1:[1,2.4,.86,.80,.70],2:[2,3.1,.98,.91,.80],3:[4,1.55,.95,.9,.85],5:[10,2.8,.80,.77,.72],8:[14,2.7,.9,.87,.82],9:[3,5.6,.95,.95,1],17:[3,4.6,.75,.72,.70]}[i];if(x&&m[8]>=0){m[0]=x[0];m[1]=x[1];m[2]=x[2];m[3]=x[3];m[4]=x[4];if(i===9||i===17)m[5]=.30;m[6]=1.15}return m});h.mats.forEach((m,i)=>u.set([m[2],m[3],m[4],m[8],m[0],m[1],m[5],m[6],m[7],m[8]<0?0:DEEP[i]||0,m[8]<0?0:RUST[i]||0,m[8]<0?0:AGE[i]||0],i*12));for(const p of[P.world,P.worldL,P.worldC]){use(p);gl.uniform4fv(p.uMt,u)}
 let wv=null,wn=0;if(h.data.water){wv=gl.createVertexArray();gl.bindVertexArray(wv);const b=keepB(gl.createBuffer()),i=keepB(gl.createBuffer());gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,h.data.water,gl.STATIC_DRAW);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,i);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,h.data.wi,gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,12,0);wn=h.data.wi.length;gl.bindVertexArray(null);const cs=new Map(),q=h.data.water;for(let i=0;i<h.data.wi.length;i+=3){const a=h.data.wi[i]*3,k=(q[a]+128>>3)+','+(q[a+2]+128>>3);let c=cs.get(k);if(!c)cs.set(k,c={lo:[1e9,0,1e9],hi:[-1e9,0,-1e9]});for(let j=0;j<3;j++){const v=h.data.wi[i+j]*3;for(let m=0;m<3;m++){c.lo[m]=i||m!==1?min(c.lo[m],q[v+m]):q[v+m];c.hi[m]=m===1?q[v+1]+.05:max(c.hi[m],q[v+m])}}}WC=[...cs.values()].map(c=>({lo:[c.lo[0],c.hi[1]-.1,c.lo[2]],hi:c.hi}))}
 T.world={vao,chunks:h.chunks,n:h.data.i.length,wv,wn,sv,sn}}
function backdrop(h){if(T.back){gl.deleteVertexArray(T.back.vao);T.back.b.forEach(b=>gl.deleteBuffer(b))}const vao=gl.createVertexArray(),vb=gl.createBuffer(),ib=gl.createBuffer();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,h.data.v,gl.STATIC_DRAW);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,h.data.i,gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.SHORT,true,12,0);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,4,gl.BYTE,true,12,8);gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,2,gl.UNSIGNED_BYTE,true,12,6);gl.bindVertexArray(null);T.back={vao,chunks:h.chunks,b:[vb,ib]}}
function drawBack(p){if(!T.back)return;let n=0;for(const c of T.back.chunks)if(bit(c.v)&&seen(c.lo,c.hi)){c.d=away(c);LST[n++]=c}LST.length=n;if(!n)return;LST.sort((a,b)=>a.d-b.d);use(p);gl.bindVertexArray(T.back.vao);pieces(LST,n)}
// plants: h = shapes, w = where they stand, lightAt(p) gives the 12 numbers of light there
const FL={kinds:[],cells:[],cap:0,buf:null,data:null};
function flora(h,c,a){T.fc=picture(c,{most:6});T.fa=picture(a,{most:6});FL.kinds=h.kinds;reach(h,16,8);const vb=gl.createBuffer(),ib=gl.createBuffer();FL.buf=gl.createBuffer();FL.vao=gl.createVertexArray();gl.bindVertexArray(FL.vao);gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,h.data.v,gl.STATIC_DRAW);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,h.data.i,gl.STATIC_DRAW);const A=(i,k,t,o)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,k,t,true,16,o)};A(0,3,gl.SHORT,0);A(1,4,gl.BYTE,8);A(2,2,gl.UNSIGNED_SHORT,12);for(let i=4;i<8;i++){gl.enableVertexAttribArray(i);gl.vertexAttribDivisor(i,1)}gl.bindVertexArray(null);}
function plant(w,lightAt){const h={kinds:FL.kinds};
 const f=w.data.f,n=w.data.n,N=w.n,cells=new Map();let keep=0;const lc=new Map();for(let i=0;i<N;i++){const kd=n[i*8+3],K=h.kinds[kd];if(Qy.plants<1&&!K.name.startsWith('tree')&&((i*7919)%1000)/1000>Qy.plants)continue;keep++;const x=f[i*4],y=f[i*4+1],z=f[i*4+2],s=f[i*4+3]*(Qy.plants<1&&/^(ivy|grass)/.test(K.name)?1.2:1),k=(x+64>>3)+','+(z+64>>3);let c2=cells.get(k);if(!c2)cells.set(k,c2={v:(x+64>>3)+(z+64>>3)*16,lo:[1e9,1e9,1e9],hi:[-1e9,-1e9,-1e9],k:h.kinds.map(()=>null)});const u=V3.nrm([n[i*8]/127,n[i*8+1]/127,n[i*8+2]/127]),ya=n[i*8+5]/127*PI;
  // a wall plant keeps "up the wall" as its long way
  let r=K.wall?V3.nrm(V3.cross([0,1,0],u)):V3.nrm(V3.cross(u,abs(u[2])>.9?[1,0,0]:[0,0,1])),t=V3.cross(r,u);if(K.wall)t=V3.cross(r,u),t=t[1]<0?V3.mul(t,-1):t;const co=cos(ya),si=sin(ya),X=V3.add(V3.mul(r,co),V3.mul(t,si)),Z=V3.add(V3.mul(r,-si),V3.mul(t,co));
  const q=[round(x),round(y),round(z)].join();let l=lc.get(q);if(!l){l=lightAt([x+u[0]*.4,y+.4+u[1]*.2,z+u[2]*.4]);const s0=l[0]+l[1]+l[2];if(s0<.2)for(const e of[.5,.9,1.4,2]){const o=lightAt([x,y+e,z]);if(o[0]+o[1]+o[2]>max(s0*1.8,.16)){l=[0,0,0];break}}lc.set(q,l)}if(l[0]+l[1]+l[2]<.034){keep--;continue} // shut away under a floor: no light reaches it, or bright air starts just above it, and only black tips would poke through
  (c2.k[kd]||(c2.k[kd]=[])).push(X[0]*s,u[0]*s,Z[0]*s,x,X[1]*s,u[1]*s,Z[1]*s,y,X[2]*s,u[2]*s,Z[2]*s,z,l[0],l[1],l[2],n[i*8+4]/127);const R=K.name.startsWith('tree')?6:2;[x,y,z].forEach((v,j)=>{c2.lo[j]=min(c2.lo[j],v-R);c2.hi[j]=max(c2.hi[j],v+R)})}
 FL.cells=[...cells.values()];for(const c2 of FL.cells)c2.k=c2.k.map(a2=>a2?new Float32Array(a2):null);FL.count=keep;FL.data=new Float32Array(16*keep);return keep}
const FN=[],DN=[];
// is a box wholly in view? then nothing in it needs a second look
function whole(lo,hi){for(let i=0;i<6;i++){const a=planes[i*4],b=planes[i*4+1],c=planes[i*4+2];if(a*(a>0?lo[0]:hi[0])+b*(b>0?lo[1]:hi[1])+c*(c>0?lo[2]:hi[2])+planes[i*4+3]<0)return false}return true}
// copies those of a square's pieces that are in view and between two distances. returns the new end
function pick2(D,o,a,c,R,d0,d1){const far=c.d+c.w,n=a.length;if(c.in&&c.d>=d0&&far<d1){D.set(a,o);return o+n}if(far<d0||c.d>=d1)return o;const X=camP[0],Z=camP[2],q0=d0*d0,q1=d1*d1;for(let i=0;i<n;i+=16){const x=a[i+3],z=a[i+11],e=(x-X)*(x-X)+(z-Z)*(z-Z);if(e<q0||e>=q1)continue;if(!c.in&&!ballSeen(x,a[i+7],z,R*sqrt(a[i]*a[i]+a[i+4]*a[i+4]+a[i+8]*a[i+8])))continue;for(let j=0;j<16;j++)D[o+j]=a[i+j];o+=16}return o}
// how far the shapes reach from where they stand
const reach=(h,st,k)=>{const v=new Int16Array(h.data.v.buffer,h.data.v.byteOffset,h.data.v.byteLength>>1),I=h.data.i;for(const K of h.kinds){let m=0;for(let i=K.first;i<K.first+K.n;i++){const o=(I?I[i]:i)*(st>>1);m=max(m,v[o]*v[o]+v[o+1]*v[o+1]+v[o+2]*v[o+2])}K.r=sqrt(m)/32767*k}};
function drawFlora(p,VP,all,low){if(!FL.vao)return;const D=FL.data,runs=[],K=FL.kinds,nk=K.length;let o=0;const near=all?FL.cells:(FN.length=0,FL.cells.forEach(c=>{if(vb&&!bit(VS.fo+c.v)||!seen(c.lo,c.hi))return;c.d=hypot(max(c.lo[0]-camP[0],0,camP[0]-c.hi[0]),max(c.lo[2]-camP[2],0,camP[2]-c.hi[2]));c.w=hypot(c.hi[0]-c.lo[0],c.hi[2]-c.lo[2]);c.in=whole(c.lo,c.hi);FN.push(c)}),FN);
 const add2=(sh,k,d0,d1)=>{const R=max(K[k].r,K[sh].r)*1.15+.1;for(const c of near){const a=c.k[k];if(!a)continue;if(all){D.set(a,o);o+=a.length}else o=pick2(D,o,a,c,R,d0,d1)}};
 const run=(shape,fn,far)=>{const st=o;fn();if(o>st)runs.push([K[shape],st,(o-st)/16,far])};
 if(all){for(let k=0;k<nk;k++)if(/^(tree|shrub|fern|hang)/.test(K[k].name))run(k<0?0:/^(shrub|fern)/.test(K[k].name)&&Qy.far<1?K[k].lod:k,()=>add2(k,k),0)}
 else for(let k=0;k<nk;k++){const f=K[k].far*Qy.far*lod()*(low?.6:1),l=K[k].lod,nr=low?0:K[k].near*Qy.near*lod();if(low&&!/^(tree|shrub|ivy)/.test(K[k].name))continue;if(l<0)run(k,()=>add2(k,k,0,f),f);else{if(nr>0)run(k,()=>add2(k,k,0,nr),0);const f2=K[l].far*Qy.far;run(l,()=>add2(l,k,nr,f2),f2)}}
 if(!o)return;use(p);gl.uniformMatrix4fv(p.uVP,false,VP);bindT(8,T.fc);bindT(9,T.fa);gl.bindVertexArray(FL.vao);gl.bindBuffer(gl.ARRAY_BUFFER,FL.buf);gl.bufferData(gl.ARRAY_BUFFER,D.subarray(0,o),gl.STREAM_DRAW);for(const[k,st,n,far]of runs){for(let i=0;i<4;i++)gl.vertexAttribPointer(4+i,4,gl.FLOAT,false,64,st*4+i*16);gl.uniform4f(p.uFar,far,all?0:.055,0,0);gl.drawElementsInstanced(gl.TRIANGLES,k.n,gl.UNSIGNED_INT,k.first*4,n);stats.draws++;stats.tris+=k.n/3*n}}
let WC=[];const DB={kinds:[],cells:[],buf:null,data:null,vao:null};
function debris(h){DB.kinds=h.kinds;reach(h,12,4);const vb=gl.createBuffer();DB.buf=gl.createBuffer();DB.vao=gl.createVertexArray();gl.bindVertexArray(DB.vao);gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,h.data.v,gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.SHORT,true,12,0);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,4,gl.BYTE,true,12,8);for(let i=4;i<8;i++){gl.enableVertexAttribArray(i);gl.vertexAttribDivisor(i,1)}gl.bindVertexArray(null)}
function litter(w,lightAt){const f=w.data.f,n=w.data.n,cells=new Map(),lc=new Map(),big={};let keep=0;for(let i=0;i<w.n;i++){const kd=n[i*8+3],K=DB.kinds[kd];if(Qy.plants<1&&/^(gravel|glass|brick|plank|bars)/.test(K.name)&&((i*7919)%1000)/1000>Qy.plants)continue;keep++;const x=f[i*4],y=f[i*4+1],z=f[i*4+2],s=f[i*4+3],k=(x+64>>3)+','+(z+64>>3);let c=cells.get(k);if(!c)cells.set(k,c={v:(x+64>>3)+(z+64>>3)*16,lo:[1e9,1e9,1e9],hi:[-1e9,-1e9,-1e9],k:DB.kinds.map(()=>null)});
  const u=V3.nrm([n[i*8]/127,n[i*8+1]/127,n[i*8+2]/127]),ya=n[i*8+5]/127*PI,r=V3.nrm(V3.cross(u,abs(u[2])>.9?[1,0,0]:[0,0,1])),t=V3.cross(r,u),co=cos(ya),si=sin(ya),X=V3.add(V3.mul(r,co),V3.mul(t,si)),Z=V3.add(V3.mul(r,-si),V3.mul(t,co));const q=[round(x),round(y),round(z)].join();let l=lc.get(q);if(!l)lc.set(q,l=lightAt([x,y+.45,z]));
  const rec=[X[0]*s,u[0]*s,Z[0]*s,x,X[1]*s,u[1]*s,Z[1]*s,y,X[2]*s,u[2]*s,Z[2]*s,z,l[0],l[1],l[2],n[i*8+4]/254+.5];(c.k[kd]||(c.k[kd]=[])).push(...rec);if(/^(slab|hull|beam|sheet)/.test(K.name)||/^chunk/.test(K.name)&&s>.2||/^mason/.test(K.name)&&s>1)(big[kd]||(big[kd]=[])).push(...rec);[x,y,z].forEach((v,j)=>{c.lo[j]=min(c.lo[j],v-2);c.hi[j]=max(c.hi[j],v+2)})}
 DB.cells=[...cells.values()];for(const c of DB.cells)c.k=c.k.map(a=>a?new Float32Array(a):null);DB.data=new Float32Array(16*keep);DB.big={k:DB.kinds.map((_,i)=>big[i]?new Float32Array(big[i]):null)};return keep}
function drawDebris(p,VP,all){if(!DB.vao||!DB.data)return;const D=DB.data,K=DB.kinds,runs=[];let o=0;const near=all?[DB.big]:(DN.length=0,DB.cells.forEach(c=>{if(vb&&!bit(VS.go+c.v)||!seen(c.lo,c.hi))return;c.d=hypot(max(c.lo[0]-camP[0],0,camP[0]-c.hi[0]),max(c.lo[2]-camP[2],0,camP[2]-c.hi[2]));c.w=hypot(c.hi[0]-c.lo[0],c.hi[2]-c.lo[2]);c.in=whole(c.lo,c.hi);DN.push(c)}),DN);
 const run=(sh,k,d0,d1,far=0)=>{const st=o,R=max(K[k].r,K[sh].r)+.05;for(const c of near){const a=c.k[k];if(!a)continue;if(all){D.set(a,o);o+=a.length}else o=pick2(D,o,a,c,R,d0,d1)}if(o>st)runs.push([K[sh],st,(o-st)/16,far])};
 if(all)for(let k=0;k<K.length;k++)run(K[k].lod<0?k:K[k].lod,k);
 else for(let k=0;k<K.length;k++){const f=K[k].far*Qy.far*lod(),l=K[k].lod,nr=K[k].near*Qy.near*lod();if(l<0)run(k,k,0,f,f);else{run(k,k,0,nr);run(l,k,nr,f,f)}}
 if(!o)return;use(p);gl.uniformMatrix4fv(p.uVP,false,VP);if(!all)common(p,nearest(camP));gl.bindVertexArray(DB.vao);gl.bindBuffer(gl.ARRAY_BUFFER,DB.buf);gl.bufferData(gl.ARRAY_BUFFER,D.subarray(0,o),gl.STREAM_DRAW);for(const[k,st,n,far]of runs){for(let i=0;i<4;i++)gl.vertexAttribPointer(4+i,4,gl.FLOAT,false,64,st*4+i*16);gl.uniform4f(p.uFar,far,0,0,0);gl.drawArraysInstanced(gl.TRIANGLES,k.first,k.n,n);stats.draws++;stats.tris+=k.n/3*n}}
// ---- frame data
const planes=new Float32Array(24);
function cull(m){for(let i=0;i<6;i++){const s=i%2?-1:1,r=i>>1;for(let k=0;k<4;k++)planes[i*4+k]=m[k*4+3]+s*m[k*4+r];NL[i]=hypot(planes[i*4],planes[i*4+1],planes[i*4+2])}}
function seen(lo,hi){for(let i=0;i<6;i++){const a=planes[i*4],b=planes[i*4+1],c=planes[i*4+2];if(a*(a>0?hi[0]:lo[0])+b*(b>0?hi[1]:lo[1])+c*(c>0?hi[2]:lo[2])+planes[i*4+3]<0)return false}return true}
const Z32=new Float32Array(32);const NL=new Float32Array(6);function ballSeen(x,y,z,r){for(let i=0;i<6;i++){const a=planes[i*4],b=planes[i*4+1],c=planes[i*4+2];if(a*x+b*y+c*z+planes[i*4+3]<-r*NL[i])return false}return true}
// worked out ahead of time: one bit per piece of the city for every 2.5 m of street. no answer means: draw it
let VS=null,vb=null,vo=0;const blind=()=>{VS=vb=null};const bit=q=>!vb||q<0||(vb[vo+(q>>5)]>>>(q&31)&1)===1;
function sight(h){VS=vb=null;const at=(l,k,o)=>{const m=new Map(k.map((x,i)=>[x,i+o]));for(const c of l)c.v=m.has(c.k)?m.get(c.k):-1};if(!h){for(const l of[T.world,T.back])if(l)for(const c of l.chunks)c.v=-1;return}at(T.world.chunks,h.wk,0);at(T.back.chunks,Qy.tex>1024?h.bk:[],h.wk.length);const o=h.wk.length+h.bk.length;VS={...h,fo:o,go:o+384,ao:o+768}}
function look(p){vb=null;if(!VS||VS.off)return;const i=floor((p[0]-VS.x0)/VS.s),j=floor((p[2]-VS.z0)/VS.s);if(i<0||j<0||i>=VS.nx||j>=VS.nz)return;const c=VS.data.id[j*VS.nx+i];if(c<0||p[1]*500>VS.data.top[c]||p[1]*500<VS.data.top[c]-2700)return;vb=VS.data.set;vo=c*VS.words}
// can anyone standing here be seen
const bodySeen=(i)=>{if(!vb||(i.r||1.6)>1.6||i.fly)return true;const x=floor((i.at[0]+24)/2),z=floor((i.at[2]+10)/2);return x<0||z<0||x>=24||z>=59||bit(VS.ao+z*24+x)};
let md;const MC=new Int32Array(1024),MO=new Int32Array(1024);
// many pieces, one call, where the browser can
function pieces(l,n){if(!n)return;if(md===undefined)md=gl.getExtension('WEBGL_multi_draw');if(md&&md.multiDrawElementsWEBGL&&n>1){for(let i=0;i<n;i++){MC[i]=l[i].n;MO[i]=l[i].first*4;stats.tris+=l[i].n/3}md.multiDrawElementsWEBGL(gl.TRIANGLES,MC,0,gl.UNSIGNED_INT,MO,0,n);stats.draws++}else for(let i=0;i<n;i++){gl.drawElements(gl.TRIANGLES,l[i].n,gl.UNSIGNED_INT,l[i].first*4);stats.draws++;stats.tris+=l[i].n/3}}
const away=c=>{const x=max(c.lo[0]-camP[0],0,camP[0]-c.hi[0]),y=max(c.lo[1]-camP[1],0,camP[1]-c.hi[1]),z=max(c.lo[2]-camP[2],0,camP[2]-c.hi[2]);return x*x+y*y+z*z};
const LST=[];
let SMx=M4.ortho(-1,1,-1,1,-1,1),DMx=SMx,VPx,camP=[0,0,0],lights=[];
function sunBox(lo,hi,size){const z=V3.mul(env.sun,-1),x=V3.nrm(V3.cross([0,1,0],env.sun)),y=V3.cross(env.sun,x);let a=[1e9,1e9,1e9],b=[-1e9,-1e9,-1e9];for(let i=0;i<8;i++){const p=[i&1?hi[0]:lo[0],i&2?hi[1]:lo[1],i&4?hi[2]:lo[2]],q=[V3.dot(p,x),V3.dot(p,y),V3.dot(p,env.sun)];for(let k=0;k<3;k++){a[k]=min(a[k],q[k]);b[k]=max(b[k],q[k])}}void z;const v=new Float32Array([x[0],y[0],env.sun[0],0,x[1],y[1],env.sun[1],0,x[2],y[2],env.sun[2],0,0,0,0,1]);void size;return M4.mul(M4.ortho(a[0],b[0],a[1],b[1],-b[2]-2,-a[2]+2),v)}
function upload(VP,cam,fwd,clipY){F.set(VP,0);F.set(SMx,16);F.set(DMx,32);const s=(i,a,b,c,d)=>{F[48+i*4]=a;F[49+i*4]=b;F[50+i*4]=c;F[51+i*4]=d};s(0,...cam,0);s(1,...env.sun,1/(view.zoom||1));s(2,...env.sunC,0);s(3,...env.fog,0);s(4,env.fogD*(1-.45*(view.scoped||0)),env.fogH,env.fogY,clipY??env.water);s(5,...env.sunFog,0);const n=min(lights.length,Qy.lights);const fi=env.fires||[],nf=min(fi.length,Qy.fires||0);for(let i=0;i<2;i++)s(21+i,...(i<nf?fi[i]:[0,-99,0,1]));s(6,n,view.time,nf,env.glow||0);s(7,env.expo,1,env.amb,Math.log2(Qy.cube)-1.6);s(8,...fwd,env.rain||0);for(let i=0;i<6;i++){const l=lights[i];if(l){s(9+i,...l.p,l.r);s(15+i,...l.c,l.df??1)}else{s(9+i,0,-99,0,.01);s(15+i,0,0,0,0)}}gl.bindBuffer(gl.UNIFORM_BUFFER,frame);gl.bufferSubData(gl.UNIFORM_BUFFER,0,F)}
function common(p,pr){gl.uniform4fv(p.uBox,pr?pr.box:NOBOX);bindT(7,pr?pr.t:T.env0,gl.TEXTURE_CUBE_MAP)}const NOBOX=new Float32Array(8);
const nearest=p=>{let b=null,d=1e9;for(const q of env.probes){const e=(q.p[0]-p[0])**2+(q.p[2]-p[2])**2+((q.p[1]-p[1])*1.4)**2;if(e<d){d=e;b=q}}return b};
const Z16=new Float32Array(16);
function drawWorld(p,cubeOf){if(!T.world)return;use(p);if(p.uRc!==undefined){bindT(15,T.rip||grey());gl.uniform4f(p.uRc,...(env.ripAt||[0,0,16,0]))}if(p.uPool!==undefined)bindT(9,T.flow||grey());const w=T.world;gl.bindVertexArray(w.vao);let n=0;if(p.uPV!==undefined){bindT(8,fbo.main.t);bindT(10,fbo.main.d);gl.uniformMatrix4fv(p.uPV,false,env.oldVP||Z16)}const near=p===P.worldC&&Qy.far<1;for(const c of w.chunks){if(!bit(c.v)||!seen(c.lo,c.hi))continue;c.d=away(c);if(near&&c.d>576)continue;c.q=p.uEnv===undefined?null:cubeOf===undefined?(c.probe||(c.probe=nearest([(c.lo[0]+c.hi[0])/2,2,(c.lo[2]+c.hi[2])/2]))):cubeOf;LST[n++]=c}
 LST.length=n;if(!n)return;
 // near before far, so what is hidden costs nothing; pieces that share a mirror go out together
 LST.sort((a,b)=>a.d-b.d);if(p.uEnv===undefined){pieces(LST,n);return}const g=new Map();for(const c of LST){let l=g.get(c.q);if(!l)g.set(c.q,l=[]);l.push(c)}for(const[e,l]of g){common(p,e);pieces(l,l.length)}}
function worldTextures(){bindT(0,T.alb,gl.TEXTURE_2D_ARRAY);bindT(1,T.rel,gl.TEXTURE_2D_ARRAY);bindT(2,T.lm||white);bindT(3,T.ld||white);bindT(4,T.grain);bindT(13,T.wear||white);bindT(14,T.skin||white);bindT(5,T.sh.t);bindT(6,T.dy.t);raws()}
// the same shadow pictures once more, read as plain depth
let RAW=null;function raws(on=true){if(Qy.taps<2)return;if(!RAW){RAW=gl.createSampler();for(const[k,v]of[[gl.TEXTURE_COMPARE_MODE,gl.NONE],[gl.TEXTURE_MIN_FILTER,gl.NEAREST],[gl.TEXTURE_MAG_FILTER,gl.NEAREST],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.samplerParameteri(RAW,k,v)}gl.bindSampler(11,on?RAW:null);gl.bindSampler(12,on?RAW:null);bindT(11,on?T.sh.t:null);bindT(12,on?T.dy.t:null)}
const BN=new Float32Array(28*12);
// item: {m: model, b: [3x4 matrices] or one, sh: Float32Array(12), tint, glow, fx, probe}
function drawModel(p,it,VP){const m=it.m;use(p);const b=it.b;let k=0;if(b.length===12&&typeof b[0]==='number'){BN.set(b,0);k=1}else for(;k<b.length;k++)BN.set(b[k],k*12);if(k<(m.joints?m.joints.length:1))for(let i=k;i<m.joints.length;i++)BN.set(b.length===12&&typeof b[0]==='number'?b:b[0],i*12),k=i+1;
 gl.uniform4fv(p.uBn,BN.subarray(0,k*12));gl.uniform1f(p.uSc,m.scale);gl.uniformMatrix4fv(p.uVP,false,VP);if(p.uC!==undefined){bindT(8,m.c);bindT(9,m.nm);bindT(10,m.m);gl.uniform3fv(p.uSH,it.sh||SH0);gl.uniform4fv(p.uTint,it.tint||ONE);gl.uniform4fv(p.uGlow,it.glow||GL0);gl.uniform4fv(p.uFx,it.fx||ZERO);if(p.uWet)gl.uniform1f(p.uWet,view.wet||0);if(p.uTube)gl.uniform4fv(p.uTube,it.lens?[it.lens*H*.5,W,H,-1]:it.tube||SH0.zero||(SH0.zero=new Float32Array(4)));if(p.uK)gl.uniform4f(p.uK,it.k||4.2,it.coat||0,it.shell||0,it.sight||0);if(p.uWd)gl.uniform4fv(p.uWd,it.wd||NOWD);if(p.uEnv!==undefined)common(p,it.probe||nearest(it.at||M34.pos(b.length===12&&typeof b[0]==='number'?b:b[0])))}
 gl.bindVertexArray(m.vao);gl.drawElements(gl.TRIANGLES,m.n,m.it,0);stats.draws++;stats.tris+=m.n/3}
// two or more of one kind are drawn together: each has its own row of bones, light, glow and wounds in a picture
const NOWD=new Float32Array(12),IW=93,IR=48,ID=new Float32Array(IW*IR*4);let iTex=null,iRow=0;
function rowOf(it){if(it.row!==undefined&&it.row>=0)return it.row;if(iRow>=IR)return -1;const y=iRow++,o=y*IW*4,b=it.b;if(b.length===12&&typeof b[0]==='number'){const n=it.m.joints?max(1,it.m.joints.length):1;for(let i=0;i<n;i++)ID.set(b,o+i*12)}else{let k=0;for(;k<b.length;k++)ID.set(b[k],o+k*12);for(const n=it.m.joints?it.m.joints.length:1;k<n;k++)ID.set(b[0],o+k*12)}const s=it.sh||SH0,g=it.glow||GL0,f=it.fx||ZERO;let a=o+84*4;for(let i=0;i<12;i++)ID[a+i]=s[i];for(let i=0;i<4;i++){ID[a+12+i]=g[i];ID[a+16+i]=f[i]}ID[a+20]=it.k||4.2;ID[a+21]=it.coat||0;ID[a+22]=it.shell||0;ID[a+23]=it.sight||0;ID.set(it.wd||NOWD,a+24);return it.row=y}
function sendRows(items){iRow=0;const n=new Map();for(const i of items){i.row=-1;n.set(i.m,(n.get(i.m)||0)+1)}const g=new Map();for(const i of items)if(n.get(i.m)>1&&!i.tint&&!(i.b.length===12&&typeof i.b[0]==='number'&&i.m.joints&&i.m.joints.length>28)){let l=g.get(i.m);if(!l)g.set(i.m,l=[]);l.push(i)}for(const l of g.values())for(const i of l)rowOf(i);
 if(!iTex){iTex=gl.createTexture();gl.activeTexture(gl.TEXTURE0+15);gl.bindTexture(gl.TEXTURE_2D,iTex);gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA32F,IW,IR);for(const k of[gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST)}
 if(iRow){gl.activeTexture(gl.TEXTURE0+15);gl.bindTexture(gl.TEXTURE_2D,iTex);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,IW,iRow,gl.RGBA,gl.FLOAT,ID.subarray(0,iRow*IW*4))}}
// draws a list of figures; runs of one kind with rows next to each other and the same mirror go out as one
function drawMany(p,pi,l,VP){for(let i=0;i<l.length;){const a=l[i];let n=1;if(a.row>=0){const e=p.uEnv!==undefined?a.probe||nearest(a.at||M34.pos(a.b[0].length?a.b[0]:a.b)):null;while(i+n<l.length){const b=l[i+n];if(b.m!==a.m||b.row!==a.row+n)break;if(e&&(b.probe||nearest(b.at||M34.pos(b.b[0].length?b.b[0]:b.b)))!==e)break;n++}
  if(n>1){const m=a.m;use(pi);gl.uniform1f(pi.uSc,m.scale);gl.uniform1i(pi.uFirst,a.row);gl.uniformMatrix4fv(pi.uVP,false,VP);if(pi.uC!==undefined){bindT(8,m.c);bindT(9,m.nm);bindT(10,m.m);if(pi.uEnv!==undefined)common(pi,e)}bindT(15,iTex);gl.bindVertexArray(m.vao);gl.drawElementsInstanced(gl.TRIANGLES,m.n,m.it,0,n);stats.draws++;stats.tris+=m.n/3*n;i+=n;continue}}
 drawModel(p,a,VP);i++}}
const byRow=(a,b)=>a.row-b.row;
const SH0=new Float32Array([.3,.3,.33,0,0,0,.12,.12,.14,0,0,0]),ONE=new Float32Array([1,1,1,0]),GL0=new Float32Array([1,1,1,4]),ZERO=new Float32Array([0,0,0,1]);
function sunShadow(items){SMx=sunBox(...env.shadowBox);gl.bindFramebuffer(gl.FRAMEBUFFER,T.sh.b);gl.viewport(0,0,Qy.sm,Qy.sm);gl.clearDepth(1);gl.depthMask(true);gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LESS);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.5,3);gl.disable(gl.CULL_FACE);if(T.world){use(P.depth);gl.uniformMatrix4fv(P.depth.uVP,false,SMx);gl.bindVertexArray(T.world.vao);gl.drawElements(gl.TRIANGLES,T.world.n,gl.UNSIGNED_INT,0);if(T.world.sv){gl.bindVertexArray(T.world.sv);gl.drawElements(gl.TRIANGLES,T.world.sn,gl.UNSIGNED_INT,0)}}for(const i of items)drawModel(P.mdepth,i,SMx);if(FL.vao)drawFlora(P.floraD,SMx,true);drawDebris(P.debD,SMx,true);gl.disable(gl.POLYGON_OFFSET_FILL)}
// ---- mirrors of the surroundings, captured where the level says
const FACES=[[[1,0,0],[0,-1,0]],[[-1,0,0],[0,-1,0]],[[0,1,0],[0,0,1]],[[0,-1,0],[0,0,-1]],[[0,0,1],[0,-1,0]],[[0,0,-1],[0,-1,0]]];
// a rough surface sees a wide cone of its surroundings: each smaller picture holds the light a surface of that roughness would gather, averaged as real light
const softFS=`in vec2 q;out vec4 o;uniform samplerCube uEnv;uniform vec4 uF;uniform vec3 uZ,uY;${COMMON}
void main(){vec2 p=q*2.-1.;vec3 X=cross(uZ,uY),n=normalize(uZ+X*p.x+uY*p.y);if(uF.x<.001){o=vec4(textureLod(uEnv,n,0.).rgb,1.);return;}
 float a=uF.x*uF.x,w=0.;vec3 t=normalize(abs(n.y)>.9?cross(n,vec3(1.,0.,0.)):cross(n,vec3(0.,1.,0.))),b=cross(n,t),c=vec3(0.);
 for(int i=0;i<48;i++){float u=(float(i)+.5)/48.,f=float(i)*2.39996,ch=sqrt((1.-u)/(1.+(a*a-1.)*u)),sh=sqrt(1.-ch*ch);vec3 h=t*(cos(f)*sh)+b*(sin(f)*sh)+n*ch,l=2.*ch*h-n;float nl=dot(n,l);if(nl<=0.)continue;float d=(ch*ch*(a*a-1.)+1.);float pdf=a*a/(3.14159*d*d)*.25,lod=max(.5*log2(uF.y*uF.y*6./(48.*pdf*12.566))+.6,0.);c+=min(dec(textureLod(uEnv,l,lod).rgb),vec3(24.))*nl;w+=nl;}
 o=vec4(enc(c/max(w,.001)),1.);}`;
function soften(src,S,n){const p=P.soft||(P.soft=prog(fullVS,softFS)),t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+7);gl.bindTexture(gl.TEXTURE_CUBE_MAP,t);gl.texStorage2D(gl.TEXTURE_CUBE_MAP,n,gl.RGBA8,S,S);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_CUBE_MAP,k,v);
 gl.bindTexture(gl.TEXTURE_CUBE_MAP,src);const b=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,b);use(p);gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);gl.bindVertexArray(quadVAO);const top=Math.log2(S)-1.5;
 for(let m=0;m<n;m++){const w=Math.max(1,S>>m),r=Math.min(1,m/top);gl.viewport(0,0,w,w);gl.uniform4f(p.uF,r*r,S,0,0);for(let f=0;f<6;f++){const[z,u]=FACES[f];gl.uniform3fv(p.uZ,z);gl.uniform3fv(p.uY,u);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_CUBE_MAP_POSITIVE_X+f,t,m);gl.drawArrays(gl.TRIANGLES,0,3)}}
 gl.deleteFramebuffer(b);gl.enable(gl.DEPTH_TEST);gl.bindTexture(gl.TEXTURE_CUBE_MAP,t);return t}
function capture(p,items,box){const S=Qy.cube,n=levels(S,S),t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+7);gl.bindTexture(gl.TEXTURE_CUBE_MAP,t);gl.texStorage2D(gl.TEXTURE_CUBE_MAP,n,gl.RGBA8,S,S);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_CUBE_MAP,k,v);gl.bindTexture(gl.TEXTURE_CUBE_MAP,T.env0||t);
 const b=gl.createFramebuffer(),rd=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,rd);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,S,S);const pr=M4.persp(PI/2,1,.1,400);
 for(let f=0;f<6;f++){const[z,u]=FACES[f];const r=V3.cross(z,u),vw=new Float32Array([r[0],u[0],-z[0],0,r[1],u[1],-z[1],0,r[2],u[2],-z[2],0,-V3.dot(r,p),-V3.dot(u,p),V3.dot(z,p),1]),VP=M4.mul(pr,vw);gl.bindFramebuffer(gl.FRAMEBUFFER,b);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_CUBE_MAP_POSITIVE_X+f,t,0);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,rd);gl.viewport(0,0,S,S);gl.depthMask(true);gl.clear(gl.DEPTH_BUFFER_BIT|gl.COLOR_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.depthFunc(gl.LESS);
  const keep=lights;lights=[];upload(VP,p,z);lights=keep;cull(VP);vb=null;camP=p;worldTextures();gl.activeTexture(gl.TEXTURE0+7);gl.bindTexture(gl.TEXTURE_CUBE_MAP,T.black);drawWorld(P.worldL,null);drawBack(P.back);for(const i of items)drawModel(P.modelL,i,VP);sky(VP,5)}
 gl.deleteFramebuffer(b);gl.deleteRenderbuffer(rd);gl.activeTexture(gl.TEXTURE0+7);gl.bindTexture(gl.TEXTURE_CUBE_MAP,t);gl.generateMipmap(gl.TEXTURE_CUBE_MAP);const t2=soften(t,S,n);gl.deleteTexture(t);return{t:t2,p,box:new Float32Array(box?[...box[0],1,...box[1],p[1]]:8)}}
// k: what mirrors see. the picture of the sky is painted dark for the mood, but the light it sheds is several times stronger, so mirrors get that. the sun itself is left out there: it already shines on everything as a lamp
function sky(VP,k=1){use(P.sky);gl.uniform1f(P.sky.uSkyK,k);gl.uniformMatrix4fv(P.sky.uInv,false,M4.inv(VP));gl.depthFunc(gl.LEQUAL);gl.depthMask(false);gl.bindVertexArray(quadVAO);raws(false);bindT(11,T.sky);gl.drawArrays(gl.TRIANGLES,0,3);raws();gl.depthMask(true);gl.depthFunc(gl.LESS)}
function dropProbes(){for(const p of env.probes)p.t&&gl.deleteTexture(p.t);env.probes.length=0}
function blackCube(){const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+7);gl.bindTexture(gl.TEXTURE_CUBE_MAP,t);gl.texStorage2D(gl.TEXTURE_CUBE_MAP,1,gl.RGBA8,1,1);for(let f=0;f<6;f++)gl.texSubImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X+f,0,0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([60,60,66,255]));gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl.TEXTURE_MIN_FILTER,gl.LINEAR);return t}
// ---- one frame. scene: {items (cast and drawn), near (held in the hands), lights, soft(fn that draws particles)}
function draw(sc){if(!ready)return;if(!((view.scoped||0)>.7)){paint(sc);return}
 const R=min(cv.width,round(cv.height*.88*1.02))&~1,s=max(16,min(round(R*(Qy.scope||1)),round(sqrt(Qy.maxPx)*1.04*max(RK,.72)))&~1);if(!fboS||fboS.main.w!==s){free(fboS);fboS=make(s,s)}const f=fbo,w=W,h=H,v=view.fov;fbo=fboS;W=H=s;ring=R;view.fov=2*Math.atan(tan(v/2)*R/cv.height);try{paint(sc)}finally{fbo=f;W=w;H=h;ring=0;view.fov=v}}
function paint(sc){stats.draws=stats.tris=0;lights=sc.lights||[];const c=view.cam,as=W/H;camP=M34.pos(c);const fwd=M34.col(c,2),V=M4.view(c),pr=M4.persp(view.fov,as,view.near,view.far),VP=VPx=M4.mul(pr,V);
 gl.disable(gl.BLEND);gl.colorMask(true,true,true,true);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LESS);gl.depthMask(true);gl.clearDepth(1);
 // shadows of what moves, in a box that follows the eye
 {const R=sc.shadowR||17,f=sc.focus>R*1.3?V3.mad(camP,fwd,sc.focus):V3.mad(camP,[fwd[0],0,fwd[2]],R*.62);const q=2*R*1.35/Qy.dm*4;const o=f.map(v=>round(v/q)*q);o[1]=sc.focus>R*1.3?f[1]-1:camP[1]-1;DMx=sunBox([o[0]-R,o[1]-4,o[2]-R],[o[0]+R,o[1]+7,o[2]+R]);gl.activeTexture(gl.TEXTURE0+6);gl.bindTexture(gl.TEXTURE_2D,null);raws(false);gl.bindFramebuffer(gl.FRAMEBUFFER,T.dy.b);gl.viewport(0,0,Qy.dm,Qy.dm);gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.2,2);gl.disable(gl.CULL_FACE);sendRows(sc.items);look(camP);const ls=[],sn=env.sun,sl=min(9,4/max(.2,sn[1]));cull(DMx);for(const i of sc.items){if(i.noCast)continue;if(!i.at){i.at=M34.pos(i.b[0].length?i.b[0]:i.b)}const r=i.r||1.6;i.ca=seen([i.at[0]-r,i.at[1]-r,i.at[2]-r],[i.at[0]+r,i.at[1]+r*1.4,i.at[2]+r])}cull(VP);for(const i of sc.items){if(i.noCast||!i.ca)continue;const r=i.r||1.6,a=i.at,bx=a[0]-sn[0]*sl,bz=a[2]-sn[2]*sl;if(seen([min(a[0],bx)-r,a[1]-r-4,min(a[2],bz)-r],[max(a[0],bx)+r,a[1]+r*1.4,max(a[2],bz)+r]))ls.push(i)}ls.sort(byRow);drawMany(P.mdepth,P.mdepthI,ls,DMx);if(sc.cast)for(const i of sc.cast)drawModel(P.mdepth,i,DMx);if(sc.solid)sc.solid(gl,DMx,1);gl.disable(gl.POLYGON_OFFSET_FILL)}
 worldTextures();
 const drawItems=(p,pi,VP2,far)=>{const l=[];for(const i of sc.items){if(i.hide)continue;const a=i.at||(i.at=M34.pos(i.b[0].length?i.b[0]:i.b)),r=i.r||1.6;if(!bodySeen(i)||!seen([a[0]-r,a[1]-r,a[2]-r],[a[0]+r,a[1]+r*1.4,a[2]+r]))continue;if(far&&V3.dist(a,camP)>far)continue;l.push(i)}l.sort(byRow);drawMany(p,pi,l,VP2)};
 // what the water shows
 let mir=false;cull(VP);if(Qy.mirror&&T.world&&T.world.wn&&camP[1]>env.water&&WC.some(c=>seen(c.lo,c.hi)&&hypot(max(c.lo[0]-camP[0],0,camP[0]-c.hi[0]),max(c.lo[2]-camP[2],0,camP[2]-c.hi[2]))<60)){const y=env.water,m=new Float32Array([1,0,0,0, 0,-1,0,0, 0,0,1,0, 0,2*y,0,1]),VM=M4.mul(VP,m),cm=[camP[0],2*y-camP[1],camP[2]];gl.bindFramebuffer(gl.FRAMEBUFFER,fbo.mir.b);gl.viewport(0,0,fbo.mir.w,fbo.mir.h);gl.clear(gl.DEPTH_BUFFER_BIT|gl.COLOR_BUFFER_BIT);
  // positions stay true; the camera is flipped, so shading must see the true eye below the water
  upload(VM,cm,[fwd[0],-fwd[1],fwd[2]]);cull(VM);const keep=vb;vb=null;gl.disable(gl.CULL_FACE);drawWorld(P.worldC,null);drawBack(P.backC);if(Qy.far>=1)drawFlora(P.floraC,VM,false,true);drawItems(P.modelC,P.modelCI,VM,26);if(sc.selfItem)drawModel(P.modelC,sc.selfItem,VM);if(sc.solid)sc.solid(gl,VM,2);sky(VM);vb=keep;mir=true}
 upload(VP,camP,fwd);cull(VP);
 gl.bindFramebuffer(gl.FRAMEBUFFER,Qy.ms?fbo.ms.b:fbo.main.b);gl.viewport(0,0,W,H);gl.clearColor(0,0,0,1);gl.clear(gl.DEPTH_BUFFER_BIT|gl.COLOR_BUFFER_BIT);gl.disable(gl.CULL_FACE);
 if(sc.near&&sc.near.length){ // hands and gun first: they hide the most
  const pn=M4.persp(view.nearFov||view.fov,as,.012,30),VN=M4.mul(pn,V);gl.depthRange(0,.06);for(const i of sc.near)drawModel(P.near,i,VN);gl.depthRange(0,1)}
 drawItems(P.model,P.modelI,VP);drawWorld(P.world);drawDebris(P.deb,VP);if(sc.solid)sc.solid(gl,VP);if(Qy.ms)gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);drawFlora(P.flora,VP);if(Qy.ms)gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);drawBack(P.back);sky(VP);if(sc.marks)sc.marks(gl,VP);
 if(T.world&&T.world.wn){gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);const p=use(P.water);common(p,nearest(camP));bindT(10,mir?fbo.mir.t:white);bindT(2,T.rip||grey());bindT(3,T.flow||grey());gl.uniform4f(p.uWc,...(env.ripAt||[0,0,16,0]));gl.uniform4f(p.uWf,-24,-12,1/48,1/124);gl.uniform4fv(p.uCv,sc.stones?sc.stones(camP):Z32);gl.uniform1f(p.uMirOn,mir?1:0);gl.uniform4f(p.uVpx,W,H,1/W,1/H);gl.bindVertexArray(T.world.wv);gl.drawElements(gl.TRIANGLES,T.world.wn,gl.UNSIGNED_INT,0);gl.depthMask(true);gl.disable(gl.BLEND)}
 if(sc.soft)sc.soft(gl,VP,c);
 if(Qy.ms){gl.bindFramebuffer(gl.READ_FRAMEBUFFER,fbo.ms.b);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,fbo.main.b);gl.blitFramebuffer(0,0,W,H,0,0,W,H,gl.COLOR_BUFFER_BIT|(Qy.rays?gl.DEPTH_BUFFER_BIT:0),gl.NEAREST);gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER,[gl.COLOR_ATTACHMENT0,gl.DEPTH_ATTACHMENT])}
 post(VP)}
function pass(p,t,tx){gl.bindFramebuffer(gl.FRAMEBUFFER,t?t.b:null);if(!t&&ring){gl.viewport(0,0,cv.width,cv.height);gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT);gl.viewport((cv.width-ring)>>1,(cv.height-ring)>>1,ring,ring)}else gl.viewport(0,0,t?t.w:cv.width,t?t.h:cv.height);use(p);if(tx)bindT(14,tx);gl.drawArrays(gl.TRIANGLES,0,3)}
function post(VP){raws(false);gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.depthMask(false);gl.bindVertexArray(quadVAO);const m=fbo.main;
 if(Qy.rays){use(P.ray);bindT(13,m.d);bindT(5,T.sh.t);gl.uniformMatrix4fv(P.ray.uInv,false,M4.inv(VP));pass(P.ray,fbo.ray)}
 let src=m;fbo.dn.forEach((t,i)=>{const p=use(i?P.down:P.down0);gl.uniform4f(p.uPx,(i?1:.5)/src.w*(i?1:2),(i?1:.5)/src.h*(i?1:2),0,0);pass(p,t,src.t);src=t});
 for(let i=fbo.up.length-1;i>=0;i--){const p=use(P.up),d=fbo.up[i];gl.uniform4f(p.uPx,.5/src.w,.5/src.h,0,0);bindT(15,fbo.dn[i].t);pass(p,d,src.t);src=d}
 const p=use(P.post);bindT(15,src.t);bindT(4,T.grain);if(Qy.rays){bindT(12,fbo.ray.t);bindT(13,m.d)}gl.uniform4f(p.uPx,Qy.rays?1/fbo.ray.w*.5:1/W,Qy.rays?1/fbo.ray.h*.5:1/H,W/H,0);gl.uniform4f(p.uV,view.visor,view.breath,view.hurt,view.dirt);gl.uniform4f(p.uV2,view.flash,view.low,view.goo||0,view.gooS||0);if(p.uV3)gl.uniform4f(p.uV3,env.oldVP&&env.oldVP[3]*VP[3]+env.oldVP[7]*VP[7]+env.oldVP[11]*VP[11]>.93?view.blur||0:0,view.drops||0,view.streaks||0,view.sharp||0);if(p.uMV)gl.uniformMatrix4fv(p.uMV,false,env.oldVP?M4.mul(env.oldVP,M4.inv(VP)):Z16);pass(p,null,m.t);gl.depthMask(true);env.oldVP=VP.slice?VP.slice():new Float32Array(VP)}
return{built,cut(){env.oldVP=null},touch(){const b=new Uint8Array(4);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,b)},sight,look,ballSeen,get vis(){return VS},live,plant,debris,litter,dropProbes,init,resize,draw,backdrop,flora,LIT,head,seen,env,view,QUALITY,loadModel,model,world,capture,sunShadow,picture,stack,stats,prog:(a,b,o)=>prog(a,b,o),COMMON,T,use,bindT,blackCube,nearest,sunBox,get q(){return Qy},get gl(){return gl},get size(){return[W,H]},get VP(){return VPx}}
})();
