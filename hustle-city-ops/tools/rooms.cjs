// Exercise four independent copies of the shipped room code. Only the WebSocket
// switch is simulated. No game data or passphrase is sent to external services.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),{randomBytes,pbkdf2Sync,createCipheriv}=require('node:crypto')
const wire=new Map(),traffic=[];
class Switch{
 constructor(url){this.src=new URL(url).searchParams.get('id');wire.set(this.src,this);this.readyState=1;setImmediate(()=>{this.onopen?.();this.onmessage({data:'{"type":"OPEN"}'})})}
 send(s){const o=JSON.parse(s);if(o.type==='OFFER'){traffic.push(s);setImmediate(()=>wire.get(o.dst)?.onmessage({data:JSON.stringify({...o,src:this.src})}))}}
 close(){wire.delete(this.src);this.readyState=3;this.onclose?.()}
}
const script=fs.readFileSync(__dirname+'/../meet.js','utf8')+'\nMeet';
const channel=()=>vm.runInNewContext(script,{performance,WebSocket:Switch,window:{MEETING_POINTS:[{k:'peer',u:'wss://test.invalid/?key=local'}]},TextEncoder,TextDecoder,crypto,atob,btoa,setImmediate,setTimeout,clearTimeout,setInterval,clearInterval});
function example(pass){
 const salt=randomBytes(16),iv=randomBytes(12),key=pbkdf2Sync(pass,salt,600000,32,'sha256'),box=createCipheriv('aes-256-gcm',key,iv);
 return Buffer.concat([salt,iv,box.update(randomBytes(32)),box.final(),box.getAuthTag()]).toString('base64url')
}
async function check(ticket,password){
 const family=!!ticket,players=Array.from({length:5},channel),[host,...guests]=players;
 const access=await Promise.all(players.map(p=>family?p.unlock(ticket,password):null));
 if(family)await assert.rejects(host.unlock(ticket,'incorrect sample'),/password/);
 const session=await host.create({op:0,goal:3,diff:1,gear:[0,7]},()=>false,access[0]);
 const join=(g,op)=>g.join({code:session.code,op,gear:[op,7]},()=>false,()=>{},access[op]);
 const others=await Promise.all(guests.slice(0,3).map((g,i)=>join(g,i+1)));
 await assert.rejects(join(guests[3],2),/already has/);
 const list=await host.call('lobby',session);
 assert.deepEqual([...list.seats.map(x=>x.op)].sort(),[0,1,2,3]);
 for(let i=0;i<3;i++){
  await host.call('offer',{...session,target:i+1,sdp:'offer-'+i});
  const l=await guests[i].call('lobby',others[i]);
  assert.equal(l.seats.find(t=>t.op===i+1).offer,'offer-'+i);
  await guests[i].call('answer',{...others[i],sdp:'answer-'+i});
 }
 const final=await host.call('lobby',session);
 for(let i=1;i<4;i++)assert.equal(final.seats.find(t=>t.op===i).answer,'answer-'+(i-1));
 if(family)assert(traffic.every(s=>!s.includes(password)&&!s.includes('answer-')&&!s.includes('offer-')));
 await guests[1].call('leave',others[1]);guests[1].close();
 await join(guests[3],2);
 players.forEach(p=>p.close());
 console.log(family?'Family':'Standard','4 seats, duplicate rejection, SDP exchange and rejoin passed');
 traffic.length=0
}
(async()=>{const pass=process.env.ROOM_WORD||'sample-only';await check(process.env.INVITE||example(pass),pass);await check(null)})().catch(e=>{console.error(e.message);process.exit(1)})
