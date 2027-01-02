/* Brick Bot Beef 3: the Teardown. The live arena is scanned in depth and rebuilt as thousands of
   loose parts exactly where they stand. Real forces rip it down, the parts bolt themselves into one
   huge machine, the machine overspeeds and lets go, and every part flies home into the next world. */
(function(T){
'use strict';
const host3=window;
const {sin,cos,min,max,PI,exp,hypot,random,sqrt,abs,floor}=Math,clamp=(v,a=0,b=1)=>max(a,min(b,v)),smooth=x=>{x=clamp(x);return x*x*(3-2*x)},mix=(a,b,t)=>a+(b-a)*t,TAU=2*PI;
const WA=1.42,WB=1.25;let SECONDS=5.9,BURST=.53,SCAN2=.49;
window.vortexPass=`
 uniform sampler2D prevWorld,nextWorld,glyphs;
 uniform vec2 hub;
 uniform float phase,aspect,clock,ready,run,side,arms,boom,calm;
 uniform vec3 tintA,tintB;
 float h21(vec2 p){p=mod(p,289.);p=fract(p*vec2(.12334,.34545));p+=dot(p,p.yx+34.345);return fract((p.x+p.y)*p.x*7.13);}
 float line(float d,float w){float a=fwidth(d)+.0005;return 1.-smoothstep(w,w+a*1.5,abs(d));}
 void main(){
  if(ready<.5){gl_FragColor=vec4(texture2D(prevWorld,st).rgb,1.);return;}
  float land=smoothstep(.935,.965,phase);
  if(land>=1.){gl_FragColor=vec4(texture2D(nextWorld,st).rgb,1.);return;}
  vec2 d=(st-hub)*vec2(aspect,1.)*2.;float r=length(d)+.0001,ang=atan(d.y,d.x),p=phase,lr=log(r+.03);
  vec3 ink=mix(tintA,tintB,smoothstep(boom-.02,boom+.05,p)),col=mix(vec3(.004,.009,.028),ink*.04,.45)*(1.25-.4*min(r,2.));
  float on=smoothstep(.04,.22,p)*(1.-smoothstep(.72,.93,p))*(1.-.86*calm),pw=smoothstep(.10,boom,p)*(1.-smoothstep(boom+.03,.84,p));
  float tw=ang*side+lr*(1.1+1.5*pw);
  // spiral arms
  float arm=.5+.5*cos(tw*arms+run*1.4);col+=ink*on*(.05+.20*pw)*pow(arm,5.)*smoothstep(.02,.3,r)*(.6+.8*exp(-r*.8));
  // streaming grid and part numbers, square in log space so they shrink into the eye
  vec2 g=vec2(tw*30./6.28318,lr*4.77+run*1.7);vec2 f=fract(g),c=floor(g);c.x=mod(c.x,30.);float aa=fwidth(g.y)+.01;
  float ln=(1.-smoothstep(.0,.02+aa,min(f.x,1.-f.x)))*.5+(1.-smoothstep(.0,.02+aa,min(f.y,1.-f.y)));col+=ink*on*.085*ln*smoothstep(.05,.35,r);
  float pick=h21(c+3.);if(pick>.55){float id=floor(h21(c+floor(clock*(1.+3.*pick)))*41.99);vec2 q=clamp(f,.06,.94);col+=mix(ink,vec3(.3,.75,1.6),.4)*on*(.10+.45*pw)*pow(pick,4.)*texture2D(glyphs,(vec2(mod(id,8.),floor(id/8.))+q)/vec2(8.,6.)).r*smoothstep(.06,.3,r);}
  // the eye swells on the way in and lets go in one breath
  float swell=pow(smoothstep(.12,boom,p),3.)*(p<boom?1.-calm:exp(-(p-boom)*15.));
  col+=mix(ink,vec3(1.),.35)*(exp(-r*mix(7.,2.1,swell))*(.22*on+.95*swell));
  gl_FragColor=vec4(mix(col,texture2D(nextWorld,st).rgb,land),1.);
 }`;
// Letters are drawn here stroke by stroke, so every phone shows the same code.
const strokes=['2878 7872 7222 2228 3367','3658 5852 3272','2878 7875 7525 2522 2272','2878 7872 7222 3575','2825 2575 7872','7828 2825 2575 7572 7222','7828 2822 2272 7275 7525','2878 7842','2878 7872 7222 2228 2575','7528 2878 7872 7222 2575'.replace('7528','2528'),
 '1138 1864 6443','1888 8843 4311','5831 2777 5451','1777 7712 4941','2878 4821 1555 8552','2788 8831 3925','1676 3941 6711','4923 1747 8712','2878 7821 2585','3825 7872 1656',
 '1888 5921 5588','2676 7662 6222 2226','2838 1738 7862 6211','4942 1656 4522','2878 5842 1555','1949 3221 6978 8821','1888 1456 8841 4111','2729 2877 7731','1278 1858 5843 3281','2888 5815 1555 5511',
 '2322 2878 7873 7332','5941 1888 4522 4588','3929 2923 2331 3171 7183','1777 1222 7282 2717','4931 2877 1484','2877 7722 2282','1849 4941 4171','2888 8852 2455','3871 7131 3138','2878 7871 2574','2878 2822 2575 2171 7178','4949 2878 5851 2555'];
let sheet;
function letters(){
 if(sheet)return sheet;
 const S=64,c=document.createElement('canvas');c.width=S*8;c.height=S*6;const x=c.getContext('2d');
 x.fillStyle='#000';x.fillRect(0,0,c.width,c.height);x.strokeStyle='#fff';x.lineWidth=7;x.lineCap='square';
 strokes.forEach((g,i)=>{const ox=i%8*S,oy=(5-(i>>3))*S;for(const q of g.split(' ')){const[a,b,e,f]=[...q].map(Number);x.beginPath();x.moveTo(ox+a*S/10+3,oy+S-b*S/10);x.lineTo(ox+e*S/10+3,oy+S-f*S/10);x.stroke()}});
 sheet=new T.CanvasTexture(c);sheet.generateMipmaps=true;sheet.minFilter=T.LinearMipmapLinearFilter;sheet.magFilter=T.LinearFilter;return sheet
}
window.vortexUniforms=()=>({glyphs:{value:letters()},hub:{value:new T.Vector2(.5,.5)},phase:{value:0},ready:{value:0},run:{value:0},side:{value:1},arms:{value:3},boom:{value:.53},calm:{value:0},aspect:{value:1},clock:{value:0},tintA:{value:new T.Color()},tintB:{value:new T.Color()}});
const eul=new T.Euler(),eul2=new T.Euler(),tmp=new T.Vector3(),tmp2=new T.Vector3(),tmp3=new T.Vector3(),qa=new T.Quaternion(),qb=new T.Quaternion(),m4=new T.Matrix4(),axis=new T.Vector3();
const H2=new T.Vector2();
window.vortexFrame=(u,flow,camera,w,h)=>{
 const L=flow.liquid;u.phase.value=flow.phase;u.aspect.value=w/h;u.clock.value=flow.lastTime||0;u.ready.value=L?.A?1:0;
 const P=window.venuePalettes;u.tintA.value.set(P[flow.from][0]);u.tintB.value.set(P[flow.to][0]);
 if(L?.M){tmp.copy(L.M).applyMatrix4(camera.matrixWorldInverse);const k=-tmp.z;if(k>1.2){tmp.applyMatrix4(camera.projectionMatrix);H2.set(clamp(tmp.x*.5+.5,-.3,1.3),clamp(tmp.y*.5+.5,-.3,1.3))}else H2.set(.5,.5);L.hubAt??=H2.clone();L.hubAt.lerp(H2,.35);u.hub.value.copy(L.hubAt);u.run.value=L.run||0;u.side.value=L.dir||1;u.arms.value=L.arms||3}u.boom.value=BURST;u.calm.value=L?.calm||0
 const M=L?.melt;if(M){M.worldA.value=u.prevWorld.value;M.worldB.value=u.nextWorld.value;M.tintA.value.copy(u.tintA.value);M.tintB.value.copy(u.tintB.value)}
};
// ---- part shapes ----
function brickShape(){
 const g=new T.BoxGeometry(1,1,1).toNonIndexed(),p=[...g.attributes.position.array],n=[...g.attributes.normal.array],s=new Array(p.length/3*4).fill(0),K=7;
 for(const cx of[-.25,.25])for(let i=0;i<K;i++){const a=i/K*TAU,b=(i+1)/K*TAU,A=[cos(a),sin(a)],B=[cos(b),sin(b)];
  const v=(o,z,nn)=>{p.push(o[0],o[1],z);n.push(...nn);s.push(1,cx,0,0)};
  v([0,0],1,[0,0,1]);v(A,1,[0,0,1]);v(B,1,[0,0,1]);const na=[A[0],A[1],0],nb=[B[0],B[1],0];v(A,0,na);v(B,0,nb);v(B,1,nb);v(A,0,na);v(B,1,nb);v(A,1,na)}
 return[p,n,s]
}
function flat(g){g=g.index?g.toNonIndexed():g;g.computeVertexNormals();return[[...g.attributes.position.array],[...g.attributes.normal.array],new Array(g.attributes.position.count*4).fill(0)]}
function gearShape(){
 const s=new T.Shape(),N=12;for(let i=0;i<N;i++){const a=i/N*TAU,w=TAU/N;[[0,.39],[.2,.39],[.3,.5],[.6,.5],[.7,.39]].forEach(([f,r],j)=>{const x=r*cos(a+f*w),y=r*sin(a+f*w);i||j?s.lineTo(x,y):s.moveTo(x,y)})}s.closePath();
 for(let k=0;k<4;k++){const h=new T.Path();h.absarc(.235*cos(k*PI/2+.4),.235*sin(k*PI/2+.4),.085,0,TAU,true);s.holes.push(h)}
 const h=new T.Path();h.absarc(0,0,.07,0,TAU,true);s.holes.push(h);const g=new T.ExtrudeGeometry(s,{depth:.2,bevelEnabled:false,curveSegments:4});g.translate(0,0,-.1);return flat(g)
}
function axleShape(){const a=.5,b=.18,s=new T.Shape([[b,a],[b,b],[a,b],[a,-b],[b,-b],[b,-a],[-b,-a],[-b,-b],[-a,-b],[-a,b],[-b,b],[-b,a]].map(q=>new T.Vector2(...q)));const g=new T.ExtrudeGeometry(s,{depth:1,bevelEnabled:false});g.translate(0,0,-.5);return flat(g)}
const vert=`
uniform float screenH;
 attribute vec4 stu;attribute vec3 iP,iS,iV;attribute float iO;varying float vO;attribute vec4 iQ,iM,iU;
 varying vec3 vL,vN,vW,vV;varying vec4 vM,vU;varying float vT;varying vec3 vS;
 vec3 qr(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
 void main(){
  vec3 l=position*iS,b=position;l.z=iS.z*.5+(position.z-.5)*iS.z*smoothstep(0.,.7,iM.x);
  vec4 mid=viewMatrix*vec4(iP,1.);float px=iS.y*projectionMatrix[1][1]/max(.1,-mid.z)*screenH;
  if(stu.x>.5&&(px<7.||-mid.z<-iS.x)){gl_Position=vec4(0.,0.,2.,1.);return;}
  if(stu.x>.5){float R=.29*min(iS.x*.5,iS.y);l=vec3(stu.y*iS.x+position.x*R,position.y*R,iS.z*.5+position.z*.24*iS.y*min(1.,iM.x*1.5));b=vec3(l.xy/iS.xy,.5);}
  vec3 w=iP+qr(iQ,l);vO=iO;float sp=length(iV);if(sp>6.&&RL(13)>.5){vec3 d=iV/sp;float back=max(0.,-dot(normalize(w-iP+1e-4),d));w-=iV*back*min(.010,.5/sp);}vL=b;vS=iS;vT=stu.x;vM=iM;vU=iU;vN=qr(iQ,normal);vW=w;vec4 mv=viewMatrix*vec4(w,1.);vV=cameraPosition-w;vL.z=stu.x>.5?.5:position.z;
  gl_Position=projectionMatrix*mv;
 }`,frag=`
 uniform sampler2D worldA,worldB,sky,glyphs;uniform vec2 cell;uniform float liveB;uniform vec3 tintA,tintB,core;
 vec2 ub(vec2 u){return clamp(.5+(u-.5)*liveB,.0005,.9995);}uniform float glow,fade,metal,time;
 varying vec3 vL,vN,vW,vV;varying vec4 vM,vU;varying float vT,vO;varying vec3 vS;
 float vn(vec2 p);
 float vh(vec2 p){p=fract(p*vec2(.1031,.1030)+.17);p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
 vec3 env(vec3 d,float l){vec4 e=texture2D(sky,vec2(.5+atan(d.z,d.x)*.15915494,.5+asin(clamp(d.y,-1.,1.))*.31830989),l);return e.rgb*(e.a*12.);}
 float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(vh(i),vh(i+vec2(1.,0.)),f.x),mix(vh(i+vec2(0.,1.)),vh(i+vec2(1.,1.)),f.x),f.y);}
 void main(){
  if(fade>0.&&vh(floor(gl_FragCoord.xy))<fade)discard;
  float lift=vM.x,m=vM.y,heat=vM.z,id=vM.w;vec3 N=normalize(vN),V=normalize(vV),tint=mix(tintA,tintB,m);if(dot(N,V)<0.)N=-N;
  vec3 a=texture2D(worldA,vU.xy).rgb,b=texture2D(worldB,ub(vU.zw)).rgb,own=mix(a,b,m),pict=own;
  bool front=vL.z>.499;
  if(front&&lift<.999&&metal<.5){vec2 o=vL.xy*cell;pict=mix(texture2D(worldA,clamp(vU.xy+o,.0005,.9995)).rgb,texture2D(worldB,ub(vU.zw+o)).rgb,m);}
  // Each loose part is solid molded plastic in the color of the spot it came from.
  float pk=max(own.r,max(own.g,own.b));vec3 dye=own/max(pk,.002)*clamp(.20+pk*.85,.20,.95);dye=mix(vec3(dot(dye,vec3(.3,.55,.15))),dye,1.5);dye=max(dye,vec3(.01))*(.82+.36*fract(id*7.3));
  vec3 base=metal>.5?mix(vec3(.34,.37,.43),vec3(.72,.40,.09),step(.5,fract(id*5.7))):dye;
  // Surface of each part: grain and wear, a pitted bump, and its own shiny and dull patches.
  vec3 an0=abs(vL*2.);vec2 sp=(an0.z>.98?vL.xy*vS.xy:an0.y>.98?vL.xz*vS.xz:vL.zy*vS.zy)*9.+id*40.;float nA=vn(sp)+.5*vn(sp*3.1)-.75,fine=1.-smoothstep(.6,1.8,fwidth(sp.x)+fwidth(sp.y));
  base*=1.+RL(2)*.34*nA*fine;{vec3 tu=normalize(dFdx(vW)+1e-6),tv=cross(N,tu);N=normalize(N+RL(3)*fine*.30*(tu*(vn(sp*1.7+3.)-.5)+tv*(vn(sp*1.7+9.)-.5)));}
  float rough=mix(.35,clamp(.28+.55*nA+.2*fract(id*3.1),.08,.8),RL(4)),isM=metal*RL(1);
  // Density of the swarm around the part: soft sun shadow and dark inside corners.
  float ao=mix(1.,vO,RL(5)),sun=mix(1.,smoothstep(.15,.75,vO),RL(6));
  vec3 L1=normalize(vec3(-.45,.78,.44)),toC=core-vW;float dc=length(toC);vec3 R=reflect(-V,N);
  float dif=max(0.,dot(N,L1)),cl=max(0.,dot(N,toC/max(dc,.01)))*glow*26./(6.+dc*dc);
  float fres=mix(.05+.5*pow(1.-max(0.,dot(N,V)),4.),.75,isM);
  float ndv=max(0.,dot(N,V));vec3 lit=base*(1.-.6*isM)*(.20*ao+.95*dif*sun+RL(9)*.34*ao*env(N,5.))+base*mix(tint,vec3(1.),.35)*cl+RL(9)*ao*env(R,.6+4.*rough)*fres*mix(vec3(.55),base*1.5,isM)+pow(max(0.,dot(reflect(-L1,N),V)),mix(90.,14.,rough))*.5*sun*(1.-rough*.7);
  float thinP=1.-smoothstep(.10,.20,min(vS.x,min(vS.y,vS.z)));lit+=RL(7)*(.35+.65*thinP)*base*mix(tint,vec3(1.),.3)*max(0.,dot(-N,toC/max(dc,.01)))*glow*12./(6.+dc*dc);
  lit+=RL(8)*mix(tint,vec3(1.),.4)*pow(1.-ndv,3.)*.30*ao;
  lit+=RL(10)*(1.-isM)*sun*(env(reflect(-V,normalize(mix(vN,N,.2))),0.)*(.008+.34*pow(1.-ndv,5.))+pow(max(0.,dot(reflect(-L1,N),V)),260.)*1.1);
  lit=mix(lit,tint*.10+vec3(.01,.014,.03),RL(11)*(1.-exp(-max(0.,length(vV)-16.)*.016))*.75);
  if(vT<.5&&metal<.5){vec3 q=(.5-abs(vL))*vS;vec3 an=abs(N);float e1=min(max(q.x,q.y),min(max(q.y,q.z),max(q.x,q.z)));float w=fwidth(e1)+.0005,lip=1.-smoothstep(.02*vS.y+.004,.06*vS.y+.008+w,e1);lit+=(lit*.55+.04)*lip;}
  if(metal<.5&&fract(id*13.1)>.80&&vT<.5){ // some parts carry live code
   vec2 c=vL.xy*vec2(2.,1.)+.5;float gi=floor(fract(id*91.+floor(time*(2.+3.*id)+floor(c.x))*.37)*41.99);float ink=texture2DLodEXT(glyphs,(vec2(mod(gi,8.),floor(gi/8.))+clamp(fract(c),.05,.95))/vec2(8.,6.),max(0.,log2(64.*max(fwidth(vL.x)*2.,fwidth(vL.y))))).r;lit=mix(lit,lit*.35,lift*.6)+ink*mix(tint,vec3(.3,.75,1.7),.5)*1.5*lift;}
  vec3 col=metal>.5?lit:mix(front?pict:dye*.7,lit,lift);
  col+=mix(tint,vec3(1.,.85,.6),.45)*heat*(.35+1.1*base);
  gl_FragColor=vec4(col,1.);
 }`;
// ---- every vortex has its own spin, tilt, number of arms, peel and flight line ----
const HOLD=.415,rnd=(a=1)=>(random()*2-1)*a;
const STORMS=[
 {peel:'near',arms:3,twist:1.0,tilt:.10,high:7.6,roll:1.0},{peel:'spiral',arms:2,twist:1.5,tilt:.55,high:8.6,roll:1.5},
 {peel:'sweep',arms:4,twist:.7,tilt:-.25,high:6.8,roll:.8},{peel:'down',arms:5,twist:1.3,tilt:.85,high:10.5,roll:1.2},
 {peel:'up',arms:2,twist:1.9,tilt:-.45,high:7.2,roll:1.8},{peel:'spiral',arms:3,twist:.5,tilt:.30,high:9.4,roll:.6},
 {peel:'near',arms:6,twist:2.3,tilt:.0,high:8.0,roll:2.1},{peel:'sweep',arms:1,twist:1.1,tilt:.65,high:7.8,roll:1.3}];
let shuffle=[],lastPick=-1;const pickStorm=()=>{if(window.morphPick!=null)return window.morphPick%STORMS.length;if(!shuffle.length){shuffle=STORMS.map((_,i)=>i).sort(()=>random()-.5);if(shuffle[0]===lastPick)shuffle.push(shuffle.shift())}return lastPick=shuffle.shift()};
// The camera takes one long shot through the teardown, then hands back.
window.morphLens=(view,c)=>{
 const L=view.flow?.liquid;
 if(L?.mesh&&L.lens)L.lens(view,c);
 else if(view.handoff){const H=view.handoff,k=1-smooth((view.t-H.t)/1.25);if(k<=0||view.menu){view.handoff=null;return}setPose(c,H,k)}
};
const grab=(c,o={pos:new T.Vector3(),quat:new T.Quaternion(),proj:new T.Matrix4()})=>{o.pos.copy(c.position);o.quat.copy(c.quaternion);o.proj.copy(c.projectionMatrix);return o};const shot={pos:new T.Vector3(),quat:new T.Quaternion(),proj:null},tail={pos:null,quat:null,proj:null};
function setPose(c,o,k){c.position.lerp(o.pos,k);c.quaternion.slerp(o.quat,k);const e=c.projectionMatrix.elements,f=o.proj.elements;for(let i=0;i<16;i++)e[i]=mix(e[i],f[i],k);c.projectionMatrixInverse.copy(c.projectionMatrix).invert();c.updateMatrixWorld()}
class Vortex{
 constructor(view,flow){
  this.view=view;this.flow=flow;this.u=0;this.done=false;this.w=this.h=1;this.texels=new Uint8Array(8);this.beat=0;this.calm=0;this.solo=window.morphMode==='last';if(this.solo){SECONDS=8.4;BURST=.60;SCAN2=.455}else{SECONDS=5.9;BURST=.53;SCAN2=.49}window.morphPace=5.9/SECONDS;this.cue=null;
  if(!view.r)return;
  const asp=view.camera.aspect||1,want=view.quality<.72?4000:view.quality<.9?6000:8800,cols=this.cols=Math.round(sqrt(want*asp)),rows=this.rows=Math.round(want/cols);
  const B=this.B=cols*rows,G=this.G=190,X=this.X=70,N=this.N=B+G+X;
  const old=Vortex.pool;if(old&&old.key===cols+'x'+rows){for(const k of old.names)this[k]=old[k];this.reset();view.actors.add(...this.rig);return}
  old?.scrap();const before=new Set(Object.keys(this));
  const F=(k,n=N)=>new Float32Array(n*k);
  this.P=F(3);this.Vv=F(3);this.Q=F(4);this.S=F(3);this.Mi=F(4);this.Uv=F(4);this.W=F(3);this.O=F(1).fill(1);this.dens=new Uint16Array(24*24*24);
  this.H=F(3);this.Hs=F(3);this.D=F(3);this.Ds=F(3);this.Ls=F(3);this.Lp=F(3);this.Lq=F(4);this.X0=F(3);this.V0=F(3);this.Q0=F(4);
  this.st=new Uint8Array(N);this.sk=new Uint8Array(N);this.tr=F(1);this.tc=F(1);this.ts=F(1);this.td=F(1);this.te=F(1);this.hot=F(1);
  this.head=new Int32Array(16384);this.nextp=new Int32Array(N);this.S.fill(1e-5);
  for(let i=0;i<N;i++){this.Q[4*i+3]=1;this.Mi[4*i+3]=random()}
  const U=this.melt={glyphs:{value:letters()},worldA:{value:letters()},worldB:{value:letters()},sky:{value:host3.brickProbe||letters()},cell:{value:new T.Vector2(1/cols,1/rows)},tintA:{value:new T.Color()},tintB:{value:new T.Color()},core:{value:new T.Vector3()},glow:{value:0},fade:{value:0},time:{value:0},screenH:{value:400},liveB:{value:1}};
  const attr=(a,k,o,n)=>{const b=new T.InstancedBufferAttribute(a.subarray(o*k,(o+n)*k),k);b.setUsage(T.DynamicDrawUsage);return b};
  this.live=[];
  const make=([p,n,s],o,count,metal)=>{const g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('stu',new T.Float32BufferAttribute(s,4));g.instanceCount=count;
   for(const[k,a,z]of[['iP',this.P,3],['iQ',this.Q,4],['iS',this.S,3],['iM',this.Mi,4],['iV',this.Vv,3],['iO',this.O,1]]){const b=attr(a,z,o,count);g.setAttribute(k,b);this.live.push(b)}
   const uv=attr(this.Uv,4,o,count);g.setAttribute('iU',uv);(this.uvs??=[]).push(uv);
   const m=new T.Mesh(g,new T.ShaderMaterial({defines:window.realDefs(),uniforms:{...U,metal:{value:metal}},vertexShader:vert,fragmentShader:frag,toneMapped:false}));m.frustumCulled=false;m.visible=false;view.actors.add(m);return m};
  this.mesh=make(brickShape(),0,B,0);this.gears=make(gearShape(),B,G,1);this.axles=make(axleShape(),B+G,X,1);
  // Assembly lines, as on a service drawing.
  const LN=this.LN=420,lg=new T.BufferGeometry();this.lp=new Float32Array(LN*6);lg.setAttribute('position',new T.BufferAttribute(this.lp,3).setUsage(T.DynamicDrawUsage));
  this.lines=new T.LineSegments(lg,new T.LineBasicMaterial({transparent:true,opacity:.5,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}));this.lines.frustumCulled=false;this.lines.visible=false;view.actors.add(this.lines);
  this.probe=new T.WebGLRenderTarget(cols,rows,{minFilter:T.NearestFilter,magFilter:T.NearestFilter});
  this.depthMat=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide});
  this.R=Array.from({length:12},()=>new T.Quaternion());this.Off=Array.from({length:12},()=>new T.Vector3());this.key=cols+'x'+rows;this.rig=[this.mesh,this.gears,this.axles,this.lines];this.bytes=new Uint8Array(cols*rows*4);
  const names=[...Object.keys(this).filter(k=>!before.has(k)),'N','G','X','B','cols','rows'];
  Vortex.pool={key:this.key,names,scrap:()=>{for(const m of this.rig0){m.removeFromParent();m.geometry.dispose();m.material.dispose()}this.probe.dispose();this.depthMat.dispose()}};for(const k of names)Vortex.pool[k]=this[k];this.rig0=this.rig;this.reset()
 }
 reset(){this.st.fill(0);this.hot.fill(0);this.Vv.fill(0);this.W.fill(0);this.O.fill(1);this.Mi.fill(0);this.S.fill(1e-5);for(let i=0;i<this.N;i++)this.Mi[4*i+3]=random();this.spin=0;this.M=null;this.melt.fade.value=this.melt.glow.value=0;this.melt.sky.value=host3.brickProbe||letters();for(const m of this.rig)m.visible=false}
 needs(k){const p=this.u;if(!this.mesh)return true;if(!k)return !this.A;if(p>=.93)return true;if(this.Bp)return false;
  if(this.shot2){if(this.r&&this.ready(this.r)){this.place(1,this.shot2,this.near2,this.far2);return false}if(p<BURST+.06)return false;this.shot2=null;this.fence=null}
  return p>=SCAN2||(p>.045&&!this.warm)}
 pose(k,live){ // which camera photographs the world: a little wider than the screen, so no edge ever shows
  if(k&&(this.u>=.9||!this.livePose))return live;const c=live.clone();c.matrixAutoUpdate=false;const L=k?this.livePose:grab(live);if(!k)live.matrixWorld.decompose(L.pos,L.quat,tmp);c.position.copy(L.pos);c.quaternion.copy(L.quat);c.projectionMatrix.copy(L.proj);{const e=c.projectionMatrix.elements,w=k?WB:WA;for(const i of[0,5,8,9])e[i]/=w}
  c.projectionMatrixInverse.copy(c.projectionMatrix).invert();c.matrixWorld.compose(L.pos,L.quat,tmp.set(1,1,1));c.matrix.copy(c.matrixWorld);c.matrixWorldInverse.copy(c.matrixWorld).invert();c.matrixWorldAutoUpdate=false;return c
 }
 scan(r,scene,cam,later){
  const {cols,rows,bytes}=this,hid=[],cc=r.getClearColor(new T.Color()).clone(),ca=r.getClearAlpha(),bg=scene.background,au=r.shadowMap.autoUpdate,ac=r.autoClear;
  scene.traverse(o=>{if((o.isMesh&&[].concat(o.material).some(m=>m.transparent||!m.depthWrite))||o.isPoints||o.isSprite||o.isLine){hid.push([o,o.layers.mask]);o.layers.mask=0}});
  const gl=r.getContext(),soft=later&&gl.fenceSync;
  try{scene.overrideMaterial=this.depthMat;scene.background=null;r.shadowMap.autoUpdate=false;r.autoClear=true;r.setClearColor(0xffffff,1);r.setRenderTarget(this.probe);r.clear();r.render(scene,cam);
   if(soft){const b=this.pbo??=gl.createBuffer();gl.bindBuffer(gl.PIXEL_PACK_BUFFER,b);gl.bufferData(gl.PIXEL_PACK_BUFFER,bytes.length,gl.STREAM_READ);gl.readPixels(0,0,cols,rows,gl.RGBA,gl.UNSIGNED_BYTE,0);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);this.fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush()}
   else r.readRenderTargetPixels(this.probe,0,0,cols,rows,bytes)}
  finally{scene.overrideMaterial=null;scene.background=bg;r.shadowMap.autoUpdate=au;r.autoClear=ac;r.setClearColor(cc,ca);for(const[o,m]of hid)o.layers.mask=m}
  return soft?null:bytes
 }
 // The second photograph comes back on its own time, so nothing waits for it.
 ready(r){const gl=r.getContext();if(!this.fence)return false;const s=gl.clientWaitSync(this.fence,0,0);if(s===gl.TIMEOUT_EXPIRED)return false;gl.deleteSync(this.fence);this.fence=null;gl.bindBuffer(gl.PIXEL_PACK_BUFFER,this.pbo);gl.getBufferSubData(gl.PIXEL_PACK_BUFFER,0,this.bytes);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);return true}
 // Read where every visible piece of the arena really is.
 capture(r,scene,cam,k){
  if(!this.mesh||(k?this.Bp:this.A))return;this.r=r;
  if(k&&this.u<SCAN2){this.warm=true;return} // first look only loads the new arena, under cover of the opening blast
  const pose=grab(cam);cam.matrixWorld.decompose(pose.pos,pose.quat,tmp);
  const got=this.scan(r,scene,cam,!!k);if(got)this.place(k,pose,cam.near,cam.far);else{this.shot2=pose;this.near2=cam.near;this.far2=cam.far}
 }
 place(k,pose,near,far){
  const {cols,rows,B,bytes}=this,n=cols*rows,e=pose.proj.elements,H=k?this.D:this.H,Hs=k?this.Ds:this.Hs,q=pose.quat;
  const f=255/256/255,stride=k?this.stride??=(()=>{let s=Math.round(B*.3819);const g=(a,b)=>b?g(b,a%b):a;while(g(s,B)!==1)s++;return s})():1;
  const cx=pose.pos.x,cz=pose.pos.z,cl=hypot(cx,cz)||1;
  for(let c=0;c<n;c++){
   const d=(bytes[4*c]/16777216+bytes[4*c+1]/65536+bytes[4*c+2]/256+bytes[4*c+3])*f;let z=-near*far/((far-near)*min(d,.99999)-far);z=clamp(z,1,100);
   const u=(c%cols+.5)/cols,v=(floor(c/cols)+.5)/rows,nx=u*2-1,ny=v*2-1;
   for(let pass=0;pass<2;pass++){tmp.set((nx+e[8])*z/e[0],(ny+e[9])*z/e[5],-z).applyQuaternion(q).add(pose.pos);if(!pass&&tmp.y>.9&&(tmp.x*cx+tmp.z*cz)/cl>12.2)z=46;else break}
   const i=k?(c*stride)%B:c,w=2*z/e[0]/cols,h=2*z/e[5]/rows,t=min(w,h);
   // Center sits half a part behind the face, so the faces tile the picture exactly.
   tmp2.set(0,0,-t*.5).applyQuaternion(q);H[3*i]=tmp.x+tmp2.x;H[3*i+1]=tmp.y+tmp2.y;H[3*i+2]=tmp.z+tmp2.z;Hs[3*i]=w*1.004;Hs[3*i+1]=h*1.004;Hs[3*i+2]=t;
   this.Uv[4*i+(k?2:0)]=u;this.Uv[4*i+(k?3:1)]=v
  }
  for(const a of this.uvs)a.needsUpdate=true;
  {const q=pose.proj.elements;for(const i of[0,5,8,9])q[i]*=k?WB:WA}
  if(k){this.Bp=pose;this.planHome()}else{this.A=pose;this.planTeardown()}
 }
 planTeardown(){
  const {B,G,N,A,flow:f}=this,asp=A.proj.elements[5]/A.proj.elements[0],k=this.k=clamp(asp*.95,.55,1),s=f.start,Z=this.storm=STORMS[pickStorm()],dir=this.dir=random()<.5?-1:1;
  this.arms=Z.arms;this.run=0;this.hubAt=null;this.win={x:s.x,z:s.z};tmp.set(0,0,-1).applyQuaternion(A.quat);tmp.y=0;tmp.normalize();this.away=tmp.clone();
  const M=this.M=new T.Vector3(s.x+tmp.x*6,this.solo?12.5:Z.high,s.z+tmp.z*6);this.melt.core.value.copy(M);this.hit={x:f.hitX,y:.8,z:f.hitZ};
  // flight line: wind in toward the eye, go straight through it, come out facing back
  this.yawA=Math.atan2(A.pos.x-M.x,A.pos.z-M.z);this.rA=hypot(A.pos.x-M.x,A.pos.z-M.z);this.yawIn=this.yawA+Z.twist*dir;
  const ty=Z.tilt*.6;this.e=new T.Vector3(-sin(this.yawIn)*cos(ty),-sin(ty)*.55,-cos(this.yawIn)*cos(ty)).normalize();
  this.bn=new T.Vector3(0,1,0).addScaledVector(this.e,-this.e.y).normalize();this.bt=new T.Vector3().crossVectors(this.e,this.bn);
  const Ls=this.Ls,hx=f.hitX,hz=f.hitZ;
  for(let i=0;i<N;i++){
   if(i<B){const t=random(),z=(.19+.07*random())*k**.5,sh=t<.5?[2,1,1]:t<.72?[2,1,.38]:t<.9?[1,1,1]:[3,1,.38];Ls[3*i]=sh[0]*z;Ls[3*i+1]=sh[1]*z;Ls[3*i+2]=sh[2]*z}
   else if(i<B+G){const z=(.2+.24*random()**2)*k;Ls[3*i]=Ls[3*i+1]=z;Ls[3*i+2]=z*.9}else{Ls[3*i]=Ls[3*i+1]=.19*k;Ls[3*i+2]=(.45+.6*random())*k}
   if(i>=B){const a=random()*TAU,q=2+9*sqrt(random());this.H[3*i]=hx+q*cos(a);this.H[3*i+1]=-.7;this.H[3*i+2]=hz+q*sin(a);this.Hs[3*i]=this.Hs[3*i+1]=this.Hs[3*i+2]=1e-4}
   const d=hypot(this.H[3*i]-hx,this.H[3*i+1]-.8,this.H[3*i+2]-hz);this.tr[i]=i<B?.018+(this.solo?.235:.265)*clamp(this.when(i,d)*.86+.14*random()):.03+(this.solo?.2:.30)*random();this.ts[i]=random();
   this.P.set(this.H.subarray(3*i,3*i+3),3*i);this.S.set(this.Hs.subarray(3*i,3*i+3),3*i);const q=A.quat;this.Q[4*i]=q.x;this.Q[4*i+1]=q.y;this.Q[4*i+2]=q.z;this.Q[4*i+3]=q.w
  }
  this.mesh.visible=this.gears.visible=this.axles.visible=true;for(const b of this.live)b.needsUpdate=true;
  if(this.solo){this.kgeo=host3.realBrick(2,4,1.2,.2);this.kmat=new T.MeshStandardMaterial({color:'#e8231c',roughness:.2,metalness:.03,emissive:'#ff5a12',emissiveIntensity:0});const k=this.key1=new T.Mesh(this.kgeo,this.kmat);k.frustumCulled=false;k.visible=false;this.view.actors.add(k)}
 }
 // The whole arena, in one little brick. It sits. It wobbles. It cannot hold.
 lastBrick(p,dt){
  const k=this.key1;if(!k)return;const q=(p-HOLD)/(BURST-HOLD),M=this.M;k.visible=p>.16&&p<BURST;if(!k.visible)return;
  this.gulp=(this.gulp||0)*exp(-dt*9);let a=0,b=0,lift=0;const hits=[[.17,.20],[.37,.36],[.55,.56]];
  for(const[h,m]of hits)if(q>h){const u=q-h,w=m*exp(-u*13)*sin(u*88);a+=w;b+=w*.45}
  if(q>.74){const u=(q-.74)/.26;a+=(.05+.5*u*u)*sin(q*230);b+=(.04+.35*u*u)*sin(q*197+1)}
  const u=clamp(q),grow=smooth((p-.16)/(HOLD-.16)),pre=p<HOLD?1-grow:0;lift=abs(sin(a))*.055;
  k.position.set(M.x+pre*.25*sin(p*190),M.y+lift+pre*.25*cos(p*170),M.z);
  const face=this.yawIn+.62;k.quaternion.setFromAxisAngle(axis.set(0,1,0),face+(pre*pre*22));k.quaternion.multiply(qa.setFromAxisAngle(axis.set(0,0,1),a+pre*3)).multiply(qb.setFromAxisAngle(axis.set(1,0,0),b+pre*2));
  const hot=p<HOLD?.9*pre+.5*this.gulp:q<.74?.9*hits.reduce((s,[h,m])=>s+(q>h?m*exp(-(q-h)*9):0),0):.5+6*((q-.74)/.26)**3;
  k.scale.setScalar((.03+.20*grow)*(1+.16*this.gulp+(q>.74?.28*((q-.74)/.26)**4:0)));this.kmat.emissiveIntensity=hot
 }
 // The order the arena comes undone in, one little brick after another.
 when(i,d){const H=this.H,x=H[3*i],y=H[3*i+1],z=H[3*i+2],A=this.away,near=min(1,d/88)**.8,turn=((Math.atan2(z-this.hit.z,x-this.hit.x)*this.dir/TAU+1)%1);switch(this.storm.peel){case'sweep':return clamp(.5+(x*A.z-z*A.x)*this.dir/110)*.55+.45*near;case'up':return clamp((y+5)/60)*.45+.55*near;case'down':return (1-clamp((y+4)/50))*.35+.65*near;case'spiral':return((near*2.2+turn)%1)*.30+.70*near;default:return near}}
 planHome(){
  const {B,N,D}=this,now=this.u;for(let i=0;i<N;i++){
   if(i<B){const x=D[3*i],z=D[3*i+2],d=hypot(x,D[3*i+1]*1.4,z),far=min(1,d/92),y=max(0,D[3*i+1]),turn=((Math.atan2(z,x)*this.dir/TAU+1)%1);
    // The new floor winds outward from the middle, walls climb behind it, the sky closes last.
    const o=clamp(.60*far**.55+.014*y+.20*((turn+far*1.5)%1)+.08*random());this.td[i]=max(now+.004,BURST+.012+(this.solo?.150:.195)*o);this.te[i]=min(.905,this.td[i]+(this.solo?.115:.125)+.03*random()+.02*far)}
   else{this.td[i]=9;this.te[i]=9}}
 }
 step(){
  const f=this.flow,p=this.u=f.phase;this.done=p>=1;
  if(!this.mesh)return;
  if(p>=.985){this.dispose();return}
  if(!this.A)return;
  const last=this.lastP??p,dt=clamp((p-last)*SECONDS,0,.09);this.lastP=p;this.clock=(this.clock||0)+dt;this.melt.time.value=this.clock;
  const B8=this.beats??=this.solo?[[.02,'slam',.9,.7,1],[.05,'scatter',.8,.1],[.11,'surge',.5,0],[.18,'cyclone',.6,0],[.25,'surge',.8,.12],[.32,'freight',.8,.18],[.385,'cyclone',.9,.2],[HOLD,'snap',1,.12],[HOLD+.17*(BURST-HOLD),'plate',.6,.03],[HOLD+.37*(BURST-HOLD),'plate',.8,.05],[HOLD+.55*(BURST-HOLD),'chassis',.9,.08],[HOLD+.74*(BURST-HOLD),'surge',1,.1],[BURST,'slam',1,1.15,2.4],[BURST+.015,'ko',1,0],...Array.from({length:12},(_,i)=>[.70+.0168*i,i%4===3?'piston':'plate',.34+.03*i,i%4===3?.14+.014*i:.05]),[.908,'chassis',1,.5,.8]]:[[.02,'slam',.9,.7,1],[.05,'scatter',.8,.1],[.11,'surge',.5,0],[.19,'cyclone',.6,0],[.27,'surge',.7,.10],[.35,'freight',.7,.16],[.42,'cyclone',.9,.24],[.475,'surge',1,.34],[BURST,'slam',1,1.15,2.1],[.56,'heavySwing',.8,0],...Array.from({length:13},(_,i)=>[.655+.0185*i,i%4===3?'piston':'plate',.34+.03*i,i%4===3?.14+.014*i:.05]),[.908,'chassis',1,.5,.8]];
  while(this.beat<B8.length&&p>=B8[this.beat][0]){const[,n,v,s,b]=B8[this.beat++];window.morphBeat?.(n,(this.beat%2?-.25:.25),v);if(s)this.view.strike(s,1,0,s>.8);if(b)window.feel?.boom?.(b)}
  // One ramp drives everything: suction, spin, light and camera all climb together and never level off.
  const solo=this.solo;this.calm=solo&&p<BURST?smooth((p-HOLD+.05)/.05):0;if(solo)this.lastBrick(p,dt);
  const ramp=this.ramp=clamp(p/(solo?HOLD:BURST)),post=max(0,p-BURST),power=p<BURST?ramp**2.2:exp(-post*7);this.power=power;
  this.run+=dt*(p<BURST?(1.2+9*ramp**2.6)*(1-.94*this.calm):-(11*exp(-post*6)+1.2));
  this.melt.glow.value=p<BURST?(.25*ramp+.75*ramp**5)*(1-this.calm):(solo?6:4.6)*exp(-post*42)+1.3*exp(-post*11);this.melt.liveB.value=p>=.93?WB:1;this.melt.fade.value=smooth((p-.945)/.035);
  const t0=performance.now(),tight=(this.ms||0)>6,n=tight?1:max(1,min(2,Math.ceil(dt/.021))),h=dt/n;this.tight=tight;this.sound(p,dt);this.melt.screenH.value=(this.view.canvas?.height||800)*.5;
  for(let s=0;s<n&&h>0;s++)this.physics(p-(n-1-s)*h/SECONDS,h);
  this.ms=mix(this.ms||0,performance.now()-t0,.15);
  this.shade();for(const b of this.live)b.needsUpdate=true;
  this.drawLines(p)
 }
 physics(p,h){
  const {N,B,P,Vv:V,Q,S,W,Mi,st,Hs,Ls,D,Ds,tr,td,te,ts,hot,X0,V0,Q0,M,e,dir}=this,c=this.view.camera.position,pb=this.flow.proxy?.bots[this.flow.side],wx=pb?.x??this.win.x,wz=pb?.z??this.win.z;
  const nx0=this.bn.x,ny0=this.bn.y,nz0=this.bn.z,bx=this.bt.x,by=this.bt.y,bz=this.bt.z,solo=this.solo,ramp=clamp(p/(solo?HOLD:BURST)),pull=ramp*ramp,cool=exp(-h*3),post=max(0,p-BURST),lens=solo?(p>.36&&p<BURST+.02?1.6:4.4):p>.40&&p<.64?2.2:4.4,boom=!this.blown&&p>=BURST;let loose=0,home=0,through=0;if(boom)this.blown=true;
  const tumble=(i,k)=>{const j=3*i,q=4*i,ax=W[j]*h*.5*k,ay=W[j+1]*h*.5*k,az=W[j+2]*h*.5*k,x=Q[q],y=Q[q+1],z=Q[q+2],w=Q[q+3];let X=x+ax*w+ay*z-az*y,Y=y+ay*w+az*x-ax*z,Z=z+az*w+ax*y-ay*x,K=w-ax*x-ay*y-az*z;const l=1/sqrt(X*X+Y*Y+Z*Z+K*K);Q[q]=X*l;Q[q+1]=Y*l;Q[q+2]=Z*l;Q[q+3]=K*l};
  const size=(i,A,R,u,f=1)=>{const j=3*i;S[j]=(A[j]+(R[j]-A[j])*u)*f;S[j+1]=(A[j+1]+(R[j+1]-A[j+1])*u)*f;S[j+2]=(A[j+2]+(R[j+2]-A[j+2])*u)*f};
  for(let i=0;i<N;i++){
   const j=3*i;let s=st[i];hot[i]*=cool;
   if(s===0){
    // It loosens first: a rattle, a lift, then the wind has it.
    const pre=clamp((p-tr[i]+.030)/.030);Mi[4*i]=pre*.85;if(pre>0){const q=pre*pre*.05*Hs[j+1]*(random()-.5);P[j]=this.H[j]+q;P[j+1]=this.H[j+1]+pre*pre*.12*Hs[j+1]+q}
    if(p>=tr[i]){st[i]=s=1;const x=P[j]-this.hit.x,z=P[j+2]-this.hit.z,d=hypot(x,z)||1,f=9*exp(-d/7);V[j]=x/d*f+rnd(1.2);V[j+1]=2.5+3.5*random()+f*.5;V[j+2]=z/d*f+rnd(1.2);for(let a=0;a<3;a++)W[j+a]=rnd(3);hot[i]=.55*exp(-d/16)+.12}}
   if(s===7){S[j]=S[j+1]=S[j+2]=1e-5;P[j]=M.x;P[j+1]=M.y;P[j+2]=M.z;
    if(boom){st[i]=s=4;const z=rnd(),a=random()*TAU,q=sqrt(1-z*z),o=9+44*random()**1.3;V[j]=q*cos(a)*o;V[j+1]=z*o*.8+5;V[j+2]=q*sin(a)*o;for(let a=0;a<3;a++)W[j+a]=rnd(24);hot[i]=1.2;this.tr[i]=p}else continue}
   if(s===1||s===4){
    loose++;let x=P[j],y=P[j+1],z=P[j+2],vx=V[j],vy=V[j+1],vz=V[j+2];
    const dx=x-M.x,dy=y-M.y,dz=z-M.z,ax=dx*e.x+dy*e.y+dz*e.z,rx=dx-e.x*ax,ry=dy-e.y*ax,rz=dz-e.z*ax,rho=sqrt(rx*rx+ry*ry+rz*rz)+.05,r=sqrt(rho*rho+ax*ax);
    // swirl: e x radial. Angular speed climbs toward the eye, as angular momentum says it must.
    const sx=(e.y*rz-e.z*ry)/rho*dir,sy=(e.z*rx-e.x*rz)/rho*dir,sz=(e.x*ry-e.y*rx)/rho*dir,age=(p-tr[i])*SECONDS;
    if(boom&&!(solo&&hot[i]>1.1)){const o=(r<14?5+15*random():3+6*random())*(r<14?1:-1+.8*random()),l=1/(r+.3);vx+=(dx*l+e.x*.5+rnd(.35))*o;vy+=(dy*l+e.y*.5+.25+rnd(.3))*o;vz+=(dz*l+e.z*.5+rnd(.35))*o;for(let a=0;a<3;a++)W[j+a]+=rnd(12);hot[i]=max(hot[i],exp(-r*.10));if(s===1)st[i]=s=4}
    if(s===1){
     // Each part has its own moment. The crowd thins to a trickle, then the last few go in one at a time.
     const due=solo?max(min(HOLD-.022,tr[i]+.075),.235+(HOLD-.005-.235)*(1-Math.cbrt(1-i*.6180339887%1))):0,left=(due-p)*SECONDS,need=solo?min(70,(r+.3)/max(.05,left)):0;
     const w=smooth(age/.75),th=Math.atan2(rx*bx+ry*by+rz*bz,rx*nx0+ry*ny0+rz*nz0),wave=sin(this.arms*th*dir+2.6*Math.log(rho+.6)+this.run*1.2),sink=max(need,(solo?.55:1)*(3+r*(1.0+(r>24?3.6:2.5)*pull+(r>24?1.6:0)))*(1+.38*wave)),spin=rho*(1.9+5.2*pull)*(12/(rho+6))+wave*(3+5*ramp)*min(1,rho*.3),g=1-exp(-h*(1.2+6.5*w+(solo?16*clamp(1-left/.5):0))),cup=(-.46*rho*(1-pull)-ax)*(1.2+2.4*ramp)*(r>24?.25:1),hold=spin*abs(spin)/rho*h*w*.9;
     const ux=-dx/r*sink+sx*spin+e.x*cup,uy=-dy/r*sink+sy*spin+e.y*cup,uz=-dz/r*sink+sz*spin+e.z*cup;
     vx+=(ux*w-vx*w)*g;vy+=(uy*w-vy*w)*g-7*(1-w)*h;vz+=(uz*w-vz*w)*g;vx-=rx/rho*hold;vy-=ry/rho*hold;vz-=rz/rho*hold;
     for(let a=0;a<3;a++)W[j+a]+=rnd(20)*pull*h*4;
     const f=clamp(.42+r*.085);size(i,Hs,Ls,smooth(age/.55),f);Mi[4*i]=.85+.15*smooth(age/.2);hot[i]=max(hot[i],.75*exp(-r*.32)*(.4+ramp));
     if(solo){const f2=clamp(.10+r*.11);size(i,Hs,Ls,smooth(age/.55),max(.02,f2));if(r<.6||p>HOLD){st[i]=7;this.gulp=min(1,(this.gulp||0)+.012);S[j]=S[j+1]=S[j+2]=1e-5;continue}}
     else if(r<1.5+1.3*pull){st[i]=s=4;this.ts[i]=p;const q=7+3*ramp;vx=vx*.35+e.x*q;vy=vy*.35+e.y*q;vz=vz*.35+e.z*q}
    }else{
     through++;
     if(p<BURST){ // out the far side: the same spin, opening like a flower
      const R=1.5+max(0,ax)*.42,spin=rho*(2.0+8.5*pull)*(11/(rho+5.5)),g=1-exp(-h*5),out=(R-rho)*3.2,go=max(.8,6.5-ax*.5);
      vx+=(rx/rho*out+sx*spin+e.x*go-vx)*g;vy+=(ry/rho*out+sy*spin+e.y*go-vy)*g;vz+=(rz/rho*out+sz*spin+e.z*go-vz)*g;{const hold=spin*spin/rho*h*.9;vx-=rx/rho*hold;vy-=ry/rho*hold;vz-=rz/rho*hold}size(i,Hs,Ls,1,clamp(.5+r*.07))}
     else{const k=exp(-post*3.2),spin=rho*5.6*(11/(rho+5.5))*k,g=1-exp(-h*3.4*k),d=exp(-h*.9);vx=(vx+(sx*spin-vx*.4)*g)*d;vy=(vy+(sy*spin-vy*.4)*g)*d-5*h*(1-k);vz=(vz+(sz*spin-vz*.4)*g)*d;
      if(i<B)size(i,Hs,Ls,1,clamp(.75+post*6))}
     Mi[4*i]=1;if(p>=BURST)Mi[4*i+1]=max(Mi[4*i+1],this.Bp?smooth(post/.055):0);
     if(i>=B&&p>BURST){size(i,ZERO3(this),Ls,1-smooth((post-.10)/.17))}
     else if(this.Bp&&p>=td[i]){st[i]=s=5;if(te[i]-p<.05)te[i]=p+.05;td[i]=p;
      // keep the momentum, wind the landing path round the new arena
      const fi=(1.55-.9*min(1,hypot(D[j],D[j+2])/80))*dir,T_=(te[i]-p)*SECONDS,C=cos(-fi),Sn=sin(-fi);hot[i]=max(hot[i],.2);this.tr[i]=fi;
      X0[j]=C*x+Sn*z;X0[j+1]=y;X0[j+2]=-Sn*x+C*z;const wv=-2*fi/T_,tx=vx-wv*z,tz=vz+wv*x;V0[j]=C*tx+Sn*tz;V0[j+1]=vy+6*random();V0[j+2]=-Sn*tx+C*tz;const l=hypot(V0[j],V0[j+1],V0[j+2]),q=min(1,70/(l+.01));V0[j]*=q;V0[j+1]*=q;V0[j+2]*=q;Q0.set(Q.subarray(4*i,4*i+4),4*i);this.Sz??=new Float32Array(N);this.Sz[i]=S[j]/(Ls[j]||1)}
    }
    if(s!==5){
     x+=vx*h;y+=vy*h;z+=vz*h;if(y<.1&&hypot(x,z)<15&&vy<0&&p>BURST){y=.1;vy*=-.42;vx*=.8;vz*=.8}
     // The winner is solid. Parts bounce off his armor.
     {const ox=x-wx,oz=z-wz,d=hypot(ox,oz);if(d<1.7&&y<4.9&&d>.01){const q=1.7/d,nx=ox/d,nz=oz/d,vn=vx*nx+vz*nz;x=wx+ox*q;z=wz+oz*q;if(vn<0){vx-=1.5*vn*nx;vz-=1.5*vn*nz;hot[i]=max(hot[i],.35)}}}
     {const ox=x-c.x,oy=y-c.y,oz=z-c.z,d=hypot(ox,oy,oz);if(d<lens&&d>.01){const q=mix(1,lens/d,min(1,h*9));x=c.x+ox*q;y=c.y+oy*q;z=c.z+oz*q}}
     P[j]=x;P[j+1]=y;P[j+2]=z;V[j]=vx;V[j+1]=vy;V[j+2]=vz;tumble(i,1)}
   }
   if(s===5){const T_=(te[i]-td[i])*SECONDS,u=clamp((p-td[i])/(te[i]-td[i])),u2=u*u,u3=u2*u,a=2*u3-3*u2+1,b=(u3-2*u2+u)*T_,d=3*u2-2*u3,fi=tr[i]*(1-u)*(1-u),C=cos(fi),Sn=sin(fi),hx=a*X0[j]+b*V0[j]+d*D[j],hz=a*X0[j+2]+b*V0[j+2]+d*D[j+2],ox=P[j],oy=P[j+1],oz=P[j+2],k=1/max(h,.001);
    P[j]=C*hx+Sn*hz;P[j+1]=a*X0[j+1]+b*V0[j+1]+d*D[j+1];P[j+2]=-Sn*hx+C*hz;V[j]=(P[j]-ox)*k;V[j+1]=(P[j+1]-oy)*k;V[j+2]=(P[j+2]-oz)*k;
    const q=this.Bp.quat,v=smooth((u-.2)/.8),J=4*i;let qx=Q0[J],qy=Q0[J+1],qz=Q0[J+2],qw=Q0[J+3];if(qx*q.x+qy*q.y+qz*q.z+qw*q.w<0){qx=-qx;qy=-qy;qz=-qz;qw=-qw}qx+=(q.x-qx)*v;qy+=(q.y-qy)*v;qz+=(q.z-qz)*v;qw+=(q.w-qw)*v;const l=1/sqrt(qx*qx+qy*qy+qz*qz+qw*qw);Q[J]=qx*l;Q[J+1]=qy*l;Q[J+2]=qz*l;Q[J+3]=qw*l;
    size(i,Ls,Ds,smooth((u-.35)/.65),mix(this.Sz[i],1,u));Mi[4*i+1]=max(Mi[4*i+1],smooth(post/.055));Mi[4*i]=1;if(u>=1){st[i]=6;hot[i]=1;P[j]=D[j];P[j+1]=D[j+1];P[j+2]=D[j+2];size(i,Ls,Ds,1)}}
   else if(s===6){home++;Mi[4*i+1]=1;Mi[4*i]=1-smooth((p-te[i])/.024);hot[i]*=.93;V[j]=V[j+1]=V[j+2]=0}
   Mi[4*i+2]=hot[i]*hot[i]*(s===6?.9:1)
  }
  this.homeN=home;this.looseN=loose;this.throughN=through;
  if(loose>40&&!(this.tight&&(this.skip=!this.skip)))this.collide()
 }
 // Wrecking-ball sound, placed in the room: the blast rolls outward, loose parts
 // clatter where they really are, and every rebuild click comes from its own spot.
 sound(p,dt){
  const C=window.crashAt,{P,Vv:V,st,B}=this;if(!C)return;const h=this.hit,m=this.M,cue=this.cue??={};
  const once=(k,at,f)=>{if(!cue[k]&&p>=at){cue[k]=1;f()}};
  once('a',.022,()=>{C('ball',h.x,1,h.z,1.15,.72);C('wreck',h.x,1,h.z,1.1,.80,.02);for(let k=0;k<9;k++){const a=k/9*TAU+random(),r=9+22*random();C(['rubble','masonry','crush','brick'][k%4],h.x+r*cos(a),1+6*random(),h.z+r*sin(a),.85-.02*r,.74+.25*random(),.06+.07*k+r*.006)}});
  once('w',.30,()=>{for(let k=0;k<10;k++){const a=k*.9,r=14-k;C(['rubble','crush'][k%2],m.x+r*cos(a),m.y,m.z+r*sin(a),.25+.05*k,.8+.05*k,.14*k)}});
  once('b',BURST,()=>{C('wreck',m.x,m.y,m.z,1.2,.68);C('ball',m.x,m.y,m.z,1.05,.60,.03);for(let k=0;k<8;k++){const a=k/8*TAU,r=8+16*random();C(['crush','rubble','masonry'][k%3],m.x+r*cos(a),m.y+r*.4*rnd(),m.z+r*sin(a),.75,.8+.3*random(),.05+.055*k)}});
  this.tickT=(this.tickT||0)+dt;const gap=p<BURST?.075-.035*p/BURST:p<.9?.048:9;
  if(this.tickT>gap&&p>.05){this.tickT=0;for(let tries=0;tries<14;tries++){const i=random()*B|0,s=st[i],j=3*i;
   if(s===1||s===4){const v=hypot(V[j],V[j+1],V[j+2]);if(v>7){C(v>15?'brick':'clank',P[j],P[j+1],P[j+2],min(.5,.12+v*.014),.9+.5*random());break}}
   else if(s===6&&this.hot[i]>.2){C(random()<.7?'brick':'clank',P[j],P[j+1],P[j+2],.42,1.05+.5*(p-.58)+.25*random());break}}}
 }
 // Count parts per cell, then look from each part toward the sun and around it.
 shade(){
  const {N,P,O,dens:g,M,st}=this,K=24,c=1.15,ox=M.x-K*c/2,oy=-2,oz=M.z-K*c/2;this.odd=!this.odd;g.fill(0);
  const at=(x,y,z)=>x<0||y<0||z<0||x>=K||y>=K||z>=K?0:g[(z*K+y)*K+x];
  for(let i=0;i<N;i++){const x=(P[3*i]-ox)/c|0,y=(P[3*i+1]-oy)/c|0,z=(P[3*i+2]-oz)/c|0;if(x>=0&&y>=0&&z>=0&&x<K&&y<K&&z<K)g[(z*K+y)*K+x]++}
  for(let i=this.odd?1:0;i<N;i+=2){if(st[i]===0||st[i]===6){O[i]=1;continue}const x=(P[3*i]-ox)/c,y=(P[3*i+1]-oy)/c,z=(P[3*i+2]-oz)/c;let s=.5*at(x|0,y|0,z|0);for(let k=1;k<5;k++)s+=at((x-.58*k)|0,(y+k)|0,(z+.56*k)|0);O[i]+=(exp(-s*.028)-O[i])*.35}
 }
 // Parts push each other apart: a hashed grid, one pass.
 collide(){
  const {N,P,Vv:V,S,st,head,nextp,hot}=this,C=1/.55;head.fill(-1);
  const key=(x,y,z)=>((x*73856093^y*19349663^z*83492791)>>>0)&16383;
  for(let i=0;i<N;i++){
   if(st[i]!==1&&st[i]!==4)continue;const j=3*i,x=P[j],y=P[j+1],z=P[j+2];if(abs(x)>24||abs(z)>24||y>24)continue;
   const gx=floor(x*C),gy=floor(y*C),gz=floor(z*C),ri=.42*min(.6,S[j]);
   for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(let c=-1;c<2;c++){let o=head[key(gx+a,gy+b,gz+c)],lim=4;
    while(o>=0&&lim--){const q=3*o,dx=x-P[q],dy=y-P[q+1],dz=z-P[q+2],rr=ri+.42*min(.6,S[q]),d2=dx*dx+dy*dy+dz*dz;
     if(d2<rr*rr&&d2>1e-6){const d=sqrt(d2),nx=dx/d,ny=dy/d,nz=dz/d,push=(rr-d)*.5;P[j]+=nx*push;P[j+1]+=ny*push;P[j+2]+=nz*push;P[q]-=nx*push;P[q+1]-=ny*push;P[q+2]-=nz*push;
      const vn=(V[j]-V[q])*nx+(V[j+1]-V[q+1])*ny+(V[j+2]-V[q+2])*nz;if(vn<0){const im=-.72*vn;V[j]+=im*nx;V[j+1]+=im*ny;V[j+2]+=im*nz;V[q]-=im*nx;V[q+1]-=im*ny;V[q+2]-=im*nz;if(vn<-16){hot[i]=max(hot[i],.5);hot[o]=max(hot[o],.5)}}}
     o=nextp[o]}}
   const k=key(gx,gy,gz);nextp[i]=head[k];head[k]=i}
 }
 drawLines(p){
  const L=this.lines,a=this.lp,{P,st,D,B,LN}=this,on=smooth((p-.58)/.05)*(1-smooth((p-.87)/.03));L.visible=on>.01;if(!L.visible)return;
  L.material.opacity=.42*on;L.material.color.copy(p<.5?this.melt.tintA.value:this.melt.tintB.value).lerp(WHITE,.25);const s=floor(B/LN);
  for(let k=0;k<LN;k++){const i=k*s,o=6*k;if(st[i]===5)for(let j=0;j<3;j++){a[o+j]=P[3*i+j];a[o+3+j]=D[3*i+j]}else for(let j=0;j<6;j++)a[o+j]=0}
  L.geometry.attributes.position.needsUpdate=true
 }
 lens(view,c){
  const p=this.u;this.livePose=grab(c,this.livePose);if(!this.A)return;
  const A=this.A,M=this.M,Z=this.storm,dir=this.dir,pb=this.flow.proxy?.bots[this.flow.side],ex=pb?pb.x:this.win.x,ez=pb?pb.z:this.win.z;
  if(this.solo)return this.lensSolo(view,c,p,A,M,Z,dir,ex,ez);
  // In: a tightening spiral that only ever speeds up. Through the eye. Out: the same speed, unwinding into the new arena.
  let yaw,far,up,hd,pt,roll;const CROSS=BURST-.004,look=(x,y,z,tx,ty,tz)=>[Math.atan2(x-tx,z-tz),Math.atan2(ty-y,hypot(x-tx,z-tz))];
  const s=clamp(p/CROSS),draw=.20*smooth(s/.55)+.80*s**4.4;
  yaw=this.yawA+Z.twist*dir*s**2.2;far=this.rA*(1-draw);up=mix(A.pos.y,M.y,smooth((s-.06)*1.07));
  let x=M.x+sin(yaw)*far,y=up,z=M.z+cos(yaw)*far;const aim=smooth((s-.10)/.58),q0=eul.setFromQuaternion(A.quat,'YXZ');
  if(p<CROSS){const l=far>.9?look(x,y,z,M.x,M.y,M.z):[yaw,this.lastPt||0];this.lastPt=l[1]*clamp(far/3);let dh=(l[0]-q0.y)%TAU;if(dh>PI)dh-=TAU;if(dh<-PI)dh+=TAU;hd=q0.y+dh*aim;pt=mix(q0.x,this.lastPt,aim);roll=Z.roll*dir*(s**3.2*.9+2.0*s**8);this.hdIn=hd;this.rollIn=roll}
  else{
   const B=this.Bp||this.livePose,o=clamp((p-CROSS)/(.865-CROSS)),open=1-(1-o)**2.2,bx=B.pos.x-ex,bz=B.pos.z-ez,yawB=Math.atan2(bx,bz),rB=hypot(bx,bz),y0=this.yawIn+PI;let dy=(yawB-y0)%TAU;if(dir>0&&dy<-.35)dy+=TAU;if(dir<0&&dy>.35)dy-=TAU;
   const wind=smooth(o*1.03),cx=mix(M.x,ex,wind),cz=mix(M.z,ez,wind);yaw=y0+dy*wind;far=rB*open*(1+.34*sin(PI*o));x=cx+sin(yaw)*far;z=cz+cos(yaw)*far;y=mix(M.y,B.pos.y,smooth(o))+2.6*sin(PI*o);
   // turn to look back while the eye spits us out
   const back=smooth((p-CROSS+.006)/.20),qb0=eul2.setFromQuaternion(B.quat,'YXZ'),settle=smooth((o-.30)/.62),ty=mix(M.y,2.6,smooth(o*.95)),l=far>.5?look(x,y,z,cx,ty,cz):[y0,0];
   const turned=this.hdIn+PI*dir;let dh=(l[0]-turned)%TAU;if(dh>PI)dh-=TAU;if(dh<-PI)dh+=TAU;hd=this.hdIn+(PI*dir+dh*smooth(o*2.4))*back;pt=l[1]*back;let d2=(qb0.y-hd)%TAU;if(d2>PI)d2-=TAU;if(d2<-PI)d2+=TAU;hd+=d2*settle;pt=mix(pt,qb0.x,settle);roll=this.rollIn*(1-smooth(o/.42))**1.5
  }
  const j=shot;j.pos.set(x,max(1.1,y),z);j.quat.setFromEuler(eul2.set(pt,hd,roll,'YXZ'));j.proj=A.proj;
  if(p<.05)j.pos.lerp(A.pos,1-smooth(p/.05)),j.quat.slerp(A.quat,1-smooth(p/.05));
  setPose(c,j,1);
  // the lens widens with speed
  const wide=p<BURST?1-.40*clamp(p/BURST)**5:1-.40*exp(-(p-BURST)*10),pe=c.projectionMatrix.elements;pe[0]*=wide;pe[5]*=wide;
  if(p>CROSS&&this.Bp){const k=smooth((p-.76)/.115);if(k){tail.pos=this.Bp.pos;tail.quat=this.Bp.quat;tail.proj=this.Bp.proj;setPose(c,tail,k)}}
  c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
  const grow=p<BURST?clamp(p/BURST)**3*.10:0,q=view.steady||p>.90?0:min(.7,view.pulse||0)+grow;if(q>.001){const t=view.hitClock,T2=this.clock||0;c.translateX(.13*q*sin(61*t+T2*47));c.translateY(.16*q*cos(53*t+T2*39));c.rotateZ(.010*q*sin(44*t));c.updateMatrixWorld()}
  this.end=grab(c,this.end)
 }
 lensSolo(view,c,p,A,M,Z,dir,ex,ez){
  const q0=eul.setFromQuaternion(A.quat,'YXZ');let x,y,z,hd,pt,roll=0;const near=3.1;
  if(p<BURST){const s=clamp(p/HOLD),h=clamp((p-HOLD)/(BURST-HOLD)),d=smooth(s)*.35+.65*smooth((s-.18)/.82),yaw=this.yawA+Z.twist*dir*smooth(s)+.10*dir*h,far=mix(this.rA,near,d)-1.15*smooth(h);
   x=M.x+sin(yaw)*far;z=M.z+cos(yaw)*far;y=mix(A.pos.y,M.y+.95-.35*smooth(h),d);const aim=smooth((s-.06)/.55),th=Math.atan2(x-M.x,z-M.z);let dh=(th-q0.y)%TAU;if(dh>PI)dh-=TAU;if(dh<-PI)dh+=TAU;
   hd=q0.y+dh*aim;pt=mix(q0.x,Math.atan2(M.y+.03-y,far),aim);roll=Z.roll*dir*.22*sin(PI*s)**2;this.yS=yaw;this.fS=far;this.hS=y}
  else{const B=this.Bp||this.livePose,o=clamp((p-BURST)/(.87-BURST)),open=1-(1-o)**4,bx=B.pos.x-ex,bz=B.pos.z-ez,yawB=Math.atan2(bx,bz),rB=hypot(bx,bz);let dy=(yawB-this.yS)%TAU;if(dy>PI)dy-=TAU;if(dy<-PI)dy+=TAU;
   const w=smooth(o),cx=mix(M.x,ex,w),cz=mix(M.z,ez,w),yaw=this.yS+dy*w,far=mix(this.fS,rB,open)*(1+.30*sin(PI*o));x=cx+sin(yaw)*far;z=cz+cos(yaw)*far;y=mix(this.hS,B.pos.y,w)+2.2*sin(PI*o);
   const qb0=eul2.setFromQuaternion(B.quat,'YXZ'),settle=smooth((o-.30)/.62),ty=mix(M.y,2.6,smooth(o*1.4));hd=Math.atan2(x-cx,z-cz);pt=Math.atan2(ty-y,far);let d2=(qb0.y-hd)%TAU;if(d2>PI)d2-=TAU;if(d2<-PI)d2+=TAU;hd+=d2*settle;pt=mix(pt,qb0.x,settle);roll=.16*dir*sin(PI*min(1,o*1.6))}
  const j=shot;j.pos.set(x,max(.9,y),z);j.quat.setFromEuler(eul2.set(pt,hd,roll,'YXZ'));j.proj=A.proj;if(p<.05)j.pos.lerp(A.pos,1-smooth(p/.05)),j.quat.slerp(A.quat,1-smooth(p/.05));setPose(c,j,1);
  const wide=p<BURST?1:1-.42*exp(-(p-BURST)*11),pe=c.projectionMatrix.elements;pe[0]*=wide;pe[5]*=wide;
  if(p>BURST&&this.Bp){const k=smooth((p-.76)/.115);if(k){tail.pos=this.Bp.pos;tail.quat=this.Bp.quat;tail.proj=this.Bp.proj;setPose(c,tail,k)}}
  c.projectionMatrixInverse.copy(c.projectionMatrix).invert();const q=view.steady||p>.90?0:min(.8,view.pulse||0)*(p>HOLD&&p<BURST?.10:1);if(q>.001){const t=view.hitClock;c.translateX(.14*q*sin(61*t));c.translateY(.18*q*cos(53*t));c.rotateZ(.011*q*sin(44*t));c.updateMatrixWorld()}
  this.end=grab(c,this.end)
 }
 // Drawing notes: the count is the real count.
 hud(c,w,h){
  const p=this.u;if(!this.mesh||!this.A||p<.03||p>.93)return;const u=min(w,h)/390,n=this.N,x=14*u,y=h-16*u-(w<h?h*.02:0),fmt=v=>v.toLocaleString('en-US');
  const at=p<.24?['TEARDOWN',this.looseN||0]:p<BURST?this.solo?(p<HOLD?['DOWN TO THE LAST BRICK',this.st.reduce((a,s)=>a+(s!==7),0)]:['LAST BRICK',1]):['INTO THE VORTEX',this.throughN||0]:['REBUILD',this.homeN||0],total=p<BURST?n:this.B,a=smooth((p-.03)/.02)*(1-smooth((p-.9)/.03));
  c.save();c.globalAlpha=.9*a;c.textAlign='left';c.textBaseline='alphabetic';c.fillStyle='#fff';c.font='800 '+11*u+'px ui-monospace,Menlo,monospace';c.fillText(at[0],x,y-17*u);c.font='700 '+10*u+'px ui-monospace,Menlo,monospace';c.fillStyle='#bfe6ff';c.fillText(fmt(min(total,at[1]))+' / '+fmt(total)+' PARTS',x,y-4*u);c.fillStyle='rgba(255,255,255,.22)';c.fillRect(x,y,120*u,2.5*u);c.fillStyle='#ffc21a';c.fillRect(x,y,120*u*clamp(at[1]/total),2.5*u);c.restore()
 }
 dispose(){if(!this.mesh)return;if(this.end&&this.Bp)this.view.handoff={...this.end,t:this.view.t};for(const m of this.rig){m.removeFromParent();m.visible=false}if(this.key1){this.key1.removeFromParent();this.kgeo.dispose();this.kmat.dispose();this.key1=null}this.mesh=null}
}
const WHITE=new T.Color(1,1,1);let zero;const ZERO3=o=>{if(!zero||zero.length<o.N*3)zero=new Float32Array(o.N*3).fill(1e-5);return zero};
window.Vortex=Vortex;
// Build the rig and its shaders while the countdown runs, never in the middle of the blast.
window.warmMorph=view=>{
 if(!view.r||view.flow||view.menu||!view.post||!view.venue)return;
 try{const L=new Vortex(view,{}),r=view.r,home=r.getRenderTarget(),post=view.post;L.scan(r,view.scene,view.camera);
  for(const m of L.rig)m.visible=true;r.setRenderTarget(post.source);r.compile(view.scene,view.camera);const q=post.quad.material;post.quad.material=post.passes.melt;r.compile(post.scene,post.camera);post.quad.material=q;r.setRenderTarget(home);for(const m of L.rig){m.removeFromParent();m.visible=false}L.mesh=null}catch(e){console.warn('morph warm-up',e)}
};
})(THREE);
