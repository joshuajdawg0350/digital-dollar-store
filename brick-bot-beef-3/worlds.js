/* Brick Bot Beef 3: floor art and brick-built scenery for the nine new worlds. */
(function(host){
'use strict';
const {PI,sin,cos,abs,min,max}=Math,TAU=2*PI,U=1024/13.22;
host.worldNames=['TILT CITY','THUNDER VAULT','KRAKEN DOCK','SCRAPYARD CRUSHER','TEMPLE OF GOLD','CRYSTAL CAVERN','CARNIVAL CHAOS','MOONBREAKER','BLACK SUN THRONE'];
host.worldPalettes=[
 ['#ff3df2','#ffe23d','#3340ff','#1a0636','#7a2f9c','#33205f'],['#7ad7ff','#b48cff','#3a62a8','#060b1e','#33507e','#26344f'],
 ['#38ffc4','#ff7a3d','#0f7b88','#07202b','#3b7f86','#4a3826'],['#ff9a2e','#ff3b1f','#c06a1c','#2a1608','#a0643a','#4d443c'],
 ['#ffd23f','#2fe0c0','#c8962e','#122a22','#8f9a58','#7a6238'],['#67f0ff','#ff5ad8','#5a64e0','#0a0f38','#4a58b0','#2c3878'],
 ['#ff4f6a','#ffe85a','#2fa8ff','#24103c','#9a4a86','#74253c'],['#dcebff','#ff8a3c','#98a2b6','#02030a','#3c4660','#777d88'],
 ['#ff3a1f','#ffb347','#701a24','#0a0204','#5c1c1c','#221c26']];
// g=false paints stock, g=true paints only what glows.
host.worldDeck=function(s,c,g,pal){
 const [L,S,P,,,B]=pal,rect=(x,y,w,h,k)=>{c.fillStyle=k;c.fillRect(x,y,w,h)},disc=(x,y,r,k)=>{c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=k;c.fill()};
 const ring=(x,y,r,w,k,a=0,b=TAU)=>{c.beginPath();c.arc(x,y,r,a,b);c.strokeStyle=k;c.lineWidth=w;c.stroke()};
 const poly=(p,k,w)=>{c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();if(w){c.strokeStyle=k;c.lineWidth=w;c.stroke()}else{c.fillStyle=k;c.fill()}};
 const rep=(n,f,o=0)=>{c.save();c.rotate(o);for(let i=0;i<n;i++){f(i);c.rotate(TAU/n)}c.restore()};
 const word=(t,x,y,z,k,a=0)=>{c.save();c.translate(x,y);c.rotate(a);c.transform(1,0,-.15,1,0,0);c.font='900 '+z+'px Arial,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillStyle=k;c.fillText(t,0,0);c.restore()};
 let seed=s*97+3;const R=()=>((seed=(seed*16807)%2147483647)/2147483647);
 c.save();c.beginPath();c.arc(0,0,826,0,TAU);c.clip();
 if(s===6){
  if(!g){rep(24,i=>poly([[0,0],[-112,-840],[112,-840]],i%2?'#35206e':'#2a1a58'));for(let i=0;i<70;i++){const a=R()*TAU,r=300+R()*500;poly([0,1,2,3,4,5,6,7,8,9].map(k=>[r*cos(a)+(k%2?9:22)*sin(k*TAU/10),r*sin(a)+(k%2?9:22)*cos(k*TAU/10)]),'#6a48c0')}}
  for(let i=0;i<3;i++){const a=i*TAU/3+.52,x=5.4*U*cos(a),y=5.4*U*sin(a);if(!g){disc(x,y,196,'#150a30');disc(x,y,172,'#e8ecff');disc(x,y,140,['#ff2b6e','#1fb6ff','#ffb81f'][i]);disc(x,y,70,'#fff')}ring(x,y,184,13,g?S:'#b89a20');ring(x,y,106,10,g?L:'#b03aa8');if(g)disc(x,y,42,S);if(!g)word(['100','500','1000'][i],x,y,58,'#1a0a3a',-a*0)}
  rep(3,()=>{for(let k=0;k<7;k++)poly([[-34,-330-k*62],[0,-372-k*62],[34,-330-k*62],[0,-346-k*62]],g?(k%2?S:L):'#8a3ac0')},PI/3+.52-PI/6);
  ring(0,0,760,16,g?L:'#8a2a92');rep(48,i=>disc(0,-796,11,g?(i%2?L:S):'#f0e8ff'));
 }else if(s===7){
  for(let i=0;i<4;i++){const r=(i+1)*2.85*U;if(!g){ring(0,0,r-110,214,i%2?'#2b3c5c':'#1e2c48');rep(12+i*12,()=>rect(-5,-r+14,10,180,'#0c1424'))}ring(0,0,r-8,17,g?[L,S,L,S][i]:'#5a7ab0')}
  rep(6,()=>{for(const q of[-1,1])poly([[q*8,-230],[q*40,-370],[q*6,-380],[q*50,-560],[q*12,-570],[q*58,-780],[q*30,-780],[-q*8,-590],[q*22,-580],[-q*10,-400],[q*20,-392]],g?'#a8e4ff':'#4a6a9a')});
  rep(36,i=>{if(!g)rect(-16,-650,32,44,'#8aa0c4');else if(i%3===0)rect(-10,-640,20,24,S)});
 }else if(s===8){
  if(!g){for(let x=-13;x<=13;x++){rect(x*64-31,-840,62,1680,['#5a4128','#4c3722','#644a2e','#523c26'][(x+52)%4]);for(let k=0;k<7;k++){const y=-820+((k*260+x*97)%1680);rect(x*64-31,y,62,5,'#1e140c');disc(x*64-20,y+14,5,'#a8895a');disc(x*64+20,y+14,5,'#a8895a')}for(let k=0;k<16;k++)rect(x*64-28+R()*54,-800+R()*1500,2,60+R()*160,'#2e20147a')}
   disc(0,0,420,'#0e2a30');disc(0,0,400,'#163c42')}
  ring(0,0,410,16,g?L:'#c8a050');rep(8,i=>{poly([[0,-392],[38,-190],[0,-160],[-38,-190]],g?(i%2?L:'#000'):(i%2?'#2fa890':'#d8b060'))});
  rep(16,()=>ring(0,-700,34,9,g?'#1f8f78':'#c8a050'));ring(0,0,640,9,g?S:'#8a5a34');ring(0,0,795,20,g?'#1b9c80':'#b08a48');
 }else if(s===9){
  if(!g){for(let y=-13;y<=13;y++){rect(-410,y*64-30,820,58,y%2?'#3a3632':'#454039');for(let k=-6;k<=6;k++)disc(k*62,y*64,5,'#8a8278')}}
  for(const q of[-1,1]){const x=q>0?420:-850;if(!g){rect(x,-850,430,1700,'#5c3a20');for(let k=-9;k<10;k++)poly([[x,k*96],[x+430,k*96-210],[x+430,k*96-162],[x,k*96+48]],k%2?'#e89a1c':'#1c1814')}rect(q*414-9,-850,18,1700,g?S:'#c8401c');for(let k=-5;k<=5;k++)rect(q*470-8,k*140-40,16,80,g?L:'#ffc46a')}
  for(let k=-5;k<=5;k++)for(const q of[-1,1])poly([[q*330,k*150-50],[q*250,k*150],[q*330,k*150+50],[q*300,k*150]],g?L:'#b8772a');
  if(!g)word('CRUSH ZONE',0,-470,92,'#c8c0b4');if(!g)word('CRUSH ZONE',0,470,92,'#c8c0b4',PI);
 }else if(s===10){
  const q=[.0,2.2,4.55,6.95,9.45];for(let i=4;i>0;i--){const d=q[i]*U;if(!g){rect(-d,-d,2*d,2*d,['','#d8b04a','#a8823a','#c09a48','#8f7036'][i]);for(let k=0;k<i*9;k++){const a=-d+(k+.5)*2*d/(i*9);for(const z of[-1,1]){rect(a-22,z*(d-36)-18,44,36,'#6a5026');rect(a-12,z*(d-36)-8,24,16,'#e0bc60');rect(z*(d-36)-18,a-22,36,44,'#6a5026')}}}c.strokeStyle=g?(i%2?L:S):'#f0d080';c.lineWidth=g?11:15;c.strokeRect(-d+5,-d+5,2*d-10,2*d-10)}
  rep(4,()=>{if(!g){rect(-76,-735,152,560,'#b8924a');for(let k=0;k<13;k++)rect(-76,-730+k*44,152,9,'#5a4420')}for(const z of[-1,1])rect(z*82-5,-735,10,560,g?S:'#48b8a0')});
  rep(12,()=>poly([[-20,-262],[0,-310],[20,-262]],g?L:'#f8e090'));
 }else if(s===11){
  if(!g)for(let i=0;i<260;i++){const a=R()*TAU,r=Math.sqrt(R())*850,x=r*cos(a),y=r*sin(a),z=50+R()*90,t=R()*TAU;poly([0,1,2,3,4].map(k=>[x+z*cos(t+k*1.25),y+z*.8*sin(t+k*1.25)]),['#2f3f8e','#3a4aa8','#28357a','#4a50b8','#353f98'][i%5]);}
  for(let i=0;i<34;i++){let a=R()*TAU,x=90*cos(a),y=90*sin(a);c.beginPath();c.moveTo(x,y);for(let k=0;k<11;k++){a+=(R()-.5)*.8;x+=75*cos(a);y+=75*sin(a);c.lineTo(x,y)}c.strokeStyle=g?(i%2?L:S):'#6a88e8';c.lineWidth=g?5:8;c.stroke()}
  [[5.6,1.4],[-1.2,6],[-6,-.6],[.6,-5.9],[0,0]].forEach(([x,y],i)=>{const h=(r,k,w)=>poly([0,1,2,3,4,5].map(j=>[x*U+r*cos(j*TAU/6),y*U+r*sin(j*TAU/6)]),k,w);if(!g){h(200,'#1a2260');h(168,i%2?'#c060e0':'#50b8f0');h(104,i%2?'#f0a8ff':'#b0f0ff')}h(184,g?(i%2?S:L):'#90c8ff',13);h(64,g?(i%2?S:L):'#fff')});
 }else if(s===12){
  if(!g)rep(16,i=>poly([[0,0],[-166,-850],[166,-850]],i%2?'#d83850':'#f2e6d0'));
  rep(16,()=>rect(-5,-826,10,600,g?S:'#e8b83a'));rep(8,i=>{if(!g){disc(0,-560,86,'#2a1040');disc(0,-560,70,['#2fa8ff','#ffe85a'][i%2])}ring(0,-560,80,11,g?[L,S,'#2fa8ff','#7dff8a'][i%4]:'#fff');poly([0,1,2,3,4,5,6,7,8,9].map(k=>[(k%2?20:46)*sin(k*TAU/10),-560+(k%2?20:46)*cos(k*TAU/10)]),g?'#ffffff':'#ff4f6a')},PI/16);
  ring(0,0,790,26,g?'#000':'#e8b83a');rep(64,i=>disc(0,-790,9,g?(i%2?L:S):'#fff'));ring(0,0,300,18,g?L:'#e8b83a');
 }else if(s===13){
  if(!g){for(let i=0;i<420;i++){const a=R()*TAU,r=Math.sqrt(R())*840,z=8+R()**3*110,x=r*cos(a),y=r*sin(a);disc(x+z*.12,y+z*.12,z,'#a2a8b638');disc(x,y,z*.9,'#4c525e66')}for(let i=0;i<90;i++){const a=R()*TAU,r=120+R()*660;for(const q of[-1,1])rect(r*cos(a)+q*14,r*sin(a),16,26,'#3c424e')}}
  rep(4,()=>{rect(-9,-800,18,340,g?S:'#e08a48');if(!g)word('HC-LUNAR',0,-640,48,'#2c3038',PI/2)});ring(0,0,452,15,g?L:'#d8e0ee');rep(24,i=>rect(-16,-470,32,14,g?(i%2?S:'#000'):'#e8a058'));ring(0,0,780,11,g?S:'#c87a3c');
 }else{
  if(!g){rep(36,i=>poly([[0,-250],[-78,-850],[78,-850]],i%2?'#2c2430':'#1c161f'));for(let i=0;i<60;i++){const a=R()*TAU,r=280+R()*520;c.save();c.rotate(a);rect(-3,-r-50,6,90+R()*80,'#0a0609');c.restore()}}
  rep(12,i=>{const w=i%2?34:60,t=i%2?-560:-800;poly([[-w,-268],[0,t],[w,-268]],g?(i%2?S:L):'#8a2420');if(!g)poly([[-w*.55,-280],[0,t+70],[w*.55,-280]],'#120a0e')});
  ring(0,0,256,24,g?S:'#c84a24');ring(0,0,690,10,g?L:'#702020');rep(24,i=>poly([[-15,-740],[0,-786],[15,-740]],g?(i%2?L:S):'#a8442c'));
 }
 c.restore()
};
// Scenery. `q` carries the venue's batching helpers.
host.worldScenery=function(s,q){
 const {at,bar,can,cone,ring,bloom,group,clocks,rand,light,rim,paint,iron,steel,ivory,black,warm,drive,bolt}=q,N=(n,f)=>{for(let i=0;i<n;i++)f(i,TAU*(i+.5)/n)};
 const spire=(a,r,x,y,w,h,col,root,tilt=0)=>{const k=at(a,r,cone);k(x,y+h/2,0,w,h,w,col,false,tilt,root)};
 if(s===6){
  N(10,(i,a)=>{const b=at(a,39,bar),c=at(a,39,can),h=12+(i%3)*3,col=['#ff2b8e','#1fb6ff','#ffb81f','#7a3dff','#26d07c'][i%5];
   b(0,h/2-4,0,8.6,h+8,6,col);b(0,h/2-4,-.2,7.6,h+8.4,6.2,black);b(0,h*.62,-3.2,6.4,h*.36,.3,i%2?light:'#35e8ff',true);b(0,h*.62,-3.4,4.6,h*.2,.2,black);b(0,h*.62,-3.5,2.6,h*.07,.2,rim,true);b(0,h*.34,-4.3,7.4,.7,2.8,col,false,0);
   c(-1.6,h*.34+1.1,-4.6,.34,1.6,.34,ivory);c(-1.6,h*.34+2.2,-4.6,.7,.9,.7,'#ff2b3e');for(let k=0;k<3;k++)c(.4+k*1.1,h*.34+.6,-4.5,.42,.4,.42,[rim,light,'#35e8ff'][k],true);
   b(0,h+1.2,-.6,9.4,2.6,6,col);b(0,h+1.2,-3.75,8,1.7,.24,ivory,true);for(let k=-4;k<=4;k++)c(k*1.05,h+2.9,-2.6,.34,.5,.34,k%2?rim:light,true);bloom(a,35,h+1,light)});
  // Two colossal flippers keep batting, and a chrome ball runs the rail.
  N(6,(i,a)=>{const g=group(a,23.5,1.4);can(0,0,0,1.5,1.4,1.5,rim,0,0,false,g);for(let k=0;k<8;k++)bar(1+k*.95,0,0,1.1,1-k*.05,2.1-k*.17,k%2?ivory:'#ff2b6e',0,0,false,g);bar(4.2,.58,0,6.4,.14,.34,light,0,0,true,g);clocks.push(t=>g.rotation.y=-a+(i%2?1:-1)*(.3+.75*max(0,sin(t*3.1+i*1.3))**6))});
  const ball=group(0,0,0);N(4,(i,a)=>{const k=at(a,29,can);for(let j=0;j<7;j++){const z=(j-3)/3.4,r=2.3*Math.sqrt(1-z*z);k(0,1.6+z*2.3,0,r,.72,r,j%2?'#dfe8ff':'#aab8dd',false,0,ball)}});clocks.push(t=>ball.rotation.y=t*.8);
  ring(29,-1.5,.5,4.4,48,'#3a1e78');ring(31.3,-.6,1.5,.3,48,light,true);
 }else if(s===7){
  N(8,(i,a)=>{const c=at(a,31,can),b=at(a,31,bar),h=17+(i%2)*4;c(0,-2,0,4.2,6,4.2,black);for(let k=0;k<11;k++){const w=2.7-.1*k;c(0,k*h/12+1.4,0,w,.55,w,k%2?paint:'#c87a42');c(0,k*h/12+2,0,w*.62,.7,w*.62,steel)}c(0,h+1.2,0,1,2.6,1,steel);for(let k=-2;k<=2;k++){const w=3.2*cos(k*.55);c(0,h+3+k*.62,0,w,.62,w,ivory)}c(0,h+3,0,3.35,.3,3.35,light,true);bloom(a,31,h+3,light);bloom(a,31,h+4,ivory);
   for(const d of[-1,1]){b(d*5,2,1,1.2,14,1.2,iron);b(d*5,7,-.4,.5,8,.2,rim,true)}});
  N(24,(i,a)=>{const b=at(a,46,bar),h=14+rand()*16;b(0,h/2-5,0,7,h+10,5,i%2?'#1a2744':'#22345a');for(let k=0;k<5;k++)b(0,k*3.1,-2.7,5,.4,.2,k%2?light:rim,true)});
  const halo=group(0,0,0);for(const [r,y]of[[24,15],[27,18]])N(20,(i,a)=>{const b=at(a,r,bar);b(0,y,0,6.2,.8,.8,i%2?steel:paint,false,0,halo);if(i%2)b(0,y-.5,0,4,.2,.3,light,true,0,halo)});clocks.push(t=>halo.rotation.y=t*.3);
 }else if(s===8){
  // Tentacles built from hundreds of bricks curl over the rail.
  N(9,(i,a)=>{let parent=group(a,25,-7);parent.rotation.y=-a;const S=i%3?1:1.35;for(let k=0;k<14;k++){const g=q.sub(parent,0,k?1.75*S:0,0),r=(2.15-k*.137)*S;can(0,.85*S,0,r,1.9*S,r,k%2?'#1c6a72':'#23838a',0,0,false,g);can(0,.1,0,r*1.06,.3,r*1.06,'#0f4650',0,0,false,g);for(const d of[-1,1])can(d*r*.45,.9*S,-r*.86,r*.3,.3,r*.3,d>0?light:'#ff9a6a',0,0,d>0,g,PI/2);const kk=k;clocks.push(t=>{g.rotation.x=-.05-.028*kk+.085*sin(t*1.25-kk*.42+i*1.7)-.05*kk*.16*drive.surge;g.rotation.z=.075*sin(t*.9-kk*.36+i*2.3)});parent=g}});
  N(3,(i,a)=>{const g=group(a+.3,47,-2);g.rotation.y=-a-.3+.7;bar(0,0,0,26,7,8,'#5a3c22',0,0,false,g);bar(0,3.7,0,27,.7,8.8,'#c89a50',0,0,false,g);bar(-12,5.5,0,5,5,8,'#6a4828',0,0,false,g);for(let k=-4;k<5;k++)bar(k*2.6,.6,-4.1,1.2,1.2,.3,warm,0,0,true,g);for(const x of[-6,3,10]){can(x,13,0,.5,22,.5,'#7a5430',0,0,false,g);for(let j=0;j<3;j++)bar(x,8+j*5.4,0,.5,4.4,11-j*2.4,j%2?'#c8402c':ivory,0,0,false,g)}clocks.push(t=>{g.position.y=-2+.9*sin(t*.8+i*2);g.rotation.z=.07*sin(t*.7+i)})});
  N(12,(i,a)=>{const c=at(a,15.3,can);c(0,.5,0,.7,3.4,.7,'#6a4a2a');c(0,2.3,0,.9,.4,.9,'#c89a50');if(i%2){c(0,3.1,0,.5,1.1,.5,warm,true);bloom(a,15.3,3.1,warm)}});
 }else if(s===9){
  N(26,(i,a)=>{const g=group(a,26+rand()*9,-1+rand()*2);g.rotation.y=-a+rand()*2;g.rotation.z=(rand()-.5)*.7;const col=['#c8401c','#2f78b8','#d8a01c','#4a8a4a','#8a8a92','#a83a6a'][i%6];for(let k=0;k<3;k++){bar(0,k*2.1-2,0,6.4,1.3,2.9,[col,'#5a4a3a','#7a3a20'][k%3],k*.5,0,false,g);bar(.2,k*2.1-1.1,0,3.4,1,2.5,'#1c2430',k*.5,0,false,g);for(const x of[-2,2])can(x,k*2.1-2.5,-1.45,.72,.4,.72,'#14120f',k*.5,0,false,g,PI/2)}});
  // Magnet cranes swing wrecks and giant shredders chew behind the rail.
  N(5,(i,a)=>{const g=group(a,35,0),h=19;for(let k=0;k<8;k++){bar(0,k*2.7-3,0,2.8-k*.1,.4,2.8-k*.1,'#e0981c',0,0,false,g);for(const x of[-1,1])for(const z of[-1,1])bar(x*1.25,k*2.7-1.6,z*1.25,.35,2.8,.35,'#b8741a',0,0,false,g)}const arm=q.sub(g,0,h,0);bar(0,0,-7,1.5,1.5,22,'#e0981c',0,0,false,arm);bar(0,0,6,3.2,3,4,iron,0,0,false,arm);const rope=q.sub(arm,0,0,-16);bar(0,-5,0,.24,10,.24,black,0,0,false,rope);can(0,-10.6,0,2.2,1.1,2.2,'#c8281c',0,0,false,rope);bar(0,-12.4,0,5.2,2,2.6,['#2f78b8','#c8401c','#d8a01c'][i%3],0,0,false,rope);bar(0,-11.4,0,2.8,1,2.4,'#1c2430',0,0,false,rope);clocks.push(t=>{arm.rotation.y=.6*sin(t*.5+i*2);rope.rotation.x=.22*sin(t*1.5+i);rope.rotation.z=.26*cos(t*1.3+i)});bloom(a,35,h+1.4,rim)});
  N(4,(i,a)=>{const g=group(a+.4,24,-3.4);g.rotation.y=-a-.4;const r=q.sub(g,0,0,0);can(0,0,0,1.5,15,1.5,iron,0,PI/2,false,r);for(let k=0;k<30;k++){const f=k*.9;bar((k-15)*.48,sin(f)*2,cos(f)*2,.4,1.7,1.1,k%2?steel:'#e0981c',0,0,false,r,-f)}clocks.push(t=>r.rotation.x=(i%2?1:-1)*t*2.4)});
 }else if(s===10){
  N(8,(i,a)=>{const b=at(a,31,bar),c=at(a,31,can),h=i%2?15:20;for(let k=0;k<7;k++){const w=9.6-k*1.05;b(0,k*h/8-1,0,w,h/8+.1,w*.82,k%2?'#a8823a':'#8a6a30');b(0,k*h/8+h/16-.8,-w*.42,w*.9,.25,.2,k%2?light:rim,k%3===0)}
   // Great stone faces with lit eyes.
   b(0,h*.44,-4.6,5,6.6,2.2,'#c09a4a');b(0,h*.44+3.5,-4.9,6.2,1.3,2.6,'#d8b45a');for(const d of[-1,1]){b(d*1.25,h*.44+1.2,-5.8,1.2,.7,.3,rim,true);c(d*3.2,h*.44,-4.7,.9,1.8,.9,light,false)}b(0,h*.44-.2,-5.9,.9,2.2,.8,'#a8823a');b(0,h*.44-2.1,-5.8,2.8,.9,.4,black);bloom(a,26,h*.44+1.2,rim);
   c(0,h+.6,0,1.9,1.2,1.9,'#e0b848');c(0,h+1.9,0,1.3,1.6,1.3,'#ff8a1c',true);bloom(a,31,h+2.4,'#ffb030')});
  N(22,(i,a)=>{const c=at(a,24+rand()*3,can),h=6+rand()*7;c(0,h/2-5,0,.42,h+5,.42,'#7a5428');for(let k=0;k<6;k++)at(a,25.5,bar)(1.5*cos(k*1.05),h-2.6,1.5*sin(k*1.05),2.9,.3,1,k%2?'#4aa83a':'#2c7f34',false,.3*cos(k*1.05))});
  N(12,(i,a)=>{const g=q.group(a,16.6,0);can(0,1,0,.95,6,.95,i%2?'#c8a050':'#a88440',0,0,false,g);can(0,4.3,0,1.35,.5,1.35,light,0,0,false,g);if(i%2){can(0,5,0,.8,.9,.8,'#ff9a2c',0,0,true,g);bloom(a,16.6,5.2,'#ffb030')}});
 }else if(s===11){
  N(44,(i,a)=>{const r=21+rand()*24,h=6+rand()*19,w=1.2+rand()*1.9,col=['#3aa8f0','#8a5af8','#e058d0','#58e0f0'][i%4],g=group(a,r,-5);g.rotation.set((rand()-.5)*.6,-a+rand(),(rand()-.5)*.6);can(0,h*.35,0,w,h*.7,w,col,0,0,i%5===0,g);cone(0,h*.7+w*1.2,0,w,w*2.4,w,i%5===0?ivory:col,0,0,i%5===0,g);for(let k=0;k<3;k++){const f=k*2.1+i;can(w*1.1*cos(f),h*.14,w*1.1*sin(f),w*.45,h*.34,w*.45,col,0,.2*cos(f),false,g)}if(i%4===0)bloom(a,r,h*.5,col)});
  const sky=group(0,0,0);N(26,(i,a)=>{const g=q.sub(sky,(19+rand()*17)*sin(a),9+rand()*13,-(19+rand()*17)*cos(a)),w=.6+rand()*1.1,col=i%2?light:rim;cone(0,w*1.5,0,w,w*3,w,col,0,0,i%3===0,g);cone(0,-w*1.5,0,w,w*3,w,col,0,PI,i%3===0,g);const v=.4+rand();clocks.push(t=>{g.rotation.y=t*v;g.position.y+=.012*sin(t*v*1.7+i)})});clocks.push(t=>sky.rotation.y=-t*.1);
 }else if(s===12){
  N(4,(i,a)=>{const g=group(a+.2,39,11);g.rotation.y=-a-.2;const w=q.sub(g,0,0,0),R=11.5;for(const x of[-1,1]){bar(x*4,-8,1.8,1,19,1,ivory,0,x*.42,false,g)}for(let k=0;k<16;k++){const f=k*TAU/16;bar(-R*sin(f),R*cos(f),0,4.7,.7,.7,k%2?'#ff4f6a':rim,0,f,false,w);bar(-R*.5*sin(f),R*.5*cos(f),0,.3,R,.3,k%2?light:'#2fa8ff',0,f,true,w);bar(-R*1.1*sin(f),R*1.1*cos(f),-.4,2.2,2,2,['#ffe85a','#2fa8ff','#ff4f6a','#7dff8a'][k%4],0,f,false,w)}can(0,0,0,1.5,1.4,1.5,rim,0,0,true,w,PI/2);clocks.push(t=>w.rotation.z=(i%2?1:-1)*(t*.5+drive.v*.8));bloom(a+.2,38,11,light)});
  N(10,(i,a)=>{const b=at(a,25,bar),c=at(a,25,can);for(let k=0;k<7;k++)b((k-3)*1.05,.2,0,1.05,6.5,5,k%2?'#e0344e':ivory);for(let k=0;k<5;k++)c(0,4+k*.85,0,4.4-k*.95,.85,4.4-k*.95,k%2?ivory:'#e0344e');c(0,8.6,0,.14,1.7,.14,steel);b(.8,9.2,0,1.5,.8,.1,['#2fa8ff','#ffe85a'][i%2],true);for(let k=-3;k<=3;k++)c(k*1.05,3.2,-2.7,.26,.3,.26,k%2?light:rim,true)});
  // A roller coaster train screams round the rail.
  const Y=f=>5.5+3.2*sin(f*3)+1.6*sin(f*5+1);N(72,(i,a)=>{const b=at(a,31.5,bar);for(const z of[-.8,.8])b(0,Y(a),z,2.9,.26,.26,ivory,false,(Y(a+.05)-Y(a-.05))/-3.15*.9);if(i%2)b(0,Y(a)/2-3,0,.3,Y(a)+6,.3,i%4===1?'#ff4f6a':'#2fa8ff')});
  for(let k=0;k<8;k++){const g=group(0,0,0);bar(0,.9,0,2.1,1.2,2,k?['#ffe85a','#2fa8ff','#ff4f6a'][k%3]:ivory,0,0,false,g);bar(0,1.7,.2,1.3,.7,1.5,black,0,0,false,g);if(!k)bar(1.1,1,0,.2,.6,1.5,warm,0,0,true,g);clocks.push(t=>{const f=t*.62+drive.v*.3-k*.082;g.position.set(31.5*sin(f),Y(f),-31.5*cos(f));g.rotation.set(0,-f,Math.atan((Y(f+.03)-Y(f-.03))/1.9),'YXZ')})}
 }else if(s===13){
  N(30,(i,a)=>{const r=20+rand()*26,g=group(a,r,-3),w=2+rand()*4;g.rotation.set(rand(),rand()*3,rand());for(let k=0;k<4;k++)bar((rand()-.5)*w,(rand()-.5)*w,(rand()-.5)*w,w*(.6+rand()*.6),w*(.5+rand()*.5),w*(.6+rand()*.5),['#8d93a0','#6c727e','#a4aab6','#5a606c'][k],rand(),rand(),false,g)});
  N(5,(i,a)=>{const c=at(a,35,can),b=at(a,35,bar);if(i%2){for(let k=0;k<7;k++){const w=6.4*cos(k*.21);c(0,k*.95-2,0,w,.95,w,k%2?'#c8d2e4':'#9aa6bc')}c(0,1.4,0,6.35,.4,6.35,'#58c8ff',true);c(0,5.4,0,.3,5,.3,steel);c(0,8.2,0,.5,.6,.5,rim,true)}else{for(let k=0;k<9;k++)c(0,k*2.1-2,0,2.3-k*.03,2.1,2.3-k*.03,k%4===3?'#ff8a3c':ivory);at(a,35,cone)(0,20,0,2.2,6,2.2,'#ff8a3c');for(const d of[-1,1])b(d*2.8,0,0,2.4,5,.5,'#ff8a3c',false,d*.35);b(0,11,-2.1,1.5,1.9,.4,'#58c8ff',true);b(6,7,0,1.2,20,1.2,iron);for(let k=0;k<4;k++)b(4.2,k*4.5,0,3.4,.4,.5,steel);bloom(a,35,23,rim)}});
  // Slow meteors tumble past overhead.
  for(let i=0;i<9;i++){const g=group(0,0,0),w=.8+rand()*1.7;for(let k=0;k<3;k++)bar((rand()-.5)*w,(rand()-.5)*w,0,w*1.3,w,w*1.1,k?'#7a7068':'#4c4640',k,k,false,g);bar(0,0,w*.7,w*.5,w*.5,.3,'#ff8a3c',0,.7,true,g);const o=rand()*9,v=.05+rand()*.06,r=22+rand()*14;clocks.push(t=>{const f=o+t*v*TAU;g.position.set(r*sin(f),15+8*sin(f*1.7+i),-r*cos(f));g.rotation.set(t*v*9,t*v*6,0)})}
 }else{
  N(12,(i,a)=>{const g=group(a,27,-4);g.rotation.y=-a;const h=i%2?19:28;for(let k=0;k<5;k++){const w=(3.1-k*.52);bar(0,k*h/5+h/10,(k*k)*-.28,w*1.5,h/5+.3,w,k%2?'#2c1a20':'#1c1116',0,0,false,g,.11*k);bar(0,k*h/5+h/10,(k*k)*-.28-w*.56,.45,h/5-.5,.2,k%2?rim:light,0,0,true,g,.11*k)}cone(0,h+2,-5.4,.9,5,.9,light,0,0,true,g,.7);bloom(a,27,h*.5,light)});
  // The black sun: counter-rotating rings of burning brick.
  for(const [R,n,v,tx]of[[34,30,.22,.35],[38.5,36,-.16,-.28],[43,40,.11,.16]]){const g=group(0,0,15);g.rotation.x=tx;N(n,(i,a)=>{const b=at(a,R,bar);b(0,0,0,4.6,1.5,1.5,i%3?'#2c161c':'#5c1a20',false,0,g);if(i%2)b(0,.2,-.8,3,.5,.2,i%4===1?rim:light,true,0,g);if(i%5===0)at(a,R,cone)(0,2.4,0,.8,3.8,.8,'#7c2420',false,0,g)});clocks.push(t=>{g.rotation.y=t*v+drive.v*v;g.position.y=15+1.1*sin(t*.6+R)})}
  N(40,(i,a)=>{const g=group(a,17.5+rand()*6,-2-rand()*4),w=1+rand()*2;bar(0,0,0,w,w*.7,w,i%3?'#2a181d':'#4a1a1c',rand()*3,rand(),false,g);if(i%3===0)bar(0,w*.36,0,w*.5,.1,w*.5,light,0,0,true,g);const y=g.position.y,v=.5+rand();clocks.push(t=>{g.position.y=y+.9*sin(t*v+i)+3*drive.surge;g.rotation.y=t*v*.3})})
 }
};
})(window);
