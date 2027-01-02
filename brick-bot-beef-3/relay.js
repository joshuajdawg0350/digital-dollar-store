/* Backup route for phone controls when a network blocks direct links: a tiny
   MQTT client over secure WebSocket, on the public relays our other games use.
   Only stick positions and the score line travel here. */
(function(host){
'use strict';
const local=/[?&]relay=(\d+)/.exec(location.search),dev=/^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const URLS=local&&dev?['ws://127.0.0.1:'+local[1]]:['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt'];
const E=new TextEncoder,D=new TextDecoder,str=s=>{const b=E.encode(s);return[b.length>>8,b.length&255,...b]};
const pack=(h,body)=>{let n=body.length;const o=[h];do{let b=n%128;n=n>>7;if(n)b|=128;o.push(b)}while(n);return new Uint8Array([...o,...body])};
function link(url,topic,got,up){
 let ws,ping,buf=new Uint8Array(0),ready=false,dead=false,wait=1000;
 const open=()=>{
  if(dead)return;try{ws=new WebSocket(url,'mqtt')}catch{return}
  ws.binaryType='arraybuffer';buf=new Uint8Array(0);
  ws.onopen=()=>ws.send(pack(16,[...str('MQTT'),4,2,0,40,...str('hcb'+Math.random().toString(36).slice(2,12))]));
  ws.onmessage=e=>{
   const a=new Uint8Array(e.data),b=new Uint8Array(buf.length+a.length);b.set(buf);b.set(a,buf.length);buf=b;
   for(;;){
    if(buf.length<2)return;let n=0,k=1,m=1,c;do{if(k>=buf.length)return;c=buf[k++];n+=(c&127)*m;m*=128}while(c&128&&k<5);
    if(n>65536){ws.close();return}if(buf.length<k+n)return;
    const type=buf[0]>>4,body=buf.slice(k,k+n);buf=buf.slice(k+n);
    if(type===2&&body[1]===0)ws.send(pack(130,[0,1,...str(topic),0]));
    else if(type===9){ready=true;wait=1000;up?.()}
    else if(type===3){const t=body[0]<<8|body[1];try{got(JSON.parse(D.decode(body.slice(2+t))))}catch{}}
   }
  };
  ws.onclose=()=>{ready=false;if(!dead)setTimeout(open,wait=Math.min(8000,wait*1.7))}
 };
 open();ping=setInterval(()=>{if(ready&&ws.readyState===1)ws.send(new Uint8Array([192,0]))},25000);
 return{get ready(){return ready&&ws.readyState===1},send(t,m){if(this.ready&&ws.bufferedAmount<20000)ws.send(pack(48,[...str(t),...E.encode(JSON.stringify(m))]))},close(){dead=true;clearInterval(ping);try{ws.close()}catch{}}}
}
const wire=()=>{const on={};return{on(k,f){(on[k]??=[]).push(f)},fire(k,v){for(const f of on[k]||[])f(v)}}};
const base=c=>'hustlecity/bbb3/'+c.toLowerCase();
host.Relay={
 // The shared screen listens on every relay and answers on the one it heard.
 host(code,join){
  const conns=new Map(),links=URLS.map(u=>{const l=link(u,base(code)+'/h',p=>{
    if(!p||typeof p.i!=='string'||!/^[a-z0-9]{6,16}$/.test(p.i))return;let c=conns.get(p.i);
    if(p.m&&p.m.t==='join'){
     if(c&&c.open){return}if(conns.size>12)conns.clear();
     const w=wire();c={open:true,relay:true,peer:null,on:w.on,fire:w.fire,send(m){l.send(base(code)+'/p/'+p.i,m)},close(){this.open=false;conns.delete(p.i)}};conns.set(p.i,c);join(c);c.fire('open');return}
    if(!c)return;if(p.m&&p.m.t==='bye'){c.close();c.fire('close');return}c.fire('data',p.m)});return l});
  return{close(){links.forEach(l=>l.close())}}
 },
 join(code){
  const id=Math.random().toString(36).slice(2,12).padEnd(8,'0'),w=wire();let use=null,ask;
  const links=URLS.map(u=>{const l=link(u,base(code)+'/p/'+id,m=>{if(!use){use=l;clearInterval(ask);c.open=true;w.fire('open')}if(use===l)w.fire('data',m)},()=>l.send(base(code)+'/h',{i:id,m:{t:'join'}}));return l});
  ask=setInterval(()=>links.forEach(l=>l.send(base(code)+'/h',{i:id,m:{t:'join'}})),1500);
  const c={open:false,relay:true,on:w.on,send(m){use?.send(base(code)+'/h',{i:id,m})},close(){clearInterval(ask);this.send({t:'bye'});this.open=false;setTimeout(()=>links.forEach(l=>l.close()),200)}};
  return c
 }
};
})(window);
