/* World-space responses of the moving decks. Analytic paths keep sparks and
   spray attached to their source even when the chase camera orbits a throw. */
(function(host){
'use strict';
const {abs,cos,sin,min,max,PI}=Math,TAU=2*PI;
const sat=x=>max(0,min(1,x));
const sprites=new Map();
function noise(k){
  k=Math.imul(k^(k>>>16),0x7feb352d);k=Math.imul(k^(k>>>15),0x846ca68b);
  return ((k^(k>>>16))>>>0)/4294967296
}
function sprite(color){
  if(sprites.has(color))return sprites.get(color);
  const el=document.createElement('canvas');el.width=el.height=64;
  const c=el.getContext('2d'),g=c.createRadialGradient(32,32,0,32,32,32);
  g.addColorStop(0,color);g.addColorStop(.35,color+'ae');g.addColorStop(.67,color+'45');g.addColorStop(1,color+'00');
  c.fillStyle=g;c.fillRect(0,0,64,64);sprites.set(color,el);return el
}
host.terrainFX=function(stage,c,battle,dt,reduced){
  if(!stage.breaks?.length)return;
  const scale=battle.terrain.scale||1,u=stage.unit*scale,w=stage.width,h=stage.height;
  const floor=x=>battle.terrain.height(x*scale)/scale,project=(x,y,z)=>stage.project(x*scale,y*scale,z*scale);
  const density=reduced?.38:stage.high||stage.ultra?1:.74;
  const amount=reduced?.61:1;
  c.save();c.lineCap='round';c.lineJoin='round';
  function puff(at,rx,ry,color,alpha){
    const [x,y]=at;
    if(alpha<.005||rx<.1||ry<.1||x<-rx||x>w+rx||y<-ry||y>h+ry)return;
    c.globalAlpha=sat(alpha*amount);c.drawImage(sprite(color),x-rx,y-ry,rx*2,ry*2)
  }
  function stroke(col,r,a){
    if(r<.12||a<.01)return;
    c.globalAlpha=sat(a*amount);c.strokeStyle=col;c.lineWidth=max(.67,r);c.stroke()
  }
  function plasma(col,r,a){
    stroke(col,6*r,.112*a);stroke(col,2*r,.76*a);stroke('#efffff',r*.68,a)
  }
  function arc(a,b,col,gain,seed,time){
    if(gain<.01)return;
    const dx=b[0]-a[0],dy=b[1]-a[1],scale=.068*min(3.3*u,Math.hypot(dx,dy));
    c.beginPath();c.moveTo(...a);
    for(let j=1;j<=15;j++){
      const k=j/15,amp=scale*sin(PI*k);
      const x=a[0]+k*dx+amp*(sin(j*3.42+time*18)+noise(seed+j)-.5);
      const y=a[1]+k*dy+amp*(cos(j*4.8+time*21)+noise(seed-2*j)-.5);
      c.lineTo(x,y);
      if(j===4||j===10){
        c.lineTo(x-amp*.55,y-amp*1.36);c.lineTo(x+amp*.19,y-amp*1.18);
        c.lineTo(x+amp*(j===4?1:-1),y-amp*2.56);c.moveTo(x,y)
      }
    }
    plasma(col,.027*u,gain);puff(b,.35*u,.33*u,col,.75*gain)
  }
  function pulse(p,time,fade,gyro){
    const reach=gyro?14:6.4;
    for(const dir of [-1,1]){
      const color=gyro?'#43ffde':dir<0?'#25cfff':'#ff36f9';
      const source=gyro?p.x:0;
      const tip=source+dir*reach*sat(time*1.76);
      c.beginPath();
      for(let k=0;k<=17;k++){
        const x=source+(tip-source)*(.55+.45*k/17);
        if(abs(x)<=8.6)c.lineTo(...project(x,floor(x)-.122,1.63))
      }
      plasma(color,.049*u,fade);
      if(abs(tip)<8.6)puff(project(tip,floor(tip)-.12,1.65),1.17*u,.171*u,color,fade);
      if(!gyro){
        // Each cable tears away from the moving crossbeam.
        const a=2.13*dir,b=4.63*dir;
        const l=project(a,floor(a)-.29,1.61),r=project(b,floor(b)-.56,1.62);
        arc(l,r,color,fade,dir*913,time);
        arc(l,project(a+.24*dir,p.y+.51,1.04),color,fade*.84,dir*36,time+.29);
        puff(l,1.8*u,1.05*u,color,.42*fade);
        continue
      }
      const center=dir>0?p.x:0,y=floor(center)+.1;
      const radius=(dir>0?1.28:2.14)*(.48+.74*sat(time*2.6));
      const slope=(floor(center+.25)-floor(center-.25))*2;
      for(let j=0;j<3;j++){
        c.beginPath();
        for(let k=0;k<=18;k++){
          const a=TAU*j/3+1.37*k/18+time*dir*6.9,x=radius*cos(a),z=radius*sin(a);
          c.lineTo(...project(center+x,y+x*slope+z*(dir>0?.65:-.5),z))
        }
        plasma(j===1?'#6696ff':color,.035*u,fade)
      }
      puff(project(center,y,0),1.3*u,.36*u,'#4c8bff',.5*fade)
    }
  }
  function jet(p,t,water){
    for(let d of [-1,1]){
      const x=p.x+d*p.width*(water?.26:.32),base=floor(x)-(water?.41:.08);
      const z=water?1.64:.98,root=project(x,base,z);
      const glow=water?'#20fff2':'#ff7511';
      const age=sat((t-.09)*2.3),open=sat(t*9)*sat((1.02-t)*3);
      c.globalCompositeOperation='lighter';
      puff(root,u*.95,u*.51,glow,.75*open);
      if(water){
        // Backlit sheet of water leaving the gate in front of the deck.
        const head=sat(t*2.45),tail=sat((t-.68)*2);
        for(let lane=0;lane<5;lane++){
          c.beginPath();
          for(let i=0;i<=10;i++){
            const k=tail+(head-tail)*i/10,dx=(lane-2)*(.047+.122*k);
            c.lineTo(...project(x+d*(dx+k*.55+.043*sin(16*k+t*4)),base+k*.52-4.1*k*k,z+k*1.41))
          }
          stroke(lane%2?'#6cfaff':'#02bfd3',u*.154,open*.32);
          stroke(lane%2?'#fcffff':'#54e2ff',u*.044,open*.63)
        }
      }else{
        const top=project(x+.29*d,base+1.82*age,z);
        c.beginPath();c.moveTo(...root);c.lineTo(...top);
        stroke('#ff6d15',u*.34,.25*open);stroke('#ffeead',u*.083,.78*open)
      }
      c.globalCompositeOperation='source-over';
      const count=Math.ceil((water?18:33)*density);
      for(let i=0;i<count;i++){
        const k=i+149*d+35,age=t-.51*noise(k+25);
        if(age<=0||age>.88)continue;
        const radius=.08+(.65+.52*noise(k-57))*age;
        const width=(.07+.77*age)*(noise(k)*2-1);
        const trail=water?1.2:.58;
        const y=base+(water?1.8:3.4+1.66*noise(k-22))*age-(water?3.33:1.37)*age*age;
        const a=project(x+width+d*trail*age,y,z+noise(k+16)*age);
        const opacity=.34*sat(age*21)*sat((.88-age)*1.74);
        puff(a,u*radius,u*radius*1.31,water?'#abfffa':i%3?'#fff1de':'#68768c',opacity);
        if(!water&&i%4===0)puff(a,u*radius*1.6,u*radius,'#ffad69',.17*open)
      }
    }
  }
  function trails(p,t,strength){
    const water=p.kind==='gate',snow=p.kind==='container',steam=p.kind==='piston';
    const count=Math.ceil((water?93:snow?89:50)*density);
    c.globalCompositeOperation=snow?'source-over':'lighter';
    for(let i=0;i<count;i++){
      const key=i+197*p.section+283,age=t-(water?.62:snow?.26:.22)*noise(key+14);
      if(age<0)continue;
      const length=(snow?1.18:water?.82:.71)*(.65+.43*noise(key+9));
      if(age>length)continue;
      const d=i%2?1:-1;
      const launch=water?.26:steam?.32:p.kind==='bridge'?.45:(noise(key)-.5)*.8;
      const x=p.x+d*launch*p.width;
      const y=(water||steam?floor(x):p.y)-(water?.42:steam?.1:0);
      const dx=d*(.71+3.83*noise(key+18))-(snow?2.21:0),dz=(noise(key+23)-.5)*3.5;
      const dy=(2.25+noise(key+2)*4.9)*strength*(water?.79:snow?.76:1);
      const g=water?11.6:snow?5.8:10,z=water?1.72:steam?1.06:.95;
      const flutter=snow?.21*sin(age*16+key)*age:0;
      const a=project(x+age*dx+flutter,y+age*(dy-g*age),z+age*dz);
      const alpha=sat(12*(length-age))*sat(18*age);
      const color=steam?i%2?'#ff8015':'#fff9b8':water?i%2?'#58ffff':'#f3ffff':snow?'#effdff':i%2?'#7eedff':'#ecffff';
      const tail=max(0,age-(snow?.008:.037));
      const b=project(x+tail*dx+flutter,y+tail*(dy-g*tail),z+tail*dz);
      c.beginPath();c.moveTo(...a);c.lineTo(...b);
      stroke(color,u*(snow?.046:water?.031:.02)*(.5+noise(key+21)),alpha);
      if(i%4===0)puff(a,.113*u,.113*u,color,alpha*.68)
    }
  }
  let count=0;
  for(const p of stage.breaks){
    p.t=(p.t||0)+dt;
    const t=p.t,limit=p.kind==='gate'?1.49:1.37;
    if(t>=limit)continue;
    stage.breaks[count++]=p;
    const strength=.68+.48*sat(p.energy/295);
    const fade=sat(t*16)*sat((.99-t)*1.55);
    c.globalCompositeOperation='lighter';
    if(p.kind==='bridge'||p.kind==='tilt')pulse(p,t,fade,p.kind==='tilt');
    else if(p.kind==='gate'||p.kind==='piston')jet(p,t,p.kind==='gate');
    else{
      c.globalCompositeOperation='source-over';
      for(let i=0;i<Math.ceil(26*density);i++){
        const age=t-.24*noise(61+i);
        if(age<0)continue;
        const x=p.x+(noise(35+i)-.5)*(p.width+2.68*age)-1.43*age;
        const y=p.y+(noise(i+53)*2.3-.5)*age-1.55*age*age;
        const r=(.26+.81*age)*u;
        puff(project(x,y,1.57),r*1.31,r,'#deefff',.42*fade)
      }
    }
    trails(p,t,strength)
  }
  stage.breaks.length=count;c.restore()
}
})(globalThis);
