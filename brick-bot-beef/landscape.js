/* Suspended tracks. The same terrain samples drive the tread, the structural
   beams, each bank of studs and the off-axis camera views. */
(function(){
'use strict';
const {PI,min,max,abs,cos,sin,floor,hypot}=Math;
const edge=8.65,half=1.58,N=36,step=edge*2/N,depth=1.08;
const themes=[
 // Main ABS, highlight, two signal colours, top plating, dark plate, bright metal.
 ['#0641ac','#198aff','#05e8ff','#ff1499','#4360a5','#222f65','#bce5ff'],
 ['#e88005','#ffcc00','#ff5302','#ffae00','#796e6b','#31333e','#ffe3a2'],
 ['#115cb4','#307af1','#0bffdf','#69baff','#c9ddef','#7193b2','#f1ffff'],
 ['#027058','#18bb76','#ffc239','#f6a812','#fff2d5','#b28a57','#ffed95'],
 ['#cc1324','#ff4b25','#c7feff','#ffbe3c','#f1fbff','#84a4be','#ffffff']
];
let bank,oldZone=-1;
function texture(w,h){
 const el=document.createElement('canvas');el.width=w;el.height=h;return el.getContext('2d')
}
function grad(c,x,y,xx,yy,...cols){
 const g=c.createLinearGradient(x,y,xx,yy);
 for(let j=0;j<cols.length;j++)g.addColorStop(j/(cols.length-1),cols[j]);
 return g
}
function rect(c,x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
function ellipse(c,x,y,a,b,col){
 c.beginPath();c.ellipse(x,y,a,b,0,0,PI*2);c.fillStyle=col;c.fill()
}
function poly(c,p,col){
 c.beginPath();c.moveTo(p[0],p[1]);
 for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);
 c.closePath();c.fillStyle=col;c.fill()
}
function oct(c,x,y,w,h,r,col){
 poly(c,[x+r,y,x+w-r,y,x+w,y+r,x+w,y+h-r,x+w-r,y+h,x+r,y+h,x,y+h-r,x,y+r],col)
}
function bolt(c,x,y,r){
 ellipse(c,x,y+1,r+1,r+1,'#c2f1ff77');ellipse(c,x,y,r+1,r+1,'#041224');
 ellipse(c,x,y,r*.78,r*.78,grad(c,x-r,y-r,x+r,y+r,'#effaff','#8893aa','#2c3953','#7da1c4'));
 ellipse(c,x,y,r*.37,r*.37,'#09152b')
}
function strip(c,x,y,w,col){
 rect(c,x,y-1,w,15,'#050e22');rect(c,x+3,y+1,w-6,10,col);
 rect(c,x+4,y+4,w-8,4,'#fffefa');
 rect(c,x,y-15,w,42,grad(c,0,y-15,0,y+27,col+'00',col+'8a',col+'00'))
}
// Circular pin holes, injection-moulded rims and thick Technic-style rails.
function socket(c,x,y,r,tint,raised=false){
 ellipse(c,x,y+2,r+3,r+3,'#01062189');
 ellipse(c,x,y,r,r,grad(c,x,y-r,x,y+r,'#eef8ff',tint,'#142645'));
 ellipse(c,x,y,r-3,r-3,grad(c,x-r,y,x+r,y,'#142137',tint,tint,'#283451'));
 if(raised)ellipse(c,x-2,y-2,r-4,r-4,grad(c,x-r,y-r,x+r,y+r,'#ffffff9a',tint,tint));
 else{
   ellipse(c,x,y,r*.71,r*.71,'#050b19');ellipse(c,x,y+r*.11,r*.63,r*.55,'#000611');
   ellipse(c,x,y+r*.24,r*.53,r*.33,'#0e182a');
 }
}
function truss(c,xx,yy,x2,y2,col,w=18){
 c.beginPath();c.moveTo(xx,yy);c.lineTo(x2,y2);c.lineCap='round';
 c.strokeStyle='#071224';c.lineWidth=w+6;c.stroke();c.strokeStyle=col;c.lineWidth=w;c.stroke();
 c.strokeStyle='#ddf4ff40';c.lineWidth=w*.31;c.stroke()
}
function tier(c,x,y,w,h,light,mid,shade){
 oct(c,x,y,w,h,4,'#071124');oct(c,x+2,y+2,w-4,h-4,3,grad(c,x,y,x+w*.04,y+h,light,mid,shade));
 rect(c,x+5,y+3,w-10,1.5,'#ffffff98')
}
function rail(c,id,n,colors){
 const [paint,high,L,R,plate,shade,steel]=colors,col=n%2?R:L;
 const white='#dedfe4',cream='#f6edcd',navy='#061435',gold='#eb9f18',blue='#0649b4',red='#ca1323';
 switch(id){
 case 0:
   rect(c,0,51,384,165,'#01081d');
   for(let x=0;x<380;x+=96){
     truss(c,x,192,x+94,64,blue,26);truss(c,x,64,x+94,189,'#1261d1',26)
   }
   for(let x=0;x<384;x+=96){
     tier(c,x,46,96,36,steel,'#0055d9',navy);tier(c,x,172,96,40,steel,blue,navy);
     socket(c,x+48,124,19,n<2?col:'#247cf7');
     socket(c,x+17,191,12,'#276ada');socket(c,x+79,191,12,'#276ada')
   }
   break;
 case 1:
   rect(c,0,50,384,166,'#10101c');
   tier(c,2,52,380,113,'#cbcbc9','#606571','#282733');
   for(let x=32;x<384;x+=64)socket(c,x,109,26,'#707881');
   for(let x=0;x<384;x+=96){
     tier(c,x,0,96,67,'#fff0ad','#ffbf04','#bc5902');
     tier(c,x,161,96,51,'#7f7675','#4c4149','#27252b')
   }
   for(let x=22;x<380;x+=49)poly(c,[x-15,56,x+14,12,x+35,12,x+6,56],n<2?'#221d21':'#ffb400');
   strip(c,55,175,274,col);
   break;
 case 2:
   rect(c,0,0,384,216,'#07142d');
   for(let x=0;x<384;x+=96){
     tier(c,x,0,96,48,'#ffffff',white,'#7390a7');tier(c,x,46,96,68,'#6abaef',blue,navy);
     socket(c,x+23,79,16,high);socket(c,x+73,79,16,high)
   }
   tier(c,4,112,376,98,'#ffffff',white,'#6486a7');
   oct(c,31,125,322,64,18,navy);strip(c,40,151,304,col);
   for(let x=61;x<342;x+=52)rect(c,x,142,5,28,'#4c5e89');
   for(let x of [35,343])socket(c,x,31,13,plate,true);
   break;
 case 3:
   rect(c,0,0,384,216,'#092c2b');
   for(let x=0;x<384;x+=96){
     tier(c,x,0,96,55,'#ffffff',cream,'#b4955c');
     tier(c,x,55,96,124,'#40c087','#047669','#004242');
     socket(c,x+25,112,18,'#11926b',true);socket(c,x+71,112,18,'#11926b',true)
   }
   tier(c,1,48,382,26,'#fffca7',gold,'#935313');
   for(let x=0;x<384;x+=192)tier(c,x,162,192,54,'#ffffff',cream,'#a07c52');
   for(let x of [14,336]){
     tier(c,x,37,35,135,steel,gold,'#aa4d0e');bolt(c,x+17,62,10);bolt(c,x+17,149,10)
   }
   break;
 case 4:
   rect(c,0,0,384,216,'#0a1428');
   for(let x=0;x<384;x+=96)tier(c,x,0,96,42,'#ff997d','#d91f18','#80001c');
   if(n<2){
     tier(c,5,38,374,135,'#9dbfee','#13499b','#042967');
     for(let x=17;x<359;x+=38)tier(c,x,45,32,118,'#4877bc','#11356b','#14264e');
     for(let x of [4,356])tier(c,x,35,23,140,'#aec8e2','#56677e','#24416e')
   }else{
     tier(c,3,38,378,135,'#ff9873',red,'#740518');
     for(let x=20;x<370;x+=92){
       poly(c,[x,158,x+66,55,x+90,55,x+24,158],white);socket(c,x,72,14,red,true)
     }
   }
   tier(c,0,167,384,47,'#fc512b','#a80f16','#51051a');
   strip(c,16,184,64,'#ff981f');strip(c,304,184,64,'#ff981f');
   break;
 }
}
function support(c,id,colors){
 const [paint,high,L,R,plate,shade,steel]=colors;
 const amber='#ffb409',cream='#f5edda',teal='#006638',blue='#0640ad',red='#e51e0b',black='#0c1927';
 if(id===0){
   for(let y=0;y<1490;y+=80){
     for(let x of [8,207])tier(c,x,y,41,80,plate,blue,'#001c50');
     socket(c,29,y+38,15,blue);socket(c,226,y+38,15,blue)
   }
   return
 }
 c.clearRect(0,0,256,1536);
 if(id===1){
   for(let y=0;y<1536;y+=510){
     rect(c,37,y,182,504,grad(c,37,0,219,0,'#142332','#728597','#fffdeb','#c7d0d8','#394155','#302c34','#ffdec3'));
     for(let k=0;k<3;k++){
       let h=y+k*62;tier(c,8,h,240,64,'#8f8885','#40414a','#0a0e18');
       for(let x=21;x<242;x+=48)socket(c,x,h+30,15,'#69686d');
     }
     tier(c,1,y+175,254,39,'#fff9b8',amber,'#b35306');
     tier(c,16,y+426,224,84,'#ccbdaf','#707074','#27252c')
   }
 }else if(id===2){
   for(let y=0;y<840;y+=77){
     tier(c,51,y,154,78,steel,blue,'#061934');
     socket(c,92,y+41,29,high);socket(c,164,y+41,29,high)
   }
   for(let x of [19,210])tier(c,x,0,27,770,steel,'#318ecc','#052d6b');
   for(let [y,r] of [[133,121],[620,112]]){
     socket(c,128,y,r,plate);socket(c,128,y,r*.74,'#1b426d');socket(c,128,y,r*.49,L);
     socket(c,128,y,r*.35,'#eb8b0a',true)
   }
 }else if(id===3){
   for(let y=0;y<1536;y+=74){
     const o=(y/74)%2?0:-40;
     for(let x=o;x<256;x+=86)tier(c,x,y,86,74,'#fffef4',cream,'#9a875c')
   }
   socket(c,128,199,117,amber);
   for(let j=0;j<17;j++){
     c.save();c.translate(128,199);c.rotate(j*Math.PI*2/17);
     poly(c,[0,-12,2,-78,27,-74,6,-15],grad(c,0,0,24,0,'#37b688','#138165','#02433f'));c.restore()
   }
   socket(c,128,199,30,amber,true);
   for(let x of [10,198]){
     tier(c,x,314,48,988,steel,amber,'#85603a');tier(c,x+6,328,36,966,plate,teal,teal)
   }
   for(let x of [18,169])tier(c,x,4,67,69,steel,teal,'#003012');
   tier(c,0,292,256,32,steel,amber,'#8a5528')
 }else{
   tier(c,12,4,232,74,'#7184ac','#253451','#111929');
   for(let x of [72,184]){
     socket(c,x,116,61,'#6e7992');socket(c,x,116,40,'#172d44');socket(c,x,116,15,'#b8b7a4',true)
   }
   tier(c,0,160,256,38,'#ccdeea','#586d8a','#17283e');
   for(let y=194;y<1536;y+=164){
     truss(c,59,y,197,y+164,'#607799',25);truss(c,197,y,59,y+164,'#344c67',25);
     for(let x of [13,190])tier(c,x,y,53,164,plate,'#506274',black)
   }
 }
}
// Seed in material space. Changing the camera, denting the deck or revisiting
// a venue must never move the grain or consume any gameplay randomness.
function grainSource(id){
 let state=Math.imul(id+1,0x9e3779b1);
 return ()=>((state=(Math.imul(state,1664525)+1013904223)|0)>>>0)/2147483648-1
}
function mould(c,noise){
 const {width:w,height:h}=c.canvas;
 c.save();
 // Filter the pigment clouds and fine stippling into each atlas only once.
 // Source-atop leaves open trusses and the translucent pylon fades intact.
 c.globalCompositeOperation='source-atop';c.imageSmoothingEnabled=true;
 for(const [span,amount] of [[37,9],[11,7],[3,6]]){
   const nx=Math.ceil(w/span),ny=Math.ceil(h/span),g=texture(nx,ny);
   const field=g.createImageData(nx,ny),p=field.data;
   for(let k=0;k<p.length;k+=4){
     const u=noise();
     p[k]=p[k+1]=p[k+2]=u>0?255:0;
     p[k+3]=amount*(u>0?.66*u:-u)
   }
   g.putImageData(field,0,0);
   c.drawImage(g.canvas,0,0,w,h)
 }
 c.restore()
}
function bake(id){
 const [paint,high,L,R,plate,shade,steel]=themes[id];
 const noise=grainSource(id);
 // Tiny pigment differences belong to a stud, even when the deck tilts.
 const dye=(color,gain)=>'#'+color.slice(1).replace(/../g,hex=>
   min(255,Math.round(parseInt(hex,16)*gain)).toString(16).padStart(2,'0'));
 const studs=Array.from({length:2*N},()=>{
   const gain=1+.035*noise();
   return {paint:dye(paint,gain),high:dye(high,gain)}
 });
 const surf=texture(384,632),dark='#081121',metal=['#19273f','#b7d0e4','#effdff','#869fb4','#3c4860','#14253e'];
 const M=(c,x,w)=>grad(c,x,0,x+w,0,...metal);
 let c=surf;
 rect(c,0,0,384,632,dark);
 // Modular base plates and the large, smooth, chamfered fighting tiles in the center.
 for(const z of [0,512]){
   rect(c,1,z+2,382,116,grad(c,0,z,0,z+117,high,paint,paint,'#122043'));
   for(let n=0;n<4;n++){
     let x=n*96;rect(c,x,z+4,1,110,'#010b3033');rect(c,x+1,z+4,1,110,'#dfffff41');
     ellipse(c,x+51,z+(z?71:56),34,33,'#05072d6e');
   }
   strip(c,2,z?515:100,380,z?R:L)
 }
 for(let j=0;j<2;j++)for(let n=0;n<2;n++){
   const x=n*192,y=120+196*j;
   oct(c,x+1,y+1,190,194,12,grad(c,x,y,x+119,y+192,steel,plate,shade,dark));
   oct(c,x+4,y+5,184,185,10,grad(c,x,y,x+130,y+192,plate,plate,shade));
   rect(c,x+14,y+6,162,2,'#ffffffaa');
   for(let a=0;a<2;a++){
      const q=x+14+a*164,h=y+10+j*169;
      bolt(c,q,h,4)
   }
   for(let k=0;k<12;k++)rect(c,x+55+k*7,y+23+j*147,4,2,'#09193462')
 }
 for(let i=0;i<20;i++){
   const x=i*20;
   rect(c,x,129,11,9,steel+'a8');rect(c,x,494,11,9,steel+'a8')
 }
 mould(surf,noise);
 const sides=[];
 for(let j=0;j<4;j++){
   const led=j%2?R:L; c=texture(384,216);
   rect(c,0,0,384,216,grad(c,0,0,0,216,'#26344c',paint,'#091020','#020719'));
   const light=id===1?'#ffb400':id===3?'#ec9744':high;
   // Top lip, recessed light tube and beveled front fairing.
   rect(c,2,0,380,47,grad(c,0,0,0,46,steel,light,paint,paint,'#101c33'));
   rect(c,3,1,378,2,'#ffffffda');rect(c,3,10,378,4,'#101835b3');
   strip(c,4,19,376,led);
   rail(c,id,j,themes[id]);mould(c,noise);sides.push(c.canvas)
 }
 // Tall pylons with visible piston rods, collars, cooling fins and warning paint.
 c=texture(256,1536);c.clearRect(0,0,256,1536);
 if(id===0)for(let y=0;y<1536;y+=384){
   rect(c,21,y,214,384,dark);
   for(let k=0;k<4;k++){
     const x=27+k*51;
     rect(c,x,y,47,384,k===0||k===3?M(c,x,47):grad(c,x,0,x+47,0,dark,high,paint,dark));
     rect(c,x+10,y,7,384,k===0||k===3?L:'#ffffff62')
   }
   for(let k=0;k<4;k++)rect(c,64,y+150+k*57,128,19,grad(c,0,y+150+k*57,0,y+169+k*57,plate,shade,dark));
   oct(c,4,y,248,120,13,grad(c,0,y,0,y+120,steel,paint,dark));
   rect(c,5,y+13,246,84,grad(c,0,0,256,0,shade,high,paint,paint,shade));
   strip(c,2,y+88,252,L);
   for(let q=0;q<2;q++)bolt(c,27+q*202,y+49,14);
   oct(c,49,y+24,158,48,7,dark);
   for(let j=0;j<6;j++){
     let x=55+j*22;
     poly(c,[x,y+63,x+12,y+32,x+25,y+32,x+13,y+63],j<3?L:R)
   }
 }
 support(c,id,themes[id]);mould(c,noise);
 c.globalCompositeOperation='source-atop';rect(c,0,0,256,219,grad(c,0,0,0,219,'#010421bf','#03052500'));
 c.globalCompositeOperation='destination-in';
 rect(c,0,0,256,1536,grad(c,0,0,0,id===2?750:1536,'#fff','#ffffffa0','#ffffff42','#ffffff00'));
 return {surf:surf.canvas,sides,pier:c.canvas,studs};
}
// A caller rendering to an offline canvas can freeze the painted atlas as a bitmap.
// In the browser the textures remain local GPU-backed canvases.
globalThis.prepareLandscape=async function(i,loader){
 if(i===oldZone&&bank&&(!loader||bank.prepared))return;
 let b=bake(i);
 if(loader&&typeof b.surf.toBuffer==='function'){
   const flatten=el=>loader(el.toBuffer('image/png'));
   [b.surf,b.pier,...b.sides]=await Promise.all([b.surf,b.pier,...b.sides].map(flatten));
   b.prepared=true
 }
 bank=b;oldZone=i
};
// Rasterize a lightmapped panel on the projection of one small terrain cell.
// Use the central Jacobian, with an exact four-corner clip in oblique camera views.
function patch(c,img,a,b,d,e,sx,sy,w,h){
 const dx=((b[0]-a[0])+(d[0]-e[0]))*.5,dy=((b[1]-a[1])+(d[1]-e[1]))*.5;
 const ex=((e[0]-a[0])+(d[0]-b[0]))*.5,ey=((e[1]-a[1])+(d[1]-b[1]))*.5;
 const det=dx*ey-dy*ex;
 if(det<.01)return;
 const x=(a[0]+b[0]+d[0]+e[0])*.25,y=(a[1]+b[1]+d[1]+e[1])*.25;
 const warpX=abs(b[0]-a[0]-dx),warpY=abs(b[1]-a[1]-dy);
 const sx1=.5+min(.16,((.44+.5*warpX)*abs(ey)+(.44+.5*warpY)*abs(ex))/det);
 const sy1=.5+min(.16,((.44+.5*warpX)*abs(dy)+(.44+.5*warpY)*abs(dx))/det);
 c.save();
 if(warpX+warpY>1.65){
    c.beginPath();c.moveTo(...a);c.lineTo(...b);c.lineTo(...d);c.lineTo(...e);c.closePath();c.clip()
 }
 c.transform(dx,dy,ex,ey,x,y);
 c.drawImage(img,sx,sy,w,h,-sx1,-sy1,2*sx1,2*sy1);c.restore()
}
function drawStud(c,a,b,d,e,paint,high,steel,dx,dy,slope,z,broken){
 // Cylinders lean with their host plate. The local basis preserves the circular
 // footprint, even when the camera is looking almost straight down the track.
 const h=z?.66:.34,g=1-h;
 const x=((a[0]+b[0])*g+(e[0]+d[0])*h)*.5,y=((a[1]+b[1])*g+(e[1]+d[1])*h)*.5;
 const k=1/Math.sqrt(1+slope*slope);
 const ux=.360*k*((b[0]-a[0])*g+(d[0]-e[0])*h),uy=.360*k*((b[1]-a[1])*g+(d[1]-e[1])*h);
 const vx=.109*(e[0]-a[0]+d[0]-b[0]),vy=.109*(e[1]-a[1]+d[1]-b[1]);
 const area=ux*vy-uy*vx;
 if(area<.02)return;
 const ox=dx/k-.66*slope*ux,oy=dy/k-.66*slope*uy;
 const aa=ux*oy-uy*ox,bb=vy*ox-vx*oy,inv=1/Math.sqrt(aa*aa+bb*bb+.0001);
 const tx=(ux*aa-vx*bb)*inv,ty=(uy*aa-vy*bb)*inv;
 c.save();c.transform(ux,uy,vx,vy,x,y);
 if(broken){
   ellipse(c,0,0,1.12,1.09,'#030717');ellipse(c,.01,.11,1,.98,steel);
   ellipse(c,.02,.015,.96,.93,'#151727');ellipse(c,0,-.08,.77,.77,'#020612');
   c.restore();return
 }
 ellipse(c,.15,.18,1.12,1.12,'#0309268f');ellipse(c,0,0,1,1,paint);c.restore();
 const tint=grad(c,x+tx,y+ty,x-tx,y-ty,'#081635',high,paint,'#091635');
 poly(c,[x+tx,y+ty,x-tx,y-ty,x-tx+ox,y-ty+oy,x+tx+ox,y+ty+oy],tint);
 c.save();c.transform(ux,uy,vx,vy,x+ox,y+oy);
 ellipse(c,0,0,1,1,steel);ellipse(c,.035,.106,.953,.91,high);
 ellipse(c,.102,.117,.8,.795,paint+'87');c.restore()
}
globalThis.drawLandscape=function(s,c,battle,t){
 const i=battle.stage|0,deck=battle.terrain,scale=deck?.scale||1;
 const terrain=deck?.localHeight?{height:x=>deck.localHeight(x)}:deck;
 if(!terrain||!themes[i])return;
 if(!bank||i!==oldZone){bank=bake(i);oldZone=i}
 const [paint,high,L,R,plate,shade,steel]=themes[i];
 const w=s.width,h=s.height,px=s.camera.position.x/scale;
 // The camera can pass the end towers on an extreme over-shoulder shot.
 // Clip rear vertices to the camera's near side before the perspective divide
 // to keep outside geometry from flipping back across the whole screen.
 const m=s.camera.matrixWorldInverse.elements,P=s.camera.projectionMatrix.elements;
 const project=(x,y,z)=>{
   x*=scale;y*=scale;z*=scale;
   const depth=-(m[2]*x+m[6]*y+m[10]*z+m[14]);
   if(depth>.30)return s.project(x,y,z);
   const A=m[0]*x+m[4]*y+m[8]*z+m[12],B=m[1]*x+m[5]*y+m[9]*z+m[13];
   return [(.5-.5*P[8]+A*P[0]/.60)*w,(.5+.5*P[9]-B*P[5]/.60)*h]
 };
 const hs=[],xs=[],rows=[],face=[];
 for(let n=0;n<=N;n++){
   const x=-edge+step*n,y=terrain.height(x);xs.push(x);hs.push(y);
   const points=[];
   for(let z=0;z<=4;z++)points.push(project(x,y,half*(z*.5-1)));
   rows.push(points);face.push(project(x,y-depth,half));
 }
 c.save();c.imageSmoothingEnabled=true;
 const nearFirst=px<0;
 // Piers extend down into the haze. The socket above each piston joins the cross beam.
 // A rotating orbital gantry and the radial links converging at its axle.
 if(i===2){
   const axle=terrain.height(0)-2.24;
   for(let r of [2.12,1.63]){
     let prior;
     for(let k=0;k<=26;k++){
       const a=PI*(.75+k/17.5),x=r*cos(a),y=axle+r*sin(a);
       const spot=project(x,y,-.24);
       if(k&&y<terrain.height(x)){
         const u=min(.11*h,hypot(prior[0]-spot[0],prior[1]-spot[1]));
         c.beginPath();c.moveTo(...prior);c.lineTo(...spot);
         c.strokeStyle='#05132b';c.lineWidth=u*.97;c.stroke();
         c.strokeStyle=k%2?'#1862ae':'#b2cef2';c.lineWidth=u*.79;c.stroke();
         c.strokeStyle=L;c.lineWidth=u*.13;c.stroke()
       }
       prior=spot
     }
   }
 }
 for(let j=0;j<5;j++){
   if(i===1&&j!==1&&j!==3)continue;
   if(i===2&&j!==2)continue;
   const p=nearFirst?4-j:j,x=(p-2)*[3.74,5.24,3.2,3.2,3.2][i];
   const halfPier=[.66,1.48,1.19,1.595,.97][i],z=.81;
   const roof=terrain.height(x)-.69,y=i===4?-.46:roof;
   const a=project(x-halfPier,y,z),b=project(x+halfPier,y,z);
   const pitch=[1.89,2.21,3.34,4.41,2.64][i];
   if(i===4){
      // Each stack retracts by exactly one or two containers as the train is smashed.
      const left=x-1.59,right=x+1.59;
      const section=(ya,yb,image)=>{
        const A=project(left,ya,z),B=project(right,ya,z),C=project(right,yb,z),D=project(left,yb,z);
        patch(c,image,A,B,C,D,0,0,384,216)
      };
      let base=-.67;
      section(base,base-.58,bank.sides[2]);
      for(let n=0;n<4&&base<roof;n++){
        const cap=min(roof,base+.91);
        if(cap-base>.003)section(cap,base,bank.sides[0]);
        base=cap
      }
   }
   if(min(a[1],b[1])>h+10)continue;
   for(let k=0;k<4;k++){
      const yy=y-pitch*k,l=project(x-halfPier,yy,z),r=project(x+halfPier,yy,z);
      if(min(l[1],r[1])>h)break;
      patch(c,bank.pier,l,r,project(x+halfPier,yy-pitch,z),project(x-halfPier,yy-pitch,z),0,k*384,256,384)
   }
   if(i!==3&&i!==4)for(let sign of [-1,1]){
     const xx=x+sign*(halfPier-.12),xx2=max(-edge,min(edge,x+sign*(i===2?3.42:i===1?2.17:1.71)));
     const A=project(xx,y-(i===2?1.64:.96),.88),B=project(xx2,terrain.height(xx2)-.91,.88);
     const wide=max(1,min(h*.089,.081*hypot(b[0]-a[0],b[1]-a[1])));
     c.beginPath();c.moveTo(...A);c.lineTo(...B);c.strokeStyle='#030b21';c.lineWidth=wide*1.8;c.stroke();
     c.strokeStyle=shade;c.lineWidth=wide;c.stroke();c.strokeStyle=plate;c.lineWidth=wide*.29;c.stroke()
   }
 }
 // Recessed end stops. Leave the unsupported outer ends visible over the drop.
 for(let j of [0,N]){
   const x=xs[j],y=hs[j],p=rows[j][0],q=rows[j][4],r=face[j];
   if((x-px)*(j?-1:1)<=0)continue;
   let A=j?q:p,B=j?p:q,D=j?r:project(x,y-depth,-half),C=j?project(x,y-depth,-half):r;
   patch(c,bank.sides[1],A,B,C,D,0,0,384,216)
 }
 // Underpaint the structural seam to eliminate pinholes from panel antialiasing.
 for(let j=0;j<N;j++){
   let a=rows[j],b=rows[j+1];
   if(min(a[0][0],b[0][0],a[4][0],b[4][0])>w+2||max(a[0][0],b[0][0],a[4][0],b[4][0])< -2)continue;
   c.fillStyle='#081325';c.beginPath();c.moveTo(...a[0]);c.lineTo(...b[0]);c.lineTo(...b[4]);
   c.lineTo(...face[j+1]);c.lineTo(...face[j]);c.lineTo(...a[4]);c.closePath();c.fill()
 }
 for(let j=0;j<N;j++){
   let n=nearFirst?N-j-1:j,a=rows[n],b=rows[n+1],panel=floor(n/4),q=n%4;
   if(min(a[0][1],b[0][1],a[4][1],b[4][1])>h+2)continue;
   if(min(a[0][0],b[0][0],a[4][0],b[4][0])>w+2||max(a[0][0],b[0][0],a[4][0],b[4][0])< -2)continue;
   const sign=panel<4?0:1,idx=i===4?2+sign:panel%2===0?sign:2+sign;
   const front=bank.sides[idx];
   patch(c,front,a[4],b[4],face[n+1],face[n],96*q,0,96,216);
   // Correct the light bleed on steep portions of the side facing away from the key light.
   let slope=(hs[n+1]-hs[n])/step;
   for(let z=0;z<4;z++){
     patch(c,bank.surf,a[z],b[z],b[z+1],a[z+1],96*q,z*158,96,158);
   }
   const light=max(0,min(.28,.18*slope));
   if(abs(slope)>.04){
     c.globalAlpha=light||min(.36,abs(slope)*.22);
     poly(c,[...a[0],...b[0],...b[4],...a[4]],light?'#e0f5ff':'#021132');c.globalAlpha=1
   }
   // The overhead lamps skim across the angled tiles. Impact light falls off
   // with the distance to the bright contact point.
   const x=xs[n]+step*.5;
   const glint=max(0,cos(x*.77+t*.82+slope*2.3));
   const last=s.pops?.[s.pops.length-1];
   const power=last?max(0,1-last.t*3.4)/(1+((x*scale-last.x)**2+(last.y-hs[n]*scale)**2)*.24):0;
   if(power>.014||glint>.46){
      c.globalAlpha=.078*glint**5;
      poly(c,[...a[0],...b[0],...b[4],...a[4]],'#ebf9ff');
      if(power>.014){
        c.globalAlpha=min(.44,power*.48);
        poly(c,[...a[0],...b[0],...b[4],...a[4]],last.block?'#4de9ff':'#ffdb69')
      }
      c.globalAlpha=1
   }
   // Double rows of moulded studs border the smooth fighting surface.
   const upX=(a[4][0]-face[n][0])*.104,upY=(a[4][1]-face[n][1])*.104;
   const rear=bank.studs[2*n],frontStud=bank.studs[2*n+1];
   drawStud(c,a[0],b[0],b[1],a[1],rear.paint,rear.high,steel,upX,upY,slope,0,s.sockets?.has(2*n));
   drawStud(c,a[3],b[3],b[4],a[4],frontStud.paint,frontStud.high,steel,upX,upY,slope,1,s.sockets?.has(2*n+1))
 }
 c.restore()
};
})();
