'use strict'
const assert=require('node:assert/strict')
let seed=91;Math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
global.Ops=require('../arena.js')
const City=require('../city.js')
let total=0,ticks=0,checkpoints=0,snapshots=0
const dt=1/60, valid=g=>{for(const p of g.players)for(const k of ['x','y','z','hp','a','pitch'])assert(Number.isFinite(p[k]),'bad '+k)}
for(const side of ['free','duo','crew']){
 Ops.useMap('springfield')
 const g=Ops.game([0],null,3,1,()=>{},{side})
 for(let j=0;j<600;j++){
  Ops.step(g,dt,[{moveX:Math.cos(j/90),moveZ:Math.sin(j/90),fire:true,skill:j===90,frag:j===160,smoke:j===280,swap:j===360,jump:j===10}]);valid(g);ticks++
 }
 console.log(side,'OK')
}
const cityGame=ids=>Ops.game(ids,null,3,1,()=>{},{mode:'city'})
for(const [n,m] of City.MISSIONS.entries()){
 for(const ids of [[0],[0,1,2,3]]){
  Ops.useMap(m.map)
  const g=cityGame(ids),c=City.begin(g,n),p=g.players[0],rows=[]
  const path=[]
  for(const [i,s] of m.steps.entries()){
   assert.equal(i,c.i);assert.equal(s,c.s);path.push(s.do);total++
   // Force a wipe at the start of each objective. The timed checkpoint path must restore everyone.
   for(const h of g.humans)h.dead=50
   for(let j=0;j<220;j++){Ops.step(g,dt,ids.map(()=>({})));ticks++}
   assert.equal(c.i,i);assert.equal(c.state,'play');assert(g.humans.every(h=>!h.dead),'respawn');checkpoints++
   for(let j=0;j<6000&&c.i===i&&!g.winner;j++){
    for(const h of g.humans)h.inv=1
    if(s.do==='go'||s.do==='hold'){p.x=s.at[0];p.z=s.at[1]}
    if(s.do==='use'){const pos=c.spots.find(a=>!a.done);if(pos){p.x=pos.x;p.z=pos.z}}
    if(s.do==='wreck')for(const q of c.cases)if(!q.gone)c.blast(g,p,q.x,.4,q.z,.8,850)
    for(const q of City.foes(g))if(!q.inv||q.inv<=0)Ops.hurt(g,p,q,50000)
    for(const r of [...g.rigs])if(!r.guard&&r.hp>0)c.blast(g,p,r.x,r.y,r.z,1.5,40000)
    if(j===5){rows.push([i,JSON.parse(JSON.stringify(City.pack(g)))])}
    Ops.step(g,dt,ids.map(()=>({})));ticks++;if(!(j%30))valid(g)
   }
   assert(c.i===i+1||g.winner,m.name+' stalled at '+i+' '+s.do)
  }
  assert(g.winner&&c.state==='won')
  Ops.useMap(m.map)
  const guest=cityGame(ids);City.follow(guest,n)
  for(const [idx,row] of rows){City.unpack(guest,row);valid(guest);assert.equal(guest.city.i,idx);snapshots++}
  console.log(m.name,ids.length,path.join(' '),'won')
 }
}
console.log({total,ticks,checkpoints,snapshots})
