let throttle=0,wheel=0,showCar=hero,showYaw=-2.26,menuId='',mapTimer=0,screenTimer=0,touchID=null,zoom=1,audioCtx,sound=true,master,rumble,siren,noise,engine,whine,engineGain,sirenGain,skidGain;
const decoded={};
function resetTouch(){wheel=throttle=0;touchID=null;if(headless)return;pe('stick').style.transform='';document.querySelectorAll('.held').forEach(b=>b.classList.remove('held'))}
function notify(t,d=2.1){if(headless)return;pe('alert').textContent=t;alertTime=Ae+d}
function screen(id){
 menuId=id;document.body.dataset.page=id;pe('panel').hidden=id==='play'||id==='track';pe('hud').hidden=id!=='play';pe('panel').className='';pe('panel').replaceChildren();pe('panel').scrollTop=0
}
function panelUI(id,head,buttons,cls=''){
 const was=!headless&&menuId===id&&document.activeElement?.textContent?.slice(0,7);screen(id);const root=pe('panel');root.className=cls;root.innerHTML=head;
 let nav=document.createElement('div');nav.className='choices';root.appendChild(nav);
 for(let [name,act,className] of buttons){
   const b=document.createElement('button');b.textContent=name;b.className=className||'';
   b.onclick=()=>{soundOn();kr('tap1',.34);act()};nav.appendChild(b)
 }
 // On a controller there is always a selected button, and it stays put when a menu redraws.
 if(padUsed)([...nav.children].find(b=>was&&b.textContent.startsWith(was))||menuPick(root))?.focus({focusVisible:true})
}
const heading=(small,title,text='')=>'<small>'+small+'</small><h2>'+title+'</h2>'+(text?'<p>'+text+'</p>':'');
const logo='<small>J-DAWGS INDUSTRIES &nbsp; / &nbsp; TEST GAME, STILL IN PROGRESS</small><h1><span>HUSTLE CITY:</span><em>GONE IN <i>62</i> SECONDS</em></h1>';
function showcase(car){
 for(let c of B)c.visible=false;
 showCar=car;restoreCar(car,menuPos,0);ie=null;showYaw=-2.31
}
function main(cover=false){
 if(proof.on)proofEnd();
 clearRun();started=ln=arcadeRace=false;mode=cover?'cover':'menu';showcase(hero);
 if(headless)return;
 if(renderer?.cpu)resize();
 panelUI(mode,logo+(cover?'<p>For adults 18+ &nbsp; / &nbsp; Vehicle theft, police chases and gunfire</p>'+(onXbox&&!padSeen?'<p><b>Xbox:</b> press A on Full screen first. Then hold the ☰ Menu button until Edge offers <b>Use game controls</b>, and choose it.</p>':''):'<p>'+record.done+' / 25 delivered &nbsp; · &nbsp; $'+record.cash.toLocaleString('en-US')+'</p>'),
 cover?[...(onXbox&&!document.fullscreenElement?[['1. Full screen',goFull,'wide']]:[]),['I am 18 or older',()=>main(),'primary wide'],['I’m under 18',()=>panelUI('age',heading('Hustle City','Adults only','This game is intended for ages 18 and up.'),[]),'wide']]:
 [[record.done===25?'The collection':record.done?'Continue  /  '+jobs[record.done].name:'Start story',record.done===25?()=>book(main):brief,'primary wide'],
 ['Free race',()=>select(24)],['Police chase',()=>{if(raceHeat<3)raceHeat=3;heatMenu(main)}],['Car list',()=>book(main)],['Crash test',crashTrial],['Realism check',()=>renderer.cpu?settings(main):proofOpen()],['Chop shop',()=>launchRun(0,'practice')],['Controls',()=>help(main)],['Options',()=>settings(main)]],'home')
}
function book(back){
 panelUI('book',heading('The contract  /  '+record.done+' of 25','The car list')+
 '<div id="records">'+jobs.map(q=>'<div class="row '+(q.id===record.done?'current':q.id<record.done?'done':'')+'"><b>'+String(q.id+1).padStart(2,0)+'</b><span><strong>'+q.name+'  /  '+q.car.modelName+'</strong><small>'+q.site+'</small></span><b>'+(q.id<record.done?(record.elapsed[q.id]<=62?'★ ':'')+record.elapsed[q.id].toFixed(1)+'s':q.id===record.done?'NEXT':'')+'</b></div>').join('')+'</div>',[[record.done===25?'Drive Eleanor':'Track next',()=>{if(started&&stage!=='finish')resume();else if(record.done===25)launchRun(24,'free',24);else {clearRun();started=false;brief()}},'primary'],['Back',()=>back()]]);
 let list=pe('records');list.scrollTop=lt(0,record.done-1)*list.scrollHeight/25
}
function brief(){
 const q=jobs[record.done];if(!q)return main();
 mode='select';showcase(q.car);showYaw=-2.13;
 panelUI('select',heading('Job '+(q.id+1)+' / 25   ·   '+chapter[Math.floor(q.id/5)],q.name+'  /  '+q.car.modelName,(q.id%5===0?directions[q.id/5]+' ':'')+q.tip+'<br><b>'+q.site+' &nbsp; → &nbsp; '+q.yard.label+'</b> &nbsp; · &nbsp; '+q.heat+'★ heat &nbsp; · &nbsp; $620 within 62s<br><b>+$375</b> &nbsp; '+sideOrder(q)),[['Crew',crew],['Take job',()=>launchRun(q.id),'primary'],['List',()=>book(brief)],['Menu',()=>main()]],'pick')
}
function crew(){
 panelUI('crew',heading('Your radio team','Pick a partner','Choose one perk for the next run.'),pilotNames.map((n,i)=>[(record.pilot===i?'✓ ':'')+n+' · '+perks[i],()=>{record.pilot=i;save();brief()},'wide']).concat([['Back',brief,'wide']]))
}
function paintName(c){
 const r=c>>16&255,g=c>>8&255,b=c&255,M=lt(r,g,b),m=jt(r,g,b),d=M-m,l=(M+m)/2;if(l<30&&d<26)return 'Black';if(d<24)return l>200?'White':l>95?'Silver':'Charcoal';
 const h=((M===r?(g-b)/d:M===g?2+(b-r)/d:4+(r-g)/d)*60+360)%360,n=h<14||h>=345?'red':h<40?'orange':h<66?(l>200?'cream':'yellow'):h<100?'lime':h<165?'green':h<200?'teal':h<255?'blue':h<305?'violet':'burgundy';
 return (l<62?'Dark ':'')+(l<62?n:n[0].toUpperCase()+n.slice(1))
}
// Free race police. Every choice is its own button, on the car screen, in Pause and in Options.
const heatText=()=>({0:'None at all',1:'Only if you speed or crash into things',3:'On you from the start at 3 stars, with roadblocks and the helicopter',4:'On you from the start at 4 stars, with spike strips too',5:'On you from the start at 5 stars, everything they have'})[raceHeat]+(raceSafe?'. You cannot be wrecked or busted.':'.');
const heatButtons=back=>[[0,'No police'],[1,'Earn stars'],[3,'Start at 3 ★'],[4,'Start at 4 ★'],[5,'Start at 5 ★']].map(([h,name])=>[name,()=>{raceHeat=h;back()},'heat'+(raceHeat===h?' on':'')]).concat([[raceSafe?'Can’t lose: On':'Can’t lose: Off',()=>{raceSafe=!raceSafe;back()},'heat'+(raceSafe?' on':'')]]);
function heatMenu(back){const again=()=>heatMenu(back);panelUI('heat',heading('Free race','Police',heatText()),[...heatButtons(again),[started&&ln?'Start the chase now':'Drive now',()=>{const live=started&&ln&&ie;if(live){resume();for(const c of cops)c.visible=false;hot=false;if(raceHeat>1){raceFrom=1e9;chase(raceHeat,5);notify(raceHeat+' STARS  /  They are coming',2)}}else launchRun(24,'free',24)},'primary'],['Back',back]],'race')}
function select(n){
 mode='select';started=false;clearRun();const q=jobs[n],c=q.car;showcase(c);
 panelUI('select',heading('Motor pool  /  '+(n+1)+' of 25  ·  Drag to rotate',q.name+'  /  '+c.modelName,(c.own?.name||paintName(q.paint)+' paint')+'  &nbsp; · &nbsp; '+c.wheelFinish.toLowerCase()+' &nbsp; · &nbsp; '+c.tuneHC.kg+' kg &nbsp; · &nbsp; '+topShown(c.lineName)+' mph on Route 62<br><b>Police: '+heatText().replace(/^./,v=>v.toLowerCase())+'</b>'),
 [['‹ Prev',()=>select((n+24)%25)],['Drive',()=>launchRun(n,'free',n),'primary'],['Next ›',()=>select((n+1)%25)],['Menu',()=>main()],...heatButtons(()=>select(n)),['Skin  /  '+(skinNow.get(c)||'Factory paint'),()=>{nextSkin(q);select(n)},'half'],['Try a skin picture',()=>loadSkin(q,()=>select(n)),'half'],['Load a real 3D model  (.glb)',()=>loadModel(q,()=>select(n)),'half']],'pick race')
}
function help(back){
 panelUI('help',heading('Driver handbook','Controls','Steal the marked car and follow the mint arrows. Slow below 30 mph inside the apron to seal the bay. A delivery within 62 seconds earns $620 extra. Near misses, jumps and takedowns refill nitrous and pay cash. You get a head start before the first patrol. To lose the police, break their line of sight and stay gone until the stars clear. Three stars bring roadblocks and the air unit, four bring spike strips. Stars climb the longer they keep you in sight. In Free race, speeding and collisions bring the police, or open Police chase on the main menu to start at 3, 4 or 5 stars.')+
 '<p><b>Touch</b> &nbsp; Move or steer with the pad. Tap STEAL and then TAP inside the green band. Use GAS, BRAKE, SLIDE and N₂O. Drag the view to look around. Tap the radar for a city map.</p><p><b>Keyboard</b> &nbsp; WASD or arrows to move. E or F to steal, confirm or exit. Space to slide, N to boost, V for camera (chase, bumper, roof, cockpit), C to look back, Q to fire, R to switch weapon. M for map and P to pause.</p><p><b>Controller</b> &nbsp; Left stick to steer, RT gas, LT brake. A to steal, confirm or exit. B to slide, Y to boost, X to fire, LB to look back, RB for camera (weapon on foot), View for map, Menu to pause. In menus use the D-pad, A and B.</p><p><b>Xbox</b> &nbsp; Open the game in Edge, choose Full screen, then hold the Menu button and pick Use game controls.</p>',[['Back',()=>back(),'primary wide']])
}
const screenNames=['Auto','720p','1080p','1440p','4K'],screenRows=[0,720,1080,1440,2160];
function settings(back){
 const again=()=>settings(back);
 panelUI('options',heading('System','Options',renderer.cpu?'Compatibility graphics · WebGL 2 unavailable':'WebGL 2 · '+(software?'Software renderer':'Adaptive resolution available')),
 [['Sound  /  '+(sound?'On':'Off'),()=>{sound=!sound;if(sound)soundOn();again()}],
 ['Speakers  /  '+earNames[ears()],()=>{setEars((ears()+1)%3);again()}],
 ['Load a skin pack',()=>loadPack()],
 ['Sound check',()=>{const b=[...pe('panel').querySelectorAll('button')].find(q=>/^(Sound check|From )/.test(q.textContent));earCheck(v=>{if(b.isConnected)b.textContent=v?'From '+v:'Sound check'})}],
 ['Detail  /  '+['Low','Auto','High'][quality],()=>{quality=(quality+1)%3;renderScale=software?.64:1;fx=[0,matchMedia('(pointer:coarse)').matches?1:2,2][quality];applyLook();resize();again()}],
 ['Resolution  /  '+screenNames[screenRes]+(screenRes||!onTV?'':' (1080p)'),()=>{screenRes=(screenRes+1)%5;renderScale=1;try{localStorage.setItem('hustle62-screen',screenRes)}catch{}resize();again()}],
 [document.fullscreenElement?'Leave full screen':'Full screen',()=>document.fullscreenElement?document.exitFullscreen().then(again):goFull()],
 ['Free race light  /  '+scenes[freeScene].label,()=>{freeScene=(freeScene+1)%scenes.length;if(!started||mode!=='story')setScene(freeScene);draw(.016);again()}],
 ['Free race police',()=>heatMenu(again)],
 ['Back',()=>back(),'primary'],...(!started&&record.done?[['Reset list',()=>panelUI('reset',heading('This browser','Reset all 25?','This clears your delivery list and earnings.'),[['Keep progress',again,'primary'],['Reset progress',()=>{record=fresh();save();main()}]]),'wide']]:[])])
}
function pause(){
 if(crashWorld.trial||!started||stage==='finish'||stage==='fail')return;
 paused=true;stopKeys();panelUI('pause',heading('Hustle City  /  '+district(Mn()),'Paused',ln?'Free race  /  Story progress protected':job.name+' · '+job.yard.label+'  /  '+(practice?'Practice':record.done+' deliveries saved')),
 [['Resume',resume,'primary wide'],['City map',bigMap],...(ln?[['Police stars',()=>heatMenu(pause)]]:[]),[ln?'Change car':'Car list',ln?()=>select(job.id):()=>book(pause)],['Controls',()=>help(pause)],['Options',()=>settings(pause)],['Restart run',restart],['Main menu',()=>main()]])
}
function resume(){paused=false;screen('play');updateHUD(true)}
function restart(){launchRun(job.id,mode,job.id)}
function showReceipt(){
 paused=true;
 let last=record.done===25&&!practice;
 const title=last?'Eleanor is yours':job.name+' delivered';
 const detail=practice?'Practice complete. Your list is unchanged.':('$'+award.toLocaleString('en-US')+' paid &nbsp; · &nbsp; '+clock.toFixed(2)+' s &nbsp; · &nbsp; '+Ii(xi(ie))+'% body<br>'+(clock<=62?'$620 time bonus included. ':'')+(runStats.bonus?'$375 crew bonus included. ':'')+(runStats.style?'$'+runStats.style.toLocaleString('en-US')+' style. ':'')+(last?'$5,000,000 list bonus included. ':'')+(savedOK?'Progress saved.':'Browser storage unavailable. Keep this tab open.'));
 panelUI('receipt',heading(job.yard.label+'  /  '+(practice?'Chop shop':record.done+' of 25'),title,detail),
 [[practice?'Try again':last?'Drive Eleanor':'Next job',()=>{if(practice)restart();else if(last)launchRun(24,'free',24);else {clearRun();started=false;brief()}},'primary wide'],['Car list',()=>book(showReceipt)],['Main menu',()=>main()]])
}
function showFailure(){
 paused=true;panelUI('failed',heading('Run over',finishName,'Your completed deliveries and cash are safe.'),[['Retry',restart,'primary'],['Main menu',()=>main()]])
}
function wu(){main()}function Ri(){stopKeys()}function op(){}function hcMode(){if(!headless)screen('track')}
function zn(id,u,g,b,y){panelUI('crashes',heading('Hustle City  /  Test track',g)+b,y)}
function nextCamera(){if(ie){camMode=(camMode+1)%4;notify(camNames[camMode],.8)}}
function nextWeapon(){S.street.current=(S.street.current+1)%4;notify(weapons[S.street.current],1)}
const weapons=['SMG','Carbine','Rifle','Sawed-off'];
function drawMap(full=false){
 const canvas=pe(full?'mapFull':'radar'),g=canvas.getContext('2d'),w=canvas.width;
 const p=Mn(),scale=full?w/1500:w/lerp(250,430,Dt(groundSpeedHC()/70,0,1));g.fillStyle='#0e1a2b';g.fillRect(0,0,w,w);g.save();g.translate(w/2,w/2);g.scale(scale,scale);
 if(!full){g.rotate(ie?camYaw:rt);g.translate(-p.x,-p.z)}
 const line=(pts,col,width)=>{
   if(!pts.length)return;
   g.strokeStyle=col;g.lineWidth=width;g.lineCap='round';g.lineJoin='round';g.beginPath();
   for(const q of pts)g.lineTo(q.x,q.z);g.stroke()
 };
 const circle=(p,color,r)=>{g.fillStyle=color;g.beginPath();g.arc(p.x,p.z,r,0,Ke*2);g.fill()};
 g.fillStyle='#17303f';g.fillRect(-900,540,1800,900);g.fillStyle='#22352f';g.fillRect(-900,-900,1800,1436);g.fillStyle='#263444';g.fillRect(-530,-532,1060,1064);
 for(const r of roads)line([r.a,r.b],r.loop||r.gate?'#8a7a45':'#536272',r.width*.76);
 if(spikes)circle(spikes,'#ff8a3c',full?14:7);if(blockade)circle(blockade.at,'#ff3c3c',full?15:8);
 if(full){
   g.font='bold 34px Arial';g.fillStyle='#ced9e6';g.textAlign='center';
   for(let [name,x,z] of [['NORTH WORKS',65,-414],['KILN',-406,-53],['CROWN',63,74],['MARQUEE',407,53],['STARTER QUAY',-90,415],['ROUTE 62',300,-640],['HARBOR SPAN',300,650]])g.fillText(name,x,z)
 }
 line(route,'#60f5bd',full?7:3.7);
 for(const a of yards){circle(a.p,'#071b26',full?16:6);circle(a.p,'#5efcbc',full?10:3.8)}
 for(let c of B)if(c.visible&&c!==ie&&!c.burnt){
    if(c.cop&&hot)circle(c.position,'#ff5959',full?9:5);
    else if(!full&&Un(p,c.position)<120)circle(c.position,'#d6e0e3',1.44)
 }
 const dest=goalPoint();if(dest){circle(dest,'#161c2b',full?18:8);circle(dest,'#ffdf43',full?13:5)}
 g.translate(p.x,p.z);g.rotate(-(ie?ie.rotation.y:rt));let r=full?19:9;
 g.beginPath();g.moveTo(0,-r);g.lineTo(r*.72,r*.77);g.lineTo(0,r*.49);g.lineTo(-r*.72,r*.77);g.closePath();g.fillStyle='white';g.fill();g.restore()
}
function bigMap(){
 if(!started||stage==='finish'||stage==='fail')return;paused=true;stopKeys();refreshPath();
 panelUI('map',heading(district(Mn()),'Hustle City')+'<canvas width="840" height="840" id="mapFull"></canvas><small>'+(ln?'Tap a street to set a route':job.name+' → '+job.yard.label)+' · Mint dots mark chop shops</small>',[['Resume',resume,'primary wide']]);drawMap(true);
 pe('mapFull').onclick=e=>{if(!ln)return;let r=e.target.getBoundingClientRect();freeMark=snap(point(((e.clientX-r.x)/r.width-.5)*1500,((e.clientY-r.y)/r.height-.5)*1500)).p;refreshPath();drawMap(true)}
}
function updateHUD(force=false){
 if(force){refreshPath();mapTimer=screenTimer=0}
 if(Ae>=mapTimer||force){drawMap();mapTimer=Ae+.093}
 if(Ae>=screenTimer||force){
   const car=ie||nearby(),goal=goalPoint(),distance=Ii(distPath(route)),drive=!!ie,lot=stage==='seek';
   const txt=(id,v)=>{if(pe(id).textContent!==String(v))pe(id).textContent=v};
   txt('district',(ln?'FREE RACE':practice?'PRACTICE':String(job.id+1).padStart(2,0)+' / 25')+'  ·  '+district(Mn()));
   txt('crewTask',stage==='run'&&!practice&&stolen&&ie===job.car?(metOrder(job)?'✓ ':'')+sideOrder(job):'');
   txt('title',stage==='finish'?'Bay secured':stage==='fail'?finishName:ln?snap(Mn()).r.name:(lot||stage==='lock'||ie!==job.car?'Steal '+job.name:job.yard.label));
   const police=hot?(headStart()>0?'Head start '+Math.ceil(headStart())+'s':Ae-trapLast<.9&&caught>.4?'BOXED IN  /  Ram out '+Math.ceil(bustTime()-caught)+'s':loss>.6?'Out of sight '+Math.ceil(lossTime(heat)-loss)+'s':patrolGap<400?'Patrol '+Ii(patrolGap)+' m back':'Break their sight')+' · ':'';
   txt('subtitle',police+(ln?(goal?distance+' m':'Open streets'):stage==='finish'?'Door closing':stage==='run'&&ie===job.car?(distance<29?'Brake under 30 mph':distance+' m to bay'):(nearby()===job.car&&!ie?padUsed?'Press A to steal':'Tap STEAL or press E':job.site+' · '+distance+' m')));
   txt('clock',stolen&&!practice?clock.toFixed(1)+' / 62':'');
   const st=pe('stars'),n=hot?heat:0;if(st.dataset.n!==String(n)){st.dataset.n=n;st.innerHTML=n?'<i>'+'★'.repeat(n)+'</i>'+'★'.repeat(5-n):''}st.classList.toggle('lost',hot&&loss>.6);st.classList.toggle('on',hot);
   pe('mphBar').style.transform='scaleX('+Dt(groundSpeedHC()/lt(40,(motorHC[ie?.lineName]||[0,0,80])[2]),0,1.12)/1.12+')';pe('mphBar').classList.toggle('red',(Fe.rpm||0)>6200||Hs);
   pe('letter').className=introT>0?'on':'';if(introT>0)pe('letter').innerHTML='<small>'+String(job.id+1).padStart(2,0)+' / 25  ·  '+chapter[Math.floor(job.id/5)]+'</small><b>'+job.name+'</b><span>'+job.car.modelName+'  /  '+job.site+'</span>';
   if(Ae>alertTime)txt('alert','');if(stage==='lock')txt('subtitle','Tap when the line is in the green');
   txt('act',stage==='lock'?'TAP':drive?'EXIT':car?'STEAL':'ENTER');txt('gun',weapons[S.street.current]);
   txt('model',ie?.modelName||'On foot');txt('mph',Ii(groundSpeedHC()*2.23694));txt('gear',nt<-.15?'R':Fe.gear||1);
   txt('legend',onXbox&&!padSeen?'Controller not in the game yet: hold ☰ Menu and choose Use game controls':padUsed?(stage==='lock'?'A  /  PRESS IN THE GREEN':drive?'RT gas   ·   LT brake   ·   B slide   ·   Y boost   ·   A exit   ·   LB look back   ·   RB camera   ·   View map':'Left stick move   ·   Right stick look   ·   A steal   ·   RT or X fire   ·   RB weapon   ·   ☰ pause'):stage==='lock'?'E  /  TAP IN GREEN':drive?'WASD drive   ·   Space slide   ·   N boost   ·   E exit   ·   V camera   ·   M map':'WASD move   ·   Drag to look   ·   E steal   ·   Q fire   ·   P pause');
   pe('boost').value=boost;pe('bodyHP').value=drive?xi(ie):100;pe('gauge').hidden=!drive;
   for(let k of ['nitro','gas','brake','hand','camera'])pe(k).hidden=!drive;
   pe('gun').hidden=drive;pe('reticle').hidden=drive&&!fireHeld&&!kt.q;
   pe('lock').hidden=stage!=='lock';screenTimer=Ae+.065
 }
 if(stage==='lock')pe('sweep').style.left=100*lockPointer+'%';
 const dest=goalPoint(),marker=pe('goal');marker.hidden=!dest||stage==='finish'||stage==='lock'||stage==='fail'||Un(Mn(),dest)<5;
 if(!marker.hidden){
   let u=dest.clone();u.y=3.4+groundAt(u.x,u.z);u.project(e);marker.hidden=u.z>1||ot(u.x)>1||ot(u.y)>1;
   marker.style.left=Dt((u.x+1)*50,9,91)+'%';marker.style.top=Dt((1-u.y)*50,24,81)+'%';marker.textContent=ln?'PIN':ie===job.car?'BAY':job.name
 }
}
function resizeGame(){if(renderer)resize()}
function wire(){
 const bind=(id,fn)=>pe(id).onclick=fn;
 bind('act',latch);bind('pause',pause);bind('map',bigMap);bind('camera',nextCamera);bind('gun',nextWeapon);
 for(let [id,key] of [['gas','w'],['brake','s'],['nitro','n'],['hand',' '],['shoot','q']]){
   const b=pe(id);
   b.onpointerdown=ev=>{ev.preventDefault();b.setPointerCapture(ev.pointerId);b.classList.add('held');kt[key]=true;if(key==='q')shoot()};
   b.onlostpointercapture=b.onpointercancel=b.onpointerup=()=>{b.classList.remove('held');kt[key]=false}
 }
 const pad=pe('pad');
 pad.onpointermove=ev=>{
   if(ev.pointerId!==touchID)return;
   const r=pad.getBoundingClientRect(),x=(ev.clientX-r.x-r.width/2)/(r.width*.38),y=(ev.clientY-r.y-r.height/2)/(r.width*.38),d=lt(1,Hi(x,y));
   pe('stick').style.transform='translate('+x/d*71+'%,'+y/d*71+'%)';
   wheel=Dt(x,-1,1);throttle=ie?0:Dt(-y,-1,1)
 };
 pad.onpointerdown=ev=>{touchID=ev.pointerId;pad.setPointerCapture(touchID);pad.onpointermove(ev)};
 pad.onlostpointercapture=pad.onpointerup=()=>{wheel=throttle=0;touchID=null;pe('stick').style.transform=''};
 let view=pe('view'),last=null;
 view.onpointerdown=ev=>{if(introT>0){introT=0;return}view.setPointerCapture(ev.pointerId);last=[ev.clientX,ev.clientY,ev.pointerId]};
 view.onpointermove=ev=>{
    if(!last||last[2]!==ev.pointerId)return;
    const x=(ev.clientX-last[0])/innerWidth*4.4,y=(ev.clientY-last[1])/innerHeight;
    last=[ev.clientX,ev.clientY,ev.pointerId];
    if(mode==='select'||mode==='menu')showYaw-=x;
    else if(!paused&&started){
       if(ie){camLook-=x;camLift=Dt(camLift+y*8,-1.66,4);viewDrag=1.27}
       else{rt-=x;un=Dt(un+y*1.42,-.16,.68)}
    }
 };
 view.onlostpointercapture=view.onpointerup=()=>last=null;
 const keyName=ev=>({ArrowUp:'w',ArrowDown:'s',ArrowLeft:'a',ArrowRight:'d'})[ev.key]||ev.key.toLowerCase();
 window.addEventListener('keydown',ev=>{
    const key=keyName(ev);if(ev.repeat||ev.ctrlKey||ev.metaKey||ev.altKey)return;
    if(crashWorld.trial){
       if(key==='r')runImpact(crashWorld.trial.kind);
       if(key==='n')runImpact(testOrder[(crashWorld.trial.index+1)%testOrder.length]);if(key==='escape')exitTrack();return
    }
    if(!pe('panel').hidden&&/^Arrow/.test(ev.key)){ev.preventDefault();menuMove(pe('panel'),ev.key==='ArrowRight'?1:ev.key==='ArrowLeft'?-1:0,ev.key==='ArrowDown'?1:ev.key==='ArrowUp'?-1:0);return}
    if(!started){if(key==='escape'&&mode!=='cover')main();return}
    if(paused){if(['escape','p','m'].includes(key)&&!['receipt','failed'].includes(menuId))resume();return}
    if(introT>0&&!['p','escape','m'].includes(key)){introT=0;return}
    kt[key]=true;
    if(key==='p'||key==='escape')pause();if(key==='m')bigMap();
    if(key==='v')nextCamera();if(key==='e'||key==='f')latch();if(key==='r')nextWeapon();
    if([' ','w','s','a','d'].includes(key))ev.preventDefault()
 });
 window.addEventListener('pointerdown',ev=>{if(ev.pointerType!=='mouse'||!onXbox){padUsed=false;document.body.classList.remove('pad')}},true);
 window.addEventListener('keyup',e=>kt[keyName(e)]=false);
 window.addEventListener('resize',resizeGame);
 document.addEventListener('visibilitychange',()=>{if(document.hidden){stopKeys();if(started&&!paused&&!crashWorld.trial)pause();audioCtx?.suspend()}else if(sound)audioCtx?.resume()})
}
// ---- Controller. Every screen can be worked from the pad: D-pad or left stick moves, A chooses, B goes back.
let padDown=[],padUsed=false,padSeen=false,padMove=0,padEdge=()=>false,pad=null;
const onXbox=!headless&&/Xbox/i.test(navigator.userAgent),onTV=onXbox||!headless&&location.hash==='#tv';
function padPoll(){
 let list=[];try{list=[...(navigator.getGamepads?.()||[])]}catch{}
 pad=list.find(p=>p&&p.connected!==false&&p.axes.length>=2&&p.buttons.length>=8)||null;if(!pad){padDown=[];padEdge=()=>false;return}
 padSeen=true;const now=pad.buttons.map(b=>b.pressed||b.value>.5),was=padDown;padDown=now;padEdge=n=>!!now[n]&&!was[n];
 if(now.some(Boolean)||pad.axes.some(a=>ot(a)>.4)){if(!padUsed){padUsed=true;document.body.classList.add('pad')}}
 const root=[proof.side,crashWorld.trial?.hud,proof.drive?null:pe('panel')].find(q=>q&&!q.hidden&&q.isConnected);
 if(!root||started&&!paused&&!crashWorld.trial&&pe('panel').hidden)return;
 // Menus.
 const x=(now[15]?1:0)-(now[14]?1:0)+(ot(pad.axes[0])>.55?Math.sign(pad.axes[0]):0),y=(now[13]?1:0)-(now[12]?1:0)+(ot(pad.axes[1])>.55?Math.sign(pad.axes[1]):0),t=performance.now();
 if(!x&&!y)padMove=0;else if(t>padMove){padMove=t+(padMove?150:330);menuMove(root,Math.sign(x),Math.sign(y))}
 if(pad.axes.length>3){if(ot(pad.axes[2])>.2)showYaw-=pad.axes[2]*.045;if(ot(pad.axes[3])>.2)root.scrollTop+=pad.axes[3]*14}
 if(padEdge(0)){const f=root.contains(document.activeElement)&&document.activeElement.matches('button')?document.activeElement:menuPick(root);if(f){padDown=now;f.click()}}
 else if(padEdge(1)||padEdge(9)&&paused){const all=[...root.querySelectorAll('button')].filter(b=>b.offsetParent!==null),names=padEdge(9)?[/^Resume/]:[/^Resume/,/^Close/,/^Back( to check)?$/,/^Keep progress/,/^Menu$/,/^Main menu/];for(const n of names){const b=all.find(q=>n.test(q.textContent.trim()));if(b){b.click();break}}}
 else if(padEdge(2)&&proof.on&&!proof.side){proofSet(!proof.lit);proofPanel()}
 padEdge=()=>false; // a press that worked a menu never carries on into the game
}
const menuPick=root=>root.querySelector('button.primary')||root.querySelector('button');
function menuMove(root,x,y){
 const all=[...root.querySelectorAll('button,input')].filter(b=>b.offsetParent!==null);if(!all.length)return;let at=document.activeElement;
 if(!root.contains(at)||!all.includes(at)){menuPick(root).focus({focusVisible:true});return}
 if(at.type==='range'&&x){at.value=+at.value+x*Math.max(1,at.max/40);at.dispatchEvent(new Event('input'));return}
 const a=at.getBoundingClientRect(),ax=a.x+a.width/2,ay=a.y+a.height/2;let best=null,score=1e9;
 for(const b of all){if(b===at)continue;const q=b.getBoundingClientRect(),dx=lt(0,q.x-ax,ax-q.x-q.width),ddx=q.x+q.width/2-ax,dy=q.y+q.height/2-ay;
  const fwd=x?ddx*x:dy*y,side=x?ot(dy):dx+ot(ddx)*.1;if(fwd<(x?a.width*.3:a.height*.4)||x&&side>a.height*.7)continue;const k=fwd+side*2.4;if(k<score){score=k;best=b}}
 if(best){best.focus({focusVisible:true});best.scrollIntoView({block:'nearest'});kr('tap1',.14)}else if(y)root.scrollTop+=y*60
}
function padRumble(power,ms=160){try{if(padUsed)pad?.vibrationActuator?.playEffect?.('dual-rumble',{duration:ms,strongMagnitude:Dt(power,0,1),weakMagnitude:Dt(power*.6,0,1)})?.catch?.(()=>{})}catch{}}
let rumbleHit=0;
function controls(){
 let axis=0,v=0;
 if(pad){
   const ease=q=>ot(q)<.13?0:Math.sign(q)*((ot(q)-.13)/.87)**1.35;   // fine steering near the middle, full lock at the edge
   if(introT>0&&(padEdge(0)||padEdge(9)))introT=0;else{
   if(padEdge(9))pause();if(padEdge(0))latch();if(padEdge(8))bigMap();
   if(padEdge(5)){if(ie)nextCamera();else nextWeapon()}if(padEdge(12)&&ie)nextWeapon()}
   axis=ease(pad.axes[0]);v=ie?pad.buttons[7].value-pad.buttons[6].value:-ease(pad.axes[1]);
   const rx=pad.axes[2]||0,ry=pad.axes[3]||0;
   if(ie){if(ot(rx)>.18){camLook=lerp(camLook,-rx*2.2,.16);viewDrag=.25}}
   else{if(ot(rx)>.15)rt-=ease(rx)*.056;if(ot(ry)>.15)un=Dt(un+ease(ry)*.022,-.16,.68)}
   for(const [b,key] of [[1,' '],[3,'n'],[4,'c']])if(padDown[b]||padHeld[key]){kt[key]=!!padDown[b];padHeld[key]=!!padDown[b]}
   fireHeld=!!padDown[2]||!ie&&pad.buttons[7].value>.4;
   const hit=ie&&chassis(ie).hitStamp;if(hit&&hit!==rumbleHit){rumbleHit=hit;padRumble(.35+ot(nt)*.02,190)}
 }
 if(kt.q||fireHeld)shoot();
 return [Dt(Number(!!kt.d)-Number(!!kt.a)+wheel+axis,-1,1),Dt(Number(!!kt.w)-Number(!!kt.s)+throttle+v,-1,1)]
}
const padHeld={};
async function goFull(){try{await document.documentElement.requestFullscreen({navigationUI:'hide'})}catch(err){try{await document.documentElement.webkitRequestFullscreen?.()}catch{}}resize();if(menuId==='menu')main();else if(menuId==='cover')main(true)}
let break62=false,evenH=1/60,oweH=0,holdRes=0;
function frame(now){
 const real=(now-lastFrame)*.001;lastFrame=now;
 if(!document.hidden){
   padPoll();
   // Screens deliver frames at uneven times. Even them out, and pay the difference back slowly, so motion stays smooth and the clock stays true.
   const raw=Dt(real,.001,renderer.cpu&&!crashWorld.trial?.19:.1);evenH=ot(raw-evenH)>.05?raw:lerp(evenH,raw,.12);oweH=Dt(oweH+raw-evenH,-.05,.05);const pay=oweH*.10;oweH-=pay;const h=Dt(evenH+pay,.001,.19);
   if(!paused){
     if(crashWorld.trial)reviewFrame(h);
     else if(started){const [axis,v]=controls();if(slowmo>0)slowmo-=h;const rate=slowmo>0?.34:stage==='fail'?.45:1;if(!paused)stepGame(h*rate,axis,v)}
     else Ae+=h;
     draw(h);if(started&&!crashWorld.trial&&!paused)updateHUD();
     if(!renderer.cpu&&quality===1&&frames++>5){
        elapsedReal+=jt(real,.2);
        if(frames>=62){
          // Resolution first, then the post chain, then shadows.
          // On a TV the picture stays at full resolution: effects and shadows give way first.
          // First thin out what is far away. The surfaces, the light and the shadows are the last things to go.
          if(elapsedReal>1.9&&load62<3){load62++;frames=0;elapsedReal=0;break62=true}
          else if(sharpFirst()&&elapsedReal>2.2&&(fx>0||renderer.shadowMap.enabled)){if(fx>0)fx--;else{look.shadow=0;applyLook()}resize();frames=0;elapsedReal=0;break62=true}
          else if(elapsedReal>3.4&&renderScale<=.64){if(fx>0){fx--;renderScale=.8}else if(renderer.shadowMap.enabled){look.shadow=0;applyLook()}resize()}
          if(break62){break62=false;requestAnimationFrame(frame);soundFrame();return}
          const last=renderScale;
          // After it has had to step down, it waits longer and longer before it tries to step up again: no hunting back and forth.
          if(elapsedReal>2.3)holdRes=jt(240,holdRes>0?90+holdRes:25);else holdRes=lt(0,holdRes-1);
          renderScale=Dt(renderScale+(elapsedReal>2.3?-.105:elapsedReal<1.25&&holdRes<=0?.046:0),sharpFirst()?(elapsedReal>3.4?.60:.75):.62,1);
          if(ot(last-renderScale)>.02)resize();frames=0;elapsedReal=0
        }
     }
   }
   soundFrame()
 }
 requestAnimationFrame(frame)
}
let lastFrame=0;
if(headless){/*CHECKS*/return}
readProgress();
const canvas=pe('view');
const context=canvas.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance'})||canvas.getContext('webgl2');
if(!context){renderer=canvasRenderer(canvas);software=true;quality=0}else{
renderer=new ba({canvas,context,antialias:true});
software=/SwiftShader|llvmpipe/i.test(context.getParameter(context.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL||context.RENDERER));
if(software){quality=0;renderScale=.63}
try{const q=localStorage.getItem('hustle62-ears');if(q!=null)earMode=Dt(Number(q)||0,0,2)}catch{}
try{screenRes=Dt(Number(localStorage.getItem('hustle62-screen'))||0,0,4)}catch{}
if(onTV)document.body.classList.add('tv');
renderer.toneMapping=N1;renderer.toneMappingExposure=1.03;renderer.shadowMap.enabled=!software;renderer.shadowMap.type=Kc;fx=software?1:matchMedia('(pointer:coarse)').matches?1:2;
if(onXbox)fx=jt(fx,1);
if(onXbox||matchMedia('(pointer:coarse)').matches){for(const c of traffic.splice(40))c.spare=true;crowdLimit=120}
canvas.addEventListener('webglcontextlost',ev=>{ev.preventDefault();pe('message').hidden=false;pe('message').textContent='Graphics paused. Waiting for WebGL to recover.'});
canvas.addEventListener('webglcontextrestored',()=>{pe('message').hidden=true;quality=0;renderer.shadowMap.enabled=false;renderScale=.65;resize()});
}
buildCity();startSkins();wire();resize();main(true);
try{await loadActor()}catch(err){
 console.warn(err);const coat=0x1d2738;
 k(avatar,new g0(1,18,12),coat,0,1.08,0,.29,.4,.21);k(avatar,new g0(1,18,12),0x6c422e,0,1.64,0,.148,.192,.161);
 for(let d of [-1,1]){k(avatar,O,coat,d*.265,1.126,0,.096,.64,.1);k(avatar,O,0x141824,d*.124,.47,0,.125,.85,.14)}
}
await startModels();await wearWorldAll();pe('message').hidden=true;lastFrame=performance.now();requestAnimationFrame(frame)
