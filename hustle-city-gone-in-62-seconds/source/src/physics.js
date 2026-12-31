// HC3 IMPACT START
// World metres, seconds and kilograms. Cars face local -Z. Normals point
// away from the struck surface. Probes never modify contact or damage state.
const crashWorld={grid:null,windows:[],props:[],moving:new Set(),pieces:[],trial:null};
function crashBox(x,z,w,h,kind='masonry'){
 return {x,z,w,h,kind,sn:0,cs:1};
}
function crashMap(){
 const map=new Map();
 const add=o=>{
   const c=ot(o.cs??1),n=ot(o.sn??0),ex=o.w*c+o.h*n+4,ez=o.w*n+o.h*c+4;   // bounds of the rotated box
   for(let i=Math.floor((o.x-ex)/12);i<=Math.floor((o.x+ex)/12);i++)
   for(let j=Math.floor((o.z-ez)/12);j<=Math.floor((o.z+ez)/12);j++){
     let key=i*1024+j;if(!map.has(key))map.set(key,[]);map.get(key).push(o)
   }
 };
 for(const q of blocks)add(q);
 return map
}
// Eight-point convex collision mesh. Support projection avoids allocating
// transformed vertex lists and retains the clipped corners on both cars.
function projectHull(h,nx,nz){
 if(h.r)return h.r;
 const x=ot(nx*h.cs-nz*h.sn),z=ot(nx*h.sn+nz*h.cs);
 return h.w*x+h.h*z-(h.cut||0)*Math.min(x,z)
}
function contactAxes(h,axes){
 if(h.r)return;
 let x=h.cs,z=h.sn;
 axes.push([x,-z],[z,x]);
 if(h.cut)for(let d of [-1,1])axes.push([(x+d*z)*Math.SQRT1_2,(d*x-z)*Math.SQRT1_2])
}
function meshHit(a,b,old,other=null,slop=0){
 const dx=a.x-b.x,dz=a.z-b.z;
 if(ot(dx)>3.7+(b.r||b.w+b.h)||ot(dz)>3.7+(b.r||b.w+b.h))return null;
 const axes=[];contactAxes(a,axes);contactAxes(b,axes);
 if(b.r){
   const q=nearestBody(a,b.x,b.z),x=q.x-b.x,z=q.z-b.z,l=Hi(x,z);
   if(l>.00001)axes.push([x/l,z/l])
 }
 let depth=Infinity,nx=0,nz=0,previous=Infinity;
 for(let [x,z] of axes){
   const along=x*dx+z*dz,r=projectHull(b,x,z),d=projectHull(a,x,z)+r-ot(along);
   if(d<=-slop)return null;
   if(old)previous=jt(previous,projectHull(old,x,z)+r-ot((old.x-b.x)*x+(old.z-b.z)*z));
   if(d<depth){depth=d;const sign=along>=0?1:-1;nx=x*sign;nz=z*sign}
 }
 if(old&&previous>0&&depth<=previous+1e-8)return null;
 const t=-nz*dx+nx*dz,ta=projectHull(a,-nz,nx),tb=projectHull(b,-nz,nx);
 const offset=(lt(-ta,-t-tb)+jt(ta,-t+tb))*.5,h=projectHull(a,nx,nz);
 const pt=Ci(a.x-nx*h-nz*offset,.61,a.z-nz*h+nx*offset);
 return Object.assign(pt,{nx,nz,depth,target:b,other,kind:other?'car':b.kind||'steel'})
}
function roadHit(car,a,old){
 const map=crashWorld.grid??=crashMap();
 const cell=map.get(Math.floor(a.x/12)*1024+Math.floor(a.z/12));
 const alt=(car.hcDynamics?.y||0)+groundAt(a.x,a.z);      // clear what the car is above
 for(const list of [crashWorld.props,walkFrames,nearFrames(a.x,a.z),localPosts(a.x,a.z),cell]){
   if(!list)continue;
   for(const q of list){
     if(q.broken||q.top!=null&&alt+.22>q.top)continue;
     let hit=meshHit(a,q,old);if(hit)return hit
   }
 }
 for(let n=0;n<B.length;n++){
   const other=B[n],p=other.position;if(ot(a.x-p.x)>7.1||ot(a.z-p.z)>7.1||other===car||other.parent!==s||!other.visible)continue;
  if(ot(a.x-p.x)>7.1||ot(a.z-p.z)>7.1||ot(alt-p.y-(other.hcDynamics?.y||0))>1.25)continue;
   const hit=meshHit(a,bodyBox(other,p.x,p.z,other.rotation.y),old,other);
   if(hit)return hit
 }
 return null
}
function chassis(c){
 return c.hcDynamics??={y:0,vy:0,slip:0,yawRate:0,lock:0}
}
function launch(c,v){
 if(c.bike||v<6)return;
 const m=chassis(c);
 // Release sprung weight after the initial nose dive.
 m.kick=lt(m.kick||0,jt(1.7,(v-6)*.055));m.release=.128;
 crashWorld.moving.add(c)
}
// Ballistic height over the road profile. m.y is clearance, m.vy absolute vertical speed.
// A crest or ramp that drops away faster than gravity leaves the tires unloaded.
const GRAVITY=13.2;
function vertical(c,dt){
 const m=chassis(c),p=c.position,g=groundAt(p.x,p.z);
 if(m.g==null){m.g=g;m.y=m.vy=0}
 const climb=Dt((g-m.g)/dt,-40,40);
 if(m.release>0&&(m.release-=dt)<=0){m.vy=lt(m.vy,m.kick);m.kick=0}
 let top=m.g+m.y+m.vy*dt-.5*GRAVITY*dt*dt;m.vy-=GRAVITY*dt;
 if(top<=g){
   const hit=climb-m.vy;
   if(m.air>.09&&hit>1){
     const squash=jt(3.4,hit*.42);for(const k of suspension(c))k.v+=squash*(k.z<0?1.06:.94);
     if(!crashWorld.trial){m.landed=m.air;if(c===ie){kick=jt(.24,hit*.022);kr('hit',jt(.8,hit*.07));landing(m.air)}}
     crashWorld.moving.add(c)
   }
   top=g;m.vy=climb;m.air=0
 }else if(top-g>.05)m.air=(m.air||0)+dt;
 m.y=top-g;m.g=g;p.y=g;
 // Pitch with the slope, or along the flight path when airborne.
 const a=c.rotation.y,sn=ze(a),cs=wt(a),f=groundAt(p.x-sn*1.48,p.z-cs*1.48),b=groundAt(p.x+sn*1.48,p.z+cs*1.48);
 const v=ot(c===ie?nt:c.velocity||0),want=m.y>.12?Math.atan2(m.vy,lt(9,v))*.55:Dt(Math.atan2(f-b,2.96),-.3,.3);
 c.rotation.order='YXZ';c.rotation.x+=(want-c.rotation.x)*(1-Math.exp(-dt*(m.y>.12?3.2:15)));
 if(ot(c.rotation.x)<1e-5)c.rotation.x=0
}
function crashTick(dt){
 const n=lt(1,Math.ceil(dt*120)),step=dt/n;
 for(let i=0;i<n;i++){
   movePieces(step);ageRubber(step);
   for(let c of crashWorld.moving){
     const m=chassis(c);
     if(m.tumble){tumbleStep(c,m,step);skinStep(c,step);continue}
     if(c!==ie||crashWorld.trial)vertical(c,step);
     if(m.free>0)coastBody(c,m,step);
     const deforming=skinStep(c,step);
     if(!springStep(c,step)&&!deforming&&!(m.release>0)&&!m.y&&ot(m.vy)<.3&&!(m.free>0))crashWorld.moving.delete(c)
   }
 }
}
// Homologation data in metres, kg, m/s² and radians/s.
// Wheelbase, track and contact dimensions are derived from the same specification as the shell.
//                   mass  Z      track  tire   grip    brakes rack   lean  spring damping rear slip rim
const chassisSpecHC={
 Demon:            [1980,1,     .872,.368,11.95,13.55,1.01,.83,14.8,.50,1.15,1],
 Coyote:           [1690,.947,  .857,.374,12.15,13.35,1.08,.75,15.4,.53,1.13,6],
 Fang:             [1475,.909,  .871,.371,12.65,14.10,1.14,.64,16.3,.56,1.06,5],
 Pulse:            [1310,.846,  .817,.347,11.50,12.72,1.13,.93,14.1,.61,.86,0],
 Torque:           [1875,.981,  .838,.368,11.58,12.93,1.01,.92,13.7,.52,1.11,1],
 Regent:           [1920,1.013, .848,.368,11.35,12.26,.96,1.05,11.9,.56,1.01,4],
 Summit:           [2520,1.049, .879,.408,10.42,11.47,.87,1.32,10.7,.54,.94,3],
 Estate:           [1780,.964,  .843,.360,11.18,12.41,.99,1.07,12.6,.61,.97,7],
 Cab:              [1810,.972,  .832,.359,10.86,11.87,1.05,1.13,11.6,.59,.96,8],
 Patrol:           [2060,.985,  .832,.373,11.88,13.41,1.04,.91,14.2,.62,1.02,8],
 Pickup:           [2190,1.059, .866,.391,10.65,11.73,.91,1.21,11.5,.49,1.16,6],
 Classic:          [1740,.985,  .800,.360,10.60,11.40,.95,1.20,11.8,.47,1.24,1],
 Fastback:         [2050,1.02,  .850,.374,12.20,13.60,1.03,.78,15.0,.58,1.04,5],
 Limo:             [2650,1.24,  .800,.368,10.05,10.90,.78,1.36,9.9,.58,.96,8],
 Rally:            [1420,.885,  .838,.340,12.60,13.60,1.20,.80,16.4,.62,1.02,5],
 Lowline:          [1760,1.04,  .800,.330,9.95,10.40,.90,1.42,9.4,.42,1.18,7],
 Starfin:          [1700,1.0,   .800,.352,10.05,10.60,.88,1.38,10.0,.44,1.20,8],
 Turbine:          [1290,.955,  .848,.350,13.40,14.80,1.16,.55,18.0,.62,1.02,6],
 Venom:            [1530,.900,  .855,.360,12.30,13.80,1.12,.66,16.2,.52,1.26,5],
 Kaido:            [1380,.900,  .840,.342,12.35,13.70,1.20,.70,16.0,.56,1.20,0],
 Sovereign:        [2450,1.08,  .842,.400,10.90,12.20,.86,1.12,10.6,.60,1.0,8],
 Speedster:        [ 980,.840,  .800,.326,11.60,12.20,1.22,.78,15.2,.50,1.22,4],
 Baron:            [2480,.960,  .762,.410,10.20,11.30,.86,1.40,11.2,.50,1.0,3],
 Baja:             [2560,1.07,  .872,.452,10.70,11.60,.92,1.46,9.6,.42,1.14,6],
 Van:              [2150,.985,  .800,.340,9.95,11.10,.86,1.44,10.8,.56,1.04,4],
 Shuttle:          [3900,1.22,  .846,.366,9.71,10.29,.76,1.43,9.7,.66,.82,8]
};
function tuneHC(c){
 if(c.tuneHC)return c.tuneHC;
 const [kg,z,track,r,grip,brake,rack,lean,omega,damp,tail,style]=chassisSpecHC[c.lineName]||chassisSpecHC.Regent;
 // Small, reproducible gearing and suspension differences within a model family.
 const n=c.profileIndex,unique=Number.isInteger(n)&&c.lineName!=='Demon';
 const trim=unique?((n*37+13)%101-50)/50:0, spring=unique?((n*11+17)%47-23)/23:0;
 return c.tuneHC={kg:Math.round(kg*(1+spring*.021)),z,track,r,grip:grip*(1+.022*spring),brake:brake*(1+.034*spring),
   rack:rack*(1+.053*trim),lean:lean*(1-.095*spring),omega:omega*(1+.062*spring),damp,tail:tail*(1+.042*trim),style,
   gearing:1+trim*.056,torque:1+.059*trim-.022*spring,half:.98}
}
function mass(c){return c.bike?265:tuneHC(c).kg}
// Step the sprung load separately from the impact impulse. Positive pitch raises the nose.
function loadPoseHC(c,h,m,driver){
 const t=tuneHC(c);
 if(!m.springs)suspension(c);
 const angle=Dt(m.driveForce*.0052*t.lean,-.082,.066);
 const roll=Dt(m.cornerForce*.0062*t.lean,-.105,.105);
 const z=t.omega*t.damp*2;
 m.swayV=(m.swayV||0)+((roll-driver.rot)*t.omega*t.omega-z*(m.swayV||0))*h;
 m.nodV=(m.nodV||0)+((angle-driver.cam)*t.omega*t.omega-z*(m.nodV||0))*h;
 driver.rot+=h*m.swayV;driver.cam+=h*m.nodV;
 c.roll(driver.rot,driver.cam)
}
function motion(c,v,a){
 const m=chassis(c);
 if(m.free>0&&c!==ie)return [m.vx,m.vz];
 return [-ze(a)*v+wt(a)*m.slip,-wt(a)*v-ze(a)*m.slip]
}
function inertiaLever(c,h){
 return Dt((h.z-c.position.z)*h.nx-(h.x-c.position.x)*h.nz,-2.1,2.1)
}
function impact(car,h,speed,yaw,scene){
 const o=h.other,m=chassis(car),[vx,vz]=motion(car,speed,yaw);
 const [ux,uz]=o?motion(o,o===ie?nt:o.velocity||0,o.rotation.y):[0,0];
 const closing=lt(0,-((vx-ux)*h.nx+(vz-uz)*h.nz));
 // The getaway car carries extra authority against other vehicles, never against walls.
 const heavy=o&&!crashWorld.trial?1.55:1,ma=mass(car)*(car===ie?heavy:1),mb=o?mass(o)*(o===ie?heavy:1):Infinity,arm=inertiaLever(car,h),armB=o?inertiaLever(o,h):0;
 const review=crashWorld.trial;if(review&&review.at==null&&car===ie){review.at=Ae;review.mph=Ii(closing*2.237)}
 const give=breakSurface(h,closing,scene);
 if(h.target.guard)strikeGuard(h.target,h,closing,scene);
 const impulse=closing*(give||1+restitution(h.kind,closing,o))/( (1+arm*arm/2.7)/ma+(1+armB*armB/2.7)/mb );
 const dv=impulse/ma,x=vx+h.nx*dv,z=vz+h.nz*dv;
 m.slip=x*wt(yaw)-z*ze(yaw);m.yawRate=Dt(m.yawRate+arm*dv/2.7,-2.7,2.7);
 if(dv>1){
   m.lock=lt(m.lock,Dt(dv*.042,.12,1.1));
   m.face=ze(yaw)*(h.x-car.position.x)+wt(yaw)*(h.z-car.position.z)
 }
 recoil(car,h,dv,give);launch(car,dv);flex(car,h,dv);dent(car,h,dv);if(!review)shed(car,h,dv,scene);
 if(!h.target.guard)glassImpact(car,h,dv,scene);
 if(o&&impulse>0){
    const q=chassis(o),b=impulse/mb,angle=o.rotation.y;
    q.vx=ux-h.nx*b;q.vz=uz-h.nz*b;
    q.yawRate=Dt(q.yawRate-armB*b/2.7,-2.7,2.7);
    q.lock=lt(q.lock,Dt(b*.042,.12,1.1));q.face=ze(angle)*(h.x-o.position.x)+wt(angle)*(h.z-o.position.z);
    recoil(o,{x:h.x,z:h.z,nx:-h.nx,nz:-h.nz},b);launch(o,b);flex(o,h,b);dent(o,h,b);if(!review)shed(o,{...h,nx:-h.nx,nz:-h.nz,x:h.x,y:h.y,z:h.z},b,scene);glassImpact(o,{...h,nx:-h.nx,nz:-h.nz},b,scene);
    if(o===ie){
      nt=-q.vx*ze(angle)-q.vz*wt(angle);q.slip=q.vx*wt(angle)-q.vz*ze(angle)
    }else if(review&&o===review.rival){
      q.free=0;q.slip=q.vx*wt(angle)-q.vz*ze(angle);review.otherSpeed=-q.vx*ze(angle)-q.vz*wt(angle)
    }else if(scene===s){
      q.free=1.55;crashWorld.moving.add(o);
      if(b>9.5&&b*ot(armB)+b*.55>10.5)startTumble(o,m2(q),b,armB)
    }
 }
 if(closing>1)showContact(h,closing,scene);
 if(review&&car===ie){
   review.loss=dv;review.hit=h.clone();review.out=-x*ze(yaw)-z*wt(yaw);
   if(dv>3)kr("hit",.65);
   if(o){S.rideHP[o.idKey]=24;ms(o)}
   S.rideHP[car.idKey]=lt(15,100-Ii(dv*1.35));ms(car);
   return review.out
 }
 if(o===ie&&impulse/mb>5&&ie.idKey!=null)yl(ie,Ii((impulse/mb-3)*1.12),h);
 if(o&&o!==ie&&o.idKey!=null&&impulse/mb>4)yl(o,Ii((impulse/mb-2)*1.04),h);
 if(dv>4&&car.idKey!=null)yl(car,Ii((dv-3)*1.12),h);
 return -x*ze(yaw)-z*wt(yaw)
}
function coastBody(c,m,dt){
 if(c===ie||c.parent!==s){m.free=0;return}
 const p=c.position,a=c.rotation.y,v=Hi(m.vx,m.vz),b=a+m.yawRate*dt;
 const x=p.x+m.vx*dt,z=p.z+m.vz*dt;
 const h=carContact(c,x,z,b,bodyBox(c,p.x,p.z,a));
 if(h){
   const along=jt(0,m.vx*h.nx+m.vz*h.nz);
   if(along<-.15){
     const out=impact(c,h,-ze(a)*m.vx-wt(a)*m.vz,a,s);
     m.vx=-ze(a)*out+wt(a)*m.slip;m.vz=-wt(a)*out-ze(a)*m.slip
   }else m.yawRate*=.4
 }else{
   c.rotation.y=b;p.x=x;p.z=z;c.spin((-ze(a)*m.vx-wt(a)*m.vz)*dt)
 }
 markRubber(c,s,dt,v,0,true);
 const f=m.y>.002?1:v?lt(0,1-9*dt/v):0;m.vx*=f;m.vz*=f;m.yawRate*=Math.exp(-3*dt);
 m.free-=dt;if(v<.06||m.free<=0){m.free=0;m.yawRate=m.slip=0}
}
function discardPiece(p){
 p.node.removeFromParent();
 if(p.own||p.node.userData.scrap)p.node.geometry.dispose()
}
function throwBody(node,r,kg,h,v,scene,own=false){
 let pieces=crashWorld.pieces;
 if(pieces.length>=104)discardPiece(pieces.shift());
 const p=node.position,side=Dt((p.x-h.x)*h.nz-(p.z-h.z)*h.nx,-1,1);
 const away=(.19+Math.random()*.34)*jt(v,20)*(h.target.breakAt?-1:1),spread=(side*3+Math.random()*5-2.5);
 const vel=Ci(away*h.nx+spread*h.nz,1+Math.random()*jt(v*.32,6),away*h.nz-spread*h.nx);
 const spin=Ci(vel.z*.9,spread*1.8,-vel.x*.9);
 scene.add(node);node.castShadow=!own;node.receiveShadow=true;
 pieces.push({node,r,kg,own,vel,spin,age:0,scene})
}
// A struck post or tree pivots over the bonnet: spin about the axis across the impact.
function topple(node,k,h,v,scene){
 const pieces=crashWorld.pieces;if(pieces.length>=104)discardPiece(pieces.shift());
 const push=jt(v,46),long=k.top>3,vel=Ci(-h.nx*push*(long?.42:.72)+(Math.random()-.5)*3,(long?1.2:2.4)+push*(long?.04:.13),-h.nz*push*(long?.42:.72)+(Math.random()-.5)*3);
 const w=(long?1.5:4)+push*(long?.05:.22),spin=Ci(-h.nz*w,(Math.random()-.5)*3,h.nx*w);
 scene.add(node);node.castShadow=true;pieces.push({node,r:k.r*(long?1:.9),kg:k.kg,own:false,vel,spin,age:0,scene,shared:true,life:long?9:6,long:long?{axis:Ci(-h.nz,0,h.nx).normalize(),tilt:.02,rate:.5+push*.075,yaw:node.quaternion.clone(),L:k.top}:null})
}
function movePieces(dt){
 const parts=crashWorld.pieces;
 for(let i=parts.length-1;i>=0;i--){
   const d=parts[i],p=d.node.position,v=d.vel;
   d.age+=dt;
   if(d.age>(d.life||5)){discardPiece(d);parts.splice(i,1);continue}
   if(d.age>(d.life||5)-.55)d.node.scale.multiplyScalar(Math.exp(-dt*7));
   if(d.sleep)continue;
   if(d.long){                                // a post hinges at its base while the base skids
     const L=d.long;L.rate+=1.5*GRAVITY/L.L*ze(L.tilt)*dt;L.tilt+=L.rate*dt;
     if(L.tilt>1.53){L.tilt=1.53;L.rate*=-.22;if(ot(L.rate)<.12&&v.lengthSq()<.05){d.sleep=true;continue}}
     d.node.quaternion.setFromAxisAngle(L.axis,L.tilt).multiply(L.yaw);
     const drag=Math.exp(-dt*2.4);v.x*=drag;v.z*=drag;p.x+=v.x*dt;p.z+=v.z*dt;p.y=groundAt(p.x,p.z)+.06;continue
   }
   v.y-=9.81*dt;p.addScaledVector(v,dt);
   d.node.rotation.x+=d.spin.x*dt;d.node.rotation.y+=d.spin.y*dt;d.node.rotation.z+=d.spin.z*dt;
   const floor=groundAt(p.x,p.z)+d.r;
   if(p.y<floor){
     p.y=floor;v.y=ot(v.y)*(d.own?.16:.24);v.x*=.82;v.z*=.82;d.spin.multiplyScalar(.8);
     if(!d.own&&v.lengthSq()<.045)d.sleep=true
   }
   if(d.own){
     // A thin shard falls flat after its final bounce, regardless of its initial plane.
     if(p.y<=floor+.0001&&v.y<.43){
       const normal=new Sn().fromBufferAttribute(d.node.geometry.attributes.normal,0).normalize();
       d.node.quaternion.setFromUnitVectors(normal,new Sn(0,1,0));
       p.y=floor-d.r+.075+Math.random()*.004;d.sleep=true;v.setScalar(0);d.spin.setScalar(0)
     }
     continue
   }
   for(let j=0;j<i;j++){
     const k=parts[j];if(k.scene!==d.scene||k.own)continue;
     const q=k.node.position,dist=p.distanceToSquared(q),r=d.r+k.r;
     if(dist>=r*r||dist<1e-9)continue;
     const l=Math.sqrt(dist),n=p.clone().sub(q).multiplyScalar(1/l),u=k.vel;
     const rel=(v.x-u.x)*n.x+(v.y-u.y)*n.y+(v.z-u.z)*n.z;
     const split=k.kg/(k.kg+d.kg);
     p.addScaledVector(n,(r-l)*split);q.addScaledVector(n,(l-r)*(1-split));
     if(rel<0){const J=-1.14*rel;v.addScaledVector(n,J*split);u.addScaledVector(n,-J*(1-split));k.sleep=false}
   }
 }
}
const debrisMats=new Map();
function rubble(color){
 if(!debrisMats.has(color))debrisMats.set(color,new Vn({color,roughness:.86}));
 return debrisMats.get(color)
}
function brickWall(x,z,side=false){
 const wall=crashBox(x,z,side?.16:1.96,side?1.96:.16,'brick');
 wall.breakAt=10;wall.parts=[];
 for(let y=0;y<6;y++)for(let j=0;j<7+(y%2);j++){
   const half=y%2&&(j===0||j===7);
   const t=(j-3-(y%2)*.5)*.56+(half?(j===0?.14:-.14):0);
   const node=new Dn(A,rubble([0x803c2a,0xb56143,0x994732,0xb4704e,0x96412b][(j+y*3)%5]));
   node.position.set(x+(side?0:t),.12+.24*y,z+(side?t:0));node.scale.set(half?.274:.554,.235,.32);
   node.rotation.y=side?Ke/2:0;node.castShadow=node.receiveShadow=true;wall.parts.push(node)
 }
 // One draw call per intact wall. Release individual bricks on impact.
 const batch=wall.batch=new as(A,rubble(0xffffff),wall.parts.length);
 wall.parts.forEach((node,i)=>{node.updateMatrix();batch.setMatrixAt(i,node.matrix);batch.setColorAt(i,node.material.color)});
 batch.castShadow=batch.receiveShadow=true;s.add(batch);
 crashWorld.props.push(wall);return wall
}
function breakSurface(h,v,scene){
 const q=h.target;
 if(q.breakAt&&v>=q.breakAt&&!q.broken){
   q.broken=true;
   if(q.prop){knock(q,h,v,scene);return q.give}
   if(q.batch){q.batch.removeFromParent();q.batch.dispose();q.batch=null}
   if(q.pane&&q.parts)for(let node of q.parts)node.removeFromParent();
   else if(q.parts)for(let node of q.parts)throwBody(node,.136,6,h,v,scene);
   if(q.pane){
     const left=q.pane(0,0),width=q.pane(1,0).sub(left);
     const u=new Sn(h.x,h.y,h.z).sub(left).dot(width)/width.lengthSq();
     shatterPane(h,v,scene,q.pane,u,.24,32);lastBlock.set(1e5,0,0)}
   else if(q.fittings){
     for(let item of q.fittings){
       const node=new Dn(item.geometry,item.material);
       item.matrix.decompose(node.position,node.quaternion,node.scale);
       throwBody(node,Dt(jt(...node.scale.toArray())*.5,.04,.29),1,h,v,scene)
     }
     lastBlock.set(1e5,0,0);indexPosts()
   }
   return q.kind==='brick'?.43:q.kind==='dumpster'?.35:.13
 }
 if(h.kind==='masonry'&&v>8){
   // Chip the outer masonry while the structural core remains load-bearing.
   for(let i=0;i<jt(18,v);i++){
     const node=new Dn(A,rubble([0x916654,0x96867a,0xbb9375][i%3]));
     node.position.copy(h);node.position.y=.28+.34*(i%4);
     node.scale.set(.29,.13,.17);node.rotation.y=h.nx?Ke/2:0;
     throwBody(node,.076,2,h,v,scene)
   }
 }
 return 0
}
// Resolve lateral slip in the wheel frame. Acceleration and cornering
// share a friction ellipse. The handbrake releases rear lateral grip.
function tires(c,dt,v,requested,turn,brake,wet,boost=false){
 const m=chassis(c),rain=Dt(wet,0,1),load=m.y>.002?0:1;
 const mu=(c.bike?1.25:1.17)*(1-.43*rain);
 const budget=9.81*mu*load;
 const force=Dt((requested-v)/lt(.00001,dt),-budget*1.53,budget*1.22);
 const usage=budget?jt(.94,ot(force)/(budget*1.69)):0;
 const corner=budget*Math.sqrt(1-usage*usage)*(brake?.39:1);
 const forward=v+force*dt+(boost&&requested>v?jt(requested-v-force*dt,dt*19):0);
 const next=load?turn:0;
 // Without a road force the previous world velocity survives the yaw step.
 const angle=next*dt;
 const lateral=m.slip*wt(angle)+forward*ze(angle);
 const along=forward*wt(angle)-m.slip*ze(angle);
 const correct=Dt(-lateral,-corner*dt,corner*dt);
 m.slip=Dt(lateral+correct,-22,22);
 m.skid=Dt(ot(m.slip)/5,0,1);
 return [along,next]
}
// Four damped corners. Spring displacement is measured from loaded rest.
// Average axle deflection drives body heave, pitch and roll. Local wheel
// heights counteract these angles to keep the contact patches on the road.
function suspension(c){
 const m=chassis(c);
 if(!m.springs){
   m.springs=[-1,1].flatMap(z=>[-1,1].map(x=>({x,z,d:0,v:0})));
   for(let k of m.springs){
     const wheel=c.shell?.getObjectByName('wheel_'+(k.z<0?'f':'r')+(k.x<0?'l':'r'));
     if(wheel){k.wheel=wheel.parent===c.shell?wheel:wheel.parent;k.rest=k.wheel.position.y}
   }
 }
 return m.springs
}
function flex(c,h,dv){
 if(c.bike||dv<1)return;
 const a=c.rotation.y,dx=h.x-c.position.x,dz=h.z-c.position.z;
 const side=Dt((dx*wt(a)-dz*ze(a))/.94,-1,1),end=Dt((dx*ze(a)+dz*wt(a))/2.2,-1,1);
 const j=jt(5.2,Math.sqrt(dv)*.98);
 const asym=Dt(side+(chassis(c).slip||0)*.10,-1,1);
 for(let k of suspension(c))k.v-=j*(.24+1.12*k.z*end+.79*k.x*asym);
 crashWorld.moving.add(c)
}
function springPose(c,roll,pitch){
 const m=chassis(c),body=c.shell;
 body.position.x=m.lungeX||0;body.position.z=m.lungeZ||0;
 body.rotation.z=roll+(m.bank||0);body.rotation.x=pitch+(m.pitch||0);
 body.position.y=m.y+lt((m.heave||0),ot(body.rotation.x)*2.47+ot(body.rotation.z)*.96-.125)+ot(roll)*.32;
 for(const k of m.springs||[])if(k.wheel){
    const p=k.wheel.position;
    p.y=(k.rest-(body.position.y-m.y)-p.x*ze(body.rotation.z)*wt(body.rotation.x)+p.z*body.scale.z*ze(body.rotation.x))/(wt(body.rotation.z)*wt(body.rotation.x))
 }
}
function springStep(c,dt){
 const m=chassis(c);if(!m.springs)return false;
 let y=0,p=0,b=0,live=false;
 if(m.lungeZV||m.lungeXV||m.lungeZ||m.lungeX){
   for(const k of ['lungeZ','lungeX']){const v=k+'V';m[v]=(m[v]||0)+(-420*(m[k]||0)-13*(m[v]||0))*dt;m[k]=Dt((m[k]||0)+m[v]*dt,-.34,.34)}
   if(ot(m.lungeZ)+ot(m.lungeX)<.0015&&ot(m.lungeZV)+ot(m.lungeXV)<.02)m.lungeZ=m.lungeX=m.lungeZV=m.lungeXV=0;else live=true
 }
 for(let k of m.springs){
   const tune=tuneHC(c),w=tune.omega*.87;
   k.v+=(-w*w*k.d-1.36*tune.damp*w*k.v)*dt;
   k.d+=k.v*dt;
   if(k.d<-.16||k.d>.24){k.d=Dt(k.d,-.16,.24);k.v*=-.16}
   if(ot(k.v)<.001&&ot(k.d)<.0002)k.v=k.d=0;else live=true;
   y+=k.d;p-=k.d*k.z;b+=k.d*k.x
 }
 m.heave=y*.25;m.pitch=p/(5.92*tuneHC(c).z);m.bank=b/(4*tuneHC(c).track);
 springPose(c,m.rollBase||0,m.pitchBase||0);
 return live
}
// Coefficient of restitution by surface. It fades with closing speed because more energy goes
// into the crush, and the returned speed is capped so a wall never becomes a trampoline.
function restitution(kind,speed,car){
 const elastic={rail:.52,steel:.46,concrete:.42,masonry:.40,car:.44,brick:.12,glass:.04,tree:.30,prop:.2};
 const e=(elastic[kind]??.3)*Dt((speed-.8)/2,0,1)*Dt(1.12-speed*.008,.5,1);
 return car?e:jt(e,9.5/lt(1,speed))
}
// The body keeps moving into the crushed nose, then springs back. During the recoil the
// driveline is unloaded, so held throttle cannot swallow the rebound.
function recoil(c,h,dv,give){
 if(c.bike||dv<1.6)return;
 const m=chassis(c),a=c.rotation.y;suspension(c);
 const nx=h.nx*wt(a)-h.nz*ze(a),nz=h.nx*ze(a)+h.nz*wt(a),push=jt(6.2,dv*.46);
 m.lungeZV=(m.lungeZV||0)-nz*push;m.lungeXV=(m.lungeXV||0)-nx*push*.7;
 if(!give||give>.3)m.recoil=lt(m.recoil||0,Dt(.16+dv*.034,.2,.86));
 crashWorld.moving.add(c)
}
const m2=q=>({vx:q.vx,vz:q.vz});
// Rigid body for cars that leave the ground: box corners against the road with normal
// impulse, Coulomb friction and restitution. Ends on its wheels, side or roof.
const bodyHalf=[.94,.60,2.42],bodyCOM=.66;
function startTumble(c,v,dv,arm){
 const m=chassis(c);if(m.tumble||c.bike)return;
 const a=c.rotation.y,q=c.quaternion.clone(),side=Math.sign(arm)||1;
 const w=Ci((Ai()-.5)*1.6,Dt(arm*dv*.12,-3.5,3.5),0),axis=Ci(-ze(a),0,-wt(a));
 const along=-v.vx*ze(a)-v.vz*wt(a),cross=v.vx*wt(a)-v.vz*ze(a);
 w.addScaledVector(axis,Dt(cross*.32+side*dv*.06,-5.6,5.6));
 m.tumble={p:c.position.clone().add(Ci(0,bodyCOM+m.y,0)),v:Ci(v.vx,jt(5.6,1.6+dv*.17),v.vz),w,q,t:0,still:0};
 m.free=0;m.recoil=0;m.lungeX=m.lungeZ=m.lungeXV=m.lungeZV=0;c.speed=0;crashWorld.moving.add(c)
}
const tumbleInv=[1/((bodyHalf[1]**2+bodyHalf[2]**2)/3),1/((bodyHalf[0]**2+bodyHalf[2]**2)/3),1/((bodyHalf[0]**2+bodyHalf[1]**2)/3)];
function tumbleStep(c,m,dt){
 const b=m.tumble,{p,v,w,q}=b;b.t+=dt;v.y-=GRAVITY*dt;
 const inv=q.clone().conjugate(),spin=t=>{const l=t.applyQuaternion(inv);l.x*=tumbleInv[0];l.y*=tumbleInv[1];l.z*=tumbleInv[2];return l.applyQuaternion(q)};
 p.addScaledVector(v,dt);const ang=w.length();
 if(ang>1e-5){const dq=q.clone().setFromAxisAngle(w.clone().multiplyScalar(1/ang),ang*dt);q.premultiply(dq).normalize()}
 let deep=0,touch=0;
 for(let i=0;i<8;i++){
   const r=Ci(i&1?bodyHalf[0]:-bodyHalf[0],i&2?bodyHalf[1]:-bodyHalf[1],i&4?bodyHalf[2]:-bodyHalf[2]).applyQuaternion(q);
   const g=groundAt(p.x+r.x,p.z+r.z),y=p.y+r.y-g;if(y>0)continue;
   deep=lt(deep,-y);touch++;
   const u=w.clone().cross(r).add(v);if(u.y>=0)continue;
   const n=Ci(0,1,0),rn=r.clone().cross(n),k=1+spin(rn.clone()).cross(r).y,j=-(1+(u.y<-1.2?.34:0))*u.y/k;
   const f=Ci(u.x,0,u.z),s1=f.length(),J=n.multiplyScalar(j);
   if(s1>1e-4){f.multiplyScalar(-1/s1);const rt=r.clone().cross(f),kt2=1+spin(rt.clone()).cross(r).dot(f);J.addScaledVector(f,jt(.82*j,s1/kt2))}
   v.add(J);w.add(spin(r.clone().cross(J)));
   if(j>2.4&&b.t-(b.last||0)>.12){b.last=b.t;const at=p.clone().add(r);showSparks(at,j);if(c.visible&&Un(at,Mn())<90)kr('hit',jt(.9,j*.10),at)}
 }
 if(deep)p.y+=deep*.7;
 const yaw=c.rotation.setFromQuaternion(q,'YXZ').y,old=bodyBox(c,c.position.x,c.position.z,yaw);
 const wall=p.y-groundAt(p.x,p.z)<2.6?carContact(c,p.x,p.z,yaw,old):null;
 if(wall){const into=v.x*wall.nx+v.z*wall.nz;if(into<0){
   if(wall.other){const o=wall.other,s1=mass(c)/(mass(c)+mass(o)),J=-1.35*into;v.x+=wall.nx*J*(1-s1);v.z+=wall.nz*J*(1-s1);
     if(o===ie){nt+=(wall.nx*ze(rtYaw())+wall.nz*wt(rtYaw()))*J*s1*.8;dent(ie,wall,J*s1);recoil(ie,{...wall,nx:-wall.nx,nz:-wall.nz},J*s1)}
     else if(!chassis(o).tumble&&J>5){const e=chassis(o);e.vx=-wall.nx*J*s1;e.vz=-wall.nz*J*s1;e.free=1.2;crashWorld.moving.add(o)}}
   else{const give=breakSurface(wall,-into,s);v.x-=wall.nx*into*(give||1.4);v.z-=wall.nz*into*(give||1.4);if(!give)w.multiplyScalar(.7)}
   dent(c,wall,jt(16,-into))}
   p.x+=wall.nx*jt(.12,wall.depth);p.z+=wall.nz*jt(.12,wall.depth)}
 const drag=Math.exp(-dt*(touch?.7:.05));w.multiplyScalar(drag);if(touch){const k=Math.exp(-dt*.9);v.x*=k;v.z*=k}
 c.position.copy(p).add(Ci(0,-bodyCOM,0).applyQuaternion(q));m.y=0;
 const calm=v.lengthSq()+w.lengthSq()*2;b.still=calm<.9&&touch>1?b.still+dt:0;
 if(b.still>.35||b.t>9){
   const up=Ci(0,1,0).applyQuaternion(q).y;m.tumble=null;m.g=null;m.vy=m.yawRate=m.slip=0;m.springs?.forEach(k=>k.v=k.d=0);
   if(up>.72){c.rotation.set(0,yaw,0,'YXZ');c.position.y=groundAt(p.x,p.z);c.velocity=c.speed=0}
   else{c.overturned=true;c.velocity=c.speed=0;S.rideHP[c.idKey]=jt(xi(c),18);c.brake(false);if(c.cop)copDown(c,'rolled')}
   crashWorld.moving.delete(c)
 }
}
const rtYaw=()=>ie.rotation.y;
// Bumpers, bonnets and mirrors come off in the hits that would take them off.
let bumperShape=null,bonnetShape=null;
function curvedSheet(w,d,rise,n=10){
 const p=[],ix=[];for(let j=0;j<=3;j++)for(let i=0;i<=n;i++){const u=i/n*2-1,v=j/3*2-1;p.push(u*w,rise*(1-u*u)+.035*ze(v*3),v*d-(1-u*u)*rise*.7)}
 for(let j=1;j<=3;j++)for(let i=1;i<=n;i++){const a=j*(n+1)+i,b=a-n-1;ix.push(b-1,b,a,a,a-1,b-1)}
 const g=new $n();g.setAttribute('position',new attrType(new Float32Array(p),3));g.setAttribute('uv',new attrType(new Float32Array(p.length/3*2),2));g.setIndex(ix);g.computeVertexNormals();return g
}
function shed(c,h,dv,scene){
 if(dv<8||!c.shell||c.lineName==='Shuttle'&&dv<14)return;
 const m=chassis(c),a=c.rotation.y,x=h.x-c.position.x,z=h.z-c.position.z,lz=x*ze(a)+z*wt(a),lx=x*wt(a)-z*ze(a),end=Math.sign(lz)||1;
 const lost=m.lost??={},drop=(key,geo,mat,px,py,pz,r,kg)=>{if(lost[key])return;lost[key]=true;
   const node=new Dn(geo,mat);node.position.copy(Ci(px,py,pz).applyQuaternion(c.quaternion).add(c.position));node.rotation.y=a;throwBody(node,r,kg,{...h,target:{},x:h.x,z:h.z},jt(20,dv*1.1),scene);
   const q=crashWorld.pieces.at(-1);q.life=9;q.shared=true;const [vx,vz]=motion(c,c===ie?nt:c.velocity||0,a);q.vel.x+=vx*.45;q.vel.z+=vz*.45;q.vel.y+=1.5};
 bumperShape??=curvedSheet(.9,.13,.22);bonnetShape??=curvedSheet(.72,.58,.09);
 if(ot(lz)>1.4){
   drop('bumper'+end,bumperShape,c.paint,0,.45,end*2.5,.14,18);
   if(dv>10&&end<0)m.dark=true;
   if(dv>15&&end<0)drop('bonnet',bonnetShape,c.paint,0,1.05,-1.6,.2,24)
 }else if(dv>9){const sd=Math.sign(lx)||1;drop('mirror'+sd,A,rubble(0x23262b),sd*1.02,1.07,-.82,.1,3);if(crashWorld.pieces.at(-1))crashWorld.pieces.at(-1).node.scale.set(.22,.15,.16)}
}
// A yielding spring lattice over each end of the vehicle. Nodes move
// along the crush axis. Elastic strain couples the nearest neighbours,
// plastic rest offsets retain folds after the oscillation dies away.
function dent(c,h,dv){
 if(!c.shell||c.bike||dv<4)return;
 const a=c.rotation.y,x=h.x-c.position.x,z=h.z-c.position.z;
 const localX=x*wt(a)-z*ze(a),localZ=(x*ze(a)+z*wt(a))/c.shell.scale.z;
 const sideNormal=ot((h.nx||0)*wt(a)-(h.nz||0)*ze(a));
 const sideHit=ot(localZ)<1.12||sideNormal>.76&&ot(localZ)<2.38;
 if(sideHit) return doorStrike(c,localX,localZ,h.y??.62,dv);
 const m=chassis(c),end=Math.sign(localZ);
 if(!m.skin){
   m.skin=[];m.grids=new Map();m.trim=[];
   // Keep license plates, brightwork, lamps and halos on the displaced fascia.
   const addTrim=obj=>{if(ot(obj.position.z)>2.37&&obj.position.y<1.35)
     m.trim.push({obj,start:obj.position.clone()})};
   for(const obj of c.shell.children)addTrim(obj);if(c.skirt)c.skirt.visible=false;
   for(const group of [c.lights,c.shell.fxLenses])for(const obj of group?.children||[])addTrim(obj);
   for(let obj of [...(c.panels||c.shell.children),...(c.roadModel?.children||[]),...(c.lights?.children||[]).filter(o=>o.name==='racetrack')]){
     if(!obj.geometry?.attributes.position||obj.geometry.userData.panes?.length||obj.material===c.smoke||obj.position.lengthSq()>.001)continue;
     const source=obj.geometry,raw=source.attributes.position,slots=[];
     for(let i=0;i<raw.count;i++){
       const z=raw.getZ(i);if(ot(z)<=1.18)continue;
       const u=Dt((raw.getX(i)+1.1)*4.54545,0,9.9999),v=Dt((ot(z)-1.18)*4.05,0,5.9999);
       slots.push(i,Math.floor(u)+11*Math.floor(v),u%1,v%1,Math.sign(z))
     }
     if(slots.length){
       obj.geometry=source.clone();
       m.skin.push({obj,source,slots:new Float32Array(slots)})
     }
   }
 }
 if(!m.grids.has(end))m.grids.set(end,Array.from({length:77},()=>({u:0,v:0,rest:0})));
 const grid=m.grids.get(end);
 for(let i=0;i<77;i++){
   const j=i%11,k=Math.floor(i/11),off=(j-5)*.22-localX;
   grid[i].v+=jt(19,(dv-3)*.40)*Math.exp(-off*off/(.62+dv*.033))*(k/6)**1.4
 }
 m.frame=0;m.flexTime=.83;crashWorld.moving.add(c);skinStep(c,1/120)
}
// Body percentage and bodywork agree. Every point of damage is booked to the end that took it,
// and that end is held at least as crushed as its share of the loss.
function showWear(c,h,loss){
 if(!c.shell||c.bike||loss<=0||c.lineName==='Shuttle')return;
 const m=chassis(c),a=c.rotation.y,x=h.x-c.position.x,z=h.z-c.position.z,lz=x*ze(a)+z*wt(a),lx=Dt(x*wt(a)-z*ze(a),-.9,.9),w=m.wear??={'-1':0,'1':0,side:0},end=lz<0?-1:1;
 if(ot(lz)<1.1){w.side+=loss;if(w.side>(m.sideShown||0)+9){m.sideShown=w.side;doorStrike(c,Math.sign(lx||1)*.95,lz,.62,jt(16,6+w.side*.2))}return}
 w[end]+=loss;const goal=jt(.62,.06+w[end]*.0088);
 if(!m.grids?.has(end))dent(c,{x:c.position.x+ze(a)*2.4*end+wt(a)*lx,z:c.position.z+wt(a)*2.4*end-ze(a)*lx,nx:-ze(a)*end,nz:-wt(a)*end},4.2);
 const grid=m.grids?.get(end);if(!grid)return;
 for(let i=0;i<77;i++){const j=i%11,k=Math.floor(i/11),off=(j-5)*.22-lx*.7,f=goal*Math.exp(-off*off/1.9)*(k/6)**1.25*(.86+.14*ze(j*2.1+k));if(f>grid[i].rest)grid[i].rest=f}
 m.flexTime=lt(m.flexTime||0,.55);crashWorld.moving.add(c);
 if(w[end]>34){m.lost??={};if(!m.lost['bumper'+end])shed(c,{...h,nx:-ze(a)*end,nz:-wt(a)*end,x:c.position.x+ze(a)*2.4*end,z:c.position.z+wt(a)*2.4*end},9,s)}
}
function doorStrike(c,x,z,y,dv){
 const m=chassis(c);
 // A yielding, local transverse fold. Apply the same displacement to each
 // render level and retain the undamaged reference for full repairs.
 const side=x<0?-1:1, depth=Dt((dv-3)*.021,.03,.33);
 const list=m.doors??=new Map();
 for(const o of [...(c.panels||[]),...(c.roadModel?.children||[])]){
   if(!o.geometry||o.material===c.smoke||o.geometry.userData.panes?.length||o.position.lengthSq()>.001)continue;
   if(!list.has(o)){
      list.set(o,m.skin?.find(t=>t.obj===o)?.source||o.geometry);o.geometry=o.geometry.clone();
      let slot=m.skin?.find(t=>t.obj===o);
      if(slot)slot.source=o.geometry.clone()
   }
   const apply=g=>{
     const p=g.attributes.position;
     for(let i=0;i<p.count;i++){
       const X=p.getX(i),Y=p.getY(i),Z=p.getZ(i);
       if(X*side<.54||Y>1.17||ot(Z-z)>1.26)continue;
       const dy=Y-Dt(y,.41,.77),dz=Z-z;
       const d=depth*Math.exp(-dz*dz*2.6-dy*dy*6.8)*Dt((X*side-.54)*3.6,0,1)*Dt((1.17-Y)*5,0,1);
       const crease=.74+.31*wt(16*dy-3*dz)+.08*ze(31*dz);
       p.setXYZ(i,side*lt(.54,side*X-d*crease),Y+.088*d*ze(17*dz),Z-.114*dz*d)
     }
     p.needsUpdate=true;fastNormals(g)
   };
   apply(o.geometry);let slot=m.skin?.find(t=>t.obj===o);if(slot)apply(slot.source)
 }
 scuffHC(c,side,z,y,depth);
}
function scuffHC(c,side,z,y,depth){
 const m=chassis(c),slot=m.scars??=[];
 // Trace horizontal paint scrapes along the closest vertices of the folded door.
 const panel=c.panels.find(o=>o.material===c.paint);
 if(!panel)return;
 const p=panel.geometry.attributes.position,vertices=[],idx=[];
 for(let line=0;line<5;line++){
   let base=vertices.length/3;
   for(let n=0;n<=11;n++){
     const off=(n/11-.5)*(.32+depth*1.48+.16*wt(line));
     const py=Dt(y,.45,.74)+.039*(line-2)+.12*off+.012*ze(n*1.3+line);
     let best=.082,px=.66;
     for(let i=0;i<p.count;i++){
       const x=p.getX(i)*side;if(x<.58)continue;
       let dist=(py-p.getY(i))**2+(z+off-p.getZ(i))**2;
       if(dist<best){best=dist;px=x}
     }
     for(let d of [-1,1])vertices.push(side*(px+.016),py+d*.012*ze(Ke*n/11),z+off);
     if(n){let j=base+2*n;idx.push(j-2,j-1,j,j,j-1,j+1)}
   }
 }
 const geo=new $n();geo.setAttribute('position',new attrType(new Float32Array(vertices),3));geo.setIndex(idx);geo.computeVertexNormals();
 const o=new Dn(geo,scarMat);c.shell.add(o);slot.push(o);
 if(slot.length>5){let old=slot.shift();old.removeFromParent();old.geometry.dispose()}
}
const scarMat=new Vn({color:0x95989b,metalness:.56,roughness:.61,side:Kn});
function skinStep(c,dt){
 const m=chassis(c);if(!(m.flexTime>0))return false;
 for(let grid of m.grids.values()){
   for(let i=11;i<77;i++){
     const n=grid[i],j=i%11;
     const bend=(j?grid[i-1].u:n.u)+(j<10?grid[i+1].u:n.u)+grid[i-11].u+(grid[i+11]?.u??n.u)-4*n.u;
     n.v+=(190*bend-175*(n.u-n.rest)-12*n.v)*dt
   }
   for(let n of grid){
     n.u=Dt(n.u+n.v*dt,0,.72);
     if(n.u-n.rest>.043)n.rest=jt(.64,n.u-.043)
   }
 }
 m.flexTime-=dt;m.frame-=dt;
 if(m.frame>0&&m.flexTime>0)return true;
 m.frame=1/24;
 for(const {obj,start} of m.trim){
   const end=Math.sign(start.z),g=m.grids.get(end);if(!g)continue;
   const bend=g[66+Dt(Ii(5+start.x*4.55),0,10)].u;
   obj.position.z=start.z-end*bend;obj.position.y=start.y+.08*bend
 }
 const last=m.flexTime<=0,far=!last&&Un(c.position,e.position)>40;
 if(far)return true;
 for(const {obj,source,slots} of m.skin){
   if(!last&&!(obj.visible&&obj.parent.visible))continue;     // the hidden LOD catches up on the final frame
   const raw=source.attributes.position.array,attr=obj.geometry.attributes.position,pos=attr.array;
   for(let k=0;k<slots.length;k+=5){
     const i=slots[k]*3,j=slots[k+1],u=slots[k+2],v=slots[k+3],end=slots[k+4],g=m.grids.get(end);
     if(!g)continue;
     const d=(g[j].u*(1-u)+g[j+1].u*u)*(1-v)+(g[j+11].u*(1-u)+g[j+12].u*u)*v;
     const x=raw[i],y=raw[i+1],z=raw[i+2],f=Dt((y-.26)*1.7,0,1);
     const crease=Math.exp(-(((ot(z)-1.94+.09*x)/.27)**2));
     const fold=(.065+.82*crease+.105*ze(19*ot(z)+x*2.9))*f;
     pos[i]=x*(1-.13*d);pos[i+1]=y+d*(fold+.04);pos[i+2]=z-end*d
   }
   attr.needsUpdate=true;
   if(last||obj.material===c.paint)fastNormals(obj.geometry)
 }
 return m.flexTime>0
}
// Area-weighted normals on the raw arrays, about eight times quicker than the generic path.
function fastNormals(g){
 const p=g.attributes.position.array,n=g.attributes.normal.array,ix=g.index.array;n.fill(0);
 for(let i=0;i<ix.length;i+=3){
  const a=ix[i]*3,b=ix[i+1]*3,c=ix[i+2]*3,ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2],vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2];
  const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;n[a]+=x;n[a+1]+=y;n[a+2]+=z;n[b]+=x;n[b+1]+=y;n[b+2]+=z;n[c]+=x;n[c+1]+=y;n[c+2]+=z
 }
 for(let i=0;i<n.length;i+=3){const l=Math.sqrt(n[i]*n[i]+n[i+1]*n[i+1]+n[i+2]*n[i+2])||1;n[i]/=l;n[i+1]/=l;n[i+2]/=l}
 g.attributes.normal.needsUpdate=true
}
function repairShell(c){
 const m=c.hcDynamics;if(!m)return;
 for(let part of m.skin||[]){part.obj.geometry.dispose();part.obj.geometry=part.source}
 for(const [o,g] of m.doors||[]){if(o.geometry!==g)o.geometry.dispose();o.geometry=g}
 for(const o of m.scars||[]){o.removeFromParent();o.geometry.dispose()}
 m.scars=null;m.doors=null;if(c.skirt)c.skirt.visible=true;
 if(m.window){m.window.obj.geometry.dispose();m.window.obj.geometry=m.window.raw;m.window=null}
 for(const t of m.trim||[])t.obj.position.copy(t.start);
 m.trim=null;m.skin=null;m.grids=null;m.flexTime=0
}
// Convex Voronoi cells clipped by every perpendicular bisector. Seeds
// cluster toward the impact. Distances are in physical pane coordinates.
function voronoi(w,h,u,v,count,rand=Math.random){
 const seeds=[[u*w,v*h]];
 for(let i=1;i<count;i++){
    const r=i%3?1:.32;
    seeds.push([(u+(rand()-u)*r)*w,(v+(rand()-v)*r)*h])
 }
 return seeds.map(([x,y],i)=>{
   let poly=[[0,0],[w,0],[w,h],[0,h]];
   for(let j=0;j<seeds.length&&poly.length;j++){
     if(i===j)continue;
     const [a,b]=seeds[j],dx=a-x,dy=b-y,k=(a*a+b*b-x*x-y*y)*.5;
     const next=[];
     for(let t=0;t<poly.length;t++){
       const p=poly[t],q=poly[(t+1)%poly.length];
       const d=p[0]*dx+p[1]*dy-k,e=q[0]*dx+q[1]*dy-k;
       if(d<=0)next.push(p);
       if((d<=0)!==(e<=0))next.push([p[0]+(q[0]-p[0])*d/(d-e),p[1]+(q[1]-p[1])*d/(d-e)])
     }
     poly=next
   }
   return poly.map(([a,b])=>[a/w,b/h])
 })
}
const glints=[];
function shatterPane(hit,speed,scene,point,u,v,n){
 const w=point(0,.5).distanceTo(point(1,.5)),h=point(.5,0).distanceTo(point(.5,1));
 for(const poly of voronoi(w,h,Dt(u,.08,.92),Dt(v,.08,.92),n)){
    if(poly.length<3)continue;
    const pts=poly.map(([x,y])=>point(x,y)),center=Ci(0,0,0);
    for(let p of pts)center.add(p);center.multiplyScalar(1/pts.length);
    const g=new $n(),idx=[];
    for(let i=1;i<pts.length-1;i++)idx.push(0,i,i+1);
    g.setFromPoints(pts.map(p=>p.sub(center).multiplyScalar(.80)));g.setIndex(idx);g.computeVertexNormals();
    const j=Math.floor(Math.random()*3);
    const mat=glints[j]??=new Vn({color:[0xa9c6c8,0xe8f4f4,0x6d9a98][j],roughness:.06,metalness:.55,emissive:0x070d0f,side:Kn,transparent:true,opacity:.40,depthWrite:false});
    const node=new Dn(g,mat);node.position.copy(center);
    throwBody(node,.04,.08,hit,speed,scene,true)
 }
}
function glassImpact(c,h,dv,scene){
 if(c.bike||!c.shell||dv<10.5)return;
 const obj=c.shell.children.find(o=>o.geometry?.userData?.panes?.length);
 if(!obj)return;
 const state=chassis(c),a=c.rotation.y,x=h.x-c.position.x,z=h.z-c.position.z;
 const lx=wt(a)*x-ze(a)*z,lz=ze(a)*x+wt(a)*z;
 const face=(h.nx!=null?ot(h.nx*ze(a)+h.nz*wt(a))>.7:ot(lz)>1.45)?(lz<0?'front':'rear'):(lx<0?'left':'right');
 const raw=state.window?.raw||obj.geometry,panes=raw.userData.panes;
 const pane=panes.filter(p=>p.face===face).sort((a,b)=>ot(a.z-lz)-ot(b.z-lz))[0];
 if(!pane||state.window?.missing.has(pane))return;
 if(!state.window){state.window={raw,missing:new Set(),obj};obj.geometry=raw.clone()}
 state.window.missing.add(pane);
 const ix=raw.index.array,keep=[];
 for(let i=0;i<ix.length;i+=3){
   let cut=false;
   for(let q of state.window.missing)if(i>=q.start&&i<q.end){cut=true;break}
   if(!cut)keep.push(ix[i],ix[i+1],ix[i+2])
 }
 obj.geometry.setIndex(keep);
 c.shell.updateWorldMatrix(true,false);
 const sample=(u,v)=>{
   const x=u*pane.nu,y=v*pane.nv,i=jt(pane.nu-1,Math.floor(x)),j=jt(pane.nv-1,Math.floor(y));
   const idx=pane.base+i+j*(pane.nu+1);
   const row=k=>new Sn().fromBufferAttribute(raw.attributes.position,k).lerp(new Sn().fromBufferAttribute(raw.attributes.position,k+1),x-i);
   return row(idx).lerp(row(idx+pane.nu+1),y-j).applyMatrix4(c.shell.matrixWorld)
 };
 shatterPane(h,dv,scene,sample,ot(lz)>1.45?.5+lx*.42:.5,.35,46)
}
function shopPane(x,z,yaw){
 const sn=ze(yaw),cs=wt(yaw),p=crashBox(x,z,ot(cs)*1.28+ot(sn)*.028,ot(sn)*1.28+ot(cs)*.028,'glass');
 p.breakAt=6;p.pane=(u,v)=>Ci(x+cs*(u-.5)*2.56,.49+v*2.1,z-sn*(u-.5)*2.56);
 p.fittings=[];crashWorld.windows.push(p);return p
}
// Tire contact ribbons are painted between successive wheel patches, only
// during actual side slip or a locked-wheel slide. Smoke inherits road wind.
const rubberFX={marks:[],puffs:[],limit:230};
// Light-grey rubber mist has its own soft density map. The soot texture
// used in explosions is too dark for a skid over shaded asphalt.
function tireMist(){
 return rubberFX.map??=printSurface(128,128,(ctx,w,h)=>{
   for(let i=0;i<36;i++){
     const r=16+13*wt(4.62*i),x=64+31*ze(2.83*i),y=64+30*wt(i*1.7);
     const t=ctx.createRadialGradient(x,y,0,x,y,r);
     t.addColorStop(0,'rgba(255,255,255,.66)');t.addColorStop(.63,'rgba(234,241,246,.25)');t.addColorStop(1,'rgba(236,242,247,0)');
     ctx.fillStyle=t;ctx.fillRect(0,0,w,h)
   }
 })
}
function removeRubber(rec){
 rec.node.removeFromParent();rec.node.material.dispose()
}
function clearRubber(){
 for(const list of [rubberFX.marks,rubberFX.puffs]){for(const k of list)removeRubber(k);list.length=0}
}
// Smoke has no light of its own. It takes the colour of the hour.
const smokeLight=()=>[[.92,.82,.72],[.88,.90,.94],[.50,.38,.42],[.23,.20,.20],[.72,.60,.60]][crashWorld.trial?1:lt(0,sceneNow)];
function ageRubber(dt){
 for(const list of [rubberFX.marks,rubberFX.puffs])for(let i=list.length-1;i>=0;i--){
   const k=list[i],o=k.node;
   k.age+=dt;const u=k.age/k.life;
   if(u>=1){removeRubber(k);list.splice(i,1);continue}
   if(k.fume){
     o.position.x+=k.wind*dt;o.position.y+=(.53+.32*u)*dt;
     o.scale.setScalar((.94+2.33*u)*k.size);o.material.rotation+=dt*k.wind;
     o.material.opacity=k.alpha*(1-u)**1.64*jt(1,.56+u*6)
   }else o.material.opacity=k.alpha*jt(1,(1-u)*4)
 }
}
function markRubber(car,scene,dt,speed,scroll,braking){
 if(car.bike||!scene||dt<=0)return;
 const m=chassis(car),a=car.rotation.y,sn=ze(a),cs=wt(a),p=car.position;
 const slip=ot(m.slip),lock=braking||m.lock>0;
 m.lock=lt(0,m.lock-dt);
 const intensity=Dt(lt((slip-.55)*.36,lock?ot(speed)*.103:0),0,1);
 const active=m.y<.014&&intensity>.08&&Hi(speed,slip)>.95;
 if(!active){m.patches=null;return}
 const tr=m.patches??=[null,null];m.hazeTime=(m.hazeTime||0)-dt;
 for(let i=0;i<2;i++){
   const t=tuneHC(car),side=i?t.track:-t.track,x=p.x+cs*side+sn*1.48*t.z,z=p.z-sn*side+cs*1.48*t.z;
   const last=tr[i];if(last)last.z+=scroll;
   const dx=last?x-last.x:0,dz=last?z-last.z:0,l=Hi(dx,dz);
   if(last&&l<.21)continue;
   if(last&&l<4.5){
     const black=new Gn({color:0x100f10,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-3});
     const node=new Dn(A,black);node.position.set((x+last.x)*.5,p.y+.072,(z+last.z)*.5);node.rotation.order='YXZ';node.rotation.x=-car.rotation.x;
     node.scale.set(.225+.075*intensity,.004,l+.025);node.rotation.y=hi(dx,dz);
     black.opacity=.42+.45*intensity;scene.add(node);node.renderOrder=1;
     const list=rubberFX.marks;if(list.length>=rubberFX.limit)removeRubber(list.shift());
     list.push({node,alpha:black.opacity,age:0,life:12,highway:scene!==s})
   }
   tr[i]={x,z};
   if(m.hazeTime<=0&&intensity>.16){
     const node=spr(scene,tireMist(),6,0xf1f5ff);node.material.color.setRGB(...smokeLight());
     node.position.set(x+(i?.11:-.11),p.y+.30,z);node.scale.setScalar(.48);node.material.opacity=.22;
     const list=rubberFX.puffs;if(list.length>=44)removeRubber(list.shift());
     list.push({node,alpha:.38+.34*intensity,age:0,life:1.26+Math.random()*.44,wind:(i?1:-1)*(.43+Math.random()*.52),size:.8+.55*Math.random(),fume:true,highway:scene!==s})
   }
 }
 if(m.hazeTime<=0)m.hazeTime=.095
}
// A corrugated W-beam. Plastic yield varies across the span. Both
// anchored ends remain attached when the center mounting hardware tears.
const steelPalette=[];
function railFinish(i){
 return steelPalette[i]??=new Vn({color:[0xa6a39a,0x57534e,0xe59b31,0x383634,0xd3d1c9][i],metalness:i===2?.35:.71,roughness:.34,side:Kn})
}
function steelBarrier(x,z){
 const q=crashBox(x,z,3.16,.145,'rail');q.guard=true;q.parts=[];q.flex=[];q.clips=[];
 const block=(i,a,b,c,w,h,d)=>{
   let obj=new Dn(A,railFinish(i));obj.scale.set(w,h,d);obj.position.set(x+a,b,z+c);obj.receiveShadow=obj.castShadow=true;
   s.add(obj);q.parts.push(obj);return obj
 };
 for(let offset of [-2.98,-1.55,0,1.55,2.98]){
   let post=block(1,offset,.62,-.21,.16,1.24,.2);
   let cap=block(4,offset,1.26,-.21,.19,.055,.23);
   for(let node of [post,cap])q.flex.push({node,start:node.position.clone()});
   for(let y of [.48,1.01]){
     const bolt=block(4,offset,y,.11,.075,.075,.051);q.flex.push({node:bolt,start:bolt.position.clone()})
   }
 }
 for(let h of [.47,1.01]){
   const xyz=[],ix=[];
   for(let i=0;i<=48;i++)for(let j=0;j<9;j++){
     const a=i*9+j;xyz.push((i/48-.5)*6.28,h+(j-4)*.058,[0,.09,.118,.053,0,.053,.118,.09,0][j]);
     if(i&&j)ix.push(a-10,a-1,a,a,a-9,a-10)
   }
   let g=new $n();g.setAttribute('position',new attrType(new Float32Array(xyz),3));g.setIndex(ix);g.computeVertexNormals();
   const beam=new Dn(g,railFinish(0));beam.position.set(x,0,z);s.add(beam);beam.castShadow=beam.receiveShadow=true;
   q.parts.push(beam);q.flex.push({beam,raw:xyz})
 }
 for(let end of [-2.68,2.68])for(let j=0;j<4;j++){
   block(j%2?3:2,end-.24+.16*j,1.01,.132,.165,.38,.038).rotation.z=-.36
 }
 crashWorld.props.push(q);return q
}
function strikeGuard(q,h,v,scene){
 if(v<3||q.yield)return;
 q.yield=Dt(v/31,.15,1);q.age=0;q.direction=Math.sign(h.nz)||1;q.offset=h.x-q.x;
 if(v<10)return;
 for(let i=0;i<13;i++){
   const strip=i<6;
   const g=new ss(strip?.28+Math.random()*.28:.088,strip?.075:.062,strip?.039:.092,4,1,1);
   let p=g.attributes.position;for(let j=0;j<p.count;j++)p.setZ(j,p.getZ(j)+p.getX(j)**2*.95);
   g.computeVertexNormals();
   const node=new Dn(g,railFinish(i%3===0?1:4));node.userData.scrap=true;
   node.position.set(h.x+Math.random()*1.8-.9,.44+.67*Math.random(),h.z+.15);
   throwBody(node,.058,1.6,h,v,scene);
   const d=crashWorld.pieces.at(-1);d.vel.z*=-.55;d.vel.x+=(i%2?1:-1)*2.8
 }
}
function bendGuard(q,dt){
 if(!q?.yield||q.age>1.1)return;q.age+=dt;
 const f=q.yield*(1-Math.exp(-q.age*9)*wt(18*q.age));
 const bow=x=>f*Math.exp(-(((x-q.offset)*.74)**2))*(1-(x/3.15)**2);
 for(let part of q.flex){
   if(part.beam){
     const g=part.beam.geometry,p=g.attributes.position;
     for(let j=0;j<p.count;j++){
       const [x,y,z]=[part.raw[3*j],part.raw[3*j+1],part.raw[3*j+2]],d=bow(x);
       p.setXYZ(j,x,y-.19*d,z-q.direction*d*(.74+.084*wt(8*x)+.05*ze(22*y)))
     }
     p.needsUpdate=true;g.computeVertexNormals()
   }else{
     const a=part.start,d=bow(a.x-q.x)*a.y;
     part.node.rotation.x=-q.direction*.59*d;part.node.position.z=a.z-q.direction*.74*d;part.node.position.y=a.y-.13*d
   }
 }
}

  function bodyBox(car,x,z,yaw){
    const sn=ze(yaw),cs=wt(yaw),offset=car.tuneHC?.hullO||0;
    return {x:x+sn*offset,z:z+cs*offset,sn,cs,cut:car.bike?.095:.16,w:car.bike?.327:car.tuneHC?.half??.98,h:car.bike?1.076:car.tuneHC?.hullH?car.tuneHC.hullH:car.tuneHC?car.tuneHC.z*2.60:car.lineName==="Shuttle"?3.175:car.lineName?2.60:car.muscle?2.394:2.255}
  }
  function penetration(a,b){
    let dx=b.x-a.x,dz=b.z-a.z;
    const cos=ot(a.sn*b.sn+a.cs*b.cs),sin=ot(a.sn*b.cs-a.cs*b.sn);
    return jt(a.w+b.w*cos+b.h*sin-ot(dx*a.cs-dz*a.sn),a.h+b.h*cos+b.w*sin-ot(dx*a.sn+dz*a.cs),
      b.w+a.w*cos+a.h*sin-ot(dx*b.cs-dz*b.sn),b.h+a.h*cos+a.w*sin-ot(dx*b.sn+dz*b.cs))
  }
  function nearestBody(a,x,z){
    const dx=x-a.x,dz=z-a.z;
    const u=Dt(dx*a.cs-dz*a.sn,-a.w,a.w),v=Dt(dx*a.sn+dz*a.cs,-a.h,a.h);
    return Ci(a.x+u*a.cs+v*a.sn,.47,a.z-u*a.sn+v*a.cs)
  }
  function carContact(car,x,z,angle,oldPose){
    return roadHit(car,bodyBox(car,x,z,angle),oldPose)
  }
