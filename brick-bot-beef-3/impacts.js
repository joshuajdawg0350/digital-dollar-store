// Impact and fracture in rig/world space. The duel owns damage. A split is
// still one armor brick, no matter how many pieces the renderer throws.
(function(T,host){
'use strict';
const {abs,max,min,sqrt,hypot,sin,cos,exp,PI}=Math;
const V=T.Vector3,Q=T.Quaternion,clamp=(x,lo,hi)=>min(hi,max(lo,x));
const up=new V(0,1,0),rank=p=>p.battleRank??p.rank;
const tri=new T.Triangle(),inverse=new T.Matrix4(),local=new V(),closest=new V(),world=new V();
const velScale={jab:6.4,kick:10,round:12.4,trip:7.6,sweep:9.2,smash:12.9,burst:16,grab:13.4,hazard:9.8,wall:8.4};
// Molded plates pop off their studs first. Only the highest loads fracture
// the plastic itself, and the nearest (most legible) plates stay whole.
const cutsPerBlow={smash:2,round:2,burst:3,hazard:1,grab:2,kick:1,sweep:1};
const parent=p=>p.mesh||p.parent;
// Nearest triangles in the few candidate plates, after solving the actual
// limb transforms for the simulation tick. Don't use last frame's pose.
function surface(candidates,anchor){
 let best=Infinity,at=anchor.clone(),face=null;
 for(const entry of candidates.slice(0,6)){
   const obj=parent(entry.p),g=entry.p.geom,points=g.attributes.position,idx=g.index?.array;
   local.copy(anchor).applyMatrix4(inverse.copy(obj.matrixWorld).invert());
   for(let i=0,n=idx?.length??points.count;i<n;i+=3){
     tri.a.fromBufferAttribute(points,idx?idx[i]:i);
     tri.b.fromBufferAttribute(points,idx?idx[i+1]:i+1);
     tri.c.fromBufferAttribute(points,idx?idx[i+2]:i+2);
     tri.closestPointToPoint(local,closest);
     world.copy(closest).applyMatrix4(obj.matrixWorld);
     const d=world.distanceToSquared(anchor);
     if(d<best){best=d;at.copy(world);face=entry.p}
   }
 }
 return {at,face}
}
function deckNormal(out,deck,p){
 if(!deck)return out.copy(up);
 const h=.055;
 return out.set(deck.height(p.x-h,p.z)-deck.height(p.x+h,p.z),2*h,
                deck.height(p.x,p.z-h)-deck.height(p.x,p.z+h)).normalize()
}
function solve(view,e,ko=false){
 const {a,b,move,landing,blocked,parry}=e,leg=legMoves[move],s=b.size;
 const impact=ko||landing||move==='grab'||move==='bounce',wall=move==='wall',pad=move==='hazard';
 const prior=b.hp+(e.loss||0),m=view.bots[b.side];
 const before={...b,hp:prior};
 poseBot(m,before,a,view.t,false);
 const dir=new V(b.x-a.x,0,b.z-a.z).normalize();
 if(!dir.lengthSq())dir.set(sin(a.yaw),0,cos(a.yaw));
 const side=new V(dir.z,0,-dir.x),swing=(a.arm?1:-1);
 const anchor=new V(b.x,b.y,b.z);
 if(impact||pad){
   anchor.y-=.05*s;
   if(pad&&e.source){anchor.x+=clamp(e.source.x-b.x,-s,s);anchor.z+=clamp(e.source.z-b.z,-s,s)}
 }else if(wall){
   dir.set(-b.x,0,-b.z).normalize();anchor.y+=2.1*s;anchor.addScaledVector(dir,-1.5*s)
 }else{
   const att=view.bots[a.side],i=a.arm===1?1:0;
   poseBot(att,a,before,view.t,false);
   const end=leg?att.legs[i].foot:att.arms[i].fist;
   const socket=new V().setFromMatrixPosition(end.matrixWorld);
   const delta=socket.sub(anchor);
   const target=leg?.low?.56:move==='round'?3.61:move==='kick'?2.48:2.98;
   // Probe the striking face of the extended glove or boot. Keep the
   // contact on the near side even if a lunge overtravels a tiny body.
   anchor.addScaledVector(dir,clamp(delta.dot(dir),-2*s,-.63*s));
   anchor.addScaledVector(side,clamp(delta.dot(side),-.96*s,.96*s));
   anchor.y+=clamp(delta.y,(target-.66)*s,(target+.65)*s)
 }
 const normal=dir.clone();
 if(impact)deckNormal(normal,b.terrain,anchor).negate();
 else if(pad)normal.set(b.kx,max(5,b.vy),b.kz).normalize();
 else if(leg?.low)normal.multiplyScalar(move==='trip'?-.5:.36).addScaledVector(side,swing*(move==='trip'?.7:1)).normalize();
 else if(move==='round')normal.addScaledVector(side,swing*.85).normalize();
 else if(move==='smash'){normal.y=a.move?.upper?.65:-.86;normal.normalize()}
 else if(move==='burst'){normal.y=.37;normal.normalize()}
 const moving=clamp(((a.vx||0)-(b.vx||0))*normal.x+((a.vz||0)-(b.vz||0))*normal.z,-4,9);
 let speed=ko?21:landing?9.6:velScale[move]||8;
 speed=(speed+moving*.42+min(4,abs(a.vy||0)*.21))*(blocked?.47:1)*(e.weight||1)*(a.move?.hyper?1.3:1);
 const entries=[];
 for(const p of m.parts){
   if(rank(p)>prior)continue;
   const pos=p.center.clone().applyMatrix4(p.mesh.matrixWorld);
   const r=p.geom.boundingSphere.radius*p.mesh.matrixWorld.getMaxScaleOnAxis();
   entries.push({p,pos,r,score:pos.distanceTo(anchor)-.56*r})
 }
 // The last blow also breaks the exposed chassis. No spare generic cubes.
 if(ko){
   const frame=m.pieces.filter(p=>!p.mesh).sort((x,y)=>y.c.volume-x.c.volume).slice(0,e.q?.id===10?85:63);
   for(const p of frame){
     const pos=p.center.clone().applyMatrix4(p.parent.matrixWorld);
     const r=p.geom.boundingSphere.radius*p.parent.matrixWorld.getMaxScaleOnAxis();
     entries.push({p,pos,r,score:pos.distanceTo(anchor)-.56*r})
   }
 }
 entries.sort((x,y)=>x.score-y.score);
 const {at,face}=surface(entries,anchor);
 const reach=move==='burst'?1.4:leg?.low?1.23:1;
 for(const f of entries){
   const off=f.pos.clone().sub(at),depth=off.dot(normal);
   const across=off.addScaledVector(normal,-depth).length();
   // Prefer adjacent tiles on the struck face, then carry a narrowing
   // part of the impulse into the next layer along its line of action.
   f.score=f.p===face?-10*s:hypot(across/reach,depth*(impact?1.18:.84))-.43*f.r;
   // Studs protrude from the casing. Favor them over recessed trim in
   // the same patch of armor, while always including the triangle struck.
   if(f.p.c.studs)f.score-=.34*s;
   if(leg?.low&&!impact)f.score+=max(0,f.pos.y-anchor.y-.65*s)*2.15
 }
 entries.sort((x,y)=>x.score-y.score);
 return {at,face,entries,normal,impact,speed,side,dir,m,s,b,ko,e,prior}
}
// The seed plate and bonded trim move together. Use a common material
// density, scaled by each piece's actual volume in the current rig pose.
function volume(p){
 if(p.solidVolume)return p.solidVolume;
 let total=0;
 for(const [from] of p.ranges){
   const cut=p.batch.cuts.find(q=>q.from===from);
   if(cut)total+=cut.volume*(cut.kind==='hub'?PI/4:1)
 }
 return p.solidVolume=total||p.c.volume
}
const tmpQ=new Q(),spinAxis=new V(),spinTurn=new Q(),arm=new V(),jv=new V();
function launch(view,c,entry,chunk,share,base,spin,relative,life){
 const p=entry.p,obj=parent(p),source=chunk||p;
 const o=view.freeShards.pop()||view.newShard(source.geom,c.m.debrisMat),g=o.mesh,mesh=o.brick;
 mesh.geometry=source.geom;mesh.material=c.m.debrisMat;mesh.visible=g.visible=true;
 mesh.position.copy(source.center).negate();g.position.copy(source.center).applyMatrix4(obj.matrixWorld);
 obj.getWorldQuaternion(g.quaternion);obj.getWorldScale(g.scale);o.scale.copy(g.scale);
 view.actors.add(g);
 if(!source.geom.boundingBox)source.geom.computeBoundingBox();
 const box=source.geom.boundingBox;
 o.half??=new V();box.getSize(o.half).multiply(g.scale).multiplyScalar(.5);
 o.bias??=new V();box.getCenter(o.bias).sub(source.center).multiply(g.scale);
 o.r=clamp(o.half.length()*.53,.016,.51);
 o.source=p;o.intact=!chunk;o.ko=c.ko;
 mesh.receiveShadow=true;mesh.castShadow=o.r>.11&&!c.ko;
 o.mass=share*max(1e-7,volume(p)*abs(g.scale.x*g.scale.y*g.scale.z));
 const {x,y,z}=o.half;
 // Inverse principal inertia per unit mass of the oriented box.
 o.invI??=new V();
 o.invI.set(3/max(.00001,y*y+z*z),3/max(.00001,x*x+z*z),3/max(.00001,x*x+y*y));
 o.spin.copy(spin);o.vel.copy(base);
 if(relative)o.vel.add(relative);
 o.life=life;o.drain=0;o.age=0;o.floor=null;o.floorTime=0;o.airTime=.1;o.bounces=0;
 view.shards.push(o)
}
function release(view,c,entry,i,split,flake=false){
 const {at,normal,e,impact,ko,s,speed}=c,{p,pos}=entry,obj=parent(p);
 const q=obj.getWorldQuaternion(new Q()),inv=q.clone().invert();
 const a=pos.clone().sub(at),distance=a.length()/s;
 const grain=sin(39.321*pos.x+72.857*pos.y+22.413*pos.z+i*2.41);
 const cross=new V().crossVectors(normal,abs(normal.y)>.84?c.dir:up).normalize();
 if(!cross.lengthSq())cross.set(1,0,0);
 const radial=a.clone().addScaledVector(normal,-a.dot(normal));
 if(radial.lengthSq()<.0003)radial.copy(cross).multiplyScalar(grain>0?1:-1);
 radial.normalize();
 // A compression split runs along the load. Oblique hits shed a shallow
 // edge chip. Load and contact offset determine the orientation of the cut.
 const plane=radial.clone().addScaledVector(cross,grain*.46).addScaledVector(normal,flake?-.69:.23*grain).normalize();
 const localPlane=plane.clone().applyQuaternion(inv).multiply(obj.getWorldScale(new V())).normalize();
 const halves=split&&host.BrickCut?.split(p.geom,localPlane,flake?.58:clamp(grain*.32+.04*distance,-.47,.47));
 // Stratify the outgoing impulse in the contact frame. The first plate
 // rebounds toward the striker. Deeper ones continue downrange, while
 // shear sends loose neighbors obliquely across and out of the hit plane.
 const massFactor=clamp((.069/max(.004,volume(p)))**.22,.7,1.48);
 const strength=(speed*1.23+1.3)*massFactor/(1+.14*distance);
 const phi=i*2.39996323+.31*grain,vel=new V();
 if(impact||e.move==='hazard'){
   const n=impact?normal.clone().negate():normal,tangent=c.dir.clone();
   tangent.addScaledVector(n,-n.dot(tangent)).normalize();
   const across=new V().crossVectors(n,tangent);
   vel.addScaledVector(tangent,.79*cos(phi)).addScaledVector(across,.79*sin(phi));
   vel.addScaledVector(radial,.26).addScaledVector(n,.63+.33*sin(i*1.75+grain))
 }else{
   const low=e.move==='sweep'||e.move==='trip';
   const lift=.6+.37*sin(i*1.75+grain*.8);
   vel.addScaledVector(normal,.29-.97*cos(phi)).addScaledVector(cross,.85*sin(phi));
   vel.addScaledVector(radial,.29).addScaledVector(up,lift);
   if(low)vel.y=clamp(vel.y,.22,.79);
 }
 vel.multiplyScalar(strength);
 // The boxes inherit the struck body's motion before their impulses.
 const carry=new V(c.b.vx||0,0,c.b.vz||0).clampLength(0,6);
 vel.clampLength(0,ko?25:21).add(carry);
 // J = m*deltaV. Divide the local moment by the principal moments of a
 // rectangular plate. The common mass cancels from this velocity form.
 const spin=new V();
 if(!p.geom.boundingBox)p.geom.computeBoundingBox();
 const dim=p.geom.boundingBox.getSize(new V()).multiply(obj.getWorldScale(new V()));
 arm.copy(at).sub(pos).clampLength(0,entry.r*.88).applyQuaternion(inv);
 jv.copy(vel).sub(carry).applyQuaternion(inv);spin.crossVectors(arm,jv);
 spin.x*=12/max(.005,dim.y**2+dim.z**2);spin.y*=12/max(.005,dim.x**2+dim.z**2);spin.z*=12/max(.005,dim.x**2+dim.y**2);
 spin.applyQuaternion(q).clampLength(0,24);
 const life=ko?4.9:flake?.57:1.9+.22*grain;
 if(!halves){
   if(!flake)launch(view,c,entry,null,1,vel,spin,null,life);
   return false
 }
 const fraction=halves[0].volume/(halves[0].volume+halves[1].volume);
 const sep=min(7,2.3+.32*speed);
 // Opposed impulses along the line of centers avoid adding a net couple.
 const axis=halves[0].center.clone().sub(halves[1].center).multiply(obj.getWorldScale(new V())).applyQuaternion(q).normalize();
 // Equal and opposite fracture impulses conserve the pair's linear momentum.
 for(const k of [0,1]){
   const share=k?1-fraction:fraction;
   if(flake&&k!==(fraction<.5?0:1))continue;
   const dv=axis.clone().multiplyScalar(sep*(k?-fraction:1-fraction));
   launch(view,c,entry,halves[k],share,vel,spin,dv,life)
 }
 return true
}
function breakAt(view,c){
 const {e,entries,m,ko,b}=c,loss=e.loss||0;
 m.debrisMat??=m.looseMaterial();
 if(!loss){
   // A parry/clean block transfers force to the guard without removing armor.
   // An intermediate finisher contact may throw a surface chip only.
   if(!e.blocked&&!e.parry&&entries.length&&c.speed>4)release(view,c,entries[0],0,true,true);
   return
 }
 const lost=ko?entries:entries.slice(0,loss);
 const kept=ko?[]:entries.slice(loss).filter(f=>rank(f.p)>b.hp);
 const first=view.shards.length;
 let cuts=ko?4:e.blocked?0:e.landing?1:cutsPerBlow[e.move]||0;
 for(let i=0;i<lost.length;i++){
   const f=lost[i],p=f.p;
   if(p.mesh){
     if(rank(p)<=b.hp){
       const spare=kept.pop();
       if(spare){const other=spare.p,old=rank(p);
       p.battleRank=rank(other);other.battleRank=old;other.mesh.visible=true}
     }
     p.mesh.visible=false
   }
   const crack=cuts>0&&i>=2&&i<16&&!p.c.studs&&p.c.volume>.018;
   if(release(view,c,f,i,crack))cuts--
 }
 // Calibrated game-space energy budget for the mass that broke free.
 // Include spin and fracture separation so splitting a brick cannot
 // multiply the energy transferred by one blow.
 let mass=0,twiceK=0;
 const carry=new V(b.vx||0,0,b.vz||0).clampLength(0,6);
 for(let i=first;i<view.shards.length;i++){
   const o=view.shards[i],inertia=o.invI;
   const {x,y,z}=jv.copy(o.spin).applyQuaternion(tmpQ.copy(o.mesh.quaternion).invert());
   mass+=o.mass;
   twiceK+=o.mass*(o.vel.distanceToSquared(carry)+x*x/inertia.x+y*y/inertia.y+z*z/inertia.z)
 }
 const budget=mass*(1.4*c.speed+1.4)**2;
 if(twiceK>budget){
   const ratio=sqrt(budget/twiceK);
   for(let i=first;i<view.shards.length;i++){
     const o=view.shards[i];
     o.vel.sub(carry).multiplyScalar(ratio).add(carry);o.spin.multiplyScalar(ratio)
   }
 }
 if(ko){m.root.visible=false;view.koTime=0}
}
// Resolve a normal impulse and a Coulomb-limited sliding impulse at a
// contact point. Include each body's off-center angular velocity and
// inverse inertia. For a deck contact, body B has infinite mass.
const n=new V(),vRel=new V(),tmp=new V(),rA=new V(),rB=new V(),dwA=new V(),dwB=new V();
function rotationalMass(o,r,d,dw){
 const torque=tmp.crossVectors(r,d);
 dw.copy(torque).applyQuaternion(tmpQ.copy(o.mesh.quaternion).invert())
   .multiply(o.invI).applyQuaternion(o.mesh.quaternion);
 return torque.dot(dw)
}
function contactVelocity(a,b,vy){
 vRel.crossVectors(a.spin,rA).add(a.vel);
 if(b)vRel.sub(b.vel).sub(tmp.crossVectors(b.spin,rB));
 else vRel.y-=vy
}
function impulse(a,b,d,speed,limit){
 const wa=b?b.mass/(a.mass+b.mass):1,wb=1-wa;
 const denom=1+wa*rotationalMass(a,rA,d,dwA)+(b?wb*rotationalMass(b,rB,d,dwB):0);
 const j=min(limit,speed/denom);
 a.vel.addScaledVector(d,j*wa);a.spin.addScaledVector(dwA,j*wa);
 if(b){b.vel.addScaledVector(d,-j*wb);b.spin.addScaledVector(dwB,-j*wb)}
 return j
}
function resolve(a,b,vy){
 contactVelocity(a,b,vy);
 const vn=vRel.dot(n);
 if(vn>=0)return;
 // Several vertices can take load during the same landing. Only the
 // first contact after free flight is a separate rebound.
 const rebound=vn>=-1.2?0:b?.4:a.airTime>.021?.54:0;
 const j=impulse(a,b,n,-(1+rebound)*vn,Infinity);
 contactVelocity(a,b,vy);
 vRel.addScaledVector(n,-vRel.dot(n));
 const slip=vRel.length();
 if(slip>1e-6)impulse(a,b,vRel.multiplyScalar(-1/slip),slip,(b?.27:.42)*j);
 a.spin.clampLength(0,32);
 if(b)b.spin.clampLength(0,32);
 else if(rebound)a.bounces++;
}
// Support vertex of an oriented box. When a whole edge or face is
// touching, use its midpoint to avoid a fictitious corner torque.
const edge=(v,h)=>v>.025?h:v<-.025?-h:0;
function support(o,d,sign,out){
 const q=o.mesh.quaternion,h=o.half;
 out.copy(d).applyQuaternion(tmpQ.copy(q).invert());
 const extent=abs(out.x)*h.x+abs(out.y)*h.y+abs(out.z)*h.z+sign*out.dot(o.bias);
 out.set(edge(out.x,h.x),edge(out.y,h.y),edge(out.z,h.z))
    .multiplyScalar(sign).add(o.bias).multiplyScalar(o.shrink).applyQuaternion(q);
 return extent*o.shrink
}
function advance(o,dt,deck){
 const mesh=o.mesh,v=o.vel,w=o.spin,p=mesh.position,half=o.half;
 const count=max(1,Math.ceil(dt*120)),h=dt/count;
 // Sample the floor at the previous x,z before advancing. Moving across
 // a stationary slope must not create a fictitious vertical piston speed.
 const elapsed=deck.t==null?dt:deck.t-o.floorTime;
 const vy=o.floor==null||elapsed<=0?0:clamp((deck.height(p.x,p.z)-o.floor)/elapsed,-7,7);
 o.floorTime=deck.t;o.shrink=clamp(o.life/.35,0,1);
 for(let k=0;k<count;k++){
   o.airTime+=h;
   // Integrate the same 40 units/s² used by the fighters analytically.
   p.addScaledVector(v,h);p.y-=20*h*h;v.y-=40*h;
   const rate=w.length();
   if(rate>.001){
     spinAxis.copy(w).multiplyScalar(1/rate);
     spinTurn.setFromAxisAngle(spinAxis,h*rate);
     mesh.quaternion.premultiply(spinTurn).normalize()
   }
   if(p.x*p.x+p.z*p.z>173){o.floor=null;continue}
   const floor=o.floor=deck.height(p.x,p.z);
   if(p.y>floor+half.length()+o.bias.length()+.15)continue;
   deckNormal(n,deck,p);
   const gap=support(o,n,-1,rA)-(p.y-floor)*n.y;
   if(gap<=0)continue;
   p.addScaledVector(n,gap);
   resolve(o,null,vy);o.airTime=0;
   if(v.lengthSq()<1.3&&abs(vy)<.4){
     v.multiplyScalar(exp(-4*h));w.multiplyScalar(exp(-11*h))
   }
   o.floor=deck.height(p.x,p.z)
 }
 o.age+=dt
}
// A bounding sphere rejects distant pairs. Test all 15 separating axes
// only for close pairs so a thin spinning plate can pass edge-on.
const delta=new V(),axis=new V();
function separate(o,d){
 const p=o.mesh.position,dy=n.y*d;
 const shift=dy<0&&o.floor!=null&&p.y-o.floor<o.bound+.01?0:dy;
 p.x+=n.x*d;p.y+=shift;p.z+=n.z*d;
 o.center.x+=n.x*d;o.center.y+=shift;o.center.z+=n.z*d;
 if(d)o.floor=null
}
let penetration=0;
function extent(o,d){
 const h=o.half,u=o.axes;
 return (h.x*abs(d.dot(u[0]))+h.y*abs(d.dot(u[1]))+h.z*abs(d.dot(u[2])))*o.shrink
}
function overlaps(a,b,d){
 const dist=delta.dot(d),gap=extent(a,d)+extent(b,d)-abs(dist);
 if(gap<=0)return false;
 if(gap<penetration){penetration=gap;n.copy(d).multiplyScalar(dist<0?-1:1)}
 return true
}
function boxesTouch(a,b){
 penetration=Infinity;
 for(let i=0;i<3;i++)if(!overlaps(a,b,a.axes[i])||!overlaps(a,b,b.axes[i]))return false;
 for(let i=0;i<3;i++)for(let j=0;j<3;j++){
   axis.crossVectors(a.axes[i],b.axes[j]);
   if(axis.lengthSq()>1e-8&&!overlaps(a,b,axis.normalize()))return false
 }
 return true
}
function contacts(list){
 for(let i=0;i<list.length;i++){
   const a=list[i];if(a.age<.033||a.drain)continue;
   const q=a.mesh.quaternion;
   a.axes??=[new V(),new V(),new V()];
   a.axes[0].set(1,0,0).applyQuaternion(q);a.axes[1].set(0,1,0).applyQuaternion(q);a.axes[2].set(0,0,1).applyQuaternion(q);
   a.center??=new V();a.center.copy(a.bias).multiplyScalar(a.shrink).applyQuaternion(q).add(a.mesh.position);
   a.bound=a.half.length()*a.shrink;
   for(let j=0;j<i;j++){
     const b=list[j];if(b.age<.033||b.drain)continue;
     const radius=a.bound+b.bound;
     delta.subVectors(a.center,b.center);
     if(delta.lengthSq()>=radius*radius||!boxesTouch(a,b))continue;
     support(a,n,-1,rA);support(b,n,1,rB);
     // Use one common contact, so opposite impulses balance in world space.
     const contact=tmp.addVectors(rA,rB).add(a.mesh.position).add(b.mesh.position).multiplyScalar(.5);
     rA.subVectors(contact,a.mesh.position);rB.subVectors(contact,b.mesh.position);
     resolve(a,b,0);
     // Partial correction avoids a sudden pop when the plates start out
     // nested on the rig. Do not push a settled brick through the floor.
     const amount=.48*max(0,penetration-.002),share=b.mass/(a.mass+b.mass);
     const da=amount*share,db=amount*(share-1);
     separate(a,da);separate(b,db)
   }
 }
 host.BrickCut?.trim(list)
}
host.BrickImpact={solve,breakAt,advance,contacts};
})(THREE,window)
