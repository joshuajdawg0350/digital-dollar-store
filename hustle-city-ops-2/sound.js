'use strict';
// Sound. Every noise here is a recording of a real thing (sources: snd/CREDITS.txt). Nothing is generated: the code only
// picks a take, sets level, side, distance dullness and delay, and plays it. Index: start, length, and the trim that
// brings every take to the same loudness, so the levels written below are the mix.
const SOUND_INDEX={"viper":{"at":0.05008,"c":{"shot0":[0.05,0.85,0.91],"shot1":[0.99,0.85,0.936],"shot2":[1.93,0.85,0.992]}},"viper_w":{"at":0.05244,"c":{"near0":[0.05,0.75,1.192],"near1":[0.89,0.75,0.963],"far":[1.73,1.0,0.601],"out":[2.82,0.392,1.136],"in":[3.302,0.378,1.3],"bolt":[3.7701,0.0749,1.3],"dry":[3.935,0.0804,1.3],"safe":[4.1054,0.0557,1.3]}},"volt":{"at":0.05075,"c":{"shot0":[0.05,0.62,0.989],"shot1":[0.76,0.62,0.764],"shot2":[1.47,0.62,0.963]}},"volt_w":{"at":0.05202,"c":{"near0":[0.05,0.6,0.993],"near1":[0.74,0.6,0.984],"far":[1.43,0.8,0.573],"out":[2.32,0.1926,1.3],"in":[2.6026,0.0601,1.3],"bolt":[2.7527,0.3175,1.3],"dry":[3.1602,0.0849,1.3]}},"atlas":{"at":0.05035,"c":{"shot0":[0.05,0.95,0.919],"shot1":[1.09,0.95,0.772],"shot2":[2.13,0.95,0.907]}},"atlas_w":{"at":0.05219,"c":{"near0":[0.05,0.75,0.627],"near1":[0.89,0.75,0.756],"far":[1.73,1.0,0.543],"open":[2.82,0.5567,1.057],"out":[3.4667,0.2225,1.3],"in":[3.7791,0.0947,1.3],"close":[3.9638,0.1565,1.3],"bolt":[4.2104,0.3171,1.195],"dry":[4.6174,0.0843,1.3]}},"eclipse":{"at":0.05035,"c":{"shot0":[0.05,1.7,0.684],"shot1":[1.84,1.7,0.706],"shot2":[3.63,1.7,0.724]}},"eclipse_w":{"at":0.05227,"c":{"near0":[0.05,1.1,0.736],"near1":[1.24,1.1,0.622],"far":[2.43,1.5,0.61],"out":[4.02,0.135,1.3],"in":[4.245,0.2583,1.3],"cycle":[4.5933,0.8605,0.829],"dry":[5.5438,0.3851,1.3]}},"breach":{"at":0.0504,"c":{"shot0":[0.05,1.15,0.646],"shot1":[1.29,1.15,0.61],"shot2":[2.53,1.15,0.687]}},"breach_w":{"at":0.05121,"c":{"near0":[0.05,0.9,0.675],"near1":[1.04,0.9,0.695],"far":[2.03,1.2,0.654],"shell0":[3.32,0.5338,0.94],"shell1":[3.9438,0.5176,1.109],"shell2":[4.5514,0.5536,1.133],"pump":[5.195,0.4521,1.0],"dry":[5.7371,0.1071,1.3]}},"rift":{"at":0.05029,"c":{"shot0":[0.05,0.75,0.982],"shot1":[0.89,0.75,1.098],"shot2":[1.73,0.75,0.935]}},"rift_w":{"at":0.05246,"c":{"near0":[0.05,0.75,1.021],"near1":[0.89,0.75,1.094],"far":[1.73,1.0,0.651],"out":[2.82,0.2433,1.194],"in":[3.1533,0.504,1.3],"bolt":[3.7473,0.3012,1.147],"dry":[4.1385,0.0771,1.3]}},"talon":{"at":0.05146,"c":{"shot0":[0.05,0.8,0.962],"shot1":[0.94,0.8,1.103],"shot2":[1.83,0.8,1.163]}},"talon_w":{"at":0.05202,"c":{"near0":[0.05,0.75,1.24],"near1":[0.89,0.75,0.897],"far":[1.73,1.0,0.663],"out":[2.82,0.3175,1.3],"in":[3.2275,0.1001,1.3],"bolt":[3.4176,0.1216,1.146],"dry":[3.6292,0.0812,1.3]}},"cyclone":{"at":0.0509,"c":{"shot0":[0.05,0.5,1.081],"shot1":[0.64,0.5,0.887],"shot2":[1.23,0.5,1.3]}},"cyclone_w":{"at":0.05206,"c":{"near0":[0.05,0.5,1.189],"near1":[0.64,0.5,1.205],"far":[1.23,0.7,0.579],"out":[2.02,0.2566,1.3],"in":[2.3666,0.1796,1.3],"bolt":[2.6362,0.2195,1.3],"dry":[2.9457,0.0727,1.3]}},"ion":{"at":0.05073,"c":{"shot0":[0.05,1.3,0.857],"shot1":[1.44,1.3,0.85],"shot2":[2.83,1.3,0.893]}},"ion_w":{"at":0.05046,"c":{"near0":[0.05,0.9,0.757],"near1":[1.04,0.9,0.703],"far":[2.03,1.3,0.786],"out":[3.42,0.135,1.3],"in":[3.645,0.2583,1.3],"bolt":[3.9933,0.14,1.122],"dry":[4.2233,0.0727,1.3],"charge":[4.386,0.65,0.829]}},"comet":{"at":0.07629,"c":{"shot0":[0.05,1.7,0.64],"shot1":[1.84,1.7,0.497],"shot2":[3.63,1.7,0.537],"motor":[5.42,1.6,0.451],"far":[7.11,1.65,0.549],"out":[8.85,0.4566,1.3],"in":[9.3966,0.378,1.142],"bolt":[9.8646,0.4411,0.535],"dry":[10.3957,0.1135,1.285]}},"impact":{"at":0.05133,"c":{"stone0":[0.05,0.1433,1.3],"stone1":[0.2833,0.1133,1.3],"stone2":[0.4867,0.0912,1.3],"stone3":[0.6679,0.13,0.626],"stone4":[0.8879,0.1316,0.69],"chip0":[1.1095,0.1739,0.968],"chip1":[1.3734,0.209,0.758],"chip2":[1.6724,0.1509,0.849],"metal0":[1.9133,0.5,0.46],"metal1":[2.5033,0.494,0.401],"metal2":[3.0873,0.5,0.38],"metal3":[3.6773,0.2983,0.71],"metal4":[4.0656,0.5,0.677],"ric0":[4.6556,0.2565,1.004],"ric1":[5.0021,0.2257,1.3],"ric2":[5.3178,0.3663,0.55],"ric3":[5.7741,0.4223,1.3],"ric4":[6.2864,0.954,0.401],"glass0":[7.3304,0.6884,0.331],"glass1":[8.1088,0.42,0.696],"glass2":[8.6188,0.4979,0.392],"dirt0":[9.2067,0.2283,1.3],"dirt1":[9.525,0.244,1.3],"body0":[9.859,0.158,1.3],"body1":[10.107,0.1567,1.3],"body2":[10.3537,0.158,1.285],"crack0":[10.6017,0.25,1.3],"crack1":[10.9417,0.25,1.3],"crack2":[11.2817,0.25,1.3],"crack3":[11.6217,0.25,1.3],"brass0":[11.9617,0.3,0.774],"brass1":[12.3517,0.414,0.39],"brass2":[12.8557,0.5424,0.491],"brass3":[13.4881,0.5921,0.741],"brass4":[14.1702,0.1708,1.3],"brass5":[14.431,0.178,1.3]}},"blast":{"at":0.05017,"c":{"boom0":[0.05,2.375,0.474],"boom1":[2.515,2.375,0.446],"far":[4.98,2.4,1.289],"rocks":[7.47,2.56,0.879]}},"move":{"at":0.05242,"c":{"step0":[0.05,0.1926,1.3],"step1":[0.3326,0.1951,1.241],"step2":[0.6177,0.1948,0.889],"step3":[0.9025,0.1378,1.3],"step4":[1.1302,0.2349,0.852],"step5":[1.4551,0.238,1.285],"step6":[1.7831,0.1592,1.3],"step7":[2.0323,0.1725,1.234],"wet0":[2.2948,0.3446,1.3],"wet1":[2.7294,0.372,0.886],"wet2":[3.1914,0.384,0.948],"wet3":[3.6654,0.3665,1.3],"grit0":[4.1219,0.26,1.3],"grit1":[4.4719,0.314,1.3],"slide":[4.8759,0.72,0.693],"land":[5.6859,0.2975,0.799],"swing0":[6.0734,0.3788,1.001],"swing1":[6.5422,0.3262,0.674],"fall":[6.9584,0.8999,0.871]}},"voice":{"at":0.0506,"c":{"hurt0":[0.05,0.3773,0.542],"hurt1":[0.5173,0.354,0.621],"hurt2":[0.9613,0.304,0.566],"hurt3":[1.3553,0.2939,0.551],"down0":[1.7392,0.994,1.182],"down1":[2.8232,0.78,0.489],"down2":[3.6932,0.8,0.394]}},"event":{"at":0.05058,"c":{"siren":[0.05,3.4,0.565],"bell":[3.54,3.2,0.36],"crowd":[6.83,3.404,1.3],"scan":[10.324,1.474,0.34],"air":[11.888,0.85,0.464],"rev":[12.828,1.354,0.494],"door":[14.272,1.5,0.547],"cloth":[15.862,0.2496,0.656],"gas":[16.2016,1.884,0.446],"works":[18.1756,3.3,0.281],"works1":[21.5656,4.304,0.297],"pin":[25.9596,0.033,1.3],"spoon":[26.0826,0.394,0.417],"can":[26.5666,0.2784,1.193],"med":[26.935,0.734,0.686],"dog0":[27.759,0.454,0.484],"dog1":[28.303,0.434,0.482],"thunder":[28.827,5.104,0.636],"train":[34.021,4.9,0.596]}},"city":{"at":0.05,"c":{"city":[0.05,20.9,0.854],"vent":[21.04,9.5,1.3],"heli":[30.63,4.0,1.09],"hum":[34.72,0.78,0.561]}}};

