'use strict';
// Rooms on a site that has no room service: the host's phone keeps the room itself. Public meeting points pass the first few
// messages between the phones (who wants in, how to reach each other). After that the phones talk directly, and no game packet goes through them.
const Meet=(()=>{
 const POINTS=window.MEETING_POINTS||[{k:'peer',u:'wss://0.peerjs.com/peerjs?key=peerjs'},{k:'mqtt',u:'wss://broker.emqx.io:8084/mqtt'},{k:'mqtt',u:'wss://broker.hivemq.com:8884/mqtt'}];
 const AZ='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',rand=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),v=>AZ[v%32]).join(''),now=()=>performance.now();
 const fail=(status,text)=>Object.assign(Error(text),{status});
 let room=null,line=null,hostAt='',ask=0,waits=new Map(),direct=null,onBye=null;
 // A family invite carries a password-wrapped random room identifier and signaling key.
 // No password, fixed room name or credential is shipped with the game.
 const enc=new TextEncoder(),dec=new TextDecoder();
 const encode=a=>btoa(String.fromCharCode(...a)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
 const decode=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
 async function unlock(ticket,password){
  if(!crypto.subtle)throw Error('Open the HTTPS play link to use a family room.');
  if(!password)throw Error('Enter the shared room password.');
  const data=decode(ticket);
  const secret=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveKey']);
  const wrap=await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt:data.slice(0,16)},secret,{name:'AES-GCM',length:256},false,['decrypt']);
  let bytes;
  try{bytes=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:data.slice(16,28)},wrap,data.slice(28)))}
  catch{throw Error('Check the password and use the same family link on each phone.')}
  const addr='F'+Array.from(bytes.slice(0,16),n=>n.toString(16).padStart(2,'0')).join('');
  const key=await crypto.subtle.importKey('raw',bytes.slice(16),'AES-GCM',false,['encrypt','decrypt']);
  return {addr,key}
 }
 function protectedLine(addr,hear,access){
  if(!access)return connect(addr,hear);
  const wire=connect(addr,async(src,msg)=>{
   if(typeof msg.box!=='string'||msg.box.length>65000)return;
   try{const a=decode(msg.box),data=await crypto.subtle.decrypt({name:'AES-GCM',iv:a.slice(0,12),additionalData:enc.encode(src+'|'+addr)},access.key,a.slice(12));
    hear(src,JSON.parse(dec.decode(data)))
   }catch{} // Ignore packets that don't belong to this invite.
  });
  return {...wire,send(dst,msg){
   const iv=crypto.getRandomValues(new Uint8Array(12));
   crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode(addr+'|'+dst)},access.key,enc.encode(JSON.stringify(msg))).then(data=>{
    const packet=new Uint8Array(12+data.byteLength);packet.set(iv);packet.set(new Uint8Array(data),12);wire.send(dst,{box:encode(packet)})
   }).catch(()=>{});
   return true
  }}
 }
 // ------------------------------------------------------------------ the two kinds of meeting point
 function peer(url,addr,got,up){ // a PeerJS server: every phone has a name there, and the server hands on what is addressed to it
  let ws,beat,retry,over=false,ready=false;const token=rand(12);
  function open(){if(over)return;ws=new WebSocket(url+'&id='+addr+'&token='+token+'&version=1.5.5');
   ws.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch{return}if(m.type==='OPEN'){ready=true;up()}else if(m.type==='OFFER'&&m.payload)got(m.src,m.payload)};
   ws.onopen=()=>{clearInterval(beat);beat=setInterval(()=>{if(ws.readyState===1)ws.send('{"type":"HEARTBEAT"}')},5000)};
   ws.onclose=()=>{ready=false;clearInterval(beat);if(!over)retry=setTimeout(open,3500)}}open();
  return{send(dst,m){if(!ready||ws.readyState!==1)return false;ws.send(JSON.stringify({type:'OFFER',dst,payload:m}));return true},close(){over=true;clearTimeout(retry);clearInterval(beat);ws.close()}}
 }
 function mqtt(url,addr,got,up){ // an MQTT broker: every phone listens to a topic of its own
  const E=new TextEncoder(),D=new TextDecoder(),str=s=>{const b=E.encode(s);return[b.length>>8,b.length&255,...b]},top=a=>'hustlecityops2/1/'+a;
  const pack=(h,body)=>{let n=body.length;const len=[];do{let b=n%128;n=n/128|0;if(n)b|=128;len.push(b)}while(n);return new Uint8Array([h,...len,...body])};
  let ws,beat,retry,over=false,ready=false,buf=new Uint8Array(0);
  function open(){if(over)return;ws=new WebSocket(url,'mqtt');ws.binaryType='arraybuffer';buf=new Uint8Array(0);
   ws.onopen=()=>{ws.send(pack(0x10,[...str('MQTT'),4,2,0,60,...str('hco'+rand(14))]));clearInterval(beat);beat=setInterval(()=>{if(ws.readyState===1)ws.send(new Uint8Array([0xC0,0]))},25000)};
   ws.onmessage=e=>{const a=new Uint8Array(e.data);if(buf.length+a.length>512000){ws.close();return}const b=new Uint8Array(buf.length+a.length);b.set(buf);b.set(a,buf.length);buf=b;
    for(;;){let n=0,m=1,i=1,d;do{if(i>=buf.length)return;if(i>4){ws.close();return}d=buf[i++];n+=(d&127)*m;m*=128}while(d&128);if(buf.length<i+n)return;const h=buf[0]>>4,p=buf.subarray(i,i+n);buf=buf.slice(i+n);
     if(h===2){if(p[1])return ws.close();ws.send(pack(0x82,[0,1,...str(top(addr)),0]))}else if(h===9){if(p.length<3||p[2]!==0)return ws.close();ready=true;up()}
     else if(h===3){const t=p[0]<<8|p[1];try{const o=JSON.parse(D.decode(p.subarray(2+t)));got(String(o.f),o.m)}catch{}}}};
   ws.onclose=()=>{ready=false;clearInterval(beat);if(!over)retry=setTimeout(open,4000)}}open();
  return{send(dst,m){if(!ready||ws.readyState!==1)return false;ws.send(pack(0x30,[...str(top(dst)),...E.encode(JSON.stringify({f:addr,m}))]));return true},close(){over=true;clearTimeout(retry);clearInterval(beat);ws.close()}}
 }
 // One name at all meeting points at once: any one of them is enough, and what arrives twice counts once
 function connect(addr,hear){
  const S=[],seen=new Set();let up,id;const ready=new Promise(r=>{up=v=>{clearTimeout(id);r(v)};id=setTimeout(()=>up(false),8000)});
  const got=(src,m)=>{if(!m||typeof m!=='object'||typeof src!=='string')return;const k=src+':'+m.i;if(seen.has(k))return;seen.add(k);if(seen.size>600)seen.delete(seen.values().next().value);hear(src,m)};
  for(const p of POINTS)try{S.push((p.k==='peer'?peer:mqtt)(p.u,addr,got,()=>up(true)))}catch{}
  if(!S.length)up(false);
  return{ready,cancel:()=>up(false),send(dst,m){m={...m,i:rand(6)};let ok=false;for(const s of S)try{ok=s.send(dst,m)||ok}catch{}return ok},close(){up(false);for(const s of S)s.close()}}
 }
 // ------------------------------------------------------------------ the room itself, on the host's phone. The same calls a room service answers
 const clean=g=>Array.isArray(g)&&g.length===2&&g.every(v=>Number.isInteger(v)&&v>=0&&v<10)&&g[0]!==g[1]?g:null;
 function answer(b,from){
  const r=room;if(!r||!b)throw fail(410,'Room closed.');const act=b.act;
  if(act==='join'){
   const old=r.seats.find(s=>s.token===b.token);if(old){old.seen=now();old.at=from;return{code:r.code,token:old.token}}
   if(!Number.isInteger(b.op)||b.op<0||b.op>3||typeof b.token!=='string'||b.token.length<8)throw fail(400,'That didn’t work. Try again.');sweep();
   if(r.seats.some(s=>s.op===b.op))throw fail(409,'Someone already has that operator. Pick another.');
   r.seats.push({op:b.op,gear:clean(b.gear),token:b.token,at:from,seen:now()});return{code:r.code,token:b.token}
  }
  const me=r.seats.find(s=>s.token===b.token);if(!me)throw fail(410,'Your seat was released. Join again with the code.');me.seen=now();if(from)me.at=from;const own=me.op===r.owner;
  switch(act){
   case'lobby':if(own)sweep();return{phase:0,owner:r.owner,rules:r.rules,seats:r.seats.map(s=>({op:s.op,gear:s.gear,...(own?{answer:s.answer}:s===me?{offer:s.offer}:{})}))};
   case'offer':case'answer':{const t=r.seats.find(s=>s.op===(own?b.target:me.op));if(t&&typeof b.sdp==='string')t[act]=b.sdp;return{}}
   case'leave':if(own)return{};r.seats=r.seats.filter(s=>s!==me);return{}
  }
  throw fail(400,'Unknown request.')
 }
 const sweep=()=>{room.seats=room.seats.filter(s=>s.op===room.owner||now()-s.seen<12000||room.linked(s.op))};
 const reply=(b,from)=>{try{return{s:200,r:answer(b,from)}}catch(e){return{s:e.status||500,r:{error:e.message}}}};
 function hear(src,m){if(m.ask){if(room&&line)line.send(src,{re:m.ask,...reply(m.b,src)})}else if(m.re&&src===hostAt)settle(m);else if(m.bye&&src===hostAt)onBye?.()}
 function settle(m){const w=waits.get(m.re);if(!w)return;waits.delete(m.re);clearTimeout(w.t);clearInterval(w.k);m.s===200?w.ok(m.r||{}):w.no(fail(m.s,String(m.r?.error||'Room unavailable.').slice(0,120)))}
 function request(b,limit=6500){ // a guest asks the host: over the direct link when there is one, else through the meeting points. Asked again if no answer comes
  return new Promise((ok,no)=>{const q=++ask,go=()=>{const m={ask:q,b};if(!direct?.(m))line?.send(hostAt,m)},w={ok,no,k:setInterval(go,1500),t:setTimeout(()=>{waits.delete(q);clearInterval(w.k);no(Error('Connection interrupted. Check your network and try again.'))},limit)};waits.set(q,w);go()})
 }
 const nowhere=()=>fail(503,'No internet connection to set up the room. Check it and try again.');
 return{
  unlock,
  async create(b,linked,access){this.close();const code=access?'Family':rand(7),token=rand(12),l=line=protectedLine('hco2-'+(access?.addr||code),hear,access);const ok=await l.ready;if(l!==line)throw fail(410,'Room closed.');if(!ok){this.close();throw nowhere()}room={code,owner:b.op,rules:[b.goal,b.diff],linked,seats:[{op:b.op,gear:clean(b.gear),token,seen:now()}]};return{code,token,meet:true}},
  async join(b,way,bye,access){this.close();const token=rand(12);hostAt='hco2-'+(access?.addr||b.code);direct=way;onBye=bye;const l=line=protectedLine(hostAt+'-'+rand(8),hear,access);const ok=await l.ready;if(l!==line)throw fail(410,'Room closed.');if(!ok){this.close();throw nowhere()}
   try{const result=await request({...b,act:'join',token},7000);if(l!==line)throw fail(410,'Room closed.');return{...result,meet:true}}catch(e){if(l===line)this.close();throw e.status?e:fail(404,access?'No host answered. Ask one player to open the family room first.':'No room has that code. Check it with the host.')}},
  async call(act,b){if(room)return answer({...b,act});if(!line)throw fail(410,'Room closed.');return request({...b,act})},
  reply,settle,get host(){return!!room},
  quit(id){if(!room&&line)line.send(hostAt,{ask:++ask,b:{act:'leave',token:id.token}});this.close()},
  close(){const l=line,r=room;if(r&&l)for(const s of r.seats)if(s.at)l.send(s.at,{bye:1});room=line=direct=onBye=null;hostAt='';for(const w of waits.values()){clearTimeout(w.t);clearInterval(w.k);w.no(fail(410,'Room closed.'))}waits.clear();if(l){l.cancel();setTimeout(()=>l.close(),500)}}
 }
})();
