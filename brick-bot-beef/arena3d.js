/* Round brick arenas for 360-degree fights. Every tile is a real lit mesh that
   samples the same terrain as the fighters, so lifts, waves and dents move the
   bricks underfoot. Also owns the wrap-around backdrop, rigid debris and the
   brick-storm that turns one arena into the next. */
(function(T,host){
'use strict';
const {sin,cos,PI,min,max,abs,hypot,floor,exp,random:rnd}=Math,TAU=PI*2;
const clamp=(x,a=0,b=1)=>min(b,max(a,x)),mix=(a,b,t)=>a+(b-a)*t;
const ease=(t,a=0,b=1)=>{const q=clamp((t-a)/(b-a));return q*q*(3-2*q)};
const hash=n=>{const x=sin(n*127.1+31.7)*43758.5453;return x-floor(x)};
const V=T.Vector3,pitch=.86,radius=8.95;
// Deck, checker, ring trim, center mark, hull, rim light, tower, tower trim.
const skins=[
 [0x24345f,0x2f4378,0xe0247f,0x19b9ec,0x141c36,0x2fe4ff,0x1f2c58,0xff2f93],
 [0x3a3b45,0x4a4a55,0xf2a313,0xe2410f,0x24222a,0xff7a1c,0x3a2a2c,0xffb01f],
 [0xcfd6de,0xaab6c6,0x2464d8,0xf08a25,0x39465e,0x40ffe2,0xc3ccd8,0x2c6ee0],
 [0xe2d8b8,0xcfc39c,0x12805a,0xe3b23a,0x6f6a55,0x63f5e4,0xd9cfae,0x168f63],
 [0xdbe9f5,0xb5cde4,0xd8283a,0x3c7fd0,0x3d5476,0x8fe6ff,0xc4dcf2,0xd8283a]
];
const sheets=new Map();
function merge(list){
 const g=new T.BufferGeometry();
 for(const k of ['position','normal']){
   const a=[];for(const p of list)for(const v of p.attributes[k].array)a.push(v);
   g.setAttribute(k,new T.Float32BufferAttribute(a,3))
 }
 return g
}
function tileGeometry(){
 const w=pitch-.035,box=new T.BoxGeometry(w,1.15,w).toNonIndexed();box.translate(0,-.575,0);
 const list=[box];
 for(const x of [-1,1])for(const z of [-1,1]){
   const s=new T.CylinderGeometry(.125,.125,.085,8,1,false).toNonIndexed();
   s.translate(x*pitch*.25,.04,z*pitch*.25);list.push(s)
 }
 return merge(list)
}
class Ring{
 constructor(stage){
   this.stage=stage;this.root=new T.Group();stage.scene.add(this.root);
   this.tiles=[];
   const n=Math.ceil(radius/pitch);
   for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++){
     const x=i*pitch,z=j*pitch,r=hypot(x,z);if(r<radius)this.tiles.push({x,z,r,i,j,a:hash(i*17+j*91)})
   }
   const mat=new T.MeshStandardMaterial({roughness:.36,metalness:.05});
   this.deck=new T.InstancedMesh(tileGeometry(),mat,this.tiles.length);
   this.deck.receiveShadow=true;this.deck.frustumCulled=false;this.deck.instanceMatrix.setUsage(T.DynamicDrawUsage);
   this.root.add(this.deck);
   this.glowMat=new T.MeshBasicMaterial({color:0xffffff,toneMapped:false,fog:false});
   this.rim=new T.InstancedMesh(new T.BoxGeometry(.62,.13,.1),this.glowMat,72);this.rim.frustumCulled=false;this.root.add(this.rim);
   // Load-bearing hull and hydraulic columns below the deck.
   this.hullMat=new T.MeshStandardMaterial({roughness:.5,metalness:.35});
   this.hull=new T.Mesh(merge([
     new T.CylinderGeometry(6.6,3.1,2.6,16).toNonIndexed().translate(0,-2.5,0),
     new T.CylinderGeometry(2.5,2.9,16,12).toNonIndexed().translate(0,-11.6,0),
     new T.CylinderGeometry(3.3,3.3,.7,12).toNonIndexed().translate(0,-5.6,0),
     new T.CylinderGeometry(3.5,3.5,.7,12).toNonIndexed().translate(0,-9.6,0)]),this.hullMat);
   this.root.add(this.hull);
   // Brick towers all the way round give the orbiting camera real parallax.
   this.towers=[];
   for(let k=0;k<17;k++){
     const a=k/17*TAU+hash(k)*.22,r=18+hash(k+40)*15,h=3+floor(hash(k+80)*7);
     for(let l=0;l<h;l++)this.towers.push({k,l,x:cos(a)*r,z:sin(a)*r,y:-6.5+hash(k+9)*5+l*1.55,w:2.1+hash(k+61)*1.5-l*.1,rot:a+hash(k*31+l)*.35,trim:l===h-1||l%4===2})
   }
   const block=merge([new T.BoxGeometry(1,1,1).toNonIndexed(),...[[-.25,-.25],[.25,-.25],[-.25,.25],[.25,.25]].map(([x,z])=>new T.CylinderGeometry(.14,.14,.14,8).toNonIndexed().translate(x,.56,z))]);
   this.city=new T.InstancedMesh(block,new T.MeshStandardMaterial({roughness:.55,metalness:.08}),this.towers.length);
   this.city.frustumCulled=false;this.root.add(this.city);
   this.obj=new T.Object3D();this.tint=new T.Color();this.zone=-1;this.build=null;
 }
 skin(zone){
   if(zone===this.zone)return;this.zone=zone;
   const [base,check,trim,mark,hull,,tower,cap]=skins[zone],c=this.tint;
   this.tiles.forEach((t,k)=>{
     let col=(t.i+t.j)&1?base:check;
     if(t.r>radius-1.15)col=trim;
     else if(t.r<1.45)col=mark;
     else if(abs(t.r-4.75)<.46)col=zone===1?trim:mark;
     else if(zone===1&&abs(t.z)<.5&&t.r>5)col=trim;
     else if(zone===2&&(abs(t.x)<.5||abs(t.z)<.5))col=trim;
     else if(zone===3&&t.a>.86)col=trim;
     c.setHex(col).multiplyScalar(.9+.17*t.a);this.deck.setColorAt(k,c)
   });
   this.towers.forEach((t,k)=>{c.setHex(t.trim?cap:tower).multiplyScalar((zone===0||zone===1?.62:.72)+.2*hash(k));this.city.setColorAt(k,c)});
   this.deck.instanceColor.needsUpdate=this.city.instanceColor.needsUpdate=true;
   this.hullMat.color.setHex(hull);this.still=false
 }
 // Rebuild the deck out of the blast: each tile flies from the burst point.
 assemble(from,delay=0){this.build={from:from.clone(),t:-delay};this.still=false}
 update(dt,terrain,time){
   const o=this.obj,k=terrain.scale||1,b=this.build;
   if(b)b.t+=dt;
   this.hull.scale.setScalar(k);this.hull.position.y=terrain.localHeight(0)*k*.35;
   for(let n=0;n<this.tiles.length;n++){
     const t=this.tiles[n],y=terrain.localHeight(t.x);
     o.position.set(t.x*k,(y-.06)*k,t.z*k);o.rotation.set(0,0,0);o.scale.setScalar(k);
     if(b){
       const wait=t.r*.062+t.a*.16,q=clamp((b.t-wait)/.74),e=1-(1-q)**3,f=1-e;
       if(q<1){
         const swirl=f*2.6,x=o.position.x,z=o.position.z;
         o.position.x=mix(b.from.x,x*cos(swirl)-z*sin(swirl),e);
         o.position.z=mix(b.from.z,x*sin(swirl)+z*cos(swirl),e);
         o.position.y=mix(b.from.y,o.position.y,e)+sin(q*PI)*(2+t.a*5);
         o.rotation.set(f*(5+t.a*9),f*7*(t.a-.5),f*(8*t.a));
         o.scale.multiplyScalar(max(.001,min(1,q*2.3)*(1+.35*sin(q*PI))))
       }else if(b.t-wait<1.02)o.position.y-=.13*sin((b.t-wait-.74)/.28*PI)
     }
     o.updateMatrix();this.deck.setMatrixAt(n,o.matrix)
   }
   if(b&&b.t>1.9)this.build=null;
   this.deck.instanceMatrix.needsUpdate=true;
   const c=this.tint.setHex(skins[this.zone][5]),grown=b?ease(b.t,.7,1.3):1;
   this.glowMat.color.copy(c).multiplyScalar(1.05+.3*sin(time*2.6));
   for(let n=0;n<72;n++){
     const a=n/72*TAU,x=cos(a)*(radius+.13),z=sin(a)*(radius+.13);
     o.position.set(x*k,(terrain.localHeight(x)-.3)*k,z*k);o.rotation.set(0,-a+PI/2,0);o.scale.setScalar(max(.001,k*grown));
     o.updateMatrix();this.rim.setMatrixAt(n,o.matrix)
   }
   this.rim.instanceMatrix.needsUpdate=true;
   const eye=this.stage.camera.position,look=this.stage.look||eye,ex=eye.x-look.x,ez=eye.z-look.z,el=hypot(ex,ez)||1;
   {
     this.towers.forEach((t,n)=>{
       // Towers on the camera's side of the ring sink out of the shot.
       const along=((t.x-look.x)*ex+(t.z-look.z)*ez)/el,side=abs((t.x-look.x)*ez-(t.z-look.z)*ex)/el;
       const hide=this.stage.tour?0:along>2&&side<11?1:0;t.sink=mix(t.sink||0,hide,b?1:1-exp(-dt*7));
       const q=(1-t.sink)*(b?ease(b.t,.15+t.l*.09+(t.k%5)*.05,.75+t.l*.09+(t.k%5)*.05):1);
       o.position.set(t.x,t.y-(1-q)*14,t.z);o.rotation.set(0,t.rot+(1-q)*3,0);o.scale.set(max(.001,t.w*q),1.5,max(.001,t.w*q));
       o.updateMatrix();this.city.setMatrixAt(n,o.matrix)
     });
     this.city.instanceMatrix.needsUpdate=true;this.still=!b
   }
 }
}
host.BrickRing=Ring;

/* The location plate wraps seamlessly: alternate copies are mirrored. */
host.drawPanorama=function(s,c,t){
 const w=c.canvas.width,h=c.canvas.height,i=s.zone,sky=host.venues[i]?.sky,d=s.camera.getWorldDirection(new V());
 const yaw=Math.atan2(d.x,-d.z),el=Math.asin(clamp(d.y,-1,1));
 const H=max(h*1.5,w*.5625*1.06),W=H*16/9,turn=W*4/TAU;
 c.save();c.globalAlpha=1;c.globalCompositeOperation='source-over';c.fillStyle='#05081a';c.fillRect(0,0,w,h);
 const Y=clamp(-.16*H+(el+.05)*h*.95,h-H,0),start=w/2-yaw*turn-W/2;
 const first=floor(-start/W);
 if(sky)for(let n=first;n<=first+2;n++){
   const x=start+n*W;if(x>w||x+W<0)continue;
   if(n&1){c.save();c.translate(x+W,0);c.scale(-1,1);c.drawImage(sky,0,Y,W+1,H);c.restore()}
   else c.drawImage(sky,x,Y,W+1,H)
 }
 const veil=c.createLinearGradient(0,0,0,h),tone=['6,10,38','30,9,7','6,14,44','8,38,44','9,30,68'][i];
 veil.addColorStop(0,'rgba('+tone+',.16)');veil.addColorStop(.5,'rgba('+tone+',.3)');veil.addColorStop(1,'rgba('+tone+',.72)');
 c.fillStyle=veil;c.fillRect(0,0,w,h);
 c.globalCompositeOperation='lighter';
 const col=['#8fd4ff','#ff9a3a','#d9e6ff','#d8fff4','#ffffff'][i];
 for(let n=0;n<54;n++){
   const up=i===1?-1:1,x=((hash(n)+yaw*-.64+.02*sin(t*.5+n)+(i===4?t*.12:0))%1+1)%1,y=((hash(n+70)+up*t*(.03+.05*hash(n+5)))%1+1)%1;
   c.globalAlpha=.2+.5*hash(n+3)*(.6+.4*sin(t*2+n));c.fillStyle=col;
   const r=h*(.0012+.0024*hash(n+12));c.fillRect(x*w,y*h,r,r*(i===3?3:1))
 }
 c.restore()
};
// Without WebGL, paint the same tiles as shaded quads behind the fighters.
host.cpuStadium=function(s,c,battle){
 if(s.inMenu){host.drawSky(s,c,s.time,battle);return}
 host.drawPanorama(s,c,s.time);
 const k=battle.terrain.scale,[base,check,trim,mark]=skins[s.zone],m=s.camera.matrixWorldInverse.elements,list=[];
 const css=v=>'#'+v.toString(16).padStart(6,'0');
 for(const t of (s.flatTiles||(s.flatTiles=tilesOnly()))){
   const x=t.x*k,z=t.z*k,y=battle.terrain.height(x),d=-(m[2]*x+m[6]*y+m[10]*z+m[14]);
   if(d>.6)list.push([d,x,y,z,t])
 }
 list.sort((a,b)=>b[0]-a[0]);const q=pitch*.49*k;
 for(const [,x,y,z,t] of list){
   c.beginPath();for(const [a,b] of [[-q,-q],[q,-q],[q,q],[-q,q]])c.lineTo(...s.projectWorld(x+a,y,z+b));
   c.closePath();c.fillStyle=css(t.r>radius-1.15?trim:t.r<1.45?mark:(t.i+t.j)&1?base:check);c.fill()
 }
};
function tilesOnly(){const a=[],n=Math.ceil(radius/pitch);for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++){const x=i*pitch,z=j*pitch,r=hypot(x,z);if(r<radius)a.push({x,z,r,i,j})}return a}

