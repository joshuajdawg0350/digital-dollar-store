/* Brick Bot Beef 2. World-space duel simulation, independent of the camera and renderer. */
(function(host){
'use strict';
const {sin,cos,atan2,hypot,min,max,abs,PI,exp,random}=Math, TAU=2*PI;
const clamp=(v,l=0,h=1)=>max(l,min(h,v)), lerp=(a,b,t)=>a+(b-a)*t;
const angle=d=>atan2(sin(d),cos(d));
const roster=[
 ['Volt','#46eaff','#104df3','Arc Flash'],['Inferno','#ff9e32','#ec2025','Meteor Fist'],
 ['Vex','#53ffce','#962dea','Vortex'],['Titan','#ffdf38','#f68c03','Quake'],['Dreadmaul','#ff4d68','#353b49','World Breaker'],
 ['Jackpot','#ffe14a','#0c8f4e','Triple Seven'],['Gatorback','#a6ff3d','#2f6b1f','Death Roll'],
 ['Siren','#5db4ff','#dfe6f2','Code Red'],['Reaper','#c08bff','#2b2140','Soul Harvest'],
 ['Ronin','#ff5a3c','#8c1420','Thousand Cuts'],['Kongo','#ffa23c','#4a4f5c','Jungle Crush'],['Pharaoh','#ffd84a','#1c49b8','Sand Tomb'],
 ['Blizzard','#9fe8ff','#dff2ff','Whiteout'],['Stinger','#b6ff3c','#6a2fb0','Venom Strike'],['Jester','#ff5fc8','#12a5a0','Last Laugh'],['Omega','#ff5a1f','#16121a','Extinction']
];
const arenas=['Skybreak','Magma Jacks','Gravity Wheel','Floodgates','Avalanche Express','Iron Citadel','Tilt City','Thunder Vault','Kraken Dock','Scrapyard Crusher','Temple of Gold','Crystal Cavern','Carnival Chaos','Moonbreaker','Black Sun Throne'];
const hazards=['Launch vent','Magma piston','Gravity well','Pressure jet','Ice drift','Citadel arc','Tilt shock','Lightning','Tentacle slap','Scrap blast','Dart trap','Crystal burst','Firework','Meteor','Solar arc'];
const finishers=Finals.list;
const grabs=[['bomb','Power Bomb',1.3],['spin','Giant Swing',1.45],['pile','Piledriver',1.35],['bomb','Chokeslam',1.25]];
const legMoves={
 kick:{name:'Front kick',wind:.112,total:.345,reach:2.54,lunge:1.04,damage:12,push:13,split:.67,length:.94,lift:1.48,bounce:.34,carry:3.39,side:.06,force:1.04},
 round:{name:'Roundhouse',wind:.198,total:.49,reach:2.66,lunge:1.13,damage:18,push:17,split:.61,length:1.28,lift:2.13,bounce:.58,carry:2.19,side:2.6,force:1.46},
 sweep:{name:'Leg sweep',low:true,wind:.17,total:.462,reach:2.45,lunge:.79,damage:15,push:8,split:.4,length:1.21,lift:1.86,bounce:.45,carry:1.27,side:-1.86,force:1.34},
 trip:{name:'Heel trip',low:true,wind:.138,total:.425,reach:1.94,lunge:.56,damage:14,push:6,split:.29,length:1.12,lift:.91,bounce:.34,carry:.93,side:1.24,force:1.23}
};
const ease=v=>clamp(v)**2*(3-2*clamp(v));
const warp=[[0,0,.17],[.18,.17,1.6],[.36,.326,.24],[.465,.354,.31],[.67,.63,.16],[.76,.677,1.08],[.84,.79,1.27],[1,1,.68]];
function motionTime(t){
 let i=1;while(i<warp.length-1&&warp[i][0]<t)i++;
 const [x0,y0,k0]=warp[i-1],[x1,y1,k1]=warp[i],span=x1-x0,u=clamp((t-x0)/span);
 return lerp(y0,y1,ease(u))+span*u*(1-u)*((1-u)*k0-u*k1);
}
const moves={
 ...legMoves,
 jab:{wind:.062,total:.193,reach:2.84,lunge:.46,damage:5,push:4.7,stun:.088},
 smash:{wind:.174,total:.425,reach:3.12,lunge:1.26,damage:14,push:17,stun:.241},
 grab:{wind:.116,total:.39,reach:2.24,lunge:.68,damage:18,push:15,stun:.32},
 burst:{wind:.139,total:.525,reach:4.85,lunge:2.52,damage:25,push:26,stun:.35},
 finish:{wind:.13,total:.43,reach:3.62,lunge:1.86}
};
const BOSS_ID=15,BOSS_ZONE=14,REGULAR=4,isBoss=id=>id===4||id===15,veteran=id=>id<9&&id!==4,HP=id=>id===15?300:id===4?220:veteran(id)?170:150,FS=id=>id===15?1.9:id===4?1.7:veteran(id)?1.13:1;
const size=(hp,maxHP=150,full=1)=>.36+(full-.36)*(max(0,hp)/maxHP)**.82;
const sizeOf=b=>size(b.hp,b.maxHP,b.fullSize);
const showdownFinal=10;
// Everyone except the boss can be picked. Rivals climb in this order.
const playable=[0,1,2,3,5,6,7,8,9,10,11,12,13,14],climb=[9,0,11,2,14,5,1,13,7,3,12,6,10,8],LAST=14;
const pace=[1.06,1,1.11,.96,1,1.03,.93,1.13,1.05,1.14,.95,1.02,.93,1.16,1.1,.9],heft=[.96,1.05,.92,1.12,1.3,1.02,1.14,.9,1,.94,1.18,1.03,1.16,.9,.9,1.45];
// Momentum is shared between two real masses, so a stripped bot flies and a
// full suit barely budges.
const massOf=b=>(.24+.76*b.size*b.size)*heft[b.id];
// A critically damped spring turns lost armor into one continuous melt.
function resize(b,dt,k=4.2){
 const to=sizeOf(b);b.sizeV=(b.sizeV||0)+(k*k*(to-b.size)-2*k*(b.sizeV||0))*dt;b.size+=b.sizeV*dt
}
// A KO is a separate blow against a visibly stripped chassis. Armor
// count may fall several frames before the rendered frame shrinks.
const TINY=1;
// Only the last brick counts, and only once the body has finished shrinking.
const isTiny=b=>b.hp>0&&b.hp<=TINY&&(b.size??sizeOf(b))<=sizeOf(b)+.014;
const bothTiny=(a,b)=>isTiny(a)&&isTiny(b);
// Restore a little of the reach lost as both sets of armor shrink.
const range=(a,b,m)=>m.reach*a.size+1.32*b.size+.22+(bothTiny(a,b)&&m!==legMoves.sweep?.5*(2-a.size-b.size):0);
const fighter=(id,side)=>({id,side,x:side?4.55:-4.55,z:0,y:0,yaw:side?-PI/2:PI/2,vx:0,vz:0,vy:0,kx:0,kz:0,hp:HP(id),maxHP:HP(id),fullSize:FS(id),size:FS(id),
 pace:0,walk:0,arm:0,move:null,blocking:false,guardTime:0,flash:0,stun:0,dash:0,dashCD:0,shimmer:0,roll:0,held:false,
 energy:0,combo:0,hits:0,best:0,chain:0,grabCount:0,buffer:null,queued:0,wallCD:0,jumpCD:0});
// A strong winner can lift with one fist. With less armor the finish
// uses the bot's momentum, a rising hit, or a last-brick reversal.
// [minimum remaining bricks, choreography index]
const endings=[[110,0],[95,2],[82,9],[70,1],[60,4],[50,5],[40,7],
               [30,6],[20,3],[10,8],[1,showdownFinal]];
function endingFor(winner){
 if(winner.hp<=1)return showdownFinal;
 return Finals.choose(winner)
}
function previewArmor(id){
 const i=endings.findIndex(row=>row[1]===id);
 if(i<0)return 120;if(i===0)return 150;
 return Math.round((endings[i][0]+endings[i-1][0]-1)*.5)
}
// The former third rival (two wins, 2/5 progress) is the floor.
// Each victory raises speed, reactions, aggression and defense. The
// fourth and final fight reaches the old rank's full difficulty ceiling.
function cpuProfile(rank,wins,ease=1){
 rank=clamp(rank|0,0,2);
 const progress=min(1.18,.2+.8*(max(0,wins)/LAST)**1.3);
 const skill=lerp([.01,.16,.32][rank],[.4,.61,.95][rank],progress*(1.28-.28*progress));
 return {
   open:lerp(1.8,[.74,.45,.3][rank],progress),
   approach:max(.12,lerp([.81,.68,.55][rank],[.41,.27,.2][rank],progress)),
   speed:.58+.42*skill,delay:max(.05,.52-.37*skill+.5*(1-ease)),spread:max(.05,.22-.1*skill+.3*(1-ease)),
   recover:.32-.26*skill,react:.135-.076*skill,
   attack:min(.95,(.43+.42*skill)*ease),defend:min(.72,(.04+.43*skill)*ease),skill
 }
}
class Duel{
 constructor(ids,stage,rank,local,emit=()=>{},cpuWins=0){
   this.bots=ids.map(fighter);this.stage=stage;this.rank=rank;this.local=local;this.emit=emit;
   this.wins0=cpuWins;this.cpu=cpuProfile(rank,cpuWins);this.slow=0;
   // Later rivals also hit harder and are built tougher.
   this.grade=local?0:min(1.35,(max(0,cpuWins)/LAST)**1.3);
   this.time=0;this.aiDelay=this.cpu.approach;this.brain={};this.sidestep=1;this.turn=random()<.5?0:1;
   this.hazards=[];this.freeze=0;this.combo=null;this.winner=null;
   this.showdown=null;this.initiative=null;
   this.terrain=new LivingDeck(stage);
   for(const a of this.bots){
     a.terrain=this.terrain;a.y=a.ground=this.terrain.height(a.x,a.z);a.grounded=true;
     a.airSmash=false;a.lifted=-10;a.lastFall=-10;a.fall=null;
   }
   this.stepPads(0,true);
 }
 weigh(a,b,loss){
   if(this.local||!loss)return loss;
   return Math.max(1,Math.round(loss*(a.side?(this.ease??1)*([.74,.9,.98][this.rank]+.16*this.grade):1/(1+.24*this.grade))))
 }
 // Called once as each bot drops to its last brick, and again when the body
 // has finished shrinking. The second call opens the finisher.
 lastStand(dt){
   for(const b of this.bots){
     if(b.hp!==1||this.winner!==null)continue;
     if(!b.cracked){b.cracked=true;this.slow=.62;this.emit('laststand',{a:this.bots[1-b.side],b})}
     if(!b.ready&&isTiny(b)&&!this.combo){
       b.ready=true;b.stun=max(b.stun,b.side||this.local?1.05:.25);b.move=null;
       this.emit('finishready',{a:this.bots[1-b.side],b})
     }
   }
 }
 checkShowdown(){
   if(this.showdown||this.combo?.finish||this.combo?.finalSweep||!bothTiny(this.bots[0],this.bots[1]))return;
   this.showdown={left:10,initiative:this.initiative};
   // Discard a stale AI retreat or guard. Allow a human reaction window.
   if(!this.local){this.brain={};this.aiDelay=.63-.34*this.cpu.skill}
 }
 contact(side){
   this.initiative=side;
   this.checkShowdown();
   if(this.showdown)this.showdown.initiative=side;
 }
 showdownLeader(){
   const [a,b]=this.bots;
   if(a.hp!==b.hp)return a.hp>b.hp?0:1;
   if(a.hits!==b.hits)return a.hits>b.hits?0:1;
   return this.showdown?.initiative??this.initiative;
 }
 settleShowdown(){
   const side=this.showdownLeader()??(random()<.5?0:1);
   this.freeze=0;
   this.startThrow(this.bots[side],this.bots[1-side],true,false,-1,true);
 }
 lastBlow(a,b,type){
   // Keep the final bricks attached until the cinematic impact.
   if(type!=='finish'){
     a.combo=a.chain?a.combo+1:1;a.hits++;a.best=max(a.best,a.combo);
     this.emit('hit',{a,b,loss:0,move:type,heavy:true,leg:!!legMoves[type]});
   }
   this.startThrow(a,b,true,type==='finish');
 }
 think(a,b,dt){
   this.aiDelay-=dt;
   if(this.aiDelay>0)return this.brain;
   const cpu=this.cpu,L=cpu.skill*2,r=random(),dist=hypot(b.x-a.x,b.z-a.z)||.01,ux=(b.x-a.x)/dist,uz=(b.z-a.z)/dist;
   if(this.showdown){
     // Approach on the actual line of attack, including when a short bot
     // has walked out of reach during the preceding attack's recovery.
     this.aiDelay=.2-.125*cpu.skill;
     const c={x:ux,z:uz};
     if(dist<=range(a,b,moves.finish)){
       if(!b.blocking&&dist<=range(a,b,moves.jab)&&r<.46)c.jab=true;
       else c.finish=true;
     }
     return this.brain=c;
   }
   const reach=2.84*a.size+1.26*b.size+.6;
   // Walk into practice range before the first attack. Leave a clean
   // opening for a player following the live move tip.
   if(this.time<cpu.open){
     this.aiDelay=min(.11,cpu.open-this.time);
     const approach=clamp((dist-reach+.62)*.73);
     return this.brain={x:ux*approach,z:uz*approach};
   }
   if(isBoss(a.id)){
     const enraged=a.hp<a.maxHP*.45, ready=!a.move&&!a.stun&&!a.dash;
     // Keep the telegraphed heavy moves, but don't idle after them.
     // The final rank also governs the boss's reaction speed.
     this.aiDelay=(enraged?.15:.26)+cpu.delay+random()*cpu.spread*.65;
     const c={x:ux*(dist>reach?1:.13),z:uz*(dist>reach?1:.13)};
     if(ready&&dist<max(8,reach+1.0)){
       if(isTiny(b)&&dist<range(a,b,moves.finish)&&r<.42)c.finish=true;
       else if(a.size>.55&&r<.35&&this.time-(a.lastQuake??-10)>(enraged?2.35:3.05-.45*cpu.skill)){
         c.bossMove='quake';c.x=c.z=0;a.lastQuake=this.time;
       }else if(a.size>.55&&r<.7){c.bossMove='ram';}
       else if(r<.85)c.smash=true;else c.sweep=true;
     }else if(ready&&dist<11&&r<.45&&a.size>.55)c.bossMove='ram';
     this.brain={x:c.x,z:c.z};return c;
   }
   this.aiDelay=cpu.delay+random()*cpu.spread;
   if(random()<.27)this.sidestep*=-1;
   const atEdge=hypot(a.x,a.z)>9.2;
   let step=this.sidestep*(dist>reach?(.15+.55*random()):random()*.63),run=dist>reach?1:dist>reach-.65?.48:.1;
   const c={};
   const danger=this.hazards.find(h=>h.warning>.55&&hypot(h.x-a.x,h.z-a.z)<h.r+1);
   if(danger&&random()<.35+L*.25){c.jump=true;run=1}
   else if(dist<reach+1.2&&b.move&&b.move.t>=cpu.react&&b.move.type!=='grab'&&r<cpu.defend){
     if(b.move?.low&&a.grounded&&random()<.34+.23*L){c.jump=true;run=0;step=.32}
     else if(random()<.25&&a.dashCD===0){c.dash=true;run=0;step=this.sidestep}else {c.guard=true;run=-.12}
   }else if(dist<=reach+.9){
     const attack=random();
     if(r<cpu.attack){
       if(isTiny(b)&&r<.19+L*.2)c.finish=true;
       else if(a.energy>=100)c.burst=true;
       else if(this.time-a.lastFall>2.44&&b.grounded&&a.grounded&&
         attack>.55&&attack<.77+.034*L&&dist<3.55*a.size+1.26*b.size){
         if(dist<2.25*a.size+1.26*b.size&&(b.blocking||attack<.6))c.trip=true;
         else if(attack<.66)c.sweep=true;
         else if(attack<.72)c.kick=true;
         else c.round=true;
       }
       else if((b.blocking||attack<.13)&&dist<2.3*a.size+1.4*b.size+.7)c.grab=true;
       else if(attack<.48+.04*L||dist>reach)c.smash=true;
       else c.jab=true;
       step*=.43;
     }else if(r>.93&&!atEdge){run=-.87;step=.42}
     else if(r>.78)c.guard=true;
   }else if(a.energy>=100&&dist<7.3)c.burst=true;
   else if(random()<.12+.11*L&&dist>reach+3)c.dash=true;
   else if(r<.11)c.jump=true;
   c.x=run*ux-step*uz;c.z=run*uz+step*ux;
   if(atEdge){c.x-=a.x*.05;c.z-=a.z*.05}
   // Hold direction and guard between decisions. Each attack is a single
   // press, so longer reaction windows never turn into automatic combos.
   this.brain={x:c.x,z:c.z,guard:c.guard};
   return c;
 }
 stepPads(dt,init=false){
   let t=this.time,cycle=[5.4,4.75,5,4.5,5.2,5.25][this.stage]??4.9;
   for(let n=0;n<2;n++){
     const phase=(t+cycle*.37*n)%cycle,active=phase>cycle-.41,warning=clamp((phase-cycle+1.58)/1.17);
     const theta=t*(.205+.035*(this.stage%6))+n*PI+.65;
     const h=this.hazards[n]??={hit:[false,false]};
     const phaseT=clamp((phase-cycle+1.58)/1.58);
     const reach=this.stage===4?10.2-7*phaseT:this.stage===0?7+1.7*sin(t*1.4):8.5;
     h.x=reach*cos(theta);h.z=reach*sin(theta);h.r=this.stage===2?2.42:1.85;h.warning=warning;
     if(this.stage===2&&warning>.06&&!active){
       for(const a of this.bots){
         const dx=h.x-a.x,dz=h.z-a.z,d=hypot(dx,dz);
         if(d<5.5&&!a.dash&&a.grounded){a.kx+=dt*dx*warning*7;a.kz+=dt*dz*warning*7}
       }
     }
     if(!h.active&&active&&!init){h.hit=[false,false];this.emit('vent',{h})}
     h.active=active;
     if(!active||init)continue;
     for(const a of this.bots){
       let r=hypot(a.x-h.x,a.z-h.z);
       if(r>h.r+.26*a.size||a.dash>.1||a.y-a.ground>.75||h.hit[a.side])continue;
       h.hit[a.side]=true;
       const k=[8,12,17,21,13,14][this.stage]??15;
       a.vy=[16,13,6,10,7,9][this.stage]??11;
       const offset=this.stage===3?1.18:this.stage===4?-.72:0;
       a.kx=-cos(theta+offset)*k;a.kz=-sin(theta+offset)*k;
       a.stun=.13;a.move=null;a.blocking=false;
       const loss=min(a.hp-1,([3,7,4,5,3,4][this.stage]??4));
       a.hp-=loss;a.flash=.72;
       this.checkShowdown();
       this.emit('hit',{a:this.bots[1-a.side],b:a,move:'hazard',source:h,loss,label:hazards[this.stage],heavy:true});
     }
   }
 }
 move(a,b,c,dt){
   const dx=b.x-a.x,dz=b.z-a.z,d=hypot(dx,dz)||.001,theta=atan2(dx,dz);
   for(const k of ['dashCD','jumpCD','wallCD','stun','chain','queued'])a[k]=max(0,a[k]-dt);
   a.flash=max(0,a.flash-6.7*dt);a.shimmer=max(0,a.shimmer-5*dt);
   // A player's finish press is a promise. Hold the last brick in place,
   // sprint to it from anywhere on the deck and land the finisher.
   if(c.finish&&!a.hunt&&!b.hunt&&(a.side===0||this.local)&&isTiny(b)){
     a.hunt=3;if(a.move?.type!=='finish')a.move=null;
   }
   if(a.hunt){
     a.hunt=max(0,a.hunt-dt);
     if(!isTiny(b)||this.winner!==null)a.hunt=0;
     else{
       b.stun=max(b.stun,.15);b.move=null;b.blocking=false;b.dash=0;b.queued=0;
       a.stun=0;a.blocking=false;a.queued=0;
       c={x:dx/d,z:dz/d,locomotion:true,run:true,finish:d<range(a,b,moves.finish)*.92&&b.grounded&&a.grounded};
     }
   }
   resize(a,dt);
   if(a.move&&(a.move.t+=dt)>=a.move.total)a.move=null;
   a.dash=max(0,a.dash-dt/.16);
   let x=c.x||0,z=c.z||0,n=max(1,hypot(x,z));x/=n;z/=n;
   const lock=a.move&&!a.move.done&&a.move.type!=='burst'&&a.move.t>a.move.wind*.38;
   const turnRate=a.stun?2:a.blocking?5.1:lock?1.2:19;
   a.yaw+=clamp(angle(theta-a.yaw),-turnRate*dt,turnRate*dt);
   // Let a slightly later right lever complete a low combination before
   // the sweeping boot reaches the opponent. Never cancel an impact.
   if(a.move?.type==='sweep'&&!a.move.done&&a.move.t<.108&&c.pair&&(c.trip||c.grab||c.dash)){
     a.move=null;a.arm=1-a.arm;a.queued=0;
   }
   const ready=!a.stun&&!a.move&&!a.dash;
   const forward=(x*dx+z*dz)/d;
   a.running=!!(c.run&&hypot(x,z)>.45&&!a.stun);
   a.runCharge=a.running&&forward>.45?min(.30,(a.runCharge||0)+dt):max(0,(a.runCharge||0)-dt*2);
   a.hyperCD=max(0,(a.hyperCD||0)-dt);
   a.duck=!!(c.duck&&ready&&a.grounded);
   const requested=c.bossMove?(c.bossMove==='quake'?'burst':'smash'):c.finish&&isTiny(b)?'finish':(c.burst||c.finish)&&a.energy>=100?'burst':c.trip?'trip':c.sweep?'sweep':c.round?'round':c.kick?'kick':c.grab?'grab':c.smash?'smash':c.jab?'jab':null;
   if(requested){
     a.buffer=requested;a.bufferSlam=!!c.slam;a.bufferHyper=!!(a.running&&forward>.45&&!a.hyperCD&&['jab','smash','kick'].includes(requested));a.bossBuffer=c.bossMove||null;
     // A small fighter can be recovering from a previous hit when the
     // single down-flick arrives. Keep it until the next planted step.
     a.queued=requested==='sweep'&&min(a.size,b.size)<.56?.22:.117;
     a.launch=!!c.aerial
   }
   a.blocking=!!(c.guard&&ready&&a.grounded);
   if(a.blocking){a.guardTime+=dt;a.queued=0}else a.guardTime=0;
   if(ready&&c.dash&&!a.dashCD){
     let m=hypot(x,z);
     a.dashX=m>.12?x/m:dx/d;a.dashZ=m>.12?z/m:dz/d;
     a.dash=1;a.dashCD=.64;a.blocking=false;a.shimmer=.77;
     this.emit('dash',{a});
   }else if(ready&&!a.blocking){
     if((c.jump||a.queued&&a.launch)&&a.grounded&&!a.jumpCD){a.vy=14.5;a.grounded=false;a.jumpCD=.72;this.emit('jump',{a})}
     if(a.queued&&(!legMoves[a.buffer]?.low||a.grounded)){
       let type=a.buffer;
       if(type==='finish'&&!isTiny(b)||type==='burst'&&a.energy<100&&!a.bossBuffer)type='jab';
       a.arm=1-a.arm;
       const flying=a.launch&&!a.grounded;
       if(type==='smash'&&!a.grounded&&(a.y>a.ground+.21||flying)){
         a.airSmash=true;
         if(a.y>a.ground+.21)a.vy=Math.min(a.vy,-11)
       }
       a.move={...moves[type],type,flying,t:0,done:false,slam:type==='smash'&&a.bufferSlam,upper:type==='smash'&&!a.bufferSlam&&!!a.arm};
       if(a.bufferHyper&&['jab','kick','smash'].includes(type)&&!a.hyperCD){
         const m=a.move; m.hyper=true;m.slam=type==='smash';m.upper=false;
         m.wind=max(.13,m.wind*1.1);m.total=max(m.wind+.19,m.total*1.17);
         m.lunge+=1.68;m.reach+=.64;const rush=clamp(hypot(a.vx,a.vz)/11);m.damage=Math.round(m.damage*(1.5+.35*rush)+3);m.push*=1.45+.35*rush;m.stun=max(.24,m.stun||0);
         a.shimmer=1;a.hyperCD=.60;a.runCharge=0;
       }
       if(a.move.slam&&!a.move.hyper){a.move.wind=max(.21,a.move.wind);a.move.total=max(.47,a.move.total);a.move.damage+=2}
       a.duck=false;a.bufferHyper=false;a.bufferSlam=false;
       if(a.bossBuffer&&isBoss(a.id)){
         a.move.bossMove=a.bossBuffer;
         if(a.bossBuffer==='quake')Object.assign(a.move,{wind:.71,total:1.28,lunge:0,reach:4.8,damage:20,push:19});
         else Object.assign(a.move,{wind:.42,total:.89,lunge:3.8,reach:3.44,damage:19,push:23,upper:false});
         a.bossBuffer=null;
       }
       if(c.pair&&type==='grab')a.move.lunge+=.42;
       if(flying){
         a.move.lunge+=.7*a.size;
         if(type==='smash')a.move.wind=.205;
       }
       if(type==='burst'){a.energy=0;a.shimmer=1}
       this.emit('swing',{a,move:type});a.queued=0;
     }
   }
   if(a.airSmash&&a.move?.flying&&a.move.t>.09&&a.vy>0)a.vy=-14;
   let speed=(9.65+(1-a.size)*2.35)*(isBoss(a.id)?a.hp<105?.92:.75:pace[a.id])*(a.stun?0:a.blocking?.4:a.move?.54:1);
   if(c.locomotion)speed*=a.duck?.2:a.running?1.25:.68;
   if(a.move?.hyper)speed*=1.16;
   if(a.hunt)speed*=1.55;
   if(a.side&&!this.local)speed*=this.cpu.speed;
   let smooth=1-exp(-dt*(!a.grounded?11:34));
   a.vx=lerp(a.vx,x*speed,smooth);a.vz=lerp(a.vz,z*speed,smooth);
   a.pace=clamp(hypot(a.vx,a.vz)/8);a.walk+=dt*(a.pace*15+1.2);
   let vx=a.vx,vz=a.vz;
   if(a.dash){vx=a.dashX*(18+14*a.dash);vz=a.dashZ*(18+14*a.dash)}
   if(a.move&&!a.move.done){
     const m=a.move,sweep=m.type==='sweep';
     // Compensate for a shorter shin and smaller target with a real slide
     // along the deck. Never award a hit to a boot that stopped short.
     const gap=sweep?1.515+.305*min(a.size,b.size):legMoves[m.type]?(m.type==='trip'?1.63:1.82):1.52;
     const reach=sweep?min(3.1,m.lunge+2.9*(1-a.size)+1.35*(1-b.size)):m.lunge*(.65+.35*a.size);
     const speed=min(reach/m.wind,max(0,d-gap*(a.size+b.size))/dt);
     vx+=sin(a.yaw)*speed;vz+=cos(a.yaw)*speed;
   }
   if(a.grounded&&this.stage===2){
     // Sliding momentum comes from the wheel normal, in world space.
     const drift=dt*(a.blocking?6:22);
     a.kx-=this.terrain.h[0]*drift;a.kz-=this.terrain.h[1]*drift;
   }
   a.x+=(vx+a.kx)*dt;a.z+=(vz+a.kz)*dt;
   const shove=this.terrain.carry(a,dt);
   if(shove&&!this.combo&&a.dash<=.1){
     a.kx=shove.kx||a.kx;a.kz=shove.kz||a.kz;a.vy=shove.vy;a.grounded=false;a.lifted=this.time;
     const loss=min(a.hp-1,shove.loss);
     if(loss>0){a.hp-=loss;a.stun=.16;a.move=null;a.blocking=false;a.flash=.8;this.freeze=.05;this.checkShowdown();
       this.emit('hit',{a:this.bots[1-a.side],b:a,move:'hazard',source:this.terrain.lastHit,loss,label:shove.label,heavy:true})}
     else this.emit('jump',{a});
   }
   a.kx*=exp(-dt*5.2);a.kz*=exp(-dt*5.2);
 }
 shock(x,z,power,yaw,fin=false){
   const hit=this.terrain.impact(x,z,power,yaw,fin);
   if(hit)this.emit('deck',{hit,fin});
 }
 support(a,dt,after=false){
   const terrain=this.terrain,ground=terrain.height(a.x,a.z);
   const planted=a.grounded&&a.vy<=0;
   a.ground=ground;
   const h=terrain.lastHit;
   // A piston is a springboard, even if the other bot caused the reversal.
   if(!after&&h&&h.age<.32&&this.stage===1&&planted&&this.time-a.lifted>.5&&
      hypot(a.x+h.x,a.z+h.z)<3.64&&terrain.to[(h.index+2)%4]-terrain.from[(h.index+2)%4]>.56){
     a.vy=13;a.grounded=false;a.lifted=this.time;this.emit('jump',{a});
   }else if(planted){
     a.y=ground;a.vy=0;return;
   }
   a.grounded=false;
   a.vy-=(this.stage===13?19:40)*dt;a.y+=a.vy*dt;
   if(a.y<=ground){
     if(a.vy<-9&&!after)this.emit('land',{a});
     a.vy=0;a.y=ground;a.grounded=true;
     if(a.airSmash&&!after)this.shock(a.x,a.z,1.34,a.yaw);
     a.airSmash=false;
   }
 }
 clampEdge(a){
   const r=hypot(a.x,a.z)||.001;
   // Draw both bots into striking range before the deadline. Release the
   // constraint as soon as the stunt starts so it can use the full deck.
   let limit=12.48-1.17*a.size;
   if(this.showdown&&this.showdown.left<4)limit=lerp(limit,1,ease((4-this.showdown.left)/3.25));
   if(r<=limit)return;
   const nx=a.x/r,nz=a.z/r;a.x=nx*limit;a.z=nz*limit;
   const impulse=a.kx*nx+a.kz*nz;
   if(impulse>0){
     a.kx-=nx*impulse*1.48;a.kz-=nz*impulse*1.48;
     if(impulse>7&&!a.wallCD){a.wallCD=.28;this.emit('wall',{a,impulse})}
   }
 }
 // A kick is a single attack with two damage events. Armor lost on
 // landing is reserved here, never deducted until the deck is touched.
 startFall(a,b,type,finalSweep=false){
   const m=legMoves[type],dx=b.x-a.x,dz=b.z-a.z,d=hypot(dx,dz)||.001;
   const factor=this.weigh(a,b,100)/100;
   const hyper=a.move?.hyper,attack=hyper?a.move:m;
   const amount=min(b.hp-1,Math.round(attack.damage*factor));
   const first=min(amount,Math.round(amount*m.split));
   const now=this.time,repeat=!finalSweep&&now-a.lastFall<2.15;
   a.lastFall=now;
   // Lock the deciding hit now. The clock and AI cannot interrupt the
   // knockdown, even if this sweep connected on the very last tick.
   if(finalSweep)this.showdown=null;
   const q=this.combo={a,b,type,hyper,knockdown:true,finalSweep,finish:false,theta:atan2(dx,dz),
     t:0,u:0,rate:.15,duration:m.length*(repeat?.63:1),repeat,
     ax:a.x,az:a.z,ay:max(0,a.y-a.ground),bx:b.x,bz:b.z,by:max(0,b.y-b.ground),
     startYaw:b.yaw,dx:dx/d,dz:dz/d,sign:a.arm?1:-1,scale:(a.size+b.size)*.5,
     carry:clamp(2*massOf(a)/(massOf(a)+massOf(b)),.72,1.45)*(1+min(.5,hypot(a.vx,a.vz)*.026)),
     from:b.size,landing:amount-first,landed:false,total:amount};
   a.move.t=a.move.wind;
   for(const p of [a,b]){
     p.pace=p.stun=p.kx=p.kz=p.vy=p.vx=p.vz=p.dash=p.queued=p.shimmer=p.guardTime=0;
     p.blocking=p.airSmash=false;
   }
   b.held=true;b.move=null;b.grounded=false;b.flash=.185;
   b.fall={u:0,type,prone:0};b.roll=b.bank=b.tumble=0;
   a.combo=a.chain?a.combo+1:1;a.chain=.61;a.hits++;a.best=max(a.best,a.combo);
   b.hp-=first;
   this.contact(a.side);
   a.energy=min(100,a.energy+first*1.62);b.energy=min(100,b.energy+first*1.83);
   this.emit('hit',{a,b,move:type,loss:first,heavy:true,leg:true,label:hyper?'Hyper kick':m.name});
 }
 fallStep(dt){
   const q=this.combo,{a,b,type,sign}=q,m=legMoves[type];
   q.t+=dt;
   const t=clamp(q.t/q.duration),prev=q.u;
   // Cubic time warp. Let the foot follow through, suspend the opponent
   // near the apex, accelerate into impact and linger on the first bounce.
   const u=q.u=motionTime(t);
   q.rate=clamp((u-prev)*q.duration/dt,.10,1.7);
   const fly=clamp(u/.63),bounce=clamp((u-.63)/.16),stand=ease((u-.805)/.195);
   const turn=ease((u-.025)/.56),side=type==='round'||type==='sweep';
   const prone=ease((u-.31)/.30)*(1-stand);
   resize(b,dt*clamp(q.rate,.35,1));
   const groundHit=4*bounce*(1-bounce);
   // Track a low ankle hook, a lateral spin, or a straight launch in
   // the fight's local axes. Rebound away from an arena wall on contact.
   let forward=m.carry*q.carry*(q.hyper?1.45:1)*(1-(1-fly)**1.44)+.35*ease(bounce);
   let lateral=sign*(m.side*turn+.31*sin(PI*fly))*q.scale;
   if(type==='trip')forward-=.32*sin(fly*PI*1.6);
   if(type==='sweep')forward+=.28*sin(fly*PI);
   const x=q.bx+q.scale*q.dx*forward+q.dz*lateral,z=q.bz+q.scale*q.dz*forward-q.dx*lateral;
   const r=hypot(x,z)||1,limit=12.48-1.17*b.size;
   const pull=max(0,r-limit);
   if(!q.wall&&pull>.04){
     q.wall=true;this.emit('wall',{a:b});
   }
   b.x=x-1.27*pull*x/r;b.z=z-1.27*pull*z/r;
   const thrust=.26*sin(PI*clamp(u/.52))-.29*turn;
   a.x=q.ax+thrust*q.dx*a.size;a.z=q.az+thrust*q.dz*a.size;
   this.clampEdge(a);this.clampEdge(b);
   // Don't let a corner push a prone fighter through the standing one.
   let distance=hypot(b.x-a.x,b.z-a.z),gap=1.518*(a.size+b.size)+.55*prone*b.size;
   if(distance<gap){
     const nx=distance>.01?(b.x-a.x)/distance:q.dx,nz=distance>.01?(b.z-a.z)/distance:q.dz;
     a.x-=nx*(gap-distance);a.z-=nz*(gap-distance);this.clampEdge(a);
   }
   a.ground=this.terrain.height(a.x,a.z);b.ground=this.terrain.height(b.x,b.z);
   a.y=a.ground+q.ay*(1-ease(u/.53));
   a.grounded=a.y<=a.ground+.001;
   const flight=m.lift*(q.hyper?1.35:1)*q.scale*4*fly*(1-fly);
   b.y=b.ground+q.by*(1-fly)+flight+m.bounce*q.scale*groundHit;
   const toward=atan2(b.x-a.x,b.z-a.z);
   a.yaw+=angle(toward-a.yaw)*min(1,dt*16);
   const offset=type==='round'?2.09:type==='sweep'?1.06:type==='trip'?-.45:.09;
   const tilt=type==='trip'?1:-1;
   b.yaw=q.startYaw+angle(toward+PI-q.startYaw)*ease(u/.23)+sign*offset*turn*(1-stand);
   b.roll=tilt*(turn*PI*.5+.27*sin(PI*fly)-.28*groundHit)*(1-stand);
   b.bank=sign*(side?.69:.30)*sin(PI*fly)*(1-stand)+.20*sign*groundHit;
   b.tumble=u*(side?10:7);b.fall.u=u;b.fall.prone=prone;
   a.move.t=a.move.wind+(a.move.total-a.move.wind)*ease((u-.018)/.64);
   a.flash=max(0,a.flash-dt*9);b.flash=max(0,b.flash-dt*1.55);
   if(u>=.63&&!q.landed){
     q.landed=true;b.y=b.ground;b.grounded=true;b.flash=.16;
     b.hp-=q.landing;
     this.contact(a.side);
     a.energy=min(100,a.energy+q.landing*1.62);b.energy=min(100,b.energy+q.landing*1.83);
     this.emit('hit',{a,b,move:type,loss:q.landing,heavy:true,leg:true,landing:true,label:''});
     this.shock(b.x,b.z,m.force*(q.hyper?1.5:1),toward);
   }else b.grounded=u>=.79;
   if(t>=1){
     this.combo=null;
     b.fall=null;b.roll=b.bank=b.flash=0;b.held=false;delete b.tumble;
     a.move=null;b.move=null;a.grounded=b.grounded=true;
     a.y=a.ground;b.y=b.ground;b.yaw=toward+PI;a.yaw=toward;
     a.stun=.086;a.chain=.43;
     this.aiDelay=this.local?.06:this.cpu.recover;this.brain={};
     if(q.finalSweep)this.startThrow(a,b,true);
     else this.checkShowdown();
   }
 }
 startThrow(a,b,finish,manual=false,previewId=-1,timeout=false){
   if(finish&&previewId<0&&!isTiny(b))return;
   const id=previewId<0&&finish?endingFor(a):previewId;
   const pick=(a.grabCount++ +a.id)%4,kind=finish?finishers[id]:grabs[pick];
   if(finish)this.showdown=null;
   const theta=atan2(b.x-a.x,b.z-a.z);
   this.combo={a,b,kind,finish,t:0,duration:kind[2],track:finish?undefined:Finals.grabTrack+pick,theta,ax:a.x,az:a.z,ay:a.y,bx:b.x,bz:b.z,by:b.y,manual,
     terrain:this.terrain,id:finish?finishers.indexOf(kind):-1,timeout};
   a.airSmash=b.airSmash=false;
   for(const p of [a,b]){p.stun=p.kx=p.kz=p.vy=p.vx=p.vz=p.pace=p.dash=p.queued=0;p.move=null;p.blocking=false}
   b.settle=a.settle=b.sink=0;
   b.held=true;a.move={type:finish?'finish':'grab',t:0,wind:this.combo.duration*.31,total:this.combo.duration};
   this.emit('capture',this.combo);
 }
 throwStep(dt){
   const q=this.combo,{a,b,kind,finish,duration}=q;
   const u=clamp((q.t+=dt)/duration),s=max(.58,(a.size+b.size)*.5);
   if(finish){
     Finals.pose(q,dt,(label,weight=1)=>{
       this.emit('beat',{q,label,weight});
       if(label==='bounce')this.shock(b.x,b.z,1.41,a.yaw,true)
     });
     for(const p of [a,b]){
       this.clampEdge(p);
       p.ground=this.terrain.height(p.x,p.z);p.y=max(p.ground,p.y);
     }
     if(u>=1){
       this.combo=null;b.roll=0;b.held=false;b.move=null;a.move=null;a.roll=0;
       a.grounded=b.grounded=true;
       for(const p of [a,b]){p.vy=0;p.y=p.ground;p.shimmer=p.flash=0}
       const loss=b.hp;b.hp=0;this.winner=a.side;
       this.shock(b.x,b.z,1.95,a.yaw,true);
       this.emit('ko',{a,b,loss,kind,q});
     }
     return;
   }
   // Hands on, lift, hold, slam. The same rig as the supers, with armor to spare.
   Finals.pose(q,dt,label=>{if(label==='lift')this.emit('lift',q)});
   for(const p of [a,b]){this.clampEdge(p);p.ground=this.terrain.height(p.x,p.z);p.y=max(p.ground,p.y)}
   if(!q.falling&&u>=.72){q.falling=true;this.emit('fall',q)}
   if(u>=1){
     b.settle=b.roll;b.lie=.2;this.combo=null;b.roll=0;b.held=false;a.move=null;a.y=a.ground;b.y=b.ground;a.grounded=b.grounded=true;this.clampEdge(b);
     this.damage(a,b,'grab',false,kind);this.shock(b.x,b.z,1.1,a.yaw,true);
   }
 }
 damage(a,b,type,blocked,kind){
   if(!blocked&&isTiny(b))return this.lastBlow(a,b,type);
   const m=(a.move?.type===type&&(a.move.hyper||a.move.slam||a.move.bossMove))?a.move:moves[type],heavy=type!=='jab'||!!a.move?.hyper,dx=b.x-a.x,dz=b.z-a.z,d=hypot(dx,dz)||1;
   const parry=blocked&&b.guardTime<.108;
   let loss=parry?0:blocked?(heavy?3:0):m.damage;
   if(!blocked&&type==='burst')loss+=([0,2,0,3,2,1,3,0,2,1,3,2,3,1,2,4][a.id]??0);
   if(!blocked&&a.id===3&&type==='smash')loss++;
   loss=this.weigh(a,b,loss);
   loss=min(b.hp-1,loss);
   if(blocked){
     b.shimmer=1;a.kx=-dx/d*(parry?12:4);a.kz=-dz/d*(parry?12:4);
     if(parry){a.move=null;a.stun=.21;b.energy=min(100,b.energy+15)}
   }else{
     b.stun=m.stun;b.airSmash=false;b.flash=1;b.move=null;b.queued=0;b.blocking=false;
     b.vy=m.hyper?type==='smash'?12:6.9:type==='burst'?10:type==='smash'?6.9:type==='grab'?8.2:max(0,b.vy);
     a.combo=a.chain?a.combo+1:1;a.chain=.8;a.hits++;a.best=max(a.best,a.combo);
   }
   const mA=massOf(a),mB=massOf(b),closing=max(0,((a.vx-b.vx)*dx+(a.vz-b.vz)*dz)/d);
   const share=clamp(2*mA/(mA+mB),.62,1.6),push=m.push*(blocked?.19:1)*share*(1+min(.45,closing*.028));
   b.kx=dx/d*push+a.vx*.22;b.kz=dz/d*push+a.vz*.22;
   // Equal and opposite: the striker feels what it hit.
   if(!blocked){const back=m.push*.15*clamp(2*mB/(mA+mB),.5,1.5);a.kx-=dx/d*back;a.kz-=dz/d*back}
   b.hp-=loss;
   this.contact(parry?b.side:a.side);
   if(type!=='burst')a.energy=min(100,a.energy+1.62*loss);
   b.energy=min(100,b.energy+1.83*loss);
   this.freeze=parry?.061:blocked?.012:heavy?.088:.03;
   this.emit('hit',{a,b,loss,move:type,heavy,blocked,parry,kind,label:parry?'Parry':blocked?'Guard':m.hyper?(type==='jab'?'Hyper punch':'Hyper slam'):a.move?.bossMove==='quake'?'World Breaker':a.move?.bossMove==='ram'?'Iron Ram':type==='burst'?roster[a.id][3]:type==='grab'?kind?.[1]||'':type==='smash'?'Hammer fists':''});
   if(!blocked)this.shock(b.x,b.z,m.hyper?2.02:type==='grab'?1.61:type==='burst'?1.47:type==='smash'?1.03:.23,a.yaw);
 }
 strike(a,b){
   const m=a.move;m.done=true;
   const dx=b.x-a.x,dz=b.z-a.z,d=hypot(dx,dz)||.01;
   const cosine=(dx*sin(a.yaw)+dz*cos(a.yaw))/d;
   const contact=m.bossMove==='quake'?max(3.1,range(a,b,m)):range(a,b,m);
   const radial=m.type==='burst';
   const dy=abs((b.y-b.ground)-(a.y-a.ground));
   const leg=legMoves[m.type],low=leg?.low;
   const aimLimit=m.type==='sweep'?.04:m.type==='round'?.24:.45;
   // A small bot can straddle a steep piston lip. Compare terrain under
   // the extended boot and the near ankle rather than the two hip pivots.
   let tooHigh=low&&(!a.grounded||!b.grounded);
   if(low&&!tooHigh&&abs(a.y-b.y)>.67*(a.size+b.size)){
     if(m.type==='sweep'){
       const foot=min(1.86*a.size/d,.79),ankle=min(.84*b.size/d,1-foot);
       const toeFloor=this.terrain.height(a.x+dx*foot,a.z+dz*foot);
       const ankleFloor=this.terrain.height(b.x-dx*ankle,b.z-dz*ankle);
       tooHigh=abs(toeFloor-ankleFloor)>max(.74,.67*(a.size+b.size))
     }else tooHigh=true
   }
   if(m.bossMove==='quake'){this.shock(a.x,a.z,2.15,a.yaw,true);if(b.y-b.ground>.68)return;}
   if(d>contact||b.dash>.2||tooHigh||b.duck&&m.type==='jab'&&!m.hyper||(!radial&&cosine<aimLimit)||(!radial&&dy>(m.flying?2.85:1.7*(a.size+b.size)*.68))){
     if((m.type==='smash'||radial)&&a.grounded){
       this.shock(a.x+1.25*a.size*sin(a.yaw),a.z+1.25*a.size*cos(a.yaw),radial?1.4:.89,a.yaw)
     }
     return;
   }
   const guarded=b.blocking&&(-dx*sin(b.yaw)-dz*cos(b.yaw))/d>.18;
   if(isTiny(b)&&(!guarded||m.type==='finish'||m.type==='grab'||m.type==='trip')){
     if(m.type==='sweep')this.startFall(a,b,m.type,true);
     else this.lastBlow(a,b,m.type);
     return;
   }
   if(leg&&(m.type==='trip'||!guarded))this.startFall(a,b,m.type);
   else if(m.type==='finish')return;
   else if(m.type==='grab')this.startThrow(a,b,false);
   else this.damage(a,b,m.type,guarded);
 }
 step(dt,inputs){
   if(this.winner!==null){
     this.terrain.tick(dt);
     for(const a of this.bots)this.support(a,dt,true);
     return;
   }
   this.checkShowdown();
   // A knockdown that first made both bots tiny must finish before either
   // can act. Once free, hit stop and repeated blocks cannot stall the clock.
   if(this.showdown&&!this.combo){
     this.showdown.left=max(0,this.showdown.left-dt);
     if(this.showdown.left<1e-8)this.showdown.left=0;
   }
   if(this.freeze>0){
     this.freeze-=dt;
     if(this.showdown?.left===0)this.settleShowdown();
     return;
   }
   this.lastStand(dt);
   // The instant the last plates fall away, the world drops to a crawl.
   if(this.slow>0){this.slow-=dt;dt*=.3+.7*(1-clamp(this.slow/.62))**2}
   if(this.combo?.knockdown){
     const step=dt*this.combo.rate;
     this.time+=step;this.terrain.tick(step);
     this.fallStep(dt);return;
   }
   this.time+=dt;this.terrain.tick(dt);
   if(this.combo){this.throwStep(dt);return}
   const [a,b]=this.bots;
   this.stepPads(dt);
   const ai=this.local?inputs[1]:this.think(b,a,dt);
   this.move(a,b,inputs[0],dt);this.move(b,a,ai,dt);
   for(let i=0;i<3;i++){
     let x=b.x-a.x,z=b.z-a.z,d=hypot(x,z),gap=(a.size+b.size)*1.515;
     if(d<.001){x=1;z=0;d=.001}
     if(d<gap&&abs(a.y-b.y)<2.9*max(a.size,b.size)){
       const shift=.5*(gap-d)/hypot(x,z);a.x-=shift*x;a.z-=shift*z;b.x+=shift*x;b.z+=shift*z;
     }
     this.clampEdge(a);this.clampEdge(b);
   }
   this.support(a,dt);this.support(b,dt);
   this.turn^=1;
   for(let k=0;k<2;k++){
     const p=this.bots[(k+this.turn)%2];
     if(p.move&&!p.move.done&&p.move.t>=p.move.wind){this.strike(p,this.bots[1-p.side]);if(this.combo)return}
   }
   // A valid blow on the final tick wins before the tiebreak is consulted.
   if(this.showdown?.left===0)this.settleShowdown();
 }
}
// A slammed bot rolls back to its feet on the bounce.
{const step=Duel.prototype.step;Duel.prototype.step=function(dt,c){for(const b of this.bots)if(b.settle){if((b.lie=(b.lie??.2)-dt)>0)continue;const v=Math.sign(b.settle)*Math.min(Math.abs(b.settle),dt*(4.2+Math.abs(b.settle)*2));b.settle-=v;b.sink=(b.sink||0)*Math.exp(-dt*9);if(!b.settle){b.sink=0;b.lie=undefined}}return step.call(this,dt,c)}}
// Early rivals go easy, and a rival who already beat you eases off a little more.
Duel.prototype.soften=function(k){this.ease=k;const open=this.cpu.open;this.cpu=cpuProfile(this.rank,this.wins0||0,k);this.cpu.open=open+1.1*(1-k)};
Object.assign(Duel,{isBoss,playable,climb,LAST,TINY,isTiny,endingFor,previewArmor,sizeOf,BOSS_ID,BOSS_ZONE,REGULAR});
Object.assign(host,{Duel,roster,arenas,legMoves,hazardNames:hazards});
})(globalThis);
