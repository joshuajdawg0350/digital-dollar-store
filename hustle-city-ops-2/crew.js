'use strict';
// Weapons, hands and the four operators: loading, animation and drawing. Plugs into the renderer through Visual.api.hooks.
const Crew=(()=>{
const {TAU,clamp,wrap,weapon,gunY,arms}=Ops,V=Visual.api,hooks=V.hooks,{sin,cos,hypot,min,max,PI,exp,abs,sqrt,atan2}=Math;
let gl,G={},gear={},crew=null;
const NAMES=['viper','volt','atlas','eclipse','breach','rift','ion','talon','cyclone','comet'];
// Moments inside a reload, as parts of its length. The sound engine uses the same marks.
const MARK={out:.2,in:.57,bolt:.75},SHELLS=[.17,.33,.49,.65],PUMP=.86;
// ------------------------------------------------------------------ shaders
const SHADE=`
uniform sampler2D uGrain;uniform samplerCube uEnv;uniform vec3 uAmb,uAmbD;uniform float uGlow;
vec3 envAt(vec3 r,float lod){vec3 c=textureLod(uEnv,r,lod).rgb;return c/max(1.02-c,.03);}
vec3 ambient(vec3 n){float k=min(length(uAmbD),1.);vec3 d=uAmbD/max(length(uAmbD),.01);float w=dot(n,d);return uAmb*mix(.92+.18*n.y,max(0.,w*.8+.42)*1.75,k)+vec3(.014,.021,.036);}
vec3 shade(vec3 al,vec3 n,vec3 N,float ro,float me,float ao,vec3 V,vec3 w,float skin){
 {vec3 dx=dFdx(n),dy=dFdy(n);float lost=min(.5*(dot(dx,dx)+dot(dy,dy))*.5,.10);ro=sqrt(sqrt(ro*ro*ro*ro+lost));}
 ro=clamp(ro,.095,.98);me=clamp(me,0.,1.);ao=clamp(ao,0.,1.);vec3 E=ambient(n)*ao,S=vec3(0.),Ed=vec3(0.),Sd=vec3(0.);float a=max(ro*ro,.03),nv=clamp(abs(dot(n,V)),.03,1.);vec3 f0=mix(vec3(mix(.04,.028,min(skin,1.))),al,me);
 float ml=dot(n,moon.xyz);vec3 sun=vec3(0.);
 if(ml>0.||skin>0.){float s=moonlit(w+moon.xyz*.065*min(skin,1.)*(1.-smoothstep(.05,.45,ml)),ml<0.?-N:N); // past the edge of the light, skin glows a little: its own few centimetres must not count as shade
 vec3 c=moonC.rgb*s;sun=c;Ed+=c*diffuseLight(ml,skin);Sd+=c*max(ml,0.)*min(ggx(max(dot(n,normalize(moon.xyz+V)),0.),a),24.)*.3;}
 live(w,n,V,a,Ed,Sd,skin);
 if(skin>0.){
  float incident=dot(n,normalize(uAmbD+vec3(.0,.001,.0)));
  E+=uAmb*min(length(uAmbD),1.)*ao*(diffuseLight(incident,skin)-max(incident,0.))*.72;
  E=max(E,vec3(0.));
 }
 {vec3 D=normalize(uAmbD+vec3(0.,.02,0.));S+=uAmb*length(uAmbD)*ao*max(dot(n,D),0.)*min(ggx(max(dot(n,normalize(D+V)),0.),max(a,.05)),14.)*.3;}
 float so=clamp(pow(nv+ao,exp2(-12.*a-1.))-1.+ao,0.,1.),fr=pow(1.-nv,5.);vec3 F=f0+(max(vec3(1.-ro),f0)-f0)*fr;vec3 r=reflect(-V,n);
 vec3 R=envAt(r,ro*6.2)*(dot(uAmb,vec3(.4))*1.7+.06)*(1.+.45*me)*so;
 float a4=min(1.,ao*1.25+.1);
 vec3 color=al*(1.-me*.88)*(E+Ed*a4)+R*F*(1.1-ro*.45)+(S+Sd*a4)*(f0+(max(vec3(1.-ro),f0)-f0)*fr); // dull cloth has no mirror edge
#if SPEC
 // Fresnel rim uses the smooth silhouette and the actual light. A surface in
 // shadow receives only local bounce. No rim on the mirror-facing side of metal.
 float edge=pow(1.-clamp(abs(dot(N,V)),0.,1.),5.);
 vec3 rimLight=.62*sun*max(0.,dot(N,moon.xyz))+.46*min(Ed,vec3(1.35))+.30*min(E,vec3(.7));
 vec3 rim=rimLight*edge*so*(1.15-.39*ro);
 color+=rim*mix(.29,.055,me)*mix(1.,.57,min(skin,1.));
 if(me>.32&&skin<.1){
  float coat=me*(1.-smoothstep(.38,.82,ro))*(.04+.96*fr);
  color=mix(color,min(envAt(reflect(-V,N),.72+ro),vec3(3.2))*so+.44*(S+Sd),.86*coat);
 }
#endif
 return color;}
`;
const DITHER=`if(uFade<1.){float h=fract(dot(floor(gl_FragCoord.xy),vec2(.7548777,.5698403)));if(h>uFade)discard;}`;
const gearVS=`layout(location=0) in vec3 aP;layout(location=1) in vec2 aN;layout(location=2) in vec2 aU;layout(location=3) in vec2 aK;
${V.FRAME}uniform mat4 uVP,uPart[8];uniform sampler2D uMat;out vec3 vW,vN,vO,vR;out vec2 vU;out vec4 vC;flat out vec3 vA,vGT,vGB;flat out vec2 vTag;
void main(){vec3 o=aP*.0001220703125;vec3 n=vec3(aN,1.-abs(aN.x)-abs(aN.y));if(n.z<0.)n.xy=(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.);n=normalize(n);
 vTag=aK;mat4 M=uPart[int(aK.y+.5)];vec4 w=M*vec4(o,1.);vW=w.xyz;vN=mat3(M)*n;vO=o;vU=aU;int m=int(aK.x+.5);vec4 a=texelFetch(uMat,ivec2(m,0),0),b=texelFetch(uMat,ivec2(m,1),0);vC=vec4(a.rgb*a.rgb,b.z);vR=vec3(b.x,b.y,floor(b.w*255./50.+.5));vec3 q=abs(n);vA=q.x>max(q.y,q.z)?vec3(1.,0.,0.):q.y>q.z?vec3(0.,1.,0.):vec3(0.,0.,1.);
 // Rotate the projected grain axes with the rigid part, including during reloads.
 vGT=normalize(mat3(M)*(vA.x>.5?vec3(0.,0.,1.):vec3(1.,0.,0.)));
 vGB=normalize(mat3(M)*(vA.y>.5?vec3(0.,0.,1.):vec3(0.,1.,0.)));
 gl_Position=uVP*w;}`;
const gearFS=`${V.FRAME}in vec3 vW,vN,vO,vR;in vec2 vU;in vec4 vC;flat in vec3 vA,vGT,vGB;out vec4 o;flat in vec2 vTag;uniform sampler2D uGear,uFinish,uMarks,uLocalRay;uniform float uGun;uniform float uFar,uFade;uniform vec4 uTint;uniform vec3 uHole;
${V.TONE}${V.LIGHT}${SHADE}
vec3 localReflection(vec3 d,float rough){
 vec3 remote=envAt(d,.45+rough*2.9);
#if SPEC
 vec2 uv=vec2(atan(d.x,d.z)*.159154943,asin(clamp(d.y,-1.,1.))*.318309886)+.5;
 vec4 nearHit=textureLod(uLocalRay,uv,rough*2.85);
 vec3 energy=nearHit.rgb/max(vec3(.012),nearHit.a-nearHit.rgb);
 return mix(remote,energy,nearHit.a*(.83-.3*rough));
#else
 return remote;
#endif
}
void main(){if(uHole.z>0.&&distance(gl_FragCoord.xy,uHole.xy)<uHole.z)discard;${DITHER}
 vec3 N=normalize(vN),V=normalize(cam.xyz-vW),n=N,al=vC.rgb;float ao,we,ro=vR.x,me=vR.y;
 bool added=vU.y>.99985;if(uFar>.5){ao=vU.x;we=added?0.:vU.y*.5;}else{ao=added?mix(.25,1.,vU.x):vTag.x>=98.?.94:texture(uGear,vU).r;
  // softened edges bend the normal quickly: that is where paint wears through
  we=smoothstep(170.,620.,length(fwidth(N))/max(length(fwidth(vO)),1e-6));}
 vec2 d=vA.x>.5?vO.zy:vA.y>.5?vO.xz:vO.xy;vec4 g=texture(uGrain,d*9.);
 // right against the eye the finish blurs and the cheek shades it
 float cl=smoothstep(.06,.24,length(cam.xyz-vW));g=mix(vec4(.5,.5,.5,.3),g,cl);
#if NORMAL
 if(uFar<.5&&vC.a<.1){vec3 t=vGT-N*dot(N,vGT),b=vGB-N*dot(N,vGB);vec4 h=vR.z>1.5&&vR.z<2.5?texture(uGrain,d*52.):g;vec2 q=vR.z<.5?vec2(0.):vR.z<1.5?(g.xy-.5)*.34:vR.z<2.5?(h.xy-.5)*1.4:(g.xy-.5)*vec2(.1,.3);n=normalize(N+(t*q.x+b*q.y)*.9);}
#endif
 float w=we*smoothstep(.22,.62,g.w),dirt=(1.-smoothstep(.2,.75,ao))*.4;vec3 bare=me>.3?mix(vec3(.34),max(al*1.7,vec3(.28)),.4):al*2.1+.03;al=mix(al*(1.-dirt*.5),bare,w*.75);ro=clamp(mix(ro+(g.z-.5)*.2,me>.3?.3:ro-.1,w*.7)+dirt*.15,.06,1.);
  float distanceToEye=length(cam.xyz-vW);
 float detail=uGun>=0.&&uFar<.5?1.-smoothstep(2.1,6.,distanceToEye):0.;
 float id=vTag.x,steelMask=smoothstep(.23,.66,me);
 bool glassPart=vTag.y==5.&&vR.x<.095;
 bool walnut=id==32.||id==34.||id==35.||id==55.;
 bool grip=vR.z==2.&&!walnut;
 vec2 dx=dFdx(d),dy=dFdy(d);
 float footprint=max(length(dx),length(dy)),resolve=1.-smoothstep(.0007,.0032,footprint);
 vec2 markP=vec2((vO.z-(uGun==7.||uGun==8.?.051:uGun==9.?.009:.025))*sign(vO.x),-vO.y+(uGun==7.||uGun==8.?.037:uGun==9.?.052:.043));
 vec2 markUV=markP/(uGun==7.||uGun==8.?vec2(.052,.013):vec2(.084,.021))+.5;
 vec2 stamp=vec2(markUV.x,(markUV.y+uGun)*.1);
 vec2 sx=dFdx(stamp),sy=dFdy(stamp);
 float glint=0.,edgeWear=0.;
 if(detail>.001&&vC.a<.16){
  // The long grain runs along the receiver. Two projected scales keep
  // mill marks distinct from handling scratches without screen-space grain.
  vec2 axis=vA.x>.5?d:d.yx;
  vec2 ax=vA.x>.5?dx:dx.yx,ay=vA.x>.5?dy:dy.yx;
  vec2 freq=vec2(4.6,11.);
  vec4 finish=textureGrad(uFinish,axis*freq,ax*freq,ay*freq);
  float grain=finish.r-.5,scar=finish.g;
  float cavity=1.-smoothstep(.23,.91,ao);
  float polish=clamp(we*(.42+.88*g.w)+scar*.84,0.,1.)*detail;
  vec3 tangent=vA.x>.5?vGT:vGB,bitangent=vA.x>.5?vGB:vGT;
  if(glassPart){
   n=N;ro=.095;me=.65;al=mix(al,vec3(.018,.052,.082),.73);
  }else if(walnut){
   // Two by two twill under a clear coat: neighbouring tows catch the light in turn.
   vec2 tw=d*420.;float tow=step(.5,fract((floor(tw.x)+floor(tw.y))*.25)),band=(tow-.5)*.9;
   al*=1.+band*.75*resolve+.22*(finish.b-.5);
   ro=.27+.10*finish.b;me=.22;
   n=normalize(mix(n,N,.73)+bitangent*band*.15*resolve);
  }else if(grip){
   // Molded diagonal checkering, with opposing highlights on each bevel.
   vec2 uv=vec2(d.x+d.y,d.x-d.y)*1450.;
   vec2 grad=sin(uv)*cos(uv.yx);
   n=normalize(mix(N,n,.21)+resolve*.245*(vGT*(grad.x+grad.y)+vGB*(grad.x-grad.y)));
   al*=.91+.17*cos(uv.x)*cos(uv.y)*resolve;ro=.74+.09*finish.a;me=0.;
  }else if(me>.23&&id!=101.){
   float oil=finish.b-.5;
   float exposed=smoothstep(.16,.96,polish)*ao;
   // Exposed alloy along chamfers, oxidized recesses and fine directional scoring.
   vec3 base=id==3.||id==99.?vec3(.42,.46,.51):al*vec3(1.03,1.08,1.17);
   al=mix(base,vec3(.42,.46,.49),exposed*.60)*(1.-.28*cavity);
   al*=1.+(.18*grain+.27*oil)*resolve;
   float smoothMetal=vR.z==3.?.23:.345;
   ro=clamp(mix(smoothMetal,.18,exposed)+.14*grain+.15*oil+.18*cavity+.22*(1.-resolve),.15,.66);
   me=mix(me,.94,.31+.55*exposed);
   n=normalize(mix(n,N,.58)+resolve*(bitangent*(grain*.135-scar*.11)+tangent*(finish.a-.5)*.034));
   glint=steelMask*(.62+.38*resolve);edgeWear=exposed;
  }else if(id!=1.&&id!=101.){
   al*=.88+.15*finish.b+.08*finish.a;
   ro=clamp(ro+.2*(finish.b-.45),.38,.88);
   n=normalize(mix(n,N,.42)+bitangent*grain*.044*resolve);
  }
  // Laser-etched markings are locked to the slide or receiver only.
  if(vA.x>.5&&vTag.y==(uGun==7.||uGun==8.?2.:0.)&&id<98.&&
    all(greaterThan(markUV,vec2(0.)))&&all(lessThan(markUV,vec2(1.)))){
   float ink=textureGrad(uMarks,stamp,sx,sy).r*detail*(1.-smoothstep(.0016,.005,footprint));
   al=mix(al,vec3(.62,.63,.59),ink*.79);ro=mix(ro,.54,ink);me*=1.-.7*ink;
  }
 }
 float occ0=(ao*ao*.35+ao*.65)*mix(.35,1.,cl);
 vec3 c=shade(al,n,N,ro,me,occ0,V,vW,0.);
 if(detail>.001){
  float cosV=clamp(abs(dot(n,V)),0.,1.);
  vec3 ray=reflect(-V,n);
  vec3 lightD=normalize(uAmbD+vec3(.001,.032,.0));
  // The cool linear reflection tracks the district's dominant probe direction.
  float lightLevel=clamp(dot(uAmb,vec3(.29,.58,.13)),.07,1.2);
  if(glassPart){
   float fresnel=.054+.946*pow(1.-cosV,5.);
   vec3 film=mix(vec3(.065,.28,.31),vec3(.27,.11,.44),.5+.5*cos(13.*cosV));
   vec3 highlight=min(localReflection(ray,.095),vec3(2.5));
   c=mix(c,film*(.14+.39*fresnel)+highlight*(.13+.58*fresnel)+vec3(.054,.136,.17)*pow(max(ray.y,0.),4.),detail);
  }else if(glint>.001){
   vec3 T=vA.x>.5?vGT:vGB;
   vec3 reflected=min(localReflection(ray,ro),vec3(2.8));
   float brush=1.-smoothstep(.035,.39,abs(dot(ray-lightD,T)));
   float lobe=pow(max(dot(ray,lightD),.0),8.)*(.28+.72*brush);
   vec3 tint=mix(vec3(.83,.93,1.),normalize(max(al,.002))*1.6,.55);
   vec3 light=reflected*(.095+.19*edgeWear)+tint*(.56*lobe+.24*edgeWear+.045*max(n.y,0.));
   c+=light*glint*occ0*detail*(.23+.77*lightLevel);
   float lum=dot(c,vec3(.25,.62,.13));c*=mix(1.,mix(.66,1.14,smoothstep(.01,.42,lum)),glint*detail);
  }
 }
c+=vC.rgb*vC.a*(2.6*uGlow+.05);c=mix(c,uTint.rgb,uTint.a*(.3+.7*pow(1.-clamp(dot(n,V),0.,1.),2.)));
 if(misc.w>.5&&vW.y<-.006)discard; c=haze(c,vW);o=vec4(misc.w>.5?c/(1.+c):tone(c),1.);}`;
const rigidDepthVS=`layout(location=0) in vec3 aP;layout(location=3) in vec2 aK;uniform mat4 uVP,uPart[8];void main(){gl_Position=uVP*(uPart[int(aK.y+.5)]*vec4(aP*.0001220703125,1.));}`;
const SKIN=`layout(location=0) in vec3 aP;layout(location=1) in vec2 aN;layout(location=4) in vec4 aB;layout(location=5) in vec4 aW;uniform vec4 uBn[63];uniform mat4 uVP;
vec3 pose(out vec3 n,out vec3 o){vec4 r0=vec4(0.),r1=vec4(0.),r2=vec4(0.);for(int i=0;i<4;i++){float w=aW[i];if(w>0.){int b=int(aB[i]+.5)*3;r0+=uBn[b]*w;r1+=uBn[b+1]*w;r2+=uBn[b+2]*w;}}
 o=aP*.0000625;vec3 q=vec3(aN,1.-abs(aN.x)-abs(aN.y));if(q.z<0.)q.xy=(1.-abs(q.yx))*vec2(q.x>=0.?1.:-1.,q.y>=0.?1.:-1.);n=vec3(dot(r0.xyz,q),dot(r1.xyz,q),dot(r2.xyz,q));vec4 p=vec4(o,1.);return vec3(dot(r0,p),dot(r1,p),dot(r2,p));}
`;
const skinVS=`${V.FRAME}${SKIN}layout(location=2) in vec2 aU;out vec3 vW,vN,vO;out vec2 vU;out float vAO;flat out vec3 vMat;void main(){vMat=vec3(aB.w,aB.y/255.,aB.x);vAO=aB.w>30.?aB.z/255.:1.;vec3 n;vW=pose(n,vO);vN=n;vU=aU;gl_Position=uVP*vec4(vW,1.);}`;
const skinFS=`${V.FRAME}in vec3 vW,vN,vO;in vec2 vU;in float vAO;flat in vec3 vMat;out vec4 o;uniform sampler2DArray uCC,uCN,uCM;uniform float uLay,uFade,uCut,uUnit;uniform vec4 uTint,uHit[6];uniform vec3 uHole;
${V.TONE}${V.LIGHT}${SHADE}
void main(){if(vO.y>uCut)discard;if(uHole.z>0.&&distance(gl_FragCoord.xy,uHole.xy)<uHole.z)discard;${DITHER}
 vec3 N=normalize(vN),V=normalize(cam.xyz-vW),n=N,uv=vec3(vU,uLay);vec3 al=texture(uCC,uv).rgb*.74,m=texture(uCM,uv).rgb;vec4 t=texture(uCN,uv);float ao=t.b;
#if NORMAL
 {vec3 p1=dFdx(vW),p2=dFdy(vW);vec2 t1=dFdx(vU),t2=dFdy(vU);float D=t1.x*t2.y-t1.y*t2.x,s=D<0.?-1.:1.;vec3 T=normalize((p1*t2.y-p2*t1.y)*s+1e-12),B=normalize((p2*t1.x-p1*t2.x)*s+1e-12);T=normalize(T-N*dot(T,N)+1.e-8);B=normalize(B-N*dot(B,N)-T*dot(B,T)+1.e-8);
 vec2 q=(t.xy*2.-1.)/.98;float z=sqrt(max(0.,1.-dot(q,q)));
  vec4 g=texture(uGrain,vU*30.);n=normalize(T*q.x+B*q.y+N*max(z,.12)+(T*(g.x-.5)+B*(g.y-.5))*.3*(1.-m.g));}
#endif
 float ro=m.r,me=m.g,em=m.b,mk=0.;
 bool glass=vMat.x==40.,lock=vMat.x==41.,chris=vMat.x==39.,portrait=vMat.x==31.||chris;
 if(vMat.x>30.){
  n=N;ao=portrait?1.:mix(lock?.42:.28,1.,vAO);me=vMat.x>=33.&&vMat.x<=34.?.44:0.;ro=vMat.x==34.?.17:me>.0?.36:.64;
  bool armour=vMat.x==37.,lit=vMat.x==38.;
  al=portrait||glass||lock?texture(uCC,vec3(vU,vMat.x>38.5?8.:7.)).rgb:pow(vec3(vU,vMat.y),vec3(2.2));
  if(glass)ro=.10;
  if(lock||chris){float l=dot(al,vec3(.3,.6,.1)),k=lock?1.:(1.-smoothstep(.16,.34,al.r))*step(al.b,al.r);if(lock){float st=texture(uGrain,vec2(vU.x*21.,vU.y*2.3)).a*.6+texture(uGrain,vec2(vU.x*47.,vU.y*3.1)).b*.4;ro=.58;al=mix(al,vec3(.070,.045,.027),.30)*(.50+.95*st);l=dot(al,vec3(.3,.6,.1));}al=mix(al,mix(al,l*(lock?vec3(1.28,.96,.70):vec3(1.42,.93,.60)),.55)*.80,k);}
  em=vMat.x==34.?.10:lit?.62:0.;
  if(armour){ // coated plate: grain in the paint, bright metal where edges and high spots have been rubbed
   vec4 g=texture(uGrain,vO.xy*7.+vO.zy*vec2(3.,5.)),g2=texture(uGrain,vO.xy*31.+vO.z*17.);
   float edge=smoothstep(60.,240.,length(fwidth(N))/max(length(fwidth(vO)),1e-6)),worn=clamp(edge*smoothstep(.35,.7,g.a)+smoothstep(.80,.93,g2.a*.55+g.a*.5)*.55,0.,1.);
   al=mix(al*(.82+.36*g.b),vec3(.36,.38,.41),worn*.62);me=mix(.62,.95,worn);ro=clamp(mix(.40,.25,worn)+(g2.b-.5)*.16,.18,.6);
   n=normalize(N+((g2.xyz-.5)*.10+(g.xyz-.5)*.07));ao*=.97;
  }
 }else if(uUnit>=4.){
  // Disruptive cloth pattern stays locked to rest-space, including crouch and sprint.
  float grain=textureLod(uGrain,(floor((vO.xy+vO.zy*vec2(.93,.37))*60.)+.5)/32.,0.).a; // blocks: a fixed level, or every block gets an outline of blurred noise
  vec3 dye=uUnit==5.?vec3(.154,.191,.087):uUnit==6.?vec3(.084,.144,.18):vec3(.041,.056,.076);
  float l=dot(al,vec3(.25,.64,.11));
  al=mix(dye*(.52+step(.38,grain)*.3+step(.65,grain)*.47)*(.48+min(l*4.,.89)),vec3(.053,.063,.071)+l*.29,smoothstep(.12,.62,me));
  em*=.21;ro=max(ro,.37);
 }else if(uUnit<4.&&max(al.r,max(al.g,al.b))>.05&&em<.35){
  float hi=max(al.r,max(al.g,al.b)),lo=min(al.r,min(al.g,al.b)),sat=smoothstep(.42,.72,(hi-lo)/hi);
  float weave=texture(uGrain,vO.xy*24.+vO.zy*vec2(9.,13.)).b;
  al=mix(al,al*.20+vec3(.026,.030,.036)*(.75+.5*weave),sat*.86);if(uUnit>3.)al=mix(al,vec3(.050,.082,.040)*(.55+dot(al,vec3(3.)))*(.75+.5*weave),.55);me=mix(me,.35,sat*.6);ro=mix(ro,.44,sat*.6);
 }else if(uUnit==0.&&vO.y>1.09&&vO.y<1.46&&abs(vO.x)>.19&&me<.3){
  al=mix(al,vec3(.014,.23,.31),smoothstep(.19,.225,abs(vO.x))*.58);
 }
 for(int i=0;i<6;i++){float r=distance(vO,uHit[i].xyz)/max(abs(uHit[i].w),1e-4);if(uHit[i].w!=0.&&r<1.){float h=texture(uGrain,vO.xy*14.+vO.z*9.).a,k=(1.-smoothstep(.55,1.,r+h*.35));al=mix(al,vec3(.02,.018,.016),k*.8);float c=(1.-smoothstep(.2,.42,r+h*.1));al=mix(al,vec3(.42,.42,.44),c*step(0.,uHit[i].w));me=mix(me,.9,c*step(0.,uHit[i].w));ro=mix(ro,.45,c);em*=1.-k;mk=max(mk,k);}}
 // Explicit face, ear and neck materials. Exclude the hat, sunglasses, hair and gear.
 float tissue=vMat.x==35.?2.:vMat.x==36.?1.:0.;
 if(portrait){
  float area=(1.-smoothstep(1.66,1.70,vO.y))*smoothstep(.005,.033,vO.z);
  float warm=smoothstep(.002,.045,al.r-al.b*1.06)*smoothstep(.0,.022,al.r-al.g);
  tissue=area*warm*(chris?smoothstep(.16,.34,al.r):smoothstep(.026,.105,al.r));
 }
 tissue*=1.-mk;
 vec3 c=shade(al,n,N,ro,me,ao*ao*.4+ao*.6,V,vW,tissue);
 // Local fill for the dark woven face guard and separate glove meshes.
 bool glove=vMat.x<30.&&(uLay==4.||vMat.z==8.||vMat.z==12.);
 bool guard=uUnit>=4.&&vMat.x>=32.&&vMat.x<=33.;
 if(glove||guard){
   float relief=texture(uGrain,vO.xy*9.5+vO.zy*vec2(5.3,3.)).a;
   float weave=.78+.44*relief;
   float bounce=(.48+.26*N.y+.26*abs(dot(N,V)))*(.35+.65*ao);
   vec3 neutral=vec3(.016,.020,.025);
   c+=.8*weave*bounce*(min(al,vec3(.05))*.62+neutral)*(1.-mk);
 }
 c+=al*em*(3.4*uGlow+.05);
 if(glass){ // blue mirror shades: the colours of the picture under the real surroundings
  vec3 e=textureLod(uEnv,reflect(-V,n),1.4).rgb;e=e/max(1.02-e,.03);float f=.30+.70*pow(1.-clamp(dot(n,V),0.,1.),3.),l=smoothstep(.01,.16,al.b);
  c=al*min(vec3(1.),ambient(N)*.5+.45)+min(e,vec3(2.))*mix(vec3(.05),vec3(.16,.34,.62),l)*f;}
 if(portrait||lock)c=mix(c,al*(portrait?1.:ao)*min(vec3(.64),ambient(N)*.42+.29),.38);c=mix(c,uTint.rgb,uTint.a*(.25+.75*pow(1.-clamp(dot(n,V),0.,1.),2.2)));
 if(misc.w>.5&&vW.y<-.006)discard; c=haze(c,vW);o=vec4(misc.w>.5?c/(1.+c):tone(c),portrait||lock||glass||tissue>.05?.98039:1.);}`;
// distant figures, mirror picture: colour kept in the corners
const farVS=`${V.FRAME}${SKIN}layout(location=2) in vec4 aC;out vec3 vW,vN;out vec4 vC;uniform float uUnit;void main(){vec3 o;vW=pose(vN,o);vC=vec4(aC.rgb*aC.rgb*.74*(aB.w>30.?.45+.55*aB.z/255.:1.),aC.a);
 if(uUnit>=4.&&aB.w<30.){vec3 dye=uUnit==5.?vec3(.14,.165,.07):uUnit==6.?vec3(.083,.13,.16):vec3(.04,.05,.066);
 vC=vec4(dye*(.49+dot(vC.rgb,vec3(.48,1.6,.33))),0.);}gl_Position=uVP*vec4(vW,1.);}`;
const farFS=`${V.FRAME}in vec3 vW,vN;in vec4 vC;out vec4 o;uniform float uFade;uniform vec4 uTint;
${V.TONE}${V.LIGHT}${SHADE}
void main(){${DITHER}vec3 N=normalize(vN),V=normalize(cam.xyz-vW);vec3 c=shade(vC.rgb,N,N,.7,.1,1.,V,vW,0.);c+=vC.rgb*vC.a*3.4*uGlow;c=mix(c,uTint.rgb,uTint.a*(.25+.75*pow(1.-clamp(dot(N,V),0.,1.),2.2)));if(misc.w>.5&&vW.y<-.006)discard; c=haze(c,vW);o=vec4(misc.w>.5?c/(1.+c):tone(c),1.);}`;
const skinDepthVS=SKIN+'void main(){vec3 n,o;gl_Position=uVP*vec4(pose(n,o),1.);}';
const ghostFS=`${V.FRAME}in vec3 vW,vN;in vec4 vC;out vec4 o;uniform vec4 uTint;void main(){float f=pow(1.-abs(dot(normalize(vN),normalize(cam.xyz-vW))),1.6),s=.75+.25*sin(vW.y*90.-cam.w*9.);o=vec4(uTint.rgb*(f*.95+.1)*s*uTint.a,0.);}`;
// collimated dot and telescope picture, drawn in screen space
const retVS=`uniform vec4 uBox;out vec2 q;void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;q=p;gl_Position=vec4(uBox.xy+p*uBox.zw,0.,1.);}`;
const retFS=`in vec2 q;out vec4 o;uniform vec4 uCol;uniform vec4 uWin;uniform float uKind,uPx;uniform vec2 uMid;uniform samplerCube uEnv;uniform vec3 uBR,uBU,uBF;
float ln(float d,float w){return clamp((w-abs(d))/max(.0001,uPx)+.5,0.,1.);}
void main(){vec2 p=q-uMid;float r=length(p),a=0.;
 if(uKind<2.5){ // window sights: q in window units, uWin.xy half size of the drawn mark
  vec2 s=p/uWin.xy;float R=length(s),px=uPx/uWin.x;
  float ring=clamp((.062-abs(R-.86))/px+.5,0.,1.);
  bool dotOnly=uKind>.5&&uKind<1.5;
  float radius=dotOnly?max(.175,1.21*px):max(.08,.82*px);
  float dt=1.-smoothstep(radius,radius+.86*px,R);
  float outline=dotOnly?.78*(1.-smoothstep(radius+.72*px,radius+1.7*px,R)):0.;
  float tick=step(.86,R)*step(R,1.18)*max(step(abs(s.x),.05),step(abs(s.y),.05));
  float chevron=clamp((.075-abs(s.y+abs(s.x)*1.1))/px+.5,0.,1.)*step(abs(s.x),.55)*step(s.y,.10);
  a=uKind<.5?max(max(ring*.92,dt),tick*.9):uKind<1.5?dt:max(chevron,dt);
  // Keep the window transparent over the subject. Only the rim catches light.
  float rim=max(abs(q.x),abs(q.y)),e=1.-smoothstep(.87,1.,rim);
  float coat=smoothstep(.53,.98,rim)*e;
  float sheen=(1.-smoothstep(.0,.16,abs(q.x*.62+q.y-.72)))*coat;
  float fill=clamp(a*e*uCol.a,0.,1.);
  vec3 film=(vec3(.045,.098,.12)*coat+vec3(.041,.052,.071)*sheen)*uCol.a;
  o=vec4(uCol.rgb*fill+film*(1.-fill),fill+max(.11*coat,outline*e)*uCol.a*(1.-fill));return;}
 // Three etched patterns, rendered after scaling. One unit is the clear radius.
 vec2 Q=q*uWin.xy;
 float rho=length(Q),px=max(uPx,.00022);
 vec2 aQ=abs(Q);
 float fine=px*.46+.00022;
 float outer=smoothstep(.27,.58,max(aQ.x,aQ.y));
 float cut=smoothstep(.021,.034,rho);
 float wire=ln(min(aQ.x,aQ.y),fine+outer*px*.55)*cut*(1.-smoothstep(.82,.89,rho));
 float marks=0.,illum=0.;
 if(uKind<3.5){
  // Open-centre duplex with alternating half and full subdivisions.
  float k=round(max(aQ.x,aQ.y)/.073);
  float length0=mix(.016,.034,step(.5,mod(k+1.,2.)));
  marks=ln(max(aQ.x,aQ.y)-k*.073,fine)*step(1.,k)*step(k,7.)*(1.-smoothstep(length0,length0+px,min(aQ.x,aQ.y)));
  wire=max(wire,ln(min(aQ.x,aQ.y),.005+px*.26)*smoothstep(.58,.615,max(aQ.x,aQ.y)));
  illum=1.-smoothstep(.95*px,2.1*px,rho);
 }else if(uKind<4.5){
  marks=ln(rho-.114,.0012+px*.52)*(1.-smoothstep(.20,.28,abs(Q.x*Q.y)*42.));
  illum=max(marks,.98*(1.-smoothstep(.001+px,.002+px*2.,rho)));
  wire*=smoothstep(.16,.22,rho);
 }else{
  float t=round(aQ.y/.102);
  marks=ln(aQ.y-.102*t,fine)*step(1.,t)*step(t,4.)*step(Q.y,0.)*(1.-smoothstep(.03+t*.009,.03+t*.009+px,aQ.x));
  illum=max(ln(rho-.087,.001+px*.5)*smoothstep(.025,.036,min(aQ.x,aQ.y)),1.-smoothstep(px,px*2.,rho));
  wire*=smoothstep(.11,.15,rho);
 }
 // The lit city behind and beside you, faint in the coated eyepiece: strongest toward the rim, with two small ghosts
 vec3 dir=-uBF*sqrt(max(1.-min(dot(Q,Q)*.72,.96),.04))+(uBR*(Q.x+uWin.z*2.)+uBU*(Q.y+uWin.w*2.))*.85;
 vec3 room=textureLod(uEnv,dir,1.6).rgb;room=room/max(1.03-room,.05);
 float edge=smoothstep(.52,1.,rho);vec3 seen=min(room,vec3(3.))*(.085*edge*edge)*mix(vec3(.75,1.05,1.12),vec3(1.12,.82,1.1),.5+.5*sin(3.*atan(Q.y,Q.x+1e-6)+rho*5.));
 for(int i=0;i<2;i++){float k=i==0?-.46:.30,s=i==0?.15:.085;vec2 c0=vec2(.62,.70)*k-uWin.zw*(1.6+float(i));vec3 lamp=textureLod(uEnv,uBF+uBR*.55+uBU*.35,4.).rgb;float disc=edge*(1.-smoothstep(s*.72,s,length(Q-c0)))*(.45+.55*smoothstep(s*.45,s*.95,length(Q-c0)));seen+=lamp*(i==0?vec3(.55,.95,1.):vec3(1.,.70,.95))*disc*.055;}
 float alpha=clamp(max(max(wire,marks)*.83,illum),0.,1.);
 vec3 pigment=mix(vec3(.011,.014,.019),uCol.rgb,illum);
 // Multi-coated glass with a clear centre, an off-axis exit pupil and a machined bezel.
 float shade=length(Q+uWin.zw*.19);
 float a0=atan(Q.y,Q.x+.000001);
 float glint=pow(max(0.,cos(a0-2.15)),10.);
 float vignette=.16*smoothstep(.75,.99,shade)+.63*smoothstep(.945,1.035,shade);
 float film=smoothstep(.74,.995,rho)*(.025+.085*glint);
 vec3 coating=mix(vec3(.075,.29,.32),vec3(.31,.135,.47),.5+.5*sin(3.*a0+rho*13.));
 vec4 optics=vec4(coating*film+seen,clamp(vignette+film,0.,1.));
 optics=mix(optics,vec4(pigment,1.),alpha);
 float rim=ln(rho-1.006,.0013+px*.45)+.45*ln(rho-1.028,.001+px*.4);
 float ribs=(.52+.48*cos(286.*a0))*smoothstep(1.044,1.05,rho)*(1.-smoothstep(1.095,1.108,rho));
 float shine=.16+.84*glint;
 vec3 steel=vec3(.007,.011,.018)+vec3(.32,.42,.53)*shine*(rim+.31*ribs+.35*ln(rho-1.113,.003));
 steel+=vec3(.07,.10,.135)*shine*(1.-smoothstep(1.01,1.15,rho));
 steel+=vec3(.53,.37,.11)*ln(rho-1.037,.0015)*(.29+.71*glint);
 o=mix(optics,vec4(steel,1.),smoothstep(.988-px,.995+px,rho))*uCol.a;}
`;
// ------------------------------------------------------------------ small matrix kit (column major, 4x4)
const M4=()=>new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
const axes=(r,u,f,p,o=new Float32Array(16))=>{o[0]=r[0];o[1]=r[1];o[2]=r[2];o[3]=0;o[4]=u[0];o[5]=u[1];o[6]=u[2];o[7]=0;o[8]=f[0];o[9]=f[1];o[10]=f[2];o[11]=0;o[12]=p[0];o[13]=p[1];o[14]=p[2];o[15]=1;return o};
const euler=(x,y,z,a=0,b=0,c=0)=>{ // heading a (z towards x), nose up b, roll c (top towards right)
 const ca=cos(a),sa=sin(a),cb=cos(b),sb=sin(b),cc=cos(c),sc=sin(c),ux=-sa*sb,uz=-ca*sb,o=new Float32Array(16);o[0]=ca*cc-ux*sc;o[1]=-cb*sc;o[2]=-sa*cc-uz*sc;o[4]=ux*cc+ca*sc;o[5]=cb*cc;o[6]=uz*cc-sa*sc;o[8]=sa*cb;o[9]=sb;o[10]=ca*cb;o[12]=x;o[13]=y;o[14]=z;o[15]=1;return o};
const mul=V.mul,at=(m,p)=>[m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12],m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13],m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14]],dir=(m,p)=>[m[0]*p[0]+m[4]*p[1]+m[8]*p[2],m[1]*p[0]+m[5]*p[1]+m[9]*p[2],m[2]*p[0]+m[6]*p[1]+m[10]*p[2]];
const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot=V.dot,cross=V.cross,nrm=V.nrm,len=a=>hypot(a[0],a[1],a[2]),lerp=(a,b,t)=>a+(b-a)*t,lerp3=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t),span=(t,a,b)=>ease((t-a)/(b-a)),bump=(t,a,b,c,d)=>span(t,a,b)*(1-span(t,c,d));
const rigidInv=(m,o=new Float32Array(16))=>{o[0]=m[0];o[1]=m[4];o[2]=m[8];o[3]=0;o[4]=m[1];o[5]=m[5];o[6]=m[9];o[7]=0;o[8]=m[2];o[9]=m[6];o[10]=m[10];o[11]=0;o[12]=-(m[0]*m[12]+m[1]*m[13]+m[2]*m[14]);o[13]=-(m[4]*m[12]+m[5]*m[13]+m[6]*m[14]);o[14]=-(m[8]*m[12]+m[9]*m[13]+m[10]*m[14]);o[15]=1;return o};
const blendM=(a,b,t)=>{if(t<=0)return a;if(t>=1)return b;const f=nrm(lerp3([a[8],a[9],a[10]],[b[8],b[9],b[10]],t)),u0=lerp3([a[4],a[5],a[6]],[b[4],b[5],b[6]],t),r=nrm(cross(u0,f)),u=cross(f,r);return axes(r,u,f,lerp3([a[12],a[13],a[14]],[b[12],b[13],b[14]],t))};
const T=(x,y,z)=>{const m=M4();m[12]=x;m[13]=y;m[14]=z;return m};
// ------------------------------------------------------------------ loading
// Refit the two body LODs before creating the shared VAO. Marker data occupies unused
// zero-weight bone slots. The heads inherit the neck and head poses, including shadows.
const WIND=-1; // which way round the faces of the figures go
function refit(pack,shade){
 const {head:h,out:b}=pack,extra=b.slice(0,15).map(()=>[]),indices=[],old=b[15];
 let far=false,id=0;
 const vert=(p,N,rgb,uv=null,bone=4,metal=0)=>{
  const [x,y,z]=N,k=127/(abs(x)+abs(y)+abs(z)||1),ox=z<0?(127-abs(y*k))*(x<0?-1:1):x*k,oy=z<0?(127-abs(x*k))*(y<0?-1:1):y*k;
  const [r,g,bl]=rgb,l=far?r+(g<<8):uv?uv[0]*65535:r*257,t=far?bl:uv?uv[1]*65535:g*257;
  const v=[p[0]*16,p[1]*16,p[2]*16,ox,oy,l,t,bone,bl,0,uv?(id===9?metal?32+metal:39:31):tones.includes(rgb)?(bone===3?36:Math.abs(p[0])>66&&p[1]>1576?35:36):32+metal,255,0,0,0];v[9]=255; // metal 5: armour plate, 6: lit trim
  const i=h.nv+extra[0].length;for(let j=0;j<15;j++)extra[j].push(Math.round(v[j]));return i
 };
 // Closed strips with the winding used by the left-handed city camera.
 function shell(rows,n,fn){
  let prev;
  for(let j=0;j<rows;j++){const row=[];for(let i=0;i<=n;i++){
   const f=i/n,evalAt=(a,b)=>fn(a,clamp(b,0,rows-1)).p,el=fn(f,j),pa=evalAt(f-.001,j),pb=evalAt(f+.001,j),pc=evalAt(f,j-1),pd=evalAt(f,j+1),
   normal=nrm(cross(sub(pb,pa),sub(pd,pc)));
   row.push(vert(el.p,normal,el.c,el.u,el.b,el.m));
   if(prev&&i)indices.push(prev[i-1],row[i-1],prev[i],prev[i],row[i-1],row[i])
  }prev=row}
 }
 function oval(x,y,z,w,h,d,c,m=0,tilt=0,b=4,shape=1){
  const n=far?8:14,r=far?4:7,pow=a=>Math.sign(a)*abs(a)**shape;
  shell(r+1,n,(f,j)=>{const phi=(j/r-.5)*3.124,rr=pow(cos(phi)),xx=w*rr*pow(sin(TAU*f));return{p:[x+xx,y+h*pow(sin(phi))+tilt*xx,z+d*rr*pow(cos(TAU*f))],c,m,b}})
 }
 const skin=[184,117,87],tones=[skin],black=[22,27,34],graphite=[44,51,60],teal=[41,179,204],brass=[183,143,73],hair=[105,67,37];
 // Each cross section holds height, radius, depth, centre, and portrait row/centre/half-width.
 const rows=[
 [1532,21,28,52,273,150,24],[1541,44,56,37,264,150,47],[1556,61,76,26,248,150,65],[1577,72,91,14,225,150,78],[1598,79,98,7,203,150,86],[1608,82,98,6,193,150,88],[1621,84,98,5,179,150,89],[1638,86,98,4,161,150,90],[1654,86,99,2,145,150,90],[1669,86,99,1,130,150,90],[1685,88,102,0,113,150,94],[1702,90,103,-1,95,150,97],[1720,88,101,-3,76,150,94],[1743,78,91,-5,52,150,83],[1760,58,72,-7,34,150,62],[1772,28,39,-6,21,150,28],[1776,1,1,-5,19,150,1]];
 const map=[
  [276,17,156,148,151],[284,10,146,140,145],[273,40,172,178,152],[257,34,158,161,152]
 ];
 function boy(){
  const [chin,top,eyes,mid,peak]=map[id],cw=[1.02,1.055,1.04,.965][id],y0=[1540,1538,1532,1534][id],back=[62,42,33];
  oval(0,1508,0,63,98,66,skin,0,0,3);
  oval(0,1503,-5,76,49,80,graphite,0,0,3,.65);
  const lines=far?rows.filter((r,i)=>!(i%2)):rows;
  shell(lines.length,far?14:40,(f,j)=>{
   const [y,w,d,cz,v]=lines[j],a=TAU*f,st=sin(a),ct=cos(a),x=w*st*cw,Y=y0+(y-1532)*((1776-y0)/244);
   const nose=(22*exp(-(((y-1605)/13)**2+(x/15)**2))+10*exp(-(((y-1624)/24)**2+(x/12)**2))-5*exp(-(((y-1638)/10)**2+((abs(x)-33)/14)**2)));
   const z=cz+d*ct+max(0,ct)*(nose+11*st*st);
   const vv=v>=161?eyes+(v-161)*(chin-eyes)/112:eyes+(v-161)*(eyes-top)/142;
   const center=mid+(peak-mid)*span(y,1643,1710),hw=w*cw*[.985,.974,.90,.86][id];
   const u=(center-st*hw)/600+(id%2)*.5,t=vv/600+(id>1?.5:0);
   const hairline=y>(id===2?1647:1662)+ct*44,hat=id!==2&&y>1660+ct*32;
   const c=hat?black:hairline?(id===2?hair:back):id===3&&abs(y-1638)<20&&ct>.1?[45,84,128]:skin;
   return{p:[x,Y,z],c,u:ct>=-.01?[u,t]:null}
  });
  for(const s of [-1,1]){
   oval(s*85*cw,1617,0,16,31,20,skin);
   oval(s*95*cw,1613,6,12,21,20,black,1);
   if(!far){
    oval(s*91*cw,1658,4,7,45,9,graphite,1);
    oval(s*89*cw,1695,2,6,23,9,id===2?hair:black);
    oval(s*104*cw,1615,7,6,16,15,graphite,1)
   }
   if(!far)oval(s*110*cw,1614,7,3,7,6,[teal,[236,129,48],[201,33,24],[144,78,191]][id],1);
  }
  if(id===2){
   // Tousled locks project beyond the hairline and continue around the crown.
   for(let j=0;j<(far?7:27);j++){const a=j*2.4,r=34+49*((j*7)%13)/13;
    oval(r*sin(a),1759-28*(r/82)**2+sin(j*4)*7,r*cos(a)-6,20,14,24,[[135,89,50],[99,65,43],[174,118,70],[93,57,33]][j%4],0,sin(j*3.67)*1.05)}
  }else{
   const rev=id===1;
   oval(0,rev?1673:id===3?1684:1694,rev?-102:105,91,6,60,id===0?[16,83,94]:black,0,0,4,.8);
   if(!far){oval(0,1774,-3,9,6,9,graphite);
    if(!rev)oval(0,1685,-96,47,9,8,graphite,0,0,4,.55)}
  }
 }
 function commando(){
  const green=id===5,navy=id===6,heavy=id===7,cloth=green?[65,81,45]:navy?[62,81,91]:[33,37,41],
   lens=green?[98,54,18]:navy?[24,76,91]:[108,31,23];
  oval(0,1501,0,78,98,75,black,0,0,3,.66);
  oval(0,1640,1,90,119,99,black);
  oval(0,1585,66,76,58,51,cloth,0,0,4,.66);
  oval(0,1647,80,93,37,46,graphite,1,0,4,.54);
  for(const s of [-1,1]){
   oval(s*43,1649,107,39,22,23,lens,2,s*.10,4,.52);
   oval(s*96,1626,0,21,44,36,graphite,1,0,4,.6);
   if(!far){
    oval(s*113,1626,0,8,30,26,cloth,1,0,4,.68);
    oval(s*55,1589,101,18,20,14,black,1);
    oval(s*55,1589,112,10,12,6,graphite,1)
   }
  }
  if(!far)for(let j=0;j<4;j++)oval(0,1568+9*j,116,27-abs(2-j)*3,2,4,black,0,0,4,.48);
  if(green){
   oval(0,1688,0,99,16,108,black,0,0,4,.6);
   oval(-13,1724,-1,121,43,116,[40,95,48],0,.20,4,.65);
   oval(41,1727,111,18,21,5,black,0,0,4,.61);
   oval(41,1728,116,10,14,4,brass,1)
  }else{
   oval(0,1714,-9,heavy?116:108,80,118,cloth,0,0,4,.75);
   oval(0,1695,2,113,12,119,graphite,1,0,4,.54);
   oval(0,1731,109,34,35,14,black,1,0,4,.45);
   for(const s of [-1,1]){
    oval(s*103,1716,3,12,19,67,black,1,0,4,.51);
    if(!navy){for(let k=0;k<(heavy?2:1);k++){
     const x=s*(19+k*36);oval(x,1713,132,19,20,45,graphite,1,0,4,.76);oval(x,1713,174,16,17,10,black,1);oval(x,1713,182,11,12,5,[47,123,104],2)
    }}else oval(s*53,1714,94,18,8,14,[119,138,134],1)
   }
  }
 }
 // Chris, as on the cover: long curls, wraparound mirror shades, a full beard. The head is laid out in the picture's own places:
 // cx, cy are spots on the cover, 1.2 mm of head to a picture point, and the front takes its colour straight from the portrait.
 const ctone=[190,128,100];tones.push(ctone);
 // picture row, half width, depth in front, depth behind, all in millimetres but the first
 const SKULL=[[480,1,80,20],[477,15,92,22],[472,29,99,25],[465,39,103,30],[455,46,105,34],[444,50,105,40],[432,56,104,52],[420,63,103,66],[408,68,101,78],[395,72,99,86],[375,75.5,98,92],[350,78,98,98],[327,79,99,102],[305,79.5,101,104],[285,79,100,104],[268,76,95,101],[254,69,84,93],[243,56,67,78],[235,36,44,52],[230,.6,.6,.6]];
 function chris(){
  const Y=cy=>1668-(cy-327)*1.2,cyOf=y=>327-(y-1668)/1.2,uv=(cx,cy)=>[(cx-557)/270,(cy-215)/270],hairC=far?[56,36,22]:[74,50,33],beardC=far?[78,42,22]:[104,66,40],dark=[10,11,13],plateC=[64,72,82],edgeC=[84,93,104];
  const size=cy=>{let k=1;while(k<SKULL.length-1&&SKULL[k][0]>cy)k++;const a=SKULL[k-1],b=SKULL[k],t=clamp((cy-a[0])/(b[0]-a[0]),0,1);return[1,2,3].map(e=>lerp(a[e],b[e],t))};
  const relief=(x,cy)=>21*exp(-(((cy-358)/11)**2+(x/15)**2))+12*exp(-(((cy-341)/16)**2+(x/11)**2))+6*exp(-(((cy-380)/8)**2+(x/32)**2))-3*exp(-(((cy-392)/4)**2+(x/22)**2))+4*exp(-(((cy-312)/9)**2+(x/50)**2));
  const on=(a,cy,o=0)=>{const[w,f,b]=size(cy),st=sin(a),ct=cos(a),x=(w+o)*st;return[x,Y(cy),(ct>0?f+o:b+o)*ct-2+(ct>0?relief(x,cy)*ct:0)]};
  // head: portrait in front, skin and hair colour behind
  const N=far?12:SKULL.length*2-1;
  shell(N,far?16:44,(f,j)=>{const g=j/(N-1)*(SKULL.length-1),k=min(SKULL.length-2,Math.floor(g)),cy=lerp(SKULL[k][0],SKULL[k+1][0],g-k),a=TAU*f,p=on(a,cy),ct=cos(a);
   return{p,c:cy<264||ct<.1?hairC:cy>402&&abs(p[0])<60?beardC:ctone,u:uv(691.5-p[0]/1.2,cy)}});
  // neck, black shirt, and the stiff collar standing open round it
  oval(0,1494,-10,62,104,60,ctone,0,0,3);oval(0,1462,-4,80,40,78,dark,0,0,3,.7);oval(0,1490,-6,75,17,82,[16,18,22],0,0,3,.75);
  shell(far?4:6,far?12:30,(f,j)=>{const H=[[1452,94,88],[1470,103,96],[1521,107,99],[1526,103,95],[1521,97,90],[1458,92,84]],h=far?H[[0,2,3,5][j]]:H[j],a=.62+f*(TAU-1.24),dip=26*(1-span(min(a,TAU-a),.62,1.4));return{p:[h[1]*sin(a),h[0]-(j>0&&h[0]>1490?dip:0),-6+h[2]*cos(a)],c:j===2||j===3?edgeC:plateC,m:5,b:3}});
  // ears
  for(const[X,w]of[[92,16],[-85,13]])shell(far?4:8,far?8:14,(f,j)=>{const phi=(j/(far?3:7)-.5)*3.1,c=cos(phi),x=X+w*c*sin(TAU*f),y=378+22*sin(phi);return{p:[x,Y(y),-6+x*0+13*c*cos(TAU*f)-abs(x-X*.86)*.25],c:ctone,u:uv(691.5-x/1.2,y)}});
  // shades: one curved front standing off the face, arms running back over the ears
  {const top=x=>313-3*cos(x/27)+max(0,abs(x)-52)*.75-(abs(x)<9?-4:0),low=x=>{const e=abs(x);return e<8?320+e*.9:e<20?327+(e-8)*1.45:e<52?345.5-abs(e-34)*.07:344-(e-52)*.75},R=far?3:7,C=far?10:46;
   shell(R,C,(f,j)=>{const x=lerp(-65,65,f),t=R===3?clamp(j/2,0,1):(j-1)/(R-3),y=R===3?[low(x),(low(x)+top(x))/2,top(x)][clamp(Math.round(j),0,2)]:lerp(low(x),top(x),clamp(t,0,1)),X=x*1.2,a=Math.asin(clamp(X/80,-.985,.985)),p=on(a,y),edge=R===3?0:j<1?1-j:j>R-2?j-(R-2):0,bow=1-(abs(t*2-1)**2.4)*.35;
    return{p:[X*1.02,p[1],p[2]-relief(p[0],y)*cos(a)+4+lerp(8*bow,-5,edge)+(abs(x)<14?10*(1-abs(x)/14):0)],c:[18,30,58],u:uv(691.5-x,y),m:8}});
   for(const s of[-1,1])for(let k=0;k<(far?1:3);k++)oval(s*(82+k*.8),Y(326)-k*1.5,20-k*27,3.4,8-k*1.6,far?46:19,dark,1,0,4,.6)}
  // hair. A lock is a tapering tube along a path, coloured from a patch of the curls (or the beard) in the picture.
  let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647,PH=[[593,621,284,343],[636,668,238,254],[758,776,300,345]],PB=[[668,714,428,464]];
  function lock(path,rad,patch,c,seg,m=9,flat=.62){const n=far?4:6,S=far?max(3,seg>>1):seg,off=rnd()*.35;
   shell(S+1,n,(f,j)=>{const t=clamp(j/S,0,1),q=path(t),e=.02,T0=nrm(sub(path(min(1,t+e)),path(max(0,t-e)))),out=nrm([q[0]+.01,.2,q[2]]),R1=nrm(cross(T0,out)),F1=cross(R1,T0),r=rad(t),a=TAU*f,k=abs(2*((f+off)%1)-1);
    return{p:q.map((v,i)=>v+R1[i]*r*sin(a)+F1[i]*r*flat*cos(a)),c,u:uv(lerp(patch[0],patch[1],k),lerp(patch[2],patch[3],t)),m}})}
  // close cap under the locks, following the hairline
  const line=a=>{const d=abs(a-TAU*Math.round(a/TAU));return d<.95?258+20*(d/.95)**2:d<1.3?lerp(278,345,(d-.95)/.35):d<1.75?350:lerp(350,432,span(d,1.75,2.2))};
  shell(far?6:12,far?18:48,(f,j)=>{const n=far?5:11,t=j/n,a=TAU*f,cy=lerp(line(a),230.5,t),o=min(1,t*5)*(11+2.5*sin(a*13+t*9)+2*sin(a*29-t*14))-2,p=on(a,cy,o),k=abs(2*((f*9)%1)-1);p[1]+=12*span(t,.55,1)+o*.2;
   return{p,c:hairC,u:uv(lerp(595,619,k),lerp(340,286,t)),m:9}});
  // swept back over the crown, three rows, each lying on the one behind
  const rows3=far?[[9,0,18]]:[[22,0,9.5],[24,.22,10],[22,.45,10.5]];
  rows3.forEach(([nc,t0,rr])=>{for(let i=0;i<nc;i++){const x=lerp(-1,1,(i+.5+(rnd()-.5)*.8)/nc),a0=x*1.05,cy0=line(a0)+2,w=rnd()*7,l=1-t0-.2*rnd(),tw=rnd()*6,fan=rnd()*.3;
   lock(t=>{const g=t0+t*l,ang=g*2.6,p=on(a0,cy0,1),yT=1783-34*x*x+w*.7,y=lerp(p[1],yT,sin(min(ang*1.25,PI/2)))-max(0,ang-1.35)*66;
    return[p[0]*(1+(.30+fan*.5)*max(0,sin(ang*1.12)))+sin(t*8+tw)*(3+3*t),y,lerp(p[2]+2,-108-w,(1-cos(min(PI,ang*1.12)))/2)]},t=>rr*(.45+.55*sin(PI*min(1,t*1.5+.1)))*(1-.5*t),PH[(i*7)%3===1?1:0],i%5===2&&!far?[98,68,44]:hairC,far?6:12,9,.5)}});
  // curls down the sides and the back, layer over layer
  const rings=far?[[9,290,95,12,22]]:[[15,262,70,6,13],[19,290,75,9,14],[21,322,80,11,13.5],[21,352,75,12,13],[17,384,62,11,12]];
  rings.forEach(([n,cy0,L,o,r],k)=>{for(let i=0;i<n;i++){const A0=k>2?1.78:k>1?1.52:1.2,q=(i+.5+(rnd()-.5)*.6)/n,a=lerp(A0,TAU-A0,q),y0=cy0+(rnd()-.5)*20,len0=L*(.8+.4*rnd()),ph=rnd()*TAU,tw=(rnd()<.5?-1:1)*(1.1+rnd()*.8),A=6+rnd()*5,back=abs(cos(a/2)),maxCy=lerp(446,466,1-back);
    lock(t=>{const cy=min(y0+len0*t,maxCy+6*t),s=min(cy,400),p=on(a,s,o+10*sin(PI*min(1,t*.8))+5*t),h=ph+t*tw*TAU,d=nrm([p[0],0,p[2]]),amp=A*min(1,t*2.2);
     return[p[0]+d[2]*amp*cos(h)+d[0]*amp*sin(h)*.8,Y(cy)+amp*.4*sin(h*2),p[2]-d[0]*amp*cos(h)+d[2]*amp*sin(h)*.8]},t=>r*(.5+.5*sin(PI*min(1,t*1.25+.15)))*(1-.62*t*t*t),PH[(i+k)%3===2?2:0],i%4||far?hairC:[104,72,46],far?6:14,9,.7)}});
  if(far){oval(0,Y(378),101,38,7,12,beardC);for(const s of[-1,1])oval(s*33,Y(394),92,7,20,11,beardC)}
  // beard: tufts breaking up its lower edge
  if(!far)for(let i=0;i<54;i++){const x=(i/53-.5)*2,cy0=452-7*x*x+rnd()*14-20*abs(x)**4,a=x*.66+(rnd()-.5)*.08,L=17+rnd()*10-6*abs(x),w=rnd()-.5,ph=rnd()*6;
   lock(t=>{const p=on(a,min(cy0+L*t*.7,468),1.2);return[p[0]*(1-.16*t)+w*6*t+1.6*sin(t*7+ph),Y(cy0+L*t),p[2]-3*t*t+2*sin(t*5+ph)]},t=>4.6*(1-.9*t)*min(1,t*4+.25),PB[0],beardC,7,0)}
 }
 // ---- what the four wear over their clothes. Faces, hair, hats and names are none of this function's business: nothing here goes above the collar.
 // A plate is a rounded block, turned to lie on the limb. u: along the limb, n: outwards. It is laid on the real surface of the model.
 let skinPts=[];
 function plate(c,u,n,w,l,t,rgb,m,bone,round=.42,sink=.35){
  u=nrm(u);n=nrm(sub(n,u.map(v=>v*dot(n,u))));const s=cross(u,n),R=far?4:7,N=far?8:16,pow=a=>Math.sign(a)*abs(a)**round;
  let far0=-1e9;for(const p of skinPts){const d=sub(p,c);if(len(d)<165&&abs(dot(d,s))<w*.8&&abs(dot(d,u))<l*.8)far0=max(far0,dot(d,n))}
  if(far0<-1e8)return null;const o=c.map((v,k)=>v+n[k]*(far0+t*(1-2*sink)));
  shell(R+1,N,(f,j)=>{const phi=(j/R-.5)*3.12,a=TAU*f,cp=pow(cos(phi)),x=w*cp*pow(sin(a)),y=l*pow(sin(phi)),z=t*cp*pow(cos(a))*(1-.35*(x/w)**2);return{p:o.map((v,k)=>v+s[k]*x+u[k]*y+n[k]*z),c:rgb,m,b:bone}});
  return{o,u,n,s,t}
 }
 function kit(){
  const J=h.joints[0].map(v=>v.map(q=>q*1000)),me5=id===9?4:id,lit=[[22,164,205],[236,84,12],[226,20,14],[112,46,228],[10,205,46]][me5],plateC=[[46,54,62],[48,46,44],[50,42,42],[40,38,50],[58,65,74]][me5],deep=[24,28,33],big=[1,1,1.16,.92,1.05][me5];
  // a strip of light set into a plate: (along, across) in its own frame
  const trim=(P,a,b,w,l)=>{if(!P)return;const c=P.o.map((v,k)=>v+P.u[k]*a+P.s[k]*b);const pts=skinPts;skinPts=[c.map((v,k)=>v+P.n[k]*P.t*.86)];plate(c,P.u,P.n,w,l,3.2,lit,6,P.b,.5,.3);skinPts=pts};
  const put=(...a)=>{const P=plate(...a);if(P)P.b=a[8];return P};
  for(const s of[1,-1]){
   const q=s>0?0:3,sh=J[s>0?6:10],el=J[s>0?7:11],wr=J[s>0?8:12],hip=J[s>0?13:16],kn=J[s>0?14:17],an=J[s>0?15:18],bu=s>0?6:10,bf=s>0?7:11,bt=s>0?13:16,bs=s>0?14:17;void q;
   const arm=sub(el,sh),fore=sub(wr,el),out=[s*.8,.62,0],mix3=(a,b,t)=>a.map((v,k)=>v+(b[k]-v)*t);
   // shoulder: three lames, each a little lower, with a lit edge
   const a=put(mix3(sh,el,.10),arm,out,58*big,44*big,13,plateC,5,bu,.46,.3);put(mix3(sh,el,.30),arm,out,52*big,26,10,deep,5,bu,.46,.3);const c=put(mix3(sh,el,.46),arm,out,46*big,24,9,plateC,5,bu,.46,.3);
   trim(a,30*big,0,34*big,3.4);trim(a,2,-33*big,3.2,24*big);trim(c,14,0,26*big,2.6);
   // forearm guard and elbow cup
   put(mix3(sh,el,.96),arm,[s*.5,.4,-.7],30,28,12,deep,5,bf,.6,.35);
   const f=put(mix3(el,wr,.42),fore,[s*.7,.55,.25],33,72,10,plateC,5,bf,.44,.32);trim(f,-8,-14,2.8,42);if(!far)trim(f,44,6,13,2.8);
   // thigh, knee, shin
   const th=put(mix3(hip,kn,.34),sub(kn,hip),[s*.85,0,.55],43*big,82,11,plateC,5,bt,.42,.32);trim(th,-38,8,22,3);trim(th,10,-22,2.8,38);
   const k=put(kn,sub(an,kn),[0,.1,1],42,40,15,deep,5,bs,.6,.32);trim(k,0,0,13,3);
   const sn=put(mix3(kn,an,.46),sub(an,kn),[s*.12,0,1],38*big,92,11,plateC,5,bs,.42,.32);trim(sn,-42,0,20,3);trim(sn,18,s*15,2.8,44);
   if(!far)put(mix3(kn,an,.42),sub(an,kn),[s,0,.1],27,72,8,deep,5,bs,.42,.32);
   // boot cap
   put([an[0],an[1]-58,an[2]+88],[0,0,1],[0,1,.25],40,48,12,deep,5,s>0?15:18,.55,.4)
  }
  // chest and belly plates, collar guard under the chin line, back unit
  const up=[0,1,0];
  for(const s of[1,-1]){const p=put([s*62,1332,0],up,[s*.22,.05,1],52*big,60,12,plateC,5,2,.42,.3);trim(p,-50,0,34,3);trim(p,8,s*32,3,34);
   if(!far)put([s*92,1200,0],up,[s*.85,0,.5],34,52,9,deep,5,1,.42,.32)}
  if(id===9){
   const bar=put([0,1408,0],[1,0,0],[0,.12,1],22,84,10,[70,75,81],5,2,.34,.2);if(bar&&!far)for(const s of[1,-1])for(const q of[1,-1]){const c=bar.o.map((v,k)=>v+bar.u[k]*s*66+bar.s[k]*q*10+bar.n[k]*9);oval(c[0],c[1],c[2],3,3,3,[110,116,122],1,0,2)}
   for(const s of[1,-1]){const w=put([s*90,1368,0],[s*.32,1,0],[s*.12,.1,1],19,60,6,[24,27,31],0,2,.5,.2);const g=put([s*100,1440,0],[s*.32,1,0],[s*.1,.08,1],22,20,10,deep,5,2,.42,.2);if(g)trim(g,-24,0,19,5);if(!far)put([s*88,1368,0],[s*.32,1,0],[s*.1,.1,1],24,20,9,[96,100,106],1,2,.4,.2);void w}
  }
  const core=put([0,1330,0],up,[0,0,1],13,20,8,deep,5,2,.7,.0);if(core)trim(core,0,0,8,12);
  put([0,1212,0],up,[0,0,1],58,20,9,plateC,5,1,.42,.3);put([0,1160,0],up,[0,0,1],52,18,8,deep,5,1,.42,.3);
  if(id!==3){ // Lucas has his cloak there
   const b0=put([0,1318,0],up,[0,0,-1],74*big,84,16,plateC,5,2,.42,.25);trim(b0,46,0,44,3.2);for(const s of[1,-1]){trim(b0,-14,s*48,3,36);if(!far)put([s*52,1250,0],up,[0,0,-1],20,46,17,deep,5,2,.7,.1)}
  }else for(const s of[1,-1]){const b1=put([s*66,1392,0],[s,-.2,0],[0,.5,-1],24,46,10,plateC,5,2,.42,.3);trim(b1,0,0,2.8,30)}
 }
 // Checked in Blender: faces without size go, and faces that look the opposite way to all three of their corners are turned round (they were small holes)
 function tidy(from){
  const g=(k,i)=>i<h.nv?b[k][i]<<16>>16:extra[k][i-h.nv]<<16>>16,o=i=>{const e=k=>(i<h.nv?b[k][i]:extra[k][i-h.nv])<<24>>24,x=e(3)/127,y=e(4)/127,z=1-abs(x)-abs(y);return z<0?[(1-abs(y))*(x<0?-1:1),(1-abs(x))*(y<0?-1:1),z]:[x,y,z]};let to=from;
  for(let k=from;k<indices.length;k+=3){const i=[indices[k],indices[k+1],indices[k+2]],P=i.map(v=>[g(0,v),g(1,v),g(2,v)]),n=cross(sub(P[1],P[0]),sub(P[2],P[0])),L=len(n);if(L<1e-6)continue;
   const c=i.map(v=>dot(n,o(v))/L*WIND);if(c[0]<-.25&&c[1]<-.25&&c[2]<-.25)i.reverse();indices[to++]=i[0];indices[to++]=i[1];indices[to++]=i[2]}
  indices.length=to
 }
 for(const item of h.mesh){
  id=item.w;
  for(const lod of ['m','far']){
   if(!item[lod])continue;
   far=lod==='far';const start=indices.length,[off,count]=item[lod];
   for(let i=off;i<off+count;i+=3){
    const a=old[i],c=old[i+1],d=old[i+2];
    if((id<8||id===9)&&(max(b[1][a],b[1][c],b[1][d])>1528*16||b[7][a]===4||b[7][c]===4||b[7][d]===4))continue;
    indices.push(a,c,d)
   }
   if(id<4||id===9){skinPts=[];const seen=new Set();for(let i=off;i<off+count;i++){const a=old[i];if(!seen.has(a)&&b[1][a]<1500*16){seen.add(a);const g=v=>v<<16>>16;skinPts.push([g(b[0][a])/16,g(b[1][a])/16,g(b[2][a])/16])}}id===9?chris():boy();kit()}else if(id<8)commando();
   tidy(start);item[lod]=[start,indices.length-start]
  }
 }
 h.nv+=extra[0].length;b[15]=new Uint32Array(indices);
 if(shade&&shade.length===extra[9].length)extra[9]=shade; // baked in Blender: how much of the sky each point of the armour, hats, hair and shades can see
 extra.forEach((v,i)=>{const t=new b[i].constructor(h.nv);t.set(b[i]);t.set(v,b[i].length);b[i]=t});
 return pack
}

