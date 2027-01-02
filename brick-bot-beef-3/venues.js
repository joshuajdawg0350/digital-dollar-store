// Brick Bot Beef 2. All environment coordinates are in combat-space units.
// Each arena owns its scene graph, lights, geometry and texture resources.
(function(T){
'use strict';
const {PI,cos,sin,abs,floor,min,max,pow}=Math, TAU=2*PI;
// A periodic flow field, shared by the HDR and fallback furnaces. Six
// octaves live in each channel; no random sampling on the frame path.
let turbulence;
function combustionNoise(){
 if(turbulence)return turbulence;
 let seed=3491993;
 const n=256,bytes=new Uint8Array(n*n*4),grid=new Float32Array(n*n);
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
 const sat=x=>min(1,max(0,x)),smooth=x=>x*x*(3.-2.*x);
 for(let c=0;c<4;c++){
   grid.fill(0);
   let amount=1;
   for(let cells=4;cells<=128;cells*=2){
     const a=Float32Array.from({length:cells*cells},()=>rnd()-.5),mask=cells-1;
     for(let y=0;y<n;y++){
       const j=cells*y/n,q=j|0,v=smooth(j-q);
       const r0=q*cells,r1=((q+1)&mask)*cells;
       for(let x=0;x<n;x++){
         const i=cells*x/n,p=i|0,u=smooth(i-p),next=(p+1)&mask;
         const lo=a[r0+p]*(1-u)+a[r0+next]*u,hi=a[r1+p]*(1-u)+a[r1+next]*u;
         grid[y*n+x]+=(lo+v*(hi-lo))*amount
       }
     }
     amount*=c<2?.56:.64
   }
   for(let k=0;k<grid.length;k++)bytes[k*4+c]=sat(.5+.69*grid[k])*255+.5;
 }
 return turbulence=bytes
}
function flamelight(t,shock=0){
  return 1+.085*sin(t*8.1)+.052*sin(t*13.7+.5)+.038*sin(t*21.4+2)+.36*shock
}
const hash1=n=>{const x=Math.sin(n*127.1+3.7)*43758.5453;return x-Math.floor(x)};
// Torches gutter, neon tubes stutter, storms light the whole sky now and then.
const torch=t=>1+.13*sin(t*7.3)+.09*sin(t*11.9+1)+.07*sin(t*19.7+2)+.05*sin(t*31.3+.4)-.22*Math.max(0,sin(t*.83)*sin(t*5.1+1)-.55);
const neon=(t,k=0)=>hash1(Math.floor(t*.62)+k)>.74?(hash1(Math.floor(t*13)+k*9)>.42?1.08:.34):1+.05*sin(t*9+k);
const storm=t=>{const c=Math.floor(t/5.2),s=t-c*5.2-hash1(c)*2.4;return s>0&&s<.7?Math.exp(-s*9)+(s>.17?.75*Math.exp(-(s-.17)*8):0):0};
window.combustionNoise=combustionNoise;
window.flamelight=flamelight;
const names=['SKYBREAK','MAGMA JACKS','GRAVITY WHEEL','FLOODGATES','AVALANCHE EXPRESS','IRON CITADEL',...window.worldNames];
const palettes=window.venuePalettes=[
  // LEDs, secondary light, machine paint, deep sky, atmospheric light, deck
  ['#39dbff','#ff2587','#1472cd','#161632','#555176','#293d58'],
  ['#ffb21b','#ff4c0f','#f6980e','#2d171c','#904639','#3d4050'],
  ['#54fff3','#9a6dff','#31548e','#050a28','#1a3865','#253d57'],
  ['#5affd6','#ffd553','#149b8b','#80c2d3','#72bbc1','#27535b'],
  ['#affaff','#ff444a','#d72336','#224685','#77aadc','#344f6a'],
  ['#ff536e','#55d9ff','#842a48','#151226','#63516d','#343b4a'],
  ...window.worldPalettes
];
function canvas(w,h=w){let c=document.createElement('canvas');c.width=w;c.height=h;return c.getContext('2d')}
function texture(c){const t=new T.CanvasTexture(c.canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t}
// Bake a pigment field into the deck once at arena creation. Broad marks
// carry smaller, stretched streaks of wear. The shared field has its own
// fixed seed, so it never consumes a random number from a match.
function stainDeck(ctx,stage,size){
  const n=size>>1,c=canvas(n),pixels=c.createImageData(n,n),out=pixels.data;
  const field=combustionNoise(),magma=stage===1;
  const pick=(x,y,ch)=>field[((y&255)<<10)+((x&255)<<2)+ch]/255-.5;
  const gain=([.64,1,.58,.68,.6,.83][stage]??.5),offset=stage*79;
  for(let y=0,k=0;y<n;y++){
    const py=abs((y+.5)*26.44/n-13.22);
    for(let x=0;x<n;x++,k+=4){
      const px=abs((x+.5)*26.44/n-13.22);
      const broad=pick(x+offset,y,0);
      const striae=pick(x+y+offset-broad*12+16,3*y-x+broad*8+n,3);
      const fine=pick(6*x-y+offset+n,4*y+3*x,1);
      const fieldValue=.57*broad+.81*striae+.58*fine;
      let shade=128+gain*(fieldValue*134-5),stain=0;
      if(magma){
        // The four 3 m jack seals are the source of the heat stains.
        const a=max(px,py)-5.7,b=min(px,py);
        const d=Math.sqrt(a*a+b*b)-3+.24*broad+.15*striae;
        const hot=max(0,1-abs(d-.07)*1.45);
        stain=hot*max(0,1+fieldValue*2.8);
        shade+=hot*(fieldValue*42-12);
      }
      out[k]=shade+stain*34;out[k+1]=shade-stain*9;
      out[k+2]=shade-stain*25;out[k+3]=255;
    }
  }
  c.putImageData(pixels,0,0);
  ctx.save();ctx.setTransform(1,0,0,1,0,0);
  ctx.globalCompositeOperation='overlay';ctx.drawImage(c.canvas,0,0,size,size);
  ctx.restore()
}
function paintDeck(stage,rand=Math.random){
  const [led,second,paint,,,base]=palettes[stage],sz=1536;
  const c=canvas(sz);
  c.translate(sz/2,sz/2);c.scale(sz/2048,sz/2048);
  const stroke=(r,color,width=1,a=0,b=TAU)=>{
    c.beginPath();c.arc(0,0,r,a,b);c.strokeStyle=color;c.lineWidth=width;c.stroke()
  };
  const line=(x,y,u,v,color,w=1)=>{
    c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.strokeStyle=color;c.lineWidth=w;c.stroke()
  };
  const rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)};
  const disc=(x,y,r,col)=>{c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=col;c.fill()};
  const lettering=(t,x,y,size,col)=>{
    c.save();c.translate(x,y);c.transform(1,0,-.15,1,0,0);
    c.font='900 '+size+'px Arial, sans-serif';c.textAlign='center';c.textBaseline='middle';
    c.fillStyle=col;c.fillText(t,0,0);c.restore()
  };
  const blade=(x,y,w,h,col)=>{
    c.beginPath();c.moveTo(x-w,y+h);c.lineTo(x,y);c.lineTo(x+w,y+h);
    c.lineTo(x+w,y+h+10);c.lineTo(x,y+10);c.lineTo(x-w,y+h+10);c.closePath();c.fillStyle=col;c.fill()
  };
  const rivet=(x,y,s)=>{
    disc(x,y+1,s+2,'#bcd9ff42');disc(x,y,s+2,'#0e1829');disc(x,y,s,'#657284');
    line(x-s*.6,y,x+s*.6,y,'#263241',1.8)
  };
  function repeat(n,offset,fn){
    const a=TAU/n;c.save();c.rotate(a*offset);
    for(let j=0;j<n;j++){fn(j,a);c.rotate(a)}c.restore()
  }
  rect(-1024,-1024,2048,2048,base);
  // Rolled metal, large scratches and milled seams.
  let field=c.createRadialGradient(-130,-350,0,0,0,1020);
  field.addColorStop(0,'#c1d4ef32');field.addColorStop(.7,'#0713270c');field.addColorStop(1,'#080b1e80');
  rect(-1024,-1024,2048,2048,field);
  for(let i=0;i<5500;i++){
    const x=rand()*2048-1024,y=rand()*2048-1024;
    rect(x,y,3+rand()*154,1,rand()<.5?'#fafbff07':'#00041009')
  }
  for(const [r,R,n,f] of [[263,424,12,0],[424,631,12,.5],[631,818,24,0],[818,940,24,0],[940,1026,48,0]]){
    repeat(n,f,(i,a)=>{
      stroke((r+R)/2,i%3===0?'#b2d4ff0b':'#050c200d',R-r,-PI/2,-PI/2+a);
      line(1,-r,1,-R,'#aec4df5e',3);line(-1,-r,-1,-R,'#0c1524',3);
      if(R>=630){rivet(13,-R+15,4);rivet(-13,-R+15,4)}
      if(R===818){
        c.save();c.rotate(a/2);
        if(i%2===1){
          rect(-48,-797,96,24,'#040e21b0');
          for(let k=-5;k<=5;k++)rect(8*k-3,-797,3,24,'#8196b14b')
        }else{
          for(let k=-3;k<=3;k++)rect(11*k-3,-794,6,16,led+'55')
        }
        c.restore()
      }
    });
    stroke(r,'#96b2cd70',8);stroke(r-1,'#101827',6)
  }
  // Recessed inspection rails, rotating sector numbers, and inlaid paint.
  stroke(928,'#0b1325',19);stroke(928,led+'70',4);
  stroke(859,'#b3ceec66',2);stroke(843,'#0c1925',14);stroke(843,led+'ad',4);
  stroke(753,'#accee73a',2);stroke(624,'#e7f8ff3c',5);stroke(613,'#dde6fe2b',2);
  stroke(441,'#0b14299c',10);stroke(441,led+'62',3);
  stroke(984,'#0a1425',80);
  repeat(16,0,(j,a)=>{
    c.save();c.rotate(a/2);
    const tint= j%4===0?second:led;
    stroke(984,j%4===0?paint:base,70,-PI/2-a*.487,-PI/2+a*.487);
    if(j%4!==0){
      stroke(989,'#06111b',31,-PI/2-a*.425,-PI/2+a*.425);
      stroke(989,tint+'5c',15,-PI/2-a*.409,-PI/2+a*.409);
      stroke(989,tint,6,-PI/2-a*.404,-PI/2+a*.404);
      for(const j of [-1,1])rivet(j*178,-970,6)
    } else {
      c.save();c.rotate(-.164);
      for(let k=0;k<10;k++){
        line(-8,-1017,24,-951,'#0a1424dc',16);c.rotate(.036)
      }c.restore()
    }
    c.restore()
  });
  repeat(120,0,j=>{
    const big=!(j%5);rect(-2,-928,big?5:3,big?19:10,'#c6e6ff6e')
  });
  repeat(8,0,(j,a)=>{
    rect(-75,-913,150,51,'#121e33');
    for(let k of [-1,1])rect(k*68,-904,3,33,led);
    lettering('0'+(j+1),0,-885,42,'#c4d8e4b8');
    const center=-PI/2;
    stroke(630,led+'7d',5,center-.21,center+.21);
    for(const k of [-1,1])line(k*40,-614,k*40,-592,'#deecff76',3);
    if(j%2===0){
      for(let k=0;k<3;k++)blade(0,-571+20*k,38,16,led+'63')
    }else{
      lettering('HUSTLE  CITY',0,-540,27,'#d0ecff74');
      rect(-95,-520,190,2,led+'74')
    }
    for(let k=0;k<7;k++)stroke(396,'#a8d8e541',9,center-.15+k*.044,center-.112+k*.044)
  });
  // The same 26.44 m plate is used by both renderers. These paint boundaries
  // line up with the actual deck controls, including the flat portion and
  // bevel of each ram, the freight-car joins and the two bridge rails.
  const u=1024/13.22,ink='#101827',steel='#8094ad',chalk='#d8ebf8';
  const ellipse=(x,y,r)=>{c.beginPath();c.arc(x,y,r,0,TAU);c.clip()};
  const housing=(x,y,w,h,cut,col)=>{
    c.beginPath();c.moveTo(x+cut,y);c.lineTo(x+w-cut,y);
    c.lineTo(x+w,y+cut);c.lineTo(x+w,y+h-cut);
    c.lineTo(x+w-cut,y+h);c.lineTo(x+cut,y+h);
    c.lineTo(x,y+h-cut);c.lineTo(x,y+cut);c.closePath();
    c.fillStyle=col;c.fill()
  };
  const bevel=(x,y,w,h,cut,col)=>{
    housing(x-3,y-3,w+6,h+7,cut,ink);
    housing(x,y,w,h,cut,steel);
    housing(x+1,y+3,w-2,h-4,cut,col)
  };
  c.save();ellipse(0,0,833);
  if(stage>5)window.worldDeck(stage,c,false,palettes[stage]);
  else if(stage===0){
    // Blue suspension bridge. The long fluorescent rails stay continuous
    // when the central span drops, so its full width reads from any angle.
    const xEnd=10*u,zRail=2.7*u;
    rect(-846,-zRail-125,1692,2*zRail+250,'#10192eeb');
    for(let side of [-1,1]){
      c.save();c.scale(1,side);
      for(let i=-6;i<=6;i++){
        const x=i*130;
        line(x-66,zRail+111,x,zRail+16,'#364861',19);
        line(x+66,zRail+111,x,zRail+16,'#364861',19);
        line(x-65,zRail+111,x,zRail+16,'#59738d',3);
        rect(x-25,zRail+57,50,4,second)
      }
      for(let k of [0,1]){
        const z=zRail+116-k*109;
        rect(-845,z-6,1690,12,'#68829b');rect(-845,z-3,1690,7,ink)
      }
      c.restore()
    }
    for(let i=-4;i<=4;i++){
      const w=2*xEnd/9,x=i*w;
      bevel(x-w/2+5,-zRail+4,w-10,zRail*2-8,16,i%2?'#355a84':'#294567');
      for(let side of [-1,1]){
        rect(x-52,side*141-11,104,22,ink);
        for(let j=-3;j<4;j++)rect(x+j*13-2,side*141-10,5,20,'#74859b');
        for(let d of [-1,1])rivet(x+d*(w/2-18),side*139,5)
      }
      if(abs(i)>1){
        c.save();c.translate(x,0);c.rotate(-Math.sign(i)*PI/2);
        blade(0,-21,65,29,'#afedff7b');blade(0,2,65,29,'#afedff7b');c.restore()
      }
    }
    for(let side of [-1,1]){
      const z=side*zRail;
      rect(-828,z-19,1656,39,ink);rect(-826,z-12,1652,24,'#0e75ab');
      rect(-823,z-4,1646,8,led);rect(-823,z-2,1646,3,'#d1fafd');
      for(let j=-6;j<=6;j++){
        rect(131*j-11,z-19,22,38,ink);rivet(131*j,z,5)
      }
      rect(-742,side*105,1484,3,led+'8b');
      for(let j=-3;j<=3;j++)rect(218*j-58,side*178,116,6,second);
      const x=side*xEnd;
      rect(x-27,-175,54,350,ink);
      for(let j=-4;j<=4;j++)line(x-18,36*j+10,x+18,36*j-10,second,14);
      c.save();c.rotate(side===1?0:PI);
      bevel(-145,-606,290,92,14,'#263a5e');
      lettering('SKY  //  01',0,-559,42,chalk+'bc');c.restore()
    }
  }else if(stage===1){
    // Each jack has its own steel skirt, hot oil seal, flat crown and ID.
    disc(0,0,844,'#211c28a9');
    const radius=3*u;
    repeat(4,0,i=>{
      c.save();c.translate(0,-5.7*u);
      const grad=c.createRadialGradient(0,0,radius,0,0,5*u);
      grad.addColorStop(0,'#171727');grad.addColorStop(.24,'#3d3841');
      grad.addColorStop(.46,'#1d212b');grad.addColorStop(.83,'#241c26a8');
      grad.addColorStop(1,'#281d2500');disc(0,0,5*u,grad);
      repeat(32,.5,j=>{
        const bolt=j%4===0;
        rect(-9,-303,18,50,ink);
        rect(-6,-298,12,40,bolt?second:'#945036');
        if(bolt)rect(-3,-295,6,32,'#ffdd6c')
      });
      stroke(308,'#080d16',8);stroke(314,'#db5b31a8',4);
      stroke(253,ink,29);stroke(253,'#ed5c17',8);stroke(253,'#ffc341',3);
      disc(0,0,radius,'#202938');stroke(radius-3,'#0e1219',17);
      stroke(radius-9,'#ffad23',13);
      repeat(32,0,j=>{if(j%4)line(-10,-229,4,-216,ink,7)});
      stroke(207,'#b9772a',8);stroke(196,'#8090a0',3);
      disc(0,0,191,'#414a5c');
      stroke(163,'#252837',38);stroke(162,'#5b6573',27);
      repeat(12,0,j=>{
        rivet(0,-162,9);
        if(!(j%3))rect(-20,-195,40,8,'#f5b33f');
        else rect(-6,-130,12,20,ink)
      });
      disc(0,0,105,'#212734');stroke(106,steel,3);
      lettering('0'+[4,1,2,3][i],0,-4,93,'#f6af44cd');
      rect(-44,45,88,7,second);
      c.restore()
    });
    repeat(4,.5,i=>{
      bevel(-61,-779,122,324,15,'#222638');
      for(let k=0;k<8;k++){
        rect(-47,-748+k*36,94,23,ink);
        rect(-38,-745+k*36,76,6,k%3===0?led:'#966247')
      }
    })
  }else if(stage===5){
    disc(0,0,832,'#202633');
    repeat(8,.5,(j,a)=>{
      stroke(480,j%2?'#353b4b':'#444d5c',490,-PI/2-a*.46,-PI/2+a*.46);
      line(0,-295,0,-735,'#080d1b',22);
      line(0,-306,0,-724,j%2?second:led,8);
      for(let i=0;i<5;i++){rect(-66,-696+i*71,132,29,'#191e2a');rect(-61,-691+i*71,122,4,'#8d97ae6e');}
      for(const side of [-1,1]){rivet(side*94,-705,7);rivet(side*94,-425,7);}
      lettering('0'+(j+1),0,-617,38,'#d3cad9');
    });
    stroke(729,'#0a0d18',30);stroke(728,second,8);stroke(414,'#100f20',23);stroke(414,led,7);
    disc(0,0,238,'#424858');stroke(232,'#0c111d',17);stroke(210,'#e24160',5);
    repeat(4,0,()=>{for(let i=0;i<3;i++)blade(0,-288-i*50,38,23,'#afbac88a')});
  }else if(stage===2){
    // Crossed gimbal axes with an inscribed compass and counterweights.
    disc(0,0,833,'#13274acf');
    stroke(672,ink,51);stroke(672,'#42788c',30);
    stroke(698,led,7);stroke(648,led+'9e',4);
    stroke(401,ink,49);stroke(401,'#506285',21);stroke(403,second,5);
    stroke(315,'#416690',11);stroke(305,'#72dadf',5);
    repeat(96,0,i=>{
      const tick=i%8===0;
      rect(-2,-806,tick?6:3,tick?40:19,tick?led:'#89b3d0');
      if(!(i%4))rect(-5,-691,10,38,ink);
      if(!(i%2))rect(-2,-352,4,21,'#7da0b5')
    });
    repeat(12,0,j=>{
      const x=j%3===0,tone=x?led:second;
      bevel(-43,-620,86,165,15,x?'#2e4f6a':'#1b3153');
      rect(-8,-588,16,103,ink);rect(-3,-581,6,89,tone);
      if(x){
        for(let s of [-1,1])line(s*25,-439,s*43,-308,led+'80',8);
        blade(0,-762,47,30,tone);blade(0,-741,47,30,tone)
      }else{
        lettering(String(j*30),0,-747,34,'#c0d2ecca')
      }
      rivet(0,-606,6);rivet(0,-468,6);
      stroke(542,'#315176',65,.116,.407);
      stroke(541,ink,14,.131,.392);stroke(541,tone+'bb',5,.132,.39)
    });
    stroke(266,ink,28);stroke(266,led,6)
  }else{
    const water=stage===3,dx=u*4.8;
    // Five adjacent terraces or freight roofs. Each boundary passes through
    // the exact midpoint of the slope that links neighboring moving parts.
    for(let i=-2;i<=2;i++){
      const x=i*dx,w=dx*.5;
      const baseColor=water?(i%2?'#266567':'#345562'):(i%2?'#773347':'#385674');
      c.save();c.translate(x,0);
      rect(-w,-845,dx,1690,baseColor);
      if(water){
        for(let j=-3;j<=3;j++){
          const y=j*256;
          bevel(-144,y-123,288,246,19,j%2?'#2f5964':'#355567');
          for(const s of [-1,1]){
            rivet(s*120,y-94,7);rivet(s*120,y+94,7);
            rect(s*104-4,y-61,8,122,'#af9351');
            for(let k=-2;k<=2;k++)rect(s*81-3,y+21*k-4,7,8,led+'b3')
          }
          for(let k=-1;k<=1;k++){
            const lineY=y+k*25;c.beginPath();c.moveTo(-49,lineY);
            c.bezierCurveTo(-23,lineY-37,23,lineY+37,49,lineY);
            c.strokeStyle='#75dad9b5';c.lineWidth=7;c.stroke()
          }
        }
        for(const s of [-1,1]){
          const q=s*w;
          rect(q-31,-846,62,1692,ink);
          rect(q-24,-846,48,1692,'#037781');
          rect(q-15,-846,30,1692,'#09aead');
          rect(q-7,-846,14,1692,led);
          rect(q-s*41-5,-846,10,1692,'#dbad53');
          for(let k=-6;k<7;k++){
            const y=k*130;
            rect(q-34,y-12,68,24,ink);rect(q-31,y-8,62,16,'#af9562')
          }
        }
      }else{
        // Cargo doors, roof ribs, stenciled car numbers and yellow latches.
        for(let j=-2;j<=2;j++){
          const y=j*381;
          bevel(-149,y-184,298,368,13,baseColor);
          for(let k=-5;k<=5;k++){
            const x=k*24;
            rect(x-7,y-151,14,302,'#0f1a303e');
            rect(x-6,y-153,5,306,'#e4f0ff47')
          }
          for(const d of [-1,1]){
            rect(-143,y+d*160-5,286,10,'#9fb8c5');
            rect(-141,y+d*160-3,282,5,'#2c384e');
            for(const e of [-1,1])rivet(132*d,y+142*e,6)
          }
        }
        for(const s of [-1,1]){
          const q=w*s;
          rect(q-36,-846,72,1692,'#111a2b');
          rect(q-s*25-6,-846,12,1692,'#a9c8d7');
          rect(q-s*10-4,-846,8,1692,'#ff7135');
          for(let k=-5;k<=5;k++){
            const y=k*149;
            rect(q-23,y-30,46,60,'#1f2c40');rect(q-18,y-25,36,50,'#eba441');
            rect(q-10,y-16,20,32,'#453d39')
          }
          for(let k=-7;k<=7;k++)line(s*143,k*79-23,s*155,k*79-13,'#e6f4fbca',6)
        }
      }
      c.save();c.translate(0,i===0?-380:0);
      bevel(-107,-74,214,148,19,'#132937');
      lettering((water?'G':'C')+'0'+(i+3),0,-6,73,water?'#79f6dc':'#bedaea');
      rect(-71,42,142,7,water?'#ebbb49':'#f48a3e');c.restore();
      if(!water){
        c.save();c.translate(0,365);
        for(let j=-3;j<=3;j++)line(j*29-11,25,j*29+11,-25,'#ffe48fb0',13);
        c.restore()
      }
      c.restore()
    }
  }
  c.restore();
  stroke(836,ink,11);stroke(832,led+'98',5);
  c.save();
  const badgeSize=([.65,.63,.97,.54,.54,.83][stage]??(stage===8||stage===11?.3:.52));c.scale(badgeSize,badgeSize);
  disc(0,0,260,'#10203af7');
  // Central die-stamped HC badge. Bold chamfers instead of a platform font.

  stroke(256,'#142135',10);stroke(246,led+'77',4);stroke(221,'#adcade49',2);
  repeat(12,0,(j,a)=>{
    stroke(239,j%3===0?led+'ae':'#96aac868',6,.03,a-.03);
    rivet(0,-239,4);
    if(j%3===0)blade(0,-208,23,9,'#b3dced68')
  });
  const mark=new Path2D('M-158 -88H-100V-26H-65V-88H-7V88H-65V24H-100V88H-158ZM48 -88H165V-35H67V35H165V88H48L9 49V-49Z');
  c.save();c.transform(1,0,-.2,1,0,0);
  c.lineWidth=11;c.strokeStyle='#0e1e34';c.stroke(mark);
  c.fillStyle='#bed4e191';c.fill(mark);
  rect(-150,106,305,11,led+'83');rect(-150,-117,305,11,led+'83');
  c.restore();
  c.restore();
  // Scuff flecks on the paint, specular streaks and reflected perimeter lights.
  for(let i=0;i<1350;i++){
    const x=rand()*2048-1024,y=rand()*2048-1024,dx=rand()-.5;
    line(x,y,x+dx*(rand()**4*180+8),y+rand()*10,'#06122644',.65+rand()*2)
  }
  repeat(12,0,j=>{
    const halo=c.createRadialGradient(0,-1080,0,0,-1080,305);
    halo.addColorStop(0,(j%3===0?second:led)+'4f');halo.addColorStop(1,led+'00');
    rect(-320,-1024,640,300,halo)
  });
  stainDeck(c,stage,sz);
  return texture(c)
}

// Periodic, seeded rolled steel in deck coordinates. Data is linear.
function steelTile(id){
 const n=256,mask=n-1,field=new Float32Array(n*n),data=new Uint8Array(n*n*4);
 let seed=0x472fc69+id*413;
 const rnd=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)-.5;
 const cubic=t=>t*t*(3-2*t),byte=g=>min(255,max(0,Math.round(g)));
 for(const [w,h,p] of [[4,4,.47],[8,8,.22],[16,32,.16],[8,128,.20],[32,256,.17]]){
   const grid=Float32Array.from({length:w*h},rnd);
   for(let y=0;y<n;y++){
     const v=y*h/n,j=floor(v),b=cubic(v-j),j1=((j+1)%h)*w;
     for(let x=0;x<n;x++){
       const u=x*w/n,i=floor(u),a=cubic(u-i),i1=(i+1)%w;
       field[y*n+x]+=p*((1-b)*((1-a)*grid[j*w+i]+a*grid[j*w+i1])+b*((1-a)*grid[j1+i]+a*grid[j1+i1]));
     }
   }
 }
 for(let i=0;i<n*n;i++){
   field[i]+=.095*rnd();
   data[4*i+3]=byte(128+field[i]*242);
 }
 // Wrap the finite differences so a panel never gets a lit seam.
 const height=(x,z)=>field[(x&mask)+n*(z&mask)];
 for(let z=0;z<n;z++)for(let x=0;x<n;x++){
   const i=x+n*z;
   data[4*i]=byte(128+196*(height(x-1,z)-height(x+1,z)));
   data[4*i+1]=byte(128+196*(height(x,z-1)-height(x,z+1)));
   const brush=abs(height(x,z-1)-height(x,z+1));
   data[4*i+2]=min(204,max(59,byte(101+field[i]*127+brush*112)));
 }
 const tex=new T.DataTexture(data,n,n);
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.generateMipmaps=true;tex.anisotropy=2;
 tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.needsUpdate=true;
 return tex;
}
window.steelTile=steelTile;
// Deck relief is independent of the printed art. A stencil in the same
// 2048 design coordinates describes cuts and pressed metal, never lettering,
// lamp color, scuffs or baked light. Convert it once to two linear slopes.
// Cosine-weighted horizon occlusion on a height image. Sample every
// compass direction at three lengths. h is mechanical depth, never paint.
function cavity(h,n,rows=n,spread=1){
 const open=new Uint8Array(n*rows).fill(255),stride=n*4;
 const d=[4,stride+4,stride,stride-4,-4,-stride-4,-stride,4-stride];
 const wide=7;
 for(let y=wide;y<rows-wide;y++){
   for(let x=wide,i=y*n+wide;x<n-wide;x++,i++){
     const at=i*4,z=h[at];let blocked=0;
     for(let k=0;k<8;k++){
       const step=d[k];
       const near=h[at+step]-z-3,mid=(h[at+3*step]-z-4)*.60,far=(h[at+7*step]-z-6)*.30;
       const rise=max(0,near,mid,far)*spread*((k&1)?.7071:1);
       blocked+=rise/(rise+34)
     }
     open[i]=255-min(199,Math.round(blocked*40))
   }
 }
 return open
}
window.deckCavity=cavity;
function deckNormals(stage,legacy=false,software=false){
 const n=1024,g=canvas(n),u=1024/13.22;
 const tone=v=>'rgb('+v+','+v+','+v+')';
 function box(x,y,w,h,v){g.fillStyle=tone(v);g.fillRect(x,y,w,h)}
 function disk(x,y,r,v){g.beginPath();g.arc(x,y,r,0,TAU);g.fillStyle=tone(v);g.fill()}
 function ring(r,w,v){g.beginPath();g.arc(0,0,r,0,TAU);g.strokeStyle=tone(v);g.lineWidth=w;g.stroke()}
 function around(n,fn,start=0){g.save();g.rotate(TAU*start/n);for(let j=0;j<n;j++){fn(j);g.rotate(TAU/n)}g.restore()}
 function bolt(x,y,r){
   disk(x,y,r+3,55);disk(x,y,r,179);disk(x,y,r*.72,212);
   box(x-r*.73,y-1.5,r*1.46,3,103)
 }
 function panel(x,y,w,h,b){
   for(const [m,v] of [[-3,80],[1,181],[5,149]]){
     let a=x+m,c=y+m,d=x+w-m,e=y+h-m;
     g.beginPath();g.moveTo(a+b,c);g.lineTo(d-b,c);g.lineTo(d,c+b);g.lineTo(d,e-b);
     g.lineTo(d-b,e);g.lineTo(a+b,e);g.lineTo(a,e-b);g.lineTo(a,c+b);
     g.closePath();g.fillStyle=tone(v);g.fill()
   }
 }
 g.translate(n/2,n/2);g.scale(n/2048,n/2048);
 box(-1024,-1024,2048,2048,128);
 for(const [a,b,k,f] of [[263,424,12,0],[424,631,12,.5],[631,818,24,0],[818,940,24,0],[940,1026,48,0]]){
   around(k,()=>{box(-3,-b,6,b-a,68);if(b>=630)for(let s of [-1,1])bolt(s*13,15-b,4)},f);
   ring(a,7,60);
 }
 for(const r of [441,843,928,989]){ring(r,15,65);ring(r,5,124)}
 g.save();g.beginPath();g.arc(0,0,833,0,TAU);g.clip();
 if(stage>5){const gl=window.worldGlow(stage);g.globalCompositeOperation='screen';g.globalAlpha=.45;g.filter='grayscale(1)';g.drawImage(gl,-1024,-1024,2048,2048);g.filter='none';g.globalAlpha=1;g.globalCompositeOperation='source-over'}
 else if(stage===0){
   const z=2.7*u,w=20*u/9;
   box(-846,-z-125,1692,2*z+250,111);
   for(let i=-4;i<=4;i++){
     let x=i*w;panel(x-w/2+5,-z+4,w-10,2*z-8,16);
     for(let s of [-1,1]){
       box(x-52,s*141-11,104,22,79);
       for(let j=-3;j<=3;j++)box(x+j*13-2,s*141-10,5,20,141);
       for(let d of [-1,1])bolt(x+d*(w/2-18),s*139,5)
     }
   }
   for(let s of [-1,1]){
     box(-828,s*z-19,1656,38,51);box(-826,s*z-12,1652,24,134);
     for(let j=-6;j<=6;j++){box(131*j-11,s*z-19,22,38,176);bolt(131*j,s*z,5)}
     panel(-145,s*560-46,290,92,14)
   }
 }else if(stage===1){
   disk(0,0,833,123);
   around(4,()=>{
     g.save();g.translate(0,-5.7*u);
     ring(311,10,67);ring(315,4,164);
     around(32,()=>{box(-9,-303,18,50,59);box(-6,-298,12,40,113)},.5);
     ring(253,30,54);ring(253,13,126);
     disk(0,0,3*u,151);ring(229,11,80);ring(222,10,176);
     ring(207,9,107);ring(196,4,199);
     disk(0,0,191,144);
     ring(163,38,63);ring(162,27,170);
     around(12,j=>{bolt(0,-162,9);if(j%3)box(-6,-130,12,20,72)});
     // Shallow lathe passes confined to the crown, inside the seal.
     for(let r=111;r<=141;r+=5)ring(r,2,118);
     disk(0,0,106,94);ring(106,4,184);
     for(let r=69;r<100;r+=7)ring(r,2,112);
     g.restore()
   });
   around(4,()=>{
     panel(-61,-779,122,324,15);
     for(let k=0;k<8;k++)box(-47,-748+k*36,94,23,72)
   },.5)
 }else if(stage===5){
   disk(0,0,832,112);around(8,()=>{box(-11,-735,22,440,63);box(-4,-724,8,418,191);
     for(let i=0;i<5;i++){box(-66,-696+i*71,132,29,72);box(-61,-691+i*71,122,4,192)}
     for(const side of [-1,1]){bolt(side*94,-705,7);bolt(side*94,-425,7)}
   },.5);
   ring(729,30,65);ring(728,8,190);ring(414,23,61);ring(414,7,186);
   disk(0,0,238,150);ring(232,17,70);ring(210,5,184);
 }else if(stage===2){
   disk(0,0,833,124);
   for(const [r,w,h] of [[672,51,30],[401,49,21],[315,13,5],[266,28,8]]){
     ring(r,w,53);ring(r,h,153)
   }
   around(12,()=>{panel(-43,-620,86,165,15);box(-8,-588,16,103,75);bolt(0,-606,6);bolt(0,-468,6)});
   around(24,()=>box(-5,-691,10,38,67))
 }else{
   const w=u*2.4;
   disk(0,0,833,110);
   for(let i=-2;i<=2;i++){
     g.save();g.translate(2*i*w,0);
     if(stage===3){
       for(let j=-3;j<=3;j++){
         let y=256*j;panel(-144,y-123,288,246,19);
         for(let s of [-1,1]){bolt(s*120,y-94,7);bolt(s*120,y+94,7);box(s*104-4,y-61,8,122,106)}
       }
       box(w-31,-846,62,1692,58);box(w-15,-846,30,1692,129);
       for(let k=-6;k<=6;k++)box(w-34,k*130-12,68,24,177)
     }else{
       for(let j=-2;j<=2;j++){
         let y=j*381;panel(-149,y-184,298,368,13);
         for(let k=-5;k<=5;k++)box(24*k-7,y-151,14,302,103);
         for(let d of [-1,1]){box(-143,y+d*160-5,286,10,69);for(let e of [-1,1])bolt(132*d,y+142*e,6)}
       }
       box(w-36,-846,72,1692,64);
       for(let k=-5;k<=5;k++){box(w-18,k*149-25,36,50,182);box(w-10,k*149-16,20,32,88)}
     }
     panel(-107,(i===0?-380:0)-74,214,148,19);g.restore()
   }
 }
 g.restore();ring(836,11,68);
 const k=([.65,.63,.97,.54,.54,.83][stage]??(stage===8||stage===11?.3:.52));
 disk(0,0,k*260,145);ring(k*256,10*k,66);ring(k*221,5*k,94);
 around(12,()=>bolt(0,-239*k,4*k));
 const h=g.getImageData(0,0,n,n).data,rg=new Uint8Array(2*n*n).fill(128);
 const slope=d=>128+Math.round(max(-126,min(126,d*.152)));
 const w=n*4;
 // Sobel on the pressed profile. x points right and z points down the map.
 for(let y=1;y<n-1;y++)for(let x=1,p=y*w+4;x<n-1;x++,p+=4){
   const a=h[p-w-4]-h[p+w+4],b=h[p-w+4]-h[p+w-4];
   rg[p>>1]=slope(a-b+2*(h[p-4]-h[p+4]));
   rg[(p>>1)+1]=slope(a+b+2*(h[p-w]-h[p+w]))
 }
 // RG are the original slopes. B is linear roughness derived from this
 // stage's tool paths and the actual mechanical stencil, never from paint
 // brightness. All patterns stick to the moving floor in its own UVs.
 const finish=new Uint8Array(n*n),noise=combustionNoise();
 const smooth=x=>{x=min(1,max(0,x));return x*x*(3-2*x)};
 for(let y=0,i=0;y<n;y++){
   const z=abs((y+.5)*2048/n-1024);
   for(let x=0;x<n;x++,i++){
     const dx=abs((x+.5)*2048/n-1024),r=Math.sqrt(dx*dx+z*z);
     const relief=h[i*4],stock=noise[((y&255)<<10)+((x&255)<<2)]-128;
     const swipe=noise[(((y*4-x)&255)<<10)+(((x+(y>>2))&255)<<2)+2]-128;
     const scuff=stock*.0014+swipe*.00097;
     let a=.62;
     if(r<833){
       if(stage===1){
         // Wiper belts and exposed oil catch sharp highlights between
         // baked enamel, a dry piston ID pad and the pitted skirt.
         const p=max(dx,z)-5.7*u,q=min(dx,z),d=Math.sqrt(p*p+q*q);
         a=d<106?.63:d<144?.19:d<176?.38:d<194?.16:d<216?.4:
           d<234?.22:d<271?.125:d<310?.74:.57;
         if(d>107&&d<194)a+=.048*sin(d*1.22);
       }else if(stage===0){
         const rail=abs(z-2.7*u);
         a=rail<21?.17:z<2.7*u?.58:.71;
         if(abs(z-95)<20)a=.23;
       }else if(stage===5){
         a=abs(r-729)<15||abs(r-414)<13?.19:r<238?.32:.63;
       }else if(stage===2){
         a=abs(r-672)<21||abs(r-401)<17||abs(r-315)<7?.145:
           abs(r-541)<32?.31:r<266?.49:.64;
       }else if(stage>5){
         a=(stage===8?.5:stage===13?.72:stage===10?.42:.27)+.2*smooth((stock+30)/90);if(relief>190)a=.14;
       }else{
         const width=4.8*u,t=abs(dx-width*Math.round(dx/width));
         if(stage===3){
           // Spray gathers beside the water channels, leaving dry
           // islands and thin wet patches on the high terrace centers.
           a=.13+.51*smooth((124-t+stock*.55+swipe*.29)/83);
         }else{
           // Frost remains in the troughs between polished freight ribs.
           const rib=abs(t-24*Math.round(t/24));
           a=t>149?.21:t<128&&rib<5?.32:.78;
           if(abs(t-93)<13)a=.19;
         }
       }
     }else if(abs(r-843)<9||abs(r-928)<10||abs(r-989)<15)a=.19;
     if(r<260*k)a=.39;
     // A countersunk slot carries grit. Bolt heads and bevel lips polish.
     const grit=smooth((100-relief)/34),rub=smooth((relief-166)/30);
     a+=grit*(.84-a)+rub*(.16-a);
     a+=scuff*(a<.25?.56:1.);
     finish[i]=Math.round(255*min(.93,max(.08,a)))
   }
 }
 const access=cavity(h,n);
 if(software)return {data:rg,width:n,finish,access};
 // The same RGBA layout works under WebGL 1 and 2.
 const raw=new Uint8Array(n*n*4);
 for(let i=0;i<n*n;i++){
   raw[4*i]=rg[2*i];raw[4*i+1]=rg[2*i+1];raw[4*i+2]=finish[i];raw[4*i+3]=access[i]
 }
 const tex=new T.DataTexture(raw,n,n,T.RGBAFormat);
 tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
 tex.generateMipmaps=true;tex.anisotropy=4;tex.needsUpdate=true;
 return tex
}
window.deckNormals=deckNormals;

