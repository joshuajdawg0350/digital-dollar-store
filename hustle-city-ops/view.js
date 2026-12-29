'use strict';
// Renderer. One forward pass into an off-screen picture, then glow, edge smoothing and scaling to the screen.
// Light: moon with real-time shadows, 300+ lamps and neon tubes baked with bounces and direction, live lights
// (muzzle flash, explosions, rockets) that cast shadows, and a helicopter searchlight with its own shadow map.
const Visual=(()=>{
const {actors,boxes,bases,panes,place,TAU,clamp,gunY,weapon,wrap}=Ops;
let gl,cv,ready=false,loading=null,A={},fbo={},U={},world,signs,glass,quadV,frameU,camera=null,tierNow=-1,lost=false;
const glLimits={scope:0,viewport:0};
const F=new Float32Array(136),stats={draws:0,tris:0};
const hooks={cast:[],solid:[],soft:[],prep:[],init:[],mirror:[]}; // crew.js and fx.js plug in here
const tierSet=[
 {name:'Battery',aniso:1,mirror:0,bloom:1,moonTaps:1,normal:0,dyn:1,sm:1024,dm:512,search:0,lights:2,spec:0},
 {name:'Medium',aniso:2,mirror:0,bloom:1,moonTaps:4,normal:1,dyn:1,sm:2048,dm:768,search:1,lights:3,spec:1},
 {name:'High',aniso:4,mirror:4,bloom:1,moonTaps:9,normal:1,dyn:4,sm:2048,dm:1024,search:1,lights:4,spec:1},
 {name:'Ultra',aniso:8,mirror:3,bloom:1,moonTaps:9,normal:1,dyn:4,sm:3072,dm:1536,search:1,lights:6,spec:1}];
let T=tierSet[2];
// ------------------------------------------------------------------ shader text
const FRAME=`layout(std140) uniform Frame{mat4 VP;mat4 SM;mat4 BM;vec4 cam;vec4 fwd;vec4 moon;vec4 moonC;vec4 fogC;vec4 beamP;vec4 beamD;vec4 beamC;vec4 misc;vec4 view;vec4 Lp[6];vec4 Lc[6];};
`;
const TONE=`
// Fitted ACES curve in linear light. Compress extreme chroma only in the shoulder.
vec3 tone(vec3 c){
 c=clamp(c*fwd.w,0.,64.);float peak=max(c.r,max(c.g,c.b));
 c=mix(c,vec3(dot(c,vec3(.2126,.7152,.0722))),.065*smoothstep(1.4,6.,peak));
 vec3 t=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);
 return pow(clamp(t,0.,1.),vec3(.454545));
}
vec3 haze(vec3 c,vec3 p){
 vec3 d=p-cam.xyz;float l=length(d);d/=max(l,.001);
 // Optical depth of an exponential atmosphere along the view ray.
 float a=max(cam.y,0.)*.115,b=max(p.y,0.)*.115,h=b-a;
 float rho=abs(h)<.01?exp(-.5*(a+b)):(exp(-a)-exp(-b))/h;
 float f=1.-exp(-max(l-1.5,0.)*fogC.w*(.30+.70*rho));
 float g=pow(max(dot(d,moon.xyz),0.),5.);
 // Let distant rooftop silhouettes recede into the same air as the panorama.
 f=1.-(1.-f)*exp(-.006*max(l-28.,0.)*smoothstep(3.,20.,p.y));
 vec3 k=fogC.rgb*(1.+1.4*g);
#if SEARCH
 // Finite scattering integral in the moving searchlight. Only march rays near its cone.
 if(beamP.w>0.&&l>2.){
  vec3 to=beamP.xyz+beamD.xyz*30.-cam.xyz;
  float mid=clamp(dot(to,d),0.,l),r=length(to-d*mid);
  if(r<12.){
   float start=max(0.,mid-11.),stepLen=(min(mid+11.,l)-start)/6.,sum=0.;
   for(int i=0;i<6;i++){
    vec3 q=cam.xyz+d*(start+(float(i)+.5)*stepLen)-beamP.xyz;
    float u=dot(q,beamD.xyz),w=max(u*.095,.05);
    sum+=(1.-smoothstep(.18,1.,length(q-beamD.xyz*u)/w))*smoothstep(6.,19.,u);
   }
   c+=beamC.rgb*beamP.w*sum*stepLen*.0045;
  }
 }
#endif
 return mix(c,k,min(f,.94));
}
`;
const LIGHT=`
uniform highp sampler2DShadow uSh,uShD,uShB;uniform highp sampler2D uPolar;
float ggx(float nh,float a){float a2=a*a,d=nh*nh*(a2-1.)+1.;return a2/(3.1416*d*d+1e-5);}
// Stable tent PCF. Each hardware-linear comparison averages four depth tests.
// Match the footprint in world units across static and dynamic casters.
float penumbra(highp sampler2DShadow mapD, vec3 q,float size){
#if MOONTAPS>1
 vec2 px=q.xy*size-.5,phase=fract(px),uv=(floor(px)+.5)/size;
#if MOONTAPS>4
 // A separable five-texel tent collapsed into three bilinear samples per axis.
 vec3 wx=vec3(4.-3.*phase.x,7.,1.+3.*phase.x);
 vec3 wy=vec3(4.-3.*phase.y,7.,1.+3.*phase.y);
 vec3 dx=vec3((3.-2.*phase.x)/wx.x-2.,(3.+phase.x)/7.,phase.x/wx.z+2.);
 vec3 dy=vec3((3.-2.*phase.y)/wy.x-2.,(3.+phase.y)/7.,phase.y/wy.z+2.);
 float s=0.;
 for(int i=0;i<3;i++)for(int j=0;j<3;j++)
  s+=wx[i]*wy[j]*texture(mapD,vec3(uv+vec2(dx[i],dy[j])/size,q.z));
 return s/144.;
#else
 vec2 a=3.-2.*phase,b=1.+2.*phase;
 vec2 l=uv+((2.-phase)/a-1.)/size,h=uv+(1.+phase/b)/size;
 return (a.x*a.y*texture(mapD,vec3(l,q.z))+b.x*a.y*texture(mapD,vec3(h.x,l.y,q.z))+
         a.x*b.y*texture(mapD,vec3(l.x,h.y,q.z))+b.x*b.y*texture(mapD,vec3(h,q.z)))/16.;
#endif
#else
 return texture(mapD,q);
#endif
}
float moonlit(vec3 p,vec3 n){
 float slope=1.-clamp(abs(dot(moon.xyz,n)),0.,1.);
 vec3 q=(SM*vec4(p,1.)).xyz*.5+.5;
 vec3 bias=(mat3(SM)*n)*(.5*68.*(.16+.86*slope));
 bias.z-=.105+.19*slope;
 if(any(lessThan(q,vec3(.003)))||any(greaterThan(q,vec3(.997))))return 1.;
 // Keep fine contact detail on moving bodies using the smaller kernel.
 vec3 sun=q+bias/float(SMSIZE);
 float s=penumbra(uSh,sun,float(SMSIZE));
#if MOONTAPS>4
 // Compare at two depths along the moon ray. Near contacts retain the fine tent.
 // The orthographic light volume spans 128 m. Widen only the separated edges.
 if(s>.002&&s<.998){
  vec2 v=vec2(1.28/float(SMSIZE),0.);
  vec3 tap=sun-vec3(0.,0.,.48/128.);
  float blocked=1.-.25*(texture(uSh,tap+vec3(v,0.))+texture(uSh,tap-vec3(v,0.))
                       +texture(uSh,tap+vec3(v.yx,0.))+texture(uSh,tap-vec3(v.yx,0.)));
  float wide=clamp(blocked/max(.18,1.-s),0.,1.);
  vec2 r=vec2(1.84,1.09)/float(SMSIZE);
  vec2 a=vec2(-r.y,r.x);
  float soft=.25*(texture(uSh,sun+vec3(r,0.))+texture(uSh,sun-vec3(r,0.))
                   +texture(uSh,sun+vec3(a,0.))+texture(uSh,sun-vec3(a,0.)));
  s=mix(s,soft,.48*wide);
 }
#endif
 if(s<.001)return 0.;
 vec3 r=q+bias/float(DMSIZE);
#if MOONTAPS>1
 // Keep penumbra width comparable in world space on the moving shadow map.
 vec2 e=vec2(clamp(.99*float(DMSIZE)/float(SMSIZE),.47,.76)/float(DMSIZE),0.);
 float t=.25*(texture(uShD,r+vec3(e+e.yx,0.))+texture(uShD,r+vec3(e-e.yx,0.))+
              texture(uShD,r-vec3(e+e.yx,0.))+texture(uShD,r-vec3(e-e.yx,0.)));
#else
 float t=texture(uShD,r);
#endif
 return min(s,t);
}
// Approximate diffusion of incident irradiance over curved skin. Red travels farther
// than green or blue. Only the thin ear material gets a strong transmission lobe.
vec3 diffuseLight(float nl,float tissue){
 float lambert=max(nl,0.);
 if(tissue<=0.)return vec3(lambert);
 vec3 width=vec3(.42,.205,.105);
 vec3 diffuse=max(vec3(0.),nl+width)/((1.+width)*(1.+width));
 float through=pow(max(-nl,0.),3.)*mix(.018,.34,max(0.,tissue-1.));
 return mix(vec3(lambert),mix(vec3(lambert),diffuse,.58)+vec3(1.,.21,.078)*through,min(tissue,1.));
}
float blocker(vec2 b,float r,float s){
 float gap=r-b.x;
 float width=.006+.024*clamp(gap/max(.4,b.x),0.,1.);
 return smoothstep(.012,.079,gap)*smoothstep(-width,width,b.y-s);
}
float occ(vec4 a,float r,float s){return 1.-max(blocker(a.xy,r,s),blocker(a.zw,r,s));}
float polar(int i,vec3 p,vec3 d){float row=Lc[i].w;if(row<0.)return 1.;vec2 h=-d.xz;float r=max(length(h),.02),a=atan(h.x,h.y)*81.4873309+512.;int k=int(a);float f=fract(a),s=(p.y-Lp[i].y)/r;
 float b=occ(texelFetch(uPolar,ivec2(k&511,int(row)),0),r,s);
 float c=occ(texelFetch(uPolar,ivec2((k+1)&511,int(row)),0),r,s);
#if MOONTAPS>1
 float a0=occ(texelFetch(uPolar,ivec2((k-1)&511,int(row)),0),r,s);
 float d0=occ(texelFetch(uPolar,ivec2((k+2)&511,int(row)),0),r,s);
 return .25*mix(a0+2.*b+c,b+2.*c+d0,f);
#else
 return mix(b,c,f);
#endif
}
void live(vec3 p,vec3 n,vec3 V,float ro,inout vec3 E,inout vec3 S,float tissue){int k=int(misc.x);
 for(int i=0;i<LIGHTS;i++){if(i>=k)break;vec3 d=Lp[i].xyz-p;float r2=dot(d,d),R=Lp[i].w;if(r2>R*R)continue;float r=sqrt(r2);vec3 l=d/max(r,.001);float nl=dot(n,l);if(nl<=0.&&tissue<=0.)continue;float w=1.-r2/(R*R);vec3 c=Lc[i].rgb*(w*w/(r2+.8)*polar(i,p,d));E+=c*diffuseLight(nl,tissue);c*=max(0.,nl);
#if SPEC
  float nh=max(dot(n,normalize(l+V)),0.);S+=c*min(ggx(nh,max(ro,.12)),12.)*.25;
#endif
 }
#if SEARCH
 if(beamP.w>0.){vec3 d=beamP.xyz-p;float r=length(d);vec3 l=d/r;float c=-dot(l,beamD.xyz),e=smoothstep(beamD.w,beamD.w+.0045,c);if(e>0.){float nl=dot(n,l);if(nl>0.||tissue>0.){vec4 q=BM*vec4(p+n*.05,1.);q.xyz/=q.w;q.xyz=q.xyz*.5+.5;float s=penumbra(uShB,vec3(q.xy,q.z-.00008),768.);vec3 k=beamC.rgb*(beamP.w*e*s);E+=k*diffuseLight(nl,tissue);k*=max(0.,nl);
#if SPEC
  S+=k*min(ggx(max(dot(n,normalize(l+V)),0.),max(ro,.14)),10.)*.25;
#endif
 }}}
#endif
}
void live(vec3 p,vec3 n,vec3 V,float ro,inout vec3 E,inout vec3 S){live(p,n,V,ro,E,S,0.);}
`;
const HEAD=(o={})=>`#version 300 es
precision highp float;precision highp int;precision mediump sampler2DArray;
#define MOONTAPS ${T.moonTaps}
#define SMSIZE ${T.sm}
#define DMSIZE ${T.dm}
#define LIGHTS ${T.lights}
#define SPEC ${T.spec}
#define SEARCH ${T.search}
#define NORMAL ${T.normal}
${Object.entries(o).map(([k,v])=>'#define '+k+' '+v).join('\n')}
`;
const worldVS=`layout(location=0) in vec4 aP;layout(location=1) in vec2 aN;layout(location=2) in vec4 aC;layout(location=3) in vec2 aL;layout(location=4) in vec2 aS;
layout(location=5) in vec2 aUpper;out vec2 vCover;out vec3 vPane;
${FRAME}uniform float uTile[16];out vec3 vW;out vec3 vN;out vec3 vT;out vec2 vL;out vec4 vC;out vec2 vS;
void main(){vec3 p=aP.xyz*.00390625;vec3 n=vec3(aN,1.-abs(aN.x)-abs(aN.y));if(n.z<0.)n.xy=(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.);n=normalize(n);
 vec3 t=abs(n.y)>.9?vec3(1.,0.,0.):normalize(vec3(-n.z,0.,n.x)),b=abs(n.y)>.9?vec3(0.,0.,1.):normalize(vec3(0.,1.,0.)-n*n.y);
 vT=vec3(vec2(dot(p,t),dot(p,b))/uTile[int(aP.w)],aP.w);int bits=int(aUpper.y+.5);
 vCover=vec2(aUpper.x/255.,float(bits&1));
 vPane=vec3(float((bits>>1)&1),float((bits>>2)&1),(bits&8)!=0?1.+float(bits>>4)/16.:0.);
 vW=p;vN=n;vL=aL;vC=aC;vS=aS;gl_Position=VP*vec4(p,1.);}`;
const worldFS=`${FRAME}in vec2 vCover;in vec3 vPane;in vec3 vW;in vec3 vN;in vec3 vT;in vec2 vL;in vec4 vC;in vec2 vS;out vec4 o;
uniform sampler2D uPool;uniform sampler2DArray uAlb,uRel;uniform sampler2D uLm,uLd,uPaint,uWet,uRefl;uniform samplerCube uEnv;
${TONE}
#if LITE==0
${LIGHT}
#endif
vec3 enc(vec3 c){return c/(1.+c);}
vec3 envAt(vec3 r,float lod){vec3 c=textureLod(uEnv,r,lod).rgb;return c/max(1.02-c,.03);}
void main(){
 #if LITE
 if(misc.w>.5&&vW.y<-.006)discard;
#endif
 vec3 N=normalize(vN),V=normalize(cam.xyz-vW);
 vec3 lm=texture(uLm,vL).rgb;lm=lm*lm*lm*LMR;
 float layer=vT.z;
 float above=smoothstep(2.2,4.65,vW.y);
 float contact=1.-above*min(.62,vCover.x*.76);
 float exposure=1.-vCover.y*above*.92;
 bool pane=vPane.z>.9;
 vec3 tint=vC.rgb*2.;tint*=tint;
#if GROUND
 vec3 pa=texture(uPaint,vW.xz*(1./48.)+.5).rgb;vec2 surface=texture(uWet,vW.xz*(1./48.)+.5).rg;float wet=surface.r;
 float pv=smoothstep(.72,.78,pa.b),fl=smoothstep(.22,.28,pa.b)*(1.-pv);vec2 g=vW.xz;
 vec2 gx=dFdx(g),gy=dFdy(g);vec3 al=vec3(0.),rl=vec3(0.);float wa=(1.-fl)*(1.-pv),wf=fl*(1.-pv);
 if(wa>.01){al+=wa*textureGrad(uAlb,vec3(g/3.2,0.),gx/3.2,gy/3.2).rgb;rl+=wa*textureGrad(uRel,vec3(g/3.2,0.),gx/3.2,gy/3.2).rgb;}
 if(wf>.01){al+=wf*textureGrad(uAlb,vec3(g/3.,10.),gx/3.,gy/3.).rgb;rl+=wf*textureGrad(uRel,vec3(g/3.,10.),gx/3.,gy/3.).rgb;}
 if(pv>.01){al+=pv*textureGrad(uAlb,vec3(g/2.4,1.),gx/2.4,gy/2.4).rgb;rl+=pv*textureGrad(uRel,vec3(g/2.4,1.),gx/2.4,gy/2.4).rgb;}
 float ink=max(pa.r,pa.g);al=mix(al,pa.r>pa.g?vec3(.42,.43,.42):vec3(.5,.31,.05),ink*.86);
#else
 vec3 al=texture(uAlb,vT).rgb*tint;
#if NORMAL
 vec3 rl=texture(uRel,vT).rgb;
#else
 vec3 rl=vec3(.5,.5,.55);
#endif
#endif
 float ro=clamp(rl.z,.105,.975);vec3 n=N;
#if NORMAL
 vec2 q=rl.xy*2.-1.;
#if GROUND
 q*=1.12;
#endif
 vec3 t=abs(N.y)>.9?vec3(1.,0.,0.):normalize(vec3(-N.z,0.,N.x)),b=abs(N.y)>.9?vec3(0.,0.,1.):normalize(vec3(0.,1.,0.)-N*N.y);
 t=normalize(t-N*dot(t,N));b=normalize(b-N*dot(b,N)-t*dot(t,b));
 q*=min(1.,.965*inversesqrt(max(dot(q,q),.0001)));
 n=normalize(t*q.x+b*q.y+N*sqrt(max(.025,1.-dot(q,q))));
 // Broaden the highlight where the normal changes within a pixel.
 vec3 variation=fwidth(n);ro=sqrt(min(1.,ro*ro+min(.14,.12*dot(variation,variation))));
#endif
 float metal=layer>4.5&&layer<7.5||layer>10.5&&layer<13.5?1.:0.;
#if GROUND
 float pud=smoothstep(.50,.72,wet+(ro-.75)*.14-pv*.065)*(1.-fl);
 float damp=(1.-fl)*mix(.38,1.,wet);
 al*=mix(1.,.58,damp*.8);ro=mix(mix(ro,.42,damp*.75),.064,pud);metal=0.;
 // The same wave field bends the reflected ray and focuses the transmitted light.
 // World coordinates keep the phase identical across cameras and split screens.
 float dist=length(cam.xyz-vW),nearPool=1.-smoothstep(5.,17.,dist);
 float flux=0.;vec2 ripple=vec2(0.);
 if(pud*nearPool>.002){
  vec2 flow=g*.49+vec2(.027,-.017)*cam.w;
  vec3 wave=textureGrad(uPool,flow,.49*gx,.49*gy).xyz;
  ripple=wave.xy-.5;flux=wave.z*(255./96.)-1.;
#if NORMAL
  mat2 turn=mat2(.8,.6,-.6,.8);
  vec3 wave2=textureGrad(uPool,turn*g*.77-vec2(.016,.034)*cam.w,turn*gx*.77,turn*gy*.77).xyz;
  ripple+=.56*(wave2.xy-.5)*turn;
  flux=.74*flux+.52*(wave2.z*(255./96.)-1.);
#endif
 }
 vec3 poolNormal=normalize(vec3(ripple.x*.046*nearPool,1.,ripple.y*.046*nearPool));
 n=normalize(mix(n,poolNormal,pud*.975));
#endif
 float em=vC.a;
#if FACADE
 // Separate glass from the painted metal framing. Use the original material's roughness.
 if(pane){metal=0.;ro=clamp(.098+.18*ro,.11,.28);n=normalize(mix(N,n,.095));}
 else if(layer>13.5){ro=mix(.59,.23,smoothstep(.09,.33,max(al.r,al.b)));n=normalize(mix(N,n,.36));}
 else if(metal>.5&&above>.01){ro=mix(ro,clamp(ro*.88,.23,.80),above);n=normalize(mix(n,N,.28*above));}
#endif
#if FACADE
 if(layer>13.5){float y=max(al.r,max(al.g,al.b));em=smoothstep(.34,.62,y);vec2 cw=floor(vT.xy*vec2(6.,4.)+vec2(.0,.01));
  vec3 key=fract(vec3(cw.xyx)*vec3(.1031,.103,.0973)+floor(abs(dot(vW,N))*.25)*.057);
  key+=dot(key,key.yzx+33.33);float hw=fract((key.x+key.y)*key.z),hc=fract(hw*37.7);
  al*=mix(vec3(.55),mix(vec3(1.,.62,.3),hc>.8?vec3(.62,.86,1.1):vec3(1.,.86,.62),step(.42,hc))*(.12+.95*hw*hw),em);em*=.62;}
#endif
 vec3 ld=texture(uLd,vL).rgb*2.-1.;float k=min(length(ld),1.);vec3 D=ld/max(k,.02);
 float g0=max(dot(N,D),.0),g1=max(dot(n,D),0.);
 vec3 E=lm*contact;
#if !GROUND
 // Colored skylight on exposed upper walls. Keep enclosed garages shaded.
 E+=above*contact*mix(vec3(.040,.050,.068),vec3(.105,.159,.248),.5+.5*N.y)*(.39+.61*exposure)*mix(.9,1.35,clamp(N.y,0.,1.));
#endif
#if NORMAL
 E*=mix(1.,clamp((g1+.12)/(g0+.12),.25,1.9),clamp(k*1.1,0.,1.));
#endif
 vec3 S=vec3(0.);
#if LITE==0
 float nv=clamp(dot(n,V),.02,1.);
 vec3 f0=mix(vec3(.04),clamp(al*1.6,0.,.7),metal*.55);
#if GROUND==0
 float gloss=max(metal,1.-smoothstep(.60,.74,ro));
#else
 float gloss=1.;
#endif
#if SPEC
 if(gloss>.01){vec3 H=normalize(D+V);float a=clamp(ro*ro+.06,.06,1.);S+=lm*k*min(ggx(max(dot(n,H),0.),a),9.)*.16*step(.05,g1);}
#endif
 float ml=dot(n,moon.xyz);if(ml>0.&&dot(N,moon.xyz)>0.){float s=min(moonlit(vW,N),exposure);vec3 c=moonC.rgb*(s*ml);E+=c;
#if SPEC
  if(gloss>.01)S+=c*min(ggx(max(dot(n,normalize(moon.xyz+V)),0.),clamp(ro*ro+.03,.03,1.)),14.)*.25;
#endif
 }
 live(vW,n,V,ro*ro,E,S);

 // Keep specular energy out of diffuse. The high mip is the district's sky and bounced light.
 vec3 c=al*E*(1.-.56*metal);
#if SPEC && !GROUND
 c+=al*min(envAt(N,6.5),vec3(.55))*.085*(1.-metal);
#endif
 float fr=pow(1.-nv,5.);
#if GROUND
 // Damp asphalt scatters the reflected light. Water uses an air/water F0 of .020.
 vec3 ray=reflect(-V,n);
 vec3 rf=envAt(ray,mix(4.,1.,pud))*clamp(dot(lm,vec3(.5)),.15,1.);
#if MIRROR
 vec2 center=(gl_FragCoord.xy-view.xy)*view.zw;
 vec4 proj=VP*vec4(ray*vec3(1.,-1.,1.),0.);
 vec2 shift=clamp((proj.xy/max(proj.w,.2)*.5+.5)-center,vec2(-.043),vec2(.043));
 vec2 su=center+shift*mix(.31,.58,pud)*min(1.,7./max(dist,.1));
 float lod=mix(2.65,.18,pud)+.55*(1.-nearPool);
 vec2 edge=min(su,1.-su);
 float valid=smoothstep(.001,.043,min(edge.x,edge.y))*smoothstep(.06,.28,proj.w);
 vec3 plane=textureLod(uRefl,clamp(su,.002,.998),lod).rgb;
 plane=plane/max(1.-plane,.035);
 rf=mix(rf,plane,valid);
#endif
 float waterF=.020+.980*pow(1.-clamp(dot(poolNormal,V),0.,1.),5.);
 float kr=mix((.033+.31*fr)*damp,waterF,pud);
 // Redistribute incident light only on the submerged pavement. No emissive pattern.
 float focus=clamp(flux*1.52,-.22,.55)*pud*pud*nearPool*(1.-surface.g);
 c*=vec3(1.)+focus*vec3(.84,.96,1.);
 c=mix(c*(1.-.22*pud),min(rf,vec3(12.)),kr)*(1.-surface.g*.82);
#else
#if SPEC
 if(gloss>.01){vec3 rr=envAt(reflect(-V,n),1.+ro*5.);float lum=clamp(dot(lm,vec3(.45))+.06,.0,1.2);c+=rr*lum*(f0+(max(vec3(1.-ro),f0)-f0)*fr)*((1.-ro*.6)*.9*gloss);}
#endif
#endif
 c+=S*(f0*3.35+fr*.44);
#if SPEC && !GROUND
 if(metal>.5&&em<.1){
  float coat=(.038+.962*pow(1.-clamp(dot(N,V),0.,1.),5.))*(1.-smoothstep(.42,.91,ro))*.68;
  vec3 second=envAt(reflect(-V,N),.55+ro*1.45);
  c=c*(1.-coat)+coat*(min(second,vec3(4.))+.55*S);
 }
#endif
#else
 vec3 c=al*(E+moonC.rgb*.25*exposure*max(dot(N,moon.xyz),0.));
#endif
 #if FACADE
 if(pane){
  // Soft inner recess, partial blinds and mullion shadows, with coherent sky reflections.
  vec2 uv=vPane.xy;
  float seed=fract(vPane.z),shade=.75+.22*seed;
  vec2 fade=smoothstep(vec2(.0),vec2(.145,.16),min(uv,1.-uv));
  float recess=.55+.45*fade.x*fade.y;
  float low=1.-smoothstep(.05,.16,uv.y);
  float blinds=1.-smoothstep(.52+seed*.45,.57+seed*.45,uv.y);
  vec3 warm=vec3(1.,.545,.222),cool=vec3(.45,.75,1.);
  vec3 hue=mix(warm,cool,smoothstep(.34,.715,tint.b/(tint.r+.001)));
  vec3 inside=hue*em*em*3.35*shade*recess*(.32+.68*blinds)*(1.-low*.47);
  vec3 reflected=vec3(.024,.052,.098)*(.48+.52*uv.y);
#if !LITE
  vec3 ray=reflect(-V,n);
  vec3 sky=min(envAt(ray,.9+ro*3.4),vec3(1.2));
  reflected+=sky*(.18+.44*pow(1.-clamp(dot(V,N),0.,1.),5.));
#endif
  c=inside+reflected*recess*contact+c*.22;
 }else
#endif
 if(em>.02)c=mix(c,(layer>13.5?al:tint)*(em*em*5.+em*.7)*(.55+.45*abs(dot(N,V))),clamp(em*2.2,0.,1.));
#if FACADE
 if(above>.0&&!pane){
  float soffit=above*max(0.,-N.y);
  c+=vec3(.008,.014,.022)*soffit*contact*(.72+.28*max(0.,n.y+1.));
  // Retain the hue of bright upper trim instead of clipping it to white.
  float bright=max(max(c.r,c.g),c.b);
  c*=mix(1.,contact/(1.+.24*max(0.,bright-1.)),above);
 }
#endif
 if(misc.z>0.){float l=distance(vW.xz,cam.xz);c+=vec3(.05,.5,.75)*(1.-smoothstep(0.,.7,abs(l-misc.z)))*.55*step(l,28.);}
 c=haze(c,vW);
#if LITE
 o=vec4(enc(c),1.);
#else
 #if GROUND && MIRROR
 o=vec4(tone(c),1.-.76*clamp((.26+.74*pud)*damp*(1.-surface.g),0.,1.));
#else
 o=vec4(tone(c),pane?(abs(N.x)>.5?.04:.15):1.);
#endif
#endif
}`;
const signFS=`${FRAME}in vec3 vW;in vec3 vN;in vec3 vT;in vec2 vL;in vec4 vC;in vec2 vS;out vec4 o;uniform sampler2D uSign,uLm;
${TONE}
#if LITE==0
${LIGHT}
#endif
void main(){if(misc.w>.5&&vW.y<-.006)discard;vec4 t=texture(uSign,vS);if(t.a<.02)discard;vec3 tint=vC.rgb*2.;tint*=tint;vec3 al=t.rgb*t.rgb*tint;vec3 lm=texture(uLm,vL).rgb;lm=lm*lm*lm*LMR;vec3 N=normalize(vN),E=lm,S=vec3(0.);
#if LITE==0
 float ml=dot(N,moon.xyz);if(ml>0.)E+=moonC.rgb*ml*moonlit(vW,N);live(vW,N,normalize(cam.xyz-vW),.5,E,S);
#endif
 float em=vC.a;vec3 c=al*E*(1.-em*.6)+t.rgb*t.rgb*tint*em*mix(3.,1.42,smoothstep(2.,5.,vW.y));c=haze(c,vW);
#if LITE
 o=vec4(c/(1.+c),1.)*t.a;
#else
 o=vec4(tone(c),1.)*t.a;
#endif
}`;
const depthVS=`layout(location=0) in vec4 aP;uniform mat4 uM;void main(){gl_Position=uM*vec4(aP.xyz*.00390625,1.);}`;
const nilFS=`void main(){}`;
const fullVS=`out vec2 v;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);v=p*.5+.5;gl_Position=vec4(p,0.,1.);}`;
const skyVS=`${FRAME}uniform mat4 uInv;out vec3 vD;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);vec4 a=uInv*vec4(p,1.,1.);vD=a.xyz/a.w-cam.xyz;gl_Position=vec4(p,.99999,1.);}`;
// A linear radiance panorama, logarithmically encoded to retain highlights on
// WebGL 2 devices without float render targets. Each channel stores 0..15.94.
const panoramaFS=`${FRAME}in vec2 v;out vec4 o;uniform sampler2D uSky,uMoon,uVapor;uniform float uSkyA;
float stars(vec3 d){
 vec2 p=d.xz*(82./max(.6,1.+d.y)),id=floor(p);
 vec3 h=fract(id.xyx*vec3(.1031,.1030,.0973));h+=dot(h,h.yzx+33.33);
 vec3 j=fract((h.xxy+h.yzz)*h.zyx);
 float pixel=max(.034,length(fwidth(p))*.38);
 vec2 q=(fract(p)-.17-j.xy*.66)/pixel;
 return smoothstep(.959,1.,j.z)*exp2(-dot(q,q))*min(1.,.116/pixel);
}
void main(){
 float lon=(v.x-.5)*6.28318530718,lat=(v.y-.5)*3.14159265359;
 vec3 d=vec3(sin(lon)*cos(lat),sin(lat),cos(lon)*cos(lat));
 float el=asin(clamp(d.y,-1.,1.)),az=atan(d.x,d.z),m=clamp(dot(d,moon.xyz),0.,1.);
 float up=smoothstep(.035,.30,d.y),nearMoon=m*m*m;
 float horizon=1.-smoothstep(-.04,.21,d.y);
 // Offset azimuth and attenuate the duplicate bright patch on the back of the panorama.
 float opposite=1.-smoothstep(-.55,.42,dot(d.xz,moon.xz));
 float u=az*.15915494+uSkyA+.039*opposite*sin(3.*el+1.1);
 float row=(1.570796-el)*.58465+.109*up*(1.-smoothstep(.74,.995,d.y));
 vec3 plate=textureLod(uSky,vec2(u,clamp(row,.004,.996)),.15).rgb;
 // Decode the art layer before adding light. The panorama supplies cloud structure.
 vec3 raw=mix(plate/12.92,pow((plate+.055)/1.055,vec3(2.4)),step(vec3(.04045),plate));
 float peak=max(raw.b,max(raw.g,raw.r));
 vec3 c=raw*(.73+.45*nearMoon)/(1.+peak*(.64+opposite*7.));
 c*=vec3(1.15,1.03,.95);
 vec3 dusk=mix(vec3(.068,.047,.068),vec3(.004,.009,.026),smoothstep(-.03,.40,d.y));
 c+=dusk*mix(.68,1.,opposite);
 c=mix(c,vec3(.004,.009,.026),smoothstep(.88,.995,d.y));
 float shine=pow(m,39.)+.78*pow(m,334.)+1.24*pow(m,860.);
 vec3 beam=vec3(.083,.132,.182)*shine;
 c+=beam;
 float clearSky=up*(1.-smoothstep(.044,.27,peak))*(1.-smoothstep(.78,.985,m));
 c+=vec3(.62,.79,1.)*stars(d)*clearSky*1.46;
 // Resolve the lunar texture separately from the halo, preserving its dark maria.
 vec3 mr=normalize(cross(vec3(0.,1.,0.),moon.xyz)),mu=cross(moon.xyz,mr);
 vec2 q=vec2(dot(d,mr),dot(d,mu))/.074;
 float radius=length(q),aa=max(.005,fwidth(radius)*.94);
 if(m>.985&&radius<1.08){
  vec3 disk=textureLod(uMoon,q*vec2(.418,-.418)+.5,0.).rgb;
  float l=dot(disk,vec3(.24,.66,.1));
  float rock=textureLod(uVapor,q*.28+.55,0.).r;
  float light=.275+.99*smoothstep(.71,.995,l)+.32*(rock-.52)+1.54*pow(l,22.);
  light*=1.-.26*smoothstep(.54,.92,-q.x+.22*q.y);
  vec3 moonlight=vec3(.70,.89,1.)*light*(1.-.17*smoothstep(.72,.96,radius));
  c=mix(c,moonlight,1.-smoothstep(.9-aa,.9+aa,radius));
 }
 c=mix(c,fogC.rgb*(1.+1.15*nearMoon)+vec3(.012,.003,.002),horizon*.6);
 c=mix(vec3(.009,.012,.022),c,smoothstep(-.34,.0,d.y));
 o=vec4(log2(1.+16.*max(c,vec3(0.)))/8.,1.);
}`;
const skyFS=`${FRAME}in vec3 vD;out vec4 o;uniform sampler2D uSky,uVapor;${TONE}
void main(){
 vec3 d=normalize(vD);
 vec2 uv=vec2(atan(d.x,d.z)*.159154943,asin(clamp(d.y,-1.,1.))*.318309886)+.5;
 vec3 c=(exp2(8.*textureLod(uSky,uv,0.).rgb)-1.)/16.;
 float m=clamp(dot(d,moon.xyz),0.,1.),nearMoon=m*m*m;
 float up=smoothstep(.035,.30,d.y),opposite=1.-smoothstep(-.55,.42,dot(d.xz,moon.xz));
 vec3 beam=vec3(.083,.132,.182)*(pow(m,46.)+.52*pow(m,460.));
 vec2 sky=d.xz/max(.14,d.y+.13)*.154;
 vec2 flow=sky+vec2(.0019,.00065)*cam.w+vec2(.34,.52);
 float cloud=texture(uVapor,flow).r;
#if SPEC
 cloud=.79*cloud+.21*texture(uVapor,sky*2.46-vec2(.0012,.0004)*cam.w).r;
#endif
 float dense=smoothstep(.42,.71,cloud)*up;
 float edge=clamp(cloud-texture(uVapor,flow+moon.xz*.021).r,0.,.4);
 // Forward scattering at cloud edges, with extinction over the bright lunar disk.
 vec3 vapor=vec3(.011,.022,.049)+vec3(.15,.24,.38)*edge*(.44+nearMoon*2.1)+beam*.63;
 c=mix(c,vapor,dense*(.45+.09*opposite));
#if LITE
 o=vec4(c/(1.+c),1.);
#else
 o=vec4(tone(c),1.);
#endif
}`;
const brightFS=`float knee(vec3 c){float peak=max(c.x,max(c.y,c.z));float l=dot(c,vec3(.213,.715,.072));return smoothstep(.74,.995,mix(peak,l,.22))*(.64+.36*smoothstep(.80,1.,peak));}
in vec2 v;out vec4 o;uniform sampler2D uT;uniform vec2 uP;void main(){vec3 a=texture(uT,v+uP*vec2(-1.,-1.)).rgb,b=texture(uT,v+uP*vec2(1.,-1.)).rgb,c=texture(uT,v+uP*vec2(-1.,1.)).rgb,d=texture(uT,v+uP*vec2(1.,1.)).rgb;
 float wa=knee(a),wb=knee(b),wc=knee(c),wd=knee(d);o=vec4((a*a*wa+b*b*wb+c*c*wc+d*d*wd)*.25,1.);}`;
const blurFS=`in vec2 v;out vec4 o;uniform sampler2D uT;uniform vec2 uP;void main(){vec3 c=texture(uT,v).rgb*.227;c+=(texture(uT,v+uP*1.385).rgb+texture(uT,v-uP*1.385).rgb)*.316;c+=(texture(uT,v+uP*3.23).rgb+texture(uT,v-uP*3.23).rgb)*.0703;o=vec4(c,1.);}`;
const copyFS=`in vec2 v;out vec4 o;uniform sampler2D uT;uniform vec2 uP;void main(){o=.25*(texture(uT,v+uP*vec2(-1.,-1.))+texture(uT,v+uP*vec2(1.,-1.))+texture(uT,v+uP*vec2(-1.,1.))+texture(uT,v+uP));}`;
const postFS=`in vec2 v;out vec4 o;uniform sampler2D uT,uB,uB2;uniform vec2 uP;uniform vec4 uFx;uniform vec4 uView;
uniform vec2 uBlur,uCrop;uniform float uClarity;
vec2 safeUV(vec2 p){return clamp(p,uView.xy+.51*uP,uView.xy+uView.zw-.51*uP);}
#if SSR
uniform highp sampler2D uDepth;uniform vec3 uProj,uUp,uAxisX,uAxisZ;
float sceneZ(vec2 p){return (.045*260.)/(260.-textureLod(uDepth,p,0.).x*(260.-.045));}
// World-up in the camera frame reflects rays off horizontal wet surfaces.
// Disocclusions, occluded hits and screen edges retain the planar/environment result.
vec3 screenReflection(vec3 color,vec2 p,float mask){
 if(mask<.055)return color;
 vec3 dir=vec3(((p-uView.xy)/uView.zw-.5)/uProj.xy,1.);
 float depth=sceneZ(p),down=dot(dir,uUp);
 // Alpha reserves two codes for vertical panes. Only coherent, visible intersections replace the probe.
 bool pane=mask>.80;
 vec3 axis=uUp;
 if(pane){
  if(depth>54.||min(abs(mask-.96),abs(mask-.85))>.013)return color;
  axis=mask>.90?uAxisX:uAxisZ;
  mask=.7;
 }else{
  if(down>-.045||abs(depth*down+uProj.z)>.11||depth>26.)return color;
  mask/=.76;
 }
 vec3 start=dir*depth,ray=reflect(normalize(dir),axis);
 if(pane&&ray.z<.02)return color;
 float prev=0.;
 for(int i=0;i<9;i++){
  float t=(.16+.125*float(i*i))*(pane?2.75:1.);vec3 hit=start+t*ray;
  if(hit.z<.08)break;
  vec2 uv=.5+uProj.xy*hit.xy/hit.z;
  vec2 edge=min(uv,1.-uv);float border=min(edge.x,edge.y);
  if(border<=.005)break;
  vec2 at=uView.xy+uv*uView.zw;
  float gap=hit.z-sceneZ(safeUV(at));
  if(gap>0.){
   // Bracket the first crossing, then reject discontinuities at foreground silhouettes.
   float lo=prev,hi=t;
   for(int j=0;j<4;j++){
    float mid=(lo+hi)*.5;vec3 p1=start+ray*mid;
    vec2 tc=safeUV(uView.xy+(.5+uProj.xy*p1.xy/p1.z)*uView.zw);
    if(p1.z>sceneZ(tc))hi=mid;else lo=mid;
   }
   hit=start+ray*hi;
   uv=.5+uProj.xy*hit.xy/hit.z;
   at=safeUV(uView.xy+uv*uView.zw);
   float z=sceneZ(at),diff=hit.z-z;
   float thickness=.045+.004*z+(hi-lo)*abs(ray.z);
   if(z<.10||hi<.105||diff<-.001||diff>thickness)break;
   float weight=(1.-smoothstep(thickness*.23,thickness,diff))*smoothstep(.01,.09,border)*(1.-smoothstep(6.,10.,hi*(pane?.364:1.)));
   vec3 refl=textureLod(uT,at,0.).rgb;
   return mix(color,refl,(pane?.34:.105)*mask*weight);
  }
  prev=t;
 }
 return color;
}
#endif
float lu(vec3 c){return dot(c,vec3(.299,.587,.114));}
void main(){
 vec2 mapped=(v-.5)*uCrop+.5;
 if(any(lessThan(mapped,vec2(0.)))||any(greaterThan(mapped,vec2(1.)))){o=vec4(.005,.009,.014,1.);return;}
 vec2 p=safeUV(mapped);vec4 sample0=texture(uT,p);vec3 m=sample0.rgb;
 // edge smoothing on the scaled picture, with a light sharpen in flat areas
 vec3 a=texture(uT,safeUV(p+uP*vec2(-.75,-.75))).rgb,b=texture(uT,safeUV(p+uP*vec2(.75,-.75))).rgb,c=texture(uT,safeUV(p+uP*vec2(-.75,.75))).rgb,d=texture(uT,safeUV(p+uP*vec2(.75,.75))).rgb;
 float la=lu(a),lb=lu(b),lc=lu(c),ld=lu(d),lm=lu(m),lo=min(lm,min(min(la,lb),min(lc,ld))),hi=max(lm,max(max(la,lb),max(lc,ld)));
#if ECONOMY
 // Reuse the four corner taps for edge smoothing on the smallest tier.
 float contrast=hi-lo;
 m=clamp(m+(m-.25*(a+b+c+d))*mix(.18,-.21,smoothstep(.07,.24,contrast)),0.,1.);
#else
 if(hi-lo>max(.045,hi*.11)){vec2 g=vec2(-((la+lb)-(lc+ld)),((la+lc)-(lb+ld)));float r=max((la+lb+lc+ld)*.03,.008),s=1./(min(abs(g.x),abs(g.y))+r);g=clamp(g*s,-6.,6.)*uP;vec3 x=.5*(texture(uT,safeUV(p+g*(1./3.-.5))).rgb+texture(uT,safeUV(p+g*(2./3.-.5))).rgb),y=x*.5+.25*(texture(uT,safeUV(p-g*.5)).rgb+texture(uT,safeUV(p+g*.5)).rgb);float ly=lu(y);m=(ly<lo||ly>hi)?x:y;}
 else m=clamp(m+(m-(a+b+c+d)*.25)*.45,0.,1.);
#endif
#if SSR
 m=screenReflection(m,p,1.-sample0.a);
#endif
 // Local contrast is bounded by the aperture's neighbourhood. Keep wires
 // and silhouettes clear without ringing against the night sky.
 if(uClarity>0.){
  vec3 base=.25*(a+b+c+d);
  vec3 detail=clamp(sample0.rgb-base,vec3(-.065),vec3(.065));
  m=mix(m,sample0.rgb,.29*uClarity)+detail*(.32*uClarity);
  m=clamp(m,0.,1.);
 }
 // Limit the shutter to six pixels per side and protect the reticle and UI.
 float len=length(uBlur/uP);
 if(len>.7){
  vec2 stepUV=uBlur*min(.5,4.5/len);
  float w=smoothstep(.1,.54,length((p-uView.xy)/uView.zw-.5))*smoothstep(.7,4.,len)*(1.-.34*smoothstep(.71,.98,hi));
  vec3 streak=texture(uT,safeUV(p-stepUV)).rgb+texture(uT,safeUV(p+stepUV)).rgb;
  m=mix(m,.5*streak,w*.42);
 }
 vec2 edgeDist=min(p-uView.xy,uView.xy+uView.zw-p)/uP;
 float margin=min(edgeDist.x,edgeDist.y);
#if ECONOMY
 vec3 gl=texture(uB,p).rgb*1.08;
#else
 vec3 gl=texture(uB,p).rgb*.55+texture(uB2,p).rgb*.75;
#endif
 if(uView.z<.999||uView.w<.999)gl*=smoothstep(1.,21.,margin);m=1.-(1.-m)*(1.-min(gl*uFx.x*(1.-.44*uClarity),vec3(.92)));
 vec2 q=(p-uView.xy)/uView.zw*2.-1.;float vg=dot(q,q);
 // grade: cool shadows, warm lights
 float l=lu(m);m=mix(m,m*vec3(.93,1.,1.09),(1.-smoothstep(0.,.5,l))*.55);m=mix(m,m*vec3(1.05,1.,.94),smoothstep(.35,1.,l)*.5);m=mix(vec3(l),m,1.08*uFx.z);
 m*=1.-.2*smoothstep(.35,1.9,vg);m=mix(m,vec3(m.r*.75+.12,m.g*.22,m.b*.22),clamp(uFx.y*smoothstep(.55,2.1,vg),0.,.72));m+=uFx.w;
 // Stable interleaved dither at roughly one 8-bit step, independent of the frame clock.
 float n=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));m+=(n-.5)*.005;o=vec4(m,1.);}`;
const glassVS=`layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;${FRAME}out vec3 vW;out vec3 vN;void main(){vW=aP;vN=aN;gl_Position=VP*vec4(aP,1.);}`;
const glassFS=`${FRAME}in vec3 vW;in vec3 vN;out vec4 o;uniform samplerCube uEnv;${TONE}${LIGHT}
void main(){vec3 N=normalize(vN),V=normalize(cam.xyz-vW);if(dot(N,V)<0.)N=-N;float f=.042+.958*pow(1.-clamp(dot(N,V),0.,1.),5.);vec3 r=reflect(-V,N);float w=sin(vW.x*9.+vW.y*3.)*.004;r=normalize(r+w);vec3 c=textureLod(uEnv,r,.6).rgb;c=c/max(1.02-c,.03);vec3 E=vec3(0.),S=vec3(0.);live(vW,N,V,.02,E,S);float ml=dot(N,moon.xyz);if(ml>0.)S+=moonC.rgb*moonlit(vW,N)*min(ggx(max(dot(N,normalize(moon.xyz+V)),0.),.03),20.)*.2;
 // Premultiply exactly once. The transmitted view occupies the remaining coverage.
 float opacity=.055+.945*f;
 c=(c*f+S*(.04+.45*f))/opacity;
 o=vec4(tone(haze(c,vW))*opacity,opacity);}`;
// ------------------------------------------------------------------ GL helpers
function prog(vs,fs,defs,name){
 const p=gl.createProgram();for(const[t,s]of[[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){const h=gl.createShader(t);gl.shaderSource(h,HEAD(defs)+s);gl.compileShader(h);gl.attachShader(p,h);p[t]=h}
 gl.linkProgram(p);return{p,name,defs,done:false,u:{}}
}
function finish(P){ // checks are deferred so that the driver can compile in parallel
 if(P.done)return P;const p=P.p;if(!gl.getProgramParameter(p,gl.LINK_STATUS)&&!gl.isContextLost()){const e=(gl.getShaderInfoLog(p[gl.VERTEX_SHADER])||'')+(gl.getShaderInfoLog(p[gl.FRAGMENT_SHADER])||'')+(gl.getProgramInfoLog(p)||'');throw Error('Shader '+P.name+': '+e.slice(0,600))}
 gl.useProgram(p);const b=gl.getUniformBlockIndex(p,'Frame');if(b<1e6)gl.uniformBlockBinding(p,b,0);
 const n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);for(let i=0;i<n;i++){const a=gl.getActiveUniform(p,i);if(!a)continue;const k=a.name.replace(/\[0\]$/,''),l=gl.getUniformLocation(p,a.name);if(l)P.u[k]=l;const s=SLOT[k];if(s!==undefined&&l)gl.uniform1i(l,s)}
 for(const type of[gl.VERTEX_SHADER,gl.FRAGMENT_SHADER]){gl.detachShader(p,p[type]);gl.deleteShader(p[type]);delete p[type]}
 if(P.u.uTile)gl.uniform1fv(P.u.uTile,A.arena.head.tile);P.done=true;return P
}
const SLOT={uAlb:0,uRel:1,uLm:2,uLd:3,uSh:4,uShD:5,uShB:6,uPolar:7,uEnv:8,uPaint:9,uWet:10,uRefl:11,uSign:12,uSky:13,uMoon:14,uVapor:15,uPool:15,uDepth:12,uT:15,uB:14,uB2:13,uTex:12,uTex2:13};
function use(P){if(P.done)gl.useProgram(P.p);else finish(P);return P.u}
function bind(slot,tex,target=gl.TEXTURE_2D){gl.activeTexture(gl.TEXTURE0+slot);gl.bindTexture(target,tex)}
function tex(o){ // {w,h,f:[internal,format,type],data,min,mag,wrap,mip}
 const t=gl.createTexture(),g=o.target||gl.TEXTURE_2D;gl.activeTexture(gl.TEXTURE15);gl.bindTexture(g,t);const[i,f,y]=o.f||[gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE];
 gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,!!o.flip);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!!o.pre);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
 if(o.src)gl.texImage2D(g,0,i,f,y,o.src);else gl.texImage2D(g,0,i,o.w,o.h,0,f,y,o.data||null);
 gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
 if(o.mip)gl.generateMipmap(g);const m=o.min||(o.mip?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);gl.texParameteri(g,gl.TEXTURE_MIN_FILTER,m);gl.texParameteri(g,gl.TEXTURE_MAG_FILTER,o.mag||gl.LINEAR);gl.texParameteri(g,gl.TEXTURE_WRAP_S,o.wrap||gl.CLAMP_TO_EDGE);gl.texParameteri(g,gl.TEXTURE_WRAP_T,o.wrapT||o.wrap||gl.CLAMP_TO_EDGE);
 if(o.aniso&&A.aniso)gl.texParameterf(g,A.aniso.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(o.aniso,A.anisoMax));t.w=o.w;t.h=o.h;return t
}
function depthTex(s,cmp=true){const t=gl.createTexture();gl.activeTexture(gl.TEXTURE15);gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,s,s,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
 for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,cmp?gl.LINEAR:gl.NEAREST],[gl.TEXTURE_MAG_FILTER,cmp?gl.LINEAR:gl.NEAREST],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);if(cmp){gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL)}
 const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,t,0);gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);return{f,t,w:s,h:s}}
