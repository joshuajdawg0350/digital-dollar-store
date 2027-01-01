// Brick Bot Beef — software fallback for browsers without a WebGL context.
// Uses the same articulated geometry as WebGL, with a depth-tested scanline pass.
(function(T) {
  'use strict';
  const geometry = new WeakMap(), buffers = new WeakMap();
  const view = new T.Matrix4(), normals = new T.Matrix3();
  const frustum = new T.Frustum(), projectionView = new T.Matrix4(), center = new T.Vector3();
  const srgb = new Uint8Array(4097);
  for (let i = 0; i <= 4096; ++i) {
    const value = i / 4096;
    srgb[i] = Math.round(255 * (value <= .0031308 ? 12.92 * value : 1.055 * Math.pow(value,1 / 2.4) - .055));
  }
  // Match the linear sRGB -> ACES fit -> output sRGB conversion used in
  // Three r160, including the input and output color transforms.
  const exposure=1.0/.6;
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
  // Decode prelit sRGB deck art to linear light before the same ACES
  // matrix and fit. Memoize exact colors, keeping this off the frame path.
  const decode=new Float32Array(256);
  for(let i=0;i<256;i++){
    const v=i/255;
    decode[i]=v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
  }
  const sourceColors=new Uint32Array(65536),filmColors=new Uint32Array(65536);
  window.cpuToneDeck=function(pixels){
    for(let i=0;i<pixels.length;i++){
      const p=pixels[i];
      if(!p)continue;
      const hash=Math.imul(p,0x9e3779b1)>>>16;
      if(sourceColors[hash]!==p){
        sourceColors[hash]=p;
        const r=le?p&255:p>>>24,g=le?(p>>>8)&255:(p>>>16)&255,b=le?(p>>>16)&255:(p>>>8)&255;
        filmColors[hash]=film(decode[r],decode[g],decode[b]);
      }
      pixels[i]=filmColors[hash];
    }
    return pixels;
  };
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
          const pigment=128+Math.round((tile[k]-128)*.12-(255-detail[k+3])*.18);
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
    const edging=attr.ironEdge?.array;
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
      let r = rgb[i], green = rgb[i+1], b = rgb[i+2], l = light[i/3];
      const edge=edging?.[i/3]||0;
      if(edge&&!l){
        const g=1+(edge>0?.145:.185)*edge, shine=edge>0?.009*edge:0;
        r=Math.fround(g*r+shine);green=Math.fround(g*green+shine);b=Math.fround(g*b+shine);
      }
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
      uv[i]=(.707107*(x+z))*scale;
      uv[i+1]=(.408248*(x-z)+.816497*y)*scale;
    }
    // Keep the plastic finish visible on tiny screens where the complete
    // texture pass would be too costly. This stable local-space modulation
    // follows a brick into the air and is shared by all its coplanar faces.
    // A short distance between opposite sides of an armor element is a
    // low-cost thickness estimate. Reject thick parts, neutral joints and lamps.
    let minX=Infinity,minY=Infinity,minZ=Infinity,maxX=-Infinity,maxY=-Infinity,maxZ=-Infinity;
    for(let i=0;i<nv;i+=3){
      minX=Math.min(minX,pts[i]);maxX=Math.max(maxX,pts[i]);
      minY=Math.min(minY,pts[i+1]);maxY=Math.max(maxY,pts[i+1]);
      minZ=Math.min(minZ,pts[i+2]);maxZ=Math.max(maxZ,pts[i+2]);
    }
    const thin=smooth((.64-Math.min(maxX-minX,maxY-minY,maxZ-minZ))/.43);
    const satin=new Float32Array(nc),grain=new Float32Array(nc),transmission=new Float32Array(nc),offset=new Float32Array(nc*2);
    for(let t=0;t<nc;t++){
      const j=t*7;
      const key=.93*sh[j+3]+1.54*sh[j+4]+1.17*sh[j+5];
      offset[t*2]=(7.19*key%1)*512;offset[t*2+1]=(11.07*key%1)*512;
      const pigment=Math.max(sh[j+3],sh[j+4],sh[j+5])-Math.min(sh[j+3],sh[j+4],sh[j+5]);
      satin[t]=.19*(1-smooth((Math.max(sh[j+3],sh[j+4],sh[j+5])-.032)/.13));
      const saturation=pigment/(Math.max(sh[j+3],sh[j+4],sh[j+5])+.001);
      transmission[t]=sh[j+6]>.001||saturation<.49?0:thin*smooth((pigment-.08)/.32);
      let hash=Math.imul((sh[j]*5077)|0,73856093)^Math.imul((sh[j+1]*2837)|0,19349663)^
        Math.imul((sh[j+2]*7183)|0,83492791)^Math.imul((sh[j+3]+sh[j+4]*5+sh[j+5]*11)*8191|0,1597334677);
      hash=Math.imul(hash^(hash>>>16),0x45d9f3b);
      grain[t]=sh[j+6]>.1?1:1+.012*((hash>>>0)/2147483648-1);
    }
    const bounds={x:(minX+maxX)*.5,y:(minY+maxY)*.5,z:(minZ+maxZ)*.5,
      dx:(maxX-minX)*.5,dy:(maxY-minY)*.5,dz:(maxZ-minZ)*.5};
    // Bake once per facet in the fallback rasterizer. Preserve the three
    // Blender visibility states even for a detached, subdivided fragment.
    const corners=attr.recess,access=new Uint8Array(count);
    if(corners){
      const step=corners.itemSize,arr=corners.array;
      for(let i=0;i<count;i+=3){
         for(let k=0;k<3;k++){
           const bits=k*5;
           access[i+k]=((arr[i*step]>>bits)&31)+((arr[(i+1)*step]>>bits)&31)+((arr[(i+2)*step]>>bits)&31);
         }
      }
    }
    const result = {bounds,access,satin,mill:attr.mill?.array,edging,grain,transmission,offset,relight:new Float32Array(nc*3),uv,pts:pts.slice(0,nv), projected:new Float32Array(nv), sh:sh.slice(0,nc*7), paint:new Uint32Array(nc), faces};
    // The scanline renderer can use the very same tangent normals without
    // a GPU. Keep separate axes at discontinuities, before position welding.
    result.keyDir=new Float32Array(nc*3);
    const basis=result.basis=new Int8Array(count*2);
    const u=result.mill;
    if(u) for(let i=0,j=0,k=0;i<p.length;i+=9,j+=12,k+=6){
      if(u[j+3]<=0)continue;
      const ax=u[j+4]-u[j],ay=u[j+5]-u[j+1],bx=u[j+8]-u[j],by=u[j+9]-u[j+1];
      const det=ax*by-ay*bx;
      if(Math.abs(det)<1e-10)continue;
      for(let c=0;c<3;c++){
        const a=p[i+3+c]-p[i+c],b=p[i+6+c]-p[i+c];
        basis[k+c]=Math.round(127*Math.max(-1,Math.min(1,(a*by-b*ay)/det)));
        basis[k+c+3]=Math.round(127*Math.max(-1,Math.min(1,(b*ax-a*bx)/det)));
      }
    }
    geometry.set(g,result);
    return result;
  }

  // Local slopes perturb the normal in the tangent plane. Cache how the
  // current key and grazing reflection respond for each distinct facet.
  function response(g,t,m,x,y,z,key,shine){
    const a=-.433-key*x,b=.745-key*y,c=.502-key*z;
    const tx=a*m[0]+b*m[1]+c*m[2],ty=a*m[3]+b*m[4]+c*m[5],tz=a*m[6]+b*m[7]+c*m[8];
    const f=(key>0?.295:.066)/Math.sqrt(m[0]*m[0]+m[1]*m[1]+m[2]*m[2]||1);
    g.keyDir[t*3]=tx*f;g.keyDir[t*3+1]=ty*f;g.keyDir[t*3+2]=tz*f;
    g.relight[t*3]=(.707107*(tx+tz))*f;
    g.relight[t*3+1]=(.408248*(tx-tz)+.816497*ty)*f;
    g.relight[t*3+2]=Math.min(1.3,.1+shine*1.34)
  }
  function illuminate(g,m,mat,mv,zone) {
    const now=mat.userData.time||0;
    const glow=zone===1?1+.085*Math.sin(8.1*now)+.052*Math.sin(13.7*now+.5)+.038*Math.sin(21.4*now+2):0;
    const n = g.sh, paint = g.paint;
    const strength = mat.emissiveIntensity, cr = mat.emissive.r * strength, cg = mat.emissive.g * strength, cb = mat.emissive.b * strength;
    const R = mat.color.r, G = mat.color.g, B = mat.color.b;
    const a=m[0],b=m[3],c=m[6],d=m[1],e=m[4],f=m[7],h=m[2],j=m[5],k=m[8];
    const invEye=1/Math.sqrt(mv[12]**2+mv[13]**2+mv[14]**2||1);
    const vx=-mv[12]*invEye,vy=-mv[13]*invEye,vz=-mv[14]*invEye;
    for (let i=0,t=0; i<n.length; i+=7,++t) {
      const u=n[i],v=n[i+1],w=n[i+2];
      let x=a*u+b*v+c*w, y=d*u+e*v+f*w, z=h*u+j*v+k*w;
      const inv=1/Math.sqrt(x*x+y*y+z*z||1);
      x*=inv; y*=inv; z*=inv;
      const lamp=n[i+6];
      const facing=-.481*x+.741*y+.469*z;
      const key=Math.max(0,facing);
      const fill=Math.max(0,.778*x+.494*y-.392*z);
      const diffuse=(.298+.088*y+key*1.23+fill*.74+lamp)*g.grain[t];
      let spec=Math.max(0,-.28*x+.432*y+.856*z);
      spec*=spec;spec*=spec;spec*=spec;spec*=spec;spec*=spec;
      let side=Math.max(0,.786*x+.489*y+.377*z);
      side*=side;side*=side;side*=side;side*=side;
      // Schlick response at the actual joint-to-eye direction. Favor
      // upper and trailing bevels, keeping the edge in the armor color.
      const ndv=x*vx+y*vy+z*vz;
      const grazing=1-Math.min(1,Math.abs(ndv));
      const rim=(.04+.96*grazing*grazing*grazing*grazing*grazing)*
        Math.min(1,Math.max(0,.47+.62*y+.35*Math.abs(x)-.5*ndv))*
        Math.max(0,1-lamp);
      const glass=.27*spec*spec+.109*side*side+.015*lamp+.035*rim;
      const back=glow*(.19*rim+.082*Math.max(0,-y*.85-z*.11)**3);
      response(g,t,m,x,y,z,key,glass+rim*.18);
      // Shallow transmission is tinted by the mould pigment and strongest
      // on the side opposite the key. Thick or emissive parts stay opaque.
      const wrap=.019+.21*g.transmission[t]*Math.max(0,-facing)*(.31+.69*rim);
      paint[t]=film(n[i+3]*R*(diffuse+wrap)+cr+glass+back+rim*(.068+.35*n[i+3]*R),
                    n[i+4]*G*(diffuse+wrap)+cg+glass+.25*back+rim*(.087+.35*n[i+4]*G),
                    n[i+5]*B*(diffuse+.052+wrap)+cb+glass+.022*back+rim*(.117+.35*n[i+5]*B));
    }
  }

  // Each rig segment picks up the area lights from its current angle to camera.
  // The thin studio strips slide across the studs and plastic bevels during movement.
  const rigLights = [
    [.014,.665,1,   1,.057,.168,  .092,.21,.57],
    [.146,.563,1,   .71,.815,1,   1,.162,.012],
    [.008,.965,.86, .655,.12,1,   .333,.057,.79],
    [1,.74,.25, .23,.89,1, .07,.36,.33],
    [.56,.87,1, .98,.45,.29, .15,.37,.81],
    [.91,.09,.27, .11,.65,.99, .21,.16,.35]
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
      const reflect=gloss*(.21*(hot+crown+glint)+.049*fresnel)+lamp*.02;
      const sideL=.21*(left*left*edge+(rx<0?strip:0));
      const sideR=.21*(right*right*edge+(rx>=0?strip:0));
      const ground=down*down*(forge?.189:.045)+smooth((-ry-.795)*6)*(forge?.205:.072);
      const tintL=.245*left, tintR=.245*right, tintD=down*(forge?.529:.164);
      let red=n[i+3]*R*(lit+tintL*lR+tintR*rR+tintD*groundR)+cr+reflect*.925+sideL*lR+sideR*rR+ground*groundR;
      let green=n[i+4]*G*(lit+tintL*lG+tintR*rG+tintD*groundG)+cg+reflect*.976+sideL*lG+sideR*rG+ground*groundG;
      let blue=n[i+5]*B*(lit+.059+tintL*lB+tintR*rB+tintD*groundB)+cb+reflect*1.055+sideL*lB+sideR*rB+ground*groundB;
      const bevel=fresnel*Math.max(0,1-lamp)*Math.min(1,Math.max(0,.42+.64*y-.39*ndv));
      red+=bevel*(.033+.22*n[i+3]*R);
      green+=bevel*(.04+.22*n[i+4]*G);
      blue+=bevel*(.051+.22*n[i+5]*B);
      const scatter=.167*g.transmission[t]*(.13+.87*Math.sqrt(fresnel))
        *Math.max(0,.433*x-.745*y-.502*z);
      if(scatter>0){
        red+=Math.sqrt(n[i+3]*R)*scatter;green+=Math.sqrt(n[i+4]*G)*scatter;blue+=Math.sqrt(n[i+5]*B)*scatter
      }
      response(g,t,m,x,y,z,key,reflect+.38*(sideL+sideR)+fresnel*.14);
      paint[t]=film(red,green,blue);
    }
  }

  // Depth is reciprocal distance, so opposing samples cancel planar
  // tilt exactly. Require the same actor on both sides, including when an
  // individual flying brick crosses the other fighter's silhouette.
  function cavity(buf,i,r,z,id,scale) {
    const ids=buf.actor;
    if(ids[i-r]!==id||ids[i+r]!==id)return 0;
    const a=buf.depth[i-r]-z,b=buf.depth[i+r]-z,signal=(a+b)*scale;
    if(signal<=.048)return 0;
    const jump=Math.max(Math.abs(a),Math.abs(b))*scale;
    if(jump>=4.65)return 0;
    return Math.min(1,(signal-.048)*1.22)*Math.min(1,(4.65-jump)*.48);
  }
  function shadeBlock(buf,i,id,z,limit,dark){
    if(dark<1)return;
    const ids=buf.actor,px=buf.pixels,depth=buf.depth,w=buf.w;
    const gain=256-(dark|0);
    dimPixel(px,i,gain);
    if(ids[i+1]===id&&Math.abs(z-depth[i+1])<limit)dimPixel(px,i+1,gain);
    if(ids[i+w]===id&&Math.abs(z-depth[i+w])<limit)dimPixel(px,i+w,gain);
    if(ids[i+w+1]===id&&Math.abs(z-depth[i+w+1])<limit)dimPixel(px,i+w+1,gain);
  }
  function dimPixel(px,i,bright) {
    const color=px[i];
    if(!color)return;
    const rgb=le?color:color>>>8;
    const dim=((((rgb&0xff00ff)*bright)>>>8)&0xff00ff)|((((rgb&0xff00)*bright)>>>8)&0xff00);
    px[i]=le?((color&0xff000000)|dim):((dim<<8)|(color&255));
  }
  // A fixed fan of rays projects the key through the active camera. Reuse
  // depth from the actor pass, before the deck or any lens layers are added.
  function projectKey(buf,camera,q,studio){
    const offsets=buf.offsets??=new Int32Array(8),rays=buf.rays??=new Float32Array(8);
    const m=camera.matrixWorldInverse.elements,a=studio?-10:-13.5,b=studio?18:21,c=studio?14:9;
    const x=a*m[0]+b*m[4]+c*m[8],y=a*m[1]+b*m[5]+c*m[9],z=a*m[2]+b*m[6]+c*m[10];
    const len=Math.max(2.5,Math.hypot(x,y)),lx=x/len,ly=-y/len;
    const count=studio?8:4;
    for(let j=0;j<count;j++){
      const d=1+q*(1+(j>>1))**2*(studio?.117:.325),spread=(j&1?1:-1)*(.4+.19*d);
      offsets[j]=Math.round(d*lx-ly*spread)+Math.round(d*ly+lx*spread)*buf.w;
      rays[j]=d*z/len/(-buf.sy)
    }
  }
  function selfShadow(buf,i,id,z,count){
    const depth=buf.depth,rays=buf.rays,offsets=buf.offsets;
    const scale=buf.extent[id],bias=z*z*(.004+.008*scale),gap=z*z*(.11+.77*scale);
    let shadow=0;
    for(let j=0;j<count;j++){
      const d=depth[i+offsets[j]],delta=d-z,t=delta-bias-z*rays[j];
      if(t>0&&d>0&&Math.abs(delta)<gap)
        shadow+=Math.min(1,t*390/z)*(count===4?8.2-j*.65:8.7-j*.68);
    }
    return shadow;
  }
  // Choose the footprint in object units. It follows both size changes
  // and the lens, with a one-pixel floor for distant detached bricks.
  function compactAO(buf,camera){
    const w=buf.w,h=buf.h,F=-buf.sy,zbuf=buf.depth;
    const border=Math.max(2,Math.round(h/80));
    projectKey(buf,camera,border,false);
    for(let y=border;y<h-border-1;y+=2){
      for(let i=y*w+border,end=y*w+w-border-1;i<end;i+=2){
        const z=zbuf[i];if(!z)continue;
        const id=buf.actor[i];if(!id)continue;
        const unit=F*z*buf.extent[id];
        const r=Math.min(border,Math.max(1,(unit*.044+.5)|0));
        const radius=Math.min(border,Math.max(r+1,(unit*.088+.5)|0));
        const f=F/z,near=f/r,far=f*(.707107/radius);
        const narrow=cavity(buf,i,r,z,id,near)+cavity(buf,i,r*w,z,id,near);
        const wide=cavity(buf,i,radius*(w-1),z,id,far)+cavity(buf,i,radius*(w+1),z,id,far);
        const x=i%w,pad=3*border;
        const cast=x>pad&&x<w-pad&&y>pad&&y<h-pad?selfShadow(buf,i,id,z,4):0;
        shadeBlock(buf,i,id,z,1.1/near,Math.min(100,narrow*39+wide*21)+cast);
      }
    }
  }
  function occlusion(buf,camera) {
    const zbuf=buf.depth,px=buf.pixels,w=buf.w,h=buf.h;
    const q=Math.max(2,Math.round(h/82));
    const F=-buf.sy;
    projectKey(buf,camera,q,true);
    if(w<=q*2||h<=q*2)return;
    for(let y=q;y<h-q;y+=2){
      const end=y*w+w-q;
      for(let i=y*w+q;i<end;i+=2) {
        const z=zbuf[i];
        if(!z)continue;
        const id=buf.actor[i];if(!id)continue;
        const unit=F*z*buf.extent[id];
        const small=Math.min(q,Math.max(1,(unit*.044+.5)|0));
        const large=Math.min(q,Math.max(small+1,(unit*.094+.5)|0));
        const narrow=F/(z*small),wide=F*.707107/(z*large);
        const v=cavity(buf,i,small,z,id,narrow)+cavity(buf,i,small*w,z,id,narrow);
        const t=cavity(buf,i,(w-1)*large,z,id,wide)+cavity(buf,i,(w+1)*large,z,id,wide);
        const x=i%w,pad=3*q;
        const shadow=x>pad&&x<w-pad&&y>pad&&y<h-pad?selfShadow(buf,i,id,z,8):0;
        shadeBlock(buf,i,id,z,.9*h*z/96500,Math.min(158,41*v+25*t+shadow));
      }
    }
  }

  function surface(rgb,gain,warm){
    if(!warm&&gain<=128){
      if(gain===128)return rgb;
      return 0xff000000|((((rgb&0xff00ff)*gain)>>>7)&0xff00ff)|((((rgb&0xff00)*gain)>>>7)&0xff00);
    }
    const r=Math.min(255,(((rgb&255)*gain)>>7)+warm);
    const g=Math.min(255,((((rgb>>>8)&255)*gain)>>7)+(warm*7>>3));
    const b=Math.min(255,((((rgb>>>16)&255)*gain)>>7)+(warm*3>>2));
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
    const maps=buf.maps,cutoff=buf.ultra?26:buf.compact?82:67,wear=mat.userData?.wear||0;
    const detached=!(mat.userData?.joints?.[0]?.w>0);
    const lost=smooth((wear-.015)/.925);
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
      const owner=g.sh[shadeIndex*7+6]>0?0:buf.owner;
      const sa=t*3/4,block=g.access;
      const cover=detached?block[sa]:block[sa+2]*(1-lost)+block[sa+1]*lost;
      const nearGround=mid<.52?99+29*smooth((mid+.03)/.55):128;
      const base=owner&&le?surface(color,Math.round(nearGround*(1-.0025*cover)),0):color;
      // The position cache is welded. Face coordinates belong to the
      // original triangle corners and must follow their scanline reorder.
      const mill=g.mill,face=t*3;
      const cut=mill&&mill[face+3]>0;
      const cap=cut&&mill[face+2]<0;
      if(maps&&-signed>(cap?(buf.ultra?3:10):cutoff)&&!g.sh[shadeIndex*7+6]&&!g.edging?.[face/4]){
        if(cut){
          ia=face+(idx[t]===ia?0:idx[t+1]===ia?4:8);
          ib=face+(idx[t]===ib?0:idx[t+1]===ib?4:8);
          ic=face+(idx[t]===ic?0:idx[t+1]===ic?4:8)
        }
        textureTri(buf,cut?mill:uv,ia,ib,ic,ax,ay,az,bx,by,bz,cx,cy,cz,area,start,end,dx,dy,span,upper,lower,base,wear,g.relight,shadeIndex*3,g.offset[shadeIndex*2],g.offset[shadeIndex*2+1],cut,g.basis,t*1.5,g.keyDir,g.satin[shadeIndex]);
        continue
      }
      for(let y=start;y<end;++y){
        const x0=ax+(y-ay)*span, x1=y<by?ax+(y-ay)*upper:bx+(y-by)*lower;
        const left=Math.max(0,Math.ceil(Math.min(x0,x1))),right=Math.min(W,Math.ceil(Math.max(x0,x1)));
        let z=az+(left-ax)*dx+(y-ay)*dy;
        const stop=y*W+right;
        for(let slot=y*W+left;slot<stop;++slot,z+=dx){
          if(z>depth[slot]){depth[slot]=z;pixels[slot]=base;buf.actor[slot]=owner}
        }
      }
    }
  }

  // Match the GPU's map and finish response without an extra texture.
  const peakByRoughness = Float32Array.from({length:256},(_,i)=>
    1/(.52+2.30*smooth((i/255-.145)/.44)));
  function textureTri(buf,uv,ia,ib,ic,ax,ay,az,bx,by,bz,cx,cy,cz,area,start,end,dx,dy,span,upper,lower,base,wear,relight,si,shiftU,shiftV,cut,basis,bi,keyDir,satin){
    const W=buf.w,pixels=buf.pixels,depth=buf.depth,maps=buf.maps;
    // Perspective-correct UV gradients per triangle, shared by all spans.
    const scale=cut?512/2.48:1;
    const ua=uv[ia]*az*scale,ub=uv[ib]*bz*scale,uc=uv[ic]*cz*scale;
    const va=uv[ia+1]*az*scale,vb=uv[ib+1]*bz*scale,vc=uv[ic+1]*cz*scale;
    const inv=1/area;
    const dUx=((ub-ua)*(cy-ay)-(uc-ua)*(by-ay))*inv;
    const dUy=((bx-ax)*(uc-ua)-(cx-ax)*(ub-ua))*inv;
    const dVx=((vb-va)*(cy-ay)-(vc-va)*(by-ay))*inv;
    const dVy=((bx-ax)*(vc-va)-(cx-ax)*(vb-va))*inv;
    const au=uv[ia]*scale,av=uv[ia+1]*scale;
    const rho=Math.max(Math.abs(dUx-au*dx),Math.abs(dUy-au*dy),Math.abs(dVx-av*dx),Math.abs(dVy-av*dy))/az;
    const lod=rho<1.55?0:rho<3.1?1:rho<6.2?2:rho<12.4?3:rho<24.8?4:rho<49.6?5:6;
    let lightU=relight[si],lightV=relight[si+1];
    const gloss=relight[si+2];
    if(cut){
      lightU=(basis[bi]*keyDir[si]+basis[bi+1]*keyDir[si+1]+basis[bi+2]*keyDir[si+2])/127;
      lightV=(basis[bi+3]*keyDir[si]+basis[bi+4]*keyDir[si+1]+basis[bi+5]*keyDir[si+2])/127;
    }
    const factor=1/(1<<lod);const mip=maps[lod],shift=9-lod,mask=(1<<shift)-1;
    const biasU=4095.5+shiftU*factor,biasV=4095.5+shiftV*factor;
    const hw=cut?uv[ia+2]*scale:0,hh=cut?uv[ia+3]*scale:0,cap=hw<0;
    const shell=.326+satin-(cap?.118:0)+wear*(.094+(cap?.039:0));
    const glint=Math.max(0,gloss-.1);
    const peak=glint*57,shoulder=(Math.sqrt(glint)-glint)*11;
    const shade=1/(2.6+rho*.73),tilt=lightU*.73-lightV*.42;
    const falloff=1-smooth((rho-3.6)*.13);
    const gateU=hw>0?1-smooth((rho/hw-.10)/.34):0;
    const gateV=hh>0?1-smooth((rho/hh-.10)/.34):0;
    const shoulderU=1/Math.max(.01,Math.min(.050*scale,.42*hw));
    const shoulderV=1/Math.max(.01,Math.min(.050*scale,.42*hh));
    const capRing=cap?1-smooth((rho/hh-.065)/.165):0;
    for(let y=start;y<end;++y){
      const x0=ax+(y-ay)*span, x1=y<by?ax+(y-ay)*upper:bx+(y-by)*lower;
      const left=Math.max(0,Math.ceil(Math.min(x0,x1))),right=Math.min(W,Math.ceil(Math.max(x0,x1)));
      let z=az+(left-ax)*dx+(y-ay)*dy;
      const stop=y*W+right;
      let u=ua+(left-ax)*dUx+(y-ay)*dUy,vv=va+(left-ax)*dVx+(y-ay)*dVy;
      for(let slot=y*W+left;slot<stop;++slot,z+=dx,u+=dUx,vv+=dVx){
        if(z<=depth[slot])continue;
        const recip=1/z;
        const x=u*recip,yLocal=vv*recip;
        let gain=128.5,warm=0;
        const a=x*factor+biasU,b=yLocal*factor+biasV;
        const i=a&mask,j=(b&mask)<<shift,k=(i+1)&mask,l=(((b|0)+1)&mask)<<shift;
        const sample=blend4(mip[j+i],mip[j+k],mip[l+i],mip[l+k],(a*16)&15,(b*16)&15);
        const normal=(((sample>>>16)&255)-128)*lightU+((sample>>>24)-128)*lightV;
        const field=((sample>>>8)&255)/255-.307;
        const dist=cut?(cap?Math.sqrt(x*x+yLocal*yLocal)/hh:Math.max(Math.abs(x)/hw,Math.abs(yLocal)/hh)):0;
        const polish=smooth((dist-.65)/.33)*(.08-.062*wear);
        const coat=shell+field*(1.14+.71*wear)-polish;
        const shine=peakByRoughness[Math.max(37,Math.min(163,coat*255+.5))|0];
        gain+=normal+((sample&255)-128)+(shine-1)*(peak-shoulder);
        if(cut&&falloff>0){
          const inset=cap?hh-Math.sqrt(x*x+yLocal*yLocal):Math.min(hw-Math.abs(x),hh-Math.abs(yLocal));
          // Project the cap crown and the rolled edge of a plate into
          // the local key. Discard subpixel details as a fighter shrinks.
          let projected=0;
          if(cap){
            const r=1-inset/hh;
            const ridge=Math.max(-1,Math.min(1,(r-.635)*9));
            const slope=.134+.42*smooth((r-.68)/.32)+.64*ridge*(1-ridge*ridge)*capRing;
            projected=gateV*(x*lightU+yLocal*lightV)*slope/hh;
          }else if(hw>.001&&hh>.001){
            const u=.048+.385*(1-smooth((hw-Math.abs(x))*shoulderU));
            const v=.048+.385*(1-smooth((hh-Math.abs(yLocal))*shoulderV));
            projected=lightU*gateU*u*x/hw+lightV*gateV*v*yLocal/hh;
          }
          gain+=205*projected*falloff;
          const edge=(1-smooth(inset*shade))*falloff;
          const lobe=cap?Math.max(0,(yLocal-x*(.32+tilt))/Math.max(1,hh)):yLocal>0?.7:.28;
          gain+=edge*5;
          warm=(edge*(2+11*lobe)*(1+gloss)*(.48+.52*shine))|0;
        }
        const rgb=surface(base,Math.max(91,Math.min(151,gain))|0,warm);
        depth[slot]=z;pixels[slot]=rgb;buf.actor[slot]=buf.owner
      }
    }
  }

  // Test the part's local sphere before preparing vertices or lighting faces.
  // Projecting the plane normal back through the linear part of matrixWorld
  // also covers nested, nonuniform scales without shrinking a rotated limb.
  function inFrustum(obj) {
    const g=obj.geometry, world=obj.matrixWorld, e=world.elements;
    if(!g.boundingSphere)g.computeBoundingSphere();
    const sphere=g.boundingSphere, r2=sphere.radius*sphere.radius;
    center.copy(sphere.center).applyMatrix4(world);
    for(let i=0;i<6;i++){
      const plane=frustum.planes[i], distance=plane.distanceToPoint(center)+1e-6;
      if(distance>=0)continue;
      const n=plane.normal;
      const x=n.x*e[0]+n.y*e[1]+n.z*e[2];
      const y=n.x*e[4]+n.y*e[5]+n.z*e[6];
      const z=n.x*e[8]+n.y*e[9]+n.z*e[10];
      if(distance*distance>r2*(x*x+y*y+z*z))return false;
    }
    return true;
  }

  // Only earlier opaque parts in the current frame may hide this part.
  // Transform the local box to view space and bound its entire projection.
  function occluded(b,m,buf){
    const {x,y,z,dx,dy,dz}=b,abs=Math.abs;
    const d=-(m[2]*x+m[6]*y+m[10]*z+m[14]);
    const rz=abs(m[2])*dx+abs(m[6])*dy+abs(m[10])*dz;
    if(d-rz<=buf.near)return false;
    const near=1/(d-rz),far=1/(d+rz),limit=near*1.00001;
    const X=buf.sx*(m[0]*x+m[4]*y+m[8]*z+m[12]);
    const Y=buf.sy*(m[1]*x+m[5]*y+m[9]*z+m[13]);
    const rx=abs(buf.sx)*(abs(m[0])*dx+abs(m[4])*dy+abs(m[8])*dz);
    const ry=abs(buf.sy)*(abs(m[1])*dx+abs(m[5])*dy+abs(m[9])*dz);
    const left=Math.max(0,Math.ceil(buf.cx+(X-rx)*(X<rx?near:far)-.001));
    const right=Math.min(buf.w-1,Math.floor(buf.cx+(X+rx)*(X> -rx?near:far)+.001));
    const top=Math.max(0,Math.ceil(buf.cy+(Y-ry)*(Y<ry?near:far)-.001));
    const bottom=Math.min(buf.h-1,Math.floor(buf.cy+(Y+ry)*(Y> -ry?near:far)+.001));
    // A single gap or a depth tie keeps the whole part.
    const depth=buf.depth;
    for(let row=top;row<=bottom;row++){
      const start=row*buf.w;
      for(let i=start+left,end=start+right;i<=end;i++)if(depth[i]<=limit)return false;
    }
    return true;
  }

  function submit(obj,camera,buf) {
    if(!obj.visible)return;
    // A mesh bound does not enclose its children. Always visit them.
    if(obj.isMesh&&obj.material.visible&&obj.geometry.attributes.lamp){
      const g=geometry.get(obj.geometry)||prepare(obj.geometry);
      // A part outside the eye frustum can still shade a visible receiver.
      if(buf.cast)buf.cast(obj.matrixWorld.elements,g.bounds);
      if(obj.frustumCulled===false||inFrustum(obj)){
      view.multiplyMatrices(camera.matrixWorldInverse,obj.matrixWorld);
      if(!occluded(g.bounds,view.elements,buf)){
        normals.getNormalMatrix(buf.ultra?obj.matrixWorld:view);
        if(buf.ultra)illuminateUltra(g,normals.elements,obj.material,buf.zone,obj.matrixWorld.elements,camera.position);
        else illuminate(g,normals.elements,obj.material,view.elements,buf.zone);
        raster(g,view.elements,buf,obj.material,obj.matrixWorld.elements);
      }
      }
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
      buf={w,h,ctx,image,pixels:new Uint32Array(image.data.buffer),depth:new Float32Array(w*h),actor:new Uint8Array(w*h),extent:new Float32Array(256)};
      buffers.set(canvas,buf);
    }
    const e=camera.projectionMatrix.elements;
    frustum.setFromProjectionMatrix(projectionView.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    buf.cx=(1-e[8])*.5*w-.5;buf.cy=(1+e[9])*.5*h-.5;
    buf.sx=.5*w*e[0];buf.sy=-.5*h*e[5];buf.near=camera.near;buf.far=camera.far;
    buf.cast=surfacePass?.cast;buf.zone=zone;buf.ultra=ultra;buf.maps=le?stockMips():null;
    buf.compact=!ultra&&h<680;
    buf.pixels.fill(0);buf.depth.fill(0);
    // One reused byte per occupied pixel, zero for emission. The depth
    // test rejects empty pixels, so no second frame-wide buffer clear.
    let owner=0;
    for(let i=0;i<robots.length;++i)if(robots[i]?.root?.visible){
      buf.owner=++owner;buf.extent[owner]=robots[i].root.scale.x||1;
      submit(robots[i].root,camera,buf);
    }
    if(extras)for(let i=0;i<extras.length;++i)if(extras[i]?.visible){
      buf.owner=owner<255?++owner:0;
      buf.extent[buf.owner]=Math.max(.17,Math.min(.85,(extras[i].userData?.brickRadius||.22)*1.54));
      submit(extras[i],camera,buf);
    }
    if(!ultra&&owner)compactAO(buf,camera);
    if(ultra)occlusion(buf,camera);
    if(surfacePass)surfacePass(buf);
    buf.ctx.putImageData(buf.image,0,0);return buf;
  };
})(THREE);
