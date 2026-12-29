'use strict';
const assert=require('node:assert/strict');
global.Ops=require('../arena.js');
const City=require('../city.js'),O=Ops;
let count=0,towers=0,down=0,shots=0;
for(const name of ['springfield','harbor','garage','power','roof']){
 O.useMap(name);
 const g=O.game([0,1,2,3],null,3,1,()=>{},{mode:'city'}),p=g.players[0];
 let districtShot=false;
 for(const l of O.ladders){
  const label=name+' #'+l.id+' '+l.title;
  assert.equal(O.blocked(l.bx,l.bz,.34,l.from),false,label+' blocked base');
  assert.equal(O.blocked(l.tx,l.tz,.34,l.to),false,label+' blocked exit');
  assert.equal(O.floorAt(l.tx,l.tz,l.to),l.to,label+' support');
  if(l.from)assert(O.platforms.some(b=>b.h===l.from&&l.bx>b.l&&l.bx<b.r&&l.bz>b.b&&l.bz<b.t),label+' base must be on a lower deck');
  for(const [j,o] of g.humans.entries()){
   O.reset(o);o.x=l.bx+l.dz*.13*j;o.z=l.bz-l.dx*.13*j;o.floor=o.y=l.from;
   assert.equal(O.nextLadder(o)?.id,l.id,label+' unreachable');
  }
  for(let i=0;i<100;i++){
   O.step(g,1/60,g.humans.map(o=>({jump:i===0})));
   if(i===10)assert(p.ascent,label+' climb');
  }
  for(const o of g.humans){
   assert.equal(o.ascent,null);assert.equal(o.floor,l.to,label+' incorrect landing');
   assert.equal(o.y,o.floor);assert.equal(o.x,l.tx);assert.equal(o.z,l.tz);
  }
  const q=City.regroup(p);assert.equal(q.y,l.to,label+' regroup');
  assert(!O.blocked(q.x,q.z,.34,q.y),label+' regroup blocked');
  const slab=O.trace(p.x,p.y+1,p.z,0,-1,0,2);
  assert(slab&&Math.abs(slab.t-1)<.01,label+' platform stops a bullet');
  if(l.from)towers++;
  count++;
  let hit=false;
  for(let r=5;r<=30&&!hit;r++)for(let a=0;a<Math.PI*2&&!hit;a+=.11){
   const x=p.x+Math.sin(a)*r,z=p.z+Math.cos(a)*r;
   if(O.blocked(x,z,.36))continue;
   const aim=O.gunY(p),dy=1.27-aim;
   if(!O.trace(p.x,aim,p.z,x-p.x,dy,z-p.z,1)){
    hit=true;districtShot=true;shots++
   }
  }
  assert(hit,label+' no firing lane');
  for(let i=0;i<110;i++){
   O.step(g,1/60,[i<(name==='garage'?37:23)?{moveX:-l.dx,moveZ:-l.dz}:{}])
  }
  assert(p.y<l.to-.2&&p.vy===0&&!O.blocked(p.x,p.z,.34,p.y),label+' descent '+[p.x,p.z,p.y,p.floor]);
  down++;
  // Approach using only the same world-space movement sent by the stick,
  // keyboard and remote guests. Start before the climb trigger.
  for(const [i,o] of g.humans.entries()){
   O.reset(o);
   const side=[0,.24,-.24,0][i],gap=1.52;
   Object.assign(o,{x:l.x-l.dx*gap+l.dz*side,z:l.z-l.dz*gap-l.dx*side,
    a:Math.atan2(l.dx,l.dz),y:l.from,floor:l.from});
   assert(!O.blocked(o.x,o.z,.34,o.y)&&O.floorAt(o.x,o.z,o.y)===o.y,label+' run-up '+i);
  }
  const forward=g.humans.map((_,i)=>({moveX:l.dx,moveZ:l.dz,run:i!==1}));
  const grabbed=new Set();
  for(let i=0;i<145;i++){
   O.step(g,1/60,g.humans.map((o,j)=>!grabbed.has(o)||o.ascent?forward[j]:{}));
   for(const o of g.humans)if(o.ascent){
    assert.equal(o.ascent.id,l.id,label+' wrong ladder');
    grabbed.add(o);
   }
  }
  assert.equal(grabbed.size,4,label+' automatic climb');
  for(const o of g.humans){
   assert.equal(o.floor,l.to,label+' automatic landing');
   assert.equal(o.ascent,null,label+' incomplete climb');
  }
  // A pass along the wall and a retreat near the rungs must not latch.
  for(const [i,o] of g.humans.entries()){
   O.reset(o);Object.assign(o,{x:l.bx,z:l.bz,y:l.from,floor:l.from});
  }
  for(let n=0;n<4;n++){
   O.step(g,1/60,[{moveX:l.dz,moveZ:-l.dx},{moveX:-l.dz,moveZ:l.dx},{moveX:-l.dx,moveZ:-l.dz},{}]);
   for(const o of g.humans)assert.equal(o.ascent,null,label+' accidental climb');
  }
 }
 assert(districtShot,name);
 console.log(name,O.ladders.length,'routes passed')
}
O.useMap('springfield');
const g=O.game([0,1,2,3]),p=g.players[0],roof=O.ladders[0];
Object.assign(p,{x:roof.tx,z:roof.tz,y:roof.to,floor:roof.to});g.flag.owner=p;
O.hurt(g,g.players[1],p,300);assert.equal(g.flag.owner,null);assert.equal(g.flag.x,0);assert.equal(g.flag.z,0);
O.reset(p);assert.equal(p.floor,0);assert.equal(p.ascent,null);
console.log({count,towers,down,shots});