function target(w,h,depth,o={}){const t=tex({w,h,...o}),f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);let r=null,z=null;if(depth==='sample'){
  z=tex({w,h,f:[gl.DEPTH_COMPONENT24,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT],min:gl.NEAREST,mag:gl.NEAREST});
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,z,0);
 }else if(depth){r=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,r);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,r)}return{f,t,r,z,w,h}}
function drop(o){if(!o)return;gl.deleteFramebuffer(o.f);gl.deleteTexture(o.t);if(o.r)gl.deleteRenderbuffer(o.r);if(o.z)gl.deleteTexture(o.z)}
// column-major matrices
const mul=(a,b,o=new Float32Array(16))=>{for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o};
function look(px,py,pz,r,u,f){return new Float32Array([r[0],u[0],f[0],0,r[1],u[1],f[1],0,r[2],u[2],f[2],0,-(r[0]*px+r[1]*py+r[2]*pz),-(u[0]*px+u[1]*py+u[2]*pz),-(f[0]*px+f[1]*py+f[2]*pz),1])}
const nrm=a=>{const l=Math.hypot(a[0],a[1],a[2])||1;return[a[0]/l,a[1]/l,a[2]/l]},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
function frameOf(d){const f=nrm(d),r=nrm(cross([0,1,0],f)),u=cross(f,r);return[r,u,f]}
function invert(m){const o=new Float32Array(16),a=m,b=[];const s0=a[0]*a[5]-a[4]*a[1],s1=a[0]*a[6]-a[4]*a[2],s2=a[0]*a[7]-a[4]*a[3],s3=a[1]*a[6]-a[5]*a[2],s4=a[1]*a[7]-a[5]*a[3],s5=a[2]*a[7]-a[6]*a[3],c5=a[10]*a[15]-a[14]*a[11],c4=a[9]*a[15]-a[13]*a[11],c3=a[9]*a[14]-a[13]*a[10],c2=a[8]*a[15]-a[12]*a[11],c1=a[8]*a[14]-a[12]*a[10],c0=a[8]*a[13]-a[12]*a[9],d=1/(s0*c5-s1*c4+s2*c3+s3*c2-s4*c1+s5*c0);
 o[0]=(a[5]*c5-a[6]*c4+a[7]*c3)*d;o[1]=(-a[1]*c5+a[2]*c4-a[3]*c3)*d;o[2]=(a[13]*s5-a[14]*s4+a[15]*s3)*d;o[3]=(-a[9]*s5+a[10]*s4-a[11]*s3)*d;o[4]=(-a[4]*c5+a[6]*c2-a[7]*c1)*d;o[5]=(a[0]*c5-a[2]*c2+a[3]*c1)*d;o[6]=(-a[12]*s5+a[14]*s2-a[15]*s1)*d;o[7]=(a[8]*s5-a[10]*s2+a[11]*s1)*d;o[8]=(a[4]*c4-a[5]*c2+a[7]*c0)*d;o[9]=(-a[0]*c4+a[1]*c2-a[3]*c0)*d;o[10]=(a[12]*s4-a[13]*s2+a[15]*s0)*d;o[11]=(-a[8]*s4+a[9]*s2-a[11]*s0)*d;o[12]=(-a[4]*c3+a[5]*c1-a[6]*c0)*d;o[13]=(a[0]*c3-a[1]*c1+a[2]*c0)*d;o[14]=(-a[12]*s3+a[13]*s1-a[14]*s0)*d;o[15]=(a[8]*s3-a[9]*s1+a[10]*s0)*d;return o}
