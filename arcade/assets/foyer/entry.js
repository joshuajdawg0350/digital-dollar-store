(() => {
'use strict';
// The arcade's own pages handle game access, purchases and free tests.
// Link, name, trim, access, permanent art ID, optional shop-window render.
const games = [
  ["g-hustle-city-alien-ops","Alien Ops","9dfc29","Free test","03","alienOps"],
  ["g-hustle-city-ops-2","Hustle City Ops 2","129cff","Day pass","02","hustleCityOps2"],
  ["g-brick-bot-beef","Brick Bot Beef","fb3a18","Free test","01","brickBotBeef"],
  ["g-brick-bot-beef-2","Brick Bot Beef 2","ff9c0a","Free test","28"],
  ["g-gone-in-62-seconds","Hustle City Heist","ffc334","Free demo","04","goneIn62"],
  ["g-cosmic-bowling","Cosmic Bowling","f738ff","Day pass","05","cosmicBowling"],
  ["g-mini-golf","Mini Golf","85ed1b","Day pass","06","miniGolf"],
  ["g-hc3","Hustle City 3","ff9d1a","Day pass","07"],
  ["g-hustle-city-ops","Hustle City Ops","ea2942","Day pass","08"],
  ["g-war-game","Politician Hunter: All-Out War","ff7209","Day pass","09"],
  ["hoverboard","Hoverboard","05ddf9","Day pass","10"],
  ["g-drag-racing","Drag Racing","ff3112","Day pass","11"],
  ["g-skyline-rush","Skyline Rush","ff9f17","Day pass","12"],
  ["g-hc-coaster","Hustle City Coaster","24a7fc","Day pass","13"],
  ["g-skyrail","Skyrail Beyond the Moon","aa67ff","Day pass","14"],
  ["g-springfield-shift","Springfield Shift · Charger Tour","954dfd","Free demo","17"],
  ["g-farms","Hustle City Farms","92ea29","Day pass","18"],
  ["g-xray-mirror","Phone Bones","00e5ff","Day pass","19"],
  ["g-craps","Craps","ef2d22","Day pass","20"],
  ["g-solitaire","Solitaire","ffcc55","Day pass","21"],
  ["g-slots-classics","Casino Classics","ff9c15","Day pass","22"],
  ["g-slots-skyline","Midnight Skyline","ff57d4","Day pass","23"],
  ["g-slots-luxe","Poker Luxe","f4375b","Day pass","24"],
  ["g-play-midas","Play Midas","ffb92b","Day pass","25"],
  ["g-holdem","Hold'em","e52850","Day pass","26"],
  ["g-spades","Spades","5ed0ff","Day pass","27"]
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
const fronts=games.filter(g=>g[5]).map(g=>g[5]);
const units=fronts.map((id,i)=>{
  const el=document.createElement('div');
  el.className='unit';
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
        image.alt=''; image.className=cls;image.src=assets+'stills/'+fronts[i]+'.webp';el.append(image);
      }
    }
    const size=height*(1-.029*row);
    const offset=leaf+gap*(row+.53);
    Object.assign(el.style,{height:size+'px',width:modelWidth+'px',left:(width/2+side*offset-modelWidth/2)+'px',bottom:(.024+row*.015)*aperture+'px'});
  }
  const actionY=Math.min(h-26,by+bh*(vertical?.838:.875));
  $('.action').style.top=actionY+'px';
  if(inRoom&&cabs.size)arrange();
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
  if(inside) arrange();
  draw(inside?1:0);
  if(focus)(inside?choose:enter).focus({preventScroll:true});
}
function go(inside,animate=true){
  if(running)cancelAnimationFrame(running);
  running=0;
  const start=progress, target=inside?1:0;
  inRoom=inside;
  if(inside) {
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
  chosen=0;shift=0;yaw=0;departing.clear();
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
  try{history.pushState({entry:true,gameId:games[chosen][0]},'','#floor')}catch{}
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
function restoredGame(){
  return Math.max(0,games.findIndex(g=>g[0]===history.state?.gameId));
}
addEventListener('popstate',()=>{
  if(location.hash==='#floor')chosen=restoredGame();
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
stage.addEventListener('webglcontextlost',e=>{e.preventDefault();flat()});
stage.addEventListener('webglcontextrestored',()=>{display=undefined;if(inRoom)arrange()});
// The marquee, screen still and lower vinyl share a single decoded image.
const painted=new WeakSet();
function ready(image){
  return painted.has(image)&&image.complete&&image.naturalWidth>0&&image.naturalHeight>0;
}
function art(i){return assets+'stills/'+games[i][4]+'.webp'}
function cabinet(i){
  const [id,title]=games[i],a=document.createElement('a');
  a.className='machine';a.href=destination+'#'+id;
  a.setAttribute('aria-label',title);a.draggable=false;
  const image=new Image();
  a.skin=image;
  image.fetchPriority=i===chosen?'high':'auto';
  let attempt=0;
  image.onerror=()=>{
    // Retry a failed transfer once, then use the original, complete print.
    if(attempt===0)image.src=art(i)+'?retry=1';
    else if(attempt===1)image.src=assets+'series/'+games[i][4]+'.webp';
    attempt++;
  };
  image.onload=()=>{
    if(!image.complete||image.naturalWidth!==512||image.naturalHeight!==1024){image.onerror();return}
    painted.add(image);
    a.style.setProperty('--print','url("'+image.src+'")');
    a.classList.add('painted');
    schedule();
  };
  image.src=art(i);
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
    if(!ready(image)){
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
    items.push({image,x,scale,yaw:angle,light:1-.235*f-.166*clamp(k-1),rgb});
  }
  if(ready(cabs.get(chosen)?.skin)){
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
  if(!cabs.has(chosen))cabinet(chosen);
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
  schedule();
}
function select(i){
  const next=wrap(i),half=Math.floor(games.length/2),delta=wrap(next-chosen+half)-half;
  if(!delta)return;
  departing.clear();
  if(display&&!reduce.matches)for(const [index,a] of cabs)departing.set(index,a.skin);
  shift=delta;
  motionStart=performance.now();yaw=0;
  chosen=next;arrange();
  if(location.hash==='#floor')try{history.replaceState({...history.state,gameId:games[chosen][0]},'')}catch{}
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
layout();
new ResizeObserver(layout).observe(main);
portrait.addEventListener('change',layout);
if(location.hash==='#floor'){
  chosen=restoredGame();go(true,false);
}
})();
