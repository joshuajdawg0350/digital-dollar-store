// HUSTLE CITY geometry. Everything the player sees standing still is built here from
// the road graph, the lot list and the loop profile. Merged by material and 340 m cell.
class Mesher{
 constructor(){this.bins=new Map()}
 bin(mat,x,z){
  const cx=Math.floor(x/340),cz=Math.floor(z/340),key=mat.id+'/'+cx+'/'+cz;let b=this.bins.get(key);
  if(!b)this.bins.set(key,b={mat,ox:(cx+.5)*340,oz:(cz+.5)*340,p:[],n:[],uv:[],c:[],ix:[]});return b
 }
 // Four corners counter-clockwise seen from outside.
 quad(mat,a,b,c,d,uv=[0,0,1,0,1,1,0,1],tint=0xffffff,shadeBottom=1){
  const o=this.bin(mat,(a[0]+c[0])/2,(a[2]+c[2])/2),i=o.p.length/3;
  const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=d[0]-a[0],vy=d[1]-a[1],vz=d[2]-a[2];
  let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,l=Math.hypot(nx,ny,nz);
  if(l<1e-7){const wx=c[0]-a[0],wy=c[1]-a[1],wz=c[2]-a[2],[px,py,pz,qx,qy,qz]=Math.hypot(ux,uy,uz)>1e-6?[ux,uy,uz,wx,wy,wz]:[wx,wy,wz,vx,vy,vz];nx=py*qz-pz*qy;ny=pz*qx-px*qz;nz=px*qy-py*qx;l=Math.hypot(nx,ny,nz)||1}
  const col=tintOf(tint);
  for(const [k,p] of [a,b,c,d].entries()){
   o.p.push(p[0]-o.ox,p[1],p[2]-o.oz);o.n.push(nx/l,ny/l,nz/l);
   const g=k<2?shadeBottom:1;o.c.push(col.r*g,col.g*g,col.b*g)
  }
  o.uv.push(...uv);o.ix.push(i,i+1,i+2,i,i+2,i+3)
 }
 poly(mat,pts,y,scale,tint=0xffffff){
  const o=this.bin(mat,pts[0][0],pts[0][1]),i=o.p.length/3,col=tintOf(tint);
  for(const [x,z] of pts){o.p.push(x-o.ox,y,z-o.oz);o.n.push(0,1,0);o.uv.push(x/scale,z/scale);o.c.push(col.r,col.g,col.b)}
  for(let k=1;k<pts.length-1;k++)o.ix.push(i,i+k+1,i+k)
 }
 box(mat,x,y,z,w,h,d,tint=0xffffff,yaw=0,uvs=0){
  const c=wt(yaw),n=ze(yaw),P=(a,b,e)=>[x+a*c+e*n,y+b,z-a*n+e*c],W=w/2,H=h/2,D=d/2;
  const uv=(a,b)=>uvs?[0,0,a/uvs,0,a/uvs,b/uvs,0,b/uvs]:undefined;
  this.quad(mat,P(-W,-H,D),P(W,-H,D),P(W,H,D),P(-W,H,D),uv(w,h),tint);
  this.quad(mat,P(W,-H,-D),P(-W,-H,-D),P(-W,H,-D),P(W,H,-D),uv(w,h),tint);
  this.quad(mat,P(W,-H,D),P(W,-H,-D),P(W,H,-D),P(W,H,D),uv(d,h),tint);
  this.quad(mat,P(-W,-H,-D),P(-W,-H,D),P(-W,H,D),P(-W,H,-D),uv(d,h),tint);
  this.quad(mat,P(-W,H,D),P(W,H,D),P(W,H,-D),P(-W,H,-D),uv(w,d),tint);
 }
 flush(){
  for(const b of this.bins.values()){
   const g=new $n();
   for(const [k,v,n] of [['position',b.p,3],['normal',b.n,3],['uv',b.uv,2],['color',b.c,3]])g.setAttribute(k,new An(v,n));
   g.setIndex(b.ix);g.computeBoundingSphere();
   const o=new Dn(g,b.mat);o.position.set(b.ox,0,b.oz);o.receiveShadow=true;o.castShadow=!b.mat.userData.flat;o.matrixAutoUpdate=false;o.updateMatrix();s.add(o)
  }
  this.bins.clear()
 }
}
const tints=new Map();function tintOf(c){let t=tints.get(c);if(!t)tints.set(c,t=new $e(c));return t}
const cityMats={},town=new Mesher();
const flat=m=>{m.userData.flat=true;return m};
function wrapTex(t,x=1,y=x){t.wrapS=t.wrapT=m0;t.repeat.set(x,y);t.anisotropy=8;return t}
// One facade tile is 4 bays by 4 floors, 14.4 x 14 m. Colour, relief and window light are
// painted from the same layout so later passes can derive normals and roughness from it.
function facadeSet(type){
 const seed=[];for(let i=0;i<64;i++)seed.push(Ai());let k=0;const R=()=>seed[k++%64];
 const n=512,bw=n/4,bh=n/4;
 const layout=(wall,window,after)=>(g,w,h)=>{
  g.fillStyle=wall;g.fillRect(0,0,w,h);k=0;
  for(let j=0;j<4;j++)for(let i=0;i<4;i++)window(g,i*bw,j*bh,R(),R());
  after?.(g,w,h)
 };
 const st=[
  {wall:'#5d7382',px:3,py:5,pw:122,ph:112,frame:'#31404b',glass:['#8fb0c4','#2c4356']},
  {wall:'#cfc4b2',px:28,py:20,pw:72,ph:92,frame:'#5b554c',glass:['#5f7d90','#152431']},
  {wall:'#8d4a35',px:20,py:22,pw:88,ph:82,frame:'#2a2320',glass:['#6d8794','#131c25']},
  {wall:'#d9c3a4',px:22,py:26,pw:84,ph:72,frame:'#f4eee0',glass:['#7ba0aa','#1d3039']},
  {wall:'#7c868c',px:34,py:18,pw:60,ph:34,frame:'#434b50',glass:['#73858c','#28333a']}
 ][type];
 const lit=[];for(let i=0;i<16;i++)lit.push(Ai());
 const map=printSurface(n,n,layout(st.wall,(g,x,y,a,b)=>{
  g.fillStyle=st.frame;g.fillRect(x+st.px-3,y+st.py-3,st.pw+6,st.ph+6);
  const v=g.createLinearGradient(0,y,0,y+st.ph);v.addColorStop(0,st.glass[0]);v.addColorStop(1,st.glass[1]);g.fillStyle=v;g.fillRect(x+st.px,y+st.py,st.pw,st.ph);
  if(type&&a>.35){g.fillStyle=['#8f8778','#5f574a','#767064'][Math.floor(b*3)];g.fillRect(x+st.px,y+st.py,st.pw,st.ph*(.10+b*.35))}
  g.fillStyle=st.frame;
  if(type===0){g.fillRect(x+63,y,2,bh);g.fillRect(x,y+84,bw,3)}
  if(type===1||type===3){g.fillRect(x+st.px+st.pw/2-2,y+st.py,4,st.ph)}
  if(type===2)for(let q=1;q<4;q++){g.fillRect(x+st.px+st.pw*q/4-1,y+st.py,3,st.ph);if(q<3)g.fillRect(x+st.px,y+st.py+st.ph*q/3-1,st.pw,3)}
  if(type===1||type===2){g.fillStyle=type===1?'#e9e0cf':'#c9b79b';g.fillRect(x+st.px-7,y+st.py+st.ph+3,st.pw+14,7);g.fillRect(x+st.px-5,y+st.py-11,st.pw+10,6)}
 },(g,w,h)=>{
  if(type===2)for(let y=0;y<h;y+=8){g.fillStyle='rgba(30,14,10,.22)';g.fillRect(0,y,w,1.4);for(let x=(y/8%2)*9;x<w;x+=18)g.fillRect(x,y,1.2,8)}
  if(type===1)for(let y=0;y<h;y+=32){g.fillStyle='rgba(60,52,42,.16)';g.fillRect(0,y,w,1.5)}
  if(type===4)for(let x=0;x<w;x+=9){g.fillStyle='rgba(18,24,28,.32)';g.fillRect(x,0,2.5,h);g.fillStyle='rgba(255,255,255,.10)';g.fillRect(x+3,0,2,h)}
  for(let q=0;q<9000;q++){g.fillStyle=Ai()>.5?'rgba(255,255,255,.055)':'rgba(8,10,16,.075)';g.fillRect(Ai()*w,Ai()*h,1+Ai()*2,1+Ai()*5)}
 }));
 const relief=printSurface(n,n,layout('#c8c8c8',(g,x,y)=>{
  g.fillStyle='#f2f2f2';g.fillRect(x+st.px-6,y+st.py-6,st.pw+12,st.ph+12);
  g.fillStyle='#303030';g.fillRect(x+st.px,y+st.py,st.pw,st.ph);g.fillStyle='#a0a0a0';
  if(type===0){g.fillRect(x+62,y,4,bh);g.fillRect(x,y+83,bw,4)}
  if(type===1||type===3)g.fillRect(x+st.px+st.pw/2-3,y+st.py,6,st.ph);
  if(type===2)for(let q=1;q<4;q++)g.fillRect(x+st.px+st.pw*q/4-2,y+st.py,4,st.ph);
  if(type===1||type===2){g.fillStyle='#ffffff';g.fillRect(x+st.px-7,y+st.py+st.ph+3,st.pw+14,7)}
 },(g,w,h)=>{
  if(type===2)for(let y=0;y<h;y+=8){g.fillStyle='rgba(40,40,40,.5)';g.fillRect(0,y,w,1.6);for(let x=(y/8%2)*9;x<w;x+=18)g.fillRect(x,y,1.5,8)}
  if(type===4)for(let x=0;x<w;x+=9){g.fillStyle='rgba(20,20,20,.6)';g.fillRect(x,0,3,h)}
 }),true);
 const glow=printSurface(n,n,layout('#000',(g,x,y,a,b)=>{
  const i=Math.floor(x/bw)+4*Math.floor(y/bh),on=lit[i];if(on<.60)return;
  g.fillStyle=on>.92?'#bfe2ff':on>.74?'#ffc77a':'#e08f45';g.fillRect(x+st.px,y+st.py+st.ph*(type&&a>.35?.10+b*.35:0),st.pw*(on>.8?1:.5),st.ph*(type&&a>.35?.90-b*.35:1));
  g.fillStyle='#000';g.fillRect(x+st.px+st.pw/2-2,y+st.py,4,st.ph)
 }));
 for(const t of [map,relief,glow])wrapTex(t);
 const m=new Vn({map,emissiveMap:glow,emissive:0xffffff,emissiveIntensity:.18,vertexColors:true,roughness:type===0?.34:.8,metalness:type===0?.35:0});
 m.userData.relief=relief;m.userData.glassy=[.10,.12,.14,.16,.3][type];m.userData.kind='facade';return m
}
function groundTex(size,base,noise,after){
 return wrapTex(printSurface(size,size,(g,w,h)=>{
  const im=g.createImageData(w,h),d=im.data;
  for(let i=0;i<w*h;i++){const n=(Ai()-.5)*noise+3*ze(i*.031)+3*wt((i/w|0)*.12+(i%w)*.05);d[i*4]=base[0]+n;d[i*4+1]=base[1]+n;d[i*4+2]=base[2]+n;d[i*4+3]=255}
  g.putImageData(im,0,0);after?.(g,w,h)
 }))
}
function makeMaterials(){
 const M=cityMats;
 M.facades=[0,1,2,3,4].map(facadeSet);
 M.plain=new Vn({color:0xffffff,vertexColors:true,roughness:.82});
 M.metal=new Vn({color:0xffffff,vertexColors:true,roughness:.42,metalness:.62});
 M.glow=new Gn({color:0xffffff,vertexColors:true,toneMapped:true});M.glow.userData.flat=true;M.glow.userData.neon=true;
 const cracks=(g,w,h)=>{for(let j=0;j<16;j++){g.strokeStyle='rgba(12,13,18,.5)';g.lineWidth=.7+Ai();let x=Ai()*w,y=Ai()*h;g.beginPath();g.moveTo(x,y);for(let a=0;a<9;a++)g.lineTo(x+=Ai()*16-4,y+=Ai()*22-9);g.stroke()}
  for(let j=0;j<7;j++){g.fillStyle='rgba(20,21,26,.20)';g.fillRect(Ai()*w,Ai()*h,30+Ai()*90,18+Ai()*40)}};
 M.asphalt=flat(new Vn({map:groundTex(512,[98,98,100],15,cracks),vertexColors:true,roughness:.86,envMapIntensity:.30}));
 M.paving=flat(new Vn({color:0xddd4c4,map:groundTex(512,[164,160,153],12,(g,w,h)=>{g.strokeStyle='rgba(50,48,46,.55)';g.lineWidth=2.4;for(let q=0;q<=w;q+=128){g.beginPath();g.moveTo(q,0);g.lineTo(q,h);g.moveTo(0,q);g.lineTo(w,q);g.stroke()}}),vertexColors:true,roughness:.84}));
 M.concrete=flat(new Vn({color:0xd8cfc0,map:groundTex(512,[140,138,134],12,cracks),vertexColors:true,roughness:.9}));
 M.grass=flat(new Vn({map:groundTex(512,[82,104,52],44,(g,w,h)=>{for(let i=0;i<9000;i++){g.fillStyle=['rgba(128,150,70,.35)','rgba(40,62,28,.35)','rgba(150,150,86,.22)'][i%3];g.fillRect(Ai()*w,Ai()*h,1,3+Ai()*4)}}),vertexColors:true,roughness:.96}));
 M.paint=flat(new Vn({color:0xcfcdc6,vertexColors:true,roughness:.62,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
 M.paint.name='Road paint';asphaltHC=M.asphalt;streetMaterials();masonry();M.shop=M.board;M.mesh=meshMaterial();printArt()
}
// ---- Street props. One instanced mesh per kind. A struck instance leaves the batch and
// becomes a rigid body.
const propKinds={},propList=[];
function shapeOf(parts){             // parts: [geometry, x,y,z, w,h,d, color, rx, rz, ry]
 const p=[],n=[],c=[],uv=[],ix=[];
 for(const [g,x,y,z,w,h,d,color,rx=0,rz=0,ry=0] of parts){
  const o=new pn();o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.set(rx,ry,rz);o.updateMatrix();
  const q=g.clone().applyMatrix4(o.matrix),k=p.length/3,t=new $e(color);
  for(const v of q.attributes.position.array)p.push(v);for(const v of q.attributes.normal.array)n.push(v);
  for(const v of q.attributes.uv.array)uv.push(v);
  for(let i=0;i<q.attributes.position.count;i++)c.push(t.r,t.g,t.b);
  for(const v of q.index.array)ix.push(k+v)
 }
 const g=new $n();for(const [k,v,s] of [['position',p,3],['normal',n,3],['uv',uv,2],['color',c,3]])g.setAttribute(k,new An(v,s));g.setIndex(ix);return g
}
function defineProps(){
 const cyl=new Jo(1,1,1,9),cone=new Jo(.08,1,1,10),ball=new g0(1,9,6),M=cityMats;
 const def=(id,parts,o)=>propKinds[id]={id,geo:shapeOf(parts),mat:M.plain,items:[],...o};
 def('lamp',[[cyl,0,4.6,0,.085,9.2,.085,0x2f3a44],[cyl,0,.35,0,.17,.7,.17,0x2f3a44],[A,-1.6,9.12,0,3.3,.1,.14,0x2f3a44],[A,-3.1,9.05,0,1.1,.13,.42,0x46525c]],{w:.2,h:.2,top:9,breakAt:5,give:.055,kg:90,r:.13});
 def('signal',[[cyl,0,3.4,0,.11,6.8,.11,0x343b40],[cyl,-3.3,6.6,0,.07,6.6,.07,0x343b40,0,Ke/2],[A,-3.0,6.35,0,.34,.98,.34,0x15181b],[A,-6.2,6.35,0,.34,.98,.34,0x15181b],[A,.0,2.6,.18,.3,.62,.26,0x15181b]],{w:.22,h:.22,top:7,breakAt:6,give:.07,kg:120,r:.14});
 def('hydrant',[[cyl,0,.36,0,.13,.72,.13,0xc0301f],[ball,0,.74,0,.14,.12,.14,0xd8d3c4],[cyl,0,.5,0,.07,.46,.07,0xd8d3c4,Ke/2],[cyl,0,.05,0,.19,.1,.19,0x8c2418]],{w:.16,h:.16,top:.9,breakAt:4,give:.04,kg:60,r:.14});
 def('bin',[[cyl,0,.5,0,.29,1,.29,0x2b5a48],[cyl,0,1.03,0,.32,.09,.32,0x16201c],[cyl,0,.62,0,.297,.16,.297,0xd8d2bf]],{w:.3,h:.3,top:1.1,breakAt:2.5,give:.015,kg:22,r:.29});
 def('news',[[A,0,.62,0,.5,.8,.44,0xc8322a],[A,0,.70,.225,.38,.42,.01,0x1c2733],[A,0,.11,0,.4,.22,.34,0x22262a]],{w:.27,h:.24,top:1.1,breakAt:2.5,give:.02,kg:30,r:.27});
 def('mail',[[A,0,.72,0,.62,.92,.56,0x1f4e8c],[cyl,0,1.18,0,.31,.56,.28,0x1f4e8c,Ke/2],[A,0,.13,0,.5,.26,.46,0x18222e]],{w:.33,h:.3,top:1.4,breakAt:3.5,give:.035,kg:70,r:.33});
 def('meter',[[cyl,0,.55,0,.035,1.1,.035,0x59636a],[A,0,1.24,0,.17,.3,.12,0x8d979d],[ball,0,1.4,0,.085,.07,.06,0x8d979d]],{w:.09,h:.09,top:1.4,breakAt:2,give:.012,kg:12,r:.09});
 def('bench',[[A,0,.46,0,1.8,.07,.46,0x8d5c33],[A,0,.82,-.2,1.8,.42,.06,0x8d5c33,.14],[A,-.75,.22,0,.07,.44,.42,0x262b2f],[A,.75,.22,0,.07,.44,.42,0x262b2f]],{w:.9,h:.26,top:1,breakAt:3,give:.035,kg:55,r:.24});
 def('cone',[[cone,0,.36,0,.17,.68,.17,0xff6a1c],[cyl,0,.4,0,.115,.12,.115,0xf5efe4],[A,0,.025,0,.42,.05,.42,0x24201e]],{w:.17,h:.17,top:.7,breakAt:.8,give:.003,kg:4,r:.17});
 def('barrel',[[cyl,0,.52,0,.29,1.02,.29,0xf0701e],[cyl,0,.72,0,.296,.15,.296,0xf4efe5],[cyl,0,.36,0,.296,.15,.296,0xf4efe5],[cyl,0,.04,0,.36,.08,.36,0x1f1e1f]],{w:.3,h:.3,top:1,breakAt:1.2,give:.012,kg:16,r:.29});
 def('planter',[[cyl,0,.34,0,.62,.68,.62,0xa29a8c],[ball,0,.86,0,.62,.42,.62,0x4c7a36],[ball,.25,1.08,.1,.34,.28,.34,0x6c9444]],{w:.6,h:.6,top:1.2,breakAt:9,give:.22,kg:220,r:.5});
 def('crate',[[A,0,.45,0,.9,.9,.9,0xa57b48],[A,0,.45,0,.94,.12,.94,0x7f5c33],[A,0,.45,0,.12,.94,.94,0x7f5c33]],{w:.46,h:.46,top:.95,breakAt:2,give:.03,kg:24,r:.42});
 def('sign',[[cyl,0,1.25,0,.035,2.5,.035,0x8a9296],[A,0,2.35,.03,.62,.62,.03,0xe8b424,0,Ke/4],[A,0,2.35,.045,.3,.08,.02,0x1c1c1c]],{w:.1,h:.1,top:2.6,breakAt:3,give:.015,kg:14,r:.08});
 // Leaves are cards on an ellipsoid with outward normals. Shading stays soft at speed.
 const leaf=printSurface(256,256,(g,w,h)=>{g.clearRect?.(0,0,w,h);for(let i=0;i<230;i++){const a=Ai()*7,r=Math.sqrt(Ai())*(84+34*ze(a*3+1)*ze(a*5)),x=128+wt(a)*r,y=128+ze(a)*r,t=Ai();
   g.fillStyle=t>.82?'#93a94e':t>.6?'#71903f':t>.3?'#547537':'#3b5a2c';g.beginPath();g.ellipse(x,y,9+Ai()*6,4+Ai()*2.4,Ai()*7,0,7);g.fill()}});
 M.leaf=new Vn({map:leaf,vertexColors:true,alphaTest:.45,side:Kn,roughness:.88});M.leaf.userData.kind='leaf';
 function canopy(count,rx,ry,y0){
  const p=[],n=[],uv=[],c=[],ix=[];
  for(let i=0;i<count;i++){
   const v=1-2*(i+.5)/count,a=i*2.39996,h=Math.sqrt(1-v*v),k=.62+.3*Ai(),cx=wt(a)*h*rx*k,cy=y0+v*ry*k,cz=ze(a)*h*rx*k;
   const d=Ci(cx/rx,(cy-y0)/ry+.25,cz/rx).normalize(),q=Ai()*6,t=Ci(wt(q),Ai()-.5,ze(q)),r=t.clone().cross(d).normalize(),u=d.clone().cross(r),S=1.15+Ai()*.6,b=p.length/3;
   for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]]){p.push(cx+(r.x*x+u.x*y)*S,cy+(r.y*x+u.y*y)*S,cz+(r.z*x+u.z*y)*S);n.push(d.x,d.y,d.z);uv.push((x+1)/2,(y+1)/2);const g=.62+.38*(v*.5+.5);c.push(g,g,g)}
   ix.push(b,b+1,b+2,b,b+2,b+3)
  }
  const g=new $n();for(const [k,v,s] of [['position',p,3],['normal',n,3],['uv',uv,2],['color',c,3]])g.setAttribute(k,new An(v,s));g.setIndex(ix);return g
 }
 // A crown is a handful of separate leaf masses on the limbs, with sky between them.
 function crown(lobes,each,mid=4.9,low=3.2){
  const p=[],n=[],uv=[],c=[],ix=[];
  for(const [lx,ly,lz,lr,tint] of lobes)for(let i=0;i<each;i++){
   const v=1-2*(i+.5)/each,a=i*2.39996+lx*3,h=Math.sqrt(1-v*v),k=.60+.40*Ai(),cx=lx+wt(a)*h*lr*k,cy=ly+v*lr*.78*k,cz=lz+ze(a)*h*lr*k;
   const own=Ci(cx-lx,(cy-ly)*1.2+.2*lr,cz-lz).normalize(),d=own.clone().add(Ci(cx/3,(cy-mid)/2.4,cz/3).multiplyScalar(.7)).normalize(),q=Ai()*6,t=Ci(wt(q),Ai()-.5,ze(q)),r=t.clone().cross(own).normalize(),u=own.clone().cross(r),S=lr*(.50+Ai()*.26),b=p.length/3;
   for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]]){p.push(cx+(r.x*x+u.x*y)*S,cy+(r.y*x+u.y*y)*S,cz+(r.z*x+u.z*y)*S);n.push(d.x,d.y,d.z);uv.push((x+1)/2,(y+1)/2);const g=tint*(.52+.48*(v*.5+.5))*(.62+.38*Dt((cy-low)/3,0,1));c.push(g,g,g*.94)}
   ix.push(b,b+1,b+2,b,b+2,b+3)
  }
  const g=new $n();for(const [k,v,s] of [['position',p,3],['normal',n,3],['uv',uv,2],['color',c,3]])g.setAttribute(k,new An(v,s));g.setIndex(ix);return g
 }
 propKinds.oak={id:'oak',geo:crown([[0,6.3,.1,1.45,1.12],[1.55,5.35,.3,1.25,1],[-1.45,5.5,.5,1.3,1.05],[.25,5.1,-1.55,1.25,.92],[-.2,4.95,1.6,1.2,1.0],[1.0,6.0,-1.0,1.0,1.08],[-1.1,4.5,-1.0,.95,.86]],15),mat:M.leaf,items:[],w:.24,h:.24,top:6,breakAt:27,give:.42,kg:400,r:.4,trunk:'trunk',tree:true};
 propKinds.hedge={id:'hedge',geo:crown([[-.85,.52,0,.52,1],[-.28,.58,.04,.54,1.08],[.30,.55,-.03,.54,.98],[.85,.52,.02,.52,1.04]],8,.2,-1.6),mat:M.leaf,items:[],loose:true};
 propKinds.shrub={id:'shrub',geo:crown([[0,.42,0,.50,1.05],[.42,.34,.22,.36,.94],[-.36,.34,-.24,.38,1]],8,.1,-1.6),mat:M.leaf,items:[],loose:true};
 // Blades: agave rosettes and rough grass, solid colour from the heart of the leaf sheet.
 const blades=(count,len,wide,rise,curl,cols)=>{const p=[],n=[],uv=[],c=[],ix=[];for(let i=0;i<count;i++){const a=i*2.39996,f=i/count,L=len*(.7+.3*Ai()),up=lerp(rise[0],rise[1],f),t=tintOf(cols[i%cols.length]),b=p.length/3;for(let k=0;k<=3;k++){const q=k/3,r=L*q*wt(up),y=.02+L*(q*ze(up)-curl*q*q),w=wide*[.75,1,.62,.02][k];for(const e1 of [-1,1]){p.push(wt(a)*r-ze(a)*w*e1,y,ze(a)*r+wt(a)*w*e1);n.push(-wt(a)*.45,.85,-ze(a)*.45);uv.push(.5,.5);const g=.55+.6*q;c.push(t.r*g,t.g*g,t.b*g)}if(k){const m=b+k*2;ix.push(m-2,m-1,m,m,m-1,m+1)}}}const g=new $n();for(const [k,v,s1] of [['position',p,3],['normal',n,3],['uv',uv,2],['color',c,3]])g.setAttribute(k,new An(v,s1));g.setIndex(ix);return g};
 const solidLeaf=new Vn({vertexColors:true,side:Kn,roughness:.7});M.blade=solidLeaf;solidLeaf.userData.kind='leaf';
 propKinds.agave={id:'agave',geo:blades(20,.85,.062,[.25,1.35],.10,[0x7f9a76,0x90a882,0x6f8b70]),mat:solidLeaf,items:[],loose:true};
 propKinds.tuft={id:'tuft',geo:blades(16,.42,.014,[.75,1.4],.16,[0x8fa04c,0x6f8a3c,0xb0a45c]),mat:solidLeaf,items:[],loose:true};
 propKinds.bloom={id:'bloom',geo:blades(26,.46,.022,[.8,1.5],.12,[0x5f7f3c,0xd8412c,0x6f8a3c,0xe8b030,0xc8305a]),mat:solidLeaf,items:[],loose:true};
 propKinds.bush={id:'bush',geo:canopy(14,1.1,.7,.65),mat:M.leaf,items:[],loose:true};
 def('trunk',[[cyl,0,.25,0,.27,.5,.27,0x54402f],[cyl,0,1.9,0,.18,3.8,.18,0x5d4635],[cyl,.62,4.3,.1,.085,2.0,.085,0x5d4635,0,-.72],[cyl,-.58,4.4,.2,.09,2.0,.09,0x5d4635,.2,.66],[cyl,.08,4.4,-.6,.08,1.9,.08,0x54402f,-.70,0],[cyl,0,4.7,.05,.10,2.2,.10,0x5d4635]],{loose:true});
 // Palm: ringed trunk and drooping fronds.
 const frond=printSurface(256,64,(g,w,h)=>{g.clearRect?.(0,0,w,h);g.strokeStyle='#5d7d38';g.lineWidth=3;g.beginPath();g.moveTo(0,32);g.lineTo(w,32);g.stroke();for(let x=6;x<w-4;x+=7){const l=28*Math.sin(Math.min(1,(x+20)/90)*1.57)*(1-(x/w)**3*.8);g.strokeStyle=x%2?'#6f9142':'#486c30';g.lineWidth=3.1;g.beginPath();g.moveTo(x,32);g.lineTo(x+13,32-l);g.moveTo(x,32);g.lineTo(x+13,32+l);g.stroke()}});
 M.frond=new Vn({map:frond,vertexColors:true,alphaTest:.4,side:Kn,roughness:.8});M.frond.userData.kind='leaf';
 {const p=[],n=[],uv=[],c=[],ix=[];for(let i=0;i<19;i++){const a=i*2.4,L=2.5+(i%3)*.35,up=.85-(i%5)*.32;for(let k=0;k<=5;k++){const t=k/5,r=L*t,y=8.1+up*t*1.6-1.9*t*t,wd=.52;for(const e of [-1,1]){p.push(wt(a)*r-ze(a)*wd*e,y-(e?.10:0),ze(a)*r+wt(a)*wd*e);n.push(wt(a)*.4,.9,ze(a)*.4);uv.push(t,(e+1)/2);const g=.75+.25*t;c.push(g,g,g)}if(k){const b=p.length/3;ix.push(b-4,b-3,b-1,b-4,b-1,b-2)}}}
  const g=new $n();for(const [k,v,s] of [['position',p,3],['normal',n,3],['uv',uv,2],['color',c,3]])g.setAttribute(k,new An(v,s));g.setIndex(ix);
  propKinds.palm={id:'palm',geo:g,mat:M.frond,items:[],w:.22,h:.22,top:8,breakAt:24,give:.34,kg:300,r:.3,trunk:'palmTrunk',tree:true}}
 def('palmTrunk',Array.from({length:9},(_,i)=>[cyl,.0012*i*i,.46+.9*i,0,.19-.008*i+(i%2)*.012,.94,.19-.008*i+(i%2)*.012,i%2?0x8a7258:0x7b6550]),{loose:true})
}
function place(kind,x,z,yaw=0,scale=1,y=0){
 const k=propKinds[kind],item={kind,x,y,z,yaw,scale,index:k.items.length};k.items.push(item);
 if(k.trunk)place(k.trunk,x,z,yaw,scale,y),item.stem=propKinds[k.trunk].items.at(-1);
 if(!k.loose){
  const q=crashBox(x,z,k.w,k.h,k.tree?'tree':'prop');q.top=k.top;q.breakAt=k.breakAt;q.give=k.give;q.prop=item;q.solid=false;
  if(yaw){q.sn=ze(yaw);q.cs=wt(yaw)}blocks.push(q);item.box=q
 }
 return item
}
function propMatrix(o,target=tmp){target.position.set(o.x,o.y,o.z);target.rotation.set(0,o.yaw,0);target.scale.setScalar(o.scale);target.updateMatrix();return target.matrix}
function buildProps(){
 for(const k of Object.values(propKinds)){
  if(!k.items.length)continue;
  const m=k.mesh=new as(k.geo,k.mat,k.items.length);m.castShadow=!['meter','sign','oakWild','tuft','bloom'].includes(k.id);m.receiveShadow=true;m.frustumCulled=false;
  for(const o of k.items)o.matrix=propMatrix(o).clone();
  k.reach=k.id==='oakWild'?900:k.id==='lampRoad'?620:k.top>3||k.id==='trunk'||k.id==='palmTrunk'?430:190;s.add(m)
 }
 cullProps(true)
}
// Only instances near the camera are submitted. The list is rebuilt every 24 m.
let culledAt=null;
function cullProps(force=false){
 const p=e.position;if(!force&&culledAt&&Un(culledAt,p)<24)return;(culledAt??=Ci()).copy(p);
 for(const k of Object.values(propKinds)){
  if(!k.mesh)continue;let n=0;const r=k.reach*(fx?1:.6);
  for(const o of k.items)if(!o.hidden&&ot(o.x-p.x)<r&&ot(o.z-p.z)<r)k.mesh.setMatrixAt(n++,o.matrix);
  k.mesh.count=n;k.mesh.instanceMatrix.needsUpdate=true
 }
}
const downed=[];
function knock(q,h,v,scene){
 const o=q.prop,k=propKinds[o.kind];
 for(const [item,kind] of o.stem?[[o,k],[o.stem,propKinds[k.trunk]]]:[[o,k]]){
  item.hidden=true;
  const node=new Dn(kind.geo,kind.mat);node.position.set(o.x,.05,o.z);node.rotation.y=o.yaw;node.scale.setScalar(o.scale);
  topple(node,k,h,v,scene)
 }
 cullProps(true);lampDark(o,true);downed.push(q)
}
function resetProps(){
 for(const q of downed){q.broken=false;lampDark(q.prop,false);const o=q.prop;o.hidden=false;if(o.stem)o.stem.hidden=false}
 if(downed.length)cullProps(true);
 downed.length=0
}
// ---- Buildings.
const face=(mat,x0,z0,x1,z1,y0,y1,tint,shift=0,base=1)=>{      // wall from (x0,z0) to (x1,z1), outside on the right hand of travel
 const l=Hi(x1-x0,z1-z0),bays=lt(1,Math.round(l/3.6)),fl=lt(1,Math.round((y1-y0)/3.5)),u=bays/4,v=fl/4,s=shift%4/4;
 town.quad(mat,[x0,y0,z0],[x1,y0,z1],[x1,y1,z1],[x0,y1,z0],[s,s,s+u,s,s+u,s+v,s,s+v],tint,base)
};
function shell(mat,x,z,w,d,y0,y1,tint,shift,base){
 face(mat,x-w,z+d,x+w,z+d,y0,y1,tint,shift,base);face(mat,x+w,z+d,x+w,z-d,y0,y1,tint,shift+1,base);
 face(mat,x+w,z-d,x-w,z-d,y0,y1,tint,shift+2,base);face(mat,x-w,z-d,x-w,z+d,y0,y1,tint,shift+3,base)
}
function lid(x,z,w,d,y,color=0x4c4a4c){
 const P=cityMats.plain;town.poly(cityMats.concrete,[[x-w,z-d],[x+w,z-d],[x+w,z+d],[x-w,z+d]].map(p=>p),y,9,color);
 for(const e of [-1,1]){town.box(P,x+e*(w-.12),y+.35,z,.42,.95,2*d+.2,0xb7b0a4);town.box(P,x,y+.35,z+e*(d-.12),2*w+.2,.95,.42,0xb7b0a4)}
}
function roofGear(x,z,w,d,y){
 const P=cityMats.plain,I=cityMats.metal;
 for(let i=0,n=1+Math.floor(Ai()*3);i<n;i++){const a=x+(Ai()-.5)*w*1.1,b=z+(Ai()-.5)*d*1.1;town.box(I,a,y+.8,b,2.2+Ai()*1.6,1.6,1.8+Ai(),0xa9afb2);town.box(P,a,y+1.63,b,1.2,.08,1.2,0x2a2d30)}
 if(Ai()<.3){const a=x+(Ai()-.5)*w,b=z+(Ai()-.5)*d;for(let k=0;k<10;k++){const t=k/10*2*Ke,u=(k+1)/10*2*Ke;town.quad(P,[a+wt(u)*1.5,y+2,b+ze(u)*1.5],[a+wt(t)*1.5,y+2,b+ze(t)*1.5],[a+wt(t)*1.5,y+5,b+ze(t)*1.5],[a+wt(u)*1.5,y+5,b+ze(u)*1.5],undefined,0x7a563c);town.quad(P,[a+wt(u)*1.7,y+5,b+ze(u)*1.7],[a+wt(t)*1.7,y+5,b+ze(t)*1.7],[a,y+6.1,b],[a,y+6.1,b],undefined,0x5b4030)}
  for(const e of [-1,1])for(const f of [-1,1])town.box(I,a+e*.95,y+1,b+f*.95,.13,2,.13,0x3a3f43)}
 if(Ai()<.22)town.box(P,x,y+1.6,z,3.4,3.2,4.2,0x8d8a86)
}
function building(q){
 if(q.tag&&siteLook[q.tag]){q.top=siteLook[q.tag][0]}else if(q.tag)q.top=lt(q.top,8.6);
 const {x,z,w,h:d,top:T}=q,D=district(q),M=cityMats,tower=T>=25,shift=Ii(Ai()*8);
 let style=tower?(Ai()<.55?0:1):D==='Kiln District'?(Ai()<.6?2:4):D==='North Works'?(Ai()<.55?4:2):D==='Marquee Hills'?3:D==='Starter Quay'?(Ai()<.4?4:2):(Ai()<.5?1:2);
 const preset=q.tag&&siteLook[q.tag];if(preset)style=preset[1];else if(q.tag)style=[2,4,1,2,1,4,4,1,1,4,2,1,3,4,0,0,1,4,1,3,4,4,0,2,0][lots.findIndex(j=>j.site===q.tag)];
 q.style=style;const mat=M.facades[style];
 const tint=[[0xffffff,0xd9ecf2,0xb9cbd6,0xe8dcc8],[0xffffff,0xe6d2bb,0xc9ced6,0xf3dfc4],[0xffffff,0xd9b7a0,0xb7978d,0xf0d3b9],[0xffffff,0xf2c2a8,0xb9dcd3,0xf5e2a7],[0xffffff,0x9fb4c0,0xd6a38a,0xb7bfa2]][style][Ii(Ai()*7)%4];
 const ground=q.tag?(tower?5.8:4.6):style===4?0:tower?5.6:4.6;
 if(q.tag){for(const [x0,z0,x1,z1,nx] of [[x-w,z+d,x+w,z+d,0],[x+w,z+d,x+w,z-d,1],[x+w,z-d,x-w,z-d,0],[x-w,z-d,x-w,z+d,-1]])if(nx!==-q.face)backWall(x0,z0,x1,z1,ground,style);town.box(M.plain,x,ground+.12,z,2*w+.1,.3,2*d+.1,0x8f867a)}
 else if(ground){streetRow(x,z,w,d,ground,style,tower);
  town.box(M.plain,x,ground+.12,z,2*w+.3,.30,2*d+.3,tower?0xcfc8ba:0x8f867a)}
 if(preset)q.tone=preset[2];
 let y=ground?ground+.3:0,W=w,E=d;
 if(tower){
  const tiers=T>60?3:T>38?2:1;
  for(let i=0;i<tiers;i++){
   const top=i===tiers-1?T:y+(T-y)*(i?.55:.46);shell(mat,x,z,W-.15,E-.15,y,top,q.tone||tint,shift+i,1);if(i===0)upperWork(x,z,W-.15,E-.15,y,top,style,q);
   for(const e of [-1,1])for(const f of [-1,1])if(style)town.box(M.plain,x+e*(W-.3),(y+top)/2,z+f*(E-.3),.9,top-y,.9,0xd8cdbb);
   lid(x,z,W,E,top);if(i<tiers-1){for(let k=0;k<3;k++)place('bush',x+(Ai()-.5)*W*1.7,z+(Ai()>.5?1:-1)*(E-1.1),Ai()*6,.8,top);W*=.80;E*=.80}y=top
  }
  town.box(M.metal,x,T+1.7,z,W*.9,3.2,E*.9,0x7c858b);roofGear(x,z,W,E,T);
  for(const e of [-1,1]){town.box(M.glow,x,T+.2,z+e*(E+.05),2*W,.16,.1,paintCodes[shift%5]);town.box(M.glow,x+e*(W+.05),T+.2,z,.1,.16,2*E,paintCodes[shift%5])}
  if(T>48){town.box(M.metal,x,T+8,z,.28,10,.28,0x8b9296);town.box(M.metal,x,T+6,z,1.4,.1,.1,0x8b9296);town.box(M.glow,x,T+13.1,z,.4,.4,.4,0xff2a22)}
 }else{
  shell(mat,x,z,w-.12,d-.12,y,T,q.tone||tint,shift,.82);upperWork(x,z,w-.12,d-.12,y,T,style,q);lid(x,z,w,d,T,style===4?0x7a8084:0x4c4a4c);roofGear(x,z,w,d,T);
  if(q.tag){}
  else if(style===4){for(const e of [-1,1])for(let k=-1;k<=1;k++){town.box(M.metal,x+k*w*.6,2.1,z+e*(d+.02),jt(4.4,w*.5),4.2,.14,0x59656c);town.box(M.plain,x+k*w*.6,4.45,z+e*(d+.5),jt(5,w*.56),.12,1.1,0x3c4347)}
   for(const e of [-1,1])town.box(M.plain,x+e*(w+.02),1.3,z,.12,2.6,2*d-3,0x8f8c86)}
  else if(style===3){for(const e of [-1,1])for(const f of [-1,1])town.box(M.plain,x+e*(w-.1),T/2+.5,z+f*(d-.1),1,T+1.6,1,0xf0e6d2);town.box(M.glow,x,T-.35,z+d+.12,2*w-1,.13,.08,paintCodes[shift%5]);town.box(M.glow,x,T-.35,z-d-.12,2*w-1,.13,.08,paintCodes[(shift+2)%5])}
  else if(Ai()<.5){ // fire escape
   const e=Ai()<.5?-1:1;for(let f=y+3;f<T-1;f+=3.5){town.box(M.metal,x+e*(w+.65),f,z,1.2,.08,5,0x2b2f33);town.box(M.metal,x+e*(w+1.2),f+.5,z,.05,1,5,0x2b2f33)}}
 }
 if(q.tag)siteWork(q);else dressRoof(q);
}
// The Crown: tallest thing on the skyline, eight fins and a lit ring, visible from the whole loop.
let crownTower=null;
function crownSpire(q){
 const M=cityMats,{x,z}=q,w=jt(q.w,15),d=jt(q.h,15),H=132;q.top=H;
 streetRow(x,z,q.w,q.h,5.6,1,true);lid(x,z,q.w,q.h,5.7);
 for(const [k,a,b] of [[1,5.7,52],[.86,52,96],[.70,96,H]]){shell(M.facades[0],x,z,w*k,d*k,a,b,0xd7ecf6,1);lid(x,z,w*k,d*k,b);
  for(const e of [-1,1])for(const f of [-1,1]){town.box(M.metal,x+e*w*k,(a+b)/2,z+f*d*k,1.1,b-a+2,1.1,0xd9c08a);town.box(M.glow,x+e*(w*k+.6),(a+b)/2,z+f*(d*k+.6),.12,b-a,.12,0xffc95a)}}
 for(let i=0;i<8;i++){const a=i*Ke/4,r=w*.62;town.box(M.metal,x+wt(a)*r,H+7,z+ze(a)*r,1.1,14+(i%2)*6,1.1,0xe2c47c,-a);town.box(M.glow,x+wt(a)*r,H+14.4+(i%2)*3,z+ze(a)*r,.8,.8,.8,0xffe09a)}
 town.box(M.metal,x,H+17,z,.5,34,.5,0xcfd4d8);town.box(M.glow,x,H+34.4,z,.8,.8,.8,0xff2a22);crownTower=q
}
// ---- Blocks: kerbed islands cut around the diagonals, dressed by district.
function halfPlanes(planes,size=700){
 let poly=[[-size,-size],[size,-size],[size,size],[-size,size]];
 for(const [nx,nz,d] of planes){const next=[];for(let i=0;i<poly.length;i++){const p=poly[i],q=poly[(i+1)%poly.length],a=p[0]*nx+p[1]*nz-d,b=q[0]*nx+q[1]*nz-d;if(a<=0)next.push(p);if((a<=0)!==(b<=0)){const t=a/(a-b);next.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t])}}poly=next;if(!poly.length)break}
 return poly
}
const islands=[];
function blockIslands(){
 const M=cityMats,kerb=.055;
 for(let i=0;i<6;i++)for(let j=0;j<6;j++){
  const x0=avenues[i]+widthAt(i)/2,x1=avenues[i+1]-widthAt(i+1)/2,z0=streets[j]+widthAt(j)/2,z1=streets[j+1]-widthAt(j+1)/2;
  const c=Math.SQRT1_2,r=5.2,rect=[[1,0,x1],[-1,0,-x0],[0,1,z1],[0,-1,-z0],[c,c,(x1+z1)*c-r*c],[-c,c,(z1-x0)*c-r*c],[c,-c,(x1-z0)*c-r*c],[-c,-c,(-x0-z0)*c-r*c]];
  const sets=[[]];const mid=point((x0+x1)/2,(z0+z1)/2);
  for(const q of roads)if(q.cut){
   const a=q.a,b=q.b;if(jt(a.x,b.x)<x0-20||lt(a.x,b.x)>x1+20||jt(a.z,b.z)<z0-20||lt(a.z,b.z)>z1+20)continue;
   const nx=(b.z-a.z)/q.length,nz=-(b.x-a.x)/q.length,d=a.x*nx+a.z*nz;sets[0]=[nx,nz,d-q.width/2];sets[1]=[-nx,-nz,-d-q.width/2]
  }
  const D=district(mid),park=i===3&&j===2;
  for(const extra of sets){
   const planes=extra.length?[...rect,extra]:rect,outer=halfPlanes(planes),inner=halfPlanes(planes.map(([a,b,d])=>[a,b,d-4.4]));
   if(outer.length<3)continue;
   town.poly(M.paving,outer,kerb,8);
   if(inner.length>2)town.poly(park||D==='Marquee Hills'?M.grass:D==='Kiln District'||D==='North Works'?M.concrete:M.paving,inner,kerb+.012,park?22:D==='Crown Center'?14:12,park?0xffffff:D==='Kiln District'?0xc9b8a4:D==='North Works'?0xb0b4b8:D==='Starter Quay'?0xbfc6c9:0xf0ebe2);
   for(let k=0;k<outer.length;k++){const p=outer[k],q=outer[(k+1)%outer.length];town.quad(M.plain,[q[0],0,q[1]],[p[0],0,p[1]],[p[0],kerb,p[1]],[q[0],kerb,q[1]],undefined,0xd6d0c4)}
   islands.push({outer,inner,D,park,i,j})
  }
 }
}
const clearOf=(x,z,r=2)=>!structures.some(q=>ot(q.x-x)<q.w+r&&ot(q.z-z)<q.h+r)&&!lots.some(q=>ot(q.p.x-x)<8+r&&ot(q.p.z-z)<6+r)&&!yards.some(q=>ot(q.x-x)<14+r&&ot(q.z-z)<26+r)&&!ramps.some(q=>Hi(q.x-x,q.z-z)<13+r)&&!roads.some(o=>!o.loop&&Un(projectRoad({x,z},o).p,{x,z})<o.width/2+.4);
// ---- Roads: paint, lamps, trees, furniture and signals.
const signals=[];
function strip(r,side,along,len,width,color,y=.012){
 const a=r.angle,c=wt(a),n=ze(a),cx=r.a.x+c*side+along*n,cz=r.a.z-n*side+along*c,W=width/2,L=len/2;
 const P=(u,v)=>[cx+c*u+n*v,y+groundAt(cx+c*u+n*v,cz-n*u+c*v),cz-n*u+c*v];town.quad(cityMats.paint,P(-W,L),P(W,L),P(W,-L),P(-W,-L),undefined,color)
}
function streetWork(){
 const M=cityMats;
 for(const r of roads){
  if(r.loop)continue;
  const {angle:a,width:w,length:d}=r,c=wt(a),n=ze(a);
  for(const e of [-1,1]){
   if(!r.cut||w>12)strip(r,.17*e,d/2,d-44,.13,0xe9ae45);
   strip(r,(w/2-.55)*e,d/2,d-42,.15,0xe6e2d8);
   const lanes=w>=30?[4.7,9.4]:w>=20?[4.6]:[];for(const l of lanes)for(let m=24;m<d-22;m+=9)strip(r,l*e,m,3,.16,0xe9e5dc);
   if(!r.cut&&!r.gate&&w>=16){for(let m=1.1;m<w/2-.6;m+=1.15)for(const f of [16.5,d-16.5])strip(r,m*e,f,3.2,.52,0xdcd8ce);strip(r,(w/4)*e,e>0?d-20.5:20.5,.45,w/2-1,0xdcd8ce)}
   if(r.cut||r.gate)continue;
   const north=ot(c)<.5; // street runs east-west
   for(let m=22,k=0;m<d-20;m+=9,k++){
    const off=w/2+1.35,x=r.a.x+c*e*off+m*n,z=r.a.z-n*e*off+m*c;
    if(ot(x)>524||ot(z)>526)continue;
    if(roads.some(o=>o!==r&&!o.loop&&Un(projectRoad({x,z},o).p,{x,z})<o.width/2+2))continue;
    if(lots.some(q=>ot(q.p.x-x)<17&&ot(q.p.z-z)<18.5)||yards.some(q=>ot(q.x-x)<15&&ot(q.z-z)<29)||ramps.some(q=>Hi(q.x-x,q.z-z)<12))continue;
    const yaw=a+(e>0?0:Ke);
    if(k%4===0)place('lamp',x,z,yaw);
    else if(k%4===2){const D=district({x,z});place(D==='Starter Quay'||D==='Marquee Hills'||r.name==='Crown Run'?'palm':'oak',x,z,Ai()*6,.85+Ai()*.35)}
    else{const t=Ai();if(t<.80)place(t<.13?'hydrant':t<.27?'bin':t<.38?'news':t<.45?'mail':t<.62?'meter':t<.70?'bench':t<.75?'planter':'sign',x,z,yaw+Ke/2)}
    // Something for the camera to rush past at bumper height.
    if(k%2===1&&Ai()<.35)place('meter',x+n*3.2,z+c*3.2,yaw+Ke/2)
   }
  }
 }
 // Signals on every crossing of two wide roads.
 for(const q of nodes){
  if(q.loop||q.adj.length<4||ot(q.x)>500||ot(q.z)>505)continue;
  const i=avenues.indexOf(q.x),j=streets.indexOf(q.z),wx=widthAt(i)/2,wz=widthAt(j)/2,s={x:q.x,z:q.z,wx,wz,phase:(i*3+j*5)%14,node:q};q.signal=s;signals.push(s);
  s.posts=[];
  for(const [sx,sz,yaw] of [[1,-1,0],[-1,1,Ke],[1,1,-Ke/2],[-1,-1,Ke/2]]){
   const x=q.x+sx*(wx+1.3),z=q.z+sz*(wz+1.3);if(roads.some(o=>o.cut&&Un(projectRoad({x,z},o).p,{x,z})<o.width/2+1))continue;
   s.posts.push({item:place('signal',x,z,yaw),yaw,axis:ot(ze(yaw))>.5?1:0})
  }
 }
}
let signalLamps=null;
function buildSignals(){
 const n=signals.reduce((a,s)=>a+s.posts.length,0)*2;signalLamps=new as(new g0(1,8,6),new Gn({color:0xffffff}),lt(1,n));signalLamps.frustumCulled=false;let k=0;
 for(const g of signals)for(const p of g.posts){p.first=k;for(const arm of [-3,-6.2]){tmp.position.set(p.item.x+arm*wt(p.yaw),6.35,p.item.z-arm*ze(p.yaw));tmp.position.x+=ze(p.yaw)*.2;tmp.position.z+=wt(p.yaw)*.2;tmp.rotation.set(0,0,0);tmp.scale.setScalar(.13);tmp.updateMatrix();p.home??=[];p.home.push(tmp.matrix.clone());signalLamps.setMatrixAt(k,tmp.matrix);signalLamps.setColorAt(k++,tintOf(0xff2a1a))}}
 s.add(signalLamps)
}
const redLamp=0xff2213,amberLamp=0xffb21c,greenLamp=0x28ff7e;
// 14 s cycle. axis 0 is the avenue (north-south), axis 1 the street.
function signalState(g,axis){const t=(Ae+g.phase)%14,u=axis?(t+7)%14:t;return u<5.4?2:u<6.8?1:0}
let signalTick=-1;
function runSignals(){
 const t=Math.floor(Ae*4);if(t===signalTick||!signalLamps)return;signalTick=t;
 for(const g of signals)for(const p of g.posts){const v=signalState(g,p.axis),c=tintOf(v===2?greenLamp:v?amberLamp:redLamp);for(let i=0;i<2;i++){signalLamps.setColorAt(p.first+i,c);if(p.dark!==!!p.item.box.broken){tmp.position.set(0,-60,0);tmp.scale.setScalar(.0001);tmp.updateMatrix();signalLamps.setMatrixAt(p.first+i,p.item.box.broken?tmp.matrix:p.home[i]);if(i){p.dark=!!p.item.box.broken;signalLamps.instanceMatrix.needsUpdate=true}}}}
 signalLamps.instanceColor.needsUpdate=true
}
// ---- Route 62.
function loopWork(){
 const M=cityMats,N=432,step=loop62.length/N,W=loop62.width/2;
 const at=(i,off,y=0)=>{const p=loopAt(i*step,off);return [p.x,p.y+y,p.z]};
 const over=p=>p[2]>545;                               // spans the harbor
 const open=(i,sd)=>{const p=loopAt((i+.5)*step,sd*16.4);return sd<0?(ot(p.x)<14||ot(p.z)<14):yards.some(d=>d.edge&&Math.sign(d.edge)===Math.sign(p.z)&&ot(p.z)>690&&ot(p.x-d.x)<12)};
 for(let i=0;i<N;i++){
  const v0=i*step/14,v1=(i+1)*step/14;
  for(const [a,b] of [[-W,-W/2],[-W/2,0],[0,W/2],[W/2,W]])town.quad(M.asphalt,at(i+1,a,.02),at(i+1,b,.02),at(i,b,.02),at(i,a,.02),[a/14,v1,b/14,v1,b/14,v0,a/14,v0],0x86817b);
  const line=(o,w,c,a=0,b=1)=>town.quad(M.paint,at(i+b,o-w/2,.035),at(i+b,o+w/2,.035),at(i+a,o+w/2,.035),at(i+a,o-w/2,.035),undefined,c);
  line(-.24,.16,0xe9ae45);line(.24,.16,0xe9ae45);line(-13.6,.18,0xeeeae0);line(13.6,.18,0xeeeae0);
  if(i%1===0)for(const o of [-9.2,-4.7,4.7,9.2])line(o,.17,0xf1ede4,.05,.36);
  for(const sd of [-1,1]){
   const o=sd*16.1,f=sd<0?1:-1;
   if(!open(i,sd)){
    // Jersey profile, tinted caps and reflectors that strobe with speed.
    const prof=[[0,0],[.10,.10],[.30,.42],[.40,1.0],[.62,1.0],[.72,0]];
    for(let k=1;k<prof.length;k++){const [d0,y0]=prof[k-1],[d1,y1]=prof[k];const q=[at(i,o+sd*(d0-.2),y0),at(i+1,o+sd*(d0-.2),y0),at(i+1,o+sd*(d1-.2),y1),at(i,o+sd*(d1-.2),y1)];town.quad(M.plain,...(sd<0?q:[q[1],q[0],q[3],q[2]]),undefined,i%6<3||k!==4?0xb9b6ae:0xd8b14a)}
    const p=at(i+.5,o-sd*.02,.72);town.box(M.glow,p[0],p[1],p[2],.09,.09,.09,sd<0?0xffe6a0:0xff5a3c)
   }
   const e=at(i,sd*(W+.5)),g=at(i+1,sd*(W+.5));
   if(over(e)){                                         // box girder
    const q=[at(i,sd*(W+.5),.0),at(i+1,sd*(W+.5),.0),at(i+1,sd*(W-.8),-1.9),at(i,sd*(W-.8),-1.9)];town.quad(M.plain,...(sd<0?q:[q[1],q[0],q[3],q[2]]),undefined,0x8d8f92)
   }else{                                               // embankment
    const s0=(e[1]+.6)*1.7,s1=(g[1]+.6)*1.7,b0=loopAt(i*step,sd*(W+.5+s0)),b1=loopAt((i+1)*step,sd*(W+.5+s1));
    const q=[e,g,[b1.x,-.1,b1.z],[b0.x,-.1,b0.z]];town.quad(M.grass,...(sd<0?q:[q[1],q[0],q[3],q[2]]),[0,0,1.2,0,1.2,s1/8+.1,0,s0/8+.1],0xc2c69a)
   }
  }
  const p=loopAt(i*step);
  if(over([p.x,0,p.z])&&i%4===0){for(const sd of [-1,1]){const q=loopAt(i*step,sd*10);town.box(M.plain,q.x,(q.y-1.8-6)/2,q.z,2.2,q.y+4.2+0.0,2.2,0x9a9a97)}}
  if(i%5===0)for(const sd of [-1,1]){if(open(i,sd))continue;const q=loopAt(i*step,sd*16.6),yaw=hi(-q.dz,q.dx)+(sd>0?Ke/2*0:0);const face=hi(sd*(q.dz),0)*0+hi(0,1);const out=loopAt(i*step,sd*17.6),A0=hi(out.x-q.x,out.z-q.z)-Ke/2;const o=place('lampRoad',q.x,q.z,A0,1.12,q.y);}
 }
 // Sweeper chevrons on the outside of each corner.
 for(let c=0;c<4;c++)for(let k=0;k<14;k++){const q=loop62.quarter*c+loop62.c+20+k*25,p=loopAt(q,16.7),i=loopAt(q,15),yaw=hi(i.x-p.x,i.z-p.z);town.box(M.plain,p.x,p.y+1.9,p.z,2.3,1.5,.12,0x15181b,yaw);
  for(const e of [-1,1]){const u=e*.28;town.box(M.glow,i.x+(p.x-i.x)*.955,p.y+1.9+u,i.z+(p.z-i.z)*.955,1.15,.2,.05,0xffc32e,yaw)}}
 // Harbor Span pylons, main cable and hangers.
 const Q=loop62.quarter,a=2*Q-440,b=2*Q-60,towers=[a+95,b-95];
 for(const t of towers)for(const sd of [-1,1]){const p=loopAt(t,sd*17.6);town.box(M.metal,p.x,24,p.z,2.6,64,3,0xd9a93c);town.box(M.glow,p.x,56.6,p.z,.7,.7,.7,0xff2a22)}
 for(const t of towers)for(const y of [30,42,53]){const p=loopAt(t);town.box(M.metal,p.x,y,p.z,2,2.2,34,0xd9a93c)}
 for(const sd of [-1,1]){let last=null;for(let k=0;k<=64;k++){const q=lerp(a-40,b+40,k/64),p=loopAt(q,sd*17.3);let y;
   if(q<towers[0])y=lerp(3,55,Dt((q-a+40)/(towers[0]-a+40),0,1)**1.35);else if(q>towers[1])y=lerp(3,55,Dt((b+40-q)/(b+40-towers[1]),0,1)**1.35);else{const u=(q-towers[0])/(towers[1]-towers[0])*2-1;y=22+33*u*u}
   y=lt(y,p.y+1.2);const n=[p.x,y,p.z];if(last){const m=[(n[0]+last[0])/2,(n[1]+last[1])/2,(n[2]+last[2])/2];const e=.22;town.quad(M.metal,[last[0],last[1]-e,last[2]+.01],[n[0],n[1]-e,n[2]+.01],[n[0],n[1]+e,n[2]+.01],[last[0],last[1]+e,last[2]+.01],undefined,0x3a434c);town.quad(M.metal,[n[0],n[1]-e,n[2]],[last[0],last[1]-e,last[2]],[last[0],last[1]+e,last[2]],[n[0],n[1]+e,n[2]],undefined,0x3a434c);town.quad(M.metal,[last[0],last[1]+e,last[2]-e],[last[0],last[1]+e,last[2]+e],[n[0],n[1]+e,n[2]+e],[n[0],n[1]+e,n[2]-e],undefined,0x3a434c)}last=n;
   if(y>p.y+2.4)town.box(M.metal,p.x,(y+p.y)/2,p.z,.09,y-p.y,.09,0x59636c);if(k%4===0)town.box(M.glow,p.x,y+.4,p.z,.22,.22,.22,0xffd9a0)}}
 // Overhead boards.
 const boards=[[150,'ROUTE 62 EAST','MARQUEE GATE'],[820,'MARQUEE GATE','1 KM'],[Q+140,'HARBOR SPAN','KEEP RIGHT'],[2*Q+160,'PIER 62','KILN GATE'],[3*Q-150,'KILN GATE','CROWN CENTER'],[4*Q-130,'NORTH GATE','ROUTE 62 MOTORS']];
 for(const [q,t,u] of boards)for(const dir of [1,-1]){const p=loopAt(q),yaw=hi(-p.dx*dir,-p.dz*dir),sd=dir;const m=loopAt(q,sd*8.2),e=loopAt(q,sd*17.2);panel(t,m.x-p.dx*dir*.2,m.y+7.7,m.z-p.dz*dir*.2,11,2.75,yaw,'#63ffe0',u);
  if(dir>0)for(const g of [-1,1]){const o=loopAt(q,g*17.2);town.box(M.metal,o.x,o.y+4.4,o.z,.42,8.8,.42,0x4a545b)}if(dir>0)town.box(M.metal,p.x,p.y+8.9,p.z,34.8,.5,.6,0x4a545b,hi(p.dx,p.dz))}
 // Gate roads and the lit arch you drive through.
 for(const [k,g] of gateRoads.entries()){
  const c=wt(g.angle),n=ze(g.angle),P=(side,m,y)=>[g.a.x+c*side+n*m,y,g.a.z-n*side+c*m],L=g.length;
  for(let m=16;m<L-15;m+=12){const e=jt(m+12,L-15);town.quad(M.asphalt,P(-13,e,.01),P(13,e,.01),P(13,m,.01),P(-13,m,.01),[0,m/14,1.9,m/14,1.9,e/14,0,e/14],0x86817b)}
  for(const sd of [-1,1]){const y=sd*13.6;town.box(M.plain,...(p=>[p[0],.45,p[2]])(P(y,L/2+2,0)),.55,1,L-36,0xb9b6ae,g.angle);town.quad(M.grass,...(q=>sd>0?q:[q[1],q[0],q[3],q[2]])([P(y+sd*.2,L-16,.05),P(y+sd*.2,18,.05),P(y+sd*5,18,-1.6),P(y+sd*5,L-16,-1.6)].reverse()),undefined,0xb4b08a);
   for(let m=30;m<L-24;m+=24){const p=P(sd*13.9,m,0);place('lampRoad',p[0],p[2],g.angle+(sd>0?0:Ke),1)}
   const p=P(sd*15.2,34,0);town.box(M.metal,p[0],7,p[2],2.4,14,2.4,0x2b333c);town.box(M.glow,p[0],7,p[2],2.5,.3,2.5,0xffbf39);town.box(M.glow,p[0],14.2,p[2],1.6,.6,1.6,0xffbf39)}
  const q=P(0,34,0);town.box(M.metal,q[0],13.2,q[2],30,1.2,1.6,0x2b333c,g.angle);
  for(const f of [0,Ke])panel(f?'HUSTLE CITY':['NORTH GATE','MARQUEE GATE','HARBOR GATE','KILN GATE'][k],q[0]+ze(g.angle+f)*.95,11.1,q[2]+wt(g.angle+f)*.95,20,4,g.angle+f,f?'#ffbf39':'#63ffe0',f?'62 SECONDS IS PLENTY':'ROUTE 62   /   ALL DIRECTIONS')
 }
}
function land(){
 const M=cityMats,G=M.grass;
 // City slab, then the belt in tiles so fog, culling and the compatibility renderer behave.
 for(let i=-2;i<2;i++)for(let j=-2;j<2;j++)town.poly(M.asphalt,[[i*266,j*267],[(i+1)*266,j*267],[(i+1)*266,(j+1)*267],[i*266,(j+1)*267]],0,12);
 for(let x=-1700;x<1700;x+=170)for(let z=-1700;z<536;z+=172){
  if(x>=-540&&x+170<=540&&z>=-540)continue;
  town.poly(G,[[x,z],[x+170,z],[x+170,jt(536,z+172)],[x,jt(536,z+172)]],-.075,26,0xd2cf9e)
 }
 // Quay wall and seawall rail.
 for(const x of [-1,1])for(let k=0;k<8;k++)town.box(M.plain,x*(20+k*64+32),-.7,533.4,64,1.5,1.4,0x9a958b);
 // Rolling hills outside the loop.
 const H=(x,z)=>{const r=lt(ot(x),ot(z));const t=Dt((r-790)/420,0,1);return t*t*(46+42*ze(x*.0061+1.3)*wt(z*.0053)+24*ze(x*.013+z*.011))*Dt((620-z)/260,0,1)};
 for(let x=-1700;x<1700;x+=68)for(let z=-1700;z<600;z+=68){
  if(ot(x+34)<760&&z+34>-760)continue;const P=(a,b)=>[a,H(a,b)-.08,b];
  if(H(x,z)+H(x+68,z)+H(x,z+68)+H(x+68,z+68)<.5)continue;
  town.quad(G,P(x,z+68),P(x+68,z+68),P(x+68,z),P(x,z),[x/40,z/40,(x+68)/40,z/40,(x+68)/40,(z+68)/40,x/40,(z+68)/40].map(v=>v%50),0xb9b886)
 }
 for(let i=0;i<230;i++){const a=Ai()*Ke*2,r=560+Ai()*560,x=wt(a)*r*1.25,z=ze(a)*r*1.25;if(z>500||ot(x)<545&&ot(z)<545||ot(loopNear(x,z).off)<34&&lt(ot(x),ot(z))<900||gateRoads.some(g=>Un(projectRoad({x,z},g).p,{x,z})<22)||yards.some(y=>Hi(y.x-x,y.z-z)<32)||ot(x)>1500||z<-1500)continue;
  const t=place('oakWild',x,z,Ai()*6,1+Ai()*1.1,lt(-.1,H(x,z)-.3))}
 const water=k(s,N,cityMats.water=new Vn({color:0x17394a,roughness:.06,metalness:.58,envMapIntensity:1.35}),0,-1.75,1300,3800,1530,1);water.rotation.x=-Ke/2;water.receiveShadow=false;
 // Container pier, cranes and a ship inside the south-west bend.
 town.box(M.plain,-330,-.9,600,360,1.7,78,0x908c84);
 for(let i=0;i<13;i++)for(let j=0;j<3;j++){const n=1+Math.floor(Ai()*4);for(let q=0;q<n;q++)town.box(M.metal,-480+i*24,1.35+q*2.6,574+j*13,12,2.55,2.45,[0xb8402e,0x2f6f93,0xd0962c,0x3d7a55,0xb9bdc0,0x7b4a8c][Ii(Ai()*5)])}
 for(const x of [-430,-330,-230]){for(const e of [-1,1])for(const f of [-1,1])town.box(M.metal,x+e*8,17,623+f*7,1.1,34,1.1,0xd98b26);town.box(M.metal,x,34,628,3,2.4,74,0xd98b26);town.box(M.metal,x,34,623,18,2,2,0xd98b26);town.box(M.plain,x,31,630,4,3,4,0xe8e4da);town.box(M.metal,x,43,620,.9,18,.9,0xd98b26);town.box(M.glow,x,52.4,620,.6,.6,.6,0xff2a22)}
 town.box(M.metal,-330,1.6,662,150,8,20,0x7f2f2a);town.box(M.plain,-278,11,662,18,12,17,0xe5e0d4);town.box(M.glow,-278,13,653.4,16,.6,.1,0xffe3a8);
 // City across the water.
 for(let i=0;i<64;i++){const x=-1500+i*48+Ai()*20,h=22+Ai()**2*130,w=13+Ai()*12;shell(M.facades[i%2],x,1500+Ai()*90,w,w,-2,h,0xb7c0d2,i,1)}
 marqueeWheel()
}
let wheelHub=null;
function marqueeWheel(){
 const M=cityMats,x=600,z=-250,R=30,y=36;wheelHub=new pn();wheelHub.position.set(x,y,z);s.add(wheelHub);
 const parts=[],cyl=new Jo(1,1,1,7);
 for(let i=0;i<28;i++){const a=i/28*2*Ke,l=2*R*ze(Ke/28);for(const e of [-1.4,1.4]){parts.push([A,e,R*ze(a),R*wt(a),.3,.3,l*1.04,0xe8e2d4,-a-Ke/2]);if(i%2===0)parts.push([cyl,e,R/2*ze(a),R/2*wt(a),.08,R,.08,0xcfd3d6,Ke/2-a])}}
 const g=shapeOf(parts);const o=new Dn(g,M.plain);o.castShadow=true;wheelHub.add(o);
 const lamps=new as(new g0(1,6,4),new Gn({color:0xffffff}),56);for(let i=0;i<56;i++){const a=i/56*2*Ke;tmp.position.set(1.65,R*ze(a),R*wt(a));tmp.rotation.set(0,0,0);tmp.scale.setScalar(.3);tmp.updateMatrix();lamps.setMatrixAt(i,tmp.matrix);lamps.setColorAt(i,tintOf(paintCodes[i%5]))}lamps.frustumCulled=false;wheelHub.add(lamps);
 wheelHub.cabins=[];for(let i=0;i<14;i++){const c=new Dn(A,new Vn({color:paintCodes[i%5],roughness:.4}));c.scale.set(2.2,2.4,2);c.castShadow=true;s.add(c);wheelHub.cabins.push(c)}
 for(const e of [-1,1])for(const f of [-1,1]){const n=16;for(let k=0;k<n;k++){const t=(k+.5)/n;town.box(M.metal,x+e*2.6,y*t,z+f*13*(1-t),.9,y/n+.4,1.1,0x7a8890)}}
 wheelHub.turn=0;turnWheel(0)
}
function turnWheel(dt){if(!wheelHub)return;wheelHub.turn+=dt*.09;wheelHub.rotation.x=-wheelHub.turn;wheelHub.cabins.forEach((c,i)=>{const a=i/14*2*Ke+wheelHub.turn;c.position.set(600,36+30*ze(a)-1.3,-250+30*wt(a))})}
// Planting: clipped hedges round the lawns, raised beds on the paved blocks, rough grass where nobody mows.
function greenWork(){
 const M=cityMats;
 for(const b of islands){if(b.inner.length<3)continue;const soft=b.park||b.D==='Marquee Hills',pts=b.inner,cx=pts.reduce((a,q)=>a+q[0],0)/pts.length,cz=pts.reduce((a,q)=>a+q[1],0)/pts.length;
  if(!soft&&(b.D==='Kiln District'||b.D==='North Works')){ // weeds in the yards
   for(let k=0;k<26;k++){const [ax,az]=pts[k%pts.length],[bx,bz]=pts[(k+1)%pts.length],t=Ai(),x=lerp(ax,bx,t),z=lerp(az,bz,t);if(clearOf(x,z,.4))place('tuft',x,z,Ai()*6,.6+Ai()*.7,.08)}continue}
  for(let k=0;k<pts.length;k++){const [ax,az]=pts[k],[bx,bz]=pts[(k+1)%pts.length],L=Hi(bx-ax,bz-az);if(L<9)continue;const ux=(bx-ax)/L,uz=(bz-az)/L,s1=(cx-ax)*-uz+(cz-az)*ux>0?1:-1,nx=-uz*s1,nz=ux*s1,yaw=hi(-uz,ux);
   const at=(m,o)=>[ax+ux*m+nx*o,az+uz*m+nz*o];
   if(soft)for(let m=2,i=0;m<L-2;m+=2.05,i++){const gap=i%9>6,[x,z]=at(m,.75);if(!clearOf(x,z,1.2))continue;if(!gap)place('hedge',x,z,yaw,.95+Ai()*.12,.08);
     const [gx,gz]=at(m,1.8+Ai()*5);if(clearOf(gx,gz,1))place(['tuft','tuft','bloom','shrub','agave'][(i*7+k)%5],gx,gz,Ai()*6,.8+Ai()*.5,.08)}
   else for(let m=9;m<L-9;m+=17){const [x,z]=at(m,1.5);if(!clearOf(x,z,2.4))continue;const w=3.1;
     town.box(M.plain,x,.24,z,2*w,.36,1.7,0xb4aa9a,yaw);town.box(M.plain,x,.40,z,2*w-.3,.08,1.4,0x3f3024,yaw);
     for(let q=0;q<7;q++){const u=(q-3)*.88,px=x+ux*u+nx*(q%2?.28:-.22),pz=z+uz*u+nz*(q%2?.28:-.22);place(['agave','bloom','shrub','bloom','agave','shrub','bloom'][(q+k)%7],px,pz,Ai()*6,.75+Ai()*.35,.42)}}}
 }
}
function parkWork(){
 const M=cityMats,b=islands.filter(q=>q.park);if(!b.length)return;
 const cx=(avenues[3]+avenues[4])/2,cz=(streets[2]+streets[3])/2;
 for(let i=0;i<30;i++){const x=cx+(Ai()-.5)*96,z=cz+(Ai()-.5)*110;if(Hi(x-cx,z-cz)>19&&clearOf(x,z,1.5))place(Ai()<.35?'palm':'oak',x,z,Ai()*6,.9+Ai()*.5)}
 for(let k=0;k<20;k++){const a=k/20*2*Ke,u=(k+1)/20*2*Ke;for(const [R0,R1] of [[0.01,7.5],[7.5,15]])town.quad(M.paving,[cx+wt(u)*R0,.09,cz+ze(u)*R0],[cx+wt(u)*R1,.09,cz+ze(u)*R1],[cx+wt(a)*R1,.09,cz+ze(a)*R1],[cx+wt(a)*R0,.09,cz+ze(a)*R0],[0,0,1,0,1,.6,0,.6].reverse(),0xe6ddcc)}
 // The 62: gold numerals on a plinth.
 town.box(M.plain,cx,.9,cz,11,1.8,4,0x3a3d44);solid(cx,cz,11,4,8);
 const bar=(x,y,w,h)=>town.box(M.metal,cx+x,2+y,cz,w,h,1.1,0xe9b93f);
 bar(-3.9,2.9,1,5.8);bar(-2.3,5.4,4.2,.95);bar(-2.3,2.9,4.2,.95);bar(-2.3,.5,4.2,.95);bar(-.7,1.7,1,3.2);
 bar(2.5,5.4,4.2,.95);bar(4.1,4.1,1,3.2);bar(2.5,2.9,4.2,.95);bar(.9,1.7,1,3.2);bar(2.5,.5,4.2,.95);
 for(let k=0;k<8;k++){const a=k*Ke/4+.4;place('bench',cx+wt(a)*12.4,cz+ze(a)*12.4,-a+Ke/2)}
}
function rampWork(){
 const M=cityMats;
 for(const d of yards)if(d.edge)town.poly(M.concrete,[[d.x-17,d.z-15],[d.x+17,d.z-15],[d.x+17,d.z+15],[d.x-17,d.z+15]],.008,9,0xc9c5bd);
 for(const r of ramps){
  const P=(u,v,y)=>[r.x+u*r.cs-v*r.sn,y,r.z-u*r.sn-v*r.cs],n=8;
  const y=t=>r.h*t*t*(1.6-.6*t);
  for(let i=0;i<n;i++){const a=i/n,b=(i+1)/n;town.quad(M.metal,P(-r.w,r.l*a,y(a)+.01),P(r.w,r.l*a,y(a)+.01),P(r.w,r.l*b,y(b)+.01),P(-r.w,r.l*b,y(b)+.01),undefined,i%2?0xe3a02e:0x3b4148);
   for(const e of [-1,1]){const q=[P(e*r.w,r.l*a,0),P(e*r.w,r.l*b,0),P(e*r.w,r.l*b,y(b)),P(e*r.w,r.l*a,y(a))];town.quad(M.plain,...(e>0?q:[q[1],q[0],q[3],q[2]]),undefined,0x55595e)}}
  town.quad(M.plain,P(r.w,r.l,0),P(-r.w,r.l,0),P(-r.w,r.l,r.h),P(r.w,r.l,r.h),undefined,0x55595e);
  for(const e of [-1,1])for(const m of [2,8])place('barrel',...(p=>[p[0],p[2]])(P(e*(r.w+.7),m,0)))
 }
}
function alleyWork(){
 for(const b of islands){if(b.park)continue;const [lx,lz]=b.outer.reduce((a,p)=>[a[0]+p[0]/b.outer.length,a[1]+p[1]/b.outer.length],[0,0]);
  const xs=b.outer.map(p=>p[0]),zs=b.outer.map(p=>p[1]);
  for(let i=0;i<26;i++){const x=lerp(jt(...xs)+6,lt(...xs)-6,Ai()),z=lerp(jt(...zs)+6,lt(...zs)-6,Ai());if(!clearOf(x,z,1.3))continue;
   const works=b.D==='North Works'||b.D==='Kiln District'||b.D==='Starter Quay';
   place(works?(Ai()<.7?'crate':'barrel'):Ai()<.6?'oak':Ai()<.5?'bin':'bush',x,z,Ai()*6,works?1:.9+Ai()*.3)}}
}
function viaduct(){
 const M=cityMats;
 for(const x of [-381,388]){
  town.box(M.plain,x,11,0,12.5,1.5,1066,0x83838c);
  for(const d of [-1,1]){town.box(M.plain,x+d*6,12.1,0,.43,1,1066,0x64646f);town.box(M.glow,x+d*6.25,11.5,0,.05,.16,1066,0xffb736)}
  for(let z=-468;z<480;z+=46){if(Un(snap({x,z}).p,{x,z})<snap({x,z}).r.width/2+4||lots.some(q=>Un(q.p,{x,z})<26)||structures.some(q=>ot(q.x-x)<q.w+2&&ot(q.z-z)<q.h+2))continue;
   town.box(M.plain,x,5.1,z,2.6,10.2,3,0x92918f);town.box(M.plain,x,9.77,z,10,1.54,3.5,0x9b9894);solid(x,z,2.6,3,10,'concrete')}
 }
}
function cityWall(){
 const M=cityMats;
 for(const d of [-1,1])for(const e of [-1,1])for(const n of [0,1]){
  const c=e*(13.5+532)/2,l=518.5;town.box(M.plain,n?530*d:c,.5,n?c:532*d,n?.9:l,1,n?l:.9,0xaaa59b);
  for(let j=20;j<530;j+=10)town.box(M.glow,n?529.5*d:e*j,.78,n?e*j:531.5*d,n?.06:1.6,.1,n?1.6:.06,j%20===0?0xffb328:0xfff1d8)
 }
}
function overheads(){
 const M=cityMats;
 for(let j=0;j<7;j++){const x=avenues[j];for(const i of [1,4]){
  const z=lerp(streets[i],streets[i+1],.74),w=widthAt(j)+1.4;town.box(M.metal,x,8.78,z,w,.45,.5,0x4a545b);
  for(const f of [-1,1])town.box(M.metal,x+f*w/2,4.39,z,.32,8.78,.36,0x4a545b);
  panel(northNames[j].toUpperCase(),x,7.3,z+.34,10.4,2.6,0,'#63ffe0','↑   '+eastNames[i].toUpperCase());
  panel('HUSTLE CITY',x,7.3,z-.34,10.4,2.6,Ke,'#ffb75c','↑   '+eastNames[i+1].toUpperCase())}}
}
