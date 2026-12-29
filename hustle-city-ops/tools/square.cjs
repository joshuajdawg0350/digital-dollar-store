'use strict';
// Run with node tools/square.cjs. The mission runs start from the original
// spawn. Only move, look, reload and pull the trigger, including at switches.
const assert=require('node:assert/strict');
let seed=77;
Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
const O=global.Ops=require('../arena.js'),C=require('../city.js'),dt=1/60;
function game(){
 O.useMap('springfield');
 const g=O.game([0],null,3,1,()=>{},{mode:'city'});
 C.begin(g,0);return g
}
function mission(initial){
 seed=initial;
 const g=game(),p=g.players[0],c=g.city;
 let q=null,wp=null,phase=-1;
 const rings=new Set(),counts=new Set();
 for(let tick=0;tick<60*180&&c.i<3;tick++){
  if(c.i!==phase||tick%6===0){
   phase=c.i;q=C.goal(g,p);
   if(c.i===1){
    assert.equal(C.waveText(c),(8-c.left)+' of 8 beaten · '+c.left+' left');
    assert(!q||(!q.crew&&q.x===0&&q.z===0));
    assert.equal(c.waveTotal,8);
    counts.add(c.left)
   }
   wp=q&&!(c.i===2&&C.atSwitch(p,q))?C.streetRoute(c,p,q)[0]:null
  }
  if(c.i===2){
   for(const [i,r] of c.spots.entries())if(r.done||r.k>.99&&C.atSwitch(p,r))rings.add(i);
   if(q&&C.atSwitch(p,q))wp=null
  }
  const target=C.foes(g).filter(o=>!o.inv&&O.botSight(g,p,o,true)).sort((a,b)=>O.dist(p,a)-O.dist(p,b))[0];
  const cmd={};
  if(wp){
   const a=O.angle(p,wp);
   cmd.moveX=Math.sin(a);cmd.moveZ=Math.cos(a);cmd.run=!target
  }
  if(target||wp){
   p.a=O.wrap(p.a+O.clamp(O.wrap(O.angle(p,target||wp)-p.a),-.047,.047));
   const pitch=target?Math.atan2(O.gunY(target)-.19-O.gunY(p),O.dist(p,target)):0;
   p.pitch+=O.clamp(pitch-p.pitch,-.04,.04)
  }
  if(target)cmd.fire=Math.abs(O.wrap(O.angle(p,target)-p.a))<.06;
  else if(p.mag[p.slot]<8)cmd.reload=true;
  O.step(g,dt,[cmd]);
 }
 assert.equal(c.i,3,'did not reach final fight, seed '+initial);
 assert.equal(rings.size,2);
 assert(counts.has(8)&&counts.has(1));
 console.log('Start to both switches',initial,Math.ceil(g.time)+'s',p.kills+' kills',c.downs+' setbacks')
}
for(const n of [77,16,832,711,102,500,90,321])mission(n);
// Isolate one live guard. Hold his feet still, keeping his aim, sight,
// burst timing and shooting under the regular campaign AI.
function cover(O,C,g){
 const dt=1/60,c=g.city,p=g.players[0],brain=g.brain;
 const wall=O.boxes.find(b=>b.kind==='store'&&b.l===-14&&b.z<0);
 if(!wall)throw Error('Missing Springfield store');
 c.queue=['guard'];c.next=0;
 O.step(g,dt);
 const guard=C.foes(g)[0];
 g.brain=(...args)=>({...brain(...args),moveX:0,moveZ:0});
 Object.assign(guard,{x:-8,z:-9,a:0});
 Object.assign(p,{x:-8,z:-2,inv:0});
 guard.ai.think=0;
 const seen=()=>O.botSight(g,guard,p,true);
 function until(test,cmd,n=480){
  while(!test()&&n-->0)O.step(g,dt,[cmd]);
  if(!test())throw Error('timeout '+test+' '+JSON.stringify([p.x,p.z,p.hp,guard.x,guard.z,guard.shots,seen()]))
 }
 const report={store:[wall.l,wall.r,wall.b,wall.t],open:seen()};
 until(()=>p.hp<100,{});
 report.before=[guard.shots,p.hp,guard.ai.mode];
 until(()=>!seen(),{moveX:-1,run:true});
 const shots=guard.shots,low=p.hp;
 report.blocked=[shots,low,p.x,guard.ai.mode];
 for(let i=0;i<600;i++){
  O.step(g,dt,[p.x> -11?{moveX:-1,run:true}:{}]);
  if(seen()||guard.shots!==shots||p.hp<low||p.dead)throw Error('hit behind wall '+i)
 }
 report.covered=[guard.shots,p.hp,p.x,p.z];
 // Also launch a test round directly at the covered player, bypassing
 // the AI fire veto. It has to hit this store, not the player's body.
 const y=O.gunY(guard),e=O.gunY(p)-.19;
 const hit=O.trace(guard.x,y,guard.z,p.x-guard.x,e-y,p.z-guard.z,1,true);
 if(hit?.s?.of!==wall)throw Error('Wrong obstacle '+JSON.stringify([hit?.s?.of?.kind,hit?.s?.of?.x,hit?.s?.of?.z]));
 const hp=p.hp;
 const start=g.time;
 O.launch(g,guard,O.weapon(guard),guard.x,y,guard.z,O.angle(guard,p),Math.atan2(e-y,O.dist(p,guard)),100,0);
 for(let i=0;i<12;i++)O.step(g,dt);
 const event=g.ev.find(q=>q.type==='imp'&&q.id===guard.id&&q.at>start&&q.s?.of===wall);
 if(!event||p.hp<hp)throw Error('Missing store impact');
 report.impact=[event.x,event.z];
 until(()=>p.x>=-8,{moveX:1,run:true});
 until(()=>guard.shots>shots&&p.hp<hp,{});
 report.after=[guard.shots,p.hp,seen()];
 if(!report.open||!report.after[2]||report.before[2]!=='burst'||report.blocked[3]!=='burst')throw Error(JSON.stringify(report));
 return report
}
seed=77;
console.log('Mid-burst cover',cover(O,C,game()));