// City handling. Speeds in m/s, yaw in rad/s. Substep the controls as well
// as the sweeping hull so a long render frame cannot multiply a steering tap.
function dp(a,u,g,b){
 if(ie.bike)return driveStepHC(a,u,g,b);
 const car=ie,steps=Math.max(1,Math.ceil(a*120-.000001));
 for(let i=0;i<steps&&ie===car&&!ended;i++){
   driveStepHC(a/steps,u,g,b);
   if(car.pedImpact===Ae||car.hcDynamics?.hitStamp===Ae)break
 }
}
const motorHC={
 // launch traction m/s2, wheel power W/kg, top speed m/s without nitrous
 Demon:[15.4,405,98],Coyote:[11.9,292,86],Fang:[12.5,338,94],Pulse:[10.7,240,79],
 Torque:[12.4,322,91],Regent:[9.7,232,77],Summit:[8.9,206,71],Shuttle:[6.1,112,46],
 Classic:[11.0,262,82],Fastback:[13.2,318,90],Limo:[8.2,176,68],Rally:[12.6,262,80],Lowline:[9.0,190,68],Starfin:[9.2,200,70],
 Turbine:[13.6,420,102],Venom:[13.0,365,96],Kaido:[12.0,296,86],Sovereign:[10.4,250,80],Speedster:[11.2,238,78],Baron:[9.2,206,66],Baja:[10.2,232,72],Van:[8.1,160,62],
 Cab:[8.7,182,67],Pickup:[9.1,200,70],Estate:[8.9,196,71],Patrol:[12.3,305,89]
};
// The figure on the car screen: what it does on Route 62 as built, gas only. checks.txt drives all 25 to prove it.
const topShown=kind=>Math.floor(motorHC[kind][2]*2.237*.925);
// Engine output falls once the body is badly hurt.
const engineHealth=c=>.62+.38*Dt(xi(c)/45,0,1);
function cityGrip(c,dt,v,want,rate,brake,wet,boost,hand){
 const m=chassis(c),speed=ot(v),load=m.y<.05;
 // Downforce grows with the square of speed. A burst tire keeps 55% of its grip.
 const setup=tuneHC(c),aero=.95*jt(1,(speed/72)**2),budget=setup.grip*(1.27+aero)*(1-.40*wet)*(m.flat?.55:1)*(m.recoil>0?.3:1);
 // Share the contact patch. Ease back on power at full lock while
 // preserving the mechanical brake and separate rear wheel lock.
 const demand=Dt(ot(rate)*speed/budget,0,1);
 const forwardCap=m.recoil>0?4.6:brake?setup.brake*(1.34+aero*.5)*(1-.4*wet)*(m.flat?.7:1):budget*(1-.54*demand*demand);
 const tire=load?Dt((want-v)/dt,-forwardCap,forwardCap):0;
 const accel=tire+(boost&&load&&!brake?lt(0,jt((want-v)/dt-tire,9))*(1-demand*.75):0);
 const along=v+accel*dt;
 const usage=Dt(ot(tire)/budget,0,.99);
 const grip=budget*Math.sqrt(1-usage*usage)*(hand?.30+.70*Dt((5-speed)/5,0,1):1);
 // The steering rack asks for yaw, the tires determine how far the body
 // can actually rotate. A small excess gives a recoverable slide.
 const ceiling=budget/(lt(2,speed))*(hand?1.92*setup.tail:1.12+.24*wet+.16*Dt((20-speed)/12,0,1)+(setup.tail-1)*.62);
 const desired=load?Dt(rate,-ceiling,ceiling):0;
 const response=(!rate||rate*(m.turn||0)<0?13:9)*setup.rack;
 m.turn=((m.turn||0)+(desired-(m.turn||0))*(1-Math.exp(-response*dt)));
 if(speed<.16&&!rate||ot(m.turn)<.00001)m.turn=0;
 const angle=m.turn*dt,side=m.slip*wt(angle)+along*ze(angle);
 const next=along*wt(angle)-m.slip*ze(angle);
 const scrub=load?Dt(-side,-grip*dt,grip*dt):0;
 m.slip=side+scrub;
 if(ot(m.slip)<.001)m.slip=0;
 m.skid=Dt((ot(m.slip)-.42)/4.5,0,1);
 m.driveForce=accel;m.cornerForce=scrub/dt;
 return [next,m.turn]
}
function groundSpeedHC(){return Hi(nt,ie?.hcDynamics?.slip||0)}

  function driveStepHC(a, u, g, b) {
    if (xi(ie) <= 0) {
      ((Hs = !1), (nt = 0), (Fe.rpm = 0), (Fe.spin = 0));
      return;
    }
    if(!ie.bike){
      const d=ot(g);g=Math.sign(g)*Dt((d-.075)/.925,0,1);
    }
    g=boostGas(g);
    let y = uu(a,g),
      L = !!ie.bike,
      I = Fe,
      C = ot(nt),
      X = !!(kt[" "] || kt.shift),
      G = X && g > 0.42 && C < 2.5,
      K = g * nt < (L?-.07:-.0001),
      de = X || K;
    ((I.load += (lt(0, K ? 0 : ot(g)) - I.load) * (1 - Math.exp(-11 * a))),
      !K && ot(g) < 0.09 && (I.revlock = 0),
      K && (I.revlock = L?.18:g<0?.38:.14),
      (I.revlock = lt(0, I.revlock - a)));
    const stick=Dt((ot(u)-.09)/.91,0,1);
    const input=Math.sign(u)*stick*(.72+.28*stick)*(.85+.15*stick**4);
    const low=Dt((C-4)/10,0,1);
    const tune=L?null:tuneHC(ie);
    const limit=(L?.65:.62*tune.rack)/(1+(L?.002:.00225)*C*C);
    const z=-input*limit*(1-.42*(ie.lift||0));
    const rise=L?9-3.2*low:(13-4*low)*tune.rack;
    const response=!stick||I.steer*z<0?24:rise*.92;
    I.steer+=(z-I.steer)*(1-Math.exp(-response*a));
    if(!stick&&ot(I.steer)<.0006)I.steer=0;
    const [grab,watts,top0]=motorHC[ie.lineName]||[9,190,68],flat=!!chassis(ie).flat,top=flat?jt(41,top0*.5):top0;
    const roof=L?71:top;
    // Progressive drag and rising gears prevent a second launch at speed.
    const q9=Dt((C-36)/30,0,1),pull=watts*(1+1.15*q9*q9*(3-2*q9)),drive=jt(grab,pull/lt(6,C))*tune.torque*engineHealth(ie),drag=pull/top0*(C/top0)**5*(flat?3:1);
    const retard=L?(X?34:27*ot(g)):(X?jt(9.5,tune.brake*.75):tune.brake*1.4*ot(g));
    let q=de?-Math.sign(nt)*jt(C/a,retard):
      ot(g)>.01&&!I.revlock?g*(g>0?drive:L?8.5:6.4):0;
    if(y&&!de)q+=12;
    // Gravity along the slope, then the free-rolling recoil after a hit.
    if(C>2)q-=GRAVITY*ze(ie.rotation.x)*Math.sign(nt)*(chassis(ie).y<.05?.7:0);
    const bounced=chassis(ie).recoil>0;if(bounced){chassis(ie).recoil-=a;q=-Math.sign(nt)*jt(C/a,3.4)}
    const se=.4+drag+(!g&&!de?jt(.94,C*.17):0);
    let he=Dt(nt+q*(I.shift>0&&!de&&!bounced?.5:1)*a,jt(-9.5,nt),y?roof*1.13:lt(C-6*a,roof));
    he-=Math.sign(he)*jt(ot(he),se*a*(ot(g)>.02&&!de?.65:1));
    if(de&&C<.09)he=0;
    const pace=Dt((C-8)/25,0,1), maxTurn=(L?2.25:1.91)*(1-.52*pace);
    const steerFraction=Dt(I.steer/limit,-1,1);
    let ne=Dt(Math.tan(I.steer)*he/(L?2.05:2.96*tune.z),-maxTurn*ot(steerFraction),maxTurn*ot(steerFraction)),
      ge = ie.rotation.y;
    I.spin +=
      (Dt(lt(G ? 1 : 0, g > 0.84 && !X ? (1 - C / 6) * (L?1.2:.34) : 0, X && C > 5 ? 0.95 : 0, L?ot(ne)*C*.057-.58:0), 0, 1) - I.spin) *
      (1 - Math.exp(-9 * a));
    // No lane-centering force. A straight steering rack holds the
    // chosen line, including the opposite lane and off-center approaches.
    if(he<0)I.bend=null;
    const chassisNow=chassis(ie);
    if(!I.bend&&!ie.bike){
      const cap=he;
      [he,ne]=cityGrip(ie,a,nt,he,ne,de,skyscape.skyRain.value,y,X);
      
      I.spin=lt(I.spin,chassisNow.skid)
    }else {chassisNow.slip*=Math.exp(-9*a);chassisNow.turn=0;chassisNow.cornerForce=0;chassisNow.driveForce=q}
    ne+=chassisNow.yawRate;chassisNow.yawRate*=Math.exp(-3.6*a);
    let Ze = Math.ceil(((ot(he)+ot(chassisNow.slip))*a+ot(ne)*a*3.3+.01)/.16),
      je = (he * a) / Ze,
      Xe = 0;
    for (let Wi = 0; Wi < Ze; Wi++) {
      
      const bend=I.bend,step=bend?jt(bend.remaining,je/bend.radius):0;
      let oi = ge + (bend?bend.turn*step:(ne * a) / Ze),
        Ee = b.x - ze((oi + ge) * 0.5) * je+wt(ge)*chassisNow.slip*a/Ze,
        Ce = b.z - wt((oi + ge) * 0.5) * je-ze(ge)*chassisNow.slip*a/Ze,
        beforeContact=bodyBox(ie,b.x,b.z,ge),
        Te=carContact(ie,Ee,Ce,oi,beforeContact);
      if(!Te && contactOnFoot(ie,Ee,Ce,oi,beforeContact,C)){he=0;break}
      if (Te) {
        // Refine the last fractional step so a fast car does not stop
        // half a metre before it reaches the visible surface.
        let lo=0,hi=1;
        for(let test=0;test<10;test++){
          let f=(lo+hi)*.5;
          let point=carContact(ie,b.x+(Ee-b.x)*f,b.z+(Ce-b.z)*f,ge+(oi-ge)*f,beforeContact);
          if(point){hi=f;Te=point}else lo=f
        }
        b.x+=(Ee-b.x)*lo;b.z+=(Ce-b.z)*lo;ge+=(oi-ge)*lo;Xe+=je*lo;
        ie.rotation.y=ge;I.bend=null;
        he=impact(ie,Te,he,ge,s);
        chassisNow.hitStamp=Ae;chassisNow.turn=0;
        if(ended)return;
        break;
      }
      if(bend){
        bend.remaining-=step;I.steer=0;
        if(bend.remaining<.00001)I.bend=null
      }
      ((ge = oi), b.set(Ee, b.y, Ce), (Xe += je));
    }
    ((ie.rotation.y = ge), (I.shift = lt(0, I.shift - a)));vertical(ie,a);
    markRubber(ie,s,a,he,0,X&&C>3);
    let ut = I.gear,
      at = L?[0,16,30,46,60,75]:(tune.ratios??=[0,.20,.34,.50,.68,.99].map(v=>v*top0/tune.gearing));
    (C > at[ut] && ut < 5 && I.shift === 0 && ut++,
      ut > 1 && C < at[ut - 1] * 0.74 && ut--,
      I.gear !== ut && ((I.gear = ut), (I.shift = 0.13), kr("shift", 0.13)));
    let vi = Dt(885 + (C / at[ut]) * 5500 + 310 * I.load + lt(0, I.spin * I.load) * 3300, 880, 6850);
    ((I.rpm += (vi - I.rpm) * (1 - Math.exp(-10 * a))),
      (I.look = lt(0, I.look - a)),
      C > 0.6 && !I.look && (rt = Os(rt, ge, 1 - Math.exp(-(5.4 + C * 0.065) * a))),
      ie.spin(Xe, I.steer, I.spin * g * a * 13),
      L?(I.rot+=(-ne*jt(.028,C*.0013)-I.rot)*(1-Math.exp(-7*a)),
         I.cam+=(Dt(q*.0034,-.048,.037)-I.cam)*(1-Math.exp(-5*a)),bikePhysics(ie,a,ne,g,de,he,I.cam)):loadPoseHC(ie,a,chassisNow,I),
      ie.brake(de||C>1&&he===0),
      (nt = ie.pedImpact===Ae?he*.68:he));
  }
  function _i(a, u, g, b, y) {
    let L = Ci(...b).sub(Ci(...g)),
      I = Ci(...g).addScaledVector(L, 0.5),
      C = k(a, O, u, I.x, I.y, I.z, y, L.length(), y);
    return (C.quaternion.setFromUnitVectors(Ci(0, 1, 0), L.normalize()), C);
  }
