'use strict';
// Squads on a site that has no room service, the same way Hustle City Ops 1 and 2 do it. Public meeting points pass the first few sealed
// messages between the players (who is here, how to reach each other). After that everyone talks directly, and no game packet goes through them.
const Meet=(()=>{
 const POINTS=window.MEETING_POINTS||[{k:'peer',u:'wss://0.peerjs.com/peerjs?key=peerjs'},{k:'mqtt',u:'wss://broker.emqx.io:8084/mqtt'},{k:'mqtt',u:'wss://broker.hivemq.com:8884/mqtt'}];
 const ICE=window.ICE_SERVERS||[{urls:['stun:stun.l.google.com:19302','stun:stun.cloudflare.com:3478']}];
 const AZ='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',rand=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),v=>AZ[v%32]).join(''),now=()=>performance.now();
 const enc=new TextEncoder(),dec=new TextDecoder(),SEATS=8,LONGEST=20000;
 const encode=a=>{let s='';for(const v of a)s+=String.fromCharCode(v);return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')};
 const decode=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
 const hexOf=a=>Array.from(a,n=>n.toString(16).padStart(2,'0')).join('');
 const place=async bytes=>({addr:hexOf(bytes.slice(0,16)),key:await crypto.subtle.importKey('raw',bytes.slice(16,48),'AES-GCM',false,['encrypt','decrypt'])});
 // A family invite carries a password-wrapped random room name and key. No password or family room is shipped with the game.
 async function unlock(ticket,password){
  if(!password)throw Error('Enter the shared room password.');
  const data=decode(ticket),secret=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveKey']);
  const wrap=await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt:data.slice(0,16)},secret,{name:'AES-GCM',length:256},false,['decrypt']);
  let bytes;try{bytes=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:data.slice(16,28)},wrap,data.slice(28)))}
  catch{throw Error('Check the password and use the same family link on each device.')}
  return place(bytes)
 }
 // An ordinary squad code makes its own room name and key, so the meeting points never see the code
 async function derive(code){const s=await crypto.subtle.importKey('raw',enc.encode(code),'PBKDF2',false,['deriveBits']);return place(new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',iterations:200000,salt:enc.encode('hustle city alien ops, squad code')},s,384)))}
 // ------------------------------------------------------------------ the two kinds of meeting point. say() reaches everyone else in the room
 function peer(url,addr,got,up){ // a PeerJS server knows names, not rooms: everyone takes the first free of eight names and speaks to the other seven
  let ws,beat,retry,over=false,ready=false,k=Math.floor(Math.random()*SEATS),taken=0;const token=rand(12),name=i=>'hcao-'+addr+'-'+i;
  function open(){if(over)return;const mine=ws=new WebSocket(url+'&id='+name(k)+'&token='+token+'&version=1.5.5');let next=0;
   ws.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch{return}if(m.type==='OPEN'){ready=true;taken=0;up()}else if(m.type==='ID-TAKEN'){next=1;ws.close()}else if(m.type==='OFFER'&&m.payload)got(m.payload.box)};
   ws.onopen=()=>{clearInterval(beat);beat=setInterval(()=>{if(ws.readyState===1)ws.send('{"type":"HEARTBEAT"}')},5000)};
   ws.onclose=()=>{if(ws!==mine)return;ready=false;clearInterval(beat);if(over)return;if(next){k=(k+1)%SEATS;taken++}retry=setTimeout(open,next&&taken<SEATS?60:3500)}}open();
  return{say(box){if(!ready||ws.readyState!==1)return false;for(let i=0;i<SEATS;i++)if(i!==k)ws.send(JSON.stringify({type:'OFFER',dst:name(i),payload:{box}}));return true},close(){over=true;clearTimeout(retry);clearInterval(beat);ws.close()}}
 }
 function mqtt(url,addr,got,up){ // an MQTT broker: the room is one topic, and everyone listens to it
  const str=s=>{const b=enc.encode(s);return[b.length>>8,b.length&255,...b]},topic='hustlecityalienops/1/'+addr;
  const pack=(h,body)=>{let n=body.length;const len=[];do{let b=n%128;n=n/128|0;if(n)b|=128;len.push(b)}while(n);return new Uint8Array([h,...len,...body])};
  let ws,beat,retry,over=false,ready=false,buf=new Uint8Array(0);
  function open(){if(over)return;ws=new WebSocket(url,'mqtt');ws.binaryType='arraybuffer';buf=new Uint8Array(0);
   ws.onopen=()=>{ws.send(pack(0x10,[...str('MQTT'),4,2,0,60,...str('hca'+rand(14))]));clearInterval(beat);beat=setInterval(()=>{if(ws.readyState===1)ws.send(new Uint8Array([0xC0,0]))},25000)};
   ws.onmessage=e=>{const a=new Uint8Array(e.data);if(buf.length+a.length>512000){ws.close();return}const b=new Uint8Array(buf.length+a.length);b.set(buf);b.set(a,buf.length);buf=b;
    for(;;){let n=0,m=1,i=1,d;do{if(i>=buf.length)return;if(i>4){ws.close();return}d=buf[i++];n+=(d&127)*m;m*=128}while(d&128);if(buf.length<i+n)return;const h=buf[0]>>4,p=buf.subarray(i,i+n);buf=buf.slice(i+n);
     if(h===2){if(p[1])return ws.close();ws.send(pack(0x82,[0,1,...str(topic),0]))}else if(h===9){if(p.length<3||p[2]!==0)return ws.close();ready=true;up()}
     else if(h===3){const t=p[0]<<8|p[1];try{got(dec.decode(p.subarray(2+t)))}catch{}}}};
   ws.onclose=()=>{ready=false;clearInterval(beat);if(!over)retry=setTimeout(open,4000)}}open();
  return{say(box){if(!ready||ws.readyState!==1)return false;ws.send(pack(0x30,[...str(topic),...enc.encode(box)]));return true},close(){over=true;clearTimeout(retry);clearInterval(beat);ws.close()}}
 }
 // One room at all meeting points at once: any one of them is enough, and what arrives twice counts once. Everything is sealed with the room's key
 function connect(access,me,hear){
  const S=[],seen=new Set(),aad=enc.encode('alien ops '+access.addr);let up,id;const ready=new Promise(r=>{up=v=>{clearTimeout(id);r(v)};id=setTimeout(()=>up(false),8000)});
  const got=async box=>{if(typeof box!=='string'||box.length>65000)return;try{const a=decode(box),m=JSON.parse(dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:a.slice(0,12),additionalData:aad},access.key,a.slice(12))));
   if(!m||typeof m!=='object'||typeof m.f!=='string'||m.f===me||m.to&&m.to!==me||seen.has(m.i))return;seen.add(m.i);if(seen.size>600)seen.delete(seen.values().next().value);hear(m)}catch{}}; // not from this room
  for(const p of POINTS)try{S.push((p.k==='peer'?peer:mqtt)(p.u,access.addr,got,()=>up(true)))}catch{}
  if(!S.length)up(false);
  return{ready,async say(m){const iv=crypto.getRandomValues(new Uint8Array(12));try{const d=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad},access.key,enc.encode(JSON.stringify({...m,f:me,i:rand(8)})))),p=new Uint8Array(12+d.length);p.set(iv);p.set(d,12);const box=encode(p);for(const s of S)try{s.say(box)}catch{}}catch{}},close(){up(false);for(const s of S)s.close()}}
 }
 // ------------------------------------------------------------------ the room: everyone linked to everyone, each saying the newest thing about itself
 // Whoever has no direct way to somebody gets that player's words through a third one who has both.
 async function join(access){
  const me=rand(12),L=new Map(),W=new Map();let open=true,said=null,n=0,born=now(),helloAt=-1e9,snap=null; // L: links. W: what each player last said
  const linked=()=>[...L].filter(([,l])=>l.dc&&l.dc.readyState==='open').map(([k])=>k);
  const line=connect(access,me,m=>{if(!open)return;const f=m.f;
   if(m.t==='hi'){if(me<f)offer(f);else if(!live(f)&&!(L.get(f)&&now()-L.get(f).at<9000)&&now()-(greeted.get(f)||-1e9)>1500){greeted.set(f,now());line.say({t:'hi',to:f})}}
   else if(m.t==='offer'&&f<me)answer(f,m);else if(m.t==='answer'){const l=L.get(f);if(l&&l.n===m.n&&l.pc.signalingState==='have-local-offer')l.pc.setRemoteDescription({type:'answer',sdp:String(m.sdp)}).catch(()=>drop(f,l))}
  }),greeted=new Map(),live=f=>{const l=L.get(f);return!!(l&&l.dc&&l.dc.readyState==='open')};
  const hi=()=>{helloAt=now();line.say({t:'hi'})};
  function drop(f,l,gone){if(L.get(f)!==l)return;L.delete(f);snap=null;clearTimeout(l.t);clearTimeout(l.down);if(l.dc)l.dc.onmessage=l.dc.onclose=l.dc.onopen=null;l.pc.onconnectionstatechange=l.pc.ondatachannel=null;try{l.pc.close()}catch{}if(gone)W.delete(f);else if(open)setTimeout(()=>{if(open&&!live(f))hi()},400+Math.random()*600)}
  function start(f,no){const old=L.get(f);if(old)drop(f,old);const pc=new RTCPeerConnection({iceServers:ICE}),l={pc,n:no,at:now(),dc:null,links:[]};L.set(f,l);
   l.t=setTimeout(()=>{if(!live(f))drop(f,l)},15000);pc.onconnectionstatechange=()=>{clearTimeout(l.down);if(pc.connectionState==='failed')drop(f,l);else if(pc.connectionState==='disconnected')l.down=setTimeout(()=>drop(f,l),3500)};return l}
  function wire(f,l,dc){l.dc=dc;dc.onopen=()=>{clearTimeout(l.t);snap=null;push(f)};dc.onclose=()=>drop(f,l);dc.onmessage=e=>{if(typeof e.data==='string'&&e.data.length<LONGEST&&open)take(f,l,e.data)};if(dc.readyState==='open')dc.onopen()}
  const gathered=pc=>new Promise(r=>{if(pc.iceGatheringState==='complete')return r();const done=()=>{clearTimeout(t);pc.onicegatheringstatechange=null;r()},t=setTimeout(done,3000);pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete')done()}});
  async function offer(f){if(live(f)||L.get(f)&&now()-L.get(f).at<9000||L.size>=SEATS)return;const l=start(f,rand(6)),pc=l.pc;try{wire(f,l,pc.createDataChannel('squad',{ordered:false,maxRetransmits:0}));await pc.setLocalDescription(await pc.createOffer());await gathered(pc);if(L.get(f)===l)line.say({t:'offer',to:f,n:l.n,sdp:pc.localDescription.sdp})}catch{drop(f,l)}}
  async function answer(f,m){const was=L.get(f);if(was&&was.n===m.n||!was&&L.size>=SEATS||typeof m.sdp!=='string')return;const l=start(f,String(m.n)),pc=l.pc;try{pc.ondatachannel=e=>{if(L.get(f)===l)wire(f,l,e.channel)};await pc.setRemoteDescription({type:'offer',sdp:m.sdp});await pc.setLocalDescription(await pc.createAnswer());await gathered(pc);if(L.get(f)===l)line.say({t:'answer',to:f,n:l.n,sdp:pc.localDescription.sdp})}catch{drop(f,l)}}
  const give=(l,s)=>{try{if(l.dc&&l.dc.readyState==='open'&&l.dc.bufferedAmount<60000)l.dc.send(s)}catch{}};
  const words=()=>JSON.stringify({n:++n,d:said,l:linked()}),push=f=>{if(said&&L.get(f))give(L.get(f),words())};
  function take(f,l,s){let m;try{m=JSON.parse(s)}catch{return}if(!m||typeof m!=='object')return;
   if(m.bye){drop(f,l,true);return}
   if(m.o){if(typeof m.o==='string'&&m.o!==me&&!live(m.o)&&m.d)keep(m.o,m,true);return} // passed on by a third player
   if(typeof m.n!=='number')return;l.links=Array.isArray(m.l)?m.l.filter(x=>typeof x==='string').slice(0,SEATS):[];if(!m.d||!keep(f,m))return;
   for(const[x,q]of L)if(x!==f&&live(x)&&q.links.length&&!q.links.includes(f)&&!l.links.some(y=>y<me&&q.links.includes(y)&&live(y)))give(q,JSON.stringify({o:f,n:m.n,d:m.d}))}
  function keep(f,m,far){const w=W.get(f);if(w&&!(m.n>w.n))return false;W.set(f,{n:m.n,d:m.d,at:now(),far:!!far});snap=null;return true}
  const tick=setInterval(()=>{if(!open)return;const t=now();for(const[f,w]of W)if(!live(f)&&t-w.at>5000){W.delete(f);snap=null}
   const k=linked(),known=new Set(k);for(const[,l]of L)for(const x of l.links)if(x!==me)known.add(x);const lost=[...known].some(x=>!live(x));
   if(t-helloAt>(t-born<4000?900:lost?5000:t-born<20000?2500:k.length?15000:6000))hi()},300);
  if(!await line.ready){open=false;clearInterval(tick);line.close();throw Object.assign(Error('No connection to set up the squad.'),{code:'offline'})}
  hi();
  return{peers(){return snap||(snap=[{peer:me,sameTab:true,kind:'viewer',presence:said},...[...W].map(([k,w])=>({peer:k,sameTab:false,kind:'viewer',presence:w.d}))])},
   async presence(d){if(!open)return;said=d;const s=words();if(s.length<LONGEST)for(const[,l]of L)give(l,s)},
   async leave(){if(!open)return;for(const[,l]of L){give(l,'{"bye":1}');give(l,'{"bye":1}')}open=false;clearInterval(tick);setTimeout(()=>{line.close();for(const[f,l]of[...L])drop(f,l,true)},250)},
   // how many others are in the room, heard of or not yet
   get crowd(){const s=new Set(linked());for(const k of linked())for(const x of L.get(k).links)s.add(x);for(const k of W.keys())s.add(k);s.delete(me);return s.size},get me(){return me},get links(){return linked().length}}
 }
 return{join,unlock,derive,able:()=>typeof RTCPeerConnection==='function'&&typeof WebSocket==='function'&&!!(globalThis.crypto&&crypto.subtle)}
})();
