/* Hyper finisher language: letterbox, bullet-time streaks, title slam,
   contact freeze-frames and the shockwave that rides each armor break. */
(function(host){
'use strict';
const {sin,cos,PI,min,max,hypot,exp}=Math,TAU=PI*2,clamp=(x,a=0,b=1)=>min(b,max(a,x));
const ease=(t,a,b)=>{const q=clamp((t-a)/(b-a));return q*q*(3-2*q)};
const hash=n=>{const x=sin(n*78.23+4.1)*43758.5;return x-Math.floor(x)};
let bars=0;
host.spectacle=function(s,c,fight,phase,dt,reduced){
 const w=s.width,h=s.height,g=fight.throw,fin=g?.kind==='finish',t=s.time,small=min(w,h);
 const closing=fight.finisher&&(fin||phase==='ko');
 bars+=((closing||fight.pending?.ready?1:0)-bars)*(1-exp(-dt*(closing?7:4)));
 c.save();c.globalAlpha=1;
 // The loser is down to one brick: everything goes quiet except the target.
 const wait=fight.pending;
 if(wait){
   const b=wait.b,[x,y]=s.project(b.x,b.y+2.6*b.size),k=ease(wait.t,.1,.8),r=s.unit*b.size*4.6;
   const v=c.createRadialGradient(x,y,r*1.1,x,y,max(w,h)*.8);v.addColorStop(0,'#04061600');v.addColorStop(.3,'#04061655');v.addColorStop(1,'#040616c4');
   c.globalAlpha=k*.85;c.fillStyle=v;c.fillRect(0,0,w,h);
   if(wait.ready){
     c.globalCompositeOperation='lighter';
     for(let i=0;i<3;i++){const f=(wait.wait*1.1+i/3)%1;c.globalAlpha=(1-f)*f*3.4;c.strokeStyle=i%2?'#ff4f3a':'#ffd93b';c.lineWidth=small*.007*(1+f);c.beginPath();c.arc(x,y,r*(2.5-1.5*f),0,TAU);c.stroke()}
     c.globalAlpha=.95;c.strokeStyle='#fff3b0';c.lineWidth=small*.006;
     for(let i=0;i<4;i++){const a=i*PI/2+wait.wait*1.4,q=r*(1.12+.07*sin(t*11));c.beginPath();c.arc(x,y,q,a-.33,a+.33);c.stroke()}
   }
 }
 const hit=s.shockAt;
 if(hit){
   hit.t+=dt;const q=hit.t/.62;
   if(q>=1)s.shockAt=null;else{
     const [x,y]=s.projectWorld(hit.x,hit.y,hit.z),r=small*(.06+.72*(1-(1-q)**3));
     c.globalCompositeOperation='lighter';c.globalAlpha=(1-q)**1.6;
     c.strokeStyle='#fff4c0';c.lineWidth=small*.014*(1-q)+1;c.beginPath();c.ellipse(x,y,r,r*.62,0,0,TAU);c.stroke();
     c.strokeStyle='#ff8d1f';c.lineWidth*=2.3;c.globalAlpha*=.4;c.beginPath();c.ellipse(x,y,r*1.05,r*.66,0,0,TAU);c.stroke()
   }
 }
 if(fin&&!reduced){
   const [x,y]=s.project(g.b.x,g.cy,g.z||0),k=g.k,peak=ease(k,.54,.68)*(1-ease(k,.82,.9)),drop=ease(k,.82,.95);
   const power=max(peak*.8,drop,.5*ease(k,.06,.14)*(1-ease(k,.24,.34)));
   if(power>.02){
     // Streaks converge on the target in bullet time and blast past on the drop.
     c.globalCompositeOperation='lighter';
     const n=64,R=hypot(w,h)*.6;
     for(let i=0;i<n;i++){
       const a=i/n*TAU+hash(i)*.09,f=(hash(i+9)+t*(drop>.1?7:1.7))%1,near=R*(.34+.5*hash(i+30)),len=R*(.25+.5*hash(i+3))*(.5+drop);
       const q=near+(1-f)*R*.3,wd=.0025+.0055*hash(i+77);
       c.globalAlpha=power*(.1+.3*hash(i+14));c.fillStyle=i%4===0?'#ffc53a':i%4===1?'#4fd7ff':'#ffffff';
       c.beginPath();c.moveTo(x+cos(a)*q,y+sin(a)*q);c.lineTo(x+cos(a-wd)*(q+len),y+sin(a-wd)*(q+len));c.lineTo(x+cos(a+wd)*(q+len),y+sin(a+wd)*(q+len));c.fill()
     }
     c.globalCompositeOperation='source-over';
     const v=c.createRadialGradient(x,y,small*.25,x,y,R*1.3);v.addColorStop(0,'#05031200');v.addColorStop(1,'#050312e6');c.globalAlpha=power*.8;c.fillStyle=v;c.fillRect(0,0,w,h)
   }
   // Three stark frames on each mid-air hit.
   for(const [at,kind] of g.beats)if(kind!=='lift'&&kind!=='fall'&&k>=at&&k<at+.016){
     c.globalCompositeOperation='difference';c.globalAlpha=1;c.fillStyle='#fff';c.fillRect(0,0,w,h);c.globalCompositeOperation='source-over'
   }
 }
 const con=fight.contact;
 if(con&&phase==='ko'&&con.age<.16&&!reduced){
   const a=con.age;
   if(a<.012){c.globalCompositeOperation='difference';c.fillStyle='#fff';c.fillRect(0,0,w,h)}
   else{c.globalCompositeOperation='lighter';c.globalAlpha=(1-a/.16)*.75;c.fillStyle='#ffe2a0';c.fillRect(0,0,w,h)}
 }
 const bang=s.bigBang;
 if(bang){
   bang.t+=dt;const q=bang.t/.9;
   if(q>=1)s.bigBang=null;else{
     const X=bang.x*w,Y=bang.y*h,r=max(w,h)*(.1+q);c.globalCompositeOperation='lighter';c.globalAlpha=(1-q)**2;
     const G=c.createRadialGradient(X,Y,0,X,Y,r);G.addColorStop(0,'#fff');G.addColorStop(.3,'#ffe08a');G.addColorStop(1,'#ff6a0000');c.fillStyle=G;c.fillRect(0,0,w,h);
     for(let i=0;i<46;i++){const a=hash(i)*TAU,d=q*max(w,h)*(.2+.6*hash(i+5)),z=small*(.014+.02*hash(i+8))*(1-q);c.save();c.globalAlpha=1-q;c.globalCompositeOperation='source-over';c.translate(X+cos(a)*d,Y+sin(a)*d+q*q*h*.3);c.rotate(q*9+i);c.fillStyle=['#ffcf24','#ff3d7f','#2fb7ff','#fff'][i%4];c.fillRect(-z*1.6,-z*.8,z*3.2,z*1.6);c.restore()}
   }
 }
 c.globalCompositeOperation='source-over';c.globalAlpha=1;
 if(bars>.01&&!reduced){const b=h*.085*bars;c.fillStyle='#03040c';c.fillRect(0,0,w,b);c.fillRect(0,h-b,w,b)}
 const title=s.title;
 if(title){
   title.t+=dt;const q=title.t,life=2.3;
   if(q>life||!fight.finisher)s.title=null;else{
     const words='HYPER FINISH',size=min(w*.085,h*.13),slam=1+1.9*exp(-q*13),out=clamp((life-q)*4),y=h*.845;
     c.globalAlpha=clamp(q*9)*out;c.translate(w/2+(q<.18?sin(q*190)*small*.006:0),y);c.rotate(-.045);c.transform(1,0,-.14,1,0,0);
     c.fillStyle='#e0104bdd';c.fillRect(-w*.75*clamp(q*6),-size*.62,w*1.5*clamp(q*6),size*1.18);
     c.fillStyle='#ffd72e';c.fillRect(-w*.75*clamp(q*5-.3),size*.56,w*1.5*clamp(q*5-.3),size*.1);
     c.scale(slam,slam);c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';
     c.font='900 '+size*.3+'px Blitz, sans-serif';c.fillStyle='#ffe98a';c.fillText(words,0,-size*.4,w*.8);
     c.font='900 '+size*.72+'px Blitz, sans-serif';c.strokeStyle='#14020c';c.lineWidth=size*.11;c.strokeText(title.text,0,size*.14,w*.9);c.fillStyle='#fff';c.fillText(title.text,0,size*.14,w*.9)
   }
 }
 c.restore()
};
})(window);
