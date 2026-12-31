// THE LOOK. Fourteen finishing layers, each behind its own switch so it can be judged alone:
// pbr noise normal rough ao shadow sss rim hdri coat fog bloom blur aces
const look={pbr:1,noise:1,normal:1,rough:1,ao:1,shadow:1,sss:1,rim:1,hdri:1,coat:1,fog:1,bloom:1,blur:1,aces:1};
let fx=2,night=false,sceneNow=-1,freeScene=0,sunWay=Ci(-.62,.42,-.66).normalize(),headlight=null,lampPools=null,lampBulbs=null,skyU=null,envTex=null;
const chapterScene=[0,1,2,3,4];
const V3=(...a)=>Ci(...a);
// Radiance values are linear and unclamped. exposure feeds the filmic curve.
const scenes=[
 {label:'Golden hour',sun:[-.66,.36,-.66],light:[1.0,.77,.52],power:4.1,hemi:[.76,.79,.92,.62,.50,.40,1.06],zen:[.075,.205,.52],mid:[.36,.52,.80],hor:[1.12,.62,.36],glow:[1.3,.66,.27],fog:[.80,.55,.42],dens:.00200,dust:.55,lit:.16,neon:1.25,night:0,exp:1.02,stars:0},
 {label:'High noon',sun:[-.34,.86,-.38],light:[1.0,.95,.86],power:4.9,hemi:[.76,.83,.95,.52,.48,.42,1.12],zen:[.055,.20,.62],mid:[.24,.47,.88],hor:[.72,.84,.98],glow:[1.0,.92,.75],fog:[.64,.74,.86],dens:.00175,dust:.30,lit:.05,neon:.95,night:0,exp:.90,stars:0},
 {label:'Dusk',sun:[-.80,.16,-.58],light:[1.0,.46,.30],power:2.5,hemi:[.50,.42,.86,.46,.31,.36,.92],zen:[.045,.055,.24],mid:[.30,.17,.44],hor:[1.22,.36,.22],glow:[1.5,.42,.16],fog:[.50,.26,.31],dens:.0021,dust:.75,lit:1.15,neon:2.1,night:.65,exp:1.15,stars:.25},
 {label:'Night',sun:[-.42,.66,-.55],light:[.55,.68,1.0],power:.62,hemi:[.24,.32,.62,.30,.23,.24,.36],zen:[.006,.010,.032],mid:[.018,.026,.066],hor:[.105,.070,.095],glow:[.16,.20,.32],fog:[.060,.055,.085],dens:.0020,dust:.65,lit:1.7,neon:2.8,night:1,exp:1.32,stars:1},
 {label:'First light',sun:[.70,.20,-.62],light:[1.0,.62,.50],power:3.1,hemi:[.58,.60,.96,.58,.46,.48,1.0],zen:[.070,.130,.40],mid:[.46,.38,.60],hor:[1.20,.58,.46],glow:[1.4,.62,.38],fog:[.72,.50,.50],dens:.0021,dust:.85,lit:.8,neon:1.6,night:.35,exp:1.08,stars:.05}
];
// ---- Shared shader patches.
const U62={rim:{value:0},rimTint:{value:new $e(1,1,1)},sss:{value:0},grain:{value:0},wetless:{value:0},night:{value:0},hour:{value:1},town:{value:1},way:{value:new hn(0,1,0,0)},sunD:{value:Ci(0,1,0)},skyC:{value:Ci()},gnd:{value:Ci()},pbr:{value:1},grit:{value:null},cloud:{value:null},drift:{value:new _t(0,0)},sunXZ:{value:new _t(.6,.8)},lamps:{value:Array.from({length:12},()=>new hn(0,-99,0,0))},lampC:{value:Ci(1,.60,.25)}};
// The noise is worked out once, when the game loads, into two tiles that repeat without a seam. The road then only looks it up,
// so a phone can afford it, and the graphics card blends it cleanly with distance: no sparkle while you move.
function bakeNoise(){
 const rnd=(x,y,k)=>{let h=Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(k,1274126177)|0;h=Math.imul(h^h>>>13,1274126177);return ((h^h>>>16)>>>0)/4294967296};
 const vnT=(x,y,n,k)=>{const i=Math.floor(x),j=Math.floor(y);let f=x-i,g=y-j;f=f*f*(3-2*f);g=g*g*(3-2*g);const v=(a,b)=>rnd(((a%n)+n)%n,((b%n)+n)%n,k);return lerp(lerp(v(i,j),v(i+1,j),f),lerp(v(i,j+1),v(i+1,j+1),f),g)};
 const fbT=(x,y,n,k)=>.5*vnT(x,y,n,k)+.25*vnT(x*2,y*2,n*2,k+1)+.125*vnT(x*4,y*4,n*4,k+2)+.0625*vnT(x*8,y*8,n*8,k+3);
 // Stones: nearest seed in a wrapped grid, painted cell by cell.
 const stones=(size,n,k,shade)=>{const out=new Float32Array(size*size),q=n/size;for(let y=0;y<size;y++)for(let x=0;x<size;x++){const px=(x+.5)*q,py=(y+.5)*q,i=Math.floor(px),j=Math.floor(py);let best=9,id=0;for(let b=-1;b<=1;b++)for(let a=-1;a<=1;a++){const ci=(i+a+n)%n,cj=(j+b+n)%n,dx=i+a+.08+.84*rnd(ci,cj,k)-px,dy=j+b+.08+.84*rnd(ci,cj,k+9)-py,d=dx*dx+dy*dy;if(d<best){best=d;id=rnd(ci,cj,k+17)}}out[y*size+x]=shade(Math.sqrt(best),id)}return out};
 const S1=(a,b,v)=>{v=Dt((v-a)/(b-a),0,1);return v*v*(3-2*v)};
 const tile=(size,list)=>{const d=new Uint8Array(size*size*4);for(let i=0;i<size*size;i++)for(let c=0;c<4;c++)d[i*4+c]=Dt(list[c][i],0,1)*255;const t=new zi(document.createElement('canvas'));const cv=t.image;cv.width=cv.height=size;const g=cv.getContext('2d'),im=g.createImageData(size,size);
  // Canvas pixels lose colour where alpha is low, so the fourth channel is stored inside the third as a pair of tiles would be: only R, G, B carry data.
  for(let i=0;i<size*size;i++){im.data[i*4]=d[i*4];im.data[i*4+1]=d[i*4+1];im.data[i*4+2]=d[i*4+2];im.data[i*4+3]=255}g.putImageData(im,0,0);t.wrapS=t.wrapT=m0;t.anisotropy=8;t.needsUpdate=true;return t};
 const n1=512,coarse1=stones(n1,40,3,(d,id)=>{const e=(id*7)%1,m=1-S1(.20+.20*e,.42+.22*e,d),tone=id**3;return lerp(.36,lerp(.40,.78,tone),m)}),fine1=stones(n1,104,31,(d,id)=>.5+(1-S1(.25,.60,d))*.62*(id*id-.30)*.9);
 const chips=new Float32Array(n1*n1);for(let y=0;y<n1;y++)for(let x=0;x<n1;x++){const u=x/n1,v=y/n1;chips[y*n1+x]=.45*vnT(u*11,v*11,11,51)+.35*vnT(u*32,v*32,32,52)+.20*vnT(u*70,v*70,70,53)}
 const n2=256,ch=f=>{const o=new Float32Array(n2*n2);for(let y=0;y<n2;y++)for(let x=0;x<n2;x++)o[y*n2+x]=f(x/n2,y/n2);return o};
 const zero=new Float32Array(n1*n1);
 U62.grit.value=tile(n1,[coarse1,fine1,chips,zero]);U62.cloud.value=tile(n2,[ch((u,v)=>fbT(u*8,v*8,8,71)),ch((u,v)=>fbT(u*8,v*8,8,83)),ch((u,v)=>vnT(u*8,v*8,8,91)),zero])
}
const noiseGLSL=`
uniform sampler2D uGrit,uCloud;uniform vec2 uDrift;
float sunHole(vec2 p){float c=texture2D(uCloud,p*.0021+uDrift).r*.65+texture2D(uCloud,p*.0052+uDrift*1.7).g*.35;return mix(1.,.66,smoothstep(.47,.62,c));}
float cloud(vec2 p){return texture2D(uCloud,p*.125).r;}
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
// This hash stays random at any distance from the middle of the map, so fine grain never falls into a grid.
float hq(vec2 p){vec3 q=fract(vec3(mod(p,1021.).xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hq(i),hq(i+vec2(1,0)),f.x),mix(hq(i+vec2(0,1)),hq(i+1.),f.x),f.y);}
// Cells: distance to the nearest seed, to the next one, and the nearest seed's own number.
vec3 cel(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.,k=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(float(x),float(y)),c=i+g,d=g+.08+.84*vec2(hq(c),hq(c+19.7))-f;float l=dot(d,d);if(l<a){b=a;a=l;k=hq(c+5.3);}else if(l<b)b=l;}return vec3(sqrt(a),sqrt(b),k);}
float fbm(vec2 p){return .5*vn(p)+.25*vn(p*2.03+7.1)+.125*vn(p*4.1+3.7)+.0625*vn(p*8.3);}`;
// What a car body mirrors: the road under it, the two rows of buildings beside it (fixed to the world, so they slide
// along the paint as you drive) and open sky above the roofline.
const streetGLSL=`
varying vec3 vS62;uniform float uNight,uTown,uPbr;uniform vec4 uWay;uniform vec3 uSun62,uSky62,uGnd62;
float hs62(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec4 street62(vec3 o,vec3 r,float soft){
 float len=max(length(r.xz),1e-3);
 vec2 way=uWay.xy,side=vec2(-way.y,way.x);float across=dot(r.xz,side),along=dot(r.xz,way);
 vec3 far=mix(uSky62*.55,uGnd62,.5);
 if(r.y<0.){
  float t=max(o.y,.06)/max(-r.y,1e-3);float d=t*len;vec3 g=uGnd62*mix(.30,1.,smoothstep(.15,1.9,d));
  float lane=dot(o.xz+r.xz*t,side)-uWay.z;float mark=smoothstep(.24,.10,abs(abs(lane)-.28))*step(.5,uTown);g=mix(g,uGnd62*3.2,mark*.5*(1.-smoothstep(4.,16.,d)));
  return vec4(mix(g,far,smoothstep(8.,60.,d)),1.);}
 float t=17./max(abs(across),1e-3),y=o.y+r.y*t,a=dot(o.xz,way)+along*t,hand=sign(across);
 float cell=floor(a/14.),k=hs62(vec2(cell,hand+3.)),roof=(5.5+k*k*26.)*uTown+.4;
 float e=.35+soft*t*.55+fwidth(y);float m=1.-smoothstep(roof-e,roof+e,y);if(m<.004)return vec4(0.);
 vec3 base=mix(mix(vec3(.42,.19,.13),vec3(.50,.45,.38),step(.35,hs62(vec2(cell,hand+9.)))),vec3(.16,.20,.25),step(.72,hs62(vec2(cell,hand+5.))));
 float sun=max(0.,dot(vec3(side.x,0.,side.y)*-hand,uSun62));vec3 c=base*(uSky62*.55+uGnd62*(1.2+5.*sun));
 vec2 q=vec2(a/3.6,y/3.5),f=fract(q);float w=fwidth(q.x)+fwidth(q.y)*.7+soft*1.4,keep=1.-smoothstep(.35,1.1,w);
 float win=smoothstep(.16,.24,f.x)*smoothstep(.84,.76,f.x)*smoothstep(.22,.32,f.y)*smoothstep(.90,.80,f.y);
 float on=step(hs62(floor(q)+hand*7.),.08+.40*uNight);vec3 pane=mix(uSky62*.35,vec3(1.,.72,.42)*(.55+.9*uNight),on);
 c=mix(c,mix(base*uSky62*.4+vec3(1.,.72,.42)*.16*uNight,mix(c,pane,win),keep),mix(.45,1.,keep));
 float shop=1.-smoothstep(3.4,4.2,y);float n=hs62(vec2(floor(a/7.),hand+1.));
 vec3 neon=.5+.5*cos(6.283*(n+vec3(0.,.33,.67)));vec3 front=mix(vec3(.9,.72,.5),vec3(.75,.85,.95),step(.6,n))*(.32+.85*uNight);
 front=mix(front*.25,front,smoothstep(.05,.14,fract(a/7.))*step(.5,y));front=mix(front,neon*(.30+1.7*uNight),smoothstep(2.9,3.1,y)*(1.-keep*.2));
 c=mix(c,front,shop*uTown);
 return vec4(mix(c,far,smoothstep(60.,240.,t*len)),m*(1.-smoothstep(90.,300.,t*len)));}
`;
function patch(m,opt){
 if(!m||m.userData.patched)return m;m.userData.patched=true;
 m.onBeforeCompile=sh=>{
  sh.uniforms.uRim=U62.rim;sh.uniforms.uRimTint=U62.rimTint;sh.uniforms.uSSS=U62.sss;sh.uniforms.uGrain=U62.grain;sh.uniforms.uGrit=U62.grit;sh.uniforms.uCloud=U62.cloud;sh.uniforms.uDrift=U62.drift;
  if(opt.grain){
   sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vW62;').replace('#include <project_vertex>','#include <project_vertex>\nvec4 w62=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nw62=instanceMatrix*w62;\n#endif\nvW62=(modelMatrix*w62).xyz;');
   sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vW62;uniform float uGrain;'+noiseGLSL+(opt.wear?wearGLSL:''))
    .replace('#include <color_fragment>','#include <color_fragment>\nfloat n62=.5,f62=.5;if(uGrain>0.){'+(opt.grain==='wall'?'}':'n62=cloud(vW62.xz*'+(opt.grain==='road'||opt.grain==='mark'?'.085':'.045')+')*1.066;f62=texture2D(uCloud,vW62.xz*.3375).b;diffuseColor.rgb*=mix(1.,'+(opt.grain==='turf'?'.62+.78*n62-.10*f62':opt.grain==='road'?'.70+.62*n62-.09*f62':'.80+.42*n62-.05*f62')+',uGrain);}'))
    .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+uGrain*(.30*(n62-.5)-.05*f62),.05,1.);'+(opt.wear==='road'?'\nroughnessFactor=mix(roughnessFactor,.70,tar62);':''))
  }
  if(opt.grain){sh.fragmentShader=sh.fragmentShader.replace('#include <lights_fragment_end>','#include <lights_fragment_end>\nif(uGrain>0.){float hole=sunHole(vW62.xz);reflectedLight.directDiffuse*=hole;reflectedLight.directSpecular*=hole;'+(opt.wear==='road'||opt.wear==='walk'?'reflectedLight.indirectDiffuse=mix(reflectedLight.indirectDiffuse,mix(reflectedLight.indirectDiffuse,vec3(dot(reflectedLight.indirectDiffuse,vec3(.2126,.7152,.0722)))*vec3(1.03,1.,.98),.62)*'+(opt.wear==='road'?'1.75':'1.55')+',uGrain);':'')+'}')}
  if(opt.grain==='turf')sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
  {vec2 q=vW62.xz;vec3 b1=texture2D(map,q*.41).rgb,b2=texture2D(map,mat2(.6,.8,-.8,.6)*q*.67).rgb;vec3 n9=texture2D(uCloud,q*.062).rgb;float n1=n9.r,n2=n9.g,near=1.-smoothstep(.02,.10,fwidth(q.x)+fwidth(q.y));
   vec3 blade=mix(b1,b2,smoothstep(.4,.6,n2))/vec3(.105,.140,.046);diffuseColor.rgb*=mix(vec3(1.),blade,uGrain*(.45+.45*near));
   diffuseColor.rgb*=mix(vec3(1.),mix(vec3(1.10,1.0,.68),vec3(.78,.88,.72),smoothstep(.36,.60,n1)),uGrain);
   float bare=smoothstep(.60,.70,n1*.55+n2*.45);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.155,.110,.068)*(.35+5.*b1.g),uGrain*bare*.85);}`);
  if(opt.wear){sh.uniforms.uWear=U62w[opt.wear];sh.uniforms.uSunXZ=U62.sunXZ}
  if(opt.trim){sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vW62;').replace('#include <project_vertex>','#include <project_vertex>\nvec4 w62=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nw62=instanceMatrix*w62;\n#endif\nvW62=(modelMatrix*w62).xyz;');sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vW62;uniform float uGrain;uniform sampler2D uCloud,uWear;').replace('#include <map_fragment>','#include <map_fragment>'+trimWear)}
  if(opt.grain==='wall')sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
  // Walls are cast, laid and weathered: sand in the face, soot that runs down from every ledge, damp at the foot.
  {float h=vW62.x+vW62.z;vec3 g1=texture2D(uGrit,vec2(h,vW62.y)*.55).rgb,g2=texture2D(uGrit,vec2(h,vW62.y)*.17+.3).rgb;vec3 soot9=texture2D(uCloud,vec2(h,vW62.y)*.03).rgb;float run=texture2D(uCloud,vec2(h*.16,vW62.y*.011)).r,soot=smoothstep(.44,.66,run*.7+soot9.g*.3),foot=1.-smoothstep(.0,2.2,vW62.y+run*1.2);
   diffuseColor.rgb*=1.+uGrain*(.62*(g1.g-.485)+.34*(g2.b-.5)+.30*(g2.r*2.15-1.));diffuseColor.rgb*=1.-uGrain*(.24*soot+.10*foot);`+wallWear(opt.win,opt.wall)+'}');
  if(opt.grain==='road')sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
  // Asphalt: broken stone of mixed size and tone set in black tar, worn patches, old oil. Resolved up close, averaged away with distance.
  {vec2 q=vW62.xz;mat2 T=mat2(.80,.60,-.60,.80);
   // 1.18 m tiles, a second turn of the same tile at another scale, and wear between them, so no repeat shows.
   vec3 a=texture2D(uGrit,T*q*.85).rgb,b=texture2D(uGrit,q*T*.19+.37).rgb;vec3 c1=texture2D(uCloud,q*.069+.31).rgb,c2=texture2D(uCloud,q*.144+.17).rgb;
   float bald=smoothstep(.35,.75,c1.g);
   float st=a.r*2.15;
   diffuseColor.rgb*=mix(vec3(1.),vec3(st)*mix(vec3(.96,.98,1.04),vec3(1.05,1.01,.95),smoothstep(.8,1.5,st)),uGrain*(.62+.38*bald));
   diffuseColor.rgb*=1.+uGrain*(1.35*(a.g-.485)+.62*(b.g-.485)+.34*(c2.r-.47));`+roadWear+'}');
  if(opt.skin){
   const o9=m.userData.own||{},f9=o9.flip,fc=f9?new $e(f9[0]):{r:0,g:0,b:0};sh.uniforms.uGlaze={value:o9.glaze??3.1};sh.uniforms.uFlake={value:o9.flake||0};sh.uniforms.uFlip={value:[fc.r,fc.g,fc.b,f9?f9[1]:0]};
   // The colour that shows as the panel turns away, and flake that glitters up close and settles with distance.
   sh.fragmentShader=sh.fragmentShader.replace('#include <lights_physical_fragment>',`{float nv=saturate(dot(normalize(normal),normalize(vViewPosition)));diffuseColor.rgb=mix(diffuseColor.rgb,uFlip.rgb,uFlip.a*pow(1.-nv,1.6)*.85);
    if(uFlake>0.){vec3 q=vK62*230.;float w=length(fwidth(q));if(w<2.2){vec3 i=floor(q);float h=fract(sin(dot(i,vec3(12.9,78.2,37.7)))*43758.5),a=fract(h*57.3+dot(normalize(vViewPosition),vec3(9.,7.,5.)));diffuseColor.rgb*=1.+uFlake*2.2*step(.86,h)*smoothstep(.5,1.,a)*(1.-smoothstep(.8,2.2,w));}}}
   #include <lights_physical_fragment>`);
   sh.uniforms.uSkin=m.userData.skin62.map;sh.uniforms.uSkinOn=m.userData.skin62.on;
   sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vK62,vKn62;').replace('#include <begin_vertex>','#include <begin_vertex>\nvK62=position;vKn62=normal;');
   sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vK62,vKn62;uniform sampler2D uSkin;uniform float uSkinOn,uGlaze,uFlake;uniform vec4 uFlip;').replace('#include <color_fragment>',`#include <color_fragment>
   if(uSkinOn>.5){vec3 k=vK62,n=normalize(vKn62);vec2 px;float S=365.714;
    if(n.y>.62)px=vec2((k.z+2.8)*S,1120.+(1.028-k.x)*S);
    else if(abs(n.z)>.74)px=n.z<0.?vec2((1.4-k.x)*S,1872.+(1.55-k.y)*S):vec2(1024.+(1.4+k.x)*S,1872.+(1.55-k.y)*S);
    else px=k.x<0.?vec2((k.z+2.8)*S,(1.55-k.y)*S):vec2((2.8-k.z)*S,560.+(1.55-k.y)*S);
    vec4 s62k=textureLod(uSkin,vec2(px.x/2048.,1.-px.y/2432.),max(0.,log2(length(fwidth(k))*S*.7)));diffuseColor.rgb=mix(diffuseColor.rgb,s62k.rgb,s62k.a);}`)
  }
  if(opt.leafy)sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb/=max(diffuseColor.a,.30);{vec2 d6=fwidth(vMapUv)*1024.;diffuseColor.a*=1.+.30*clamp(log2(max(d6.x,d6.y)),0.,3.);}');
  if(opt.leafy)sh.fragmentShader=sh.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n#ifdef DOUBLE_SIDED\nnormal*=faceDirection;\n#ifdef USE_NORMALMAP_TANGENTSPACE\ntbn[2]=normal;\n#endif\n#endif');
  if(opt.leafy){sh.uniforms.uWind=U62w.t;sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform float uWind;').replace('#include <begin_vertex>','#include <begin_vertex>\n{vec3 o6=vec3(0.);\n#ifdef USE_INSTANCING\no6=instanceMatrix[3].xyz;\n#endif\nfloat h6=smoothstep(.2,5.,position.y);transformed.x+=(sin(uWind*.9+o6.x*.21+position.y*.35)*.055+sin(uWind*2.7+position.z*2.1+o6.z)*.014)*h6;transformed.z+=(cos(uWind*.7+o6.z*.19+position.y*.3)*.045+sin(uWind*3.1+position.x*2.3)*.012)*h6;}')};
  if(opt.rooms){
   sh.uniforms.uNight=U62.night;sh.uniforms.uHour=U62.hour;
   sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vN62;').replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nvN62=normal;');
   sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vN62;uniform float uNight,uHour;')
    .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    float pane62=0.;
    #ifdef USE_ROUGHNESSMAP
    pane62=1.-smoothstep(.20,.34,texture2D(roughnessMap,vRoughnessMapUv).g);
    #endif
    diffuseColor.rgb*=mix(1.,.10,pane62);`)
    .replace('#include <emissivemap_fragment>',`
    #ifdef USE_ROUGHNESSMAP
    if(pane62>.02){
     vec3 Nn=normalize(vN62),T=normalize(cross(vec3(0.,1.,0.),Nn)),V=normalize(vW62-cameraPosition);float dist=distance(vW62,cameraPosition);
     vec2 bay=vRoughnessMapUv*4.,f=fract(bay);vec3 R=vec3(3.6,3.5,4.2),p=vec3(f.x*3.6,f.y*3.5,0.),d=vec3(dot(V,T),V.y,max(.06,-dot(V,Nn)));
     vec3 q=vec3(((d.x>0.?R.x:0.)-p.x)/(abs(d.x)<1e-4?1e-4:d.x),((d.y>0.?R.y:0.)-p.y)/(abs(d.y)<1e-4?1e-4:d.y),R.z/d.z);float k=min(q.x,min(q.y,q.z));vec3 h=p+d*k;
     float along=dot(vW62,T)-p.x,lev=floor((vW62.y-p.y)/3.5+.5);vec2 id=vec2(floor(along/3.6+.5)+dot(Nn,vec3(17.,0.,41.)),lev);float a=h21(id),b=h21(id+7.7),c2=h21(vec2(lev,floor(along/14.4))+3.1);
     float on=step(a*.72+c2*.28,.10+.36*uNight);vec3 wall=mix(vec3(.56,.47,.36),mix(vec3(.40,.47,.52),vec3(.60,.52,.44),b),h21(id+2.2));vec3 c=wall;
     if(k==q.z){c*=.86;vec2 w=h.xy;if(w.x>2.45&&w.x<3.25&&w.y<2.2)c*=.42;vec2 g=abs(w-vec2(1.15,1.75))-vec2(.42,.30);if(max(g.x,g.y)<0.)c=mix(vec3(.75,.30,.20),vec3(.15,.32,.48),h21(id+5.5));if(w.y<.85&&w.x<1.9)c=mix(vec3(.24,.15,.10),vec3(.16,.20,.26),b);}
     else if(k==q.y){if(d.y>0.){c=vec3(.66);vec2 l=abs(h.xz-vec2(1.8,1.7))-vec2(.55,.10);if(max(l.x,l.y)<0.)c=vec3(5.);}else c=mix(vec3(.20,.12,.07),vec3(.22,.22,.24),b);}
     else c*=.66;
     c*=mix(1.,.45,h.z/R.z);c=mix(c,wall*.62,smoothstep(120.,260.,dist));
     vec3 bulb=mix(vec3(1.,.66,.34),vec3(.80,.92,1.),step(.74,b));vec3 room=c*mix(vec3(.035,.045,.060)*uHour,bulb*(.55+.75*uNight),on);
     float drop=b>.42?(b-.42)*1.35:0.;float cloth=step(1.-drop,f.y);room=mix(room,mix(vec3(.10),vec3(.62,.52,.40),h21(id+9.))*(on>.5?bulb*(.30+.5*uNight):vec3(.13)*uHour),cloth);
     float side=step(.80,a)*(1.-smoothstep(.12,.16,min(f.x,1.-f.x)-.06));room=mix(room,vec3(.30,.20,.16)*(on>.5?.55:.10),side);
     totalEmissiveRadiance=room*pane62;}else totalEmissiveRadiance=vec3(0.);
    #else
    totalEmissiveRadiance=vec3(0.);
    #endif
`)
  }
  if(opt.street){
   sh.uniforms.uPbr=U62.pbr;sh.uniforms.uNight=U62.night;sh.uniforms.uTown=U62.town;sh.uniforms.uWay=U62.way;sh.uniforms.uSun62=U62.sunD;sh.uniforms.uSky62=U62.skyC;sh.uniforms.uGnd62=U62.gnd;
   sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vS62;').replace('#include <project_vertex>','#include <project_vertex>\nvec4 s62=vec4(transformed,1.);\n#ifdef USE_INSTANCING\ns62=instanceMatrix*s62;\n#endif\nvS62=(modelMatrix*s62).xyz;');
   sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\n'+streetGLSL).replace('#include <lights_fragment_maps>',`#include <lights_fragment_maps>
#if defined(USE_ENVMAP)&&defined(RE_IndirectSpecular)
 {vec3 v62=normalize(vViewPosition),r62=inverseTransformDirection(reflect(-v62,normal),viewMatrix);vec4 m62=street62(vS62,r62,material.roughness*.8);radiance=mix(radiance,m62.rgb*${opt.street},m62.a);
 radiance*=uPbr;
 #ifdef USE_CLEARCOAT
 r62=inverseTransformDirection(reflect(-v62,clearcoatNormal),viewMatrix);m62=street62(vS62,r62,.02);clearcoatRadiance=mix(clearcoatRadiance,m62.rgb*${opt.street},m62.a)${opt.skin?'*mix(1.05,uGlaze,smoothstep(.06,.50,r62.y))':''};
 #endif
 }
#endif`)
  }
  if(opt.lamps){
   sh.uniforms.uLamp=U62.lamps;sh.uniforms.uLampC=U62.lampC;
   sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vL62;').replace('#include <project_vertex>','#include <project_vertex>\nvec4 l62=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nl62=instanceMatrix*l62;\n#endif\nvL62=(modelMatrix*l62).xyz;');
   // Sodium street lamps: the twelve nearest really light the road, the walls and the bodywork.
   sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vL62;uniform vec4 uLamp[12];uniform vec3 uLampC;').replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
   if(uLampC.r>.01){vec3 nL=inverseTransformDirection(normal,viewMatrix),vL=normalize(vL62-cameraPosition),rL=reflect(vL,nL);vec3 sum=vec3(0.);float gl=0.;
    for(int i=0;i<12;i++){vec3 L=uLamp[i].xyz-vL62;float d2=dot(L,L);if(uLamp[i].w<.01||d2>1200.)continue;float d=sqrt(d2);L/=d;float cone=smoothstep(.12,.80,L.y);float at=uLamp[i].w*cone/(1.+d2*.014)*(1.-smoothstep(600.,1200.,d2));sum+=max(0.,dot(nL,L)*.85+.15)*at;gl+=pow(max(0.,dot(rL,L)),mix(420.,12.,material.roughness))*at*(1.-material.roughness);}
    reflectedLight.directDiffuse+=diffuseColor.rgb*uLampC*sum;reflectedLight.directSpecular+=uLampC*gl*${opt.lamps};}`)
  }
  if(opt.grain==='walk')sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
  // Pavement history: spills, gum, hairline cracks that run and die out, sand in the concrete, dirt that never washes out.
  {vec2 q=vW62.xz;vec3 k1=texture2D(uCloud,q*.0388+.3).rgb,k2=texture2D(uCloud,q*.1625+.7).rgb;float st=smoothstep(.40,.62,k1.r),dk=smoothstep(.50,.66,k2.g);diffuseColor.rgb*=mix(vec3(1.),vec3(.76,.72,.66),uGrain*(.70*st+.45*dk));
   vec3 s1=texture2D(uGrit,q*1.35).rgb,s2=texture2D(uGrit,q*.74+.21).rgb;diffuseColor.rgb*=1.+uGrain*(.62*(s1.g-.485)+.20*(s2.b-.5)+.22*(s2.g-.485));`+walkWear(opt.slab)+'}');
  if(opt.grain==='mark')sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nfloat gone62=0.;').replace('#include <roughnessmap_fragment>','diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.034,.034,.036),gone62);\n#include <roughnessmap_fragment>').replace('#include <map_fragment>',`#include <map_fragment>
  // Road paint: chipped off the high stones first, thin where tires cross it, never a clean stencil.
  {vec2 q=vW62.xz;vec3 c1=texture2D(uCloud,q*.056+.2).rgb;float w=fwidth(q.x)+fwidth(q.y),near=1.-smoothstep(.012,.045,w),old=smoothstep(.30,.72,c1.b*.7+c1.r*.3);
   float chip=texture2D(uGrit,q*1.18).b;float gone=mix(.05+.24*old,smoothstep(.62-.17*old,.67-.17*old,chip),near);
   diffuseColor.rgb*=1.-uGrain*.14*c1.g;gone62=uGrain*gone*.92;}`);
  let add='';
  if(opt.sss)add+=`
