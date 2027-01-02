/* Brick Bot Beef 3: the Teardown. The live arena is scanned in depth and rebuilt as thousands of
   loose parts exactly where they stand. Real forces rip it down, the parts bolt themselves into one
   huge machine, the machine overspeeds and lets go, and every part flies home into the next world. */
(function(T){
'use strict';
const host3=window;
const {sin,cos,min,max,PI,exp,hypot,random,sqrt,abs,floor}=Math,clamp=(v,a=0,b=1)=>max(a,min(b,v)),smooth=x=>{x=clamp(x);return x*x*(3-2*x)},mix=(a,b,t)=>a+(b-a)*t,TAU=2*PI;
const SECONDS=5.0,BURST=.555,SCAN2=.545;
window.vortexPass=`
 uniform sampler2D prevWorld,nextWorld,glyphs;
 uniform vec2 hub;
 uniform float phase,aspect,clock,ready;
 uniform vec3 tintA,tintB;
 float h21(vec2 p){p=mod(p,289.);p=fract(p*vec2(.12334,.34545));p+=dot(p,p.yx+34.345);return fract((p.x+p.y)*p.x*7.13);}
 float line(float d,float w){float a=fwidth(d)+.0005;return 1.-smoothstep(w,w+a*1.5,abs(d));}
 void main(){
  if(ready<.5){gl_FragColor=vec4(texture2D(prevWorld,st).rgb,1.);return;}
  float land=smoothstep(.935,.965,phase);
  if(land>=1.){gl_FragColor=vec4(texture2D(nextWorld,st).rgb,1.);return;}
  // The drawing board: a drafting sheet with the machine's wheels laid out on it.
  vec2 d=(st-hub)*vec2(aspect,1.)*2.;float r=length(d),ang=atan(d.y,d.x),p=phase;
  vec3 ink=mix(tintA,tintB,smoothstep(.48,.62,p)),col=mix(vec3(.006,.012,.034),ink*.045,.45)*(1.2-.5*r);
  vec2 g=d*9.;vec2 e=abs(fract(g)-.5),e2=abs(fract(g*.2)-.5);
  col+=ink*(.035*(line(e.x-.5,.01)+line(e.y-.5,.01))+.10*(line(e2.x-.5,.004)+line(e2.y-.5,.004)));
  float on=smoothstep(.10,.34,p)*(1.-smoothstep(.56,.8,p));
  for(int k=0;k<4;k++){
   float f=float(k),R=.42+f*.36,s=(mod(f,2.)*2.-1.),a=ang+s*p*(4.-f),n=20.+f*14.;
   float sweep=step(fract(ang/6.28318+.25+f*.2),on*1.02);
   col+=ink*sweep*(.34*line(r-R,.0025)+.22*step(.42,abs(fract(a*n/6.28318)-.5))*step(R-.045,r)*step(r,R));
   vec2 c=vec2(a*n*.6/6.28318,(r-R-.02)/.06);if(c.y>0.&&c.y<1.){float id=floor(h21(vec2(floor(c.x),f))*41.99);vec2 q=clamp(fract(c),.04,.96);col+=ink*.38*sweep*step(.35,h21(vec2(floor(c.x),f+9.)))*texture2D(glyphs,(vec2(mod(id,8.),floor(id/8.))+q)/vec2(8.,6.)).r;}
  }
  float burst=exp(-abs(p-${BURST.toFixed(3)})*30.);
  col+=mix(ink,vec3(1.),.4)*(exp(-r*3.4)*.5*on+exp(-r*2.)*1.25*burst);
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
window.vortexUniforms=()=>({glyphs:{value:letters()},hub:{value:new T.Vector2(.5,.5)},phase:{value:0},ready:{value:0},aspect:{value:1},clock:{value:0},tintA:{value:new T.Color()},tintB:{value:new T.Color()}});
const tmp=new T.Vector3(),tmp2=new T.Vector3(),tmp3=new T.Vector3(),qa=new T.Quaternion(),qb=new T.Quaternion(),m4=new T.Matrix4(),axis=new T.Vector3();
window.vortexFrame=(u,flow,camera,w,h)=>{
 const L=flow.liquid;u.phase.value=flow.phase;u.aspect.value=w/h;u.clock.value=flow.lastTime||0;u.ready.value=L?.A?1:0;
 const P=window.venuePalettes;u.tintA.value.set(P[flow.from][0]);u.tintB.value.set(P[flow.to][0]);
 if(L?.M){tmp.copy(L.M).project(camera);u.hub.value.set(clamp(tmp.x*.5+.5,-.5,1.5),clamp(tmp.y*.5+.5,-.5,1.5))}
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
 uniform sampler2D worldA,worldB,sky,glyphs;uniform vec2 cell;uniform vec3 tintA,tintB,core;uniform float glow,fade,metal,time;
 varying vec3 vL,vN,vW,vV;varying vec4 vM,vU;varying float vT,vO;varying vec3 vS;
 float vn(vec2 p);
 float vh(vec2 p){p=fract(p*vec2(.1031,.1030)+.17);p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
 vec3 env(vec3 d,float l){vec4 e=texture2D(sky,vec2(.5+atan(d.z,d.x)*.15915494,.5+asin(clamp(d.y,-1.,1.))*.31830989),l);return e.rgb*(e.a*12.);}
 float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(vh(i),vh(i+vec2(1.,0.)),f.x),mix(vh(i+vec2(0.,1.)),vh(i+vec2(1.,1.)),f.x),f.y);}
 void main(){
  if(fade>0.&&vh(floor(gl_FragCoord.xy))<fade)discard;
  float lift=vM.x,m=vM.y,heat=vM.z,id=vM.w;vec3 N=normalize(vN),V=normalize(vV),tint=mix(tintA,tintB,m);if(dot(N,V)<0.)N=-N;
  vec3 a=texture2D(worldA,vU.xy).rgb,b=texture2D(worldB,vU.zw).rgb,own=mix(a,b,m),pict=own;
  bool front=vL.z>.499;
  if(front&&lift<.999&&metal<.5){vec2 o=vL.xy*cell;pict=mix(texture2D(worldA,clamp(vU.xy+o,.0005,.9995)).rgb,texture2D(worldB,clamp(vU.zw+o,.0005,.9995)).rgb,m);}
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
// ---- ten machines. Each lays out its own slots, drives its own bearings, and picks its own shot ----
const rnd=(a=1)=>(random()*2-1)*a,BOX=(list)=>{const A=list.map(b=>2*(b[3]*b[4]+b[4]*b[5]+b[3]*b[5])),S=A.reduce((a,b)=>a+b);return()=>{let u=random()*S,i=0;while(u>A[i]&&i<A.length-1)u-=A[i++];const[x,y,z,w,h,d]=list[i],q=[rnd(.5),rnd(.5),rnd(.5)],f=random()*(w*h+h*d+w*d);q[f<w*h?2:f<w*h+h*d?0:1]=random()<.5?-.5:.5;return[x+q[0]*w,y+q[1]*h,z+q[2]*d]}};
const ball=r=>{const y=rnd(),a=random()*TAU,s=sqrt(1-y*y);return[r*s*cos(a),r*y,r*s*sin(a)]};
const GLYPH={K:['#..#','#.#.','##..','##..','##..','#.#.','#..#'],O:['.##.','#..#','#..#','#..#','#..#','#..#','.##.']};
const word=(g,cx)=>{const c=[];GLYPH[g].forEach((row,j)=>[...row].forEach((q,i)=>{if(q==='#')c.push([cx+(i-1.5)*1.25,(3-j)*1.25+1.5,0,1.25,1.25,1.7])}));return BOX(c)},KK=word('K',-3.6),OO=word('O',3.1);
const knot=(f,s=1)=>{const r=cos(3*f)+2.25;return[r*cos(2*f)*2.25*s,r*sin(2*f)*2.25*s,-sin(3*f)*2.25*s]},belt=(u,v)=>{const R=5.7+v*cos(u/2);return[R*cos(u),R*sin(u),v*sin(u/2)]};
const DESIGNS=[
 {name:'GYROSCOPE',blast:'blast',home:'center',cam:{th:1.4,out:.62,up:1.6,roll:0},
  part(i,k,j,put,wheel){const u=random(),e=random();
   if(k===1){if(j<56){const a=j/56*TAU;return put(i,0,7.35*cos(a),7.35*sin(a),.1)}if(j<96){const a=(j-56)/40*TAU;return put(i,1,5.25*cos(a),5.25*sin(a),.1)}const a=u*TAU,r=8.5+5*random();return put(i,5,r*cos(a),r*sin(a),rnd(.45),random()*6)}
   if(k===2){const a=(floor(j/2)+.5)/16*TAU;return j<32?put(i,j%2,3.7*cos(a),3.7*sin(a),j%2?.5:-.4,0,[cos(a),sin(a),0],4.4):put(i,5,(8+5*u)*cos(e*TAU),(8+5*u)*sin(e*TAU),rnd(.5),0,ball(1),1.6)}
   if(e<.27)wheel(i,0,u,6,6.7,28,.28);else if(e<.45)wheel(i,1,u,4.25,4.8,20,.22);else if(e<.57)wheel(i,2,u,2.75,3.15,14,.16);else if(e<.66)put(i,3,...ball(1.35),u*6);
   else if(e<.76){const a=floor(u*8)/8*TAU,r=1.7+random()*4.2,o=rnd(.25);put(i,0,r*cos(a)-o*sin(a),r*sin(a)+o*cos(a),rnd(.17),a)}else{const a=u*TAU,r=8.3+4.6*random()**1.4;put(i,5,r*cos(a),r*sin(a),rnd(.5)*(.25+.05*r),a+PI/2)}},
  drive(a,sp,set){set(0,[1,.3,0,.22+.16*sin(a*.5)],[0,0,1,a]);set(1,[1,.4,0,.9+a*.55],[0,0,1,-a*1.5]);set(2,[.2,1,0,1.3+a*.85],[0,0,1,a*2.2]);set(3,[.3,1,.2,a*2.6]);set(5,[1,.18,0,1.16],[0,0,1,a*.42])}},
 {name:'DOUBLE HELIX',blast:'spiral',home:'up',cam:{th:-1.9,out:.75,up:-.7,roll:.16},
  part(i,k,j,put){const u=random(),e=random(),H=16.5,T=TAU*2.3,s=(t,side,r=4)=>[r*cos(t*T+side*PI),(t-.5)*H,r*sin(t*T+side*PI)];
   if(k===1){const t=(j>>1)/95,q=s(t,j&1,4.55);return put(i,0,...q,0)}
   if(k===2){const t=(j+.5)/70,q=s(t,0,1);return put(i,0,0,(t-.5)*H,0,0,[q[0],0,q[2]],7)}
   if(e<.72){const q=s(u,e<.36?0:1,4+rnd(.5));return put(i,0,q[0],q[1]+rnd(.42),q[2],u*T)}
   if(e<.86){const t=floor(u*34)/34,l=rnd(3.8),q=s(t,0,1);return put(i,0,q[0]*l,(t-.5)*H+rnd(.1),q[2]*l,t*T)}
   if(e<.92){return put(i,1,rnd(.35),rnd(H/2),rnd(.35),0)}const a=u*TAU;put(i,2,6.3*cos(a)+rnd(.2),(random()<.5?-1:1)*5.2+rnd(.25),6.3*sin(a)+rnd(.2),a)},
  drive(a,sp,set){set(0,[0,0,1,.38],[0,1,0,a*1.5]);set(1,[0,0,1,.38],[0,1,0,-a*4]);set(2,[0,0,1,.38],[0,1,0,-a*.9])}},
 {name:'NESTED CUBES',blast:'lift',home:'sweep',cam:{th:1.1,out:.7,up:5.5,roll:-.10},
  part(i,k,j,put){const S=[5.3,3.5,2],u=random(),g=k?j%3:u<.52?0:u<.82?1:u<.94?2:3;
   if(g===3)return put(i,3,rnd(.9),rnd(.9),rnd(.9),0);const s=S[g],ax=floor(random()*3),c=[0,0,0];for(let q=0;q<3;q++)c[q]=q===ax?(k===1?floor(random()*5-2)/2*s:rnd(s)):(random()<.5?-s:s)+rnd(k?0:.26);
   if(k===2){const d=[0,0,0];d[ax]=1;c[ax]=0;return put(i,g,...c,0,d,s*1.9)}put(i,g,...c,0)},
  drive(a,sp,set){set(0,[1,.6,.2,a*.7]);set(1,[-.3,1,.5,-a*1.1]);set(2,[.5,-.3,1,a*1.9]);set(3,[1,1,0,-a*3])}},
 {name:'TREFOIL KNOT',blast:'blast',home:'spiral',cam:{th:-1.25,out:.68,up:.6,roll:.22},
  part(i,k,j,put){const f=k===1?j/190*TAU:random()*TAU,c=knot(f),d=knot(f+.02),e=random();
   if(k===2)return put(i,0,...c,0,[d[0]-c[0],d[1]-c[1],d[2]-c[2]],1.5);if(k===1)return put(i,0,...c,f*6);if(e<.08)return put(i,3,...ball(1.15),0);
   const b=ball(.74);put(i,0,c[0]+b[0],c[1]+b[1],c[2]+b[2],f*4)},
  drive(a,sp,set){set(0,[1,.2,0,.25*sin(a*.4)],[0,0,1,a*.9],[0,1,0,.35*sin(a*.7)]);set(3,[0,1,0,a*3])}},
 {name:'MEGA DRILL',blast:'sweep',home:'down',cam:{th:1.7,out:.80,up:-.9,roll:-.20},
  part(i,k,j,put){const H=13,prof=y=>.25+(y/H)**.8*4.6,u=random();
   if(k===1){const t=(j%95)/95,a=t*TAU;return j<95?put(i,1,5.5*cos(a),8.0,5.5*sin(a),0):put(i,2,4.3*cos(a),10,4.3*sin(a),0)}
   if(k===2){const a=j/70*TAU;return put(i,2,3*cos(a),9.2,3*sin(a),0,[0,1,0],3.6)}
   if(u<.62){const y=random()**.6*H,l=floor(random()*3)/3*TAU,r=prof(y),a=y*.95+l+rnd(.20);return put(i,0,r*cos(a),y-6.2+rnd(.12),r*sin(a),a)}
   if(u<.78){const y=random()**.6*H,r=prof(y)*.72,a=random()*TAU;return put(i,0,r*cos(a),y-6.2,r*sin(a),a)}
   if(u<.9){const a=random()*TAU,r=5+rnd(.35);return put(i,1,r*cos(a),8+rnd(.5),r*sin(a),a)}const a=random()*TAU;put(i,2,(3.9+rnd(.3))*cos(a),9.9+rnd(.6),(3.9+rnd(.3))*sin(a),a)},
  drive(a,sp,set,off){for(const[g,v]of[[0,2.6],[1,-1.2],[2,.5]]){set(g,[0,0,1,.55],[0,1,0,a*v]);off[g].set(sin(.55)*4*sp*sp,-cos(.55)*4*sp*sp+1,0)}}},
 {name:'RINGED PLANET',blast:'implode',home:'random',cam:{th:-1.0,out:.85,up:7.5,roll:.08},
  part(i,k,j,put){const u=random(),a=random()*TAU,globe=(R,n)=>{if(random()<.5){const y=(floor(random()*n)+.5)/n*2-1,s=sqrt(1-y*y);return[R*s*cos(a),R*y,R*s*sin(a)]}const l=floor(random()*n)/n*TAU,y=rnd(),s=sqrt(1-y*y);return[R*s*cos(l),R*y,R*s*sin(l)]};
   if(k===1){const b=j/190*TAU;return j<120?put(i,2,7.4*cos(b*1.583),0,7.4*sin(b*1.583),0):put(i,4,10.5*cos((j%3)*TAU/3)+rnd(.6),rnd(.6),10.5*sin((j%3)*TAU/3)+rnd(.6),0)}
   if(k===2){const b=ball(1);return put(i,1,b[0]*2.2,b[1]*2.2,b[2]*2.2,0,b,3)}
   if(u<.36)return put(i,0,...globe(4.5,12),a);if(u<.5)return put(i,1,...globe(2.9,8),a);if(u<.58)return put(i,3,...ball(1.3),a);
   if(u<.90){const r=6.1+3.1*random();return put(i,2,r*cos(a),rnd(.10),r*sin(a),a)}const m=floor(random()*3)*TAU/3,b=ball(.95);put(i,4,10.5*cos(m)+b[0],b[1],10.5*sin(m)+b[2],a)},
  drive(a,sp,set){set(0,[0,0,1,.4],[0,1,0,a]);set(1,[1,0,.3,-a*1.6]);set(2,[0,0,1,.4],[0,1,0,a*.6]);set(3,[0,1,0,a*3]);set(4,[1,0,0,.35],[0,1,0,-a*1.1])}},
 {name:'RADIAL ENGINE',core:2,blast:'spiral',home:'center',cam:{th:.75,out:.60,up:.4,roll:-.14},
  part(i,k,j,put){const u=random(),e=random();
   if(k===1){const a=j/190*TAU;return j<100?put(i,0,2.5*cos(a*1.9),2.5*sin(a*1.9),j%2?.8:-.8,0):put(i,3+j%8,(4.6+.28*(j%5))*cos((j%8)/8*TAU),(4.6+.28*(j%5))*sin((j%8)/8*TAU),.95,0)}
   if(k===2){const g=j%8,a=g/8*TAU;return put(i,3+g,2.9*cos(a),2.9*sin(a),rnd(.3),0,[cos(a),sin(a),0],2.6)}
   if(e<.20){const a=u*TAU,r=2.2*sqrt(random()*.6+.4);return put(i,0,r*cos(a),r*sin(a),(random()<.5?-1:1)*.75+rnd(.1),a)}
   if(e<.78){const g=floor(u*8),a=g/8*TAU,fin=floor(random()*7),l=3.5+fin*.36,b=random()*TAU,R=fin%2?1.02:.78,x=R*cos(b),z=R*sin(b);return put(i,3+g,l*cos(a)-x*sin(a),l*sin(a)+x*cos(a),z,a)}
   if(e<.95){const g=floor(u*3),a=g/3*TAU,l=.6+7.6*random(),w=rnd(.75)*(1-.06*l);return put(i,1,l*cos(a)-w*sin(a),l*sin(a)+w*cos(a),2+w*.5,a)}put(i,2,...ball(.8).map((v,q)=>v+(q===2?2.1:0)),0)},
  drive(a,sp,set,off){const tilt=[0,1,0,.30*sin(a*.3)];set(0,tilt);set(1,tilt,[0,0,1,a*2.3]);set(2,tilt,[0,0,1,a*2.3]);for(let g=0;g<8;g++){set(3+g,tilt);const b=g/8*TAU,l=.75*sin(a*3.2+g*2.356);off[3+g].set(cos(b)*l,sin(b)*l,0)}}},
 {name:'MOBIUS BELT',blast:'lift',home:'sweep',cam:{th:-1.6,out:.66,up:4.2,roll:.26},
  part(i,k,j,put){const u=k===1?j/190*TAU*2:random()*TAU,e=random();
   if(k===1)return put(i,0,...belt(u,2.15),u*9);if(k===2){const w=j/70*TAU,a=belt(w,-1.7),b=belt(w,1.7);return put(i,0,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,0,[b[0]-a[0],b[1]-a[1],b[2]-a[2]],3.5)}
   if(e<.80){const q=belt(u,(floor(random()*7)-3)/3*1.85);return put(i,0,q[0]+rnd(.1),q[1]+rnd(.1),q[2]+rnd(.1),u)}if(e<.90)return put(i,3,...ball(1.5),0);const a=u;put(i,1,3*cos(a)+rnd(.15),3*sin(a)+rnd(.15),rnd(.2),a)},
  drive(a,sp,set){set(0,[1,.2,0,.5],[0,0,1,a],[0,1,0,.3*sin(a)]);set(1,[1,.5,0,a*1.3]);set(3,[0,1,.3,-a*2.6])}},
 {name:'WRECKING BALL',core:9,blast:'sweep',home:'random',cam:{th:.55,out:.95,up:1.2,roll:.10},
  part(i,k,j,put){const u=random(),a=u*TAU,R=3.9,link=(n,t,w=0)=>{const y=5.6+n*1.28,c=cos(t)*.42,s=sin(t)*.92;return n%2?[c+w,y+s,w]:[w,y+s,c+w]};
   if(k===1){const b=j/190*TAU;return j<120?put(i,0,R*1.06*cos(b*1.583),0,R*1.06*sin(b*1.583),0):put(i,0,1.5*cos(b*2.7),4.15,1.5*sin(b*2.7),0)}
   if(k===2){const b=j/70*TAU;return put(i,0,1.15*cos(b),4.5,1.15*sin(b),0,[0,1,0],1.5)}
   const e=random();
   if(e<.60){const n=floor(random()*13),y=(n+.5)/13*2-1+rnd(.03),s=sqrt(max(0,1-y*y));return put(i,0,R*s*cos(a),R*y,R*s*sin(a),a)}
   if(e<.68){const r=1.5*sqrt(random());return put(i,0,r*cos(a),4.1+random()*.9,r*sin(a),a)}
   if(e<.94)return put(i,0,...link(floor(random()*9),a,rnd(.10)),a);const r=7+4*random();put(i,5,r*cos(a),rnd(.4),r*sin(a),a)},
  drive(a,sp,set,off){const L=13,wind=smooth(sp/.62),hit=clamp((sp-.70)/.30)**2,t=.34*sin(a*.95)*(1-wind)-1.0*wind*(1-hit)+.42*hit;set(0,[0,0,1,t],[0,1,0,a*.5]);off[0].set(L*sin(t),L*(1-cos(t))-.6,2.5*hit);set(5,[1,0,0,.25],[0,1,0,a*.6])}},
 {name:'K.O.',blast:'implode',home:'up',cam:{th:-.42,out:.90,up:2.6,roll:-.07},
  part(i,k,j,put){const e=random(),u=random()*TAU;
   if(k===1){const a=j/190*TAU;return put(i,2,8.6*cos(a),5.9*sin(a),0,0)}if(k===2){const a=j/70*TAU;return put(i,2,9.2*cos(a),6.4*sin(a),0,0,[cos(a),sin(a),0],1.5)}
   if(e<.44)return put(i,0,...KK(),0);if(e<.90)return put(i,1,...OO(),0);put(i,2,(8+rnd(.3))*cos(u),(5.5+rnd(.3))*sin(u),rnd(.3),u)},
  drive(a,sp,set,off){const k=sp*sp;set(0,[0,1,0,.30*sin(a*1.2)+TAU*smooth((sp-.45)/.55)]);set(1,[0,1,0,-.30*sin(a*1.2)-TAU*smooth((sp-.45)/.55)]);set(2,[0,0,1,.18*sin(a*.8)],[1,0,0,a*.35]);off[0].set(0,.35*sin(a*2),1.5*k);off[1].set(0,-.35*sin(a*2),1.5*k)}}
];
let shuffle=[],lastPick=-1;const pickDesign=()=>{if(window.morphPick!=null)return window.morphPick%DESIGNS.length;if(!shuffle.length){shuffle=DESIGNS.map((_,i)=>i).sort(()=>random()-.5);if(shuffle[0]===lastPick)shuffle.push(shuffle.shift())}return lastPick=shuffle.shift()};
window.morphNames=DESIGNS.map(d=>d.name);
// The camera takes one long shot through the teardown, then hands back.
window.morphLens=(view,c)=>{
 const L=view.flow?.liquid;
 if(L?.mesh&&L.lens)L.lens(view,c);
 else if(view.handoff){const H=view.handoff,k=1-smooth((view.t-H.t)/.55);if(k<=0||view.menu){view.handoff=null;return}setPose(c,H,k)}
};
const grab=(c,o={pos:new T.Vector3(),quat:new T.Quaternion(),proj:new T.Matrix4()})=>{o.pos.copy(c.position);o.quat.copy(c.quaternion);o.proj.copy(c.projectionMatrix);return o};const shot={pos:new T.Vector3(),quat:new T.Quaternion(),proj:null},tail={pos:null,quat:null,proj:null};
function setPose(c,o,k){c.position.lerp(o.pos,k);c.quaternion.slerp(o.quat,k);const e=c.projectionMatrix.elements,f=o.proj.elements;for(let i=0;i<16;i++)e[i]=mix(e[i],f[i],k);c.projectionMatrixInverse.copy(c.projectionMatrix).invert();c.updateMatrixWorld()}
class Vortex{
 constructor(view,flow){
  this.view=view;this.flow=flow;this.u=0;this.done=false;this.w=this.h=1;this.texels=new Uint8Array(8);this.beat=0;this.cue=null;
  if(!view.r)return;
  const asp=view.camera.aspect||1,want=view.quality<.72?3600:view.quality<.9?5200:7600,cols=this.cols=Math.round(sqrt(want*asp)),rows=this.rows=Math.round(want/cols);
  const B=this.B=cols*rows,G=this.G=190,X=this.X=70,N=this.N=B+G+X;
  const old=Vortex.pool;if(old&&old.key===cols+'x'+rows){for(const k of old.names)this[k]=old[k];this.reset();view.actors.add(...this.rig);return}
  old?.scrap();const before=new Set(Object.keys(this));
  const F=(k,n=N)=>new Float32Array(n*k);
  this.P=F(3);this.Vv=F(3);this.Q=F(4);this.S=F(3);this.Mi=F(4);this.Uv=F(4);this.W=F(3);this.O=F(1).fill(1);this.dens=new Uint16Array(24*24*24);
  this.H=F(3);this.Hs=F(3);this.D=F(3);this.Ds=F(3);this.Ls=F(3);this.Lp=F(3);this.Lq=F(4);this.X0=F(3);this.V0=F(3);this.Q0=F(4);
  this.st=new Uint8Array(N);this.sk=new Uint8Array(N);this.tr=F(1);this.tc=F(1);this.ts=F(1);this.td=F(1);this.te=F(1);this.hot=F(1);
  this.head=new Int32Array(16384);this.nextp=new Int32Array(N);this.S.fill(1e-5);
  for(let i=0;i<N;i++){this.Q[4*i+3]=1;this.Mi[4*i+3]=random()}
  const U=this.melt={glyphs:{value:letters()},worldA:{value:letters()},worldB:{value:letters()},sky:{value:host3.brickProbe||letters()},cell:{value:new T.Vector2(1/cols,1/rows)},tintA:{value:new T.Color()},tintB:{value:new T.Color()},core:{value:new T.Vector3()},glow:{value:0},fade:{value:0},time:{value:0},screenH:{value:400}};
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
 needs(k){const p=this.u;return !this.mesh?true:k?(!this.Bp&&p>=SCAN2)||p>=.93:!this.A}
 pose(k,live){ // which camera photographs the world
  if(!k||this.u>=.9||!this.livePose)return live;const c=live.clone();c.matrixAutoUpdate=false;const L=this.livePose;c.position.copy(L.pos);c.quaternion.copy(L.quat);c.projectionMatrix.copy(L.proj);c.projectionMatrixInverse.copy(L.proj).invert();c.matrixWorld.compose(L.pos,L.quat,tmp.set(1,1,1));c.matrix.copy(c.matrixWorld);c.matrixWorldInverse.copy(c.matrixWorld).invert();c.matrixWorldAutoUpdate=false;return c
 }
 scan(r,scene,cam){
  const {cols,rows,bytes}=this,hid=[],cc=r.getClearColor(new T.Color()).clone(),ca=r.getClearAlpha(),bg=scene.background,au=r.shadowMap.autoUpdate,ac=r.autoClear;
  scene.traverse(o=>{if((o.isMesh&&[].concat(o.material).some(m=>m.transparent||!m.depthWrite))||o.isPoints||o.isSprite||o.isLine){hid.push([o,o.layers.mask]);o.layers.mask=0}});
  try{scene.overrideMaterial=this.depthMat;scene.background=null;r.shadowMap.autoUpdate=false;r.autoClear=true;r.setClearColor(0xffffff,1);r.setRenderTarget(this.probe);r.clear();r.render(scene,cam);r.readRenderTargetPixels(this.probe,0,0,cols,rows,bytes)}
  finally{scene.overrideMaterial=null;scene.background=bg;r.shadowMap.autoUpdate=au;r.autoClear=ac;r.setClearColor(cc,ca);for(const[o,m]of hid)o.layers.mask=m}
  return bytes
 }
 // Read where every visible piece of the arena really is.
 capture(r,scene,cam,k){
  if(!this.mesh||(k?this.Bp:this.A))return;
  const {cols,rows,B}=this,n=cols*rows,bytes=this.scan(r,scene,cam);
  const pose=grab(cam);cam.matrixWorld.decompose(pose.pos,pose.quat,tmp);const e=pose.proj.elements,near=cam.near,far=cam.far,H=k?this.D:this.H,Hs=k?this.Ds:this.Hs,q=pose.quat;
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
  if(k){this.Bp=pose;this.planHome()}else{this.A=pose;this.planTeardown()}
 }
 planTeardown(){
  const {B,G,X,N,A,flow:f}=this,asp=A.proj.elements[5]/A.proj.elements[0],k=this.k=clamp(asp*.95,.52,1);
  const s=f.start;this.win={x:s.x,z:s.z};tmp.set(0,0,-1).applyQuaternion(A.quat);tmp.y=0;tmp.normalize();this.away=tmp.clone();
  const M=this.M=new T.Vector3(s.x+tmp.x*5.5,4.9,s.z+tmp.z*5.5);this.melt.core.value.copy(M);this.face=qa.clone().setFromRotationMatrix(m4.lookAt(tmp2.set(0,0,0),tmp,axis.set(0,1,0)));
  const hx=f.hitX,hz=f.hitZ;this.hit={x:hx,y:.8,z:hz};
  const Z=this.design=DESIGNS[pickDesign()],mir=this.mir=Z.name==='K.O.'||random()<.5?1:-1;this.view.morphName=Z.name;
  const Lp=this.Lp,Lq=this.Lq,Ls=this.Ls,put=(i,g,x,y,z,ang=0,dir,len)=>{this.sk[i]=g;Lp[3*i]=x*k*mir;Lp[3*i+1]=y*k;Lp[3*i+2]=z*k;qb.setFromAxisAngle(axis.set(0,0,1),ang*mir);if(dir){qb.setFromUnitVectors(axis.set(0,0,1),tmp2.set(dir[0]*mir,dir[1],dir[2]).normalize());Ls[3*i+2]=len*k}Lq[4*i]=qb.x;Lq[4*i+1]=qb.y;Lq[4*i+2]=qb.z;Lq[4*i+3]=qb.w};
  const wheel=(i,g,u,r0,r1,teeth,depth)=>{const a=u*TAU,layer=random(),tooth=(a*teeth/TAU)%1<.5;let r=layer<.34?r0:layer<.68?r1:tooth?r1+(r1-r0)*.9:mix(r0,r1,random());put(i,g,r*cos(a),r*sin(a),(random()<.5?-1:1)*depth,a+PI/2)};
  for(let i=0;i<N;i++){
   const d=i<B?hypot(this.H[3*i]-hx,this.H[3*i+1]-.8,this.H[3*i+2]-hz):0,e=i<B?random():0;
   this.tr[i]=.022+.13*this.when(i,d)+.012*random();this.tc[i]=.185+.13*random();this.ts[i]=this.tc[i]+.10+.045*random();
   if(i<B){
    const t=random(),z=.19+.07*random();const sh=t<.5?[2,1,1]:t<.72?[2,1,.38]:t<.9?[1,1,1]:[3,1,.38];Ls[3*i]=sh[0]*z*k**.5;Ls[3*i+1]=sh[1]*z*k**.5;Ls[3*i+2]=sh[2]*z*k**.5;
    Z.part(i,0,i,put,wheel)
   }else if(i<B+G){
    const j=i-B,z=j<56?.92:j<96?.66:.28+.42*random();Ls[3*i]=Ls[3*i+1]=z*k;Ls[3*i+2]=z*.9*k;
    Z.part(i,1,j,put,wheel)
   }else{Ls[3*i]=Ls[3*i+1]=.19*k;Z.part(i,2,i-B-G,put,wheel)}
   if(i>=B){this.H[3*i]=hx+(random()-.5);this.H[3*i+1]=-.6;this.H[3*i+2]=hz+(random()-.5);this.Hs[3*i]=this.Hs[3*i+1]=this.Hs[3*i+2]=1e-4;this.tr[i]=.03+.03*random()}
   this.P.set(this.H.subarray(3*i,3*i+3),3*i);this.S.set(this.Hs.subarray(3*i,3*i+3),3*i);const q=A.quat;this.Q[4*i]=q.x;this.Q[4*i+1]=q.y;this.Q[4*i+2]=q.z;this.Q[4*i+3]=q.w
  }
  this.mesh.visible=this.gears.visible=this.axles.visible=true;for(const b of this.live)b.needsUpdate=true
 }
 planHome(){
  const {B,N,D}=this;for(let i=0;i<N;i++){
   if(i<B){const d=hypot(D[3*i],D[3*i+1]*1.6,D[3*i+2]),far=min(1,d/92),y=max(0,D[3*i+1]);
    // Floor first, from the middle out. Walls stack bottom up. Sky closes last.
    const x=D[3*i],z=D[3*i+2],A=this.Bp,sd=(tmp.set(1,0,0).applyQuaternion(A.quat).x*x+tmp.z*z)*this.mir,h=this.design.home,o=clamp(h==='sweep'?clamp(.5+sd/min(110,24+1.5*d))*.8+.16*random():h==='down'?(1-clamp((D[3*i+1]+8)/60))*.75+.2*random():h==='up'?clamp((D[3*i+1]+12)/62)*.8+.16*random():h==='spiral'?((Math.atan2(z,x)*this.mir/TAU+1)%1)*.72+.1*far+.14*random():h==='random'?random():.62*far**.6+.016*y+.16*random());this.td[i]=BURST+.020+.170*o;this.te[i]=min(.893,this.td[i]+.085+.05*far+.03*random())}
   else{this.td[i]=9;this.te[i]=9}}
 }
 // Which pieces let go first, and how the force runs through the room.
 when(i,d){const H=this.H,x=H[3*i],y=H[3*i+1],z=H[3*i+2],A=this.away,side=(x*A.z-z*A.x)*this.mir,near=min(1,d/90)**.55;switch(this.design.blast){case'sweep':return clamp(.5+side/70)*.85+.1*near;case'lift':return clamp((y+3)/45)*.5+.45*near;case'spiral':return((Math.atan2(z-this.hit.z,x-this.hit.x)*this.mir/TAU+1)%1)*.62+.3*near;case'implode':return 1-near;default:return near}}
 release(i,boost){ // the blow, as an impulse
  const P=this.P,V=this.Vv,W=this.W,h=this.hit,x=P[3*i]-h.x,y=P[3*i+1]-h.y+1.1,z=P[3*i+2]-h.z,d=hypot(x,y,z)||1,far=clamp((d-22)/40);
  const s=(7+20*exp(-d/9)+6*random())*(1-far),pull=-(.75+.5*random())*d*far;
  V[3*i]=x/d*(s+pull)+(random()-.5)*6;V[3*i+1]=y/d*(s+pull*.8)+(4+7*random())*(1-far)+(random()-.5)*3;V[3*i+2]=z/d*(s+pull)+(random()-.5)*6;
  const k=this.design.blast,m=this.mir;
  if(k==='lift'){V[3*i]*=.45;V[3*i+2]*=.45;V[3*i+1]=(5+13*random())*(1-far)+V[3*i+1]*far}
  else if(k==='spiral'){const q=15*(1-far)/max(1,hypot(x,z)**.35);V[3*i]+=-z/d*q*m;V[3*i+2]+=x/d*q*m;V[3*i+1]+=3*(1-far)}
  else if(k==='sweep'){const A=this.away,q=(14+8*random())*(1-.6*far);V[3*i]=V[3*i]*.4+A.z*q*m;V[3*i+2]=V[3*i+2]*.4-A.x*q*m;V[3*i+1]=V[3*i+1]*.6+5*(1-far)}
  else if(k==='implode'&&far<1){V[3*i]*=-.55;V[3*i+2]*=-.55;V[3*i+1]=6+8*random()}
  for(let j=0;j<3;j++)W[3*i+j]=(random()-.5)*22;this.hot[i]=1-far*.7
 }
 slot(i,o){const q=this.R[this.sk[i]],L=this.Lp;o.set(L[3*i],L[3*i+1],L[3*i+2]).applyQuaternion(q);const e=this.Off[this.sk[i]];if(e.x||e.y||e.z)o.add(tmp3.set(e.x*this.mir,e.y,e.z).multiplyScalar(this.k).applyQuaternion(this.face));return o.add(this.M)}
 slotQ(i,o){const L=this.Lq;o.set(L[4*i],L[4*i+1],L[4*i+2],L[4*i+3]);if(i>=this.B&&i<this.B+this.G)o.multiply(qa.setFromAxisAngle(axis.set(0,0,1),this.spin*(i%2?5:-5)));return o.premultiply(this.R[this.sk[i]])}
 step(){
  const f=this.flow,p=this.u=f.phase;this.done=p>=1;
  if(!this.mesh)return;
  if(p>=.985){this.dispose();return}
  if(!this.A)return;
  const last=this.lastP??p,dt=clamp((p-last)*SECONDS,0,.09);this.lastP=p;this.clock=(this.clock||0)+dt;this.melt.time.value=this.clock;
  const B8=this.beats??=[[.022,'slam',1,1.1,1.6],[.075,'chassis',.9,.25],[.15,'surge',.7,0],[.215,'plate',.6,.1],[.245,'piston',.7,.2],[.275,'plate',.7,.1],[.305,'piston',.8,.22],[.335,'chassis',.9,.3],[.365,'piston',1,.4],[.41,'cyclone',.7,0],[.47,'freight',.7,.2],[BURST,'slam',1,1.15,2],[.60,'heavySwing',.7,0],...Array.from({length:15},(_,i)=>[.665+.0165*i,i%4===3?'piston':'plate',.38+.03*i,i%4===3?.16+.016*i:.07]),[.918,'chassis',1,.5,.8]];
  while(this.beat<B8.length&&p>=B8[this.beat][0]){const[,n,v,s,b]=B8[this.beat++];window.morphBeat?.(n,(this.beat%2?-.25:.25),v);if(s)this.view.strike(s,1,0,s>.8);if(b)window.feel?.boom?.(b)}
  // Machine bearings: every wheel has its own axis and they all feed the same overspeed.
  const sp=clamp((p-.33)/.225),omega=.9+9.5*sp*sp*sp+1.5*sp;this.spin+=omega*dt;const a=this.spin,F=this.face,set=(k,...r)=>{const q=this.R[k].copy(F);for(const[x,y,z,g]of r)q.multiply(qa.setFromAxisAngle(axis.set(x,y,z).normalize(),g))};
  this.design.drive(a,sp,set,this.Off);
  this.melt.glow.value=smooth((p-.2)/.15)*(1+1.9*sp*sp)*(1-smooth((p-BURST-.01)/.10))+2.6*exp(-abs(p-BURST)*60);this.melt.fade.value=smooth((p-.945)/.035);
  const t0=performance.now(),tight=(this.ms||0)>6,shake=sp*sp*.20,n=tight?1:max(1,min(2,Math.ceil(dt/.021))),h=dt/n;this.tight=tight;this.sound(p,dt);this.melt.screenH.value=(this.view.canvas?.height||800)*.5;
  for(let s=0;s<n&&h>0;s++)this.physics(p-(n-1-s)*h/SECONDS,h,shake);
  this.ms=mix(this.ms||0,performance.now()-t0,.15);
  this.shade();for(const b of this.live)b.needsUpdate=true;
  this.drawLines(p)
 }
 physics(p,h,shake){
  const {N,B,P,Vv:V,Q,S,W,Mi,st,H,Hs,Ls,D,Ds,tr,tc,ts,td,te,hot,X0,V0,Q0,M}=this,c=this.view.camera.position,wx=this.flow.proxy?.bots[this.flow.side].x??this.win.x,wz=this.flow.proxy?.bots[this.flow.side].z??this.win.z;
  const grav=this.design.blast==='lift'&&p<.3?-5:p<.3?-17:-9,drag=exp(-h*.55),cool=exp(-h*3.2),sv=tmp,sq=qb,storm=smooth((p-.07)/.12);let loose=0,home=0;
  const freeFly=i=>{
   const j=3*i;let x=P[j],y=P[j+1],z=P[j+2],vx=V[j],vy=V[j+1],vz=V[j+2];
   // Gravity, air drag, and a rising column of air turning round the machine.
   const dx=x-M.x,dz=z-M.z,r=hypot(dx,dz)+.5,sw=p<BURST?storm*min(9,70/(r+4)):0;
   vx+=(-dz/r*sw*2.6-dx/r*sw*1.25)*h;vz+=(dx/r*sw*2.6-dz/r*sw*1.25)*h;vy+=(grav*(1-.55*storm*(p<BURST?1:0))+sw*.9)*h;
   vx*=drag;vy*=drag;vz*=drag;x+=vx*h;y+=vy*h;z+=vz*h;
   if(y<.12&&hypot(x,z)<15&&vy<0){y=.12;vy*=-.46;vx*=.78;vz*=.78;W[j]*=-.7;W[j+1]*=.7}
   // The winner is solid. Parts bounce off his armor.
   {const ax=x-wx,az=z-wz,d=hypot(ax,az);if(d<1.75&&y<5&&d>.01){const q=1.75/d,nx=ax/d,nz=az/d,vn=vx*nx+vz*nz;x=wx+ax*q;z=wz+az*q;if(vn<0){vx-=1.6*vn*nx;vz-=1.6*vn*nz;vy+=2;hot[i]=max(hot[i],.45)}}}
   {const ax=x-c.x,ay=y-c.y,az=z-c.z,d=hypot(ax,ay,az);if(d<4.6&&d>.01){const q=4.6/d;x=c.x+ax*q;y=c.y+ay*q;z=c.z+az*q;vx+=ax/d*5;vy+=ay/d*5;vz+=az/d*5}}
   P[j]=x;P[j+1]=y;P[j+2]=z;V[j]=vx;V[j+1]=vy;V[j+2]=vz;tumble(i,1)};
  const tumble=(i,k)=>{const j=3*i,q=4*i,ax=W[j]*h*.5*k,ay=W[j+1]*h*.5*k,az=W[j+2]*h*.5*k,x=Q[q],y=Q[q+1],z=Q[q+2],w=Q[q+3];let X=x+ax*w+ay*z-az*y,Y=y+ay*w+az*x-ax*z,Z=z+az*w+ax*y-ay*x,K=w-ax*x-ay*y-az*z;const l=1/sqrt(X*X+Y*Y+Z*Z+K*K);Q[q]=X*l;Q[q+1]=Y*l;Q[q+2]=Z*l;Q[q+3]=K*l};
  const begin=i=>{X0.set(P.subarray(3*i,3*i+3),3*i);V0.set(V.subarray(3*i,3*i+3),3*i);Q0.set(Q.subarray(4*i,4*i+4),4*i)};
  // Least-effort rendezvous: leaves with the speed it has, arrives exactly on its mark.
  const fly=(i,u,T,tx,ty,tz)=>{const j=3*i,u2=u*u,u3=u2*u,a=2*u3-3*u2+1,b=(u3-2*u2+u)*T,d=3*u2-2*u3,ox=P[j],oy=P[j+1],oz=P[j+2];P[j]=a*X0[j]+b*V0[j]+d*tx;P[j+1]=a*X0[j+1]+b*V0[j+1]+d*ty;P[j+2]=a*X0[j+2]+b*V0[j+2]+d*tz;const k=1/max(h,.001);V[j]=(P[j]-ox)*k;V[j+1]=(P[j+1]-oy)*k;V[j+2]=(P[j+2]-oz)*k};
  const turn=(i,u,q)=>{const e=smooth((u-.25)/.75),j=4*i;let ax=Q0[j],ay=Q0[j+1],az=Q0[j+2],aw=Q0[j+3];if(ax*q.x+ay*q.y+az*q.z+aw*q.w<0){ax=-ax;ay=-ay;az=-az;aw=-aw}let X=ax+(q.x-ax)*e,Y=ay+(q.y-ay)*e,Z=az+(q.z-az)*e,K=aw+(q.w-aw)*e;const l=1/sqrt(X*X+Y*Y+Z*Z+K*K);Q[j]=X*l;Q[j+1]=Y*l;Q[j+2]=Z*l;Q[j+3]=K*l};
  const size=(i,A,R,e)=>{const j=3*i;S[j]=A[j]+(R[j]-A[j])*e;S[j+1]=A[j+1]+(R[j+1]-A[j+1])*e;S[j+2]=A[j+2]+(R[j+2]-A[j+2])*e};
  for(let i=0;i<N;i++){
   const j=3*i;let s=st[i];hot[i]*=cool;
   if(s===0){const pre=clamp((p-tr[i]+.012)/.012);Mi[4*i]=pre*.9;if(p>=tr[i]){st[i]=s=1;this.release(i)}}
   if(s===1){freeFly(i);loose++;const e=smooth((p-tr[i])/.07);size(i,Hs,Ls,e);Mi[4*i]=.9+.1*e;if(p>=tc[i]){st[i]=2;begin(i)}}
   else if(s===2){const T=(ts[i]-tc[i])*SECONDS,u=clamp((p-tc[i])/(ts[i]-tc[i]));this.slot(i,sv);fly(i,u,T,sv.x,sv.y,sv.z);turn(i,u,this.slotQ(i,sq));size(i,Hs,Ls,max(0,smooth((p-tr[i])/.07)));Mi[4*i]=1;if(u>=1){st[i]=3;hot[i]=.9}}
   else if(s===3){this.slot(i,sv);const g=shake*(.4+.6*random());sv.x+=(random()-.5)*g;sv.y+=(random()-.5)*g;sv.z+=(random()-.5)*g;const k=1/max(h,.001);V[j]=(sv.x-P[j])*k;V[j+1]=(sv.y-P[j+1])*k;V[j+2]=(sv.z-P[j+2])*k;P[j]=sv.x;P[j+1]=sv.y;P[j+2]=sv.z;this.slotQ(i,sq);Q[4*i]=sq.x;Q[4*i+1]=sq.y;Q[4*i+2]=sq.z;Q[4*i+3]=sq.w;
    if(p>=BURST){ // It lets go. Each part keeps the speed it had on the wheel.
     st[i]=4;const dx=P[j]-M.x,dy=P[j+1]-M.y,dz=P[j+2]-M.z,d=hypot(dx,dy,dz)||1,v=min(1,34/(hypot(V[j],V[j+1],V[j+2])+.01)),o=9+9*random();V[j]=V[j]*v*.6+dx/d*o;V[j+1]=V[j+1]*v*.6+dy/d*o+3;V[j+2]=V[j+2]*v*.6+dz/d*o;for(let a=0;a<3;a++)W[j+a]=(random()-.5)*26;hot[i]=1}}
   else if(s===4){freeFly(i);loose++;Mi[4*i+1]=max(Mi[4*i+1],smooth((p-BURST)/.05));if(i>=B){const e=1-smooth((p-.66)/.16);size(i,ZERO3(this),Ls,e)}else if(this.Bp&&p>=td[i]){st[i]=5;begin(i);V0[j]+=(random()-.5)*16;V0[j+1]+=random()*9;V0[j+2]+=(random()-.5)*16}}
   else if(s===5){const T=(te[i]-td[i])*SECONDS,u=clamp((p-td[i])/(te[i]-td[i]));fly(i,u,T,D[j],D[j+1],D[j+2]);turn(i,u,this.Bp.quat);size(i,Ls,Ds,smooth((u-.35)/.65));Mi[4*i+1]=1;Mi[4*i]=1;if(u>=1){st[i]=6;hot[i]=1.1;P[j]=D[j];P[j+1]=D[j+1];P[j+2]=D[j+2];size(i,Ls,Ds,1)}}
   else if(s===6){home++;Mi[4*i]=1-smooth((p-te[i])/.022);hot[i]*=.93}
   Mi[4*i+2]=hot[i]*hot[i]*(s===6?.9:1)+(s===3&&this.sk[i]===(this.design.core??3)?.9+2.2*shake*5:0)
  }
  this.homeN=home;this.looseN=loose;
  if(loose>40&&!(this.tight&&(this.skip=!this.skip)))this.collide()
 }
 // Wrecking-ball sound, placed in the room: the blast rolls outward, loose parts
 // clatter where they really are, and every rebuild click comes from its own spot.
 sound(p,dt){
  const C=window.crashAt,{P,Vv:V,st,B}=this;if(!C)return;const h=this.hit,m=this.M,cue=this.cue??={};
  const once=(k,at,f)=>{if(!cue[k]&&p>=at){cue[k]=1;f()}};
  once('a',.022,()=>{C('ball',h.x,1,h.z,1.15,.72);C('wreck',h.x,1,h.z,1.1,.80,.02);for(let k=0;k<9;k++){const a=k/9*TAU+random(),r=9+22*random();C(['rubble','masonry','crush','brick'][k%4],h.x+r*cos(a),1+6*random(),h.z+r*sin(a),.85-.02*r,.74+.25*random(),.06+.07*k+r*.006)}});
  once('b',BURST,()=>{C('wreck',m.x,m.y,m.z,1.2,.68);C('ball',m.x,m.y,m.z,1.05,.60,.03);for(let k=0;k<8;k++){const a=k/8*TAU,r=8+16*random();C(['crush','rubble','masonry'][k%3],m.x+r*cos(a),m.y+r*.4*rnd(),m.z+r*sin(a),.75,.8+.3*random(),.05+.055*k)}});
  this.tickT=(this.tickT||0)+dt;const gap=p<.19?.055:p<BURST?.10:p<.9?.048:9;
  if(this.tickT>gap&&p>.05){this.tickT=0;for(let tries=0;tries<14;tries++){const i=random()*B|0,s=st[i],j=3*i;
   if(s===1||s===4){const v=hypot(V[j],V[j+1],V[j+2]);if(v>7){C(v>15?'brick':'clank',P[j],P[j+1],P[j+2],min(.5,.12+v*.014),.9+.5*random());break}}
   else if(s===3&&this.hot[i]>.25){C('clank',P[j],P[j+1],P[j+2],.30,1+.35*random());break}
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
  const L=this.lines,a=this.lp,{P,st,D,B,LN}=this,on=smooth((p-.19)/.03)*(1-smooth((p-.33)/.04))+smooth((p-.58)/.03)*(1-smooth((p-.89)/.03));L.visible=on>.01;if(!L.visible)return;
  L.material.opacity=.42*on;L.material.color.copy(p<.5?this.melt.tintA.value:this.melt.tintB.value).lerp(WHITE,.25);const s=floor(B/LN);
  for(let k=0;k<LN;k++){const i=k*s,o=6*k;if(st[i]===2){this.slot(i,tmp);a[o]=P[3*i];a[o+1]=P[3*i+1];a[o+2]=P[3*i+2];a[o+3]=tmp.x;a[o+4]=tmp.y;a[o+5]=tmp.z}else if(st[i]===5)for(let j=0;j<3;j++){a[o+j]=P[3*i+j];a[o+3+j]=D[3*i+j]}else for(let j=0;j<6;j++)a[o+j]=0}
  L.geometry.attributes.position.needsUpdate=true
 }
 lens(view,c){
  const p=this.u;this.livePose=grab(c,this.livePose);if(!this.A)return;
  const A=this.A,pb=this.flow.proxy?.bots[this.flow.side],W=this.win,go=smooth((p-.03)/.34),out=smooth((p-.03)/.22),back=this.Bp?smooth((p-.575)/.235):0,C0=this.design.cam,th=(C0.th*.75*go+C0.th*.25*clamp((p-.37)/.2))*this.mir;
  // One crane move in polar terms, so it always swings round the fight and never through it.
  const round=(pos,x,z)=>[Math.atan2(pos.x-x,pos.z-z),hypot(pos.x-x,pos.z-z),pos.y],a=round(A.pos,W.x,W.z);
  let yaw=a[0]+th,far=a[1]*(1+C0.out*out),up=max(1.1,a[2]+(C0.up+.9)*go),cx=mix(W.x,this.M.x,.55*go),cz=mix(W.z,this.M.z,.55*go),cy=mix(2.3,3.9,go),ox=W.x,oz=W.z;
  if(back){const B=this.Bp,ex=pb?pb.x:W.x,ez=pb?pb.z:W.z;tmp.set(0,0,-1).applyQuaternion(B.quat);const D=hypot(B.pos.x-ex,B.pos.z-ez),b=round(B.pos,ex,ez);let d=(b[0]-yaw)%TAU;if(d>PI)d-=TAU;if(d<-PI)d+=TAU;
   yaw+=d*back;far=mix(far,b[1],back);up=mix(up,b[2],back);ox=mix(ox,ex,back);oz=mix(oz,ez,back);cx=mix(cx,B.pos.x+tmp.x*D,back);cz=mix(cz,B.pos.z+tmp.z*D,back);cy=mix(cy,B.pos.y+tmp.y*D,back)}
  tmp.set(ox+sin(yaw)*far,up,oz+cos(yaw)*far);qa.setFromRotationMatrix(m4.lookAt(tmp,tmp2.set(cx,cy,cz),axis.set(0,1,0)));
  const j=shot;j.pos.copy(tmp);j.quat.copy(A.quat).slerp(qa,smooth((p-.03)/.12));j.proj=A.proj;
  if(C0.roll){j.quat.multiply(qa.setFromAxisAngle(axis.set(0,0,1),C0.roll*this.mir*go*(1-back)))}
  setPose(c,j,1);if(back){const B=this.Bp;tail.pos=j.pos;tail.quat=B.quat;tail.proj=B.proj;setPose(c,tail,back*back);if(back>=1)setPose(c,B,1)}
  const q=view.steady||p>.915?0:view.pulse||0;if(q>.001){const t=view.hitClock;c.translateX(.16*q*sin(61*t));c.translateY(.20*q*cos(53*t));c.rotateZ(.012*q*sin(44*t));c.updateMatrixWorld()}
  this.end=grab(c,this.end)
 }
 // Drawing notes: the count is the real count.
 hud(c,w,h){
  const p=this.u;if(!this.mesh||!this.A||p<.03||p>.93)return;const u=min(w,h)/390,n=this.N,x=14*u,y=h-16*u-(w<h?h*.02:0),fmt=v=>v.toLocaleString('en-US');
  const at=p<.19?['TEARDOWN',this.looseN||0]:p<BURST?[this.design.name,this.st.reduce((a,s)=>a+(s===3),0)]:['REBUILD',this.homeN||0],total=p<BURST?n:this.B,a=smooth((p-.03)/.02)*(1-smooth((p-.9)/.03));
  c.save();c.globalAlpha=.9*a;c.textAlign='left';c.textBaseline='alphabetic';c.fillStyle='#fff';c.font='800 '+11*u+'px ui-monospace,Menlo,monospace';c.fillText(at[0],x,y-17*u);c.font='700 '+10*u+'px ui-monospace,Menlo,monospace';c.fillStyle='#bfe6ff';c.fillText(fmt(min(total,at[1]))+' / '+fmt(total)+' PARTS',x,y-4*u);c.fillStyle='rgba(255,255,255,.22)';c.fillRect(x,y,120*u,2.5*u);c.fillStyle='#ffc21a';c.fillRect(x,y,120*u*clamp(at[1]/total),2.5*u);c.restore()
 }
 dispose(){if(!this.mesh)return;if(this.end&&this.Bp)this.view.handoff={...this.end,t:this.view.t};for(const m of this.rig){m.removeFromParent();m.visible=false}this.mesh=null}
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
