let asphaltHC,renderer,sun,sky,software=false,quality=1,frames=0,elapsedReal=0,renderScale=1,driver=null,walkCycle=0,footSpeed=0,barrel=null,camLift=0,camLook=0,camYaw=0,screenRes=0;const phoneLike=!headless&&matchMedia('(pointer:coarse)').matches;
// A chosen resolution, or a TV, means that many real lines on the screen whatever size the browser says the page is.
const sharpFirst=()=>quality===1&&!!(screenRes||onTV);
const roadPaint=new Gn({color:0x6affcb,transparent:true,opacity:.79,depthWrite:false,side:Kn});
const laneLine=new as(A,roadPaint,200),tmp=new pn(),groups=new Map(),gates=[],signCards=[];
const paintCodes=[0xff482e,0x54ddff,0xffc345,0xa888ff,0x3bffaf];
const chrome=new Vn({color:0xbac5d1,metalness:.72,roughness:.26});
const neon=c=>new Gn({color:c,toneMapped:false});
function artBox(geo,mat,x,y,z,w,h,d,yaw=0,tint=0xffffff,cast=true){
 const id=geo.id+'-'+mat.id+'-'+cast;let group=groups.get(id);
 if(!group){group={geo,mat,cast,items:[]};groups.set(id,group)}
 tmp.position.set(x,y,z);tmp.rotation.set(0,yaw,0);tmp.scale.set(w,h,d);tmp.updateMatrix();
 group.items.push([tmp.matrix.clone(),new $e(tint)])
}
const concrete=new Vn({color:0xffffff,roughness:.85}),lampPaint=new Gn({color:0xffffff}),iron=new Vn({color:0xffffff,metalness:.34,roughness:.61});
function box(x,y,z,w,h,d,color,yaw=0,light=false,cast=true){artBox(A,light?lampPaint:concrete,x,y,z,w,h,d,yaw,color,cast)}
function panel(label,x,y,z,width,height,rot,color='#fcd471',sub=''){
 const tex=printSurface(768,192,(g,w,h)=>{
   g.fillStyle='#121e29';g.fillRect(0,0,w,h);g.fillStyle=color;g.fillRect(0,h-9,w,9);g.fillRect(0,0,13,h);
   g.textAlign='center';g.font='italic 1000 '+(sub?103:126)+'px Arial';g.fillStyle='#fffbe9';g.fillText(label,384,sub?113:139,705);
   if(sub){g.fillStyle=color;g.font='bold 36px Arial';g.fillText(sub,384,163,704)}
 });const m=new Gn({map:tex});m.userData.neon=true;signArt(label,m);town.box(cityMats.plain,x-ze(rot)*.09,y,z-wt(rot)*.09,width,height,.12,0x20262c,rot);
 const obj=k(s,N,m,x,y,z,width,height,1,rot);signCards.push(obj);return obj
}
function batches(){
 for(let {geo,mat,cast,items} of groups.values()){
   const obj=new as(geo,mat,items.length);
   items.forEach(([matrix,color],i)=>{obj.setMatrixAt(i,matrix);obj.setColorAt(i,color)});
   obj.castShadow=cast;obj.receiveShadow=true;obj.computeBoundingSphere();s.add(obj)
 }
 groups.clear()
}
const crown=new g0(1,7,5);
function bays(){
 for(let q of yards){
  const {x,z,side:d,color}=q;
  for(let a of [-1,1]){
    box(x+a*10,3.46,z,4,6.92,22,0x222d3c);
    box(x+a*8,2.79,z-d*11.1,.19,5.59,.19,color,0,true);
    box(x+a*7.38,.038,z-d*10,.154,.038,29,color,0,true,false);
    for(let j=0;j<6;j++)box(x+a*10,.7+.87*j,z-d*11.05,3.66,.61,.13,0x414751)
  }
  box(x,3,z+d*10,17,6,2,0x283141);
  box(x,6.34,z,24,1.39,22,0x232833);
  for(let a=0;a<5;a++)box(x,5.5,z-d*9+d*4*a,8.51,.18,.56,0xfff0c9,0,true);
  panel(q.label,x,6.7,z-d*11.22,12.95,2.81,d>0?Ke:0,'#42ffb2','↓    D R I V E    I N    ↓');
  const door=new pn();s.add(door);door.position.set(x,8.45,z-d*10.8);
  for(let j=0;j<16;j++)k(door,A,j%2?0x3f494d:0x586168,0,j*.35-2.64,0,16,.344,.15);
  gates.push(door)
 }
 for(let q of jobs){
    for(let n of [-1,1])box(q.p.x,.022,q.p.z+2.36*n,8.81,.02,.092,0xc6c1b9,0,false,false);
    box(q.p.x+4.25*q.side,.022,q.p.z,.16,.02,4.73,0xd5b875,0,false,false)
 }
}
function buildCity(){
 buildHeli();
 environment();makeMaterials();defineProps();propKinds.lampRoad={...propKinds.lamp,id:'lampRoad',items:[],loose:true};propKinds.oakWild={...propKinds.oak,id:'oakWild',geo:propKinds.oak.far,far:null,items:[],loose:true};
 land();blockIslands();
 const tall=structures.filter(q=>!q.tag).sort((a,b)=>Hi(a.x-75,a.z-90)-Hi(b.x-75,b.z-90))[0];
 for(const q of structures)q===tall?crownSpire(q):building(q);
 groundWork();dressForecourts();streetWork();loopWork();parkWork();greenWork();rampWork();alleyWork();viaduct();cityWall();overheads();bays();
 fine.flush();coarse.flush();town.flush();buildProps();buildSignals();batches();crashWorld.grid=crashMap();buildCrowd();buildLampLight();setScene(0,true);if(!headless&&!renderer.cpu){dressMaterials();applyLook();buildPost()}
}
// In model space the local positive Y axis runs along each arm bone.
function armPose(side,upper,lower){
 const b=bones[side+'Arm'],el=bones[side+'ForeArm'],w=bones[side+'Hand'];
 if(!b||!el||!w)return;
 const basis=e.matrixWorld.clone(),sg=side==='Right'?-1:1;
 function orient(d){
   const y=d.normalize(),x=Ci().crossVectors(y,Ci(-sg,0,0)).normalize(),z=Ci().crossVectors(x,y).normalize();
   return b.quaternion.clone().setFromRotationMatrix(basis.makeBasis(x,y,z))
 }
 const a=orient(upper),l=orient(lower);
 let base=b.parent,q=base.quaternion.clone();
 while(base.parent?.isBone){base=base.parent;q.premultiply(base.quaternion)}
 b.quaternion.copy(q.invert().multiply(a));el.quaternion.copy(a.invert().multiply(l));w.quaternion.identity()
}
const bones={},homePose={},axisX=Ci(1,0,0),axisZ=Ci(0,0,1);
let actorReady=false,shotAt=-1,flashObj,guns=[];
// SMG, carbine, rifle, sawed-off. Muzzle runs along the hand bone's +Y.
function armory(hand){
 const metal=new Vn({color:0x1b1f24,metalness:.72,roughness:.34}),poly=new Vn({color:0x101215,roughness:.62}),wood=new Vn({color:0x6b3f22,roughness:.5}),cyl=new Jo(1,1,1,9);
 const make=(parts,tip)=>{const g=new pn();hand.add(g);for(const [geo,m,x,y,z,w,h,d,r=0] of parts){const o=k(g,geo,m,x,y,z,w,h,d);o.rotation.x=r;o.castShadow=true}g.tip=tip;g.visible=false;return g};
 guns=[
  make([[A,metal,0,.13,0,.046,.30,.070],[cyl,metal,0,.33,-.012,.012,.16,.012],[A,poly,0,.02,.075,.034,.052,.14,.2],[A,metal,0,.15,.12,.026,.05,.20,-.1],[A,poly,0,-.13,0,.026,.24,.034],[A,poly,0,-.25,.03,.034,.03,.12],[A,metal,0,.12,-.045,.014,.12,.018]],.42),
  make([[A,metal,0,.12,0,.050,.34,.080],[cyl,poly,0,.38,0,.031,.24,.031],[cyl,metal,0,.58,0,.012,.20,.012],[A,poly,0,-.01,.075,.034,.055,.14,.2],[A,poly,0,.14,.12,.028,.075,.19,-.2],[A,poly,0,-.20,.018,.040,.26,.072],[A,metal,0,.13,-.060,.020,.16,.040]],.69),
  make([[A,metal,0,.10,0,.050,.38,.074],[cyl,metal,0,.58,0,.015,.62,.015],[cyl,poly,0,.88,0,.025,.09,.025],[A,wood,0,-.19,.03,.044,.36,.088],[A,wood,0,.32,.022,.042,.24,.048],[cyl,poly,0,.14,-.080,.026,.27,.026],[A,poly,0,.0,.08,.034,.05,.12,.2]],.94),
  make([[A,metal,0,.08,0,.066,.20,.072],[cyl,metal,-.020,.32,-.008,.019,.36,.019],[cyl,metal,.020,.32,-.008,.019,.36,.019],[A,wood,0,.26,.030,.054,.18,.034],[A,wood,0,-.06,.055,.042,.18,.060,.5]],.51)]
}
async function loadActor(){
 const asset=await new rl().setMeshoptDecoder(Zd).loadAsync(driverAsset);driver=asset.scene;
 avatar.add(driver);
 driver.traverse(o=>{if(o.isMesh){o.castShadow=true;o.frustumCulled=false}
   if(o.isBone){bones[o.name]=o;homePose[o.name]=o.quaternion.clone()}
 });
 const hand=bones.RightHand;
 if(hand){
   barrel=new pn();hand.add(barrel);armory(barrel);
   flashObj=spr(barrel,lightDisc,8,0xffc461,true);flashObj.position.set(.015,.253,0);flashObj.scale.setScalar(.31);
   barrel.visible=false
 }
 actorReady=true;dressDriver()
}
function moveActor(h){
 if(!ee.visible||!actorReady)return;
 let amp=Dt(footSpeed*.162,0,1),shoot=Ae-shotAt<1.18;
 walkCycle+=h*(footSpeed>0?6+footSpeed:0);
 function pose(name,x,z=0){
   const b=bones[name];if(!b)return;b.quaternion.copy(homePose[name]);b.rotateX(x);b.rotateZ(z)
 }
 for(let name of ['Left','Right']){
   const side=name==='Left'?1:-1,u=side*ze(walkCycle);
   pose(name+'UpLeg',u*.69*amp);pose(name+'Leg',lt(0,-side*wt(walkCycle))*.98*amp);
   pose(name+'Foot',-u*.15*amp);
   if(shoot)armPose(name,side===-1?Ci(-.26,-.15,.82):Ci(.29,-.37,.59),side===-1?Ci(.22,.12,.92):Ci(-.64,.4,.68));
   else armPose(name,Ci(side*.23,-1,-.16-u*.73*amp),Ci(-side*.048,-.96+.36*amp,.31-u*.64*amp))
 }
 if(barrel){barrel.visible=true;for(const [i,g] of guns.entries())g.visible=i===S.street.current;flashObj.position.set(0,guns[S.street.current].tip,0);flashObj.scale.setScalar(.75);flashObj.visible=Ae-shotAt<.075}
 avatar.position.y=.018+amp*ot(wt(walkCycle))*.053;
 pose('Spine',.18*amp);pose('Head',-.16*amp)
}
function walk(h,x,y){
 let l=lt(1,Hi(x,y));x/=l;y/=l;
 footSpeed=Hi(x,y)*(kt.shift?7.8:5.77);let p=ee.position,v=(kt.shift?7.8:5.77)*h;
 const dx=(wt(rt)*x-ze(rt)*y)*v,dz=(-ze(rt)*x-wt(rt)*y)*v;
 if(walkOK(point(p.x+dx,p.z)))p.x+=dx;
 if(walkOK(point(p.x,p.z+dz)))p.z+=dz;p.y=groundAt(p.x,p.z);
 if(footSpeed>.1||Ae-shotAt<.5)ee.rotation.y=Os(ee.rotation.y,Ae-shotAt<.5?rt+Ke:hi(dx,dz),1-Math.exp(-h*16))
}
function shoot(){
 if(Ae-shotAt<[.12,.17,.64,.64][S.street.current]||paused||stage==='lock'||stage==='finish'||introT>0)return;
 shotAt=Ae;
 const origin=ie?Ci(-.96,1.23,-.6).applyQuaternion(ie.quaternion).add(ie.position):ee.position.clone().add(Ci(.27*wt(rt),1.41,-.27*ze(rt)));
 const aim=Ci(0,0,.34).unproject(e).sub(e.position).normalize();
 let end=e.position.clone().addScaledVector(aim,155);
 // Look past the player's own vehicle, then verify the full segment from the window.
 if(!ie&&flashObj&&actorReady){avatar.updateWorldMatrix(true,true);const tip=flashObj.getWorldPosition(Ci());if(tip.distanceTo(origin)<1.5&&tip.y>ee.position.y+.9)origin.copy(tip)}
 scatter(Mn());kick=lt(kick,S.street.current===3?.075:.035);
 const near=e.position.clone().addScaledVector(aim,jt(Un(e.position,Mn())*.79,9));
 let hit=rayHC(near,end,s,ie);if(hit)end=hit.point;
 sendRound(origin,end)
}
function emission(p,v,r,life,tint,fire=false){
 if(headless)return;
 const m=spr(s,fire?lightDisc:tireMist(),9,tint,fire);m.position.copy(p);m.scale.setScalar(r);
 particles.push({m,v,r,life,age:0,fire});if(particles.length>145)particles.shift().m.removeFromParent()
}
function showContact(p,v){
 if(Ae-lastContact<.08)return;lastContact=Ae;kick=jt(.21,v*.011);
 kr('hit',jt(1,v*.06),p);for(let i=0;i<jt(15,v);i++)
 emission(p,Ci((Ai()-.5)*6,Ai()*5,(Ai()-.5)*6),.13,.19+Ai()*.23,0xffa531,true)
}
function ignition(c){
 if(c.burnt)return;c.burnt=true;c.paint.color.setHex(0x241e20);c.ignited=Ae;
 if(!crashWorld.trial&&c.parent===s){const m=chassis(c),v=motion(c,c===ie?nt:c.velocity||0,c.rotation.y);startTumble(c,{vx:v[0],vz:v[1]},17,Ai()<.5?-1.4:1.4);m.fling=true;kick=lt(kick,.5*jt(1,18/(Un(c.position,Mn())+6)));blastPush(c)}
 kr('blast',1,c.position);for(let i=0;i<32;i++){
   const a=Ai()*Ke*2;
   emission(c.position.clone().add(Ci(0,.9,0)),Ci(ze(a)*Ai()*6,1+Ai()*6,wt(a)*Ai()*6),2+Ai()*3,.35+Ai()*.61,i%3?0xff8710:0xffdc4b,true)
 }
}
function afterFX(h){
 for(let c of allCars().concat(crashWorld.trial?[ie]:[])){
   if(c.visible&&(c.burnt||xi(c)<37)&&Ae-(c.lastSmoke??-100)>.088){
     c.lastSmoke=Ae;
     const p=Ci(.26,1,-1.61).applyQuaternion(c.quaternion).add(c.position);
     emission(p,Ci(.39,2,.05),1.47,1.98,c.burnt?0x2c2427:0xb6b1a6);
     if(c.burnt&&Ae-c.ignited<4)emission(p,Ci(Ai()-.5,2.77,.1),1.51,.57,0xff4a05,true)
   }
 }
 for(let i=particles.length-1;i>=0;i--){
   const b=particles[i];b.age+=h;
   if(b.age>=b.life){b.m.removeFromParent();b.m.material.dispose();particles.splice(i,1);continue}
   const f=b.age/b.life;b.m.position.addScaledVector(b.v,h);b.m.material.opacity=(1-f)*(b.fire?1:.71);
   b.m.scale.setScalar(b.r*(1+f));b.m.material.rotation+=.9*h
 }
}
function displayVehicle(c){
 if(!c.visible)return;
 const d=Un(c.position,e.position),near=c===ie||(!started&&c===showCar)||!!crashWorld.trial||d<(quality===0?9:[phoneLike?12:19,phoneLike?9.5:14,9,8][load62]);
 const visible=d<(quality===0?120:260)||c===ie;
 c.shell.visible=visible;c.footprint.visible=visible&&!c.hcDynamics?.tumble&&!c.overturned;c.footprint.position.y=.075;
 const lamps=c===ie||c.auto&&!c.hijacked&&!c.spare||c.cop&&!c.job&&!c.stopped||!started;
 c.pools.visible=visible&&lamps&&d<(night?90:27)&&c.footprint.visible&&!c.burnt;c.pools.position.y=.05;{const own=c===ie&&headlight?.intensity>1&&!renderer?.cpu;for(const m of c.pools.children)if(m.material===frontPool){m.visible=!own;m.material.color.setHex(0xa3ceff).multiplyScalar(renderer?.cpu?1:.42)}}c.pools.children.forEach(m=>m.material.opacity=m.material===frontPool?(c.hcDynamics?.dark?0:night?.42:.10):(c.litBrake?.36:.10)*(night?1.3:.7));
 if(!visible){if(c.kitLight)c.kitLight.visible=false;return}
 carRange(c,!near);
 extraWheels(c.shell,near&&(!renderer?.cpu||!started||!!crashWorld.trial||quality>0));c.shell.fxLenses.visible=near&&!c.burnt&&lamps;
 c.lights.visible=d<[37,30,24,20][load62];c.reverseMat.color.setHex(c===ie&&nt<-.2?0xffffff:0x343943);
 c.nos.visible=c===ie&&Hs;
 c.smoke.visible=!(camMode===2&&c===ie&&!crashWorld.trial);
 for(let i=0;i<2;i++)c.blinkers[i].color.setHex((c===ie&&(i?Fe.steer<-.13:Fe.steer>.13)&&Ae%.6<.29)?0xffac29:0x693519);
 if(c.strobes)for(let [i,m] of c.strobes.entries())m.color.setHex(c.cop&&hot&&Math.floor(Ae*8)%2===i?(i?0x257dff:0xff0a24):0x263045);
 if(c.kitLight){c.kitLight.visible=near&&c===ie;c.kitLight.material.opacity=.29}
 c.driver.visible=near&&!c.burnt&&!!(c===ie||c.auto&&!c.hijacked||c.cop&&!c.stopped)&&stage!=='finish'&&!(camMode===2&&c===ie);
 if(c.skirt)c.skirt.visible=near&&!c.hcDynamics?.skin;
 if(c.realBody){for(const o of c.shell.children)o.visible=true;showModel(c,near||d<60)}
}
function drawGPS(){
 let count=0;
 if(!paused&&(mode==='story'||mode==='practice'||freeMark)&&stage!=='finish'){
   let a=Mn(),end=0;
   for(let i=1;i<route.length&&count<185;i++){
     let b=route[i],len=Un(a,b),yaw=hi(b.x-a.x,b.z-a.z);
     for(let j=2;j<len-1&&end+j<140;j+=5){
       const p=a.clone().lerp(b,j/len),gy=groundAt(p.x,p.z);
       for(let d of [-1,1]){
         tmp.position.set(p.x+d*.36*wt(yaw),gy+.11,p.z-d*.36*ze(yaw));tmp.rotation.set(0,yaw-d*.73,0);tmp.scale.set(.185,.028,1.27);tmp.updateMatrix();laneLine.setMatrixAt(count++,tmp.matrix)
       }
     }end+=len;a=b
   }
 }
 laneLine.count=count;laneLine.instanceMatrix.needsUpdate=true
}
function resize(){
 const w=innerWidth,h=innerHeight;
 e.aspect=w/h;e.updateProjectionMatrix();
 const rows=renderer.cpu?0:screenRows[screenRes]||(onTV&&quality?1080:0);
 renderer.setPixelRatio(rows?rows/jt(h,w*.75)*renderScale:jt(devicePixelRatio,quality===2?1.72:1.19,Math.sqrt((quality===2?2080000:quality===1?1150000:490000)/(w*h)))*renderScale);
 renderer.setSize(w,h,false);sizePost()
}
function draw(h){
 camera(h);moveActor(h);cullProps();growTurf();swapDetail();runSignals();turnWheel(h);crowd(h);afterFX(h);drawGPS();
 for(let c of crashWorld.trial?crashWorld.fleet:B)displayVehicle(c);
 for(let [i,o] of gates.entries())o.position.y=2.8+5.66*(stage==='finish'&&job.drop===i?garageDoor:1);
 for(let sign of signCards)sign.visible=Un(e.position,sign.position)<420;
 sky.position.copy(e.position);skyU.time.value=Ae;U62.drift.value.set(Ae*.0011,Ae*.0006);U62w.t.value=Ae;lightRig();
 sun.position.copy(sun.target.position).addScaledVector(sunWay,150);
 if(!headless)renderFrame(h)
}
// Frangible forecourt dividers are set back from through lanes and driveways.
const forecourts=[];
// The panes are bus shelters, the walls are lot boundaries, the rails guard the kerb end.
function dressForecourts(){const M=cityMats;for(const {x,z,type} of forecourts){
 if(type===0)for(const e1 of [-1,1]){fine.box(M.plain,x+e1*2.25,.85,z,.46,1.7,.46,0x8a4a34);fine.box(M.plain,x+e1*2.25,1.76,z,.58,.14,.58,0xd8cdb8);solid(x+e1*2.25,z,.46,.46,1.8).solid=false}
 if(type===1){fine.box(M.metal,x,2.46,z+.75,4.7,.12,1.9,0x2a3036);fine.box(M.glow,x,2.38,z+.75,4.2,.03,.12,0xfff2d0);for(const e1 of [-1,1])for(const f of [0,1.5])fine.box(M.metal,x+e1*2.24,1.2,z+f,.09,2.4,.09,0x2a3036);fine.box(M.plain,x,.47,z+.62,2.6,.07,.42,0x8a5c33);for(const e1 of [-1,1])fine.box(M.metal,x+e1*1.1,.22,z+.62,.07,.44,.36,0x2a3036);fine.box(M.plain,x+2.7,1.35,z+1.6,.08,2.7,.08,0x59636c);fine.box(M.plain,x+2.7,2.55,z+1.6,.06,.5,.6,0x2f6fd8)}
}}
function resetStreetProps(){
 for(let q of forecourts){
   if(!q.prop?.broken&&!q.prop?.yield&&q.prop)continue;
   if(q.prop){
     for(let obj of q.prop.parts){obj.removeFromParent();if(obj.geometry!==A)obj.geometry.dispose()}
     crashWorld.props.splice(crashWorld.props.indexOf(q.prop),1)
   }
   const {x,z,type}=q;
   if(type===0){q.prop=brickWall(x,z);q.prop.top=1.44}
   if(type===1){
     const a=q.prop=crashBox(x,z,2.13,.055,'glass');
     a.top=2.29;a.breakAt=6;a.pane=(u,v)=>Ci(x+(u-.5)*4.26,.04+v*2.25,z);
     const glass=glints[3]??=new Vn({color:0x60bdd9,roughness:.11,metalness:.42,transparent:true,opacity:.63});
     a.parts=[k(s,A,glass,x,1.165,z,4.26,2.25,.11)];
     for(let y of [.1,1.3,1.4,2.23])a.parts.push(k(s,A,0xd4edf3,x,y,z,4.26,.04,.116));
     crashWorld.props.push(a)
   }
   if(type===2){q.prop=steelBarrier(x,z);q.prop.top=1.29}
 }
}
for(let q of jobs){
 let x=q.p.x+q.side*3.2,z=q.p.z-15.9;
 if(Un(snap({x,z}).p,{x,z})>snap({x,z}).r.width/2+4)forecourts.push({x,z,type:q.id%3})
}
