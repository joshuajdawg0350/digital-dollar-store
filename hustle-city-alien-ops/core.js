'use strict';
// Small maths and loading helpers used by every other file.
const TAU=Math.PI*2,{sin,cos,sqrt,abs,min,max,floor,ceil,atan2,exp,PI,round,sign,acos,tan}=Math;
// the built-in one makes a list of its arguments every time
const hypot=(a,b=0,c=0,d=0)=>sqrt(a*a+b*b+c*c+d*d);
const clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x,lerp=(a,b,t)=>a+(b-a)*t,span=(x,a,b)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)},damp=(a,b,k,dt)=>lerp(a,b,1-exp(-k*dt)),wrap=a=>a-TAU*round(a/TAU);
const rnd=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a),pick=a=>a[floor(Math.random()*a.length)];
const V3={
 add:(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sub:(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],mul:(a,s)=>[a[0]*s,a[1]*s,a[2]*s],mad:(a,b,s)=>[a[0]+b[0]*s,a[1]+b[1]*s,a[2]+b[2]*s],
 dot:(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len:a=>hypot(a[0],a[1],a[2]),dist:(a,b)=>hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]),
 nrm:a=>{const l=hypot(a[0],a[1],a[2])||1;return[a[0]/l,a[1]/l,a[2]/l]},mix:(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]
};
// 3x4 matrices, kept as 12 numbers: three rows of (x,y,z,offset). They move and turn things; no scaling is assumed for inverse().
const M34={
 id:()=>[1,0,0,0, 0,1,0,0, 0,0,1,0],
 mul(a,b){const o=new Array(12);for(let r=0;r<3;r++){const x=a[r*4],y=a[r*4+1],z=a[r*4+2];for(let c=0;c<4;c++)o[r*4+c]=x*b[c]+y*b[4+c]+z*b[8+c]+(c===3?a[r*4+3]:0)}return o},
 pt:(m,p)=>[m[0]*p[0]+m[1]*p[1]+m[2]*p[2]+m[3],m[4]*p[0]+m[5]*p[1]+m[6]*p[2]+m[7],m[8]*p[0]+m[9]*p[1]+m[10]*p[2]+m[11]],
 dir:(m,p)=>[m[0]*p[0]+m[1]*p[1]+m[2]*p[2],m[4]*p[0]+m[5]*p[1]+m[6]*p[2],m[8]*p[0]+m[9]*p[1]+m[10]*p[2]],
 inv(m){const p=[m[3],m[7],m[11]];return[m[0],m[4],m[8],-(m[0]*p[0]+m[4]*p[1]+m[8]*p[2]), m[1],m[5],m[9],-(m[1]*p[0]+m[5]*p[1]+m[9]*p[2]), m[2],m[6],m[10],-(m[2]*p[0]+m[6]*p[1]+m[10]*p[2])]},
 at:(x,y,z)=>[1,0,0,x, 0,1,0,y, 0,0,1,z],
 // columns: where the local x, y and z axes point
 axes:(x,y,z,p)=>[x[0],y[0],z[0],p[0], x[1],y[1],z[1],p[1], x[2],y[2],z[2],p[2]],
 rot(ax,ay,az){ // turn about z, then x, then y
  const cx=cos(ax),sx=sin(ax),cy=cos(ay),sy=sin(ay),cz=cos(az),sz=sin(az);
  return[cy*cz+sy*sx*sz,-cy*sz+sy*sx*cz,sy*cx,0, cx*sz,cx*cz,-sx,0, -sy*cz+cy*sx*sz,sy*sz+cy*sx*cz,cy*cx,0]},
 about(a,t,p){a=V3.nrm(a);const c=cos(t),s=sin(t),k=1-c,[x,y,z]=a,m=[c+x*x*k,x*y*k-z*s,x*z*k+y*s,0, y*x*k+z*s,c+y*y*k,y*z*k-x*s,0, z*x*k-y*s,z*y*k+x*s,c+z*z*k,0];if(p){const q=M34.dir(m,p);m[3]=p[0]-q[0];m[7]=p[1]-q[1];m[11]=p[2]-q[2]}return m},
 scale:(m,s)=>[m[0]*s,m[1]*s,m[2]*s,m[3],m[4]*s,m[5]*s,m[6]*s,m[7],m[8]*s,m[9]*s,m[10]*s,m[11]],
 look(p,f,u=[0,1,0]){const z=V3.nrm(f),x=V3.nrm(V3.cross(u,z)),y=V3.cross(z,x);return M34.axes(x,y,z,p)},
 pos:m=>[m[3],m[7],m[11]],col:(m,i)=>[m[i],m[4+i],m[8+i]]
};
// quaternions as [x,y,z,w]
const Q={id:()=>[0,0,0,1],
 mul:(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]],
 nrm:q=>{const l=hypot(...q)||1;return[q[0]/l,q[1]/l,q[2]/l,q[3]/l]},axis:(a,t)=>{const s=sin(t/2);return[a[0]*s,a[1]*s,a[2]*s,cos(t/2)]},
 mat:(q,p=[0,0,0])=>{const[x,y,z,w]=q;return[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w),p[0], 2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w),p[1], 2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y),p[2]]},
 of(m){const t=m[0]+m[5]+m[10];let q;if(t>0){const s=sqrt(t+1)*2;q=[(m[9]-m[6])/s,(m[2]-m[8])/s,(m[4]-m[1])/s,s/4]}else if(m[0]>m[5]&&m[0]>m[10]){const s=sqrt(1+m[0]-m[5]-m[10])*2;q=[s/4,(m[1]+m[4])/s,(m[2]+m[8])/s,(m[9]-m[6])/s]}else if(m[5]>m[10]){const s=sqrt(1+m[5]-m[0]-m[10])*2;q=[(m[1]+m[4])/s,s/4,(m[6]+m[9])/s,(m[2]-m[8])/s]}else{const s=sqrt(1+m[10]-m[0]-m[5])*2;q=[(m[2]+m[8])/s,(m[6]+m[9])/s,s/4,(m[4]-m[1])/s]}return Q.nrm(q)},
 slerp(a,b,t){let d=a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3];if(d<0){b=b.map(v=>-v);d=-d}if(d>.9995)return Q.nrm(a.map((v,i)=>lerp(v,b[i],t)));const th=acos(clamp(d,-1,1)),s=sin(th),x=sin((1-t)*th)/s,y=sin(t*th)/s;return a.map((v,i)=>v*x+b[i]*y)}
};
// 4x4, column major, for the camera and the sun
const M4={
 mul(a,b){const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o},
 persp(fy,as,n,f){const t=1/tan(fy/2);return new Float32Array([t/as,0,0,0, 0,t,0,0, 0,0,(f+n)/(n-f),-1, 0,0,2*f*n/(n-f),0])},
 ortho:(l,r,b,t,n,f)=>new Float32Array([2/(r-l),0,0,0, 0,2/(t-b),0,0, 0,0,2/(n-f),0, (l+r)/(l-r),(b+t)/(b-t),(n+f)/(n-f),1]),
 // a camera matrix (3x4, looking along +z, x to the left) turned into a view matrix
 view(c){const x=V3.mul(M34.col(c,0),-1),y=M34.col(c,1),z=V3.mul(M34.col(c,2),-1),p=M34.pos(c);return new Float32Array([x[0],y[0],z[0],0, x[1],y[1],z[1],0, x[2],y[2],z[2],0, -V3.dot(x,p),-V3.dot(y,p),-V3.dot(z,p),1])},
 inv(m){const o=new Float32Array(16),s=[];for(let i=0;i<4;i++){s[i]=[];for(let j=0;j<4;j++)s[i][j]=m[j*4+i];for(let j=0;j<4;j++)s[i][4+j]=+(i===j)}for(let i=0;i<4;i++){let p=i;for(let r=i;r<4;r++)if(abs(s[r][i])>abs(s[p][i]))p=r;[s[i],s[p]]=[s[p],s[i]];const d=s[i][i];for(let j=0;j<8;j++)s[i][j]/=d;for(let r=0;r<4;r++)if(r!==i){const k=s[r][i];for(let j=0;j<8;j++)s[r][j]-=k*s[i][j]}}for(let i=0;i<4;i++)for(let j=0;j<4;j++)o[j*4+i]=s[i][4+j];return o}
};
const hex=s=>[1,3,5].map(i=>(parseInt(s.slice(i,i+2),16)/255)**2.2);
// ------------------------------------------------------------------ files
const Load={done:0,total:0,watch:null,base:'art/',
 async raw(p){for(let i=0;;i++)try{const r=await fetch(Load.base+p+'?v=2');if(!r.ok)throw Error(r.status);return await r.arrayBuffer()}catch(e){if(i>2)throw Error('Part of the game did not load ('+p+'). Check your connection and try again.');await new Promise(r=>setTimeout(r,400+900*i))}},
 async step(j){Load.total++;try{return await j}finally{Load.done++;Load.watch&&Load.watch(Load.done/Load.total)}},
 // geometry travels squeezed
 bin:p=>Load.step(Load.big(p)),
 async big(p){const b=await Load.raw(p);if(typeof DecompressionStream!=='function')throw Error('This browser is too old for the game. Update it and try again.');return await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()},
 img:(p,size)=>Load.step((async()=>{const b=new Blob([await Load.raw(p)],{type:p.endsWith('.png')?'image/png':p.endsWith('.jpg')?'image/jpeg':'image/webp'});
  if(typeof createImageBitmap==='function')try{const o={premultiplyAlpha:'none',colorSpaceConversion:'none'};if(size){o.resizeWidth=o.resizeHeight=size;o.resizeQuality='high'}return await createImageBitmap(b,o)}catch{try{return await createImageBitmap(b)}catch{}}
  const u=URL.createObjectURL(b),im=new Image();im.src=u;await im.decode();URL.revokeObjectURL(u);return im})()),
 // a packed file: length of the head, the head as JSON, then the arrays it names
 unpack(ab){const v=new DataView(ab),k=v.getUint32(0,true),h=JSON.parse(new TextDecoder().decode(new Uint8Array(ab,4,k)));let p=4+k;p+=(4-p%4)%4;const T={u8:Uint8Array,i8:Int8Array,u16:Uint16Array,i16:Int16Array,u32:Uint32Array,f32:Float32Array};h.data={};for(const[n,t,c]of h.arrays){h.data[n]=new T[t](ab,p,c);p+=c*T[t].BYTES_PER_ELEMENT;p+=(4-p%4)%4}
  // byte columns kept as steps: put them back
  if(h.cols)for(const n in h.cols){const u=h.data[n],st=h.cols[n],m=u.length/st,o=new Uint8Array(u.length);for(let c=0;c<st;c++){let q=0;for(let i=0,j=c,k2=c*m;i<m;i++,j+=st,k2++){q=q+u[k2]&255;o[j]=q}}h.data[n]=o;if(n==='i'){const d=new Int32Array(o.buffer);let q=0;for(let i=0;i<d.length;i++){q+=d[i];d[i]=q}h.data[n]=new Uint32Array(d.buffer)}}return h}
};
