'use strict';
// HUSTLE CITY OPS 2: the campaign. Eight missions, the Repo Crew's brains, objectives, checkpoints and bosses.
// The host runs all of this. A phone that joined gets the results row by row (pack / unpack) and only draws them.
const City=(()=>{
const {clamp,wrap,dist,angle,rival,gone,visible,canSee,routeFast:route,blocked,arms,actors,place,gates,shut,boxes,launch,body,reload,navNodes,event:mark}=Ops,{sin,cos,hypot,atan2,PI,min,max,abs,random}=Math;
const pick=a=>a[random()*a.length|0],between=(a,b)=>a+(b-a)*random();
// ------------------------------------------------------------------ the crew. near/far: the distance each likes to fight at
const KIND={
 collector:{name:'Collector',look:4,hp:50,arms:[1,1,7,8],pace:1.14,near:3.2,far:9,err:1.5,burst:[.45,.9],rest:[.5,1.1],rush:true},
 guard:{name:'Guard',look:5,hp:78,arms:[0,5],pace:.98,near:7,far:17,err:1.2,burst:[.6,1.2],rest:[1,2],frag:true},
 breaker:{name:'Breaker',look:5,hp:105,arms:[4],pace:1.08,near:2.4,far:6.5,err:1.1,burst:[1.4,2.2],rest:[.5,1],rush:true},
 marksman:{name:'Marksman',look:5,hp:60,arms:[3],pace:.9,near:13,far:44,err:.5,scope:1.45},
 rocketeer:{name:'Rocketeer',look:5,hp:78,arms:[9],pace:.9,near:9,far:26,err:.9,burst:[.15,.25],rest:[2.6,3.6]},
 heavy:{name:'Heavy',look:6,hp:420,arms:[2],pace:.64,near:4.5,far:14,err:1.45,burst:[2.2,3.4],rest:[.9,1.4],big:1.13,wall:true},
 lord:{name:'The Landlord',look:7,hp:1900,arms:[5],pace:1.02,near:6,far:16,err:1.35,burst:[.9,1.5],rest:[1,1.8],big:1.08,boss:true}
};
// ------------------------------------------------------------------ the eight missions
// step.do: go (reach a place), clear (beat everyone), use (stand at each switch), wreck (destroy the cases), hold (keep a place), boss.
// foes: who comes. from: where they come from. top: marksmen on high places [x, z, height]. open: gate that lifts afterwards.
// Keep both Wake-up Call fights on the streets facing the square.
const square={x:0,z:0},streets=[[0,20.5],[20.5,0],[-20.5,0],[-16,2],[16,-2],[2,17]];
const SQ=[[0,20.5],[20.5,0],[-20.5,0],[-14.4,11.4],[14.4,-11.4],[11.4,14.4],[-11.4,-14.4],[17,9],[-17,-9],[-9,17],[9,-17],[-21,-25.4],[21,25.4],[-25.4,21],[25.4,-21],[12.9,-25],[-12.9,25],[25,-12.9],[-25,12.9]];
const YARD=[[-8.4,-10],[7.2,-10.2],[21.3,-10.6],[21.4,-21],[13.8,-21.4],[-1.2,-21.2],[16.6,-11.4],[8.4,-13.2]],SHED=[[10.2,-4.4],[-10.2,4.4],[13.4,-4.8],[21.2,-3.4],[-13.4,3.6],[4.6,4.4],[-21.2,-3.4],[21.4,5.6]],QUAY=[[-20.6,20.6],[-12.6,9.4],[10.6,9.6],[21.4,13],[4.6,21.2],[-6.4,21.2],[21.2,21.2],[13.4,9.8]];
const B1=[[-21.6,16.4],[-12.4,20.8],[-17.6,14],[-13.4,7.2],[-21.4,-.6],[-12.6,-1.2],[-21.4,13.2]],B2=[[5.8,20.8],[1.8,20.6],[-2.6,-20.8],[4.8,-17.6],[-6,-14.6],[2.2,-14],[-2.4,8.4],[2.4,-8.8]],B3=[[21.4,-20.8],[13,-20.8],[18,-16],[21.4,-9.6],[13.2,-7.6],[13.2,7.6],[21.4,11],[12.4,20.8]];
const POW=[[-21.4,-11],[21.4,-11],[-21.4,-20.6],[21.4,-21],[-12.6,-6.2],[12.6,-6.2],[-11.8,12.4],[12,14.4],[-21.4,8],[21.4,8],[-5.4,7.6],[5.4,7.6]],HALL=[[-8.8,21.6],[8.8,21.6],[-3.4,20.8],[3.4,20.8],[-6,16.8],[6,16.8]];
const ROOF=[[21.4,-21.4],[1.6,-21.4],[21.4,21.8],[-1,21.8],[21.6,1],[10.4,-21.6],[15.4,-13.4],[-10.6,3.6],[-5.6,14],[6.4,21.6]];
const MISSIONS=[
{id:'wake',map:'springfield',name:'Wake-up Call',where:'Springfield',start:[0,-31.6,0],rank:[165,260],
 brief:'The Landlord locked down Hustle City overnight. His Repo Crew is on your street, taking what they like. Start with your own block.',
 steps:[
  {do:'go',at:[0,-8.6,2.6],say:'Reach the square',foes:'collector 2',from:[[2.6,-4],[-2.8,-9.4],[2,2]],talk:'Rent is due, Hustle City. My crew is collecting.'},
  {do:'clear',at:[0,-2],say:'Clear the square',foes:'collector 4,guard 2,collector 2',from:streets,cap:4},
  {do:'use',at:[[-9,-16.6],[9,16.6]],say:'Switch the block’s power back on',foes:'collector 6,guard 3',from:SQ,cap:4,stream:1,talk:'Who is touching my switches?'},
  {do:'clear',at:[0,0],say:'Beat the last of them',foes:'guard 3,collector 3,heavy 1',from:streets,cap:5}]},
{id:'freight',map:'harbor',name:'Dead Freight',where:'Pier 9',start:0,rank:[190,300],drums:[[-9.6,-14.8],[1.4,-10.4],[12.6,-15.6],[-13.6,2.6],[10.6,4.4],[6.4,13.8],[-11.6,13.4]],
 brief:'The crew brings its guns in through Pier 9. Fight through the yard, wreck the shipment in the shed, then clear the quay.',
 steps:[
  {do:'clear',at:[6,-14],say:'Clear the container yard',foes:'collector 4,guard 4,breaker 2',from:YARD,cap:5,open:0,talk:'That is my pier. Those are my boxes.'},
  {do:'wreck',at:[[-8.9,-4.6],[2.9,4.6],[10.9,0]],say:'Wreck the gun cases in the shed',foes:'guard 5,collector 6,breaker 2',from:SHED,cap:5,stream:1,open:1},
  {do:'clear',at:[0,14],say:'Clear the quay',foes:'guard 4,collector 3,breaker 2',top:[[4.4,7.5,4.72],[-6.2,7.5,4.72]],from:QUAY,cap:6},
  {do:'clear',at:[10,16],say:'A heavy is coming. Bring him down',foes:'heavy 1,collector 4',from:QUAY,cap:5},
  {do:'go',at:[19.8,21.2,2.2],say:'Get out by the end of the pier'}]},
{id:'p2',map:'garage',name:'Level P2',where:'Tower Parking',start:0,rank:[210,330],drums:[[-12.8,-8.6],[-13.2,14.6],[2.8,14.4],[-2.6,-8],[12.4,-9.2],[17.6,7]],
 brief:'Under the tower they keep every car they took. Three bays, two gates. Open the gates and take the lifts.',
 steps:[
  {do:'clear',at:[-15.4,4],say:'Clear bay one',foes:'collector 5,guard 3',from:B1,cap:5,talk:'Nobody parks down there without paying me.'},
  {do:'use',at:[[-9.2,13.9]],say:'Throw the switch for the first gate',foes:'breaker 2,collector 2',from:B1,cap:4,open:0},
  {do:'clear',at:[0,-2],say:'Clear bay two',foes:'breaker 3,guard 4,collector 3',from:B2,cap:5},
  {do:'use',at:[[6.2,-20.9]],say:'Throw the switch for the second gate',foes:'guard 2,breaker 2',from:B2,cap:4,open:1},
  {do:'clear',at:[15.4,2],say:'Clear bay three',foes:'guard 4,breaker 2,rocketeer 1,collector 3',from:B3,cap:6},
  {do:'hold',at:[17.2,19.4,3.4],sec:40,say:'Hold the lifts until the doors open',foes:'collector 8,guard 5,heavy 1',from:[[21.4,-9.6],[13,-20.8],[13.2,-7.6],[21.4,3.8],[12.6,7.4],[10.6,20.8]],cap:6,stream:1}]},
{id:'block',map:'springfield',name:'Hold the Block',where:'Springfield',start:[-3,-18.6,.2],rank:[200,320],drums:[[2.6,-9.4],[-9.4,-2.4],[9.6,2.6],[-2.6,9.6]],
 brief:'You made noise, and he heard it. Everything he has is rolling back into Springfield. Hold the square and stop his truck.',
 steps:[
  {do:'go',at:[0,-4,3],say:'Take the square',foes:'guard 3',from:SQ,talk:'You want the block? Hold it, then.'},
  {do:'hold',at:[0,0,6.6],sec:70,say:'Hold the square',foes:'collector 9,guard 7,breaker 4,rocketeer 1',from:SQ,cap:6,stream:1},
  {do:'boss',rig:'truck',path:[[0,43],[0,15.6]],face:PI,hp:1150,name:'The Repo Truck',say:'Stop the Repo Truck',foes:'collector 6,guard 3',from:[[-20.5,0],[20.5,0],[-14.4,11.4],[11.4,14.4],[-9,17],[9,17]],cap:3,stream:1,talk:'Send the truck.'},
  {do:'clear',at:[0,4],say:'Beat the rest of the crew'}]},
{id:'power',map:'power',name:'Lights On',where:'Eastside Power',start:0,rank:[220,340],drums:[[-9.4,-8],[8.8,-17.6],[-16.8,-2],[16.6,-1.4],[-5.4,1.6],[6.6,7.2]],
 brief:'He cut the power to half the city from Eastside. Throw the three line switches, then take the control room.',
 steps:[
  {do:'clear',at:[0,-12],say:'Break into the yard',foes:'guard 4,collector 4',from:[[-12.6,-6.2],[12.6,-6.2],[-21.4,-20.6],[21.4,-21],[0,-7.4]],cap:5,talk:'I like this city better in the dark.'},
  {do:'use',at:[[-20.6,-1.6],[20.6,-1.6],[-15.6,-17.4]],say:'Throw the three line switches',foes:'guard 7,collector 7,breaker 3,rocketeer 1',top:[[-8.6,-1.2,2.3],[8.6,-1.2,2.3]],from:POW,cap:6,stream:1,open:0,sec:2.6},
  {do:'clear',at:[0,15],say:'Take the control room',foes:'guard 3,breaker 3,heavy 1',from:HALL,cap:6},
  {do:'use',at:[[0,19.3]],say:'Throw the main switch',sec:3.4,foes:'collector 4,guard 2',from:HALL.concat([[0,7.4]]),cap:4}]},
{id:'gunship',map:'harbor',name:'Night Shipment',where:'Pier 9',start:1,rank:[230,360],drums:[[9.6,17.6],[-13.4,13],[-4.4,-1.6],[13.4,-3.6],[4.4,-10.4],[-10.2,-19.8],[16.4,-19.2]],
 brief:'Lights are on, so now he flies. His gunship is loading at Pier 9. Fight back through the yard and take it out of the sky.',
 steps:[
  {do:'clear',at:[4,15],say:'Clear the quay',foes:'guard 5,collector 4,breaker 2',top:[[9.7,7.5,4.72]],from:QUAY,cap:6,open:1,talk:'Still here? Fine. I have wings.'},
  {do:'clear',at:[0,0],say:'Push through the shed',foes:'breaker 4,guard 4,rocketeer 2',from:SHED,cap:6,open:0},
  {do:'boss',rig:'gunship',hp:1300,name:'The Gunship',say:'Shoot down the gunship',foes:'collector 6,guard 4',top:[[-9.7,-7.5,4.72]],from:YARD,cap:3,stream:1,give:9},
  {do:'clear',at:[-4,-14],say:'Beat the rest of the crew'}]},
{id:'lift',map:'garage',name:'Service Lift',where:'Tower Parking',start:1,rank:[230,350],drums:[[18,4.8],[12.6,-14],[-2.4,-15],[2.6,1.4],[-13,8.6],[-18.2,-8.8]],
 brief:'The lift to the roof is dead. Its fuse box is at the far end of the garage. Get there, wake it up, and get back before they lock the doors.',
 steps:[
  {do:'clear',at:[15.4,2],say:'Clear bay three',foes:'guard 5,breaker 3,collector 3',from:B3,cap:6,open:1,talk:'You are in my building now.'},
  {do:'wreck',at:[[2.6,-18],[-2.8,-6.4],[2.6,6.2]],say:'Wreck their gun cases in bay two',foes:'guard 5,breaker 3,rocketeer 2,collector 3',from:B2,cap:6,stream:1,open:0},
  {do:'clear',at:[-15.4,4],say:'Clear bay one',foes:'guard 4,breaker 3,heavy 1',from:B1.concat([[-12.4,-20.6],[-21.4,-18]]),cap:6},
  {do:'use',at:[[-13.2,-21.4]],say:'Wake up the lift at the fuse box',sec:3.4,foes:'collector 3',from:B1,cap:3},
  {do:'go',at:[17.3,20.6,2.4],say:'Back to the lift before the doors lock',limit:75,foes:'collector 7,guard 5,breaker 3',from:B2.concat(B3,B1),cap:6,stream:1}]},
{id:'lord',map:'roof',name:'The Landlord',where:'The Tower Roof',start:0,rank:[260,420],drums:[[-6,-9],[1.8,-5.4],[10.4,-9.4],[17,-7.4],[-5.4,6.4],[13.4,18.4]],
 brief:'This is his roof, his helipad and his way out. Beat his guard, then beat him, and Hustle City is yours again.',
 steps:[
  {do:'clear',at:[0,-10],say:'Fight your way across the roof',foes:'guard 5,collector 5,breaker 2',top:[[12.6,-17.8,2]],from:ROOF,cap:6,talk:'You came all this way to give me the keys?'},
  {do:'clear',at:[6,6],say:'Beat his bodyguards',foes:'heavy 2,guard 3,rocketeer 1',from:ROOF,cap:5},
  {do:'boss',lord:true,at:[-12,10],hp:1500,name:'The Landlord',say:'Beat the Landlord',foes:'',from:ROOF,cap:4,talk:'Enough. I will evict you myself.'}]}
];
// ------------------------------------------------------------------ helpers
const tidy=(x,z,r=.44)=>{if(!blocked(x,z,r))return[x,z];for(let q=1;q<14;q++)for(let k=0;k<12;k++){const a=k*PI/6,u=x+sin(a)*q*.3,v=z+cos(a)*q*.3;if(!blocked(u,v,r))return[u,v]}return[x,z]};
const boys=g=>g.players.slice(0,4).filter(p=>!p.away),up=g=>g.players.slice(0,4).filter(p=>!p.away&&!p.dead),foes=g=>g.players.filter(p=>p.crew&&!p.dead&&!p.away);
const roster=(t,n)=>{const q=[];for(const w of(t||'').split(',')){const[k,c]=w.trim().split(' ');if(k)for(let i=0;i<Math.round(+c*(KIND[k].wall?1+.34*(n-1):1+.38*(n-1)));i++)q.push(k)}
 // mix them, but keep the big ones for last
 const big=q.filter(k=>KIND[k].wall),rest=q.filter(k=>!KIND[k].wall);for(let i=rest.length-1;i>0;i--){const j=random()*(i+1)|0;[rest[i],rest[j]]=[rest[j],rest[i]]}return rest.concat(big)};
const gunner=g=>g.players[15];
// ------------------------------------------------------------------ starting a mission
function begin(g,n,step=0){
 const m=MISSIONS[n];g.brain=brain;g.crewSpots=[];gunner(g).crew='gunner';
 g.city={n,m,i:-1,t:0,total:0,kills:0,heads:0,downs:0,state:'play',spots:[],cases:[],drums:[],queue:[],line:null,boss:null,later:[],left:0,hold:0,clock:0,near:0,next:0,fragAt:0,lift:gates.map(()=>1),down:30,say:'',
  step:run,hurt:toll,fell,blast:shock,hit,rocketHit,wait};
 for(const d of m.drums||[]){const[x,z]=tidy(d[0],d[1],.5);g.city.drums.push({x,z,hp:34,gone:false,box:null})}
 g.city.drums.forEach(stand);const T=m.steps.find(s=>s.rig==='truck');if(T){const[x,z]=T.path[T.path.length-1];boxes.push(hull({x,z,a:T.face}))}Ops.plan(true);if(T)boxes.pop();if(m.id==='wake'){fieldOf(g.city,square);for(const s of m.steps)if(s.do==='use')for(const a of s.at)if(Array.isArray(a))fieldOf(g.city,{x:a[0],z:a[1]})} // paths know where the truck is going to stand
 enter(g,step,true);return g.city
}
const stand=d=>{if(!d.box&&!d.gone){d.box={x:d.x,z:d.z,w:.62,d:.62,h:.9,kind:'fuel',side:0,o:{},l:d.x-.31,r:d.x+.31,b:d.z-.31,t:d.z+.31};boxes.push(d.box)}},fell_=d=>{const i=boxes.indexOf(d.box);if(i>=0)boxes.splice(i,1);d.box=null};
function startOf(m){return Array.isArray(m.start)?{x:m.start[0],z:m.start[1],a:m.start[2]}:Ops.starts[m.start]}
function soloCap(g,s){
 const cap=g.diff===0?2:g.diff===2?4:g.city.n<2?2:3;
 return min(s.cap||5,s.rig?2:cap)
}
function perch(g,q){
 const p=recruit(g,'marksman',q);
 if(p){p.floor=p.y=q[2];p.ai.perch=true}
 return p
}
function enter(g,i,back){
 const c=g.city,m=c.m,s=m.steps[i],n=boys(g).length,at=s.at&&Array.isArray(s.at[0])?s.at:s.at?[s.at]:[];
 // A wipe moves survivors back into the reinforcement queue. Keep their
 // roles, perched marksmen and any unspawned enemies, even on a second wipe.
 const retry=back&&c.i===i&&s.do==='clear'?
  foes(g).map(p=>p.ai?.perch?[p.x,p.z,p.y]:p.crew).concat(c.queue):null;
 const had=back&&c.i===i?{spots:c.spots,cases:c.cases.filter(q=>q.step===i),hold:c.hold}:{spots:[],cases:[],hold:0}; // what is done stays done, also after a setback
 Object.assign(c,{i,s,t:0,state:'play',hold:had.hold*.6,near:0,next:Ops.solo(g)?1.25:.4,clock:s.limit||0,queue:retry||roster(s.foes,n),boss:null,spots:[],cases:c.cases.filter(q=>q.step!==i),say:s.say,alarm:0});c.pool=s.stream?roster(s.foes,n):null;
 m.steps.forEach((q,k)=>{if(q.open!=null)gate(g,q.open,k<i)});
 if(s.do==='use')c.spots=at.map((q,k)=>{const[x,z]=tidy(q[0],q[1]);return{x,z,k:0,done:!!had.spots[k]?.done}});
 if(s.do==='wreck')c.cases=c.cases.concat(at.map((q,k)=>had.cases[k]?.gone?had.cases[k]:{x:q[0],z:q[1],hp:240*(1+.4*(n-1)),max:240*(1+.4*(n-1)),gone:false,step:i}));
 if(!back){c.kept=0;c.round=0}
 if(back){ // back to the last checkpoint: everyone on their feet, the crew gone, drums back
  c.later.length=0;
  for(const p of g.players)if(p.crew&&p.crew!=='gunner'){p.away=true;p.dead=1e9}
  for(const r of g.rigs)if(r.box){const k=boxes.indexOf(r.box);if(k>=0)boxes.splice(k,1)}
  g.rigs.length=g.rockets.length=g.bullets.length=g.smoke.length=0;c.drums.forEach(d=>{if(d.gone){d.gone=false;d.hp=34}stand(d)});const f=from(g,i);for(const p of boys(g)){p.put=f;const ab=p.ability,k=p.slot;Ops.reset(p);p.ability=ab*.5;p.slot=k;p.inv=2.4;
   if(m.id==='wake'&&s.do==='use'){
    const q=goal(g,p);
    if(q)p.a=p.face=angle(p,streetRoute(c,p,q)[0])
   }
  }
 }
 // Any collectors still on the approach count towards the square's wave.
 if(!back&&m.id==='wake'&&i===1)for(const p of foes(g)){
  const j=c.queue.indexOf(p.crew);if(j!==-1)c.queue.splice(j,1)
 }
 if(!retry&&s.top)for(const q of s.top){
  if(Ops.solo(g)&&foes(g).length>=soloCap(g,s))c.queue.unshift(q);
  else perch(g,q)
 }
 if(s.do==='clear'){
  c.left=c.queue.length+foes(g).length;
  if(!retry)c.waveTotal=c.left
 }
 if(s.rig){bringRig(g,s,n);const r=c.boss.rig;if(c.kept>0)r.hp=r.max*min(1,c.kept+.12)} // a boss keeps most of the damage you did, also after a setback

 if(s.lord){const[x,z]=tidy(s.at[0],s.at[1]),p=recruit(g,'lord',[x,z],true),k=back&&c.round||1;p.max=s.hp*(1+.7*(n-1));p.hp=p.max*min([1,.66,.33][k-1],c.kept>0?c.kept+.12:1);c.boss={name:s.name,p,phase:k};if(k>1)arm(p,k)}
 if(s.give!=null)for(const p of boys(g)){p.gear=[p.gear[0],s.give];p.mag[1]=arms[s.give].mag;Ops.notice(p,arms[s.give].name+' in your second slot',3.4)}
 if(s.talk&&!(back&&i))talk(g,'The Landlord',s.talk);if(!back)g.emit('take',null)
}
// where a step begins: the end of the one before it
function from(g,i){const m=g.city.m;if(!i)return startOf(m);const at=m.steps[i-1].at,q=at&&(Array.isArray(at[0])?at[at.length-1]:at)||[0,0];const[x,z]=tidy(q[0],q[1],.6),t=m.steps[i].at,u=t&&(Array.isArray(t[0])?t[0]:t)||[0,0];return{x,z,a:atan2(u[0]-x,u[1]-z)}}
function talk(g,who,text){g.city.line={who,text,until:g.time+6.2,n:(g.city.line?.n||0)+1}}
function gate(g,i,open){if(gates[i]&&gates[i].shut===open){shut(i,!open);if(open&&g.city.i>=0)mark(g,'gate',{x:gates[i].x,y:1.4,z:gates[i].z,k:i,id:0})}}
// ------------------------------------------------------------------ the crew arrives
function recruit(g,kind,at,immediate=false){
 const k=KIND[kind];let p=null,old=-1;for(const o of g.players){if(!o.crew||o.crew==='gunner'||!(o.away||o.dead))continue;const t=o.away?1e9:g.time-(o.fellAt||0);if(t>old){old=t;p=o}}
 if(!p||old<1.2&&!immediate)return null;const n=boys(g).length;
 p.put={x:at[0],z:at[1],a:at[3]??0};p.op={...Ops.CREW[0],name:k.name};p.crew=kind;p.look=k.look;const w=pick(k.arms);p.gear=[w,7];p.floor=0;p.big=k.big||1;p.pace=k.pace;p.away=false;Ops.reset(p);p.x=at[0];p.z=at[1];p.inv=0;
 p.hp=p.max=k.hp*(k.wall?1+.55*(n-1):1+.12*(n-1))*[.85,1,1.15][g.diff];p.stance=0;p.laser=0;p.shield=0;const f=nearest(g,p);p.a=f?angle(p,f):0;
 p.ai={think:random()*.2,beat:between(.2,.8),mode:'move',spot:null,path:[],sees:false,seen:g.time,x:f?f.x:0,z:f?f.z:0,juke:random()<.5?-1:1,t:random()*20,aim:0,stuck:0,perch:false,wary:0};return p
}
function nearest(g,p){let b=null,d=1e9;for(const o of up(g)){const q=dist(p,o);if(q<d){d=q;b=o}}return b}
function arrive(g,kind){ // out of sight, not on top of anyone
 const s=g.city.s,L=s.from||SQ,B=up(g),F=foes(g);let best=null,bs=-1e9;for(const q of L){const at=tidy(q[0],q[1]),o={x:at[0],z:at[1]};let d=99,seen=0;for(const b of B){d=min(d,dist(o,b));if(visible(b,o,0,1.5,1.3))seen=1}if(F.some(f=>dist(f,o)<1.1))continue;const space=Ops.solo(g)?max(0,10-d)*9:0;
  const v=(seen?-18:0)+(d<7?-30+d:0)-space-abs(d-15)*.45+random()*9;if(v>bs){bs=v;best=at}}
 return best?recruit(g,kind,best):null
}
// ------------------------------------------------------------------ one moment of a mission, on the host
function run(g,dt){
 const c=g.city,s=c.s;c.t+=dt;if(c.state==='play')c.total+=dt;
 gates.forEach((q,i)=>{const w=q.shut?1:0;c.lift[i]+=clamp(w-c.lift[i],-dt*.55,dt*1.6)});
 if(c.state==='fail'){c.wait_-=dt;if(c.wait_<=0)enter(g,c.i,true);return}
 if(c.state!=='play')return;
 const B=up(g),F=foes(g);if(!B.length)return fail(g,'Your crew is down');
 // reinforcements
 const solo=Ops.solo(g);
 c.next-=dt;const cap=solo?soloCap(g,s):min(10,(s.cap||5)+boys(g).length-1);
 if(c.next<=0){
  if(!c.queue.length&&c.pool&&s.stream&&!c.quiet&&F.length<cap)c.queue=c.pool.slice();
  if(c.queue.length&&F.length<cap){
   const k=c.queue[0],p=Array.isArray(k)?perch(g,k):arrive(g,k);
   if(p){c.queue.shift();F.push(p)}
   if(solo){
    const interval=c.pool?between(3.4,4.9):between(1.6,2.55);
    c.next=p?interval*[1.15,1,.84][g.diff]+(B[0].hp<38?1.25:0):.35
   }else c.next=c.pool?between(1.9,3.4)*[1.35,1,.75][g.diff]/(1+.35*(boys(g).length-1)):F.length<2?.35:between(.7,1.5)
  }else c.next=solo?.85:.3
 }
 c.left=c.queue.length+F.length;rigs(g,dt);if(c.state!=='play')return;
 const inside=(o,r)=>B.filter(p=>!p.ascent&&p.y<1&&hypot(p.x-o.x,p.z-o.z)<r).length;
 switch(s.do){
 case'go':c.near=0;if(s.limit){c.clock-=dt;if(c.clock<=0)return fail(g,'The doors are locked')}if(inside({x:s.at[0],z:s.at[1]},s.at[2])&&c.t>.6)return done(g);break;
 case'clear':if(!c.queue.length&&!F.length&&c.t>1)return done(g);break;
 case'use':for(const q of c.spots){if(q.done)continue;const n=B.filter(p=>atSwitch(p,q)).length;if(n){q.k=min(1,q.k+dt/(s.sec||2.4)*(1+.35*(n-1)));if(q.k>=1){q.done=true;g.emit('score',q);c.alarm=1}}else q.k=max(0,q.k-dt*.25)}if(c.spots.every(q=>q.done))return done(g);break;
 case'wreck':if(c.cases.every(q=>q.step!==c.i||q.gone))return done(g);break;
 case'hold':{const n=inside({x:s.at[0],z:s.at[1]},s.at[2]);c.near=n;if(n)c.hold+=dt/s.sec;if(c.hold>=1)return done(g);break}
 case'boss':if(c.boss&&c.boss.p){lord(g,dt);if(c.boss.p.dead)return done(g)}else if(c.boss&&g.rigs.every(r=>!r.boss||r.hp<=0)&&c.boss.fallT!=null&&(c.boss.fallT-=dt)<=0)return done(g);break
 }
}
function done(g){
 const c=g.city,s=c.s;if(s.open!=null)gate(g,s.open,true);c.pool=null;
 if(c.i+1>=c.m.steps.length){c.state='won';c.pool=null;for(const p of foes(g)){p.dead=1e9;p.fellAt=g.time;mark(g,'out',{id:p.id,x:p.x,y:p.y,z:p.z,a:p.a+PI,f:.6,s:0})}g.winner=up(g)[0]||g.players[0];g.emit('score',g.winner);return}
 g.emit('heal',up(g)[0]);for(const p of boys(g))if(p.dead)raise(g,p,up(g)[0]||p,1);c.mercy=max(0,(c.mercy||0)-2);enter(g,c.i+1)
}
function fail(g,why){const c=g.city,b=c.boss;c.kept=b?b.p?b.p.hp/b.p.max:b.rig?b.rig.hp/b.rig.max:0:0;c.state='fail';c.why=why;c.wait_=3.4;c.downs++;c.mercy=(c.mercy||0)+1;for(const p of boys(g))if(!p.dead){p.inv=9}}
// ------------------------------------------------------------------ going down, and being helped up
function regroup(at,offset=1.1){
 const l=at.ascent&&Ops.ladders[at.ascent.id],x=l?l.bx:at.x,z=l?l.bz:at.z;
 const floor=l?l.from:Ops.floorAt(x,z,at.y);
 if(floor>.9){
  for(const d of[0,1.57,-1.57,3.14]){
   const u=x-sin(at.a+d)*offset,v=z-cos(at.a+d)*offset;
   if(!Ops.blocked(u,v,.34,floor)&&Ops.floorAt(u,v,floor,.04)===floor)return {x:u,z:v,y:floor,a:at.a}
  }
  if(!Ops.blocked(x,z,.34,floor))return {x,z,y:floor,a:at.a}
 }
 const [u,v]=tidy(x-sin(at.a)*offset,z-cos(at.a)*offset);
 return {x:u,z:v,y:0,a:at.a}
}
function raise(g,p,at,hp){
 const ab=p.ability,k=p.slot;p.put=regroup(at,p===at?0:1.1);
 Ops.reset(p);p.x=p.put.x;p.z=p.put.z;p.y=p.floor=p.put.y;
 p.ability=ab;p.slot=k;p.hp=100*hp;p.inv=2;p.help=0
}
// Convert a local team to a solo campaign in place. Keep the objective,
 // damage fractions, and the exact number still to beat in an active wave.
function keepLead(g){
 if(g.epoch||!g.city||g.humans.length<2)return;
 const c=g.city,lead=g.humans[0],friend=up(g)[0];
 if(lead.dead&&friend&&c.state==='play')raise(g,lead,friend,.6);
 for(const p of g.humans.slice(1)){
  Object.assign(p,{away:true,seat:-1,ascent:null,walkTo:null,active:0,help:0})
 }
 g.humans=[lead];
 const scale=(o,hp)=>{if(o&&o.hp>0&&o.max>hp){o.hp*=hp/o.max;o.max=hp}};
 for(const q of c.cases)scale(q,240);
 if(c.boss?.rig)scale(c.boss.rig,c.s.hp*[.8,1,1.2][g.diff]);
 if(c.boss?.p)scale(c.boss.p,c.s.hp);
 const foesHere=foes(g).sort((a,b)=>(b===c.boss?.p)-(a===c.boss?.p)||dist(a,lead)-dist(b,lead));
 const cap=soloCap(g,c.s);
 foesHere.forEach((p,i)=>{
  if(p.ai)p.ai.think=0;
  if(p===c.boss?.p)return;
  if(i<cap){scale(p,KIND[p.crew].hp*[.85,1,1.15][g.diff]);return}
  if(c.s.do==='clear')c.queue.push(p.ai?.perch?[p.x,p.z,p.y]:p.crew);
  p.away=true;p.dead=1e9
 });
 c.next=max(1.25,c.next);
}
function wait(g,p,dt){ // called while one of the boys is down
 const c=g.city;if(p.crew||c.state!=='play')return;const M=up(g);if(!M.length)return;p.dead=max(.2,p.dead-dt);const by=M.filter(o=>!o.ascent&&Math.abs(o.y-p.y)<1.15&&dist(o,p)<1.9).length;
 p.help=clamp((p.help||0)+dt*(by?by/2.3:-.4),0,1);if(p.help>=1){raise(g,p,p,.6);g.emit('heal',p)}else if(p.dead<=.2)raise(g,p,M[0],.6)
}
function fell(g,p,o,head,type){
 const c=g.city;if(o.crew){o.fellAt=g.time;c.kills++;
 if(c.s.do==='clear')c.left=c.queue.length+foes(g).length;
 if(head)c.heads++;for(const q of foes(g))if(dist(q,o)<9&&q.ai)q.ai.wary=2.4}else{o.help=0;c.falls=(c.falls||0)+1}
}
const GENTLE=[.5,.64,.74,.8,.86,.92,.96,1]; // the first missions forgive more, and so does playing alone (in toll)
function toll(g,p,o,d,head){
 if(o.crew==='lord'){
  if(o.shield)return 0;
  const phase=g.city.boss?.phase,threshold=phase===1?.66:phase===2?.33:0;
  if(threshold)d=min(d,max(0,o.hp-o.max*threshold))
 }
 if(!o.crew)d*=(p.crew==='gunner'?.45:p.crew==='heavy'||p.crew==='breaker'?.78:p.crew==='lord'?.6:1)*(boys(g).length<2?.74:1)*max(.42,.84**(g.city.mercy||0))*GENTLE[g.city.n];
 if(o.crew&&p.team!==o.team&&o.ai){o.ai.seen=g.time;o.ai.x=p.x;o.ai.z=p.z;if(o.ai.mode==='rest'&&random()<.3)o.ai.spot=null}return d
}
// ------------------------------------------------------------------ bullets and blasts against things: cases, drums, truck, gunship, drones
const slab=(b,x0,x1,y0,y1,z0,z1,far)=>{let lo=0,hi=far,ax=-1;for(const[o,d,a,c,k]of[[b.x,b.dx,x0,x1,0],[b.y,b.dy,y0,y1,1],[b.z,b.dz,z0,z1,2]]){const i=1/(d||1e-9);let u=(a-o)*i,v=(c-o)*i;if(u>v)[u,v]=[v,u];if(u>lo){lo=u;ax=k}if(v<hi)hi=v}return lo<=hi&&ax>=0?[lo,ax]:null};
const ballHit=(b,x,y,z,r,far)=>{
 const ox=x-b.x,oy=y-b.y,oz=z-b.z,l=ox*b.dx+oy*b.dy+oz*b.dz,q=ox*ox+oy*oy+oz*oz-l*l;
 if(q>=r*r||l>far+r)return null;const d=Math.sqrt(r*r-q);return l+d>=0?max(0,l-d):null
};
const span=r=>abs(sin(r.a))>.7?[3.1,1.25]:[1.25,3.1],hull=r=>{const[w,e]=span(r);return{x:r.x,z:r.z,w:w*2,d:e*2,h:2.4,kind:'rig',side:0,o:{},l:r.x-w,r:r.x+w,b:r.z-e,t:r.z+e}};
function hit(g,b,far){
 if(b.p.team!==0)return null;const c=g.city;let t=far,who=null,n=[0,0,0];
 for(const q of c.cases)if(!q.gone){const h=slab(b,q.x-.66,q.x+.66,0,.68,q.z-.37,q.z+.37,t);if(h&&h[0]<t){t=h[0];who=q;n=[0,0,0];n[h[1]]=-Math.sign([b.dx,b.dy,b.dz][h[1]])}}
 for(const q of c.drums)if(!q.gone){const h=slab(b,q.x-.29,q.x+.29,0,.88,q.z-.29,q.z+.29,t);if(h&&h[0]<t){t=h[0];who=q;n=[0,0,0];n[h[1]]=-Math.sign([b.dx,b.dy,b.dz][h[1]])}}
 for(const r of g.rigs)if(r.hp>0){let h=null;if(r.kind==='truck'){const[w,d]=span(r);const q=slab(b,r.x-w,r.x+w,.2,2.5,r.z-d,r.z+d,t);if(q){h=q[0];if(h<t){n=[0,0,0];n[q[1]]=-Math.sign([b.dx,b.dy,b.dz][q[1]])}}}else h=ballHit(b,r.x,r.y,r.z,r.kind==='gunship'?1.75:.42,t);if(h!=null&&h<t){t=h;who=r;if(r.kind!=='truck'){const l=hypot(b.x+b.dx*h-r.x,b.y+b.dy*h-r.y,b.z+b.dz*h-r.z)||1;n=[(b.x+b.dx*h-r.x)/l,(b.y+b.dy*h-r.y)/l,(b.z+b.dz*h-r.z)/l]}}}
 if(!who)return null;const x=b.x+b.dx*t,y=b.y+b.dy*t,z=b.z+b.dz*t;mark(g,'imp',{x,y,z,nx:n[0],ny:n[1],nz:n[2],m:2,dx:b.dx,dy:b.dy,dz:b.dz,w:b.w.i,ric:false,v:b.v,id:b.p.id,s:null,loose:true});
 if(g.predicted==null){b.p.hit=.18;b.p.hitHue='#fff';if(b.k===0)g.emit('hit',b.p);harm(g,who,b.w.dmg*(b.n?.4:1)*(b.w.i===6?1.5:1),b.p)}return t
}
function rocketHit(g,r,dx,dy,dz,far){
 if(r.p.team!==0)return null;const b={x:r.x,y:r.y,z:r.z,dx,dy,dz};let t=far;
 for(const q of g.city.cases)if(!q.gone){const h=slab(b,q.x-.66,q.x+.66,0,.68,q.z-.37,q.z+.37,t);if(h)t=min(t,h[0])}
 for(const q of g.city.drums)if(!q.gone){const h=slab(b,q.x-.29,q.x+.29,0,.88,q.z-.29,q.z+.29,t);if(h)t=min(t,h[0])}
 for(const q of g.rigs)if(q.hp>0){
  if(q.kind==='truck'){const[w,d]=span(q),h=slab(b,q.x-w,q.x+w,.2,2.5,q.z-d,q.z+d,t);if(h)t=min(t,h[0])}
  else{const h=ballHit(b,q.x,q.y,q.z,q.kind==='gunship'?1.75:.42,t);if(h!=null)t=min(t,h)}
 }
 return t<far?t:null
}
function shock(g,p,x,y,z,r,dmg){if(p.team!==0&&!p.fuel)return;const c=g.city;for(const q of[...c.cases,...c.drums])if(!q.gone){const d=hypot(q.x-x,q.z-z,y-.44);if(d<r&&!Ops.trace(x,y,z,q.x-x,.44-y,q.z-z,.99))harm(g,q,dmg*1.6*(1-d/r),p)}for(const q of g.rigs)if(q.hp>0){const d=max(0,hypot(q.x-x,(q.y||1)-y,q.z-z)-(q.kind==='drone'?0:2));if(d<r)harm(g,q,dmg*2.1*(1-d/r),p)}}
function harm(g,q,d,p){
 const c=g.city;if(q.guard>0)return;q.hp-=d;q.hurt=1;if(q.hp>0)return;
 if(q.kind){q.hp=0;q.t=0;wreckRig(g,q);if(p){p.kills++;c.kills++}return}
 q.gone=true;q.hp=0;fell_(q);const at={kind:'rocket',p:p||g.players[0],x:q.x,y:.5,z:q.z,dx:0,dy:0,dz:0};if(p)Ops.notice(p,q.max?'Gun case wrecked':'Boom');if(!q.max)setTimeoutSafe(g,.07,()=>Ops.blast(g,at));else Ops.blast(g,at)
}
const setTimeoutSafe=(g,t,f)=>g.city.later.push({at:g.time+t,f});
// what a rig can see: its own hull is not in its way
const seesFrom=(g,r,o,x,y,z)=>Ops.shotLane(g,x,y,z,o,r.box)&&
 !Ops.hidden(g,{x,z,y,eye:0,id:99,team:1},o);
// ------------------------------------------------------------------ rigs: the truck, the gunship, watcher drones
function bringRig(g,s,n){
 const hp=s.hp*(1+.7*(n-1))*[.8,1,1.2][g.diff];if(s.rig==='truck')g.rigs.push({kind:'truck',boss:true,x:s.path[0][0],y:1.1,z:s.path[0][1],a:s.face,tur:s.face,pit:0,hp,max:hp,path:s.path.slice(1),sp:0,mode:'drive',cd:2,n:0,guard:9,t:0,hurt:0});
 if(s.rig==='gunship')g.rigs.push({kind:'gunship',boss:true,x:0,y:26,z:-44,a:0,tur:0,pit:0,hp,max:hp,mode:'come',cd:3,n:0,w:random()*6,guard:2.5,t:0,hurt:0,vx:0,vz:0});
 g.city.boss={name:s.name,rig:g.rigs[g.rigs.length-1]}
}
function wreckRig(g,r){const c=g.city;Ops.blast(g,{kind:'rocket',p:g.players[0],x:r.x,y:r.y,z:r.z,dx:0,dy:0,dz:0});if(r.boss){c.boss.fallT=r.kind==='gunship'?3.4:2.4;c.pool=null;c.queue=[];r.mode='fall';r.vy=1;r.boom=.5}else r.mode='fall'}
function burst(g,r,w,x,y,z,a,el,spread){const W=arms[w],seed=1+(random()*65000|0);mark(g,'rshot',{x,y,z,a,e:el,s:seed,q:spread,w,id:15});launch(g,gunner(g),W,x,y,z,a,el,seed,spread,r.box)}
function rigs(g,dt){
 const c=g.city,L=c.later;for(let i=L.length-1;i>=0;i--)if(g.time>=L[i].at){const f=L.splice(i,1)[0];f.f()}
for(let i=g.rigs.length-1;i>=0;i--){const r=g.rigs[i];r.t+=dt;r.cd-=dt;r.guard=max(0,r.guard-dt);r.hurt=max(0,r.hurt-dt*4);
  let f=null,fd=1e9;for(const o of up(g)){const d=hypot(o.x-r.x,o.z-r.z)+(seesFrom(g,r,o,r.x,max(2,r.y||2),r.z)?0:25);if(d<fd){fd=d;f=o}}
  if(r.kind==='truck'){
   if(r.mode==='fall'){r.boom-=dt;if(r.boom<=0&&r.t<2.6){r.boom=.35;mark(g,'boom',{x:r.x+between(-1.2,1.2),y:1.4,z:r.z+between(-2,2),k:0,id:15});g.emit('boom',r)}continue}
   if(r.mode==='drive'){const q=r.path[0];r.sp=min(9,r.sp+dt*5);const d=hypot(q[0]-r.x,q[1]-r.z);if(d<r.sp*dt+.05){r.x=q[0];r.z=q[1];r.path.shift();if(!r.path.length){r.mode='fight';r.guard=.4;r.sp=0;r.box=hull(r);boxes.push(r.box);for(const o of g.players)if(!gone(o)&&o.x>r.box.l-.4&&o.x<r.box.r+.4&&o.z>r.box.b-.4&&o.z<r.box.t+.4)[o.x,o.z]=tidy(o.x,o.z)}}else{r.x+=(q[0]-r.x)/d*r.sp*dt;r.z+=(q[1]-r.z)/d*r.sp*dt;if(!r.crash&&abs(r.z)<place.half){r.crash=1;mark(g,'boom',{x:r.x,y:1.6,z:r.z-1,k:0,id:15});g.emit('boom',r)}for(const o of up(g))if(abs(o.x-r.x)<1.7&&abs(o.z-r.z)<3.5)Ops.hurt(g,gunner(g),o,240,false,'Truck',{a:r.a,f:1.8})}continue}
   if(f){const mz=[r.x+sin(r.tur)*2.2,2.26,r.z+cos(r.tur)*2.2],a=atan2(f.x-r.x,f.z-r.z),d=hypot(f.x-r.x,f.z-r.z);r.tur=wrap(r.tur+clamp(wrap(a-r.tur),-dt*.75,dt*.75));r.pit=atan2(f.y+f.eye-.3-2.26,d);
    if(r.cd<=0&&seesFrom(g,r,f,...mz)&&seesFrom(g,r,f,r.x,2.26,r.z)){if(r.n<=0){r.n=(r.salvo||0)%3===2?-2:10;r.salvo=(r.salvo||0)+1}if(r.n>0){if(abs(wrap(a-r.tur))<.12){burst(g,r,2,...mz,r.tur+between(-.012,.012),r.pit,.05);if(--r.n<=0)r.cd=2.1;else r.cd=.1}else r.cd=.1}else{ // shells lobbed over cover
      const t=clamp(d/13,.5,1.7);g.rockets.push({kind:'frag',p:gunner(g),x:mz[0],y:2.6,z:mz[2],dx:(f.x+between(-1.4,1.4)-mz[0])/t,dz:(f.z+between(-1.4,1.4)-mz[2])/t,dy:6.13*t-2.4/t,t:t+.35});g.emit('throw',gunner(g));r.cd=.5;if(++r.n>=0)r.cd=2.2}}}
  }else if(r.kind==='gunship'){
   if(r.mode==='fall'){r.vy-=6*dt;r.y+=r.vy*dt;r.a+=dt*4.5;r.x+=r.vx*dt*.6;r.z+=r.vz*dt*.6;if(r.y<1.2){r.y=1.2;if(!r.down){r.down=1;mark(g,'boom',{x:r.x,y:1,z:r.z,k:1,id:15});g.emit('boom',r)}}else if((r.boom-=dt)<=0){r.boom=.3;mark(g,'boom',{x:r.x+between(-1,1),y:r.y,z:r.z+between(-1,1),k:0,id:15});g.emit('boom',r)}continue}
   r.w+=dt*.33;const cx=0,cz=-14,tx=cx+sin(r.w)*14,tz=cz+cos(r.w*1.0)*9,ty=8.2+sin(r.t*.5)*1.6;const k=1-Math.exp(-dt*(r.mode==='come'?.8:1.1));if(r.mode==='come'&&hypot(tx-r.x,tz-r.z)<7)r.mode='fight';r.vx+=((tx-r.x)*.9-r.vx)*k;r.vz+=((tz-r.z)*.9-r.vz)*k;r.x+=r.vx*dt;r.z+=r.vz*dt;r.y+=(ty-r.y)*k;
   if(f){const a=atan2(f.x-r.x,f.z-r.z),d=hypot(f.x-r.x,f.z-r.z);r.a=wrap(r.a+clamp(wrap(a-r.a),-dt*1.5,dt*1.5));r.pit=atan2(f.y+1-r.y,d);if(r.mode==='fight'&&r.cd<=0){if(r.n===0){r.n=(r.salvo=(r.salvo||0)+1)%3===0?-2:16}const m=[r.x+sin(r.a)*2.3,r.y-.9,r.z+cos(r.a)*2.3];if(!seesFrom(g,r,f,...m)||!seesFrom(g,r,f,r.x,r.y,r.z))continue;if(r.n>0){if(abs(wrap(a-r.a))<.2)burst(g,r,2,...m,r.a+between(-.02,.02),atan2(f.y+1-m[1],max(2,d-2.3)),.055);r.cd=.09;if(--r.n===0)r.cd=2.2}else{const e=atan2(.4-m[1],max(3,d-2.3)),cc=cos(e);g.rockets.push({kind:'rocket',p:gunner(g),x:m[0],y:m[1],z:m[2],dx:sin(a+between(-.07,.07))*20*cc,dz:cos(a+between(-.07,.07))*20*cc,dy:sin(e)*20,t:3,age:0});g.emit('fire',{x:m[0],z:m[2],id:-1},arms[9]);r.cd=.55;if(++r.n===0)r.cd=2.6}}}
  }else{ // a watcher drone
   if(r.mode==='fall'){r.y-=dt*7;if(r.y<.2)g.rigs.splice(i,1);continue}
   if(f){const a=atan2(f.x-r.x,f.z-r.z),d=hypot(f.x-r.x,f.z-r.z),want=6+r.s;r.a=wrap(r.a+clamp(wrap(a-r.a),-dt*3,dt*3));const vx=sin(a)*(d-want)*.7+cos(a)*sin(r.t*.8+r.s)*2.2,vz=cos(a)*(d-want)*.7-sin(a)*sin(r.t*.8+r.s)*2.2,l=max(1,hypot(vx,vz)/3.6);r.vx+=(vx/l-r.vx)*dt*2.4;r.vz+=(vz/l-r.vz)*dt*2.4;const nx=r.x+r.vx*dt,nz=r.z+r.vz*dt;if(!blocked(nx,r.z,.4,r.y-.3))r.x=nx;if(!blocked(r.x,nz,.4,r.y-.3))r.z=nz;const low=place.roof?2.35:3;r.y+=((low+sin(r.t*1.3+r.s)*.35)-r.y)*dt*1.6;
    if(r.cd<=0){if(r.n<=0)r.n=4;const see=seesFrom(g,r,f,r.x,r.y,r.z)&&seesFrom(g,r,f,r.x+sin(r.a)*.4,r.y-.1,r.z+cos(r.a)*.4);if(see&&abs(wrap(a-r.a))<.2){burst(g,r,7,r.x+sin(r.a)*.4,r.y-.1,r.z+cos(r.a)*.4,r.a+between(-.03,.03),atan2(f.y+f.eye-.35-r.y,d),.05);r.cd=--r.n?.16:between(1.5,2.4)}else r.cd=.2}}
  }}
}
const drone=(g,x,z)=>g.rigs.push({kind:'drone',x,y:5.5,z,a:0,hp:42,max:42,mode:'fight',cd:1.6,n:0,t:random()*9,s:random()*3,guard:0,hurt:0,vx:0,vz:0});
// ------------------------------------------------------------------ the Landlord: three rounds, with his crew between them
const arm=(p,k)=>{p.gear=[k===2?8:9,k===2?7:2];p.slot=0;p.mag=p.gear.map(i=>arms[i].mag);p.load=0;p.pace=k===2?1.25:1.1};
function lord(g,dt){
 const c=g.city,b=c.boss,p=b.p,f=p.hp/p.max;const next=b.phase===1&&f<=.6600001||b.phase===2&&f<=.3300001;
 if(next&&!p.shield){b.phase++;p.shield=1;b.t=0;p.hp=p.max*(b.phase===2?.66:.33);c.queue=roster(b.phase===2?'guard 2,collector 4':'breaker 2,guard 2,collector 1',boys(g).length);if(b.phase===3)for(const q of[[0,18],[18,0]])drone(g,...q);p.ai.spot=null;talk(g,'The Landlord',b.phase===2?'Security! Throw them out.':'Fine. Then nobody gets the building.');g.emit('ability',p)}
 if(p.shield){b.t+=dt;if(!c.queue.length&&foes(g).length<=1&&!g.rigs.length&&b.t>3||b.t>38){p.shield=0;c.round=b.phase;arm(p,b.phase)}}
 if(b.phase===3&&!p.shield){b.sw=(b.sw||4)-dt;if(b.sw<=0){b.sw=between(3.5,5);p.slot=1-p.slot;p.swap=.32;p.load=0}}
}
// ------------------------------------------------------------------ how a man of the crew thinks
function goodSpot(g,p,o,k){
 const N=navNodes();if(!N.length)return null;const ideal=(k.near+k.far)/2;let best=null,bs=1e9;
 for(let i=0;i<18;i++){const n=N[random()*N.length|0],d=hypot(n.x-o.x,n.z-o.z);if(d<k.near||d>k.far+3)continue;const m=hypot(n.x-p.x,n.z-p.z);if(m>17||blocked(n.x,n.z,.37))continue;let v=abs(d-ideal)*.45+m*.3+random()*2;if(!visible(n,o,0,1.45,1.35))v+=7;else if(!visible(n,o,0,.75,1.3))v-=3; // sees over, hides behind
  for(const q of g.players)if(q!==p&&q.crew&&!q.dead&&!q.away&&q.ai&&hypot((q.ai.spot||q).x-n.x,(q.ai.spot||q).z-n.z)<1.7)v+=9;if(v<bs){bs=v;best=n}}
 return best
}
const crowd=(g,p,o)=>{let n=0;for(const q of g.players)if(q!==p&&q.crew&&!q.dead&&!q.away&&q.ai&&q.ai.mode==='burst'&&q.ai.sees&&q.ai.foe===o)n++;return n};
function waveText(c){
 const left=c.left+' left';
 return c.waveTotal>=c.left&&c.waveTotal>0?(c.waveTotal-c.left)+' of '+c.waveTotal+' beaten · '+left:left
}
function brain(g,p,dt){
 const k=KIND[p.crew],A=p.ai,cmd={};if(!A||!k)return cmd;const w=Ops.weapon(p),hard=g.diff,atSquare=g.city?.n===0&&g.city.s.do==='clear';A.think-=dt;A.beat-=dt;A.t+=dt;A.wary=max(0,A.wary-dt);p.laser=0;
 if(g.city&&g.city.state==='fail'){p.stance=0;return cmd}
 if(A.think<=0){A.think=between(.22,.4);let b=null,bs=1e9,see=false;for(const o of up(g)){const v=Ops.botSight(g,p,o,atSquare),s=dist(p,o)+(v?0:13)+(o===A.foe?-3:0);if(s<bs){bs=s;b=o;see=v}}
  if(b!==A.foe)A.fresh=1;A.foe=b;if(see&&!A.sees)A.fresh=1;A.sees=see;if(b&&(see||b.rev>1)){A.x=b.x;A.z=b.z;A.seen=g.time}else if(b&&g.time-A.seen>5&&random()<.25){A.x=b.x+between(-3,3);A.z=b.z+between(-3,3)}
 }
 A.fresh=max(0,(A.fresh||0)-dt*(1.6+hard*.5));const o=A.foe;if(!o||o.dead){A.sees=false;return cmd}
 if(A.sees&&!Ops.botSight(g,p,o))A.sees=false;
 const d=dist(p,o),see=A.sees,T={x:A.x,z:A.z};let goal=null,run=false,hide=false,fire=false;
 // ---- where to stand
 if(A.perch){hide=A.beat>0&&A.mode==='rest'}
 // Bring the fight to the player. Never wait for them to find a hiding
 // spot in a shop or chase their last known position through a building.
 else if(atSquare&&(!see||d>k.far)){
  if(dist(p,square)>.85){goal=square;run=k.rush&&d>9}
 }else if(atSquare&&!k.rush&&!k.wall){
  hide=A.mode==='rest'&&d>6
 }else if(k.wall||k.rush){if(d>k.near+(k.wall?2.5:0)||!see)goal=see?o:T;run=k.rush&&d>7;if(k.rush&&see&&d<k.far&&A.mode==='rest'&&!k.wall)goal=null}
 else{
  if(!A.spot||A.t>A.until||!see&&g.time-A.seen>2.6&&A.at||A.stuck>.6||A.wary>2.2&&random()<dt){A.spot=goodSpot(g,p,see?o:T,k)||T;A.until=A.t+between(5,9);A.at=false;A.stuck=0;A.renew=0;A.wary=min(A.wary,1)}
  if(!A.at&&hypot(A.spot.x-p.x,A.spot.z-p.z)<.45){A.at=true;A.mode='rest';A.beat=between(.1,.5)}
  if(!A.at)goal=A.spot;run=!A.at&&(!see||d>12);hide=A.at&&A.mode==='rest'}
 // ---- getting there
 if(atSquare&&A.returning!==(goal===square)){A.returning=goal===square;A.renew=0}
 if(goal){A.renew=(A.renew||0)-dt;if(A.renew<=0||!A.path.length){A.path=goal===square?streetRoute(g.city,p,square):route(p,goal);A.renew=between(.5,.9)}Ops.follow(p,A.path);const n=A.path[0]||goal;let h=angle(p,n);if(k.rush&&see&&d<k.far+2)h+=A.juke*.5;cmd.moveX=sin(h);cmd.moveZ=cos(h);cmd.run=run&&!(see&&d<8)}
 else if(see&&!hide&&!A.perch&&(k.rush||A.mode==='burst')){if(random()<dt*.9)A.juke*=-1;const h=angle(p,o)+PI/2*A.juke+(d<k.near?PI*.3*A.juke:0);cmd.moveX=sin(h)*(k.rush?.8:.34);cmd.moveZ=cos(h)*(k.rush?.8:.34)}
 if(cmd.moveX!=null){let ax=0,az=0;for(const q of g.players)if(q!==p&&q.crew&&!q.dead&&!q.away){const e=dist(p,q);if(e<1.15&&e>.01){ax+=(p.x-q.x)/e*(1.15-e);az+=(p.z-q.z)/e*(1.15-e)}}cmd.moveX+=ax*1.4;cmd.moveZ+=az*1.4;A.stuck=p.stuck>.3?A.stuck+dt:max(0,A.stuck-dt);if(p.stuck>.5)A.juke*=-1}
 // ---- aim: late, a little wrong, worse when surprised or far away
 const e=(.052-.011*hard)*k.err*(1+1.4/(d+.6))*(1+1.7*A.fresh)*(o.sprint||o.slide>0?1.55:o.stance?1.05:1),t=A.t*2.3+p.id*1.7,lead=d/w.vel*[.2,.55,.9][hard];
 const tx=see?o.x+(o.vx||0)*lead:T.x,tz=see?o.z+(o.vz||0)*lead:T.z,ty=see?Ops.gunY(o)-(d<7?.24:.34):1.2,face=see||g.time-A.seen<4||!goal?atan2(tx-p.x,tz-p.z)+sin(t)*e:atan2(cmd.moveX||0,cmd.moveZ||1),turn=(k.wall?2.5:4.6)+hard*.8;
 p.a+=clamp(wrap(face-p.a),-dt*turn,dt*turn);p.pitch+=((see?atan2(ty-Ops.gunY(p),d)+cos(t*1.3)*e*.6:0)-p.pitch)*min(1,dt*9);const on=abs(wrap(face-p.a))<.14;
 // ---- burst, breathe, burst
 if(k.scope){ // a thin line of light shows where he aims before he fires
  if(see&&A.aim>=0&&!p.load){A.aim+=dt/(k.scope*[1.35,1,.8][hard])*(on?1:.2);p.laser=clamp(A.aim,.02,1);cmd.aim=true;if(A.aim>=1&&on){fire=true;A.aim=-between(1.5,2.5)}}else A.aim=A.aim<0?min(0,A.aim+dt):max(0,A.aim-dt*.7);hide=A.aim<-.4&&!A.perch}
 else{if(A.beat<=0){A.mode=A.mode==='burst'?'rest':'burst';A.beat=between(...(A.mode==='burst'?k.burst:k.rest));if(A.mode==='burst'&&!k.wall&&!k.boss&&crowd(g,p,o)>=[2,2,3][hard]){A.mode='rest';A.beat=between(.25,.6)} // they take turns
  if(A.mode==='burst'&&random()<.25)A.spot=random()<.5?null:A.spot}fire=A.mode==='burst'&&see&&on&&A.fresh<.75&&d<k.far+9&&!(p.shield);cmd.aim=see&&d>8&&!k.rush}
 if(p.shield){fire=see&&on&&A.mode==='burst'&&A.t%4<1}
 cmd.fire=fire;if(!p.load&&p.mag[p.slot]<w.mag*.34&&(!see||A.mode==='rest'))cmd.reload=true;if(d<1.55&&see&&!p.melee&&p.cd<=.1&&random()<dt*2.4)cmd.melee=true;
 // Never use a remembered location to lob a grenade at an unseen player.
 if(k.frag&&see&&!fire&&A.fresh===0&&(!Ops.solo(g)||o.hp>=38)&&A.t%10<.22&&g.city&&g.time>g.city.fragAt&&p.frag<=0&&!g.city.m.calm){const q=d;if(q>6.5&&q<17&&abs(wrap(angle(p,o)-p.a))<.3){const s=q/14;p.pitch=clamp(((6.13*s*s-1.5)/s-4)/8,-.5,.7);cmd.frag=true;g.city.fragAt=g.time+(Ops.solo(g)?between(13,19):between(8,14)/(1+hard*.3))}}
 const want=hide&&!k.wall&&!A.perch?1:0;if(p.stance!==want&&p.slide<=0)p.stance=want;return cmd
}
// ------------------------------------------------------------------ where one of the boys should go next
function goal(g,p){
 const c=g.city;if(!c||!c.s)return null;const s=c.s;let L=[];if(s.do==='use')L=c.spots.filter(q=>!q.done);else if(s.do==='wreck')L=c.cases.filter(q=>!q.gone);else if(s.do==='go'||s.do==='hold')L=[s.place??={x:s.at[0],z:s.at[1],r:s.at[2]}];/* one object per place: the trail and the walk know it again */else if(s.do==='boss')L=c.boss&&c.boss.p?[c.boss.p]:g.rigs.filter(r=>r.boss);
 // The gold route is for places you can walk to, never a moving enemy.
 // Arrive at 3.2 m, but only be sent back past 6.5 m: a step sideways in a fight must not start a new trip.
 if(c.n===0&&s.do==='clear'){p.inSquare=dist(p,square)<(p.inSquare?6.5:3.2);return p.inSquare?null:square}
 if(!L.length&&s.do==='clear'){const F=foes(g);if(F.length&&(F.length<4||dist(p,nearestOf(p,F))>13))L=[nearestOf(p,F)];else if(s.at)L=[{x:s.at[0],z:s.at[1],soft:true}]}
 if(c.n===0&&s.do==='use'&&L.length){
  // Commit to a cabinet until it is powered. Running through the centre
  // must not send the player back and forth between the two switches.
  const here=L.find(q=>atSwitch(p,q));
  p.switchTarget=here||(L.includes(p.switchTarget)?p.switchTarget:nearestOf(p,L));
  return p.switchTarget
 }
 return L.length?nearestOf(p,L):null
}
function atSwitch(p,q){
 return !p.ascent&&p.y<1&&dist(p,q)<1.75&&visible(p,q,0,.65)
}
// Springfield on foot. For each fixed destination the way in is worked out once, for the whole district, on a 25 cm grid that
// spreads outwards from it like water. So every spot knows its own way round every container, and two spots side by side always
// agree: a step sideways can never swap one way round for another that is metres longer. Narrow gaps count as a little longer.
const CELL=.25;
function fieldOf(c,q){
 const all=c.fields||(c.fields=new Map()),key=q.x+','+q.z;let F=all.get(key);if(F)return F;
 const n=Math.ceil(place.half*2/CELL)+1,o=-(n-1)*CELL/2,N=n*n,open=c.openCells||(c.openCells=(()=>{
// paint every box onto the grid, widened by the body: 0 no room, 1 a squeeze, 2 room, 3 plenty
  const m=new Uint8Array(N).fill(3),lay=(l,r,b,t,v)=>{for(let i=max(0,Math.ceil((b-o)/CELL-1e-6));i<=min(n-1,Math.floor((t-o)/CELL+1e-6));i++)for(let k=max(0,Math.ceil((l-o)/CELL-1e-6));k<=min(n-1,Math.floor((r-o)/CELL+1e-6));k++)if(m[i*n+k]>v)m[i*n+k]=v};
  for(const[pad,v]of[[.66,2],[.47,1],[.3405,0]]){const e=place.half-1-pad;for(const w of boxes)lay(w.l-pad,w.r+pad,w.b-pad,w.t+pad,v);lay(-99,-e,-99,99,v);lay(e,99,-99,99,v);lay(-99,99,-99,-e,v);lay(-99,99,e,99,v)}
  return m})());
 const cost=new Float32Array(N).fill(Infinity),next=new Int32Array(N).fill(-1),weight=[0,1.75,1.22,1];
 // Shelves instead of a sorted heap: no step is shorter than a shelf is deep, so whatever stands on the lowest shelf is final
 const shelf=[],put=(d,u)=>{(shelf[d*5|0]||(shelf[d*5|0]=[])).push(u)},done=new Uint8Array(N);
 // eight neighbours and the eight knight's moves: straight lines stay straight in any direction
 const near=[];for(const[a,b]of[[1,0],[1,1],[2,1],[1,2]])for(const[u,v]of[[a,b],[-b,a],[-a,-b],[b,-a]])near.push([u,v,hypot(u,v)*CELL]);
 const known=c.squeezes||(c.squeezes=new Map()),fits=(u,v)=>{const id=u<v?u*N+v:v*N+u;let y=known.get(id);if(y===undefined)known.set(id,y=visible({x:o+u%n*CELL,z:o+(u/n|0)*CELL},{x:o+v%n*CELL,z:o+(v/n|0)*CELL},.3402));return y};
 const qi=Math.round((q.z-o)/CELL),qk=Math.round((q.x-o)/CELL);
 for(let i=qi-3;i<=qi+3;i++)for(let k=qk-3;k<=qk+3;k++){const u=i*n+k,at={x:o+k*CELL,z:o+i*CELL};if(open[u]&&visible(at,q,.3401)){cost[u]=dist(at,q);put(cost[u],u)}}
 for(let h=0;h<shelf.length;h++)if(shelf[h])for(const u of shelf[h]){
  if(done[u])continue;done[u]=1;const d=cost[u],i=u/n|0,k=u%n;
  for(const[a,b,l]of near){
   const x=k+a,y=i+b;if(x<0||y<0||x>=n||y>=n)continue;const v=y*n+x,w=open[v];if(!w||done[v]||d+l>=cost[v])continue;
   let g=min(w,open[u]);
   if(a&&b){ // never cut across a blocked cell
    if(abs(a)+abs(b)===2){const s=open[i*n+x],t=open[y*n+k];if(!s||!t)continue;g=min(g,s,t)}
    else{const mx=abs(a)===2,s=open[(mx?i:i+b/2)*n+(mx?k+a/2:k)],t=open[(mx?i+b:i+b/2)*n+(mx?k+a/2:k+a)];if(!s||!t)continue;g=min(g,s,t)}
   }
   const t=d+l*weight[g];if(t<cost[v]-1e-4&&(g>1||fits(u,v))){cost[v]=t;next[v]=u;put(t,v)}
  }
 }
 F={n,o,cost,next};all.set(key,F);return F
}
// The way from here: corners only, each one in plain view of the last, clear of the wall by a hand where there is room
function streetRoute(c,p,q){
 if(visible(p,q,.3401))return[q];
 const F=fieldOf(c,q),{n,o,cost,next}=F,pi=Math.round((p.z-o)/CELL),pk=Math.round((p.x-o)/CELL);let at=-1,best=Infinity;
 for(let R=2;R<=6&&at<0;R+=2)for(let i=max(0,pi-R);i<=min(n-1,pi+R);i++)for(let k=max(0,pk-R);k<=min(n-1,pk+R);k++){
  const u=i*n+k;if(!isFinite(cost[u]))continue;const m={x:o+k*CELL,z:o+i*CELL},t=cost[u]+dist(p,m)*1.02;if(t<best&&visible(p,m,.3399)){best=t;at=u}
 }
 if(at<0)return Ops.route(p,q);
 const line=[];while(at>=0){line.push({x:o+at%n*CELL,z:o+(at/n|0)*CELL});at=next[at]}line.push(q);
 const out=[];let from=p,i=0;
 while(i<line.length){
  let j=line.length-1;const wide=k=>visible(from,line[k],.46),fits=k=>visible(from,line[k],.345);
  let a=i,b=line.length-1;while(b>i&&!wide(b))b-=b-i>24?3:1; // the farthest point in comfortable view
  if(b===i){b=min(line.length-1,i+60);while(b>i&&!fits(b))b--}
  j=max(b,a);out.push(line[j]);from=line[j];i=j+1
 }
 return out
}
const wayLength=(p,r)=>{let d=0,f=p;for(const k of r){d+=dist(f,k);f=k}return d};
// Keep one polyline for this life and target (a cabinet, or the square). Advance to the farthest
// safe point around an upcoming corner, even if a tap skipped the pivot.
// Never make the player touch a waypoint or loop back to an old one.
function switchTrail(c,p,q){
 let path=p.trail;
 const mine=path&&path.goal===q&&path.life===p.born;
 if(!mine||p.stuck>.28||!visible(p,path.nodes[0],.339)||dist(p,path.nodes[0])>path.best+1.25){
  let nodes=streetRoute(c,p,q);
  // Off the line, but the way he was going is about as good: stay with it
  if(mine&&p.stuck<=.28){const old=path.nodes;for(let k=old.length-1;k>=0;k--)if(visible(p,old[k],.345)){const r=old.slice(k);if(wayLength(p,r)<=wayLength(p,nodes)+1)nodes=r;break}}
  path=p.trail={goal:q,life:p.born,nodes,best:Infinity}
 }
 const r=path.nodes;
 while(r.length>1){
  const a=r[0],b=r[1],d=dist(p,a);
  if(visible(p,b,.39)||d<.55&&visible(p,b,.3401)){
   r.shift();path.best=Infinity;continue
  }
  if(d<1.7){
   const len=dist(a,b);
   // Ease onto the next leg while the player's whole body fits.
   for(const reach of [1.35,.85,.48,.24]){
    if(len<=reach)continue;
    const t=reach/len,lead={x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t};
    if(visible(p,lead,.355)){
     r[0]=lead;path.best=Infinity;break
    }
   }
  }
  break
 }
 path.best=min(path.best,dist(p,r[0]));
 return r
}
// An optional walk uses the same collision and speed rules as the stick.
// Only move. Looking, fighting and deciding when to start remain manual.
function walkSwitch(g,p,cmd){
 const q=p.walkTo,c=g.city;
 if(!q)return;
 if(!c||c.state!=='play'||q.done||q!==goal(g,p)||
    gone(p)||p.ascent||p.y>=1||cmd.jump||Math.hypot(cmd.moveX||0,cmd.moveZ||0)>.08||q!==square&&atSwitch(p,q)){
  p.walkTo=null;return
 }
 const to=switchTrail(c,p,q)[0],a=angle(p,to);
 cmd.moveX=sin(a);cmd.moveZ=cos(a)
}
// Somebody stands on a roof or a stack: the nearest place on the ground with a clear line to him. The dots on the road lead there
function vantage(p,o){
 const at=[o.x,o.z,o.y].join();if(o.vistaAt!==at){o.vistaAt=at;const clear=(x,z)=>Ops.visible({x,z},o,.06,1.5,o.y+1.4)&&Ops.shotLane({},x,1.58,z,o),L=Ops.navNodes().filter(n=>hypot(n.x-o.x,n.z-o.z)<21&&clear(n.x,n.z)),wide=L.filter(n=>[[.5,0],[-.5,0],[0,.5],[0,-.5]].every(([a,b])=>Ops.blocked(n.x+a,n.z+b,.3)||clear(n.x+a,n.z+b)));o.vista=wide.length?wide:L}
 return o.vista.length?nearestOf(p,o.vista):null
}
const nearestOf=(p,L)=>L.reduce((a,b)=>hypot(a.x-p.x,a.z-p.z)<=hypot(b.x-p.x,b.z-p.z)?a:b);
// ------------------------------------------------------------------ the wire: one short row per man, one per rig, one for the mission
const r2=v=>Math.round(v*100)/100,LOOKS=Object.keys(KIND);
const boys4=g=>g.players.slice(0,4),MODE=['fight','fall','drive','come'];
function pack(g){
 const c=g.city,o=[];o.push([97,0,c.n,c.i,['play','fail','won'].indexOf(c.state),r2(c.hold),c.left,r2(c.clock),c.near,r2(c.t),c.kills,gates.reduce((n,q,i)=>n|(q.shut?0:1<<i),0),c.drums.reduce((n,q,i)=>n|(q.gone?1<<i:0),0),c.line&&c.line.until>g.time?c.line.n:0,c.boss?r2(c.boss.p?c.boss.p.hp/c.boss.p.max:c.boss.rig.hp/c.boss.rig.max):-1,r2(c.total),c.heads,c.downs,...boys4(g).map(p=>r2(p.dead?p.help||0:0)),...c.spots.map(q=>r2(q.done?2:q.k)),...c.cases.map(q=>q.gone?0:max(.01,r2(q.hp/q.max))),c.s.do==='clear'?c.waveTotal:0]);
 for(const p of g.players)if(p.crew&&p.crew!=='gunner'&&!p.away&&(!p.dead||g.time-(p.fellAt||0)<1.2))o.push([98,0,p.id,LOOKS.indexOf(p.crew),r2(p.x),r2(p.z),r2(p.y),r2(p.a),r2(p.pitch),r2(p.hp/p.max),p.dead?1:0,p.gear[p.slot],p.stance,r2(p.load>0?1-p.load/p.loadTime:0),r2(p.laser||0),(p.sprint?1:0)|(p.shield?2:0),p.floor||0]);
 for(const r of g.rigs)o.push([95,0,['truck','gunship','drone'].indexOf(r.kind),r2(r.x),r2(r.y),r2(r.z),r2(r.a),r2(r.tur||0),r2(r.pit||0),r2(r.hp/r.max),max(0,MODE.indexOf(r.mode)),r2(r.t)]);
 return o
}
function follow(g,n){const m=MISSIONS[n];gunner(g).crew='gunner';g.city={n,m,i:-1,t:0,total:0,kills:0,heads:0,downs:0,state:'play',spots:[],cases:[],drums:(m.drums||[]).map(d=>{const[x,z]=tidy(d[0],d[1],.5);return{x,z,hp:1,gone:false,box:null}}),line:null,boss:null,left:0,hold:0,clock:0,near:0,lift:gates.map(()=>1),down:30,hit,rocketHit,blast(){},hurt:null,fell(){},wait(){},step(){}};g.city.drums.forEach(stand);const at=startOf(m);for(const p of boys4(g)){p.put=at;Ops.reset(p,true)}}
function unpack(g,rows){
 const c=g.city,seen=new Set(),R=[];if(!c)return;
 for(const a of rows){const f=i=>Number.isFinite(a[i])?a[i]:0;
  if(a[0]===97){if(f(2)!==c.n)continue;const i=clamp(f(3)|0,0,c.m.steps.length-1),s=c.m.steps[i],at=s.at&&Array.isArray(s.at[0])?s.at:s.at?[s.at]:[];
   if(i!==c.i){c.i=i;c.s=s;c.say=s.say;c.spots=s.do==='use'?at.map(q=>{const[x,z]=tidy(q[0],q[1]);return{x,z,k:0,done:false}}):[];const seen_=[];c.m.steps.slice(0,i+1).forEach((q,k)=>{if(q.do==='wreck')for(const u of q.at)seen_.push({x:u[0],z:u[1],hp:1,max:1,gone:k<i})});c.cases=seen_;c.boss=s.do==='boss'?{name:s.name,k:1}:null}
   Object.assign(c,{state:['play','fail','won'][f(4)]||'play',hold:f(5),left:f(6),clock:f(7),near:f(8),t:f(9),kills:f(10),total:f(15),heads:f(16),downs:f(17),why:s.limit&&f(7)<=0?'The doors are locked':'Your crew is down'});boys4(g).forEach((p,k)=>{p.help=f(18+k)});gates.forEach((q,k)=>{const open=!!(f(11)>>k&1);if(q.shut===open){shut(k,!open);if(open)mark(g,'gate',{x:q.x,y:1.4,z:q.z,k,id:0})}});c.drums.forEach((d,k)=>{const gone_=!!(f(12)>>k&1);if(gone_&&!d.gone){d.gone=true;fell_(d)}else if(!gone_&&d.gone){d.gone=false;stand(d)}});
   if(s.do==='clear')c.waveTotal=f(22+c.spots.length+c.cases.length);
   if(f(13)&&f(13)!==c.lineN&&s.talk){c.lineN=f(13);c.line={who:'The Landlord',text:s.talk,until:g.time+6,n:f(13)}}if(c.boss)c.boss.k=f(14);c.spots.forEach((q,k)=>{const v=f(22+k);q.k=min(1,v);q.done=v>=2});c.cases.forEach((q,k)=>{const v=f(22+c.spots.length+k);q.hp=v;q.gone=v<=0})}
  else if(a[0]===98){const p=g.players[f(2)|0],kind=LOOKS[f(3)|0];if(!p||p.id<4||p.id>14||!kind)continue;seen.add(p.id);const K=KIND[kind],w=clamp(f(11)|0,0,9),fresh=p.away||p.crew!==kind||p.dead&&!f(10)||hypot(p.x-f(4),p.z-f(5))>4;if(p.gear[0]!==w){p.gear=[w,7];p.mag=[arms[w].mag,1]}p.slot=0;
   if(p.crew!==kind)p.op={...Ops.CREW[0],name:K.name};
   if(fresh){p.x=f(4);p.z=f(5);p.a=f(7);p.eye=1.58;p.target=null}else if(!f(10))p.target={x:f(4),z:f(5),a:f(7)};Object.assign(p,{crew:kind,look:K.look,big:K.big||1,away:false,y:f(6),floor:f(16),pitch:f(8),hp:f(9),max:1,stance:clamp(f(12)|0,0,2),laser:f(14),sprint:!!(f(15)&1),shield:!!(f(15)&2),inv:0});p.loadTime=1;p.load=f(13)>0?1-f(13):0;if(f(10)){if(!p.dead||fresh){p.dead=1e9;p.fellAt=g.time}p.target=null}else p.dead=0;p.eye+=([1.58,1.02,.5][p.stance]-p.eye)*.35}
  else if(a[0]===95)R.push({kind:['truck','gunship','drone'][f(2)]||'drone',x:f(3),y:f(4),z:f(5),a:f(6),tur:f(7),pit:f(8),hp:f(9),max:1,mode:MODE[f(10)]||'fight',t:f(11),boss:f(2)<2,guard:0,hurt:0})
 }
 for(const p of g.players)if(p.crew&&p.crew!=='gunner'&&!seen.has(p.id)&&!p.away&&!p.dead){p.away=true;p.dead=1e9}
 // Keep a rig's identity across snapshots for interpolation, effects and target tracking.
 const used=new Set();g.rigs=R.map(r=>{
  let best=null,d=6;
  for(const q of g.rigs)if(!used.has(q)&&q.kind===r.kind&&r.t+.2>=q.t){
   const k=hypot(q.x-r.x,q.z-r.z);if(k<d){best=q;d=k}
  }
  if(!best)return r;used.add(best);
  const dt=r.t-best.t;
  if(dt>0){r.vx=(r.x-best.x)/dt;r.vz=(r.z-best.z)/dt}
  r.hurt=r.hp<best.hp-.0001?1:best.hurt;return Object.assign(best,r)
 });
 const T=g.rigs.find(r=>r.kind==='truck'&&(r.mode==='fight'||r.mode==='fall'));if(T&&!c.hull){c.hull=hull(T);boxes.push(c.hull)}else if(!T&&c.hull){const i=boxes.indexOf(c.hull);if(i>=0)boxes.splice(i,1);c.hull=null}
}
return{keepLead,waveText,streetRoute,switchTrail,walkSwitch,atSwitch,square,regroup,MISSIONS,KIND,begin,follow,pack,unpack,goal,boys,up,foes,talk,enter,tidy,vantage,drone}
})();
if(typeof module!=='undefined')module.exports=City;
