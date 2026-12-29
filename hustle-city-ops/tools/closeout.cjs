'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
let seed=411;
Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
const O=global.Ops=require('../arena.js'),C=require('../city.js'),dt=1/60;
function mission(step=2,ids=[0]){
 O.useMap('springfield');
 const g=O.game(ids,[[1,7],[0,7],[0,7],[0,7]],3,1,()=>{},{mode:'city'});
 C.begin(g,0,step);return g
}
// Use real collision and walking speed, with the joystick released between
// 25 cm taps. Exercise both sides of the square and approaches to each door.
{
 const g=mission(),p=g.players[0],c=g.city;
 c.step=()=>{}; // isolate steering from phase changes and reinforcements
 let taps=0,runs=0;
 const points=[[.88,-3.25],[0,-4],[-3.85,-5],[-3.9,-7.1],[-1,-5.28],[-2,-7.1],[1.2,-6.8],[0,-2],[-9,-16.6],[9,16.6]];
 for(let x=-20;x<=20;x+=4)for(let z=-20;z<=20;z+=4)points.push([x,z]);
 for(const [x,z] of points)for(const q of c.spots){
  if(O.blocked(x,z,.35))continue;
  O.reset(p,true);Object.assign(p,{x,z,switchTarget:q});
  for(let i=0;i<320&&!C.atSwitch(p,q);i++){
   const path=C.switchTrail(c,p,q),a=O.angle(p,path[0]);
   const tap=.25/(4*dt*4.55*O.weapon(p).speed);
   for(let j=0;j<4;j++)O.step(g,dt,[{moveX:Math.sin(a)*tap,moveZ:Math.cos(a)*tap}]);
   O.step(g,dt,[{}]);taps++;
   assert(!p.ascent);
  }
  assert(C.atSwitch(p,q),'stuck '+[x,z,q.x,q.z,p.x,p.z]);runs++
 }
 console.log(runs,'quarter-metre routes,',taps,'taps')
}
{
 const g=mission(),p=g.players[0],c=g.city;c.queue=[];c.pool=null;
 p.walkTo=C.goal(g,p);C.walkSwitch(g,p,{moveX:.35,moveZ:0});assert.equal(p.walkTo,null);
 for(let i=0;i<2;i++){
  const q=p.walkTo=C.goal(g,p);
  for(let n=0;n<1400&&!q.done;n++){
   const cmd={};C.walkSwitch(g,p,cmd);O.step(g,dt,[cmd])
  }
  assert(q.done);assert(!p.walkTo);assert(C.atSwitch(p,q))
 }
 assert.equal(c.i,3);
 console.log('Walking cancelled on steering, then both rings charged')
}
// Pose a campaign guard at the square barrier. Only his feet are fixed.
// Use the regular brain and weapon timings, and the real touch tracker.
function barrier(O,C,g,autoInput){
 const dt=1/60,p=g.players[0],c=g.city,brain=g.brain;
 const check=(ok,n)=>{if(!ok)throw Error(n+' '+JSON.stringify([o.shots,p.hp,p.shots,p.mag[0],p.x,p.z,o.x,o.z]))};
 c.queue=['guard'];c.next=0;
 O.step(g,dt);
 const o=C.foes(g)[0];
 g.brain=(...args)=>({...brain(...args),moveX:0,moveZ:0});
 Object.assign(o,{x:1.35,z:-2.5,a:Math.PI});o.ai.think=0;
 Object.assign(p,{x:1.35,z:-7.7,a:0,inv:0,pitch:-.038});
 const visible=()=>O.botSight(g,o,p,true);
 function run(test,cmd,limit=450){
  for(let i=0;i<limit&&!test();i++)O.step(g,dt,[cmd]);
  check(test(),'timeout '+test)
 }
 check(visible(),'no exposure');
 run(()=>p.hp<100&&o.ai.mode==='burst',{});
 run(()=>!visible(),{moveX:-1,run:true});
 const start=p.hp,count=o.shots,ammo=p.mag[0],before=p.shots;
 const log={start,count,ammo};
 for(let n=0;n<600;n++){
  p.a=O.angle(p,o);p.pitch=Math.atan2(O.gunY(o)-.19-O.gunY(p),O.dist(p,o));
  const cmd=autoInput();
  if(p.x> -1.3){cmd.moveX=-1;cmd.run=true}
  check(!cmd.fire&&!visible(),'triggered behind barrier');
  O.step(g,dt,[cmd]);
  check(!p.dead&&p.hp>=start&&p.shots===before&&p.mag[0]===ammo&&o.shots===count,'shot through barrier')
 }
 log.hidden=[p.hp,p.mag[0],o.shots];
 // A stale command and a queued burst are also denied independently.
 p.burst=2;p.autoBurst=o.id+1;p.cd=0;
 O.step(g,dt,[{autoTarget:o.id+1,fire:true}]);
 check(!p.burst&&p.shots===before&&p.mag[0]===ammo,'stale burst');
 const hp=p.hp,guardHP=o.hp;
 for(const [a,b] of [[p,o],[o,p]]){
  O.launch(g,a,O.arms[1],a.x,O.gunY(a),a.z,O.angle(a,b),0,31,0)
 }
 for(let i=0;i<5;i++)O.step(g,dt);
 check(p.hp===hp&&o.hp===guardHP,'direct probe passed cover');
 check(g.ev.filter(e=>e.type==='imp'&&e.at>g.time-.1).length>=2,'missing impacts');
 run(()=>p.x>=1.35,{moveX:1,run:true});
 run(()=>p.hp<hp&&o.shots>count,{});
 log.openAgain=[p.hp,o.shots];
 for(let i=0;i<100&&p.shots===before;i++){
  p.a=O.angle(p,o);p.pitch=Math.atan2(O.gunY(o)-.19-O.gunY(p),O.dist(p,o));
  O.step(g,dt,[autoInput()])
 }
 check(p.shots>before&&p.mag[0]<ammo,'AUTO did not resume');
 log.autoAgain=p.mag[0];
 return log
}
// Load the shipped touch aiming code with a phone-sized viewport.
const file=fs.readFileSync(__dirname+'/../play.js','utf8');
function tracker(match){
 const state={device:'touch',wait:0,pull:0};
 const env={match,begin:0,Ops:O,views:[{w:393,h:824}],zones:[{}],config:{lockOn:true,autoFire:true,assist:true},Visual:{api:{magnification:()=>1}},wrap:O.wrap,clamp:O.clamp};
 const track=vm.runInNewContext(file.slice(file.indexOf('function track('),file.indexOf('function sightReady('))+';track',env);
 return ()=>{const cmd={};track(0,match.players[0],state,cmd,dt);return cmd}
}
{
 const g=mission(0);
 console.log('Concrete barrier',barrier(O,C,g,tracker(g)))
}
{
 const g=mission(0),p=g.players[0],input=tracker(g);
 g.city.queue=['guard'];g.city.next=0;O.step(g,dt);
 const o=C.foes(g)[0];
 Object.assign(p,{x:0,z:-2,a:0,pitch:-.04,inv:0,active:3});Object.assign(o,{x:0,z:3});
 // Trim exists in the detailed world only, even during a recon scan.
 O.place.occludes=()=>true;
 for(let i=0;i<80;i++)assert(!input().fire);
 assert(!O.botSight(g,o,p,true));delete O.place.occludes;
 for(let i=0;i<20;i++)input();
 assert(input().fire);
 p.view={p:.6};assert(!input().fire);
 console.log('Detail-only cover, scan and camera offset passed')
}
for(const ids of [[0],[0,1]]){
 const g=mission(1,ids),p=g.players[0],life=p.born;
 p.mag=[17,3];p.dead=30;p.hp=0;
 if(ids.length>1)Object.assign(g.players[1],{x:p.x+.5,z:p.z});
 for(let i=0;i<330&&p.born===life;i++)O.step(g,dt);
 assert(p.born>life&&p.hp>0);assert.deepEqual(p.mag,[38,O.arms[7].mag]);
 console.log(ids.length>1?'Revive':'Checkpoint',p.mag)
}
