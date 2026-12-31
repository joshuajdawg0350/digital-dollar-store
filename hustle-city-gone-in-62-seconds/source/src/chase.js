// THE CHASE. Cruisers use the same tires, collision and impulse code as the player.
// They have roles, they predict, they set up ahead of you, and they lose you if you
// break the line of sight and stay gone.
let heat=0,heatClock=0,lastSeen=null,seenNow=true,blockAt=0,spikeAt=0,blockade=null,spikes=null,heli=null,combo=0,comboUntil=0,slowmo=0,wantedPeak=0,dispatchDue=0;
const heatUnits=[0,2,3,4,5,6],heatCap=[0,62,70,79,87,96],lossTime=n=>(3+n*.8)*(record.pilot===1?.68:1);
function fitLightbar(c){
 const top=c.roofY;for(const d of [-1,1]){const m=H(d>0?0x127aff:0xfb1a19);k(c.shell,A,m,d*.27,top+.10,.05,.46,.09,.24);(c.strobes??=[]).push(m)}
 k(c.shell,A,0x0c0e12,0,top+.055,.05,1.06,.05,.27);
 for(const d of [-1,1])k(c.shell,N,j('CITY POLICE','#e9edf2','#0c1830'),d*1.045,.66,.04,1.5,.27,1,d*Ke/2)
}
// raceHeat: 0 off, 1 earn it, 3 or 4 start with that many stars. Free race only.
let alarmAt=0,holdUntil=0,trapAt=0,trapLast=-9,trapNow=false,patrolGap=1e3,raceHeat=1,raceSafe=false,reckless=0,lastBump=0,raceFrom=0,contact=false;
const headStart=()=>hot?lt(0,alarmAt-Ae):0;
function chase(level,grace=0){
 if(hot){if(!headStart())raiseHeat(level);return}
 alarmAt=Ae+grace;holdUntil=grace?alarmAt+[0,6,6,5,5,5][Dt(level,1,5)]:Ae+4;contact=false;trapNow=false;trapLast=-9;patrolGap=1e3;
 hot=true;heat=Dt(level,1,5);heatCount=heat;wantedPeak=heat;entered=Ae;loss=caught=heatClock=0;lastSeen=Mn().clone();seenNow=true;blockAt=Ae+11;spikeAt=Ae+19;dispatchDue=0;
 const at=snap(Mn());
 for(const c of cops){c.visible=false;c.unitOut=0}
 // First unit is close behind, the next rolls in from the cross street.
 for(let i=0;i<heatUnits[heat];i++)deploy(cops[i],i===0?92+heat*6:i===1?128+heat*8:0);if(grace)for(const c of cops)c.visible=false;
 if(grace){say('Vehicle reported stolen');return}
 say(['Unit in pursuit','All units, stolen vehicle','Suspect is armed with horsepower'][Ii(Ai()*2)])
}
const heatCeiling=()=>ln?5:jt(5,job.heat+2);
function raiseHeat(n){n=Dt(n,1,heatCeiling());if(n<=heat)return;heat=heatCount=n;wantedPeak=lt(wantedPeak,n);say(['','','More units rolling','Air unit is up. Block the road','Spike strips out','Everybody. Stop that car'][n]);kr('radio',.5)}
function say(t){if(headless||!hot)return;pe('radio').textContent='DISPATCH  /  '+t;dispatchDue=Ae+3.4}
// Put a unit back in play where the player cannot see it arrive.
function deploy(c,dist=0,ahead=false){
 const p=Mn(),v=groundSpeedHC(),f=ie?Ci(-ze(ie.rotation.y),0,-wt(ie.rotation.y)):Ci(0,0,-1);
 let best=null,score=-1e9;
 for(let n=0;n<70;n++){
  const r=roads[Math.floor(Ai()*roads.length)],t=.1+Ai()*.8,q=r.a.clone().lerp(r.b,t),d=Un(q,p);
  if(d<(dist?lt(55,dist*.8):85)||d>(dist?lt(110,dist*1.6):240))continue;
  const dot=((q.x-p.x)*f.x+(q.z-p.z)*f.z)/d,hidden=d>150||blocksSight(p,q);
  let k=-ot(d-(dist||(ahead?170:115)))*.02+(ahead?dot:-dot)*(dist?1.8:1)+(hidden?1.1:dot<-.2?.6:-2);
  if(allCars().some(o=>o!==c&&o.visible&&Un(o.position,q)<9))k-=4;
  if(k>score){score=k;best={q,r}}
 }
 if(!best){const r=snap(p).r;const g=nodes.filter(n=>Un(n,p)>95).sort((a,b)=>Un(a,p)-Un(b,p))[0];best={q:g.clone(),r:roadBetween.get(g.id*1000+g.adj[0].to.id)||r}}
 const {q,r}=best,yaw=hi(q.x-p.x,q.z-p.z),dir=ot(hi(ze(r.angle+Ke-yaw),wt(r.angle+Ke-yaw)))<Ke/2?r.angle+Ke:r.angle;
 restoreCar(c,point(q.x+wt(dir)*3,q.z-ze(dir)*3),dir);
 c.speed=Dt(v*.92,9,44);c.velocity=c.speed;c.stuck=c.back=c.unseen=0;c.think=0;c.stopped=c.blocking=false;c.driver.visible=true;c.route=null;c.hold=false;c.fadeAt=0;c.position.y=groundAt(c.position.x,c.position.z)
}
// No unit closes inside this distance until the head start is truly over.
const standOff=62;
// Trapped means trapped: the car is stopped, it cannot roll forward, it cannot roll back,
// and a cruiser is one of the things in the way. A cruiser pulling alongside is not a trap.
function boxedIn(){
 if(!ie)return cops.some(c=>c.visible&&!c.burnt&&!c.overturned&&Un(c.position,Mn())<4.2);
 if(ie.overturned||ie.burnt)return cops.some(c=>c.visible&&!c.burnt&&!c.overturned&&Un(c.position,Mn())<9);
 if(ot(nt)>2.2)return false;
 const p=ie.position,a=ie.rotation.y;let cop=false;
 for(const d of [-1,1]){let shut=false;
  for(const m of [.7,1.5,2.4]){const dx=-ze(a)*d,dz=-wt(a)*d,h=carContact(ie,p.x+dx*m,p.z+dz*m,a);
   if(h&&!h.target?.breakAt&&h.nx*dx+h.nz*dz<-.25){shut=true;if(h.other?.cop||cops.includes(h.other))cop=true;break}}
  if(!shut)return false}
 return cop
}
const bustTime=()=>11-heat;
function lose(){
 if(stolen)runStats.escaped=true;
 hot=false;loss=caught=0;heat=heatCount=0;
 for(const c of cops)if(!c.overturned&&!c.burnt){c.stopped=true;c.fadeAt=Ae+5}else c.fadeAt=Ae+9;
 clearBlockade();if(!headless)pe('radio').textContent='';
 notify('Clear  /  '+(stage==='run'?job.yard.label:'Patrol lost'));kr('cash',.4)
}
function copDown(c,how){
 if(c.downed)return;c.downed=true;c.unitOut=Ae+13-heat;runStats.takedowns=(runStats.takedowns||0)+1;
 if(Un(c.position,Mn())<130){score62('TAKEDOWN',250,18);if(ie&&Un(c.position,Mn())<55)slowmo=lt(slowmo,.42)}
 if(runStats.takedowns%2===0)raiseHeat(heat+1)
}
// Style: near misses, takedowns, air and slides pay cash and nitrous.
function score62(label,cash,gas){
 if(!ie||practice)return;
 combo=Ae<comboUntil?combo+1:1;comboUntil=Ae+3.2;const pay=Ii(cash*(1+(combo-1)*.25));runStats.style=(runStats.style||0)+pay;boost=jt(100,boost+gas);
 if(!headless){const o=pe('style');o.textContent=label+(combo>1?'  x'+combo:'')+'   +$'+pay;o.classList.remove('pop');void o.offsetWidth;o.classList.add('pop')}
}
function landing(air){if(air>.42&&!ended)score62('AIR '+air.toFixed(1)+' s',120+air*160,10);runStats.air=lt(runStats.air||0,air)}
// A fireball shoves the cars around it.
function blastPush(src){for(const c of allCars()){if(c===src||!c.visible||c.burnt)continue;const d=Un(c.position,src.position);if(d>9.5)continue;const m=chassis(c),f=(9.5-d)*.95,x=(c.position.x-src.position.x)/(d||1),z=(c.position.z-src.position.z)/(d||1);
 if(c===ie){m.slip+=(x*wt(c.rotation.y)-z*ze(c.rotation.y))*f*.6;m.yawRate+=(Ai()-.5)*f*.2}else if(!m.tumble){m.vx=x*f;m.vz=z*f;m.free=1;crashWorld.moving.add(c)}yl(c,f*3)}}