// ------------------------------------------------------------------ canvas-painted sheets: signs, road markings, puddles
// what the signs say, district by district
const WORDS={
 springfield:{neon:['GRID ELECTRIC','SKYLINE DINER','FOUNDRY MOTORS','EAST LINK ARCADE'],board:['WEST GRID','SKYLINE','FOUNDRY','EAST LINK'],big:'SPRINGFIELD',small:'SPRINGFIELD TRANSIT',van:'SPRINGFIELD — DAY AND NIGHT',guard:'SPRINGFIELD SECURITY'},
 harbor:{neon:['PIER 9 STORES','DOCKSIDE GRILL','HARBOR MARINE','TIDE HOUSE'],board:['DOOR 1','DOOR 2','DOOR 3','DOOR 4'],big:'HUSTLE STAR LINE',small:'PIER 9 TERMINAL',van:'HUSTLE HARBOR — DAY AND NIGHT',guard:'HARBOR SECURITY'},
 garage:{neon:['TOWER PARKING','LEVEL P2','PAY HERE','LIFTS'],board:['BAY 1','BAY 2','BAY 3','LIFTS'],big:'LEVEL P2',small:'TOWER PARKING',van:'HUSTLE CITY — DAY AND NIGHT',guard:'TOWER SECURITY'},
 power:{neon:['CONTROL ROOM','SWITCHYARD','TURBINE HALL','LINE FOUR'],board:['LINE 1','LINE 2','LINE 3','LINE 4'],big:'EASTSIDE POWER',small:'EASTSIDE POWER AND LIGHT',van:'HUSTLE CITY — DAY AND NIGHT',guard:'EASTSIDE SECURITY'},
 roof:{neon:['HUSTLE CITY','PENTHOUSE','SKY LOUNGE','ROOF ACCESS'],board:['ROOF','PLANT','HELIPAD','STAIRS'],big:'THE TOWER',small:'TOWER ROOF',van:'HUSTLE CITY — DAY AND NIGHT',guard:'TOWER SECURITY'}};
