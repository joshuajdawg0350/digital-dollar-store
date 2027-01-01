/* Individual, keyed parts on the same rig used by the arena. */
(function(T){
'use strict';
const {PI,sin,cos,abs,max,min,exp}=Math, V=T.Vector3, Q=T.Quaternion,TAU=PI*2;
const clamp=x=>min(1,max(0,x)),ease=x=>clamp(x)**2*(3-2*clamp(x));
const colors=window.BrickRoster.map(r=>r[5]);
const view=Stage.prototype;
view.exitAssembly=function(){
 if(!this.bench)return;
 this.scene.remove(this.bench.model.root);
 this.bench.model.material.dispose();
 this.scene.fog=this.bench.fog;
 if(this.r){
   const key=this.lamp.userData.key;
   key.target.position.set(0,0,0);key.position.set(-4.4,7.6,5.7);
   key.castShadow=true;this.r.shadowMap.enabled=true
 }
 this.bench=null;this.bots.forEach(bot=>bot.root.visible=true);this.crumbs.visible=true;
 this.lamp.intensity=0;this.skyTime=-1;
};
view.fitAssembly=function(w){
 if(this.bench?.id===w.id){w.setTotal(this.bench.steps.length);return}
 this.exitAssembly();this.clear();
 const model=buildBot(w.id),b=new Battle(1,()=>{},true,[w.id,0],this.zone).bots[0];
 b.ground=b.x=b.y=0;b.size=1;
 model.splitFrame();
 if(this.r){
   const key=this.lamp.userData.key;
   key.target.position.set(0,2.6,0);key.position.set(-4.4,10.2,5.7);key.castShadow=true;
   this.r.shadowMap.enabled=true;
   const sc=key.shadow.camera;sc.left=sc.bottom=-4.8;sc.right=sc.top=4.8;
   sc.far=21;sc.updateProjectionMatrix();key.shadow.normalBias=.012;key.shadow.bias=-.00015;
   model.root.traverse(m=>{if(m.isMesh)m.receiveShadow=m.castShadow=true})
 }
 this.poseForBuild(model,b);
 model.root.rotation.set(0,0,0);model.root.position.set(0,0,0);
 model.head.rotation.set(-.026,.02,0);model.body.rotation.set(.044,0,0);
 // The hands clear the chest and expose the two piston assemblies.
 for(const [i,a] of model.arms.entries()){
   const d=i?1:-1;
   a.upper.rotation.set(i?-.33:.09,d*.122,d*.22);
   a.lower.rotation.set(i?-1.44:-.90,-d*.091,0);
   a.fist.rotation.set(.024,d*.015,-d*.034);
   const leg=model.legs[i];
   leg.upper.rotation.set(i?-.214:.02,.085*d,.154*d);
   leg.lower.rotation.set(.25,0,0);
   leg.foot.rotation.set(-leg.upper.rotation.x-.25,d*.05,-d*.154);
 }
 model.material.userData.wear=.18;
 model.root.updateMatrixWorld(true);
 const steps=[];
 for(const q of model.pieces){
   const bone=q.parent,center=q.center.clone().applyMatrix4(bone.matrixWorld);
   const foot=model.legs.find(l=>l.foot===bone),shin=model.legs.find(l=>l.lower===bone);
   const leg=model.legs.find(l=>l.upper===bone),upper=model.arms.find(l=>l.upper===bone);
   const arm=model.arms.find(l=>l.lower===bone),hand=model.arms.find(l=>l.fist===bone);
   const section=foot?0:shin?1:leg?2:bone===model.body?3:upper?4:arm?5:hand?6:7;
   const core=Number(!!q.rank);
   const order=section*50+core*10+(section>=4&&section<=6?-center.y:center.y)*2+abs(center.x)*.13+center.z*.17;
   const space=bone.getWorldQuaternion(new Q()).invert(),scale=bone.getWorldScale(new V());
   const d=center.x<0?-1:1,i=steps.length;
   const offset=new V(d*(2.1+abs(sin(i*15))*.7),1.29+1.4*cos(i*49.12),1+sin(i*3)*1.06);
   const spread=new V(center.x*.19, (center.y-2.43)*.154,center.z*.17);
   // Pull cowlings, studs, gaskets, caps and pins in the direction of their mounts.
   const depth=q.center.z;
   spread.x+=d*((arm||upper||hand)?.25:.06)+(core&&abs(depth)<.4?d*.24:0);
   spread.z+=(depth>.16?.43:depth<-.16?-.43:0)*(core?1.35:1);
   spread.y+=Math.sign(q.center.y)*min(.27,abs(q.center.y)*.21);
   if(section===7)spread.y+=.19;
   if(section===3)spread.z+=center.z*.29;
   offset.applyQuaternion(space).divide(scale);spread.applyQuaternion(space).divide(scale);
   const axis=new V(sin(i*13.53),1,cos(i*9.87)).normalize();
   steps.push({q,order,spread,offset,axis,center,id:i,at:-1});
 }
 steps.sort((a,b)=>a.order-b.order);
 w.setTotal(steps.length);
 this.bench={model,steps,id:w.id,previous:0,time:0,explode:0,lastClick:0,fog:this.scene.fog};
 this.scene.fog=null;
 this.square();if(this.ring)this.ring.root.visible=false;this.bots.forEach(bot=>bot.root.visible=false);this.crumbs.visible=false;this.scene.add(model.root)
};
function ring(c,x,y,rx,ry,color,width,start=0,end=TAU){
 c.beginPath();c.ellipse(x,y,rx,ry,0,start,end);c.strokeStyle=color;c.lineWidth=width;c.stroke()
}
function halo(c,x,y,rx,ry,col){
 c.save();c.translate(x,y);c.scale(rx,ry);
 let g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');
 c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
}
function booth(s,c,w){
 const {width:W,height:H,unit:u}=s,a=colors[w.id],bench=s.bench,t=bench.time;
 const [x,y]=s.project(0,0),mid=s.project(0,2.61)[1];
 let top=c.createLinearGradient(0,0,0,H);top.addColorStop(0,'#030710');top.addColorStop(.49,'#132439');top.addColorStop(.73,'#0e1b2a');top.addColorStop(1,'#01040e');
 c.fillStyle=top;c.fillRect(0,0,W,H);
 const img=venues[s.zone]?.sky;
 if(img){
   if(!bench.bg){let b=document.createElement('canvas');b.width=92;b.height=52;b.getContext('2d').drawImage(img,0,0,b.width,b.height);bench.bg=b}
   c.save();c.globalAlpha=.18;c.imageSmoothingEnabled=true;
   const m=max(W/92,H/52);c.drawImage(bench.bg,(W-m*92)/2,(H-m*52)/2,92*m,52*m);c.restore()
 }
 halo(c,x,mid,4.6*u,4.4*u,a+'29');halo(c,x-u,mid-2.4*u,u*3.7,u*4.5,'#d5eeff24');
 c.save();c.globalCompositeOperation='lighter';
 for(let i=0;i<42;i++){
  const r=.3+i%4*.32,f=(i*.381966+.008*t*(1+i%4))%1;
  c.fillStyle=i%4?'#c0ebff59':a+'ad';c.fillRect(W*((i*.723+sin(t*.2+i)*.025+1)%1),H*(1-f),r*W/1250,r*W/1250)
 }
 c.restore();
 const rx=u*(3.32+.79*bench.explode),ry=rx*.186;
 let g=c.createLinearGradient(0,y-ry,0,y+ry);
 g.addColorStop(0,'#233851');g.addColorStop(.53,'#0b101e');g.addColorStop(1,'#24334c');
 c.fillStyle=g;c.beginPath();c.ellipse(x,y,rx,ry,0,0,2*PI);c.fill();
 ring(c,x,y,rx,ry,'#50627a',max(1,u*.018));ring(c,x,y,rx*.949,ry*.949,'#030917',u*.042);
 for(let j=0;j<12;j++){
  const q=j*PI/6;
  ring(c,x,y,rx*.936,ry*.936,j%3?'#bbcce55c':a,max(1,u*.012),q+.021,q+.49)
 }
 halo(c,x,y,rx*.89,ry*.81,'#01040bfe');
 for(const p of [-.84,.84]){
   let [a,b]=s.project(p*cos(w.yaw),0,-p*sin(w.yaw));halo(c,a,b,u*1.19,u*.24,'#000000ff')
 }
}
// Locate actual luminous faces once per model. A lamp stays with its owning
// brick as the workshop moves it or the armour breaks away in a fight.
const emitters=new WeakMap(),glows=new Map(),point=new V(),axis=new V(),ray=new V();
function sources(model){
 if(emitters.has(model))return emitters.get(model);
 const list=[];
 for(const part of model.pieces){
   if(!part.batch.cuts.some(c=>c.emission>.48))continue;
   const attr=part.geom.attributes,l=attr.lamp.array,p=attr.position.array;
   for(let i=0;i<l.length;){
     const start=i,power=l[i++];
     while(i<l.length&&l[i]===power)i++;
     if(power<=.48)continue;
     const box=new T.Box3().setFromArray(p.subarray(start*3,i*3));
     const pos=box.getCenter(new V()),extent=box.getSize(new V()).toArray();
     const flat=extent.indexOf(min(...extent)),long=extent.indexOf(max(...extent));
     const sign=flat===1?-1:flat===0&&pos.x<0?-1:1;
     pos.setComponent(flat,pos.getComponent(flat)+sign*extent[flat]*.5);
     const width=extent[long],height=extent[3-long-flat]||width;
     list.push({part,power,pos,normal:flat*4,sign,axis:long*4,width,height})
   }
 }
 emitters.set(model,list);return list
}
function spread(tint){
 if(glows.has(tint))return glows.get(tint);
 const img=document.createElement('canvas');img.width=img.height=96;
 const c=img.getContext('2d'),g=c.createRadialGradient(48,48,0,48,48,48);
 // A bright shoulder and a much broader, weaker optical scattering tail.
 for(const [r,a] of [[0,'ff'],[.11,'cc'],[.24,'72'],[.45,'30'],[.74,'0c'],[1,'00']])g.addColorStop(r,tint+a);
 c.fillStyle=g;c.fillRect(0,0,96,96);glows.set(tint,img);return img
}
function blocked(model,position,dir){
 const joints=model.material.userData.joints;if(!joints)return false;
 for(const j of joints){
   const x=j.x-position.x,y=j.y-position.y,z=j.z-position.z,d=x*dir.x+y*dir.y+z*dir.z;
   if(d>j.w*.2&&x*x+y*y+z*z-d*d<.87*j.w*j.w)return true
 }
 return false
}
view.powerLight=function(m,id,sz=1){
 if(!m.root.visible||!colors[id])return;
 const c=this.ctx,cam=this.camera,depth=!this.r&&this.robotDepth;
 const stamp=spread(colors[id]),focal=this.height*.5*cam.projectionMatrix.elements[5];
 c.save();c.globalCompositeOperation='lighter';
 for(const l of sources(m)){
   const mesh=l.part.mesh||l.part.batch.frame;
   if(!mesh?.visible||!mesh.parent.visible)continue;
   const a=mesh.matrixWorld.elements;
   point.copy(l.pos).applyMatrix4(mesh.matrixWorld);
   ray.subVectors(cam.position,point).normalize();
   axis.fromArray(a,l.normal);
   const scale=axis.length(),face=l.sign*axis.dot(ray)/scale;
   if(face<.09)continue;
   const z=-axis.copy(point).applyMatrix4(cam.matrixWorldInverse).z;
   if(z<=cam.near||z>=cam.far)continue;
   const [x,y]=this.projectWorld(point.x,point.y,point.z);
   if(x<0||x>=this.width||y<0||y>=this.height)continue;
   // Reuse the existing CPU depth sample. WebGL uses posed joint blockers
   // rather than forcing a synchronous GPU pixel readback.
   if(depth){
     const inv=depth.depth[(x|0)+(y|0)*depth.w];
     if(!inv||1/inv<z-.145*scale)continue
   }else if(this.bench){
     if(!this.bench.explode&&this.bench.previous===this.bench.steps.length&&blocked(m,point,ray))continue
   }else if(this.bots.some(other=>blocked(other,point,ray)))continue;
   const u=focal*scale/z,k=clamp((face-.09)*1.55)*clamp(u*l.width*.31);
   if(k<.015)continue;
   axis.fromArray(a,l.axis).multiplyScalar(l.width*.5).add(point);
   const [tx,ty]=this.projectWorld(axis.x,axis.y,axis.z);
   const core=Math.hypot(tx-x,ty-y),bleed=(.136+.47*l.height+.18*l.width)*u;
   const w=core*1.42+bleed,h=.69*l.height*u+bleed;
   c.save();c.translate(x,y);c.rotate(Math.atan2(ty-y,tx-x));
   c.globalAlpha=min(.62,k*l.power*.41);
   c.drawImage(stamp,-w,-h,2*w,2*h);
   if(l.power>1&&core>2){
     c.globalAlpha=.23*k;c.drawImage(stamp,-w*1.5,-h*.27,3*w,.54*h)
   }
   c.restore()
 }
 c.restore()
};
view.assemble=function(dt,w,reduced=false){
 this.fitAssembly(w);
 const b=this.bench,m=b.model,cam=this.camera;
 b.time+=dt;
 // Hold the last full-resolution image once all moving parts have settled.
 const key=[w.count,w.yaw,w.zoom,w.panX,w.panY,+w.explode,this.width,this.height,!!this.r].join('/');
 if(key!==b.lastView||this.needsFrame){
   b.lastView=key;b.changed=b.time;this.needsFrame=false;
 }else if(!w.playing&&b.time-b.changed>1.05&&Math.abs(b.explode-Number(w.explode))<.0001)return;
 const n=w.count;
 if(n!==b.previous){
   const batch=Math.abs(n-b.previous);
   if(n>b.previous)for(let j=b.previous;j<n;j++)b.steps[j].at=reduced||batch>14?-1:b.time;
   if(n<b.previous)for(let j=n;j<b.previous;j++)b.steps[j].at=-1;
   if(n&&b.time-b.lastClick>.079&&window.fx){
     b.lastClick=b.time;window.fx.play(n===w.total?'ready':'snap',clamp((b.steps[n-1].center.x+2.5)*.2)-.5)
   }
   b.previous=n
 }
 b.explode+=(Number(w.explode)-b.explode)*(reduced?1:1-exp(-dt*10));
 const height=max(7.96,6.69/this.asp)*(1+.29*b.explode)/w.zoom;
 this.unit=this.height/height;
 cam.fov=26;cam.aspect=this.asp;
 const distance=height/(2*Math.tan(cam.fov*PI/360));
 const elevation=.147;
 cam.position.set(0,2.46+distance*sin(elevation),distance*cos(elevation));cam.lookAt(0,2.46,0);
 cam.updateProjectionMatrix();
 cam.projectionMatrix.elements[8]=-2*w.panX;
 cam.projectionMatrix.elements[9]=(this.asp>=1?-.065:-.13)+2*w.panY;
 cam.updateMatrixWorld(true);
 m.root.rotation.y=w.yaw;
 const light=this.lamp;light.intensity=0;
 for(let j=0;j<b.steps.length;j++){
   const st=b.steps[j],q=st.q,mesh=q.mesh;
   mesh.visible=j<n;
   if(!mesh.visible)continue;
   const age=st.at<0?1:(b.time-st.at)/.225;
   const r=(1-clamp(age))**2;
   const bounce=age<1?-.06*sin(PI*age)*sin(PI*age*2):0;
   mesh.quaternion.setFromAxisAngle(st.axis,r*1.59);
   const a=q.center;
   mesh.position.copy(a).applyQuaternion(mesh.quaternion).multiplyScalar(-1).add(a);
   mesh.position.addScaledVector(st.offset,r+bounce).addScaledVector(st.spread,b.explode);
 }
 m.root.updateMatrixWorld(true);
 const c=this.r?this.skyCtx:this.bg;
 c.save();c.scale(c.canvas.width/this.width,c.canvas.height/this.height);booth(this,c,w);c.restore();
 if(this.r){trackOccluders(m,1);this.r.render(this.scene,cam)}
 else{this.robotDepth=cpuDraw(this.off,[m],cam,this.zone,true);c.drawImage(this.off,0,0)}
 const fx=this.ctx;fx.clearRect(0,0,this.width,this.height);
 if(n)this.powerLight(m,w.id);
 if(reduced)return;
 fx.save();fx.globalCompositeOperation='lighter';
 for(let j=max(0,n-14);j<n;j++){
   const st=b.steps[j],age=b.time-st.at;
   if(st.at<0||age<.156||age>.353)continue;
   const v=st.q.center.clone().applyMatrix4(st.q.mesh.matrixWorld),[x,y]=this.projectWorld(v.x,v.y,v.z);
   const r=(age-.156)/.197;
   fx.globalAlpha=.44*(1-r)**2;
   halo(fx,x,y,this.unit*.37,this.unit*.36,colors[w.id]+'dc');halo(fx,x,y,this.unit*.22,this.unit*.06,'#ffffffe5')
 }
 fx.restore()
};
})(THREE);
