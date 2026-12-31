'use strict';
// Everything short-lived: bullets in flight, muzzle flash and its light, ejected cases, impacts and the marks they leave,
// smoke, sparks, fire, water, lamp halos, light shafts, the flag, med kits, markers, helicopter.
const FX=(()=>{
const {TAU,clamp,wrap,arms,bases,meds,actors,weapon}=Ops,V=Visual.api,hooks=V.hooks,{sin,cos,hypot,min,max,PI,exp,abs,sqrt,atan2,random}=Math;
const {euler,axes,mul,at,dir,add,sub,nrm,cross,dot,len,RGB,st}=Crew;
let gl,G={},T0=0,DT=0,q3=1;const api={dim:1}; // dim: softer flashes, set from the menu
const rnd=(a=1,b=0)=>b+random()*(a-b),sg=()=>random()*2-1,pick=a=>a[random()*a.length|0];
// ------------------------------------------------------------------ painted sheets
const CELL={puff:0,puff2:1,puff3:2,puff4:3,glow:4,spark:5,ring:6,splash:7,star:8,mote:9,chev:10,haze:11,burst:16,tongue:17,fire:18,fire2:19};
function sheet(){ // 1024 x 512: sixteen small cells on the left, four large on the right. rg: slope of the puff, b: brightness, a: cover
 const W=1024,H=512,d=new Uint8Array(W*H*4),n=Crew.tile(256,6,5,31),n0=Crew.tile(256,7,3,31),n2=Crew.tile(256,14,4,77),N=(f,x,y)=>f[((y|0)&255)*256+((x|0)&255)];
 const cell=(ox,oy,s,f)=>{for(let y=0;y<s;y++)for(let x=0;x<s;x++){const u=(x+.5)/s*2-1,v=1-(y+.5)/s*2,o=((oy+y)*W+ox+x)*4,c=f(u,v,x,y,s);d[o]=clamp(c[0],0,1)*255;d[o+1]=clamp(c[1],0,1)*255;d[o+2]=clamp(c[2],0,1)*255;d[o+3]=clamp(c[3],0,1)*255}};
 for(let k=0;k<4;k++){const h=(u,v)=>{const r=hypot(u,v),x=(u*.5+.5)*150+k*61,y=(v*.5+.5)*150+k*37;return clamp((1-r)*1.35,0,1)*.66+(N(n0,x,y)-.47)*1.0*clamp(1.25-r,0,1)};cell(k*128,0,128,(u,v)=>{const e=.035,c=h(u,v),gx=(h(u-e,v)-h(u+e,v))/e*.42,gy=(h(u,v-e)-h(u,v+e))/e*.42,r=hypot(u,v);const a=clamp((c-.10)*1.7,0,1)*clamp((1-r)*3.2,0,1);return[.5+gx*.5+u*.18,.5+gy*.5+v*.18,clamp(.55+c*.6,0,1),a*a*(3-2*a)]})}
 cell(0,128,128,(u,v)=>{const r=hypot(u,v),a=exp(-r*r*5.2)*clamp((1-r)*4,0,1);return[.5,.5,a,a]});
 cell(128,128,128,(u,v)=>{const w=exp(-v*v*70),b=exp(-v*v*9)*.22,e=clamp((1-abs(u))*2.4,0,1)*(.35+.65*(u*.5+.5));const a=(w+b)*e*clamp((1-abs(v))*3,0,1);return[.5,.5,a,a]});
 cell(256,128,128,(u,v)=>{const r=hypot(u,v),a=exp(-(((r-.78)/.085)**2))*.9+clamp(1-r/.8,0,1)*.06;return[.5,.5,a,a]});
 cell(384,128,128,(u,v)=>{const a0=atan2(u,v),r=hypot(u,v),s=.5+.5*sin(a0*9+N(n,u*60+90,v*60+90)*9);const a=clamp((s-.35)*2,0,1)*exp(-(((r-.45-s*.3)/.22)**2))*(v>-.2?1:.3);return[.5,.5,a,a]});
 cell(0,256,128,(u,v)=>{const r=hypot(u,v),a0=atan2(u,v);let a=exp(-r*r*16)*1.1;for(const[k,w,l]of[[0,.012,1],[PI/2,.012,.8],[PI/4,.007,.5],[-PI/4,.007,.5]]){const c=abs(u*cos(k)-v*sin(k)),m=abs(u*sin(k)+v*cos(k));a+=exp(-((c/w)**2)*.35)*clamp(1-m/l,0,1)**2.2*.5}void a0;a*=clamp((1-r)*3,0,1);return[.5,.5,a,a]});
 cell(128,256,128,(u,v)=>{const r=hypot(u,v),a=clamp(1-r*1.6,0,1);return[.5,.5,a*a,a*a]});
 cell(256,256,128,(u,v)=>{const y=v*.9+abs(u)*.85-.18,a=clamp(1-abs(y-.0)*7+.6,0,1)*clamp((.86-abs(u))*9,0,1);return[.5,.5,a,a]});
 cell(384,256,128,(u,v)=>{const r=hypot(u,v),a=clamp(1-r,0,1)**1.4*(.45+.9*N(n,u*50+128,v*50+128));return[.5,.5,a,a]});
 cell(512,0,256,(u,v,x,y)=>{ // flash seen from the front: hot core, uneven petals
  const r=hypot(u,v),a0=atan2(u,v);const p=N(n2,a0*24+200,40)*.75+.5*max(0,cos(a0*3+.7))**3+.45*max(0,cos(a0*5+2.1))**6;const R=.24+.62*p,e=clamp(1-r/R,0,1);let a=e**1.7*1.25+exp(-r*r*20)*1.5+exp(-r*r*5)*.16;a*=.72+.6*N(n2,x*.8,y*.8);a*=clamp((1-r)*4,0,1);return[.5,.5,a*.95,a]});
 cell(768,0,256,(u,v,x,y)=>{ // tongue seen from the side, breech at the left
  const t=(u+1)/2,w=(.10+.55*t)*(1-t)**.62*(.8+.55*N(n2,t*90,17))+.012,c=clamp(1-abs(v+.05*sin(t*11))/w,0,1);let a=c**1.15*(1.5-1.05*t);a+=exp(-((t-.42)**2)*70)*exp(-v*v*60)*.75;a+=exp(-(t*t)*30-v*v*40)*.9;a*=.66+.7*N(n2,x*.7+30,y*1.1);a*=clamp((1-t)*9,0,1)*clamp((1-abs(v))*4,0,1)*clamp(t*14,0,1);return[.5,.5,a*.95,a]});
 for(let k=0;k<2;k++)cell(512+k*256,256,256,(u,v,x,y)=>{const r=hypot(u,v),f=N(n,x*.55+k*90,y*.55+20)*.7+N(n2,x*.8+k*40,y*.8)*.45;const c=clamp((1.02-r)*1.5,0,1)*.75+(f-.52)*1.25*clamp(1.2-r,0,1),a=clamp((c-.12)*1.6,0,1)*clamp((1-r)*5,0,1);return[.5+u*.35,.5+v*.35,clamp(c*c*1.5,0,1),a]});
 return V.tex({w:W,h:H,data:d,mip:true,levels:5})}
const HOLE={stone:0,brick:1,metal:2,glass:3,scorch:4,gouge:5,road:6,scratch:7};
function marks(){ // 512 x 256: r tone of the bared material, gb slope, a cover
 const W=512,H=256,d=new Uint8Array(W*H*4),n=Crew.tile(256,20,4,5),n2=Crew.tile(256,7,4,13),N=(f,x,y)=>f[((y|0)&255)*256+((x|0)&255)];
 const cell=(k,h,col)=>{const ox=(k%4)*128,oy=(k>>2)*128;for(let y=0;y<128;y++)for(let x=0;x<128;x++){const u=(x+.5)/64-1,v=1-(y+.5)/64,e=1/64,c=col(u,v,x,y),gx=(h(u-e,v,x-1,y)-h(u+e,v,x+1,y))*c[2],gy=(h(u,v-e,x,y+1)-h(u,v+e,x,y-1))*c[2],o=((oy+y)*W+ox+x)*4;d[o]=clamp(c[0],0,1)*255;d[o+1]=clamp(.5+gx,0,1)*255;d[o+2]=clamp(.5+gy,0,1)*255;d[o+3]=clamp(c[1],0,1)*255}};
 const jag=(u,v,s,am)=>hypot(u,v)*(1+am*(N(n2,atan2(u,v)*20+s*40+128,s*31)-.5)*2);
 for(const[k,s]of[[0,1],[6,3]]){const h=(u,v,x,y)=>{const r=jag(u,v,s,.55);return-exp(-((r/.15)**2))*2.2-clamp(.62-r,0,1)*.9+N(n,x*1.7,y*1.7)*.35*clamp(.8-r,0,1)};cell(k,h,(u,v,x,y)=>{const r=jag(u,v,s,.55),hole=exp(-((r/.13)**2)),chip=clamp((.60-r)*7,0,1),dust=clamp(.95-hypot(u,v),0,1)*.25;return[(.62+N(n,x*1.7,y*1.7)*.4)*(1-hole*.95),max(chip*.96,dust*(1-chip)*.8),.5]})}
 {const h=(u,v,x,y)=>{const r=max(abs(u)*.9,abs(v)*1.15)*(1+.5*(N(n2,x*1.2,y*1.2)-.5));return-exp(-((hypot(u,v)/.15)**2))*2.2-clamp(.55-r,0,1)*1.3+N(n,x*2,y*2)*.3*clamp(.8-r,0,1)};cell(1,h,(u,v,x,y)=>{const r=max(abs(u)*.9,abs(v)*1.15)*(1+.7*(N(n2,x*1.2,y*1.2)-.5)),hole=exp(-((hypot(u,v)/.13)**2)),chip=clamp((.52-r)*8,0,1);return[(.6+N(n,x*2,y*2)*.45)*(1-hole*.95),max(chip*.96,clamp(.9-hypot(u,v),0,1)*.2),.5]})}
 {const h=(u,v)=>{const r=hypot(u,v);return-exp(-((r/.17)**2))*2+exp(-(((r-.27)/.07)**2))*.6};cell(2,h,(u,v,x,y)=>{const r=jag(u,v,5,.12),hole=clamp((.20-r)*14,0,1),rim=exp(-(((r-.27)/.085)**2)),burn=clamp(.62-r,0,1)*1.1;return[hole>.5?.015:.9*rim+.12,max(hole,max(rim*.95,burn*.62)),.65]})}
 {const L=[];for(let i=0;i<13;i++)L.push([i/13*TAU+sg()*.18,.35+random()*.6,sg()*.5]);const cr=(u,v)=>{const r=hypot(u,v),a=atan2(u,v);let c=0;for(const[t,l,b]of L){const w=wrap(a-t-b*r*.5);if(r<l)c=max(c,clamp(1-abs(w)*r/.013,0,1)*(1-r/l*.6))}for(const[R,k]of[[.17,.8],[.33,.6],[.5,.35]])c=max(c,clamp(1-abs(r-R*(1+.10*sin(a*6+R*20)))/.012,0,1)*k*(sin(a*5+R*31)>-.2?1:0));return c};cell(3,(u,v)=>cr(u,v)*.5,(u,v)=>{const r=hypot(u,v),c=cr(u,v),hole=clamp((.085-r)*30,0,1),frost=clamp(.2-r,0,1)*2.6;return[hole>.5?.02:1,max(hole*.9,max(c*.85,frost*.7)),.4]})}
 cell(4,()=>0,(u,v,x,y)=>{const r=hypot(u,v)*(1+.55*(N(n2,atan2(u,v)*26+128,9)-.5)*2),f=N(n,x*1.4,y*1.4);return[.03+f*.05,clamp((.98-r)*1.5,0,1)**1.3*(.55+f*.6),0]});
 {const w=u=>.13*sqrt(max(0,1-((u*1.08)**2)))*(1-.35*u);const h=(u,v,x,y)=>-clamp(1-abs(v)/max(w(u),.01),0,1)*.9+N(n,x*2,y*2)*.2;cell(5,h,(u,v,x,y)=>{const e=w(u)*(1+.8*(N(n2,x*1.6,y*3)-.5)),c=clamp((e-abs(v))*30,0,1),dust=clamp(1-hypot(u*1.05,v*2.4),0,1)*.35;return[.55+N(n,x*2.2,y*2.2)*.5,max(c*.95,dust),.5]});
  cell(7,h,(u,v,x,y)=>{const e=w(u)*.75*(1+.7*(N(n2,x*2.6,y*4)-.5)),c=clamp((e-abs(v))*30,0,1),burn=clamp(1-hypot(u*1.1,v*3),0,1)*.5;return[c>.3?.72+N(n,x*3,y*9)*.4:.08,max(c*.95,burn),.6]})}
 return V.tex({w:W,h:H,data:d,mip:true,levels:5})}
// ------------------------------------------------------------------ shaders
const spriteVS=`layout(location=0) in vec4 iP;layout(location=1) in vec4 iV;layout(location=2) in vec4 iC;layout(location=3) in vec4 iT;${V.FRAME}uniform vec3 uR,uU;out vec2 u;out vec4 vC;out vec3 vW;flat out vec4 vL;
const vec2 K=vec2(1.);
void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;int k=int(iT.x+.5);bool lit=k>=100;if(lit)k-=100;float L=length(iV.xyz);vec3 p=iP.xyz;
 if(L>0.){vec3 a=iV.xyz/L,s=cross(a,normalize(p-cam.xyz));float m=length(s);s=m>.001?s/m:uR;float w=iP.w;p+=a*c.x*(L*.5+iP.w*.6)+s*c.y*w;}
 else{float cs=cos(iV.w),sn=sin(iV.w);vec2 r=vec2(c.x*cs-c.y*sn,c.x*sn+c.y*cs);p+=(uR*r.x+uU*r.y)*iP.w;}
 vW=p;vC=iC;vec4 q=k<16?vec4(float(k%4)*.125,float(k/4)*.25,.125,.25):vec4(.5+float((k-16)%2)*.25,float((k-16)/2)*.5,.25,.5);u=q.xy+vec2(c.x*.5+.5,.5-c.y*.5)*q.zw;
 vec3 l=iT.yzw;vL=vec4(dot(l,uR),dot(l,uU),dot(l,fwd.xyz),lit?1.:0.);if(lit&&L<=0.){float cs=cos(iV.w),sn=sin(iV.w);vL.xy=vec2(vL.x*cs+vL.y*sn,-vL.x*sn+vL.y*cs);}gl_Position=VP*vec4(p,1.);}`;
const spriteFS=`${V.FRAME}in vec2 u;in vec4 vC;in vec3 vW;flat in vec4 vL;out vec4 o;uniform sampler2D uTex;${V.TONE}
void main(){vec4 t=texture(uTex,u);if(vL.w>.5){vec2 n=t.rg*2.-1.;float s=clamp(.62+dot(n,vL.xy)*1.15+max(vL.z,0.)*.35,.12,2.);float a=t.a*vC.a*smoothstep(0.,.3,vW.y+.02);if(a<.004)discard;vec3 c=haze(vC.rgb*s*(.5+.6*t.b),vW);float d=distance(vW,cam.xyz);a*=smoothstep(.12,.75,d);o=vec4(tone(c)*a,a);}
 else{vec3 c=vC.rgb*t.b;float d=distance(vW,cam.xyz);c*=exp(-d*.012)*smoothstep(.10,.55,d);vec3 k=1.-exp(-c*fwd.w);o=vec4(k,vC.a*t.a);}}`;
const markVS=`layout(location=0) in vec4 iP;layout(location=1) in vec4 iN;layout(location=2) in vec4 iC;layout(location=3) in vec4 iT;${V.FRAME}out vec2 u;out vec4 vC;out vec3 vW,vT,vB,vN;flat out vec2 vK;
void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vec3 n=iN.xyz,t=normalize(abs(n.y)>.9?cross(vec3(1.,0.,0.),n):cross(vec3(0.,1.,0.),n)),b=cross(n,t);float cs=cos(iN.w),sn=sin(iN.w);vec3 T=t*cs+b*sn,B=b*cs-t*sn;vT=T;vB=B;vN=n;vec3 p=iP.xyz+(T*c.x*iT.y+B*c.y)*iP.w+n*.0025;vW=p;vC=iC;float k=iT.x;u=vec2(mod(k,4.),floor(k/4.))*vec2(.25,.5)+vec2(c.x*.5+.5,.5-c.y*.5)*vec2(.25,.5);vK=iT.zw;gl_Position=VP*vec4(p,1.);}`;
const markFS=`${V.FRAME}in vec2 u;in vec4 vC;in vec3 vW,vT,vB,vN;flat in vec2 vK;out vec4 o;uniform sampler2D uTex;${V.TONE}${V.LIGHT}
void main(){vec4 t=texture(uTex,u);float a=t.a*vC.a;if(a<.01)discard;vec2 q=t.gb*2.-1.;vec3 N=normalize(vN),n=normalize(N+(vT*q.x+vB*q.y)*1.6),V=normalize(cam.xyz-vW);vec3 al=mix(vC.rgb*t.r,vec3(.012),step(t.r,.05));float lp=.55+.75*max(dot(n,normalize(vec3(.25,.8,-.3)+N*.4)),0.);vec3 E=vec3(vK.x*.9,vK.x*.95,vK.x)*lp,S=vec3(0.),Ed=vec3(0.);float ml=dot(n,moon.xyz);if(ml>0.)Ed+=moonC.rgb*moonlit(vW,N)*ml;live(vW,n,V,mix(.5,.16,vK.y),Ed,S);vec3 c=al*(E+Ed)+S*(vK.y*.7+.03);if(vK.x<-.5)c=al;o=vec4(tone(haze(c,vW))*a,a);}`;
const bitVS=`layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec4 aC;layout(location=3) in vec4 iA;layout(location=4) in vec4 iB;layout(location=5) in vec4 iD;layout(location=6) in vec4 iE;${V.FRAME}out vec3 vW,vN;out vec4 vC;flat out vec3 vE;
void main(){vec4 p=vec4(aP,1.);vW=vec3(dot(iA,p),dot(iB,p),dot(iD,p));vN=vec3(dot(iA.xyz,aN),dot(iB.xyz,aN),dot(iD.xyz,aN));vC=vec4(aC.rgb*(aC.a>=1.5?vec3(iE.w):vec3(1.)),aC.a);vE=iE.rgb;gl_Position=VP*vec4(vW,1.);}`;
const bitFS=`${V.FRAME}in vec3 vW,vN;in vec4 vC;flat in vec3 vE;out vec4 o;${V.TONE}${V.LIGHT}
void main(){vec3 N=normalize(vN),V=normalize(cam.xyz-vW);if(dot(N,V)<0.)N=-N;float me=fract(vC.a)*1.02;vec3 S=vec3(0.),E=vE*(.7+.5*N.y);float ml=dot(N,moon.xyz);if(ml>0.){float s=moonlit(vW,N);E+=moonC.rgb*s*ml;S+=moonC.rgb*s*min(ggx(max(dot(N,normalize(moon.xyz+V)),0.),.06),20.)*.3;}live(vW,N,V,.08,E,S);vec3 al=vC.rgb;float f=pow(1.-clamp(dot(N,V),0.,1.),5.);vec3 c=al*E*(1.-me*.5)+me*(al*vE*(.8+1.6*max(reflect(-V,N).y,0.))+al*S)+f*vE*.12;o=vec4(tone(haze(c,vW)),1.);}`;
const bitDepthVS=`layout(location=0) in vec3 aP;layout(location=3) in vec4 iA;layout(location=4) in vec4 iB;layout(location=5) in vec4 iD;uniform mat4 uVP;void main(){vec4 p=vec4(aP,1.);gl_Position=uVP*vec4(dot(iA,p),dot(iB,p),dot(iD,p),1.);}`;
const haloVS=`layout(location=0) in vec4 iP;layout(location=1) in vec4 iC;layout(location=2) in vec4 iN;${V.FRAME}uniform vec3 uR,uU;uniform vec2 uK;out vec2 u;out vec3 vC;void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vec3 d=cam.xyz-iP.xyz;float r=length(d);d/=r;float f=1.;if(dot(iN.xyz,iN.xyz)>.1)f=smoothstep(-.05,.65,dot(iN.xyz,d));
 float b=floor(iN.w+.5);if(b==1.)f*=smoothstep(.55,1.,sin(cam.w*4.6+iP.x*3.+iP.z));if(b==2.)f*=step(.62,fract(cam.w*.55+iP.x*.13));
 float s=iP.w*(1.+r*.035)*uK.x;f*=exp(-r*.018)*smoothstep(.3,1.4,r);vC=iC.rgb*iC.w*f*uK.y;u=vec2(0.,.5)+vec2(c.x*.5+.5,.5-c.y*.5)*vec2(.125,.25);vec3 p=iP.xyz+d*min(.22,r*.5)+(uR*c.x+uU*c.y)*s;gl_Position=f>.003?VP*vec4(p,1.):vec4(2.,2.,2.,1.);}`;
const haloFS=`${V.FRAME}in vec2 u;in vec3 vC;out vec4 o;uniform sampler2D uTex;void main(){float a=texture(uTex,u).b;o=vec4(1.-exp(-vC*a*1.5),0.);}`;
const shaftVS=`layout(location=0) in vec3 aP;layout(location=1) in vec4 uA;layout(location=2) in vec4 uB2_;layout(location=3) in vec4 uC3;layout(location=4) in vec4 uK3;out vec4 vC3,vK3;${V.FRAME}out vec3 vW,vN;out vec2 vH;void main(){vec3 d=uB2_.xyz,r=normalize(abs(d.y)>.9?cross(vec3(1.,0.,0.),d):cross(vec3(0.,1.,0.),d)),q=cross(d,r);float R=mix(uK3.x,uB2_.w,aP.z);vec3 s=r*aP.x+q*aP.y;vW=uA.xyz+d*aP.z*uA.w+s*R;vN=normalize(s-d*(uB2_.w-uK3.x)/uA.w);vH=vec2(aP.z,0.);vC3=uC3;vK3=uK3;gl_Position=VP*vec4(vW,1.);}`;
const shaftFS=`${V.FRAME}in vec3 vW,vN;in vec2 vH;in vec4 vC3,vK3;out vec4 o;uniform sampler2D uGrain;void main(){vec3 V=normalize(cam.xyz-vW);float f=abs(dot(normalize(vN),V));f=f*f*(3.-2.*f);float h=vH.x,g=pow(1.-h,vK3.y)*smoothstep(0.,.05,h);float n=texture(uGrain,vW.xz*.045+vec2(cam.w*.012,vW.y*.05-cam.w*.02)).b;float near=smoothstep(.3,2.5,distance(cam.xyz,vW));o=vec4(vC3.rgb*vC3.a*f*g*(.55+.9*n)*near,0.);}`;
const clothVS=`layout(location=0) in vec2 aP;${V.FRAME}uniform mat4 uVP,uM;uniform vec4 uWind;out vec3 vW;out vec2 u;void main(){float a=aP.x,t=uWind.w;u=vec2(aP.x,1.-aP.y);float w=a*(1.15-.25*aP.y);vec3 p=vec3(0.,1.28+aP.y*.62,0.);vec3 d=normalize(uWind.xyz+vec3(0.,-.18*(1.-min(length(uWind.xz)*.35,1.)),0.)),s=normalize(cross(vec3(0.,1.,0.),d));vec4 b=uM*vec4(p,1.);float A=.085*w;vec3 q=b.xyz+d*a*.98+s*(sin(a*7.-t*7.2+aP.y*1.3)*A+sin(a*13.-t*11.+aP.y*4.)*A*.35)+vec3(0.,-.10*a*a+sin(a*5.-t*5.+aP.y*2.)*.022*a,0.);vW=q;gl_Position=uVP*vec4(q,1.);}`;
const clothFS=`${V.FRAME}in vec3 vW;in vec2 u;out vec4 o;uniform sampler2D uTex;uniform vec3 uAmb,uAmbD;${V.TONE}${V.LIGHT}
void main(){vec3 n=normalize(cross(dFdx(vW),dFdy(vW))),V=normalize(cam.xyz-vW);if(dot(n,V)<0.)n=-n;vec3 al=texture(uTex,u).rgb,E=uAmb*(1.+.35*n.y),S=vec3(0.);float k=length(uAmbD);E*=mix(1.,max(dot(n,uAmbD/max(k,.01))*.8+.55,.25)*1.5,k);float m=dot(n,moon.xyz);E+=moonC.rgb*moonlit(vW,n)*(max(m,0.)+max(-m,0.)*.45);live(vW,n,V,.4,E,S);live(vW,-n,V,.4,E,S);vec3 c=al*E+al*.16;o=vec4(tone(haze(c,vW)),1.);}`;
const markerVS=`layout(location=0) in vec4 iP;layout(location=1) in vec4 iC;layout(location=2) in vec4 iT;${V.FRAME}out vec2 q;out vec4 vC;flat out vec4 vT;out vec3 vW;void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;float cs=cos(iT.x),sn=sin(iT.x);vec3 p=iP.xyz+vec3(c.x*cs+c.y*sn,0.,-c.x*sn+c.y*cs)*iP.w;q=c;vC=iC;vT=iT;vW=p;gl_Position=VP*vec4(p,1.);}`;
const markerFS=`${V.FRAME}in vec2 q;in vec4 vC;flat in vec4 vT;in vec3 vW;out vec4 o;void main(){float a=0.,r=length(q);if(vT.y<.5){float y=q.y*.9+abs(q.x)*.8-.15;a=(1.-smoothstep(.22,.30,abs(y)))*(1.-smoothstep(.78,.85,abs(q.x)));}else if(vT.y<1.5){a=(1.-smoothstep(.01,.035,abs(r-.9)))+(1.-smoothstep(.0,.02,abs(r-.78)))*.4*step(.5,fract(atan(q.y,q.x)*3.8197+cam.w*.3))+exp(-pow((r-fract(cam.w*.7)*.9)*16.,2.))*.5*(1.-fract(cam.w*.7));}else{a=1.-r;a=clamp(a*a*(3.-2.*a),0.,1.);o=vec4(0.,0.,0.,a*vC.a);return;}
 a*=vC.a*exp(-distance(vW,cam.xyz)*.03);o=vec4(vC.rgb*a,a*.15);}`;
const curtainVS=`layout(location=0) in vec3 aP;${V.FRAME}uniform vec4 uA;out vec3 vP;out vec3 vW;void main(){vP=aP;vW=vec3(uA.x+aP.x*uA.w,aP.z*3.4,uA.z+aP.y*uA.w);gl_Position=VP*vec4(vW,1.);}`;
const curtainFS=`${V.FRAME}in vec3 vP,vW;out vec4 o;uniform vec4 uC3;void main(){float h=1.-vP.z,s=.6+.4*sin(vP.z*40.-cam.w*6.);float b=step(.35,fract(atan(vP.y,vP.x)*5.0929+vP.z*2.));float a=h*h*h*(.30+.25*b*s);o=vec4(uC3.rgb*a*uC3.a,a*.1);}`;
// ------------------------------------------------------------------ building buffers
const mkInst=(n,stride,attrs,vbo,setup)=>{const v=gl.createVertexArray();gl.bindVertexArray(v);if(setup)setup();const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,n*stride*4,gl.DYNAMIC_DRAW);for(const[l,s,o]of attrs){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,s,gl.FLOAT,false,stride*4,o*4);gl.vertexAttribDivisor(l,1)}gl.bindVertexArray(null);return{v,b,d:new Float32Array(n*stride),n,s:stride}};
const NS=900,NM=200,NB=96;
function lathe(prof,seg,cols){const o=[];for(let i=0;i<prof.length-1;i++){const[p0,r0]=prof[i],[p1,r1]=prof[i+1],n0=nrm([p1-p0,0,-(r1-r0)]),c=cols[i];for(let k=0;k<seg;k++){const a=k/seg*TAU,b=(k+1)/seg*TAU,P=(t,z,r)=>[cos(t)*r,sin(t)*r,z],N=t=>[cos(t)*n0[0],sin(t)*n0[0],n0[2]];for(const[t,z,r]of[[a,p0,r0],[b,p0,r0],[b,p1,r1],[a,p0,r0],[b,p1,r1],[a,p1,r1]])o.push(...P(t,z,r),...N(t),...c)}}return o}
function rock(s,col=[1,1,1,2]){const R=[];for(let i=0;i<6;i++)R.push([[s,0,0],[-s,0,0],[0,s*.7,0],[0,-s*.7,0],[0,0,s*1.2],[0,0,-s*1.2]][i].map(v=>v*(.7+random()*.6)));const o=[],c=col;for(const[a,b,d]of[[0,2,4],[2,1,4],[1,3,4],[3,0,4],[2,0,5],[1,2,5],[3,1,5],[0,3,5]]){let n=nrm(cross(sub(R[d],R[a]),sub(R[b],R[a])));const m=[0,1,2].map(e=>R[a][e]+R[b][e]+R[d][e]);if(dot(n,m)<0)n=n.map(v=>-v);for(const e of[a,b,d])o.push(...R[e],...n,...c)}return o}
const BRASS=[.72,.42,.12,.95],HULLC=[.42,.02,.015,0],DARKC=[.02,.02,.02,0];
const SHAPES={case9:()=>lathe([[-.0095,0],[-.0095,.0049],[-.0078,.0049],[-.0074,.0042],[-.0062,.0046],[.0095,.0047],[.0095,.004],[-.002,.0038],[-.002,0]],9,[BRASS,BRASS,BRASS,BRASS,BRASS,BRASS,DARKC,DARKC]),
 case5:()=>lathe([[-.022,0],[-.022,.0048],[-.0198,.0048],[-.0192,.004],[-.0176,.0047],[.011,.0045],[.0148,.0031],[.022,.0031],[.022,.0026],[.012,.0024],[.012,0]],9,[BRASS,BRASS,BRASS,BRASS,BRASS,BRASS,BRASS,BRASS,DARKC,DARKC]),
 hull:()=>lathe([[-.03,0],[-.03,.0112],[-.0275,.0112],[-.0272,.0103],[-.014,.0103],[.031,.0101],[.031,.0089],[-.008,.0088],[-.008,0]],10,[BRASS,BRASS,BRASS,BRASS,HULLC,HULLC,DARKC,DARKC]),
 chip:()=>rock(.012),chip2:()=>rock(.02),chunk:()=>rock(.034),chunk2:()=>rock(.055),brick:()=>rock(.034,[.30,.105,.062,0]),brick2:()=>rock(.052,[.27,.090,.055,0]),tar:()=>rock(.030,[.035,.034,.033,0]),
 fleck:()=>{const a=[0,.013,0],b=[-.010,-.008,.002],c=[.009,-.010,0],n=[0,0,1],k=[.42,.44,.47,.9];return[...a,...n,...k,...b,...n,...k,...c,...n,...k,...a,0,0,-1,...k,...c,0,0,-1,...k,...b,0,0,-1,...k]},shard:()=>{const a=[0,.02,0],b=[-.014,-.012,0],c=[.012,-.016,0],n=[0,0,1],k=[.55,.7,.75,.6];return[...a,...n,...k,...b,...n,...k,...c,...n,...k,...a,0,0,-1,...k,...c,0,0,-1,...k,...b,0,0,-1,...k]}};