function paintSigns(){
 const wd=WORDS[A.map]||WORDS.springfield;
 const c=document.createElement('canvas');c.width=2048;c.height=1024;const x=c.getContext('2d'),R={};for(const[n,a,b,w,h]of A.arena.head.signs)R[n]=[a,b,w,h];let sd=9;const rn=()=>(sd=(sd*16807)%2147483647)/2147483647;
 const on=(n,f)=>{const[a,b,w,h]=R[n];x.save();x.beginPath();x.rect(a,b,w,h);x.clip();x.translate(a,b);f(w,h);x.restore()};
 const txt=(t,px,py,s,col,f='Strike',al='center',mw)=>{x.font=s+'px '+f;x.textAlign=al;x.textBaseline='middle';x.fillStyle=col;x.fillText(t,px,py,mw)};
 const tube=(t,px,py,s,col,mw)=>{x.font=s+'px Strike';x.textAlign='center';x.textBaseline='middle';x.lineJoin='round';x.shadowColor=col;for(const[lw,bl,a]of[[s*.1,s*.3,.55],[s*.075,s*.12,.9]]){x.globalAlpha=a;x.shadowBlur=bl;x.strokeStyle=col;x.lineWidth=lw;x.strokeText(t,px,py,mw)}x.shadowBlur=0;x.globalAlpha=1;x.strokeStyle='#fff';x.lineWidth=s*.026;x.strokeText(t,px,py,mw)};
 // the city's own mark, a leaning H
 const mark=(a,b,s)=>{x.beginPath();[[20,12],[40,12],[34.7,38],[56.7,38],[62,12],[82,12],[67.4,84],[47.4,84],[53.3,55],[31.3,55],[25.4,84],[5.4,84]].forEach(([u,v],i)=>x[i?'lineTo':'moveTo'](a+u*s,b+v*s));x.closePath();x.fill()};
 const hue=actors.map(a=>a.color),wear=(w,h,k=1)=>{x.globalCompositeOperation='destination-out';for(let i=0;i<w*h/160*k;i++){x.globalAlpha=.1+rn()*.6;x.fillRect(rn()*w,rn()*h,1+rn()*5,1+rn()*2)}x.globalAlpha=1;x.globalCompositeOperation='source-over'};
 ['grid','skyline','foundry','east'].forEach((n,i)=>on(n,(w,h)=>{x.fillStyle='#07090d';x.fillRect(0,0,w,h);tube(wd.neon[i],w/2,h/2+4,86,hue[i],w-50)}));
 [0,1,2,3].forEach(i=>on('base'+i,(w,h)=>{x.fillStyle='#0b1016';x.fillRect(0,0,w,h);x.strokeStyle=hue[i];x.lineWidth=5;x.strokeRect(9,9,w-18,h-18);x.fillStyle=hue[i];x.fillRect(9,h-66,w-18,57);txt('0'+(i+1),w/2,h*.36,150,hue[i]);txt(wd.board[i],w/2,h-36,42,'#0b1016','Ops','center',w-40);x.globalAlpha=.25;x.fillStyle='#000';for(let y=0;y<h;y+=4)x.fillRect(0,y,w,1)}));
 [0,1,2,3].forEach(i=>on('shelf'+i,(w,h)=>{const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,'#ffe2ad');g.addColorStop(.5,'#c08a4e');g.addColorStop(1,'#3b2616');x.fillStyle=g;x.fillRect(0,0,w,h);for(let r=0;r<4;r++){const y=h*(.27+r*.235);x.fillStyle='rgba(20,10,4,.5)';x.fillRect(0,y-h*.2,w,h*.04);let px=6;while(px<w-10){const bw=8+rn()*22,bh=h*(.07+rn()*.11);x.fillStyle=['#8f3426','#2f5d78','#c9a23a','#51603a','#d8d2c2','#6b3f62','#23282e','#b86a2a'][rn()*8|0];x.globalAlpha=.9;x.fillRect(px,y-bh,bw,bh);x.fillStyle='rgba(255,240,210,.35)';x.fillRect(px+bw*.15,y-bh*.75,bw*.7,bh*.25);px+=bw+1+rn()*6}x.globalAlpha=1;x.fillStyle='#2b1a0e';x.fillRect(0,y,w,7);x.fillStyle='rgba(255,220,160,.55)';x.fillRect(0,y,w,2)}}));
 on('spring',(w,h)=>{txt(wd.big,w/2,h/2+6,128,'#dfe3e4','Strike','center',w-30);wear(w,h,.9)});on('transit',(w,h)=>{txt(wd.small,w/2,h/2+3,58,'#e8ebec','Ops','center',w-20);wear(w,h,.4)});
 on('route',(w,h)=>{x.fillStyle='#120a02';x.fillRect(0,0,w,h);txt('4 CITY LOOP',w/2,h/2+3,46,'#ffae2b','Code','center',w-16)});on('open',(w,h)=>tube('OPEN',w/2,h/2+3,62,'#ff4b3a',w-24));
 on('hazard',(w,h)=>{x.fillStyle='#c99a16';x.fillRect(0,0,w,h);x.fillStyle='#14161a';for(let i=-2;i<14;i++){x.beginPath();x.moveTo(i*44,h);x.lineTo(i*44+22,h);x.lineTo(i*44+22+h,0);x.lineTo(i*44+h,0);x.fill()}wear(w,h,1.4)});
 on('noentry',(w,h)=>{x.fillStyle='#e4e6e6';x.fillRect(6,6,w-12,h-12);x.fillStyle='#b32019';x.beginPath();x.arc(w/2,h*.4,46,0,TAU);x.fill();x.fillStyle='#fff';x.fillRect(w/2-32,h*.4-9,64,18);txt('NO ENTRY',w/2,h*.83,28,'#15181c','Ops','center',w-22);wear(w,h,.7)});
 on('fallout',(w,h)=>{x.fillStyle='#d4a514';x.fillRect(6,6,w-12,h-12);x.fillStyle='#14161a';x.fillRect(6,h-46,w-12,40);x.beginPath();x.moveTo(w/2,18);x.lineTo(w/2+58,h-58);x.lineTo(w/2-58,h-58);x.fill();txt('!',w/2,h*.46,62,'#d4a514','Strike');txt('LIVE AREA',w/2,h-26,30,'#d4a514','Ops','center',w-24);wear(w,h,.7)});
 [['CITY','UNDER','CURFEW','#ab2b22'],['SECTOR','PASS','REQUIRED','#1f4d68'],['REPORT','TO','CENTRAL','#3c4a2c'],['RED OPS','LIVE','TONIGHT','#c0801a']].forEach((t,i)=>on('post'+i,(w,h)=>{x.fillStyle='#d9d3c4';x.fillRect(5,5,w-10,h-10);x.fillStyle=t[3];x.fillRect(5,5,w-10,92);x.fillRect(16,h-52,w-32,6);txt(t[0],w/2,52,56,'#efe9da','Strike','center',w-30);txt(t[1],w/2,142,62,'#1b1d20','Strike','center',w-30);txt(t[2],w/2,204,46,t[3],'Strike','center',w-26);txt(wd.guard,w/2,h-28,18,'#33363a','Ops','center',w-30);x.fillStyle='rgba(60,50,30,.18)';for(let k=0;k<26;k++)x.fillRect(rn()*w,rn()*h,rn()*60,1);x.clearRect(rn()*w*.7,5,26,14);wear(w,h,.55)}));
 [0,1,2,3].forEach(i=>on('code'+i,(w,h)=>{txt(['SFDU 410 772 6','SKYU 226 018 3','FNDU 907 551 1','ELKU 338 204 9'][i],w/2,h/2+3,50,'#e9edee','Code','center',w-20);wear(w,h,.4)}));
 on('sfd',(w,h)=>{txt('S.F.D.',w/2,h/2+5,104,'#e4e6e2','Strike','center',w-20);wear(w,h,1)});
 on('volt',(w,h)=>{x.fillStyle='#e0b01c';x.beginPath();x.moveTo(w/2,6);x.lineTo(w-6,h-10);x.lineTo(6,h-10);x.fill();x.fillStyle='#16181b';x.beginPath();x.moveTo(70,34);x.lineTo(48,74);x.lineTo(64,74);x.lineTo(56,106);x.lineTo(84,62);x.lineTo(67,62);x.fill()});
 on('bio',(w,h)=>{x.fillStyle='#d8dad4';x.fillRect(10,10,w-20,h-20);x.fillStyle='#9c231c';x.fillRect(w/2-13,26,26,76);x.fillRect(26,h/2-13,76,26);wear(w,h,.8)});
 on('arrow',(w,h)=>{x.fillStyle='#e4e6e2';x.beginPath();x.moveTo(20,38);x.lineTo(150,38);x.lineTo(150,16);x.lineTo(232,48);x.lineTo(150,80);x.lineTo(150,58);x.lineTo(20,58);x.fill();wear(w,h,1)});
 on('truck',(w,h)=>{txt('FAST FREIGHT',w/2,h*.4,92,'#fff','Strike','center',w-30);txt(wd.van,w/2,h*.8,32,'#fff','Ops','center',w-60)});
 on('bill',(w,h)=>{const g=x.createLinearGradient(0,0,w,h);g.addColorStop(0,'#071c2b');g.addColorStop(1,'#0f5673');x.fillStyle=g;x.fillRect(0,0,w,h);x.fillStyle='#ffce39';x.beginPath();x.moveTo(w-210,0);x.lineTo(w,0);x.lineTo(w,h);x.lineTo(w-300,h);x.fill();txt('HUSTLE CITY OPS',40,86,104,'#fff','Strike','left',w*.6);txt('HOLD THE CITY',42,168,48,'#8fe6ff','Ops','left');x.fillStyle='#0a1016';mark(w-205,18,2.05)});
 on('graf0',(w,h)=>{x.lineJoin=x.lineCap='round';x.strokeStyle='#fff';x.lineWidth=11;x.beginPath();x.moveTo(24,120);x.lineTo(44,26);x.lineTo(104,34);x.moveTo(38,68);x.lineTo(88,72);x.stroke();x.lineWidth=4;for(let i=0;i<4;i++){x.beginPath();x.moveTo(30+i*18,96);x.lineTo(30+i*18+rn()*4,118+rn()*24);x.stroke()}wear(w,h,.5)});
 on('graf1',(w,h)=>{txt('HOLD THE LINE',w/2,h/2+2,56,'#fff','Strike','center',w-20);wear(w,h,1)});on('white',(w,h)=>{x.fillStyle='#fff';x.fillRect(0,0,w,h)});on('plate',(w,h)=>{x.fillStyle='#dfe4e6';x.fillRect(2,2,w-4,h-4);txt('SFD 417',w/2,h/2+2,32,'#17324a','Code','center',w-12)});
 on('num',()=>{x.fillStyle='#fff';mark(0,0,1)});
 return c
}
function paintRoad(n){ // red: white paint, green: yellow paint, blue: surface (0 asphalt, .5 indoor floor, 1 paving)
 const c=document.createElement('canvas');c.width=c.height=n;const x=c.getContext('2d',{alpha:false}),k=n/48;x.setTransform(k,0,0,k,n/2,n/2);let sd=5;const rn=()=>(sd=(sd*16807)%2147483647)/2147483647;
 const r=(a,b,w,h,f)=>{x.fillStyle=f;x.fillRect(a-w/2,b-h/2,w,h)};
 const W='#ff0000',Y='#00ff00',FL='#000080',PV='#0000ff',AS='#000';const line=(x0,z0,x1,z1,w,c)=>{x.strokeStyle=c;x.lineWidth=w;x.beginPath();x.moveTo(x0,z0);x.lineTo(x1,z1);x.stroke()},frame=(a,b,w,h,lw,c)=>{x.strokeStyle=c;x.lineWidth=lw;x.strokeRect(a-w/2,b-h/2,w,h)},hatch=(a,b,w,h,c,st=.8)=>{x.save();x.beginPath();x.rect(a-w/2,b-h/2,w,h);x.clip();for(let q=-h;q<w+h;q+=st)line(a-w/2+q,b+h/2,a-w/2+q+h,b-h/2,.16,c);x.restore();frame(a,b,w,h,.12,c)},
  word=(t,a,b,s,rot,c,mw)=>{x.save();x.translate(a,b);x.rotate(rot);x.scale(1,-1);x.font=s+'px Strike';x.textAlign='center';x.textBaseline='middle';x.fillStyle=c;x.fillText(t,0,0,mw);x.restore()},arrow=(a,b,rot,c)=>{x.save();x.translate(a,b);x.rotate(-rot);x.fillStyle=c;x.beginPath();x.moveTo(-.12,-1.5);x.lineTo(.12,-1.5);x.lineTo(.12,.5);x.lineTo(.42,.5);x.lineTo(0,1.5);x.lineTo(-.42,.5);x.lineTo(-.12,.5);x.fill();x.restore()},add=()=>{x.globalCompositeOperation='lighter'};
 const plan={
 springfield(){r(0,0,48,48,'#0000ff');r(0,0,8,48,'#000');r(0,0,48,8,'#000');x.fillStyle='#0000ff';x.beginPath();x.arc(0,0,5.5,0,TAU);x.fill();
 x.globalCompositeOperation='lighter';const W='#ff0000',Y='#00ff00';
 for(let i=0;i<4;i++){x.save();x.rotate(-i*Math.PI/2); // same turn as the map quarters
  x.globalCompositeOperation='source-over';r(-11,-14.5,6.9,7.3,'#000080');x.globalCompositeOperation='lighter';
  for(let z=-21.4;z<-6;z+=2.6)r(0,z,.13,1.5,Y);for(const s of[-1,1]){r(s*3.72,-14,.1,16.4,W);for(let j=0;j<4;j++)r(s*(.5+j*.92),-7.1,.5,1.5,W)}r(2,-8.55,3.4,.28,W);
  x.font='1.15px Strike';x.textAlign='center';x.fillStyle=W;x.save();x.translate(-2,-17.6);x.fillText('SLOW',0,.4,2.8);x.restore();
  // base mark, service bay, arrows
  x.strokeStyle=W;x.lineWidth=.12;x.beginPath();x.arc(-19,-19,2.62,0,TAU);x.stroke();x.lineWidth=.05;x.beginPath();x.arc(-19,-19,2.8,0,TAU);x.stroke();x.save();x.translate(-19,-19);x.rotate(Math.PI*1.25);x.beginPath();x.moveTo(0,-1.15);x.lineTo(.85,.35);x.lineTo(0,.0);x.lineTo(-.85,.35);x.fill();x.restore();
  x.lineWidth=.1;x.strokeRect(-21.5,-13.1,5.4,2.2);x.save();x.beginPath();x.rect(-13.9,-7.2,5,1.6);x.clip();for(let q=0;q<12;q++){x.beginPath();x.moveTo(-15+q*.8,-5.4);x.lineTo(-13.4+q*.8,-7.4);x.lineWidth=.16;x.strokeStyle=Y;x.stroke()}x.restore();
  x.strokeStyle=W;for(let q=0;q<4;q++){x.lineWidth=.09;x.beginPath();x.moveTo(-21.9+q*2.6,-8.4);x.lineTo(-21.9+q*2.6,-5.2);x.stroke()}x.restore()}
 x.strokeStyle=W;x.lineWidth=.1;x.beginPath();x.arc(0,0,3.4,0,TAU);x.stroke();x.strokeStyle=Y;x.lineWidth=.22;x.setLineDash([.6,.34]);x.beginPath();x.arc(0,0,2.55,0,TAU);x.stroke();x.setLineDash([]);},
 harbor(){r(0,0,48,48,AS);r(0,0,23.6,11.6,FL);r(0,22.6,48,2.8,PV);add();
  for(const z of[-10.2,-21.6])line(-22,z,22,z,.12,Y);for(let k=0;k<7;k++)frame(-18+k*6,-15.8,5.4,2.4,.08,W);for(let k=0;k<6;k++)word('0'+(k+1),-18+k*6,-13.6,1.1,0,W,2);
  hatch(17.15,-7.5,6,3,Y);hatch(-17.15,7.5,6,3,Y);frame(0,0,23,11,.12,Y);for(const x0 of[-14,14])arrow(x0,-1+x0*.0,x0>0?-Math.PI/2:Math.PI/2,W);
  for(const z of[9.9,12.5,19.3,21.7])line(-23,z,23,z,.1,Y);for(let k=0;k<16;k++)line(-22+k*3,19.4,-21+k*3,21.6,.14,Y);word('PIER 9',-1,9.2+.0,1.2,0,W,6);word('KEEP CLEAR',12,16.6,1.1,0,W,7)},
 garage(){r(0,0,48,48,FL);add();const bays=(a,d)=>{for(let z=-22;z<=22;z+=3.2)line(a,z,a+d*5,z,.1,W);line(a+d*5,-22,a+d*5,22,.06,W)};bays(-23,1);bays(-8,-1);bays(-7.4,1);bays(7.4,-1);bays(8,1);bays(23,-1);
  for(const[a,b,q]of[[-15.4,-18.6,0],[-15.4,-5.4,0],[-15.4,14,0],[-1.6,14.4,Math.PI],[1.4,-6,Math.PI],[15.4,-14.2,0],[15.4,1.6,0]])arrow(a,b,q,Y);hatch(-7.7,17.65,3,6.4,Y);hatch(7.7,-17.65,3,6.4,Y);word('P2',-15.4,-1.4,2.4,0,W,4);word('P2',15.4,14,2.4,0,W,4);word('SLOW',0,-14.6,1.5,0,W,4);hatch(17.4,21.6,6,1.8,Y);word('LIFTS',17.4,19.6,1.2,0,W,5)},
 power(){r(0,0,48,48,AS);r(0,16.2,20,13.4,FL);r(0,0,14,14,PV);r(0,-15,4.6,17,PV);r(-13,0,14,3,PV);r(13,0,14,3,PV);for(const q of[-1,1])for(const z of[1.4,-7.6])r(q*18.2,z,4.4,3.4,PV);add();
  for(const q of[-1,1]){line(q*2.6,-23,q*2.6,-7,.12,Y);line(q*7,-1.7,q*20,-1.7,.12,Y);line(q*7,1.7,q*13,1.7,.12,Y);hatch(q*20.2,-2.8,4,4.6,Y);word('LINE '+(q<0?1:2),q*12,0,1.2,0,W,4)}hatch(0,8.6,5.2,1.6,Y);hatch(-14.4,-17.4,4,3,Y);word('LINE 3',-10,-20.6,1.2,0,W,4);word('DANGER',0,-9.4,1.2,0,Y,4);frame(0,0,13.4,13.4,.1,W)},
 roof(){r(0,0,48,48,AS);r(-15.6,12.5,14.8,21,FL);r(-18.6,-18.7,8.8,8.6,FL);r(-3.4,-5,3,34,PV);r(6,-4,34,2.6,PV);r(-12,-1,16,2.6,PV);x.fillStyle='#000040';x.beginPath();x.arc(8.4,8.6,6.6,0,TAU);x.fill();add();
  x.strokeStyle=W;x.lineWidth=.3;x.beginPath();x.arc(8.4,8.6,5.5,0,TAU);x.stroke();x.strokeStyle=Y;x.lineWidth=.18;x.beginPath();x.arc(8.4,8.6,6.15,0,TAU);x.stroke();for(const q of[-1,1])line(8.4+q*1.45,6.2,8.4+q*1.45,11,.66,W);line(6.95,8.6,9.85,8.6,.66,W);
  for(const q of[-1,1])line(-3.4+q*1.5,-22,-3.4+q*1.5,12,.08,Y);word('NO STEP',13,-12.6,1,0,Y,4)}
 };
 (plan[A.map]||plan.springfield)();x.globalCompositeOperation='source-over';
 // wear: knocks paint off, keeps the surface channel
 x.globalCompositeOperation='multiply';for(let i=0;i<5200;i++){x.fillStyle=rn()<.5?'#6060ff':'#a0a0ff';x.fillRect(rn()*48-24,rn()*48-24,.03+rn()*.34,.02+rn()*.07)}for(let i=0;i<60;i++){x.strokeStyle='#8c8cff';x.lineWidth=.12+rn()*.16;x.beginPath();const h=rn()<.5,q=(rn()-.5)*6.6;x.moveTo(h?-24:q,h?q:-24);x.lineTo(h?24:q+rn()-.5,h?q+rn()-.5:24);x.stroke()}
 return c
}
// Seed each octave separately. The quintic kernel keeps slopes and curvature
// continuous. Stop at Nyquist, including on the smaller equipment textures.
function noiseField(n,f,oct,seed,tile=false,persistence=.5){
 const out=new Float32Array(n*n),fade=x=>x*x*x*(10+x*(6*x-15));
 let sum=0,amp=1;
 for(let k=0;k<oct&&f<=n/2;k++,f*=2){
  const side=f+1,grid=new Float32Array(side*side);
  const salt=Math.imul(seed,1274126177)^Math.imul(k+1,0x9e3779b1);
  for(let y=0;y<=f;y++)for(let x=0;x<=f;x++){
   let h=Math.imul(tile?x%f:x,374761393)+Math.imul(tile?y%f:y,668265263)+salt|0;
   h=Math.imul(h^h>>>13,1274126177);grid[y*side+x]=((h^h>>>16)>>>0)/4294967296;
  }
  const mix=new Float32Array(n),index=new Uint16Array(n);
  for(let i=0;i<n;i++){const v=(i+.5)*f/n;index[i]=v|0;mix[i]=fade(v-index[i])}
  for(let y=0;y<n;y++){
   const j=side*index[y],t=mix[y];
   for(let x=0;x<n;x++){
    const i=j+index[x],u=mix[x],a=grid[i]+(grid[i+1]-grid[i])*u,b=grid[i+side]+(grid[i+side+1]-grid[i+side])*u;
    out[y*n+x]+=amp*(a+t*(b-a));
   }
  }
  sum+=amp;amp*=persistence
 }
 for(let i=0;i<out.length;i++)out[i]/=sum||1;
 return out
}
// Refract a grid of vertical rays through periodic waves once at setup.
// Store signed slope and receiver irradiance together for filtered moving water.
function poolField(){
 const n=192,N=n*n,depth=23,dx=new Float32Array(N),dz=new Float32Array(N);
 const flux=new Float32Array(N),pixels=new Uint8Array(4*N);
 const waves=[[6,3,.046,1.2],[-5,8,.041,.7],[4,-9,.029,.43],[9,7,.027,2.3],[12,-3,.018,.5],[-2,-14,.016,2.8],[13,11,.01,.38]];
 for(const [u,v,s,phase]of waves){
  const h=s/Math.hypot(u,v);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const i=x+y*n,w=Math.cos((x*u+y*v)*TAU/n+phase)*h;dx[i]+=w*u;dz[i]+=w*v
  }
 }
 for(let i=0;i<N;i++){
  // Shallow-angle Snell refraction. Splat bilinearly across tile boundaries.
  const t=depth*(1-1/1.333),x=n+i%n-dx[i]*t,y=n+Math.floor(i/n)-dz[i]*t;
  const a=Math.floor(x),b=Math.floor(y),fx=x-a,fy=y-b,r=b%n*n,s=(b+1)%n*n,j=a%n,k=(a+1)%n;
  flux[r+j]+=(1-fx)*(1-fy);flux[r+k]+=fx*(1-fy);flux[s+j]+=(1-fx)*fy;flux[s+k]+=fx*fy
 }
 for(let i=0;i<N;i++){
  pixels[4*i]=clamp(Math.round(127.5+dx[i]*860),0,255);
  pixels[4*i+1]=clamp(Math.round(127.5+dz[i]*860),0,255);
  pixels[4*i+2]=clamp(Math.round(96*flux[i]),0,255);pixels[4*i+3]=255
 }
 return {w:n,h:n,data:pixels}
}
// ------------------------------------------------------------------ static geometry
function buildWorld(){
 const{head:h,out:b}=A.arena;const make=(q,n,ix,st)=>{const s=st?24:20,buf=new ArrayBuffer(n*s),i16=new Int16Array(buf),i8=new Int8Array(buf),u8=new Uint8Array(buf),u16=new Uint16Array(buf);
  for(let i=0;i<n;i++){const o=i*s,w=o>>1;i16[w]=b[q][i];i16[w+1]=b[q+1][i];i16[w+2]=b[q+2][i];i16[w+3]=b[q+9][i];i8[o+8]=b[q+3][i];i8[o+9]=b[q+4][i];if(!st){u8[o+10]=A.upper[2*i];u8[o+11]=A.upper[2*i+1]}u8[o+12]=b[q+5][i];u8[o+13]=b[q+6][i];u8[o+14]=b[q+7][i];u8[o+15]=b[q+8][i];u16[w+8]=b[q+10][i];u16[w+9]=b[q+11][i];if(st){u16[w+10]=b[q+12][i];u16[w+11]=b[q+13][i]}}
  const v=gl.createVertexArray();gl.bindVertexArray(v);const vb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,buf,gl.STATIC_DRAW);const ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,ix,gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,4,gl.SHORT,false,s,0);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,2,gl.BYTE,true,s,8);gl.enableVertexAttribArray(5);gl.vertexAttribPointer(5,2,gl.UNSIGNED_BYTE,false,s,10);gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,4,gl.UNSIGNED_BYTE,true,s,12);gl.enableVertexAttribArray(3);gl.vertexAttribPointer(3,2,gl.UNSIGNED_SHORT,true,s,16);if(st){gl.enableVertexAttribArray(4);gl.vertexAttribPointer(4,2,gl.UNSIGNED_SHORT,true,s,20)}gl.bindVertexArray(null);return{v,i16,s,buf:[vb,ib]}};
 const w=make(0,h.nv,b[12],false),s=make(13,h.sv,b[27],true);world={vao:w.v,buf:w.buf,i16:w.i16,idx:b[12],n:h.ni,chunks:h.chunks.map(c=>({...c,cx:(c.lo[0]+c.hi[0])/2,cy:(c.lo[1]+c.hi[1])/2,cz:(c.lo[2]+c.hi[2])/2,r:Math.hypot(c.hi[0]-c.lo[0],c.hi[1]-c.lo[1],c.hi[2]-c.lo[2])/2,d:0}))};signs={vao:s.v,buf:s.buf,n:h.si};
 for(const c of world.chunks)c.sort=c.k==='ground'||c.k==='outer'?1:0;
 // window glass
 const g=[];const q=(a,b2,c,d,n)=>{for(const p of[a,b2,c,a,c,d])g.push(...p,...n)};for(const p of panes){const{l,r,b:z0,t:z1,y,h:y1}=p,tram=p.of.kind!=='store',along=(p.of.side%2)===0;if(tram||along){q([l,y,z0],[r,y,z0],[r,y1,z0],[l,y1,z0],[0,0,-1]);q([r,y,z1],[l,y,z1],[l,y1,z1],[r,y1,z1],[0,0,1])}if(tram||!along){q([l,y,z1],[l,y,z0],[l,y1,z0],[l,y1,z1],[-1,0,0]);q([r,y,z0],[r,y,z1],[r,y1,z1],[r,y1,z0],[1,0,0])}}
 const v=gl.createVertexArray();gl.bindVertexArray(v);const vb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(g),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,24,0);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.FLOAT,false,24,12);gl.bindVertexArray(null);glass={vao:v,buf:[vb],n:g.length/6};
}
// Exact spot on the visible model where a bullet lands. Triangles are kept in a 1 m grid.
const mesh=(()=>{let grid=null;const S=1,O=26,NX=52,NY=7;
 function init(){grid=Array.from({length:NX*NX*NY},()=>[]);const{i16,idx}=world,ch=world.chunks;for(const c of ch){if(/^(city|far|tower|shaft|outer|ground)/.test(c.k))continue;for(let t=c.s;t<c.s+c.n;t+=3){let a=[1e9,1e9,1e9],b=[-1e9,-1e9,-1e9];for(let e=0;e<3;e++){const v=idx[t+e]*10;for(let k=0;k<3;k++){const q=i16[v+k]/256;if(q<a[k])a[k]=q;if(q>b[k])b[k]=q}}
   const x0=Math.max(0,Math.floor(a[0]+O)),x1=Math.min(NX-1,Math.floor(b[0]+O)),z0=Math.max(0,Math.floor(a[2]+O)),z1=Math.min(NX-1,Math.floor(b[2]+O)),y0=Math.max(0,Math.floor(a[1])),y1=Math.min(NY-1,Math.floor(b[1]));if((x1-x0+1)*(z1-z0+1)*(y1-y0+1)>400)continue;for(let y=y0;y<=y1;y++)for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++)grid[(y*NX+z)*NX+x].push(t)}}}
 function hit(x,y,z,dx,dy,dz,back,fwd,opaque=false){if(!grid)return null;const{i16,idx}=world;let best=back+fwd,r=null;x-=dx*back;y-=dy*back;z-=dz*back;const seen=new Set();for(let s=0;s<=best+.5;s+=.45){const cx=Math.floor(x+dx*s+O),cz=Math.floor(z+dz*s+O),cy=Math.floor(y+dy*s);if(cx<0||cz<0||cx>=NX||cz>=NX||cy<0||cy>=NY)continue;const k=(cy*NX+cz)*NX+cx;if(seen.has(k))continue;seen.add(k);
   for(const t of grid[k]){const a=idx[t]*10,b=idx[t+1]*10,c=idx[t+2]*10,ax=i16[a]/256,ay=i16[a+1]/256,az=i16[a+2]/256,e1x=i16[b]/256-ax,e1y=i16[b+1]/256-ay,e1z=i16[b+2]/256-az,e2x=i16[c]/256-ax,e2y=i16[c+1]/256-ay,e2z=i16[c+2]/256-az,px=dy*e2z-dz*e2y,py=dz*e2x-dx*e2z,pz=dx*e2y-dy*e2x,det=e1x*px+e1y*py+e1z*pz;if(Math.abs(det)<1e-9)continue;const iv=1/det,sx=x-ax,sy=y-ay,sz=z-az,u=(sx*px+sy*py+sz*pz)*iv;if(u<0||u>1)continue;const qx=sy*e1z-sz*e1y,qy=sz*e1x-sx*e1z,qz=sx*e1y-sy*e1x,v=(dx*qx+dy*qy+dz*qz)*iv;if(v<0||u+v>1)continue;const w=(e2x*qx+e2y*qy+e2z*qz)*iv;if(w<.001||w>=best)continue;if(opaque)return true;let nx=e2y*e1z-e2z*e1y,ny=e2z*e1x-e2x*e1z,nz=e2x*e1y-e2y*e1x;const l=Math.hypot(nx,ny,nz);if(l<1e-9)continue;nx/=l;ny/=l;nz/=l;if(nx*dx+ny*dy+nz*dz>0)continue;best=w;r={x:x+dx*w,y:y+dy*w,z:z+dz*w,nx,ny,nz,mat:i16[a+3]}}}return r}
 // The impact grid also catches trim and facade geometry missing from
 // collision boxes. Test either face for cover, and stop on the first hit.
 function occludes(x,y,z,dx,dy,dz){
  const length=Math.hypot(dx,dy,dz);
  return length>.015&&!!hit(x,y,z,dx/length,dy/length,dz/length,0,length-.005,true)
 }
 return{init,hit,occludes}})();
