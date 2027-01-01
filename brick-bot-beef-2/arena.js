// Physical surface shared by the simulation, the two renderers and the arena preview.
(function(host){
'use strict';
const {sqrt,min,max,abs,sin,cos,hypot,round,PI}=Math;
const sat=t=>max(0,min(1,t)),mix=(a,b,t)=>a+(b-a)*t;
function ramp(x,a,b){let t=sat((x-a)/(b-a));return t*t*(3-2*t)}
const pistonX=[5.7,0,-5.7,0],pistonZ=[0,5.7,0,-5.7];
const labels=['Bridge down','Pistons reversed','Gravity shift','Gate breached','Cargo lost','Armored plate buckled'];
const tactics=['Smash the center bridge to drop it. Jump as it falls, then watch for the rebound.',
 'Drive a piston down to launch a rival on the opposite lift.',
 'Slam one side to tip the wheel. Both bots slide downhill until it levels out.',
 'Break a water gate to drain its terrace. The pressure builds back up in a few seconds.',
 'Knock cargo off the train to lower that roof for the rest of the fight.','Strike a radial pressure plate to collapse it and lift the opposite plate. Jump over the arc discharge.'];
class LivingDeck{
 constructor(stage){
   this.stage=stage;this.t=0;this.lastHit=null;this.waves=[];this.until=-1;
   this.h=[0,0,0,0,0];this.from=this.h.slice();this.to=this.h.slice();
   this.layers=[2,3,2,3,2];this.drop=[0,0,0,0,0];this.timers=[30,30,30,30,30];this.tick(0);
 }
 tick(dt){
   this.t+=dt;const t=this.t,last=this.lastHit;
   if(last)last.age+=dt;
   for(const wave of this.waves)wave.t+=dt;
   while(this.waves[0]?.t>1)this.waves.shift();
   let age=last?.age??100,h=this.h;
   switch(this.stage){
    case 0:
      h[0]=mix(mix(this.from[0],.11,sat(age/.365)**2),2.03,ramp(age,2.35,3.78));
      h[1]=mix(mix(this.from[1],1.04,ramp(age,0,.44)),.24,ramp(age,2.35,3.78));
      break;
    case 1:
      for(let i=0;i<4;i++){
        const rest=1.22+.79*sin(1.58*t+i*PI/2);
        h[i]=mix(mix(this.from[i],this.to[i],ramp(age,0,this.from[i]>this.to[i]?.29:.42)),rest,ramp(age,1.32,2.55))
      }
      break;
    case 2:
      h[0]=mix(mix(this.from[0],this.to[0],ramp(age,0,.4)),.31*sin(t*1.13),ramp(age,1.38,2.84));
      h[1]=mix(mix(this.from[1],this.to[1],ramp(age,0,.4)),.27*cos(t*.83),ramp(age,1.38,2.84));break;
    case 5:
      for(let i=0;i<4;i++){
        const rest=.81+.41*sin(t*1.21+i*PI/2);
        h[i]=mix(mix(this.from[i],this.to[i],ramp(age,0,.46)),rest,ramp(age,1.55,3.3));
      }break;
    case 3:
    case 4:
      for(let i=0;i<5;i++){
        const age=this.timers[i]+=dt;
        if(this.stage===3){
          const rest=.86+.295*i;
          const target=rest-.64*this.drop[i];
          h[i]=mix(mix(this.from[i],target,ramp(age,0,.39)),rest,ramp(age,3.1,5.25));
          if(age>5.25)this.drop[i]=0;
        }else h[i]=mix(this.from[i],.17+.708*this.layers[i],sat(age/.345)**2);
      }
   }
 }
 height(x,z){
   const r2=x*x+z*z;
   if(r2>=174.7684)return 0;
   const h=this.h;let y=.15;
   switch(this.stage){
    case 0: y=mix(h[0],h[1],ramp(abs(z),2.66,5.7));break;
    case 1:{
      y=.1;
      for(let i=0;i<4;i++){
        const dx=x-pistonX[i],dz=z-pistonZ[i];
        y=max(y,.1+h[i]*(1-ramp(dx*dx+dz*dz,8.93,24.5)));
      }
      break;
    }
    case 5:{
      const r=sqrt(r2),ring=ramp(r,3.1,5.4)*(1-ramp(r,9.4,11.9));
      const u=((Math.atan2(z,x)/PI*2+4)%4),i=u|0;
      y=.22+.64*(1-ramp(r,2.9,4.7))+ring*mix(h[i],h[(i+1)%4],ramp(u-i,.22,.78));
      break;
    }
    case 2:y=1.05+(x*h[0]+z*h[1])/11.5+.0036*r2;break;
    default:{
      const u=max(0,min(4,x/4.8+2)),i=min(3,u|0);
      y=mix(h[i],h[i+1],ramp(u-i,.23,.77));
      if(this.stage===4)y+=.034*sin(this.t*6+.71*x)+.032*sin(z*.92+this.t*4.7);
    }
   }
   for(let i=0;i<this.waves.length;i++){
     const p=this.waves[i],dx=x-p.x,dz=z-p.z;
     const d2=dx*dx+dz*dz;
     if(d2>170)continue;
     const d=sqrt(d2),delta=abs(d-13*p.t);
     if(d<2.25&&p.t<.43)y-=.22*p.f*(1-ramp(d,.05,2.25))*sin(PI*sqrt(p.t/.43));
     if(delta<1.04)y+=.129*p.f*(1-ramp(delta,.01,1.04))*(1-p.t)*ramp(d,0,2);
   }
   return max(.012,y)*(1-ramp(r2,110.25,174.7684));
 }
 impact(x,z,force,yaw=0,hard=false){
   this.waves.push({x,z,f:force,t:0});
   if(this.waves.length>3)this.waves.shift();
   if(force<.67||(!hard&&this.t<this.until))return null;
   const s=this.stage,h=this.h,age=this.lastHit?.age??10;
   let index=0,cx=x,cz=z,layers=1,reflected=false;
   if(s===0&&!hard&&((abs(z)>5.6&&force<1.2)||age<3.04))return null;
   if(s<3||s===5){this.from=h.slice();this.to=h.slice()}
   if(s===0){
     cz=0;cx=max(-9,min(9,x));
   }else if(s===1){
     let dx=x,dz=z;
     if(x*x+z*z<.48){dx=sin(yaw);dz=cos(yaw)}
     index=abs(dx)>abs(dz)?(dx>=0?0:2):(dz>=0?1:3);
     if(h[index]<.28&&!hard){index=(index+2)%4;reflected=true}
     this.to[index]=.025;this.to[(index+2)%4]=2.49;
     cx=pistonX[index];cz=pistonZ[index];
   }else if(s===5){
     index=abs(x)>abs(z)?(x>=0?0:2):(z>=0?1:3);
     this.to[index]=.02;this.to[(index+2)%4]=2.38;
     cx=pistonX[index]*1.26;cz=pistonZ[index]*1.26;
   }else if(s===2){
     const d=hypot(x,z),ux=d<.45?sin(yaw):x/d,uz=d<.45?cos(yaw):z/d;
     this.to[0]=-ux*1.31;this.to[1]=-uz*1.31;
     cx=ux*7.35;cz=uz*7.35;
   }else{
     let best=Infinity;index=-1;
     for(let k=0;k<5;k++){
       let distance=abs(x-(k-2)*4.8);
       if(s===3?this.drop[k]>=(k<2?1:k<4?2:3):!this.layers[k])continue;
       if(distance<best){best=distance;index=k}
     }
     if(index<0)return null;
     cx=(index-2)*4.8;cz=max(-sqrt(122-cx*cx),min(sqrt(122-cx*cx),z));
     if(s===3)this.drop[index]++;
     else {layers=min(force>=1.42?2:1,this.layers[index]);this.layers[index]-=layers}
     this.from[index]=h[index];
     this.timers[index]=0;
   }
   this.until=this.t+[3.04,.64,.63,.59,.55,.75][s];
   return this.lastHit={x:cx,z:cz,y:this.height(cx,cz),index,age:0,kind:['bridge','piston','tilt','gate','container','citadel'][s],
     label:labels[s],force,layers,reflected,px:x,pz:z,yaw};
 }
 // Preview strikes are real impacts. No preview state survives a rematch.
 preview(x=0,z=0){
   this.until=-1;
   if(this.stage===4&&!this.layers.some(Boolean)){this.layers=[2,3,2,3,2];this.timers.fill(50);this.tick(0)}
   return this.impact(x,z,1.2,0,true)
 }
}
Object.assign(host,{LivingDeck,arenaTactics:tactics});
})(globalThis);