const glowPlates={};
window.worldGlow=stage=>{if(glowPlates[stage])return glowPlates[stage];const c=canvas(1024);c.fillStyle='#000';c.fillRect(0,0,1024,1024);c.translate(512,512);c.scale(.5,.5);window.worldDeck(stage,c,true,palettes[stage]);return glowPlates[stage]=c.canvas};
window.createVenue=function(scene,index=1,renderer=null){
  const id=names[index]?index:1,[light,rim,paint,sky,haze,deck]=palettes[id];
  const city=id===0,hot=id===1,orb=id===2,dam=id===3,snow=id===4,citadel=id===5,world=id>5,fxStyle=world?[2,0,3,1,1,2,0,5,1][id-6]:id;
  let seed=837+id,rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const anchor=new T.Group(),clocks=[],refs=new Set();
  const prev={bg:scene.background,fog:scene.fog};
  scene.add(anchor);anchor.name=names[id];
  scene.background=new T.Color(sky);scene.fog=null;
  const keep=o=>{refs.add(o);return o};
  const geom=(type,...args)=>keep(new T[type](...args));
  const basic=(props)=>keep(new T.MeshBasicMaterial({toneMapped:false,...props}));
  function add(g,m,parent=anchor){let o=new T.Mesh(g,m);parent.add(o);return o}
  function lamp(hex,pow,x,y,z){const lamp=new T.DirectionalLight(hex,pow);lamp.position.set(x,y,z);anchor.add(lamp);return lamp}
  const skyL=['#e0efff','#fff3ee','#dfeaff','#fffff5','#e6f3ff','#e7caff'][id]??['#f0d8ff','#dbe8ff','#dffbf0','#ffe9cc','#fff3d0','#dfe6ff','#ffe0ee','#f4f7ff','#ffd2c0'][id-6];
  anchor.add(new T.HemisphereLight(skyL,hot?'#dc705b':haze,1.46));
  const keyLight=lamp(0xfff4dc,2.35,-13.5,21,9);
  keyLight.castShadow=true;
  const shade=keyLight.shadow;
  const shadowSize=(renderer?.capabilities?.maxTextureSize||2048)>=1536?1536:1024;
  shade.mapSize.set(shadowSize,shadowSize);
  shade.radius=.115*51.75/30;
  Object.assign(shade.camera,{left:-15,right:15,bottom:-15,top:15,near:.25,far:52});
  shade.camera.updateProjectionMatrix();shade.bias=-.00019;shade.normalBias=.013;keep(shade);
  lamp(0xc6ddff,1.34,9,9,-6);
  const amber=lamp(light,1.26,-10,3,-11),ember=lamp(rim,1.1,10,4,9);
  const sky0=anchor.children.find(o=>o.isHemisphereLight),stormy=id===0||id===7||id===8||id===13,tubes=id===2||id===6||id===11||id===12,skyFx={bt:{value:0},bolt:{value:0},beamA:{value:new T.Color(light)},beamB:{value:new T.Color(rim)},air:{value:new T.Color(haze)}};
  clocks.push(t=>{
    skyFx.bt.value=t;const s=stormy?storm(t):0;skyFx.bolt.value=s;
    if(!hot){const f=tubes?neon(t):stormy?1:torch(t),g=tubes?neon(t+3.1,5):stormy?1:torch(t*1.1+4);amber.intensity=1.5*f+1.2*s;ember.intensity=1.35*g;sky0.intensity=1.46*(1+.9*s);keyLight.intensity=2.35*(1+.35*s)}
  });
  if(hot)clocks.push(t=>{
    const level=flamelight(t,surge)*(.55+.45*torch(t));
    amber.intensity=1.26*level;ember.intensity=1.1*level;
    floorLight.furnace.value=level;
  });
  // Tiled horizon on the inside of a drum. Keeping scene images outside the
  // moving machinery preserves true parallax for the catwalks and rooftops.
  const farMap=keep(new T.TextureLoader().load('scene'+id+'.webp?v=63'));
  farMap.colorSpace=T.SRGBColorSpace;
  farMap.wrapS=id>5?T.RepeatWrapping:T.MirroredRepeatWrapping;farMap.repeat.x=id>5?3:4;farMap.anisotropy=4;farMap.offset.x=.5;
  const drum=add(geom('CylinderGeometry',84,84,149,112,1,true),
    basic({map:farMap,color:id>5?0xffffff:dam?0xdce8e6:snow?0xc8dcf8:0xd8d8e6,side:T.BackSide,fog:false}));
  // The far background breathes: clouds roll, windows twinkle, searchlights
  // sweep and lightning blooms behind the skyline.
  drum.material.onBeforeCompile=s=>{Object.assign(s.uniforms,skyFx);
    s.fragmentShader=`uniform float bt,bolt;uniform vec3 beamA,beamB,air;
     float bh(vec2 p){p=fract(p*vec2(.1031,.1030)+.17);p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
     float bn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(bh(i),bh(i+vec2(1,0)),f.x),mix(bh(i+vec2(0,1)),bh(i+vec2(1,1)),f.x),f.y);}
     float cloud(vec2 p){return .5*bn(p)+.27*bn(p*2.1+3.)+.15*bn(p*4.3+7.)+.08*bn(p*8.9);}
    `+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
     {// The plate was graded for a display. Undo that curve once so ACES is applied only once.
      float pk=max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b));diffuseColor.rgb*=.74/max(.3,1.06-.9*pk*pk*pk*pk);
      vec2 q=vMapUv;${id>5?'q.x*=1.34;':''}float lum=dot(diffuseColor.rgb,vec3(.3,.55,.15)),h=bh(floor(q*vec2(190.,90.)));
      diffuseColor.rgb*=1.+smoothstep(.16,.5,lum)*(.55*sin(bt*(1.3+5.*h)+h*44.)*step(.35,h)+.12);
      float c=cloud(vec2(q.x*7.+bt*.05,q.y*5.-bt*.012)),d=cloud(vec2(q.x*12.-bt*.085,q.y*9.+4.));
      float high=smoothstep(.38,.72,q.y);
      diffuseColor.rgb=mix(diffuseColor.rgb,air*.55,smoothstep(.48,.82,c)*.42*high);
      diffuseColor.rgb+=air*smoothstep(.55,.85,d)*.16*(1.-high*.5);
      ${tubes||id===0||id===5?`for(int k=0;k<4;k++){float f=float(k),x=q.x*4.-(.5+f*1.05),a=.42*sin(bt*(.27+.06*f)+f*2.2),y=q.y-.33;
       float w=abs(x-y*a*4.);if(y>0.)diffuseColor.rgb+=mix(beamA,beamB,mod(f,2.))*exp(-w*(16./(.25+y*2.)))*.34*(1.-smoothstep(.1,.55,y))*(.75+.25*d);}`:''}
      diffuseColor.rgb+=bolt*vec3(.34,.44,.72)*(.25+1.1*smoothstep(.35,.8,c));}`)};
  drum.material.customProgramCacheKey=()=>'far'+id;
  drum.geometry.scale(-1,1,1);drum.material.side=T.FrontSide;
  drum.position.y=hot?-3:-7;drum.renderOrder=60;
  // 42 triangular rings grow by six samples per band. All adjacent faces
  // share their boundary vertices, including the closing seam of the disk.
  // Build once, then change only Y and the two variable slope components.
  const bands=42,R=13.22,pointsN=1+3*bands*(bands+1);
  const xyz=new Float32Array(pointsN*3),nrm=new Float32Array(pointsN*3);
  const uv=new Float32Array(pointsN*2),idx=new Uint16Array(18*bands*bands);
  function vertex(r,i){return r===0?0:1+3*r*(r-1)+i%(6*r)}
  let kFace=0;
  function tri(a,b,c){idx[kFace++]=a;idx[kFace++]=b;idx[kFace++]=c}
  uv[0]=uv[1]=.5;
  for(let r=1;r<=bands;r++){
    const radius=R*r/bands;
    for(let s=0;s<6;s++)for(let j=0;j<r;j++){
      const i=s*r+j,a=TAU*i/(6*r),x=radius*cos(a),z=radius*sin(a);
      const o=vertex(r,i),u=vertex(r-1,i-s);
      xyz[3*o]=x;xyz[3*o+2]=z;
      uv[2*o]=.5+x/(R*2);uv[2*o+1]=.5-z/(R*2);
      tri(u,vertex(r,i+1),o);
      if(j)tri(vertex(r-1,i-s-1),u,o)
    }
  }
  // The vertical part of the face area vector never changes. Precompute
  // inverse face-area sums at the shared vertices to reduce per-frame work.
  const invArea=new Float32Array(pointsN);
  for(let k=0;k<idx.length;k+=3){
    const a=idx[k]*3,b=idx[k+1]*3,c=idx[k+2]*3;
    const y=(xyz[b+2]-xyz[a+2])*(xyz[c]-xyz[a])-(xyz[b]-xyz[a])*(xyz[c+2]-xyz[a+2]);
    invArea[idx[k]]+=y;invArea[idx[k+1]]+=y;invArea[idx[k+2]]+=y
  }
  for(let i=0;i<pointsN;i++){nrm[3*i+1]=1;invArea[i]=1/invArea[i]}
  const floorMesh=geom('BufferGeometry');
  const verts=new T.BufferAttribute(xyz,3).setUsage(T.DynamicDrawUsage);
  const normals=new T.BufferAttribute(nrm,3).setUsage(T.DynamicDrawUsage);
  floorMesh.setAttribute('position',verts);floorMesh.setAttribute('normal',normals);
  floorMesh.setAttribute('uv',new T.BufferAttribute(uv,2));
  floorMesh.setIndex(new T.BufferAttribute(idx,1));
  floorMesh.boundingSphere=new T.Sphere(new T.Vector3(0,1.4,0),R+.25);
  // Sample an eight-way horizon on the moving surface at two distances.
  // Lookup indices stay fixed while the height buffer changes.
  const openSky=new Float32Array(pointsN).fill(1);
  const skyAttr=new T.BufferAttribute(openSky,1).setUsage(T.DynamicDrawUsage);
  floorMesh.setAttribute('openSky',skyAttr);
  const neighbors=new Uint16Array(pointsN*16);
  for(let j=0;j<pointsN;j++)for(let k=0;k<16;k++){
    const radius=k<8?.62:1.42,theta=(k%8)*PI/4;
    const x=xyz[3*j]+radius*cos(theta),z=xyz[3*j+2]+radius*sin(theta);
    const band=min(bands,Math.round(Math.hypot(x,z)*bands/R));
    neighbors[16*j+k]=vertex(band,Math.round((1+Math.atan2(z,x)/TAU)*6*band));
  }
  function ambient(){
    for(let j=0;j<pointsN;j++){
      const p=j*3;
      let horizon=0;
      for(let k=0;k<8;k++){
        let occult=0;
        for(let m=k;m<16;m+=8){
          const q=3*neighbors[j*16+m];
          const rise=(xyz[q]-xyz[p])*nrm[p]+xyz[q+1]-xyz[p+1]+(xyz[q+2]-xyz[p+2])*nrm[p+2];
          occult=max(occult,(rise-.035)*(m<8?1.54:.68));
        }
        horizon+=min(.92,occult);
      }
      openSky[j]=max(.52,1-horizon*.127);
    }
    skyAttr.needsUpdate=true;
  }
  const floorLight={
    furnace:{value:1},
    reflection:{value:null},screen:{value:new T.Vector2(1,1)},reflectionGain:{value:0},
    depthMap:{value:null},sunProj:{value:shade.matrix},shadows:{value:0},
    sunMapSize:{value:shade.mapSize},sunAngle:{value:shade.radius},
    press:{value:null},skin:{value:keep(paintDeck(id,rand))},steel:{value:keep(steelTile(id))},
    neonMap:{value:world?keep(texture({canvas:window.worldGlow(id)})):null},spin:{value:0},
    clock:{value:0},led:{value:new T.Color(light)},trim:{value:new T.Color(rim)},
    impact:{value:new T.Vector3(0,0,10)},ripple:{value:new T.Vector3(0,0,10)}
  };
  const waterLight=`
    float caustic(vec2 at,float t){
      // Crossing, refracted wave fronts. Use pixel footprint to filter distant filaments.
      vec2 u=at*2.38+vec2(t*.32,-t*.46);
      u+=.84*sin(u.yx*1.27+vec2(.97,-.73)*t);
      vec2 s=u+.53*sin(u.yx*1.81+t*.57);
      float a=sin(s.x)+sin(s.y+.71*t)*.79;
      float b=sin(.74*s.x-.86*s.y+.63*t)+.61*cos(1.24*s.y-.42*t);
      float d=min(abs(a),abs(b)),px=min(.92,fwidth(d));
      float band=1.-smoothstep(.012,.136+px,d);
      return band*band*(.14/(.14+px));
    }`;
  // Integrate the illuminated air along the eye ray. Density lives in
  // world space outside the fighting circle and drops off above the gantries.
  const airUniforms={
    bank:{value:floorLight.steel.value},windTime:floorLight.clock,
    airTint:{value:new T.Color(haze)},sodium:{value:new T.Color(light)},
    mistStrength:{value:([.0083,.013,.0037,.011,.0095,.008][id]??(id===13?.002:.0085))}
  };
  const airCode=`