// Cosmetic relief uses the existing skinned-part matrices. Mount coordinates
// are sampled directly on each model's side faces, in model millimetres.
function hardware(pack,shade){
 const {head:h,out:b}=pack,extra=b.map(()=>[]),idx=extra[9],mounts=[[[-11.84,29,-22],[-11.84,29,89],[-11.84,29,158],[11.84,29,-22],[11.84,29,57],[11.84,29,132]],[[-17.82,29,-22],[-17.82,29,158],[-20.02,43,57],[17.82,29,-22],[17.82,29,158],[20.02,43,57]],[[-24.78,29,-5],[-24.78,29,57],[-24.78,29,106],[24.78,29,-5],[24.78,29,158],[24.78,43,57]],[[-17.21,29,-22],[-17.21,43,57],[-17.21,43,106],[17.21,29,-22],[17.21,43,57],[17.21,43,106]],[[-16.85,29,-22],[-16.85,58,89],[-16.85,58,158],[16.85,29,-22],[17.94,43,89],[16.85,53,158]],[[-22.58,29,-22],[-20.51,29,57],[-20.51,29,106],[22.58,29,-22],[20.51,29,57],[20.51,29,106]],[[-24.41,29,57],[-24.41,29,106],[-24.41,29,158],[24.41,29,57],[24.41,29,106],[24.41,29,158]],[[-13.06,33,7],[-13.06,33,93],[13.06,33,7],[13.06,33,93]],[[-13.06,40,7],[-12.45,40,93],[13.06,40,7],[12.45,40,93]],[]];
 const dark=h.mats.length,steel=dark+1,bronze=dark+2,cut=dark+3,gun=dark+4;
 h.mats.push([.16,.172,.19,0,.36,.76,1],[.49,.51,.55,0,.23,.95,3],[.74,.51,.23,0,.29,.91,3],[.027,.03,.036,0,.84,0,0],[.20,.21,.23,0,.30,.9,3]);
 // Finishes. White and orange furniture becomes coated alloy, wood becomes carbon composite, olive becomes blued steel.
 const finish=(ids,c,rough,metal,kind)=>{for(const i of ids){const m=h.mats[i];h.mats[i]=[...c,m[3],rough,metal,kind]}};
 finish([5,37,44],[.205,.215,.235],.34,.82,1);finish([20],[.34,.36,.38],.30,.9,3);finish([32,34,35,55],[.060,.066,.075],.42,0,1);finish([36],[.36,.07,.05],.36,.3,1);
 finish([22,23,64,70],[.105,.118,.122],.40,.72,1);finish([43],[.085,.11,.155],.32,.8,1);finish([46],[.52,.34,.22],.25,1,3);
 for(const i of[4,10,14,17,19,26,27,29,31,33,38,42,45,47,48,49,53])if(h.mats[i]){const m=h.mats[i];for(let k=0;k<3;k++)m[k]=m[k]**2.4*.9;m[3]=.72} // deep colour, so it still reads as the gun's own colour when lit
 let part=0;
 // a block with cut edges, in millimetres of the model
 function slab(x0,y0,z0,x1,y1,z1,c,m){
  const lo=[x0,y0,z0],hi=[x1,y1,z1],P=(sx,sy,sz,ax)=>[sx,sy,sz].map((s,k)=>k===ax?(s>0?hi[k]:lo[k]):s>0?hi[k]-c:lo[k]+c);
  const poly=(pts,n)=>{if(dot(cross(sub(pts[1],pts[0]),sub(pts[2],pts[0])),n)>0)pts=pts.slice().reverse();const i=pts.map(p=>vert(p,n,m));for(let k=1;k+1<i.length;k++)idx.push(i[0],i[k],i[k+1])};
  for(let a=0;a<3;a++)for(const s of[1,-1]){const u=(a+1)%3,v=(a+2)%3,n=[0,0,0];n[a]=s;poly([[1,1],[-1,1],[-1,-1],[1,-1]].map(([p,q])=>{const t=[0,0,0];t[a]=s;t[u]=p;t[v]=q;return P(...t,a)}),n)}
  for(let a=0;a<3;a++)for(const p of[1,-1])for(const q of[1,-1]){const u=(a+1)%3,v=(a+2)%3,n=[0,0,0];n[u]=p*.7071;n[v]=q*.7071;const f=(s,face)=>{const t=[0,0,0];t[a]=s;t[u]=p;t[v]=q;return P(...t,face)};poly([f(1,u),f(-1,u),f(-1,v),f(1,v)],n)}
  for(const a of[1,-1])for(const b0 of[1,-1])for(const d of[1,-1])poly([0,1,2].map(k=>P(a,b0,d,k)),[a*.577,b0*.577,d*.577])
 }
 // both: the same block on the left and on the right
 const both=(x0,y0,z0,x1,y1,z1,c,m)=>{slab(x0,y0,z0,x1,y1,z1,c,m);slab(-x1,y0,z0,-x0,y1,z1,c,m)};
 // a sight rail: a bed with cross teeth
 const rail=(y,z0,z1,w,m)=>{slab(-w,y,z0,w,y+3,z1,.7,m);for(let z=z0+3;z<z1-5;z+=10)slab(-w-1.4,y+2.6,z,w+1.4,y+6,z+5.4,.8,m)};
 // a muzzle brake round the barrel: collar, three ports, crowned end
 const brake=(y,z,r,L,m)=>{const seg=L/7;for(let k=0;k<7;k++){const R=k%2?r*.80:r;band(0,y,z,0,k*seg,k?(k%2?r:r*.80):r*.7,k*seg+.01,R,m,18);band(0,y,z,0,k*seg,R,(k+1)*seg,R,m,18)}band(0,y,z,0,L,r,L+1.6,r*.62,m,18)};
 // a laser and lamp unit: body, bezel, lens
 const lampBox=(x,y,z,s,L,m)=>{slab(x-9,y-9,z,x+9,y+9,z+L,2,dark);for(const[a,b0]of[[-3.6,2.8],[3.9,-2.4]]){band(x+a,y+b0,z+L,0,-.2,4.9,2.6,4.9,steel,14);band(x+a,y+b0,z+L,0,2.6,4.9,2.6,3.6,steel,14);band(x+a,y+b0,z+L,0,2.0,3.6,2.0,0,m,14)}slab(x+s*8.6,y-4,z+6,x+s*9.8,y+4,z+L-6,.4,m)};
 const LOOK=[
  ()=>{rail(70,300,452,9,dark);both(19.5,30,190,25,46,430,1.6,dark);both(24.6,36.5,205,26.2,39.5,418,.6,10);brake(50.5,548,15,44,gun);lampBox(-27,56,330,-1,52,10);slab(-12,-52,268,12,-20,300,4,dark);slab(-10,-34,292,10,-19,345,3,dark);both(16.6,-30,-20,18,-10,60,.6,dark)},
  ()=>{both(20.4,28,150,25.5,60,330,1.8,dark);both(25,42,165,26.6,45,318,.6,19);brake(44.5,352,17,48,gun);rail(97,-40,20,9,dark);both(10.4,-150,92,11.6,-120,122,.5,dark)},
  ()=>{both(25.5,28,280,31,56,470,1.8,dark);both(30.6,40,296,32.2,43.4,456,.6,26);brake(44,618,18,62,gun);slab(-15,-14,300,15,4,452,3,dark);for(let k=0;k<5;k++)both(20,60+k*0,300+k*32,24,66,318+k*32,1,steel);lampBox(35,20,360,1,56,26)},
  ()=>{both(23,34,190,28.5,60,520,2,dark);both(28.1,45.4,210,29.7,48.6,505,.6,29);brake(53.5,786,17.5,72,gun);both(9,30,540,12.5,33,700,.8,dark);slab(-14,-48,-230,14,-34,-150,2,dark);slab(-9,20,530,9,31,556,2,dark)},
  ()=>{both(23.2,-2,300,27.4,40,448,2,dark);both(27,16,316,28.6,19.4,434,.6,33);rail(66,-30,190,8.6,dark);band(0,48,470,0,0,16,1,18.5,steel,20);for(let k=0;k<6;k++){band(0,48,472+k*20,0,0,18.5,11,18.5,dark,20);band(0,48,472+k*20,0,11,18.5,12,15.6,dark,20)}brake(48,592,18,40,gun);both(17.2,-46,-250,19.4,46,-70,2,dark);both(19,-6,-230,20.2,-2,-90,.5,33)},
  ()=>{both(21.6,-34,-240,25.6,30,-60,2.4,dark);both(25.2,-4,-222,26.8,0,-80,.6,38);both(21,26,120,25.5,52,250,1.8,dark);brake(41,424,16,46,gun);lampBox(28,40,205,1,46,38)},
  ()=>{both(24,-24,-200,28,34,-40,2.4,dark);both(27.6,4,-184,29.2,8.4,-60,.6,47);for(let k=0;k<6;k++)both(18,2,240+k*66,27,56,258+k*66,3,dark);both(26.6,26,250,28,30,620,.6,45);slab(-13,-30,300,13,-15,352,3,dark)},
  ()=>{both(13.4,4,60,16.6,24,138,1.4,dark);both(16.2,12,70,17.4,14.6,130,.5,10);slab(-12.6,24,156,12.6,46.6,182,2.6,gun);for(const z of[161,171])both(8,30,z,13.2,43,z+5,.6,cut);lampBox(0,-7,98,1,34,10)},
  ()=>{both(13.4,4,60,16.6,24,120,1.4,dark);both(16.2,12,66,17.4,14.6,114,.5,19);slab(-12.6,24,180,12.6,46.6,206,2.6,gun);for(const z of[185,195])both(8,30,z,13.2,43,z+5,.6,cut);both(12,-138,-62,13.6,-104,-40,.6,19)},
  ()=>{for(const z of[-300,-120,60,230]){band(0,52,z,0,0,46,2,52,dark,28);band(0,52,z,0,2,52,26,52,dark,28);band(0,52,z,0,26,52,28,46,dark,28)}for(const z of[-108,72])band(0,52,z,0,-1,52.8,3,52.8,26,28);both(44,18,-80,56,86,40,4,dark);both(55.4,48,-66,57,52,28,.6,26);rail(98,-60,140,10,dark);slab(-20,-46,190,20,2,250,5,dark)}
 ];
 function vert(p,n,m){
  const [x,y,z]=n,k=127/(abs(x)+abs(y)+abs(z)||1),nx=z<0?(127-abs(y*k))*(x<0?-1:1):x*k,ny=z<0?(127-abs(x*k))*(y<0?-1:1):y*k;
  const id=h.nv+extra[0].length;
  const data=[p[0]*8.192,p[1]*8.192,p[2]*8.192,nx,ny,65535,65535,m,part];
  for(let i=0;i<data.length;i++)extra[i].push(Math.round(data[i]));return id
 }
 // Revolve one bevel profile segment about a side pin or an optical axis.
 function band(x,y,z,side,t0,r0,t1,r1,m,count=16,flute=0){
  const dr=r1-r0,dt=t1-t0;
  let a,b;
  for(let i=0;i<=count;i++){
   const u=i*TAU/count,c=cos(u),s=sin(u),groove=i%2?flute:0;
   const slope=(i%2?1:-1)*flute*.8,cr=c-s*slope,sr=s+c*slope;
   const n=side?[-side*dr,dt*cr,dt*sr]:[dt*cr,dt*sr,-dr];
   const point=(t,r)=>side?[x+t*side,y+r*c,z+r*s]:[x+(r+groove)*c,y+(r+groove)*s,z+t];
   const d=vert(point(t0,r0),n,m),e=vert(point(t1,r1),n,m);
   if(i)idx.push(a,b,d,d,b,e);a=d;b=e
  }
 }
 // ---- fasteners. The sides of every gun are measured first, then screws, nuts and pins go where the metal really is flat.
 function hexagon(x,y,z,s,t0,t1,r,c,m,turn){ // a six-sided nut or bolt head with flat faces and a cut rim
  const at=(k,q,t)=>{const a=turn+k*TAU/6;return[x+t*s,y+q*cos(a),z+q*sin(a)]},face=(P,n)=>{const v=P.map(p=>vert(p,n,m));for(let k=1;k+1<v.length;k++)s>0?idx.push(v[0],v[k],v[k+1]):idx.push(v[0],v[k+1],v[k])};
  for(let k=0;k<6;k++){const a=turn+(k+.5)*TAU/6,n=[0,cos(a),sin(a)];face([at(k,r,t0),at(k+1,r,t0),at(k+1,r,t1-c),at(k,r,t1-c)],n);face([at(k,r,t1-c),at(k+1,r,t1-c),at(k+1,r-c,t1),at(k,r-c,t1)],nrm([s,n[1],n[2]]))}
  face([0,1,2,3,4,5].map(k=>at(k,r-c,t1)),[s,0,0])
 }
 function flats(model,want,s,extraFrom){ // depth of the side in 2 mm cells
  const n=512,D=new Float32Array(n*n).fill(-1e9),w=v=>(v<<16>>16)/8.192,tri=(p,q,o)=>{
   if(Math.max(p[0]*s,q[0]*s,o[0]*s)<=0)return;const y0=Math.max(0,Math.ceil((Math.min(p[1],q[1],o[1])+256)/2)),y1=Math.min(n-1,(Math.max(p[1],q[1],o[1])+256)/2|0),z0=Math.max(0,Math.ceil((Math.min(p[2],q[2],o[2])+400)/2)),z1=Math.min(n-1,(Math.max(p[2],q[2],o[2])+400)/2|0);
   const d=(q[1]-p[1])*(o[2]-p[2])-(o[1]-p[1])*(q[2]-p[2]);if(abs(d)<1e-6)return;
   for(let y=y0;y<=y1;y++)for(let z=z0;z<=z1;z++){const Y=y*2-256-p[1],Z=z*2-400-p[2],u=(Y*(o[2]-p[2])-Z*(o[1]-p[1]))/d,v=(Z*(q[1]-p[1])-Y*(q[2]-p[2]))/d;if(u<-.001||v<-.001||u+v>1.001)continue;const x=(p[0]+u*(q[0]-p[0])+v*(o[0]-p[0]))*s;if(x>D[y*n+z])D[y*n+z]=x}};
  const own=i=>i<h.nv?[w(b[0][i]),w(b[1][i]),w(b[2][i])]:[extra[0][i-h.nv]/8.192,extra[1][i-h.nv]/8.192,extra[2][i-h.nv]/8.192];
  for(const p of model.p)for(let k=p[1];k<p[1]+p[2];k+=3)tri(own(b[9][k]),own(b[9][k+1]),own(b[9][k+2]));
  for(let k=extraFrom;k<idx.length;k+=3)tri(own(idx[k]),own(idx[k+1]),own(idx[k+2]));
  const even=(y,z,R)=>{const c=D[y*n+z];if(c<2)return false;for(let a=-R;a<=R;a++)for(let e=-R;e<=R;e++)if(a*a+e*e<=R*R+.5&&abs((D[(y+a)*n+z+e]??-1e9)-c)>.35)return false;return true};
  const L=[];for(let y=8;y<n-8;y+=1)for(let z=8;z<n-8;z+=1)if(even(y,z,3)&&!(abs(z*2-400-(model.gun===9?9:25))<48&&abs(y*2-256-(model.gun===9?52:43))<15))L.push([even(y,z,6)?1:0,((y*73856093^z*19349663)>>>0)%997/997,y,z]);
  L.sort((p,q)=>p[0]-q[0]||p[1]-q[1]);const out=[];for(const[,,y,z]of L){if(out.length>=want)break;if(out.every(o=>hypot(o[1]-(y*2-256),o[2]-(z*2-400))>21))out.push([D[y*n+z],y*2-256,z*2-400])}return out
 }
 function fasten(model,i,from){
  const small=i===7||i===8;for(const s of[1,-1]){let k=i*3+(s>0?0:1);for(const[x0,y,z]of flats(model,small?0:22,s,from)){
   const x=x0*s,a=k*1.7;switch(k++%5){
    case 0:band(x,y,z,s,-.1,4.6,.45,4.6,dark,16);band(x,y,z,s,.45,4.6,.45,2.6,steel,16);hexagon(x,y,z,s,.4,3.0,3.5,.55,steel,a);band(x,y,z,s,3.0,1.7,3.7,1.35,cut,10);band(x,y,z,s,3.7,1.35,3.7,0,bronze,10);break; // nut on its washer, the stud showing
    case 1:case 3:{const R=k%2?3.5:2.9;band(x,y,z,s,-.1,R*1.16,.12,R*1.10,cut,16);band(x,y,z,s,.12,R,1.15,R*.94,steel,18);band(x,y,z,s,1.15,R*.94,1.55,R*.70,steel,18);band(x,y,z,s,1.55,R*.70,1.55,R*.52,dark,18);band(x,y,z,s,1.55,R*.52,.5,R*.50,cut,6);band(x,y,z,s,.5,R*.50,.5,0,cut,6);break} // cap screw, hexagon socket
    case 2:band(x,y,z,s,-.1,2.7,.1,2.6,cut,14);band(x,y,z,s,.1,2.2,.65,2.0,bronze,14);band(x,y,z,s,.65,2.0,.9,0,bronze,14);break; // a drift pin, rounded end
    case 4:{band(x,y,z,s,-.1,3.7,.5,3.5,steel,18);band(x,y,z,s,.5,3.5,.95,2.9,steel,18);band(x,y,z,s,.95,2.9,.95,0,steel,18);const u=cos(a),v=sin(a),q=(p,t)=>[x+s*1.02,y+p*u*2.7-t*v*.42,z+p*v*2.7+t*u*.42],f=[q(-1,-1),q(1,-1),q(1,1),q(-1,1)].map(p=>vert(p,[s,0,0],cut));for(const o of[[0,1,2],[0,2,3],[0,2,1],[0,3,2]])idx.push(...o.map(e=>f[e]))} // slotted screw
   }}}
 }
 for(const [i,name] of NAMES.entries()){
  const model=h.mesh.find(o=>o.n===name),base=b[9].length+idx.length;
  model.gun=i;part=i===7||i===8?2:0;
  if(name==='atlas'){
   // The carry handle is a separate island in the receiver mesh. Give it
   // the unused seventh transform so it can fold without another draw.
   const [,first,n]=model.p.find(([slot])=>slot===0);
   const handle=j=>b[1][j]>76*8.192&&b[1][j]<121*8.192&&b[2][j]>95*8.192&&b[2][j]<275*8.192;
   for(let k=first;k<first+n;k+=3){
    const a=b[9][k],d=b[9][k+1],e=b[9][k+2];
    if(handle(a)||handle(d)||handle(e))b[8][a]=b[8][d]=b[8][e]=7
   }
  }
  for(const [x,y,z] of mounts[i]){
   const s=Math.sign(x),r=i===7||i===8?2.48:3.35;
   const ring=(...args)=>band(x,y,z,s,...args);
   ring(-.18,r*1.12,.32,r,cut,12);
   ring(.32,r,.74,r*.83,steel,12);
   ring(.74,r*.83,.86,r*.52,dark,12);
   ring(.86,r*.54,.39,r*.38,steel,6);
   ring(.39,r*.38,.39,0,cut,6)
  }
  if(model.a.scope){
   const y=model.a.eye[1]*1000,z=model.a.eye[2]*1000+45,r=model.a.scope*1000/.75;
   const ring=(...args)=>band(0,y,z,0,...args);
   ring(-.8,r*.79,-.8,r*.88,dark,48);
   ring(-.8,r*.88,-.36,r*.95,steel,48);
   ring(-.36,r*.95,3,r,cut,48);
   ring(4.4,r-.25,5,r+.28,steel,48);
   ring(5,r+.28,6.4,r+.28,bronze,48);
   ring(6.4,r+.28,7,r-.03,dark,48);
   const end=i===5?14.4:i===6?19:25;
   ring(7,r-.05,7.65,r+.4,dark,96,.54);
   ring(7.65,r+.4,end,r+.4,dark,96,.54);
   ring(end,r+.4,end+.7,r,steel,96,.54)
  }
  LOOK[i]();fasten(model,i,base-b[9].length);
  if(i===9)for(const z of [-151,123]){
   band(0,52,z,0,0,37.8,1.4,40.3,dark,40);
   band(0,52,z,0,1.4,40.3,4,40.3,steel,40);
   band(0,52,z,0,4,40.3,5,38,dark,40)
  }
  const count=b[9].length+idx.length-base;
  if(count)model.p.push([part,base,count,count,count])
 }
 // checked in Blender: every added face wound the same way as the rest of the gun
 {const E=extra,o=i=>{const x=(E[3][i]<<24>>24)/127,y=(E[4][i]<<24>>24)/127,z=1-abs(x)-abs(y);return z<0?[(1-abs(y))*(x<0?-1:1),(1-abs(x))*(y<0?-1:1),z]:[x,y,z]},I=extra[9],V0=h.nv,P=i=>[E[0][i],E[1][i],E[2][i]];
  for(let k=0;k<I.length;k+=3){const a=I[k]-V0,b=I[k+1]-V0,c=I[k+2]-V0,A=P(a),n=cross(sub(P(b),A),sub(P(c),A));if(dot(n,o(a))+dot(n,o(b))+dot(n,o(c))>0){const t=I[k+1];I[k+1]=I[k+2];I[k+2]=t}}}
 if(shade&&shade.length===extra[5].length)extra[5]=Array.from(shade,v=>v*257); // baked in Blender
 h.nv+=extra[0].length;
 for(let i=0;i<10;i++){const a=new b[i].constructor(b[i].length+extra[i].length);a.set(b[i]);a.set(extra[i],b[i].length);b[i]=a}
 return pack
}
// One filtered atlas for directional brushing, scratches and oil variation.
// Grain follows local part coordinates through slide travel and magazine changes.
function finishMap(){
 const n=512,N=n*n,a=new Uint8Array(N*4),d=new Float32Array(N);
 let state=907;const rn=()=>((state=Math.imul(state,1664525)+1013904223|0)>>>0)/4294967296;
 for(let k=0;k<1250;k++){
  const x=rn()*n,y=rn()*n,l=3+rn()**3*85,angle=(rn()-.5)*(rn()<.83?.23:1.85),h=rn()**3;
  for(let j=0;j<l;j++){
   const at=((y+sin(angle)*j+n|0)&511)*n+((x+cos(angle)*j+n|0)&511);
   d[at]=max(d[at],h*sin(PI*j/l))
  }
 }
 const oil=tile(n,5,5,707);
 for(let y=0;y<n;y++){
  let v=rn(),w=rn();
  for(let x=0;x<n;x++){
   const i=y*n+x;w=.95*w+.05*rn();
   a[4*i]=255*clamp(.5+(v-.5)*.54+(w-.5)*1.6+(rn()-.5)*.34,0,1);
   a[4*i+1]=255*d[i];a[4*i+2]=255*oil[i];a[4*i+3]=255*rn()
  }
 }
 return V.tex({w:n,h:n,data:a,mip:true,wrap:gl.REPEAT,aniso:4})
}
function makerMap(){
 const c=document.createElement('canvas');c.width=512;c.height=1280;
 const ctx=c.getContext('2d',{alpha:false});ctx.fillStyle='black';ctx.fillRect(0,0,512,1280);
 const codes=['VX–4','VOLT–9','ATLAS 80','M7','B–12','RIFT 3','ION','T–45','CYCLONE','COMET X'];
 codes.forEach((name,i)=>{
  const y=i*128;ctx.save();ctx.translate(28,y+21);ctx.fillStyle='white';
  for(let j=0;j<3;j++){ctx.beginPath();ctx.moveTo(0,j*24);ctx.lineTo(30,10+j*24);ctx.lineTo(60,j*24);ctx.lineTo(60,12+j*24);ctx.lineTo(30,22+j*24);ctx.lineTo(0,12+j*24);ctx.fill()}
  ctx.font='bold 64px Ops,sans-serif';ctx.fillText(name,88,53,356);
  ctx.font='bold 21px monospace';ctx.fillText('HC   /   '+String(i+1).padStart(2,'0')+'     •     SPRINGFIELD',90,82,348);
  ctx.restore()
 });
 return V.tex({src:c,mip:true,aniso:4})
}

