// ---- Plants. Every leaf on these sheets is drawn: outline, fold, midrib, side veins, a darker underside half, the odd brown tip.
// A second sheet, drawn in step with the first, says which way each half of each leaf faces, so the sun catches them one by one.
const facing=(x,y,k)=>{const l=Hi(x,y)||1;const nx=x/l*k,ny=y/l*k,z=Math.sqrt(lt(0,1-nx*nx-ny*ny));return `rgb(${Math.round((nx*.5+.5)*255)},${Math.round((.5-ny*.5)*255)},${Math.round((z*.5+.5)*255)})`};
function leafSheet(){
 const N0=1024,H0=512,mk=()=>{const c=document.createElement('canvas');c.width=c.height=N0;return c.getContext('2d')},g=mk(),n=mk(),R=dice(911);n.fillStyle='rgb(128,128,255)';n.fillRect(0,0,N0,N0);g.lineCap=n.lineCap='round';
 const mix3=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t),css=(c,a=1)=>`rgba(${c.map(v=>Math.round(Dt(v,0,255))).join(',')},${a})`;
 const path=(q,kind,L,W)=>{q.beginPath();q.moveTo(0,0);const half=e1=>{const n=kind==='oak'?46:12;for(let i=1;i<=n;i++){const t=e1>0?i/n:1-i/n;let w=kind==='oak'?W*1.45*ze(Ke*t**.90)**.55*(.80+.20*wt(t*2.55*2*Ke+2.5)):kind==='box'?W*ze(Ke*t)**.62:W*ze(Ke*t**.78)**.95;q.lineTo(L*t,-e1*w)}};half(1);half(-1);q.closePath()};
 // One leaf, stem at the origin, lying along +x.
 function leaf(x,y,a,L,W,kind,col,o={}){
  const lit=o.lit??1,tilt=(R()-.5)*.5;g.save();g.translate(x,y);g.rotate(a);
  g.shadowColor='rgba(4,10,2,.36)';g.shadowBlur=L*.10;g.shadowOffsetX=L*.03;g.shadowOffsetY=L*.06;
  const q=g.createLinearGradient(0,0,L,0);q.addColorStop(0,css(mix3(col,[14,24,8],.42)));q.addColorStop(.45,css(col));q.addColorStop(1,css(mix3(col,[172,186,84],.24)));g.fillStyle=q;path(g,kind,L,W);g.fill();g.shadowColor='transparent';
  g.save();path(g,kind,L,W);g.clip();
  // The half that folds away from the light, mottling, then veins with a shadow on their low side.
  g.fillStyle='rgba(6,18,4,.30)';g.fillRect(0,0,L,W*1.3);for(let i=0;i<5;i++){g.fillStyle=R()<.5?'rgba(210,222,120,.10)':'rgba(10,26,6,.12)';g.beginPath();g.ellipse(R()*L,(R()-.5)*W*1.4,L*.10*(.5+R()),W*.18,R()*3,0,7);g.fill()}
  const vn=o.veins??6;if(L>24){for(const e1 of [-1,1])for(let i=1;i<=vn;i++){const t=i/(vn+1),x0=L*(t*.86),x1=x0+L*.17,y1=e1*W*.95;g.lineWidth=lt(.7,L*.016);g.strokeStyle='rgba(8,22,4,.40)';g.beginPath();g.moveTo(x0,e1*.6+.8);g.quadraticCurveTo(x0+L*.07,y1*.45+.8,x1,y1+.8);g.stroke();g.strokeStyle=css(mix3(col,[218,228,150],.52),.85);g.beginPath();g.moveTo(x0,e1*.4);g.quadraticCurveTo(x0+L*.07,y1*.45,x1,y1);g.stroke()}}
  g.lineWidth=lt(1,L*.034);g.strokeStyle=css(mix3(col,[226,232,164],.62));g.beginPath();g.moveTo(0,0);g.lineTo(L*.96,0);g.stroke();
  if(R()<(o.sick??.16)){const e2=g.createRadialGradient(L,0,0,L,0,L*(.25+R()*.3));e2.addColorStop(0,'rgba(120,74,28,.85)');e2.addColorStop(1,'rgba(120,74,28,0)');g.fillStyle=e2;g.fillRect(0,-W*1.3,L,W*2.6)}
  if(R()<.10){g.fillStyle='rgba(74,46,18,.8)';g.beginPath();g.arc(L*(.3+R()*.5),(R()-.5)*W,L*.035,0,7);g.fill()}
  if(lit<1){g.fillStyle=`rgba(4,12,3,${1-lit})`;g.fillRect(-2,-W*1.4,L+4,W*2.8)}g.restore();
  g.lineWidth=lt(.8,L*.016);g.strokeStyle='rgba(16,30,8,.55)';path(g,kind,L,W);g.stroke();g.lineWidth=lt(1.2,L*.035);g.strokeStyle=css(mix3(col,[120,96,48],.5));g.beginPath();g.moveTo(-L*.12,0);g.lineTo(0,0);g.stroke();g.restore();
  // Facing: the two halves lean away from the midrib, the whole leaf leans its own way.
  n.save();n.translate(x,y);n.rotate(a);for(const e1 of [-1,1]){n.save();n.beginPath();n.rect(-3,e1<0?-W*1.5:0,L+6,W*1.5);n.clip();const px=-ze(a)*e1*.52+wt(a)*tilt,py=wt(a)*e1*.52+ze(a)*tilt;n.fillStyle=facing(px,py,jt(.72,Hi(px,py)));path(n,kind,L,W);n.fill();n.restore()}n.restore()
 }
 const cell=(i,f)=>{const x=(i%2)*H0,y=(i>>1)*H0;for(const q of [g,n]){q.save();q.beginPath();q.rect(x+2,y+2,H0-4,H0-4);q.clip();q.translate(x+H0/2,y+H0/2)}f();g.restore();n.restore()};
 const twig=(x0,y0,x1,y1,w)=>{g.strokeStyle='#4b3a26';g.lineWidth=w;g.beginPath();g.moveTo(x0,y0);g.quadraticCurveTo((x0+x1)/2+(R()-.5)*30,(y0+y1)/2+(R()-.5)*30,x1,y1);g.stroke();g.strokeStyle='rgba(168,140,98,.5)';g.lineWidth=w*.35;g.stroke()};
 const spray=(count,rad,L0,L1,ratio,kind,cols,o={})=>{const list=[];for(let i=0;i<count;i++){const a=i*2.39996+R()*.5,r=Math.sqrt((i+.5)/count)*rad*(.86+.2*R()),dir=a+(R()-.5)*1.5;list.push([wt(a)*r,ze(a)*r*(o.flat??1),dir,L0+R()*(L1-L0)])}
  for(let k=0;k<7;k++){const a=k/7*2*Ke+R();twig(0,0,wt(a)*rad*.8,ze(a)*rad*.8,3.6)}
  for(let layer=0;layer<3;layer++)list.forEach(([x,y,d,L],i)=>{if(i%3!==layer)return;const c=cols[Math.floor(R()*cols.length)];leaf(x-wt(d)*L*.45,y-ze(d)*L*.45,d,L,L*ratio*(.85+R()*.3),kind,c.map(v=>v*(.92+R()*.16)),{lit:[.50,.78,1][layer],...o})})};
 cell(0,()=>spray(84,196,64,92,.30,'oak',[[74,112,40],[92,132,48],[62,96,36],[112,146,58]],{veins:5}));
 cell(1,()=>spray(92,200,54,80,.27,'ovate',[[70,108,42],[88,126,46],[58,90,36],[126,150,60]],{veins:7}));
 cell(2,()=>spray(250,214,30,42,.36,'box',[[54,92,36],[70,112,42],[44,76,32],[98,138,56]],{veins:4,sick:.06}));
 cell(3,()=>{spray(120,204,48,70,.21,'ovate',[[50,92,48],[66,112,54],[42,76,42],[92,134,66]],{veins:7,sick:.08});for(let i=0;i<9;i++){const a=R()*7,r=60+R()*130,x=wt(a)*r,y=ze(a)*r,c=['#f4e9ee','#f2b9cc','#e88aa8'][i%3];for(let k=0;k<5;k++){const b=k*1.2566+a;g.fillStyle=c;g.strokeStyle='rgba(120,40,70,.35)';g.lineWidth=1;g.beginPath();g.ellipse(x+wt(b)*9,y+ze(b)*9,9,6,b,0,7);g.fill();g.stroke()}g.fillStyle='#e8b83a';g.beginPath();g.arc(x,y,4,0,7);g.fill()}});
 const t=new zi(g.canvas),tn=new zi(n.canvas);t.colorSpace=dn;t.anisotropy=tn.anisotropy=8;return [t,tn]
}
// Bark in plates with deep furrows. Palm trunk in worn rings of old leaf bases.
function barkSheet(palm){
 const W=512,H1=512,R=dice(palm?31:17),h=document.createElement('canvas');h.width=W;h.height=H1;const q=h.getContext('2d',{willReadFrequently:true});let bark;
 const both=(g,f,isH)=>{for(const a of [-W,0,W])for(const b of [-H1,0,H1]){g.save();g.translate(a,b);f(g,isH);g.restore()}};
 const map=printSurface(W,H1,g=>{
  if(palm){g.fillStyle='#6d5a46';g.fillRect(0,0,W,H1);q.fillStyle='#555';q.fillRect(0,0,W,H1);
   for(let r=0;r<8;r++){const y=r*64,ph=R()*7;for(const [c,isH] of [[g,0],[q,1]]){const edge=x=>y+7*ze(x*.0245+ph)+4*ze(x*.0859+ph*2);c.beginPath();c.moveTo(0,edge(0));for(let x=0;x<=W;x+=8)c.lineTo(x,edge(x));for(let x=W;x>=0;x-=8)c.lineTo(x,edge(x)+50+4*ze(x*.049+ph));c.closePath();const v=c.createLinearGradient(0,y,0,y+54);if(isH){v.addColorStop(0,'#f4f4f4');v.addColorStop(1,'#5a5a5a')}else{v.addColorStop(0,'#c4b096');v.addColorStop(.5,'#a68f74');v.addColorStop(1,'#6e5a44')}c.fillStyle=v;c.fill()}}
   for(let i=0;i<1500;i++){const x=R()*W,y=R()*H1,l=10+R()*40,d=R()<.5;g.strokeStyle=d?'rgba(40,28,18,.34)':'rgba(208,186,154,.26)';g.lineWidth=.8+R()*1.4;g.beginPath();g.moveTo(x,y);g.lineTo(x+(R()-.5)*5,y+l);g.stroke();q.strokeStyle=d?'rgba(0,0,0,.35)':'rgba(255,255,255,.2)';q.lineWidth=1.2;q.beginPath();q.moveTo(x,y);q.lineTo(x,y+l);q.stroke()}
  }else{g.fillStyle='#3a2c20';g.fillRect(0,0,W,H1);q.fillStyle='#101010';q.fillRect(0,0,W,H1);
   for(let i=0;i<520;i++){const x=R()*W,y=R()*H1,w=7+R()*12,l=30+R()*86,k=R(),lean=(R()-.5)*.22,sd=R()*1e6|0,b=118+k*62,shape=c=>{const J=dice(sd);c.beginPath();for(let e1=0;e1<=16;e1++){const a=e1/16*2*Ke,s=.80+.34*J();c.lineTo(wt(a)*w*s,ze(a)*l*.5*s)}c.closePath()};
    both(g,c=>{c.translate(x,y);c.rotate(lean);c.fillStyle='rgba(34,24,16,.80)';c.save();c.translate(1.6,2.4);shape(c);c.fill();c.restore();const v=c.createLinearGradient(-w,0,w,0);v.addColorStop(0,`rgb(${b*1.22},${b*1.04},${b*.86})`);v.addColorStop(.55,`rgb(${b},${b*.83},${b*.66})`);v.addColorStop(1,`rgb(${b*.62},${b*.50},${b*.39})`);c.fillStyle=v;shape(c);c.fill()});
    both(q,c=>{c.translate(x,y);c.rotate(lean);const v=c.createLinearGradient(-w,0,w,0);const m=Math.round(140+k*90);v.addColorStop(0,'#404040');v.addColorStop(.35,`rgb(${m},${m},${m})`);v.addColorStop(.7,`rgb(${m},${m},${m})`);v.addColorStop(1,'#303030');c.fillStyle=v;shape(c);c.fill()})}
   for(let i=0;i<900;i++){const x=R()*W,y=R()*H1;g.strokeStyle=R()<.5?'rgba(18,12,7,.45)':'rgba(196,178,150,.22)';g.lineWidth=.7+R();g.beginPath();g.moveTo(x,y);g.lineTo(x+(R()-.5)*5,y+6+R()*22);g.stroke()}
   for(let i=0;i<46;i++){const x=R()*W,y=R()*H1,r=3+R()*10;g.fillStyle=['rgba(148,160,122,.30)','rgba(170,176,150,.26)','rgba(92,112,58,.30)'][i%3];for(let k=0;k<6;k++){g.beginPath();g.arc(x+(R()-.5)*r*2,y+(R()-.5)*r*2,r*(.3+R()*.5),0,7);g.fill()}}}
 });
 const [nm]=deriveMaps({image:h},palm?2.2:2.9,.5,.98);wrapTex(map);return [map,nm]
}
function frondSheet(){
 const W=1024,H1=256,R=dice(404),nc=document.createElement('canvas');nc.width=W;nc.height=H1;const n=nc.getContext('2d');n.fillStyle='rgb(128,128,255)';n.fillRect(0,0,W,H1);
 const map=printSurface(W,H1,g=>{g.clearRect?.(0,0,W,H1);const mid=H1/2;
  // Long narrow leaflets, swept forward, each with its own rib and a dry tip.
  for(let x=1000;x>14;x-=10.5)for(const e1 of [-1,1]){const t=x/W,l=118*jt(1,(x+60)/210)*(1-t**3.2*.80)*(.86+R()*.2),sw=30+34*(1-t)+l*.42*t+R()*12,w=5.6*(1-t*.42),x1=x+sw,y1=mid+e1*l,c=[70+R()*38,106+R()*36,38+R()*18],px=-(y1-mid),py=sw,pl=Hi(px,py),ux=px/pl*w,uy=py/pl*w;
   const shape=q=>{q.beginPath();q.moveTo(x,mid);q.quadraticCurveTo((x+x1)/2+ux,(mid+y1)/2+uy,x1,y1);q.quadraticCurveTo((x+x1)/2-ux,(mid+y1)/2-uy,x,mid);q.closePath()};
   const v=g.createLinearGradient(x,mid,x1,y1);v.addColorStop(0,`rgb(${c[0]*.62},${c[1]*.66},${c[2]*.6})`);v.addColorStop(.55,`rgb(${c.join(',')})`);v.addColorStop(.88,`rgb(${c[0]*1.22},${c[1]*1.10},${c[2]*1.1})`);v.addColorStop(1,R()<.35?'#8a6a34':`rgb(${c[0]*1.3},${c[1]*1.12},${c[2]*1.1})`);g.fillStyle=v;shape(g);g.fill();g.lineWidth=.9;g.strokeStyle='rgba(16,30,8,.55)';g.stroke();g.lineWidth=1.1;g.strokeStyle='rgba(206,218,140,.55)';g.beginPath();g.moveTo(x,mid);g.lineTo(x1,y1);g.stroke();
   const k=(R()-.5)*.5;n.fillStyle=facing(ux+k*3,uy+e1*3.4,.55);shape(n);n.fill()}
  g.lineCap='round';for(const [w,c] of [[9,'#5a5a2c'],[5,'#8f9450'],[1.6,'#b8bc78']])for(let x=0;x<W-30;x+=16){g.lineWidth=w*(1-x/W*.82);g.strokeStyle=c;g.beginPath();g.moveTo(x,mid);g.lineTo(x+16,mid);g.stroke()}});
 map.anisotropy=8;const nm=new zi(nc);nm.anisotropy=8;return [map,nm]
}
const bladeSheet=()=>printSurface(64,256,g=>{g.fillStyle='#e4e4e0';g.fillRect(0,0,64,256);const R=dice(8);for(let i=0;i<26;i++){const x=R()*64;g.strokeStyle=R()<.5?'rgba(60,70,50,.34)':'rgba(255,255,246,.55)';g.lineWidth=.8+R()*1.6;g.beginPath();g.moveTo(x,256);g.lineTo(lerp(x,32,.35),0);g.stroke()}g.fillStyle='rgba(30,40,24,.30)';g.fillRect(31,0,3,256);for(const x of [0,60]){g.fillStyle='rgba(250,246,214,.75)';g.fillRect(x,0,4,256)}for(let i=0;i<16;i++){g.fillStyle='rgba(90,70,40,.30)';g.beginPath();g.ellipse(R()*64,R()*256,1.5+R()*3,3+R()*8,0,0,7);g.fill()}});
const meshOf=()=>{const o={p:[],n:[],uv:[],c:[],ix:[]};o.done=()=>{const g=new $n();for(const [k,v,s1] of [['position',o.p,3],['normal',o.n,3],['uv',o.uv,2],['color',o.c,3]])g.setAttribute(k,new An(v,s1));g.setIndex(o.ix);return g};return o};
// A crown: masses of leaves on real limbs. Each card is bent, dark toward the wood and bright at the skin, so the tree has an inside.
function leafMass(lobes,each,{cells=[0,1],mid=4.9,low=3.2,size=.62,squash=.80,seed=5,flat=false}={}){
 const o=meshOf(),R=dice(seed);
 for(const [lx,ly,lz,lr,tint] of lobes)for(let i=0;i<each;i++){
  const v=1-2*(i+.5)/each,a=i*2.39996+lx*3+lz+(R()-.5)*.8,h=Math.sqrt(1-v*v),deep=i%4===0?.42:.62+.52*R()*(v>-.5?1:.4),cx=lx+wt(a)*h*lr*deep,cy=ly+v*lr*squash*deep,cz=lz+ze(a)*h*lr*deep;
  const own=Ci(cx-lx,(cy-ly)*1.2+.15*lr,cz-lz).normalize().add(Ci(R()-.5,R()*.7-.25,R()-.5).multiplyScalar(1.15)).normalize(),d=own.clone().add(Ci(cx/3,(cy-mid)/2.4,cz/3).multiplyScalar(.55)).normalize(),q=R()*6,t=Ci(wt(q),R()-.5,ze(q)),r=t.clone().cross(own).normalize(),u=own.clone().cross(r),S=lr*size*(.82+R()*.36),b=o.p.length/3,cell=cells[Math.floor(R()*cells.length)],ux=(cell%2)*.5,uy=cell<2?.5:0,warm=(R()-.5)*.14;
  for(let row=0;row<2;row++)for(let k=0;k<3;k+=flat?2:1){const x=k-1,y=row*2-1,bend=(k===1?.26:-.06)*S-(row?0:.05)*S,px=cx+(r.x*x+u.x*y)*S+own.x*bend,py=cy+(r.y*x+u.y*y)*S+own.y*bend-(x*x)*.05*S,pz=cz+(r.z*x+u.z*y)*S+own.z*bend;
   o.p.push(px,py,pz);const nx=d.x+r.x*x*.34+u.x*y*.18,ny=d.y+r.y*x*.34+u.y*y*.18,nz=d.z+r.z*x*.34+u.z*y*.18,l=Math.hypot(nx,ny,nz);o.n.push(nx/l,ny/l,nz/l);o.uv.push(ux+.004+k/2*.492,uy+.004+row*.492);
   const out=Dt(Math.hypot(px-lx,(py-ly)/squash,pz-lz)/lr,0,1.25),shade=tint*(.30+.70*jt(1,out)**1.7)*(.58+.42*Dt((py-ly)/lr*.6+.55,0,1))*(.66+.34*Dt((py-low)/3,0,1));o.c.push(shade*(1+warm),shade,shade*(.90-warm))}
  if(flat)o.ix.push(b,b+1,b+3,b,b+3,b+2);else o.ix.push(b,b+1,b+4,b,b+4,b+3,b+1,b+2,b+5,b+1,b+5,b+4)
 }
 return o.done()
}
// Wood: rings swept along a bent path, flared and fluted at the root, thinner at every fork.
function limbs(list){
 const o=meshOf();
 for(const {path,sides=8,flute=0,tint=1,vs=1.1,us=2} of list){let run=0;const b0=o.p.length/3;path.forEach(([x,y,z,r],i)=>{const A1=path[lt(0,i-1)],B1=path[jt(path.length-1,i+1)],d=Ci(B1[0]-A1[0],B1[1]-A1[1],B1[2]-A1[2]).normalize(),ref=ot(d.y)>.9?Ci(1,0,0):Ci(0,1,0),e1=ref.clone().cross(d).normalize(),e2=d.clone().cross(e1);if(i)run+=Math.hypot(x-path[i-1][0],y-path[i-1][1],z-path[i-1][2]);
   for(let k=0;k<=sides;k++){const a=k/sides*2*Ke,f=1+flute*Math.exp(-y*2.6)*wt(a*5+.6),q=r*f,nx=e1.x*wt(a)+e2.x*ze(a),ny=e1.y*wt(a)+e2.y*ze(a),nz=e1.z*wt(a)+e2.z*ze(a);o.p.push(x+nx*q,y+ny*q,z+nz*q);o.n.push(nx,ny,nz);o.uv.push(k/sides*us,run*vs);const g=tint*(.72+.28*Dt(y*1.5,0,1));o.c.push(g,g,g)}
   if(i)for(let k=0;k<sides;k++){const m=b0+i*(sides+1)+k,w=m-sides-1;o.ix.push(w,m,m+1,w,m+1,w+1)}})}
 return o.done()
}
const treeWood=(lobes,base,fork,r0,lean=0)=>limbs([{sides:10,flute:.34,us:2,path:[[0,-.05,0,r0*1.75],[0,.18,0,r0*1.32],[.01,.55,0,r0*1.04],[lean*.3,1.5,.03,r0*.93],[lean*.7,fork*.72,-.03,r0*.86],[lean,fork,0,r0*.80],[lean*1.1,base,.04,r0*.42]]},...lobes.map(([x,y,z,r],i)=>{const s1=fork-.25+(i%3)*.22,k=r0*(.44-.02*i);return {sides:6,us:1,tint:.92,path:[[lean*.95,s1,0,k],[lean+x*.34,lerp(s1,y,.40)+.10,z*.34,k*.78],[lean*.6+x*.72,lerp(s1,y,.74),z*.72,k*.55],[x*1.05,y+r*.30,z*1.05,k*.16]]}}),...lobes.slice(0,6).map(([x,y,z,r],i)=>({sides:4,us:1,tint:.85,path:[[x*.72,y-r*.35,z*.72,r0*.16],[x+wt(i*2.1)*r*.4,y,z+ze(i*2.1)*r*.4,r0*.10],[x+wt(i*2.1)*r*.8,y+r*.35,z+ze(i*2.1)*r*.8,r0*.03]]}))]);
// The same tree from across the park: fewer, bigger sprays on a plain trunk.
const farWood=(lobes,base,fork,r0)=>limbs([{sides:5,us:2,path:[[0,-.05,0,r0*1.5],[0,.7,0,r0*1.02],[0,fork,0,r0*.8],[0,base,0,r0*.4]]},...lobes.slice(0,4).map(([x,y,z])=>({sides:3,us:1,tint:.92,path:[[0,fork-.1,0,r0*.42],[x,y,z,r0*.14]]}))]);
function growPlants(){
 const M=cityMats,[leaf,leafN]=leafSheet(),[bark,barkN]=barkSheet(false),[pbark,pbarkN]=barkSheet(true),[frond,frondN]=frondSheet();
 M.leaf=new Vn({map:leaf,normalMap:leafN,vertexColors:true,alphaTest:.42,side:Kn,roughness:.56,envMapIntensity:.55});M.leaf.userData.kind='leaf';
 M.frond=new Vn({map:frond,normalMap:frondN,vertexColors:true,alphaTest:.40,side:Kn,roughness:.52,envMapIntensity:.55});M.frond.userData.kind='leaf';
 M.blade=new Vn({map:bladeSheet(),vertexColors:true,side:Kn,roughness:.60});M.blade.userData.kind='leaf';
 M.bark=new Vn({map:bark,normalMap:barkN,vertexColors:true,roughness:.96,envMapIntensity:.4});M.palmBark=new Vn({map:pbark,normalMap:pbarkN,vertexColors:true,roughness:.92,envMapIntensity:.4});
 look.living=[[M.leaf,leafN,1],[M.frond,frondN,1],[M.bark,barkN,1.25],[M.palmBark,pbarkN,1.1]];
 const tree={w:.24,h:.24,top:6,breakAt:27,give:.42,kg:400,r:.4,tree:true},kind=(id,geo,mat,o)=>propKinds[id]={id,geo,mat,items:[],...o};
 const A1=[[0,6.45,.1,1.35,1.10],[1.60,5.45,.35,1.22,1.0],[-1.50,5.60,.55,1.26,1.04],[.30,5.25,-1.62,1.22,.95],[-.25,5.05,1.70,1.18,1.0],[1.12,6.15,-1.05,.98,1.06],[-1.18,4.60,-1.05,.92,.88],[-.75,6.35,-.85,.95,1.08]];
 const B1=[[.1,7.1,0,1.15,1.10],[.95,6.25,.55,1.10,1.02],[-.95,6.2,-.35,1.12,1.04],[.15,5.6,1.25,1.02,.98],[-.2,5.55,-1.25,1.05,.94],[1.25,5.0,-.55,.98,.92],[-1.15,4.9,.65,1.0,.90],[.2,4.35,-.3,.85,.80]];
 kind('oak',leafMass(A1,14,{seed:5}),M.leaf,{...tree,trunk:'trunk',far:leafMass(A1,5,{seed:5,size:1.02,flat:true})});kind('trunk',treeWood(A1,5.4,3.25,.205,.06),M.bark,{loose:true,wood:1,far:farWood(A1,5.4,3.25,.205)});
 kind('oakB',leafMass(B1,14,{seed:9,cells:[1,1,0],mid:5.4}),M.leaf,{...tree,trunk:'trunkB',far:leafMass(B1,5,{seed:9,cells:[1,1,0],mid:5.4,size:1.02,flat:true})});kind('trunkB',treeWood(B1,6.2,3.6,.175,-.10),M.bark,{loose:true,wood:1,far:farWood(B1,6.2,3.6,.175)});
 const HG=[[-.88,.50,0,.50,1.02],[-.30,.56,.04,.52,1.08],[.30,.53,-.03,.52,1.0],[.88,.50,.02,.50,1.05]],SG=[[0,.44,0,.48,1.05],[.42,.35,.22,.35,.96],[-.36,.35,-.24,.37,1]],BG=[[0,.72,0,.72,1.0],[.62,.55,.2,.55,.96],[-.55,.55,-.3,.58,1.0],[.05,.52,.62,.5,.94]];
 const low9=(id,L,n,o)=>kind(id,leafMass(L,n,o),M.leaf,{loose:true,far:leafMass(L,4,{...o,size:.98,flat:true})});
 low9('hedge',HG,13,{cells:[2],mid:.2,low:-1.4,size:.56,squash:.94,seed:12});
 low9('shrub',SG,12,{cells:[3,3,2],mid:.1,low:-1.4,size:.62,seed:14});
 low9('bush',BG,12,{cells:[3,1],mid:.3,low:-1.4,size:.60,seed:15});
 // Palm: arching fronds with a raised rib and hanging leaflets, a skirt of dead ones below.
 const crownOf=(green,dead,seg)=>{const o=meshOf(),R=dice(77);const frondOf=(a,L,rise,droop,wd,tint,y0)=>{const b=o.p.length/3,tw=(R()-.5)*.5;for(let k=0;k<=seg;k++){const t=k/seg,r=.10+L*t*(1-.10*t),y=y0+rise*t*1.75-droop*t*t,sl=rise*1.75-2*droop*t,w=wd*(.55+.45*ze(Ke*jt(1,t*1.15+.12)));for(let e1=-1;e1<=1;e1++){const h=e1*w,fall=ot(e1)*w*(.42+.30*t);o.p.push(wt(a)*r-ze(a)*h,y-fall+e1*tw*w*.3,ze(a)*r+wt(a)*h);const n=Ci(-wt(a)*sl*.3-ze(a)*e1*.62,.80,-ze(a)*sl*.3+wt(a)*e1*.62).normalize();o.n.push(n.x,n.y,n.z);o.uv.push(t,(e1+1)/2);const g=.56+.44*t;o.c.push(tint[0]*g,tint[1]*g,tint[2]*g)}if(k){const m=b+k*3;for(let q=0;q<2;q++)o.ix.push(m-3+q,m-2+q,m+1+q,m-3+q,m+1+q,m+q)}}};
  for(let i=0;i<green;i++){const f=i/green,v=.88+R()*.24;frondOf(i*2.39996,2.75+R()*.55,lerp(1.35,.05,f),lerp(1.7,2.15,f)*(.9+R()*.2),.60,[v*.80,v*.84,v*.76],8.18-f*.16)}
  for(let i=0;i<dead;i++)frondOf(i*2.1+.4,1.5+R()*.5,-.30,1.75+R()*.5,.42,[.86,.60,.46],7.92-R()*.14);
  return o.done()};
 kind('palm',crownOf(24,9,7),M.frond,{far:crownOf(13,3,3),w:.22,h:.22,top:8,breakAt:24,give:.34,kg:300,r:.3,trunk:'palmTrunk',tree:true});
 const stem9=(n,sides)=>limbs([{sides,flute:.12,us:2,vs:.85,path:Array.from({length:n},(_,k)=>{const i=k/(n-1)*9,y=i*.90;return [.0012*i*i*1.4,y-.04,0,(i?.205-.0085*i:.30)+(i===9?.045:0)]})}]);
 kind('palmTrunk',stem9(10,10),M.palmBark,{loose:true,wood:1,far:stem9(4,5)})
}

