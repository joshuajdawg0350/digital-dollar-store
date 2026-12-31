(() => {
'use strict';
// The arcade's own pages handle game access, purchases and free tests.
const games = [
  ["g-brick-bot-beef","Brick Bot Beef","fb3a18","Free test"],
  ["g-hustle-city-ops-2","Hustle City Ops 2","129cff","Day pass"],
  ["g-hustle-city-alien-ops","Alien Ops","9dfc29","Free test"],
  ["g-gone-in-62-seconds","Hustle City Heist","ffc334","Free demo"],
  ["g-cosmic-bowling","Cosmic Bowling","f738ff","Day pass"],
  ["g-mini-golf","Mini Golf","85ed1b","Day pass"],
  ["g-hc3","Hustle City 3","ff9d1a","Day pass"],
  ["g-hustle-city-ops","Hustle City Ops","ea2942","Day pass"],
  ["g-war-game","Politician Hunter: All-Out War","ff7209","Day pass"],
  ["hoverboard","Hoverboard","05ddf9","Day pass"],
  ["g-drag-racing","Drag Racing","ff3112","Day pass"],
  ["g-skyline-rush","Skyline Rush","ff9f17","Day pass"],
  ["g-hc-coaster","Hustle City Coaster","24a7fc","Day pass"],
  ["g-skyrail","Skyrail Beyond the Moon","aa67ff","Day pass"],
  ["g-hc1","Hustle City","13ed95","Day pass"],
  ["g-hc2","Hustle City 2","ffc151","Day pass"],
  ["g-springfield-shift","Springfield Shift · Charger Tour","954dfd","Free demo"],
  ["g-farms","Hustle City Farms","92ea29","Day pass"],
  ["g-xray-mirror","Phone Bones","00e5ff","Day pass"],
  ["g-craps","Craps","ef2d22","Day pass"],
  ["g-solitaire","Solitaire","ffcc55","Day pass"],
  ["g-slots-classics","Casino Classics","ff9c15","Day pass"],
  ["g-slots-skyline","Midnight Skyline","ff57d4","Day pass"],
  ["g-slots-luxe","Poker Luxe","f4375b","Day pass"],
  ["g-play-midas","Play Midas","ffb92b","Day pass"],
  ["g-holdem","Hold'em","e52850","Day pass"],
  ["g-spades","Spades","5ed0ff","Day pass"]
];
const $ = selector => document.querySelector(selector);
const main=$('main'), outside=$('#outside'), floor=$('#floor'), exit=$('#exit');
const building=$('#building'), bank=$('#display'), front=$('#front');
const left=$('.door.west'), right=$('.door.east'), enter=$('#enter');
const rack=$('#rack'), choose=$('#choose'), sound=$('#sound'), latch=$('#latch');
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const portrait=matchMedia('(max-aspect-ratio: 9/10)');
const assets='assets/foyer/';
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
const wrap=i=>(i%games.length+games.length)%games.length;
let view={}, progress=0, running=0, inRoom=false, chosen=0;
const cabs=new Map();
const tokenArgs=new URLSearchParams();
for (const [key,value] of new URLSearchParams(location.search)) {
  if(key==='owner'||key==='pass') tokenArgs.set(key,value);
}
const destination='inside.html'+(tokenArgs.size?'?'+tokenArgs.toString():'');
$('#all').href=destination+'#gameGrid';
enter.href=destination;

for(const door of [left,right]) door.append($('#leaf').content.cloneNode(true));
const fronts=['brickBotBeef','hustleCityOps2','alienOps','goneIn62','cosmicBowling','miniGolf'];
const units=fronts.map((id,i)=>{
  const el=document.createElement('div');
  el.className='unit';el.style.setProperty('--stagger',(-1.3*i)+'s');
  el.style.zIndex=6-i;
  bank.append(el);
  return el;
});

function fit(el,x,y,w,h,horizon) {
  Object.assign(el.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'});
  el.style.setProperty('--horizon',horizon+'px');
}
function layout() {
  const w=main.clientWidth,h=main.clientHeight,vertical=portrait.matches;
  const bw=vertical?w:Math.min(2.18*h,Math.max(w,Math.min(h*1.55,w*1.42)));
  const bh=vertical?Math.min(h,w*2.15):Math.min(h,bw/1.38);
  const by=Math.max(0,(h-bh)*.42);
  const start=vertical?.3335:.3735, end=vertical?.739:.789;
  const horizon=vertical?.523:.596;
  const aperture=bh*(end-start), width=bw*(vertical?.991:.859);
  const y=by+start*bh, vp=bh*(horizon-start);
  const leaf=aperture*Math.min(vertical?.325:.477,width/aperture*.234);
  const room=Math.min(w,width)/2-leaf;
  view={w,h,aperture,width,leaf,vertical};
  fit(building,(w-bw)*.5,by,bw,bh,bh*horizon);
  fit(bank,(w-width)*.5,y,width,aperture,vp);
  fit(front,(w-width)*.5,y,width,aperture,vp);
  front.style.setProperty('--u',aperture/100+'px');
  front.style.setProperty('--leaf',leaf+'px');
  front.style.setProperty('--map',width+'px');
  const count= Math.max(1,Math.min(3,Math.round(room/(aperture*.44))));
  const gap=Math.min(room/count,aperture*.518);
  const modelWidth=Math.min(.486*aperture,gap*1.06);
  const height=Math.min(.861*aperture,modelWidth*2.18);
  bank.style.setProperty('--clear',leaf+'px');
  for(let i=0;i<units.length;i++){
    const el=units[i], row=i>>1, side=i%2?1:-1;
    el.hidden=row>=count;
    if(el.hidden) continue;
    if(!el.firstChild){
      for(const cls of ['mirror','model']){
        const image=new Image();
        image.alt=''; image.className=cls;image.src=assets+fronts[i]+'.webp?v=2';el.append(image);
      }
    }
    const size=height*(1-.029*row);
    const offset=leaf+gap*(row+.53);
    Object.assign(el.style,{height:size+'px',width:modelWidth+'px',left:(width/2+side*offset-modelWidth/2)+'px',bottom:(.024+row*.015)*aperture+'px'});
  }
  const actionY=Math.min(h-26,by+bh*(vertical?.838:.875));
  $('.action').style.top=actionY+'px';
  if(cabs.size&&inRoom)arrange();else syncClips();
  draw(progress);
}

// Rotate each rigid leaf around the outside jamb. Glass highlights travel across
// each surface while the camera approaches the threshold and passes the displays.
function draw(t) {
  progress=t;
  const swing=smooth((t-.024)/.537);
  const move=smooth((t-.164)/.806);
  const through=smooth((t-.56)/.42);
  const angle=99*swing;
  const {width,vertical}=view;
  left.style.transform='rotateY('+(-angle)+'deg)';
  right.style.transform='rotateY('+angle+'deg)';
  front.style.setProperty('--reflect',.32+.43*swing);
  front.style.setProperty('--shift',width*.58*swing+'px');
  front.style.setProperty('--shine',swing*100+'%');
  const zoom=1+move*((vertical?3.26:3.56)-1);
  const near=1+Math.min(.78,move)*(vertical?3.75:5.1);
  const middle=1+Math.min(.8,move)*(vertical?2.78:4.55);
  building.style.transform='scale('+zoom+')';
  front.style.transform='scale('+near+')';
  bank.style.transform='scale('+middle+')';
  front.style.opacity=1-smooth((t-.58)/.19);
  bank.style.opacity=1-smooth((t-.58)/.22);
  outside.style.opacity=1-smooth(t/.174);
  floor.style.opacity=through;
  rack.style.transform='scale('+(0.54+.46*through)+')';
  bank.style.visibility=front.style.visibility=t>=.82?'hidden':'visible';
}
function settle(inside,focus) {
  inRoom=inside;
  running=0;
  floor.hidden=!inside;outside.hidden=inside;
  floor.inert=!inside;outside.inert=inside;
  $('.brand').hidden=inside;exit.hidden=!inside;
  releaseWindows();
  if(inside)arrange();else syncClips();
  draw(inside?1:0);
  if(focus)(inside?choose:enter).focus({preventScroll:true});
}
function go(inside,animate=true){
  if(running)cancelAnimationFrame(running);
  running=0;
  const start=progress, target=inside?1:0;
  inRoom=inside;
  if(inside) {
    // Hold the last frame behind the doors as the camera passes the glass.
    for(const [i,c] of players)if(c.host===units[i]){
      c.video.pause();heldWindows.push(c.video);players.delete(i)
    }
    floor.hidden=false;
    arrange();
  }else outside.hidden=false;
  if(!animate||reduce.matches||target===start) { settle(inside,animate);return; }
  floor.inert=outside.inert=true;
  const duration=(inside?2160:1480)*Math.abs(target-start);
  let begin;
  function tick(now){
    if(begin===undefined)begin=now;
    const t=clamp((now-begin)/duration);
    draw(start+(target-start)*t);
    if(t<1)running=requestAnimationFrame(tick);
    else settle(inside,true);
  }
  running=requestAnimationFrame(tick);
}

let enabled=true;
try{enabled=localStorage.getItem('hcDoorAudio')!=='off'} catch{}
function showSound(){sound.setAttribute('aria-pressed',String(enabled));sound.title=enabled?'Mute door sound':'Enable door sound'}
showSound();
sound.onclick=()=>{
  enabled=!enabled;showSound();
  if(!enabled)latch.pause();
  try{localStorage.setItem('hcDoorAudio',enabled?'on':'off')}catch{}
};
function enterArcade(e){
  if(e&&(e.metaKey||e.ctrlKey||e.altKey||e.shiftKey))return;
  if(e)e.preventDefault();
  if(inRoom||running)return;
  // Tapping a cabinet through the display glass walks up to that game.
  if(e?.detail){
    const hit=units.findIndex(unit=>{
      if(unit.hidden)return false;
      const box=unit.getBoundingClientRect();
      return e.clientX>=box.left&&e.clientX<box.right&&e.clientY>=box.top&&e.clientY<box.bottom;
    });
    if(hit>=0)chosen=hit;
  }
  if(enabled&&!reduce.matches){latch.volume=.43;latch.currentTime=0;latch.play().catch(()=>{})}
  try{history.pushState({entry:true,game:chosen},'','#floor')}catch{}
  go(true);
}
enter.onclick=enterArcade;
function leave(){
  if(!inRoom)return;
  if(history.state?.entry)history.back();
  else{
    if(location.hash==='#floor')history.replaceState(null,'',location.pathname+location.search);
    go(false);
  }
}
exit.onclick=leave;
addEventListener('popstate',()=>{
  if(location.hash==='#floor')chosen=wrap(history.state?.game||0);
  go(location.hash==='#floor');
});

// The same three independent texture regions drive both the solid cabinet
// and the layered reduced GPU version. Only the current bank is fetched.
const stage=document.createElement('canvas');
stage.id='models';stage.setAttribute('aria-hidden','true');rack.append(stage);
let display, frameId=0, shift=0, motionStart=0, yaw=0, widthStep=0, spacing=0;
let size=0, visible=1;
const departing=new Map();
function flat(){display=null;rack.classList.remove('rendered');}
// Silent attract loops. Only the visible bank owns decoders. The still
// artwork stays in place until the first decoded frame has arrived.
const animation=$('#animation');
const players=new Map();
const heldWindows=[];
function releaseWindows(){
  for(const v of heldWindows){v.removeAttribute('src');v.load();v.remove()}
  heldWindows.length=0;
}
let autoplay=null, nextPaint=0;
try{
  const pref=localStorage.getItem('hcPreviews');
  if(pref)autoplay=pref==='play';
}catch{}
const enabledClips=()=>autoplay??(!reduce.matches&&!window.navigator?.connection?.saveData);
function showMotion(){
  const on=enabledClips();
  animation.title=on?'Pause previews':'Play previews';
  animation.setAttribute('aria-label',animation.title);
  animation.setAttribute('aria-pressed',String(on));
}
function stopLoop(i,player){
  players.delete(i);
  const v=player.video;
  v.onplaying=v.onerror=v.onloadeddata=null;
  v.pause();
  v.removeAttribute('src');v.load();v.remove();
}
function startLoop(i,host){
  const v=document.createElement('video');
  v.muted=v.defaultMuted=v.loop=v.playsInline=true;
  v.setAttribute('muted','');v.setAttribute('playsinline','');
  v.disablePictureInPicture=true;v.tabIndex=-1;
  v.setAttribute('aria-hidden','true');v.className='preview';
  const clip={video:v,host,ready:false};
  const ready=()=>{
    if(players.get(i)!==clip||v.readyState<2)return;
    clip.ready=true;v.classList.add('ready');
    if(inRoom){schedule();tickLoops()}
  };
  v.onplaying=ready;
  v.onloadeddata=()=>{if(!v.paused)ready()};
  v.onerror=()=>{
    clip.ready=false;v.classList.remove('ready');schedule();
  };
  players.set(i,clip);host.append(v);
  v.src=assets+'play/'+String(i+1).padStart(2,'0')+'.mp4';
  v.play()?.catch(()=>{});
}
function tickLoops(){
  if(nextPaint||!inRoom||!display||document.hidden)return;
  nextPaint=setTimeout(()=>{
    nextPaint=0;
    if(!inRoom||!display||document.hidden)return;
    for(const clip of players.values()){
      if(clip.ready&&!clip.video.paused){schedule();tickLoops();break}
    }
  },1000/15);
}
function syncClips(){
  const wanted=new Map();
  if(!enabledClips()||document.hidden||!inRoom)releaseWindows();
  if(enabledClips()&&!document.hidden){
    if(inRoom){
      // Request the selected cabinet first on slow connections.
      for(let step=0;step<=visible;step++)for(const j of step?[step,-step]:[0]){
        const i=wrap(chosen+j),cab=cabs.get(i);
        if(cab)wanted.set(i,cab.querySelector('.game'));
      }
    }else units.forEach((el,i)=>{if(!el.hidden)wanted.set(i,el)});
  }
  for(const [i,c] of players)if(wanted.get(i)!==c.host)stopLoop(i,c);
  for(const [i,el] of wanted)if(!players.has(i))startLoop(i,el);
  if(inRoom){schedule();if(players.size)tickLoops()}
}
function resumeClips(){
  if(document.hidden||!enabledClips())return;
  for(const {video} of players.values())if(video.paused&&!video.error)video.play()?.catch(()=>{});
}
animation.onclick=()=>{
  autoplay=!enabledClips();
  try{localStorage.setItem('hcPreviews',autoplay?'play':'pause')}catch{}
  showMotion();syncClips();
};
showMotion();
document.addEventListener('visibilitychange',syncClips);
document.addEventListener('pointerdown',resumeClips,{passive:true});
addEventListener('pagehide',()=>{releaseWindows();for(const [i,c] of players)stopLoop(i,c)});
addEventListener('pageshow',syncClips);
reduce.addEventListener('change',()=>{autoplay=null;showMotion();syncClips()});

stage.addEventListener('webglcontextlost',e=>{e.preventDefault();flat()});
stage.addEventListener('webglcontextrestored',()=>{display=undefined;if(inRoom)arrange()});
function art(i){return assets+'series/'+String(i+1).padStart(2,'0')+'.webp'}
function cabinet(i){
  const [id,title]=games[i],a=document.createElement('a');
  a.className='machine';a.href=destination+'#'+id;
  a.setAttribute('aria-label',title);a.draggable=false;
  const image=new Image();
  a.skin=image;
  image.onload=()=>schedule();
  image.src=art(i);
  a.style.setProperty('--print','url("'+image.src+'")');
  a.style.setProperty('--trim','#'+games[i][2]);
  for(const cls of ['label','game','decal','shell','shine']){
    const part=document.createElement('span');part.className=cls;a.append(part);
  }
  a.onclick=e=>{
    if(dragged&&e.detail){e.preventDefault();return}
    if(i!==chosen){e.preventDefault();select(i)}
  };
  rack.append(a);cabs.set(i,a);
  return a;
}
function schedule(){
  if(!frameId&&display&&!floor.hidden)frameId=requestAnimationFrame(project);
}
function project(now){
  frameId=0;
  if(!display||floor.hidden||!size)return;
  const t=reduce.matches?1:clamp((now-motionStart)/460);
  const slide=shift*Math.pow(1-t,3);
  const items=[];
  const width=stage.clientWidth,height=stage.clientHeight;
  if(t===1)departing.clear();
  for(let j=-visible-(t<1?Math.max(0,shift):0);j<=visible+(t<1?Math.max(0,-shift):0);j++){
    const i=wrap(chosen+j);
    const image=cabs.get(i)?.skin||departing.get(i);
    if(!image?.naturalWidth){
      if(j===0)rack.classList.remove('rendered');
      continue;
    }
    const pos=j+slide;
    const k=Math.abs(pos),s=Math.sign(pos);
    const f=Math.min(1,k);
    const x=spacing*pos*(1-.099*clamp(k-1));
    const scale=1/(1+.239*k);
    const angle=(.158+.185*yaw)*(1-f)-s*f*(.298+Math.atan(Math.abs(x)/4.8))+.07*slide;
    const rgb=games[i][2].match(/../g).map(v=>parseInt(v,16)/255);
    const clip=players.get(i);
    const movie=clip?.ready&&clip.video.readyState>=2?clip.video:null;
    items.push({image,movie,x,scale,yaw:angle,light:1-.235*f-.166*clamp(k-1),rgb});
  }
  if(cabs.get(chosen)?.skin.naturalWidth){
    try{
      const ok=display(items,width,height,size,0,yaw);
      rack.classList.toggle('rendered',ok);
    }catch(error){console.warn('Using layered cabinets',error);flat()}
  }
  if(t<1)schedule();
}
function arrange(){
  const [id,title,accent,access]=games[chosen];
  choose.href=destination+'#'+id;
  $('.selection h2').textContent=title;
  $('.selection').classList.toggle('long',title.length>20);
  $('.position').textContent='Cabinet '+String(chosen+1).padStart(2,'0')+' / '+games.length+'  ·  '+access;
  floor.style.setProperty('--lit','#'+accent);
  size=Math.min(rack.offsetHeight*.976,view.w*1.14);
  if(!size)return;
  if(display===undefined){
    try{display=window.makeArcadeRenderer?.(stage)||null}
    catch(error){console.warn('Using layered cabinets',error);flat()}
  }
  widthStep=Math.min(size*.63,Math.max(view.w*.236,size*.519));
  spacing=2*widthStep/size;
  visible=view.w/size>1.54?2:1;
  const alive=new Set();
  for(let j=-visible;j<=visible;j++){
    const i=wrap(chosen+j), side=Math.sign(j),level=Math.abs(j);
    const a=cabs.get(i)||cabinet(i);alive.add(i);
    const scale=[1,.818,.687][level];
    const x=widthStep*j*(level===2?.901:1);
    const on=j===0;
    a.tabIndex=on?0:-1;
    a.style.zIndex=5-level;
    a.style.height=size+'px';
    a.style.transform='translateX('+x+'px) scale('+scale+') rotateY('+(-side*(level===2?23:13))+'deg)';
    a.style.filter='brightness('+[1,.77,.60][level]+')';
  }
  for(const [i,a] of cabs) if(!alive.has(i)){a.remove();cabs.delete(i)}
  syncClips();
}
function select(i){
  const next=wrap(i),delta=wrap(next-chosen+13)-13;
  if(!delta)return;
  departing.clear();
  if(display&&!reduce.matches)for(const [index,a] of cabs)departing.set(index,a.skin);
  shift=delta;
  motionStart=performance.now();yaw=0;
  chosen=next;arrange();
  if(location.hash==='#floor')try{history.replaceState({...history.state,game:chosen},'')}catch{}
}
floor.addEventListener('pointermove',e=>{
  if(reduce.matches||running)return;
  if(e.pointerType!=='mouse'&&!pointer)return;
  const amount=pointer?(e.clientX-pointer.x)/Math.max(90,view.w*.28):2*e.clientX/view.w-1;
  yaw=Math.max(-1,Math.min(1,amount));
  schedule();
});
floor.addEventListener('pointerleave',()=>{yaw=0;schedule()});
$('.prev').onclick=()=>select(chosen-1);
$('.next').onclick=()=>select(chosen+1);
let pointer=null,dragged=false;
floor.addEventListener('pointerdown',e=>{
  dragged=false;
  if(e.isPrimary&&!e.target.closest('button,.selection'))pointer={x:e.clientX,y:e.clientY};
});
floor.addEventListener('pointerup',e=>{
  if(!pointer)return;
  const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y;
  pointer=null;yaw=0;schedule();
  if(Math.abs(dx)>36&&Math.abs(dx)>Math.abs(dy)){
    dragged=true;select(chosen-Math.sign(dx));
    setTimeout(()=>dragged=false,400);
  }
});
floor.addEventListener('pointercancel',()=>pointer=null);
document.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||e.defaultPrevented)return;
  if(inRoom&&e.key==='Escape'){leave();return}
  if(running)return;
  if(inRoom&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){
    e.preventDefault();select(chosen+(e.key==='ArrowLeft'?-1:1));
  }else if(!inRoom&&(e.key==='Enter'||e.key===' ')&&e.target===document.body){
    e.preventDefault();enterArcade();
  }
});
main.addEventListener('pointermove',e=>{
  if(inRoom||running||reduce.matches||e.pointerType!=='mouse')return;
  front.style.setProperty('--glint',(e.clientX/view.w-.5)*view.aperture*.18+'px');
});
if(location.hash==='#floor')inRoom=true;
layout();
new ResizeObserver(layout).observe(main);
portrait.addEventListener('change',layout);
if(location.hash==='#floor'){
  chosen=wrap(history.state?.game||0);go(true,false);
}
})();