const bits={}; // shape -> live list
async function load(){}
function setup(){
 gl=V.gl;G={fx:sheet(),mark:marks(),quad:gl.createVertexArray()};
 G.sp=mkInst(NS,16,[[0,4,0],[1,4,4],[2,4,8],[3,4,12]]);G.mk=mkInst(NM,16,[[0,4,0],[1,4,4],[2,4,8],[3,4,12]]);G.gm=mkInst(64,12,[[0,4,0],[1,4,4],[2,4,8]]);
 for(const k in SHAPES){const d=new Float32Array(SHAPES[k]()),n=d.length/10,vb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,d,gl.STATIC_DRAW);bits[k]={list:[],...mkInst(64,16,[[3,4,0],[4,4,4],[5,4,8],[6,4,12]],vb,()=>{gl.bindBuffer(gl.ARRAY_BUFFER,vb);for(const[l,s,o]of[[0,3,0],[1,3,3],[2,4,6]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,s,gl.FLOAT,false,40,o*4)}}),n}}
 // lamp halos never change: one static buffer, the brightest and the string bulbs first so weaker phones can stop there
 halos();
 {const d=[],S=20;for(let i=0;i<S;i++){const a=i/S*TAU,b=(i+1)/S*TAU;for(const[t,h]of[[a,0],[b,0],[b,1],[a,0],[b,1],[a,1]])d.push(cos(t),sin(t),h)}const v=gl.createVertexArray(),b=gl.createBuffer();gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(d),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);gl.bindVertexArray(null);G.shaft={v,n:S*6};G.beams=mkInst(NB,16,[[1,4,0],[2,4,4],[3,4,8],[4,4,12]],null,()=>{gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0)})}
 {const X=16,Y=8,d=[],i=[];for(let y=0;y<=Y;y++)for(let x=0;x<=X;x++)d.push(x/X,y/Y);for(let y=0;y<Y;y++)for(let x=0;x<X;x++){const a=y*(X+1)+x;i.push(a,a+1,a+X+2,a,a+X+2,a+X+1)}const v=gl.createVertexArray(),b=gl.createBuffer(),e=gl.createBuffer();gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(d),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,e);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(i),gl.STATIC_DRAW);gl.bindVertexArray(null);G.cloth={v,n:i.length};
  const c=document.createElement('canvas');c.width=256;c.height=160;const x=c.getContext('2d');const g=x.createLinearGradient(0,0,256,160);g.addColorStop(0,'#ffce39');g.addColorStop(1,'#e79c12');x.fillStyle=g;x.fillRect(0,0,256,160);x.fillStyle='#15202a';x.beginPath();x.moveTo(92,28);x.lineTo(196,28);x.lineTo(176,58);x.lineTo(128,58);x.lineTo(120,80);x.lineTo(162,80);x.lineTo(144,104);x.lineTo(112,104);x.lineTo(98,140);x.lineTo(62,140);x.fill();x.fillRect(0,0,256,7);x.fillRect(0,153,256,7);x.globalAlpha=.10;x.fillStyle='#000';for(let k=0;k<256;k+=4)x.fillRect(k,0,1,160);G.flag=V.tex({src:c,mip:true,aniso:4})}
}
function programs(api,U){U.sprite=api.prog(spriteVS,spriteFS,{},'sprite');U.mark=api.prog(markVS,markFS,{},'mark');U.bit=api.prog(bitVS,bitFS,{},'bit');U.bitDepth=api.prog(bitDepthVS,'void main(){}',{},'bitDepth');U.halo=api.prog(haloVS,haloFS,{},'halo');U.shaft=api.prog(shaftVS,shaftFS,{},'shaft');U.cloth=api.prog(clothVS,clothFS,{},'cloth');U.clothDepth=api.prog(clothVS,'void main(){}',{},'clothDepth');U.marker=api.prog(markerVS,markerFS,{},'marker');U.curtain=api.prog(curtainVS,curtainFS,{},'curtain')}
function halos(){if(G.halo){gl.deleteVertexArray(G.halo.v);gl.deleteBuffer(G.halo.b)}const L=[];for(const l of V.A.lamps){const add2=(p,s,I)=>L.push([...p,s,...l.c,I,...(l.n||[0,0,0]),l.blink||0]);if(l.q){const n=Math.max(1,Math.round(l.L/.9));for(let i=0;i<n;i++){const t=(i+.5)/n;add2(l.q[0].map((v,e)=>v+(l.q[1][e]-v)*t),l.s*.95,l.I*.30)}}else add2(l.p,l.s*(l.blink?.7:1),l.I*(l.blink?.22:1))}L.sort((a,b)=>b[3]*b[7]-a[3]*a[7]);{const rest=L.splice(90),small=rest.filter(l=>l[3]<=.31),mid=rest.filter(l=>l[3]>.31);G.few=90+small.length;L.push(...small,...mid)}const d=new Float32Array(L.flat());const v=gl.createVertexArray(),b=gl.createBuffer();gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,d,gl.STATIC_DRAW);for(const[l,o]of[[0,0],[1,4],[2,8]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,4,gl.FLOAT,false,48,o*4);gl.vertexAttribDivisor(l,1)}gl.bindVertexArray(null);G.halo={v,b,n:L.length}}
function enter(){halos();clear()}
hooks.init.push({load,setup,programs,enter});
// ------------------------------------------------------------------ particles
const puffs=[],glows=[],lamps2=[],decals=[],trails=[],mags=[];
const prb=new Float32Array(7);
// soft, lit. grow: size per second, drag, rise, a0 cover, col: albedo
// Used ones are handed back and used again: thousands a minute in a fight, and nothing left for the browser to clean up in the middle of it
let uid=0;const spare={puff:[],glow:[],bit:[],lamp:[]},GREY=[.5,.5,.5],WARM=[1,.7,.3];
const take=(k,make)=>spare[k].pop()||make(),give=(k,o)=>{if(spare[k].length<500)spare[k].push(o)};
const newPuff=()=>({birth:0,x:0,y:0,z:0,vx:0,vy:0,vz:0,s:0,g:0,t:0,life:1,a:0,c:GREY,drag:0,rise:0,rot:0,spin:0,k:0,em:null,L:new Float32Array(7),lit:false,lightAt:0,n:0});
const newGlow=()=>({birth:0,x:0,y:0,z:0,vx:0,vy:0,vz:0,s:0,g:0,t:0,life:1,c:WARM,I:1,drag:0,grav:0,st:0,rot:0,k:0,hit:0,fade:1,spin:0,dirv:null,L:0,up:0});
function puff(o){const cap=Math.ceil(170*q3);while(puffs.length>=cap)give('puff',puffs.shift());const p=take('puff',newPuff);p.birth=T0;p.x=p.y=p.z=p.vx=p.vy=p.vz=0;p.s=.2;p.g=.5;p.t=0;p.life=1;p.a=.5;p.c=GREY;p.drag=2;p.rise=0;p.rot=random()*TAU;p.spin=sg()*.6;p.k=random()*4|0;p.em=null;p.lit=false;p.lightAt=0;p.n=0;for(const k in o)p[k]=o[k];puffs.push(p)}
// bright, additive. st: stretch along its velocity
function glow(o){const cap=Math.ceil(420*q3);while(glows.length>=cap)give('glow',glows.shift());const p=take('glow',newGlow);p.uid=++uid;p.birth=T0;p.x=p.y=p.z=p.vx=p.vy=p.vz=0;p.s=.05;p.g=0;p.t=0;p.life=.2;p.c=WARM;p.I=1;p.drag=p.grav=p.st=0;p.rot=random()*TAU;p.k=CELL.glow;p.hit=0;p.fade=1;p.spin=0;p.dirv=null;p.L=0;p.up=0;for(const k in o)p[k]=o[k];glows.push(p);return p}
function flashLight(x,y,z,r,c,I,life,shadow=true,pw=2){const l=take('lamp',()=>({}));l.x=x;l.y=y;l.z=z;l.r=r;l.c=c;l.I=I;l.life=life;l.t=0;l.shadow=shadow;l.pw=pw;l.birth=T0;lamps2.push(l)}
function mark(p,n,s,cell,c,o={}){V.probe(p[0]+n[0]*.3,p[1]+n[1]*.3,p[2]+n[2]*.3,prb);const e=o.raw?-1:(prb[0]+prb[1]+prb[2])/3+.03,l=o.raw?1:3/(prb[0]+prb[1]+prb[2]+.09);decals.push({p,n,s,cell,c:o.raw?c:[c[0]**2*(prb[0]+.03)*l,c[1]**2*(prb[1]+.03)*l,c[2]**2*(prb[2]+.03)*l],rot:o.rot??random()*TAU,w:o.w||1,a:o.a??1,e,me:o.me||0,t:0,of:o.of});if(decals.length>NM-4)decals.shift()}
function bit(kind,x,y,z,vx,vy,vz,tone=1,own=null){const B=bits[kind];if(B.list.length>=60)give('bit',B.list.shift());const f=nrm([sg(),sg()*.4,sg()]),r=nrm(cross([.1,1,.2],f)),u=cross(f,r),b=take('bit',()=>({m:new Float32Array(16),v:[0,0,0],w:[0,0,0],E:new Float32Array(7)}));axes(r,u,f,[x,y,z],b.m);b.v[0]=vx;b.v[1]=vy;b.v[2]=vz;for(let k=0;k<3;k++)b.w[k]=sg()*26;b.t=0;b.n=0;b.rest=false;b.tone=tone;b.own=own;b.lit=false;b.lightAt=-1;b.kind=kind;B.list.push(b)}
const wetAt=(x,z)=>{const e=Ops.place.half;return abs(x)<e&&abs(z)<e&&!!V.A.wetFloor?.[Math.floor((z+e)*8)*16*e+Math.floor((x+e)*8)]};
// ------------------------------------------------------------------ what each kind of event throws out
const FLASH=[ // size, brightness, light colour, light radius, smoke, tongue length
 [.17,1,[1,.70,.36],8,.5,.42],[.13,.8,[1,.72,.40],6.5,.35,.30],[.22,1.15,[1,.68,.32],9,.7,.55],[.32,1.6,[1,.70,.36],11,1.2,.85],[.36,1.7,[1,.62,.28],11,1.6,.95],[.17,1,[1,.72,.38],8,.5,.40],[.26,1.5,[.42,.72,1],11,.25,.7],[.19,1.05,[1,.70,.36],7,.55,.36],[.14,.85,[1,.70,.36],6.5,.35,.30],[.42,1.6,[1,.66,.32],11,2.2,.6]];