let raw=null;
// art/shade.bin, made by map-builder/shade.py: figures, then guns, one byte for each point added at load time
function shades(d){if(!d)return[];const v=new DataView(d.buffer,d.byteOffset),a=v.getUint32(4,true)-v.getUint32(0,true),b=v.getUint32(12,true)-v.getUint32(8,true);return[d.subarray(16,16+a),d.subarray(16+a,16+a+b)]}
async function load(){const[a,b,c,d,e,f,c2,d2,e2,f2,heads,chrisHead,shade]=await Promise.all([Load.pack('art/gear.bin'),Load.image('art/gear.webp'),Load.pack('art/crew.bin'),Load.image('art/crew_c.webp'),Load.image('art/crew_n.webp'),Load.image('art/crew_m.webp'),Load.pack('art/foes.bin'),Load.image('art/foes_c.webp'),Load.image('art/foes_n.webp'),Load.image('art/foes_m.webp'),Load.image('art/portraits.webp'),Load.image('art/chris2.webp'),Load.file('art/shade.bin').then(Load.inflate).catch(()=>null)]);const[sc,sg]=shades(shade);raw={a:hardware(a,sg),b,c:refit(recruit(join(c,c2)),sc),d:[d,d2,heads,chrisHead],e:[e,e2],f:[f,f2]}}
// Chris wears the squad's own uniform, on a body of his own: the mesh is listed a second time, under number 9.
function recruit(pack){const m=pack.head.mesh,g=m.find(o=>o.w===0);m.splice(m.indexOf(g)+1,0,{...g,w:9});return pack}
// two character files become one: later vertices, indices and layers move up
function join(a,b){const nv=a.head.nv,ni=a.out[15].length,L=6,out=a.out.map((x,i)=>{const y=b.out[i],z=new x.constructor(x.length+y.length);z.set(x);if(i===15)for(let k=0;k<y.length;k++)z[x.length+k]=y[k]+nv;else z.set(y,x.length);return z});return{head:{nv:nv+b.head.nv,mesh:a.head.mesh.concat(b.head.mesh.map(m=>({...m,layer:m.layer+L,m:[m.m[0]+ni,m.m[1]],far:[m.far[0]+ni,m.far[1]]}))),joints:a.head.joints},out}}
function layers(ims,srgb,half){const n0=ims[0].naturalWidth,S=[];for(const im of ims)for(let i=0;i<(im.naturalHeight/im.naturalWidth|0);i++)S.push([im,i,im.naturalWidth]);const L=S.length,n=half?n0>>1:n0,t=gl.createTexture();gl.activeTexture(gl.TEXTURE15);gl.bindTexture(gl.TEXTURE_2D_ARRAY,t);gl.texStorage3D(gl.TEXTURE_2D_ARRAY,(Math.log2(n)|0)+1,srgb?gl.SRGB8_ALPHA8:gl.RGBA8,n,n,L);const c=document.createElement('canvas');c.width=c.height=n;const x=c.getContext('2d',{alpha:false,willReadFrequently:true});/* handed over as plain pixels: WebKit trips over a canvas that shows a whole picture one to one */for(let i=0;i<L;i++){x.drawImage(S[i][0],0,S[i][1]*S[i][2],S[i][2],S[i][2],0,0,n,n);gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,i,n,n,1,gl.RGBA,gl.UNSIGNED_BYTE,x.getImageData(0,0,n,n).data)}gl.generateMipmap(gl.TEXTURE_2D_ARRAY);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);if(V.A.aniso)gl.texParameterf(gl.TEXTURE_2D_ARRAY,V.A.aniso.TEXTURE_MAX_ANISOTROPY_EXT,min(4,V.A.anisoMax));return t}
function setup(){
 gl=V.gl;G={};
 {const{head:h,out:b}=raw.a,n=h.nv,buf=new ArrayBuffer(n*16),i16=new Int16Array(buf),u16=new Uint16Array(buf),i8=new Int8Array(buf),u8=new Uint8Array(buf);
 for(let i=0;i<n;i++){const o=i*8;i16[o]=b[0][i];i16[o+1]=b[1][i];i16[o+2]=b[2][i];i8[i*16+6]=b[3][i];i8[i*16+7]=b[4][i];u16[o+4]=b[5][i];u16[o+5]=b[6][i];u8[i*16+12]=b[7][i];u8[i*16+13]=b[8][i]}
 G.vao=gl.createVertexArray();gl.bindVertexArray(G.vao);G.vb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,G.vb);gl.bufferData(gl.ARRAY_BUFFER,buf,gl.STATIC_DRAW);G.ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,G.ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,b[9],gl.STATIC_DRAW);
 for(const[l,s,t,nm,o]of[[0,3,gl.SHORT,false,0],[1,2,gl.BYTE,true,6],[2,2,gl.UNSIGNED_SHORT,true,8],[3,2,gl.UNSIGNED_BYTE,false,12]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,s,t,nm,16,o)}gl.bindVertexArray(null);
 gear={};for(const m of h.mesh)gear[m.n]=m;const mt=new Uint8Array(128*2*4);h.mats.forEach((m,i)=>{for(let k=0;k<3;k++)mt[i*4+k]=clamp(m[k],0,1)*255;mt[i*4+3]=255;const o=(128+i)*4;mt[o]=m[4]*255;mt[o+1]=m[5]*255;mt[o+2]=m[3]*255;mt[o+3]=m[6]*50});G.mat=V.tex({w:128,h:2,data:mt,min:gl.NEAREST,mag:gl.NEAREST});
 G.gear=V.tex({src:raw.b,f:[gl.R8,gl.RED,gl.UNSIGNED_BYTE],mip:true,aniso:2})}
 {const{head:h,out:b}=raw.c,n=h.nv,buf=new ArrayBuffer(n*20),i16=new Int16Array(buf),u16=new Uint16Array(buf),i8=new Int8Array(buf),u8=new Uint8Array(buf);
 for(let i=0;i<n;i++){const o=i*10,k=i*20;i16[o]=b[0][i];i16[o+1]=b[1][i];i16[o+2]=b[2][i];i8[k+6]=b[3][i];i8[k+7]=b[4][i];u16[o+4]=b[5][i];u16[o+5]=b[6][i];for(let e=0;e<4;e++){u8[k+12+e]=b[7+e][i];u8[k+16+e]=b[11+e][i]}}
 const vb=gl.createBuffer(),ib=gl.createBuffer();gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,buf,gl.STATIC_DRAW);
 const mk=col=>{const v=gl.createVertexArray();gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);for(const[l,s,t,nm,o]of[[0,3,gl.SHORT,false,0],[1,2,gl.BYTE,true,6],col?[2,4,gl.UNSIGNED_BYTE,true,8]:[2,2,gl.UNSIGNED_SHORT,true,8],[4,4,gl.UNSIGNED_BYTE,false,12],[5,4,gl.UNSIGNED_BYTE,true,16]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,s,t,nm,20,o)}return v};
 G.skin=mk(false);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,b[15],gl.STATIC_DRAW);G.skinFar=mk(true);gl.bindVertexArray(null);crew={};for(const m of h.mesh)crew[m.w]=m;crew.J=h.joints;const half=V.A.tier<1;G.cc=layers(raw.d,true,half);G.cn=layers(raw.e,false,half);G.cm=layers(raw.f,false,half);rest()}
 {const n2=256,h1=tile(n2,40,3,4),h2=tile(n2,7,4,9),d=new Uint8Array(n2*n2*4),sc=tile(n2,26,3,21);for(let y=0;y<n2;y++)for(let x=0;x<n2;x++){const i=y*n2+x,e=(a,b2)=>h1[((b2+n2)%n2)*n2+(a+n2)%n2];d[i*4]=clamp(.5+(e(x-1,y)-e(x+1,y))*1.6,0,1)*255;d[i*4+1]=clamp(.5+(e(x,y-1)-e(x,y+1))*1.6,0,1)*255;d[i*4+2]=clamp(h2[i]*1.6-.3,0,1)*255;d[i*4+3]=clamp((sc[i]*.65+h2[i]*.5)*1.9-.6,0,1)*255}G.grain=V.tex({w:n2,h:n2,data:d,wrap:gl.REPEAT,mip:true})}
 G.finish=finishMap();G.marks=makerMap();
 G.quad=gl.createVertexArray()
}
function tile(n,f,oct,seed){return V.noiseField(n,f,oct,seed,true,.55)}
function programs(api,U){U.gear=api.prog(gearVS,gearFS,{},'gear');U.gearDepth=api.prog(rigidDepthVS,'void main(){}',{},'gearDepth');U.skin=api.prog(skinVS,skinFS,{},'skin');U.far=api.prog(farVS,farFS,{},'far');U.skinDepth=api.prog(skinDepthVS,'void main(){}',{},'skinDepth');U.ghost=api.prog(farVS,ghostFS,{},'ghost');U.ret=api.prog(retVS,retFS,{},'ret')}
Object.assign(V.SLOT,{uLocalRay:9,uFinish:14,uMarks:15,uMat:11,uGear:12,uGrain:13,uCC:9,uCN:10,uCM:14});
hooks.init.push({load,setup,programs});
// ------------------------------------------------------------------ drawing rigid gear
const prb=new Float32Array(7),pm=new Float32Array(128),partMatrix=new Float32Array(16);
function light(q,x,y,z){V.probe(x,y,z,prb);gl.uniform3f(q.uAmb,prb[0],prb[1],prb[2]);gl.uniform3f(q.uAmbD,prb[3],prb[4],prb[5])}
function begin(vp){const q=V.use(V.U.p.gear);if(q.uLocalRay)V.bind(9,V.U.nearMap||V.U.wet);V.bind(11,G.mat);V.bind(12,G.gear);V.bind(14,G.finish);V.bind(15,G.marks);V.bind(13,G.grain);gl.uniformMatrix4fv(q.uVP,false,vp);gl.uniform4f(q.uTint,0,0,0,0);gl.uniform1f(q.uFade,1);gl.uniform1f(q.uGlow,1);gl.uniform3f(q.uHole,0,0,0);gl.bindVertexArray(G.vao);return q}
// o: far (use the light model), parts {k: matrix, or null to hide}
// is this model in the picture (or, with B, in a light's beam; or with shade, near enough for its shadow to be)?
function inView(c,name,w,o={}){const m=gear[name];if(!m?.lo)return true;const a=m.lo,b=m.hi,k=Math.max(hypot(w[0],w[1],w[2]),hypot(w[4],w[5],w[6]),hypot(w[8],w[9],w[10])),q=at(w,[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2]),R=hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])*.5*k*1.2+.05;return o.B?V.ball(o.B,q[0],q[1],q[2],R,16):o.shade?V.shadeSeen(q[0],q[1],q[2],R):V.sees(c,q[0],q[1],q[2],R)}
function draw(q,name,world,o={}){const m=gear[name];if(!m)return;const L=o.far&&m.l?m.l:m.p;if(q.uFar)gl.uniform1f(q.uFar,o.far&&m.l?1:0);
 if(q.uGun)gl.uniform1f(q.uGun,m.gun??-1);for(let k=0;k<8;k++)pm.set(o.parts&&o.parts[k]?mul(world,o.parts[k],partMatrix):world,k*16);gl.uniformMatrix4fv(q.uPart,false,pm);
 for(const[k,s,all,mid]of L){if(o.only!==undefined&&k!==o.only||o.parts&&o.parts[k]===null)continue;const n=mid!==undefined&&V.tier<1?mid:all;gl.drawElements(gl.TRIANGLES,n,gl.UNSIGNED_INT,s*4);V.stats.draws++;V.stats.tris+=n/3}}
