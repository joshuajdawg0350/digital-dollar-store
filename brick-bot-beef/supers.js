// Screen-space finishers. Coordinates are normalized to fighter world units.
(()=>{
const PI=Math.PI, TAU=PI*2, {sin,cos}=Math;
const sat=t=>Math.max(0,Math.min(1,t)), ease=t=>1-(1-sat(t))**3;
const noise=i=>{let n=Math.sin(i*573.76+19.8)*39145;return n-Math.floor(n)};
const tones=[['#077aff','#39e8ff'],['#ff3205','#ffcf23'],['#e52aff','#58ffcc'],['#ff8c00','#ffef44']];
window.superFX=function(c,index,t,x,y,targetX,targetY,s,dir,width,height,time,groundY){
 if(!(t>0&&t<1&&s>0)||!tones[index])return;
 const [deep,light]=tones[index],X=(targetX-x)*dir/s,Y=(targetY-y)/s;
 const B=Number.isFinite(groundY)?(groundY-y)/s:Math.min((height*.83-y)/s,2.42+Math.min(0,Y));
 const travel=sat((t-.11)/.22),hit=sat((t-.33)/.67),rise=ease(t/.12),flash=sat(1-hit*3.25),fade=sat((1-t)*2.7);
 const origin=Math.min(.85,X*.33),cx=origin+(X-origin)*travel,cy=Y*travel;
 const wind=rise*sat(1-hit*2.5),frame=Math.floor(t*21);
 c.save();c.translate(x,y);c.scale(s*dir,s);c.lineJoin='round';c.lineCap='round';
 const base=c.globalAlpha*fade*rise;
 function alpha(v){c.globalAlpha=base*sat(v)}
 function glow(a,b,r,color,strength){
   if(!(r>.001&&strength>.001))return;
   const g=c.createRadialGradient(a,b,0,a,b,r);g.addColorStop(0,color);g.addColorStop(.37,color+'9e');g.addColorStop(1,color+'00');
   c.fillStyle=g;alpha(strength);c.fillRect(a-r,b-r,2*r,2*r)
 }
 function stroke(color,w,v=1){c.strokeStyle=color;c.lineWidth=Math.max(.004,w);alpha(v);c.stroke()}
 function fill(color,v=1){c.fillStyle=color;alpha(v);c.fill()}
 function orb(a,b,r,color,v=1){c.beginPath();c.arc(a,b,r,0,TAU);fill(color,v)}
 function ring(a,b,r,h,color,w,v,angle=0,sweep=TAU,rotation=0){
   c.beginPath();c.ellipse(a,b,r,h,rotation,angle,angle+sweep);stroke(color,w,v)
 }
 function spike(a,b,ang,initial,length,w,color,v){
   const u=cos(ang),z=sin(ang);a+=u*initial;b+=z*initial;
   c.beginPath();c.moveTo(a,b);c.lineTo(a+u*length*.22+z*w,b+z*length*.22-u*w);
   c.lineTo(a+u*length,b+z*length);c.lineTo(a+u*length*.18-z*w,b+z*length*.18+u*w);c.closePath();fill(color,v)
 }
 function lightning(a,b,d,e,n,amp,seed,w,v){
   c.beginPath();c.moveTo(a,b);
   const dx=d-a,dy=e-b,len=Math.hypot(dx,dy)||1;
   for(let i=1;i<n;i++){
     let off=(noise(i+seed+frame*41)-.5)*amp*2, p=(i+.7*noise(seed*3+i)-.35)/n;
     c.lineTo(a+dx*p-dy*off/len,b+dy*p+dx*off/len)
   }
   c.lineTo(d,e);stroke(deep,w*4,.35*v);stroke(light,w*1.95,.93*v);stroke('#ffffff',w,v)
 }
 if(index===0){
   // Arc Flash
   const zap=rise*sat(1-hit*1.78),charge=.24+rise*.53;
   glow(origin,0,1.36,deep,wind);glow(origin,0,.84,light,wind);
   for(let i=0;i<5;i++){
     const a=t*16+i*TAU/5;
     ring(origin,0,charge*.47,charge,light,.048,wind,a,.72,-.19);
     lightning(origin,0,origin+cos(a)*.76,sin(a)*.88,4,.14,i*11,.023,wind)
   }
   if(travel>0&&zap>0){
     const k=sat(hit*2.1-.13),sx=origin+(X-origin)*k,sy=Y*k;
     lightning(sx,sy,cx,cy,10,.28,152,.118*zap+.02,zap);
     for(let i=0;i<4;i++){
       let p=.16+i*.21,a=sx+(cx-sx)*p,b=sy+(cy-sy)*p,offset=(i%2?-1:1)*(.54+noise(frame+i)*.63);
       lightning(a,b,a+.67,b+offset,6,.22,73*i,.035,zap)
     }
     glow(cx,cy,1.18,light,zap);orb(cx,cy,.14,'#fff',zap)
   }
   if(hit>0)for(let i=0;i<7;i++){
     let a=TAU*i/7+hit*.7, r=1.64*ease(hit*4);
     lightning(X+cos(a)*r*.52,Y+sin(a)*r*.52,X+cos(a)*r,Y+sin(a)*r,5,.18,15*i,.028,1-hit)
   }
 }else if(index===1){
   // Meteor Fist
   const f=rise*sat(1-hit*2),radius=.82*f,py=cy+.52*sin(travel*PI);
   if(f>.015){
     c.save();c.translate(cx,py);c.rotate(Math.atan2(Y,Math.max(1,X))-.31*travel);c.scale(f,f);
     glow(0,0,1.73,deep,.91);
     for(let layer=0;layer<3;layer++){
       const tone=[deep,'#ff9912','#fff893'][layer],r=.85-layer*.198;
       const g=c.createLinearGradient(-4,0,.7,0);g.addColorStop(0,tone+'00');g.addColorStop(.64,tone);g.addColorStop(1,'#ffffca');
       c.beginPath();c.moveTo(0,-r);
       for(let j=0;j<7;j++){
         const q=j/6, z=r*(2*q-1),L=(1.3+sin(q*PI)*2+noise(frame*.4+j)*.79)*(1-.18*layer);
         c.quadraticCurveTo(-.9,z-.19,-L,z*1.4+.27*sin(t*21+j));
         c.quadraticCurveTo(-L*.42,z+.08,-.36,z+.09)
       }
       c.lineTo(0,r);c.arc(0,0,r,PI*.5,-PI*.5,true);c.closePath();fill(g,.95)
     }
     orb(.09,0,.33,'#fff');ring(0,0,.84,.98,'#ffe133',.064,.95,-1.14,2.46);
     c.restore()
   }
   if(hit>0)for(let i=0;i<21;i++){
      let a=TAU*noise(5+i),d=(.8+noise(i+53)*2.7)*ease(hit*1.65);
      let ax=X+cos(a)*d,ay=Y+sin(a)*d+hit*hit*.67;
      const size=(.08+noise(i+21)*.22)*(1-hit);
      glow(ax,ay,size*2.8,deep,.89);spike(ax,ay,a+PI,0,size*2.7,size*.46,light,.96)
   }
 }else if(index===2){
   // Vortex
   const p=ease(hit*1.32),hx=cx,hy=cy+.41-.97*p;
   glow(hx,hy,1.92,deep,.58);
   for(let i=0;i<6;i++){
     let f=(i/6+t*1.61)%1, r=(.55+1.42*f)*(.64+.36*travel)+hit*.55;
     let py=hy+1.23-f*3.43,px=hx+.32*sin(f*PI)-.14,a=i*2.7+t*16.5,v=Math.sin(f*PI);
     const col=i%2?light:'#f459ff';
     ring(px,py,r,.39*r,deep,.32*v,.39*v,a,5.32,-.16);
     ring(px,py,r,.39*r,col,.13*v,.95*v,a,4.63,-.16);
     ring(px,py,r,.39*r,'#ffffff',.046*v,v,a+1.05,3.58,-.16);
     const dx=cos(a+4.63)*r,dy=sin(a+4.63)*.39*r;
     orb(px+.987*dx+.159*dy,py-.159*dx+.987*dy,.096*v,'#fff',v)
   }
   for(let i=0;i<18;i++){
     const f=(noise(i+12)+t*.97)%1,a=i*2+t*14,r=.9+f*1.31;
     spike(hx+cos(a)*r,hy+1.48-f*3.71+sin(a)*.43,-1.55-sin(a)*.92,0,.34,.05,i%2?light:'#f4b7ff',sin(f*PI))
   }
 }else{
   // Quake
   const q=rise*(1-.55*hit);
   glow(cx,B,1.73,deep,q);
   for(let i=0;i<3;i++){
     const p=(i/3+t*1.45)%1;
     ring(cx,B,.36+p*2.84,.12+p*.56,light,.121*(1-p),1-p)
   }
   if(travel>0) {
     lightning(origin,B,cx,B,13,.11,2,.088,q);
     for(let i=0;i<9;i++){
       const p=(i+.5)/9;if(p>travel)break;
       let z=sat(1-(t-.11-p*.22)*2.37),a=origin+(X-origin)*p;
       const h=(.42+noise(i)*.92)*z;
       spike(a,B,-1.28,0,h,.19,deep,z);
       spike(a,B,-1.28,0,h*.82,.088,light,z)
     }
   }
   if(hit>0){
     const q=1-hit,R=.52+ease(hit*2.5)*3.68;
     ring(X,B,R,R*.24,deep,.21*q,.82);ring(X,B,R,R*.24,'#fffe89',.09*q,.97);
     lightning(X,B,X,Y-.6*ease(hit*4),9,.21,88,.14,flash);
     for(let i=0;i<16;i++){
        let dx=(noise(i+30)-.5)*7.25*hit,dy=hit*((6.7+noise(i+100)*6.7)-hit*10);
        if(dy<0)continue;
        const z=.085+noise(i)*.135;
        c.save();c.translate(X+dx,B-dy);c.rotate(i+hit*8);c.scale(z,z);
        c.beginPath();c.moveTo(-1,0);c.lineTo(-1,.82);c.bezierCurveTo(-1,1.59,1,1.59,1,.82);c.lineTo(1,0);c.closePath();fill('#ff9800');stroke('#b45a04',.13);
        c.beginPath();c.ellipse(0,0,1,.55,0,0,TAU);fill('#ffde15');stroke('#fff481',.14);
        c.beginPath();c.moveTo(-.47,.56);c.lineTo(-.47,1.18);stroke('#fff899',.27);
        c.restore()
     }
   }
 }
 // Common hit language: razor shards, expanding corona and a white-hot core.
 if(hit>0){
   const z=ease(hit*3.7);
   glow(X,Y,2.31,deep,flash*.84);glow(X,Y,1.5,light,flash*.75);
   ring(X,Y,.24+z*1.7,.24+z*1.7,light,.064*(1-hit),flash*.85);
   for(let i=0;i<18;i++){
     const a=TAU*(i+noise(i+22)*.74)/18;
     const r=(.24+noise(i)*1.71)*ease(hit*1.8)+hit*1.4;
     const l=(1.74*flash+.35)*(1+noise(i+2)*.54);
     spike(X,Y,a,r,l,.12*(1-hit),i%3?light:deep,1-hit*.72);
     if(i%2&&flash>0)spike(X,Y,a,r,l*.87,.064*flash,'#fff',flash)
   }
   if(flash>0){orb(X,Y,.48*flash,'#fff');for(let i=0;i<4;i++)spike(X,Y,.16+i*PI*.5,0,flash*(i%2?1.4:2.3),.134,'#fff',flash)}
 }
 c.restore()
};
})();
