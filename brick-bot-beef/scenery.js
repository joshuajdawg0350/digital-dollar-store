/* Live venue meshes share the camera, depth rasterizer, plastic lighting and
   wear maps of the fight. A separate depth surface keeps scenery behind the ring. */
(function(T){
'use strict';
const {cos,sin,min,max,abs,round,sqrt,exp,hypot,PI}=Math;
window.liveSets=[];
const fog=['#1c2053','#512529','#131c42','#598a98','#354b76'];
const meshBank=new Map(),palette=new Map(),halos=new Map();
const buffer=document.createElement('canvas'),pool=[],meshes=[],effects=[],spills=[];
const root=new T.Matrix4(),basis=new T.Matrix4(),mv=new T.Matrix4(),point=new T.Vector3();
const scale=new T.Vector3(),heading=new T.Quaternion(),north=new T.Vector3(0,1,0),euler=new T.Euler();
let parent=root,W,H,F,X,Y,CM;
function paint(color){
 if(!palette.has(color))palette.set(color,new T.Color(color));
 return palette.get(color)
}
function finish(geo){
 if(geo.index)geo=geo.toNonIndexed();
 const count=geo.attributes.position.count;
 geo.setAttribute('color',new T.BufferAttribute(new Float32Array(count*3).fill(1),3));
 geo.setAttribute('lamp',new T.BufferAttribute(new Float32Array(count),1));
 return geo
}
// Model the corner facets once for each aspect ratio. The actual dimensions
// of every part come from its independently animated matrix.
function shell(w,h,d){
 const m=min(w,h,d),b=min(.034,.125*m);
 if(g.low||m<.22||m*F/23<8)return simple;
 const u=max(1,round(128*b/w)),v=max(1,round(128*b/h)),q=max(1,round(128*b/d)),key=u*4096+v*64+q;
 if(meshBank.has(key))return meshBank.get(key);
 if(meshBank.size>320)return simple;
 const data=[],a=.5-u/128,l=.5-v/128,k=.5-q/128;
 const p=(i,j,n)=>[[.5*i,l*j,k*n],[a*i,.5*j,k*n],[a*i,l*j,.5*n]];
 function tri(A,B,C){
   const x=B[0]-A[0],y=B[1]-A[1],z=B[2]-A[2],x1=C[0]-A[0],y1=C[1]-A[1],z1=C[2]-A[2];
   if((y*z1-z*y1)*A[0]+(z*x1-x*z1)*A[1]+(x*y1-y*x1)*A[2]<0)data.push(...A,...C,...B);
   else data.push(...A,...B,...C)
 }
 function quad(A,B,C,D){tri(A,B,C);tri(C,D,A)}
 for(const i of [-1,1]){
   quad(p(i,1,1)[0],p(i,-1,1)[0],p(i,-1,-1)[0],p(i,1,-1)[0]);
   quad(p(1,i,1)[1],p(-1,i,1)[1],p(-1,i,-1)[1],p(1,i,-1)[1]);
   quad(p(1,1,i)[2],p(-1,1,i)[2],p(-1,-1,i)[2],p(1,-1,i)[2]);
   for(const j of [-1,1]){
     for(const n of [-1,1])tri(...p(i,j,n));
     for(let s=0;s<3;s++){
       const A=s===0?p(1,i,j):s===1?p(i,1,j):p(i,j,1);
       const B=s===0?p(-1,i,j):s===1?p(i,-1,j):p(i,j,-1);
       const one=(s+1)%3,two=(s+2)%3;
       quad(A[one],A[two],B[two],B[one])
     }
   }
 }
 const shape=new T.BufferGeometry();shape.setAttribute('position',new T.Float32BufferAttribute(data,3));
 shape.computeVertexNormals();const result=finish(shape);meshBank.set(key,result);return result
}
const simple=finish(new T.BoxGeometry(1,1,1)),cylinders=[];
function drum(n){
 n=max(5,min(g.low?12:32,round(n)));
 if(!cylinders[n])cylinders[n]=finish(new T.CylinderGeometry(1,1,1,n));
 return cylinders[n]
}
const faceShape=finish(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute([0,0,0,1,0,0,0,1,0,0,1,0,1,0,0,0,0,0],3)).setAttribute('normal',new T.Float32BufferAttribute([0,0,1,0,0,1,0,0,1,0,0,-1,0,0,-1,0,0,-1],3)));
function submit(shape,r,color,glow){
 mv.multiplyMatrices(parent,basis);const a=mv.elements;
 const x=a[12],y=a[13],z=a[14],v=CM;
 const d=-(x*v[2]+y*v[6]+z*v[10]+v[14]);
 if(d+r<1||d-r>138||abs(x*v[0]+y*v[4]+z*v[8]+v[12])>d*.5*W/F+r*1.62||abs(x*v[1]+y*v[5]+z*v[9]+v[13])>d*H*.72/F+r*1.4)return;
 const i=meshes.length;
 let item=pool[i];
 if(!item)item=pool[i]={visible:true,isMesh:true,children:[],matrixWorld:new T.Matrix4(),material:{visible:true,emissiveIntensity:0,userData:{floorY:-100,wear:.28}}};
 item.matrixWorld.copy(mv);item.geometry=shape;
 const mat=item.material;
 mat.color=mat.emissive=paint(color);mat.emissiveIntensity=glow*1.68;
 meshes.push(item)
}
function box(x,y,z,w,h,d,col,glow=0){
 if(w<=0||h<=0||d<=0)return;
 basis.makeScale(w,h,d);basis.setPosition(x,y,z);
 submit(shell(w,h,d),.5*sqrt(w*w+h*h+d*d),col,glow)
}
function cyl(x,y,z,r,h,col,axis='y',n=12,glow=0){
 if(!(h>0&&r>0))return;
 if(axis==='y')basis.makeScale(r,h,r);
 else if(axis==='z')basis.set(r,0,0,0,0,0,-r,0,0,h,0,0,0,0,0,1);
 else basis.set(0,h,0,0,-r,0,0,0,0,0,r,0,0,0,0,1);
 basis.setPosition(x,y,z);submit(drum(n),h*.5+r,col,glow)
}
function brick(x,y,z,w,h,d,col,nx=2,nz=1){
 box(x,y,z,w,h,d,col);
 const r=min(.26,.297*min(w/nx,d/nz)),l=r*.61;
 if(g.low&&r<.076)return;
 for(let i=0;i<nx;i++)for(let j=0;j<nz;j++)cyl(x+w*((i+.5)/nx-.5),y+(h+l)*.5,z+d*((j+.5)/nz-.5),r,l,col,'y',g.low?6:9)
}
function beam(x,y,z,a,b,c,th,col,glow=0){
 const v=point.set(a-x,b-y,c-z),l=v.length();
 if(l<.001||th<=0)return;
 const q=heading.setFromUnitVectors(north,v.multiplyScalar(1/l));
 basis.compose(point.set((x+a)*.5,(y+b)*.5,(z+c)*.5),q,scale.set(th*.5,l,th*.5));
 submit(drum(g.low?5:7),l*.5+th,col,glow)
}
const stack=[];let depth=0;
function group(x,y,z,rx,ry,rz,fn){
 const prev=parent,mat=stack[depth]||(stack[depth]=new T.Matrix4());depth++;
 basis.makeRotationFromEuler(euler.set(rx,ry,rz,'XYZ'));basis.setPosition(x,y,z);
 parent=mat.multiplyMatrices(prev,basis);
 fn();depth--;parent=prev
}
function project(x,y,z){
 const v=point.set(x,y,z).applyMatrix4(parent).applyMatrix4(camera.matrixWorldInverse);
 const r=F/max(.01,-v.z);
 return [X+r*v.x,Y-r*v.y,-v.z,r]
}
function face(pts,col,opacity=1,flow){
 if(opacity<.98){
   const vertices=pts.map(p=>project(...p));if(vertices.some(p=>p[2]<.4))return;
   effects.push({mode:3,p:vertices[0],vertices,col,opacity,flow});return
 }
 const [x,y,z]=pts[0];
 for(let i=2;i<pts.length;i++){
   const [a,b,c]=pts[i-1],[d,e,f]=pts[i];
   const u=a-x,v=b-y,w=c-z,l=d-x,m=e-y,n=f-z;
   basis.set(u,l,v*n-w*m,x,v,m,w*l-u*n,y,w,n,u*m-v*l,z,0,0,0,1);
   submit(faceShape,hypot(u,v,w)+hypot(l,m,n),col,.39)
 }
}
function sprite(mode,x,y,z,r,col,opacity,aspect){
 const p=project(x,y,z),rad=r*p[3];
 if(p[2]<.5||opacity<=.001||rad<.2||p[0]<-rad||p[0]>W+rad||p[1]<-rad*aspect||p[1]>H+rad*aspect)return;
 effects.push({mode,p,rad,col,opacity,aspect})
}
const g={box,cyl,brick,group,face,beam,low:false,
 spill(x,y,z,w){
   // Keep each splash zone attached to its own turned turbine housing.
   const toView=new T.Matrix4().multiplyMatrices(camera.matrixWorldInverse,parent);
   spills.push({x,y,z,w,toView})
 },
 light:(x,y,z,r,c,o=1)=>sprite(1,x,y,z,r,c,o,1),
 puff:(x,y,z,r,c,o=.4,aspect=1)=>sprite(0,x,y,z,r,c,o,aspect),
 line(x,y,z,a,b,c,th,col,opacity=1){
   const p=project(x,y,z),q=project(a,b,c);
   if(min(p[2],q[2])<.5||opacity<.002)return;
   effects.push({mode:2,p,q,rad:max(.55,th*(p[3]+q[3])*.5),col,opacity})
 }};
function spriteMap(col,light){
 const key=col+light;
 if(halos.has(key))return halos.get(key);
 const cv=document.createElement('canvas');cv.width=cv.height=96;
 const c=cv.getContext('2d'),a=c.createRadialGradient(48,48,0,48,48,48);
 if(light){a.addColorStop(0,col);a.addColorStop(.094,col+'ed');a.addColorStop(.31,col+'7b')}
 else {a.addColorStop(0,col);a.addColorStop(.41,col+'aa')}
 a.addColorStop(.75,col+'23');a.addColorStop(1,col+'00');c.fillStyle=a;c.fillRect(0,0,96,96);
 if(halos.size<180)halos.set(key,cv);return cv
}
function blend(c,buf,t,zone){
 const sw=buf.w/W,sh=buf.h/H;
 effects.sort((a,b)=>b.p[2]-a.p[2]);
 for(const e of effects){
   const {mode,p,col,opacity,rad,aspect}=e,[x,y,dp]=p;
   if(x>=0&&x<W&&y>=0&&y<H&&1/max(.1,dp-(mode===0?.45:.18))<buf.depth[(x*sw|0)+(y*sh|0)*buf.w])continue;
   c.globalAlpha=min(1,max(0,opacity));c.globalCompositeOperation=mode===1?'screen':'source-over';
   if(mode===2){
     c.beginPath();c.moveTo(x,y);c.lineTo(e.q[0],e.q[1]);c.lineWidth=rad;c.strokeStyle=col;c.stroke()
   }else if(mode===3){
     c.beginPath();for(const a of e.vertices)c.lineTo(a[0],a[1]);
     c.closePath();c.fillStyle=col;c.fill();
     if(e.flow)whiteWater(c,e.vertices,t,e.flow)
   }else c.drawImage(spriteMap(col,mode),x-rad,y-rad*aspect,rad*2,rad*2*aspect)
 }
}
let camera;
window.drawVenue=function(s,c,t,battle){
 const set=liveSets[s.zone];if(!set||!battle)return;
 camera=s.camera;W=c.canvas.width;H=c.canvas.height;
 const e=camera.projectionMatrix.elements;F=e[5]*H*.5;X=W*.5*(1-e[8]);Y=H*.5*(1+e[9]);CM=camera.matrixWorldInverse.elements;
 effects.length=meshes.length=spills.length=0;depth=0;parent=root;
 // Only the distant layer changes resolution on a busy device. The fight
 // and its input sampling continue every frame at the selected resolution.
 const adaptive=!s.ultra&&typeof performance!=='undefined',begin=adaptive?performance.now():0;
 const tier=s.detailTier||0;
 g.low=!s.ultra&&(tier>0||!s.high&&!s.tour);
 const ceiling=s.ultra?1920:s.tour?[1472,1024,768][tier]:g.low?[820,688,540][tier]:1270;
 const scaleFactor=min(1,ceiling/max(W,H));
 const bw=round(W*scaleFactor),bh=round(H*scaleFactor);
 if(buffer.width!==bw||buffer.height!==bh){buffer.width=bw;buffer.height=bh}
 let hit=0;
 for(const wave of s.waves||[])hit=max(hit,wave.f*exp(-2.32*wave.t));
 set(g,t,hit,battle);
 const surface=s.zone===1?b=>paintMelt(b,camera,t,hit):
   s.zone===3?b=>lightSpillways(b,spills,t):null;
 const buf=cpuDraw(buffer,[],camera,s.zone,!g.low,meshes,surface);
 c.save();c.globalCompositeOperation='source-over';c.imageSmoothingEnabled=true;
 c.drawImage(buffer,0,0,W,H);
 blend(c,buf,t,s.zone);
 window.venueMist?.(s,c,buf,t);
 c.globalCompositeOperation='source-over';
 c.globalAlpha=s.tour?.035:s.inMenu?.18:.115;c.fillStyle=fog[s.zone];c.fillRect(0,0,W,H);
 c.globalAlpha=(s.tour?.035:s.inMenu?.17:.15);c.fillStyle='#03061c';c.fillRect(0,0,W,H);
 c.restore();
 if(adaptive){
   const ms=performance.now()-begin;
   s.venueAvg=s.venueAvg===undefined?ms*.23:.88*s.venueAvg+.12*ms;
   s.detailFrames=(s.detailFrames||0)+1;
   if(s.detailFrames>16&&tier<2&&s.venueAvg>(s.tour?23:8.5)){
     s.detailTier=tier+1;s.detailFrames=0;s.venueAvg=0
   }else if(s.detailFrames>160&&tier>0&&s.venueAvg<(s.tour?7:3.5)){
     s.detailTier=tier-1;s.detailFrames=0;s.venueAvg=0
   }
 }
};
})(THREE);
