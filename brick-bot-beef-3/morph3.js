/* Brick Bot Beef 3: the Vault. The arena turns out to be a giant combination lock built
   from bricks. The last brick is the key: rings spin, flip over and slam into the next world. */
(function(T){
'use strict';
const host3=window;
const {sin,cos,min,max,PI,exp,hypot,random,sqrt}=Math,clamp=(v,a=0,b=1)=>max(a,min(b,v)),smooth=x=>{x=clamp(x);return x*x*(3-2*x)},mix=(a,b,t)=>a+(b-a)*t;
const SPLIT=.47;
window.vortexPass=`
 uniform sampler2D prevWorld,nextWorld,glyphs;
 uniform vec2 hub;
 uniform float phase,aspect,clock;
 uniform vec3 tintA,tintB;
 float h21(vec2 p){p=mod(p,289.);p=fract(p*vec2(.12334,.34545));p+=dot(p,p.yx+34.345);return fract((p.x+p.y)*p.x*7.13);}
 float line(float d,float w){float a=fwidth(d)+.0005;return 1.-smoothstep(w,w+a*1.5,abs(d));}
 // The works behind the wall: a machinist's drawing of the lock, running.
 void main(){
  if(phase<.006){gl_FragColor=vec4(texture2D(prevWorld,st).rgb,1.);return;}
  if(phase>.984){gl_FragColor=vec4(texture2D(nextWorld,st).rgb,1.);return;}
  vec2 d=(st-hub)*vec2(aspect,1.)*2.;float r=length(d),ang=atan(d.y,d.x),p=phase;
  vec3 ink=mix(tintA,tintB,smoothstep(.35,.62,p)),col=vec3(.004,.008,.024)+ink*.05*exp(-r*1.1);
  // Drafting grid rushing outward in perspective.
  float lr=log(r+.02),go=p*7.;
  vec2 g=vec2(ang*24./6.28318,lr*4.-go);vec2 e=abs(fract(g)-.5);
  col+=ink*.20*(line(e.x-.5,.012)+line(e.y-.5,.02))*smoothstep(.03,.3,r);
  for(int k=0;k<4;k++){
   float f=float(k),R=.30+f*.47,s=(mod(f,2.)*2.-1.),a=ang+s*p*(5.-f),n=18.+f*14.;
   float teeth=smoothstep(.2,.3,abs(fract(a*n/6.28318)-.5))*.055;
   col+=ink*(.9*line(r-R-teeth,.006)+.45*line(r-R+.09,.004));
   float tick=step(.42,abs(fract(a*n*2./6.28318)-.5))*step(R-.085,r)*step(r,R-.045);col+=ink*.55*tick;
   float dial=step(.965,fract(a/6.28318*3.+f*.3));col+=ink*.5*dial*step(R-.2,r)*step(r,R-.1);
   // Part numbers engraved round each wheel.
   vec2 c=vec2(a*n*.75/6.28318,(r-R+.19)/.085);if(c.y>0.&&c.y<1.){float id=floor(h21(vec2(floor(c.x),f))*41.99);vec2 q=clamp(fract(c),.04,.96);col+=ink*.75*texture2D(glyphs,(vec2(mod(id,8.),floor(id/8.))+q)/vec2(8.,6.)).r;}
  }
  float open=smoothstep(.14,.42,p)*(1.-smoothstep(.60,.9,p)),burst=exp(-abs(p-.505)*26.);
  float rays=pow(.5+.5*sin(ang*9.+p*16.),8.)+.6*pow(.5+.5*sin(ang*14.-p*23.),12.);
  col+=ink*rays*exp(-r*1.3)*(.35*open+1.8*burst);
  col+=(mix(ink,vec3(1.),.5))*exp(-r*mix(9.,2.1,burst))*(1.2*open+4.*burst);
  gl_FragColor=vec4(col,1.);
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
 sheet=new T.CanvasTexture(c);sheet.generateMipmaps=false;sheet.minFilter=sheet.magFilter=T.LinearFilter;return sheet
}
window.vortexUniforms=()=>({glyphs:{value:letters()},hub:{value:new T.Vector2(.5,.5)},phase:{value:0},aspect:{value:1},clock:{value:0},tintA:{value:new T.Color()},tintB:{value:new T.Color()}});
const HUB=.24,RINGS=13,WALL=42,lockAt=f=>.665+.225*f;
window.vortexFrame=(u,flow,camera,w,h)=>{
 u.hub.value.set(.5,.5+HUB*.5);u.phase.value=flow.phase;u.aspect.value=w/h;u.clock.value=flow.lastTime||0;
 const P=window.venuePalettes;u.tintA.value.set(P[flow.from][0]);u.tintB.value.set(P[flow.to][0]);
 const M=flow.liquid?.melt;if(M){M.worldA.value=u.prevWorld.value;M.worldB.value=u.nextWorld.value;M.tintA.value.copy(u.tintA.value);M.tintB.value.copy(u.tintB.value);M.aspect.value=w/h}
};
// One wedge brick: a slab bent along its ring, studs on both faces.
function wedge(){
 const pos=[],off=[],nor=[],kind=[],idx=[];
 const v=(u,a,w,x,y,s,n,k)=>{pos.push(u,a,w);off.push(x,y,s);nor.push(...n);kind.push(k);return pos.length/3-1};
 const S=5,strip=(f,n,k)=>{for(let i=0;i<S;i++){const a=i/S-.5,b=(i+1)/S-.5,q=f(a,b).map(c=>v(c[0],c[1],c[2],0,0,0,n,k));idx.push(q[0],q[1],q[2],q[0],q[2],q[3])}};
 strip((a,b)=>[[a,-.5,-.5],[b,-.5,-.5],[b,.5,-.5],[a,.5,-.5]],[0,0,-1],0);
 strip((a,b)=>[[a,.5,.5],[b,.5,.5],[b,-.5,.5],[a,-.5,.5]],[0,0,1],1);
 strip((a,b)=>[[a,.5,-.5],[b,.5,-.5],[b,.5,.5],[a,.5,.5]],[0,1,0],2);
 strip((a,b)=>[[a,-.5,.5],[b,-.5,.5],[b,-.5,-.5],[a,-.5,-.5]],[0,-1,0],2);
 for(const s of[-1,1]){const q=[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]].map(c=>v(s*.5,c[0],c[1],0,0,0,[s,0,0],3));idx.push(q[0],q[1],q[2],q[0],q[2],q[3])}
 const M=14;for(const s of[-1,1])for(const u of[-.25,.25]){const k=s<0?0:1,c=v(u,0,s*.5,0,0,s,[0,0,s],k);let l=0;
  for(let i=0;i<=M;i++){const a=i*2*PI/M,x=cos(a),y=sin(a);const t=v(u,0,s*.5,x,y,s,[0,0,s],k),e=v(u,0,s*.5,x,y,s,[x,y,0],k),b=v(u,0,s*.5,x,y,0,[x,y,0],k);if(i){idx.push(c,l,t,l+1,e,b,l+1,b,l+2)}l=t}}
 const g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('off',new T.Float32BufferAttribute(off,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));g.setAttribute('kind',new T.Float32BufferAttribute(kind,1));g.setIndex(idx);return g
}
const cam=new T.Vector3(),right=new T.Vector3(),upv=new T.Vector3(),fwd=new T.Vector3(),turnQ=new T.Quaternion(),ax=new T.Vector3();
class Vortex{
 constructor(view,flow){
  this.view=view;this.flow=flow;this.u=0;this.done=false;this.w=this.h=1;this.texels=new Uint8Array(8);this.beat=0;
  if(!view.r)return;
  const asp=view.camera.aspect||1,Rm=hypot(asp,1+HUB)*1.03,dr=Rm/RINGS,cells=[],ring=[];
  for(let i=0;i<RINGS;i++){const rm=(i+.5)*dr,n=i?Math.round(2*PI*rm/(dr*1.75)):3;for(let j=0;j<n;j++){cells.push((j+(i%2)*.5)*2*PI/n,rm,2*PI/n,random());ring.push(i)}}
  const g=this.geo=wedge();g.instanceCount=ring.length;g.setAttribute('cell',new T.InstancedBufferAttribute(new Float32Array(cells),4));g.setAttribute('ring',new T.InstancedBufferAttribute(new Float32Array(ring),1));
  const U=this.melt={glyphs:{value:letters()},worldA:{value:letters()},worldB:{value:letters()},sky:{value:host3.brickProbe||letters()},p:{value:0},dr:{value:dr},Rm:{value:Rm},aspect:{value:asp},time:{value:0},tintA:{value:new T.Color()},tintB:{value:new T.Color()}};
  this.mat=new T.ShaderMaterial({uniforms:U,side:T.DoubleSide,toneMapped:false,vertexShader:`
   attribute vec3 off;attribute vec4 cell;attribute float kind,ring;uniform float p,dr,Rm,aspect;
   varying vec2 vA,vB,vMid;varying vec3 vN,vV;varying vec4 vC;varying float vK,vLift,vHot,vTh,vF,vOpen;
   float S(float a,float b){return smoothstep(a,b,p);}
   vec2 pic(float r,float a){return vec2(.5,${(.5+HUB*.5).toFixed(3)})+r*vec2(cos(a)/aspect,sin(a))*.5;}
   void main(){
    float f=cell.y/Rm,h=cell.w,dir=mod(ring,2.)*2.-1.;
    float t0=.008+.085*f,L=.665+.225*f;
    float act=S(t0,t0+.05),rest=1.-S(L+.015,L+.07);vLift=act*rest;
    // Every ring is a tumbler: it winds up, races, stops dead on its mark and rattles.
    float q=clamp((p-.085-.02*f)/(L-.085-.02*f),0.,1.),s=q*q*(1.75-.75*q);
    float turns=f<.34?2.:1.,after=max(0.,p-L),rattle=after>0.?exp(-after*85.)*sin(after*230.):0.;
    float th=cell.x+dir*(6.2831853*turns*s+.055*rattle/(.5+f));
    float open=S(.13,.31)*(1.-S(.47,.66)),deep=S(.12,.29)*(1.-S(.39,.485));
    float u=position.x+off.x*.30*dr/(cell.y*cell.z),v=position.y+off.y*.30;
    float thick=1.5+deep*(4.+26.*h*h);
    float stud=off.z*.72*vLift;
    // Domino flip, rippling out from the keyhole. The next arena is on the back.
    float F=.505+.105*f+.022*h,k=clamp((p-F)/.085,0.,1.);k=k*k*(3.-2.*k);float turn=3.14159265*k+.10*sin(k*3.14159)*dir;
    float unit=${WALL.toFixed(1)};
    vec2 scale=vec2(unit/projectionMatrix[0][0],unit/projectionMatrix[1][1]);
    float ro=v*dr*scale.y,de=position.z*thick+stud,c=cos(turn),n=sin(turn);
    float ro2=ro*c-de*n,de2=ro*n+de*c;
    float r=cell.y+ro2/scale.y*(1.-.03*vLift*(1.-open)),a=th+u*cell.z*(1.-.02*vLift);
    float pop=act*(1.-S(t0+.03,t0+.12));
    float groove=sin(ring*1.05-p*40.)*2.6+sin(a*3.*dir+p*22.+ring)*1.5;
    float slam=S(.52,.62)*(1.-pow(clamp((p-(L-.07))/.07,0.,1.),3.))*(5.+8.*h);
    float z=unit+thick*.5+de2-3.4*pop+open*(pow(1.-f,1.25)*120.+groove+3.)+slam;
    vec2 P=r*vec2(cos(a),sin(a));
    vec2 ndc=vec2(0.,${HUB.toFixed(3)})+vec2(P.x/aspect,P.y);
    vec3 view=vec3((ndc.x+projectionMatrix[2][0])*scale.x,(ndc.y+projectionMatrix[2][1])*scale.y,-z);
    vec3 N=vec3(0.,normal.y*c-normal.z*n,normal.y*n+normal.z*c);
    vec3 er=vec3(cos(a),sin(a),0.),ea=vec3(-sin(a),cos(a),0.);
    vN=ea*normal.x+er*N.y+vec3(0.,0.,-1.)*N.z;vV=view;
    vA=pic(cell.y+v*dr,cell.x+u*cell.z);vB=pic(cell.y-v*dr,cell.x+u*cell.z);vMid=pic(cell.y,cell.x);
    vC=vec4(u,position.y,position.z,h);vK=kind+(abs(off.x)+abs(off.y)>0.||off.z!=0.?10.:0.);vTh=thick;vF=f;vOpen=open;
    vHot=pop*.85+step(L,p)*exp(-after*48.)*1.1+1.1*sin(k*3.14159);
    gl_Position=projectionMatrix*vec4(view,1.);
   }`,fragmentShader:`
   uniform sampler2D worldA,worldB,glyphs,sky;uniform float p,dr,time;uniform vec3 tintA,tintB;
   varying vec2 vA,vB,vMid;varying vec3 vN,vV;varying vec4 vC;varying float vK,vLift,vHot,vTh,vF,vOpen;
   float vh(vec2 p){p=fract(p*vec2(.1031,.1030)+.17);p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
   float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(vh(i),vh(i+vec2(1.,0.)),f.x),mix(vh(i+vec2(0.,1.)),vh(i+vec2(1.,1.)),f.x),f.y);}
   void main(){
    bool stud=vK>9.;float k=floor(mod(vK+.5,10.));vec3 tint=mix(tintA,tintB,smoothstep(.45,.62,p));
    vec3 midA=texture2D(worldA,vMid,3.).rgb,midB=texture2D(worldB,vMid,3.).rgb;
    vec3 mid=mix(midA,midB,smoothstep(.48,.6,p));float pk=max(mid.r,max(mid.g,mid.b));mid=mid/max(pk,.001)*clamp(.16+pk*.8,.16,.9);
    vec3 pict=k<.5?texture2D(worldA,clamp(vA,.001,.999)).rgb:k<1.5?texture2D(worldB,clamp(vB,.001,.999)).rgb:mid;
    vec3 N=normalize(vN);if(dot(N,vV)>0.)N=-N;vec3 V=normalize(-vV);
    float grain=vn(vA*330.)-.5+.6*(vn(vA*90.+vC.w*9.)-.5);
    vec3 base=pict*(1.+.20*grain*vLift);
    // Lift the darks while it is a brick, so every piece reads as solid.
    float lum=max(base.r,max(base.g,base.b));base=mix(base,base/max(lum,.002)*clamp(.10+lum*.95,.10,1.4),.75*vLift);
    vec3 Lk=normalize(vec3(-.45,.75,.62));float dif=max(0.,dot(N,Lk)),core=max(0.,dot(N,normalize(vec3(0.,0.,-1.)+vec3(-vV.xy/max(1.,length(vV.xy)),.35))));
    vec3 R=reflect(-V,N);vec4 e=texture2D(sky,vec2(.5+atan(R.z,R.x)*.15915494,.5+asin(clamp(R.y,-1.,1.))*.31830989),1.2);
    float fres=.05+.5*pow(1.-max(0.,dot(N,V)),4.);
    vec3 lit=base*(.34+.82*dif)+base*tint*core*1.1*vOpen+e.rgb*(e.a*12.)*fres*.5+pow(max(0.,dot(reflect(-Lk,N),V)),40.)*vec3(.45);
    // Molded edges and the gap between neighbours.
    float seam=0.,lip=0.;
    if(!stud){vec2 d=k<2.?vec2((.5-abs(vC.x))*1.75,.5-abs(vC.y)):k<2.5?vec2((.5-abs(vC.x))*1.75,(.5-abs(vC.z))*vTh*.3):vec2(.5-abs(vC.y),(.5-abs(vC.z))*vTh*.3);
     float m=min(d.x,d.y),w=fwidth(m);seam=1.-smoothstep(.012,.022+w,m);lip=(1.-smoothstep(.03,.075+w,m))*(1.-seam);
     if(k>1.5&&vTh>3.){ // long sides: courses of bricks with lit code running toward the keyhole
      float y=vC.z*vTh/1.5;vec2 c=vec2((k<2.5?vC.x*3.:vC.y*2.)+.5,y),q=fract(c);float j=1.-smoothstep(.03,.06+fwidth(y),min(q.y,1.-q.y));lit*=1.-.55*j;
      float id=vh(floor(c)+vC.w*37.),ids=floor(fract(id*7.+floor(time*(2.+4.*id))*.37)*41.99),run=pow(fract(c.y*.07-time*1.3+vC.w),3.);
      float ink=texture2D(glyphs,(vec2(mod(ids,8.),floor(ids/8.))+clamp(q,.05,.95))/vec2(8.,6.)).r;lit+=ink*step(.45,id)*mix(tint,vec3(.35,.8,1.6),.45)*(.8+4.2*run);}
    }
    lit*=1.-.75*seam;lit+=(base*.35+.05)*lip*(.4+.6*dif);
    // A slow color wave grooves round the rings while the lock is open.
    vec3 wave=.5+.5*cos(6.28318*(vec3(0.,.33,.62)+vF*1.7-p*3.2));lit+=lit*(wave*1.5-.55)*vOpen*.55;
    // The tunnel falls away into the dark, and the keyhole lights its walls.
    float far=max(0.,-vV.z-42.);lit*=mix(1.,.16+.84*exp(-far*.022),vOpen);
    if(k>1.5)lit+=(base*.9+.10)*tint*vOpen*(.5+.5*exp(-vF*2.))*max(0.,dot(N,normalize(vec3(-vV.xy,-.6*length(vV.xy)))))*1.5;
    vec3 col=mix(pict,lit,vLift);
    col+=mix(tint,vec3(1.),.35)*vHot*(lip*1.3+seam*2.2+.05);
    gl_FragColor=vec4(col,1.);
   }`});
  const m=this.mesh=new T.Mesh(g,this.mat);m.frustumCulled=false;
  // The last brick itself, now the key.
  this.kgeo=host3.realBrick(2,4,1.2,.2);this.kmat=new T.MeshStandardMaterial({roughness:.2,metalness:.05});
  const key=this.key=new T.Mesh(this.kgeo,this.kmat);this.kmat.color.set('#ffb81c');this.kmat.emissive.set('#ff9a08');this.kmat.emissiveIntensity=.7;key.frustumCulled=false;key.visible=false;
  view.actors.add(m,key)
 }
 step(){
  const f=this.flow,p=this.u=f.phase;this.done=p>=1;
  if(!this.mesh)return;
  if(p>=.992){this.dispose();return}
  this.melt.p.value=p;this.melt.time.value=f.lastTime||0;this.mesh.visible=p>=.006&&p<=.984;
  // Beats: freeze, rings break loose, key goes in, then one clunk per tumbler.
  const B=this.beats??=[[.01,'chassis',.9,.5],[.10,'piston',.8,.3],[.16,'surge',.7,0],[.30,'heavySwing',.7,0],[.505,'slam',1,1.1],...Array.from({length:RINGS},(_,i)=>[lockAt((i+.5)/RINGS),i%3===2?'piston':'plate',.45+.035*i,i%3===2?.30+.03*i:.13]),[.925,'slam',.9,.65]];
  while(this.beat<B.length&&p>=B[this.beat][0]){const[,n,v,s]=B[this.beat++];window.morphBeat?.(n,(this.beat%2?-.2:.2),v);if(s)this.view.strike(s,1,0,s>.8);if(s>1)window.feel?.boom?.(1.5)}
  const C=this.view.camera;C.updateMatrixWorld();cam.setFromMatrixPosition(C.matrixWorld);C.matrixWorld.extractBasis(right,upv,fwd);fwd.negate();
  const K=this.key;K.visible=p>.05&&p<.515;
  if(K.visible){
   const t=Math.tan(C.fov*PI/360)/(C.zoom||1),rise=smooth((p-.05)/.13),dive=clamp((p-.40)/.105)**3,hover=.05*sin(p*60)*(1-dive);
   // It circles the winner once, then lines up and drives into the keyhole.
   const o=-.55+(p-.05)*15.5,wide=min(.62,.62*C.aspect),z=mix(mix(8,12.5+2.5*sin(o),rise),150,dive),x=mix(-.35,wide*sin(o+2.2),rise)*(1-dive),y=mix(mix(-.35,.30+.24*cos(o*.9),rise)+hover,HUB,smooth((p-.33)/.14)*.4+.6*dive),h=z*t;
   K.position.copy(cam).addScaledVector(fwd,z).addScaledVector(right,x*h*(C.aspect>1?1.25:1)).addScaledVector(upv,y*h);
   const w=rise*5+p*26+dive*18;K.quaternion.copy(C.quaternion);K.quaternion.multiply(turnQ.setFromAxisAngle(ax.set(.35,1,.2).normalize(),w));
   K.scale.setScalar(mix(.6,C.aspect>1?.95:.6,rise)*(1+2.2*dive)*smooth((p-.05)/.03));this.kmat.emissiveIntensity=.55+.35*sin(p*90)+2.4*dive
  }
 }
 dispose(){if(this.mesh){this.mesh.removeFromParent();this.key.removeFromParent();this.geo.dispose();this.mat.dispose();this.kgeo.dispose();this.kmat.dispose();this.mesh=null}}
}
window.Vortex=Vortex;
})(THREE);
