'use strict';
// Run with node tools/gameplay.cjs from a clean checkout.
const assert=require('node:assert/strict');
let seed=223;
Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
const O=global.Ops=require('../arena.js'),C=require('../city.js');
const dt=1/60;
function campaign(step,ids=[0]){
 O.useMap('springfield');
 const g=O.game(ids,null,3,1,()=>{},{mode:'city'});
 C.begin(g,0,step);return g
}
function wipe(g){
 for(const h of g.humans)h.dead=30;
 O.step(g,dt);assert.equal(g.city.state,'fail');
 for(let i=0;i<215;i++)O.step(g,dt);
 assert.equal(g.city.state,'play');
 assert(g.humans.every(h=>!h.dead))
}
function defeatOne(g){
 const p=g.humans[0];
 for(let j=0;!C.foes(g).length&&j<400;j++)O.step(g,dt);
 const o=C.foes(g)[0];assert(o);
 O.hurt(g,p,o,5000)
}
for(const ids of [[0],[0,1,2,3]]){
 const g=campaign(1,ids),c=g.city,start=c.left;
 if(ids.length===1)assert.equal(start,8);
 for(let i=0;i<3;i++)defeatOne(g);
 // At least one living enemy and pending waves, then a second wipe before spawn.
 for(let j=0;j<210;j++)O.step(g,dt);
 assert(C.foes(g).length&&c.queue.length);
 const remaining=()=>C.foes(g).map(p=>p.crew).concat(c.queue).sort();
 const roster=remaining();
 for(let j=0;j<2;j++){
  wipe(g);assert.equal(c.left,start-3);assert.deepEqual(remaining(),roster);
  const guest=O.game(ids,null,3,1,()=>{},{mode:'city'});
  C.follow(guest,0);C.unpack(guest,C.pack(g));assert.equal(guest.city.left,start-3);
  assert.equal(C.waveText(c),'3 of '+start+' beaten · '+(start-3)+' left');
  assert.equal(C.waveText(guest.city),C.waveText(c))
 }
 for(let j=0;j<start-3;j++)defeatOne(g);
 assert.equal(c.left,0);wipe(g);
 for(let j=0;j<80;j++)O.step(g,dt);
 assert.equal(c.s.do,'use');
 console.log(ids.length,'players, repeated wipes and snapshots',start,'to',start-3,'to switches')
}
{
 const g=campaign(0),p=g.humans[0],c=g.city;
 function walk(){
  const q=C.goal(g,p);
  if(c.s.do==='use'&&C.atSwitch(p,q)){O.step(g,dt);return}
  const R=C.streetRoute(c,p,q);
  const heading=O.angle(p,R[0]);
  for(let k=0;k<6;k++)O.step(g,dt,[{moveX:Math.sin(heading),moveZ:Math.cos(heading),run:true}])
 }
 assert(C.streetRoute(c,p,C.goal(g,p))[0].x< -1.37);
 for(let j=0;j<60&&!c.i;j++)walk();
 assert.equal(c.i,1);assert.equal(c.left,8);
 while(c.left)defeatOne(g);
 O.step(g,dt);assert.equal(c.i,2);
 for(let i=0;i<180&&!c.spots[0].done&&!c.spots[1].done;i++)walk();
 assert.equal(c.spots.filter(q=>q.done).length,1);
 wipe(g);
 assert.equal(c.spots.filter(q=>q.done).length,1);
 for(let j=0;j<220&&c.i===2;j++)walk();
 assert.equal(c.i,3);
 console.log('Entrance and both power switches reached without jumping, including a checkpoint')
}
{
 const g=campaign(2),p=g.humans[0],c=g.city;
 // Follow the route at ten steering changes per second, full sprint.
 // Freeze enemies and objectives here to exercise only the navigation.
 c.step=()=>{};let count=0;
 for(const q of [{x:0,z:-8.6},{x:0,z:0},...c.spots])for(let x=-20;x<=20;x+=4)for(let z=-20;z<=20;z+=4){
  if(O.blocked(x,z,.35))continue;
  O.reset(p);Object.assign(p,{x,z});count++;
  let a;
  for(let t=0;t<1500;t++){
   if(C.atSwitch(p,q))break;
   if(!(t%6))a=O.angle(p,C.streetRoute(c,p,q)[0]);
   O.step(g,dt,[{moveX:Math.sin(a),moveZ:Math.cos(a),run:true}]);
   assert(!p.ascent)
  }
  assert(C.atSwitch(p,q),'stuck from '+[x,z]+' toward '+[q.x,q.z])
 }
 console.log(count,'walkable routes')
}
{
 const g=campaign(1),p=g.humans[0];
 for(let j=0;j<80;j++)O.step(g,dt);
 const bot=C.foes(g)[0];p.inv=0;
 // The last AI sample saw the player, but a kiosk now covers them.
 Object.assign(bot,{x:-11,z:-8,gear:[5,7],mag:[27,12],burst:2,a:0,cd:0,load:0,swap:0});
 Object.assign(bot.ai,{think:1,sees:true,foe:p,mode:'burst',beat:1,fresh:0});
 Object.assign(p,{x:-11,z:-2});
 assert(!O.botSight(g,bot,p));
 const before=bot.shots;
 O.step(g,dt);assert.equal(bot.shots,before);assert.equal(bot.burst,0);
 // A narrow pole exists only in the detailed mesh collision list.
 Object.assign(bot,{x:-4.12,z:-22.97});Object.assign(p,{x:-4.12,z:-20});
 assert(!O.canSee(g,bot,p));
 // Cover at impact, including a segment starting inside a wall.
 const shoot=(x,z,tx,tz,cover=false)=>{
  Object.assign(bot,{x,z});Object.assign(p,{x:tx,z:tz,hp:100,inv:0});
  const y=O.gunY(bot);g.brain=()=>({});g.bullets.length=0;
  O.launch(g,bot,O.arms[3],x,y,z,O.angle(bot,p),-.012,15,0);
  if(cover)p.stance=1,p.eye=1.02;
  for(let j=0;j<5;j++)O.step(g,dt);
  return p.hp
 };
 assert.equal(shoot(-11,-8,-11,-2),100);
 assert.equal(shoot(-11,-5,-11,-2),100);
 assert(shoot(0,-4,0,3)<100);
 assert.equal(shoot(0,-15,0,-10,true),100);
 console.log('Blocked bursts, wall impacts, crouch cover and open firing lane passed')
}
for(const diff of [0,1])for(const side of ['free','duo','crew']){
 const first=[];
 for(let n=0;n<5;n++){
  seed=223+n*703;
  const g=O.game([0],null,3,diff,()=>{},{side});
  let score=0;
  for(let j=0;j<3600;j++){
   O.step(g,dt);
   if(g.time<[21,12][diff])assert.equal(g.flag.owner,null);
   if(!score&&g.players.some(p=>p.score))score=Math.round(g.time);
   assert(!g.winner)
  }
  first.push(score)
 }
 assert(first.some(Boolean));
 console.log(['Rookie','Veteran'][diff],side,'first capture seconds',first,'no one-minute win')
}
for(const diff of [0,1,2]){
 const g=O.game([0,1,2,3],null,1,diff),p=g.humans[0];
 Object.assign(p,{x:0,z:0});O.step(g,dt);assert.equal(g.flag.owner,p);
 Object.assign(p,O.home(g,p));O.step(g,dt);assert.equal(g.winner,p)
}
console.log('Human flag grabs and team scoring unaffected')

