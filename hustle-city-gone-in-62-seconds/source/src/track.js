const testOrder=['Brick wall','Head-on','Rear impact','Glass panel','Steel rail','Wreck & explosion'];
function crashTrial(){
 if(started)return;
 zn('impact','HUSTLE CITY   /   TEST TRACK','Crash test','<p>Choose a run. Each starts with a fresh car, slows down at impact and plays from three sides.</p>',
 [...testOrder.map(kind=>[kind,()=>runImpact(kind)]),['Back',wu]])
}
function makeTestFleet(){
 const cars=[tt(0,0,0x090c12,0,'Demon'),tt(0,0,0xc04128,Ke,'Regent'),tt(0,0,0xff5a12,0,'Torque')];
 cars.forEach((car,i)=>{
   car.idKey='track'+i;car.visible=false;car.removeFromParent();
   car.wheelRest=[];
   car.shell.traverse(obj=>{if(obj.name?.startsWith('wheel_'))car.wheelRest.push([obj,obj.position.clone(),obj.rotation.clone()])})
 });
 return cars
}
function cleanTestCar(c){
 setWreck(c,false);repairShell(c);crashWorld.moving.delete(c);
 for(const [wheel,p,r] of c.wheelRest){wheel.position.copy(p);wheel.rotation.copy(r)}
 for(const slot of c.shell.axles||[])slot.pivot.parent.position.y=c.tuneHC.r;
 c.hcDynamics=null;c.roll(0,0);c.brake(false);c.velocity=0;c.litBrake=false;
 c.position.set(0,0,0);c.rotation.set(0,0,0);c.spin(0,0,0);
 S.rideHP[c.idKey]=100;ms(c);if(c.scuffs)c.scuffs.visible=false;
 carRange(c,false);c.visible=false;c.removeFromParent()
}
function clearTest(){
 const q=crashWorld.trial;if(!q)return;
 q.hud.remove();q.line?.removeFromParent();q.gauge?.removeFromParent();wipeFX();kick=0;
 for(const d of crashWorld.pieces)discardPiece(d);crashWorld.pieces.length=0;
 clearRubber();
 if(q.prop){
   crashWorld.props=crashWorld.props.filter(p=>p!==q.prop);
   if(q.prop.batch){q.prop.batch.removeFromParent();q.prop.batch.dispose()}
   for(let node of q.prop.parts||[]){node.removeFromParent();if(node.geometry!==A)node.geometry.dispose()}
 }
 for(const d of impacts)cleanupFx(d.root);
 impacts.length=0;lastContact=-10;
 for(const d of eventsFX){d.flameLight.intensity=0;cleanupFx(d.fx)}
 eventsFX.length=0;
 for(const car of crashWorld.fleet)cleanTestCar(car);
 crashWorld.trial=null
}
function exitTrack(){
 const old=crashWorld.before;if(!old)return;
 clearTest();
 for(const [o,v] of old.visible)o.visible=v;
 S=old.state;ie=old.car;Ae=old.time;nt=old.speed;rt=old.yaw;Object.assign(Fe,old.engine);
 started=ln=arcadeRace=false;crashWorld.before=null;Hs=false;
 document.body.classList.remove('impactReview');Ri();Ru=null;wu();op()
}
function enterTrack(){
 const visible=[...allCars(),ee,...walkerPool,...Va,Xs,El].map(o=>[o,o.visible]);
 crashWorld.before={state:S,car:ie,time:Ae,speed:nt,yaw:rt,engine:{...Fe},visible};
 for(const [o] of visible)o.visible=false;
 // Nothing left over from the street may move, fall or use up chance numbers inside a recorded test.
 for(const d of crashWorld.pieces)discardPiece(d);crashWorld.pieces.length=0;for(const c of [...crashWorld.moving]){const m=chassis(c);m.free=0;m.tumble=null}crashWorld.moving.clear();
 S={...S,rideHP:{},clock:15.6,heat:0,streetHeat:0,midas:false};
 started=ln=arcadeRace=true;hcMode('');W='';pe('panel').replaceChildren();pe('ui').className='';
 document.body.classList.add('impactReview');Ri();
 crashWorld.fleet??=makeTestFleet();
 for(const car of crashWorld.fleet)cleanTestCar(car)
}
// ONE recorded crash per test. The first time a test is opened it is run once, start to finish, and stored: the position of
// both cars at every 1/120 s, the trace and the result. Every replay, every view and the slider play that same recording.
const labTape={};let labMute=false;
const labSeed=q=>{let a=q.seed;return ()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;q.seed=a;return ((t^t>>>14)>>>0)/4294967296}};
const labPose=q=>{const c=ie,b=c.shell,o=q.rival;return [c.position.x,c.position.z,c.rotation.y,b.position.x,b.position.y,b.position.z,b.rotation.x,b.rotation.z,nt,...(o?[o.position.x,o.position.z,o.rotation.y,q.otherSpeed]:[])]};
function labApply(q,p){const c=ie,b=c.shell,o=q.rival;c.position.x=p[0];c.position.z=p[1];c.rotation.y=p[2];b.position.set(p[3],p[4],p[5]);b.rotation.x=p[6];b.rotation.z=p[7];nt=p[8];if(o){o.position.x=p[9];o.position.z=p[10];o.rotation.y=p[11];q.otherSpeed=p[12]}}
function labStep(q){
 const chance=Math.random;Math.random=labSeed(q);
 try{trackStep(q,1/120);if(q.tape){const T=q.tape.poses;labApply(q,T[jt(q.n,T.length)-1])}}finally{Math.random=chance}
}
function recordCrash(kind){
 labMute=true;try{
  runImpact(kind,9);const q=crashWorld.trial,poses=[];
  while(q.n===undefined||!(q.settled&&(!q.blast||hitAge(q)>5.5))&&q.n<1400){labStep(q);poses.push(labPose(q))}
  labTape[kind]={poses,hitN:q.hitN,trace:q.trace,mph:q.mph,after:q.after,back:q.back,tilt:q.tilt,squash:q.squash,through:q.through}
 }finally{labMute=false}
}
// Jump to any moment. Backwards means running the recording again from its first frame.
function labSeek(n){
 let q=crashWorld.trial;n=Dt(Math.round(n),0,q.tape.poses.length);labMute=true;
 try{if(n<(q.n||0)){runImpact(q.kind,9);q=crashWorld.trial}while((q.n||0)<n)labStep(q)}finally{labMute=false}
 q.loop=9;q.paused=true;q.label()
}
function runImpact(kind,loop=0){
 if(!testOrder.includes(kind))return;
 if(!labTape[kind]&&!labMute)recordCrash(kind);
 if(!crashWorld.before)enterTrack();else clearTest();
 ie=crashWorld.fleet[kind==='Rear impact'?2:0];s.add(ie);ie.visible=true;
 const twin=kind==='Head-on',rear=kind==='Rear impact',blast=kind==='Wreck & explosion';
 const hud=document.createElement('div'),index=testOrder.indexOf(kind);
 const q=crashWorld.trial={kind,index,hud,at:null,prop:null,t:0,blast,rear,loop,tape:labMute&&!labTape[kind]?null:labTape[kind],seed:62+index*977,paused:false,acc:0,rest:0,trace:[],rival:twin||rear?crashWorld.fleet[1]:null,otherSpeed:twin?23:rear?25:0};
 ie.position.set(-.39,0,twin?110:118);ie.rotation.y=rt=0;
 nt=twin?23:rear?0:blast?39:34;if(rear)ie.position.set(0,0,92);
 Object.assign(Fe,{steer:0,rot:0,cam:0,gear:3,rpm:4200,spin:0,bend:null,load:0});
 if(rear){
    const o=q.rival;o.position.set(.16,0,119);o.rotation.y=0;o.visible=true;s.add(o)
 }else if(twin){
    const o=q.rival;o.position.set(.23,0,75);o.rotation.y=Ke;o.visible=true;s.add(o)
 }else if(kind==='Brick wall')q.prop=brickWall(0,92);
 else if(kind==='Steel rail')q.prop=steelBarrier(0,92);
 else if(blast){
   const stop=q.prop=crashBox(0,92,2.68,.34,'concrete');stop.parts=[];crashWorld.props.push(stop);
   for(let i=-2;i<=2;i++){
     const block=new Dn(A,rubble(0x887f72));block.position.set(i*1.07,.57,92);block.scale.set(1.057,1.14,.68);
     block.castShadow=block.receiveShadow=true;s.add(block);stop.parts.push(block);
     for(let y of [.72,.97]){
       const band=new Dn(A,rubble(i%2?0xe1a03a:0x342e26));band.position.set(i*1.07,y,92.346);band.scale.set(1.05,.14,.014);
       s.add(band);stop.parts.push(band)
     }
   }
 }else{
   const p=q.prop=crashBox(0,92,2.13,.045,'glass');
   p.breakAt=6;p.pane=(u,v)=>Ci((u-.5)*4.26,.04+v*2.25,92);
   const mat=glints[3]??=new Vn({color:0x60bdd9,roughness:.11,metalness:.42,transparent:true,opacity:.63});
   const pane=new Dn(A,mat);pane.position.set(0,1.165,92);pane.scale.set(4.26,2.25,.09);
   s.add(pane);p.parts=[pane];crashWorld.props.push(p);
   for(let y of [.11,1.1,1.2,2.2]){
     let band=new Dn(A,rubble(0xd4f4ff));band.position.set(0,y,92);band.scale.set(4.26,.036,.096);s.add(band);p.parts.push(band)
   }
 }
 hud.id='impactHUD';
 hud.innerHTML='<div><b>'+(index+1)+' / '+testOrder.length+'</b><strong>'+kind+'</strong><span>Approach</span><canvas width="560" height="132"></canvas></div><nav><input type="range" min="0" step="1" value="0" aria-label="Scrub the recording"><button>Pause</button><button>Replay</button><button>View</button><button>Next test</button><button>Main menu</button></nav>';
 const [hold,again,view,next,back]=hud.querySelectorAll('button'),bar=q.bar=hud.querySelector('input');const label=q.label=()=>{view.textContent='View: '+crashViews[crashView];hold.textContent=q.paused?'Play':'Pause'};label();view.onclick=()=>{crashView=(crashView+1)%3;q.loop=9;label()};
 hold.onclick=()=>{if((q.n||0)>=q.tape.poses.length)return runImpact(q.kind,9);q.paused=!q.paused;q.loop=9;label()};
 if(bar){bar.max=q.tape?q.tape.poses.length:1;bar.oninput=()=>{q.want=+bar.value;q.paused=true;label()}}
 again.onclick=()=>runImpact(q.kind,9);next.onclick=()=>runImpact(testOrder[(q.index+1)%testOrder.length]);back.onclick=exitTrack;
 for(let type of ['pointerdown','pointerup','touchstart','touchend','keydown','keyup'])hud.addEventListener(type,e=>e.stopPropagation());
 document.body.appendChild(hud)
}
// Both vehicles use the city's tire, suspension, deformation, fracture and
// impulse functions. Only the run-up and braking inputs are scripted.
// Time since contact, counted in whole steps of this test, so nothing that ran before can shift it.
const hitAge=q=>q.hitN==null?-1:(q.n-q.hitN)/120;
function testRoll(q,c,v,dt,driver){
 const m=chassis(c),p=c.position,age=hitAge(q);
 const brake=age>=0||q.t>.40;const speed=ot(v);
 // A swerve under braking turns the front wheels before the velocity
 // vector can follow. Tire friction then removes the lateral component.
 const steering=driver&&age<0&&q.t>.35&&q.t<.51?1.18:0;
 const demand=age>=0?(q.rear?(age<.25?2:9.5):age<1.1?2.4:7):brake?6.4:1.12;
 const request=Math.sign(v)*lt(0,speed-demand*dt);
 const [along,turn]=tires(c,dt,v,request,steering,brake,0);
 const yaw=(turn+m.yawRate)*dt;
 m.yawRate*=Math.exp(-3.6*dt);c.rotation.y+=yaw;
 const a=c.rotation.y;
 p.x+=(-ze(a)*along+wt(a)*m.slip)*dt;
 p.z+=(-wt(a)*along-ze(a)*m.slip)*dt;
 c.brake(brake);c.spin(along*dt*(brake?.17:1),steering*.21);
 const load=brake&&speed>2&&age<0?-.062:0;
 c.roll(-Dt(m.slip*.012,-.055,.055),load);
 markRubber(c,s,dt,along,0,brake);
 return along
}
function trackStep(q,dt){
 q.n=(q.n||0)+1;q.t=q.n/120;Ae+=dt;crashTick(dt);
 const o=q.rival,p=ie.position;
 if(!q.fired)nt=testRoll(q,ie,nt,dt,!q.rear);
 if(o){q.otherSpeed=testRoll(q,o,q.otherSpeed,dt,false);o.velocity=q.otherSpeed}
 if(q.at==null){
   const a=bodyBox(ie,p.x,p.z,ie.rotation.y),b=o?bodyBox(o,o.position.x,o.position.z,o.rotation.y):q.prop;
   const hit=meshHit(a,b,null,o);
   if(hit){
     const share=o?.5:1;
     p.x+=hit.nx*hit.depth*share;p.z+=hit.nz*hit.depth*share;
     if(o){o.position.x-=hit.nx*hit.depth*.5;o.position.z-=hit.nz*hit.depth*.5}
     q.hitN=q.n;q.incoming=nt;nt=impact(ie,hit,nt,ie.rotation.y,s);
     q.after=nt;q.contact=ie.position.clone();q.through=q.after>6&&!q.rear;q.noseAt=noseZ();if(q.rear){showWear(ie,hit,46);showWear(o,{...hit,nx:-hit.nx,nz:-hit.nz},30)}q.back=q.tilt=q.squash=0;if(o)q.rivalAt=o.position.clone();
     // Paint the road where the nose stopped.
     if(!q.through&&!q.rear){const L=q.line=new Dn(A,roundPaint(0xffd22e));L.position.set(p.x,.022,p.z-wt(ie.rotation.y)*2.5);L.scale.set(6.5,.012,.11);s.add(L);if(!o)q.gauge=crashGauge(p.z-wt(ie.rotation.y)*2.5)}
   }
 }else{
   {const g=q.rear?q.noseAt-noseZ():noseZ()-q.noseAt;if(!q.settled)q.back=lt(q.back,g);q.now=q.settled?q.back:g}const m=chassis(ie);q.tilt=lt(q.tilt,ot(ie.shell.rotation.x));for(const k of m.springs||[])q.squash=lt(q.squash,ot(k.d));if(q.trace.length<520&&(q.tick=(q.tick||0)+1)%2)q.trace.push([Ae-q.at,q.now,ie.shell.rotation.x*57.3,ie.shell.position.y*100]);
   const o1=q.rival;q.settled=!q.through&&hitAge(q)>1&&ot(nt)<.12&&(!o1||ot(q.otherSpeed)<.12)&&ot(ie.shell.rotation.x)<.012||hitAge(q)>5.5||!!q.settled;
   bendGuard(q.prop,dt);
   if(q.blast&&!q.fired&&hitAge(q)>1.7){
     q.fired=true;nt=0;S.rideHP[ie.idKey]=0;ignition(ie)
   }
 }
 Fe.rpm=930+ot(nt)*101;Fe.spin=jt(1,ot(chassis(ie).slip)*.29)
}
function reviewFrame(dt){
 let q=crashWorld.trial;
 if(q.want!=null){const n=q.want,bar=q.bar;q.want=null;labSeek(n);const now=crashWorld.trial;if(now!==q&&bar){now.bar.replaceWith(bar);now.bar=bar;bar.oninput=()=>{now.want=+bar.value;now.paused=true;now.label()}}q=now}
 if(q.paused)dt=0;
 const age=q.at==null?-1:Ae-q.at;
 // Keep advancing until every object has landed. No frame holds.
 const rate=age<0?(ie.position.z<102?.52:.78):age<.22?.14:age<1.8?.36:1;
 const delta=dt*rate;
 // Fixed step: the same test gives the same numbers on every machine, at any frame rate.
 q.acc+=delta;while(q.acc>=1/120){q.acc-=1/120;labStep(q)}
 if(q.bar&&!q.paused)q.bar.value=q.n||0;
 impactView();drawTrace(q);
 // Once it has come to rest, play it again from the next side: side, front corner, rear corner.
 if(q.settled&&(!q.blast||hitAge(q)>5)){q.rest+=dt;if(q.rest>2.6&&q.loop<2&&!q.paused){crashView=(crashView+1)%3;runImpact(q.kind,q.loop+1)}}
}
const noseZ=()=>ie.position.z-wt(ie.rotation.y)*2.5;
// The recording's own graph, drawn whole from the first frame with a marker at the moment on screen. Its figures are the result and never move.
function drawTrace(q){
 const c=q.hud.querySelector('canvas'),R=q.tape;if(!c?.getContext||!R)return;const g=c.getContext('2d'),W=560,H=132,T=R.trace;g.clearRect(0,0,W,H);
 c.style.display=R.through?'none':'block';if(R.through)return;
 const span=T.at(-1)[0],at=q.hitN==null?-1:Dt(hitAge(q)/span,0,1),rows=[[q.rear?'SHOVED':'THROWN','#ffd22e',1,0,lt(1,R.back),R.back.toFixed(1)+' m'],['PITCH','#5fd0ff',2,-9,9,(R.tilt*57.3).toFixed(0)+'°'],['RIDE','#ff7a4d',3,-20,20,Ii(R.squash*100)+' cm']];
 g.font='bold 19px Arial';g.lineWidth=3.5;g.lineJoin='round';
 rows.forEach(([name,col,k,lo,hi1,top],r)=>{const y0=r*44,y=v=>y0+38-Dt((v-lo)/(hi1-lo),0,1)*32;g.fillStyle='#ffffff14';g.fillRect(92,y0+4,380,36);g.fillStyle=col;g.fillText(name,0,y0+29);g.fillText(top,482,y0+29);g.strokeStyle=col;
  const part=(from,to,alpha)=>{g.globalAlpha=alpha;g.beginPath();let on=false;for(const s1 of T){const u=s1[0]/span;if(u<from||u>to)continue;const X=92+u*380;on?g.lineTo(X,y(s1[k])):g.moveTo(X,y(s1[k]));on=true}g.stroke();g.globalAlpha=1};part(0,1,.32);if(at>=0)part(0,at,1)});
 if(at>=0){g.fillStyle='#fff';g.fillRect(91+at*380,0,3,H)}
}
// Three fixed cameras. Side is the default: it is the one that shows the springs, the pitch and the way back.
let crashView=0;const crashViews=['Side','Front corner','Rear corner'];
function impactView(){
 const q=crashWorld.trial;if(!q)return;
 const aspect=e.aspect,portrait=aspect<1,p=ie.position,hitZ=q.contact?q.contact.z:(q.rival?92.6:94.6),pair=q.rival;
 const near=q.through||q.rear?0:Dt((24-ot(p.z-hitZ))/14,0,1),t=near*near*(3-2*near);
 // Framed on the contact plane with room behind the car for the rebound.
 const gone=q.contact&&!q.through&&!pair?lt(0,p.z-hitZ):0,back=pair?0:portrait?1.6+gone*.80:2.4+gone*.42,wide=q.rear?(q.contact?lerp(portrait?11:15,portrait?8:crashView===1?13:10,Dt((Ae-q.at-.3)*1.1,0,1)):portrait?12.5:17):pair?(portrait?12.5:17):portrait?9.6:12.5+gone*.80,x=0;let z=lerp(p.z-1.2,hitZ+back,t);
 // The camera car stays on the road: it widens the lens before it backs onto the sidewalk.
 const need=wide/2/jt(aspect,1.9),dist=jt(12.2,lt(7.5,need/Math.tan((portrait?58:36)*Ke/360)));e.fov=lt(portrait?58:36,Math.atan(need/dist)*360/Ke);
 if(q.rear)z=q.contact?lerp(p.z+3,p.z+(crashView===1?0:.7),Dt((Ae-q.at)*1.6,0,1)):p.z+4;
 let at=Ci(x,.86,z);
 if(crashView===0)e.position.set(-dist-1,1.30+(portrait?1.1:0),z+.9);
 else if(crashView===1)e.position.set(-dist*.62,1.9,z-dist*(pair?.35:.12)-(pair?0:1.2)),e.position.z=z+(pair?-dist*.55:-dist*.30);
 else e.position.set(-dist*.58,2.1,z+dist*.72);
 if(crashView===1&&!pair&&!q.through)at.z+=.6;
 e.near=.2;e.lookAt(at);e.updateProjectionMatrix();e.updateMatrixWorld();_.position.copy(e.position);
 const tag=q.hud.querySelector('span');
 const R=q.tape;if(!R)return;
 const info=(R.through?R.mph+' mph hit  ·  goes through at '+Ii(R.after*2.237)+' mph':R.mph+' mph hit  ·  '+(q.rear?'shoved forward ':'thrown back ')+R.back.toFixed(1)+' m at '+Ii(ot(R.after)*2.237)+' mph')+'  ·  '+(q.at==null?'before impact':'+'+Math.min(hitAge(q),(R.poses.length-R.hitN)/120).toFixed(1)+' s');
 if(tag.textContent!==info)tag.textContent=info
}
// The measuring wall of a crash lab: half-metre blocks, numbered from where the nose stopped.
let gaugeMat=null;
function crashGauge(z){
 gaugeMat??=new Vn({roughness:.8,map:printSurface(2048,128,(g,w,h)=>{g.fillStyle='#f4d02a';g.fillRect(0,0,w,h);for(let i=0;i<20;i++){g.fillStyle=i%2?'#f4d02a':'#15171b';g.fillRect(i*w/20,h*.62,w/20,h*.38)}g.fillStyle='#15171b';g.font='900 66px Arial';g.textAlign='center';for(let i=0;i<=10;i++){g.fillRect(i*w/10-2,0,5,h*.62);if(i<10)g.fillText(i+' m',i*w/10+70,58)}})});
 const o=new Dn(N,gaugeMat);o.position.set(3.7,.42,z+5);o.rotation.y=-Ke/2;o.scale.set(10,.62,1);o.receiveShadow=true;s.add(o);return o
}
