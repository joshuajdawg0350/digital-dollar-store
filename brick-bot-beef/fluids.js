/* Tileable value noise, advection along the cascade and ray-plane sampling
   across the molten floor. Both layers stay in world space during camera moves. */
(function(host){
'use strict';
const {sin,cos,abs,min,max,floor}=Math;
let field,foam;
function noise(){
 if(field)return field;
 field=new Uint8Array(256*256);
 let n=1384953;
 const r=()=>((n=Math.imul(1664525,n)+1013904223|0)>>>0)/4294967296;
 for(let size=4;size<=256;size*=2){
   const mask=size-1,f=size/256,weight=107*(4/size)**.54;
   const grid=Float32Array.from({length:size*size},r);
   for(let i=0;i<256;i++){
     const v=i*f,y=(v|0)*size,yy=(((v|0)+1)&mask)*size,b=v-(v|0);
     for(let j=0;j<256;j++){
       const u=j*f,x=u|0,xx=x+1&mask,a=u-x;
       field[i*256+j]+=weight*((1-b)*(grid[y+x]*(1-a)+grid[y+xx]*a)+b*(grid[yy+x]*(1-a)+grid[yy+xx]*a))
     }
   }
 }
 return field
}
// Interpolate each periodic octave before warping the next. Rounding the
// first coordinates makes all the fine streaks jump four texels together.
function sample(tex,x,y){
 const u=floor(x),v=floor(y),l=u&255,r=(u+1)&255,a=(v&255)<<8,b=((v+1)&255)<<8;
 const fx=x-u,fy=y-v;
 return (1-fy)*((1-fx)*tex[a+l]+fx*tex[a+r])+fy*((1-fx)*tex[b+l]+fx*tex[b+r])
}
host.paintMelt=function(buf,cam,t,pulse){
 const {w,h,depth,pixels,cx,cy,sy,sx}=buf,m=cam.matrixWorld.elements,o=cam.position;
 const tiles=noise();
 const level=-6.63-o.y,dx=m[0]/sx,dz=m[2]/sx;
 for(let j=0;j<h;j++){
   const v=(j-cy)/sy,vy=v*m[5]-m[9];
   if(vy>-.015)continue;
   const d=level/vy,recip=1/d;
   if(d>60)continue;
   let x=o.x+d*(v*m[4]-m[8]-cx*dx),z=o.z+d*(v*m[6]-m[10]-cx*dz);
   const hX=d*dx,hZ=d*dz;
   // Project one pixel on the molten floor. Fade sub-pixel detail at the
   // grazing end of a shot, once per scanline rather than once per fragment.
   const footprint=max(abs(hX)*21,abs(hZ)*39,abs(d/(sy*vy))*
       max(21*abs(m[5]*m[8]-m[9]*m[4]),39*abs(m[5]*m[10]-m[9]*m[6])));
   const detail=min(1,max(0,(7-footprint)/5.5));
   for(let i=0,a=j*w;i<w;i++,a++,x+=hX,z+=hZ){
     if(z>-2.8||z< -48||depth[a]>recip)continue;
     const s=x*21+t*12,q=z*39+t*3;
     const w1=sample(tiles,s,q),w2=sample(tiles,s*2-t*23,q*2+w1*.42);
     const fine=detail>0?152+detail*(sample(tiles,s*4+q,q*3+w2*.39)-152):152;
     const energy=abs((w1-147)*.63+(w2-148)*.34+(fine-150)*.25);
     const core=max(.0,1-energy*.048),a1=min(1,1.38*core+.16+(fine-96)*.002);
     const glow=max(0,core*core*core+max(0,w2-139)*.005),fade=min(.90,max(0,(-z-17)*.032));
     const r=min(255,(55+208*a1)*(1-fade)+125*fade);
     const g=min(255,(12+45*a1+172*glow+16*pulse)*(1-fade)+42*fade);
     const b=min(255,(14+max(0,glow-.52)*113)*(1-fade)+35*fade);
     pixels[a]=((min(1,(48+z)*.042,(-2.8-z)*.92)*255)<<24)|(b<<16)|(g<<8)|r;depth[a]=recip
   }
 }
};
// Refract a grid of light rays through four travelling waves. Where the
// rays converge, their accumulated density makes moving filaments of light.
// This small periodic field is shared by all four spillways.
let rays;
const waves=new Float32Array(4*128);
function caustics(t){
 if(!rays)rays=new Float32Array(128*128);
 rays.fill(0);
 for(let n=0;n<128;n++){
   const a=n*Math.PI/64;
   waves[n]=3.54*sin(a+1.57*t);
   waves[n+128]=1.58*sin(a-1.88*t);
   waves[n+256]=1.23*sin(a+2.23*t);
   waves[n+384]=.69*sin(a-1.34*t)
 }
 for(let j=0;j<128;j++)for(let i=0;i<128;i++){
   const a=waves[(i+2*j)&127],b=waves[128+((3*i-j)&127)];
   const c=waves[256+((2*i+3*j)&127)],d=waves[384+((4*i-3*j)&127)];
   const x=i+a+3*b+2*c+4*d,y=j+2*a-b+3*c-3*d;
   const u=floor(x),v=floor(y),l=u&127,r=(u+1)&127,k=(v&127)<<7,h=((v+1)&127)<<7;
   const fx=x-u,fy=y-v;
   rays[k+l]+=(1-fx)*(1-fy);rays[k+r]+=fx*(1-fy);
   rays[h+l]+=(1-fx)*fy;rays[h+r]+=fx*fy
 }
 return rays
}
host.lightSpillways=function(buf,spills,t){
 const {w,h,depth,pixels,cx,cy,sy,sx}=buf;
 let tex;
 for(const zone of spills){
   const {x,y,z,w:width,toView}=zone,m=toView.elements;
   // Restrict work to visible rectangles. Inspect the actual depth sample
   // inside each rectangle to exclude the sky, palms, bridge and dry stone.
   const half=width*1.27;
   let left=w,top=h,right=0,bottom=0;
   for(let j=0;j<8;j++){
     const X=x+(j&1?half:-half),Y=y+(j&2?1:-13),Z=j&4?z+.36:-.18;
     const inv=1/max(.1,-(m[2]*X+m[6]*Y+m[10]*Z+m[14]));
     const U=cx+sx*(m[0]*X+m[4]*Y+m[8]*Z+m[12])*inv;
     const V=cy+sy*(m[1]*X+m[5]*Y+m[9]*Z+m[13])*inv;
     left=min(left,U);top=min(top,V);right=max(right,U);bottom=max(bottom,V)
   }
   left=max(0,floor(left));top=max(0,floor(top));
   right=min(w,right);bottom=min(h,bottom);
   if(right<=left||bottom<=top)continue;
   if(!tex)tex=caustics(t);
   const q=toView.clone().invert().elements;
   const dx=q[0]/sx,dy=q[1]/sx,dz=q[2]/sx;
   const fade=max(.24,min(1,sx*width*.036/max(.01,-m[14])));
   for(let j=top;j<bottom;j++){
     const v=(j-cy)/sy;
     let X=(left-cx)*dx+v*q[4]-q[8],Y=(left-cx)*dy+v*q[5]-q[9],Z=(left-cx)*dz+v*q[6]-q[10];
     for(let i=left,k=j*w+i;i<right;i++,k++,X+=dx,Y+=dy,Z+=dz){
       if(!depth[k])continue;
       const d=1/depth[k],a=q[12]+X*d-x,b=q[13]+Y*d-y,c=q[14]+Z*d;
       if(c<-.18||c>z+.36||abs(a)>half||b>1||b< -13)continue;
       const wet=min(1,(1-abs(a)/half)*2.25,(1-b)*.88,(13+b)*.14)*fade;
       const u=(a+c*.35)*36+x*49,v=(b-c*.56)*51+y*23;
       const I=floor(u),J=floor(v),l=I&127,r=(I+1)&127,A=(J&127)<<7,B=((J+1)&127)<<7;
       const tx=u-I,ty=v-J;
       const light=(1-ty)*((1-tx)*tex[A+l]+tx*tex[A+r])+ty*((1-tx)*tex[B+l]+tx*tex[B+r]);
       if(light<1.2)continue;
       const f=min(1,(light-1.2)*.34)*wet,rgb=pixels[k];
       pixels[k]=(rgb&0xff000000)|(min(255,(rgb&255)+30*f)|0)|
         (min(255,((rgb>>8)&255)+62*f)<<8)|(min(255,((rgb>>16)&255)+69*f)<<16)
     }
   }
 }
};
function streaks(){
 if(foam)return foam;
 const tex=noise(),cv=foam=document.createElement('canvas');
 // One continuous sheet for the whole waterfall, with a wrapped gutter
 // and a second vertical repeat so the scroll seam never crosses a panel.
 cv.width=576;cv.height=1024;
 const c=cv.getContext('2d'),img=c.createImageData(cv.width,512),p=img.data;
 for(let y=0;y<512;y++)for(let k=0;k<cv.width;k++){
   const x=(k-32)&511,row=(y>>1)<<8,i=(k+y*cv.width)*4;
   const a=tex[(x>>1)+row],b=tex[((x+(a>>4))&255)+row];
   const ridge=tex[((x*2+(a>>3))&255)+row];
   const u=min(1,max(0,((b-131)*.75+.76*(ridge-147)+(a-141)*.46)/53));
   p[i]=115+149*u;p[i+1]=185+80*u;p[i+2]=215+55*u;p[i+3]=76+149*u
 }
 c.putImageData(img,0,0);c.putImageData(img,0,512);return cv
}
host.whiteWater=function(c,points,t,flow){
 const [a,b,d,e]=points;
 const dx=(b[0]-a[0]+d[0]-e[0])*.5,dy=(b[1]-a[1]+d[1]-e[1])*.5;
 const ex=(e[0]-a[0]+d[0]-b[0])*.5,ey=(e[1]-a[1]+d[1]-b[1])*.5;
 if(abs(dx*ey-dy*ex)<.37)return;
 c.save();c.beginPath();for(const p of points)c.lineTo(p[0],p[1]);c.closePath();c.clip();
 c.transform(dx,dy,ex,ey,(3*a[0]+b[0]+e[0]-d[0])*.25,(3*a[1]+b[1]+e[1]-d[1])*.25);
 // Parameters are in cascade space, independent of the camera and display size.
 const {row,col,steps,count,seed}=flow;
 const phase=seed*.173+2*row/steps-.85*t,offset=phase-floor(phase);
 c.globalAlpha=.81;
 c.drawImage(streaks(),-col-count/16,-offset*steps*.5,count*1.125,steps);
 c.restore()
};
})(globalThis);