// ------------------------------------------------------------------ skeleton
const B={PEL:0,SPI:1,CHE:2,NEC:3,HEA:4,CLR:5,UAR:6,FOR:7,HAR:8,CLL:9,UAL:10,FOL:11,HAL:12,THR:13,SHR:14,FTR:15,THL:16,SHL:17,FTL:18,CP1:19,CP2:20};
const WG=[.0225,-.053,-.09],FG=[.30,-.28,-.91],UG=[0,.94,.34],WL=[-.018,-.031,-.064],FL=[-.38,-.40,-.835],UL=[0,.1,1];
const R0={}; // rest frames
function frame(d,pole){const L=-1/(sqrt(d[0]*d[0]+d[1]*d[1]+d[2]*d[2])||1),y0=d[0]*L,y1=d[1]*L,y2=d[2]*L,k=pole[0]*y0+pole[1]*y1+pole[2]*y2;let a=pole[0]-y0*k,b=pole[1]-y1*k,c=pole[2]-y2*k,l=sqrt(a*a+b*b+c*c);if(l<1e-5){a=b=0;c=l=1}a/=l;b/=l;c/=l;return[[y1*c-y2*b,y2*a-y0*c,y0*b-y1*a],[y0,y1,y2],[a,b,c]]}
const compose=(a,b)=>{ // a * transpose(b), both as three axes; returns 3 rows
 const A=a[0],B1=a[1],C=a[2],p=b[0],q=b[1],s=b[2];return[[A[0]*p[0]+B1[0]*q[0]+C[0]*s[0],A[0]*p[1]+B1[0]*q[1]+C[0]*s[1],A[0]*p[2]+B1[0]*q[2]+C[0]*s[2]],[A[1]*p[0]+B1[1]*q[0]+C[1]*s[0],A[1]*p[1]+B1[1]*q[1]+C[1]*s[1],A[1]*p[2]+B1[1]*q[2]+C[1]*s[2]],[A[2]*p[0]+B1[2]*q[0]+C[2]*s[0],A[2]*p[1]+B1[2]*q[1]+C[2]*s[1],A[2]*p[2]+B1[2]*q[2]+C[2]*s[2]]]};
