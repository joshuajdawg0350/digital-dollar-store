'use strict';
// Five phones, one fight. One player opens a squad and gets a code; the others type it and drop in, even mid-fight.
// Every device moves its own fighter. One of them, the lead, also runs the aliens and any squad mate nobody has taken. If the lead leaves, the next one takes over.
// Everything sent is the whole current state or a running total, so a lost packet loses nothing. Whatever comes in is only ever read as numbers.
const Net=(()=>{
const {add,sub,mul,mad,nrm,dist,mix}=V3,AZ='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',VER=1,KIND=['skitter','warden','drifter','breaker'];
const c2=v=>Math.round((v||0)*100),num=(v,a=-1e5,b=1e5)=>typeof v==='number'&&isFinite(v)?clamp(v,a,b):0,oi=k=>ORDER.indexOf(k),now=()=>performance.now(),arr=v=>Array.isArray(v)?v:[],obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{},wait=ms=>new Promise(r=>setTimeout(r,ms));
let api=null,room=null,busy=false,msg='',code='',draft='',t0=0,term=0,mine='',P=new Map(),host=true,lonely=0,run=0,followed=-1,seq=0,beat=0,following=false,L=null,lead=null,gone=new Map(),lastScan=0,why=0,serial=0;
const WHY=['The whole squad is down.','You ran out of time.'];
const blank=()=>({h:{},up:{},ab:0,sh:0,nd:[],nn:0,dm:{},he:{},rg:[],rn:0,dd:[],dn:0});
const fails='Playing with friends needs an internet connection and an up to date browser. This screen could not connect.';
// ---------------------------------------------------------------- coming in and going out
const link=async()=>api||(api=Meet.able()?Meet:null);let fam=false;
async function family(ticket,pw,open){if(busy||room)return false;busy=true;msg='Connecting…';let a;try{if(!await link())throw Error(fails);a=await Meet.unlock(ticket,pw)}catch(e){msg=e.message;busy=false;return false}busy=false;return enter('Family',open,a)}
const make=()=>{const b=new Uint8Array(7);crypto.getRandomValues(b);return Array.from(b,v=>AZ[v%32]).join('')};
async function enter(c,open,access){if(busy||room)return false;busy=true;const id=++serial;msg='Connecting…';try{const a=await link();if(id!==serial)return false;if(!a){msg=fails;return false}
  const r=await a.join(access||await a.derive(c));if(id!==serial){r.leave().catch(()=>{});return false}
  room=r;code=c;fam=!!access;L=blank();P=new Map();t0=Date.now()+Math.random();term=open?1:0;host=!!open;lead=null;lonely=0;run=0;followed=-1;seq=0;gone.clear();mine='';publish();
  const s=now(),limit=open?2500:13000;while(now()-s<limit){await wait(80);if(id!==serial)return false;scan();if(!open&&lead)break;if(open&&awake().length){if(fam)break;leave();busy=false;return enter(make(),true)}}
  // the others may still be linking up with this device: know how many there are before sitting down
  if(awake().length)for(const s2=now();now()-s2<4000&&room.crowd>awake().length;){await wait(80);if(id!==serial)return false;scan()}
  if(!open&&!lead){leave();msg=access?'No one answered. Ask one player to open the family room first.':'No squad is open under '+c+'. Check the code with whoever started it.';return false}
  if(max(awake().length,room.crowd)>=5){leave();msg='That squad already has all five.';return false}
  seat();msg='';draft='';return true}catch(e){if(id===serial){leave();msg=e&&(e.code==='not_permitted'||e.code==='not_granted'||e.code==='revoked')?fails:'That did not connect. Check your network and try again.'}return false}finally{if(id===serial)busy=false}}
function leave(){const r=room;serial++;room=null;busy=false;code='';host=true;lead=null;term=0;P=new Map();following=false;if(G.mates)for(const m of G.mates)m.net=null;if(r)r.leave().catch(()=>{})}
const start=()=>enter(make(),true),join=c=>enter(c,false);
function type(ch){if(busy||room)return;if(ch==='<'){draft=draft.slice(0,-1);return}if(draft.length<7&&AZ.includes(ch)){draft+=ch;msg='';if(draft.length===7){const c=draft;join(c).then(ok=>{if(!ok)draft='';else if(G.state!=='play')UI.page='squad'})}}}
// ---------------------------------------------------------------- who is here
const alive=o=>now()-o.at<4500,awake=()=>[...P.values()].filter(o=>o.d&&alive(o)&&!o.d.z).sort((a,b)=>rank(a,b)),rank=(a,b)=>a.t-b.t||(a.id<b.id?-1:1),self=()=>({id:mine,t:t0,T:term});
const over=(a,b)=>a.T>b.T||a.T===b.T&&rank(a,b)<0;
const owner=k=>{let b=null;for(const o of awake())if(o.op===k&&(!b||rank(o,b)<0))b=o;return b};
// two of you want the same fighter: whoever came first keeps them, the other gets the next free one
function seat(){const o=owner(Cfg.op);if(!o||rank(self(),o)<0)return;const free=ORDER.find(k=>!awake().some(q=>q.op===k));if(!free)return;Cfg.op=free;msg=OPS[ORDER[oi(o.op)]].name+' was taken, so you are '+OPS[free].name+'.';Main.own();if(G.state==='play'){const e=G.me,p=e.b.p,s=G.stage;const was=run;newGame(s);G.me.b.p=p;followed=was;baseline()}}
function scan(){if(!room)return;const t=now(),ids=new Set();for(const p of room.peers()){if(p.sameTab){mine=p.peer;continue}if(p.kind==='agent')continue;const d=p.presence;if(!d||d.v!==VER||!ORDER[d.op])continue;ids.add(p.peer);let o=P.get(p.peer);if(!o)P.set(p.peer,o={id:p.peer,last:null});if(o.last!==d){o.last=d;o.gap=o.at?(t-o.at)/1000:9;o.at=t;o.d=d;o.op=ORDER[d.op];o.t=num(d.t,0,1e15);o.T=num(d.T,0,1e6);o.isNew=true}}
 for(const k of P.keys())if(!ids.has(k))P.delete(k);
 let b=null,top=0;for(const o of P.values()){if(!o.d)continue;top=max(top,o.T);if(alive(o)&&!o.d.z&&o.T>0&&(!b||over(o,b)))b=o}
 if(term>0&&(!b||over(self(),b))){lead=null;if(!host)host=true}
 else if(b){if(term){term=0}if(lead!==b||host){const was=lead;lead=b;if(was!==b)b.seen=null}host=false;lonely=0}
 else{lead=null;lonely+=min(.7,(t-lastScan)/1000);if(!document.hidden&&lonely>1.1&&!following){const l=awake()[0];if((!l||rank(self(),l)<0)&&(P.size||followed>=0||G.state==='play'||lonely>8)){term=top+1;promote()}}}
 lastScan=t}
// the last lead is gone: this device now runs the aliens, from exactly where they stood
function promote(){host=true;lead=null;let m=0;for(const f of G.foes){m=max(m,f.id||0);f.nt=null}G.fid=max(G.fid||0,m)+1000;for(const o of P.values())if(o.d){see(o);o.seen.h={};for(const k in obj(o.d.h))o.seen.h[k]=num(arr(o.d.h[k])[0],0,1e7)}if(G.state==='play'&&G.stage===1)G.count=max(0,G.need-(G.left??G.need))+G.foes.length;G.spawnT=max(G.spawnT,2);L.dm={};L.he={};L.rg=[];L.dd=[];for(const m of G.mates){m.fq=0;m.nt=m.net?m.nt:null}}
const see=o=>{const d=o.d;o.seen={h:{},up:{...obj(d.up)},ab:num(d.ab),sh:num(arr(d.s)[7]),nn:arr(d.nd).reduce((a,x)=>max(a,num(arr(x)[0])),0),rn:arr(d.rg).reduce((a,x)=>max(a,num(arr(x)[0])),0),dn:arr(d.dd).reduce((a,x)=>max(a,num(arr(x)[0])),0),dm:{},he:{...obj(d.he)}};for(const k in obj(d.dm))o.seen.dm[k]=num(arr(d.dm[k])[0]);return o.seen};
function baseline(){for(const o of P.values())if(o.d)see(o)}
// ---------------------------------------------------------------- what this device tells the others
function publish(){if(!room)return;const e=G.me,inRun=followed>=0&&G.state!=='menu'&&!following;const d={v:VER,op:oi(Cfg.op),t:t0,z:document.hidden&&P.size?1:0,T:term,q:++seq,k:inRun?run:0,s:inRun&&e?[c2(e.b.p[0]),c2(e.b.p[1]),c2(e.b.p[2]),c2(e.yaw),c2(e.pitch),round(e.cr*9),e.down?0:max(1,round(e.hp)),L.sh,e.spr>.5?1:max(e.ads,e.cool>-1.2?1:0)>.5?9:4,(e.op==='lucas'&&e.abt>0?1:0)|(e.op==='brantley'&&e.abt>0?2:0)]:null,h:L.h,up:L.up,ab:L.ab,nd:L.nd,H:null,dm:null,he:null,rg:null,dd:null};
 if(host){const live=inRun?{win:2,lose:3}[G.state]||1:0;d.H=[live?run:0,Math.max(0,WORLDS.indexOf(WD)),live?max(0,G.stage):0,live,Cfg.level,G.kills,G.left??-1,why,live?G.hearts.map(h=>h.alive?max(1,round(h.hp)):0):[],live?G.foes.filter(f=>!f.dead).slice(0,14).map(foe):[],live?G.mates.filter(m=>!m.net).map(mate):[]];d.dm=L.dm;d.he=L.he;d.rg=L.rg;d.dd=L.dd}
 try{let s=JSON.stringify(d).length;if(s>3900){d.rg=arr(d.rg).slice(-4);d.dd=arr(d.dd).slice(-4)}room.presence(d).catch(()=>{})}catch{}}
const foe=f=>[f.id,KIND.indexOf(f.k),c2(f.b.p[0]),c2(f.b.p[1]),c2(f.b.p[2]),c2(f.yaw),c2(f.aim),c2(f.pitch),max(1,round(f.hp)),round(clamp(f.k==='skitter'?f.leap:f.k==='breaker'?f.swing:f.ready||0)*9),round(clamp(f.k==='skitter'?f.bite:f.k==='breaker'?f.guard:f.open||0)*9),round(clamp(f.k==='skitter'?f.crouchy||0:f.k==='breaker'?(f.stun>0?1:0):0)*9),round(f.max)];
const mate=m=>[oi(m.op),c2(m.b.p[0]),c2(m.b.p[1]),c2(m.b.p[2]),c2(m.yaw),c2(m.aim),c2(m.pitch),round(m.cr*9),m.down?0:max(1,round(m.hp)),m.shots||0,round(m.ready*9)];
// ---- running totals, written by the game
const hit=(k,dmg,crit)=>{if(!room)return;const a=L.h[k]||[0,0];delete L.h[k];L.h[k]=[round(a[0]+dmg*10),crit?1:0];const ks=Object.keys(L.h);if(ks.length>16){const o=ks.filter(x=>x!==k&&!G.foes.some(f=>'f'+f.id===x))[0]||ks[0];delete L.h[o]}};
const hurtMate=(op,dmg,from)=>{const a=L.dm[op]||[0,0,0];L.dm[op]=[round(a[0]+dmg*10),round(from[0]),round(from[2])]};
const lift=(op,k,done)=>{if(!room)return;const n=floor(L.up[op]||0);L.up[op]=done?n+1:n+round(clamp(k,0,.97)*100)/100};
const heal=op=>{L.he[op]=(L.he[op]||0)+1};
const ring=a=>{if(!room||!host)return;L.rg.push([++L.rn,...a]);if(L.rg.length>12)L.rg.shift()};
const died=(f,d,dmg,who,crit)=>{if(!room)return;if(!host){gone.set(f.id,now());return}L.dd.push([++L.dn,f.id,who&&who.op?oi(who.op):-1,crit?1:0,c2(d[0]),c2(d[2]),round(min(300,dmg))]);if(L.dd.length>8)L.dd.shift()};
const threw=(p,v)=>{if(!room)return;L.nd.push([++L.nn,...p.map(c2),...v.map(c2)]);if(L.nd.length>2)L.nd.shift()};
// ---------------------------------------------------------------- what the others tell this device
function aim(e,p,o){const t=now(),q=e.nt,g=q?(t-q.at)/1000:9,v=q&&g>.02&&g<.5&&dist(p,q.p)<4?mul(sub(p,q.p),1/g):[0,0,0];e.nt={p,v:q?mix(q.v,v,.6):v,at:t};return e.nt}
function ease(e,dt){const t=e.nt,b=e.b;if(!t)return;const g=add(t.p,mul(t.v,min(.28,(now()-t.at)/1000))),d=dist(g,b.p),w=b.p;if(d>5){b.p=g;b.v=[0,0,0]}else{b.p=mix(w,g,1-exp(-12*dt));const v=mul(sub(b.p,w),1/max(dt,.004));b.v=mix(b.v,v,1-exp(-14*dt))}b.ground=true}
function player(o,m){const a=arr(o.d.s);if(a.length<10)return;const n=m.nt;aim(m,[num(a[0])/100,num(a[1])/100,num(a[2])/100]);if(!n){m.b.p=m.nt.p.slice();m.b.v=[0,0,0]}m.nt.y=m.nt.a=num(a[3])/100;m.nt.pi=num(a[4])/100;m.nt.cr=num(a[5],0,9)/9;state(m,num(a[6],0,100)*1.5,num(a[8],0,9)/9);m.cloak=!!(num(a[9])&1);shots(m,o.seen.sh,num(a[7]));o.seen.sh=num(a[7])}
function state(m,hp,ready){m.hp=hp;m.nt.r=ready;if(hp<=0){if(!m.down&&now()>(m.upTill||0)){m.down=.001;m.rev=0;feed(m.o.name+' is down','hold '+In.label('use')+' beside them')}}else{if(m.down)m.upTill=max(m.upTill||0,now()+3000);m.down=0}}
function shots(m,was,is){m.fq=min(5,(m.fq||0)+clamp(is-was,0,5))}
// another player's fighter, or the lead's, moving on this screen
function puppet(m,dt){m.time+=dt;m.kick=damp(m.kick,0,12,dt);ease(m,dt);const t=m.nt,b=m.b;if(!t)return;if(m.down){m.down+=dt;return}const v=hypot(b.v[0],b.v[2]),op=m.phase;m.aim+=wrap(t.a-m.aim)*(1-exp(-15*dt));m.pitch=damp(m.pitch,t.pi,14,dt);m.yaw+=wrap(t.y-m.yaw)*(1-exp(-10*dt));m.cr=damp(m.cr,t.cr,10,dt);m.ready=damp(m.ready,max(t.r,m.fq?1:0),10,dt);m.phase+=dt*(1.7+v*1.5)*(v>.25?1:0);if(floor(op/PI)!==floor(m.phase/PI)&&v>.8)Sound.at(b.p[1]<Render.env.water+.02?'wet':'step',b.p,.8);
 m.fcd=(m.fcd||0)-dt;if(m.fq>0&&m.fcd<=0){m.fq--;const g=GUNS[m.gun],o=eyeOf(m),d=fwd(t.a,t.pi),mz=m.pose?m.pose.muzzle:mad(o,d,.7);m.fcd=min(.12,60/g.rpm*.8);for(let i=0;i<(g.pel?4:1);i++)shootRay(o,Fx.cone(d,g.pel?.04:.010),g,0,m,mz);Sound.shot(m.gun,mz);Fx.muzzle(mz,d,g.col,.9);flash(mz,g.col,7,1.1,.05);m.kick=1}}
function alien(f,dt){f.time+=dt;f.born+=dt;f.hit=damp(f.hit,0,6,dt);f.kick=damp(f.kick,0,11,dt);ease(f,dt);const t=f.nt;if(t){f.yaw+=wrap(t.y-f.yaw)*(1-exp(-11*dt));f.aim+=wrap(t.a-f.aim)*(1-exp(-11*dt));f.pitch=damp(f.pitch,t.pi,10,dt);const k=14;if(f.k==='skitter'){f.leap=damp(f.leap,t.q[0],k,dt);f.bite=damp(f.bite,t.q[1],k,dt);f.crouchy=t.q[2]}else if(f.k==='breaker'){f.swing=t.q[0]?damp(f.swing,t.q[0],k,dt):0;f.guard=damp(f.guard,t.q[1],k,dt);f.stun=t.q[2]?.2:0}else{f.ready=damp(f.ready,t.q[0],k,dt);f.open=damp(f.open,t.q[1],k,dt)}}foot(f,dt)}
function stepFoes(dt){for(let i=G.foes.length-1;i>=0;i--){const f=G.foes[i];if(f.dead){G.foes.splice(i,1);continue}alien(f,dt)}}
// from any other player: shots, grenades, lifts, abilities, and the damage they did
function hear(o){const d=o.d,me=G.me,first=!o.seen;if(first)see(o);const S=o.seen,here=d.k===run&&followed===run&&G.state==='play';if(!here||!me)return;const m=G.mates.find(x=>x.op===o.op);if(m&&m.net===o.id){player(o,m);
  for(const x of arr(d.nd)){const a=arr(x),n=num(a[0]);if(n<=S.nn)continue;S.nn=n;if(!first)G.nades.push({p:[num(a[1])/100,num(a[2])/100,num(a[3])/100],v:[num(a[4])/100,num(a[5])/100,num(a[6])/100],t:2.0,q:Q.id(),w:[rnd(-9,9),4,rnd(-9,9)],ghost:m})}
  if(num(d.ab)>S.ab){S.ab=num(d.ab);Fx.pulse([m.b.p[0],m.b.p[1]+.15,m.b.p[2]],mul(m.o.col,1.5));Sound.at(m.op==='chris'?'med':m.op==='graham'?'scan':m.op==='sammy'?'rev':'air',m.b.p,.8);if(m.op==='chris'){if(dist(m.b.p,me.b.p)<11){me.hp=100;if(me.down)stand(me,100)}if(host)for(const q of G.mates)if(!q.net&&dist(q.b.p,m.b.p)<11){q.hp=150;q.down=0}}}}
 // lifts: whole numbers are lifts done, the part after the point is how far along one is
 for(const k in obj(d.up)){if(oi(k)<0)continue;const v=num(d.up[k],0,1e6),w=floor(num(S.up[k])),n=floor(v),fr=v-n;S.up[k]=v;if(k===me.op){if(n>w&&me.down)stand(me,60);else if(me.down&&fr>0){me.rev=fr*2.6;me.revAt=now()}}else if(host){const q=G.mates.find(x=>x.op===k&&!x.net);if(q&&q.down){if(n>w){getUp(q,90);feed(q.o.name+' is back up','')}else if(fr>0)q.rev=fr*2.2}}}
 if(host)for(const k in obj(d.h)){const a=arr(d.h[k]),v=num(a[0],0,1e8),x=min(5000,(v-num(S.h[k]))/10);if(!(x>0))continue;S.h[k]=v;const who=m||{op:o.op,o:OPS[o.op],gun:OPS[o.op].gun,b:me.b};if(k[0]==='h'){const h=G.hearts[+k.slice(1)];if(h&&h.alive&&G.stage===2)harmHeart(h,x,who)}else{const f=G.foes.find(q=>'f'+q.id===k);if(f&&!f.dead){const c=f.k==='drifter'?f.b.p:[f.b.p[0],f.b.p[1]+FOE[f.k].h*.6,f.b.p[2]];f.alert=1;f.hit=min(1,f.hit+x/90);harm(f,x,c,nrm(sub(c,eyeOf(who))),who,a[1]===1)}}}}
function stand(e,hp){getUp(e,max(hp,80));feed('You are back up','')}
// from the lead: the stage, the aliens, the mates nobody has taken, and what hit you
function heed(o){const d=o.d,H=arr(d.H);if(H.length<11)return;const S=o.seen||see(o),r=num(H[0]),w=num(H[1],0,WORLDS.length-1)|0,st=num(H[2],0,5)|0,live=num(H[3],0,3)|0,me=G.me;room.w=w;room.lv=num(H[4],0,2)|0;room.live=live;
 if(following)return;if(!live){if(followed>=0){followed=-1;run=0;G.state='menu';UI.release&&UI.release();UI.page='squad'}return}
 if(r!==run||followed!==run){if(live===1)follow(r,w,st,o);return}
 if(G.state!=='play')return;if(live===1&&st>G.stage)for(let i=G.stage+1;i<=st;i++){if(i===st)setStage(i);else G.stage=i}if(live===2){G.stage=5;win();return}if(live===3){lose(WHY[num(H[7],0,1)|0]);return}
 G.kills=num(H[5],0,1e5);G.left=num(H[6]);arr(H[8]).forEach((v,i)=>{const h=G.hearts[i];if(!h)return;v=num(v,0,1500);if(v>0){h.hp=v;h.alive=true}else if(h.alive){if(o.first)h.alive=false;else breakHeart(h)}});
 for(const x of arr(d.dd)){const a=arr(x),n=num(a[0]);if(n<=S.dn)continue;S.dn=n;const f=G.foes.find(q=>q.id===a[1]);if(f&&!f.dead){const k=ORDER[a[2]],who=k===me.op?me:G.mates.find(q=>q.op===k)||G.mates[0];killFoe(f,[num(a[4])/100,.1,num(a[5])/100],num(a[6],0,300),who,a[3]===1)}else gone.delete(a[1])}
 const on=new Set();for(const x of arr(H[9]).slice(0,16)){const a=arr(x),id=num(a[0]),k=KIND[a[1]];if(!k||a.length<12)continue;on.add(id);const p=[num(a[2])/100,num(a[3])/100,num(a[4])/100];let f=G.foes.find(q=>q.id===id);if(!f){if(gone.has(id)&&now()-gone.get(id)<1800)continue;gone.delete(id);f=spawn(k,p);f.id=id;f.b.p=p.slice();f.max=num(a[12],1,1e5);if(o.first)f.born=1;if(k==='breaker')G.boss=f}
  aim(f,p);f.nt.y=num(a[5])/100;f.nt.a=num(a[6])/100;f.nt.pi=num(a[7])/100;f.nt.q=[num(a[9],0,9)/9,num(a[10],0,9)/9,num(a[11],0,9)/9];const hp=num(a[8],0,1e5);f.hp=now()-(f.mineAt||-1e4)<400?min(f.hp,hp):hp;if(k==='breaker')shell(f)}
 for(const f of G.foes)if(!on.has(f.id)&&!f.dead){f.miss=(f.miss||0)+1;if(f.miss>8)f.dead=true}else f.miss=0;
 for(const x of arr(H[10]).slice(0,4)){const a=arr(x),m=G.mates.find(q=>q.op===ORDER[a[0]]);if(!m||m.net||a.length<11)continue;const n=m.nt;aim(m,[num(a[1])/100,num(a[2])/100,num(a[3])/100]);if(!n)m.b.p=m.nt.p.slice();m.nt.y=num(a[4])/100;m.nt.a=num(a[5])/100;m.nt.pi=num(a[6])/100;m.nt.cr=num(a[7],0,9)/9;state(m,num(a[8],0,150),num(a[10],0,9)/9);if(m.shN!==undefined)shots(m,m.shN,num(a[9]));m.shN=num(a[9])}
 for(const x of arr(d.rg)){const a=arr(x),n=num(a[0]);if(n<=S.rn)continue;S.rn=n;const p=[num(a[2])/100,num(a[3])/100,num(a[4])/100];if(a[1]===0){const v=[num(a[5])/100,num(a[6])/100,num(a[7])/100];G.shots.push({p,v,dmg:0,s:num(a[8],0,30)/100,t:0});Sound.at('plasma',p,.8);Fx.muzzle(p,nrm(v),[1.6,4,.6],.9);flash(p,[1.2,3,.4],6,1,.06);let b=null,s=3;for(const f of G.foes){const l=dist(f.b.p,p);if(l<s){s=l;b=f}}if(b)b.kick=1}else if(a[1]===1){Fx.blast(p,1);Sound.at('boom',p,.9);Sound.at('stone',p,1);G.shake=max(G.shake,clamp(1.5-dist(p,me.b.p)/12))}}
 {const a=arr(obj(d.dm)[me.op]),v=num(a[0],0,1e8),x=(v-num(S.dm[me.op]))/10;S.dm[me.op]=v;if(x>0&&!me.down){const from=[num(a[1]),me.b.p[1]+1,num(a[2])];hurt(me,min(x,120),from);if(x>24){const u=nrm(sub(me.b.p,from));me.b.v=[u[0]*5,3,u[2]*5];me.b.was=false}}}
 {const v=num(obj(d.he)[me.op]);if(v>num(S.he[me.op])&&!me.down){me.hp=min(100,me.hp+55);Fx.pulse([me.b.p[0],me.b.p[1]+.15,me.b.p[2]],[.15,1.6,.5]);Sound.at('med',null,.7)}S.he[me.op]=v}
 o.first=false}
async function follow(r,w,st,o){following=true;const id=serial;try{Cfg.level=room.lv;if(WORLDS[w]!==WD){if(!await Main.travel(w)){msg='That world did not load.';leave();return}}if(id!==serial||!room)return;UI.enter(st);run=followed=r;o.first=true;const s=arr(lead&&lead.d.s),e=G.me;if(s.length>=3&&lead.d.k===r){const k=oi(Cfg.op),q=[[-1.6,-1.6],[1.7,-1.5],[-2.4,-2.6],[2.4,-2.7],[0,-2.4]][k],c=Phys.nearest(num(s[0])/100+q[0],num(s[2])/100+q[1]);if(c>=0){const p=Phys.mid(c);e.b.p=[p[0],p[1]+.06,p[2]];e.yaw=num(s[3])/100;for(const m of G.mates)m.b.p=e.b.p.slice()}}baseline();for(const m of G.mates){m.nt=null;m.shN=undefined}crew()}finally{following=false}}
// who plays whom right now
function crew(){if(G.state!=='play')return;for(const m of G.mates){const o=owner(m.op),n=o&&o.d.k===run&&followed===run?o.id:null;if(n!==m.net){if(m.net!==undefined&&(n||m.net)&&G.time>1)feed(m.o.name+(n?' dropped in':' left the squad'),'');m.net=n;m.nt=null;m.cloak=false;m.fq=0;if(o)see(o);if(!n)m.hp=max(m.hp,m.down?0:60)}}}
function launch(s){run=1+floor(Math.random()*9e4);followed=run;L.h={};L.up={};L.dm={};L.he={};L.rg=[];L.dd=[];baseline();newGame(s);for(const m of G.mates)m.net=undefined;crew()}
// ---------------------------------------------------------------- once a frame, menus included
function frame(dt){if(!room)return;scan();if(!room)return;seat();if(G.state==='play'&&G.me&&followed===run){crew();const e=G.me;if(e.down&&e.revAt&&now()-e.revAt>400){e.rev=0;e.revAt=0}if(!e.down)for(const m of G.mates)if(m.net&&!m.down){const x=e.b.p[0]-m.b.p[0],z=e.b.p[2]-m.b.p[2],l=hypot(x,z);if(l<.85&&abs(e.b.p[1]-m.b.p[1])<1.4){const a=l>.02?[x/l,z/l]:[sin(oi(Cfg.op)*1.3),cos(oi(Cfg.op)*1.3)],k=(.85-l)*42*dt;e.b.v[0]+=a[0]*k*4;e.b.v[2]+=a[1]*k*4}}}for(const o of [...P.values()])if(o.isNew&&o.d){o.isNew=false;hear(o);if(!room)return;if(o===lead&&!host)heed(o);if(!room)return}
 if(host&&G.state==='play'&&G.me.down&&!G.mates.some(m=>!m.down)){why=0;lose(WHY[0])}
 beat-=dt;if(beat<=0){beat=G.state==='play'?1/15:.25;publish()}}
// nobody bleeds out for good in a squad: you come back beside whoever is standing
function back(e){const m=G.mates.find(q=>!q.down);if(!m)return;const p=Phys.mid(Phys.nearest(m.b.p[0],m.b.p[2]));e.b.p=[p[0],p[1]+.06,p[2]];e.b.v=[0,0,0];stand(e,50)}
setInterval(()=>{if(!room)return;if(document.hidden&&term&&awake().length){term=0;host=false}if(document.hidden||busy||following||!Main.ready){scan();publish()}},600);
if(typeof addEventListener==='function')addEventListener('pagehide',()=>{if(room)leave()});
return{start,join,family,leave,type,get fam(){return fam},frame,hit,hurtMate,lift,heal,ring,died,threw,puppet,stepFoes,launch,back,link,get on(){return!!room},get guest(){return!!room&&!host},get host(){return!room||host},get code(){return code},get draft(){return draft},get msg(){return msg},set msg(v){msg=v},get busy(){return busy},get info(){return room||{}},get me(){return L||(L=blank())},
 people(){return[G.me||{},...G.mates.filter(m=>m.net)]},seats(){return ORDER.map(k=>k===Cfg.op?'you':owner(k)?(owner(k).T>0&&owner(k)===lead?'lead':'in'):'')},get leadName(){return lead?OPS[lead.op].name:''},_d:{P,get term(){return term},get run(){return run},get followed(){return followed}}}
})();
