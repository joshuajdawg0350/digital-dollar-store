// Local planar reflections on the polished inset of each moving deck tile.
// A small reflected-ray buffer sees rigid proxies attached to the posed bones.
// No copies of the framebuffer, high-poly draws or GPU synchronization.
(function(T){
'use strict';
const {abs,max,min,sqrt,round}=Math, clamp=x=>min(1,max(0,x));
const gain=[.245,.139,.235,.368,.184],N=36;
const boxes=[],visible=[],matrix=new T.Matrix4(),worldToClip=new T.Matrix4();
let count=0,canvas,ctx,image,depth,width,height;
function box(joint,y,z,w,h,d,color){
  let b=boxes[count++];
  if(!b)b=boxes[count-1]={axes:new Float64Array(9)};
  const m=joint.matrixWorld.elements,a=b.axes;
  b.x=m[4]*y+m[8]*z+m[12]; b.y=m[5]*y+m[9]*z+m[13]; b.z=m[6]*y+m[10]*z+m[14];
  // Joints have uniform scale. Store the three unit axes and half extents.
  const k=sqrt(m[0]*m[0]+m[1]*m[1]+m[2]*m[2]);
  for(let i=0;i<3;i++)for(let j=0;j<3;j++)a[i*3+j]=m[i*4+j]/k;
  b.w=w*k*.5;b.h=h*k*.5;b.d=d*k*.5;
  b.rr=b.w*b.w+b.h*b.h+b.d*b.d;b.radius=sqrt(b.rr);
  b.color=color
}
function rig(bot,hp){
  const [paint,dark,bright,trim,,rubber]=bot.colors;
  const shell=Battle.fraction(hp);
  box(bot.body,.15,0,1.53,.61,1.08,dark);
  box(bot.body,1,0,2+.28*shell,1.13,1.36+.3*shell,paint);
  box(bot.head,.52,.06,1.29,1.04,1.15,bright);
  for(let i=0;i<2;i++){
    const leg=bot.legs[i],arm=bot.arms[i];
    box(leg.foot,-.301,.11,1.08,.202,1.53,rubber);
    box(leg.foot,-.08,.1,1.1,.264,1.58,dark);
    box(leg.foot,.095,.118,1.035,.241,1.41,paint);
    box(leg.foot,.028,.822,1.04,.19,.195,trim);
    box(leg.lower,-.36,.06,.691+.303*shell,.77,.79+.3*shell,bright);
    box(leg.upper,-.364,0,.726+.19*shell,.92,.736+.16*shell,dark);
    box(arm.upper,-.245,0,.823+.509*shell,1.23,1.06,paint);
    box(arm.lower,-.41,0,.71+.17*shell,.96,.9,trim);
    box(arm.fist,-.171,0,.83+.14*shell,.873,.81+.24*shell,bright)
  }
}
// Cull entire limbs outside the cone from the reflected eye through this
// panel. The four half-planes are expressed in the tile's (x,y,z) frame.
function select(eye,x,y,right,strip,slope,above,inv){
  const ex=eye.x+2*slope*above*inv;
  const leftDist=ex-x,rightDist=ex-right,far=eye.z+strip,near=eye.z-strip;
  const ld=sqrt(leftDist**2+(above-slope*leftDist)**2);
  const rd=sqrt(rightDist**2+(above-slope*rightDist)**2);
  const fd=sqrt(far*far/inv+above*above),nd=sqrt(near*near/inv+above*above);
  let n=0;
  for(let i=0;i<count;i++){
    const b=boxes[i],r=b.radius,h=b.y-y-slope*(b.x-x);
    if(h*near+above*(b.z-strip)>r*nd||h*far+above*(b.z+strip)<-r*fd||
       h*leftDist+above*(b.x-x)<-r*ld||h*rightDist+above*(b.x-right)>r*rd)continue;
    visible[n++]=b
  }
  visible.length=n
}
// Nearest reflected surface. First reject distant boxes using a bounding
// sphere, then intersect the ray with the three pairs of oriented faces.
let distance,light;
function trace(x,y,z,u,v,w,limit){
  let nearest=limit,shade=-1;
  for(let n=0;n<visible.length;n++){
    const b=visible[n],a=b.axes,dx=b.x-x,dy=b.y-y,dz=b.z-z;
    const t=dx*u+dy*v+dz*w;
    if(t<0||dx*dx+dy*dy+dz*dz-t*t>b.rr)continue;
    let lo=0,hi=nearest,gloss=0;
    for(let i=0;i<9;i+=3){
      const along=a[i]*u+a[i+1]*v+a[i+2]*w;
      const offset=a[i]*dx+a[i+1]*dy+a[i+2]*dz;
      const r=i===0?b.w:i===3?b.h:b.d;
      if(abs(along)<1e-7){
        if(abs(offset)>r){hi=-1;break}
        continue
      }
      const e=r/abs(along),mid=offset/along;
      if(mid-e>lo){lo=mid-e;gloss=abs(along)}
      hi=min(hi,mid+e);
      if(hi<=lo)break
    }
    if(hi<=lo)continue;
    nearest=lo;shade=b.color;light=.67+.37*gloss
  }
  distance=nearest;
  return shade
}
function buffer(s){
  // Deliberately soft at grazing angles and bounded even at 4K.
  const q=min(1,(s.detailTier>0?98:s.ultra?242:s.high?190:146)/max(s.width,s.height));
  const w=max(1,round(q*s.width)),h=max(1,round(q*s.height));
  if(w===width&&h===height)return;
  if(!canvas)canvas=document.createElement('canvas');
  canvas.width=width=w;canvas.height=height=h;
  ctx=canvas.getContext('2d');image=ctx.createImageData(w,h);depth=new Float32Array(w*h)
}
window.deckMirror=function(s,c,battle){
  if(s.inMenu||s.tour||s.arrivalOffset<-.01||!battle.terrain)return;
  const deck=battle.terrain,k=deck.scale||1,camera=s.camera,eye=camera.position;
  buffer(s);
  const rgba=image.data;
  rgba.fill(0);depth.fill(Infinity);
  count=0;
  for(let j=0;j<2;j++)if(s.bots[j].root.visible)rig(s.bots[j],battle.bots[j].hp);
  const clip=worldToClip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).elements;
  // Reconstruct camera rays with the actual framing offsets and zoom.
  const basis=matrix.copy(camera.projectionMatrix).invert().premultiply(camera.matrixWorld).elements;
  const du=2*basis[0]/width,dv=2*basis[1]/width,dw=2*basis[2]/width;
  const x0=1/width-1;
  const bx=basis[0]*x0+basis[12]-eye.x*basis[15],
        by=basis[1]*x0+basis[13]-eye.y*basis[15],
        bz=basis[2]*x0+basis[14]-eye.z*basis[15];
  const span=17.3*k/N,edge=8.65*k,strip=.914*k;
  let left=-edge,low=deck.height(left),start=height,end=0;
  const maxPath=4.9*k,tmp=gain[s.zone]*255;
  for(let tile=0;tile<N;tile++){
    // Identical piecewise planes to landscape.js, including impact deflection.
    const right=left+span,high=deck.height(right);
    const x=left,y=low;low=high;left=right;
    const slope=(high-y)/span,above=eye.y-y-slope*(eye.x-x);
    if(above<=.005)continue;
    const gloss=tmp*clamp((.54-abs(slope))/.38);
    let l=width,r=0,t=height,b=0;
    for(let j=0;j<4;j++){
      const X=j&1?right:x,Y=j&1?high:y,Z=j&2?strip:-strip;
      const d=clip[3]*X+clip[7]*Y+clip[11]*Z+clip[15];
      if(d<.07){l=t=0;r=width;b=height;break}
      const p=width*.5*(1+(clip[0]*X+clip[4]*Y+clip[8]*Z+clip[12])/d),
            q=height*.5*(1-(clip[1]*X+clip[5]*Y+clip[9]*Z+clip[13])/d);
      l=min(l,p);r=max(r,p);t=min(t,q);b=max(b,q)
    }
    if(r<=0||l>=width||b<=0||t>=height)continue;
    l=max(0,l|0);t=max(0,t|0);r=min(width,r);b=min(height,b);
    const inv=1/(1+slope*slope);
    select(eye,x,y,right,strip,slope,above,inv);
    if(!visible.length&&abs(slope)<.01)continue;
    for(let row=t;row<b;row++){
      const ay=1-(row*2+1)/height;
      let u=bx+basis[4]*ay+du*l,v=by+basis[5]*ay+dv*l,w=bz+basis[6]*ay+dw*l;
      for(let col=l;col<r;col++,u+=du,v+=dv,w+=dw){
        const denom=slope*u-v;if(denom<=0)continue;
        const p=row*width+col,ray=above/denom;
        if(ray>=depth[p])continue;
        const X=eye.x+ray*u,Z=eye.z+ray*w;
        if(X<x||X>=right||abs(Z)>strip)continue;
        depth[p]=ray;rgba[4*p+3]=0;
        if(gloss<1)continue;
        const Y=eye.y+ray*v,q=1/sqrt(u*u+v*v+w*w);
        // Reflect the incidence vector around n = normalize(-slope,1,0).
        const bounce=2*denom*inv;
        const rgb=trace(X,Y,Z,(u-bounce*slope)*q,(v+bounce)*q,w*q,maxPath);
        if(rgb<0)continue;
        const facing=denom*q*sqrt(inv),grazing=1-facing;
        const fresnel=.54+.58*grazing*grazing;
        const edgeFade=clamp((strip-abs(Z))/(.135*k));
        const seam=(X-x)/span+(tile&1);
        const bevel=.49+.51*clamp(min(seam,2-seam)*14)*clamp(abs(Z)/(.055*k));
        const alpha=gloss*fresnel*edgeFade*bevel*(1-distance/maxPath);
        if(alpha<1)continue;
        rgba[4*p]=((rgb>>16)&255)*light+6;
        rgba[4*p+1]=((rgb>>8)&255)*light+9;
        rgba[4*p+2]=(rgb&255)*light+14;rgba[4*p+3]=alpha;
        start=min(start,row);end=max(end,row+1)
      }
    }
  }
  if(end<=start)return;
  start=max(0,start-1);end=min(height,end+1);
  ctx.putImageData(image,0,0,0,start,width,end-start);
  c.save();c.imageSmoothingEnabled=true;
  c.drawImage(canvas,0,start,width,end-start,0,start*s.height/height,s.width,(end-start)*s.height/height);
  c.restore()
}
})(THREE);
