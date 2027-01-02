/* Brick Bot Beef 2 — everything that flies when armor goes: loose studs, the
   golden last brick that detonates the arena, and bullet-time streaks. */
(function(T,host){
'use strict';
const V=T.Vector3,{sin,cos,PI,min,max,hypot,exp,random:rnd}=Math,tau=PI*2;
const clamp=(x,a=0,b=1)=>min(b,max(a,x)),ease=(t,a=0,b=1)=>{const q=clamp((t-a)/(b-a));return q*q*(3-2*q)};
const hash=n=>{const x=sin(n*53.7+7.3)*43758.5;return x-Math.floor(x)};
const P=Stage.prototype,MAX=host.devicePixelRatio&&host.innerWidth<500?380:480;
// True brick proportions: pitch P, stud 0.6P wide and 0.2P tall, plate 0.4P,
// brick 1.2P, hollow underneath with tubes. Shade holds the built-in creases.
host.realBrick=function(nx,nz,h,P){
 const pos=[],nor=[],sh=[],H=h*P,X=nx*P/2-.01*P,Z=nz*P/2-.01*P,y0=-H/2,y1=H/2,w=.15*P,roof=y1-.16*P;
 const quad=(a,b,c,d,n,s)=>{for(const [v,k] of[[a,0],[b,1],[c,2],[a,0],[c,2],[d,3]]){pos.push(...v);nor.push(...n);sh.push(s[k])}};
 quad([-X,y1,Z],[X,y1,Z],[X,y1,-Z],[-X,y1,-Z],[0,1,0],[1,1,1,1]);
 for(const [x0,z0,x1,z1,n] of[[-X,Z,X,Z,[0,0,1]],[X,Z,X,-Z,[1,0,0]],[X,-Z,-X,-Z,[0,0,-1]],[-X,-Z,-X,Z,[-1,0,0]]]){
  quad([x0,y0,z0],[x1,y0,z1],[x1,y1,z1],[x0,y1,z0],n,[.72,.72,1,1]);
  const i=q=>q-Math.sign(q)*w,m=n.map(v=>-v);
  quad([x1,y0,z1],[x0,y0,z0],[i(x0),y0,i(z0)],[i(x1),y0,i(z1)],[0,-1,0],[.8,.8,.7,.7]);
  quad([i(x1),y0,i(z1)],[i(x0),y0,i(z0)],[i(x0),roof,i(z0)],[i(x1),roof,i(z1)],m,[.55,.55,.22,.22])
 }
 quad([-X+w,roof,-Z+w],[X-w,roof,-Z+w],[X-w,roof,Z-w],[-X+w,roof,Z-w],[0,-1,0],[.2,.2,.2,.2]);
 const ring=(x,z,r,a,b,K,s0,s1,cap)=>{for(let i=0;i<K;i++){const t=i/K*tau,u=(i+1)/K*tau,c=cos(t),s=sin(t),e=cos(u),g=sin(u),A=[x+r*c,a,z+r*s],B=[x+r*e,a,z+r*g],C=[x+r*e,b,z+r*g],D=[x+r*c,b,z+r*s];
   for(const [v,n,k] of[[B,[e,0,g],s0],[A,[c,0,s],s0],[D,[c,0,s],s1],[B,[e,0,g],s0],[D,[c,0,s],s1],[C,[e,0,g],s1]]){pos.push(...v);nor.push(...n);sh.push(k)}
   if(cap){const y=cap>0?b:a,tri=cap>0?[[x,y,z],C,D]:[[x,y,z],A,B];for(const v of tri){pos.push(...(cap>0?v:v));nor.push(0,cap,0);sh.push(1)}}}};
 for(let i=0;i<nx;i++)for(let k=0;k<nz;k++)ring((i-(nx-1)/2)*P,(k-(nz-1)/2)*P,.3*P,y1,y1+.2*P,10,.55,1,1);
 for(let i=1;i<nx;i++)for(let k=1;k<nz;k++)ring((i-nx/2)*P,(k-nz/2)*P,.32*P,y0+.02*P,roof,8,.6,.25,-1);
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));g.setAttribute('shade',new T.Float32BufferAttribute(sh,1));
 return g
};
function studs(){
 return host.realBrick(2,1,.8,.17)
}
// Loose bricks and the last brick wear the same plastic as the fighters:
// molded grain (noise, normal, roughness), occluded creases, resin that glows
// when lit from behind, a Fresnel edge and the light of the arena.
function brickSkin(opt,grain=1){
 const m=new T.MeshStandardMaterial(opt);
 m.onBeforeCompile=s=>{
   host.brickLightUniforms(s);s.uniforms.hdri={value:host.brickProbe||null};
   s.vertexShader='attribute float shade;varying float vShade;varying vec3 vCast;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvCast=position;vShade=shade;');
   s.fragmentShader='varying float vShade;varying vec3 vCast;uniform sampler2D hdri;\n'+host.brickLightCode+`
vec3 sky(vec3 d,float l){vec4 e=texture2D(hdri,vec2(.5+atan(d.z,d.x)*.15915494,.5+asin(clamp(d.y,-1.,1.))*.31830989),l);return e.rgb*(e.a*12.);}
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
     float ao=vShade;
     outgoingLight*=ao;
     #if NUM_DIR_LIGHTS > 0
      outgoingLight+=diffuseColor.rgb*diffuseColor.rgb*.24*directionalLights[0].color*max(0.,-dot(normal,directionalLights[0].direction))*(.4+.6*pow(1.-saturate(dot(normal,eyeV)),2.));
     #endif
     {vec3 wn=inverseTransformDirection(normal,viewMatrix),cn=normalize(vNormal),wr=inverseTransformDirection(reflect(-eyeV,normal),viewMatrix),cr=inverseTransformDirection(reflect(-eyeV,cn),viewMatrix);float fr=pow(1.-saturate(dot(cn,eyeV)),5.);
      // lit by the arena, scuffed gloss below, lacquer on top
      outgoingLight+=ao*(.24*diffuseColor.rgb*sky(wn,5.)+sky(wr,1.+5.*roughnessFactor)*(.02+.28*fr)+sky(cr,0.)*(.012+.45*fr)+vec3(1.,.96,.9)*pow(max(0.,dot(cr,normalize(vec3(-13.5,21.,9.)))),260.)*1.2);}
     outgoingLight+=ao*arenaGlow(normal,eyeV,diffuseColor.rgb,vViewPosition,viewMatrix,cameraPosition);
     #include <opaque_fragment>`)
 };
 m.customProgramCacheKey=()=>'bb_loose_3';
 return m
}
// Each deck tints the edge light; Floodgates throws moving water light too.
const rims=[[.20,.62,1.05],[1.10,.46,.13],[.62,.44,1.10],[.30,.92,.80],[.62,.80,1.10],[1.05,.20,.28],[1.1,.35,1.1],[.45,.75,1.25],[.25,1.05,.8],[1.2,.55,.18],[1.15,.9,.35],[.5,.75,1.3],[1.2,.45,.6],[.9,1,1.25],[1.35,.36,.16]].map(c=>new T.Color(...c));
P.arenaLight=function(dt){
 const L=host.brickLight;if(!L||!this.r)return;
 const zone=this.flow&&this.flow.to!==undefined&&this.flow.phase>.35?this.flow.to:this.zone,k=1-exp(-dt*5);
 host.setHDRI?.(zone);L.rim.value.lerp(rims[zone]||rims[0],k);L.pool.value+=((zone===3||zone===8?.5:zone===10?.22:0)-L.pool.value)*k;L.time.value+=dt
};
P.scatter=function(at,dir,n,force,palette,size=1){
 if(!this.r)n=Math.round(n*.3);
 const list=this.loose??=[];
 for(let i=0;i<n;i++){
   // Small plates leave fastest and the spray opens along the line of the blow.
   const kind=rnd()<.46?0:rnd()<.62?1:2,mass=[1,2.4,4.8][kind],D=hypot(dir.x,dir.z),f=D>.2?.72:0;
   const a=rnd()*tau,h=rnd()*1.5-.45,l=Math.sqrt(max(0,1-h*h)),s=(4+rnd()*9)*force*mass**-.18;
   const ox=cos(a)*l*(1-.45*f)+(D?dir.x/D:0)*f*(.35+rnd()),oz=sin(a)*l*(1-.45*f)+(D?dir.z/D:0)*f*(.35+rnd());
   list.push({k:kind,x:at.x+ox*.25*size,y:at.y+h*.3*size,z:at.z+oz*.25*size,vx:ox*s,vy:max(.1,h)*s+2.5+rnd()*5*force,vz:oz*s,
     rx:rnd()*6,ry:rnd()*6,rz:rnd()*6,w:(rnd()-.5)*44*mass**-.3,s:(.8+rnd()*.35)*size,t:0,life:1.6+rnd()*2.1,c:palette[i%palette.length]})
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
   const on=p.x*p.x+p.z*p.z<174,floor=on?deck.height(p.x,p.z)+[.05,.07,.102][p.k||0]*p.s:-40;
   if(p.y<floor){
     p.y=floor;
     if(p.vy<-2){host.brickTick?.(p.x*.07,min(1,-p.vy/16)*(.5+.25*(p.k||0)));p.vy*=-.42;p.w*=.6}else{p.vy=0;p.w*=exp(-14*dt);p.rx+=(Math.round(p.rx/PI)*PI-p.rx)*min(1,dt*16);p.rz+=(Math.round(p.rz/PI)*PI-p.rz)*min(1,dt*16)}
     p.vx*=exp(-5*dt);p.vz*=exp(-5*dt)
   }
   p.rx+=p.w*dt;p.rz+=p.w*.7*dt;p.ry+=p.w*.3*dt;list[live++]=p
 }
 list.length=live;
 if(!this.r)return;
 if(!this.looseMesh){
   // 1x2 plates, 2x2 bricks and 2x4 bricks, all on one stud pitch.
   const skin=brickSkin({roughness:.24,metalness:.02}),sets=[[2,1,.4],[2,2,1.2],[2,4,1.2]];
   this.looseMesh=sets.map(q=>{const m=new T.InstancedMesh(host.realBrick(q[0],q[1],q[2],.17),skin,MAX);m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.frustumCulled=false;m.castShadow=m.receiveShadow=true;return m});
   this.looseObj=new T.Object3D();this.looseColor=new T.Color()
 }
 const o=this.looseObj,N=[0,0,0];
 for(const m of this.looseMesh)if(m.parent!==this.actors)this.actors.add(m);
 for(let i=0;i<live;i++){
   const p=list[i],m=this.looseMesh[p.k||0],k=max(.001,p.s*clamp((p.life-p.t)*4)*(1-.9*melt)*clamp((hypot(p.x-this.camera.position.x,p.y-this.camera.position.y,p.z-this.camera.position.z)-3.5)/5)),n=N[p.k||0]++;
   o.position.set(p.x,p.y-melt*.1,p.z);o.rotation.set(p.rx,p.ry,p.rz);o.scale.setScalar(k);o.updateMatrix();
   m.setMatrixAt(n,o.matrix);m.setColorAt(n,this.looseColor.set(p.c))
 }
 this.looseMesh.forEach((m,i)=>{m.count=N[i];m.visible=N[i]>0;m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true})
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
 this.scatter(f.at.clone().lerp(f.from,.35),{x:0,z:0},130,1.9,['#ffc21c','#ffdf6b','#ff7a14',col[1],col[2],'#fff6d8'],1.15);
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
