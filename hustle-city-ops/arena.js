'use strict';
const Ops = (()=>{
const actors=[
 {name:'Graham',role:'Recon',skill:'Pulse scan',desc:'Mark nearby rivals through walls and smoke for 5 seconds.',color:'#52deff',weapon:0,duration:5,cool:16},
 {name:'Sammy',role:'Assault',skill:'Overdrive',desc:'Burst forward, then move and reload faster for 5 seconds.',color:'#ff9b46',weapon:1,duration:5,cool:14},
 {name:'Brantley',role:'Heavy',skill:'Aegis shield',desc:'Absorb 38% of incoming damage for 3 seconds.',color:'#ff5956',weapon:2,duration:3,cool:18},
 {name:'Lucas',role:'Ghost',skill:'Optic cloak',desc:'Vanish for 6 seconds. Attacking breaks the cloak. The flag stays visible.',color:'#cc95ff',weapon:3,duration:6,cool:17}
];
// Damage per round, interval, capacity, reload, dispersion, effective range, magnification, pellets, movement factor
const arms=[
 ['VX-4 Viper','Assault rifle',25,.103,30,1.55,.031,24,1.55,1,1],
 ['Volt-9','SMG',17,.069,38,1.33,.048,14,1.35,1,1.08],
 ['Atlas 80','Light machine gun',24,.133,80,3.1,.044,28,1.5,1,.9],
 ['M7 Eclipse','Sniper rifle',105,1.03,5,2.25,.086,62,3.6,1,.92],
 ['Breach-12','Pump shotgun',16,.76,8,2.3,.122,8,1.23,10,1],
 ['Rift 3','Burst rifle',30,.086,27,1.65,.026,30,1.85,1,.99],
 ['Ion Lance','Railgun',79,.64,7,1.95,.045,50,2.35,1,.94],
 ['Talon .45','Pistol',31,.18,15,1.05,.032,16,1.4,1,1.12],
 ['Cyclone','Twin auto pistols',15,.056,46,1.91,.076,10,1.15,1,1.1],
 ['Comet X','Rocket launcher',115,1.06,2,2.55,.015,55,1.35,1,.86]
].map(([name,kind,dmg,delay,mag,load,spread,range,zoom,pellets,speed],i)=>({i,name,kind,dmg,delay,mag,load,spread,range,zoom,pellets,speed}));
// Ballistics per weapon: bullet speed (m/s, scaled to a 48 m arena so the flight can be seen; the .45 is at its real speed),
// climb and sideways kick per shot (radians), ejected case (0 none, 1 pistol, 2 rifle, 3 shotgun hull), sound file
[
 [460,.0072,.0028,2,'viper'],[300,.0054,.0034,1,'volt'],[420,.0084,.0042,2,'atlas'],[620,.044,.008,2,'eclipse'],[290,.05,.012,3,'breach'],
 [440,.0088,.0026,2,'rift'],[1500,.031,.004,0,'ion'],[250,.02,.006,1,'talon'],[310,.0062,.0058,1,'cyclone'],[30,.042,.01,0,'comet']
].forEach(([vel,climb,sway,brass,snd],i)=>Object.assign(arms[i],{vel,climb,sway,brass,snd}));
const TAU=Math.PI*2, clamp=(v,a,b)=>Math.max(a,Math.min(v,b)),wrap=a=>a-TAU*Math.floor((a+Math.PI)/TAU);
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z), angle=(p,q)=>Math.atan2(q.x-p.x,q.z-p.z);
// The map in use. The lists are refilled in place, so everybody who holds them sees the new district.
const boxes=[],bases=[],meds=[],mid={x:0,z:0},starts=[],gates=[];let nodes=[],matrix,first;
// Shapes that bullets and grenades meet. Finer than the walking boxes: sloped barriers, roofs, lintels, glass.
// Surfaces: 0 stone, 1 brick, 2 metal, 3 glass, 4 asphalt
const solids=[],panes=[],place={name:'',roof:0,pad:null};
const surf={stone:0,brick:1,metal:2,glass:3,ground:4};
const CITY=typeof module!=='undefined'?require('./maps.js'):MAPS;
function rotate(x,z,n){for(let i=0;i<n;i++) [x,z]=[z,-x];return {x,z}}
function solidOf(b,x0,y0,z0,x1,y1,z1,m){
 // local frame of a box, turned with its quarter of the map
 let p=rotate(x0,z0,b.side),q=rotate(x1,z1,b.side);
 return {l:b.x+Math.min(p.x,q.x),r:b.x+Math.max(p.x,q.x),b:b.z+Math.min(p.z,q.z),t:b.z+Math.max(p.z,q.z),y:y0,h:y1,m,of:b};
}
function part(b,...a){const o=solidOf(b,...a);solids.push(o);return o}
const boxOf=(kind,x,z,w,d,h,side=0,o={})=>({x,z,w,d,h,kind,side,o,l:x-w/2,r:x+w/2,b:z-d/2,t:z+d/2});
function useMap(name){
 for(const l of[boxes,bases,meds,solids,panes,starts,gates])l.length=0;
 nodes=[];matrix=null;first=null;const extra=[],m={pad:null,roof:0,box:(...a)=>boxes.push(boxOf(...a)),base:(x,z)=>bases.push({x,z}),med:(x,z)=>meds.push({x,z}),start:(x,z,a)=>starts.push({x,z,a}),
  solid:(side,...a)=>extra.push([{x:0,z:0,side},...a]),gate:(x,z,w,d,h)=>gates.push({x,z,w,d,h,shut:false,k:1,box:boxOf('gate',x,z,w,d,h),wall:null})};
 CITY.list[name](m);
 for(const b of boxes)CITY.shell(b,(...a)=>part(b,...a),panes);
 for(const[o,x0,y0,z0,x1,y1,z1,t]of extra)part(o,x0,y0,z0,x1,y1,z1,t);
 Object.assign(place,{name,roof:m.roof,pad:m.pad});gates.forEach((g,i)=>shut(i,true));return place
}
// A gate is a wall while it is down and nothing at all once it is up
function shut(i,on){
 const g=gates[i];if(!g||g.shut===on)return;g.shut=on;
 if(on){g.wall=solidOf(g.box,-g.w/2,0,-g.d/2,g.w/2,g.h,g.d/2,2);boxes.push(g.box);solids.push(g.wall)}
 else{boxes.splice(boxes.indexOf(g.box),1);solids.splice(solids.indexOf(g.wall),1)}
}
// First solid along a unit direction. Returns distance, surface normal and material.
const hitInfo={t:0,nx:0,ny:0,nz:0,m:0,s:null};
function trace(x,y,z,dx,dy,dz,max){
 let ix=1/(dx||1e-10),iy=1/(dy||1e-10),iz=1/(dz||1e-10),best=max,ax=-1,m=0,s=null;
 for(let i=0;i<solids.length;i++){
  const w=solids[i],a=(w.l-x)*ix,b=(w.r-x)*ix,c=(w.b-z)*iz,d=(w.t-z)*iz,e=(w.y-y)*iy,f=(w.h-y)*iy;
  const x0=a<b?a:b,x1=a<b?b:a,z0=c<d?c:d,z1=c<d?d:c,y0=e<f?e:f,y1=e<f?f:e,lo=Math.max(x0,z0,y0),hi=Math.min(x1,z1,y1);
  if(hi<lo||lo<1e-5||lo>=best)continue;
  best=lo;ax=lo===x0?0:lo===z0?2:1;m=w.m;s=w;
 }
 if(dy<0){const g=-y*iy;if(g<best&&g>0){best=g;ax=1;m=4;s=null}}
 if(ax<0)return null;
 const n=hitInfo;n.t=best;n.nx=ax===0?-Math.sign(dx):0;n.ny=ax===1?-Math.sign(dy):0;n.nz=ax===2?-Math.sign(dz):0;n.m=m;n.s=s;return n
}
function ray(x,y,z,dx,dy,dz,max=100,pad=0){
 // Slab intersection. Distances are measured along the supplied vector.
 let ix=1/(dx||1e-10),iz=1/(dz||1e-10),iy=1/(dy||1e-10);
 for(let i=0;i<boxes.length;i++){
  let w=boxes[i],a=(w.l-pad-x)*ix,b=(w.r+pad-x)*ix,c=(w.b-pad-z)*iz,d=(w.t+pad-z)*iz,
   e=-y*iy,f=(w.h-y)*iy, lo=Math.max(0,Math.min(a,b),Math.min(c,d),Math.min(e,f)),
   hi=Math.min(Math.max(a,b),Math.max(c,d),Math.max(e,f));
  if(hi>=lo&&lo<max)max=lo;
 }return max;
}
function visible(a,b,pad=0,h=.4,k=h){return ray(a.x,h,a.z,b.x-a.x,k-h,b.z-a.z,1,pad)>=.99999}
function blocked(x,z,r=.35,y=0){
 if(Math.abs(x)>23-r||Math.abs(z)>23-r)return true;
 for(let b of boxes)if(y<b.h&&x>b.l-r&&x<b.r+r&&z>b.b-r&&z<b.t+r)return true;
 return false;
}
function slideMove(p,dx,dz){
 let n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.17));
 const x=dx/n,z=dz/n;
 for(let k=0;k<n;k++){
 if(x&&!blocked(p.x+x,p.z,.34,p.y))p.x+=x;
 if(z&&!blocked(p.x,p.z+z,.34,p.y))p.z+=z;
 }
}
// Visibility graph along the outside of cover. The path matrix is shared by all four players.
function navBuild(){
 // paths are planned as if every gate were up
 const down=gates.filter(g=>g.shut);down.forEach(g=>boxes.splice(boxes.indexOf(g.box),1));navScan();down.forEach(g=>boxes.push(g.box));
}
function navScan(){
 for(let b of boxes)for(let x of [b.l-.43,b.r+.43])for(let z of [b.b-.43,b.t+.43])
 if(!blocked(x,z,.39))nodes.push({x,z});
 const n=nodes.length;
 matrix=Array.from({length:n},()=>new Float32Array(n).fill(Infinity));
 first=Array.from({length:n},()=>new Int16Array(n).fill(-1));
 for(let a=0;a<n;a++){
  matrix[a][a]=0;
  for(let b=0;b<a;b++)if(visible(nodes[a],nodes[b],.355)){
   matrix[a][b]=matrix[b][a]=dist(nodes[a],nodes[b]);first[a][b]=b;first[b][a]=a;
  }
 }
 for(let k=0;k<n;k++)for(let a=0;a<n;a++){
  const row=matrix[a],other=matrix[k],t=row[k];if(t===Infinity)continue;
  for(let b=0;b<n;b++)if(t+other[b]<row[b]){row[b]=t+other[b];first[a][b]=first[a][k]}
 }
}
function pathFrom(a,b,q){
 const out=[nodes[a]];for(let n=0;a!==b&&n<nodes.length;n++){a=first[a][b];if(a<0)return null;out.push(nodes[a])}
 if(a!==b)return null;out.push(q);return out
}
function route(p,q){
 if(visible(p,q,.335))return [q];
 if(!matrix)navBuild();
 const start=[],end=[];
 for(let i=0;i<nodes.length;i++){
  const u=nodes[i];if(visible(p,u,.331))start.push([i,dist(p,u)]);
  if(visible(q,u,.331))end.push([i,dist(q,u)]);
 }
 let a=-1,b=-1,min=Infinity;
 for(const[i,t]of start)for(const[j,v]of end){const m=t+v+matrix[i][j];if(m<min){min=m;a=i;b=j}}
 return a>=0?pathFrom(a,b,q)||[q]:[q]
}
// Four people arriving together stand a step apart
function spread(s,i){for(const[a,b]of[[[0,0],[0,.6]],[[1.15,-.5],[.8,.2]],[[-1.15,-.5],[-.8,.2]],[[0,-1.3],[0,1.4]]][i%4]){const x=s.x+Math.cos(s.a)*a+Math.sin(s.a)*b,z=s.z-Math.sin(s.a)*a+Math.cos(s.a)*b;if(!blocked(x,z,.4))return{x,z,a:s.a}}return{x:s.x,z:s.z,a:s.a}}
function reset(p,init=false){
 let pos=p.base==null?spread(p.put||starts[0]||{x:0,z:0,a:0},p.id):p.pair==null?bases[p.base]:spread({...bases[p.base],a:angle(bases[p.base],mid)-.085},p.pair);
 Object.assign(p,{x:pos.x,z:pos.z,y:0,vy:0,a:pos.a??angle(pos,mid)-.085,pitch:0,hp:100,dead:0,inv:init?0:2.15,
 stance:0,slide:0,sprint:false,ads:0,aim:false,eye:1.58,walk:0,moving:0,vx:0,vz:0,help:0,kick:0,flash:0,hit:0,hitHue:'',hurt:0,from:0,
 heal:0,cd:0,load:0,burst:0,bloom:0,swap:0,melee:0,mag:p.gear.map(i=>arms[i].mag),slot:0,active:0,rev:0,
 util:0,frag:0,born:(p.born||0)+1,face:pos.a??angle(pos,mid)-.085,botPath:[],retarget:0,foe:null,wait:.4,duel:0,juke:1,notice:'',nt:0,climb:0,shots:0,smk:0,slow:0,stuck:0,since:0,advance:0,locked:false});
}
// A match. opt.mode 'city' is the campaign: four boys on one side, the crew on the other. Otherwise the flag game, and opt.side says who
// plays with whom: 'free' every man for himself (Astra's rules), 'duo' two against two, 'crew' the four together against a bot crew.
const CREW=['Collector','Guard','Breaker','Guard'].map((name,i)=>({name,role:'Crew',color:'#E9EEF0',weapon:[1,0,4,5][i],duration:0,cool:0}));
function game(humans=[0],gears,limit=3,diff=1,emit=()=>{},opt={}){
 const city=opt.mode==='city',side=city?'crew':opt.side||'free',teams=opt.teams||[0,0,1,1];
 let players=actors.map((op,id)=>{
  let p={id,look:id,op,seat:humans.indexOf(id),gear:gears?gears[id].slice():[op.weapon,7],kills:0,deaths:0,score:0,ability:0,
   team:side==='crew'?0:side==='duo'?teams[id]:id,away:city&&!humans.includes(id),base:city?null:side==='crew'?id>>1:id,pair:side==='crew'&&!city?id&1:null};
  reset(p,true);return p;
 });
 if(side==='crew')for(let i=4;i<(city?16:8);i++){
  const op=CREW[i&3],p={id:i,look:[4,5,6,4][i&3],op,seat:-1,gear:[op.weapon,7],kills:0,deaths:0,score:0,ability:0,team:1,away:city,crew:city?'none':'',base:city?null:2+(i-4>>1),pair:city?null:i&1};
  reset(p,true);if(city)p.dead=1e9;players.push(p)}
 if(!matrix&&!city)navBuild();
 return {players,humans:humans.map(i=>players[i]),limit,diff,mode:city?'city':'red',side,teams,time:0,flag:{x:0,z:0,owner:null,reset:0,delay:city?1e9:0},smoke:[],ev:[],en:0,bullets:[],rockets:[],rigs:[],feed:[],med:meds.map(m=>({...m,respawn:0})),winner:null,emit};
}
const weapon=p=>arms[p.gear[p.slot]],gunY=p=>p.y+p.eye;
function notice(p,t,sec=1.55){p.notice=t;p.nt=sec}
function event(g,t,c='#fff'){g.feed.unshift({t,c,end:g.time+3.6});g.feed.length=Math.min(4,g.feed.length)}
function flagHome(g,delay=0){Object.assign(g.flag,{x:0,z:0,owner:null,reset:0,delay})}
// Events drive everything seen and heard. The host numbers them, guests replay them once.
// shot: player, weapon, muzzle, heading, pitch, seed | flesh: victim, point, direction, hit flags | out: victim, direction, force
// Keep the same packet shape. flesh.h bit 0 is a head hit, upper bits are the shooter id + 1 for a finishing bullet on a bot.
// boom: point, kind | wave: player | imp: local only, a bullet meeting the world
const NETEV=['shot','flesh','out','boom','wave','rshot'];
function event2(g,type,o){o.type=type;o.at=g.time;if(NETEV.includes(type))o.n=++g.en;g.ev.push(o);if(g.ev.length>260)g.ev.splice(0,90);return o}
function cloud(g,x,z){
 g.smoke.push({x,z,t:7});g.emit('smoke',{x,z});
}
// Mates neither hurt nor block each other. Someone who isn't playing (away) isn't in the world.
const rival=(p,o)=>p!==o&&p.team!==o.team,gone=o=>o.dead>0||o.away;
function screened(g,p,o){
 for(let s of g.smoke){
  const dx=o.x-p.x,dz=o.z-p.z,u=clamp(((s.x-p.x)*dx+(s.z-p.z)*dz)/(dx*dx+dz*dz||.01),0,1);
  if(Math.hypot(s.x-p.x-u*dx,s.z-p.z-u*dz)<3.15&&dist(p,o)>1.6)return true;
 }return false;
}
function scan(p,o){return p.id===0&&p.active>0&&dist(p,o)<27}
function hidden(g,p,o){return !scan(p,o)&&(screened(g,p,o)||(o.id===3&&o.active>0&&dist(p,o)>1.75))}
function canSee(g,p,o){return !o.dead&&!o.away&&!hidden(g,p,o)&&visible(p,o,0,gunY(p),gunY(o)-.06)}
function enable(g,p){
 if(p.ability>0||p.dead||p.id>3)return;
 p.active=p.op.duration;p.ability=p.op.cool;
 if(p.id===1){slideMove(p,Math.sin(p.a)*3.6,Math.cos(p.a)*3.6);p.stance=0}
 g.emit('ability',p);
 event2(g,'wave',{id:p.id,x:p.x,z:p.z});
}
function hurt(g,p,o,d,head=false,type='',push=null){
 if(g.predicted!=null)return;
 if(o.dead||o.away||o.inv>0||g.winner||p!==o&&p.team===o.team)return;
 if(o.id===2&&o.active>0)d*=.62;
 const botHit=p.seat<0&&o.seat>=0;
 if(botHit)d*=g.city?[.15,.24,.4][g.diff]:[.53,.81,1][g.diff];
 if(g.city&&g.city.hurt)d=g.city.hurt(g,p,o,d,head);
 if(d<=0)return;
 if(botHit)d*=.75;
 o.hp-=d;o.hurt=.52;o.from=angle(o,p);
 const delay=g.city?3.4:5.5;
 o.heal=botHit?Math.max(o.heal,delay*.75):delay;
 if(p!==o){p.hit=.18;p.hitHue=head?'#ffda57':'#fff';g.emit('hit',p)}
 if(o.hp>0){if(o.seat>=0)g.emit('hurt',o);return}
 o.hp=0;o.dead=o.crew?1e9:g.city?g.city.down:3.4;o.deaths++;o.active=0;o.killer=p.name||p.op.name;
 const finish=push?.bullet&&p.seat>=0&&o.seat<0&&(o.id>=4||!g.city&&g.humans.length===1);
 if(finish){
  push.bullet.h|=(p.id+1)<<1;
  push.f=Math.max(push.f,1.05); // Give light rounds enough impulse for the existing backwards fall.
 }
 if(p!==o){p.kills++;p.hitHue='#ff5b50';p.hit=.36;notice(p,(head?'Headshot on ':'Took out ')+o.op.name);g.emit('kill',p,finish?push.bullet:undefined)}
 if(!g.city||!o.crew)event(g,p===o?o.op.name+' went down':g.city?o.op.name+' is down':p.op.name+'   /   '+(type||weapon(p).name)+'   /   '+o.op.name,g.city?o.op.color:p.op.color);
 if(g.city)g.city.fell(g,p,o,head,type);
 if(g.flag.owner===o){
  Object.assign(g.flag,{x:o.x,z:o.z,owner:null,reset:16,delay:.3});
  event(g,'Flag dropped','#ffdb51');g.emit('drop',o);
 }
 const pa=push?push.a:angle(p,o);event2(g,'out',{id:o.id,x:o.x,y:o.y,z:o.z,a:pa,f:push?push.f:Math.min(1.6,.5+d/90),s:o.stance})
}
function reload(g,p){
 let w=weapon(p);if(p.load>0||p.mag[p.slot]===w.mag||p.melee>0||p.swap>0)return;
 p.load=p.loadTime=w.load*((p.id===1&&p.active>0)?.62:1);p.burst=0;g.emit('load',p)
}
function switchWeapon(g,p){
 if(p.swap>0)return;p.slot=1-p.slot;p.swap=.32;p.load=0;p.burst=0;p.cd=Math.min(.25,p.cd);p.ads=0;g.emit('switch',p);
}
function blast(g,r){
 if(g.predicted!=null)return;
 let {p,x,z,y,kind}=r;
 if(kind==='smoke'){cloud(g,x,z);return}
 let radius=kind==='frag'?5.8:4.65;g.emit('boom',r);event2(g,'boom',{x,y,z,k:kind==='frag'?1:0,id:p.id});
 if(g.city)g.city.blast(g,p,x,y,z,radius,kind==='frag'?144:138);
 for(let o of g.players){
 if(o.away)continue;let d=Math.hypot(o.x-x,o.z-z,gunY(o)*.71-y);
 if(d<radius&&visible(r,o,0,Math.max(.08,y),gunY(o)-.12))
 hurt(g,p,o,(p===o?.65:1)*(kind==='frag'?144:138)*(1-d/radius),false,kind==='frag'?'Frag':'Comet X',{a:Math.atan2(o.x-x,o.z-z),f:1.9*(1.25-d/radius)})
 }
}
function grenade(g,p,kind){
 let k=kind==='frag'?'frag':'util'; if(p[k]>0||p.melee>0)return;
 p[k]=kind==='frag'?17:13;
 if(p.id===3)p.active=0;
 p.swap=.33;p.inv=0;let v=kind==='frag'?14:10;
 g.rockets.push({kind,p,x:p.x,y:gunY(p)-.1,z:p.z,dx:Math.sin(p.a)*v,dz:Math.cos(p.a)*v,dy:4+p.pitch*8,t:kind==='frag'?1.65:.95});
 g.emit('throw',p)
}
function projectile(g,r,dt){
 r.t-=dt;let rocket=r.kind==='rocket',left=dt;
 if(rocket){const k=Math.min(1.9,1+(r.age||0)*2.6);r.age=(r.age||0)+dt;left*=k} // the motor pushes it from 30 to 57 m/s
 else r.dy-=9.81*1.25*dt;
 for(let k=0;k<4&&left>1e-5;k++){
  const v=Math.hypot(r.dx,r.dy,r.dz);if(v<.02)break;
  const ux=r.dx/v,uy=r.dy/v,uz=r.dz/v,h=trace(r.x,r.y,r.z,ux,uy,uz,v*left+(rocket?.05:.07));let far=h?h.t:v*left+1,who=null;
  if(rocket)for(const o of g.players)if(rival(r.p,o)&&!gone(o)){const t=body(o,r.x,r.y,r.z,ux,uy,uz,Math.min(far,v*left),.46);if(t>=0){far=t;who=o}}
  const rig=rocket?g.city?.rocketHit(g,r,ux,uy,uz,Math.min(far,v*left+.05)):null;if(rig!=null)far=rig;
  if(rocket&&(who||rig!=null||h&&h.t<=v*left+.05)){const q=Math.max(0,far-.12);r.x+=ux*q;r.y=Math.max(.06,r.y+uy*q);r.z+=uz*q;r.t=0;break}
  if(!h||rocket){r.x+=ux*v*left;r.y+=uy*v*left;r.z+=uz*v*left;break}
  const q=Math.max(0,h.t-.07);r.x+=ux*q;r.y+=uy*q;r.z+=uz*q;left-=q/v;
  // bounce: keep some of the speed along the surface, less off it
  const dn=r.dx*h.nx+r.dy*h.ny+r.dz*h.nz,e=h.ny?.36:.5,f=h.ny?.74:.82;
  r.dx=(r.dx-dn*h.nx)*f-dn*h.nx*e;r.dy=(r.dy-dn*h.ny)*f-dn*h.ny*e;r.dz=(r.dz-dn*h.nz)*f-dn*h.nz*e;
  if(-dn>1.1)event2(g,'clink',{x:r.x,y:r.y,z:r.z,v:-dn,k:r.kind});
  if(h.ny&&Math.abs(r.dy)<.9){r.dy=0;if(Math.hypot(r.dx,r.dz)<.25)r.dx=r.dz=0}
 }
 if(r.t<=0){if(g.predicted!=null){if(r.mine){r.t=0;return true}if(r.kind==='smoke')return false}blast(g,r);return false}
 return true;
}
// The same paths for a crowd: only the few nearest corners in sight count as ways in and out.
const nearOut=[],nearIn=[];
function doors(p,out){
 out.length=0;const near=[];for(let i=0;i<nodes.length;i++){const u=nodes[i],d=(u.x-p.x)**2+(u.z-p.z)**2;if(d<200)near.push([d,i])}near.sort((a,b)=>a[0]-b[0]);
 for(let k=0;k<near.length&&out.length<5&&k<26;k++){const i=near[k][1];if(visible(p,nodes[i],.331))out.push([i,Math.sqrt(near[k][0])])}return out
}
function routeFast(p,q){
 if(visible(p,q,.335))return[q];if(!matrix)navBuild();doors(p,nearOut);doors(q,nearIn);let a=-1,b=-1,min=Infinity;for(const[i,t]of nearOut)for(const[j,v]of nearIn){const m=t+v+matrix[i][j];if(m<min){min=m;a=i;b=j}}
 return a<0?route(p,q):pathFrom(a,b,q)||[q]
}
// Distance along a unit direction to a player's body, or -1. Upright: a cylinder. Prone: low and long.
function body(o,x,y,z,dx,dy,dz,max,R){
 R*=o.big||1;
 if(o.stance===2)R+=.16;
 const rx=o.x-x,rz=o.z-z,flat=Math.hypot(dx,dz),bottom=o.y-.02,top=o.y+o.eye+.2;
 let lo=0,hi=max;
 if(flat<1e-9){if(rx*rx+rz*rz>R*R)return -1}
 else{
  const ux=dx/flat,uz=dz/flat,l=rx*ux+rz*uz,c=rx*uz-rz*ux;if(Math.abs(c)>R)return -1;
  const chord=Math.sqrt(R*R-c*c);lo=Math.max(lo,(l-chord)/flat);hi=Math.min(hi,(l+chord)/flat)
 }
 if(Math.abs(dy)<1e-9){if(y<bottom||y>top)return -1}
 else{const a=(bottom-y)/dy,b=(top-y)/dy;lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b))}
 return lo<=hi?lo:-1
}
// Small seeded generator: a guest that receives the seed sees the same pellets as the host.
const rng=s=>{let a=s*2654435761>>>0;return()=>{a=(a+0x6D2B79F5)|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}};
function launch(g,p,w,x,y,z,a,el,seed,spread){
 const r=rng(seed);
 for(let k=0;k<w.pellets;k++){
  // round cone, denser in the middle
  const q=Math.sqrt(r())*(.35+.65*r()),t=r()*TAU,aa=a+Math.cos(t)*q*spread,ee=el+Math.sin(t)*q*spread*.85,ce=Math.cos(ee);
  g.bullets.push({p,w,x,y,z,dx:Math.sin(aa)*ce,dy:Math.sin(ee),dz:Math.cos(aa)*ce,v:w.vel*(w.pellets>1?.93+r()*.14:1),go:0,ox:x,oy:y,oz:z,n:0,k,age:0,near:0});
 }
 if(g.bullets.length>220)g.bullets.splice(0,g.bullets.length-220);
}
const sin=Math.sin,cos=Math.cos;
function impact(g,b,h,x,y,z,ric){event2(g,'imp',{x,y,z,nx:h.nx,ny:h.ny,nz:h.nz,m:h.m,dx:b.dx,dy:b.dy,dz:b.dz,w:b.w.i,ric,v:b.v,id:b.p.id,s:h.s})}
function flight(g,b,dt){
 let left=dt;b.age+=dt;
 b.dy-=9.81*dt/b.v;                      // real gravity on a real flight time
 for(let k=0;k<3&&left>1e-6;k++){
  const len=b.v*left,h=trace(b.x,b.y,b.z,b.dx,b.dy,b.dz,len);let far=h?h.t:len,who=null;
  for(const o of g.players){
   if(o.dead||o.away||o.inv>0||!rival(b.p,o))continue;  // your own ricochet never hurts you, and mates let it pass
   const t=body(o,b.x,b.y,b.z,b.dx,b.dy,b.dz,far,b.p.seat<0?.34:.37);if(t>=0&&t<far){far=t;who=o}
  }
  const thing=g.city&&g.city.hit(g,b,far);if(thing!=null&&thing>=0)return false;
  if(who){
   const x=b.x+b.dx*far,y=b.y+b.dy*far,z=b.z+b.dz*far,rx=who.x-b.x,rz=who.z-b.z,side=Math.abs(rx*b.dz-rz*b.dx)/(Math.hypot(b.dx,b.dz)||1),head=who.stance!==2&&y-who.y>who.eye-.17&&side<.24;
   const go=b.go+far;b.x=x;b.y=y;b.z=z;
   if(g.predicted==null){
    const w=b.w,fall=clamp(1-(go-w.range)*.043,w.pellets>1?.1:.52,1);
    const bullet=event2(g,'flesh',{id:who.id,x,y,z,a:Math.atan2(b.dx,b.dz),h:head?1:0,w:w.i});
    hurt(g,b.p,who,w.dmg*fall*(head?1.48:1)*(b.n?.35:1),head,w.name,{bullet,a:bullet.a,f:clamp(w.dmg*w.pellets/70,.45,1.7)});
    if(w.i===6)who.slow=.85;
   }
   return false
  }
  b.x+=b.dx*far;b.y+=b.dy*far;b.z+=b.dz*far;b.go+=far;left-=far/b.v;
  if(!h)return b.go<95&&b.y<40;
  const dn=-(b.dx*h.nx+b.dy*h.ny+b.dz*h.nz),grazing=dn<(h.m===2?.4:h.m===4?.2:.25),ric=grazing&&b.n<2&&h.m!==3&&b.w.i!==6;
  impact(g,b,h,b.x,b.y,b.z,ric);
  if(!ric)return false;
  // leaves at a shallower angle, slower
  const e=.55+.3*dn;b.dx+=(1+e)*dn*h.nx;b.dy+=(1+e)*dn*h.ny;b.dz+=(1+e)*dn*h.nz;
  const l=Math.hypot(b.dx,b.dy,b.dz);b.dx/=l;b.dy/=l;b.dz/=l;b.v*=.5;b.n++;b.x+=h.nx*.01;b.y+=h.ny*.01;b.z+=h.nz*.01;left*=.5
 }return true
}
function shoot(g,p){
 let w=weapon(p),bot=p.seat<0;
 if(p.mag[p.slot]<=0){reload(g,p);return}
 p.mag[p.slot]--;p.inv=0;p.rev=1.45;p.flash=.079;p.shots++;
 if(p.id===3)p.active=0;
 p.cd=w.delay;if(w.i===5){if(!p.burst)p.burst=3;if(!--p.burst)p.cd=.32}
 g.emit('fire',p,w);
 let x=p.x,y=gunY(p),z=p.z,seed=1+(Math.random()*65000|0);
 const spread=w.spread*(1+(p.bloom-.3)*.52)*(1-p.ads*(w.pellets>1?.26:.88))*(p.stance?.78:1);
 event2(g,'shot',{id:p.id,w:w.i,x,y,z,a:p.a,e:p.pitch,s:seed,q:spread,me:1});
 if(w.i===9){const c=cos(p.pitch);if(g.predicted==null)g.rockets.push({kind:'rocket',p,x:x+sin(p.a)*.6*c,y:y-.08+sin(p.pitch)*.6,z:z+cos(p.a)*.6*c,dx:sin(p.a)*w.vel*c,dz:cos(p.a)*w.vel*c,dy:sin(p.pitch)*w.vel,t:2.4,age:0})}
 else launch(g,p,w,x,y,z,p.a,p.pitch,seed,spread);
 p.bloom=Math.min(1,p.bloom+.26);p.kick=Math.min(1,p.kick+(w.delay>.3?.91:.39));
 // recoil moves the real aim; it settles back when the trigger is released
 const hold=(1-.3*p.ads)*(p.stance?.76:1)*(bot?.35:1),up=w.climb*hold*(.85+Math.random()*.3);
 p.pitch=clamp(p.pitch+up,-1.08,1.04);p.climb+=up;p.a+=w.sway*hold*(Math.random()*2-1+.35*sin(p.shots*.7));
}
function bash(g,p){
 if(p.melee||p.cd>.25)return;
 p.inv=0;p.melee=.51;p.cd=.5;p.load=0;if(p.id===3)p.active=0;g.emit('swing',p);
 let target=null,best=2.22;
 for(let o of g.players)if(rival(p,o)&&!gone(o)&&dist(p,o)<best&&Math.abs(wrap(angle(p,o)-p.a))<.92&&visible(p,o,0,gunY(p),gunY(o))){target=o;best=dist(p,o)}
 if(target){if(g.predicted==null)event2(g,'flesh',{id:target.id,x:target.x-sin(p.a)*.25,y:gunY(target)-.32,z:target.z-cos(p.a)*.25,a:p.a,h:0,w:10});hurt(g,p,target,80,false,'Melee',{a:p.a,f:1.1})}
}

