/* Brick Bot Beef 3: impact feel. Camera punch, air shock, phone rumble and
   a chest-level thump. Every part honors the camera shake and mute settings. */
(function(host){
'use strict';
const P=host.Stage.prototype,{min,max,PI,sin,cos,random,exp,hypot}=Math,V=THREE.Vector3,tau=PI*2;
const F=host.feel={kick:0,lens:0,lines:[],stars:[],boom(w){host.brickBoom?.(w)}};
const buzz=(view,p)=>{if(!view.steady)try{navigator.vibrate?.(p)}catch{}};
const hit=P.hit,beat=P.finalBeat,deck=P.deckImpact;
function slam(view,p,power,color){
 F.kick=min(1.25,max(F.kick,power));F.lens=min(1,max(F.lens,power*.8));
 const n=Math.round(10+power*20);
 F.stars.push({p:p.clone(),t:0,power,color,a:random()*tau,n:7+(random()*4|0)});if(F.stars.length>4)F.stars.shift();
 if(power>.5)F.lines.push({p:p.clone(),t:0,power,seed:random()*99,n});if(F.lines.length>3)F.lines.shift()
}
P.hit=function(e,ko){
 hit.call(this,e,ko);
 if(e.blocked){buzz(this,8);return}
 const loss=e.loss||0,power=ko?1.25:min(1,.16+loss*.045+(e.heavy?.18:0)+(e.a?.move?.hyper?.3:0));
 const b=e.b;slam(this,new V(b.x,b.y+2.3*b.size,b.z),power,roster[e.a?.id??0][1]);
 F.boom(.35+power);buzz(this,ko?[90,40,160]:Math.round(14+power*58))
};
// A caption for every beat of a super, so you always know what just happened.
let card,big,small,cardT=9;
function call(title,text,hot){
 if(!card){card=document.createElement('div');card.id='moveCall';small=document.createElement('small');big=document.createElement('b');card.append(small,big);document.getElementById('game').append(card)}
 small.textContent=title;big.textContent=text;cardT=0;card.className=hot?'hot':'';card.style.opacity=1;
 card.style.animation='none';void card.offsetWidth;card.style.animation=''
}
P.grabCall=name=>{if(name)call('Grab',name,true);else if(card){card.style.opacity=0;cardT=9}};
host.feelCaption=dt=>{if(card&&cardT<9){cardT+=dt;if(cardT>1.15){card.style.opacity=0;cardT=9}}};
P.finalBeat=function(e){
 beat.call(this,e);
 const q=e.q,fin=host.Finals,kind=q.a.move?.cine?.kind,own=fin.calls[q.id];q.beats=(q.beats||0)+1;
 const fall=e.label==='fall',text=own?own[q.beats-1]:fall?'Driving him down':e.label==='bounce'?'Slam into the floor':e.label==='lift'?(kind==='rise'?'Uppercut launch':'Lifts him up'):fin.words[kind]||'Smash';
 if(text)call(q.kind[1],text,fall||e.weight>1.45);
 if(e.label==='hit'||e.label==='bounce'){
  const b=e.q.b,w=e.weight;slam(this,new V(b.x,b.y+(e.label==='bounce'?.4:2.3)*b.size,b.z),min(1.25,w*.66),roster[e.q.a.id][1]);
  F.boom(.5+w*.6);buzz(this,w>1.6?[40,30,140]:Math.round(36*w));
  if(w>1.3){const pal=[roster[b.id][2],roster[b.id][1],'#f2f4fa','#ffd24a'];this.scatter?.({x:b.x,y:b.y+2*b.size,z:b.z},{x:0,z:0},Math.round(46*w),.9*w,pal,.85);
   if(e.label==='bounce')for(let i=0;i<3;i++)this.impacts.push({x:b.x,z:b.z,t:-i*.07,force:1.5-.3*i,color:i%2?'#fff1c0':roster[e.q.a.id][1]})}
 }
};
P.deckImpact=function(h){
 deck.call(this,h);F.kick=max(F.kick,.34*h.force);F.boom(.5*h.force);buzz(this,22);
 if(h.kind==='crystal'||h.kind==='deck3'){const c=host.venuePalettes[this.zone]||host.venuePalettes[0];this.scatter?.({x:h.x,y:h.y+.8,z:h.z},{x:0,z:0},h.kind==='crystal'?150:44,h.kind==='crystal'?1.5:.8,[c[0],c[1],c[2],'#ffffff'],1.1)}
};
// Called at the end of framing. Push the lens in, roll it off axis, recover.
host.feelCamera=function(view,c,dt){
 F.kick*=exp(-dt*7.5);F.lens*=exp(-dt*9);
 if(view.steady||view.menu)return;
 const k=F.kick,t=view.t*61;
 c.zoom*=1+.085*k;c.rotateZ(view.hitSide*.032*k*cos(t*.55)+(view.roll||0));
 c.translateX(.16*k*sin(t));c.translateY(.13*k*sin(t*1.27+1))
};
host.feelDraw=function(view,dt){
 host.feelCaption(dt);
 const c=view.ctx,w=view.width,h=view.height,u=min(w,h),eye=new V();
 c.save();c.globalCompositeOperation='lighter';
 for(const s of F.stars){
  s.t+=dt;if(s.t>.2)continue;if(eye.copy(s.p).applyMatrix4(view.camera.matrixWorldInverse).z>-.8)continue;
  const [x,y]=view.project(s.p.x,s.p.y,s.p.z),f=s.t/.2,r=u*(.07+.24*s.power)*(.35+.65*(1-(1-f)**3)),g=1-f;
  for(const [k,col,al] of[[1,s.color,.55],[.62,'#fff6d8',.9]]){
   c.globalAlpha=al*g*min(1,s.power+.25);c.fillStyle=col;c.beginPath();
   for(let i=0;i<s.n*2;i++){const a=s.a+i*PI/s.n,q=r*k*(i%2?.2*g:.62+.38*sin(i*7.3+s.a*9));c[i?'lineTo':'moveTo'](x+cos(a)*q,y+sin(a)*q)}
   c.closePath();c.fill()
  }
  c.globalAlpha=g*.8;c.strokeStyle='#ffffff';c.lineWidth=u*.012*g*s.power;c.beginPath();c.ellipse(x,y,r*(.7+f),r*(.7+f),0,0,tau);c.stroke()
 }
 for(const l of F.lines){
  l.t+=dt;if(l.t>.26)continue;if(eye.copy(l.p).applyMatrix4(view.camera.matrixWorldInverse).z>-.8)continue;
  const [x,y]=view.project(l.p.x,l.p.y,l.p.z),g=1-l.t/.26,R=hypot(w,h);
  c.fillStyle='#fff';
  for(let i=0;i<l.n;i++){const q=(l.seed+i*.618)%1,a=i/l.n*tau+q*.3,r0=u*(.34+.3*q)+u*.5*(1-g),z=.006+.014*q;
   c.globalAlpha=.20*g*l.power;c.beginPath();c.moveTo(x+cos(a)*r0,y+sin(a)*r0);c.lineTo(x+cos(a-z)*R,y+sin(a-z)*R);c.lineTo(x+cos(a+z)*R,y+sin(a+z)*R);c.fill()}
 }
 c.restore();F.stars=F.stars.filter(s=>s.t<=.2);F.lines=F.lines.filter(s=>s.t<=.26)
};
})(window);