function handRest(wg,fg,ug,wr,fr,ur){const a=nrm(fg),b=nrm(add(ug,a,-dot(ug,a))),c=cross(a,b),p=nrm(fr),q=nrm(add(ur,p,-dot(ur,p))),s=cross(p,q),e=k=>[p[0]*a[k]+q[0]*b[k]+s[0]*c[k],p[1]*a[k]+q[1]*b[k]+s[1]*c[k],p[2]*a[k]+q[2]*b[k]+s[2]*c[k]];return[e(0),e(1),e(2)]}
function rest(){const J=R0.J=crew.J[0];for(const s of['R','L']){const k=s==='R'?0:4,S=J[B.UAR+k],E=J[B.FOR+k],W=J[B.HAR+k],m=lerp3(S,W,.5),pole=sub(E,m);R0['U'+s]=frame(sub(E,S),pole);R0['F'+s]=frame(sub(W,E),pole);const h=s==='R'?0:3,H=J[B.THR+h],K=J[B.SHR+h],A=J[B.FTR+h];R0['T'+s]=frame(sub(K,H),[0,0,1]);R0['S'+s]=frame(sub(A,K),[0,0,1])}
 R0.HR=handRest(WG,FG,UG,J[B.HAR],sub(J[B.FOR],J[B.HAR]),[.15,.35,.94]);R0.HL=handRest(WL,FL,UL,J[B.HAL],sub(J[B.FOL],J[B.HAL]),[-.15,.35,.94]);R0.arm=len(sub(J[B.FOR],J[B.UAR]));R0.fore=len(sub(J[B.HAR],J[B.FOR]));R0.th=len(sub(J[B.SHR],J[B.THR]));R0.sh=len(sub(J[B.FTR],J[B.SHR]))}
const rot3=(a,b,c)=>{const m=euler(0,0,0,a,b,c);return[[m[0],m[4],m[8]],[m[1],m[5],m[9]],[m[2],m[6],m[10]]]},mr=(R,v)=>[R[0][0]*v[0]+R[0][1]*v[1]+R[0][2]*v[2],R[1][0]*v[0]+R[1][1]*v[1]+R[1][2]*v[2],R[2][0]*v[0]+R[2][1]*v[1]+R[2][2]*v[2]],mm=(A,C)=>A.map(r=>[0,1,2].map(c=>r[0]*C[0][c]+r[1]*C[1][c]+r[2]*C[2][c])),mtv=(R,v)=>[R[0][0]*v[0]+R[1][0]*v[1]+R[2][0]*v[2],R[0][1]*v[0]+R[1][1]*v[1]+R[2][1]*v[2],R[0][2]*v[0]+R[1][2]*v[1]+R[2][2]*v[2]];
function setB(o,b,R,P){const J=R0.J[b],k=b*12;for(let r=0;r<3;r++){o[k+r*4]=R[r][0];o[k+r*4+1]=R[r][1];o[k+r*4+2]=R[r][2];o[k+r*4+3]=P[r]-(R[r][0]*J[0]+R[r][1]*J[1]+R[r][2]*J[2])}}
function bend(a,t,l1,l2,pole){ // two-bone reach: middle joint and the point really reached
 let d=sub(t,a),L=len(d);const M=(l1+l2)*.995;if(L>M){t=add(a,d,M/L);d=sub(t,a);L=M}L=max(L,abs(l1-l2)+.02);const u=nrm(d),c=(l1*l1+L*L-l2*l2)/(2*L),h=sqrt(max(0,l1*l1-c*c));let p=add(pole,u,-dot(pole,u));p=nrm(len(p)<1e-4?[0,0,1]:p);return{m:add(add(a,u,c),p,h),t,p}}
// ------------------------------------------------------------------ per-player animation state
const st=Array.from({length:16},(_,id)=>({id,ph:id*1.7,v:0,vx:0,vz:0,fy:0,px:0,pz:0,seen:false,B:new Float32Array(63*4),gun:M4(),gun2:null,kz:0,kzv:0,kp:0,kpv:0,kr:0,krv:0,since:9,shot:0,wi:-1,old:-1,sw:0,sx:0,sy:0,la:0,lp:0,land:0,landV:0,run:0,slide:0,crouch:0,fl:0,flA:0,hits:[],rag:null,step:0,air:0,throwT:0,melee:0,cape:[0,0,0,0],P:{},mis:0,bolt:0,side:0}));
const reset=()=>{
 for(const s of st)Object.assign(s,{seen:false,rag:null,P:{},hits:[],gun2:null,parts:null,vx:0,vz:0,
  kz:0,kzv:0,kp:0,kpv:0,kr:0,krv:0,land:0,landV:0,air:0,wasAir:0,run:0,slide:0,fl:0,throwT:0,sw:0,side:0,since:9,wi:-1,mis:0});
 for(const f of fpv)Object.assign(f,{t:-1,camera:null,m:null,sx:0,sy:0,bob:0,run:0});
};
// weapon handling: kick back (m), nose rise, roll; hip place; place when seen from outside [x,y,z,chest turn]
const HOLD=[
 {k:[1.0,.75,.5],hip:[.112,-.150,.270],tp:[.085,-.165,.215,.55],travel:.046,side:0},{k:[.75,.6,.6],hip:[.112,-.142,.300],tp:[.07,-.16,.27,.42],travel:.03,side:0},{k:[1.25,.8,.6],hip:[.128,-.176,.285],tp:[.11,-.205,.21,.6],travel:.046,side:0},
 {k:[2.6,2.6,.8],hip:[.108,-.158,.262],tp:[.085,-.17,.2,.6],travel:.078,side:0},{k:[2.5,2.8,1],hip:[.114,-.146,.270],tp:[.085,-.165,.21,.58],travel:.0,side:0},{k:[1.0,.72,.5],hip:[.110,-.146,.320],tp:[.075,-.155,.29,.35],travel:.046,side:0},
 {k:[2.1,1.9,.6],hip:[.118,-.156,.268],tp:[.09,-.17,.215,.58],travel:0,side:0},{k:[1.1,2.9,.9],hip:[.088,-.128,.395],tp:[.02,-.135,.43,.06],travel:.036,side:0},{k:[.8,1.7,1.1],hip:[.150,-.140,.400],tp:[.105,-.165,.40,.0],travel:.03,side:0},{k:[2.8,2.2,1],hip:[.172,-.148,.315],tp:[.15,-.10,.24,.15],travel:0,side:0}];
const OPTIC=[[0,0],[1,0],[1,0],[3,1],[1,1],[4,1],[5,1],[1,1],[1,1],[2,0]]; // reticle kind; second: telescope(3-5) or iron
const seen=new WeakSet();
function kickOn(s,wi,own){const k=HOLD[wi].k;s.kzv+=k[0]*1.05;s.kpv+=k[1]*1.6;s.krv+=k[2]*(Math.random()*2-1)*2.2;s.since=0;s.shot++;s.side^=1}
function spring(s,x,v,k,c,dt){let n=max(1,Math.ceil(dt/.008));const h=dt/n;while(n--){s[v]+=(-k*s[x]-c*s[v])*h;s[x]+=s[v]*h}}
let steps=null; // sound engine listens for footfalls
// moving parts of a weapon: returns {part: matrix|null}
function moving(s,wi,mag,u,ownParts){
 const H=HOLD[wi],w=arms[wi],A=gear[NAMES[wi]].a,P={},t=s.since;let b=0;
 if(H.travel){const ct=wi===7||wi===8?.1:wi===3?0:.075;if(ct)b=t<ct*.4?ease(t/(ct*.4)):t<ct?1-ease((t-ct*.4)/(ct*.6)):0;if((wi===7||wi===8)&&mag===0)b=u>=0&&u>MARK.bolt+.03?0:1;else if(mag===0&&wi!==3)b=u>=0&&u>MARK.bolt+.02?0:wi<3||wi===5?1:0}
 s.bolt=b;if(b)P[2]=T(0,0,-H.travel*b);
 if(wi===3){const q=s.cyc=t<w.delay?span(t,.26,.40)*(1-span(t,.86,.99)):0,lift=t<w.delay?bump(t,.26,.36,.90,1.0):u>=0?bump(u,.68,.74,.9,.95):0,back=t<w.delay?bump(t,.38,.52,.64,.80):u>=0?bump(u,.73,.79,.82,.88):0;s.cyc=max(q,u>=0?bump(u,.62,.68,.93,.99):0);const y=.0535,m=euler(0,y,0,0,0,-lift*1.05);P[2]=mul(m,T(0,-y,-H.travel*back));s.boltM=P[2]}
 if(wi===4){let q=t<.62?bump(t,.16,.28,.33,.46):0;if(u>=0)q=max(q,bump(u,PUMP-.05,PUMP,PUMP+.02,PUMP+.08));s.pump=q;P[3]=T(0,0,-.088*q);P[2]=T(0,0,-.052*q)}
 if(wi===2&&u>=0){const o=bump(u,.08,.17,.70,.78);const h=A.hinge;P[3]=mul(mul(T(...h),euler(0,0,0,0,-o*.95,0)),T(-h[0],-h[1],-h[2]));P[5]=P[3];P[6]=u>.2&&u<.60?null:undefined;if(P[6]===undefined)delete P[6]}
 if(wi===2&&mag<7&&u<0){P[6]=mag<2?null:P[6];if(P[6]===undefined)delete P[6]}
 P[4]=euler(0,.004,.05,0,0,0);{const pull=t<.09?1:0;const m=T(0,0,-.004*pull);P[4]=m}
 return P}