// Split-screen exits keep P1, including when the lead is not the first operator.
for(const n of [2,3,4]){
 const ids=[2,3,0,1].slice(0,n),g=campaign(1,ids),c=g.city,p=g.humans[0];
 for(const h of g.humans)h.inv=100;
 defeatOne(g);
 for(let i=0;i<300&&C.foes(g).length<4;i++)O.step(g,dt);
 assert(C.foes(g).length>2);
 const before=[c.i,c.kills,c.waveTotal,c.left,p.x,p.z,p.hp,p.mag[0],c.total];
 C.keepLead(g);
 assert.deepEqual([c.i,c.kills,c.waveTotal,c.left,p.x,p.z,p.hp,p.mag[0],c.total],before);
 assert(O.solo(g));assert.deepEqual(C.boys(g).map(q=>q.id),[2]);assert.equal(g.humans[0],p);
 assert(C.foes(g).length<=2);assert.equal(c.left,C.foes(g).length+c.queue.length);
 wipe(g);assert.equal(c.left,before[3]);assert.equal(c.kills,before[1]);
}
{
 const g=campaign(2,[3,0,1,2]),c=g.city,p=g.humans[0];
 c.spots[0].done=true;c.spots[1].k=.38;
 p.dead=12;g.epoch=4;C.keepLead(g);assert.equal(g.humans.length,4);
 g.epoch=0;C.keepLead(g);assert(C.up(g)[0]===p);assert(c.spots[0].done);assert.equal(c.spots[1].k,.38)
}
console.log('Split screen to solo passed for 2, 3 and 4 players, active waves, respawns and switches')
