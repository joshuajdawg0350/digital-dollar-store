'use strict';
const CLOSE=['warden','skitter','breaker']; // aliens you see closest, with the sharper pictures on a big screen
const ARMS=['graham','sammy','brantley','lucas','chris'],FINE=['anvil','meridian','wasp','longshadow','bulwark']; // FINE: guns with a sharper set of pictures for the one in your hands
// // who has a pair of finely modelled hands for the first-person view
// Puts the parts together: loads the street, runs the clock, and lowers the picture quality by itself when a device cannot keep up.
const Main=(()=>{
let gl,view3,hudC,last=0,scale=1,slow=0,fast=0,acc=0,frames=0,worst=0,ready=false,W=0,H=0,quality='phone',busy=false;
const ua=()=>navigator.userAgent||'';
function choose(){if(Cfg.quality!=='auto')return Cfg.quality;const big=Math.min((globalThis.screen||{}).width||0,(globalThis.screen||{}).height||0)>=700&&typeof matchMedia==='function'&&matchMedia('(any-pointer:fine)').matches,mob=In.phone&&!big;if(/Xbox/i.test(ua()))return'ultra';if(mob){const m=navigator.deviceMemory||4,c=navigator.hardwareConcurrency||4;return m<4||c<6?'low':'phone'}return(navigator.hardwareConcurrency||4)>=8?'ultra':'high'}
async function load(c3,c2,ctx){view3=c3;hudC=c2;UI.init(c2);UI.page='load';quality=choose();const q=Render.QUALITY[quality];let base;
 try{gl=Render.init(c3,q,ctx)}catch(e){console.error(e);UI.fail(e.message);UI.draw(0);return false}
 const paint=()=>{UI.progress(Load.total?Load.done/Math.max(Load.total,57):0);UI.draw(0)};Load.watch=paint;paint();
 try{const T=Render.T,big=q.tex>1024?'2':'';Sound.fetchAll();
  const cs=q.tex>=1024?1024:512;await Render.built();
  // the three biggest pictures come one after the other, so a phone never has to hold them all open at once
  const heavy=(async()=>{const m=await Load.img('matter.webp');T.alb=Render.stack(m,4,cs);m.close&&m.close();const hi=await Load.img('height.webp'),r=await Load.img(q.tex>=1024?'relief.jpg':'relief1.jpg');T.rel=Render.stack(r,4,cs,hi);r.close&&r.close();hi.close&&hi.close()})();
  const[s,g,skin,wear,marks,fl,dbk,fc,fa,wd]=await Promise.all([Load.img('sky1.webp'),Load.img('grain.webp'),Load.img('skin.webp'),Load.img('wear.webp'),Load.img('marks.webp'),Load.bin('flora.bin'),Load.bin('debris.bin'),Load.img('flora_c'+big+'.webp'),Load.img('flora_a'+big+'.webp'),fetchWorld(Cfg.world)]);
  await heavy;T.sky=Render.picture(s,{mip:false,wrapS:10497});T.grain=Render.picture(g,{repeat:true});T.wear=Render.picture(wear,{repeat:true});T.skin=Render.picture(skin,{repeat:true});T.black=Render.blackCube();T.env0=T.black;await breathe();
  Render.env.shadowBox=[[-26,-2,-14],[27,30,113]];Render.flora(Load.unpack(fl),fc,fa);const rub=Load.unpack(dbk);Render.debris(rub);await placeWorld(wd);
  // the squad and the aliens, a few at a time so a phone does not run out of room
  const names=[...ORDER,'warden','skitter','drifter','breaker','heart','lance',...Object.keys(GUNS)];for(let i=0;i<names.length;i+=4){await Promise.all(names.slice(i,i+4).map(async n=>{const own=n===Cfg.op||n===OPS[Cfg.op].gun;Mo[n]=await Render.loadModel(n,n===Cfg.op||own&&FINE.includes(n)||q.tex>1024&&CLOSE.includes(n),q.tex<=1024&&!own&&(ORDER.includes(n)||GUNS[n])?512:own||q.tex>1024&&CLOSE.includes(n)?2048:1024);Mo[n].fine=own;if(n===Cfg.op&&ARMS.includes(n))Mo[n].arms=await Render.loadModel(n+'_arms',true,2048);Mo[n].big=n==='breaker'?1.72:1}));await breathe()}
  Fx.init(q,marks);Fx.blocks(rub);Fx.setLight(p=>{const l=shAt(p);return[l[0]+.02,l[1]+.02,l[2]+.02]});settle();G.low=quality==='low'||quality==='phone';UI.progress(1);UI.draw(0);await breathe();await Render.built();size(...(await room()));await warm()}catch(e){UI.fail(e.message||String(e));UI.draw(0);console.error(e);return false}
 ready=true;UI.page='title';G.state='menu';G.touch=In.kind==='touch';return true}
// a world: its ground, its light, where feet can go, and its plants
function fetchWorld(i){const n=(WORLDS[i]||WORLDS[0]).id;return Promise.all([Load.bin(n+'.bin'),Load.img(n+'_lm.webp'),Load.img(n+'_ld.webp'),Load.bin(n+'_flora.bin'),Load.bin(n+'_sh.bin'),Load.bin(n+'_hit.bin'),Load.bin(n+'_nav.bin'),Load.bin(n+'_debris.bin'),Load.bin(n+'_vis.bin'),Load.bin(((WORLDS[i]||WORLDS[0]).back||'back1')+(Render.q.tex>1024?'':'s')+'.bin')]).then(l=>({i,l}))}
const ENV0={};for(const k of['sun','sunC','fog','fogD','fogH','fogY','sunFog','glow','amb'])ENV0[k]=Render.env[k];
async function placeWorld({i,l}){const[w,lm,ld,ff,sh,hit,nav,db,vs,bk]=l,T=Render.T;setWorld(i);Object.assign(Render.env,ENV0,WD.env||{});SHG=new Float32Array(sh);Phys.init(Load.unpack(hit));Phys.nav(Load.unpack(nav));G.fields={};await breathe();for(const k of['lm','ld'])if(T[k])gl.deleteTexture(T[k]);T.lm=Render.picture(lm,{most:1});T.ld=Render.picture(ld,{most:1});const h=Load.unpack(w);Render.world(h);await breathe();Render.backdrop(Load.unpack(bk));Render.sight(Load.unpack(vs));Render.env.water=h.water;Water.chart(WD.flow);await breathe();Render.plant(Load.unpack(ff),shAt);Render.litter(Load.unpack(db),shAt);await breathe()}
async function travel(i){if(!ready||busy||WORLDS[i]===WD)return true;busy=true;UI.page='load';Load.done=Load.total=0;UI.travel=WORLDS[i].n;Load.watch=()=>{UI.progress(Load.done/10);UI.draw(0)};UI.progress(0);UI.draw(0);try{const d=await fetchWorld(i);Fx.clear();Gore.clear();for(const k of['foes','mates','shots','nades','dolls','hearts'])G[k].length=0;G.state='menu';await placeWorld(d);settle();Cfg.world=i;saveCfg();await warm(5);busy=false;UI.page=Net.on?'squad':'title';return true}catch(e){console.error(e);busy=false;UI.page='title';UI.note='That world did not load. Check your connection and try again.';return false}}
// picking another fighter brings in their sharp textures while you read the menu
let fetching=false;async function own(){if(!ready||fetching)return;const op=Cfg.op,l=[op,OPS[op].gun].filter(n=>!Mo[n].fine);if(!l.length)return;fetching=true;try{for(const n of l){const o=Mo[n],k=await Render.loadModel(n,n===op||FINE.includes(n),2048);if(n===op&&ARMS.includes(n))k.arms=await Render.loadModel(n+'_arms',true,2048);k.fine=true;k.big=1;Mo[n]=k;for(const t of['c','n','m'])o[t]&&o[t]instanceof WebGLTexture&&gl.deleteTexture(o[t])}}catch{}fetching=false;if(Cfg.op!==op)own()}
// ---- a rehearsal behind the loading screen: a fight with one of everything in it, so nothing is seen or built for the first time while you play.
// it also tells how fast this device is, so the picture starts at the size it can hold instead of shrinking in front of you
const room=async()=>{let w=0,h=0;for(let i=0;i<40;i++){w=globalThis.innerWidth||W||844;h=globalThis.innerHeight||H||390;if(w&&h)break;await breathe()}return[w,h,Main.dpr?Main.dpr():1]};
async function warm(n=9){const keep=Net.on;if(keep||!Render.size[0])return;const st=G.state,mute=Sound.hold;try{Sound.hold=true;newGame(1);G.fade=0;G.sayQ.length=0;G.say=null;const e=G.me,o=e.b.p,z=o[2];for(const m of G.mates)m.b.p=[o[0]+rnd(-2,2),o[1],z+rnd(3,6)];['skitter','warden','drifter','breaker'].forEach((k,i)=>{const p=Phys.mid(Phys.nearest(o[0]-3+i*2,z+7+i));spawn(k,[p[0],p[1]+.05,p[2]])});G.hearts.push({p:[o[0]+2,0,z+9],hp:1,max:1,alive:true,t:0,hit:0,i:9});
 const f=[0,0,1],P=k=>[o[0]+k,o[1]+1.4,z+4];let t=0,ms=0,c=0;for(let i=0;i<n;i++){Fx.muzzle(P(0),f,[1.6,4,.6],.9);for(const k of[0,1,2,3,4,5,7])Fx.hit({p:P(k*.4-1),n:[0,0,-1],k,m:2,t:1},f,1);Fx.splash([o[0]+1,Render.env.water,z+3],.6);if(i===1){Fx.blast(P(1),1);const x=G.foes[0];if(x&&x.pose){Gore.hit(x,P(0),[0,0,-1],[0,0,1],40,0);Gore.kill(x,[0,0,1],200,P(0),true,false)}const y=G.foes.find(q=>q.k==='warden'&&!q.dead);if(y&&y.pose){const D=Beasts.doll(y.M,y.pose.b,[0,0,0],()=>[0,0,0]);D.kind='warden';G.dolls.push(D)}Fx.cloud([o[0]+1,Render.env.water,z+3],.3)}Gore.step(1/60);G.time+=1/60;poseFoes();Fx.step(1/60);Air.step(1/60);Water.step(1/60);G.state='play';e.ads=i===n-3?1:0;In.state.mx=0;t=performance.now();Render.view.time=G.time;Render.draw(scene(1/60));Render.touch();t=performance.now()-t;if(i>3&&i!==n-3){ms+=t;c++}UI.progress(1);UI.draw(0);await breathe()}
 if(c&&n>6)start0(ms/c)}finally{Sound.hold=mute;Fx.clear();Gore.clear();for(const k of['foes','mates','shots','nades','dolls','hearts','lights','feed','sayQ'])G[k].length=0;G.me=null;G.stage=-1;G.state=st==='play'?'menu':st;G.fade=0;Render.cut();skip=2500}}
// a phone's chip is still waking up while it is measured, so it gets a little credit; the picture may grow again later
function start0(ms){const need=k=>clamp(round(sqrt(k/(ms*.8))*50)/50,.5,1);if(Render.size[0]<200)return;if(Cfg.fps===30||Cfg.fps!==60&&ms>80){lock=true;setScale(need(29))}else setScale(max(.6,need(15)))}
const breathe=()=>new Promise(r=>setTimeout(r,0));
function settle(){Render.env.probes.length=0;Render.T.env0=Render.T.black;Render.sunShadow([]);Render.dropProbes();for(const p of WD.probes)Render.env.probes.push(Render.capture(p,[]));Render.T.env0=Render.env.probes[0].t}
function size(w,h,dpr){W=w;H=h;const px=dpr*(quality==='low'?.8:1);Render.resize(round(w*px),round(h*px),scale);UI.size(w,h,min(dpr,2),In.xbox||w>=1500&&In.kind==='pad')}
// ---- pace. the screen's own rhythm is learnt first; then every frame is held for the same number of its beats: one in reach of 60 a second, or two for a locked 30.
// the picture gives way in steps too small to notice, and comes back only when there is room to spare
const HZ=[60,72,75,90,100,120,144,165,180,240];let hz=60,bt=[],lock=false,late=0,cap=1,capT=0,back=30e3,raised=-1e9,good=0,deep=0,clock=0,skip=1500,held=0,tq=null,tqs=[],gpu=0,avg=16.7,top=0,lows=0;
const full=()=>max(1,floor(hz/58)),half=()=>max(full()+1,round(hz/30)),beats=()=>Cfg.fps===30||Cfg.fps!==60&&lock?half():full();
function beat(d){if(d<3||d>60)return;bt.push(d);if(bt.length<90)return;bt.sort((a,b)=>a-b);const f=1000/bt[22];bt.length=0;if(f<57)return;let b=60;for(const h of HZ)if(abs(h-f)<abs(b-f))b=h;if(b!==hz){hz=b;skip=600}}
const due=(ms)=>ms>=(beats()-.45)*1000/hz;
// a frame lasts a whole number of beats: small errors in the timer are taken out, so walking and turning stay even
function even(ms){const p=1000/hz,n=round(ms/p);return n>0&&n<9&&abs(ms-n*p)<p*.35?n*p:ms}
// how long the graphics chip itself took, where the browser tells
const timer={on(){if(tq===null){const e=gl.getExtension&&gl.getExtension('EXT_disjoint_timer_query_webgl2');tq=e&&e.TIME_ELAPSED_EXT&&gl.createQuery?e:false}if(!tq||tqs.length>3)return;const k=gl.createQuery();gl.beginQuery(tq.TIME_ELAPSED_EXT,k);tqs.push(k);timer.open=true},off(){if(!tq)return;if(timer.open){gl.endQuery(tq.TIME_ELAPSED_EXT);timer.open=false}while(tqs.length&&gl.getQueryParameter(tqs[0],gl.QUERY_RESULT_AVAILABLE)){const k=tqs.shift();if(!gl.getParameter(tq.GPU_DISJOINT_EXT)){const v=gl.getQueryParameter(k,gl.QUERY_RESULT)/1e6;if(v>0&&v<400)gpu=gpu?gpu*.9+v*.1:v}gl.deleteQuery(k)}},open:false};
function setScale(s){s=clamp(round(s*50)/50,.5,1);if(s===scale)return false;scale=s;re();return true}
function pace(ms){if(busy||document.hidden)return;clock+=ms;if(skip>0){skip-=ms;acc=frames=late=worst=0;return}const B=beats()*1000/hz;acc+=ms;frames++;worst=max(worst,ms);if(ms>B*1.35)late++;if(acc<1000)return;const r=late/frames;avg=acc/frames;top=worst;acc=frames=late=worst=0;
 if(capT&&clock>capT){cap=min(1,cap+.04);capT=cap<1?clock+back:0}
 if(r>.07){good=0;const was=scale;if(clock-raised<5000){cap=max(.5,scale-.02);back=min(240e3,back*2);capT=clock+back;raised=-1e9;setScale(cap);return}
  if(setScale(scale*(r>.5?.86:r>.25?.92:.97)))deep=0;else if(r>.2&&!lock&&!Cfg.fps&&++deep>2){lock=true;deep=0;cap=1;capT=0;skip=800;setScale(was*1.4)}
  // a screen that never gives more than 30 (a phone saving its battery) is not a slow game: take the lock and keep the picture
  if(!lock&&!Cfg.fps&&avg>31.5&&avg<35.2&&top<44){if(++lows>2){lock=true;lows=0;cap=1;skip=800;setScale(1)}}else lows=0}
 else{deep=lows=0;if(r<.02&&scale<cap&&(!gpu||gpu<B*.72)){if(++good>=(gpu?2:4)){good=0;raised=clock;setScale(scale+(clock<25e3&&(!gpu||gpu<B*.6)?.06:.02))}}else good=0}}
const meter=()=>round(1000/avg)+' fps, worst '+round(top)+' ms, picture '+round(scale*100)+'%, screen '+hz+' Hz'+(beats()>full()?', locked '+round(hz/beats()):'')+(gpu?', graphics '+gpu.toFixed(1)+' ms':'');
// the fight itself always moves in steps of a sixtieth, whatever the screen does, so jumps, shots and the squad agree on every device
const ST=1/60;let rest=0,LX=0,LY=0;const PV=new Map();
const keep=o=>{let a=PV.get(o);if(!a)PV.set(o,a=[0,0,0]);const p=o.b.p;a[0]=p[0];a[1]=p[1];a[2]=p[2]};
function steps(dt){const I=In.state;LX+=I.lx;LY+=I.ly;rest=min(rest+dt,ST*4);let n=floor(rest/ST+.02);rest=max(0,rest-n*ST);if(rest<ST*.03)rest=0;for(let i=0;i<n;i++){if(i===n-1){if(PV.size>60)PV.clear();keep(G.me);for(const m of G.mates)keep(m);for(const f of G.foes)keep(f)}I.lx=LX;I.ly=LY;LX=LY=0;tick(ST);if(G.state!=='play')break}I.lx=LX;I.ly=LY;return rest?rest/ST:1}
const SEEN=new Set();function shift(P,d,s){SEEN.clear();const f=m=>{if(SEEN.has(m))return;SEEN.add(m);m[3]+=d[0]*s;m[7]+=d[1]*s;m[11]+=d[2]*s};for(const m of P.b)f(m);if(P.gun)f(P.gun)}
// what is drawn lies between the last two steps, and your eyes turn at once
function between(al,dt){const e=G.me;if(G.state!=='play'||!e||al===1&&!LX&&!LY)return scene(dt);const l=[],put=o=>{const a=PV.get(o),p=o.b.p;if(!a||abs(a[0]-p[0])+abs(a[1]-p[1])+abs(a[2]-p[2])>1.2)return;const d=[(a[0]-p[0])*(1-al),(a[1]-p[1])*(1-al),(a[2]-p[2])*(1-al)];l.push(o,p);o.b.p=[p[0]+d[0],p[1]+d[1],p[2]+d[2]];if(o.k&&o.pose){shift(o.pose,d,1);l.push(o,d)}};
 put(e);G.mates.forEach(put);G.foes.forEach(put);const y=e.yaw,p=e.pitch,z=1/lerp(1,lerp(1,GUNS[e.gun].zoom,.85),e.ads);if(!e.down){e.yaw=wrap(y-LX*z);e.pitch=clamp(p+LY*z*(Cfg.invert?-1:1),-1.35,1.4)}
 const s=scene(dt);e.yaw=y;e.pitch=p;undo=l;return s}
let undo=null;function putBack(){const l=undo;undo=null;if(!l)return;for(let i=0;i<l.length;){const o=l[i];o.b.p=l[i+1];i+=2;if(l[i]===o){if(o.pose)shift(o.pose,l[i+1],-1);i+=2}}}
let re=()=>{},eT=0,eK=0,eG=0;
function frame(dt){if(busy)return;G.mt+=dt;Air.step(dt);In.poll(dt);G.touch=In.kind==='touch';Net.frame(dt);if(busy)return;let al=1;if(!UI.page||Net.on&&G.state==='play'){if(UI.page)In.idle();al=steps(dt)}else if(G.state==='play'&&UI.page){}else if(G.state==='menu')Fx.step(dt);
 Render.view.time=G.mt;Water.step(dt);const s=between(al,dt);const c=Render.view.cam;if(G.state==='play'){const p=M34.pos(c);if((eT-=dt)<0){eT=.25;const h=Phys.ray(p,[.05,1,.03],11,true);eG=h?clamp(1.3-h.t/9):0}eK=damp(eK,eG,4,dt);Sound.listen(p,M34.col(c,2),M34.col(c,1),max(eK,WD.id==='world1'?span(p[2],46,52)*(1-span(p[2],70,75)):0))}timer.on();Render.draw(s);timer.off();putBack();UI.draw(dt)}
async function requality(){if(!ready||busy)return;const q=choose();if(q===quality)return;try{sessionStorage.setItem('hcao_page','set')}catch{}location.reload()}
return{beat,due,even,meter,get hz(){return hz},get locked(){return lock},get gpu(){return gpu},load,own,travel,size,frame,pace,settle,get ready(){return ready},get quality(){return quality},get scale(){return scale},set onRe(f){re=f},requality}
})();
