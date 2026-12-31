(() => {
'use strict';
// The arcade's own pages handle game access, purchases and free tests.
const games = [
  ["g-brick-bot-beef","Brick Bot Beef","../assets/arcade-cover-brick-bot-beef.webp","Free test"],
  ["g-hustle-city-ops-2","Hustle City Ops 2","../assets/arcade-cover-hustle-city-ops-2.webp","Day pass"],
  ["g-hustle-city-alien-ops","Alien Ops","../assets/arcade-cover-hustle-city-alien-ops.webp","Free test"],
  ["g-gone-in-62-seconds","Gone in 62 Seconds","../assets/arcade-cover-gone-in-62-seconds.webp","Free demo"],
  ["g-cosmic-bowling","Cosmic Bowling","../assets/arcade-cover-cosmic-bowling.webp","Day pass"],
  ["g-mini-golf","Mini Golf","assets/mini-golf-cover.webp","Day pass"],
  ["g-hc3","Hustle City 3","../assets/arcade-cover-hustle-city-3.webp","Day pass"],
  ["g-hustle-city-ops","Hustle City Ops","../assets/arcade-cover-hustle-city-ops.webp","Day pass"],
  ["g-war-game","Politician Hunter","assets/war-game-cover.jpg","Day pass"],
  ["hoverboard","Hoverboard","../assets/hoverboard-cover.jpg","Day pass"],
  ["g-drag-racing","Drag Racing","assets/drag-charger-cover.webp","Day pass"],
  ["g-skyline-rush","Skyline Rush","assets/coaster-skyline-rush.jpg","Day pass"],
  ["g-hc-coaster","HC Coaster","assets/coaster-carlo-v2.jpg","Day pass"],
  ["g-skyrail","Skyrail","assets/coaster-skyrail.jpg","Day pass"],
  ["g-hc1","Hustle City","../assets/hc1-cover.webp","Day pass"],
  ["g-hc2","Hustle City 2","../assets/hc2-cover.webp","Day pass"],
  ["g-springfield-shift","Charger Tour","../assets/arcade-cover-springfield-shift.webp","Free demo"],
  ["g-farms","Farms","../assets/arcade-cover-hustle-city-farms.webp","Day pass"],
  ["g-xray-mirror","Phone Bones","assets/xray-mirror-cover.webp","Day pass"],
  ["g-craps","Craps","../assets/arcade-cover-hustle-city-craps.webp","Day pass"],
  ["g-solitaire","Solitaire","assets/solitaire-grownup-cover.jpg","Day pass"],
  ["g-slots-classics","Casino Classics","assets/slots-classics-grownup-cover.webp","Day pass"],
  ["g-slots-skyline","Midnight Skyline","assets/slots-skyline-grownup-cover.webp","Day pass"],
  ["g-slots-luxe","Poker Luxe","assets/slots-luxe-grownup-cover.webp","Day pass"],
  ["g-play-midas","Play Midas","../assets/play-midas-cover.png","Day pass"],
  ["g-holdem","Hold'em","../assets/arcade-cover-hustle-city-holdem.webp","Day pass"],
  ["g-spades","Spades","../assets/arcade-cover-hustle-city-spades.webp","Day pass"]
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
        image.alt=''; image.className=cls;image.src=assets+fronts[i]+'.webp';el.append(image);
      }
    }
    const size=height*(1-.029*row);
    const offset=leaf+gap*(row+.53);
    Object.assign(el.style,{height:size+'px',width:modelWidth+'px',left:(width/2+side*offset-modelWidth/2)+'px',bottom:(.024+row*.015)*aperture+'px'});
  }
  const actionY=Math.min(h-26,by+bh*(vertical?.838:.875));
  $('.action').style.top=actionY+'px';
  if(cabs.size) arrange();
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

function cabinet(i){
  const [id,title,cover]=games[i],a=document.createElement('a');
  a.className='machine';a.href=destination+'#'+id;
  a.setAttribute('aria-label',title);a.draggable=false;
  const label=document.createElement('span');label.className='label';label.textContent=title;a.append(label);
  for(const cls of ['game','decal','shell']){
    const image=new Image();image.className=cls;image.alt='';image.draggable=false;
    image.src=cls==='shell'?assets+'blank.webp':cover;a.append(image);
  }
  const sheen=document.createElement('i');sheen.className='shine';a.append(sheen);
  a.onclick=e=>{if(dragged){e.preventDefault();return}if(i!==chosen){e.preventDefault();select(i)}};
  rack.append(a);cabs.set(i,a);
  return a;
}
function arrange(){
  const [id,title,,access]=games[chosen];
  choose.href=destination+'#'+id;
  $('.selection h2').textContent=title;
  $('.position').textContent='Cabinet '+String(chosen+1).padStart(2,'0')+' / '+games.length+'  ·  '+access;
  const h=Math.min(rack.offsetHeight*.98,view.w*1.04);
  if(!h)return;
  const distance=Math.min(h*.58,Math.max(view.w*.237,h*.44));
  const count=view.w/h>1.6?2:1;
  const alive=new Set();
  for(let j=-count;j<=count;j++){
    const i=wrap(chosen+j), side=Math.sign(j),level=Math.abs(j);
    const a=cabs.get(i)||cabinet(i);alive.add(i);
    const scale=[1,.824,.685][level];
    const x=distance*j*(level===2?.895:1);
    const on=j===0;
    a.tabIndex=on?0:-1;
    a.style.zIndex=5-level;
    a.style.opacity=1;
    a.querySelector('.label').style.fontSize=h*(games[i][1].length>15?.041:games[i][1].length>9?.048:.057)+'px';
    a.style.transform='translateX('+x+'px) scale('+scale+') rotateY('+(-side*(level===2?26:17))+'deg)';
    a.style.filter='brightness('+[1,.75,.53][level]+')';
  }
  for(const [i,a] of cabs) if(!alive.has(i)){a.remove();cabs.delete(i)}
}
function select(i){
  chosen=wrap(i);arrange();
  if(location.hash==='#floor')try{history.replaceState({...history.state,game:chosen},'')}catch{}
}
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
  pointer=null;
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
  chosen=wrap(history.state?.game||0);go(true,false);
}
})();