const pend=[]; // own muzzle effects wait for the camera of that view
function shotFX(g,e){const p=g.players[e.id],s=st[e.id];if(!p||!s)return;const wi=e.w,A=Crew.gear[Crew.NAMES[wi]].a;if(p.dead)return;
 const left=wi===8&&s.gun2&&!s.side,m=left?s.gun2:s.gun,mz=at(m,A.muzzle),F=nrm([m[8],m[9],m[10]]);const me=p.seat>=0&&viewers.includes(p);
 const f=FLASH[wi],b=.85+random()*.3;flashLight(mz[0]+F[0]*.12,mz[1]+F[1]*.12,mz[2]+F[2]*.12,f[3],f[2],f[1]*(wi===6?10:12)*b*(me?.72:1)*api.dim,wi===6?.16:.075);
 pend.push({p,wi,left,mz,F,me,e,t:g.time});if(!me)muzzleFX(mz,F,wi,1);
 if(!me)ejectFX(g,p,wi,m,A,null)
}
function muzzleFX(mz,F,wi,k,I=1){I*=api.dim;const f=FLASH[wi],s=f[0]*k*(.85+random()*.35),[x,y,z]=mz,ion=wi===6,c=ion?[.5,.8,1.6]:[1.5,1.02,.56];
 glow({x:x+F[0]*s*.35,y:y+F[1]*s*.35,z:z+F[2]*s*.35,s:s*1.05,life:.042,c,I:3.6*f[1]*I,k:CELL.burst,g:s*4});glow({x:x+F[0]*f[5]*k*.42,y:y+F[1]*f[5]*k*.42,z:z+F[2]*f[5]*k*.42,s:s*.62,life:.040,c,I:5*f[1]*I,k:CELL.tongue,dirv:F,L:f[5]*k,g:0});glow({x,y,z,s:s*2.4,life:.05,c,I:.55*f[1]*I,k:CELL.glow});
 if(ion){for(let i=0;i<9*q3;i++){const a=sg()*.7,b=sg()*.7;glow({x,y,z,vx:F[0]*3+a*4,vy:F[1]*3+sg()*3,vz:F[2]*3+b*4,s:.006,st:.03,life:.12+random()*.14,c:[.5,.8,1.8],I:5,drag:5,k:CELL.spark})}}
 else for(let i=0;i<(wi===4||wi===9?10:3)*q3;i++)glow({x,y,z,vx:F[0]*rnd(16,6)+sg()*2.2,vy:F[1]*rnd(16,6)+sg()*2.2+.5,vz:F[2]*rnd(16,6)+sg()*2.2,s:.005,st:.022,life:rnd(.16,.05),c:[1.6,.8,.25],I:5,drag:7,grav:6,k:CELL.spark});
 const n=Math.round((1+f[4]*1.6)*q3);for(let i=0;i<n;i++){const v=rnd(2.6,.8);puff({x:x+F[0]*.06,y:y+F[1]*.06,z:z+F[2]*.06,vx:F[0]*v+sg()*.25,vy:F[1]*v+.22+random()*.2,vz:F[2]*v+sg()*.25,s:.035+.03*f[4]*k,g:.24+.12*f[4],life:rnd(.9,.45)+f[4]*.18,a:.13+.05*min(f[4],1.5),c:ion?[.55,.62,.72]:[.62,.60,.57],drag:3.4,rise:.25})}}