// HC3 FLIGHT START — arcade parameters in world meters and seconds.
// The trigger fixes the launch vector, weapon and power. Nothing homes.
const roundSpecs=[
 {speed:245,reach:90},{speed:370,reach:124},{speed:525,reach:160},
 {speed:205,reach:57},{speed:215,reach:105}
];
const flightHC={live:[],effects:[],paints:new Map()};
function rayHC(a,b,scene,source=null,round=null,f0=0,f1=1){
 const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z;
 let best=1.000001,result=null;
 function take(t,nx,ny,nz,kind,obj){
   if(t<0||t>=best||t>1)return;
   best=t;result={point:a.clone().lerp(b,t),normal:Ci(nx,ny,nz),kind,obj,t}
 }
 if(dy<0&&b.y<=.023)take((.023-a.y)/dy,0,1,0,'road');
 // Relative motion between the two render samples gives the sweep in
 // the moving object's frame. Bounds use local axes, including roofs.
 function sweep(x,z,cs,sn,w,front,rear,low,high,kind,obj,circle=false,mobile=false){
   let vx=dx,vz=dz;
   if(mobile&&round){
      const prev=round.old.get(obj);
      if(prev&&Hi(x-prev.x,z-prev.z)<10){
        const mx=x-prev.x,mz=z-prev.z;
        x-=mx*(1-f0);z-=mz*(1-f0);vx-=mx*(f1-f0);vz-=mz*(f1-f0)
      }
   }
   const side=a.x-x,depth=a.z-z;
   const bound=w+lt(ot(front),ot(rear));
   if(ot(side)>bound+ot(vx)||ot(depth)>bound+ot(vz))return;
   const px=side*cs-depth*sn,pz=side*sn+depth*cs;
   const rx=vx*cs-vz*sn,rz=vx*sn+vz*cs;
   let near=0,far=best,nx=0,ny=0,nz=0;
   function plane(p,d,min,max,xn,yn,zn){
     if(ot(d)<1e-9)return p>=min&&p<=max;
     const t=(d>0?min-p:max-p)/d;
     if(t>near){near=t;let sign=-Math.sign(d);nx=xn*sign;ny=yn*sign;nz=zn*sign}
     far=jt(far,(d>0?max-p:min-p)/d);
     return near<=far
   }
   if(!plane(a.y,dy,low,high,0,1,0))return;
   if(circle){
     const aa=vx*vx+vz*vz,bb=side*vx+depth*vz,cc=side*side+depth*depth-w*w,d=bb*bb-aa*cc;
     if(d<0||aa<1e-10&&cc>0)return;
     if(aa>=1e-10){
       const root=Math.sqrt(d),t=(-bb-root)/aa;
       if(t>near){near=t;nx=(side+vx*t)/w;ny=0;nz=(depth+vz*t)/w}
       if(near>jt(far,(-bb+root)/aa))return
     }
   }else if(!plane(px,rx,-w,w,cs,0,-sn)||!plane(pz,rz,front,rear,sn,0,cs))return;
   if(!nx&&!ny&&!nz){const len=Math.hypot(dx,dy,dz)||1;nx=-dx/len;ny=-dy/len;nz=-dz/len}
   take(near,nx,ny,nz,kind,obj)
 }
 const highway=scene!==s;
 if(!highway){
   const grid=crashWorld.grid??=crashMap();
   const seen=new Set();
   function box(q){
     if(q.broken||seen.has(q))return;seen.add(q);
     const k=q.kind||'steel',w=q.r||q.w,h=q.r||q.h;
     const top=q.low?1:q.top??({tree:6,rim:.34,bin:1.16,meter:1.34,hydrant:.97,cone:.76,bollard:1.03,rail:.95,glass:2.59,brick:2.1,masonry:24,concrete:6,papers:1.3})[k]??(q.kind?4.3:q.r?5:.9);
     sweep(q.x,q.z,q.cs??1,q.sn??0,w,-h,h,q.pane?.04:0,top,k,q,!!q.r)
   }
   // Sample spatial buckets, never individual points along the ray.
   const steps=lt(1,Math.ceil(Hi(dx,dz)/3.5));
   for(let i=0;i<=steps;i++){
     const x=a.x+dx*i/steps,z=a.z+dz*i/steps;
     for(const list of [grid.get(Math.floor(x/12)*1024+Math.floor(z/12)),nearFrames(x,z),localPosts(x,z)])if(list)for(const q of list)box(q)
   }
   for(const q of walkFrames)box(q);
   for(const q of crashWorld.props)box(q)
 }
 function carVolume(c){
   if(!c||c===source||c.parent!==scene||!c.visible||highway&&!c.visible)return;
   const p=c.position,cs=wt(c.rotation.y),sn=ze(c.rotation.y),van=c.lineName==='Shuttle',bike=c.bike;
   const box=(w,front,rear,low,high,kind)=>sweep(p.x,p.z,cs,sn,w,front,rear,p.y+low,p.y+high,kind,c,false,true);
   if(bike){box(.34,-1.1,1.1,.13,1.1,'metal');if(c===ie)box(.34,-.45,.5,.88,1.72,'metal');return}
   const span=c.tuneHC?.z||1,length=van?3.13:c.tuneHC?.hullH||2.55*span;
   box(c.tuneHC?.half??.97,-length,length,.145,.94,'metal');
   if(van)box(.96,-2.93,3.03,.94,2.45,'metal');
   else box(.832,-1.19*span,(bodySpec(c.lineName).type==='truck'?.6:1.42)*span,.94,(c.roofY||1.49)-.02,'window')
 }
 if(highway){
   carVolume(ie);for(const car of gs.traffic)carVolume(car);
   for(const r of gs.rivals)if(r.out<=0)carVolume(r.display)
 }else{
   for(const c of allCars())carVolume(c);
   if(ie&&source!==ie)carVolume(ie);
 }
 function person(q){
    const o=q.actor||q,p=o.position;
    if(!p)return;
    const x=q.x??p.x,z=q.z??p.z;
    if(ot(a.x-x)>ot(dx)+2.6||ot(a.z-z)>ot(dz)+2.6)return;
    const y=p.y+o.body.position.y,sy=o.body.scale.y*o.scale.y,sx=o.body.scale.x*o.scale.x;
    const body=(r,l,h)=>sweep(x,z,1,0,r*sx,0,0,y+l*sy,y+h*sy,'person',q,true,true);
    body(.208,.035,.83);body(.292,.83,1.53);body(.168,1.53,1.88)
 }
 if(round&&!highway){
   if(round.enemy){if(!ie)person(ee)}
   else if(round.fight){
     if(on===round.fight&&on.enemy===round.foe&&!on.downAt)person(round.foe)
   }else for(const q of targets)if(activeTarget(q))person(q)
 }
 return result
}
function stopRay(from,to){
 const h=rayHC(from,to,s,ie);return h?h.point:to
}
function clearLine(a,b){
 const to=b.actor?chest(b):Ci(b.x,1.28,b.z);
 const eye=ie&&a===Mn()?windowMuzzle(ie,b):Ci(a.x,1.33,a.z);
 return !rayHC(eye,to,s,ie)
}
function openRay(from){
 const angle=.12-un,reach=roundSpecs[S.street.current].reach;
 const to=Ci(-ze(rt)*wt(angle),ze(angle),-wt(rt)*wt(angle)).multiplyScalar(reach).add(from);
 return stopRay(from,to)
}
function roundPaint(color,hot=1){
 const id=color+hot*1e8;let m=flightHC.paints.get(id);
 if(!m){m=new Gn({color});m.color.multiplyScalar(hot);if(hot>1)m.fog=false;flightHC.paints.set(id,m)}
 return m
}
function roundEffect(node,life,velocity,scale=1){
 const list=flightHC.effects;
 if(list.length>=152)list.shift().node.removeFromParent();
 list.push({node,life,remaining:life,velocity,initial:node.scale.clone(),scale})
}
function landRound(r,h){
 const p=h.point,n=h.normal,other=h.obj,kind=h.kind;
 if(kind==='person'){
   if(r.enemy){
     bloodAt(ee.position,p.y,6);Op(r.power);if(!S.health)endRun('down')
   }else if(r.fight){
     if(on!==r.fight||on.enemy!==other||on.downAt||!on.life)return;
     on.life=lt(0,on.life-r.power);markImpact(other,on.life,on.maxLife,p,!r.ally)
   }else resolveStreetHit(other,p,r.power);
   Jt();return
 }
 const car=kind==='metal'||kind==='window';
 const metal=car||['sign','meter','steel','rail','hydrant','dumpster','bin','shelter','bollard'].includes(kind);
 const glass=kind==='glass'||kind==='window';
 if(kind==='glass'&&other.pane&&!other.broken){
   breakSurface(Object.assign(p.clone(),{target:other,nx:n.x,nz:n.z}),8,r.scene)
 }
 if(kind==='window'&&!r.highway){
   glassImpact(other,Object.assign(p.clone(),{target:other,nx:n.x,nz:n.z,shot:true}),11,r.scene)
 }
 if(car&&!r.highway&&kind==='metal'&&other!==ie&&other.shell){yl(other,r.power*.38,p);if(ot(n.y)<.5)dent(other,Object.assign(p.clone(),{nx:n.x,nz:n.z}),4.75)}
 if(car){
   if(r.highway){
     if(!r.enemy){
       const hit=gs.rivals.find(v=>v.display===other&&v.out<=0);
       if(hit&&hit.life>0){
         hit.life=lt(0,hit.life-r.power);
         if(!hit.life){burnPatrol(hit);gn.count++;hit.out=9.4;bt('Interceptor down · Keep moving')}
       }
     }else if(other===ie)yl(ie,r.power)
   }else if(other===ie&&r.enemy)yl(ie,r.vehiclePower,p)
 }
 const origin=p.clone().addScaledVector(n,.022);
 if(!glass){
   const dot=new Dn(A,roundPaint(0x201e1d));dot.scale.set(.102,.095,.009);
   dot.position.copy(origin);dot.quaternion.setFromUnitVectors(Ci(0,0,1),n);
   r.scene.add(dot);if(car)other.attach(dot);roundEffect(dot,car?2.2:5,null)
 }
 // Rim of hot metal, cool glass chips or stone grit. No hit cue at range expiry.
 const tint=glass?0xbbefff:metal?0xffc15e:0xcfac83;
 const fleck=spr(r.scene,lightDisc,7,tint,true);fleck.position.copy(origin);fleck.scale.setScalar(glass?.7:1.05);
 roundEffect(fleck,.13,null);
 if(r.source===ie&&!r.enemy)hitMark(car);if(metal||kind==='prop')kr('ping',.6,p);
 if(kind==='prop'&&other.prop&&other.breakAt<5&&!other.broken&&!other.loose)breakSurface(Object.assign(p.clone(),{target:other,nx:n.x,nz:n.z}),13,r.scene);
 for(let i=0;i<(metal?12:8);i++){
   const v=Ci(Math.random()-.5,Math.random()*.85,Math.random()-.5);
   v.addScaledVector(n,.65+Math.random()*.55).multiplyScalar(metal?4.2:2.55);
   if(v.dot(n)<.1)v.addScaledVector(n,.2-v.dot(n));
   const c=new Dn(A,roundPaint(i%2?tint:glass?0xfaffff:metal?0xfff6b2:0x877866,metal?5:1));
   c.position.copy(origin);c.scale.set(.034,.034,metal?.30:.09);
   c.quaternion.setFromUnitVectors(Ci(0,0,1),v.clone().normalize());
   r.scene.add(c);roundEffect(c,.26+Math.random()*.24,v)
 }
 if(!metal&&!glass){
   const cloud=spr(r.scene,tireMist(),6,0xccb8a3);cloud.scale.setScalar(.45);cloud.material.opacity=.7;
   roundEffect(cloud,.62,n.clone().multiplyScalar(.45),4.5)
 }
 if(!r.ally)playAt(Fr.hit,p,.33,glass?2.12:metal?1.65:.83)
}
function lastPosHC(r){
 const save=(q,p)=>{let a=r.old.get(q);if(!a)r.old.set(q,a={});a.x=p.x;a.z=p.z};
 if(r.highway){
    for(const c of gs.traffic)save(c,c.position);
    for(const q of gs.rivals)save(q.display,q.display.position)
 }else{
    for(const c of allCars())save(c,c.position);
    if(!r.enemy&&!r.fight)for(const q of targets)save(q,q);
    if(r.fight&&r.foe)save(r.foe,r.foe);
    save(ee,ee.position)
 }
 if(ie)save(ie,ie.position)
}
function sendRound(a,b,opts={}){
 const enemy=!!opts.enemy,idx=enemy||opts.ally?4:S.street.current;
 const spec=roundSpecs[idx],scene=gn?gs.scene:s;
 const forward=b.clone().sub(a);if(forward.lengthSq()<1e-9)return;
 forward.normalize();
 reportFX(a,enemy);
 const count=idx===3?7:1;
 const side=Ci(-forward.z,0,forward.x).normalize();
 const up=side.clone().cross(forward);
 for(let i=0;i<count;i++){
   const v=forward.clone();
   if(i){const phi=(i-1)*Ke/3;v.addScaledVector(side,.038*wt(phi)).addScaledVector(up,.038*ze(phi)).normalize()}
   v.multiplyScalar(spec.speed);
   const line=_i(scene,roundPaint(enemy?0xff6a3a:0xffc860,9),a.toArray(),b.toArray(),.034);
   line.visible=false;
   const r={start:a.clone(),p:a.clone(),v,scene,line,enemy,highway:!!gn,world:gn,source:opts.source??(enemy?null:ie),
     power:opts.power??(idx===3?(i?8:9):curGun().power),ally:!!opts.ally,
     vehiclePower:opts.vehiclePower??8,fight:on,foe:on?.enemy,old:new Map(),time:0,limit:spec.reach/spec.speed};
   lastPosHC(r);flightHC.live.push(r)
 }
}
function tickRounds(dt){
 const {effects,live}=flightHC;
 for(let i=effects.length-1;i>=0;i--){
    const r=effects[i],m=r.node;r.remaining-=dt;
    if(r.remaining<=0){m.removeFromParent();if(m.isSprite)m.material.dispose();effects.splice(i,1);continue}
    const u=1-r.remaining/r.life;
    if(r.velocity){
      m.position.addScaledVector(r.velocity,dt);
      if(m.isSprite){m.material.opacity=.48*(1-u);m.scale.copy(r.initial).multiplyScalar(1+u*r.scale);continue}
      r.velocity.y-=9.81*dt;
      if(m.position.y<.03){m.position.y=.03;r.velocity.y=0}
    }
    if(u>.68)m.scale.copy(r.initial).multiplyScalar((1-u)/.32)
 }
 for(let i=0;i<live.length;){
   const r=live[i];
   if(r.world!==gn||Bt||Yt||It||Xn||table.active||r.fight!==on||ended){
      r.line.removeFromParent();live.splice(i,1);continue
   }
   const travel=jt(dt,r.limit-r.time),steps=lt(1,Math.ceil(travel/.0125)),h=travel/steps;
   let hit=null;
   for(let k=0;k<steps;k++){
     const next=r.p.clone().addScaledVector(r.v,h);next.y-=4.905*h*h;
     hit=rayHC(r.p,next,r.scene,r.source,r,k*h/dt,(k+1)*h/dt);
     const duration=hit?h*hit.t:h;
     r.time+=duration;r.v.y-=9.81*duration;
     r.p.copy(hit?hit.point:next);if(hit)break
   }
   const tail=jt(r.time,.034),prev=r.p.clone().addScaledVector(r.v,-tail);prev.y-=4.905*tail*tail;
   const direction=r.p.clone().sub(prev),length=direction.length();
   r.line.visible=length>.012;r.line.position.copy(prev).lerp(r.p,.5);
   r.line.scale.set(.034,length,.034);
   r.line.quaternion.setFromUnitVectors(Ci(0,1,0),direction.normalize());
   if(hit||r.time>=r.limit-1e-8){
     live.splice(i,1);roundEffect(r.line,.12,null);
     if(hit)landRound(r,hit)
   }else{lastPosHC(r);i++}
 }
}