/* Arena cam: a full orbit of the live deck. */
host.venueCamera=function(s,battle,t,p,mx=0,my=0){
 const cam=s.camera,asp=s.width/s.height,a=p*.24+mx*PI,dist=(asp<1?31:22)-my*6,el=.33+my*.24;
 s.inMenu=false;s.tour=true;s.duel.visible=false;s.skyTime=-1;
 cam.fov=44;cam.aspect=asp;cam.position.set(sin(a)*cos(el)*dist,2.4+sin(el)*dist,cos(a)*cos(el)*dist);
 cam.lookAt(0,1,0);cam.updateProjectionMatrix();cam.updateMatrixWorld();s.unit=s.height/(2*Math.tan(cam.fov*PI/360)*dist);
 if(s.r){
   s.ring.root.visible=true;s.ring.skin(s.zone);s.ring.update(1/60,battle.terrain,t);
   const key=s.lamp.userData.key,sc=key.shadow.camera;key.target.position.set(0,0,0);key.position.set(-6.6,14,8.5);
   sc.left=sc.bottom=-3;sc.right=sc.top=3;sc.updateProjectionMatrix();
   host.drawPanorama(s,s.skyCtx,t);s.r.render(s.scene,cam)
 }else host.cpuStadium(s,s.bg,battle)
};

