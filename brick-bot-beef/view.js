(function(T){
'use strict';
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),{PI,sin,cos,abs,min,max,exp,random:rnd}=Math;
const V=T.Vector3,up=new V(0,1,0),Z=new V(0,0,1);
// Lens height in world units, vertical field of view, yaw and elevation.
const cameras=[{height:8.78,fov:35,yaw:0,tilt:11,center:2.34}];
// The fight camera rides behind player one and swings all the way round.
// off is the angle away from the fight line, tilt the elevation.
const views=window.fightCameras=[
  {name:'Chase',off:54,tilt:21,fov:43,near:1},
  {name:'Shoulder',off:24,tilt:16,fov:50,near:.94},
  {name:'Low',off:54,tilt:8,fov:48,near:.97},
  {name:'Sky cam',off:38,tilt:50,fov:42,near:1.12},
  {name:'Wide',off:62,tilt:27,fov:44,near:1.32}
];
const wrap=a=>Math.atan2(sin(a),cos(a));
const hash=n=>{const x=sin(n*91.7+12.9)*43758.5;return x-Math.floor(x)};
const labels={spin:'CYCLONE SLAM',pile:'ULTRA PILEDRIVER',bomb:'HYPER POWERBOMB'};
const linear=(a,b,t)=>a+(b-a)*t;
function canvas(size=128){let c=document.createElement('canvas');c.width=c.height=size;return c}
function groundTexture(){
 const c=canvas(),p=c.getContext('2d'),g=p.createRadialGradient(64,64,0,64,64,64);
 g.addColorStop(0,'#00000af3');g.addColorStop(.52,'#010718bb');g.addColorStop(1,'#02031900');
 p.fillStyle=g;p.fillRect(0,0,128,128);return new T.CanvasTexture(c)
}
function sceneLights(scene){
 const sky=new T.HemisphereLight(0xe4efff,0x7382ba,1.17);
 scene.add(sky);
 const flash=new T.PointLight(0xffd58b,0,7,1);
 function dir(x,y,z){
   const l=new T.DirectionalLight(0xffffff,1);l.position.set(x,y,z);scene.add(l);return l
 }
 const key=dir(-4.4,7.6,5.7),fill=dir(7.1,4.5,5.2);
 const left=dir(-8.9,3.5,-3.1),right=dir(8.7,3.8,-3.3);
 // Sky, reflected light from the deck, broad overheads and two back lights.
 flash.userData.key=key;
 flash.userData.venue=i=>{
   const [zenith,floor,ambient,k,ki,f,fi,l,li,r,ri]=[
    [0xe4efff,0x7789c1,1.18,0xfffbf5,3.32,0xcbdfff,1.50,0x41bcff,1.93,0xff5471,1.77],
    [0xc8daff,0xff7737,1.07,0xffebe0,3.01,0xffe3c7,1.56,0xffbb68,1.89,0xff5319,2.13],
    [0xe5efff,0x9b82c7,1.21,0xfff7e8,3.51,0xc4dfff,1.41,0x36ffe9,1.70,0xb874ff,1.81],
    [0xf9f7e5,0x7bc1ac,1.19,0xfff0cc,3.22,0xfffbef,1.45,0xffc966,2.03,0x65f5e5,1.63],
    [0xd3ecff,0x8096bb,1.11,0xe5f7ff,3.17,0xffeadb,1.63,0x80e2ff,1.95,0xff6c39,1.85]
   ][i];
   sky.color.setHex(zenith);sky.groundColor.setHex(floor);sky.intensity=ambient;
   for(const [lamp,color,intensity] of [[key,k,ki],[fill,f,fi],[left,l,li],[right,r,ri]]){
     lamp.color.setHex(color);lamp.intensity=intensity;
   }
 };
 scene.add(flash);return flash
}
function brickGeometry(){
 let box=new T.BoxGeometry(.48,.24,.264).toNonIndexed(),stud=new T.CylinderGeometry(.079,.079,.065,10).toNonIndexed();
 let geo=new T.BufferGeometry();
 for(let k of ['position','normal']){
   const list=[...box.attributes[k].array];
   for(let s of [-1,1]){
     const v=stud.attributes[k].array;
     for(let i=0;i<v.length;i+=3)list.push(v[i]+(k==='position'?s*.118:0),v[i+1]+(k==='position'?.151:0),v[i+2]);
   }
   geo.setAttribute(k,new T.Float32BufferAttribute(list,3))
 }return geo
}
// Solve the arm from the live shoulder to the opponent. Keep the elbow
// outside the chest as the wrist goes overhead or around the back.
function clutch(rig,g){
 const a=g.a,side=a.dir,arm=rig.arms[side>0?1:0],other=rig.arms[side>0?0:1];
 const strength=clamp(g.held),scale=a.size;
 if(strength<.001)return;
 const world=new V(g.b.x,g.cy,g.z);
 const shoulder=arm.upper.getWorldPosition(new V());
 const ray=world.clone().sub(shoulder),reach=ray.length();
 const target=ray.normalize().multiplyScalar(max(.42*scale,reach-.47*scale-1.02*g.b.size));
 const inverse=rig.body.getWorldQuaternion(new T.Quaternion()).invert();
 target.applyQuaternion(inverse).divideScalar(scale);
 const axis=target.clone().normalize(),pole=new V(.94*side,-1,.09);
 pole.addScaledVector(axis,-axis.dot(pole)).normalize();
 const l1=.93,l2=.96,dist=clamp(target.length(),.64,l1+l2-.002);
 const along=(dist*dist+l1*l1-l2*l2)/(2*dist);
 const bend=sqrtSafe(l1*l1-along*along),elbow=axis.clone().multiplyScalar(along).addScaledVector(pole,bend);
 const down=new V(0,-1,0),lower=axis.clone().multiplyScalar(dist).sub(elbow);
 const u=new T.Quaternion().setFromUnitVectors(down,elbow.normalize());
 const v=new T.Quaternion().setFromUnitVectors(down,lower.normalize());
 arm.upper.quaternion.slerp(u,strength);
 arm.lower.quaternion.slerp(u.clone().invert().multiply(v),strength);
 // The piston can extend slightly as the wrist catches a heavier rival.
 arm.lower.position.y=-l1;
 arm.fist.position.y=-l2-clamp(target.length()-dist,0,.25)*strength;
 arm.fist.scale.setScalar(1+strength*(.08+.21*clamp(1-g.b.size/scale)));
 arm.fist.quaternion.slerp(v.clone().invert().multiply(new T.Quaternion().setFromUnitVectors(down,axis)),strength*.78);
 other.upper.rotation.x-=.76*strength;
 other.lower.rotation.x-=.22*strength;
 rig.root.updateMatrixWorld(true);
}
function sqrtSafe(n){return Math.sqrt(max(n,0))}
// Different lenses for the scoop and the point of release. Wide beats use
// the same geometry bounds check as normal combat. A close shot is centered
// between the two actual subjects and deliberately crops the lifting body.
const angles={
 hammer:[.34,-.14,.53,.18],rebound:[-.21,.23,.36,.45],
 comet:[.42,-.22,.24,-.12],bridge:[.21,.21,-.28,.48],
 orbit:[.51,.07,-.12,.28],wheel:[.19,-.13,.44,.21],
 geyser:[-.15,.28,.26,-.19],whip:[.32,.22,-.27,.18],
 rail:[-.13,.19,.49,.09],freight:[.29,-.18,.08,.39]
};
function detailShot(stage,g,mask){
 const {a,b,k}=g,cam=stage.camera,angle=angles[g.style];
 const smooth=(from,to)=>{const t=clamp((k-from)/(to-from));return t*t*(3-2*t)};
 const first=smooth(.085,.15)*(1-smooth(.244,.317));
 const peak=smooth(.605,.696)*(1-smooth(.806,.906));
 // Avoid a rapid pan across the orbit while it is still coming around.
 const t=max(first,peak*(g.style==='orbit'||g.style==='wheel'?smooth(.682,.729):1));
 if(t<.001)return;
 const arm=stage.bots[a.side].arms[a.dir>0?1:0],hand=arm.fist.getWorldPosition(new V());
 const center=new V(b.x,g.cy,g.z),gap=center.distanceTo(hand);
 const near=peak>first,yaw=a.dir*angle[near?2:0],tilt=angle[near?3:1];
 const extent=max(6.76*b.size,2.55*a.size+2.2*b.size,gap+1.56*a.size+2.75*b.size,
   (gap+1.63*a.size+2.55*b.size)/cam.aspect);
 const focus=center.clone().lerp(hand,clamp(.31*a.size/(a.size+b.size)+.15,.2,.44));
 const oldDist=cam.position.distanceTo(new V(stage.camX,stage.camY,0));
 const baseH=2*oldDist*Math.tan(cam.fov*PI/360);
 const visible=linear(baseH,min(baseH,extent),t);
 const to=new V(stage.camX,stage.camY,0).lerp(focus,t);
 const z=max(4.4,visible*1.95);
 const pos=new V(sin(yaw)*cos(tilt),sin(tilt),cos(yaw)*cos(tilt)).multiplyScalar(z).add(focus);
 pos.y=max(pos.y,b.ground+.24*b.size);
 cam.position.lerp(pos,t);cam.lookAt(to);
 cam.fov=360/PI*Math.atan(visible*.5/cam.position.distanceTo(to));cam.updateProjectionMatrix();
 cam.projectionMatrix.elements[8]*=1-t;
 cam.projectionMatrix.elements[9]=mask;
 cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
 cam.updateMatrixWorld();stage.unit=stage.height/visible;
}

// Carry one tracking lens through the release, collision and initial debris.
// Use the actual miniature's pre-impact height so its last damage tick cannot
// snap the zoom. Ease back out to the normal two-bot shot as the dust settles.
function impactLens(stage,g,falling){
 const {a,b,style}=g,cam=stage.camera;
 const smooth=(t,l,h)=>{const v=clamp((t-l)/(h-l));return v*v*(3-2*v)};
 const age=falling?0:g.age;
 const t=falling?smooth(g.k,.79,.918):1-smooth(age,.175,.62);
 if(t<.0001)return;
 const A=falling?a.size:g.A,B=falling?b.size:g.B,d=a.dir;
 const land=falling?smooth(g.k,.907,1):1;
 const drift=1-exp(-age*8),punch=age*35*exp(-age*13);
 const flat=style==='bridge'||style==='freight';
 const lens=max(7.75*B,1.43*A+2.05*B,(flat?7.18:7.02)*B/cam.aspect,1.25*A/cam.aspect);
 const targetH=lens*(1+.18*drift+.073*punch);
 // Track the center of the rising spray, then let the lens return to the victor.
 const x=falling?b.x:g.x,z=g.z;
 const ground=falling?b.ground:g.ground;
 const loft=falling?0:min(.27*targetH,max(0,age*(4.1*Math.sqrt(B/.24)-10*age)));
 const center=new V(x-d*.042*targetH,max(g.cy-.025*targetH*land,ground+.274*targetH)+loft,z);
 const hint=angles[style],yaw=d*(.31+.46*hint[2]+.19*drift);
 const tilt=.255+.34*hint[3]+(flat?.16:0)+.093*land+.09*drift;
 const distance=max(4.45,1.91*targetH);
 const lensPos=new V(sin(yaw)*cos(tilt),sin(tilt),cos(yaw)*cos(tilt)).multiplyScalar(distance).add(center);
 // Blend only the visible lens. The normal fight camera continues tracking
 // the pair underneath, ready for a continuous pullback to the hero pose.
 const originalH=stage.height/stage.unit;
 const view=cam.getWorldDirection(new V()).multiplyScalar(originalH/(2*Math.tan(PI*cam.fov/360))).add(cam.position);
 const aim=view.lerp(center,t),h=linear(originalH,targetH,t);
 const shiftX=cam.projectionMatrix.elements[8]*(1-t),shiftY=linear(cam.projectionMatrix.elements[9],.038,t);
 cam.position.lerp(lensPos,t);cam.lookAt(aim);
 cam.fov=360/PI*Math.atan(.5*h/cam.position.distanceTo(aim));cam.updateProjectionMatrix();
 cam.projectionMatrix.elements[8]=shiftX;cam.projectionMatrix.elements[9]=shiftY;
 cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();cam.updateMatrixWorld();
 stage.unit=stage.height/h;
 stage.fxScale=linear(stage.fxScale,min(stage.fxScale,.86*B+.095*A),t);
}
function pose(o,b,rival,time,menu,g,won,done,terrain,lens=1,winYaw=null){
 const s=b.size,d=b.dir,id=b.sp??b.id,run=b.pace,phase=time*(3.55+(1-s)*4)+2.7*b.side,breath=sin(phase),air=clamp((b.y-b.ground)*2),walk=sin(b.walk);
 const q=b.move,atk=q?clamp(q.t/q.wind):0,back=q?clamp(1-(q.t-q.wind)/(q.total-q.wind)):0;
 const heavy=q&&(q.type!=='jab'||q.finisher),punch=q&&(q.type==='jab'||q.type==='smash'),rear=b.arm===1;
 const ease=x=>clamp(x)**2*(3-2*clamp(x)),after=1-back;
 // Load the rear leg first. Hips start forward ahead of the shoulder, then the elbow snaps open.
 const drive=punch?ease((atk-(heavy?.39:.14))/(heavy?.61:.86))*(1-ease((after-.095)/.81)):0;
 const fireTime=heavy?.52:.18;
 const snap=punch?ease((atk-fireTime)/(1-fireTime))*(1-ease((after-.088)/.65)):0;
 const wind=punch?ease(atk/(heavy?.42:.29))*(1-ease((atk-.43)/.48)):0;
 const pull=punch?wind:sin(PI*atk),reach=punch?snap:q?sin(atk*atk*PI*.5)*back**1.7:0;
 const follow=punch?sin(PI*clamp(after/.47)):0,reset=punch?sin(PI*clamp((after-.41)/.59)):0;
 const roll=b.roll&&b.stun>0?b.roll*clamp(b.stun/.49)**1.35:0;
 // As the last plates break off, the actuators retract in three overlapping
 // ranges. Drive the changes from the eased body scale, avoiding pose pops.
 const small=ease((.84-s)/.53),pocket=ease((.60-s)/.34),tiny=ease((.37-s)/.19),daze=b.hp===0;
 const tuck=.43*small+.34*pocket+.23*tiny;
 const wob=daze?.27:0;
 const hurt=clamp(b.flinch/(b.stagger||.17)),block=b.blocking?1:0;
 const tossed=g&&g.b===b,grappler=g&&g.a===b;
 const special=g?.kind==='finish',leader=special&&grappler;
 const spin=grappler?g.yaw:tossed?g.yaw:0,tilt=tossed?g.roll:leader?g.tilt*d:roll;
 const loose=!menu&&!g&&!won&&!daze&&!roll;
 const hit=loose?hurt*(b.stagger>.21?1:.54):0;
 const recoil=hit*(.69+.53*sin(PI*clamp((1-hurt)*3)));
 const recover=hit*sin(PI*clamp((.68-hurt)/.68));
 const idle=loose&&!q&&!block&&!hurt?1-air:0;
 const weave=idle*sin(phase*1.51)*(.068+.04*pocket);
 const step=menu?0:run*walk*(1-drive),stance=menu?.68-.15*tuck:won||daze?.24:g?.91:1.24;
 const scurry=step*tuck*(1-air),sway=tuck*(menu?.62:idle);
 const peek=clamp((rival.y+3.2*rival.size-b.y-3.2*s)/(2.7*s));
 const dip=.135*tuck;
 const lift=(g&&grappler)?clamp(g.t/g.lift*(g.kind==='finish'?1.95:1)):0;
 const crush=b.squash*1.05+(leader?g.crouch*.64:0);
 const root=o.root;
 root.scale.setScalar(s);root.rotation.set(0,(winYaw!==null&&won?winYaw:d*(lens<0&&!menu?PI-stance:stance))+(b.twist||0)+spin,tilt*d,'ZXY');
 const center=new V(0,2.5*s,0).applyQuaternion(root.quaternion);
 root.position.set(b.x-center.x,(tossed?g.cy:b.y+2.5*s)-center.y,tossed?g.z-center.z:-center.z);
 const crouch=wind*(q?.upper?.34:heavy?.21:.065)+drive*(q?.upper?-.105:q?.slam?.16:.07)+.08*reset;
 const shift=(rear?.446:.22)*drive-(heavy?.215:.081)*wind+.071*follow-.095*reset-.181*recoil;
 const turn=leader?-.17*g.drive+.12*sin(g.k*PI*2):punch?(rear?1:-1)*((rear?.50:.26)*drive-(heavy?.34:.16)*wind+.086*follow-.084*reset):.13*pull+reach*(rear?-.12:.30);
 const lean=leader?.42*g.crouch-.09*g.held+.34*g.drive*(g.falling?1:0):punch?((q.upper?-.15:q.slam?.39:.203)*drive+(q.upper?.116:-.053)*wind+.068*follow):reach*.22;
 o.body.position.set(shift*d*cos(stance),2.035-dip+breath*(.035+.044*small)+.095*abs(step)+.084*abs(scurry)-crush-.17*block-(punch?crouch:.13*pull)-.125*recoil-.058*idle*abs(breath),shift*sin(stance));
 o.body.rotation.set(.045+.03*breath+.12*run*(1-drive)+.18*block-.37*recoil+.22*recover+lean+(grappler&&g.falling?.65*clamp((g.release-g.cy)/3):0),
   d*((menu?.005:.055)+turn-.205*recoil)+step*.13, wob+.038*step+.09*scurry+d*(.156*recoil+.103*wind+.011*drive+weave),loose?'YXZ':'XYZ');
 o.head.scale.setScalar((id===0?.83:id===1?.80:.89)*(1+.365*tuck+.074*tiny));
 o.head.position.z=.142+.089*tuck;
 o.head.rotation.set(-.05+(won?-.19:0)+breath*.058+.035*small-.205*idle*tuck*peek-.24*hit+.18*recover-.91*lean+.08*wind,
 d*(menu?-.086:.061-.015*small-.79*turn-.34*drive-.245*hit),wob*1.4-.18*hit*d-.54*weave*d-.159*scurry+d*sway*(.091+.081*sin(phase*.57)));
 // Plant the ram, tip into the launch, or brace against the returning hooks.
 if(q?.type==='burst'){
   if(id===4){
     o.body.position.y-=.31*reach;
     o.body.rotation.x+=.27*reach;
     o.head.rotation.x+=.19*reach;
   }else if(id===5){
     o.body.rotation.x-=.37*reach;
     o.head.rotation.x-=.13*reach;
     o.body.rotation.y+=d*reach*.24;
   }else if(id===6){
     o.body.position.y-=.19*reach;
     o.body.rotation.x-=.36*sin(PI*after);
   }
 }
 o.material.emissive.setRGB(.56*b.flash,b.flash*.23+.57*b.shimmer,b.flash*.065+1.62*b.shimmer);
 o.material.userData.bodyScale=s;o.material.userData.wear=1-Battle.fraction(b.hp);o.material.userData.floorY=b.ground||0;
 for(let p of o.parts)p.mesh.visible=b.hp>=(p.battleRank??p.rank);
 for(let i=0;i<2;i++){
   const side=i===0?-1:1,front=side===d,sign=front?1:-1;
   const l=o.legs[i],a=o.arms[i],fire=!!q&&(q.type==='grab'||q.type==='burst'&&(id===0||id===6)||q.slam||front!==rear);
   const aim=clamp((2.88*s+b.y-rival.y-2.74*rival.size)/(2.6*s),-1,1);
   const stride=step*sign*(.59-.12*tuck);
   // Keep the joint centers connected as each shoulder draws inward.
   // Extension restores full length at contact for a jab, smash or throw.
   const extend=grappler?1:fire?reach:0;
   const foldIn=tuck*(1-extend);
   a.upper.scale.setScalar(1-.185*foldIn);
   a.upper.position.set(side*(1.38-.133*foldIn),1.45-.071*foldIn,0);
   l.upper.position.y=2-dip;
   const bend=(front?.19:.34)*wind+(front?.23:-.09)*drive+.16*recoil;
   l.upper.rotation.set((front?-.46:.075)+stride-.4*air-.18*block-(won?.08:0)-crush-.54*bend-(front?.146:.08)*drive+.11*recoil,side*(.095+.12*drive),side*(.155+small*.092+.09*block+.066*tiny));
   l.lower.rotation.x=.28+max(0,-stride)*.69+.57*air+.34*block+crush*2+bend;
   l.foot.scale.setScalar(1-.16*small+.121*pocket);l.foot.position.set(0,-.8,0);l.foot.rotation.set(0,0,0);
   l.foot.rotation.x=-l.upper.rotation.x-l.lower.rotation.x+.065*air+(front?-.071:.155)*drive;

   let u=(front?-.43:.034)-.055*breath-.3*block+.12*run*walk*sign+.10*small,
       v=-1.38-.042*breath-.59*block+.25*small,
       z=side*(.204+.045*breath+.41*hurt+.13*air),yaw=.09*side;
   if(!menu){u-=.045;v-=.087}
   u+=.257*scurry*sign+.098*foldIn;
   v-=.18*foldIn;
   z+=side*(.066*foldIn+.037*abs(scurry));
   u+=.22*recoil-.23*recover;v+=.49*recoil-.19*recover;
   if(fire&&punch){
     u+=wind*(q.slam?-2.15:heavy?.63:.23)-.16*reset;
     v-=wind*(q.upper?.14:.35);z+=side*wind*.236;
     // Aim knuckles in shoulder space, preserving the two actual arm lengths and an elbow bend.
     const endX=clamp((abs(rival.x-b.x)-1.45*rival.size)/s,1.58,heavy?2.86:2.59);
     const endY=clamp((rival.y-b.y+3.22*rival.size)/s,.43,5.3)+(q.upper?.49+.53*follow:q.slam?-.57:0);
     const target=new V(endX*d,endY,(front?.07:.66)+(q.slam?-side*.43:0)).applyQuaternion(root.quaternion.clone().invert())
       .sub(o.body.position).applyQuaternion(o.body.quaternion.clone().invert()).sub(a.upper.position);
     const dist=clamp(target.length(),1.28,1.884);
     const fold=Math.acos(clamp((dist*dist-.93*.93-.96*.96)/(2*.93*.96),-1,1));
     const pitch=Math.atan2(-Math.hypot(target.x,target.z),-target.y)+fold*.51;
     const heading=Math.atan2(target.x,target.z);
     yaw=linear(yaw,heading,drive);u=linear(u,pitch,snap);v=linear(v,-fold,snap);z*=1-snap;
   }else if(fire){
     let angle=-1.50+aim*.82;
     if(q.type==='burst'&&id===2)angle=-2.32;
     if(q.type==='burst'&&id===3)angle=-.46;
     if(q.type==='burst'&&id===4)angle=-1.02;
     if(q.type==='burst'&&id===5)angle=-2.27-.45*after;
     if(q.type==='burst'&&id===6)angle=-1.72+aim*.61;
     let ext=clamp(reach*1.27);
     u=linear(u,angle,ext)+pull*.88;v=linear(v,-.09,ext)+pull*.24;z=linear(z,-side*.43,ext);
   }else if(punch){
     u-=.27*wind+.142*drive;v-=.43*wind+.46*drive;z-=side*.056*drive;
   }
   if(q?.type==='burst'&&id===6){
     const haul=sin(PI*after);
     z+=side*(.47*reach+.26*haul);
     v-=.64*haul;
     u+=.41*haul;
   }
   a.fist.position.y=-.96;
   if(leader){
     const fall=clamp((g.k-.79)/.21)**2;
     u=-1.19-.94*g.drive+1.55*fall+.25*sign*sin(g.k*PI*2);
     v=-.85+.52*g.drive;z=-side*.23;
   }else if(grappler){
     u=linear(-1.36,g.spin?-1.83:-2.48,lift)+(g.falling?1.32*clamp((g.release-g.cy)/(g.release-1.1*s)):0);
     v=-.4;z=-side*.33;
   }
   if(won){u=-2.52+sin(phase*1.51)*.32;v=-.81;z=.37*side}
   if(tossed||roll||daze){u=.1+sin(phase*1.7)*.35;v=-.56;z=side*(.82+.21*sin(phase*2))}
   a.upper.rotation.set(u,yaw,z,fire&&punch?'YXZ':'ZXY');
   a.lower.rotation.set(v,-side*.155*(1-(punch?snap:0)),-side*(block?.53:.05));
   a.fist.rotation.set(.025,-side*.205,reach*side*.62);
   a.fist.scale.setScalar(1+.10*reach-.051*foldIn);
 }
 root.updateMatrixWorld(true);
 if(leader)clutch(o,g);
 // Seat each articulated foot separately on its own tile, including a changing ramp.
 if(terrain&&!menu&&!g&&b.grounded&&!roll){
   for(let i=0;i<2;i++){
     const foot=o.legs[i].foot,P=foot.getWorldPosition(new V());
     const stride=max(0,-walk*(i===0?-d:d))*run*.24;
     const target=terrain.height(P.x)+s*(.405*(1-.16*small+.121*pocket)+stride);
     const adjust=clamp((target-P.y)/s,-.84,.81);
     const slope=Math.atan2(terrain.height(P.x+.51*s)-terrain.height(P.x-.51*s),1.02*s);
     const floorTilt=new T.Quaternion().setFromAxisAngle(Z,clamp(slope,-.55,.55));
     const parentQ=foot.parent.getWorldQuaternion(new T.Quaternion()).invert();
     foot.position.set(0,-.8,0);
     foot.position.add(new V(0,adjust,0).applyQuaternion(parentQ));
     foot.quaternion.copy(parentQ.multiply(floorTilt).multiply(root.quaternion));
     foot.updateMatrixWorld(true);
   }
 }
}


// A raised fist, a low boot or a tumbling opponent can extend past the
// standing envelope. Test the two posed rigs only, excluding loose pieces.
// A lens shift costs no simulated movement or extra draw pass.
const localToClip=new T.Matrix4(),vp=new T.Matrix4();
function keepInShot(stage,dt,snap,mask,portrait){
  const camera=stage.camera,projection=camera.projectionMatrix;
  vp.multiplyMatrices(projection,camera.matrixWorldInverse);
  let l=Infinity,r=-Infinity,t=-Infinity,b=Infinity;
  function measure(part){
    if(!part.isMesh)return;
    const geom=part.geometry;
    if(!geom.boundingBox)geom.computeBoundingBox();
    const box=geom.boundingBox,m=localToClip.multiplyMatrices(vp,part.matrixWorld).elements;
    for(let j=0;j<8;j++){
      const x=(j&1?box.min:box.max).x,y=(j&2?box.min:box.max).y,z=(j&4?box.min:box.max).z;
      const w=m[3]*x+m[7]*y+m[11]*z+m[15];
      if(w<=camera.near)continue;
      const u=(m[0]*x+m[4]*y+m[8]*z+m[12])/w;
      const v=(m[1]*x+m[5]*y+m[9]*z+m[13])/w+mask;
      l=min(l,u);r=max(r,u);t=max(t,v);b=min(b,v)
    }
  }
  for(const model of stage.bots)model.root.traverseVisible(measure);
  if(l>r||b>t)return;
  const right=.96,top=portrait?.83:.795,bottom=stage.holdLow?-.74:-.955;
  const fit=min(1,2*right/(r-l),(top-bottom)/(t-b));
  const relax=snap?1:1-exp(-dt*8);
  const k=stage.lensFit=min(fit,linear(stage.lensFit||1,1,relax));
  const e=projection.elements;
  e[0]*=k;e[5]*=k;stage.unit*=k;
  e[8]=stage.shiftX=clamp((stage.shiftX||0)*(1-relax),r*k-right,l*k+right);
  e[9]=mask+(stage.shiftY=clamp((stage.shiftY||0)*(1-relax),t*k-top-mask,b*k-bottom-mask));
  camera.projectionMatrixInverse.copy(projection).invert()
}

class Stage {
 constructor(){
   this.world=document.getElementById('world');this.top=document.getElementById('sparks');
   this.ctx=this.top.getContext('2d');this.scene=new T.Scene();this.camera=new T.PerspectiveCamera(33,1,.07,160);
   const opt={alpha:true,antialias:true,failIfMajorPerformanceCaveat:true,powerPreference:'high-performance'};
   try{
     const gl=this.world.getContext('webgl2',opt)||this.world.getContext('webgl',opt);
     if(gl){
       const dbg=gl.getExtension('WEBGL_debug_renderer_info');
       const soft=dbg&&/swiftshader|llvmpipe|software rasterizer/i.test(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL));
       if(!soft)this.r=new T.WebGLRenderer({...opt,canvas:this.world,context:gl});
     }
   }catch(e){console.warn('Using software rendering',e)}
   if(!this.r){
     const fresh=canvas();fresh.id='world';this.world.replaceWith(fresh);this.world=fresh;
     this.off=canvas();this.bg=this.world.getContext('2d',{alpha:false});
   }
   if(this.r){
     this.r.setClearColor(0,0);this.sky=canvas();
     this.sky.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
     this.world.before(this.sky);this.skyCtx=this.sky.getContext('2d',{alpha:false});
   }
   this.scene.background=null;this.geometries=new Map();this.shards=[];this.shardMat=new T.MeshStandardMaterial({vertexColors:true});
   this.lamp=sceneLights(this.scene);this.models=[[],[]];this.bots=[];
   if(this.r){
     const key=this.lamp.userData.key;
     this.r.toneMapping=T.ACESFilmicToneMapping;
     this.r.toneMappingExposure=.89;
     this.r.shadowMap.enabled=key.castShadow=true;
     this.r.shadowMap.type=T.PCFSoftShadowMap;
     key.shadow.mapSize.set(1536,1536);
     Object.assign(key.shadow.camera,{left:-4.8,right:4.8,bottom:-4.8,top:4.8,near:.5,far:21});
     key.shadow.camera.updateProjectionMatrix();key.shadow.normalBias=.012;key.shadow.bias=-.00015;
     this.scene.add(key.target);
   }
   const map=groundTexture();
   this.shadows=Array.from({length:2},()=>{
     const m=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
     m.rotation.x=-PI/2;this.scene.add(m);return m
   });
   this.crumbs=new T.InstancedMesh(brickGeometry(),new T.MeshPhongMaterial({shininess:35,specular:0x4b5163}),this.r?620:230);
   this.crumbMax=this.r?600:220;this.crumbs.castShadow=!!this.r;
   this.crumbs.instanceMatrix.setUsage(T.DynamicDrawUsage);this.crumbs.frustumCulled=false;
   this.scene.add(this.crumbs);this.tmp=new T.Object3D();
   this.duel=new T.Group();this.scene.add(this.duel);this.ring=this.r?new window.BrickRing(this):null;
   this.camYaw=0;this.cine=1;this.lens=1;this.bodies=[];this.look=new V();this.eye=new V();this.span=10;
   this.ejected=[];this.fragments=[];this.time=0;this.camX=0;this.camH=8.48;this.camY=2.5;this.camSpin=0;this.clear()
 }
 software(){
   if(!this.r)return;
   this.sky.remove();this.sky=null;if(this.ring)this.scene.remove(this.ring.root);this.ring=null;this.crumbMax=220;this.deck=null;this.r.dispose();this.r=null;
   const fresh=canvas();fresh.id='world';this.world.replaceWith(fresh);this.world=fresh;
   this.off=canvas();this.bg=fresh.getContext('2d',{alpha:false});this.resize(0)
 }
 poseForBuild(model,b){pose(model,b,{x:4,y:0,size:1},.6,true,null,false,false,null)}
 startArrival(){
   // Keep the picked pose for the handover from the lobby to the fighting stance.
   const start=[];
   for(const rig of this.bots){
     let bones=[];
     rig.root.traverse(node=>{
       if(!node.isMesh)bones.push([node,node.position.clone(),node.quaternion.clone(),node.scale.clone()])
     });
     start.push(bones);
   }
   this.arrival={start,age:0,originalHeight:this.camH,oldY:this.camY};
 }
 clear(){
   this.lensFit=1;this.shiftX=this.shiftY=this.favor=0;this.arrival=null;this.waves=[];this.dents=[];this.sockets=new Set();this.impactNo=0;
   this.crumbs.count=0;this.finalCue=null;this.storm=null;if(this.rebuild)this.settleBots();this.rebuild=null;this.dropLast();
   for(const m of this.bots){
     m.root.visible=true;
     for(const p of m.parts){p.battleRank=p.rank;p.mesh.visible=true}
   }
   for(const p of this.ejected)this.scene.remove(p.mesh);
   for(const p of this.fragments)this.scene.remove(p.mesh);
   this.fragments.length=0;
   this.ejected=[];this.impact=0;this.breaks=[];this.parts=[];this.pops=[];this.combo=[];this.cross=null;this.call=null;this.camSpin=0;this.spring=0;this.vSpring=0;this.sweep=0;this.traces=[[],[]];this.blend=0;this.skyTime=-1;this.establish=0}
 resize(quality){
   let w=innerWidth,h=innerHeight;this.asp=w/h;
   const long=(quality===0?1280:quality===2?3840:1920)*(this.quality||1);
   const scale=long/Math.max(w,h);
   this.width=Math.round(w*scale);this.height=Math.round(h*scale);
   this.high=quality>0;this.blur=null;
   if(this.r){this.r.setSize(this.width,this.height,false);
     const k=Math.min(1,1920/Math.max(this.width,this.height));
     this.sky.width=Math.round(this.width*k);this.sky.height=Math.round(this.height*k);this.skyTime=-1;
   }
   else {
     this.world.width=this.width;this.world.height=this.height;
     this.off.width=this.width;this.off.height=this.height;
   }
   this.top.width=this.width;this.top.height=this.height;
 }
 setArena(i){
   if(i===this.zone)return;
   this.zone=i;this.skyTime=-1;
   this.scene.fog=new T.FogExp2([0x041336,0x310f23,0x0a153a,0xa5dbc9,0xabc4ea][i],[.009,.012,.006,.008,.011][i]);

   this.lamp.userData.venue(i);
 }
 shard(index,p,mat){
   let m=this.shards[index];
   if(!this.geometries.has(p.color)){
     const g=this.crumbs.geometry.clone(),count=g.attributes.position.count;
     let rgb=new Float32Array(count*3),col=new T.Color(p.color);
     for(let j=0;j<count;j++)col.toArray(rgb,j*3);
     g.setAttribute('color',new T.BufferAttribute(rgb,3));g.setAttribute('lamp',new T.BufferAttribute(new Float32Array(count),1));
     this.geometries.set(p.color,g)
   }
   if(!m)this.shards[index]=m=new T.Mesh(this.geometries.get(p.color),this.shardMat);
   m.geometry=this.geometries.get(p.color);m.matrixWorld.copy(mat)
 }
 setBots(ids){
   for(let i=0;i<2;i++){
    if(this.bots[i])this.duel.remove(this.bots[i].root);
    const k=ids[i],m=this.models[i][k]||(this.models[i][k]=buildBot(k));
    m.root.visible=true;
    for(const p of m.parts){p.battleRank=p.rank;p.mesh.visible=true}
    if(this.r)m.root.traverse(n=>{if(n.isMesh)n.receiveShadow=n.castShadow=true});
    this.bots[i]=m;this.duel.add(m.root)
   }
 }
 project(x,y,z=0){
  let v=this.out(x,y,z).project(this.camera);
  return [(v.x+1)*.5*this.width,(1-v.y)*.5*this.height]
 }
 projectWorld(x,y,z){const v=new V(x,y,z).project(this.camera);return [(v.x+1)*.5*this.width,(1-v.y)*.5*this.height]}
 // Between the fight line's own frame and the world.
 out(x,y,z=0){return new V(x,y,z).applyMatrix4(this.duel.matrix)}
 into(v){return v.applyMatrix4(new T.Matrix4().copy(this.duel.matrix).invert())}
 screenSide(x,z){return Math.sign((x-this.look.x)*cos(this.camYaw)-(z-this.look.z)*sin(this.camYaw))}
 square(){this.duel.position.set(0,0,0);this.duel.rotation.y=0;this.duel.updateMatrixWorld(true)}
 align(fight){const d=fight.duel;this.duel.position.set(d.x,0,d.z);this.duel.rotation.y=d.th;this.duel.updateMatrixWorld(true)}
 // The very last armor brick leaves the blast and climbs to the lens.
 dropLast(){if(this.last){this.scene.remove(this.last.mesh);this.last=null}}
 burstLast(){
   if(!this.last)return null;
   const p=this.last.mesh.position.clone(),at=this.projectWorld(p.x,p.y,p.z);
   this.dropLast();return {p,x:clamp(at[0],0,this.width),y:clamp(at[1],0,this.height)}
 }
 stepLast(dt,c){
   const l=this.last;if(!l)return;
   l.t+=dt;const t=l.t,m=l.mesh,rise=clamp((t-.55)/1.15),e=rise*rise*(3-2*rise),hot=clamp((t-1.5)/.75);
   const dir=this.camera.getWorldDirection(new V()),H=2.5,dist=H/(2*Math.tan(this.camera.fov*PI/360));
   const goal=this.camera.position.clone().addScaledVector(dir,dist);goal.y+=sin(t*3)*.05;
   const start=l.from.clone();start.y+=.9*sin(min(1,t/.55)*PI*.5);
   m.position.lerpVectors(start,goal,e);m.position.y+=sin(rise*PI)*.5;
   if(hot)m.position.add(new V(rnd()-.5,rnd()-.5,rnd()-.5).multiplyScalar(.09*hot*hot));
   m.scale.setScalar(linear(l.size,l.big,e)*(1+.14*hot*sin(t*40)));
   m.rotation.set(t*(1.5+5*e),t*(2.3+11*hot),t*1.1);
   l.mat.emissive.setRGB(.25+1.5*hot+.3*e,.16+1.05*hot+.18*e,.03+.55*hot);
   m.updateMatrixWorld(true);
   const [x,y]=this.projectWorld(...m.position.toArray()),r=this.height*(.05+.17*e+.3*hot*hot);
   c.save();c.globalCompositeOperation='lighter';
   const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'#fff6c8');g.addColorStop(.25,'#ffc62eaa');g.addColorStop(1,'#ff6a0000');
   c.globalAlpha=.35+.6*hot;c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
   if(e>.2)for(let i=0;i<16;i++){
     const a=i*PI/8+t*(i%2?.9:-.6),len=r*(1.1+1.5*hash(i)+hot*2.6),wd=.018+.03*hash(i+9);
     c.globalAlpha=(.1+.34*hot)*e;c.fillStyle=i%3?'#ffe48a':'#7fe9ff';c.beginPath();c.moveTo(x,y);c.lineTo(x+cos(a-wd)*len,y+sin(a-wd)*len);c.lineTo(x+cos(a+wd)*len,y+sin(a+wd)*len);c.fill()
   }
   // Loose energy spirals back into the brick as it overloads.
   for(let i=0;i<34&&e>.1;i++){
     const f=1-((t*(.7+hash(i)*.8)+hash(i+50))%1),a=i*2.4+f*5,R=r*(.4+f*2.6);
     c.globalAlpha=(1-f)*.9*e;c.fillStyle=i%2?'#fff':'#ffcf4a';c.beginPath();c.arc(x+cos(a)*R,y+sin(a)*R*.8,max(1,this.height*.004*(1+hash(i+4))),0,PI*2);c.fill()
   }
   c.restore();
 }
 // Old arena breaks up around the blast. New deck, towers and rival snap
 // together out of the same bricks.
 beginMorph(storm,at,heroArmor){
   this.storm=storm;this.ring?.assemble(at);
   this.rebuild={t:0,at:at.clone(),armor:[heroArmor,0]}
 }
 assembleBots(){
   const q=this.rebuild;if(!q)return;
   this.bots.forEach((m,i)=>{
     const from=this.into(q.at.clone()).applyMatrix4(new T.Matrix4().copy(m.root.matrix).invert());
     if(!q.armor[i])for(const b of m.batches)if(b.frame){const k=clamp((q.t-.32-hash(b.id+3)*.25)/.42);b.frame.scale.setScalar(max(.001,k*(1+.5*sin(k*PI))))}
     for(const p of m.parts){
       if(p.rank<=q.armor[i])continue;
       const u=clamp((q.t-.5-(p.rank/Battle.maxArmor)*.62-hash(p.rank)*.12)/.6),e=1-(1-u)**3,f=1-e,o=p.mesh;
       o.visible=u>0;
       const axis=new V(hash(p.rank)-.5,hash(p.rank+7)-.5,hash(p.rank+13)-.5).normalize();
       o.quaternion.setFromAxisAngle(axis,f*9);
       const c=p.center,turned=c.clone().applyQuaternion(o.quaternion),k=.25+.75*min(1,u*2);
       const spot=from.clone().multiplyScalar(.9*f).add(new V(sin(p.rank)*3*sin(u*PI),cos(p.rank*1.7)*2*sin(u*PI),2.6*sin(u*PI)));
       o.scale.setScalar(k);o.position.copy(c).sub(turned.multiplyScalar(k)).add(spot)
     }
     m.root.updateMatrixWorld(true)
   });
   if(q.t>1.95){this.settleBots();this.rebuild=null}
 }
 settleBots(){
   for(const m of this.bots){
     for(const b of m.batches)if(b.frame)b.frame.scale.setScalar(1);
     for(const p of m.parts){p.mesh.position.set(0,0,0);p.mesh.quaternion.identity();p.mesh.scale.setScalar(1)}
   }
 }
 pop(b,info){
   const {move,dmg,ko,big,impact}=info,grab=move==='grab',s=b.size,dir=b.dir;
   let x=b.x+dir*(grab?0:1.18*s),y=grab?(info.ground??b.ground)+.26*s:b.y+s*(info.upper?2.1:3.14);
   if(!this.inMenu&&(move==='jab'||move==='smash')){
     // Use the leading knuckle and the struck armor surface to place the impact.
     const fist=this.bots[1-b.side].arms.map(arm=>this.into(arm.fist.getWorldPosition(new V()))).sort((a,c)=>abs(a.x-b.x)-abs(c.x-b.x))[0];
     y=clamp(fist.y,b.y+1.44*s,b.y+4.37*s);
     x=clamp(fist.x,b.x-1.42*s,b.x+1.42*s)
   }
   const final=ko&&info.kind==='finish'&&b.hp===0;
   const pow=grab?Math.min(2.55,impact*.078):ko?2:move==='burst'?1.64:big?1.15:.75;
   // Shed the actual armor plates in world space before starting the next pose.
   const model=this.bots[b.side];
   // A fresh lobby selection can reach the armor preview before its first pose.
   const prior=b.hp+info.dmg;
   if(final){
     if(!model.root.visible)return;
     // The simulation may cross the instant of contact between two display
     // frames. Reconstruct the last intact pose at the exact point of impact.
     const hit=info.contact;
     if(hit){
       const body={...b,hp:prior,x:hit.x,y:max(hit.ground,hit.cy-2.5*s),ground:hit.ground,
         grounded:false,stun:0,flinch:0,roll:0};
       const pos=this.duel.position.clone(),turn=this.duel.rotation.y;this.square();
       pose(model,body,hit.a,this.time,false,{...hit,b:body,kind:'finish',k:1},false,false,null,this.lens);
       this.duel.position.copy(pos);this.duel.rotation.y=turn;this.duel.updateMatrixWorld(true);
     }
   }
   for(const p of model.parts)if((p.battleRank??p.rank)>prior)p.mesh.visible=false;
   const visible=model.parts.filter(p=>p.mesh.visible);
   const count=Math.max(0,visible.length-b.hp);
   // Reorder only the exposed band. Displaced armor inherits the removed
   // ranks, so the next pose cannot bring a destroyed brick back to life.
   const rank=p=>p.battleRank??p.rank;
   visible.sort((p,q)=>rank(q)-rank(p));
   const exposed=visible.slice(0,Math.min(visible.length-(b.hp>0?1:0),count+Math.max(26,count)));
   const hit=this.out(x,y,final?info.contact?.z||0:0),core=this.out(b.x,b.y+2.6*s,0);
   const along=this.out(1,0,0).sub(this.out(0,0,0));
   const band=exposed.map(p=>{
     const pos=p.center.clone().applyMatrix4(p.mesh.matrixWorld);
     const depth=(visible.length-rank(p))/Math.max(1,exposed.length);
     return {p,pos,score:pos.distanceToSquared(hit)/(s*s)+depth*2.35}
   }).sort((a,b)=>a.score-b.score);
   const lost=band.slice(0,count),kept=band.slice(count).filter(x=>rank(x.p)>b.hp);
   for(const {p} of lost)if(rank(p)<=b.hp){
     const other=kept.pop().p,original=rank(p);
     p.battleRank=rank(other);other.battleRank=original;
   }
   // Pool separate materials by wear. Detached plastic is lit independently
   // and no longer inherits future damage flashes or joint occlusion.
   const wear=Math.round((1-Battle.fraction(b.hp+info.dmg))*8);
   const pool=model.loosePool||(model.loosePool=[]);
   const mat=pool[wear]||(pool[wear]=model.looseMaterial());
   mat.userData.wear=wear/8;mat.userData.bodyScale=s;mat.userData.floorY=b.ground||0;
   // A part is the same geometry in the workshop, on the bot and in flight.
   // Recenter its vertices around its own spin axis without editing shared buffers.
   const eject=(part,pos,frameIndex)=>{
     const frame=frameIndex!==undefined,geom=part.geom;
     const source=frame?part.parent:part.mesh;
     if(!frame)source.visible=false;
     const group=new T.Group(),piece=new T.Mesh(geom,mat);
     piece.castShadow=piece.receiveShadow=true;
     piece.position.copy(part.center).negate();group.add(piece);
     source.matrixWorld.decompose(group.position,group.quaternion,group.scale);
     group.position.copy(pos);this.scene.add(group);
     if(!geom.boundingBox)geom.computeBoundingBox();
     const half=geom.boundingBox.getSize(new V()).multiplyScalar(.5);
     const mass=clamp(.64/Math.max(.28,Math.cbrt(part.c.volume)),.79,1.21);
     // The blow pushes along the fist. Pressure inside the shell drives pieces
     // out along their own surface normal. Distance from the knuckles decides
     // how much of the punch each brick receives.
     const rel=pos.clone().sub(hit),near=exp(-rel.lengthSq()/(2.4*s*s));
     const normal=pos.clone().sub(core);normal.y*=.6;normal.normalize();
     const big0=Math.sqrt(max(s,.3)/1.34),vel=new V(),spin=new V();
     if(final){
       const h=clamp((pos.y-info.ground)/(4.9*s)),a=Math.atan2(rel.z,rel.x)+(rnd()-.5)*1.5;
       const speed=(4.2+rnd()*7.5)*mass*(.75+.45*big0);
       vel.set(cos(a)*speed,(4.6+5.5*h+rnd()*6.5)*mass*(.75+.4*big0),sin(a)*speed);
       spin.set(rnd()-.5,rnd()-.5,rnd()-.5).multiplyScalar(44*mass);
     }else{
       const push=(move==='menu'?0:clamp((info.speed||7)*.42,2.2,8.5))*(.4+.8*near),gust=(2.4+rnd()*3.4)*pow;
       const force=along.clone().multiplyScalar(-dir*push);
       if(info.upper)force.multiplyScalar(.45).setY(push*1.5);
       if(info.slam)force.multiplyScalar(.5).setY(-push*.25);
       if(grab)force.multiplyScalar(.25).setY(push*.6);
       if(rnd()<.2)force.multiplyScalar(-.42);
       vel.copy(force).addScaledVector(normal,gust).add(new V((rnd()-.5)*2.4,1.8+rnd()*3.9*max(.7,pow),(rnd()-.5)*2.4)).multiplyScalar(mass*(.5+.55*big0));
       // Off-center hits become torque: omega = r x v.
       spin.copy(rel).divideScalar(max(.3,s)).cross(vel).multiplyScalar(1.1).add(new V(rnd()-.5,rnd()-.5,rnd()-.5).multiplyScalar(13*mass));
     }
     if(final&&!frame&&part.rank===1&&!this.last&&this.r){
       // This is the last brick standing. It does not land with the others.
       piece.castShadow=false;const glow=new T.MeshStandardMaterial({color:0xffc21f,roughness:.24,metalness:.1,emissive:0xff8a00});piece.material=glow;
       this.last={mesh:group,mat:glow,t:0,from:pos.clone(),size:group.scale.x,big:.46/max(.05,half.length()*2)};
       return
     }
     const debris=frame?this.fragments:this.ejected;
     debris.push({mesh:group,scale:group.scale.clone(),half,h:half.y*group.scale.y,
       owner:b.side,brick:part.rank,frameIndex,vx:vel.x,vy:vel.y,vz:vel.z,w:spin,life:this.inMenu?.63+rnd()*.18:final?5.5+rnd()*2:4.2+rnd()*1.8,s});
     const cap=this.r?170:90;if(debris.length>cap)debris[debris.length-cap-1].life=min(debris[debris.length-cap-1].life,.4);
   };
   for(const {p,pos} of lost)eject(p,pos);
   // Every plate that lets go shatters a handful of loose studs with it.
   if(!this.inMenu){
     const before=Battle.fraction(prior),after=Battle.fraction(b.hp),crack=[.75,.5,.25].some(k=>before>k&&after<=k)||!final&&b.hp===1;
     const n=Math.round((final?150:info.dmg*(big?3.6:2.1)+(crack?34:0))*(this.lowFX?.4:1)*(this.r?1:.45)),pal=model.colors;
     for(let i=0;i<n;i++){
       const a=rnd()*PI*2,h=rnd()*2-1,l=Math.sqrt(1-h*h),n0=new V(cos(a)*l,h*.8+.25,sin(a)*l),q=.55+.45*Math.sqrt(max(s,.3)/1.34);
       const at=(crack||final?core:hit).clone().addScaledVector(n0,s*(crack?1.2:.45));
       const v=n0.multiplyScalar((final?5+rnd()*12:3+rnd()*6.5*max(.8,pow))*q).addScaledVector(along,-dir*(final?0:(info.speed||6)*.34)*q);
       this.parts.push({x:at.x,y:max(at.y,(b.ground||0)+.1),z:at.z,rx:rnd()*6,ry:rnd()*6,rz:rnd()*6,vx:v.x,vy:v.y+2.6+(final?rnd()*5:0),vz:v.z,
         spin:(rnd()-.5)*40,size:(.3+rnd()*.42)*clamp(s*1.05,.42,1.2),life:1.6+rnd()*1.9,color:pal[i%5]})
     }
     if(crack&&!final){this.announce(b.hp===1?'LAST BRICK!':'ARMOR BREAK','#ffdf3a',.85);this.shockAt={x:hit.x,y:hit.y,z:hit.z,t:0}}
   }
   if(final){
     // At one remaining armor brick the entire internal frame still exists.
     // Release each of its keyed pieces once, excluding all previously lost armor.
     let i=0;
     for(const part of model.pieces)if(!part.batch.health)
       eject(part,part.center.clone().applyMatrix4(part.parent.matrixWorld),i++);
     model.root.visible=false;
   }
   if(this.inMenu){this.impact=0;return}
   if(info.reaction){
     const r=info.reaction,colors=[[0xf92892,0x2454cd,0x47eaff],[0xffb116,0x333851,0xff7015],[0xfaffff,0x2376ca,0x52fff0],[0xfff2cc,0x13805c,0xffba18],[0xdc2529,0xffffff,0x133d84]][this.zone];
     this.breaks.push({...r,t:0});
     for(let j=0;j<(r.kind==='tilt'?5:r.kind==='container'?18*r.layers:15);j++){
       const d=rnd()-.5,k=r.scale||1;
       this.parts.push({x:(r.x+d*r.width)*k,y:(r.y+.11)*k,z:(r.z||0)+(rnd()-.5)*5*k,rx:.1,ry:rnd()*5,rz:0,
         vx:d*8,vy:3.5+rnd()*5.3,vz:.22+rnd()*3,spin:(rnd()-.5)*23,size:(.92+rnd()*.84)*k,life:1.7+rnd(),color:colors[j%3]})
     }
     if(!ko)this.announce(['BRIDGE DOWN','PISTON SHIFT','GRAVITY SHIFT','GATE BREACHED','CARGO LOST'][this.zone],['#56eeff','#ffca2c','#93fff8','#75ffce','#ffe8a6'][this.zone],.83)
   }
   if(this.parts.length>this.crumbMax)this.parts.splice(0,this.parts.length-this.crumbMax);
   this.impact=pow;this.vSpring=big?22*min(pow,1.44):9;this.sweep=dir*(big?.054:.014)*pow;
   this.lamp.position.copy(this.out(x,y,1.2));
   this.pops.push({x,y,t:0,pow,grab,dir,kind:info.kind,block:false});
   if(info.kind!=='finish')this.combo.push({text:'−'+dmg,t:0,x:b.x,y:b.y+4.6*s,big,dir,side:b.side});
   if(!info.reaction&&!grab&&move!=='burst'&&(info.slam||info.upper||info.combo>1||info.crack))
     this.announce(info.crack?'GUARD BREAK':info.slam?'SKY SLAM':info.upper?'UPPERCUT':info.combo+' HIT COMBO','#ffe033',.52);
 }
 accent(info){
   const hit=info.beat==='hit',bounce=info.beat==='bounce';
   if(hit||bounce){
     this.impact=hit?.65:.91;this.vSpring=hit?8:14;
     this.lamp.position.copy(this.out(info.x,info.y,info.z+.57));
     this.pops.push({x:info.x,y:info.y,t:0,pow:hit?.66:.87,grab:false,dir:info.x<0?-1:1,block:false})
   }
 }
 announce(label,color,duration){this.call={label,color,duration,t:0}}
 block(b,parry){
   this.pops.push({x:b.x+b.dir*1.49*b.size,y:b.y+3*b.size,t:0,pow:.83,block:true,dir:b.dir});
   if(parry)this.announce('PARRY!','#6affff',.5)
 }
 partsStep(dt,terrain){
   const ring=terrain.scale||1;
   const contact=(x,z)=>this.inMenu||Math.hypot(x,z)>9.05*ring?-99:terrain.height(x);
   const mesh=this.crumbs,tmp=this.tmp;let j=0;
   // A wave travelling underneath settled pieces lifts them a second time.
   const kick=(p,x,z,y,base)=>{
     if(this.inMenu||!this.waves?.length||p.vy< -1.5||p.vy>.6||y>base+.11||base< -12)return;
     const speed=terrain.flexVelocity?.(x)||0;
     if(speed>.62&&this.time>(p.nextHop||0)){
       p.nextHop=this.time+.32;p.vy=min(4.95,1.1+speed*1.79);
       p.vx+=Math.sign(x-this.waves[this.waves.length-1].x*ring)*speed*.63;
       p.vz+=.32*(z<0?-1:1);p.spin+=p.vy*1.37
     }
   };
   const stepBrick=p=>{
     const o=p.mesh,v=o.position;p.life-=dt;
     if(p.life<0||v.y<-16){this.scene.remove(o);return false}
     o.scale.copy(p.scale).multiplyScalar(clamp(p.life*2));
     window.rigidStep(p,dt,contact,this.bodies);
     p.h=p.half.y*p.scale.y;o.updateMatrixWorld(true);return true
   };
   this.ejected=this.ejected.filter(stepBrick);
   if(this.fragments.length)this.fragments=this.fragments.filter(stepBrick);
   this.parts=this.parts.filter(p=>(p.life-=dt)>0&&p.y> -16);if(this.parts.length>this.crumbMax)this.parts.splice(0,this.parts.length-this.crumbMax);
   for(let p of this.parts){
    const r=p.size;
    p.x+=p.vx*dt;p.z+=p.vz*dt;p.vy-=26*dt;p.y+=p.vy*dt;
    const bottom=.132*r+contact(p.x,p.z);
    kick(p,p.x,p.z,p.y,bottom);
    if(p.y<bottom){
      p.y=bottom;
      p.vy=p.vy< -1?-p.vy*.43:max(p.vy,0);
      p.vx*=.63;p.vz*=.63;p.spin*=.62;
      if(!p.vy){p.rx=Math.round(p.rx/PI)*PI;p.rz=Math.round(p.rz/PI)*PI;p.spin=0}
    }
    p.rx+=dt*p.spin;p.rz-=dt*p.spin*.83;p.ry+=dt*abs(p.spin)*.56;
    tmp.position.set(p.x,p.y,p.z);tmp.rotation.set(p.rx,p.ry,p.rz,'YXZ');
    tmp.scale.setScalar(p.size*clamp(p.life*2));tmp.updateMatrix();
    if(!this.r)this.shard(j,p,tmp.matrix);mesh.setMatrixAt(j,tmp.matrix);mesh.setColorAt(j++,new T.Color(p.color));
   }
   mesh.count=j;mesh.instanceMatrix.needsUpdate=true;if(j)mesh.instanceColor.needsUpdate=true
 }
 frame(dt,fight,phase,reduced=false,touch=false){
   const [a,b]=fight.bots,g=fight.throw,menu=phase==='lobby',done=fight.over,portrait=this.asp<=1;
   const fin=g?.kind==='finish';
   if(phase!=='intro'||reduced)this.arrival=null;
   const entrance=this.arrival;
   if(entrance)entrance.age+=dt;
   const raw=entrance?clamp(entrance.age/.68):1,docked=raw*raw*(3-2*raw);
   this.time+=dt;
   this.lowFX=reduced;const recoil=window.deckStep?.(this,fight,dt,reduced)||{pull:0,tilt:0,x:0,y:0};
   const tm=this.time;this.impact*=exp(-dt*10);
   this.lamp.intensity=9*this.impact;
   // Closed form critically damped punch camera, independent of render frame rate.
   const spring=(this.spring||0),rate=12,velocity=(this.vSpring||0)+rate*spring,k=exp(-dt*rate);
   this.spring=(spring+dt*velocity)*k;this.vSpring=(velocity-rate*(spring+dt*velocity))*k;
   this.sweep=(this.sweep||0)*exp(-8*dt);
   const camera=this.camera,side=this.asp,P=cameras[0],Q=views[this.angle]||views[0],deg=PI/180;
   const mask=linear(portrait?-.16:0,portrait?(menu?-.16:touch?-.13:-.075):touch&&!menu?-.004:menu?0:.034,docked);
   // Average the two live body scales equally, including the in-between frames
   // of a hit. Camera distance is proportional to size, not remaining HP.
   const mean=.5*(a.size+b.size),scale=mean/Battle.sizeAt(Battle.maxArmor);
   const land={height:(x,z=0)=>fight.groundAt(x,z)};this.square();this.duel.visible=true;this.tour=false;
   const real=this.real??dt,canon=menu||!!entrance||fin||(done&&!!fight.contact&&phase!=='result');
   const dist=abs(a.x-b.x),baseY=menu?0:min(a.ground,b.ground);
   const zoomOut=clamp((dist/scale-6)/6.6);
   const lift=fin?1:g?clamp(g.t*5):0;
   this.inMenu=menu;
   if(menu){a.y=b.y=a.ground=b.ground=0}
   this.blend=linear(this.blend||0,lift,1-exp(-dt*(g?16:6)));
   const stance=menu?0:1-this.blend;
   // Preserve the chosen shot at every size. Only widen enough for opposite
   // ledges, a large size mismatch, a jump, or a long-distance exchange.
   const bias=clamp((P.height-8.78)*.8,-.1,3);
   const normalH=max(9.33+bias*1.12,12.89/side)*scale;
   const soles=p=>p.grounded&&!g&&!menu?
     max(p.y-.65*p.size,min(p.y,land.height(p.x-p.size*.88),land.height(p.x+p.size*.88))):p.y;
   const floorY=min(soles(a),soles(b)),topY=max(a.y+a.size*5.13,b.y+b.size*5.13);
   const extent=(dist+(4.36+.44*zoomOut)*mean+.45*scale)/side;
   const highStep=max(0,topY-floorY-5.13*max(a.size,b.size));
   const fitH=max(extent,(5.13*mean+highStep)*1.155);
   const introHeight=max(10.96,(a.id===5||b.id===5?17.3:13.97)/side)*scale;
   const sweepH=fin?max(5.75*max(a.size,b.size),6.8*mean/side):
     g?max(11.65*g.s+.75*(g.base-baseY),11*g.s/side):0;
   const height=menu?introHeight:max(normalH,fitH,sweepH);
   if(menu){
     const spacing=height*side*.251;
     a.x=-spacing;b.x=spacing
   }
   // A fast catch on knockback and a damped return keep the pair inside
   // the shot even if a tiny fighter crosses a whole screen in a few frames.
   const snap=menu||this.snapCamera;
   const follow=snap?1:1-exp(-dt*(height>this.camH?19:9));
   this.camH=linear(this.camH,height,follow);
   if(!menu&&!g)this.camH=max(this.camH,.961*fitH);
   const pairX=(a.x+b.x)*.5+.68*(b.size-a.size);
   const aimX=menu?0:fin?(a.x+b.x)*.5+.42*(b.size-a.size):g?g.pivot:pairX;
   this.camX=linear(this.camX,aimX,snap?1:1-exp(-dt*17));
   const center=(floorY+topY)*.5+(P.center-2.34)*mean;
   const aimY=menu?2.60*mean:fin?center:g?4.17*g.s+.52*baseY+.48*g.base:center;
   this.camY=linear(this.camY,aimY,fin?(g.falling?1:1-exp(-dt*19)):snap?1:1-exp(-dt*17));
   if(!menu&&!g){
     const freeX=max(.028*this.camH*side,(this.camH-extent)*side*.4);
     const freeY=max(.018*this.camH,(this.camH-(topY-floorY)*1.13)*.37);
     this.camX=clamp(this.camX,aimX-freeX,aimX+freeX);
     this.camY=clamp(this.camY,aimY-freeY,aimY+freeY)
   }
   const spinTarget=fin?g.a.dir*(.16+.19*sin(g.k*PI*2+g.a.id*.7)):g?.18*g.a.dir*sin(g.t*4):0;
   this.camSpin=linear(this.camSpin,reduced?0:spinTarget,1-exp(-dt*6));
   const travel=stance*(1-.74*zoomOut)*(portrait?.4:1);
   // A smaller rival at close range can disappear behind the near boot.
   // Ease around to the smaller fighter's side while retaining a shared aim.
   const imbalance=(a.size-b.size)/(2*mean);
   const near=clamp((6.6-dist/mean)/2.85),uneven=clamp((abs(imbalance)-.3)/.44);
   const favor=menu||g?0:Math.sign(imbalance)*uneven*uneven*(3-2*uneven)*near*near*(3-2*near);
   this.favor=linear(this.favor,favor,snap?1:1-exp(-dt*8));
   const tilt=recoil.tilt+linear(.114,linear(.147,menu?.114:linear(P.tilt,max(P.tilt,20),abs(this.favor))*deg,menu?1:travel),docked);
   const dolly=reduced||menu?0:(this.spring||0);
   const sweep=menu||reduced?0:(this.sweep||0);
   // A small tracking arc creates true parallax between the ring and the working set.
   const arc=reduced?0:menu?.044*sin(tm*.59):!this.angle?.076*sin(.88*tm)+.032*sin(.41*tm):0;
   const yaw=(P.yaw*deg*travel*(1-abs(this.favor))+this.favor*.68+this.camSpin+sweep)*docked+arc*(1-abs(this.favor));
   camera.fov=linear(33,P.fov,stance*docked);camera.aspect=side;
   // From the face-off directly into the fight, with no wide establishing cut.
   const pullBack=this.camH*(1-.038*dolly+recoil.pull);
   const fullHeight=entrance?linear(entrance.originalHeight,pullBack,docked):pullBack;
   // Finish a close dolly with optical zoom to keep the lens clear of flying
   // bricks and the front edge of the deck. Both preserve projected height.
   const zoom=max(4.6,fullHeight/(2*Math.tan(PI*camera.fov/360)));
   camera.fov=360/PI*Math.atan(.5*fullHeight/zoom);
   const shake=reduced?0:this.impact*.052*scale;
   const cx=this.camX+recoil.x*scale+sin(tm*137)*shake,cy=recoil.y*scale+linear(entrance?entrance.oldY:this.camY,this.camY,docked)+cos(tm*129)*shake;
   camera.position.set(cx+zoom*sin(yaw)*cos(tilt),max(.29,cy+zoom*sin(tilt)),zoom*cos(yaw)*cos(tilt));
   camera.lookAt(cx,cy,0);camera.updateProjectionMatrix();camera.projectionMatrix.elements[9]=mask;
   camera.updateMatrixWorld();this.snapCamera=false;
   this.unit=this.height/fullHeight;
   this.fxScale=scale;
   if(this.director)this.director(this,camera,fight);
   for(let i=0;i<2;i++){
     let p=fight.bots[i],bot=this.bots[i],sh=this.shadows[i];
     if(done&&!p.hp){bot.root.visible=false;sh.visible=false;continue}
     // On narrow pick screens Rift folds the wing tips up. The intro
     // interpolates both hinge rotations back to their full fighting span.
     for(const {hinge,s} of bot.hinges)hinge.rotation.z=menu?s*.68*clamp((1.96-side)/.56):0;
     const proud=done&&i===fight.winner&&(phase==='result'||!!this.last&&this.last.t>.5);
     pose(bot,p,fight.bots[1-i],tm,menu,g,proud,done,land,this.lens,proud?wrap(this.camYaw-fight.duel.th)+(p.dir*.12):null);
     if(entrance&&raw<1){
       for(let [n,pos,q,scale] of entrance.start[i]){
         n.position.lerp(pos,1-docked);
         n.quaternion.slerp(q,1-docked);n.scale.lerp(scale,1-docked)
       }
       bot.root.position.y+=sin(PI*raw)*1.06;
       bot.root.updateMatrixWorld(true)
     }
     sh.visible=false;
   }
   // Scripted shots are solved in the fight line's own frame.
   if(fin)keepInShot(this,dt,snap,mask,portrait);
   if(!reduced){
     if(fin)detailShot(this,g,mask);
     if((fin&&g.k>.79)||(done&&phase!=='result'&&fight.contact))impactLens(this,fin?g:fight.contact,fin);
   }
   const e=camera.projectionMatrix.elements,cEye=camera.position.clone(),cDir=camera.getWorldDirection(new V());
   const cFov=2*Math.atan(1/max(.05,e[5])),cDist=max(1,(this.camH||8)/(2*Math.tan(cFov/2))),c8=e[8],c9=e[9];
   if(!canon)this.lens=cos(this.camYaw-fight.duel.th)>=0?1:-1;
   const lens=menu||entrance?1:this.lens;
   const cAim=cEye.clone().addScaledVector(cDir,cDist);cEye.z*=lens;cAim.z*=lens;
   // Now turn the whole duel into the world and place the orbiting camera.
   this.align(fight);
   const D=fight.duel,PA=this.out(a.x,a.y),PB=this.out(b.x,b.y),off=(fight.local?90:portrait?min(Q.off,30):Q.off)*deg;
   // A huge hero must not hide a tiny rival: swing wider as the sizes split.
   const wide=max(off+(fight.local?0:clamp((a.size/b.size-1.25)*.3,0,.55)),fight.pending?1.22:0);
   const behind=Math.atan2(-D.c,D.s),l=wrap(behind-wide-this.camYaw),rr=wrap(behind+wide-this.camYaw);
   if(!canon||phase==='intro'){
     const pick=abs(l)<abs(rr)?l:rr;
     if(snap&&!entrance&&phase==='intro'&&!this.rebuild)this.camYaw=behind+(this.camSide||1)*wide;
     else this.camYaw=wrap(this.camYaw+pick*(1-exp(-real*(phase==='intro'?3.4:abs(wrap(behind-this.camYaw))<wide*.8?(fight.pending?7:5.2):abs(pick)>1.1?3.1:1.9))));
   }else if(menu)this.camYaw=0;
   const champ0=phase==='result'&&done;
   const fovW=Q.fov*deg,sep=PA.distanceTo(PB),half=abs(sin(wide));
   const need=champ0?this.span:max((5.7*max(mean,.62*max(a.size,b.size))+.36*sep)*Q.near,(sep*half*1.04+4.5*mean+.6*max(a.size,b.size))/side*.96,2.1)*(1-.05*dolly)+recoil.pull*3*scale;
   this.span=snap?need:linear(this.span,need,1-exp(-real*(need>this.span?8:3.2)));
   const wAim=PA.clone().lerp(PB,.53);wAim.y=linear(min(PA.y,PB.y),max(PA.y,PB.y),.42)+2.35*mean;
   // Lean in on the loser while they melt down to the last brick.
   if(fight.pending){const q=clamp(fight.pending.t/.9),L=fight.pending.b.side?PB:PA;wAim.lerp(new V(L.x,L.y+fight.pending.b.size*1.2,L.z),.42*q)}
   // After the bell, frame the winner alone from a clean, raised angle.
   const champ=phase==='result'&&done?fight.bots[fight.winner]:null;
   if(champ){const c=champ.side?PB:PA;wAim.set(c.x,c.y+2.5*champ.size,c.z);this.span=linear(this.span,max(6.4*champ.size,7.4*champ.size/side),1-exp(-real*3.5))}
   if(snap)this.look.copy(wAim);else this.look.lerp(wAim,1-exp(-real*9));
   const el=(Q.tilt+(portrait?7:0))*deg,far=this.span/(2*Math.tan(fovW/2)),y0=this.camYaw+(reduced?0:sweep*.6);
   const wEye=new V(sin(y0)*cos(el),sin(el),cos(y0)*cos(el)).multiplyScalar(far).add(this.look);
   wEye.y=max(wEye.y,(Math.hypot(wEye.x,wEye.z)<9*(fight.terrain.scale||1)?fight.terrain.height(wEye.x):-99)+.8*scale+.5);
   // Never let a raised step of the deck come between the lens and a fighter.
   // Trace to the boots and waist of both and lift the eye over the crest.
   let lift0=0;
   for(const [p,q] of [[a,PA],[b,PB]]){
     if(champ?p!==champ:!p.hp)continue;
     for(const h of [.25,1.6]){
       const fy=q.y+h*p.size;
       for(let k=1;k<26;k++){
         const f=k/26,x=linear(q.x,wEye.x,f),z=linear(q.z,wEye.z,f);
         if(Math.hypot(x,z)>9.3*(fight.terrain.scale||1)||Math.hypot(x-q.x,z-q.z)<1.25*p.size)continue;
         lift0=max(lift0,(fight.terrain.height(x)+.22*scale+.12-fy)/f+fy-wEye.y)
       }
     }
   }
   lift0=min(lift0,far*.95);
   this.rise=snap?lift0:linear(this.rise||0,lift0,1-exp(-real*(lift0>(this.rise||0)?11:2.4)));wEye.y+=this.rise;
   if(!reduced){wEye.x+=sin(tm*137)*shake*1.6;wEye.y+=cos(tm*129)*shake*1.6}
   this.cine=canon&&!entrance?linear(this.cine,1,menu?1:1-exp(-real*7)):entrance?1-docked:linear(this.cine,0,snap?1:1-exp(-real*5));
   const mixT=this.cine,sEye=cEye.applyMatrix4(this.duel.matrix),sAim=cAim.applyMatrix4(this.duel.matrix);
   camera.position.copy(wEye).lerp(sEye,mixT);this.aim=this.look.clone().lerp(sAim,mixT);
   camera.up.set(0,1,0);camera.lookAt(this.aim);camera.fov=linear(fovW,cFov,mixT)*180/PI;camera.updateProjectionMatrix();
   camera.projectionMatrix.elements[8]=c8*mixT*lens;camera.projectionMatrix.elements[9]=linear(mask,c9,mixT);
   camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();camera.updateMatrixWorld();
   this.unit=this.height/(2*Math.tan(camera.fov*PI/360)*camera.position.distanceTo(this.aim));
   this.holdLow=!!fight.pending;
   if(!menu&&!canon)keepInShot(this,dt,snap,mask,portrait);
   if(this.rebuild){this.rebuild.t+=real;this.assembleBots()}
   if(this.r)for(const i of [0,1])trackOccluders(this.bots[i],fight.bots[i].size);
   this.bodies=menu?[]:fight.bots.filter(p=>p.hp).map(p=>{
     const q=p.side?PB:PA,vx=(p.v+p.kick)*D.c+(p.s+p.slide)*D.s,vz=-(p.v+p.kick)*D.s+(p.s+p.slide)*D.c;
     return {x:q.x,y:q.y,z:q.z,r:1.12*p.size,h:4.7*p.size,vx,vz,speed:Math.hypot(vx,vz)}
   });
   this.arrivalOffset=entrance?-6*(1-docked):0;
   this.partsStep(dt,fight.terrain);
   if(this.r){
     // Keep shadow texels dense even at the last brick. Move the key and
     // target together so the shadows continue to point down the same axis.
     const key=this.lamp.userData.key,sc=key.shadow.camera;
     const radius=max(1.15,dist*.5+3.62*max(a.size,b.size),.54*(topY-floorY)+mean,g?g.rad*1.48:0);
     const texel=2*radius/key.shadow.mapSize.x;
     const mid=this.out((a.x+b.x)*.5,0),tx=Math.round(mid.x/texel)*texel,tz=Math.round(mid.z/texel)*texel,ty=Math.round((topY+floorY)*.5/texel)*texel;
     key.target.position.set(tx,ty,tz);key.position.set(tx-6.6,ty+11.4,tz+8.55);
     sc.left=sc.bottom=-radius;sc.right=sc.top=radius;sc.far=34;
     sc.updateProjectionMatrix();key.shadow.normalBias=.0115*mean;key.shadow.bias=-.00011*mean;
     if(menu)drawSky(this,this.skyCtx,tm,fight);else window.drawPanorama(this,this.skyCtx,tm);
     this.ring.root.visible=!menu;
     if(!menu){this.ring.skin(this.zone);this.ring.update(this.ring.build?real:dt,fight.terrain,tm)}
     if(this.rebuild){this.r.render(this.scene,camera)}else{
     for(const bot of this.bots)bot.packArmor(true);
     try{this.r.render(this.scene,camera)}
     finally{for(const bot of this.bots)bot.packArmor(false)}
     }
   }else{
     const bg=this.bg,extras=this.shards.slice(0,this.parts.length);
     for(let e of this.ejected)extras.push(e.mesh);
     for(let e of this.fragments)extras.push(e.mesh);
     cpuStadium(this,bg,fight,tm);
     this.robotDepth=cpuDraw(this.off,this.bots,camera,this.zone,this.ultra||this.high||menu,extras);
     bg.drawImage(this.off,0,0)
   }
   this.fx(dt,fight,menu,phase,reduced);
   if(!menu)window.spectacle?.(this,this.ctx,fight,phase,real,reduced);
   this.stepLast(real,this.ctx);
   if(this.storm&&!this.storm.draw(this.ctx,this.width,this.height,real))this.storm=null;
 }
 fx(dt,battle,menu,phase,reduced){
   const c=this.ctx,w=this.width,h=this.height,u=this.unit,tm=this.time,fxUnit=u*this.fxScale;
   c.clearRect(0,0,w,h);c.lineCap='round';c.lineJoin='round';
   const oval=(x,y,rx,ry,color,l=0,r=0)=>{
     c.beginPath();c.ellipse(x,y,max(.1,rx),max(.1,ry),r,0,PI*2);
     if(l){c.strokeStyle=color;c.lineWidth=l;c.stroke()}else{c.fillStyle=color;c.fill()}
   }
   const word=(text,x,y,size,color,rot=0)=>{
     c.save();c.translate(x,y);c.rotate(rot);c.textAlign='center';c.textBaseline='middle';c.font='900 '+size+'px Blitz, sans-serif';
     c.strokeStyle='#000723';c.lineWidth=.145*size;c.strokeText(text,0,.06*size,w*.86);c.strokeText(text,0,0,w*.86);
     c.fillStyle=color;c.fillText(text,0,0,w*.86);c.restore()
   }
   if(menu){
     for(const b of battle.bots)this.powerLight?.(this.bots[b.side],b.id,b.size);
     return
   }
   for(const b of battle.bots){
     if(!b.hp)continue;
     this.powerLight?.(this.bots[b.side],b.id,b.size);
     // A small colored chevron keeps a pocket fighter easy to track at speed.
     if(b.size<.425&&b.hp>0&&5*b.size*u<.32*h&&!battle.throw&&!battle.over){
       const [mx,my]=this.project(b.x,b.y+b.size*5.25);
       const r=clamp(min(w,h)*.014,6,30),y=my-r*.99;
       c.save();c.globalAlpha=clamp((.425-b.size)*11)*clamp((.32-5*b.size*u/h)*12);
       c.strokeStyle='#020613';c.lineJoin='round';c.lineWidth=.31*r;
       c.fillStyle=window.BrickRoster[b.id][1];
       c.beginPath();c.moveTo(mx-r,y-r);c.lineTo(mx,y-r*.78);c.lineTo(mx+r,y-r);c.lineTo(mx,y+.07*r);
       c.closePath();c.stroke();c.fill();c.restore();
     }
     let [x,y]=this.project(b.x,b.y+2.75*b.size),r=u*b.size;
     if(b.blocking||b.shimmer>0){
       c.save();c.globalAlpha=.39+b.shimmer*2;const [gx,gy]=this.project(b.x+b.dir*1.31*b.size,b.y+2.75*b.size),thin=.5+.7*abs(cos(this.camYaw-battle.duel.th+PI/2));
       oval(gx,gy,1.3*r*thin,2.1*r,'#45ecff42');oval(gx,gy,1.3*r*thin,2.1*r,'#adfaff',.061*fxUnit);c.restore()
     }
     if(b.move?.type==='burst'){
       const target=battle.bots[1-b.side],coords=this.project(target.x,target.y+2.71*target.size);
       const face=Math.sign(coords[0]-x)||b.dir;window.superFX?.(c,b.id,b.move.t/b.move.total,x,y,...coords,fxUnit,face,w,h,tm,this.project(b.x,b.ground)[1])
     }
   }
   impactFX(this,c,battle,dt,reduced);
   if(this.cinematic){this.combo=[];return}
   this.combo=this.combo.filter(p=>(p.t+=dt)<.57);
   for(let p of this.combo){
     let [x,y]=this.project(p.x-p.dir*(.51+p.t)*this.fxScale,p.y+(.49+p.t*1.65)*this.fxScale,.6*this.fxScale);
     c.globalAlpha=clamp((.57-p.t)*6);
     word(p.text,clamp(x,.095*w,w*.905),max(.205*h,y),min(w*.095,(p.big?.66:.51)*fxUnit),'#fff5d2',p.dir*.1)
   }c.globalAlpha=1;
   if(this.call&&(this.call.t+=dt)<this.call.duration&&phase==='fight'){
     const {label,color,t,duration}=this.call;
     c.globalAlpha=clamp((duration-t)*7);
     word(label,w/2,h*(battle.finisher ? .91 : w<h ? .206 : .166),min(w*.069,h*(battle.throw?.051:.049))*(1+.14*exp(-13*t)),color,-.045);
     c.globalAlpha=1
   }
 }
}
window.Stage=Stage;
})(THREE);