function ejectFX(g,p,wi,m,A,scr){const br=arms[wi].brass;if(!br||A.eject==null)return;const kind=br===1?'case9':br===2?'case5':'hull',late=wi===3?.44:wi===4?.24:0;const go=()=>{const s=st[p.id],M=scr?Crew.fpv[p.id].m:s.gun2&&!s.side?s.gun2:s.gun;if(!M||p.dead||p.away||weapon(p).i!==wi)return;let q=at(M,A.eject);if(scr)q=Crew.screenFix(scr.c,Crew.fpv[p.id].focal||scr.c.focal,q);const lf=!scr&&s.gun2&&!s.side||scr&&scr.left?-1:1,R=dir(M,[lf,0,0]),U=dir(M,[0,1,0]),B=dir(M,[0,0,-1]),v=rnd(2.7,1.8),u=rnd(1.9,1.1),b=rnd(.7,-.1);
  bit(kind,...q,R[0]*v+U[0]*u+B[0]*b+s.vx,R[1]*v+U[1]*u+B[1]*b,R[2]*v+U[2]*u+B[2]*b+s.vz,1,p.id);const o=bits[kind].list.at(-1);const f=nrm([M[8],M[9],M[10]]);o.m=axes([M[0],M[1],M[2]],[M[4],M[5],M[6]],f,q);if(random()<.5)puff({x:q[0],y:q[1],z:q[2],vx:R[0]*.5,vy:.3,vz:R[2]*.5,s:.015,g:.10,life:.4,a:.10,c:[.6,.6,.6]})};if(late)later.push({t:T0+late,f:go});else go()}
const later=[];
const DUST={0:[.52,.50,.46],1:[.46,.29,.22],2:[.32,.32,.33],3:[.6,.68,.7],4:[.30,.29,.28]};
// What was really hit. The picture knows better than the simple shapes: painted steel, brick, concrete, road
const STEEL=[5,6,7,11,12,13];
function impactFX(g,e){
 const w=arms[e.w],pel=w.pellets>1,big=clamp(w.dmg/45,.55,1.7)*(pel?.62:1),d=[e.dx,e.dy,e.dz];let P=[e.x,e.y,e.z],N=[e.nx,e.ny,e.nz];const hit=V.mesh.hit(e.x,e.y,e.z,d[0],d[1],d[2],.75,.6);let m=e.m;const L=hit?hit.mat:-1;
 if(hit&&m!==2&&m!==3){if(STEEL.includes(L))m=2;else if(L===4)m=1;else if(hit.ny>.7&&(L===0||L===1||L===10))m=4;else if(m===1)m=0}
 if(hit&&(m!==2||STEEL.includes(L))){P=[hit.x,hit.y,hit.z];N=[hit.nx,hit.ny,hit.nz]}
 // roofs, lintels and lamps have no drawn box behind them now and then: stay on the solid
 e.px=P[0];e.py=P[1];e.pz=P[2];e.mat=m;e.lay=m===2&&!STEEL.includes(L)?-1:L;
 const near=nearest(P),k=(near<16?1:near<30?.6:.3)*(pel?.45:1),[x,y,z]=P,red=m===1,R=nrm(sub(d,[N[0]*2*dot(d,N),N[1]*2*dot(d,N),N[2]*2*dot(d,N)])),c=DUST[m],paved=m===4&&L===1,many=v=>{const n=v*k*q3;return Math.floor(n)+(random()<n%1?1:0)};
 const wet=m===4&&abs(y)<.09&&wetAt(x,z),ion=e.w===6,from=(o=.03)=>[x+N[0]*o,y+N[1]*o+.004,z+N[2]*o];
 const toss=(kind,v0,v1,side,up,tone)=>{const v=rnd(v1,v0),q=from();bit(kind,...q,(N[0]*.8+R[0]*.35)*v+sg()*side,(N[1]*.8+R[1]*.35)*v+rnd(up,up*.15),(N[2]*.8+R[2]*.35)*v+sg()*side,tone)};
 // some rounds skip off and whine away: a streak along the new path
 if(!ion&&m!==3&&(e.ric||random()<(m===2?.38:m===4?.10:.15)*(pel?.4:1))){e.fly=R;const a=from(),h=Ops.trace(...a,...R,14),l=min(h?h.t:14,rnd(13,6));if(l>.6)trails.push({a,b:add(a,R,l),t:0,life:.13,c:[1.7,.95,.34],thin:1})}
 if(m===3){ // glass
  mark(P,N,.115*big+.05,HOLE.glass,[.9,.97,1],{me:.4});for(let i=many(13);i>0;i--)bit('shard',x+N[0]*.03,y+sg()*.06,z+N[2]*.03,N[0]*rnd(2.6,.4)+sg()*1.2,rnd(1.6,-.4),N[2]*rnd(2.6,.4)+sg()*1.2,1);for(let i=many(6);i>0;i--)glow({x,y,z,vx:N[0]*3+sg()*3,vy:sg()*2+1,vz:N[2]*3+sg()*3,s:.005,st:.012,life:.16,c:[.8,.95,1.1],I:2.2,drag:3,grav:9,k:CELL.spark});puff({x,y,z,vx:N[0]*.7,vy:.1,vz:N[2]*.7,s:.05,g:.5,life:.45,a:.16,c});return}
 // marks are cut where the round struck: a pit when it stops, a gouge along its path when it skips off
 const tone=m===2?[.70,.70,.72]:red?[.64,.40,.31]:m===4&&!paved?[.40,.39,.38]:[.62,.60,.56];
 if(e.ric){const tx=nrm(abs(N[1])>.9?cross([1,0,0],N):cross([0,1,0],N)),by=cross(N,tx),a=atan2(dot(d,by),dot(d,tx));mark(P,N,(m===2?.034:.050)*big+.010,m===2?HOLE.scratch:HOLE.gouge,tone,{rot:a,w:3.1,me:m===2?.9:.05})}
 else mark(P,N,(m===2?.034:m===4?.056:.072)*big*(ion?1.6:1)*(pel?.8:1),m===2?HOLE.metal:red?HOLE.brick:m===4&&!paved?HOLE.road:HOLE.stone,tone,{me:m===2?.9:.04});
 const cc=ion?[.5,.85,1.8]:[1.8,1.0,.34];
 if(m===2||ion||e.ric){
  for(let i=many((m===2?20:7)*(ion?1.5:1));i>0;i--){const o=e.ric?R:nrm(add([N[0]*.9,N[1]*.9,N[2]*.9],R,.6)),v=rnd(13,3)*(e.ric?1.2:1),j=e.ric?.32:.75;glow({x:x+N[0]*.01,y:y+N[1]*.01,z:z+N[2]*.01,vx:(o[0]+sg()*j)*v,vy:(o[1]+sg()*j)*v+.6,vz:(o[2]+sg()*j)*v,s:rnd(.0060,.003),st:.020,life:rnd(.46,.12),c:cc,I:6,drag:1.6,grav:9.8,hit:1,k:CELL.spark})}
  if(m===2)for(let i=many(5);i>0;i--)glow({x:x+N[0]*.02,y:y+N[1]*.02,z:z+N[2]*.02,vx:N[0]*rnd(3.5,1)+sg()*1.8,vy:rnd(3,.6),vz:N[2]*rnd(3.5,1)+sg()*1.8,s:.0075,st:.012,life:rnd(1.1,.5),c:[1.9,.72,.20],I:5,drag:.5,grav:9.8,hit:1,k:CELL.spark}); // hot drops that fall and bounce
  glow({x:x+N[0]*.03,y:y+N[1]*.03,z:z+N[2]*.03,s:(m===2?.17:.10)*big,life:.055,c:cc,I:2.2,k:CELL.star});if(near<18)flashLight(x+N[0]*.12,y+N[1]*.12,z+N[2]*.12,m===2?3.4:2.6,ion?[.4,.7,1]:[1,.66,.3],m===2?1.7:1,.07,false)}
 if(m===2){for(let i=many(3.2*big);i>0;i--)toss('fleck',1,4,1.6,2.2,1);puff({x:x+N[0]*.04,y:y+N[1]*.04,z:z+N[2]*.04,vx:N[0]*.8,vy:.3,vz:N[2]*.8,s:.03,g:.40,life:.6,a:.20,c})}
 else{
  // stone bursts: a jet of dust, lumps, grit, a cloud that hangs, and crumbs that keep falling from the hole
  const road=m===4&&!paved,lump=red?'brick':road?'tar':'chunk',lump2=red?'brick2':road?'tar':'chunk2',str=road?.6:1;
  for(let i=many((3+big*2.2)*str);i>0;i--){const v=rnd(4.6,1)*big;puff({x:x+N[0]*.03,y:y+N[1]*.03+.01,z:z+N[2]*.03,vx:N[0]*v+sg()*.7,vy:N[1]*v+sg()*.45+.3,vz:N[2]*v+sg()*.7,s:.05*big+.03,g:rnd(1.35,.7)*big,life:rnd(1.5,.7),a:wet?.15:.40,c,drag:4.8,rise:-.10})}
  if(!wet&&near<26)for(let i=many(1.6*str);i>0;i--)puff({x:x+N[0]*.12,y:y+N[1]*.12+.02,z:z+N[2]*.12,vx:N[0]*.9+sg()*.3,vy:.12,vz:N[2]*.9+sg()*.3,s:.16*big,g:.42,life:rnd(3.2,1.9),a:.20,c,drag:1.9,rise:-.05});
  for(let i=many((3+3.4*big)*str);i>0;i--)toss(random()<.42?lump2:lump,1.4,5.2,1.9,3.2,m===0||paved?rnd(.62,.36):1);
  for(let i=many((6+4*big)*str);i>0;i--)toss(random()<.3?'chip2':'chip',1.5,7,2.4,3.4,red?.55:road?.30:rnd(.7,.4));
  if(abs(N[1])<.5&&near<18)for(let i=0;i<3;i++)later.push({t:T0+rnd(.55,.10),f:()=>bit(random()<.4?lump:'chip',x+N[0]*.04+sg()*.05,y-.02,z+N[2]*.04+sg()*.05,N[0]*rnd(.6,.1),-.2,N[2]*rnd(.6,.1),red?.55:1)});
  if(!e.ric&&!road&&random()<.45)glow({x,y,z,s:.06,life:.045,c:[1.4,.8,.3],I:2,k:CELL.star})}
 if(wet){for(let i=many(12);i>0;i--)glow({x,y:y+.01,z,vx:sg()*1.5,vy:rnd(4.2,1.4),vz:sg()*1.5,s:.008,st:.02,life:rnd(.5,.22),c:[.42,.5,.62],I:.9,grav:9.8,k:CELL.spark});glow({x,y:y+.13,z,s:.18*big,g:.6,life:.18,c:[.36,.44,.55],I:.9,k:CELL.splash,rot:0,up:1})}
}
function fleshFX(g,e){
 const h=e.hit||{x:e.x,y:e.y,z:e.z,nx:-sin(e.a),ny:.1,nz:-cos(e.a)},N=[h.nx,h.ny,h.nz],{x,y,z}=h;
 const shooter=g.players[(e.h>>1)-1],victim=g.players[e.id],head=e.h&1,mel=e.w===10;
 const finish=shooter&&shooter.seat>=0&&viewers.includes(shooter)&&victim?.seat<0&&Ops.rival(shooter,victim)&&
  (e.id>=4||!g.city&&g.humans.length===1&&!roomOpen())&&!reducedMotion.matches;
 const col=[1.8,1.05,.4],k=finish?q3*.45:q3;
 if(finish){
  // A few short-lived, lit flecks at the actual impact. No marks on the surroundings.
  for(let i=0;i<5*q3;i++){
   const side=sg()*1.55,v=rnd(1.05,.45);
   puff({x,y,z,vx:N[0]*v+cos(e.a)*side,vy:rnd(1.35,.15),vz:N[2]*v-sin(e.a)*side,
    k:CELL.mote,s:rnd(.084,.045),g:0,drag:3,rise:-2.6,life:rnd(.24,.15),a:.86,c:[.32,.009,.015]})
  }
 }
 for(let i=0;i<(mel?3:9)*k;i++){const v=rnd(7,2);glow({x,y,z,vx:(N[0]+sg()*.8)*v,vy:(N[1]+sg()*.8)*v+.8,vz:(N[2]+sg()*.8)*v,s:.0045,st:.02,life:rnd(.3,.08),c:col,I:5.5,drag:2.5,grav:9.8,k:CELL.spark})}
 glow({x:x+N[0]*.04,y:y+N[1]*.04,z:z+N[2]*.04,s:head?.24:.15,life:.055,c:col,I:head?4:2.6,k:CELL.star});for(let i=0;i<3*k;i++)puff({x,y,z,vx:N[0]*.8+sg()*.4,vy:.35+sg()*.2,vz:N[2]*.8+sg()*.4,s:.05,g:.38,life:rnd(.6,.35),a:.24,c:[.34,.33,.33]});if(!mel)for(let i=0;i<2*k;i++)bit('chip',x,y,z,N[0]*2+sg(),1.6,N[2]*2+sg(),.45)
}
function boomFX(g,e){const{x,y,z}=e,k=q3,gr=y<.7,c=[1.7,.82,.28];flashLight(x,max(y,.4)+.3,z,17,[1,.62,.28],78*(.3+.7*api.dim),.42,true,1.6);
 glow({x,y:y+.3,z,s:.9,g:13,life:.085,c:[1.8,1.2,.6],I:3.2,k:CELL.burst});glow({x,y:y+.4,z,s:3.4,life:.14,c,I:.55});
 for(let i=0;i<14*k;i++){const a=random()*TAU,u=random(),v=rnd(7,1.6);glow({x:x+cos(a)*.2,y:y+.15+random()*.3,z:z+sin(a)*.2,vx:cos(a)*v*(1-u*.5),vy:(.4+u)*v*.75,vz:sin(a)*v*(1-u*.5),s:rnd(.42,.22),g:rnd(2.6,1.4),life:rnd(.40,.18),c:[1.7,.62,.15],I:.85,drag:6,k:random()<.5?CELL.fire:CELL.fire2,fade:1.6,spin:sg()*3})}
 for(let i=0;i<46*k;i++){const a=random()*TAU,u=random()*1.2,v=rnd(19,5);glow({x,y:y+.15,z,vx:cos(a)*v*cos(u),vy:sin(u)*v+1.5,vz:sin(a)*v*cos(u),s:rnd(.009,.004),st:.018,life:rnd(1.05,.25),c:[1.8,.9,.28],I:6,drag:1.7,grav:9.8,hit:1,k:CELL.spark})}
 for(let i=0;i<13*k;i++){const a=random()*TAU,v=rnd(5.5,1.2);puff({x:x+cos(a)*.2,y:y+.15+random()*.5,z:z+sin(a)*.2,vx:cos(a)*v,vy:rnd(4.5,1),vz:sin(a)*v,s:rnd(.42,.24),g:rnd(2.4,1.3),life:rnd(.75,.42),a:.9,c:[.20,.17,.15],drag:5.5,rise:1.2,em:rnd(1.9,1.1),spin:sg()*2})}
 for(let i=0;i<18*k;i++){const a=random()*TAU,v=rnd(4.2,.7);puff({x:x+cos(a)*.3,y:y+.2+random()*.4,z:z+sin(a)*.3,vx:cos(a)*v,vy:rnd(2.8,.7),vz:sin(a)*v,s:rnd(.5,.28),g:rnd(1.1,.6),life:rnd(3.0,1.5),a:.62,c:[.17,.16,.155],drag:2.6,rise:.55,em:i<8?.7:0})}
 if(gr){for(let i=0;i<16*k;i++){const a=i/16*TAU+sg()*.2,v=rnd(9,5.5);puff({x:x+cos(a)*.4,y:.14,z:z+sin(a)*.4,vx:cos(a)*v,vy:.3,vz:sin(a)*v,s:.24,g:1.35,life:rnd(1.6,.8),a:.38,c:[.42,.40,.37],drag:4.4,rise:.05})}mark([x,.004,z],[0,1,0],1.35,HOLE.scorch,[1,1,1],{raw:true,a:.86})}
 else{const h=V.mesh.hit(x,y,z,0,-1,0,.1,2.5);if(h)mark([h.x,h.y,h.z],[h.nx,h.ny,h.nz],.8,HOLE.scorch,[1,1,1],{raw:true,a:.8})}
 for(const b of Ops.solids){if(b.m===3)continue;const px=clamp(x,b.l,b.r),pz=clamp(z,b.b,b.t),D=hypot(px-x,pz-z);if(D<1.25&&D>.02&&b.h>y&&b.y<y+.4){const n=nrm([x-px,0,z-pz]);if(max(abs(n[0]),abs(n[2]))<.95)continue;const h=V.mesh.hit(x,y+.35,z,-n[0],0,-n[2],0,1.6);if(h&&abs(h.ny)<.3)mark([h.x,h.y,h.z],[h.nx,h.ny,h.nz],1.05-D*.4,HOLE.scorch,[1,1,1],{raw:true,a:.75})}}
 for(let i=0;i<16*k;i++){const a=random()*TAU;bit(random()<.5?'chip2':'chip',x,y+.1,z,cos(a)*rnd(9,2),rnd(8,2),sin(a)*rnd(9,2),.5)}
 for(const p of g.players){const D=hypot(p.x-x,p.z-z);shake[p.id]=min(1.2,shake[p.id]+clamp(1.25-D/15,0,1))}}
