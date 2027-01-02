(()=>{
'use strict';
const $=id=>document.getElementById(id),icon=(s,k='')=>'<svg class="'+k+'" aria-hidden="true"><use href="#'+s+'"/></svg>';
const {min,max,sin,cos,hypot}=Math,clamp=(v,a,b)=>min(b,max(a,v));
const names=['1P vs CPU','2 Players','Circuit'],ranks=['Rookie','Pro','Rival'],cams=cameraNames;
const cfg={ids:[1,0],stage:6,mode:0,rank:1,mute:false,cam:7,steady:false,controls:0,quality:0,tips:true,music:2};
try{const o=JSON.parse(localStorage.getItem('brick-beef-3'));if(Array.isArray(o?.ids)&&o.ids.length===2&&o.ids.every(id=>Number.isInteger(id)&&Duel.playable.includes(id))){
  Object.assign(cfg,o);
  // Old saves may have a null stage after the arena button was tapped.
  if(!Number.isInteger(cfg.stage)||!arenas[cfg.stage]||!arenaOrder.includes(cfg.stage))cfg.stage=6
}}catch{}
const CHASE=cams.indexOf('Chase'),LAST=Duel.LAST,FIGHTS=LAST+1;
// A camera choice is explicit and temporary. Old saves may be in Free
// because brushing the edge of a stick used to enter that mode.
cfg.cam=CHASE;
function save(){try{localStorage.setItem('brick-beef-3',JSON.stringify({...cfg,cam:CHASE}))}catch{}}
// A fixed draw stays queued from preloading through the last frame of a KO.
// The selected arena counts as the first draw. At a bag boundary exclude
// the previous arena for the first draw only, then allow all the others.
let lives=3,mercy=0,heat=0,transit=null,bag=[],queued=-1,opponent=0,verdict=null;
let tourFlow=null;
const reelHistory=[];
function resetDeck(first){
 bag=arenaOrder.slice(0,8).filter(i=>i!==first);queued=-1
}
function drawArena(){
 if(queued>=0)return queued;
 if(!bag.length)bag=arenaOrder.slice();
 const valid=bag.filter(i=>i!==stage);
 if(!valid.length){bag=arenaOrder.filter(i=>i!==stage);return drawArena()}
 queued=valid[Math.floor(Math.random()*valid.length)];
 bag.splice(bag.indexOf(queued),1);
 return queued
}
// Teach a single live input in the existing arena label. Nothing stops
// combat, and a miss, a blocked strike or floor damage never earns a hit.
const lessons={
 approach:['Walk in','→','','D'],back:['Walk in','←','','A'],
 jab:['Punch','','→','F'],kick:['Front kick','','←','1'],sweep:['Sweep','','↓','3'],
 jump:['Flick to jump','↑','','Space'],smash:['Slam','','↑','G'],
 fly:['Jump kick','↑','←','Space, then ←'],dash:['Run','→→','','D twice'],
 burst:['Blitz','','tap','H'],finish:['Finish','','tap','T']
};
const lessonTiers=[['jab','kick','sweep'],['jump','smash'],['fly']];
const trained=new Set();
let course=null;
function beginLessons(){
 const label=$('round');
 label.classList.remove('tip','landed');label.dataset.tip='';
 label.textContent=fightLabel();
 if(cfg.mode===1){course=null;return}
 // Teach new moves first. Bring back unfinished lessons after them.
 const list=lessonTiers.slice(0,min(opponent+1,lessonTiers.length)).reverse().flat();
 course={list,active:'',until:0,rest:0,text:'',near:false,shown:'',elapsed:0,last:0};
}
function credit(key){
 if(!course||!cfg.tips||reel>=0||state!=='fight'||!lessons[key]||trained.has(key))return;
 trained.add(key);
 if(course.active!==key&&course.shown!==key&&(!course.list.includes(key)||clock<course.until))return;
 course.text=lessons[key][0]+(key==='guard'?' up':['dash','jump'].includes(key)?' done':' landed');
 course.until=clock+.86;course.rest=clock+1.17;
 if(key===course.active)course.active=''
}
function teachMove(){
 if(!course||reel>=0)return;
 const label=$('round'),pad=$('pad0'),s=course,[a,b]=duel.bots;
 const dt=max(0,min(.12,clock-s.last));s.last=clock;
 const on=cfg.tips&&state==='fight'&&!duel.combo?.finish&&duel.winner===null;
 let hint='',key='',good=false,left='',right='';
 if(on&&!duel.showdown){
   const dx=b.x-a.x,dz=b.z-a.z,d=hypot(dx,dz);
   const end=Duel.isTiny(b),full=a.energy>=100&&!trained.has('burst');
   const reach=(end?3.46:2.4)*a.size+1.25*b.size+.22;
   // Hysteresis keeps opposing hints from flashing when a foot rocks on a lift.
   if(d<=reach){s.near=true;s.outSince=clock}
   else if(d>reach+.64&&clock-(s.outSince||0)>.28)s.near=false;
   if(!s.active||trained.has(s.active)){
     s.active=s.list.find(k=>!trained.has(k))||'';s.elapsed=0
   }
   if(s.active&&s.elapsed>5.8){
     s.list=s.list.filter(k=>k!==s.active);s.active='';s.rest=clock+.55
   }
   if(!duel.combo&&end)key='finish';
   else if(clock<s.until){good=true;hint=s.text}
   else if(!duel.combo&&clock>=s.rest){
     if(!s.near&&(full||s.active&&s.active!=='dash'&&s.active!=='jump')){
       key=dx*cos(view.bearing)-dz*sin(view.bearing)>0?'approach':'back'
     }else if(full)key='burst';
     else if(s.active){
       key=s.active;s.elapsed+=dt;
       if(key==='guard'&&a.blocking&&a.guardTime>.32)credit('guard')
     }
   }
   if(key){
     let [title,l,r,k]=lessons[key];
     if(key==='approach'||key==='back'){
       // Point at the rival from wherever the camera happens to be.
       const sx=dx*cos(view.bearing)-dz*sin(view.bearing),sy=dx*sin(view.bearing)+dz*cos(view.bearing);
       title='Move in';const flat=Math.abs(sx)>Math.abs(sy);l=flat?sx>0?'→':'←':sy<0?'↑':'↓';k=flat?sx>0?'D':'A':sy<0?'W':'S'
     }
     left=l;right=r;
     const gamepad=device==='pad'&&connected&&!hasTouch();
     const lever=(hand,x)=>x==='tap'?(gamepad?'Click '+hand:'Tap '+hand):hand+' '+x;
     const combo=hasTouch()||gamepad?[l&&lever(gamepad?'LS':r?'Left':'Left stick',l),r&&lever(gamepad?'RS':l?'Right':'Right stick',r)].filter(Boolean).join(' + '):k;
     hint=title+'  ·  '+combo
   }
 }
 s.shown=key;
 if(pad&&pad.dataset.lesson!==key){
   pad.dataset.lesson=key;pad.querySelector('.move').dataset.guide=left;pad.querySelector('.fight').dataset.guide=right
 }
 if(label.dataset.tip===hint)return;
 label.dataset.tip=hint;
 label.textContent=hint||fightLabel();
 label.classList.toggle('tip',!!hint);label.classList.toggle('landed',good)
}

function fightLabel(){return (stage===14?'FINAL BOSS':stage===5?'MID BOSS':cfg.mode!==1?'Ladder '+(opponent+1)+'/'+FIGHTS+hearts():'Fight '+(round+1))+'  ·  '+arenas[stage]}
function callRound(){
 announce(arenas[stage],.82);
 const sub=document.createElement('small');
 sub.textContent=(stage===5?'FINAL BOSS · OMEGA':stage===5?'MID BOSS · DREADMAUL':cfg.mode!==1?'Ladder '+(opponent+1)+'/'+FIGHTS+hearts():'One KO wins');
 $('banner').prepend(sub)
}
const FX=[...Finals.list.keys()].slice(Finals.newFrom).concat(10),lastReel=104; // 0–9 are arena finishes, 10–13 are kick demonstrations.
let lastArena=0,previewAt=0,previewMute=null,previewSweep=false;
const kicksReel=()=>reel>=100&&reel<lastReel;
function smallPair(distance){
 for(const p of duel.bots){
   p.x=(p.side?1:-1)*distance/2;p.z=0;
   p.hp=Duel.TINY;p.size=.36+.64*(p.hp/150)**.82;
   p.y=p.ground=duel.terrain.height(p.x,p.z)
 }
 duel.checkShowdown()
}
function playLast(zone=cfg.stage,sweep=false){
 previewSweep=sweep;
 if(reel<0)fromTour=state==='tour';
 show('fight');resetDeck(zone);reel=lastReel;lastArena=stage=zone;
 duel=new Duel(cfg.ids,stage,cfg.rank,true,event);
 view.select(cfg.ids);view.arena(stage,false);view.steady=cfg.steady;
 smallPair(sweep?4.25:2.35);previewAt=.58;
 reelUI(false);prepareNext();
 view.draw(duel,0,0,false);last=performance.now()
}
function nextPreview(zone){
 stage=zone;
 const ids=cfg.ids.slice();
 ids[1]=nextBot(ids[1],1);if(ids[1]===ids[0])ids[1]=nextBot(ids[1],1);
 duel=new Duel(ids,stage,cfg.rank,false,event);
 view.select(ids);view.arena(stage,false)
}
const nextBot=(id,d)=>{const p=Duel.playable;return p[(p.indexOf(id)+d+p.length)%p.length]};
const reelOrder=FX;
let reel=-1,fromTour=false,stroke=0,koWord=0;
let state='loading',dialog='',duel,view,stage,round=0,acc=0,last=0,clock=0,showUntil=0,resultAt=0,remaining=0,skip=0,cam=cfg.cam;
let held={},taps=[{},{}],fingers=new Map(),sticks=[new TwinStick(),new TwinStick()],drag=null,wasPad=[],connected=false,gamepads=[],device='touch';
const actions=['jab','smash','grab','burst','guard','jump','dash','finish','kick','round','sweep','trip'];
const keys=[['KeyA','KeyD','KeyW','KeyS','KeyF','KeyG','KeyR','KeyH','KeyC','Space','ShiftLeft','KeyT','Digit1','Digit2','Digit3','Digit4'],
['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyJ','KeyK','KeyU','KeyL','KeyM','KeyI','ShiftRight','KeyO','Digit7','Digit8','Digit9','Digit0']];
const hasTouch=()=>cfg.controls===1||cfg.controls===0&&device==='touch';
const modeName=()=>cfg.mode===1?'P2':'CPU';
const screen=()=>state==='lobby'||state==='tour';
function setAudio(){
 fx.setMuted(cfg.mute);window.songSet?.([0,.22,.42,.65][cfg.music??2],!cfg.mute);$('audioBtn').innerHTML=icon(cfg.mute?'mute':'sound');
 $('audioBtn').setAttribute('aria-label',cfg.mute?'Enable sound':'Mute sound')
}
function musicStart(){if(!cfg.mute){fx.unlock();window.songSet?.([0,.22,.42,.65][cfg.music??2],true)}}
const game=$('game'),shell=$('gameShell');
let wideRequested=false,layoutKey='',layoutRAF=0,hadFullscreen=false;
function syncLayout(){
 const vp=window.visualViewport;
 const w=Math.max(1,Math.round(vp?.width||innerWidth)),h=Math.max(1,Math.round(vp?.height||innerHeight));
 const x=(vp?.offsetLeft||0)+w/2,y=(vp?.offsetTop||0)+h/2;
 const turned=wideRequested&&h>w;
 const next=[w,h,x,y,turned,wideRequested,!!document.fullscreenElement].join(':');
 if(next===layoutKey)return;
 layoutKey=next;
 shell.style.setProperty('--screen-w',w+'px');shell.style.setProperty('--screen-h',h+'px');
 shell.style.setProperty('--screen-x',x+'px');shell.style.setProperty('--screen-y',y+'px');
 shell.classList.toggle('sideways',turned);
 const full=$('fullscreen');
 full.setAttribute('aria-label',wideRequested||document.fullscreenElement?'Exit landscape / fullscreen':'Landscape or fullscreen');
 full.setAttribute('aria-pressed',String(wideRequested||!!document.fullscreenElement));
 resetInputs();pacer.reset();view?.resize();
}
function scheduleLayout(){
 if(layoutRAF)return;
 layoutRAF=requestAnimationFrame(()=>{layoutRAF=0;syncLayout()})
}
function point(e){
 const r=game.getBoundingClientRect();
 return shell.classList.contains('sideways')?{x:e.clientY-r.top,y:r.right-e.clientX}:{x:e.clientX-r.left,y:e.clientY-r.top}
}
let upright=false;try{upright=localStorage.getItem('brick-beef-3-upright')==='1'}catch{}
// On a phone held upright, FIGHT flips the game sideways unless turned off.
document.addEventListener('click',e=>{
 const tap=e.target.closest?.('#start,#tourStart,[data-action=fullscreen],#fullscreen');if(!tap)return;
 if(tap.id==='start'||tap.id==='tourStart'){if(hasTouch()&&!upright&&!wideRequested&&innerHeight>innerWidth)toggleWide()}
 else{upright=wideRequested;try{localStorage.setItem('brick-beef-3-upright',upright?'1':'0')}catch{}}
},true);
function toggleWide(){
 if(wideRequested||document.fullscreenElement){
   wideRequested=false;
   try{window.screen?.orientation?.unlock?.()}catch{}
   if(document.fullscreenElement)document.exitFullscreen?.().catch(()=>{});
   syncLayout();return
 }
 // Keep a playable sideways layout even when the phone's embedded browser
 // disallows Fullscreen or Screen Orientation (iOS and some app webviews).
 wideRequested=true;syncLayout();
 if(document.fullscreenEnabled&&document.documentElement.requestFullscreen){
   document.documentElement.requestFullscreen().then(()=>{
      if(wideRequested)window.screen?.orientation?.lock?.('landscape').catch(()=>{});
      scheduleLayout()
   }).catch(()=>{})
 }
}
function color(el,id){
 const f=roster[id];el.style.setProperty('--paint',f[2]);el.style.setProperty('--edge',f[1]);
}
function renderPick(){
 $('modeName').textContent=names[cfg.mode];$('arenaName').textContent=arenas[cfg.stage];
 $('backdrop').style.backgroundImage='url(scene'+cfg.stage+'.webp?v=63)';
 for(let i of [0,1]){
  const id=cfg.ids[i],f=roster[id],pick=$('pick'+i);color(pick,id);
  game.style.setProperty('--p'+(i+1),f[2]);
  pick.innerHTML='<div class="flag">'+(i?modeName():'P1')+'</div><button aria-label="Previous fighter '+(i+1)+'" data-pick="'+i+'" data-way="-1">'+icon('chev','prev')+'</button><button data-action="pick'+i+'">'+f[0]+'<small>'+f[3]+'</small></button><button aria-label="Next fighter '+(i+1)+'" data-pick="'+i+'" data-way="1">'+icon('chev')+'</button>';
 }
}
function resetInputs(){
 held={};taps=[{},{}];fingers.clear();sticks=[new TwinStick(),new TwinStick()];drag=null;if(view)view.dragging=false;
 document.querySelectorAll('.held').forEach(el=>el.classList.remove('held'));
 document.querySelectorAll('.stick i').forEach(el=>el.style.transform='none')
}
function show(mode){
 view.cancelFlow?.();transit=tourFlow=null;reel=-1;koWord=0;$('reelPanel').hidden=true;
 $('sudden').hidden=true;state=mode;game.className=mode==='lobby'?'lobby':'';
 $('lobby').hidden=mode!=='lobby';$('match').hidden=mode==='lobby'||mode==='tour';$('tours').hidden=mode!=='tour';
 resetInputs();closeDialog();acc=clock=showUntil=resultAt=0;last=0;pacer.reset();view.reset();fx.stop();
}
function refresh(){
 renderPick();stage=cfg.stage;
 duel=new Duel(cfg.ids,stage,cfg.rank,cfg.mode===1);
 view.select(cfg.ids);view.arena(stage,state==='lobby');
 stroke=0;view.impacts=[];view.pops=[];view.clearRays();
 $('tourHelp').textContent='Tap the floor to strike. Drag to orbit. '+arenaTactics[stage];
 $('tourName').textContent=arenas[stage];$('arenaNo').textContent='Arena '+(arenaOrder.indexOf(stage)+1)+' / '+arenaOrder.length;
 save();view.dirty=true;
}
function lobby(){
 show('lobby');trained.clear();course=null;cam=cfg.cam=CHASE;verdict=null;refresh();round=0;setAudio();view.draw(duel,0,0,false);$('load').hidden=true;
}
// Arena Cam uses the same two live scenes and liquid field as a KO.
function tourChange(zone){
 if(tourFlow)tourFlow.effect.finish(view);
 const effect=new ArenaMorph(view,duel,{x:0,z:0,side:1},zone,true,true);
 view.pops=[];view.clearRays();view.impacts=[];
 const yaw=view.bearing,pitch=view.pitch;
 effect.begin(view);effect.landed=true;
 view.bearing=yaw;view.pitch=pitch;
 tourFlow={effect,t:.18};
 cfg.stage=zone;refresh()
}
function cycle(i,d){
 if(i===2){
   const zone=arenaOrder[(arenaOrder.indexOf(cfg.stage)+arenaOrder.length+d)%arenaOrder.length];
   if(state==='tour'){fx.play('select');tourChange(zone);return}
   cfg.stage=zone;
 }
 else cfg.ids[i]=nextBot(cfg.ids[i],d);
 fx.play('select');refresh()
}
function announce(label,seconds=.8,small=false){
 $('banner').className=small?'minor':'';$('banner').textContent=label;$('banner').style.opacity=1;showUntil=clock+seconds
}
function camera(mode,persist=false){
 if(cam!==mode){
   drag=null;view.dragging=false;
   if(mode===2)view.pitch=.24;
   if(mode===0){view.focus=null;view.clearance=view.distance=view.elevation=0}
 }
 cam=(mode+cams.length)%cams.length;if(persist){cfg.cam=cam;save();
   if(!dialog&&state==='fight'&&!duel.combo)announce(cams[cam]+' cam',.66,true);
 }
 $('camera').innerHTML=icon('cam')+'<span>'+cams[cam]+'</span>';
 $('camera').setAttribute('aria-label','Camera · '+cams[cam]);
 if(persist&&!screen()&&!hasTouch()&&reel<0&&!transit)controls();
 if(cam===0){view.orbit=.17;view.pitch=.51}
}
const bossZone=n=>n>=LAST?14:n===LAST-1?5:0;
function matchIds(n){
 const ids=cfg.ids.slice();
 if(cfg.mode!==1){
   if(n>=LAST)return [ids[0],Duel.BOSS_ID];
  if(n===LAST-1)return [ids[0],4];
   // Your chosen rival goes first. Everyone else follows in climbing order.
   const others=Duel.climb.filter(v=>v!==ids[0]&&v!==ids[1]);if(ids[1]!==ids[0])others.unshift(ids[1]);ids[1]=others[n%others.length];
 }
 return ids
}
function buildMatch(n,zone,enemy=n){
 round=n;opponent=enemy;const ids=matchIds(enemy);stage=zone;
 // opponent counts victories, not attempts, so a loss never bumps CPU skill.
 // Heat is how hard the rival fights. It always climbs with the ladder, and climbs faster the better you play.
 const warm=cfg.mode===1?enemy:heat+(isBossFight(enemy)?2.2:0);
 duel=new Duel(ids,stage,cfg.rank,cfg.mode===1,event,warm);
 if(cfg.mode!==1)duel.soften((warm<4?.58+.105*warm:min(1.22,1+.022*(warm-4)))*(isBossFight(enemy)?clamp(.46+.045*warm,0,1):1)*.84**mercy);
 if(transit)cfg.cam=CHASE;
 view.select(ids);view.arena(stage,false);camera(cfg.cam);view.steady=cfg.steady;
 for(const b of duel.bots){
   const i=b.side,el=$('bar'+i);delete el.dataset.hp;color(el,b.id);el.classList.toggle('bossBar',Duel.isBoss(b.id));el.style.setProperty('--mark',i?'#ffac53':'#62faff');
   el.innerHTML='<div class="line"><small>'+(i?modeName():'P1')+'</small>'+roster[b.id][0]+'<span>'+icon('brick')+'<strong>'+b.hp+'</strong></span></div><div class="life"><b></b><i></i></div><div class="charge"><i></i></div><div class="energy">Blitz 0%</div>';
 }
 beginLessons();
}
const isBossFight=n=>!!bossZone(n);
// 0 = scraped by, 1 = walked through him: bricks kept, speed of the win, hits taken.
function form(){const a=duel.bots[0],b=duel.bots[1],kept=a.hp/a.maxHP,u=x=>min(1,max(0,Number.isFinite(x)?x:.5));return u(.5*u(kept)+.25*u((58-duel.time)/40)+.25*u(a.hits/max(1,a.hits+b.hits)))}
function keepUp(won){if(cfg.mode===1)return;if(won){const f=form();heat=min(19,heat+.42+1.05*f*f**.3);cfg.skill=(cfg.skill||0)*.75+.25*f}else{heat=max(0,heat-.35);cfg.skill=(cfg.skill||0)*.88}save()}
const hearts=()=>cfg.mode===0?'  ·  '+'♥'.repeat(lives)+'♡'.repeat(Math.max(0,3-lives))+'  ·  HEAT '+(1+Math.floor(heat)):'';
function start(n=0,tiny=false,zone=cfg.stage,enemy=n,keep=false){
 if(!keep){lives=3;mercy=0;heat=max(n,enemy)*.8+4.2*(cfg.skill||0)}
 if(cfg.mode!==1&&bossZone(enemy))zone=bossZone(enemy);else if(!arenaOrder.includes(zone))zone=6;
 show('ready');verdict=null;resetDeck(zone);buildMatch(n,zone,enemy);if(tiny)smallPair(4.25);prepareNext();fx.play('start');
 controls();hud();view.draw(duel,0,cam,false);last=performance.now();remaining=3.3;callRound();setTimeout(()=>window.warmMorph?.(view),900)
}
const kicks=Object.keys(legMoves);
function changeScene(delta){
 if(transit)return;
 if(reel===lastReel){
   if(delta)playReel(delta>0?FX[0]:FX[FX.length-1],drawArena());
   else playLast(lastArena,previewSweep);
   return
 }
 if(kicksReel()){playKicks(reel-100+delta,stage);return}
 // Replay stays in this scene. Manual Next consumes the same queued draw as the KO.
 const id=reelOrder[(reelOrder.indexOf(reel)+delta+reelOrder.length)%reelOrder.length];
 if(!delta){playReel(id,stage,true);return}
 if(delta<0&&reelHistory.length){
   const prior=reelHistory.pop();
   resetDeck(prior.zone);playReel(prior.id,prior.zone,true);return
 }
 const zone=drawArena();queued=-1;
 if(delta>0)rememberReel();
 playReel(id,zone,true)
}
function rememberReel(){
 reelHistory.push({id:reel,zone:stage});
 if(reelHistory.length>20)reelHistory.shift()
}
function reelUI(legs){
 game.classList.add('reel','cinematic');$('reelPanel').hidden=false;
 $('keys').hidden=$('touch').hidden=$('camera').hidden=$('finish').hidden=true;
 $('exitReel').setAttribute('aria-label',legs?'Exit kicks':'Exit finishers');
 $('prevScene').setAttribute('aria-label',legs?'Previous kick':'Previous finisher');
 $('nextScene').setAttribute('aria-label',legs?'Next kick':'Next finisher');
 $('switchReel').textContent=legs?'Finishers':'Kicks';
}
function playKicks(index=0,zone=cfg.stage){
 if(reel<0)fromTour=state==='tour';
 show('fight');index=(index+4)%4;reel=100+index;stage=zone;
 const type=kicks[index],m=legMoves[type];
 duel=new Duel(cfg.ids,stage,cfg.rank,true,event);
 view.select(cfg.ids);view.arena(stage,false);view.steady=cfg.steady;
 reelUI(true);
 for(const p of duel.bots){
   p.x=(p.side?1:-1)*(m.low&&type==='trip'?1.67:1.85);
   p.y=p.ground=duel.terrain.height(p.x,p.z)
 }
 announce(m.name,4,true);
 const title=document.createElement('small');title.textContent=(index+1)+' / 4   ·   '+arenas[stage];
 $('banner').prepend(title);
 resultAt=.36+m.wind+m.length+.68;
 view.draw(duel,0,0,false);last=performance.now()
}
function stageReel(id,zone){
 reel=id;stage=zone;
 const ids=cfg.ids.slice();
 duel=new Duel(ids,stage,cfg.rank,false,event);
 view.select(ids);view.arena(stage,false);view.steady=cfg.steady;
 reelUI(false);
 const [a,b]=duel.bots;
 a.hp=Duel.previewArmor(reel);a.size=.36+.64*(a.hp/150)**.82;
 const d=1.57*(.49+.51*a.size);
 a.x=-d;b.x=d;b.hp=Duel.TINY;b.size=.36+.64*(b.hp/b.maxHP)**.82;
 for(const p of duel.bots)p.y=p.ground=duel.terrain.height(p.x,p.z);
}
function cueReel(){
 duel.startThrow(...duel.bots,true,true,reel)
}
function playReel(id,zone=cfg.stage,keep=false){
 if(reel<0)fromTour=state==='tour';
 if(!keep){reelHistory.length=0;resetDeck(zone)}
 show('fight');stageReel(id,zone);prepareNext();cueReel();
 view.draw(duel,0,0,false);last=performance.now()
}
function quitReel(){
 if(previewMute!==null){cfg.mute=previewMute;previewMute=null;setAudio()}
 const tour=fromTour;
 if(tour){show('tour');refresh();view.pitch=.57}else lobby()
}
function event(name,data){
 const {a,b,h,move,kind}=data;
 const pan=p=>{const k=clamp((p.x*cos(view.bearing)-p.z*sin(view.bearing))/12,-1,1);if(window.earPose)window.hearAt(p.x,(p.y||0)+1.6,p.z);return k};
 if(a?.side===0){
   if(name==='dash')credit('dash');
   if(name==='jump'&&a.jumpCD>.66)credit('jump');
   if(name==='hit'&&!data.blocked&&!data.landing&&move!=='hazard'){
     if(move==='kick'&&a.move?.flying)credit('fly');
     credit(move)
   }
 }else if(name==='hit'&&data.blocked&&b?.side===0)credit('guard');
 if(name==='swing'){fx.play(a.move?.hyper?'heavySwing':move==='jab'?'swing':'heavySwing',pan(a));if(a.move?.hyper)announce(move==='jab'?'HYPER PUNCH':move==='kick'?'HYPER KICK':'HYPER SLAM',.64,true);if(a.move?.bossMove)announce(a.move.bossMove==='quake'?'WORLD BREAKER · JUMP!':'IRON RAM · DODGE!',a.move.wind+.25,true);}
 if(name==='dash')fx.play('swing',pan(a),.78);
 if(name==='jump'||name==='land')fx.play(name,pan(a),.78);
 if(name==='wall'){fx.contact({move:'wall'},pan(a),stage);view.strike?.(.46,a.x,a.z,false);view.wallChip?.(a,duel.bots[1-a.side],data.impulse)}
 if(name==='vent'){
   fx.play(['cable','piston','arc','surge','freight','arc'][arenaBase(stage)],pan(h),.6);
   view.burstAt(new THREE.Vector3(h.x,duel.terrain.height(h.x,h.z)+.55,h.z),venuePalettes[stage][0],24,1.08)
 }
 if(name==='hit'){
   view.hit(kicksReel()?{...data,label:''}:data);
   fx.contact(data,pan(b),stage);
   if(!cfg.steady&&!data.blocked&&data.heavy&&gamepads[b.side]?.vibrationActuator){
     gamepads[b.side].vibrationActuator.playEffect?.('dual-rumble',{duration:80,strongMagnitude:.5,weakMagnitude:.64})?.catch(()=>{});
   }
 }
 if(name==='deck'){
   const {hit,fin}=data;
   view.deckImpact(hit);
   if(!fin){
     fx.play(['cable','piston','arc','surge','freight','arc'][arenaBase(stage)],pan(hit),state==='tour'?.75:.27);
     if(state!=='tour'&&reel<0&&!duel.combo?.knockdown)announce(hit.label,.67,true)
   }
 }
 if(name==='beat'){
   view.finalBeat(data);fx.finale(data.q.kind[0],data.label,pan(data.q.b),data.weight)
 }
 if(name==='laststand'){fx.play('scatter',pan(b),1.1);if(reel<0)announce('LAST BRICK',.7,true)}
 if(name==='finishready'&&reel<0){fx.play('ready',pan(b));if(a.side===0||cfg.mode===1)announce('FINISH IT!',.95,true)}
 if(name==='capture'){
   if(data.finish){
     game.classList.add('cinematic');view.grabCall('');
     $('sudden').hidden=true;game.classList.remove('showdown');
     announce(kind[1],1.03,true);
     const title=document.createElement('small');title.textContent=(data.timeout?'Time up':'Hyper Finish')+'  ·  '+roster[a.id][0]+'  ·  '+a.hp+' brick'+(a.hp===1?'':'s');
     $('banner').prepend(title);resetInputs()
   }else view.grabCall(kind[1]);
   fx.finale(kind[0],'start',pan(a))
 }
 if(name==='lift'||name==='fall')fx.finale(kind[0],name,pan(b));
 if(name==='ko'){
   view.hit({...data,move:'grab',heavy:true},true);fx.finale(kind[0],'crash',pan(b));fx.play('ko',pan(b));
   startChange(a,b)
 }
}
function prepareNext(){
 view.prepare?.(reel<0&&cfg.mode!==1&&bossZone(opponent+1)||drawArena(),reel>=0?cfg.ids:matchIds(Math.min(LAST,opponent+1)))
}
function startChange(a,b){
 const preview=reel>=0,next=!preview&&cfg.mode!==1&&bossZone(a.side===0?opponent+1:opponent)||drawArena();
 const nextReel=preview&&reel!==lastReel?reelOrder[(reelOrder.indexOf(reel)+1)%FX.length]:-1;
 const terminal=!preview&&cfg.mode!==1&&(opponent===LAST&&a.side===0||cfg.mode===2&&a.side===1||cfg.mode===0&&a.side===1&&lives<=1);
 if(terminal)verdict={id:a.id,side:a.side,bricks:a.hp,hits:a.hits,best:a.best,arena:stage,wins:opponent+(a.side===0?1:0),boss:opponent===LAST,rival:opponent};
 // Even the last circuit victory and a CPU win go through the same molten
 // breakup before the next stage settles. Never drop the winner mid-shot.
 view.lightFuse(b);fx.play('ready',0,.9);
 transit={elapsed:-1.28,loser:b,nextReel,advance:true,rematch:false,switched:false,next,terminal,
   scored:roster[a.id][0],winner:a.side,remaining:a.hp,effect:new ArenaMorph(view,duel,b,next,true,true)};
 game.classList.add('transfer');state='ko';koWord=clock+.09;
 resetInputs();acc=0;
}
window.morphBeat=(n,pan,v)=>fx.play(n,pan,v);
function changeFrame(dt){
 const c=transit;
 const old=c.elapsed,t=c.elapsed+=dt*(c.elapsed>.18&&c.elapsed<2.6?.41*(window.morphPace||1):1);
 if(old<-.5&&t>=-.5)fx.play('surge',0,.8);
 if(old<0&&t>=0){
   // The last brick goes off and takes the arena with it.
   view.blowFuse(c.loser);fx.finale('lastbrick','crash',0,1);fx.play('scatter',0,1.2);fx.contact({move:'grab',heavy:true,loss:20,a:duel.bots[0],b:duel.bots[1]},0,stage)
 }
 if(!c.switched)duel.step(dt,[{},{}]);
 if(koWord&&clock>=koWord){
   koWord=0;announce('K.O.!',.51);$('banner').className='koWord'
 }
 if(t>=.18&&!c.switched){
   c.switched=true;
   c.effect.begin(view);resetInputs();queued=-1;
   if(reel===lastReel)nextPreview(c.next);
   else if(c.nextReel>=0){rememberReel();stageReel(c.nextReel,c.next)}
   else {
     keepUp(c.winner===0);if(cfg.mode===0){if(c.winner===0){mercy=0;if((opponent+1)%5===0)lives=Math.min(3,lives+1)}else{lives--;mercy++}}
   buildMatch(round+(c.terminal?0:1),c.next,Math.min(LAST,opponent+(c.winner===0?1:0)));
     if(c.terminal){
       const won=duel.bots[c.winner],lost=duel.bots[1-c.winner];
       won.hp=c.remaining;won.size=Duel.sizeOf(won);lost.hp=0;duel.winner=c.winner;
     }
   }
   fx.play('bits',0,.40)
 }
 if(reel<0&&old<.72&&t>=.72)announce(c.scored+' wins',1.03,true);
 if(old<1.18&&t>=1.18)fx.play(['cable','piston','arc','surge','freight','arc'][arenaBase(stage)],0,.36);
 if(!c.terminal&&old<2.41&&t>=2.41){
   announce(arenas[stage],1.08,true);
   const title=document.createElement('small');
   title.textContent=reel===lastReel?c.scored+' wins':(c.nextReel>=0?'Next finisher':cfg.mode===1?'Next fight':stage===14?'FINAL BOSS':stage===5?'MID BOSS':cfg.mode===2?'Circuit '+(opponent+1)+' / '+FIGHTS:c.winner===0?'Next opponent':cfg.mode===0?(lives===1?'Last life':lives+' lives left')+' · Rematch':'Next fight')+'  ·  '+roster[duel.bots[1].id][0];
   $('banner').prepend(title)
 }
 if(t<2.73)return;
 c.effect.finish(view);
 // Returning to the lobby resumes at the arena reached by an actual fight.
 // A replay must never change the player's chosen opening arena.
 if(reel<0&&arenaOrder.includes(stage)){cfg.stage=stage;save()}
 transit=null;game.classList.remove('transfer');acc=0;resetInputs();
 if(c.terminal){
   state='result';openDialog('result');fx.play(c.winner===0?'win':'lose');return
 }
 if(reel===lastReel){state='review';return}
 prepareNext();
 if(c.nextReel>=0){state='fight';cueReel();return}
 state='ready';remaining=2.05;
 game.classList.remove('cinematic');controls();hud();fx.play('start')
}
function hud(){
 if(reel>=0)return;
 const sd=duel.showdown,visible=!!sd&&!duel.combo&&state==='fight';
 const strip=$('sudden');
 strip.hidden=!visible;game.classList.toggle('showdown',visible);
 if(visible){
   const seconds=Math.ceil(sd.left),leader=duel.showdownLeader();
   const side=leader===null?'Even':(leader===0?'P1':modeName())+' leads';
   const key=seconds+side;
   if(strip.dataset.clock!==key){
     strip.dataset.clock=key;strip.classList.toggle('urgent',seconds<=4);
     strip.querySelector('b').textContent=seconds;
     strip.querySelector('em').textContent=seconds<=4?side+' at buzzer':'Next clean hit wins';
     if(seconds<=4)fx.play('snap',0,.53)
   }
 }
 for(const b of duel.bots){
   const i=b.side,el=$('bar'+i),e=Math.floor(b.energy),value=b.hp+'-'+e;
   if(el.dataset.hp!==value||state==='ready'){
     el.dataset.hp=value;el.querySelector('strong').textContent=b.hp;
     el.querySelectorAll('.life>*').forEach(n=>n.style.transform='scaleX('+b.hp/b.maxHP+')');
     el.querySelector('.charge i').style.transform='scaleX('+e/100+')';el.querySelector('.charge').classList.toggle('charged',e===100);
     el.querySelector('.energy').textContent=e===100?roster[b.id][3]+' ready'+(i&&cfg.mode!==1||Remote.seat(i)?'':hasTouch()?' · tap Punch':device==='pad'?' · RT':i?' · L or O':' · H or T'):'Blitz '+e+'%';
   }
   const pad=$('pad'+i);
   sticks[i].charge(b,duel.bots[1-i]);
   if(pad)sticks[i].paint(pad,b);
   const fin=$('fin'+i);
   if(fin)fin.hidden=state!=='fight'||!!duel.combo||duel.winner!==null||!Duel.isTiny(duel.bots[1-i]);
 }
 $('touch').hidden=!!duel.combo?.finish||state==='ko';$('keys').hidden=$('touch').hidden;
 teachMove();
 $('camera').hidden=visible||!!duel.combo?.finish||state==='ko';
}
function controls(){
 if(reel>=0||transit)return;
 $('finish').hidden=false;
 const local=cfg.mode===1,users=(local?[0,1]:[0]).filter(i=>!Remote.seat(i));
 game.classList.toggle('dual',local&&users.length>1);const isTouch=hasTouch();
 const keyList=device==='pad'&&connected?['LS Walk / run','RS Attacks','LS Flick ↑ jump','LS Flick ↓ sweep','RS ↑ Slam','RS → Punch','RS ↓ Sweep','RS ← Kick']:
 local?['WASD P1','F G R H Attacks','1–4 Kicks','C Guard','Arrows P2','J K U L Attacks','7–0 Kicks','M Guard']:
 ['WASD Move','Double-tap Run','Space Jump','↑ Slam','→ Punch','↓ Sweep','← Kick',cam===2?'Q/E Orbit':'V Camera'];
 $('keys').innerHTML=isTouch?'':keyList.map(s=>{let [k,t]=s.split(' ');return '<span><kbd>'+k+'</kbd>'+s.slice(k.length+1)+'</span>'}).join('');
 $('touch').innerHTML=isTouch?users.map(TwinStick.markup).join(''):'';
 $('finish').innerHTML=users.map(i=>'<button hidden id="fin'+i+'" data-side="'+i+'" data-cmd="finish">'+(local?'P'+(i+1)+' ':'')+'Finish him'+(isTouch?'':device==='pad'?' · LT':i?' · O':' · T')+'</button>').join('');
}
const button=(a,s,cls='')=>'<button class="rowbtn '+cls+'" data-action="'+a+'">'+s+'</button>';
function openDialog(id){
 resetInputs();dialog=id;fx.stop();
 let title='',body='',closable=true;
 if(id==='hyper'||id==='tiny-sweep'){
   const sweep=id==='tiny-sweep';
   title=sweep?'Last Brick Standing':'Super Hyper';
   body='<p>'+(sweep?'Both bots are down to their last brick. Watch the sweep, the bounce and the finishing slam.':'Watch a full-size bot land the one-handed Crane Slam. As the winner gets smaller, the finishing move changes.')+'</p>'+
      button(sweep?'hearSweep':'hearHyper','Play with sound','main')+button('close','Main menu')
 }else if(id==='demolition'){
   title='Last Brick Standing';
   body='<p>Hear the brick crack on the first hit, the deck bounce and the final wrecking-ball slam.</p>'+
     button('hearLast','Play with sound','main')+button('close','Main menu')
 }else if(id==='pause'){
   title=fightLabel();body=button('close','Resume','main')+button('fullscreen',wideRequested||document.fullscreenElement?'Exit landscape / fullscreen':'Landscape / fullscreen')+button('help','How to play')+button('options','Game settings')+button('restart','Restart match')+button('home','Main menu')
 }else if(id==='help'){
   title='How to play';
   body=`<div><h3>Two sticks</h3>
   <p>In solo fights, follow the glowing stick directions. A + means move both sticks together. New moves appear as you win. Switch Move tips off in Game settings.</p>
   <p><b>Left stick:</b> push any direction to move all the way around the ring. Flick the same direction twice and hold to run. A quick flick up jumps. A quick flick down sweeps. A swing goes where it was aimed, so circle and it misses.</p>
   <p><b>Right stick:</b> up = slam, right = punch, down = sweep, left = kick. Tap center for Blitz or the finishing move when ready.</p>
   <p><b>Running Hyper:</b> run toward the opponent and punch, kick or slam. Each running Hyper attack hits harder, carries extra momentum and breaks more bricks.</p>
   <h3>One KO wins</h3>
   <p>One KO wins. Every knockout rips the arena apart and rebuilds it as a different one. Thirteen arenas are in the mix, and each one fights back in its own way. Beat thirteen rivals, each tougher than the last, then Dreadmaul in the Iron Citadel, then Omega on the Black Sun Throne.</p>
   <p><b>Blitz and Finish</b> light up on the right stick. Tap the right stick center. Blitz needs a full meter. Your rival melts down to one last brick. When they reach their smallest form, land any clean blow or use Finish. That last brick then blows the arena apart. Every fighter has a signature Super Hyper, and more unlock at random.</p>
   <p><b>Last Brick Standing</b> starts when both bots are down to one brick. A winning sweep takes the legs out before the slam. After ten seconds, remaining bricks, hits, then last contact break a tie. An exact tie is settled at random.</p>
   <p>Jump over sweeps and floor traps. A grab or heel trip breaks a guard. Slams can shift the floor.</p>
   <h3>Camera</h3><p>Chase swings all the way around with the fight. Side keeps the fighters in profile. Tap the camera to choose a view or press V to cycle. Only Free lets you drag or use Q and E to orbit during a fight. Each new arena starts in Chase.</p>
   <h3>Keyboard</h3><p>In solo, use WASD and the arrow keys as two sticks. You can also use these shortcuts.</p>
   <p><b>P1</b> · WASD move, F jab, G smash, R grab, H Blitz, C guard, Space jump, left Shift dash, T finish. 1 Kick, 2 Spin, 3 Sweep, 4 Trip.</p>
   <p><b>P2</b> · Arrows move, J jab, K smash, U grab, L Blitz, M guard, I jump, right Shift dash, O finish. 7 Kick, 8 Spin, 9 Sweep, 0 Trip.</p>
   <h3>Gamepad</h3><p>Use both analog sticks like the touch controls. Double-flick the left stick to run; click right for the center action. X jab, Y smash, B grab, A jump, LB guard, RB dash, RT Blitz, LT finish.</p></div>`+button('close','Got it','main')
 }else if(id==='mode'){
   title='Match settings';
   body=names.map((s,i)=>button('type:'+i,s+(i===1?' <b>Local</b>':i===2?' <b>Boss ladder</b>':''),cfg.mode===i?'chosen':'')).join('');
   if(cfg.mode!==1)body+='<h3>CPU difficulty</h3><div class="three">'+ranks.map((s,i)=>button('rank:'+i,s,cfg.rank===i?'chosen':'')).join('')+'</div>';
   body+='<p>Every knockout brings a new arena. '+(cfg.mode===1?'':'Thirteen rivals, then two bosses. Each one is faster, smarter and tougher than the last. ')+(cfg.mode===2?'Win fifteen straight fights, including both bosses.':cfg.mode===1?'Both players keep their bots.':'Defeat all thirteen rivals to reach the two bosses.')+'</p>';
   body+=button('kicksDemo','Watch kicks')+button('miniDemo','Watch a tiny sweep')+button('reel','Super Hyper finishers')+button('last','Watch Last Brick Standing')+button('close','Done')
 }else if(id==='angles'){
   title='Fight camera';
   body=button('view:'+CHASE,'Chase <b>Full 360</b>',cam===CHASE?'chosen detail':'detail')+button('view:0','Side <b>Classic profile</b>',cam===0?'chosen detail':'detail')+
     '<div class="three">'+cams.slice(1,4).map((s,i)=>button('view:'+(i+1),s,cam===i+1?'chosen':'')).join('')+'</div>'+
     '<div class="three">'+cams.slice(4,CHASE).map((s,i)=>button('view:'+(i+4),s,cam===i+4?'chosen':'')).join('')+'</div>'+
   '<div class="three">'+cams.slice(CHASE+1).map((s,i)=>button('view:'+(i+CHASE+1),s,cam===i+CHASE+1?'chosen':'')).join('')+'</div>'+
     '<p>Choose Free to orbit by dragging. The next arena returns to Chase.</p>';
 }else if(id==='options'){
   title='Game settings';
   body=[['sound','Sound',cfg.mute?'Off':'On'],...(window.SOUNDTRACK?[['music','Music',['Off','Low','Medium','High'][cfg.music??2]]]:[]),['camera','Camera',cams[cam]],['tips','Move tips',cfg.tips?'On':'Off'],['input','Controls',['Auto','Touch','Keys'][cfg.controls]],['steady','Camera shake',cfg.steady?'Off':'On'],['res','Graphics',['Auto','Sharp','Fast'][cfg.quality]]].map(([a,b,v])=>button(a,b+'<b>'+v+'</b>','detail')).join('')+button('close','Done','main');
 }else if(id==='arenas'){
   title='Select arena';body=arenaOrder.map(i=>[arenas[i],i]).map(([s,i])=>'<button class="rowbtn art '+(i===cfg.stage?'chosen':'')+'" data-action="arena:'+i+'" style="background-image:linear-gradient(90deg,#080c1d 15%,#08112164),url(scene'+i+'.webp)">'+s+'</button>').join('')+
     button('melt','Watch KO & brick vault','main')
 }else if(id.startsWith('pick')){
   const slot=+id.slice(-1);title=(slot?modeName():'P1')+' · Select bot';
   body='<div class="bots">'+Duel.playable.map(i=>{const f=roster[i];return '<button class="rowbtn bot'+(i===cfg.ids[slot]?' chosen':'')+'" data-action="bot:'+i+'" style="--paint:'+f[2]+';--edge:'+f[1]+';--at:'+Duel.playable.indexOf(i)*100/(Duel.playable.length-1)+'%"><i></i>'+f[0]+'<b>'+f[3]+'</b></button>'}).join('')+'</div>'
 }else if(id==='result'){
   closable=false;
   const champ=verdict,won=champ.side===0;
   title=won?(champ.boss?'OMEGA DESTROYED':'Circuit champion'):(cfg.mode===0?'Out of lives':roster[champ.id][0]+' wins!');
   body='<div><h3>'+arenas[champ.arena]+' · '+champ.wins+' / '+FIGHTS+' ladder wins</h3><div class="stats"><div><strong>'+champ.bricks+'</strong>Bricks left</div><div><strong>'+champ.hits+'</strong>Hits</div><div><strong>'+champ.best+'</strong>Best combo</div></div></div>'+ (champ.boss&&!won?button('retryBoss','Retry Omega','main'):'')+(!won&&cfg.mode===0&&champ.rival>=5?button('checkpoint','Continue from fight '+(Math.floor(champ.rival/5)*5+1),'main'):'')+button('circuit','New ladder · '+arenas[stage],'main')+button('home','Main menu');
 }
 $('modal').innerHTML=(closable?'<button class="cross" data-action="close" aria-label="Close">'+icon('close')+'</button>':'')+'<h2 id="dialogTitle">'+title+'</h2><div class="stack">'+body+'</div>';
 $('modal').scrollTop=0;$('overlay').hidden=false
}
function closeDialog(){
 dialog='';$('overlay').hidden=true;pacer.reset();last=performance.now();acc=0;resetInputs()
}
function back(){
 if(reel>=0){quitReel();return}
 if(dialog==='result'){lobby();return}
 if(dialog==='angles'){closeDialog();return}
 if(!screen()&&dialog&&dialog!=='pause'){openDialog('pause');return}
 if(dialog)closeDialog();else if(state==='tour')lobby();else if(state==='fight'||state==='ready')openDialog('pause')
}
function activate(a){
 const [key,num]=a.split(':'),val=Number(num);
 if(transit&&key!=='exitReel')return;
 if(key==='hearLast'||key==='hearSweep'||key==='hearHyper'){
   previewMute=cfg.mute;cfg.mute=false;setAudio();
   if(key==='hearHyper')playReel(FX[0]);else playLast(cfg.stage,key==='hearSweep');
   return
 }
 if(key==='last'||key==='miniDemo'){playLast(cfg.stage,key==='miniDemo');return}
 if(key==='kicksDemo'||key==='switchReel'&&!kicksReel()){playKicks(0,key==='switchReel'?stage:cfg.stage);return}
 if(key==='reel'||key==='switchReel'||key==='melt'){
   const zone=key==='switchReel'?stage:cfg.stage;
   playReel(FX[key==='melt'?11:arenaOrder.indexOf(zone)%12],zone);return
 }
 if(key==='prevScene'||key==='nextScene'||key==='replayScene'){changeScene(key==='prevScene'?-1:key==='nextScene'?1:0);return}
 if(key==='exitReel'){quitReel();return}
 if(key==='testDeck'){
   const angle=stroke*Math.PI*.5,rad=stage===1?5.7:stage>5?5.2:6.5;
   const x=stage>=3&&stage<6?[0,4.8,-4.8,9.6,-9.6][stroke%5]:stage===0?0:cos(angle)*rad;
   const z=stage===1||stage===2||stage>5?sin(angle)*rad:0;stroke++;
   const hit=duel.terrain.preview(x,z);if(hit)event('deck',{hit,fin:false});
   return
 }
 if(key==='type'||key==='rank'){if(key==='type')cfg.mode=val;else cfg.rank=val;renderPick();save();openDialog('mode');return}
 // The plain button opens the picker. Only an indexed choice may set the arena.
 if((key==='bot'||key==='arena')&&num!==undefined){
   if(key==='bot'?!Duel.playable.includes(val):!arenaOrder.includes(val))return;
   if(!Number.isInteger(val)||!(key==='bot'?roster:arenas)[val])return;
   if(key==='bot')cfg.ids[+dialog.slice(-1)]=val;else cfg.stage=val;
   closeDialog();refresh();return
 }
 if(key==='music'){cfg.music=((cfg.music??2)+1)%4;setAudio();save();openDialog('settings');return}
 if(key==='sound'||key==='audioBtn'){cfg.mute=!cfg.mute;setAudio();if(!cfg.mute){musicStart();fx.play('select')}}
 if(key==='tips'){cfg.tips=!cfg.tips;if(!screen())teachMove()}
 if(key==='input'){cfg.controls=(cfg.controls+1)%3;if(!screen()){controls();hud()}}
 if(key==='camera'){
   if(!dialog){openDialog('angles');return}
   camera(cam+1,true)
 }
 if(key==='view'&&dialog==='angles'&&cams[val]){
   closeDialog();camera(val,true);return
 }
 if(key==='steady')view.steady=cfg.steady=!cfg.steady;
 if(key==='res'){pacer.reset();cfg.quality=(cfg.quality+1)%3;view.quality=[1,1,.7][cfg.quality];view.resize()}
 save();
 if(dialog==='options'&&key!=='close'){openDialog('options');return}
 if(key==='start'||key==='tourStart')start();
 if(key==='circuit')start(0,false,stage);
 if(key==='retryBoss'){start(LAST,false,14,LAST);return}
 if(key==='restart')start(round,false,stage,opponent,true);
 if(key==='checkpoint'){const n=Math.floor(verdict.rival/5)*5;closeDialog();start(n,false,drawArena(),n)}
 if(key==='helpBtn'||key==='help')openDialog('help');
 if(key==='optionBtn'||key==='options')openDialog('options');
 if(key==='arenaName'||key==='arena'||key==='arenas')openDialog('arenas');
 if(key==='pick0'||key==='pick1'||key==='mode')openDialog(key);
 if(key==='close'||key==='pauseBtn')back();
 if(key==='exitTour'||key==='home')lobby();
 if(key==='tour'){show('tour');refresh();view.pitch=.57}
 if(key==='fullscreen'){toggleWide();if(dialog==='pause')openDialog('pause')}
}
function setDevice(type){
 if(type===device||type!=='touch'&&fingers.size)return;
 device=type;if(cfg.controls===1)return;
 if(!screen()&&state!=='loading'&&!transit){controls();hud()}
}
document.addEventListener('click',e=>{
 if(state==='loading')return;
 const el=e.target.closest('button');
 if(!el){if(e.target===$('overlay')&&dialog!=='result')back();return}
 if(el.dataset.cmd)return;
 musicStart();fx.play('menu');
 if(el.dataset.pick!==undefined){cycle(+el.dataset.pick,+el.dataset.way);return}
 activate(el.dataset.action||el.id)
});
function readLever(f,e){
 const r=f.el.getBoundingClientRect(),range=r.width*.337;
 const dx=e.clientX-r.left-r.width*.5,dy=e.clientY-r.top-r.height*.5;
 const turned=shell.classList.contains('sideways');
 const x=(turned?dy:dx)/range,z=(turned?-dx:dy)/range;
 const dist=hypot(x,z),n=max(1,dist);
 if(dist>.395)f.moved=true;
 sticks[f.i].set(f.hand,x,z,performance.now()*.001);
 f.el.firstElementChild.style.transform='translate('+x*r.width*.23/n+'px,'+z*r.width*.23/n+'px)'
}
document.addEventListener('pointerdown',e=>{
 if(state==='loading')return;
 musicStart();
 if(e.pointerType==='touch'&&!hasTouch())setDevice('touch');
 if(dialog)return;
 const el=e.target.closest('[data-side]');
 if(el){
   e.preventDefault();
   const i=+el.dataset.side,hand=el.dataset.stick;
   if(!hand){if(el.dataset.cmd)taps[i][el.dataset.cmd]=true;return}
   for(const other of fingers.values())if(other.el===el)return;
   const f={el,i,hand,moved:false,at:performance.now()};
   fingers.set(e.pointerId,f);el.setPointerCapture(e.pointerId);
   el.classList.add('held');readLever(f,e);
 }else if(reel<0&&!e.target.closest('button')&&(state==='tour'||cam===2&&(state==='fight'||state==='ready'))&&!duel.combo){
   drag={...point(e),id:e.pointerId,moved:false};view.dragging=true;
 }
});
// A tap in Arena Cam strikes the same live surface used by combat.
// Trace against the deforming deck so a raised terrace selects the right gate.
function tapDeck(x,y){
 const cam=view.camera;
 const ray=new THREE.Raycaster();
 ray.setFromCamera(new THREE.Vector2(2*x/view.width-1,1-2*y/view.height),cam);
 const p=new THREE.Vector3(),deck=duel.terrain,dir=ray.ray.direction;
 if(dir.y>=-.0001)return false;
 const lo=max(0,(cam.position.y-4.25)/-dir.y),hi=min(cam.far,(cam.position.y+.2)/-dir.y);
 let a=lo;
 for(let i=1;i<=110;i++){
   let b=lo+(hi-lo)*i/110;
   ray.ray.at(b,p);
   if(p.y>deck.height(p.x,p.z)){a=b;continue}
   for(let j=0;j<9;j++){
     const m=(a+b)*.5;ray.ray.at(m,p);
     if(p.y>deck.height(p.x,p.z))a=m;else b=m
   }
   if(hypot(p.x,p.z)>13.2)return false;
   const hit=deck.preview(p.x,p.z);
   if(hit)event('deck',{hit,fin:false});
   return !!hit
 }
 return false
}
function rotate(dx,dy){
 if(state!=='tour'&&cam!==2)return;
 view.bearing+=dx;view.pitch=clamp(view.pitch+dy,.18,1.31)
}
document.addEventListener('pointermove',e=>{
 const f=fingers.get(e.pointerId);
 if(f)readLever(f,e);
 if(drag?.id===e.pointerId){
   const p=point(e),dx=(drag.x-p.x)/view.width*5.9,dy=(p.y-drag.y)/view.height*1.73;
   if(!drag.moved&&hypot(p.x-drag.x,p.y-drag.y)<6)return;
   drag.moved=true;
   if(dx||dy)rotate(dx,dy);drag.x=p.x;drag.y=p.y;
 }
});
function release(e){
 const f=fingers.get(e.pointerId);
 if(f){
   const pad=sticks[f.i],now=performance.now(),cancel=e.type!=='pointerup';
   if(!cancel&&!f.moved&&now-f.at<375)pad.center(f.hand);
   pad.set(f.hand,0,0,now*.001,cancel);
   fingers.delete(e.pointerId);f.el.classList.remove('held');f.el.firstElementChild.style.transform='none'
 }
 if(drag?.id===e.pointerId){
   if(state==='tour'&&e.type==='pointerup'&&!drag.moved&&!dialog){const p=point(e);tapDeck(p.x,p.y)}
   drag=null;view.dragging=false
 }
}
for(const n of ['pointercancel','pointerup','lostpointercapture'])document.addEventListener(n,release);
document.addEventListener('contextmenu',e=>e.preventDefault());
document.addEventListener('keydown',e=>{
 if(state==='loading')return;
 if(e.key==='Tab')return;
 if(e.code==='Enter'&&document.activeElement?.matches('button:focus-visible')&&document.activeElement.offsetWidth>0)return;
 if(e.ctrlKey||e.altKey||e.metaKey)return;
 musicStart();
 if(['demolition','hyper','tiny-sweep'].includes(dialog)&&(e.code==='Enter'||e.code==='Space')){
   e.preventDefault();if(!e.repeat)activate(dialog==='hyper'?'hearHyper':dialog==='tiny-sweep'?'hearSweep':'hearLast');return
 }
 if(e.code==='Escape'||e.code==='KeyP'){if(!e.repeat)back();return}
 if(reel>=0){
   if(['ArrowLeft','ArrowRight','Space'].includes(e.code)){
     e.preventDefault();if(!e.repeat)changeScene(e.code==='ArrowLeft'?-1:e.code==='ArrowRight'?1:0)
   }
   return
 }
 if(dialog||transit)return;
 if(e.code==='Enter'&&screen()){e.preventDefault();if(!e.repeat)start();return}
 setDevice('keys');
 if(screen()&&['ArrowLeft','ArrowRight'].includes(e.code)&&!e.repeat){cycle(2,e.code==='ArrowLeft'?-1:1);return}
 if(e.code==='KeyV'&&!e.repeat&&!duel.combo&&!transit)camera(cam+1,true);
 if(e.code==='Space'||e.code.startsWith('Arrow'))e.preventDefault();
 if(!e.repeat){
   held[e.code]=true;if(!screen()&&!fingers.size)keyboardSticks();
   for(let i=0;i<2;i++){const cmd=actions[keys[i].indexOf(e.code)-4];if(cmd)taps[i][cmd]=true}
 }
});
document.addEventListener('keyup',e=>{held[e.code]=false;if(!dialog&&!screen()&&reel<0&&!fingers.size)keyboardSticks()});
function poll(dt){
 try{gamepads=Array.from(navigator.getGamepads?.()||[]).filter(Boolean)}catch{gamepads=[]}gamepads=Remote.merge(gamepads);connected=gamepads.some(g=>g&&!g.remote);
 const gp=gamepads[0]?.remote?null:gamepads[0],btn=gp?.buttons.map(x=>x.pressed)||[];
 if(gp){
   if(btn.some(Boolean)||gp.axes.some(x=>Math.abs(x)>.28))setDevice('pad');
   if(btn[9]&&!wasPad[9]){if(screen()&&!dialog)start();else back()}
   else if(dialog){
     let opts=Array.from($('modal').querySelectorAll('.rowbtn')),n=opts.indexOf(document.activeElement);
     if(btn[1]&&!wasPad[1])back();
     if(btn[12]&&!wasPad[12]||btn[13]&&!wasPad[13])opts[(n+(btn[12]?-1:1)+opts.length)%opts.length]?.focus();
     if(btn[0]&&!wasPad[0])opts[Math.max(0,n)]?.click();
   }else if(screen()){
     if(btn[0]&&!wasPad[0])start();
     if(btn[14]&&!wasPad[14]||btn[15]&&!wasPad[15])cycle(0,btn[14]?-1:1);
     if(btn[4]&&!wasPad[4]||btn[5]&&!wasPad[5])cycle(2,btn[4]?-1:1);
     if(btn[3]&&!wasPad[3])openDialog('mode');
   }
 }
 wasPad=btn;
 if(reel<0&&!dialog&&state!=='lobby'&&state!=='ko'&&!duel.combo){
   const spin=(held.KeyE?1:0)-(held.KeyQ?1:0)+(state==='tour'&&Math.abs(gp?.axes[2])>.22?gp.axes[2]:0);
   if(spin&&(state==='tour'||cam===2))rotate(spin*dt*2.65,0)
 }
}
function keyboardSticks(){
 if(cfg.mode===1)return;
 const t=performance.now()*.001;
 sticks[0].set('move',+!!held.KeyD-!!held.KeyA,+!!held.KeyS-!!held.KeyW,t);
 sticks[0].set('fight',+!!held.ArrowRight-!!held.ArrowLeft,+!!held.ArrowDown-!!held.ArrowUp,t)
}
function input(i){
 const gp=gamepads[i],k=keys[i],lever=sticks[i],b=gp?.buttons,now=performance.now()*.001;
 lever.charge(duel.bots[i],duel.bots[1-i]);
 if(gp&&(gp.remote||device==='pad'&&!fingers.size)){
   lever.set('move',gp.axes[0]||0,gp.axes[1]||0,now);
   lever.set('fight',gp.axes[2]||0,gp.axes[3]||0,now);
   if(b[10]?.pressed&&!lever.l3)lever.center('move');
   if(b[11]?.pressed&&!lever.r3)lever.center('fight');
   lever.l3=!!b[10]?.pressed;lever.r3=!!b[11]?.pressed
 }
 const action=lever.read(now);
 let {x,z}=action;
 if(cfg.mode===1&&device==='keys'&&!gp?.remote){lever.set('move',+!!held[k[1]]-!!held[k[0]],+!!held[k[3]]-!!held[k[2]],now);const move=lever.read(now);x=move.x;z=move.z;Object.assign(action,move)}
 const c=cos(view.bearing),s=sin(view.bearing);
 const ctrl={...action,x:x*c+z*s,z:-x*s+z*c,...taps[i]};
 if(i===0&&action.run)credit('dash');
 actions.forEach((a,n)=>{if(held[k[4+n]]||b?.[[2,3,1,7,4,0,5,6,12,15,13,14][n]]?.pressed)ctrl[a]=true});
 return ctrl
}
function pauseOnLeave(){
 resetInputs();if(reel<0&&!dialog&&(state==='ready'||state==='fight'))openDialog('pause');
 last=0;pacer.reset();fx.stop();window.songSet?.(0,false)
}
window.addEventListener('blur',pauseOnLeave);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseOnLeave()});
window.addEventListener('resize',scheduleLayout);
window.addEventListener('orientationchange',scheduleLayout);
window.visualViewport?.addEventListener('resize',scheduleLayout);
window.visualViewport?.addEventListener('scroll',scheduleLayout);
window.screen?.orientation?.addEventListener?.('change',scheduleLayout);
document.addEventListener('fullscreenchange',()=>{
 const full=!!document.fullscreenElement;
 if(hadFullscreen&&!full){
   wideRequested=false;
   try{window.screen?.orientation?.unlock?.()}catch{}
 }
 hadFullscreen=full;scheduleLayout()
});
// RAF drives one shared visual/combat clock. Keep the 120 Hz fight steps.
// Absorb a missed refresh over a few paints instead of advancing the lens,
// physics and particles by three different amounts on a single hitch.
class FramePacer{
 constructor(){this.reset()}
 reset(){
   this.debt=0;this.interval=0;this.stalled=0;this.over=this.spare=this.severe=0;this.cool=.55
 }
 delta(raw){
   if(raw<=0)return 0;
   if(raw>.5){
     this.debt=this.interval=0;
     this.stalled++;
     return this.stalled===1?1/60:.115
   }
   this.stalled=0;
   const old=this.interval||min(raw,1/30);
   this.interval=old+(min(raw,.115)-old)*.14;
   const budget=min(.115,max(1/40,old*1.55));
   const dt=min(budget,raw+min(this.debt,max(.002,raw*.22)));
   this.debt=clamp(this.debt+raw-dt,0,.085);
   return dt
 }
 tune(raw){
   // Never drop the active or preloaded scene while a finisher is running.
   if(cfg.quality||!view.quality||raw<=0||transit||tourFlow||duel.combo?.finish||duel.combo?.knockdown)return;
   if(raw>.5){
     if(view.r&&this.stalled>=4){view.fallBack();this.reset()}
     return
   }
   const t=min(raw,.08);
   if(this.cool>0){this.cool-=t;return}
   this.severe=raw>.12?this.severe+1:max(0,this.severe-2);
   if(view.r&&this.severe>=9&&view.quality<=.73){
     view.fallBack();this.reset();return
   }
   // Require sustained pressure to drop, then stable headroom to step up.
   this.over=this.interval>.023&&raw>.020?this.over+t:max(0,this.over-t*1.35);
   this.spare=this.interval<.0186&&raw<.021?this.spare+t:max(0,this.spare-4*t);
   let q=view.quality;
   if(this.over>.74&&q>.73)q=max(.72,q-.14);
   else if(this.spare>4&&q<1)q=min(1,q+.07);
   if(q===view.quality)return;
   this.cool=q>view.quality?3:1.05;this.over=this.spare=0;
   view.quality=q;view.resize()
 }
}
const pacer=new FramePacer();
let lastPaint=0;
function frame(now){
 requestAnimationFrame(frame);
 if(document.hidden){last=0;pacer.reset();return}
 const elapsed=last?max(0,(now-last)/1000):0;last=now;
 const active=!dialog&&state!=='lobby';
 let dt=active?pacer.delta(elapsed):min(.115,elapsed);
 // Hold the last explosion so you can watch every brick leave.
 const blast=state==='ko'&&transit&&transit.elapsed<-.78&&!cfg.steady;if(blast)dt*=.3;
 if(active&&(state==='fight'||state==='tour'))pacer.tune(elapsed);
 poll(dt);
 if(dialog&&!view.dirty)return;
 if(!dialog)clock+=dt;
 if(state==='lobby'&&!view.dirty&&(!view.r||now-lastPaint<42||clock>12))return;
 if(state==='ready'&&!dialog)for(const k of[3,2,1])if(remaining>k*.68&&remaining-dt<=k*.68){announce(String(k),.6);$('banner').className='goWord';fx.play('snap',0,.8)}
 if(state==='ready'&&!dialog&&(remaining-=dt)<=0){
   state='fight';announce('Fight!',.35,true);$('banner').className='goWord';fx.play('fight');
 }
 if(state==='fight'&&!dialog){
   acc+=dt*(duel.combo?1:1.13);
   if(kicksReel()&&clock>=resultAt){changeScene(1);return}
   let controls=[{},{}],consumed=false;
   if(reel<0&&acc+1e-10>=1/120){
     controls=[input(0),input(1)];
     if(!duel.combo)for(let i=0;i<2;i++)for(const key of actions)if(controls[i][key])taps[i][key]=true;
   }
   if(duel.combo?.knockdown&&duel.combo.duration-duel.combo.t>.115)taps=[{},{}];
   while(acc+1e-10>=1/120){
     if(!duel.combo&&duel.freeze<=0)consumed=true;
     if(reel===lastReel&&duel.time>=previewAt&&!duel.combo){controls[0]=previewSweep?{sweep:true}:{finish:true};previewAt=Infinity}
     if(kicksReel()&&duel.time>=.36&&!duel.bots[0].hits&&!duel.bots[0].move)controls[0][kicks[reel-10]]=true;
     duel.step(1/120,controls);if(state==='ko')break;acc=max(0,acc-1/120);
     if(kicksReel()||reel===lastReel)controls[0]={};
   }
   if(consumed)taps=[{},{}];
   hud();
 }
 if(state==='tour'&&!dialog){
   duel.terrain.tick(dt);
   if(tourFlow&&(tourFlow.t+=dt*1.55)>=2.53){
     tourFlow.effect.finish(view);tourFlow=null
   }
 }
 if(state==='ko'&&!dialog)changeFrame(blast||elapsed<.09?dt:min(.2,elapsed));
 if(showUntil<=clock){$('banner').style.opacity=0;if($('banner').className==='goWord')$('banner').className=''}
 const paintDt=dialog?0:state==='lobby'?clamp((now-lastPaint)/1000,0,.12):dt;
 const picture=tourFlow?tourFlow.effect.frame(view,duel,tourFlow.t):
   transit?.switched?transit.effect.frame(view,duel,transit.elapsed):duel;
 view.draw(picture,paintDt,reel>=100?0:cam,state==='tour');lastPaint=now;view.dirty=false;Remote.paint();Remote.tick(dialog==='result'?'result':state,duel,id=>roster[id]);

 if(!dialog)fx.venue(stage,view.t,state==='lobby'?'lobby':state==='tour'?'tour':'fight');

}
function init(){
 Remote.init({
  start(){if(dialog==='result'){const b=$('modal').querySelector('.rowbtn.main')||$('modal').querySelector('.rowbtn');b?.click()}else if(dialog)closeDialog();else if(screen())$('start').click()},
  mode(){if(cfg.mode!==1&&screen()){cfg.mode=1;refresh()}else if(cfg.mode!==1){cfg.mode=1;lobby();refresh()}},
  pick(i,d){if(screen()&&!dialog)cycle(i,d)},
  pause(){if(dialog==='pause')closeDialog();else if(!dialog&&(state==='fight'||state==='ready'))openDialog('pause')},
  left(){if(!dialog&&(state==='fight'||state==='ready'))openDialog('pause')},
  controls(){if(!screen()&&state!=='loading'&&!transit){controls();hud()}}
 });
 syncLayout();view=new Stage();view.quality=cfg.quality===2?.7:1;view.resize();
 $('tour').setAttribute('aria-label','Arena cam');
 const params=new URLSearchParams(location.search);
 if(params.get('camera')==='side')cam=cfg.cam=0;
 lobby();
 if(['hyper','tiny-sweep','demolition'].includes(params.get('preview')))openDialog(params.get('preview'));
 else if(params.get('preview')==='last-brick')playLast(cfg.stage);
 else if(params.get('fight')==='last-brick')start(0,true);
 else if(['finishers','melt'].includes(params.get('preview')))playReel(0);
 else if(params.get('preview')==='sweeps')playKicks(2);
 else if(params.get('fight')==='side'){cfg.cam=0;start()}
 else if(params.get('fight')==='boss'){cfg.mode=0;start(LAST,false,14,LAST)}
 else if(params.get('fight')==='boss-entry'){cfg.mode=0;start(LAST-1,false,1,LAST-1); const b=duel.bots[1];b.hp=Duel.TINY;b.size=Duel.sizeOf(b);b.x=2.0;duel.bots[0].x=-2.0}
 else if(params.get('preview')==='arenas')activate('tour')
 view.dirty=false;requestAnimationFrame(frame)
}
requestAnimationFrame(()=>requestAnimationFrame(init));
})();
