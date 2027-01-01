// Local-space plane cuts for the armored robots. The two halves keep the source
// coordinate system. Place each mesh at -center inside its rotating group.
(function(T,host){
'use strict';
const V=T.Vector3,{min,max,abs,sqrt,round}=Math;
const cache=new Map(),live=new Set();
let bytes=0;
const low=3*1024*1024,high=10*1024*1024;
// Only evict after the caller has finished spawning pieces and can identify
// every in-flight mesh. Never dispose a source geometry from the robot pool.
function trim(shards){
  if((bytes<=low&&cache.size<=72)||!shards)return;
  live.clear();
  for(const o of shards)live.add(o.brick?.geometry||o.geometry||o.geom||o);
  for(const [key,v] of cache){
    if(bytes<=low&&cache.size<=72)break;
    if(v.parts.some(part=>live.has(part.geom)))continue;
    cache.delete(key);bytes-=v.bytes;
    for(const part of v.parts)part.geom.dispose()
  }
  live.clear()
}

// The robot generator emits non-indexed triangles, including seams between
// neighboring flat normals. Keep their shading separate but weld the cut rim.
const pos=[],dist=[],verts=[],plus=[],minus=[],faceA=[],faceB=[],rim=new Map();
function split(source,normal,fraction=0){
  const attr=source?.attributes,P=attr?.position;
  if(!P||!normal||P.itemSize!==3||!Number.isFinite(fraction))return null;
  let x=normal.x,y=normal.y,z=normal.z;
  const length=sqrt(x*x+y*y+z*z);
  if(!(length>1e-8&&Number.isFinite(length)))return null;
  x/=length;y/=length;z/=length;fraction=min(.6,max(-.6,fraction));
  // Round only the cache key. A fresh cut follows the actual contact normal.
  const key=source.id+'/'+round(12*x)+'/'+round(12*y)+'/'+round(12*z)+'/'+round(fraction*20);
  const prior=cache.get(key);
  if(prior){cache.delete(key);cache.set(key,prior);return prior.parts}
  if(bytes>=high||cache.size>=240)return null;
  const a=P.array,index=source.index?.array,n=P.count,count=index?.length??n;
  if(n<4||count%3||n>10000||P.isInterleavedBufferAttribute)return null;
  let lo=Infinity,hi=-Infinity;
  pos.length=n*3;dist.length=n;
  for(let j=0,i=0;j<n;j++,i+=3){
    const d=x*(pos[i]=a[i])+y*(pos[i+1]=a[i+1])+z*(pos[i+2]=a[i+2]);
    dist[j]=d;lo=min(lo,d);hi=max(hi,d)
  }
  const span=hi-lo;if(!(span>1e-6&&Number.isFinite(span)))return null;
  const plane=lo+span*(.5+.5*fraction);
  for(let i=0;i<n;i++){
    const d=dist[i]-plane;
    dist[i]=abs(d)<span*1e-7?0:d
  }
  if(!source.boundingSphere)source.computeBoundingSphere();
  const origin=source.boundingSphere.center,scale=58000/max(.00001,source.boundingSphere.radius);
  const shift=plane-x*origin.x-y*origin.y-z*origin.z;
  const ox=origin.x+x*shift,oy=origin.y+y*shift,oz=origin.z+z*shift;
  rim.clear();verts.length=plus.length=minus.length=0;
  function vertex(i,j){
    if(dist[i]===0)return i;
    if(dist[j]===0)return j;
    const t=dist[i]/(dist[i]-dist[j]),k=pos.length/3;
    verts.push({i,j,t});
    for(let axis=0;axis<3;axis++){
      const p=pos[3*i+axis];
      pos.push(p+(pos[3*j+axis]-p)*t)
    }
    return k
  }
  function node(i){
    const j=3*i;
    const h=round((pos[j]-origin.x)*scale)*17179869184
        +round((pos[j+1]-origin.y)*scale)*131072+round((pos[j+2]-origin.z)*scale);
    let v=rim.get(h);
    if(!v){v={i,links:[],used:false};rim.set(h,v)}
    return v
  }
  function fan(face,out){
    if(face.length>=3)out.push(face[0],face[1],face[2]);
    if(face.length===4)out.push(face[0],face[2],face[3])
  }
  // Clip both sides in one walk, sharing the same point and attribute
  // interpolation parameter at every crossing.
  for(let j=0;j<count;j+=3){
    const ia=index?index[j]:j,ib=index?index[j+1]:j+1,ic=index?index[j+2]:j+2;
    const da=dist[ia],db=dist[ib],dc=dist[ic];
    if(min(da,db,dc)>=0){plus.push(ia,ib,ic);continue}
    if(max(da,db,dc)<0){minus.push(ia,ib,ic);continue}
    faceA.length=faceB.length=0;
    let start=-1,end=-1;
    for(let k=0;k<3;k++){
      const i=k===0?ia:k===1?ib:ic,l=k===0?ib:k===1?ic:ia,d=dist[i],e=dist[l];
      if(d>=0)faceA.push(i);
      if(d<=0)faceB.push(i);
      if(d===0||d*e<0){
        const v=d===0?i:vertex(i,l);
        if(d!==0){faceA.push(v);faceB.push(v)}
        if(start<0)start=v;else end=v
      }
    }
    fan(faceA,plus);fan(faceB,minus);
    if(end>=0){
      const p=node(start),q=node(end);
      if(p!==q&&!p.links.includes(q)){p.links.push(q);q.links.push(p)}
    }
  }
  if(!plus.length||!minus.length||rim.size<3)return null;
  const extA=plus.length,extB=minus.length;
  // Each plate, bevelled block and stud is convex. Fan the contours
  // independently to avoid spanning air between a lamp and its carrier.
  const queue=[],ring=[];
  for(const p of rim.values()){
    if(p.used)continue;
    p.used=true;queue.push(p);ring.length=0;
    let cx=0,cy=0,cz=0,first,last;
    while(queue.length){
      const q=queue.pop(),i=q.i*3;
      ring.push(q);cx+=pos[i];cy+=pos[i+1];cz+=pos[i+2];
      if(q.links.length===1){if(!first)first=q;else last=q}
      for(const r of q.links)if(!r.used){r.used=true;queue.push(r)}
    }
    if(ring.length<3)continue;
    // Stud undersides buried in their carrier have no bottom triangles.
    if(first&&last&&!first.links.includes(last)){first.links.push(last);last.links.push(first)}
    cx/=ring.length;cy/=ring.length;cz/=ring.length;
    const center=pos.length/3;pos.push(cx,cy,cz);
    for(const q of ring)for(const r of q.links){
      if(q.i>=r.i)continue;
      const i=q.i*3,j=r.i*3;
      const ax=pos[i]-cx,ay=pos[i+1]-cy,az=pos[i+2]-cz;
      const bx=pos[j]-cx,by=pos[j+1]-cy,bz=pos[j+2]-cz;
      const orientation=x*(ay*bz-az*by)+y*(az*bx-ax*bz)+z*(ax*by-ay*bx);
      if(abs(orientation)<1e-14)continue;
      const l=orientation>0?q.i:r.i,m=orientation>0?r.i:q.i;
      plus.push(center,m,l);minus.push(center,l,m)
    }
  }
  if(plus.length===extA)return null;
  // Sum signed tetrahedra relative to a point on the cut. The cap's
  // contribution is zero, even on parts far from the parent origin.
  function volume(ids,limit){
    let v=0;
    for(let j=0;j<limit;j+=3){
      const A=ids[j]*3,B=ids[j+1]*3,C=ids[j+2]*3;
      const bx=pos[B]-ox,by=pos[B+1]-oy,bz=pos[B+2]-oz;
      const cx=pos[C]-ox,cy=pos[C+1]-oy,cz=pos[C+2]-oz;
      v+=(pos[A]-ox)*(by*cz-bz*cy)+(pos[A+1]-oy)*(bz*cx-bx*cz)+(pos[A+2]-oz)*(bx*cy-by*cx)
    }
    return abs(v)/6
  }
  const va=volume(plus,extA),vb=volume(minus,extB);
  if(!(min(va,vb)>1e-11))return null;
  let cost=0;
  function build(ids,ext,sign,volume){
    const geom=new T.BufferGeometry(),size=ids.length;
    for(const name in attr){
      const src=attr[name],buf=src.array,k=src.itemSize,data=new Float32Array(size*k);
      if(name==='position'){
        for(let j=0,i=0;j<size;j++,i+=3){
          const b=3*ids[j];data[i]=pos[b];data[i+1]=pos[b+1];data[i+2]=pos[b+2]
        }
      }else for(let j=0,i=0;j<ext;j++,i+=k){
        const b=ids[j];
        if(b<n){for(let a=0;a<k;a++)data[i+a]=buf[b*k+a]}
        else{
          const v=verts[b-n];
          for(let a=0;a<k;a++){
            const u=buf[v.i*k+a];data[i+a]=u+(buf[v.j*k+a]-u)*v.t
          }
          // Split vertices between baked corners, not between packed words.
          // Keep every visibility channel in its own five-bit lane so a cut
          // cannot transfer chassis shade to the freed brick.
          if(name==='recess'){
            const first=buf[v.i*k],last=buf[v.j*k];
            let packed=0;
            for(let shift=0;shift<15;shift+=5){
              const s=(first>>shift)&31, e=(last>>shift)&31;
              packed|=round(s+(e-s)*v.t)<<shift;
            }
            data[i]=packed;
          }
          if(name==='normal'){
            const il=1/(Math.hypot(data[i],data[i+1],data[i+2])||1);
            data[i]*=il;data[i+1]*=il;data[i+2]*=il
          }
        }
      }
      cost+=data.byteLength;geom.setAttribute(name,new T.BufferAttribute(data,k))
    }
    const a=geom.attributes,c=a.color?.array,nn=a.normal?.array,l=a.lamp?.array,h=a.resinDepth?.array;
    // Facets are flush where the pieces meet. Hard, uneven normals give
    // the exposed core a matte face with a little stress whitening.
    for(let i=ext;i<size;i+=3){
      const j=3*ids[i],k=3*ids[i+1],seed=(Math.imul(i+source.id,2654435761)>>>0)/4294967296;
      const dx=pos[k]-pos[j],dy=pos[k+1]-pos[j+1],dz=pos[k+2]-pos[j+2];
      const grain=(seed-.5)*.53/(sqrt(dx*dx+dy*dy+dz*dz)||1);
      const nx=x+grain*dx,ny=y+grain*dy,nz=z+grain*dz,d=sign/sqrt(nx*nx+ny*ny+nz*nz);
      const glow=.78+.37*seed;
      for(let t=i;t<i+3;t++){
        const b=t*3;
        if(nn){nn[b]=nx*d;nn[b+1]=ny*d;nn[b+2]=nz*d}
        if(c){c[b]=(.042+.88*c[0])*glow;c[b+1]=(.042+.88*c[1])*glow;c[b+2]=(.042+.88*c[2])*glow}
        if(l)l[t]=.003+.021*seed;
        if(h)h[t]=.045
      }
    }
    geom.computeBoundingSphere();
    return {geom,center:geom.boundingSphere.center.clone(),volume}
  }
  const parts=[build(plus,extA,-1,va),build(minus,extB,1,vb)];
  cache.set(key,{parts,bytes:cost});bytes+=cost;
  return parts
}
host.BrickCut={split,trim}
})(THREE,window);
