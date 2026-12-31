(()=>{
'use strict';
const by=id=>document.getElementById(id),icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>';
const roster=window.BrickRoster;
const arenas=['Skybreak','Magma Jacks','Gravity Wheel','Floodgates','Avalanche Express'];
const fieldColors=[['#41deff','#0e2553','#fa3593'],['#ffbf23','#391716','#ff822a'],['#51ffe2','#102954','#56a2ff'],['#76ffdb','#062e2d','#efbf55'],['#9beeff','#162b51','#ff5754']];
const tactics=['Smash the central span to drop both fighters. Watch for the bridge to rise again.','Hammer a piston down to drive the opposite lift up.','Strike one side of the ring to tip it and take the high ground.','Slam a terrace to drain its gate. The water pressure builds back up between hits.','Knock cargo off a train car to lower its roof for the rest of the fight.'];
let armor=Battle.maxArmor;
const modeNames=['1P Arcade','1P vs CPU','1P vs 2P'],ranks=['Rookie','Pro','Rival'];
const hand='ontouchstart' in window||matchMedia('(pointer:coarse)').matches;
const consoleMode=/Xbox/i.test(navigator.userAgent);
const cfg={ids:[1,0],stage:1,angle:0,mode:0,single:0,rank:0,res:consoleMode||hand?0:1,mute:false,steady:false,layout:0};
try{let prev=JSON.parse(localStorage.getItem('blitz-3'));if(prev)Object.assign(cfg,prev)}catch(e){}
// The old game started on Pro. Switch that default once, then honor
// the player's saved choice on every subsequent visit.
if(!cfg.arcadeDebut){
  if(cfg.rank===1)cfg.rank=0;
  cfg.arcadeDebut=true;
}
if(!Number.isInteger(cfg.rank)||!ranks[cfg.rank])cfg.rank=0;
cfg.mode=Number(cfg.mode===1||cfg.mode===true);
cfg.single=Number(cfg.single===1);
if(cfg.rumble===undefined)cfg.rumble=!cfg.steady;
const save=(patch={})=>{try{localStorage.setItem('blitz-3',JSON.stringify({...cfg,...patch}))}catch(e){}};
const view=new Stage();
if(!cfg.magmaDebut){cfg.ids=[1,0];cfg.stage=1;cfg.magmaDebut=true;save()}
if(!Array.isArray(cfg.ids)||cfg.ids.length!==2||cfg.ids.some(k=>!Number.isInteger(k)||!roster[k])||cfg.ids[0]===cfg.ids[1])cfg.ids=[1,0];
if(!arenas[cfg.stage])cfg.stage=1;
// Each pilot keeps their own list of victories, also when changing
// modes. Sanitize old or partial saves before using them for matchmaking.
const totalRivals=roster.length-1;
const arcade=()=>!cfg.mode&&!cfg.single;
const format=()=>cfg.mode?2:cfg.single;
cfg.runs=roster.map((_,i)=>{
  const list=cfg.runs?.[i];
  if(!Array.isArray(list))return [];
  const clean=[...new Set(list.filter(j=>Number.isInteger(j)&&roster[j]&&j!==i))];
  return clean.length<totalRivals?clean:[]
});
cfg.titles=roster.map((_,i)=>cfg.titles?.[i]===true);
const cleared=()=>cfg.runs[cfg.ids[0]];
const eligibleRival=k=>k!==cfg.ids[0]&&!cleared().includes(k);
function rivalAfter(k,step=1){
  for(let j=0;j<roster.length;j++){
    k=(k+step+roster.length)%roster.length;
    if(eligibleRival(k))return k
  }
  return (cfg.ids[0]+1)%roster.length
}
let runResult=null;
function recordWin(){
  if(!arcade()||runResult||fight.winner!==0)return;
  const [hero,rival]=fight.bots.map(b=>b.id);
  const list=cfg.runs[hero];
  if(!list.includes(rival))list.push(rival);
  const complete=list.length===totalRivals;
  runResult={complete,beaten:list.slice(),next:complete?null:rivalAfter(rival)};
  if(complete){cfg.titles[hero]=true;cfg.runs[hero]=[]}
  // The arena on screen still belongs to this KO. Advance only in the save
  // and at the next start, so the finisher and score stay on the correct deck.
  save(complete?{}:{ids:[hero,runResult.next],stage:(cfg.stage+1)%arenas.length})
}
function nextRival(){
  if(runResult&&!runResult.complete){
    cfg.ids[1]=runResult.next;
    cfg.stage=(cfg.stage+1)%arenas.length;
  }
  runResult=null;
}
view.angle=cfg.angle;
if(!view.r&&!localStorageSafe())cfg.res=0;
function localStorageSafe(){try{return !!localStorage.getItem("blitz-3")}catch(e){return false}}
let state='loading',fight,elapsed=0,held={},touchKeys=new Map(),pulses=[{},{}],pads=[],lastPads=[],device=consoleMode?'pad':hand?'touch':'keys',dialog='',nav=null,acc=0,then=0,hudMemo=['',''],cool=-1;
let touch=()=>device==='touch';
let padCols=['#6fe088','#ff6f65','#68c8ff','#ffe470'];
function paint(el,k){el.style.setProperty('--bright',roster[k][1]);el.style.setProperty('--deep',roster[k][2])}
function setSound(){
  fx.setMuted(cfg.mute);by('soundButton').innerHTML=icon(cfg.mute?'mute':'sound');
  by('soundButton').setAttribute('aria-label',cfg.mute?'Turn sound on':'Mute sound');
}
function resize(){releaseTouches();view.resize(cfg.res);view.needsFrame=true;slowFrames=0}
function ready(){
  by('roster').innerHTML=[0,1].map((i)=>'<div class="pick" id="p'+(1+i)+'"><small></small><button data-cycle="'+i+'" data-step="-1" aria-label="Previous robot '+(i+1)+'">'+icon('left')+'</button><button data-cycle="'+i+'" data-step="1" class="name"></button><button data-cycle="'+i+'" data-step="1" aria-label="Next robot '+(i+1)+'">'+icon('right')+'</button></div>').join('');
  by('hud').insertAdjacentHTML('beforeend',[0,1].map(i=>'<section id="bar'+i+'" class="bar b'+(i+1)+'"><div class="stat"><small></small><span class="bot"></span><span class="hp">'+icon('brick')+'<b>'+Battle.maxArmor+'</b></span></div><div class="life"><div class="lost"></div><div class="remaining"></div></div><div class="boost"><div></div></div><div class="charge"></div></section>').join(''));
  resize();setSound();lobby();tick(performance.now());by('loading').hidden=true
}
function releaseTouches(){
  for(const p of touchKeys.values()){
    if(p.stick)resetStick(p);
    else p.button.classList.remove('held')
  }
  touchKeys.clear()
}
function resetKeys(){held={};releaseTouches();pulses=[{},{}]}
let tourTime=0,tourX=0,tourY=0,tourDrag=null;
const bound=(x,a,b)=>Math.min(b,Math.max(a,x));
function positionTour(dx,dy){
  tourX=bound(tourX+dx,-1,1);tourY=bound(tourY+dy,-1,1)
}
function tourLevel(step){
  if(step)cycle(2,step);
  by('tourName').textContent=arenas[cfg.stage];
  by('tourCount').textContent='ARENA 0'+(cfg.stage+1)+' / 05';
  tourTime=tourX=tourY=0;tourDrag=null;view.time=0;view.tour=true;
  view.ctx.clearRect(0,0,view.width,view.height)
}
function openTour(){
  if(state!=='lobby'||dialog)return;
  resetKeys();setFocus(null);state='tour';view.clear();view.tour=true;fx.play('select');
  by('lobby').hidden=true;by('tour').hidden=false;tourLevel(0)
}
function exitTour(play=false){
  tourDrag=null;view.tour=false;view.snapCamera=true;by('tour').hidden=true;
  view.ctx.clearRect(0,0,view.width,view.height);
  if(play){start()}else{fx.play('menu');lobby();if(device==='pad')setFocus(by('tourOpen'))}
}
by('tour').addEventListener('pointerdown',e=>{
  if(e.target.closest('button')||tourDrag)return;
  tourDrag={id:e.pointerId,x:e.clientX,y:e.clientY};
  by('tour').setPointerCapture(e.pointerId)
});
by('tour').addEventListener('pointermove',e=>{
  if(tourDrag?.id!==e.pointerId)return;
  positionTour((tourDrag.x-e.clientX)*2.3/innerWidth,(e.clientY-tourDrag.y)*2.1/innerHeight);
  tourDrag.x=e.clientX;tourDrag.y=e.clientY
});
for(const name of ['lostpointercapture','pointercancel','pointerup'])by('tour').addEventListener(name,e=>{
  if(tourDrag?.id===e.pointerId)tourDrag=null
});
function openBuild(){
 if(state!=='lobby'||dialog)return;
 resetKeys();setFocus(null);state='build';by('lobby').hidden=true;by('game').classList.add('inspecting');
 workshop.open(cfg.ids[0],()=>{view.exitAssembly();by('game').classList.remove('inspecting');lobby()});
 view.fitAssembly(workshop);fx.play('select')
}
function armorTest(){
  const checkpoints=Battle.checkpoints;
  const next=checkpoints[(checkpoints.indexOf(armor)+1)%checkpoints.length];
  for(const b of fight.bots){
    b.hp=next;
    if(next<armor)view.pop(b,{move:'jab',dmg:armor-next,combo:1,ground:0});
  }
  if(next===Battle.maxArmor)view.clear();
  fx.play(next===Battle.maxArmor?'ready':'scatter');armor=next;showArmor()
}
function showArmor(){
  by('armorValue').textContent=armor;
  const at=Battle.checkpoints.indexOf(armor)+1;
  by('armor').setAttribute('aria-label','Preview armor at '+armor+(armor===1?' brick':' bricks')+'. Size '+at+' of '+Battle.checkpoints.length+'. Press for the next size. Fights start at full size.');
  by('armor').title='Preview size '+at+' of '+Battle.checkpoints.length+' · Press to change';
  by('armor').classList.toggle('damaged',armor!==Battle.maxArmor)
}
function lobby(){
  nextRival();
  window.stopRumble?.();
  armor=Battle.maxArmor;view.snapCamera=true;showArmor();
  resetKeys();close();state='lobby';elapsed=0;view.clear();
  by('game').classList.remove('live');by('match').hidden=true;by('lobby').hidden=false;
  sync();focusDefault()
}
function sync(){
  const root=by('game');
  ['--field','--deepfield','--trim'].forEach((key,j)=>root.style.setProperty(key,fieldColors[cfg.stage][j]));
  if(arcade()&&!eligibleRival(cfg.ids[1]))cfg.ids[1]=rivalAfter(cfg.ids[1]);
  by('modeName').textContent=modeNames[format()];
  by('stageName').lastElementChild.textContent=arenas[cfg.stage];
  cfg.ids.forEach((k,i)=>{
    let p=by('p'+(1+i)),bar=by('bar'+i),name=roster[k][0],tag=i?(cfg.mode?'P2':'CPU'):'P1';
    paint(p,k);paint(bar,k);paint(by('finish'+i),k);
    const label=p.querySelector('.name');
    label.textContent=name;
    label.setAttribute('aria-label',tag+' '+name+'. Choose fighter');
    label.setAttribute('aria-haspopup','dialog');
    p.querySelector('small').textContent=arcade()&&i?'Rival '+(cleared().length+1)+'/'+totalRivals:tag+'  ·  '+(k+1)+'/'+roster.length;
    bar.querySelector('small').textContent=tag;bar.querySelector('.bot').textContent=name.toUpperCase()
  });
  view.clear();view.setBots(cfg.ids);view.setArena(cfg.stage);
  fight=new Battle(cfg.rank,event,cfg.mode,cfg.ids,cfg.stage);
  for(const b of fight.bots){b.hp=armor;b.size=Battle.sizeAt(armor)}
}
function cycle(i,step){
  if(i===2)cfg.stage=(cfg.stage+step+arenas.length)%arenas.length;
  else{
    const k=i===1&&arcade()?rivalAfter(cfg.ids[i],step):(cfg.ids[i]+step+roster.length)%roster.length;
    choose(i,k);return
  }
  fx.play('select');sync();save()
}
function choose(side,id){
  if(!roster[id]||side===1&&arcade()&&!eligibleRival(id))return;
  if(cfg.ids[1-side]===id)cfg.ids[1-side]=cfg.ids[side];
  cfg.ids[side]=id;
  fx.play('select');sync();save()
}
function start(){
  if(state==='result'&&runResult){
    nextRival();sync();save()
  }else if(state==='lobby'||state==='tour')save();
  window.stopRumble?.();
  // Only carry a full-sized lobby pose into the match, even while a preview is resizing.
  const entry=state==='lobby'&&!cfg.steady&&armor===Battle.maxArmor&&fight.bots.every(b=>b.size>=Battle.sizeAt(Battle.maxArmor)-.001);
  close();resetKeys();fx.unlock();fx.play('start');
  state='intro';view.snapCamera=true;elapsed=0;acc=0;view.clear();if(entry)view.startArrival();hudMemo=['',''];cool=-1;
  by('lobby').hidden=true;by('match').hidden=false;by('game').classList.add('live');
  by('callout').className='';by('callout').textContent=arcade()?'FIGHT '+(cleared().length+1)+'/'+totalRivals:'READY';by('score').hidden=true;by('pauseButton').hidden=false;by('controls').hidden=false;
  fight=new Battle(cfg.rank,event,cfg.mode,cfg.ids,cfg.stage);
  buildControls();hud();setFocus(null)
}
function event(kind,b,info={}){
  let pan=b.side?.44:-.44;
  if(kind==='impact'){
    window.deckImpact?.(view,fight,b,info);
    fx.impact?.(cfg.stage,info.force,info.pan,info.kind);
    if(cfg.rumble)window.impactRumble?.(info.force,info.kind,b.side,device==='pad'?pads:[],touch(),!!cfg.mode);
  }else if(kind==='cue'){
    const pan=bound(info.x/(8*(fight.terrain.scale||1)),-.83,.83);
    view.accent(info);fx.finale(info.style,info.beat,pan);
    if(cfg.rumble&&info.beat==='hit')window.impactRumble?.(.54,'smash',b.side,device==='pad'?pads:[],touch(),!!cfg.mode);
  }else if(kind==='hit'){
    view.pop(b,info);
    if(info.kind==='finish'){
      fx.finale(info.style,'crash',pan);return
    }
    const sound=info.move==='grab'?(info.kind||'bomb'):info.slam?'slam':info.move;
    const power=info.energy?Math.min(2,info.energy/161):info.big?1.33:.86;
    fx.play(sound,pan,power);
    const now=Battle.fraction(b.hp),before=Battle.fraction(b.hp+info.dmg);
    if((now<=.66&&before>.66)||(now<=.35&&before>.35)||b.hp<=Battle.finishAt)fx.play('scatter',pan);
    if(info.reaction)fx.play('land',info.reaction.dir*.4);
  }else if(kind==='grab'){
    if(info.kind==='finish'){
      resetKeys();by('controls').hidden=by('finishers').hidden=true;
      by('callout').textContent='';view.combo=[];
      view.announce(info.name,'#ffe760',1.42);
      fx.finale(info.style,'start',pan);return
    }
    view.announce({spin:'CYCLONE SLAM',pile:'ULTRA PILEDRIVER',bomb:'HYPER POWERBOMB'}[info.kind],'#ffda24',1.2);
    fx.play('heavySwing',pan)
  }else if(kind==='special'){
    view.announce(roster[b.id][3].toUpperCase()+'!',roster[b.id][1],.91);fx.play('ready',pan)
  }else if(kind==='block'){view.block(b,info.parry);fx.play('block',pan)}
  else if(kind==='ko'){
    recordWin();
    state='ko';elapsed=0;by('controls').hidden=true;by('finishers').hidden=true;by('pauseButton').hidden=true;by('callout').className='knockout';by('callout').textContent='';fx.play('ko',pan);resetKeys()
  }else fx.play(kind,pan,.63+.43*b.size)
}
function eligible(i){
  return state==='fight'&&!dialog&&(!i||cfg.mode)&&fight.canFinish(i)
}
function queueFinish(i){
  if(eligible(i))pulses[i].finish=performance.now()+290
}
function finishPrompt(){
  const box=by('finishers');
  if(dialog||state!=='fight'){box.hidden=true;return}
  let showing=false;
  for(let i=0;i<2;i++){
    const button=by('finish'+i),ready=!!eligible(i);
    if(button.hidden===ready)button.hidden=!ready;
    if(!ready)continue;
    const hint=(cfg.mode?'P'+(i+1)+' · ':'')+(touch()?'Tap':device==='pad'&&i<pads.length?'LT':i?'U':'T');
    if(button.lastElementChild.textContent!==hint)button.lastElementChild.textContent=hint;
    showing=true
  }
  if(box.hidden===showing)box.hidden=!showing
}
function hud(){
  finishPrompt();
  fight.bots.forEach((p,i)=>{
    const memo=[p.hp,p.energy,Math.ceil(p.grabLock*10)].join(',');
    if(hudMemo[i]===memo)return;hudMemo[i]=memo;
    const div=by('bar'+i);
    div.querySelector('.hp b').textContent=p.hp;
    for(let el of div.querySelectorAll('.life div'))el.style.transform='scaleX('+Battle.fraction(p.hp)+')';
    div.querySelector('.boost div').style.transform='scaleX('+p.energy/100+')';
    div.querySelector('.charge').textContent=!p.hp?'K.O.':(p.energy>=100?((device==='pad'||touch()&&!cfg.layout)&&(!i||cfg.mode)?'BOTH ↓  BLITZ':roster[p.id][3].toUpperCase()+' READY'):'BLITZ '+Math.floor(p.energy)+'%');
    const k=by('special'+i);
    if(k){k.classList.toggle('charged',p.energy===100);k.lastElementChild.textContent=p.energy===100?'Blitz!':Math.floor(p.energy)+'%'}
    const g=by('grab'+i);if(g)g.textContent=p.grabLock>0?p.grabLock.toFixed(1)+'s':'Grab';
  })
}
function finish(){
  state='result';elapsed=0;by('callout').textContent='';let w=fight.bots[fight.winner],won=cfg.mode||!w.side;
  by('score').hidden=false;
  by('winner').textContent=cfg.mode?'P'+(w.side+1)+' WINS!':won?'VICTORY!':'DEFEAT';
  by('result').textContent=roster[w.id][0]+' wins with '+w.hp+' brick'+(w.hp===1?'':'s')+' left';
  const again=by('rematch').querySelector('span'),track=by('runTrack');
  again.textContent='Rematch';track.hidden=!arcade();
  if(arcade()){
    recordWin();
    const hero=fight.bots[0].id,opp=fight.bots[1].id;
    const done=runResult?.beaten||cleared();
    const next=won?runResult.next:opp;
    const order=done.slice();
    if(next!=null){
      for(let j=0;j<roster.length;j++){
        const k=(next+j)%roster.length;
        if(k!==hero&&!done.includes(k))order.push(k)
      }
    }
    track.innerHTML=order.map(k=>portrait(k,done.includes(k)?'cleared':k===next?'upnext':'')).join('');
    if(runResult?.complete){
      by('winner').textContent='CHAMPION!';
      by('result').textContent=roster[hero][0]+' beat all '+totalRivals+' rivals!';
      again.textContent='New run'
    }else{
      by('result').textContent=done.length+'/'+totalRivals+' wins  ·  '+(won?'Next up, ':'Retry ')+roster[next][0];
      again.textContent=won?'Next fight':'Retry'
    }
  }
  fx.play(won?'win':'lose');focusDefault()
}
function portrait(k,state=''){
  return '<span class="portrait '+state+'" style="--col:'+roster[k][1]+';--base:'+roster[k][2]+';--slot:'+(100*k/totalRivals)+'%" role="img" aria-label="'+roster[k][0]+(state==='cleared'?' defeated':state==='upnext'?' next':'')+'"></span>'
}
function picker(side){
  const versus=side&&arcade();
  return '<div class="pickgrid">'+roster.map(([name,col,base,move],k)=>{
    const current=cfg.ids[side]===k,locked=versus&&!eligibleRival(k);
    const hint=locked?(k===cfg.ids[0]?'Your bot':'Defeated'):move;
    const badge=!side&&arcade()?(cfg.runs[k].length?cfg.runs[k].length+'/'+totalRivals:cfg.titles[k]?'Champ':''):'';
    return '<button type="button" class="robotcard'+(current?' on':'')+'" data-action="bot'+side+'-'+k+'" style="--col:'+col+';--base:'+base+'" aria-pressed="'+current+'"'+(locked?' disabled':'')+'>'+portrait(k)+'<b>'+name+'</b><small>'+hint+'</small>'+(badge?'<i>'+badge+'</i>':'')+'</button>'
  }).join('')+'</div>'+(arcade()?'<p>'+(side?'Choose any rival you haven’t beaten yet.':'Beat the other six bots to win the title. Each bot keeps its own progress on this device.')+'</p>':'')
}
function button(action,text,on=false){return '<button class="pill '+(on?'on':'')+'" data-action="'+action+'">'+text+'</button>'}
function row(key,choices){return '<div class="row">'+choices.map((x,i)=>button(key+'-'+i,x,cfg[key]===i)).join('')+'</div>'}
const full=()=>document.fullscreenElement||document.webkitFullscreenElement;
const paused=()=>state==='fight'||state==='intro';
function open(kind){
  window.stopRumble?.();
  resetKeys();dialog=kind;by('modal').hidden=false;by('finishers').hidden=true;
  let title='',body='';
  if(kind==='pause'){
    title='Paused';body='<div class="stack"><button class="primary" data-action="close"><span>Resume</span></button>'+button('help','How to play')+button('settings','Settings')+button('restart','Restart fight')+button('lobby','Main menu')+button('arcade','Back to Arcade')+'</div>';
  }
  if(kind==='settings'){
    title='Settings';
    body='<h3>Render resolution</h3>'+row('res',['720p','1080p','4K'])+'<p>'+['Performance mode for faster fights.','Full HD for a sharper picture.','Ultra HD uses more graphics power.'][cfg.res]+' '+view.width+' × '+view.height+' pixels.</p><h3>Effects</h3><div class="row">'+button('shake',cfg.steady?'Shake off':'Shake on',!cfg.steady)+button('rumble',cfg.rumble?'Rumble on':'Rumble off',cfg.rumble)+button('sound',cfg.mute?'Sound off':'Sound on',!cfg.mute)+'</div>';
    body+='<h3>Fight camera</h3>'+row('angle',fightCameras.map(x=>x.name));
    if(document.fullscreenEnabled||document.webkitFullscreenEnabled)body+='<h3>Screen</h3><div class="row">'+button('full',full()?'Exit fullscreen':'Fullscreen')+'</div>';
    body+='<h3>Input</h3><div class="row">'+['keys','pad','touch'].map((k,i)=>button('input-'+k,['Keyboard','Gamepad','Touch'][i],device===k)).join('')+'</div>';
    body+='<h3>Touch controls</h3>'+row('layout',['Twin sticks','Classic buttons'])
  }
  if(kind==='settings'&&state==='lobby')body+='<div class="row">'+button('arcade','Back to Arcade')+'</div>';
  if(kind==='mode'){
    title='Fight mode';
    body='<div class="row">'+modeNames.map((name,i)=>button('format-'+i,name,format()===i)).join('')+'</div>';
    if(arcade())body+='<p>Pick a bot and take on all six rivals. Wins carry over when you retry a fight.</p><div class="row">'+button('picker0','Pick your bot')+button('picker1','Pick rival')+'</div>';
    else if(!cfg.mode)body+='<p>Play a single fight. Tap either name to pick a bot.</p>';
    if(!cfg.mode)body+='<h3>CPU difficulty</h3>'+row('rank',ranks)+'<p>'+['A slower start and lighter CPU hits give you time to counter.','Fast fights with chances to counter.','Expect grabs, counters and perfectly timed blocks.'][cfg.rank]+'</p>';
    else body+='<p>Two players on one screen. Share a keyboard or touch controls, or use two controllers. With one controller, use player two’s keyboard keys for the other fighter.</p>';
    body+='<div class="row">'+button('close','Done',true)+'</div>'
  }
  if(kind==='picker0'||kind==='picker1'){
    const side=Number(kind==='picker1');
    title=side?(cfg.mode?'Player 2':'Pick a rival'):(cfg.mode?'Player 1':'Pick your bot');
    body=picker(side)
  }
  if(kind==='help'){
    title='How to play';
    const sticks=cfg.layout===0||device==='pad';
    body='<p>Knock all <em>'+Battle.maxArmor+' armor bricks</em> off your rival. Fighters get smaller and quicker as they lose bricks. The ring shrinks as both robots lose armor.</p>'+
      (sticks?'<h3>Twin sticks</h3><p>On a phone, touch anywhere on each half. On a controller, use both sticks.</p>'+
      '<table class="pairs"><tr><th>Direction</th><th>Left stick</th><th>Right stick</th></tr>'+
      '<tr><td>↔ Sideways</td><td>Move</td><td>Punch</td></tr><tr><td>↑ Up</td><td>Jump</td><td>Smash</td></tr><tr><td>↓ Down</td><td>Guard</td><td>Throw</td></tr></table>'+
      '<p>Push <em>both up</em> for a Sky Slam. Push <em>both down</em> with a full meter for Blitz. With less charge you’ll try a Powerbomb.</p>'+
      '<p>On touch, tap the right side to punch or hold for a combo.</p>'+
      (cfg.mode?'<p>In shared touch play, each player gets two sticks on their half of the screen.</p>':''):'<p>Use the move and attack buttons, or select Twin sticks in Settings.</p>')+
      '<div class="row">'+button('moves','Special moves',true)+'</div>'+
      '<h3>'+arenas[cfg.stage]+'</h3><p>'+tactics[cfg.stage]+' Longer falls hit harder. Heavy landings buckle the deck and can knock studs loose.</p>'+
      '<p>When your rival has <em>'+Battle.finishAt+' bricks or fewer</em>, tap <em>Finish him</em> or press LT, T or U to start a finisher. A hit that leaves <em>'+Battle.autoAt+' bricks or fewer</em> starts one automatically for either fighter.</p><h3>Buttons and keyboard</h3><table><tr><th>Move</th><th>Xbox</th><th>P1</th><th>P2</th></tr>'+
      [['Move','Stick','A / D','← / →'],['Jump','A','W','↑'],['Guard','B','S','↓'],['Punch','X','F','J'],['Smash','Y','G','K'],['Grab','RT','R','I'],['Blitz','RB','H','L'],['Finish him','LT','T','U'],['Pause','LB','Esc','Esc']].map(r=>'<tr>'+r.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+
      '</table><div class="row" style="margin-top:16px">'+button('close','Done')+'</div>'
  }
  if(kind==='moves'){
    title='Special moves';
    body='<p>Get close and push the <em>right stick down</em> to throw, or press Grab. The left stick picks the throw.</p><table class="pairs"><tr><th>Left stick</th><th>Throw</th></tr><tr><td>Centered</td><td>Hyper Powerbomb</td></tr><tr><td>Toward rival</td><td>Cyclone Slam</td></tr><tr><td>Away from rival</td><td>Ultra Piledriver</td></tr></table><p>Jump to escape a grab.</p><p>Move forward and flick the right stick up for an uppercut. Push both up for a Sky Slam. Guard just before contact to parry.</p><h3>Blitz supers</h3><p>Deal or take damage to fill the gold meter. At 100%, push <em>both sticks down</em> or hit <em>Blitz</em> to unleash your robot’s super.</p><table>'+roster.map(r=>'<tr><td>'+r[0]+'</td><td>'+r[3]+'</td><td>'+r[4]+'</td></tr>').join('')+'</table><div class="row" style="margin-top:16px">'+button('help','Controls')+button('close','Done',true)+'</div>'
  }
  by('sheet').innerHTML='<button id="close" aria-label="Close" data-action="close">'+icon('cross')+'</button><h2 id="heading">'+title+'</h2>'+body;
  by('sheet').scrollTop=0;focusDefault()
}
function close(){
  dialog='';by('modal').hidden=true;resetKeys();finishPrompt();focusDefault()
}
function closePanel(){if(paused()&&dialog!=='pause')open('pause');else close()}
function doAction(a,btn){
 if(a==='arcade'){location.assign('../arcade/inside.html#g-brick-bot-beef');return}
 const [key,val]=a.split('-');
 if(key==='format'){
   cfg.mode=Number(val==='2');
   if(!cfg.mode)cfg.single=Number(val);
   sync();save();open('mode')
 }else if(key==='bot0'||key==='bot1'){
   choose(key==='bot1'?1:0,Number(val));close();return
 }else if(key==='angle'){
   view.angle=cfg.angle=Number(val);view.snapCamera=view.needsFrame=true;save();open(dialog)
 }else if(key==='layout'){
   cfg.layout=Number(val);save();if(paused())buildControls();open(dialog)
 }else if(['mode','rank','res'].includes(key)){
   cfg[key]=Number(val);save();if(key==='res')resize();else sync();open(dialog)
 }else if(a==='close')closePanel();
 else if(a==='restart')start();
 else if(a==='lobby')lobby();
 else if(a==='full'){
   try{const el=document.documentElement;
    if(full())(document.exitFullscreen||document.webkitExitFullscreen).call(document);else(el.requestFullscreen||el.webkitRequestFullscreen).call(el)
   }catch(e){}
   closePanel()
 }else if(a==='shake'||a==='rumble'||a==='sound'||key==='input'){
   if(a==='rumble')cfg.rumble=!cfg.rumble;
   if(a==='shake')cfg.steady=!cfg.steady;
   if(a==='sound'){cfg.mute=!cfg.mute;setSound()}
   if(key==='input')device=val;
   save();if(paused())buildControls();open(dialog)
 }else open(a);
 if(dialog&&btn&&device==='pad'){const b=by('sheet').querySelector('[data-action="'+a+'"]');if(b)setFocus(b)}
}
function setFocus(el){
 if(nav)nav.classList.remove('nav');nav=el;
 if(el&&device==='pad'){el.classList.add('nav');if(dialog)el.scrollIntoView({block:'nearest'})}
}
function focusDefault(){
 const el=state==='tour'?null:dialog?by('sheet').querySelector('.primary,.on,.row button,.stack button'):state==='lobby'?by('fight'):state==='result'?by('rematch'):null;
 setFocus(el)
}
function navMove(x,y){
 if(!nav||!nav.isConnected){focusDefault();return}
 let i=nav.dataset.cycle;
 if(nav.id==='tourOpen'&&!dialog){setFocus(y<0?by('fight'):by('stageName'));return}
 if(nav.id==='stageName'&&!dialog&&y>0){setFocus(by('tourOpen'));return}
 if(!dialog&&i!=null){
   if(y&&((+i===2&&y<0)||(+i!==2&&y>0))){setFocus(by('fight'));return}
   if(x&&(+i===2||(+i===0&&x<0)||(+i===1&&x>0))){cycle(+i,x);return}
   if(x){setFocus(by('fight'));return}
 }
 if(dialog&&y&&dialog==='help'&&nav.id==='close'&&by('sheet').scrollTop>0){by('sheet').scrollTop=0;return}
 const rect=nav.getBoundingClientRect();let a=rect.left+rect.width/2,b=rect.top+rect.height/2,score=Infinity,closest=null;
 const box=dialog?'sheet':state==='lobby'?'lobby':'score';
 for(let btn of by(box).querySelectorAll('button')){
   if(btn===nav||btn.disabled||!btn.offsetWidth)continue;
   if(btn.dataset.cycle!=null&&!btn.matches('.name,#stageName'))continue;
   let r=btn.getBoundingClientRect(),dx=r.left+r.width/2-a,dy=r.top+r.height/2-b;
   let forward=x?dx*x:dy*y,across=Math.abs(x?dy:dx);
   if(forward<4||across>forward*3.5)continue;
   let val=forward+across*1.76;
   if(val<score){score=val;closest=btn}
 }
 if(closest){setFocus(closest);fx.play('menu')}
 else if(x&&i!=null)cycle(Number(i),x);
}
function setDevice(type){
 if(type===device)return;
 device=type;if(state==='fight'||state==='intro')buildControls();
 if(device==='pad')focusDefault();else setFocus(null)
}
document.addEventListener('click',e=>{
 if(state==='build')return;
 const b=e.target.closest('button');if(!b){if(e.target===by('modal'))closePanel();return}
 if(b.dataset.finish!=null){if(e.detail===0)queueFinish(+b.dataset.finish);return}
 if(b.dataset.move)return;fx.unlock();
 if(b.id==='tourOpen'){openTour();return}
 if(state==='tour'){
   if(b.id==='tourBack'||b.id==='tourFight')exitTour(b.id==='tourFight');
   if(b.id==='tourPrev'||b.id==='tourNext')tourLevel(b.id==='tourNext'?1:-1);
   return
 }
 if(b.dataset.cycle!=null){
   if(b.classList.contains('name'))open('picker'+b.dataset.cycle);
   else cycle(+b.dataset.cycle,+b.dataset.step);
   return
 }
 if(b.id==='build'){openBuild();return}
 if(b.id==='armor'){armorTest();return}
 if(b.id==='fight'||b.id==='rematch'){start();return}
 fx.play('menu');
 if(b.dataset.open)open(b.dataset.open);
 else if(b.dataset.action)doAction(b.dataset.action,b);
 else if(b.id==='mode')open('mode');
 else if(b.id==='pauseButton')open('pause');
 else if(b.id==='back')lobby();
 else if(b.id==='soundButton'){cfg.mute=!cfg.mute;setSound();save()}
});
function buildControls(){
 releaseTouches();
 let el=by('controls');el.className='';hudMemo=['',''];
 by('finishers').className=(cfg.mode?'split ':'')+(touch()?(cfg.layout?'classic':'sticks'):'shortcuts');
 const kbd=(text)=>'<kbd>'+text+'</kbd>';
 if(touch()){
   let pad=idx=>{
     function key(k,label,name,cl=''){return '<button aria-label="'+name+'" data-move="'+k+'" data-idx="'+idx+'" class="'+cl+'" id="'+(cl||k)+idx+'">'+label+'</button>'}
     return '<div class="touchbar"><div class="padside">'+key('jump',icon('jump'),'Jump')+key('guard',icon('shield'),'Guard')+key('left',icon('left'),'Move left')+key('right',icon('right'),'Move right')+'</div><div class="padside fightpad">'+key('grab','Grab','Grab')+key('burst',icon('bolt')+'<span>0%</span>','Blitz','special')+key('jab','Punch','Punch','jab')+key('smash','Smash','Smash','heavy')+'</div></div>'
   };
   if(cfg.mode)el.className='twin';
   if(cfg.layout===1)el.innerHTML=pad(0)+(cfg.mode?pad(1):'');
   else{
     el.classList.add('floating');
     el.innerHTML=(cfg.mode?[0,1]:[0]).map(i=>'<div class="stickpair">'+stickHTML(i,0)+stickHTML(i,1)+'</div>').join('');
     cfg.ids.forEach((id,i)=>{if(by('stick'+i+'0'))paint(by('stick'+i+'0').parentNode,id)})
   }
 }else{
   const pkeys=[['A D','W','S','F','G','R','H'],['← →','↑','↓','J','K','I','L']],actions=['Move','Jump','Guard','Punch','Smash','Grab','Blitz'];
   const gp=['LS  ↔','LS  ↑','LS  ↓','RS  ↔','RS  ↑','RS  ↓','↓  ↓'];
   function line(keys,p){
     const pad=keys===gp;
     return '<div class="hints'+(pad?' paired':'')+'">'+(p?'<strong>'+p+'</strong>':'')+
       actions.map((s,i)=>'<b>'+kbd(keys[i])+(pad&&i===5?'Throw':s)+'</b>').join('')+'</div>'
   }
   if(cfg.mode&&(device==='keys'||pads.length<2)){el.className='duo';el.innerHTML=line(device==='pad'?gp:pkeys[0],'P1')+line(pkeys[1],'P2')}
   else el.innerHTML=line(device==='pad'?gp:pkeys[0],'')
 }
 hud()
}
const maps=[
 {KeyA:'left',KeyD:'right',KeyW:'jump',KeyS:'guard',KeyF:'jab',KeyG:'smash',KeyH:'burst',KeyR:'grab'},
 {ArrowLeft:'left',ArrowRight:'right',ArrowUp:'jump',ArrowDown:'guard',KeyJ:'jab',KeyK:'smash',KeyL:'burst',KeyI:'grab'}
];
function keypress(e){
 if(state==='build')return;
 let key=e.code;if(e.metaKey||e.ctrlKey||e.altKey||key==='Tab')return;
 if(state==='tour'){
   if(key==='Enter'&&document.activeElement?.closest('#tour button'))return;
   if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Escape','Enter','Space','KeyA','KeyD'].includes(key))return;
   e.preventDefault();if(e.repeat)return;
   if(key==='Escape')exitTour(false);
   else if(key==='Enter'||key==='Space')exitTour(true);
   else if(key==='ArrowLeft'||key==='ArrowRight')tourLevel(key==='ArrowRight'?1:-1);
   else positionTour(key==='KeyA'?-.3:key==='KeyD'?.3:0,key==='ArrowUp'?.25:key==='ArrowDown'?-.25:0);
   return
 }
 if(key==='KeyT'||key==='KeyU'){
   if(!dialog&&paused()&&(key==='KeyT'||cfg.mode)){
     e.preventDefault();if(!e.repeat)queueFinish(key==='KeyU'?1:0)
   }
   return
 }
 if(!(key in maps[0]||key in maps[1]||['Space','Enter','Escape','KeyP'].includes(key)))return;
 fx.unlock();
 if(e.repeat&&(!paused()||dialog)){e.preventDefault();return}
 if(key==='Escape'||key==='KeyP'){
   e.preventDefault();if(e.repeat)return;
   if(dialog)closePanel();else if(paused())open('pause');else if(state==='result')lobby();return
 }
 if(!paused()||dialog){
   if(key==='Space'||key==='Enter'){
     e.preventDefault();
     if(document.activeElement?.matches('button:focus-visible')&&document.activeElement.offsetWidth&&(!dialog||by('sheet').contains(document.activeElement)))document.activeElement.click();
     else if(nav)nav.click();else if(!dialog&&state==='lobby')start();else if(!dialog&&state==='result')start();
   }else if(key.startsWith('Arrow')){
     e.preventDefault();if(!nav)focusDefault();
     navMove(key==='ArrowLeft'?-1:key==='ArrowRight'?1:0,key==='ArrowUp'?-1:key==='ArrowDown'?1:0);
     if(nav){nav.classList.add('nav');nav.focus({preventScroll:true})}
   }
   return
 }
 e.preventDefault();if(device!=='pad'||!cfg.mode)setDevice('keys');
 held[key]=true;
 if(!e.repeat)for(let i=0;i<2;i++)if(maps[i][key])pulses[i][maps[i][key]]=performance.now()+115;
}
window.addEventListener('keydown',keypress);
window.addEventListener('keyup',e=>delete held[e.code]);
// Each active pointer keeps its own player, role, origin and capture. The
// origin follows the thumb beyond the radius, so reversing never needs a lift.
function stickHTML(i,attack){
 const labels=attack?['Smash','Punch','Throw']:['Jump','Move','Guard'];
 return '<div id="stick'+i+attack+'" aria-hidden="true" class="stick '+(attack?'offense':'motion')+'">'+
   '<div class="disc"></div><div class="nub"></div><div class="guide">'+
   '<small>↑ '+labels[0]+'</small><b>'+labels[1]+'</b><em>← &nbsp; →</em>'+
   '<small>↓ '+labels[2]+'</small></div><div class="readout"></div></div>'
}
function resetStick(p){
 p.stick.classList.remove('active');
 p.stick.style.cssText='';
 p.nub.style.transform='';
 p.readout.textContent='';
 if(pulses[p.idx].pair?.owner===p)delete pulses[p.idx].pair;
}
function displayAction(p,key){
 if(p.label===key)return;
 p.label=key;
 p.readout.textContent=({jab:'Punch',grab:'Throw',smash:'Smash',burst:'Blitz',jump:'Jump',guard:'Guard',move:'Move',
   spin:'Cyclone',bomb:'Powerbomb',pile:'Piledriver',upper:'Uppercut',slam:'Sky Slam'})[key]||''
}
function startStick(e){
 const slot=Math.min(cfg.mode?3:1,Math.max(0,Math.floor(e.clientX/innerWidth*(cfg.mode?4:2))));
 const idx=slot>>1,attack=slot&1;
 const stick=by('stick'+idx+attack);
 if(!stick||stick.classList.contains('active'))return;
 const r=stick.offsetWidth*.5;
 const p={idx,attack,stick,r,limit:Math.max(11,Math.min(18,r*.35)),x:e.clientX,y:e.clientY,at:performance.now(),axis:0,
   nub:stick.querySelector('.nub'),readout:stick.querySelector('.readout'),moved:0,swiped:false};
 touchKeys.set(e.pointerId,p);
 by('match').setPointerCapture(e.pointerId);
 stick.classList.add('active');moveStick(p,e)
}
function moveStick(p,e){
 let dx=e.clientX-p.x,dy=e.clientY-p.y,dist=Math.hypot(dx,dy);
 const bound=Math.max(30,p.r*.79);
 p.moved=Math.max(p.moved,dist);
 if(dist>bound){
   p.x+=dx*(1-bound/dist);p.y+=dy*(1-bound/dist);
   dx*=bound/dist;dy*=bound/dist;dist=bound
 }
 p.stick.style.left=p.x+'px';p.stick.style.top=p.y+'px';
 p.nub.style.transform='translate('+dx+'px,'+dy+'px)';
 if(!p.attack){
   const jump=dy<-bound*(p.jump?.31:.51),guard=dy>bound*(p.guard?.31:.50);
   p.axis=Math.sign(dx)*Math.min(1,Math.max(0,(Math.abs(dx)/bound-.14)/.54));
   if(jump&&!p.jump)pulses[p.idx].jump=performance.now()+105;
   if(guard)delete pulses[p.idx].jump;
   p.jump=jump;p.guard=guard;
   rememberLeft(p.idx,p.axis,jump,guard);
   displayAction(p,jump?'jump':guard?'guard':p.axis?'move':'');
   return
 }
 const next=strikeDirection(dx,dy,p.limit,p.move);
 if(next!==p.move){
   p.move=next;
   if(next){p.swiped=true;requestStrike(p.idx,next,p)}
   displayAction(p,next)
 }
}
window.addEventListener('pointerdown',e=>{
 fx.unlock();
 if(e.pointerType==='touch'&&!dialog)setDevice('touch');
 if(e.pointerType==='mouse'&&device==='pad'&&!paused())setDevice('keys');
 if(dialog||!paused()||e.button!==0)return;
 const button=e.target.closest('button');
 if(button?.dataset.finish!=null){
   e.preventDefault();queueFinish(+button.dataset.finish);return
 }
 if(button?.dataset.move){
   e.preventDefault();button.setPointerCapture(e.pointerId);
   const {idx,move}=button.dataset;
   touchKeys.set(e.pointerId,{idx:+idx,move,button});pulses[+idx][move]=performance.now()+93;
   button.classList.add('held')
 }else if(!button&&touch()&&!cfg.layout&&by('match').contains(e.target)){
   e.preventDefault();startStick(e)
 }
},{passive:false});
window.addEventListener('pointermove',e=>{
 const p=touchKeys.get(e.pointerId);
 if(!p?.stick)return;
 e.preventDefault();moveStick(p,e)
},{passive:false});
function lift(e){
 const p=touchKeys.get(e.pointerId);if(!p)return;
 touchKeys.delete(e.pointerId);
 if(p.stick){
   if(e.type==='pointerup'){
     // Some touchscreens coalesce a very quick swipe into down and up.
     moveStick(p,e);
     if(p.attack&&!p.swiped&&!p.move)requestStrike(p.idx,'jab',p);
     // Let the command survive a flick without retaining the DOM pointer.
     if(pulses[p.idx].pair?.owner===p)pulses[p.idx].pair.owner=null
   }
   resetStick(p)
 }else p.button.classList.remove('held')
}
for(let evt of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(evt,lift,true);
window.addEventListener('contextmenu',e=>e.preventDefault());
function poll(){
 const prevCount=pads.length;let list=[];
 try{list=Array.from(navigator.getGamepads?.()||[]).filter(Boolean)}catch(e){}
 if(list.length<pads.length&&paused()&&!dialog)open('pause');
 pads=[];
 list.slice(0,2).forEach((g,i)=>{
   let p=g.buttons.map(b=>b.pressed||b.value>.48);
   p[14]=p[14]||g.axes[0]<-.44;p[15]=p[15]||g.axes[0]>.44;
   p[12]=p[12]||g.axes[1]<-.62;p[13]=p[13]||g.axes[1]>.62;
   let prev=lastPads[i]||[],press=n=>p[n]&&!prev[n];pads[i]=p;
   lastPads[i]=p;
   p.strike=strikeDirection(g.axes[2]||0,g.axes[3]||0,.51,prev.strike);
   const strikeEdge=p.strike&&p.strike!==prev.strike;
   const live=!dialog&&paused();
   p.punch=!!(live&&p.strike==='jab'&&(strikeEdge||prev.punch));
   if(state==='tour'){
     if(press(1)||press(9))exitTour(false);
     else if(press(0))exitTour(true);
     else if(press(4)||press(5)||press(14)||press(15))tourLevel(press(4)||press(14)?-1:1);
     else positionTour(Math.abs(g.axes[2])>.2?g.axes[2]*.034:0,Math.abs(g.axes[3])>.2?-g.axes[3]*.027:0);
     return
   }
   if(state==='build'){
     if(press(1)||press(9))workshop.close();
     else if(press(0))workshop.toggle();
     else if(press(2))workshop.toggleExplode();
     else if(press(3))workshop.replay();
     else if(press(4)||press(5))workshop.cycle(press(4)?-1:1);
     else if(press(6)||press(7))workshop.seek(workshop.count+(press(7)?1:-1));
     else if(press(10))workshop.reset();
     else if(press(11))workshop.nextSpeed();
     else if(press(12)||press(13))workshop.zoomBy(press(12)?.25:-.25);
     else if(press(14)||press(15))workshop.turn(press(14)?-.32:.32);
     if(Math.abs(g.axes[2])>.2||Math.abs(g.axes[3])>.2)workshop.pan(g.axes[2]*.012,g.axes[3]*.012);
     return
   }
   if(!p.some((v,n)=>press(n))&&!(live&&strikeEdge))return;
   setDevice('pad');fx.unlock();
   if(!dialog&&paused()){
     if(press(9)||press(4))open('pause');
     else{
       if(press(6))queueFinish(i);
       if(press(12))pulses[i].jump=performance.now()+105;
       if(press(13))delete pulses[i].jump;
       if(strikeEdge)requestStrike(i,p.strike,null);
       ['jump','guard','jab','smash',null,'burst',null,'grab'].forEach((key,n)=>{if(key&&press(n))pulses[i][key]=performance.now()+106});
     }
     return
   }
   if(dialog||state==='lobby'||state==='result'){
     if(press(1)||press(9)){if(dialog)closePanel();else if(state==='result')lobby();return}
     if(press(0)){if(!nav)focusDefault();nav?.click();return}
     if(!dialog&&state==='lobby'){
       if(press(8)){openTour();return}
       if(press(4)||press(5)){cycle(2,press(4)?-1:1);return}
       if(press(2)){cycle(i,1);return}if(press(3)){open('settings');return}
     }
     if(press(12)||press(13)||press(14)||press(15))navMove(press(14)?-1:press(15)?1:0,press(12)?-1:press(13)?1:0)
   }
 });
 lastPads.length=list.length;
 if(paused()&&cfg.mode&&device==="pad"&&prevCount!==pads.length)buildControls();
}
// Right-hand gestures use the same dead zone and directional hysteresis on
// glass and gamepads. Only punches repeat while the stick remains deflected.
function strikeDirection(x,y,limit,prev){
 const d=Math.hypot(x,y);
 if(d<limit*.58)return '';
 const next=Math.abs(x)>Math.abs(y)?'jab':y<0?'smash':'grab';
 if(d<limit||prev&&next!==prev&&Math.max(Math.abs(x),Math.abs(y))<Math.min(Math.abs(x),Math.abs(y))*1.29)return prev||'';
 return next
}
function rememberLeft(i,axis,jump,guard){
 if(axis||jump||guard)pulses[i].lead={axis,jump,guard,at:performance.now()}
}
function requestStrike(i,move,owner){
 const p=pulses[i],now=performance.now();
 p.pair={move,owner,at:now,left:p.lead&&now-p.lead.at<=84?p.lead:null};
}
function resolvePair(i,out,now){
 const p=pulses[i],q=p.pair;
 if(!q)return;
 if(now-q.at>420||now>q.expires){delete p.pair;return}
 if(!q.action){
   // Accept either thumb first. A short late window lets one user gesture
   // arrive as separate pointer events, even if one thumb is already up.
   if(p.lead&&p.lead.at>=q.at)q.left=p.lead;
   const {axis=0,guard=false,jump=false}=q.left||{};
   const bothDown=q.move==='grab'&&guard,bothUp=q.move==='smash'&&jump;
   if(q.move!=='jab'&&!bothDown&&!bothUp&&now-q.at<76)return;
   const actor=fight.bots[i];
   q.action=bothDown&&actor.energy>=100?'burst':q.move;
   q.axis=bothDown?0:axis;
   q.expires=now+58;
   const facing=q.axis*actor.dir;
   if(q.owner)displayAction(q.owner,q.action==='grab'?(facing>.25?'spin':facing<-.25?'pile':'bomb'):
      q.action==='smash'?(bothUp||!actor.grounded?'slam':facing>.25?'upper':'smash'):q.action);
 }
 // The down-down command spends at most one charge. Its throw fallback
 // must not also fire while the meter is returning to zero.
 out[q.action]=true;
 if(q.action!=='jab'){
   out.axis=q.axis;out.guard=false;
   if(q.action!=='smash')out.jump=false
 }
}
function inputs(){
 const now=performance.now();
 return [0,1].map(i=>{
  const out={};
  for(let key in pulses[i])if(typeof pulses[i][key]==='number'&&pulses[i][key]>now)out[key]=true;
  for(let k in maps[i])if(held[k])out[maps[i][k]]=true;
  if(!i&&!cfg.mode)for(let k in maps[1])if(held[k])out[maps[1][k]]=true;
  let axis=0,jump=false;
  for(const p of touchKeys.values()){
    if(p.idx!==i)continue;
    if(!p.stick){out[p.move]=true;continue}
    if(!p.attack){axis=p.axis;jump=p.jump;if(p.guard)out.guard=true;continue}
    if(!p.swiped&&!p.move&&now-p.at>=(p.moved<6?115:190)){
      p.swiped=true;p.move='jab';displayAction(p,'jab')
    }
    if(p.move==='jab')out.jab=true
  }
  let g=pads[i];
  if(g){
   ['jump','guard','jab','smash',null,'burst','guard','grab'].forEach((key,k)=>{if(key&&g[k])out[key]=true});
   if(g[14])out.left=true;if(g[15])out.right=true;
   if(g[13])out.guard=true;
   if(g.punch)out.jab=true;
   if(g[12])jump=true
  }
  // A held trigger may guard but must never dispatch a new finisher.
  if(out.finish&&eligible(i))return {finish:true,axis:0};
  delete out.finish;
  out.axis=((out.right?1:0)-(out.left?1:0))||axis;
  rememberLeft(i,out.axis,jump||out.jump,out.guard);
  resolvePair(i,out,now);
  return out
 })
}

let renderAt=-1000,slowFrames=0;
function tick(now){
 if(document.hidden){then=now;requestAnimationFrame(tick);return}
 if((state==='lobby'||state==='result')&&!dialog&&now-renderAt<(view.r?30:50)){requestAnimationFrame(tick);return}
 if(view.r&&!dialog&&cfg.res<2&&renderAt>0&&now-renderAt>250)slowFrames++;
 else slowFrames=0;
 if(slowFrames>=3){view.software();cfg.res=0;slowFrames=0}
 renderAt=now;
 let dt=Math.max(0,Math.min((now-then)*.001,.08));then=now;
 poll();
 if(state==='tour'){
   view.time+=dt;tourTime+=dt;fight.terrain.tick(dt);
   venueCamera(view,fight,view.time,cfg.steady?1.42:tourTime,tourX,tourY);
   fx.venue?.(cfg.stage,view.time,'tour');
   requestAnimationFrame(tick);return
 }
 if(state==='build'){
   fx.venue?.(cfg.stage,view.time,'off');
   view.fitAssembly(workshop);workshop.step(dt);view.assemble(dt,workshop,cfg.steady);
   requestAnimationFrame(tick);return
 }
 if(!dialog){
   elapsed+=dt;
   if(state==='lobby')for(let b of fight.bots)b.size+=(Battle.sizeAt(b.hp)-b.size)*(1-Math.exp(-dt*10));
   if(state==='intro'&&elapsed>=.94){state='fight';elapsed=0;fx.play('fight');by('callout').textContent='FIGHT!'}
   if(state==='fight'){
     if(elapsed>.4&&by('callout').textContent)by('callout').textContent='';
     let control=fight.finisher||fight.pending?[{},{}]:inputs();
     dt=fight.filmDelta(dt);acc+=dt;
     while(acc>=1/120&&state==='fight'){fight.advance(1/120,control);acc-=1/120}
     // Consume the substep remainder during the scripted shot so a 0.19x
     // fall can animate on every display frame without changing combat timing.
     if(state==='fight'&&fight.finisher&&acc>1e-8){fight.advance(acc,control);acc=0}
     hud()
   }else if(state==='ko'){
     if(elapsed>1.22)by('callout').textContent='K.O.!';
     dt=fight.filmDelta(dt);
     fight.finish(dt);if(elapsed>(fight.finisher?2.54:1.54))finish()
   }
 }
 if(!dialog||view.needsFrame)view.frame(dialog?0:dt,fight,state,cfg.steady,touch());view.needsFrame=false;
 fx.venue?.(cfg.stage,view.time,dialog||state==='result'?'off':state==='lobby'?'lobby':'fight');
 requestAnimationFrame(tick)
}
window.addEventListener('resize',resize);
window.addEventListener('blur',()=>{resetKeys();if(!dialog&&paused())open('pause')});
document.addEventListener('visibilitychange',()=>{if(document.hidden){fx.stop();if(!dialog&&paused())open('pause')}});
async function boot(){
  try{
    await window.loadVenues();
    ready()
  }catch(err){
    console.error(err);
    by('loading').innerHTML='Arena could not load<button class="glass" id="retryLoad">Retry</button>';
    by('retryLoad').onclick=()=>location.reload()
  }
}
boot()
})();
