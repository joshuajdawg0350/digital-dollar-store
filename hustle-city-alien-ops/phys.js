'use strict';
// Solid ground: rays, bodies that walk, and the map of where feet can go. All against the real triangles of the level.
const Phys=(()=>{
const {sin,cos,sqrt,abs,min,max,floor}=Math,hypot=(a,b=0,c=0)=>sqrt(a*a+b*b+c*c);let P,I,Mt,Nr,nt,x0=-30,z0=-16,nx=62,nz=132,off,list,stamp,tick=0;
// what a bullet meets: 0 stone, 1 earth, 2 metal, 3 bone shell, 4 glass, 5 ship metal, 6 light vein, 7 brick
const KIND=[0,0,0,7,0,0,2,2,1,5,3,6,4,2,2,2,2,5,2,2];
function init(h){const p=h.data.p,n=p.length;P=new Float32Array(n);for(let i=0;i<n;i++)P[i]=p[i]/32767*128;I=h.data.i;Mt=h.data.m;nt=I.length/3;Nr=new Float32Array(nt*3);const cnt=new Uint32Array(nx*nz+1);const box=new Uint8Array(nt*4);
 for(let t=0;t<nt;t++){const a=I[t*3]*3,b=I[t*3+1]*3,c=I[t*3+2]*3,ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],vx=P[c]-P[a],vy=P[c+1]-P[a+1],vz=P[c+2]-P[a+2];let x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;const l=hypot(x,y,z)||1;Nr[t*3]=x/l;Nr[t*3+1]=y/l;Nr[t*3+2]=z/l;
  const q=(v,o,m)=>max(0,min(m-1,floor(v-o)));const a0=q(min(P[a],P[b],P[c]),x0,nx),a1=q(max(P[a],P[b],P[c]),x0,nx),b0=q(min(P[a+2],P[b+2],P[c+2]),z0,nz),b1=q(max(P[a+2],P[b+2],P[c+2]),z0,nz);box[t*4]=a0;box[t*4+1]=a1;box[t*4+2]=b0;box[t*4+3]=b1;for(let i=b0;i<=b1;i++)for(let j=a0;j<=a1;j++)cnt[i*nx+j+1]++}
 for(let i=0;i<nx*nz;i++)cnt[i+1]+=cnt[i];off=cnt;list=new Uint32Array(cnt[nx*nz]);const at=cnt.slice();for(let t=0;t<nt;t++)for(let i=box[t*4+2];i<=box[t*4+3];i++)for(let j=box[t*4];j<=box[t*4+1];j++)list[at[i*nx+j]++]=t;stamp=new Uint32Array(nt)}
// the first surface along a ray. returns {t,n,p,k,tri} or null
const R={t:0,n:[0,0,0],p:[0,0,0],k:0,tri:0};
function ray(o,d,far=200,skipGlass){const h=rayW(o,d,far,skipGlass),e=api.extra&&api.extra(o,d,h?h.t:far);return e||h}
function rayW(o,d,far,skipGlass){let best=far,hit=-1;tick++;const ox=o[0],oy=o[1],oz=o[2],dx=d[0],dy=d[1],dz=d[2];let cx=floor(ox-x0),cz=floor(oz-z0);
 let T=0;if(cx<0||cz<0||cx>=nx||cz>=nz){let a=0,b=far;for(const[p,q,m]of[[ox-x0,dx,nx],[oz-z0,dz,nz]]){if(abs(q)<1e-9){if(p<0||p>=m)return null}else{let u=(0-p)/q,v=(m-p)/q;if(u>v)[u,v]=[v,u];a=max(a,u);b=min(b,v)}}if(a>b)return null;T=a+1e-4;cx=max(0,min(nx-1,floor(ox+dx*T-x0)));cz=max(0,min(nz-1,floor(oz+dz*T-z0)))}
 const sx=dx>0?1:-1,sz=dz>0?1:-1,ix=abs(dx)<1e-9?1e9:1/abs(dx),iz=abs(dz)<1e-9?1e9:1/abs(dz);let tx=abs(dx)<1e-9?1e9:((dx>0?cx+1:cx)+x0-ox)/dx,tz=abs(dz)<1e-9?1e9:((dz>0?cz+1:cz)+z0-oz)/dz;
 for(;;){const c=cz*nx+cx;for(let i=off[c],e=off[c+1];i<e;i++){const t=list[i];if(stamp[t]===tick)continue;stamp[t]=tick;if(skipGlass&&Mt[t]===12)continue;const a=I[t*3]*3,b=I[t*3+1]*3,q=I[t*3+2]*3,ax=P[a],ay=P[a+1],az=P[a+2],ux=P[b]-ax,uy=P[b+1]-ay,uz=P[b+2]-az,vx=P[q]-ax,vy=P[q+1]-ay,vz=P[q+2]-az,px=dy*vz-dz*vy,py=dz*vx-dx*vz,pz=dx*vy-dy*vx,D=ux*px+uy*py+uz*pz;if(abs(D)<1e-10)continue;const f=1/D,rx=ox-ax,ry=oy-ay,rz=oz-az,u=(rx*px+ry*py+rz*pz)*f;if(u<0||u>1)continue;const kx=ry*uz-rz*uy,ky=rz*ux-rx*uz,kz=rx*uy-ry*ux,v=(dx*kx+dy*ky+dz*kz)*f;if(v<0||u+v>1)continue;const w=(vx*kx+vy*ky+vz*kz)*f;if(w>1e-4&&w<best){best=w;hit=t}}
  const next=min(tx,tz);if(next>best||next>far)break;if(tx<tz){cx+=sx;tx+=ix;if(cx<0||cx>=nx)break}else{cz+=sz;tz+=iz;if(cz<0||cz>=nz)break}}
 if(hit<0)return null;const s=Nr[hit*3]*dx+Nr[hit*3+1]*dy+Nr[hit*3+2]*dz>0?-1:1;return{t:best,n:[Nr[hit*3]*s,Nr[hit*3+1]*s,Nr[hit*3+2]*s],p:[ox+dx*best,oy+dy*best,oz+dz*best],m:Mt[hit],k:KIND[Mt[hit]],tri:hit}}
// is the way between two points open?
function open(a,b){const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=hypot(d[0],d[1],d[2]);if(l<.01)return true;return!ray(a,[d[0]/l,d[1]/l,d[2]/l],l-.05,true)}
function near(px,py,pz,ax,ay,az,bx,by,bz,cx,cy,cz,o){const abx=bx-ax,aby=by-ay,abz=bz-az,acx=cx-ax,acy=cy-ay,acz=cz-az,apx=px-ax,apy=py-ay,apz=pz-az,d1=abx*apx+aby*apy+abz*apz,d2=acx*apx+acy*apy+acz*apz;if(d1<=0&&d2<=0){o[0]=ax;o[1]=ay;o[2]=az;return}
 const bpx=px-bx,bpy=py-by,bpz=pz-bz,d3=abx*bpx+aby*bpy+abz*bpz,d4=acx*bpx+acy*bpy+acz*bpz;if(d3>=0&&d4<=d3){o[0]=bx;o[1]=by;o[2]=bz;return}const vc=d1*d4-d3*d2;if(vc<=0&&d1>=0&&d3<=0){const v=d1/(d1-d3);o[0]=ax+v*abx;o[1]=ay+v*aby;o[2]=az+v*abz;return}
 const cpx=px-cx,cpy=py-cy,cpz=pz-cz,d5=abx*cpx+aby*cpy+abz*cpz,d6=acx*cpx+acy*cpy+acz*cpz;if(d6>=0&&d5<=d6){o[0]=cx;o[1]=cy;o[2]=cz;return}const vb=d5*d2-d1*d6;if(vb<=0&&d2>=0&&d6<=0){const w=d2/(d2-d6);o[0]=ax+w*acx;o[1]=ay+w*acy;o[2]=az+w*acz;return}
 const va=d3*d6-d5*d4;if(va<=0&&d4-d3>=0&&d5-d6>=0){const w=(d4-d3)/((d4-d3)+(d5-d6));o[0]=bx+w*(cx-bx);o[1]=by+w*(cy-by);o[2]=bz+w*(cz-bz);return}const k=1/(va+vb+vc),v=vb*k,w=vc*k;o[0]=ax+abx*v+acx*w;o[1]=ay+aby*v+acy*w;o[2]=az+abz*v+acz*w}
const O=[0,0,0];
// push a ball out of everything it touches; fn(nx,ny,nz,depth)
function ball(c,r,fn){let any=false;const a0=max(0,floor(c[0]-r-x0)),a1=min(nx-1,floor(c[0]+r-x0)),b0=max(0,floor(c[2]-r-z0)),b1=min(nz-1,floor(c[2]+r-z0));tick++;for(let i=b0;i<=b1;i++)for(let j=a0;j<=a1;j++){const q=i*nx+j;for(let s=off[q],e=off[q+1];s<e;s++){const t=list[s];if(stamp[t]===tick)continue;stamp[t]=tick;const a=I[t*3]*3,b=I[t*3+1]*3,d=I[t*3+2]*3;const lo=min(P[a+1],P[b+1],P[d+1]),hi=max(P[a+1],P[b+1],P[d+1]);if(lo>c[1]+r||hi<c[1]-r)continue;const pd=(c[0]-P[a])*Nr[t*3]+(c[1]-P[a+1])*Nr[t*3+1]+(c[2]-P[a+2])*Nr[t*3+2];if(pd>r||pd<-r)continue;
   near(c[0],c[1],c[2],P[a],P[a+1],P[a+2],P[b],P[b+1],P[b+2],P[d],P[d+1],P[d+2],O);const X=c[0]-O[0],Y=c[1]-O[1],Z=c[2]-O[2],l2=X*X+Y*Y+Z*Z;if(l2>=r*r||l2<1e-12)continue;const l=sqrt(l2),k=(r-l)/l;c[0]+=X*k;c[1]+=Y*k;c[2]+=Z*k;any=true;if(fn)fn(X/l,Y/l,Z/l,r-l,Mt[t])}}return any}
// a standing body: feet at p, radius r, height h. moves by v*dt, slides, reports the ground
function walk(b,dt){const r=b.r||.32,h=b.h,p=b.p,v=b.v,n=max(1,Math.ceil(hypot(v[0],v[1],v[2])*dt/(r*.7)));b.ground=false;b.wall=null;for(let s=0;s<n;s++){p[0]+=v[0]*dt/n;p[1]+=v[1]*dt/n;p[2]+=v[2]*dt/n;for(let it=0;it<3;it++){let hit=false;for(const y of h>1.3?[r,h*.5,h-r]:[r,h-r]){const c=[p[0],p[1]+y,p[2]];if(ball(c,r,(X,Y,Z,d,m)=>{if(Y>.55&&y===r){b.ground=true;b.mat=m;if(v[1]<0)v[1]=0}else{const q=v[0]*X+v[1]*Y+v[2]*Z;if(q<0){v[0]-=X*q;if(Y<-.3||Y>.3)v[1]-=Y*q;v[2]-=Z*q}if(abs(Y)<.4)b.wall=[X,Z]}})){hit=true;p[0]=c[0];p[1]=c[1]-y;p[2]=c[2]}}if(!hit)break}if(api.push)api.push(b,r)}
 // stay on the ground when walking down a slope
 if(!b.ground&&b.was&&v[1]<=.1){const g=ray([p[0],p[1]+.4,p[2]],[0,-1,0],.72,true);if(g&&g.n[1]>.55){p[1]=g.p[1];b.ground=true;b.mat=g.m;v[1]=0}}b.was=b.ground}
const floorAt=(x,z,y=2,d=6)=>{const h=ray([x,y,z],[0,-1,0],d,true);return h?h.p[1]:null};
// ---------------------------------------------------------------- where feet can go: half metre squares
const G={nx:96,nz:236,x0:-24,z0:-10,s:.5,h:null,ok:null};
function nav(h){G.h=h.data.h;G.ok=h.data.ok}
const cell=(x,z)=>{const i=floor((x-G.x0)/G.s),j=floor((z-G.z0)/G.s);return i<0||j<0||i>=G.nx||j>=G.nz?-1:j*G.nx+i},mid=c=>[G.x0+(c%G.nx+.5)*G.s,G.h[c]/500,G.z0+(floor(c/G.nx)+.5)*G.s];
function nearest(x,z){let c=cell(max(G.x0+.1,min(G.x0+G.nx*G.s-.1,x)),max(G.z0+.1,min(G.z0+G.nz*G.s-.1,z)));if(c>=0&&G.ok[c])return c;const i0=c%G.nx,j0=floor(c/G.nx);for(let r=1;r<14;r++){let b=-1,d=1e9;for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){if(max(abs(i),abs(j))!==r)continue;const X=i0+i,Z=j0+j;if(X<0||Z<0||X>=G.nx||Z>=G.nz)continue;const q=Z*G.nx+X;if(G.ok[q]&&i*i+j*j<d){d=i*i+j*j;b=q}}if(b>=0)return b}return -1}
const DI=[1,-1,0,0,1,1,-1,-1],DJ=[0,0,1,-1,1,-1,1,-1],DC=[10,10,10,10,14,14,14,14];
// distance of every square to a goal (whole map in a few thousandths of a second)
function field(goals,F,cap=60000){const N=G.nx*G.nz;F=F&&F.length===N?F:new Uint16Array(N);F.fill(65535);const B=[];const push=(c,d)=>{(B[d]||(B[d]=[])).push(c)};for(const g of goals){const c=nearest(g[0],g[2]);if(c>=0){F[c]=0;push(c,0)}}for(let d=0;d<B.length&&d<cap;d++){const l=B[d];if(!l)continue;for(let q=0;q<l.length;q++){const c=l[q];if(F[c]!==d)continue;const i=c%G.nx,j=floor(c/G.nx);for(let k=0;k<8;k++){const X=i+DI[k],Z=j+DJ[k];if(X<0||Z<0||X>=G.nx||Z>=G.nz)continue;const n=Z*G.nx+X;if(!G.ok[n]||abs(G.h[n]-G.h[c])>210)continue;if(k>3&&(!G.ok[j*G.nx+X]||!G.ok[Z*G.nx+i]))continue;const e=d+DC[k]+(G.ok[n]===2?5:0);if(e<F[n]){F[n]=e;push(n,e)}}}B[d]=null}return F}
// which way downhill from here
function flow(F,x,z){let c=cell(x,z);if(c<0||!G.ok[c]||F[c]===65535){c=nearest(x,z);if(c<0)return null;const m=mid(c),l=hypot(m[0]-x,m[2]-z)||1;return[(m[0]-x)/l,(m[2]-z)/l,F[c]]}const i=c%G.nx,j=floor(c/G.nx);let best=F[c],b=-1;for(let k=0;k<8;k++){const X=i+DI[k],Z=j+DJ[k];if(X<0||Z<0||X>=G.nx||Z>=G.nz)continue;const n=Z*G.nx+X;if(!G.ok[n]||F[n]>=best||abs(G.h[n]-G.h[c])>210)continue;if(k>3&&(!G.ok[j*G.nx+X]||!G.ok[Z*G.nx+i]))continue;best=F[n];b=n}if(b<0)return[0,0,F[c]];const m=mid(b),l=hypot(m[0]-x,m[2]-z)||1;return[(m[0]-x)/l,(m[2]-z)/l,F[c]]}
const api={init,ray,open,ball,walk,floorAt,nav,field,flow,nearest,cell,mid,G,KIND,get tris(){return nt},extra:null,push:null};return api
})();
