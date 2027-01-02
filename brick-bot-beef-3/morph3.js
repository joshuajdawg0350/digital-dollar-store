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
  vec3 rain=blue(near,.42)+blue(mid,.44)+blue(far,.3);
  // Letters stay square in the tunnel: same step around as inward.
  float lr=log(r+.012),run=first?clock*1.5+fall*fall*5.:-clock*1.6+born*4.;
  vec2 tun=vec2(ang+.75*lr+(first?1.:-1.)*clock*.35,lr)/6.28318;
  vec3 tA=code(vec2(tun.x*40.,tun.y*40.),4.,run),tB=code(vec2(tun.x*72.,tun.y*72.),6.,run*1.3);
  vec3 tunnel=(blue(tA,.5)+blue(tB,.5))*smoothstep(.02,.16,r);
  float inTun=first?smoothstep(.42,.86,fall):1.-smoothstep(.04,.42,born);
  vec3 stream=mix(rain,tunnel,inTun)+vec3(.002,.006,.022);
  vec3 col;
  // Each letter cell decides on its own when it turns to code, or back to world.
  vec2 cell=floor(w*29.+4.),sc=floor(st*asp*29.);
  if(first){
   vec2 uv=hub+w/asp;
   float wave=fall*2.5-.2,n=h21(cell),run0=h21(vec2(cell.x,11.));
   float go=clamp((wave-r*.85-.25*n-.35*run0)/.34,0.,1.);
   vec2 rim=min(uv,1.-uv);
   float keep=smoothstep(-.03,.02,min(rim.x,rim.y)+.05*(1.-smoothstep(0.,.3,fall)));
   vec3 a=texture2D(prevWorld,clamp(uv,0.,1.)).rgb;
   float lum=dot(a,vec3(.3,.5,.2));
   // The picture survives for a moment as letters made of its own light.
   vec3 ghost=mid.x*(a*1.5+vec3(.1,.55,1.5)*(.25+lum))+a*.12;
   col=mix(a,ghost,smoothstep(0.,.45,go)*keep);
   col=mix(col,stream,max(smoothstep(.4,1.,go),1.-keep));
   col+=vec3(.25,.8,1.7)*mid.x*go*(1.-go)*3.2;
   float ring=exp(-pow((r-wave*.95)*13.,2.))*(1.-fall);
   col+=mix(vec3(1.5,1.02,.5),vec3(.3,.9,1.8),smoothstep(.1,.5,fall))*ring;
   float acc=exp(-pow((r-.11*pull-.015)*mix(20.,34.,fall),2.))*pull;
   col+=vec3(.35,1.1,2.6)*acc*(.8+.4*sin(ang*3.-clock*16.));
   col+=vec3(.06,.3,.9)*exp(-r*9.)*pull*1.2;
  }else{
   // The code writes the next world: letters take on its light, then set solid.
   float wave=pow(born,1.15)*2.75-.22;
   float n=h21(sc+7.),c0=h21(vec2(sc.x,23.));
   float lock=clamp((wave-r*.8-.2*n-.4*c0)/.62,0.,1.);
   vec3 b=texture2D(nextWorld,st).rgb;
   float lum=dot(b,vec3(.3,.5,.2));
   vec3 s=code(st*asp*29.,2.,clock*1.1);
   vec3 draft=s.x*(b*.8+vec3(.03,.42,1.7)*(.42+.8*lum))+b*.16+vec3(0.,.012,.05);
   col=mix(stream,draft,smoothstep(0.,.3,lock));
   col=mix(col,b,smoothstep(.42,1.,lock));
   col+=vec3(.2,.75,1.6)*s.x*smoothstep(.15,.45,lock)*(1.-smoothstep(.45,1.,lock))*.9;
   float ring=exp(-pow((r-wave*.92)*17.,2.))*(1.-born);
   col+=vec3(.3,.95,1.9)*ring*.8;
   col+=mix(vec3(1.7,1.5,1.3),vec3(.3,.9,2.),.55)*exp(-born*19.)*(.03+1.9*exp(-r*4.));
   col+=vec3(.25,.8,1.6)*pow(.5+.5*sin(ang*11.+2.*sin(ang*4.)+clock*.6),6.)*exp(-born*9.)*exp(-r*1.5)*.7;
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
   void main(){float k=texture2D(glyphs,q).r;if(k<.04)discard;gl_FragColor=vec4(mix(vec3(.03,.42,1.9),vec3(.9,1.5,2.1),step(.72,hot))*k*1.25,k);}`});
 const o=new T.InstancedMesh(g,mat,N);o.frustumCulled=false;o.renderOrder=5;o.instanceMatrix.setUsage(T.DynamicDrawUsage);return o
}
window.vortexUniforms=()=>({glyphs:{value:letters()},hub:{value:new T.Vector2(.5,.5)},phase:{value:0},aspect:{value:1},clock:{value:0},tintA:{value:new T.Color()},tintB:{value:new T.Color()}});
const at=new T.Vector3(),dummy=new T.Object3D(),col=new T.Color();
window.vortexFrame=(u,flow,camera,w,h)=>{
 const f=smooth(flow.phase/SPLIT);
 at.set(flow.hitX*(1-f),mix(1.2,5.2,f),flow.hitZ*(1-f)).project(camera);
 u.hub.value.set(clamp(at.x*.5+.5,.18,.82),clamp(at.y*.5+.5,.3,.78));
 u.phase.value=flow.phase;u.aspect.value=w/h;u.clock.value=flow.lastTime||0;
 const P=window.venuePalettes;u.tintA.value.set(P[flow.from][0]);u.tintB.value.set(P[flow.to][0])
};
// Real bricks ride the vortex in front of the blended worlds.
class Vortex{
 constructor(view,flow){
  this.view=view;this.flow=flow;this.u=0;this.done=false;this.w=this.h=1;this.texels=new Uint8Array(8);
  if(!view.r)return;
  const N=this.N=view.quality<.9?420:760,P=window.venuePalettes,a=P[flow.from],b=P[flow.to];
  this.geo=host3.realBrick(2,4,1.2,.2);
  this.mat=new T.MeshStandardMaterial({roughness:.26,metalness:.04});
  // The bricks themselves turn into code at the heart of the storm.
  const U=this.melt={glyphs:{value:letters()},turn:{value:0},time:{value:0}};
  this.mat.onBeforeCompile=s=>{Object.assign(s.uniforms,U);
   s.vertexShader='attribute float shade;varying float vS;varying vec3 vP,vN;varying float vI;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvS=shade;vP=position;vN=normal;vI=float(gl_InstanceID);');
   s.fragmentShader='varying float vS;varying vec3 vP,vN;varying float vI;uniform sampler2D glyphs;uniform float turn,time;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`outgoingLight*=.35+.65*vS;
    {vec3 a=abs(vN);vec2 p=(a.y>a.x&&a.y>a.z?vP.xz:a.x>a.z?vP.zy:vP.xy)*4.6;vec2 c=floor(p);float h=fract(sin(dot(c,vec2(12.98,78.23))+vI*3.17)*437.58);
     float id=floor(fract(h+floor(time*(2.+4.*h))*.317)*41.99);vec2 f=clamp(fract(p),.04,.96);
     float ink=texture2D(glyphs,(vec2(mod(id,8.),floor(id/8.+.001))+f)/vec2(8.,6.)).r;
     float mine=smoothstep(0.,.35,turn*1.5-fract(vI*.6180)*.5),beat=.55+.45*sin(time*6.+vI+c.y);
     outgoingLight=mix(outgoingLight,outgoingLight*.10+vec3(.003,.02,.10),mine)+ink*mine*mix(vec3(.05,.5,2.1),vec3(.8,1.5,2.3),step(.82,h))*beat*1.3;}
    #include <opaque_fragment>`)};
  const m=this.mesh=new T.InstancedMesh(this.geo,this.mat,N);m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage);
  this.old=[a[2],a[5],a[0],a[1],'#dfe6f2'];this.fresh=[b[2],b[5],b[0],b[1],'#f4f6ff'];
  this.seed=Array.from({length:N},()=>{const r=sqrt(random())*13,t=random()*2*PI;return{r,t,y:random()*.8,d:random(),s:.5+random()*random()*1.5,w:random()*6-3,l:3+random()*6,c:random()*5|0,r2:3+sqrt(random())*10.5,t2:random()*2*PI,h:4+random()*9}});
  const G=this.G=view.quality<.9?260:560;this.code=codeCloud(G);
  this.runes=Array.from({length:G},()=>{const r=1.5+sqrt(random())*13,t=random()*2*PI;return{r,t,y:random()*7,d:random(),s:.55+random()*random()*1.5,w:random()*2-1,l:3+random()*6,r2:3+sqrt(random())*11,t2:random()*2*PI,h:3+random()*9}});
  this.half=-1;view.actors.add(m,this.code)
 }
 paint(list){for(let i=0;i<this.N;i++){col.set(list[this.seed[i].c]);this.mesh.setColorAt(i,col)}this.mesh.instanceColor.needsUpdate=true}
 step(){
  const f=this.flow,p=this.u=f.phase;this.done=p>=1;
  if(!this.mesh)return;
  if(p>=.995){this.dispose();return}
  this.melt.time.value=f.lastTime||0;this.melt.turn.value=p<SPLIT?smooth((p/SPLIT-.18)/.5):1-smooth((p-SPLIT)/(1-SPLIT)/.62);
  const second=p>=SPLIT?1:0;if(this.half!==second){this.half=second;this.paint(second?this.fresh:this.old);if(second){this.view.strike(1.1,1,0,true);window.feel?.boom?.(1.5)}}
  const cx=f.hitX,cz=f.hitZ,eye=this.view.camera.position;
  const fly=(mesh,list,rune)=>{for(let i=0;i<list.length;i++){
   const q=list[i];let x,y,z,s=q.s,k;
   if(!second){
    const u=clamp(p/SPLIT*1.35-q.d*.3-q.r*.006),v=u*u*u;
    const r=q.r*(1-v),a=q.t+v*9+u*1.2,mx=mix(cx,0,smooth(p/SPLIT))*v;
    x=r*cos(a)+mx;z=r*sin(a)+mix(cz,0,smooth(p/SPLIT))*v;y=q.y+smooth(u*1.5)*(5+q.l*(1-v))*(1-v*.0)*.9;y=mix(y,5.2,v);
    s*=u<=0?0:min(1,u*8)*(1-v*.85);k=u*q.l*2
   }else{
    const u=clamp((p-SPLIT)/(1-SPLIT)*1.5-q.d*.22),e=1-(1-u)**3;
    const a=q.t2+(1-e)*3.4,r=q.r2*e;
    x=r*cos(a);z=r*sin(a);const g=f.height?f.height(x,z):0;y=mix(5.2,g,e)+sin(PI*min(1,u))*q.h;
    s*=min(1,u*9)*(1-smooth((u-.86)/.14));k=(1-e)*q.l*2
   }
   // Nothing large may cross the lens.
   s*=smooth((hypot(x-eye.x,y-eye.y,z-eye.z)-5.5)/8);
   dummy.position.set(x,y,z);if(rune){dummy.quaternion.copy(this.view.camera.quaternion);dummy.rotateZ(.5*sin(q.t+k*.4)*q.w);dummy.rotateY(.9*sin(k*.5+q.t))}else dummy.rotation.set(k*q.w,k*1.7+q.t,k);dummy.scale.setScalar(max(.0001,s));dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix)
  }mesh.instanceMatrix.needsUpdate=true};
  fly(this.mesh,this.seed);fly(this.code,this.runes,true);this.code.material.uniforms.time.value=f.lastTime||0;
 }
 dispose(){if(this.mesh){this.mesh.parent?.remove(this.mesh);this.code.removeFromParent();this.code.geometry.dispose();this.code.material.dispose();this.code.dispose();this.mesh.dispose();this.geo.dispose();this.mat.dispose();this.mesh=null}}
}
window.Vortex=Vortex;
})(THREE);
