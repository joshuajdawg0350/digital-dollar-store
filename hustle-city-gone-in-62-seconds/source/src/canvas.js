// Compatibility renderer for browsers without WebGL 2. Project the same
// scene graph into a small depth buffer with perspective-correct UVs.
function canvasRenderer(canvas){
 const g=canvas.getContext('2d',{alpha:false});if(!g)throw Error('Graphics unavailable');
 const textures=new WeakMap(),cam=e.matrixWorld.clone(),mv=cam.clone(),v=Ci();
 let W,H,image,pixels,Z,F,rx,ry,tint,alpha,light,dim,colors,tex,lit,gloss;
 let verts=new Float32Array(300000);
 const clipped=new Float32Array(36);
 const pack=(r,g,b)=>0xff000000|(Math.min(255,b)<<16)|(Math.min(255,g)<<8)|Math.min(255,r);
 function texture(t){
   if(!t||!t.image)return null;
   if(!textures.has(t)){
     const c=document.createElement('canvas'),a=c.getContext('2d');
     c.width=Math.min(t.image.width,512);c.height=Math.min(t.image.height,512);
     try{a.drawImage(t.image,0,0,c.width,c.height);textures.set(t,{w:c.width,h:c.height,d:a.getImageData(0,0,c.width,c.height).data,flip:t.flipY})}catch{textures.set(t,null)}
   }
   return textures.get(t)
 }
 function shade(A,B,C,r,g,b){
   const x=clipped[A],y=clipped[A+1],a=clipped[B],d=clipped[B+1],u=clipped[C],v=clipped[C+1];
   const x0=Math.max(0,Math.ceil(Math.min(x,a,u))),x1=Math.min(W-1,Math.floor(Math.max(x,a,u)));
   if(x1<x0)return;
   const y0=Math.max(0,Math.ceil(Math.min(y,d,v))),y1=Math.min(H-1,Math.floor(Math.max(y,d,v)));
   if(y1<y0)return;
   const det=(a-x)*(v-y)-(u-x)*(d-y);if(Math.abs(det)<.0001)return;
   const p=(v-y)/det,q=(x-u)/det,l=(y-d)/det,m=(a-x)/det;
   const z0=clipped[A+2],zb=clipped[B+2]-z0,zc=clipped[C+2]-z0;
   const t0=clipped[A+3],tb=clipped[B+3]-t0,tc=clipped[C+3]-t0;
   const s0=clipped[A+4],sb=clipped[B+4]-s0,sc=clipped[C+4]-s0;
   const solid=pack(r,g,b);
   for(let j=y0;j<=y1;j++){
      let h=p*(x0-x)+q*(j-y),k=l*(x0-x)+m*(j-y);
      for(let i=x0+j*W,end=x1+j*W;i<=end;i++,h+=p,k+=l){
         if(h<-.00001||k<-.00001||h+k>1.00001)continue;
         const z=z0+h*zb+k*zc;if(z<Z[i])continue;
         if(!tex&&alpha===1){Z[i]=z;pixels[i]=solid;continue}
         let R=r,G=g,B=b,f=alpha;
         if(tex){
           const tu=(t0+h*tb+k*tc)/z,tv=(s0+h*sb+k*sc)/z;
           const col=Math.floor((tu-Math.floor(tu))*tex.w),row=Math.floor((tv-Math.floor(tv))*tex.h);
           const n=((tex.flip?tex.h-row-1:row)*tex.w+col)*4;
           const t=tex.d;
           f*=t[n+3]/255;if(f<.02)continue;
           R*=t[n]/255;G*=t[n+1]/255;B*=t[n+2]/255;
         }
         if(f<.997){let old=pixels[i];R=R*f+(old&255)*(1-f);G=G*f+(old>>8&255)*(1-f);B=B*f+(old>>16&255)*(1-f)}
         if(f>.77)Z[i]=z;
         pixels[i]=pack(R,G,B)
      }
   }
 }
 function triangle(a,b,c){
   let i=a*6,j=b*6,k=c*6;
   const p=verts,za=p[i+2],zb=p[j+2],zc=p[k+2];
   if(za<.092&&zb<.092&&zc<.092)return;
   if((p[i]>rx*za&&p[j]>rx*zb&&p[k]>rx*zc)||(p[i]<-rx*za&&p[j]<-rx*zb&&p[k]<-rx*zc)||(p[i+1]>ry*za&&p[j+1]>ry*zb&&p[k+1]>ry*zc)||(p[i+1]<-ry*za&&p[j+1]<-ry*zb&&p[k+1]<-ry*zc))return;
   if(za>.092&&zb>.092&&zc>.092){
      const x=p[i]*F/za+W*.5,y=H*.5-p[i+1]*F/za,xx=p[j]*F/zb+W*.5,yy=H*.5-p[j+1]*F/zb,xxx=p[k]*F/zc+W*.5,yyy=H*.5-p[k+1]*F/zc;
      if(Math.ceil(Math.min(x,xx,xxx))>Math.max(x,xx,xxx)||Math.ceil(Math.min(y,yy,yyy))>Math.max(y,yy,yyy))return;
   }
   let n=0;
   for(let t=0;t<3;t++){
     const o=t===0?i:t===1?j:k,w=t===0?j:t===1?k:i;
     const z=p[o+2],f=p[w+2];
     if(z>=.092){
       let l=1/z;clipped[n++]=W/2+p[o]*F*l;clipped[n++]=H/2-p[o+1]*F*l;clipped[n++]=l;clipped[n++]=p[o+3]*l;clipped[n++]=p[o+4]*l
     }
     if((z>=.092)!==(f>=.092)){
       let l=1/.092,b=(.092-z)/(f-z);
       clipped[n++]=W/2+lerp(p[o],p[w],b)*F*l;clipped[n++]=H/2-lerp(p[o+1],p[w+1],b)*F*l;clipped[n++]=l;
       clipped[n++]=lerp(p[o+3],p[w+3],b)*l;clipped[n++]=lerp(p[o+4],p[w+4],b)*l
     }
   }
   if(n<15)return;
   const ax=p[j]-p[i],ay=p[j+1]-p[i+1],az=zb-za,bx=p[k]-p[i],by=p[k+1]-p[i+1],bz=zc-za;
   let nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;
   const length=Math.sqrt(nx*nx+ny*ny+nz*nz)||1;
   const orient=nx*p[i]+ny*p[i+1]+nz*za>0?-1/length:1/length;
   nx*=orient;ny*=orient;nz*=orient;
   const sunlit=lit?Math.max(0,nx*light.x+ny*light.y+nz*light.z):0;
   let br=lit?.67+.22*ny+.46*sunlit:1;
   let spec=0;
   if(gloss){
     let y=ny*2*(-nz);
     spec=gloss*(Math.max(0,y)*73+Math.pow(1-Math.abs(nz),3)*72+Math.max(0,1-Math.abs(y-.22)*10)*46+Math.pow(sunlit,22)*95)
   }
   let R=tint[0],G=tint[1],B=tint[2];
   if(colors){R*=Math.sqrt(colors[a*3]);G*=Math.sqrt(colors[a*3+1]);B*=Math.sqrt(colors[a*3+2])}
   const fog=dim,con=1-fog;
   R=(R*br+spec*.88)*con+229*fog;G=(G*br+spec)*con+181*fog;B=(B*br+spec*1.22)*con+155*fog;
   shade(0,5,10,R,G,B);if(n===20)shade(0,10,15,R,G,B)
 }
 function mesh(obj,model,col){
   const geo=obj.geometry,mat=obj.material;
   if(!mat.color||!mat.visible||mat.opacity<.02||!geo.attributes.position)return;
   const ma=model.elements;
   const dist=Math.abs(ma[12]-e.position.x)+Math.abs(ma[14]-e.position.z);
   if(dist>460)return;
   if(dist>215&&obj.isInstancedMesh&&Math.abs(ma[5])<10&&Math.abs(ma[0])+Math.abs(ma[2])+Math.abs(ma[10])<95)return;
   mv.multiplyMatrices(cam,model);
   const m=mv.elements;
   if(obj.isInstancedMesh){
     const rad=.9*Math.max(Math.abs(ma[0])+Math.abs(ma[2]),Math.abs(ma[5]),Math.abs(ma[8])+Math.abs(ma[10]));
     if(m[14]>rad||Math.abs(m[12])>rx*(-m[14]+rad)+rad||Math.abs(m[13])>ry*(-m[14]+rad)+rad||dist>78&&rad<2.9)return
   }
   const pos=geo.attributes.position,uv=geo.attributes.uv,idx=geo.index?.array,N=pos.count;
   if(N*6>verts.length)verts=new Float32Array(N*6);
   tex=texture(mat.map);lit=!mat.isMeshBasicMaterial;
   const u=mat.color,t=col||{r:1,g:1,b:1};
   tint=[255*Math.sqrt(u.r*t.r),255*Math.sqrt(u.g*t.g),255*Math.sqrt(u.b*t.b)];
   alpha=mat.transparent?mat.opacity:1;dim=Math.min(.84,Math.max(0,(dist-45)/460));
   colors=mat.vertexColors?geo.attributes.color?.array:null;
   gloss=lit?Math.max(mat.clearcoat||0,(mat.metalness||0)*(1-mat.roughness)):0;
   if(obj.isSkinnedMesh)obj.skeleton.update();
   let sz=mat.map?.repeat.x||1;
   for(let l=0,i=0;l<N;l++,i+=6){
     let x=pos.getX(l),y=pos.getY(l),z=pos.getZ(l);
     if(obj.isSkinnedMesh){obj.applyBoneTransform(l,v.set(x,y,z));x=v.x;y=v.y;z=v.z}
     verts[i]=m[0]*x+m[4]*y+m[8]*z+m[12];verts[i+1]=m[1]*x+m[5]*y+m[9]*z+m[13];verts[i+2]=-(m[2]*x+m[6]*y+m[10]*z+m[14]);
     if(tex&&uv){verts[i+3]=uv.getX(l)*sz;verts[i+4]=uv.getY(l)*sz}
   }
   if(idx)for(let i=0;i<idx.length;i+=3)triangle(idx[i],idx[i+1],idx[i+2]);
   else for(let i=0;i<N;i+=3)triangle(i,i+1,i+2)
 }
 const inst=mv.clone(),col=new $e();
 function render(scene,camera){
   scene.updateMatrixWorld();camera.updateMatrixWorld();cam.copy(camera.matrixWorldInverse);
   F=H/2*camera.projectionMatrix.elements[5];rx=W/(2*F);ry=H/(2*F);
   light=Ci(-.63,.62,-.56).transformDirection(cam);light.z*=-1;
   Z.fill(0);
   const horizon=H/2-F*cam.elements[6]/cam.elements[5];
   for(let y=0;y<H;y++){
     const b=Dt((horizon-y)/(H*.55),0,1);
     pixels.fill(pack(255-b*182,196-b*73,149+b*42),y*W,(y+1)*W)
   }
   const late=[],sprites=[];
   scene.traverseVisible(obj=>{
     if(obj===sky)return;
     if(obj.isSprite){sprites.push(obj);return}
     if(!obj.isMesh)return;
     if(obj.isInstancedMesh){
       for(let i=0;i<obj.count;i++){
         obj.getMatrixAt(i,inst);
         if(obj.instanceColor)obj.getColorAt(i,col);
         mesh(obj,inst,obj.instanceColor?col:null)
       }
     }else if(obj.material.transparent)late.push(obj);else mesh(obj,obj.matrixWorld)
   });
   for(let o of late)mesh(o,o.matrixWorld);
   g.putImageData(image,0,0);
   for(let o of sprites){
     let a=o.material;if(!a.opacity||!a.color)continue;
     v.setFromMatrixPosition(o.matrixWorld).applyMatrix4(cam);
     if(v.z>-.3)continue;
     let x=W/2-F*v.x/v.z,y=H/2+F*v.y/v.z;
     if(x<0||x>=W||y<0||y>=H||Z[Math.floor(x)+Math.floor(y)*W]>1/(-v.z-.21))continue;
     const r=Math.abs(o.scale.x*F/v.z)*(o.parent===s?.51:.32);if(r<.35||r>W*2)continue;
     const grd=g.createRadialGradient(x,y,0,x,y,r),hex='#'+a.color.getHexString();
     grd.addColorStop(0,hex);grd.addColorStop(1,hex+'00');g.fillStyle=grd;g.globalAlpha=a.opacity;g.fillRect(x-r,y-r,2*r,2*r)
   }
   g.globalAlpha=1
 }
 return {cpu:true,shadowMap:{},setPixelRatio(){},setSize(w,h){
   const factor=Math.min(1,Math.sqrt((quality===2?515000:quality===1?304000:started?154000:399000)/(w*h)));
   canvas.width=W=Math.floor(w*factor);canvas.height=H=Math.floor(h*factor);
   image=g.createImageData(W,H);pixels=new Uint32Array(image.data.buffer);Z=new Float32Array(W*H)
 },render}
}
