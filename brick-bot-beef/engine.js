/* Deterministic combat step, run at 120 Hz. All speeds are in world units per second. */
(function (host){
'use strict';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), rnd=Math.random;
const maxArmor=150,finishAt=1,lastStand=1,arenaSize=1.24;
const fraction=hp=>clamp(hp,0,maxArmor)/maxArmor;
// The armor count changes, but the unit used for mass and shape stays fixed.
// Keep one visible piece on the smallest playable rig.
const armorLoad=hp=>hp<=1?hp:100*fraction(hp);
const damageScale=.75;
// Sculpt the silhouette between checkpoints while keeping every lost brick visible.
const sizes=[[100,1.34],[90,1.26],[80,1.18],[70,1.08],[60,.97],[50,.85],[40,.72],[30,.59],[20,.45],[12,.326],[6,.24],[1,.174],[0,.125]];
function sizeAt(hp){
  hp=armorLoad(clamp(hp,0,maxArmor));
  for(let i=1;i<sizes.length;i++){
    const [low,small]=sizes[i], [high,large]=sizes[i-1];
    if(hp>=low)return small+(large-small)*(hp-low)/(high-low);
  }
  return sizes[sizes.length-1][1]
}
// Retain room for the larger fighter. The ring closes in once both lose mass.
function arenaAt(a,b){
 const x=clamp((.74*Math.max(a,b)+.26*Math.min(a,b)-.165)/.965,0,1);
 return arenaSize*(.58+.42*x*x*(3-2*x))
}
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
// Mass follows volume loosely, so a stripped fighter is light but never weightless.
const massOf=b=>.22+.78*(b.size/1.34)**2;
// Read a three-step tuning table at any fractional difficulty.
const graded=(t,L)=>{const i=clamp(Math.floor(L),0,1),v=t[i]+(t[i+1]-t[i])*(L-i);return L>2?t[2]+(t[2]-t[1])*(L-2)*.6:v};
// Speed, power and toughness by roster order. Newer fighters borrow the
// physics of one of the seven original Blitz moves.
const traits=[[1.06,.95,.96],[.98,1.05,1],[1.1,.92,.94],[.86,1.14,1.12],[.97,1.08,1.05],[1.08,1,.97],[.94,1.03,1.06],
 [.84,1.12,1.16],[1.2,.9,.9],[1.02,1.02,1],[1.04,1.1,1.04],[1,1.16,1.14]];
const specials=[0,1,2,3,4,5,6,3,4,0,5,1];
// Critically damped: armor loss glides into the smaller body with no snap.
function resizeBody(b,dt,rate=4.3){
  const target=sizeAt(b.hp);
  b.sizeV+=(rate*rate*(target-b.size)-2*rate*b.sizeV)*dt;
  b.size+=b.sizeV*dt;
}
const moves={
 grab:{wind:.178,total:.55,reach:2.24},
 jab:{wind:.092,total:.279,dmg:5,push:3.3,stun:.125,reach:2.62},
 smash:{wind:.267,total:.61,dmg:12,push:11.8,stun:.31,reach:2.95},
 burst:{wind:.257,total:.78,dmg:22,push:21,stun:.42,reach:3.34}
};
// Excess distance beyond shoulder contact. Re-evaluate as armor falls away.
const clearance=(a,b)=>Math.max(0,Math.abs(a.x-b.x)-1.41*(a.size+b.size)-.18);
function fighter(side){
 return {side,dir:side?-1:1,x:side?3.3:-3.3,y:0,ground:0,grounded:true,deckSpeed:0,vy:0,kick:0,v:0,walk:0,pace:0,
   hp:maxArmor,carry:0,size:sizeAt(maxArmor),energy:0,combo:0,chain:0,hits:0,move:null,arm:0,guard:0,blocking:false,
   grabLock:0,roll:0,sizeV:0,s:0,slide:0,twist:0,stun:0,stagger:0,flash:0,shimmer:0,squash:0,air:0,queued:null,jumpLock:0,flinch:0};
}
// Two home moves per arena start each ten-move rotation. Keep the bag
// across rematches and avoid repeating the last finish on an arena change.
const finals={
 comet:['METEOR UPPERCUT',2.24,[[.22,'lift'],[.42,'lift'],[.702,'hit'],[.79,'fall']]],
 bridge:['SKYBRIDGE BREAKER',2.16,[[.23,'lift'],[.56,'hit'],[.79,'fall']]],
 hammer:['TITAN HAMMER',2.14,[[.23,'lift'],[.54,'hit'],[.79,'fall']]],
 rebound:['PISTON PINBALL',2.4,[[.21,'lift'],[.415,'bounce'],[.54,'lift'],[.707,'hit'],[.79,'fall']]],
 orbit:['ORBIT BREAKER',2.37,[[.2,'lift'],[.385,'lift'],[.535,'lift'],[.727,'hit'],[.79,'fall']]],
 wheel:['GRAVITY CRUSH',2.32,[[.192,'lift'],[.486,'lift'],[.72,'hit'],[.79,'fall']]],
 geyser:['PRESSURE SPIKE',2.42,[[.304,'bounce'],[.35,'lift'],[.677,'hit'],[.79,'fall']]],
 whip:['WHIPLASH',2.17,[[.2,'lift'],[.54,'lift'],[.735,'hit'],[.79,'fall']]],
 rail:['RAIL RICOCHET',2.31,[[.22,'lift'],[.458,'bounce'],[.695,'hit'],[.79,'fall']]],
 freight:['FREIGHT TRAIN',2.48,[[.25,'bounce'],[.414,'bounce'],[.51,'lift'],[.71,'hit'],[.79,'fall']]]
};
const decks=Array.from({length:5},()=>[]);let previous='';
function drawFinal(stage){
  const bag=decks[stage],all=Object.keys(finals);
  if(!bag.length){
    const home=all.splice(stage*2,2);
    for(const set of [home,all])while(set.length)bag.push(set.splice(Math.floor(rnd()*set.length),1)[0]);
  }
  if(bag[0]===previous){
    if(bag.length===1){
      const next=all.find(x=>x!==previous&&x!==bag[0]);
      return previous=next;
    }
    [bag[0],bag[1]]=[bag[1],bag[0]];
  }
  return previous=bag.shift()
}
class Battle{
 constructor(difficulty,emit,local,picks=[0,1],stage=0,grade=0){
   this.bots=[fighter(0),fighter(1)];this.bots.forEach((b,i)=>{b.id=picks[i];b.sp=specials[b.id]??0;b.traits=traits[b.id]||[1,1,1]});
   // The ladder raises one continuous difficulty. Each win makes the next
   // rival quicker, smarter, harder hitting and better built.
   this.grade=clamp(grade,0,1);this.level=clamp(difficulty+1.75*this.grade,0,3);
   // The fight line joins both fighters and turns with them. x is measured
   // along it from the point nearest the middle of the ring.
   this.duel={x:0,z:0,th:0,c:1,s:0};this.orbit=rnd()<.5?-1:1;this.orbitFor=1;this.local=local;this.emit=emit;
   this.stage=stage;
   this.terrain=host.createTerrain?.(stage)||{tick(){},height(){return 0},smash(){return false}};
   this.terrain.scale=arenaAt(this.bots[0].size,this.bots[1].size);
   for(const bot of this.bots)bot.y=bot.ground=this.groundAt(bot.x);
   // Let a solo player move before the first attack. Keep Rival immediate.
   this.wait=local?.2:graded([.9,.5,.24],this.level);this.intent={};this.time=0;this.freeze=0;this.over=false;this.finisher=false;
 }
 worldAt(x,z=0){const d=this.duel;return [d.x+x*d.c+z*d.s,d.z-x*d.s+z*d.c]}
 groundAt(x,z=0){return this.terrain.height(this.worldAt(x,z)[0])}
 // Half the chord of the round deck along the current fight line.
 edgeAt(r){const k=r*(this.terrain.scale||1),d=this.duel;return Math.sqrt(Math.max(2.2*k,k*k-d.x*d.x-d.z*d.z))}
 // Move both fighters sideways in the world, hold them on the deck and turn
 // the fight line to follow. Each body keeps its heading and has to turn.
 turn(dt){
   const d=this.duel,[a,b]=this.bots,R=7.9*(this.terrain.scale||1);
   const spots=this.bots.map(p=>{
     const q=this.worldAt(p.x,(p.s+p.slide)*dt);p.slide*=Math.exp(-4.6*dt);
     const m=Math.hypot(...q);
     if(m>R){q[0]*=R/m;q[1]*=R/m}
     return q
   });
   const [A,B]=spots,dx=B[0]-A[0],dz=B[1]-A[1];
   if(Math.hypot(dx,dz)<.02)return;
   const th=Math.atan2(-dz,dx),by=wrap(th-d.th);
   d.th=th;d.c=Math.cos(th);d.s=Math.sin(th);
   a.x=A[0]*d.c-A[1]*d.s;b.x=B[0]*d.c-B[1]*d.s;
   d.x=A[0]-a.x*d.c;d.z=A[1]+a.x*d.s;
   for(const p of this.bots){
     const swing=p.move&&!p.move.done,rate=p.stun?2.5:swing?(p.move.type==='jab'?7:3):11;
     p.twist=wrap(p.twist-by)*Math.exp(-rate*dt);
   }
 }
 // Translate a stick direction in the world into along and around the line.
 steer(c){
   if(c.mx===undefined)return c;
   const d=this.duel;
   c.axis=c.mx*d.c-c.mz*d.s;c.lat=c.mx*d.s+c.mz*d.c;return c
 }
 settleSizes(dt){for(const b of this.bots)resizeBody(b,dt,3.4)}
 // Keep each foot attached to the same moving tile during contraction.
 // A jump keeps its height above the deck and a throw holds its landing plane.
 resizeArena(dt){
   const [a,b]=this.bots,deck=this.terrain,old=deck.scale||1;
   const target=arenaAt(a.size,b.size),next=target+(old-target)*Math.exp(-dt*5.4);
   if(Math.abs(next-old)<1e-8)return;
   const ratio=next/old;deck.scale=next;this.duel.x*=ratio;this.duel.z*=ratio;
   for(const bot of this.bots){
     bot.x*=ratio;
     bot.y+=bot.ground*(ratio-1);bot.ground*=ratio;
     bot.deckSpeed*=ratio;
   }
 }
 // A planted foot follows a lift or a traversable slope, but loses support
 // when the deck vanishes beneath it or a blow sends it over a lip.
 support(a,dt=0){
   const old=a.ground, ground=this.groundAt(a.x),drop=old-ground;
   const attached=a.vy===0&&a.y<=old+.0001;
   let follow=attached&&drop<=(Math.abs(a.kick)>2.5?.012:.175);
   if(dt){
     // This sample is taken before any horizontal movement. A piston that
     // suddenly brakes leaves its rider airborne with the last deck speed.
     const velocity=-drop/dt; a.floorRate=clamp(velocity,-6,6);
     if(attached&&a.deckSampled&&velocity<a.deckSpeed-34*dt-.009){
       a.vy=clamp(a.deckSpeed,-8,8);follow=false
     }
     a.deckSpeed=follow?velocity:0;a.deckSampled=follow
   }
   a.ground=ground;
   if(follow||a.y<ground)a.y=ground;
   a.grounded=a.y<=ground+.0001&&a.vy===0;
 }
 gravity(a,dt,acc=34,announce=true){
   this.support(a);
   if(a.grounded)return;
   a.vy-=acc*dt;a.y+=a.vy*dt;
   if(a.y<=a.ground){
     const speed=-a.vy, hard=speed>5;
     // A descending deck catches less of the fall. Skip tiny bounces to avoid feedback loops.
     const closing=clamp(speed+(a.floorRate||0),0,23);
     a.y=a.ground;a.vy=0;a.grounded=true;
     if(hard&&announce){a.squash=.14;this.emit('land',a)}
     if((hard||!announce&&speed>3)&&closing>4&&!(this.time-(a.lastLanding??-2)<.26)){
       a.lastLanding=this.time;
       const magnitude=(.43+.45*a.size)*(.05+.00166*closing*closing);
       this.pulse(a,'land',clamp(magnitude,.07,.62),a.x,Math.sign(a.v+a.kick)||a.dir)
     }
   }
 }
 // Shared contact data for the track, loose studs, positional audio and rumble.
 pulse(b,kind,force,x,direction=-b.dir,contact=true){
   const deck=this.terrain,scale=deck.scale||1;
   force=clamp(force,.045,1.4);
   const [wx,wz]=this.worldAt(x);
   if(contact)deck.strike?.(wx,force,direction,kind);
   this.emit('impact',b,{kind,force,x:wx,z:wz,dir:direction,pan:clamp(.84*x/(7.65*scale),-.93,.93),contact})
 }
 rail(a,edge){
   if(Math.abs(a.x)<edge-.00001||a.x*a.kick<=0||Math.abs(a.kick)<3.1)return;
   const dir=Math.sign(a.x),speed=Math.abs(a.kick);
   a.x=dir*edge;
   // The end stop takes momentum from a launched fighter, never from walking.
   a.kick*=-.32;
   if(this.time-(a.railTime??-1)<.18)return;
   a.railTime=this.time;
   this.pulse(a,'wall',clamp((.16+speed*.04)*(.57+.33*a.size),.17,.9),a.x,dir);
 }
 shock(x,energy){
   const [wx,wz]=this.worldAt(x),result=this.terrain.smash(wx,energy);
   if(result)result.z=wz;
   // A collapsible surface can change synchronously. Respect gravity on
   // the next step instead of teleporting both fighters down with it.
   for(let bot of this.bots)this.support(bot);
   return result
 }
 canFinish(i){
   return !!(this.pending?.ready&&this.pending.a.side===i&&(i===0||this.local)&&!this.over&&!this.throw);
 }
 // A big hit can strip the suit to its last playable form. A finisher bypasses this stop.
 loss(a,b,power){
   // Preserve the timing and impulse of each attack. Carry fractional wear
   // across contacts so small hits are not all rounded in the same direction.
   const wear=power*maxArmor/100*damageScale+b.carry;
   let bricks=Math.max(1,Math.round(wear));
   b.carry=wear-bricks;
   if(b.hp>lastStand&&bricks>=b.hp)return b.hp-lastStand;
   return Math.min(b.hp-1,bricks)
 }
 reach(a,b,m){
   const span=moves[m].reach*a.size+1.51*b.size+.26+(m==='burst'?.58:0);
   return Math.max(span,1.41*(a.size+b.size)+.33)
 }
 ai(){
   const plan=this.tactic(),[b,a]=this.bots,L=this.level,d=a.x-b.x,r=this.reach(a,b,'jab');
   // Circle, flank and cut corners. Good rivals step around a slow smash.
   if((this.orbitFor-=this.wait)<=0){this.orbit=rnd()<.6?-this.orbit:this.orbit;this.orbitFor=.9+rnd()*1.9}
   const heavy=b.move&&!b.move.done&&(b.move.type==='smash'||b.move.type==='grab');
   if(heavy&&d<r+1.3&&!plan.guard&&rnd()<graded([.05,.26,.52],L))return {lat:this.orbit,axis:.3,jump:rnd()<.5};
   if(plan.lat===undefined)plan.lat=plan.guard?0:this.orbit*(d>r+.68?.62:plan.axis?.9:graded([.34,.6,.8],L));
   return plan
 }
 tactic(){
   let [b,a]=this.bots,L=this.level,d=a.x-b.x;
   const at=t=>graded(t,L);
   this.wait=Math.max(.07,at([.34,.235,.125])+rnd()*at([.36,.25,.14]));
   const r=this.reach(a,b,'jab'),threat=b.move&&!b.move.done;
   if(L>1.6&&b.move?.type==='jab'&&b.move.done&&b.combo&&d<r+1.2&&b.move.total-b.move.t<.14&&rnd()<.6){
     this.wait=b.move.total-b.move.t+.11;return {guard:true};
   }
   if(threat&&d<r+1.45&&rnd()<at([.05,.18,.48]))return {guard:true};
   if(a.energy>=100&&d<r+3.9&&rnd()<at([.45,.75,.95]))return {burst:true};
   if(d>r+.68) return {axis:-1,jump:d>r+2&&rnd()<.08,smash:d<r+1.6&&rnd()<.18};
   if(a.ground>b.ground+b.size*3.8+.1&&a.y>b.y+b.size*3.8+.1){
     return a.grounded?{axis:-1,jump:true}:{axis:-1,smash:true}
   }
   if(b.ground>a.ground+a.size*3.95+.2&&b.y>a.y+a.size*3.95+.2)return {axis:-1,smash:true};
   if(L>.35&&d<r&&!a.grabLock&&rnd()<(b.blocking?at([.1,.45,.62]):at([.01,.052,.083])))return {axis:[0,-1,1][Math.floor(rnd()*3)],grab:true};
   // Later rivals stay on top of you and string their punches together.
   if(a.combo&&a.chain>0&&rnd()<at([.2,.5,.8]))return {jab:true,lat:0};
   let pick=rnd();
   if(pick<at([.4,.233,.08]))return {axis:rnd()<.35?1:0};
   if(pick<at([.5,.345,.19]))return {guard:true};
   return (b.blocking||rnd()<at([.24,.35,.46]))?{smash:true}:{jab:true};
 }
 control(a,b,c,dt){
   if(!a.stun)a.roll=0;
   a.chain=Math.max(0,a.chain-dt);if(!a.chain)a.combo=0;
   for(let k of ['grabLock','stun','flash','shimmer','squash','jumpLock','flinch'])a[k]=Math.max(0,a[k]-dt);
   resizeBody(a,dt);
   if(a.move&&a.move.t>=a.move.total)a.move=null;
   if(a.queued&&(a.queued.until<this.time))a.queued=null;
   let m=c.burst&&a.energy>=100?'burst':c.grab&&!a.grabLock?'grab':c.smash?'smash':c.jab?'jab':null;
   if(m&&(!a.queued||m!=='jab'))a.queued={type:m,axis:c.axis||0,until:this.time+.128};
   let free=!a.stun&&!a.move;
   a.blocking=!!(c.guard&&free&&a.grounded);a.guard=a.blocking?a.guard+dt:0;
   if(a.blocking)a.queued=null;
   if(free&&!a.blocking&&c.jump&&!a.jumpLock&&a.grounded){
     const leap=Math.abs(c.lat||0)>.35;
     // Jump while moving sideways for a low, quick dodge around the rival.
     a.vy=(leap?7.6:10.6)+clamp(a.deckSpeed,-1.5,2.2);if(leap)a.slide+=Math.sign(c.lat)*7.5;a.grounded=false;a.jumpLock=.73;this.emit('jump',a);
   }
   if(free&&!a.blocking&&a.queued){
     const toward=a.queued.axis*a.dir;m=a.queued.type;a.queued=null;
     if(m==='burst'&&a.energy<100)m=null;
     if(m==='grab'&&(a.grabLock||!a.grounded))m=null;
     if(m){
       let stats=moves[m],speed=(1+.16*(1-a.size))*(1+.5*(a.traits[0]-1));
       if(a.side&&!this.local&&m!=="burst")speed*=graded([.74,.875,1.05],this.level);
       if(m==='burst'){a.energy=0;speed=1}
       if(!a.combo)a.arm=0;else a.arm=1-a.arm;
       a.move={type:m,t:0,total:stats.total/speed,wind:stats.wind/speed,done:false,
           kind:toward>.25?'spin':toward<-.25?'pile':'bomb',finisher:m==='jab'&&a.combo%3===2,air:!a.grounded,
           upper:m==='smash'&&a.grounded&&c.axis*a.dir>.6,
           slam:m==='smash'&&!a.grounded};
       if(m==='burst'){this.emit('special',a);a.vy=0}
       if(a.move.slam)a.vy=-1.45;
       this.emit(m==='jab'?'swing':'heavySwing',a);
     }
   }
   let ax=c.axis||0,speed=(6.8+(1-a.size)*3.1)*a.traits[0]*(a.side&&!this.local?graded([.62,.8,.98],this.level):1),lat=c.lat||0;
   let vel=a.stun?0:a.blocking?ax*1.5:ax*speed;
   const around=a.stun?0:lat*(a.blocking?1.5:speed*(a.move?(a.move.type==='jab'?.38:.14):1));
   if(a.move){
     const move=a.move; move.t+=dt;
     if(move.slam&&move.t>.11&&!a.grounded)a.vy=-11;
     const gap=Math.abs(a.x-b.x)-this.reach(a,b,move.type);
     if(move.done)vel=.13*ax*speed;
     else if(move.type!=='burst')vel=gap>-.29?a.dir*(move.type==='smash'?7.3:9):.24*speed*a.dir;
     else if(a.sp===4||a.sp===5){
       // Arrive at impact even from the far rail. Rift needs room for the upswing.
       const room=Math.max(0,clearance(a,b)-(a.sp===5?.40*a.size:0));
       vel=a.dir*Math.min(66,1.16*room/Math.max(.048,move.wind-move.t));
     }else vel=(a.sp===1||a.sp===2)?a.dir*Math.min(40,Math.max(0,gap+.65)*14):0;
   }
   a.v+=(vel-a.v)*(1-Math.exp(-dt*(a.move?52:20)));
   a.s+=(around-a.s)*(1-Math.exp(-dt*(a.grounded?18:7)));
   a.pace+=(clamp(Math.hypot(a.v,a.s)/6,0,1)-a.pace)*(1-Math.exp(-dt*18));
   a.walk+=dt*(Math.abs(a.v)>Math.abs(a.s)*.7?clamp(Math.hypot(a.v,a.s),0,10)*Math.sign(a.v)*a.dir:clamp(Math.abs(a.s),0,10))*2.9/Math.max(.55,a.size);
   // Undertow reels toward the moving shoulder line, easing off before contact.
   if(a.stun&&b.sp===6&&b.move?.type==='burst'&&b.move.done){
     a.kick=a.dir*Math.min(50,12*clearance(a,b));
   }
   a.x+=(a.v+a.kick)*dt;
   a.kick*=Math.exp(-5.1*dt);
 }
 charge(a,n){
   let prev=a.energy;a.energy=Math.min(100,a.energy+n);
   if(prev<100&&a.energy===100)this.emit('ready',a);
 }
 strike(a,b,m){
   if(this.pending||this.finisher||this.over)return;
   const move=m.type,stat=moves[move],d=Math.abs(b.x-a.x);
   // A swing keeps the heading it was thrown with. Circle out of its path and
   // it misses. Blitz moves sweep a wider area.
   const off=Math.abs(Math.sin(a.twist))*d,wide=move==='burst'?1.9:move==='grab'?1.15:1.28;
   if(Math.cos(a.twist)<.1||off>wide*b.size+.34*a.size){a.combo=0;return}
   // Planted fighters can aim uphill at feet and downhill at the torso.
   const planted=a.grounded&&b.grounded&&d<=1.41*(a.size+b.size)+.56;
   const low=!planted&&(a.y>b.y+b.size*3.8+.15||b.y>a.y+a.size*3.95+.23);
   if(move!=='burst'&&(d>this.reach(a,b,move)+(m.slam?1.3:0)||(low&&!m.upper&&!m.slam)))return;
   if(b.move?.type==='burst' && !b.move.done && move!=='burst'){this.emit('block',b,{parry:false});this.pulse(b,'guard',.09,b.x,a.dir,b.grounded);return}
   if(move==='grab'){this.grab(a,b,m);return}
   const edge=b.blocking,feet=b.grounded,braced=a.grounded;
   let parry=edge&&b.guard<.16&&move!=='burst';
   if(edge&&(parry||move==='jab')){
     a.kick=-a.dir*(parry?7:2.7);b.kick=a.dir*2;b.shimmer=.21;
     if(parry){a.stun=.32;a.flinch=.22;a.move=null;this.charge(b,15)}
     else this.charge(b,7);
     this.freeze=.032;this.emit('block',b,{parry});this.pulse(b,'guard',parry?.235:.12,b.x,a.dir,b.grounded);return;
   }
   let big=m.finisher||move!=='jab';
   let power=stat.dmg+(m.upper?1:0)+(m.finisher?4:0)+(m.air?2:0);
   if(edge)power=Math.round(power*.60);
   if(a.side&&!this.local)power*=graded([.66,.9,1.06],this.level)+.1*this.grade;
   power=Math.max(1,Math.round(power*a.traits[1]/(b.traits[2]*(b.side&&!this.local?1+.26*this.grade:1))));
   const dmg=this.loss(a,b,power);
   if(!dmg){this.checkFinish(a,b);return}
   // Charge supers from the blow, independent of armor density.
   const charge=Math.min(armorLoad(b.hp),power);
   b.roll=0;b.hp-=dmg;b.stun=stat.stun+(m.finisher?.104:0);b.stagger=b.stun;b.flinch=b.stun;
   b.flash=big?.14:.094;b.kick=a.dir*(stat.push+(m.finisher?4:0));
   // Share momentum between the two real masses. A full suit bulldozes a
   // stripped one, and the striker feels the same impulse coming back.
   const mA=massOf(a),mB=massOf(b),share=clamp(2*mA/(mA+mB),.66,1.5);
   const closing=clamp(1+(a.v*a.dir-b.v*a.dir)*.022,.9,1.35);
   b.kick*=share*closing;a.kick-=a.dir*stat.push*.16*clamp(2*mB/(mA+mB),.5,1.5);
   b.slide+=clamp(a.s*.5+Math.sin(a.twist)*stat.push*.6,-8,8);b.s=0;
   if(b.hp===0||big)b.vy=Math.max(b.vy,b.hp===0?7.4:move==='burst'?6.1:move==='smash'?4.3:2.6);
   if(m.upper||move==='burst'&&a.sp===2){b.vy=8.7;b.kick*=.57;b.stun=.40;a.vy=3.5}
   if(m.slam||move==='burst'&&a.sp===3){b.vy=6.4;b.kick*=.72}
   if(move==='burst'&&a.sp===0){b.stun=.57;b.kick*=.37}
   if(move==='burst'&&a.sp===4){ // Stampede: low, fast rail launch.
     a.v*=.15;b.kick=a.dir*(edge?20:29);b.vy=edge?2.8:4.25;b.stun=.44;
   }
   if(move==='burst'&&a.sp===5){ // Split Sky: chase the rising target.
     a.v*=.1;a.vy=edge?5.2:8.2;b.vy=edge?8.15:12.3;b.kick*=.285;b.stun=.43;
   }
   if(move==='burst'&&a.sp===6){ // Undertow: ground and stagger to set up a throw.
     b.v=0;b.kick=-a.dir*Math.min(50,12*clearance(a,b));
     b.vy=Math.min(0,b.vy);b.stun=edge?.47:.61;
   }
   b.stagger=b.stun;b.flinch=b.stun;b.blocking=false;b.move=null;b.queued=null;b.combo=b.chain=0;
   a.combo++;a.chain=.68;a.hits++;
   this.freeze=move==='burst'?.093:big?.067:.038;
   if(b.vy>0)b.grounded=false;
   if(a.vy>0)a.grounded=false;
   const ground=b.ground;
   const force=move==='burst'?215:m.slam?190:move==='smash'?113:0;
   const reaction=force?this.shock(b.x,force*(.7+.3*a.size)*(edge?.55:1)):false;
   this.emit('hit',b,{move,dmg,speed:stat.push*share*closing,combo:a.combo,slam:m.slam,upper:m.upper,crack:edge,big,ko:!b.hp,ground,reaction});
   const kind=m.slam?'slam':move;
   const strength=(m.slam?.82:move==='burst'?.85:move==='smash'?.456:m.finisher?.305:.126)
        *(.55+.36*a.size)*(edge?.7:1);
   // If the target is airborne the kick is transmitted through the attacker's feet.
   this.pulse(b,kind,strength,feet?b.x:braced?a.x:b.x,a.dir,feet||braced);
   if(move!=='burst')this.charge(a,charge*1.76);
   if(b.hp)this.charge(b,charge*1.95);
   this.checkFinish(a,b)
 }
 // The hit that makes the loser tiny owns the next sequence. This runs
 // before any queued input or AI intent can steal the finish.
 checkFinish(a,b){
   if(b.hp<=lastStand&&!this.finisher&&!this.pending){
     this.pending={a,b,t:0,ready:false,wait:0};
     this.freeze=Math.min(this.freeze,.075);
     for(const p of [a,b]){p.queued=null;p.move=null;p.blocking=false}
   }
 }
 startFinal(a,b,m){
   const style=m.style&&finals[m.style]?m.style:drawFinal(this.stage);
   const [name,duration,beats]=finals[style],d=a.dir,ring=this.terrain.scale||1;
   const s=(sizeAt(a.hp)+sizeAt(b.hp))*.5,edge=7.6*ring;
   // Set up on a moving section of the real battlefield, leaving space
   // on the attacker's side for the entire lift and follow-through.
   const at=style==='bridge'?5.8:style==='rail'?3.2:style==='freight'?5.4:
     this.stage===0?.35:this.stage===1?4.85:this.stage===2?4.25:this.stage===3?3.2:5.9;
   const landB=d*at*ring,gap=2.42*sizeAt(a.hp)+1.6*sizeAt(b.hp);
   const landA=clamp(landB-d*gap,-edge,edge);
   this.pending=null;this.finisher=true;this.freeze=0;
   this.finalStyle=style;this.finalName=name;
   this.throw={a,b,kind:'finish',style,name,beats,auto:!!m.auto,edge,ring,k:0,t:0,s,step:0,
     x0:a.x,x1:b.x,y0:a.y,startY:b.y+2.5*b.size,sa:a.size,sb:b.size,
     pivot:a.x,base:a.ground,lift:duration,vy:0,cy:b.y+2.5*b.size,
     landA,landB,rad:gap,roll:0,yaw:0,z:0,held:0,tilt:0,drive:0,crouch:0};
   for(const p of [a,b]){
     p.s=p.slide=0;p.move=p.queued=null;p.blocking=false;p.deckSampled=false;
     p.roll=p.deckSpeed=p.kick=p.stun=p.vy=p.v=p.flinch=p.flash=p.pace=p.shimmer=p.squash=0;
   }
   this.emit('grab',a,{kind:'finish',style,name,auto:!!m.auto});
 }
 finaleStep(dt){
   const g=this.throw,{a,b,style,ring,landA,landB,edge}=g,d=a.dir;
   const {sin,cos,PI,max,min}=Math,mix=(x,y,q)=>x+(y-x)*q;
   const k=g.k=min(1,(g.t+=dt)/g.lift);
   const span=(l,h)=>clamp((k-l)/(h-l),0,1);
   const ease=(l,h)=>{const r=span(l,h);return r*r*(3-2*r)};
   const out=(l,h)=>1-(1-span(l,h))**2,arc=(l,h)=>4*span(l,h)*(1-span(l,h));
   const catchUp=ease(0,.17),up=ease(.21,.52),drop=span(.79,1)**2;
   const A=a.size=mix(g.sa,sizeAt(a.hp),catchUp),B=b.size=mix(g.sb,sizeAt(b.hp),catchUp);
   const S=g.s=(A+B)*.5,reach=2.48*A+1.33*B;
   const floor=x=>this.groundAt(x);
   // Glide the whole duel over the middle of the ring for the big finish.
   const pull=Math.exp(-dt*3.2);this.duel.x*=pull;this.duel.z*=pull;a.twist*=pull;b.twist*=pull;
   const high=max(floor(landA),floor(landB));
   const scoop=(1-ease(.19,.32))*ease(.01,.155);
   let ax=landA,ay=floor(ax),X=ax+d*reach,Y=ay+3.16*A+.43*B,
       Z=0,yaw=0,tilt=0,roll=0,grip=1,drive=0,crouch=.62*scoop;
   // Each move has a different center of rotation and release point.
   // Heights follow both live sizes. The camera supplies the spectacle
   // when a miniature wins, without artificially lengthening its limbs.
   switch(style){
     case 'hammer': {
       const wind=ease(.23,.55),lift=out(.33,.66);
       ax-=d*1.23*S*arc(.31,.85);
       ay=mix(floor(ax),high+3.14*S,lift);
       X=ax+d*(reach-.99*A*wind+.41*A*arc(.22,.51));
       Y=ay+(2.92+2.34*wind)*A+(.31+1.20*wind)*B;
       roll=PI*wind;tilt=d*.24*wind;drive=wind;
       break;
     }
     case 'rebound': {
       const first=ease(.21,.32),strike=span(.32,.415)**2,leap=out(.53,.715);
       ax-=d*.8*S*arc(.42,.71);ay=mix(floor(ax),high+3.4*S,leap);
       X=landB-d*.65*S*arc(.415,.72);
       Y=k<.415?mix(ay+3.1*A+.45*B+first*2.06*S,floor(X)+1.16*B,strike):
         mix(floor(X)+1.16*B,high+3.4*S+2.91*A+.25*B,out(.415,.705))+1.48*S*arc(.415,.705);
       grip=1-ease(.3,.39)+ease(.64,.717);roll=PI*(.5*first+2.5*ease(.415,.715));
       tilt=-d*.33*arc(.41,.74);drive=leap;
       break;
     }
     case 'comet': {
       const launch=out(.225,.57),chase=out(.406,.69);
       ax-=d*1.63*S*arc(.27,.71);
       ay=mix(floor(ax),high+5.56*S,chase);
       X=landB+d*.86*S*arc(.225,.716);
       Y=mix(floor(landB)+2.31*A+.94*B,high+5.56*S+3.1*A+.39*B,launch)+1.26*S*arc(.23,.715);
       roll=PI*3*ease(.245,.72);grip=1-ease(.235,.316)+ease(.65,.725);
       tilt=-d*.61*arc(.37,.693);drive=ease(.58,.71);crouch+=.35*arc(.17,.31);
       break;
     }
     case 'bridge': {
       const heave=ease(.24,.57);
       ax=landA-d*min(3.47*ring,3.4*S)*(1-ease(.35,.885));
       ay=mix(floor(ax),max(high,floor(ax))+2.74*S,heave);
       X=ax+d*(reach-.53*A*heave);Y=ay+(2.86+1.77*heave)*A+1.11*B;
       yaw=2*PI*d*ease(.18,.61);Z=-d*reach*sin(yaw);X=ax+(X-ax)*cos(yaw);
       roll=PI*1.5*heave;drive=heave;grip=1-ease(.7,.82);
       break;
     }
     case 'orbit': {
       const r=ease(.18,.737),rise=out(.255,.713);
       yaw=d*PI*4*r;ay=mix(floor(ax),high+4.79*S,rise);
       const radius=reach+.61*S*sin(PI*r);
       X=ax+d*radius*cos(yaw);Z=-d*radius*sin(yaw);
       Y=ay+3.23*A+.53*B+S*(.83*sin(PI*4*r)+.89*r);
       roll=PI*3*r;tilt=.13*d*sin(yaw);drive=rise;break;
     }
     case 'wheel': {
       const r=ease(.19,.747),leap=out(.21,.47);
       ax=landA-d*min(3.14*S,2.8*ring)*(1-r);
       ay=mix(floor(ax),high+3.46*S,leap)+1.94*S*arc(.22,.72);
       const angle=2*PI*r;
       X=ax+d*reach*cos(angle);Y=ay+2.83*A+.42*B+reach*sin(angle);
       roll=angle+PI*r;tilt=d*angle;drive=ease(.54,.75);break;
     }
     case 'geyser': {
       const sink=span(.19,.304)**2,rise=out(.304,.62),chase=ease(.42,.675);
       ay=mix(floor(ax),high+4.29*S,chase);
       X=landB+d*S*.39*sin(13*k)*arc(.304,.695);
       Y=mix(mix(floor(X)+3*A+.5*B,floor(X)+1.21*B,sink),high+4.29*S+3.35*A+.72*B,rise)+1.85*S*arc(.304,.695);
       grip=1-ease(.215,.31)+ease(.61,.7);roll=PI*(.5*sink+2.5*rise);
       yaw=d*2*PI*ease(.355,.668);drive=ease(.57,.69);break;
     }
     case 'whip': {
       const r=ease(.195,.516),snap=ease(.53,.744),theta=2.58*(r-snap);
       ay=mix(floor(ax),high+2.07*S,r);
       X=ax+d*reach*cos(theta);Y=ay+3.13*A+.58*B+reach*sin(theta);
       Z=.51*S*sin(theta);roll=theta+PI*snap;
       tilt=d*.61*(r-snap);drive=snap;break;
     }
     case 'rail': {
       const cast=out(.222,.458),bounce=out(.458,.703),dash=ease(.508,.707);
       ax=landA-d*1.27*S*(1-dash);ay=mix(floor(ax),high+1.49*S,dash);
       X=mix(ax+d*reach,d*edge,cast-bounce);
       Y=mix(floor(landA)+2.94*A+.51*B,max(floor(d*edge),high)+2.65*S,cast)
         +1.46*S*arc(.222,.458)+2.2*S*arc(.458,.703);
       Y=mix(Y,ay+3.0*A+.59*B,bounce);
       roll=PI*(2*cast-bounce);grip=1-ease(.219,.27)+ease(.645,.708);
       drive=dash;tilt=d*.29*arc(.46,.704);break;
     }
     case 'freight': {
       const slide=ease(.179,.544),launch=out(.511,.714);
       const travel=min(8.2*ring,6.91*S,max(0,edge+landA*d-.25));
       ax=landA-d*travel*(1-slide);ay=floor(ax);
       X=ax+d*reach;Y=mix(ay+3.04*A+.75*B,floor(X)+1.19*B,ease(.178,.25));
       ay=mix(ay,high+2.43*S,launch);
       Y=mix(Y,ay+4.36*A+.92*B,launch);
       roll=PI*(.5*slide+1.5*launch);tilt=-d*.42*arc(.2,.535);
       crouch+=.79*ease(.174,.25)*(1-launch);drive=launch;break;
     }
   }
   // The last beat holds at the apex before a uniformly accelerating drive
   // to the current deck height. Follow the true impact plane, including lifts.
   const flat=style==='bridge'||style==='freight',offset=(flat?1.26:2.47)*B;
   if(k>=.79&&!g.falling){
     g.falling=true;g.release=g.cy;g.fromB=b.x;g.fromA=a.x;g.fromY=a.y;
     g.fromZ=g.z;g.turn=g.roll;g.lean=g.tilt;
   }
   if(g.falling){
     const swing=ease(.79,.942);
     ax=mix(g.fromA,landA,drop);ay=mix(g.fromY,floor(ax),drop);
     X=mix(g.fromB,landB,swing);Z=g.fromZ*(1-swing);
     Y=mix(g.release,floor(landB)+offset,drop);
     const halfTurns=flat?Math.round(g.turn/PI-.5)+.5:Math.round(g.turn/PI);
     roll=mix(g.turn,PI*halfTurns,swing);
     tilt=mix(g.lean,Math.round(g.lean/(2*PI))*2*PI-d*.34,drop);
     grip*=1-ease(.792,.914);drive=1;crouch+=.66*drop;
   }
   a.x=clamp(mix(g.x0,ax,catchUp),-edge,edge);
   b.x=clamp(mix(g.x1,X,catchUp),-edge,edge);
   a.ground=floor(a.x);b.ground=floor(b.x);
   a.y=max(a.ground,mix(g.y0,ay,catchUp)+.49*S*arc(0,.17));
   const minHeight=(k>.94?offset:1.15*B);
   const cy=max(b.ground+minHeight,mix(g.startY,Y,catchUp));
   g.vy=(cy-g.cy)/dt;g.cy=cy;g.z=Z*catchUp;g.pivot=a.x;g.base=a.ground;
   g.yaw=yaw;g.tilt=tilt;g.roll=roll;g.held=catchUp*grip;g.drive=drive;g.crouch=crouch;
   b.y=max(b.ground,cy-2.5*B);b.grounded=false;a.grounded=a.y<=a.ground;
   while(g.step<g.beats.length&&k>=g.beats[g.step][0]){
     const [,beat]=g.beats[g.step++],bounce=beat==='bounce';
     const contact=bounce&&style!=='rail';
     if(contact)this.pulse(b,'slam',.71,b.x,d);
     else if(bounce)this.pulse(b,'wall',.81,b.x,-d,false);
     this.emit('cue',b,{style,beat,x:b.x,y:contact?b.ground+.21*B:g.cy,z:g.z,contact});
   }
   if(k<1)return;
   const v=max(0,2*(g.release-b.ground-offset)/(.21*g.lift));
   const impact=Math.hypot(v,15+6.2*A),energy=.5*(.54+.46*fraction(b.hp))*impact**2;
   const ground=b.ground,dmg=b.hp;
   // All ten finales share this one contact, after the last cue and fall.
   // Capture the pose before the impact can move or collapse the deck.
   this.contact={age:0,a,b,A:a.size,B:b.size,cy:g.cy,style,x:b.x,ground,z:g.z,yaw,roll};
   b.hp=0;b.stun=b.stagger=b.flinch=.49;b.flash=b.roll=0;
   b.y=ground;b.vy=b.kick=b.combo=b.chain=0;
   a.hits++;a.combo++;a.stun=.18;a.squash=.22;a.kick=-d*impact*.054*S;a.y=a.ground;
   const reaction=this.shock(b.x,energy);
   this.emit('hit',b,{move:'grab',kind:'finish',style,dmg,combo:a.combo,big:true,ko:true,energy,impact,ground,reaction,contact:this.contact});
   this.pulse(b,'finish',1.4,b.x,d);
   this.throw=null;this.over=true;this.winner=a.side;this.emit('ko',b)
 }
 grab(a,b,m){
   if(m.kind==='finish'){this.startFinal(a,b,m);return}
   if((b.y-b.ground>.56||b.move?.type==='burst'&&!b.move.done))return;
   const kind=m.kind,spin=kind==='spin',pile=kind==='pile',s=Math.max(.60,(a.size+b.size)/2);
   const width=this.terrain.scale||1,edge=this.edgeAt(7.6),room=Math.max(0,edge-2.1*width);
   const pivot=clamp(a.x*.68+b.x*.32,-room,room);
   const base=Math.max(a.ground,b.ground,this.groundAt(pivot));
   const release=base+(spin?4.88*s:pile?6.65*s:6.92*s);
   const rad=spin?3.14*s:1.83*s;
   const bx=pivot+a.dir*(rad+(pile?0:.7*s)),ax=pivot-a.dir*.3*s;
   const gap=Math.max(1.41*(a.size+b.size)+.13,Math.abs(bx-ax));
   const center=clamp((bx+ax)*.5,-edge+gap*.5,edge-gap*.5);
   this.throw={a,b,edge,t:0,kind,spin,pile,s,x0:a.x,x1:b.x,y0:a.y,startY:b.y+2.55*b.size,
     pivot,base,lift:spin?.95:pile?.69:.58,vy:0,roll:0,yaw:0,z:0,rad,
     landA:center-a.dir*gap*.5,landB:center+a.dir*gap*.5,release,cy:b.y+2.55*b.size};
   a.grabLock=2.65;
   for(const p of [a,b]){p.s=p.slide=p.twist=0;p.move=null;p.deckSpeed=p.kick=p.stun=p.vy=p.v=p.flinch=p.flash=p.pace=p.shimmer=0;p.queued=null;p.blocking=false;p.deckSampled=false}
   this.emit('grab',a,{kind});
 }
 wrestle(dt){
   if(this.throw.kind==='finish'){this.finaleStep(dt);return}
   const g=this.throw,{a,b,s,spin,pile,pivot,base,rad}=g;
   const k=Math.min(1,(g.t+=dt)/g.lift),ease=x=>x*x*(3-2*x),r=ease(k),catchup=ease(Math.min(1,k*3));
   const offset=(spin?1.42:pile?2.52:1.21)*b.size;
   const liftA=(spin?.52:pile?2.91:1.45)*s;
   if(k<1){
       const turns=spin?2:pile?1:0;
       g.yaw=Math.PI*2*turns*r;
       g.roll=(pile?Math.PI:Math.PI*.5)*(spin?catchup:r);
       a.x=g.x0+(pivot-g.x0)*catchup;
       b.x=g.x1+(a.x+a.dir*rad*Math.cos(g.yaw)-g.x1)*catchup;
       g.z=-a.dir*rad*Math.sin(g.yaw)*catchup;
       a.y=g.y0+(base-g.y0)*catchup+liftA*r;
       g.cy=g.startY+(g.release-g.startY)*(1-(1-k)**2);
       if(spin)g.cy+=Math.sin(k*4*Math.PI)*.38*s;
       if(Math.floor(k*turns*2)>Math.floor((k-dt/g.lift)*turns*2))this.emit('heavySwing',a);
     b.x=clamp(b.x,-g.edge,g.edge);
     a.ground=this.groundAt(a.x);b.ground=this.groundAt(b.x);
     a.y=Math.max(a.ground,a.y);a.grounded=a.y<=a.ground;
     g.cy=Math.max(g.cy,b.ground+offset);
     b.y=Math.max(b.ground,g.cy-2.55*b.size);b.grounded=false;
     return;
   }
   if(!g.falling){
     g.falling=true;
     g.yaw=2*Math.PI*(spin?2:pile?1:0);g.roll=pile?Math.PI:Math.PI*.5;g.z=0;
     g.release=Math.max(g.release,g.cy,this.groundAt(g.landB)+offset+.06);
     g.cy=g.release;g.vy=-(spin?8:pile?10:13)*(.73+.27*a.size);
     g.fromB=clamp(pivot+a.dir*rad,-g.edge,g.edge);
     g.floor=this.groundAt(g.landB)+offset;
     this.emit('heavySwing',a)
   }
   const prev=g.cy,acc=34,speed0=g.vy;
   g.cy+=speed0*dt-.5*acc*dt*dt;g.vy-=acc*dt;
   // Recompute the actual landing plane every step. Throwing down a ledge
   // extends free fall, while an ascending piston catches the target sooner.
   const surface=this.groundAt(g.landB)+offset;
   const fall=clamp((g.release-g.cy)/Math.max(.01,g.release-surface),0,1);
   // Drive the victim clear of the edge before the final free fall.
   const sweep=1-(1-Math.min(1,fall*2.5))**2;
   a.x=pivot+(g.landA-pivot)*fall;b.x=g.fromB+(g.landB-g.fromB)*sweep;
   a.ground=this.groundAt(a.x);b.ground=this.groundAt(b.x);
   a.y=a.ground+Math.max(0,base+liftA-a.ground)*(1-fall);a.grounded=fall===1;
   b.y=Math.max(b.ground,g.cy-2.55*b.size);b.grounded=false;
   if(g.cy>surface){g.floor=surface;return}
   g.cy=surface;
   // Solve the contact velocity relative to the moving deck, without
   // counting the fraction of a fixed step spent beyond the floor.
   const deckVelocity=clamp((surface-g.floor)/dt,-8,8);
   const impact=Math.sqrt(Math.max(0,(speed0-deckVelocity)**2+2*acc*(prev-g.floor)));
   const mass=.5+.5*armorLoad(b.hp)/100,rotEnergy=spin?.5*mass*(Math.PI*4*rad/g.lift*.44)**2:0;
   const energy=.5*mass*impact*impact+rotEnergy;
   const transfer=(pile?1.19:spin?.90:1)*(.89+.11*a.size);
   const loss=Math.round(8+energy*.044*transfer);
   const power=Math.round(loss*a.traits[1]/b.traits[2]*(a.side&&!this.local?graded([.7,.9,1],this.level):1));
   const dmg=this.loss(a,b,power);
   const charge=Math.min(armorLoad(b.hp),power);
   b.hp-=dmg;b.stun=b.stagger=b.flinch=.49;b.vy=Math.max(0,impact*.325+deckVelocity);b.kick=impact*(spin?.72:pile?.29:.54)*a.dir;
   b.flash=.18;b.y=b.ground;b.roll=g.roll;b.combo=b.chain=0;
   a.hits++;a.combo++;a.chain=.74;a.stun=.24;a.squash=.25;a.kick=-a.dir*impact*.13;a.y=a.ground;
   this.freeze=.113;
   const ground=b.ground,reaction=this.shock(b.x,energy);
   if(dmg)this.emit('hit',b,{move:'grab',dmg,combo:a.combo,kind:g.kind,big:true,ko:!b.hp,energy,impact,ground,reaction});
   this.pulse(b,'grab',clamp(.33+energy*transfer*.0027,.56,1.26),b.x,a.dir);
   this.charge(a,charge*1.8);if(b.hp)this.charge(b,charge*2.15);
   this.throw=null;
   this.checkFinish(a,b)
 }
 advance(dt,input){
   if(this.over)return;
   if(this.pending){
     if(this.freeze>0){this.freeze-=dt;return}
     // The loser first melts all the way down to its last brick. The finisher
     // stays locked until that final form has landed and stopped shrinking.
     const q=this.pending;this.time+=dt;this.terrain.tick(dt);q.t+=dt;
     const {a,b}=q,edge=this.edgeAt(7.6);
     for(const p of this.bots){
       resizeBody(p,dt,p===b?3.9:4.3);
       p.flash=Math.max(0,p.flash-dt);p.stun=Math.max(0,p.stun-dt);
       p.pace*=Math.exp(-9*dt);p.v*=Math.exp(-9*dt);p.s*=Math.exp(-9*dt);p.twist*=Math.exp(-7*dt);
       p.x=clamp(p.x+(p.kick+p.v)*dt,-edge,edge);p.kick*=Math.exp(-6*dt);
       this.gravity(p,dt,34,false)
     }
     b.flinch=b.stagger=Math.max(b.flinch-dt,.1+.05*Math.sin(this.time*9));
     this.resizeArena(dt);this.turn(dt);
     if(!q.ready){
       if(q.t>.8&&b.grounded&&Math.abs(b.size-sizeAt(b.hp))<.012&&Math.abs(b.sizeV)<.05){q.ready=true;this.emit('finishready',a)}
       return
     }
     q.wait+=dt;
     const human=!a.side||this.local,c=input[a.side]||{};
     if(human?(c.finish||c.jab||c.smash||c.grab||c.burst||q.wait>3.2):q.wait>.5)
       this.startFinal(a,b,{auto:!human});
     return
   }
   if(this.freeze>0){this.freeze-=dt;return}
   this.time+=dt;this.terrain.tick(dt);
   if(this.throw){this.wrestle(dt);return}
   const [a,b]=this.bots;
   this.support(a,dt);this.support(b,dt);
   if(!this.local&&(this.wait-=dt)<=0)this.intent=this.ai();
   this.control(a,b,this.steer(input[0]),dt);this.control(b,a,this.local?this.steer(input[1]):this.intent,dt);
   this.resizeArena(dt);
   const edge=this.edgeAt(7.65);
   let gap=1.41*(a.size+b.size)+.13;
   if(b.x-a.x<gap){
     const mid=clamp((a.x+b.x)/2,-edge+gap/2,edge-gap/2);
     a.x=mid-gap/2;b.x=mid+gap/2;
   }
   this.rail(a,edge);this.rail(b,edge);
   a.x=Math.max(-edge,a.x);b.x=Math.min(edge,b.x);
   this.turn(dt);
   this.gravity(a,dt);this.gravity(b,dt);
   // Resolve simultaneous swings by time to contact. Alternate ties across frames.
   const first=((this.time*100)|0)%2;
   for(const k of [first,1-first]){
     const p=this.bots[k],m=p.move;
     if(m&&!m.done&&m.t>=m.wind){m.done=true;this.strike(p,this.bots[1-k],m);if(this.over||this.pending||this.throw)break}
   }
 }
 // Convert wall time once for the entire shot, including the deck, sparks
 // and loose armor. The simulation still measures velocity in world seconds.
 filmDelta(dt){
   const smooth=(t,a,b)=>{const q=clamp((t-a)/(b-a),0,1);return q*q*(3-2*q)};
   if(this.pending&&!this.pending.ready)return dt*(.3+.7*smooth(this.pending.t,.1,.75));
   if(!this.finisher)return dt;
   if(this.over){
     const age=this.contact?.age??1;
     return dt*(.075+.72*smooth(age,.1,.5))
   }
   const t=this.throw?.k||0;
   const grip=smooth(t,.09,.15)*(1-smooth(t,.23,.31));
   const peak=smooth(t,.55,.67)*(1-smooth(t,.79,.85));
   const fall=smooth(t,.83,.95);
   return dt*(1-.52*grip-.79*peak-.87*fall)
 }
 finish(dt){
   if(this.contact)this.contact.age+=dt;
   this.terrain.tick(dt);
   const w=this.bots[this.winner],b=this.bots[1-this.winner];
   const edge=this.edgeAt(7.75);
   for(let a of this.bots){
     // Only loose bricks land after the breakup. No second, invisible body hit.
     if(!a.hp)continue;
     resizeBody(a,dt);a.twist*=Math.exp(-dt*5);
     a.stun=Math.max(0,a.stun-dt);a.flash=Math.max(0,a.flash-dt);a.shimmer=0;
     a.x=clamp(a.x+a.kick*dt,-edge,edge);a.kick*=Math.exp(-dt*6);
     this.rail(a,edge);this.gravity(a,dt,24,false);
     a.pace*=Math.exp(-dt*11);
     if(a.move&&(a.move.t+=dt)>a.move.total)a.move=null;
   }
   this.resizeArena(dt);
   w.stun=0;b.flinch=Math.max(0,b.flinch-dt);
 }
}
Battle.autoAt=lastStand;Battle.maxArmor=maxArmor;Battle.finishAt=finishAt;Battle.fraction=fraction;
Battle.specials=specials;Battle.sizeAt=sizeAt;Battle.arenaAt=arenaAt;Battle.checkpoints=sizes.slice(0,-1).map(([load])=>load===1?1:Math.round(maxArmor*load/100));
host.Battle=Battle
})(globalThis);
