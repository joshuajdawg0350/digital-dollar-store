'use strict';
// Things the campaign puts on the map: gates, gun cases, switches, fuel drums, the Repo Truck, the gunship, watcher drones, a marksman's aim line,
// and the marks that show where to go. Lit and shadowed like everything else.
const Props=(()=>{
const {clamp,wrap,gates,place,arms}=Ops,V=Visual.api,hooks=V.hooks,{sin,cos,hypot,atan2,PI,max,min,abs,random}=Math,{euler,mul,T,at}=Crew;
const GOLD=[1,.86,.45],GREEN=[.35,1,.62],sg=()=>random()*2-1;
const grow=(m,x,y=x,z=x)=>{for(let k=0;k<3;k++){m[k]*=x;m[4+k]*=y;m[8+k]*=z}return m};
const about=(p,r)=>mul(mul(T(p[0],p[1],p[2]),r),T(-p[0],-p[1],-p[2])); // turn a part round its own pivot
// a switch cabinet stands against whatever is nearest to its spot and faces it
const stands=new WeakMap();
function stand(q){let s=stands.get(q);if(s)return s;let best=null,bd=9;for(let k=0;k<16;k++){const a=k*PI/8;for(let d=.5;d<2;d+=.12)if(Ops.blocked(q.x+sin(a)*d,q.z+cos(a)*d,.05)){if(d<bd){bd=d;best=a}break}}const a=best??atan2(q.x,q.z),d=clamp(bd-.24,.75,1.15);s={x:q.x+sin(a)*d,z:q.z+cos(a)*d,a};stands.set(q,s);return s}
const list=[],statics=new WeakMap();let LT=0,lastGame;
function model(q,a){
 let m=statics.get(q);if(!m){m=euler(q.x,0,q.z,a,0,0);statics.set(q,m)}return m
}
function gather(g,dt=0){ // everything solid this frame: [model, matrix, parts, tint, sort x, sort z]
 list.length=0;const c=g.city;if(!c)return;const t=g.time;
 gates.forEach((q,i)=>{const k=c.lift?c.lift[i]:q.shut?1:0;if(k<.02)return;const lx=q.w>q.d,w=lx?q.w:q.d;list.push(['shutter',grow(euler(q.x,q.h*(1-k)+.01,q.z,lx?0:PI/2,0,0),w/1.5*.97,q.h*k/.76,4),null,null,q.x,1.4,q.z])});
 for(const q of c.cases)if(!q.gone)list.push(['arms',model(q,0),null,q.hurt>0?[1,.9,.7,q.hurt*.5]:null,q.x,.5,q.z]);
 for(const q of c.drums)if(!q.gone)list.push(['drum',model(q,q.x*3+q.z),null,q.hurt>0?[1,.8,.5,q.hurt*.6]:null,q.x,.5,q.z]);
 for(const q of c.spots){const s=stand(q);list.push(['panel',model(s,s.a),{2:about([.22,1.02,-.22],euler(0,0,0,0,q.done?2.2:q.k*1.6,0))},null,s.x,1,s.z])}
 for(const r of g.rigs){r.sx??=r.x;r.sy??=r.y;r.sz??=r.z;const f=g.predicted!=null?1-Math.exp(-dt*11):1;r.sx+=(r.x-r.sx)*f;r.sy+=(r.y-r.sy)*f;r.sz+=(r.z-r.sz)*f;const tint=r.hurt>0?[1,.9,.75,r.hurt*.4]:null;
  if(r.kind==='truck'){const y=euler(0,0,-.05,wrap(r.tur-r.a),0,0),turn=mul(y,T(0,0,.05));list.push(['apc',grow(euler(r.sx,0,r.sz,r.a,0,r.hp<=0?.05:0),4),{2:turn,5:turn,3:mul(turn,about([0,.565,.1],euler(0,0,0,0,-(r.pit||0),0)))},tint,r.sx,1.4,r.sz])}
  else if(r.kind==='gunship'){const lean=clamp(hypot(r.vx||0,r.vz||0)*.02,0,.22);list.push(['heli',grow(euler(r.sx,r.sy,r.sz,r.a,-lean-.08,sin(t*.9)*.06),2.6),{2:euler(0,.40,0,t*26,0,0),3:mul(T(.03,.27,-1.42),euler(0,0,0,0,t*38,0))},tint,r.sx,3,r.sz])}
  else{const k={};[[1,1],[-1,1],[1,-1],[-1,-1]].forEach(([a,b],i)=>k[i+1]=about([a*.33,0,b*.33],euler(0,0,0,t*(40+i)*(i%2?1:-1),0,0)));list.push(['drone',euler(r.sx,r.sy,r.sz,r.a,-.12,sin(t*2+r.sx)*.08),k,tint,r.sx,2,r.sz])}}
}
hooks.solid.push({draw(c,g){if(!list.length)return;const gl=V.gl,q=Crew.begin(c.VP);gl.disable(gl.CULL_FACE);for(const[n,m,parts,tint,x,y,z]of list){const f=(m[12]-c.x)*c.f[0]+(m[14]-c.z)*c.f[2],d=hypot(m[12]-c.x,m[14]-c.z);if(f<-7)continue;{const e=place.half-.5;Crew.light(q,clamp(x,-e,e),y,clamp(z,-e,e))}gl.uniform4f(q.uTint,...(tint||[0,0,0,0]));Crew.draw(q,n,m,{far:n!=='shutter'&&d>(V.tier<2?9:22),parts})}gl.uniform4f(q.uTint,0,0,0,0);gl.enable(gl.CULL_FACE)}});
hooks.cast.push(M=>{if(!list.length)return;const gl=V.gl,q=V.use(V.U.p.gearDepth);gl.uniformMatrix4fv(q.uVP,false,M);gl.bindVertexArray(Crew.G.vao);for(const[n,m,parts]of list)Crew.draw(q,n,m,{far:n!=='shutter',parts})});
hooks.mirror.push(c=>{if(!list.length)return;const gl=V.gl,q=Crew.begin(c.VP);gl.disable(gl.CULL_FACE);for(const[n,m,parts,,x,y,z]of list){if(hypot(m[12]-c.x,m[14]-c.z)>16)continue;Crew.light(q,x,y,z);Crew.draw(q,n,m,{far:n!=='shutter',parts})}gl.enable(gl.CULL_FACE)});
// ------------------------------------------------------------------ light, smoke and noise around them
const seen=new WeakSet(),continuous=new WeakMap(),spark=(x,y,z,n,c,v)=>{for(let i=0;i<n;i++)FX.glow({x,y,z,vx:sg()*v,vy:random()*v*.8,vz:sg()*v,s:.006,st:.02,life:.15+random()*.35,c,I:5,drag:2,grav:9.8,hit:1,k:FX.CELL.spark})};
function renew(key,kind,make){
 let fx=continuous.get(key);if(!fx){fx={};continuous.set(key,fx)}
 if(fx[kind])fx[kind].t=fx[kind].life;
 fx[kind]=make()
}
hooks.prep.push(g=>{
 const t=g.time,dt=lastGame===g?clamp(Crew.advance.fixed??(t-LT),0,.1):0;lastGame=g;LT=t;const c=g.city;
 if(c){
  for(const L of[c.cases,c.drums])for(const q of L)if(q.hurt>0)q.hurt=max(0,q.hurt-dt*5);
  if(g.predicted!=null){
   for(const q of g.rigs)if(q.hurt>0)q.hurt=max(0,q.hurt-dt*4);
   gates.forEach((q,i)=>{c.lift[i]+=clamp((q.shut?1:0)-c.lift[i],-dt*.55,dt*1.6)})
  }
 }
 gather(g,dt);if(!c)return;
 for(const e of g.ev){if(seen.has(e))continue;seen.add(e);if(t-e.at>.4)continue;
  if(e.type==='rshot'){const F=[sin(e.a)*cos(e.e),sin(e.e),cos(e.a)*cos(e.e)];FX.muzzleFX([e.x,e.y,e.z],F,e.w,1.25);FX.flashLight(e.x+F[0]*.2,e.y,e.z+F[2]*.2,10,[1,.7,.36],13,.07)}
  else if(e.type==='imp'&&e.loose)spark(e.x+e.nx*.03,e.y+e.ny*.03,e.z+e.nz*.03,16,[1.7,.95,.35],7);
  else if(e.type==='gate'){for(let i=0;i<14;i++)FX.puff({x:e.x+sg()*2.4,y:.15+random()*.4,z:e.z+sg()*2.4,vx:sg()*.6,vy:.4,vz:sg()*.6,s:.25,g:.8,life:1.4,a:.3,c:[.42,.40,.38]})}}
 // switches: a small lamp, amber until thrown
 if(((t*7)|0)!==((t-dt)*7|0))for(const q of c.spots){const s=stand(q),x=s.x+cos(s.a)*.22-sin(s.a)*.24,z=s.z-sin(s.a)*.22-cos(s.a)*.24;FX.glow({x,y:1.46,z,s:.16,life:.2,c:q.done?[.4,1.4,.7]:[1.6,1.05,.3],I:(q.done||sin(t*6)>0?1:.35)*1.1,k:FX.CELL.glow})}
 for(const q of c.spots)if(!q.done&&q.k>0&&q.k<1&&random()<dt*22){const s=stand(q);spark(s.x-sin(s.a)*.3,1.2,s.z-cos(s.a)*.3,1,[.5,.85,1.7],2.4)}
 for(const r of g.rigs){const f=r.hp/r.max;if(r.boss&&f<.5&&random()<dt*(f<=0?26:12*(1-f)))FX.puff({x:r.sx+sg()*.8,y:(r.kind==='truck'?2:r.sy)+random()*.4,z:r.sz+sg()*.8,vx:sg()*.4,vy:1.1,vz:sg()*.4,s:.35,g:.9,life:1.8,a:.55,c:[.16,.155,.15],em:f<.2?.8:0});
  if(r.kind==='truck'&&r.mode!=='fall'){const s=sin(r.a),k=cos(r.a);V.addLight(r.sx+s*4,1,r.sz+k*4,9,[1,.95,.82],3.2,true);if(r.mode==='drive'){
   r.dust=(r.dust||0)+dt*120;while(r.dust>=1){r.dust--;FX.puff({x:r.sx-s*3+sg(),y:.2,z:r.sz-k*3+sg(),vy:.4,s:.3,g:1,life:1,a:.3,c:[.42,.40,.38]})}
  }}
  if(r.kind==='gunship'&&r.mode!=='fall'){V.addLight(r.sx+sin(r.a)*3,max(1.2,r.sy-4),r.sz+cos(r.a)*3,12,[.85,.95,1],2.6,false);if(sin(t*9)>.4)renew(r,'lamp',()=>FX.glow({x:r.sx,y:r.sy-1,z:r.sz,s:.5,life:.03,c:[1.6,.3,.2],I:1.6,k:FX.CELL.glow}));if(r.sy<14&&random()<dt*9)FX.puff({x:r.sx+sg()*4,y:.15,z:r.sz+sg()*4,vx:sg()*4,vy:.3,vz:sg()*4,s:.3,g:1.4,life:.9,a:.14,c:[.5,.52,.55]})}
  if(r.kind==='drone'&&r.hp>0)renew(r,'lamp',()=>FX.glow({x:r.sx+sin(r.a)*.26,y:r.sy,z:r.sz+cos(r.a)*.26,s:.11,life:.03,c:[1.3,1.4,1.6],I:1.6,k:FX.CELL.glow}))}
 // the thin line before a marksman fires
 for(const p of g.players)if(p.crew&&p.laser>0&&!p.dead&&!p.away){const s=Crew.st[p.id];if(!s.P.pel)continue;const a=at(s.gun,Crew.gear.eclipse.a.muzzle),d=[sin(p.a)*cos(p.pitch),sin(p.pitch),cos(p.a)*cos(p.pitch)],h=Ops.trace(a[0],a[1],a[2],d[0],d[1],d[2],60),L=h?h.t:60,b=[a[0]+d[0]*L,a[1]+d[1]*L,a[2]+d[2]*L];renew(p,'beam',()=>{const beam={a,b,t:0,life:.02,c:[1.5*(.25+p.laser*.75),.28*p.laser,.22*p.laser],thin:1};FX.trails.push(beam);return beam});
  renew(p,'dot',()=>FX.glow({x:b[0]-d[0]*.03,y:b[1]-d[1]*.03,z:b[2]-d[2]*.03,s:.05+.05*p.laser,life:.03,c:[1.8,.35,.25],I:2,k:FX.CELL.glow}));
  if(p.laser>.75)renew(p,'muzzle',()=>FX.glow({x:a[0],y:a[1],z:a[2],s:.3*p.laser,life:.03,c:[1.7,1.2,1],I:1.6,k:FX.CELL.star}))}
});
// ------------------------------------------------------------------ rings on the ground: where to stand, what to break, who needs help
function marks(g,me,mk){
 const c=g.city;if(!c||!c.s||c.state!=='play')return;const s=c.s,p=.7+.3*sin(g.time*3.4);
 if(s.do==='use')for(const q of c.spots)mk(q.x,q.z,1.55,q.done?GREEN:GOLD,q.done?.35:.95*p,0,1);
 if(s.do==='go'||s.do==='hold')mk(s.at[0],s.at[1],s.at[2],c.near?GREEN:GOLD,.95*p,0,1,.04);
 if(s.do==='wreck')for(const q of c.cases)if(!q.gone)mk(q.x,q.z,1.2,GOLD,.8*p,0,1);
 for(const o of g.players)if(o.id<4&&!o.away&&o.dead&&o!==me)mk(o.x,o.z,1.7,Crew.rgb(o),.95*p,0,1);
}
// a tall soft column of light on the place to reach
function beam(g){const c=g.city;if(!c||!c.s||c.state!=='play')return null;const s=c.s;if(s.do==='go'||s.do==='hold')return[{x:s.at[0],z:s.at[1],r:s.at[2]*.95,c:GOLD}];if(s.do==='use')return c.spots.filter(q=>!q.done).map(q=>({x:q.x,z:q.z,r:1.1,c:GOLD}));return null}
return{marks,beam,stand,gather,get list(){return list}}
})();

