/* Brick Bot Beef 3: the Brick Vortex. The last brick tears the arena apart,
   drags every piece into one point and builds the next world from the blast. */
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
 mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
 // One falling sheet of code. p is in letters: x picks the column, y runs up it.
 // Returns letter ink, trail light and how close this letter is to the head.
 vec3 code(vec2 p,float seed,float run){
  float c=floor(p.x),n=h21(vec2(c,seed)),m=h21(vec2(c+31.,seed+5.));
  float len=14.+18.*m,sp=7.+12.*n;
  float y=floor(p.y),v=fract((y+run*sp)/len+n*7.);
  float flick=floor(clock*(1.5+5.*m)+h21(vec2(c,y))*9.);
  float id=floor(h21(vec2(c*3.+seed,y+flick*17.))*41.99);
  vec2 f=clamp(fract(p),.03,.97);
  float ink=texture2D(glyphs,vec2(mod(id,8.)+f.x,floor(id/8.)+f.y)/vec2(8.,6.)).r;
  return vec3(ink,exp(-v*3.6)*smoothstep(1.,.86,v),smoothstep(2.2/len,.0,v));
 }
 vec3 blue(vec3 k,float lum){
  return k.x*(vec3(.015,.24,1.15)*k.y*1.9+vec3(.5,.95,1.35)*k.z*1.5)*lum+vec3(.004,.05,.24)*k.y*.55*lum;
 }
 void main(){
  vec2 asp=vec2(aspect,1.)/min(aspect,1.);
  vec2 d=(st-hub)*asp;float r=length(d);
  float ang=atan(d.y,d.x);
  float fall=clamp(phase/${SPLIT},0.,1.),born=clamp((phase-${SPLIT})/(1.-${SPLIT}),0.,1.);
  bool first=phase<${SPLIT};
  // Straight rain bends into the drain, then the whole sheet becomes a tunnel.
  float pull=first?fall*fall*fall:pow(1.-min(born*1.9,1.),2.)*.8;
  float tw=pull*(1.1+1.4/(r+.22));
  vec2 w=rot(tw)*d*(1.+pull*(1.1+1.2/(r+.16)));
  vec3 near=code(w*17.,1.,clock),mid=code(w*29.+4.,2.,clock*1.1),far=code(w*46.+9.,3.,clock*.9);
  vec3 rain=blue(mid,.20)+blue(far,.26);
  // Letters stay square in the tunnel: same step around as inward.
  float lr=log(r+.012),run=first?clock*1.5+fall*fall*5.:-clock*1.6+born*4.;
  vec2 tun=vec2(ang+.75*lr+(first?1.:-1.)*clock*.35,lr)/6.28318;
  vec3 tA=code(vec2(tun.x*40.,tun.y*40.),4.,run),tB=code(vec2(tun.x*72.,tun.y*72.),6.,run*1.3);
  vec3 tunnel=(blue(tA,.20)+blue(tB,.32))*smoothstep(.02,.16,r);
  float inTun=first?smoothstep(.42,.86,fall):1.-smoothstep(.04,.42,born);
  vec3 stream=mix(rain,tunnel,inTun)+vec3(.002,.006,.022);
  vec3 col;
  // Each letter cell decides on its own when it turns to code, or back to world.
  vec2 cell=floor(w*29.+4.),sc=floor(st*asp*29.);
  if(first){
   vec2 uv=hub+w/asp;
   float wave=fall*2.5-.2,n=h21(cell),run0=h21(vec2(cell.x,11.));
   float go=clamp((wave-r*.62-.30*n-.28*run0)/.85,0.,1.);
   vec2 rim=min(uv,1.-uv);
   float keep=smoothstep(-.03,.02,min(rim.x,rim.y)+.05*(1.-smoothstep(0.,.3,fall)));
   vec3 a=texture2D(prevWorld,clamp(uv,0.,1.)).rgb;
   float lum=dot(a,vec3(.3,.5,.2));
   // The picture survives for a moment as letters made of its own light.
   vec3 ghost=a*(.45+.35*mid.x)+mid.x*vec3(.05,.35,1.1)*(.2+lum);
   col=mix(a,ghost,smoothstep(0.,.45,go)*keep);
   col=mix(col,stream,max(smoothstep(.4,1.,go),1.-keep));
   col+=vec3(.15,.55,1.3)*mid.x*go*(1.-go)*1.5;
   float ring=exp(-pow((r-wave*.95)*13.,2.))*(1.-fall);
   col+=mix(vec3(1.5,1.02,.5),vec3(.3,.9,1.8),smoothstep(.1,.5,fall))*ring;
   float acc=exp(-pow((r-.11*pull-.015)*mix(20.,34.,fall),2.))*pull;
   col+=vec3(.35,1.1,2.6)*acc*(.8+.4*sin(ang*3.-clock*16.));
   col+=vec3(.06,.3,.9)*exp(-r*9.)*pull*1.2;
  }else{
   // The code writes the next world: letters take on its light, then set solid.
   float wave=born*2.95-.5;
   float n=h21(sc+7.),c0=h21(vec2(sc.x,23.));
   float lock=clamp((wave-r*.55-.26*n-.30*c0)/1.05,0.,1.);
   vec3 b=texture2D(nextWorld,st).rgb;
   float lum=dot(b,vec3(.3,.5,.2));
   vec3 s=code(st*asp*29.,2.,clock*1.1);
   vec3 draft=s.x*(b*.7+vec3(.02,.28,1.1)*(.3+.7*lum))+b*.34;
   col=mix(stream,draft,smoothstep(0.,.3,lock));
   col=mix(col,b,smoothstep(.42,1.,lock));
   col+=vec3(.2,.75,1.6)*s.x*smoothstep(.15,.45,lock)*(1.-smoothstep(.45,1.,lock))*.4;
   float ring=exp(-pow((r-wave*.92)*17.,2.))*(1.-born);
   col+=vec3(.2,.7,1.5)*ring*.4;
   col+=mix(vec3(1.7,1.5,1.3),vec3(.3,.9,2.),.55)*exp(-born*13.)*(.0+1.15*exp(-r*4.5));
   col+=vec3(.25,.8,1.6)*pow(.5+.5*sin(ang*11.+2.*sin(ang*4.)+clock*.6),6.)*exp(-born*9.)*exp(-r*1.5)*.22;
  }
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
// Loose letters and digits that ride the same current as the bricks.
function codeCloud(N){
 const g=new T.PlaneGeometry(1,1),id=new Float32Array(N);for(let i=0;i<N;i++)id[i]=random()<.55?random()*10|0:random()*42|0;
 g.setAttribute('glyph',new T.InstancedBufferAttribute(id,1));
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,uniforms:{glyphs:{value:letters()},time:{value:0}},
  vertexShader:`attribute float glyph;uniform float time;varying vec2 q;varying float hot;
   void main(){float g=mod(glyph+floor(time*(2.+mod(glyph,3.))),42.);if(glyph<10.)g=mod(g,10.);q=(vec2(mod(g,8.),floor(g/8.+.001))+mix(vec2(.03),vec2(.97),uv))/vec2(8.,6.);hot=fract(glyph*.37+.2);gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform sampler2D glyphs;varying vec2 q;varying float hot;
   void main(){float k=texture2D(glyphs,q).r;if(k<.04)discard;gl_FragColor=vec4(mix(vec3(.03,.42,1.9),vec3(.6,1.3,2.0),step(.82,hot))*k*.95,k);}`});
 const o=new T.InstancedMesh(g,mat,N);o.frustumCulled=false;o.renderOrder=5;o.instanceMatrix.setUsage(T.DynamicDrawUsage);return o
}
window.vortexUniforms=()=>({glyphs:{value:letters()},hub:{value:new T.Vector2(.5,.5)},phase:{value:0},aspect:{value:1},clock:{value:0},tintA:{value:new T.Color()},tintB:{value:new T.Color()}});
const at=new T.Vector3(),dummy=new T.Object3D(),col=new T.Color();
window.vortexFrame=(u,flow,camera,w,h)=>{
 const f=smooth(flow.phase/SPLIT);
 at.set(flow.hitX*(1-f),mix(1.2,5.2,f),flow.hitZ*(1-f)).project(camera);
 u.hub.value.set(clamp(at.x*.5+.5,.18,.82),clamp(at.y*.5+.5,.3,.78));
 window.vortexHub={x:u.hub.value.x,y:u.hub.value.y};const M=flow.liquid?.melt;if(M){M.worldA.value=u.prevWorld.value;M.worldB.value=u.nextWorld.value}
 u.phase.value=flow.phase;u.aspect.value=w/h;u.clock.value=flow.lastTime||0;
 const P=window.venuePalettes;u.tintA.value.set(P[flow.from][0]);u.tintB.value.set(P[flow.to][0])
};
// Real bricks ride the vortex in front of the blended worlds.
// The storm is laid out around the eye, so bricks and code fill the picture
// evenly from edge to edge. Each brick starts as a piece of the old arena, in
// that arena's own colors, and lands as a piece of the next one.
const TAIL=2,cam=new T.Vector3(),right=new T.Vector3(),upv=new T.Vector3(),fwd=new T.Vector3(),spin=new T.Quaternion(),turnQ=new T.Quaternion(),ax=new T.Vector3();
class Vortex{
 constructor(view,flow){
  this.view=view;this.flow=flow;this.u=0;this.done=false;this.w=this.h=1;this.texels=new Uint8Array(8);
  if(!view.r)return;
  const N=this.N=view.quality<.9?400:640,M=N*TAIL;
  this.geo=host3.realBrick(2,4,1.2,.2);
  // Even, never gridded: a low-discrepancy spread with a little jitter.
  const seed=this.seed=Array.from({length:N},(_,i)=>{const z=random(),R=sqrt((i+.5)/N)*2.75,A=i*2.3999632,R2=sqrt(((i*.618034)%1)*.98+.01)*2.75,A2=i*2.3999632*1.7+.9;
   return{x:R*cos(A)+.06*(random()-.5),y:R*sin(A)+.06*(random()-.5),x2:R2*cos(A2),y2:R2*sin(A2),e:random(),z:13+z*20,z2:13+random()*20,d:random(),s:.95+random()*random()*1.2,w:random()*2-1,a:random()*6.28,b:random()*6.28,k:3+random()*5}});
  const uv=(p,q)=>{const o=new Float32Array(N*2);seed.forEach((s,i)=>{o[2*i]=clamp(s[p]/(view.camera.aspect||1)*.5+.5,.02,.98);o[2*i+1]=clamp(s[q]*.5+.5,.02,.98)});return new T.InstancedBufferAttribute(o,2)};
  this.geo.setAttribute('uvA',uv('x','y'));this.geo.setAttribute('uvB',uv('x2','y2'));
  this.glow=new T.InstancedBufferAttribute(new Float32Array(N),1);this.glow.setUsage(T.DynamicDrawUsage);this.geo.setAttribute('glow',this.glow);
  const U=this.melt={glyphs:{value:letters()},time:{value:0},worldA:{value:letters()},worldB:{value:letters()},halfway:{value:0}};
  this.mat=new T.MeshStandardMaterial({roughness:.28,metalness:.03});
  this.mat.onBeforeCompile=s=>{Object.assign(s.uniforms,U,{sky:{value:window.brickProbe||null}});
   s.vertexShader='attribute float shade,glow;attribute vec2 uvA,uvB;varying float vS,vG,vI,vH;varying vec2 vA,vB;varying vec3 vP,vN;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvS=shade;vH=step(1.5,glow);vG=glow-2.*vH;vA=uvA;vB=uvB;vP=position;vN=normal;vI=float(gl_InstanceID);');
   s.fragmentShader='varying float vS,vG,vI,vH;varying vec2 vA,vB;varying vec3 vP,vN;uniform sampler2D glyphs,worldA,worldB,sky;uniform float time,halfway;float vh(vec2 p){p=fract(p*vec2(.1031,.1030)+.17);p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(vh(i),vh(i+vec2(1.,0.)),f.x),mix(vh(i+vec2(0.,1.)),vh(i+vec2(1.,1.)),f.x),f.y);}\n'+s.fragmentShader
    .replace('#include <color_fragment>',`#include <color_fragment>
     vec3 piece=mix(texture2D(worldA,vA).rgb,texture2D(worldB,vB).rgb,vH);
     float pl=max(max(piece.r,piece.g),max(piece.b,.0001));
     // Keep the arena's hue, lift the darks so every brick still reads.
     diffuseColor.rgb=piece/pl*clamp(.26+pl*.9,.26,.95);
     {vec3 a=abs(vN);vec2 p=(a.y>a.x&&a.y>a.z?vP.xz:a.x>a.z?vP.zy:vP.xy)*9.+vI;float w=vn(p)+.5*vn(p*3.1)-.75,s=smoothstep(.78,.92,vn(vec2(p.x*.3+p.y*.2,p.y*4.-p.x)));diffuseColor.rgb*=1.+.34*w;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.8+.07,s*.5);}`)
    .replace('#include <opaque_fragment>',`{vec3 R=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix),W=inverseTransformDirection(normal,viewMatrix);vec4 e=texture2D(sky,vec2(.5+atan(R.z,R.x)*.15915494,.5+asin(clamp(R.y,-1.,1.))*.31830989),1.5),q=texture2D(sky,vec2(.5+atan(W.z,W.x)*.15915494,.5+asin(clamp(W.y,-1.,1.))*.31830989),5.);
     outgoingLight+=e.rgb*(e.a*12.)*(.03+.22*pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),4.))+.07*diffuseColor.rgb*q.rgb*(q.a*12.);}
    outgoingLight*=.32+.68*vS;
    {vec3 a=abs(vN);vec2 p=(a.y>a.x&&a.y>a.z?vP.xz:a.x>a.z?vP.zy:vP.xy)*2.5+.5;vec2 c=floor(p);float h=fract(sin(dot(c,vec2(12.98,78.23))+floor(vI+.5)*3.17)*437.58);
     float id=floor(fract(h+floor(time*(1.5+3.*h))*.317)*41.99);vec2 f=clamp(fract(p),.04,.96);
     float ink=texture2D(glyphs,(vec2(mod(id,8.),floor(id/8.+.001))+f)/vec2(8.,6.)).r;
     float on=smoothstep(h*.55,h*.55+.4,vG);
     // Letters burn into the plastic. The brick stays a brick underneath.
     outgoingLight=mix(outgoingLight,outgoingLight*.62+vec3(.0,.02,.09),vG*.7)+ink*on*step(.32,h)*mix(vec3(.05,.5,1.9),vec3(.5,1.25,2.1),step(.84,h));}
    #include <opaque_fragment>`)};
  const m=this.mesh=new T.InstancedMesh(this.geo,this.mat,N);m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage);
  this.code=codeCloud(M);
  this.half=-1;view.actors.add(m,this.code)
 }
 // Where a piece is at time p, in units of the picture: x, y, depth, grip on the storm.
 at(q,p,out){
  const asp=this.asp,hx=this.hx,hy=this.hy;
  const sp=SPLIT+(q.e-.5)*.26;out.b=p>=sp;
  if(!out.b){
   const X=q.x-hx*asp,Y=q.y-hy,r0=hypot(X,Y),U=p/sp;
   // Nearest pieces let go first, every one on its own beat, easing into speed.
   const start=.01+.10*min(1,r0/2)+.16*q.d,u=clamp((U-start)/(1-start)),e=u*u*(1.6-.6*u);
   const pull=e*e*e,a=Math.atan2(Y,X)-(1.1*e+6.2*pull),r=r0*(1-.16*sin(PI*min(1,u*1.2)))*(1-pull)+.05*pull;
   out.x=hx+r*cos(a)/asp;out.y=hy+r*sin(a);out.z=mix(q.z,30,pull);out.g=smooth(u*2.1);out.on=smooth(u*7);out.end=1-.8*pull;out.u=u
  }else{
   const X=q.x2-hx*asp,Y=q.y2-hy,r1=hypot(X,Y),U=(p-sp)/(1-sp);
   const late=.16*q.d+.07*min(1,r1/2),u=clamp((U-late*.35)/(.80+.20*q.d-late*.35)),e=1-(1-u)**3.2;
   const a=Math.atan2(Y,X)+(1-e)*(1-e)*5.4,r=r1*e;
   out.x=hx+r*cos(a)/asp;out.y=hy+r*sin(a)+.10*sin(PI*e)*q.w;out.z=mix(30,q.z2,e);out.g=1-smooth((u-.28)/.5);out.on=smooth(u*9);out.end=(1-smooth((u-.72)/.28))*(.35+.65*e);out.u=u
  }
  return out
 }
 step(){
  const f=this.flow,p=this.u=f.phase;this.done=p>=1;
  if(!this.mesh)return;
  if(p>=.995){this.dispose();return}
  const second=p>=SPLIT?1:0;this.melt.time.value=f.lastTime||0;this.melt.halfway.value=second;
  if(this.half!==second){this.half=second;if(second){this.view.strike(.9,1,0,true);window.feel?.boom?.(1.4)}}
  const C=this.view.camera;C.updateMatrixWorld();cam.setFromMatrixPosition(C.matrixWorld);C.matrixWorld.extractBasis(right,upv,fwd);fwd.negate();
  const t=Math.tan(C.fov*PI/360)/(C.zoom||1),asp=this.asp=C.aspect,hub=window.vortexHub||{x:.5,y:.5};this.hx=hub.x*2-1;this.hy=hub.y*2-1;
  const o=this.o??={},n=this.glow.array,tall=min(1,asp*1.15);
  for(let i=0;i<this.N;i++){
   const q=this.seed[i];this.at(q,p,o);
   const z=o.z,h=z*t;dummy.position.copy(cam).addScaledVector(fwd,z).addScaledVector(right,o.x*h*asp).addScaledVector(upv,o.y*h);
   // Tumble builds with speed on the way in and runs down to rest on the way out.
   const k=o.b?(1-o.u)**2*q.k*2.4:o.u*o.u*q.k*2.4;
   turnQ.setFromAxisAngle(ax.set(sin(q.a),cos(q.a),sin(q.b)).normalize(),q.b*.5+k);dummy.quaternion.copy(C.quaternion).multiply(spin.setFromAxisAngle(ax.set(1,0,0),PI*.5)).multiply(turnQ);
   const s=q.s*z*.060*tall*o.on*o.end*(1.25);dummy.scale.setScalar(max(.0001,s*1.45));dummy.updateMatrix();this.mesh.setMatrixAt(i,dummy.matrix);n[i]=o.g+(o.b?2:0);const second=o.b,back0=SPLIT+(q.e-.5)*.26;
   // The code it is made of streams off behind it along the very same path.
   for(let j=0;j<TAIL;j++){
    const lag=(.011+.013*j)*(1+.5*q.d),back=second?max(back0,p-lag):max(0,p-lag);this.at(q,back,o);
    const zz=o.z-.15,hh=zz*t,wob=.035*sin(q.a+j*2.1+p*14);
    dummy.position.copy(cam).addScaledVector(fwd,zz).addScaledVector(right,(o.x+wob/asp)*hh*asp).addScaledVector(upv,(o.y+wob*q.w)*hh);
    dummy.quaternion.copy(C.quaternion);dummy.rotateZ(.35*sin(q.b+j+p*9));
    dummy.scale.setScalar(max(.0001,zz*t*.098*tall*(.7+.5*((i*7+j*3)%5)/4)*o.g*o.on*(1-.17*j)*(second?o.end:1-.5*(1-o.end))));dummy.updateMatrix();this.code.setMatrixAt(i*TAIL+j,dummy.matrix)
   }
  }
  this.mesh.instanceMatrix.needsUpdate=this.code.instanceMatrix.needsUpdate=this.glow.needsUpdate=true;this.code.material.uniforms.time.value=f.lastTime||0
 }
 dispose(){if(this.mesh){this.mesh.parent?.remove(this.mesh);this.code.removeFromParent();this.code.geometry.dispose();this.code.material.dispose();this.code.dispose();this.mesh.dispose();this.geo.dispose();this.mat.dispose();this.mesh=null}}
}
window.Vortex=Vortex;
})(THREE);
