/* Hustle City Arcade | Shared indexed cabinet mesh. Dimensions in metres.
   +Y is up, +Z faces the aisle. Only the graphic inserts change per cabinet. */
window.makeArcadeRenderer=function(canvas){
 'use strict';
 // Hold the cabinet color and depth between film frames so we can redraw
 // only the curved screens, keeping the controls in front of the glass.
 const gl=canvas.getContext('webgl',{antialias:true,alpha:true,premultipliedAlpha:true,preserveDrawingBuffer:true,powerPreference:'low-power'});
 if(!gl)return null;
 const data=[],indices=[];
 const BODY=0, STEEL=1, CHROME=2, TINT=3, STRIP=4, RUBBER=5,
       CAP=6, CRT=7, WRAP=8, SIDE=9, RED=10, BLUE=11, PEARL=12,
       CREDIT=13, FOOT=14, EMBER=15, LIGHT=16, INSERT=17;
 const pi=Math.PI,cs=Math.cos,sn=Math.sin;
 const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
 const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
 const mul=(a,s)=>a.map(x=>x*s);
 const norm=a=>mul(a,1/(Math.hypot(...a)||1));
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const basis=[[1,0,0],[0,1,0],[0,0,1]];
 function vertex(p,n,m,u,v){data.push(...p,...n,m,u,v)}
 function grid(s,t,fn){
   const start=data.length/9;
   for(let j=0;j<=t;j++)for(let i=0;i<=s;i++){
     fn(i/s,j/t);
     if(i&&j){
       let k=start+j*(s+1)+i;
       indices.push(k-s-2,k-s-1,k,k-s-2,k,k-1);
     }
   }
 }
 // Smooth bevels use shared tangent normals across the edges of each face.
 function box(x,y,z,w,h,d,m,bevel=0){
   const c=[x,y,z],half=[w/2,h/2,d/2];
   const b=Math.min(bevel,...half.map(x=>x*.87));
   const steps=b?[0,.5,1,2,2.5,3]:[0,3];
   const axis=(t,r)=>t<=1?-r+b*t:r-b*(3-t);
   for(let dim=0;dim<3;dim++)for(const dir of [-1,1]){
     const i=(dim+1)%3,j=(dim+2)%3,N=steps.length-1;
     grid(N,N,(u,v)=>{
       const p=[0,0,0];p[dim]=dir*half[dim];p[i]=axis(steps[Math.round(u*N)],half[i]);p[j]=axis(steps[Math.round(v*N)],half[j]);
       const q=p.map((val,k)=>Math.max(-half[k]+b,Math.min(half[k]-b,val)));
       const normal=b?norm(sub(p,q)):mul(basis[dim],dir);
       vertex(add(c,add(q,mul(normal,b))),normal,m,u,v);
     });
   }
 }
 function tube(a,b,r,m,res=10) {
   const dir=norm(sub(b,a)),nx=norm(cross(dir,Math.abs(dir[1])>.95?basis[2]:basis[1])),ny=cross(dir,nx);
   grid(res,1,(u,v)=>{
     let n=add(mul(nx,cs(2*pi*u)),mul(ny,sn(2*pi*u)));
     vertex(add(v?b:a,mul(n,r)),n,m,u,v)
   });
 }
 function disc(x,y,z,r,h,m,forward=false,res=16){
   const base=[x,y,z],axis=forward?2:1,up=mul(basis[axis],h/2);
   const a=sub(base,up),b=add(base,up);
   tube(a,b,r,m,res);
   grid(res,1,(u,v)=>vertex(add(b,[v*r*cs(2*pi*u),forward?v*r*sn(2*pi*u):0,forward?0:v*r*sn(2*pi*u)]),basis[axis],m,u,v));
 }
 function ball(x,y,z,r,m){
   grid(24,14,(u,v)=>{
     const n=[sn(v*pi)*sn(u*pi*2),cs(v*pi),sn(v*pi)*cs(u*pi*2)];
     vertex(add([x,y,z],mul(n,r)),n,m,u,v)
   })
 }
 function graphic(m,w,y1,y2,z1,z2,bulge=0){
   const h=y2-y1,dz=z2-z1;
   grid(bulge?24:1,bulge?16:1,(u,v)=>{
     const x=2*u-1,y=2*v-1;
     const bump=bulge*(1-x*x)*(1-y*y);
     const normal=norm([4*bulge*x*(1-y*y)/w,(-dz+4*bulge*y*(1-x*x))/h,1]);
     vertex([w*(u-.5),y1+h*v,z1+v*dz+bump],normal,m,u,1-v);
   });
 }
 // Cabinet core, weight-bearing pedestal and recessed coin door.
 box(0,.063,-.365,.893,.123,.744,RUBBER,.018);
 box(0,.115,-.373,.93,.058,.756,STEEL,.012);
 box(0,.493,-.397,.89,.746,.69,BODY,.02);
 box(0,1.382,-.534,.88,1.045,.42,BODY);
 box(0,.502,-.045,.876,.784,.048,STEEL,.012);
 graphic(WRAP,.842,.132,.87,-.019,-.019);
 box(0,.627,-.004,.213,.306,.05,RUBBER,.012);
 box(0,.627,.021,.195,.285,.023,STEEL,.009);
 box(0,.627,.035,.179,.268,.014,BODY,.006);
 for(const s of [-1,1]){
   const x=s*.040;
   box(x,.688,.046,.063,.088,.028,CHROME,.006);
   box(x,.69,.063,.05,.072,.014,CREDIT,.006);
   box(x,.693,.071,.008,.049,.006,RUBBER);
   box(x,.551,.047,.066,.061,.026,RUBBER,.004);
   box(x,.549,.061,.05,.023,.01,STEEL);
   for(const y of [.51,.744])disc(.079*s,y,.043,.006,.006,CHROME,true,10);
   for(const y of [.158,.846])disc(.40*s,y,-.017,.006,.005,CHROME,true,10)
 }
 disc(0,.61,.045,.013,.009,CHROME,true);box(0,.61,.051,.004,.014,.004,RUBBER);
 // Profile of a laminated side cheek. Metal channel with a luminous inlay.
 const outline=[ [.026,-.746],[1.8,-.746],[1.988,-.625],[2.006,-.59],[2.006,.062],[1.978,.092],[1.75,.092],[1.677,-.072],[1.59,-.112],[1.141,-.02],[1.073,.202],[1.043,.226],[.94,.226],[.894,.185],[.834,.03],[.026,.03] ];
 for(const s of [-1,1]){
   const X=.475*s;
   const pt=(x,i)=>[x,...outline[i%outline.length]];
   for(let i=0;i<outline.length;i++){
     const a=pt(X,i),b=pt(X,i+1),c=pt(.437*s,i),d=pt(.437*s,i+1);
     const n=norm(cross([1,0,0],sub(b,a)));
     grid(1,1,(u,v)=>vertex(u?(v?b:a):(v?d:c),n,STEEL,u,v));
     for(const side of [true,false]){
       const xi=side?X:.437*s, normal=[side?s:-s,0,0];
       const k=data.length/9;
       for(const p of [[xi,1,-.436],pt(xi,i),pt(xi,i+1)])
         vertex(p,normal,side?SIDE:BODY, (p[2]+.76)/1.01,1-(p[1]-.03)/1.98);
       indices.push(k,k+1,k+2)
     }
     tube(a,b,.008,TINT,7);tube(c,d,.0075,CHROME,7);
     if(i>=3&&i<=14)tube(pt(.463*s,i),pt(.463*s,i+1),.006,STRIP,8);
   }
 }
 // Recessed monitor, backlit marquee and speaker grills.
 box(0,1.857,-.232,.899,.288,.559,BODY,.019);
 box(0,1.862,.052,.882,.264,.042,CHROME,.012);
 box(0,1.862,.072,.871,.251,.021,STEEL,.009);
 graphic(CAP,.847,1.751,1.974,.085,.085,.004);
 for(const y of [1.731,1.989])box(0,y,.075,.86,.006,.009,STRIP);
 box(0,1.39,-.246,.877,.664,.232,BODY,.018);
 for(const s of [-1,1]){
   tube([s*.412,1.131,-.026],[s*.412,1.67,-.133],.013,STEEL);
   tube([s*.425,1.139,-.025],[s*.425,1.668,-.135],.003,TINT);
 }
 graphic(BODY,.862,1.072,1.697,-.02,-.154);
 graphic(STEEL,.824,1.137,1.67,-.027,-.139);
 graphic(RUBBER,.813,1.142,1.665,-.024,-.136);
 const firstCRT=indices.length;
 graphic(CRT,.798,1.154,1.652,-.022,-.128,.029);
 const countCRT=indices.length-firstCRT;
 for(const s of [-1,1])for(let i=0;i<11;i++)box(s*(.243+i*.014),1.107,-.014,.008,.028,.008,RUBBER);
 for(let i=-3;i<=3;i++)box(i*.016,1.106,-.015,.009,.009,.009,i===0?LIGHT:STRIP);
 // Overhanging control deck and its shadow line.
 box(0,.983,-.035,.896,.161,.49,STEEL,.029);
 box(0,1.053,.055,.885,.037,.335,BODY,.011);
 box(0,.99,.208,.859,.088,.011,BODY,.004);
 box(0,1.034,.212,.867,.013,.012,CHROME,.005);
 box(0,.948,.213,.869,.009,.01,STRIP);
 box(0,.9,.075,.884,.069,.21,BODY,.009);
 for(let k=-20;k<=20;k++)box(k*.0195,.899,.18,.011,.053,.011,STEEL);
 box(0,.864,.133,.815,.008,.013,EMBER);
 for(const s of [-1,1]){
   const x=s*.212-.095,z=.079;
   disc(x,1.073,z,.067,.008,CHROME);disc(x,1.079,z,.061,.008,STRIP);
   disc(x,1.087,z,.052,.014,RUBBER);disc(x,1.097,z,.031,.016,STEEL);
   disc(x,1.135,z,.011,.104,CHROME);ball(x,1.199,z,.041,s===1?BLUE:RED);
   for(let i=0;i<3;i++)for(let row=0;row<2;row++){
     const q=x+.101+i*.064,t=z+.06-row*.077-(i===1?.014:0);
     disc(q,1.076,t,.029,.011,RUBBER);
     disc(q,1.082,t,.026,.006,CHROME);
     disc(q,1.09,t,.023,.011,[RED,BLUE,PEARL][(i+row)%3])
   }
   disc(x-.065,1.084,-.045,.016,.023,PEARL);
 }
 grid(1,1,(u,v)=>vertex([(u-.5)*1.55,.001,(v-.5)*1.6-.34],[0,1,0],FOOT,u,v));
 if(data.length/9>=65536)throw Error('Cabinet vertex count exceeded.');
 const vs=`
 attribute vec3 pos;
 attribute vec3 normal;
 attribute vec3 layer;
 uniform vec4 pose;
 uniform vec4 lens;
 uniform float mirror;
 varying vec3 local,world,norm,kind;
 varying float gap;
 void main(){
   local=pos;
   float s=sin(pose.y), c=cos(pose.y), distance=4.8;
   mat3 R=mat3(c,0.,-s, 0.,1.,0., s,0.,c);
   vec3 p=R*(pos+vec3(0,0,.21))-vec3(0,0,.21);
   p.y *= mirror;
   // Set the machines farther up the aisle as they leave the centre.
   float plane=distance/pose.z;
   p.z-=plane-distance;
   p.x+=pose.x/pose.z;
   float w=(distance-p.z)/distance;
   norm=R*normal;
   world=p; kind=layer;
   gap=abs(pos.y);
   gl_Position=vec4(p.x*lens.x, (p.y-1.38)*lens.y*0.946 + (.38*lens.y+lens.z)*w,
     (distance-p.z-4.8)*.20,w);
 }`;
 const fs=`
 precision highp float;
 uniform sampler2D atlas;
 uniform sampler2D scene;
 uniform bool playing;
 uniform vec3 accent;
 uniform vec4 pose;
 uniform vec4 lens;
 uniform float mirror;
 varying vec3 local,world,norm,kind;
 varying float gap;
 float sat(float v){return clamp(v,0.,1.);}
 float bar(float x,float t,float width){
   float d=(x-t)/width;return 1./(1.+d*d);
 }
 vec3 room(vec3 r){
   // Reflection of the long light bars over the aisle and the opposing games.
   float x=r.x+.23*r.y;
   vec3 base=vec3(.018,.038,.080)+vec3(.13,.19,.26)*max(0.,r.y);
   base+=vec3(.50,.78,1.)*bar(x,-.63,.049);
   base+=vec3(.20,.55,1.)*bar(x,.57,.03);
   base+=vec3(1.,.16,.065)*bar(x,.77,.038);
   base+=vec3(.86,.94,1.)*(bar(r.y,.67,.025)+.35*bar(r.y,-.22,.018));
   base+=accent*(.22*bar(x,.04,.13)+.58*bar(r.y,-.70,.043));
   return base;
 }
 float specular(vec3 n,vec3 v,vec3 light,float power){
   return pow(max(dot(n,normalize(light+v)),0.),power);
 }
 float insetEdge(vec2 uv){
   vec2 i=min(uv,1.-uv);return min(i.x,i.y);
 }
 vec3 paint(vec2 uv, float y, float h){
    return texture2D(atlas,vec2(.004+.992*uv.x,y+.002+(h-.004)*uv.y),-.32).rgb;
 }
 void main(){
   float m=floor(kind.x+.5);
   if(mirror<0.&&(gap>.40||m==14.))discard;
   vec2 uv=kind.yz;
   vec3 n=normalize(norm);
   vec3 eye=normalize(vec3(.16*lens.w,1.38,4.8)-world);
   vec3 L=normalize(vec3(-.53,.78,.59));
   vec3 R=normalize(vec3(.84,.38,.15));
   vec3 ref=reflect(-eye,n);
   float nv=sat(dot(n,eye));
   float fres=.041+.959*pow(1.-nv,5.);
   vec3 env=room(ref);
   float key=specular(n,eye,L,64.);
   float glow=specular(n,eye,R,42.);
   float diffuse=.24+.56*max(0.,dot(n,L))+.26*max(0.,dot(n,R));
   float shade=1.;
   if(local.y>1.09&&local.y<1.714)shade*=.48+.52*smoothstep(0.,.18,1.714-local.y);
   if(local.y<.87)shade*=.52+.48*smoothstep(0.,.22,.87-local.y);
   vec3 c=vec3(.052,.067,.109);
   if(m==14.){
     vec2 d=(uv-.5)*2.;
     float fall=1.-smoothstep(.4,.99,length(d));
     float ring=bar(length(vec2(d.x*1.18,d.y)),.69,.14);
     vec3 tint=.26*accent*ring;
     gl_FragColor=vec4(tint,.82*fall);return;
   }else if(m==7.||m==6.){
     float glass=m==7.?.026:.009;
     // The art is behind the glass. Trace a ray into the cover, offsetting
     // the luminous layer at its physical depth and sampling its reflected light.
     vec3 ray=refract(-eye,n,1./1.52);
     vec2 xy=vec2(dot(ray,vec3(cos(pose.y),0.,-sin(pose.y))),-ray.y);
     vec2 q=clamp(uv+glass*(xy+vec2(eye.x,-eye.y)),.001,.999);
     float bevel=insetEdge(uv);
     if(m==7.){
       c=playing?texture2D(scene,q).rgb:paint(q,.125,.3125);
       c=pow(c,vec3(.915))*(.987+.013*sin(q.y*915.));
       c*=.59+.41*smoothstep(.0,.047,bevel);
       c+=vec3(.027,.041,.06)*bar(uv.x+uv.y*.52,.46+lens.w*.073,.13);
       c+=.075*accent*bar(uv.y,.0,.063);
     }else{
       c=paint(q,0.,.125);
       c=pow(c,vec3(.915))*(.91+.17*sin(q.y*3.1416));
       c+=.06*accent*(bar(q.y,.0,.12)+bar(q.y,1.,.15));
       c*=.82+.18*smoothstep(0.,.033,bevel);
     }
     c+=env*(fres+.073)+vec3(.052*key+.042*glow);
     c+=.075*vec3(.55,.87,1.)*bar(ref.x+.25*ref.y,-.12,.023);
   }else if(m==8.||m==9.){
     vec2 q=m==9.?vec2(.23+.54*uv.x,.03+.94*uv.y):uv;
     c=paint(q,.4375,.5);
     if(m==8.){
       vec2 casing=abs(uv-vec2(.507,.343))-vec2(.13,.21);
       float occlusion=smoothstep(-.008,.075,length(max(casing,0.)));
       c*=mix(.42,1.,occlusion)*(.73+.23*sin(q.y*3.1416));
       c*=.69+.31*smoothstep(.0,.042,insetEdge(uv));
       c+=.135*accent*bar(q.y,.0,.094);
       c+=vec3(.04,.07,.105)*bar(q.x+.18*q.y,.31+.6*ref.x,.06);
     }else c*=.63+.27*diffuse;
     c+=env*(.04+.34*fres);
   }else if(m==4.||m==15.||m==16.){
     c=m==16.?vec3(.80,.93,1.):mix(accent,vec3(1.),m==4.?.26:.45);
   }else if(m==13.){
     c=vec3(1.,.21,.035)+.6*env;
   }else if(m==2.){
     c=.06+.76*env+vec3(.55*key+.42*glow);
   }else if(m==5.){
     c=vec3(.021,.024,.034)*diffuse+.025*env;
   }else{
     if(m==1.)c=vec3(.22,.27,.35);
     if(m==3.)c=accent*.78;
     if(m==10.)c=vec3(.97,.048,.024);
     if(m==11.)c=vec3(.015,.30,1.);
     if(m==12.)c=vec3(.95,.93,.79);
     c*=diffuse*shade;
     c+=env*(.088+.42*fres+(m==1.?.19:.0));
     c+=vec3(.5,.76,1.)*key*.67+mix(vec3(1.),accent,.4)*glow*.55;
     if(m>=10.)c+=vec3(.87*specular(n,eye,L,130.));
     if(local.y>.86&&local.y<1.11)c+=accent*(bar(local.y,.95,.016)*.2+bar(local.y,1.06,.024)*.14);
     if(local.y>1.70)c+=accent*.10*bar(local.y,1.86,.10);
     if(local.y<.84)c+=vec3(.87,.105,.04)*bar(abs(local.x),.04,.035)*bar(local.y,.693,.058);
   }
   c*=pose.w;
   if(mirror<0.){
     float opacity=.26*(1.-smoothstep(0.,.33,gap));
     gl_FragColor=vec4(c*opacity,opacity);
   }else gl_FragColor=vec4(c,1.);
 }`;
 function shader(type,src){
   const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);
   if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));return sh;
 }
 const program=gl.createProgram();
 gl.attachShader(program,shader(gl.VERTEX_SHADER,vs));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fs));gl.linkProgram(program);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 gl.useProgram(program);
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
 gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW);
 ['pos','normal','layer'].forEach((key,i)=>{
   const k=gl.getAttribLocation(program,key);gl.enableVertexAttribArray(k);gl.vertexAttribPointer(k,3,gl.FLOAT,false,36,12*i);
 });
 const loc=name=>gl.getUniformLocation(program,name);
 const pose=loc('pose'),accent=loc('accent'),lens=loc('lens'),mirror=loc('mirror');
 const cache=new Map();
 const playing=loc('playing');
 gl.uniform1i(loc('scene'),1);
 gl.uniform1i(loc('atlas'),0);
 const frames=new Map();
 let poseKey='';
 function movie(v){
   let frame=frames.get(v);
   if(!frame){
     frame={texture:gl.createTexture(),time:-1};
     frames.set(v,frame);
   }
   gl.activeTexture(gl.TEXTURE1);
   gl.bindTexture(gl.TEXTURE_2D,frame.texture);
   if(frame.time<0){
     gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
     gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
     gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
     gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
   }
   if(frame.time!==v.currentTime){
     gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,v);
     frame.time=v.currentTime;
   }
   gl.activeTexture(gl.TEXTURE0);
 }
 const aniso=gl.getExtension('EXT_texture_filter_anisotropic');
 const filtering=aniso?Math.min(4,gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)):1;
 gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
 gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
 gl.clearColor(0,0,0,0);
 function texture(image){
   if(!cache.has(image.src)){
     const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
     gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
     gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
     gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
     if(aniso)gl.texParameterf(gl.TEXTURE_2D,aniso.TEXTURE_MAX_ANISOTROPY_EXT,filtering);
     gl.generateMipmap(gl.TEXTURE_2D);cache.set(image.src,t);
   }
   const t=cache.get(image.src);cache.delete(image.src);cache.set(image.src,t);
   if(cache.size>9){const key=cache.keys().next().value;gl.deleteTexture(cache.get(key));cache.delete(key)}
   return t;
 }
 return (items,w,h,size,off,tilt)=>{
   if(gl.isContextLost()||!w||!h)return false;
   const scale=Math.min(window.devicePixelRatio||1,2.25,Math.sqrt(1650000/(w*h)));
   const ww=Math.round(w*scale),hh=Math.round(h*scale);
   if(canvas.width!==ww||canvas.height!==hh){canvas.width=ww;canvas.height=hh;gl.viewport(0,0,ww,hh);poseKey=''}
   const key=[size,w,h,off,tilt,...items.map(m=>[m.image.src,m.x,m.scale,m.yaw,m.light,!!m.movie].join('/'))].join('|');
   const full=key!==poseKey;
   poseKey=key;
   if(full)gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   for(const [v,frame] of frames)if(!items.some(m=>m.movie===v)){
     gl.deleteTexture(frame.texture);frames.delete(v);
   }
   gl.uniform4f(lens,size/w,size/h,off,tilt);
   for(const pass of full?[-1,1]:[1]){
     gl.uniform1f(mirror,pass);
     if(full&&pass===1)gl.clear(gl.DEPTH_BUFFER_BIT);
     for(const model of items){
       if(!full&&!model.movie)continue;
       const base=texture(model.image);
       gl.bindTexture(gl.TEXTURE_2D,base);
       if(model.movie&&pass===1){
         movie(model.movie);gl.uniform1i(playing,1);
       }else{
         gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,base);
         gl.activeTexture(gl.TEXTURE0);gl.uniform1i(playing,0);
       }
       gl.uniform4f(pose,model.x,model.yaw,model.scale,model.light);
       gl.uniform3fv(accent,model.rgb);
       gl.drawElements(gl.TRIANGLES,full?indices.length:countCRT,gl.UNSIGNED_SHORT,full?0:firstCRT*2);
     }
   }
   return true;
 };
};