// ------------------------------------------------------------------ probes: light in the air, for people, weapons, smoke
const probeHeights=[.35,1.05,1.75,3.1];
function probe(x,y,z,o){const P=A.probes,fx=clamp(x+24,0,47.999),fz=clamp(z+24,0,47.999),H=probeHeights;let j=0;while(j<2&&y>H[j+1])j++;const fy=clamp((y-H[j])/(H[j+1]-H[j]),0,1),xi=fx|0,zi=fz|0,a=fx-xi,b=fz-zi;for(let k=0;k<7;k++)o[k]=0;
 for(let q=0;q<8;q++){const X=xi+(q&1),Z=zi+(q>>1&1),J=j+(q>>2),w=((q&1)?a:1-a)*((q&2)?b:1-b)*((q&4)?fy:1-fy);if(w<=0)continue;const i=((J*49+Z)*49+X)*7;for(let k=0;k<3;k++){const c=P[i+k]/255;o[k]+=c*c*c*6*w;o[3+k]+=(P[i+3+k]/127.5-1)*w}o[6]+=P[i+6]/255*w}return o}
// A local 360 degree reflection field. Cast primary and moon visibility rays
// against the district solids, even for objects behind the player or off screen.
// Premultiply by coverage so open rays filter smoothly into the HDR environment.
const reflectance=[[.29,.31,.34],[.40,.18,.12],[.26,.32,.39],[.22,.34,.46],[.16,.18,.22]];
function rayField(w){
 const h=w>>1,dir=new Float32Array(w*h*3);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const a=((x+.5)/w-.5)*Math.PI*2,b=((y+.5)/h-.5)*Math.PI,j=(y*w+x)*3;
  dir[j]=Math.sin(a)*Math.cos(b);dir[j+1]=Math.sin(b);dir[j+2]=Math.cos(a)*Math.cos(b)
 }
 return {w,h,dir,pixels:new Uint8Array(w*h*4),lit:new Float32Array(7)}
}
function castField(field,c,lo,hi){
 const {dir,pixels,lit}=field,M=A.moon;
 for(let i=lo;i<hi;i++){
  const j=3*i,k=4*i,dx=dir[j],dy=dir[j+1],dz=dir[j+2];
  let hit=Ops.trace(c.x,c.y,c.z,dx,dy,dz,18);
  const lid=place.roof&&dy>0?(place.roof-c.y)/dy:Infinity;
  if(lid>0&&lid<(hit?.t??18))hit={nx:0,ny:-1,nz:0,t:lid,m:0};
  if(!hit){pixels.fill(0,k,k+4);continue}
  // Ops.trace reuses its result. Copy before casting the secondary shadow ray.
  const {nx,ny,nz,t,m}=hit;
  const x=c.x+t*dx+.04*nx,y=c.y+t*dy+.04*ny,z=c.z+t*dz+.04*nz;
  const a=reflectance[m]||reflectance[0],cover=Math.min(1,(18-t)/8)*(m===3?.34:.84);
  probe(x,y,z,lit);
  let moon=Math.max(0,nx*M[0]+ny*M[1]+nz*M[2]);
  if(place.roof||moon>0&&Ops.trace(x,y,z,M[0],M[1],M[2],48))moon=0;
  const ambient=.64+.56*Math.max(0,nx*lit[3]+ny*lit[4]+nz*lit[5]);
  for(let l=0;l<3;l++){
   const rad=a[l]*(lit[l]*ambient+moon*(l===0?.34:l===1?.47:.76)+.035);
   pixels[k+l]=Math.round(255*cover*rad/(1+rad))
  }
  pixels[k+3]=Math.round(255*cover)
 }
}
function localRays(c,p){
 if(!T.spec)return;
 const slot=p.id<0?4:p.id,maps=U.fields??=[],w=[16,24,32,48][tierNow];
 let a=maps[slot];
 if(!a||a.w!==w){
  if(a)gl.deleteTexture(a.tex);
  a=maps[slot]=rayField(w);
  a.tex=tex({w,h:a.h,mip:true,wrap:gl.REPEAT,wrapT:gl.CLAMP_TO_EDGE})
 }
 U.nearMap=a.tex;
 const gates=Ops.gates.reduce((n,g)=>2*n+Number(g.shut),0),size=w*a.h;
 const reset=a.map!==A.map||a.gates!==gates||Math.hypot(a.x-c.x,a.y-c.y,a.z-c.z)>2;
 if(reset||!a.cursor){
  if(!reset&&Math.hypot(a.x-c.x,a.y-c.y,a.z-c.z)<.18)return;
  a.map=A.map;a.gates=gates;a.x=c.x;a.y=c.y;a.z=c.z;a.cursor=0
 }
 // Spread updates over moving frames. Upload complete fields only.
 const end=reset?size:Math.min(size,a.cursor+Math.max(96,size>>2));
 castField(a,a,a.cursor,end);a.cursor=end;
 if(end<size)return;
 a.cursor=0;bind(15,a.tex);
 gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,w,a.h,gl.RGBA,gl.UNSIGNED_BYTE,a.pixels);
 gl.generateMipmap(gl.TEXTURE_2D)
}
// ------------------------------------------------------------------ live lights and their shadows
const OUT=new Set(['edge','corr','hull','deck','brick','parapet']);
const lights=[],polarD=new Float32Array(512*8*4);
function addLight(x,y,z,r,c,I,shadow=true){lights.push({x,y,z,r,c,I,shadow})}
function polarRow(row,L,g,me){const o=row*2048,D=polarD,hl=L.y;for(let i=0;i<512;i++){D[o+i*4]=1e3;D[o+i*4+1]=-1e3;D[o+i*4+2]=1e3;D[o+i*4+3]=-1e3}
 const put=(i,d,s)=>{const k=o+(i&511)*4;if(d<D[k]){if(D[k+1]>s){D[k+2]=D[k];D[k+3]=D[k+1]}D[k]=d;D[k+1]=s}else if(s>D[k+1]&&(s>D[k+3]||d<D[k+2])){D[k+2]=d;D[k+3]=s}};
 for(const b of boxes){if(OUT.has(b.kind))continue;const x0=b.l-L.x,x1=b.r-L.x,z0=b.b-L.z,z1=b.t-L.z;if(x0<0&&x1>0&&z0<0&&z1>0)continue;const near=Math.hypot(Math.max(x0,0,-x1),Math.max(z0,0,-z1));if(near>L.r)continue;let c=Math.atan2((x0+x1)/2,(z0+z1)/2),lo=9,hi=-9;for(const x of[x0,x1])for(const z of[z0,z1]){const a=wrap(Math.atan2(x,z)-c);if(a<lo)lo=a;if(a>hi)hi=a}
  const i0=Math.floor((c+lo)*81.4873309+512),i1=Math.ceil((c+hi)*81.4873309+512);for(let i=i0;i<=i1;i++){const a=(i-512)/81.4873309,dx=Math.sin(a),dz=Math.cos(a),ix=1/(dx||1e-9),iz=1/(dz||1e-9),t=Math.max(Math.min(x0*ix,x1*ix),Math.min(z0*iz,z1*iz)),u=Math.min(Math.max(x0*ix,x1*ix),Math.max(z0*iz,z1*iz));if(u<t||t<=0)continue;put(i,t,(b.h-hl)/t)}}
 for(const p of g.players){if(p.dead||p.away||p.id===3&&p.active>0||Math.hypot(p.x-L.x,p.z-L.z)<.75)continue;const dx=p.x-L.x,dz=p.z-L.z,d=Math.hypot(dx,dz);if(d>L.r)continue;const h=Math.asin(Math.min(.95,.24/d)),c=Math.atan2(dx,dz),i0=Math.floor((c-h)*81.4873309+512),i1=Math.ceil((c+h)*81.4873309+512);for(let i=i0;i<=i1;i++)put(i,d-.1,(p.y+p.eye+.12-hl)/d)}
}
// ------------------------------------------------------------------ set up
function init(canvas){
 if(ready)return Promise.resolve();if(loading)return loading;cv=canvas;
 return loading=(async()=>{
  const [[d,m,r,s,mo]]=await Promise.all([
   Promise.all([district(place.name),Load.image('art/matter.webp'),Load.image('art/relief.webp'),Load.image('art/sky.webp'),Load.image('art/moon.webp')]),
   Promise.all(hooks.init.map(h=>h.load&&h.load()))
  ]);Object.assign(A,d,{matter:m,relief:r,sky:s,moonI:mo});
  try{await Promise.all(['Ops','Strike','Code'].map(f=>document.fonts.load('40px '+f)))}catch{}
  await setup()
 })().catch(e=>{loading=null;throw e})
}
const rest=()=>new Promise(r=>setTimeout(r,0));
// The files of one district: its model, its baked light, and the light in its air
async function district(name){const d='art/'+(name==='springfield'?'':name+'/');const[a,l,g,p,upper]=await Promise.all([Load.pack(d+'arena.bin'),Load.image(d+'light.webp'),Load.image(d+'glow.webp'),Load.file(d+'probes.bin'),Load.file(d+'upper.bin').then(Load.inflate)]);
 if(upper.length!==a.head.nv*2)throw Error('Upper lighting data does not match '+name);
 return{map:name,arena:a,light:l,glow:g,probes:p,upper}}
