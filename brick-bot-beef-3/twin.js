/* Direct arcade twin sticks. Screen-relative locomotion and independent attacks. */
(function(root){
'use strict';
const U=0,R=1,D=2,L=3,N=4,dirs=['up','right','down','left'];
const commands=['smash','jab','sweep','kick'];
const names={smash:'Slam',jab:'Punch',sweep:'Sweep',kick:'Kick',burst:'Blitz',finish:'Finish',guard:'Guard',round:'Spin',trip:'Trip',grab:'Grab'};
const axis=()=>({x:0,z:0,d:N});
function gate(x,z,d,left){
 const r=Math.hypot(x,z);if(r<(d===N?(left?.64:.48):.33))return N;
 const dx=Math.abs(x),dz=Math.abs(z);
 if(d!==N&&Math.abs(dx-dz)<r*.18&&[z<0?U:D,x<0?L:R].includes(d))return d;
 if(left&&dz>dx&&dx>.49*r)return N;
 return dx>=dz?(x<0?L:R):(z<0?U:D)
}
class TwinStick{
 constructor(){this.reset()}
 reset(){this.move=axis();this.fight=axis();this.run=false;this.lastFlick=[-Infinity,-Infinity,-Infinity,-Infinity];this.downAt=-Infinity;this.upAt=-Infinity;this.now=0;this.downUsed=false;this.leap=false;this.tap=null;this.pending=null;this.boost=false;this.power='jab';this.l3=false;this.r3=false}
 charge(bot,rival){this.power=root.Duel.isTiny(rival)?'finish':bot.energy>=100?'burst':'jab'}
 command(l,r){return commands[r]}
 center(hand){if(hand==='fight')this.tap=this.power;else if(this.move.d===R||this.move.d===L)this.run=true}
 set(hand,x,z,t,cancel=false){
  const left=hand==='move',stick=this[hand],old=stick.d,n=Math.hypot(x,z),d=gate(x,z,old,left),m=Math.min(1,Math.max(0,(n-.16)/.72));
  this.now=t;stick.x=n?m*x/n:0;stick.z=n?m*z/n:0;stick.d=d;
  if(cancel){this.pending=this.tap=null;this.leap=false;this.downUsed=true;if(left){this.run=false;this.lastFlick.fill(-Infinity)}return}
  if(d===old)return;
  if(left){
   if(old===D&&d!==D&&!this.downUsed&&t-this.downAt<=.26)this.pending='sweep';
   // A quick flick up jumps. Holding it runs away from the camera.
   if(old===U&&d!==U&&t-this.upAt<=.24)this.leap=true;
   if(d===N){if(n<.34)this.run=false;return}
   if(d===U)this.upAt=t;
   if(d===D){this.downAt=t;this.downUsed=this.fight.d!==N}
   {
    const double=t-this.lastFlick[d]<.40;
    this.run=double;this.lastFlick[d]=double?-Infinity:t;
   }
  }else if(d!==N){this.pending=commands[d];if(this.move.d===D)this.downUsed=true;}
 }
 read(t){
  const a=this.move,r=this.fight.d;
  // Every angle is a real direction on the round deck.
  const c={x:a.x,z:a.z,locomotion:true,run:this.run};
  if(this.leap){c.jump=true;this.leap=false}
  const attack=this.tap||this.pending||commands[r];this.tap=this.pending=null;
  if(attack){
   c[attack]=true;
   if(attack==='smash')c.slam=true;
   if(a.d===U&&t-this.upAt<.3&&['jab','kick','smash'].includes(attack))c.aerial=true;
   if(a.d===D)this.downUsed=true;
   if(['burst','finish'].includes(attack)){c.x=c.z=0;c.run=false}
  }
  return c
 }
 paint(pad,bot){
  const l=this.move.d,r=this.fight.d,move=pad.querySelector('.move'),fight=pad.querySelector('.fight');
  const set=(el,s)=>{if(el.textContent!==s)el.textContent=s};
  move.classList.toggle('ready',this.run);fight.classList.toggle('ready',this.power!=='jab'||bot.move?.hyper);
  set(move.querySelector('b'),this.run?'Run':'Walk');
  set(fight.querySelector('b'),bot.move?.hyper?'Hyper':names[bot.move?.type]||names[this.power]);
  const key=[l,r,this.power,this.run].join('/');if(pad.dataset.arrows===key)return;pad.dataset.arrows=key;
  move.querySelectorAll('.dir').forEach(el=>el.classList.toggle('active',dirs[l]===el.dataset.move));
  fight.querySelectorAll('.dir').forEach((el,i)=>{el.dataset.move=commands[i];set(el,names[commands[i]]);el.classList.toggle('active',i===r)});
 }
}
TwinStick.markup=i=>{
 const lever=(hand,caption,cap,labels)=>'<div role="group" aria-label="Player '+(i+1)+' '+caption+' joystick" class="stick '+hand+'" data-side="'+i+'" data-stick="'+hand+'"><i><b>'+cap+'</b></i><strong>P'+(i+1)+'</strong>'+labels.map(([n,k,label])=>'<span class="dir" style="--n:'+n+'" data-move="'+k+'">'+(label||names[k])+'</span>').join('')+'</div>';
 return '<div class="pad" id="pad'+i+'">'+lever('move','movement','Walk',[[0,'up','Flick: jump'],[4,'down','Flick: sweep']])+lever('fight','attack','Punch',commands.map((k,j)=>[j*2,k]))+'</div>';
};
root.TwinStick=TwinStick;
})(globalThis);
