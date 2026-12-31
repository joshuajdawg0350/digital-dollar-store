// Contact flashes, ballistic metal sparks and projected plasma trails.
(function(){
'use strict';
const {abs,sin,cos,PI,min,max,sqrt,exp}=Math,TAU=2*PI;
const sat=v=>max(0,min(1,v)),wave=x=>sat(x)*sat(1-x)*4,ease=x=>1-(1-sat(x))**3;
function hash(x){x=Math.imul(x^x>>>16,0x7feb352d);x=Math.imul(x^x>>>15,0x846ca68b);return ((x^x>>>16)>>>0)/4294967296}
const fire=['#ff3604','#ff8a0c','#ffdd5a','#fffbd6'],ice=['#0358ff','#069bff','#59fbff','#ecffff'],
  violet=['#6215ff','#8d38ff','#ed76ff','#fff5ff'],jewel=['#00aa91','#00d2d5','#69ffda','#f0fffb'];
const brass=['#ff6200','#ffb113','#ffeb81','#fffde1'],rose=['#991456','#ff3479','#ffa0c4','#fff5fa'];
const signatures={
 comet:[fire,ice],bridge:[ice,brass],hammer:[fire,brass],rebound:[brass,ice],
 orbit:[violet,jewel],wheel:[jewel,violet],geyser:[ice,jewel],whip:[jewel,ice],
 rail:[ice,fire],freight:[rose,brass]
};
const paths=new WeakMap(),lights=new Map();
function sprite(col){
 if(lights.has(col))return lights.get(col);
 const im=document.createElement('canvas');im.width=im.height=128;
 const ctx=im.getContext('2d'),g=ctx.createRadialGradient(64,64,0,64,64,64);
 g.addColorStop(0,col);g.addColorStop(.09,col+'e4');g.addColorStop(.22,col+'a1');
 g.addColorStop(.42,col+'54');g.addColorStop(.67,col+'1a');g.addColorStop(1,col+'00');
 ctx.fillStyle=g;ctx.fillRect(0,0,128,128);lights.set(col,im);return im
}
function popLife(p){return p.block?.42:p.grab?(p.kind==='finish'?1.12:.87):p.pow>1.3?.78:.55}
window.impactFX=function(stage,c,battle,dt,reduced=false){
 const pops=stage.pops, grab=battle.throw, scale=stage.fxScale||1, u=stage.unit*scale,tm=stage.time, HD=!!stage.cinematic;
 // Keep slow motion tied to the stage playback clock.
 let count=0;
 for(let k=0;k<pops.length;++k){const p=pops[k];p.t+=dt;if(p.t<popLife(p))pops[count++]=p}
 pops.length=count;
 if(!(u>0)||!(count||grab))return;
 const w=stage.width,h=stage.height,proj=(x,y,z=0)=>stage.project(x,y,z);
 const base=reduced?.49:1;
 c.save();c.globalCompositeOperation='lighter';c.lineJoin=c.lineCap='round';
 function alpha(a){c.globalAlpha=sat(a)*base}
 function glow(x,y,r,col,a,ry=r){
   if(a<.005||r<.12||ry<.12||x+r<0||x-r>w||y+ry<0||y-ry>h)return;
   alpha(a);c.drawImage(sprite(col),x-r,y-ry,r*2,ry*2)
 }
 function stroke(color,width,a){
   if(width<=.04||a<.005)return;
   c.strokeStyle=color;c.lineWidth=max(.59,width);alpha(a);c.stroke()
 }
 function filament(pal,weight,brightness){
   stroke(pal[0],weight*6.4,.125*brightness);
   stroke(pal[1],weight*2.9,.38*brightness);
   stroke(pal[2],weight*1.48,.66*brightness);
   stroke(pal[3],weight*.63,brightness)
 }
 function flare(x,y,r,tone,strength){
   if(strength<.025||reduced)return;
   glow(x,y,r*1.29,tone[0],strength*.36,.16*r);
   glow(x,y,r*1.63,tone[1],strength*.53,.031*r);
   glow(x,y,r*.74,tone[2],strength*.86,.012*r);
   glow(x,y,r*.24,tone[3],strength,.038*r);
   if(HD){
     const dx=w*.5-x,dy=h*.48-y;
     glow(x+dx*1.6,y+dy*1.6,.108*r,tone[1],strength*.17,.058*r);
     glow(x+dx*1.95,y+dy*1.95,.225*r,ice[1],strength*.105,.158*r)
   }
 }
 // A tapered ribbon in screen space, following a projected 3-D path. Width
 // and brightness are strongest just behind the moving tip.
 function trail(points,thickness,pal,brightness,head=true){
   const N=points.length-1;
   if(N<1||brightness<.017||thickness<.09)return;
   const verts=[];
   for(let n=0;n<=N;n++){
     const l=points[max(0,n-1)],r=points[min(N,n+1)],dx=r[0]-l[0],dy=r[1]-l[1];
     const k=n/N,m=thickness*k*(.70+.32*sin(k*PI))*.5/(sqrt(dx*dx+dy*dy)||1);
     verts.push([-dy*m,dx*m])
   }
   function ribbon(s,col,pow,start){
     c.beginPath();
     for(let i=start;i<=N;i++)c.lineTo(points[i][0]+verts[i][0]*s,points[i][1]+verts[i][1]*s);
     for(let i=N;i>=start;i--)c.lineTo(points[i][0]-verts[i][0]*s,points[i][1]-verts[i][1]*s);
     c.closePath();alpha(pow*brightness);c.fillStyle=col;c.fill()
   }
   ribbon(4.15,pal[0],.12,0);ribbon(2.1,pal[1],.28,0);
   ribbon(1.02,pal[2],.70,1);ribbon(.38,pal[3],.94,max(1,N*.32|0));
   if(head){
     const [x,y]=points[N];glow(x,y,thickness*4.2,pal[1],.63*brightness);
     glow(x,y,thickness*1.57,pal[3],.96*brightness)
   }
 }
 // Evolving arcs keep their branch topology between frames.
 function discharge(x,y,ex,ey,size,seed,pal,a){
   if(a<.018||reduced)return;
   const dx=ex-x,dy=ey-y,len=sqrt(dx*dx+dy*dy)||1;
   c.beginPath();c.moveTo(x,y);
   for(let k=1;k<18;k++){
     const f=(k+.47*hash(seed+k)-.21)/18;
     const wobble=sin(k*3.41+seed+tm*18)*.44+sin(k*1.9+seed*1.32-tm*11)*.42+(hash(seed+43*k)-.5)*.7;
     const offset=wobble*size*wave(f)/len;
     const qx=x+f*dx-dy*offset,qy=y+f*dy+dx*offset;
     c.lineTo(qx,qy);
     if(k===5||k===12){
       const side=(k===5?1:-1)*size/len;
       c.lineTo(qx+dx*.052-dy*side*1.23,qy+dy*.052+dx*side*1.23);
       c.lineTo(qx+dx*.072-dy*side*.94,qy+dy*.072+dx*side*.94);
       c.lineTo(qx+dx*.13-dy*side*2.27,qy+dy*.13+dx*side*2.27);c.moveTo(qx,qy)
     }
   }
   c.lineTo(ex,ey);filament(pal,max(.89,size*.083),a)
 }
 function wavefront(cx,cy,r,lean,pal,fade,phase,rot=0){
   if(fade<.03||r<1)return;
   c.save();c.translate(cx,cy);c.rotate(rot);
   const weight=min(u*.077,max(u*.024,.028*r));
   const N=HD?122:74;
   for(let j=0;j<2;j++){
     c.beginPath();
     for(let i=0;i<=N;i++){
       const t=i/N*TAU;
       const s=r*(1-(j?.139:0)+.024*sin(7*t+phase)+.017*sin(13*t-phase)+.012*cos(23*t+phase*.55));
       c.lineTo(s*cos(t),s*lean*sin(t))
     }
     c.closePath();filament(pal,weight*(j?.52:1),fade*(j?.43:.89))
   }
   c.restore();
 }
 function sparks(p,life,pal,power){
   const impact=p.grab, finish=p.kind==='finish';
   const n=reduced?8:Math.round((p.block?29:finish?123:impact?91:power>1.22?68:44)*(HD?1.36:1));
   const seed=((p.x*911+p.y*53+p.pow*2651)|0)^0x86e31;
   const g=22.5*scale,deck=battle.terrain.height(p.x);
   for(let k=0;k<n;k++){
     const id=seed+k*19,t=p.t-hash(id)*.055;
     const ttl=life*(.32+.65*hash(id+1));
     if(t<=0||t>=ttl)continue;
     const spin=TAU*hash(id+2),thrust=(3.19+hash(id+3)*9.85)*power*scale;
     const vx=thrust*(cos(spin)-(impact?0:p.dir*.26)),vz=(hash(id+4)-.45)*thrust*.69;
     const vy=impact?(1.57+9.42*hash(id+5))*power*scale:thrust*sin(spin)*.71+2.07*scale;
     const lift=(impact?.15:.08)*scale;
     const startY=p.y+lift*(hash(id+6)-.42);
     const bounce=(vy+sqrt(vy*vy+2*g*max(.02,startY-deck-.036)))/g;
     const fall=t-bounce;
     const lead=.7+hash(id+7)*.72;
     function point(q){
       const delta=q-bounce;
       const yy=delta>0?deck+.036+delta*((g*bounce-vy)*.31-.5*g*delta):startY+vy*q-.5*g*q*q;
       const drag=1-exp(-2.27*min(q,bounce)),flight=drag/2.27+max(0,delta)*.18;
       return proj(p.x+vx*flight,max(.035+battle.terrain.height(p.x+vx*flight),yy),.61*scale+vz*flight)
     }
     if(fall>0&&fall>=(g*bounce-vy)*.62/g)continue;
     const [x,y]=point(t),tail=max(0,t-(.024+hash(id+8)*.061)*lead);
     if(x<-u||x>w+u||y<-u||y>h+u)continue;
     const [tx,ty]=point(tail),[mx,my]=point((tail+t)*.5);
     const energy=sat(t*95)*sat((ttl-t)*5.7)*(fall>0?.57:1);
     const radius=max(.58,u*(.005+.017*hash(id+9))*lead*min(power,1.48));
     c.beginPath();c.moveTo(tx,ty);c.quadraticCurveTo(2*mx-.5*(x+tx),2*my-.5*(y+ty),x,y);
     stroke(pal[0],radius*3.48,.21*energy);stroke(pal[1],radius*1.35,.77*energy);
     c.beginPath();c.moveTo(mx,my);c.lineTo(x,y);
     stroke(k%4?pal[2]:pal[3],radius*.66,.91*energy);
     glow(x,y,radius*5.5,pal[1],energy*.65);
     glow(x,y,radius*1.81,pal[3],energy)
   }
 }
 function impact(p){
   const [x,y]=proj(p.x,p.y,.68*scale),t=p.t,life=popLife(p),time=t/life;
   const finish=p.kind==='finish',power=min(1.9,.38+sqrt(max(.04,p.pow))*.73);
   const r=power*u,fade=1-time,pal=p.block?ice:fire;
   const heat=exp(-(p.grab?7.8:13.9)*t),shine=heat*sat(1.1-t*2.1);
   if(p.grab){
     const [fx,fy]=proj(p.x,battle.terrain.height(p.x)+.042,.1);
     const radius=r*(.31+ease(t/(finish?.79:.56))*(finish?5.37:4.02));
     const strength=fade*fade, shock=ease(time*6)*strength;
     c.globalCompositeOperation='source-over';
     glow(fx,fy,1.91*r,'#0a0610',.54*fade,.31*r);
     c.globalCompositeOperation='lighter';
     glow(fx,fy,2.45*r,fire[0],.91*heat,.47*r);
     wavefront(fx,fy,radius,.198,fire,strength,tm*12);
     wavefront(fx,fy,radius*.665,.195,finish?ice:fire,shock*.71,-tm*10);
     if(finish){
       wavefront(fx,fy-.25*u,radius*.94,.29,ice,shock*.62,tm*9);
       for(let i=0;i<5&&!reduced;++i){
         const a=i*2.4+1.1;
         discharge(fx,fy,fx+radius*cos(a),fy+radius*.19*sin(a),.18*u,85*i,ice,shock)
       }
     }
     flare(fx,fy,4.35*r,fire,heat*1.8)
   }else if(p.block){
     wavefront(x,y,r*(.19+ease(t*2.9)*1.49),.47,ice,fade*fade,tm*14,1.55);
     for(let j=0;j<3;j++){
       const a=1.24+j*2.59+sin(tm*6+j)*.33;
       discharge(x,y,x+cos(a)*u*1.41,y+sin(a)*u*1.89,u*.15,j*17,ice,fade)
     }
   }
   // Hot core followed by a low cloud of cooling embers.
   glow(x,y,r*(1.72+.82*time),pal[0],heat*.97);
   glow(x,y,r*(.85+.59*time),pal[1],heat*1.34);
   glow(x,y,r*.52,pal[2],shine*1.53);
   glow(x,y,r*.31,pal[3],shine*2.01);
   flare(x,y,r*2.41,pal,shine);
   sparks(p,life,pal,power)
 }
 // Sample the actual grab in world coordinates. Reproject the entire short
 // history each frame so a camera pan never leaves a screen-space smear.
 function signature(g){
   const k=sat(g.k),s=g.s,r=stage.unit*s,d=g.a.dir,style=g.style;
   const wet=stage.zone===3,drop=sat((k-.78)/.22),on=ease(k*8);
   const [primary,accent]=style==='geyser'&&!wet?[fire,ice]:signatures[style];
   const b=g.b,core=[b.x,g.cy,g.z||0],rig=stage.bots?.[g.a.side],target=stage.bots?.[b.side];
   function joint(bone,fallback){
     const m=bone?.matrixWorld?.elements;
     return m?[m[12],m[13],m[14]]:fallback
   }
   const palm=[g.a.x+d*g.a.size,g.a.y+3.1*g.a.size,0];
   const now={k,core,left:joint(rig?.arms[0].fist,palm),right:joint(rig?.arms[1].fist,palm),
              boot:joint(target?.legs[0].foot,core),crown:joint(target?.head,core)};
   let path=paths.get(g);
   if(!path||path.style!==style||k<path.last){
     path={style,last:0,frames:[],turns:[],origin:core};paths.set(g,path)
   }
   const rows=path.frames;
   if(rows.length&&k===path.last)rows.pop();
   rows.push(now);path.last=k;
   while(rows.length>2&&rows[1].k<k-.245)rows.shift();
   const pt=p=>proj(p[0],p[1],p[2]),mix=(a,b,t)=>a+(b-a)*t;
   function at(key,t){
     let i=rows.length-1;
     while(i>0&&rows[i-1].k>t)i--;
     if(!i)return rows[0][key];
     const a=rows[i-1],b=rows[i],u=sat((t-a.k)/(b.k-a.k));
     return a[key].map((v,j)=>mix(v,b[key][j],u))
   }
   const tip=pt(core),prior=pt(at('core',k-.034));
   const vx=tip[0]-prior[0],vy=tip[1]-prior[1],len=Math.hypot(vx,vy);
   const speed=sat(len/(r*1.12)),nx=-vy/(len||1),ny=vx/(len||1);
   const body=stage.unit*b.size,skirt=max(.54*r,1.5*body);
   // Two offset rails hug the outside of a moving chassis. Shading thins
   // as the fighter stops. The old end stays in its original world position.
   function wake(key,span,pal,width,power,side=0,fray=0){
     const n=reduced?6:HD?28:17,line=[],points=[];
     span=min(span,k-rows[0].k);
     if(span<=0||power<.02)return;
     let length=0;
     for(let j=0;j<=n;j++){
       const p=pt(at(key,k-span*(1-j/n)));line.push(p);
       if(j)length+=Math.hypot(p[0]-line[j-1][0],p[1]-line[j-1][1])
     }
     for(let j=0;j<=n;j++){
       const a=line[max(0,j-1)],b=line[min(n,j+1)],dx=b[0]-a[0],dy=b[1]-a[1];
       const f=j/n,spread=side*skirt*(.58+.42*f+fray*(1-f)*sin(8*f+side+k*13));
       const w=spread/max(.012*r,Math.hypot(dx,dy));
       points.push([line[j][0]-dy*w,line[j][1]+dx*w])
     }
     trail(points,r*width,pal,power*on*sat(length/(1.65*r)),false)
   }
   if(reduced){
     wake('core',.066,primary,.095,.55,-1);wake('core',.066,accent,.095,.55,1);
     return
   }
   // Smoothly advected fragments emitted along the traversed path. Each
   // particle samples its own launch position and falls under gravity.
   function spray(key,pal,n,dir,lift,spread,opacity,deck=false){
     if(opacity<.025)return;
     for(let i=0;i<n;i++){
       const id=i*53+41,age=(k*5.87+hash(id))%1,t=age/5.87;
       if(t>=k)continue;
       const p=at(key,k-t),x=p[0],y=deck?battle.terrain.height(x)+.08*s:p[1],z=p[2];
       if(deck&&p[1]-y>2.65*g.b.size+1.12*s)continue;
       const dx=(dir*(.6+hash(id+2))+(hash(id+1)-.5)*spread)*s;
       const dy=lift*(.33+hash(id+7)*.84)*s,dz=(hash(id+3)-.5)*2.2*s;
       const pos=f=>proj(x+f*dx,y+f*(dy-3.6*s*f),z+f*dz);
       const a=pos(max(0,age-.036-.066*hash(id+5))),b=pos(age);
       const f=wave(age)*opacity*on,w=r*(.014+.023*hash(id+9));
       c.beginPath();c.moveTo(...a);c.lineTo(...b);
       stroke(pal[1],w*2.8,.28*f);stroke(i%3?pal[2]:pal[3],w,f);
       glow(...b,w*4,pal[1],f*.61)
     }
   }
   const held=sat(g.held??1),rise=1-ease(drop),charge=on*rise;
   const edge=d>0?'right':'left';
   if(style==='comet'){
     // The uppercut leaves a cold ion tail inside a hot bow shock.
     wake(edge,.126,accent,.18,.78*rise);
     for(const j of [-1,1]){
       wake('core',.206,primary,.17,.83,j,.32);
       wake('core',.154,accent,.075,.68,j*1.42,.75)
     }
     if(speed>.02){
       const a=Math.atan2(vy,vx);
       c.beginPath();c.arc(...tip,skirt*1.21,a-1.37,a+1.37);
       filament(primary,r*.049,.59*speed*on)
     }
     spray('core',primary,24,-d*.46,1.73,4.5,.73*speed)
   }else if(style==='hammer'){
     // Double gauntlet tracks, venting heat at the knuckles.
     for(const hand of ['left','right']){
       const p=pt(now[hand]),f=on*(.28+.6*held+.12*drop);
       wake(hand,.141,primary,.32,.92);glow(...p,r*1.27,primary[0],f*.56);
       glow(...p,r*.52,primary[1],f*.55);spray(hand,primary,12,-d*.67,3.46,2,.73*f)
     }
     for(const j of [-1,1])wake('core',.122,accent,.11,.53,j*1.13)
   }else if(style==='bridge'||style==='freight'){
     // Suspended bridge cables snap apart in flight. A freight skid
     // draws paired hot grooves on the deck that remain after launch.
     const drag=style==='freight';
     for(const j of [-1,1]){
       wake('core',.16,primary,.12,.72,j);
       const points=[];
       for(let i=0;i<=19;i++){
         const f=i/19,p=at('core',k-min(.19,k)*(1-f)),x=p[0];
         const y=drag?battle.terrain.height(x)+.04*s:p[1]-wave(f)*s*(.65+1.75*(1-held));
         points.push(proj(x,y,drag?j*.68*s:p[2]+j*1.38*s))
       }
       const contact=sat(1-(core[1]-battle.terrain.height(core[0])-2.5*b.size)/(3*s));
       trail(points,.087*r,accent,charge*(drag?contact:.6),false)
     }
     spray('core',accent,drag?35:20,-d*(drag?3.35:1.27),drag?4.03:2.67,3.3,
           (drag?.94:.65)*charge*speed,drag)
   }else if(style==='rail'||style==='rebound'){
     // Lock the contact wave to a measured turnaround. Rail strikes
     // fan sideways, while a piston pushes concentric rings off the floor.
     const rail=style==='rail',axis=rail?0:1;
     const prev=at('core',k-.018),older=at('core',k-.036);
     const back=prev[axis]-older[axis],out=core[axis]-prev[axis];
     if(back*out<0&&(rail||back<0)&&abs(out)+abs(back)>.08*s&&
        (!path.turns.length||k-path.turns[path.turns.length-1].k>.075))
       path.turns.push({k,prev,side:back<0?-1:1});
     for(const t of path.turns){
       const age=(k-t.k)/.178;if(age>=1)continue;
       const p=t.prev,f=wave(age)*(1-age),rad=r*(.54+ease(age)*2.69);
       const [x,y]=pt(p);wavefront(x,y,rad,.19,accent,.8*f,age*4,rail?PI/2:0);
       glow(x,y,rail?.52*r:rad,primary[1],f*.62,rail?rad:.52*r)
     }
     for(const j of [-1,1])wake('core',rail?.16:.115,primary,.133,.77,j*1.16);
     if(rail)spray('core',accent,35,-3.42*vx/(len||1),4.51,2.9,.79*speed);
     else{
       const p=pt([core[0],battle.terrain.height(core[0])+.04*s,0]);
       glow(...p,2.69*r,primary[1],.68*charge,.42*r);
       for(let j=0;j<3;j++){
         const f=(3.27*k+j/3)%1;
         wavefront(p[0],p[1]-.92*f*r,r*(1.27+.86*f),.19,j===1?accent:primary,.58*wave(f)*charge,2*f)
       }
     }
   }else if(style==='orbit'||style==='wheel'){
     const wheel=style==='wheel',phase=wheel?g.roll:g.yaw;
     // World-space arcs in the actual plane of rotation. Keep gaps
     // between the leading edges so the fighter stays in silhouette.
     for(let j=0;j<(wheel?4:2);j++){
       const points=[],start=phase+j*TAU/(wheel?4:2);
       for(let i=0;i<=24;i++){
         const f=i/24,a=start-(1-f)*(wheel?1.13:2.41),radius=wheel?
           max(s,3.08*b.size):max(1.67*s,Math.hypot(core[0]-g.pivot,core[2]))+.43*s;
         points.push(wheel?proj(core[0]+radius*cos(a),core[1]+radius*sin(a),core[2]):
           proj(g.pivot+d*radius*cos(a),core[1]-.96*s*(1-f)+.37*s*sin(a),-d*radius*sin(a)))
       }
       trail(points,r*(wheel?.097:.136),j%2?accent:primary,.76*charge)
     }
     wake('boot',.144,primary,.14,.83);wake('crown',.151,accent,.12,.74)
   }else if(style==='geyser'){
     // The spillway is fixed to the deck, not the panning camera. Dry
     // venues use the same nozzle with incandescent thrust and sparks.
     const ox=path.origin[0],floor=battle.terrain.height(ox),lift=max(.2*s,core[1]-floor);
     const jet=charge*sat(lift/(3.47*s));
     for(let j=-3;j<=3;j++){
       const points=[];
       for(let i=0;i<=18;i++){
         const f=i/18,bow=f*f,swirl=.12*sin(f*8-k*19+j)*f;
         const x=mix(ox,core[0],bow)+s*(j*(.076+.25*f)+swirl);
         points.push(proj(x,floor+f*lift*.9,core[2]*bow+.17*s*cos(j+f*7)))
       }
       trail(points,r*(wet?.188:.116),j%3?primary:accent,jet*(j?.63:.37),false)
     }
     const base=proj(ox,floor+.04*s);
     glow(...base,r*2.15,primary[1],.76*jet,r*.49);
     wavefront(...base,1.77*r,.22,accent,jet*.5,k*9);
     spray('core',primary,wet?34:22,0,2.34,5.32,.92*jet)
   }else if(style==='whip'){
     const a=now[edge],dist=Math.hypot(...core.map((v,i)=>v-a[i]));
     const power=charge*sat(dist/(2.31*s));
     for(const j of [-1,1]){
       const points=[];
       for(let i=0;i<=22;i++){
         const f=i/22,sag=wave(f)*(1.4-.96*held);
         points.push(proj(mix(a[0],core[0],f)+j*.26*s*sag,
             mix(a[1],core[1],f)-s*sag*(1.1+j*.66),mix(a[2],core[2],f)+j*.23*s))
       }
       trail(points,r*.084,j===1?primary:accent,.81*power,false);
       wake('core',.214,j===1?primary:accent,.116,.82,j,.61)
     }
   }
   if(drop>0){
     const fall=ease(drop);
     for(const j of [-1,1])wake('core',.093,j>0?primary:accent,.152,.89*fall,j*1.67,.23);
     const floor=battle.terrain.height(core[0]),p=proj(core[0],floor+.045*s,core[2]);
     glow(...p,r*2.89,primary[1],.54*fall,.46*r);
     wavefront(...p,(3.05-1.66*drop)*r,.18,primary,.52*fall,drop*4)
   }
 }
 function vortex(g){
   const fin=g.kind==='finish',s=g.s,t=g.t,dir=g.a.dir,lift=g.lift||1.65;
   const k=sat(t/lift),r=stage.unit*s,top=g.cy,center=g.pivot;
   const ground=battle.terrain.height(center),rise=ease(t*5),drop=g.falling?sat((g.release-top)/max(s,g.release-ground-1.36*g.b.size)):0;
   const on=rise*(1-drop),height=max(s,top-ground);
   const shade=fin?ice:stage.zone===2?jewel:stage.zone===1?fire:ice;
   const secondary=stage.zone===2?violet:fin?fire:stage.zone===1?ice:fire;
   const [fx,fy]=proj(center,ground+.04),peak=fin?.58+.42*k:.47;
   const orbit=(g.spin?3.89:fin?3.16:2.8)*s;
   const rot=dir*(.87+t*4.49+g.yaw*.71);
   const [hx,hy]=proj(g.b.x,g.cy,g.z);
   // Two counter-colored ribbons describe the momentum of the lift. Vary the
   // pitch across the axis to keep the center of the action readable.
   if(on>.02){
     const strands=reduced?1:fin?4:3;
     for(let q=0;q<strands;q++){
       const points=[],accent=q%2?secondary:shade;
       const tip=rot+TAU*(q%2)*.5+(q>1?1.14:0);
       const reach=orbit*(q<2?1:.815)*(.69+.31*rise);
       const travel=(q>1?3.18:5.28)*rise;
       const altitude=top+(q<2?.095:-1.19)*s;
       const N=HD?54:36;
       for(let j=0;j<=N;++j){
         const f=j/N,a=tip-dir*travel*(1-f),radius=reach*(.74+.26*f);
         const v=altitude-(1-f)*min(.81*altitude,fin?4.79*s:2.46*s)+.31*s*sin(a*2.08+tm*5);
         points.push(proj(center+radius*cos(a),v,-radius*sin(a)))
       }
       trail(points,r*(q<2?.124:.058),accent,on*(q<2?.81:.59))
     }
     if(!reduced){
       const n=fin?48:21;
       for(let j=0;j<n;j++){
         const id=j*11,z=(hash(id+3)+t*(.5+.51*hash(id+2)))%1;
         const ang=dir*(t*6.9+hash(id+1)*TAU+z*3.55),radius=orbit*(.65+hash(id+4)*.73);
         const [x,y]=proj(center+radius*cos(ang),ground+height*z,-radius*sin(ang));
         const [px,py]=proj(center+radius*cos(ang-dir*.14),ground+height*z-s*.17,-radius*sin(ang-dir*.14));
         const alpha0=wave(z)*on;
         c.beginPath();c.moveTo(px,py);c.lineTo(x,y);
         stroke(j%2?shade[1]:secondary[1],r*.032,alpha0*.47);
         stroke(j%2?shade[3]:secondary[2],r*.011,alpha0*.85);
         glow(x,y,r*.087,j%2?shade[2]:secondary[2],alpha0*.61)
       }
     }
   }
   // A grounded magnetic wake under the lifting pair.
   glow(fx,fy,r*3.84,shade[0],peak*on,.57*r);
   if(!reduced){
     for(let j=0;j<(fin?3:1);j++){
       const f=(t*1.61+j/3)%1;
       wavefront(fx,fy,(.81+2.78*f)*r,.151,j%2?secondary:shade,.58*wave(f)*on,tm*7+j)
     }
   }
   if(fin&&on>.02&&!reduced){
     // Climbing electrical forks remain on either side of the figures.
     for(let j=0;j<4;++j){
       const side=j%2?1:-1;
       const phase=j*2.16+tm*3.17,offset=side*(2.47+.54*cos(phase))*s;
       const pal=j>=2?violet:ice;
       const [sx,sy]=proj(center+offset*1.38,ground+.15*s,.74*sin(phase));
       const [tx,ty]=proj(center+offset*(.98+.31*sin(phase)),ground+height*(.69+.27*cos(phase)),s*.3);
       const bright=peak*on*(.43+.24*sin(j+tm*11));
       discharge(sx,sy,tx,ty,.29*r,j*193,pal,bright);
       glow(sx,sy,r*.72,pal[1],bright*1.41,r*.23);
       glow(tx,ty,r*.43,pal[2],bright*.81)
     }
     // Thin acceleration streaks and successive rings lift from the platform.
     for(let i=0;i<(HD?41:29);i++){
       const q=hash(271*i+8),frac=(hash(i*21+2)+t*(.68+q*.78))%1;
       const lateral=(i%2?1:-1)*s*(1.51+3.29*hash(89*i+3)),z=(hash(i*194+1)-.5)*3.4*s;
       const y=ground+frac*height,travel=min(y,s*(1+q*2.19)*k),pal=i%4?ice:secondary;
       const [x0,y0]=proj(center+lateral,y,z),[x1,y1]=proj(center+lateral*1.074,y-travel,z);
       if(travel<.1)continue;
       const a=wave(frac)*on*peak*(.29+.71*q);
       c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);
       stroke(pal[0],r*.085*q,.15*a);stroke(pal[2],r*.013,.61*a);
       glow(x0,y0,r*.043,pal[3],a)
     }
     for(let j=0;j<3;j++){
       const progress=(t*.86+j/3)%1,alpha0=wave(progress)*on;
       const [rx,ry]=proj(center,ground+.07+height*progress);
       const rr=(2.41+progress*.58+.42*cos(k*5+progress*7))*r;
       wavefront(rx,ry,rr,.098,ice,alpha0*.31,tm*7+j*4,.116*sin(tm*4+j))
     }
     const charge=sat((k-.61)/.39)*on;
     glow(hx,hy,r*3.35,shade[0],charge*.36);
     flare(hx,hy-r*.61,r*3.73,shade,charge*.78)
   }
   if(!g.falling)return;
   // The captured fighter is the head of the downward plasma stream.
   const shift=fin?fire:secondary, burn=ease((t-lift)*13);
   const dist=max(0,g.release-top),tall=min(fin?12.4*s:6.9*s,(fin?2.9:1.79)*s*burn+dist*.89);
   if(tall<.07)return;
   for(let j=0;j<(reduced?2:fin?8:5);j++){
     const side=j%2?-1:1,pal=j<2?shift:j<5?shade:fire;
     const points=[],width=(j<2?1.13:j<5?1.68:2.04)*g.b.size;
     const offset=j*.67+tm*3.35,depth0=(hash(j+289)-.5)*s*1.8;
     for(let i=0;i<=22;i++){
       const f=i/22,v=1-f,a=v*5.7+offset;
       const xx=side*(width*(1+.72*v)+.27*s*sin(a)*v)+.37*s*sin(a*1.6)*v;
       const yy=top+tall*v*(.76+hash(324+j)*.46)-.62*g.b.size*f;
       points.push(proj(g.b.x+xx,yy,g.z+depth0+v*sin(a)*s*.42))
     }
     trail(points,r*(j<2?.41:.126),pal,(j<2?.94:.69)*burn);
   }
   if(fin&&!reduced)for(let i=0;i<(HD?54:34);i++){
     const id=i*29,side=i%2?-1:1,arc=hash(id+49),sweep=(hash(id+8)+tm*1.92)%1;
     const px=g.b.x+side*(1.03+2.67*arc)*s,z=g.z+(hash(id+31)-.5)*3.2*s;
     const py=top+(sweep-.145)*tall,thickness=r*(.008+hash(id+89)*.024);
     const [x,y]=proj(px,py,z),[tx,ty]=proj(px+side*.43*s,py+tall*(.09+.34*hash(id+6)),z);
     const pal=i%3?fire:ice,intensity=wave(sweep)*burn;
     c.beginPath();c.moveTo(tx,ty);c.lineTo(x,y);
     stroke(pal[1],thickness*2.9,intensity*.25);stroke(pal[2],thickness,intensity*.83);
     glow(x,y,thickness*4,pal[2],intensity)
   }
   glow(hx,hy+r*.74,r*2.5,shift[0],burn*.57,r*1.12);
   flare(hx,hy+r*.81,r*2.6,shift,burn*.86);
   const [landX,landY]=proj(g.b.x,battle.terrain.height(g.b.x)+.04,g.z);
   const hit=sat((drop-.29)*1.39);
   glow(landX,landY,3.12*r,fire[1],hit*.85,.47*r);
   wavefront(landX,landY,r*(3.62-2.58*drop),.19,fire,hit*.87,t*7)
 }
 if(grab?.kind==='finish'&&signatures[grab.style]&&Number.isFinite(grab.k))signature(grab);
 else if(grab)vortex(grab);
 for(const p of pops)impact(p);
 c.restore()
};
})();