const fetched={};
const prefetch=name=>fetched[name]??=district(name).catch(e=>{delete fetched[name];throw e});
// Leave one district and enter another. Rules and picture change together.
async function travel(name){
 if(!ready){Ops.useMap(name);return}
 if(A.map===name){Ops.useMap(name);return}
 const d=await prefetch(name);delete fetched[name];Ops.useMap(name);for(const t of[U.lm,U.ld,U.sign,U.paint,U.wet])gl.deleteTexture(t);dropWorld();Object.assign(A,d);await rest();await enter();
 updateWorldPrograms();bakeSun();bakeEnv();for(const h of hooks.init)h.enter&&h.enter(api)
}
async function enter(){
 // Reuse the existing wetness fetch for the Blender contact term. No extra pass or sampler.
 const n=384,packed=new Uint8Array(n*n*2);
 // Use the same map mask for surface shading, steps and impacts. The floor
 // channel is kept separate from lane markings and the baked contact texture.
 const road=paintRoad(2048),canvas=document.createElement('canvas');canvas.width=canvas.height=n;
 const ctx=canvas.getContext('2d',{alpha:false});ctx.drawImage(road,0,0,n,n);
 const surface=ctx.getImageData(0,0,n,n).data,seed=({springfield:3,harbor:37,garage:51,power:73,roof:95})[A.map]||3;
 const a=noiseField(n,9,5,seed),b=noiseField(n,30,3,seed+5);
 A.wetNoise=new Uint8Array(n*n);A.wetFloor=new Uint8Array(n*n);
 for(let i=0;i<n*n;i++){
  const blue=surface[4*i+2]/255,inside=blue>.22&&blue<.78;
  const wet=inside?0:clamp(1.17*a[i]+.29*b[i]-.215,0,1);
  A.wetNoise[i]=Math.round(wet*255);
  A.wetFloor[i]=wet>(blue>=.78?.675:.61)?1:0
 }
 const ao=await Load.inflate(Uint8Array.from(atob(groundBake[A.map]),c=>c.charCodeAt(0)));
 if(ao.length!==n*n)throw Error('Ground lighting: '+A.map);
 for(let i=0;i<n*n;i++){packed[2*i]=A.wetNoise[i];packed[2*i+1]=ao[i]}
 U.wet=tex({w:n,h:n,f:[gl.RG8,gl.RG,gl.UNSIGNED_BYTE],data:packed,mip:true});
 U.lm=tex({src:A.light});U.ld=tex({src:A.glow});await rest();U.sign=tex({src:paintSigns(),flip:true,pre:false,mip:true,aniso:8});U.paint=tex({src:road,mip:true,aniso:8,flip:false});await rest();
 buildWorld();await rest();mesh.init();Ops.place.occludes=mesh.occludes;A.indoor=!!place.roof;A.lamps=A.arena.head.lamps;A.cones=A.arena.head.cones;A.moon=A.arena.head.moon
}
function dropWorld(){for(const o of[world,signs,glass])if(o){gl.deleteVertexArray(o.vao);for(const b of o.buf||[])gl.deleteBuffer(b)}}
async function setup(){
 gl=cv.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false,powerPreference:'high-performance',preserveDrawingBuffer:false});
 if(!gl)throw Error('This browser needs WebGL 2. Open the game in Chrome or Safari with graphics acceleration on.');
 glLimits.scope=Math.min(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),gl.getParameter(gl.MAX_TEXTURE_SIZE));
 glLimits.viewport=Math.min(...gl.getParameter(gl.MAX_VIEWPORT_DIMS));
 A.aniso=gl.getExtension('EXT_texture_filter_anisotropic');A.anisoMax=A.aniso?gl.getParameter(A.aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT):1;A.par=gl.getExtension('KHR_parallel_shader_compile');gl.getExtension('OES_texture_float_linear');
 frameU=gl.createBuffer();gl.bindBuffer(gl.UNIFORM_BUFFER,frameU);gl.bufferData(gl.UNIFORM_BUFFER,F.byteLength,gl.DYNAMIC_DRAW);gl.bindBufferBase(gl.UNIFORM_BUFFER,0,frameU);quadV=gl.createVertexArray();
 // material arrays: 4 x 4 sheet cut into 16 layers
 const sheet=(im,srgb)=>{const n=im.naturalWidth/4,t=gl.createTexture();gl.activeTexture(gl.TEXTURE15);gl.bindTexture(gl.TEXTURE_2D_ARRAY,t);const lv=Math.floor(Math.log2(n))+1;gl.texStorage3D(gl.TEXTURE_2D_ARRAY,lv,srgb?gl.SRGB8_ALPHA8:gl.RGBA8,n,n,16);const c=document.createElement('canvas');c.width=c.height=n;const x=c.getContext('2d',{alpha:false,willReadFrequently:false});gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
  for(let i=0;i<16;i++){x.drawImage(im,(i%4)*n,(i>>2)*n,n,n,0,0,n,n);gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,i,n,n,1,gl.RGBA,gl.UNSIGNED_BYTE,c)}gl.generateMipmap(gl.TEXTURE_2D_ARRAY);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_T,gl.REPEAT);return t};
 U.alb=sheet(A.matter,true);await rest();U.rel=sheet(A.relief,false);await rest();
 U.plate=tex({src:A.sky,wrap:gl.REPEAT,wrapT:gl.CLAMP_TO_EDGE,mip:true});
 U.pool=tex({...poolField(),mip:true,wrap:gl.REPEAT});
 const clouds=noiseField(384,9,6,137,true);
 U.vapor=tex({w:384,h:384,f:[gl.R8,gl.RED,gl.UNSIGNED_BYTE],data:Uint8Array.from(clouds,x=>Math.round(x*255)),mip:true,wrap:gl.REPEAT});U.moon=tex({src:A.moonI});await rest();

 U.polar=tex({w:512,h:8,f:[gl.RGBA32F,gl.RGBA,gl.FLOAT],data:polarD,min:gl.NEAREST,mag:gl.NEAREST});
 await enter();
 fbo={};tierNow=-1;for(const h of hooks.init)await(h.setup&&h.setup(api));setTier(A.tier??2);bakeEnv();ready=true;lost=false
}
function programs(){
 const L={LMR:'6.0',LITE:0,GROUND:0,MIRROR:0,FACADE:0};
 U.p={world:prog(worldVS,worldFS,{...L,FACADE:1},'world'),ground:prog(worldVS,worldFS,{...L,GROUND:1,MIRROR:T.mirror?1:0},'ground'),lite:prog(worldVS,worldFS,{...L,LITE:1,FACADE:1,NORMALX:1},'lite'),
  sign:prog(worldVS,signFS,L,'sign'),signLite:prog(worldVS,signFS,{...L,LITE:1},'signLite'),depth:prog(depthVS,nilFS,{},'depth'),panorama:prog(fullVS,panoramaFS,{},'panorama'),sky:prog(skyVS,skyFS,{LITE:0},'sky'),skyLite:prog(skyVS,skyFS,{LITE:1},'skyLite'),
  bright:prog(fullVS,brightFS,{},'bright'),blur:prog(fullVS,blurFS,{},'blur'),copy:prog(fullVS,copyFS,{},'copy'),post:prog(fullVS,postFS,{SSR:T.mirror?1:0,ECONOMY:T.spec?0:1},'post'),glass:prog(glassVS,glassFS,{},'glass')};
 for(const h of hooks.init)h.programs&&h.programs(api,U.p);
}
function warm(i){U.sets??={};if(U.sets[i])return;const keep=T,p=U.p;T=tierSet[i];programs();U.sets[i]=U.p;U.p=p;T=keep}
const warmed=i=>!!(U.sets&&U.sets[i])&&(!A.par||Object.values(U.sets[i]).every(q=>q.done||gl.getProgramParameter(q.p,A.par.COMPLETION_STATUS_KHR)));
function setTier(i){
 i=clamp(i|0,0,3);if(i===tierNow)return;tierNow=i;T=tierSet[i];A.tier=i;warm(i);U.p=U.sets[i];
 if(A.aniso)for(const t of[U.alb,U.rel]){bind(15,t,gl.TEXTURE_2D_ARRAY);gl.texParameterf(gl.TEXTURE_2D_ARRAY,A.aniso.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(T.aniso,A.anisoMax))}
 for(const[k,n]of[['sun',T.sm],['dyn',T.dm],['beam',T.search?768:4]])if(fbo[k]?.w!==n){drop(fbo[k]);fbo[k]=depthTex(n)}
 if(!T.mirror)for(const k of['ref','refSplit']){drop(fbo[k]);fbo[k]=null}
 updateWorldPrograms();bakeSun();
 gl.bindFramebuffer(gl.FRAMEBUFFER,fbo.dyn.f);gl.clear(gl.DEPTH_BUFFER_BIT);gl.bindFramebuffer(gl.FRAMEBUFFER,fbo.beam.f);gl.clear(gl.DEPTH_BUFFER_BIT);gl.bindFramebuffer(gl.FRAMEBUFFER,null)
}
function updateWorldPrograms(){
 for(const key of['world','ground','lite','sign','signLite']){
  const P=U.p[key];if(P.done){const q=use(P);if(q.uTile)gl.uniform1fv(q.uTile,A.arena.head.tile)}
 }
}
function bakeSun(){
 // moon camera: orthographic, covers the arena, sees casters far behind it
 const[r,u,f]=frameOf([-A.moon[0],-A.moon[1],-A.moon[2]]),V=look(A.moon[0]*70,A.moon[1]*70,A.moon[2]*70,r,u,f);let ex=0,ey=0;for(const x of[-24,24])for(const z of[-24,24])for(const y of[0,12]){ex=Math.max(ex,Math.abs(r[0]*x+r[1]*y+r[2]*z));ey=Math.max(ey,Math.abs(u[0]*x+u[1]*y+u[2]*z))}
 ex+=.85;ey+=.85;const n=2,fr=130,O=new Float32Array([1/ex,0,0,0,0,1/ey,0,0,0,0,2/(fr-n),0,0,0,-(fr+n)/(fr-n),1]);A.SM=mul(O,V);
 gl.bindFramebuffer(gl.FRAMEBUFFER,fbo.sun.f);gl.viewport(0,0,T.sm,T.sm);gl.disable(gl.SCISSOR_TEST);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.depthFunc(gl.LEQUAL);gl.clearDepth(1);gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.3,3);gl.disable(gl.CULL_FACE);const q=use(U.p.depth);gl.uniformMatrix4fv(q.uM,false,A.SM);gl.bindVertexArray(world.vao);for(const c2 of world.chunks)if(c2.k!=='ground'&&c2.k!=='outer')gl.drawElements(gl.TRIANGLES,c2.n,gl.UNSIGNED_INT,c2.s*4);
 gl.disable(gl.POLYGON_OFFSET_FILL);gl.bindFramebuffer(gl.FRAMEBUFFER,null)
}
function binds(){bind(0,U.alb,gl.TEXTURE_2D_ARRAY);bind(1,U.rel,gl.TEXTURE_2D_ARRAY);bind(2,U.lm);bind(3,U.ld);bind(4,fbo.sun.t);bind(5,fbo.dyn.t);bind(6,fbo.beam.t);bind(7,U.polar);if(U.env)bind(8,U.env,gl.TEXTURE_CUBE_MAP);bind(9,U.paint);bind(10,U.wet);bind(12,U.sign);bind(13,U.sky);bind(14,U.moon);bind(15,U.vapor)}
// surroundings for reflections in metal, glass and visors
function bakePanorama(){
 const w=Math.min(2048,glLimits.scope),h=w>>1;
 const pano=ensureTarget('panorama',w,h,false,{wrap:gl.REPEAT,wrapT:gl.CLAMP_TO_EDGE});
 gl.bindFramebuffer(gl.FRAMEBUFFER,pano.f);gl.viewport(0,0,w,h);
 gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);gl.disable(gl.SCISSOR_TEST);
 setFrame({VP:A.SM,x:0,y:0,z:0,f:[0,0,1]},[0,0,w,h],0,0);
 bind(13,U.plate);bind(14,U.moon);bind(15,U.vapor);
 const u=use(U.p.panorama);gl.uniform1f(u.uSkyA,skyA());
 gl.bindVertexArray(quadV);gl.drawArrays(gl.TRIANGLES,0,3);
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);U.sky=pano.t
}
function bakeEnv(){
 bakePanorama();
 const n=256,t=gl.createTexture();bind(15,t,gl.TEXTURE_CUBE_MAP);gl.texStorage2D(gl.TEXTURE_CUBE_MAP,9,gl.RGBA8,n,n);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_CUBE_MAP,k,v);
 if(U.env)gl.deleteTexture(U.env);U.env=null;const f=gl.createFramebuffer(),d=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,d);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,n,n);gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,d);
 const blank=gl.createTexture();bind(8,blank,gl.TEXTURE_CUBE_MAP);for(let i=0;i<6;i++)gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X+i,0,gl.RGBA8,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([20,30,45,255]));gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl.TEXTURE_MIN_FILTER,gl.LINEAR);U.env=blank;
 // cube faces: s,t directions of each face
 const faces=[[[0,0,-1],[0,-1,0],[1,0,0]],[[0,0,1],[0,-1,0],[-1,0,0]],[[1,0,0],[0,0,1],[0,1,0]],[[1,0,0],[0,0,-1],[0,-1,0]],[[1,0,0],[0,-1,0],[0,0,1]],[[-1,0,0],[0,-1,0],[0,0,-1]]];const px=3.1,py=2.3,pz=-2.2;
 for(let i=0;i<6;i++){gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_CUBE_MAP_POSITIVE_X+i,t,0);const[r,u,q]=faces[i],V=look(px,py,pz,r,u,q),nr=.1,fr=220,P=new Float32Array([1,0,0,0,0,1,0,0,0,0,(fr+nr)/(fr-nr),1,0,0,-2*fr*nr/(fr-nr),0]);const VP=mul(P,V);setFrame({VP,x:px,y:py,z:pz,f:q},[0,0,n,n],0,0);gl.viewport(0,0,n,n);gl.disable(gl.SCISSOR_TEST);gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);binds();sceneLite(VP,null,true)}
 gl.deleteFramebuffer(f);gl.deleteRenderbuffer(d);bind(15,t,gl.TEXTURE_CUBE_MAP);gl.generateMipmap(gl.TEXTURE_CUBE_MAP);U.env=t;gl.deleteTexture(blank);gl.bindFramebuffer(gl.FRAMEBUFFER,null)
}
function setFrame(c,v,time,scanR,beam){
 F.set(c.VP,0);F.set(A.SM,16);if(beam)F.set(beam.M,32);F.set([c.x,c.y,c.z,time, c.f[0],c.f[1],c.f[2],1.55, ...A.moon,1, .34,.47,.76,1/T.sm, .020,.032,.055,.0135],48);
 F.set(beam?[beam.x,beam.y,beam.z,beam.on, beam.d[0],beam.d[1],beam.d[2],beam.cos, .95,1.05,1.2,0]:[0,0,0,0,0,-1,0,1,0,0,0,0],68);
 const n=Math.min(lights.length,T.lights);F.set([n,1,scanR||0,c.mirrored?1:0, v[0],v[1],1/v[2],1/v[3]],80);for(let i=0;i<n;i++){const l=lights[i];F.set([l.x,l.y,l.z,l.r],88+i*4);F.set([l.c[0]*l.I,l.c[1]*l.I,l.c[2]*l.I,l.row],112+i*4)}
 gl.bindBuffer(gl.UNIFORM_BUFFER,frameU);gl.bufferSubData(gl.UNIFORM_BUFFER,0,F)
}
const vis=[],planes=Array.from({length:5},()=>new Float32Array(4));
function cull(m,maxD,c){ // frustum planes from the matrix
 vis.length=0;
 for(let i=0;i<planes.length;i++){const a=i>>1,s=i%2?-1:1,p=planes[i];for(let j=0;j<4;j++)p[j]=m[j*4+3]+s*m[j*4+a];const l=Math.hypot(p[0],p[1],p[2]);for(let j=0;j<4;j++)p[j]/=l}
 for(const k of world.chunks){let ok=true;for(const p of planes)if(p[0]*(p[0]>0?k.hi[0]:k.lo[0])+p[1]*(p[1]>0?k.hi[1]:k.lo[1])+p[2]*(p[2]>0?k.hi[2]:k.lo[2])+p[3]<-.06){ok=false;break}if(!ok)continue;k.d=Math.hypot(Math.max(0,k.lo[0]-c.x,c.x-k.hi[0]),Math.max(0,k.lo[2]-c.z,c.z-k.hi[2]))+(k.sort?60:0);if(k.d>maxD)continue;vis.push(k)}
 vis.sort((a,b)=>a.d-b.d);return vis
}
// small parts (bolts, latches, brackets) are drawn only where they are big enough to see: a = big parts, b = without the tiniest, n = all
const fine=k=>tierNow>1||camera?.scoped&&k.d<40?k.n:tierNow?(k.d<22?k.n:k.b):k.d<7?k.n:k.d<20?k.b:k.a,rough=k=>k.d<8?k.b:k.a;
function drawChunks(l,f,much=fine){for(const k of l)if(f(k)){const n=much(k);gl.drawElements(gl.TRIANGLES,n,gl.UNSIGNED_INT,k.s*4);stats.draws++;stats.tris+=n/3}}
function sceneLite(VP,g,all){ // cheap picture for the wet ground and the surroundings map
 use(U.p.lite);gl.bindVertexArray(world.vao);const c=camera||{x:0,y:2,z:0};drawChunks(all?world.chunks:cull(VP,62,c),k=>all||k.k!=='ground'&&k.k!=='outer'&&k.hi[1]>.001,all?k=>k.n:rough);
 if(!all)gl.disable(gl.CULL_FACE);const q=use(U.p.skyLite);gl.uniformMatrix4fv(q.uInv,false,invert(VP));gl.depthFunc(gl.LEQUAL);gl.bindVertexArray(quadV);gl.drawArrays(gl.TRIANGLES,0,3);
 if(!all)gl.enable(gl.CULL_FACE);use(U.p.signLite);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(-1.5,-3);gl.depthMask(false);gl.bindVertexArray(signs.vao);gl.drawElements(gl.TRIANGLES,signs.n,gl.UNSIGNED_INT,0);gl.disable(gl.POLYGON_OFFSET_FILL);gl.disable(gl.BLEND);gl.depthMask(true)
}
const skyA=()=>600/2048-Math.atan2(A.moon[0],A.moon[2])/TAU;
// ------------------------------------------------------------------ frame
function resize(w,h,sw,sh){ // picture size, screen size
 w=Math.max(64,w|0);h=Math.max(64,h|0);if(cv.width!==sw||cv.height!==sh){cv.width=sw;cv.height=sh}
 if(fbo.main?.w===w&&fbo.main?.h===h&&!!fbo.main.z===!!T.mirror)return;
 ensureTarget('main',w,h,T.mirror?'sample':true);
 for(const[k,f]of[['b1',2],['b1t',2],['b2',4],['b2t',4]])ensureTarget(k,Math.max(8,w>>f),Math.max(8,h>>f),false);
 gl.bindFramebuffer(gl.FRAMEBUFFER,null)
}
function ensureTarget(k,w,h,depth,o){
 let t=fbo[k];if(t?.w===w&&t?.h===h&&!!t.z===(depth==='sample'))return t;
 drop(t);return fbo[k]=target(w,h,depth,o)
}
// Round shared view edges once so adjacent views cover the picture without overlaps or gaps.
function viewBox(v,w,h){
 const x=Math.round(v.x*w/innerWidth),r=Math.round((v.x+v.w)*w/innerWidth),
  top=Math.round(v.y*h/innerHeight),bottom=Math.round((v.y+v.h)*h/innerHeight);
 return[x,h-bottom,r-x,bottom-top]
}
const reflectY=new Float32Array([1,0,0,0,0,-1,0,0,0,0,1,0,0,0,0,1]);
// Each local player remembers their optical setting per weapon. No zoom
// state is serialized, and the aim ray and weapon data remain unchanged.
const powers={3:[3.6,6,10],5:[1.85,3,5],6:[2.35,4,8]},rings=new WeakMap();
function magnification(p){
 const w=weapon(p);return powers[w.i]?.[rings.get(p)?.[w.i]||0]??w.zoom
}
function changePower(p){
 if(!p||p.dead||p.ads<.72)return;
 const wi=weapon(p).i;if(!powers[wi])return;
 const dial=rings.get(p)||{};dial[wi]=((dial[wi]||0)+1)%powers[wi].length;rings.set(p,dial)
}
function setView(p,v,g){
 const w=v.w,h=v.h,asp=w/h,W=weapon(p),z=1+(magnification(p)-1)*p.ads;let focal=Math.max(h*.724,w*.468)*z;if(asp<.84)focal=h*.563*z;if(p.lens)focal=Math.max(h,w*.5)*p.lens;
 const k=p.view||{},dead=p.dead>0;let x=p.x+(k.x||0),y=dead?(k.dy??.35):gunY(p)+(k.y||0),zz=p.z+(k.z||0),pitch=(dead?(k.dp??-.1):p.pitch)+(k.p||0),a=p.a+(k.a||0),roll=k.r||0;
 const ca=Math.cos(a),sa=Math.sin(a),cp=Math.cos(pitch),sp=Math.sin(pitch),f=[sa*cp,sp,ca*cp];let r=[ca,0,-sa],u=cross(f,r);if(roll){const c=Math.cos(roll),s=Math.sin(roll),r2=r.map((q,i)=>q*c+u[i]*s);u=u.map((q,i)=>q*c-r[i]*s);r=r2}
 const V=look(x,y,zz,r,u,f),n=.045,fr=260,P=new Float32Array([2*focal/w,0,0,0,0,2*focal/h,0,0,0,0,(fr+n)/(fr-n),1,0,0,-2*fr*n/(fr-n),0]);
 return{x,y,z:zz,ca,sa,cp,sp,focal,w,h,f,r,u,V,P,VP:mul(P,V),n,fr,asp,p}
}
function project(c,x,y,z){const d=[x-c.x,y-c.y,z-c.z],dep=dot(d,c.f);if(dep<.08)return null;return{x:c.w*.5+dot(d,c.r)*c.focal/dep,y:c.h*.5-dot(d,c.u)*c.focal/dep,d:dep}}
// Helicopter: circles the city, its lamp sweeps the arena. Position depends only on match time, so every player sees the same.
const heli={x:0,y:0,z:0,a:0,on:0,d:[0,-1,0],cos:.9962,M:null,tx:0,tz:0};
function fly(t){if(A.indoor||A.noHeli){heli.on=0;heli.y=400;return}const a=t*.085+1.2,R=30+6*Math.sin(t*.05);heli.x=Math.sin(a)*R;heli.z=Math.cos(a)*R;heli.y=30+1.6*Math.sin(t*.31);heli.a=a+Math.PI/2;heli.tx=13*Math.sin(t*.23)+5*Math.sin(t*.071+1);heli.tz=13*Math.cos(t*.19)+5*Math.sin(t*.113);const d=nrm([heli.tx-heli.x,-heli.y,heli.tz-heli.z]);heli.d=d;heli.on=T.search?clamp(.5+Math.sin(t*.13)*1.5,0,1)*1.25:0;if(!heli.on)return;
 const[r,u,f]=frameOf(d),V=look(heli.x,heli.y,heli.z,r,u,f),e=.093,n=14,fr=80;heli.M=mul(new Float32Array([1/e,0,0,0,0,1/e,0,0,0,0,(fr+n)/(fr-n),1,0,0,-2*fr*n/(fr-n),0]),V)}
