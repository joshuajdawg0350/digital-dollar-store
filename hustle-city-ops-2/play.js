'use strict';
// The loop, the controls, the camera feel, the heads-up display and the live street behind the menus.
let match=null,paused=false,finished=false,live=false,lastTime=0,begin=0,drawSize=1,views=[],locals=[],raf=0,autoScale=1,tierPick=null;
const touchDevice=()=>navigator.maxTouchPoints>0||matchMedia('(pointer:coarse)').matches;
const world=document.getElementById('world'),hudRoot=document.getElementById('hud');
const keys=new Set(),actions=[],taps=[],fingers=new Map(),zones=[];
let aimMouse=false,mouseDown=false,drag=null,locked=false,firstTouch=false,frames=0,elapsed=0,calm=0;
const {clamp,wrap}=Ops;
function online(){return typeof Net!=='undefined'&&Net.playing&&(!Net.host||Net.company)} // others are in it: no stopping the clock
const roomOpen=()=>typeof Net!=='undefined'&&Net.playing;
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
let fallLeft=0;
function canSlowFall(){
 return live&&!paused&&!roomOpen()&&locals.length===1&&match.humans.length===1&&!locals[0].dead&&
  !match.winner&&(!match.city||match.city.state==='play')&&config.slowKill&&!config.soft&&!reducedMotion.matches
}
// Ease in over 55 ms and back out by 420 ms. Input and the envelope run on real time.
function fallStep(dt){
 if(!fallLeft)return dt;
 if(!canSlowFall()){fallLeft=0;return dt}
 const left=fallLeft-dt*.5,u=clamp(Math.min((.42-left)/.055,left/.28),0,1);
 fallLeft=Math.max(0,fallLeft-dt);
 return dt*(1-.56*u*u*(3-2*u))
}
// signals from the rules: sound, vibration, and the effects that need them
function cue(k,p,w){
 signalFX(k,p,w);Sound.signal(k,p,w);if(roomOpen()&&Net.host)Net.audio(k,p||{x:0,z:0},w)
}
// One buzz at a time: a stronger one may break in, a weaker one or the next bullet waits its turn.
const buzz={end:0,pri:0,next:{hurt:0,kill:0,boom:0,score:0}};let fightAt=-1e9;
function signalFX(k,p,hit){
 if(!p)return;const mine=locals.includes(p);
 if(k==='kill'&&hit&&mine&&!fallLeft&&canSlowFall())fallLeft=.42;
 if(k==='throw')Crew.threw(p.id,p.util>12?'smoke':'frag');
 if(mine&&['fire','hurt','kill','boom'].includes(k))fightAt=performance.now();
 if(mine&&typeof Pad!=='undefined'&&Pad.on)Pad.rumble(p,k,hit);
 else if(mine&&config.vibe&&touchDevice()&&navigator.vibrate){const e={hurt:[24,240,1],kill:[34,0,2],boom:[45,0,2],score:[60,0,3]}[k],t=performance.now();
  if(e&&t>=buzz.next[k]&&(t>=buzz.end||e[2]>buzz.pri)){buzz.end=t+e[0];buzz.pri=e[2];buzz.next[k]=t+e[1];try{navigator.vibrate(e[0])}catch{}}}
}
// ------------------------------------------------------------------ picture size and quality
const TIER={Battery:0,High:2,Ultra:3};
const phone=()=>config.device==='Auto'?touchDevice()&&Math.min(screen.width,screen.height)<900:config.device==='Phone';
const deviceName=()=>phone()?'Phone':xboxNow()?'Xbox One':'Computer';
const xboxNow=()=>config.device==='Auto'?/Xbox/i.test(navigator.userAgent):config.device==='Xbox One';
const tierNow=()=>config.quality==='Auto'?(tierPick??(phone()||xboxNow()?1:2)):TIER[config.quality]??2;
function sizes(){
 const w=Math.max(1,innerWidth),h=Math.max(1,innerHeight),d=devicePixelRatio||1,t=tierNow();
 const xb=xboxNow(),cap=[480e3,xb?1250e3:1000e3,phone()?1350e3:2073e3,3200e3][t];const auto=config.quality==='Auto'?autoScale:1;
 drawSize=Math.min(d,2,Math.sqrt(cap/(w*h)))*auto;
 // the last pass works at the screen's own size where the device can afford it, so edges stay sharp when the 3D picture is smaller
 // Keep the display and final sight marks legible even when Auto backs
 // off the internal scene. The budget is shared across all local seats.
 const floor=Math.min(d,1.5,Math.sqrt([680e3,1150e3,1650e3,2300e3][t]/(w*h)));
 const out=Math.max(floor,t?Math.min(d,Math.max(drawSize,Math.min(2,Math.sqrt([0,xb?2080e3:1700e3,2300e3,3200e3][t]/(w*h)))*.9)):drawSize);
 return{w:Math.round(w*drawSize),h:Math.round(h*drawSize),sw:Math.round(w*out),sh:Math.round(h*out)}
}
function fit(){if(!Visual.ready)return;Visual.spare=config.quality!=='Auto'&&tierNow()>1;if(Visual.tier!==tierNow())Visual.setTier(tierNow());const s=sizes();Visual.resize(s.w,s.h,s.sw,s.sh)}
const probe=document.createElement('div');probe.style.cssText='position:fixed;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';document.body.append(probe);
const inset=()=>{const c=getComputedStyle(probe);return{t:parseFloat(c.paddingTop)||0,r:parseFloat(c.paddingRight)||0,b:parseFloat(c.paddingBottom)||0,l:parseFloat(c.paddingLeft)||0}};
function resize(){
 fit();if(!match||!live)return;
 const w=innerWidth,h=innerHeight,n=locals.length,split=n===2&&w<h*1.5,s=inset();views=[];
 for(let i=0;i<n;i++){
  const vw=w/(n===1||split||n===3&&i===2?1:2),vh=h/((n===2&&split)||n>2?2:1),x=i%2&&!split?vw:0,y=split?i*vh:i>=2?vh:0;
  views.push({x,y,w:vw,h:vh,p:locals[i],il:x<=0?s.l:0,ir:x+vw>=w-1?s.r:0,it:y<=0?s.t:0,ib:y+vh>=h-1?s.b:0})
 }
 touchLayout();buildHud()
}
// ------------------------------------------------------------------ controls
function fresh(){return{mx:0,my:0,fire:false,aim:false,down:0,joy:false,lock:null,focus:null,dwell:0,wait:0,pull:0,auto:false}}
function clear(){
 fallLeft=0;
 fingers.clear();keys.clear();actions.length=taps.length=0;if(typeof Pad!=='undefined')Pad.reset();aimMouse=mouseDown=false;drag=null;
 for(let i=0;i<4;i++){actions.push({});taps.push(fresh())}
}
clear();
function look(i,dx,dy,factor){
 const p=locals[i],t=taps[i];if(!p||p.dead||paused||!live)return;
 const speed=(Ops.weapon(p).zoom>=2.3?.26:.5)*config.adsSpeed*.01*Ops.weapon(p).zoom/Visual.api.magnification(p);
 const s=config.sens*.01*factor*(1+p.ads*(speed-1));
 const shift=Math.hypot(dx,dy)*s;
 if(shift>.0001){t.pull+=shift;if(t.pull>.033||shift>.023){t.lock=t.focus=null;t.dwell=0;t.auto=false;t.pull=0;t.wait=.29}}
 const tilt=s*dy*(config.flip?-1:1);
 p.a=wrap(p.a+s*dx);p.pitch=clamp(p.pitch-tilt,-1.38,1.25);
 if(p.climb>0&&tilt>0)p.climb=Math.max(0,p.climb-tilt);
}
// One targeting decision per local player. Only send the resulting view and trigger to the host.
function track(i,p,t,c,dt){
 const g=match,v=views[i],w=Ops.weapon(p),touch=!!zones[i]&&t.device!=='mouse'&&t.device!=='pad';
 c.assist=0;c.autoTarget=0;t.auto=false;
 if(p.dead||p.away||p.ascent||!v||begin>0||g.winner||(g.city&&g.city.state!=='play')){
  t.lock=t.focus=null;t.dwell=0;if(p.dead){t.fire=t.aim=false;c.fire=c.aim=false}return
 }
 if(t.born!==p.born||t.slot!==p.slot){t.born=p.born;t.slot=p.slot;t.lock=t.focus=null;t.dwell=0}
 t.wait=Math.max(0,t.wait-dt);t.pull=Math.max(0,t.pull-.055*dt);
 if(t.wait){t.lock=t.focus=null;t.dwell=0;return}
 const zoom=1+(Visual.api.magnification(p)-1)*p.ads, focal=(v.w/v.h<.84?v.h*.563:Math.max(v.h*.724,v.w*.468))*zoom;
 const hf=Math.atan(.5*v.w/focal)*.96,vf=Math.atan(.5*v.h/focal)*.96;
 const lock=config.lockOn,auto=touch?config.autoFire:config.mouseFire;
 const help=config.assist,limit=(touch?.107:t.device==='pad'?.065:.01732)*(1-p.ads*(w.zoom>2.3?.65:.28));
 let best=-2,target=null,yaw=0,tilt=0,strength=0,focus=null,near=1,ax=0,ay=0;
 const eye=Ops.gunY(p),cp=Math.cos(p.pitch),sp=Math.sin(p.pitch);
 for(let j=0;j<g.players.length+g.rigs.length;j++){
  const rig=j>=g.players.length,o=rig?g.rigs[j-g.players.length]:g.players[j];
  if(rig?o.hp<=0||o.guard>0||o.mode==='fall':!Ops.rival(p,o)||Ops.gone(o)||o.inv>0||o.shield||o.crew==='gunner')continue;
  const d=Ops.dist(p,o),dx=wrap(Ops.angle(p,o)-p.a);
  if(d<.16||Math.abs(dx)>hf)continue;
  const y=rig?o.y:Ops.gunY(o)-(o.stance===2?.08:.19),dy=Math.atan2(y-eye,d)-p.pitch;
  if(Math.abs(dy)>vf)continue;
  const dist=Math.hypot(d,y-eye),err=Math.hypot(dx*cp,dy),held=o===t.lock;
  const dot=(Math.cos(dx)*d*cp+(y-eye)*sp)/dist;
  // Widen the cone inside 18 m, keeping the original acquisition and release distances.
  const close=clamp((18-dist)/12,0,1);
  const can=lock&&dist<=(held?21:18)&&dot>=(held?.81:.935)-.085*close;
  const radius=(rig?(o.kind==='drone'?.33:1.05):.235)/dist;
  const direct=err<radius,aim=direct||help&&err<limit;
  if(!can&&!aim)continue;
  if(!rig?!Ops.botSight(g,p,o,true):
    Ops.hidden(g,p,o)||!Ops.clearLine(g,p.x,eye,p.z,o,y,o.box)||
    Ops.place.occludes?.(p.x,eye,p.z,o.x-p.x,y-eye,o.z-p.z))continue;
  // A recon scan may reveal a silhouette, but never pull the reticle through smoke.
  if(g.smoke.length&&Ops.scan(p,o)){
   let hidden=false;
   for(const cloud of g.smoke){
    const x=o.x-p.x,z=o.z-p.z,u=clamp(((cloud.x-p.x)*x+(cloud.z-p.z)*z)/(x*x+z*z||.01),0,1);
    if(Math.hypot(cloud.x-p.x-u*x,cloud.z-p.z-u*z,(eye+u*((rig?o.y:Ops.gunY(o))-eye)-(cloud.y||0)-1.15)*1.3)<3.15&&d>1.6){hidden=true;break}
   }
   if(hidden)continue
  }
  const score=dot-.018*dist/18+.045*close+(held?.23:0);
  if(can&&score>best){best=score;target=o;yaw=dx;tilt=dy;strength=close}
  const grade=direct?-.5+dist*.001:err;
  if(aim&&grade<near){near=grade;focus=o;ax=dx;ay=dy}
 }
 t.lock=target;
 if(target){
  const k=1-Math.exp(-(13+17*strength)*dt),cap=(2.45+3.2*strength)*dt;
  p.a=wrap(p.a+clamp(yaw*k,-cap,cap));p.pitch=clamp(p.pitch+clamp(tilt*k,-cap,cap),-1.38,1.25)
 }else if(help&&focus&&(c.aim||c.fire||auto)&&near>0){
  const k=1-Math.exp(-dt*(touch?14:8));
  p.a=wrap(p.a+ax*k);p.pitch=clamp(p.pitch+ay*k,-1.38,1.25);
 }
 const rigFocus=focus&&g.rigs.includes(focus);
 if(focus&&auto&&!c.fire&&(!Ops.autoClear(g,p,focus,rigFocus)||p.view&&!Ops.autoClear(g,p,focus,rigFocus,p.view)))focus=null;
 t.dwell=focus&&focus===t.focus?t.dwell+dt:0;t.focus=focus;
 // Don't cancel a manual reload, fire a launcher automatically or shoot as a new finger pulls off target.
 t.auto=!!(auto&&!c.fire&&w.i!==9&&focus&&near<0&&(!target||target===focus)&&t.dwell>=.085-.03*strength&&!p.load&&!p.swap&&!p.melee&&!c.reload&&!c.swap&&!c.melee);
 if(t.auto){
  c.fire=true;c.autoTarget=1+(rigFocus?g.players.length+g.rigs.indexOf(focus):g.players.indexOf(focus))
 }
}
function sightReady(p){
 return live&&!paused&&!finished&&!p.dead&&!p.away&&!p.hideGun&&!p.ascent&&!(p.swap>0||p.load>0||p.melee>0)
}
// Project the last drawn optic using the weapon camera, in this player's CSS pixels.
// A long scope includes both ends and the tube. Ignore empty space around the gun.
function sightAt(v,p,x,y){
 const c=v.camera;if(!c||!sightReady(p))return false;
 const f=Crew.fpv[p.id],wi=Ops.weapon(p).i;
 if(!f||f.camera!==c||f.sightWi!==wi||!f.m)return false;
 const A=Crew.gear[Crew.NAMES[wi]].a;
 if(!A.scope&&!A.ret)return false;
 if(c.lens)return Math.hypot(x-v.w*.5,y-v.h*.5)<=.415*Math.min(v.w,v.h);
 function project(pt){
  const d=Crew.sub(Crew.at(f.m,pt),[c.x,c.y,c.z]),z=Crew.dot(d,c.f);
  if(z<=.012)return null;
  const k=f.focal/z;
  return {x:v.w*.5+Crew.dot(d,c.r)*k,y:v.h*.5-Crew.dot(d,c.u)*k,r:Math.max(26,pt[3]*1.25*k+8)}
 }
 const a=project(A.scope?[A.eye[0],A.eye[1],A.eye[2]+.045,A.scope]:A.ret);
 if(!a)return false;
 const b=A.scope&&project(A.lens);
 if(!b)return Math.hypot(x-a.x,y-a.y)<=a.r;
 const dx=b.x-a.x,dy=b.y-a.y,u=clamp(((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy||1),0,1);
 return Math.hypot(x-a.x-u*dx,y-a.y-u*dy)<=a.r+(b.r-a.r)*u
}
function touchLayout(){
 // Resizing cancels fingers, but a completed aim tap belongs to the operator.
 const aimed=new Set(zones.filter((z,i)=>taps[i]?.aim).map(z=>z.v.p));
 for(const p of locals)p.sightRoom=null;
 const parent=$('touch');parent.innerHTML='';zones.length=0;fingers.clear();
 if(!live||padOn()&&locals.length===1||!(touchDevice()||firstTouch||location.hash==='#touch'))return;
 parent.style.setProperty('--alpha',config.alpha/100);
 views.forEach((v,i)=>{
  const div=document.createElement('div'),p=locals[i],w=v.w,h=v.h,port=h>w;
  const W=w-v.il-v.ir,H=h-v.it-v.ib;
  const u=Math.min(W/355,H/(port?495:375),1.32);
  const s=Math.min(config.size/100*u,W/362,H/(port?470:378)),L=v.il,R=w-v.ir,B=h-v.ib;
  const edge=Math.min(W*.055,Math.max(12*u,(W-326*s)/2),64*u);
  const base=Math.max(63*s,Math.min(130*s,H*.17));
  const rad=55*s,left=L+edge+rad,top=B-base-rad;
  div.className='zone';div.style.cssText=`left:${v.x}px;top:${v.y}px;width:${w}px;height:${h}px;--op:${p.op.color};--u:${s}`;
  let html=`<div class="stick" style="left:${left}px;top:${top}px;width:${rad*2}px;height:${rad*2}px"><svg viewBox="0 0 30 20"><path d="M5 10 15 4 25 10 M5 17 15 11 25 17"/></svg><div class="nub"></div></div>`;
  const room=p.sightRoom={right:R,buttons:[],offsets:[]};
  function button(key,title,iconName,x,y,diam,cls='',width=diam,label=''){
   if(['aim','fire','reload','jump'].includes(key))room.buttons.push({x,y,r:diam*s*.5});
   html+=`<button aria-label="${title}" class="${cls}" data-t="${key}" style="left:${x}px;top:${y}px;width:${width*s}px;height:${diam*s}px;font-size:${12*s}px">${iconName?ico(iconName):''}${label?'<span>'+label+'</span>':''}</button>`
  }
  const rx=R-edge,by=B-base,sy=by-147*s,bx=L+edge,cx=(L+R)/2;
  button('fire','Fire','fire',rx-41*s,by-48*s,82,'primary',82,'Fire');
  button('aim','Aim down sights','deploy',rx-118*s,by-82*s,51,'',51,'Aim');
  button('reload','Reload','reload',rx-118*s,by-23*s,51,'',51,'Load');
  button('jump','Jump','jump',rx-28*s,by-134*s,51,'',51,'Jump');
  button('frag','Frag grenade','frag',bx+24*s,sy,48,'',48,'Frag');
  button('support','Support','gear',bx+87*s,sy,48,'support',65,'Support');
  button('crouch','Crouch or slide','crouch',rx-27*s,B-30*s,48,'',48,'Crouch');
  button('melee','Melee','melee',bx+26*s,B-30*s,48,'',48,'Melee');
  for(let k=0;k<2;k++)button('slot'+k,'Weapon '+(k+1),'',cx+(k?49:-49)*s,B-30*s,44,'guns',94);
  const extra=port||W/s<535;
  button('skill',p.op.skill,'s'+p.id,bx+(extra?27:156)*s,sy-(extra?58:0)*s,50,'extra ability',54,'Skill');
  button('smoke','Smoke','smoke',bx+(extra?88:218)*s,sy-(extra?58:0)*s,50,'extra',54,'Smoke');
  div.innerHTML=html;parent.appendChild(div);
  const stick=div.querySelector('.stick'),nub=div.querySelector('.nub'),buttons={};
  div.querySelectorAll('button').forEach(el=>buttons[el.dataset.t]=el);
  buttons.support.setAttribute('aria-expanded','false');
  {const tag=el('button','autotag',div);const show=()=>{tag.textContent=config.autoFire?'AUTO ON':'AUTO OFF';tag.classList.toggle('off',!config.autoFire);tag.setAttribute('aria-pressed',String(config.autoFire))};tag.type='button';show();
   const f=buttons.fire;tag.style.left=f.offsetLeft+'px';tag.style.top=(f.offsetTop-f.offsetHeight/2+13*s)+'px';tag.style.setProperty('--s',s);
   tag.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();config.autoFire=!config.autoFire;config.fireAsk=1;for(const z of zones)if(z)for(const b of z.div.querySelectorAll('.autotag')){b.textContent=config.autoFire?'AUTO ON':'AUTO OFF';b.classList.toggle('off',!config.autoFire)}storePrefs()})}
  zones[i]={div,v,u,s,left,top,rad,stick,nub,buttons,port};taps[i]=fresh();taps[i].aim=aimed.has(p)&&!p.dead&&!p.away;
  div.addEventListener('pointerdown',e=>{
   if(paused||!live||p.dead)return;
   e.preventDefault();const tx=e.clientX-v.x,ty=e.clientY-v.y,t=taps[i];
   let k=e.target.closest('[data-t]')?.dataset.t;
   const sight=!k&&!t.look&&!t.fire&&sightAt(v,p,tx,ty)?
    {x:tx,y:ty,at:e.timeStamp,wi:Ops.weapon(p).i,born:p.born,aim:t.aim}:null;
   // A second thumb can use the lens while the first holds the movement stick.
   if(sight&&(t.joy||tx>=w*.5-26||!config.floating&&Math.hypot(tx-left,ty-top)>rad*1.18))k='look';
   if(!k&&tx<w*.5){if(!config.floating&&Math.hypot(tx-left,ty-top)>rad*1.18)return;k='move'}
   if(!k)k='look';
   if((k==='move'&&t.joy)||(k==='look'&&(t.look||t.fire))||(k==='fire'&&t.fire))return;
   const open=k==='support'&&!div.classList.contains('open');
   div.classList.toggle('open',open);buttons.support.setAttribute('aria-expanded',String(open));
   if(k==='support')return;
   if(begin>0&&k!=='look'&&k!=='move'&&k!=='aim'&&k!=='fire')return;
   t.device='touch';try{div.setPointerCapture(e.pointerId)}catch{}
   if(k==='move'){
    t.joy=true;t.jx=config.floating?tx:left;t.jy=config.floating?ty:top;stick.classList.add('held')
   }else if(k==='aim')t.aim=!t.aim;
   else if(k==='look')t.look=true;
   else if(k==='fire'){t.fire=true;actions[i].fire=true}
   else if(k==='crouch'){t.down=performance.now();actions[i].crouch=true}
   else if(k.startsWith('slot')){if(p.slot!==Number(k[4]))actions[i].swap=true}
   else actions[i][k]=true;
   buttons[k]?.classList.add('down');fingers.set(e.pointerId,{i,k,sight,x:tx,y:ty,speed:0,time:e.timeStamp});if(k==='move')touchMove(e)
  });
  div.addEventListener('pointermove',touchMove);div.onpointerup=div.onlostpointercapture=div.onpointercancel=touchEnd;
 })
}
function touchMove(e){
 const a=fingers.get(e.pointerId);if(!a)return;
 const{k,i}=a,{v,rad,nub,stick,left,top}=zones[i],t=taps[i];
 const list=k==='move'?null:e.getCoalescedEvents?.();
 for(const q of list?.length?list:[e]){
  const x=q.clientX-v.x,y=q.clientY-v.y;
  if(a.sight){
   if(q.timeStamp-a.sight.at<=350&&Math.hypot(x-a.sight.x,y-a.sight.y)<=11)continue;
   a.sight=null
  }
  if(k==='move'){
   const dx=x-t.jx,dy=y-t.jy,r=rad*.72,d=Math.hypot(dx,dy),m=Math.min(d/r,1),nx=dx/Math.max(1,d),ny=dy/Math.max(1,d);
   if(config.floating&&d>r){t.jx=x-nx*r;t.jy=y-ny*r}
   const power=clamp((m-.10)/.86,0,1);
   t.mx=nx*power;t.my=-ny*power;
   stick.style.transform=`translate(-50%,-50%) translate3d(${t.jx-left}px,${t.jy-top}px,0)`;
   nub.style.transform=`translate3d(${nx*r*m}px,${ny*r*m}px,0)`;stick.classList.toggle('fast',t.my>.83&&!t.aim)
  }else if(k==='look'||k==='fire'&&!t.look){
   const dx=x-a.x,dy=y-a.y,ms=q.timeStamp-a.time,speed=Math.hypot(dx,dy)/clamp(ms||16,4,60);
   a.speed+=(speed-a.speed)*(ms>85?1:.65);a.time=q.timeStamp;
   let u=clamp(a.speed-.16,0,1);u=u*u*(3-2*u);
   const friction=config.assist&&t.focus?.66+.34*u:1;
   look(i,dx,dy*.68,(.00325+.0079*u)*friction)
  }
  a.x=x;a.y=y
 }
}
function touchEnd(e){
 const a=fingers.get(e.pointerId);if(!a)return;
 const{k,i}=a,z=zones[i];fingers.delete(e.pointerId);if(!z)return;const{stick,nub,buttons}=z,t=taps[i];
 if(k==='move'){t.mx=t.my=0;t.joy=false;stick.style.transform='';stick.classList.remove('fast','held');nub.style.transform=''}
 const s=a.sight,p=locals[i];
 if(s&&e.type==='pointerup'&&e.timeStamp-s.at<=350&&!t.fire&&t.aim===s.aim&&p===z.v.p&&
    sightReady(p)&&p.born===s.born&&Ops.weapon(p).i===s.wi&&
    Math.hypot(e.clientX-z.v.x-s.x,e.clientY-z.v.y-s.y)<=11)t.aim=!t.aim;
 if(k==='fire'||k==='look')t[k]=false;
 if(k==='crouch')t.down=0;
 if(e.type==='pointercancel'||e.type==='lostpointercapture'){delete actions[i][k];if(k==='aim')t.aim=false;if(k.startsWith('slot'))delete actions[i].swap}
 buttons[k]?.classList.remove('down')
}
const layouts=[
 ['KeyW','KeyS','KeyA','KeyD','Space','KeyX','KeyV','KeyR','KeyG','KeyQ','KeyC','KeyZ','ShiftLeft'],
 ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Period','Comma','Slash','KeyM'],
 ['KeyI','KeyK','KeyJ','KeyL','KeyU','KeyO','KeyH','KeyY'],
 ['Numpad8','Numpad5','Numpad4','Numpad6','Numpad1','Numpad3','Numpad0','Numpad7']
];
function keydown(e){
 Sound.open();if(e.target.tagName==='INPUT'&&e.code!=='Escape')return;const k=e.code;
 if(k==='Escape'||(k==='KeyP'&&live)){
  if(e.repeat)return;
  if(menuPage)closePage();else if(live)pause();return
 }
 if(!live||paused||e.ctrlKey||e.metaKey||e.target.tagName==='INPUT')return;
 e.preventDefault();keys.add(k);if(e.repeat)return;
 if(['Digit1','Digit2'].includes(k)&&locals[0].slot!==Number(k.slice(-1))-1)actions[0].swap=true;
 if(k==='KeyT'&&locals.length===1){toggleWalk(locals[0]);return}
 if(k==='KeyB'){Visual.api.changePower(locals[0]);return}
 if(k==='KeyX'){actions[0].swap=true;return}
 if(k==='KeyE'){actions[0].skill=true;return}
 if(k==='KeyM'&&locals.length===1){config.sound=!config.sound;drawCards();return}
 const cmds=['jump','skill','melee','reload','frag','smoke','crouch','prone'];
 layouts.forEach((l,i)=>{
  if(i>=locals.length)return;const idx=l.indexOf(k);
  if(idx>=4&&idx<12){
   const field=i>0&&idx>=6?(idx===6?'fire':'swap'):cmds[idx-4];
   actions[i][field]=true;if(field==='crouch')taps[i].down=performance.now()
  }
 });
}
window.addEventListener('keydown',keydown);
window.addEventListener('keyup',e=>{keys.delete(e.code);if(e.code==='KeyC'&&taps[0])taps[0].down=0});
document.addEventListener('contextmenu',e=>e.preventDefault());
document.addEventListener('pointerdown',()=>Sound.open(),{capture:true,passive:true});document.addEventListener('touchend',()=>Sound.open(),{capture:true,passive:true});
for(const t of['gesturestart','dblclick'])document.addEventListener(t,e=>e.preventDefault(),{passive:false});
function lockMouse(){
 if(touchDevice()||padOn()||!live||zones.length||!world.requestPointerLock||document.pointerLockElement)return;
 try{world.requestPointerLock()?.catch?.(()=>{})}catch{}
}
document.addEventListener('pointerlockchange',()=>{
 const prev=locked;locked=document.pointerLockElement===world;if(prev&&!locked&&live&&!paused&&!finished&&!online())pause();
});
world.addEventListener('pointerdown',e=>{
 if(!live||paused)return;
 if(e.pointerType!=='mouse'){firstTouch=true;touchLayout();buildHud();return}
 if(e.button===2)aimMouse=true;else if(e.button===1)actions[0].frag=true;else if(e.button===0){mouseDown=true;actions[0].fire=true}
 taps[0].device='mouse';
 if(!locked){drag=e.pointerId;lockMouse()}
});
window.addEventListener('pointermove',e=>{if(live&&e.pointerType==='mouse'&&(locked||drag===e.pointerId)){taps[0].device='mouse';look(0,e.movementX,e.movementY,.0022)}});
window.addEventListener('pointerup',e=>{if(e.button===2)aimMouse=false;if(e.button===0)mouseDown=false;if(drag===e.pointerId)drag=null});
let wheelAt=-100;window.addEventListener('wheel',e=>{if(live&&!paused&&e.deltaY&&e.timeStamp-wheelAt>=70){wheelAt=e.timeStamp;actions[0].swap=true}},{passive:true});
const pressed=k=>keys.has(k)?1:0;
const padOn=()=>typeof Pad!=='undefined'&&Pad.on;
function switchReady(p){
 const c=match?.city;
 if(!c||c.n!==0||!['use','go','clear'].includes(c.s?.do)||c.state!=='play'||p.dead||p.ascent||p.y>=1||begin>0)return null;
 const q=City.goal(match,p);
 return q&&(c.s.do!=='use'||!City.atSwitch(p,q))?q:null
}
// While he walks by himself he also looks where he is going, so the marker stays ahead and does not swap edges at every corner.
// Any look of your own, a lock on somebody, aiming or firing has the camera at once and keeps it for a moment.
function faceWay(p,t,c,dt){
 if(!p.walkTo||!(c.moveX||c.moveZ))return;
 if(t.walks!==p.walkTo){t.walks=p.walkTo;t.free=.45;t.leftAt=p.a} // turns at once when the walk begins
 t.free=t.lock||t.focus||c.aim||c.fire||p.a!==t.leftAt?0:(t.free||0)+dt;
 if(t.free>.55){const r=p.trail?.nodes;let q=r?.[0];if(r?.[1]&&Ops.dist(p,q)<1.6)q=r[1];if(q){const d=wrap(Ops.angle(p,q)-p.a);p.a=wrap(p.a+clamp(d*(1-Math.exp(-dt*5)),-3.6*dt,3.6*dt));p.pitch*=Math.exp(-dt*1.6)}}
 t.leftAt=p.a
}
function toggleWalk(p){
 if(live&&!paused)p.walkTo=p.walkTo?null:switchReady(p)
}
function input(i,dt){
 const p=locals[i],t=taps[i],c=actions[i],l=layouts[i];actions[i]={};
 let forward=pressed(l[0])-pressed(l[1])+t.my,strafe=i===0?pressed(l[3])-pressed(l[2])+t.mx:t.mx;
 let turn=i>0?pressed(l[3])-pressed(l[2]):locals.length===1?pressed('ArrowRight')-pressed('ArrowLeft'):0;
 const pad=typeof Pad!=='undefined'?Pad.play(i,locals.length,p,t,c):null; // sticks and buttons, see pad.js
 if(pad){strafe+=pad.x;forward-=pad.y;turn+=pad.rx*1.42;if(pad.ry)look(i,0,pad.ry*dt,2.45)}
 if(t.down&&performance.now()-t.down>470){t.down=0;c.prone=true}
 if(i===0){
  c.fire||=mouseDown||keys.has('KeyF');c.aim||=aimMouse;c.run||=keys.has('ShiftLeft')||keys.has('ShiftRight');
  if(locals.length===1)look(i,0,dt*(pressed('ArrowDown')-pressed('ArrowUp')),1.75);
 }else{c.fire||=keys.has(l[6]);c.run||=!!pressed(l[0])}
 if(turn)look(i,turn*dt,0,2.66);
 c.fire||=t.fire;c.aim||=t.aim;c.run||=t.my>.83;
 track(i,p,t,c,dt);
 c.moveX=Math.cos(p.a)*strafe+Math.sin(p.a)*forward;
 c.moveZ=-Math.sin(p.a)*strafe+Math.cos(p.a)*forward;
 if(p.walkTo){City.walkSwitch(match,p,c);faceWay(p,t,c,dt)}else t.walks=null;
 return c;
}
// ------------------------------------------------------------------ camera feel: weight, recoil, blasts, going down
const feel=[0,1,2,3].map(()=>({hurt:0,hit:0,hx:0,dead:0,yaw:0,roll:0,x:0,z:0,y:1.6,lx:0,ly:0,lz:0,t:0}));
function cameraFeel(p,dt){
 const f=feel[p.id],s=Crew.st[p.id],v=p.view||(p.view={});f.t+=dt;
 if(p.dead){ // pull back from the fallen body and look at it, without passing through walls
  const P=s.P.che||[p.x,.4,p.z];if(!f.dead){f.dead=1e-4;f.yaw=p.a;f.x=p.x;f.z=p.z;f.y=Ops.gunY(p);f.lx=P[0]+Math.sin(p.a);f.ly=p.floor+1.3;f.lz=P[2]+Math.cos(p.a);
   let best=0,ba=p.a+Math.PI;for(let i=0;i<8;i++){const a=p.a+Math.PI+(i%2?1:-1)*((i+1)>>1)*.6,d=Math.min(2.9,Ops.ray(P[0],p.floor+1.3,P[2],Math.sin(a),0,Math.cos(a),3.2,.15)-.12);if(d>best+.25){best=d;ba=a}}f.ba=ba;f.bd=best}
  f.dead+=dt;const k=1-Math.exp(-dt*3.4),gx=P[0]+Math.sin(f.ba)*f.bd,gz=P[2]+Math.cos(f.ba)*f.bd;f.x+=(gx-f.x)*k;f.z+=(gz-f.z)*k;f.y+=(p.floor+1.75-f.y)*k;const q=1-Math.exp(-dt*7);f.lx+=(P[0]-f.lx)*q;f.ly+=(P[1]-f.ly)*q;f.lz+=(P[2]-f.lz)*q;
  const dx=f.lx-f.x,dz=f.lz-f.z,D=Math.hypot(dx,dz)||.01;v.x=f.x-p.x;v.z=f.z-p.z;v.dy=f.y;v.a=wrap(Math.atan2(dx,dz)-p.a);v.dp=Math.atan2(f.ly-f.y,D);v.p=0;v.r=0;v.y=0;return}
 if(f.dead){f.dead=0;v.x=v.z=0}
 const sp=Math.hypot(s.vx,s.vz),go=clamp(sp/5,0,1.25)*(p.y>p.floor+.02?0:1)*(p.slide>0?0:1),soft=1-p.ads*.8;const lat=(s.vx*Math.cos(p.a)-s.vz*Math.sin(p.a))/6;
 f.roll+=((lat*.014+(p.slide>0?-.055:0))-f.roll)*(1-Math.exp(-dt*9));if(p.hurt>.5&&f.hit<.3){f.hit=1;f.hx+=(Math.sin(p.from-p.a)-f.hx)*(f.hurt>.12?.4:1)}f.hit*=Math.exp(-dt*7);f.hurt+=(f.hit-f.hurt)*(1-Math.exp(-dt*24));
 const sh=FX.shake[p.id],n=k=>Math.sin(f.t*(31+k*9)+k*4)*.6+Math.sin(f.t*(47+k*5)+k*2.3)*.4,Q=sh*sh;
 v.x=v.z=0;v.y=-s.land*.055-Math.abs(Math.cos(s.ph))*.016*go*soft+.008*go*soft+n(3)*.02*Q;v.p=s.kp*.010+n(0)*.035*Q-s.land*.05+f.hurt*.012;v.a=n(1)*.030*Q+Math.sin(s.ph)*.0016*go*soft;v.r=f.roll+n(2)*.04*Q+s.kr*.004-f.hx*f.hurt*.03;
}
// ------------------------------------------------------------------ heads-up display: small pieces, touched only when they change
const huds=[];let reticleDpr=1;
const el=(tag,cls,parent,html='')=>{const e=document.createElement(tag);if(cls)e.className=cls;if(html)e.innerHTML=html;parent&&parent.append(e);return e};
const put=(e,v)=>{if(e._v!==v){e._v=v;e.textContent=v}},flip=(e,c,on)=>{on=!!on;if(e['_'+c]!==on){e['_'+c]=on;e.classList.toggle(c,on)}},show_=(e,on)=>{on=!!on;if(e._s!==on){e._s=on;e.hidden=!on}},bar=(e,k)=>{k=Math.round(clamp(k,0,1)*200)/200;if(e._k!==k){e._k=k;e.style.transform=`scaleX(${k})`}},move=(e,x,y,z='')=>{const t=`translate(${Math.round(x*2)/2}px,${Math.round(y*2)/2}px)${z}`;if(e._t!==t){e._t=t;e.style.transform=t}};
const flagIco='<svg viewBox="0 0 24 24"><path d="M5 22V3h15l-4 6 4 6H8v7z"/></svg>',homeIco='<svg viewBox="0 0 24 24"><path d="M12 3 2 12h3v9h14v-9h3z"/></svg>';
function buildHud(){
 hudRoot.innerHTML='';huds.length=0;if(!live)return;reticleDpr=Math.min(devicePixelRatio||1,2.5);
 views.forEach((v,i)=>{
  const p=locals[i],w=v.w,h=v.h,port=w<h,touch=!!zones[i],s=Math.min(1.34,port?w/397:Math.min(w/795,h/418));
  const root=el('div','view'+(port?' port':'')+(touch?' touch':'')+(locals.length>1?' shared':''),hudRoot);root.style.cssText=`left:${v.x}px;top:${v.y}px;width:${w}px;height:${h}px;--s:${s};--op:${p.op.color};--l:${v.il}px;--r:${v.ir}px;--t:${v.it}px;--b:${v.ib}px`;
  const H={index:i,root,v,p,s,port,touch,tags:[],feed:[],mapN:0};
  const zoom=H.zoom=el('button','',touch?zones[i].div:root);
  zoom.type='button';zoom.hidden=true;zoom.setAttribute('aria-label','Change scope magnification');
  const radius=.415*Math.min(w,h);
  zoom.style.cssText='position:absolute;display:none;top:'+Math.round(h/2-radius*.66)+'px;left:'+Math.round(w/2+radius*.82)+'px;transform:translate(-50%,-50%);width:auto;min-width:48px;height:38px;padding:0 9px;pointer-events:auto;touch-action:none;z-index:5;background:#07121ced;color:#f9d184;border:1px solid #c4d9e36b;border-radius:6px;font:700 16px Ops,sans-serif;letter-spacing:.04em';
  zoom.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();if(live&&!paused)Visual.api.changePower(p)});
  zoom.addEventListener('click',e=>{if(e.detail===0&&live&&!paused)Visual.api.changePower(p)});
  const map=el('div','map',root),ms=Math.round(Math.min(port?94:116,h*.24/s)*s);map.style.width=map.style.height=ms+'px';H.map=el('canvas','',map);H.map.width=H.map.height=Math.round(ms*reticleDpr);H.ms=ms;
  if(match.city?.n===0){
   const walk=H.walk=el('button','switchWalk',touch?zones[i].div:root);
   walk.type='button';walk.hidden=true;
   walk.style.setProperty('--s',s);
   walk.style.left=(port?(v.il+ms+20*s+w-v.ir-60)/2:w/2)+'px';
   walk.style.top=(v.it+(port?76:61)*s)+'px';
   walk.addEventListener('pointerdown',e=>e.stopPropagation());
   walk.addEventListener('click',e=>{e.stopPropagation();toggleWalk(p)})
  }
  const me=el('div','me',root);if(touch)me.style.width=ms+'px';H.hpN=el('b','',me);el('span','',me,p.op.name);H.hp=el('i','',el('div','hp',me));if(touch)me.style.top=`calc(var(--t) + ${10*s+ms+3*s}px)`;
  const sc=el('div','scores',root);if(port)sc.style.left=`calc(var(--l) + ${ms+20*s}px)`;H.cells=[];if(match.city)sc.remove();else{H.cells=sidesOf(match,p).map(t=>{const c=el('div','cell'+(t.own?' own':'')+(t.wide?' wide':''),sc);c.style.setProperty('--c',t.color);el('span','',c,t.name);const n=el('b','',c),f=el('i','',c,flagIco);return{c,n,f,t}});if(H.cells.length===2)sc.classList.add('two');H.goal=el('div','goal',sc)}
   if(match.city){const t=el('div','task',root);if(port)t.style.left=`calc(var(--l) + ${ms+20*s}px)`;H.taskA=el('b','',t);H.taskB=el('span','',t);H.taskC=el('i','',el('div','bar',t));H.boss=el('div','boss',root);H.bossA=el('b','',H.boss);H.bossB=el('i','',el('div','bar',H.boss));H.boss.hidden=true;H.boss._s=false;H.talk=el('div','talk',root);H.talk.hidden=true;H.talk._s=false;H.talkA=el('b','',H.talk);H.talkB=el('span','',H.talk);H.code=el('div','roomcode',root);H.code.hidden=true;H.code._s=false}
  H.feedBox=el('div','feed',root);for(let k=0;k<3;k++)H.feed.push(el('p','',H.feedBox));
  const c=el('canvas','reticle',root),R=Math.round(180*s);c.width=c.height=Math.round(R*reticleDpr);c.style.width=c.style.height=R+'px';H.ret=c;H.R=R;
  H.obj=el('div','objective',root);H.objI=el('div','badge',H.obj,flagIco);H.objT=el('span','',H.obj);H.objA=el('div','way',H.obj);
  H.note=el('div','note',root);H.state=el('div','state',root);H.act=el('div','act',root);
  if(!touch){const g=el('div','gun',root);H.gunN=el('span','',g);H.mag=el('b','',g);H.magM=el('small','',g);H.gun2=el('em','',g);const k=el('div','kit',root);H.k1=el('span','',k);H.k2=el('span','',k);H.k3=el('span','',k);if(h/s>470&&locals.length===1)el('div','keys',root,padOn()?'L3 sprint, B slide, R3 melee, Y swap'+(match.city?'':', View scores'):'Shift sprint, C slide, V melee, 1 / 2 swap, Tab scores')}
  for(let k=0;k<(match.city?4:match.players.length);k++){const o=match.players[k],t=el('div','tag',root),n=el('span','',t),hp=el('i','',el('div','hp',t));t.style.setProperty('--c',o.op.color);put(n,o.op.name);t.hidden=true;t._s=false;H.tags.push({t,hp})}
  H.down=el('div','down',root);H.down.hidden=true;H.downA=el('h3','',H.down);H.downB=el('p','',H.down);
  H.count=el('div','count',root);H.count.hidden=true;H.countN=el('b','',H.count);el('span','',H.count,match.city?match.city.m.steps[0].say:match.side==='free'?'Bring the flag back to your base':'Bring the flag back to a base of your side');
  H.table=el('div','board',root);H.table.hidden=true;huds.push(H)
 });
 if(match&&mapOf!==Ops.place.name)paintMap()
}
let mapBase=null,mapOf='';
// who is keeping score against whom
function sidesOf(g,p){const name=t=>g.players.filter(o=>o.team===t&&o.id<4).map(o=>o.op.name).join(' + ');
 if(g.side==='duo')return[p.team,1-p.team].map(t=>({team:t,own:t===p.team,wide:true,name:name(t),color:(t===p.team?p:g.players.find(o=>o.team===t)).op.color}));
 if(g.side==='crew')return[{team:0,own:true,wide:true,name:'Your four',color:p.op.color},{team:1,wide:true,name:'The crew',color:'#e9eef0'}];
 return g.players.map(o=>({team:o.team,own:o===p,name:o.op.name,color:o.op.color,p:o}))}
