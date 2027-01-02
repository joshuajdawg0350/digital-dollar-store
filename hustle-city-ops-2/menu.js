'use strict';
// Menus for both games: operators, missions, RED OPS sides, loadout with the real weapon models, settings, guide, results, saved progress.
const $=id=>document.getElementById(id);
const icons={
 network:'M2 8q10-9 20 0M5 12q7-6 14 0M8 16q4-4 8 0M12 20h.01',
 flag:'M5 22V3c5-4 9 4 15 0v12c-6 4-10-4-15 0',
 pin:'M20 10c0 5-8 12-8 12s-8-7-8-12a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 help:'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3q-1 .3-1 2M12 17h.01',
 sound:'M11 3 5.7 8H2v8h3.7L11 21ZM15 8q4 4 0 8M18 4q8 8 0 16',
 silent:'M11 3 5.7 8H2v8h3.7L11 21ZM16 9l6 6m0-6-6 6',
 full:'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6',
 settings:'M9.6 2h4.8l.7 2.5 2 .99 2.6-.5 2.2 3.8-1.9 2v2.4l1.9 2-2.2 3.8-2.6-.5-2 1-.7 2.5H9.6l-.7-2.5-2-1-2.6.5-2.2-3.8 1.9-2v-2.4l-1.9-2 2.2-3.8 2.6.5 2-1ZM15.5 12a3.5 3.5 0 1 0-7 0 3.5 3.5 0 1 0 7 0',
 deploy:'M3 9V4h5M16 4h5v5M3 15v5h5M16 20h5v-5M6 12h12m-6-6v12M16 12a4 4 0 1 0-8 0 4 4 0 1 0 8 0',
 check:'M4 12l5 5L20 6',close:'M5 5l14 14M5 19 19 5',pause:'M8 5v14M16 5v14',
 s0:'M12 12 21 3M14 2a10 10 0 1 0 8 9M12 6a6 6 0 1 0 6 6M12 12h.1',
 s1:'M14 2 4 14h7l-1 8 10-12h-7z',s2:'M12 2 3 6v5q0 7 9 11 9-4 9-11V6zM12 7v9m-4-5h8',
 s3:'M3 3l18 18M4.5 7Q3 8 1 12q9 12 18 5M8 5Q17 2 23 12l-2 3M9 9a4 4 0 0 0 6 6',
 people:'M14 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M2 21v-2q0-4 5-4h6q5 0 5 4v2M17 4q6 4 0 8M20 15q3 1 3 5',
 tune:'M3 7h4m5 0h9M3 17h9m5 0h4M12 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M17 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
 gear:'M2 8h20v12H2zM8 8V5h8v3M2 12h20M7 11v3m10-3v3',edit:'M3 21l5-1 13-13-4-4L4 16zM14 6l4 4',
 run:'M14 4a1.5 1.5 0 1 0 0-.01M6 12l2-4 5 1 3 4 4-2M13 9l-3 6-6 1M10 15l6 1-1 6',jump:'M10 5a1.5 1.5 0 1 0 0-.01M6 15l2-6 6 1 4-7M11 10l-1 6-5 5M10 16l7-2 2 4',
 crouch:'M16 5a1.5 1.5 0 1 0 0-.01M19 12l-6-1-2-3-5 7 9 1v5h3M6 15l5 5H3',
 fire:'M5 16 16 5l5-1-1 5-11 11zM3 18l4 4M6 13l6 6M16 5l4 4M3 10l5-5M15 21l6-6',
 reload:'M20 8A9 9 0 1 0 21 14M20 3v6h-6M10 9h4v8h-4z',
 frag:'M8 7h8l3 5v5l-3 5H8l-3-5v-5ZM9 7V3h7l5 5M5 12h14M5 17h14M12 7v15',
 smoke:'M4 20l4-10 9 3-4 10ZM7 14l8 3M10 8q-4-6 1-6t4 4q7-5 6 2-1 2-4 1',
 melee:'M3 21l6-6M5 12l7 7M7 14 17 4l5-2-2 7-9 8',
 install:'M7 2h10v20H7zM12 6v8M9 11l3 3 3-3M10 18h4'
};
const ico=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[k]+'"/></svg>';
document.querySelectorAll('[data-icon]').forEach(e=>e.innerHTML=ico(e.dataset.icon));
const {actors,arms}=Ops,M=City.MISSIONS;
const config={music:36,order:[0,1,2,3,4],count:1,goal:3,diff:0,side:'free',mate:1,tough:1,level:0,open:0,best:[],online:'city',noinstall:false,gear:actors.map(a=>[a.weapon,7]),sens:100,alpha:82,size:100,sound:true,space:true,volume:90,assist:true,autoFire:false,fireAsk:1,mouseFire:false,lockOn:true,floating:true,adsSpeed:90,blur:!matchMedia('(prefers-reduced-motion:reduce)').matches,quality:'Auto',flip:false,vibe:true,slowKill:false,device:'Auto',soft:matchMedia('(prefers-reduced-motion:reduce)').matches,v:3};
const bindings=['WASD','Arrows','IJKL','Numpad'],PLACES=['West Grid','Skyline','Foundry','East Link','Med Bay'],TOUGH=['Easy','Normal','Hard'],BOTS=['Rookie','Veteran','Elite'],SIDES={free:'Every man for himself',duo:'Two against two',crew:'All four together'};
let menuPage='',menuOwner=0,menuSlot=0,wayBack=null,lastResult=null;
// Split screen is a decision for this session, never a saved default.
function storePrefs(){try{const {count,...prefs}=config;localStorage.setItem('hustle2.v1',JSON.stringify(prefs))}catch{}}
try{ // progress and settings; from the first game only the settings and the gear carry over
 const own=JSON.parse(localStorage.getItem('hustle2.v1')),old=null,c=own||old;
 if(c&&Array.isArray(c.order)&&(c.order.length===4||c.order.length===5)&&c.gear?.length>=4){if(old){if(!c.v)c.quality='Auto';c.v=3}for(const k in config)if(k!=='count'&&c[k]!==undefined)config[k]=c[k]}
 if(!c?.fireAsk)config.autoFire=false; // you pull the trigger yourself unless you ask for auto
 if(Array.isArray(config.order)&&config.order.length===4)config.order=[...config.order,4]; // saved before Chris came
 if(!Array.isArray(config.order)||config.order.length!==5||new Set(config.order).size!==5||!config.order.every(i=>Number.isInteger(i)&&actors[i]))config.order=[0,1,2,3,4];
 if(!Array.isArray(config.gear))config.gear=[];
 config.gear=actors.map((a,i)=>{const g=config.gear[i];return Array.isArray(g)&&g.length===2&&g[0]!==g[1]&&g.every(k=>Number.isInteger(k)&&arms[k])?g:[a.weapon,7]});
 for(const [k,lo,hi,def] of [['tough',0,2,1],['diff',0,2,0],['adsSpeed',35,150,90],['sens',25,200,100],['size',78,118,100],['alpha',40,100,82],['music',0,100,36]])config[k]=Number.isInteger(config[k])?Ops.clamp(config[k],lo,hi):def;
 if(!['Auto','Phone','Xbox One','Computer'].includes(config.device))config.device='Auto';
 if(!['Auto','Battery','High','Ultra'].includes(config.quality))config.quality='Auto';
 if(!Array.isArray(config.best))config.best=[];config.open=Ops.clamp(config.open|0,0,M.length);config.level=Ops.clamp(config.level|0,0,M.length-1);if(!SIDES[config.side])config.side='free'
}catch{}
// ------------------------------------------------------------------ progress through the campaign
const LOCK={4:1,5:2,8:4,6:5,9:6}; // weapon: how many missions have to be done before the boys may carry it in the campaign
const ready_=(w,who)=>w===actors[who]?.weapon||!(LOCK[w]>config.open),reached=n=>n<=config.open||!!config.best[n];
function kit(i,gear=config.gear[i]){let[a,b]=gear;if(!ready_(a,i))a=actors[i].weapon;if(!ready_(b,i))b=7;if(a===b)b=a===7?actors[i].weapon:7;return[a,b]}
// The squad is the first four in the list, the fifth sits out. Everybody keeps his own place; Chris takes the one that is free.
const cast=()=>[0,1,2,3].map(k=>k===config.order[4]?4:k),slotOf=a=>a===4?config.order[4]:a,squad=()=>config.order.slice(0,4);
const face=i=>i===4?'background:url(art/chris2.webp) 50% 40%/100%':`background-position:${(i%2)*100}% ${i>1?100:0}%`;
const minSec=t=>{t=Math.round(t);return(t/60|0)+':'+String(t%60).padStart(2,'0')};
const rate=c=>c.downs===0&&c.total<=c.m.rank[0]?3:c.downs<3&&c.total<=c.m.rank[1]?2:1;
function save(c){ // the mission is done
 const n=c.n,was=config.best[n],stars=rate(c),t=Math.round(c.total),first=!was,gun=Object.keys(LOCK).find(w=>LOCK[w]===n+1&&config.open<n+1);
 config.best[n]={t:was?Math.min(was.t,t):t,stars:was?Math.max(was.stars,stars):stars};for(let i=0;i<M.length;i++)config.best[i]??=null;
 if(n<=config.open)config.open=Math.max(config.open,n+1);config.level=Math.min(n+1,M.length-1);storePrefs();
 return{stars,t,first,record:was&&t<was.t,gun:gun&&n<config.open?arms[gun]:null}
}
const star='<svg viewBox="0 0 24 24"><path d="M12 2.4 15 9l7 .8-5.2 4.8 1.5 7L12 18l-6.3 3.6 1.5-7L2 9.8 9 9z"/></svg>',starRow=n=>'<i class="stars" aria-label="'+n+' of 3 stars">'+[1,2,3].map(k=>'<u'+(k<=n?' class="on"':'')+'>'+star+'</u>').join('')+'</i>';
// ------------------------------------------------------------------ home
function drawCards(){
 const sel=config.order[0],op=actors[sel];
 $('cards').innerHTML=actors.map((a,i)=>{
  const s=config.order.indexOf(i);
  return `<button class="card ${s===0?'active':''}" style="--op:${a.color}" aria-pressed="${s===0}" data-action="choose" data-n="${i}" aria-label="${a.name}, ${a.role}, ${a.skill}"><i class="portrait" aria-hidden="true" style="${face(i)}"></i><b>${a.name}</b><small>${PLACES[i]}</small>${config.count>1&&s<config.count?'<em>P'+(s+1)+'</em>':''}</button>`
 }).join('');
 $('ability').style.setProperty('--op',op.color);
 $('ability').innerHTML=`<h1>${op.name}</h1><b>${op.role}, ${op.skill.toLowerCase()}</b><p>${op.desc}</p>`;
 $('mission').innerHTML=ico('pin')+'<span><small>Mission '+(config.level+1)+' of '+M.length+(config.count>1?', '+config.count+' players':'')+'</small><b>'+M[config.level].name+'</b></span>';
 $('gear').innerHTML=ico('gear')+'<span><small>Loadout</small><b>'+arms[config.gear[sel][0]].name+'</b></span>';
 const s=document.querySelector('[data-action=mute]');s.innerHTML=ico(config.sound?'sound':'silent');s.setAttribute('aria-label',config.sound?'Mute sound':'Turn sound on');
 drawInstall();Sound.mute(!config.sound);Sound.volume(config.volume/100);Sound.music(config.music/100);Sound.space(config.space!==false);FX.dim=config.soft?.35:1;storePrefs();
}
function show(page,title,html,cls=''){
 const same=menuPage===page,keep=same?$('sheet').scrollTop:0;menuPage=page;document.body.classList.add('sheet');$('modal').hidden=false;const el=$('sheet');el.className=cls===true?'wide':cls;if(same)el.style.animation='none';else el.style.animation='';
 el.setAttribute('aria-label',title);el.innerHTML=`<div class="top"><h2>${title}</h2>${page==='result'?'':'<button aria-label="Close" class="close" data-action="close">'+ico('close')+'</button>'}</div>`+html;
 el.scrollTop=keep;if(page!=='armory')Stage.crew()
}
// ------------------------------------------------------------------ on the home screen like any other app
let offer=null; // Android and desktop browsers hand over their own install question
const installed=()=>navigator.standalone===true||['standalone','fullscreen','minimal-ui'].some(m=>matchMedia('(display-mode:'+m+')').matches)&&!document.fullscreenElement,canInstall=()=>!window.PACK&&location.protocol.startsWith('http')&&!installed();
function drawInstall(){$('install').hidden=!(canInstall()&&!config.noinstall&&(offer||touchDevice()))}
addEventListener('beforeinstallprompt',e=>{e.preventDefault();offer=e;drawInstall()});addEventListener('appinstalled',()=>{offer=null;config.noinstall=true;storePrefs();drawInstall();if(menuPage==='install')hide()});
async function install(){
 if(offer){const o=offer;offer=null;o.prompt();const r=await o.userChoice.catch(()=>null);if(r?.outcome==='accepted'){config.noinstall=true;storePrefs()}drawInstall();return}
 const apple=/iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1;
 show('install','Put it on your home screen','<p>Then Hustle City Ops 2 opens like any other app, full screen, with its own icon.</p><ol class="steps">'+(apple?'<li>Open this link in <b>Safari</b>.</li><li>Open the <b>Share</b> menu, the square with the arrow pointing up. If you don’t see it, tap the three dots first.</li><li>Pick <b>Add to Home Screen</b>, then <b>Add</b>.</li>':'<li>Open your browser’s menu, the three dots.</li><li>Pick <b>Install app</b> or <b>Add to Home screen</b>.</li>')+'</ol><p>Anyone you send this link to can do the same on their own phone.</p>'+footer())
}
function hide(){$('modal').hidden=true;document.body.classList.remove('sheet');menuPage='';wayBack=null;Stage.crew();drawCards()}
const hosting=()=>typeof Net!=='undefined'&&Net.hosting;
function closePage(){
 if(menuPage==='result')return;
 if(menuPage==='network'){Net.leave();hide();return}
 if(menuPage==='room'){if(roomOpen()&&match)return reopen();Net.leave();hide();return}
 if(menuPage==='pause')return resume();
 if(wayBack){const f=wayBack;wayBack=null;return f()}
 reopen()
}
// the page underneath: pause while a game runs, the result after one, the room while friends gather
function reopen(){if(live)pauseMenu();else if(match&&match.winner&&lastResult)lastResult();else if(hosting())Net.page();else{config.count=1;hide()}}
const btn=(action,label,extra='',cls='choice')=>`<button class="${cls}" data-action="${action}" ${extra}>${label}</button>`;
const footer=(action='close',title='Done')=>'<div class="foot">'+btn(action,title,'','hot')+'</div>';
const options=(key,label,arr,vals=arr)=>`<div class="rows"><label>${label}</label>${arr.map((t,j)=>btn('set',t,`data-option="${key}" data-val='${JSON.stringify(vals[j])}' aria-pressed="${config[key]===vals[j]}"`,'choice '+(config[key]===vals[j]?'sel':''))).join('')}</div>`;
// who sits where, when several share this screen
const seating=()=>config.count===1?'':'<h3>Who plays where</h3>'+config.order.slice(0,config.count).map((j,i)=>`<div class="rows"><label style="color:${actors[j].color}">P${i+1}, ${bindings[i]}</label><select aria-label="P${i+1} operator" data-index="${i}">${actors.map((a,k)=>`<option value="${k}" ${k===j?'selected':''}>${a.name}</option>`).join('')}</select>${btn('editseat','Loadout','data-n="'+i+'"')}</div>`).join('')+'<p>Share one screen: touch in your own part of it, a keyboard layout each, or controllers. The controller that starts the game is P1. If P1 uses touch or keys, controllers begin with P2.</p>';
const roomFoot=label=>hosting()?btn('roompage','Room '+Net.code,'','alt'):config.count>1?'':btn('makeroom',label,'','alt');
// ------------------------------------------------------------------ HUSTLE CITY OPS 2: pick a mission
function campaign(){
 const n=config.level,m=M[n],b=config.best[n],mine=kit(config.order[0]);
 show('campaign','Hustle City Ops 2',
 '<div class="missions">'+M.map((q,i)=>{const o=reached(i),t=config.best[i];return`<button class="mission ${i===n?'sel':''}" data-action="mission" data-n="${i}" aria-pressed="${i===n}" ${o?'':'disabled'}><i>${i+1}</i><b>${q.name}</b><small>${o?q.where:'Finish mission '+i+' first'}</small>${t?starRow(t.stars):''}</button>`}).join('')+'</div>'+
 `<p>${m.brief}</p>`+(b?`<p><b>Best time ${minSec(b.t)}.</b> Three stars: under ${minSec(m.rank[0])} without a setback.</p>`:'')+
 options('tough','Difficulty',TOUGH,[0,1,2])+(hosting()?'':options('count','Players here',['Solo',2,3,4],[1,2,3,4])+seating())+
 `<p>${config.count===1?`You carry the ${arms[mine[0]].name} and the ${arms[mine[1]].name}. `:''}${hosting()?'Everyone in your room starts with you, and friends can still walk in later.':config.count>1?'You are one team.':'Friends can join from their own phones at any time, even in the middle of a mission.'}</p>`+
 '<div class="foot">'+roomFoot('Open a room')+btn('startcity',hosting()?'Start mission':config.count===1?'Start solo mission':'Start with '+config.count+' players','','hot')+'</div>')
}
// ------------------------------------------------------------------ RED OPS: the flag game
const partner=()=>config.mate!==config.order[0]&&squad().includes(config.mate)?config.mate:squad().find(i=>i!==config.order[0]);
const sides=()=>{const a=config.order[0],b=partner();return cast().map(i=>i===a||i===b?0:1)};
function sideRows(){
 const a=config.order[0],b=partner(),rest=squad().filter(i=>i!==a&&i!==b);
 return '<div class="tabs three" role="group" aria-label="Sides">'+Object.keys(SIDES).map(k=>btn('set',SIDES[k],`data-option="side" data-val='"${k}"' aria-pressed="${config.side===k}"`,'choice '+(config.side===k?'sel':''))).join('')+'</div>'+
 (config.side==='duo'?`<div class="rows"><label>${actors[a].name} with</label>${actors.map((q,i)=>i===a||!squad().includes(i)?'':btn('set',q.name,`data-option="mate" data-val="${i}" aria-pressed="${i===b}"`,'choice '+(i===b?'sel':''))).join('')}</div>`:'')+
 `<p>${{free:'Four bases, four rivals. Take the flag to your own base.',duo:`${actors[a].name} and ${actors[b].name} against ${actors[rest[0]].name} and ${actors[rest[1]].name}. Captures count for the pair, and either base of your side will do.`,crew:squad().map(i=>actors[i].name).join(', ').replace(/, ([^,]*)$/,' and $1')+' on one side, four bots of the Repo Crew on the other.'}[config.side]}</p>`
}
function red(){
 const n=config.count;
 show('red','RED OPS','<p>The flag game. Take the flag from the middle of Springfield and carry it home. The bases are out in the corner courts now, with back halls, container yards and twelve sniper towers on the way. First side to '+config.goal+' capture'+(config.goal===1?'':'s')+' wins.</p>'+sideRows()+
 options('goal','Captures to win',[1,3,5,10])+options('diff','Bots',BOTS,[0,1,2])+
 '<p>'+['Rookie gives you a 21-second head start. Bots patrol their bases and carry the flag slowly.','Veteran bots defend for 12 seconds before attacking. Chase down their flag carrier.','Elite bots sprint for the flag immediately.'][config.diff]+'</p>'+(hosting()?'':options('count','Players here',['Solo',2,3,4],[1,2,3,4])+seating())+
 `<p>${hosting()?'Bots fill the places nobody takes.':n===1?'On your own you play with and against bots. For four real players, open a room and share its code.':'Bots fill the empty places.'}</p>`+
 '<div class="foot">'+roomFoot('Open a room')+btn('startred','Start','','hot')+'</div>');
}
let thumbs=null;
function armory(){
 const id=config.order[menuOwner],g=config.gear[id],w=arms[g[menuSlot]],who=actors[id];thumbs??=Crew.thumbs();if(!live&&!match)Stage.gun(w.i);
 const rate=w.delay>=.3?Math.round(60/w.delay)+' per min':Math.round(60/w.delay/10)*10+' per min';
 show('armory',(config.count>1?'P'+(menuOwner+1)+' ':'')+who.name+'’s loadout','<div class="tabs">'+g.map((v,k)=>btn('slot',(k?'Second: ':'First: ')+arms[v].name,'data-n="'+k+'"','choice '+(k===menuSlot?'sel':''))).join('')+'</div>'+
 `<div class="stat"><span><b>${w.dmg}${w.pellets>1?' × '+w.pellets:''}</b>Damage</span><span><b>${w.mag}</b>Magazine</span><span><b>${w.load} s</b>Reload</span><span><b>${rate.split(' ')[0]}</b>Shots a minute</span><span><b>${w.i===9?'30–57':w.vel} m/s</b>Bullet speed</span><span><b>${w.zoom}×</b>Sight</span></div>
 ${ready_(w.i,id)?'':`<p>In the campaign you can carry this one once mission ${LOCK[w.i]} is done. RED OPS has every weapon from the start.</p>`}
 <div class="rows">${btn('hear','Hear the '+w.name)}</div>
 <div class="weapons">${arms.map((a,i)=>btn('arm','<span><b>'+a.name+'</b><small>'+(ready_(i,id)?a.kind:'Campaign: after mission '+LOCK[i])+'</small></span><img alt="" src="'+thumbs[i]+'">','data-n="'+i+'" aria-pressed="'+(w.i===i)+'"','outfit '+(w.i===i?'sel':''))).join('')}</div>`+footer('savearm','Take these'),'gunrack');
}
function settings(){
 const slider=(k,t,min,max)=>`<div class="rows"><label for="range${k}">${t}</label><input type="range" min="${min}" max="${max}" id="range${k}" data-range="${k}" value="${config[k]}"><output>${config[k]}%</output></div>`;
 show('options','Settings',slider('volume','Volume',0,100)+slider('music','Music volume',0,100)+slider('sens','Sensitivity',25,200)+slider('adsSpeed','Aim sensitivity',35,150)+slider('size','Button size',78,118)+slider('alpha','Button opacity',40,100)+
 options('device','Device',['Auto','Phone','Xbox One','Computer'])+`<p>Running as: <b>${deviceName()}</b>. Auto finds this by itself. It sets how sharp and how heavy the picture is. The game, the maps and the weapons are the same on all of them.</p>`+options('vibe','Vibration',['On','Off'],[true,false])+options('slowKill','Slow motion on a knockout',['On','Off'],[true,false])+
 options('space','Directional sound',['3D','Stereo'],[true,false])+options('quality','Graphics',['Auto','Battery','High','Ultra'])+options('autoFire','Touch auto-fire',['On','Off'],[true,false])+options('mouseFire','Mouse auto-fire',['On','Off'],[true,false])+options('lockOn','Close-range auto-lock',['On','Off'],[true,false])+options('floating','Floating joystick',['On','Off'],[true,false])+options('blur','Motion blur',['On','Off'],[true,false])+options('assist','Aim assist',['On','Off'],[true,false])+options('flip','Invert look',['On','Off'],[true,false])+options('sound','Sound',['On','Off'],[true,false])+options('soft','Softer flashes',['On','Off'],[true,false])+
 '<p>Auto times your device when the game opens and keeps the picture smooth by changing its size. High and Ultra add planar puddle reflections and screen-space detail. Battery uses simpler lighting. Motion blur follows quick turns.</p>'+
 '<div class="foot">'+(canInstall()&&!live?btn('install','Put it on your home screen','','alt'):'')+btn('credits','Sound and picture credits','','alt')+btn('close','Done','','hot')+'</div>')
}
function guide(mode=padOn()?2:touchDevice()?0:1){
 const data=[
 [['Move and sprint','Drag on the left. Push all the way forward to sprint.'],['Look','Swipe on the right. A slow drag gives fine control. Nearby opponents lock on in gold. Swipe away to break the lock.'],['Aim','Tap the scope on your gun to aim. Tap the lens again to lower it. Tap the × magnification to zoom. The Aim button works on every weapon.'],['Fire','Hold Fire and drag to shoot. With auto-fire on, a green dot fires your gun. Launchers stay manual.'],['Stance','Tap crouch. Hold it to lie down. Tap it while sprinting to slide. Jump to stand up.'],['Weapons','Tap either weapon to select it. Load reloads.'],['Gadgets','Tap Support for your skill and smoke. Frag and Melee are always ready to tap. Cooldowns show seconds.']],
 [['Move and turn','WASD and mouse. Drag to turn if the mouse isn’t locked. In solo the arrow keys turn too.'],['Shoot and aim','Left and right click. Space jumps, Shift sprints.'],['Stance','C crouches, or slides from a sprint. Hold C or press Z to lie down.'],['Weapons','1, 2, X or the wheel to swap. R reloads, V strikes.'],['Gadgets','Q smoke, G frag, E skill. M toggles sound in solo.'],['Pause and scores','Esc or P pauses. Hold Tab for scores.'],['P2','Arrows move and turn, / fire, . jump, , skill, M swap'],['P3','IJKL move and turn, H fire, U jump, O skill, Y swap'],['P4','Numpad 8456 move and turn, 0 fire, 1 jump, 3 skill, 7 swap']],
 [['Move and look','Left stick moves, right stick looks. Click the left stick once to sprint.'],['Fire and sights','Right trigger fires, left trigger aims. Press the right stick to strike.'],['Stance','A or Cross jumps. B or Circle crouches or slides. Hold it to lie down.'],['Weapons','X or Square reloads. Y or Triangle swaps. D-pad left and right pick the first or second weapon.'],['Gadgets','Left bumper smoke, right bumper frag, D-pad up for your skill.'],['Mission 1 and scopes','D-pad down walks you to the switch or the square. While you aim it changes the scope power.'],['Menus','D-pad or left stick moves, A selects, B goes back. LB and RB change operator or page. The right stick scrolls.'],['On an Xbox','In Microsoft Edge hold the Menu button and pick “Use game controls”. If Menu does not pause, View does, or press both sticks together.'],['Pause','Menu or Options. Connect controllers and press a button on each.']]
 ];
 show('guide','How to play','<p><b>Solo Mission</b> starts with your chosen operator. For split screen, choose Play together, then Split screen. To return to one screen during a mission, choose Pause, then Continue solo. Player 1 keeps playing.</p><p><b>Hustle City Ops 2.</b> One team against the Repo Crew, eight missions, and the Landlord at the top. In Mission 1, follow the gold arrows around the barrier. Hold the middle of the square. The crew comes to you. Watch for red enemy directions, then follow the gold trail to each switch. Tap Walk to switch, or Walk to square, press T, or D-pad down on a controller, to walk there. Move the stick to take over. Stay in each ring until it fills. If you go down while clearing an area, the enemies you beat stay down. With friends, stand by a man who is down and he gets back up.</p><p><b>High ground.</b> Follow the gold chevrons on the map. Walk or run straight into a gold ladder to climb automatically. You can also use Jump, Space or A / Cross beside it. Orange chevrons lead from a roof to a sniper tower. Walk off an open edge to drop down.</p><p><b>RED OPS.</b> Take the gold flag from the middle of Springfield and carry it to your base. If the carrier goes down, anyone can pick it up. First side to '+config.goal+' capture'+(config.goal===1?'':'s')+' wins.</p><p>Bullets take time to fly and drop a little, so aim ahead of a runner. Low barriers stop shots at your legs, walls stop everything. Green crosses heal you.</p><div class="tabs">'+['Touch','Keyboard','Controller'].map((t,k)=>btn('tab',t,'data-n="'+k+'"','choice '+(mode===k?'sel':''))).join('')+'</div><table class="how">'+data[mode].map(([t,d])=>'<tr><td>'+t+'</td><td>'+d+'</td></tr>').join('')+'</table>'+footer(),true);
}
// ------------------------------------------------------------------ while a game runs, and after it
function standings(g){
 const L=g.players.filter(p=>p.id<4),row=(n,c,p,x='')=>`<tr><td style="color:${c}">${n}${x}</td><td>${p.score}</td><td>${p.kills}</td><td>${p.deaths}</td></tr>`,sum=(P,k)=>P.reduce((n,p)=>n+p[k],0),tag=p=>p.seat<0||g.humans.length<2?'':' (P'+(p.seat+1)+')';
 let rows;if(g.side==='free')rows=[...L].sort((a,b)=>b.score-a.score||b.kills-a.kills).map(p=>row(p.op.name,p.op.color,p,tag(p))).join('');
 else rows=[0,1].sort((a,b)=>Ops.teamScore(g,b)-Ops.teamScore(g,a)).map(t=>{const P=g.players.filter(p=>p.team===t),head=g.side==='crew'?(t?'The Repo Crew':'Your four'):P.map(p=>p.op.name).join(' and ');const T={score:sum(P,'score'),kills:sum(P,'kills'),deaths:sum(P,'deaths')};return row(head,'var(--sign)',T)+(g.side==='crew'&&t?'':P.map(p=>row(p.op.name,p.op.color,p,tag(p)).replace('<tr>','<tr class="sub">')).join(''))}).join('');
 return '<table class="standing"><tr><th>Operator</th><th>Flags</th><th>Kills</th><th>Deaths</th></tr>'+rows+'</table>'
}
const played=g=>g.players.slice(0,4).filter(p=>p.seat>=0||p.kills||p.deaths);
const boysTable=g=>'<table class="standing"><tr><th>Operator</th><th>Total kills</th><th>Times down</th></tr>'+played(g).map(p=>`<tr><td style="color:${p.op.color}">${p.op.name}</td><td>${p.kills}</td><td>${p.deaths}</td></tr>`).join('')+'</table>';
const roomLine=()=>roomOpen()&&Net.code?`<p>Room code <b class="mono">${Net.code}</b>${Net.closed?', closed to new players':''}. ${location.protocol==='file:'?'':btn('invite','Copy invite link','','link')}</p>`:'';
const missionStats=g=>'<p><b>Mission totals</b> · Includes earlier fights</p>'+boysTable(g);
const missionLine=c=>`<p>Mission ${c.n+1}, ${c.m.name}.<br><b>${c.say||''}</b>${c.s?.do==='clear'?'<br>This fight · '+City.waveText(c):''}</p>`;
// Online missions keep running while the menu is open. Refresh the
// scoreboard without replacing the controls or moving keyboard focus.
function syncPause(g){
 const info=$('pauseMission'),scores=$('pauseStats');
 if(!info||!scores)return;
 const line=missionLine(g.city);
 if(line!==info._line){info.innerHTML=line;info._line=line}
 const key=played(g).map(p=>[p.id,p.kills,p.deaths].join('/')).join(',');
 if(scores._key!==key){scores.innerHTML=missionStats(g);scores._key=key}
}
function pauseMenu(){
 const g=match,c=g.city,boss=!roomOpen()||Net.host,free=c&&spare()!=null;
 const exit=roomOpen()?btn('lobby',Net.host?'Close room':'Leave room','','alt'):
  locals.length>1?btn('solo',c?'Continue solo':'Continue with bots','','alt'):'';
 show('pause',online()?(c?'The mission is live':'Match is live'):'Paused',(exit?'<div class="foot soloExit">'+exit+'</div>':'')+(c?`<div id="pauseMission">${missionLine(c)}</div>`:'')+(online()?'<p>The others are still playing.</p>':'')+(c?'<div id="pauseStats">'+missionStats(g)+'</div>':standings(g))+roomLine()+
 '<p id="roomStatus" class="problem" aria-live="polite"></p><div class="foot">'+(c&&boss?btn('checkpoint','Back to checkpoint','','alt'):'')+(free&&!roomOpen()?btn('joinhere','Add a player here','','alt')+(locals.length===1?btn('roomhere','Open a room','','alt'):''):'')+btn('guide','Controls','','alt')+btn('options','Settings','','alt')+(roomOpen()?'':btn('lobby',c?'Leave mission':'Leave match','','alt'))+'</div>'+footer('resume','Keep playing'))
}
const roomLeave=()=>btn('lobby',roomOpen()?'Leave room':'Home','','alt');
function results(g){ // the flag game
 lastResult=()=>results(g);const w=g.winner,m=Math.floor(g.time/60),s=Math.floor(g.time%60),P=g.players.filter(p=>p.team===w.team),n=Ops.teamScore(g,w.team),title=g.side==='free'?w.op.name+' wins':g.side==='crew'?(w.team?'The Repo Crew wins':'Your four win'):P.map(p=>p.op.name).join(' and ')+' win',guest=roomOpen()&&!Net.host;
 show('result',title,'<p>'+n+' flag'+(n===1?'':'s')+' home in '+(m?m+' min ':'')+s+' s.'+(guest?' The host can start the next match.':'')+'</p>'+standings(g)+'<div class="foot">'+roomLeave()+(guest?'':roomOpen()?btn('roompage','Change sides','','alt'):btn('red','Change sides','','alt'))+(guest?'':btn('startred','Rematch','','hot'))+'</div>')
}
function missionResult(g,r,last,guest){
 lastResult=()=>missionResult(g,r,last,guest);const c=g.city,sum=config.best.reduce((n,b)=>n+(b?b.t:0),0),all=config.best.filter(Boolean).length===M.length;
 show('result',last?'Hustle City is yours':c.m.name+' done',(last&&all?`<p>All eight missions in ${minSec(sum)}, best times added up.${config.best.every(b=>b.stars===3)?' Three stars on every one of them.':''}</p>`:'')+
 '<div class="done">'+starRow(r.stars)+'</div>'+`<div class="stat four"><span><b>${minSec(r.t)}</b>${r.record?'New best time':'Time'}</span><span><b>${c.kills}</b>Crew beaten</span><span><b>${c.heads}</b>Headshots</span><span><b>${c.downs}</b>Setbacks</span></div>`+
 (r.stars<3?`<p>Three stars: under ${minSec(c.m.rank[0])} without a setback.</p>`:'')+(r.gun?`<p><b>New for the campaign: ${r.gun.name}.</b> Put it in your loadout.</p>`:'')+(played(g).length>1?boysTable(g):'')+(guest?'<p>The host starts the next mission. Stay here and you go with him.</p>':'')+roomLine()+
 '<div class="foot">'+roomLeave()+(last?btn('credits','Credits','','alt'):'')+(guest?'':btn('armory','Loadout','','alt')+btn('again','Play again','',last?'hot':'alt')+(last?'':btn('next','Next mission','','hot')))+'</div>')
}
function credits(){show('credits','Credits','<div class="credits">'+CREDITS.map(p=>'<p>'+p+'</p>').join('')+'</div>'+footer(),true)}
function choose(idx,j){
 const i=config.order.indexOf(j);[config.order[idx],config.order[i]]=[config.order[i],config.order[idx]];drawCards();
}
// start a game: with the room if there is one, else right here
function go(mode,level=0,step=0){if(mode==='city')config.level=level;storePrefs();if(typeof Net!=='undefined'&&(Net.hosting||roomOpen()))Net.launch(mode,level,step);else startGame({mode,level,step})}
const page_=()=>({campaign,red,pause:pauseMenu,options:settings,room:()=>Net.page()}[menuPage]||drawCards)();
function handleMenu(e){
 const t=e.target.closest('[data-action]');
 if(!t||t.disabled||busy)return;
 let{action:a,n,option,val}=t.dataset;n=Number(n);
 if(a!=='mute'&&a!=='hear')Sound.ui(['deploy','startcity','startred','next','again','go','resume'].includes(a)?'big':a==='close'||a==='lobby'?'back':a==='arm'?'go':'tap');
 switch(a){
  case'mute':config.sound=!config.sound;drawCards();if(config.sound)Sound.ui('tap');break;
  case'fullscreen':if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});else document.documentElement.requestFullscreen?.().catch(()=>{});break;
  case'install':{const p=menuPage;wayBack=p==='options'?settings:null;install();break}
  case'noinstall':config.noinstall=true;storePrefs();drawInstall();break;
  case'choose':choose(0,n);break;
  case'coop':Net.leave();config.count=2;drawCards();wayBack=null;campaign();break;
  case'campaign':wayBack=null;campaign();break;
  case'red':wayBack=menuPage==='result'?lastResult:null;red();break;
  case'mission':config.level=n;storePrefs();campaign();break;
  case'options':if(menuPage&&menuPage!=='options'){const f=page_.bind(null),p=menuPage;wayBack=()=>{menuPage=p;f()}}settings();break;
  case'credits':{const p=menuPage;wayBack=p==='result'?lastResult:settings;credits();break}
  case'guide':{const p=menuPage;if(p&&p!=='guide')wayBack=()=>{menuPage=p;page_()};guide();break}
  case'tab':guide(n);break;
  case'set':config[option]=JSON.parse(val);if(option==='quality'){autoScale=1;fit()}if(option==='device'){tierPick=null;tierPick=tierNow();autoScale=phone()?.90:1;fit()}drawCards();{const w=wayBack;page_();wayBack=w}if(menuPage==='options'&&live&&paused)touchLayout();break;
  case'editseat':case'armory':{const p=menuPage;wayBack=p==='result'?lastResult:p?()=>{menuPage=p;page_()}:null;menuOwner=a==='editseat'?n:0;menuSlot=0;armory();break}
  case'slot':menuSlot=n;armory();break;
  case'hear':Sound.open();Sound.gun(config.gear[config.order[menuOwner]][menuSlot]);break;
  case'arm':{
   const gear=config.gear[config.order[menuOwner]];
   if(gear[1-menuSlot]===n)gear.reverse();else gear[menuSlot]=n;
   Stage.refresh();armory();drawCards();break;
  }
  case'savearm':closePage();break;
  case'close':closePage();break;
  case'deploy':if(menuPage==='network')Net.leave();config.count=1;go('city',config.level);break;
  case'startcity':go('city',config.level);break;
  case'solo':continueSolo();break;
  case'startred':go('red');break;
  case'next':go('city',Math.min(match.city.n+1,M.length-1));break;
  case'again':go('city',match.city.n);break;
  case'checkpoint':checkpoint();break;
  case'joinhere':joinHere();break;
  case'lobby':leave();break;
  case'ended':ended?.();break;
  case'pause':pause();break;
  case'resume':resume();break;
 }
}
document.addEventListener('click',handleMenu);
document.addEventListener('change',e=>{const t=e.target;if(t.dataset.index!==undefined){choose(+t.dataset.index,+t.value);page_()}});
document.addEventListener('input',e=>{const t=e.target;if(t.dataset.range){config[t.dataset.range]=+t.value;t.nextElementSibling.textContent=t.value+'%';if(t.dataset.range==='volume')Sound.volume(config.volume/100);if(t.dataset.range==='music')Sound.music(config.music/100);storePrefs();if(paused)touchLayout()}});
if(!document.fullscreenEnabled)document.querySelector('[data-action=fullscreen]').hidden=true;
// swipe across the street to change operator
{let sx=null;world.addEventListener('pointerdown',e=>{if(!live)sx=e.clientX});window.addEventListener('pointerup',e=>{if(live||sx==null||menuPage)return sx=null;const d=e.clientX-sx;sx=null;if(Math.abs(d)>50){const n=(config.order[0]+(d<0?1:4))%5;Sound.ui('tap');choose(0,n)}})}
const CREDITS=[
 '<b>Original soundtrack.</b> Game-specific instrumental rock and trap composed for Hustle City Ops 2 with generated music; mixed separately from gameplay effects.',
 '<b>Hustle City Ops 2</b> and <b>RED OPS</b> are Joshua’s games. Astra built the flag game first. Gameplay sound effects are cut from recordings, trimmed, filtered, levelled and layered.',
 '<b>Weapons.</b> Free Firearm Sound Library by Ben Jaszczak, Brian Nelson, Kevin Heras and Matthew Nanney (CC0). Ion Lance: “Tesla Coil Sparks” by Why_O (CC BY 4.0) over a real rifle. Comet X: RPG-7 by klangfabrik, firework rocket by qubodup, loading by serøutōnin--deprivəd (CC0).',
 '<b>Impacts and blasts.</b> Ricochets: “rifle_steel plate_multiple ricochettes” by gezortenplotz (CC BY 3.0). Glass by InspectorJ (CC BY 4.0), RHumphries (CC BY) and C_Rogers (CC0). Metal by craigsmith, martian (CC0) and jorickhoofd (CC BY). Stone and dirt by oscaraudiogeek, InMotionAudio, kevinklang, This_Is_A_Hoax and worthahep88 (CC0). Blasts by felix.blume and soundmary, falling rock by iwanPlays, brass by GrayJoy (CC0).',
 '<b>Movement and voices.</b> Steps by florianreichelt, SecureSubset and Fission9 (CC0), wet steps by duckduckpony (CC BY). GiocoSound, Danjocross, leonelmail, orangesheepdog, micahlg, MrFossy and qubodup (CC0).',
 '<b>Springfield.</b> City by tferrino, vent by xxyxroad, helicopter by trgame, neon hum by nicola_ariutti (CC0). “Church Bell” by CosmicEmbers (CC BY 3.0), crowd by klankbeeld and train by lonemonk (CC BY), “Unlocking Security Door” by digifishmusic (CC BY 4.0). thaighaudio, SuzyFox, rabbydaw, brunoboselli, lovretta, kyles, qubodup and chromakei (CC0).',
 'The recordings come from freesound.org and the firearm library. The full list with links is in snd/CREDITS.txt.',
 '<b>Surfaces.</b> Photographed materials from Poly Haven and ambientCG (CC0). <b>Type.</b> Big Shoulders Display, Barlow, Barlow Condensed and JetBrains Mono (SIL Open Font License).'
];
drawCards();
