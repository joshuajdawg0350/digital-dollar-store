/* Brick Bot Beef — articulated stud-and-plate fighters. Three r160. */
(function(T) {
  'use strict';
  const H=Math.PI/2, PI=Math.PI;
  // Main shell, shade, raised panels, trim, accent, optics and three joint colours.
  const palettes=[
    [0x1051ec,0x082fb2,0x197bff,0xe3efff,0x2cbeff,0x00d6ff,0x10182d,0x283955,0x7fa3d2],
    [0xed1519,0x9f0813,0xff3021,0x23263a,0xffae08,0xff6700,0x171828,0x383448,0xc1d2ea],
    [0x7b28dc,0x43118d,0x9956ff,0x00c79d,0x55f2d0,0x00fac2,0x171832,0x352957,0xb4aff3],
    [0xffac06,0xc34b01,0xffd527,0x263345,0x192139,0xbcff20,0x161c2b,0x364359,0x9eb1c9],
    [0x393e49,0x85142a,0xb52a39,0x7e858b,0xd85222,0xff3528,0x0e1119,0x343b47,0xaab2be],
    [0x0c8f4e,0x8f0f22,0xd81e33,0xf4c02a,0xfff0c4,0xffd21f,0x15171f,0x3a3440,0xd6bd74],
    [0x3f8f22,0x1e4a12,0x6fc22e,0xf0e6c0,0xff8a1c,0xffb300,0x141c12,0x33442c,0xa9b596],
    [0xe9eef7,0x141a2b,0xffffff,0x10182c,0x2f7dff,0x2f8dff,0x0f1422,0x36415c,0xaebbd0],
    [0x2c2144,0x130d22,0x46336e,0xe9e0cb,0x8f4dff,0xb06bff,0x0b0812,0x322a45,0xa79fb8],
    [0x9c1624,0x17131c,0xc8283a,0xe8b440,0xf2ead8,0xff6a3c,0x0d0b10,0x2c2630,0xb9a888],
    [0x4d5363,0x23262f,0x6c7488,0xb9bfcc,0xff9326,0xffa030,0x111319,0x363b47,0xa4abb9],
    [0x1c49b8,0x0d2264,0x2f6be8,0xffce3a,0xf7ecd0,0x38f0e0,0x0e1430,0x8a6a1c,0xe6c65a],
    [0xe6f4ff,0x7fa9cc,0xffffff,0x2d5f94,0x58c4f0,0x6fe4ff,0x16283e,0x54789a,0xcfe2f2],
    [0x6a2fb0,0x2c1254,0x8c48dc,0xc8f03c,0x3ce0a8,0xb6ff3c,0x120a22,0x3e2a5c,0xa89ac0],
    [0x12a5a0,0xd02c8c,0x2cd0c4,0xffe04a,0xff66c4,0xfff06a,0x1a1030,0x4a2468,0xe8d8f4],
    [0x1d1820,0x5c0f10,0x3a2c36,0xffa63c,0xff3c14,0xff5a1f,0x080608,0x2c2228,0x94807a]
  ];
  const geometryCache=palettes.map(()=>[]), colors=new Map();
  function color(c){
    if(!colors.has(c)) colors.set(c,new T.Color(c));
    return colors.get(c);
  }
  // Shared procedural HDR environment. The alpha multiplier stores radiance
  // up to 12x diffuse white on mobile devices without half-float filtering.
  let arenaProbe;
  function stadiumMap(){
    if(arenaProbe)return arenaProbe;
    const w=128,h=64,bytes=new Uint8Array(w*h*4);
    for(let j=0,i=0;j<h;j++)for(let k=0;k<w;k++){
      const a=2*Math.PI*((k+.5)/w-.5),y=Math.sin(Math.PI*((j+.5)/h-.5));
      const bank=Math.max(0,Math.cos(a*12))**4;
      const panel=9.8*bank*Math.exp(-(((y-.36)/.073)**2));
      const sky=.13+.33*Math.max(0,y);
      const line=Math.exp(-(((y-.055)/.036)**2))*(1.2+.87*Math.cos(a*8));
      const warm=.5+.5*Math.sin(a*3);
      const red=sky+panel+.91*line*warm,green=sky*1.18+panel+line*.51,blue=sky*1.64+panel+line*(1.27-warm);
      const m=Math.ceil(Math.max(red,green,blue)*255/12);
      const gain=255*255/(12*m);
      bytes[i++]=red*gain;bytes[i++]=green*gain;bytes[i++]=blue*gain;bytes[i++]=m
    }
    const t=arenaProbe=new T.DataTexture(bytes,w,h);
    t.wrapS=T.RepeatWrapping;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;
    t.generateMipmaps=true;t.needsUpdate=true;window.brickProbe=t;return t
  }
  // Arena rim color, pool light and clock, shared by fighters and debris.
  const arenaLight=window.brickLight={rim:{value:new T.Color(0x9fc4ff)},pool:{value:0},time:{value:0}};
  const poolCode=`
uniform vec3 arenaRim; uniform float poolLight,poolTime;
float poolNet(vec2 at,float t){
  vec2 u=at*1.35+vec2(t*.32,-t*.46);
  u+=.84*sin(u.yx*1.27+vec2(.97,-.73)*t);
  vec2 s=u+.53*sin(u.yx*1.81+t*.57);
  float a=sin(s.x)+sin(s.y+.71*t)*.79,b=sin(.74*s.x-.86*s.y+.63*t)+.61*cos(1.24*s.y-.42*t);
  float d=min(abs(a),abs(b)),px=min(.92,fwidth(d));
  float band=1.-smoothstep(.012,.2+px,d);
  return band*band*(.14/(.14+px));
}
vec3 arenaGlow(vec3 n,vec3 v,vec3 base,vec3 viewPos,mat4 vm,vec3 eye){
  vec3 N=normalize((vec4(n,0.)*vm).xyz),at=eye-(vec4(viewPos,0.)*vm).xyz;
  float edge=pow(1.-clamp(dot(n,v),0.,1.),3.2);
  // Strongest from above and behind, so the boots stay grounded.
  vec3 glow=arenaRim*edge*(.30+.70*smoothstep(-.3,.75,N.y));
  if(poolLight>.01)glow+=poolLight*vec3(.42,1.,.86)*(base+.10)*poolNet(at.xz+at.y*vec2(.45,-.31),poolTime)*(.35+.65*abs(N.y));
  return glow;
}
`;
  window.realDefs=()=>({REAL:window.realLevel??14,'RL(n)':'step(float(n)-.5,float(REAL))'});
  window.brickLightCode=poolCode;
  window.brickLightUniforms=s=>{s.uniforms.arenaRim=arenaLight.rim;s.uniforms.poolLight=arenaLight.pool;s.uniforms.poolTime=arenaLight.time};
  function moldedPlastic(){
    const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.27,metalness:0});Object.assign(m.defines,window.realDefs());
    m.onBeforeCompile=s=>{
      // Stadium panels stay stationary in world space as the camera and the fists rotate.
      s.vertexShader='attribute float lamp, resinDepth, ironEdge; attribute vec4 mill; varying vec4 vMill; varying float vIron; varying vec3 vSurface;\n'+s.vertexShader.replace(
        '#include <begin_vertex>', '#include <begin_vertex>\nvMill=mill; vIron=ironEdge; vSurface=vec3(lamp,(modelMatrix*vec4(position,1.0)).y,resinDepth);')
      .replace('#include <project_vertex>',`
        #include <project_vertex>
        // Keep microtexture attached as bricks tumble.
        vec2 localCoord=mill.w>.0?mill.xy:
           vec2(.707107*(position.x+position.z),.408248*(position.x-position.z)+.816497*position.y);
        vStockUV=localCoord*.40322581+fract(vec2(7.19,11.07)*dot(color.rgb,vec3(.93,1.54,1.17)));
      `);
      s.uniforms.stadiumRadiance={value:stadiumMap()};s.uniforms.codeSheet=window.vortexUniforms().glyphs;window.brickLightUniforms(s);
      s.fragmentShader=poolCode+'uniform sampler2D stadiumRadiance,codeSheet; float cellHash(vec2 p){p=fract(p*vec2(.1031,.1030)+.17);p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);} float cellNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(cellHash(i),cellHash(i+vec2(1.,0.)),f.x),mix(cellHash(i+vec2(0.,1.)),cellHash(i+vec2(1.,1.)),f.x),f.y);} varying vec4 vMill; varying float vIron; varying vec3 vSurface;\n'+s.fragmentShader
      .replace('#include <metalnessmap_fragment>',`
        #include <metalnessmap_fragment>
        metalnessFactor=0.;
        float lip=max(vIron,0.)*bbProtection;
        float seam=max(-vIron,0.)*bbProtection;
        vec2 inset=abs(vMill.zw)-abs(vMill.xy);
        float outer=mix(min(inset.x,inset.y),vMill.w-length(vMill.xy),step(.001,-vMill.z));
        float pixel=max(.0001,fwidth(outer));
        float bbRoll=step(.001,vMill.w)*(1.-smoothstep(.0,.013+pixel*.25,outer))
                    *(1.-smoothstep(.02,.065,pixel))*bbProtection;
        diffuseColor.rgb*=1.+.145*lip+.084*bbRoll-.185*seam;
        roughnessFactor-=.012*lip;
        // Molded ABS: fine grain, drag scratches, worn corners, dust in the joints.
        vec3 codeGlow=vec3(0.);float hiC=max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b)),loC=min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b)),satC=(hiC-loC)/max(hiC,.01);
        float steelM=(1.-smoothstep(.16,.30,satC))*smoothstep(.07,.14,hiC)*(1.-smoothstep(.52,.68,hiC)),goldM=smoothstep(.72,.86,satC)*smoothstep(.45,.6,diffuseColor.r)*smoothstep(.55,.45,abs(diffuseColor.g/max(diffuseColor.r,.01)-.55)*2.2);
        float metalM=clamp(.85*steelM+.75*goldM,0.,.9)*bbProtection*RL(1);
        {
          vec2 g=vStockUV*31.;float gp=fwidth(g.x)+fwidth(g.y),near=1.-smoothstep(.5,1.6,gp);
          float grain=cellNoise(g*3.1)-.5,blotch=cellNoise(g*.55)+.5*cellNoise(g*1.3)-.75;
          float scratch=smoothstep(.80,.93,cellNoise(vec2(g.x*.35+g.y*.16,g.y*7.-g.x*1.9)))*smoothstep(.35,.7,cellNoise(g*.4+7.));
          diffuseColor.rgb*=1.+bbProtection*RL(2)*(.13*grain*near+.20*blotch);
          diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.85+vec3(.045),RL(2)*bbProtection*scratch*.5*near);
          roughnessFactor=clamp(roughnessFactor+bbProtection*(.10*blotch+.16*scratch+.05*grain*near),.13,.8);
          vec2 hs=abs(vMill.zw);float flatFace=step(.001,vMill.z)*step(.001,vMill.w)*bbProtection;
          if(flatFace>.5){
            float chip=smoothstep(.55,.72,cellNoise(g*1.7+hs*40.))*(1.-smoothstep(.012,.05,outer));
            diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.25+vec3(.05),chip*.6);
            float id=cellHash(hs*117.3+floor(diffuseColor.rg*3.));
            if(min(hs.x,hs.y)>.10&&id>.25){
              // A dark glass inlay with whole glyphs fitted to the brick, raining downward.
              vec2 inner=hs-.035,n=max(vec2(1.),floor(2.*inner/.205)),q=(vMill.xy+inner)/(2.*inner)*n,c=floor(q),f=fract(q);
              float pw=max(fwidth(q.x),fwidth(q.y)),on=step(0.,outer-.03);
              float lane=c.x+floor(hs.x*90.),speed=.55+.5*cellHash(vec2(lane,3.)),run=fract(vSurface.y*.30+poolTime*speed+cellHash(vec2(lane,9.)));
              float tick=floor(poolTime*(1.5+2.*cellHash(c+4.)));float gid=floor(42.*cellHash(c+vec2(lane,tick)+hs*31.));
              vec2 gf=mix(vec2(.02),vec2(.98),f);float ink=texture2DLodEXT(codeSheet,(vec2(mod(gid,8.),floor(gid/8.))+gf)/vec2(8.,6.),clamp(log2(64.*pw),0.,4.)).r;
              ink=mix(smoothstep(.16,.5,ink),.3,smoothstep(.4,.9,pw));
              float tail=pow(run,2.2),head=smoothstep(.93,.99,run);
              diffuseColor.rgb*=mix(1.,.13,on*.95);roughnessFactor=mix(roughnessFactor,.16,on);
              codeGlow=on*ink*(mix(vec3(.03,.40,1.35),vec3(.16,1.0,2.4),tail)*(.75+1.1*tail)+vec3(.9,1.5,2.0)*head);
            }
          }
        }
      `)
      .replace('#include <opaque_fragment>',`
        vec3 bbV=normalize(vViewPosition);
        vec3 bbR=inverseTransformDirection(reflect(-bbV,normal),viewMatrix);
        float glancing=1.-saturate(dot(normal,bbV));
        float fres=.04+.96*pow(glancing,5.);roughnessFactor=mix(.30,roughnessFactor,RL(4));bbAO=mix(1.,bbAO,RL(5));
        float bbContact=.68+.32*smoothstep(-.025,.49,(vSurface.y-uFloorY)/max(.06,uBodyScale));
        vec2 envCoord=vec2(.5+atan(bbR.z,bbR.x)*.15915494,.5+asin(clamp(bbR.y,-1.,1.))*.31830989);
        // Blur the same stadium probe as the surface grows rougher. Retain
        // the original footprint and energy on emissive faces.
        float scatterR=smoothstep(.145,.585,roughnessFactor);
        float blurR=mix(roughnessFactor*2.,.04+3.85*scatterR,bbProtection);
        vec4 env=texture2D(stadiumRadiance,envCoord,max(0.,blurR-.7));
        vec3 bbW=inverseTransformDirection(normal,viewMatrix);
        vec4 wash=texture2D(stadiumRadiance,vec2(.5+atan(bbW.z,bbW.x)*.15915494,.5+asin(clamp(bbW.y,-1.,1.))*.31830989),5.);
        // Dielectric highlights on the bevels and a thin back-lit glow in the
        // original resin pigment. Keep the midtones clear on broad surfaces.
        vec3 key=vec3(.24,.36,.56);
        vec3 back=vec3(.18,.21,.24);
        #if NUM_DIR_LIGHTS >= 4
          for(int i=2;i<4;i++){
            float incidence=dot(normal,directionalLights[i].direction);
            key+=directionalLights[i].color*max(0.,incidence+.18);
            back+=directionalLights[i].color*max(0.,-incidence);
          }
        #endif
        // The finite ceiling panels get wider and softer on scuffed plastic.
        // Their peak falls as the reflected solid angle increases.
        float widthR=mix(1.,.52+2.30*scatterR,bbProtection);
        float softbox=smoothstep(1.-.033*widthR,1.-.005*widthR,dot(bbR,vec3(-.513,.698,.499)));
        float line=smoothstep(.65,.87,bbR.y)*(1.-smoothstep(.021*widthR,.073*widthR,abs(abs(bbR.z)-.16)));
        float glossR=1./widthR;
        vec3 shine=vec3(.95,.98,1.)*(.155*softbox+.16*line+.026*bbRoll+.012*lip)*glossR
              +env.rgb*(env.a*12.)*(.020+.30*fres)*glossR+min(key,vec3(2.))*.19*fres;
        vec3 thin=diffuseColor.rgb*exp(-vec3(3.6,4.3,4.8)*max(.01,vSurface.z))
                  *min(back,vec3(2.))*(.03+.18*glancing)*bbProtection;
        // The arena fill lights represent broad windows. Screen their
        // diffuse share in the same way as the hemisphere light.
        vec3 fillPart=.36*reflectedLight.directDiffuse;
        outgoingLight-=fillPart*(1.-bbAO);
        outgoingLight*=1.-.72*metalM;thin*=RL(7);env.rgb*=RL(9);wash.rgb*=RL(9);
        vec3 coatN=normalize(vNormal),coatR=inverseTransformDirection(reflect(-bbV,coatN),viewMatrix);float coatF=.05+.95*pow(1.-saturate(dot(coatN,bbV)),5.);
        vec4 coatE=texture2D(stadiumRadiance,vec2(.5+atan(coatR.z,coatR.x)*.15915494,.5+asin(clamp(coatR.y,-1.,1.))*.31830989),0.);
        float coatS=pow(max(0.,dot(coatR,normalize(vec3(-13.5,21.,9.)))),320.);
        shine+=RL(10)*bbProtection*(1.-metalM)*(1.-.7*jointR)*(coatE.rgb*(coatE.a*12.)*coatF*.55+vec3(1.,.96,.88)*coatS*1.6);
        shine+=metalM*diffuseColor.rgb*1.55*env.rgb*(env.a*12.);
        outgoingLight=outgoingLight*(1.-.14*bbProtection)+bbAO*(
          .10*diffuseColor.rgb+.23*diffuseColor.rgb*wash.rgb*(wash.a*12.)+thin+shine*(1.-.65*seam));
        outgoingLight*=mix(1.,bbContact,bbProtection);
        outgoingLight+=RL(8)*bbAO*arenaGlow(normal,bbV,diffuseColor.rgb,vViewPosition,viewMatrix,cameraPosition);
        outgoingLight+=vSurface.x*(diffuseColor.rgb+.022);
        float peak=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));
        outgoingLight/=1.+.34*max(0.,peak-.68)*bbProtection;
        outgoingLight+=vSurface.x*diffuseColor.rgb*1.15+codeGlow;
        #include <opaque_fragment>`);
    };
    m.customProgramCacheKey=()=>'bb_mold_18'+(window.realLevel??14);
    window.finishPlastic?.(m,T);
    return m;
  }
  function group(p,x,y,z) {
    const g=new T.Group();g.position.set(x,y,z);if(p)p.add(g);return g;
  }
  const ax=[[1,0,0],[0,1,0],[0,0,1]];
  const norm=(x,y,z)=>{const m=Math.hypot(x,y,z)||1;return [x/m,y/m,z/m]};
  const add=(a,b,c=[0,0,0])=>[a[0]+b[0]+c[0],a[1]+b[1]+c[1],a[2]+b[2]+c[2]];
  const unit=(k,s)=>ax[k].map(f=>s*f);
  class Batch {
    constructor(old) {
      this.old=old;this.cuts=[];this.onBrick=false;this.detail=false;this.baseTone=1;
      this.P=[];this.N=[];this.C=[];this.L=[];this.edge=[];this.rim=0;this.mill=[];this.stock=null;this.roundFace=0;
      this.M=new T.Matrix4();this.E=new T.Euler();
    }
    part(c,x,y,z,w,h,d,kind,emission){
      if(this.onBrick)return;
      const key=1+this.P.length*.00313+x*381+y*97+z*61;
      const strength=Math.sin(key*12.347)*.067+Math.cos(key*9.439)*.039;
      this.baseTone=emission?1:.99+strength*.13;
      this.cuts.push({from:this.L.length,kind,volume:w*h*d,color:c,x,y,z,w,h,d,emission});
    }
    // A narrow fillet under the stud catches light
    // along the ridge and defines its base on the plastic face.
    boss(c,x,y,z,r,h,rx,ry){
      if(window.lowGeometry){this.disc(c,x,y,z,r,h,rx,ry,16,.012);return}
      const dir=new T.Vector3(0,0,1).applyEuler(this.E.set(rx,ry,0));
      const v=h*.359, old=this.baseTone;
      this.baseTone=old*.79;this.rim=-1;
      this.disc(c,x-dir.x*v,y-dir.y*v,z-dir.z*v,r*1.049,h*.245,rx,ry,12,0);
      this.baseTone=old*1.04;this.rim=0;
      this.disc(c,x,y,z,r,h,rx,ry,16,.014);
      this.baseTone=old;
    }
    setup(c,x,y,z,rx=0,ry=0,rz=0,l=0){
      this.col=color(c);this.lamp=l;
      this.M.makeRotationFromEuler(this.E.set(rx,ry,rz));this.M.setPosition(x,y,z);
    }
    vert(v,n) {
      const e=this.M.elements, c=this.col;
      this.P.push(v[0]*e[0]+v[1]*e[4]+v[2]*e[8]+e[12],v[0]*e[1]+v[1]*e[5]+v[2]*e[9]+e[13],v[0]*e[2]+v[1]*e[6]+v[2]*e[10]+e[14]);
      this.N.push(n[0]*e[0]+n[1]*e[4]+n[2]*e[8],n[0]*e[1]+n[1]*e[5]+n[2]*e[9],n[0]*e[2]+n[1]*e[6]+n[2]*e[10]);
      // Interpolated local face coordinates survive cutting, batching and
      // all joint transforms. Half extents tell the shader where the tool
      // entered and left. A negative first extent denotes a turned cap.
      if(this.lamp||this.rim||(!this.stock&&!this.roundFace)){
        this.mill.push(0,0,0,0)
      }else if(this.roundFace){
        if(Math.abs(n[2])>.999)this.mill.push(v[0],v[1],-this.roundFace,this.roundFace);
        else this.mill.push(0,0,0,0)
      }else{
        const f=Math.abs(n[0])>.999?0:Math.abs(n[1])>.999?1:Math.abs(n[2])>.999?2:-1;
        if(f<0)this.mill.push(0,0,0,0);
        else{
          let u=f===0?2:0,w=f===1?2:1;
          if(this.stock[u]<this.stock[w]*.72){const tmp=u;u=w;w=tmp}
          this.mill.push(v[u],v[w],this.stock[u],this.stock[w])
        }
      }
      const darken=this.lamp?1:this.baseTone*(n[1]<-.46?.74:n[1]>.525?1.035:1);
      this.C.push(c.r*darken,c.g*darken,c.b*darken);this.L.push(this.lamp);
      // A real bevel has its own face. Polished upper ridges and darker
      // undersides remain locked to it even when a shell brick breaks free.
      this.edge.push(this.lamp?0:this.rim===2?(n[1]<-.43?-.78:1):this.rim);
    }
    flat(a,b,c,d,n){
      const bx=b[0]-a[0],by=b[1]-a[1],bz=b[2]-a[2],cx=c[0]-a[0],cy=c[1]-a[1],cz=c[2]-a[2];
      const flip=n[0]*(by*cz-bz*cy)+n[1]*(bz*cx-bx*cz)+n[2]*(bx*cy-by*cx)<0;
      this.vert(a,n);this.vert(flip?c:b,n);this.vert(flip?b:c,n);
      if(d){this.vert(a,n);this.vert(flip?d:c,n);this.vert(flip?c:d,n)}
    }
    box(c,x,y,z,w,h,d,b=.023,rx=0,ry=0,rz=0,l=0){
      if(window.lowGeometry&&Math.min(w,h,d)<.16)b=0;
      if(this.old)return;
      this.part(c,x,y,z,w,h,d,'brick',l);
      this.cuts[this.cuts.length-1].profile=[b,rx,ry,rz];
      // Small assembly gaps and bevels retain a hard silhouette in close-up.
      if(!l){w-=Math.min(.013,w*.023);h-=Math.min(.012,h*.023);d-=Math.min(.013,d*.023)}
      this.setup(c,x,y,z,rx,ry,rz,l);
      const r=[w*.5,h*.5,d*.5];b=Math.min(b,.47*Math.min(w,h,d));const q=r.map(a=>a-b);this.stock=q;this.roundFace=0;
      for(let i=0;i<3;i++){
        let j=(i+1)%3,k=(i+2)%3;
        for(let a of [-1,1]){
          let f=unit(i,r[i]*a), g=unit(j,q[j]), m=unit(k,q[k]), v=unit(j,-q[j]), u=unit(k,-q[k]);
          this.flat(add(f,g,m),add(f,v,m),add(f,v,u),add(f,g,u),unit(i,a));
          this.rim=2;
          if(b)for(let t of [-1,1]){
            const A=add(f,unit(j,q[j]*t)),B=add(unit(i,q[i]*a),unit(j,r[j]*t));
            this.flat(add(A,m),add(A,u),add(B,u),add(B,m),norm(...add(unit(i,a),unit(j,t))));
          }
          this.rim=0;
        }
      }
      if(b)for(let i of [-1,1])for(let j of [-1,1])for(let k of [-1,1]){
        const v=[i*q[0],j*q[1],k*q[2]];
        this.flat(add(v,[i*b,0,0]),add(v,[0,j*b,0]),add(v,[0,0,k*b]),null,norm(i,j,k));
      }
    }
    // A convex plate, drawn in the local XY plane.
    plate(c,x,y,z,pts,d,b=.018,rx=0,ry=0,rz=0,l=0){
      if(this.old)return;
      this.setup(c,x,y,z,rx,ry,rz,l);
      const xs=pts.map(v=>v[0]),ys=pts.map(v=>v[1]);
      this.stock=null;this.roundFace=0;
      this.part(c,x,y,z,Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys),d,'slope',l);
      if(!l)d-=Math.min(.01,d*.018);
      if(pts.reduce((sum,p,i)=>{const q=pts[(i+1)%pts.length];return sum+p[0]*q[1]-q[0]*p[1]},0)<0)pts=pts.slice().reverse();
      const n=pts.length, normals=pts.map((p,i)=>{let q=pts[(i+1)%n];return norm(q[1]-p[1],p[0]-q[0],0)});
      b=Math.min(b,d*.45);
      const inner=pts.map((p,i)=>{let m=normals[(i+n-1)%n],k=normals[i],s=b/(1+m[0]*k[0]+m[1]*k[1]);return [p[0]-s*(m[0]+k[0]),p[1]-s*(m[1]+k[1])]});
      for(let i=0;i<n;i++){
        const j=(i+1)%n,A=pts[i],B=pts[j],M=normals[i],a=d*.5-b;
        this.flat([...A,a],[...B,a],[...B,-a],[...A,-a],M);
        for(let t of [-1,1]){
          let z=t*d*.5;
          this.rim=2;
          if(b)this.flat([...A,t*a],[...B,t*a],[...inner[j],z],[...inner[i],z],norm(M[0],M[1],t));
          this.rim=0;
          if(i&&j)this.flat([...inner[0],z],[...inner[i],z],[...inner[j],z],null,[0,0,t]);
        }
      }
    }
    // Studs and rotary hubs. The local +Z face is the exposed cap.
    disc(c,x,y,z,r,d,rx=0,ry=0,n=14,b=.012,l=0,closed=false){
      if(window.lowGeometry)n=Math.max(6,Math.ceil(n*.6));
      if(this.old)return;
      this.part(c,x,y,z,r*2,r*2,d,'hub',l);
      if(!this.onBrick)closed=true;
      this.setup(c,x,y,z,rx,ry,0,l);
      const a=d*.5;
      b=Math.min(b,d*.45,r*.35);this.stock=null;this.roundFace=r-b;
      for(let i=0;i<n;i++){
        const t=(i+.5)*PI*2/n,u=(i+1.5)*PI*2/n;
        const p=Math.cos(t),q=Math.sin(t),s=Math.cos(u),v=Math.sin(u);
        const A=[p*r,q*r,-a],B=[s*r,v*r,-a],C=[s*r,v*r,a-b],D=[p*r,q*r,a-b];
        const E=[p*(r-b),q*(r-b),a],F=[s*(r-b),v*(r-b),a],m=[p,q,0],j=[s,v,0];
        this.vert(A,m);this.vert(B,j);this.vert(C,j);this.vert(A,m);this.vert(C,j);this.vert(D,m);
        if(b){this.rim=1;const K=norm(p,q,1),L=norm(s,v,1);this.vert(D,K);this.vert(C,L);this.vert(F,L);this.vert(D,K);this.vert(F,L);this.vert(E,K);this.rim=0}
        this.flat([0,0,a],E,F,null,[0,0,1]);
        if(closed)this.flat([0,0,-a],B,A,null,[0,0,-1]);
      }
    }
    studs(c,x,y,z,n,m,loc='up',step=.32,r=.099){
      if(this.old)return;
      this.onBrick=true;let h=r*.84;
      const carrier=this.cuts[this.cuts.length-1];
      if(carrier){
        carrier.studs=(carrier.studs||0)+n*m;
        (carrier.grids||(carrier.grids=[])).push({c,x,y,z,n,m,loc,step,r});
      }
      for(let i=0;i<n;i++)for(let j=0;j<m;j++){
        const a=step*(i-(n-1)*.5),b=step*(j-(m-1)*.5);
        if(loc==='up')this.boss(c,x+a,y+h*.44,z+b,r,h,-H,0);
        else if(loc==='front')this.boss(c,x+a,y+b,z+h*.44,r,h,0,0);
        else if(loc==='back')this.boss(c,x+a,y+b,z-h*.44,r,h,0,PI);
        else this.boss(c,x+loc*h*.44,y+b,z+a,r,h,0,H*loc);
      }
      this.onBrick=false;
    }
    finish(){
      if(this.old)return this.old;
      const g=new T.BufferGeometry();
      for(let [key,vals,num] of [['position',this.P,3],['normal',this.N,3],['color',this.C,3],['lamp',this.L,1],['ironEdge',this.edge,1],['mill',this.mill,4]])g.setAttribute(key,new T.Float32BufferAttribute(vals,num));
      const thickness=new Float32Array(this.L.length);
      g.setAttribute('resinDepth',new T.BufferAttribute(thickness,1));
      for(let i=0;i<this.cuts.length;i++){
        const cut=this.cuts[i],end=this.cuts[i+1]?.from||this.L.length;
        cut.end=end;
        const bounds=new T.Box3().setFromArray(g.attributes.position.array.subarray(cut.from*3,end*3));
        cut.center=bounds.getCenter(new T.Vector3());
        const size=bounds.getSize(new T.Vector3());
        thickness.fill(Math.max(.025,Math.min(size.x,size.y,size.z)),cut.from,end);
      }
      g.userData.cuts=this.cuts;g.computeBoundingSphere();return g;
    }
  }

  window.buildBot=function(index=0){
    index=Math.max(0,Math.min(palettes.length-1,index|0));
    const [P,D,B,TN,A,E,K,M,S]=palettes[index];
    const N=0x070b13,white=0xecffff;
    const root=group(null,0,0,0),body=group(root,0,2.1,0),head=group(body,0,1.711,.142),
      arms=[],legs=[],parts=[], material=moldedPlastic(), cache=geometryCache[index];
    let seq=0;const pieces=[],batches=[];
    function put(parent,health=0){
      const id=seq++,b=new Batch(cache[id]);
      b.commit=()=>{
        const geom=cache[id]=b.finish();
        batches.push({id,geom,health,parent,cuts:geom.userData.cuts});
      };
      return b;
    }
    const pair=[-1,1],hero=index===0,brute=index===1,ninja=index===2,omega=index===15,boss=index===4||omega,tank=index===3||index===10||index===12||boss,
      ronin=index===9,ape=index===10,pharaoh=index===11,yeti=index===12,scorp=index===13,jest=index===14,nova=index>8,vet=index<9&&!boss,
      slot=index===5,gator=index===6,siren=index===7,reaper=index===8,fresh=index>4&&!omega;
    const mirror=(pts,s)=>pts.map(([u,v])=>[s*u,v]);
    const pin=brute?A:S;
    const core=slot?0xfff3b8:gator?0xffe08a:siren?0xd6ecff:reaper?0xe6d2ff:ronin?0xffe0c8:pharaoh?0xd8fffa:yeti?0xffffff:scorp?0xf4ffd0:jest?0xfffbd8:omega?0xfff0c8:hero?0x82faff:brute?0xffcc62:ninja?0x89ffdf:boss?0xffb14c:0xedff9b;
    const shell=brute||tank||gator;
    const trimColor=P;
    // Stud sizes use the same pitch throughout the suit. Leave clearance between
    // the molded panels so a dark backing tile shows through as a real seam.
    function port(b,c,side,x,y,z,w,h,d,n=1,dy=.287,r=.086){
      b.box(c,x*side,y,z,w,h,d,.019);
      b.studs(c,(x+w*.5)*side,y,z,n,1,side,dy,r);
    }
    function front(b,c,x,y,z,w,h,d,n=1,spacing=.274,r=.086){
      b.box(c,x,y,z,w,h,d,.019);
      b.studs(c,x,y,z+d*.5,n,1,'front',spacing,r);
    }
    function top(b,c,x,y,z,w,h,d,n=1,m=1,spacing=.274,r=.086){
      b.box(c,x,y,z,w,h,d,.019);
      b.studs(c,x,y+h*.5,z,n,m,'up',spacing,r);
    }
    // Floating waist, layered trunk and armored breastplate.
    {
      const t=put(body);
      t.box(K,0,.001,0,1.59,.48,1.02,.062);
      t.box(M,0,.21,0,1.29,.3,.91,.04);
      t.box(N,0,.34,0,1.17,.55,.88,.04);
      for(let i=0;i<3;i++)t.box(i===2?M:K,0,.28+i*.15,.043,1.39+i*.1,.128,1.00+i*.055,.027);
      t.box(N,0,.032,.48,1.57,.19,.16);
      for(const s of pair){
        front(t,hero?TN:D,.581*s,.011,.559,.368,.226,.129,1,.25,.077);
        port(t,M,s,.786,-.046,.021,.12,.235,.576,2,.293,.078);
      }
      t.plate(hero?TN:P,0,-.053,.56,[[-.47,.14],[.47,.14],[.28,-.22],[-.28,-.22]],.22,.027);
      t.box(hero?D:brute?P:A,0,-.019,.684,.37,.097,.055,.012);
      t.plate(K,0,1.04,0,[[-1.04,.31],[-.77,-.47],[.77,-.47],[1.04,.31],[.78,.54],[-.78,.54]],1.27,.065);
      t.box(M,0,1.55,-.008,1.52,.2,1.03,.036);
      t.disc(N,0,1.68,.014,.403,.23,-H,0,16,.025);
      t.box(K,0,1.01,.559,1.53,.68,.258,.048);
      t.box(K,0,1.04,-.70,1.42,.84,.28,.046);
      for(let i=0;i<3;i++)t.box(M,0,1.205-i*.158,-.847,.82,.071,.055,.011);
      for(const s of pair){
        t.box(K,s*.907,1.16,.044,.35,.63,.90,.035);
        port(t,M,s,1.04,.985,.193,.132,.249,.542,2,.272,.075);
        t.box(D,s*.923,1.134,.506,.278,.431,.13,.019);
        t.disc(M,s*1.078,1.419,0,.255,.33,0,s*H,12,.015,true);
        // Tall exhaust canisters bolt directly to the frame.
        if(brute){
          t.disc(N,s*.742,2.255,-.64,.208,1.462,-H,0,12,.018,0,true);
          t.disc(M,s*.742,2.168,-.64,.237,.24,-H,0,12,.012);
          t.disc(A,s*.742,2.303,-.64,.226,.043,-H,0,12,.008);
          t.disc(K,s*.742,2.916,-.64,.244,.092,-H,0,12,.013);
          t.disc(A,s*.742,2.691,-.64,.226,.081,-H,0,12,.013);
          t.disc(N,s*.742,2.993,-.64,.165,.04,-H,0,12,.01);
        }
        // Paired actuator stacks and unpainted ribs below the breakaway shell.
        t.disc(pin,.646*s,.88,.629,.087,.65,-H,0,8,.01,0,true);
        t.disc(M,.646*s,1.253,.629,.142,.354,-H,0,8,.017,0,true);
        for(let j=0;j<3;j++){
          t.box(j===2?D:M,.646*s,.853+j*.199,.689,.46,.13,.169,.013,0,0,.28*s);
          t.box(j===1?E:K,.646*s,.899+j*.199,.78,.305,.033,.033,0,0,0,.28*s,.30);
        }
        t.box(hero?TN:A,s*.587,.523,.60,.355,.08,.05,.009,0,0,s*.21);
        const breast=put(body,s<0?.405:.309);
        breast.plate(K,0,1.03,.761,mirror([[.12,.12],[1.04,.431],[.785,-.22],[.434,-.42],[.21,-.335]],s),.211,.026);
        breast.plate(P,0,1.12,.839,mirror([[.112,.23],[.627,.368],[.575,-.186],[.331,-.303]],s),.206,.022);
        breast.plate(P,0,1.12,.839,mirror([[.647,.374],[1.067,.496],[1.068,.155],[.775,-.154],[.599,-.193]],s),.197,.024);
        breast.plate(hero?TN:brute?P:shell?K:B,0,1.121,.953,mirror([[.217,.215],[1.06,.412],[.95,.268],[.235,.06]],s),.063,.009);
        breast.studs(hero?TN:brute?P:shell?K:B,.813*s,1.403,.984,1,1,'front',.24,.061);
        breast.plate(B,0,1.08,.945,mirror([[.431,.03],[.952,.182],[.793,.028],[.436,-.109]],s),.055,.008);
        if(hero||brute){
          if(hero){
            breast.box(D,.745*s,1.071,.984,.366,.419,.103,.026,0,0,s*.103);
            breast.box(K,.742*s,1.081,1.034,.304,.346,.063,.014,0,0,s*.103);
            for(let j=-1;j<=1;j++)breast.box(E,.745*s,1.081+j*.099,1.065,.27,.039,.029,.006,0,0,s*.103,.38);
          }else{
            breast.box(P,.745*s,1.071,.984,.366,.419,.103,.026,0,0,s*.103);
            breast.studs(P,.745*s,1.072,1.033,1,2,'front',.215,.087);
          }
        }
        if(tank)for(let j=0;j<3;j++)breast.box(E,(.59+j*.121)*s,1.29+j*.031,1,.073,.077,.028,.005,0,0,.49*s,.61);
        breast.box(D,s*.834,.91,.485,.28,.58,.32,.025,0,0,-s*.16);
        front(breast,P,.924*s,.869,.727,.281,.277,.201,1,.25,.08);
        breast.box(brute?A:B,.736*s,.694,.744,.325,.123,.172,.015,0,0,s*.321);
        breast.box(P,s*.76,1.43,-.579,.33,.311,.45,.018);
        breast.studs(P,s*.76,1.583,-.58,1,1);
        breast.commit();
      }
      // Four unique reactor housings remain legible after the chest panels shear off.
      const sides=tank?6:14;
      if(fresh){
        if(ronin){
          for(let j=0;j<5;j++)t.plate(j%2?P:D,0,1.56-j*.2,.9+.03*j,[[-.62+j*.03,.11],[.62-j*.03,.11],[.6-j*.03,-.11],[-.6+j*.03,-.11]],.2,.02);
          t.disc(TN,0,1.3,1.1,.22,.08,0,0,12,.02);t.disc(E,0,1.3,1.15,.12,.05,0,0,10,.01,1.4);for(const q of pair)t.plate(TN,q*.4,1.5,1.08,mirror([[-.1,.16],[.16,.2],[.1,-.2],[-.04,-.1]],q),.06,.01);
        }else if(ape){
          for(const q of pair){t.plate(TN,q*.33,1.3,.94,mirror([[-.3,.3],[.28,.34],[.34,-.1],[.1,-.3],[-.28,-.24]],q),.26,.05);t.studs(TN,q*.34,1.34,1.09,2,2,'front',.2,.06)}
          for(let j=0;j<3;j++)for(const q of pair)t.box(S,q*.2,.9-j*.18,.96,.32,.14,.16,.04);t.disc(E,0,1.62,1.02,.13,.08,0,0,8,.014,1.3);
        }else if(pharaoh){
          for(let j=0;j<4;j++)t.plate(j%2?TN:P,0,1.62-j*.17,.92+.02*j,[[-.72+j*.09,.1],[.72-j*.09,.1],[.62-j*.09,-.1],[-.62+j*.09,-.1]],.16,.016);
          t.plate(TN,0,.96,1.0,[[0,.2],[.5,.34],[.62,.16],[.2,-.06],[0,-.26],[-.2,-.06],[-.62,.16],[-.5,.34]],.12,.02);t.disc(E,0,1.0,1.1,.15,.06,0,0,8,.014,1.5);
        }else if(yeti){
          for(let j=0;j<5;j++)for(let m=-2;m<=2;m++)t.plate((j+m)%2?P:A,m*.24,1.6-j*.2,.94+.03*((j+m)&1),[[-.13,.13],[.13,.13],[.02,-.2]],.14,.02);
          t.disc(E,0,1.12,1.12,.2,.07,0,0,6,.02,1.3);t.disc(core,0,1.12,1.16,.1,.04,0,0,6,.01,1.7);
        }else if(scorp){
          for(let j=0;j<5;j++)t.plate(j%2?B:P,0,1.58-j*.19,.9+.025*j,[[-.6+j*.07,.04],[0,.13],[.6-j*.07,.04],[.5-j*.07,-.1],[0,-.02],[-.5+j*.07,-.1]],.2,.02);
          for(const q of pair)for(let j=0;j<3;j++)t.disc(E,q*(.3-.05*j),1.5-j*.24,1.05,.06,.05,0,0,6,.01,1.4);
        }else if(jest){
          for(let j=0;j<3;j++)for(let m=-1;m<=1;m++)t.plate((j+m)%2?TN:D,m*.36,1.52-j*.36,.96,[[0,.19],[.18,0],[0,-.19],[-.18,0]],.14,.02);
          for(let j=0;j<3;j++)t.disc(E,0,1.5-j*.32,1.08,.09,.1,0,0,10,.03,1.1);
        }else if(slot){
          // Three live reels showing lucky sevens.
          t.box(TN,0,1.1,.9,1.34,.86,.24,.05);t.box(N,0,1.1,1.02,1.16,.66,.12,.03);
          for(let j=-1;j<=1;j++){t.box(A,j*.37,1.1,1.07,.32,.56,.08,.025,0,0,0,.35);t.box(0xd81e33,j*.37,1.25,1.125,.2,.07,.03,.008,0,0,0,.5);t.box(0xd81e33,j*.37+.02,1.07,1.125,.07,.32,.03,.008,0,0,-.32,.5)}
          t.box(0xd81e33,0,1.62,.93,.9,.14,.2,.03);for(let j=-2;j<=2;j++)t.disc(E,j*.2,1.62,1.05,.055,.05,0,0,8,.01,j%2?.5:1.4);
        }else if(gator){
          for(let j=0;j<4;j++)t.plate(j%2?TN:A===0?TN:0xe2d6a4,0,1.42-j*.24,.95,[[-.56+j*.08,.11],[.56-j*.08,.11],[.48-j*.08,-.12],[-.48+j*.08,-.12]],.17,.025);
          t.disc(E,0,1.1,1.09,.17,.08,0,0,6,.014,1.2);t.disc(core,0,1.1,1.14,.09,.04,0,0,6,.01,1.6);
        }else if(siren){
          t.plate(N,0,1.1,.92,[[0,.62],[.56,.36],[.44,-.3],[0,-.66],[-.44,-.3],[-.56,.36]],.2,.03);t.plate(0xf3c43a,0,1.1,1.04,[[0,.5],[.44,.28],[.34,-.24],[0,-.53],[-.34,-.24],[-.44,.28]],.1,.02);
          for(let j=0;j<5;j++){const a=j*PI*.4;t.plate(N,.0,1.1,1.1,[[.1*Math.sin(a-.6),.1*Math.cos(a-.6)],[.28*Math.sin(a),.28*Math.cos(a)],[.1*Math.sin(a+.6),.1*Math.cos(a+.6)]],.05,.006)}t.disc(E,0,1.1,1.12,.1,.05,0,0,10,.01,1.3);
        }else{
          // Exposed rib cage around a soul flame.
          t.box(N,0,1.08,.84,.94,.94,.2,.05);t.box(TN,0,1.12,1.04,.12,.92,.12,.025);
          for(let j=0;j<4;j++)for(const q of pair)t.box(TN,q*.28,1.45-j*.22,1.0,.5-j*.05,.09,.12,.025,0,0,q*(.22-.03*j));
          for(const q of pair){t.disc(E,q*.2,1.1,.96,.13,.06,0,0,10,.014,1.35);t.disc(core,q*.2,1.1,1.0,.06,.04,0,0,8,.01,1.7)}
        }
      }else if(hero){
        for(const [z,c,r,l] of [[.895,TN,.667,0],[.972,TN,.638,0],[1.046,D,.507,0],[1.112,E,.395,1],[1.152,D,.301,0],[1.198,core,.22,1.35]]){
          t.plate(c,0,1.167,z,[[-r,.504*r],[r,.504*r],[.107*r,-.967*r],[-.107*r,-.967*r]],.086,.014,0,0,0,l);
        }
      }else if(ninja){
        for(const [z,c,r,l] of [[.832,N,.613,0],[.95,P,.5,0],[1.02,E,.398,1.22],[1.08,K,.31,0],[1.12,core,.18,1.9]]){
          t.plate(c,0,1.094,z,[[0,r],[r*.86,0],[0,-r],[-r*.86,0]],.116,.02,0,0,0,l);
        }
      }else{
        t.disc(N,0,1.079,.826,.478,.281,0,0,sides,.027);
        t.disc(brute?A:P,0,1.079,.974,brute?.48:.411,.106,0,0,sides,.022);
        t.disc(brute?0x6a2703:K,0,1.079,1.03,brute?.425:.348,.099,0,0,sides,.015);
        t.disc(E,0,1.079,1.088,brute?.375:.274,.048,0,0,sides,.012,.94);
        if(brute){
          t.disc(0xff9109,0,1.079,1.123,.303,.033,0,0,12,.013,1.26);
          t.disc(0x913607,0,1.079,1.154,.171,.044,0,0,12,.016);
          t.disc(A,0,1.079,1.181,.139,.038,0,0,12,.016);
          for(let k=0;k<10;k++){
            const r=k*PI*.2;
            t.box(0x9a4110,.274*Math.sin(r),1.079+.274*Math.cos(r),1.143,.042,.197,.036,.006,0,0,-r-.179);
            if(k%2===0)t.box(A,.541*Math.sin(r),1.079+.541*Math.cos(r),1.069,.118,.168,.116,.012,0,0,-r);
          }
        }else{
          t.disc(N,0,1.079,1.11,.195,.064,0,0,sides,.013);
          t.disc(E,0,1.079,1.148,.137,.047,0,0,sides,.009,1.45);
          t.disc(core,0,1.079,1.178,.089,.032,0,0,sides,.005,2.23);
        }
      }
      t.commit();
      for(const s of pair){
        const x=put(body,s<0?.52:.41);
        x.box(B,.649*s,1.527,.355,.795,.216,.70,.026);
        x.studs(B,.649*s,1.637,.346,2,2,'up',.31,.091);
        front(x,hero?TN:P,.968*s,1.545,.701,.214,.243,.237,1,.284,.072);
        x.box(P,.698*s,1.459,.712,.56,.171,.248,.029,0,0,s*.183);
        x.studs(P,.678*s,1.463,.831,2,1,'front',.251,.078);
        x.box(D,.80*s,.263,.07,.269,.411,.86,.027,0,0,s*-.12);
        x.box(P,.819*s,.220,.519,.334,.336,.21,.026,0,0,s*-.12);
        x.studs(P,.825*s,.217,.62,1,1,'front',.31,.102);
        x.commit();
        const pack=put(body,s===-1?.81:.66);
        pack.box(K,.51*s,1.13,-.81,.474,.977,.417,.046);
        pack.box(D,.51*s,1.169,-.952,.489,.231,.269,.016);
        pack.studs(D,.51*s,1.169,-1.086,2,1,'back',.221,.074);
        pack.box(P,.51*s,.949,-.956,.481,.176,.254,.018);
        pack.box(P,.51*s,1.449,-.863,.501,.306,.503,.032);
        pack.studs(P,.51*s,1.6,-.866,1,1,'up',.31,.118);
        pack.box(K,.51*s,.739,-.88,.48,.26,.45,.025);
        pack.disc(S,.51*s,.601,-.875,.192,.169,H,0,14,.019);
        pack.disc(E,.51*s,.51,-.875,.115,.041,H,0,12,.006,1.2);
        if(tank){
          pack.box(M,s*.671,1.783,-.724,.312,.55,.316,.02);
          pack.box(K,s*.671,2.024,-.724,.348,.16,.355,.019);
          pack.disc(S,s*.671,2.1,-.724,.137,.078,-H);
          pack.disc(N,s*.671,2.14,-.724,.093,.039,-H);
        }
        if(ronin){
          // Twin blades crossed over the back, banner behind.
          pack.box(0xd9e2ee,.34*s,2.5,-1.2,.1,2.7,.2,.02,0,0,-.5*s);pack.box(TN,-.4*s,1.16,-1.2,.34,.1,.34,.02,0,0,-.5*s);pack.box(D,-.6*s,.82,-1.2,.13,.72,.16,.03,0,0,-.5*s);if(s>0){pack.box(S,0,3.3,-1.3,.08,3.4,.08,.01);pack.plate(P,.42,4.2,-1.3,[[-.4,.8],[.4,.8],[.4,-.7],[0,-.5],[-.4,-.7]],.06,.01);pack.disc(TN,.42,4.3,-1.25,.24,.05,0,0,12,.01)}
        }else if(ape){
          pack.disc(D,.55*s,2.1,-.95,.3,1.1,-H,0,12,.04);pack.disc(E,.55*s,2.74,-.95,.22,.12,-H,0,10,.02,1.4);for(let j=0;j<3;j++)pack.disc(S,.55*s,1.7+j*.36,-.95,.35,.09,-H,0,12,.02);
        }else if(pharaoh&&s>0){
          // Solar disc framed by wings.
          pack.disc(TN,0,2.5,-1.2,.92,.14,0,0,20,.03);pack.disc(E,0,2.5,-1.11,.6,.08,0,0,18,.02,1.1);for(let j=0;j<12;j++){const a=j*PI/6;pack.plate(j%2?TN:0x2f6be8,1.16*Math.sin(a),2.5+1.16*Math.cos(a),-1.2,[[-.12,-.1],[.12,-.1],[0,.4]],.1,.012,0,0,-a)}
        }else if(yeti){
          for(let j=0;j<3;j++)pack.plate(j%2?A:E,(.3+j*.3)*s,2.0-.12*j,-1.0,mirror([[-.16,0],[.16,0],[.26+.12*j,1.5-.34*j]],s),.22,.025,0,0,0,j%2?0:.6);
        }else if(scorp&&s>0){
          // A segmented stinger arcs up over the head.
          for(let j=0;j<9;j++){const a=-.5+j*.31;pack.disc(j%2?B:P,0,1.5+2.5*Math.sin(a+.5)*1.02,-1.25-.95*Math.cos(a*1.25-.15)+.13*j,.36-j*.021,.5,-H+a*1.1,0,10,.05)}
          pack.disc(TN,0,3.96,.16,.3,.5,.5,0,10,.1);pack.plate(E,0,3.72,.52,[[-.13,.2],[.13,.2],[0,-.62]],.16,.02,-.5,0,0,1.3);
        }else if(jest){
          pack.box(s<0?D:P,.5*s,1.9,-1.02,.6,.72,.5,.05);pack.box(TN,.5*s,2.3,-1.02,.66,.1,.56,.02);for(let j=0;j<3;j++)pack.disc([0xff4f6a,0xffe85a,0x2fa8ff][j],(.3+.24*j)*s,2.7+.2*(j%2),-1.02,.14,.26,0,0,12,.07,.7);
        }else if(omega){
          // Burning crown of blades fanned across the back.
          for(let j=0;j<5;j++){pack.plate(j%2?D:P,(.42+.36*j)*s,2.2+.1*j,-1.15,mirror([[-.14,-.3],[.16,-.3],[.34+.1*j,1.9-.2*j]],s),.18,.02);pack.plate(E,(.46+.37*j)*s,2.3+.1*j,-1.03,mirror([[-.03,-.2],[.05,-.2],[.25+.09*j,1.4-.2*j]],s),.06,.008,0,0,0,1.3)}
        }else if(reaper&&s>0){
          // A full-size scythe slung across the back.
          pack.box(0x5a4632,-.5,1.9,-1.22,.12,4.3,.12,.02,0,0,.42);
          for(let j=0;j<6;j++)pack.plate(j%2?0xd9dfea:0xb9c1cf,-1.38+j*.36,3.95+.34*Math.sin(j*.55+.2)-.02*j*j,-1.22,[[-.2,-.13+.02*j],[.2,-.12+.02*j],[.2,.13-.02*j],[-.2,.15-.02*j]],.09,.012,0,0,.5-j*.25);
          pack.disc(E,-1.36,3.9,-1.12,.13,.07,0,0,8,.014,1.2);
        }else if(gator){
          for(let j=0;j<3;j++)pack.plate(j%2?A:B,.14*s,1.72-j*.46,-1.12,[[-.17,-.14],[.17,-.14],[-.3,.24]],.2,.018,0,H);
        }else if(siren){
          pack.disc(S,.7*s,2.5,-.8,.04,1.3,-H,0,8,.01,0,true);pack.disc(s<0?0x2f7dff:0xff2436,.7*s,3.16,-.8,.08,.12,-H,0,8,.02,1.3);
        }else if(slot){
          pack.disc(TN,.62*s,2.0,-.84,.27,.7,-H,0,14,.03);for(let j=0;j<4;j++)pack.disc(j%2?0xd81e33:A,.62*s,2.4+j*.1,-.84,.25,.09,-H,0,14,.016);
        }
        if(vet){
          // Grown-up gear for the returning fighters.
          if(index===0)for(let j=0;j<4;j++){pack.plate(j%2?B:P,(.5+.34*j)*s,2.5-.16*j,-1.3,mirror([[-.16,-.5],[.14,-.4],[.5+.16*j,1.5-.2*j],[.3+.1*j,.5],[-.02,.3]],s),.16,.02);pack.plate(E,(.56+.34*j)*s,2.6-.16*j,-1.2,mirror([[-.03,-.3],[.05,-.3],[.34+.13*j,1.1-.16*j]],s),.05,.008,0,0,0,1.3)}
          else if(index===1){for(let j=0;j<3;j++){pack.disc(j%2?D:K,(.36+.34*j)*s,2.4-.2*j,-1.3,.25-.02*j,1.9-.3*j,-H,0,12,.03);pack.disc(TN,(.36+.34*j)*s,3.2-.34*j,-1.3,.29-.02*j,.14,-H,0,12,.02);pack.disc(E,(.36+.34*j)*s,3.36-.36*j,-1.3,.19,.1,-H,0,10,.02,1.5)}}
          else if(index===2)for(let j=0;j<5;j++){const a=.25+j*.42;pack.plate(j%2?E:P,(.3+1.25*Math.sin(a))*s,2.1+1.35*Math.cos(a),-1.3,mirror([[-.13,0],[0,-.3],[.13,0],[0,.72]],s),.18,.02,0,0,-a*s*.8,j%2?1.1:0)}
          else if(index===3){pack.box(K,.62*s,2.5,-1.1,.72,.7,1.1,.06);for(const q of pair){pack.disc(S,(.62+.19*q)*s,2.62,-.2,.17,1.7,0,0,12,.03);pack.disc(E,(.62+.19*q)*s,2.62,.68,.12,.1,0,0,10,.02,1.3)}pack.box(TN,.62*s,2.96,-1.0,.8,.14,.9,.03)}
          else if(index===5){for(let j=0;j<5;j++){pack.disc(j%2?TN:0xd81e33,(1.0-.1*j)*s,2.5+.52*j,-1.3,.34,.14,0,0,16,.03);pack.disc(0xfff8e0,(1.0-.1*j)*s,2.5+.52*j,-1.2,.17,.06,0,0,12,.02)}}
          else if(index===6)for(let j=0;j<5;j++){pack.plate(j%2?A:B,(.24+.26*j)*s,2.5-.1*j,-1.2,mirror([[-.2,-.3],[.2,-.3],[.3+.1*j,1.1-.15*j]],s),.26,.025)}
          else if(index===7){pack.disc(K,.72*s,2.2,-1.3,.34,1.5,-H,0,14,.04);pack.disc(0xffffff,.72*s,2.9,-1.3,.38,.26,-H,0,14,.03);pack.disc(E,.72*s,1.4,-1.3,.27,.16,-H,0,12,.02,1.6);pack.plate(s<0?0x2f7dff:0xff2436,1.15*s,2.4,-1.3,mirror([[-.1,-.5],[.5,-.9],[.62,-.2],[.1,.8],[-.1,.7]],s),.14,.02)}
          else for(let j=0;j<4;j++){pack.plate(j%2?D:P,(.5+.42*j)*s,2.3-.06*j,-1.34,mirror([[-.2,-.8+.1*j],[.1,-1.2+.16*j],[.3,-.5],[.46+.14*j,1.2-.22*j],[.05,.5]],s),.1,.014);pack.plate(TN,(.56+.42*j)*s,2.5-.06*j,-1.26,mirror([[-.03,-.5],[.04,-.5],[.36+.13*j,1.02-.22*j]],s),.07,.01)}
        }
        pack.commit();
      }
    }
    // The face stays fully enclosed. Mechanical cheek guards and brow armor detach
    // around a single continuous fiber-optic slit recessed into smoked ABS.
    if(fresh){
      const h=put(head),mask=put(head,.18),crown=put(head,.42);
      if(ronin){
        h.box(K,0,.56,0,1.14,.94,.98,.12);h.box(D,0,.6,.44,1.06,.3,.3,.06);for(const s of pair){h.box(E,.25*s,.63,.6,.34,.1,.05,.02,0,0,-.18*s,1.5);h.plate(TN,.3*s,.78,.58,mirror([[-.22,-.04],[.22,.08],[.22,.16],[-.2,.06]],s),.1,.012)}
        // Snarling lacquered mask under a crescent-crested helm.
        h.plate(P,0,.26,.52,[[-.46,.2],[.46,.2],[.36,-.22],[0,-.34],[-.36,-.22]],.28,.03);for(let j=-2;j<=2;j++)h.plate(A,j*.13,.26,.68,[[-.05,.06],[.05,.06],[0,-.1]],.05,.008);
        for(const s of pair){for(let j=0;j<4;j++)mask.plate(j%2?P:D,(.66+j*.05)*s,.62-j*.2,-.06,mirror([[-.1,.12],[.14,.1],[.24,-.12],[-.06,-.12]],s),1.0+j*.05,.016);crown.plate(TN,.36*s,1.42,.5,mirror([[-.3,-.3],[.02,-.34],[.4,.1],[.5,.7],[.24,.26],[-.1,-.1]],s),.1,.014)}
        top(crown,P,0,1.0,-.04,1.24,.24,1.14,4,3,.27,.085);crown.box(D,0,.92,.5,1.3,.12,.34,.03);crown.disc(TN,0,1.1,.6,.19,.1,0,0,12,.02);crown.disc(E,0,1.1,.66,.1,.05,0,0,10,.01,1.3);crown.plate(TN,0,1.3,-.1,[[-.12,0],[.12,0],[.06,.4],[-.06,.4]],.7,.02);
      }else if(ape){
        h.box(K,0,.5,0,1.24,.92,1.0,.16);h.box(P,0,.86,.16,1.3,.4,.9,.12);h.box(TN,0,.3,.5,.9,.5,.5,.14);h.box(N,0,.2,.74,.62,.1,.06,.02);for(const s of pair){h.disc(N,.13*s,.44,.77,.06,.05,0,0,8);h.box(E,.27*s,.66,.58,.24,.13,.06,.03,0,0,-.14*s,1.5);h.plate(0xfffbe8,.22*s,.24,.76,[[-.05,-.06],[.05,-.06],[0,.16]],.06,.01);mask.disc(TN,.7*s,.6,-.06,.19,.16,0,s*H,10,.04);mask.box(P,.58*s,.34,.02,.24,.6,.8,.1)}
        crown.box(B,0,.94,.46,1.24,.2,.34,.08,-.16);top(crown,P,0,1.1,-.1,1.0,.24,.86,3,3,.28,.09);for(let j=0;j<3;j++)crown.plate(j%2?S:B,0,1.16+.04*j,-.2-j*.18,[[-.2,0],[.2,0],[0,.34]],.14,.02);
      }else if(pharaoh){
        h.box(K,0,.54,0,1.04,.96,.9,.1);h.plate(TN,0,.56,.4,[[-.44,.34],[.44,.34],[.4,-.2],[.2,-.4],[-.2,-.4],[-.4,-.2]],.3,.06);for(const s of pair){h.box(N,.21*s,.64,.57,.3,.15,.04,.03);h.box(E,.21*s,.64,.6,.22,.08,.04,.02,0,0,0,1.5);h.box(N,.38*s,.62,.56,.16,.04,.04,.01,0,0,-.3*s)}
        h.box(TN,0,.44,.62,.1,.24,.1,.03);h.box(N,0,.28,.6,.26,.05,.04,.01);for(let j=0;j<4;j++)h.box(j%2?TN:P,0,.06-j*.13,.5,.22-.02*j,.14,.22,.02);
        for(const s of pair)for(let j=0;j<6;j++)mask.plate(j%2?P:TN,(.56+j*.055)*s,.92-j*.2,.0,mirror([[-.16,.11],[.1,.11],[.18,-.1],[-.14,-.1]],s),.84-j*.02,.014);
        for(let j=0;j<5;j++)crown.box(j%2?P:TN,0,1.02+.05*Math.sin(j*.7),.4-j*.21,1.16-.05*Math.abs(j-1.5),.24,.21,.03);crown.studs(TN,0,1.2,-.05,3,3,'up',.28,.09);crown.box(TN,0,1.12,.56,.14,.4,.12,.03,-.2);crown.disc(E,0,1.38,.6,.11,.1,0,0,8,.02,1.4);for(const s of pair)crown.plate(TN,.12*s,1.3,.54,mirror([[0,-.16],[.16,0],[.06,.16]],s),.06,.01);
      }else if(yeti){
        h.box(K,0,.52,0,1.2,.98,1.0,.14);h.box(0x3f7cae,0,.56,.36,.94,.6,.4,.1);for(const s of pair){h.box(E,.24*s,.68,.58,.26,.15,.06,.03,0,0,-.2*s,1.5);h.plate(0xffffff,.26*s,.26,.62,[[-.07,-.1],[.07,-.1],[0,.26]],.08,.014)}h.box(N,0,.3,.57,.64,.16,.06,.02);h.box(0x7fb4dc,0,.46,.6,.22,.14,.1,.04);
        for(let j=-3;j<=3;j++){h.plate(j%2?P:A,j*.17,.06,.46,[[-.1,.14],[.1,.14],[0,-.34-.05*(3-Math.abs(j))]],.2,.02)}
        for(const s of pair){for(let j=0;j<4;j++)mask.plate(j%2?A:P,.66*s,.86-j*.22,-.06,mirror([[-.14,.14],[.1,.12],[.26,-.2],[-.1,-.1]],s),.9,.02);
         for(let j=0;j<5;j++)crown.disc(j%2?0xe9dcc0:0xcbb890,(.7+j*.17-.03*j*j)*s,1.0+j*.1+.045*j*j,-.05,.23-j*.042,.27,0,0,10,.03)}
        top(crown,P,0,1.02,-.05,1.16,.24,1.04,4,3,.27,.09);for(let j=-2;j<=2;j++)crown.plate(j%2?A:P,j*.2,1.14,.3,[[-.12,-.04],[.12,-.04],[.04*j,.34]],.18,.02);
      }else if(scorp){
        h.box(K,0,.52,0,1.1,.84,.98,.12);h.plate(P,0,.64,.36,[[-.56,.1],[-.3,.36],[.3,.36],[.56,.1],[.34,-.26],[0,-.4],[-.34,-.26]],.44,.05);for(const s of pair){h.box(E,.25*s,.7,.62,.34,.13,.06,.02,0,0,.34*s,1.6);h.disc(E,.13*s,.94,.56,.06,.05,0,0,8,.01,1.6);h.disc(E,.42*s,.88,.5,.05,.05,0,0,8,.01,1.5);
         for(let j=0;j<3;j++)h.plate(j?TN:B,(.2+.09*j)*s,.2-j*.09,.66+j*.07,mirror([[-.1,.14],[.1,.1],[.06,-.1],[-.1,-.16]],s),.12,.014);mask.plate(B,.58*s,.6,-.06,mirror([[-.1,.36],[.3,.5],[.2,-.06],[.34,-.3],[-.06,-.38]],s),.84,.03);port(mask,D,s,.7,.52,-.1,.1,.4,.4,2,.26,.08)}
        for(let j=0;j<4;j++)top(crown,j%2?B:P,0,.96+.05*Math.sin(j),.3-j*.27,1.0-.09*j,.16,.25,3,1,.26,.08);for(const s of pair)crown.plate(TN,.28*s,1.12,.3,mirror([[-.06,0],[.1,0],[.34,.56],[.1,.24]],s),.1,.014);
      }else if(jest){
        h.box(K,0,.54,0,1.1,.96,.94,.12);h.plate(0xfaf6ff,0,.56,.4,[[-.46,.34],[.46,.34],[.48,-.14],[.24,-.42],[-.24,-.42],[-.48,-.14]],.3,.06);for(const s of pair){h.plate(s<0?D:P,.22*s,.68,.575,[[0,.26],[.13,0],[0,-.26],[-.13,0]],.04,.008);h.disc(E,.22*s,.68,.61,.085,.05,0,0,10,.012,1.6)}
        h.disc(0xff2c4a,0,.5,.66,.12,.2,0,0,12,.05);for(let j=-3;j<=3;j++)h.box(j%2?0xffffff:0xfff2c8,j*.095,.26+.018*j*j,.6,.085,.12,.05,.008);h.plate(0xd01c3c,0,.28,.57,[[-.4,.16],[0,.02],[.4,.16],[.3,-.1],[0,-.16],[-.3,-.1]],.05,.01);
        for(const s of pair){mask.plate(s<0?D:P,.6*s,.62,-.04,mirror([[-.08,.34],[.16,.3],[.14,-.34],[-.06,-.4]],s),.84,.03);for(let j=0;j<5;j++){const a=j*.42;crown.disc((j+(s>0))%2?D:P,(.34+.2*j)*s,1.14+.4*Math.sin(a*1.5),-.02,.36-j*.055,.3,0,s*(.5+a*.5),10,.04)}crown.disc(E,1.24*s,1.1,-.02,.14,.24,0,0,12,.06,1.1)}
        for(let j=0;j<4;j++)crown.disc(j%2?P:TN,0,1.2+j*.22,-.1-.06*j,.34-j*.06,.25,-H,0,10,.03);crown.disc(E,0,2.08,-.34,.14,.24,0,0,12,.06,1.1);top(crown,TN,0,.98,.0,1.16,.15,1.04,4,3,.27,.08);
      }else if(slot){
        h.box(K,0,.56,0,1.42,1.06,1.06,.1);h.box(P,0,.56,.1,1.48,.92,.9,.07);h.box(N,0,.62,.52,1.2,.5,.16,.04);
        for(const s of pair){h.box(E,.3*s,.64,.61,.4,.26,.05,.02,0,0,0,.9);h.box(0xd81e33,.3*s,.72,.645,.26,.06,.03,.006,0,0,0,.6);h.box(0xd81e33,.32*s,.61,.645,.06,.18,.03,.006,0,0,-.3,.6)}
        h.box(TN,0,.24,.6,1.02,.2,.16,.03);for(let j=-3;j<=3;j++)h.disc(S,j*.13,.24,.7,.05,.05,0,0,8);
        for(const s of pair){mask.box(TN,.76*s,.56,.1,.14,1.02,.98,.03);port(mask,B,s,.84,.56,.06,.12,.74,.66,2,.3,.1);for(let j=0;j<3;j++)mask.disc(E,.66*s,.28+j*.28,.58,.05,.05,0,0,8,.01,j%2?.5:1.3)}
        top(crown,B,0,1.18,.02,1.3,.2,.92,4,2,.3,.095);crown.box(TN,0,1.34,.1,.94,.24,.3,.04);for(let j=-1;j<=1;j++)crown.disc(E,j*.28,1.34,.28,.09,.07,0,0,10,.012,1.3);
        crown.box(S,1.0,.86,-.05,.1,.1,.1,.02);crown.box(S,1.06,1.22,-.05,.08,.78,.08,.012,0,0,-.12);crown.disc(0xd81e33,1.11,1.66,-.05,.17,.24,0,0,12,.06);crown.box(S,.92,.84,-.05,.22,.12,.12,.02);
      }else if(gator){
        h.box(K,0,.56,-.1,1.16,.72,.92,.1);h.box(P,0,.62,.1,1.1,.5,.9,.08);h.box(P,0,.5,.82,.86,.3,.86,.06);h.box(B,0,.66,.9,.66,.1,.66,.03);
        h.box(D,0,.18,.62,.9,.2,1.2,.05);h.box(0xb32a3a,0,.31,.72,.66,.06,.9,.02);
        for(const s of pair){
          h.disc(P,.34*s,.96,.28,.24,.3,0,0,10,.05);h.disc(E,.34*s,.97,.45,.16,.06,0,0,10,.02,1.2);h.box(N,.34*s,.97,.49,.05,.24,.03,.008);h.disc(N,.16*s,.68,1.26,.06,.05,0,0,8);
          for(let j=0;j<5;j++){h.plate(0xfffbe8,.4*s,.37,.44+j*.18,[[-.06,.06],[.06,.06],[0,-.13]],.07,.01,0,H);h.plate(0xfffbe8,.37*s,.29,.52+j*.18,[[-.05,-.06],[.05,-.06],[0,.1]],.07,.01,0,H)}
          mask.box(D,.6*s,.38,.0,.2,.52,.66,.04,0,0,-.1*s);port(mask,B,s,.66,.64,-.1,.14,.36,.56,2,.26,.085);mask.box(P,.36*s,1.14,.2,.34,.1,.42,.025,-.2);
        }
        top(mask,P,0,.68,1.14,.5,.1,.32,2,1,.24,.07);
        for(let j=0;j<4;j++){const q=1-j*.13;crown.plate(j%2?A:B,0,.92+.02*j,-.02-j*.26,[[-.12*q,0],[.14*q,0],[-.06*q,.46*q]],.16,.016,0,H)}
        for(const s of pair)for(let j=0;j<3;j++)crown.plate(B,.34*s,.88,-.2-j*.24,[[-.1,0],[.1,0],[-.04,.26]],.12,.014,0,H);
        top(crown,P,0,.9,-.3,.9,.14,.74,3,2,.27,.085);
      }else if(siren){
        h.box(K,0,.54,-.02,1.2,.94,1.04,.12);h.box(D,0,.58,.44,1.18,.36,.26,.07);h.box(E,0,.6,.57,1.0,.13,.05,.03,0,0,0,1.25);h.box(core,0,.6,.6,.5,.05,.03,.01,0,0,0,1.6);
        h.plate(P,0,.24,.6,[[-.4,.16],[.4,.16],[.28,-.22],[0,-.32],[-.28,-.22]],.26,.03);h.box(D,0,.2,.74,.34,.06,.05,.012);
        for(const s of pair){mask.plate(P,0,.52,.5,mirror([[.44,.2],[.72,.3],[.64,-.34],[.4,-.34]],s),.4,.03);port(mask,D,s,.62,.56,-.08,.14,.5,.6,2,.28,.09);mask.disc(TN,.76*s,.56,-.08,.2,.1,0,s*H,12,.02);mask.studs(P,.54*s,.34,.71,1,1,'front',.2,.07)}
        top(crown,P,0,.98,.0,1.16,.16,1.06,4,3,.27,.085);crown.plate(D,0,.88,.64,[[-.62,.1],[.62,.1],[.5,-.06],[-.5,-.06]],.34,.025,-.3);crown.disc(0xf3c43a,0,1.02,.62,.13,.08,-.2,0,8,.014);
        crown.box(K,0,1.14,-.06,1.02,.12,.36,.025);crown.box(0x2f7dff,-.28,1.3,-.06,.42,.22,.32,.05,0,0,0,1.5);crown.box(0xff2436,.28,1.3,-.06,.42,.22,.32,.05,0,0,0,1.5);crown.box(S,0,1.28,-.06,.13,.24,.34,.03);
      }else{
        h.box(N,0,.56,-.08,1.06,.96,.9,.12);h.plate(TN,0,.62,.4,[[-.44,.3],[-.28,.44],[.28,.44],[.44,.3],[.4,-.16],[.24,-.34],[-.24,-.34],[-.4,-.16]],.34,.05);
        for(const s of pair){h.plate(N,.2*s,.66,.58,mirror([[-.15,.02],[.02,.14],[.17,.08],[.14,-.13],[-.08,-.14]],s),.06,.012);h.disc(E,.2*s,.65,.62,.08,.05,0,0,10,.012,1.6)}
        h.plate(N,0,.5,.58,[[-.05,-.06],[.05,-.06],[0,.09]],.05,.008);h.box(TN,0,.2,.48,.5,.2,.32,.04);for(let j=-2;j<=2;j++){h.box(N,j*.1,.31,.62,.02,.13,.04,.004);h.box(0xfffaf0,j*.1+.05,.3,.6,.07,.11,.05,.01)}
        // Deep layered hood, torn at the hem.
        for(const s of pair){mask.plate(P,0,.5,.34,mirror([[.44,.5],[.66,.34],[.78,-.44],[.56,-.62],[.5,-.1]],s),.72,.035);mask.plate(B,0,.5,.72,mirror([[.46,.48],[.62,.34],[.7,-.3],[.56,-.2]],s),.08,.012);mask.studs(P,.64*s,.3,.71,1,1,'front',.2,.07);port(mask,D,s,.68,.5,-.16,.14,.84,.6,2,.3,.09)}
        crown.plate(P,0,1.06,.1,[[-.56,-.06],[.56,-.06],[.34,.26],[0,.52],[-.34,.26]],.94,.04);crown.plate(B,0,1.08,.6,[[-.46,-.08],[.46,-.08],[.27,.2],[0,.44],[-.27,.2]],.08,.014);
        top(crown,D,0,1.04,-.42,.78,.2,.4,3,1,.26,.08);crown.plate(P,0,1.3,-.34,[[-.3,0],[.34,.02],[-.5,.5]],.3,.02,0,H);
      }
      h.commit();mask.commit();crown.commit();
    }else
    {
      const h=put(head);
      h.box(K,0,.49,-.042,1.193,.918,1.02,.119);
      h.box(M,0,.745,-.138,1.216,.451,.93,.082);
      h.box(N,0,.575,.419,1.239,.434,.437,.082);
      h.box(N,0,.306,.441,.78,.393,.442,.067);
      h.plate(M,0,.259,.669,[[-.375,.166],[.375,.166],[.182,-.183],[-.15,-.183]],.129,.027);
      h.box(P,0,.884,.25,1.189,.203,.568,.049);
      h.studs(P,0,.986,.251,4,2,'up',.271,.078);
      for(const s of pair){
        port(h,D,s,.607,.802,-.292,.089,.211,.421,2,.209,.073);
        h.box(D,s*.387,.342,-.541,.431,.229,.16,.017);
        h.studs(D,s*.387,.342,-.619,2,1,'back',.206,.069);
      }
      const rise=hero?.139:brute?.048:ninja?.147:boss?.14:.008;
      for(const s of pair){
        h.disc(M,.60*s,.572,-.041,.313,.17,0,s*H,12,.019);
        h.disc(K,.684*s,.572,-.041,.245,.069,0,s*H,12,.013);
        h.disc(E,.723*s,.572,-.041,.123,.044,0,s*H,10,.012,.71);
        h.box(M,s*.485,.256,.411,.141,.32,.429,.027,0,0,-s*.22);
        h.plate(E,0,.537,.646,mirror([[0,.059],[.599,.062+rise],[.492,-.061+rise],[0,-.047]],s),.071,.008,0,0,0,1.04);
        h.plate(core,0,.537,.688,mirror([[0,.029],[.546,.019+rise],[.469,-.026+rise],[0,-.015]],s),.017,.002,0,0,0,1.35);
        h.plate(brute?P:hero?K:D,0,.543,.674,mirror([[0,.061],[.635,.066+rise],[.621,.191+rise],[.062,.214]],s),.132,.014);
        h.plate(P,0,.613,.643,mirror([[.007,.054],[.662,.061+rise],[.583,.315],[.099,.295]],s),.179,.02);
        h.box(M,.225*s,.235,.753,.06,.175,.046,.005,0,0,-s*.341);
      }
      h.box(K,0,.122,.603,.355,.094,.202,.016);
      h.commit();

      const mask=put(head,hero||brute?.057:.222);
      for(const s of pair){
        mask.plate(P,0,.538,.606,mirror([[.367,-.097],[.679,.026],[.647,-.299],[.366,-.481],[.285,-.296]],s),.208,.023);
        mask.studs(P,.496*s,.323,.708,1,1,'front',.224,.076);
        mask.box(D,s*.587,.315,.203,.208,.55,.574,.023,0,0,-s*.092);
        mask.disc(P,.674*s,.572,-.041,.327,.161,0,s*H,14,.029);
        mask.disc(hero?TN:S,.769*s,.572,-.041,.239,.069,0,s*H,12,.013);
        mask.disc(K,.815*s,.572,-.041,.157,.061,0,s*H,12,.011);
        mask.disc(E,.85*s,.572,-.041,.083,.035,0,s*H,12,.006,1.18);
      }
      if(shell){
        mask.plate(brute?S:K,0,.249,.749,[[-.407,.186],[.407,.186],[.282,-.147],[-.28,-.147]],.223,.026);
        for(let k=-2;k<=2;k++)mask.box(N,k*.116,.272,.875,.076,.207-k*k*.014,.044,.008,0,0,-k*.057);
        mask.box(S,0,.098,.814,.478,.094,.137,.014);
      }else{
        mask.plate(hero?TN:P,0,.227,.756,[[-.352,.146],[0,.226],[.352,.146],[.248,-.055],[.092,-.184],[-.092,-.184],[-.248,-.055]],.201,.024);
        mask.plate(hero?TN:D,0,.216,.839,[[-.128,.119],[0,.198],[.128,.119],[.048,-.101],[-.048,-.101]],.138,.011);
        if(ninja)for(const s of pair)for(let j=0;j<2;j++)mask.box(N,s*.206,.315-j*.074,.861,.112,.043,.032,.005,0,0,s*.427);
      }
      mask.commit();
      const crown=put(head,hero||brute?0:.48);
      crown.box(N,0,.992,.022,1.328,.164,1.098,.032);
      // Stepped brick helmet with a locked center spine.
      for(const s of pair){
        top(crown,P,s*.485,1.009,.263,.401,.192,.671,1,2,.29,.094);
        crown.box(P,s*.485,1.011,-.327,.401,.197,.474,.021);
        crown.box(P,s*.182,1.008,.076,.188,.193,1.04,.022);
      }
      top(crown,D,0,1.008,-.048,.177,.183,.957,1,3,.288,.066);
      if(hero){
        crown.plate(B,0,.924,.02,[[-.579,-.052],[.067,-.096],[.738,.364],[.462,.37],[-.39,.205]],.264,.023,0,H);
        crown.box(B,0,1.069,.389,.341,.129,.511,.015,.123);
        crown.plate(P,0,.924,.686,[[-.23,.167],[.23,.167],[.188,-.082],[0,-.176],[-.188,-.082]],.139,.013);
        for(const s of pair){
          crown.plate(B,.693*s,.614,-.039,[[-.31,-.024],[.363,-.15],[.813,.743],[.457,.657]],.189,.019,0,H);
          crown.plate(B,.698*s,.521,-.049,[[-.13,.063],[.311,-.116],[.764,.257],[.451,.196]],.187,.017,0,H);
          crown.plate(TN,.797*s,.609,-.049,[[-.123,.074],[.293,.048],[.651,.615],[.48,.577]],.054,.009,0,H);
        }
      }else if(brute){
        for(const s of pair){
          crown.plate(P,0,1.054,.031,mirror([[.19,-.045],[.682,-.045],[.432,.207],[.19,.207]],s),.963,.026);
          crown.studs(P,.315*s,1.259,.046,1,3,'up',.283,.077);
        }
        top(crown,B,0,1.18,.041,.347,.209,.971,1,3,.284,.087);
        crown.box(P,0,.926,.672,.561,.187,.183,.021);
        for(const s of pair)crown.box(P,.464*s,.926,.672,.332,.187,.183,.019);
      }else if(ninja){
        crown.plate(B,0,1.102,0,[[-.667,-.109],[.698,-.115],[.892,.378],[-.364,.215]],.183,.016,0,H);
        crown.box(TN,0,.898,.728,.192,.192,.145,.014,0,0,PI/4);
        for(const s of pair){
          crown.plate(B,s*.736,.705,-.034,[[-.303,-.077],[1.236,.455],[1.327,.676],[-.212,.18]],.128,.013,0,H);
          crown.plate(TN,s*.793,.674,-.067,[[-.223,-.107],[1.03,.357],[.799,.358],[-.182,.033]],.065,.009,0,H);
        }
      }else{
        crown.box(A,0,.93,.624,1.533,.154,.312,.025);
        crown.box(B,0,.995,.661,1.578,.138,.295,.02);
        crown.box(K,0,1.099,.611,.614,.293,.234,.028);
        for(const s of pair)crown.box(E,s*.115,1.107,.725,.167,.122,.072,.012,0,0,0,.95);
      }
      crown.commit();
    }
    for(const s of pair){
      const upper=group(body,s*1.38,1.45,0),lower=group(upper,0,-.93,0),fist=group(lower,0,-.96,0);
      arms.push({upper,lower,fist});
      const arm=put(upper);
      arm.box(K,0,-.381,0,.6,.95,.67,.058);
      arm.box(M,0,-.592,0,.665,.297,.717,.027);
      front(arm,brute?K:P,0,-.489,.347,.598,.312,.105,2,.281,.09);
      port(arm,hero?D:brute?K:P,s,.309,-.491,-.083,.148,.311,.433,1,.262,.084);
      arm.box(pin,.371*s,-.396,.225,.088,.374,.094,.014);
      arm.box(K,-.312*s,-.446,.013,.154,.366,.459,.022);
      arm.box(K,0,-.759,0,.465,.295,.494,.021);
      arm.disc(M,0,-.93,0,.278,.692,0,s*H,14,.018,0,true);
      arm.disc(K,s*.357,-.93,0,.188,.048,0,s*H,12,.013);
      arm.disc(pin,s*.39,-.93,0,.13,.052,0,s*H,12,.018);
      // Layered socket remains bolted to the frame behind the two shell sections.
      arm.disc(M,.021*s,0,0,.39,.709,0,s*H,12,.036,0,true);
      arm.disc(K,.385*s,0,0,.322,.14,0,s*H,12,.019);
      arm.disc(shell?M:D,.491*s,0,0,.25,.15,0,s*H,12,.029);
      arm.disc(K,.607*s,0,0,.169,.079,0,s*H,10,.012);
      arm.disc(E,.647*s,0,0,.102,.041,0,s*H,10,.007,.84);
      arm.box(M,.062*s,-.156,.407,.823,.208,.115,.021);
      arm.box(pin,.11*s,-.062,.422,.644,.069,.072,.009);
      arm.commit();
      const shoulder=put(upper,s<0?.612:.804);
      if(fresh){
        if(ronin){
          shoulder.box(K,.1*s,.24,-.02,1.0,.5,1.0,.05);for(let j=0;j<5;j++){shoulder.plate(j%2?D:P,(.16+j*.09)*s,.62-j*.21,0,mirror([[-.42,.11],[.42,.14],[.5,-.1],[-.38,-.12]],s),1.24+j*.02,.018);shoulder.box(TN,(.2+j*.09)*s,.52-j*.21,.64,.8,.035,.03,.006)}
          top(shoulder,P,.1*s,.76,0,.8,.14,.98,3,3,.27,.09);shoulder.disc(TN,.3*s,.34,.68,.15,.06,0,0,8,.014);
        }else if(ape){
          shoulder.box(K,.16*s,.3,-.02,1.24,.7,1.24,.16);shoulder.box(P,.2*s,.42,0,1.34,.6,1.3,.18);top(shoulder,B,.18*s,.82,0,1.2,.2,1.18,4,4,.29,.095);for(let j=-1;j<=1;j++)shoulder.plate(S,.7*s,.3,j*.4,mirror([[-.1,.3],[.2,.2],[.28,-.24],[-.06,-.3]],s),.34,.03);shoulder.disc(E,.2*s,.36,.7,.16,.07,0,0,6,.014,1.1);
        }else if(pharaoh){
          shoulder.box(K,.1*s,.26,-.02,1.0,.54,1.06,.05);for(let j=0;j<4;j++)shoulder.plate(j%2?P:TN,(.1+j*.1)*s,.66-j*.17,0,mirror([[-.46,.09],[.3+j*.06,.12],[.56+j*.06,-.1],[-.42,-.1]],s),1.22-j*.05,.018);
          shoulder.studs(TN,.02*s,.78,0,2,3,'up',.3,.09);for(let j=0;j<4;j++)shoulder.plate(j%2?0x2f6be8:0x38f0e0,(.5+.14*j)*s,.84-.02*j*j,-.2,mirror([[-.07,-.1],[.07,-.1],[.14,.62-.06*j],[0,.74-.06*j]],s),.1,.012);shoulder.disc(E,.24*s,.3,.64,.16,.07,0,0,10,.014,1.2);
        }else if(yeti){
          shoulder.box(K,.14*s,.28,-.02,1.14,.66,1.2,.14);for(let j=0;j<4;j++)for(let m=-1;m<=1;m++)shoulder.plate((j+m)%2?P:A,(.18+j*.14)*s,.66-j*.18,m*.4,mirror([[-.22,.14],[.2,.18],[.36,-.24],[-.14,-.12]],s),.4,.025);top(shoulder,B,.1*s,.82,0,.94,.16,1.1,3,4,.28,.09);
          for(let j=0;j<3;j++)shoulder.plate(E,(.1+j*.3)*s,.84,.1-j*.16,mirror([[-.11,0],[.11,0],[.08,.66-.1*j]],s),.18,.02,0,0,0,.7);
        }else if(scorp){
          shoulder.box(K,.12*s,.26,-.02,1.04,.56,1.1,.06);for(let j=0;j<4;j++)shoulder.plate(j%2?B:P,(.1+.16*j)*s,.62-.13*j,0,mirror([[-.34,.1],[.1,.2],[.44,-.1],[-.3,-.1]],s),1.2-.1*j,.022);
          for(let j=-1;j<=1;j++){shoulder.plate(TN,.5*s,.62,j*.4,mirror([[-.12,0],[.14,-.04],[.5,.56]],s),.13,.016);shoulder.disc(E,.2*s,.32,.62+.02*j,.07,.06,0,0,8,.01,1.3)}top(shoulder,B,-.02*s,.78,0,.6,.12,.94,2,3,.27,.085);
        }else if(jest){
          shoulder.box(K,.12*s,.28,-.02,1.06,.6,1.1,.08);for(let j=0;j<6;j++){const a=j*PI/5;shoulder.plate(j%2?D:P,(.12+.56*Math.cos(a))*s,.52,.0+.6*Math.sin(a)-.28,[[-.2,.16],[.2,.16],[0,-.34]],.16,.02,0,s*(H-a));}
          top(shoulder,s<0?D:P,.1*s,.72,0,1.06,.22,1.08,4,4,.27,.09);for(let j=-1;j<=1;j++)shoulder.disc(E,.62*s,.16,j*.42,.1,.2,-H,0,10,.05,.9);
        }else if(slot){
          shoulder.box(K,.14*s,.32,-.02,1.16,.68,1.22,.05);shoulder.box(P,.14*s,.34,.02,1.22,.5,1.12,.05);top(shoulder,B,.13*s,.66,.0,1.2,.18,1.16,4,4,.29,.095);shoulder.box(TN,.14*s,.54,.02,1.28,.08,1.22,.014);
          // Stacked poker chips ride on the outside.
          for(let j=0;j<4;j++){shoulder.disc(j%2?A:0xd81e33,.72*s,.2+j*.13,.02,.34,.12,-H,0,14,.02);}
          shoulder.disc(TN,.14*s,.32,.64,.24,.08,0,0,14,.02);shoulder.disc(E,.14*s,.32,.7,.13,.06,0,0,12,.014,1.1);
        }else if(gator){
          shoulder.box(K,.14*s,.3,-.02,1.1,.62,1.2,.06);for(let j=0;j<3;j++){top(shoulder,j%2?B:P,(.02+j*.17)*s,.62-j*.12,0,.72,.2,1.24-j*.12,2,4,.29,.09)}
          for(let j=-1;j<=1;j++){shoulder.plate(A,.16*s,.7,j*.38,[[-.16,0],[.16,0],[-.04,.5]],.2,.018,0,H);port(shoulder,P,s,.72,.16,j*.4,.2,.36,.34,1,.3,.095)}
          front(shoulder,P,.1*s,.24,.62,.84,.34,.18,3,.27,.09);
        }else if(siren){
          shoulder.box(K,.12*s,.3,-.02,1.1,.64,1.18,.05);shoulder.plate(P,0,.34,0,mirror([[-.44,-.2],[-.36,.34],[.5,.42],[.86,.1],[.8,-.24]],s),1.2,.04);top(shoulder,P,.06*s,.74,0,.84,.13,1.0,3,3,.27,.09);
          shoulder.box(D,.2*s,.2,.64,1.0,.24,.08,.02);shoulder.box(s<0?0x2f7dff:0xff2436,.46*s,.88,0,.32,.2,.7,.05,0,0,0,1.3);for(let j=-1;j<=1;j++)port(shoulder,D,s,.78,.14,j*.36,.12,.3,.3,1,.3,.085);
        }else{
          shoulder.box(K,.1*s,.26,-.02,1.02,.56,1.1,.05);for(let j=0;j<3;j++)shoulder.plate(j%2?B:P,0,.5-j*.2,-.02,mirror([[-.44+j*.05,.1],[.4+j*.14,.16],[.84+j*.1,-.2],[.5+j*.1,-.14],[-.38+j*.05,-.12]],s),1.2-j*.08,.022);
          for(let j=0;j<3;j++)shoulder.plate(TN,(.08+j*.28)*s,.6,-.1+j*.06,mirror([[-.08,0],[.08,0],[.3,.56-.1*j],[.08,.28]],s),.16,.016);
          shoulder.studs(P,.1*s,.5,.6,2,1,'front',.28,.085);shoulder.disc(TN,.3*s,.18,.64,.2,.08,0,0,10,.03);shoulder.disc(E,.3*s,.18,.69,.09,.05,0,0,8,.01,1.2);
        }
      }else if(hero){
        // White wing: a rising row of wedges under short staggered white quads.
        shoulder.plate(K,0,.157,-.074,mirror([[-.471,.101],[.559,.565],[.839,.562],[.62,-.089],[-.455,-.159]],s),1.035,.031);
        for(let j=0;j<3;j++){
          const a=-.487+j*.352,b=a+.331,u=.276+j*.145;
          shoulder.plate(TN,0,0,-.067,mirror([[a,.039],[b,.039],[b,u+.143],[a,u]],s),1.091,.024);
        }
        shoulder.plate(TN,0,0,.523,mirror([[-.481,.038],[.142,.036],[.142,.523],[-.481,.268]],s),.229,.021);
        shoulder.studs(TN,-.147*s,.166,.639,2,1,'front',.263,.086);
        shoulder.plate(TN,0,0,.523,mirror([[.162,.038],[.547,.062],[.764,.806],[.162,.531]],s),.233,.026);
        shoulder.studs(TN,.422*s,.196,.639,1,1,'front',.26,.088);
        shoulder.plate(P,0,.177,.644,mirror([[-.38,.092],[.58,.506],[.488,.256],[-.258,-.034]],s),.084,.012);
        shoulder.plate(TN,0,.38,-.035,mirror([[.492,-.246],[.713,-.196],[.914,.327],[.588,.332]],s),1.219,.023);
        for(const j of pair){
          top(shoulder,TN,.754*s,.729,.293*j,.376,.177,.563,1,2,.272,.089);
          port(shoulder,TN,s,.797,.451,.294*j,.181,.345,.56,2,.269,.086);
        }
      }else if(brute){
        // Radial boiler armor keeps the vent frame clear of the independently tiled outer lip.
        shoulder.box(N,.133*s,.255,-.05,1.211,.619,1.302,.053);
        shoulder.plate(P,0,.387,-.017,mirror([[-.579,-.295],[-.567,.023],[-.338,.286],[-.276,.286],[-.276,-.295]],s),1.377,.026);
        shoulder.studs(P,-.413*s,.207,.672,1,1,'front',.299,.088);
        top(shoulder,P,.055*s,.568,.266,.663,.231,.613,2,2,.308,.102);
        top(shoulder,P,.055*s,.568,-.37,.663,.231,.614,2,2,.316,.098);

        shoulder.box(P,.062*s,.235,.436,.67,.418,.449,.033);
        for(let j=0;j<3;j++){
          const d=j*.448-.45;
          shoulder.plate(P,0,.382,d,mirror([[.408,-.086],[.831,-.094],[.791,.033],[.415,.289]],s),.428,.027);
          port(shoulder,P,s,.631,.141,d,.493,.281,.431,1,.286,.107);
        }
        shoulder.box(D,.281*s,-.081,-.033,1.101,.144,1.311,.019);
        shoulder.box(P,.113*s,-.132,.592,.75,.21,.272,.017);
        shoulder.studs(P,.113*s,-.132,.731,2,1,'front',.39,.082);
        shoulder.box(A,.141*s,.301,.707,.662,.605,.129,.023);
        shoulder.box(K,.141*s,.301,.772,.548,.486,.087,.012);
        for(let j=-1;j<=1;j++)shoulder.box(M,.141*s,.310+j*.122,.833,.533,.063,.064,.009);
      }else if(ninja){
        for(const j of pair){
          shoulder.plate(j===1?B:P,0,.135,-.172+j*.223,mirror([[-.479,.157],[.995,.952],[.619,.117],[.041,-.169],[-.394,-.167]],s),.426,.026);
        }
        shoulder.plate(D,0,.157,-.179,mirror([[-.463,.134],[.94,.925],[.619,.097],[.041,-.19],[-.39,-.183]],s),.055,.012);
        for(let j=0;j<2;j++){
          const x=.611+.067*j;
          port(shoulder,j===1?B:P,s,x,.358+j*.214,-.167,.207,.204,.717,2,.287,.087);
        }
        shoulder.plate(TN,0,.206,.316,mirror([[-.357,.106],[.883,.802],[.719,.437],[.115,-.014]],s),.139,.019);
        shoulder.plate(P,0,.183,.476,mirror([[-.481,.065],[.744,.599],[.521,.051],[.125,-.184],[-.372,-.162]],s),.249,.025);
        shoulder.studs(P,.199*s,.303,.603,2,1,'front',.273,.091);
      }else{
        shoulder.box(K,.154*s,.417,-.005,1.135,.661,1.334,.054);
        shoulder.box(P,.112*s,.364,.029,1.278,.658,.978,.057);
        for(let j=-1;j<=1;j++){
          top(shoulder,j===0?P:B,.13*s,.69,.034+j*.355,1.169,.173,.336,4,1,.293,.092);
          port(shoulder,M,s,.822,.587,j*.382,.102,.186,.273,1,.24,.076);
          port(shoulder,M,s,.822,.183,j*.382,.102,.186,.273,1,.24,.076);
        }
        for(let j=-1;j<=1;j++){
          shoulder.box(P,(.102+j*.351)*s,.418,.612,.301,.513,.168,.027);
          shoulder.disc(S,(.102+j*.351)*s,.581,.714,.091,.063,0,0,8,.012);
          shoulder.box(N,.734*s,.384,j*.382,.217,.669,.33,.049);
          shoulder.box(M,.834*s,.411,j*.382,.099,.178,.23,.014);
        }
      }
      shoulder.commit();
      const trim=put(upper,s<0?.422:.255);
      trim.box(D,.042*s,.001,0,1.037,.633,1.156,.045);
      front(trim,trimColor,-.074*s,-.039,.505,.649,.286,.297,2,.302,.096);
      front(trim,trimColor,.441*s,-.039,.505,.341,.286,.297,1,.292,.096);
      trim.box(trimColor,.135*s,-.037,-.091,1.00,.284,.867,.02);
      if(!ninja)trim.studs(trimColor,.135*s,-.037,-.524,3,1,'back',.312,.095);
      trim.box(brute?P:TN,s*.102,-.198,.014,1.056,.099,1.235,.017);
      trim.box(trimColor,s*.149,-.306,.014,.999,.128,1.244,.018);
      trim.disc(hero?TN:P,.618*s,.018,0,.359,.167,0,s*H,14,.025);
      trim.disc(shell?S:TN,.704*s,.018,0,.269,.078,0,s*H,14,.017);
      trim.disc(K,.751*s,.018,0,.192,.056,0,s*H,14,.013);
      trim.disc(hero?M:brute?A:E,.781*s,.018,0,.113,.033,0,s*H,14,.007,hero||brute?0:1.083);
      trim.commit();

      const fore=put(lower);
      fore.box(K,0,-.235,0,.638,.566,.668,.056);
      fore.box(D,0,-.348,0,.69,.396,.65,.035);
      for(const side of pair){
        fore.disc(pin,.34*s,-.273,.201*side,.081,.443,-H,0,8,.009);
        fore.disc(K,.34*s,-.448,.201*side,.128,.181,-H,0,8,.012);
      }
      fore.box(M,0,-.53,0,.824,.129,.836,.02);
      fore.box(P,0,-.296,.332,.694,.392,.242,.022);
      fore.studs(P,0,-.293,.452,2,1,'front',.318,.108);
      fore.commit();
      const cuff=put(lower,s<0?.588:.845);
      cuff.box(P,s*.041,-.265,.002,.964,.386,.945,.044);
      cuff.box(TN,s*.024,-.426,.002,1.002,.156,.982,.018);
      port(cuff,hero?TN:B,s,.458,-.257,-.159,.233,.438,.601,2,.296,.097);
      port(cuff,hero?TN:P,s,.459,-.241,.314,.232,.472,.311,1,.296,.095);
      cuff.box(D,.112*s,-.008,-.398,.801,.128,.174,.013);
      cuff.box(K,.041*s,-.168,.477,.749,.234,.104,.022);
      cuff.box(E,.041*s,-.157,.533,.54,.072,.038,.012,0,0,0,.97);
      cuff.commit();

      const glove=put(fist);
      glove.box(K,0,.019,0,.965,.89,1.021,.073);
      glove.box(D,.024*s,.027,.303,1.025,.781,.499,.047);
      for(let j=-1;j<=1;j++)front(glove,M,j*.355,.096,.444,.337,.532,.308,1,.25,.092);
      glove.box(M,.453*s,.047,.008,.184,.712,.883,.024);
      glove.box(K,s*.454,.029,-.132,.218,.68,.714,.03);
      glove.box(K,0,.086,-.498,.776,.503,.118,.024);
      if(!ninja)glove.studs(P,0,.086,-.557,2,1,'back',.314,.114);
      for(let j=-1;j<2;j++){
        glove.box(D,s*.031,-.31,j*.342,1.034,.324,.318,.033);
        glove.box(hero?D:K,-.362*s,-.155,j*.338,.354,.489,.318,.04);
        glove.box(hero?TN:brute?M:j===0?D:K,.256*s,-.359,j*.355,.687,.33,.331,.038);
        glove.disc(P,.604*s,-.35,j*.355,.098,.069,0,s*H,12,.009);
      }
      glove.box(D,-.492*s,.139,.071,.273,.543,.497,.04,-.20,0,-s*.127);
      glove.box(P,-.486*s,.033,.327,.321,.401,.427,.046,.229,0,s*.112);
      glove.commit();

      const gauntlet=put(fist,s===-1?.455:.629);
      gauntlet.box(P,.507*s,.03,.016,.233,.73,1.097,.043);
      for(let j=-1;j<=1;j++){
        port(gauntlet,j===0?P:B,s,.562,.117,j*.352,.189,.513,.335,1,.33,.11);
      }
      gauntlet.box(TN,.62*s,-.168,.016,.087,.108,.994,.011);
      front(gauntlet,P,-.083*s,.103,.594,.612,.489,.145,2,.301,.098);
      front(gauntlet,P,.406*s,.103,.594,.318,.489,.145,1,.301,.098);
      top(gauntlet,D,.389*s,.376,.293,.316,.162,.428,1,1,.273,.084);
      for(let j=-1;j<=1;j++){
        const u=j*.354;
        gauntlet.box(hero?TN:brute?M:P,.191*s,-.388,u,.829,.356,.327,.054);
        gauntlet.box(hero?TN:brute?M:shell?K:D,.228*s,-.534,u,.599,.185,.33,.027);
        if(hero)gauntlet.disc(TN,.271*s,-.626,u,.095,.072,H,0,10,.013);
        else if(brute)gauntlet.box(K,.215*s,-.628,u,.08,.043,.32,.007);
        else gauntlet.box(shell?S:E,.232*s,-.608,u,.332,.078,.163,.013,0,0,0,shell?0:.31);
        gauntlet.disc(brute?M:shell?S:TN,.622*s,-.348,u,.11,.066,0,s*H,10,.013);
      }
      if(ninja){
        for(const j of pair)gauntlet.plate(TN,.547*s,-.01,j*.288,[[-.044,-.549],[.225,.846],[.349,.932],[.266,-.341]],.094,.011);
      }
      if(tank||brute)gauntlet.box(K,.142*s,-.442,.574,.875,.283,.211,.029);
      gauntlet.commit();
    }
    for(const s of pair){
      const upper=group(root,.65*s,2,0),lower=group(upper,0,-.8,0),foot=group(lower,0,-.8,0);
      legs.push({upper,lower,foot});
      const u=put(upper);
      u.box(K,0,-.338,0,.613,.772,.706,.046);
      u.box(M,0,-.334,0,.731,.444,.79,.031);
      for(const side of pair)u.disc(pin,.313*side,-.389,.33,.075,.515,-H,0,8,.01);
      u.commit();
      const thigh=put(upper,s<0?.565:.824);
      thigh.box(D,0,-.349,.318,.76,.456,.267,.027);
      port(thigh,trimColor,s,.381,-.342,-.036,.177,.37,.638,2,.304,.089);
      thigh.box(D,.385*s,-.574,.032,.131,.082,.499,.012);
      thigh.box(hero?TN:P,0,-.302,.463,.703,.297,.121,.023);
      thigh.studs(hero?TN:P,0,-.299,.52,2,1,'front',.301,.092);
      port(thigh,D,-s,.347,-.376,-.047,.117,.323,.486,2,.217,.078);
      thigh.commit();
      const knee=put(upper);
      knee.box(K,0,-.637,.032,.569,.286,.587,.034);
      knee.disc(K,0,-.8,0,.299,.807,0,s*H,14,.022,0,true);
      knee.disc(pin,s*.402,-.8,0,.221,.102,0,s*H,14,.018);
      knee.disc(M,s*.451,-.8,0,.127,.073,0,s*H,12,.012);
      knee.disc(M,-s*.425,-.8,0,.192,.109,0,-s*H,10,.014);
      knee.disc(pin,-s*.472,-.8,0,.087,.054,0,-s*H,8,.012);
      knee.commit();
      const l=put(lower);
      l.box(K,0,-.388,-.017,.527,.72,.606,.048);
      l.box(D,0,-.356,-.106,.659,.374,.641,.032);
      l.box(M,0,-.613,0,.705,.148,.714,.022);
      for(const side of pair){
        l.disc(pin,.24*side,-.399,.295,.075,.538,-H,0,8,.01);
        l.disc(M,.24*side,-.504,.295,.12,.198,-H,0,8,.014);
      }
      l.box(P,0,-.047,.241,.617,.368,.243,.038);
      l.studs(P,0,-.057,.36,2,1,'front',.31,.099);
      l.commit();
      const greave=put(lower,s<0?.28:.137);
      greave.box(P,0,-.163,.305,.838,.49,.454,.04);
      greave.box(TN,0,-.296,.526,.793,.113,.089,.016);
      greave.box(M,0,-.423,.498,.637,.118,.136,.02);
      greave.box(K,0,-.057,.394,.763,.378,.411,.048);
      for(const j of pair){
        greave.plate(P,0,.052,.606,mirror([[.009,.277],[.416,.277],[.344,-.112],[.009,-.26]],j),.144,.021);
        greave.studs(P,j*.193,.166,.674,1,1,'front',.31,.097);
      }
      greave.commit();
      const shin=put(lower,s<0?.952:.763);
      shin.box(P,.39*s,-.261,-.084,.20,.496,.841,.029);
      shin.box(D,.47*s,-.294,-.094,.137,.341,.851,.02);
      shin.plate(shell?K:D,s*.516,0,-.124,[[-.501,.013],[.379,.497],[.513,.321],[.235,-.338],[-.405,-.388]],.133,.014,0,H);
      for(let j=-1;j<=1;j++){
        port(shin,j===0?P:B,s,.555,-.263,-.096+j*.286,.123,.379,.268,1,.264,.085);
      }
      shin.plate(P,s*.582,0,-.122,[[-.494,.039],[.373,.478],[.48,.311],[.28,.011],[-.421,-.037]],.123,.014,0,H);
      shin.studs(P,.643*s,.197,-.316,1,1,s,.244,.094);
      shin.box(D,.013*s,-.464,-.015,.935,.154,.965,.025);
      shin.box(hero||brute?P:TN,.005*s,-.039,.662,.609,.26,.175,.023);
      if(hero){
        shin.box(D,0,-.29,.603,.261,.423,.234,.018);
        shin.box(E,0,-.29,.729,.095,.358,.041,.009,0,0,0,.52);
      }
      else if(brute)for(let j=-1;j<=1;j++)shin.box(K,.005*s,-.039+j*.071,.753,.437,.032,.042,.007);
      else shin.box(A,.005*s,-.039,.753,.314,.082,.042,.011);
      port(shin,P,-s,.371,-.252,-.069,.153,.342,.682,2,.321,.102);
      shin.commit();
      const f=put(foot);
      f.box(N,0,-.306,.098,1.033,.188,1.53,.046);
      for(let j=0;j<3;j++){
        f.box(M,0,-.213,-.39+.523*j,1.109,.133,.508,.018);
      }
      f.box(D,0,-.104,.133,1.078,.16,1.561,.024);
      f.box(P,0,.021,-.344,1.039,.324,.606,.029);
      f.box(P,0,.021,.184,1.039,.324,.412,.024);
      port(f,P,-s,.514,-.04,-.371,.098,.267,.556,2,.259,.078);
      port(f,D,-s,.523,-.034,.077,.115,.242,.309,1,.246,.08);
      port(f,trimColor,-s,.518,-.029,.573,.125,.241,.64,2,.285,.086);
      f.box(K,0,.173,-.118,.791,.18,.816,.028);
      f.box(K,0,-.013,.627,1.072,.304,.629,.051);
      f.studs(P,0,.135,.667,3,1,'up',.31,.103);
      f.box(TN,0,-.144,.898,1.026,.129,.126,.014);
      port(f,P,s,.505,.069,-.493,.146,.217,.359,1,.29,.082);
      top(f,D,.367*s,.157,-.354,.314,.187,.541,1,2,.25,.082);
      f.box(K,.515*s,-.048,.127,.152,.213,.883,.026);
      f.box(pin,.593*s,-.041,.118,.071,.084,.553,.01);
      f.commit();
      const toe=put(foot,s<0?.155:.297);
      top(toe,B,-.169*s,.165,.391,.686,.169,.455,2,1,.332,.104);
      top(toe,P,.364*s,.165,.393,.338,.169,.455,1,1,.322,.104);
      for(let j=-1;j<=1;j++){
        toe.plate(trimColor,j*.347,.104,.829,[[-.165,-.209],[.165,-.209],[.165,.083],[.13,.133],[-.13,.133],[-.165,.083]],.264,.017);
        toe.box(trimColor,j*.347,-.009,.926,.33,.234,.16,.016);
      }
      port(toe,P,s,.501,.008,.546,.153,.302,.643,2,.324,.091);
      if(tank||ninja)toe.box(D,0,-.002,1.006,.581,.108,.042,.008);
      if(tank||ninja)toe.box(E,0,-.002,1.026,.419,.051,.021,.005,0,0,0,.92);
      toe.commit();
    }
    if(boss){
      // Every slab attaches to the same articulated rig and enters the live
      // armor inventory. The giant is a new chassis silhouette, not a prop.
      for(let i=0;i<2;i++){
        const s=i===0?-1:1,arm=arms[i],leg=legs[i];
        const tower=put(arm.upper,.98);
        // Fortress shoulder towers, staggered plates, recessed warning strips.
        for(let j=0;j<3;j++){
          const y=.79+j*.155,x=(.29+j*.14)*s;
          top(tower,j===2?B:P,x,y,-.048,1.02-j*.19,.147,1.05-j*.21,3-j,3-j,.31,.084);
          port(tower,D,s,.82+j*.036,y-.047,-.02,.21,.15,.92-j*.15,3-j,.27,.074);
        }
        for(let j=-1;j<=1;j++){
          tower.box(K,.28*s+j*.30,.64,.712,.272,.295,.208,.022);
          tower.box(A,.28*s+j*.30,.656,.828,.187,.081,.046,.012,0,0,.42*s);
        }
        tower.plate(B,.86*s,.96,-.16,mirror([[-.20,-.16],[.30,-.17],[.47,.40],[.03,.31]],s),.49,.028);
        tower.commit();
        const knuckles=put(arm.fist,.86);
        // Blocky heavy gloves with separate brick knuckles and impact face.
        for(let j=-1;j<=1;j++){
          front(knuckles,j===0?B:P,j*.35,.05,.73,.329,.31,.27,1,.30,.102);
          knuckles.box(M,j*.35,-.141,.80,.311,.12,.20,.017);
          top(knuckles,D,j*.35,.29,.33,.33,.18,.53,1,2,.25,.084);
        }
        port(knuckles,K,s,.61,.011,.30,.19,.47,.76,2,.31,.103);
        knuckles.box(A,s*.71,.067,.59,.075,.17,.16,.013);
        knuckles.commit();
        const shin=put(leg.lower,.91);
        for(let j=0;j<3;j++){
          front(shin,j===1?D:P,(j-1)*.25,.016-j*.08,.76,.24,.36,.21,1,.22,.073);
          shin.box(B,(j-1)*.25,-.205-j*.08,.763,.22,.082,.18,.012);
        }
        shin.commit();
        const cage=put(body,.72+i*.035);
        // Recessed chest cage leaves the furnace core and glowing joints exposed.
        for(let j=0;j<3;j++){
          const x=(.57+.17*j)*s,y=.65+.19*j;
          front(cage,j===0?D:P,x,y,.99,.22,.31,.20,1,.20,.076);
          cage.box(A,x,y+.097,1.112,.142,.055,.032,.008);
        }
        cage.commit();
        const horn=put(head,.937);
        // Stepped angular brow and crown tusks; dark face with fiery red eyes.
        horn.plate(K,0,.79,.72,mirror([[.05,-.07],[.66,.025],[.65,.203],[.14,.16]],s),.16,.015);
        horn.plate(B,0,.8,.805,mirror([[.08,-.06],[.61,.04],[.61,.115],[.15,.10]],s),.06,.01);
        top(horn,P,.55*s,1.165,-.11,.34,.23,.68,1,2,.26,.088);
        horn.plate(D,0,1.19,-.11,mirror([[.43,-.11],[.72,-.09],[.84,.66],[.63,.39],[.49,.24]],s),.33,.029);
        horn.plate(B,0,1.22,.1,mirror([[.55,-.03],[.73,.05],[.81,.53],[.69,.38]],s),.12,.012);
        horn.commit();
      }
    }
    // Cut real seams in the largest panels in their local coordinates.
    // Split studded carriers only between columns, retaining the full stud pitch.
    const frameCut=c=>c.structural||c.studs||(!c.emission&&c.volume>.0018);
    const capacity=index===15?300:index===4?220:vet?170:150;
    function tilePanels(group,goal){
      const seams=[];
      for(const b of group)for(const c of b.cuts){
        if(!c.profile||c.emission||!frameCut(c))continue;
        const dims=[c.w,c.h,c.d];
        let axis=dims.indexOf(Math.max(...dims)),limit=Math.min(8,Math.floor(dims[axis]/.159));
        if(c.studs){
          if(c.grids.length!==1||c.profile.slice(1).some(Boolean))continue;
          const grid=c.grids[0];
          axis=typeof grid.loc==='number'?2:0;
          if(grid.n!==2||Math.abs(dims[axis]-2*grid.step)>.09||
             Math.abs(axis===2?grid.z-c.z:grid.x-c.x)>.001||grid.step<2.1*grid.r)continue;
          limit=2;
        }
        for(let k=2;k<=limit;k++)seams.push({c,axis,merit:dims[axis]/k*(.72+.28*Math.min(1,Math.cbrt(c.volume)/.4))});
      }
      for(const {c,axis} of seams.sort((a,b)=>b.merit-a.merit).slice(0,goal)){
        c.nTiles=(c.nTiles||1)+1;c.axis=axis;
      }
      for(const b of group){
        if(!b.cuts.some(c=>c.nTiles))continue;
        const out=new Batch();
        for(const c of b.cuts){
          if(!c.nTiles){
            out.cuts.push({...c,from:out.L.length});
            for(const [name,arr] of [['position',out.P],['normal',out.N],['color',out.C],['lamp',out.L],['ironEdge',out.edge],['mill',out.mill]]){
              const attr=b.geom.attributes[name],k=attr.itemSize;
              for(let i=c.from*k;i<c.end*k;i++)arr.push(attr.array[i]);
            }
            continue;
          }
          const [bevel,rx,ry,rz]=c.profile,dims=[c.w,c.h,c.d],n=c.nTiles;
          const axis=new T.Vector3().setComponent(c.axis,1).applyEuler(new T.Euler(rx,ry,rz));
          const step=dims[c.axis]/=n;
          for(let i=0;i<n;i++){
            const offset=i-(n-1)*.5;
            const center=new T.Vector3(c.x,c.y,c.z).addScaledVector(axis,step*offset);
            out.box(c.color,...center.toArray(),...dims,Math.min(.017,bevel),rx,ry,rz);
            out.cuts[out.cuts.length-1].structural=true;
            if(c.studs){
              const g=c.grids[0],pt=new T.Vector3(g.x,g.y,g.z).addScaledVector(axis,g.step*offset);
              out.studs(g.c,...pt.toArray(),1,g.m,g.loc,g.step,g.r);
            }
          }
        }
        cache[b.id]=b.geom=out.finish();b.cuts=b.geom.userData.cuts;
      }
    }
    if(!batches[0].geom.userData.inventory){
      const frame=batches.filter(b=>!b.health);
      const base=frame.reduce((n,b)=>n+Math.max(1,b.cuts.filter(frameCut).length),0);
      tilePanels(frame,Math.round(base*(capacity/100-1)));
      tilePanels(batches.filter(b=>b.health),capacity-100);
    }
    window.bakeRecesses(batches,T,index);
    // Work out the inventory once per design. Structural elements stay on the
    // surviving chassis. Exactly 150 keyed armor bricks can be shed in combat.
    function score(c){
      return (c.studs?.205:0)+Math.cbrt(c.volume)*(c.kind==='hub'?.66:1)*(c.emission?.29:1)
    }
    const shellBatches=batches.filter(b=>b.health);
    const candidates=[];
    for(const b of batches){
      b.seeds=[];
      if(b.health){
        const order=b.cuts.slice().sort((a,b)=>score(b)-score(a));
        b.seeds.push(order.shift());
        for(const c of order)candidates.push({b,c});
      }else{
        b.seeds=b.cuts.filter(frameCut);
        if(!b.seeds.length)b.seeds.push(b.cuts[0]);
      }
    }
    candidates.sort((a,b)=>score(b.c)-score(a.c));
    for(const {b,c} of candidates.slice(0,capacity-shellBatches.length))b.seeds.push(c);
    // Pins, printed trim, lamps and louvres stay with the brick that carries them.
    function separate(b){
      const saved=b.geom.userData.inventory;
      if(saved)return saved;
      const sets=b.seeds.map(c=>({c,cuts:[c]}));
      for(const c of b.cuts){
        if(b.seeds.includes(c))continue;
        let best=Infinity,group;
        for(const p of sets){
          const dist=c.center.distanceToSquared(p.c.center)+Math.abs(c.from-p.c.from)*.000009;
          if(dist<best){best=dist;group=p}
        }
        group.cuts.push(c);
      }
      const result=sets.map(({c,cuts})=>{
        const geom=new T.BufferGeometry();
        for(const name in b.geom.attributes){
          const attr=b.geom.attributes[name],n=attr.itemSize;
          const raw=new Float32Array(cuts.reduce((l,q)=>l+(q.end-q.from)*n,0));let off=0;
          for(const q of cuts){
            const slice=attr.array.subarray(q.from*n,q.end*n);
            raw.set(slice,off);off+=slice.length;
          }
          geom.setAttribute(name,new T.BufferAttribute(raw,n))
        }
        geom.computeBoundingSphere();
        return {geom,c,center:geom.boundingSphere.center.clone(),ranges:cuts.map(q=>[q.from,q.end])}
      });
      b.geom.userData.inventory=result;
      return result;
    }
    for(const b of batches){
      if(!b.health){
        const frame=b.frame=new T.Mesh(b.geom,material);b.parent.add(frame);
      }
      for(const ent of separate(b)){
        const desc={...ent,batch:b,parent:b.parent};
        if(b.health){
          // Peel off the outward-facing pieces before the supports under them.
          const mesh=desc.mesh=new T.Mesh(ent.geom,material);
          b.parent.add(mesh);
          desc.priority=b.health+.047*ent.center.length()+.035*ent.center.z-.058*Math.cbrt(ent.c.volume);
          parts.push(desc)
        }
        pieces.push(desc);
      }
    }
    parts.sort((a,b)=>a.priority-b.priority);
    for(let i=0;i<parts.length;i++){parts[i].rank=i+1;parts[i].at=(i+1)/capacity}
    // Retain fast per-joint draws outside the workshop. The same matrices and
    // geometries drive the close-up assembly view, the fighter and loose debris.
    function splitFrame(){
      for(const b of batches)if(b.frame)b.frame.visible=false;
      for(const q of pieces)if(!q.mesh){
        q.mesh=new T.Mesh(q.geom,material);q.parent.add(q.mesh)
      }
    }
    // Use one indexed draw per shell batch on the GPU. Detached pieces,
    // camera bounds, lamp tracking and workshop assembly still use the
    // individual meshes. Only update a batch's indices when its armor changes.
    let packed;
    function packArmor(enable){
      if(!packed){
        packed=[];
        for(const b of shellBatches){
          const list=parts.filter(p=>p.batch===b);
          if(list.length<2)continue;
          const g=new T.BufferGeometry(),n=b.geom.attributes.position.count;
          for(const [name,a] of Object.entries(b.geom.attributes))g.setAttribute(name,a);
          g.boundingSphere=b.geom.boundingSphere;
          const indices=n>65534?new Uint32Array(n):new Uint16Array(n);
          g.setIndex(new T.BufferAttribute(indices,1).setUsage(T.DynamicDrawUsage));
          const mesh=new T.Mesh(g,material);
          mesh.castShadow=mesh.receiveShadow=true;
          mesh.visible=false;b.parent.add(mesh);mesh.updateMatrixWorld(true);
          packed.push({mesh,list,indices,shown:[]});
        }
      }
      for(const {mesh,list,indices,shown} of packed){
        if(!enable){
          mesh.visible=false;
          for(let i=0;i<list.length;i++)list[i].mesh.visible=shown[i];
          continue;
        }
        let changed=false;
        for(let i=0;i<list.length;i++){
          const src=list[i].mesh;
          if(src.visible!==shown[i])changed=true;
          shown[i]=src.visible;src.visible=false;
        }
        if(changed){
          let k=0;
          for(let i=0;i<list.length;i++)if(shown[i]){
            for(const [start,end] of list[i].ranges)for(let j=start;j<end;j++)indices[k++]=j;
          }
          mesh.geometry.setDrawRange(0,k);
          mesh.geometry.index.needsUpdate=true;
        }
        mesh.visible=mesh.geometry.drawRange.count>0;
      }
    }
    // Older view code may still refer to the retired optional accessory rig.
    const faces=[], pupils=[], hatRotor=group(head,0,0,0);
    return {root,body,head,arms,legs,parts,pieces,batches,splitFrame,packArmor,looseMaterial:moldedPlastic,colors:[P,D,B,TN,A,K,S],material,faces,pupils,hatRotor};
  };
})(THREE);