const shake=new Array(16).fill(0);
function waveFX(g,e){const p=g.players[e.id],c=Crew.rgb(p),[x,z]=[e.x,e.z];flashLight(x,(p.floor||0)+1.1,z,7,c,9,.5,false);for(let i=0;i<20*q3;i++){const a=i/20*TAU;if(p.who===3)puff({x:x+cos(a)*.25,y:rnd(1.6,.1),z:z+sin(a)*.25,vx:cos(a)*1.3,vy:.35,vz:sin(a)*1.3,s:.2,g:.75,life:rnd(1.3,.7),a:.42,c:[.30,.20,.42],drag:3});else glow({x:x+cos(a)*.4,y:rnd(1.5,.1),z:z+sin(a)*.4,vx:cos(a)*rnd(5,2),vy:sg()*1.4+.8,vz:sin(a)*rnd(5,2),s:.012,st:.03,life:rnd(.55,.25),c,I:3.4,drag:3.5,k:CELL.spark})}
 if(p.who===1)for(let i=0;i<8*q3;i++)puff({x:x-sin(p.a)*i*.35,y:(p.floor||0)+.1,z:z-cos(p.a)*i*.35,vx:sg()*.4,vy:.3,vz:sg()*.4,s:.12,g:.7,life:.8,a:.24,c:[.45,.42,.4]})}
function stepFX(p,foot,v){const s=st[p.id],P=s.P['an'+(foot?'L':'R')];if(!P||q3<.6)return;const near=nearest(P);if(near>13)return;const[x,,z]=P;if(abs(p.y)<.09&&wetAt(x,z)){for(let i=0;i<(v>5?5:2);i++)glow({x:x+sg()*.05,y:.03,z:z+sg()*.05,vx:sg()*.9+s.vx*.3,vy:rnd(1.9,.6),vz:sg()*.9+s.vz*.3,s:.006,st:.016,life:rnd(.3,.14),c:[.42,.5,.62],I:.8,grav:9.8,k:CELL.spark})}else if(v>4.8)puff({x,y:(p.floor||0)+.05,z,vx:sg()*.2,vy:.12,vz:sg()*.2,s:.05,g:.4,life:.6,a:.12,c:[.42,.40,.38]})}
let viewers=[];const nearest=p=>{let d=1e9;for(const v of viewers)d=min(d,hypot(p[0]-v.x,p[2]-v.z));return d};
const seen=new WeakSet();let win=null,winT=0;
const heli3={};
function step(g,views){
 T0=g.time;let dt=clamp(T0-(step.last??T0),0,.21);if(g!==step.g||T0<(step.last??0)-.5){clear();step.g=g;dt=0}step.last=T0;if(Crew.advance.fixed!=null)dt=Crew.advance.fixed;DT=dt;q3=[.42,.7,1,1.15][V.tier]??1;
 viewers=views&&views.length&&views[0].p?views.map(v=>v.p):g.humans&&g.humans.length?g.humans:[g.players[0]];pend.length=0;
 for(const e of g.ev){if(seen.has(e))continue;seen.add(e);if(T0-e.at>.4)continue;switch(e.type){case'shot':shotFX(g,e);break;case'imp':if(!e.loose)impactFX(g,e);break;case'flesh':fleshFX(g,e);break;case'boom':boomFX(g,e);break;case'wave':waveFX(g,e);break;case'out':{const s=st[e.id];if(s.P.che)for(let i=0;i<5*q3;i++)puff({x:s.P.che[0]+sg()*.15,y:s.P.che[1]+sg()*.2,z:s.P.che[2]+sg()*.15,vx:sin(e.a)*1.2+sg()*.3,vy:.4,vz:cos(e.a)*1.2+sg()*.3,s:.09,g:.5,life:.7,a:.2,c:[.3,.3,.32]})}}}
 for(let i=later.length-1;i>=0;i--)if(later[i].t<=T0){const f=later[i].f;later.splice(i,1);f()}
 for(let i=0;i<16;i++)shake[i]*=exp(-dt*3.4);
 // puffs
 for(let i=puffs.length-1;i>=0;i--){const p=puffs[i];if(p.birth===T0)continue;p.t+=dt;if(p.t>=p.life){puffs[i]=puffs[puffs.length-1];puffs.pop();give('puff',p);continue}const k=exp(-p.drag*dt);p.vx=p.vx*k+.12*(1-k);p.vy=p.vy*k+p.rise*(1-k);p.vz=p.vz*k+.05*(1-k);p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.s+=p.g*dt*(1-p.t/p.life*.6);p.rot+=p.spin*dt;if(p.y<.06&&p.vy<0){p.y=.06;p.vy=0}}
 for(let i=glows.length-1;i>=0;i--){const p=glows[i];if(p.birth===T0)continue;p.t+=dt;if(p.t>=p.life){glows[i]=glows[glows.length-1];glows.pop();give('glow',p);continue}const k=exp(-p.drag*dt);p.vx*=k;p.vy=p.vy*k-p.grav*dt;p.vz*=k;
  // A swept ray catches the thin catwalks and rails even between slow frames.
  const contact=(p.hit||p.k===CELL.spark&&p.st)&&dt>0?sweep(p.x,p.y,p.z,p.vx,p.vy,p.vz,dt):null;
  const span=contact?contact.t:dt;
  p.x+=p.vx*span;p.y+=p.vy*span;p.z+=p.vz*span;p.s+=p.g*dt;if(p.spin)p.rot+=p.spin*dt;
  if(contact){
   const {nx,ny,nz}=contact,d=p.vx*nx+p.vy*ny+p.vz*nz;
   p.x+=nx*.008;p.y+=ny*.008;p.z+=nz*.008;
   p.vx=.69*p.vx-1.07*d*nx;p.vy=.69*p.vy-1.07*d*ny;p.vz=.69*p.vz-1.07*d*nz;
   p.life=p.t+(p.life-p.t)*(p.hit?.71:.18);p.I*=.76
  }}
 for(let i=lamps2.length-1;i>=0;i--){const l=lamps2[i];if(l.birth!==T0)l.t+=dt;if(l.t>=l.life){lamps2.splice(i,1);give('lamp',l);continue}const k=(1-l.t/l.life)**l.pw;V.addLight(l.x,l.y,l.z,l.r,l.c,l.I*k,l.shadow)}
 for(const k in bits)moveBits(g,bits[k],dt);
 for(const r of g.rockets)rocketFX(g,r,dt);clouds(g,dt);flagFX(g);magsStep(g,dt);ageTrails(dt);ambient(g,dt);
 if(g.winner){if(win!==g.winner){win=g.winner;winT=T0;fire.length=0}}else win=null;if(win)works(g,dt)}
