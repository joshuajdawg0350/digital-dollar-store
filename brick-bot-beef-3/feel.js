/* Brick Bot Beef 3: impact feel. Camera punch, air shock, phone rumble and
   a chest-level thump. Every part honors the camera shake and mute settings. */
(function(host){
'use strict';
const P=host.Stage.prototype,{min,max,PI,sin,cos,random,exp,hypot}=Math,V=THREE.Vector3,tau=PI*2;
const F=host.feel={kick:0,lens:0,lines:[],stars:[],boom(w){host.brickBoom?.(w)}};
const buzz=(view,p)=>{for(const i of[0,1])host.Remote?.buzz(i,p);if(!view.steady)try{navigator.vibrate?.(p)}catch{}};
const hit=P.hit,beat=P.finalBeat,deck=P.deckImpact;
// The whole arena takes the hit: the deck heaves, every loose brick hops, and
// rings of bricks erupt outward from the point of impact.
F.shock=0;F.rings=[];F.flash=0;F.flashGap=9;
const floorAt=(x,z)=>F.deck?.height?.(x,z)||0;
const step=P.stepLoose;P.stepLoose=function(dt,deck){F.deck=deck;return step.call(this,dt,deck)};
F.quake=function(view,x,z,power){
 F.shock=max(F.shock,power);F.flash=power>1.5&&!view.steady&&F.flashGap>.55?.075:F.flash;if(F.flash)F.flashGap=0;
 for(const p of view.loose||[])if(p.t>.25){p.vy=max(p.vy,(3+random()*8)*power);p.w=(random()-.5)*30}
 for(const o of view.shards||[])if(o.age>.25&&o.vel){o.vel.y=max(o.vel.y,(3+random()*7)*power);o.floor=null}
 for(let i=1;i<=(power>1?4:2);i++)F.rings.push({x,z,r:1.2+i*2.15,t:i*.062,power:power*(1.15-.13*i)})
};
F.lensBurst=function(view,p,n,pal){
 const eye=view.camera.position;view.loose??=[];
 for(let i=0;i<n;i++){const T=.42+random()*.75,a=random()*tau,w=.5+random()*4.2;
  view.loose.push({k:1+(random()*2|0),x:p.x,y:p.y,z:p.z,vx:(eye.x+cos(a)*w-p.x)/T,vy:(eye.y+sin(a)*w-p.y)/T+18*T,vz:(eye.z+sin(a*1.7)*w-p.z)/T,rx:random()*6,ry:random()*6,rz:random()*6,w:(random()-.5)*26,s:1.05+random()*.5,t:0,life:T+.5,c:pal[i%pal.length]})}
};
F.tick=function(view,dt){
 F.flashGap+=dt;F.shock*=exp(-dt*(F.shock>.9?2.6:4.2));
 const g=document.getElementById('game');F.flash=max(0,F.flash-dt);if(g.classList.contains('impact')!==F.flash>0)g.classList.toggle('impact',F.flash>0);
 const c=host.venuePalettes[view.zone]||host.venuePalettes[0];
 for(const q of F.rings){q.t-=dt;if(q.t>0)continue;
  const n=Math.round(4+q.r*.9);for(let i=0;i<n;i++){const a=i/n*tau+q.r,x=q.x+cos(a)*q.r,z=q.z+sin(a)*q.r;if(x*x+z*z>150)continue;
   view.scatter({x,y:floorAt(x,z)+.25,z},{x:cos(a)*.6,z:sin(a)*.6},q.power>.9?2:1,.62*q.power,[c[1],c[2],'#7f8798','#3a4152',c[0]],1.05)}
  view.impacts.push({x:q.x,z:q.z,color:c[0],t:0,force:q.r*.16*q.power+.4})}
 F.rings=F.rings.filter(q=>q.t>0)
};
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
 F.boom(.35+power);buzz(this,ko?[140,30,90,30,260]:Math.round(14+power*58));
 if(ko){this.grabCall('');F.quake(this,b.x,b.z,1.7);F.lensBurst(this,{x:b.x,y:b.y+1.2,z:b.z},this.r?16:0,[roster[b.id][2],roster[b.id][1],'#f2f4fa',roster[b.id][2],'#ffd24a'])}
 else if(power>.85)F.quake(this,b.x,b.z,.42)
};
// A caption for every beat of a super, so you always know what just happened.
let card,big,small,cardT=9;
function call(title,text,hot){
 if(!card){card=document.createElement('div');card.id='moveCall';small=document.createElement('small');big=document.createElement('b');const line=document.createElement('p');line.append(big);card.append(small,line);document.getElementById('game').append(card)}
 small.textContent=title;big.textContent=text;big.style.fontSize=text.length>15?(15/text.length*100).toFixed(0)+'%':'';cardT=0;card.className=hot?'hot':'';card.style.opacity=1;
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
  F.boom(.5+w*.6);if(e.label==='bounce')F.quake(this,b.x,b.z,min(1.15,w*.68));buzz(this,w>1.6?[40,30,140]:Math.round(36*w));
  if(w>1.3){const pal=[roster[b.id][2],roster[b.id][1],'#f2f4fa','#ffd24a'];this.scatter?.({x:b.x,y:b.y+2*b.size,z:b.z},{x:0,z:0},Math.round(16*w),.9*w,pal,.85);
   if(e.label==='bounce')for(let i=0;i<3;i++)this.impacts.push({x:b.x,z:b.z,t:-i*.07,force:1.5-.3*i,color:i%2?'#fff1c0':roster[e.q.a.id][1]})}
 }
};
P.deckImpact=function(h){
 deck.call(this,h);F.kick=max(F.kick,.34*h.force);F.boom(.5*h.force);buzz(this,22);
 if(h.kind==='crystal'||h.kind==='deck3'){const c=host.venuePalettes[this.zone]||host.venuePalettes[0];this.scatter?.({x:h.x,y:h.y+.8,z:h.z},{x:0,z:0},h.kind==='crystal'?60:18,h.kind==='crystal'?1.5:.8,[c[0],c[1],c[2],'#ffffff'],1.1)}
};
// Called at the end of framing. Push the lens in, roll it off axis, recover.
host.feelCamera=function(view,c,dt){
 F.tick(view,dt);
 F.kick*=exp(-dt*7.5);F.lens*=exp(-dt*9);
 if(view.steady||view.menu)return;
 const k=F.kick,t=view.t*61;
 c.zoom*=1+.085*k;c.rotateZ(view.hitSide*.032*k*cos(t*.55)+(view.roll||0));
 // Slow, heavy heave of the building under the fast rattle.
 const Q=F.shock,h=view.t;if(Q>.01){c.translateY(.42*Q*sin(h*31)+.16*Q*sin(h*83));c.translateX(.24*Q*sin(h*27+1));c.rotateZ(.021*Q*sin(h*23))}
 c.translateX(.16*k*sin(t));c.translateY(.13*k*sin(t*1.27+1))
};
// Light trails: fast bricks burn a short streak, and in a super both fists and
// the bot in them paint the path of the move through the air.
F.paths=[];
function streak(c,view,a,b,color,w,al){
 const [x,y]=view.project(a.x,a.y,a.z),[u,v]=view.project(b.x,b.y,b.z);if(hypot(x-u,y-v)<1.5)return;
 const g=c.createLinearGradient(x,y,u,v);g.addColorStop(0,color);g.addColorStop(1,color+'00');
 c.globalAlpha=al;c.strokeStyle=g;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
}
const hex=s=>/^#[0-9a-f]{6}$/i.test(s)?s:'#ffe6a0';
F.tracers=function(view,dt){
 const c=view.ctx,u=min(view.width,view.height),eye=view.camera.position;c.save();c.globalCompositeOperation='lighter';c.lineCap='round';
 let n=0;for(const p of view.loose||[]){if(n>26)break;const s=hypot(p.vx,p.vy,p.vz);if(s<8.5||p.t>.7||hypot(p.x-eye.x,p.y-eye.y,p.z-eye.z)<5)continue;if((p.rx*10|0)%3)continue;n++;
  const k=.055;streak(c,view,p,{x:p.x-p.vx*k,y:p.y-p.vy*k,z:p.z-p.vz*k},hex(p.c)==='#20263a'?'#ffb45a':hex(p.c),u*.008,.75*(1-p.t/.7));streak(c,view,p,{x:p.x-p.vx*k*.5,y:p.y-p.vy*k*.5,z:p.z-p.vz*k*.5},'#fff4d8',u*.0028,.8*(1-p.t/.7))}
 for(const o of (view.shards||[]).slice(-22)){if(!o.vel||o.age>.6||o.vel.lengthSq()<70)continue;const p=o.mesh.position,k=.05;streak(c,view,p,{x:p.x-o.vel.x*k,y:p.y-o.vel.y*k,z:p.z-o.vel.z*k},'#ffc46a',u*.006,.6*(1-o.age/.6))}
 const a=view.bots?.find(m=>m.superGlow),now=F.clock=(F.clock||0)+dt;
 if(a){const col=roster[a.superGlow.id][1],put=(i,v,k,w)=>{(F.paths[i]??={pts:[],c:k,w}).c=k;const q=F.paths[i].pts;if(!q.length||q[0].v.distanceToSquared(v)>.01)q.unshift({v,t:now})};
  a.arms.forEach((m,i)=>put(i,m.fist.getWorldPosition(new V()),col,.034));const o=view.bots.find(m=>m!==a);if(o){const B=new V(0,4.3,0).applyMatrix4(o.root.matrixWorld);put(2,B,roster[a.superGlow.other][1],.026);put(3,new V(0,.5,0).applyMatrix4(o.root.matrixWorld),roster[a.superGlow.other][1],.026)}}
 for(const P of F.paths){if(!P)continue;const q=P.pts;while(q.length&&now-q[q.length-1].t>.42)q.pop();
  for(let pass=0;pass<2;pass++)for(let i=1;i<q.length;i++){const g=1-(now-q[i].t)/.42;if(g<=0)continue;const [x,y]=view.project(q[i-1].v.x,q[i-1].v.y,q[i-1].v.z),[z,w]=view.project(q[i].v.x,q[i].v.y,q[i].v.z);
   c.globalAlpha=(pass?.5:.24)*g;c.strokeStyle=pass?'#fff6e0':P.c;c.lineWidth=u*P.w*(pass?.16:1)*g;c.beginPath();c.moveTo(x,y);c.lineTo(z,w);c.stroke()}}
 c.restore()
};
host.feelDraw=function(view,dt){
 host.feelCaption(dt);F.tracers(view,dt);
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