// Where you carry the flag: your own base, or the nearer one of your side
function home(g,p){let b=null,d=1e9;for(const o of g.players)if(o.team===p.team&&o.base!=null){const q=bases[o.base],k=dist(p,q)-(o===p?.01:0);if(k<d){d=k;b=q}}return b||bases[p.id]}
function escort(g,p,o){const b=home(g,o),a=angle(o,b);return{x:o.x-Math.sin(a+(p.id&1?.8:-.8))*2.4,z:o.z-Math.cos(a+(p.id&1?.8:-.8))*2.4,mate:o}}
function botInput(g,p,dt){
 let f=g.flag,diff=g.diff,w=weapon(p),skill=[.7,1,1.2][diff],cmd={};
 let best=-1,enemy=null;
 for(let o of g.players){
  if(!rival(p,o)||gone(o)||o.inv>0)continue;
  let d=dist(p,o);
  if(d>30||(!o.rev&&f.owner!==o&&d>5&&Math.abs(wrap(angle(p,o)-p.a))>1.42&&p.foe!==o&&!scan(p,o)))continue;
  if(!canSee(g,p,o))continue;
  let score=40-d+(f.owner===o?14:0)+(p.foe===o?5:0);
  if(score>best){enemy=o;best=score}
 }
 if(enemy!==p.foe){p.foe=enemy;p.wait=(.19+Math.random()*.2)/skill*(scan(p,enemy||p)?.48:1);p.duel=0;p.juke=Math.random()<.5?-1:1}
 let carrying=f.owner===p,goal=carrying?home(g,p):(f.owner&&!rival(p,f.owner)?escort(g,p,f.owner):f.owner||f);
 if(!carrying&&p.hp<32&&!enemy)for(let m of g.med)if(!m.respawn&&dist(p,m)<8)goal=m;
 if(p.stuck>.54||p.retarget<=0||goal!==p.goal&&!goal.mate||!p.botPath.length){
  p.botPath=route(p,goal.mate&&blocked(goal.x,goal.z,.36)?goal.mate:goal);p.goal=goal;p.retarget=.38+Math.random()*.23;p.stuck=0;
 }
 while(p.botPath.length>1&&(dist(p,p.botPath[0])<.13||visible(p,p.botPath[1],.355)))p.botPath.shift();
 let n=p.botPath[0]||goal,heading=angle(p,n),target=heading,el=0;
 let d=enemy?dist(p,enemy):99;
 if(enemy){
  p.duel+=dt;p.wait-=dt;
  let err=(diff===0?.12:diff===1?.066:.042)*(1+1.6/(d+.5)),t=g.time*6+p.id*7;
  const lead=d/w.vel*(diff?1:.6),ex=enemy.x+(enemy.vx||0)*lead,ez=enemy.z+(enemy.vz||0)*lead;
  target=Math.atan2(ex-p.x,ez-p.z)+Math.sin(t)*err;
  el=Math.atan2(gunY(enemy)-.25-gunY(p),d)+err*.63*Math.cos(t*1.3);
  cmd.fire=p.wait<=0&&Math.abs(wrap(target-p.a))<.18&&Math.sin(t*.56)>-.78;
  cmd.aim=d>9&&!carrying;
  if(d<1.65&&p.wait<=0&&p.mag[p.slot]===0)cmd.melee=true;
  if(!carrying&&d<11&&p.duel<1.55&&dist(p,goal)>2.1&&visible(p,n,.36)){
   heading=target+p.juke*(d<3?1.7:1.08);
  }
  if(!p.ability&&p.id!==0&&(p.hp<76||carrying))cmd.skill=true;
  if(d>8&&d<16&&p.duel>1.1&&p.frag===0&&diff>0&&p.wait<0&&Math.random()<.023)cmd.frag=true;
  if(p.util===0&&carrying&&p.hp<51)cmd.smoke=true;
 }else{
  if(p.mag[p.slot]<w.mag*.55)cmd.reload=true;
  if(!p.ability&&(p.id===0&&dist(p,goal)<19||p.id!==0&&carrying))cmd.skill=true;
  if(p.slot===1&&p.mag[0]>0)cmd.swap=true;
 }
 if(enemy&&p.mag[p.slot]===0&&p.mag[1-p.slot]>0&&d<10)cmd.swap=true;
 p.a+=clamp(wrap(target-p.a),-dt*6*skill,dt*6*skill);
 p.pitch+=(el-p.pitch)*Math.min(1,dt*10);
 let m=(enemy&&!carrying?.82:1)*[.82,.95,1][diff];
 cmd.moveX=Math.sin(heading)*m;cmd.moveZ=Math.cos(heading)*m;
 cmd.run=!enemy||carrying&&d>13;return cmd;
}
function update(g,p,c,dt){
 if(c.skill)enable(g,p);
 if(c.swap)switchWeapon(g,p);
 if(c.reload)reload(g,p);
 if(c.smoke)grenade(g,p,'smoke');
 if(c.frag)grenade(g,p,'frag');
 if(c.melee)bash(g,p);
 let mx=c.moveX||0,mz=c.moveZ||0,mag=Math.hypot(mx,mz),w=weapon(p);
 if(mag>1){mx/=mag;mz/=mag;mag=1}
 if(c.crouch){
  if(p.stance){p.stance=0;p.slide=0}
  else{
   p.stance=1;
   if((p.sprint||c.run)&&mag>.48&&p.y===0){p.slide=.62;p.slideA=Math.atan2(mx,mz);g.emit('slide',p)}
  }
 }
 if(c.prone){p.stance=p.stance===2?0:2;p.slide=0}
 if(c.jump&&p.y===0){
  if(!p.stance||p.slide>0){p.vy=5.15;g.emit('jump',p)}
  p.stance=0;p.slide=0
 }
 const ground=p.floor||0;p.vy-=14*dt;p.y+=p.vy*dt;if(p.y<ground){if(p.vy<-3.2)g.emit('land',p);p.y=ground;p.vy=0}
 p.aim=!!(c.aim&&p.load<=0&&!p.melee&&p.swap<=0);
 p.ads=clamp(p.ads+(p.aim?1:-1)*dt*(w.i===3?4.6:7.3),0,1);
 p.sprint=!!(c.run&&mag>.4&&!p.aim&&!c.fire&&p.stance===0);
 if(c.assist&&(c.fire||c.aim)){
  let target=null,min=c.assist>1?.42:.20;
  for(let o of g.players)if(rival(p,o)&&!gone(o)&&!o.inv&&canSee(g,p,o)){
   let a=Math.abs(wrap(angle(p,o)-p.a));
   if(a<min){target=o;min=a}
  }
  if(target){
   let ease=Math.min(1,dt*(c.assist>1?22:14));
   p.a+=wrap(angle(p,target)-p.a)*ease;
   p.pitch+=(Math.atan2(gunY(target)-.19-gunY(p),dist(p,target))-p.pitch)*ease;
  }
 }
 if(c.fire&&p.load&&p.mag[p.slot]>0)p.load=0;
 if((c.fire||p.burst)&&!p.load&&!p.cd&&!p.swap&&!p.melee)shoot(g,p);
 if(!p.load&&p.mag[p.slot]===0&&p.cd<.28)reload(g,p);
 let speed=4.55*w.speed*(p.sprint?1.44:1)*(p.stance===2?.29:p.stance===1?.61:1)*(1-.29*p.ads)*(p.id===1&&p.active?1.31:1)*(p.slow?.59:1)*(g.flag.owner===p?.91:1)*(p.pace||1);
 if(p.slide>0){mx=Math.sin(p.slideA);mz=Math.cos(p.slideA);speed=5+8*p.slide}
 let x=p.x,z=p.z;
 slideMove(p,mx*speed*dt,mz*speed*dt);
 let moved=Math.hypot(x-p.x,z-p.z);
 if(moved<.15*dt&&mag>.35)p.stuck+=dt;else p.stuck=0;
 p.eye+=([1.58,1.02,.5][p.stance]-p.eye)*Math.min(1,dt*17);
 p.walk+=moved*2.53;p.moving+=(clamp(moved/dt/5,0,1)-p.moving)*dt*10;
 if(p.climb>0){const back=Math.min(p.climb,(p.climb*(c.fire?1.6:7.5)+(c.fire?.004:.05))*dt);p.climb-=back;p.pitch-=back}
 p.pitch=clamp(p.pitch,-1.08,1.04);p.a=wrap(p.a);
 p.vx=(p.x-x)/dt;p.vz=(p.z-z)/dt;
 if(!p.heal&&!p.crew)p.hp=Math.min(100,p.hp+dt*(g.city?17:10));
 if(g.predicted==null&&!p.crew)for(let m of g.med)if(m.respawn<=0&&p.hp<95&&dist(p,m)<1.16){
  p.hp=Math.min(p.hp+50,100);m.respawn=16;notice(p,'50 health back');g.emit('heal',p)
 }
}
const ticks=['inv','rev','cd','swap','flash','nt','melee','heal','hurt','hit','ability','active','retarget','slow','frag','util'];
const teamScore=(g,t)=>g.players.reduce((n,o)=>n+(o.team===t?o.score:0),0);
function step(g,dt,inputs=[]){
 if(g.winner||!Number.isFinite(dt)||dt<=0)return;
 g.time+=dt;let f=g.flag;
 if(f.delay>0)f.delay=Math.max(0,f.delay-dt);
 if(f.reset>0&&(f.reset-=dt)<=0){flagHome(g);event(g,'Flag reset','#ffde62')}
 for(let m of g.med)m.respawn=Math.max(0,m.respawn-dt);
 for(let i=g.smoke.length-1;i>=0;i--)if((g.smoke[i].t-=dt)<=0)g.smoke.splice(i,1);
 for(let i=g.rockets.length-1;i>=0;i--)if(!projectile(g,g.rockets[i],dt))g.rockets.splice(i,1);
 for(let i=g.bullets.length-1;i>=0;i--)if(!flight(g,g.bullets[i],dt))g.bullets.splice(i,1);
 if(g.city&&g.predicted==null)g.city.step(g,dt);
 // Rotate update order each tick so contested grabs and trades are fair.
 let offset=(g.time*60|0)%4;
 for(let n=0;n<g.players.length;n++){
  let p=n<4?g.players[(n+offset)%4]:g.players[n];
  if(g.predicted!=null&&(p.id!==g.predicted||p.dead))continue;
  if(p.away)continue;
  if(p.dead){if(p.crew)continue;if(g.city){g.city.wait(g,p,dt);continue}p.dead-=dt;if(p.dead<=0){reset(p);p.ability=Math.max(0,p.ability-3.4)}continue}
  for(let k of ticks)if(p[k]>0)p[k]=Math.max(0,p[k]-dt);
  if(p.slide){p.slide=Math.max(0,p.slide-dt);if(!p.slide)p.stance=0}
  p.kick=Math.max(0,p.kick-dt*3.95);p.bloom=Math.max(0,p.bloom-dt*1.71);
  if(p.load>0&&(p.load-=dt)<=0){p.load=0;p.mag[p.slot]=weapon(p).mag;g.emit('click',p)}
  let c=p.crew&&g.brain?g.brain(g,p,dt):p.seat<0?botInput(g,p,dt):(inputs[g.predicted!=null?0:p.seat]||{});
  update(g,p,c,dt);
  if(g.predicted!=null)continue;
  if(!g.city&&!f.owner&&!f.delay&&dist(f,p)<1.35&&visible(p,f)){
   f.owner=p;f.reset=0;p.inv=0;
   event(g,p.op.name+' took the flag','#ffdf5e');notice(p,'You have the flag',2.3);g.emit('take',p);
  }
  if(f.owner===p){
   f.x=p.x;f.z=p.z;
   if(dist(p,home(g,p))<2.15){
    p.score++;event(g,p.op.name+' captured the flag',p.op.color);notice(p,'Flag captured');g.emit('score',p);
    flagHome(g,1.7);if(teamScore(g,p.team)>=g.limit){g.winner=p;return}
   }
  }
 }
}
return {routeFast,plan:again=>{if(again){nodes=[];matrix=null}if(!matrix)navBuild()},rival,gone,home,teamScore,spread,reset,CREW,reload,hurt,blast,canStand:blocked,notice,say:event,gunY,navNodes:()=>nodes,actors,arms,boxes,solids,panes,surf,starts,gates,place,useMap,shut,trace,launch,event:event2,body,bases,meds,mid,clamp,wrap,dist,angle,rotate,ray,visible,blocked,route,weapon,hidden,scan,canSee,game,step,TAU};
})();
Ops.useMap('springfield');
if(typeof module!=='undefined')module.exports=Ops;
