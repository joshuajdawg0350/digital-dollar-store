// Screen-space super moves. Coordinates are normalized to fighter world units.
(()=>{
const PI=Math.PI, TAU=PI*2, {sin,cos}=Math;
const sat=t=>Math.max(0,Math.min(1,t)), ease=t=>1-(1-sat(t))**3;
const noise=i=>{let n=Math.sin(i*573.76+19.8)*39145;return n-Math.floor(n)};
const tones=[['#077aff','#39e8ff'],['#ff3205','#ffcf23'],['#e52aff','#58ffcc'],['#ff8c00','#ffef44'],
  ['#70c600','#e2ff6c'],['#ec0077','#ff65df'],['#008b9d','#59ffe5'],
  ['#1a8dff','#c9f4ff'],['#ff9d00','#fff04a'],['#7a3cff','#8dffb4'],['#ff5a00','#ffd76a'],['#ff1f2d','#ffd34d']];
window.superFX=function(c,index,t,x,y,targetX,targetY,s,dir,width,height,time,groundY){
 if(!(t>0&&t<1&&s>0)||!tones[index])return;
 const [deep,light]=tones[index];index=window.Battle?.specials?.[index]??index;
 const X=(targetX-x)*dir/s,Y=(targetY-y)/s;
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
 }else if(index===3){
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
 }else if(index===4){
   // Stampede — skid sparks and two ivory horns cutting a lime slipstream.
   const drive=1-ease(hit*.92),tip=hit?X:Math.min(cx,2.3),py=cy+.44*(1-travel);
   glow(tip,py,1.85,deep,.74*drive);
   for(let i=0;i<18;i++){
     const f=(noise(i+4)+t*2.9)%1,skid=i<8;
     const z=skid?B-.08-f*f*noise(i)*1.52:(noise(i)-.5)*3.2;
     spike(.7-3.5*f,z,PI+(skid?.42*f:0),0,(1+1.6*noise(i+40))*drive,
       skid?.052:.095,i%3?light:'#fff',sin(PI*f)*drive)
   }
   for(const k of [-1,1]){
     c.save();c.translate(tip,py);c.scale(1,k);
     const g=c.createLinearGradient(-4,0,.34,0);
     g.addColorStop(0,'#73f40800');g.addColorStop(.69,deep);g.addColorStop(1,light);
     c.beginPath();c.moveTo(-4.6,.65);c.bezierCurveTo(-2,1.52,-.19,1.61,.38,.02);
     c.quadraticCurveTo(-.56,.84,-4.6,.23);c.closePath();fill(g,.89*drive);
     c.beginPath();c.moveTo(-1.36,1.02);c.quadraticCurveTo(-.09,.91,.45,-.1);
     c.quadraticCurveTo(-.29,.55,-1.54,.64);c.closePath();fill('#fffdec',drive);
     c.restore()
   }
   if(hit>0)for(let i=0;i<3;i++){
     const p=sat(hit*1.75-i*.13),r=.53+p*2.03;
     if(p>0)ring(X-.3-i*.72,Y,r*.33,r,i===0?'#ffffff':light,.13*(1-p),1-p,-2.3,4.6,.16)
   }
 }else if(index===5){
   // Split Sky — twin jet trails tear open a rising, violet-edged slit.
   const lift=ease(hit*2.4),u=travel*.51+lift*.49;
   const blade=rise*(1-.86*hit),angle=-.68+.29*u;
   glow(cx,cy,1.93,deep,.58*blade);
   c.save();c.translate(cx,cy);c.rotate(angle);
   for(let j=0;j<2;j++){
     c.save();c.translate(.34-j*.7,.22+j*.11);c.scale(1-j*.2,1-j*.14);
     const head=.40-2.25*u,tail=head+.92+u*.95,w=blade*(j?.66:1);
     // Sweep from the lower edge of the wing up past the victim.
     c.beginPath();c.arc(-2.65,0,2.72,head,tail);
     for(let i=1;i<=14;i++){
       const angle=tail-(tail-head)*i/14,r=2.72-.43*w*sin(i*PI/14);
       c.lineTo(-2.65+r*cos(angle),r*sin(angle))
     }
     c.closePath();fill('#280732',.94*blade);stroke(deep,.15*w,.82*blade);
     ring(-2.65,0,2.72,2.72,j?light:'#fff4ff',.084*w,blade,head,tail-head);
     glow(-2.65+2.72*cos(head),2.72*sin(head),.39,light,blade)
     c.restore()
   }
   c.restore();
   for(let i=0;i<13;i++){
     const f=(noise(i+14)+t*1.58)%1,rx=cx+(noise(i)-.5)*3.25,ry=cy+2.7-f*5.4;
     const v=sin(f*PI)*blade;
     spike(rx,ry,angle-PI*.5,0,.65+noise(i+46),.041,i%2?light:'#ffcaff',v);
     if(i%3===0)spike(rx,ry,angle,-.23,.46,.036,'#fff',v)
   }
 }else if(index===6){
   // Undertow — a pair of hooked currents wind around the target and reel in.
   const reel=1-ease((hit-.39)*1.67);
   for(const k of [-1,1]){
     c.beginPath();
     for(let i=0;i<=24;i++){
       const u=i/24,f=sin(PI*u),h=sin(t*21+u*TAU);
       const px=origin+(cx-origin)*u,py=cy*u+k*(.25+.56*f+.24*h*rise+.24*u);
       if(i)c.lineTo(px,py);else c.moveTo(px,py)
     }
     c.bezierCurveTo(cx+1.3,cy+k*.8,cx+1.23,cy-k*.58,cx+.36,cy-k*.4);
     stroke('#002e46',.45*reel,.7*reel);stroke(deep,.34*reel,.96*reel);
     stroke(light,.14*reel,.85*reel);stroke('#dcffff',.044*reel,reel);
     for(let j=0;j<6;j++){
       const u=(j/6+1-t)%1,px=origin+(cx-origin)*u;
       const py=cy*u+k*(.25+.56*sin(PI*u)+.24*sin(t*21+u*TAU)*rise+.24*u);
       const r=(.065+.058*sin(PI*u))*reel;
       orb(px,py,r,'#164457',reel);ring(px,py,r,r,'#ffcd71',.035,reel)
     }
   }
   glow(cx,cy,1.43,light,.5*reel);
   for(let i=0;i<16;i++){
     const f=(noise(i)+t*1.32)%1,h=(noise(i+37)-.5)*3.17;
     const px=cx+(noise(i+16)-.5)*3.3-f*.52,py=cy+h-1.76*f;
     const r=.036+.123*noise(i+48);
     ring(px,py,r,r,light,.027,1-f);orb(px-r*.27,py-r*.35,r*.31,'#fff',1-f)
   }
   if(hit>0)for(let i=0;i<3;i++){
     const f=(hit*1.57+i/3)%1,r=.3+(1-f)*1.93;
     ring(X,Y+1.61-2.34*f,r,r*.27,light,.08,1-f,t*12+i*2.1,4.6,-.16)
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