const OUTER=new Set(['edge','corr','hull','deck','brick','parapet']);
function paintMap(){ // plan of the district, drawn once
 const n=384,c=mapBase=document.createElement('canvas');mapOf=Ops.place.name;c.width=c.height=n;const x=c.getContext('2d'),e=Ops.place.half,k=n/(2*e);x.setTransform(k,0,0,-k,n/2,n/2);x.fillStyle=mapOf==='springfield'?'#0a1520':'#10202c';x.fillRect(-e,-e,2*e,2*e);if(mapOf==='springfield'){x.fillStyle='#142330';x.fillRect(-4,-e,8,2*e);x.fillRect(-e,-4,2*e,8)}
 for(const b of Ops.boxes){if(b.kind==='gate'||b.kind==='fuel'||b.kind==='rig')continue;x.fillStyle=OUTER.has(b.kind)?'#0a1520':b.h<1.5?'#3f5866':'#7d95a3';x.fillRect(b.l,b.b,b.w,b.d)}
 if(!match.city)Ops.bases.forEach((b,i)=>{const o=match.players.find(q=>q.base===i);x.strokeStyle=(match.side==='crew'&&i>1?'#e9eef0':Ops.actors[i].color);x.lineWidth=.9;x.beginPath();x.arc(b.x,b.z,2,0,Ops.TAU);x.stroke();void o});
 if(Ops.place.pad){const[a,b,r]=Ops.place.pad;x.strokeStyle='#5d7484';x.lineWidth=.5;x.beginPath();x.arc(a,b,r,0,Ops.TAU);x.stroke()}
}
function drawMap(H,g,p){
 const c=H.map,x=c.getContext('2d'),n=c.width,e=Ops.place.half,k=n/(2*e),S=e/24;x.setTransform(1,0,0,1,0,0); // S keeps the marks as large on a bigger map
 x.drawImage(mapBase,0,0,n,n);x.setTransform(k,0,0,-k,n/2,n/2);
 const dot=(a,b,r,f)=>{x.beginPath();x.arc(a,b,r*S,0,Ops.TAU);x.fillStyle=f;x.fill()};
 for(const l of Ops.ladders){
  x.beginPath();x.moveTo(l.bx-1.05,l.bz-.56);x.lineTo(l.bx,l.bz+.65);x.lineTo(l.bx+1.05,l.bz-.56);
  x.strokeStyle='#151315';x.lineWidth=1.13;x.stroke();x.strokeStyle=l.from?'#ff8054':'#ffc752';x.lineWidth=.66;x.stroke()
 }
 for(const m of g.med)if(!m.respawn){x.fillStyle='#65ffa9';x.fillRect(m.x-1,m.z-.3,2,.6);x.fillRect(m.x-.3,m.z-1,.6,2)}
 if(p.route&&(g.city||!g.flag.delay)){x.beginPath();x.moveTo(p.x,p.z);for(const q of p.route)x.lineTo(q.x,q.z);if(p.guided){
  x.lineJoin='round';x.strokeStyle='#100d08';x.lineWidth=1.85;x.stroke();
  x.strokeStyle='#ffcf35';x.lineWidth=1.07;x.stroke();
  const turn=p.route[0];dot(turn.x,turn.z,1.14,'#38290c');dot(turn.x,turn.z,.81,'#fff6b6')
 }else{x.strokeStyle='#ffce39';x.setLineDash([1.1,.7]);x.lineWidth=.7;x.stroke();x.setLineDash([])}}
 if(!g.flag.delay)dot(g.flag.x,g.flag.z,1.35+Math.sin(g.time*5)*.2,'#ffce39');
 if(g.city){Ops.gates.forEach(q=>{if(q.shut){x.fillStyle='#ffce39';x.fillRect(q.x-q.w/2,q.z-q.d/2,q.w,q.d)}});const c2=g.city,ring=(a,b,r)=>{x.beginPath();x.arc(a,b,r,0,Ops.TAU);x.lineWidth=.8;x.strokeStyle='#ffce39';x.stroke()};for(const q of c2.spots)if(!q.done)ring(q.x,q.z,1.7);for(const q of c2.cases)if(!q.gone)ring(q.x,q.z,1.3);if(c2.s&&(c2.s.do==='go'||c2.s.do==='hold'))ring(c2.s.at[0],c2.s.at[1],c2.s.at[2]);for(const r of g.rigs)if(r.hp>0)dot(r.x,r.z,r.boss?2.2:1,'#e9eef0')}
 for(const o of g.players)if(o!==p&&!Ops.gone(o)&&(!Ops.rival(p,o)||Ops.scan(p,o)||!Ops.hidden(g,p,o)&&(o.rev||Ops.canSee(g,p,o)))){if(o.crew){x.fillStyle=o.op.color;x.save();x.translate(o.x,o.z);x.rotate(.785);const r=KIND_BIG[o.crew]||1;x.fillRect(-r,-r,2*r,2*r);x.restore()}else dot(o.x,o.z,1.35,o.op.color)}
 x.translate(p.x,p.z);x.rotate(-p.a);x.scale(S,S);x.beginPath();x.moveTo(-2.1,-1.8);x.lineTo(0,2.8);x.lineTo(2.1,-1.8);x.lineTo(0,-1);x.closePath();x.fillStyle='#fff';x.fill();x.lineWidth=.35;x.strokeStyle='#08121c';x.stroke()
}
const KIND_BIG={heavy:1.6,lord:1.8};
function drawReticle(H,g,p,c){ // spread cross, hit marks, where damage came from, reload ring, next turn
 const e=H.ret,x=e.getContext('2d'),n=e.width,s=H.s*reticleDpr,m=n/2;x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,n,n);if(p.dead)return;x.translate(m,m);x.lineCap='butt';
 const aim=taps[H.index],ink=aim.focus?'#74ffd0':aim.lock?'#ffdc68':'#fff';
 const precision=c.sightClarity||0;
 if(aim.lock||aim.focus){
  if(precision>.2){
   // Four fine brackets replace the opaque lock dot over a magnified target.
   x.beginPath();for(let i=0;i<4;i++){const a=(i+.5)*Math.PI*.5;x.moveTo(9*s*Math.cos(a-.24),9*s*Math.sin(a-.24));x.arc(0,0,9*s,a-.24,a+.24)}
   x.lineWidth=2.4*s;x.strokeStyle='rgba(0,8,15,.78)';x.stroke();x.lineWidth=1.05*s;x.strokeStyle=ink;x.stroke()
  }else{x.beginPath();x.arc(0,0,3*s,0,Ops.TAU);x.strokeStyle='rgba(0,12,19,.8)';x.lineWidth=1.4*s;x.stroke();x.fillStyle=ink;x.fill()}
 }
 const gun=Ops.weapon(p),spread=Math.max(5*s,(gun.spread*(1+(p.bloom-.3)*.52)*(p.stance?.78:1))*c.focal*reticleDpr*.62+(p.moving*2.2)*s);
 const line=(a,b,d,f,w,col)=>{x.beginPath();x.moveTo(a,b);x.lineTo(d,f);x.lineWidth=w;x.strokeStyle=col;x.stroke()};
 // Irons and the paired pistols have no projected dot of their own.
 if(precision>0&&!c.reflex&&!c.lens&&[4,7,8].includes(gun.i)){
  x.globalAlpha=precision;
  for(const [w,col] of [[2.65*s,'rgba(2,11,15,.88)'],[1.1*s,ink]]){
   if(gun.i===4){
    x.beginPath();for(const a of [0,Math.PI]){x.moveTo(7*s*Math.cos(a-.68),7*s*Math.sin(a-.68));x.arc(0,0,7*s,a-.68,a+.68)}x.lineWidth=w;x.strokeStyle=col;x.stroke()
   }else for(const side of [-1,1])line(3.4*s*side,0,7.5*s*side,0,w,col);
   line(0,3.5*s,0,7.5*s,w,col)
  }
  x.globalAlpha=1
 }
 const k=clamp(1-p.ads*2.2,0,1)*(p.sprint?.25:1)*(p.load>0?.35:1);
 if(k>.03){x.globalAlpha=k;const L=6.5*s;for(const[w,col]of[[3.4*s,'rgba(4,10,16,.6)'],[1.6*s,ink]])for(let j=0;j<4;j++){const a=Math.cos(j*Math.PI/2),b=Math.sin(j*Math.PI/2);line(a*spread,b*spread,a*(spread+L),b*(spread+L),w,col)}x.beginPath();x.arc(0,0,1.5*s,0,Ops.TAU);x.fillStyle=ink;x.fill();x.globalAlpha=1}
 if(p.hit>0){const q=clamp(p.hit/.18,0,1),o=(7+(1-q)*4)*s,l=7*s;x.globalAlpha=Math.min(1,q*1.6);for(const[w,col]of[[4*s,'rgba(4,10,16,.55)'],[2.2*s,p.hitHue||'#fff']])for(const a of[-1,1])for(const b of[-1,1])line(o*a,o*b,(o+l)*a,(o+l)*b,w,col);x.globalAlpha=1}
 if(p.hurt>0){const a=wrap(p.from-p.a)-Math.PI/2,r=62*s;x.globalAlpha=clamp(p.hurt*2.4,0,1);x.beginPath();x.arc(0,0,r,a-.42,a+.42);x.lineWidth=5*s;x.strokeStyle='#ff4a42';x.stroke();x.globalAlpha=1}
 if(p.load>0){const q=1-p.load/p.loadTime,r=24*s;x.beginPath();x.arc(0,0,r,0,Ops.TAU);x.lineWidth=4.5*s;x.strokeStyle='rgba(4,10,16,.5)';x.stroke();x.beginPath();x.arc(0,0,r,-Math.PI/2,-Math.PI/2+q*Ops.TAU);x.lineWidth=2.4*s;x.strokeStyle='#ffce39';x.stroke()}
 if(p.route&&(p.guided||p.route.length>1)&&!p.aim&&(g.city||!g.flag.delay)&&begin<=0){const q=p.guided?p.route[0]:p.route.find(v=>Ops.dist(p,v)>1.05);const d=q?wrap(Ops.angle(p,q)-p.a):0;if(Math.abs(d)>.2){x.rotate(d);x.translate(0,-50*s);x.beginPath();x.moveTo(0,-6*s);x.lineTo(6.5*s,4*s);x.lineTo(0,1.4*s);x.lineTo(-6.5*s,4*s);x.closePath();x.lineWidth=2.4*s;x.strokeStyle='rgba(4,10,16,.6)';x.stroke();x.fillStyle='#ffce39';x.fill()}}
}
const aimIco='<svg viewBox="0 0 24 24"><path d="M12 2 22 12 12 22 2 12z"/></svg>';
const taskWord=(Y,q)=>q.crew?'':({use:'Switch ',wreck:'Gun case ',go:'',hold:'Hold ',boss:'',clear:''}[Y.s.do]||'');
const clock=t=>{t=Math.max(0,Math.ceil(t));return(t/60|0)+':'+String(t%60).padStart(2,'0')};
function taskHud(H,g,p,Y){
 const s=Y.s;if(!s)return;
 if(H.walk){
  const show=!!switchReady(p);
  show_(H.walk,show);
  if(show){
   const walking=!!p.walkTo;
   put(H.walk,(walking?'Stop walking':s.do==='use'?'Walk to switch':'Walk to square')+(!H.touch&&locals.length===1?padOn()?'  [D-pad ↓]':'  [T]':''));
   flip(H.walk,'walking',walking)
  }
 }
 {const low=!!H.walk&&!H.walk.hidden;if(H.talkLow!==low){H.talkLow=low;H.talk.style.marginTop=low?Math.round(48*H.s)+'px':''}} // the walk button and what the Landlord says share that corner
 show_(H.taskA.parentNode,begin<=0);put(H.taskA,Y.say||'');let t='',k=-1;
 if(s.do==='clear'){t=City.waveText(Y);k=-1}else if(s.do==='use'){const n=Y.spots.filter(q=>q.done).length,on=Math.max(0,...Y.spots.filter(q=>!q.done).map(q=>q.k));t=(Y.spots.length>1?n+' of '+Y.spots.length+' done. ':'')+(on>0?'Stay there':'Stand at the switch');k=on}
 else if(s.do==='wreck'){const n=Y.cases.filter(q=>q.gone&&(q.step==null||q.step===Y.i)).length;t=Y.cases.filter(q=>!q.gone).length+' to go'}else if(s.do==='hold'){t=Y.near?clock((1-Y.hold)*s.sec)+' to go':'Get back into the ring';k=Y.hold}else if(s.do==='go')t=s.limit?clock(Y.clock)+' until the doors lock':'';else if(s.do==='boss')t=Y.boss&&Y.boss.p&&Y.boss.p.shield?'Beat his crew first':'';
 if(p.guided){
  if(s.do==='go'){
   const entry=p.z>-22&&p.z< -12.2&&Math.abs(p.x)<4&&p.route?.[0]?.x< -1;
   t=entry?'Left of the barrier · No jump':'Follow the gold arrows'
  }else if(s.do==='use'){
   const done=Y.spots.filter(q=>q.done).length;
   put(H.taskA,'Power switch '+Math.min(done+1,2)+' of 2');
   const q=p.switchTarget;
   if(q&&!q.done&&City.atSwitch(p,q)){k=q.k;t='Stay in the ring · '+Math.floor(k*100)+'%'}
   else{k=-1;t=(p.walkTo?'Walking':'Follow gold')+(p.route?' · '+Math.ceil(p.routeLength)+' m':'')}
  }
  if(s.do!=='clear'&&(p.y>1||p.ascent))t='Return to street level'
 }
 put(H.taskB,t);flip(H.taskB,'late',s.limit&&Y.clock<20||s.do==='hold'&&!Y.near);show_(H.taskC.parentNode,k>=0);if(k>=0)bar(H.taskC,k);
 const b=Y.boss,bk=b?b.k!=null?b.k:b.p?b.p.hp/b.p.max:b.rig.hp/b.rig.max:-1;show_(H.boss,b&&bk>0);if(b&&bk>0){put(H.bossA,b.name);bar(H.bossB,bk);flip(H.boss,'shut',b.p&&b.p.shield)}
 const L=Y.line,on=L&&L.until>g.time&&!p.dead&&begin<=0;show_(H.talk,on);if(on){put(H.talkA,L.who);put(H.talkB,L.text)}
 const code=typeof Net!=='undefined'&&Net.code&&Y.t<9999&&match.players.slice(0,4).some(o=>o.away)?Net.code:'';show_(H.code,!!code);if(code)put(H.code,'Room '+code)
}
// Draw the next reachable bend, never a marker pointing through a wall.
function streetGuide(g,p,goal){
 const c=g.city;
 if(!goal||Ops.gone(p)||c.state!=='play'||p.y>1||p.ascent||
    (c.s.do==='use'&&City.atSwitch(p,goal))){
  p.route=null;p.renew=0;return
 }
 const changed=p.routeStep!==c.i||p.routeTargetX!==goal.x||p.routeTargetZ!==goal.z||p.routeLife!==p.born;
 if(changed||!p.route||g.time>=p.renew||g.time+.14<p.renew||
    Ops.dist(p,p.route[0])<.48||!Ops.visible(p,p.route[0],.339)){
  p.route=City.switchTrail(c,p,goal); // one committed way for every target
  p.routeStep=c.i;p.routeTargetX=goal.x;p.routeTargetZ=goal.z;
  p.routeLife=p.born;p.renew=g.time+.10
 }
 let from=p,meters=0;
 for(const q of p.route){meters+=Ops.dist(from,q);from=q}
 // Read out the whole way that is left. It counts down; it only goes up again after a real detour.
 p.shownLength=changed||p.shownLength==null?meters:Math.min(meters,Math.max(p.shownLength,meters-1));
 p.routeLength=p.shownLength
}
// The one point that the marker, the reticle arrow, the map and the trail all use, and the one distance shown.
function guideMark(p,goal){
 const q=p.route&&p.route.length>1?p.route[0]:goal;
 return{x:q.x,z:q.z,d:Math.ceil(p.routeLength)}
}
// Only give combat directions for an exposed enemy. Keep this separate
// from gold street navigation so taking cover never creates a false trip.
function squareHint(g,p){
 let enemy=null,best=Infinity;
 for(const o of g.players){
  if(!o.crew||Ops.gone(o)||o.crew==='gunner')continue;
  const d=Ops.dist(p,o);
  if(d<best&&Ops.botSight(g,p,o,true)){best=d;enemy=o}
 }
 if(!enemy)return '';
 const a=wrap(Ops.angle(p,enemy)-p.a);
 if(Math.abs(a)<.3)return 'Enemy ahead';
 const where=Math.abs(a)>2.25?'Enemy behind · Turn ':'Enemy ';
 return a>0?where+'right  ›':'‹  '+where+'left'
}
function drawHud(H,g,p,c){
 const showPower=!!c.lens&&c.lens.opacity>.82;
 if(H.zoom.hidden===showPower){H.zoom.hidden=!showPower;H.zoom.style.display=showPower?'block':'none'}
 if(showPower)put(H.zoom,Visual.api.magnification(p)+'×'+(!H.touch&&H.index===0?padOn()?'  ↓':'  B':''));
 const{s,v,root}=H,w=v.w,h=v.h,Y=g.city,home=!Y&&g.flag.owner===p,mate=!Y&&!home&&g.flag.owner&&!Ops.rival(p,g.flag.owner),goal=Y?City.goal(g,p):home?Ops.home(g,p):g.flag,gun=Ops.weapon(p);
 const fight=Y?.n===0&&Y.s?.do==='clear';
 const guide=fight||!!(Y&&Y.n===0&&(Y.s?.do==='go'||Y.s?.do==='use'));
 if(guide!==!!p.guided){p.guided=guide;p.renew=null;p.route=null}
 if(guide)streetGuide(g,p,goal);
 else if(p.renew==null||p.renew<g.time||p.lastOwner!==g.flag.owner||p.renew>g.time+1){p.renew=g.time+.34;p.lastOwner=g.flag.owner;if(Y){const up=goal&&goal.crew&&goal.y>1.6?City.vantage(p,goal):null,t=up?[up.x,up.z]:goal&&!goal.soft&&!Ops.gone(p)?City.tidy(goal.x,goal.z,.4):null;p.route=t&&!(goal.y>5)&&Math.hypot(t[0]-p.x,t[1]-p.z)>1.4?Ops.routeFast(p,{x:t[0],z:t[1]}):null}else p.route=Ops.route(p,goal)}
 if(H.nextMap==null||g.time>=H.nextMap||H.nextMap-g.time>.08){drawMap(H,g,p);H.nextMap=g.time+.06}drawReticle(H,g,p,c);
 // names above people you can see
 g.players.forEach((o,k)=>{const T=H.tags[k];if(!T)return;let on=false;if(o!==p&&!o.away&&(!o.dead||Y)){const pal=!Ops.rival(p,o),scan=pal||Ops.scan(p,o),sight=Ops.canSee(g,p,o);if(scan||sight){const q=Visual.project(c,o.x,Ops.gunY(o)+.40,o.z);if(q&&q.x>0&&q.x<w&&q.y>0&&q.y<h){
   const dx=q.x-w*.5,dy=q.y-h*.5;
   if(c.sightClarity>.5&&((Math.abs(dx)<45*s&&Math.abs(dy)<21*s)||(c.lens&&Math.hypot(dx,dy)>.415*Math.min(w,h)-26*s))){show_(T.t,false);return}
   on=true;move(T.t,q.x,q.y);bar(T.hp,o.dead?(o.help||0):o.hp/100);flip(T.t,'help',o.dead>0);flip(T.t,'far',!sight)}}}show_(T.t,on)});
 // objective
 const bend=guide&&p.route?.length>1,mark=guide&&goal&&p.route?guideMark(p,goal):null,point=mark||goal;
 flip(H.obj,'guide',guide);
 if(Y){
  if(H.arrow!==0){H.arrow=0;H.objI.innerHTML=aimIco;H.objC=false}
 }
 const go=begin<=0&&!p.dead&&(!guide||p.route)&&!(bend&&Y.s.do==='use')&&(Y?goal&&!goal.soft&&Y.state==='play':!g.flag.delay);show_(H.obj,go);if(go){const col=home?p.op.color:'#ffce39',d=mark?mark.d:Ops.dist(p,point),b=wrap(Ops.angle(p,point)-p.a),q=Visual.project(c,point.x,guide?1.55:home?2.3:Y?(goal.y>3?goal.y:goal.eye?Ops.gunY(goal)+.9:2.2):2.45,point.z),off=!q||q.x<46*s||q.x>w-46*s,sd=H.side=H.side&&off&&(Math.abs(b)>1.95||Math.abs(b)<.5)?H.side:b>0?1:-1;/* behind you, the side it is on stays put */const tl=H.touch&&!H.port,x=off?(sd>0?w-34*s-v.ir:(tl?H.ms+52*s:34*s)+v.il):q.x,y=off?h*(tl?.30:.44):clamp(q.y-18*s,h*.24,h*.5-74*s);move(H.obj,x,Math.max((H.talk&&H.talk._s?(H.port?266:H.boss._s?150:H.talkLow?192:116)+(H.port&&H.talkLow?48:0):66)*s+v.it,y));if(!Y&&H.objC!==home){H.objC=home;H.objI.innerHTML=home?homeIco:flagIco;H.obj.style.setProperty('--c',col)}put(H.objT,(guide?(Y.s.do==='use'?'Switch ':'Square '):Y?taskWord(Y,goal):home?'Base ':mate?'Guard ':g.flag.owner?'Hunt ':'Flag ')+Math.ceil(d)+' m');flip(H.obj,'left',off&&sd<0);flip(H.obj,'right',off&&sd>0)}
 // scores, or how the mission stands
 if(Y)taskHud(H,g,p,Y);else{H.cells.forEach(C=>{const t=C.t;put(C.n,t.p?t.p.score:Ops.teamScore(g,t.team));flip(C.c,'flag',g.flag.owner&&(t.p?g.flag.owner===t.p:g.flag.owner.team===t.team));flip(C.c,'out',t.p&&t.p.dead>0)});
 put(H.goal,(g.flag.delay?'Flag returning to the square':home?'Take it to your base':g.flag.owner?(mate?'Cover ':'')+g.flag.owner.op.name+(mate?', he has the flag':' has the flag'):'Get the flag')+', first to '+g.limit)}
 put(H.hpN,Math.ceil(p.hp));bar(H.hp,p.hp/100);flip(root,'weak',p.hp<31&&!p.dead);
 for(let k=0;k<3;k++){const f=g.feed[k],e=H.feed[k],on=f&&f.end>g.time;show_(e,on);if(on){put(e,f.t);if(e._c!==f.c){e._c=f.c;e.style.color=f.c}}}
 const ladder=Ops.nextLadder(p);
 const threat=fight&&begin<=0&&!p.dead&&Y.state==='play'?squareHint(g,p):'';
 let help='';
 if(begin<=0){
  if(p.ascent)help='Climbing';
  else if(ladder)help='Move into ladder  ·  '+ladder.title;
  else if(threat)help=threat;
  else if(p.nt>0)help=p.notice;
  else if(fight&&Y.state==='play')help=p.y>1?'Return to street level':goal?'Follow gold to the square':'Hold here · Watch the streets';
  else if(g.time<8&&!guide)help='Run into gold ladders to climb'
 }
 flip(H.note,'enemyCue',threat&&help===threat);
 show_(H.note,!!help&&!p.dead);if(help)put(H.note,help);
 show_(H.act,p.active>0);if(p.active>0)put(H.act,p.op.skill+' '+p.active.toFixed(1)+' s');
 show_(H.state,p.stance>0&&!p.dead);if(p.stance)put(H.state,p.slide>0?'Sliding':p.stance===2?'Prone':'Crouched');
 if(!H.touch){put(H.gunN,gun.name);put(H.mag,p.mag[p.slot]);put(H.magM,' / '+gun.mag);put(H.gun2,Ops.arms[p.gear[1-p.slot]].name);flip(H.mag,'low',p.mag[p.slot]<=gun.mag*.25);
  const pd=padOn(),kb=locals.length===1;put(H.k1,(pd?'↑  ':kb?'E  ':'')+p.op.skill+(p.ability?'  '+Math.ceil(p.ability)+' s':''));put(H.k2,(pd?'LB  ':kb?'Q  ':'')+'Smoke'+(p.util?'  '+Math.ceil(p.util)+' s':''));put(H.k3,(pd?'RB  ':kb?'G  ':'')+'Frag'+(p.frag?'  '+Math.ceil(p.frag)+' s':''));flip(H.k1,'wait',p.ability>0);flip(H.k2,'wait',p.util>0);flip(H.k3,'wait',p.frag>0)}
 show_(H.down,p.dead>0||Y&&Y.state==='fail');if(Y&&(p.dead>0||Y.state==='fail')){const alone=!City.up(g).length||Y.state==='fail';put(H.downA,alone?Y.why&&!p.dead?Y.why:'You’re down':'You’re down');put(H.downB,alone?(Y.s?.do==='clear'?'Checkpoint · '+Y.left+' left':'Back to the last checkpoint'):p.help>0?'Hold on, help is here':'A friend can stand by you to help you up, or wait '+Math.ceil(p.dead)+' s')}else if(p.dead>0){put(H.downA,p.killer===p.op.name?'Your own blast':'Taken out by '+(p.killer||''));put(H.downB,'Back in '+Math.ceil(p.dead))}
 show_(H.count,begin>0);if(begin>0)put(H.countN,Math.ceil(begin));
 const tab=!Y&&(keys.has('Tab')||padOn()&&Pad.scores)&&locals.length===1;show_(H.table,tab);if(tab){const t='<table><tr><th></th><th>Flags</th><th>Kills</th><th>Deaths</th></tr>'+g.players.map(o=>`<tr style="color:${o.op.color}"><td>${o.op.name}</td><td>${o.score}</td><td>${o.kills}</td><td>${o.deaths}</td></tr>`).join('')+'</table>';if(H.table._h!==t){H.table._h=t;H.table.innerHTML=t}}
}
function touchStatus(p,i){
 const z=zones[i];if(!z)return;const b=z.buttons,t=taps[i];
 for(let k=0;k<2;k++){
  const a=Ops.arms[p.gear[k]],e=b['slot'+k],selected=p.slot===k;
  const label=selected&&p.load>0?'Reloading':a.name;
  const str='<strong>'+label+'</strong><small>'+p.mag[k]+' / '+a.mag+'</small>';
  if(e._t!==str){e._t=str;e.innerHTML=str;e.setAttribute('aria-label',label+', '+p.mag[k]+' rounds')}
  flip(e,'low',p.mag[k]<=a.mag*.25);flip(e,'on',selected);
 }
 const up=!!Ops.nextLadder(p);
 if(b.jump&&b.jump._up!==up){b.jump._up=up;const label=up?'Climb':'Jump';
  b.jump.querySelector('span').textContent=label;b.jump.setAttribute('aria-label',label);b.jump.style.borderColor=up?'#ffd36b':''}
 flip(b.aim,'on',t.aim);flip(b.fire,'on',t.auto);flip(b.crouch,'on',p.stance>0);
 for(const[e,cool,full]of[[b.skill,p.ability,p.op.cool],[b.smoke,p.util,13],[b.frag,p.frag,17]]){const t=Math.ceil(cool);if(e._n!==t){e._n=t;let m=e.querySelector('em');if(t>0){if(!m){m=document.createElement('em');e.append(m)}m.textContent=t;e.style.setProperty('--k',clamp(1-cool/full,0,1)*360+'deg');e.classList.add('wait')}else{m?.remove();e.classList.remove('wait')}}}
}
// ------------------------------------------------------------------ one picture
function shutter(v,p,dt){
 const a=v.prevYaw,b=v.prevPitch,spawn=v.prevLife;
 v.prevYaw=p.a;v.prevPitch=p.pitch;v.prevLife=p.born;
 if(a==null||!config.blur||dt>.085||p.dead||spawn!==p.born||begin>0)return null;
 const dx=wrap(p.a-a),dy=p.pitch-b;if(Math.abs(dx)+Math.abs(dy)>.45)return null;
 const gain=Math.min(.48,.009/Math.max(dt,.001))*(1-p.ads*.85);
 return [dx*gain,dy*gain]
}
function draw(dt){
 const g=match,list=[];for(let i=0;i<locals.length;i++)cameraFeel(locals[i],dt);
 Visual.begin(g,views);Sound.frame(g,views);
 for(let i=0;i<locals.length;i++){const p=locals[i],v=views[i],c=Visual.render(g,p,v,drawSize);const low=p.hp<31&&!p.dead?.30+.10*Math.sin(g.time*6):0;
  list.push({v,blur:shutter(v,p,dt),hurt:p.dead?Math.max(0,.6-feel[p.id].dead):Math.max(low,Math.min(1,p.hurt*1.7)),sat:p.dead?.35:1,flash:0});drawHud(huds[i],g,p,c);touchStatus(p,i)}
 Visual.end(list);
 if(paused&&g.city&&menuPage==='pause')syncPause(g)
}
let roof=1,roofAt=-1e9; // the size that proved too slow, and when
let worn=0,smooth=true; // worn: how long the smallest picture has still been too slow
// ------------------------------------------------------------------ an even rhythm
let beat=16.7,lastBeat=0; // the screen's own rhythm, learned in the lobby
// Every picture is shown on a beat of the screen. pace.every: one picture per so many beats. A device that keeps missing beats is given a slower, steady
// rhythm (60 to 30, 120 to 60 to 40) rather than a mix of short and long ones, and is offered the faster one again later.
const pace={every:1,n:0,late:0,carry:0,upAt:0,wait:15000,
 // the time this step stands for: whole beats, so motion on the screen is as even as the screen itself. What is left over is paid back slowly, clocks stay true
 step(ms){const k=Math.max(1,Math.round(ms/beat)),even=k*beat,off=ms-even;
  if(k>8||Math.abs(off)>beat*.3){this.carry=0;return ms}
  this.carry+=off;if(Math.abs(this.carry)>beat){const c=this.carry;this.carry=0;return Math.max(1,even+c)}const pay=this.carry*.06;this.carry-=pay;return even+pay},
 // called once per picture that was drawn
 count(ms,t){
  if(this.every===1&&ms>5&&ms<beat*.8){if(++this.quick>40){beat=ms;this.reset();return}}else this.quick=0; // the screen is faster than it seemed in the lobby
  const k=Math.round(ms/beat);if(k>8)return;this.n++;if(k>this.every)this.late++;if(this.n<90)return;
  const miss=this.late/this.n,next=beat*(this.every+1),small=config.quality!=='Auto'||autoScale<=(tierNow()?.6:.42)+.005||beat<12;this.n=this.late=0;
  if(small&&next<34.5&&miss>(next>25?.30:.18)){this.every++;this.upAt=t+this.wait;this.wait=Math.min(120000,this.wait*2)}
  else if(this.every>this.least()&&miss<.03&&t>this.upAt){this.every--;this.upAt=t+this.wait}
 },
 least:()=>beat<9.4&&phone()&&touchDevice()&&config.quality!=='Ultra'?2:1, // a 120 Hz phone draws every second beat: steady 60, half the heat, and room for the better picture
 reset(){for(const hz of[30,50,60,75,90,100,120,144,165,240])if(Math.abs(beat*hz/1000-1)<.06){beat=1000/hz;break}this.quick=0;this.every=this.least();this.n=this.late=this.carry=0;this.wait=15000;this.upAt=0}};
