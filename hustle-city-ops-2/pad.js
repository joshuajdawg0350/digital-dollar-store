'use strict';
// Controllers, W3C standard mapping (Xbox One, Series, PlayStation). play.js asks Pad for each player's sticks and buttons while a match
// runs; everything else, from the title picture to the room code, is moved through here with the D-pad or left stick, A and B.
const Pad=(()=>{
 const A=0,B=1,X=2,Y=3,LB=4,RB=5,LT=6,RT=7,VIEW=8,MENU=9,L3=10,R3=11,UP=12,DOWN=13,LEFT=14,RIGHT=15;
 const xbox=/Xbox/i.test(navigator.userAgent),list=[],was=new Map(),running=[];
 let led=null,on=false,at=null,mark='',scopeOf=null,held='',next=0,pointerAt=-1e4,pressAt=-1e4,keysFor=null,shift=false,scores=false,typed=0;
 const usable=p=>p&&p.connected!==false&&p.buttons.length>=10&&p.axes.length>=2;
 const down=(p,j)=>{const b=p.buttons[j];return!!b&&(b.pressed||b.value>(j===LT||j===RT?.22:.5))};
 // Round dead zone, then a curve: a small push is a small correction, the rim is full speed
 function stick(x,y,dead,power){
  const r=Math.hypot(x||0,y||0);if(!(r>dead))return[0,0];
  const k=Math.pow(Math.min(1,(r-dead)/(.96-dead)),power)/r;return[x*k,y*k]
 }
 function sample(){
  list.length=0;let L=[];try{L=navigator.getGamepads?.()||[]}catch{}
  for(const p of L)if(usable(p))list.push(p);
  if(led!=null&&list.some(p=>p.index===led))list.sort((a,b)=>(b.index===led)-(a.index===led)||a.index-b.index);return list
 }
 // Who holds which controller. The one that walked through the menu is P1. If P1 used touch or keys, controllers start with P2.
 function forSeat(i,n){return led!=null||list.length>=n?list[i]:list[(i+n-1)%n]}
 function use(p,active){
  led=p.index;if(on)return;on=true;document.body.classList.add('padOn');
  if(live&&locals.length===1){touchLayout();buildHud()}
  if(xbox&&!history.state?.pad)try{history.replaceState({pad:1},'');history.pushState({pad:2},'')}catch{} // see popstate below
 }
 function off(){if(!on)return;on=false;led=null;document.body.classList.remove('padOn');at?.classList.remove('padAt');at=null;if(live&&!paused&&locals.length===1)buildHud()}
 // ---------------------------------------------------------------- in a match
 function play(i,n,p,t,c){
  const pad=forSeat(i,n);if(!pad)return null;
  const o=was.get('m'+pad.index)||pad.buttons.map((_,j)=>down(pad,j)),hit=j=>down(pad,j)&&!o[j]; // what is still held from the menu is not a new press
  const m=stick(pad.axes[0],pad.axes[1],.17,1.15),r=stick(pad.axes[2],pad.axes[3],.13,1.75);
  if(r[0]||r[1]||m[0]||m[1]||down(pad,LT)||down(pad,RT))t.device='pad';
  c.aim||=down(pad,LT);c.fire||=down(pad,RT);
  // one click starts a sprint, it lasts until the stick comes back or he aims
  if(hit(L3))running[i]=!running[i];if(-m[1]<.45||down(pad,LT))running[i]=false;c.run||=!!running[i];
  for(const[j,k]of[[A,'jump'],[B,'crouch'],[X,'reload'],[Y,'swap'],[LB,'smoke'],[RB,'frag'],[R3,'melee'],[UP,'skill']])if(hit(j)&&!(j===R3&&down(pad,L3)))c[k]=true;
  if(hit(LEFT)&&p.slot!==0||hit(RIGHT)&&p.slot!==1)c.swap=true;
  if(hit(DOWN)){if(down(pad,LT))Visual.api.changePower(p);else toggleWalk(p)}
  if(hit(B))t.down=performance.now();if(!down(pad,B)&&o[B])t.down=0;
  was.set('m'+pad.index,pad.buttons.map((_,j)=>down(pad,j)));
  return{x:m[0],y:m[1],rx:r[0],ry:r[1]}
 }
 // Length, heavy motor, light motor, rank. A new effect cuts off the one before it, so a weaker one waits until the other has ended,
 // and fast guns get one steady hum in place of a chatter.
 const hum=[];
 function rumble(p,k,w){
  const i=locals.indexOf(p);if(i<0||!config.vibe)return;const pad=forSeat(i,locals.length),v=pad?.vibrationActuator,fast=k==='fire'&&w&&w.delay<.16,e={hurt:[110,.28,.45,1],score:[160,.5,.7,3],kill:[120,.6,.3,2],boom:[260,1,.7,3],fire:fast?[170,0,.20,0]:[60,.12,.34,0]}[k];if(!e)return;
  const t=performance.now(),h=hum[i]||(hum[i]={end:0,rank:0,hurt:0});if(k==='hurt'){if(t<h.hurt)return;h.hurt=t+260}
  if(t<h.end&&(e[3]<h.rank||e[3]===h.rank&&!(fast&&h.end-t<80)))return;h.end=t+e[0];h.rank=e[3];
  if(v?.playEffect)try{v.playEffect('dual-rumble',{duration:e[0],strongMagnitude:e[1],weakMagnitude:e[2]})?.catch?.(()=>{})}catch{}
 }
 // ---------------------------------------------------------------- menus
 const seen=e=>e&&!e.hidden&&e.getClientRects().length>0,box=e=>e.getBoundingClientRect();
 function scope(){
  if(keysFor)return $('padKeys');
  if(!$('card').hidden)return $('card');
  if(!$('modal').hidden)return $('sheet');
  if(!$('ending').hidden)return $('ending');
  if(!$('skyview').hidden)return $('skyview');
  const load=$('load');if(!load.hidden&&!load.classList.contains('gone'))return load.classList.contains('coverReady')?load:null;
  return $('lobby').hidden||live?null:$('lobby')
 }
 const items=s=>{const L=[...s.querySelectorAll('button,input,select')];if(s.id==='lobby')L.push(...$('install').querySelectorAll('button'));return L.filter(e=>!e.disabled&&seen(e)&&!e.closest('[hidden]'))};
 const sign=e=>[e.id,e.dataset.action,e.dataset.n,e.dataset.option,e.dataset.val,e.dataset.key,e.dataset.index,e.dataset.scene].join('|');
 function focus(e){
  if(at!==e){at?.classList.remove('padAt');at=e;mark=e?sign(e):''}
  if(!e)return;e.classList.add('padAt');if(e.type!=='text'&&e.type!=='password')e.focus({preventScroll:true});
  const sheet=e.closest('#sheet');if(sheet&&!e.closest('.foot:last-child')&&!e.closest('.top'))e.scrollIntoView({block:'center'})
 }
 function settle(s,L){
  const page=s.id+menuPage;if(at&&at.isConnected&&L.includes(at)&&scopeOf===page)return;
  const same=scopeOf===page&&L.find(e=>sign(e)===mark);scopeOf=page;
  focus(same||(s.id==='lobby'?$('deploy'):null)||L.find(e=>e.classList.contains('hot'))||L.find(e=>e.classList.contains('sel'))||L.find(e=>!e.classList.contains('close'))||L[0]||null)
 }
 // The nearest thing in that direction; whatever is in line with you beats what is off to the side
 function step(L,dx,dy){
  if(!at)return;const a=box(at);let best=null,min=1e9;
  for(const e of L){
   if(e===at)continue;const b=box(e);
   const go=dx>0?b.left-a.right:dx<0?a.left-b.right:dy>0?b.top-a.bottom:a.top-b.bottom;
   const mid=dx?(b.left+b.right-a.left-a.right)/2*dx:(b.top+b.bottom-a.top-a.bottom)/2*dy;if(mid<=2||go<-Math.min(dx?b.width:b.height,dx?a.width:a.height)*.5)continue;
   const gap=dx?Math.max(0,b.top-a.bottom+1,a.top-b.bottom+1):Math.max(0,b.left-a.right+1,a.left-b.right+1);
   const drift=Math.abs(dx?(b.top+b.bottom-a.top-a.bottom)/2:(b.left+b.right-a.left-a.right)/2);
   if(dx&&gap>Math.max(a.height,b.height)*.6)continue; // left and right stay in the row
   const cost=Math.max(0,go)+gap*2.4+drift*.22;if(cost<min){min=cost;best=e}
  }
  if(best){focus(best);Sound.ui('tap')}
 }
 function change(e,d){
  if(e.type==='range'){const v=clamp(+e.value+d*5,+e.min,+e.max);if(v!==+e.value){e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))}return true}
  if(e.tagName==='SELECT'){e.selectedIndex=(e.selectedIndex+d+e.options.length)%e.options.length;e.dispatchEvent(new Event('change',{bubbles:true}));return true}
  return false
 }
 function press(s){
  Sound.open();if(s.id==='card'){s.dispatchEvent(new Event('pointerdown'));return}
  if(!at)return;if(at.type==='text'||at.type==='password'){keyboard(at);return}
  if(at.tagName==='SELECT'){change(at,1);return}if(at.type==='range')return;
  pressAt=performance.now();at.click()
 }
 function back(s){
  if(keysFor){keyboard(null);return}
  if(s.id==='sheet'){if(menuPage!=='result')Sound.ui('back');closePage()}
  else if(s.id==='skyview')window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',code:'Escape'}))
 }
 function side(s,d){ // LB and RB: the next operator, the other weapon, the next page
  if(s.id==='lobby'){Sound.ui('tap');choose(0,(config.order[0]+d+5)%5);return}
  if(s.id!=='sheet')return;const T=[...s.querySelectorAll('.tabs button')].filter(seen);if(T.length<2)return;
  const i=T.findIndex(e=>e.classList.contains('sel')||e.getAttribute('aria-pressed')==='true');T[(i+d+T.length)%T.length].click()
 }
 // ---------------------------------------------------------------- typing a room code without a keyboard
 function keyboard(input){
  $('padKeys')?.remove();keysFor=input;if(!input){scopeOf=null;return}
  const code=input.id==='roomCode',R=code?['ABCDEFGHJK','LMNPQRSTUV','WXYZ234567','89']:shift?['1234567890','QWERTYUIOP','ASDFGHJKL_','ZXCVBNM-.!','@#$%&*?+=/']:['1234567890','qwertyuiop','asdfghjkl_','zxcvbnm-.!','@#$%&*?+=/'];
  const el=document.createElement('div');el.id='padKeys';
  el.innerHTML='<div class="keyBox"><output></output><div class="keyGrid">'+R.map(r=>'<div>'+[...r].map(k=>'<button data-key="'+(k==='&'?'&amp;':k)+'">'+(k==='&'?'&amp;':k)+'</button>').join('')+'</div>').join('')+'<div>'+(code?'':'<button data-key="shift">Shift</button><button data-key="space">Space</button>')+'<button data-key="del">Delete</button><button data-key="ok" class="hot">Done</button></div></div></div>';
  document.body.append(el);const show=()=>el.querySelector('output').textContent=(input.type==='password'?'•'.repeat(input.value.length):input.value)||(code?'Room code':'Password');show();
  el.addEventListener('click',e=>{const k=e.target.closest('[data-key]')?.dataset.key;if(!k)return;e.stopPropagation();
   if(k==='ok')return keyboard(null);if(k==='shift'){shift=!shift;return keyboard(input)}
   if(k==='del')input.value=input.value.slice(0,-1);else if(input.value.length<(input.maxLength>0?input.maxLength:99))input.value+=k==='space'?' ':k;show()});
  scopeOf=null;mark='';at=null;settle(el,items(el));focus(el.querySelector('[data-key]'))
 }
 // ---------------------------------------------------------------- the hint line
 function hint(s){
  const h=$('padHint');if(!h)return;const k=(b,t)=>'<b class="pb'+b+'">'+b+'</b>'+t;
  const text=!on||!s||live&&!paused&&!menuPage?'':s.id==='card'?k('A','Start now'):s.id==='padKeys'?k('A','Type')+k('X','Delete')+k('B','Done'):s.id==='lobby'?k('A','Select')+k('LB','')+k('RB','Operator')+k('Y','Loadout')+k('X','Missions'):s.id==='skyview'?k('A','Select')+k('B','Lobby')+'<i>Sticks look around</i>':s.id==='sheet'?k('A','Select')+(menuPage==='result'?'':k('B','Back'))+(s.querySelector('.tabs')?k('LB','')+k('RB','Switch'):'')+'<i>Right stick scrolls</i>':k('A','Select')+(xbox&&s.id==='load'?'<i>Hold Menu ☰ and pick “Use game controls”</i>':'');
  if(h._t!==text){h._t=text;h.innerHTML=text;h.hidden=!text}
 }
 // ---------------------------------------------------------------- every frame, in and out of matches
 let last=0;
 function tick(now){
  requestAnimationFrame(tick);const dt=Math.min(.05,(now-last)/1000||0);last=now;
  if(document.hidden||typeof menuPage==='undefined')return;sample();
  const inGame=live&&!paused&&!menuPage,s=inGame?null:scope();scores=false;
  for(const p of list){
   const o=was.get(p.index),n=p.buttons.map((_,j)=>down(p,j));was.set(p.index,n);
   const moved=n.some(Boolean)||Math.hypot(p.axes[0]||0,p.axes[1]||0)>.5||Math.hypot(p.axes[2]||0,p.axes[3]||0)>.5;
   if(moved&&!(inGame&&locals.length>1)&&(!on||led===p.index||n.some((v,j)=>v&&!o?.[j])&&!inGame))use(p);
   const hit=j=>n[j]&&!(o?o[j]:true);
   if(inGame){
    const mine=locals.length>1||led===p.index||list.length===1;if(!mine)continue;
    if(n[VIEW]&&!match?.city)scores=true;
    // Some browsers keep Menu and View for themselves: both sticks pressed together pause as well
    if(hit(MENU)||match?.city&&hit(VIEW)||n[L3]&&n[R3]&&!(o&&o[L3]&&o[R3])){pause();was.delete('m'+p.index);return}
    continue
   }
   was.delete('m'+p.index);if(!s||busy&&s.id!=='card')continue;
   if(now-pointerAt<260)continue; // the browser's own cursor clicked with the same button
   const L=s.id==='card'?[]:items(s);if(s.id!=='card')settle(s,L);
   if(hit(A)){press(s);continue}if(hit(B)){back(s);continue}
   if(hit(MENU)&&menuPage==='pause'){resume();continue}
   if(hit(LB))side(s,-1);if(hit(RB))side(s,1);
   if(s.id==='lobby'){if(hit(Y)){$('gear').click();continue}if(hit(X)){$('mission').click();continue}}
   if(s.id==='padKeys'){if(hit(X))s.querySelector('[data-key=del]').click();if(hit(MENU)){keyboard(null);continue}}
   const look=stick(p.axes[2],p.axes[3],.16,1.3);if(s.id==='sheet'&&look[1])s.scrollTop+=look[1]*1100*dt;
   const sky=s.id==='skyview',lx=p.axes[0]||0,ly=p.axes[1]||0,free=sky||Math.hypot(lx,ly)<.55;
   if(sky)for(const[v,a,b]of[[look[0]||(Math.abs(lx)>.3?lx:0),'ArrowLeft','ArrowRight'],[look[1]||(Math.abs(ly)>.3?ly:0),'ArrowUp','ArrowDown']])if(v&&now-typed>45){window.dispatchEvent(new KeyboardEvent('keydown',{key:v<0?a:b}));if(v===look[1]||a==='ArrowUp'||!look[1])typed=now}
   const dir=n[UP]?'u':n[DOWN]?'d':n[LEFT]?'l':n[RIGHT]?'r':free?'':Math.abs(lx)>Math.abs(ly)?lx<0?'l':'r':ly<0?'u':'d';
   if(p.index!==led&&!dir)continue;
   if(!dir){held='';continue}
   if(dir!==held){held=dir;next=now+390}else if(now<next)continue;else next=now+(at?.type==='range'?55:115);
   if((dir==='l'||dir==='r')&&at&&change(at,dir==='l'?-1:1))continue;
   step(L,dir==='l'?-1:dir==='r'?1:0,dir==='u'?-1:dir==='d'?1:0)
  }
  hint(s)
 }
 addEventListener('pointerdown',e=>{if(!e.isTrusted)return;pointerAt=performance.now();if(!xbox)off()},true);
 addEventListener('pointermove',e=>{if(e.isTrusted&&e.pointerType==='mouse'&&!xbox&&Math.abs(e.movementX)+Math.abs(e.movementY)>3)off()},true);
 // On a console the B button can also mean "page back". Stay on the page, the game has its own Back.
 addEventListener('popstate',()=>{if(xbox&&on)try{history.pushState({pad:2},'')}catch{}});
 if(xbox)addEventListener('click',e=>{if(e.isTrusted&&performance.now()-pressAt<260){e.stopPropagation();e.preventDefault()}},true);
 addEventListener('gamepaddisconnected',e=>{was.delete(e.gamepad.index);was.delete('m'+e.gamepad.index);if(live&&!paused&&!online()&&(led===e.gamepad.index||locals.length>1&&list.some(p=>p.index===e.gamepad.index)))pause()});
 requestAnimationFrame(tick);
 return{play,sample,rumble,xbox,get on(){return on},get scores(){return scores},reset(){running.length=0;for(const k of[...was.keys()])if(typeof k==='string')was.delete(k)}}
})();