// the supporting hand over a reload; u from 0 to 1, or -1. All in weapon space. Returns {h: hand matrix, mesh, mag: matrix|null}
function support(s,wi,u,pumpZ){
 const A=gear[NAMES[wi]].a,L=A.left,hold=A.hold;let base,mesh=11;
 if(hold==='vert'){mesh=12;base=wi===1?mul(T(L[0],.004,L[2]+.0155),euler(0,0,0,0,-.30,0)):mul(T(0,.004,.2515),euler(0,0,0,0,-.22,0))}else if(hold==='cup'){mesh=13;base=T(0,0,0)}else base=T(L[0],L[1],L[2]+(pumpZ||0));
 if(u<0||wi===8)return{h:base,mesh,mag:undefined};
 if(wi===4){ // shells, one after another
  const port=euler(-.012,-.047,.112,0,-.15,.2),pouch=euler(-.20,-.36,.02,.3,.2,.5);let h=base,sh=null;for(let i=0;i<4;i++){const a=SHELLS[i]-.13,b=SHELLS[i];if(u<a)break;h=u<a+.05?blendM(i?port:base,pouch,ease((u-a)/.05)):u<b?blendM(pouch,port,ease((u-a-.05)/(b-a-.05))):u<b+.03?mul(port,T(0,.012*(u-b)/.03,.02*(u-b)/.03)):port;sh=u>a+.04&&u<b+.025?mul(h,rigidInv(port)):null}
  if(u>SHELLS[3]+.03)h=blendM(port,base,span(u,SHELLS[3]+.03,.80));return{h,mesh:11,mag:sh}}
 if(wi===9){const seat=T(-.012,-.0,.40),off=euler(-.30,-.42,.25,.6,.5,.6),h=u<.12?blendM(base,off,span(u,0,.12)):u<.2?off:u<.57?blendM(off,mul(T(0,0,.16*(1-span(u,.42,.57))),seat),span(u,.2,.42)):blendM(seat,base,span(u,.60,.82));return{h,mesh:u>.05&&u<.74?11:12,mag:u<.2?null:u<.57?mul(h,rigidInv(seat)):undefined}}
 // box and curved magazines: fingers wrapped round from the left; ion cell and pistol: pushed up from below
 const grab=wi===6?T(0,-.0405,.137):wi===7?euler(0,-.128,-.058,0,-.262,0):axes([0,0,1],[1,0,0],[0,1,0],wi===0?[-.014,-.125,.142]:wi===1?[-.0135,-.12,.11]:wi===2?[-.052,-.07,.12]:wi===3?[-.0155,-.045,.131]:[-.0145,-.10,-.122]);
 const low=mul(euler(-.10,-.40,-.12,.25,.35,.25),grab),far=mul(euler(-.05,-.24,0,.05,.12,.18),grab);let h;
 const at0=[MARK.out-.03,MARK.out,.34,.44,MARK.in];
 if(u<at0[0])h=blendM(base,grab,span(u,.03,at0[0]));else if(u<at0[1])h=grab;else if(u<at0[2])h=u<.26?blendM(grab,far,ease((u-at0[1])/(.26-at0[1]))):blendM(far,low,ease((u-.26)/.08));else if(u<at0[3])h=blendM(low,far,span(u,at0[2],at0[3]));else if(u<at0[4]){const near=mul(T(0,-.03,0),grab);h=u<.52?blendM(far,near,span(u,at0[3],.52)):blendM(near,grab,span(u,.53,at0[4]))}
 else{ // charging handle, bolt catch or cover, then back to the fore end
  const top=wi===1?euler(-.045,.052,.120,.2,0,1.25):wi===2?euler(-.01,.125,.13,0,0,3.0):wi===5?euler(-.052,.060,.080,.2,0,1.25):wi===3||wi===6||wi===7?null:euler(-.048,.010,.075,.35,.1,1.0);
  if(top)h=u<MARK.bolt?blendM(grab,top,span(u,MARK.in+.02,MARK.bolt-.03)):u<MARK.bolt+.06?mul(T(0,0,(wi===1||wi===5?-.05:0)*bump(u,MARK.bolt-.01,MARK.bolt+.02,MARK.bolt+.03,MARK.bolt+.06)),top):blendM(top,base,span(u,MARK.bolt+.07,.97));else h=blendM(grab,base,span(u,MARK.in+.02,.80))}
 const mag=u<at0[1]?undefined:u<at0[2]?mul(h,rigidInv(grab)):u<at0[4]?mul(h,rigidInv(grab)):undefined;return{h,mesh:u>.02&&u<.95?(wi===7&&u>.8?13:11):mesh,mag:u>.30&&u<.37?null:mag}}
// ------------------------------------------------------------------ outside view: pose of one operator
const LEG=['R','L'];
function solve(g,p,s,dt){
 const w=weapon(p),wi=w.i,H=HOLD[wi],J=R0.J,o=s.B,P=s.P;
 // speed measured from what is seen, so that remote players move their feet too
 const ivx=s.seen&&dt>0?(p.x-s.px)/dt:0,ivz=s.seen&&dt>0?(p.z-s.pz)/dt:0;const jump=hypot(ivx,ivz)>30;s.px=p.x;s.pz=p.z;const k=1-exp(-dt*14);if(!jump){s.vx+=(ivx-s.vx)*k;s.vz+=(ivz-s.vz)*k}else s.vx=s.vz=0;const v=hypot(s.vx,s.vz);
 const eye=p.eye,stand=clamp((eye-1.02)/.56,0,1),flat=clamp((1.02-eye)/.52,0,1);s.slide+=((p.slide>0?1:0)-s.slide)*(1-exp(-dt*13));const air=p.y-p.floor>.03?1:0;s.air+=(air-s.air)*(1-exp(-dt*12));s.run+=((p.sprint||v>5.6?1:0)*(p.slide>0?0:1)-s.run)*(1-exp(-dt*9));
 // hips follow the walk, shoulders follow the aim
 const move=v>.3?atan2(s.vx,s.vz):p.a;let rel=wrap(move-p.a);const backward=abs(rel)>1.9;if(backward)rel=wrap(rel+PI);const hipT=v>.3?clamp(rel,-.95,.95)*(.75-.25*flat):0,go=clamp(v/1.2,0,1);
 if(!s.seen){s.fy=p.a;s.seen=true}const want=p.a+hipT,dy=wrap(want-s.fy);if(v>.3||abs(dy)>.62)s.turn=1;if(abs(dy)<.06)s.turn=0;if(s.turn)s.fy=wrap(s.fy+dy*(1-exp(-dt*(v>.3?10:8))));const hipA=s.fy,twist=wrap(p.a-hipA);
 const slant=s.slide,lean=lerp(lerp(lerp(.42,.10,stand),1.10,flat),-.38,slant)+s.run*.16*(1-slant)+clamp(v/6,0,1)*.05+s.air*.10;
 const fall=s.land*.09+slant*.15,hipY=max(.15,eye-.045-.655*cos(lean)-fall);const back=(.655*sin(lean))*(.55+.27*flat),ca=cos(hipA),sa=sin(hipA);
 const ga=flat<.5?1:0,cyc=TAU/(1.12+.28*v)*v*dt;if(p.y-p.floor<=.03)s.ph+=cyc*(backward?-1:1);const bob=go*(1-flat)*(1-slant)*(.018+.010*clamp(v-4,0,2))*cos(s.ph*2+.6),sway=go*(1-flat)*.022*sin(s.ph);
 const root=[p.x-sa*back+ca*sway,p.y+hipY+bob,p.z-ca*back-sa*sway];
 // spine
 const rx=p.relax||0,idle0=(1-go)*(1-flat),kick=s.kp*.35,ay=p.pitch,cT=H.tp[3]*(1-.65*s.run)*(1-.72*rx)*(1-flat*.6)*(p.melee>0?.4:1),fl=s.fl*.35;const rP=rot3(hipA,-lean*.42,-sway*2.2),rS=rot3(hipA+twist*.4+cT*.35,-lean*.75+ay*.16,-sway*1.4),rC=rot3(p.a+cT+s.flA*fl,-lean*(1.06-.5*rx)+ay*.42+kick*.4-fl*.5+idle0*.016*sin(g.time*1.7+p.id*2),s.run*.05*sin(s.ph)),rH=rot3(p.a+s.flA*fl*.5,ay*.82-lean*.08*(1-slant)-fl*.3,0),rN=rot3(p.a+cT*.5,-lean*.5+ay*.5,0);
 const pS=add(root,mr(rP,sub(J[1],J[0]))),pC=add(pS,mr(rS,sub(J[2],J[1]))),pN=add(pC,mr(rC,sub(J[3],J[2]))),pH=add(pN,mr(rN,sub(J[4],J[3])));
 setB(o,0,rP,root);setB(o,1,rS,pS);setB(o,2,rC,pC);setB(o,3,rN,pN);setB(o,4,rH,pH);for(const b of[B.CLR,B.CLL])setB(o,b,rC,add(pC,mr(rC,sub(J[b],J[2]))));
 P.pel=root;P.che=pC;P.nec=pN;P.hea=pH;
 // legs
 const cyc2=clamp(1.12+.28*v,1.1,3.1),duty=lerp(.62,.40,clamp((v-2)/3.5,0,1)),mvx=v>.05?s.vx/v:sa,mvz=v>.05?s.vz/v:ca,dirS=backward?-1:1;
 for(let e=0;e<2;e++){const S=LEG[e],sg=e?-1:1,h=e?B.THL:B.THR,hip=add(root,mr(rP,sub(J[h],J[0])));let t=((s.ph/TAU+(e?.5:0))%1+1)%1,f,lift=0,pit=0;
  if(t<duty){const q=t/duty;f=lerp(.5,-.5,q)*duty*cyc2;pit=q>.72?-(q-.72)*2.4*go:q<.12?(.12-q)*2.2*go:0;if(s['t'+S]===0&&go>.4&&p.y-p.floor<=.03&&flat<.5&&slant<.5&&steps)steps(p,s,e,v);s['t'+S]=1}else{const q=(t-duty)/(1-duty);f=lerp(-.5,.5,ease(q))*duty*cyc2;lift=sin(q*PI)*(.055+.030*v)*(q<.5?1.15:.8);pit=lerp(-.75,.28,ease(q))*go;s['t'+S]=0}
  f*=dirS;const idle=1-go,fw=(e?.15:-.13)*lerp(1.7,1,stand)*idle,out=.118+.03*(1-stand)*idle+.03*idle;let ax=p.x+sa*fw+ca*sg*out+mvx*f*go,az=p.z+ca*fw-sa*sg*out+mvz*f*go,ay2=p.y+.098+lift*go,yaw=hipA+sg*.13*(1+idle*1.2);
  // body sits back over bent knees when low
  if(stand<1){ax-=sa*back*.35*(1-flat);az-=ca*back*.35*(1-flat);if(e===0&&idle>.5&&stand<.5&&flat<.5){pit=lerp(pit,-.85,idle);ay2+=.055*idle}}
  if(flat>0){const L=.80,sw=sin(s.ph+(e?PI:0))*.12*go,bx=root[0]-sa*(L-abs(sw))+ca*sg*(.17+max(0,sw)*.9),bz=root[2]-ca*(L-abs(sw))-sa*sg*(.17+max(0,sw)*.9);ax=lerp(ax,bx,flat);az=lerp(az,bz,flat);ay2=lerp(ay2,p.y+.105,flat);pit=lerp(pit,-1.35,flat)}
  if(slant>.01){const a=p.slideA??hipA,fx=sin(a),fz=cos(a),d=e?.80:.40;ax=lerp(ax,root[0]+fx*d+cos(a)*sg*.13,slant);az=lerp(az,root[2]+fz*d-sin(a)*sg*.13,slant);ay2=lerp(ay2,p.y+(e?.11:.12),slant);pit=lerp(pit,e?.75:.1,slant)}
  if(s.air>.01){const q=s.air*clamp((p.y-p.floor)*3,0,1);ay2=lerp(ay2,p.y+.12+(e?.10:.0)+hipY*.06,q);ax-=sa*(e?-.10:.16)*q;az-=ca*(e?-.10:.16)*q;pit=lerp(pit,-.45,q)}
  const kp=flat>.5?[sa*.1+ca*sg*1.0,-.7,ca*.1-sa*sg*1.0]:[sin(yaw+sg*.12),.12,cos(yaw+sg*.12)],r=bend(hip,[ax,ay2,az],R0.th,R0.sh,kp),pf=r.p;
  setB(o,h,compose(frame(sub(r.m,hip),pf),R0['T'+S]),hip);setB(o,h+1,compose(frame(sub(r.t,r.m),pf),R0['S'+S]),r.m);setB(o,h+2,rot3(yaw,pit,0),r.t);P['hi'+S]=hip;P['kn'+S]=r.m;P['an'+S]=r.t}
 // weapon in the hands
 const u=p.load>0?1-p.load/(p.loadTime||w.load):-1,ads=p.ads,E=[p.x,p.y+eye,p.z],q=H.tp,A=gear[NAMES[wi]].a,ey=A.eye?A.eye[1]:.1;
 let ox=lerp(q[0],A.eye?-A.eye[0]*.6+.012:.02,ads),oy=lerp(q[1],-ey-.012,ads),oz=q[2]-.02*ads,gy=0,gp=ay,gr=0;
 const rl=u>=0?bump(u,0,.12,.82,1):0,run=s.run*(1-rl);gy-=.75*run;gp-=.42*run;oy-=.05*run;ox-=.03*run;oz-=.03*run;if(rl){gp+=.22*rl;gr+=(wi===2?.2:.42)*rl;oy+=.02*rl;gy-=.16*rl;oz-=.02*rl}
 const sw=s.sw>0?sin((1-s.sw)*PI):0;gp-=sw*.9;oy-=sw*.12;if(p.melee>0){const m=1-p.melee/.51,b=bump(m,.0,.16,.2,.34),c=bump(m,.18,.36,.5,.95);gy+=b*.7-c*1.25;oz+=c*.18-b*.08;gp+=b*.3;gr+=c*.5}
 if(s.throwT>0){oy-=.05;gp-=.2}
 if(slant>.01){oy+=.02*slant}oy+=flat*.03;if(rx){const up=wi===9?.3:1;gy-=.62*rx*up;gp-=(.62+.04*sin(g.time*1.1+p.id))*rx*up;oy-=.115*rx;ox-=.02*rx;oz-=.02*rx;gr+=.10*rx}
 oz-=s.kz*.045;gp+=s.kp*.6;const cy=cos(p.a),sy=sin(p.a),cp=cos(ay),sp=sin(ay),R=[cy,0,-sy],F=[sy*cp,sp,cy*cp],U=[-sy*sp,cp,-cy*sp];
 const gp0=[0,1,2].map(i=>E[i]+R[i]*ox+U[i]*oy+F[i]*oz),gm=euler(...gp0,p.a+gy,gp,gr);if(wi===9)gm.set(euler(...gp0,p.a+gy*.4,gp,gr*.3));s.gun=gm;s.gun2=null;
 // right arm
 const PR=moving(s,wi,p.mag[p.slot],u),shR=add(pC,mr(rC,sub(J[B.UAR],J[2]))),shL=add(pC,mr(rC,sub(J[B.UAL],J[2])));s.parts=PR;let hg=gm;
 if(wi===3&&s.cyc>0){const kn=at(mul(gm,s.boltM),[.052,.024,-.02]),m2=gm.slice();const a=at(gm,[.012,-.03,.0]);m2[12]+=kn[0]-a[0];m2[13]+=kn[1]-a[1];m2[14]+=kn[2]-a[2];hg=blendM(gm,m2,s.cyc)}
 const arm=(S,sh,hm,wl,rest,k0,pole)=>{const t=at(hm,wl),r=bend(sh,t,R0.arm,R0.fore,pole);setB(o,k0,compose(frame(sub(r.m,sh),r.p),R0['U'+S]),sh);setB(o,k0+1,compose(frame(sub(r.t,r.m),r.p),R0['F'+S]),r.m);const X=[[hm[0],hm[1],hm[2]],[hm[4],hm[5],hm[6]],[hm[8],hm[9],hm[10]]];setB(o,k0+2,compose(X,rest),r.t);P['el'+S]=r.m;P['wr'+S]=r.t;P['sh'+S]=sh};
 arm('R',shR,hg,WG,R0.HR,B.UAR,add(add([0,-1,0],R,.55+run*.2),F,-.25));
 let sp2=support(s,wi,u,wi===4?-.088*(s.pump||0):0);if(wi===8){const m=euler(E[0]-R[0]*ox+U[0]*oy+F[0]*oz,E[1]-R[1]*ox+U[1]*oy+F[1]*oz,E[2]-R[2]*ox+U[2]*oy+F[2]*oz,p.a-gy*.6,gp,-gr);s.gun2=m;sp2={h:T(-.012,-.075,-.028),mag:undefined};const hm=mul(m,mul(euler(0,0,0,0,PI/2-.2,0),T(0,0,0)));arm('L',shL,mul(m,axes([0,0,1],[1,0,0],[0,1,0],[-.018,-.045,-.03])),WL,R0.HL,B.UAL,add(add([0,-1,0],R,-.6),F,-.2))}
 else{let hm=mul(gm,A.hold==='cup'?(u<0?T(-.012,-.062,-.012):sp2.h):A.hold==='vert'&&u<0?mul(T(0,-.045,wi===1?.247:.236),axes([0,0,1],[1,0,0],[0,1,0],[-.018,0,0])):sp2.h);if(s.throwT>0){const q=1-s.throwT/.5,c=span(q,.25,.6),m=euler(E[0]-R[0]*.26+F[0]*(.02+c*.42),E[1]+.02+.16*sin(min(1,q*1.4)*PI),E[2]-R[2]*.26+F[2]*(.02+c*.42),p.a,.9-1.4*c,.3);hm=blendM(hm,m,bump(q,0,.2,.7,1))}arm('L',shL,hm,WL,R0.HL,B.UAL,add(add([0,-1,0],R,-.75),F,-.1))}
 s.magM=sp2.mag;if(sp2.mag!==undefined)PR[1]=sp2.mag;if(p.mag[p.slot]===0&&u<0&&wi===9)PR[1]=null;
 // cloak tail: swings behind, lifts with speed
 if(tail(p)){const c=s.cape,tx=clamp(v*.10+s.air*.3,0,.75)+flat*.9+slant*.5,sd=clamp(-wrap(move-p.a)*go*.12,-.25,.25)+sin(s.ph)*.05*go;c[1]+=((tx-c[0])*46-c[1]*7)*dt;c[0]+=c[1]*dt;c[3]+=((sd-c[2])*40-c[3]*6)*dt;c[2]+=c[3]*dt;c[0]=clamp(c[0],-.12,1.5);const r1=rot3(p.a+cT*.6,-lean*1.0+c[0]*.45,c[2]),p1=add(pC,mr(rC,sub(J[19],J[2]))),r2=rot3(p.a+cT*.5,-lean*.6+c[0]*.95+.05*sin(g.time*2.1+1),c[2]*1.6),p2=add(p1,mr(r1,sub(J[20],J[19])));setB(o,19,r1,p1);setB(o,20,r2,p2)}
 else{setB(o,19,rC,add(pC,mr(rC,sub(J[19],J[2]))));setB(o,20,rC,add(pC,mr(rC,sub(J[20],J[2]))))}
}
// ------------------------------------------------------------------ going down: a loose body of fourteen points
const RP=['pel','che','nec','hea','shR','elR','wrR','shL','elL','wrL','hiR','knR','anR','hiL','knL','anL'],RL=[[0,1],[1,2],[2,3],[1,4],[1,7],[4,7],[4,5],[5,6],[7,8],[8,9],[0,10],[0,13],[10,13],[10,11],[11,12],[13,14],[14,15],[2,4],[2,7],[0,4],[0,7],[1,10],[1,13],[4,10],[7,13],[1,3]],SOFT=[[4,6,.22],[7,9,.22],[10,12,.42],[13,15,.42],[3,0,.52],[11,14,.12],[12,15,.12],[5,1,.2],[8,1,.2],[11,1,.45],[14,1,.45]],RR=[.12,.15,.08,.10,.07,.05,.045,.07,.05,.045,.10,.065,.055,.10,.065,.055];
function fallDown(g,p,s,e){
 const pts=RP.map(k=>({p:s.P[k].slice(),o:s.P[k].slice()}));const f=(e?e.f:1),a=e?e.a:p.a+PI,dx=sin(a),dz=cos(a);const rn=()=>Math.random()*2-1;
 pts.forEach((q,i)=>{const up=i===1||i===2||i===3||i===4||i===7?1:i===0?.75:.3,h=1/60;const vx=dx*(1.9*f*up)+s.vx*.55,vz=dz*(1.9*f*up)+s.vz*.55,vy=.35*f*up+(i>9?.1:0);q.o=[q.p[0]-(vx+rn()*.22)*h,q.p[1]-vy*h,q.p[2]-(vz+rn()*.22)*h]});
 const R=rot3(rn()*.6,0,0);s.rag={pts,len:RL.map(([a,b])=>len(sub(pts[a].p,pts[b].p))),t:0,acc:0,still:0,face:p.a,gun:{m:s.gun.slice(),v:[dx*1.2*f+rn()*.6,1.3+Math.random()*.8,dz*1.2*f+rn()*.6],w:[rn()*5,rn()*6,rn()*5],wi:weapon(p).i,rest:false,hit:0},gun2:s.gun2?{m:s.gun2.slice(),v:[dx*1.2*f-1,1.2,dz*1.2*f+rn()],w:[rn()*5,rn()*6,rn()*5],wi:8,rest:false,hit:0}:null};void R
}
function ragStep(r){const h=1/60;const P=r.pts;
 for(let i=0;i<P.length;i++){const q=P[i],n=[0,0,0];const dr=.988;for(let k=0;k<3;k++){n[k]=q.p[k]+(q.p[k]-q.o[k])*dr;}n[1]-=9.81*h*h;q.o=q.p;q.p=n}
 for(let it=0;it<7;it++){
  RL.forEach(([a,b],i)=>{const A=P[a].p,C=P[b].p,d=sub(C,A),l=len(d)||1e-6,k=(l-r.len[i])/l*.5;for(let e=0;e<3;e++){A[e]+=d[e]*k;C[e]-=d[e]*k}});
  for(const[a,b,mn]of SOFT){const A=P[a].p,C=P[b].p,d=sub(C,A),l=len(d)||1e-6;if(l<mn){const k=(l-mn)/l*.3;for(let e=0;e<3;e++){A[e]+=d[e]*k;C[e]-=d[e]*k}}}
  for(let i=0;i<P.length;i++){const q=P[i],R=RR[i]+Ops.floorAt(q.p[0],q.p[2],q.o[1]+.035,.02);if(q.p[1]<R){const sl=.55;q.o[0]+=(q.p[0]-q.o[0])*sl*.35;q.o[2]+=(q.p[2]-q.o[2])*sl*.35;q.p[1]=R;q.o[1]=min(q.o[1],R)+0}
   for(const b of Ops.boxes){if(q.p[1]>=b.h+RR[i])continue;const R=RR[i],l=b.l-R,rr=b.r+R,bb=b.b-R,t=b.t+R;if(q.p[0]>l&&q.p[0]<rr&&q.p[2]>bb&&q.p[2]<t){const d=[q.p[0]-l,rr-q.p[0],q.p[2]-bb,t-q.p[2],b.h+R-q.p[1]],m=min(...d);if(m===d[4]&&b.h<1.6)q.p[1]=b.h+R;else if(m===d[0])q.p[0]=l;else if(m===d[1])q.p[0]=rr;else if(m===d[2])q.p[2]=bb;else if(m===d[3])q.p[2]=t}}}
 }}
