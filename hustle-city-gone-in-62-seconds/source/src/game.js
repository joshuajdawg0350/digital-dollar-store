const SAVE='hc_gone62_campaign_2';
const pilotNames=['Midas','Mikolaj','King Balsey'],perks=['Faster boost refill','Shorter police search','Reinforced bodywork'];
const chapter=['Keys to the city','The chop list','Breaking the convoy','Red and blue','Eleanor'];
const directions=[
 'Midas has a buyer for 25 cars. The first five prove we can handle the rest.',
 'The yards are sharing plates. Pick up the next five before the patrols close in.',
 'The buyer split the convoy. Pull each car off its lot and bring it in alone.',
 'Dispatch knows our routes. Take the shortcuts and make the handoff.',
 'Five names left. The buyer gets the shipment, we keep Eleanor and five million.'
];
let runStats;
function sideOrder(q){
 return ['Keep 90% bodywork','Shake the patrol','Hit '+(52+Math.floor(q.id/5)*4)+' mph','Save the nitrous','Hold a slide for 0.6 s'][q.id%5]
}
function metOrder(q){
 return [xi(q.car)>=90,runStats.escaped,runStats.max>=(52+Math.floor(q.id/5)*4),!runStats.boost,runStats.slide>=.6][q.id%5]
}
const fresh=()=>({done:0,cash:0,elapsed:[],pilot:0});
let record=fresh(),mode='cover',job=jobs[0],stage='seek',clock=0,doorTime=0,loss=0,caught=0,hot=false,entered=0,route=[],routeDue=0,alertTime=0,fireTime=0,burstTime=0,fireHeld=false,lockProgress=0,paused=false,stolen=null,driven=0,award=0,stopping=0,camMode=0,viewDrag=0,garageDoor=1,cashTime=0,practice=false,failTime=0,finishName='',heatCount=0,sessionCash=0;
const cops=[],traffic=[],park=[],particles=[],stolenSet=new Set();
const hub=point(7,118);
const menuPos=point(5,110);
function readProgress(){
 try{const x=JSON.parse(localStorage.getItem(SAVE));if(x&&Number.isInteger(x.done)&&x.done>=0&&x.done<=25&&x.elapsed?.length===x.done&&Number.isFinite(x.cash)&&perks[x.pilot])record=x}catch{}
}
let savedOK=true;
function save(){try{localStorage.setItem(SAVE,JSON.stringify(record));savedOK=true}catch{savedOK=false}}
function putCar(kind,paint,p,yaw,own){
 const c=tt(p.x,p.z,paint,yaw,kind,own);c.idKey=B.length;c.home=p.clone();c.homeYaw=yaw;c.visible=false;
 B.push(c);c.velocity=0;c.driver.visible=c.passenger.visible=false;c.tag.visible=true;
 return c
}
// Every target is parked at the curb outside its address, nose down the street. Gas means go.
for(const q of jobs){
 const at=snap(q.p),l=Un(at.p,q.p)||1,lx=(q.p.x-at.p.x)/l,lz=(q.p.z-at.p.z)/l,yaw=hi(-lz,lx),o=at.r.width/2-1.25;
 q.spot={x:at.p.x+lx*o,z:at.p.z+lz*o,yaw,fx:-ze(yaw),fz:-wt(yaw),lx,lz}
}
const laneClear=p=>!jobs.some(q=>{const dx=p.x-q.spot.x,dz=p.z-q.spot.z,a=dx*q.spot.fx+dz*q.spot.fz,b=dx*q.spot.lx+dz*q.spot.lz;return a>-14&&a<170&&ot(b)<4});
for(const q of jobs){
 q.car=putCar(q.kind,q.paint,point(q.spot.x,q.spot.z),q.spot.yaw,true);
 q.car.job=q;
 q.car.plateCode=q.name.toUpperCase();
 const mat=new Gn({map:printSurface(384,148,(g,w,h)=>{
   g.fillStyle='#f2ece0';g.fillRect(0,0,w,h);g.lineWidth=10;g.strokeStyle='#12192f';g.strokeRect(4,4,w-8,h-8);
   g.textAlign='center';g.fillStyle='#c12418';g.font='900 24px Arial';g.fillText('H U S T L E   C I T Y',192,35);
   g.fillStyle='#12233d';g.font='900 85px Arial';g.fillText(q.car.plateCode,192,118,345)
 })});
 const tagMat=q.car.tag.material;for(let mesh of q.car.shell.children)if(mesh===q.car.tag||mesh.material===tagMat)mesh.material=mat
}
const hero=jobs[24].car;
const taxi=putCar('Torque',0x28304b,hub,0);
// Cars that belong at each address, in the bays either side of the target.
for(const q of jobs)for(const [n,kind] of (siteExtra[q.site]||[]).entries())park.push(putCar(kind,[0xc9ccd0,0x7a2f2a,0x2a4a6a,0x1c2024,0xe0a83a,0x5a6e58][(q.id+n*2)%6],point(q.p.x+q.side*(n?.4:-.3),q.p.z+(n?9.2:-5.05)),q.side*Ke/2));
// Kerbside cars on every inner avenue and street, clear of lots, bays, ramps and corners.
for(let i=1;i<=5;i++)for(let j=0;j<6;j++)for(const across of [0,1]){
 if((i*3+j*5+across)%3===0)continue;
 const n=park.length,side=n%2?-1:1,w=widthAt(i),t=.24+.13*((n*7)%4);let x=avenues[i]+side*(w/2-1.2),z=lerp(streets[j],streets[j+1],t),yaw=side>0?0:Ke;
 if(across){const a=j%5+1;x=lerp(avenues[i-1],avenues[i],t);z=streets[a]+side*(widthAt(a)/2-1.2);yaw=side>0?Ke/2*3:Ke/2}
 const p=point(x,z);if(!laneClear(p)||lots.some(q=>Un(q.p,p)<17)||yards.some(q=>Un(q,p)<30)||ramps.some(q=>Un(q,p)<20)||roads.some(r=>r.cut&&Un(projectRoad(p,r).p,p)<r.width/2+4))continue;
 park.push(putCar(['Pickup','Van','Pulse','Torque','Estate','Regent','Coyote','Summit','Rally','Classic','Baron','Kaido','Cab','Sovereign','Fastback','Speedster','Lowline','Starfin'][n%18],palette[(i+j*3)%8],p,yaw));
 // Most spots have a neighbour.
 if(n%5<2){const f=(n%2?1:-1)*6.6,q2=point(p.x-ze(yaw)*f,p.z-wt(yaw)*f);if(laneClear(q2)&&!lots.some(q=>Un(q.p,q2)<17)&&!yards.some(q=>Un(q,q2)<30)&&!nodes.some(q=>Un(q.p??q,q2)<30))park.push(putCar(['Regent','Estate','Pulse','Cab','Coyote','Pickup','Rally'][n%7],palette[(i*3+j)%8],q2,yaw))}
}
for(let i=0;i<64;i++){
 const d=roads[(i*7+4)%84];
 let c=putCar(['Cab','Regent','Torque','Van','Pulse','Pickup','Estate','Rally','Shuttle','Coyote','Summit','Cab','Sovereign','Classic','Regent','Kaido','Baron','Fastback','Cab','Pulse','Lowline','Van','Torque','Estate','Baja','Starfin','Fang','Regent','Pickup','Limo'][i%30],[0xc02924,0xd5c8af,0x90969c,0x132032,0x8a2931,0x30578a,0xe8ecf0][i%7],d.a.clone().lerp(d.b,.36),0);
 c.auto=true;c.startRoad=d;traffic.push(c)
}
for(let i=0;i<8;i++){const c=putCar(i===3||i===6?'Summit':'Patrol',0x101418,point(0,0),0);c.cop=true;c.unit=i;if(!c.strobes)fitLightbar(c);cops.push(c)}
function restoreCar(c,position=c.home,yaw=c.homeYaw){
 repairShell(c);crashWorld.moving.delete(c);c.hcDynamics=null;c.velocity=0;c.overturned=false;c.downed=false;c.rotation.set(0,yaw,0);c.position.copy(position);
 S.rideHP[c.idKey]=100;setWreck(c,false);ms(c);c.roll(0,0);c.brake(false);c.spin(0,0,0);
 for(const slot of suspension(c))if(slot.wheel)slot.rest=slot.wheel.position.y=c.tuneHC.r;
 c.hijacked=false;c.speed=0;c.back=0;c.stuck=0;c.autoPause=0;c.inactive=0;c.driver.visible=c.passenger.visible=false;c.nos.visible=false;c.visible=true;c.stopped=false
}
function wipeFX(){
 for(const x of crashWorld.pieces)discardPiece(x);crashWorld.pieces.length=0;
 for(const x of particles){x.m.removeFromParent();x.m.material.dispose()}particles.length=0;clearRubber();
 for(let r of flightHC.live)r.line.removeFromParent();flightHC.live.length=0;
 for(let r of flightHC.effects){r.node.removeFromParent();if(r.node.isSprite)r.node.material.dispose()}flightHC.effects.length=0;
 crashWorld.moving.clear()
}
function stopKeys(){kt={};fireHeld=false;resetTouch()}
function clearRun(){
 wipeFX();resetStreetProps();resetProps();stopKeys();S.rideHP={};S.health=100;Fe={};ie=null;nt=0;rt=0;un=.12;boost=100;
 lastContact=-10;kick=0;camLift=0;shotAt=-2;runStats={boost:false,escaped:false,max:0,slide:0,drift:0,bonus:0};stage='seek';freeMark=null;clock=entered=caught=loss=driven=doorTime=stopping=lockProgress=alertTime=failTime=0;
 alarmAt=reckless=0;raceFrom=Ae;pinned=0;Hs=paused=hot=ended=false;heat=heatCount=combo=slowmo=0;clearBlockade();if(heli)heli.visible=heli.beam.visible=heli.pool.visible=false;if(!headless)pe('radio').textContent=pe('style').textContent='';garageDoor=1;camMode=0;viewDrag=0;route=[];routeDue=0;stolen=null;stolenSet.clear();
 for(const c of B)c.visible=false;ee.visible=false
}
function launchRun(index,kind='story',choice=24){
 clearRun();mode=kind;started=true;ln=arcadeRace=kind==='free';practice=kind==='practice';
 job=jobs[index%25];
 for(let c of B){
    if(c.cop||c.spare||c.job&&!ln&&c!==job.car)continue;
    restoreCar(c);
    if(c.auto)seedTraffic(c)
 }
 if(ln){
   const car=jobs[choice].car;
   stolenSet.add(car);taxi.visible=false;car.position.copy(hub);car.rotation.y=0;enter(car);
 }else if(practice){
   const c=job.car;c.position.copy(job.yard.gate);c.position.z-=job.yard.side*12;c.rotation.y=job.yard.side>0?Ke:0;
   enter(c);hot=false;for(let c of cops)c.visible=false
 }else{
   // On foot, on the sidewalk, a step from the driver's window.
   const q=job.spot;let pos=null;for(const [a,b] of [[-1.5,2.35],[-.4,2.35],[.8,2.35],[-2.6,2.4],[1.9,2.4],[-1.5,2.9],[-3.4,1.2],[0,3.2]]){const t=point(q.x+q.fx*a+q.lx*b,q.z+q.fz*a+q.lz*b);if(walkOK(t)){pos=t;break}}
   ee.position.copy(pos||point(q.x+q.lx*2.35,q.z+q.lz*2.35));ee.visible=true;rt=q.yaw+.52;ee.rotation.y=rt+Ke
 }
 if(kind==='story'){introT=headless?0:3.6;setScene(chapterScene[Math.floor(job.id/5)])}else setScene(freeScene);
 if(!headless){if(renderer?.cpu)resize();screen('play');notify(ln?'Open city  /  Pause to switch cars':practice?'Drive through the marked door':job.tip,4.5);updateHUD(true)}
}
function enter(c){
 ie=c;nt=0;camYaw=rt=c.rotation.y;camLook=0;ee.visible=false;boost=100;c.driver.visible=true;c.occupied=true;
 c.autoPause=0;const m=chassis(c);m.free=m.yawRate=m.slip=m.nodV=m.swayV=m.turn=0;
 Fe={rot:0,cam:0,steer:0,gear:1,look:0,spin:0,load:0,shift:0,rpm:960,revlock:0,bend:null};
 if(c===job.car&&!ln&&stage==='seek'){stage='run';stolen=c;clock=0;routeDue=0;if(!practice)chase(job.heat,[0,26,22,19,16,14][job.heat])}
 else if(!stolenSet.has(c)&&!practice&&c!==taxi&&!c.cop&&c!==job.car&&!hot)chase(1,10);
 stolenSet.add(c);c.hijacked=true;kr('slam',.7);lockProgress=0
}
function nearby(){
 let d=5.55,pick=null;
 for(const c of B)if(c.visible&&!c.burnt&&(!c.cop||c.stopped)&&ot(c.velocity)<2.7){
  // The car on the list wins the prompt whenever it is in reach, unless another car is right at your elbow.
  const reach=Un(ee.position,c.position);let dx=reach-(c===job?.car&&stage!=='run'&&!stolenSet.has(c)?1.9:0);if(reach<5.55&&dx<d){d=dx;pick=c}
 }
 return pick
}
function walkOK(p){
 for(const a of crashWorld.props)if(!a.broken&&ot(p.x-a.x)<a.w+.3&&ot(p.z-a.z)<a.h+.3)return false;

 const q=crashWorld.grid??=crashMap();
 for(let o of q.get(Math.floor(p.x/12)*1024+Math.floor(p.z/12))||[]){if(o.broken)continue;const dx=p.x-o.x,dz=p.z-o.z,c=o.cs??1,n=o.sn??0;if(ot(dx*c-dz*n)<o.w+.32&&ot(dx*n+dz*c)<o.h+.32)return false}
 for(let c of B)if(c.visible&&ot(c.position.x-p.x)<5&&ot(c.position.z-p.z)<5){
   const pt=nearestBody(bodyBox(c,c.position.x,c.position.z,c.rotation.y),p.x,p.z);
   if(Un(pt,p)<.29)return false
 }
 return true
}
function interact(){
 if(introT>0){introT=0;return}
 if(paused||mode==='menu'||stage==='finish'||stage==='fail')return;
 if(!ie){
   const c=nearby();
   if(!c){notify('Move closer to a parked car');return}
   if(stolenSet.has(c)||c===taxi)return enter(c);
   if(stage==='lock')return;
   lockCar=c;stageBefore=stage;stage='lock';lockProgress=0;lockPointer=0;kr('lock',.6);return
 }
 if(groundSpeedHC()>3){notify('Brake before getting out');return}
 for(let x of [-1.89,1.89,-2.58,2.58]){
   let pos=point(x,-.3).applyQuaternion(ie.quaternion).add(ie.position);
   if(!walkOK(pos))continue;
   ee.position.copy(pos);ee.visible=true;ie.driver.visible=false;ie.brake(false);ie.roll(0,0);ie.occupied=false;
   ie.velocity=0;ie=null;nt=0;camMode=0;Hs=false;kr('slam',.62);return
 }
 notify('Both doors blocked')
}
let lockCar=null,stageBefore='',lockPointer=0;
function latch(){
 if(stage!=='lock')return interact();
 const good=ot(lockPointer-.5)<.22;
 if(!good){kr('lock',.55);notify('Tap inside the green band');return}
 stage=stageBefore;enter(lockCar);notify(hot?'Patrol alerted  /  Break sight':'Keys in  /  Go')
}
function blocksSight(p,q){
 const a=p.clone(),b=q.clone();a.y=b.y=1.5;
 const v=b.clone().sub(a),n=Math.ceil(v.length()/4),grid=crashWorld.grid??=crashMap();
 for(let j=0;j<=n;j++){
   const x=lerp(p.x,q.x,j/n),z=lerp(p.z,q.z,j/n);
   for(let o of grid.get(Math.floor(x/12)*1024+Math.floor(z/12))||[])if(!o.broken&&!o.low&&o.solid!==false&&o.top>2.6&&ot(x-o.x)<o.w&&ot(z-o.z)<o.h)return true
 }
 return false
}
function goalPoint(){
 if(ln)return freeMark;
 if(stage==='run'&&ie===job.car){let y=job.yard;return Un(Mn(),y.gate)<17||Un(Mn(),y.p)<17?y.p:y.gate}
 return job.car.position
}
let freeMark=null;
function refreshPath(){
 const dest=goalPoint();route=dest?pathTo(Mn(),dest):[];routeDue=.24
}
function fail(reason){
 if(stage==='fail'||stage==='finish')return;
 stage='fail';finishName=reason;failTime=0;kr('hit',.63)
}
let bayFrom,bayAngle;
function finish(){
 if(stage==='finish')return;
 hot=false;stage='finish';bayFrom=ie.position.clone();bayAngle=ie.rotation.y;cashTime=0;award=0;stopKeys();nt=0;ie.brake(true);ie.roll(0,0);ie.driver.visible=false;
 if(!practice&&mode==='story'){
   runStats.bonus=metOrder(job)?375:0;
   award=runStats.bonus+500+job.id*75+Ii(xi(ie))*4+(clock<=62?620:0)+(runStats.style||0)+(job.id===24?5000000:0);
   record.cash+=award;record.elapsed.push(Math.round(clock*100)/100);record.done=job.id+1;save()
 }
 kr('cash',.75)
}
function mission(h){
 if(stage==='finish'){cashTime+=h;
  let t=Dt(cashTime/.94,0,1);t=t*t*(3-2*t);
  ie.position.copy(bayFrom).lerp(job.yard.p,t);
  ie.rotation.y=Os(bayAngle,job.yard.side>0?Ke:0,t);ie.spin((1-t)*h*Un(bayFrom,job.yard.p)*2);
  garageDoor=Dt((1.62-cashTime)/.79,0,1);if(cashTime>1.64&&!headless)showReceipt();return}
 if(stage==='fail'){failTime+=h;if(failTime>1.8&&!headless)showFailure();return}
 if(ie&&xi(ie)<=0||!ln&&job.car.burnt)return fail('Wrecked');
 if(stage==='lock'){
   lockProgress+=h;lockPointer=.5-.5*wt(lockProgress*(3.4+job.heat*.3));
   if(!lockCar.visible||Un(ee.position,lockCar.position)>6){stage=stageBefore;lockProgress=0}
 }
 if(stolen){
   clock+=h;
   if(ie===job.car){
     const d=Un(ie.position,job.yard.p);driven+=groundSpeedHC()*h;
     runStats.boost||=Hs;runStats.max=lt(runStats.max,groundSpeedHC()*2.23694);
     runStats.drift=ot(chassis(ie).slip)>1.9?runStats.drift+h:0;
     runStats.slide=lt(runStats.slide,runStats.drift);
     if(d<16&&ot(ie.position.x-job.yard.x)<7.6){
       if(groundSpeedHC()<13.6){finish();return}
       if(!headless&&alertTime<Ae)notify('Brake under 30 mph to deliver',1)
     }
   }
 }
 routeDue-=h;if(routeDue<=0)refreshPath()
}
// Pinned between solid things with the pedal down: set the car back on its lane.
let pinned=0,pinAt=null;
function freeCar(h,gas){
 if(!ie||ie.burnt||stage==='finish'||stage==='fail'){pinned=0;return}
 const c=ie,police=cops.some(q=>q.visible&&!q.burnt&&!q.overturned&&Un(q.position,c.position)<9);
 // Rocking back and forth inside two metres counts as stuck, so speed alone is not the test.
 if(!pinAt||Un(pinAt,c.position)>2||police){pinAt=c.position.clone();pinned=0}
 if(ot(gas)>.25)pinned+=h;if(pinned<3.4)return;pinned=0;pinAt=null;
 const at=snap(c.position),r=at.r,ahead=route.length>1?route[jt(2,route.length-1)]:r.b;
 for(const d of [0,9,-9,18,-18,30]){
  const q=r.a.clone().lerp(r.b,Dt((at.f*r.length+d)/r.length,.04,.96)),yaw=Un(r.a,ahead)<Un(r.b,ahead)?r.angle:r.angle+Ke,x=q.x+wt(yaw)*3,z=q.z-ze(yaw)*3;
  if(carContact(c,x,z,yaw,null))continue;
  c.position.set(x,groundAt(x,z),z);c.rotation.set(0,yaw,0,'YXZ');nt=0;rt=camYaw=yaw;const m=chassis(c);m.g=null;m.slip=m.yawRate=m.turn=m.vy=m.y=0;notify('Back on the road',1.4);return
 }
}
function stepGame(dt,turn,gas){
 if(introT>0&&!headless){introT-=dt;if(ot(turn)+ot(gas)>.5&&introT<2.9)introT=0;Ae+=dt;trafficStep(jt(dt,.034));return}introT=0;
 const steps=lt(1,Math.ceil(dt*60));
 for(let n=0;n<steps;n++){
   const h=dt/steps;Ae+=h;crashTick(h);tickRounds(h);
   if(stage!=='finish'&&stage!=='fail'){
     if(ie){dp(h,turn,gas,ie.position);ie.velocity=nt;freeCar(h,gas)}
     else if(stage!=='lock')walk(h,turn,gas);
     streetAI(h)
   }
   for(const prop of crashWorld.props)if(prop.guard&&prop.yield)bendGuard(prop,h);
   mission(h)
 }
}