const Sound=(()=>{
const {clamp,wrap,arms,weapon,actors}=Ops,{sin,cos,hypot,min,max,exp,abs,random,atan2,PI}=Math;
let ac=null,out,low,buses={},off={},buf={},files={},ready=false,vol=.9,muted=false,started=false,ears=[],loops={},g0=null,lastShot={},spatial=true,tick=0;
const rnd=(a,b)=>a+random()*(b-a),voices=[];
// ------------------------------------------------------------------ loading and unlocking
let loading=null;
function load(){
 if(loading)return loading;
 for(const n of Object.keys(SOUND_INDEX))files[n]=Load.file('snd/'+n+'.mp3').catch(e=>{console.warn('sound',n,e.message);return null});
 return loading=Promise.all(Object.values(files).map(p=>p.then(()=>{})))
}
let musicBus=null,musicSource=null,musicLoading=false,musicLevel=.36;
function music(v){musicLevel=Math.max(0,Math.min(1,v));if(musicBus)musicBus.gain.setTargetAtTime(musicLevel*.65,ac.currentTime,.08)}
async function startMusic(){if(!ac||!musicBus||musicSource||musicLoading)return;musicLoading=true;try{const r=await fetch('soundtrack.mp3');if(!r.ok)throw Error('Music HTTP '+r.status);const bytes=await r.arrayBuffer();const b=await ac.decodeAudioData(bytes);const src=ac.createBufferSource();src.buffer=b;src.loop=true;src.connect(musicBus);src.start();musicSource=src}catch(e){console.warn('Soundtrack unavailable',e)}finally{musicLoading=false}}
function open(){ // called from a tap or key press; browsers keep sound off until then
 if(ac){if(ac.state!=='running')ac.resume().then(startAir).catch(()=>{});startMusic();return}
 const C=window.AudioContext||window.webkitAudioContext;if(!C)return;
 try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch{}
 try{ac=new C({latencyHint:'interactive'})}catch{ac=new C()}
 out=ac.createGain();out.gain.value=muted?0:vol;const lim=ac.createDynamicsCompressor();lim.threshold.value=-9;lim.knee.value=8;lim.ratio.value=9;lim.attack.value=.002;lim.release.value=.16;
 low=ac.createBiquadFilter();low.type='lowpass';low.frequency.value=20000;low.Q.value=.4;low.connect(lim);lim.connect(out);out.connect(ac.destination);musicBus=ac.createGain();musicBus.gain.value=musicLevel*.65;musicBus.connect(lim);
 for(const[n,v]of[['fx',1],['air',.62],['ui',.7]]){const b=ac.createGain();b.gain.value=v;b.connect(n==='ui'?lim:low);buses[n]=b}
 ac.resume().then(startAir).catch(()=>{});decode();startMusic()
}
let decoding=null;
function decode(){return decoding??=(async()=>{
 if(!ac)return;load();
 const first=['viper','viper_w','impact','move','event','city','blast','voice'],all=[...first,...Object.keys(SOUND_INDEX).filter(n=>!first.includes(n))];
 for(const n of all){const f=await files[n];files[n]=null;if(!f)continue;try{const a=f.byteOffset===0&&f.byteLength===f.buffer.byteLength?f.buffer:f.slice().buffer;const b=await new Promise((y,x)=>{const p=ac.decodeAudioData(a,y,x);if(p&&p.then)p.then(y,x)});
  // decoders add a little silence at the front, not all the same amount: line up on the first loud sample
  const c=b.getChannelData(0),L=min(c.length,b.sampleRate*.4|0);let i=0;while(i<L&&abs(c[i])<.12)i++;off[n]=i<L?clamp(i/b.sampleRate-SOUND_INDEX[n].at,-.05,.12):0;buf[n]=b;if(n==='city')startAir()}catch(e){console.warn('sound',n,e&&e.message)}}
 ready=true})()}
// ------------------------------------------------------------------ one recording, once
// o: g gain, r speed, pan, lp low-pass, at delay, bus, x/y/z place, ref distance at half level, far cut-off, own (heard in the head)
function play(sp,clip,o={}){
 if(!ac||!buf[sp]||ac.state!=='running')return null;const c=SOUND_INDEX[sp].c[clip];if(!c)return null;let g=o.g??1,pan=o.pan||0,lp=o.lp||20000,at=o.at||0;
 let E=null;if(o.x!==undefined&&!o.own){const e=E=place(o.x,o.y??1,o.z,o.ref||6,o.far||60,o.sky?false:undefined);if(!e)return null;g*=e.g;pan=e.pan;at+=e.d/343;lp=min(lp,e.lp)}
 if(g<.004)return null;if(voices.length>=30){let q=null;for(const v of voices)if(!v.loop&&(!q||v.g<q.g))q=v;if(!q||q.g>g)return null;stop(q,.02)}
 const s=ac.createBufferSource(),v=ac.createGain(),t=ac.currentTime+at,r=o.r||1;s.buffer=buf[sp];s.playbackRate.value=r;let n=s;if(lp<16000||E){const f=ac.createBiquadFilter();f.type='lowpass';f.frequency.value=max(180,lp);f.Q.value=.3;n.connect(f);n=f;s.f=f}n.connect(v);
 const G=(E?g/max(e0(E),1e-4):g)*(c[2]||1);v.gain.value=G;
 if(E){const w=ac.createGain();w.gain.value=E.g;v.connect(w);s.w=w;s.p3=seat3(E);w.connect(s.p3);if(ac.createStereoPanner){const p=s.p=ac.createStereoPanner();p.pan.value=wide(E);s.p3.connect(p);p.connect(buses[o.bus||'fx'])}else s.p3.connect(buses[o.bus||'fx'])}else if((abs(pan)>.02||o.loop)&&ac.createStereoPanner){const p=ac.createStereoPanner();p.pan.value=clamp(pan,-1,1);v.connect(p);p.connect(buses[o.bus||'fx']);s.p=p}else v.connect(buses[o.bus||'fx']);
 const a=max(0,c[0]+(off[sp]||0)-.0015),d=min(c[1]*(o.len||1),buf[sp].duration-a);if(o.loop){s.loop=true;s.loopStart=a;s.loopEnd=a+d;s.start(t,a+random()*d*.9)}else{s.start(t,a,d*1.0);v.gain.setValueAtTime(G,t+max(0,d/r-.012));v.gain.linearRampToValueAtTime(0,t+d/r)}
 const V={s,v,g,k:c[2]||1,t,tag:o.tag,bus:o.bus||'fx',loop:!!o.loop,p:s.p,f:s.f,p3:s.p3,w:s.w,o:E?{x:o.x,y:o.y??1,z:o.z,ref:o.ref||6,far:o.far||60,src:o.src,sky:o.sky,wall:E.wall,lp:o.lp||20000,r}:null};voices.push(V);s.onended=()=>{const i=voices.indexOf(V);if(i>=0)voices.splice(i,1);s.disconnect();s.f?.disconnect();v.disconnect();s.p?.disconnect();s.w?.disconnect();s.p3?.disconnect();V.dead=true};return V
}
function stop(V,f=.05){if(!V||V.dead)return;V.dead=true;const t=ac.currentTime;try{V.v.gain.cancelScheduledValues(t);V.v.gain.setValueAtTime(V.v.gain.value,t);V.v.gain.linearRampToValueAtTime(0,t+f);V.s.stop(t+f+.01)}catch{}const i=voices.indexOf(V);if(i>=0)voices.splice(i,1)}
// Where a sound is for the closest listener: level, dullness from distance and from walls between, and its direction in the
// head: right, up, ahead. wall: what the last look through the walls said; undefined looks again
const e0=E=>E.g,wide=E=>spatial?clamp(E.v[0]*.45,-1,1):0; // a little extra side to side, for phone and TV speakers
function place(x,y,z,ref,far,wall){let b=null;for(const e of ears){const d=hypot(x-e.x,z-e.z);if(!b||d<b.d)b={d,e}}if(!b||b.d>far)return null;const{d,e}=b,a=wrap(atan2(x-e.x,z-e.z)-e.a);let g=1/(1+(d/ref)**1.35),lp=20000*exp(-d/38);
 wall??=d>1.5&&Ops.ray(e.x,e.y,e.z,x-e.x,max(.3,y)-e.y,z-e.z,1)<.98;if(wall){lp*=.32;g*=.62}
 const w=clamp((d-.4)/2.5,0,1),back=cos(a)<0?-cos(a):0;lp*=1-(spatial?.22:.35)*back;
 const D=hypot(d,y-e.y)||1,side=sin(a)*d/D*w*(ears.length>1?.35:1),up=(y-e.y)/D*w,on=cos(a)*d/D*w+(1-w),k=sin(e.t||0),c=cos(e.t||0);
 return{g,d,lp,wall,pan:sin(a)*.82*w*(ears.length>1?.35:1),v:[side,up*c-on*k,on*c+up*k]}}
// The head: with 3D sound every noise passes the shape of an ear, so behind, above and below sound different too
function seat3(E){const p=ac.createPanner();p.panningModel=spatial&&voices.reduce((n,v)=>n+(v.p3?.panningModel==='HRTF'),0)<18?'HRTF':'equalpower';p.distanceModel='linear';p.rolloffFactor=0;const q=[p.positionX,p.positionY,p.positionZ];if(q[0]){q[0].value=E.v[0];q[1].value=E.v[1];q[2].value=-E.v[2]}else p.setPosition(E.v[0],E.v[1],-E.v[2]);return p}
// Turn your head or let the thing move, and the sound moves with it, all through its length
function follow(){const t=ac.currentTime;tick++;for(let i=0;i<voices.length;i++){const V=voices[i],o=V.o;if(!o||V.dead)continue;if(o.src){o.x=o.src.x;o.z=o.src.z;if(o.src.y!==undefined&&o.high===undefined)o.high=o.y-o.src.y;if(o.src.y!==undefined)o.y=o.src.y+o.high}
  const e=place(o.x,o.y,o.z,o.ref,1e4,o.sky||(tick+i)%5?o.wall:undefined);if(!e)continue;o.wall=e.wall;const q=V.p3;if(q.positionX){q.positionX.setTargetAtTime(e.v[0],t,.018);q.positionY.setTargetAtTime(e.v[1],t,.018);q.positionZ.setTargetAtTime(-e.v[2],t,.018)}else q.setPosition(e.v[0],e.v[1],-e.v[2]);
  V.w.gain.setTargetAtTime(e.g,t,.03);if(V.p)V.p.pan.setTargetAtTime(wide(e),t,.018);if(V.f)V.f.frequency.setTargetAtTime(max(180,min(o.lp,e.lp)),t,.04);
  if(o.pass){const k=o.d===undefined||!(t>o.t)?0:clamp((e.d-o.d)/(t-o.t),-90,90);o.d=e.d;o.t=t;V.s.playbackRate.setTargetAtTime(o.r*343/(343+k),t,.05)}}} // pitch rises coming, falls going
const last={};const take=(k,n)=>{let i=random()*n|0;if(i===last[k])i=(i+1)%n;last[k]=i;return i};
const near=p=>!!p&&ears.some(e=>e.id===p.id);
// ------------------------------------------------------------------ the match
const LOUD=[1,.85,1.1,1.35,1.4,1,1.3,.95,.8,1.45];
function shot(p,wi,x,y,z){const n=arms[wi].snd,own=near(p),r=rnd(.975,1.03);
 if(own){const k=lastShot[p.id]||(lastShot[p.id]=[]);while(k.length>2)stop(k.shift(),.07);k.push(play(n,'shot'+take(n,3),{g:LOUD[wi],r,own:1}));
  if(wi===3)play('eclipse_w','cycle',{g:.34,at:.27,own:1});if(wi===4)play('breach_w','pump',{g:.36,at:.17,own:1});if(wi===6)play('ion_w','charge',{g:.2,at:.42,own:1});return}
 const w=n==='comet'?n:n+'_w',e=place(x,y,z,1,1e3);if(!e)return;const near2=exp(-e.d/15),far=1-exp(-e.d/17);
 if(near2>.06)play(w,n==='comet'?'shot'+take(n,3):'near'+take(w,2),{g:(.95*near2+.12)*LOUD[wi],x,y,z,ref:14,far:80,r});play(w,'far',{g:.72*far*LOUD[wi],x,y,z,ref:26,far:90,r});
 if(e.d<9){if(wi===3)play('eclipse_w','cycle',{g:.3,at:.27,x,y,z,ref:3});if(wi===4)play('breach_w','pump',{g:.32,at:.17,x,y,z,ref:3})}}
const recent=[],flying=[];
// Every hit speaks its own material. Metal rings by its size: a container booms, a shutter rattles, a rail sings.
const RING={5:[[0,1,2],.82],6:[[1,4,3],1.0],7:[[4,1],.92],11:[[3,4],1.12],12:[[3,0,4],1.16],13:[[0,3,4],1.05],'-1':[[2,3,0],1.34]};
function impact(e){const t=ac.currentTime;while(recent.length&&t-recent[0]>.05)recent.shift();if(recent.length>4)return;recent.push(t);
 const x=e.px??e.x,y=e.py??e.y,z=e.pz??e.z,w=arms[e.w],pel=w.pellets>1?.5:1,big=clamp(w.dmg/45,.7,1.5),m=e.mat??e.m,o={x,y,z,ref:9,far:62,r:rnd(.94,1.07)};
 if(m===2){const[L,p]=RING[e.lay??-1]||RING[-1],c=L[random()*L.length|0],r=p*rnd(.94,1.07);play('impact','metal'+c,{...o,g:1.15*pel*big**.4,r});play('impact','metal3',{...o,g:.42*pel,r:r*rnd(1.55,1.85),at:.006,far:40});if(p<.95)play('impact','stone3',{...o,g:.5*pel,r:.62,far:40})}
 else if(m===3){play('impact','glass'+take('glass',3),{...o,g:1.0*pel});play('impact','glass1',{...o,g:.32*pel,r:rnd(1.35,1.6),at:rnd(.10,.2),far:34})}
 else if(m===4){play('impact','dirt'+take('dirt',2),{...o,g:.85*pel});play('impact','stone'+take('stone',5),{...o,g:.55*pel,r:o.r*1.06});if(FX.wetAt(x,z)&&y<.1)play('move','wet'+take('wet',4),{...o,g:.7*pel,far:34})}
 else{play('impact','stone'+take('stone',5),{...o,g:1.05*pel*big**.4,r:o.r*(m===1?.92:1)});play('impact','chip'+take('chip',3),{...o,g:.55*pel,at:rnd(.03,.08),far:44});if(pel===1&&random()<.6)play('blast','rocks',{...o,g:.17*big,at:rnd(.16,.26),r:rnd(1.25,1.5),len:.45,far:26})}
 // a round that skipped off whines away along its new path, so it passes you or leaves you
 const f=e.fly;if(f||e.ric){let d=f;if(!d){const k=2*(e.dx*e.nx+e.dy*e.ny+e.dz*e.nz);d=[e.dx-k*e.nx,e.dy-k*e.ny,e.dz-k*e.nz]}const s={x,y,z,d,t};const v=play('impact','ric'+take('ric',5),{x,y,z,src:s,g:.82*pel,ref:10,far:70,r:rnd(.9,1.12),at:.012});if(v){if(v.o)v.o.pass=1;flying.push(s)}}}
function soar(){const t=ac.currentTime;for(let i=flying.length-1;i>=0;i--){const s=flying[i],h=t-s.t;if(h>1.1){flying.splice(i,1);continue}const v=70*Math.exp(-(h-(s.h||0)))*(h-(s.h||0));s.x+=s.d[0]*v;s.y+=s.d[1]*v;s.z+=s.d[2]*v;s.h=h}}
const heard=new WeakSet();
function events(g){for(const e of g.ev){if(heard.has(e))continue;heard.add(e);if(g.time-e.at>.35)continue;const p=g.players[e.id];switch(e.type){
 case'shot':if(!e.mute)shot(p,e.w,e.x,e.y,e.z);break;case'imp':impact(e);break;
 case'flesh':play('impact','body'+take('body',3),{g:.6,x:e.x,y:e.y,z:e.z,ref:5,far:30,r:rnd(.92,1.06),own:near(p)});if(e.w!==10&&random()<.6)play('impact','metal'+take('metal',5),{g:.10,x:e.x,y:e.y,z:e.z,ref:5,far:22,r:rnd(1.05,1.25)});break;
 case'out':play('voice','down'+take('down',3),{g:.42,x:e.x,y:1,z:e.z,ref:6,far:30,r:rnd(.92,1.05),own:near(p)});play('move','fall',{g:.40,x:e.x,y:.2,z:e.z,ref:5,far:24,at:.30});break;
 case'rshot':shot({id:-2},e.w,e.x,e.y,e.z);break;
  case'gate':play('event','door',{g:.7,x:e.x,y:1.5,z:e.z,ref:9,far:60,r:.72});play('impact','metal1',{g:.5,x:e.x,y:1.5,z:e.z,ref:8,far:50,r:.6,at:.25});play('impact','metal3',{g:.4,x:e.x,y:1.5,z:e.z,ref:8,far:50,r:.55,at:1.2});break;
  case'boom':{const c=place(e.x,e.y,e.z,1,1e3);if(!c)break;play('blast','boom'+take('boom',2),{g:2.1*exp(-c.d/26)+.15,x:e.x,y:1,z:e.z,ref:22,far:90,r:rnd(.95,1.05)});if(c.d>9)play('blast','far',{g:.9,x:e.x,y:1,z:e.z,ref:30,far:90});play('blast','rocks',{g:.34,x:e.x,y:.2,z:e.z,ref:8,far:34,at:.22});if(c.d<8){const t=ac.currentTime+c.d/343,k=1-c.d/8;low.frequency.cancelScheduledValues(t);low.frequency.setValueAtTime(20000,t);low.frequency.exponentialRampToValueAtTime(500+2500*(1-k),t+.05);low.frequency.exponentialRampToValueAtTime(20000,t+.5+1.5*k)}break}
 case'wave':wave(p,e);break;
 case'clink':{const o={x:e.x,y:e.y,z:e.z,ref:2.2,far:12,r:rnd(.94,1.08)},v=clamp(e.v/3,.2,1);if(e.k==='case9'||e.k==='case5')play('impact','brass'+take('brass',4),{...o,g:.13*v,r:o.r*(e.k==='case9'?1.12:.98)});else if(e.k==='hull')play('impact','brass'+(4+take('hull',2)),{...o,g:.17*v});else if(e.k==='stone')play('impact','chip'+take('chip',3),{...o,ref:3,far:16,g:.20*v,r:rnd(.85,1.2)});else if(e.k==='gun')play('impact','metal3',{...o,g:.32*v,ref:4,r:.8});else play('event','can',{...o,g:.32*v,ref:5,far:26,r:e.k==='mag'?1.05:e.k==='frag'?.92:1.12})}}}}
function wave(p,e){const who=p?.who??e.id;if(who===4){play('event','cloth',{x:e.x,y:1,z:e.z,ref:7,far:34,own:near(p),g:.3});play('event','door',{x:e.x,y:1,z:e.z,ref:7,far:34,own:near(p),g:.12,r:1.6});return}const o={x:e.x,y:1,z:e.z,ref:7,far:34,own:near(p)};if(who===0)play('event','scan',{...o,g:.26});else if(who===1){play('event','air',{...o,g:.28});play('event','rev',{...o,g:.17,at:.05})}else if(who===2)play('event','door',{...o,g:.34});else play('event','cloth',{...o,g:.42,r:.8})}
// signals from the rules that carry no place in the event list
function signal(type,p,q){if(!ac)return;const o=p&&p.x!==undefined?{x:p.x,y:(p.y||0)+1.2,z:p.z,ref:5,far:26,src:p.op?p:undefined,own:p.op?near(p):false}:{};switch(type){
 case'hit':if(near(p))play('impact',p.hitHue==='#fff'?'metal3':'metal0',{g:p.hitHue==='#fff'?.17:.26,r:p.hitHue==='#fff'?1.45:1.12,own:1,bus:'ui'});break;
 case'kill':if(near(p)){play('impact','metal1',{g:.34,r:.86,own:1,bus:'ui'})}break;
 case'hurt':play('voice','hurt'+take('hurt',4),{...o,g:.34,r:rnd(.94,1.06)});break;
 case'swing':play('move','swing'+take('swing',2),{...o,g:.38});break;case'slide':play('move','slide',{...o,g:.27});break;
 case'jump':play('event','cloth',{...o,g:.14,r:1.1});play('move','grit'+take('grit',2),{...o,g:.10});break;case'land':play('move','land',{...o,g:.28});break;
 case'switch':play('event','cloth',{...o,g:.14,r:rnd(1,1.15)});play(arms[weapon(p).i].snd==='comet'?'comet':weapon(p).snd+'_w',weapon(p).i===3?'in':weapon(p).i===4?'in':'bolt',{...o,g:.22,at:.12});break;
 case'throw':play('event','pin',{...o,g:.42});play('event','spoon',{...o,g:.17,at:.10});play('move','swing0',{...o,g:.2,at:.08});break;
 case'smoke':play('event','gas',{x:p.x,y:.3,z:p.z,g:.32,ref:7,far:30});break;
 case'take':play('event','siren',{g:.13,bus:'air'});break;case'drop':play('event','cloth',{...o,g:.3});break;
 case'score':play('event','bell',{g:.20,bus:'ui'});play('event','crowd',{g:.16,at:.25,bus:'air'});break;
 case'heal':play('event','med',{...o,g:.34});break;
 case'win':play('event','crowd',{g:.36,bus:'ui'});play('event','bell',{g:.26,bus:'ui'});break}}
function ui(k){open();if(k==='go')play('viper_w','bolt',{g:.36,bus:'ui'});else if(k==='back')play('viper_w','dry',{g:.32,bus:'ui'});else if(k==='deny')play('viper_w','dry',{g:.36,r:.8,bus:'ui'});else if(k==='big'){play('viper_w','in',{g:.46,bus:'ui'})}else play('viper_w','safe',{g:.4,r:rnd(.97,1.04),bus:'ui'})}
function gun(i){const n=arms[i].snd;play(n,'shot'+take(n,3),{g:.8*LOUD[i],bus:'ui'})} // armory test shot
// reloads are followed by their progress, so a cancelled one goes quiet
const prog={};
const STEPS={2:[[.10,'open'],[.22,'out'],[.57,'in'],[.73,'close'],[.83,'bolt']],3:[[.2,'out'],[.57,'in'],[.69,'cycle']],4:[[.17,'shell0'],[.33,'shell1'],[.49,'shell2'],[.65,'shell0'],[.84,'pump']],9:[[.10,'out'],[.50,'in'],[.74,'bolt']]};
function reloads(g){for(const p of g.players){const w=weapon(p),u=p.load>0&&!p.dead?1-p.load/(p.loadTime||w.load):-1,q=prog[p.id]??=-1;if(u<0){prog[p.id]=-1;continue}if(q<0||u<q){prog[p.id]=0;if(p.mag[p.slot]===0)play(w.snd==='comet'?'comet':w.snd+'_w','dry',{x:p.x,y:p.y+1.2,z:p.z,src:p,ref:2.5,far:9,g:.36,own:near(p)})}
 const a=prog[p.id];for(const[m,c]of STEPS[w.i]||[[.2,'out'],[.56,'in'],[.75,'bolt']])if(a<m&&u>=m)play(w.snd==='comet'?'comet':w.snd+'_w',c,{x:p.x,y:p.y+1.2,z:p.z,src:p,ref:3,far:13,g:near(p)?.36:.4,own:near(p)});prog[p.id]=u}}
function step(p,s,foot,v){FX.stepFX(p,foot,v);if(!ac)return;const x=p.x,z=p.z,own=near(p),wet=abs(p.y)<.09&&FX.wetAt(x,z),k=(p.stance===1?.45:p.stance===2?.3:1)*clamp(v/5.5,.3,1.15);if(p.who===3&&p.active>0&&!own)return;
 play('move',wet&&random()<.8?'wet'+take('wet',4):'step'+take('step',8),{x,y:p.y+.1,z,ref:4.5,far:20,g:(own?.13:.44)*k,r:rnd(.93,1.07),own});if(v>5.3&&random()<.35)play('move','grit'+take('grit',2),{x,y:p.y+.1,z,ref:4,far:14,g:.06*k,own})}
// rounds that pass close by crack
function cracks(g){for(const b of g.bullets){if(b.near||b.v<343||b.n)continue;for(const e of ears){if(b.p.id===e.id)continue;const rx=e.x-b.x,ry=e.y-b.y,rz=e.z-b.z,t=rx*b.dx+ry*b.dy+rz*b.dz;if(t>0)continue;const d=hypot(rx-b.dx*t,ry-b.dy*t,rz-b.dz*t);if(-t>min(b.go,30))continue;b.near=1;if(d<3.2){const l=max(d,.05),q=[e.x-(rx-b.dx*t)/l*4,e.y-(ry-b.dy*t)/l*4,e.z-(rz-b.dz*t)/l*4];play('impact','crack'+take('crack',4),{g:1.1*exp(-d*.62)*1.5,x:q[0],y:q[1],z:q[2],ref:8,far:20,r:rnd(.94,1.08)})}}}}
// ------------------------------------------------------------------ the city around the match
function startAir(){if(loops.city||!buf.city||ac.state!=='running')return;loops.city=play('city','city',{g:.085,loop:1,bus:'air'});for(const[k,ref,g]of[['vent',1.7,.10],['heli',24,.30],['hum',1.4,.085]]){const s0=ears.length?null:(ears=[{x:0,y:1.6,z:0,a:0,id:-1}]);const V=loops[k]=play('city',k,{g,x:ears[0].x,y:ears[0].y,z:ears[0].z+.1,ref,far:1e4,loop:1,bus:'air'});if(s0)ears=[];if(V?.o){V.o.at={x:0,z:0,y:-60};V.o.src=V.o.at;V.o.high=0;V.g=1;if(k==='heli'){V.o.pass=1;V.o.sky=1;V.o.wall=false}}}}
const set=(V,g,pan,f)=>{if(!V)return;const t=ac.currentTime;V.g=g;V.v.gain.setTargetAtTime(g*V.k,t,.12);if(V.p&&pan!==undefined)V.p.pan.setTargetAtTime(clamp(pan,-1,1),t,.12);if(V.f&&f)V.f.frequency.setTargetAtTime(f,t,.15)};
let nextOdd=14,oddK=0;const NEONS={springfield:[[-11.4,-6.7],[11.4,6.7],[-6.7,11.4],[6.7,-11.4],[-30,-30],[30,30],[-30,30],[30,-30],[-10.6,-26],[10.6,26],[-26,10.6],[26,-10.6]],harbor:[[0,0],[17,-7.5],[-17,7.5]],garage:[[-15,0],[0,0],[15,0],[17,20],[-15,14],[15,-14]],power:[[-18,0],[18,0],[-9,-1],[9,-1],[0,18],[-11,-15],[11,-15]],roof:[[8,23],[-15,3],[-8,14]]},VENTS={springfield:[[2.2,-8.2],[-8.2,-2.2],[-2.2,8.2],[8.2,2.2]],harbor:[[-20,15],[14,-8.6]],garage:[[-18,18],[3,-20],[0,8]],power:[[-13.6,16.8],[-18.6,19.4]],roof:[[-9,-10],[5,-11],[18,-10],[-2,-16],[19,19],[-3,18]]};
function air(g){if(!loops.city||!ears.length)return;const ship=g.rigs&&g.rigs.find(r=>r.kind==='gunship'&&r.mode!=='fall'),e=ears[0],h=ship||Visual.heli,H=loops.heli?.o;if(H){H.src.x=h.x;H.src.y=h.y;H.src.z=h.z;H.ref=ship?40:24}
 const nearest=(L,V,y)=>{if(!V?.o)return;let q=1e9,b=null;for(const c of L||[]){const d=hypot(c[0]-e.x,c[1]-e.z);if(d<q){q=d;b=c}}const s=V.o.src;s.x=b?b[0]:e.x;s.z=b?b[1]:e.z+400;s.y=y};nearest(NEONS[Ops.place.name],loops.hum,3);nearest(VENTS[Ops.place.name],loops.vent,2.4);
 if(ac.currentTime>nextOdd&&!Ops.place.roof){nextOdd=ac.currentTime+rnd(17,42);const k=['dog','train','siren','dog','thunder'][oddK++%5],th=rnd(0,2*PI),D=k==='thunder'?60:34,far0={x:e.x+sin(th)*D,y:k==='thunder'?45:4,z:e.z+cos(th)*D,ref:1e4,far:1e4,sky:1};if(k==='dog'){play('event','dog0',{g:.055,...far0,lp:2600,bus:'air'});play('event','dog1',{g:.05,...far0,lp:2600,at:.62,bus:'air'});if(random()<.6)play('event','dog0',{g:.045,...far0,lp:2400,at:1.5,bus:'air'})}else play('event',k,{g:k==='thunder'?.19:k==='train'?.08:.045,...far0,lp:k==='thunder'?3000:k==='siren'?1400:2000,bus:'air'})}}
const motors=new Map();
function rockets(g){for(const r of g.rockets)if(r.kind==='rocket'){let m=motors.get(r);if(!m){m=play('comet','motor',{x:r.x,y:r.y,z:r.z,src:r,ref:10,far:60,g:.6,r:1.1});if(m){motors.set(r,m);if(m.o)m.o.pass=1}}}for(const[r,m]of motors)if(!g.rockets.includes(r)){stop(m,.05);motors.delete(r)}}
function frame(g,views){ // once per frame
 if(!ac||ac.state!=='running')return;if(g0!==g){const old=g0;g0=g;for(const k in prog)prog[k]=-1;lastShot={};recent.length=0;
  if(old)for(const v of voices.slice())if(!v.loop&&v.bus!=='ui')stop(v,.05);
  low.frequency.cancelScheduledValues(ac.currentTime);low.frequency.setTargetAtTime(20000,ac.currentTime,.03)
 }ears=views.map(v=>{const p=v.p;return{x:p.x,y:p.y+(p.dead?.6:p.eye),z:p.z,a:p.a,t:p.pitch||0,id:v.free?-1:p.id}});events(g);reloads(g);cracks(g);rockets(g);air(g);soar();follow()}
function volume(v){vol=clamp(v,0,1);if(out)out.gain.setTargetAtTime(muted?0:vol,ac.currentTime,.03)}
function mute(m){muted=!!m;volume(vol)}
if(typeof document!=='undefined')document.addEventListener('visibilitychange',()=>{if(!ac)return;if(document.hidden)ac.suspend().catch(()=>{});else ac.resume().then(startAir).catch(()=>{})});
Crew.onStep(step);FX.onPop((x,y,z)=>{const e=place(x,2,z,20,200);play('event',random()<.5?'works':'works1',{x,y:3,z,ref:26,far:90,g:.55,len:.5})});
function space(on){spatial=!!on;for(const v of voices)if(v.p3)v.p3.panningModel=on?'HRTF':'equalpower'}
return{space,place,load,open,decode,play,stop,frame,signal,ui,gun,volume,music,mute,get muted(){return muted},get vol(){return vol},get ready(){return ready},get ac(){return ac},voices,buf,off}
})();
