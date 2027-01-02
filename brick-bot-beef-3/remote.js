/* Brick Bot Beef 3: two phones, one shared screen. This page runs the whole
   fight. Each phone that joins sends its sticks straight here over WebRTC and
   plays as a virtual gamepad. A phone can also ask to see the shared screen. */
(function(host){
'use strict';
const $=id=>document.getElementById(id),seats=[null,null],LETTERS='ABCDEFGHJKLMNPQRTUVWXY346789';
let beat=0,peer=null,code='',hooks=null,box=null,tick=0,frameAt=0,cv=null,cx=null,stream=null,status='',relay=null;
const here=/(^|\.)digitaldollarstore\.org$|^localhost$|^127\.0\.0\.1$/.test(location.hostname);
const home=()=>here?new URL('phone.html',location.href).href.split('#')[0]:'https://digitaldollarstore.org/brick-bot-beef-3/phone.html';
const opts=()=>{const m=/[?&]peer=(127\.0\.0\.1|localhost):(\d+)/.exec(location.search);return m?{host:m[1],port:+m[2],path:'/'}:{}};
const load=src=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>no(Error(src));document.head.append(s)});
const coarse=()=>matchMedia('(pointer:coarse)').matches&&Math.min(screen.width,screen.height)<700;
const send=(i,m)=>{const s=seats[i];if(s?.conn.open)try{s.conn.send(m)}catch{}};
function pad(s){
 const old=performance.now()-s.at>(s.conn.relay?1600:700);
 return{remote:true,axes:old?[0,0,0,0]:s.axes,buttons:Array.from({length:17},(_,n)=>({pressed:!old&&!!(s.mask>>n&1)})),vibrationActuator:null}
}
function draw(){
 if(!box||box.hidden)return;
 const url=home()+'#'+code;
 if(code&&box.dataset.code!==code&&host.qrcode){
  box.dataset.code=code;const q=host.qrcode(0,'M');q.addData(url);q.make();
  const n=q.getModuleCount();let d='';for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(q.isDark(y,x))d+='M'+x+' '+y+'h1v1h-1z';
  box.querySelector('.qr').innerHTML='<svg viewBox="-2 -2 '+(n+4)+' '+(n+4)+'" shape-rendering="crispEdges"><rect x="-2" y="-2" width="'+(n+4)+'" height="'+(n+4)+'" style="fill:#fff;stroke:none"/><path d="'+d+'" style="fill:#060a19;stroke:none"/></svg>'
 }
 box.querySelector('.code').textContent=code||'····';
 box.querySelector('.say').textContent=status;
 box.querySelectorAll('.seat').forEach((el,i)=>{el.classList.toggle('on',!!seats[i]);el.querySelector('span').textContent=seats[i]?'Phone connected':coarse()&&i===0?'You, on this phone':seats[1-i]?'Keyboard, gamepad or scan':'Waiting'});
 const go=box.querySelector('.go');go.disabled=!seats[0]&&!seats[1]
}
function build(){
 box=document.createElement('div');box.id='remote';box.hidden=true;
 box.innerHTML='<div class="card"><button class="x" aria-label="Close">×</button><h2>2 phones, 1 screen</h2><div class="body"><div class="qr"></div><div class="side"><p>'+(coarse()?'You play on this phone. Have the other player scan this with their camera, or open':'Scan this with each phone\'s camera, or open')+' <b>digitaldollarstore.org/brick-bot-beef-3/phone.html</b> and type:</p><div class="code">····</div><div class="seats"><div class="seat"><b>P1</b><span>Waiting</span></div><div class="seat"><b>P2</b><span>Waiting</span></div></div><div class="say"></div><button class="go" disabled>Fight!</button></div></div></div>';
 $('game').append(box);
 box.addEventListener('click',e=>{e.stopPropagation();if(e.target===box||e.target.closest('.x'))box.hidden=true;else if(e.target.closest('.go')){box.hidden=true;hooks.start()}});
 for(const k of['pointerdown','pointerup','pointermove'])box.addEventListener(k,e=>e.stopPropagation())
}
async function open(){
 if(!box)build();box.hidden=false;draw();if(peer&&!peer.destroyed)return;
 status='Opening the room…';draw();
 try{if(!host.Peer)await load('peer.js?v=1');if(!host.qrcode)await load('qr.js?v=1');if(!host.Relay)await load('relay.js?v=1')}catch{status='Could not load. Check the connection and try again.';draw();return}
 room(0)
}
function room(tries){
 const c=Array.from({length:4},()=>LETTERS[Math.random()*LETTERS.length|0]).join('');
 const p=peer=new host.Peer('hustlecity-bbb3-'+c.toLowerCase(),{debug:0,...opts()});
 p.on('open',()=>{if(code===c)return;code=c;status='';relay?.close();relay=host.Relay.host(c,join);draw()});
 p.on('connection',join);
 p.on('disconnected',()=>{if(!p.destroyed)setTimeout(()=>{try{p.reconnect()}catch{}},1500)});
 p.on('error',e=>{
  if(e.type==='unavailable-id'&&tries<5){p.destroy();room(tries+1);return}
  if(!code){status=e.type==='browser-incompatible'?'This browser can\'t host phones.':'No connection to the room service. Check the internet and try again.';p.destroy();peer=null;draw()}
 })
}
function join(conn){
 conn.on('open',()=>{
  // On a TV or laptop the first phone is player 1. If this screen is itself a
  // phone, whoever holds it is player 1 and the first guest is player 2.
  const order=coarse()?[1,0]:[0,1],i=order.find(n=>!seats[n]);
  if(i===undefined){conn.send({t:'full'});setTimeout(()=>conn.close(),400);return}
  const s=seats[i]={conn,axes:[0,0,0,0],mask:0,at:performance.now(),seen:performance.now(),video:null};
  conn.send({t:'hi',side:i,tv:!coarse(),relay:!!conn.relay});hooks.mode();changed();
  conn.on('data',m=>{
   const n=seats.indexOf(s);if(n<0)return;s.seen=performance.now();
   if(Array.isArray(m)&&m.length===5&&m.every(Number.isFinite)){s.axes=m.slice(0,4).map(v=>Math.max(-1,Math.min(1,v)));s.mask=m[4]|0;s.at=performance.now();return}
   if(!m||typeof m!=='object')return;
   if(m.t==='pick')hooks.pick(n,m.d<0?-1:1);
   else if(m.t==='arena')hooks.pick(2,m.d<0?-1:1);
   else if(m.t==='start'){box.hidden=true;hooks.start()}
   else if(m.t==='pause')hooks.pause();
   else if(m.t==='swap')swap();
   else if(m.t==='video')video(s,!!m.on)
  })
 });
 conn.on('close',()=>drop(conn));conn.on('error',()=>drop(conn))
}
function changed(){seats.forEach((s,i)=>{if(s)send(i,{t:'seat',side:i})});hooks.controls();draw()}
function swap(){seats.reverse();changed()}
function drop(conn){
 const i=seats.findIndex(s=>s?.conn===conn);if(i<0)return;
 try{seats[i].video?.close()}catch{}
 seats[i]=null;status='Player '+(i+1)+'\'s phone left. Scan again to get back in.';changed();hooks.left(i)
}
function video(s,on){
 if(!on){try{s.video?.close()}catch{}s.video=null;return}
 if(s.conn.relay||s.video||!HTMLCanvasElement.prototype.captureStream)return;
 if(!cv){cv=document.createElement('canvas');cx=cv.getContext('2d',{alpha:false});cv.width=854;cv.height=480;stream=cv.captureStream(30)}
 frameAt=0;paint();s.video=peer.call(s.conn.peer,stream);s.video?.on('close',()=>{s.video=null})
}
// Copy the finished picture, brick for brick, into the shared-screen stream.
function paint(){
 if(!cv||!seats.some(s=>s?.video)&&frameAt)return;
 const now=performance.now();if(now-frameAt<30)return;frameAt=now;
 const a=$('world'),b=$('effects');if(!a?.width)return;
 const h=Math.round(854*a.height/a.width/2)*2;
 if(a.width>=a.height?cv.height!==h:cv.height!==854){if(a.width>=a.height){cv.width=854;cv.height=h}else{cv.width=Math.round(854*a.width/a.height/2)*2;cv.height=854}}
 cx.drawImage(a,0,0,cv.width,cv.height);if(b?.width)cx.drawImage(b,0,0,cv.width,cv.height)
}
host.Remote={
 open,paint,
 seat:i=>!!seats[i],any:()=>!!(seats[0]||seats[1]),
 init(h){hooks=h;$('phones')?.addEventListener('click',e=>{e.stopPropagation();open()})},
 merge(list){
  if(!seats[0]&&!seats[1])return list;
  const real=list.slice();return[0,1].map(i=>seats[i]?pad(seats[i]):real.shift()||null)
 },
 buzz(i,p){if(seats[i])send(i,{t:'buzz',p})},
 // A light status line for each phone, eight times a second.
 tick(state,duel,names){
  const now=performance.now();if(now-tick<125||!seats[0]&&!seats[1])return;tick=now;
  const row=b=>({n:names(b.id)[0],c:names(b.id)[2],s:names(b.id)[3],hp:b.hp,m:b.maxHP||150,e:Math.round(b.energy||0),tiny:!!host.Duel.isTiny(b)});
  beat++;seats.forEach((s,i)=>{if(!s||s.conn.relay&&beat%2)return;
   if(now-s.seen>12000){drop(s.conn);return}
   send(i,{t:'s',st:state,you:row(duel.bots[i]),foe:row(duel.bots[1-i]),busy:!!duel.combo,won:duel.winner})})
 }
};
})(window);
