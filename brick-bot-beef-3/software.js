/* CPU fallback. The live arena, armor and debris use one depth buffer. */
(function (T) {
'use strict';
const tau=Math.PI*2, {cos,sin,min,max,abs}=Math;
const steel=[
  ['#162449','#475383','#44ecff','#ff329e'],
  ['#241e2a','#665358','#ffb019','#ff560e'],
  ['#152546','#515e7b','#51ffed','#5979ff'],
  ['#123942','#547075','#5fffd2','#ffb447'],
  ['#1d3351','#687f96','#8cfcff','#ff5936'],
  ['#161a2a','#51576a','#ff536e','#55d9ff']
];
const make=()=>document.createElement('canvas');
// Advect and curl the combustion front on a small reusable surface for
// each visible burner. Core heat, pale edges and smoke share one field.
function heatSample(data,x,y,c){
 const a=x*256+524288,b=y*256+524288,i=a|0,j=b|0,u=a-i,v=b-j;
 const r=(j&255)*1024,s=((j+1)&255)*1024,p=(i&255)*4+c,q=((i+1)&255)*4+c;
 return ((data[r+p]*(1-u)+data[r+q]*u)*(1-v)+(data[s+p]*(1-u)+data[s+q]*u)*v)/255-.5
}
function fireJet(fire,t,i){
 const noise=window.combustionNoise(),dst=fire.data,w=fire.width,h=fire.height;
 const offset=i*8.317,wind=.13*sin(t*2.6+offset)+.056*cos(t*4.2+i);
 // Bounding body x = -1..1, y goes up from the grate.
 t*=.87+.15*sin(i*5.62);t%=1024;
 for(let j=0,k=0;j<h;j++){
   const y=1-(j+.5)/h,drift=y*(wind+.096*sin(y*5.4-t*4.1+offset));
   const p=y*.83-t*.47+offset,q=y*1.23-t*.745+offset*.684;
   for(let n=0;n<w;n++,k+=4){
     const x=2*(n+.5)/w-1,fx=x*.67+.051*t+i*.524;
     const s=heatSample(noise,fx,p,0),u=heatSample(noise,fx,p,1);
     const tx=.75*x+.22*u-.075*t+i*.625,ty=q+.15*s;
     const v=heatSample(noise,tx,ty,2),r=heatSample(noise,tx,ty,3);
     const twist=heatSample(noise,x*1.22+.41*v+.13*s+i*.43,1.78*y+.22*r+.21*u-1.24*t,1);
     const qx=1.8*x+.28*v+.14*u+i*.33,qy=1.16*y-.87*t+.10*s+.14*r;
     const wx=heatSample(noise,qx,qy,0),wy=heatSample(noise,qx,qy,3);
     const plume=x+drift+(s*.76+r*.42+twist*.16)*(.31+1.03*y);
     const axis=abs(plume+wx*(.074+.26*y));
     const cleft=max(0,1-abs(plume-.24*u-.27*v)*4.8)*y;
     const fuel=.93-y*1.09-max(0,y-.74)*.88-axis*(1.25-.31*y)+(.54*u+.46*v+.17*twist+.31*wy)*(.71+.82*y)-cleft*(.26+.40*wx);
     const border=min(1,max(0,(1-abs(x))*6),max(0,(1-y)*8));
     const flame=min(1,max(0,(fuel+.05)*6))*border;
     const soot=min(1,max(0,(.72-axis+.47*u+.54*r+.32*twist)))*y*(1-y)*.84*border;
     const halo=max(0,1-2.65*x*x-1.69*y)*border;
     const opacity=max(flame,soot,halo*.285);
     // Optically thin orange tips and hotter folded surfaces.
     const intensity=max(0,fuel*.74+.070-.21*axis+.19*twist-.09*r);
     const edge=max(0,1-abs(fuel-.26)*7);
     const mix=flame/max(.0001,opacity),scatter=min(1,halo*.285/max(.0001,opacity));
     dst[k]=mix*255+(1-mix)*(49+206*scatter);
     dst[k+1]=mix*min(252,56+intensity*378+29*edge)+(1-mix)*(33+47*scatter);
     dst[k+2]=mix*min(176,5+max(0,intensity-.38)*453+edge*19)+(1-mix)*23;
     dst[k+3]=255*opacity
   }
 }
}
const D=1536, span=26.44, unit=D/span;
// Bake seams, brushed metal, tread, studs and inlaid light strips once per arena.
// Each smaller level is prefiltered for the distant side of the platform.
function plate(zone){
  const [, ,accent,second]=steel[zone];
  let seed=837+zone;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  // Use the exact same floor graphics and scale as the GPU path.
  const deck=window.paintDeck(zone,rand),surface=make();
  surface.width=surface.height=D;
  const c=surface.getContext('2d',{willReadFrequently:true});
  c.drawImage(deck.image,0,0,D,D);deck.dispose();
  c.translate(D/2,D/2);c.scale(unit,unit);
  const wash=c.createLinearGradient(-10,-7,11,8);
  ['#1018260d','#bce2ff17','#10172811','#e9f4ff0e','#080e1908'].forEach((col,i)=>wash.addColorStop(i/4,col));
  c.fillStyle=wash;c.fillRect(-14,-14,28,28);
  function stripe(radius,width,color,start=0,end=tau){
    c.beginPath();c.arc(0,0,radius,start,end);c.lineWidth=width;c.strokeStyle=color;c.stroke();
  }
  stripe(13.12,.19,'#080e16');
  stripe(13.18,.063,'#fde7c7');
  for(let i=0;i<24;i++)stripe(13.08,.084,i%6<3?accent:second,tau*i/24,tau*(i+.95)/24);
  // Seeded steel grain. Bake once in deck coordinates and prefilter it
  // into each mip so a moving camera never generates fresh static.
  const grain=make();grain.width=grain.height=192;
  const brush=grain.getContext('2d'),noise=brush.createImageData(192,192);
  for(let y=0;y<192;y++){
    let streak=0;
    for(let x=0;x<192;x++){
      const p=(y*192+x)*4;streak=streak*.86+(rand()-.5)*.56;
      const q=streak+(rand()-.5)*1.3;
      noise.data[p]=noise.data[p+1]=noise.data[p+2]=q>0?255:0;
      noise.data[p+3]=min(10,abs(q)*7);
    }
  }
  brush.putImageData(noise,0,0);
  c.save();c.setTransform(1,0,0,1,0,0);c.fillStyle=c.createPattern(grain,'repeat');
  c.fillRect(0,0,D,D);c.restore();
  // Project the shared steel tangent normals onto the fixed arena key
  // once, then include their response in the prefiltered surface.
  const steelMap=window.steelTile?.(zone);
  const roughness=new Float32Array(16*16);
  if(steelMap){
    const raw=steelMap.image.data,tile=make();tile.width=tile.height=256;
    const tc=tile.getContext('2d'),relief=tc.createImageData(256,256);
    for(let i=0;i<raw.length;i+=4){
      // Match the media resolution to a deck vertex footprint.
      const px=i>>2;
      roughness[((px>>12)<<4)+((px&255)>>4)]+=(raw[i+2]||110)/(256*255);
      if(!raw[i]&&!raw[i+1])continue;
      const nx=(raw[i]-128)/255,nz=(raw[i+1]-128)/255;
      const key=(.75-.46*nx+.49*nz)/Math.sqrt(1+nx*nx+nz*nz)-.75;
      relief.data[i]=relief.data[i+1]=relief.data[i+2]=key>0?255:0;
      relief.data[i+3]=min(22,abs(key)*(key>0?68:127));
    }
    tc.putImageData(relief,0,0);
    c.save();c.scale(1/(256*.192),1/(256*.175));
    c.fillStyle=c.createPattern(tile,'repeat');c.fillRect(-768,-768,1536,1536);c.restore();
    steelMap.dispose();
  }
  // Reuse the two-axis relief in the fallback renderer. Evaluate the
  // directional key once per arena, ahead of the filtered deck levels.
  const finish=new Float32Array(mirrorCount).fill(.43);
  if(window.deckNormals){
    const {data:rg,width:n,finish:map,access}=window.deckNormals(zone,false,true);
    // Filter the full field to one sample per mirror texel. The floor
    // shading grid and the reflection now read a common world-space map.
    for(let y=0,i=0;y<mirrorSide;y++)for(let x=0;x<mirrorSide;x++,i++){
      const u=((x+.5)*n/mirrorSide)|0,v=((y+.5)*n/mirrorSide)|0;
      let sum=0;
      for(let j=-2;j<=2;j+=2)for(let k=-2;k<=2;k+=2)sum+=map[(v+j)*n+(u+k)];
      finish[i]=sum/(9*255)
    }
    const tile=make();tile.width=tile.height=n;
    const tc=tile.getContext('2d'),out=tc.createImageData(n,n);
    for(let i=0;i<rg.length;i+=2){
      if(rg[i]===128&&rg[i+1]===128)continue;
      const x=(rg[i]-128)*.0105,z=(rg[i+1]-128)*.0105;
      const k=(.684-.568*x+.458*z)/Math.sqrt(1+x*x+z*z)-.684;
      out.data[i*2]=out.data[i*2+1]=out.data[i*2+2]=k>0?255:0;
      out.data[i*2+3]=min(108,abs(k)*(k>0?137:124));
    }
    tc.putImageData(out,0,0);c.save();c.setTransform(1,0,0,1,0,0);
    c.drawImage(tile,0,0,D,D);
    // Bake only the obscured fraction of diffuse fill, ahead of the
    // reflected fighters, bloom and position-dependent highlights.
    out.data.fill(0);
    for(let i=0;i<access.length;i++)out.data[4*i+3]=(255-access[i])*.43;
    tc.putImageData(out,0,0);c.drawImage(tile,0,0,D,D);c.restore()
  }
  const levels=[];
  c.setTransform(1,0,0,1,0,0);c.imageSmoothingEnabled=true;
  for(let s=D;s>=96;s/=2){
    if(s<D)c.drawImage(surface,0,0,2*s,2*s,0,0,s,s);
    levels.push(window.cpuToneDeck(new Uint32Array(c.getImageData(0,0,s,s).data.buffer)));
  }
  surface.width=surface.height=1;
  levels.roughness=steelMap?roughness:roughness.fill(110/255);
  levels.finish=finish;
  return levels;
}
// Ground is sampled once per grid vertex. A shared edge uses the same endpoint
// coordinates on both adjacent triangles, including at the camera near plane.
const N=64, stride=N+1, step=span/N, radius=span/2, radius2=radius*radius;
const flat={height:()=>0};
// The plan-view crop passes through grid cells. Pin every vertex touching
// that cut to the steel lip so the circular edge stays watertight at y=0.
const lip2=(radius-step*1.415)**2;
function point(x=0,z=0){
  return {x,z,y:0,light:0,oldLight:0,cx:0,cy:0,w:0,clip:0,ix:0,iz:0,iw:0,sx:0,sy:0,l:0,ol:0,blend:1,bw:0};
}
function project(v,hw,hh){
  const iw=v.iw=1/v.w;
  v.sx=hw*(1+v.cx*iw)-.5;v.sy=hh*(1-v.cy*iw)-.5;
  v.ix=v.x*iw;v.iz=v.z*iw;v.l=v.light*iw;v.ol=v.oldLight*iw;v.bw=v.blend*iw;
}
function cut(a,b,v,near,hw,hh){
  const f=(near-a.w)/(b.w-a.w);
  v.x=a.x+(b.x-a.x)*f;v.z=a.z+(b.z-a.z)*f;
  v.cx=a.cx+(b.cx-a.cx)*f;v.cy=a.cy+(b.cy-a.cy)*f;
  v.light=a.light+(b.light-a.light)*f;
  v.oldLight=a.oldLight+(b.oldLight-a.oldLight)*f;
  v.blend=a.blend+(b.blend-a.blend)*f;
  v.w=near;project(v,hw,hh);return v;
}
// Lights and decals use the packed native ImageData channels.
const colorBuf=new Uint8Array([0,0,0,255]),packed=new Uint32Array(colorBuf.buffer);
function color(r,g,b){colorBuf[0]=r;colorBuf[1]=g;colorBuf[2]=b;return packed[0]}
const white=color(255,255,255),cyan=color(56,238,255),orange=color(255,146,44);
const hot=color(255,71,13),warning=color(255,171,26),flash=color(255,241,174),black=color(2,4,16);
for(let z=6;z<15;z++){const p=window.worldPalettes[z-6];steel[z]=[p[5],p[2],p[0],p[1]]}
const neon=[color(80,225,255),color(255,183,68),color(104,255,224),color(89,255,235),color(179,224,255),color(255,92,142)];
for(let z=6;z<15;z++){const n=parseInt(window.worldPalettes[z-6][0].slice(1),16);neon[z]=color(n>>16,n>>8&255,n&255)}
const mask=0xff00ff;
function mix(a,b,f){
  f=f|0;
  const rb=(((a&mask)*(256-f)+(b&mask)*f)>>>8)&mask;
  const ag=(((a>>>8&mask)*(256-f)+(b>>>8&mask)*f))&0xff00ff00;
  return rb|ag;
}
function sample(tex,side,x,y){
  // Bilinear filtering keeps the deck legible in low, close cameras.
  x=max(0,min(side-1.001,x-.5));y=max(0,min(side-1.001,y-.5));
  const ix=x|0,iy=y|0,k=iy*side+ix,f=(x-ix)*256;
  return mix(mix(tex[k],tex[k+1],f),mix(tex[k+side],tex[k+side+1],f),(y-iy)*256);
}
function illuminate(pixel,level,light){
  if(level<-1)return mix(pixel,black,-level);
  if(level>44)return mix(mix(pixel,white,28),light,level-44);
  return level>1?mix(pixel,white,level*.64):pixel;
}
// The world-space fields follow posed feet even during a sweep or a KO.
function soleOcclusion(c,v,dx,dz){
  const u=max(0,abs(dx*v.az-dz*v.ax)-v.halfW);
  const w=max(0,abs(dx*v.ax+dz*v.az)-v.halfL);
  const weight=1-(u*u+w*w)*v.edgeInv;
  return weight<=0?c:mix(c,black,v.strength*weight*weight);
}
function decal(c,v,x,z){
  const dx=x-v.x,dz=z-v.z,q=(dx*dx+dz*dz)*v.rr;
  if(q>=v.limit)return c;
  if(v.sole)return soleOcclusion(c,v,dx,dz);
  if(v.bot){
    // Darkest at the sole, with a soft penumbra that widens through a jump.
    const fall=max(0,1-q*.58);
    if(fall>0)c=mix(c,black,v.opacity*fall*fall);
    if(!v.ring||q<.61)return c;
    if(q>.898&&q<1)return v.col;
    if(q>.857&&q<=.898)return mix(c,white,172);
    if(q<1.26)return mix(c,v.col,47);
    return c;
  }
  if(q>=1)return mix(c,v.col,(v.limit-q)*v.spill);
  if(q>.865)return v.col;
  if(q>=v.inner&&q<v.outer)return flash;
  return mix(c,v.col,v.opacity);
}
// Evaluate venue lights at the shared vertices. Interpolation keeps the cost
// independent of screen size, even when the camera is inches from a piston.
function band(x,width){
  const f=max(0,1-abs(x)/width);return f*f*(3-2*f)
}
function glow(v,id,t,hit,age,wave){
  const x=v.x,z=v.z,r=x*x+z*z;
  if(r>=139)return 0;
  let amount=0;
  if(wave&&wave.t<.76){
    const xq=x-wave.x,zq=z-wave.z;
    amount=80*band(Math.sqrt(xq*xq+zq*zq)-13*wave.t,.67)*(1-wave.t/.76);
  }
  if(r>123)return amount;
  if(id===0){
    amount+=band(abs(z)-2.7,.39)*(20+32*cos(abs(x)*1.35-6.7*t)+67*age);
  }else if(id===1){
    const a=max(abs(x),abs(z))-5.7,b=min(abs(x),abs(z));
    const seal=band(Math.sqrt(a*a+b*b)-3.18,.56);
    amount+=seal*(7+16*v.y+age*(47+19*sin(t*18)));
  }else if(id===5){
    const d=Math.sqrt(r),ray=min(abs(x),abs(z),abs(abs(x)-abs(z))*.707);
    amount+=(band(d-9.41,.34)+band(d-5.34,.28)+band(ray,.18)*(d>3.8&&d<9.4?1:0))*(24+21*sin(t*4.3+d)+70*age);
  }else if(id===2){
    const d=Math.sqrt(r),rot=cos(1.28*t)*x+sin(1.28*t)*z;
    amount+=(band(d-9.01,.38)+band(d-3.94,.36))*(14+41*age+67*band(d-abs(rot),.98));
  }else{
    const seam=abs(x-4.8*Math.round(x/4.8));
    if(id===3){
      // Sunlight refracted by two travelling wave families around the
      // Floodgates channels. Higher, dry terraces receive much less light.
      const water=min(1,max(0,(1.74-v.y)*.56)+.74*band(seam-2.4,.96));
      if(water>.025){
        const u=1.69*x+sin(1.33*z+t*.84)-.48*t;
        const w=1.51*z+.79*cos(x*1.16-.59*t)+.32*t;
        const ridge=band(sin(u)+.66*sin(w),.56);
        const crossing=band(cos(w+.55*sin(u))-.3,.48);
        amount+=water*(34*ridge+15*crossing+19*ridge*crossing);
      }
    }
    const run=id===3?20+11*sin(4*z+t*4.6):9+7*cos(3.2*z+t*14);
    amount+=band(seam-2.37,.37)*run;
    if(age>0)amount+=56*age*band(abs(x-hit.x)-2.4,.54);
  }
  return amount;
}
function emission(v,id,pulse){
  const r2=v.x*v.x+v.z*v.z;
  if(r2>164&&r2<174.8)return 36;
  if(id===3)return r2<125&&abs(v.x-4.8*Math.round(v.x/4.8))>2.23?26:0;
  return min(66,max(0,pulse-21));
}
function bloom(lum,k){
  const halo=lum[k]*4+2*(lum[k-1]+lum[k+1]+lum[k-stride]+lum[k+stride])+
    lum[k-stride-1]+lum[k-stride+1]+lum[k+stride-1]+lum[k+stride+1];
  return min(16,halo*.022);
}
// Broadening a steel highlight reduces its peak. Use the averaged linear
// roughness map instead of sharp per-texel glints on the moving grid.
function furnaceGlint(v,dx,dz,invN,eye,level){
  // Bounce the view vector from the piston surface into the burner ring.
  const x=eye.x-v.x,y=eye.y-v.y,z=eye.z-v.z;
  const facing=(y-x*dx-z*dz)*invN*invN;
  if(facing<=0)return 0;
  const a=-x-2*dx*facing,b=-z-2*dz*facing;
  const lateral=Math.sqrt(a*a+b*b+.0001);
  if(2*facing-y>.61*lateral)return 0;
  const along=(v.x*a+v.z*b)/lateral;
  const run=(Math.sqrt(along*along+676-v.x*v.x-v.z*v.z)-along)/lateral;
  const rise=v.y+run*(2*facing-y);
  if(rise>=8||rise< -2)return 0;
  const lane=Math.atan2(v.x+run*a,-v.z-run*b)*1.909859;
  return 66*level*band(lane-Math.floor(lane)-.5,.245)*band(max(0,rise-1),7)*min(1,2+rise)
}
function steelHighlight(v,dx,dz,invN,eye,levels){
  const x=eye.x-v.x,y=eye.y-v.y,z=eye.z-v.z;
  const inv=1/Math.sqrt(x*x+y*y+z*z+.0001);
  const hx=x*inv-.46,hy=y*inv+.75,hz=z*inv+.49;
  const hDotN=invN*(hy-dx*hx-dz*hz)/Math.sqrt(hx*hx+hy*hy+hz*hz+.0001);
  if(hDotN<=.57)return 0;
  const idx=((Math.floor(v.x*.192*16)&15)+((Math.floor(v.z*.175*16)&15)<<4));
  const k=(((v.z+radius)*mirrorScale)|0)*mirrorSide+(((v.x+radius)*mirrorScale)|0);
  const r=max(.08,min(.94,levels.finish[k]+.22*(levels.roughness[idx]-.41)));
  const spread=.019+.38*r*r;
  const spec=spread/(spread+2.5*(1-hDotN));
  return (8+45*(1-r)*(1-r))*spec*spec;
}
// A compact world-space reflection target. Reuse visible armor fragments
// from the depth pass, avoiding a second geometry traversal on phones.
const mirrorSide=192,mirrorScale=mirrorSide/span,mirrorCount=mirrorSide*mirrorSide;
const mirrorGain=[29,21,32,76,36,37,40,34,60,22,38,46,34,14,36];
// Six low-resolution ray samples through drifting, world-anchored density.
// This atmosphere sits behind the robot and floor pass. No actor pixels
// pass through it, including at the steepest camera angle.
const atmosphere=[
  [95,150,247,.18],[255,121,66,.21],[124,130,221,.105],
  [152,239,231,.18],[173,207,239,.22],[142,105,176,.16]
];
for(let z=6;z<15;z++){const n=parseInt(window.worldPalettes[z-6][4].slice(1),16);atmosphere[z]=[n>>16,n>>8&255,n&255,z===13?.05:.17]}
const weather=new Float32Array(32*32*32);
let cloudSeed=26199;
for(let i=0;i<weather.length;i++){
  cloudSeed=(Math.imul(cloudSeed,1664525)+1013904223)>>>0;
  weather[i]=cloudSeed/4294967296;
}
function density(x,y,z){
  const a=Math.floor(x),b=Math.floor(y),c=Math.floor(z);
  const u=x-a,v=y-b,w=z-c,i=a&31,j=(a+1)&31;
  const front=(c&31)<<10,back=((c+1)&31)<<10;
  const lo=(b&31)<<5,hi=((b+1)&31)<<5;
  const b0=front+lo,b1=front+hi,b2=back+lo,b3=back+hi;
  const p0=weather[b0+i]*(1-u)+weather[b0+j]*u,p1=weather[b1+i]*(1-u)+weather[b1+j]*u;
  const p2=weather[b2+i]*(1-u)+weather[b2+j]*u,p3=weather[b3+i]*(1-u)+weather[b3+j]*u;
  return ((1-v)*p0+v*p1)*(1-w)+((1-v)*p2+v*p3)*w;
}
// Same landmark locations and moving parts as createVenue. A shaded facade
// per rigid part keeps hundreds of individual steel beams out of the
// fallback's per-frame triangle rasterizer. Everything here sits behind
// the live interactive floor and is included in both full-scene melt layers.
const landmarks=[];
function fixtures(zone){
  if(landmarks[zone])return landmarks[zone];
  const kin=arenaBase(zone),hot=kin===1,orb=kin===2,dam=kin===3,snow=kin===4;
  const [, ,led,trim]=steel[zone],iron='#243046',ivory='#dcf2ff',black='#0b1322';
  const set={};
  function sprite(w,h,paint,resolution=11){
    const image=make();
    image.width=Math.ceil(resolution*w);image.height=Math.ceil(resolution*h);
    const g=image.getContext('2d');
    // Track depth of the bars, collars and rails as the static fallback
    // sprite is drawn. An auxiliary stencil follows the same transforms.
    const relief=make();relief.width=image.width;relief.height=image.height;
    const mask=relief.getContext('2d');
    g.translate(image.width/2,image.height/2);g.scale(image.width/w,-image.height/h);
    function box(x,y,a,b,color){
      g.fillStyle=color;g.fillRect(x-a*.5,y-b*.5,a,b);
      const t=g.getTransform();
      mask.setTransform(t.a,t.b,t.c,t.d,t.e,t.f);
      const edge=min(abs(a),abs(b)),lit=color===led||color===trim||color===ivory;
      mask.fillStyle=lit?'#fff':edge<.65?'#ccc':edge<1.4?'#999':'#666';
      mask.fillRect(x-a*.5,y-b*.5,a,b)
    }
    function strip(x,y,a,b,colors){
      const l=g.createLinearGradient(x-a*.5,0,x+a*.5,0);
      // The fallback uses prefabricated scenery. Compress the bright
      // portion of the metal strip's lobe on polished rods, broaden it
      // on painted frames. The underlying color stops stay identical.
      const stock=[.53,.49,.38,.32,.62,.47][arenaBase(zone)],r=colors.length===5?.17:stock;
      colors.forEach((p,i)=>{
        const q=i/(colors.length-1);
        l.addColorStop(i&&i<colors.length-1?.5+(q-.5)*(.32+1.42*r):q,p)
      });box(x,y,a,b,l)
    }
    paint(g,box,strip);
    const width=image.width,height=image.height;
    const z=mask.getImageData(0,0,width,height).data;
    const access=window.deckCavity(z,width,height,.85);
    const img=g.getImageData(0,0,width,height),data=img.data;
    for(let i=0;i<access.length;i++){
      const k=4*i;if(!z[k]||!data[k+3]||access[i]===255)continue;
      const fill=.55+.45*access[i]/255;
      data[k]*=fill;data[k+1]*=fill;data[k+2]*=fill
    }
    g.putImageData(img,0,0);
    return {image,w,h}
  }
  set.bank=sprite(4.8,21,(_,b)=>{
    b(0,-.5,.38,20,iron);b(-.12,-.5,.085,20,'#9db5ca');
    b(0,9.4,4.64,2.18,black);b(0,10.39,4.54,.13,'#7691ab');
    for(let k=-2;k<=2;k++){
      b(k*.85,9.83,.66,.55,'#fff9ea');b(k*.85,8.96,.66,.55,led)
    }
  });
  if(dam||orb){
    const size=orb?13.5:6.53,n=orb?32:20;
    const edge=orb?'#475da1':'#12675f',spoke=orb?'#387dda':'#bb9436';
    set.rotor=sprite(size*2.22,size*2.22,(g,b)=>{
      g.scale(size,size);
      for(let j=0;j<n;j++){
        const w=2*Math.tan(Math.PI/n);
        b(0,.987,w*1.04,.18,orb?'#152648':'#0a4648');
        b(0,1,w*1.01,.127,j%4?edge:spoke);
        b(0,1.024,w*.83,.037,j%4?led:trim);
        if(j%(orb?4:2)===0){
          b(.014,.56,.103,.79,edge);b(0,.56,.078,.79,spoke);
          b(-.013,.56,.014,.69,led)
        }
        g.rotate(tau/n)
      }
      for(const [radius,color] of [[.239,edge],[.181,spoke],[.097,led]]){
        g.fillStyle=color;g.beginPath();g.arc(0,0,radius,0,tau);g.fill()
      }
    },17)
  }
  if(hot||dam){
    const width=hot?4.57:9.81;
    set.sluice=sprite(width+4,18,(g,b)=>{
      const frame=dam?'#bfa989':'#4d2822';
      b(0,0,width+1.5,17,frame);b(0,0,width,17,dam?'#59c5ce':'#f45405');
      for(let j=0;j<55;j++){
        const x=width*(.47*sin(j*3.52)),y=sin(j*3.9)*3;
        b(x,y,.041+.12*cos(j)**2,11,j%3?'#fff8bb25':'#fff5ce5e')
      }
      for(const s of [-1,1]){
        const x=s*(width*.5+.51);
        b(x,0,1.22,17,frame);
        for(let k=-2;k<3;k++)b(x,k*3,1.51,.36,dam?ivory:'#db6214')
      }
      b(0,8.13,width+3.2,1.1,dam?'#d8c5a1':'#bd511a');
      b(0,8.72,width+3.5,.38,dam?ivory:black)
    })
  }
  if(hot){
    const steel=['#2f1823','#b05828','#ffd074','#592635','#211529'];
    set.press=sprite(12,20,(_,b,s)=>{
      for(const side of [-1,1]){
        s(side*4.29,0,1.48,20,['#221627','#6c3433','#211628']);
        b(side*4.29,0,.19,20,led);
        for(let k=0;k<5;k++)b(side*4.29,k*3.4-5.6,1.77,.5,'#ce5d14');
        s(side*2.62,-1,.3,14,steel)
      }
      b(0,9,11.8,1.3,'#df6a0b');b(0,8.83,9,.45,black);
      for(let j=-3;j<=3;j++)b(j*1.23,8.83,.58,.38,ivory);
      s(0,-5.5,5.45,9,['#1a1120','#4c2830','#140f19']);
      for(let k=0;k<5;k++)b(0,k*1.82-8.5,5.73,.29,k%2?'#8f5e46':'#da631a');
      b(0,-.59,4.9,.76,'#a14316');b(0,-.09,4.3,.31,'#f99328')
    });
    set.ram=sprite(7,7,(_,b,s)=>{
      s(0,-1,2.88,5,steel);b(0,2.14,6.57,1.1,black);
      b(0,2.14,5.24,.31,'#ffcd7d');b(0,3.03,6.87,.89,'#e2610e')
    })
  }
  if(orb||zone===0){
    set.tower=[9,15,22,32].map((height,j)=>sprite(5.5,height,(g,b,s)=>{
      s(0,0,5,height,[iron,'#435580','#152036']);
      b(-2.25,0,.15,height,'#236799');
      b(0,height*.5-.37,5.5,.74,black);b(0,height*.5-.24,5.33,.13,j===2?trim:led);
      for(let k=0;k<height/1.39-1;k++)if(k%5!==j)b(.17,height*.5-k*1.39-1.4,3.45,.3,k%3?'#476b9e':led)
    }));
    set.car=[ivory,'#2872cf'].map(color=>sprite(3.4,1.31,(_,b)=>{
      b(0,-.22,3.26,.6,color);b(0,.29,1.7,.52,black);b(0,.3,1.5,.25,led);
      b(-1.48,-.2,.38,.36,trim);b(1.48,-.2,.38,.36,ivory)
    }))
  }
  if(zone===5){
    set.citadel=sprite(9.4,23,(_,b,s)=>{
      s(0,-1,7.8,20,['#111728','#4c5063','#1c2030']);
      for(const side of [-1,1]){
        s(side*3.12,-1,1.5,20,['#1d2031','#7e788c','#333548']);
        b(side*2.32,.1,.23,19,led);
        for(let k=0;k<5;k++)b(side*3.1,k*3-7.5,1.75,.6,'#1c202e');
      }
      s(0,-1,3.9,18,['#1c2436','#525565','#1b2433']);
      for(let k=0;k<5;k++){b(0,k*3-6,3.45,.68,'#151c2b');b(0,k*3-6,2.75,.13,trim)}
      b(0,9,8.75,1.12,'#606074');b(0,9.45,6.3,.25,led);
      for(let j=-1;j<=1;j++)b(j*2.47,10.5,1.65,2.45,'#343443');
    });
  }
  if(!hot&&zone!==5){
    set.rail=sprite(7.48,1.23,(_,b)=>{
      b(0,0,7.48,.96,dam?'#aa9272':iron);
      b(0,.39,7.48,.25,ivory);b(0,-.05,7.48,.13,dam?led:trim)
    })
  }
  if(dam||snow){
    set.trestle=sprite(8.3,12.68,(g,b,s)=>{
      const paint=dam?'#c7b18b':'#4e6988';
      s(-3,0,1.36,12.68,[paint,dam?'#786953':iron]);
      for(let k=0;k<4;k++)b(-3,k*2.6-2.29,1.76,.38,dam?ivory:'#68819a');
      g.translate(.66,1.71);g.rotate(-.79);b(0,0,.46,9.36,paint);
      if(snow){g.rotate(1.58);b(0,0,.53,9.36,iron)}
    })
  }
  if(snow)set.train=['#de2440',iron,'#205599','#a9271c'].map((color,i)=>sprite(6.45,4,(g,b)=>{
    b(0,0,6.25,3.44,color);b(0,1.8,6.21,.32,ivory);b(0,-1.42,6.24,.39,'#607d94');
    if(i===0){
      b(0,.62,5.11,.86,black);
      for(let j=-2;j<=2;j++)b(j*1.01,.62,.7,.52,'#ffdb98');
      for(let j=-1;j<=1;j++){g.save();g.translate(j*1.22,-.6);g.rotate(-.53);b(0,0,.37,1.24,ivory);g.restore()}
    }else for(let j=-4;j<=4;j++)b(j*.67,0,.16,2.74,black)
  }));
  return landmarks[zone]=set
}
// Orthographic key map, in world metres. A visible shell piece supplies its
// own local box. Transform its three light-facing sides with the live pose.
// The projection is shared by every arena and either side of a liquid cut.
const L=384,LS=12,K=4,S=N*K+1,J=K/step;
function castFace(d,x,z,h,ux,uz,uh,vx,vz,vh,wx,wz,wh){
  const det=ux*vz-uz*vx;
  if(abs(det)<.00001)return;
  const sign=det<0?1:-1;
  x+=wx*sign;z+=wz*sign;h+=wh*sign;
  const dx=abs(ux)+abs(vx),dz=abs(uz)+abs(vz);
  const a=max(0,Math.ceil(x-dx)),b=min(L-1,Math.floor(x+dx));
  const c=max(0,Math.ceil(z-dz)),e=min(L-1,Math.floor(z+dz));
  const du=vz/det,dv=-uz/det;
  for(let j=c;j<=e;j++){
    let u=(a-x)*du-(j-z)*vx/det,v=(a-x)*dv+(j-z)*ux/det;
    for(let i=a,t=j*L+a;i<=b;i++,t++,u+=du,v+=dv){
      if(abs(u)>1||abs(v)>1)continue;
      const y=h+u*uh+v*vh;
      if(y>d[t])d[t]=y;
    }
  }
}
function castPart(m,b,sh){
  const keyX=sh.x,keyZ=sh.z;
  const h=m[1]*b.x+m[5]*b.y+m[9]*b.z+m[13];
  const x=(m[0]*b.x+m[4]*b.y+m[8]*b.z+m[12]+keyX*h)*LS+.5*L;
  const z=(m[2]*b.x+m[6]*b.y+m[10]*b.z+m[14]+keyZ*h)*LS+.5*L;
  const u=(m[0]+keyX*m[1])*b.dx*LS,v=(m[2]+keyZ*m[1])*b.dx*LS,a=m[1]*b.dx;
  const r=(m[4]+keyX*m[5])*b.dy*LS,s=(m[6]+keyZ*m[5])*b.dy*LS,c=m[5]*b.dy;
  const p=(m[8]+keyX*m[9])*b.dz*LS,q=(m[10]+keyZ*m[9])*b.dz*LS,e=m[9]*b.dz;
  const dx=abs(u)+abs(r)+abs(p),dz=abs(v)+abs(s)+abs(q);
  if(x+dx<0||x-dx>=L||z+dz<0||z-dz>=L||dx+dz<1)return;
  // Coarse activity mask expands the support for the widest filter.
  const left=max(0,(x-dx-12)>>4),right=min(23,(x+dx+12)>>4);
  for(let j=max(0,(z-dz-12)>>4);j<=min(23,(z+dz+12)>>4);j++)
    for(let i=left;i<=right;i++)sh.live[i+j*24]=1;
  castFace(sh.depth,x,z,h,u,v,a,r,s,c,p,q,e);
  castFace(sh.depth,x,z,h,r,s,c,p,q,e,u,v,a);
  castFace(sh.depth,x,z,h,p,q,e,u,v,a,r,s,c);
}
function compareKey(d,x,z,h){
  const i=x|0,j=z|0,u=x-i,v=z-j,k=i+j*L;
  return (1-v)*((1-u)*(d[k]>h)+u*(d[k+1]>h))+v*((1-u)*(d[k+L]>h)+u*(d[k+L+1]>h));
}
const taps=[1,0,-1,0,0,1,0,-1,.64,.64,-.64,.64,.64,-.64,-.64,-.64,.39,.18,-.39,-.18,-.18,.39,.18,-.39];
function keyShade(sh,x,z,y){
  const keyX=sh.x,keyZ=sh.z;
  const u=(x+keyX*y)*LS+L*.5,v=(z+keyZ*y)*LS+L*.5;
  if(u<11||v<11||u>L-12||v>L-12||!sh.live[(u>>4)+(v>>4)*24])return 0;
  const d=sh.depth,p=Math.round(u)+Math.round(v)*L,bias=y+.028;
  let high=d[p],low=d[p];
  for(let j=-5;j<=5;j+=5)for(let i=-5;i<=5;i+=5){
    const level=d[p+j*L+i];
    high=max(high,level);low=min(low,level);
  }
  if(high<=bias)return 0;
  // Wider penumbra as the blocker moves away from this receiver.
  const blur=min(9.6,.72+(high-y)*1.31);
  if(low>bias&&blur<5)return 88;
  let sum=compareKey(d,u,v,bias)*2;
  for(let k=0;k<taps.length;k+=2)sum+=compareKey(d,u+taps[k]*blur,v+taps[k+1]*blur,bias);
  return sum*(88/14);
}
function readShade(data,x,z){
  const u=(x+radius)*J,v=(z+radius)*J,i=u|0,j=v|0,f=u-i,g=v-j,k=i+S*j;
  return ((1-g)*((1-f)*data[k]+f*data[k+1])+g*((1-f)*data[k+S]+f*data[k+S+1]))|0;
}

class SoftStage{
  constructor(canvas){
    this.canvas=canvas;this.ctx=canvas.getContext('2d',{alpha:false});
    this.actors=make();this.zone=-1;this.images=[];this.vp=new T.Matrix4();
    this.pending=null;this.previous=null;this.flow=null;this.lateSky=null;this.dual=null;
    this.cells=new Uint16Array(N*N);this.needed=new Uint8Array(stride*stride);
    this.emission=new Float32Array(stride*stride);this.terrain=flat;this.keyMap={depth:new Float32Array(L*L),live:new Uint8Array(24*24),shade:new Uint8Array(S*S)};this.grid=[];this.clips=[point(),point()];this.marks=[];this.nearby=[];
    for(let j=0;j<=N;j++)for(let i=0;i<=N;i++)this.grid.push(point(i*step-radius,j*step-radius));
    this.mirror=new Uint32Array(mirrorCount);
    this.mirrorOpacity=new Uint8Array(mirrorCount);
    this.wetTint=new Uint32Array(mirrorCount);this.wetMask=new Uint8Array(mirrorCount);
    this.mirrorDepth=new Float32Array(mirrorCount);
    this.mist=make();this.mist.width=72;this.mist.height=40;
    this.mistCtx=this.mist.getContext('2d');
    this.mistMap=this.mistCtx.createImageData(72,40);
    this.floorPass=buf=>this.drawFloor(buf);
    this.floorPass.cast=(m,b)=>castPart(m,b,this.keyMap);
  }
  resize(w,h){
    this.w=this.canvas.width=max(1,w|0);this.h=this.canvas.height=max(1,h|0);
  }
  image(zone){
    let image=this.images[zone];
    if(!image){
      image=this.images[zone]=new Image();image.src='scene'+zone+'.webp?v=51';
      image.decode?.().catch(()=>{});
    }
    return image;
  }
  // Bake at most one upcoming mip chain while idle. Keep the current
  // chain live until the advancing wave has crossed the platform.
  prepare(zone){
    if(!steel[zone]||zone===this.zone||zone===this.pending?.zone)return;
    this.image(zone);fixtures(zone);
    this.pending={zone,levels:plate(zone)};
  }
  release(){
    this.releaseLayers();
    this.zone=-1;this.images.length=0;
    this.pending=this.previous=this.flow=this.levels=this.lateSky=null;
    this.terrain=flat;this.models=this.bots=null;
  }
  releaseLayers(){
    if(!this.dual)return;
    const {outgoing,incoming,deck,output}=this.dual;
    for(const c of [outgoing.ctx,incoming.ctx,deck,output])if(c)c.canvas.width=c.canvas.height=1;
    this.dual=null;
  }
  // Only the scenery needs two colors. Both decks have a single physical
  // surface, so camera projection, clipping and depth are shared.
  layers(w,h){
    const scaled=w!==this.w||h!==this.h;
    if(this.dual?.w===w&&this.dual.h===h&&!!this.dual.output===scaled)return this.dual;
    this.releaseLayers();
    function target(alpha){
      const canvas=make();canvas.width=w;canvas.height=h;
      return canvas.getContext('2d',{alpha,willReadFrequently:true});
    }
    const deck=target(true);
    function layer(){
      const image=deck.createImageData(w,h);
      return {ctx:target(false),image,pixels:new Uint32Array(image.data.buffer)};
    }
    return this.dual={w,h,deck,outgoing:layer(),incoming:layer(),depth:new Float32Array(w*h),
      output:scaled?target(false):null,
      emission:new Float32Array(stride*stride),wetMask:new Uint8Array(mirrorCount),
      mirrorOpacity:new Uint8Array(mirrorCount),wetTint:new Uint32Array(mirrorCount)};
  }
  composite(liquid){
    const {outgoing,incoming,deck,output}=this.dual;
    for(const world of [outgoing,incoming]){
      deck.putImageData(world.image,0,0);
      world.ctx.drawImage(deck.canvas,0,0);
    }
    const c=output||this.ctx;
    c.save();
    try{liquid.mixCanvases(c,outgoing.ctx.canvas,incoming.ctx.canvas)}
    finally{c.restore()}
    c.drawImage(this.actors,0,0);
    if(output)this.ctx.drawImage(c.canvas,0,0,this.w,this.h);
  }
  atmosphere(camera,zone,c=this.ctx){
    const e=camera.matrixWorld.elements,p=camera.projectionMatrix.elements;
    const f=this.dual?1:this.flow?.mix??1,old=this.dual?zone:this.flow?.from??zone;
    const next=atmosphere[zone],prev=atmosphere[old],img=this.mistMap,data=img.data;
    const r=prev[0]+(next[0]-prev[0])*f,g=prev[1]+(next[1]-prev[1])*f,b=prev[2]+(next[2]-prev[2])*f;
    const amt=prev[3]+(next[3]-prev[3])*f;
    const wind=this.clock*(zone===4?.27:.116),yBase=zone===2?12:3;
    const oldWind=this.clock*(old===4?.27:.116),oldBase=old===2?12:3;
    const changing=f<1&&(oldWind!==wind||oldBase!==yBase);
    for(let j=0,k=0;j<img.height;j++){
      const ay=(1-(2*j+1)/img.height+p[9])/p[5];
      for(let i=0;i<img.width;i++,k+=4){
        const ax=((2*i+1)/img.width-1+p[8])/p[0];
        const dx=e[0]*ax+e[4]*ay-e[8],dy=e[1]*ax+e[5]*ay-e[9],dz=e[2]*ax+e[6]*ay-e[10];
        let fog=0;
        for(let d=24;d<90;d+=12){
          const x=(e[12]+dx*d)*.083,y=e[13]+dy*d,z=(e[14]+dz*d)*.089;
          const h=y-yBase,cloud=density(x+wind,h*.149-wind*.37,z);
          let mist=cloud*cloud/(1+h*h*.0038);
          if(changing){
            // Blend densities, not elapsed time, to avoid accelerating
            // the wind when the two arenas have different drift speeds.
            const h0=y-oldBase,n=density(x+oldWind,h0*.149-oldWind*.37,z);
            mist=mist*f+n*n/(1+h0*h0*.0038)*(1-f);
          }
          fog+=(1-fog)*amt*mist*.72;
        }
        data[k]=r;data[k+1]=g;data[k+2]=b;data[k+3]=Math.min(61,fog*255);
      }
    }
    this.mistCtx.putImageData(img,0,0);c.drawImage(this.mist,0,0,c.canvas.width,c.canvas.height);
  }
  panorama(camera,image,menu,alpha,c=this.ctx){
    const w=c.canvas.width,h=c.canvas.height;
    const e=camera.matrixWorld.elements;
    // Mirrored copies meet at their own edges as the camera orbits.
    const bearing=menu?0:Math.atan2(e[8],e[10]);
    const iw=max(w,h*image.naturalWidth/image.naturalHeight),ih=iw*image.naturalHeight/image.naturalWidth;
    const offset=w*.5-iw*.5+iw*4*bearing/tau;
    const top=(h-ih)*(menu?.4:.57);
    for(let i=-3;i<=3;i++){
      const x=offset+i*iw;
      if(x>w||x+iw<0)continue;
      c.save();
      if(alpha<1){
        c.globalAlpha=alpha;
        // Mirrored tiles overlap by a pixel. Give that seam to just one
        // tile so the destination sky is never composited twice there.
        c.beginPath();c.rect(Math.round(x),0,Math.round(x+iw)-Math.round(x),h);c.clip();
      }
      c.translate(x+(i%2?iw:0),top);if(i%2)c.scale(-1,1);
      c.drawImage(image,-.5,0,iw+1,ih);c.restore();
    }
  }
  scenery(c,zone,opacity,travel){
    const art=fixtures(zone),m=this.vp.elements,eye=this.eye,w=c.canvas.width*.5,h=c.canvas.height*.5;
    const t=this.clock,drive=this.drive||0,shock=this.impact;
    const stretch=this.flow?.liquid?1-(this.flow.from===zone?.13*this.flow.mix:.075*(1-this.flow.mix)):1;
    // Project the local tangent and vertical at the object's center. Fade
    // edge-on parts and reject near-side occluders before drawing anything.
    function draw(pic,a,r,y,angle=0,alpha=1){
      const s=sin(a),q=cos(a),x=r*s,z=-r*q;
      y=travel+y*stretch;
      const d=m[3]*x+m[7]*y+m[11]*z+m[15];
      if(d<15)return;
      const face=(r-eye.x*s+eye.z*q)/d;
      if(face<.32)return;
      const u=(m[0]*x+m[4]*y+m[8]*z+m[12])/d,v=(m[1]*x+m[5]*y+m[9]*z+m[13])/d;
      const dw=m[3]*q+m[11]*s;
      const tx=(m[0]*q+m[8]*s-u*dw)/d,ty=-(m[1]*q+m[9]*s-v*dw)/d;
      const vx=-(m[4]-u*m[7])*stretch/d,vy=(m[5]-v*m[7])*stretch/d;
      if(abs(u)>1+.5*(abs(tx)*pic.w+abs(vx)*pic.h)||
         abs(v)>1+.5*(abs(ty)*pic.w+abs(vy)*pic.h))return;
      c.setTransform(w*tx,h*ty,w*vx,h*vy,w*(1+u),h*(1-v));
      c.globalAlpha=opacity*alpha*min(1,(d-15)*.14,(face-.32)*3);
      if(angle)c.rotate(-angle);
      c.drawImage(pic.image,-pic.w*.5,-pic.h*.5,pic.w,pic.h)
    }
    c.save();
    if(art.citadel)for(let i=0;i<8;i++)draw(art.citadel,tau*(i+.12)/8,42,5+(i%2)*1.2,0,.96);
    if(art.tower){
      for(let i=0;i<36;i++){
        const j=(i*29+zone)%7;
        const tower=art.tower[j<4?j:j-4];
        draw(tower,tau*(i+.19)/36,55+7*sin(i*2.83),tower.h*.5-13,0,.82)
      }
    }
    if(art.sluice){
      for(let i=0;i<10;i++)draw(art.sluice,tau*i/10,zone===1?51.7:45.7,zone===1?2.3:1.3,0,zone===1?.75:.72)
    }
    if(art.press){
      for(let i=0;i<8;i++){
        const a=tau*(i+.22)/8;
        draw(art.press,a,41.5,4.5,0,.96);
        draw(art.ram,a,41.36,7.08+1.27*sin(1.6*t+i*1.85)-1.84*shock)
      }
    }
    function rotors(n,r,y,rate){
      for(let i=0;i<n;i++)draw(art.rotor,tau*(i+.5)/n,r,y,(i%2?1:-1)*(t+drive*3)*rate+i*.3)
    }
    if(zone===2)rotors(3,44,6.58,.23);
    if(art.trestle)for(let i=0;i<36;i++)draw(art.trestle,tau*i/36+.072,41.4,-3.71);
    if(art.rail){
      const highway=!!art.car;
      for(let i=0;i<36;i++)draw(art.rail,tau*i/36,highway?40.5:41.4,highway?1.55:2.32);
    }
    if(art.car){
      for(let k=0;k<2;k++)for(let i=0;i<7;i++){
        const a=tau*(i+.27+.22*sin(i*2.8+k))/7-(k?.71:-.52)*(t+drive);
        draw(art.car[i%2],a,k?39.7:41.34,2.6)
      }
    }
    if(zone===3)rotors(5,39.56,2.39,.48);
    if(art.train){
      for(let i=0;i<3;i++)for(let j=0;j<8;j++){
        draw(art.train[j<2?0:1+j%3],tau*i/3+j*.163-(t+drive*.55)*.65,41.38,4.51)
      }
    }
    for(let i=0;i<12;i++)draw(art.bank,tau*(i+.41)/12,40.2,-1.85+(i%3)*1.12,0,.93);
    c.restore()
  }
  // Local x follows the tangent, y points up. Project each emitter behind
  // the floor and fighters so even a low, close angle never covers a hit.
  perimeter(c,zone,opacity,travel){
    if(opacity<=0)return;
    const m=this.vp.elements,w=c.canvas.width*.5,h=c.canvas.height*.5;
    const t=this.clock,shock=this.impact,y=travel-.8;
    const lamp=steel[zone][2];
    this.scenery(c,zone,opacity,travel);
    function glow(x,y,r,tint){
      const g=c.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,tint+'ad');g.addColorStop(.32,tint+'4b');g.addColorStop(1,tint+'00');
      c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
    }
    function stroke(color,width){c.strokeStyle=color;c.lineWidth=width;c.stroke()}
    c.save();c.lineCap='round';c.lineJoin='round';
    for(let i=0;i<12;i++){
      const seed=i*2.391,phase=t*2.7+seed;
      const theta=tau*(i+(zone===1?.5:.14+.12*sin(seed)))/12,s=sin(theta),q=cos(theta);
      const radius=zone===1?26:24+4*sin(seed),x=radius*s,z=-radius*q;
      const d=m[3]*x+m[7]*y+m[11]*z+m[15];
      if(d<10)continue;
      const u=(m[0]*x+m[4]*y+m[8]*z+m[12])/d,v=(m[1]*x+m[5]*y+m[9]*z+m[13])/d;
      const size=this.camera.projectionMatrix.elements[5]/d;
      if(abs(u)>1+size*9*h/w||v>1+size*12||v< -1-size*14)continue;
      const face=(radius-this.eye.x*s+this.eye.z*q)/d;
      if(face<=.2)continue;
      const dw=m[3]*q+m[11]*s;
      c.setTransform(w*(m[0]*q+m[8]*s-u*dw)/d,-h*(m[1]*q+m[9]*s-v*dw)/d,
        w*(m[4]-u*m[7])/d,-h*(m[5]-v*m[7])/d,w*(1+u),h*(1-v));
      const alpha=opacity*min(1,(face-.2)*2,(d-10)*.13)*(.73+.16*cos(seed)+.1*shock);
      c.globalAlpha=alpha;
      if(zone===1||zone===3){
        // Extend the nozzles down the canyon wall for oblique camera views.
        const lip=zone===1?-1:-.35,r=zone===1?1.17:.7;
        const body=c.createLinearGradient(-r,0,r,0);
        body.addColorStop(0,'#0a1320');body.addColorStop(.4,steel[zone][1]);body.addColorStop(1,'#08101b');
        c.fillStyle=body;c.fillRect(-r,-12,2*r,12+lip);
        c.fillStyle='#0c101c';c.fillRect(-r-.15,lip-.56,2*r+.3,.56);
        c.fillStyle=lamp;c.fillRect(-r-.15,lip-.18,2*r+.3,.18);
      }
      if(zone===0){
        // A grounded lightning rod catches occasional forks from the storm.
        c.fillStyle='#142345';c.fillRect(-.13,-12,.26,14.6);
        c.fillStyle=lamp;c.fillRect(-.06,1.63,.12,1.06);
        const charge=min(1,shock*(.8+.37*cos(seed))+max(0,sin(.92*t+seed))**52);
        glow(0,2.7,.63+charge*2,lamp);
        if(charge<.03)continue;
        c.globalAlpha=alpha*charge;
        c.beginPath();c.moveTo(0,2.65);
        const drift=sin(seed+1)*3;
        for(let k=1;k<=14;k++){
          const dx=k*drift/14+.46*sin(k*8+seed+t*13)+.23*sin(k*4+t*9),dy=2.65+k*.74;
          c.lineTo(dx,dy);
          if(k===5){c.lineTo(dx-1.35,dy+.5);c.lineTo(dx-1.7,dy+1.4);c.moveTo(dx,dy)}
        }
        stroke('#706aff55',.41);stroke('#6eefff',.135);stroke('#ffffff',.06);
      }else if(zone===1){
        const plume=6.7+1.1*sin(phase)+.35*cos(8*t+seed)+5.6*shock;
        const spread=4.4+.61*shock;
        // Reuse camera-visible jets between ticks. Stagger updates by vent
        // so that the CPU path doesn't stall on a full ring of flames.
        this.jets??=[];
        if(!this.jets[i]){
          const canvas=make();canvas.width=48;canvas.height=80;
          const ctx=canvas.getContext('2d');
          this.jets[i]={canvas,ctx,image:ctx.createImageData(48,80),tick:-1}
        }
        const jet=this.jets[i],tick=Math.floor(t*30+i*.381);
        if(tick!==jet.tick){
          fireJet(jet.image,t,i);jet.ctx.putImageData(jet.image,0,0);jet.tick=tick
        }
        const level=window.flamelight(t,shock)+.11*cos(t*10+seed);
        c.save();c.globalCompositeOperation='lighter';
        c.globalAlpha=min(1,alpha*level*.78);
        glow(0,plume*.2-1,3.75+shock,'#ff4705');
        glow(0,-1,1.83,'#ff951a');
        c.restore();
        c.save();c.globalAlpha=min(1,alpha*1.38);
        c.translate(-spread*.5,-1);c.scale(1,-1);
        c.drawImage(jet.canvas,0,-plume,spread,plume);c.restore();
      }else if(zone===2){
        const rise=1.63+.43*sin(phase)+1.8*shock;
        for(let j=0;j<2;j++){
          c.beginPath();c.moveTo(-3.1,1.32);
          for(let k=1;k<=24;k++){
            const f=k/24,a=sin(Math.PI*f);
            c.lineTo(6.2*f-3.1,1.32+a*(rise-j*.64+.29*sin(t*5+seed+f*12+j*4)));
          }
          stroke(j?'#5556ff5e':'#43e1ff40',.43);stroke(j?'#9699ff':'#91ffff',.09+.075*shock);
        }
        for(const x of [-3.1,3.1]){
          c.fillStyle='#0e1e48';c.fillRect(x-.23,-12,.46,13.35);
          glow(x,1.35,.91+shock,lamp);
        }
      }else if(zone===5){
        const rise=2.1+shock*2.5,charge=.42+.5*sin(phase)**4;
        glow(0,.2,1.2+shock,'#ff536e');
        for(let j=0;j<2;j++){
          c.globalAlpha=alpha*charge;c.beginPath();c.moveTo(-2.8,.2);
          for(let k=1;k<=18;k++){const f=k/18;c.lineTo(5.6*f-2.8,.2+sin(Math.PI*f)*rise+sin(k*8.7+j+t*14)*.28);}
          stroke('#e7438266',.45);stroke(j?'#e0edff':'#ff8cb4',.11);
        }
      }else if(zone===3){
        // Pressure lifts the outer fan of water. Thin ribbons break into spray.
        const height=2.9+.51*sin(phase)+2.3*shock;
        glow(0,height*.62,height*.6,'#adfaff');
        for(let j=-2;j<=2;j++){
          const peak=height*(1-.081*j*j),reach=j*1.5+.28*sin(phase+j);
          c.beginPath();c.moveTo(0,-.35);c.quadraticCurveTo(reach*.5,2*peak+.35,reach,-.35);
          stroke('#67eaff64',.29);stroke('#e2fffc',.066);
          const f=(1+t*.93+j*.13+seed)%1;
          c.fillStyle='#ffffff';c.fillRect(reach*f,4*f*(1-f)*(peak+.85)-.35,.105,.17);
        }
      }else{
        for(let j=0;j<18;j++){
          const f=(t*(.19+.04*(j%3))+j*.613+seed)%1,slope=1.2+.81*sin(j*6.9+seed);
          const px=(f-.45)*12,py=5+4*sin(j*1.84+seed)-f*slope*2;
          c.globalAlpha=alpha*sin(Math.PI*f)*(.74+.24*shock);
          c.beginPath();c.moveTo(px,py);c.lineTo(px+.2+.48*shock,py-.045*slope);stroke('#edfaff',.075+.053*(j%3));
        }
      }
      // Embers rise from the furnace. Brake sparks fan out along the track.
      if(zone===1||zone===4){
        const train=zone===4;
        if(train){c.globalAlpha=alpha;glow(0,.9,.7+shock,'#ff700f')}
        for(let j=0;j<11;j++){
          const f=(t*(train?1.45:.55+.19*sin(j+seed))+j*.618+seed)%1;
          const dx=(train?4.4:2)*cos(j*5.3+seed),dy=3.35+1.3*sin(j*7)+2*shock;
          const px=train?dx*f:dx*(.43+f)+.28*sin(j+5*f+phase);
          const py=train?.93+f*(dy-4*f):.14+f*(2.17*dy+1.78);
          c.globalAlpha=min(1,alpha*(1-f*f)*(train?.78+.22*shock:1.24+.36*shock));
          c.beginPath();c.moveTo(px,py);c.lineTo(px+.081*dx,py+(train?.078*(dy-8*f):.12+.08*sin(seed+j)));
          stroke(j%2?'#ff9637':'#fff2a2',train?.115:.082+.036*sin(seed+j*1.33));
        }
      }
    }
    c.restore();
  }
  sky(camera,zone,menu,c=this.ctx){
    const w=c.canvas.width,h=c.canvas.height,image=this.image(zone);
    const outgoing=this.dual&&zone===this.previous.zone;
    if(!outgoing&&this.lateSky&&this.lateSky.to!==zone)this.lateSky=null;
    const from=outgoing?undefined:this.flow?.from??this.lateSky?.from,old=from!==undefined&&this.image(from);
    let f=!this.dual&&old?.naturalWidth?(this.flow?.mix??1):1;
    // If a network decode runs past the slam, keep orbiting the original
    // panorama until the next one is available, then ease it into place.
    if(old?.naturalWidth&&!image.naturalWidth){
      this.lateSky??={from,to:zone,start:null};f=0;
    }else if(!outgoing&&this.lateSky){
      this.lateSky.start??=this.clock;
      const u=min(1,max(0,(this.clock-this.lateSky.start)*4));
      f=min(f,u*u*(3-2*u));
      if(u===1)this.lateSky=null;
    }
    c.fillStyle=steel[f<1?from:zone][0];c.fillRect(0,0,w,h);
    if(f<1)this.panorama(camera,old,menu,1,c);
    if(f>0&&image.naturalWidth)this.panorama(camera,image,menu,f,c);
    if(f===1&&!image.naturalWidth)return;
    const g=c.createLinearGradient(0,0,0,h);
    g.addColorStop(0,menu?'#0a0b1c23':'#050c2164');
    g.addColorStop(.48,menu?'#0a0b1c46':'#050c2190');
    g.addColorStop(1,'#05091add');c.fillStyle=g;c.fillRect(0,0,w,h);
    if(!menu){
      const track=this.flow?.track;
      if(f<1)this.perimeter(c,from,1-f,track?.[3]??0);
      this.perimeter(c,zone,f,track?.[outgoing?3:4]??0);
      this.atmosphere(camera,zone,c);
    }
  }
  receiver(k,a,b,c,d){
    // Same triangle diagonals and live elevations as the visible deck,
    // sampled at four times its mesh frequency instead of per screen pixel.
    const sh=this.keyMap,base=((k/stride)|0)*K*S+(k%stride)*K;
    let active=0;
    for(let j=0;j<=K;j++)for(let i=0;i<=K;i++){
      const u=i/K,v=j/K;
      const bend=(k&1)?max(0,u+v-1):min(u,v);
      const y=a.y+u*(b.y-a.y)+v*(c.y-a.y)+bend*(d.y-b.y-c.y+a.y);
      const q=keyShade(sh,a.x+u*step,a.z+v*step,y);
      sh.shade[base+j*S+i]=q;active+=q;
    }
    return active>0;
  }
  reflect(buf){
    const source=buf.pixels,depth=buf.depth,W=buf.w,H=buf.h;
    const c=this.camera.matrixWorld.elements,eye=this.eye;
    const target=this.mirror,coverage=this.mirrorOpacity,test=this.mirrorDepth;
    coverage.fill(0);test.fill(0);
    const a=this.models[0]?.root.visible?this.bots[0]:null,b=this.models[1]?.root.visible?this.bots[1]:null;
    if(!a&&!b)return false;
    const dual=this.dual,oldStrength=dual?mirrorGain[this.previous.zone]:0;
    const strength=!dual&&this.flow?mirrorGain[this.flow.from]*(1-this.flow.mix)+mirrorGain[this.zone]*this.flow.mix:mirrorGain[this.zone];
    if(dual)dual.mirrorOpacity.fill(0);
    const skip= W*H>400000 ? 4 : W*H>160000 ? 3 : 2;
    let seen=false;
    for(let y=1;y<H;y+=skip){
      const vy=(y-buf.cy)/buf.sy,px=c[4]*vy-c[8],py=c[5]*vy-c[9],pz=c[6]*vy-c[10];
      for(let x=1,i=y*W+1;x<W;x+=skip,i+=skip){
        if(!depth[i])continue;
        const d=1/depth[i],vx=(x-buf.cx)/buf.sx;
        const dx=(px+c[0]*vx)*d,dz=(pz+c[2]*vx)*d,wx=eye.x+dx,wz=eye.z+dz;
        const da=a?(wx-a.x)**2+(wz-a.z)**2:1e4,db=b?(wx-b.x)**2+(wz-b.z)**2:1e4;
        const actor=da<db?a:b;
        if(!actor||min(da,db)>18*actor.size*actor.size)continue;
        // The camera ray to the mirrored point meets the local support
        // plane at this fraction. The moving deck also clips the result.
        const plane=actor.ground??0,altitude=eye.y-plane,up=altitude+(py+c[1]*vx)*d;
        if(up<=0||altitude<.04||up>actor.size*6.8)continue;
        const f=altitude/(altitude+up);
        const rx=eye.x+dx*f,rz=eye.z+dz*f;
        const u=(rx+radius)*mirrorScale,v=(rz+radius)*mirrorScale;
        if(u<0||v<0||u>=mirrorSide-1||v>=mirrorSide-1)continue;
        const slot=(v|0)*mirrorSide+(u|0);
        const fade=1-up/(actor.size*6.8),opacity=strength*fade;
        const z=depth[i]*f;
        for(let k=0;k<4;k++){
          const j=slot+(k&1)+(k>>1)*mirrorSide;
          if(test[j]>=z)continue;
          test[j]=z;target[j]=source[i];coverage[j]=opacity;
          if(dual)dual.mirrorOpacity[j]=oldStrength*fade;
        }
        seen=true;
      }
    }
    // One low-resolution material blur suppresses hard square samples.
    // Empty texels contribute opacity only, keeping the reflection clean.
    if(seen){
      this.blurMirror(this,this.levels.finish,!dual&&this.flow&&this.previous?.levels.finish);
      if(dual)this.blurMirror(dual,this.previous.levels.finish)
    }
    return seen;
  }
  blurMirror(layer,finish,prior){
    const coverage=layer.mirrorOpacity,tint=layer.wetTint,alpha=layer.wetMask,target=this.mirror;
    alpha.fill(0);
    for(let k=mirrorSide+1;k<mirrorCount-mirrorSide-1;k++){
      if(!coverage[k])continue;
      const x=k-mirrorSide,y=k+mirrorSide,center=target[k];
      const a=mix(coverage[k-1]?target[k-1]:center,coverage[k+1]?target[k+1]:center,128);
      const b=mix(coverage[x]?target[x]:center,coverage[y]?target[y]:center,128);
      const r=prior?prior[k]+this.flow.mix*(finish[k]-prior[k]):finish[k];
      const w=3.6-3.26*r,blur=60+194*r;
      tint[k]=mix(center,mix(a,b,128),blur|0);
      alpha[k]=(1.52-1.36*r)*(coverage[k]*w+coverage[k-1]+coverage[k+1]+coverage[x]+coverage[y])/(4+w);
    }
  }
  drawFloor(buf){
    const grid=this.grid,m=this.vp.elements,terrain=this.terrain,flow=this.flow,dual=this.dual;
    const hw=buf.w*.5,hh=buf.h*.5,near=buf.near;
    const current=dual&&flow.dest||terrain,prior=dual&&flow.old?.terrain||terrain;
    const hit=current.lastHit,age=hit?max(0,1-hit.age):0,wave=current.waves?.[current.waves.length-1];
    const oldHit=prior.lastHit,oldAge=oldHit?max(0,1-oldHit.age):0,oldWave=prior.waves?.[prior.waves.length-1];
    this.buffer=buf;
    if(dual){
      dual.incoming.pixels.fill(0);dual.outgoing.pixels.fill(0);dual.depth.fill(0);
    }
    // Sample the same height field that supports the fighter's feet and throws.
    for(let k=0;k<grid.length;k++){
      const v=grid[k],x=v.x,z=v.z;
      const r2=x*x+z*z;
      const y=v.y=r2>=lip2?0:terrain.height(x,z)*min(1,(lip2-r2)/9);
      v.cx=m[0]*x+m[4]*y+m[8]*z+m[12];
      v.cy=m[1]*x+m[5]*y+m[9]*z+m[13];
      v.w=m[3]*x+m[7]*y+m[11]*z+m[15];
      // Homogeneous clip planes work even for tiles crossing the camera.
      const w=v.w+1e-6;
      v.clip=(v.cx< -w?1:0)|(v.cx>w?2:0)|(v.cy< -w?4:0)|(v.cy>w?8:0)|
             (w<near?16:0)|(v.w>buf.far+1e-6?32:0);
    }
    // Cull only when all four corners lie outside the same plane. Keep
    // the neighboring vertices needed by the bloom kernel at frame edges.
    const cells=this.cells,needed=this.needed;
    let count=0;
    needed.fill(0);
    for(let j=0;j<N;j++){
      let first=N,last=-1;
      for(let i=0;i<N;i++){
        const k=j*stride+i,a=grid[k];
        if(a.clip&grid[k+1].clip&grid[k+stride].clip&grid[k+stride+1].clip)continue;
        const x=a.x+step*.5,z=a.z+step*.5;
        if(x*x+z*z>(radius+step*.71)**2)continue;
        cells[count++]=k;
        first=min(first,i);last=i;
      }
      if(last<0)continue;
      const left=max(0,first-1),right=min(stride,last+3);
      for(let row=max(0,j-1);row<=min(N,j+2);row++)
        needed.fill(1,row*stride+left,row*stride+right);
    }
    if(!count)return;
    this.reflected=this.reflect(buf);
    const fireLevel=(this.zone===1||flow?.from===1)?window.flamelight(this.clock,this.impact):0;
    for(let k=0;k<grid.length;k++){
      if(!needed[k])continue;
      const v=grid[k];
      // One shared world-space sample per visible vertex, including the
      // clipped rim and neighbors feeding the deck's bloom kernel.
      const amount=v.blend=flow&&!dual?min(1,max(0,flow.at(v.x,v.z))):1;
      if(k<=N||k>=N*stride||k%stride===0||k%stride===N){
        v.light=this.emission[k]=0;
        if(dual)v.oldLight=dual.emission[k]=0;
      }else{
        const l=grid[k-1].y,r=grid[k+1].y,b=grid[k-stride].y,f=grid[k+stride].y;
        const dx=(r-l)/step*.5,dz=(f-b)/step*.5;
        const invN=1/Math.sqrt(1+dx*dx+dz*dz);
        const sun=(.75+.46*dx-.49*dz)*invN;
        let highlight=steelHighlight(v,dx,dz,invN,this.eye,this.levels);
        // Opposed pairs preserve unoccluded tilted planes, shading only
        // recessed plate joints and the base of a raised jack.
        // Secondary, wider horizons pick up a raised platform's base
        // without darkening flat plates or convex edges.
        let horizon=0;
        if(k>3*stride&&k<(N-2)*stride&&k%stride>=3&&k%stride<=N-3){
          const sx=3*step*dx,sz=3*step*dz;
          horizon=max(0,grid[k-3].y-v.y+sx)+max(0,grid[k+3].y-v.y-sx)
              +max(0,grid[k-3*stride].y-v.y+sz)+max(0,grid[k+3*stride].y-v.y-sz)
        }
        const occlusion=min(1.15,max(0,l+r-2*v.y)+max(0,b+f-2*v.y)+min(.41,horizon*.15));
        const glint=fireLevel?furnaceGlint(v,dx,dz,invN,this.eye,fireLevel):0;
        let pulse=glow(v,this.zone,this.clock,hit,age,wave)+(this.zone===1?glint:0);
        // Only actual light sources seed bloom. White paint, armor glints
        // and refracted water highlights are deliberately absent.
        let source=emission(v,this.zone,pulse);
        const base=(sun-.75)*148-occlusion*67+v.y*7;
        if(dual||amount<1){
          const old=glow(v,flow.from,this.clock,oldHit,oldAge,oldWave)+(flow.from===1?glint:0);
          const oldHighlight=steelHighlight(v,dx,dz,invN,this.eye,this.previous.levels);
          if(dual){
            dual.emission[k]=emission(v,flow.from,old);
            v.oldLight=max(-127,min(168,base+old+oldHighlight));
          }else{
            source=source*amount+emission(v,flow.from,old)*(1-amount);
            pulse=pulse*amount+old*(1-amount);
            highlight=highlight*amount+oldHighlight*(1-amount);
          }
        }
        this.emission[k]=source;
        v.light=max(-127,min(168,base+pulse+highlight));
      }
    }
    // Small separable tent kernel on the deck mesh, with a bounded shoulder.
    // Fighter lamps already bloom in the lens overlay.
    const lum=this.emission;
    for(let k=0;k<grid.length;k++){
      const v=grid[k];
      if(!needed[k]||v.w<near)continue;
      if(k>stride&&k<grid.length-stride-1){
        v.light+=bloom(lum,k);
        if(dual)v.oldLight+=bloom(dual.emission,k);
      }
      project(v,hw,hh);
    }
    const list=this.nearby;
    for(let index=0;index<count;index++){
      const k=cells[index],a=grid[k],b=grid[k+1],c=grid[k+stride],d=grid[k+stride+1];
      const x=a.x+step*.5,z=a.z+step*.5;
      let n=0;
      for(let u=0;u<this.marks.length;u++){
        const mark=this.marks[u],dx=x-mark.x,dz=z-mark.z;
        if(dx*dx+dz*dz<mark.bound)list[n++]=mark;
      }
      this.count=n;this.shadowCell=this.receiver(k,a,b,c,d);
      // The odd vertex stride keeps alternating diagonals on rising domes.
      if(k&1){this.triangle(a,b,c);this.triangle(c,b,d)}
      else{this.triangle(a,b,d);this.triangle(a,d,c)}
    }
  }
  triangle(a,b,c){
    const buf=this.buffer,near=buf.near;
    if(a.w>=near&&b.w>=near&&c.w>=near){this.span(a,b,c);return}
    if(a.w<near&&b.w<near&&c.w<near)return;
    // Put the isolated vertex first, then clip the two crossing edges.
    if((a.w<near)===(b.w<near)){const q=c;c=a;a=q}
    else if((a.w<near)===(c.w<near)){const q=b;b=a;a=q}
    const hw=buf.w*.5,hh=buf.h*.5;
    if(a.w>=near){
      this.span(a,cut(a,b,this.clips[0],near,hw,hh),cut(a,c,this.clips[1],near,hw,hh));
    }else{
      const p=cut(b,a,this.clips[0],near,hw,hh),q=cut(c,a,this.clips[1],near,hw,hh);
      this.span(p,b,c);this.span(p,c,q);
    }
  }
  span(a,b,c){
    const buf=this.buffer,W=buf.w,H=buf.h;
    if(b.sy<a.sy){const p=a;a=b;b=p}
    if(c.sy<b.sy){const p=b;b=c;c=p}
    if(b.sy<a.sy){const p=a;a=b;b=p}
    const ax=a.sx,ay=a.sy,bx=b.sx,by=b.sy,cx=c.sx,cy=c.sy;
    const y0=max(0,Math.ceil(ay)),y1=min(H,Math.ceil(cy));
    if(y0>=y1||min(ax,bx,cx)>=W||max(ax,bx,cx)<0)return;
    const area=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay);
    if(abs(area)<1e-7)return;
    const A=(cy-ay)/area,B=(ay-by)/area,C=(ax-cx)/area,E=(bx-ax)/area;
    const dw=(b.iw-a.iw)*A+(c.iw-a.iw)*B,dwy=(b.iw-a.iw)*C+(c.iw-a.iw)*E;
    const du=(b.ix-a.ix)*A+(c.ix-a.ix)*B,duy=(b.ix-a.ix)*C+(c.ix-a.ix)*E;
    const dv=(b.iz-a.iz)*A+(c.iz-a.iz)*B,dvy=(b.iz-a.iz)*C+(c.iz-a.iz)*E;
    const dl=(b.l-a.l)*A+(c.l-a.l)*B,dly=(b.l-a.l)*C+(c.l-a.l)*E;
    const top=ay<by?(bx-ax)/(by-ay):0,bottom=by<cy?(cx-bx)/(cy-by):0,long=(cx-ax)/(cy-ay);
    const texels=max(abs(du-a.x*dw),abs(dv-a.z*dw),.47*abs(duy-a.x*dwy),.47*abs(dvy-a.z*dwy))*unit/a.iw;
    const mip=texels<1.65?0:texels<3.3?1:texels<6.6?2:texels<13.2?3:4;
    // Most triangles see only one arena. Fetch both prefiltered materials
    // only at the moving front, with the same perspective correction as UV.
    const old=this.previous,dual=this.dual,unreached=old&&!dual&&!a.blend&&!b.blend&&!c.blend;
    const edge=old&&!dual&&!unreached&&(a.blend<1||b.blend<1||c.blend<1);
    // In dual mode interpolate outgoing light in place of the fallback's
    // local blend. The liquid compositor controls the reveal instead.
    const basis=dual?a.ol:a.bw,db1=(dual?b.ol:b.bw)-basis,db2=(dual?c.ol:c.bw)-basis;
    const db=db1*A+db2*B,dby=db1*C+db2*E;
    const tex=(unreached?old.levels:this.levels)[mip],size=D>>mip,scale=size/span,mid=size*.5;
    const prev=(edge||dual)&&old.levels[mip],fromLed=(edge||dual)&&neon[old.zone];
    const depth=dual?dual.depth:buf.depth,pixels=dual?dual.incoming.pixels:buf.pixels;
    const shadeMap=this.shadowCell?this.keyMap.shade:null;
    const n=this.count,decals=this.nearby,led=neon[unreached?old.zone:this.zone];
    const filter=texels<.75;
    const reflection=this.wetTint,weight=this.wetMask;
    const reflect=this.reflected&&texels<7;
    for(let y=y0;y<y1;y++){
      const r=y-ay,x0=ax+r*long,x1=y<by?ax+r*top:bx+(y-by)*bottom;
      const start=max(0,Math.ceil(min(x0,x1))),stop=min(W,Math.ceil(max(x0,x1)));
      const d=start-ax;
      let iw=a.iw+d*dw+r*dwy,u=a.ix+d*du+r*duy,v=a.iz+d*dv+r*dvy,l=a.l+d*dl+r*dly;
      const blend=basis+d*db+r*dby;
      for(let k=y*W+start,end=y*W+stop;k<end;k++,iw+=dw,u+=du,v+=dv,l+=dl){
        if(iw<=depth[k])continue;
        const w=1/iw,x=u*w,z=v*w;
        if(x*x+z*z>=radius2)continue;
        const tx=x*scale+mid,ty=z*scale+mid;
        const idx=(ty|0)*size+(tx|0);
        let pixel=filter?sample(tex,size,tx,ty):tex[idx]|0,light=led;
        const level=l*w;
        if(edge){
          const f=max(0,min(256,((blend+(k-start-y*W)*db)*w)*256+.5))|0;
          pixel=mix(filter?sample(prev,size,tx,ty):prev[idx],pixel,f);
          if(level>44)light=mix(fromLed,led,f);
        }
        const shade=shadeMap?readShade(shadeMap,x,z):0;
        if(shade)pixel=mix(pixel,black,shade);
        pixel=illuminate(pixel,level,light);
        let past=0;
        if(dual){
          past=filter?sample(prev,size,tx,ty):prev[idx];
          if(shade)past=mix(past,black,shade);
          past=illuminate(past,(blend+(k-start-y*W)*db)*w,fromLed);
          // Keep hidden deck samples for refraction. The untouched actor
          // image becomes a cutout, with the combined depth for eye glows.
          if(iw>buf.depth[k]){buf.pixels[k]=0;buf.depth[k]=iw}
        }
        if(reflect){
          const ix=((z+radius)*mirrorScale|0)*mirrorSide+((x+radius)*mirrorScale|0);
          if(weight[ix])pixel=mix(pixel,reflection[ix],weight[ix]);
          if(dual&&dual.wetMask[ix])past=mix(past,dual.wetTint[ix],dual.wetMask[ix]);
        }
        for(let j=0;j<n;j++){
          pixel=decal(pixel,decals[j],x,z);
          if(dual)past=decal(past,decals[j],x,z);
        }
        if(dual)dual.outgoing.pixels[k]=past;
        pixels[k]=pixel;depth[k]=iw;
      }
    }
  }
  render(camera,stageIndex,models,bots,t,extras=[],hazards=[],menu=false,terrain=null,flow=null,impact=0){
    if(!this.w)this.resize(this.canvas.width,this.canvas.height);
    this.flow=flow&&flow.from!==stageIndex&&!flow.liquid?.done?flow:null;
    this.impact=impact;
    this.drive=(this.drive||0)+impact*1.48*min(.12,max(0,t-(this.clock??t)));
    if(!this.flow)this.previous=null;
    else if(this.previous?.zone!==flow.from){
      this.previous={zone:flow.from,levels:this.zone===flow.from?this.levels:plate(flow.from)};
    }
    if(this.zone!==stageIndex){
      this.levels=this.pending?.zone===stageIndex?this.pending.levels:plate(stageIndex);
      this.pending=null;this.zone=stageIndex;
    }
    this.terrain=terrain||bots[0]?.terrain||flat;this.clock=t;this.eye=camera.position;this.models=models;this.camera=camera;this.bots=bots;
    this.vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    // Hazard rings and shadows are sampled on the deck itself. They cannot
    // float over a drop or show through a closer piston, robot or broken piece.
    const marks=this.marks;marks.length=0;
    const soles=this.soles??=[];
    for(const h of hazards){
      if(!h||!h.r||!h.active&&!h.warning)continue;
      const pulse=.5+.5*sin(t*26),progress=h.active?1:h.warning;
      marks.push({bot:false,x:h.x,z:h.z,rr:1/(h.r*h.r),limit:1.28,spill:h.active?159:94,bound:(h.r*1.14+.72*step)**2,
        inner:.59*progress*progress,outer:.71*progress*progress,
        col:h.active?hot:warning,opacity:h.active?135+pulse*80:32+pulse*38});
    }
    for(let i=0;i<models.length;i++){
      const obj=models[i]?.root,b=bots[i];
      if(!obj?.visible||!b)continue;
      obj.updateMatrixWorld(true);
      const alt=max(0,(b.y||0)-(b.ground??this.terrain.height(b.x,b.z)));
      if(window.bootPrint)for(let j=0;j<2;j++){
        const v=window.bootPrint(models[i],j,this.terrain,soles[2*i+j]??={sole:true});
        if(!v||!(v.power>.01))continue;
        const edge=(.365+min(.36,.42*v.lift))*v.scale;
        v.halfW=.93*v.width;v.halfL=.92*v.length;
        v.edgeInv=1/(edge*edge);v.strength=101*v.power;
        const extent=Math.sqrt(v.halfW*v.halfW+v.halfL*v.halfL)+edge;
        v.limit=1;v.rr=1/(extent*extent);v.bound=(extent+.72*step)**2;
        marks.push(v);
      }
      const r=(b.size||1)*1.53+.08;
      marks.push({bot:true,x:b.x,z:b.z,rr:1/(r*r),limit:1.73,bound:(1.32*r+.72*step)**2,
        ring:!menu,col:b.side?orange:cyan,opacity:220/(1+alt*.84)});
    }
    // Contact shadows for loose pieces stay on the moving deck. Cull by
    // height and projected size, then restrict the pixel work to nearby cells.
    let count=0;
    for(const extra of extras){
      extra?.updateMatrixWorld?.(true);
      if(!extra||count>=24)continue;
      const size=extra.userData.brickRadius;
      if(!(size>.074))continue;
      const {x,y,z}=extra.position;
      if(x*x+z*z>172)continue;
      const h=max(0,y-this.terrain.height(x,z)-size*.57);
      if(h>1.6)continue;
      const r=size*1.36+.14*h;
      marks.push({bot:true,x,z,rr:1/(r*r),limit:1.73,bound:(1.32*r+.72*step)**2,
        ring:false,opacity:176*(1-h/1.6)/(1+1.6*h)});
      count++;
    }
    const w=this.w,h=this.h,scale=min(1,Math.sqrt((this.flow?.liquid?390000:menu?1440000:768000)/(w*h)));
    const pw=max(1,Math.round(w*scale)),ph=max(1,Math.round(h*scale));
    if(this.actors.width!==pw||this.actors.height!==ph){this.actors.width=pw;this.actors.height=ph}
    const liquid=this.flow?.liquid;
    if(!menu&&liquid?.mixCanvases){
      const layers=this.layers(pw,ph);
      this.sky(camera,this.previous.zone,false,layers.outgoing.ctx);
      this.sky(camera,stageIndex,false,layers.incoming.ctx);
    }else{
      this.releaseLayers();this.sky(camera,stageIndex,menu);
    }
    this.keyMap.depth.fill(-100);this.keyMap.live.fill(0);
    this.keyMap.x=menu?10/18:9/14;this.keyMap.z=menu?-14/18:-6/14;
    window.cpuDraw(this.actors,models,camera,stageIndex,!!menu,extras,this.floorPass);
    if(this.dual)this.composite(liquid);
    else this.ctx.drawImage(this.actors,0,0,w,h);
  }
}
window.SoftStage=SoftStage;
})(THREE);
