/* Brick Bot Beef 3: the Brick Vortex. The last brick tears the arena apart,
   drags every piece into one point and builds the next world from the blast. */
(function(T){
'use strict';
const {sin,cos,min,max,PI,exp,hypot,random,sqrt}=Math,clamp=(v,a=0,b=1)=>max(a,min(b,v)),smooth=x=>{x=clamp(x);return x*x*(3-2*x)},mix=(a,b,t)=>a+(b-a)*t;
const SPLIT=.47;
window.vortexPass=`
 uniform sampler2D prevWorld,nextWorld;
 uniform vec2 hub;
 uniform float phase,aspect,clock;
 uniform vec3 tintA,tintB;
 float h21(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
 mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
 vec2 mir(vec2 v){return 1.-abs(1.-mod(abs(v),2.));}
 // A raised brick face with a round stud, lit from the upper left.
 vec3 brick(vec3 c,vec2 q,float k){
  float e=max(abs(q.x),abs(q.y)),bev=smoothstep(.36,.5,e);
  float lit=(q.y-q.x)*.9*bev;
  float d=length(q),stud=smoothstep(.27,.235,d);
  float cap=stud*(.10+.5*smoothstep(.16,.25,d)*dot(normalize(q+.0001),vec2(-.6,.8)));
  return c*(1.+k*(lit+cap-.22*bev))+k*.04*stud;
 }
 void main(){
  vec2 asp=vec2(aspect,1.)/min(aspect,1.);
  vec2 d=(st-hub)*asp;float r=length(d);vec2 dir=d/max(r,.0001);
  vec3 col=vec3(0.);
  float ang=atan(d.y,d.x);
  // Deep space behind the torn world: streaks falling into the point.
  float fall=clamp(phase/${SPLIT},0.,1.),born=clamp((phase-${SPLIT})/(1.-${SPLIT}),0.,1.);
  float spiral=ang*3.+5.*log(r+.06)+clock*9.;
  float streak=pow(.5+.5*sin(spiral),7.)*smoothstep(1.3,.1,r);
  vec3 voidCol=vec3(.008,.006,.02)+mix(tintA,tintB,born)*streak*.22+vec3(1.,.5,.14)*exp(-r*(13.-6.*fall))*(.15+1.1*fall)*(1.-born);
  if(phase<${SPLIT}){
   // Tear: cells let go from the blast outward, then spiral down the drain.
   float pull=fall*fall*fall;
   float tw=pull*(1.1+1.4/(r+.22))+.16*sin(fall*3.14159)*exp(-r*2.);
   vec2 q=rot(tw)*d*(1.+pull*(1.1+1.7/(r+.16)));
   vec2 uv=hub+q/asp;
   float wave=fall*2.1-.18;
   vec2 g=(uv-hub)*asp*17.;vec2 id=floor(g),f=fract(g)-.5;
   float rr=length((id+.5)/17.),n=h21(id);
   float go=smoothstep(rr*.95+.25*n,rr*.95+.25*n+.75,wave);
   vec2 fl=rot((n-.5)*5.*go)*f/max(.001,1.-.9*go);
   float inside=step(max(abs(fl.x),abs(fl.y)),.5);
   vec2 suv=hub+((id+.5+fl)/17.)/asp;
   vec3 a=texture2D(prevWorld,mir(suv)).rgb;
   a=brick(a,fl,smoothstep(0.,.25,go)*1.15);
   float hot=smoothstep(.0,.12,go)*(1.-smoothstep(.12,.5,go));
   a+=vec3(1.9,.74,.14)*hot*(.25+.9*smoothstep(.34,.5,max(abs(fl.x),abs(fl.y))));
   float keep=mix(1.,inside,step(.002,go));
   // Past the edge of the picture there is only open space.
   vec2 rim=min(suv,1.-suv);keep*=smoothstep(-.05,.03,min(rim.x,rim.y)+.05*(1.-smoothstep(0.,.35,fall)));
   keep*=smoothstep(0.,.02,r-.10*pull);
   col=mix(voidCol,a,keep);
   // The blast front itself: one clean ring that bends the light.
   float ring=exp(-pow((r-wave*.95)*13.,2.))*(1.-fall);
   col+=vec3(1.5,1.02,.5)*ring;
   col*=1.-.75*smoothstep(.7,1.,fall)*smoothstep(.12,.7,r);
   float acc=exp(-pow((r-.11*pull-.015)*mix(20.,34.,fall),2.))*pull;
   col+=mix(vec3(2.6,1.2,.3),tintB*2.,.3)*acc*(.7+.5*sin(ang*3.-clock*16.));
  }else{
   // Bang. Bricks fly out of the point and lock together ring by ring.
   float wave=pow(born,1.25)*2.5;
   float spread=1.-exp(-born*7.);
   vec2 uv=hub+rot((1.-spread)*1.5)*d/max(.02,mix(.35,1.,spread))/asp;
   vec2 g=(uv-hub)*asp*15.;vec2 id=floor(g),f=fract(g)-.5;
   float rr=length((id+.5)/15.),n=h21(id+7.);
   float lock=clamp((wave-rr*.92-.22*n)/.42,0.,1.);
   float pop=lock<1.?1.-pow(1.-lock,3.)+.22*sin(lock*3.14159):1.;
   vec2 fl=rot((1.-lock)*(1.-lock)*(n-.5)*7.)*f/max(.001,pop);
   float inside=step(max(abs(fl.x),abs(fl.y)),.5);
   float settle=smoothstep(.0,.55,(wave-rr*.92-.22*n)/.42-1.);
   vec2 suv=mix(hub+((id+.5+fl)/15.)/asp,st,step(.999,lock)*step(.96,spread));
   vec3 b=texture2D(nextWorld,mir(suv)).rgb;
   b=brick(b,fl,(1.-settle)*1.1);
   b+=mix(tintB*1.6,vec3(1.7,1.1,.5),.4)*(1.-smoothstep(0.,.9,lock))*.9;
   b+=tintB*.5*(1.-settle)*smoothstep(.36,.5,max(abs(fl.x),abs(fl.y)))*step(.01,lock);
   float on=mix(inside*step(.004,lock),1.,step(1.,lock));
   float star=step(.9965,h21(floor(st*asp*210.)))*h21(floor(st*asp*210.)+3.);
   col=mix(vec3(.012,.008,.03)+voidCol*.5*(1.-born)+star*(1.-born),b,on);
   float ring=exp(-pow((r-wave*.92)*17.,2.))*(1.-born);
   col+=mix(vec3(1.7,1.05,.45),tintB*1.7,.6)*ring*.8;
   // A warm flash, eased rather than strobed.
   col+=mix(vec3(1.9,1.3,.7),tintB*1.5,.35)*exp(-born*19.)*(.03+1.9*exp(-r*4.));
   // Light shafts thrown by the blast.
   col+=mix(vec3(1.4,1.,.55),tintB,.5)*pow(.5+.5*sin(ang*11.+2.*sin(ang*4.)+clock*.6),6.)*exp(-born*9.)*exp(-r*1.5)*.9;
  }
  gl_FragColor=vec4(col,1.);
 }`;
window.vortexUniforms=()=>({hub:{value:new T.Vector2(.5,.5)},phase:{value:0},aspect:{value:1},clock:{value:0},tintA:{value:new T.Color()},tintB:{value:new T.Color()}});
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
  const g=new T.BoxGeometry(.62,.4,.62),s=new T.CylinderGeometry(.17,.17,.12,8);s.translate(0,.25,0);
  const merge=(x,y)=>{const o=new T.BufferGeometry(),X=x.toNonIndexed(),Y=y.toNonIndexed();for(const k of['position','normal']){const p=X.getAttribute(k).array,q=Y.getAttribute(k).array,z=new Float32Array(p.length+q.length);z.set(p);z.set(q,p.length);o.setAttribute(k,new T.BufferAttribute(z,3))}return o};
  this.geo=merge(g,s);g.dispose();s.dispose();
  this.mat=new T.MeshStandardMaterial({roughness:.3,metalness:.04});
  const m=this.mesh=new T.InstancedMesh(this.geo,this.mat,N);m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage);
  this.old=[a[2],a[5],a[0],a[1],'#dfe6f2'];this.fresh=[b[2],b[5],b[0],b[1],'#f4f6ff'];
  this.seed=Array.from({length:N},()=>{const r=sqrt(random())*13,t=random()*2*PI;return{r,t,y:random()*.8,d:random(),s:.5+random()*random()*1.5,w:random()*6-3,l:3+random()*6,c:random()*5|0,r2:3+sqrt(random())*10.5,t2:random()*2*PI,h:4+random()*9}});
  this.half=-1;view.actors.add(m)
 }
 paint(list){for(let i=0;i<this.N;i++){col.set(list[this.seed[i].c]);this.mesh.setColorAt(i,col)}this.mesh.instanceColor.needsUpdate=true}
 step(){
  const f=this.flow,p=this.u=f.phase;this.done=p>=1;
  if(!this.mesh)return;
  if(p>=.995){this.dispose();return}
  const second=p>=SPLIT?1:0;if(this.half!==second){this.half=second;this.paint(second?this.fresh:this.old);if(second){this.view.strike(1.1,1,0,true);window.feel?.boom?.(1.5)}}
  const cx=f.hitX,cz=f.hitZ,eye=this.view.camera.position;
  for(let i=0;i<this.N;i++){
   const q=this.seed[i];let x,y,z,s=q.s,k;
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
   dummy.position.set(x,y,z);dummy.rotation.set(k*q.w,k*1.7+q.t,k);dummy.scale.setScalar(max(.0001,s));dummy.updateMatrix();this.mesh.setMatrixAt(i,dummy.matrix)
  }
  this.mesh.instanceMatrix.needsUpdate=true
 }
 dispose(){if(this.mesh){this.mesh.parent?.remove(this.mesh);this.mesh.dispose();this.geo.dispose();this.mat.dispose();this.mesh=null}}
}
window.Vortex=Vortex;
})(THREE);