#ifndef REAL
#define REAL ${window.realLevel??14}
#define RL(n) step(float(n)-.5,float(REAL))
#endif
    uniform sampler2D bank;
    uniform vec3 airTint,sodium;
    uniform float windTime,mistStrength;
    vec3 atmosphere(vec3 src,vec3 endPoint){
      vec3 ray=endPoint-cameraPosition;
      float rayLen=max(.001,length(ray));
      float delta=min(rayLen,83.)/7.;
      vec3 dir=ray/rayLen;
      vec3 stepV=dir*delta;
      float extinction=0.,scatter=0.;
      vec2 wind=vec2(-.010,.006)*windTime;
      for(int k=0;k<7;k++){
        vec3 q=cameraPosition+(float(k)+.5)*stepV;
        float radius=length(q.xz);
        float edge=smoothstep(12.2,20.,radius);
        float mist=texture2D(bank,(q.xz+q.y*vec2(.43,.65))*.011+wind,1.5).a;
        float density=edge*exp2(-.15*abs(q.y-1.1))*(.28+1.3*mist);
        extinction+=density;
        vec2 shaft=fract((q.xz+q.y*vec2(.64,-.43))*.051)-.5;
        scatter+=density*max(0.,1.-8.*dot(shaft,shaft));
      }
      float phase=pow(max(0.,dot(dir,vec3(-.52,.78,.34))),4.);
      float opacity=1.-exp(-min(.66,extinction*delta*mistStrength));
      vec3 ambient=airTint*(.75+.51*phase)+sodium*(.027+.26*scatter/max(.025,extinction));
      return mix(src,ambient,opacity*RL(11));
    }`;
  // Fold distant geometry into the same panorama as the backdrop. Use the
  // cylinder's UV orientation, mirrored repeat, tint and scatter. No screen
  // door noise or alpha sorting on the rapidly orbiting finisher camera.
  const sceneryLimit=72;
  const horizonUniforms={skyPlate:{value:farMap},skyGain:{value:drum.material.color},
    skyY:{value:drum.position.y},sightLimit:{value:sceneryLimit}};
  const veil=`
    uniform sampler2D skyPlate;
    uniform vec3 skyGain;
    uniform float skyY,sightLimit;
    vec3 distanceFog(vec3 src,inout vec3 target){
      vec3 sight=target-cameraPosition;
      float d=length(sight);
      // After the blend ends, leave both depth and color to the sky drum.
      // This makes removal of a whole distant batch independent of its bounds.
      if(d>=sightLimit)discard;
      float fog=smoothstep(sightLimit-18.,sightLimit-.5,d);
      if(fog<=0.)return src;
      vec3 dir=sight/max(d,.001);
      float a=max(dot(dir.xz,dir.xz),.00001);
      float b=dot(cameraPosition.xz,dir.xz);
      float c=dot(cameraPosition.xz,cameraPosition.xz)-84.*84.;
      vec3 p=cameraPosition+dir*((sqrt(max(0.,b*b-a*c))-b)/a);
      vec2 st=vec2(atan(-p.x,p.z)*${id>5?'.477464829':'.636619772'}+.5,(p.y-skyY)/149.+.5);
      vec3 sky=skyGain*texture2D(skyPlate,st).rgb;
      target=mix(target,p,fog);
      return mix(mix(src,airTint,.32*fog),sky,fog);
    }`;
  function fogMaterial(material){
    const distant=material!==drum.material;
    material.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,airUniforms,distant?horizonUniforms:{});
      shader.vertexShader='varying vec3 volumeAt;\n'+shader.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        volumeAt=cameraPosition+mvPosition.xyz*mat3(viewMatrix);
      `);
      shader.fragmentShader='varying vec3 volumeAt;\n'+airCode+(distant?veil:'')+'\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        ${distant?'if(volumeAt.y>.9&&dot(volumeAt.xz,normalize(cameraPosition.xz+vec2(1e-4)))>12.4)discard;':''}
        vec3 endpoint=volumeAt;
        ${distant?'outgoingLight=distanceFog(outgoingLight,endpoint);':''}
        outgoingLight=atmosphere(outgoingLight,endpoint);
        #include <opaque_fragment>
      `);
    };
    if(material===metal){
      const fogPass=material.onBeforeCompile;
      material.onBeforeCompile=shader=>{
        fogPass(shader);
        const sunVars='varying highp vec3 lightGrid; varying highp vec3 localSun;\n';
        shader.uniforms.stadiumRadiance={value:window.brickProbe||null};shader.vertexShader=sunVars+'varying vec3 bbbEnds; varying float bbbHeight; varying vec3 bkS,bkP,bkN; varying float bkR;\n'+shader.vertexShader
          .replace('#include <color_vertex>',` 
             #include <color_vertex>
             lightGrid=floor(instanceColor*(1./64.));
             localSun=position;
             bkS=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));bkP=position;bkN=normal;bkR=step(.72,length(position.xz));
             vec3 tint=instanceColor-64.*lightGrid;
             vec3 accessCode=floor(tint*.5);
             tint-=2.*accessCode;
             vColor.rgb=tint*tint;
             bbbEnds=accessCode*(1./31.);
             bbbHeight=clamp(position.y+.5,0.,1.);
          `);
        const shadowCode=`
          // Blend blocked area through the part, retaining the separate
          // center probe so a narrow cast band can cross a wide face.
          float roomShadow(){
            vec3 p=smoothstep(vec3(-.44),vec3(.44),localSun);
            vec3 q=floor(lightGrid+.5);
            vec3 a=mod(q,8.),b=mod(floor(q*.125),8.),c=floor(q*.015625);
            vec4 u=mix(vec4(a.x,c.x,b.y,a.z),vec4(b.x,a.y,c.y,b.z),p.x);
            vec2 v=mix(u.xz,u.yw,p.y);
            float blocked=mix(v.x,v.y,p.z);
            vec3 w=4.*p*(1.-p);
            float aperture=max(w.x*w.y,max(w.x*w.z,w.y*w.z));
            return 1.-.134*mix(blocked,c.z,aperture*.76);
          }
        `;
        const visibility='getDirectionalLightInfo( directionalLight, directLight );';
        const direct=T.ShaderChunk.lights_fragment_begin.replace(visibility,visibility+`
          if(dot(directionalLight.direction,mat3(viewMatrix)*normalize(vec3(-13.5,21.,9.)))>.9999){
            directLight.color*=roomShadow();
          }
        `);
        shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_begin>',direct);
        const wetWall=dam||id===8||id===10||id===11;shader.fragmentShader=sunVars+(wetWall?waterLight:'')+shadowCode+`varying vec3 bbbEnds; varying float bbbHeight; varying vec3 bkS,bkP,bkN; varying float bkR;
          float bkH(vec2 p){p=fract(p*vec2(.1031,.1030)+.17);p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
          float bkV(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(bkH(i),bkH(i+vec2(1.,0.)),f.x),mix(bkH(i+vec2(0.,1.)),bkH(i+vec2(1.,1.)),f.x),f.y);}
          vec2 bkTilt=vec2(0.);float bkScuff=0.;
        `+shader.fragmentShader
          .replace('#include <aomap_fragment>',`
             #include <aomap_fragment>
             float base=bbbEnds.x*(1.-smoothstep(.03,.34,bbbHeight));
             float cap=bbbEnds.y*smoothstep(.69,.98,bbbHeight);
             reflectedLight.indirectDiffuse*=1.-min(.73,.68*(base+cap)+.44*bbbEnds.z);
          `);
        shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
          {vec3 q=bkP*bkS;bool top=abs(bkN.y)>.6,round=!top&&bkR>.05;
           vec2 p=top?q.xz:round?vec2(atan(bkP.z,bkP.x)*bkS.x,q.y+bkS.y*.5):vec2(abs(bkN.x)>.6?q.z:q.x,q.y+bkS.y*.5);
           vec2 c=top?vec2(1.6):vec2(1.6,.62);float row=floor(p.y/c.y);if(!top&&mod(row,2.)>.5)p.x+=.8;
           vec2 cell=floor(p/c),e=fract(p/c)*c,d=min(e,c-e);float aa=max(.012,.75*(fwidth(p.x)+fwidth(p.y))),fade=1.-smoothstep(.25,.6,aa);
           float seam=(1.-smoothstep(.018,.03+aa,min(d.x,d.y)))*fade,lip=smoothstep(c.y-.13,c.y-.05,e.y)*(1.-seam)*fade*(top?0.:1.);
           float tone=bkH(cell+floor(bkS.xy*7.)),wear=bkV(p*2.1)+.5*bkV(p*6.3)-.75,grain=(bkV(p*23.)-.5)*(1.-smoothstep(.03,.12,aa));
           bkScuff=smoothstep(.72,.9,bkV(vec2(p.x*1.1+p.y*.4,p.y*13.-p.x*2.)))*(1.-smoothstep(.05,.2,aa));
           vColorFix(diffuseColor.rgb,mix(.5,tone,RL(2)),wear*RL(2),grain*RL(2));
           bkTilt=RL(3)*vec2(smoothstep(.10,.0,e.x)-smoothstep(c.x-.10,c.x,e.x),smoothstep(.07,.0,e.y)-smoothstep(c.y-.07,c.y,e.y))*fade+RL(3)*.35*(vec2(bkV(p*9.+.5),bkV(p*9.+7.))-.5);
           diffuseColor.rgb*=1.-.66*seam;diffuseColor.rgb+=(.05+.22*diffuseColor.rgb)*lip;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.6+.11,bkScuff*.4);
           if(top&&min(bkS.x,bkS.z)>.7){vec2 s=fract(q.xz/.8)-.5;float l=length(s),a2=max(.02,aa*.9);float disc=1.-smoothstep(.29,.29+a2,l),rim=disc*smoothstep(.20,.27,l),sh=(1.-smoothstep(.3,.44,length(s-vec2(.07,-.06))))*(1.-disc);
             diffuseColor.rgb*=1.-.45*sh*fade;diffuseColor.rgb+=(.03+.25*diffuseColor.rgb)*(disc*.4+rim*max(0.,dot(normalize(s+1e-4),vec2(-.8,.6))))*fade;}}`)
          .replace('void main() {','void vColorFix(inout vec3 k,float tone,float wear,float grain){k*=.80+.38*tone;k*=1.+.34*wear+.22*grain;}\nuniform sampler2D stadiumRadiance;\nvoid main() {');
        shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`{
           // Light and mirror the arena's own HDRI.
           // 3 normal mapping: rounded brick edges and a pitted face, tilted in the face's own frame.
           vec3 tU=normalize(dFdx(vViewPosition)),tV=normalize(cross(normal,tU));vec3 bN=normalize(normal+.34*(tU*bkTilt.x+tV*bkTilt.y));float keyB=dot(bN-normal,normalize((viewMatrix*vec4(-13.5,21.,9.,0.)).xyz));outgoingLight*=1.+1.15*keyB;
           vec3 W=inverseTransformDirection(bN,viewMatrix),R2=inverseTransformDirection(reflect(-normalize(vViewPosition),bN),viewMatrix);
           vec4 a=texture2D(stadiumRadiance,vec2(.5+atan(W.z,W.x)*.15915494,.5+asin(clamp(W.y,-1.,1.))*.31830989),5.),b=texture2D(stadiumRadiance,vec2(.5+atan(R2.z,R2.x)*.15915494,.5+asin(clamp(R2.y,-1.,1.))*.31830989),1.5+3.*mix(.5,roughnessFactor,RL(4)));
           float F=.04+.5*pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),4.);
           outgoingLight+=RL(9)*(.25*diffuseColor.rgb*a.rgb*(a.a*12.)+b.rgb*(b.a*12.)*F*(1.-.6*bkScuff));
           vec3 vd=normalize(vViewPosition);
           ${wetWall?'{float lowW=exp(-max(0.,volumeAt.y+2.5)*.42);vec3 wn=inverseTransformDirection(normal,viewMatrix);vec2 cw=abs(wn.y)>.6?volumeAt.xz:abs(wn.x)>.6?volumeAt.zy:volumeAt.xy;outgoingLight+=(diffuseColor.rgb*1.6+.06)*vec3(.30,.95,.85)*caustic(cw*.62,windTime)*lowW*1.25;}':''}
           // 7 light through thin things: leaves, flags, fins, small crystal
           float thinP=1.-smoothstep(.22,.75,min(bkS.x,min(bkS.y,bkS.z)));vec3 sunV=normalize((viewMatrix*vec4(-13.5,21.,9.,0.)).xyz);
           outgoingLight+=RL(7)*thinP*diffuseColor.rgb*(.25*max(0.,dot(-normal,sunV))+.85*pow(max(0.,dot(-vd,-sunV)*-1.),3.)+.10);
           outgoingLight+=RL(8)*airTint*pow(1.-clamp(dot(normal,vd),0.,1.),3.5)*.55;
           vec4 cc=texture2D(stadiumRadiance,vec2(.5+atan(R2.z,R2.x)*.15915494,.5+asin(clamp(R2.y,-1.,1.))*.31830989),.5);outgoingLight+=RL(10)*(1.-.8*bkScuff)*cc.rgb*(cc.a*12.)*(.012+.30*pow(1.-clamp(dot(normal,vd),0.,1.),5.));}
           #include <opaque_fragment>`);
        shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',
          'float roughnessFactor=roughness*texture2D(roughnessMap,vRoughnessMapUv).a;')
      }
    }
    material.customProgramCacheKey=()=>material===metal?'bbb3_area_key_7'+(id>5)+(window.realLevel??14):(distant?'bbb2_horizon_4'+(id>5):'bbb2_air_2')+(window.realLevel??14) 
  }
  const floorMat=keep(new T.ShaderMaterial({
    uniforms:{...floorLight,...horizonUniforms},defines:{ARENA:id,...window.realDefs()},toneMapped:false,
    vertexShader:`
      attribute float openSky; varying float skyAccess;
      varying vec3 atWorld;
      varying vec3 faceUp;
      varying vec2 tile;
      uniform float spin;
      void main(){
        skyAccess=openSky; atWorld=position;
        faceUp=normalize(normal);
        float cs=cos(spin),sn=sin(spin);vec2 tq=uv-.5;
        tile=vec2(cs*tq.x-sn*tq.y,sn*tq.x+cs*tq.y)+.5;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying float skyAccess;
      #include <packing>
      ${dam||id===8||id===10||id===11?waterLight:''}
      uniform sampler2D skyPlate;
      uniform float skyY;
      uniform vec3 skyGain;
      // Intersect the reflected ray with the actual panoramic drum. This
      // supplies distant scenery behind the two local planar reflections.
      vec3 reflectedSky(vec3 o,vec3 d,float rough){
        float a=max(.00001,dot(d.xz,d.xz)),b=dot(o.xz,d.xz);
        float c=dot(o.xz,o.xz)-7056.;
        vec3 hit=o+d*((sqrt(max(0.,b*b-a*c))-b)/a);
        vec2 coord=vec2(atan(-hit.x,hit.z)*${id>5?'.477464829':'.636619772'}+.5,(hit.y-skyY)/149.+.5);
        vec3 farColor=texture2D(skyPlate,coord,.27+7.2*rough*rough).rgb*skyGain;
        return farColor*(1.-smoothstep(.36,.5,abs(coord.y-.5)));
      }
      uniform sampler2D reflection;
      uniform vec2 screen;
      uniform float reflectionGain;
      uniform mat4 sunProj;
      uniform sampler2D depthMap;
      uniform float shadows;
      uniform vec2 sunMapSize;
      uniform float sunAngle;
      ${window.brickSun}
      float keyVisibility(vec3 p){
        vec3 coord=(sunProj*vec4(p,1.)).xyz;
        coord.z-=.00034;
        return shadows<.5||RL(6)<.5?1.:bbbSun(depthMap,coord,sunMapSize,sunAngle);
      }
      uniform sampler2D skin,steel,press;
      uniform sampler2D neonMap;
      uniform vec3 led,trim,impact,ripple;
      uniform float clock,furnace;
      varying vec3 atWorld;
      varying vec3 faceUp;
      varying vec2 tile;
      float band(float x,float w){return 1.-smoothstep(.17*w,w,abs(x));}
      void main(){
        vec3 n=normalize(faceUp);
        vec3 viewDir=normalize(cameraPosition-atWorld);
        vec2 p=atWorld.xz;
        float r=length(p);
        float y=atWorld.y;
        float edge=1.-smoothstep(10.56,11.32,r);
        float lift=smoothstep(.08,2.45,y);
        vec4 patina=texture2D(steel,p*vec2(.192,.175)).rbga;
        vec2 slopes=(patina.rg*255.-128.)*.00215;
        // Height is measured vertically on the live deck. Project both
        // gradients into its local tangent plane even while a jack moves.
        vec4 stamped=texture2D(press,vec2(tile.x,1.-tile.y));
        vec2 stamp=(stamped.rg*255.-128.)*.0105;
        slopes+=stamp*n.y;
        vec3 grainDir=vec3(slopes.x,0.,slopes.y);
        n=normalize(n+grainDir-n*dot(grainDir,n));
        // Directional softboxes and a warm reflected line on steep ramps.
        float key=dot(n,vec3(-13.5,21.,9.))*(.684/21.);
        float visibility=keyVisibility(atWorld);
        // Occlusion affects diffuse fill. Key, specular, luminous
        // paint response and reflections stay independent.
        float shade=(.43+.18*n.y)*stamped.a+.49*max(0.,key)+.14*lift;
        float slope=1.-n.y;
        float rimLight=.042+.958*pow(1.-clamp(dot(viewDir,n),0.,1.),4.7);
        vec3 halfVec=normalize(viewDir+vec3(.33,.86,-.39));
        // Smooth wet lacquer and burnished areas have tighter highlights.
        float wear=clamp(patina.b,.21,.8);
        #if ARENA == 3
          wear=max(.17,wear*.67);
        #elif ARENA == 4
          wear=max(.22,wear*.84);
        #endif
        // Use the original stock value only for resin transmission.
        float baseWear=wear;
        wear=clamp(stamped.b+.22*(patina.b-.41),.08,.94);
        float polish=1.-smoothstep(.13,.83,wear);
        float spec=pow(max(0.,dot(n,halfVec)),mix(5.,173.,polish*polish))*(.28+2.25*polish*polish);

        vec3 ink=texture2D(skin,tile).rgb*shade*skyAccess;
        ink*=1.+(patina.a-.502)*.155;
        ink+=vec3(.62,.77,.99)*(.07*rimLight+.057*spec);
        ink+=trim*(.021+.059*lift)*slope;
        // Preserve the studio fill, and add reflections, floor signage,
        // hazard warnings and luminous inlays after testing the key light.
        ink*=mix(.315,1.,visibility);
        vec3 mirrored=reflect(-viewDir,n);
        float sheen=(.045+.23*rimLight)*(.065+1.21*polish*polish)*smoothstep(.01,.18,mirrored.y);
        #if ARENA == 3
          sheen*=1.48;
        #endif
        ink+=sheen*reflectedSky(atWorld,mirrored,wear);
        if(reflectionGain>.001){
          vec2 u=gl_FragCoord.xy/screen;
          vec2 delta=(.45+12.*wear*wear)/screen;
          u+=slopes*vec2(.009,.023);
          vec4 glaze=texture2D(reflection,u)*.34;
          glaze+=.165*(texture2D(reflection,u+delta)+texture2D(reflection,u-delta)
                      +texture2D(reflection,u+delta*vec2(-1.,1.))+texture2D(reflection,u+delta*vec2(-1.,1.)));
          float reflectivity=${dam||id===8?'1.55*':id===10||id===11?'1.25*':''}reflectionGain*(.39+.61*rimLight)*(.13+1.36*polish*polish)*smoothstep(.32,.88,n.y);
          ink=ink*(1.-reflectivity*glaze.a)+glaze.rgb*reflectivity;
        }
        {
          vec2 c=vec2(1.24,.62);float row=floor(p.y/c.y);vec2 u=vec2(p.x+mod(row,2.)*.62,p.y),e=fract(u/c)*c,d=min(e,c-e);
          float aa=max(.008,.8*(fwidth(p.x)+fwidth(p.y))),fade=1.-smoothstep(.12,.34,aa),seam=(1.-smoothstep(.012,.02+aa,min(d.x,d.y)))*fade;
          vec2 id2=floor(u/c);float tone=fract(sin(dot(id2,vec2(12.99,78.23)))*43758.5);
          float walk=smoothstep(8.9,9.1,r)*(1.-smoothstep(12.5,12.7,r))*step(.8,n.y);
          ink*=(.90+.18*tone)*(1.-.36*seam);ink+=ink*.35*smoothstep(c.y-.1,c.y-.03,e.y)*(1.-seam)*fade;
          vec2 s=fract(p/.62)-.5;float l=length(s),disc=1.-smoothstep(.28,.3+aa,l),sh=(1.-smoothstep(.3,.46,length(s-vec2(.08,-.07))))*(1.-disc);
          ink*=1.-.5*sh*walk*fade;ink+=(ink*.55+.018)*walk*fade*(disc*.35+disc*smoothstep(.18,.27,l)*max(0.,dot(s,vec2(-.8,.6))*3.4));
        }
        ${id===8||id===10||id===11?'ink+=vec3(.10,.50,.46)*caustic(p*.8,clock)*(.10+.34*smoothstep(4.5,12.,r))*(.5+.5*n.y);':''}
        float pulse=0.;
        float activeAge=1.-smoothstep(.15,1.02,impact.z);
        float focus=0.;
        #if ARENA == 0
          float rail=band(abs(p.y)-2.7,.135);
          float sprint=pow(.5+.5*cos(1.35*abs(p.x)-6.7*clock),5.);
          pulse=rail*(.08+.42*sprint);
          focus=rail+band(p.y,3.13)*.045;
        #elif ARENA == 1
          vec2 q=abs(p);
          float jack=length(vec2(max(q.x,q.y)-5.7,min(q.x,q.y)));
          float oil=band(jack-3.26,.16);
          pulse=oil*(.09+lift*.6)+band(jack-2.87,.13)*lift*.29;
          float side=length(p-impact.xy);
          float opposite=length(p+impact.xy);
          focus=band(side-2.97,.41)+band(opposite-3.22,.31)*(1.+.44*sin(clock*18.));
          ink+=trim*.13*band(jack-3.6,.79)*slope;
          // Intersect the reflected sightline with the ring of vents.
          // The normal map breaks the highlight over the moving jacks.
          float lateral=max(.001,length(mirrored.xz));
          vec2 ray=mirrored.xz/lateral;
          float along=dot(p,ray),run=sqrt(along*along+676.-dot(p,p))-along;
          vec2 vent=p+run*ray;
          float lane=atan(vent.x,-vent.y)*1.909859;
          float rise=y+run*mirrored.y/lateral;
          float fringe=band(fract(lane)-.5,.114+.21*wear);
          float gleam=fringe*(1.-smoothstep(1.,8.,rise))*smoothstep(-2.,-.42,rise);
          ink+=vec3(.54,.117,.007)*gleam*(.12+.57*rimLight)*furnace*(.17+1.34*polish*polish);

        #elif ARENA == 2
          float wheel=band(r-9.01,.13)+band(r-3.94,.12);
          vec2 axis=vec2(cos(clock*1.28),sin(clock*1.28));
          float spark=dot(axis,p)/max(.1,r);
          pulse=wheel*(.13+.62*pow(abs(spark),17.));
          focus=wheel*(.3+.75*max(0.,dot(impact.xy,p)/max(1.,7.35*r)));
          ink+=trim*(.035+.036*rimLight)*(1.-lift);
        #elif ARENA > 5
          vec3 neon=texture2D(neonMap,tile).rgb;
          float spoke=atan(p.y,p.x);
          float sweep=pow(.5+.5*cos(r*1.25-clock*3.4+1.6*sin(spoke*3.+clock*.7)),4.);
          ink+=neon*(.34+1.15*sweep+1.7*activeAge*activeAge)*edge;
          float hitRing=band(length(p-impact.xy)-2.3-3.*impact.z,.42);
          focus=hitRing*1.2;
          ink+=led*.05*lift+trim*.10*slope;
          #if ARENA == 8 || ARENA == 10
            sheen*=1.3;
          #endif
        #else
          float seam=abs(mod(p.x+2.4,4.8)-2.4);
          float target=abs(p.x-impact.x);
          focus=band(target-2.4,.32)+.06*(1.-smoothstep(2.03,2.32,target));
          #if ARENA == 3
            float film=.13+.73*smoothstep(1.45,2.25,seam)+.65*max(0.,1.-y);
            float lightNet=caustic(p+vec2(.24*y,-.16*y),clock);
            ink+=vec3(.13,.59,.54)*lightNet*film*(.49+.68*activeAge*focus);
            float foam=.5+.5*sin(4.*p.y+clock*4.6+sin(p.y*1.4-clock*3.3));
            pulse=band(seam-2.4,.23)*(.1+.75*foam*lift);
            ink+=led*band(seam-2.11,.18)*.077*lift;
          #else
            float running=.5+.5*cos(3.2*p.y+clock*14.);
            pulse=band(seam-2.27,.095)*(.036+.18*pow(running,6.));
            ink*=.76+.31*smoothstep(.1,1.4,y);
          #endif
        #endif
        // Backlit translucent inlays. Estimate the material thickness at
        // the glowing lip and scatter transmitted light into the milky rim.
        float resin=clamp(1.75*pulse+focus*.57*activeAge,0.,1.)*edge;
        float thickness=.14+.54*patina.a+.19*baseWear;
        float wrap=clamp((key+.48)/1.48,0.,1.);
        vec3 thinScatter=exp(-vec3(2.8,1.93,1.32)*thickness);
        vec3 diffusion=mix(led,trim,.25)*thinScatter*(.12+.27*(1.-wrap));
        ink+=resin*diffusion+edge*(led*pulse+(.26*led+.34*trim)*focus*activeAge);
        // Match the actual wave speed and centre. The destination can be
        // a plate axis even when the point of impact was off-center.
        float ring=band(length(p-ripple.xy)-13.*ripple.z,.53);
        ink+=(.18*led+.05)*ring*(1.-smoothstep(.04,.76,ripple.z));
        gl_FragColor=vec4(ink,1.);
        #include <colorspace_fragment>
      }`
  }));
  // One low-resolution reflection buffer. A separate tangent plane for
  // each fighter keeps the glass image attached to its own lift or terrace.
  const reflectionScene=new T.Scene(),copies=[];
  const reflectionBuffer=keep(new T.WebGLRenderTarget(2,2,{depthBuffer:true,stencilBuffer:false}));
  const reflectionMaterial=keep(new T.ShaderMaterial({
    vertexShader:`
      attribute float lamp;
      attribute vec3 color;
      varying vec3 reflected;
      void main(){
        vec3 normalW=normalize(mat3(modelMatrix)*normal);
        float light=.49+.56*max(0.,dot(normalW,vec3(-.54,-.73,.42)));
        reflected=color*(light+1.4*lamp);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 reflected;
      void main(){gl_FragColor=vec4(reflected,1.);}
    `
  }));
  const reflectionMatrix=new T.Matrix4(),axisN=new T.Vector3();
  function reflect(renderer,camera,models,actors,terrain,quality=1){
    floorLight.reflectionGain.value=0;
    if(!models.some(m=>m.root.visible))return;
    const res=floorLight.screen.value;renderer.getDrawingBufferSize(res);
    const scale=min(.47,Math.sqrt((quality<.85?67000:158000)/(res.x*res.y)));
    reflectionBuffer.setSize(max(2,Math.round(res.x*scale)),max(2,Math.round(res.y*scale)));
    let count=0;
    for(let i=0;i<models.length;i++){
      const m=models[i],b=actors[i];if(!m.root.visible)continue;
      const x=b.x,z=b.z,step=.55;
      axisN.set((terrain.height(x-step,z)-terrain.height(x+step,z))/(2*step),1,
        (terrain.height(x,z-step)-terrain.height(x,z+step))/(2*step)).normalize();
      const {x:a,y:c,z:d}=axisN,offset=2*(a*x+c*b.ground+d*z);
      reflectionMatrix.set(1-2*a*a,-2*a*c,-2*a*d,offset*a,
            -2*c*a,1-2*c*c,-2*c*d,offset*c,
            -2*d*a,-2*d*c,1-2*d*d,offset*d,0,0,0,1);
      m.root.updateMatrixWorld(true);
      m.root.traverseVisible(o=>{
        if(!o.isMesh||!o.geometry.attributes.lamp)return;
        let copy=copies[count++];
        if(!copy){
          copy=new T.Mesh(o.geometry,reflectionMaterial);copies.push(copy);
          copy.matrixAutoUpdate=false;reflectionScene.add(copy)
        }
        copy.visible=true;copy.geometry=o.geometry;
        copy.matrix.multiplyMatrices(reflectionMatrix,o.matrixWorld);
        copy.matrixWorldNeedsUpdate=true;
      });
    }
    for(let j=count;j<copies.length;j++)copies[j].visible=false;
    const originalTarget=renderer.getRenderTarget();
    try{
      renderer.setRenderTarget(reflectionBuffer);
      renderer.render(reflectionScene,camera);
    }finally{renderer.setRenderTarget(originalTarget)}
    floorLight.reflection.value=reflectionBuffer.texture;
    floorLight.reflectionGain.value=[.36,.29,.49,.81,.48,.46][id];
  }
  const livePlate=add(floorMesh,floorMat);livePlate.name='Reactive deck';
  livePlate.castShadow=true;livePlate.renderOrder=40;floorMat.shadowSide=T.DoubleSide;
  livePlate.onBeforeRender=()=>{
    floorLight.depthMap.value=shade.map?.texture||null;
    floorLight.shadows.value=shade.map?1:0;
  };
  function updateDeck(t,terrain){
    floorLight.clock.value=t;floorLight.spin.value=id===12?(terrain?.spin??terrain?.live?.spin??terrain?.dest?.spin??0):0;
    const mark=terrain?.lastHit,waves=terrain?.waves;
    const wave=waves?.[waves.length-1];
    floorLight.impact.value.set(mark?.x??0,mark?.z??0,mark?.age??10);
    floorLight.ripple.value.set(wave?.x??0,wave?.z??0,wave?.t??10);
    let changed=false;
    for(let i=0;i<xyz.length;i+=3){
      const y=terrain?Math.fround(terrain.height(xyz[i],xyz[i+2])):0;
      if(y!==xyz[i+1]){xyz[i+1]=y;changed=true}
    }
    if(!changed)return;
    for(let i=0;i<nrm.length;i+=3)nrm[i]=nrm[i+2]=0;
    for(let k=0;k<idx.length;k+=3){
      const a=idx[k]*3,b=idx[k+1]*3,c=idx[k+2]*3;
      const dyB=xyz[b+1]-xyz[a+1],dyC=xyz[c+1]-xyz[a+1];
      const nx=dyB*(xyz[c+2]-xyz[a+2])-(xyz[b+2]-xyz[a+2])*dyC;
      const nz=(xyz[b]-xyz[a])*dyC-dyB*(xyz[c]-xyz[a]);
      nrm[a]+=nx;nrm[b]+=nx;nrm[c]+=nx;
      nrm[a+2]+=nz;nrm[b+2]+=nz;nrm[c+2]+=nz
    }
    for(let i=0;i<pointsN;i++){
      nrm[3*i]*=invArea[i];nrm[3*i+2]*=invArea[i]
    }
    ambient();
    verts.needsUpdate=true;normals.needsUpdate=true
  }
  // Batch repeated steel sections, studs and lamps by profile and material.
  const metal=keep(new T.MeshStandardMaterial({metalness:.39,roughness:.43,flatShading:true}));
  const normalBytes=floorLight.steel.value.image.data.slice();
  // Spare alpha on the linear rolled normal tile stores steelwork
  // roughness. Sliding contact near the lip, brushed centers and seams.
  const stock=([.53,.49,.38,.32,.62,.47][id]??.36);
  for(let i=0;i<normalBytes.length;i+=4){
    const x=(i>>2)&255,y=i>>10,edge=min(x,255-x,y,255-y);
    const path=edge<=2?.26:edge<=11?-.22:0;
    const rough=stock+path+(normalBytes[i+2]-110)*.0028+(normalBytes[i+3]-128)*.0015;
    normalBytes[i+2]=255;normalBytes[i+3]=min(237,max(32,Math.round(255*rough)))
  }
  const rolled=keep(new T.DataTexture(normalBytes,256,256));
  rolled.wrapS=rolled.wrapT=T.RepeatWrapping;rolled.generateMipmaps=true;
  rolled.magFilter=T.LinearFilter;rolled.minFilter=T.LinearMipmapLinearFilter;rolled.needsUpdate=true;
  metal.normalMap=rolled;metal.normalScale.set(.28,.28);
  // Preserve the deck's original normal channels, stock and tint.
  const polish=floorLight.steel.value, packed=polish.image.data;
  for(let i=1;i<packed.length;i+=4){const gy=packed[i];packed[i]=packed[i+1];packed[i+1]=gy}
  metal.roughness=1;metal.roughnessMap=rolled;
  floorLight.press.value=keep(deckNormals(id,!renderer?.capabilities?.isWebGL2));
  const lit=basic({}),forms=[geom('BoxGeometry'),geom('CylinderGeometry',1,1,1,12),geom('ConeGeometry',1,1,7)];
  // Profile LOD uses the largest projected radius in each assembly.
  // Keep unit bounds, instance transforms, collision and material unchanged.
  const simple=[null,geom('CylinderGeometry',1,1,1,7),geom('ConeGeometry',1,1,5)];
  const lodParts=[],lodCenter=new T.Vector3();
  function setDetail(camera){
    for(const it of lodParts){
      const {mesh,form,radius,origin}=it;
      let d=eye.distanceTo(lodCenter.copy(origin).applyMatrix4(mesh.matrixWorld));
      if(it.reach>5){
        localEye.copy(eye).applyMatrix4(inverseParent.copy(mesh.matrixWorld).invert());
        let nearest=Infinity;
        for(const p of it.centers)nearest=min(nearest,p.distanceToSquared(localEye));
        d=Math.sqrt(nearest)
      }
      const ratio=d>0?radius*camera.projectionMatrix.elements[5]/d:Infinity;
      if(!camera.isPerspectiveCamera||camera.isArrayCamera||mesh.castShadow||ratio>.107)it.low=false;
      else if(ratio<.082)it.low=true;
      mesh.geometry=it.low?simple[form]:forms[form]
    }
  }
  const batches=new Map(),dummy=new T.Object3D(),col=new T.Color();
  function part(form,x,y,z,w,h,d,hex,ry=0,rz=0,glow=false,parent=anchor,rx=0){
    const key=parent.id*8+form*2+(glow?1:0);
    if(!batches.has(key))batches.set(key,{parent,form,glow,rows:[]});
    dummy.position.set(x,y,z);dummy.scale.set(w,h,d);
    dummy.rotation.set(rx,ry,rz,'YXZ');dummy.updateMatrix();
    batches.get(key).rows.push([dummy.matrix.clone(),hex])
  }
  const bar=(...args)=>part(0,...args),can=(...args)=>part(1,...args);
  // A single InstancedMesh can wrap the whole stadium. Its sphere always
  // intersects the camera even when most of the scenery is behind the lens.
  // Keep one draw per material/profile, with conservative local boxes around
  // consecutive parts. Local boxes travel with the train and chase lights.
  // Additional 3D scenery sits in front of the continuous panorama.
  // Never cap the panorama, moving deck, fighters, VFX, or shadow pass.
  const cullBatches=[];
  const localEye=new T.Vector3(),inverseParent=new T.Matrix4();
  function withinRange(b){
    const x=max(b.min.x-localEye.x,0,localEye.x-b.max.x);
    const y=max(b.min.y-localEye.y,0,localEye.y-b.max.y);
    const z=max(b.min.z-localEye.z,0,localEye.z-b.max.z);
    return x*x+y*y+z*z<=sceneryLimit*sceneryLimit
  }
  function indexScenery(mesh,minCount=12){
    if(mesh.count<minCount)return;
    mesh.computeBoundingBox();
    const bounds=mesh.boundingBox;
    if(bounds.max.x-bounds.min.x<25||bounds.max.z-bounds.min.z<25)return;
    // Keep the broad-phase sphere independent of the compacted draw count.
    mesh.boundingSphere=bounds.getBoundingSphere(new T.Sphere());
    const spans=[],matrix=new T.Matrix4(),box=new T.Box3(),first=new T.Vector3();
    const matrices=mesh.instanceMatrix,colors=mesh.instanceColor;
    const shape=mesh.geometry.boundingBox;
    for(let start=0;start<mesh.count;){
      const bounds=new T.Box3();
      let end=start;
      for(;end<mesh.count&&end<start+8;end++){
        mesh.getMatrixAt(end,matrix);
        const m=matrix.elements;
        if(end===start)first.set(m[12],m[13],m[14]);
        else if((m[12]-first.x)**2+(m[13]-first.y)**2+(m[14]-first.z)**2>64)break;
        bounds.union(box.copy(shape).applyMatrix4(matrix))
      }
      spans.push({bounds:bounds.expandByScalar(.08),show:true,count:end-start,
        transforms:matrices.array.slice(start*16,end*16),
        colors:colors.array.slice(start*3,end*3)});
      start=end
    }
    matrices.setUsage(T.DynamicDrawUsage);colors.setUsage(T.DynamicDrawUsage);
    cullBatches.push({mesh,spans})
  }
  const projectionView=new T.Matrix4(),clip=new T.Matrix4(),frustum=new T.Frustum();
  // The moving surface never dips below y=0. A box strictly below it is
  // hidden when every sightline enters the inscribed disk before the box.
  // Its eight projected corners enclose all projections by convexity.
  const eye=new T.Vector3();
  function underPlate(box){
    if(box.max.y>=-.01)return false;
    for(let k=0;k<8;k++){
      const f=eye.y/(eye.y-(k&4?box.min.y:box.max.y));
      const x=eye.x*(1-f)+f*(k&1?box.min.x:box.max.x);
      const z=eye.z*(1-f)+f*(k&2?box.min.z:box.max.z);
      if(x*x+z*z>13*13)return false
    }
    return true
  }
  const before=scene.onBeforeRender;
  function cullScenery(renderer,world,camera,target){
    before.call(this,renderer,world,camera,target);
    if(!active)return;
    projectionView.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    eye.setFromMatrixPosition(camera.matrixWorld);
    setDetail(camera);
    const checkPlate=camera.isPerspectiveCamera&&eye.y>3.8+camera.near&&livePlate.visible&&floorMat.visible&&floorMat.depthWrite&&camera.layers.test(livePlate.layers);
    for(const {mesh,spans} of cullBatches){
      const staticPlate=checkPlate&&mesh.parent===perimeter&&perimeter.position.y===0;
      // Never remove a possible light-space caster for an eye-space test.
      // Stereo cameras also retain all parts. Reflections use a separate scene.
      const keepAll=mesh.castShadow||!mesh.frustumCulled||camera.isArrayCamera;
      if(!keepAll){
        frustum.setFromProjectionMatrix(clip.multiplyMatrices(projectionView,mesh.matrixWorld));
        // All venue parents are rigid transforms. Use the camera in local space.
        localEye.copy(eye).applyMatrix4(inverseParent.copy(mesh.matrixWorld).invert())
      }
      let changed=false;
      for(const span of spans){
        // Citadel has an unrestricted fight-camera volume. Foreground outer
        // architecture is a cutaway, not a solid wall between lens and bots.
        // At every orbit angle only back/side architecture can appear.
        const bx=(span.bounds.min.x+span.bounds.max.x)*.5,bz=(span.bounds.min.z+span.bounds.max.z)*.5;
        const br=Math.hypot(bx,bz),er=Math.hypot(localEye.x,localEye.z);
        const front=citadel&&br>25&&er>.01&&bx*localEye.x+bz*localEye.z>br*er*.30;
        const show=keepAll||(!front&&frustum.intersectsBox(span.bounds)&&withinRange(span.bounds)&&!(staticPlate&&underPlate(span.bounds)));
        if(show!==span.show){span.show=show;changed=true}
      }
      if(!changed)continue;
      const matrices=mesh.instanceMatrix,colors=mesh.instanceColor;
      let count=0;
      for(const span of spans)if(span.show){
        matrices.array.set(span.transforms,count*16);
        colors.array.set(span.colors,count*3);
        count+=span.count
      }
      mesh.count=count;
      if(!count)continue;
      matrices.clearUpdateRanges();matrices.addUpdateRange(0,count*16);matrices.needsUpdate=true;
      colors.clearUpdateRanges();colors.addUpdateRange(0,count*3);colors.needsUpdate=true
    }
  }
  // Nine positions per rigid part, each with 48 stratified rays across
  // a finite source at (-13.5,21,9). Oriented boxes and round pistons
  // are tested in the casting part's coordinate system. Only rigid peers
  // bake together, to avoid frozen shadows underneath animated mechanisms.
  const shadowsByZone=[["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"],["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OP7/Bzj+/wc4/v8HOP7/Bzj+nwfHY/wGx3EcB8dxHAfHcRwHx3EcB8dxnwcAAAAAwG//BwAAAAB4jv8GOI7jBziO4wc4juMHOI7jBzj+9wfHc/8Hx/H/B8fx/wfH8f8Hx/H/B8fx9wcAANwA0P//BwAAAAD4D3ACOI7jBziO4wc4juMHOI7jBziO4wf//3cHx/H/B8fx/wfH8f8Hx/H/B8eB4weQiP4F/d//BwAAAADIDxwAOI4gBziOIAc4jiAHOI4gB/gPAAf/bx8H/9+2B//ftgf/XzEH/48gB/8PAAfYD/wCOA7gBzgO4Ac4DuAHOA7gB7kP4Af/D/wH/w/gB78P4Ad5DuAH/w/gB/8P4Af7DwAHAAAAAAAAAADKD/wB7A/8B+wP/AfsD/wH/w/8B////wfKD/wB7A/8B+wP/AfsD/wH/w/8B////wf/DwAHAAAAAAAAAAD/D/wC/w8cB+8JHAfPAxwH/w8cB/8PHAfDD/wCxwEcB8cBHAfHARwHxwEcB98PHAfnDwAHAAAAAAAAAAD///8H////B+9tngf3bd8H////B////wfAH/wAx/E8B8dxXQfHYRwHx2EcB////wcAAAAHAAAAANsGAADA//8HwPH/B8BxHQfAcX0HwPH/B8n//wfAP/wHwHEcB8BxHAfAcRwHwHEcB8n//wcA8P0HAAAAAP//AwfAH/0AwF/+B8Bf/gfAX/4HwO/+B8D//wfAH/0AwF/+B8Bf/gfAX/4HwO/+B8D//wcA8P8HAAAAAP///wfAj/0CAI7jBwCO4wcAjuMHAI7jBwCu/wfA//8CAP7/BwCe4wcA/v8HAP7/BwD+/wcAwP8HAAAAAP//JwfAj/wAMJ7nBzCe6wcw/v8HOI7jB////wf///8H////BzTv+wd1//8H////B////wcAAAAHAAAAACQJAAD///8HAA4AAMAP/AAAAAAAwA/8AAAAAAD///8HOA4AANsv/QM4joECwA/8AAAAAAD///8Hud//B8AP/AAAAAAA2y/9AAAAAAD///8HuU75AsAP/AAAAAAA06/8AQAAAAA=","AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADXj6AB/8//B//P/wf/z/8H/8//B//P/wf///4HzwMAAP///wc/8AMHF3AABwAOAABH/uMFB/7jANKfAAH///8H////B////wf///8H////B/+v/AcAAAAAOfADAA/wAwDSf/wHf/7jB///4wcDcAAA+g8QAf9//gf/f/4H/3/+B/9//gf/f/4H/8//Bz6P4wc/8AMC////B/+f5wc/gAAAP9ADBfzhHwD+7/8H////B////wf///8H////B////wf///8H/+/7B////wf///8HOPADB0ABHAD+//8HOPzjB0Gh/wHn//8H5///B+f//wfn//8H5///B/3//wcAgOMAP/ADA////wc6oR8E46EdAAiA4wA4gAMACSD9Af///wf///8H////B////wf///8H0f//BwAAAAA/kAMAP/AAADvgAAAZEAEB/PH9Bt/x/QcAeP0B/P//B/z//wf8//8H/P//B/z//wfn//8HAHAcAP///wc/8AMCyf//BwkAAADP8V8HAPADAu7//wf///8H////B////wf///8H////B////wf3/f8H////B////wcAAAAAP7ADBf/f/wf//R8H","wA/8BwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=","////BzgOAAA=","wA/8AgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=","/0/+B/8PAAA=","wA/8BwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=","////B8cBAAA=","wA/8BAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=","7//+BwAAAAA=","wA/8BwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=","////BwBwHAA=","wA/8AgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=","5P//BwDw/wA=","wA/8BwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=","////BwCA4wA=","wA/8BAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=","/d//BwAAAAA=","wA/8BAAAAADAD/wEAAAAAMAP/AQAAAAAwA/8BAAAAADAD/wEAAAAAMAP/AQAAAAAwA/8BAAAAADAD/wEAAAAAMAP/AQAAAAAwA/8BAAAAADAD/wEAAAAAMAP/AQAAAAA"],["3w8AAf8PAAA3AAAHACABAM8PAADHAQAAxw8AAAAOAADHDwAA/w8AAAECBAcA8AMAxw8AAMYBAADGDwAAGA4AAMMPAAD/DwAAAAAQBwDQAgDADwAAwwEAAMAPAAAYDgAA2A8AAP8PAABAAIAHANACAPAPAADDAQAA+A8AADAOAAD4DwAA/w8AAEgAIAcA8AMA+A8AAMABAAD4DwAAOA4AAPsPAAH/DwAAPgAABwAgAQD+DwAEwAEAAL8PAQc4DgAA/w8DB/8PAAAJQAMBAAAAAD2QAwfAAQAAOd4DBzgOAAD//08H/w8AADqAAQAAAAAAAPDbB8ABAAA47v8EOA4AAP///wf/DwABAKABABIAAAAAkP8AwAEAADiO/wA4DgAA////B/8PAAcAEAQAPwAAAMeB/wDAAQAAOI7/ADgOAAD///8H/w8ABx/wAQEtAAAAx0H8AMcBAAA4Dv4AOA4AAP///wf/DwAHAAAhAS0AAADHcfwAxwEAADh+/AAIDgAA////B/8PAAcAgCAAPwAAAMdx/ADHAQAAAHD8AAAOAAD///8H/w8AAQdwAQASAAAAx3H/BMcBAAAA8NsHAA4AAP//awf/DwAAOgAAAAAAAADP8QIHxwEAAC/wAAcADgAA/28AB/8PAAAJYAIBAAAAAP8tAAfHAQAA9w8ABAAOAAAFAAEAA6AAAAIAAAABAAAAIILDA2z0+wWFcBwAAAAAADiK4wB/+/8HR3EcAQAAAAAAAAAAvMjvBwdxHAcAAAAAAAAAACCEwwZc8tsFADAMAAgAAAAQgCEAIDAFACggAAAwAAAAOAAAADgAAAA4AAEAOAACADgAAwAogAMAEIADAACAAwAAgAMAAAADAAAAAwAAgAIAAIABAAAAAQAAgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAAAAIAAAAEAAAABQAAAAYAAAAHAAAABwAAABcAAAA3AAAAZwAAAHUAAABzAAAAcQAAAHAAAABgAAAAYAAAD47/8Hx3GeAACQAAAAsEkAADBxBAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA+///BwHw/wAA8PsAAPD/AOT2/wcAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAMf//wcg8v8AAPDfAABguwCbBAAFAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADH+/8HOL7rAACQAAAA8P8AAOD7AgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAx3EcBzm+7wAAsG0AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAMdxPAc4zvMAANC2AACgTAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADHf/wHOI7jAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA3//9BwiAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAPiP/wdEQAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB4j/cHx3EcAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOK7zB8/xvgAA0NoAANC2AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADjO7wfH8Z4AALBpAAAwKQAAgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIDgABAAAAAMcBAAA/XgAGAAAAAOexAQQH8AMACC4DAgAAAADHAQAAVk4AAwAAAACewQED2W8DAAAAAACCAAAAAfADAMAPEAAAAAAAAAAAAOMPHAAAAAAAP/ADAMAPHAAAAAAAEAQAABDwAwD4jxIAAAAAADgOAADdswIBAAAAADtOAgDIAQAAAAAAADgOAAA48AMA5NMDBhAEAAA93gICwIEAAAAAAAA4DgAAwAEMAAAAAAA8DwAAOJADAP8RHAUAAAAA/58kAsABHAAAAAAA/9/aBv8pHAUIAAAA////BzqAAwDAABwAAAAAAP///wcJABwAAAAAAP///wcAAFwAABAAAP///wc/gAMAAAA8AAAAAAD///8HAABcAAAAAAD///8HAAD8AAAAAAD///8HP4AAAAAA/AAAAAAA////BwAA/AAAAAAA////BwAA/AAAAAAA////Bz8gAAAAAOQAAAAAAP///wdBcPwAQXAcAP///wcFcOIAAAAhAP///wc/cAAAANDgAAAAAAD/76MHAADgAAAAAAD/3/cHAG75AABgWQD///8HD3AAAAkO4AAAAAAA/w8AAgCu4AAAAAAA/w8AADcOgAEAAAAA3wcAAAdwAQACDiAAAAAAAMcBAAAHcAAAB1AAAAc2AADHAQAABwAAAAUAAAADAAAAAQAAAEUBAAAAAAAAAAAAAAAAAAAAAAAASQAAABgAAAAoAAAAOAAAADgEAAA7AQEGOIACADiAAwA4gAMAvIgDADyBAwU4gAMAOIADADiAIwA4sKsAOOAbADiYYwJ+37MH/98XB8+BAwAAgAMAAIADAACAAwAAgAMAAIADAACAAgAAgOMAAJAEAAAAAAAAAAAAcgQAAFSUIAB9X4cH5/dRB4JwBAAIcAAAAHAAAABwwwAAcBwAAXAAACN2AAAXcwABR3AAAAfwogAHcFYAB3AIAAdwAAAHcAAAB3IAB+96AABHcQAAAAADBz9/WgeC0DQBLv4DAAiCQADkr5wGx3EcBzSwAwERDwAHAAAAAMIP1ACmWfcD9/+eBtd1XQYACXAA9C8CBAAAAADADxQA//88BeSpCQPDMAwAPcADA/1BAgYAAAAA68/yATie4wb/8UcGAIAAAD7gAQLaIScEAAAAANC/9gA4juMA2TEWAAMxDAAK8AME2xEcBQAAAADJ9f8HAAABAMgB/AAIoucHCMAHAD/gHgEAAAAAGpAcAAAAAAA59v8AIIjjAC5gAwEJgB8AAAAAABKgHQAAAAAANdB+AQAAAAC2YAMBNkD+AAAwDAAAAPwAAAAAADVQ/wQAAAAAEgAAAHZE+gEJousGp3DzBUEgCAB20OYDQQAAAA/wAgAKEOAAAAAAAMAp/ADH8TwHfkvuAZ7Hsgcm0AMBCg7gAAAAAAAiHuAAGAhhAL///wLfZZ4HL6AIBBpuowAAAAAAP/7KBwAAAAAlruYA+57rB8AP/AAAAAAAwA/8AAAAAADAD/wAAAAAAMAP/AAAAAAA////AAAAAAD///8AAAAAAMC//QAAAAAAwA/8AAAAAAD1X/8FAAAAAMlP/gAAAAAA////AAAAAAD///8AAAAAAA==","AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=","AAAAAMj/AwAwAAAAOAAAADgAAAA4AAAA+P8DADgAAAA5AgAAOQ4AAXoOAAI/8AMAeA4AATgOAAA4DgAARw4AAD/wAwA4DgAAAA4AAAAMAACAAAAGP/ADAMABAADAAQAAxwEAAPwBAAA/8AMAxwEAAMcDAAHHAwAB1wEAAj/wAwBPAQABBwAAAAcAAAAHAAAAx/8DAAcAAAAHAAAAAwAAAA==","P7D8BzQAAAA=","IIADAD+A/wAwgAMAOKADATjwAwc4+MMHP/D/ADj68wc4vP8HOIr/Bzj69wY/8AMAEPb7AwCC4wAAAOAAAHD8Bz/wAwMAAGMAABAcAADwPABAgP8BP/ADAMAgHAAHcZ0FR/H/B4fx/wc/8AMAR/HfB0fxHwcH8AMHB3ACAj/w/QAHcAAABHAAAAFwAAAAUAAAP3D8AAAAAAAAAAIAAIADAA==","wA/gAP/0/wc=","B3AAAL90/AADcAAAAFAAAAAAAAAAAAIA/wb/ABCAAwAwgAMAOIADADigAwE/oP8AOPADBzj8wwc4/vMHOP7/Bz/wZwA4/v8HON77Bgic4gAA+PwAP/AjAADU8wIAIOIAAGAtAACA/wc/8EcGQCAcAADxXQCA8f8Gx/GfBT/wBwDH8fwHx/H+B8fx3wfH8R8HP/D/AAfwAwcHcAICB3AAAA==","wA8cAX/3+wc=","AAAABwAAAAAAAAAHAAAAAAAAAAcAAAAAAEAABwAAAAAAAAAHAAAAAAAAAAcAAAAACAABBwAAAAA=","AAAABwAAAAAAAAAHAAAAAAMAAAcAAAAAAEAABwAAAAAAAAAHAAAAAAAAAAcAAAAAAIABBwAAAAA="],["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////B////wf///8H////BwAAAAD/f/4H53l+B993XQfn+RwHx/H/BwAAAAAV0CUA+G//BwCAAgD/n/8HOI7jBziO4wc4juMHOP7/BwAAAAD///8H////B////wf///8H////BwAAAAAKIPwA+P//BwCA4wD7z+oBvt/3Bz2P4wc4juMHOI7jBwAAAAD//+sH////B////wf///8H/+/3BwAAAAALqf0E////BxCE4wDRD2AAOI4gBziOIAc4jiAHOI4gBwAAAAD/72IE/z9NB/+PIAf/jyAH/48gBwAAAADdD/wD/4/gB/+P4Af/j+AH////B////wfID/wAOw/gB/8P4Af/D+AH////B////wTgD/wAeA7gB/4P4Af/D+AH////B////wLYD/wCOA5gB70PYAf/D2AH////B////wDID/wEOA4AB3sPAAf/DwAH////B////wDCD/wDug4AB3sPAAf/DwAH////B/d//wDRD/wD7wkAB+cLAAf/DwAH/f7/B8///ADJD/wE9wsAB/cNAAf/DwAH////B99//ADCD/wD9wMIB+cNCAf/DwgH////B8d//AHED/wA9wcYB/cPGAf/DxgH////B8Z//APCD/wE/w0cB/8PHAf/DxwH////B8z//wbZD/wC/w8cB/8PHAf/DxwH////B9IP/Af+D/wG/08cB/9PHAf/TxwH////B/a//Qf/n/wH//88B///PAf//50H////B////wf2b/8H933fB/9/3wf///8H////B////wfJ//8Hz/X/B9f3/wf3/f8H////B////wfs//8H7/v/B+/7/wff9/8H////B////wf///8H////B////wf///8H////B////wf/r/wG////B////wf///8H////B+7P/QTAH/wAwfG/B8Hx/wfA8f8H////B8Mv/AHRz/wAwHF/B8Dx/gfA8f8H////B8Zf/AX///8H////B////wf///8H////B////wf///8H///fB/9//wf///8H////B////wDAH/0DAfBeBwDwvQcA8P8H////B8///AAjr/wDCMDzBwDA9wcA8P8Huv7/B+///gT///8H////B////wf///8H////B////wf///8H////B////wf3/f8H////B////wDAH/4AAIzjBwD8/wcA/P8H////B////wHar/0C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","P5D6BhcAAAA=","OAAAAPj/AwA4AAAAOQABAf//AwA8DAEEPw8BBD/wAwA4jgIAxw8AAD/wAwA4DgAAAAIAB3/yAwfHAQAA+A8AAj/wAwDHAQAA/zUAAj/wAwDXKQAEJyAAA///AwAHEAAABwAAAMf/AwAHAAAAAAAAAML/AwAIAAAA","P4AfADwAAAA=","AIADAD+A/wAQgAMAGLADAj/w/wAg4OcGIPD7Bj/wAwAooOcAAHD9AD/wAwAAgOMAAAAABz/wAwQAcBwAAJD/AT/wAwABcD0ABPCfBD/wAwAE8N4GBHADBT/w/wACcAAAAHAAAD9w/AAAcAAAAAAAAH8S/AAAgAEA","wA/kAL/+vwc=","ABAAAD9g/AAAAAAAAIADAD+A/wAAgAMAAIADAD/Q/wAAgCMAAMDjAD/wAwAAgOMAAHDkAD/wAwAAgOIAAADABj/wAwAAAAwAAAAcBT/wAwAAcBwAAPAfAD/wAwAAcBwAAHAQAD/wBwAAcAAAAHAAAD9w/AAAcAAA","wA8AAH///wc=","B3AAAN///gcGYAAAAAAAANtv/wcgAAIAOIADAPvf/wc4gAMAO8ADBL///we87u8HPO/7B//22wfrXvcH2972B//2twcd//oHbfn/B7/9/wfr2/8H29e+B//2twfc574H53nfB//22wfnd78HJ3ADB//9/wcHcAAA","yZiwBz/wIwI="],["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//+dB////wf///8H////B/Zv/wf3fd8H/3/fB////wf///8H////B////wfJ//8Hz/X/B9f3/wf3/f8H////B////wf///8HwP//B8fx/wfH8f8Hz/X/B////wft//8H////BsDv/wXF8f8HxfH/B8Xx/wf///8HyW//B////wP+3/4E/f//B/T7/wfa9/8H////B+RP/gX///8ByS/9AMHx/wfA8f8HwPH/B////wfDL/wB////AP9v/gH2/b8H2/f/B8Hx/wf///8H1m/9AP3//wHRu/4DEHWfB8jy/wfA8P8H////B9///QX///8G///+B/9/nwf/f/8HNf3/B////wf3f/4A/v//AOP//we+/98Hvv//B77//wf///8H////APC//wABv/wDAMDzBwDA9wcA8P8Huv7/B+///gTsv/8C1O/9BQyj6wfLwPsHQfD/B////wf///8G0Z//APUP/wTzjuMHadz/Bwj2/wf///8H////B9y//wDuL/8BZa3jB5P8/wcB/P8H////B////wf3//8D5l//BZ7//wdW//8HDP//B////wf///8HwI//AMkP/QAA/v8HAP7/BwD+/wf///8H////B8AP/wLAv/0EIP7/ByD+/wcg/v8H////B////wfAH/4GwH//Bzj+/wc4/v8HeP7/B////wf///8H2l//B8D//wc4/v8Huf7/B3z//wf///8H////B////wfsf/8Hff//B77//wf///8H////B////wf///8H/z/9B/+v6wf/v+8H/8/3B////wf///8H////B/8P/Af/j+IH/4/iB/+P5gf///8H////B//f/wcH8P8ABvD/ADX8/wCnef8ABeD+AABQ/gAAsP0AACT9AAIh/QAAkPwAAJD8AACQ/AAAIP0ABCH9AACw/QAAQP4AEFD/ADjs/wCv8f8EOPD/ADjw/wA48P8AOfD/BDjw/wQ48P8AOPD/ADjw/wA48P8AOND/ADjg/wA4gP8AIID/ABiA/wBCgP8AAID/AACA/wAAgP8AAID+ABgE/QBSgv8AEcT8ACSp/AdBAPwAAAD8AAAA/AAAAPwAACD8AABQ/AAAYPwAUXT8AAFw/wAAcPwAAXD8AARw/AAHcPwAB3D9AAfw/gAH8P8AB/D/AAfw/wAH8P8AB/D/ABf0/wSH8P8AAAAAAAAAAAAAAAAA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AACAADgAQwA/8AMAAHIqADjAIwA/8AMAZ4UhB0+EAAEH8AAAAAoAADiIAwA/8AMFIgwABQiMAgAHcAMABw4AACmOAwA/8AMAEK5nAACeAwAP8AMAeQ4ABiiOAwEH8AMAAA4AABCOAwA/8AMA","/w/8BwAAAADADwADwA8AAMcPAADHDwAAxw8AAAAO4QD/D/wHAAAAAMAPAADADwAAxwkAAMcJAADHCQAA/w/8BwAAAADADwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/w/9BwAAAADADwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/A//BwAAAADADwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/M//BwAAAADADwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA////BwAAAADADwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA53/+BwAAAADADwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/x/9BwAAAADADwAAwA8AAMAPAADADwAAwA8AAP///wf/z/8HAAAAANgPAADADwAA2g8IAdoPCAHaDwgB////BwAAAAD/j5EFv54ABL+eAAS/ngAEv54ABL+eAAS/ngAEv54ABL8eAQS+vgED9v//BwAAAAD/3/8H/98CB//fAgf/3wIH/98CB//fAgf/3wIH/98CB/9vAwf//wMH0f//BwAAAAD///8H//9LB///Swf//0sH//9LB///Swf//0sH//9LB///Swf//ycHwP//BwAAAAD///8H///bB///2wf//9sH///bB///2wf//9sH///bB///2wf//5sHwP//BwAAAAD///8H////B////wf///8H////B////wf///8H////B////wf///8HwH/8BwAAAAD///8H////B////wf///8H////B////wf///8H////B////wf///8HwO//BwAAAAD///8H////B////wf///8H////BziO4wDAr/8HAAAAAP///wf///8H////B////wf///8HwL//BwAAAAD///8H////B////wf///8H////B////wf///8H////B////wf///8HwP//BwAAAAD///8H////B////wf///8H////B////wf///8H////B////wf///8HwP//BwAAAAD///8H////B////wf///8H////B////wf///8H////B////wf///8HwP//BwAAAAD///8H////B////wf///8H////B////wf///8H////B////wf///8HwP//BwAAAAD///8H////B////wf///8H////B////wf///8H////B////wf///8HwP//BwAAAAD///8H///TB///2wf//9sH///bB///2wf//9sH///bB///2wf//9sH"]];
  // An accessibility probe at each end of each rigid section. Only
  // pieces with the same transform shield one another, so an assembly's
  // local shadows move with it. Distance and angular area bound the
  // contribution of nearby beams, caps, bearing collars and mounting feet.
  function assemblyAccess(){
    const groups=new Map();
    for(const {parent,form,glow,rows} of batches.values()){
      if(glow)continue;
      if(!groups.has(parent))groups.set(parent,[]);
      const pieces=groups.get(parent);
      for(const row of rows){
        const m=row[0].elements,r=form?1:.5;
        const extent=i=>(abs(m[i])+abs(m[i+8]))*r+abs(m[i+4])*.5;
        pieces.push({row,x:m[12],y:m[13],z:m[14],a:extent(0),b:extent(1),c:extent(2),flip:m[5]<0})
      }
    }
    for(const parts of groups.values())for(const p of parts){
      let up=0,down=0,side=0;
      const reach=min(1.92,.56+.61*min(p.a,p.c));
      for(const q of parts){
        if(p===q)continue;
        const dx=abs(p.x-q.x)-p.a-q.a;
        if(dx>reach)continue;
        const dz=abs(p.z-q.z)-p.c-q.c;
        if(dz>reach)continue;
        const dy=q.y-p.y,gap=abs(dy)-p.b-q.b;
        if(gap>reach)continue;
        const spread=max(.03,min(q.a,q.c)),footprint=min(1,q.a/p.a)*min(1,q.c/p.c);
        const horizontal=max(0,dx,dz);
        const contact=1-max(0,gap,horizontal)/reach;
        const weight=contact*contact*spread/(spread+.32+max(0,gap,horizontal));
        if(gap>=-min(.2,p.b,q.b)&&min(-dx,-dz)>0){
          if(dy>0)up+=weight*footprint;else down+=weight*footprint
        }else{
          side+=weight*min(1,q.b/p.b)*.38
        }
      }
      const pack=x=>Math.round(31*(1-1/(1+1.7*x)));
      p.row[2]=pack(p.flip?up:down);p.row[3]=pack(p.flip?down:up);p.row[4]=pack(side)
    }
  }
  function flush(){
    assemblyAccess();
    let staticIndex=0;
    for(const {parent,form,glow,rows} of batches.values()){
      const o=keep(new T.InstancedMesh(forms[form],glow?lit:metal,rows.length));
      const baked=!glow?atob(shadowsByZone[id]?.[staticIndex++]||''):'';
      const valid=baked.length===rows.length*4;
      rows.forEach(([mx,hex],i)=>{
        o.setMatrixAt(i,mx);col.set(hex);
        // Carry 9 shadow bits and 5 ambient bits in each instance lane.
        // Square root encoding retains accuracy in the darkest pigments.
        if(!glow){
          const j=i*4;
          const mask=valid?(baked.charCodeAt(j)|(baked.charCodeAt(j+1)<<8)|
                           (baked.charCodeAt(j+2)<<16)|(baked.charCodeAt(j+3)<<24)):0;
          col.r=Math.sqrt(col.r)+2*rows[i][2]+64*(mask&511);
          col.g=Math.sqrt(col.g)+2*rows[i][3]+64*((mask>>>9)&511);
          col.b=Math.sqrt(col.b)+2*rows[i][4]+64*(mask>>>18);
        }
        o.setColorAt(i,col)
      });
      parent.add(o);indexScenery(o);
      if(simple[form]){
        o.computeBoundingBox();
        if(!o.boundingSphere)o.boundingSphere=o.boundingBox.getBoundingSphere(new T.Sphere());
        const origin=o.boundingBox.getCenter(new T.Vector3());
        let radius=0,reach=0;
        for(const [mx] of rows){
          radius=max(radius,lodCenter.setFromMatrixColumn(mx,0).length(),lodCenter.setFromMatrixColumn(mx,2).length());
          reach=max(reach,lodCenter.setFromMatrixPosition(mx).distanceTo(origin))
        }
        lodParts.push({mesh:o,form,origin,radius,reach,centers:reach>5?rows.map(([m])=>new T.Vector3().setFromMatrixPosition(m)):null,low:false})
      }
    }
    batches.clear()
  }
  // angle=0 points away from the default camera. Local +x is tangent.
  function at(a,r,fn){
    const u=sin(a),v=cos(a);
    return (x,y,z,w,h,d,c,glow=false,roll=0,root=anchor,rx=0)=>
      fn((r+z)*u+x*v,y,-(r+z)*v+x*u,w,h,d,c,-a,roll,glow,root,rx)
  }
  function ring(r,y,h,d,n,c,glow=false,phase=0,segments=1,parent=anchor){
    const w=2*r*Math.tan(PI/n);
    for(let i=0;i<n;i++)at(TAU*(i+phase)/n,r,bar)(0,y,0,w*segments,h,d,c,glow,0,parent)
  }
  const black='#101625',steel='#68798e',iron='#293447',ivory='#d9e6ef',warm='#ffcc74';
  const strip=(r,y,h,c,glow=false,n=64)=>{
    const a=add(geom('CylinderGeometry',r,r,h,n,1,true),basic({color:c,side:T.DoubleSide}));
    a.position.y=y;return a
  };
  strip(13.18,-1.11,2.18,black);
  strip(13.2,-.26,.16,light);strip(13.2,-1.86,.17,light);
  for(let i=0;i<48;i++){
    const a=TAU*i/48,b=at(a,13.38,bar);
    b(0,-.38,0,1.73,1.16,.54,i%4===0?paint:iron);
    b(0,.215,0,1.66,.08,.43,steel);
    b(0,.255,0,1.29,.07,.24,i%4===0?rim:light,true);
    if(!(i%3)){
      const k=at(a,14,bar);
      k(0,-1.8,0,2.15,4.4,1.05,black);
      k(0,.32,0,2.04,.18,1.02,paint);
      for(const j of [-1,1]){
        at(a,14,can)(j*.72,.46,0,.17,.18,.17,paint);
        k(j*.71,.06,-.555,.24,.21,.03,ivory,true)
      }
      k(0,.06,-.56,.95,.22,.04,light,true)
    }
  }
  const hot0=hot,dam0=dam,snow0=snow;
  let surge=0,drive=0;
  // Perimeter chase lights travel on an independent band outside the ring.
  const chase=new T.Group();anchor.add(chase);
  ring(15.15,-.65,.17,.18,72,steel);
  ring(15.14,-.52,.09,.20,36,light,true,0,.46,chase);
  clocks.push(t=>chase.rotation.y=t*.47+drive);
  // Deck supports and illuminated maintenance walks.
  for(let i=0;i<12;i++){
    const a=TAU*(i+.5)/12,b=at(a,21,bar);
    b(0,-2.27,0,2.22,.52,14,iron);
    b(0,-2,0,1.95,.08,14,steel);
    for(let s of [-1,1])b(.97*s,-1.86,0,.14,.12,14,paint);
    for(let j=-5;j<7;j++)b(0,-1.94,j,1.47,.073,.64,j%4===0?light:black,j%4===0)
  }
  // Resume the fixed machinery layout at the corresponding shadow bake seed.
  seed=[1864517849,441759006,794791331,1472384460,96416669,50316221][id]??(7919*id+13);
  // Water and molten rock share a seamless noise tile. Advected normals
  // disturb the luminous seams and cascade highlights in different directions.
  for(const [hot,dam,snow] of [world?[id===9||id===14,id===8||id===10,id===11]:[hot0,dam0,snow0]])if(hot||dam||snow){
    const n=128,bytes=new Uint8Array(n*n);
    for(let k=0;k<bytes.length;k++)bytes[k]=rand()*255;
    const noise=keep(new T.DataTexture(bytes,n,n,T.RedFormat));
    noise.magFilter=T.LinearFilter;noise.minFilter=T.LinearMipmapLinearFilter;noise.generateMipmaps=true;noise.wrapS=noise.wrapT=T.RepeatWrapping;
    noise.needsUpdate=true;
    function fluid(fall){
      const material=keep(new T.ShaderMaterial({
        side:T.DoubleSide,
        uniforms:{...airUniforms,...horizonUniforms,cycle:{value:0},grain:{value:noise}},
        vertexShader:`
          varying vec2 uv0; varying vec3 waterView;
          void main(){
            uv0=uv;
            vec4 p=vec4(position,1.);
            #ifdef USE_INSTANCING
              p=instanceMatrix*p;
              uv0.x+=.014*p.x+.013*p.z;
            #endif
            waterView=cameraPosition-(modelMatrix*p).xyz;
            gl_Position=projectionMatrix*modelViewMatrix*p;
          }
        `,
        fragmentShader:`
          ${airCode}
          ${veil}
          ${hot?'':waterLight}
          uniform float cycle;
          varying vec2 uv0; varying vec3 waterView;
          uniform sampler2D grain;
          float n(vec2 p){return texture2D(grain,p).r;}
          void main(){
            vec2 p=${fall?'uv0*vec2(.16,.039)':'uv0*vec2(.54,.67)'};
            float t=cycle;
            vec2 drift=${fall?'vec2(.0,t*.035)':'vec2(t*.004,t*.002)'};
            float a=n(p*.74+drift*.52);
            float b=n(p*2.0+vec2(.011*a)+drift*2.0);
            float c=n(p*5.0+vec2(.006*b)+drift*4.1);
            float d=n(p*10.0+vec2(.012*c)+drift*9.3);
            float f=a*.44+b*.27+c*.19+d*.1;
            ${hot?`
              float seam=smoothstep(.38,.59,f);
              vec3 result=mix(vec3(.055,.011,.014),vec3(1.,.088,.003),seam);
              result=mix(result,vec3(1.,.64,.044),smoothstep(.52,.73,f));
              result+=vec3(.15,.08,.018)*(1.-smoothstep(.005,.055,abs(f-.47)));
              float crust=smoothstep(.30,.62,n(p*3.1+drift*1.1+.11*a));
              result*=.55+.75*crust;result*=.86+.24*sin(t*1.4+f*11.)+.10*sin(t*3.7+a*17.);
              result+=vec3(1.5,.62,.09)*pow(n(p*6.3-drift*3.+.2*b),7.)*1.7;
              ${fall?'result+=vec3(.34,.063,.005)+vec3(1.1,.42,.05)*pow(n(vec2(uv0.x*2.6,uv0.y*.06+t*.07)),3.);':''}
            `:`
              vec3 wp=cameraPosition-waterView,V=normalize(waterView);
              vec3 result=mix(${snow?'vec3(.018,.061,.174)':'vec3(.009,.158,.18)'},vec3(.07,.54,.67),f*f);
              vec3 surface=normalize(vec3((a-.5)*.61,1.,(b-.5)*.58));
              float waterF=.02+.98*pow(1.-min(1.,abs(dot(surface,normalize(waterView)))),5.);
              ${fall?'':`
              vec2 w=wp.xz;vec2 g=vec2(0.);
              // Crossing swells, chop and ripple, each faster than the last.
              g+=vec2(.8,.6)*cos(dot(w,vec2(.8,.6))*.55+t*1.5)*.10;
              g+=vec2(-.5,.87)*cos(dot(w,vec2(-.5,.87))*.9-t*2.0)*.09;
              g+=vec2(.95,-.3)*cos(dot(w,vec2(.95,-.3))*1.7+t*2.9+a*6.)*.075;
              g+=vec2(-.2,-.98)*cos(dot(w,vec2(-.2,-.98))*3.3+t*4.3+b*8.)*.05;
              g+=(vec2(c,d)-.55)*.42;
              float far=clamp(length(waterView)/70.,0.,1.);
              vec3 N=normalize(vec3(-g.x*(1.-.6*far),1.,-g.y*(1.-.6*far))),R=reflect(-V,N);R.y=abs(R.y);
              float F=.03+.97*pow(1.-clamp(dot(N,V),0.,1.),4.);
              vec2 st=vec2(atan(-R.x,R.z)*${id>5?'.477464829':'.636619772'}+.5,(wp.y+R.y*84.-skyY)/149.+.5);
              vec3 mirrorSky=texture2D(skyPlate,st,2.2).rgb*skyGain*1.25;
              result=mix(result*(.75+.9*a),mirrorSky,clamp(F*.9,0.,.82));
              result+=sodium*pow(max(0.,dot(R,normalize(vec3(-.62,.34,-.7)))),90.)*1.9;
              result+=vec3(1.,.97,.9)*pow(max(0.,dot(R,normalize(vec3(-.5,.62,.6)))),240.)*3.2;
              // Foam collects on crests, against the ring and under the falls.
              float shore=smoothstep(17.,13.4,length(w))+.9*smoothstep(39.,45.,length(w));
              float crest=smoothstep(.10,.30,g.x*.6+g.y*.4)*smoothstep(.5,.72,c);
              result+=vec3(.62,.82,.86)*clamp(shore*smoothstep(.45,.70,b*.5+d*.5+.08*sin(t*1.7+length(w)*2.))+crest*.55,0.,1.)*.75;`}
              result+=vec3(.095,.43,.39)*caustic(uv0*${fall?'vec2(9.,3.)':'vec2(130.)'},t)*${fall?'.42':snow?'.32':'.9'};
              // Shorter paths through spray or ice scatter light back toward the lens.
              float backlit=pow(max(0.,dot(normalize(waterView),vec3(.568,-.684,-.458))),3.);
              float depth=.23+1.55*abs(c-.66)+.28*d;
              vec3 spray=exp(-depth*vec3(2.56,1.08,.81));
              result+=spray*(.058+.31*backlit)*smoothstep(.36,.69,f);
              result+=vec3(.67,.84,.9)*(.53*smoothstep(.56,.87,f)+.35*pow(d,8.));
              ${fall?`result+=vec3(.37,.41,.49)*(1.-uv0.y*.56)+vec3(.52,.55,.62)*smoothstep(.6,.71,f);
                float s1=n(vec2(uv0.x*1.9,uv0.y*.045+t*.11)),s2=n(vec2(uv0.x*4.7+.3,uv0.y*.09+t*.19)),s3=n(vec2(uv0.x*11.,uv0.y*.2+t*.33));
                result*=.62+.75*s1;result+=vec3(.55,.78,.86)*(pow(s2,3.)*1.5+pow(s3,5.)*1.3);
                result=mix(result,vec3(.86,.97,1.),smoothstep(.26,.0,uv0.y+.16*(s2-.5))*.85);`:''}
            `}
            vec3 endpoint=cameraPosition-waterView;
            result=distanceFog(result,endpoint);
            gl_FragColor=vec4(atmosphere(result,endpoint),1.);
            #include <colorspace_fragment>
          }
        `
      }));
      clocks.push(t=>{material.uniforms.cycle.value=t});
      return material
    }
    const pool=add(geom('CircleGeometry',84,96),fluid(false));pool.rotation.x=-PI/2;
    pool.position.y=snow?-14:hot?-5.1:-3.64;
    if(!snow){
      const falls=keep(new T.InstancedMesh(geom('PlaneGeometry',1,1),fluid(true),10));
      anchor.add(falls);
      for(let i=0;i<10;i++){
        const a=TAU*i/10,r=hot?52:46,y=hot?11:9;
        const b=at(a,r,bar);
        b(0,0,.35,hot?6.3:12,y*2,.88,iron);
        const h=y+6,w=hot?4.57:9.81;
        dummy.rotation.set(0,-a,0);
        dummy.scale.set(w,h,1);
        dummy.position.set((r-.3)*sin(a),y-h/2-.2,-(r-.3)*cos(a));
        dummy.updateMatrix();falls.setMatrixAt(i,dummy.matrix);
        b(0,y,.31,hot?7.8:13.8,1,.72,hot?paint:'#c5af76');(anchor.userData.late??=[]).push([a,r-2.4,hot?-3.6:-2,hot?'#ff7a1e':'#9fdcec'],[a+.05,r-2.8,hot?-2:0,hot?'#ff4a10':'#6fb8cc']);
        b(0,y+.67,.31,hot?8.3:14.3,.37,.97,hot?black:ivory);
        for(let s of [-1,1]){
          const x=(hot?2.92:5.38)*s;
          b(x,y/2-3,-.35,1.23,y+6,1.68,hot?iron:'#d1bc83');
          for(let j=0;j<5;j++)b(x,j*3-2,-.4,1.46,.33,2.26,hot?paint:ivory)
        }
      }
    }
  }
  // Edge-on glows and floodlight lens sprites are batched as points.
  const halos=[],shades=[];
  function bloom(a,r,y,hex){
    halos.push(r*sin(a),y,-r*cos(a));
    col.set(hex);shades.push(col.r,col.g,col.b)
  }
  for(const q of anchor.userData.late||[])bloom(...q);
  function wheel(y,r,count,size,drift){
    // One instanced assembly per rotor. Spokes and inset strips turn together.

    for(let i=0;i<count;i++){
      const a=TAU*(i+.5)/count,local=new T.Group();anchor.add(local);
      local.position.set(r*sin(a),y,-r*cos(a));local.rotation.y=-a;
      const rotor=new T.Group();local.add(rotor);
      const cx=orb?'#357bd1':'#c89c29',cc=orb?steel:'#18766e';
      const bladeCount=orb?32:20;
      for(let j=0;j<bladeCount;j++){
        const theta=j*TAU/bladeCount;
        const segment=(rad,w,h,d,color,glow=false,z=0)=>
          bar(-rad*sin(theta),rad*cos(theta),z,w,h,d,color,0,theta,glow,rotor);
        const w=2*size*Math.tan(PI/bladeCount);
        segment(size,w*1.013,size*.138,size*.142,j%4===0?cx:cc);
        segment(size,w*.83,size*.041,.12,j%4===0?rim:light,true,size*.08);
        if(j%(orb?4:2)===0){
          segment(size*.53,size*.083,size*.79,size*.129,cx);
          segment(size*.52,.12,size*.51,.045,light,true,size*.066);
        }
      }
      can(0,0,0,size*.235,size*.22,size*.235,cc,0,0,false,rotor,PI/2);
      can(0,0,size*.13,size*.181,size*.11,size*.181,cx,0,0,false,rotor,PI/2);
      can(0,0,size*.20,size*.097,size*.05,size*.097,light,0,0,true,rotor,PI/2);
      clocks.push(t=>rotor.rotation.z=(i%2?1:-1)*(t+drive*3)*drift+i*.3)
    }
  }
  if(hot){
    // Hydraulic punches, load-bearing frames, red hot vents and cooling fins.
    const set=8;
    for(let i=0;i<set;i++){
      const a=TAU*(i+.22)/set,r=41.5;
      const b=at(a,r,bar),c=at(a,r,can);
      const arm=new T.Group();anchor.add(arm);
      const height=12.1+3.64*rand();
      c(0,-1,0,2.71,9.48,2.71,black);
      for(let k=0;k<5;k++)c(0,k*1.82-4,0,2.88,.29,2.88,k%2===0?paint:steel);
      c(0,3.57,0,2.39,.82,2.39,iron);
      c(0,4.22,0,2.17,.58,2.17,'#cf7917');
      c(0,4.06,0,1.5,9.53,1.5,steel,false,0,arm);
      b(0,8.63,0,6.57,.93,5.8,black,false,0,arm);
      b(0,9.38,0,6.9,.88,6.16,paint,false,0,arm);
      b(0,8.5,-2.98,5.24,.31,.18,warm,true,0,arm);
      for(let k=-2;k<=2;k++){
        for(const s of [-1,1])c(k*1.34,9.97,s*2.16,.46,.4,.46,paint,false,0,arm)
      }
      for(const s of [-1,1]){
        b(s*4.29,height/2-2.5,0,1.42,height+5,3.53,iron);
        b(s*4.29,height/2-2.5,-1.86,.19,height+4,.21,light,true);
        for(let k=0;k<5;k++)b(s*4.29,k*3.4-1,0,1.61,.54,3.93,paint);
        c(s*2.62,3.63,0,.225,9.3,.225,steel)
      }
      b(0,height,0,11.8,1.1,4.14,paint);b(0,height+.8,0,11.4,.54,3.2,iron);
      b(0,height,-2.17,9.19,.54,.23,black);
      for(let j=-3;j<=3;j++)b(j*1.23,height,-2.38,.58,.43,.13,ivory,true);
      bloom(a,r-2.6,height,warm);
      clocks.push(t=>arm.position.y=.72+1.27*sin(1.6*t+i*1.85)-1.84*surge);
      const q=at(a+.394,27,can);
      for(let j=0;j<4;j++){
        const y=rand()*3-2,x=rand()*5-2.5;
        q(x,y-3,0,1.18,5.94,1.18,'#3c2832');
        q(x,y-.1,0,1.21,.22,1.21,rim,true)
      }
    }
    // A separate batch keeps the existing steelwork's baked shadows.
    const vents=new T.Group();anchor.add(vents);
    for(let i=0;i<12;i++){
      const a=TAU*(i+.5)/12,pipe=at(a,26,can);
      pipe(0,-4.48,0,1.17,4.5,1.17,iron,false,0,vents);
      pipe(0,-2.36,0,1.4,.61,1.4,black,false,0,vents);
      pipe(0,-1.98,0,1.38,.16,1.38,warm,true,0,vents);
      bloom(a,25.2,-.28,light)
    }
    for(let j=0;j<16;j++)bloom(TAU*j/16,22,-3.17,'#ff4a0a')
  }
  if(citadel){
    // Sink the walkways below the combat deck; the former raised
    // near-side rail could fill the bottom half of a narrow view.
    ring(42,-2.0,.7,2.2,48,'#262b3d');ring(41.4,-1.4,.17,.2,48,rim,true);
    ring(56.0,13,.9,3.0,48,'#454051');
    for(let i=0;i<8;i++){
      const a=TAU*(i+.12)/8,b=at(a,42,bar),c=at(a,42,can),h=15.1+(i%2)*2.4;
      b(0,h/2-3,0,7.75,h+6,5.1,'#232533');
      b(0,h/2-2,-2.67,4.45,h+3,.36,'#424858');
      for(const side of [-1,1]){
        b(side*3.13,h/2-2,0,1.5,h+3,6,'#56586a');
        b(side*2.32,h/2-1,-2.94,.20,h+1,.24,light,true);
        for(let k=0;k<5;k++)b(side*3.1,k*3-1,0,1.74,.54,6.3,'#242636');
      }
      for(let k=0;k<4;k++){b(0,k*2.72-1,-2.96,3.6,.57,.34,'#111722');b(0,k*2.72-1,-3.21,2.75,.12,.1,rim,true);}
      b(0,h-1,0,8.75,1.14,6.3,'#5d596c');b(0,h-.2,-3.15,6.3,.22,.21,light,true);
      for(let j=-1;j<=1;j++)b(j*2.47,h+2.05,0,1.65,3.8,2.15,'#343443');
      bloom(a,39.1,4.5,light);bloom(a,39.1,h-1,rim);
      const rotor=new T.Group();anchor.add(rotor);
      c(0,4.9,-3.05,1.48,.31,1.48,light,true,0,rotor);
      clocks.push(t=>rotor.position.y=2.2*sin(t*1.4+i)+1.8*surge);
    }
    for(let i=0;i<24;i++){
      const a=TAU*i/24,b=at(a,59,bar),height=17+9*rand();
      b(0,height/2-5,0,5.7,height+10,5.1,'#202534');
      b(0,height/2-4,-2.65,.28,height+4,.25,i%3===0?light:rim,true);
      b(0,height-1,0,6.4,1.2,5.6,'#3b3d50');
    }
  }
  if(city||orb){
    // Industrial office stacks interrupt the fast lanes at different depths.
    for(let i=0;i<36;i++){
      const r=46+rand()*21,a=TAU*(i+.19)/36,b=at(a,r,bar),h=rand()**2*24+1,w=2.2+rand()*5;
      b(0,h/2-9,0,w,h+18,5,rand()>.5?steel:iron);
      b(0,h+.4,0,w+.48,.72,5.3,black);
      b(0,h+.57,-2.78,w+.24,.16,.2,i%3!==0?light:rim,true);
      b(-w*.42,h/2-4,-2.56,.18,h+7,.25,paint);
      for(let j=0;j<h*.71+3;j++){
        if(rand()>.24)b(.17,h-1.4*j-.81,-2.6,w*.67,.37,.22,rand()>.65?light:'#4b689d',true)
      }
      if(i%3===1){
        b(0,h+2.44,0,.28,4,.28,steel);b(0,h+4.6,0,.46,.58,.46,rim,true);
        bloom(a,r,h+4.85,rim)
      }
    }
    if(orb)wheel(6.58,44,3,13.5,.23);
    ring(40.5,1.55,1.15,3.7,64,iron);
    ring(38.68,1.8,.17,.17,64,rim,true);
    for(let k=0;k<2;k++){
      const speeders=new T.Group();anchor.add(speeders);
      const lane=40.5+(k?-.8:.84),y=2.54;
      for(let i=0;i<7;i++){
        const a=TAU*(i+rand()*.53)/7,b=at(a,lane,bar),sign=k?1:-1;
        b(0,y,0,3.26,.52,1.18,i%2===0?ivory:paint,false,0,speeders);
        b(0,y+.39,0,1.61,.44,.97,black,false,0,speeders);
        b(0,y+.4,-.49,1.52,.27,.1,light,true,0,speeders);
        b(1.48*sign,y,-.51,.38,.35,.26,rim,true,0,speeders);
        b(-1.48*sign,y,-.51,.38,.35,.26,ivory,true,0,speeders)
      }
      clocks.push(t=>speeders.rotation.y=(k?.71:-.52)*(t+drive))
    }
  }
  if(dam||snow){
    // Trestles, fern palms or snow-covered pines. The far track carries
    // working locomotives clear of the camera's entire orbit.
    for(let i=0;i<36;i++){
      const a=TAU*i/36,b=at(a,41.4,bar);
      b(0,-3.71,0,1.36,12.68,3.84,snow?iron:'#caaf83');
      for(let k=0;k<4;k++)b(0,k*2.6-6,0,1.76,.48,4.03,snow?steel:ivory);
      b(3.7,-2,0,.43,9.36,.68,snow?steel:'#bca282',false,-.79);
      if(snow)b(3.7,-2,.58,.43,9.36,.68,iron,false,.79)
    }
    ring(41.4,2.32,.87,4.32,64,snow?iron:'#bea67e');
    ring(39.36,2.75,.26,.63,64,ivory);
    ring(39.24,2.26,.14,.29,64,snow?rim:light,true);
    if(dam)wheel(2.39,39.56,5,6.53,.48);
    for(let i=0;i<84;i++){
      const a=TAU*i/84,r=51+rand()*13,b=at(a,r,bar),c=at(a,r,can);
      const h=rand()*8+6;
      if(dam){
        c(0,h/2-3,0,.32,h+6,.32,'#915524');
        for(let j=0;j<6;j++){
          const angle=a+j*TAU/6,l=2.1+rand();
          bar(r*sin(a)+l*.42*cos(angle),h-.4,-r*cos(a)+l*.42*sin(angle),
            l,.36,1.14,j%2?'#76b72b':'#2d8b32',-angle,-.48)
        }
      }else{
        b(0,h/2-5,0,.64,h+6,.64,iron);
        for(let k=0;k<3;k++){
          const w=2.86-.56*k;
          part(2,r*sin(a),h-5.67+k*2,-r*cos(a),w,h*.58,w,k===2?ivory:'#648b9b',-a)
        }
      }
    }
    if(snow){
      const rail=new T.Group();anchor.add(rail);
      for(let k=0;k<3;k++){
        const aa=TAU*k/3;
        for(let j=0;j<8;j++){
          const b=at(aa+j*.163,41.38,bar),y=4.51;
          b(0,y,0,6.25,3.44,3.64,j<2?paint:[iron,'#224e8d','#ba3725'][j%3],false,0,rail);
          b(0,y+1.81,0,6.21,.34,3.66,ivory,false,0,rail);
          b(0,y-1.42,-1.88,6.24,.39,.23,steel,false,0,rail);
          if(j<2){
            b(0,y+.62,-1.88,5.11,.86,.24,black,false,0,rail);
            for(let i=-2;i<=2;i++)b(i*1.01,y+.62,-2.02,.7,.52,.16,warm,true,0,rail);
            for(let i=-1;i<=1;i++)b(i*1.22,y-.6,-1.87,.37,1.24,.2,ivory,false,-.53,rail);
            if(j===0){
              b(-3.22,y-.46,0,.9,1.52,3.26,paint,false,0,rail);
              b(-3.72,y-.32,0,.11,.64,2.58,warm,true,0,rail)
            }
          }else for(let i=-4;i<=4;i++)b(i*.67,y,-1.89,.16,2.74,.19,black,false,0,rail)
        }
      }
      clocks.push(t=>rail.rotation.y=(t+drive*.55)*.65)
    }
  }
  if(city||orb){
    for(let i=0;i<52;i++){
      const a=TAU*i/52,r=18+rand()*10,z=-4-rand()*6,b=at(a,r,bar);
      const w=1.2+rand()*1.3;
      b(0,z-6,0,w,12,w,iron);
      b(0,z,0,w+.13,.13,w+.13,i%4?steel:rim,i%4===0);
      for(let k=0;k<5;k++)b(0,z-1.33*k-.41,-w*.51,w*.63,.2,.08,k%2===1?light:'#52678a',true)
    }
  }
  // Three-dimensional flood light banks share the emission batch.
  for(let i=0;i<(world?0:12);i++){
    const a=TAU*(i+.41)/12,r=40.2,b=at(a,r,bar),y=7.55+(i%3)*1.12;
    b(0,y/2-2,0,.51,y+4,.54,iron);
    b(0,y,0,4.52,1.85,.87,black);
    for(let k=-2;k<=2;k++){
      for(let j of [-1,1])b(k*.84,y+.42*j,-.46,.63,.56,.16,j===1?ivory:light,true)
    }
    bloom(a,r-.86,y,i%2===1?light:ivory)
  }
  for(let i=0;i<16;i++)bloom(TAU*i/16,13.43,.49,i%4===0?rim:light);
  const groups=[];
  if(world){
    const sub=(parent,x,y,z)=>{const g=new T.Group();parent.add(g);g.position.set(x,y,z);groups.push(g);return g};
    const pulse={get surge(){return surge},get v(){return drive}};
    window.worldScenery(id,{at,bar,can,cone:(...a)=>part(2,...a),ring,bloom,sub,group:(a,r,y)=>sub(anchor,r*sin(a),y,-r*cos(a)),
      clocks,rand,light,rim,paint,iron,steel,ivory,black,warm,drive:pulse});
    // Anything that never moves joins the stadium's single batch.
    const pose=()=>groups.map(g=>{g.updateMatrix();return g.matrix.elements.slice()});
    for(const f of clocks)f(0,0);const a0=pose();for(const f of clocks)f(1.73,.01);const a1=pose();
    const still=new Map(groups.map((g,i)=>[g,a0[i].every((v,j)=>abs(v-a1[i][j])<1e-5)]));
    for(const [key,b] of [...batches]){
      let g=b.parent;if(!still.has(g))continue;
      const m=new T.Matrix4();let fixed=true;
      while(g!==anchor){if(!still.get(g)){fixed=false;break}m.premultiply(g.matrix);g=g.parent}
      if(!fixed)continue;
      batches.delete(key);
      const home=anchor.id*8+b.form*2+(b.glow?1:0);if(!batches.has(home))batches.set(home,{parent:anchor,form:b.form,glow:b.glow,rows:[]});
      for(const [mx,hex] of b.rows)batches.get(home).rows.push([mx.premultiply(m),hex])
    }
  }
  flush();

  // One indexed draw for every service walk around the deck. Geometry travels
  // with the Blender track. All motion is analytical, including the spray.
  const response={clock:{value:0},strike:{value:0},shock:{value:new T.Vector4(0,0,0,0)}};
  function react(t,dt,terrain,impact){
    const hit=terrain?.lastHit,waves=terrain?.waves,wave=waves?.[waves.length-1];
    const active=hit&&hit.age<1.18&&(!wave||hit.age<=wave.t+.04);
    const origin=active?hit:wave;
    const force=origin?min(1,(active?hit.force:wave.f)*.89):0;
    const age=origin?(active?hit.age:wave.t):1;
    const pulse=force*max(0,1-age/(active?1.18:.57))**2;
    surge=min(1,max(pulse,impact,surge*Math.exp(-dt*4)));
    drive+=surge*dt*1.48;
    response.clock.value=t;
    response.strike.value=surge;
    response.shock.value.set(origin?.x||0,origin?.z||0,age,pulse)
  }
  {
    const city=fxStyle===0,hot=fxStyle===1,orb=fxStyle===2,dam=fxStyle===3,snow=fxStyle===4,citadel=fxStyle===5;
    if(hot){
      const map=keep(new T.DataTexture(combustionNoise(),256,256));
      map.wrapS=map.wrapT=T.RepeatWrapping;map.needsUpdate=true;
      response.burner={value:map}
    }
    const pos=[],ribbon=[],indices=[],lanes=snow?14:dam?6:hot?1:city?2:3,steps=hot?1:snow?3:city?20:15;
    for(let i=0;i<12;i++){
      const a=TAU*(i+.5)/12;
      for(let lane=0;lane<lanes;lane++){
        for(let k=0;k<=steps;k++){
          const p=pos.length/3;
          for(const side of [-1,1]){
            pos.push(26*sin(a),-1.9,-26*cos(a));
            ribbon.push(k/steps,side,lane,i)
          }
          if(k)indices.push(p-2,p-1,p,p,p-1,p+1)
        }
      }
    }
    const g=geom('BufferGeometry');
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('ribbon',new T.Float32BufferAttribute(ribbon,4));
    g.setIndex(indices);
    g.boundingSphere=new T.Sphere(new T.Vector3(0,5,0),42);
    const m=keep(new T.ShaderMaterial({
      uniforms:response,transparent:true,side:T.DoubleSide,depthWrite:false,
      blending:hot?T.NormalBlending:T.AdditiveBlending,toneMapped:false,forceSinglePass:true,
      vertexShader:`
        uniform float clock,strike;
        uniform vec4 shock;
        attribute vec4 ribbon;
        varying vec3 tint;
        varying vec2 mask;
        float hash(float p){return fract(sin(p*17.171+1.32)*391.765);}
        void main(){
          float u=ribbon.x,e=ribbon.y,l=ribbon.z,i=ribbon.w;
          vec2 n=position.xz/26.,tangent=vec2(-n.y,n.x);
          float facing=1.-smoothstep(18.,24.,dot(cameraPosition.xz,n));
          float delay=length(n*12.-shock.xy)*.009;
          float wave=shock.w*smoothstep(delay,delay+.055,shock.z);
          float power=min(1.,.78*strike+.83*wave);
          float seed=hash(i*5.86+l),angle=i*4.17+seed*2.;
          float oscillation=.5+.5*sin(clock*2.12+angle);
          float x=0.,y=0.,z=0.,width=0.,gain=0.;
          vec2 edge=vec2(1.,0.);
          ${city?`
            // Forked lightning with a shared trunk and staggered return stroke.
            float beat=floor(clock*12.);
            float flicker=hash(i+beat*.17);
            float drift=sin(1.2*clock+i*3.7);
            float fork=l*max(0.,u-.28);
            float q=u-.43*fork;
            x=q*drift*5.+fork*6.5+
              (hash(41.*q+beat+i*92.)-.5)*min(1.,u*6.)*(1.6+l);
            y=q*(8.+9.*power+2.*drift);
            z=q*1.8;
            width=(.26+.19*power)*(1.-.49*l);
            gain=(.035+.36*smoothstep(.95,1.,drift)+power*(.6+.48*flicker))*
                 (.42+.58*flicker)*(1.-.63*l)*(1.-smoothstep(.61,1.,u));
            tint=mix(vec3(.12,.6,1.9),vec3(.5,.33,1.6),q);
          `:hot?`
            // Keep the luminous front visible from the sides of the ring.
            vec2 toEye=cameraPosition.xz-position.xz;
            tangent=normalize(tangent+normalize(vec2(toEye.y,-toEye.x)+.001));
            y=u*(6.7+1.1*sin(clock*2.7+i*2.391)+.35*cos(8.*clock+i*2.391)+5.6*power);
            width=2.2+.305*power;
            gain=1.;
            tint=vec3(u,i,power);
          `:orb?`
            // Coronal loops span adjacent walks. A moving knot runs along each.
            float a=.52359878*u,p=4.*u*(1.-u);
            float phase=clock*3.2+l*2.09+i;
            float twist=p*sin(8.*u-phase);
            x=26.*sin(a);
            z=26.*(cos(a)-1.)+twist*1.8;
            y=p*(4.45+power*7.4+.93*sin(phase)+twist);
            edge=normalize(vec2((1.-2.*u)*2.3,-1.));
            width=.42+.27*power;
            float knot=pow(max(0.,cos(6.283*u-phase)),8.);
            gain=(.18+.45*knot+.44*power)*(.5+.5*oscillation);
            tint=mix(vec3(.52,.08,1.7),vec3(.05,1.6,1.95),.25+.63*knot);
          `:dam?`
            // Ballistic jets separate into individual foaming streams.
            float p=clock*2.+angle;
            float height=4.+oscillation*1.2+8.9*power;
            float spread=4.4+seed*4.3+power*2.;
            x=spread*u+.16*sin(12.*u-p)*u;
            y=4.*u*(1.-u)*height-2.*u*u;
            z=(seed-.26)*5.*u;
            edge=normalize(vec2(4.*height*(1.-2.*u)-4.*u,-spread));
            width=(.24+.45*u)*(.84+.35*sin(33.*u-5.*p));
            gain=(.3+.23*power)*(.76+.24*sin(43.*u-7.*p))*(1.-smoothstep(.53,1.,u));
            tint=mix(vec3(.015,.76,.97),vec3(.64,1.09,1.32),u);
          `:`
            // Rail sparks cast through the wind, shedding heat as they fall.
            float p=fract(clock*(.85+seed*.34)+angle);
            float q=mix(max(0.,p-.083),p,u);
            float height=(3.5+power*8.)*(.39+.68*seed);
            x=q*(6.+8.*hash(angle));
            y=4.*q*(1.-q)*height-.83*q;
            z=2.*seed*q;
            edge=normalize(vec2(4.*height*(1.-2.*q),-10.));
            width=.124+.13*power;
            gain=(.32+.96*power)*(.43+.57*u)*(1.-smoothstep(.42,1.,p));
            tint=mix(${citadel?'vec3(2.0,.25,.65),vec3(.12,.8,2.0)':'vec3(2.1,.98,.24),vec3(1.5,.14,.01)'},p);
          `}
          vec3 at=position+vec3((tangent*(x+e*width*edge.x)+n*z).x,
            y+e*width*edge.y,(tangent*(x+e*width*edge.x)+n*z).y);
          mask=vec2(e,gain*facing);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(at,1.);
        }`,
      fragmentShader:hot?`
        uniform sampler2D burner;
        uniform float clock;
        varying vec3 tint;
        varying vec2 mask;
        void main(){
          float x=mask.x,y=tint.x,i=tint.y,power=tint.z,offset=i*8.317;
          float wind=.13*sin(clock*2.6+offset)+.056*cos(clock*4.2+i);
          float drift=y*(wind+.096*sin(y*5.4-clock*4.1+offset));
          float t=clock*(.87+.15*sin(i*5.62));
          // Two rolling vortices feed back into the small-scale flame front.
          vec2 a=texture2D(burner,vec2(x*.67+.051*t+i*.524,y*.83-t*.47+offset)).rg-.5;
          vec2 b=texture2D(burner,vec2(.75*x+.22*a.y-.075*t+i*.625,1.23*y-.745*t+offset*.684+.15*a.x)).ba-.5;
          float twist=texture2D(burner,vec2(x*1.22+.41*b.x+.13*a.x+i*.43,1.78*y+.22*b.y+.21*a.y-1.24*t)).g-.5;
          // Fold a rising ribbon of fuel between the vortices. The extra
          // octave runs mainly across the jet, keeping the strips coherent.
          vec2 q=vec2(1.8*x+.28*b.x+.14*a.y+i*.33,1.16*y-.87*t+.10*a.x+.14*b.y);
          vec2 wisp=texture2D(burner,q).ra-.5;
          float plume=x+drift+(a.x*.76+b.y*.42+twist*.16)*(.31+1.03*y);
          float axis=abs(plume+wisp.x*(.074+.26*y));
          float cleft=max(0.,1.-abs(plume-.24*a.y-.27*b.x)*4.8)*y;
          float fuel=.93-y*1.09-max(0.,y-.74)*.88-axis*(1.25-.31*y)
                    +(.54*a.y+.46*b.x+.17*twist+.31*wisp.y)*(.71+.82*y)
                    -cleft*(.26+.40*wisp.x);
          // Fine, fast tongues that tear off at the tips.
          vec2 fine=texture2D(burner,vec2(2.9*x+.55*b.x+i*.71,2.5*y-2.15*t+.3*a.x)).rg-.5;
          vec2 hair=texture2D(burner,vec2(6.3*x+.8*fine.x+i*.37,4.9*y-3.6*t)).ba-.5;
          fuel+=(fine.x*.42+fine.y*.24+hair.x*.20)*(.22+1.05*y);
          fuel-=smoothstep(.42,1.,y)*max(0.,fine.y+hair.y*.6+.10)*1.05;
          float border=clamp(min((1.-abs(x))*6.,(1.-y)*8.),0.,1.);
          float flame=clamp((fuel+.05)*6.,0.,1.);
          float soot=clamp(.72-axis+.47*a.y+.54*b.y+.32*twist,0.,1.)*y*(1.-y)*.84;
          float halo=max(0.,1.-1.46*x*x-1.42*y)*(.43+.16*power);
          float opacity=max(flame,max(soot,halo));
          float heat=max(0.,fuel*.74+.070-.21*axis+.19*twist-.09*b.y);
          float fold=max(0.,1.-abs(fuel-.26)*7.);
          // Linear light. Preserve detail above white for the bloom pass.
          vec3 hot=vec3(1.19+heat*4.7,.033+heat*heat*3.22+.082*fold,.003+.92*pow(max(0.,heat-.34),1.5));
          vec3 cold=mix(vec3(.054,.028,.021),vec3(.99,.091,.004),halo/max(.001,opacity));
          vec3 color=mix(cold,hot*(1.+.31*power),flame/max(.001,opacity));
          // Gas-blue at the burner, white heat up the middle, sparks riding out.
          color+=vec3(.04,.20,1.15)*smoothstep(.20,.0,y)*flame*clamp(1.15-axis*1.5,0.,1.);
          color+=vec3(1.5,1.05,.46)*smoothstep(.50,.86,fuel)*(.75+.5*hair.x);
          color+=vec3(.55,.13,.01)*flame*max(0.,hair.y)*1.6;
          vec2 sp=vec2(x*6.5+drift*7.+1.3*sin(y*6.+t*2.+i),y*8.-t*4.6);vec2 si=floor(sp);
          float sh=fract(sin(dot(si,vec2(41.3,289.1))+i*7.7)*4375.5);vec2 so=fract(sp)-.5-.28*vec2(sin(sh*40.),cos(sh*57.));
          float spark=step(.86,sh)*smoothstep(.17,.02,length(so*vec2(1.,.62)))*smoothstep(.02,.25,y)*(1.-y);
          color+=vec3(4.2,1.7,.25)*spark;opacity=max(opacity,spark*1.3);
          color*=.90+.13*sin(clock*(8.+mod(i,5.))+i*3.1)+.08*sin(clock*23.+i*7.);
          gl_FragColor=vec4(color,min(1.,opacity)*border*mask.y);
          #include <colorspace_fragment>
        }
      `:`
        varying vec3 tint;
        varying vec2 mask;
        void main(){
          float d=abs(mask.x),a=1.-d;
          float core=1.-smoothstep(0.,.28,d);
          gl_FragColor=vec4(tint*(.45+.55*core)+vec3(.47)*core,
            mask.y*a*a);
          #include <colorspace_fragment>
        }`
    }));
    add(g,m).name=['Return stroke','Vent flames','Plasma loops','Sluice spray','Rail sparks','Reactive citadel arcs'][fxStyle]
  }
  function points(pos,colors,sz,gain){
    const g=geom('BufferGeometry');
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    const mat=keep(new T.PointsMaterial({map:glowMap,vertexColors:true,transparent:true,blending:T.AdditiveBlending,
      size:sz,opacity:gain,depthWrite:false,fog:false,toneMapped:false}));
    mat.onBeforeCompile=shader=>{
      shader.uniforms.sightLimit=horizonUniforms.sightLimit;
      shader.vertexShader='uniform float sightLimit;\n'+shader.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        vColor.rgb*=1.-smoothstep(sightLimit-18.,sightLimit-.5,length(mvPosition.xyz));
      `)
    };
    const o=new T.Points(g,mat);anchor.add(o);return o
  }
  const glow=canvas(96),blur=glow.createRadialGradient(48,48,0,48,48,48);
  for(let [k,h] of [[0,'#ffffff'],[.055,'#ffffffcc'],[.19,'#ffffff58'],[.51,'#ffffff18'],[1,'#ffffff00']])blur.addColorStop(k,h);
  glow.fillStyle=blur;glow.fillRect(0,0,96,96);
  const glowMap=keep(texture(glow));
  const coronas=points(halos,shades,hot?8.6:7,.59);
  clocks.push(t=>{coronas.material.opacity=hot?.53*flamelight(t,surge)+.29*surge:.47+.48*surge+.035*sin(8*t)+.021*cos(16*t)});
  // Embers rise in helical plumes. Drifting ice and lens glints stay away
  // from the footwork by maintaining a clear inner radius around the floor.
  const motes=[],tints=[],phase=[];
  for(let i=0;i<(snow?200:hot?192:46);i++){
    const a=rand()*TAU,r=14.2+rand()*26;
    motes.push(r*sin(a),rand()*25-4,-r*cos(a));
    col.set(i%3?hot?light:ivory:snow?light:rim);tints.push(col.r,col.g,col.b);
    phase.push([a,r,rand(),rand()])
  }
  const flecks=points(motes,tints,hot?.66:snow?.65:.53,.94);
  const positions=flecks.geometry.getAttribute('position');
  const heatColors=flecks.geometry.getAttribute('color');
  clocks.push(t=>{
    for(let j=0;j<phase.length;j++){
      const [a,r,offset,speed]=phase[j],angle=a+t*(snow?.12:city?.083:.014)+drive*(snow?.25:.04)+.036*sin(t*1.7+j);
      if(hot&&j<156){
        const vent=TAU*(j%12+.5)/12;
        const f=(offset+t*(.38+speed*.53))%1;
        const side=cos(a)*(.98+2.6*f)+.39*sin(j+f*8+t*2);
        const radius=25.8+(.78+f)*sin(a);
        const gain=(2.4+.81*surge)*min(1,7*f,3.2*(1-f));
        heatColors.setXYZ(j,gain,gain*(.12+.53*(1-f)),.051*gain);
        positions.setXYZ(j,radius*sin(vent)+side*cos(vent),-1.71+f*(6.74+speed*5.1+4.7*surge),
                           -radius*cos(vent)+side*sin(vent));
        continue
      }
      const p=(offset+t*(.06+speed*.13))%1;
      positions.setXYZ(j,sin(angle)*r,(snow||dam?1-p:p)*25-4,-cos(angle)*r)
    }
    positions.needsUpdate=true;
    if(hot)heatColors.needsUpdate=true
  });
  for(const m of refs)if(m.isMeshStandardMaterial||m.isMeshBasicMaterial)fogMaterial(m);
  // Only static surfaces get a mip chain. Leave the reflection and all
  // frequently rewritten render targets at their native level.
  const available=renderer?.capabilities?.getMaxAnisotropy?.();
  const maxTaps=available===undefined?4:max(1,min(4,available));
  for(const t of refs)if(t.isTexture&&!t.isRenderTargetTexture){
    t.generateMipmaps=true;
    t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;
    t.anisotropy=min(maxTaps,t===glowMap?1:t===farMap||t===rolled||t===polish?2:4)
  }
  // Play the Blender perimeter travel on the environment. Fixed lights,
  // panorama and the reactive mesh have independent transforms.
  const lightRig=anchor.children.filter(o=>o.isLight);
  const tones=lightRig.map(l=>{l.layers.enable(6);return [l.color.clone(),l.groundColor?.clone()]});
  function matchLights(old,f){
    for(let i=0;i<lightRig.length;i++){
      const l=lightRig[i],from=old?old.tones[i]:tones[i];
      l.color.lerpColors(from[0],tones[i][0],f);
      if(l.groundColor)l.groundColor.lerpColors(from[1],tones[i][1],f)
    }
  }
  const perimeter=new T.Group();
  for(const obj of [...anchor.children]){
    if(obj!==livePlate&&obj!==drum&&!obj.isLight)perimeter.add(obj)
  }
  anchor.add(perimeter);
  let active=true;
  // Three calls the scene hook after updating matrices, before uploading
  // instance buffers. Per-mesh onBeforeRender would miss the current frame.
  scene.onBeforeRender=cullScenery;
  return {
    reflect,reflectionScene,reflectionMaterial,matchLights,tones,
    update(t,dt,terrain,impact=0){
      if(!active)return;
      perimeter.position.y=terrain?.track?.[terrain.from===id?3:4]??0;
      // The camera sees both spatial changes and refracted textures.
      const old=terrain?.from===id;
      const drift=terrain?.liquid?(old?terrain.mix:1-terrain.mix):0;
      perimeter.scale.y=1-(old?.13:.075)*drift;
      drum.position.y=(hot?-3:-7)-(old?5:2.5)*drift;
      drum.scale.y=1-.035*drift;
      horizonUniforms.skyY.value=drum.position.y;
      react(t,dt,terrain,impact);
      updateDeck(t,terrain);
      for(const apply of clocks)apply(t,dt)
    },
    dispose(){
      if(!active)return;active=false;scene.remove(anchor);
      if(scene.onBeforeRender===cullScenery)scene.onBeforeRender=before;
      cullBatches.length=lodParts.length=0;
      for(let obj of refs)obj.dispose();
      refs.clear();clocks.length=0;
      scene.background=prev.bg;scene.fog=prev.fog
    }
  }
};
window.paintDeck=paintDeck;
})(THREE);