// Live rounds use the real projectile path. A roof must protect someone under it.
for(const name of ['springfield','harbor','garage','power','roof']){
 O.useMap(name);
 const m=O.game([0,1,2,3],null,3,1,()=>{},{mode:'city'});
 const [a,b,c,d]=m.humans;
 b.team=1;c.away=d.away=true;
 const l=O.ladders.find(l=>l.from)||O.ladders[0];
 Object.assign(a,{floor:l.to,y:l.to,x:l.tx,z:l.tz,gear:[3,7],eye:name==='garage'?1.02:1.58});
 Object.assign(b,{x:a.x,z:a.z,y:0,hp:100,stance:1,eye:1.02});
 const shot=()=>{
  const h=O.gunY(a);
  O.launch(m,a,O.arms[3],a.x,h,a.z,O.angle(a,b),Math.atan2(1.26-h,O.dist(a,b)),1,0);
  for(let k=0;k<15;k++)O.step(m,1/60,[{},{}]);
 };
 shot();assert.equal(b.hp,100,name+' shot crossed roof');b.stance=0;b.eye=1.58;
 let lane=false;
 for(let r=18;r>4&&!lane;r--)for(let t=0;t<6.28;t+=.06){
  b.x=a.x+Math.sin(t)*r;b.z=a.z+Math.cos(t)*r;
  if(O.blocked(b.x,b.z,.36)||!O.canSee(m,a,b)||O.trace(a.x,O.gunY(a),a.z,b.x-a.x,1.26-O.gunY(a),b.z-a.z,1))continue;
  shot();if(b.hp<100){lane=true;break}
 }
 assert(lane,name+' M7 line of fire');
 O.blast(m,{kind:'smoke',p:a,x:a.x,z:a.z,y:a.floor+.1});
 assert.equal(m.smoke.at(-1).y,l.to);
}
console.log('Rifle hits and blocked shots, elevated smoke on five districts OK');

// Exercise the actual snapshot and prediction code across four independent seats.
const vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync(__dirname+'/../net.js','utf8').replace('return {get playing()',`return {init(i,s){me=i;first=true;setup=s},serialize,applyFrame,ack(i,k){carried[i]=k;lastSeen[i]=now()},get playing()`)+ '\nNet';
const ui={addEventListener(){}};
O.useMap('springfield');
const link=(id)=>{
 const match=O.game([0,1,2,3]);match.epoch=1;
 const env={match,Ops:O,arms:O.arms,window:ui,document:ui,setInterval(){},location:{hash:''},begin:0,live:true,performance:{now:()=>ms}};
 const net=vm.runInNewContext(source,env);net.init(id,{mode:'red',side:'free',teams:[0,1,2,3],level:0,goal:3,diff:1,epoch:1});
 if(id)match.predicted=id;
 return {match,net}
};
let ms=1000;
const [host,...others]=[0,1,2,3].map(link);
const broadcast=()=>JSON.parse(JSON.stringify(host.net.serialize(host.match)));
const apply=(s,f)=>s.net.applyFrame(s.match,f,f.fx.find(a=>a[0]===96));
for(let i=0;i<4;i++){
 const l=O.ladders[i*3];Object.assign(host.match.players[i],{x:l.bx,z:l.bz})
}
others.forEach(s=>apply(s,broadcast()));
let backlog=[];
for(let k=0;k<150;k++){
 ms+=1000/60;
 const cmd=Array.from({length:4},()=>({jump:k===2}));
 O.step(host.match,1/60,cmd);
 others.forEach((s,i)=>{
  // One guest misses the local jump. The next host snapshots must recover the ascent.
  s.net.tick(s.match,1/60,[i===1?{}:cmd[i+1]]);host.net.ack(i+1,k+1);
 });
 if(k%4===0)backlog.push(broadcast());
 if(k%4===3){const msg=backlog.shift();others.forEach(s=>apply(s,msg))}
}
for(const s of others)for(const o of s.match.players){
 assert(Math.abs(o.y-4.91)<.01,'sync '+o.id+' height '+o.y);assert.equal(o.ascent,null);
 assert(Math.abs(o.floor-4.91)<.01,'sync floor '+o.id);
}
console.log('Four seats agree after delayed snapshots and a missed local jump');
for(const l of O.ladders.filter(l=>l.from)){
 const a=host.match.players[0],b=host.match.players[1];
 Object.assign(a,{x:l.tx,z:l.tz,y:l.to,floor:l.to,eye:1.58});
 O.reset(b,true);b.x=b.z=0;
 const h=O.gunY(a),dy=1.3-h;
 assert(!O.trace(a.x,h,a.z,-a.x,dy,-a.z,1),'tower shield in aiming lane');
 O.launch(host.match,a,O.arms[3],a.x,h,a.z,O.angle(a,b),Math.atan2(dy,O.dist(a,b)),38,0);
 for(let i=0;i<10;i++)O.step(host.match,1/60,[{},{},{},{}]);
 assert(b.hp<100,'tower '+l.id+' to flag');
}
console.log('Every Springfield tower landing has a direct M7 shot to the flag');
