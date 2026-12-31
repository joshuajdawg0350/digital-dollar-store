// Brick Bot Beef — software fallback for browsers without a WebGL context.
// Uses the same articulated geometry as WebGL, with a depth-tested scanline pass.
(function(T) {
  'use strict';
  const geometry = new WeakMap(), buffers = new WeakMap();
  const view = new T.Matrix4(), normals = new T.Matrix3();
  const srgb = new Uint8Array(4097);
  for (let i = 0; i <= 4096; ++i) {
    const value = i / 4096;
    srgb[i] = Math.round(255 * (value <= .0031308 ? 12.92 * value : 1.055 * Math.pow(value,1 / 2.4) - .055));
  }
  // Match the linear sRGB -> ACES fit -> output sRGB conversion used in
  // Three r160, including the input and output color transforms.
  const exposure=.89/.6;
  function fit(x){
    x*=exposure;
    return (x*(x+.0245786)-.000090537)/(x*(.983729*x+.432951)+.238081)
  }
  function encode(x){return srgb[Math.max(0,Math.min(4096,x*4096+.5|0))]}
  function film(r,g,b){
    const a=fit(.59719*r+.35458*g+.04823*b);
    const c=fit(.076*r+.90834*g+.01566*b);
    const d=fit(.0284*r+.13383*g+.83777*b);
    const x=encode(1.60475*a-.53108*c-.07367*d);
    const y=encode(-.10208*a+1.10813*c-.00605*d);
    const z=encode(-.00327*a-.07276*c+1.07602*d);
    return le?(0xff000000|(z<<16)|(y<<8)|x):((x<<24)|(y<<16)|(z<<8)|255)
  }
  let stock;
  function stockMips(){
    if(stock)return stock;
    if(!globalThis.brickFinishData)return null;
    const {tile,detail,size}=globalThis.brickFinishData();
    // Normal slopes, linear roughness and occluded pigment travel together.
    // Prefilter them at the same footprint so small marks do not sparkle.
    let dim=size;
    const levels=stock=[];
    for(let j=0;j<7;j++){
      const pixels=new Uint32Array(dim*dim);
      if(!j){
        for(let i=0;i<pixels.length;i++){
          const k=i<<2;
          const grain=(tile[k]-128)*.021+(tile[k+3]-128)*.032;
          const pigment=Math.round(128+grain-tile[k+2]*.123+tile[k+1]*.094-(255-detail[k+3])*.136);
          pixels[i]=pigment|(detail[k+2]<<8)|(detail[k]<<16)|(detail[k+1]<<24)
        }
      }else{
        const prev=levels[j-1],stride=dim*2;
        for(let y=0;y<dim;y++)for(let x=0;x<dim;x++){
          const k=y*2*stride+x*2;
          pixels[y*dim+x]=blend4(prev[k],prev[k+1],prev[k+stride],prev[k+stride+1],8,8)
        }
      }
      levels.push(pixels);dim>>=1
    }
    return levels
  }
  function blend4(a,b,c,d,x,y){
    const w=(16-x)*(16-y),q=x*(16-y),r=(16-x)*y,t=x*y,mask=0x00ff00ff;
    const lo=(((a&mask)*w+(b&mask)*q+(c&mask)*r+(d&mask)*t+0x800080)>>>8)&mask;
    const hi=(((a>>>8)&mask)*w+((b>>>8)&mask)*q+((c>>>8)&mask)*r+((d>>>8)&mask)*t+0x800080)&0xff00ff00;
    return lo|hi
  }
  const le = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1;
  // Weld shared positions independently of normals to avoid transforming a stud
  // corner several times per face. Lighting uses one flat normal per facet.
  function prepare(g) {
    const attr = g.attributes, p = attr.position.array, n = attr.normal.array;
    const rgb = attr.color.array, light = attr.lamp.array, count = p.length / 3;
    let size = 64;
    while (size < count * 2) size *= 2;
    const table = new Int32Array(size), mask = size - 1;
    const pts = new Float32Array(p.length), sh = new Float32Array(count * 7 / 3);
    const faces = new Uint32Array(count * 4 / 3);
    let nc = 0, nv = 0;
    // Fixed-width buckets with equality checks keep construction allocation-light.
    for (let i = 0, j = 0; i < p.length; i += 9, j += 4) {
      for (let k = 0; k < 3; ++k) {
        const a = i + k * 3, x = p[a], y = p[a+1], z = p[a+2];
        let h = (Math.imul(x*131071|0,73856093) ^ Math.imul(y*131071|0,19349663) ^ Math.imul(z*131071|0,83492791)) & mask;
        while (table[h]) {
          const q = table[h] - 1;
          if (pts[q] === x && pts[q+1] === y && pts[q+2] === z) break;
          h = (h + 1) & mask;
        }
        if (!table[h]) {
          table[h] = nv + 1; pts[nv++] = x; pts[nv++] = y; pts[nv++] = z;
        }
        faces[j+k] = table[h] - 1;
      }
    }
    table.fill(0);
    for (let i = 0, j = 3; i < p.length; i += 9, j += 4) {
      const nx = n[i]+n[i+3]+n[i+6], ny = n[i+1]+n[i+4]+n[i+7], nz = n[i+2]+n[i+5]+n[i+8];
      const len = 1 / Math.sqrt(nx*nx + ny*ny + nz*nz || 1);
      const x = Math.fround(nx*len), y = Math.fround(ny*len), z = Math.fround(nz*len);
      const r = rgb[i], green = rgb[i+1], b = rgb[i+2], l = light[i/3];
      let h = (Math.imul(x*2017|0,73856093) ^ Math.imul(y*2017|0,19349663) ^
               Math.imul(z*2017|0,83492791) ^ Math.imul((r+3*green+7*b+l)*257|0,15485863)) & mask;
      while (table[h]) {
        const q = (table[h] - 1) * 7;
        if (sh[q] === x && sh[q+1] === y && sh[q+2] === z &&
            sh[q+3] === r && sh[q+4] === green && sh[q+5] === b && sh[q+6] === l) break;
        h = (h + 1) & mask;
      }
      if (!table[h]) {
        const a = nc * 7; table[h] = ++nc;
        sh[a] = x; sh[a+1] = y; sh[a+2] = z;
        sh[a+3] = r; sh[a+4] = green; sh[a+5] = b; sh[a+6] = l;
      }
      faces[j] = table[h] - 1;
    }
    const uv=new Float32Array(nv);
    // Local-coordinate projection matches the vertex shader, with a periodic
    // positive bias applied later for wrapped texture addressing.
    const scale=512/2.48;
    for(let i=0;i<nv;i+=3){
      const x=pts[i],y=pts[i+1],z=pts[i+2];
      uv[i]=(.85*x-.18*y+.52*z)*scale;
      uv[i+1]=(.35*x+.74*y-.49*z)*scale;
    }
    const result = {relight:new Float32Array(nc*3),uv,pts:pts.slice(0,nv), projected:new Float32Array(nv), sh:sh.slice(0,nc*7), paint:new Uint32Array(nc), faces};
    geometry.set(g,result);
    return result;
  }

  // Local slopes perturb the normal in the tangent plane. Cache how the
  // current key and grazing reflection respond for each distinct facet.
  function response(g,t,m,x,y,z,key,shine){
    const a=-.433-key*x,b=.745-key*y,c=.502-key*z;
    const tx=a*m[0]+b*m[1]+c*m[2],ty=a*m[3]+b*m[4]+c*m[5],tz=a*m[6]+b*m[7]+c*m[8];
    const f=(key>0?.295:.066)/Math.sqrt(m[0]*m[0]+m[1]*m[1]+m[2]*m[2]||1);
    g.relight[t*3]=(.85*tx-.18*ty+.52*tz)*f;
    g.relight[t*3+1]=(.35*tx+.74*ty-.49*tz)*f;
    g.relight[t*3+2]=Math.min(1.3,.1+shine*1.34)
  }
  function illuminate(g,m,mat) {
    const n = g.sh, paint = g.paint;
    const strength = mat.emissiveIntensity, cr = mat.emissive.r * strength, cg = mat.emissive.g * strength, cb = mat.emissive.b * strength;
    const R = mat.color.r, G = mat.color.g, B = mat.color.b;
    const a=m[0],b=m[3],c=m[6],d=m[1],e=m[4],f=m[7],h=m[2],j=m[5],k=m[8];
    for (let i=0,t=0; i<n.length; i+=7,++t) {
      const u=n[i],v=n[i+1],w=n[i+2];
      let x=a*u+b*v+c*w, y=d*u+e*v+f*w, z=h*u+j*v+k*w;
      const inv=1/Math.sqrt(x*x+y*y+z*z||1);
      x*=inv; y*=inv; z*=inv;
      const lamp=n[i+6];
      const key=Math.max(0,-.481*x+.741*y+.469*z);
      const fill=Math.max(0,.778*x+.494*y-.392*z);
      const diffuse=.371+.079*y+key*1.04+fill*.725+lamp;
      let spec=Math.max(0,-.28*x+.432*y+.856*z);
      spec*=spec;spec*=spec;spec*=spec;spec*=spec;spec*=spec;
      let side=Math.max(0,.786*x+.489*y+.377*z);
      side*=side;side*=side;side*=side;side*=side;
      let rim=Math.max(0,1-Math.abs(z));
      rim=.04+.96*rim*rim*rim*rim*rim;
      const glass=.74*spec+.217*side+.018*lamp;
      response(g,t,m,x,y,z,key,glass+rim*.18);
      const wrap=Math.min(1,Math.max(0,.36-key+.31*rim))*.065;
      paint[t]=film(n[i+3]*R*(diffuse+wrap)+cr+glass+rim*.088,
                    n[i+4]*G*(diffuse+wrap)+cg+glass+rim*.149,
                    n[i+5]*B*(diffuse+.052+wrap)+cb+glass+rim*.247);
    }
  }

  // Each rig segment picks up the area lights from its current angle to camera.
  // The thin studio strips slide across the studs and ABS bevels during movement.
  const rigLights = [
    [.014,.665,1,   1,.057,.168,  .092,.21,.57],
    [.146,.563,1,   .71,.815,1,   1,.162,.012],
    [.008,.965,.86, .655,.12,1,   .333,.057,.79],
    [1,.74,.25, .23,.89,1, .07,.36,.33],
    [.56,.87,1, .98,.45,.29, .15,.37,.81]
  ];
  function smooth(x) { return x<=0?0:x>=1?1:x*x*(3-2*x) }
  function illuminateUltra(g,m,mat,zone,mv,eye) {
    const n=g.sh, paint=g.paint, lighting=rigLights[zone] || rigLights[0];
    const strength=mat.emissiveIntensity, cr=mat.emissive.r*strength,cg=mat.emissive.g*strength,cb=mat.emissive.b*strength;
    const R=mat.color.r, G=mat.color.g, B=mat.color.b;
    const a=m[0],b=m[3],c=m[6],d=m[1],e=m[4],f=m[7],h=m[2],j=m[5],k=m[8];
    const ex=eye.x-mv[12],ey=eye.y-mv[13],ez=eye.z-mv[14];
    const inv=1/Math.sqrt(ex*ex+ey*ey+ez*ez||1);
    const vx=ex*inv,vy=ey*inv,vz=ez*inv;
    const wear=mat.userData?.wear||0;
    const gloss=1-.185*wear;
    const lR=lighting[0],lG=lighting[1],lB=lighting[2],rR=lighting[3],rG=lighting[4],rB=lighting[5],groundR=lighting[6],groundG=lighting[7],groundB=lighting[8];
    const forge=zone===1;
    for(let i=0,t=0;i<n.length;i+=7,++t) {
      const u=n[i],v=n[i+1],w=n[i+2];
      let x=a*u+b*v+c*w, y=d*u+e*v+f*w, z=h*u+j*v+k*w;
      const len=1/Math.sqrt(x*x+y*y+z*z||1);
      x*=len;y*=len;z*=len;
      const ndv=x*vx+y*vy+z*vz;

      const rx=2*ndv*x-vx, ry=2*ndv*y-vy, rz=2*ndv*z-vz;
      const facing=Math.max(0,1-Math.max(0,ndv)), fresnel=(.04+.96*facing**5)*(.88-.09*wear);
      const key=Math.max(0,-.433*x+.745*y+.502*z);
      const fill=Math.max(0,.728*x+.466*y+.501*z);
      const lamp=n[i+6],lit=.20+.084*y+key*1.209+fill*.392+lamp;
      const left=Math.max(0,-.892*x+.352*y-.282*z);
      const right=Math.max(0,.876*x+.378*y-.296*z);
      const down=Math.max(0,-.864*y+.18*z);
      const edge=.034+.87*fresnel;
      // Rounded white key light, twin roof strips, lateral neon panels and floor bounce.
      const keyDist=(rx+.523)*(rx+.523)*.95+(ry-.678)*(ry-.678)*2.35+(rz-.501)*(rz-.501)*.63;
      const hot=smooth(1-keyDist*2.98)*.229+smooth(1.63-keyDist*14.6)*.697;
      const crown=smooth((ry-.744)*5.6)*(.165+.59*smooth(1.95-Math.abs(rz-.156)*18)+.385*smooth(1.35-Math.abs(rz+.16)*19));
      const strip=smooth((Math.abs(rx)-.652)*4.15)*(.69*smooth(1.6-Math.abs(rz-.126)*14)+.29*smooth(1.5-Math.abs(rz+.278)*12));
      const glint=smooth((-.768*rx+.522*ry-.365*rz-.875)*9)*.76+smooth((.807*rx+.46*ry-.362*rz-.89)*11)*.695;
      const reflect=gloss*(.48*(hot+crown+glint)+.048*fresnel)+lamp*.02;
      const sideL=.62*(left*left*edge+(rx<0?strip:0));
      const sideR=.62*(right*right*edge+(rx>=0?strip:0));
      const ground=down*down*(forge?.189:.045)+smooth((-ry-.795)*6)*(forge?.205:.072);
      const tintL=.245*left, tintR=.245*right, tintD=down*(forge?.529:.164);
      let red=n[i+3]*R*(lit+tintL*lR+tintR*rR+tintD*groundR)+cr+reflect*.925+sideL*lR+sideR*rR+ground*groundR;
      let green=n[i+4]*G*(lit+tintL*lG+tintR*rG+tintD*groundG)+cg+reflect*.976+sideL*lG+sideR*rG+ground*groundG;
      let blue=n[i+5]*B*(lit+.059+tintL*lB+tintR*rB+tintD*groundB)+cb+reflect*1.055+sideL*lB+sideR*rB+ground*groundB;
      const pigment=Math.max(n[i+3]*R,n[i+4]*G,n[i+5]*B)-Math.min(n[i+3]*R,n[i+4]*G,n[i+5]*B);
      const scatter=.155*smooth((pigment-.05)/.34)*Math.max(0,1-lamp)*(.09+.91*Math.sqrt(fresnel))
        *Math.min(1,Math.max(0,.38+.433*x-.745*y-.502*z));
      if(scatter>0){
        red+=Math.sqrt(n[i+3]*R)*scatter;green+=Math.sqrt(n[i+4]*G)*scatter;blue+=Math.sqrt(n[i+5]*B)*scatter
      }
      response(g,t,m,x,y,z,key,reflect+.38*(sideL+sideR)+fresnel*.14);
      paint[t]=film(red,green,blue);
    }
  }

  // Opposed depth samples cancel the slope of unoccluded planar faces. Reject
  // large discontinuities so two distant robots do not shadow each other.
  function cavity(a,b,z,s) {
    const u=(a-z)*s, v=(b-z)*s;
    if(u+v<=.041||u>3.65||v>3.65)return 0;
    return Math.min(1,(u+v-.041)*1.51)*Math.min(1,(3.65-Math.max(u,v))*.65);
  }
  function dimPixel(px,i,bright) {
    const color=px[i];
    if(!color)return;
    const rgb=le?color:color>>>8;
    const dim=((((rgb&0xff00ff)*bright)>>>8)&0xff00ff)|((((rgb&0xff00)*bright)>>>8)&0xff00);
    px[i]=le?((color&0xff000000)|dim):((dim<<8)|(color&255));
  }
  function occlusion(buf,camera) {
    const zbuf=buf.depth,px=buf.pixels,w=buf.w,h=buf.h;
    const r=Math.max(1,Math.round(h/182)),q=Math.max(2,Math.round(h/82));
    const a=r*w,b=(w-1)*q,c=(w+1)*q;
    // Project the live key into view space, including during a camera orbit.
    // Four pairs of rays sample progressively wider points on the light.
    const m=camera.matrixWorldInverse.elements;
    const xL=-4.4*m[0]+7.6*m[4]+5.7*m[8];
    const yL=-4.4*m[1]+7.6*m[5]+5.7*m[9];
    const zL=-4.4*m[2]+7.6*m[6]+5.7*m[10];
    const len=Math.max(1.5,Math.hypot(xL,yL)),lx=xL/len,ly=-yL/len;
    const offsets=new Int32Array(8),rays=new Float32Array(8);
    for(let j=0;j<8;j++){
      const d=1+q*(1+(j>>1))**2*.117,spread=(j&1?1:-1)*(.35+.13*d);
      offsets[j]=Math.round(d*lx-ly*spread)+Math.round(d*ly+lx*spread)*w;
      rays[j]=d*zL/len/(-buf.sy)
    }
    if(w<=q*2||h<=q*2)return;
    for(let y=q;y<h-q;y+=2){
      const end=y*w+w-q;
      for(let i=y*w+q;i<end;i+=2) {
        const z=zbuf[i];
        if(!z)continue;
        const narrow=96500/(h*z),wide=narrow*.295;
        const v=cavity(zbuf[i-r],zbuf[i+r],z,narrow)+cavity(zbuf[i-a],zbuf[i+a],z,narrow);
        const t=cavity(zbuf[i-b],zbuf[i+b],z,wide)+cavity(zbuf[i-c],zbuf[i+c],z,wide);
        // Trace from the visible surface back toward the large overhead key.
        // Sample between the depth bias and the projected end of the ray.
        const bias=z*z*.010;
        const x=i%w,step=q;
        let shadow=0;
        if(x>step*3&&y>step*3&&x<w-step*3&&y<h-step*3){
          const z1=z+bias,far=z+z*z*.89;
          for(let j=0;j<8;j++){
            const d=zbuf[i+offsets[j]];
            const t=d-z1-z*rays[j];
            if(t>0&&d<far)shadow+=Math.min(1,t*500/(z+.005))*(8.7-.68*j);
          }
        }
        const dark=Math.min(158,38*v+27*t+shadow);
        if(dark<1)continue;
        const bright=256-(dark|0),limit=.9/narrow;
        dimPixel(px,i,bright);
        if(Math.abs(z-zbuf[i+1])<limit)dimPixel(px,i+1,bright);
        if(Math.abs(z-zbuf[i+w])<limit)dimPixel(px,i+w,bright);
        if(Math.abs(z-zbuf[i+w+1])<limit)dimPixel(px,i+w+1,bright);
      }
    }
  }

  function surface(rgb,texel,wear){
    // Neutral grain and incised shadows modulate the original pigment;
    // exposed plastic has a narrow, almost white edge alongside the gouge.
    const scratch=((texel>>>8)*wear)|0;
    const gain=texel&255;
    if(!scratch&&gain<=128){
      if(gain===128)return rgb;
      return 0xff000000|((((rgb&0xff00ff)*gain)>>>7)&0xff00ff)|((((rgb&0xff00)*gain)>>>7)&0xff00);
    }
    const r=Math.min(255,(((rgb&255)*gain)>>7)+scratch);
    const g=Math.min(255,((((rgb>>>8)&255)*gain)>>7)+scratch);
    const b=Math.min(255,((((rgb>>>16)&255)*gain)>>7)+scratch);
    return 0xff000000|(b<<16)|(g<<8)|r
  }

  function raster(g,m,buf,mat,wm) {
    const pts=g.pts, v=g.projected, idx=g.faces, paint=g.paint;
    const sx=buf.sx,sy=buf.sy,cx=buf.cx,cy=buf.cy, near=buf.near,far=buf.far;
    const a=m[0],b=m[4],c=m[8],d=m[12],e=m[1],f=m[5],h=m[9],j=m[13],k=m[2],l=m[6],p=m[10],q=m[14];
    for (let i=0; i<pts.length; i+=3) {
      const x=pts[i],y=pts[i+1],z=pts[i+2],distance=-(k*x+l*y+p*z+q);
      const inv=distance>near&&distance<far ? 1/distance : 0;
      v[i]=cx+sx*(a*x+b*y+c*z+d)*inv;
      v[i+1]=cy+sy*(e*x+f*y+h*z+j)*inv;
      v[i+2]=inv;
    }
    const W=buf.w,H=buf.h,pixels=buf.pixels,depth=buf.depth,uv=g.uv;
    const maps=buf.maps,cutoff=buf.ultra?42:142,wear=mat.userData?.wear||0;
    const bodyScale=mat.userData?.bodyScale||1;
    const floorHeight=mat.userData?.floorY||0;
    const contact=wm[13]-floorHeight<1.4*bodyScale;
    if(contact)for(let i=0;i<pts.length;i+=3)
      uv[i+2]=(wm[1]*pts[i]+wm[5]*pts[i+1]+wm[9]*pts[i+2]+wm[13]-floorHeight)/bodyScale;
    for(let t=0;t<idx.length;t+=4){
      let ia=idx[t],ib=idx[t+1],ic=idx[t+2];
      let ax=v[ia],ay=v[ia+1],bx=v[ib],by=v[ib+1],cx=v[ic],cy=v[ic+1];
      const signed=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);
      if(signed>=-1e-5)continue;
      if(Math.ceil(Math.min(ax,bx,cx))>=Math.max(ax,bx,cx))continue;
      let az=v[ia+2],bz=v[ib+2],cz=v[ic+2];
      if(az===0||bz===0||cz===0)continue;
      // Sort along Y. Interpolate 1/w across each horizontal span.
      let tmp,area=signed;
      if(by<ay){tmp=ia;ia=ib;ib=tmp;tmp=ax;ax=bx;bx=tmp;tmp=ay;ay=by;by=tmp;tmp=az;az=bz;bz=tmp;area=-area}
      if(cy<by){tmp=ib;ib=ic;ic=tmp;tmp=bx;bx=cx;cx=tmp;tmp=by;by=cy;cy=tmp;tmp=bz;bz=cz;cz=tmp;area=-area}
      if(by<ay){tmp=ia;ia=ib;ib=tmp;tmp=ax;ax=bx;bx=tmp;tmp=ay;ay=by;by=tmp;tmp=az;az=bz;bz=tmp;area=-area}
      const start=Math.max(0,Math.ceil(ay)), end=Math.min(H,Math.ceil(cy));
      if(start>=end)continue;
      const upper=by>ay?(bx-ax)/(by-ay):0, lower=cy>by?(cx-bx)/(cy-by):0, span=(cx-ax)/(cy-ay);
      const dx=((bz-az)*(cy-ay)-(cz-az)*(by-ay))/area, dy=((bx-ax)*(cz-az)-(cx-ax)*(bz-az))/area;
      const shadeIndex=idx[t+3],color=paint[shadeIndex];
      const mid=contact?Math.min(uv[ia+2],uv[ib+2],uv[ic+2])*.6+Math.max(uv[ia+2],uv[ib+2],uv[ic+2])*.4:1;
      const base=mid<.52&&le?surface(color,Math.round(99+29*smooth((mid+.03)/.55)),0):color;
      if(maps&&-signed>cutoff&&g.sh[shadeIndex*7+6]<.2){
        textureTri(buf,uv,ia,ib,ic,ax,ay,az,bx,by,bz,cx,cy,cz,area,start,end,dx,dy,span,upper,lower,base,wear,g.relight,shadeIndex*3);
        continue
      }
      for(let y=start;y<end;++y){
        const x0=ax+(y-ay)*span, x1=y<by?ax+(y-ay)*upper:bx+(y-by)*lower;
        const left=Math.max(0,Math.ceil(Math.min(x0,x1))),right=Math.min(W,Math.ceil(Math.max(x0,x1)));
        let z=az+(left-ax)*dx+(y-ay)*dy;
        const stop=y*W+right;
        for(let slot=y*W+left;slot<stop;++slot,z+=dx){
          if(z>depth[slot]){depth[slot]=z;pixels[slot]=base}
        }
      }
    }
  }

  function textureTri(buf,uv,ia,ib,ic,ax,ay,az,bx,by,bz,cx,cy,cz,area,start,end,dx,dy,span,upper,lower,base,wear,relight,si){
    const W=buf.w,pixels=buf.pixels,depth=buf.depth,maps=buf.maps;
    // Perspective-correct UV gradients per triangle, shared by all spans.
    const ua=uv[ia]*az,ub=uv[ib]*bz,uc=uv[ic]*cz;
    const va=uv[ia+1]*az,vb=uv[ib+1]*bz,vc=uv[ic+1]*cz;
    let dUx=((ub-ua)*(cy-ay)-(uc-ua)*(by-ay))/area;
    let dUy=((bx-ax)*(uc-ua)-(cx-ax)*(ub-ua))/area;
    let dVx=((vb-va)*(cy-ay)-(vc-va)*(by-ay))/area;
    let dVy=((bx-ax)*(vc-va)-(cx-ax)*(vb-va))/area;
    const rho=Math.max(Math.abs(dUx-uv[ia]*dx),Math.abs(dUy-uv[ia]*dy),Math.abs(dVx-uv[ia+1]*dx),Math.abs(dVy-uv[ia+1]*dy))/az;
    const lod=rho<1.55?0:rho<3.1?1:rho<6.2?2:rho<12.4?3:rho<24.8?4:rho<49.6?5:6;
    const lightU=relight[si],lightV=relight[si+1],gloss=relight[si+2];
    const factor=1/(1<<lod);const mip=maps[lod],shift=9-lod,mask=(1<<shift)-1;
    const U=ua*factor,V=va*factor;dUx*=factor;dUy*=factor;dVx*=factor;dVy*=factor
    for(let y=start;y<end;++y){
      const x0=ax+(y-ay)*span, x1=y<by?ax+(y-ay)*upper:bx+(y-by)*lower;
      const left=Math.max(0,Math.ceil(Math.min(x0,x1))),right=Math.min(W,Math.ceil(Math.max(x0,x1)));
      let z=az+(left-ax)*dx+(y-ay)*dy;
      const stop=y*W+right;
      let u=U+(left-ax)*dUx+(y-ay)*dUy,vv=V+(left-ax)*dVx+(y-ay)*dVy;
      for(let slot=y*W+left;slot<stop;++slot,z+=dx,u+=dUx,vv+=dVx){
        if(z<=depth[slot])continue;
        const recip=1/z;
        const a=u*recip+4095.5,b=vv*recip+4095.5;
        const i=a&mask,j=(b&mask)<<shift,k=(i+1)&mask,l=(((b|0)+1)&mask)<<shift;
        const sample=blend4(mip[j+i],mip[j+k],mip[l+i],mip[l+k],(a*16)&15,(b*16)&15);
        const norm=(((sample>>>16)&255)-128)*lightU+((sample>>>24)-128)*lightV;
        const glint=(81-((sample>>8)&255))*.38*gloss;
        const grain=((sample&255)-128)*(.83+.43*wear);
        const gain=Math.max(52,Math.min(191,128.5+norm+glint+grain))|0;
        depth[slot]=z;pixels[slot]=surface(base,gain,0)
      }
    }
  }

  function submit(obj,camera,buf) {
    if(!obj.visible)return;
    if(obj.isMesh&&obj.material.visible&&obj.geometry.attributes.lamp){
      const g=geometry.get(obj.geometry)||prepare(obj.geometry);
      view.multiplyMatrices(camera.matrixWorldInverse,obj.matrixWorld);
      normals.getNormalMatrix(buf.ultra?obj.matrixWorld:view);
      if(buf.ultra)illuminateUltra(g,normals.elements,obj.material,buf.zone,obj.matrixWorld.elements,camera.position);
      else illuminate(g,normals.elements,obj.material);
      raster(g,view.elements,buf,obj.material,obj.matrixWorld.elements);
    }
    const children=obj.children;
    for(let i=0;i<children.length;++i)submit(children[i],camera,buf);
  }

  window.cpuDraw=function(canvas,robots,camera,zone=0,ultra=false,extras=[],surfacePass=null) {
    const w=canvas.width,h=canvas.height;
    if(!w||!h)return;
    let buf=buffers.get(canvas);
    if(!buf||buf.w!==w||buf.h!==h){
      const ctx=canvas.getContext('2d',{alpha:true});
      const image=ctx.createImageData(w,h);
      buf={w,h,ctx,image,pixels:new Uint32Array(image.data.buffer),depth:new Float32Array(w*h)};
      buffers.set(canvas,buf);
    }
    const e=camera.projectionMatrix.elements;
    buf.cx=(1-e[8])*.5*w-.5;buf.cy=(1+e[9])*.5*h-.5;
    buf.sx=.5*w*e[0];buf.sy=-.5*h*e[5];buf.near=camera.near;buf.far=camera.far;
    buf.zone=zone;buf.ultra=ultra;buf.maps=le&&(ultra||robots.length||h>=680)?stockMips():null;
    buf.pixels.fill(0);buf.depth.fill(0);
    for(let i=0;i<robots.length;++i)if(robots[i])submit(robots[i].root,camera,buf);
    if(extras)for(let i=0;i<extras.length;++i)if(extras[i])submit(extras[i],camera,buf);
    if(surfacePass)surfacePass(buf);
    if(ultra||robots.length)occlusion(buf,camera);
    buf.ctx.putImageData(buf.image,0,0);return buf;
  };
})(THREE);
