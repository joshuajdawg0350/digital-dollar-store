// Cameras, title shots, crowd and sound. Nothing here changes the simulation.
// How hard this machine is finding it, 0 to 3. People and far detail thin out first; light, shadow and surface stay.
let load62=0;
let camSlope=0,camNear=null,introT=0,camBase=0,camPull=0,camSide=0,camRoll=0,fovNow=58,lastSpeed=0,wreckT=0;
const camNames=['Chase','Bumper','Roof','Cockpit'];
function camera(h){
 const aspect=e.aspect,portrait=aspect<.95;
 if(crashWorld.trial){impactView();return}
 if(proof.on&&!proof.drive){proofView(h);return}
 const p=Mn(),speed=groundSpeedHC(),fast=Dt(speed/88,0,1),clearance=ie?.hcDynamics?.y||0;
 camBase=ot(p.y-camBase)>7?p.y:lerp(camBase,p.y+clearance*.82,1-Math.exp(-h*(clearance>.2?6:9)));
 let focus=p.clone(),fov=portrait?72:56,near=.2,roll=0;
 if(mode==='menu'||mode==='cover'||mode==='select'){
   const c=showCar;focus.copy(c.position);focus.y=.72;
   const a=showYaw+.22*ze(Ae*.23),r=portrait?7.75/aspect*.66:mode==='select'?8.1:Math.max(8.8,12.9/aspect);
   e.position.set(focus.x+ze(a)*r,1.18+.26*ze(Ae*.19),focus.z+wt(a)*r);fov=portrait?49:36;
   if(!portrait&&mode!=='select')focus.add(Ci(-wt(a)*r*.205,.30,ze(a)*r*.205))
 }else if(introT>0){
   // Title shot: low sweep around the car, then up over the block behind it.
   const c=job.car,t=1-introT/3.6,a=-job.side*Ke/2+(job.id%2?1:-1)*(1.5-2.1*t),r=lerp(4.6,7.4,t*t);
   focus.copy(c.position);focus.y=.62+.25*t;e.position.set(c.position.x+ze(a)*r,.55+1.5*t*t,c.position.z+wt(a)*r);fov=portrait?64:lerp(34,46,t)
 }else if(stage==='finish'){
   const d=job.yard;focus=ie.position.clone();focus.y=.8;e.position.set(d.x+2.45,2.08,d.z-d.side*18.8);fov=portrait?53:37
 }else if(stage==='fail'){
   wreckT+=h;const a=(ie?ie.rotation.y:rt)+2.4+wreckT*.35,r=7.5+wreckT;focus.y+=.8;e.position.set(p.x+ze(a)*r,p.y+1.5+wreckT*.9,p.z+wt(a)*r);
   const q=rayHC(focus,e.position,s,ie);if(q)e.position.lerpVectors(focus,q.point,.86);fov=44
 }else if(ie){
   wreckT=0;viewDrag=lt(0,viewDrag-h);if(!viewDrag)camLook=Os(camLook,0,1-Math.exp(-h*5));
   const m=chassis(ie),accel=Dt((nt-lastSpeed)/lt(h,.004),-26,22);lastSpeed=nt;
   // The camera trails the direction of travel, so a slide shows the side of the car.
   const drift=speed>6?Dt(Math.atan2(m.slip,ot(nt))*.55,-.5,.5):0;
   camYaw=Os(camYaw,ie.rotation.y-drift+camLook+(kt.c?Ke:0),1-Math.exp(-h*(7.2+fast*3)));
   // The camera eases with the car. It must not copy every gear change, dip of the nose or seam in the road.
   camSide=lerp(camSide,accel>0?accel*.050:accel*.030,1-Math.exp(-h*2.6));camPull=lerp(camPull,camSide,1-Math.exp(-h*2.6));camSlope=lerp(camSlope,ze(ie.rotation.x),1-Math.exp(-h*5));
   camRoll=lerp(camRoll,Dt((m.turn||0)*nt*.0021,-.055,.055),1-Math.exp(-h*5));
   fov+=25*fast**1.15+(Hs?8:0);roll=camRoll;
   const f=Ci(-ze(camYaw),0,-wt(camYaw)),z=ie.tuneHC.z,tall=lt(0,(ie.roofY||1.45)-1.5);
   focus.y=camBase+1.02;
   if(camMode===3){
     near=.08;ie.shell.updateWorldMatrix(true,false);e.position.copy(Ci(-.401,ie.lineName==='Shuttle'?1.96:1.315+(bodySpec(ie.lineName).seatY||0),-.24+(bodySpec(ie.lineName).seatZ||0)).applyMatrix4(ie.shell.matrixWorld));
     focus.copy(e.position).addScaledVector(f,27);focus.y-=.9-ze(ie.rotation.x)*27;fov+=9
   }else if(camMode===1){
     e.position.copy(p).addScaledVector(Ci(-ze(ie.rotation.y),0,-wt(ie.rotation.y)),2.72*z);e.position.y=p.y+clearance+.62;
     focus.copy(e.position).addScaledVector(Ci(-ze(ie.rotation.y-camLook-(kt.c?Ke:0)),ze(ie.rotation.x),-wt(ie.rotation.y-camLook-(kt.c?Ke:0))),20);fov+=8
   }else{
     const gap=camMode===2?1.6:(portrait?8.4:6.15)*z+fast*.55+camPull,up=camMode===2?2.05+tall:2.42+tall-.52*fast+camLift;
     e.position.copy(focus).addScaledVector(f,-gap);e.position.y=camBase+up;
     const g=focus.clone();g.y=camBase+1.5;const q=rayHC(g,e.position,s,ie);
     const want=q&&['masonry','concrete','steel'].includes(q.kind)?Dt(g.distanceTo(q.point)*.86/g.distanceTo(e.position),.12,1):1;camNear=camNear==null||want<camNear?want:lerp(camNear,want,1-Math.exp(-h*3));if(camNear<.999)e.position.lerpVectors(g,e.position.clone(),camNear);
     e.position.y=lt(e.position.y,groundAt(e.position.x,e.position.z)+.35);
     focus.addScaledVector(f,camMode===2?9:3.4+fast*5);focus.y=camBase+(camMode===2?1.1:1.12)+camSlope*4
   }
   // Road buzz grows with the square of speed.
   const buzz=(fast**2.2*.008+(Hs?.005:0)+(m.flat?.02*fast:0))*(clearance>.1?.1:1);
   e.position.x+=buzz*ze(Ae*71)*wt(Ae*43);e.position.y+=buzz*.8*ze(Ae*93+1);
 }else{
   wreckT=0;const d=Ci(-ze(rt),0,-wt(rt)),side=Ci(wt(rt),0,-ze(rt)),b=p.y;
   focus.y=b+1.46;e.position.copy(focus).addScaledVector(d,-3.28).addScaledVector(side,.74);e.position.y+=.91+un*3;
   const q=rayHC(focus,e.position,s,null);if(q)e.position.lerpVectors(focus,q.point,.88);
   focus.addScaledVector(d,4.2).addScaledVector(side,.56);focus.y+=.65-un*3.5;fov=portrait?73:56
 }
 if(kick>.001){const k=jt(kick,.16);e.position.x+=k*.7*ze(Ae*47);e.position.y+=k*.7*ze(Ae*39);kick*=Math.exp(-9*h)}
 fovNow=introT>0||mode==='menu'||mode==='select'?fov:lerp(fovNow,fov,1-Math.exp(-h*(Hs?9:5)));
 e.fov=jt(portrait?102:98,fovNow);e.near=near;e.lookAt(focus);if(roll)e.rotateZ(roll);e.updateProjectionMatrix();e.updateMatrixWorld()
}
// ---- People. Lofted bodies with jointed arms and legs, eight builds of dress, six heads.
// They walk in their own lanes, stand and talk in groups, and get out of the way.
const crowdN=230,people=[];let crowdLimit=crowdN,crowdParts=null;
// Stack of elliptical rings: [y, half width, half depth, forward offset, colour?]
function ringBody(rings,n=12,dye=null){
 const p=[],c=[],ix=[];for(const [y,w,d,z=0,col=0xffffff] of rings){const t=tintOf(col);for(let i=0;i<=n;i++){const a=i/n*2*Ke,q=ot(wt(a))**.94*Math.sign(wt(a)),r=ot(ze(a))**.94*Math.sign(ze(a));p.push(q*w,y,r*d+z);const u=dye?tintOf(dye(q*w,y,r*d+z,col)):t;c.push(u.r,u.g,u.b)}}
 for(let j=1;j<rings.length;j++)for(let i=1;i<=n;i++){const a=j*(n+1)+i,b=a-n-1;if(rings.at(-1)[0]>rings[0][0])ix.push(b-1,a-1,a,b-1,a,b);else ix.push(b-1,a,a-1,b-1,b,a)}
 const g=new $n();g.setAttribute('position',new An(p,3));g.setAttribute('color',new An(c,3));g.setAttribute('uv',new An(new Array(p.length/3*2).fill(0),2));g.setIndex(ix);g.computeVertexNormals();return g
}
function joinGeo(list){const p=[],n=[],c=[],u=[],ix=[];for(const g of list){const o=p.length/3,col=g.attributes.color;for(const v of g.attributes.position.array)p.push(v);for(const v of g.attributes.normal.array)n.push(v);for(const v of g.attributes.uv.array)u.push(v);if(col)for(const v of col.array)c.push(v);else for(let i=0;i<g.attributes.position.count;i++)c.push(1,1,1);for(const v of g.index.array)ix.push(o+v)}
 const g=new $n();for(const [k,v,s1] of [['position',p,3],['normal',n,3],['color',c,3],['uv',u,2]])g.setAttribute(k,new An(v,s1));g.setIndex(ix);return g}