function adapt(delta){ // Auto quality: the picture size follows the frame time; a lower level is a last resort, built in the background first
 if(config.quality!=='Auto'||frames++<3)return;elapsed+=Math.min(delta,.3);if(elapsed<.75&&frames<48)return;
 const avg=elapsed/(frames-3)/Math.max(1,beat*pace.every/16.7),old=autoScale,t=tierNow(),floor=t?.6:.42;frames=0;elapsed=0;if(avg>.019)smooth=false;
 const t1=performance.now();if(t1-roofAt>240000)roof=1;
 if(avg>.0215){roof=Math.max(floor,autoScale*.90);roofAt=t1;autoScale=Math.max(floor,autoScale*Math.min(.88,Math.max(.6,Math.sqrt(.0165/avg))))} // one step to a size that fits, not a string of rebuilds in the middle of a fight
 else if(avg<.0182){if(++calm>5&&t1-fightAt>12000){calm=0;autoScale=Math.max(autoScale,Math.min(1,roof,autoScale*1.06))}}else calm=0;
 worn=avg>.0215&&old<=floor+.005?worn+1:Math.max(0,worn-1);
 if(t>0&&worn>1){Visual.warm(t-1);if(Visual.warmed(t-1)&&(t1-fightAt>3000?worn>5||avg>.040:worn>9&&avg>.034||locals.every(p=>p.dead>0))){tierPick=t-1;autoScale=.8;worn=0;calm=-6;fit();return}}
 if(Math.abs(old-autoScale)>.01){if(autoScale<old)calm=-6;fit()}
}
function loop(now){
 if(!live||finished||paused&&!online())return;
 if(now-lastTime<beat*(pace.every-.5)){raf=requestAnimationFrame(loop);return} // not our beat yet
 const gone_=now-lastTime,delta=Math.max(.001,gone_*.001),dt=Math.min(pace.step(Math.max(1,gone_))*.001,.21);lastTime=now;adapt(delta);pace.count(gone_,now);
 if(begin>0)begin-=dt;
 else{
  const n=Math.max(1,Math.ceil(dt*60-.01));
  for(let j=0;j<n;j++){
   const commands=locals.map((_,i)=>paused?{}:input(i,dt/n));
   if(paused&&!online())return;
   if(roomOpen())Net.tick(match,dt/n,commands);
   else Ops.step(match,fallStep(dt/n),commands);
  }
 }
 draw(dt);
 if(match.winner){
  finished=true;paused=false;live=false;document.exitPointerLock?.();clear();Sound.signal('win',match.winner);
  if(roomOpen())Net.won(match);$('touch').innerHTML='';hudRoot.innerHTML='';
  $('game').classList.remove('live');if(match.city)missionDone(match);else{Stage.victory(match);results(match)}Stage.retest();return
 }
 raf=requestAnimationFrame(loop);
}
// ------------------------------------------------------------------ the live street behind the menus
const Stage=(()=>{
 let slowLobby=0,g=null,on=false,id=0,last=0,mode='crew',spin=0,aside=0,gunId=0,win=null,wt=0,wa=0,sx=0,sy=0,budget=1000/32;
 const seat={id:-1,seat:-1,op:Ops.actors[0],gear:[0,7],slot:0,mag:[1,1],ads:0,dead:0,stance:0,y:0,eye:1.25,x:0,z:0,a:0,pitch:0,active:0,hurt:0,hp:100,view:{},hideGun:true,lens:1,load:0,swap:0};
 const SPOT={x:3.0,z:-3.6,a:-1.0,eye:1.15};
 const slots=wide=>wide?[[-.06,2.35,0],[-1.28,3.5,.12],[1.24,3.4,-.14],[.60,4.5,-.05]]:[[-.27,3.14,.03],[-.99,4.45,.17],[.98,4.39,-.17],[.42,5.65,-.06]];
 function set(){g=Ops.game([],cast().map(a=>config.gear[a].slice()),3,1,()=>{},{cast:cast()});g.time=8;g.flag.delay=1e9;g.players.forEach((p,i)=>{p.inv=0;p.relax=1;p.x=SPOT.x;p.z=SPOT.z+3});place(1)}
 function place(k){const wide=innerWidth>innerHeight*.95,S=slots(wide),order=config.order,ca=Math.cos(SPOT.a),sa=Math.sin(SPOT.a);order.forEach((o,i)=>{
  if(i>3)return;const p=g.players[slotOf(o)],wasAway=p.away;Ops.embody(p,o);
  p.away=i>=config.count;if(p.away)return;
  const [r,f,t]=config.count===1?[0,S[0][1],0]:S[i],x=SPOT.x+ca*r+sa*f,z=SPOT.z-sa*r+ca*f,d=Math.hypot(x-p.x,z-p.z);const v=wasAway?1:Math.min(1,k);p.x+=(x-p.x)*v;p.z+=(z-p.z)*v;const face=Math.atan2(SPOT.x-p.x,SPOT.z-p.z)+t+(i?0:-.22);p.a+=wrap(face-p.a)*Math.min(1,v*1.6);p.gear=config.gear[o].slice();p.mag=p.gear.map(w=>Ops.arms[w].mag);p.slot=mode==='gun'&&i===0?0:0;p.moving=d>.1?1:0})}
 function frame(now){
  if(!on)return;id=requestAnimationFrame(frame);{const d=now-lastBeat;lastBeat=now;if(d>5&&d<40)beat+=(d-beat)*(d<beat?.12:.03)}if(now-last<budget-2)return;const dt=Math.min(.1,(now-last)/1000);last=now;if(!Visual.ready||document.hidden)return;
  if(config.quality==='Auto'&&mode==='crew'&&!busy&&!menuPage){
   // Adjust on sustained missed lobby frames, without stalling adapters on the first frame.
   if(dt>.064)slowLobby++;else slowLobby=Math.max(0,slowLobby-1);
   if(slowLobby>=5){
    const t=tierNow();if(t>0){Visual.warm(0);if(Visual.warmed(0)){tierPick=0;autoScale=.65;fit();slowLobby=0}}
    else if(autoScale>.60){autoScale=.60;fit();slowLobby=0}
   }
  }
  const wide=innerWidth>innerHeight*.95,sheet=menuPage?$('sheet').getBoundingClientRect():null,fo=Math.max(innerHeight,innerWidth*.5)*.9;
  {const tx=sheet&&wide?Math.atan(Math.min(sheet.width,innerWidth*.6)*.5/fo):0,ty=sheet&&!wide?-Math.atan(Math.min(sheet.height,innerHeight*.62)*.30/fo):0,q=1-Math.exp(-dt*7);sx+=(tx-sx)*q;sy+=(ty-sy)*q}
  if(mode==='win'&&win.city){team(dt);return}
   if(mode==='win'){const w=win.winner;win.time+=dt;wt+=dt;const a=wa+Math.sin(wt*.3)*.45,d=3.0,k=Math.min(d,Ops.ray(w.x,1.4,w.z,Math.sin(a),0,Math.cos(a),d+.3,.2)-.15);Object.assign(seat,{x:w.x+Math.sin(a)*k,z:w.z+Math.cos(a)*k,eye:1.35,a:a+Math.PI+sx,pitch:-.05+sy,lens:.86});w.relax=Math.min(1,(w.relax||0)+dt*2);w.vx=w.vz=0;w.inv=w.active=w.hurt=w.stance=0;w.eye+=(1.58-w.eye)*(1-Math.exp(-dt*5));w.pitch*=Math.exp(-dt*4);w.a+=wrap(a-.25-w.a)*(1-Math.exp(-dt*4));render(win,dt);return}
  if(!g)return;g.time+=dt;place(1-Math.exp(-dt*3.2));
  aside+=((mode==='gun'&&wide?1:0)-aside)*(1-Math.exp(-dt*6)); // look past the crew while a weapon is on show
  const t=g.time;Object.assign(seat,{x:SPOT.x+Math.sin(t*.11)*.07,z:SPOT.z+Math.sin(t*.09)*.05,eye:SPOT.eye+Math.sin(t*.13)*.03,a:SPOT.a+Math.sin(t*.10)*.012+(mode==='gun'?0:sx)+aside*1.5,pitch:(wide?.045:-.17)+(mode==='gun'?0:sy)+aside*.06,lens:wide?.98:clamp(innerWidth/innerHeight*1.45,.50,.78)});
  if(mode==='gun'){spin+=dt*.55;Crew.showcase={i:gunId,a:spin,wide}}else Crew.showcase=null;
  render(g,dt)
 }
 // the boys stand together where the last fight ended; at the very end all four, whoever played, under the fireworks
  let pose=null;
  function lineUp(m){const c=m.winner,B=win.last?m.players.slice(0,4):m.players.slice(0,4).filter(p=>!p.away);const pad=win.last&&Ops.place.pad;const at=pad?[pad[0],pad[1]]:City.tidy(c.x,c.z,.9);let best=-1,a0=0;for(let i=0;i<16;i++){const a=i*Math.PI/8,q=Math.min(...[-.35,0,.35].map(d=>Ops.ray(at[0],1.3,at[1],Math.sin(a+d),0,Math.cos(a+d),6,.25)));if(q>best+.2){best=q;a0=a}}if(pad)a0=Math.PI*.86;pose={x:at[0],z:at[1],a:a0,d:clamp(best-.3,2.2,pad?5.2:4.4)};
   for(const p of m.players)if(p.crew){p.away=true}m.rockets.length=m.bullets.length=m.rigs.length=0;B.forEach((p,i)=>{const tall=innerWidth<innerHeight*.95&&B.length>2,o=tall?[-.98,.36,-.36,.98][i]:(i-(B.length-1)/2)*.98,b=tall&&(i===0||i===3)?1.05:Math.abs(o)*.22,ca=Math.cos(a0),sa=Math.sin(a0);p.away=false;p.dead=0;p.x=at[0]+ca*o-sa*b;p.z=at[1]-sa*o-ca*b;p.a=a0-o*.10;p.y=0;p.relax=1;p.inv=p.active=p.hurt=p.stance=p.load=0;p.eye=1.58;p.vx=p.vz=0;p.pitch=0;p.ads=0;p.floor=0})}
  function team(dt){const m=win;m.time+=dt;wt+=dt;const q=pose,wide=innerWidth>innerHeight*.95,show=ended&&wide,a=q.a+Math.sin(wt*.22)*(ended?.16:.34),d=(win.last?wide?3.9:5:q.d)+Math.sin(wt*.13)*.2;aside+=((show?.38:0)-aside)*(1-Math.exp(-dt*5));Object.assign(seat,{x:q.x+Math.sin(a)*d,z:q.z+Math.cos(a)*d,eye:win.last?1.15:1.35,a:a+Math.PI+sx-aside,pitch:(win.last?wide?.12:.02:-.03)+sy,lens:win.last&&!wide?.78:.86});render(m,dt)}
  function render(m,dt){const v={x:0,y:0,w:innerWidth,h:innerHeight,p:seat,free:true};Visual.begin(m,[v]);Sound.frame(m,[v]);Visual.render(m,seat,v,drawSize);Visual.end([{v,hurt:0,sat:mode==='gun'?.6:1,flash:0}])}
 // a soft key from the camera side and a rim in the operator's own colour
 Visual.api.hooks.prep.push(()=>{if(!on)return;if(mode==='win'&&win.city){const q=pose,c=Math.cos(q.a),s=Math.sin(q.a);Visual.api.addLight(q.x+s*3.2-c*1.6,2.8,q.z+c*3.2+s*1.6,9,[1,.93,.84],5.2,false);Visual.api.addLight(q.x-s*1.5+c*1.6,2.3,q.z-c*1.5-s*1.6,6,[.6,.85,1],2.6,false);return}if(mode==='win'){const w=win.winner,k=Crew.rgb(w),a=seat.a-sx,c=Math.cos(a),q=Math.sin(a);Visual.api.addLight(seat.x-c*1.3+q*.4,2.5,seat.z+q*1.3+c*.4,6.5,[1,.93,.84],3.6,false);Visual.api.addLight(w.x+c*1.0+q*1.2,2.0,w.z-q*1.0+c*1.2,3.6,k,2.6,false);return}if(mode!=='crew'||!g)return;const p=g.players[slotOf(config.order[0])],ca=Math.cos(SPOT.a),sa=Math.sin(SPOT.a),k=Crew.rgb(p);Visual.api.addLight(SPOT.x-ca*1.5+sa*.7,2.5,SPOT.z+sa*1.5+ca*.7,7,[1,.93,.84],3.4,false);Visual.api.addLight(p.x+ca*1.1+sa*1.3,2.0,p.z-sa*1.1+ca*1.3,3.6,k,2.6,false)});
 return{seat,start(){if(on)return;on=true;if(!g)set();last=performance.now();id=requestAnimationFrame(frame)},stop(){on=false;cancelAnimationFrame(id);Crew.showcase=null},gun(i){mode='gun';gunId=i},crew(){if(mode!=='win'){mode='crew';Crew.showcase=null}},home(){mode='crew';win=null;aside=0;Crew.showcase=null},victory(m,last){win=m;win.last=last;mode='win';wt=0;if(m.city)lineUp(m);{const w=m.winner,far=a=>Math.min(3.2,Ops.ray(w.x,1.4,w.z,Math.sin(a),0,Math.cos(a),3.4,.2));let best=-1;wa=w.a;for(let i=0;i<16;i++){const a=w.a+(i%2?1:-1)*((i+1)>>1)*Math.PI/8,q=Math.min(far(a),far(a+.45),far(a-.45));if(q>best+.15){best=q;wa=a}}}on=false;this.start()},refresh(){if(g)g.players.forEach(p=>{p.gear=config.gear[p.who].slice()})},get on(){return on},spot(o){Object.assign(SPOT,o);if(g)place(1)},
 // No synchronous GPU readback in the lobby. Test one higher tier after a stable match.
 retest(){
  if(config.quality!=='Auto'||!smooth||autoScale<.97||tierPick==null||tierPick>=(phone()?2:3))return;
  const t=tierPick;Visual.warm(t+1);
  const go=()=>{if(live||busy||!Visual.ready||config.quality!=='Auto'||tierPick!==t)return;
   if(!Visual.warmed(t+1))return setTimeout(go,200);
   tierPick=t+1;frames=elapsed=calm=worn=0;fit()
  };setTimeout(go,900)
 }}

})();
// ------------------------------------------------------------------ match start, pause, end
let busy=false; // a district is loading
const pause_=ms=>new Promise(r=>setTimeout(r,ms));
// A title card stands in front while the next district loads
function card(a,b,c){const e=$('card');e.querySelector('small').textContent=a;e.querySelector('strong').textContent=b;e.querySelector('p').textContent=c||'';e.hidden=false;void e.offsetWidth;e.classList.add('on')}
function uncard(){const e=$('card');e.classList.remove('on');setTimeout(()=>{if(!e.classList.contains('on'))e.hidden=true},360)}
async function startGame(o={}){
 if(!Visual.ready||busy)return;busy=true;const net=o.net||null,mode=net?net.mode:o.mode||'red',city=mode==='city',n=net?net.level:o.level??0,m=city?City.MISSIONS[n]:null;
 cancelAnimationFrame(raf);clear();Sound.open();live=false;finished=false;paused=false;hide();ended=null;$('ending').hidden=true;
 if(city)card('Mission '+(n+1)+' of '+City.MISSIONS.length+', '+m.where,m.name,m.brief);else card('RED OPS','Springfield',{free:'Every man for himself',duo:'Two against two',crew:'All four together against the crew'}[net?net.side:config.side]);
 const t0=performance.now();if(phone()&&!document.fullscreenElement&&document.fullscreenEnabled)document.documentElement.requestFullscreen?.()?.catch?.(()=>{}); // Android: the address bar would eat a quarter of the screen
 $('lobby').hidden=true;$('modal').hidden=true;document.body.classList.add('playing');await pause_(30);
 try{Stage.stop();Stage.home();await Visual.travel(city?m.map:'springfield')}catch(e){busy=false;uncard();trouble(e);return}
 fit();const roles=net?.who||(net?[0,1,2,3]:cast()),ids=net?net.ids:config.order.slice(0,config.count).map(slotOf),gear=net?net.gear:roles.map(a=>city?kit(a):config.gear[a]);
 match=Ops.game(ids,gear,net?net.goal:config.goal,net?net.diff:city?config.tough:config.diff,cue,city?{mode:'city',cast:roles}:{cast:roles,side:net?net.side:config.side,teams:net?net.teams:sides()});
 match.epoch=net?net.epoch:0;if(city){if(net&&!net.host)City.follow(match,n);else City.begin(match,n,o.step||0)}
 if(net&&net.away)match.players.slice(0,4).forEach((p,i)=>{p.away=net.away[i]});
 locals=net?[match.players[net.me]]:match.humans.slice();if(net&&!net.host)match.predicted=net.me;
 const least=city?(net?900:2600):700;if(!Visual.warmed(Visual.tier))await pause_(60);{const v={x:0,y:0,w:innerWidth,h:innerHeight,p:locals[0]};Visual.begin(match,[v]);Visual.render(match,locals[0],v,drawSize);Visual.end([{v}]);Visual.readyAll();FX.prime(locals[0]);Visual.begin(match,[v]);Visual.render(match,locals[0],v,drawSize);Visual.end([{v}]);FX.clear()}
 await new Promise(resolve=>{
  const el=$('card'),end=()=>{clearTimeout(timeout);el.removeEventListener('pointerdown',end);resolve()};
  const timeout=setTimeout(end,Math.max(0,least-(performance.now()-t0)));el.addEventListener('pointerdown',end)
 });
 live=true;busy=false;locked=false;worn=0;smooth=true;pace.reset();begin=net?net.countdown??2:2.65;frames=elapsed=0;calm=0;feel.forEach(f=>{f.dead=0;f.roll=0});
 $('game').classList.add('live');resize();uncard();if(!net)lockMouse();lastTime=performance.now();raf=requestAnimationFrame(loop)
}
const startMatch=net=>startGame({mode:'red',net}); // the flag game
function pause(){
 if(!live||paused)return;for(const p of locals)p.walkTo=null;paused=true;clear();document.exitPointerLock?.();pauseMenu()
}
function resume(){
 if(!live)return;const local=!online();paused=false;hide();clear();resize();lockMouse();
 if(local){cancelAnimationFrame(raf);lastTime=performance.now();raf=requestAnimationFrame(loop)}
}
// ------------------------------------------------------------------ dropping in: another person joins the mission that is running
function dropIn(p,seat,gear){
 const g=match,h=City.up(g)[0]||g.humans[0];p.away=false;p.seat=seat;p.gear=(gear||kit(p.who)).slice();p.put=City.regroup(h,1.2);Ops.reset(p);p.x=p.put.x;p.z=p.put.z;p.y=p.floor=p.put.y;p.inv=3;if(!g.humans.includes(p))g.humans[seat]=p;
 Ops.say(g,p.op.name+' is in',p.op.color);cue('heal',p);if(paused&&online()){cancelAnimationFrame(raf);lastTime=performance.now();raf=requestAnimationFrame(loop)}
}
const spare=()=>match&&match.city?(match.humans.some(p=>p.who===4)||match.players.slice(0,4).some(p=>p.who===4)?config.order.slice(0,4).map(slotOf):[0,1,2,3]).find(i=>match.players[i].away):null;
function joinHere(){const id=spare();if(id==null||roomOpen())return;const p=match.players[id];dropIn(p,match.humans.length);locals=match.humans.slice();feel[id].dead=0;resume()}
// Retain P1 and the current world. No reload, checkpoint reset or room takeover.
function continueSolo(){
 if(!live||!paused||roomOpen()||locals.length<2)return;
 const lead=locals[0];
 if(match.city)City.keepLead(match);
 else{
  for(const p of locals.slice(1))Object.assign(p,{seat:-1,botPath:[],retarget:0,foe:null,walkTo:null});
  match.humans=[lead]
 }
 config.count=1;locals=[lead];resume()
}
function checkpoint(){if(!match?.city||roomOpen()&&!Net.host)return;City.enter(match,match.city.i,true);resume()}
// ------------------------------------------------------------------ the end of a mission
let ended=null; // the last picture, before the numbers
function missionDone(g){
 const c=g.city,last=c.n+1>=City.MISSIONS.length,guest=roomOpen()&&!Net.host;const r=save(c);
 Stage.victory(g,last);if(!last)return missionResult(g,r,last,guest);
 const e=$('ending');e.hidden=false;ended=()=>{ended=null;e.hidden=true;missionResult(g,r,last,guest)};setTimeout(()=>{if(!e.hidden)e.querySelector('button').focus({preventScroll:true})},60)
}
async function leave(){
 if(roomOpen())Net.leave();live=finished=paused=false;ended=null;$('ending').hidden=true;cancelAnimationFrame(raf);clear();document.exitPointerLock?.();Stage.stop();
 const back=Visual.api.A.map!=='springfield';match=null;locals=[];config.count=1;$('game').classList.remove('live');$('touch').innerHTML='';hudRoot.innerHTML='';hide();
 if(back){card('Hustle City Ops 2','Back to the block','');await pause_(30);try{await Visual.travel('springfield')}catch(e){trouble(e);return}fit();uncard()}
 document.body.classList.remove('playing');$('lobby').hidden=false;Stage.home();Stage.start()
}
let sizeT=0;window.addEventListener('resize',()=>{cancelAnimationFrame(sizeT);sizeT=requestAnimationFrame(()=>{resize();if(menuPage==='armory')armory()})});
window.addEventListener('blur',()=>{if(live&&!paused){if(online())clear();else pause()}});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&live&&!online())pause()});
world.addEventListener('webglcontextlost',e=>{e.preventDefault();cancelAnimationFrame(raf);Stage.stop();if(live&&!online())pause()});
world.addEventListener('webglcontextrestored',()=>{Visual.restore().then(()=>{fit();if(live&&(!paused||online())){cancelAnimationFrame(raf);lastTime=performance.now();raf=requestAnimationFrame(loop)}else if(!live&&!skylineActive)Stage.start()}).catch(e=>trouble(e))});
// Optional skyline view. This never runs a match or changes mission progress.
let skylineActive=false;
async function showSkyline(){
 if(skylineActive||busy||live||menuPage)return;
 skylineActive=true;Stage.stop();
 $('lobby').hidden=true;
 const strip=$('skyview'),buttons=[...strip.querySelectorAll('button')],orig={...Stage.seat};
 strip.hidden=false;
 let angle=-.67,tilt=.455,pan=false,job=0,start=performance.now(),last=0,scene,port=false;
 let lastX=0,lastY=0;
 const frame=now=>{
  if(!skylineActive||busy)return;
  job=requestAnimationFrame(frame);
  if(now-last<32||!Visual.ready||document.hidden)return;
  last=now;
  const t=config.soft?0:(now-start)/1000;
  const seat=Stage.seat,v={x:0,y:0,w:innerWidth,h:innerHeight,p:seat,free:true};
  const wide=v.w/v.h>1.08;
  Object.assign(seat,{x:0,y:0,z:0,eye:port?9.45:4.35,a:angle+(pan?0:Math.sin(t*.16)*.028),pitch:tilt,lens:wide?.605:.59,hideGun:true});
  scene.time=t+12;
  Visual.begin(scene,[v]);Visual.render(scene,seat,v,drawSize);Visual.end([{v}])
 };
 const change=async name=>{
  if(busy)return;
  busy=true;cancelAnimationFrame(job);
  buttons.forEach(b=>{b.disabled=true;if(b.dataset.scene)b.setAttribute('aria-pressed',String(b.dataset.scene===name))});
  if(name!==Visual.api.A.map)card('Hustle City Ops 2',name==='harbor'?'Harbor':'Springfield','');
  try{
   await Visual.travel(name);fit();
   scene=Ops.game([0],config.gear,3,1,()=>{},{mode:'city'});scene.flag.delay=1e8;scene.players.forEach(p=>p.away=true);
   port=name==='harbor';angle=-.67;tilt=port?.325:.455;pan=false;
   start=performance.now();last=0;busy=false;uncard();
   buttons.forEach(b=>b.disabled=false);frame(start);
  }catch(e){busy=false;uncard();strip.hidden=true;trouble(e)}
 };
 const lookDown=e=>{if(busy||pan!==false)return;e.stopImmediatePropagation();pan=e.pointerId;lastX=e.clientX;lastY=e.clientY;try{world.setPointerCapture(pan)}catch{}};
 const lookMove=e=>{if(busy||e.pointerId!==pan)return;
  const k=1.32/Math.max(320,innerHeight);
  angle=wrap(angle-(e.clientX-lastX)*k);tilt=clamp(tilt+(e.clientY-lastY)*k,port?-.36:-.20,1.38);lastX=e.clientX;lastY=e.clientY};
 const release=e=>{if(pan===e.pointerId)pan=false};
 const quit=async()=>{
  if(busy||!skylineActive)return;
  skylineActive=false;cancelAnimationFrame(job);strip.hidden=true;
  world.removeEventListener('pointerdown',lookDown,true);world.removeEventListener('pointermove',lookMove);
  world.removeEventListener('lostpointercapture',release);world.removeEventListener('pointerup',release);
  window.removeEventListener('keydown',nav);
  Object.assign(Stage.seat,orig);
  if(location.hash==='#skyline'||location.hash==='#cover')try{history.replaceState(null,'',location.pathname+location.search)}catch{}
  await leave();
 };
 const nav=e=>{if(e.key==='Escape')quit();if(e.key==='ArrowLeft'||e.key==='ArrowRight'){angle+=e.key==='ArrowLeft'?-.09:.09;e.preventDefault()}
  if(e.key==='ArrowUp'||e.key==='ArrowDown'){tilt=clamp(tilt+(e.key==='ArrowUp'?.07:-.07),-.20,1.38);e.preventDefault()}};
 world.addEventListener('pointerdown',lookDown,true);world.addEventListener('pointermove',lookMove);
 world.addEventListener('pointerup',release);world.addEventListener('lostpointercapture',release);window.addEventListener('keydown',nav);
 for(const b of buttons)b.onclick=()=>b.dataset.scene?change(b.dataset.scene):quit();
 await change('springfield');
}

