/* Backdrop mist. Depth in the venue raster is reciprocal camera-space Z.
   Integrate from the rear of the ring to the nearest visible set surface. */
(function(host){
'use strict';
const {min,max,floor,sqrt,round,exp}=Math;
// Scatter tint, layer centre, vertical span, sideways wind, rise, extinction.
const air=[
 [106,126,207, 1.2,9, .58,.09,.0047],
 [236,109, 46,-2.6,6,-.43,.82,.0058],
 [100,145,221, 1.7,9, .26,.13,.0032],
 [178,225,232,-1.4,6, .64,.53,.0061],
 [171,205,243,  .4,8,-1.3,.19,.0053]
];
const field=new Float32Array(4096);
let seed=173204;
for(let i=0;i<field.length;i++)field[i]=((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
// A smooth periodic 3D field, advected in world coordinates. No frame jitter.
function sample(x,y,z){
 const X=floor(x),Y=floor(y),Z=floor(z);
 let a=x-X,b=y-Y,d=z-Z;
 a*=a*(3-2*a);b*=b*(3-2*b);d*=d*(3-2*d);
 const l=X&15,r=(X+1)&15,u=(Y&15)<<4,v=((Y+1)&15)<<4,k=(Z&15)<<8,n=((Z+1)&15)<<8;
 const i=k+u,j=k+v,p=n+u,q=n+v;
 return (1-d)*((1-b)*(field[i+l]*(1-a)+field[i+r]*a)+b*(field[j+l]*(1-a)+field[j+r]*a))
       +d*((1-b)*(field[p+l]*(1-a)+field[p+r]*a)+b*(field[q+l]*(1-a)+field[q+r]*a))
}
let haze,ctx,img;
host.venueMist=function(s,c,buf,t){
 const {w,h,depth,cx,cy,sx,sy}=buf,m=s.camera.matrixWorld.elements;
 const [red,green,blue,level,span,wind,rise,strength]=air[s.zone];
 const low=!s.ultra&&(s.detailTier>0||!s.high&&!s.tour);
 const scale=min(1,(low?72:s.ultra?152:108)/max(w,h));
 const W=max(1,round(w*scale)),H=max(1,round(h*scale));
 if(!img||img.width!==W||img.height!==H){
   haze=document.createElement('canvas');haze.width=W;haze.height=H;
   ctx=haze.getContext('2d');img=ctx.createImageData(W,H)
 }
 const data=img.data,step=low?8:5.4,dx=w/W,dy=h/H;
 const fx=m[12]-wind*t,fz=m[14]+t*.17,fy=m[13]-rise*t;
 for(let j=0,pos=0;j<H;j++){
   const row=(j+.5)*dy,v=(row-.5-cy)/sy;
   const ox=m[4]*v-m[8],oy=m[5]*v-m[9],oz=m[6]*v-m[10];
   const line=floor(row)*w;
   for(let i=0;i<W;i++,pos+=4){
     const col=(i+.5)*dx,u=(col-.5-cx)/sx;
     const x=ox+m[0]*u,y=oy+m[1]*u,z=oz+m[2]*u;
     const inv=depth[line+floor(col)];
     const end=inv?min(60,1/inv):60;
     data[pos+3]=0;
     if(z>=-.001||end<3.2)continue;
     // Samples stay on fixed world Z slices. Clip the last slice at the
     // occluder instead of moving every layer when a train or shuttle passes.
     const rate=-1/z,stop=max(-35,m[14]+z*end),start=min(-2.6,m[14]+z*3.2);
     if(start<=stop)continue;
     let density=0;
     for(let far=-2.6;far>stop;far-=step){
       const front=min(far,start),back=max(far-step,stop);
       if(front<=back)continue;
       const d=(m[14]-(front+back)*.5)*rate;
       const altitude=(m[13]+d*y-level)/span;
       const f=sample((fx+x*d)*.137,(fy+y*d)*.272,(fz+z*d)*.164);
       density+=(front-back)*(.18+1.64*f*f)/(1+altitude*altitude)
     }
     const tau=density*rate*sqrt(1+u*u+v*v)*strength;
     data[pos]=red;data[pos+1]=green;data[pos+2]=blue;
     data[pos+3]=255*min(.15,1-exp(-tau))
   }
 }
 ctx.putImageData(img,0,0);
 c.save();c.globalCompositeOperation='source-over';c.globalAlpha=1;c.imageSmoothingEnabled=true;
 c.drawImage(haze,0,0,c.canvas.width,c.canvas.height);c.restore()
};
})(window);
