/* Environment plates, animated atmospheric lights, and software ground projection. */
(function(){
'use strict';
const {PI,sin,cos,min,max,round,floor,abs}=Math;
const arenas=[],lights=[['#30bfff','#ff2945'],['#ff9617','#ff4210'],['#0bffdf','#a76bff'],['#ffc558','#80ffe8'],['#8ffcff','#ff464f']];
function canvas(w,h){let b=document.createElement('canvas');b.width=w;b.height=h;return b}
function getImage(file){
  let q=new Image();q.src=file;return q.decode().then(()=>q).catch(()=>null)
}
window.loadVenues=async function(loader=getImage){
 await Promise.all([0,1,2,3,4].map(async i=>{
    const sky=await loader(i===4?'valley.webp':'scene'+i+'.webp');
    arenas[i]={sky}
 }))
};
window.venues=arenas;
function halo(c,x,y,r,col,alpha,ratio=1) {
 c.save();c.globalAlpha=alpha;c.translate(x,y);c.scale(1,ratio);let g=c.createRadialGradient(0,0,0,0,0,r);
 g.addColorStop(0,col);g.addColorStop(.24,col+'64');g.addColorStop(1,col+'00');
 c.fillStyle=g;c.fillRect(-r,-r,2*r,2*r);c.restore()
}
window.drawSky=function(s,c,t,battle){
 const w=c.canvas.width,h=c.canvas.height,i=s.zone,[blue,red]=lights[i],sky=arenas[i].sky;
 const cam=s.camera,axis=cam.matrixWorld.elements,pan=axis[8],tilt=axis[9],mask=cam.projectionMatrix.elements[9];
 // The sky holds its distance behind the live sets throughout the fight.
 const zoom=(s.tour?1.21:1.55)+max(0,.55-Math.tan(cam.fov*PI/360))*.07;
 const rise=min(1,max(0,(s.camY-3.22)*.206));
 const W=max(w,h*1.78)*zoom,H=W*.5625;
 const drift=max(-1,min(1,pan*1.49-(cam.position.x-pan*14)*.021));
 const L=(w-W)*(.5-drift*.5),Y=(h-H)*max(0,min(1,.52+.6*tilt-.86*mask-.43*rise));
 c.save();c.fillStyle='#05081a';c.fillRect(0,0,w,h);
 if(sky)c.drawImage(sky,L,Y,W,H);
 if(i===4){
   c.save();c.globalCompositeOperation='lighter';
   for(let j=0;j<72;j++){
     const q=j/72,x=L+q*W,y=Y+H*(.092+.055*sin(11*q+t*.34)+.047*cos(19*q-t*.5));
     const a=c.createLinearGradient(x,y-.1*H,x,y+.14*H);
     a.addColorStop(0,'#00dbed00');a.addColorStop(.68,'#48ffe322');a.addColorStop(1,'#48ffe300');
     c.fillStyle=a;c.fillRect(x,y-.1*H,W/72+.1,.24*H)
   }
   c.restore()
 }
 c.fillStyle=['#070c2875','#21091065','#07173175','#07213954','#0921436c'][i];c.fillRect(0,0,w,h);
 let haze=c.createLinearGradient(0,0,0,h);
 haze.addColorStop(0,'#03092144');haze.addColorStop(.32,'#0614240b');haze.addColorStop(.74,'#04102560');haze.addColorStop(1,'#040a1ed9');
 c.fillStyle=haze;c.fillRect(0,0,w,h);
 c.globalCompositeOperation='lighter';
 if(i===0){
   for(let n=0;n<8;n++){
     let d=n<4?1:-1,x=L+W*(d===1?.18+n*.054:.82-(n-4)*.054),y=Y+H*.581;
     let r=(.13*sin(t*.32+n*19)+.12*d)*W;
     let g=c.createLinearGradient(x,y,x+r,Y);g.addColorStop(0,'#6fb8ff47');g.addColorStop(1,'#8dc1ff00');
     c.fillStyle=g;c.beginPath();c.moveTo(x,y);c.lineTo(x+r-.022*W,Y);c.lineTo(x+r+.022*W,Y);c.fill()
   }
   for(let d of [1,-1]){
     let x=L+W*(d===1?.155:.845),y=Y+.24*H,col=d===1?blue:red;
     halo(c,x,y,.155*W,col,.29);halo(c,x,y,.186*W,col,.58,.025);halo(c,x,y,.047*W,'#e5ffff',.43,.37)
   }
 }else if(i===1){
   let intensity=.47+.052*sin(t*5)+.068*sin(t*8);
   halo(c,L+W*.56,Y+H*.22,H*.34,'#ff6512',intensity);
   halo(c,w*.46,.66*h,h*.81,'#ff5103',intensity*.65,.29);
 }else if(i===3){
   halo(c,L+.112*W,Y+.082*H,.34*W,'#ffcf78',.33);
   for(let j=0;j<14;j++)halo(c,w*(.06+j*.08),h*(.68+.12*sin(j*4+t*.64)),w*.12,'#92ebff',.048+.022*cos(j+t*1.5),.51)
 }else if(i===4){
   halo(c,L+.25*W,Y+.31*H,.21*W,'#ff7d42',.19);
   for(let j=0;j<23;j++){
     let y=h*(.2+.8*((j*.618)%1)),x=w*((j*.1287+t*(.71+(j%5)*.07))%1);
     let streak=c.createLinearGradient(x-w*.16,0,x,0);streak.addColorStop(0,'#b4deff00');streak.addColorStop(1,'#d7f5ff34');
     c.fillStyle=streak;c.fillRect(x-.16*w,y,.16*w,max(1,h*.0015))
   }
 }else{
   halo(c,L+W*.832,Y+H*.155,.27*W,'#ffac5c',.18);
   halo(c,L+W*.832,Y+H*.155,.32*W,'#ffedf4',.37,.017);
 }
 c.save();
 c.globalCompositeOperation='source-over';
 window.drawVenue?.(s,c,t,battle);
 c.restore();
 for(let n=0;n<92;n++){
    let x=(n*.6180339+.2+.028*sin(n+t*.42)+.018*pan)%1,y=(n*.151531+10-(t%110)*(.028+n%7*.009))%1;
    if(i===4){x=(x+1+t*(.47+n%4*.03))%1;y=(n*.15153+t*(.15+n%5*.06))%1}
    if(i===3){x=(x+t*.033)%1;y=(n*.15153+t*(.11+n%5*.054))%1}
    c.globalAlpha=(.42+.38*sin(t*2.37+n*17))*min(1,6*y,6*(1-y));
    let r=max(1,h*(.00072+.00044*(n%3)));
    c.fillStyle=i===1?(n%3?'#ff8523':'#fff654'):n%3?'white':x<.5?blue:red;
    c.fillRect(x*w,y*h,r*(i===4?3:1),r*(i===1?2.3:i===3?3.6:1))
 }
 c.globalAlpha=1;
 halo(c,w*.13,h*.58,w*.43,blue,.26);halo(c,w*.89,h*.62,w*.38,red,.23);
 c.restore();
 if(!s.inMenu)window.deckEcho?.(s,c,L,Y,W,H);
};

window.drawTrack=function(s,c,battle,t){
 c.save();
 if(s.arrivalOffset)c.translate(0,-s.arrivalOffset*s.unit);
 if(!s.inMenu)window.deckSurge?.(s,c,battle);
 drawLandscape(s,c,battle,t);
 c.restore()
};
window.cpuStadium=function(s,c,battle,t){
 drawSky(s,c,t,battle);
 if(!s.inMenu&&window.drawLandscape){
   drawTrack(s,c,battle,t);
   window.deckMirror?.(s,c,battle)
 }
};
let penumbra;
function shadowStamp(){
 if(penumbra)return penumbra;
 const img=canvas(96,96),ctx=img.getContext('2d');
 const g=ctx.createRadialGradient(48,48,0,48,48,48);
 for(const [t,a] of [[0,1],[.37,.92],[.58,.63],[.82,.14],[1,0]])g.addColorStop(t,'rgba(4,6,23,'+a+')');
 ctx.fillStyle=g;ctx.fillRect(0,0,96,96);
 return penumbra=img
}
window.grounding=function(s,c,battle){
 if(s.inMenu||s.arrivalOffset<-.16)return;
 const deck=battle.terrain,scale=deck.scale||1,edge=8.65*scale,half=1.58*scale;
 // Project both the posed rig and the receiver onto the same light plane.
 // A ray from the key keeps (x+kx*y, z+kz*y) constant as it descends.
 const kx=4.4/7.6,kz=-5.7/7.6,ink=shadowStamp(),casts=[];
 function cast(joint,dy,dz,r,alpha,sole=false){
   const m=joint.matrixWorld.elements;
   const x=m[12]+dy*m[4]+dz*m[8],y=m[13]+dy*m[5]+dz*m[9],z=m[14]+dy*m[6]+dz*m[10];
   const size=Math.hypot(m[0],m[1],m[2]),above=max(0,y-deck.height(x));
   const gap=max(0,above-(sole?0:.66*r*size));
   const opacity=alpha/(1+(sole?24:.045)*(gap/size)**2);
   if(opacity<.008)return;
   // Broad area light. Casts widen and lose definition away from the floor.
   const radius=r*size+gap*.145;
   casts.push({x:x+kx*y,z:z+kz*y,r:radius,a:opacity,sole})
 }
 for(const rig of s.bots){
   if(!rig.root.visible)continue;
   cast(rig.body,0,0,1.24,.19);
   cast(rig.body,1,0,1.53,.23);
   cast(rig.head,.48,.15,1.03,.21);
   for(const arm of rig.arms){
     cast(arm.lower,-.44,0,.83,.2);
     cast(arm.fist,-.2,.1,.93,.22)
   }
   for(const leg of rig.legs){
     cast(leg.upper,-.53,0,.81,.17);
     cast(leg.lower,-.36,0,.77,.22);
     cast(leg.foot,-.07,.17,.91,.27);
     // Separate heel and toe contacts follow each rotating, articulated sole.
     cast(leg.foot,-.394,-.31,.84,.43,true);
     cast(leg.foot,-.394,.51,.85,.46,true)
   }
 }
 // Use the very same 36 deck sections as the painted track, including dips,
 // piston strokes and dents. Reject the undersides before clipping.
 const step=2*edge/36,depth=half*2,m=s.camera.matrixWorldInverse.elements;
 function station(x){
   const y=deck.height(x);
   const near=-(m[2]*x+m[6]*y+m[14])-abs(m[10])*half;
   return {y,u:x+kx*y,near,a:s.project(x,y,-half),b:s.project(x,y,half)}
 }
 let left=station(-edge);
 for(let n=0;n<36;n++){
   const l=left,r=left=station((n+1)*step-edge);
   const span=r.u-l.u;
   if(span<.001||min(l.near,r.near)<.15)continue;
   const A=l.a,B=r.a,C=r.b,D=l.b;
   const xx=(B[0]-A[0]+C[0]-D[0])*.5,xy=(B[1]-A[1]+C[1]-D[1])*.5;
   const zx=(D[0]-A[0]+C[0]-B[0])/(2*depth),zy=(D[1]-A[1]+C[1]-B[1])/(2*depth);
   if(xx*zy-xy*zx<.01)continue;
   const offset=kz*(r.y-l.y),ux=(xx-zx*offset)/span,uy=(xy-zy*offset)/span;
   const cx=(A[0]+B[0]+C[0]+D[0])*.25,cy=(A[1]+B[1]+C[1]+D[1])*.25;
   const mid=(l.u+r.u)*.5,base=kz*(l.y+r.y)*.5;
   let clipped=false;
   for(const p of casts){
     const dx=p.x-mid,dz=p.z-base;
     if(abs(dx)>span*.5+1.4*p.r||abs(dz)>half+.5*abs(offset)+1.4*p.r)continue;
     if(!clipped){
       c.save();c.beginPath();c.moveTo(...A);c.lineTo(...B);c.lineTo(...C);c.lineTo(...D);c.closePath();c.clip();
       clipped=true
     }
     // The projected silhouette is longest along the light direction.
     const long=p.r*(p.sole?1:1.37);
     c.save();c.globalAlpha=p.a;
     c.transform((.611*ux-.792*zx)*long,(.611*uy-.792*zy)*long,
       (.792*ux+.611*zx)*p.r,(.792*uy+.611*zy)*p.r,cx+dx*ux+dz*zx,cy+dx*uy+dz*zy);
     c.drawImage(ink,-1,-1,2,2);c.restore()
   }
   if(clipped)c.restore()
 }
 // Loose armor receives the key and casts a soft contact shadow on the
 // moving deck. Its own footprint and height determine penumbra and opacity.
 for(const p of s.ejected||[]){
   const {x,y,z}=p.mesh.position;
   if(abs(z)>half||abs(x)>edge)continue;
   const d=deck.height(x),gap=max(0,y-p.h-d);
   if(gap>.91||y<d-.02)continue;
   const radius=p.half.length()*p.mesh.scale.x*.81+gap*.17;
   const [u,v]=s.project(x+gap*kx,d,z+gap*kz);
   c.save();c.globalAlpha=.57/(1+gap*7.5);c.translate(u,v);
   c.scale(s.unit*radius,s.unit*radius*.34);
   c.drawImage(ink,-1,-1,2,2);c.restore()
 }
 for(const p of s.parts){
   if(abs(p.z)>half||abs(p.x)>edge)continue;
   let d=battle.terrain.height(p.x);if(p.y-d>.7)continue;
   let [x,y]=s.project(p.x,d,p.z);
   c.fillStyle='#01031273';c.beginPath();c.ellipse(x,y,s.unit*.3*p.size,s.unit*.074*p.size,0,0,PI*2);c.fill()
 }
};
})();