function gunFall(k,dt,p,g){if(k.rest)return;const n=max(1,Math.ceil(dt/.012)),h=dt/n;for(let i=0;i<n&&!k.rest;i++){k.v[1]-=9.81*h;const m=k.m;m[12]+=k.v[0]*h;m[13]+=k.v[1]*h;m[14]+=k.v[2]*h;const c=[m[12],m[13],m[14]],w=k.w,th=len(w)*h;if(th>1e-5){const ax=nrm(w),cs=cos(th),sn=sin(th);for(const o of[0,4,8]){const v=[m[o],m[o+1],m[o+2]],x=cross(ax,v),d=dot(ax,v);for(let e=0;e<3;e++)m[o+e]=v[e]*cs+x[e]*sn+ax[e]*d*(1-cs)}}
  const G2=gear[NAMES[k.wi]],lo=G2.lo,hi=G2.hi;let y=Infinity,at1=null;for(const a of[lo,hi])for(const b of[lo,hi])for(const z of[lo,hi]){const q=at(m,[a[0],b[1],z[2]]);if(q[1]<y){y=q[1];at1=q}}
  if(Ops.blocked(c[0],c[2],.08,c[1])){k.v[0]*=-.3;k.v[2]*=-.3;m[12]+=k.v[0]*h*3;m[14]+=k.v[2]*h*3}
  const foot=Ops.floorAt(c[0],c[2],c[1]+.035,.02)+.004;if(y<foot){m[13]+=foot-y;const vy=k.v[1];if(vy<0){if(vy<-1&&g){Ops.event(g,'clink',{x:c[0],y:foot+.05,z:c[2],v:-vy,k:'gun'})}k.v[1]=-vy*.22;k.v[0]*=.6;k.v[2]*=.6;const r=sub(at1,c);k.w=[k.w[0]*.45-r[2]*-vy*2.4,k.w[1]*.6,k.w[2]*.45+r[0]*-vy*2.4];k.hit++}
   if(k.hit>2&&abs(k.v[1])<.35){ // lies down flat on its side
    const f=nrm([m[8],0,m[10]]),s0=m[1]>=0?1:-1,u=[-f[2]*s0,.0,f[0]*s0],r=cross(u,f);k.lie=axes(r,u,f,[m[12],foot+(s0>0?-lo[0]:hi[0]),m[14]]);k.rest=true;k.rt=0}}}}
function ragBones(s){const r=s.rag,P=r.pts.map(q=>q.p),J=R0.J,o=s.B,I=k=>P[RP.indexOf(k)],Q=s.P;RP.forEach((k,i)=>Q[k]=P[i]);
 const pel=I('pel'),che=I('che'),nec=I('nec'),hea=I('hea'),right=nrm(sub(I('shR'),I('shL'))),hr=nrm(sub(I('hiR'),I('hiL')));
 const tri=(up,rt)=>{const u=nrm(up);let x=nrm(add(rt,u,-dot(rt,u)));return[x,u,cross(x,u)]},Id=[[1,0,0],[0,1,0],[0,0,1]],mk=(up,rt)=>compose(tri(up,rt),Id);
 const rP=mk(sub(che,pel),hr),rC=mk(sub(nec,che),right),rS=mk(sub(che,pel),nrm(add(hr,right))),rH=mk(sub(hea,nec),right);
 setB(o,0,rP,pel);setB(o,1,rS,lerp3(pel,che,.44));setB(o,2,rC,che);setB(o,3,rH,nec);setB(o,4,rH,hea);for(const b of[B.CLR,B.CLL])setB(o,b,rC,add(che,mr(rC,sub(J[b],J[2]))));
 for(const S of LEG){const k=S==='R'?0:4,h=S==='R'?0:3,sh=I('sh'+S),el=I('el'+S),wr=I('wr'+S);let pole=sub(el,lerp3(sh,wr,.5));if(len(pole)<.015)pole=mr(rC,[S==='R'?.4:-.4,0,-1]);setB(o,B.UAR+k,compose(frame(sub(el,sh),pole),R0['U'+S]),sh);const FR=frame(sub(wr,el),pole),RF=compose(FR,R0['F'+S]);setB(o,B.FOR+k,RF,el);setB(o,B.HAR+k,RF,wr);
  const hi=I('hi'+S),kn=I('kn'+S),an=I('an'+S);let pk=sub(kn,lerp3(hi,an,.5));const fw=mr(rP,[0,0,1]);if(len(pk)<.03||dot(pk,fw)<-.01)pk=fw;setB(o,B.THR+h,compose(frame(sub(kn,hi),pk),R0['T'+S]),hi);const RS=compose(frame(sub(an,kn),pk),R0['S'+S]);setB(o,B.SHR+h,RS,kn);setB(o,B.FTR+h,mm(RS,rot3(0,-.5,0)),an)}
 const p1=add(che,mr(rC,sub(J[19],J[2])));setB(o,19,rC,p1);setB(o,20,rC,add(che,mr(rC,sub(J[20],J[2]))))}
// ------------------------------------------------------------------ once per frame
let last=0,clock=0,DT=0;
function advance(g,views){
 let dt=clamp(g.time-last,0,.1);if(g.time<last-.5||g!==advance.g){reset();dt=0;advance.g=g}last=g.time;if(advance.fixed!=null)dt=advance.fixed;DT=dt;clock+=dt;
 for(const e of g.ev){if(seen.has(e))continue;seen.add(e);if(g.time-e.at>.5)continue;const p=g.players[e.id],s=st[e.id];if(e.type==='shot'&&s)kickOn(s,e.w);else if(e.type==='out'&&s&&s.P.pel)fallDown(g,p,s,e);else if(e.type==='flesh'&&s){s.fl=1;s.flA=Math.random()<.5?-1:1;markBody(p,s,e)}}
 for(const p of g.players){const s=st[p.id],w=weapon(p);if(p.away){if(s.seen||s.rag){s.seen=false;s.P={};s.rag=null;s.hits=[];s.vx=s.vz=0}continue}s.since+=dt;spring(s,'kz','kzv',330,25,dt);spring(s,'kp','kpv',250,20,dt);spring(s,'kr','krv',200,18,dt);s.fl*=exp(-dt*7);s.throwT=max(0,s.throwT-dt);
  if(s.wi!==w.i){s.old=s.wi;s.wi=w.i;if(s.old>=0)s.sw=1;s.since=9}s.sw=max(0,s.sw-dt/.34);
  if(p.dead>0){if(!s.rag&&s.P.pel)fallDown(g,p,s,null);if(s.rag){const r=s.rag;r.t+=dt;if(r.t<4&&r.still<30){r.acc+=dt;let n=0;while(r.acc>1/60&&n++<5){r.acc-=1/60;ragStep(r)}}ragBones(s);for(const k of[r.gun,r.gun2])if(k){gunFall(k,dt,p,g);if(k.rest&&k.rt<1){k.rt=min(1,k.rt+dt*7);k.m=blendM(k.m,k.lie,k.rt)}}}continue}
  if(s.rag){s.rag=null;s.seen=false;s.hits=[];s.vx=s.vz=0}
  if(p.y<=p.floor+.02&&s.wasAir>0){s.landV+=min(5,3+s.wasAir)*1.0}s.wasAir=p.y>p.floor+.02?min(3,(s.wasAir||0)+dt*4):0;spring(s,'land','landV',160,17,dt);
  solve(g,p,s,dt);if((p.big||1)!==1)grow(p,s)}
}
function grow(p,s){const k=p.big,B=s.B,o=[p.x,p.y,p.z];for(let i=0;i<63;i++){const r=i%3,j=i*4;B[j]*=k;B[j+1]*=k;B[j+2]*=k;B[j+3]=o[r]+(B[j+3]-o[r])*k}for(const n in s.P){const q=s.P[n];if(q&&q.length===3)s.P[n]=[o[0]+(q[0]-o[0])*k,o[1]+(q[1]-o[1])*k,o[2]+(q[2]-o[2])*k]}for(const m of[s.gun,s.gun2])if(m){for(const i of[0,1,2,4,5,6,8,9,10])m[i]*=k;for(let e=0;e<3;e++)m[12+e]=o[e]+(m[12+e]-o[e])*k}}
hooks.prep.push(advance);
// ------------------------------------------------------------------ where a round meets the body, and the mark it leaves
const CAPS=[['hea','hea',.105,4,[0,.085,.01]],['che','nec',.165,2],['pel','che',.150,1],['shR','elR',.065,6],['elR','wrR',.05,7],['shL','elL',.065,10],['elL','wrL',.05,11],['hiR','knR',.085,13],['knR','anR',.065,14],['hiL','knL',.085,16],['knL','anL',.065,17]];
function bodyHit(id,x,y,z,dx,dy,dz){const s=st[id],P=s.P;if(!P.pel)return null;const o=[x-dx*.4,y-dy*.4,z-dz*.4],d=[dx,dy,dz];let best=null,near=null,nd=1e9;
 for(const[a,b,r,bn,off]of CAPS){let A=P[a],C=P[b];if(off){A=C=add(A,off)}const ab=sub(C,A),oa=sub(o,A),aa=dot(ab,ab),ad=dot(ab,d),ao=dot(ab,oa);let t,u;if(aa<1e-6){t=-dot(oa,d);u=0}else{const den=aa-ad*ad;t=den>1e-6?(ad*ao-aa*dot(oa,d))/den:-dot(oa,d);u=clamp((ao+t*ad)/aa,0,1);t=-dot(sub(o,add(A,ab,u)),d)}const c=add(A,ab,u),q=add(o,d,t),v=sub(q,c),l=len(v);if(l<r){const h=t-sqrt(r*r-l*l);if(!best||h<best.t){const pt=add(o,d,h),n=nrm(sub(pt,c));best={t:h,x:pt[0],y:pt[1],z:pt[2],nx:n[0],ny:n[1],nz:n[2],b:bn}}}else if(l-r<nd){nd=l-r;const n=nrm(v),pt=add(c,n,r);near={x:pt[0],y:pt[1],z:pt[2],nx:n[0],ny:n[1],nz:n[2],b:bn}}}
 return best||near}
function markBody(p,s,e){const dx=sin(e.a),dz=cos(e.a),h=bodyHit(p.id,e.x,e.y,e.z,dx,0,dz);if(!h)return;e.hit=h;const k=h.b*12,o=s.B,q=[h.x-o[k+3],h.y-o[k+7],h.z-o[k+11]];const r=[o[k]*q[0]+o[k+4]*q[1]+o[k+8]*q[2],o[k+1]*q[0]+o[k+5]*q[1]+o[k+9]*q[2],o[k+2]*q[0]+o[k+6]*q[1]+o[k+10]*q[2]];if(e.w!==10){s.hits.push([...r,(h.b===4?-1:1)*(e.w===4?.05:.062)]);if(s.hits.length>6)s.hits.shift()}}
// ------------------------------------------------------------------ outside view: drawing
const NOHIT=new Float32Array(24);
function skinUniforms(q,s){gl.uniform4fv(q.uBn,s.B)}
const fadeOf=(g,p,viewer)=>{let f=1;if(p.crew&&p.dead){const s=st[p.id];if(s.rag)f=clamp((11-s.rag.t)/1.6,0,1)}if(p.who===3&&p.active>0&&p!==viewer)f=Ops.dist(p,viewer)<1.75?.75:.10+.05*sin(g.time*7);return f};
function tintOf(g,p){if(p.who===4&&p.active>0)return[.35,1.3,.3,.40+.12*sin(g.time*7)];if(p.who===2&&p.active>0)return[1.4,.18,.1,.55+.15*sin(g.time*9)];if(p.who===1&&p.active>0)return[1.5,.62,.12,.35];if(p.shield)return[1.1,1.15,1.25,.5+.2*sin(g.time*8)];if(p.crew&&!p.dead)return[.10,.12,.155,.22];if(p.inv>0){const c=rgb(p);return[c[0]*1.3,c[1]*1.3,c[2]*1.3,.45+.3*sin(g.time*14)]}return[0,0,0,0]}
const RGB=[[.32,.87,1],[1,.6,.27],[1,.33,.32],[.8,.58,1]];for(let i=4;i<16;i++)RGB.push([.92,.95,1]);
const rgb=p=>p.who===4?[.48,.92,.40]:RGB[p.id],unit=k=>k===9?3.5:k;
const tail=p=>p.look===3||p.look===7;
// Empty slots are opponents in free-for-all. Human teammates and the menu keep their chosen models.
function uniformFor(g,p){
 if(p.id>=4)return p.crew==='marksman'||p.crew==='breaker'?6:p.crew==='rocketeer'?4:p.look;
 if(p.seat>=0||g.city||g.side==='crew'||!g.humans?.length||g.humans.some(h=>h.seat>=0&&p.team===h.team))return p.who===4?9:p.id;
 return 4+((p.id-(g.humans[0]?.id??0)+3)%4)%3
}
const shown=(p,s)=>s.P.pel&&!p.away&&(!p.dead||s.rag&&(!p.crew||s.rag.t<11));
// Behind a wall? Four lines of sight. Whoever is hidden is drawn after the city, where the wall rejects him before any light is worked out, and in the
// light model. Nobody is ever left out: if the test is wrong for a moment, he is still there.
function hiddenFrom(c,p,s,t){
 const m=s.unseen||(s.unseen=new Map()),k=c.p?.id??-1;let e=m.get(k);if(!e)m.set(k,e={at:-9,no:false});if(abs(t-e.at)<.045)return e.no;e.at=t;
 const P=s.P.pel,rx=c.r[0]*.55,rz=c.r[2]*.55,clear=(x,y,z)=>!Ops.trace(c.x,c.y,c.z,x-c.x,y-c.y,z-c.z,.985);
 const see=clear(P[0],P[1]+.62,P[2])||clear(P[0],P[1],P[2])||clear(P[0]+rx,P[1]+.35,P[2]+rz)||clear(P[0]-rx,P[1]+.35,P[2]-rz);
 if(see){e.no=false;e.n=0}else if(++e.n>4)e.no=true;return e.no
}
function drawCrew(c,g,me,late=false){
 const list=[];for(const p of g.players){const s=st[p.id];if(p.id===me.id&&!p.dead||!shown(p,s))continue;const P=s.P.pel,d=hypot(P[0]-c.x,P[2]-c.z),big=p.big||1;
  // the whole figure, lying down or with a long gun, against the true sides of the picture
  if(!V.sees(c,P[0],P[1]+.1,P[2],1.75*big))continue;
  const behind=!s.rag&&hiddenFrom(c,p,s,g.time);if(behind!==!!late)continue;
  list.push([d,p,s])}list.sort((a,b)=>a[0]-b[0]);if(!list.length)return;
 const near_=V.tier<1?5.5:V.tier<2?16:40,crowded=list.length>5?.62:1;
 // A zoomed figure is selected by projected size, including on small split views.
 // Occluded figures retain the cheaper late pass and ordinary depth testing.
 const sightRange=c.sightClarity>.55?min(88,c.focal/(V.tier?16:21)):0;
 for(const pass of[0,1]){const q=V.use(pass?V.U.p.far:V.U.p.skin);if(!pass){V.bind(9,G.cc,gl.TEXTURE_2D_ARRAY);V.bind(10,G.cn,gl.TEXTURE_2D_ARRAY);V.bind(14,G.cm,gl.TEXTURE_2D_ARRAY)}V.bind(13,G.grain);gl.uniformMatrix4fv(q.uVP,false,c.VP);gl.uniform1f(q.uGlow,1);if(!pass){gl.uniform1f(q.uCut,9);gl.uniform3f(q.uHole,0,0,0)}gl.bindVertexArray(pass?G.skinFar:G.skin);
  for(const[d,p,s]of list){if((me.id!==-1&&d>max(sightRange,near_*(p.id>3?crowded:1)*max(1,c.focal/500))||late)!==!!pass)continue;const m=crew[uniformFor(g,p)][pass?'far':'m'],P=s.P.pel;light(q,P[0],P[1]+.35,P[2]);skinUniforms(q,s);gl.uniform1f(q.uFade,fadeOf(g,p,me));gl.uniform4f(q.uTint,...tintOf(g,p));gl.uniform1f(q.uUnit,unit(uniformFor(g,p)));if(!pass){gl.uniform1f(q.uLay,crew[uniformFor(g,p)].layer);NOHIT.fill(0);s.hits.forEach((h,i)=>NOHIT.set(h,i*4));gl.uniform4fv(q.uHit,NOHIT)}gl.drawElements(gl.TRIANGLES,m[1],gl.UNSIGNED_INT,m[0]*4);V.stats.draws++;V.stats.tris+=m[1]/3}}
 const q=begin(c.VP);gl.disable(gl.CULL_FACE);for(const[d,p,s]of list){gl.uniform1f(q.uFade,fadeOf(g,p,me));gl.uniform4f(q.uTint,...tintOf(g,p));const near=!late&&d<max(V.tier?7:0,min(48,sightRange*.58));for(const[m,wi,parts]of guns(p,s)){light(q,m[12],m[13],m[14]);draw(q,NAMES[wi],m,{far:!near,parts})}}gl.enable(gl.CULL_FACE)}
function guns(p,s){if(s.rag){const a=[[s.rag.gun.m,s.rag.gun.wi]];if(s.rag.gun2)a.push([s.rag.gun2.m,8]);return a}const wi=weapon(p).i,a=[[s.gun,wi,s.parts]];if(s.gun2)a.push([s.gun2,wi,s.parts]);return a}
function legs(c,g,p){ // your own legs and boots when you look down
 const s=st[p.id];if(p.dead||p.hideGun||c.f[1]>-.42||p.stance===2||!s.P.pel)return;const q=V.use(V.U.p.skin);V.bind(9,G.cc,gl.TEXTURE_2D_ARRAY);V.bind(10,G.cn,gl.TEXTURE_2D_ARRAY);V.bind(14,G.cm,gl.TEXTURE_2D_ARRAY);V.bind(13,G.grain);gl.uniformMatrix4fv(q.uVP,false,c.VP);gl.uniform1f(q.uGlow,1);gl.uniform1f(q.uCut,1.06);gl.uniform3f(q.uHole,0,0,0);gl.bindVertexArray(G.skin);const m=crew[uniformFor(g,p)].m,P=s.P.pel;light(q,P[0],P[1]+.2,P[2]);skinUniforms(q,s);gl.uniform1f(q.uFade,1);gl.uniform4f(q.uTint,0,0,0,0);gl.uniform1f(q.uUnit,unit(uniformFor(g,p)));gl.uniform1f(q.uLay,crew[uniformFor(g,p)].layer);NOHIT.fill(0);gl.uniform4fv(q.uHit,NOHIT);gl.drawElements(gl.TRIANGLES,m[1],gl.UNSIGNED_INT,m[0]*4);V.stats.draws++;V.stats.tris+=m[1]/3}
function ghosts(c,g,me){ // Graham's scan: outlines through walls
 if(me.who!==0||!(me.active>0))return;const q=V.use(V.U.p.ghost);gl.uniformMatrix4fv(q.uVP,false,c.VP);gl.bindVertexArray(G.skinFar);gl.depthFunc(gl.GREATER);gl.blendFunc(gl.ONE,gl.ONE);for(const p of g.players){const s=st[p.id];if(!Ops.rival(me,p)||p.away||p.dead||!s.P.pel||!Ops.scan(me,p))continue;skinUniforms(q,s);const k=rgb(p);gl.uniform4f(q.uTint,k[0]*.6+.1,k[1]*.6+.25,k[2]*.6+.3,.8);const m=crew[uniformFor(g,p)].far;gl.drawElements(gl.TRIANGLES,m[1],gl.UNSIGNED_INT,m[0]*4)}gl.depthFunc(gl.LEQUAL);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)}
const casts=(p,s,B)=>{const P=s.P.pel;return B?V.ball(B,P[0],P[1],P[2],1.8*(p.big||1),16):V.shadeSeen(P[0],P[1],P[2],1.8*(p.big||1))};
hooks.cast.push((M,g,B)=>{ // shadows of everyone near the picture, your own included
 let q=V.use(V.U.p.skinDepth);gl.uniformMatrix4fv(q.uVP,false,M);gl.bindVertexArray(G.skinFar);for(const p of g.players){const s=st[p.id];if(!shown(p,s)||p.who===3&&p.active>0||!casts(p,s,B))continue;skinUniforms(q,s);const m=crew[uniformFor(g,p)].far;gl.drawElements(gl.TRIANGLES,m[1],gl.UNSIGNED_INT,m[0]*4)}
 q=V.use(V.U.p.gearDepth);gl.uniformMatrix4fv(q.uVP,false,M);gl.bindVertexArray(G.vao);for(const p of g.players){const s=st[p.id];if(!shown(p,s)||p.who===3&&p.active>0||!casts(p,s,B))continue;for(const[m,wi]of guns(p,s))draw(q,NAMES[wi],m,{far:true})}});