// ---- Standing grass. Clumps of drawn blades around the camera only, wherever the ground is lawn.
let turf62=null;
function turfBuild(){
 const J=dice(606),map=printSurface(512,256,g=>{g.clearRect?.(0,0,512,256);g.lineCap='round';for(let i=0;i<150;i++){const x=16+J()*480,l=70+J()*165*(1-ot(x-256)/420),lean=(J()-.5)*90+(x-256)*.18,w=2.2+J()*3.4,k=i/150,dry=J()<.12,c=dry?[176,158,98]:[66+k*52+J()*20,92+k*56+J()*18,36+k*24];
   const v=g.createLinearGradient(0,256,0,256-l);v.addColorStop(0,`rgb(${c.map(q=>q*.66).join(',')})`);v.addColorStop(.5,`rgb(${c.join(',')})`);v.addColorStop(1,`rgb(${c.map(q=>jt(255,q*1.28)).join(',')})`);g.fillStyle=v;g.beginPath();g.moveTo(x-w,256);g.quadraticCurveTo(x-w*.6+lean*.3,256-l*.6,x+lean,256-l);g.quadraticCurveTo(x+w*.8+lean*.3,256-l*.55,x+w,256);g.closePath();g.fill();g.strokeStyle='rgba(16,28,6,.30)';g.lineWidth=.8;g.stroke()}
  for(let i=0;i<2;i++){const x=40+J()*430,y=60+J()*70;g.strokeStyle='#a89a62';g.lineWidth=1.5;g.beginPath();g.moveTo(x,256);g.quadraticCurveTo(x+4,150,x+10,y);g.stroke();g.fillStyle='#b8a670';for(let k=0;k<7;k++){g.beginPath();g.ellipse(x+10+(k%2?3:-3),y+k*6,2,4.4,k%2?.5:-.5,0,7);g.fill()}}});
 // Three fans leaning out of one root, so it is as full from above as from the side.
 const o=meshOf();for(let q=0;q<3;q++){const a=q*2.0944+.3,c=wt(a),n=ze(a),b=o.p.length/3;for(const [x,y] of [[-1,0],[1,0],[1,1],[-1,1]]){const out=.03+y*.17;o.p.push(-n*x*.29+c*out,y*.20-.008,c*x*.29+n*out);o.n.push(c*.22,.95,n*.22);o.uv.push((x+1)/2,y);const g=.60+.26*y;o.c.push(g*.98,g,g*.90)}o.ix.push(b,b+1,b+2,b,b+2,b+3)}
 const mat=new Vn({map,vertexColors:true,alphaTest:.40,side:Kn,roughness:.72,envMapIntensity:.4});patch(mat,{leafy:1,lamps:'.1',sss:'.20,.25,.08',thin:'.6'});
 turf62=new as(o.done(),mat,3800);turf62.frustumCulled=false;turf62.receiveShadow=true;turf62.castShadow=false;turf62.count=0;turf62.name='standing grass';s.add(turf62);turf62.at=null
}
const inside62=(P,x,z)=>{let r=false;for(let i=0,j=P.length-1;i<P.length;j=i++)if((P[i][1]>z)!==(P[j][1]>z)&&x<(P[j][0]-P[i][0])*(z-P[i][1])/(P[j][1]-P[i][1])+P[i][0])r=!r;return r};
function growTurf(){
 if(!cityMats.grass)return;if(!turf62)turfBuild();
 const far=quality===0||fx===0?0:[phoneLike?13:20,phoneLike?10:15,8,0][load62],p=e.position;turf62.visible=far>0;if(!far)return;
 if(turf62.at&&turf62.at.far===far&&Hi(turf62.at.x-p.x,turf62.at.z-p.z)<1.6)return;turf62.at={x:p.x,z:p.z,far};
 const pc=[(avenues[3]+avenues[4])/2,(streets[2]+streets[3])/2],st=structures.filter(q=>ot(q.x-p.x)<q.w+far&&ot(q.z-p.z)<q.h+far),near=islands.filter(b=>(b.park||b.D==='Marquee Hills')&&b.inner.length>2&&b.inner.some(q=>Hi(q[0]-p.x,q[1]-p.z)<190)),G9=.33,R9=Math.ceil(far/G9),i0=Math.round(p.x/G9),j0=Math.round(p.z/G9);let n=0;
 if(near.length)for(let j=-R9;j<=R9&&n<3800;j++)for(let i=-R9;i<=R9&&n<3800;i++){const a=i0+i,b=j0+j,h=ot(ze(a*127.1+b*311.7)*43758.5)%1,h2=ot(ze(a*269.5+b*183.3)*24634.6)%1,x=(a+h-.5)*G9,z=(b+h2-.5)*G9,d=Hi(x-p.x,z-p.z);if(d>far*(.72+.28*h))continue;const keep=d<4?1:lerp(.70,.20,(d-4)/(far-4));if((h*7.13+h2*3.7)%1>keep)continue;if(!near.some(q=>inside62(q.inner,x,z))||st.some(q=>ot(q.x-x)<q.w+.2&&ot(q.z-z)<q.h+.2)||Hi(x-pc[0],z-pc[1])<15.6)continue;
  tmp.position.set(x,.085,z);tmp.rotation.set(0,h*7,0);const k=(.78+.50*h2)*(1+.95*(1-keep)),low9=1-.86*Dt((d/far-.45)/.5,0,1);tmp.scale.set(k,(.42+.42*h)*low9,k);tmp.updateMatrix();turf62.setMatrixAt(n++,tmp.matrix)}
 turf62.count=n;turf62.instanceMatrix.needsUpdate=true
}
