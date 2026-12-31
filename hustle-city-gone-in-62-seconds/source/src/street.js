// STREET LEVEL. Shops you can look into, architecture with depth, and 25 theft sites that
// are what their names say. Near detail and a flat far version swap by 90 m cell.
class CellMesher extends Mesher{
 constructor(size,near){super();this.size=size;this.near=near;this.cells=new Map()}
 bin(mat,x,z){const cx=Math.floor(x/this.size),cz=Math.floor(z/this.size),key=mat.id+'/'+cx+'/'+cz;let b=this.bins.get(key);
  if(!b)this.bins.set(key,b={mat,ox:(cx+.5)*this.size,oz:(cz+.5)*this.size,cell:cx+'/'+cz,p:[],n:[],uv:[],c:[],ix:[]});return b}
 flush(){for(const b of this.bins.values()){const g=new $n();for(const [k,v,n] of [['position',b.p,3],['normal',b.n,3],['uv',b.uv,2],['color',b.c,3]])g.setAttribute(k,new An(v,n));g.setIndex(b.ix);g.computeBoundingSphere();
   const o=new Dn(g,b.mat);o.position.set(b.ox,0,b.oz);o.receiveShadow=true;o.castShadow=this.near&&!b.mat.userData.flat&&!b.mat.userData.noShadow;o.matrixAutoUpdate=false;o.updateMatrix();s.add(o);let c=this.cells.get(b.cell);if(!c)this.cells.set(b.cell,c={x:b.ox,z:b.oz,list:[]});c.list.push(o)}this.bins.clear()}
}
const fine=new CellMesher(90,true),coarse=new CellMesher(90,false);
function swapDetail(){const p=e.position,r=quality===0&&!software?150:fx?[phoneLike?170:230,150,120,100][load62]:150;for(const [k,c] of fine.cells){const on=Hi(c.x-p.x,c.z-p.z)<r;if(c.on===on)continue;c.on=on;for(const o of c.list)o.visible=on;const f=coarse.cells.get(k);if(f)for(const o of f.list)o.visible=!on}}
// ---- Shop catalogue: name, ink, board, face, room, awning.
const shopsHC=[
 ['SLAPS DELI','#ffe9b8','#8e2a1c','900 58px Arial Black,Arial',0,0xa53a28],['62 AUTO GLASS','#0e2a3a','#7fd0e8','italic 900 50px Arial',9,0],['CROWN PAWN','#f7c948','#1c1a16','700 54px Georgia,serif',7,0],['Night Owl','#ffb0e6','#241238','italic 700 62px Georgia,serif',1,0x2d1a4a],
 ['HUSTLE KICKS','#ffffff','#e2542c','italic 900 52px Impact,Arial',3,0],['Piston Cafe','#3a1e10','#e8d4ac','italic 700 60px Georgia,serif',4,0x4b6b4a],['BLOCK RADIO','#101010','#f2c230','900 54px Impact,Arial',15,0],['LUCKY LAUNDRY','#ffffff','#2f77b8','900 48px Arial',6,0x2f77b8],
 ['Fade Theory','#f3efe6','#20242a','italic 700 58px Georgia,serif',5,0],['SOL Y MAR TACOS','#fff2c4','#0f7a72','900 46px Arial',0,0xe08a2c],['PAGE & SPINE','#efe2c8','#27432f','700 52px Georgia,serif',10,0x27432f],['BLOOM','#ffffff','#c4577a','300 66px Georgia,serif',11,0xf0b9c8],
 ['IRON HOUSE GYM','#f04a32','#16181b','900 46px Impact,Arial',12,0],['Harbor Prints','#17324a','#e9e3d5','700 54px Georgia,serif',13,0],['TWO SLICE PIZZA','#ffffff','#b32a24','900 48px Arial',14,0xb32a24],['ELECTRO HUT','#19e0c4','#0f1a24','900 52px Impact,Arial',7,0],
 ['Velvet Thread','#f6dfc0','#4a1f33','italic 700 56px Georgia,serif',2,0x4a1f33],['KEY & LOCK','#1b1b1b','#d9b24a','900 56px Arial',9,0],['TOP SHELF WINE','#ecd7a4','#3a1720','700 48px Georgia,serif',1,0x3a1720],['PIXEL PIT','#ff5ad0','#14102a','900 60px Courier New,monospace',8,0],
 ['MAIN ST BARBER','#ffffff','#27406e','700 46px Georgia,serif',5,0],['Green Grocer','#f4f1dc','#4d7a35','italic 700 56px Georgia,serif',11,0x4d7a35],['QUAY BAIT CO','#12303c','#cfe0dd','900 50px Arial',13,0x35606b],['LAST CALL','#ffcf6a','#1a1410','italic 900 60px Impact,Arial',1,0]
];
const roomArt=[ // 256 px tiles: what stands against the back wall
 g=>{shelf(g,3,['#c98a3c','#d8b04a','#9c4a2c']);counter(g,'#d9d2c4','#7a4a2c');for(let i=0;i<6;i++){g.fillStyle='#e8c98a';g.fillRect(24+i*36,150,26,12)}board(g)},
 g=>{shelf(g,5,['#3a6a4a','#8a2c34','#c79a3a','#2c4a7a'],1);counter(g,'#4a2c1c','#2a1710')},
 g=>{rail(g,['#b8402e','#e6e0d2','#2f4a6a','#caa24a','#6a3a5a']);mannequin(g,60);mannequin(g,196)},
 g=>{for(let j=0;j<4;j++)for(let i=0;i<7;i++){g.fillStyle='#d9d4c9';g.fillRect(14+i*34,44+j*36,28,3);g.fillStyle=['#e2542c','#f2f2f2','#2c6ad8','#1c1c1c','#e8b83a'][(i*3+j)%5];g.beginPath();g.ellipse(28+i*34,38+j*36,12,6,0,0,7);g.fill();g.fillRect(16+i*34,38+j*36,24,6)}bench(g)},
 g=>{board(g);counter(g,'#5a3a24','#c9b48a');drawTable(g,60);drawTable(g,190);lampRow(g)},
 g=>{for(let i=0;i<3;i++){g.fillStyle='#cfe0e8';g.fillRect(22+i*78,50,56,76);g.strokeStyle='#d8b04a';g.lineWidth=4;g.strokeRect(22+i*78,50,56,76);g.fillStyle='#8a1f22';g.fillRect(34+i*78,150,32,40);g.fillRect(34+i*78,190,32,10);g.fillStyle='#b9bec2';g.fillRect(46+i*78,200,8,24)}},
 g=>{for(let j=0;j<2;j++)for(let i=0;i<6;i++){g.fillStyle='#e9ecee';g.fillRect(12+i*40,82+j*62,36,58);g.fillStyle='#39434c';g.beginPath();g.arc(30+i*40,114+j*62,13,0,7);g.fill();g.fillStyle='#7fb0c8';g.beginPath();g.arc(30+i*40,114+j*62,9,0,7);g.fill()}},
 g=>{for(let i=0;i<8;i++){g.fillStyle='#101418';g.fillRect(14+i%4*60,42+(i>>2)*54,50,36);const v=g.createLinearGradient(0,40,0,130);v.addColorStop(0,['#3a8ad8','#d85a8a','#3ad8a8','#d8a83a'][i%4]);v.addColorStop(1,'#12202c');g.fillStyle=v;g.fillRect(17+i%4*60,45+(i>>2)*54,44,30)}counter(g,'#c9ced2','#3a4148')},
 g=>{for(let i=0;i<5;i++){g.fillStyle='#15101f';g.fillRect(14+i*48,60,38,150);g.fillStyle=['#ff5ad0','#3ad8f0','#ffd24a','#7a5aff','#5aff9a'][i];g.fillRect(18+i*48,64,30,14);g.fillStyle='#0c1c34';g.fillRect(18+i*48,84,30,34);for(let k=0;k<7;k++){g.fillStyle=['#ff5ad0','#3ad8f0','#ffd24a'][k%3];g.fillRect(20+i*48+(k*11)%26,88+(k*7)%26,3,3)}}},
 g=>{g.fillStyle='#6a7278';g.fillRect(16,60,224,90);for(let i=0;i<44;i++){g.fillStyle=['#c9ced2','#d8a03a','#b8402e'][i%3];g.fillRect(22+(i%11)*20,66+(i/11|0)*20,3+(i*7)%7,14)}counter(g,'#b8402e','#3a4148')},
 g=>{shelf(g,6,['#8a2c34','#2f5a7a','#c79a3a','#3a6a4a','#5a3a6a','#d8cdb4'],1)},
 g=>{for(let j=0;j<4;j++)for(let i=0;i<11;i++){g.fillStyle='#3f6a34';g.beginPath();g.arc(20+i*22,66+j*38,11,0,7);g.fill();g.fillStyle=['#e85a7a','#f2c84a','#f2f2f2','#a85ad8','#e8743a'][(i+j*2)%5];for(let k=0;k<4;k++){g.beginPath();g.arc(14+i*22+(k*7)%14,60+j*38+(k*5)%12,3.4,0,7);g.fill()}}counter(g,'#8a6a44','#6a4e30')},
 g=>{for(let i=0;i<4;i++){g.fillStyle='#22262b';g.fillRect(20+i*58,96,6,100);g.fillRect(58+i*58,96,6,100);g.fillStyle='#c9ced2';g.fillRect(14+i*58,112,56,4);g.fillStyle='#101214';for(const x of [12,64]){g.beginPath();g.ellipse(x+i*58,114,5,16,0,0,7);g.fill()}}g.fillStyle='#8fb0c0';g.fillRect(10,40,236,46)},
 g=>{for(const [x,y,w,h,c] of [[18,46,64,48,'#4a7a9a'],[96,40,52,70,'#c8743a'],[164,50,72,44,'#3a6a4a'],[30,112,50,44,'#d8b04a'],[100,126,70,40,'#7a3a5a']]){g.fillStyle='#efe9dc';g.fillRect(x-4,y-4,w+8,h+8);g.fillStyle=c;g.fillRect(x,y,w,h);g.fillStyle='rgba(255,255,255,.28)';g.beginPath();g.moveTo(x,y+h);g.lineTo(x+w*.4,y+h*.35);g.lineTo(x+w,y+h);g.fill()}counter(g,'#e6e0d2','#8d9599')},
 g=>{g.fillStyle='#8a4a34';g.fillRect(70,40,116,120);g.fillStyle='#1a0c08';g.beginPath();g.ellipse(128,118,42,26,0,0,7);g.fill();g.fillStyle='#ff8a2c';g.beginPath();g.ellipse(128,126,30,12,0,0,7);g.fill();counter(g,'#e6e0d2','#b32a24');board(g)},
 g=>{for(let j=0;j<3;j++)for(let i=0;i<8;i++){g.fillStyle=['#101010','#b8402e','#2f6f93','#e8b83a','#6a3a7a'][(i*2+j)%5];g.fillRect(14+i*29,46+j*42,25,32);g.fillStyle='#f0ece0';g.beginPath();g.arc(26+i*29,62+j*42,7,0,7);g.fill()}counter(g,'#2a2a2e','#f2c230')}
];
function shelf(g,n,cols,tall=0){for(let j=0;j<n;j++){const y=40+j*(150/n),h=150/n-7;g.fillStyle='#5a4632';g.fillRect(10,y+h,236,5);let x=14;while(x<240){const w=5+Ai()*(tall?5:13);g.fillStyle=cols[Math.floor(Ai()*cols.length)];const k=h*(.6+Ai()*.38);g.fillRect(x,y+h-k,w,k);g.fillStyle='rgba(255,255,255,.22)';g.fillRect(x,y+h-k*.7,w,k*.22);x+=w+1.5}}}
function counter(g,a,b){g.fillStyle=b;g.fillRect(0,170,256,60);g.fillStyle=a;g.fillRect(0,162,256,10);g.fillStyle='rgba(0,0,0,.25)';for(let i=1;i<6;i++)g.fillRect(i*43,174,2,54)}
function board(g){g.fillStyle='#17201c';g.fillRect(30,14,196,30);g.fillStyle='#e9e4d2';for(let i=0;i<3;i++)for(let j=0;j<3;j++)g.fillRect(40+i*62,20+j*8,30+((i*7+j*11)%18),2.6)}
function rail(g,c){g.fillStyle='#b9bec2';g.fillRect(16,60,224,4);for(let i=0;i<26;i++){g.fillStyle=c[i%c.length];g.fillRect(20+i*8.4,66,7,62+(i*13)%18)}}
function mannequin(g,x){g.fillStyle='#e9e2d4';g.beginPath();g.arc(x,112,9,0,7);g.fill();g.fillStyle=x<100?'#2f4a6a':'#b8402e';g.fillRect(x-15,124,30,52);g.fillStyle='#2a2a2e';g.fillRect(x-11,176,9,50);g.fillRect(x+2,176,9,50)}
function bench(g){g.fillStyle='#3a3d44';g.fillRect(60,204,136,14);g.fillRect(70,218,8,20);g.fillRect(178,218,8,20)}
function drawTable(g,x){g.fillStyle='#4a2f1c';g.fillRect(x-30,186,60,6);g.fillRect(x-3,192,6,40);g.fillStyle='#f2efe6';g.fillRect(x-14,179,9,7);g.fillRect(x+8,179,9,7)}
function lampRow(g){for(const x of [50,128,206]){g.fillStyle='#222';g.fillRect(x-1,0,2,56);g.fillStyle='#ffd890';g.beginPath();g.arc(x,60,9,0,7);g.fill()}}
let roomAtlas=null;const U62b={room:{value:1},lit:{value:.3},atlas:{value:null}};
function streetMaterials(){
 const M=cityMats;
 roomAtlas=printSurface(1024,1024,g=>{roomArt.forEach((f,i)=>{g.save();g.translate(i%4*256,(i>>2)*256);const v=g.createLinearGradient(0,0,0,256);const c=[['#cbb48e','#8d7450'],['#57434a','#2a1c22'],['#d8cfc4','#a89a8c'],['#e2e4e4','#a9adb0'],['#b98f68','#6a4a34'],['#cdd6d8','#8b989c'],['#c9dde6','#8fa8b4'],['#8f99a4','#4b545e']][i%8];v.addColorStop(0,c[0]);v.addColorStop(1,c[1]);g.fillStyle=v;g.fillRect(0,0,256,256);f(g);g.fillStyle='rgba(0,0,0,.18)';g.fillRect(0,236,256,20);g.restore()})});
 roomAtlas.flipY=false;U62b.atlas.value=roomAtlas;
 // Far texture and sign boards: 4 x 6 cells.
 const paint=mode=>g=>{shopsHC.forEach(([name,ink,back,font,room],i)=>{const x=i%4*512,y=(i>>2)*256;g.save();g.translate(x,y);
   if(mode==='map'){g.fillStyle=['#6d5a4a','#4e5a62','#7a6a58','#3c4048','#8a8074'][i%5];g.fillRect(0,0,512,256)}else{g.fillStyle='#000';g.fillRect(0,0,512,256)}
   g.fillStyle=mode==='map'?back:'#000';if(mode==='glow'){g.globalAlpha=.32;g.fillStyle=back}g.fillRect(12,6,488,58);g.globalAlpha=1;g.font=font;g.textAlign='center';g.textBaseline='middle';g.fillStyle=ink;g.fillText(name,256,37,452);
   for(const [a,b] of i%2?[[30,300],[392,90]]:[[30,150],[292,190]]){if(mode==='map'){g.drawImage(roomAtlas.image,room%4*256,(room>>2)*256+20,256,200,a,78,b,146);g.fillStyle='rgba(20,34,46,.38)';g.fillRect(a,78,b,146)}else{g.globalAlpha=.55;g.drawImage(roomAtlas.image,room%4*256,(room>>2)*256+20,256,200,a,78,b,146);g.globalAlpha=1}}
   if(mode==='map'){g.fillStyle='#1c2126';g.fillRect(i%2?334:196,74,54,180);g.fillStyle='rgba(0,0,0,.35)';g.fillRect(0,226,512,30)}g.restore()})};
 const map=printSurface(2048,1536,paint('map')),glow=printSurface(2048,1536,paint('glow'));for(const t of [map,glow])t.anisotropy=8;
 M.board=new Vn({map,emissiveMap:glow,emissive:0xffffff,emissiveIntensity:.4,vertexColors:true,roughness:.55});M.board.userData.kind='shop';
 // Glass with a room behind it. The view ray is intersected with the room box per pixel.
 M.pane=new Vn({color:0x0b1014,roughness:.06,metalness:.1,vertexColors:true,envMapIntensity:1.25});M.pane.userData.noShadow=true;
 M.pane.onBeforeCompile=sh=>{sh.uniforms.uAtlas=U62b.atlas;sh.uniforms.uLit=U62b.lit;
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWp,vWn;varying vec2 vRm;varying float vId;').replace('#include <project_vertex>','#include <project_vertex>\nvWp=(modelMatrix*vec4(transformed,1.)).xyz;vWn=normal;vRm=uv;vId=color.r*255.;');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vWp,vWn;varying vec2 vRm;varying float vId;uniform sampler2D uAtlas;uniform float uLit;')
   .replace('#include <color_fragment>','')
   .replace('#include <emissivemap_fragment>',`{vec3 Nn=normalize(vWn),Tt=normalize(cross(vec3(0.,1.,0.),Nn)),V=normalize(vWp-cameraPosition);vec3 d=vec3(dot(V,Tt),V.y,-dot(V,Nn));d.z=max(d.z,.05);
    vec3 R=vec3(6.6,3.5,4.6),p=vec3(clamp(vRm.x,.01,6.59),clamp(vRm.y,.01,3.49),0.);vec3 t=vec3(((d.x>0.?R.x:0.)-p.x)/(abs(d.x)<1e-4?1e-4:d.x),((d.y>0.?R.y:0.)-p.y)/(abs(d.y)<1e-4?1e-4:d.y),R.z/d.z);
    float k=min(t.x,min(t.y,t.z));vec3 h=p+d*k;float id=floor(vId+.5);vec2 cell=vec2(mod(id,4.),floor(id/4.));vec3 c;
    if(k==t.z)c=texture2D(uAtlas,(cell+vec2(clamp(h.x/R.x,.01,.99),clamp(1.-h.y/R.y,.01,.99)))/4.).rgb;
    else if(k==t.y)c=d.y>0.?vec3(.62,.60,.56)+step(.86,sin(h.x*2.4)*sin(h.z*2.2+1.))*vec3(3.4,3.,2.4):mix(vec3(.24,.17,.12),vec3(.34,.27,.2),step(.5,fract(h.x*.9+floor(h.z*1.1)*.5)));
    else c=texture2D(uAtlas,(cell+vec2(clamp(h.z/R.z,.02,.98),clamp(1.-h.y/R.y,.02,.98)))/4.).rgb*.62;
    c*=c;c*=mix(1.,.42,h.z/R.z);totalEmissiveRadiance+=c*uLit;}`)};
 M.sheen=new Vn({color:0x7d8a92,roughness:.08,metalness:.55,vertexColors:true});
}
// Local frame along a wall. t runs left to right seen from the street, n points out.
function wallFrame(x0,z0,x1,z1){const l=Hi(x1-x0,z1-z0),tx=(x1-x0)/l,tz=(z1-z0)/l,ox=-tz,oz=tx;
 return {l,at:(u,y,o)=>[x0+tx*u+ox*o,y,z0+tz*u+oz*o],
  slab(M,u0,u1,y0,y1,o0,o1,c,mesh=fine){const P=this.at;mesh.quad(M,P(u0,y0,o1),P(u1,y0,o1),P(u1,y1,o1),P(u0,y1,o1),undefined,c);mesh.quad(M,P(u1,y0,o1),P(u1,y0,o0),P(u1,y1,o0),P(u1,y1,o1),undefined,c);mesh.quad(M,P(u0,y0,o0),P(u0,y0,o1),P(u0,y1,o1),P(u0,y1,o0),undefined,c);mesh.quad(M,P(u0,y1,o1),P(u1,y1,o1),P(u1,y1,o0),P(u0,y1,o0),undefined,c);if(y0>.3)mesh.quad(M,P(u0,y0,o0),P(u1,y0,o0),P(u1,y0,o1),P(u0,y0,o1),undefined,c)},
  face(M,u0,u1,y0,y1,o,uv,c=0xffffff,mesh=fine){const P=this.at;mesh.quad(M,P(u0,y0,o),P(u1,y0,o),P(u1,y1,o),P(u0,y1,o),uv,c)}}
}
const boardUV=(i,y0=0,y1=1,x0=0,x1=1)=>{const a=(i%4+x0)/4,b=(i%4+x1)/4,r=i>>2,t=1-(r+1-y1)/6,l=1-(r+1-y0)/6;return [a,l,b,l,b,t,a,t]};
let shopTurn=0;
function shopFront(x0,z0,x1,z1,H,tower){
 const F=wallFrame(x0,z0,x1,z1),n=lt(1,Math.round(F.l/7.2)),w=F.l/n,M=cityMats;
 for(let k=0;k<n;k++){
  const i=(shopTurn+=5+(k%3))%24,[, ,,,room,awn]=shopsHC[i],a=k*w,b=a+w,pier=tower?0xcfc6b6:[0x6d5a4a,0x4e5a62,0x86735f,0x3c4048,0x8a8074][i%5],trim=[0x20262b,0x4a3526,0xd9d2c4,0x1f3a33][i%4],flip=i%2;
  F.face(M.board,a,b,0,H,0,boardUV(i),0xffffff,coarse);
  F.slab(M.plain,a,a+.42,0,H-.25,-.2,.16,pier);F.slab(M.plain,b-.42,b,0,H-.25,-.2,.16,pier);
  const d0=flip?b-2.1:a+w*.5-.75,d1=d0+1.5,y0=.52,y1=H-1.25;
  // Glazing either side of a recessed entrance.
  for(const [u0,u1] of [[a+.42,d0],[d1,b-.42]]){if(u1-u0<.5)continue;
   F.slab(M.plain,u0,u1,0,y0,-.2,.07,trim);
   const m0=(u0-a)/w*6.6,m1=(u1-a)/w*6.6,P=F.at;fine.quad(M.pane,P(u0,y0,-.06),P(u1,y0,-.06),P(u1,y1,-.06),P(u0,y1,-.06),[m0,y0,m1,y0,m1,y1,m0,y1],new $e(room/255,0,0));
   for(const u of [u0,u1])F.slab(M.metal,u-.03,u+.03,y0,y1,-.1,.03,0x2a2f34);for(let q=1,c=Math.round((u1-u0)/1.7);q<c;q++){const u=lerp(u0,u1,q/c);F.slab(M.metal,u-.022,u+.022,y0,y1,-.08,.02,0x2a2f34)}
   F.slab(M.metal,u0,u1,y1-.62,y1-.57,-.08,.02,0x2a2f34)}
  {const D=-.95,P=F.at;fine.quad(M.plain,P(d0,0,0),P(d0,0,D),P(d0,y1,D),P(d0,y1,0),undefined,trim);fine.quad(M.plain,P(d1,0,D),P(d1,0,0),P(d1,y1,0),P(d1,y1,D),undefined,trim);fine.quad(M.plain,P(d0,y1,D),P(d1,y1,D),P(d1,y1,0),P(d0,y1,0),undefined,0x34383c);
   fine.quad(M.pane,P(d0+.1,.12,D),P(d1-.1,.12,D),P(d1-.1,2.5,D),P(d0+.1,2.5,D),[2.6,.1,4,.1,4,2.5,2.6,2.5],new $e(room/255,0,0));F.face(M.plain,d0,d1,2.5,y1,D,undefined,trim);F.slab(M.metal,d0+.05,d0+.13,0,2.5,D,D+.05,0x3a4046);F.slab(M.metal,d1-.13,d1-.05,0,2.5,D,D+.05,0x3a4046);F.slab(M.metal,d1-.32,d1-.27,.8,1.5,D,D+.09,0xc9b27a);F.face(M.paving,d0,d1,.02,.021,0)}
  // Board, cornice, picture lamps.
  F.slab(M.plain,a+.30,b-.30,y1+.02,H-.24,-.1,.17,0x1a1d21);F.face(M.board,a+.36,b-.36,y1+.10,H-.31,.176,boardUV(i,.758,.97,.03,.97));
  F.slab(M.plain,a,b,H-.25,H,-.2,.36,tower?0xd8d0c2:0x9a8f80);
  for(const q of [.25,.5,.75]){const u=lerp(a,b,q);F.slab(M.metal,u-.02,u+.02,H-.30,H-.26,.16,.58,0x24282c);F.slab(M.glow,u-.09,u+.09,H-.36,H-.31,.46,.62,0xffdf9e)}
  if(awn){const P=F.at,y=y1-.02;fine.quad(M.plain,P(a+.35,y-.72,1.35),P(b-.35,y-.72,1.35),P(b-.35,y,.12),P(a+.35,y,.12),undefined,awn);fine.quad(M.plain,P(b-.35,y-.74,1.35),P(a+.35,y-.74,1.35),P(a+.35,y-.02,.12),P(b-.35,y-.02,.12),undefined,0x3a3632);for(let q=0,c=9;q<c;q++){const u0=lerp(a+.35,b-.35,q/c),u1=lerp(a+.35,b-.35,(q+1)/c);fine.quad(M.plain,P(u0,y-.96,1.352),P(u1,y-.96,1.352),P(u1,y-.72,1.352),P(u0,y-.72,1.352),undefined,q%2?0xf3eee2:awn)}}
  else if(i%3===0){ // blade sign
   const u=b-.21,P=F.at,yb=H+.15;for(const s1 of [.05,-.05]){const q=[P(u+s1,yb,.35),P(u+s1,yb,1.95),P(u+s1,yb+.62,1.95),P(u+s1,yb+.62,.35)];fine.quad(M.board,...(s1>0?[q[1],q[0],q[3],q[2]]:q),boardUV(i,.758,.97,.03,.97))}F.slab(M.metal,u-.03,u+.03,yb+.64,yb+.70,0,2.0,0x24282c)}
  // Things on the pavement.
  if(i%4===1&&!awn){const P=F.at(a+1.4,0,.6);fine.box(M.plain,P[0],.55,P[2],.62,.95,.5,shopsHC[i][4]*0x20101+0x50403a)}
  if(room===4||room===14||room===0)for(const q of [.22,.78]){const c=F.at(lerp(a,b,q),0,1.5);fine.box(M.plain,c[0],.74,c[2],.72,.04,.72,0xe6e0d2);fine.box(M.metal,c[0],.37,c[2],.06,.74,.06,0x2a2f34);for(const e1 of [-1,1]){const h=F.at(lerp(a,b,q)+e1*.62,0,1.5);fine.box(M.plain,h[0],.45,h[2],.40,.05,.40,0x8a4a2c);fine.box(M.metal,h[0],.22,h[2],.05,.45,.05,0x2a2f34)}}
  if(room===11)for(let q=0;q<5;q++){const c=F.at(lerp(a+.8,b-.8,q/4),0,.55);fine.box(M.plain,c[0],.28,c[2],.7,.5,.5,0x7a5a3a);fine.box(M.leaf62??M.plain,c[0],.62,c[2],.62,.2,.42,[0xd85a7a,0xe8b83a,0x5f9a3c,0xe6743a,0xa85ad8][q])}
 }
}
// Blank flanks get service life instead: doors, meters, pipes, vents, paint.
function masonry(){
 const M=cityMats,wall=(bw,bh,gap,vary,seed)=>{const S=512,rnd=(a,b)=>{const v=Math.sin(a*127.1+b*311.7+seed)*43758.5453;return v-Math.floor(v)};
  const draw=mode=>(g,w,h)=>{g.fillStyle=mode==='map'?'#b9b4aa':'#6a6a6a';g.fillRect(0,0,w,h);const rowsN=S/bh;for(let r=0;r<rowsN;r++)for(let c=-1;c<S/bw;c++){const cc=(c+S/bw)%(S/bw),v=rnd(cc,r),x=c*bw+(r%2)*bw/2;const k=mode==='map'?Math.round(255-vary*v):Math.round(200+45*rnd(cc+9,r));g.fillStyle=mode==='map'?`rgb(${k},${k-(v>.8?10:0)},${k-(v>.8?16:0)})`:`rgb(${k},${k},${k})`;g.fillRect(x+gap/2,r*bh+gap/2,bw-gap,bh-gap)}
   if(mode==='map')for(let q=0;q<2600;q++){g.fillStyle=q%2?'rgba(20,16,12,.10)':'rgba(255,250,240,.10)';g.fillRect(rnd(q,1)*w,rnd(q,2)*h,1+rnd(q,3)*5,1+rnd(q,4)*3)}};
  const m=new Vn({map:wrapTex(printSurface(S,S,draw('map'))),vertexColors:true,roughness:.92});m.userData.relief=printSurface(S,S,draw('relief'));m.userData.masonry=true;return m};
 M.brick=wall(64,21.3333,4,92,1);M.block=wall(128,64,4,40,5);
 // Paste-ups, ghost signs and tags. One sheet, eight pieces.
 const piece=[['THE LOWRIDERS','LIVE AT THE MARQUEE','#f2c14e','#7a1f2a'],['CROWN CUP','62 LAPS / ONE NIGHT','#1f2a44','#f4ead6'],['SPARK DETAIL','HAND WASH / WAX','#e8f2f6','#1f5f8f'],['KEEP CROWN RUN LOUD','DISTRICT COUNCIL','#e0672c','#1b1d22']];
 M.paste=new Vn({alphaTest:.35,roughness:.9,vertexColors:true,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,map:printSurface(2048,1024,(g,w,h)=>{g.clearRect?.(0,0,w,h);
  piece.forEach(([a,b,back,ink],i)=>{const x=i*512;for(let q=0;q<3;q++){g.save();g.translate(x+20+q*160,30+(q%2)*14);g.fillStyle=back;g.fillRect(0,0,150,440);g.fillStyle=ink;g.fillRect(10,10,130,170);g.fillStyle=back;g.beginPath();if(i%2){g.moveTo(75,30);g.lineTo(125,160);g.lineTo(25,160)}else g.arc(75,95,52,0,7);g.fill();g.fillStyle=ink;g.textAlign='center';g.font='900 34px Impact,Arial';a.split(' ').forEach((s1,k)=>g.fillText(s1,75,226+k*40,134));g.font='700 17px Arial';g.fillText(b,75,408,134);g.restore()}});
  const tag=(x,s1,c1,c2,size)=>{g.save();g.translate(x+256,800);g.rotate(-.07);g.textAlign='center';g.lineJoin='round';g.font='italic 900 '+size+'px Impact,Arial';g.lineWidth=34;g.strokeStyle='#14161c';g.strokeText(s1,0,60,470);g.lineWidth=14;g.strokeStyle='#f6f2e8';g.strokeText(s1,0,60,470);g.fillStyle=c1;g.fillText(s1,0,60,470);g.restore();g.save();g.beginPath();g.rect(x,790,512,90);g.clip();g.translate(x+256,800);g.rotate(-.07);g.textAlign='center';g.font='italic 900 '+size+'px Impact,Arial';g.fillStyle=c2;g.fillText(s1,0,60,470);g.restore();g.fillStyle=c1;for(let q=0;q<9;q++)g.fillRect(x+90+q*40,862,5,20+(q*37)%70)};
  tag(0,'SIXTY2','#ff5a8a','#ffb13a',210);tag(512,'CROWN','#3ad0c4','#2a6fe0',210);
  g.save();g.globalAlpha=.86;g.fillStyle='#e6dcc4';g.fillRect(1040,560,470,420);g.fillStyle='#7a2a20';g.font='900 92px Georgia,serif';g.textAlign='center';g.fillText('GATES',1275,680,430);g.fillText('& SONS',1275,775,430);g.font='700 50px Georgia,serif';g.fillText('TIRES / AXLES',1275,860,420);g.font='italic 40px Georgia,serif';g.fillText('since 1962',1275,930);g.fillStyle='#23415a';g.fillRect(1552,560,470,420);g.fillStyle='#e6dcc4';g.font='900 84px Georgia,serif';g.fillText('HARBOR',1787,690,430);g.fillText('COLD CO.',1787,785,430);g.font='700 44px Georgia,serif';g.fillText('ICE BY THE BLOCK',1787,880,420);g.restore();
  // Weathering eats the edges.
  g.globalCompositeOperation='destination-out';for(let q=0;q<900;q++){g.globalAlpha=.5+.5*Ai();g.fillRect(Ai()*w,Ai()*h,2+Ai()*9,1+Ai()*5)}g.globalCompositeOperation='source-over';g.globalAlpha=1})});M.paste.userData.flat=true
}
function backWall(x0,z0,x1,z1,H,style){
 if(style===1||style===2){const l=Hi(x1-x0,z1-z0);if(l>12){const k=.5+1.5/l;proofSpots.push({x:x0+(x1-x0)*k,z:z0+(z1-z0)*k,nx:-(z1-z0)/l,nz:(x1-x0)/l})}}
 const F=wallFrame(x0,z0,x1,z1),M=cityMats,c=[0xa39c90,0x8d5a46,0x8a4634,0xb8a488,0x8a9096][style],m=style===0||style===4?M.block:M.brick,seed=Math.round(ot(x0*3+z0));
 for(const mesh of [fine,coarse])F.face(m,0,F.l,0,H,0,[0,0,F.l/3,0,F.l/3,H/3,0,H/3],c,mesh);
 F.slab(M.plain,0,F.l,0,.5,-.1,.06,0x4e4a45);F.slab(M.plain,0,F.l,H-.2,H,-.1,.16,0x9a8f80);
 const art=(i,u0,u1,y0,y1,tint=0xffffff)=>{const a=(i%4)/4,b=a+.25,t=i<4?1:.5,l=t-.5;F.face(M.paste,u0,u1,y0,y1,.035,[a,l,b,l,b,t,a,t],tint)};
 const n=lt(1,Math.floor(F.l/6));for(let k=0;k<n;k++){const u=F.l*(k+.5)/n,t=(k*7+seed)%8;
  F.slab(M.plain,u+F.l/n/2-.22,u+F.l/n/2+.22,.5,H-.2,-.05,.13,style===0||style===4?0x8a8780:0x6e4a3c);
  if(t<2){F.slab(M.plain,u-.68,u+.68,0,2.42,-.1,.07,0x3a3632);F.slab(M.metal,u-.55,u+.55,0,2.28,-.1,.10,[0x3f5a52,0x5a3f3a,0x46505a][k%3]);F.slab(M.metal,u+.34,u+.40,1.0,1.12,.10,.16,0xc9b27a);F.slab(M.metal,u-.5,u+.5,2.62,2.68,0,.7,0x3a4046);F.slab(M.glow,u-.14,u+.14,2.5,2.58,0,.24,0xffd89a);if(F.l/n>4.6){F.slab(M.metal,u+1.0,u+2.0,.08,1.15,.25,1.05,k%2?0x2f5a40:0x35506a);F.slab(M.plain,u+.97,u+2.03,1.15,1.22,.2,1.1,0x1c2024)}}
  else if(t===2){F.slab(M.plain,u-1.75,u+1.75,0,3.12,-.1,.06,0x3a3632);F.slab(M.metal,u-1.5,u+1.5,0,2.9,-.1,.09,0x6d757b);for(let q=1;q<12;q++)F.slab(M.metal,u-1.5,u+1.5,q*.24,q*.24+.03,.09,.115,0x555d63);art(4+seed%2,u-1.4,u+1.4,.35,2.3)}
  else if(t===3){F.slab(M.metal,u-.4,u+.4,1.0,2.0,0,.24,0x8d979d);F.slab(M.metal,u-.04,u+.04,2.0,H-.2,0,.09,0x8d979d);F.slab(M.metal,u-.7,u-.5,.8,1.4,0,.18,0xb0b6ba);art(k%4,u+.7,u+2.2,.75,2.6)}
  else if(t===4){F.slab(M.metal,u-.6,u+.6,2.3,3.1,0,.30,0xa9afb2);for(let q=0;q<5;q++)F.slab(M.metal,u-.52,u+.52,2.42+q*.13,2.46+q*.13,.30,.33,0x5a6268);art((k+seed)%4,u-1.5,u+1.0,.55,2.15)}
  else if(t===5){const h=jt(H-.6,3.7);art(6+seed%2,u-2.0,u+2.0,.75,h+.45,0xd8d2c6)}
  else if(t===6){art(4+(seed>>1)%2,u-2.3,u+2.3,.35,2.75)}
  if(t!==5&&t!==4&&H>4.1){const y0=H-1.35,y1=H-.45;F.slab(M.plain,u-1.3,u+1.3,y0-.08,y0,-.05,.12,0xb8b0a2);for(const q of [-.65,.65]){const P=F.at;fine.quad(M.pane,P(u+q-.58,y0,.012),P(u+q+.58,y0,.012),P(u+q+.58,y1,.012),P(u+q-.58,y1,.012),[2,2.3,3.2,2.3,3.2,3.2,2,3.2],new $e(((seed+k)%16)/255,0,0));F.slab(M.metal,u+q-.02,u+q+.02,y0,y1,0,.05,0x2a2f34)}for(const q of [-1.3,0,1.3])F.slab(M.metal,u+q-.05,u+q+.05,y0,y1,0,.06,0x2a2f34)}
  F.slab(M.metal,u+F.l/n/2-.34,u+F.l/n/2-.24,0,H-.2,0,.12,0x6a6f72)}
}
const onStreet=(x,z,nx,nz)=>{const p=point(x+nx*9,z+nz*9);let best=1e9;for(const r of roads){if(r.loop||r.gate)continue;best=jt(best,Un(projectRoad(p,r).p,p)-r.width/2)}return best<7.5};
function streetRow(x,z,w,d,H,style,tower){
 for(const [x0,z0,x1,z1,nx,nz] of [[x-w,z+d,x+w,z+d,0,1],[x+w,z+d,x+w,z-d,1,0],[x+w,z-d,x-w,z-d,0,-1],[x-w,z-d,x-w,z+d,-1,0]])
  if(onStreet((x0+x1)/2,(z0+z1)/2,nx,nz)||onStreet(x0*.8+x1*.2,z0*.8+z1*.2,nx,nz)||onStreet(x0*.2+x1*.8,z0*.2+z1*.8,nx,nz))shopFront(x0,z0,x1,z1,H,tower);else backWall(x0,z0,x1,z1,H,style)
}
// Relief on the upper floors: string courses, sills, air conditioners, balconies, downpipes.
const openFront=['AZURE HOTEL','JADE TOWER'];
function upperWork(x,z,w,d,y0,T,style,q){
 const M=cityMats;for(const [x0,z0,x1,z1,nx] of [[x-w,z+d,x+w,z+d,0],[x+w,z+d,x+w,z-d,1],[x+w,z-d,x-w,z-d,0],[x-w,z-d,x-w,z+d,-1]]){if(q?.tag&&nx===-q.face&&!openFront.includes(q.tag))continue;
  const F=wallFrame(x0,z0,x1,z1),bays=lt(1,Math.round(F.l/3.6)),floors=lt(1,Math.round((T-y0)/3.5)),bw=F.l/bays,fh=(T-y0)/floors,tone=[0xb9c4ca,0xe2d8c6,0xc4a888,0xf3e8d4,0x8d979d][style];
  F.slab(M.plain,-.1,F.l+.1,T-.55,T-.1,-.1,.38,tone);F.slab(M.plain,-.1,F.l+.1,T-.85,T-.55,-.1,.20,tone);if(style===1||style===2)for(let u=.3;u<F.l;u+=.9)F.slab(M.plain,u,u+.22,T-.82,T-.55,.2,.36,tone);
  for(let f=0;f<floors&&f<6;f++){const y=y0+f*fh;if(f)F.slab(M.plain,0,F.l,y-.10,y+.05,-.05,style===0?.05:.12,tone);
   if(style===4||style===0)continue;
   for(let b=0;b<bays;b++){const u=(b+.5)*bw,t=(b*5+f*3+Math.round(x))%11;F.slab(M.plain,u-bw*.32,u+bw*.32,y+fh*.13,y+fh*.18,-.05,.20,tone);
    if(t===3){F.slab(M.metal,u-.36,u+.36,y+fh*.20,y+fh*.36,0,.42,0xc9cfd2);F.slab(M.metal,u-.30,u+.30,y+fh*.22,y+fh*.34,.42,.44,0x6a7277)}
    if(style===3&&t%4===1){F.slab(M.plain,u-1.25,u+1.25,y+fh*.02,y+fh*.07,0,1.15,0xe6dcc8);for(const e1 of [[-1.25,-1.21,0,1.15],[1.21,1.25,0,1.15],[-1.25,1.25,1.11,1.15]])F.slab(M.metal,u+e1[0],u+e1[1],y+fh*.07+.85,y+fh*.07+.90,e1[2],e1[3],0x2a2f34);for(let q=-6;q<=6;q++)F.slab(M.metal,u+q*.2-.012,u+q*.2+.012,y+fh*.07,y+fh*.07+.86,1.12,1.145,0x2a2f34)}}}
  F.slab(M.metal,.28,.40,.5,T-.6,0,.12,0x6a6f72)
 }
}