/* Contact response for the deck: loose studs jump, camera recoils. */
host.deckImpact=function(s,fight,b,info){
 if(s.inMenu||!s.waves)return;
 const f=info.force,x=info.x,z=info.z||0,k=fight.terrain.scale||1;
 s.waves.push({x:x/k,f,kind:info.kind,dir:s.screenSide(x,z)||1,t:0,time:fight.terrain.time,age:0,contact:info.contact,loose:[]});
 if(s.waves.length>10)s.waves.shift();
 if(!info.contact)return;
 // Anything already on the floor is thrown again by the shock.
 for(const p of [...s.parts,...s.ejected,...s.fragments]){
   const q=p.mesh?p.mesh.position:p,dx=q.x-x,dz=q.z-z,d=hypot(dx,dz);
   if(d>k*(1.6+f*4)||q.y>fight.terrain.height(q.x)+.8*k||p.vy>1.5)continue;
   const j=(1-d/(k*(1.6+f*4)))*(1.5+5.5*f);
   p.vy=max(p.vy,j*(.6+.5*rnd()));p.vx+=dx/(d||1)*j*.6;p.vz+=dz/(d||1)*j*.6;p.rest=0;p.sleep=false;
   if(p.w){p.w.x+=(rnd()-.5)*9*f;p.w.z+=(rnd()-.5)*9*f}else p.spin+=(rnd()-.5)*12
 }
 if(f>.4){
   const pal=skins[s.zone],n=Math.round(f*11);
   for(let i=0;i<n;i++){
     const a=rnd()*TAU,r=k*(.4+rnd()*1.1);
     s.parts.push({x:x+cos(a)*r,z:z+sin(a)*r,y:fight.terrain.height(x+cos(a)*r)+.12,rx:0,ry:rnd()*6,rz:0,spin:rnd()*22-11,
       vx:cos(a)*(1.5+rnd()*4)*f,vz:sin(a)*(1.5+rnd()*4)*f,vy:(3+rnd()*6)*(.4+f*.6),size:(.45+.3*rnd())*k*(info.kind==='finish'?.34:1),life:2+rnd()*1.6,color:pal[rnd()<.5?2:rnd()<.5?0:3]})
   }
 }
};