function clear(){
 puffs.length=glows.length=lamps2.length=decals.length=trails.length=mags.length=later.length=pend.length=cl.length=fire.length=0;
 for(const k in bits)bits[k].list.length=0;
 for(const m of MUZ)m.at=null;
 loadSeen.fill(0);shake.fill(0);win=null;works.t=ambient.t=0
}
hooks.prep.push(step);
// Pass velocity to the slab test so hit.t is time, not distance.
function sweep(x,y,z,vx,vy,vz,dt){
 const hit=Ops.trace(x,y,z,vx,vy,vz,dt+.000001);
 const roof=Ops.place.roof,top=roof&&vy>0?(roof-y)/vy:Infinity;
 if(top>=0&&top<(hit?.t??dt))return {t:top,nx:0,ny:-1,nz:0};
 return hit
}
const LUMP={chunk:.018,chunk2:.029,brick:.018,brick2:.028,tar:.016}; // half height when it lies still
function moveBits(g,B,dt){const L=B.list,h=dt;for(let i=L.length-1;i>=0;i--){const b=L[i];b.t+=dt;if(b.t>(LUMP[b.kind]?11:b.kind[0]==='c'&&b.kind!=='chip'&&b.kind!=='chip2'||b.kind==='hull'?14:b.kind==='shard'?7:4)){L.splice(i,1);give('bit',b);continue}if(b.rest)continue;b.v[1]-=9.81*h;const m=b.m;const oldY=m[13];
  const hit=sweep(m[12],oldY,m[14],b.v[0],b.v[1],b.v[2],h),time=hit?hit.t:h;
  for(let j=0;j<3;j++)m[12+j]+=b.v[j]*time;
  if(hit&&hit.ny!==1){
   const j=hit.nx?0:hit.ny?1:2;
   m[12+j]+=.009*(hit.nx||hit.ny||hit.nz);b.v[j]*=-.35
  }
  const wl=Math.sqrt(b.w[0]*b.w[0]+b.w[1]*b.w[1]+b.w[2]*b.w[2]),th=wl*h;if(th>1e-4){const A=b.w[0]/wl,B1=b.w[1]/wl,C=b.w[2]/wl,c=cos(th),s=sin(th);for(let o=0;o<12;o+=4){const X=m[o],Y=m[o+1],Z=m[o+2],d=(A*X+B1*Y+C*Z)*(1-c);m[o]=X*c+(B1*Z-C*Y)*s+A*d;m[o+1]=Y*c+(C*X-A*Z)*s+B1*d;m[o+2]=Z*c+(A*Y-B1*X)*s+C*d}}
  const R=LUMP[b.kind]||b.kind==='hull'&&.0105||(b.kind[0]==='c'&&b.kind!=='chip'&&b.kind!=='chip2'?.005:.008);
  const floor=hit?.ny===1?m[13]:Ops.floorAt(m[12],m[14],oldY,.001);
  if(m[13]<floor+R&&b.v[1]<=0){m[13]=floor+R;const v=-b.v[1];if(v>.35){b.n++;if(b.kind==='case9'||b.kind==='case5'||b.kind==='hull')if(b.n<4)Ops.event(g,'clink',{x:m[12],y:floor+.02,z:m[14],v,k:b.kind,i:b.n});if(LUMP[b.kind]&&b.n<3&&v>.9&&random()<.5)Ops.event(g,'clink',{x:m[12],y:floor+.02,z:m[14],v,k:'stone',i:b.n});b.v[1]=v*(b.kind==='hull'?.28:.42);b.v[0]*=.62;b.v[2]*=.62;for(let e=0;e<3;e++)b.w[e]=b.w[e]*.6+sg()*6}else{b.v[1]=0;const k=exp(-h*7);b.v[0]*=k;b.v[2]*=k;for(let e=0;e<3;e++)b.w[e]*=k;const fy=m[9];m[8]*=1;if(abs(fy)>.05){m[9]*=.7;const f=nrm([m[8],m[9],m[10]]),r=nrm(cross([m[4],m[5],m[6]],f)),u=cross(f,r);axes(r,u,f,[m[12],m[13],m[14]],m)}if(hypot(b.v[0],b.v[2])<.05&&abs(m[9])<.06){b.rest=true}}}}}
// ------------------------------------------------------------------ bullets you can see
const MUZ=Array.from({length:16},()=>({}));
function ageTrails(dt){for(let i=trails.length-1;i>=0;i--){trails[i].t+=dt;if(trails[i].t>=trails[i].life)trails.splice(i,1)}}
function tracers(c,g,me,out){ // one bright streak per round, from the real muzzle to where the round is now
 for(const b of g.bullets){const s=st[b.p.id],mine=b.p===me;const key=mine?'muzzleOwn':'muzzleWorld';let off=b[key];
  if(!off){
   const w=pend.find(q=>q.p===b.p),mz=mine&&MUZ[me.id].at?MUZ[me.id].at:w?w.mz:s.P.pel?at(s.gun,Crew.gear[Crew.NAMES[b.w.i]].a.muzzle):[b.ox,b.oy,b.oz];
   off=b[key]=[mz[0]-b.ox,mz[1]-b.oy,mz[2]-b.oz]
  }
  const ion=b.w.i===6,v=b.v,L=min(b.go,ion?30:clamp(v*.0135,2.2,7.5))*(b.w.pellets>1?.6:1);if(L<.25)continue;const e=(d)=>exp(-d*.16),h0=e(b.go),h1=e(max(0,b.go-L)),q=b.n?0:1;const X=b.x+off[0]*h0*q,Y=b.y+off[1]*h0*q,Z=b.z+off[2]*h0*q,x=b.x-b.dx*L+off[0]*h1*q,y=b.y-b.dy*L+off[1]*h1*q,z=b.z-b.dz*L+off[2]*h1*q;const d=hypot((X+x)/2-c.x,(Y+y)/2-c.y,(Z+z)/2-c.z),wd=max(.0065*(ion?2.4:b.w.dmg>90?1.7:1),d*(b.w.pellets>1?.95:1.35)/c.focal);const cc=ion?[.55,.85,2]:b.w.i===4?[1.9,1.0,.42]:b.p.id===me.id?[1.9,1.25,.55]:[2,.95,.35];
  out.push(X-(X-x)/2,Y-(Y-y)/2,Z-(Z-z)/2,wd*(b.n?.8:1),X-x,Y-y,Z-z,0,cc[0]*4.6,cc[1]*4.6,cc[2]*4.6,0,CELL.spark,0,0,0)}
 for(const t of trails){const k=1-t.t/t.life,n=10;for(let i=0;i<n;i++){const a=i/n,b=(i+1)/n,A=t.a,B=t.b,p=[0,1,2].map(e=>A[e]+(B[e]-A[e])*(a+b)/2),d=[0,1,2].map(e=>(B[e]-A[e])/n);out.push(...p,t.thin?.006:.012+.05*(1-k),...d,0,t.c[0]*k*k*1.8,t.c[1]*k*k*1.8,t.c[2]*k*k*1.8,0,CELL.spark,0,0,0)}}}
// ion rounds leave a glowing channel in the air
hooks.prep.push(g=>{for(const e of g.ev){if(e.ionSeen||e.type!=='imp'&&e.type!=='shot')continue;if(e.w!==6)continue;e.ionSeen=1;if(e.type==='imp'){const s=st[e.id];if(!s||!s.P.pel)continue;const mz=at(s.gun,Crew.gear.ion.a.muzzle);trails.push({a:MUZ[e.id].at&&viewers.some(v=>v.id===e.id)?MUZ[e.id].at.slice():mz,b:[e.x,e.y,e.z],t:0,life:.42,c:[.4,.72,1.6]})}}});
// ------------------------------------------------------------------ rockets, grenades, smoke, dropped magazines
function rocketFX(g,r,dt){const k=q3;if(r.kind==='rocket'){const v=hypot(r.dx,r.dy,r.dz)||1,d=[r.dx/v,r.dy/v,r.dz/v];V.addLight(r.x-d[0]*.4,r.y-d[1]*.4,r.z-d[2]*.4,8,[1,.62,.28],7.5+random()*2.5,true);r.fx=(r.fx||0)+dt*v;const n=min(6,r.fx/.30|0);r.fx-=n*.30;for(let i=0;i<n;i++){const b=i*.30+.3;puff({x:r.x-d[0]*b,y:r.y-d[1]*b,z:r.z-d[2]*b,vx:sg()*.3-d[0]*1.5,vy:sg()*.25+.1,vz:sg()*.3-d[2]*1.5,s:.07,g:.42,life:rnd(1.9,1.0),a:.40,c:[.66,.65,.63],drag:2.2,rise:.18,em:.4});if(random()<.7*k)glow({x:r.x-d[0]*b,y:r.y-d[1]*b,z:r.z-d[2]*b,vx:sg()*1.6-d[0]*4,vy:sg()*1.6,vz:sg()*1.6-d[2]*4,s:.006,st:.02,life:rnd(.4,.15),c:[1.8,.9,.3],I:4,grav:5,k:CELL.spark})}}
 else{r.w3=r.w3||[sg()*9,sg()*9,sg()*9];if(!r.m3)r.m3=euler(r.x,r.y,r.z,random()*6,random()*6,0);const m=r.m3;m[12]=r.x;m[13]=r.y;m[14]=r.z;const mv=hypot(r.dx,r.dz),w=mv<.4?0:1,th=len(r.w3)*dt*w*min(1,mv/4);if(th>1e-4){const ax=nrm(r.w3),c=cos(th),s=sin(th);for(const o of[0,4,8]){const v=[m[o],m[o+1],m[o+2]],x=cross(ax,v),d=dot(ax,v);for(let e=0;e<3;e++)m[o+e]=v[e]*c+x[e]*s+ax[e]*d*(1-c)}}if(r.kind==='smoke'&&r.t<.5&&random()<.5)puff({x:r.x,y:r.y+.05,z:r.z,vx:sg()*.6,vy:.8,vz:sg()*.6,s:.06,g:.7,life:.8,a:.3,c:[.7,.71,.72]});else if(r.kind==='frag'&&random()<.2*k)puff({x:r.x,y:r.y,z:r.z,vy:.2,s:.015,g:.12,life:.5,a:.12,c:[.6,.6,.6]})}}
const cl=[];
function clouds(g,dt){for(const s of g.smoke){let c=cl.find(o=>o.s===s||hypot(o.x-s.x,o.z-s.z,o.y-(s.y||0))<.05);if(!c){c={s,x:s.x,z:s.z,y:s.y||0,t:0,n:0,p:[]};const N=V.tier<1?9:V.tier<2?13:20;for(let i=0;i<N;i++){const a=i*2.39996,r=sqrt((i+.5)/N)*2.15,h=.35+1.35*((i*.618)%1);c.p.push({dx:cos(a)*r,dy:h*(1-r*.16),dz:sin(a)*r,s:rnd(1.45,1.1),rot:random()*TAU,sp:sg()*.16,k:i%4,ph:random()*TAU,d:i/N*.35})}cl.push(c)}c.s=s;c.seen=T0}
 for(let i=cl.length-1;i>=0;i--){const c=cl[i];c.t+=dt;c.k=c.seen===T0?clamp(c.s.t/1.4,0,1):max(0,(c.k??1)-dt*1.5);if(c.k<=0)cl.splice(i,1)}}
function dropMag(p,m,wi,v){mags.push({m:m.slice(),v,w:[sg()*4,sg()*3,sg()*4],wi,t:0,rest:false,n:0});if(mags.length>8)mags.shift()}
const loadSeen=new Array(16).fill(0);
function magsStep(g,dt){for(const p of g.players){const s=st[p.id],w=weapon(p),wi=w.i;if(p.load>0&&!p.dead&&s.P.pel){const u=1-p.load/(p.loadTime||w.load);if(loadSeen[p.id]===0&&u>Crew.MARK.out+.02){loadSeen[p.id]=1;if(wi!==4&&wi!==9&&wi!==8&&wi!==6){const own=viewers.includes(p)&&Crew.fpv[p.id].m;const m=s.gun;const q=own?own:m;dropMag(p,q,wi,[s.vx*.6+sg()*.3,-.6,s.vz*.6+sg()*.3])}if(wi===6||wi===8){dropMag(p,s.gun,wi,[sg()*.4,-.6,sg()*.4])}}}else loadSeen[p.id]=0}
 for(let i=mags.length-1;i>=0;i--){const b=mags[i];b.t+=dt;if(b.t>9){mags.splice(i,1);continue}if(b.rest)continue;const A=Crew.gear[Crew.NAMES[b.wi]];if(!b.c){const yy=b.wi===2?-.06:-.1;b.c=[0,yy,(b.wi===5?-.13:.11)];}b.v[1]-=9.81*dt;const m=b.m,c=at(m,b.c);let n=[c[0]+b.v[0]*dt,c[1]+b.v[1]*dt,c[2]+b.v[2]*dt];const th=len(b.w)*dt,ax=nrm(b.w),cs=cos(th),sn=sin(th);for(const o of[0,4,8]){const v=[m[o],m[o+1],m[o+2]],x=cross(ax,v),d=dot(ax,v);for(let e=0;e<3;e++)m[o+e]=v[e]*cs+x[e]*sn+ax[e]*d*(1-cs)}const floor=Ops.floorAt(n[0],n[2],c[1],.004);
 if(n[1]<floor+.05&&b.v[1]<=0){n[1]=floor+.05;const v=-b.v[1];if(v>.9){b.n++;Ops.event(g,'clink',{x:n[0],y:floor+.02,z:n[2],v,k:'mag'});b.v=[b.v[0]*.5,v*.24,b.v[2]*.5];b.w=[sg()*7,sg()*7,sg()*7]}else{b.rest=true;const f=nrm([m[8],0,m[10]]),u=[f[2],0,-f[0]],r=cross(u,f);m.set(axes(r,u,f,[0,0,0]));n[1]=floor+(b.wi===2?.045:.014)}}const o=dir(m,b.c);m[12]=n[0]-o[0];m[13]=n[1]-o[1];m[14]=n[2]-o[2];void A}}