// ------------------------------------------------------------------ first load
function trouble(e){
 const m=e&&e.message||'',folder=m==='FOLDER';console.error(e);show('error',folder?'Open the other file':'Hustle City Ops 2 can’t start','<p></p>'+(folder?'':'<div class="foot"><button class="hot" onclick="location.reload()">Reload</button></div>'));
 $('sheet').querySelector('p').textContent=folder?'A browser won’t let a page read its own folder. Open the one-file version of Hustle City Ops 2 instead, or put this folder on a website.':m||'The 3D picture could not start. Reload the page to try again.'
}
async function boot(){
 const bar_=$('loadbar'),txt=$('loadtext');let top=0;Load.onprogress(k=>{top=Math.max(top,k);bar_.style.transform=`scaleX(${top*.86})`});
 try{
  Visual.api.A.tier=tierNow();const snd=Sound.load().catch(()=>{});await Visual.init(world);txt.textContent='Lighting the street';bar_.style.transform='scaleX(.92)';await new Promise(r=>setTimeout(r,30));
  if(config.quality==='Auto'&&tierPick==null){tierPick=tierNow();autoScale=phone()?.90:1}
  fit();
  bar_.style.transform='scaleX(1)';await Promise.race([snd,new Promise(r=>setTimeout(r,2500))]);const enter=async sky=>{
   $('lobby').inert=false;$('load').inert=true;$('load').classList.add('gone');setTimeout(()=>$('load').hidden=true,500);document.body.classList.add('ready');
   if(sky)await showSkyline();else if(!live)Stage.start();
   document.dispatchEvent(new Event('hustle-ready'));
  };
  if((!location.hash||location.hash==='#cover')&&!menuPage&&!live){
   $('load').classList.add('coverReady');$('enterSolo').onclick=()=>{enter(false);config.count=1;go('city',config.level)};
   $('enterGame').onclick=()=>enter(false);$('enterSky').onclick=()=>enter(true)
  }else await enter(location.hash==='#skyline');if('serviceWorker'in navigator&&location.protocol.startsWith('http')&&!window.PACK)setTimeout(()=>navigator.serviceWorker.register('sw.js').catch(()=>{}),5000)
 }catch(e){$('load').hidden=true;trouble(e)}
}
