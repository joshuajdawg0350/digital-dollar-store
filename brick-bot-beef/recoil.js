/* Deck hardware lives in local track coordinates. Only freed parts travel
   independently in world space. The same projected artwork serves both renderers. */
(function(host){
'use strict';
const {sin,cos,abs,min,max,exp,sqrt,PI,round,floor}=Math,TAU=2*PI;
const clamp=(x,l=0,h=1)=>min(h,max(l,x)),edge=8.65,pitch=edge/18;
const schemes=[
 ['#29deff','#ff2197','#efffff',0x105fdc,0x139fe5],
 ['#ff5407','#ffa412','#fff49e',0xeb7504,0xffb718],
 ['#13ffdd','#7c81ff','#dcffff',0x1971ec,0xbadffd],
 ['#04c9cf','#5afcff','#f1ffff',0x16735a,0xfbba37],
 ['#71d5ff','#a0c9ff','#fffaff',0xe82028,0xfff7ec]
];
function rng(seed) {
 return ()=>((seed=(Math.imul(seed,1664525)+1013904223)|0)>>>0)/4294967296
}
const sprites=new Map();
function halo(c,pos,r,col,amount,aspect=1){
 if(amount<.006||r<.14)return;
 let tex=sprites.get(col);
 if(!tex){
   tex=document.createElement('canvas');tex.width=tex.height=96;
   const m=tex.getContext('2d'),g=m.createRadialGradient(48,48,0,48,48,48);
   g.addColorStop(0,col);g.addColorStop(.24,col+'bf');g.addColorStop(.68,col+'2c');g.addColorStop(1,col+'00');
   m.fillStyle=g;m.fillRect(0,0,96,96);sprites.set(col,tex)
 }
 c.globalAlpha=clamp(amount);c.drawImage(tex,pos[0]-r,pos[1]-r*aspect,r*2,2*r*aspect)
}
function stroke(c,color,w,a){
 if(a<.009)return;
 c.globalAlpha=clamp(a);c.lineWidth=max(.57,w);c.strokeStyle=color;c.stroke()
}
function line(c,A,B){c.beginPath();c.moveTo(...A);c.lineTo(...B)}
function projected(s,terrain){
 const k=terrain.scale||1;
 const height=x=>terrain.localHeight(x);
 const pt=(x,y,z)=>s.project(x*k,y*k,z*k);
 const deck=(x,z,dy=0)=>pt(x,height(x)+dy,z);
 return {height,pt,deck,u:s.unit*k}
}
// Each crack follows adjacent tiles across the top then folds down the vertical edge.
function scar(s,p,random){
 const r=.56+1.57*p.f,paths=[];
 for(let i=-1;i<=1;i++){
   const start=p.x+.21*i,end=clamp(start+(i+random()-.5)*r*.79,-8.57,8.57);
   const path=[];
   for(let j=0;j<=10;j++){
     const h=j/10;
     path.push([clamp(start+(end-start)*h+(random()-.5)*.25,-8.6,8.6),1.58*h,0])
   }
   let v=path.at(-1)[0];
   const depth=min(1,.18+p.f*(.35+random()*.6));
   for(let j=1;j<=6;j++){
     v=clamp(v+(random()-.5)*.22,-8.6,8.6);path.push([v,1.581,-depth*j/6])
   }
   paths.push(path);
   const branch=[path[11]];
   for(let j=1;j<6;j++)branch.push([clamp(path[11][0]+j*.117*(i||1),-8.6,8.6),1.582,-depth*(.19+.058*j+random()*.21)]);
   paths.push(branch)
 }
 for(let i=0;i<8;i++){
   const angle=i*TAU/8+random()*.45,span=r*(.45+.48*random()),path=[];
   for(let j=0;j<=7;j++){
     const d=span*j/7;
     path.push([clamp(p.x+cos(angle)*d+(random()-.5)*.19,-8.6,8.6),clamp(sin(angle)*d,-1.58,1.58),.008])
   }
   paths.push(path)
 }
 s.dents=s.dents.filter(a=>abs(a.x-p.x)>.46);
 s.dents.push({paths,x:p.x,f:p.f,born:s.time,seed:p.seed});
 if(s.dents.length>11)s.dents.shift()
}
host.deckImpact=function(s,fight,b,info){
 if(s.inMenu||!s.waves)return;
 const deck=fight.terrain,k=deck.scale||1,x=clamp(info.x/k,-edge,edge);
 const f=info.force,kind=info.kind,dir=info.dir;
 const seed=++s.impactNo*73613+round((x+9)*2121),rand=rng(seed);
 const p={seed,x,f,kind,dir,t:0,time:deck.time,age:0,contact:info.contact,loose:[]};
 s.waves.push(p);if(s.waves.length>10)s.waves.shift();
 if(!info.contact)return;
 if(f>=.55&&['grab','slam','finish','burst'].includes(kind))scar(s,p,rand);
 // Pry the molded caps off at their true stud locations. A stripped hole
 // cannot eject again, even if the platform moves or the arena contracts.
 if(f>.29){
   const middle=clamp(floor((x+edge)/pitch),0,35);
   const amount=Math.min(10,round(f*6.4));
   for(let j=0;j<amount;j++){
     let n=middle+Math.ceil(j/2)*(j%2?dir:-dir);
     if(n<0||n>=36)continue;
     let key=n*2+(j%3===1?0:1);
     if(s.sockets.has(key))key^=1;
     if(s.sockets.has(key))continue;
     s.sockets.add(key);
     let cx=(n+.5)*pitch-edge;
     p.loose.push({x:cx,z:key%2?1.31:-1.31,start:abs(cx-x)/13.6});
   }
 }
 // Even a wearing jab vibrates the pile of fragments at the victim's feet.
 for(let a of [...s.parts,...s.ejected]){
   const pos=a.mesh?a.mesh.position:a;
   if(abs(pos.z)>1.7*k||abs(pos.x-info.x)>k*(1+f*2.4)||pos.y>deck.height(pos.x)+.73*k||a.vy>1.4)continue;
   a.vy=max(a.vy,(1.4+f*4.1)*(.65+.53*rand()));a.vx+=Math.sign(pos.x-info.x)*f*2.6;
   a.spin+=(rand()-.5)*13
 }
};
host.deckStep=function(s,fight,dt,reduced){
 if(!s.waves?.length)return;
 const terrain=fight.terrain,k=terrain.scale||1,zone=s.zone;
 let pull=0,tilt=0,x=0,y=0;
 const keep=[];
 for(const p of s.waves){
   p.t+=dt;
   // Use simulation time for propagation, including hit stop, and render time for recoil.
   p.age=max(0,terrain.time-p.time);
   const f=p.f,t=p.t;
   if(t>2.35)continue;
   keep.push(p);
   const after=sin(24*t)*exp(-6.8*t)*f,wide=clamp((f-.28)*1.2)*clamp(t*9)*exp(-2.55*max(0,t-.12));
   if(!reduced){
     pull+=.145*wide;tilt+=.07*wide;
     x+=p.dir*(.22*after+.044*f*sin(97*t)*exp(-8*t));y-=.255*after+.38*wide
   }
   for(const cap of p.loose){
     if(cap.gone||p.age<cap.start)continue;
     cap.gone=true;
     const random=rng((cap.x+12.7)*1e5+p.seed);
     if(s.parts.length>225)break;
     s.parts.push({x:cap.x*k,z:cap.z*k,y:terrain.height(cap.x*k)+.115*k,
       rx:.05,ry:random()*2,rz:0,spin:random()*22-11,
       vx:(cap.x-p.x)*2.1+(random()-.5)*4,vy:(2.4+5*random())*(.42+.65*f),vz:(random()-.61)*2.4,
       size:(.54+.255*random())*k,life:2.3+random()*2,color:schemes[zone][random()>.36?3:4]})
   }
 }
 s.waves=keep;
 return {pull:min(.20,pull),tilt:min(.085,tilt),x:clamp(x,-.3,.3),y:clamp(y,-.55,.26)}
};
// Rear discharge is drawn between the deep background and load-bearing structure.
host.deckSurge=function(s,c,battle){
 if(!s.waves?.length)return;
 const {deck,pt,height,u}=projected(s,battle.terrain);
 const id=s.zone,[heat,second,white]=schemes[id],thin=s.lowFX;
 c.save();c.lineCap='round';c.lineJoin='round';
 for(const p of s.waves){
   const {f,x,t,seed}=p;
   if(!p.contact||t>1.63)continue;
   const rand=rng(seed),strength=clamp(f*1.22)*(thin?.49:1);
   const a=deck(x,-1.8,.45);
   c.globalCompositeOperation='lighter';
   halo(c,a,(2+5*f)*u,heat,strength*exp(-5*t)*.68,.84);
   if(f<.265)continue;
   // Backlit clouds of steam, pulverized ice or grit. The cloud lingers
   // after its core has gone dark, dispersing in two opposite directions.
   const cold=id===3||id===4;
   for(let d of [-1,1]){
     const root=clamp(x+d*(1.05+f*1.62),-8.44,8.44),y=height(root);
     const age=t-.037;
     if(age<0)continue;
     const force=.39+.65*f;
     const fade=clamp(1-age/1.5)*clamp(age*13)*strength;
     c.globalCompositeOperation=cold?'lighter':'source-over';
     for(let n=0;n<(thin?4:12);n++){
       const drift=(.21+rand()*1.25)*age,spread=(rand()-.5)*(.94+age);
       const center=pt(root+d*(drift+spread),y+.03+age*force*(1.3+rand()*3.96),-1.94-rand()*1.37);
       const radius=(.21+.61*rand()+age*.97)*u;
       halo(c,center,radius,cold?(n%2?'#adf3ff':'#ffffff'):id===1?(n%3?'#531d17':'#150d18'):'#1b3056',fade*(cold?.3:.47),1.33)
     }
     c.globalCompositeOperation='lighter';
     const tip=deck(root,-1.76,.18);
     halo(c,tip,u*(1.3+f),heat,fade*1.1,1.21);
     if(id===0||id===2){
       // Electric bridge blowout or an orbital magnetic discharge.
       if(age>.76)continue;
       const gain=clamp((.76-age)*3)*strength;
       for(let j=0;j<3;j++){
         c.beginPath();
         const ph=1.7*j+d*age*9;
         for(let i=0;i<=21;i++){
           const q=i/21,R=force*(.46+.8*q),spin=ph+q*5.23;
           const dx=id===0?d*q*2.13+(rand()-.5)*.64*sin(q*PI):R*sin(spin);
           const dy=id===0?sin(q*PI)*2.6*force+q*(1.35+j*.62)*force+(rand()-.5)*.51*sin(q*PI):q*force*5.27;
           const v=pt(root+dx,y+dy,-2.34+R*cos(spin));
           c.lineTo(...v)
         }
         const color=j===1?second:heat;
         stroke(c,color,u*.21,gain*.14);stroke(c,color,u*.07,gain*.62);stroke(c,white,u*.019,gain)
       }
     }else{
       // Pressurized coolant, furnace blowback, and ice flung from the train.
       const water=id===3,fire=id===1;
       const total=thin?13:46;
       for(let n=0;n<total;n++){
         const tm=age-rand()*.31,v=(.65+rand()*.56)*(7.1+4.07*f),dx=(rand()-.23)*(water?4.64:5.73);
         const sx=(rand()-.5)*.62,z=-1.7-rand()*1.82,r=rand();
         if(tm<=0)continue;
         const dy=tm*(v-13.4*tm);
         if(dy< -1.65)continue;
         const tx=root+sx+d*tm*dx;
         const at=pt(tx,y+dy,z);
         const glow=fire?(r>.73?'#ffde29':'#ff5106'):water?'#64ecff':'#d7f5ff';
         const size=(.012+.059*r)*u,gain=strength*clamp((1.42-age)*2.5);
         if(fire&&n<15)halo(c,at,(.24+.37*r)*u,'#ff4100',gain*.66,1.86);
         line(c,at,pt(tx-d*.033*dx,y+dy-.032*(v-26.8*tm),z));
         stroke(c,glow,size*2.1,gain*.42);stroke(c,fire&&r<.52?second:white,size,gain)
       }
     }
   }
 }
 c.restore()
};
// Surface damage is behind the fighters, attached to the deforming plates.
host.deckScars=function(s,c,battle,reduced){
 if(!s.dents?.length&&!s.waves?.length)return;
 const {deck,pt,height,u}=projected(s,battle.terrain),id=s.zone;
 const [heat,second,white]=schemes[id];
 c.save();c.lineCap='round';c.lineJoin='round';
 for(const scar of s.dents){
   const dt=s.time-scar.born,hot=exp(-1.7*dt)*clamp(dt*27),f=scar.f;
   const spread=clamp(dt*6.85);
   c.globalCompositeOperation='source-over';
   c.beginPath();
   for(let n=0;n<33;n++){
     const a=TAU*n/32;
     c.lineTo(...deck(clamp(scar.x+cos(a)*spread*(.51+f*.64),-edge,edge),sin(a)*spread*1.28,.007))
   }
   c.closePath();c.fillStyle='#090614';c.globalAlpha=.52;c.fill();
   // Glints along a broken edge, shadowed core, then the hot inner fracture.
   c.beginPath();
   for(const path of scar.paths){
     let first=true;
     for(let j=0;j<min(path.length,1+round(spread*path.length));j++){
       let [x,z,y]=path[j];const v=deck(x,z,y);
       if(first)c.moveTo(...v);else c.lineTo(...v);
       first=false
     }
   }
   c.save();c.translate(0,.023*u);stroke(c,'#fffcdf',.048*u,.42);c.restore();
   stroke(c,'#0d0a1a',u*(.034+.031*f),.83);
   c.globalCompositeOperation='lighter';
   stroke(c,heat,u*.14,.31*hot);stroke(c,second,.043*u,.96*hot);
   stroke(c,white,.016*u,.83*hot);
   if(hot>.052)halo(c,deck(scar.x,1.6,-.21),1.9*u,heat,.65*hot,.43)
 }
 for(const p of s.waves||[]){
   const {f,x,seed,t,age}=p;
   if(!p.contact||t>1.62)continue;
   const col=p.kind==='guard'?'#40eaff':heat;
   const strength=(reduced?.48:1)*clamp(.28+f*.84);
   const rand=rng(seed);
   c.globalCompositeOperation='lighter';
   const flare=strength*exp(-5*t),root=deck(x,1.589,-.07);
   halo(c,root,(1.2+f*2.7)*u,col,flare*1.3,.31);
   halo(c,root,(.84+f*1.2)*u,white,flare,.15);
   // The traveling crest lights the forward rail and kicks a trace of grit off its lip.
   for(const dir of [-1,1]){
     const step=max(0,age-.145)*13.6;
     const reach=min(dir<0?x+edge:edge-x,1.7+f*14.2);
     const tip=min(step,reach),gain=clamp((reach-step+1.6)/1.85)*exp(-.78*age)*strength;
     if(gain<.016)continue;
     for(const [z,y] of [[1.583,-.18],[1.586,-.85],[-1.49,.075]]){
       c.beginPath();
       const span=1.2+1.22*f;
       for(let i=0;i<=9;i++){
         const q=max(0,tip-span*(1-i/9));c.lineTo(...deck(x+dir*q,z,y))
       }
       stroke(c,col,.255*u,gain*.18);stroke(c,z<0?second:col,.084*u,gain*.81);stroke(c,white,.027*u,gain)
     }
     const q=x+dir*tip;
     halo(c,deck(q,1.585,-.15),(.67+.55*f)*u,col,gain,.65);
     if(age>.13){
       line(c,deck(q,-1.5,.06),deck(q,1.58,.06));stroke(c,second,.26*u,.43*gain);stroke(c,white,.056*u,.74*gain);
       for(let i=0;i<(reduced?2:6);i++){
         const r=rand(),d=clamp(q-dir*r*.54,-edge,edge);
         const P=deck(d,1.6,.07+r*.46);
         line(c,P,deck(d-.09*dir,1.61,.11));stroke(c,white,.018*u,gain*(1-r))
       }
     }
   }
   // Small incandescent chips tumble past the face of the deck. A rail
   // collision sends the shower inward and leaves the fighters unobscured.
   const count=round((reduced?5:16)*(.6+f));
   for(let j=0;j<count;j++){
     const a=t-rand()*.156,dx=(rand()-.5)*(4+f*5),v=rand()*(3.2+4*f);
     const z=1.62+rand()*.38,r=rand();
     if(a<0||a>.92)continue;
     const y=height(x)+a*(v-13*a),xx=x+a*dx;
     const P=pt(xx,y,z);
     const bright=clamp(1-a/.89)*strength;
     line(c,P,pt(xx-dx*.026,y-.026*(v-26*a),z));
     stroke(c,col,u*(.025+.038*r),bright);stroke(c,white,u*(.009+.016*r),bright);
     if(r>.6)halo(c,P,.158*u,second,.51*bright)
   }
 }
 c.restore()
};

// Backdrop coordinates are fractions of the full location plate. Even on
// camera pans, falling sparks and snow originate at the distant structure.
const anchors=[
 [[.222,.422],[.436,.307],[.761,.254],[.878,.422]],
 [[.228,.241],[.409,.282],[.631,.503],[.862,.492]],
 [[.352,.305],[.551,.538],[.744,.49],[.902,.24]],
 [[.291,.624],[.424,.765],[.661,.488],[.84,.311]],
 [[.201,.471],[.433,.481],[.646,.393],[.845,.297]]
];
host.deckEcho=function(s,c,L,Y,W,H){
 if(!s.waves?.length)return;
 const zone=s.zone,[heat,second,white]=schemes[zone],cold=zone>=3;
 const w=c.canvas.width,h=c.canvas.height;
 c.save();c.lineCap='round';c.globalCompositeOperation='lighter';
 for(const p of s.waves){
   if(p.f<.37||!p.contact||p.t<.185||p.t>1.97)continue;
   const start=.5+.4*p.x/edge;
   for(const [i,loc] of anchors[zone].entries()){
     const rand=rng(p.seed^i*86173),range=abs(start-loc[0]);
     const age=p.t-.185-.53*range;
     if(age<0||age>1.36)continue;
     const cx=L+W*loc[0],cy=Y+H*loc[1];
     if(cx<-.17*W||cx>w+.17*W||cy>h+.18*H)continue;
     const power=clamp((p.f-.29)*1.76)*(1-.72*range)*(s.lowFX?.43:1);
     const gain=power*clamp(age*17)*exp(-3.56*age);
     const tint=zone===0&&i%2===0?second:heat;
     halo(c,[cx,cy],.122*W,tint,gain);
     halo(c,[cx,cy],.114*W,white,gain*.81,.047);
     halo(c,[cx,cy],.024*W,white,gain);
     for(let k=0;k<(s.lowFX?8:cold?29:25);k++){
       const a=age-rand()*.22,side=(rand()-.5),speed=(cold?.118:.204)*side;
       if(a<=0||a>1.06)continue;
       const x=cx+W*(speed*a+side*(cold?.061:.008));
       let v=rand()*.147-.092;
       const y=cy+H*(v*a+(cold?.31:.52)*a*a);
       const alpha=power*clamp(1-a)*(.64+.36*rand());
       if(cold&&k%3===0){
         halo(c,[x,y],(.012+.032*a)*W,white,.41*alpha,1.22)
       }else{
         const len=.017+rand()*.019;
         line(c,[x,y],[x+speed*W*len,y+(v+a*.91)*H*len]);
         stroke(c,tint,.0032*W,alpha*.27);stroke(c,k%2?white:second,.00124*W,alpha)
       }
     }
   }
 }
 c.restore()
};
})(globalThis);
