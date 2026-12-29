# Decode Ops' planar delta-packed meshes. The BVHs use the original world axes, Y up.
import base64, bpy, json, math, pathlib, zlib, time
import numpy as np
from mathutils.bvhtree import BVHTree
from mathutils import Vector
root=pathlib.Path(__file__).resolve().parents[1]
maps={}
def unpack(path):
 a=zlib.decompress(path.read_bytes(),-15);k=int.from_bytes(a[:4],"little");h=json.loads(a[4:4+k]);p=(k+7)//4*4
 blocks=[]
 for n,b,d in h['blocks'][:13]:
  ar=np.frombuffer(a,dtype='u1',count=n*b,offset=p).reshape(b,n).T.copy().view('<u%d'%b).ravel()
  if d:ar=ar.cumsum(dtype=ar.dtype)
  blocks.append(ar);p+=b*n
 v=np.stack(blocks[:3],axis=1).view(np.int16).astype('f')/256.
 f=blocks[12].reshape(-1,3).astype('i')
 return v,f
N=384;K=20
# Cosine-weighted 0.95m contact rays. Fixed low-discrepancy samples, then a small separable blur.
dirs=[]
for i in range(K):
 a=i*2.39996323;r=math.sqrt((i+.5)/K)
 dirs.append(Vector((math.cos(a)*r,math.sqrt(1-r*r),math.sin(a)*r)))
def bake(path):
 start=time.time();v,f=unpack(path);name=path.parent.name if path.parent.name!='art' else 'springfield'
 obj=bpy.data.meshes.new(name);obj.from_pydata(v.tolist(),[],f.tolist());obj.update()
 scene=bpy.data.objects.new(name,obj);bpy.context.collection.objects.link(scene)
 fi=v[f];mask=(fi[:,:,1].max(1)>.045)&(fi[:,:,1].min(1)<1.05)
 for ax in (0,2): mask&=(fi[:,:,ax].min(1)<25)&(fi[:,:,ax].max(1)>-25)
 tree=BVHTree.FromPolygons([u.co for u in obj.vertices],f[mask].tolist(),all_triangles=True)
 m=np.zeros((N,N),'f')
 for j in range(N):
  z=(j+.5)*48/N-24
  for i in range(N):
   x=(i+.5)*48/N-24
   p=Vector((x,.035,z))
   if tree.find_nearest(p,1.0)[0] is None:continue
   occ=0
   for d in dirs:
    l=tree.ray_cast(p,d,.95)[3]
    if l is not None:occ+=(1.-l/.95)**1.5
   m[j,i]=occ/K
 for axis in (0,1):
  a=np.pad(m,((1,1),(1,1)),mode='edge')
  m=.55*m+.225*((a[2:,1:-1]+a[:-2,1:-1]) if axis==0 else (a[1:-1,2:]+a[1:-1,:-2]))
 q=np.round(np.clip(m*.84,0,.46)*255).astype('uint8')
 buff=zlib.compress(q.tobytes(),9,wbits=-15)
 maps[name]=base64.b64encode(buff).decode('ascii')
 print(name,len(v),len(f),int(mask.sum()),q.max(),q.mean(),np.count_nonzero(q),len(buff),time.time()-start,flush=True)
 bpy.data.objects.remove(scene,do_unlink=True);bpy.data.meshes.remove(obj)
for path in sorted((root/'art').rglob('arena.bin')):bake(path)
if set(maps)!={'springfield','garage','harbor','power','roof'}: raise ValueError('Missing district')
header='// 384x384 Blender ground occlusion, raw deflate. World X/Z from -24 m to +24 m.\nconst groundBake='
(root/'contact.js').write_text(header+json.dumps(maps,sort_keys=True,indent=1)+';\n',encoding='utf-8')