/* One rigid brick. Linear and angular momentum are integrated separately and
   the lowest corner takes an impulse with friction, so edges trip, tumble and
   finally lie flat on a real face. */
const r0=new V(),n0=new V(),q0=new T.Quaternion(),q1=new T.Quaternion(),up=new V(0,1,0),a0=new V();
host.rigidStep=function(p,dt,floorAt,bodies){
 const o=p.mesh,v=o.position;p.age=(p.age||0)+dt;
 if(p.sleep){
   const y=floorAt(v.x,v.z)+p.flat;
   if(y<-50){p.sleep=false}else{
     if(y<v.y-.02){p.sleep=false;p.vy=0}else{p.vy=0;v.y=y}
     if(p.sleep){for(const b of bodies)if(hypot(v.x-b.x,v.z-b.z)<b.r*.8&&b.speed>1.5){p.sleep=false;p.vx=b.vx*.8+(rnd()-.5)*2;p.vz=b.vz*.8+(rnd()-.5)*2;p.vy=1.6+rnd()*2;p.w.set(rnd()*12-6,rnd()*6-3,rnd()*12-6);p.rest=0;break}}
     if(p.sleep)return
   }
 }
 const steps=max(1,Math.ceil(dt*120)),h=dt/steps,e=.36,mu=.46;
 const hx=p.half.x*p.scale.x,hy=p.half.y*p.scale.y,hz=p.half.z*p.scale.z,inert=(hx*hx+hy*hy+hz*hz)*.4+1e-5;
 for(let k=0;k<steps;k++){
   p.vy-=24*h;const drag=exp(-.22*h);p.vx*=drag;p.vz*=drag;
   v.x+=p.vx*h;v.y+=p.vy*h;v.z+=p.vz*h;
   const rate=p.w.length();
   if(rate>.001){q0.setFromAxisAngle(a0.copy(p.w).multiplyScalar(1/rate),rate*h);o.quaternion.premultiply(q0).normalize()}
   const reach=hypot(hx,hy,hz),ground=floorAt(v.x,v.z);
   if(ground>-50&&v.y-reach<ground&&v.y>ground-1.2){
     // Support corner: the vertex deepest along gravity.
     n0.copy(up).applyQuaternion(q1.copy(o.quaternion).invert());
     r0.set(n0.x>0?-hx:hx,n0.y>0?-hy:hy,n0.z>0?-hz:hz).applyQuaternion(o.quaternion);
     const depth=ground-(v.y+r0.y);
     if(depth>0){
       v.y+=depth;
       const w=p.w,cx=p.vx+w.y*r0.z-w.z*r0.y,cy=p.vy+w.z*r0.x-w.x*r0.z,cz=p.vz+w.x*r0.y-w.y*r0.x;
       if(cy<0){
         const arm=(r0.x*r0.x+r0.z*r0.z)/inert,j=-(1+(cy<-1.3?e:0))*cy/(1+arm);
         const slip=hypot(cx,cz)||1,grip=min(mu*j,slip/(1+(r0.y*r0.y)/inert)),fx=-cx/slip*grip,fz=-cz/slip*grip;
         p.vx+=fx;p.vy+=j;p.vz+=fz;
         w.x+=(r0.y*fz-r0.z*j)/inert;w.y+=(r0.z*fx-r0.x*fz)/inert;w.z+=(r0.x*j-r0.y*fx)/inert;
         const m=w.length();if(m>34)w.multiplyScalar(34/m)
       }
       w.multiplyScalar(exp(-2.6*h));p.vx*=exp(-1.1*h);p.vz*=exp(-1.1*h);
       if(hypot(p.vx,p.vy,p.vz)<.95&&w.length()<4.5)p.rest=(p.rest||0)+h;else p.rest=max(0,(p.rest||0)-h*.5);
       if(p.rest>.12){
         // Ease onto the nearest face, then sleep until something hits it.
         const c=[abs(n0.x),abs(n0.y),abs(n0.z)],i=c[0]>c[1]&&c[0]>c[2]?0:c[1]>c[2]?1:2;
         a0.set(0,0,0).setComponent(i,Math.sign(n0.getComponent(i))||1).applyQuaternion(o.quaternion);
         q0.setFromUnitVectors(a0,up);q1.identity().slerp(q0,clamp(h*13));o.quaternion.premultiply(q1);w.multiplyScalar(.9);
         if(p.rest>.55){p.sleep=true;p.flat=[hx,hy,hz][i]}
       }
     }
   }
   if(p.age>.34)for(const b of bodies){
     const dx=v.x-b.x,dz=v.z-b.z,d=hypot(dx,dz);
     if(d<b.r&&d>.001&&v.y>b.y&&v.y<b.y+b.h){
       const nx=dx/d,nz=dz/d,in0=(p.vx-b.vx)*nx+(p.vz-b.vz)*nz;
       v.x=b.x+nx*b.r;v.z=b.z+nz*b.r;
       if(in0<0){p.vx-=1.4*in0*nx;p.vz-=1.4*in0*nz;p.w.y+=(rnd()-.5)*6}
     }
   }
 }
};