function showSparks(p,v){if(headless)return;for(let i=0;i<jt(9,v*1.4);i++)emission(p,Ci((Ai()-.5)*7,1+Ai()*4,(Ai()-.5)*7),.07,.18+Ai()*.22,0xffb04a,true)}
// ---- Shared AI car step. Steering, throttle and brakes go through cityGrip.
function driveAI(c,aim,far,h,vMax,push=1,hand=false){
 const m=chassis(c);if(m.free>0||m.tumble||c.burnt||c.overturned||c.hijacked)return;
 const steps=ot(c.speed)>32?2:1,dt=h/steps,[grab,watts]=motorHC[c.lineName],tune=tuneHC(c);
 for(let n=0;n<steps;n++){
  const p=c.position,a=c.rotation.y,v=c.speed,ang=hi(p.x-aim.x,p.z-aim.z),diff=hi(ze(ang-a),wt(ang-a));
  const fa=hi(p.x-far.x,p.z-far.z),turn=ot(hi(ze(fa-a),wt(fa-a)));
  // Pick a corner speed the tires can hold, brake before the bend.
  const grip=tune.grip*1.27,corner=turn>.22?Math.sqrt(grip*lt(9,Un(p,far)/(2*ze(jt(turn,1.5)))))*1.12:1e3;
  let want=jt(vMax,lt(8,corner));if(ot(diff)>.8)want=jt(want,13);
  let rate=Dt(diff*(v>30?2.6:3.6),-2.2,2.2);const cap=Math.tan(.62)*ot(v)/(2.96*tune.z);rate=Dt(rate,-cap,cap);
  if(c.stuck>.55){c.back=.9;c.stuck=0;c.swing=diff>0?1:-1}
  if(c.back>0){c.back-=dt;want=-7;rate=-(c.swing||1)*Dt(ot(v)*.32,0,1.1)}
  const brake=v>want+1.5&&v>0,acc=jt(grab,watts/lt(6,ot(v)))*push;
  let ask=v+Dt(want-v,-(brake?18:9)*dt,acc*dt);if(m.recoil>0){m.recoil-=dt;ask=v-Math.sign(v)*jt(ot(v),3.4*dt);rate*=.3}
  let [along,yaw]=cityGrip(c,dt,v,ask,rate,brake,skyscape.skyRain.value,false,hand);
  yaw+=m.yawRate;m.yawRate*=Math.exp(-3.4*dt);
  const b=a+yaw*dt,mid=(a+b)/2,x=p.x-ze(mid)*along*dt+wt(a)*m.slip*dt,z=p.z-wt(mid)*along*dt-ze(a)*m.slip*dt;
  const hit=m.y<3?carContact(c,x,z,b,bodyBox(c,p.x,p.z,a)):null;
  if(hit){
   const [vx,vz]=motion(c,along,a),into=-(vx*hit.nx+vz*hit.nz);
   if(into>1.2||hit.other===ie){c.speed=impact(c,hit,along,a,s);if(hit.other===ie)c.touch=Ae}else{c.speed=along*.9;c.stuck=(c.stuck||0)+dt*(ot(along)<3?1:.35)}
   p.x+=hit.nx*jt(.09,hit.depth+.01);p.z+=hit.nz*jt(.09,hit.depth+.01);c.rotation.y=a+yaw*dt*.2;if(ot(c.speed)<2.5)c.stuck=(c.stuck||0)+dt*2
  }else{c.speed=along;c.stuck=ot(along)<1.2&&want>4?(c.stuck||0)+dt:lt(0,(c.stuck||0)-dt);c.rotation.y=b;p.x=x;p.z=z}
  vertical(c,dt);
  if(n===steps-1){
   c.velocity=c.speed;c.brake(brake||want<1&&v<2);c.spin(h*c.speed,Dt(-rate*.22,-.5,.5));
   if(Un(p,Mn())<95){const roll=Dt(-m.cornerForce*.0042,-.07,.07),pitch=Dt((ask-v)/dt*.0021,-.035,.028),l=1-Math.exp(-9*h);c.lean=lerp(c.lean||0,roll,l);c.dive=lerp(c.dive||0,pitch,l);c.roll(c.lean,c.dive);markRubber(c,s,h,c.speed,0,hand)}
  }
 }
}
// ---- Pursuit brain.
const roleOf=c=>['tail','pit','flank','ram','cut','flank','ram','cut'][c.unit];
function policeStep(h){
 if(ln&&!hot&&raceHeat&&ie&&started){
  const v=groundSpeedHC(),hit=chassis(ie).hitStamp;
  if(raceHeat>2){if(Ae-raceFrom>6){raceFrom=1e9;chase(raceHeat,5);notify(raceHeat+' STARS  /  They are coming',2)}}
  else{reckless=lt(0,reckless+(v>40?h:-h*.5));if(hit&&hit!==lastBump&&v>9){lastBump=hit;reckless+=3}
   if(reckless>9){reckless=0;chase(1,4);notify('Clocked at '+Ii(v*2.237)+'  /  Patrol rolling',2)}}
 }
 if(headStart()>0){
  seenNow=false;loss=heatClock=caught=0;entered=Ae;if(headStart()<=h*1.01){const n=heat;alarmAt=Ae;for(let i=0;i<heatUnits[n];i++)deploy(cops[i],i===0?150:i===1?175:0);lastSeen=Mn().clone();seenNow=true;blockAt=lt(holdUntil,Ae+(n>=3?6:9));spikeAt=lt(holdUntil,Ae+(n>=4?6:16));say('Unit in pursuit');notify('PATROL ROLLING  /  Get moving',2)}
  return}
 const p=Mn(),v=groundSpeedHC(),yaw=ie?ie.rotation.y:rt,fx=-ze(yaw),fz=-wt(yaw),rx=wt(yaw),rz=-ze(yaw);
 let nearest=1e6,sight=false,active=0;
 for(const c of cops){
  if(!c.visible||c===ie||c.hijacked)continue;
  if(!hot){if(c.fadeAt&&Ae>c.fadeAt&&(Un(c.position,p)>48||Ae>c.fadeAt+14))c.visible=false;
   if(c.stopped&&!c.overturned&&!c.burnt&&ot(c.speed)>.05)driveAI(c,c.position.clone().add(Ci(-ze(c.rotation.y)*9,0,-wt(c.rotation.y)*9)),c.position.clone().add(Ci(-ze(c.rotation.y)*19,0,-wt(c.rotation.y)*19)),h,0);continue}
  const q=c.position,d=Un(q,p),m=chassis(c);
  if(c.burnt||c.overturned){if(!c.downed)copDown(c,'wrecked');if(Ae>c.unitOut&&(d>70||Ae>c.unitOut+6))c.visible=false;continue}
  if(xi(c)<=0)continue;
  active++;nearest=jt(nearest,d);
  const sees=d<(ie?64+heat*9:55)&&!blocksSight(q,p);if(sees)sight=true;
  if(c.blocking){if(d<9||d>150||!ie)c.blocking=false;else{c.velocity=c.speed=0;continue}}
  if(m.free>0||m.tumble)continue;
  c.unseen=sees?0:(c.unseen||0)+h;
  // Out of position: take the unit off the board and bring it in on a better street.
  // Only while someone still has eyes on the player: a lost suspect stays lost.
  if((d>250||c.unseen>7&&d>105)&&seenNow&&Ae>(c.moved||0)){c.moved=Ae+9;const cut=roleOf(c)==='cut'||c.unit%2===1;deploy(c,0,cut&&heat>1);continue}
  c.think-=h;
  if(c.think<=0){
   c.think=d<40?.05:.13;
   const known=seenNow||loss<.5,goal=(known?p:lastSeen).clone();
   if(!known){const a=c.unit*2.4+Ae*.35;goal.x+=wt(a)*(12+loss*9);goal.z+=ze(a)*(12+loss*9)}
   const lead=known?Dt(d*.02,.08,.9)*v:0;goal.x+=fx*lead;goal.z+=fz*lead;
   const role=roleOf(c),side=c.unit%2?1:-1;
   const along=(q.x-p.x)*fx+(q.z-p.z)*fz,across=(q.x-p.x)*rx+(q.z-p.z)*rz;
   if(known&&d<34&&ie&&sees){
    let fwd=-4.6,lat=0;
    if(role==='pit'&&heat>1){if(Ae>(c.pitCall||0)&&ot(along)<7){c.pitCall=Ae+9;say('Unit going for the PIT');notify('PIT ATTEMPT  /  Watch your tail',1.6);runStats.pits=(runStats.pits||0)+1}const e=Math.sign(across)||side;if(along>-3.6&&along<1.6&&ot(across)<3.6){fwd=-1.1;lat=-e*.9}else{fwd=-1.9;lat=e*2.35}}       // hook the rear quarter
    if(role==='flank'){fwd=along>-1?6.5:3.2;lat=side*(along>3?.4:2.5)}                                                                          // pass, then close the door
    if(role==='ram'&&heat>2){fwd=1.2;lat=0}
    if(role==='cut'){fwd=along>4?8:-4.6;lat=along>4?0:side*2.2}
    // Stopped car: one unit parks across the front, one across the back, the rest take the doors. Round, not through.
    c.hold=false;
    if(v<3){
     const at=(o,e)=>{const x=o.position.x-p.x,z=o.position.z-p.z,al=(x*fx+z*fz)*e;return al>3.4&&al<6.9&&ot(x*rx+z*rz)<1.8},has=e=>cops.some(o=>o!==c&&o.visible&&!o.burnt&&!o.overturned&&o.hold&&at(o,e));
     if(at(c,1)&&!has(1)||at(c,-1)&&!has(-1))c.hold=true;
     else{let e=along>0?1:-1;if(has(e))e=-e;if(has(e)){fwd=0;lat=(Math.sign(across)||side)*2.6}
      else if(along*e>3.6){fwd=5.2*e;lat=0}else{fwd=7*e;lat=(Math.sign(across)||side)*3.6}}
    }
    goal.copy(p);const t=Dt(d*.022,.05,.5);goal.x+=fx*(fwd+v*t)+rx*lat;goal.z+=fz*(fwd+v*t)+rz*lat;
    c.aim=goal;c.far=goal.clone();c.route=null
   }else{
    const line=pathTo(q,goal);c.route=line;const s1=lt(5,ot(c.speed));c.aim=sees&&d<70&&!snap(q).r.loop?goal:atPath(line,Dt(s1*.42+7,9,30));c.far=sees&&d<70&&!snap(q).r.loop?goal.clone():atPath(line,Dt(s1*1.25+10,16,95))
   }
  }
  // Rubber band by distance, but never above what the unit could honestly do at this heat.
  const cap=heatCap[heat],chaseV=d>70?v+24:d>26?v+13:v+(roleOf(c)==='ram'&&heat>2?10:2.6+heat*.9);
  let pace=jt(cap,lt(d<14&&v<6?7:13,chaseV));
  if(v>=3)c.hold=false;if(c.hold)pace=0;else if(v<3&&d<16)pace=jt(pace,1.6+Un(q,c.aim)*1.1);
  if(Ae<holdUntil&&d<72&&!sees&&Ae>(c.moved||0)){c.moved=Ae+1.5;deploy(c,165);continue}
  if(Ae<holdUntil){const away=(-(q.x-p.x)*fx-(q.z-p.z)*fz)/(d||1);pace=jt(pace,Dt((d-standOff)*.55,0,40)+(away>.35?v*away:0))}
  driveAI(c,c.aim,c.far,h,pace,1+.07*heat,false)
 }
 if(heli?.visible&&hot){if(Un(p,heli.position)<62&&!underDeck(p)&&airSees(p))sight=true}
 if(!hot)return;
 // Until a unit has laid eyes on you, dispatch keeps feeding them your position.
 if(sight)contact=true;else if(!contact&&Ae-alarmAt<18)sight=true;
 seenNow=sight;
 if(sight){lastSeen=p.clone();loss=lt(0,loss-h*3)}else loss+=h;
 heatClock+=h;
 const ceiling=heatCeiling();if(heatClock>(ln?16:20)&&heat<ceiling&&sight){heatClock=0;raiseHeat(heat+1)}
 // Keep the unit count for this heat level on the street.
 for(let i=0;i<heatUnits[heat];i++){const c=cops[i];if(!c.visible&&!(c.unitOut>Ae)&&c!==ie&&!c.hijacked&&seenNow&&Ae>(c.moved||0)){c.moved=Ae+5;deploy(c,0,i>1&&Ai()<.5)}}
 patrolGap=nearest;if(Ae>=trapAt){trapAt=Ae+.15;trapNow=nearest<9&&Ae>holdUntil&&boxedIn()}
 if(trapNow)trapLast=Ae;const held=Ae-trapLast<.9;if(!held)trapNow=false;caught=Dt(caught+(held?h:-2*h),0,12);
 if(caught>bustTime()){if(ln&&raceSafe){caught=0;notify('BUSTED  /  Can’t lose is on, keep driving',2)}else return fail('Busted')}
 if(loss>lossTime(heat)&&Ae-entered>5)return lose();
 if(heat>=3&&Ae>blockAt&&ie&&v>15){const n=blockade;setBlockade(heat>=4&&Ae>spikeAt);blockAt=Ae+(blockade&&blockade!==n?17-heat:1.5)}
 if(blockade&&(Un(blockade.at,p)>260||Ae>blockade.until))clearBlockade();
 if(spikes&&ie){const dx=p.x-spikes.x,dz=p.z-spikes.z,al=dx*spikes.fx+dz*spikes.fz,ac=dx*spikes.fz-dz*spikes.fx;
  const now=Math.sign(al);if(spikes.last&&now!==spikes.last&&ot(ac)<spikes.w&&ot(al)<6&&chassis(ie).y<.4&&!chassis(ie).flat){chassis(ie).flat=true;say('Got the tires');notify('TIRES GONE  /  Top speed cut',2.4);kr('blast',.35)}spikes.last=now}
 if(Ae>dispatchDue&&!headless&&pe('radio').textContent)pe('radio').textContent=''
}
// Rooftops, trees and the rail deck hide a car from the air.
let airTick=0,airClear=true;
function airSees(p){if(Ae>airTick){airTick=Ae+.2;const q=rayHC(heli.position.clone(),Ci(p.x,p.y+1.6,p.z),s,ie);airClear=!q||q.t>.96}return airClear}
const underDeck=p=>ot(p.x+381)<7||ot(p.x-388)<7;
// ---- Roadblock and spikes, set on the player's own line far enough ahead to react to.
const barrels=[];
function setBlockade(strip){
 clearBlockade();
 const p=Mn(),a=ie.rotation.y,f=Ci(-ze(a),0,-wt(a)),reachB=Dt(110+groundSpeedHC()*2.2,140,230),ahead=route.length>2&&!ln?atPath(route,reachB):p.clone().addScaledVector(f,reachB),at=snap(ahead),r=at.r;
 if(r.width<16||Un(at.p,p)<105||at.f*r.length<14||(1-at.f)*r.length<14)return;
 let dir=Ci(ze(r.angle),0,wt(r.angle));if(dir.dot(at.p.clone().sub(p))<0)dir.negate();
 const right=Ci(-dir.z,0,dir.x),yaw=hi(-dir.x,-dir.z),gapSide=Ai()<.5?-1:1,half=r.width/2;
 const units=cops.filter(c=>!c.burnt&&!c.overturned&&c!==ie&&(!c.visible||Un(c.position,p)>120)).slice(0,r.width>=30?3:2);if(units.length<2)return;
 for(const [i,c] of units.entries()){
  const off=-gapSide*(half-3.4-i*6.2);const q=at.p.clone().addScaledVector(right,off);
  if(allCars().some(o=>o!==c&&o.visible&&Un(o.position,q)<4))continue;
  deploy(c,0);restoreCar(c,q,yaw+Ke/2+(i%2?.32:-.28));c.blocking=true;c.speed=c.velocity=0;c.driver.visible=true;c.stopped=false;c.unseen=0;c.think=0
 }
 for(let i=0;i<5;i++){const q=at.p.clone().addScaledVector(right,gapSide*(half-1.2-(strip?0:i*.01))-gapSide*i*(strip?1.55:.9)).addScaledVector(dir,-7-i*1.1);if(!strip)dropBarrel(q)}
 if(strip){spikeAt=Ae+22;const w=r.width*.22,q=at.p.clone().addScaledVector(right,gapSide*(half-w-1));spikes={x:q.x,z:q.z,fx:dir.x,fz:dir.z,w,node:new pn()};
  const bar=k(spikes.node,A,new Vn({color:0x1b1d20,roughness:.5,metalness:.5}),0,.05,0,w*2,.07,.95);bar.castShadow=true;
  // Hazard blocks across the strip and a burning flare at each end: seen in time to steer for the gap.
  const n=Math.max(4,Ii(w*2/.8));for(let i=0;i<n;i+=2)k(spikes.node,A,new Vn({color:0xffc21a,roughness:.6,emissive:0x5a3c00}),-w+(i+.5)/n*2*w,.075,0,w*2/n,.05,.97);
  for(const d of [-1,1]){k(spikes.node,A,H(0xff3a1e),d*(w+.35),.16,0,.09,.30,.09);const f=spr(spikes.node,lightDisc,6,0xff4a26,true);f.position.set(d*(w+.35),.42,0);f.scale.setScalar(2.1);f.material.color.multiplyScalar(2)}
  for(let i=0;i<22;i++)k(spikes.node,crownSpike(),steelSpike(),-w+i/21*2*w,.18,(i%2-.5)*.42,.07,.20,.07);
  spikes.node.position.set(q.x,groundAt(q.x,q.z),q.z);spikes.node.rotation.y=yaw;s.add(spikes.node)}
 blockade={at:at.p.clone(),until:Ae+26};say(strip?'Spike strip on '+r.name:'Roadblock on '+r.name);notify(strip?'SPIKE STRIP AHEAD':'ROADBLOCK AHEAD',1.8);kr('radio',.5)
}
let spikeGeo,spikeMat;const crownSpike=()=>spikeGeo??=new Jo(.01,1,1,5),steelSpike=()=>spikeMat??=new Vn({color:0xc9d0d4,metalness:.8,roughness:.25});
function dropBarrel(p){
 const kind=propKinds.barrel;if(!kind)return;const node=new Dn(kind.geo,kind.mat);node.position.set(p.x,groundAt(p.x,p.z),p.z);node.castShadow=true;s.add(node);
 const q=crashBox(p.x,p.z,.3,.3,'prop');q.top=1+node.position.y;q.breakAt=1.2;q.give=.012;q.parts=[node];q.loose=true;crashWorld.props.push(q);barrels.push(q)
}
function clearBlockade(){
 for(const q of barrels){for(const n of q.parts)if(!q.broken)n.removeFromParent();const i=crashWorld.props.indexOf(q);if(i>=0)crashWorld.props.splice(i,1)}barrels.length=0;
 for(const c of cops)c.blocking=false;if(spikes){spikes.node.removeFromParent();spikes=null}blockade=null
}
// ---- Air unit.
function buildHeli(){
 heli=new pn();const dark=new Vn({color:0x16202e,roughness:.35,metalness:.4}),ball=new g0(1,14,10),cyl=new Jo(1,1,1,8);
 k(heli,ball,dark,0,0,-.3,1.05,1.05,1.9);k(heli,ball,new Vn({color:0x0b141c,roughness:.08,metalness:.6}),0,.12,-1.1,.86,.78,1.25);
 k(heli,cyl,dark,0,.35,3.1,.2,4.6,.2).rotation.x=Ke/2;k(heli,A,dark,0,.95,5.2,.1,1.5,.8);k(heli,A,dark,0,.4,4.7,1.8,.08,.5);
 for(const d of [-1,1]){k(heli,cyl,0x2a3038,d*.95,-1.25,0,.05,3.6,.05).rotation.x=Ke/2;for(const z of [-.8,.8])k(heli,cyl,0x2a3038,d*.75,-.85,z,.04,.85,.04)}
 heli.rotor=new pn();heli.rotor.position.y=1.25;heli.add(heli.rotor);for(let i=0;i<4;i++){const b=k(heli.rotor,A,0x14181d,0,0,0,9.6,.03,.24,i*Ke/2)}
 const blur=k(heli.rotor,new Jo(4.9,4.9,.01,28),new Gn({color:0x9aa6b0,transparent:true,opacity:.10,depthWrite:false}),0,0,0,1,1,1);
 heli.tail=k(heli,A,0x14181d,.22,.95,5.45,.04,1.7,.14);
 const cone=new Jo(.35,5.5,1,20,1,true);const m=new Gn({color:0xdfeaff,transparent:true,opacity:.03,depthWrite:false,blending:xr,side:Kn,fog:false});heli.beam=new Dn(cone,m);s.add(heli.beam);
 heli.pool=k(s,N,new Gn({map:lightDisc,color:0xcfe0ff,transparent:true,opacity:.20,depthWrite:false,blending:xr}),0,.1,0,15,15,1);heli.pool.rotation.x=-Ke/2;heli.pool.renderOrder=3;
 for(const d of [-1,1]){const f=spr(heli,lightDisc,6,d>0?0x2f7dff:0xff2233,true);f.position.set(d*.9,-.4,.4);f.scale.setScalar(1.6);(heli.flash??=[]).push(f)}
 heli.visible=heli.beam.visible=heli.pool.visible=false;s.add(heli);heli.vel=Ci()
}
function heliStep(h){
 if(!heli)return;const shift=heli.shift??=0;heli.shift=hot&&heat>=3?shift+h:0;const fuel=heli.shift%56<32,on=hot&&heat>=3&&!!ie&&fuel,p=Mn();
 if(hot&&heat>=3&&shift%56<32&&!fuel)say('Air unit is low on fuel, breaking off');
 if(!on){if(heli.visible){heli.position.y+=h*9;heli.position.x+=h*14;heli.beam.visible=heli.pool.visible=false;if(heli.position.y>80)heli.visible=false}return}
 if(!heli.visible){heli.visible=true;notify('HELICOPTER OVERHEAD',1.8);heli.position.set(p.x+120,58,p.z+90);heli.vel.set(0,0,0);heli.lamp=p.clone()}
 // It leads the car, low and well ahead, so it sits in the windshield view and not above it.
 const lead=62+lt(0,nt)*.75,weave=ze(Ae*.33)*15,ya=ie.rotation.y,want=p.clone().add(Ci(-ze(ya)*lead+wt(ya)*weave,25+p.y+ze(Ae*.7)*2,-wt(ya)*lead-ze(ya)*weave)),to=want.sub(heli.position);
 heli.vel.lerp(to.clampLength(0,58).multiplyScalar(1.25),1-Math.exp(-h*1.7));heli.position.addScaledVector(heli.vel,h);
 let top=0;for(const q of structures)if(ot(q.x-heli.position.x)<q.w+9&&ot(q.z-heli.position.z)<q.h+9)top=lt(top,q.top+12);if(heli.position.y<top)heli.position.y=lerp(heli.position.y,top,1-Math.exp(-h*4));
 const yaw=hi(-heli.vel.x,-heli.vel.z);heli.rotation.order='YXZ';heli.rotation.y=Os(heli.rotation.y,yaw,1-Math.exp(-h*2.4));heli.rotation.x=Dt(-heli.vel.length()*.0062,-.4,.1);
 heli.rotor.rotation.y+=h*31;heli.tail.rotation.x+=h*44;heli.flash.forEach((f,i)=>f.material.opacity=Math.floor(Ae*7)%2===i?1:.05);
 const hide=underDeck(p);heli.lamp.lerp(seenNow&&!hide?p:lastSeen||p,1-Math.exp(-h*4.5));
 const g=heli.lamp.clone();g.y=groundAt(g.x,g.z)+.12;const v=g.clone().sub(heli.position),l=v.length();heli.pool.position.copy(g);heli.pool.visible=true;heli.beam.visible=Un(g,e.position)>9;
 heli.beam.position.copy(heli.position).addScaledVector(v,.5);heli.beam.scale.set(1,l,1);heli.beam.quaternion.setFromUnitVectors(Ci(0,-1,0),v.multiplyScalar(1/l))
}
// ---- Traffic. Right-hand lanes, following distance, red lights, and it stays around the player.
const lanesFor=r=>r.loop?[2.5,7,11.4]:r.width>=30?[2.6,7,11.2]:r.width>=20?[2.5,6.6]:[r.width/4+.4];
function setLeg(c,road,to){c.road=road;c.to=to;c.from=road.a===to?road.b:road.a;const l=lanesFor(road);c.lane=l[c.idKey%l.length];if(road.cut&&road.width<14)c.lane=2.4}
const roadBetween=new Map();for(const r of roads){roadBetween.set(r.a.id*1000+r.b.id,r);roadBetween.set(r.b.id*1000+r.a.id,r)}
function lanePoint(c,along,out=point(0,0)){const d=c.road.length,f=c.from,t=c.to,x=(t.x-f.x)/d,z=(t.z-f.z)/d;return out.set(f.x+x*along-z*c.lane,0,f.z+z*along+x*c.lane)}
function seedTraffic(c,near=null){
 const p=near||(ln||practice?hub:job.p);let pick=null,score=-1e9;
 const f=ie?Ci(-ze(ie.rotation.y),0,-wt(ie.rotation.y)):null,fast=ie?groundSpeedHC():0;
 for(let i=0;i<40;i++){
  const r=roads[Math.floor(Ai()*roads.length)],t=.08+Ai()*.84,q=r.a.clone().lerp(r.b,t),d=Un(q,p);if(r.gate)continue;
  let k=near?(d<90||d>240?-50:-ot(d-140)*.005+(r.width>=20?.5:0)+(r.width>=30&&!r.loop?.35:0)):(d>260||d<22?-20:0)-d*.002+(r.width>=20?.4:0)+Ai()*1.2;if(f&&near)k+=((q.x-p.x)*f.x+(q.z-p.z)*f.z)/d*(.6+fast*.02);
  if(near&&!blocksSight(p,q)){const f1=f?((q.x-p.x)*f.x+(q.z-p.z)*f.z)/d:1;if(d<(f1>.3?165:110))k-=3}if(B.some(o=>o!==c&&o.visible&&Un(o.position,q)<12))k-=9;k+=Ai()*.7;if(k>score){score=k;pick={r,t}}
 }
 const {r,t}=pick;setLeg(c,r,Ai()<.5?r.a:r.b);const along=(c.to===r.b?t:1-t)*r.length,q=lanePoint(c,along),yaw=hi(-(c.to.x-c.from.x),-(c.to.z-c.from.z));
 if(near)restoreCar(c,q,yaw),c.jam=0;else{c.position.copy(q);c.rotation.y=yaw}c.position.y=groundAt(q.x,q.z);c.speed=10;c.velocity=10;c.auto=true;c.driver.visible=true;c.panic=0
}
let trafficBeat=0;const nearCars=[];
function trafficStep(step){
 const p=Mn(),v=groundSpeedHC();trafficBeat++;nearCars.length=0;for(const c of B)if(c.visible&&ot(c.position.x-p.x)<290&&ot(c.position.z-p.z)<290)nearCars.push(c);
 for(const [n,c] of traffic.entries()){
  if(!c.visible||c.hijacked)continue;const m=chassis(c),d=Un(p,c.position);
  // Cars out of close view run at a third of the rate with the time they missed.
  let h=step;
  // In between they glide on at their last speed and turn, so nothing far off ever stands still and hops.
  if(c.glide){const g=c.glide;if(ot(c.position.x-g.gx)+ot(c.position.z-g.gz)<.01){c.position.x=g.x;c.position.z=g.z;c.rotation.y=g.a}c.glide=null}
  if(d>75&&!m.tumble&&!(m.free>0)&&!c.burnt&&!c.overturned){c.owed=(c.owed||0)+step;if((trafficBeat+n)%3){const x0=c.position.x,z0=c.position.z,a0=c.rotation.y,a1=a0+(c.turnRate||0)*c.owed,mid=(a0+a1)/2,go=c.speed*c.owed;c.position.x-=ze(mid)*go;c.position.z-=wt(mid)*go;c.rotation.y=a1;c.glide={x:x0,z:z0,a:a0,gx:c.position.x,gz:c.position.z};continue}h=jt(.06,c.owed)}c.owed=0;const a9=c.rotation.y;
  if(d>255||c.auto&&d>150&&ie&&groundSpeedHC()>12&&(c.position.x-p.x)*-ze(ie.rotation.y)+(c.position.z-p.z)*-wt(ie.rotation.y)<-110||(c.burnt||c.overturned)&&d>150){if(c!==ie)seedTraffic(c,p);continue}
  if(c.burnt||c.overturned||m.tumble||m.free>0||c===ie)continue;
  const q=c.position,L=c.road.length,x=(c.to.x-c.from.x)/L,z=(c.to.z-c.from.z)/L;let along=(q.x-c.from.x)*x+(q.z-c.from.z)*z,left=L-along;
  const half=c.to.loop?3:lt(9,Dt(c.road.width/2,6,17));
  if(left<half){
   let opts=c.to.adj.map(a=>roadBetween.get(c.to.id*1000+a.to.id)).filter(r=>r&&r!==c.road&&!r.gate&&!(r.cut&&r.width<14));if(!opts.length)opts=[c.road];
   // On the loop most drivers stay on the loop. In town they prefer to go straight.
   opts.sort((a,b)=>rank(b)-rank(a));function rank(r){const o=r.a===c.to?r.b:r.a,l=r.length,dot=((o.x-c.to.x)*x+(o.z-c.to.z)*z)/l;return r.loop&&c.road.loop?3+dot:dot}
   const r=opts[Ai()<.62?0:Math.floor(Ai()*opts.length)];setLeg(c,r,r.a===c.to?r.b:r.a);continue
  }
  let want=c.road.loop?25+c.idKey%6:c.road.gate?17:11+c.idKey%5;
  let red=false;const g=c.to.signal;if(g&&left<44){const st=signalState(g,ot(x)>.6?1:0),stop=half+4.5;if(st===0&&left>stop-1||st===1&&left>stop+9)red=true,want=jt(want,lt(0,(left-stop)*.62))}
  // Anything in the lane ahead.
  for(const o of nearCars){if(o===c)continue;const dx=o.position.x-q.x,dz=o.position.z-q.z;if(ot(dx)>34||ot(dz)>34)continue;const f=dx*x+dz*z,s1=-dx*z+dz*x;if(f>0&&f<32&&ot(s1)<2.1){const ov=Dt((o===ie?nt:o.velocity||0)*wt(o.rotation.y-c.rotation.y),0,40);want=jt(want,lt(0,ov+(f-7.4)*.8))}}
  // Gridlock breaker: a driver who has waited too long, and not for a light, goes another way.
  c.jam=ot(c.speed)<1&&!red?(c.jam||0)+h:lt(0,(c.jam||0)-h*2);if(c.jam>1.5&&c.jam-h<=1.5&&d<48&&Ai()<.7)kr('horn',.55+Ai()*.4,c.position);if(c.jam>4.5&&(d>26||!ie)){c.jam=0;seedTraffic(c,p);continue}if(c.jam>5)want=5;
  // Sirens or a fast car in the mirror: pull right and lift.
  let shift=0;if(ie&&d<(hot?85:42)){const dx=q.x-p.x,dz=q.z-p.z,ahead=dx*-ze(ie.rotation.y)+dz*-wt(ie.rotation.y);if(ahead>-6&&(hot||v>38)){shift=c.road.width>=20?2.1:1.1;want*=hot&&d<60?.45:.72}}
  c.pull=lerp(c.pull||0,shift,1-Math.exp(-h*2.6));
  const look=Dt(c.speed*.75+5,6,24),keep=c.lane;c.lane+=c.pull;const aim=lanePoint(c,jt(L+4,along+look));c.lane=keep;
  driveAI(c,aim,aim,h,want,.55);c.turnRate=Dt(hi(ze(c.rotation.y-a9),wt(c.rotation.y-a9))/h,-1.5,1.5)
 }
}
// Near misses: closing speed over 15 m/s, a gap you could touch.
function nearMiss(h){
 if(!ie||ended)return;const p=ie.position,v=groundSpeedHC();if(v<17||Ae-lastContact<.6)return;const sn=ze(ie.rotation.y),cs=wt(ie.rotation.y);
 for(const c of B){if(c===ie||!c.visible||c.missed>Ae)continue;const dx=c.position.x-p.x,dz=c.position.z-p.z;if(ot(dx)>6||ot(dz)>6)continue;
  const f=-(dx*sn+dz*cs),l=ot(dx*cs-dz*sn),rel=v-(c.velocity||0)*wt(c.rotation.y-ie.rotation.y);
  if(f<.5&&f>-3.5&&l<3.05&&l>1.9&&rel>15){c.missed=Ae+3;score62(rel>50?'INSANE MISS':'NEAR MISS',40+rel*2,5);kr('whoosh',.8,c.position)}}
}
function streetAI(h){
 policeStep(h);if(stage==='fail'||stage==='finish')return;trafficStep(h);nearMiss(h);heliStep(h)
}
