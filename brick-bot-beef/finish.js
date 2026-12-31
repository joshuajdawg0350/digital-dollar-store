/* A moulded ABS finish shared by WebGL and the software triangle rasterizer.
   R is gloss variation, G exposed scuffs, B incised dirt and A pigment grain.
   The tile lives in mesh coordinates, so scratches move with an individual arm. */
(function(host) {
'use strict';
let cached,texture,relief;
const size=512,mask=size-1,repeat=1/2.48;
const clamp=x=>Math.max(0,Math.min(255,x));
function build(){
  if(cached)return cached;
  let seed=451091;
  const noise=()=>((seed=(Math.imul(seed,1664525)+1013904223)|0)>>>0)/4294967296;
  const n=size*size,tile=new Uint8Array(n*4),cloud=new Float32Array(n);
  // Periodic mould haze and fine pigment. Real scratches are much sparser than the grain.
  for(const [span,power] of [[32,42],[16,28],[8,21],[4,13]]){
    const dim=size/span,limit=dim-1,knots=new Float32Array(dim*dim);
    for(let i=0;i<knots.length;i++)knots[i]=power*(noise()-.5);
    for(let y=0;y<size;y++){
      let fy=(y%span)/span;fy*=fy*(3-2*fy);
      const a=(y/span|0)*dim,b=(a+dim)&(dim*dim-1);
      for(let x=0;x<size;x++){
        let fx=(x%span)/span;fx*=fx*(3-2*fx);
        const l=x/span|0,r=(l+1)&limit;
        cloud[y*size+x]+=(1-fy)*(knots[a+l]+fx*(knots[a+r]-knots[a+l]))+fy*(knots[b+l]+fx*(knots[b+r]-knots[b+l]));
      }
    }
  }
  for(let i=0;i<n;i++){
    const fleck=(noise()+noise()-1);
    tile[4*i]=clamp(128+cloud[i]*1.7+fleck*57);
    tile[4*i+3]=clamp(128+cloud[i]+fleck*88);
  }
  function dot(x,y,channel,v){
    const i=((((y&mask)<<9)|(x&mask))<<2)+channel;
    if(v>tile[i])tile[i]=Math.min(255,v)
  }
  // Fine paired dark furrows and bright plastic burrs, grouped by drag direction.
  for(let j=0;j<213;j++){
    const originX=noise()*size,originY=noise()*size;
    const a=noise()*Math.PI*2,dx=Math.cos(a),dy=Math.sin(a);
    const extent=6+noise()**3*78,breadth=1+noise()**3*5;
    for(let k=0;k<breadth;k++){
      const length=extent*(.48+.52*noise());
      const offset=(noise()-.5)*Math.min(19,extent*.4);
      const scale=k===0?1:.67,light=(123+130*noise())*scale;
      const bend=(noise()-.5)*3,x=originX+offset*dy,y=originY-offset*dx;
      for(let s=0;s<length;s+=.58){
        const f=s/length,p=f*(1-f)*4,cut=p*(.54+.52*noise())*light;
        const X=x+dx*s+dy*bend*p,Y=y+dy*s-dx*bend*p;
        dot(Math.floor(X),Math.floor(Y),2,cut);
        dot(Math.floor(X+dy),Math.floor(Y-dx),1,cut*.94);
      }
    }
  }
  for(let i=0;i<2110;i++){
    const x=noise()*size|0,y=noise()*size|0,level=55+194*noise();
    dot(x,y,2,level);dot(x,y+1,1,level*.68);
    if(i%6===0){dot(x+1,y,2,level*.91);dot(x+1,y+1,1,level*.51)}
  }
  // Derive wrapped surface slopes from the very same raised burrs, pores and
  // incisions. Never reseed in a draw call or derive a pattern from screen XY.
  const detail=new Uint8Array(n*4);
  function elevation(i){
    const k=i*4;
    return (tile[k+3]-128)*.00031+cloud[i]*.0011+tile[k+1]*.00046-tile[k+2]*.00089
  }
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=y*size+x,k=i*4;
    const a=elevation(y*size+((x-1)&mask)),b=elevation(y*size+((x+1)&mask));
    const d=elevation(((y-1)&mask)*size+x),e=elevation(((y+1)&mask)*size+x);
    const hollow=Math.max(0,(a+b+d+e)*.25-elevation(i));
    // RG encode tangent normals, B is linear roughness, A micro-occlusion.
    detail[k]=clamp(128+(a-b)*268+.5);
    detail[k+1]=clamp(128+(d-e)*268+.5);
    detail[k+2]=clamp(81+cloud[i]*.52+(tile[k]-128)*.087+tile[k+2]*.296-tile[k+1]*.083);
    detail[k+3]=clamp(255-Math.min(87,hollow*426+tile[k+2]*.092));
  }
  return cached={tile,detail,size,repeat}
}
host.brickFinishData=build;
// Joint-sized ambient occluders follow the rig instead of the image edges.
host.trackOccluders=function(o,sz){
 const refs=o.material.userData.joints;if(!refs)return;
 const put=(i,part,h,r)=>{
   const m=part.matrixWorld.elements;
   refs[i].set(m[12]+h*m[4],m[13]+h*m[5],m[14]+h*m[6],sz*r)
 };
 put(0,o.body,.86,1.03);put(1,o.head,.45,.64);
 for(let j=0;j<2;j++){
   put(2+j,o.arms[j].upper,-.16,.56);
   put(4+j,o.arms[j].fist,0,.51);
   put(6+j,o.legs[j].lower,-.12,.54)
 }
};
host.finishPlastic=function(m,T) {
  const oldKey=m.customProgramCacheKey(),base=m.onBeforeCompile;
  m.roughness=.317;m.metalness=.034;
  const data=m.userData;
  data.wear=0;data.floorY=0;data.bodyScale=1;
  data.joints=Array.from({length:8},()=>new T.Vector4(0,0,0,0));
  const live=key=>({get value(){return data[key]}});
  m.onBeforeCompile=function(s,renderer){
    base.call(this,s,renderer);
    if(!texture){
      const make=bytes=>{
        const tex=new T.DataTexture(bytes,size,size,T.RGBAFormat,T.UnsignedByteType);
        tex.wrapS=tex.wrapT=T.RepeatWrapping;
        tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
        tex.anisotropy=Math.min(4,renderer?.capabilities?.getMaxAnisotropy?.()||1);
        tex.generateMipmaps=true;tex.needsUpdate=true;return tex
      };
      const d=build();texture=make(d.tile);relief=make(d.detail)
    }
    Object.assign(s.uniforms,{uMouldMap:{value:texture},uDetail:{value:relief},
      uWear:live('wear'),uFloorY:live('floorY'),uBodyScale:live('bodyScale'),uJoints:live('joints')});
    s.vertexShader='uniform vec4 uJoints[8]; varying vec2 vMouldUv; varying float vJointAO;\n'+s.vertexShader.replace('#include <begin_vertex>',`
       #include <begin_vertex>
       vMouldUv = vec2(dot(position,vec3(.85,-.18,.52)),dot(position,vec3(.35,.74,-.49)))*.40322581;
       vec3 pWorld=(modelMatrix*vec4(position,1.0)).xyz;
       vec3 nWorld=inverseTransformDirection(normalize(transformedNormal),viewMatrix);
       float blocked=0.0;
       for(int j=0;j<8;j++){
         vec3 ray=uJoints[j].xyz-pWorld;
         float invD=inversesqrt(max(0.00001,dot(ray,ray)));
         float occ=min(1.0,uJoints[j].w*invD);
         blocked+=occ*occ*max(0.0,dot(nWorld,ray)*invD-.04);
       }
       vJointAO=1.0-min(.48,.36*blocked);
    `);
    s.fragmentShader='uniform sampler2D uMouldMap,uDetail; uniform float uWear,uFloorY,uBodyScale; varying vec2 vMouldUv; varying float vJointAO;\n'+s.fragmentShader
     .replace('#include <roughnessmap_fragment>',`
       #include <roughnessmap_fragment>
       vec4 bbM=texture2D(uMouldMap,vMouldUv);
       vec4 bbD=texture2D(uDetail,vMouldUv);
       float bbWear=clamp(uWear,0.0,1.0);
       float bbProtection=1.0-saturate(vSurface.x);
       float bbReveal=(.46+.77*bbWear)*bbProtection;
       float bbMarks=bbM.b*bbReveal;
       float bbRub=bbM.g*bbReveal;
       float bbGrain=(bbM.a-.502)*bbProtection;
       float bbHaze=(bbM.r-.502)*bbProtection;
       float bbAO=mix(1.0,vJointAO*bbD.a,bbProtection);
       roughnessFactor=clamp(roughnessFactor+(bbD.b-.317+.095*bbWear)*bbProtection+.106*bbMarks,.204,.78);
       diffuseColor.rgb*=max(.41,1.0+.122*bbGrain+.068*bbHaze-.44*bbMarks-.023*bbWear);
     `)
     .replace('#include <normal_fragment_maps>',`
       #include <normal_fragment_maps>
       // Cotangent frame from the local mould coordinates on the articulated part.
       vec3 dp1=dFdx(-vViewPosition), dp2=dFdy(-vViewPosition);
       vec2 duv1=dFdx(vMouldUv), duv2=dFdy(vMouldUv);
       vec3 dp2perp=cross(dp2,normal),dp1perp=cross(normal,dp1);
       vec3 bbT=dp2perp*duv1.x+dp1perp*duv2.x;
       vec3 bbB=dp2perp*duv1.y+dp1perp*duv2.y;
       float bbNorm=inversesqrt(max(1e-20,max(dot(bbT,bbT),dot(bbB,bbB))));
       vec2 bbSlope=(bbD.rg*255.0-128.0)*(.00665+.0027*bbWear)*bbProtection;
       normal=normalize(normal+(bbT*bbSlope.x+bbB*bbSlope.y)*bbNorm);
     `)
     .replace('#include <aomap_fragment>',`
       #include <aomap_fragment>
       reflectedLight.indirectDiffuse*=bbAO;
       reflectedLight.indirectSpecular*=mix(1.,bbAO,.61);
     `);
  };
  m.customProgramCacheKey=()=>oldKey+'_mould_5';
  return m
};
})(globalThis);
