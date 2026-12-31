/* Short, interruptible haptics. Only the controllers assigned to this match
   receive a pulse. On a shared touchscreen the phone plays a single pattern. */
(function(host){
'use strict';
const nav=host.navigator,doc=host.document;
const clock=()=>host.performance?.now?.()??Date.now();
const slots=[null,null,null]; // P1, P2, phone
// Main pulse in milliseconds, heavy motor, light motor, quake echoes.
const profiles={
  jab:   [ 42,.42,.93,0], guard:[ 49,.27,1,0],
  smash: [ 96,.92,.92,1], burst:[120,.88,1,1],
  land:  [ 60,.71,.32,0], wall: [100,.91,.77,1],
  slam:  [137,1,.81,1],   grab: [114,.96,.86,1],
  finish:[166,1,1,2]
};
let blurred=false;
function visible(){
 return !blurred&&!doc?.hidden&&doc?.visibilityState!=='hidden'&&doc?.hasFocus?.()!==false
}
function attempt(fn){
 try{const result=fn();result?.catch?.(()=>{});return result!==false}catch{return false}
}
function drive(motor,ms,low,high){
 if(typeof motor.playEffect==='function'&&(!motor.effects?.length||motor.effects.includes('dual-rumble'))){
   if(attempt(()=>motor.playEffect('dual-rumble',{startDelay:0,duration:ms,strongMagnitude:low,weakMagnitude:high})))return true
 }
 return typeof motor.pulse==='function'&&attempt(()=>motor.pulse(Math.max(low,high),ms))
}
function cancel(i){
 const lane=slots[i];if(!lane)return;
 slots[i]=null;host.clearTimeout(lane.timer);
 if(clock()>lane.until)return;
 const m=lane.motor;
 if(!m)attempt(()=>nav.vibrate(0));
 else if(typeof m.reset!=='function'||!attempt(()=>m.reset()))drive(m,0,0,0)
}
function stop(){for(let i=0;i<slots.length;i++)cancel(i)}
function reserve(i,now,rank,length,motor){
 const old=slots[i];
 // Landing and wall events can follow the original hit in the same frame.
 // Let a harder impact break through, but preserve a heavy hit's decay.
 if(old&&now<old.lock&&rank<=old.rank)return;
 if(old)host.clearTimeout(old.timer);
 return slots[i]={motor,rank,until:now+length,lock:now+Math.max(54,length*.82)}
}
function pulse(i,pad,now,rank,ms,low,high,tails){
 const motor=pad.vibrationActuator||pad.hapticActuators?.[0];
 if(!motor||pad.connected===false)return;
 const gap=25,echo=Math.round(ms*.56),last=Math.round(ms*.32);
 const length=ms+(tails?gap+echo:0)+(tails>1?gap+last:0);
 const lane=reserve(i,now,rank,length,motor);
 if(!lane)return;
 if(!drive(motor,ms,low,high)){slots[i]=null;return}
 function repeat(after,step){
   const due=clock()+after;
   lane.timer=host.setTimeout(()=>{
     if(slots[i]!==lane||!visible()||pad.connected===false||clock()>due+65)return;
     const duration=step===1?echo:last;
     const ok=drive(motor,duration,low*(step===1?.63:.32),high*(step===1?.33:.16));
     lane.until=Math.max(lane.until,clock()+duration);
     if(ok&&step<tails)repeat(duration+gap,step+1)
   },after)
 }
 if(tails)repeat(ms+gap,1)
}
function phone(now,rank,ms,tails){
 if(typeof nav?.vibrate!=='function')return;
 // Android exposes duration rather than motor amplitude.
 const first=Math.round(Math.max(9,Math.min(77,ms*.43)));
 const pattern=[first];
 if(tails)pattern.push(23,Math.round(first*.56));
 if(tails>1)pattern.push(33,Math.round(first*.35));
 const lane=reserve(2,now,rank,pattern.reduce((a,b)=>a+b,0),null);
 if(lane&&!attempt(()=>nav.vibrate(pattern)))slots[2]=null
}
host.impactRumble=function(force,kind,victimSide,pads,touch,isLocal){
 if(!visible()||!Number.isFinite(force)||force<=0||(victimSide!==0&&victimSide!==1))return;
 const [base,strong,weak,echoes]=profiles[kind]||profiles.jab;
 const now=clock(),power=Math.sqrt(Math.min(1,force/1.4));
 const strength=.23+.77*power,ms=Math.round(base*(.67+.33*power));
 const tails=force>=.45?echoes:0,rank=ms*strength;
 if(touch){
   const shared=isLocal||victimSide===0;
   phone(now,rank,ms*(shared?1:.69),tails)
 }
 const count=Math.min(isLocal?2:1,pads?.length||0);
 if(!count)return;
 // game.js stores sampled button arrays, compacting empty gamepad slots.
 let connected=[];
 attempt(()=>{connected=Array.from(nav.getGamepads()).filter(Boolean)});
 for(let i=0;i<count;i++){
   const p=pads[i];if(!p)continue;
   const pad=p.vibrationActuator||p.hapticActuators?p:connected[i];
   if(!pad)continue;
   const hit=i===victimSide;
   // The target feels a deep thud. The striker gets a lighter knuckle snap.
   const recoil=kind==='land'?.28:.63;
   pulse(i,pad,now,rank*(hit?1:recoil),Math.round(ms*(hit?1:.78)),
     strong*strength*(hit?1:recoil),weak*strength*(hit?.95:kind==='land'?.22:.79),tails)
 }
};
host.stopRumble=stop;
host.addEventListener?.('blur',()=>{blurred=true;stop()});
host.addEventListener?.('focus',()=>{blurred=false});
host.addEventListener?.('pagehide',stop);
host.addEventListener?.('gamepaddisconnected',stop);
doc?.addEventListener?.('visibilitychange',()=>{if(!visible())stop()});
})(window);