// ------------------------------------------------------------------ flag, kits, markers, ambience
let flagM=null,flagWind=[1,0,0,0];const UP=axes([1,0,0],[0,0,-1],[0,1,0],[0,0,0]); // the pole is turned on the same lathe as the barrels, lying down
function flagFX(g){const f=g.flag;flagM=null;if(f.delay>0)return;const t=T0;let wx=.8+.35*sin(t*.7),wz=.45+.3*cos(t*.53);
 if(f.owner){const o=f.owner,s=st[o.id];if(!s.P.pel||o.dead)return;const b=Crew.bone(o.id,2);const r=[b[0],b[1],b[2]],u=[b[4],b[5],b[6]],k=[b[8],b[9],b[10]];const up=nrm(add(add([0,1,0],u,.9),k,-.32)),fw=nrm(cross(r,up)),R=cross(up,fw),p=add(add([b[12],b[13],b[14]],k,-.215),up,-.62);flagM=axes(R,up,fw,add(p,r,.05));wx=wx*.4-s.vx*.55;wz=wz*.4-s.vz*.55;V.addLight(p[0],p[1]+1.6,p[2],3.4,[1,.8,.35],1.1,false)}
 else{const home=hypot(f.x,f.z)<.5;flagM=home?euler(f.x,.0,f.z,.4,0,0):euler(f.x,.0,f.z,f.x*7+f.z*3,.16,.14);V.addLight(f.x,1.7,f.z,4.6,[1,.8,.35],1.6+.3*sin(t*3),false)}
 flagWind=[wx,0,wz,t]}
function ambient(g,dt){ // dry dust stirred up by the street vents near whoever is watching: thin, warm, and it settles
 ambient.t=(ambient.t||0)+dt;if(ambient.t<.24/q3)return;ambient.t=0;for(const[x,z,s]of STEAMS[Ops.place.name]||[]){if(nearest([x,0,z])>20)continue;puff({x:x+sg()*.2,y:.06,z:z+sg()*.2,vx:.22+sg()*.14,vy:rnd(.62,.35)*s,vz:sg()*.14,s:.12*s,g:.40*s,life:rnd(2.6,1.7),a:.065,c:[.50,.46,.40],drag:.9,rise:.05,spin:sg()*.4})}}
const STEAMS={springfield:[[2.2,-8.2,1],[-8.2,-2.2,.9],[-2.2,8.2,1],[8.2,2.2,.9]],harbor:[[-8.4,-21.6,1],[14,-8.6,.8],[-20.6,15.4,1]],garage:[[-18,18.6,.7],[3,-21,.7]],power:[[-13.6,14.4,1.2],[-18.6,17,1.2],[18.2,-5.8,.8],[-18.2,-5.8,.8]],roof:[[-9,-8.8,1],[5.2,-9.8,1.1],[18.4,-8,1],[-2.4,-14.2,.9],[19.4,17.6,1]]};
const fire=[];
function works(g,dt){works.t=(works.t||0)-dt;if(works.t<=0&&T0-winT<14){works.t=rnd(.85,.35);const a=random()*TAU,r=rnd(16,5);fire.push({x:cos(a)*r,z:sin(a)*r,y:.5,v:rnd(21,17),c:pick(g.city?RGB.slice(0,4).concat([[1,.82,.35]]):[Crew.rgb(g.winner),[1,.82,.35],[1,1,1],Crew.rgb(g.winner)]),t:0})}
 for(let i=fire.length-1;i>=0;i--){const f=fire[i];f.t+=dt;f.y+=f.v*dt;f.v-=13*dt;glow({x:f.x,y:f.y,z:f.z,vy:-2,s:.02,st:.05,life:.4,c:[1.6,1.1,.5],I:4,k:CELL.spark});if(f.v<3){fire.splice(i,1);works.pop&&works.pop(f.x,f.y,f.z);flashLight(f.x,f.y,f.z,34,f.c,130,.6,false);for(let j=0;j<44*q3;j++){const u=sg(),a=random()*TAU,s=sqrt(1-u*u),v=rnd(9.5,7);glow({x:f.x,y:f.y,z:f.z,vx:cos(a)*s*v,vy:u*v,vz:sin(a)*s*v,s:.035,st:.06,life:rnd(1.5,.9),c:f.c,I:5,drag:1.3,grav:2.6,k:CELL.spark})}glow({x:f.x,y:f.y,z:f.z,s:1.6,g:8,life:.16,c:f.c,I:3,k:CELL.star})}}}
// ------------------------------------------------------------------ drawing
const DOWN=[0,-1,0],buf={d:new Float32Array(16*1200),n:0,get length(){return this.n},set length(v){this.n=v},push(){const k=arguments.length;if(this.n+k>this.d.length){const d=new Float32Array(this.d.length*2);d.set(this.d);this.d=d}for(let i=0;i<k;i++)this.d[this.n++]=arguments[i]}};
// the soft things of a frame, far to near: the entries are used again every frame
const soft={all:[],n:0,add(d,s,k,o,e,x,y,z,t){const q=this.all[this.n]||(this.all[this.n]={});this.n++;q.d=d;q.s=s;q.k=k;q.o=o;q.e=e;q.x=x;q.y=y;q.z=z;q.t=t}},order=[],nearFirst=(a,b)=>b.d-a.d,DIR=[0,0,0];
hooks.solid.push({draw(c,g,p){ // solid small things
 let q=null;const it=[];for(const r of g.rockets){const d=hypot(r.x-c.x,r.z-c.z);if(r.kind==='rocket'){const v=nrm([r.dx,r.dy,r.dz]),rr=nrm(cross([0,1,0],v)),u=cross(v,rr);it.push([axes(rr,u,v,[r.x,r.y,r.z]),'rocket'])}else if(r.m3&&d<40)it.push([r.m3,r.kind==='frag'?'frag':'smoke'])}
 for(const m of g.med)if(m.respawn<=0){const d=hypot(m.x-c.x,m.z-c.z);if(d<34*(c.zoom||1))it.push([m.m4||(m.m4=euler(m.x,0,m.z,.6+m.x,0,0)),'kit'])}
 for(const b of mags)it.push([b.m,Crew.NAMES[b.wi],1]);if(flagM)it.push([mul(flagM,UP),'pole']);
 if(it.length){q=Crew.begin(c.VP);gl.disable(gl.CULL_FACE);for(const[m,n,only]of it){if(!Crew.inView(c,n,m))continue;Crew.light(q,m[12],m[13]+.2,m[14]);Crew.draw(q,n,m,only?{only}:{})}}
 if(V.gear===undefined&&Crew.gear.heli)heliDraw(c,g);
 q=V.use(V.U.p.bit);gl.disable(gl.CULL_FACE);for(const k in bits){const B=bits[k];let n=0;const D=B.d;for(const b of B.list){const m=b.m,d=hypot(m[12]-c.x,m[14]-c.z)/(c.zoom||1);if(d>(LUMP[b.kind]?30:b.kind[0]==='c'?14:18)||n>=64||!V.sees(c,m[12],m[13],m[14],.1))continue;if(!b.lit||!b.rest&&b.lightAt!==T0){b.lit=true;V.probe(m[12],m[13]+.05,m[14],b.E);b.lightAt=T0}const o=n*16,s=b.tone;D[o]=m[0];D[o+1]=m[4];D[o+2]=m[8];D[o+3]=m[12];D[o+4]=m[1];D[o+5]=m[5];D[o+6]=m[9];D[o+7]=m[13];D[o+8]=m[2];D[o+9]=m[6];D[o+10]=m[10];D[o+11]=m[14];D[o+12]=b.E[0];D[o+13]=b.E[1];D[o+14]=b.E[2];D[o+15]=s*.4;n++}B.live=n;if(!n)continue;gl.bindVertexArray(B.v);gl.bindBuffer(gl.ARRAY_BUFFER,B.b);gl.bufferSubData(gl.ARRAY_BUFFER,0,D,0,n*16);gl.drawArraysInstanced(gl.TRIANGLES,0,B.n,n);V.stats.draws++;V.stats.tris+=B.n/3*n}
 if(flagM){q=V.use(V.U.p.cloth);V.bind(12,G.flag);gl.uniformMatrix4fv(q.uVP,false,c.VP);gl.uniformMatrix4fv(q.uM,false,flagM);gl.uniform4f(q.uWind,...flagWind);const y=at(flagM,[0,1.6,0]);V.probe(y[0],y[1],y[2],prb);gl.uniform3f(q.uAmb,prb[0],prb[1],prb[2]);gl.uniform3f(q.uAmbD,prb[3],prb[4],prb[5]);gl.bindVertexArray(G.cloth.v);gl.drawElements(gl.TRIANGLES,G.cloth.n,gl.UNSIGNED_SHORT,0);V.stats.draws++}
 gl.enable(gl.CULL_FACE)}});
function heliDraw(c,g){const h=V.heli,q=Crew.begin(c.VP);gl.disable(gl.CULL_FACE);const m=euler(h.x,h.y,h.z,h.a,-.06,.10),s=4;for(let i=0;i<11;i++)if(i!==3&&i!==7)m[i]*=s;Crew.light(q,0,3,0);gl.uniform3f(q.uAmb,.05,.06,.08);const r=euler(0,.40,0,T0*26,0,0),t=mul(Crew.T(.03,.27,-1.42),euler(0,0,0,0,T0*38,0));Crew.draw(q,'heli',m,{parts:{2:r,3:t}});gl.enable(gl.CULL_FACE)}
hooks.cast.push((M,g,B)=>{let q=null;const near=(n,m)=>Crew.inView(null,n,m,{B,shade:!B});if(flagM){q=V.use(V.U.p.clothDepth);gl.uniformMatrix4fv(q.uVP,false,M);gl.uniformMatrix4fv(q.uM,false,flagM);gl.uniform4f(q.uWind,...flagWind);gl.bindVertexArray(G.cloth.v);gl.drawElements(gl.TRIANGLES,G.cloth.n,gl.UNSIGNED_SHORT,0)}
 q=V.use(V.U.p.gearDepth);gl.uniformMatrix4fv(q.uVP,false,M);gl.bindVertexArray(G0().vao);if(flagM)Crew.draw(q,'pole',mul(flagM,UP));for(const m of g.med)if(m.respawn<=0){const M1=m.m4||(m.m4=euler(m.x,0,m.z,.6+m.x,0,0));if(near('kit',M1))Crew.draw(q,'kit',M1)}for(const r of g.rockets)if(r.kind==='rocket'){const v=nrm([r.dx,r.dy,r.dz]),rr=nrm(cross([0,1,0],v));Crew.draw(q,'rocket',axes(rr,cross(v,rr),v,[r.x,r.y,r.z]))}});