#if NUM_DIR_LIGHTS>0
 {vec3 L=directionalLights[0].direction,V=normalize(vViewPosition);float nl=dot(normal,L);
 float back=pow(saturate(dot(V,-normalize(L+normal*.4))),3.);float wrap=saturate((nl+.45)/1.45)-saturate(nl);
 reflectedLight.directDiffuse+=uSSS*directionalLights[0].color*diffuseColor.rgb*vec3(${opt.sss})*(back*${opt.thin||'.9'}+wrap*.42);}
#endif`;
  if(add)sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform float uSSS;').replace('#include <lights_fragment_end>','#include <lights_fragment_end>'+add);
  if(opt.rim)sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform float uRim;uniform vec3 uRimTint;').replace('#include <opaque_fragment>','{float fr=pow(1.-saturate(dot(normalize(normal),normalize(vViewPosition))),5.)*1.35;float up=1.-.88*smoothstep(.30,.80,inverseTransformDirection(normalize(normal),viewMatrix).y);outgoingLight+=uRim*uRimTint*fr*up*'+opt.rim+';}\n#include <opaque_fragment>')
 };
 m.customProgramCacheKey=()=>'hc62'+JSON.stringify(opt);m.needsUpdate=true;return m
}
// Relief canvases become tangent-space normal maps and glass/wall roughness maps.
function deriveMaps(relief,strength,glassy,wall){
 const c=relief.image,w=c.width,h=c.height,src=c.getContext('2d').getImageData(0,0,w,h).data;
 const H=(x,y)=>src[(((y+h)%h)*w+(x+w)%w)*4]/255;
 const normal=printSurface(w,h,g=>{const im=g.createImageData(w,h),d=im.data;for(let y=0;y<h;y++)for(let x=0;x<w;x++){const dx=(H(x-1,y)-H(x+1,y))*strength,dy=(H(x,y+1)-H(x,y-1))*strength,l=1/Math.hypot(dx,dy,1),i=(y*w+x)*4;d[i]=(dx*l*.5+.5)*255;d[i+1]=(-dy*l*.5+.5)*255;d[i+2]=(l*.5+.5)*255;d[i+3]=255}g.putImageData(im,0,0)},true);
 const rough=printSurface(w,h,g=>{const im=g.createImageData(w,h),d=im.data;for(let i=0;i<w*h;i++){const v=src[i*4]/255,r=v<.24?glassy:wall-.10*v;d[i*4]=255;d[i*4+1]=r*255;d[i*4+2]=v<.24?90:0;d[i*4+3]=255}g.putImageData(im,0,0)},true);
 return [wrapTex(normal),wrapTex(rough)]
}
// A granular height field shared by asphalt and concrete.
function gritMap(size,bumps){return printSurface(size,size,g=>{const im=g.createImageData(size,size),d=im.data,a=new Float32Array(size*size);for(let i=0;i<a.length;i++)a[i]=.42+.2*Ai();
 for(let k=0;k<bumps;k++){const x=Ai()*size|0,y=Ai()*size|0,r=1+Ai()*2.4,v=.15+.4*Ai();for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++){const q=Hi(i,j)/r;if(q<1){const n=((y+j+size)%size)*size+(x+i+size)%size;a[n]=lt(a[n],.5+v*Math.sqrt(1-q*q))}}}
 for(let i=0;i<a.length;i++){d[i*4]=d[i*4+1]=d[i*4+2]=a[i]*255;d[i*4+3]=255}g.putImageData(im,0,0)},true)}
