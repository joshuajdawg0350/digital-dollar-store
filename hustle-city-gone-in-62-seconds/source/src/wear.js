// ---- Age. Three painted sheets of damage, made once at load and laid over the city in real metres:
// the road (16 m), the sidewalk (12 m) and the walls (8 m). Red is cracks, green is what was spilled, sealed or ran down, blue is what broke away.
const U62w={road:{value:null},walk:{value:null},wall:{value:null},t:{value:0}};
const dice=seed=>()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
function bakeWear(){
 const S=1024,sheet=()=>{const c=document.createElement('canvas');c.width=c.height=S;const g=c.getContext('2d',{willReadFrequently:true});g.fillStyle='#000';g.fillRect(0,0,S,S);g.lineCap=g.lineJoin='round';return g};
 // Everything is drawn at every wrapped position it can reach, so the sheet has no seam.
 const wrap=(g,x,y,r,f)=>{for(const a of [-S,0,S])for(const b of [-S,0,S])if(x+a+r>0&&x+a-r<S&&y+b+r>0&&y+b-r<S){g.save();g.translate(a,b);f(g);g.restore()}};
 const grey=v=>{v=Math.round(Dt(v,0,1)*255);return `rgb(${v},${v},${v})`};
 // A crack wanders, jogs, thins out and throws branches.
 function crack(g,R,x,y,a,len,wd,o={}){
  const pts=[[x,y,wd]],turn=o.turn??.34;let dir=a,left=len;const kids=[];
  while(left>0){const s=3+R()*9;dir+=(R()-.5)*turn*2+(a-dir)*.16;if(R()<.10)dir+=(R()-.5)*1.7;x+=wt(dir)*s;y+=ze(dir)*s;left-=s;const k=Dt(left/len*2.2,.12,1);pts.push([x,y,o.even?wd*(.92+.16*R()):wd*k*(.55+.9*R())]);if(len>50&&R()<(o.fork??.05))kids.push([x,y,dir+(R()<.5?-1:1)*(.5+R()*.7),left*(.25+R()*.4),wd*.68])}
  wrap(g,pts[0][0],pts[0][1],len*1.2,h=>{for(let i=1;i<pts.length;i++){h.lineWidth=pts[i][2];h.beginPath();h.moveTo(pts[i-1][0],pts[i-1][1]);h.lineTo(pts[i][0],pts[i][1]);h.stroke()}});
  for(const q of kids)crack(g,R,...q,{...o,fork:(o.fork??.05)*.5})
 }
 const blob=(h,R,x,y,r,rough=.3,n=22,squash=1)=>{const p=[R()*7,R()*7,R()*7];h.beginPath();for(let i=0;i<=n;i++){const a=i/n*2*Ke,q=r*(1+rough*(.55*ze(a*2+p[0])+.32*ze(a*5+p[1])+.24*ze(a*9+p[2])));h.lineTo(x+wt(a)*q,y+ze(a)*q*squash)}h.closePath()};
 // A field of broken plates: the map cracking that comes before a road gives out.
 function plates(g,R,x,y,r,cell,wd,amt){
  const n=Math.ceil(r*2/cell)+2,P=[];for(let j=0;j<n;j++)for(let i=0;i<n;i++)P.push([x-r+(i+.1+.8*R())*cell,y-r+(j+.1+.8*R())*cell]);
  const at=(i,j)=>i<0||j<0||i>=n||j>=n?null:P[j*n+i],im=new Map(),p0=R()*7,p1=R()*7;
  for(let py=0;py<r*2;py++)for(let px=0;px<r*2;px++){const wx=x-r+px,wy=y-r+py,dx=px-r,dy=py-r,an=hi(dy,dx),lim=r*(.72+.2*ze(an*3+p0)+.12*ze(an*7+p1)),d0=Hi(dx,dy);if(d0>lim)continue;const ci=Math.floor(px/cell),cj=Math.floor(py/cell);let a=1e9,b=1e9;for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const q=at(ci+i,cj+j);if(!q)continue;const l=Hi(q[0]-wx,q[1]-wy);if(l<a){b=a;a=l}else if(l<b)b=l}
   const w=wd*(1-d0/lim)**.4,v=Dt((w-(b-a))/w*1.6,0,1)*amt;if(v>.02)im.set(((wy|0)%S+S)%S*S+((wx|0)%S+S)%S,v)}
  const id=g.getImageData(0,0,S,S);for(const [k,v] of im){const i=k*4,q=lt(id.data[i],v*255);id.data[i]=id.data[i+1]=id.data[i+2]=q}g.putImageData(id,0,0)
 }
 const join=(r,g,b)=>{const c=document.createElement('canvas');c.width=c.height=S;const o=c.getContext('2d'),im=o.createImageData(S,S),d=im.data,D=[r,g,b].map(q=>q.getImageData(0,0,S,S).data);for(let i=0;i<d.length;i+=4){d[i]=D[0][i];d[i+1]=D[1][i];d[i+2]=D[2][i];d[i+3]=255}o.putImageData(im,0,0);const t=wrapTex(new zi(c));t.needsUpdate=true;return t};
 { // Road, 64 pixels to the metre.
  const R=dice(62),c=sheet(),t=sheet(),h=sheet();
  c.strokeStyle='#fff';for(let i=0;i<5;i++)crack(c,R,R()*S,R()*S,(R()-.5)*.35,420+R()*360,3.4+R()*1.6,{turn:.30,fork:.035});for(let i=0;i<4;i++)crack(c,R,R()*S,R()*S,Ke/2+(R()-.5)*.3,380+R()*300,3.0+R()*1.5,{turn:.26,fork:.03});
  for(let i=0;i<26;i++){c.strokeStyle=grey(.55+R()*.45);crack(c,R,R()*S,R()*S,R()*7,60+R()*150,1.6+R()*1.5,{turn:.5,fork:.08})}
  for(let i=0;i<5;i++)plates(c,R,R()*S,R()*S,52+R()*52,11+R()*6,2.6,.95);
  // Utility cuts with a sealed edge, square patches, and tar bands run by hand along old cracks.
  for(let i=0;i<7;i++){const x=R()*S,y=R()*S,w=i<2?300+R()*260:50+R()*110,l=i<2?44+R()*22:50+R()*90,a=(R()<.5?0:Ke/2)+(R()-.5)*.05;wrap(t,x,y,w,g=>{g.translate(x,y);g.rotate(a);g.fillStyle=grey(.40+R()*.10);g.fillRect(-w/2,-l/2,w,l);g.lineWidth=3.6;g.strokeStyle='#fff';g.beginPath();const J=dice(i*77+5);for(const [x0,y0,x1,y1] of [[-w/2,-l/2,w/2,-l/2],[w/2,-l/2,w/2,l/2],[w/2,l/2,-w/2,l/2],[-w/2,l/2,-w/2,-l/2]]){for(let k=0;k<=12;k++)g.lineTo(lerp(x0,x1,k/12)+(J()-.5)*3.4,lerp(y0,y1,k/12)+(J()-.5)*3.4)}g.stroke()})}
  t.lineCap='butt';t.strokeStyle='#f4f4f4';for(let i=0;i<9;i++)crack(t,R,R()*S,R()*S,(R()<.5?0:Ke/2)+(R()-.5)*.6,190+R()*330,3.4+R()*1.6,{turn:.24,fork:.012,even:1});
  // Oil: a dark heart, a soft edge and the drips around it.
  for(let i=0;i<16;i++){const x=R()*S,y=R()*S,r=7+R()*20;wrap(t,x,y,r*3,g=>{const q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,'rgba(255,255,255,.62)');q.addColorStop(.6,'rgba(255,255,255,.34)');q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;g.fillRect(x-r,y-r,2*r,2*r)});for(let k=0;k<7;k++){const a=R()*7,d=r*(.6+R()*1.7),rr=.8+R()*2.2,X=x+wt(a)*d,Y=y+ze(a)*d;t.fillStyle='rgba(255,255,255,.55)';wrap(t,X,Y,4,g=>{g.beginPath();g.arc(X,Y,rr,0,7);g.fill()})}}
  // Potholes and ravelled edges.
  for(let i=0;i<6;i++){const x=R()*S,y=R()*S,r=9+R()*15,sd=R()*1e6|0;wrap(h,x,y,r*2.4,g=>{for(const [k,v] of [[1.75,.16],[1.36,.34],[1,.74],[.74,.95]]){g.fillStyle=grey(v);blob(g,dice(sd),x,y,r*k,.34,30,.8);g.fill()}});c.strokeStyle='#fff';for(let k=0;k<4;k++)crack(c,R,x,y,R()*7,30+R()*70,2.2,{fork:.1})}
  h.globalCompositeOperation='lighter';for(let i=0;i<900;i++){const x=R()*S,y=R()*S;h.fillStyle=grey(.10+R()*.22);wrap(h,x,y,4,g=>{g.beginPath();g.arc(x,y,.7+R()*1.5,0,7);g.fill()})}
  U62w.road.value=join(c,t,h)
 }
 { // Sidewalk, 85 pixels to the metre.
  const R=dice(25),c=sheet(),t=sheet(),h=sheet();
  c.strokeStyle='#fff';for(let i=0;i<9;i++)crack(c,R,R()*S,R()*S,R()*7,220+R()*330,1.5+R()*1.0,{turn:.42,fork:.045});for(let i=0;i<9;i++)crack(c,R,(i%3+.2+.6*R())*S/3,(Math.floor(i/3)+.2+.6*R())*S/3,i*2.4+R(),200+R()*240,3.0+R()*1.5,{turn:.52,fork:.05});for(let i=0;i<22;i++){c.strokeStyle=grey(.5+R()*.4);crack(c,R,R()*S,R()*S,R()*7,40+R()*110,.8+R()*.6,{turn:.55,fork:.09})}
  for(let i=0;i<2;i++)plates(c,R,R()*S,R()*S,64+R()*44,19+R()*8,2.6,.95);
  for(let i=0;i<30;i++){const x=R()*S,y=R()*S,r=12+R()*62,sd=R()*1e6|0,v=.10+R()*.26;wrap(t,x,y,r*1.6,g=>{g.fillStyle=`rgba(255,255,255,${v})`;blob(g,dice(sd),x,y,r,.34,34,.5+.5*((sd%97)/97));g.fill();g.lineWidth=1.4;g.strokeStyle=`rgba(255,255,255,${v*.9})`;g.stroke()})}
  for(let i=0;i<150;i++){const x=R()*S,y=R()*S,r=1.3+R()*2.1;t.fillStyle=`rgba(255,255,255,${.45+R()*.5})`;wrap(t,x,y,5,g=>{g.beginPath();g.ellipse(x,y,r,r*(.7+R()*.3),R()*3,0,7);g.fill()})}
  // Drag marks and drips on the way to the bin.
  for(let i=0;i<10;i++){let x=R()*S,y=R()*S;const a=R()*7;for(let k=0;k<14;k++){x+=wt(a)*(5+R()*14)+(R()-.5)*5;y+=ze(a)*(5+R()*14)+(R()-.5)*5;const r=.8+R()*2.4;t.fillStyle='rgba(255,255,255,.42)';const X=x,Y=y;wrap(t,X,Y,5,g=>{g.beginPath();g.arc(X,Y,r,0,7);g.fill()})}}
  for(let i=0;i<30;i++){const x=R()*S,y=R()*S,r=3+R()*13,sd=R()*1e6|0;wrap(h,x,y,r*2,g=>{g.fillStyle=grey(.5);blob(g,dice(sd),x,y,r*1.25,.42,24);g.fill();g.fillStyle=grey(.92);blob(g,dice(sd),x,y,r,.42,24);g.fill()})}
  h.globalCompositeOperation='lighter';for(let i=0;i<1300;i++){const x=R()*S,y=R()*S;h.fillStyle=grey(.12+R()*.3);wrap(h,x,y,3,g=>{g.beginPath();g.arc(x,y,.6+R()*1.1,0,7);g.fill()})}
  U62w.walk.value=join(c,t,h)
 }
 { // Walls, 128 pixels to the metre. Up on the sheet is up on the wall.
  const R=dice(170),c=sheet(),t=sheet(),h=sheet();
  c.strokeStyle='#fff';for(let i=0;i<7;i++)crack(c,R,R()*S,R()*S,Ke/2+(R()-.5)*.9,300+R()*420,2.2+R()*1.6,{turn:.5,fork:.07});for(let i=0;i<26;i++){c.strokeStyle=grey(.4+R()*.5);crack(c,R,R()*S,R()*S,R()*7,60+R()*170,1+R()*1,{turn:.6,fork:.1})}for(let i=0;i<3;i++)plates(c,R,R()*S,R()*S,90+R()*50,30+R()*12,2.2,.7);
  // Runs: a sharp head where the water leaves the ledge, a long tail that thins away.
  for(let i=0;i<120;i++){const x=R()*S,y=R()*S,l=70+R()**2*620,w=1.4+R()**2*18,v=.10+R()*.38;wrap(t,x,y+l/2,l,g=>{const q=g.createLinearGradient(0,y,0,y+l);q.addColorStop(0,`rgba(255,255,255,${v})`);q.addColorStop(.3,`rgba(255,255,255,${v*.7})`);q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;g.beginPath();g.moveTo(x-w/2,y);g.lineTo(x+w/2,y);g.lineTo(x+w*.22,y+l);g.lineTo(x-w*.22,y+l);g.fill()})}
  // Render that has let go, in shells, with a lip.
  for(let i=0;i<13;i++){const x=R()*S,y=R()*S,r=22+R()**2*96,sd=R()*1e6|0,sq=.6+R()*.8;wrap(h,x,y,r*2.4,g=>{for(const [k,v] of [[1.7,.20],[1.32,.36],[1,.96]]){g.fillStyle=grey(v);blob(g,dice(sd),x,y,r*k,.46,46,sq);g.fill()}});c.strokeStyle=grey(.8);for(let k=0;k<3;k++)crack(c,R,x,y,R()*7,r+R()*120,1.6,{fork:.08})}
  h.globalCompositeOperation='lighter';for(let i=0;i<1500;i++){const x=R()*S,y=R()*S;h.fillStyle=grey(.05+R()*.2);wrap(h,x,y,4,g=>{g.beginPath();g.arc(x,y,.7+R()*1.8,0,7);g.fill()})}
  U62w.wall.value=join(c,t,h)
 }
}
const wearGLSL='uniform sampler2D uWear;uniform vec2 uSunXZ;float tar62=0.,wet62=0.;';
// The road. Two turns of the sheet at different scales, swapped by slow noise, so the same crack never lines up twice.
// a, b, c1 and c2 were already read by the asphalt above: they are used again here instead of reading more.
const roadWear=`
 {const mat2 T=mat2(.819,.574,-.574,.819);vec2 A=q/16.,s=uSunXZ*.030/16.;if(c1.b>.47){A=T*q/19.+.37;s=T*uSunXZ*.030/19.;}
  vec2 gx=dFdx(q)/24.,gy=dFdy(q)/24.;vec3 W=textureGrad(uWear,A,gx,gy).rgb,L=textureGrad(uWear,A+s,gx,gy).rgb;
  float old=.72+.28*smoothstep(.30,.60,c1.r),cr=W.r*old,patch9=smoothstep(.30,.38,W.g)*(1.-smoothstep(.62,.80,W.g)),seal=smoothstep(.62,.86,W.g),oil9=smoothstep(.04,.30,W.g)*(1.-patch9)*(1.-seal),hole=smoothstep(.46,.72,W.b);
  // Bleached, bound-out surface: pale where the binder has gone, darker where tires keep it closed.
  diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.85,.85,.88),vec3(1.20,1.18,1.13),smoothstep(.30,.66,c2.g)),uGrain);
  diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.60,.61,.64),uGrain*patch9*.85);
  diffuseColor.rgb*=1.-uGrain*.46*oil9;
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.026,.026,.029),uGrain*seal*.88);tar62=uGrain*max(seal,oil9*.55);
  // A hole shows gravel and base under a broken lip.
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.150,.130,.105)*(.45+1.5*a.r),uGrain*hole*.9);
  diffuseColor.rgb*=1.-uGrain*.55*clamp((W.b-L.b)*1.3,0.,1.);diffuseColor.rgb*=1.+uGrain*.55*clamp((L.b-W.b)*1.3,0.,1.);
  diffuseColor.rgb*=1.-uGrain*.84*cr;diffuseColor.rgb*=1.+uGrain*.55*clamp(L.r-W.r,0.,1.)*old;}
`;
// The sidewalk. Each slab was poured on its own day: its own tone, its own dirt, some relaid, chipped along the joints.
// k1, k2 (slow noise) and s1, s2 (sand) come from the pavement code above.
const walkWear=slab=>`
 {vec3 W=texture2D(uWear,q/12.).rgb,L=texture2D(uWear,(q+uSunXZ*.014)/12.).rgb;float zone=smoothstep(.38,.56,k1.b);
  float k7=mix(.62,1.,zone),st9=W.g,ch=smoothstep(.40,.85,W.b);`+(slab?`
  vec2 sl=vMapUv*4.,id=floor(sl),f=fract(sl);float k=h21(id+3.7),k9=h21(id+11.3),jd=min(min(f.x,1.-f.x),min(f.y,1.-f.y)),rag=s2.b;
  k7*=mix(.42,1.,step(.30,h21(id+23.1)));vec3 tone=mix(vec3(.80,.79,.77),vec3(1.12,1.10,1.06),k);if(k9>.88)tone=vec3(1.24,1.25,1.26);if(k9<.07)tone=vec3(.70,.67,.64);
  diffuseColor.rgb*=mix(vec3(1.),tone*(.94+.12*mix(f.x,1.-f.y,k9)),uGrain);
  float dirt=(1.-smoothstep(.0,.055+.05*rag,jd))*(.35+.90*k2.g),moss=smoothstep(.48,.64,k1.g);
  diffuseColor.rgb*=1.-uGrain*.42*dirt;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.092,.098,.052),uGrain*moss*(1.-smoothstep(.0,.022+.02*rag,jd))*.75);
  ch=max(ch,smoothstep(.0,.006,(rag-.50)*.085-jd));`:'')+`
  diffuseColor.rgb*=mix(vec3(1.),vec3(.60,.56,.50),uGrain*clamp(st9,0.,1.)*.80);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.205,.185,.160)*(.35+1.35*s2.r),uGrain*ch*.72);
  diffuseColor.rgb*=1.-uGrain*.42*clamp((W.b-L.b)*1.4,0.,1.);
  diffuseColor.rgb*=1.-uGrain*.90*min(1.,W.r*k7*1.25);diffuseColor.rgb*=1.+uGrain*.22*k7*clamp(L.r-W.r,0.,1.);}
`;
// The walls. Rain leaves the sills and runs, frost opens cracks, render falls and shows the brick behind it, the foot stays damp.
// h, g1, run and soot9 come from the wall code above.
const wallWear=(win,skin)=>`
 {float y=vW62.y;vec2 a=vec2(h,y)/8.;vec3 W=texture2D(uWear,a).rgb`+(skin===1||skin===3||skin===5?`,U=texture2D(uWear,a+vec2(0.,.0042)).rgb`:'')+`;
  float open=1.,run9=0.,zone=smoothstep(.40,.58,soot9.b),low=1.-smoothstep(1.,7.,y);`+(win?`
  vec2 b=fract(vMapUv*4.),cell=floor(vMapUv*4.);const vec4 w=vec4(${win.map(v=>v.toFixed(4)).join(',')});
  open=1.-step(w.x,b.x)*step(b.x,w.z)*step(w.y,b.y)*step(b.y,w.w);
  float drop=w.y-b.y,col=smoothstep(w.x-.075,w.x-.02,b.x)*(1.-smoothstep(w.z+.02,w.z+.075,b.x)),kk=h21(cell+floor(vW62.xz*.055));
  run9=col*step(0.,drop)*exp(-drop*mix(9.,3.2,kk))*(.20+1.1*smoothstep(.30,.66,run))*(.45+.75*kk);
  float corner=exp(-abs(b.x-w.x)*46.)+exp(-abs(b.x-w.z)*46.);run9+=corner*step(0.,drop)*exp(-drop*4.)*.55;`:'')+`
  float cr=W.r*mix(.25,1.,max(zone,low*.6)),wash=W.g;
  diffuseColor.rgb*=1.-uGrain*open*.50*clamp(run9,0.,1.);
  diffuseColor.rgb*=mix(vec3(1.),vec3(${skin===4?'.72,.52,.38':'.62,.60,.57'}),uGrain*open*wash*${skin===0?'.35':'.80'});`+(skin===1||skin===3||skin===5?`
  float ex=smoothstep(.62,.70,W.b)*max(zone,low),up=smoothstep(.62,.70,U.b)*max(zone,low);
  if(ex>.01){vec2 k=vec2(h/.23,y/.077);k.x+=.5*mod(floor(k.y),2.);vec2 c=fract(k),fw=fwidth(k);float far=smoothstep(.25,.9,max(fw.x,fw.y)),mo=max(smoothstep(.045+fw.x*.5,.0,min(c.x,1.-c.x)),smoothstep(.12+fw.y*.5,.02,min(c.y,1.-c.y)));
   vec3 br=mix(vec3(.20,.075,.045),vec3(.37,.155,.095),h21(floor(k)));br=mix(mix(br,vec3(.27,.245,.215),mo),vec3(.275,.13,.095),far);diffuseColor.rgb=mix(diffuseColor.rgb,br*(.75+.5*g1.g),uGrain*open*ex);}
  diffuseColor.rgb*=1.-uGrain*open*.62*clamp(ex-up,0.,1.);diffuseColor.rgb*=1.+uGrain*open*.30*clamp(up-ex,0.,1.);`:skin===2?`
  float salt=smoothstep(.30,.60,W.b)*(1.-smoothstep(.75,.95,W.b))*zone;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.46,.42,.37),uGrain*open*salt*.42);float gone=smoothstep(.80,.95,W.b)*zone;diffuseColor.rgb*=1.-uGrain*open*gone*.45;`:'')+`
  diffuseColor.rgb*=1.-uGrain*open*${skin===0?'.10':'.70'}*cr;
  float foot9=1.-smoothstep(.0,.5+1.7*run,y);diffuseColor.rgb*=mix(vec3(1.),vec3(.55,.54,.49),uGrain*open*foot9*.85);}
`;
// Trim, posts, kerbs and street furniture: chips, grime in the runs, nothing factory fresh.
const trimWear=`
 {float h=vW62.x+vW62.z;vec3 W=texture2D(uWear,vec2(h,vW62.y+vW62.x*.23)/5.).rgb;float n=texture2D(uCloud,vec2(h,vW62.y)*.09).r;diffuseColor.rgb*=(1.+uGrain*.62*(n-.47))*(1.-uGrain*(.34*W.g+.30*W.r+.16*W.b));}
`;