const G0=()=>Crew.G;
function flushSprites(c,arr){
 if(!arr.length)return;
 const q=V.use(V.U.p.sprite);V.bind(12,G.fx);
 gl.uniform3f(q.uR,...c.r);gl.uniform3f(q.uU,...c.u);
 gl.bindVertexArray(G.sp.v);gl.bindBuffer(gl.ARRAY_BUFFER,G.sp.b);
 for(let off=0;off<arr.length;off+=NS*16){
  const count=min(NS*16,arr.length-off);
  gl.bufferSubData(gl.ARRAY_BUFFER,0,arr.d,off,count);
  gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,count/16);V.stats.draws++;V.stats.tris+=count/8
 }
}
hooks.soft.push({
under(c,g,p){ // marks, floor signs, light shafts
 let q;if(decals.length){q=V.use(V.U.p.mark);V.bind(12,G.mark);const D=G.mk.d;let n=0;for(const m of decals){if(n>=NM||hypot(m.p[0]-c.x,m.p[2]-c.z)>30*(c.zoom||1)||!V.sees(c,m.p[0],m.p[1],m.p[2],m.s*max(1,m.w)*1.5))continue;const o=n*16;D[o]=m.p[0];D[o+1]=m.p[1];D[o+2]=m.p[2];D[o+3]=m.s;D[o+4]=m.n[0];D[o+5]=m.n[1];D[o+6]=m.n[2];D[o+7]=m.rot;D[o+8]=m.c[0];D[o+9]=m.c[1];D[o+10]=m.c[2];D[o+11]=m.a;D[o+12]=m.cell;D[o+13]=m.w;D[o+14]=m.e;D[o+15]=m.me;n++}if(n){gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(-2,-4);gl.disable(gl.CULL_FACE);gl.bindVertexArray(G.mk.v);gl.bindBuffer(gl.ARRAY_BUFFER,G.mk.b);gl.bufferSubData(gl.ARRAY_BUFFER,0,D,0,n*16);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,n);gl.disable(gl.POLYGON_OFFSET_FILL);V.stats.draws++}}
 // markers on the ground: way to the goal, home ring, flag ring, kits
 const M=G.gm.d;let n=0;const mk=(x,z,s,col,a,rot,kind,y=.035)=>{if(n>=64)return;const o=n++*12;M[o]=x;M[o+1]=y;M[o+2]=z;M[o+3]=s;M[o+4]=col[0];M[o+5]=col[1];M[o+6]=col[2];M[o+7]=a;M[o+8]=rot;M[o+9]=kind;M[o+10]=M[o+11]=0};const f=g.flag,me=p,home=f.owner===me;
 if(me.seat>=0&&!me.dead){const R=me.route,col=home?Crew.rgb(me):[1,.86,.45];if(R&&R.length&&(g.city||!f.delay)){
   let x=me.x,z=me.z,k=0,tot=0;
   const guide=me.guided,spacing=guide?1.07:1.25,ink=guide?[1.55,.93,.09]:col;
   // Fixed, high-contrast chevrons with a pulse moving toward the next turn.
   let left=guide?.67:1.1-(T0*1.6%1.25);
   for(const w of R){
    let dx=w.x-x,dz=w.z-z,L=hypot(dx,dz);if(L<.05)continue;dx/=L;dz/=L;
    while(left<L&&k<(guide?16:9)){
     const t=tot+left;
     const alpha=guide?(.92+.22*cos(t*2.2-T0*5))*clamp(1.65-t/15,0,1):.62*clamp(1.4-t/9,0,1);
     mk(x+dx*left,z+dz*left,guide?.44:.21,ink,alpha*clamp(t/1.1,0,1),atan2(dx,dz),0,guide?.065:.035);
     left+=spacing;k++
    }
    left-=L;tot+=L;x=w.x;z=w.z;
    if(guide&&w!==R[R.length-1]&&tot<14)mk(x,z,.51,ink,.85,0,1,.07)
   }
  }
  if(home){const b=Ops.home(g,me);mk(b.x,b.z,2.3,Crew.rgb(me),.95,0,1,.05)}}
 // contact shade: feet and bodies darken the ground they touch
 for(const o of g.players){const s=st[o.id];if(!s.P.pel||o.dead&&!s.rag||o.who===3&&o.active>0||hypot(o.x-c.x,o.z-c.z)>24)continue;const P=s.P;
  for(const k of s.rag?['che','pel','knR','knL']:['anR','anL','pel']){
   const t=P[k],y=Ops.floorAt(t[0],t[2],t[1]+.01,.02),h=t[1]-y;
   if(s.rag)mk(t[0],t[2],.42,[0,0,0],.62*clamp(1.1-h,0,1),0,3,y+.02);
   else if(k==='pel')mk(t[0],t[2],.55,[0,0,0],.34*clamp(1.5-h,0,1),0,3,y+.02);
   else if(h<.5)mk(t[0]+sin(s.fy)*.05,t[2]+cos(s.fy)*.05,.22+(h-.10)*.35,[0,0,0],.78*clamp(1-(h-.10)*2.6,0,1),0,3,y+.02)
  }
 }
 if(!f.owner&&!f.delay)mk(f.x,f.z,1.35,[1,.84,.36],.8,0,1);for(const m of g.med)if(m.respawn<=0)mk(m.x,m.z,.62,[.35,1,.62],.5,0,1);if(g.city)Props.marks(g,me,mk);
 if(n){V.use(V.U.p.marker);gl.disable(gl.CULL_FACE);gl.bindVertexArray(G.gm.v);gl.bindBuffer(gl.ARRAY_BUFFER,G.gm.b);gl.bufferSubData(gl.ARRAY_BUFFER,0,M,0,n*12);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,n);V.stats.draws++}
 if(g.city){const B=Props.beam(g);if(B&&B.length&&me.seat>=0){q=V.use(V.U.p.curtain);gl.bindVertexArray(G.shaft.v);for(const b of B){gl.uniform4f(q.uA,b.x,0,b.z,b.r);gl.uniform4f(q.uC3,...b.c,.8);gl.drawArrays(gl.TRIANGLES,0,G.shaft.n)}}}
 if(home&&me.seat>=0){const b=Ops.home(g,me);q=V.use(V.U.p.curtain);gl.uniform4f(q.uA,b.x,0,b.z,2.2);gl.uniform4f(q.uC3,...Crew.rgb(me),1);gl.bindVertexArray(G.shaft.v);gl.drawArrays(gl.TRIANGLES,0,G.shaft.n)}},
over(c,g,p){
 // own muzzle: worked out for this view, so the flash sits on the barrel as it is drawn
 const me=p;if(!me.dead&&me.seat>=0&&!me.hideGun){const wi=weapon(me).i;MUZ[me.id].at=Crew.muzzle(c,g,me);for(const e of pend)if(e.p===me&&e.me){let mz=MUZ[me.id].at;if(e.wi===8&&!st[me.id].side){const d=sub(mz,[c.x,c.y,c.z]),x=dot(d,c.r);mz=add(mz,c.r,-2*x)}const s=me.ads>.7&&wi===3||wi===6&&me.ads>.7||wi===5&&me.ads>.7;if(!s)muzzleFX(mz,c.f,e.wi,.62-.30*me.ads,1-.5*me.ads);ejectFX(g,me,e.wi,null,Crew.gear[Crew.NAMES[e.wi]].a,{c,left:e.wi===8&&!st[me.id].side});e.me=false}}
 let q;if(V.tier>0){ // light under the lamps and the searchlight: all cones in one call
  const D=G.beams.d;let n=0;const cone=(p,h,d,r,k1,k2,col,I)=>{if(n>=NB||!V.sees(c,p[0]+d[0]*h/2,p[1]+d[1]*h/2,p[2]+d[2]*h/2,hypot(h/2,r)))return;const o=n++*16;D[o]=p[0];D[o+1]=p[1];D[o+2]=p[2];D[o+3]=h;D[o+4]=d[0];D[o+5]=d[1];D[o+6]=d[2];D[o+7]=r;D[o+8]=col[0];D[o+9]=col[1];D[o+10]=col[2];D[o+11]=I;D[o+12]=k1;D[o+13]=k2;D[o+14]=D[o+15]=0};
  for(const s of V.A.cones)if(hypot(s.p[0]-c.x,s.p[2]-c.z)<=30)cone(s.p,s.h,s.d||DOWN,s.r,.12,1.5,s.c,s.I||.075);
  const h=V.heli;if(h.on>.02){const L=hypot(h.tx-h.x,h.y,h.tz-h.z);cone([h.x,h.y,h.z],L,h.d,L*.088,.12,.55,[.55,.68,.9],.085*h.on)}
  if(n){q=V.use(V.U.p.shaft);V.bind(13,G0().grain);gl.blendFunc(gl.ONE,gl.ONE);gl.disable(gl.CULL_FACE);gl.bindVertexArray(G.beams.v);gl.bindBuffer(gl.ARRAY_BUFFER,G.beams.b);gl.bufferSubData(gl.ARRAY_BUFFER,0,D,0,n*16);gl.drawArraysInstanced(gl.TRIANGLES,0,G.shaft.n,n);V.stats.draws++;V.stats.tris+=n*G.shaft.n/3;gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)}}
 q=V.use(V.U.p.halo);V.bind(12,G.fx);gl.uniform3f(q.uR,...c.r);gl.uniform3f(q.uU,...c.u);gl.uniform2f(q.uK,V.tier<1?.8:1,.42);gl.bindVertexArray(G.halo.v);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,V.tier<1?G.few:G.halo.n);V.stats.draws++;
 const h=V.heli,F=c.f;buf.length=0;
 // soft things far to near
 soft.n=0;for(const s of puffs){const d=(s.x-c.x)*F[0]+(s.y-c.y)*F[1]+(s.z-c.z)*F[2];if(d>45*(c.zoom||1)||!V.sees(c,s.x,s.y,s.z,s.s*1.5))continue;const k=s.t/s.life;if(!s.lit||T0>=s.lightAt){s.lit=true;V.probe(s.x,s.y,s.z,s.L);s.lightAt=T0+.1}soft.add(d,s,k)}
 for(const o of cl)for(const e of o.p){const t=clamp((o.t-e.d)*1.9,0,1);if(t<=0)continue;const x=o.x+e.dx*t+.12*sin(T0*.6+e.ph),y=o.y+.15+e.dy*t,z=o.z+e.dz*t+.12*cos(T0*.5+e.ph),d=(x-c.x)*F[0]+(y-c.y)*F[1]+(z-c.z)*F[2];if(!V.sees(c,x,y,z,e.s*1.5))continue;soft.add(d,null,0,o,e,x,y,z,t)}
 order.length=soft.n;for(let i=0;i<soft.n;i++)order[i]=soft.all[i];order.sort(nearFirst);for(const it of order){let r,gg,b,A,x,y,z,s,rot,k,D;if(it.s){const s0=it.s,u=it.k;({x,y,z,s,rot,k}=s0);const l=s0.L,e=litBy(x,y,z);r=s0.c[0]*(l[0]+e[0]);gg=s0.c[1]*(l[1]+e[1]);b=s0.c[2]*(l[2]+e[2]);if(s0.em){const q=s0.em*max(0,1-u*1.25)**2.2;r+=1.5*q;gg+=.60*q*(1-u*.5);b+=.15*q*(1-u)}A=s0.a*min(1,u*9+.35)*(1-u)**1.15;D=DIR;D[0]=l[3]+e[3];D[1]=l[4]+e[4]+.15;D[2]=l[5]+e[5]}else{const o=it.o,e=it.e;x=it.x;y=it.y;z=it.z;V.probe(x,y,z,prb);const l=litBy(x,y,z);r=.62*(prb[0]+l[0]+.02);gg=.64*(prb[1]+l[1]+.025);b=.66*(prb[2]+l[2]+.035);A=.80*it.t*o.k;s=e.s*(.35+.65*it.t);rot=e.rot+e.sp*T0;k=e.k;D=DIR;D[0]=prb[3]+l[3];D[1]=prb[4]+l[4]+.2;D[2]=prb[5]+l[5]}buf.push(x,y,z,s,0,0,0,rot,r,gg,b,A,100+k,D[0],D[1],D[2])}
 for(const s of glows){const u=clamp(s.t/s.life,0,1),f=(1-u)**s.fade*s.I;let vx=0,vy=0,vz=0,w=s.s;if(s.dirv){vx=s.dirv[0]*s.L;vy=s.dirv[1]*s.L;vz=s.dirv[2]*s.L}else if(s.st){vx=s.vx*s.st;vy=s.vy*s.st;vz=s.vz*s.st;const l=hypot(vx,vy,vz);if(l<.01){vx=vy=vz=0}w=max(w,.85*hypot(s.x-c.x,s.y-c.y,s.z-c.z)/c.focal)}if(!V.sees(c,s.x,s.y,s.z,w*1.5+hypot(vx,vy,vz)))continue;buf.push(s.x,s.y,s.z,w,vx,vy,vz,s.up?0:s.rot,s.c[0]*f,s.c[1]*f,s.c[2]*f,0,s.k,0,0,0)}
 for(const r of g.rockets)if(r.kind==='rocket'){const v=nrm([r.dx,r.dy,r.dz]);buf.push(r.x-v[0]*.62,r.y-v[1]*.62,r.z-v[2]*.62,.085,-v[0]*.75,-v[1]*.75,-v[2]*.75,0,7,3.6,1.2,0,CELL.tongue,0,0,0,r.x-v[0]*.36,r.y-v[1]*.36,r.z-v[2]*.36,.42,0,0,0,0,2.4,1.3,.5,0,CELL.star,0,0,0)}
 // helicopter lamps
 {const b=sin(T0*5)>.6;if(b)buf.push(h.x,h.y-1.0,h.z,.9,0,0,0,0,4,.4,.3,0,CELL.glow,0,0,0);if(h.on>.02)buf.push(h.x+h.d[0]*1.2,h.y-1.1,h.z+h.d[2]*1.2,1.5,0,0,0,0,1.5*h.on,1.8*h.on,2.2*h.on,0,CELL.star,0,0,0)}
 tracers(c,g,me,buf);gl.disable(gl.CULL_FACE);flushSprites(c,buf)}});
// colour and direction added by the live lights at a point (for smoke)
function litBy(x,y,z){let r=0,g=0,b=0,dx=0,dy=0,dz=0;for(let i=0;i<min(4,V.lights.length);i++){const l=V.lights[i],X=l.x-x,Y=l.y-y,Z=l.z-z,d2=X*X+Y*Y+Z*Z;if(d2>l.r*l.r)continue;
 // Keep muzzle and blast light from leaking through walls into the smoke behind them.
 if(l.shadow&&d2>.05&&Ops.trace(x,y,z,X,Y,Z,.98))continue;
 const w=1-d2/(l.r*l.r),k=min(1.1,l.I*w*w/(d2+.8)*.5),d=sqrt(d2)+.05;r+=l.c[0]*k;g+=l.c[1]*k;b+=l.c[2]*k;const m=min(1,k*.6)/d;dx+=X*m;dy+=Y*m;dz+=Z*m}LIT[0]=r;LIT[1]=g;LIT[2]=b;LIT[3]=dx;LIT[4]=dy;LIT[5]=dz;return LIT}
const LIT=[0,0,0,0,0,0]; // read at once by whoever asked, then used again
// One of everything in front of the camera, drawn once behind the loading screen: the device prepares it all there and not at the first shot
function prime(p){
 const F=[sin(p.a),0,cos(p.a)],q=[p.x+F[0]*1.4,(p.floor||0)+1.4,p.z+F[2]*1.4],N=[-F[0],0,-F[2]];
 for(let w=0;w<10;w+=3)muzzleFX(q,F,w,1);mark(q,N,.06,HOLE.stone,[.6,.6,.6]);mark(q,N,.06,HOLE.metal,[.7,.7,.7],{me:.9});mark(q,N,.06,HOLE.glass,[.9,.97,1],{me:.4});
 trails.push({a:q,b:add(q,[1,0,0]),t:0,life:.13,c:[1.7,.95,.34],thin:1});for(const k in bits)bit(k,...q,0,0,0);flashLight(...q,8,[1,.7,.4],8,.2,true)
}
return Object.assign(api,{prime,CELL,trails,muzzleFX,enter,shake,stepFX,wetAt,clear,puff,glow,flashLight,dropMag,sheet:()=>G,bits,decals,puffs,glows,step,onPop(f){works.pop=f}})
})();
