/* Brick Bot Beef 3: nine new living decks. Index 6-13 are the street
   circuit, 14 is the throne of the final boss. */
(function(host){
'use strict';
const {sqrt,min,max,abs,sin,cos,hypot,atan2,exp,PI,round}=Math,TAU=PI*2;
const sat=t=>max(0,min(1,t)),mix=(a,b,t)=>a+(b-a)*t,ramp=(x,a,b)=>{const t=sat((x-a)/(b-a));return t*t*(3-2*t)};
const bumper=[0,1,2].map(i=>[5.4*cos(i*TAU/3+.52),5.4*sin(i*TAU/3+.52)]);
const crystal=[[5.6,1.4],[-1.2,6],[-6,-.6],[.6,-5.9],[0,0]];
const moonbase=[[5.5,4,2.4,.7],[-6,3,2.9,.8],[-3.5,-6,2.3,.6],[6.3,-4.6,2,.55]];
const labels={6:'Jackpot bumper',7:'Coils overloaded',8:'Tidal wave',9:'Crushers reversed',10:'Temple shifted',11:'Crystal shattered',12:'Ride reversed',13:'New crater',14:'Black sun flare'};
const tips={
 6:'Slam a pop bumper to fire it up. Knock your rival into any bumper and it blasts them across the table.',
 7:'The deck is a giant equalizer. Slam a ring to drop it and throw the others up. Coils launch anyone riding them.',
 8:'The ship never stops rolling. Slam the deck to send a tidal wave that flips whoever it catches.',
 9:'Conveyors drag you toward the crushers. Slam to reverse the belts and swap which crusher is up.',
 10:'Hold the high ground. Slam a terrace to sink it and raise the rest of the temple.',
 11:'Crystal towers block and boost. Smash one and it explodes for good, taking anyone standing on it.',
 12:'The carousel carries you around. Slam it to throw the ride into reverse at double speed.',
 13:'Low gravity. Jump higher, fly further. Every slam digs a crater that stays for the whole fight.',
 14:'Three blades of the black sun sweep the throne. Jump them. Slam to fire a flare through the whole deck.'};
const L=host.LivingDeck,base={tick:L.prototype.tick,height:L.prototype.height,impact:L.prototype.impact,preview:L.prototype.preview};
L.prototype.setup=function(){
 const s=this.stage;
 if(this.ready3===s)return;this.ready3=s;
 this.spin=0;this.spinV=.34;this.belt=1;this.craters=moonbase.map(c=>c.slice());this.tide=null;this.flare=9;
 this.h=s===6?[1,1,1,0,0]:s===9?[2.1,.25,0,0,0]:s===10?[.55,.55,.55,.55,0]:s===11?[1.7,2.1,1.5,1.9,.95]:[.5,.5,.5,.5,.5];
 this.from=this.h.slice();this.to=this.h.slice()
};
L.prototype.tick=function(dt){
 if(this.stage<6)return base.tick.call(this,dt);
 this.setup();
 this.t+=dt;const t=this.t,h=this.h,last=this.lastHit;
 if(last)last.age+=dt;
 for(const w of this.waves)w.t+=dt;
 while(this.waves[0]?.t>1)this.waves.shift();
 const age=last?.age??100;
 const go=(i,rest,rise=.34,hold=1.9,back=3.2)=>{h[i]=mix(mix(this.from[i],this.to[i],ramp(age,0,rise)),rest,ramp(age,hold,back))};
 switch(this.stage){
  case 6:for(let i=0;i<3;i++)go(i,1+.1*sin(t*3+i*2),.13,.9,1.7);break;
  case 7:for(let i=0;i<4;i++)go(i,.85+.62*sin(t*(1.1+.17*i)+i*1.9),.24,1.5,2.7);break;
  case 8:if(this.tide){this.tide.t+=dt;if(this.tide.t>2.9)this.tide=null}break;
  case 9:for(let i=0;i<2;i++)h[i]=mix(this.from[i],this.to[i],ramp(age,0,.42));break;
  case 10:for(let i=0;i<4;i++)go(i,.55,.3,3.4,5.2);break;
  case 11:for(let i=0;i<5;i++)h[i]=mix(this.from[i],this.to[i],ramp(age,0,.16));break;
  case 12:this.spinV+=((this.spinV<0?-.42:.42)-this.spinV)*(1-exp(-dt*.5));this.spin+=this.spinV*dt;break;
  case 14:this.flare+=dt;this.spin+=dt*(.42+.9*exp(-this.flare));break;
 }
};
L.prototype.height=function(x,z){
 if(this.stage<6)return base.height.call(this,x,z);
 const r2=x*x+z*z;if(r2>=174.7684)return 0;
 const h=this.h,r=sqrt(r2),t=this.t;let y=.3;
 switch(this.stage){
  case 6:
   y=.3+.55*ramp(r,8.6,11);
   for(let i=0;i<3;i++){const d=hypot(x-bumper[i][0],z-bumper[i][1]);if(d<2.7)y=max(y,.3+h[i]*(1-ramp(d,1.25,2.35)))}break;
  case 7:{
   const u=min(3.999,r/2.85),i=u|0;y=.14+mix(h[i],h[min(3,i+1)],ramp(u-i,.62,1));break}
  case 8:{
   y=1.15+.42*sin(.34*x-t*1.35)+.26*sin(.3*z+t*1.05);
   const w=this.tide;if(w){const d=(x*w.x+z*w.z)-(-12.5+10.2*w.t);y+=2.5*exp(-d*d*.42)*ramp(w.t,0,.25)}break}
  case 9:{
   const q=abs(x);y=.3+(x>0?h[0]:h[1])*ramp(q,5.3,7.1)+.16*ramp(abs(z),6,7);break}
  case 10:{
   const q=max(abs(x),abs(z));y=.2;
   y+=h[3]*(1-ramp(q,9,9.9))+h[2]*(1-ramp(q,6.5,7.4))+h[1]*(1-ramp(q,4.1,5))+h[0]*(1-ramp(q,1.8,2.7));break}
  case 11:
   y=.3+.12*sin(x*1.1)*cos(z*.9);
   for(let i=0;i<5;i++){const a=abs(x-crystal[i][0]),b=abs(z-crystal[i][1]),d=max(a*.866+b*.5,b);if(d<3)y=max(y,.3+h[i]*(1-ramp(d,1.45,2.35)))}break;
  case 12:{
   const a=atan2(z,x)-this.spin;y=.75+.62*sin(4*a)*ramp(r,2.4,6.2)*(1-.5*ramp(r,9,12))+.35*(1-ramp(r,1,2.6));break}
  case 13:
   y=1.1+.22*sin(x*.42+1)*cos(z*.37);
   for(const c of this.craters){const d=hypot(x-c[0],z-c[1])/c[2];if(d<1.9)y+=c[3]*(d<1?-1+1.45*d*d*d:.45*(1-ramp(d,1,1.9)))}
   y=max(.06,y);break;
  case 14:{
   const a=atan2(z,x)-this.spin,b=max(0,cos(1.5*a))**14*(abs(sin(1.5*a))<.75?1:0),f=exp(-((r-this.flare*10)**2)*.35)*(this.flare<1.4?1.5:0);
   y=.35+.75*(1-ramp(r,2.2,3.4))+.95*b*ramp(r,3,4.2)*(1-ramp(r,10.2,11.6))+f;break}
 }
 for(const p of this.waves){
  const dx=x-p.x,dz=z-p.z,d=hypot(dx,dz),k=abs(d-13*p.t);
  if(d<2.25&&p.t<.43)y-=.26*p.f*(1-ramp(d,.05,2.25))*sin(PI*sqrt(p.t/.43));
  if(k<1.1)y+=.19*p.f*(1-ramp(k,.01,1.1))*(1-p.t)*ramp(d,0,2)
 }
 return max(.012,y)*(1-ramp(r2,110.25,174.7684))
};
L.prototype.impact=function(x,z,force,yaw=0,hard=false){
 if(this.stage<6)return base.impact.call(this,x,z,force,yaw,hard);
 this.waves.push({x,z,f:force,t:0});if(this.waves.length>3)this.waves.shift();
 if(force<.67||(!hard&&this.t<this.until))return null;
 const s=this.stage,h=this.h,r=hypot(x,z);let index=0,cx=x,cz=z;
 this.from=h.slice();
 const near=list=>{let best=1e9,k=-1;list.forEach((c,i)=>{const d=hypot(x-c[0],z-c[1]);if(d<best&&(s!==11||h[i]>.1)){best=d;k=i}});return k};
 if(s===6){index=near(bumper);this.to=[1,1,1,0,0];this.to[index]=2.5;[cx,cz]=bumper[index]}
 else if(s===7){index=min(3,r/2.85|0);this.to=h.map((v,i)=>i===index?.02:min(2.5,v+1.05))}
 else if(s===8){const d=r<.5?1:r,ux=r<.5?sin(yaw):x/d,uz=r<.5?cos(yaw):z/d;this.tide={x:-ux,z:-uz,t:0}}
 else if(s===9){this.belt*=-1;this.to=h.slice();this.to[0]=h[0]>1.1?.2:2.3;this.to[1]=h[0]>1.1?2.3:.2;cx=this.to[0]>1?8.6:-8.6}
 else if(s===10){const q=max(abs(x),abs(z));index=q<2.3?0:q<4.6?1:q<7?2:3;this.to=h.map((v,i)=>i===index?.02:.92)}
 else if(s===11){index=near(crystal);if(index<0){this.to=[1.7,2.1,1.5,1.9,.95]}else{this.to=h.slice();this.to[index]=.02;[cx,cz]=crystal[index]}}
 else if(s===12){this.spinV=this.spinV>0?-1.15:1.15}
 else if(s===13){const q=min(1,9.2/max(.01,r));cx=x*q;cz=z*q;this.craters.push([cx,cz,1.9+.5*force,.62]);if(this.craters.length>9)this.craters.splice(4,1)}
 else this.flare=0;
 this.until=this.t+(s===11?.5:s===13?.45:.8);
 return this.lastHit={x:cx,z:cz,y:this.height(cx,cz),index,age:0,kind:s===8?'gate':s===11?'crystal':'deck3',label:labels[s],force,layers:1,reflected:false,px:x,pz:z,yaw}
};
L.prototype.preview=function(x=0,z=0){
 if(this.stage<6)return base.preview.call(this,x,z);
 this.until=-1;return this.impact(x,z,1.2,0,true)
};
// Continuous and sudden forces the deck puts on a planted fighter.
L.prototype.carry=function(a,dt){
 const s=this.stage;if(s<6)return null;
 if(s===12&&a.grounded){const w=this.spinV*dt,c=cos(w),q=sin(w),x=a.x,z=a.z;a.x=x*c-z*q;a.z=x*q+z*c}
 if(s===9&&a.grounded&&abs(a.x)<7.4)a.x+=dt*2.5*this.belt*(a.blocking?.4:1);
 a.deckCD=max(0,(a.deckCD||0)-dt);
 if(a.deckCD||a.held)return null;
 const hitAge=this.lastHit?.age??9;
 if(s===6)for(let i=0;i<3;i++){const dx=a.x-bumper[i][0],dz=a.z-bumper[i][1],d=hypot(dx,dz)||.01;
  if(d<1.75+.62*a.size&&a.y-a.ground<.9&&hypot(a.kx,a.kz)+(hitAge<.3?9:0)>6.5){this.from=this.h.slice();this.to=[1,1,1,0,0];this.to[i]=2.5;this.lastHit={x:bumper[i][0],z:bumper[i][1],y:1,index:i,age:0,kind:'deck3',label:'',force:1,px:a.x,pz:a.z};
   a.deckCD=.9;return{kx:dx/d*25,kz:dz/d*25,vy:10,loss:4,label:'BUMPER!'}}}
 if(s===7&&a.grounded&&hitAge<.2&&this.lastHit.index!==min(3,hypot(a.x,a.z)/2.85|0)){a.deckCD=1;return{kx:0,kz:0,vy:14,loss:0}}
 if(s===8&&this.tide){const w=this.tide,d=a.x*w.x+a.z*w.z-(-12.5+10.2*w.t);if(abs(d)<.9&&a.grounded){a.deckCD=1.3;return{kx:w.x*15,kz:w.z*15,vy:13,loss:5,label:'TIDAL WAVE!'}}}
 if(s===9&&a.grounded){const up=a.x>0?0:1;if(abs(a.x)>6.1&&hitAge<.34&&this.to[up]>1){a.deckCD=1.2;return{kx:a.x>0?-20:20,kz:0,vy:12,loss:6,label:'CRUSHED!'}}}
 if(s===11&&hitAge<.14&&this.lastHit.kind==='crystal'){const dx=a.x-this.lastHit.x,dz=a.z-this.lastHit.z,d=hypot(dx,dz)||.01;if(d<3.1){a.deckCD=1;return{kx:dx/d*17,kz:dz/d*17,vy:12,loss:5,label:'SHATTERED!'}}}
 if(s===14&&a.grounded){const r=hypot(a.x,a.z);if(this.flare<1.2&&abs(r-this.flare*10)<.8){a.deckCD=1.2;return{kx:a.x/max(1,r)*14,kz:a.z/max(1,r)*14,vy:13,loss:5,label:'SOLAR FLARE!'}}}
 return null
};
Object.assign(host.arenaTactics,tips);
// Ladder fights draw from here. Classics stay in the bag.
host.arenaOrder=[6,7,8,9,10,11,12,13,0,1,2,3,4];
host.arenaBase=z=>z<6?z:[0,0,3,1,3,4,2,2,5][z-6];
})(globalThis);
