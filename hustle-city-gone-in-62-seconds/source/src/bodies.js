// BODIES. One loft, 25 different specifications. Every model has its own roofline, belt,
// overhangs, width, nose and tail plan, glass, grille, lamps and hardware.
// Local X is width, Y height, -Z forward, metres. Axles sit at z = +/-1.48.
// The nose and tail are superellipse caps parameterised by arc length, so lamps
// and grilles wrap the corners and stay a constant distance off the skin.
const skinMats={};
// Trim colours are double sided: the same sheet is mirrored to the other flank.
const toneMats={};function tone(c,r=.45,m=.08){return toneMats[c+'/'+r+'/'+m]??=new Vn({color:c,roughness:r,metalness:m,side:Kn,envMapIntensity:m>.5?1.2:.8})}
function skinOf(c){return skinMats[c]??=new Vn({color:c,roughness:.42,metalness:.12,side:Kn})}
function loftBody(kind,{sheet,box,oval,bar,label,m},own=false){
 const sp=bodySpec(kind,own),demon=kind==='Demon',police=kind==='Patrol',muscle=['Torque','Demon','Patrol'].includes(kind)&&!sp.dress;
 const {lens,paint,glass,graphite,joint,bezel,darkChrome,redGlass,amber,led,scarlet}=m;
 const mix=(a,b,t)=>a+(b-a)*t,smooth=(a,b,x)=>{const t=Dt((x-a)/(b-a),0,1);return t*t*(3-2*t)},bump=(x,c,w)=>Math.exp(-(((x-c)/w)**2));
 const [,zs,,tire]=chassisSpecHC[kind],sides=[-1,1],arch=sp.arch??tire+.064,ax=arch/zs,Z0=1.48+ax+.018,minY=sp.minY,wide=sp.flare;
 const belt=z=>{const p=sp.belt;if(z<=p[0][0])return p[0][1];for(let i=1;i<p.length;i++)if(z<p[i][0])return mix(p[i-1][1],p[i][1],smooth(p[i-1][0],p[i][0],z));return p.at(-1)[1]};
 const sideX=(z,y)=>{
   const top=belt(z),f=Dt((y-minY)/(top-minY),0,1);
   let x=sp.w+sp.hipF*bump(z,-1.48,.52)+sp.hipR*bump(z,1.46,.60)-sp.waist*bump(z,.05,.75);
   x+=wide*(smooth(.74,.50,ot(z+1.48))+smooth(.74,.50,ot(z-1.48)))*smooth(1,.62,f);
   x-=sp.tuck*(1-f)**3;
   x-=sp.roll*smooth(.90,1,f)**2;
   x+=sp.crease*bump(f,.875,.035);
   const start=smooth(-1.05,-.72,z);
   if(sp.scallop){x-=.013*sp.scallop*start*smooth(1.02,-.55,z)*smooth(.80,.70,f)*smooth(.42,.60,f);
   x-=.009*sp.scallop*start*smooth(.72,-.60,z)*smooth(.44,.34,f)*smooth(.12,.24,f)}
   if(sp.scoopSide)x-=sp.scoopSide*smooth(-.75,.95,z)*smooth(1.12,1.0,z)*bump(f,.56,.24);
   if(sp.rib)x+=sp.rib*bump(f,.52,.05)*smooth(1.6,1.2,ot(z));
   x+=.020*smooth(.10,.02,f)*smooth(1.0,.8,ot(z));
   return x
 };
 // Arc-length table of one quarter superellipse for each end.
 const curve=(n,L)=>{
   const pts=[],N=160;let s=0,px=0,pz=1;
   for(let i=0;i<=N;i++){const a=i/N*Ke/2,x=ze(a)**(2/n),z=wt(a)**(2/n);
     s+=i?Hi((x-px)*sp.w,(z-pz)*L):0;pts.push([s,x,z,a]);px=x;pz=z}
   for(const p of pts)p[0]/=s;pts[N][1]=1;pts[N][2]=0;
   return u=>{u=Dt(u,0,1);let i=1;while(i<N&&pts[i][0]<u)i++;const a=pts[i-1],b=pts[i],t=(u-a[0])/(b[0]-a[0]||1);return [mix(a[1],b[1],t),mix(a[2],b[2],t)]}
 };
 const ends={'-1':curve(sp.noseN,sp.nose),'1':curve(sp.tailN,sp.tail)},reach={'-1':sp.nose,'1':sp.tail};
 const under=d=>{const b=(d<0?sp.F:sp.T).bumper;return b?b[0]-b[1]/2:0},profile=(d,y)=>sp.shape(d,y,bump,smooth)-(under(d)?.13*smooth(under(d)+.02,minY-.02,y):0);
 const top=(d,s)=>d<0?mix(sp.lipF,belt(-Z0),smooth(.35,1,ot(s))):mix(sp.lipR,belt(Z0),smooth(sp.fin?.80:.55,1,ot(s)));
 // Half width of the plan outline, valid past the arches as well.
 const outline=(d,z,y)=>{const q=(ot(z)-Z0)/reach[d];if(q<=0)return sideX(z,y);const n=d<0?sp.noseN:sp.tailN;return sideX(d*Z0,Dt(y,minY,belt(d*Z0)))*lt(.02,1-Dt(q,0,1)**n)**(1/n)};
 function skin(d,s,y){
   const [x,z]=ends[d](ot(s)),w=sideX(d*Z0,Dt(y,minY,belt(d*Z0)));
   return [Math.sign(s)*x*w,y,d*(Z0+reach[d]*z+profile(d,y)*smooth(0,.55,z))]
 }
 // Point on an end cap, lifted along the plan normal.
 function cap(d,s,y,off=0){
   const p=skin(d,s,y);if(!off)return p;
   const a=skin(d,s-.012,y),b=skin(d,s+.012,y);let nx=b[2]-a[2],nz=-(b[0]-a[0]),l=Hi(nx,nz)||1;
   if(nz*d<0){nx=-nx;nz=-nz}
   return [p[0]+nx/l*off,y,p[2]+nz/l*off]
 }
 // Rounded patch and stroked line in (s, y) space.
 function patch(mat,d,s0,s1,y0,y1,off,{r=.03,lean=0,nu=22,nv=3,slope=0}={}){
   const w=s1-s0,h=(y1-y0)/2,cy=(y0+y1)/2,R=jt(r,h*.98),ru=R/1.35;
   sheet(mat,nu,nv,(u,v)=>{
     const k=Dt(lt(ru-u*w,u*w-w+ru)/ru,0,1),half=h-R+R*Math.sqrt(1-k*k),V=2*v-1;
     return [...cap(d,s0+u*w+lean*V*h,cy+V*half+slope*(ot(s0+u*w)-.5),off),u*w*4,v*h*8]
   })
 }
 function line(mat,d,pts,w,off,closed=false){
   const list=closed?[...pts,pts[0]]:pts,n=list.length,S=1.32,rows=[];
   for(let i=0;i<n;i++){
     const a=list[closed?(i-1+n-1)%(n-1):lt(0,i-1)],b=list[closed?(i+1)%(n-1):jt(n-1,i+1)];
     let dx=(b[0]-a[0])*S,dy=b[1]-a[1],l=Hi(dx,dy)||1;
     rows.push([list[i][0],list[i][1],-dy/l*w/2/S,dx/l*w/2])
   }
   const steps=rows.slice(1).map((r,i)=>Math.max(1,Math.ceil(ot(r[0]-rows[i][0])*20)));
   const dome=mat===bezel?w*.42:0; // chrome trim is rolled, never a flat strip
   for(let i=1;i<n;i++)sheet(mat,steps[i-1],dome?4:1,(u,v)=>{
     const a=rows[i-1],b=rows[i],k=v*2-1;
     return cap(d,mix(a[0],b[0],u)+mix(a[2],b[2],u)*k,mix(a[1],b[1],u)+mix(a[3],b[3],u)*k,off+dome*Math.sqrt(1-k*k*.96))
   })
 }
 const round=(s0,s1,y0,y1,r,seg=5)=>{const out=[],S=1.32;
   for(const [cx,cy,a0] of [[s1-r/S,y1-r,0],[s0+r/S,y1-r,1],[s0+r/S,y0+r,2],[s1-r/S,y0+r,3]])
     for(let i=0;i<=seg;i++){const a=(a0+i/seg)*Ke/2;out.push([cx+wt(a)*r/S,cy+ze(a)*r])}
   return out};
 const run=(mat,fn,w,n=18)=>sheet(mat,n,mat===bezel?4:1,(u,v)=>{const p=fn(u,(v-.5)*w);if(mat===bezel)p[0]+=Math.sign(p[0])*w*.42*Math.sqrt(1-.96*(2*v-1)**2);return p});
 // ---- Greenhouse: short windscreen, long fastback, thick rear pillar.
 const {front,rear,topF,topR,roof,w0,w1}=sp,open=sp.type==='open',truck=sp.type==='truck',tallBack=rear>Z0;
 const sill=z=>belt(z)+.012;
 const cabin=(u,v,d)=>{
   const z=mix(mix(front,topF,v),mix(rear,topR,v),u);let b=w0-(sp.pinchR??.05)*smooth(.62,1,u)-(sp.pinchF??.04)*smooth(.16,0,u);
   if(ot(z)>Z0-.1&&v<.5)b=jt(b,outline(z<0?-1:1,z,sill(z))-.035);
   const crown=roof-(sp.arcR??.05)*(2*u-1)**2-.018*u;
   const x=mix(b,w1-.020*smooth(.5,1,u),v**1.12)+(sp.barrel??.020)*ze(Ke*v);
   return [d*x,mix(sill(z),crown,v)+.016*ze(Ke*v),z]
 };
 for(const d of sides){
   const stops=[-Z0,-1.48-ax,-1.48+ax,1.48-ax,1.48+ax,Z0];
   for(let i=0;i<5;i++)sheet(paint,i===2?44:i%2?26:3,18,(u,v)=>{
     const a=i%2,mid=i===1?-1.48:1.48,z=a?mid-ax*wt(Ke*u):mix(stops[i],stops[i+1],u);
     const low=a?tire+arch*ze(Ke*u):minY;
     return [d*sideX(z,mix(lt(low,minY),belt(z),v)),mix(lt(low,minY),belt(z),v),z]
   });
   for(const mid of [-1.48,1.48]){
     const at=(u,r)=>[mid+r/zs*wt(Ke*u),tire+r*ze(Ke*u)];
     sheet(joint,28,2,(u,v)=>{const [z,y]=at(u,arch);return [d*(sideX(z,lt(minY,y))-.34*v),y,z]});
     // Inner liner plus a rolled lip. The Demon carries bolt-on black flares.
     sheet(sp.archMat==='black'?graphite:sp.archMat==='chrome'?bezel:paint,28,3,(u,v)=>{const [z,y]=at(u,arch-.012+v*(sp.archMat==='black'?.066:.030));
       return [d*(sideX(z,lt(minY,y))+.004+(sp.archMat==='black'?.026:.012)*ze(Ke*v)),lt(y,sp.archMat==='black'?minY:0),z]});
     for(const q of [-1,1])box(joint,d*.80,(minY+tire)/2,mid+q*(ax+.004),.26,lt(.05,tire-minY),.012);
     box(joint,d*.50,.50,mid,.06,.50,.80/zs)
   }
   // Black sill blade, door cuts, handles, mirror.
   sheet(sp.chrome?bezel:graphite,20,2,(u,v)=>{const z=mix(-1.48+ax+.02,1.48-ax-.02,u);return [d*(sideX(z,minY)+.030-.022*(2*v-1)**2),mix(minY-.05,minY+.03,v),z]});
   for(const [z0,bow] of sp.doors)run(joint,(u,r)=>{
     const z=z0+r+bow*u*u,low=z0>.98?tire+arch+.01:minY+.05,y=mix(low,belt(z)-.004,u);return [d*(sideX(z,y)+.0025),y,z]
   },sp.cut||.008);
   run(joint,(u,r)=>{const z=mix(sp.doors[0][0],jt(.98,sp.doors.at(-1)[0]),u),y=minY+.052+r;return [d*(sideX(z,y)+.0025),y,z]},.007,24);
   for(const z of sp.handles){
     const y=belt(z)-.098,x=sideX(z,y);
     oval(joint,d*(x-.004),y,z,.012,.030,.112);bar(sp.chrome?bezel:paint,[d*(x+.020),y+.004,z-.105],[d*(x+.020),y+.004,z+.105],.0145)
   }
   {const z=front+.29,y=belt(z)+.085,x=outline(-1,z,belt(z)),big=sp.type==='truck'||roof>1.75;
    bar(joint,[d*(x-.10),y-.055,z],[d*(x+.05),y-.02,z],.020);if(big)box(paint,d*(x+.10),y+.02,z+.02,.19,.23,.085);else oval(sp.chrome?bezel:paint,d*(x+.095),y,z,.105,.066,.076);box(bezel,d*(x+.10),y+(big?.02:0),z+(big?.064:.074),big?.165:.155,big?.20:.086,.008)}
   // Fuel door on the left haunch, gill badge ahead of the door.
   if(d<0)run(joint,(u,r)=>{const z=1.48+ax-.02+(.075+r)*wt(2*Ke*u),y=belt(1.8)-.2+(.075+r)*ze(2*Ke*u);return [d*(sideX(z,y)+.003),y,z]},.007,26);
   // Side glass as listed by the model, the rest is pillar.
   if(!open){
    let at=0;const cuts=[];for(const [a,b] of sp.glass){cuts.push([at,a,a-at<.05?(sp.frame?graphite:joint):paint],[a,b,glass]);at=b}cuts.push([at,1,sp.back==='black'?joint:paint]);
    for(const [a,b,mat] of cuts)if(b-a>.001)sheet(mat,mat===joint?2:14,mat===glass?6:8,(u,v)=>cabin(mix(a,b,u),v,d));
    if(sp.quarter)sheet(glass,6,5,(u,v)=>{const p=cabin(mix(sp.quarter[0],sp.quarter[1]-.062*v,u),mix(.10,.74,v),d);return [p[0]+d*.006,p[1],p[2]]});
    const end=sp.glass.at(-1)[1]+.02;for(const t of [0,1])run(t?paint:sp.chrome?bezel:darkChrome,(u,r)=>{const p=cabin(mix(.0,t?1:end,u),t?1:.012,d);return [p[0]+d*.007,p[1]+r,p[2]]},t?.024:sp.chrome?.026:.014,30)
   }
   // Close the shoulder to the glass.
   sheet(paint,44,3,(u,v)=>{
     const z=mix(front,rear,u),x0=outline(z<0?-1:1,z,belt(z)),k=Dt((z-front)/(rear-front),0,1),c=cabin(k,0,1);if(open){const w=mix(x0,.66,v);return [d*w,belt(z)+.012*ze(Ke*v)-.01*v,z]}
     return [d*mix(x0,c[0]-.004,v),mix(belt(z),c[1],v)+.006*ze(Ke*v),z]
   })
 }
 // Windscreen and backlight, bowed in plan.
 const pane=(end,q,v)=>{const [w,y,z]=cabin(end>0?1:0,v,1);return [q*w,y+.040*(1-q*q),z+end*(end<0?sp.bowF??.150:sp.bowR??.120)*(1-q*q)*(1-.45*v)]};
 for(const end of open?[-1]:sides){
   const solidBack=end>0&&sp.backGlass===0;sheet(solidBack?paint:glass,24,10,(u,v)=>pane(end,2*u-1,mix(end>0?sp.backLow??.02:.02,.985,v)));
   if(end>0&&sp.backLow)sheet(paint,24,4,(u,v)=>{const p=pane(end,2*u-1,mix(0,sp.backLow+.02,v));return [p[0],p[1],p[2]+.004]});
   for(const t of [.0,1])run(joint,(u,r)=>{const p=pane(end,2*u-1,t);return [p[0],p[1]+r+.002,p[2]+end*.004]},.026,24);
   for(const d of sides)run(paint,(v,r)=>{const p=pane(end,d*.985,v);return [p[0]+r,p[1]+.004,p[2]+end*.006]},.052,10)
 }
 // Roof. A shallow double bubble keeps the long fastback highlight.
 if(!open)sheet(sp.roofMat==='white'?skinOf(0xb9b2a3):sp.roofMat==='cream'?skinOf(0xefe6cc):sp.roofMat==='vinyl'?tone(0x15161a,.88):sp.roofMat==='black'?joint:paint,26,18,(u,v)=>{const q=2*u-1,[w,y,z]=cabin(v,1,1);return [q*w,y+.040*(1-q*q)+.010*ze(Ke*v)-.004*bump(q,0,.12),z+(v<.5?-1:1)*(v<.5?(sp.bowF??.15)*.55:(sp.bowR??.12)*.55)*(1-q*q)*(2*v-1)**2]});
 // ---- Nose and tail caps.
 for(const d of sides)sheet(paint,56,22,(u,v)=>{const s=2*u-1;return cap(d,s,mix(minY,top(d,s),v))});
 // Bonnet: from the shut line back to the screen, with a power bulge and crisp fender peaks.
 const bonnet=(q,v)=>{
   const a=cap(-1,q,top(-1,q)),b=pane(-1,q,0),t=v;
   let x=mix(a[0],b[0],t),z=mix(a[2],b[2],t);
   const edge=sideX(z,belt(z)),hug=smooth(.72,1,ot(q));
   const near=lt(front-.22,-Z0+.02);
   if(z>-Z0&&front>-Z0)x=mix(x,Math.sign(q)*mix(edge,ot(b[0]),smooth(near,front,z)),hug);
   const y=mix(mix(a[1],b[1],1-lt(0,1-t)**sp.hoodArc),front>-Z0?mix(belt(z),b[1],smooth(near,front,z)):mix(a[1],b[1],t),hug);
   const live=smooth(0,.12,t)*smooth(1,.86,t);
   return [x,y+live*(sp.bulge*smooth(.46,.38,ot(q))+sp.peak*bump(ot(q),.83,.07)+.012*(1-q*q)),z]
 };
 sheet(paint,48,26,(u,v)=>bonnet(2*u-1,v));
 run(joint,(u,r)=>cap(-1,2*u-1,top(-1,2*u-1)-.004+r,.003),.008,48);
 for(const d of sides)run(joint,(u,r)=>{const p=bonnet(d*(.80+r),mix(.02,.97,u));return [p[0],p[1]+.004,p[2]]},.011,24);
 // Deck lid with an upturned lip.
 const deck=(q,v)=>{
   const a=open?[q*.70,belt(rear)-.005,rear]:pane(1,q,0),b=cap(1,q,top(1,q));
   let x=mix(a[0],b[0],v),z=mix(a[2],b[2],v);const hug=smooth(.78,1,ot(q));
   const y=mix(a[1],b[1],v)+.010*ze(Ke*v)*(1-hug)+.018*smooth(.6,1,v)*(1-hug);
   return [x,y-(v>=1?.018*(1-hug):0),z]
 };
 if(!truck)sheet(paint,34,14,(u,v)=>deck(2*u-1,v));
 const F=-1,R=1;let track=[],crest=[.69,.870],plates=[.54,.582],crestSize=.052;
 if(muscle){chargerTrim();if(own)for(const h of sp.kit||[])hardware(h)}else dress();
 // Floor and seats.
 const sy=sp.seatY||0,sz=sp.seatZ||0;box(joint,0,minY+.13,0,1.5,.18,2*Z0+jt(sp.nose,sp.tail)*.6);
 for(const d of sides)for(const z of sp.rows||[.17,1.02]){
   box(sp.hide?skinOf(sp.hide):graphite,d*.40,.71+sy,z-.17+sz,.57,.15,.55);box(sp.hide?skinOf(sp.hide):graphite,d*.40,.93+sy,z+sz,.54,.56,.14).rotation.x=.16;
   if(z<1)oval(joint,d*.40,1.245+sy,z+.05+sz,.13,.10,.06)
 }
 let reachX=0;for(let z=-1.9;z<=1.9;z+=.1)for(let y=minY;y<belt(z);y+=.08)reachX=lt(reachX,sideX(z,y));
 return {cabin,belt,skin,cap,track,seat:[sy,sz],roofY:open?belt(0)+.3:roof,blink:sp.blink,half:reachX+.015,hull:[-cap(-1,0,.5)[2],cap(1,0,.55)[2]+((sp.kit||[]).some(h=>h[0]==='spare')?.21:0)],crestSize,crestY:crest,
  plateY:plates,plateRear:cap(1,0,plates[1],.018+plateOver(1,plates[1]))[2],plateFront:-cap(-1,0,plates[0],.026+plateOver(-1,plates[0]))[2],crest:[-cap(-1,0,crest[0],.030)[2],cap(1,0,crest[1],.026)[2]]};
 // A plate that shares its height with the bumper bolts onto the bumper.
 function plateOver(d,y){const b=!muscle&&(d<0?sp.F:sp.T).bumper;return b&&ot(y-b[0])<b[1]/2+.062?b[2]+.012+(profile(d,b[0])-profile(d,y)):0}
 function chargerTrim(){
 // ---- Face. A full-width blacked-out band holds the lamps and the mesh.
 patch(joint,F,-.955,.955,.600,.778,.006,{r:.05,nu:64,slope:.03});
 patch(meshGrille,F,-.44,.44,.622,.758,.014,{r:.03,nu:26});
 line(darkChrome,F,round(-.445,.445,.618,.762,.032),.012,.021,true);
 for(const d of sides){
   const S=(a,b)=>d<0?[-b,-a]:[a,b];
   patch(graphite,F,...S(.50,.935),.625,.775,.012,{r:.03,nu:20,slope:.03});
   // Hooked daytime strip, the Charger signature, around two projectors.
   line(led,F,[[d*.520,.655],[d*.520,.745],[d*.560,.768],[d*.86,.790],[d*.930,.775],[d*.935,.725]],.015,.026);
   line(led,F,[[d*.545,.640],[d*.90,.655]],.008,.024);
   for(const s of [.625,.790]){
     const p=cap(F,d*s,.708,.020);
     oval(darkChrome,p[0],.708,p[2],.052,.050,.022);oval(bulbHC,p[0],.708,p[2]-.014,.036,.035,.016)
   }
   patch(amber,F,...S(.955,.985),.64,.71,.012,{r:.01,nu:3});
   // Outer intakes with blades.
   patch(joint,F,...S(.62,.86),.245,.470,.008,{r:.035,nu:12,lean:d*.10});
   for(let i=0;i<3;i++)line(graphite,F,[[d*(.625+i*.004),.300+i*.062],[d*.845,.318+i*.062]],.016,.018);
   // Tail: exhaust, reflector.
   patch(joint,R,...S(.455,.725),.205,.335,.010,{r:.05,nu:12});
   for(const s of [.53,.645]){const p=cap(R,d*s,.268,.0);
     bar(bezel,[p[0],.268,p[2]-.12],[p[0],.268,p[2]+.045],.052);bar(joint,[p[0],.268,p[2]-.05],[p[0],.268,p[2]+.048],.043)}
   patch(redGlass,R,...S(.80,.93),.395,.425,.010,{r:.012,nu:6})
 }
 patch(joint,F,-.52,.52,.225,.480,.010,{r:.06,nu:34});
 patch(meshGrille,F,-.495,.495,.245,.460,.017,{r:.05,nu:34});
 line(graphite,F,[[-.60,.505],[.60,.505]],.018,.012);
 // Chin and side strakes follow the nose curve.
 sheet(graphite,48,2,(u,v)=>{const p=cap(F,(2*u-1)*.985,.160,mix(-.05,demon?.085:.045,v));return [p[0],.150+.008*(1-v),p[2]]});
 sheet(graphite,48,2,(u,v)=>{const s=(2*u-1)*.985;return cap(F,s,mix(.140,.205,v),mix(demon?.080:.042,.006,v))});
 if(demon)line(H(0xc00a18),F,[[-.93,.158],[-.5,.158],[0,.158],[.5,.158],[.93,.158]],.012,.088);
 // ---- Racetrack tail lamp: one loop across the whole car.
 patch(joint,R,-.945,.945,.775,.965,.004,{r:.07,nu:64});
 patch(redGlass,R,-.925,.925,.792,.948,.011,{r:.066,nu:60});
 patch(joint,R,-.845,.845,.826,.914,.017,{r:.042,nu:56});
 if(sp.split){for(const d of sides){const w=round(...(d<0?[-.900,-.47]:[.47,.900]),.806,.934,.030,5);line(scarlet,R,w,.030,.020,true);track.push(w)}for(let i=-3;i<=3;i++)patch(i<0?tone(0x1450e0,.3):i?tone(0xe01020,.3):lens,R,i*.105-.04,i*.105+.04,.845,.895,.024,{r:.01,nu:3})}
 else{track=[round(-.900,.900,.806,.934,.060,7)];line(scarlet,R,track[0],.018,.020,true)}
 // Lower bumper, plate recess, diffuser fins.
 patch(graphite,R,-.265,.265,.500,.665,.006,{r:.022,nu:14});
 patch(graphite,R,-.90,.90,minY,.365,.006,{r:.05,nu:48});
 for(let i=-2;i<=2;i++){const p=cap(R,i*.12,.24);box(joint,p[0],.235,p[2]-.02,.014,.13,.13)}
 // Deck spoiler hugs the lip.
 const blade=demon?paint:graphite;
 if(!sp.noLip)sheet(blade,40,4,(u,v)=>{const s=(2*u-1)*.80,p=cap(R,s,1.0,mix(-.135,.028,v));return [p[0],top(R,s)+.012+.026*v**2*smooth(1,.86,ot(2*u-1))+(demon?.012:0),p[2]]});
 if(!sp.noLip)sheet(blade,40,1,(u,v)=>{const s=(2*u-1)*.80,p=cap(R,s,1.0,.028);return [p[0],top(R,s)+mix(-.012,.038*smooth(1,.86,ot(2*u-1))+(demon?.012:0),v),p[2]]});
 // Bonnet furniture.
 if(!police){
   const h=demon?.075:.042;
   strip(paint,-.24,.24,.36,.74,(u,v)=>h*smooth(0,.16,u)*smooth(1,.84,u)*(1-v)**.8+.002,18,10);
   sheet(joint,14,1,(u,v)=>{const p=bonnet(mix(-.225,.225,u),.358);return [p[0],p[1]+v*h*.92*smooth(0,.16,u)*smooth(1,.84,u),p[2]]});
   for(const d of sides){strip(joint,d*.42,d*.60,.42,.60,()=>.004,4,3);for(let i=0;i<4;i++)strip(graphite,d*.43,d*.59,.435+i*.04,.452+i*.04,()=>.011,4,1)}
 }
 if(demon){
   for(const d of sides)strip(H(0x9d0814),d*.265,d*.285,.05,.97,()=>.0035,2,20);
 }
 if(police){
   for(const x of [-.36,.36])bar(graphite,[x,.22,-2.60],[x,.80,-2.585],.026);
   for(const y of [.33,.55,.72])bar(graphite,[-.62,y,-2.585],[.62,y,-2.585],.022);
   for(const x of [-.40,.40])box(joint,x,1.485,.05,.06,.07,.20);box(joint,0,1.522,.05,.90,.040,.26);
   for(const d of sides){sheet(skinOf(0xe9edf2),72,30,(u,v)=>{const z=mix(-.985,.985,u),y=mix(minY+.06,belt(z)-.05,v);return [d*(sideX(z,y)+.006),y,z]});for(const [z0,bow] of sp.doors)run(joint,(u,r)=>{const z=z0+r+bow*u*u,y=mix(minY+.07,belt(z)-.05,u);return [d*(sideX(z,y)+.0085),y,z]},.007,24)}
 }
 }

 // Everything below the Charger: grille, lamps, bumpers, tail and hardware from the spec.
 function dress(){
  const f=sp.F,r=sp.T,chrome=sp.chrome?bezel:darkChrome,pair=(d,a,b)=>d<0?[-b,-a]:[a,b];crest=[f.crest??((f.grille?.[1]??.6)+(f.grille?.[2]??.7))/2,r.crest??.86];plates=[f.plate??.42,r.plate??.55];crestSize=f.badge??.06;
  if(f.edge){line(bezel,F,round(-.93,.93,f.band[1],f.band[2],.04),.014,.016,true);for(let k=1;k<9;k++)line(graphite,F,[[-.90,mix(f.band[1],f.band[2],k/9)],[.90,mix(f.band[1],f.band[2],k/9)]],.007,.012);line(bezel,F,[[0,f.band[1]],[0,f.band[2]]],.022,.018)}
  if(f.band)patch(joint,F,-f.band[0],f.band[0],f.band[1],f.band[2],.006,{r:.045,nu:60,slope:f.slope||0});
  if(f.grille){const [g,y0,y1,rad,kindG]=f.grille;
   patch(f.rim==='gold'?tone(0xd6a43e,.22,.9):kindG==='temple'||sp.chrome||f.rim==='chrome'?bezel:darkChrome,F,-g-.022,g+.022,y0-.024,y1+.024,.010,{r:rad+.02,nu:30,lean:0});patch(joint,F,-g,g,y0,y1,.018,{r:rad,nu:30});
   if(sp.chrome)line(bezel,F,round(-g-.008,g+.008,y0-.011,y1+.011,rad+.01),.030,.014,true);
   if(kindG==='mesh')patch(meshGrille,F,-g+.01,g-.01,y0+.01,y1-.01,.024,{r:rad,nu:30});
   if(kindG==='bars')for(let k=1;k<6;k++)line(chrome,F,[[-g+.02,mix(y0,y1,k/6)],[g-.02,mix(y0,y1,k/6)]],.012,.028);
   if(kindG==='temple'||kindG==='slots')for(let k=0,n=kindG==='slots'?7:15;k<n;k++){const s=mix(-g+.03,g-.03,k/(n-1));line(kindG==='slots'?joint:bezel,F,[[s,y0+.02],[s,y1-.02]],kindG==='slots'?.05:.014,.030)}
   if(kindG==='egg'){for(let k=1;k<5;k++)line(bezel,F,[[-g+.02,mix(y0,y1,k/5)],[g-.02,mix(y0,y1,k/5)]],.009,.028);for(let k=1;k<16;k++){const s=mix(-g,g,k/16);line(bezel,F,[[s,y0+.01],[s,y1-.01]],.007,.027)}}
   if(kindG==='slots9')for(let k=0;k<11;k++){const s=mix(-g+.035,g-.035,k/10);line(f.rim==='gold'?tone(0xd6a43e,.22,.9):bezel,F,[[s,y0+.015],[s,y1-.015]],.026,.034)}
   if(kindG==='lit')for(let k=0;k<13;k++){const s=mix(-g+.03,g-.03,k/12);line(k%2?bezel:led,F,[[s,y0+.02],[s,y1-.02]],k%2?.016:.008,.030)}
   if(kindG==='wave')for(let k=1;k<5;k++)line(bezel,F,Array.from({length:25},(_,i)=>[mix(-g+.02,g-.02,i/24),mix(y0,y1,k/5)+.012*ze(i*1.05)]),.011,.028);
   if(kindG==='planks')for(let k=0;k<3;k++)patch(f.rim==='chrome'?bezel:tone(0xb9b3a4,.6),F,-g+.02,g-.02,mix(y0,y1,(k+.22)/3),mix(y0,y1,(k+.78)/3),.030,{r:.015,nu:24});
   if(kindG==='dots')for(let k=0;k<3;k++)for(let i=-4;i<=4;i++){const p=cap(F,(i+(k%2)*.5)*g/5,mix(y0,y1,(k+.5)/3),.022);oval(tone(0x26e0ee,.3),p[0],p[1],p[2],.012,.012,.008)}
   if(kindG==='diamond')for(let k=-7;k<=7;k++)for(const d of sides)line(bezel,F,[[Dt(k*.055-.05*d,-g+.01,g-.01),y0+.012],[Dt(k*.055+.05*d,-g+.01,g-.01),y1-.012]],.007,.026);
   if(kindG==='fang'){patch(meshGrille,F,-g+.01,g-.01,y0+.01,y1-.01,.024,{r:rad,nu:30});for(const d of sides)poly(tone(0xf2f6e8,.25),F,[[d*(g-.03),y1-.005],[d*(g-.13),y1-.005],[d*(g-.10),y0+.05]],.036)}
   if(kindG==='split'){patch(meshGrille,F,-g+.01,g-.01,y0+.01,y1-.01,.024,{r:rad,nu:30});line(paint,F,[[0,y0-.02],[0,y1+.02]],.05,.032)}
  }
  for(const d of sides){
   for(const L of f.lamps){
    if(L.t==='round'){const p=cap(F,d*L.s,L.y,.004),R1=L.r;oval(sp.chrome?bezel:joint,p[0],L.y,p[2],R1*1.22,R1*1.22,.05);oval(joint,p[0],L.y,p[2]-.024,R1*1.03,R1*1.03,.040);oval(lens,p[0],L.y,p[2]-.044,R1*.96,R1*.96,.026);oval(bulbHC,p[0],L.y,p[2]-.062,R1*.30,R1*.30,.012)}
    if(L.t==='rect'){const [a,b]=pair(d,L.s0,L.s1);patch(sp.chrome?bezel:joint,F,a-.012,b+.012,L.y0-.014,L.y1+.014,.010,{r:L.r??.02,nu:12});patch(L.dark?graphite:lens,F,a,b,L.y0,L.y1,.018,{r:L.r??.018,nu:12});if(!L.dark)for(const s of [.5])line(joint,F,[[mix(a,b,s),L.y0],[mix(a,b,s),L.y1]],.008,.022);if(L.y1-L.y0>.08)for(const s of L.dark?[.3,.7]:[.25,.75]){const q=cap(F,mix(a,b,s),(L.y0+L.y1)/2,.024);oval(bulbHC,q[0],(L.y0+L.y1)/2,q[2],.036,.034,.018)}}
    if(L.t==='ring'){const p=cap(F,d*L.s,L.y,.004),R1=L.r;oval(joint,p[0],L.y,p[2],R1*1.16,R1*1.16,.04);oval(lens,p[0],L.y,p[2]-.022,R1*.92,R1*.92,.026);oval(bulbHC,p[0],L.y,p[2]-.040,R1*.42,R1*.42,.014);line(led,F,ringPts(d*L.s,L.y,R1),lt(.010,R1*.17),.040,true)}
    if(L.t==='poly'){const q=L.p.map(([s,y])=>[d*s,y]);poly(joint,F,q,.010,1.10);poly(L.lens?lens:graphite,F,q,.020);if(L.bulb){const p=cap(F,d*L.bulb[0],L.bulb[1],.026);oval(bulbHC,p[0],p[1],p[2],.034,.030,.016)}}
    if(L.t==='line')line(led,F,L.p.map(([s,y])=>[d*s,y]),L.w??.016,.030);
    if(L.t==='amber'){const [a,b]=pair(d,L.s0,L.s1);patch(amber,F,a,b,L.y0,L.y1,.014,{r:.01,nu:5})}
   }
   if(f.vents){const [a,b]=pair(d,f.vents[0],f.vents[1]);patch(joint,F,a,b,f.vents[2],f.vents[3],.008,{r:.03,nu:12,lean:d*.08});for(let i=1;i<3;i++)line(graphite,F,[[a+.02,mix(f.vents[2],f.vents[3],i/3)],[b-.02,mix(f.vents[2],f.vents[3],i/3)]],.013,.017)}
   for(const s of r.pipes||[]){const y=r.pipeY??minY+.075,p=cap(1,d*s,y);bar(bezel,[p[0],y,p[2]-.14],[p[0],y,p[2]+.045],r.pipeR??.046);bar(joint,[p[0],y,p[2]-.05],[p[0],y,p[2]+.049],(r.pipeR??.046)-.009)}
  }
  if(f.lower){const [g,y0,y1]=f.lower;patch(joint,F,-g,g,y0,y1,.008,{r:.045,nu:34});patch(meshGrille,F,-g+.025,g-.025,y0+.015,y1-.015,.015,{r:.04,nu:34})}
  // Bumpers: chrome blades on the classics, steel on the trucks.
  const blade=(d,y,h,out,mat,reachS=.985)=>{sheet(mat,54,4,(u,v)=>{const s=(2*u-1)*reachS;return cap(d,s,y+(v-.5)*h,out*ze(Ke*Dt(v,.06,.94)))});};
  if(f.bumper)blade(F,f.bumper[0],f.bumper[1],f.bumper[2],f.bumper[3]==='chrome'?bezel:graphite);
  if(r.bumper)blade(1,r.bumper[0],r.bumper[1],r.bumper[2],r.bumper[3]==='chrome'?bezel:graphite);
  if(sp.splitter)sheet(graphite,48,2,(u,v)=>{const p=cap(F,(2*u-1)*.985,minY,mix(-.05,sp.splitter,v));return [p[0],minY-.03+.008*(1-v),p[2]]});
  // Tail lamps. Every loop also carries the brake-light strip.
  if(r.band)patch(joint,1,-r.band[0],r.band[0],r.band[1],r.band[2],.005,{r:r.band[3]??.04,nu:58});
  // A dark valance under the bumper, or around the exhaust where there is no bumper.
  if(!sp.chrome&&!r.diffuser)patch(graphite,1,-.93,.93,minY,r.bumper?under(1)+.02:minY+.16,.006,{r:.03,nu:48});if(!sp.chrome&&f.bumper)patch(graphite,F,-.95,.95,minY,under(F)+.02,.006,{r:.02,nu:48});
  for(const L of r.loops){const both=L[0]<0?[1]:sides;for(const d of both){const [a,b]=pair(d,L[0],L[1]);
   patch(sp.chrome?bezel:joint,1,a-.016,b+.016,L[2]-.016,L[3]+.016,.008,{r:(L[4]??.02)+.014,nu:lt(8,Math.ceil((b-a)*40))});patch(redGlass,1,a,b,L[2],L[3],.014,{r:L[4]??.02,nu:lt(8,Math.ceil((b-a)*36))});
   if(L[3]-L[2]>.20)patch(lens,1,a+.018,b-.018,L[2]+.024,L[2]+.024+(L[3]-L[2])*.20,.019,{r:.008,nu:8});
   const pad=.010,w=round(a+pad,b-pad,L[2]+pad,L[3]-pad,lt(.006,(L[4]??.02)-pad*.5),5);line(scarlet,1,w,L[5]??.013,.021,true);track.push(w)}}
  for(const P of r.polys||[])for(const d of sides){const q=P.map(([s,y])=>[d*s,y]);poly(joint,1,q,.008,1.14);poly(redGlass,1,q,.016);const w=[];for(let i=0;i<q.length;i++){const a=q[i],b=q[(i+1)%q.length];for(let k9=0;k9<3;k9++)w.push([mix(a[0],b[0],k9/3),mix(a[1],b[1],k9/3)])}line(scarlet,1,w,.014,.024,true);track.push(w)}
  if(r.hollow)for(const L of r.loops)for(const d of sides)poly(paint,1,ringPts(d*(L[0]+L[1])/2,(L[2]+L[3])/2,r.hollow),.030);
  if(r.slats)for(let i=0;i<r.slats;i++)patch(graphite,1,-r.band[0],r.band[0],mix(r.band[1],r.band[2],(i+.30)/r.slats),mix(r.band[1],r.band[2],(i+.72)/r.slats),.036,{r:.006,nu:58});
  patch(graphite,1,-.215,.215,plates[1]-.082,plates[1]+.082,.006,{r:.022,nu:14});
  if(r.diffuser){patch(graphite,1,-.88,.88,minY,minY+.17,.006,{r:.04,nu:44});for(let i=-2;i<=2;i++){const p=cap(1,i*.13,minY+.06);box(joint,p[0],minY+.05,p[2]-.02,.014,.13,.14)}}
  for(const h of sp.kit||[])hardware(h,blade)
 }
 // Smooth round tube or cone, for tires and nozzles.
 function tube(mat,x,y,z,r0,z0,r1,z1,side=0){sheet(mat,32,1,(u,v)=>{const a=u*2*Ke,r=mix(r0,r1,v),q=mix(z0,z1,v);return side?[x+q,y+r*wt(a),z+r*ze(a)]:[x+r*wt(a),y+r*ze(a),z+q]})}
 function wheel9(x,y,z,r,w,rim,cap9,side=0){const T=(...a)=>tube(a[0],x,y,z,a[1],a[2]*w,a[3],a[4]*w,side);T(joint,r*.96,-1,r,-.8);T(joint,r,-.8,r,.8);T(joint,r,.8,r*.95,1);T(joint,r*.95,1,r*.62,1);T(rim,r*.62,1.0,r*.58,.6);T(rim,r*.58,.6,r*.30,.72);T(cap9,r*.30,.74,r*.26,1.0);T(cap9,r*.26,1.0,0,1.02);if(side)T(joint,r*.96,-1,0,-1)}
 // Any outline on the nose or tail, filled from its middle.
 function poly(mat,d,pts,off,grow=1){const n=pts.length;let a0=0,b0=0;for(const p of pts){a0+=p[0]/n;b0+=p[1]/n}
  sheet(mat,n*2,3,(u,v)=>{const t=u*n,i=Math.floor(t+1e-6)%n,f=lt(0,t-Math.floor(t+1e-6)),a=pts[i],b=pts[(i+1)%n];return cap(d,mix(a0,mix(a[0],b[0],f),v*grow),mix(b0,mix(a[1],b[1],f),v*grow),off)})}
 function strip(mat,q0,q1,v0,v1,lift,nu=10,nv=6){sheet(mat,nu,nv,(u,v)=>{const p=bonnet(mix(q0,q1,u),mix(v0,v1,v));return [p[0],p[1]+lift(u,v),p[2]]})}
 function hardware([type,a,b,c],blade){
  const zR=Z0+sp.tail;
  if(type==='scoop'){strip(paint,-a,a,.36,.74,(u,v)=>b*smooth(0,.16,u)*smooth(1,.84,u)*(1-v)**.8+.002,18,10);sheet(joint,14,1,(u,v)=>{const p=bonnet(mix(-a*.94,a*.94,u),.358);return [p[0],p[1]+v*b*.92*smooth(0,.16,u)*smooth(1,.84,u),p[2]]})}
  if(type==='vents')for(const d of sides){strip(joint,d*a,d*b,.42,.62,()=>.004,4,3);for(let i=0;i<4;i++)strip(graphite,d*(a+.01),d*(b-.01),.435+i*.045,.452+i*.045,()=>.012,4,1)}
  if(type==='wing'){const y=top(1,0)+a,w=b,z=zR-(c??.22);sheet(graphite,18,4,(u,v)=>[(2*u-1)*w,y+.03*v-.018*(2*u-1)**2,z-.17+.32*v]);sheet(graphite,18,1,(u,v)=>[(2*u-1)*w,y-.012+.045*v,z+.15]);for(const d of sides){box(graphite,d*w*.66,y-a/2,z,.03,a+.06,.16);box(graphite,d*w,y-.005,z,.02,.11,.34)}}
  if(type==='lip')sheet(a==='body'?paint:graphite,40,3,(u,v)=>{const s=(2*u-1)*.80,p=cap(1,s,sp.lipR-.02,mix(-.11,.02,v));return [p[0],top(1,s)+.006+.040*v*v*smooth(1,.86,ot(2*u-1)),p[2]]});
  if(type==='roofwing'){const p=cabin(1,1,1);box(paint,0,p[1]+.02,p[2]+.10,2*p[0],.045,.30);box(scarlet,0,p[1]+.01,p[2]+.255,.5,.016,.01)}
  if(type==='rack')for(const d of sides){const A0=cabin(.10,1,d),B0=cabin(.94,1,d),i=.07;bar(bezel,[A0[0]-d*i,A0[1]+.075,A0[2]],[B0[0]-d*i,B0[1]+.085,B0[2]],.017);for(const u of [.12,.5,.92]){const q=cabin(u,1,d);bar(graphite,[q[0]-d*i,q[1],q[2]],[q[0]-d*i,q[1]+.08,q[2]],.014)}}
  if(type==='stripes')for(const d of sides){const M=skinOf(a);strip(M,d*.10,d*.30,.03,.98,()=>.004,3,22);sheet(M,3,16,(u,v)=>{const [w,y,z]=cabin(v,1,1),q=d*mix(.12,.38,u);return [q*w,y+.040*(1-q*q)+.010*ze(Ke*v)+.004,z]});if(!truck&&!open)sheet(M,3,12,(u,v)=>{const p=deck(d*mix(.10,.30,u),mix(.02,.98,v));return [p[0],p[1]+.004,p[2]]})}
  if(type==='sidepipe')for(const d of sides){const x=sideX(0,minY)+.05;bar(bezel,[d*x,minY+.02,-.86],[d*x,minY+.02,.95],.048);for(let i=0;i<4;i++)bar(bezel,[d*(x-.10),minY+.14,-.92+i*.08],[d*x,minY+.03,-.80+i*.08],.026)}
  if(type==='spare'){const z=cap(1,0,1.0)[2];wheel9(0,1.02,z+.10,.37,.105,bezel,paint)}
  if(type==='bull'){for(const x of [-.36,.36])bar(graphite,[x,minY+.05,-Z0-sp.nose-.09],[x,belt(-Z0)-.12,-Z0-sp.nose-.07],.030);for(const y of [minY+.12,.62,.84])bar(graphite,[-.60,y,-Z0-sp.nose-.07],[.60,y,-Z0-sp.nose-.07],.026)}
  if(type==='lightbar'){const p=cabin(0,1,1);box(joint,0,p[1]+.09,p[2]+.10,1.25,.09,.09);for(let i=-4;i<=4;i++)box(led,i*.13,p[1]+.09,p[2]+.05,.10,.06,.01)}
  if(type==='fin'){sheet(paint,16,4,(u,v)=>{const z=mix(topR-.1,zR-.12,u),p=pane(1,0,Dt(1-(z-topR)/(rear-topR),0,1));return [0,mix(p[1]-.02,p[1]+.02+a*ze(Ke*u*.5)**1.2,v),z]})}
  if(type==='wood')for(const d of sides){const W=skinOf(0x7d4f2a),E=skinOf(0xcaa56e);sheet(W,40,5,(u,v)=>{const z=mix(-1.86,Z0-.02,u),k1=ot(ot(z)-1.48)<ax+.03?tire+arch+.035:minY+.20,y=mix(jt(k1,belt(z)-.2),belt(z)-.17,v);return [d*(sideX(z,y)+.004),y,z]});for(const e of [0,1])run(E,(u,r)=>{const z=mix(-1.86,Z0-.02,u),k1=ot(ot(z)-1.48)<ax+.03?tire+arch+.035:minY+.20,y=(e?belt(z)-.17:jt(k1,belt(z)-.2))+r;return [d*(sideX(z,y)+.009),y,z]},.026,60)}
  if(type==='twotone')for(const d of sides){sheet(skinOf(a),44,6,(u,v)=>{const z=mix(-.2,Z0,u),lo=mix(belt(z)-.02,tire+arch+.05,smooth(-.2,1.0,z)),y=mix(lo,belt(z)-.015,v);return [d*(sideX(z,y)+.004),y,z]});run(bezel,(u,r)=>{const z=mix(-1.9,Z0,u),y=(z<-.2?belt(z)-.09-.0*z:mix(belt(z)-.02,tire+arch+.05,smooth(-.2,1.0,z)))+r;return [d*(sideX(z,y)+.010),y,z]},.018,60)}
  if(type==='spear')for(const d of sides)run(bezel,(u,r)=>{const z=mix(-Z0,Z0,u),y=belt(z)-a+r;return [d*(sideX(z,y)+.008),y,z]},b??.018,50);
  if(type==='bed'){const y0=.66,z0=rear+.12,z1=zR-.10;box(graphite,0,y0,(z0+z1)/2,1.56,.06,z1-z0);for(let i=-6;i<=6;i++)box(joint,i*.115,y0+.035,(z0+z1)/2,.05,.02,z1-z0-.05);
    for(const d of sides){sheet(graphite,24,4,(u,v)=>{const z=mix(rear,z1,u);return [d*mix(sideX(z,belt(z))-.10,.80,smooth(0,.3,v)),mix(belt(z)+.012,y0,v),z]});sheet(paint,30,2,(u,v)=>{const z=mix(rear,z1+.04,u),x=outline(1,z,belt(z));return [d*mix(x,x-.11,v),belt(z)+.014*ze(Ke*v),z]});box(graphite,d*.69,.79,1.48,.24,.24,.92/zs)}
    sheet(paint,30,3,(u,v)=>{const s=(2*u-1)*.93,p=cap(1,s,sp.lipR,-.10*v);return [p[0],top(1,s)+.010*ze(Ke*v),p[2]]});sheet(graphite,20,3,(u,v)=>{const s=(2*u-1)*.90,p=cap(1,s,mix(sp.lipR,y0,v),-.10);return p});
    sheet(paint,20,4,(u,v)=>{const q=2*u-1,p=pane(1,q,0);return [p[0],mix(y0,p[1]+.02,v),p[2]+.02]})}
  if(type==='rollbar')for(const d of sides){bar(graphite,[d*.70,belt(1.2),rear+.16],[d*.62,roof-.05,rear+.12],.035);bar(graphite,[d*.62,roof-.05,rear+.12],[d*.66,belt(1.8)+.02,rear+.95],.030);if(d>0)bar(graphite,[-.62,roof-.05,rear+.12],[.62,roof-.05,rear+.12],.035)}
  if(type==='humps')for(const d of sides)oval(paint,d*.40,belt(rear)+.02,rear+.18,.20,.13,.42);
  if(type==='intake')for(const d of sides)sheet(joint,8,6,(u,v)=>{const z=mix(.62,1.02,u),top1=belt(z)-.10,y=mix(minY+.24,top1,v);return [d*(sideX(z,y)+.006-.05*(1-u)),y,z]});
  if(type==='engine'){for(let i=0;i<5;i++)sheet(joint,10,1,(u,v)=>{const p=pane(1,mix(-.62,.62,u),mix(.18+i*.14,.24+i*.14,v));return [p[0],p[1]+.012,p[2]+.012]})}
  if(type==='slide')for(const d of sides){run(joint,(u,r)=>{const z=mix(-.55,1.75,u),y=belt(z)-.22+r;return [d*(sideX(z,y)+.004),y,z]},.014,30);run(joint,(u,r)=>{const z=-.55+r,y=mix(minY+.06,belt(z),u);return [d*(sideX(z,y)+.003),y,z]},.009)}
  if(type==='label')for(const d of sides)label(j(a,b,c),d*(cabin(.62,.45,1)[0]+.03),roof*.5+belt(0)*.5+.02,.62,2.1,.5,d*Ke/2);
  if(type==='steps')for(const d of sides)bar(a==='gold'?tone(0xd6a43e,.25,.9):a==='chrome'?bezel:graphite,[d*(sp.w-.01),minY-.03,-.98],[d*(sp.w-.01),minY-.03,.98],.045);
  if(type==='hoodMetal')strip(bezel,-.42,.42,.02,.98,()=>.005,12,20);
  if(type==='mascot'){const p=bonnet(0,.02);bar(bezel,[0,p[1],p[2]],[0,p[1]+.10,p[2]+.05],.012)}
  if(type==='fog'){for(const s of [-.22,-.075,.075,.22]){const p=cap(F,s,.47,.05);oval(joint,p[0],.47,p[2],.082,.082,.04);oval(bulbHC,p[0],.47,p[2]-.026,.064,.064,.024)}}
  const gold=()=>tone(0xd6a43e,.24,.9),yR=()=>top(1,0),side9=(d,z,y,o=0)=>[d*(sideX(z,y)+o),y,z];
  if(type==='ducktail'){sheet(paint,40,5,(u,v)=>{const s=(2*u-1)*.90,p=cap(1,s,sp.lipR-.02,mix(-.26,.05,v));return [p[0],top(1,s)+.004+a*v**2.2*smooth(1,.80,ot(2*u-1)),p[2]]});sheet(joint,40,1,(u,v)=>{const s=(2*u-1)*.90,p=cap(1,s,sp.lipR-.02,.05);return [p[0],top(1,s)+mix(-.02,.004+a*smooth(1,.80,ot(2*u-1)),v),p[2]]})}
  if(type==='louvers')for(let i=0;i<6;i++){const v0=.12+i*.135;sheet(joint,16,2,(u,v)=>{const p=pane(1,mix(-.90,.90,u),v0+.11*v);return [p[0],p[1]+.050*(1-v)+.006,p[2]+.030*(1-v)+.008]})}
  if(type==='pins')for(const d of sides)for(const v of [.12]){const p=bonnet(d*.60,v);oval(bezel,p[0],p[1]+.006,p[2],.034,.010,.034);bar(bezel,[p[0],p[1],p[2]],[p[0],p[1]+.035,p[2]],.007)}
  if(type==='gills')for(const d of sides)for(let i=0;i<a;i++){const z=b+i*.075,y0=minY+.24,y1=jt(belt(z)-.12,minY+.24+(a===1?.42:.26));run(joint,(u,r)=>{const y=mix(y0,y1,u),z1=z+r+.05*u;return side9(d,z1,y,.004)},c*.55,8);run(sp.chrome?bezel:darkChrome,(u,r)=>{const y=mix(y0,y1,u),z1=z-.024+r+.05*u;return side9(d,z1,y,.012)},.010,8)}
  if(type==='boards')for(const [d,col] of [[-1,a],[1,b]]){const y=roof+.17,x=d*.30;oval(tone(col,.25),x,y,.55,.26,.040,1.25);oval(tone(d<0?0x12909e:0xfff4dc,.3),x,y+.012,.55,.045,.036,1.20);box(joint,x,y+.085,1.60,.018,.13,.16);for(const z of [-.05,1.15])box(joint,x,y+.03,z,.56,.035,.045)}
  if(type==='woodgate'){const W=skinOf(0x7d4f2a),E=skinOf(0xcaa56e);patch(W,1,-.74,.74,.66,.88,.006,{r:.02,nu:40});line(E,1,round(-.75,.75,.65,.89,.02),.026,.012,true)}
  if(type==='landau')for(const d of sides){const q=v=>cabin(mix(.86,.93,v),mix(.22,.72,v),d);const P=[0,.25,.5,.75,1].map(v=>{const p=q(v);return [p[0]+d*.016,p[1]+.05*ze(v*2*Ke)*.5,p[2]]});for(let i=0;i<4;i++)bar(bezel,P[i],P[i+1],.012);oval(bezel,...P[2],.012,.034,.034)}
  if(type==='ladders'){for(const d of sides)for(const z of [rear+.22,zR-.18])bar(graphite,[d*.80,belt(z),z],[d*.70,roof+.12,z],.030);for(const z of [rear+.22,zR-.18])bar(graphite,[-.74,roof+.12,z],[.74,roof+.12,z],.028);for(const d of sides)bar(graphite,[d*.70,roof+.12,topF-.05],[d*.70,roof+.12,zR-.10],.028);const L=tone(0xd9a531,.5);for(const x of [.08,.50])box(L,x,roof+.19,.62,.045,.07,2.9);for(let i=0;i<9;i++)box(L,.29,roof+.19,-.66+i*.32,.42,.030,.045)}
  if(type==='bricks'){const c1=[tone(0xa8472c,.95),tone(0x8f3a24,.95),tone(0xbb5a38,.95)];let n=0;for(let y=0;y<6;y++)for(let x=-3;x<=3;x++)for(let z=0;z<3;z++)if(!(y===5&&(x+z)%3===0))box(c1[n++*7%3],x*.165+(y%2)*.05,.74+y*.105,1.22+z*.235,.155,.095,.222)}
  if(type==='toolbox'){box(bezel,0,belt(1)+.02,rear+.26,1.62,.26,.36);box(joint,0,belt(1)+.06,rear+.075,.12,.05,.02)}
  if(type==='stacks')for(const d of sides){bar(bezel,[d*.72,.8,rear+.12],[d*.72,roof+.16,rear+.12],.050);bar(joint,[d*.72,roof+.10,rear+.12],[d*.72,roof+.166,rear+.12],.040)}
  if(type==='winch'){const z=-Z0-sp.nose-.10;box(graphite,0,.60,z,.50,.12,.10);bar(tone(0xc9a53a,.4,.6),[-.17,.60,z-.05],[.17,.60,z-.05],.045);bar(bezel,[0,.56,z-.10],[0,.46,z-.12],.018)}
  if(type==='hazard'){const n=13,e=a,y=b,h=c;for(let i=0;i<n;i++){const s0=mix(-.93,.93,i/n),s1=mix(-.93,.93,(i+1)/n);sheet(i%2?tone(0xf2b81e,.6):joint,4,1,(u,v)=>cap(e,mix(s0,s1,u)+(v-.5)*.05,y+(v-.5)*h,.104))}}
  if(type==='boat')sheet(tone(0x0e0f16,.35),20,3,(u,v)=>{const p=deck(mix(-.20,.20,u)*(1-.5*v),mix(.04,.98,v));return [p[0],p[1]+.006,p[2]]});
  if(type==='adboard'){const y=roof+.20,z=(topF+topR)/2+.20;box(joint,0,y-.06,z,.10,.10,1.05);for(const d of sides){label(j('RIDE THE JACK','#101114','#ffc21a'),d*.205,y+.13,z,1.30,.34,d*Ke/2)}box(tone(0x101114),0,y+.13,z,.38,.36,1.34)}
  if(type==='guards'){for(const x of [-.34,.34]){const b9=(a<0?sp.F:sp.T).bumper,p=cap(a,x,b9[0],b9[2]+.02);box(joint,p[0],b9[0]+.03,p[2],.07,b9[1]+.13,.07)}}
  if(type==='whip'){const x=a,z=Z0+.10;bar(joint,[x,belt(z),z],[x,belt(z)+.05,z],.018);bar(graphite,[x,belt(z),z],[x*1.02,belt(z)+.95,z+.30],.006)}
  if(type==='beacons'){const p=cabin(0,1,1);box(joint,0,p[1]+.05,p[2]+.26,1.1,.045,.16);for(const x of [-.42,0,.42]){oval(tone(0xffa21c,.15),x,p[1]+.11,p[2]+.26,.085,.065,.075)}}
  if(type==='railgold')for(const d of sides){const A0=cabin(.16,1,d),B0=cabin(.94,1,d),i=.07;bar(gold(),[A0[0]-d*i,A0[1]+.06,A0[2]],[B0[0]-d*i,B0[1]+.07,B0[2]],.020)}
  if(type==='towhook'){const z=zR;box(joint,0,.36,z+.05,.16,.12,.16);bar(tone(0xf2b81e,.35),[0,.36,z+.10],[0,.36,z+.24],.035);oval(tone(0xf2b81e,.35),0,.43,z+.24,.045,.060,.045)}
  if(type==='rearladder'){const z0=zR+.02;for(const x of [.36,.60])bar(gold(),[x,.55,z0+.03],[x*.95,roof-.04,rear-.0+.10],.018);for(let i=0;i<5;i++){const t=i/4.6;bar(gold(),[.36,mix(.60,roof-.10,t),mix(z0+.03,rear+.11,t)],[.60,mix(.60,roof-.10,t),mix(z0+.03,rear+.11,t)],.013)}}
  if(type==='visor'){const p=cabin(0,1,1);sheet(sp.fin?tone(0xf3ede0,.3):paint,26,4,(u,v)=>{const q=2*u-1,c0=pane(-1,q,.97);return [c0[0]*1.02,c0[1]+.035-.075*v,c0[2]-.24*v]});run(bezel,(u,r)=>{const q=2*u-1,c0=pane(-1,q,.97);return [c0[0]*1.02,c0[1]-.040+r,c0[2]-.243]},.022,20)}
  if(type==='aerials')for(const d of sides){const z=Z0+.30;oval(bezel,d*.66,belt(z)+.01,z,.030,.020,.030);bar(bezel,[d*.66,belt(z),z],[d*.70,belt(z)+.62,z+.52],.007)}
  if(type==='spots')for(const d of sides){const p=cabin(.02,.12,d);const x=p[0]+d*.10,y=p[1]+.05+a*.4,z=p[2]-.04;bar(bezel,[p[0],y-.05,z+.05],[x,y,z],.012);oval(bezel,x,y,z,.075,.075,.085);oval(lens,x,y,z-.060,.062,.062,.034);oval(bulbHC,x,y,z-.088,.024,.024,.010)}
  if(type==='joystick'){const p=pane(1,.0,1),z=topR-.10;bar(bezel,[0,p[1]-.02,z],[0,p[1]+.16,z],.016);oval(tone(0x26e0ee,.15),0,p[1]+.20,z,.060,.060,.060)}
  if(type==='cladding')for(const d of sides){sheet(tone(a,.75),30,3,(u,v)=>{const z=mix(-1.48+ax,1.48-ax,u);return side9(d,z,mix(minY+.01,minY+.17,v),.016*ze(Ke*Dt(v,.12,.88)))});for(const mid of [-1.48,1.48])sheet(tone(a,.75),30,3,(u,v)=>{const r1=arch-.01+v*.085,z=mid+r1/zs*wt(Ke*u),y=tire+r1*ze(Ke*u);return side9(d,z,lt(y,minY),.018*ze(Ke*Dt(v,.1,.9))+.004)})}
  if(type==='sideshade')for(const d of sides)for(let i=0;i<4;i++)sheet(joint,3,8,(u,v)=>{const p=cabin(.585+i*.042+.034*u-.045*v,mix(.10,.80,v),d);return [p[0]+d*(.010+.030*(1-u)),p[1],p[2]]});
  if(type==='cage'){for(const d of sides){bar(tone(0xf2f4f6,.4),[d*.60,.70,.72],[d*.52,roof-.06,.52],.022);bar(tone(0xf2f4f6,.4),[d*.52,roof-.06,.52],[d*.60,.95,1.30],.022)}bar(tone(0xf2f4f6,.4),[-.52,roof-.06,.52],[.52,roof-.06,.52],.022);bar(tone(0xf2f4f6,.4),[-.60,.72,.72],[.52,roof-.06,.52],.018)}
  if(type==='popups')for(const d of sides){const p=bonnet(d*.66,.20);box(paint,p[0],p[1]+.055,p[2]+.02,.34,.115,.20);box(joint,p[0],p[1]+.058,p[2]-.082,.315,.092,.012);box(lens,p[0],p[1]+.058,p[2]-.092,.285,.074,.014);oval(bulbHC,p[0]-.07,p[1]+.058,p[2]-.100,.026,.026,.010);oval(bulbHC,p[0]+.07,p[1]+.058,p[2]-.100,.026,.026,.010)}
  if(type==='strakes')for(const d of sides)for(let i=0;i<5;i++)run(joint,(u,r)=>{const z=mix(-.42,.98,u),y=minY+.20+i*.085+r;return side9(d,z,y,.006+.030*smooth(0,.8,u))},.030,22);
  if(type==='scoopRoof'){const z=(topF+topR)/2-.05;sheet(paint,12,8,(u,v)=>{const q=2*u-1,h=.095*(1-ot(q)**4)*(1-v)**.7;return [q*.20,roof+.040+h,z-.16+v*.50]});box(joint,0,roof+.075,z-.150,.33,.065,.02)}
  if(type==='speakers'){const z=rear-.02;for(const [x,y,r] of [[-.42,1.52,.30],[.42,1.52,.30],[-.42,1.93,.13],[.42,1.93,.13],[0,1.93,.13]]){const k9=Dt((y-belt(2))/(roof-belt(2)),0,1),zz=mix(rear,topR,k9)+.10;oval(bezel,x,y,zz,r*1.10,r*1.10,.05);oval(joint,x,y,zz+.026,r,r,.05);oval(tone(0xffd35a,.5),x,y,zz+.045,r*.72,r*.72,.045);oval(joint,x,y,zz+.066,r*.62,r*.62,.045);oval(bezel,x,y,zz+.092,r*.24,r*.24,.035)}}
  if(type==='horns')for(const d of sides){const y=roof+.13,z=topF+.36;for(let i=0;i<5;i++)oval(i===4?joint:tone(0xe9e6dc,.4),d*.45,y,z-i*.075,.055+i*.030,.055+i*.030,.045);bar(joint,[d*.45,roof,z],[d*.45,y,z],.030)}
  if(type==='porthole')for(const d of sides){const z=1.62,q=cabin(.86,.42,d);oval(bezel,q[0]+d*.008,q[1],q[2],.022,.185,.185);oval(tone(0x0b1524,.05,.6),q[0]+d*.018,q[1],q[2],.022,.150,.150)}
  if(type==='doublewing'){const y=top(1,0)+a,w=b,z=zR-.12;for(const [h,l] of [[0,.30],[.15,.20]]){sheet(graphite,18,4,(u,v)=>[(2*u-1)*w,y+h+.035*v-.02*(2*u-1)**2,z-l*.5+l*v])}for(const d of sides){box(tone(0x1ce6cf,.3),d*w,y+.055,z,.020,.30,.40);bar(bezel,[d*w*.5,top(1,.4)-.02,z-.10],[d*w*.5,y,z],.022)}}
  if(type==='canards')for(const d of sides)for(const [y,l] of [[.34,.30],[.48,.24]])sheet(tone(a,.35),10,2,(u,v)=>{const s=d*mix(.76,.97,u),p=cap(F,s,y+.05*u,mix(.0,.09*ze(Ke*Dt(u,.05,.8)),v));return p});
  if(type==='cooler'){patch(bezel,F,-.46,.46,.255,.41,.020,{r:.01,nu:24});for(let i=0;i<5;i++)line(joint,F,[[-.45,.275+i*.03],[.45,.275+i*.03]],.008,.026)}
  if(type==='flares')for(const d of sides)for(const mid of [-1.48,1.48]){sheet(tone(a,.55),30,3,(u,v)=>{const r1=arch-.01+v*.10,z=mid+r1/zs*wt(Ke*u),y=tire+r1*ze(Ke*u);return side9(d,z,lt(y,minY),.045*(1-v)**.6+.003)});for(let i=1;i<6;i++){const r1=arch+.062,z=mid+r1/zs*wt(Ke*i/6),y=tire+r1*ze(Ke*i/6);oval(bezel,d*(sideX(z,y)+.030),y,z,.010,.011,.011)}}
  if(type==='snorkel'){const p=cabin(.02,.1,1),q=cabin(.02,.96,1);bar(joint,[p[0]+.07,p[1]-.20,p[2]-.30],[p[0]+.07,p[1],p[2]-.05],.045);bar(joint,[p[0]+.07,p[1],p[2]-.05],[q[0]+.07,q[1]+.10,q[2]-.02],.045);box(joint,q[0]+.07,q[1]+.15,q[2]-.05,.11,.13,.15)}
  if(type==='jerrycans'){for(const x of [-.66,-.47]){box(tone(0xc23a22,.6),x,.94,zR+.10,.15,.44,.16);box(joint,x,1.18,zR+.10,.07,.05,.10)}}
  if(type==='rooftent'){const z=(topF+topR)/2+.35;box(graphite,0,roof+.09,z,1.42,.035,1.75);for(const d of sides)bar(graphite,[d*.70,roof+.17,z-.86],[d*.70,roof+.17,z+.86],.018);box(tone(0xb99a62,.95),0,roof+.21,z+.12,1.22,.21,1.28);for(const q of [-.35,.55])box(joint,0,roof+.215,z+q,1.235,.222,.045)}
  if(type==='pods'){const p=cabin(0,1,1);for(let i=0;i<a;i++){const x=mix(-.52,.52,i/(a-1));oval(joint,x,p[1]+.14,p[2]+.10,.105,.105,.06);oval(tone(b,.2),x,p[1]+.14,p[2]+.055,.085,.085,.03)}}
  if(type==='shovel'){const d=-1,y=belt(0)+.05;bar(tone(0xa07040,.8),[d*(sp.w0+.06),roof-.10,-.5],[d*(sp.w0+.06),roof-.10,.75],.018);box(bezel,d*(sp.w0+.06),roof-.10,.90,.020,.17,.28)}
  if(type==='turbine'){const z=zR,y=.50;const R9=(m9,...a)=>tube(m9,0,y,z,...a);R9(bezel,.20,-.10,.205,.06);R9(bezel,.205,.06,.175,.075);R9(joint,.175,.075,.15,-.05);R9(tone(0x3a8cff,.3),.15,-.01,.125,-.01);R9(joint,.15,-.03,0,-.03);R9(bezel,.055,-.03,.0,.10);for(let i=0;i<12;i++){const a9=i*Ke/6;bar(bezel,[.045*wt(a9),y+.045*ze(a9),z+.005],[.15*wt(a9),y+.15*ze(a9),z+.030],.007)}}
  if(type==='naca')for(const d of sides)sheet(joint,8,6,(u,v)=>{const z=mix(.10,.86,u),y=minY+.36+(v-.5)*.24*smooth(0,.9,u);return side9(d,z,y,.004)});
  if(type==='flags')for(const d of sides){const p=bonnet(d*.82,.10);bar(bezel,p,[p[0],p[1]+.34,p[2]],.008);sheet(tone(d<0?0x7a1626:0xe8c25a,.7),8,3,(u,v)=>[p[0]+.012*ze(u*7),p[1]+.335-.15*v,p[2]+.26*u]);oval(gold(),p[0],p[1]+.35,p[2],.013,.013,.013)}
  if(type==='curtains')for(const d of sides)sheet(tone(0x5e1420,.9),24,4,(u,v)=>{const p=cabin(mix(.67,.92,u),mix(.12,.95,v),d);return [p[0]-d*(.05+.012*ze(u*60)),p[1],p[2]]});
  if(type==='trunk'){const z=zR+.02,H9=tone(0x5b3018,.7);bar(bezel,[-.56,.62,z],[-.56,.62,z+.30],.014);bar(bezel,[.56,.62,z],[.56,.62,z+.30],.014);box(bezel,0,.615,z+.12,1.14,.022,.30);box(H9,0,.79,z+.14,1.10,.32,.26);for(const x of [-.32,.32]){box(tone(0x2c160a,.8),x,.79,z+.14,.06,.335,.275);box(gold(),x,.82,z+.283,.05,.05,.012)}for(const x of [-.54,.54])for(const y of [.65,.93])box(gold(),x,y,z+.14,.035,.05,.275)}
  if(type==='coachlamps')for(const d of sides){const p=cabin(.635,.42,d);box(gold(),p[0]+d*.035,p[1],p[2],.05,.14,.06);box(tone(0xffe2a0,.2),p[0]+d*.045,p[1]+.005,p[2],.05,.09,.045)}
  if(type==='strobes')for(const d of sides)for(const s of [.12,.30]){const p=cap(F,d*s,.69,.036);box(tone(d<0?0x1450e0:0xe01020,.2),p[0],.69,p[2],.12,.045,.02)}
  if(type==='partition')for(let i=-6;i<=6;i++)bar(graphite,[i*.075,.95,.52],[i*.065,roof-.08,.50],.006);
  if(type==='headfairing'){const x=-.40;sheet(paint,14,16,(u,v)=>{const q=2*u-1,t=v,z=mix(rear-.02,zR-.12,t),h=.36*(1-t)**1.25*Math.sqrt(lt(0,1-q*q)),y=mix(belt(rear),top(1,.4),t);return [x+q*.23*(1-.45*t),y+h,z]})}
  if(type==='tonneau')sheet(tone(a,.92),12,14,(u,v)=>{const q=mix(.02,.70,u);const z=mix(front+.24,rear,v);return [q,belt(z)+.045+.03*ze(Ke*v)*ze(Ke*u),z]});
  if(type==='strap')for(const x of [-.34,.34])strip(tone(0x7a4320,.8),x-.03,x+.03,.02,.62,()=>.010,2,14);
  if(type==='bonnetvents')for(let i=0;i<8;i++)for(const d of sides)strip(joint,d*.44,d*.66,.30+i*.045,.318+i*.045,()=>.007,3,1);
  if(type==='fuelcap'){const p=deck(.0,.42);oval(bezel,p[0]+.12,p[1]+.02,p[2],.075,.025,.075);oval(joint,p[0]+.12,p[1]+.035,p[2],.045,.018,.045)}
  if(type==='aeroscreen'){for(const d of sides){const p=pane(-1,d*.5,.2);oval(bezel,d*.62,belt(front)+.10,front+.02,.03,.03,.06)}}
  if(type==='rockets')for(const d of sides){const x=outline(1,zR-.30,1.0)-.05,z=zR-.04,y=.70;for(const [r,q,m9] of [[.125,-.16,bezel],[.125,.02,bezel],[.105,.06,redGlass],[.050,.10,bezel]])oval(m9,d*x,y,z+q,r,r,q<0?.22:.05)}
  if(type==='chromegate'){patch(bezel,1,-.56,.56,.70,.80,.008,{r:.03,nu:40});for(let i=-9;i<=9;i++)line(joint,1,[[i*.055,.708],[i*.055,.792]],.006,.014)}
  if(type==='bombs')for(const d of sides){const p=cap(F,d*.36,.42,.12);oval(bezel,p[0],.50,p[2],.075,.075,.11);oval(joint,p[0],.50,p[2]-.09,.035,.035,.03)}
  if(type==='skirtlow')for(const d of sides)run(bezel,(u,r)=>{const z=mix(-1.48+ax,1.48-ax,u),y=minY+.10+r;return side9(d,z,y,.008)},.10,24);
  if(type==='bedspares')for(const d of sides){const z=1.62,y=1.12;wheel9(d*.36,y,z,.42,.12,tone(0xb0763c,.35,.7),bezel,1);tube(tone(0xb0763c,.35,.7),d*.36,y,z,.25,-.125,.0,-.125,1)}
  if(type==='skidplate')sheet(bezel,20,4,(u,v)=>{const p=cap(F,(2*u-1)*.55,mix(.30,.54,v),mix(-.10,.05,v));return p});
  if(type==='shocks')for(const d of sides)for(const z of [-1.62,1.34]){bar(tone(0xe06a1c,.4),[d*.62,.50,z],[d*.58,.98,z+.12],.045);bar(bezel,[d*.62,.42,z],[d*.62,.56,z],.022)}
  if(type==='whipflag'){const z=rear+.30;bar(graphite,[.66,belt(z),z],[.70,roof+1.0,z+.22],.008);sheet(tone(0xff6a1a,.8),6,3,(u,v)=>[.70+.015*ze(u*6),roof+.98-(.20*v)*(1-u*.9)-.10*u,z+.22+.36*u])}
  if(type==='fogcovers'){for(const s of [-.30,-.10,.10,.30]){const p=cap(F,s,.50,.07);oval(joint,p[0],.50,p[2],.096,.096,.05);oval(tone(0xd8ff2a,.35),p[0],.50,p[2]-.030,.084,.084,.022);const q=[p[0],.50,p[2]-.052];box(joint,...q,.10,.014,.006).rotation.z=.78;box(joint,...q,.10,.014,.006).rotation.z=-.78}}
  if(type==='flaps')for(const d of sides)for(const z of [-1.48+ax+.05,1.48+ax+.04])sheet(tone(a,.7),4,3,(u,v)=>[d*mix(.66,1.0,u),mix(minY+.10,.07,v),z+.05*v]);
  if(type==='roofvent'){const z=topF+.24;box(paint,0,roof+.085,z,.36,.085,.24);box(joint,0,roof+.090,z-.121,.31,.055,.006)}
  if(type==='towstrap'){const p=cap(F,.52,.36,.02);box(tone(0xff2a20,.6),p[0],.33,p[2]-.05,.045,.15,.02);const q=cap(1,-.52,.36,.02);box(tone(0xff2a20,.6),q[0],.33,q[2]+.05,.045,.15,.02)}
  if(type==='flushfins')for(const d of sides){const p=cabin(.80,1,d);sheet(paint,16,3,(u,v)=>{const z=mix(topR-.10,zR-.12,u),k9=Dt((z-topR)/(rear-topR),0,1),w=mix(p[0]-.02,sp.w-.17,k9),y=mix(roof-.02,belt(rear)+.02,k9);return [d*w,y+.085*v*ze(Ke*Dt(u,.05,.95)),z]})}
  if(type==='bladeSkirt')for(const d of sides)run(tone(a,.2,.3),(u,r)=>{const z=mix(-1.48+ax+.03,1.48-ax-.03,u);return [d*(sideX(z,minY)+.052),minY-.035+r,z]},.018,20);
  if(type==='spine')strip(joint,-.035,.035,.70,.97,(u,v)=>.012,3,6);
  if(type==='chute'){const z=zR+.06;box(tone(0xc4121e,.85),0,.40,z+.05,.34,.24,.20);box(joint,0,.40,z+.155,.08,.242,.012);box(joint,0,.40,z+.155,.342,.028,.012);bar(bezel,[0,.28,z-.10],[0,.28,z+.12],.022);bar(tone(0xf0f0f0,.8),[.06,.29,z+.16],[.06,.17,z+.17],.010)}
  if(type==='wheelie')for(const d of sides){const x=d*.40,z=zR-.05;bar(bezel,[x,.34,z],[x,.13,z+.42],.020);bar(bezel,[x,.24,z],[x,.13,z+.42],.016);bar(joint,[x-.028,.105,z+.44],[x+.028,.105,z+.44],.062);bar(tone(0xc4121e,.4),[x-.031,.105,z+.44],[x+.031,.105,z+.44],.026)}
  if(type==='redline'){sheet(tone(0xd01624,.35),48,1,(u,v)=>{const p=cap(F,(2*u-1)*.97,minY,mix(.115,.135,v));return [p[0],minY-.018,p[2]]});for(const d of sides)run(tone(0xd01624,.35),(u,r)=>{const z=mix(-1.48+ax,1.48-ax,u);return [d*(sideX(z,minY)+.036),minY-.012+r,z]},.012,16)}
  if(type==='skirtR')for(const d of sides)sheet(paint,20,5,(u,v)=>{const z=mix(1.48-ax,1.48+ax,u),y=mix(tire*.55,tire+arch,v);return [d*(sideX(z,y)+.006),y,z]});
 }

}