function dressCloth(m){
 const base=`float a=sin(vR62.y*52.+sin(vR62.x*23.+vR62.y*9.)*1.9+sin(vR62.z*17.)),b=sin(vR62.y*21.-vR62.x*31.);diffuseColor.rgb*=.93+.055*a+.045*b;
 float k=vK62,x=abs(vR62.x),y=vR62.y;vec3 c=diffuseColor.rgb;bool f=vR62.z<-.02;
 if(k>.5&&k<1.5){if(f){if(x<(y-1.12)*.30)c*=.62;if(x<(y-1.16)*.24)c=vec3(.72,.70,.66)*(.9+.1*a);if(x<.005&&y<1.14)c*=.35;if(abs(x-.095)<.036&&abs(y-1.0)<.005)c*=.4;}if(y<.905)c=vec3(.045,.036,.03);}
 else if(k>1.5&&k<2.5){if(y>1.452)c*=.62;if(y<.872)c*=.75;if(f&&mod(floor(vR62.y*0.+k),2.)<1.&&abs(length(vec2(vR62.x,y-1.25))-.042)<.010)c=mix(c,vec3(.8),.8);if(abs(y-1.13)<.022||abs(y-1.07)<.010)c=mix(c,vec3(.75,.73,.68),.55);}
 else if(k>2.5&&k<3.5){if(f){if(x<(y-1.14)*.28)c*=.55;if(x<(y-1.19)*.20)c=vec3(.62,.58,.52);if(abs(vR62.x-.014)<.004)c*=.35;for(int i=0;i<4;i++)if(length(vec2(vR62.x-.034,y-.80-float(i)*.13))<.009)c=vec3(.03);}if(abs(y-1.02)<.020)c=f&&x<.022?vec3(.5,.38,.16):c*.38;}
 else if(k>3.5&&k<4.5){if(abs(y-1.06)<.016)c*=.4;c*=.90+.10*smoothstep(-.3,.3,sin(atan(vR62.x,vR62.z)*13.))*step(y,1.0)+.0;if(y<.515)c*=.7;}
 else if(k>4.5){if(f){float e=.120-(y-.94)*.28;if(y>.94&&y<1.10&&x<e&&!(y>.947&&y<1.093&&x<e-.007))c*=.45;if(abs(x-.030)<.004&&y>1.25&&y<1.43)c=vec3(.75);if(x<.004)c*=.5;}if(y<.895)c*=.65;}
 diffuseColor.rgb=c;`;
 ribbed(m,base);const go=m.onBeforeCompile;m.onBeforeCompile=sh=>{go(sh);sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying float vK62;').replace('#include <begin_vertex>','#include <begin_vertex>\nvK62=uv.x;');sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying float vK62;')}
}
function buildCrowd(){
 const cloth=new Vn({vertexColors:true,roughness:.86}),skin=new Vn({vertexColors:true,roughness:.58}),hairM=new Vn({vertexColors:true,roughness:.8,side:Kn}),W=0xffffff,ball=new g0(1,6,5);cloth.userData.kind='cloth';dressCloth(cloth);
 crowdParts={sets:[],skinMat:skin};
 const wearOf=i=>i%5,styleOf=i=>wearOf(i)===3?1+(i%2)*4:[0,3,4,0,2,5,0,1][(i*3+wearOf(i))%8],tally=f=>{const n={};for(let i=0;i<crowdN;i++)n[f(i)]=(n[f(i)]||0)+1;return n},nWear=tally(wearOf),nStyle=tally(styleOf),nBag=tally(i=>+(i%7===2))[1];
 const make=(name,geo,mat,count=crowdN)=>{const m=new as(geo,mat,count);m.castShadow=true;m.receiveShadow=true;m.frustumCulled=false;m.name=name;s.add(m);crowdParts.sets.push(m);return m};
 const part=(parts)=>shapeOf(parts);
 // Torsos: jacket, tee, long coat, dress, hoodie. Belt line and collar are part of the loft.
 // Collar, zip, belt and pockets are dyed in by the cloth shader, keyed by the garment number in uv.x.
 const wearing=(k,g)=>{const u=g.attributes.uv.array;for(let i=0;i<u.length;i+=2)u[i]=k;return g};
 const torso=[
  wearing(1,ringBody([[.87,.166,.120],[.98,.168,.122],[1.12,.158,.116],[1.26,.182,.130],[1.36,.204,.128],[1.415,.196,.118],[1.455,.150,.100],[1.485,.098,.082],[1.52,.064,.066]],18)),
  wearing(2,ringBody([[.86,.160,.112],[.98,.157,.110],[1.12,.150,.107],[1.27,.176,.122],[1.36,.196,.118],[1.41,.188,.108],[1.45,.140,.092],[1.478,.082,.074]],18)),
  wearing(3,ringBody([[.52,.212,.150],[.75,.188,.136],[.98,.168,.122],[1.12,.164,.120],[1.27,.190,.132],[1.36,.210,.128],[1.42,.200,.118],[1.46,.152,.104],[1.49,.105,.090],[1.545,.085,.080]],18)),
  wearing(4,ringBody([[.50,.225,.180],[.70,.198,.156],[.92,.164,.122],[1.06,.126,.094],[1.20,.146,.112,-.012],[1.31,.160,.118,-.014],[1.39,.166,.102],[1.435,.120,.086],[1.462,.072,.066]],18)),
  joinGeo([wearing(5,ringBody([[.86,.176,.126],[.95,.184,.134],[1.12,.178,.130],[1.27,.194,.138],[1.36,.208,.132],[1.42,.196,.120],[1.465,.146,.108],[1.52,.098,.094]],18)),ringBody([[1.43,.13,.08,.055],[1.50,.122,.085,.075],[1.555,.095,.060,.075],[1.58,.05,.03,.07]],14)])
 ].map((g,i)=>make('torso'+i,g,cloth,nWear[i]));
 // Head: skull, jaw, nose, ears, eyes and brow, neck.
 const face=joinGeo([ringBody([[1.44,.050,.052],[1.53,.050,.054,.004],[1.555,.052,.066,-.010],[1.585,.066,.084,-.012],[1.63,.078,.096,-.004],[1.69,.083,.102,.004],[1.745,.078,.098,.008],[1.785,.056,.074,.010],[1.805,.014,.018,.010]],14),part([[ball,0,1.648,-.104,.012,.022,.018,W],[ball,.083,1.652,.004,.011,.024,.015,W],[ball,-.083,1.652,.004,.011,.024,.015,W],[ball,.030,1.676,-.092,.012,.007,.008,0xf2efe8],[ball,-.030,1.676,-.092,.012,.007,.008,0xf2efe8],[ball,.030,1.676,-.099,.005,.006,.004,0x18120e],[ball,-.030,1.676,-.099,.005,.006,.004,0x18120e],[A,.031,1.697,-.095,.030,.006,.010,0x3a2a20],[A,-.031,1.697,-.095,.030,.006,.010,0x3a2a20],[A,0,1.612,-.093,.036,.007,.012,0x9a5a50]])]);
 crowdParts.face=make('face',face,skin);
 const crop=[[1.69,.086,.100,.022],[1.735,.089,.107,.014],[1.785,.074,.090,.012],[1.822,.034,.044,.012],[1.828,.004,.004,.012]];
 const hair=[joinGeo([ringBody(crop,14)]),joinGeo([ringBody([[1.46,.075,.030,.075],[1.58,.092,.060,.055],[1.67,.094,.098,.030],[1.74,.092,.110,.014],[1.795,.074,.092,.012],[1.83,.030,.040,.012]],14)]),
  joinGeo([ringBody([[1.66,.108,.112,.030],[1.72,.128,.136,.022],[1.80,.128,.136,.016],[1.87,.090,.098,.012],[1.90,.02,.02,.012]],14)]),
  joinGeo([ringBody([[1.71,.094,.112,.006],[1.76,.096,.114,.006],[1.82,.080,.096,.006],[1.845,.01,.01,.006]],14),part([[A,0,1.722,-.135,.15,.014,.11,W]])]),
  joinGeo([ringBody([[1.735,.150,.170,.004],[1.745,.150,.170,.004]],18),ringBody([[1.74,.092,.110,.006],[1.83,.082,.098,.006],[1.86,.05,.07,.006],[1.862,.01,.01,.006]],14)]),
  joinGeo([ringBody([[1.68,.092,.108,.012],[1.75,.096,.112,.010],[1.82,.078,.092,.010],[1.86,.02,.02,.010]],14),part([[ball,0,1.80,.115,.045,.045,.045,W]])])].map((g,i)=>make('hair'+i,g,hairM,nStyle[i]||1));
 const upper=make('upper',ringBody([[.052,.012,.014,.0],[.044,.034,.038],[.022,.053,.058],[-.01,.061,.066],[-.06,.061,.064],[-.16,.052,.054],[-.285,.044,.046]],9),cloth,crowdN*2),fore=make('fore',ringBody([[.02,.045,.047],[-.10,.042,.044],[-.23,.034,.036]],9),cloth,crowdN*2),hand=make('hand',joinGeo([ringBody([[-.215,.030,.032],[-.265,.034,.040],[-.32,.028,.038],[-.365,.010,.020]],8)]),skin,crowdN*2);
 const thigh=make('thigh',ringBody([[.03,.088,.094],[-.12,.086,.092],[-.28,.070,.076],[-.44,.058,.064]],10),cloth,crowdN*2),shin=make('shin',joinGeo([ringBody([[.02,.058,.064],[-.12,.058,.066,.008],[-.28,.048,.052],[-.41,.046,.050]],10)]),cloth,crowdN*2),shoe=make('shoe',joinGeo([ringBody([[-.475,.048,.135,-.055,0xd8d8d8],[-.455,.050,.138,-.055,0xd8d8d8],[-.45,.047,.130,-.052],[-.41,.046,.075,-.014],[-.375,.040,.046,.004]],12)]),cloth,crowdN*2);
 const bag=make('bag',part([[A,.245,.93,0,.09,.24,.30,W],[A,.19,1.22,0,.016,.44,.022,W,0,.22]]),cloth,nBag);
 Object.assign(crowdParts,{torso,hair,upper,fore,hand,thigh,shin,shoe,bag});
 const tops=[0x8c2f26,0x2f5c78,0xe2dccd,0x23262e,0xc48a2c,0x4a6b48,0x6a4078,0x7f94a2,0xb85a3a,0x1f3d3a,0xd9b8a8,0x51402f],legs=[0x24324a,0x26262a,0x7d6d54,0x3a4654,0x4a3a2e,0x8f8a80],tones=[0x55331f,0x7d4e32,0xa86c48,0xcf9670,0xe2b290,0x3e2416,0xc08058],hairs=[0x14100e,0x2c1c12,0x5a3a20,0x9a7a4a,0x6a6560,0x8a3a1c],caps=[0x8c2f26,0x23262e,0x2f5c78,0xc48a2c,0xe2dccd];
 crowdParts.rings=islands.filter(b=>b.inner.length>2).map(b=>{const pts=b.outer,c=pts.reduce((a,q)=>[a[0]+q[0]/pts.length,a[1]+q[1]/pts.length],[0,0]),r=pts.map(([x,z])=>{const l=Hi(c[0]-x,c[1]-z);return point(x+(c[0]-x)/l*3.6,z+(c[1]-z)/l*3.6)});r.push(r[0].clone());return {path:r,len:distPath(r)}});
 const useT={},useH={};let useB=0;
 for(let i=0;i<crowdN;i++){
  const wear=wearOf(i),style=styleOf(i),o={ring:crowdParts.rings[i%crowdParts.rings.length],m:0,way:Ai()<.5?1:-1,pace:1.05+Ai()*.75,step:Ai()*6,size:.90+Ai()*.17,wide:.94+Ai()*.18,pos:point(0,0),yaw:0,flee:0,off:Ai()*3.4-1.7,wear,style,idle:i%6===0,bag:i%7===2?useB++:-1,sway:Ai()*6};o.slotT=useT[wear]=(useT[wear]??-1)+1;o.slotH=useH[style]=(useH[style]??-1)+1;people.push(o);
  const top=tintOf(tops[(i*7)%12]),leg=tintOf(wear===3?tones[(i*5)%7]:legs[(i*5)%6]),tone=tintOf(tones[(i*5)%7]),h=tintOf(style===3||style===4?caps[i%5]:hairs[(i*3)%6]);
  o.dye={top,leg,tone,hair:h,bag:tintOf(tops[(i*3+4)%12]),fore:wear===1||wear===3?tone:top,shoe:tintOf([0xe8e6e0,0x1c1a1a,0x5a3a24,0x2a2c34][i%4])};
  torso[wear].setColorAt(o.slotT,top);crowdParts.face.setColorAt(i,tone);hair[style].setColorAt(o.slotH,h);if(o.bag>=0)bag.setColorAt(o.bag,tintOf(tops[(i*3+4)%12]));
  for(const e1 of [0,1]){const n=i*2+e1;upper.setColorAt(n,top);fore.setColorAt(n,wear===1||wear===3?tone:top);hand.setColorAt(n,tone);thigh.setColorAt(n,leg);shin.setColorAt(n,leg);shoe.setColorAt(n,tintOf([0xe8e6e0,0x1c1a1a,0x5a3a24,0x2a2c34][i%4]))}
 }
}
// A shot sends everyone nearby running away from it.
function scatter(at,reach=30){for(const o of people){if(!o.live)continue;const d=Un(o.pos,at);if(d<reach&&o.flee<.5){o.flee=1.1;o.run=2.4;o.jx=(o.pos.x-at.x)/(d||1);o.jz=(o.pos.z-at.z)/(d||1)}}}
const joint1=new pn(),jm=joint1.matrix.clone(),jn=joint1.matrix.clone(),nowhere=joint1.matrix.clone().makeTranslation(0,-300,0);
function limb(base,x,y,z,rx,rz,out){joint1.position.set(x,y,z);joint1.rotation.set(rx,0,rz);joint1.updateMatrix();return out.multiplyMatrices(base,joint1.matrix)}
const carsBy=[];
function crowd(h){
 if(proof.freeze)return;
 carsBy.length=0;for(const c of B)if(c.visible&&Un(c.position,e.position)<75)carsBy.push(c);
 if(!crowdParts)return;const p=e.position,car=ie,v=car?nt:0,sn=car?ze(car.rotation.y):0,cs=car?wt(car.rotation.y):0,el=e.matrixWorld.elements,lookX=-el[8],lookZ=-el[10],P=crowdParts;
 // Only people who can be seen are drawn: in front of the lens, or close enough to throw a shadow into the picture.
 const reach=[96,74,54,40][load62],used=new Map();let drawn=0;P.owners??=new Map();
 const put=(set,who,M,tint)=>{const n=used.get(set)||0;used.set(set,n+1);set.setMatrixAt(n,M);let own=P.owners.get(set);if(!own)P.owners.set(set,own=[]);if(own[n]!==who){own[n]=who;set.setColorAt(n,tint);set.instanceColor.needsUpdate=true}};
 for(const [i,o] of people.entries()){
  if(i>=crowdLimit*[1,.8,.6,.4][load62])break;
  if(Un(o.pos,p)>118||!o.live){
   const list=P.rings;for(let n=0;n<14;n++){const r=list[Math.floor(Math.random()*list.length)],m=Math.random()*r.len,q=atPath(r.path,m);if(Un(q,p)<112&&(Un(q,p)>42||!o.live)&&(n>9||!o.live||(q.x-p.x)*lookX+(q.z-p.z)*lookZ>0)){o.ring=r;o.m=m;o.pos.copy(q);o.live=true;o.flee=o.run=0;o.dx=o.dz=0;break}}
   if(!o.live||Un(o.pos,p)>118){o.pos.set(0,-90,0);o.live=false}
  }
  if(!o.live)continue;
  let walk=1;
  if(car&&ot(v)>7){const dx=o.pos.x-car.position.x,dz=o.pos.z-car.position.z,f=-(dx*sn+dz*cs)*Math.sign(v),l=dx*cs-dz*sn;if(o.flee<=0&&f>-3&&f<4+ot(v)*.55&&ot(l)<4.4){o.flee=1.5;const d=(l>=0?1:-1);o.jx=cs*d;o.jz=-sn*d}}
  if(o.run>0){o.run-=h;o.dx+=o.jx*4.6*h;o.dz+=o.jz*4.6*h;walk=0;o.yaw=Os(o.yaw,hi(-o.jx,-o.jz),1-Math.exp(-h*12))}
  else if(o.flee>0){const sp=o.flee>.95?6.4:2.2;o.dx+=o.jx*sp*h;o.dz+=o.jz*sp*h;walk=0;o.yaw=hi(-o.jx,-o.jz)}
  else{o.dx*=Math.exp(-h*.5);o.dz*=Math.exp(-h*.5)}o.flee=lt(0,o.flee-h);
  const still=o.idle&&walk;if(walk&&!still)o.m=(o.m+o.way*o.pace*h+o.ring.len)%o.ring.len;
  const a=atPath(o.ring.path,o.m),nx=a.x+o.dx+o.off,nz=a.z+o.dz+o.off*(i%2?1:-1);
  if(still)o.yaw=Os(o.yaw,o.sway+.5*ze(Ae*.21+i),1-Math.exp(-h*2));else if(walk&&Hi(nx-o.pos.x,nz-o.pos.z)>1e-4)o.yaw=Os(o.yaw,hi(-(nx-o.pos.x),-(nz-o.pos.z)),1-Math.exp(-h*8));
  o.pos.set(nx,.07,nz);
  if(car){const dx=o.pos.x-car.position.x,dz=o.pos.z-car.position.z,f=dx*sn+dz*cs,l=dx*cs-dz*sn;if(ot(f)<3&&ot(l)<1.7){const g=(l>=0?1:-1)*(1.75-ot(l));o.dx+=cs*g;o.dz-=sn*g}}
  // Nobody shares space with a car, moving or parked. Out by the nearest flank, never over the top.
  let grounded=false;for(const c of carsBy){const dx=o.pos.x-c.position.x,dz=o.pos.z-c.position.z;if(ot(dx)>4||ot(dz)>4)continue;const a=c.rotation.y,cs2=wt(a),sn2=ze(a),l=dx*cs2-dz*sn2,f=dx*sn2+dz*cs2,L=2.62*(c.tuneHC?.z||1);
   if(ot(f)<L+.3&&ot(l)<1.42){grounded=true;const g=(l>=0?1:-1)*(1.45-ot(l));o.pos.x+=cs2*g;o.pos.z-=sn2*g;o.dx+=cs2*g;o.dz-=sn2*g}}
  // Nobody walks through the player, or into the lens behind him.
  if(!ie&&ee.visible)for(const [qx,qz,R] of [[ee.position.x,ee.position.z,1.25],[p.x,p.z,2.6],[(ee.position.x+p.x)/2,(ee.position.z+p.z)/2,1.3]]){const dx=o.pos.x-qx,dz=o.pos.z-qz,d=Hi(dx,dz);if(d<R){const g=(R-d)/(d||1);o.pos.x+=dx*g;o.pos.z+=dz*g;o.dx+=dx*g;o.dz+=dz*g}}
  const running=o.run>0||o.flee>0;o.step+=h*(still?0:o.pace*4.4*(running?2.5:1));
  const dive=!grounded&&o.flee>.95&&!(o.run>0)?ze((1.5-o.flee)/.55*Ke):0,amp=still?0:running?1.55:1,w=ze(o.step),lift=still?.004*ze(Ae*1.7+i):ot(wt(o.step))*.022*amp;
  tmp.position.set(o.pos.x,o.pos.y+dive*.55+lift,o.pos.z);tmp.rotation.order='YXZ';tmp.rotation.set(-dive*.95-(running?.16:.02),o.yaw,still?0:w*.018);tmp.scale.set(o.size*o.wide,o.size,o.size*o.wide);tmp.updateMatrix();tmp.rotation.order='XYZ';
  const M=tmp.matrix;const vx=o.pos.x-p.x,vz=o.pos.z-p.z,vd=Hi(vx,vz);if(vd>9&&(vd>reach||vx*lookX+vz*lookZ<vd*.30))continue;const far=vd>34,D=o.dye;put(P.torso[o.wear],i,M,D.top);put(P.hair[o.style],i,M,D.hair);put(P.face,i,M,D.tone);if(o.bag>=0)put(P.bag,i,M,D.bag);
  const talk=still&&i%12===0;
  for(const [n,e1] of [[1,0],[-1,1]]){
   const id=i*2+e1,D=o.dye,sw=w*n*amp,arm=dive?2.4:talk&&n>0?.9+.25*ze(Ae*3+i):sw*-.48,bend=dive?.2:talk&&n>0?1.2:.18+(running?1.25:.18+.14*lt(0,sw));
   limb(M,n*.196,1.385,0,arm,n*.085,jm);put(P.upper,id,jm,D.top);limb(jm,0,-.285,0,bend,0,jn);put(P.fore,id,jn,D.fore);if(!far)put(P.hand,id,jn,D.tone);
   const hip=dive?-.5*n:sw*(o.wear===2||o.wear===3?.27:.46),knee=dive?-.9:still?-.02:-lt(0,ze(o.step*1+(n>0?0:Ke)+1.9))*.82*amp;
   limb(M,n*.088,.895,0,hip,0,jm);put(P.thigh,id,jm,D.leg);limb(jm,0,-.43,0,knee,0,jn);put(P.shin,id,jn,D.leg);put(P.shoe,id,jn,D.shoe)
  }
 }
 for(const m of P.sets){const n=used.get(m)||0;m.count=n;m.visible=n>0;if(m.instanceMatrix.addUpdateRange){m.instanceMatrix.clearUpdateRanges();m.instanceMatrix.addUpdateRange(0,n*16)}m.instanceMatrix.needsUpdate=true}
}
// ---- Sound. A cross-plane V8 from three detuned saws and a half-order square through a
// drive stage, plus wind, tires, sirens with distance and Doppler, rotor and radio.
let mix=null;
// ---- Directional sound. The ears are the camera. Every siren, engine, rotor, crash and gunshot has a place in the city:
// left, right, ahead, behind and overhead. Walls between you and it dull it, distance thins it, and closing speed bends its pitch.
let earMode=-1,krOut=null;const earNames=['Speakers','Headphones 3D','Mono'];
const ears=()=>earMode<0?(onTV?0:1):earMode;
function placed(ref=10,roll=1.15){const p=audioCtx.createPanner();p.panningModel=ears()===1?'HRTF':'equalpower';p.distanceModel='inverse';p.refDistance=ref;p.rolloffFactor=roll;p.maxDistance=600;return p}
function putAt(p,x,y,z,t=.03){if(p.positionX){const n=audioCtx.currentTime;p.positionX.setTargetAtTime(x,n,t);p.positionY.setTargetAtTime(y,n,t);p.positionZ.setTargetAtTime(z,n,t)}else p.setPosition(x,y,z)}
function snapTo(p,x,y,z){if(p.positionX){const n=audioCtx.currentTime;for(const [q,v] of [[p.positionX,x],[p.positionY,y],[p.positionZ,z]]){q.cancelScheduledValues(n);q.setValueAtTime(v,n)}}else p.setPosition(x,y,z)}
const earF=Ci(),earU=Ci();
function placeEars(){const L=audioCtx.listener,p=e.position;earF.set(0,0,-1).applyQuaternion(e.quaternion);earU.set(0,1,0).applyQuaternion(e.quaternion);
 if(L.positionX){const n=audioCtx.currentTime,s1=(q,v)=>q.setTargetAtTime(v,n,.02);s1(L.positionX,p.x);s1(L.positionY,p.y);s1(L.positionZ,p.z);s1(L.forwardX,earF.x);s1(L.forwardY,earF.y);s1(L.forwardZ,earF.z);s1(L.upX,earU.x);s1(L.upY,earU.y);s1(L.upZ,earU.z)}
 else{L.setPosition(p.x,p.y,p.z);L.setOrientation(earF.x,earF.y,earF.z,earU.x,earU.y,earU.z)}}
// A pool of voices that follow the nearest cars. A voice fades out before it moves to another car, so nothing jumps across your head.
function voices(list,pool,reach,h){
 const want=list.map(c=>[c,Un(c.position,e.position)]).filter(q=>q[1]<reach).sort((a,b)=>a[1]-b[1]).slice(0,pool.length).map(q=>q[0]);
 for(const v of pool){if(v.car&&!want.includes(v.car)){v.level=0;v.idle=(v.idle||0)+h;if(v.idle>.22)v.car=null}else v.idle=0}
 for(const c of want)if(!pool.some(v=>v.car===c)){const v=pool.find(q=>!q.car);if(v){v.car=c;v.idle=0;v.far=null;v.dop=1;v.wall=null;snapTo(v.pan,c.position.x,c.position.y+1.2,c.position.z)}}
 for(const v of pool){const c=v.car;if(!c)continue;const p=c.position,d=e.position.distanceTo(p);if(v.far!=null&&h>.002){const near=Dt((v.far-d)/h,-70,70);v.dop=lerp(v.dop,1/(1-near/343),.25)}v.far=d;
  putAt(v.pan,p.x,p.y+1.2,p.z);if(!(v.look>Ae)||v.look>Ae+1){v.look=Ae+.17+Ai()*.06;v.wall=d>9&&blocksSight(e.position,p)}}
}
const wallHz=v=>v.wall?620:15000,wallCut=v=>v.wall?.55:1;
function soundOn(){
 if(headless||!sound)return;
 if(audioCtx){if(audioCtx.state==='suspended')audioCtx.resume().catch(()=>{});return}
 try{
  const a=audioCtx=new AudioContext(),G=(v,to)=>{const g=a.createGain();g.gain.value=v;g.connect(to);return g},F=(type,f,q,to)=>{const b=a.createBiquadFilter();b.type=type;b.frequency.value=f;b.Q.value=q;b.connect(to);return b},O=(type,to,f=60)=>{const o=a.createOscillator();o.type=type;o.frequency.value=f;o.connect(to);o.start();return o};
  const squash=a.createDynamicsCompressor();squash.threshold.value=-15;squash.ratio.value=5;squash.attack.value=.004;squash.connect(a.destination);master=G(.5,squash);
  for(const [name,val] of Object.entries(clips))a.decodeAudioData(Uint8Array.from(atob(val.split(',')[1]),c=>c.charCodeAt(0)).buffer).then(b=>decoded[name]=b).catch(()=>{});
  const buf=a.createBuffer(1,a.sampleRate*2,a.sampleRate),data=buf.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
  const hiss=to=>{const n=a.createBufferSource();n.buffer=buf;n.loop=true;n.connect(to);n.start(0,Math.random());return n};noise={buffer:buf};
  const own=placed(6,0);own.connect(master);const rotor=placed(26,1.1);rotor.connect(master);
  mix={own,rotor,eng:G(0,own),wind:G(0,master),skid:G(0,own),heli:G(0,rotor),blow:G(0,own),city:G(.02,master)};
  const voice=(ref,roll)=>{const pan=placed(ref,roll);pan.connect(master);const wallF=F('lowpass',15000,.4,pan);return {pan,wallF,gain:G(0,wallF),car:null,dop:1}};
  mix.sirens=[0,1,2].map(i=>{const v=voice(15,1.25);v.o=[O('sawtooth',F('bandpass',1050,.9,v.gain),700),O('sawtooth',F('bandpass',1200,.9,v.gain),900)];v.phase=i*.37;return v});
  mix.cars=[0,1,2,3,4].map(()=>{const v=voice(6,1.5);v.tone=F('lowpass',600,.7,v.gain);v.o=[O('sawtooth',G(.5,v.tone),50),O('square',G(.25,v.tone),25)];v.roar=G(0,v.gain);hiss(F('bandpass',780,.5,v.roar));return v});
  mix.tone=F('lowpass',420,.8,mix.eng);const drive=a.createWaveShaper(),curve=new Float32Array(1024);for(let i=0;i<1024;i++){const x=i/511.5-1;curve[i]=Math.tanh(x*3.1)}drive.curve=curve;drive.connect(mix.tone);const pre=G(.42,drive);
  mix.o=[O('sawtooth',G(.55,pre)),O('sawtooth',G(.34,pre)),O('square',G(.40,pre)),O('triangle',G(.55,pre))];
  mix.breath=G(0,mix.eng);hiss(F('bandpass',900,.7,mix.breath));mix.whineO=O('sine',mix.blow,900);
  mix.windF=F('lowpass',500,.3,mix.wind);hiss(mix.windF);mix.skidF=F('bandpass',1250,2.6,mix.skid);hiss(mix.skidF);
  mix.chop=G(0,mix.heli);hiss(F('lowpass',210,1.2,mix.chop));const lfo=O('sawtooth',G(.5,mix.chop.gain),12.5);
  hiss(F('lowpass',240,.2,mix.city));monoOut()
 }catch(err){console.warn(err);audioCtx=null;sound=false}
}
let lastLoad=0,popAt=0,heardAt=0;
function soundFrame(){
 if(!audioCtx||!mix)return;const now=audioCtx.currentTime,set=(q,v,t=.05)=>q.setTargetAtTime(v,now,t),on=sound&&!paused&&!document.hidden,drive=!!ie&&on&&!ie.burnt&&introT<=0;
 const step=Dt(now-heardAt,0,.2);heardAt=now;placeEars();
 if(ie){const a=ie.rotation.y,far=camMode?2.4:0;putAt(mix.own,(camMode?e.position.x:ie.position.x)-ze(a)*far,(camMode?e.position.y:ie.position.y+.6),(camMode?e.position.z:ie.position.z)-wt(a)*far)}
 set(master.gain,on||performance.now()<earTest?.5*(slowmo>0?.6:1):0,.05);
 const rpm=Fe.rpm||900,load=Fe.load||0,f=rpm/60*(ie?.muscle||ie?.lineName==='Patrol'?4:3)/2,v=groundSpeedHC(),slow=slowmo>0?.62:1;
 set(mix.o[0].frequency,f*slow,.03);set(mix.o[1].frequency,f*1.007*2*slow,.03);set(mix.o[2].frequency,f*.5*slow,.03);set(mix.o[3].frequency,f*.25*slow,.03);
 set(mix.tone.frequency,260+rpm*.16+load*1500+(Hs?900:0),.05);set(mix.eng.gain,drive?(.10+.17*load+rpm/6850*.07)*(Fe.shift>0?.45:1)*(camMode===3?1.2:1):0,.03);set(mix.breath.gain,load*.16);
 set(mix.blow.gain,drive&&ie.lineName==='Demon'?load*.030*jt(1,rpm/5200):0);set(mix.whineO.frequency,rpm*.62*slow,.04);
 if(drive&&lastLoad>.7&&load<.45&&rpm>4300&&now>popAt){popAt=now+1.1;for(let i=0;i<4;i++)burst(now+.05+i*.075+Math.random()*.04,.05,900,.16);if(ie)showBackfire()}lastLoad=load;
 set(mix.wind.gain,ie&&on?jt(.30,(v/88)**2*.34):0,.1);set(mix.windF.frequency,300+v*17,.1);
 const m=ie?chassis(ie):null,skid=m&&m.y<.05?jt(.30,ot(m.slip)*.034+(kt[' ']&&v>4?.12:0)+(m.flat&&v>3?.1:0)):0;set(mix.skid.gain,drive?skid:0,.05);set(mix.skidF.frequency,900+jt(700,v*13),.08);
 // Sirens: the three nearest units, each from where it is. Close in they switch from wail to yelp.
 const live=on&&introT<=0;voices(hot&&live?cops.filter(c=>c.visible&&!c.burnt&&!c.overturned&&c!==ie&&!c.stopped):[],mix.sirens,420,step);
 for(const v of mix.sirens){const c=v.car,d=c?v.far:1e3;set(v.gain.gain,c&&!v.idle?.30*wallCut(v):0,c&&!v.idle?.10:.05);if(!c)continue;set(v.wallF.frequency,wallHz(v),.09);
  const yelp=d<42?5.6+v.phase:1.25+v.phase*.4,t=(Ae*yelp+v.phase)%1,sweep=t<.6?t/.6:1-(t-.6)/.4;set(v.o[0].frequency,(620+sweep*780)*v.dop,.02);set(v.o[1].frequency,(560+((sweep+.45)%1)*640)*v.dop,.03)}
 // Other cars: the five nearest engines, so traffic passes from one ear to the other and a cruiser on your quarter growls there.
 voices(live&&!crashWorld.trial?B.filter(c=>c!==ie&&c.visible&&!c.burnt&&!c.overturned&&(ot(c.speed||0)>1||c.cop)&&ot(c.position.x-e.position.x)<75&&ot(c.position.z-e.position.z)<75):[],mix.cars,75,step);
 for(const v of mix.cars){const c=v.car,sp=c?ot(c.speed||0):0;set(v.gain.gain,c&&!v.idle?(.20+jt(.34,sp*.013))*(c.cop?1.35:1)*wallCut(v):0,c&&!v.idle?.09:.05);if(!c)continue;set(v.wallF.frequency,wallHz(v),.09);
  const base=(34+(sp%13)*3.1+sp*1.15)*(c.muscle||c.cop?.86:1.12)*v.dop;set(v.o[0].frequency,base*2,.05);set(v.o[1].frequency,base,.05);set(v.tone.frequency,320+sp*24,.08);set(v.roar.gain,jt(.55,sp*.017),.1)}
 const hd=heli?.visible?heli.position.distanceTo(e.position):1e9;if(heli?.visible)putAt(mix.rotor,heli.position.x,heli.position.y,heli.position.z);set(mix.heli.gain,live&&hd<300?.85:0,.2);set(mix.city.gain,on&&!paused?.05:0,.3)
}
// Four chirps around the listener: left, right, ahead, behind. For checking speakers or headphones.
let earTest=0;
function earCheck(tell){soundOn();if(!audioCtx)return;earTest=performance.now()+4300;placeEars();const p=e.position,f=Ci(earF.x,0,earF.z).normalize();
 [['LEFT',f.z,-f.x],['RIGHT',-f.z,f.x],['AHEAD',f.x,f.z],['BEHIND',-f.x,-f.z]].forEach(([name,x,z],i)=>setTimeout(()=>{tell(name);for(let n=0;n<3;n++)setTimeout(()=>kr('ping',1.5,Ci(p.x+x*7,p.y,p.z+z*7)),n*150)},250+i*1000));setTimeout(()=>tell(''),4400)}
function setEars(m){earMode=m;try{localStorage.setItem('hustle62-ears',m)}catch{}if(!mix)return;for(const p of [mix.own,mix.rotor,...mix.sirens.map(v=>v.pan),...mix.cars.map(v=>v.pan)])p.panningModel=m===1?'HRTF':'equalpower';monoOut()}
function monoOut(){master.channelCountMode=ears()===2?'explicit':'max';master.channelCount=ears()===2?1:2}
function burst(at,len,freq,vol,sweep=.4,type='lowpass',q=.7){
 if(!audioCtx||!noise)return;const n=audioCtx.createBufferSource(),f=audioCtx.createBiquadFilter(),g=audioCtx.createGain();n.buffer=noise.buffer;f.type=type;f.Q.value=q;f.frequency.setValueAtTime(freq,at);f.frequency.exponentialRampToValueAtTime(lt(40,freq*sweep),at+len);
 g.gain.setValueAtTime(vol,at);g.gain.exponentialRampToValueAtTime(.0008,at+len);n.connect(f).connect(g).connect(krOut||master);n.start(at,Math.random());n.stop(at+len+.02)
}
function thump(at,f0,f1,len,vol){const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.frequency.setValueAtTime(f0,at);o.frequency.exponentialRampToValueAtTime(f1,at+len);g.gain.setValueAtTime(vol,at);g.gain.exponentialRampToValueAtTime(.001,at+len);o.connect(g).connect(krOut||master);o.start(at);o.stop(at+len)}
// With a place, a one-off sound comes from there. Without one (menus, radio, cash) it stays in the middle.
function kr(key,vol=1,at=null){
 krOut=null;if(at&&mix&&!labMute&&!headless){const far=e.position.distanceTo(at);if(far>260)return;krOut=placed(16,1.2);snapTo(krOut,at.x,(at.y||0)+.8,at.z);const wall=far>9&&blocksSight(e.position,at);if(wall){const f=audioCtx.createBiquadFilter();f.type='lowpass';f.frequency.value=700;krOut.connect(master);f.connect(krOut);krOut=f}else krOut.connect(master)}
 try{ring(key,vol)}finally{krOut=null}
}
function ring(key,vol){
 if(labMute||!audioCtx||!sound||paused&&key!=='tap1'&&performance.now()>earTest)return;const now=audioCtx.currentTime;
 if(key==='blast'){burst(now,1.5,2600,vol*1.1,.03);thump(now,120,28,.9,vol)}
 else if(key==='hit'){burst(now,.34,5200,vol*.7,.05);thump(now,150,42,.22,vol*.8);burst(now+.03,.5,3400,vol*.16,.6,'bandpass',4)}
 else if(key==='whoosh'){burst(now,.38,420,vol*.5,4.5,'bandpass',1.1);return}
 else if(key==='radio'){burst(now,.09,2400,vol*.35,.9,'bandpass',3);for(const [t,f] of [[.11,1180],[.21,1480]])thump(now+t,f,f*.99,.07,vol*.07);burst(now+.30,.35,1700,vol*.10,.8,'bandpass',2);return}
 else if(key==='pistol'){burst(now,.16,4200,vol*.8,.08);thump(now,190,60,.1,vol*.5);return}
 else if(key==='ping'){burst(now,.09,5200,vol*.5,.5,'bandpass',9);thump(now,2300,1500,.06,vol*.12);return}
 else if(key==='shift'){burst(now,.07,1500,vol*.9,.3);return}
 else if(key==='cash'){for(const [t,f] of [[0,988],[.09,1319],[.18,1976]])thump(now+t,f,f,.28,vol*.16);return}
 else if(key==='lock'){for(let i=0;i<3;i++)burst(now+i*.07,.03,3800,vol*.4,.7,'bandpass',6);return}
 else if(key==='horn'){for(const f of [392,494]){const o=audioCtx.createOscillator(),g=audioCtx.createGain(),b=audioCtx.createBiquadFilter();o.type='sawtooth';o.frequency.value=f*(.94+vol*.1);b.type='lowpass';b.frequency.value=1900;g.gain.setValueAtTime(.0001,now);g.gain.linearRampToValueAtTime(vol*.34,now+.02);g.gain.setValueAtTime(vol*.34,now+.30);g.gain.linearRampToValueAtTime(.0001,now+.38);o.connect(b).connect(g).connect(krOut||master);o.start(now);o.stop(now+.4)}return}
 else if(key==='step')return;
 const b=decoded[key]||(['blast','hit'].includes(key)?decoded.slam:decoded.tap1);if(!b)return;
 const n=audioCtx.createBufferSource(),g=audioCtx.createGain();g.gain.value=vol;n.buffer=b;n.playbackRate.value=key==='blast'?.33:key==='hit'?.56:1;n.connect(g).connect(krOut||master);n.start()
}
function showBackfire(){for(const d of [-1,1])for(let i=0;i<2;i++)emission(Ci(d*.6,.27,2.65).applyQuaternion(ie.quaternion).add(ie.position),Ci(ze(ie.rotation.y)*3,.3,wt(ie.rotation.y)*3),.22,.10+Ai()*.06,i?0xffc060:0x7fb4ff,true)}
