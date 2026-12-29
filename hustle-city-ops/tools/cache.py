from pathlib import Path
import hashlib,json
root=Path(__file__).resolve().parents[1]
paths=sorted(p for p in root.rglob("*") if p.is_file() and p.name!="sw.js" and not p.is_relative_to(root/"tools"))
name='hustle-city-ops-'+hashlib.sha256(b''.join(p.read_bytes() for p in paths)).hexdigest()[:12]
(root/'sw.js').write_text("""// Install a complete generation atomically. The old worker keeps serving open matches until they close.
const V="""+json.dumps(name)+",FILES="+json.dumps([p.relative_to(root).as_posix() for p in paths],indent=1)+""";
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(V);
 try{
  for(let i=0;i<FILES.length;i+=4)await Promise.all(FILES.slice(i,i+4).map(path=>cache.add(new Request(new URL(path,self.registration.scope),{cache:'reload'}))));
 }catch(error){await caches.delete(V);throw error}
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const id of await caches.keys())if(id!==V&&(id.startsWith('hustle-city-ops-')||id==='hustle-city-21129843c9'))await caches.delete(id);
 await self.clients.claim()
})()));
self.addEventListener('fetch',event=>{
 const req=event.request;
 if(req.method!=='GET'||!req.url.startsWith(self.registration.scope))return;
 const path=new URL(req.url).pathname.slice(new URL(self.registration.scope).pathname.length)||'index.html';
 if(!FILES.includes(path))return;
 event.respondWith(caches.open(V).then(async c=>(await c.match(new URL(path,self.registration.scope).href))||fetch(req)))
});
""")
print(name,len(paths))
