"""Build the precache manifest. Runtime links and offline keys share one cache per game."""
from pathlib import Path
import hashlib,json
root=Path(__file__).resolve().parents[1]
paths=sorted(p for p in root.rglob("*") if p.is_file() and p.name!="sw.js" and not p.is_relative_to(root/"tools"))
# Version the download URL as well as the local cache. A stale edge response must
# never mix last release's controls with the current simulation.
hashes={p.relative_to(root).as_posix():hashlib.sha256(p.read_bytes()).hexdigest() for p in paths}
name='hustle-city-ops-'+hashlib.sha256(json.dumps(hashes,sort_keys=True).encode()).hexdigest()[:12]
(root/'sw.js').write_text("""// This generation is activated only after all resources have been checked.
const V="""+json.dumps(name)+",DIGEST="+json.dumps(hashes,indent=1)+""";
const FILES=Object.keys(DIGEST);
async function download(cache,path){
 const key=new URL(path,self.registration.scope);
 const src=new URL(key.href);
 src.searchParams.set('build',DIGEST[path].slice(0,16));
 const response=await fetch(src,{cache:'no-store'});
 if(!response.ok)throw Error('Could not cache '+path);
 const bytes=await response.clone().arrayBuffer();
 const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
 if(Array.from(hash,n=>n.toString(16).padStart(2,'0')).join('')!==DIGEST[path])
  throw Error('Waiting for current '+path);
 await cache.put(key.href,response);
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(V);
 try{
  for(let i=0;i<FILES.length;i+=4)await Promise.all(FILES.slice(i,i+4).map(path=>download(cache,path)));
 }catch(error){await caches.delete(V);throw error}
 // Already running matches keep their in-memory simulation. Reopen to play this build.
 await self.skipWaiting()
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