function begin(g,views){ // once per frame, before the views
 stats.draws=stats.tris=0;lights.length=0;A.noHeli=!!g.city&&g.rigs.some(r=>r.kind==='gunship');fly(g.time);for(const h of hooks.prep)h(g,views);
 lights.sort((a,b)=>b.I*b.r-a.I*a.r);const n=Math.min(lights.length,T.lights);let up=false;for(let i=0;i<n;i++){const l=lights[i];l.row=l.shadow?i:-1;if(l.shadow){polarRow(i,l,g);up=true}}
 if(up){bind(7,U.polar);gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,512,n,gl.RGBA,gl.FLOAT,polarD,0)}
 // moving casters: moon and searchlight
 gl.disable(gl.SCISSOR_TEST);gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.15,3);
 gl.bindFramebuffer(gl.FRAMEBUFFER,fbo.dyn.f);gl.viewport(0,0,T.dm,T.dm);gl.clear(gl.DEPTH_BUFFER_BIT);for(const h of hooks.cast)h(A.SM,g);
 if(heli.on>0){gl.bindFramebuffer(gl.FRAMEBUFFER,fbo.beam.f);gl.viewport(0,0,768,768);gl.clear(gl.DEPTH_BUFFER_BIT);const q=use(U.p.depth);gl.uniformMatrix4fv(q.uM,false,heli.M);gl.bindVertexArray(world.vao);for(const c of world.chunks){if(c.sort||/^(city|far|tower|shaft)/.test(c.k))continue;const dx=c.cx-heli.tx,dz=c.cz-heli.tz;if(Math.hypot(dx,dz)<c.r+4.5)gl.drawElements(gl.TRIANGLES,c.b,gl.UNSIGNED_INT,c.s*4)}for(const h of hooks.cast)h(heli.M,g)}
 gl.disable(gl.POLYGON_OFFSET_FILL)
}
// At full eye relief, spend samples inside a square around the field stop.
 // Render the actual scene once. The viewport is expanded around the same
 // optical axis, so the HUD and world-space impacts still project identically.
