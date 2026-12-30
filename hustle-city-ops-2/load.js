'use strict';
// Fetches the art and sound files, with progress. A single-file build may carry them inside window.PACK (base64).
const Load=(()=>{
 const wait=new Map();let total=0,done=0;const watch=[];
 const b64=s=>{const b=atob(s),n=b.length,a=new Uint8Array(n);for(let i=0;i<n;i++)a[i]=b.charCodeAt(i);return a};
 async function get(path){ // three tries: phone networks drop things
  for(let i=0;;i++)try{const r=await fetch(path);if(!r.ok)throw Error(r.status);return new Uint8Array(await r.arrayBuffer())}
  catch(e){if(location.protocol==='file:')throw Error('FOLDER');if(i>1)throw Error('Part of the game didn’t load ('+path+'). Check your connection, then reload the page.');await new Promise(r=>setTimeout(r,500+900*i))}
 }
 function file(path){
  if(wait.has(path))return wait.get(path);
  total++;
  const job=Promise.resolve().then(()=>{
   const data=window.PACK?.[path];return data===undefined?get(path):b64(data)
  }).finally(()=>{wait.delete(path);done++;watch.forEach(f=>f(done/total))});
  wait.set(path,job);return job
 }
 async function image(path){
  const a=await file(path),t=path.endsWith('.webp')?'image/webp':path.endsWith('.png')?'image/png':'image/jpeg',url=URL.createObjectURL(new Blob([a],{type:t}));
  try{
   const im=new Image();im.decoding='async';im.src=url;
   try{await im.decode()}catch{
    await new Promise((resolve,reject)=>{
     if(im.complete){if(im.naturalWidth)resolve();else reject(Error('Picture '+path));return}
     const finish=ok=>{im.onload=im.onerror=null;if(ok)resolve();else reject(Error('Picture '+path))};
     im.onload=()=>finish(true);im.onerror=()=>finish(false)
    })
   }
   return im
  }finally{URL.revokeObjectURL(url)}
 }
 // Raw DEFLATE. The browser's own decoder where there is one, a small one otherwise.
 async function inflate(a){
  if(typeof DecompressionStream!=='undefined')try{return new Uint8Array(await new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer())}catch{}
  return tiny(a)
 }
 function tiny(s){
  let p=0,bit=0,cnt=0,o=new Uint8Array(s.length*6),n=0;
  const need=k=>{if(n+k>o.length){const q=new Uint8Array(Math.max(o.length*2,n+k));q.set(o);o=q}},bits=k=>{while(cnt<k){if(p>=s.length)throw Error('Truncated data');bit|=s[p++]<<cnt;cnt+=8}const v=bit&(1<<k)-1;bit>>>=k;cnt-=k;return v};
  const tree=l=>{const c=new Uint16Array(16),f=new Uint16Array(16),t=new Uint16Array(l.length);for(const v of l)c[v]++;c[0]=0;for(let i=1;i<16;i++)f[i]=f[i-1]+c[i-1];const q=f.slice();l.forEach((v,i)=>{if(v)t[q[v]++]=i});return{c,t}};
  const sym=t=>{let v=0,x=0,i=0;for(let k=1;k<16;k++){v|=bits(1);const c=t.c[k];if(v-c<x)return t.t[i+v-x];i+=c;x=x+c<<1;v<<=1}throw Error('Bad data')};
  const lb=[3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258],le=[0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0],db=[1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257,385,513,769,1025,1537,2049,3073,4097,6145,8193,12289,16385,24577],de=[0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13];
  let last;do{last=bits(1);const type=bits(2);
   if(type===3)throw Error('Bad block type');
   if(!type){bit=cnt=0;const k=s[p]|s[p+1]<<8,check=s[p+2]|s[p+3]<<8;p+=4;if((k^check)!==65535||p+k>s.length)throw Error('Bad stored block');need(k);o.set(s.subarray(p,p+k),n);n+=k;p+=k;continue}
   let L,D;if(type===1){const l=[];for(let i=0;i<288;i++)l.push(i<144?8:i<256?9:i<280?7:8);L=tree(l);D=tree(Array(30).fill(5))}
   else{const a=bits(5)+257,b=bits(5)+1,c=bits(4)+4,cl=Array(19).fill(0),od=[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15];for(let i=0;i<c;i++)cl[od[i]]=bits(3);const ct=tree(cl),l=[];while(l.length<a+b){const v=sym(ct);if(v<16)l.push(v);else{if(v===16&&!l.length)throw Error('Bad code lengths');const q=v===16?l[l.length-1]:0;let k=v===16?3+bits(2):v===17?3+bits(3):11+bits(7);if(l.length+k>a+b)throw Error('Bad code lengths');while(k--)l.push(q)}}L=tree(l.slice(0,a));D=tree(l.slice(a))}
   for(;;){let v=sym(L);if(v<256){need(1);o[n++]=v}else if(v===256)break;else{v-=257;if(v>=lb.length)throw Error('Bad length');const k=lb[v]+bits(le[v]),d=sym(D);if(d>=db.length)throw Error('Bad distance');const q=db[d]+bits(de[d]);if(q>n)throw Error('Bad back reference');need(k);for(let i=0;i<k;i++,n++)o[n]=o[n-q]}}
  }while(!last);return o.subarray(0,n)
 }
 // Files written by the build: a JSON head, then delta-coded byte planes
 async function pack(path){
  const a=await inflate(await file(path)),v=new DataView(a.buffer,a.byteOffset,a.byteLength),k=v.getUint32(0,true);if(k>a.length-4)throw Error('Bad pack header: '+path);const head=JSON.parse(new TextDecoder().decode(a.subarray(4,4+k)));let p=4+k+(4-k%4)%4;const out=[];
  for(const[n,b,d]of head.blocks||[]){if(!Number.isSafeInteger(n)||n<0||![1,2,4].includes(b)||p+n*b>a.length)throw Error('Bad pack block: '+path);const o=b===1?new Uint8Array(n):b===2?new Uint16Array(n):new Uint32Array(n);let q=0;for(let i=0;i<n;i++){let x=0;for(let e=0;e<b;e++)x|=a[p+e*n+i]<<e*8;if(d)x=q=x+q|0;o[i]=x}out.push(o);p+=n*b}
  return{head,out,rest:a.subarray(p)}
 }
 return{file,image,pack,inflate,tiny,onprogress:f=>watch.push(f),get part(){return total?done/total:0}}
})();