/* Arena morph: the outgoing picture shatters into studded bricks that flip and
   blow out from the last brick, while the next arena builds itself beneath. */
host.BrickStorm=class{
 constructor(stage,x,y){
   const w=stage.width,h=stage.height,k=min(1,1100/max(w,h));
   this.img=document.createElement('canvas');this.img.width=Math.round(w*k);this.img.height=Math.round(h*k);
   const c=this.img.getContext('2d');c.fillStyle='#05081a';c.fillRect(0,0,w,h);
   // Draw the closing frame again so its pixels are still there to copy.
   if(stage.r)stage.r.render(stage.scene,stage.camera);
   if(stage.sky)c.drawImage(stage.sky,0,0,this.img.width,this.img.height);
   c.drawImage(stage.world,0,0,this.img.width,this.img.height);c.drawImage(stage.top,0,0,this.img.width,this.img.height);
   this.x=x/w;this.y=y/h;this.t=0;this.life=1.75;
   const cols=w>h?22:11,rows=Math.round(cols*h/w*1.9);this.cols=cols;this.rows=rows;this.cells=[];
   const asp=w/h,far=max(hypot(this.x*asp,this.y),hypot((1-this.x)*asp,this.y),hypot(this.x*asp,1-this.y),hypot((1-this.x)*asp,1-this.y));
   for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
     const u=(i+.5)/cols,v=(j+.5)/rows,dx=(u-this.x)*asp,dy=v-this.y,d=hypot(dx,dy);
     this.cells.push({i,j,u,v,a:Math.atan2(dy,dx),d:d/far,n:hash(i*13+j*57)})
   }
   this.cells.sort((a,b)=>b.d-a.d)
 }
 draw(c,w,h,dt){
   this.t+=dt;const t=this.t,cw=w/this.cols,ch=h/this.rows,iw=this.img.width/this.cols,ih=this.img.height/this.rows;
   c.save();
   for(const p of this.cells){
     const q=(t-.03-p.d*.62-p.n*.05)/.72;
     if(q>=1)continue;
     const sx=p.i*iw,sy=p.j*ih;
     if(q<=0){c.globalAlpha=1;c.drawImage(this.img,sx,sy,iw,ih,p.i*cw-.5,p.j*ch-.5,cw+1,ch+1);continue}
     const go=q*q*(.35+.65*q),fly=go*h*(.55+.7*p.n),x=p.u*w+cos(p.a)*fly,y=p.v*h+sin(p.a)*fly-sin(q*PI)*h*.05;
     const grow=(1+.55*sin(q*PI))*(1-ease(q,.62,1)),flip=cos(q*PI*(1.5+p.n*1.4)),lit=ease(q,0,.12)*(1-ease(q,.1,.62));
     c.save();c.globalAlpha=1;c.translate(x,y);c.rotate((p.n-.5)*q*3.4);c.scale(grow*(abs(flip)*.94+.06),grow);
     if(flip>0)c.drawImage(this.img,sx,sy,iw,ih,-cw/2,-ch/2,cw,ch);
     else{c.fillStyle=p.n>.66?'#ffcf24':p.n>.33?'#ff3d7f':'#2fb7ff';c.fillRect(-cw/2,-ch/2,cw,ch)}
     c.fillStyle='rgba(0,0,0,.34)';c.fillRect(-cw/2,ch*.36,cw,ch*.14);c.fillStyle='rgba(255,255,255,.34)';c.fillRect(-cw/2,-ch/2,cw,ch*.07);
     for(const s of [-.25,.25]){
       c.fillStyle='rgba(0,0,0,.28)';c.beginPath();c.arc(s*cw,ch*.05,ch*.235,0,TAU);c.fill();
       c.fillStyle='rgba(255,255,255,.26)';c.beginPath();c.arc(s*cw,-ch*.02,ch*.2,0,TAU);c.fill()
     }
     if(lit>.02){c.globalCompositeOperation='lighter';c.globalAlpha=lit;c.fillStyle='#ffdf7a';c.fillRect(-cw/2,-ch/2,cw,ch)}
     c.restore()
   }
   // White-hot center and the ring of light riding the break-up front.
   c.globalCompositeOperation='lighter';const X=this.x*w,Y=this.y*h,m=max(w,h);
   const g=(r,stops,al)=>{if(al<=.01)return;const G=c.createRadialGradient(X,Y,0,X,Y,r);for(const [a,b] of stops)G.addColorStop(a,b);c.globalAlpha=al;c.fillStyle=G;c.fillRect(0,0,w,h)};
   g(m*(.2+t*1.1),[[0,'#ffffff'],[.3,'#ffe9a0'],[.62,'#ff8a2a66'],[1,'#ff5a0000']],clamp(1-t*1.9));
   const R=m*(.05+t*1.35);g(R,[[0,'#00000000'],[.72,'#00000000'],[.87,'#59d8ff66'],[.94,'#ffffffcc'],[1,'#ffb02000']],clamp(1.15-t));
   if(t<.09){c.globalAlpha=1-t/.09;c.fillStyle='#fff';c.fillRect(0,0,w,h)}
   c.restore();return t<this.life
 }
};
})(THREE,window);