function lensTarget(c,v,p){
 const M=fbo.main,w=weapon(p);
 c.scoped=!p.hideGun&&!p.dead&&!!powers[w.i]&&p.ads>.72;
 if(!c.scoped||hooks.solid.some(h=>h.transition?.(p))||p.ads<.94||p.swap>0||v.w!==innerWidth||v.h!==innerHeight)return M;
 const native=.83*Math.min(cv.width,cv.height),minDim=Math.min(M.w,M.h);
 const cap=[640,1024,1440,2048][tierNow];
 const n=32*Math.ceil(Math.min(cap,Math.max(minDim*1.14,native*[1.09,1.2,1.36,1.53][tierNow]))/32);
 if(n<minDim*.92||n<128)return M;
 const sz=Math.min(n,glLimits.scope);
 if(sz<128)return M;
 const result=ensureTarget('optic',sz,sz,T.mirror?'sample':true);
 if(!result.tested){
  gl.bindFramebuffer(gl.FRAMEBUFFER,result.f);
  result.ok=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;result.tested=true
 }
 if(!result.ok)return M;
 const k=sz/(.88*Math.min(v.w,v.h)),width=Math.round(v.w*k/2)*2,height=Math.round(v.h*k/2)*2;
 if(Math.max(width,height)>glLimits.viewport)return M;
 c.crop=[width/sz,height/sz];c.box=[(sz-width)/2,(sz-height)/2,width,height];
 return result
}
function render(g,p,v,scale){
 const c=camera=setView(p,v,g),M=lensTarget(c,v,p),box=c.box??(c.box=viewBox(v,M.w,M.h)),sr=p.id===0&&p.active>0?(5-p.active)*14:0;
 v.camera=c;localRays(c,p);const beam=heli.on>0?heli:null;let R;
 // Render and filter only this view's reflection. Reuse the storage for equally sized views.
 if(T.mirror){
  const w=Math.max(16,Math.ceil((v.w/innerWidth)*fbo.main.w/T.mirror)),h=Math.max(16,Math.ceil((v.h/innerHeight)*fbo.main.h/T.mirror));
  const b=[0,0,w,h],m={...c,mirrored:true,y:-c.y,f:[c.f[0],-c.f[1],c.f[2]],VP:mul(c.VP,reflectY)};
  R=ensureTarget(v.w===innerWidth?'ref':'refSplit',w,h,true,{min:gl.LINEAR_MIPMAP_LINEAR});
  gl.bindFramebuffer(gl.FRAMEBUFFER,R.f);gl.viewport(...b);gl.disable(gl.SCISSOR_TEST);setFrame(m,b,g.time,0,beam);binds();
  gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.CULL_FACE);gl.cullFace(gl.FRONT);sceneLite(m.VP,g,false);for(const h2 of hooks.mirror)h2(m,g,p);
  gl.invalidateFramebuffer(gl.FRAMEBUFFER,[gl.DEPTH_ATTACHMENT]);bind(11,R.t);gl.generateMipmap(gl.TEXTURE_2D);
 }
 gl.bindFramebuffer(gl.FRAMEBUFFER,M.f);gl.viewport(...box);gl.enable(gl.SCISSOR_TEST);gl.scissor(...box);
 setFrame(c,box,g.time,sr,beam);binds();
 gl.clearColor(.01,.015,.03,1);gl.depthMask(true);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.BLEND);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK);
 for(const h2 of hooks.solid)h2.first&&h2.first(c,g,p);
 for(const h2 of hooks.solid)h2.own&&h2.own(c,g,p);for(const h2 of hooks.solid)h2.draw&&h2.draw(c,g,p);binds();gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK);gl.depthMask(true);gl.disable(gl.BLEND);
 cull(c.VP,1e9,c);use(U.p.world);gl.bindVertexArray(world.vao);drawChunks(vis,k=>k.k!=='ground');if(R)bind(11,R.t);bind(15,U.pool);use(U.p.ground);gl.bindVertexArray(world.vao);drawChunks(vis,k=>k.k==='ground');bind(15,U.vapor);gl.disable(gl.CULL_FACE);
 {const q=use(U.p.sky);gl.uniformMatrix4fv(q.uInv,false,invert(c.VP));gl.bindVertexArray(quadV);gl.drawArrays(gl.TRIANGLES,0,3)}
 gl.enable(gl.BLEND);gl.depthMask(false);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(-1.5,-3);use(U.p.sign);gl.bindVertexArray(signs.vao);gl.drawElements(gl.TRIANGLES,signs.n,gl.UNSIGNED_INT,0);gl.disable(gl.POLYGON_OFFSET_FILL);
 for(const h2 of hooks.soft)h2.under&&h2.under(c,g,p);
 use(U.p.glass);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.bindVertexArray(glass.vao);gl.drawArrays(gl.TRIANGLES,0,glass.n);
 gl.depthMask(true);gl.disable(gl.BLEND);for(const h2 of hooks.solid)h2.sight&&h2.sight(c,g,p);gl.enable(gl.BLEND);gl.depthMask(false);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
 for(const h2 of hooks.soft)h2.over&&h2.over(c,g,p);gl.disable(gl.BLEND);gl.depthMask(true);
 return c
}
function pass(P,t,to,px,py,k){const q=use(P);bind(15,t);gl.bindFramebuffer(gl.FRAMEBUFFER,to?to.f:null);if(to)gl.invalidateFramebuffer(gl.FRAMEBUFFER,[gl.COLOR_ATTACHMENT0]);gl.viewport(0,0,to?to.w:cv.width,to?to.h:cv.height);if(q.uP)gl.uniform2f(q.uP,px,py);gl.bindVertexArray(quadV);if(k)k(q);gl.drawArrays(gl.TRIANGLES,0,3)}
function end(list){ // glow, smoothing, scaling. list: per view {v,hurt,sat,flash}
 gl.disable(gl.SCISSOR_TEST);gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);const M=list[0]?.v.camera?.crop?fbo.optic:fbo.main;gl.bindFramebuffer(gl.FRAMEBUFFER,M.f);if(!M.z)gl.invalidateFramebuffer(gl.FRAMEBUFFER,[gl.DEPTH_ATTACHMENT]);
 pass(U.p.bright,M.t,fbo.b1,1/M.w,1/M.h);pass(U.p.blur,fbo.b1.t,fbo.b1t,1/fbo.b1.w,0);pass(U.p.blur,fbo.b1t.t,fbo.b1,0,1/fbo.b1.h);if(tierNow>0){pass(U.p.copy,fbo.b1.t,fbo.b2,1/fbo.b1.w,1/fbo.b1.h);pass(U.p.blur,fbo.b2.t,fbo.b2t,1.3/fbo.b2.w,0);pass(U.p.blur,fbo.b2t.t,fbo.b2,0,1.3/fbo.b2.h)}
 if(M.z)bind(12,M.z);bind(14,fbo.b1.t);bind(13,tierNow>0?fbo.b2.t:fbo.b1.t);const W=innerWidth,H=innerHeight;gl.enable(gl.SCISSOR_TEST);for(const e of list){const v=e.v;gl.scissor(...viewBox(v,cv.width,cv.height));pass(U.p.post,M.t,null,1/M.w,1/M.h,q=>{gl.uniform4f(q.uFx,config.soft?.39:.74,e.hurt||0,e.sat??1,e.flash||0);gl.uniform4f(q.uView,v.x/W,1-(v.y+v.h)/H,v.w/W,v.h/H);
 const c=v.camera,blur=c.lens?null:e.blur,dx=c.crop?.[0]||1,dy=c.crop?.[1]||1;
 gl.uniform2f(q.uCrop,dx,dy);gl.uniform1f(q.uClarity,c.lens?c.lens.opacity:0);
 gl.uniform2f(q.uBlur,blur?blur[0]*c.focal/W:0,blur?blur[1]*c.focal/H:0);
 if(q.uProj){gl.uniform3f(q.uProj,dx*c.focal/v.w,dy*c.focal/v.h,c.y);gl.uniform3f(q.uUp,c.r[1],c.u[1],c.f[1]);gl.uniform3f(q.uAxisX,c.r[0],c.u[0],c.f[0]);gl.uniform3f(q.uAxisZ,c.r[2],c.u[2],c.f[2])}})}
 // Composite etched marks and the eyepiece at final display density,
 // independently of adaptive resolution, bloom and blur.
 for(const {v} of list)if(v.camera.lens){
  const box=viewBox(v,cv.width,cv.height);
  gl.viewport(...box);gl.scissor(...box);
  for(const h of hooks.solid)h.optic?.(v.camera.lens,box)
 }
 gl.disable(gl.SCISSOR_TEST);gl.enable(gl.DEPTH_TEST)
}
function restore(){ready=false;lost=true;U={};fbo={};return loading=setup().catch(e=>{loading=null;throw e})}
const api={magnification,changePower,powers,get gl(){return gl},get U(){return U},get A(){return A},get T(){return T},get tier(){return tierNow},get camera(){return camera},hooks,prog,use,bind,tex,mul,travel,prefetch,look,cross,dot,nrm,frameOf,invert,FRAME,TONE,LIGHT,probe,addLight,lights,stats,mesh,heli,noiseField,fbo:()=>fbo,worldVAO:()=>world.vao,SLOT};
return{init,travel,prefetch,render,begin,end,resize,project,setTier,warm,warmed,restore,api,get ready(){return ready},get tier(){return tierNow},tiers:tierSet,stats,heli}
})();