const surfaces=[];
function dressMaterials(){
 bakeNoise();bakeWear();
 const M=cityMats;
 for(const m of M.facades){const [n,r]=deriveMaps(m.userData.relief,m.userData.kind==='shop'?2.2:2.8,m.userData.glassy,m.userData.kind==='shop'?.7:.9);surfaces.push({m,n,r,flatRough:m.roughness,flatMetal:m.metalness,scale:1});const i9=M.facades.indexOf(m),[wx,wy,ww,wh]=[[3,5,122,112],[28,20,72,92],[20,22,88,82],[22,26,84,72],[34,18,60,34]][i9];patch(m,{grain:'wall',rooms:1,lamps:'.4',wear:'wall',wall:i9,win:[(wx-3)/128,1-(wy+wh+3)/128,(wx+ww+3)/128,1-(wy-3)/128]})}
 const [an,ar]=deriveMaps(gritMap(512,9000),1.7,.5,.98);an.repeat.set(5,5);ar.repeat.set(5,5);
 for(const [m,k,rough] of [[M.asphalt,.34,.92],[M.concrete,.32,.95],[M.paving,.28,.9]]){surfaces.push({m,n:an,r:ar,flatRough:rough,flatMetal:0,scale:k,keepRough:rough});patch(m,{grain:m===M.asphalt?'road':'walk',lamps:m===M.asphalt?'1.1':'.5',wear:m===M.asphalt?'road':'walk',slab:m===M.paving?1:0})}
 for(const m of [M.brick,M.block]){const [n,r]=deriveMaps(m.userData.relief,1.6,.8,.95);surfaces.push({m,n,r,flatRough:.9,flatMetal:0,scale:.8,keepRough:.92});patch(m,{grain:'wall',lamps:'.2',wear:'wall',wall:m===M.brick?2:5})}
 patch(M.grass,{grain:'turf',lamps:'.1'});patch(M.plain,{rim:'.25',lamps:'.3',trim:1,wear:'wall'});for(const b9 of [M.bark,M.palmBark])patch(b9,{lamps:'.1'});patch(M.paint,{grain:'mark',lamps:'.2'});patch(M.blade,{lamps:'.1',sss:'.7,.75,.3',thin:'.7'});patch(M.leaf,{leafy:1,lamps:'.1',sss:'.75,.80,.22',thin:'.9'});patch(M.frond,{leafy:1,lamps:'.1',sss:'.60,.62,.20',thin:'.8'});
 patch(crowdParts.skinMat,{sss:'1.05,.48,.34',thin:'.5',rim:'.55'});
 const paints=new Set();for(const c of allCars())paints.add(c.paint);
 const flake=printSurface(256,256,g=>{const im=g.createImageData(256,256),d=im.data;for(let i=0;i<65536;i++){const a=Ai()*7,r=Math.sqrt(Ai())*62;d[i*4]=128+wt(a)*r;d[i*4+1]=128+ze(a)*r;d[i*4+2]=236;d[i*4+3]=255}g.putImageData(im,0,0)},true);wrapTex(flake,22);
 look.paints=[...paints];look.flake=flake;for(const p of paints){p.userData.skin62={map:{value:null},on:{value:0}};patch(p,{rim:'.30',street:'1.15',lamps:'2.6',skin:1})};
 // Chrome, wheels and window glass mirror the same street.
 const shiny=new Set();for(const c of allCars())c.traverse(o=>{const m=o.material;if(m&&m.isMeshStandardMaterial&&!m.userData.patched&&(m.metalness>=.4||m===c.smoke))shiny.add(m)});
 for(const c of allCars())if(c.smoke){c.smoke.roughness=.035;c.smoke.metalness=.62;c.smoke.envMapIntensity=1.5}
 for(const m of shiny)patch(m,{rim:'.4',street:'1.55',lamps:'2.'});
 patch(cabinMat,{sss:'1.35,.62,.42',thin:'.4'})
}
function dressDriver(){driver?.traverse(o=>{if(!o.isMesh)return;const m=o.material,skin=/Body|Head|Skin/i.test(m.name+o.name);patch(m,skin?{sss:'.40,.15,.10',thin:'.45',rim:'.5'}:{rim:'.7'})})}
// ---- Sky and radiance environment from one model.
// Clouds are part of the light: they shade and brighten what the paint, chrome and glass pick up, and what fills the shadows.
const cloudN=(x,y)=>{const i=Math.floor(x),j=Math.floor(y);let f=x-i,g=y-j;f=f*f*(3-2*f);g=g*g*(3-2*g);const v=(a,b)=>{const h=ze(a*127.1+b*311.7)*43758.5453;return h-Math.floor(h)};return lerp(lerp(v(i,j),v(i+1,j),f),lerp(v(i,j+1),v(i+1,j+1),f),g)};
const cloudAt=d=>{if(d.y<.02)return 0;const s1=1/(d.y+.16),x=d.x*s1*1.5+3,y=d.z*s1*1.5+7,n=.55*cloudN(x,y)+.28*cloudN(x*2.3,y*2.3)+.17*cloudN(x*5.1,y*5.1);return ease(.47,.66,n)*jt(1,d.y*6)};
function skyRadiance(q,d,out){
 const k9=cloudAt(d);
 const h=lt(0,d.y),sd=lt(0,d.x*sunWay.x+d.y*sunWay.y+d.z*sunWay.z),k1=ease(-.05,.34,h),k2=ease(.10,.95,h);
 for(let i=0;i<3;i++){let v=lerp(lerp(q.hor[i],q.mid[i],k1),q.zen[i],k2)+q.glow[i]*(.42*sd**8+1.1*sd**260);if(d.y<0)v=lerp(q.hor[i]*.34,q.fog[i]*.10,jt(1,-d.y*5));if(d.y>.02&&k9>0)v=lerp(v,(q.hor[i]*.55+q.mid[i]*.30+.10*(1-q.night))*(.55+.75*lt(0,sd))+q.glow[i]*.42*lt(0,sd)**6*(1-k9*.5),k9);out[i]=v}
 return out
}
const halfOf=(()=>{const f=new Float32Array(1),b=new Uint32Array(f.buffer);return v=>{f[0]=v;const x=b[0],s1=x>>16&0x8000,e1=(x>>23&255)-112,m=x&0x7fffff;return e1<=0?s1:e1>=31?s1|0x7bff:s1|e1<<10|m>>13}})();
function buildEnvironment(q){
 const w=256,h=128,px=new Uint16Array(w*h*4),d=Ci(),c=[0,0,0],hd=look.hdri,rnd=(()=>{let n=77;return()=>(n=n*16807%2147483647)/2147483647})();
 const towers=[];for(let i=0;i<54;i++)towers.push([rnd()*w,3+rnd()*7,.5+rnd()*12,rnd()]);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const v=(y+.5)/h,u=(x+.5)/w,ph=(u-.5)*2*Ke,th=(v-.5)*Ke,ct=wt(th);d.set(wt(ph)*ct,ze(th),ze(ph)*ct);skyRadiance(q,d,c);
  const sd=d.dot(sunWay);if(sd>.9965)for(let i=0;i<3;i++)c[i]+=q.light[i]*q.power*(hd?17:.4);
  // Buildings and lit windows around the horizon give the paint something to mirror.
  if(d.y>-.02)for(const t of towers)if(ot(x-t[0])<t[1]&&d.y*70<t[2]){const lit=((x*7+y*13)%11)<2?q.lit*1.4:0;for(let i=0;i<3;i++)c[i]=c[i]*.22+lit*[1,.68,.36][i]}
  const o=(y*w+x)*4;for(let i=0;i<3;i++)px[o+i]=halfOf(hd?c[i]:0);px[o+3]=halfOf(1)
 }
 envTex?.dispose();envTex=new Oc(px,w,h,qi,Cs);envTex.mapping=da;envTex.magFilter=envTex.minFilter=wi;envTex.needsUpdate=true;s.environment=envTex;s.environmentIntensity=q.night===1?1.5:1.0
}
function environment(){
 const v3=()=>({value:Ci()});skyU={zen:v3(),mid:v3(),hor:v3(),glow:v3(),sunD:v3(),stars:{value:0},time:{value:0},dark:{value:0},uSky:{value:null},uSkyOn:{value:0}};
 sky=new Dn(new g0(2500,48,28),new r0({uniforms:skyU,side:si,depthWrite:false,vertexShader:'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.99999;}',fragmentShader:`
 varying vec3 dir;uniform vec3 zen,mid,hor,glow,sunD;uniform float stars,time,dark,uSkyOn;uniform sampler2D uSky;`+`
 float hash(vec2 p){return fract(sin(dot(p,vec2(41.1,327.13)))*3912.77);}
 float haze(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
 void main(){
 vec3 d=normalize(dir);float h=max(0.,d.y);
 vec3 col=mix(mix(hor,mid,smoothstep(-.05,.34,h)),zen,smoothstep(.10,.95,h));
 float sd=max(0.,dot(d,sunD));
 vec2 v=d.xz*vec2(2.,4.)/(h+.085)+time*.004;float cl=.56*haze(v)+.26*haze(2.5*v)+.12*haze(6.*v)+.06*haze(18.*v);
 vec3 cloud=mix(hor*.62+mid*.25,vec3(1.02,.92,.86)*(.25+.75*(1.-dark))+glow*.28,cl);
 col=mix(col,cloud,.74*smoothstep(.48,.78,cl)*smoothstep(.02,.14,h)*(1.-.72*dark));
 col+=glow*(.42*pow(sd,8.)+1.2*pow(sd,260.)+16.*smoothstep(.99962,.99974,sd));
 vec2 g=d.xz/(h+.22)*90.;float st=step(.9965,hash(floor(g)))*smoothstep(.45,.0,length(fract(g)-.5));col+=stars*st*smoothstep(.05,.3,h)*vec3(.9,.95,1.1);
 if(uSkyOn>.5){vec3 k9=normalize(dir);col=texture2D(uSky,vec2(atan(k9.z,k9.x)*.15915494+.5,asin(clamp(k9.y,-1.,1.))*.31830989+.5)).rgb*mix(1.,.35,stars);}gl_FragColor=vec4(col,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`}));
 sky.frustumCulled=false;sky.renderOrder=-5;s.add(sky);
 s.fog=new xa(0xd9b7a8,.00125);
 sun=new F0(0xffdfb2,3.12);skyFill=new Ns(0xd6e9ff,0xe4b995,1);s.add(sun,sun.target,skyFill);
 sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-58,right:58,bottom:-58,top:58,near:1,far:300});
 sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0003;sun.shadow.normalBias=.14;
 headlight=new Qo(0xe6efff,0,78,.52,.75,1.25);s.add(headlight,headlight.target);
 s.add(laneLine);laneLine.frustumCulled=false;laneLine.count=0
}
let skyFill=null;
function buildLampLight(){
 const lamps=[...propKinds.lamp.items,...propKinds.lampRoad.items],n=lamps.length;
 lampPools=new as(new Er(1,1),new Gn({map:lightDisc,color:0xffb768,transparent:true,opacity:.0,depthWrite:false,blending:xr}),n);lampBulbs=new as(new ss(1,1,1),new Gn({color:0xffd9a0}),n);
 lamps.forEach((o,i)=>{const x=o.x-3.1*wt(o.yaw)*o.scale,z=o.z+3.1*ze(o.yaw)*o.scale;o.lampAt=i;
  tmp.position.set(x,groundAt(x,z)+.10,z);tmp.rotation.set(-Ke/2,0,0);tmp.scale.set(21,21,1);tmp.updateMatrix();lampPools.setMatrixAt(i,tmp.matrix);
  tmp.position.set(x,o.y+8.93*o.scale,z);tmp.rotation.set(0,o.yaw,0);tmp.scale.set(.95,.07,.32);tmp.updateMatrix();lampBulbs.setMatrixAt(i,tmp.matrix)});
 for(const m of [lampPools,lampBulbs]){m.frustumCulled=false;m.renderOrder=1;s.add(m)}
 buildLampLight.home=lamps.map((o,i)=>{const a=tmp.matrix.clone(),b=a.clone();lampPools.getMatrixAt(i,a);lampBulbs.getMatrixAt(i,b);return [a,b]})
}
function lampDark(o,dark){if(o.lampAt==null||!lampPools)return;const i=o.lampAt,[a,b]=buildLampLight.home[i];tmp.position.set(0,-80,0);tmp.scale.setScalar(.0001);tmp.rotation.set(0,0,0);tmp.updateMatrix();lampPools.setMatrixAt(i,dark?tmp.matrix:a);lampBulbs.setMatrixAt(i,dark?tmp.matrix:b);lampPools.instanceMatrix.needsUpdate=lampBulbs.instanceMatrix.needsUpdate=true}
function setScene(n,force=false){
 n=Dt(n,0,scenes.length-1);if(!sun||sceneNow===n&&!force)return;sceneNow=n;const q=scenes[n];night=q.night>.5;
 sunWay.set(...q.sun).normalize();sun.color.setRGB(...q.light);sun.intensity=q.power*(q.night===1?1:.92);
 const g=q.hemi;skyFill.color.setRGB(g[0],g[1],g[2]);skyFill.groundColor.setRGB(g[3],g[4],g[5]);skyFill.intensity=g[6];
 for(const k of ['zen','mid','hor','glow'])skyU[k].value.set(...q[k]);skyU.sunD.value.copy(sunWay);skyU.stars.value=q.stars;skyU.dark.value=q.night;
 s.fog.color.setRGB(...q.fog);s.fog.density=q.dens;
 U62.night.value=q.night;U62.hour.value=q.night===1?.12:1;for(const m of cityMats.facades)m.emissiveIntensity=look.rough&&!renderer?.cpu?1:q.lit*.62;cityMats.board.emissiveIntensity=q.lit*1.1+.35;U62b.lit.value=.95+q.lit*.75;for(const m of neonSigns)m.emissiveIntensity=m.userData.neonSign*(.30+q.neon*.36);
 {const l=Hi(sunWay.x,sunWay.z)||1;U62.sunXZ.value.set(sunWay.x/l,sunWay.z/l)}U62.sunD.value.copy(sunWay).multiplyScalar(q.power/4.5);U62.skyC.value.set(...q.hor).multiplyScalar(.45).add(Ci(...q.mid).multiplyScalar(.55));U62.gnd.value.set(...q.hor).multiplyScalar(.045).add(Ci(...q.light).multiplyScalar(q.power*.020)).add(Ci(.012,.011,.013));
 lowBeam.color.setRGB(.60,.81,1).multiplyScalar(.10+.90*q.night); // lamps only flare after dark
 for(const m of lampSeen)m.userData.lit.value=.10+q.night*.95;bulbHC.emissiveIntensity=.12+q.night*5;
 cityMats.glow.color.setScalar(q.neon);for(const o of signCards)o.material.color.setScalar(.72+q.neon*.42);
 U62.lampC.value.set(1,.56,.21).multiplyScalar(q.night*3.1);lampPools.material.opacity=q.night*.30;lampBulbs.material.color.setRGB(1,.80,.52).multiplyScalar(.6+q.night*4.2);
 U62.rimTint.value.setRGB(...q.mid).lerp(tintOf(0xffffff),.35).multiplyScalar(q.night===1?1.6:1);
 if(!headless)buildEnvironment(q);if(renderer&&!renderer.cpu)renderer.toneMappingExposure=q.exp
}
// Turn each finishing layer on or off. Used by Options, by the quality tiers and by the checks.
function applyLook(){
 for(const q of surfaces){q.m.normalMap=look.normal?q.n:null;q.m.normalScale.set(q.scale,q.scale);
  if(q.keepRough){q.m.roughnessMap=look.rough?q.r:null;q.m.roughness=look.rough?1.0:q.keepRough}else{q.m.roughnessMap=look.rough?q.r:null;q.m.metalnessMap=look.rough?q.r:null;q.m.roughness=look.rough?1:q.flatRough;q.m.metalness=look.rough?1:q.flatMetal}
  q.m.needsUpdate=true}
 for(const p of look.paints||[]){const o9=p.userData.own;p.clearcoat=look.coat?(o9?.coat??1):0;p.clearcoatRoughness=.045;if(look.coat)p.envMapIntensity=lt(p.envMapIntensity,1.1);p.normalMap=look.normal?look.flake:null;p.normalScale.setScalar(o9&&!o9.m?.03:.10);p.clearcoatNormalMap=null;p.needsUpdate=true}
 for(const [m,n9,k9] of look.living||[]){m.normalMap=look.normal?n9:null;m.normalScale.set(k9,k9);m.needsUpdate=true}
 U62.grain.value=look.noise;U62.rim.value=look.rim*.62;U62.sss.value=look.sss;
 if(renderer&&!renderer.cpu){renderer.shadowMap.enabled=!!look.shadow&&!software&&quality>0||look.shadow===2;renderer.shadowMap.type=Kc;renderer.toneMapping=look.aces?N1:L1;s.traverse(o=>{if(o.material&&!o.material.isShaderMaterial)o.material.needsUpdate=true})}
}
// ---- Post chain: HDR scene, half-res occlusion and dust, two-level bloom, camera blur, film curve.
let post=null;
const quadVS='varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}';
function buildPost(){
 const gl=renderer.getContext();if(!gl.getExtension('EXT_color_buffer_float')&&!gl.getExtension('EXT_color_buffer_half_float')){fx=0;return}
 const RT=(d,o={})=>new s0(4,4,{type:Cs,depthBuffer:false,...o}),pass=(frag,u,defs={})=>new r0({uniforms:u,defines:defs,vertexShader:quadVS,fragmentShader:'precision highp float;varying vec2 uv0;'+frag,depthTest:false,depthWrite:false,toneMapped:false});
 const V=v=>({value:v}),I=()=>e.matrixWorld.clone();
 post={main:RT(1,{depthBuffer:true,samples:4,depthTexture:new Xo(4,4,Z0)}),air:RT(),b1:RT(),b2:RT(),c1:RT(),c2:RT(),scene:new Ls(),prev:null,frame:0};
 post.quad=new Dn(new Er(2,2),null);post.quad.frustumCulled=false;post.scene.add(post.quad);post.scene.matrixAutoUpdate=false;
 post.u={tD:V(post.main.depthTexture),tC:V(post.main.texture),tAir:V(post.air.texture),tB:V(post.b1.texture),tB2:V(post.c1.texture),tS:V(null),inv:V(I()),prev:V(I()),carInv:V(I()),carPrev:V(I()),carHalf:V(Ci(1.15,1.15,2.85)),cam:V(Ci()),near:V(.2),far:V(3200),res:V(new _t()),px:V(new _t()),step:V(new _t()),amt:V(1),ao:V(1),dust:V(.5),dustC:V(Ci(1,1,1)),sunC:V(Ci(1,1,1)),sunD:V(Ci()),bloom:V(1),vig:V(1),t:V(0),proj:V(new _t()),shadowM:V(I()),tShadow:V(null),useSh:V(0),speed:V(0)};
 const common='uniform sampler2D tD;uniform mat4 inv;uniform float near,far;uniform vec3 cam;float dep(vec2 u){return texture2D(tD,u).x;}vec3 wp(vec2 u,float d){vec4 q=inv*vec4(vec3(u,d)*2.-1.,1.);return q.xyz/q.w;}float lin(float d){return near*far/(far-d*(far-near));}float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}';
 post.airM=pass(common+noiseGLSL+`
 uniform vec2 res,proj;uniform float ao,dust,t,useSh;uniform vec3 sunD;uniform sampler2D tShadow;uniform mat4 shadowM;
 float unpack62(vec4 v){return dot(v,vec4(255./256./16777216.,255./256./65536.,255./256./256.,255./256.));}
 float lit(vec3 p){vec4 q=shadowM*vec4(p,1.);vec3 c=q.xyz/q.w;if(useSh<.5||c.x<0.||c.x>1.||c.y<0.||c.y>1.||c.z>1.)return 1.;return step(c.z-.004,unpack62(texture2D(tShadow,c.xy)));}
 void main(){
  // Work on exact depth texel centres, or flat ground close to the lens picks up false creases.
  vec2 full=vec2(textureSize(tD,0)),c0=(floor(uv0*full)+.5)/full;float d=dep(c0),z=lin(d);vec3 P=wp(c0,d);float n=ign(gl_FragCoord.xy);
  // Horizon-style occlusion from the depth buffer.
  float occ=0.;
  if(ao>0.&&d<1.&&z<120.){
   vec2 e1=2./full;vec3 dx1=wp(c0+vec2(e1.x,0.),dep(c0+vec2(e1.x,0.)))-P,dx2=P-wp(c0-vec2(e1.x,0.),dep(c0-vec2(e1.x,0.)));
   vec3 dy1=wp(c0+vec2(0.,e1.y),dep(c0+vec2(0.,e1.y)))-P,dy2=P-wp(c0-vec2(0.,e1.y),dep(c0-vec2(0.,e1.y)));
   vec3 N=normalize(cross(dot(dx1,dx1)<dot(dx2,dx2)?dx1:dx2,dot(dy1,dy1)<dot(dy2,dy2)?dy1:dy2));
   float R=mix(.75,2.6,smoothstep(6.,50.,z));vec2 k=proj*R/z*.5;k=min(k,vec2(.16));
   for(int i=0;i<12;i++){float a=(float(i)+n)*2.39996,r=sqrt((float(i)+.6)/12.);vec2 u=(floor((c0+vec2(cos(a),sin(a))*r*k)*full)+.5)/full;vec3 q=wp(u,dep(u))-P;float l=length(q)+.0001;occ+=max(0.,dot(N,q)/l-.12)*smoothstep(R*1.6,R*.35,l);}
   occ=clamp(occ/12.*4.2*ao,0.,.9)*smoothstep(120.,60.,z);
  }
  // Dry dust: height falloff, drifting density, forward scatter toward the sun.
  float T=1.,shaft=0.;
  if(dust>0.){vec3 ray=P-cam;float L=min(length(ray),620.);ray=normalize(ray);const int S=10;float last=0.;
   for(int i=0;i<S;i++){float u=(float(i)+n)/float(S);float s1=L*u*u;float ds=s1-last+.001;last=s1;vec3 q=cam+ray*s1;float hgt=exp(-max(0.,q.y)*.055);float den=.0026*dust*hgt*(.45+1.1*vn(q.xz*.021+t*vec2(.09,.05))+.35*vn(q.xz*.09-t*.13));float a=1.-exp(-den*ds);shaft+=T*a*(s1<105.?lit(q):1.);T*=1.-a;}
   float g=.72,mu=dot(ray,sunD);shaft*=(1.-g*g)/pow(1.+g*g-2.*g*mu,1.5)*.30+.18;}
  gl_FragColor=vec4(1.-occ,1.-T,shaft,z);
 }`,post.u);
 post.brightM=pass('uniform sampler2D tC;uniform vec2 px;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(float(i&1),float(i>>1))*2.-1.;vec3 s=min(texture2D(tC,uv0+o*px).rgb,vec3(24.));float l=max(s.r,max(s.g,s.b));c+=s*smoothstep(.95,2.1,l)/(1.+l*.12);}gl_FragColor=vec4(c*.25,1.);}',post.u);
 post.blurM=pass('uniform sampler2D tS;uniform vec2 step;void main(){vec3 c=texture2D(tS,uv0).rgb*.1964;c+=(texture2D(tS,uv0+step*1.411).rgb+texture2D(tS,uv0-step*1.411).rgb)*.2969;c+=(texture2D(tS,uv0+step*3.294).rgb+texture2D(tS,uv0-step*3.294).rgb)*.0945;c+=(texture2D(tS,uv0+step*5.176).rgb+texture2D(tS,uv0-step*5.176).rgb)*.0104;gl_FragColor=vec4(c,1.);}',{...post.u,step:V(new _t())});
 post.outM=new r0({uniforms:post.u,vertexShader:quadVS,depthTest:false,depthWrite:false,fragmentShader:'precision highp float;varying vec2 uv0;'+common+`
 uniform sampler2D tC,tAir,tB,tB2;uniform mat4 prev,carInv,carPrev;uniform vec3 carHalf,dustC,sunC;uniform vec2 res,px;uniform float amt,ao,dust,bloom,vig,speed;
 bool inCar(vec3 w){vec3 q=abs((carInv*vec4(w,1.)).xyz-vec3(0.,.72,0.));return all(lessThan(q,carHalf));}
 vec4 airAt(vec2 u,float z){vec4 s=vec4(0.);float w=0.;for(int i=0;i<9;i++){vec2 o=vec2(float(i%3)-1.,float(i/3)-1.);vec4 a=texture2D(tAir,u+o*px*2.2);float k=exp(-abs(a.a-z)/(z*.06+.15));s+=a*k;w+=k;}return w>.001?s/w:texture2D(tAir,u);}
 vec3 shade(vec2 u,float z){vec3 c=texture2D(tC,u).rgb;return c;}
 void main(){
  float d=dep(uv0),z=lin(d);vec3 P=wp(uv0,d);bool own=inCar(P);vec3 c=texture2D(tC,uv0).rgb;
  vec4 a=airAt(uv0,z);c*=mix(1.,a.r,ao);
  if(amt>0.){
   vec4 q=prev*vec4(own?(carPrev*(carInv*vec4(P,1.))).xyz:P,1.);vec2 v=(uv0-(q.xy/q.w*.5+.5))*amt;float l=length(v);v*=min(1.,.062/max(l,1e-5));
   if(l*res.x>1.2){float n=ign(gl_FragCoord.xy),w=1.;vec3 s=c;for(int i=0;i<TAPS;i++){vec2 u=uv0-v*((float(i)+n)/float(TAPS)-.35);if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)continue;bool o=inCar(wp(u,dep(u)));if(o==own){s+=texture2D(tC,u).rgb*mix(1.,a.r,ao);w+=1.;}}c=s/w;}
  }
  c=c*(1.-a.g*.92)+dustC*a.g*.55+sunC*a.b;
  c+=bloom*(texture2D(tB,uv0).rgb*.55+texture2D(tB2,uv0).rgb*.75);
  vec2 e2=uv0-.5;c*=1.-vig*smoothstep(.22,.95,dot(e2,e2)*(1.6+speed*.9));
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  // Print grade: a little S-curve, warm highlights, cool shadows.
  {vec3 g=clamp(gl_FragColor.rgb,0.,1.);g=mix(g,g*g*(3.-2.*g),.24);float l=dot(g,vec3(.3,.59,.11));g+=vec3(.022,.006,-.026)*smoothstep(.40,.95,l)+vec3(-.010,.0,.012)*(1.-smoothstep(.0,.38,l));gl_FragColor.rgb=mix(vec3(dot(g,vec3(.3,.59,.11))),g,1.06);}
  gl_FragColor.rgb+=(ign(gl_FragCoord.xy+3.)-.5)/255.;
 }`,defines:{TAPS:10}});
 post.curP=I();post.prevP=I();post.curCar=I();post.prevCar=I();sizePost()
}
function sizePost(){
 if(!post)return;const q=renderer.getDrawingBufferSize(new _t()),w=q.x,h=q.y,D=(k)=>[lt(2,w/k|0),lt(2,h/k|0)];
 post.main.setSize(w,h);post.air.setSize(...D(2));post.b1.setSize(...D(4));post.b2.setSize(...D(4));post.c1.setSize(...D(16));post.c2.setSize(...D(16));post.u.res.value.set(w,h);post.w=w;post.h=h;post.prev=null
}
function runPass(m,target){post.quad.material=m;renderer.setRenderTarget(target);renderer.render(post.scene,e)}
function renderFrame(h){
 if(renderer.cpu||fx===0||!post){renderer.render(s,e);return}
 const u=post.u,q=scenes[sceneNow]||scenes[0],shade=renderer.shadowMap.enabled;
 s.fog.density=look.fog?q.dens*(fx>1?.72:1):0;
 renderer.setRenderTarget(post.main);renderer.clear();renderer.render(s,e);
 u.inv.value.copy(e.projectionMatrixInverse).premultiply(e.matrixWorld);u.cam.value.copy(e.position);u.near.value=e.near;u.far.value=e.far;
 post.curP.multiplyMatrices(e.projectionMatrix,e.matrixWorldInverse);
 const car=crashWorld.trial||ie?ie:null;if(car){car.updateMatrixWorld();post.curCar.copy(car.matrixWorld)}else post.curCar.makeTranslation(0,-500,0);
 if(!post.prev||post.car!==car||post.cam!==camMode||post.jump&&post.jump.distanceTo(e.position)>9||post.intro!==introT>0||post.foot!==!ie){post.prevP.copy(post.curP);post.prevCar.copy(post.curCar);post.prev=true}
 post.car=car;post.cam=camMode;post.intro=introT>0;post.foot=!ie;post.jump=(post.jump||Ci()).copy(e.position);
 u.prev.value.copy(post.prevP);u.carInv.value.copy(post.curCar).invert();u.carPrev.value.copy(post.prevCar);
 u.amt.value=look.blur&&(started||proof.on)&&introT<=0?(crashWorld.trial?.15:.92)*jt(1,.0167/lt(h,.004))*(slowmo>0?1.6:1):0;u.speed.value=ie?Dt(groundSpeedHC()/88,0,1):0;
 const full=fx>1&&(look.ao||look.fog);u.ao.value=full&&look.ao?1:0;u.dust.value=full&&look.fog?q.dust:0;u.t.value=Ae;u.sunD.value.copy(sunWay);
 u.dustC.value.set(...q.fog);u.sunC.value.set(...q.light).multiplyScalar(q.night===1?.05:.40*q.power/4);
 u.useSh.value=shade&&sun.shadow.map?1:0;u.tShadow.value=sun.shadow.map?.texture||null;u.shadowM.value.copy(sun.shadow.matrix);u.proj.value.set(e.projectionMatrix.elements[0],e.projectionMatrix.elements[5]);
 if(full)runPass(post.airM,post.air);else if(post.airOn!==false){renderer.setRenderTarget(post.air);renderer.setClearColor(0x000000,1);renderer.clear()}post.airOn=full;
 u.bloom.value=look.bloom?1:0;
 if(look.bloom){const st=post.blurM.uniforms;u.px.value.set(1/post.w,1/post.h);runPass(post.brightM,post.b1);
  const go=(from,to,x,y)=>{st.tS.value=from.texture;st.step.value.set(x,y);runPass(post.blurM,to)},a=post.b1,b=post.b2,c=post.c1,d=post.c2;go(a,b,1/a.width,0);go(b,a,0,1/a.height);go(a,d,1.4/c.width,0);go(d,c,0,1.4/c.height);go(c,d,2/c.width,0);go(d,c,0,2/c.height)}
 u.px.value.set(1/post.w,1/post.h);u.vig.value=.62;runPass(post.outM,null);
 post.prevP.copy(post.curP);post.prevCar.copy(post.curCar)
}
let mirrorAng=null,mirrorTick=0;
// Which street the paint is mirroring, and how built-up it is here.
function mirrorStreet(p){
 const q=snap(p),r=q.r;let a=hi(r.b.x-r.a.x,r.b.z-r.a.z);if(mirrorAng==null)mirrorAng=a;while(a-mirrorAng>Ke/2)a-=Ke;while(a-mirrorAng<-Ke/2)a+=Ke;
 mirrorAng+=(a-mirrorAng)*.08;const x=ze(mirrorAng),z=wt(mirrorAng);U62.way.value.set(x,z,q.p.x*-z+q.p.z*x,0);
 if(mirrorTick++%12===0){let n=0;for(const o of structures)if(ot(o.x-p.x)<55&&ot(o.z-p.z)<55)n++;mirrorStreet.goal=n?1:0}
 const v=U62.town;v.value+=((mirrorStreet.goal??1)-v.value)*.05
}
// Pick the twelve lamps nearest the action. The last ones fade out by rank, so none pops.
const lampSpots=[];let lampPick=[];
function lampRig(p){
 if(!lampSpots.length)for(const o of [...propKinds.lamp.items,...propKinds.lampRoad.items])lampSpots.push({o,x:o.x-3.1*wt(o.yaw)*o.scale,y:o.y+8.9*o.scale,z:o.z+3.1*ze(o.yaw)*o.scale,d:0});
 if(!lampSpots.sites){lampSpots.sites=1;for(const q of jobs)lampSpots.push({o:{},x:q.p.x,y:6.6,z:q.p.z+1.6,d:0})}
 // Phones and the Low setting keep the painted light pools only.
 const q=scenes[lt(0,sceneNow)],rich=fx>1;U62.lampC.value.set(1,.56,.21).multiplyScalar(rich?q.night*3.1:0);lampPools.material.opacity=q.night*(rich?.30:.66);if(!rich||!q.night)return;const f=e.matrixWorld.elements,cx=p.x-f[8]*14,cz=p.z-f[10]*14;
 lampPick.length=0;for(const l of lampSpots){if(l.o.hidden||l.o.box?.broken)continue;l.d=Hi(l.x-cx,l.z-cz);if(l.d<95)lampPick.push(l)}lampPick.sort((a,b)=>a.d-b.d);
 const edge=lampPick[12]?.d??95,L=U62.lamps.value;for(let i=0;i<12;i++){const l=lampPick[i];if(l)L[i].set(l.x,l.y,l.z,Dt((edge-l.d)/(edge*.28),0,1));else L[i].w=0}
}
function lightRig(){
 lampRig(Mn());
 mirrorStreet(showCar&&(mode==='menu'||mode==='cover'||mode==='select')?showCar.position:Mn());
 const c=ie&&!ie.burnt?ie:null;headlight.intensity=c&&scenes[sceneNow]?.night>.3&&!c.hcDynamics?.dark?scenes[sceneNow].night*150:0;
 const a=c?c.rotation.y:0,p=c?c.position:Mn();headlight.position.set(p.x-ze(a)*2.2,p.y+.95,p.z-wt(a)*2.2);headlight.target.position.set(p.x-ze(a)*24,p.y-.3,p.z-wt(a)*24);
 // Keep shadow texels still while the car moves.
 const f=ie?16:4,T=sun.target.position,k=116/2048*4;T.set(Math.round((p.x-ze(a)*f)/k)*k,p.y,Math.round((p.z-wt(a)*f)/k)*k);if(mode==='menu'||mode==='cover'||mode==='select')T.copy(showCar.position);if(crashWorld.trial)T.copy(ie.position)
}
