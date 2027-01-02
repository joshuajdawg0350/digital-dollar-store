/* Brick Bot Beef 2 — everything that flies when armor goes: loose studs, the
   golden last brick that detonates the arena, and bullet-time streaks. */
(function(T,host){
'use strict';
const V=T.Vector3,{sin,cos,PI,min,max,hypot,exp,random:rnd}=Math,tau=PI*2;
const clamp=(x,a=0,b=1)=>min(b,max(a,x)),ease=(t,a=0,b=1)=>{const q=clamp((t-a)/(b-a));return q*q*(3-2*q)};
const hash=n=>{const x=sin(n*53.7+7.3)*43758.5;return x-Math.floor(x)};
const P=Stage.prototype,MAX=460;
function studs(){
 // A 1x2 plate with two real studs, merged and drawn in a single call.
 const list=[new T.BoxGeometry(.34,.13,.17).toNonIndexed(),...[-.085,.085].map(x=>new T.CylinderGeometry(.052,.052,.05,8).toNonIndexed().translate(x,.088,0))];
 const g=new T.BufferGeometry();
 for(const k of ['position','normal']){const a=[];for(const q of list)a.push(...q.attributes[k].array);g.setAttribute(k,new T.Float32BufferAttribute(a,3))}
 return g
}
// Loose bricks and the last brick wear the same plastic as the fighters:
// molded grain (noise, normal, roughness), occluded creases, resin that glows
// when lit from behind, a Fresnel edge and the light of the arena.
function brickSkin(opt,grain=1){
 const m=new T.MeshStandardMaterial(opt);
 m.onBeforeCompile=s=>{
   host.brickLightUniforms(s);
   s.vertexShader='varying vec3 vCast;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvCast=position;');
   s.fragmentShader='varying vec3 vCast;\n'+host.brickLightCode+`
float cell(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float grainAt(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(cell(i),cell(i+vec3(1,0,0)),f.x),mix(cell(i+vec3(0,1,0)),cell(i+vec3(1,1,0)),f.x),f.y),
  mix(mix(cell(i+vec3(0,0,1)),cell(i+vec3(1,0,1)),f.x),mix(cell(i+vec3(0,1,1)),cell(i+vec3(1,1,1)),f.x),f.y),f.z);}
`+s.fragmentShader
   .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
     float grain=grainAt(vCast*46.)*.65+grainAt(vCast*117.)*.35,near=1.-smoothstep(.25,1.1,length(fwidth(vCast*46.)));
     roughnessFactor=clamp(roughnessFactor+(grain-.5)*.22*near,.08,1.);diffuseColor.rgb*=1.+(grain-.5)*.07*near;`)
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
     {float g=grainAt(vCast*46.);vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition),r1=cross(dy,normal),r2=cross(normal,dx);
      float det=dot(dx,r1);vec3 grad=sign(det)*(dFdx(g)*r1+dFdy(g)*r2);
      normal=normalize(abs(det)*normal-grad*.0016*(1.-smoothstep(.25,1.1,length(fwidth(vCast*46.)))));}`)
   .replace('#include <opaque_fragment>',`
     vec3 eyeV=normalize(vViewPosition);
     // Creases around the studs and the open underside see less of the sky.
     float crease=.62+.38*smoothstep(0.,.035,abs(length(vec2(abs(vCast.x)-.085,vCast.z))-.052)+step(vCast.y,.06)+step(.07,vCast.y));
     float ao=crease*(.74+.26*smoothstep(-.065,.05,vCast.y));
     outgoingLight*=ao;
     #if NUM_DIR_LIGHTS > 0
      outgoingLight+=diffuseColor.rgb*diffuseColor.rgb*.24*directionalLights[0].color*max(0.,-dot(normal,directionalLights[0].direction))*(.4+.6*pow(1.-saturate(dot(normal,eyeV)),2.));
     #endif
     outgoingLight+=ao*arenaGlow(normal,eyeV,diffuseColor.rgb,vViewPosition,viewMatrix,cameraPosition);
     #include <opaque_fragment>`)
 };
 m.customProgramCacheKey=()=>'bb_loose_1';
 return m
}
// Each deck tints the edge light; Floodgates throws moving water light too.
const rims=[[.20,.62,1.05],[1.10,.46,.13],[.62,.44,1.10],[.30,.92,.80],[.62,.80,1.10],[1.05,.20,.28],[1.1,.35,1.1],[.45,.75,1.25],[.25,1.05,.8],[1.2,.55,.18],[1.15,.9,.35],[.5,.75,1.3],[1.2,.45,.6],[.9,1,1.25],[1.35,.36,.16]].map(c=>new T.Color(...c));
P.arenaLight=function(dt){
 const L=host.brickLight;if(!L||!this.r)return;
 const zone=this.flow&&this.flow.to!==undefined&&this.flow.phase>.35?this.flow.to:this.zone,k=1-exp(-dt*5);
 L.rim.value.lerp(rims[zone]||rims[0],k);L.pool.value+=((zone===3||zone===8?.5:zone===10?.22:0)-L.pool.value)*k;L.time.value+=dt
};
P.scatter=function(at,dir,n,force,palette,size=1){
 if(!this.r)n=Math.round(n*.3);
 const list=this.loose??=[];
 for(let i=0;i<n;i++){
   const a=rnd()*tau,h=rnd()*1.7-.7,l=Math.sqrt(max(0,1-h*h)),s=(3+rnd()*8)*force;
   list.push({x:at.x,y:at.y,z:at.z,vx:cos(a)*l*s+dir.x*force*7*rnd(),vy:h*s+3+rnd()*4*force,vz:sin(a)*l*s+dir.z*force*7*rnd(),
     rx:rnd()*6,ry:rnd()*6,rz:rnd()*6,w:(rnd()-.5)*36,s:(.55+rnd()*.95)*size,t:0,life:1.3+rnd()*1.7,c:palette[i%palette.length]})
 }
 if(list.length>MAX)list.splice(0,list.length-MAX)
};
P.stepLoose=function(dt,deck){
 this.arenaLight(dt);
 const list=this.loose;if(!list)return;
 const melt=this.flow?ease(this.flow.phase,.18,.62):0;
 let live=0;
 for(const p of list){
   p.t+=dt;if(p.t>p.life)continue;
   p.vy-=36*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;
   const on=p.x*p.x+p.z*p.z<174,floor=on?deck.height(p.x,p.z)+.065*p.s:-40;
   if(p.y<floor){
     p.y=floor;
     if(p.vy<-2){p.vy*=-.38;p.w*=.6}else{p.vy=0;p.w*=exp(-14*dt);p.rx+=(Math.round(p.rx/PI)*PI-p.rx)*min(1,dt*16);p.rz+=(Math.round(p.rz/PI)*PI-p.rz)*min(1,dt*16)}
     p.vx*=exp(-5*dt);p.vz*=exp(-5*dt)
   }
   p.rx+=p.w*dt;p.rz+=p.w*.7*dt;p.ry+=p.w*.3*dt;list[live++]=p
 }
 list.length=live;
 if(!this.r)return;
 if(!this.looseMesh){
   const m=this.looseMesh=new T.InstancedMesh(studs(),brickSkin({roughness:.27,metalness:.02}),MAX);
   m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.frustumCulled=false;m.castShadow=m.receiveShadow=true;
   this.looseObj=new T.Object3D();this.looseColor=new T.Color()
 }
 const m=this.looseMesh,o=this.looseObj;
 if(m.parent!==this.actors)this.actors.add(m);
 for(let i=0;i<live;i++){
   const p=list[i],k=p.s*clamp((p.life-p.t)*4)*(1-.86*melt);
   o.position.set(p.x,p.y-melt*.1,p.z);o.rotation.set(p.rx,p.ry,p.rz);o.scale.set(max(.001,k),max(.001,k*(1+1.5*melt)),max(.001,k));o.updateMatrix();
   m.setMatrixAt(i,o.matrix);m.setColorAt(i,this.looseColor.set(p.c))
 }
 m.count=live;m.visible=live>0;m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true
};
// The last brick. It survives the slam, climbs to the lens, drinks in the
// light of the whole arena and goes off.
P.lightFuse=function(b){
 this.dropFuse();
 const f=this.fuse={t:0,from:new V(b.x,b.y+.5,b.z),at:new V(b.x,b.y+.5,b.z)};
 if(!this.r)return;
 f.mat=brickSkin({color:0xffc11c,roughness:.2,metalness:.12,emissive:0xff8200,emissiveIntensity:.3});
 f.mesh=new T.Mesh(studs(),f.mat);f.mesh.castShadow=f.mesh.receiveShadow=true;this.actors.add(f.mesh)
};
P.dropFuse=function(){if(this.fuse?.mesh){this.fuse.mesh.removeFromParent();this.fuse.mat.dispose();this.fuse.mesh.geometry.dispose()}this.fuse=null};
P.blowFuse=function(loser){
 const f=this.fuse;if(!f)return;
 this.flare={t:0,p:this.project(f.at.x,f.at.y,f.at.z)};
 const col=roster[loser.id];
 this.scatter(f.at.clone().lerp(f.from,.35),{x:0,z:0},340,1.75,['#ffc21c','#ffdf6b','#ff7a14',col[1],col[2],'#fff6d8'],1.15);
 for(let i=0;i<70;i++){const a=i*2.39996,s=6+rnd()*17;this.spark(f.from.x,f.from.y+1.2,f.from.z,cos(a)*s,3+rnd()*13,sin(a)*s,.4+rnd()*.5,i%3?'#ffb52c':'#fffbe0')}
 for(let j=0;j<3;j++)this.impacts.push({x:f.from.x,z:f.from.z,t:-j*.07,force:1.7-.25*j,color:j===1?col[1]:'#ffc64d'});
 this.strike(1.12,f.from.x,f.from.z,true);this.dropFuse()
};
P.drawFuse=function(dt){
 const c=this.ctx,w=this.width,h=this.height,u=min(w,h),f=this.fuse;
 if(f){
   f.t+=dt;const t=f.t,up=ease(t,.24,.92),hot=ease(t,.72,1.25),cam=this.camera;
   const dir=cam.getWorldDirection(new V()),dist=3.1,goal=cam.position.clone().addScaledVector(dir,dist);
   const half=dist*Math.tan(cam.fov*PI/360)/(cam.zoom||1);goal.y+=half*.1;
   f.at.lerpVectors(f.from,goal,up);f.at.y+=sin(up*PI)*.9+.5*ease(t,0,.25)*(1-up);
   const [x,y]=this.project(f.at.x,f.at.y,f.at.z),jit=hot*hot*u*.006;
   if(f.mesh){
     const s=(.9+(half*1.15-.9)*up)*(1+.12*hot*sin(t*52));
     f.mesh.position.copy(f.at);f.mesh.scale.setScalar(s);f.mesh.rotation.set(.5+t*(1.4+6*up),t*(2+14*hot),.3+t*1.2);
     f.mat.emissiveIntensity=.35+3.2*hot
   }
   c.save();c.globalCompositeOperation='lighter';c.translate(x+(rnd()-.5)*jit,y+(rnd()-.5)*jit);
   const R=u*(.07+.17*up+.34*hot*hot),g=c.createRadialGradient(0,0,0,0,0,R);
   g.addColorStop(0,'#fff8d8');g.addColorStop(.22,'#ffc83cb0');g.addColorStop(.6,'#ff6a0038');g.addColorStop(1,'#ff4a0000');c.globalAlpha=.3+.7*hot;c.fillStyle=g;c.beginPath();c.arc(0,0,R,0,tau);c.fill();
   if(up>.15)for(let i=0;i<18;i++){
     const a=i*tau/18+t*(i%2?1.1:-.7),l=R*(1+2.4*hash(i)+2.6*hot),d=.012+.03*hash(i+7);
     c.globalAlpha=up*(.08+.34*hot);c.fillStyle=i%3?'#ffd86a':'#8fe7ff';c.beginPath();c.moveTo(0,0);c.lineTo(cos(a-d)*l,sin(a-d)*l);c.lineTo(cos(a+d)*l,sin(a+d)*l);c.fill()
   }
   for(let i=0;i<30&&up>.1;i++){
     const k=1-((t*(.9+hash(i))+hash(i+40))%1),a=i*2.4+k*5,q=R*(.3+k*3);
     c.globalAlpha=(1-k)*up;c.fillStyle=i%2?'#fff':'#ffcd45';c.beginPath();c.arc(cos(a)*q,sin(a)*q*.85,max(1,u*.004*(1+hash(i+3))),0,tau);c.fill()
   }
   if(!this.r){const s=u*(.03+.06*up);c.globalCompositeOperation='source-over';c.globalAlpha=1;c.rotate(t*3);c.fillStyle='#ffc21c';c.fillRect(-s,-s*.5,2*s,s);c.fillStyle='#ffe27a';c.fillRect(-s*.7,-s*.78,s*.5,s*.3);c.fillRect(s*.2,-s*.78,s*.5,s*.3)}
   c.restore()
 }
 const q=this.flare;
 if(q){
   q.t+=dt;const k=q.t/.75;if(k>=1){this.flare=null;return}
   const [x,y]=q.p,m=max(w,h);c.save();c.globalCompositeOperation='lighter';
   if(q.t<.1){c.globalAlpha=1-q.t/.1;c.fillStyle='#fff6dc';c.fillRect(0,0,w,h)}
   const r=m*(.15+1.1*k),g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'#fffdf0');g.addColorStop(.25,'#ffd56a');g.addColorStop(.62,'#ff6d1444');g.addColorStop(1,'#ff4a0000');
   c.globalAlpha=(1-k)**2;c.fillStyle=g;c.fillRect(0,0,w,h);
   c.strokeStyle='#fff3c4';c.lineWidth=u*.035*(1-k)+1;c.globalAlpha=(1-k)**1.5;c.beginPath();c.arc(x,y,m*.95*(1-(1-k)**3),0,tau);c.stroke();c.restore()
 }
};
// Streaks converge while time hangs at each contact, then blast outward.
P.bulletTime=function(duel,dt){
 const q=duel.combo,c=this.ctx,w=this.width,h=this.height,u=min(w,h);
 const down=duel.winner===null&&duel.bots.find(b=>b.hp===1&&b.ready);
 if(down&&!q){
   const [x,y]=this.project(down.x,down.y+2.5*down.size,down.z),r=u*.15;
   c.save();c.globalCompositeOperation='lighter';
   for(let i=0;i<3;i++){const f=(this.t*1.1+i/3)%1;c.globalAlpha=f*(1-f)*3.2;c.strokeStyle=i%2?'#ff4f3a':'#ffd93b';c.lineWidth=u*.006*(1+f);c.beginPath();c.arc(x,y,r*(2.3-1.5*f),0,tau);c.stroke()}
   c.restore()
 }
 if(!q?.finish||this.steady)return;
 const hang=clamp((.62-(q.rate??1))/.5),[x,y]=this.project(q.b.x,q.b.y+2.3*q.b.size,q.b.z);
 this.hang=(this.hang||0)+(hang-(this.hang||0))*(1-exp(-dt*9));
 const k=this.hang;if(k<.03)return;
 const R=hypot(w,h)*.62;c.save();
 const v=c.createRadialGradient(x,y,u*.24,x,y,R*1.2);v.addColorStop(0,'#04031000');v.addColorStop(1,'#040310d8');c.globalAlpha=k*.75;c.fillStyle=v;c.fillRect(0,0,w,h);
 c.globalCompositeOperation='lighter';
 for(let i=0;i<58;i++){
   const a=i/58*tau+hash(i)*.1,f=(hash(i+9)+this.t*1.5)%1,n=R*(.36+.45*hash(i+30))+(1-f)*R*.3,l=R*(.18+.42*hash(i+3)),d=.002+.005*hash(i+77);
   c.globalAlpha=k*(.1+.3*hash(i+14));c.fillStyle=i%4===0?'#ffc53a':i%4===1?'#4fd7ff':'#fff';
   c.beginPath();c.moveTo(x+cos(a)*n,y+sin(a)*n);c.lineTo(x+cos(a-d)*(n+l),y+sin(a-d)*(n+l));c.lineTo(x+cos(a+d)*(n+l),y+sin(a+d)*(n+l));c.fill()
 }
 c.restore()
};
})(THREE,window);