hooks.mirror.push((c,g,me)=>{const q=V.use(V.U.p.far);V.bind(13,G.grain);gl.uniformMatrix4fv(q.uVP,false,c.VP);gl.uniform1f(q.uGlow,1);gl.bindVertexArray(G.skinFar);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND);for(const p of g.players){const s=st[p.id];if(p.id===me.id&&!p.dead||!shown(p,s))continue;const P=s.P.pel;if(!V.sees(c,P[0],P[1]+.1,P[2],1.75*(p.big||1)))continue;light(q,P[0],P[1]+.3,P[2]);skinUniforms(q,s);gl.uniform1f(q.uUnit,unit(uniformFor(g,p)));gl.uniform1f(q.uFade,fadeOf(g,p,me));gl.uniform4f(q.uTint,...tintOf(g,p));const m=crew[uniformFor(g,p)].far;gl.drawElements(gl.TRIANGLES,m[1],gl.UNSIGNED_INT,m[0]*4);V.stats.draws++;V.stats.tris+=m[1]/3}});
// ------------------------------------------------------------------ first-person weapon and arms
const fpB=new Float32Array(63*4);
const rows=(m,o,k)=>{for(let r=0;r<3;r++){o[k+r*4]=m[r];o[k+r*4+1]=m[4+r];o[k+r*4+2]=m[8+r];o[k+r*4+3]=m[12+r]}};
const fpv=Array.from({length:16}).map(()=>({t:-1,x:0,y:0,sx:0,sy:0,a:0,p:0,bob:0,run:0,muz:null}));
// On touch screens keep the resting eyepiece clear of the action buttons.
// Cache the offset per layout and weapon. The fully aimed pose is unchanged.
function touchOffset(room,c,A,focal,x,y,z){
 const pt=A.scope?[A.eye[0],A.eye[1],A.eye[2]+.045]:A.ret;
 const k=focal/(z+pt[2]),r=max(24,(A.scope||pt[3])*1.25*k+6);
 const cx=c.w*.5+(x+pt[0]-.018*pt[2])*k,cy=c.h*.5-(y+pt[1])*k;
 const start=min(cx,room.right-r-5),end=min(start,c.w*.5+r+12);
 let best=Infinity,dx=start-cx,dy=0;
 for(let px=start;px>=end;px-=5){
  const cost=(cx-px)**2;if(cost>=best)break;
  for(let py=cy;py>=c.h*.38;py-=5){
   const score=cost+2*(cy-py)**2;if(score>=best)break;
   if(room.buttons.some(b=>hypot(px-b.x,py-b.y)<r+b.r+5))continue;
   dx=px-cx;dy=cy-py;best=score;break
  }
 }
 return [dx/k,dy/k]
}
function fpPose(c,g,p){ // camera space: right, up, forward
 const s=st[p.id],f=fpv[p.id],w=weapon(p),wi=w.i,H=HOLD[wi],A=gear[NAMES[wi]].a,dt=DT,asp=c.w/c.h,tall=asp<.84;
 const focal=(tall?c.h*.62:min(c.h*1.02,c.w*.78)),ads=ease(p.ads),scope=OPTIC[wi][0]>2;
 // weight: the weapon trails the look, then catches up
 let da=wrap(p.a-f.a),dp=p.pitch-f.p;if(abs(da)>1||f.t<0)da=dp=0;f.a=p.a;f.p=p.pitch;f.t=g.time;if(dt>0){f.sx+=(clamp(da/dt,-6,6)*.012-f.sx)*(1-exp(-dt*11));f.sy+=(clamp(dp/dt,-5,5)*.012-f.sy)*(1-exp(-dt*11))}
 const v=hypot(s.vx,s.vz),go=clamp(v/3,0,1.3)*(p.y-p.floor>.02?0:1)*(p.slide>0?0:1),loose=1-ads*.93;f.bob+=(go-f.bob)*(1-exp(-dt*10));f.run+=((p.sprint?1:0)-f.run)*(1-exp(-dt*9));const b=f.bob*loose*(1+.75*f.run),ph=s.ph;
 let u=p.load>0?1-p.load/(p.loadTime||w.load):-1;const rl=u>=0?bump(u,0,.12,.86,1):0,run=f.run*(1-rl)*(1-ads);
 let x=H.hip[0]*(tall?.60:clamp(asp/1.6,.74,1.05)),y=H.hip[1]*(tall?.98:1),z=H.hip[2]+(tall?.03:0),a=-.018,pt=.0,r=0;
 const room=p.sightRoom;
 if(room&&(A.scope||A.ret)){
  const offset=room.offsets[wi]??=touchOffset(room,c,A,focal,x,y,z);
  x+=offset[0];y+=offset[1]
 }
 // eye behind the sight. Telescopes: distance chosen so that the eyepiece fills the same part of any screen
 const E=A.eye;let D=wi===7||wi===8||wi===4?.0:.125;if(scope)D=A.scope*focal/(.415*min(c.w,c.h))-.045;const ax=-E[0],ay=-E[1]-(wi===7?.016:0),az=-E[2]+D+(wi===7||wi===8?.17:0);
 if(wi!==8){x=lerp(x,ax,ads);y=lerp(y,ay,ads);z=lerp(z,az,ads);a*=1-ads}else{x=lerp(x,.075,ads);y=lerp(y,-.088,ads);z=lerp(z,.36,ads);a=lerp(a,-.03,ads)}
 x+=sin(ph)*.0095*b-f.sx*.40*loose;y+=(abs(cos(ph))-.6)*.0105*b-f.sy*.34*loose-s.land*.035*loose;r+=sin(ph)*.012*b+f.sx*1.5*loose;a+=-f.sx*.95*loose+sin(ph)*.006*b;pt+=-f.sy*.8*loose+sin(g.time*1.7)*.0016*loose;y+=sin(g.time*1.15)*.0012*loose;
 if(p.ascent){const k=Math.sin(Math.PI*p.ascent.t);y-=.23*k;pt-=.38*k;x+=.06*k}
 if(run){x-=.035*run;y-=.052*run;z-=.03*run;a-=.62*run;pt-=.26*run;r-=.28*run;y+=sin(ph*2)*.010*run;x+=sin(ph)*.016*run}
 if(s.slide>.01){r-=.30*s.slide*loose;x-=.03*s.slide*loose;y-=.015*s.slide*loose}
 // recoil
 const kk=lerp(1,scope?.45:.55,ads);z-=s.kz*.115*kk;pt+=s.kp*.20*kk;r+=s.kr*.05*kk;y+=s.kp*.006*kk;
 if(wi===3&&u<0&&s.cyc>0){r+=.10*s.cyc*(1-ads*.5);y-=.012*s.cyc;a+=.03*s.cyc}if(wi===4&&s.pump){z-=.012*s.pump;pt+=.02*s.pump;r-=.05*s.pump}
 if(rl){if(wi===8){y-=.13*rl;pt-=.30*rl;a-=.25*rl;z-=.04*rl}else if(wi===7){r+=.42*rl;pt+=.20*rl;y+=.036*rl;x-=.030*rl;z-=.03*rl;a-=.10*rl}else if(wi===9){pt+=.16*rl;y-=.045*rl;z-=.06*rl;a-=.16*rl}else if(wi===2){pt+=.10*rl;r+=.34*rl;y+=.022*rl;x-=.055*rl;z+=.05*rl;a-=.06*rl}else if(wi===4){r+=.42*rl;pt+=.18*rl;y+=.012*rl;x-=.03*rl;a-=.12*rl}else{r+=.52*rl;pt+=.13*rl;y+=.050*rl;x-=.040*rl;z+=.045*rl;a-=.10*rl}
  const jolt=bump(u,MARK.in-.012,MARK.in,MARK.in+.01,MARK.in+.06);if(wi!==4&&wi!==8){y+=.010*jolt;pt+=.03*jolt}const jb=bump(u,MARK.bolt-.01,MARK.bolt+.01,MARK.bolt+.02,MARK.bolt+.07);r+=.05*jb;z-=.008*jb}
 const sw=s.sw>0?sin((1-s.sw)*PI):0;y-=.24*sw;pt-=.65*sw;r+=.25*sw;const half=s.sw>.5&&s.old>=0;
 if(p.melee>0){const m=1-p.melee/.51,q=bump(m,0,.17,.2,.34),h=bump(m,.18,.34,.46,.95);a+=q*.55-h*1.35;x+=q*.05-h*.12;z+=h*.10-q*.05;y+=h*.045;r+=h*.75-q*.2;pt+=h*.12}
 if(s.throwT>0){const q=1-s.throwT/.5,m=bump(q,0,.2,.6,1);y-=.055*m;pt-=.16*m;r-=.10*m}
 return{s,f,wi:half?s.old:wi,cur:!half,u:half?-1:u,ads,x,y,z,a,pt,r,focal,scope,H,A,tall}}
function toWorld(c,x,y,z,a,pt,r){const m=euler(x,y,z,a,pt,r),o=new Float32Array(16),X=c.r,Y=c.u,Z=c.f;for(const k of[0,4,8])for(let e=0;e<3;e++)o[k+e]=X[e]*m[k]+Y[e]*m[k+1]+Z[e]*m[k+2];o[12]=c.x+X[0]*x+Y[0]*y+Z[0]*z;o[13]=c.y+X[1]*x+Y[1]*y+Z[1]*z;o[14]=c.z+X[2]*x+Y[2]*y+Z[2]*z;o[15]=1;return o}
function gunVP(c,focal){const n=.012,fr=6,P=new Float32Array([2*focal/c.w,0,0,0,0,2*focal/c.h,0,0,0,0,(fr+n)/(fr-n),1,0,0,-2*fr*n/(fr-n),0]);return mul(P,c.V)}
function muzzle(c,g,p){ // where the flash and the tracer start, matched to the weapon as it is drawn
 const f=fpv[p.id];if(f.camera===c&&f.m)return screenFix(c,f.focal,at(f.m,f.barrel));
 const q=fpPose(c,g,p),m=toWorld(c,q.x,q.y,q.z,q.a,q.pt,q.r);return screenFix(c,q.focal,at(m,gear[NAMES[q.wi]].a.muzzle))}
function screenFix(c,focal,w){const d=[w[0]-c.x,w[1]-c.y,w[2]-c.z],x=dot(d,c.r),y=dot(d,c.u),z=dot(d,c.f),k=focal/c.focal;return[0,1,2].map(i=>[c.x,c.y,c.z][i]+c.r[i]*x*k+c.u[i]*y*k+c.f[i]*z)}
// one weapon on show in the menu
function showDraw(c,g){const S=API.showcase,name=NAMES[S.i],m=gear[name],lo=m.lo,hi=m.hi,L=hypot(hi[2]-lo[2],(hi[1]-lo[1])*.5),want=S.wide?c.w*.44:c.w*.84,z=max(.42,L*c.focal/want,(hi[1]-lo[1]+(S.i===8?.18:.015))*c.focal/(c.h*(S.wide?.72:.435))),cx=(S.wide?-.225*c.w:0)/c.focal*z,cy=(S.wide?.03*c.h:.235*c.h)/c.focal*z,a=PI/2+.25+sin(S.a*1.1)*.62,mid=[(lo[0]+hi[0])/2,(lo[1]+hi[1])/2,(lo[2]+hi[2])/2];
 gl.depthRange(0,.04);const q=begin(c.VP);gl.uniform3f(q.uAmb,1.05,1.12,1.25);gl.disable(gl.CULL_FACE);for(const k of S.i===8?[-1,1]:[0]){const M=toWorld(c,cx+k*.02,cy+k*.075,z,a+k*.12,.10+sin(S.a*.8)*.05,0),d=nrm([c.r[0]*-.4+c.u[0]*.8-c.f[0]*.55,c.r[1]*-.4+c.u[1]*.8-c.f[1]*.55,c.r[2]*-.4+c.u[2]*.8-c.f[2]*.55]);gl.uniform3f(q.uAmbD,d[0]*.85,d[1]*.85,d[2]*.85);draw(q,name,mul(M,T(-mid[0],-mid[1],-mid[2])),{parts:S.i===4?{1:null}:null})}gl.enable(gl.CULL_FACE);gl.depthRange(0,1)}
let aimed=null; // the lit part of the sight waits until the street behind it has been drawn
function own(c,g,p){aimed=null;
 if(p.id<0){if(API.showcase)showDraw(c,g);return}
 if(p.dead||p.hideGun)return;const q=fpPose(c,g,p),{s,f,A:A0,focal}=q,wi=q.wi,A=gear[NAMES[wi]].a,m=toWorld(c,q.x,q.y,q.z,q.a,q.pt,q.r),VPg=gunVP(c,focal),dpr=c.sc||1;f.m=m;f.focal=focal;f.barrel=A.muzzle;f.camera=c;f.sightWi=wi;
 // keep the lit surface on this side of the screen: the weapon always draws in front of the world
 gl.depthRange(0,.04);gl.enable(gl.CULL_FACE);
 const fade=p.who===3&&p.active>0?.38:1,tn=tintOf(g,p);tn[3]*=.015;const half=!q.cur;const parts=half?{}:moving(s,wi,p.mag[p.slot],q.u),sup=support(s,wi,q.u,wi===4&&!half?-.088*(s.pump||0):0);if(sup.mag!==undefined)parts[1]=sup.mag;if(wi===9&&p.mag[p.slot]===0&&q.u<0)parts[1]=null;if(wi===4&&!(q.u>=0))parts[1]=null;
 if(wi===2&&q.ads>0&&!half){
  const hinge=.066,fold=1.4*span(q.ads,.04,.80);
  parts[7]=mul(euler(0,hinge,0,0,0,fold),T(0,-hinge,0))
 }
 if(!q.scope&&A.ret)parts[5]=null;const vp=c.box,R=.415*min(vp[2],vp[3]),full=q.scope&&q.ads>.72,hole=q.scope&&q.ads>.72?[vp[0]+vp[2]/2,vp[1]+vp[3]/2,R*.985]:[0,0,0];if(q.scope&&q.ads>.35)parts[7]=null;if(full)parts[5]=null;
 const g2=wi===8?toWorld(c,-q.x,q.y+.004,q.z-.012,-q.a,q.pt,-q.r):null;
 let u=begin(VPg);gl.uniform1f(u.uFade,fade);gl.uniform4f(u.uTint,...tn);gl.uniform3f(u.uHole,...hole);light(u,m[12],m[13]+.05,m[14]);gl.uniform1f(u.uGlow,1);
 const kickSide=wi===8?s.side:0,still=wi===8?{...parts,2:undefined}:parts;if(wi===8)delete still[2];
 gl.disable(gl.CULL_FACE);draw(u,NAMES[wi],m,{parts:wi===8&&!kickSide?still:parts});if(g2)draw(u,NAMES[wi],g2,{parts:wi===8&&kickSide?still:parts});gl.enable(gl.CULL_FACE);
 // hands and sleeves
 u=V.use(V.U.p.skin);V.bind(9,G.cc,gl.TEXTURE_2D_ARRAY);V.bind(10,G.cn,gl.TEXTURE_2D_ARRAY);V.bind(14,G.cm,gl.TEXTURE_2D_ARRAY);V.bind(13,G.grain);gl.uniformMatrix4fv(u.uVP,false,VPg);gl.uniform1f(u.uGlow,1);gl.uniform1f(u.uCut,9);gl.uniform1f(u.uUnit,0);gl.uniform1f(u.uFade,fade);gl.uniform4f(u.uTint,...tn);gl.uniform3f(u.uHole,...hole);NOHIT.fill(0);gl.uniform4fv(u.uHit,NOHIT);gl.bindVertexArray(G.skin);light(u,m[12],m[13],m[14]);gl.disable(gl.CULL_FACE);
 const tris=k=>{const e=crew[k].m;gl.uniform1f(u.uLay,crew[k].layer);gl.drawElements(gl.TRIANGLES,e[1],gl.UNSIGNED_INT,e[0]*4);V.stats.draws++;V.stats.tris+=e[1]/3};
 const hand=(k,M,pull)=>{rows(M,fpB,0);const K=[.0267,-.0125,-.013];rows(pull?mul(M,mul(mul(T(...K),euler(0,0,0,-.11*pull,.03*pull,0)),T(-K[0],-K[1],-K[2]))):M,fpB,12);gl.uniform4fv(u.uBn,fpB);tris(k)};
 const flipM=M=>{const o=M.slice();o[0]*=-1;o[1]*=-1;o[2]*=-1;return o};
 const sleeve=(w,el,out,wid=1)=>{const y=nrm(sub(w,el)),z=nrm(add(out,y,-dot(out,y)));rows(axes(cross(y,z),y,z,w),fpB,0);gl.uniform4fv(u.uBn,fpB);tris(20+(p.who===4?0:p.id))};
 const cam=(x,y,z)=>[0,1,2].map(i=>[c.x,c.y,c.z][i]+c.r[i]*x+c.u[i]*y+c.f[i]*z),out=(x,y,z)=>[0,1,2].map(i=>c.r[i]*x+c.u[i]*y+c.f[i]*z);
 const reach=(w,e,L=.30)=>{const d=sub(e,w),l=len(d);return add(w,d,L/l)};
 let hr=m;if(wi===3&&!half&&s.cyc>0){const kn=at(mul(m,s.boltM),[.052,.024,-.02]),a=at(m,[.012,-.03,0]),k2=m.slice();k2[12]+=kn[0]-a[0];k2[13]+=kn[1]-a[1];k2[14]+=kn[2]-a[2];hr=blendM(m,k2,s.cyc)}
 const pull=s.since<.10&&!half?1:p.cd>0&&s.since<.16?.5:0;hand(10,hr,pull);
 {const w=at(hr,[WG[0]+FG[0]*.030,WG[1]+FG[1]*.030,WG[2]+FG[2]*.030]);sleeve(w,cam(q.tall?.17:.27,-.40-.05*q.ads,-.05),out(.75,.75,-.15))}
 let lm=wi===8?mul(g2,flipM(M4())):mul(m,sup.h),lk=wi===8?10:sup.mesh,wl=lk===11?WL:lk===10?[-WG[0],WG[1],WG[2]]:lk===13?[-(WG[0]+.0175+.012-.0055),WG[1],WG[2]-.004]:[-WG[0],WG[1],WG[2]],fl=lk===11?FL:lk===13?[-.62,-.30,-.72]:[-FG[0],FG[1],FG[2]];
 if(s.throwT>0){const e=1-s.throwT/.5,k=bump(e,0,.18,.72,1),t=span(e,.22,.62),M=toWorld(c,-.20+.12*t,-.30+.34*sin(min(1,e*1.35)*PI*.8),.22+.34*t,.25,.55-1.3*t,.35);if(k>.01){lm=blendM(lm,M,k);lk=11;wl=WL;fl=FL}}
 if(wi===8){rows(lm,fpB,0);const K=[.0267,-.0125,-.013];rows(lm,fpB,12);gl.uniform4fv(u.uBn,fpB);tris(10);const w=at(lm,[WG[0]+FG[0]*.03,WG[1]+FG[1]*.03,WG[2]+FG[2]*.03]);sleeve(w,cam(q.tall?-.17:-.27,-.40-.05*q.ads,-.05),out(-.75,.75,-.15));void K}
 else{hand(lk,lm,0);const w=at(lm,[wl[0]+fl[0]*.030,wl[1]+fl[1]*.030,wl[2]+fl[2]*.030]);sleeve(w,cam(q.tall?-.17:-.27,-.42,.02),out(-.75,.8,-.2))}
 if(s.throwT>.24&&s.thrown){u=begin(VPg);light(u,m[12],m[13],m[14]);gl.uniform1f(u.uFade,fade);draw(u,s.thrown,mul(lm,axes([1,0,0],[0,1,0],[0,0,1],[.003,.022,.008])))}
 gl.disable(gl.CULL_FACE);gl.enable(gl.CULL_FACE);
 if(!half)aimed=[c,g,p,q,m,vp,R];gl.depthRange(0,1)}
// small pictures of the real models for the loadout list
function thumbs(){const w=300,h=96,t=V.tex({w,h}),f=gl.createFramebuffer(),d=gl.createRenderbuffer(),out=[],cv=document.createElement('canvas');cv.width=w;cv.height=h;const x=cv.getContext('2d'),px=new Uint8Array(w*h*4);gl.bindRenderbuffer(gl.RENDERBUFFER,d);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h);gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,d);
 const c={...V.camera,w,h,focal:h*2.2};const n=.05,fr=20,P=new Float32Array([2*c.focal/w,0,0,0,0,2*c.focal/h,0,0,0,0,(fr+n)/(fr-n),1,0,0,-2*fr*n/(fr-n),0]);c.VP=mul(P,c.V);gl.viewport(0,0,w,h);gl.disable(gl.SCISSOR_TEST);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);gl.clearColor(0,0,0,0);
 NAMES.forEach((name,i)=>{gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);const m=gear[name],lo=m.lo,hi=m.hi,L=hi[2]-lo[2],z=max(L*c.focal/(w*.92),(hi[1]-lo[1])*c.focal/(h*.9)),mid=[(lo[0]+hi[0])/2,(lo[1]+hi[1])/2,(lo[2]+hi[2])/2],q=begin(c.VP);gl.uniform3f(q.uAmb,.95,1.02,1.12);const D=nrm([c.u[0]*.8-c.f[0]*.6,c.u[1]*.8-c.f[1]*.6,c.u[2]*.8-c.f[2]*.6]);gl.uniform3f(q.uAmbD,D[0]*.75,D[1]*.75,D[2]*.75);draw(q,name,mul(toWorld(c,0,0,z,PI/2,.0,.12),T(-mid[0],-mid[1],-mid[2])),{parts:i===4?{1:null}:null});gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,px);const im=x.createImageData(w,h);for(let y=0;y<h;y++)im.data.set(px.subarray((h-1-y)*w*4,(h-y)*w*4),y*w*4);x.putImageData(im,0,0);out.push(cv.toDataURL('image/png'))});
 gl.deleteFramebuffer(f);gl.deleteRenderbuffer(d);gl.deleteTexture(t);gl.bindFramebuffer(gl.FRAMEBUFFER,null);return out}
const COL=[[.32,.92,1],[1,.6,.2],[1,.28,.2],[0,0,0],[1,.45,.15],[.72,1,.35],[.4,.78,1],[.4,1,.85],[1,.6,.2],[1,.68,.25]];
function sight(c,g,p,q,m,vp,R){
 const wi=q.wi,[kind]=OPTIC[wi],A=q.A,k=COL[wi];
 if(q.scope){
  const opacity=clamp((q.ads-.72)/.16,0,1);
  if(opacity>0)c.lens={kind,opacity,r:c.r,u:c.u,f:c.f,col:wi===3?[.98,.25,.085]:k,
   sx:clamp(-q.f.sx*5,-.36,.36)+sin(q.s.ph)*.05*q.f.bob,sy:clamp(q.f.sy*5,-.36,.36)+q.s.kp*.6};
  return
 }
 if(!A.ret||wi===4||wi===7||wi===8)return;
 // Keep the physical glass aperture, project the dot only once at output resolution.
 const F=[m[8],m[9],m[10]],fx=dot(F,c.r),fy=dot(F,c.u),fz=dot(F,c.f);
 if(fz<=.3)return;
 const gc=at(m,A.ret),d=[gc[0]-c.x,gc[1]-c.y,gc[2]-c.z],dz=dot(d,c.f);
 if(dz<=.02)return;
 const cx=dot(d,c.r)/dz*q.focal,cy=dot(d,c.u)/dz*q.focal;
 const hw=(wi===9?.016:wi===1?.0145:wi===2?.0175:.0162)/dz*q.focal,hh=(wi===9?.0195:.0178)/dz*q.focal;
 const px=fx/fz*q.focal,py=fy/fz*q.focal,mx=(px-cx)/hw,my=(py-cy)/hh;
 if(abs(mx)>=1.6||abs(my)>=1.6)return;
 const size=(kind===0?.020:.011)*q.focal;
 const lens={window:true,kind,col:k,box:[2*cx/c.w,2*cy/c.h,2*hw/c.w,2*hh/c.h],mx,my,rx:size/hw,ry:size/hh};
 if(c.sightClarity>0)c.reflex=lens;else optic(lens,vp)
}
function optic(lens,box){
 const q=V.use(V.U.p.ret),w=box[2],h=box[3],R=.415*min(w,h);
 gl.bindVertexArray(G.quad);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);
 if(lens.window){
  gl.uniform4f(q.uBox,...lens.box);gl.uniform4f(q.uCol,...lens.col,1);
  gl.uniform4f(q.uWin,lens.rx,lens.ry,0,0);gl.uniform1f(q.uKind,lens.kind);
  gl.uniform1f(q.uPx,2/(w*lens.box[2]));gl.uniform2f(q.uMid,lens.mx,lens.my);
  V.bind(8,V.U.env,gl.TEXTURE_CUBE_MAP);
  gl.drawArrays(gl.TRIANGLE_STRIP,0,4);gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);return
 }
 gl.uniform4f(q.uBox,0,0,1,1);gl.uniform4f(q.uCol,...lens.col,lens.opacity);
 gl.uniform4f(q.uWin,w/(2*R),h/(2*R),lens.sx,lens.sy);
 gl.uniform1f(q.uKind,lens.kind);V.bind(8,V.U.env,gl.TEXTURE_CUBE_MAP);gl.uniform3f(q.uBR,...lens.r);gl.uniform3f(q.uBU,...lens.u);gl.uniform3f(q.uBF,...lens.f);gl.uniform1f(q.uPx,1/R);gl.uniform2f(q.uMid,0,0);
 gl.drawArrays(gl.TRIANGLE_STRIP,0,4);gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST)
}
hooks.solid.push({optic,transition:p=>st[p.id]?.sw>.5,draw(c,g,p){drawCrew(c,g,p);legs(c,g,p)},late(c,g,p){drawCrew(c,g,p,true)},own,sight(){if(aimed)sight(...aimed);aimed=null}});
hooks.soft.push({over(c,g,p){ghosts(c,g,p)}});
const bone=(id,b)=>{const o=st[id].B,k=b*12,J=R0.J[b];return axes([o[k],o[k+4],o[k+8]],[o[k+1],o[k+5],o[k+9]],[o[k+2],o[k+6],o[k+10]],[0,1,2].map(r=>o[k+r*4]*J[0]+o[k+r*4+1]*J[1]+o[k+r*4+2]*J[2]+o[k+r*4+3]))};
const API={showcase:null,thumbs,NAMES,MARK,SHELLS,PUMP,RGB,rgb,B,st,get gear(){return gear},get G(){return G},get crew(){return crew},draw,inView,begin,light,euler,axes,mul,at,dir,M4,T,add,sub,nrm,cross,dot,len,SHADE,tile,muzzle,screenFix,bodyHit,bone,fpv,fpPose,toWorld,gunVP,reset,advance,threw(id,kind){const s=st[id];s.throwT=.5;s.thrown=kind},onStep(f){steps=f},HOLD};return API
})();
