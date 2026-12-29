"""Run in Blender 4.3+ to rebuild roof, trim and facade visibility in the 2 unused vertex bytes."""
from pathlib import Path
import bpy, numpy as np, zlib, json, math
from mathutils import Vector
from mathutils.bvhtree import BVHTree
root=Path(__file__).resolve().parents[1]/'art'
rays=[]
for k in range(16):
 a=2.39996323*k
 r=math.sqrt((k+.5)/16)
 rays.append((r*math.cos(a),r*math.sin(a),math.sqrt(1-r*r)))
for path in sorted(root.rglob('arena.bin')):
 raw=zlib.decompress(path.read_bytes(),-15)
 k=int.from_bytes(raw[:4],'little')
 head=json.loads(raw[4:4+k])
 j=(k+7)//4*4
 b=[]
 for n,w,d in head['blocks'][:13]:
  t=np.frombuffer(raw,dtype=np.uint8,count=n*w,offset=j).reshape(w,n).T.copy().view('<u%d'%w).ravel()
  b.append(t.cumsum(dtype=t.dtype) if d else t)
  j+=n*w
 vertices=np.stack(b[:3],axis=1).view(np.int16).astype('f')/256
 faces=b[12].reshape(-1,3).astype('i')
 data=bpy.data.meshes.new(path.parent.name)
 data.from_pydata(vertices.tolist(),[],faces.tolist())
 data.update()
 tree=BVHTree.FromPolygons([v.co for v in data.vertices],faces.tolist(),all_triangles=True)
 # Displace slightly towards the interior of each face so trim edges don't self-occlude.
 tri=vertices[faces].mean(axis=1)
 center=vertices.copy()
 for i in range(3):center[faces[:,i]]=tri
 x,y=np.stack(b[3:5]).view(np.int8).astype('f')/127
 z=1-abs(x)-abs(y)
 normals=np.stack((np.where(z>=0,x,np.copysign(1-abs(y),x)),np.where(z>=0,y,np.copysign(1-abs(x),y)),z),axis=1)
 moon=Vector(head['moon']).normalized()
 results=np.zeros((len(vertices),2),np.uint8)
 dirs={}
 active=np.flatnonzero(vertices[:,1]>2.15)
 for i in active:
  key=int(b[3][i])*256+int(b[4][i])
  if key not in dirs:
   N=Vector(normals[i]).normalized()
   T=N.orthogonal().normalized()
   B=N.cross(T).normalized()
   dirs[key]=(N, [T*a+B*b0+N*c for a,b0,c in rays])
  N,D=dirs[key]
  p=Vector(vertices[i])
  inward=Vector(center[i])-p
  p+=inward.normalized()*min(inward.length*.45,.075)+N*.022
  occ=0.
  for d in D:
   length=tree.ray_cast(p,d,2.85)[3]
   if length is not None:occ+=(1-length/2.85)**1.45
  results[i,0]=round(255*occ/len(rays))
  if N.dot(moon)>0. and tree.ray_cast(p,moon,105.)[3] is not None: results[i,1]=255
 # Flag upper-storey panes and encode their local UV corners without a separate draw.
 results[:,1]//=255
 xyz=vertices[faces]
 span=np.ptp(xyz,axis=1)
 cols=np.maximum(span[:,0],span[:,2])
 panes=(b[9][faces[:,0]]==12)&(cols>.72)&(cols<2.35)&(span[:,1]>1.03)&(span[:,1]<2.42)&(np.minimum(span[:,0],span[:,2])<.015)&(xyz[:,:,1].mean(axis=1)>3.12)&(np.max(abs(xyz[:,:,[0,2]]),axis=(1,2))>26)
 print("window triangles",int(panes.sum()),flush=True)
 for ids,pts,dims in zip(faces[panes],xyz[panes],span[panes]):
  axis=0 if dims[0]>dims[2] else 2
  u=(pts[:,axis]>pts[:,axis].min()+.1).astype(np.uint8)
  v=(pts[:,1]>pts[:,1].min()+.1).astype(np.uint8)
  fixed=pts.min(axis=0)
  variation=int((fixed[0]*73+fixed[1]*173+fixed[2]*237))%16
  results[ids,1]=(results[ids,1]&1)|8|(u<<1)|(v<<2)|(variation<<4)
 packed=zlib.compress(results.tobytes(),9,wbits=-15)
 path.with_name('upper.bin').write_bytes(packed)
 print(path.parent.name,len(active),int(np.count_nonzero(results[:,0])),int(np.count_nonzero(results[:,1])),len(packed),flush=True)
 bpy.data.meshes.remove(data)
