(function(T){
'use strict';
const V=T.Vector3,{abs,min,max,atan2,hypot,sin,cos,PI,exp,random}=Math,tau=2*PI;
const clamp=(v,a=0,b=1)=>max(a,min(b,v)),turn=d=>atan2(sin(d),cos(d)),lerp=(a,b,t)=>a+(b-a)*t;
const colors=roster.map(f=>f[1]),team=['#39ebff','#ff9035'];
const camVec=new V(),temp=new V(),aim=new V();
function floorPlate(obj,r,inside,color,y,opacity=1,map=null){
 const g=inside?new T.RingGeometry(inside,r,80):new T.RingGeometry(0,r,48,5);
 const m=new T.Mesh(g,new T.MeshBasicMaterial({color,map,transparent:true,opacity,depthWrite:false,toneMapped:false}));
 m.rotation.x=-PI/2;m.position.y=y;obj.add(m);return m;
}
// Contact is evaluated on the existing terrain-conforming marker. Both
// soles can lift and turn independently without adding another draw call.
function trackBoots(g){
 const boots=g.boots=Array.from({length:4},()=>new T.Vector4());
 g.stamp={};
 const mat=g.shade.material;
 mat.onBeforeCompile=s=>{
   s.uniforms.uBoot={value:boots};
   s.vertexShader='varying vec2 localXZ;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nlocalXZ=vec2(position.x,-position.y);');
   s.fragmentShader=`
     varying vec2 localXZ;
     uniform vec4 uBoot[4];
     float sole(vec4 frame,vec4 shape){
       vec2 d=localXZ-frame.xy;
       vec2 local=vec2(dot(d,vec2(frame.w,-frame.z)),dot(d,frame.zw));
       vec2 edge=max(abs(local)-shape.xy,vec2(0.));
       float f=clamp(1.-dot(edge,edge)*shape.z,0.,1.);
       return 1.-shape.w*f*f;
     }
   `+s.fragmentShader.replace('#include <map_fragment>',
      '#include <map_fragment>\ndiffuseColor.a=1.-(1.-diffuseColor.a)*sole(uBoot[0],uBoot[1])*sole(uBoot[2],uBoot[3]);');
 };
 mat.customProgramCacheKey=()=>'posed_boot_AO_4'
}
function updateBoots(g,model,b,deck){
 const inv=1/Math.max(.001,b.size);
 for(let j=0;j<2;j++){
   const foot=window.bootPrint(model,j,deck,g.stamp);
   const edge=.365+Math.min(.36,.42*foot.lift);
   g.boots[2*j].set((foot.x-b.x)*inv,(foot.z-b.z)*inv,foot.ax,foot.az);
   g.boots[2*j+1].set(.93*foot.width*inv,.92*foot.length*inv,1/(edge*edge),.73*foot.power);
 }
}
function conform(g,x,z,r,deck){
 g.position.set(x,0,z);g.scale.setScalar(r);
 for(const surface of g.children){
   const pos=surface.geometry.attributes.position;
   const scale=max(.0001,r*surface.scale.x);
   for(let k=0;k<pos.count;k++){
     pos.setZ(k,deck.height(x+scale*pos.getX(k),z-scale*pos.getY(k))/scale);
   }
   pos.needsUpdate=true;surface.frustumCulled=false;
 }
}
// Render only the 3D scene to a linear target. The touch controls, names and
// impact lettering stay on their own sharp layer above the optical effects.
const enableCast=o=>o.layers.enable(6);
class Optics{
 constructor(r){
   const hdr=r.capabilities.isWebGL2&&r.extensions.has('EXT_color_buffer_float');
   const rt=(depth=false)=>new T.WebGLRenderTarget(1,1,{
     depthBuffer:depth,stencilBuffer:false,type:hdr?T.HalfFloatType:T.UnsignedByteType,
     minFilter:T.LinearFilter,magFilter:T.LinearFilter,generateMipmaps:false
   });
   const source=this.source=rt(true);if(hdr){source.depthTexture=new T.DepthTexture(1,1);source.depthTexture.type=T.UnsignedIntType}this.view0=new T.Matrix4();this.view1=new T.Matrix4();
   const bright=this.bright=rt(),soft=this.soft=rt(),glow=this.glow=rt(),wideA=this.wideA=rt(),wideB=this.wideB=rt();
   // The extra linear targets only grow during the overlap of two live worlds.
   this.incoming=rt(true);
   const px=this.px=new T.Vector2(),axis=this.axis=new T.Vector2();
   const vertexShader='varying vec2 st; void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}';
   const pass=(uniforms,body,toneMapped=false)=>new T.ShaderMaterial({
      uniforms,vertexShader,fragmentShader:'varying vec2 st;\n'+body,
      depthWrite:false,depthTest:false,blending:T.NoBlending,toneMapped,defines:window.realDefs()
   });
   this.passes={
     threshold:pass({source:{value:source.texture},px:{value:px},level:{value:hdr?1.02:.76}},`
       uniform sampler2D source;
       uniform vec2 px;
       uniform float level;
       vec3 extract(vec2 p){
         vec3 rgb=max(texture2D(source,p).rgb,vec3(0.));
         float energy=max(max(rgb.r,rgb.g),rgb.b);
         float saturated=clamp((energy-min(min(rgb.r,rgb.g),rgb.b))*1.4,0.,1.);
         float lower=level-.29*saturated;
         float k=smoothstep(lower-.03,lower+.52,energy);
         return min(rgb,vec3(5.))*k*(.5+.5*saturated);
       }
       void main(){
         vec2 s=px*.87;
         vec3 color=extract(st+s)+extract(st-s)+extract(st+vec2(s.x,-s.y))+extract(st+vec2(-s.x,s.y));
         gl_FragColor=vec4(color*.25,1.);
       }`),
     soften:pass({source:{value:bright.texture},axis:{value:axis}},`
       uniform sampler2D source;
       uniform vec2 axis;
       void main(){
         vec3 k=.227027*texture2D(source,st).rgb;
         k+=.316216*(texture2D(source,st+axis*1.384615).rgb+texture2D(source,st-axis*1.384615).rgb);
         k+=.070270*(texture2D(source,st+axis*3.230769).rgb+texture2D(source,st-axis*3.230769).rgb);
         gl_FragColor=vec4(k,1.);
       }`),
     composite:pass({focus:{value:18},wet:{value:0},rain:{value:0},wt:{value:0},nf:{value:new T.Vector2(.12,270)},now:{value:new T.Matrix4()},eyeAt:{value:new T.Vector3()},asp:{value:1},depth:{value:null},inv:{value:new T.Matrix4()},was:{value:new T.Matrix4()},shutter:{value:0},base:{value:source.texture},halo:{value:glow.texture},veil:{value:wideB.texture},px:{value:px},gain:{value:hdr?.235:.27}},`
       uniform sampler2D base,halo,veil,depth;uniform mat4 inv,was,now;uniform float shutter,wet,rain,wt,asp,focus;uniform vec2 nf;uniform vec3 eyeAt;
       float dh(vec2 p){p=fract(p*vec2(.1031,.1030)+.17);p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
       float dnn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(dh(i),dh(i+vec2(1.,0.)),f.x),mix(dh(i+vec2(0.,1.)),dh(i+vec2(1.,1.)),f.x),f.y);}
       float lin(float d){return nf.x*nf.y/(nf.y-d*(nf.y-nf.x));}
       uniform vec2 px;
       uniform float gain;
       void main(){
         // Preserve lettering and thin studs. Only blend subpixel edges on
         // steep contrast transitions, where an offscreen target has no MSAA.
         vec4 center=texture2D(base,st);
         vec2 d=px*.56;
         vec4 p=texture2D(base,st+d),q=texture2D(base,st-d);
         vec4 s=texture2D(base,st+vec2(d.x,-d.y)),t=texture2D(base,st+vec2(-d.x,d.y));
         vec3 delta=max(max(p.rgb,q.rgb),max(s.rgb,t.rgb))-min(min(p.rgb,q.rgb),min(s.rgb,t.rgb));
         float edge=smoothstep(.055,.57,max(max(delta.x,delta.y),delta.z));
         vec4 image=mix(center,(p+q+s+t)*.25,.55*edge);
         // 4 screen-space reflections: wet ground and water mirror what is really on screen
         if(wet>0.){float z0=texture2D(depth,st).r;if(z0<.9999){vec4 w4=inv*vec4(vec3(st,z0)*2.-1.,1.);vec3 P=w4.xyz/w4.w;vec4 wx=inv*vec4(vec3(st+vec2(px.x*1.5,0.),texture2D(depth,st+vec2(px.x*1.5,0.)).r)*2.-1.,1.),wy=inv*vec4(vec3(st+vec2(0.,px.y*1.5),texture2D(depth,st+vec2(0.,px.y*1.5)).r)*2.-1.,1.);
          vec3 Nn=normalize(cross(wx.xyz/wx.w-P,wy.xyz/wy.w-P));if(Nn.y<0.)Nn=-Nn;float flatW=smoothstep(.90,.985,Nn.y)*(1.-smoothstep(1.2,2.2,P.y));
          float sea=smoothstep(13.2,14.2,length(P.xz)),pool=mix(smoothstep(.46,.66,dnn(P.xz*.42)*.65+dnn(P.xz*1.3)*.35),1.,sea);
          if(flatW*pool>.02){vec3 V=normalize(P-eyeAt),Nw=normalize(vec3((dnn(P.xz*2.6+wt*.9)-.5)*mix(.05,.16,sea),1.,(dnn(P.xz*2.6-wt*.8+9.)-.5)*mix(.05,.16,sea))),R=reflect(V,Nw);float F=.10+.80*pow(1.-clamp(dot(-V,Nw),0.,1.),3.);
           float t=.25,step_=.34;vec3 hit=vec3(0.);float got=0.;
           for(int k=0;k<14;k++){vec3 q=P+R*t;vec4 c4=now*vec4(q,1.);if(c4.w<=0.)break;vec3 s=c4.xyz/c4.w*.5+.5;if(s.x<0.||s.x>1.||s.y<0.||s.y>1.)break;float gap=lin(s.z)-lin(texture2D(depth,s.xy).r);if(gap>.02&&gap<step_*1.6+.25){vec2 e=smoothstep(vec2(0.),vec2(.10),s.xy)*(1.-smoothstep(vec2(.90),vec2(1.),s.xy));got=e.x*e.y;hit=min(texture2D(base,s.xy).rgb,vec3(3.));break;}step_*=1.24;t+=step_;}
           float amt=wet*flatW*pool*F;image.rgb*=1.-.28*wet*flatW*pool*(1.-sea);image.rgb=mix(image.rgb,hit,clamp(amt*got,0.,.85));}}}
         // rain itself: thin streaks, two depths
         if(rain>0.){for(int k=0;k<2;k++){float f=float(k);vec2 g=(st+vec2(st.y*.10,0.))*vec2(asp*(46.+34.*f),2.1+f);g.y+=wt*(5.2+f*1.7)+dh(vec2(floor(g.x),f))*9.;float h=dh(floor(g)+f*5.);image.rgb+=vec3(.42,.52,.60)*step(.72,h)*smoothstep(.10,.0,abs(fract(g.x)-.5))*smoothstep(0.,.25,fract(g.y))*smoothstep(.55,.25,fract(g.y))*.16*rain;}}
         // 13 a real shutter: every pixel smears along the path it took since the last frame
         if(shutter>0.){vec4 wp=inv*vec4(vec3(st,texture2D(depth,st).r)*2.-1.,1.);vec4 pv=was*vec4(wp.xyz/wp.w,1.);vec2 v=(st-(pv.xy/pv.w*.5+.5))*shutter;float l=length(v);
          if(pv.w>0.&&l<.35){v*=min(1.,.015/max(l,1e-5));float go=smoothstep(1.2,3.5,length(v/px))*mix(.10,1.,smoothstep(2.6,6.5,abs(lin(texture2D(depth,st).r)-focus)));if(go>0.){vec3 m=image.rgb;for(int k=1;k<6;k++){float f=(float(k)-3.)/5.;m+=max(vec3(0.),texture2D(base,clamp(st+v*f,px,1.-px)).rgb);}image.rgb=mix(image.rgb,m/6.,go);}}}
         vec3 aura=RL(12)*.8*(texture2D(halo,st).rgb*gain+texture2D(veil,st).rgb*gain*.42);
         // This is the sole display transform. Materials, reflections and
         // glow are blended in linear light before the filmic highlight rolloff.
         float cover=clamp(image.a+max(max(aura.r,aura.g),aura.b),0.,1.);
         gl_FragColor=vec4(max(image.rgb+aura,vec3(0.))/max(.0001,cover),cover);
         // ACES, holding hue: plain per-channel ACES bleaches neon toward white.
         {vec3 c=gl_FragColor.rgb;float pk=max(c.r,max(c.g,c.b));
          vec3 film=toneMapping(c),held=c/max(pk,.0001)*max(0.,toneMapping(vec3(pk)).g);
          gl_FragColor.rgb=RL(14)>.5?mix(film,held,.42):clamp(c,0.,1.);}
         #include <colorspace_fragment>
         // The lobby is transparent. Premultiply only after the nonlinear fit.
         gl_FragColor.rgb*=cover;
       }`,true)
   };
   const through=this.passes.through=pass({
     nextWorld:{value:this.incoming.texture},progress:{value:0},wave:{value:new T.Vector4()},
     eye:{value:new V()},toWorld:{value:new T.Matrix4()}
   },`
     uniform sampler2D nextWorld;
     uniform mat4 toWorld;
     uniform vec3 eye;
     uniform vec4 wave;
     uniform float progress;
     void main(){
       vec4 q=toWorld*vec4(st*2.-1.,.5,1.);
       vec3 ray=normalize(q.xyz/q.w-eye);
       // Use the same slam origin, radius and crest as the moving deck.
       vec2 xz=eye.xz+ray.xz*(max(0.,eye.y-wave.w)/max(.0001,-ray.y));
       float ground=(1.-smoothstep(11.,15.,length(xz)))*smoothstep(.03,.13,-ray.y);
       float d=length(xz-wave.xy);
       float local=smoothstep(-5.,5.,wave.z-d);
       float farWeight=smoothstep(.02,.98,progress+.13*(.5-st.y)+.06*(st.x-.5));
       float reveal=mix(farWeight,local,ground);
       float halo=16.*reveal*reveal*(1.-reveal)*(1.-reveal);
       vec3 rgb=texture2D(nextWorld,st).rgb+vec3(.075,.172,.21)*halo*ground;
       gl_FragColor=vec4(rgb,reveal);
     }`);
   through.transparent=true;through.blending=T.NormalBlending;
   this.outgoing=rt(true);
   this.flowTex=new T.DataTexture(new Uint8Array(4),1,1);
   this.flowTex.minFilter=this.flowTex.magFilter=T.LinearFilter;
   this.flowTex.generateMipmaps=false;
   this.passes.melt=pass({...window.vortexUniforms(),
     prevWorld:{value:this.outgoing.texture},nextWorld:{value:this.incoming.texture},
     fluid:{value:this.flowTex},cageSize:{value:new T.Vector2()},
   },`
     ${window.vortexPass}`);
   this.scene=new T.Scene();this.camera=new T.OrthographicCamera(-1,1,1,-1,0,1);
   this.quad=new T.Mesh(new T.PlaneGeometry(2,2),this.passes.composite);
   this.quad.frustumCulled=false;this.scene.add(this.quad)
 }
 render(r,scene,camera,other,flow,actors){
   const w=r.domElement.width,h=r.domElement.height,x=max(1,Math.ceil(w/4)),y=max(1,Math.ceil(h/4));
   this.source.setSize(w,h);this.px.set(1/w,1/h);
   this.bright.setSize(x,y);this.soft.setSize(x,y);this.glow.setSize(x,y);
   const {threshold,soften,composite}=this.passes,prior=r.getRenderTarget(),source0=this.source,w0=w,h0=h;
   const draw=(mat,target)=>{
     this.quad.material=mat;r.setRenderTarget(target);r.render(this.scene,this.camera)
   };
   try{
     if(other&&flow&&!flow.liquid){
       const u=this.passes.through.uniforms;
       u.toWorld.value.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse);
       u.eye.value.copy(camera.position);
       u.wave.value.set(flow.hitX,flow.hitZ,flow.radius,1.0);
       u.progress.value=flow.mix;
       this.incoming.setSize(w,h);
       // Both cameras see the very same joint matrices, lights and debris at
       // the same simulation tick. Blend in linear light before bloom/ACES.
       other.scene.add(actors);
       try{r.setRenderTarget(this.source);r.render(other.scene,camera)}
       finally{scene.add(actors)}
       r.setRenderTarget(this.incoming);r.render(scene,camera);
       const clear=r.autoClear;
       try{r.autoClear=false;draw(this.passes.through,this.source)}
       finally{r.autoClear=clear}
     }else if(other&&flow){
       const {liquid}=flow,pass=this.passes.melt;
       const tx=this.flowTex;
       tx.image.data=liquid.texels;tx.image.width=liquid.w;tx.image.height=2*liquid.h;
       tx.needsUpdate=true;pass.uniforms.cageSize.value.set(1/liquid.w,1/liquid.h);
       window.vortexFrame(pass.uniforms,flow,camera,w,h);
       const k=min(1,Math.sqrt(900000/(w*h)));
       this.outgoing.setSize(Math.ceil(k*w),Math.ceil(k*h));
       this.incoming.setSize(Math.ceil(k*w),Math.ceil(k*h));
       // Render the genuine two backgrounds without duplicate fighters.
       // Reuse the same pose, camera, lights, and time for the foreground.
       const bg=scene.background,clear=r.autoClear,mask=camera.layers.mask;
       const old=other.venue,newWorld=flow.venue;
       const shadows=r.shadowMap.autoUpdate,shadowPass=r.shadowMap.render;
       // Both decks must see the posed fighters, even when the foreground
       // color is held out of the liquid pass. Only enter the shadow draw
       // list. Leave the ordinary camera's draw list and the melt unchanged.
       actors.updateMatrixWorld(true);
       r.shadowMap.render=function(lights,world,eye){
         if(world!==other.scene&&world!==scene)return shadowPass.call(this,lights,world,eye);
         actors.visible=true;
         const home=actors.parent;
         try{
           if(world!==home)world.add(actors);
           return shadowPass.call(this,lights,world,eye)
         }finally{
           if(world!==home)home.add(actors);
           actors.visible=false
         }
       };
       try{
         actors.visible=false;
         // Each arena is photographed only while it is needed. Loose parts carry the picture after that.
         const L=flow.liquid;
         if(L.needs(0)){const eye=L.pose?L.pose(0,camera):camera;r.setRenderTarget(this.outgoing);r.render(other.scene,eye);L.capture(r,other.scene,eye,0)}
         if(L.needs(1)){const eye=L.pose(1,camera);r.setRenderTarget(this.incoming);r.render(scene,eye);L.capture(r,scene,eye,1)}
         window.vortexFrame(pass.uniforms,flow,camera,w,h);
         draw(pass,this.source);
         r.shadowMap.render=shadowPass;r.shadowMap.autoUpdate=false;
         actors.visible=true;
         actors.traverseVisible(enableCast);camera.layers.set(6);
         scene.background=null;r.autoClear=false;
         // A continuous key/fill change avoids a visible lighting cut.
         newWorld?.matchLights(old,flow.mix);
         r.render(scene,camera)
       }finally{
         newWorld?.matchLights(null,1);
         scene.background=bg;r.autoClear=clear;r.shadowMap.autoUpdate=shadows;r.shadowMap.render=shadowPass;
         actors.visible=true;camera.layers.mask=mask
       }
     }else{
       r.setRenderTarget(this.source);r.render(scene,camera)
     }
     draw(threshold,this.bright);
     const size=clamp(min(x,y)/165,.64,1.64);
     this.axis.set(size/x,0);soften.uniforms.source.value=this.bright.texture;draw(soften,this.soft);
     this.axis.set(0,size/y);soften.uniforms.source.value=this.soft.texture;draw(soften,this.glow);
     // Second octave: a broad halo sized to the screen, not to its pixel density.
     const u2=max(1,Math.ceil(x/4)),v2=max(1,Math.ceil(y/4));this.wideA.setSize(u2,v2);this.wideB.setSize(u2,v2);
     const reach=max(1,min(u2,v2)/38);
     this.axis.set(reach/u2,0);soften.uniforms.source.value=this.glow.texture;draw(soften,this.wideA);
     this.axis.set(0,reach/v2);soften.uniforms.source.value=this.wideA.texture;draw(soften,this.wideB);
     this.axis.set(2.1*reach/u2,0);soften.uniforms.source.value=this.wideB.texture;draw(soften,this.wideA);
     this.axis.set(0,2.1*reach/v2);soften.uniforms.source.value=this.wideA.texture;draw(soften,this.wideB);
     {const C=composite.uniforms,M=this.view1.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),ok=source0.depthTexture&&this.had&&!this.still&&(window.realLevel??14)>=13;
      C.depth.value=source0.depthTexture||null;{const Z=this.zone,hid=flow&&flow.liquid?.A&&flow.phase<.94,on=source0.depthTexture&&!this.calm&&!hid&&(window.realLevel??14)>=14;C.wet.value=on?({3:.95,8:1,10:.6,11:.55,7:.45}[Z]||0)*(this.rich?1:0):0;const w=on?({8:1,3:.5}[Z]||0):0;C.rain.value+=(w-C.rain.value)*(hid?1:.05);if(C.rain.value<.01)C.rain.value=0;C.wt.value=(C.wt.value+(this.dt||.016))%600;C.nf.value.set(camera.near,camera.far);C.focus.value=this.subject||18;C.now.value.copy(M);C.eyeAt.value.setFromMatrixPosition(camera.matrixWorld);C.asp.value=w0/h0}C.was.value.copy(this.view0);C.inv.value.copy(M).invert();C.shutter.value=ok?min(.9,.0092/max(.004,this.dt||.016)):0;this.view0.copy(M);this.had=true}
     draw(composite,prior);
   }finally{r.setRenderTarget(prior)}
 }
 dispose(){
   for(const rt of [this.source,this.bright,this.soft,this.glow,this.wideA,this.wideB,this.incoming,this.outgoing])rt.dispose();
   this.flowTex.dispose();
   for(const p of Object.values(this.passes))p.dispose();
   this.quad.geometry.dispose()
 }
}
class Stage{
 constructor(){
   const canvas=this.canvas=document.getElementById('world');
   this.ctx=document.getElementById('effects').getContext('2d');
   this.scene=new T.Scene();this.camera=new T.PerspectiveCamera(40,1,.12,270);
   this.bots=[];this.cache=[[],[]];this.shards=[];this.pops=[];this.rays=[];this.handTrails=[[],[]];
   this.freeRays=[];this.freeShards=[];this.debrisList=[];
   for(let i=0;i<224;i++)this.freeRays.push(this.newRay());
   this.bearing=0;this.pitch=.5;this.orbit=0;this.r=null;this.t=0;this.adv=0;this.zoom=1;
   const opt={alpha:true,powerPreference:'high-performance',antialias:true,stencil:false,failIfMajorPerformanceCaveat:true};
   try{
     const probe=document.createElement('canvas'),gl=probe.getContext('webgl2',opt)||probe.getContext('webgl',opt);
     const debug=gl?.getExtension('WEBGL_debug_renderer_info');
     const renderer=(debug&&gl.getParameter(debug.UNMASKED_RENDERER_WEBGL))||gl?.getParameter(gl.RENDERER)||'';
     if(gl&&!/lavapipe|softpipe|llvmpipe|SwiftShader|software|virtual GPU|virgl|zink|mesa offscreen|vmware|svga3d/i.test(renderer||'')){
       this.r=new T.WebGLRenderer({...opt,canvas:probe,context:gl});probe.id='world';canvas.replaceWith(probe);this.canvas=probe;
     }
   }catch(e){console.warn('Using software renderer.',e.message)}
   this.flow=this.previous=this.prepared=null;this.warmId=0;
   this.debrisBeat=this.impact=this.pulse=this.hitClock=0;this.hitSide=1;
   this.actors=this.scene;
   if(this.r){
     this.actors=new T.Group();this.scene.add(this.actors);
     const r=this.r;r.outputColorSpace=T.SRGBColorSpace;r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.0;
     r.setClearColor(0,0);
     this.post=new Optics(r);
     r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;
     const rig=this.studio=new T.Group();this.scene.add(rig);
     const lamp=(c,f,x,y,z)=>{const l=new T.DirectionalLight(c,f);l.position.set(x,y,z);rig.add(l);return l};
     rig.add(new T.HemisphereLight(0xe9efff,0xb792a2,1.36));
     const studioKey=lamp(0xfff4e0,2.7,-10,18,14);
     studioKey.castShadow=true;studioKey.shadow.mapSize.set(1024,1024);
     studioKey.shadow.radius=.115*44/22;
     Object.assign(studioKey.shadow.camera,{left:-11,right:11,bottom:-11,top:11,near:1,far:45});
     studioKey.shadow.camera.updateProjectionMatrix();studioKey.shadow.normalBias=.013;studioKey.shadow.bias=-.00021;
     lamp(0xeaf8ff,1.14,4,4,6);lamp(0xff9352,2.5,-7,4,-5);lamp(0x65caff,2.72,7,5,-3);
     const map=new T.CanvasTexture(spread('#000000'));
     this.markers=team.map(col=>{
        const g=new T.Group();this.actors.add(g);
        g.shade=floorPlate(g,3.9,0,0,.034,.99,map);trackBoots(g);floorPlate(g,1.62,1.535,col,.056,.98);
        floorPlate(g,1.54,1.33,col,.048,.24);floorPlate(g,1.65,1.625,0xffffff,.052,.7);return g;
     });
     this.pads=team.map(()=>{
       const g=new T.Group();this.actors.add(g);
       floorPlate(g,1,.93,0xffaa11,.065);floorPlate(g,.85,.81,0xfff9bb,.067);g.glow=floorPlate(g,.94,0,0xff4200,.05,.32);return g
     });
   }else{
     window.lowGeometry=true;this.soft=new SoftStage(canvas);this.cover=document.createElement('canvas');
   }
   this.shake=0;this.distance=0;this.menu=true;this.zone=-1;this.steady=false;this.quality=1;
   this.resize();
 }
 fallBack(){
   this.cancelFlow();
   const next=document.createElement('canvas');next.id='world';
   this.canvas.replaceWith(next);this.canvas=next;this.venue?.dispose();this.venue=null;
   this.post?.dispose();this.post=null;this.r.dispose();this.r=null;this.soft=new SoftStage(next);this.cover=document.createElement('canvas');
   this.quality=.9;this.resize();
 }
 resize(){
   const root=document.getElementById('game');
   const w=Math.max(1,root?.clientWidth||innerWidth),h=Math.max(1,root?.clientHeight||innerHeight);
   const layoutChanged=this.width!==w||this.height!==h;
   this.width=w;this.height=h;
   const ratio=min(devicePixelRatio||1,2.3,Math.sqrt(3000000/(w*h)));
   const scale=min(ratio,Math.sqrt((this.r?2240000:780000)/(w*h)))*this.quality;
   this.camera.aspect=w/h;
   if(this.r)this.r.setSize(Math.round(w*scale),Math.round(h*scale),false);
   else{
     this.soft.resize(Math.round(w*scale),Math.round(h*scale));
     if(this.cover.width!==Math.round(w*ratio))this.cover.width=Math.round(w*ratio);
     if(this.cover.height!==Math.round(h*ratio))this.cover.height=Math.round(h*ratio)
   }
   if(this.ctx.canvas.width!==Math.round(ratio*w))this.ctx.canvas.width=Math.round(ratio*w);
   if(this.ctx.canvas.height!==Math.round(ratio*h))this.ctx.canvas.height=Math.round(ratio*h);
   this.ctx.setTransform(ratio,0,0,ratio,0,0);
   if(layoutChanged)this.distance=0;
   this.dirty=true;
 }
 prepare(zone,ids){
   // Decode the next skyline and generate its fixed geometry before the slam.
   const id=++this.warmId;
   const warm=()=>{
     if(this.menu||id!==this.warmId||this.zone===zone)return;
     if(this.r){
       if(this.prepared?.zone!==zone){
         this.prepared?.venue.dispose();
         const scene=new T.Scene(),venue=createVenue(scene,zone,this.r);
         this.prepared={scene,venue,zone};
         if(this.r.extensions.has('KHR_parallel_shader_compile'))
           this.r.compileAsync?.(scene,this.camera)?.catch(()=>{})
       }
     }else this.soft.prepare?.(zone);
     if(ids)ids.forEach((bot,i)=>{this.cache[i][bot]??=buildBot(bot)})
   };
   if(typeof requestIdleCallback==='function')requestIdleCallback(warm,{timeout:1050});
   else setTimeout(warm,35)
 }
 endOverlap(){
   if(!this.previous)return;
   this.previous.venue.dispose();this.previous=null;
   this.post.incoming.setSize(1,1);this.post.outgoing.setSize(1,1)
 }
 cancelFlow(){
   ++this.warmId;this.flow?.liquid?.dispose?.();
   this.endOverlap();this.prepared?.venue.dispose();this.prepared=null;
   this.flow=null
 }
 arena(zone,menu){
   if(this.r&&(this.zone!==zone||menu!==this.menu)){
     if(this.flow&&!menu&&this.venue){
       this.previous={scene:this.scene,venue:this.venue};
       if(this.prepared?.zone!==zone){
         this.prepared?.venue.dispose();
         const scene=new T.Scene();
         this.prepared={scene,venue:createVenue(scene,zone,this.r),zone}
       }
       this.scene=this.prepared.scene;this.venue=this.prepared.venue;this.prepared=null;
       this.scene.add(this.studio,this.actors)
     }else{
       this.venue?.dispose();this.venue=null;
       if(!menu)this.venue=createVenue(this.scene,zone,this.r)
     }
     this.studio.visible=menu;
   }
   if(menu)this.soft?.release?.();
   this.zone=zone;this.menu=menu;this.dirty=true;
 }
 select(ids){
   for(const b of this.bots)this.actors.remove(b.root);
   this.bots=ids.map((id,i)=>{
     const m=this.cache[i][id]??=buildBot(id);
     for(const p of m.parts){
       if(this.flow&&i===this.flow.side&&this.flow.rank.has(p))p.battleRank=this.flow.rank.get(p);
       else delete p.battleRank
     }
     if(this.r&&!m.shadowsReady){
       m.root.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true});m.shadowsReady=true;
     }
     m.root.visible=true;this.actors.add(m.root);return m;
   });
   if(!this.poolReady&&this.bots.length){
     const model=this.bots[0];model.debrisMat??=model.looseMaterial();
     for(let i=0;i<112;i++)this.freeShards.push(this.newShard(model.parts[0].geom,model.debrisMat));
     this.poolReady=true
   }
   this.dirty=true;
 }
 newShard(geom,mat){
   const mesh=new T.Group(),brick=new T.Mesh(geom,mat);mesh.add(brick);
   return {mesh,brick,vel:new V(),spin:new V(),scale:new V(),life:0,r:0}
 }
 retireShard(o){
   this.actors.remove(o.mesh);
   if(this.freeShards.length<160)this.freeShards.push(o)
 }
 newRay(){return {p:new V(),v:new V(),t:0,life:0,color:''}}
 spark(x,y,z,vx,vy,vz,life,color){
   const r=this.freeRays.pop()||this.newRay();
   r.p.set(x,y,z);r.v.set(vx,vy,vz);r.t=0;r.life=life;r.color=color;
   this.rays.push(r)
 }
 clearRays(){
   for(const r of this.rays)if(this.freeRays.length<384)this.freeRays.push(r);
   this.rays.length=0
 }
 reset(){
   this.cancelFlow();this.dropFuse?.();this.flare=null;if(this.loose)this.loose.length=0;this.hang=0;this.debrisBeat=this.pulse=this.impact=this.hitClock=0;
   for(const o of this.shards)this.retireShard(o);
   this.shards.length=this.debrisList.length=0;this.clearRays();this.pops=[];this.handTrails=[[],[]];this.shake=0;this.distance=0;this.lastCombo=null;this.orbit=.17;this.bearing=.17;this.pitch=.51;
   this.elevation=0;this.landYaw=null;this.landPitch=null;this.cut=-1;this.impacts=[];this.zoom=1;this.koTime=0;this.focus=null;
 }
 project(x,y,z){const v=temp.set(x,y,z).project(this.camera);return [(1+v.x)*this.width*.5,(1-v.y)*this.height*.5]}
 cameraStep(duel,mode,dt,tour){
   const [a,b]=duel.bots,aspect=this.width/this.height,c=this.camera,portrait=aspect<=1;
   c.fov=40;c.zoom=1;
   let hShift=0;
   if(this.menu){
     c.fov=30;
     const viewport=max(portrait?9.2:7.68,11.48/aspect),d=viewport/(2*Math.tan(PI*c.fov/360));
     const stagger=clamp((.78-aspect)*4,0,1);
     const gap=viewport*aspect*(portrait?.251-.051*stagger:.257);
     for(const bot of duel.bots){
       const sign=bot.side?-1:1;
       bot.size=1+stagger*clamp(.27+(.5-aspect)*1.45,.19,.55);
       bot.x=-sign*gap;bot.yaw=sign*(.82+.028*sin(this.t*1.4));
       bot.y=2.38*(1-bot.size)+sign*stagger*viewport*.105;bot.z=0;
     }
     c.position.set(0,2.73,d);c.lookAt(0,2.38,0);hShift=portrait?-.09:.008;
   }else if(tour){
     if(!this.dragging)this.bearing+=dt*.23;
     const dist=max(30,23.6/aspect)*this.zoom;
     c.position.set(dist*sin(this.bearing)*cos(this.pitch),dist*sin(this.pitch)+1,dist*cos(this.bearing)*cos(this.pitch));c.lookAt(0,1.3,0);hShift=portrait?-.108:-.035;
   }else hShift=frameFight(this,duel,mode,dt);
   if(this.flow&&!tour)hShift=this.flow.bridge(this,hShift);
   if(!tour)feelCamera(this,c,dt);
   if(!this.menu&&!tour&&!this.steady&&this.pulse>.001){
     // Impulse is resolved in camera space, so even the distant horizon
     // reacts at every bearing. The HUD and virtual sticks never move.
     const t=this.hitClock,k=this.pulse,side=this.hitSide;
     const hit=k*(.56*cos(60*t)+.44*cos(91*t));
     const back=k*(.52+.48*cos(24*t));
     c.translateZ(back*(this.downBeat?.54:.32));
     c.translateX(side*hit*.075);
     c.rotateX(k*(this.downBeat?.024:.011)*cos(53*t));
     c.rotateY(side*hit*(this.downBeat?.014:.021)*min(1,c.aspect));
     c.rotateZ(side*k*(.014*cos(42*t)+.009*sin(69*t)))
   }
   c.updateProjectionMatrix();c.projectionMatrix.elements[9]=hShift;
   c.projectionMatrixInverse.copy(c.projectionMatrix).invert();c.updateMatrixWorld();
   if(!tour)window.morphLens(this,c);
 }
 strike(power,dx,dz,down=false){
   // Ignore weaker secondary contacts on the same beat.
   this.impact=max(this.impact,power);
   if(this.pulse>power&&this.hitClock<.044)return;
   this.pulse=min(1.12,power+this.pulse*.16);this.hitClock=0;
   this.downBeat=down;this.hitSide=dx*cos(this.bearing)-dz*sin(this.bearing)<0?-1:1
 }
 burstAt(p,color,n,force=1){
   for(let i=0;i<n;i++){
     const r=random()*tau,speed=(3+random()*10)*force;
     this.spark(p.x,p.y,p.z,sin(r)*speed,(random()-.25)*1.55*speed,cos(r)*speed,
       .16+random()*.27,i%4===0?'#fffbdc':color);
   }
 }
 wallChip(b,a,amount){
   const c=BrickImpact.solve(this,{a,b,move:'wall',weight:clamp((amount||10)/11,.65,1.4)});
   BrickImpact.breakAt(this,c);this.burstAt(c.at,'#ffb858',16)
 }
 hit(e,ko=false){
   const {a,b,loss,move,heavy,blocked,parry,label,kind,landing,q}=e;
   const finalCrash=ko&&q?.id===10;
   const impact=BrickImpact.solve(this,e,ko);
   const v=impact.impact?impact.dir:impact.normal,hit=impact.at,leg=legMoves[move];
   const force=ko?2:landing?1.23:leg?1.08:heavy?1.4:.9;
   const power=parry?.55:blocked?.22:ko?1.1:landing?.94:move==='burst'?.92:leg?.72:heavy?.8:.39;
   this.strike(power,v.x,v.z,ko||landing||move==='hazard');
   const tint=blocked?'#79faff':landing||move==='burst'?colors[a.id]:'#ffad2b';
   this.burstAt(hit,tint,ko?56:blocked?5:leg?9:heavy?12:6,force*.82);
   if(!ko&&!blocked&&!parry)this.debrisBeat=(heavy||leg||landing)?.166:.105;
   if(landing){
     this.impacts.push({x:b.x,z:b.z,color:tint,t:0,force});
     for(let i=0;i<24;i++){
       const angle=i*tau/24,speed=5+random()*11;
       this.spark(hit.x,hit.y,hit.z,sin(angle)*speed,1+random()*3,cos(angle)*speed,
         .21+random()*.31,i%3?'#ffb343':'#fff6ca');
     }
   }
   if(!blocked&&!parry&&(loss||ko)){
     // Loose studs follow the punch. Every quarter of armor lost blows a
     // whole section off at once.
     const was=(b.hp+(loss||0))/(b.maxHP||150),now=b.hp/(b.maxHP||150),crack=!ko&&[.75,.5,.25].some(k=>was>k&&now<=k)||!ko&&b.hp===1&&loss>0;
     const pal=[roster[b.id][2],roster[b.id][1],'#20263a',roster[b.id][2],'#e9edf6'],hyper=a.move?.hyper?1.5:1;
     this.scatter(hit,v,Math.round(ko?120:(loss*(heavy?2.1:1.4)+(crack?26:0))*hyper),(ko?2.25:crack?1.3:heavy?.9:.62)*hyper,pal,clamp(.45+.75*b.size,.5,1.5));
     if(crack){this.impacts.push({x:b.x,z:b.z,color:'#ffd24a',t:0,force:1.1});this.strike(.98,v.x,v.z);if(b.hp>1)this.pops.push({p:hit.clone().add(new V(0,1.1*b.size,0)),t:-.05,color:'#ffe14a',force:1.15,loss:0,label:'Armor break'})}
   }
   this.pops.push({p:hit.clone(),t:0,color:tint,force,ko,leg:!!leg,loss:ko?0:loss,parry,label:ko||landing?"":label||(!blocked&&a.combo>=3?a.combo+' HIT':'')});
   if(finalCrash){
     const molten=colors[a.id];
     for(let j=0;j<3;j++)this.impacts.push({x:b.x,z:b.z,t:-j*.079,force:1.48-.25*j,color:j===1?molten:'#ffbd4d'});
     for(let i=0;i<52;i++){
       const phi=i*2.39996,speed=3+7*random(),up=2.6+random()*9;
       this.spark(b.x,b.y+.14,b.z,speed*sin(phi),up,speed*cos(phi),.31+random()*.37,i%3?'#ffb54b':molten)
     }
   }
   BrickImpact.breakAt(this,impact)
 }
 deckImpact(hit){
   const color=window.venuePalettes[this.zone]?.[0]??'#66ecff';
   const p=new V(hit.px,hit.y+.18,hit.pz);
   this.impacts.push({x:hit.px,z:hit.pz,color,t:0,force:hit.force});
   this.strike(min(.9,.47*hit.force),hit.px,hit.pz,true);
   const spray=hit.kind==='gate',cx=hit.x,cz=hit.z;
   if(hypot(hit.px-cx,hit.pz-cz)>2)this.impacts.push({x:cx,z:cz,color,t:-.085,force:hit.force*.85});
   for(let i=0;i<(spray?65:26);i++){
     const a=random()*tau,r=.27+2.6*random();
     const dx=sin(a)*r,dz=cos(a)*r;
     this.spark(cx+dx,hit.y+.06,cz+dz,dx*1.7,(spray?7:3)+random()*5,dz*1.7,
       (spray?.59:.36)+random()*.29,i%4===0?'#f7f7ff':color);
   }
   this.burstAt(p,color,12,hit.force*.56);
 }
 finalBeat({q,label,weight}){
   const b=q.b,tint=colors[q.a.id],v=new V(b.x,b.y+(label==='bounce'?.34:2.45)*b.size,b.z);
   if(label==='fall'){this.burstAt(v,'#cdeaff',22,.62);return}
   if(label==='hit'||label==='bounce'){
     const c=BrickImpact.solve(this,{a:q.a,b,move:label,weight});
     v.copy(c.at);BrickImpact.breakAt(this,c)
   }
   if(q.id===10){
     if(label==='bounce'){
       this.impacts.push({x:b.x,z:b.z,color:tint,force:1.39,t:0});
       this.impacts.push({x:b.x,z:b.z,color:'#ffd159',force:1.12,t:-.105})
     }
     if(label==='hit'&&weight>1.7){
       for(let i=0;i<32;i++){
         const phi=tau*i/32;
         this.spark(v.x,v.y,v.z,cos(phi)*5.3,3.8*sin(phi),sin(phi)*5.3,.35+random()*.19,i%2?tint:'#fff3c5')
       }
     }
   }
   this.strike(min(q.id===10?1.08:.92,.58*weight),b.x-q.a.x,b.z-q.a.z,true);
   this.burstAt(v,tint,Math.round(weight*28),weight);
   this.burstAt(v,'#ffad25',14,.93);
   this.pops.push({p:v,t:0,color:tint,force:.95*weight,loss:0,label:''});
 }
 ripples(deck){
   const c=this.ctx,u=min(this.width,this.height);
   c.save();c.globalCompositeOperation='lighter';
   for(const h of this.impacts){
     if(h.t<0)continue;
     for(const k of [0,1]){
       const r=13*h.t+.37-k*.72;if(r<=0)continue;
       c.globalAlpha=clamp(1-h.t*1.37)*(k?.49:.8);c.lineWidth=max(1,u*.006*h.force)*(k?.39:1);
       c.strokeStyle=k?'#ffffff':h.color;c.beginPath();let last=false;
       for(let j=0;j<=90;j++){
         const a=tau*j/90,x=h.x+r*cos(a),z=h.z+r*sin(a),y=deck.height(x,z)+.09;
         if(x*x+z*z>170||temp.set(x,y,z).applyMatrix4(this.camera.matrixWorldInverse).z>-.4){last=false;continue}
         const [px,py]=this.project(x,y,z);
         if(last)c.lineTo(px,py);else c.moveTo(px,py);last=true;
       }
       c.stroke();
     }
   }
   c.restore()
 }
 particles(dt,deck,brickRate=1){
   for(const h of this.impacts)h.t+=dt;
   this.impacts=this.impacts.filter(h=>h.t<.74);

   for(let i=this.shards.length-1;i>=0;i--){
     const o=this.shards[i],m=o.mesh;
     o.life-=dt*brickRate;
     if(o.life<=0||i<this.shards.length-104){this.retireShard(o);this.shards.splice(i,1);continue}
     BrickImpact.advance(o,dt*brickRate,deck);
     m.scale.copy(o.scale).multiplyScalar(clamp(o.life/.35));
     if(o.drain){
       const drain=o.drain;
       m.scale.x*=1-.78*drain;m.scale.z*=1-.78*drain;m.scale.y*=1+1.37*drain;
       m.rotation.x*=1-drain;m.rotation.z*=1-drain;
       o.vel.y-=dt*drain*13
     }
   }
   BrickImpact.contacts(this.shards);
   if(this.r&&this.shards.length){
     // Bound KO draw calls. Sort a scratch list only, never the contact array.
     const candidates=this.casters??=[];
     candidates.length=0;
     for(const o of this.shards){
       o.brick.castShadow=false;
       const r=o.r*clamp(o.life/.35);
       if(r<.041||Math.abs(o.mesh.position.x)>17||Math.abs(o.mesh.position.z)>17)continue;
       candidates.push(o)
     }
     if(candidates.length>32)candidates.sort((a,b)=>b.r-a.r);
     for(let j=0;j<min(32,candidates.length);j++)candidates[j].brick.castShadow=true
   }
   let live=0;
   for(const r of this.rays){
     r.v.y-=14*dt;r.p.addScaledVector(r.v,dt);r.t+=dt;
     if(r.t<r.life)this.rays[live++]=r;
     else if(this.freeRays.length<384)this.freeRays.push(r)
   }
   this.rays.length=live;
   for(const p of this.pops)p.t+=dt;
   this.pops=this.pops.filter(r=>r.t<.57);
 }
 draw(duel,dt,mode,tour){
   this.t+=dt;
   if(duel.winner!==null)this.koTime+=dt;
   // Real time, independent of the slow-motion choreography.
   this.hitClock+=dt;this.pulse*=exp(-dt*(this.downBeat?7.3:10.6));
   this.impact*=exp(-dt*4.4);
   // Ease the same airborne fragments out of hit-stop, keeping the
   // original mid-point so they still reach the deck on the melt beat.
   let rate=1;
   if(this.flow?.special){
     const p=clamp((this.flow.phase-.067)/.18);
     rate=.255+.745*p*p*(3-2*p)
   }else if((duel.winner!==null&&this.koTime<1.02)||this.flow?.phase<.09)rate=.255;
   else if(duel.combo?.knockdown)rate=clamp(duel.combo.rate,.14,1.6);
   else if(duel.combo?.finish)rate=clamp(duel.combo.rate??1,.26,1.46);
   // Stretch the first few frames of impact. Only slow the simulation clock,
   // leaving launch speeds and trajectories intact. Never stack with a KO.
   let brickRate=1;
   if(this.debrisBeat>0){
     const u=clamp(1-(this.debrisBeat-.5*dt)/.16);
     if(rate===1&&duel.winner===null&&!this.flow)brickRate=.44+.56*u*u*(3-2*u);
     this.debrisBeat-=dt;
   }
   this.particles(dt*rate,duel.terrain,brickRate);this.stepLoose(dt*rate*brickRate,duel.terrain);
   if(this.menu||tour)this.cameraStep(duel,mode,dt,tour);
   window.soundFrame++;window.earPose=this.camera.matrixWorldInverse.elements;if(!this.menu)window.roomEcho?.(this.flow&&this.flow.phase<.5?this.flow.from:this.zone);
   const {camera,scene,bots,zone,menu}=this;
   for(let i=0;i<2;i++){
     const b=duel.bots[i],m=bots[i];
     m.root.visible=!tour&&b.hp>0;
     if(m.root.visible)poseBot(m,b,duel.bots[1-i],this.t,menu);
     if(this.r){
       const g=this.markers[i];g.visible=!menu&&m.root.visible;
       if(g.visible){
         conform(g,b.x,b.z,b.size,duel.terrain);updateBoots(g,m,b,duel.terrain);g.shade.material.opacity=.74/(1+max(0,b.y-b.ground)*.91);
       }
       const h=duel.hazards[i],j=this.pads[i];j.visible=!menu&&!tour&&!duel.combo?.finish&&!duel.combo?.knockdown&&duel.winner===null&&!!h?.warning;
       if(j.visible){

         j.glow.material.opacity=h.active?.76:.2+.16*sin(this.t*28);
         j.children[1].scale.setScalar(h.active?1:h.warning);conform(j,h.x,h.z,h.r,duel.terrain);
       }
     }
   }
   if(!menu&&!tour){
     const before=this.cut;this.cameraStep(duel,mode,dt,tour);
     if(before!==this.cut)this.handTrails=[[],[]];
   }
   const deck=menu||tour?duel.terrain:foregroundDeck(this,duel,mode);
   const c=this.ctx;
   c.clearRect(0,0,this.width,this.height);
   if(this.r){
     if(this.flow&&(this.flow.liquid?this.flow.liquid.done:this.flow.lastTime>=1.70))this.endOverlap();
     if(this.flow)this.flow.venue=this.venue;
     const shock=min(1,this.impact);
     // While the teardown carries the picture, both arenas are fully hidden: don't run them.
     const L=this.flow?.liquid,busy=!!(L&&L.A),runA=!busy||!L.needs,runB=!busy||!L.needs||L.needs(1);
     if(runB)this.venue?.update(this.t,dt,deck,shock);
     if(runA)this.previous?.venue.update(this.t,dt,duel.terrain,shock);
     for(const m of bots)m.packArmor(true);
     try{
       if(runB)this.venue?.reflect(this.r,camera,bots,duel.bots,duel.terrain,this.quality);
       // The outgoing venue retains its last reflection probe through the melt.
       if(this.lastCut!==this.cut||this.wasMenu!==menu){this.post.had=false;this.lastCut=this.cut;this.wasMenu=menu}this.post.still=menu||tour||this.steady;this.post.dt=dt;this.post.zone=this.zone;this.post.calm=menu||tour;this.post.rich=this.quality>=.8;{const A=duel.bots[0],B=duel.bots[1],e=camera.position;this.post.subject=Math.hypot((A.x+B.x)/2-e.x,2.2-e.y,(A.z+B.z)/2-e.z)}
       this.post.render(this.r,scene,camera,this.previous,this.flow,this.actors);
     }finally{for(const m of bots)m.packArmor(false)}
   }else if(menu){
     this.canvas.style.visibility='hidden';
     this.robotDepth=cpuDraw(this.cover,bots,camera,arenaBase(zone),true);
     c.drawImage(this.cover,0,0,this.width,this.height);
   }else{
     this.canvas.style.visibility='visible';
     this.debrisList.length=0;
     for(const o of this.shards){
       o.mesh.userData.brickRadius=o.r*clamp(o.life/.35);
       if(o.brick.material.userData)o.brick.material.userData.time=this.t;
       this.debrisList.push(o.mesh);
     }
     this.soft.render(camera,zone,bots,duel.bots,this.t,this.debrisList,tour||duel.combo?.finish||duel.combo?.knockdown||duel.winner!==null?[]:duel.hazards,false,deck,this.flow,min(1,this.impact));
     this.robotDepth=this.soft.buffer;
   }
   if(tour){this.fx(duel,true);return}
   for(const m of bots)this.powerLight(m,duel.bots[bots.indexOf(m)].id);
   if(menu)this.embers();else{this.fx(duel);this.bulletTime(duel,dt)}
   this.drawFuse(dt);
   {const q=duel?.combo;for(const m of this.bots)m.superGlow=null;if(q?.finish)this.bots[q.a.side].superGlow={id:q.a.id,other:q.b.id}}
   if(!menu)feelDraw(this,dt);
   this.flow?.liquid?.hud?.(this.ctx,this.width,this.height);
 }
 embers(){
   const c=this.ctx,w=this.width,h=this.height,t=this.t;
   c.save();c.globalCompositeOperation='lighter';
   for(let j=0;j<86;j++){
     const x=w*((j*.619+.04*sin(t*.63+j*.23)+1)%1),f=(j*.2541+t*(.035+.012*(j%6)))%1;
     const y=(.92-f*.86)*h,l=(1+(j%7)*.5)*min(w,h)/680;
     c.globalAlpha=.7*sin(PI*f);c.fillStyle=j%3?'#ffc259':'#fdf8e4';
     c.beginPath();c.ellipse(x,y,l*.38,l*1.34,.62,0,tau);c.fill();
   }c.restore();
 }
 // The spiral is a pair of live 3D trails attached to the actual fists.
 // Reproject every node after a cut to keep the wake in world space.
 lastBrickFX(q){
   const c=this.ctx,w=this.width,h=this.height,u=min(w,h),f=q.t/q.duration;
   const turns=q.arcs??=[[],[]],model=this.bots[q.a.side];
   const lift=clamp((f-.425)/.08)*clamp((.78-f)/.10);
   const plunge=clamp((f-.814)/.059);
   const power=max(lift,plunge);
   const light=colors[q.a.id];
   c.save();c.globalCompositeOperation='lighter';
   for(let hand=0;hand<2;hand++){
     const trail=turns[hand],p=model.arms[hand].fist.getWorldPosition(new V());
     if(!trail.length||trail[0].at!==q.t)trail.unshift({v:p,at:q.t});
     while(trail.length>1&&trail[trail.length-1].at<q.t-.19)trail.pop();
     if(power<=0)continue;
     let last=null;
     for(const node of trail){
       const b=node.v;
       if(temp.copy(b).applyMatrix4(this.camera.matrixWorldInverse).z>-.65){last=null;continue}
       const [x,y]=this.project(b.x,b.y,b.z),t=clamp(1-(q.t-node.at)/.19);
       if(last){
         for(let n=0;n<2;n++){
           c.globalAlpha=power*t*t*(n?.75:.34);
           c.lineWidth=max(.6,u*t*(n?.0045:.024));c.strokeStyle=n?'#fffde6':light;
           c.beginPath();c.moveTo(last[0],last[1]);c.lineTo(x,y);c.stroke()
         }
       }
       last=[x,y]
     }
   }
   // Tighten the halo around the chassis at the suspended double blow.
   const apex=clamp(1-abs(f-.765)/.088);
   if(apex){
     const b=q.b,[x,y]=this.project(b.x,b.y+2.38*b.size,b.z);
     const k=clamp((f-.70)/.065),r=u*(.40-.281*k+.23*clamp((f-.765)/.075));
     c.globalAlpha=apex*.68;c.strokeStyle=light;c.lineWidth=max(1,u*.004);
     for(let i=0;i<14;i++){
       const a=tau*i/14+f*14;
       c.beginPath();c.arc(x,y,r,a,a+.32);c.stroke()
     }
     c.globalAlpha=apex*apex*.85;
     c.drawImage(spread('#ffcf55'),x-2.6*r,y-.21*r,r*5.2,r*.42)
   }
   c.restore()
 }
 fx(duel,tour=false){
   const c=this.ctx,w=this.width,h=this.height,u=min(w,h),focal=h*.5*this.camera.projectionMatrix.elements[5];
   c.save();c.lineCap='round';
   const words=(s,x,y,size,col)=>{c.save();c.translate(x,y);c.rotate(-.08);c.textAlign='center';c.font='900 '+size+'px Beef,sans-serif';c.strokeStyle='#02091d';c.lineWidth=size*.145;c.strokeText(s,0,0);c.fillStyle=col;c.fillText(s,0,0);c.restore()};
   this.ripples(duel.terrain);
   if(duel.combo?.id===10)this.lastBrickFX(duel.combo);
   if(!tour)for(const b of duel.bots){
     if(!b.hp)continue;
     const model=this.bots[b.side],color=colors[b.id],p=new V(b.x,b.y+2.65*b.size,b.z);
     const [x,y]=this.project(p.x,p.y,p.z),scale=focal*b.size/this.camera.position.distanceTo(p);
     const [xx,yy]=this.project(b.x,b.y+5.3*b.size,b.z);
     const r=clamp(u*.015,6,19);
     if(!duel.combo&&duel.winner===null&&!this.flow){
       c.fillStyle=team[b.side];c.lineWidth=2;c.strokeStyle='#060e21';c.beginPath();
       const Y=max(.176*h,yy-4);c.moveTo(xx-r,Y-r*.75);c.lineTo(xx+r,Y-r*.75);c.lineTo(xx,Y+.54*r);c.closePath();c.stroke();c.fill();
     }
     if(b.blocking||b.dash>0&&b.shimmer>0){
       c.save();c.globalAlpha=b.blocking?.9:b.shimmer;c.beginPath();c.ellipse(x,y,scale*1.93,scale*2.54,0,0,tau);
       c.lineWidth=3;c.strokeStyle='#acffff';c.fillStyle='#30cdff30';c.fill();c.stroke();c.restore();
     }
     const trails=this.handTrails[b.side];
     const foot=legMoves[b.move?.type]?model.legs[b.arm].foot:null;
     if(trails.foot!==foot){trails.foot=foot;trails.length=0}
     if(foot){
       const pair=[-.24,.24].map(dx=>foot.localToWorld(new V(dx,0,.90)));
       trails.unshift(pair);trails.length=min(trails.length,8);
       c.save();c.globalCompositeOperation='lighter';
       for(let i=1;i<trails.length;i++)for(let k=0;k<2;k++){
         const a=trails[i-1][k],b=trails[i][k],strength=1-i/8;
         c.globalAlpha=strength*.69;c.strokeStyle=k?color:'#fffde7';c.lineWidth=max(1,scale*strength*(k?.13:.043));
         c.beginPath();c.moveTo(...this.project(a.x,a.y,a.z));c.lineTo(...this.project(b.x,b.y,b.z));c.stroke();
       }
       c.restore();
     }else if(b.dash||b.move){
       let pos=b.dash?p:model.arms[b.arm].fist.getWorldPosition(new V());
       trails.unshift(pos);trails.length=min(trails.length,11);
       const far=trails[trails.length-1];if(hypot(pos.x-far.x,pos.y-far.y,pos.z-far.z)<.5*b.size)trails.length=1;
       c.save();c.globalCompositeOperation='lighter';c.lineCap='butt';
       // Light up the fists that are doing the work.
       for(const [n,arm] of model.arms.entries())if(n===b.arm||b.move?.slam||b.move?.cine?.both){
         const f=arm.fist.getWorldPosition(new V()),[fx,fy]=this.project(f.x,f.y,f.z),r=scale*1.15;
         c.globalAlpha=b.held||duel.combo?.16:.3;c.drawImage(spread(color),fx-r,fy-r,2*r,2*r)
       }
       for(let i=1;i<trails.length;i++){
         const from=trails[i-1],to=trails[i];c.globalAlpha=(1-i/11)*.62;c.strokeStyle=i<3?'#fff7e0':color;c.lineWidth=scale*(.62-i*.05);
         c.beginPath();c.moveTo(...this.project(from.x,from.y,from.z));c.lineTo(...this.project(to.x,to.y,to.z));c.stroke()
       }
       c.restore();c.globalAlpha=1;
     }else trails.length=0;
     if(b.move?.type==='burst'){
       const s=b.move.t/b.move.total;c.save();c.globalAlpha=1-s;c.strokeStyle=color;c.lineWidth=scale*.095;
       for(let i=0;i<3;i++){c.beginPath();c.ellipse(x,y,(1+s*6)*scale,(.3+s*2.7)*scale,i*.97,0,tau);c.stroke()}
       c.restore()
     }
   }
   c.save();c.globalCompositeOperation='lighter';
   for(const r of this.rays){
     const p=r.p,t=1-r.t/r.life;if(temp.copy(p).applyMatrix4(this.camera.matrixWorldInverse).z>-.8)continue;c.globalAlpha=t;c.lineWidth=max(1,4*t);c.strokeStyle=r.color;
     c.beginPath();c.moveTo(...this.project(p.x,p.y,p.z));c.lineTo(...this.project(p.x-r.v.x*.034,p.y-r.v.y*.034,p.z-r.v.z*.034));c.stroke();
   }c.restore();
   // The droplets move with the last real fragments. They start in the
   // impact flash and cool into the incoming arena as each brick sinks.
   if(this.flow?.liquid?.mixCanvases){
     const phase=this.flow.liquid.u;
     c.save();c.globalCompositeOperation='lighter';
     const sprite=spread('#ff660a');
     for(let i=0;i<this.shards.length;i+=2){
       const s=this.shards[i],p=s.mesh.position;
       const intensity=clamp(phase*4)*clamp(s.life*4)*(.27+.7*s.drain);
       if(intensity<.02||temp.copy(p).applyMatrix4(this.camera.matrixWorldInverse).z>-.8)continue;
       const depth=-temp.z,r=clamp(focal*s.r/depth,1,u*.024);
       const [x,y]=this.project(p.x,p.y,p.z);
       if(x<-r||x>w+r||y<-r||y>h+r)continue;
       const trail=.029+.085*s.drain,[a,b]=this.project(p.x-s.vel.x*trail,p.y-s.vel.y*trail+.58*s.drain,p.z-s.vel.z*trail);
       c.globalAlpha=intensity*.73;
       c.drawImage(sprite,x-5*r,y-6*r,10*r,12*r);
       c.strokeStyle='#ff6908';c.lineWidth=r*.86;
       c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+(a-x)*.56,y+(b-y)*.38,a,b);c.stroke();
       c.globalAlpha=intensity;c.fillStyle='#ffec99';c.beginPath();c.arc(x,y,r*.39,0,tau);c.fill()
     }
     c.restore()
   }
   for(const pop of this.pops){
     const {p,t,color,force,loss,label}=pop;
     const [x,y]=this.project(p.x,p.y,p.z),s=clamp(t/(pop.ko?.19:.1)),r=(pop.ko?.049+.126*s:.031+.077*s)*u*force;
     if(s<1){
       c.save();c.globalCompositeOperation='lighter';c.globalAlpha=1-s;
       c.drawImage(spread(color),x-r*1.42,y-r*1.42,r*2.84,r*2.84);
       c.save();c.translate(x,y);c.rotate(-.17);
       c.drawImage(spread('#ffdfab'),-r*1.87,-r*.19,r*3.74,r*.38);
       c.drawImage(spread('#fffff0'),-r*.55,-r*.52,r*1.1,r*1.04);
       c.restore();
       if(pop.ko){c.strokeStyle='#fffccb';c.lineWidth=1+(1-s)*.012*u;c.beginPath();c.arc(x,y,r*.72,0,tau);c.stroke()}
       c.restore();
     }
     c.globalAlpha=clamp((.57-t)*5);const lineY=pop.leg?max(.205*h,.276*h-t*.125*u):max(h*.22,y-u*(.095+t*.24));
     if(loss)words('−'+loss,clamp(x,.08*w,.92*w),lineY,max(16,u*.039*force),'#fffce0');
     if(label)words(label.toUpperCase(),clamp(x,w*.18,w*.82),lineY-u*.054,max(15,u*.037),color);
   }
   c.restore();
 }
}
const view=Stage.prototype;
const emitters=new WeakMap(),glows=new Map(),point=new V(),axis=new V(),ray=new V();
function sources(model){
 if(emitters.has(model))return emitters.get(model);
 const list=[];
 for(const part of model.pieces){
   if(!part.batch.cuts.some(c=>c.emission>.48))continue;
   const attr=part.geom.attributes,l=attr.lamp.array,p=attr.position.array;
   for(let i=0;i<l.length;){
     const start=i,power=l[i++];
     while(i<l.length&&l[i]===power)i++;
     if(power<=.48)continue;
     const box=new T.Box3().setFromArray(p.subarray(start*3,i*3));
     const pos=box.getCenter(new V()),extent=box.getSize(new V()).toArray();
     const flat=extent.indexOf(min(...extent)),long=extent.indexOf(max(...extent));
     const sign=flat===1?-1:flat===0&&pos.x<0?-1:1;
     pos.setComponent(flat,pos.getComponent(flat)+sign*extent[flat]*.5);
     const width=extent[long],height=extent[3-long-flat]||width;
     list.push({part,power,pos,normal:flat*4,sign,axis:long*4,width,height})
   }
 }
 emitters.set(model,list);return list
}
function spread(tint){
 if(glows.has(tint))return glows.get(tint);
 const img=document.createElement('canvas');img.width=img.height=96;
 const c=img.getContext('2d'),g=c.createRadialGradient(48,48,0,48,48,48);
 // A bright shoulder and a much broader, weaker optical scattering tail.
 for(const [r,a] of [[0,'ff'],[.11,'cc'],[.24,'72'],[.45,'30'],[.74,'0c'],[1,'00']])g.addColorStop(r,tint+a);
 c.fillStyle=g;c.fillRect(0,0,96,96);glows.set(tint,img);return img
}
function blocked(model,position,dir){
 const joints=model.material.userData.joints;if(!joints)return false;
 for(let k=0;k<8;k++){
   const j=joints[k];
   const x=j.x-position.x,y=j.y-position.y,z=j.z-position.z,d=x*dir.x+y*dir.y+z*dir.z;
   if(d>j.w*.2&&x*x+y*y+z*z-d*d<.87*j.w*j.w)return true
 }
 return false
}
view.powerLight=function(m,id,sz=1){
 if(!m.root.visible||!colors[id])return;
 const c=this.ctx,cam=this.camera,depth=!this.r&&this.robotDepth;
 const stamp=spread(colors[id]),focal=this.height*.5*cam.projectionMatrix.elements[5];
 c.save();c.globalCompositeOperation='lighter';
 for(const l of sources(m)){
   const mesh=l.part.mesh||l.part.batch.frame;
   if(!mesh?.visible||!mesh.parent.visible)continue;
   const a=mesh.matrixWorld.elements;
   point.copy(l.pos).applyMatrix4(mesh.matrixWorld);
   ray.subVectors(cam.position,point).normalize();
   axis.fromArray(a,l.normal);
   const scale=axis.length(),face=l.sign*axis.dot(ray)/scale;
   if(face<.09)continue;
   const z=-axis.copy(point).applyMatrix4(cam.matrixWorldInverse).z;
   if(z<=cam.near||z>=cam.far)continue;
   const [x,y]=this.project(point.x,point.y,point.z);
   if(x<0||x>=this.width||y<0||y>=this.height)continue;
   // Reuse the existing CPU depth sample. WebGL uses posed joint blockers
   // rather than forcing a synchronous GPU pixel readback.
   if(depth){
     const inv=depth.depth[Math.floor(x*depth.w/this.width)+Math.floor(y*depth.h/this.height)*depth.w];
     if(!inv||1/inv<z-.145*scale)continue
   }else if(this.bench){
     if(!this.bench.explode&&this.bench.previous===this.bench.steps.length&&blocked(m,point,ray))continue
   }else if(this.bots.some(other=>blocked(other,point,ray)))continue;
   const u=focal*scale/z,k=clamp((face-.09)*1.55)*clamp(u*l.width*.31);
   if(k<.015)continue;
   axis.fromArray(a,l.axis).multiplyScalar(l.width*.5).add(point);
   const [tx,ty]=this.project(axis.x,axis.y,axis.z);
   const core=Math.hypot(tx-x,ty-y),bleed=(.136+.47*l.height+.18*l.width)*u;
   const w=core*1.42+bleed,h=.69*l.height*u+bleed;
   c.save();c.translate(x,y);c.rotate(Math.atan2(ty-y,tx-x));
   const tame=clamp(.42/(l.width+l.height+.001),.3,1);c.globalAlpha=min(.85,k*l.power*(this.r?.46:.5)*tame);
   c.drawImage(stamp,-w,-h,2*w,2*h);
   if(l.power>1&&core>2){
     // Eyes and cores throw a wide flare and a hot white center.
     c.globalAlpha=.55*k*tame;c.drawImage(stamp,-w*2.6,-h*.24,5.2*w,.48*h);c.globalAlpha=.5*k*tame;c.drawImage(spread('#ffffff'),-w*.5,-h*.5,w,h)
   }
   c.restore();
   // A light trail follows them through every move.
   if(l.power>.9){
     const q=l.trail??=[];if(!q.length||q[0].distanceToSquared(point)>.004)q.unshift(point.clone());q.length=Math.min(q.length,7);
     if(q[1]&&q[0].distanceToSquared(q[q.length-1])>.12&&q[0].distanceToSquared(q[q.length-1])<30){c.lineCap='round';c.strokeStyle=colors[id];
       for(let i=1;i<q.length;i++){const [p0,p1]=this.project(q[i-1].x,q[i-1].y,q[i-1].z),[s0,s1]=this.project(q[i].x,q[i].y,q[i].z);c.globalAlpha=.24*k*(1-i/7);c.lineWidth=max(1,h*.7*(1-i/8));c.beginPath();c.moveTo(p0,p1);c.lineTo(s0,s1);c.stroke()}}
   }
 }
 c.restore()
};
window.Stage=Stage;})(THREE);
