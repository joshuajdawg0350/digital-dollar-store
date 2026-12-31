'use strict';
// Rooms for both games. The host runs the whole game: shots, crew, flags, missions. The other phones send controls and draw what comes back.
// Phones link straight to the host where the network allows it. If the site has a room service (/api/rooms), HTTPS carries the same packets
// where it doesn't. A site without one works too: then the host's phone keeps the room itself (meet.js).
// While every phone is linked directly the room stays open, so a friend can walk in with the code in the middle of a game.
const Net=(()=>{
 const ticket=location.hash.match(/^#squad=([a-zA-Z0-9_-]{102})$/)?.[1];
 // started: the service has closed the door and passes the packets on. shut: the service no longer answers, the direct links carry on
 let session=null,serial=0,timer,me=0,codeDraft='',host=false,playing=false,joining=false,started=false,shut=false;
 let peers={},channels={},lastSeen=[0,0,0,0],remote=[],counter={},sent=0,stamp=0,sample=-1,health=0,served=0,seq=0,packet={},previousFire=false,wanted=0,roomStamp='',audioList=[],audioN=0,heard=0;
 let seats=[],owner=0,since={},linkedOnce={},used={},offered='',setup=null,run=0,mine=-1,first=false,born=-1,faults=0,game='city';
 // Deployments can supply short-lived relay access through ICE_SERVERS.
 // Keep the packaged client credential-free. A hosted room service can also relay over HTTPS.
 const ICE=window.ICE_SERVERS||[{urls:['stun:stun.l.google.com:19302','stun:stun.cloudflare.com:3478']}];
 let gap=.05,frameAt=0,due=0,age=0; // the usual time between two pictures of the others, and what is left of this one
 let pumping=0,rerun=0,doorJob=null;
 let service=location.protocol==='file:'?false:null; // does this site have a room service? Found out on the first room
 const now=()=>performance.now(),round=v=>typeof v==='number'?Math.round(v*1000)/1000:v,sleep=ms=>new Promise(r=>setTimeout(r,ms));
 const tapsList=['crouch','prone','jump','smoke','frag','melee','swap','reload','skill'];
 const fields='x y z vy a pitch hp dead inv eye moving walk ads kick flash stance active rev hurt from hit slot load loadTime swap cd melee ability util frag slide slideA slow score kills deaths nt'.split(' ');
 const events=['fire','hit','kill','boom','score','take','drop','heal','hurt','ability','smoke'];
 // what everyone must see and hear, in the order of their numbers. Repeated for half a second, so a lost packet loses nothing.
 const SHAPE={shot:['id','w','x','y','z','a','e','s','q'],flesh:['id','x','y','z','a','h','w'],out:['id','x','y','z','a','f','s'],boom:['x','y','z','k','id'],wave:['id','x','z'],rshot:['id','w','x','y','z','a','e','s','q']},KINDS=Object.keys(SHAPE);
 const fine=v=>typeof v==='number'?Math.round(v*1e4)/1e4:0;let evSeen=0,relay=true; // relay: somebody has no direct channel, so packets are fewer and carry more history
 const boy=k=>Number.isInteger(k)&&k>=0&&k<4,man=(g,k)=>Number.isInteger(k)&&k>=0&&k<g.players.length;
 // A guest's own player. His phone shows his own moves at once and the host confirms them a moment later. Every packet from the host
 // says which of his commands it has already carried out, so an older copy never undoes what he just did.
 const ACK=99,HEAD=96,BOT=94,TIMERS=['load','swap','cd','melee','ability','active','util','frag','slide'],HANDS=[...TIMERS,'slot','stance','mag'],SIDE=['free','duo','crew'];
 let carried=[0,0,0,0],ack=-1,lag=.15,mineN={},mineAt={},trail=[],clock=0,off=[0,0],fix=[0,0];
 const ownReset=()=>{mineN={};mineAt={};trail=[];off=[0,0];fix=[0,0]};
 // Which game this is, who is in it and what they carry. It rides in every packet, so whoever arrives knows what to load.
 // [96, host ready, number of this start, campaign?, sides, mission, captures, difficulty, teams x4, seats x4 (0 in, -1 bot, -2 away), weapons x8, times put on his feet x4, facing x4]
 function head(){
  const s=setup,P=(live||finished)&&match?.epoch===s.epoch?match.players:null;
  return[HEAD,P?1:0,s.epoch,s.mode==='city'?1:0,SIDE.indexOf(s.side),s.level,s.goal,s.diff,...s.teams,...[0,1,2,3].map(i=>P?(P[i].away?-2:P[i].seat<0?-1:0):s.seats[i]),...[0,1,2,3].flatMap(i=>P?P[i].gear:s.gear[i]),...[0,1,2,3].map(i=>P?P[i].born||0:0),...[0,1,2,3].map(i=>P?round(P[i].face||0):0),...[0,1,2,3].map(i=>P?P[i].who:s.who[i])]
 }
 const bots=g=>g.city?City.pack(g):g.players.slice(4).map(o=>[BOT,0,o.id,...[o.x,o.z,o.y,o.a,o.pitch,o.hp,o.dead,o.inv].map(fine),o.gear[o.slot],o.stance,o.sprint?1:0,fine(o.load>0?1-o.load/o.loadTime:0),o.score,o.kills,o.deaths,fine(o.rev),fine(o.eye)]);
 function serialize(g){
  if(!g||g.epoch!==setup.epoch||!live&&!finished)return{s:++seq,time:0,count:0,win:-1,players:[0,1,2,3].map(()=>[...fields.map(()=>0),0,0,'','','',0]),flag:[0,0,-1,0],meds:[],smoke:[],shots:[],fx:[head()],feed:[],audio:[]};
  return {s:++seq,time:round(g.time),count:round(begin),win:g.winner?.id??-1,
   players:g.players.slice(0,4).map(o=>[...fields.map(k=>round(o[k]||0)),o.mag[0],o.mag[1],o.notice,o.killer||'',o.hitHue,o.sprint?1:0,round(o.floor||0),o.ascent?[o.ascent.id,round(o.ascent.t),round(o.ascent.x),round(o.ascent.z)]:null]),
   flag:[round(g.flag.x),round(g.flag.z),g.flag.owner?.id??-1,round(g.flag.delay)],
   meds:g.med.map(m=>round(m.respawn)),smoke:g.smoke.map(o=>[round(o.x),round(o.z),round(o.t),round(o.y||0)]),
   shots:g.rockets.map(r=>[r.kind,r.p.id,...[r.x,r.y,r.z,r.dx,r.dy,r.dz,r.t].map(round)]),
   fx:g.ev.filter(e=>e.n&&g.time-e.at<(relay?1.6:.5)).slice(relay?-96:-40).map(e=>[KINDS.indexOf(e.type),e.n,...SHAPE[e.type].map(k=>fine(e[k]))]).concat([[ACK,0,...carried,...lastSeen.map(t=>round(Math.min(9,(now()-t)/1000)))],head()],bots(g)),
   feed:g.feed.map(e=>[e.t,e.c,round(e.end)]),audio:audioList.slice(-10)}
 }
 const num=(n,a=-100000,b=100000)=>Number.isFinite(n)?Ops.clamp(n,a,b):0;
 // a guest: which game does this packet belong to, and is that the one on my screen?
 function frame(f){
  if(!f||!Number.isFinite(f.s)||!Array.isArray(f.fx))return;const h=f.fx.find(a=>Array.isArray(a)&&a[0]===HEAD);if(!h||h.length<32)return;
  if(f.s>sample)health=now();const n=num(h[2]);
  if(n!==mine){if(!busy&&Visual.ready&&n>mine&&f.s>sample){mine=n;sample=f.s;follow(h)}return}
  if(!live||finished||!match||match.epoch!==n)return;
  if(h[1])applyFrame(match,f,h);else begin=Math.max(begin,1.5) // the host is still loading
 }
 function follow(h){
  playing=true;const seat=h.slice(12,16),gear=[0,1,2,3].map(i=>[num(h[16+2*i],0,9)|0,num(h[17+2*i],0,9)|0]),ids=[me,...[0,1,2,3].filter(i=>i!==me&&seat[i]===0)];
  evSeen=0;first=true;born=-1;ack=-1;lag=.15;clock=0;ownReset();
  startGame({net:{epoch:h[2],mode:h[3]?'city':'red',side:SIDE[h[4]]||'free',level:num(h[5],0,City.MISSIONS.length-1)|0,goal:num(h[6],1,10)||3,diff:num(h[7],0,2)|0,teams:h.slice(8,12).map(v=>num(v,0,3)|0),gear,ids,me,host:false,who:[0,1,2,3].map(i=>h[32+i]===4?4:i),away:seat.map((v,i)=>v===-2&&i!==me),countdown:3}})
 }
 function applyFrame(g,f,h){
  for(let i=0;i<4;i++)Ops.embody(g.players[i],h[32+i]===4?4:i);
  if(f.s<=sample||!Array.isArray(f.players)||f.players.length!==4||!Array.isArray(f.flag)||
   ![f.smoke,f.shots,f.feed,f.audio].every(rows=>Array.isArray(rows)&&rows.every(Array.isArray)))return;
  {const t=now(),d=(t-frameAt)/1000;frameAt=t;if(d<.4)gap+=(Math.max(.02,d)-gap)*(d>gap?.25:.08);due=Math.min(.2,gap*1.12)}
  sample=f.s;{const d=num(f.time)-g.time;g.time+=Math.abs(d)>.35?d:d*.1}begin=num(f.count,0,4);
  for(let i=0;i<4;i++){const o=g.players[i],a=num(h[16+2*i],0,9)|0,b=num(h[17+2*i],0,9)|0;if(g.city)o.away=h[12+i]===-2;o.seat=h[12+i]===0||i===me?Math.max(0,o.seat):-1;if(o.gear[0]!==a||o.gear[1]!==b){o.gear=[a,b];if(i===me)delete mineAt.mag}}
  const m=fields.length,told=f.fx.find(a=>Array.isArray(a)&&a[0]===ACK);let held=0;ack=-1;
  if(told){const k=num(told[2+me],0,1e9),t=trail[k%512];held=num(told[6+me],0,9);if(t&&t[0]===k){ack=k;const d=Ops.clamp((now()-t[1])/1000-held,.02,1.5);lag+=(d-lag)*(d>lag?.4:.04)}}
  g.players.slice(0,4).forEach((o,i)=>{
   let a=f.players[i];if(!Array.isArray(a)||a.length<m)return;
   let vals={};fields.forEach((key,j)=>{vals[key]=num(a[j])});
   let local=me===i,keep=local&&!first&&o.born===num(h[24+i])&&!vals.dead&&!o.dead&&o.deaths===vals.deaths&&!o.away;
   let mag=[num(a[m],0,100),num(a[m+1],0,100)];
   // Only a host can send an ascent. Ignore unknown ladder IDs and old room formats.
   const climb=a[m+7],l=Array.isArray(climb)&&Number.isInteger(climb[0])&&Ops.ladders[climb[0]];
   vals.ascent=l?{id:l.id,t:num(climb[1],0,1),x:num(climb[2],-Ops.place.half,Ops.place.half),z:num(climb[3],-Ops.place.half,Ops.place.half)}:null;
   vals.floor=a.length>m+6?num(a[m+6],0,12):Ops.floorAt(vals.x,vals.z,vals.y);
   let reconcile=false;
   if(keep){
    if(ack>=0){
     // compare with where he stood at that moment, not with where he stands now, and let the difference fade out over the next frames
     const at=trail[ack%512],T=at[2]+held;let n=ack,q=at;for(;;){const c=trail[(n+1)%512];if(!c||c[0]!==n+1||c[2]>T)break;q=c;n++}
     const ex=vals.x-q[3]-off[0],ez=vals.z-q[4]-off[1];
     const missed=Math.abs(vals.y-q[5])>.71||vals.ascent&&vals.ascent.id!==q[6]&&q[6]!==-1;
     if(!missed&&Math.hypot(ex,ez)<2.65){
      fix=o.ascent||vals.ascent?[0,0]:[ex,ez];vals.x=o.x;vals.z=o.z
     }else{reconcile=true;ownReset()}
    }else{
     let dx=vals.x-o.x,dz=vals.z-o.z,d=Math.hypot(dx,dz);
     if(d>=2.65||Math.abs(vals.y-o.y)>1.8&&!o.ascent){reconcile=true;ownReset()}
     else if(o.ascent){vals.x=o.x;vals.z=o.z}
     else if(d<2.65){
      let blend=d<.65?.024:.16,xx=o.x+dx*blend,zz=o.z+dz*blend;
      if(!Ops.blocked(xx,zz,.34,o.y)){vals.x=xx;vals.z=zz}
     }
    }
    for(const k of['a','pitch','ads','kick','flash','rev','walk','moving','eye'])vals[k]=o[k];
    if(!reconcile)for(const k of['y','vy','floor','ascent'])vals[k]=o[k];
    const fresh=k=>mineAt[k]&&(ack>=0&&ack<mineN[k]||now()-mineAt[k]<(ack>=0?lag+.15:.45)*1000),hold=k=>{vals[k]=o[k]};
    for(const k of TIMERS){const d=vals[k]-o[k];if(fresh(k)||d>-.12&&d<lag+.25){hold(k);if(k==='load')hold('loadTime');if(k==='slide')hold('slideA')}}
    if(fresh('slot'))hold('slot');if(fresh('stance'))hold('stance');if(fresh('mag'))mag=o.mag;
   }else if(local)ownReset();
   if(local&&num(h[24+i])!==born){born=num(h[24+i]);vals.a=num(h[28+i],-7,7);vals.pitch=0} // put on his feet somewhere: look the way the host turned him
   const spawn=num(h[24+i]);
   if(!local&&!first&&!o.dead&&!vals.dead&&o.born===spawn&&Ops.dist(o,vals)<3){
    o.target={x:vals.x,y:vals.y,z:vals.z,a:vals.a,pitch:vals.pitch,eye:vals.eye};
    for(const k of['x','y','z','a','pitch','eye'])vals[k]=o[k];
   }else o.target=null;
   o.born=spawn;if(Ops.place.roof&&vals.floor>1.1)o.lowDeck=true;
   Object.assign(o,vals);o.slot=o.slot===1?1:0;o.sprint=!!a[m+5];o.stance=num(o.stance,0,2)|0;
   o.mag=mag;o.notice=String(a[m+2]||'').slice(0,64);o.killer=String(a[m+3]||'').slice(0,32);o.hitHue=String(a[m+4]||'');
  });
  const rows=f.fx.filter(a=>Array.isArray(a)&&a.length<64);if(g.city)City.unpack(g,rows);else for(const a of rows)if(a[0]===BOT&&g.players[a[2]]&&a[2]>3){
   const o=g.players[a[2]],w=num(a[11],0,9)|0,v={x:num(a[3]),z:num(a[4]),a:num(a[6])},dead=num(a[9]);if(o.gear[0]!==w){o.gear=[w,7];o.mag=[arms[w].mag,1]}o.slot=0;
   if(!first&&!dead&&!o.dead&&Ops.dist(o,v)<3)o.target=v;else{Object.assign(o,v);o.target=null}
   Object.assign(o,{y:num(a[5]),pitch:num(a[7]),hp:num(a[8]),dead,inv:num(a[10]),stance:num(a[12],0,2)|0,sprint:!!a[13],load:a[14]>0?1-num(a[14]):0,loadTime:1,score:num(a[15]),kills:num(a[16]),deaths:num(a[17]),rev:num(a[18]),eye:num(a[19])})}
  age=0;{const at=num(f.time);for(const o of g.players){const t=o.target,q=o.past;if(!t){o.past=null;continue}
   const d=q?at-q.at:0;if(d>.012&&d<.5){t.vx=(t.x-q.x)/d;t.vz=(t.z-q.z)/d;const v=Math.hypot(t.vx,t.vz);if(v>9.5)t.vx=t.vz=0}else if(q&&d<=.012){t.vx=q.vx;t.vz=q.vz}
   o.past={x:t.x,z:t.z,at,vx:t.vx||0,vz:t.vz||0}}}
  let [x,z,own,delay]=f.flag;Object.assign(g.flag,{x:num(x),z:num(z),owner:g.players[own]||null,delay:num(delay)});
  g.med.forEach((m,i)=>m.respawn=num(f.meds?.[i]));
  g.smoke=f.smoke.slice(-8).map(([x,z,t,y])=>({x:num(x),z:num(z),t:num(t),y:num(y,0,12)}));
  // a rocket or grenade keeps its identity from packet to packet, so its spin, smoke and motor carry on
  const old=g.rockets;g.rockets=f.shots.slice(-12).map(([kind,id,x,y,z,dx,dy,dz,t])=>{
   const p=g.players[id]||g.players[0],v={kind:kind==='rocket'?'rocket':kind==='frag'?'frag':'smoke',p,x:num(x),y:num(y),z:num(z),dx:num(dx),dy:num(dy),dz:num(dz),t:num(t,0,5)};if(p.id===me)v.host=true;
   if(p.id===me&&v.kind!=='rocket'){const i=old.findIndex(r=>r.mine&&r.kind===v.kind);if(i>=0){const r=old.splice(i,1)[0];r.seen=true;return r}}
   const i=old.findIndex(r=>r.kind===v.kind&&r.p===p&&Math.hypot(r.x-v.x,r.y-v.y,r.z-v.z)<4.5);if(i>=0)return Object.assign(old.splice(i,1)[0],v);
   if(v.kind!=='rocket'&&p.id!==me)Crew.threw(p.id,v.kind);return v});
  for(const r of old)if(r.mine&&!r.seen&&now()-r.mine<(lag+.6)*1000)g.rockets.push(r); // the host hasn't thrown it yet
  const E=f.fx.filter(a=>Array.isArray(a)&&KINDS[a[0]]&&num(a[1])>evSeen).slice(-100);
  if(first)evSeen=E.reduce((n,a)=>Math.max(n,num(a[1])),0);else for(const a of E){
   const type=KINDS[a[0]],n=num(a[1]);if(n<=evSeen)continue;evSeen=n;const o={};SHAPE[type].forEach((k,j)=>o[k]=num(a[j+2]));const gun=type==='shot'||type==='rshot';
   if(type!=='boom'&&!man(g,o.id)||gun&&!arms[o.w])continue;if(o.id===me&&(type==='shot'||type==='wave'))continue; // you already saw your own
   if(gun&&o.w!==9)Ops.launch(g,g.players[o.id],arms[o.w],o.x,o.y,o.z,o.a,o.e,o.s,num(o.q,0,.5));Ops.event(g,type,o)}
  g.feed=f.feed.slice(-4).map(([t,c,end])=>({t:String(t).slice(0,55),c:/^#[0-9a-fA-F]{3,6}$/.test(c)?c:'#fff',end}));
  for(let [n,k,id,w,x,z] of f.audio){
   if(n>heard){heard=n;if(!first&&!(id===me&&['fire','ability'].includes(k)))Sound.signal(k,g.players[id]||{x,z},arms[w]||arms[0])}
  }
  first=false;if(man(g,f.win))g.winner=g.players[f.win]
 }
 function audio(k,p,w){
  if(!events.includes(k))return;
  audioList.push([++audioN,k,p.id??-1,w?.i??-1,round(p.x||0),round(p.z||0)]);if(audioList.length>16)audioList.shift()
 }
 // ------------------------------------------------------------------ the host's side: who is here
 const company=()=>!host||[0,1,2,3].some(i=>i!==me&&remote[i]&&now()-lastSeen[i]<17000);
 function ingest(id,cmd){
  if(!cmd||!boy(id)||id===me||!Number.isFinite(cmd.n))return;const was=remote[id];
  if(was&&cmd.n<=was.seq){if(now()-lastSeen[id]<=2500||!(cmd.n+300<was.seq||cmd.n<30))return;remote[id]=null} // he came back with a fresh page
  const alone=!company();lastSeen[id]=now();
  if(match&&setup&&match.epoch===setup.epoch){const P=match.players,as=cmd.w===4&&!P.some(o=>o.id<4&&o.id!==id&&o.who===4)?4:id;if(P[id].who!==as){const p=Ops.embody(P[id],as);if(match.city){p.gear=kit(as,gearOf(id));p.mag=p.gear.map(i=>arms[i].mag);setup.gear[id]=p.gear.slice()}}setup.who[id]=as} // one Chris to a room
  let prev=remote[id]||{counters:cmd.e||[],b:cmd.b,once:{}};
  let once=prev.once;
  for(let i=0;i<tapsList.length;i++)if(num(cmd.e?.[i])>(prev.counters[i]||0))once[tapsList[i]]=true;
  if(num(cmd.b)>(prev.b||0)){once.fire=true;once.autoTarget=num(cmd.bt,0,64)|0}
  remote[id]={seq:cmd.n,counters:cmd.e||[],b:cmd.b,once,
   angle:num(cmd.a,-Math.PI*2,Math.PI*2),pitch:num(cmd.p,-1.38,1.25),
   hold:{moveX:num(cmd.x,-1,1),moveZ:num(cmd.z,-1,1),aim:!!cmd.m,fire:!!cmd.f,autoTarget:num(cmd.at,0,64)|0,run:!!cmd.r,assist:num(cmd.h,0,2)}};
  if(alone&&live&&paused){lastTime=now();cancelAnimationFrame(raf);raf=requestAnimationFrame(loop);if(menuPage==='pause')pauseMenu()} // no more stopping the clock
 }
 const gearOf=id=>{const a=seats.find(s=>s.op===id)?.gear;return Array.isArray(a)&&arms[a[0]]&&arms[a[1]]&&a[0]!==a[1]?[a[0],a[1]]:config.gear[id].slice()};
 function walkIn(g,p){
  let k=g.humans.indexOf(p);if(k<0)k=g.humans.length;
  if(g.city)return dropIn(p,k,kit(p.who,gearOf(p.id)));
  p.seat=k;g.humans[k]=p;p.botPath=[];p.foe=null;Ops.say(g,p.op.name+' is in',p.op.color)
 }
 function walkOut(g,p){
  if(g.city?p.away:p.seat<0)return;if(g.city)p.away=true;else{p.botPath=[];p.retarget=0;p.foe=null}
  p.ascent=null;p.seat=-1;Ops.say(g,p.op.name+(g.city?' left':' switched to bot'),p.op.color)
 }
 function tick(g,dt,local){
  if(host){
   const cmd=[];locals.forEach((p,i)=>{cmd[p.seat]=local[i]});
   for(let id=0;id<4;id++){
    const p=g.players[id],d=remote[id],age=now()-lastSeen[id];if(id===me||locals.includes(p))continue;
    if(age>17000){walkOut(g,p);continue}if(!d)continue;
    if(age<1000&&(p.seat<0||p.away))walkIn(g,p);if(p.seat<0||p.away)continue;
    if(age<800){
     p.a=d.angle;p.pitch=d.pitch;cmd[p.seat]=Object.assign({},d.hold,d.once);d.once={};carried[id]=d.seq
    }else cmd[p.seat]={}
   }
   Ops.step(g,dt,cmd);
   if(now()-stamp>=42){stamp=now();if(seats.some(s=>s.op!==me&&linked(s.op)))send(serialize(g))}
  }else{
   local=local[0];
   let p=g.players[me];
   tapsList.forEach(k=>{if(local[k])counter[k]=(counter[k]||0)+1});
   if(local.fire&&!previousFire){counter.b=(counter.b||0)+1;counter.bt=local.autoTarget||0}
   previousFire=local.fire;
   packet={n:++sent,a:round(p.a),p:round(p.pitch),x:round(local.moveX||0),z:round(local.moveZ||0),h:local.assist,
    m:local.aim?1:0,f:local.fire?1:0,at:local.autoTarget||0,bt:counter.bt||0,...(config.order[0]===4?{w:4}:{}),r:local.run?1:0,b:counter.b||0,e:tapsList.map(k=>counter[k]||0)};
   if(now()-stamp>=34){stamp=now();send(packet)}
   const was=HANDS.map(k=>k==='mag'?p.mag[0]*1000+p.mag[1]:p[k]),alive=!p.dead;
   Ops.step(g,dt,[local]);clock+=dt;
   if(alive&&!p.dead){
    HANDS.forEach((k,i)=>{const v=k==='mag'?p.mag[0]*1000+p.mag[1]:p[k],due=i<TIMERS.length?Math.max(0,was[i]-dt):was[i];if(Math.abs(v-due)>1e-6){mineN[k]=sent;mineAt[k]=now()}});
    for(const r of g.rockets)if(r.p===p&&r.kind!=='rocket'&&!r.mine&&!r.host)r.mine=now();
    const far=Math.hypot(fix[0],fix[1]),q=Math.min(1-Math.exp(-dt*5),far>1.3?1:2.2*dt/(far||1)); // a gentle drift, never a jerk
    for(const[i,k]of[[0,'x'],[1,'z']]){const d=fix[i]*q;if(d&&!p.ascent&&!Ops.blocked(i?p.x:p.x+d,i?p.z+d:p.z,.34,p.y)){p[k]+=d;off[i]+=d;fix[i]-=d}}
    trail[sent%512]=[sent,now(),clock,p.x-off[0],p.z-off[1],p.y,p.ascent?.id??-1];
   }
   // The others run on at the speed they had, and the difference to the next picture fades out: no surging and stalling between packets
   const even=due>dt?dt/due:1,reach=gap*1.4,run=age<reach?dt:0,on=Math.min(age+=dt,reach),soft=1-Math.exp(-dt*8);due=Math.max(0,due-dt);
   for(let o of g.players)if(o.target){
    const t=o.target,vx=t.vx||0,vz=t.vz||0;let x=o.x+vx*run,z=o.z+vz*run;x+=(t.x+vx*on-x)*soft;z+=(t.z+vz*on-z)*soft;
    if((vx||vz)&&Ops.blocked(x,z,.25,o.y)&&!Ops.blocked(o.x,o.z,.25,o.y)){x=o.x+(t.x-o.x)*soft;z=o.z+(t.z-o.z)*soft}
    o.x=x;o.z=z;o.a+=Ops.wrap(t.a-o.a)*even;
    if(t.y!=null){o.y+=(t.y-o.y)*even;o.pitch+=(t.pitch-o.pitch)*even;o.eye+=(t.eye-o.eye)*even}
   }
  }
 }
 // ------------------------------------------------------------------ the room service, and the direct links
 async function call(act,extra={},id=session,access){
  if(!id)throw Error('Room closed.');
  if(id.meet)return Meet.call(act,{...id,...extra});
  const first=act==='create'||act==='join',body={...id,act,...extra},self=()=>act==='create'?Meet.create(body,linked,access):Meet.join(body,m=>{if(!linked(owner))return false;try{channels[owner].send(JSON.stringify(m));return true}catch{return false}},()=>lost('The host closed the room.'),access);
  if(first&&(access||service===false))return self();
  let ctrl=new AbortController(),idTimer=setTimeout(()=>ctrl.abort(),6500),r=null,result=null;
  try{
   r=await fetch('/api/rooms',{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify(body),signal:ctrl.signal});
   result=await r.json().catch(()=>null)
  }catch{}finally{clearTimeout(idTimer)}
  if(r&&result&&typeof result==='object'&&(r.ok||result.error)){
   service=true;if(!r.ok){let e=Error(result.error);e.status=r.status;throw e}
   return result
  }
  if(first&&!service){service=false;return self()}
  throw Error('Connection interrupted. Check your network and try again.')
 }
 function send(v){
  let str;for(let c of Object.values(channels))if(c?.readyState==='open'&&c.bufferedAmount<26000){
   try{c.send(str??=JSON.stringify(v))}catch{}
  }
 }
 const linked=id=>channels[id]?.readyState==='open';
 function unlink(id,gone){ // gone: he left the room. Otherwise only the link broke, and a new one may come
  const pc=peers[id],c=channels[id];delete peers[id];delete channels[id];since[id]=0;if(c)c.onclose=c.onmessage=null;if(pc){pc.ondatachannel=pc.onconnectionstatechange=null;pc.close()}
  if(!host){offered='';return}
  lastSeen[id]=gone?-1e6:Math.min(lastSeen[id],now()-13500);
  if(gone){remote[id]=null;linkedOnce[id]=false;used[id]='';if(match&&live&&playing)walkOut(match,match.players[id])}
 }
 function attach(id,dc,stamp){
  channels[id]=dc;
  dc.onmessage=e=>{
   if(stamp!==serial||channels[id]!==dc||typeof e.data!=='string'||e.data.length>28000)return;
   try{
    let obj=JSON.parse(e.data);if(!obj||typeof obj!=='object')return;if(obj.ask){if(host&&session?.meet)dc.send(JSON.stringify({re:obj.ask,...Meet.reply(obj.b)}));return}if(obj.re){if(!host&&id===owner&&session?.meet)Meet.settle(obj);return}
    if(host)ingest(id,obj);else frame(obj)
   }catch(x){if(!faults++)console.warn('packet',x)}
  };
  dc.onclose=()=>{if(stamp===serial&&channels[id]===dc){unlink(id);if(!host&&session){clearTimeout(timer);timer=setTimeout(()=>pump(stamp),60)}}}
 }
 function waitIce(pc){
  return new Promise(resolve=>{
   if(pc.iceGatheringState==='complete')return resolve();
   const done=()=>{clearTimeout(t);pc.onicegatheringstatechange=null;resolve()},t=setTimeout(done,session?.meet?3000:1800);
   pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete')done()}
  })
 }
 async function link(id,sdp){
  if(!window.RTCPeerConnection||id===me||!boy(id))return;
  const stamp=serial;let pc=peers[id];
  try{
   if(pc&&!host&&sdp&&sdp!==offered){unlink(id);pc=null} // the host offers a new link
   if(pc){
    if(host&&sdp&&sdp!==used[id]&&pc.signalingState==='have-local-offer'){used[id]=sdp;await pc.setRemoteDescription({type:'answer',sdp})}
    return
   }
   if(!host&&(!sdp||sdp===offered))return;
   pc=peers[id]=new RTCPeerConnection({iceServers:ICE});
   let down=0;pc.onconnectionstatechange=()=>{clearTimeout(down);const lose=()=>{if(stamp===serial&&peers[id]===pc)unlink(id)};if(pc.connectionState==='failed')lose();else if(pc.connectionState==='disconnected')down=setTimeout(lose,3500)};
   if(host){
    attach(id,pc.createDataChannel('frames',{ordered:false,maxRetransmits:0}),stamp);
    await pc.setLocalDescription(await pc.createOffer())
   }else{
    offered=sdp;pc.ondatachannel=e=>{if(serial===stamp&&peers[id]===pc)attach(id,e.channel,stamp)};
    await pc.setRemoteDescription({type:'offer',sdp});await pc.setLocalDescription(await pc.createAnswer())
   }
   await waitIce(pc);
   if(serial===stamp&&peers[id]===pc)await call(host?'offer':'answer',{target:id,sdp:pc.localDescription.sdp})
  }catch{if(stamp===serial&&peers[id]===pc)unlink(id)}
 }
 // Somebody has no direct path: from here the service passes every packet on, and it may let nobody new in after that
 function door(){
  if(started||session?.meet)return;const id=serial;if(doorJob?.id===id)return doorJob.job;
  const job=call('start').then(()=>{if(id!==serial)return;started=true;relay=true;clearTimeout(timer);timer=setTimeout(()=>pump(id),8)})
   .finally(()=>{if(doorJob?.id===id)doorJob=null});
  doorJob={id,job};return job
 }
 const missing=()=>seats.filter(s=>s.op!==me&&!linked(s.op));
 function keep(r){ // the host looks after the people in the room
  const here=new Set(r.seats.map(s=>s.op));for(const i of[0,1,2,3])if(i!==me&&(peers[i]||remote[i])&&!here.has(i)&&!(linked(i)&&now()-lastSeen[i]<3000))unlink(i,true);
  let late=false;for(const s of r.seats){const i=s.op;if(i===me||!boy(i))continue;link(i,s.answer);if(linked(i)){since[i]=0;linkedOnce[i]=true}else{since[i]||=now();if(now()-since[i]>(linkedOnce[i]?9000:4200))late=true}}
  relay=false;if(!late)return;if(!session.meet){if(playing)door().catch(()=>{})}else message(missing().map(s=>actors[s.op].name).join(' and ')+' can’t be reached yet. It helps when all phones are on the same Wi-Fi.')
 }
 // One beat of the room: look who is there while the door is open, carry packets once it is closed
 async function pump(id){
  if(id!==serial||!session)return;
  if(pumping===id){rerun=id;return}
  pumping=id;clearTimeout(timer);
  try{await pumpBeat(id)}finally{
   if(pumping===id)pumping=0;
   if(rerun===id){rerun=0;if(id===serial&&session){clearTimeout(timer);timer=setTimeout(()=>pump(id),8)}}
  }
 }
 async function pumpBeat(id){
  const t0=now();let wait=825;
  try{
   if(shut)wait=1000;
   else if(!started){
    const r=await call('lobby');if(id!==serial||!session)return;served=now();seats=r.seats;owner=r.owner;
    if(host)keep(r);else{if(!seats.some(s=>s.op===me))throw Object.assign(Error('Your seat was released. Join again with the code.'),{status:410});link(owner,seats.find(o=>o.op===me)?.offer)}
    if(r.phase===2)return lost('The room is closed.');if(r.phase===1)started=true;lobbyUI();wait=started?8:wanted?260:playing?1300:825
   }else if(host&&!setup)wait=100;
   else if(host){
    const r=await call('host',{state:serialize(match),signals:!match||match.time<12}),G=r.seats||[];if(id!==serial||!session)return;served=now();
    for(const s of G){if(s.answer)link(s.op,s.answer);ingest(s.op,s.cmd)}
    if(G.length)seats=seats.filter(s=>s.op===me||G.some(q=>q.op===s.op));lobbyUI();
    relay=!seats.every(s=>s.op===me||linked(s.op)&&(now()-lastSeen[s.op]<650||!live));wait=!live?500:relay?85:1350
   }else{
    const r=await call('input',{cmd:packet});if(id!==serial||!session)return;served=now();if(r.state)frame(r.state);
    relay=!(linked(owner)&&now()-health<650);wait=!live?400:relay?72:1350
   }
  }catch(e){
   if(id!==serial||!session)return;
   if(e.status===410){if(playing&&(host?company():linked(owner)))shut=true;else return lost(e.message)} // the game goes on over the direct links
   else if(now()-served>25000&&!(playing&&(host||linked(owner))))return lost(e.message);
   else message(e.message);
   wait=started?420:1600
  }
  if(!host&&playing&&!busy&&now()-health>(shut&&!linked(owner)?6000:24500))return lost('The host is gone.');
  if(id===serial&&session){clearTimeout(timer);timer=setTimeout(()=>pump(id),Math.max(8,wait-(now()-t0)))}
 }
 setInterval(()=>{if(host&&session&&playing&&setup&&(!live||paused&&!company()))send(serialize(match))},400); // loading, or reading the result: the others still hear from the host
 // ------------------------------------------------------------------ starting a game for everyone in the room
 async function launch(mode,level=0,step=0){
  if(!session||!host||busy||wanted)return;const id=serial;game=mode;
  if(!started&&!shut&&missing().length){
   wanted=now();message('Linking the phones…');clearTimeout(timer);pump(id);while(id===serial&&missing().length&&!started&&now()-wanted<(!window.RTCPeerConnection?0:session.meet?9000:3400))await sleep(120);
   wanted=0;if(id!==serial)return;if(missing().length&&!started&&!session.meet)try{await door()}catch(e){message(e.message);return}
  }
  const city=mode==='city',ids=[me,...seats.map(s=>s.op).filter(i=>i!==me&&boy(i)&&(!session.meet||linked(i)))],side=city?'crew':config.side;
  setup={epoch:++run,who:[0,1,2,3].map(i=>i===me&&config.order[0]===4?4:i),mode,side,level,goal:config.goal,diff:city?config.tough:config.diff,teams:city?[0,0,0,0]:[0,1,2,3].map(i=>i===me||i===slotOf(partner())?0:1),seats:[0,1,2,3].map(i=>ids.includes(i)?0:city?-2:-1),gear:[0,1,2,3].map(i=>{const mine=i===me?config.order[0]:i,a=i===me?config.gear[mine].slice():gearOf(i);return city?kit(mine,a):a})};
  playing=true;ids.forEach(i=>lastSeen[i]=now());send(serialize(null)); // the others start loading now
  await startGame({step,net:{...setup,ids,me,host:true,countdown:ids.length>1?4:2.65}});if(id===serial)ids.forEach(i=>lastSeen[i]=Math.max(lastSeen[i],now()-2000))
 }
 async function openHere(){ // a room for the mission that is running
  if(session||joining||!match?.city)return;const g=match;if(!await join(true,true)||match!==g)return;
  setup={epoch:++run,who:g.players.slice(0,4).map(p=>p.who),mode:'city',side:'crew',level:g.city.n,goal:config.goal,diff:g.diff,teams:[0,0,0,0],seats:[0,0,0,0],gear:g.players.slice(0,4).map(p=>p.gear.slice())};g.epoch=setup.epoch;playing=true;if(menuPage==='pause')pauseMenu()
 }
 function message(str){
  if($('roomStatus'))$('roomStatus').textContent=str
 }
 const pick=()=>[['city','Hustle City Ops 2'],['red','RED OPS']].map(([k,t])=>btn('roomgame',t,`data-val="${k}" aria-pressed="${game===k}"`,'choice '+(game===k?'sel':''))).join('');
 function open(){
  const pw=ticket&&$('familyPassword')?.value||'';
  show('network',ticket?'Family room':'Play together',`<div class="foot modeLinks">${btn('deploy','Solo Mission','','alt')}${btn('coop','Split screen · 2–4','','alt')}</div>
  <h3>Play on separate phones</h3><div class="netOptions">${actors.map((a,i)=>btn('picknet',`<i class="portrait" aria-hidden="true" style="${face(i)}"></i>`+a.name,'data-n="'+i+'"','choice '+(config.order[0]===i?'sel':''))).join('')}</div>
  ${ticket?`<div class="rows"><label for="familyPassword">Room password</label><input id="familyPassword" type="password" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="96" placeholder="Shared password"></div>
  <p>One player opens the room and keeps this page open. Everyone else picks a different player and joins with the same password.</p>
  <div class="rows"><label>Host game</label>${pick()}</div>
  <p class="problem" id="roomStatus" aria-live="polite"></p>
  <div class="foot">${btn('create','Open room','','alt')}${btn('join','Join room','','hot')}</div>`:`  <div class="rows"><label for="roomCode">Join a friend</label><input id="roomCode" type="text" maxlength="7" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="Room code">${btn('join','Join room','','alt')}</div>
  <div class="rows"><label>Or be the host</label>${pick()}</div>
  <p>${game!=='red'?'Up to four phones, one team against the Repo Crew. Friends can walk in at any time, even in the middle of a mission.':'The flag game on up to four phones: against each other, in pairs, or all on one side. Bots fill the empty places.'}</p>
  <p class="problem" id="roomStatus" aria-live="polite"></p>
  ${footer('create','Open a room')}`}`);
  if(ticket){$('familyPassword').value=pw;return}
  $('roomCode').value=codeDraft
 }
 function lobbyUI(force){
  if(!session||menuPage!=='room'&&!force)return;const n=seats.length,city=game!=='red',s=[seats.map(o=>o.op),owner,game,config.side,config.mate,config.goal,config.level,config.tough,config.diff,started,playing,host].join();if(roomStamp===s&&menuPage==='room'&&!force)return;
  roomStamp=s;const m=City.MISSIONS[config.level],told=$('roomStatus')?.textContent||'';
  show('room',host?'Your room':'You’re in',`<div class="code">${session.code}</div>
  <div class="rows">${(ticket?'':btn('copy','Copy code'))+(location.protocol==='file:'?'':btn('invite','Copy invite link'))}</div>
  <table class="standing">${actors.slice(0,4).map((a,i)=>i===me&&config.order[0]===4?actors[4]:a).map((a,i)=>`<tr><td style="color:${a.color}">${a.name}</td><td>${seats.some(o=>o.op===i)||i===me?((i===me?'You':'Here')+(i===owner?', host':'')):'Open'}</td></tr>`).join('')}</table>`+
  (host?`<div class="tabs">${pick()}</div>`+
   (city?`<div class="rows">${btn('campaign','Mission '+(config.level+1)+', '+m.name)}</div>`+options('tough','Difficulty',TOUGH,[0,1,2])+`<p>${n<2?'You can start alone. ':''}Friends can still join while you play.</p>`:sideRows()+options('goal','Captures to win',[1,3,5,10])+options('diff','Bots',BOTS,[0,1,2])+`<p>${n<2?'Wait for your friends, or start and let bots play until they come.':'Bots fill the places nobody takes.'}</p>`)+
   '<p>Keep this page open: it runs the game for everyone.</p>':`<p>${playing?'Joining the game…':'Waiting for the host to start.'}</p>`)+
  `<p id="roomStatus" class="problem" aria-live="polite">${menuPage==='room'?told.replace(/[<&]/g,''):''}</p>
  <div class="foot">${playing&&match?btn('close','Back','','alt'):btn('close',host?'Close room':'Leave room','','alt')}${host?btn('go','Start','','hot'):''}</div>`)
 }
 async function join(create,here){
  if(joining)return false;
  let code=here||ticket?'':$('roomCode').value.trim().toUpperCase();codeDraft=code;
  if(!ticket&&!create&&!/^[A-Z2-9]{7}$/.test(code)){message('A room code has seven letters and numbers.');return false}
  joining=true;let id=++serial;me=slotOf(config.order[0]);host=create;
  message(create?'Opening room…':'Joining room…');
  try{
   if(ticket&&here)throw Error('Open the family room before launching the mission.');
   const access=ticket?await Meet.unlock(ticket,$('familyPassword').value):null;
   if(id!==serial||(!here&&menuPage!=='network'))return false;
   let data=await call(create?'create':'join',{code,op:me,goal:config.goal,diff:config.diff,gear:config.gear[config.order[0]]},{},access).catch(async e=>{ // Chris has no place of his own: he takes the first that is free
    if(create||config.order[0]!==4||!/operator|taken|seat/i.test(e.message))throw e;
    for(const k of[0,1,2,3])if(k!==me)try{const r=await call('join',{code,op:k,goal:config.goal,diff:config.diff,gear:config.gear[4]},{},access);me=k;return r}catch(q){if(!/operator|taken|seat/i.test(q.message))throw q}
    throw e});
   let creds={...data,op:me};
   if(id!==serial||(here?!live:menuPage!=='network')){if(creds.meet){if(id===serial)Meet.quit(creds)}else call('leave',{},creds).catch(()=>{});return false}
   session=creds;health=served=now();codeDraft='';roomStamp='';config.count=1;
   started=shut=playing=false;peers={};channels={};remote=[];lastSeen=[0,0,0,0];since={};linkedOnce={};used={};offered='';seats=[{op:me,gear:config.gear[config.order[0]]}];owner=create?me:-1;setup=null;mine=-1;sample=-1;seq=sent=stamp=0;counter={};packet={};previousFire=false;carried=[0,0,0,0];audioList=[];heard=0;relay=true;wanted=0;
   pump(id);if(!here)lobbyUI(true);return true
  }catch(e){if(id===serial)message(e.message);return false}
  finally{if(id===serial)joining=false}
 }
 function won(g){if(host)send(serialize(g))}
 function leaveRoom(){
  ++serial;clearTimeout(timer);
  if(session?.meet)Meet.quit(session);else if(session)call('leave').catch(()=>{});else if(joining)Meet.close();
  session=null;playing=false;joining=false;started=shut=false;wanted=0;setup=null;seats=[];
  for(let i of[0,1,2,3]){const pc=peers[i],c=channels[i];if(c)c.onclose=c.onmessage=null;pc?.close()}peers={};channels={};remote=[]
 }
 async function lost(reason){
  const inside=playing;leaveRoom();while(busy)await sleep(80);if(inside&&match)await leave();else hide();
  show('notice','Room closed','<p id="roomStatus"></p>'+footer());message(reason)
 }
 window.addEventListener('pagehide',e=>{if(session?.meet&&!e.persisted)Meet.quit(session);else if(session&&!e.persisted)try{navigator.sendBeacon('/api/rooms',new Blob([JSON.stringify({...session,act:'leave'})],{type:'application/json'}))}catch{}});
 document.addEventListener('click',async e=>{
  let b=e.target.closest('[data-action]');if(!b||b.disabled)return;
  let a=b.dataset.action;
  if(a==='network'){if(session)lobbyUI(true);else open()}
  if(a==='makeroom'){game=menuPage==='red'?'red':'city';open()}
  if(a==='roompage')lobbyUI(true);
  if(a==='roomgame'){const t=$('roomCode');if(t)codeDraft=t.value;game=b.dataset.val==='red'?'red':'city';menuPage==='room'?lobbyUI(true):open()}
  if(a==='picknet'&&!joining){codeDraft=$('roomCode')?.value||'';choose(0,+b.dataset.n);open()}
  if(a==='create'||a==='join')join(a==='create');
  if(a==='go')launch(game,config.level);
  if(a==='roomhere'){b.disabled=true;await openHere();b.disabled=false}
  if((a==='copy'||a==='invite')&&session){
   let str=a==='copy'?session.code:location.origin+location.pathname+(ticket?'#squad='+ticket:'#room='+session.code);
   try{await navigator.clipboard.writeText(str);message(a==='copy'?'Code copied.':'Invite link copied.')}catch{message(str)}
  }
 });
 let hash=location.hash.match(/^#room=([A-Z2-9]{7})$/);
 if(ticket)open();
 if(hash){codeDraft=hash[1];history.replaceState(null,'',location.pathname);open()}
 return {get playing(){return playing},get host(){return host},get hosting(){return!!session&&host},get code(){return session?session.code:''},get closed(){return started||shut},get company(){return company()},audio,tick,leave:leaveRoom,won,launch,page:()=>lobbyUI(true)}
})();