// The ladders, tower trusses, decks and shields are a single static batch per district.
(()=>{
 const V=Visual.api,{hooks}=V;
 let vao,buf,count=0;
 function build(){
  const gl=V.gl,vertices=[];
  if(vao){gl.deleteVertexArray(vao);gl.deleteBuffer(buf)}
  for(const {x,y,z,w,h,d,angle,style} of Ops.steel){
   const c=Math.cos(angle),s=Math.sin(angle),dim=[w,h,d];
   for(let ax=0;ax<3;ax++)for(const sign of[-1,1]){
    const m=[0,0,0],n=[0,0,0];n[ax]=sign;m[ax]=sign*dim[ax]*.5;
    const i=(ax+1)%3,j=(ax+2)%3;
    for(const corner of[0,1,3,0,3,2]){
     m[i]=(corner&1?.5:-.5)*dim[i];m[j]=(corner&2?.5:-.5)*dim[j]*sign;
     vertices.push(x+m[0]*c-m[1]*s,y+m[0]*s+m[1]*c,z+m[2],
                   n[0]*c-n[1]*s,n[0]*s+n[1]*c,n[2],style,m[i],m[j],dim[i]*.5,dim[j]*.5)
    }
   }
  }
  count=vertices.length/11;
  vao=gl.createVertexArray();buf=gl.createBuffer();
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buf);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);
  for(const[i,n,o]of[[0,3,0],[1,3,12],[2,1,24],[3,4,28]]){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,44,o)}
  gl.bindVertexArray(null)
 }
 const base='layout(location=0) in vec3 aPos;uniform mat4 uVP;\n';
 function programs(api,U){
  U.catwalkZ=V.prog(base+'void main(){gl_Position=uVP*vec4(aPos,1.);}','void main(){}',{},'catwalkZ');
  U.catwalk=V.prog(base+`
  layout(location=1) in vec3 aNormal;layout(location=2) in float aStyle;layout(location=3) in vec4 aBox;out vec4 vB;
  out vec3 w,N;flat out float style;
  void main(){w=aPos;N=aNormal;style=aStyle;vB=aBox;gl_Position=uVP*vec4(w,1.);}
  `,V.FRAME+V.TONE+V.LIGHT+`
  in vec3 w,N;in vec4 vB;flat in float style;out vec4 o;uniform samplerCube uEnv;
  float hs(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1.,0.)),f.x),mix(hs(i+vec2(0.,1.)),hs(i+1.),f.x),f.y);}
  void main(){
   vec3 n=normalize(N),V=normalize(cam.xyz-w);
   vec2 uv=abs(n.y)>.8?w.xz:abs(n.x)>.5?w.zy:w.xy;
   vec2 d=uv*vec2(6.,9.),p=fract(d)-.5;
   float fade=1.-smoothstep(.19,.60,max(fwidth(d.x),fwidth(d.y)));
   float tread=1.-smoothstep(.32,.45,abs(p.x)+abs(p.y)*2.);
   float seam=smoothstep(.472,.50,max(abs(fract(uv.x*.83)-.5),abs(fract(uv.y*.83)-.5)));
   // plate on its own frame: distance to the cut edge, bolts along the rim, worn paint, scratches
   vec3 al=style==0.?vec3(.088,.118,.148):style==1.?vec3(.150,.172,.188):style==2.?vec3(.80,.36,.028):style==4.?vec3(.26,.29,.30):vec3(.135,.160,.180);
   vec2 bp=vB.xy,bh=vB.zw,e2=bh-abs(bp);float px=max(fwidth(uv.x)+fwidth(uv.y),.0006),rim=min(e2.x,e2.y),lod=1.-smoothstep(.004,.022,px),mini=min(bh.x,bh.y);
   vec3 tu=abs(n.y)>.8?vec3(1.,0.,0.):abs(n.x)>.5?vec3(0.,0.,1.):vec3(1.,0.,0.),tv=abs(n.y)>.8?vec3(0.,0.,1.):vec3(0.,1.,0.);
   float grime=ns(uv*2.3+n.xy*9.),fine=ns(uv*vec2(31.,170.)),pit=ns(uv*23.),ro=style==2.?.42:.34,raw=style==2.||style==0.?.12:.75;
   if(style<3.||style==4.){
    al*=.74+.42*grime+lod*(.16*(fine-.5));
    float wear=(1.-smoothstep(.0,.007+.012*pit,rim))*step(.012,mini);al=mix(al,vec3(.40,.43,.45),wear*.72*lod);raw=max(raw,wear*lod);ro=mix(ro,.24,wear);
    float chip=smoothstep(.70,.78,pit*.55+grime*.45)*lod;al=mix(al,vec3(.13,.052,.022),chip*.75);raw*=1.-chip;ro=mix(ro,.88,chip);
    float streak=smoothstep(.45,.95,ns(vec2(uv.x*7.,uv.y*.6)))*(1.-abs(n.y));al*=1.-.34*streak;
    if(style==0.&&mini>.16&&abs(n.y)<.8){ // shield: a pressed sheet in a raised frame, with ribs
     float fr=1.-smoothstep(.055,.055+px,rim),lip=smoothstep(.055,.062+px,rim)*(1.-smoothstep(.075,.085+px,rim));al=mix(al,al*1.55+.02,fr);al*=1.-.62*lip;
     float rib=fract(bp.y/.24+.5)-.5,rs=smoothstep(.10,.17,abs(rib))-smoothstep(.17,.24,abs(rib));al*=1.-.30*(1.-fr)*rs;n=normalize(n+tv*rs*sign(rib)*-.32*(1.-fr)*lod);
    }
    if(mini>.05&&max(bh.x,bh.y)>.2){ // bolts: heads that catch the light on one side and shade the other
     vec2 pitch=vec2(max(.30,2.*bh.x/max(1.,floor(2.*bh.x/.42))),max(.30,2.*bh.y/max(1.,floor(2.*bh.y/.42)))),in0=vec2(min(.030,mini*.5)),k;
     vec2 q=e2.x<e2.y?vec2(e2.x-in0.x,(fract(bp.y/pitch.y+.5)-.5)*pitch.y):vec2((fract(bp.x/pitch.x+.5)-.5)*pitch.x,e2.y-in0.y);float R=mini>.12?.016:.010,d0=length(q)/R;
     vec2 hx=abs(q)/R;float hexa=max(hx.x*.866+hx.y*.5,hx.y);
     float head=1.-smoothstep(1.-px/R,1.+px/R,hexa),sh=(1.-smoothstep(1.,1.9,d0))*(1.-head);al*=1.-.55*sh*lod;al=mix(al,vec3(.36,.38,.39),head*lod);raw=mix(raw,.95,head*lod);ro=mix(ro,.27,head*lod);
     vec2 sg=e2.x<e2.y?vec2(-sign(bp.x)*q.x,q.y):vec2(q.x,-sign(bp.y)*q.y);n=normalize(n+(tu*sg.x+tv*sg.y)/R*.55*head*smoothstep(.45,1.,d0)*lod);
    }
   }
   if(style==1.){
    al*=1.+fade*(tread*.52-seam*.51);
    if(abs(n.y)>.8)n=normalize(n+vec3(p.x,0.,p.y)*fade*tread*.34);
   }
   float facing=clamp(dot(n,V),0.,1.),edge=pow(1.-facing,5.);
   vec3 L=(vec3(.098,.112,.140)+min(textureLod(uEnv,n,6.5).rgb,vec3(.4))*.55)*(.82+.31*n.y),S=vec3(0.);
   float nl=max(dot(n,moon.xyz),0.);
   if(nl>0.){
    vec3 sun=moonC.rgb*moonlit(w,N)*nl;L+=sun;
    S+=sun*min(ggx(max(dot(n,normalize(moon.xyz+V)),0.),max(ro*ro,.06)),8.)*.3;
   }
   live(w,n,V,max(ro*ro,.06),L,S);
   vec3 r=textureLod(uEnv,reflect(-V,n),.6+ro*5.2).rgb;
   r=min(r/max(vec3(.02),1.02-r),vec3(1.9));
   vec3 f0=mix(vec3(.045),min(al*1.5+.08,vec3(.75)),raw);
   vec3 color=al*L*(1.-.5*raw)+(r*(1.05-.6*ro)*.8+S*1.6)*(f0+(max(vec3(1.-ro),f0)-f0)*edge);
   if(style==2.)color+=al*.05;
   if(style==3.)color+=vec3(1.38,.68,.063);
   if(style==5.)color+=vec3(2.,.054,.016)*(.83+.17*sin(cam.w*4.));
   color=haze(color,w);o=vec4(misc.w>.5?color/(1.+color):tone(color),1.);
  }`,{},'catwalk')
 }
 function draw(M,depth,mirror=false){
  if(!count)return;
  const gl=V.gl,q=V.use(depth?V.U.p.catwalkZ:V.U.p.catwalk);
  gl.uniformMatrix4fv(q.uVP,false,M);gl.bindVertexArray(vao);
  if(!depth){gl.enable(gl.CULL_FACE);gl.cullFace(mirror?gl.BACK:gl.FRONT)}
  gl.drawArrays(gl.TRIANGLES,0,count);
  if(!depth){gl.cullFace(gl.BACK);V.stats.draws++;V.stats.tris+=count/3}
 }
 hooks.init.push({setup:build,enter:build,programs});
 hooks.cast.push(M=>draw(M,true));
 hooks.solid.push({draw:c=>draw(c.VP,false)});
 hooks.mirror.push(c=>draw(c.VP,false,true));
})();
