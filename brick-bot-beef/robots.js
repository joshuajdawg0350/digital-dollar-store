/* Brick Bot Beef — articulated stud-and-plate fighters. Three r160. */
(function(T) {
  'use strict';
  const H=Math.PI/2, PI=Math.PI;
  // Shared pick order, HUD accent, panel tint, Blitz, effect and glow color.
  window.BrickRoster=[
    ['Volt','#5aecff','#0753eb','Arc Flash','Stun','#32ddff'],
    ['Inferno','#ffab41','#cc1b21','Meteor Fist','Launch','#ff912f'],
    ['Vex','#68ffdb','#7022b5','Vortex','Spin','#52f9d9'],
    ['Titan','#d9ff43','#dc7800','Quake','Bounce','#dcff69'],
    ['Tusk','#b8ff49','#387405','Stampede','Ram','#ff981a'],
    ['Rift','#ff79bd','#aa0b54','Split Sky','Lift','#ff3394'],
    ['Kraken','#58fff2','#006474','Undertow','Pull','#39fbe1'],
    ['Glacier','#a9ecff','#1f5f9c','Icebreaker','Freeze','#8fe6ff'],
    ['Stinger','#ffe22e','#3a3208','Needle Rush','Sting','#ffe94a'],
    ['Static','#c79bff','#47506b','Dead Channel','Shock','#9dffb0'],
    ['Shogun','#ffcf5c','#14256b','Rising Sun','Cleave','#ffb52e'],
    ['Kingpin','#ffd34d','#26222c','Final Notice','Crush','#ff3b30']
  ];
  // Main shell, shade, raised panels, trim, warning paint, optics, dark ABS, light ABS, steel.
  const palettes=[
    [0x0d37a2,0x071c56,0x1654c4,0xf1efe9,0xb9d5df,0x00d6ff,0x111720,0x303742,0xa2acba],
    [0xbc1018,0x74090f,0xe72120,0x222c36,0xee9b18,0xff6700,0x1d1e29,0x403944,0x9e928d],
    [0x6720af,0x341454,0x9944fc,0x09ac95,0xb682ea,0x00fac2,0x17182a,0x393751,0x8c87ad],
    [0xf39304,0xad4900,0xffbe06,0x262e3b,0x0c1826,0xbcff20,0x161c27,0x3e4858,0x99a9b8],
    [0x76bf11,0x325607,0xb1ef23,0xffe8b0,0xffaf12,0xff5304,0x17211d,0x354135,0xabb7a9],
    [0xd0085a,0x52072d,0xff277e,0x171731,0xf2e2ef,0xff1686,0x0d1120,0x352d48,0xa69caf],
    [0x067f86,0x063a4b,0x16b8b1,0xbe6329,0xffb541,0x20ffeb,0x102433,0x2b5262,0xa0c2c6],
    [0xdcecf7,0x3a78b8,0x8fd0f2,0x2f6fb4,0x9fe6ff,0x35c9ff,0x16283f,0x3b5672,0xb9cfe0],
    [0xf7c60a,0x1d1b14,0xffdd33,0x17161a,0xffffff,0xff3a1f,0x141318,0x3a3630,0xa9a594],
    [0x6b7488,0x3a4156,0x8e97ad,0xe8743b,0x49d17c,0x6dffa0,0x171a24,0x394054,0xb3bac9],
    [0x16297a,0x0b1545,0x2a46b8,0xe0a92e,0xd3262f,0xffb52e,0x12141f,0x2f3650,0xbfae7a],
    [0x26232d,0x120f17,0x3b3645,0xe5ae2c,0xffd76a,0xff2a1f,0x0c0a10,0x2c2833,0xb8a77c]
  ];
  const geometryCache=palettes.map(()=>[]), colors=new Map();
  function color(c){
    if(!colors.has(c)) colors.set(c,new T.Color(c));
    return colors.get(c);
  }
  function plastic(){
    const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.315,metalness:.045});
    m.onBeforeCompile=s=>{
      // Stadium panels stay stationary in world space as the camera and the fists rotate.
      s.vertexShader='attribute float lamp; varying vec2 vSurface;\n'+s.vertexShader.replace(
        '#include <begin_vertex>', '#include <begin_vertex>\nvSurface=vec2(lamp,(modelMatrix*vec4(position,1.0)).y);');
      s.fragmentShader='varying vec2 vSurface;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 bbV = normalize(vViewPosition);
        vec3 bbR = inverseTransformDirection(reflect(-bbV,normal),viewMatrix);
        float bbF = 1.0 - saturate(dot(normal,bbV));
        bbF=.04+.96*bbF*bbF*bbF*bbF*bbF;
        bbF*=1.0-.42*roughnessFactor;
        // Broad white softbox, two narrow roof battens, and coloured perimeter LEDs.
        float bbKey = dot(bbR,vec3(-.513,.698,.499));
        float bbBox = .093*smoothstep(.83,.974,bbKey)+.435*smoothstep(.957,.989,bbKey);
        float bbRoof = smoothstep(.714,.969,bbR.y) *
          (.12+.49*(1.0-smoothstep(.030,.104,abs(abs(bbR.z)-.185))));
        float bbBar = smoothstep(.575,.865,abs(bbR.x)) *
          (1.0-smoothstep(.032,.118,abs(bbR.z-.105)));
        vec3 bbEdge = vec3(.59,.76,1.0);
        vec3 bbFloor = vec3(.096,.13,.23);
        #if NUM_DIR_LIGHTS >= 4
          bbEdge = mix(directionalLights[2].color,directionalLights[3].color,smoothstep(-.32,.32,bbR.x))*.56;
        #endif
        #if NUM_HEMI_LIGHTS >= 1
          bbFloor = hemisphereLights[0].groundColor;
        #endif
        float bbBounce = smoothstep(.58,1.0,-bbR.y);
        vec3 bbSpec = vec3(.927,.973,1.)*(bbBox+bbRoof+bbF*.046);
        bbSpec += bbEdge*(bbF*.44+bbBar*.46)+bbFloor*(bbBounce*.125);
        float bbContact=.66+.34*smoothstep(-.025,.52,(vSurface.y-uFloorY)/max(.06,uBodyScale));
        bbSpec*=max(.31,1.39-1.24*roughnessFactor-.27*bbMarks)*mix(.62,1.,bbAO);
        bbSpec+=vec3(.985,.961,.925)*bbRub*(.175+.17*bbF);
        // Low-order wrap and transmission only through colored plastic at
        // grazing angles. Dark steel and opaque center faces remain solid.
        vec3 bbN=inverseTransformDirection(normal,viewMatrix);
        float bbSat=max(max(diffuseColor.r,diffuseColor.g),diffuseColor.b)-min(min(diffuseColor.r,diffuseColor.g),diffuseColor.b);
        float bbThin=smoothstep(.05,.39,bbSat)*bbProtection*(.09+.91*sqrt(bbF));
        float bbThrough=saturate(dot(bbN,vec3(.42,-.71,-.55))+.38);
        vec3 bbScatter=sqrt(max(diffuseColor.rgb,vec3(0.)))*bbThin*bbThrough*bbAO*.19;
        outgoingLight += bbSpec + (.039+bbFloor*.072)*diffuseColor.rgb*bbAO+bbScatter;
        outgoingLight *= mix(1.,bbContact,bbProtection);
        outgoingLight += vSurface.x*(diffuseColor.rgb+vec3(.022));
        // The renderer applies the ACES transform once after lighting.
        #include <opaque_fragment>`);
    };
    m.customProgramCacheKey=()=>'bb_stadium_abs_3';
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
      this.P=[];this.N=[];this.C=[];this.L=[];
      this.M=new T.Matrix4();this.E=new T.Euler();
    }
    part(c,x,y,z,w,h,d,kind,emission){
      if(this.onBrick)return;
      const key=1+this.P.length*.00313+x*381+y*97+z*61;
      const strength=Math.sin(key*12.347)*.067+Math.cos(key*9.439)*.039;
      this.baseTone=emission?1:.977+strength;
      this.cuts.push({from:this.L.length,kind,volume:w*h*d,color:c,x,y,z,w,h,d,emission});
    }
    // A low, dark injection-moulding lip under the stud catches light
    // from the upper ridge but sets its base apart from the flat plastic.
    boss(c,x,y,z,r,h,rx,ry){
      const dir=new T.Vector3(0,0,1).applyEuler(this.E.set(rx,ry,0));
      const v=h*.359, old=this.baseTone;
      this.baseTone=old*.37;
      this.disc(c,x-dir.x*v,y-dir.y*v,z-dir.z*v,r*1.102,h*.245,rx,ry,12,0);
      this.baseTone=old*1.04;
      this.disc(c,x,y,z,r,h,rx,ry,12,.009);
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
      const darken=this.lamp?1:this.baseTone*(n[1]<-.46?.74:n[1]>.525?1.035:1);
      this.C.push(c.r*darken,c.g*darken,c.b*darken);this.L.push(this.lamp);
    }
    flat(a,b,c,d,n){
      const bx=b[0]-a[0],by=b[1]-a[1],bz=b[2]-a[2],cx=c[0]-a[0],cy=c[1]-a[1],cz=c[2]-a[2];
      const flip=n[0]*(by*cz-bz*cy)+n[1]*(bz*cx-bx*cz)+n[2]*(bx*cy-by*cx)<0;
      this.vert(a,n);this.vert(flip?c:b,n);this.vert(flip?b:c,n);
      if(d){this.vert(a,n);this.vert(flip?d:c,n);this.vert(flip?c:d,n)}
    }
    box(c,x,y,z,w,h,d,b=.023,rx=0,ry=0,rz=0,l=0){
      if(this.old)return;
      this.part(c,x,y,z,w,h,d,'brick',l);
      this.cuts[this.cuts.length-1].profile=[b,rx,ry,rz];
      // Small assembly gaps and bevels retain a hard silhouette in close-up.
      if(!l){w-=Math.min(.013,w*.023);h-=Math.min(.012,h*.023);d-=Math.min(.013,d*.023)}
      this.setup(c,x,y,z,rx,ry,rz,l);
      const r=[w*.5,h*.5,d*.5];b=Math.min(b,.47*Math.min(w,h,d));const q=r.map(a=>a-b);
      for(let i=0;i<3;i++){
        let j=(i+1)%3,k=(i+2)%3;
        for(let a of [-1,1]){
          let f=unit(i,r[i]*a), g=unit(j,q[j]), m=unit(k,q[k]), v=unit(j,-q[j]), u=unit(k,-q[k]);
          this.flat(add(f,g,m),add(f,v,m),add(f,v,u),add(f,g,u),unit(i,a));
          if(b)for(let t of [-1,1]){
            const A=add(f,unit(j,q[j]*t)),B=add(unit(i,q[i]*a),unit(j,r[j]*t));
            this.flat(add(A,m),add(A,u),add(B,u),add(B,m),norm(...add(unit(i,a),unit(j,t))));
          }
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
          if(b)this.flat([...A,t*a],[...B,t*a],[...inner[j],z],[...inner[i],z],norm(M[0],M[1],t));
          if(i&&j)this.flat([...inner[0],z],[...inner[i],z],[...inner[j],z],null,[0,0,t]);
        }
      }
    }
    // Studs and rotary hubs. The local +Z face is the exposed cap.
    disc(c,x,y,z,r,d,rx=0,ry=0,n=14,b=.012,l=0,closed=false){
      if(this.old)return;
      this.part(c,x,y,z,r*2,r*2,d,'hub',l);
      if(!this.onBrick)closed=true;
      this.setup(c,x,y,z,rx,ry,0,l);
      const a=d*.5;
      b=Math.min(b,d*.45,r*.35);
      for(let i=0;i<n;i++){
        const t=(i+.5)*PI*2/n,u=(i+1.5)*PI*2/n;
        const p=Math.cos(t),q=Math.sin(t),s=Math.cos(u),v=Math.sin(u);
        const A=[p*r,q*r,-a],B=[s*r,v*r,-a],C=[s*r,v*r,a-b],D=[p*r,q*r,a-b];
        const E=[p*(r-b),q*(r-b),a],F=[s*(r-b),v*(r-b),a],m=[p,q,0],j=[s,v,0];
        this.vert(A,m);this.vert(B,j);this.vert(C,j);this.vert(A,m);this.vert(C,j);this.vert(D,m);
        if(b){const K=norm(p,q,1),L=norm(s,v,1);this.vert(D,K);this.vert(C,L);this.vert(F,L);this.vert(D,K);this.vert(F,L);this.vert(E,K)}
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
      for(let [key,vals,num] of [['position',this.P,3],['normal',this.N,3],['color',this.C,3],['lamp',this.L,1]])g.setAttribute(key,new T.Float32BufferAttribute(vals,num));
      for(let i=0;i<this.cuts.length;i++){
        const cut=this.cuts[i],end=this.cuts[i+1]?.from||this.L.length;
        cut.end=end;
        const bounds=new T.Box3().setFromArray(g.attributes.position.array.subarray(cut.from*3,end*3));
        cut.center=bounds.getCenter(new T.Vector3());
      }
      g.userData.cuts=this.cuts;g.computeBoundingSphere();return g;
    }
  }

  window.buildBot=function(index=0){
    index=palettes[index|0]?(index|0):0;
    const [P,D,B,TN,A,E,K,M,S]=palettes[index];
    const N=0x070b13,white=0xecffff;
    const root=group(null,0,0,0),body=group(root,0,2.1,0),head=group(body,0,1.711,.142),
      arms=[],legs=[],hinges=[],parts=[], material=plastic(), cache=geometryCache[index];
    let seq=0;const pieces=[],batches=[];
    function put(parent,health=0){
      const id=seq++,b=new Batch(cache[id]);
      b.commit=()=>{
        const geom=cache[id]=b.finish();
        batches.push({id,geom,health,parent,cuts:geom.userData.cuts});
      };
      return b;
    }
    const pair=[-1,1],hero=index===0,brute=index===1,ninja=index===2,tank=index===3,
      tusk=index===4,rift=index===5,kraken=index===6,
      frost=index===7,wasp=index===8,tube=index===9,shogun=index===10,boss=index===11,fresh=index>6;
    const mirror=(pts,s)=>pts.map(([u,v])=>[s*u,v]);
    const steel=brute?A:S;
    const core=frost?0xe6fbff:wasp?0xfff3a0:tube?0xcfffdc:shogun?0xffe3a0:boss?0xffc0a8:hero?0x82faff:brute?0xffcc62:ninja?0x89ffdf:tusk?0xffd777:rift?0xffddf5:kraken?0xb4fffb:0xedff9b;
    const shell=brute||tank||tusk||kraken||frost||boss;
    const trimColor=hero?TN:P;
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
        t.disc(steel,.646*s,.88,.629,.087,.65,-H,0,8,.01,0,true);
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
        if(tusk){
          front(breast,B,.756*s,1.185,1.017,.39,.374,.11,1,.27,.118);
          breast.box(K,.674*s,.91,1.017,.421,.127,.093,.011,0,0,s*.31);
          breast.box(A,.68*s,.927,1.07,.251,.07,.037,.01,0,0,s*.31);
        }else if(rift){
          breast.plate(TN,0,1.117,1.012,mirror([[.21,.055],[1.062,.429],[.81,.017],[.23,-.21]],s),.087,.012);
          breast.plate(E,0,1.117,1.064,mirror([[.24,.039],[.94,.331],[.76,.133],[.24,-.082]],s),.024,.006,0,0,0,.82);
        }else if(kraken){
          breast.box(TN,.704*s,1.109,1.011,.268,.624,.146,.022,0,0,-s*.38);
          for(const j of pair)breast.disc(A,(.704+.073*j)*s,1.109+.176*j,1.094,.073,.048,0,0,8);
        }
        breast.commit();
      }
      // Distinct reactor housings remain legible after the chest panels shear off.
      const sides=tank?6:14;
      if(tusk){
        t.box(D,0,1.075,.866,1.093,.973,.247,.102);
        t.box(B,0,1.075,.991,1.004,.823,.174,.084);
        t.box(N,0,1.075,1.095,.886,.674,.113,.054);
        t.box(E,0,1.075,1.159,.744,.479,.055,.021,0,0,0,1.09);
        for(let j=-2;j<=2;j++)t.box(K,j*.163,1.075,1.2,.08,.581,.132,.012);
        for(const j of pair)t.box(S,0,1.075+j*.303,1.207,.817,.052,.104,.012);
      }else if(rift){
        t.disc(K,0,1.083,.935,.487,.222,0,0,8,.041);
        for(const s of pair){
          t.box(P,0,1.086,1.06,.237,1.05,.096,.021,0,0,s*.59);
          t.box(E,0,1.086,1.124,.118,.976,.079,.016,0,0,s*.59,1.29);
        }
        t.disc(core,0,1.088,1.188,.125,.088,0,0,6,.014,1.36);
      }else if(kraken){
        for(const [z,c,r,l] of [[.844,K,.54,0],[.969,TN,.536,0],[1.06,A,.471,0],[1.14,K,.401,0],[1.196,E,.326,.82],[1.24,D,.219,0],[1.272,core,.131,1.11]])
          t.disc(c,0,1.075,z,r,.145,0,0,12,.018,l);
        for(let k=0;k<8;k++){
          const a=k*PI/4;
          t.box(TN,.293*Math.sin(a),1.075+.293*Math.cos(a),1.282,.074,.183,.075,.009,0,0,.41-a);
        }
      }else if(fresh){
        if(frost){
          t.disc(K,0,1.08,.9,.56,.2,0,0,6,.03);
          for(let j=0;j<6;j++){const a=j*PI/3;t.box(j%2?B:P,.3*Math.sin(a),1.08+.3*Math.cos(a),1.03,.13,.5,.11,.02,0,0,-a)}
          t.disc(E,0,1.08,1.1,.21,.09,0,0,6,.014,1.1);t.disc(core,0,1.08,1.16,.11,.05,0,0,6,.01,1.5);
        }else if(wasp){
          for(let j=0;j<4;j++)t.plate(j%2?TN:P,0,1.42-j*.25,.97+j*.02,[[-.62+j*.1,.12],[.62-j*.1,.12],[.5-j*.1,-.12],[-.5+j*.1,-.12]],.17,.02);
          t.plate(E,0,.94,1.13,[[-.16,.2],[.16,.2],[0,-.27]],.06,.012,0,0,0,1.2);
        }else if(tube){
          t.box(K,0,1.1,.92,1.12,.86,.22,.05);t.box(N,0,1.1,1.03,.94,.68,.09,.03);
          for(let j=0;j<6;j++)t.box(E,-.36+j*.145,.93+[.1,.28,.05,.34,.18,.08][j]*.5,1.09,.1,.12+[.1,.28,.05,.34,.18,.08][j],.03,.006,0,0,0,1.15);
          for(const q of pair)t.disc(TN,q*.47,1.47,1.06,.07,.07,0,0,8);
        }else if(shogun){
          t.disc(K,0,1.08,.9,.53,.2,0,0,14,.03);t.disc(A,0,1.08,1.0,.44,.11,0,0,14,.02);
          for(let j=0;j<12;j++){const a=j*PI/6;t.box(TN,.5*Math.sin(a),1.08+.5*Math.cos(a),1.02,.07,.24,.08,.01,0,0,-a)}
          t.disc(E,0,1.08,1.08,.25,.06,0,0,14,.012,1.15);
        }else{
          t.plate(K,0,1.08,.92,[[0,.6],[.62,.2],[.42,-.5],[-.42,-.5],[-.62,.2]],.2,.03);
          t.plate(TN,0,1.08,1.03,[[0,.5],[.52,.17],[.35,-.42],[-.35,-.42],[-.52,.17]],.11,.02);
          t.plate(N,0,1.08,1.1,[[0,.36],[.37,.12],[.25,-.3],[-.25,-.3],[-.37,.12]],.06,.01);
          t.box(E,0,1.1,1.15,.09,.46,.05,.01,0,0,0,1.4);t.box(E,0,1.21,1.15,.26,.07,.05,.01,0,0,0,1.4);t.box(E,0,.99,1.15,.26,.07,.05,.01,0,0,0,1.4);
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
        let mount=body;
        if(rift){
          const hinge=group(body,.51*s,1.17,-.86);
          mount=group(hinge,-.51*s,-1.17,.86);
          hinges.push({hinge,s});
        }
        const pack=put(mount,s===-1?.81:.66);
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
        if(wasp){
          for(let j=0;j<2;j++){const y=j*-.62;pack.plate(j?0xbfe9ff:0xe4f6ff,0,y,-.95-.12*j,mirror([[.42,1.5],[.9,2.1],[2.5-.4*j,2.95-.35*j],[2.3-.4*j,2.0],[1.2,1.42]],s),.07,.012,0,0,0,.18);pack.plate(TN,0,y,-.9-.12*j,mirror([[.42,1.5],[.9,2.1],[2.5-.4*j,2.95-.35*j],[1.1,1.98]],s),.1,.012)}
        }else if(shogun){
          pack.box(TN,.62*s,2.35,-.95,.08,2.3,.08,.012,0,0,-.16*s);pack.box(A,.98*s,2.72,-.95,.56,1.1,.06,.014,0,0,-.16*s);pack.disc(TN,.98*s,2.76,-.9,.18,.05,0,0,12);
        }else if(frost){
          for(let j=0;j<3;j++)pack.plate(j%2?A:B,(.3+j*.24)*s,1.6,-.85,mirror([[-.13,0],[.13,0],[.26,.95-.2*j],[.02,.5]],s),.3,.02);
        }else if(boss){
          pack.disc(TN,.62*s,2.05,-.82,.2,1.1,-H,0,12,.03,0,true);pack.disc(N,.62*s,2.62,-.82,.15,.08,-H);pack.box(TN,.62*s,1.72,-.82,.5,.12,.5,.02);
        }
        if(rift){
          // Two separate delta fins, split at the bright trailing edge.
          pack.plate(TN,0,0,-.913,mirror([[.38,1.42],[.51,2.03],[2.74,3.44],[1.68,1.59]],s),.352,.038);
          pack.plate(P,0,0,-.704,mirror([[.53,1.98],[2.68,3.408],[2.19,2.517],[.729,1.693]],s),.136,.024);
          pack.plate(B,0,0,-.619,mirror([[.696,2.041],[2.655,3.382],[2.321,3.011],[.774,1.959]],s),.068,.015);
          pack.plate(E,0,0,-.647,mirror([[.699,1.599],[2.208,2.478],[1.941,2.11],[.822,1.529]],s),.115,.012,0,0,0,.95);
          for(let j=0;j<3;j++)front(pack,K,(.841+.29*j)*s,2.097+.181*j,-.557,.252,.232,.151,1,.25,.071);
          pack.plate(TN,0,0,-1.01,mirror([[.76,1.635],[2.89,2.371],[2.188,1.53],[.819,1.101]],s),.251,.021);
          pack.plate(P,0,0,-.854,mirror([[1.222,1.667],[2.857,2.352],[2.53,1.971],[1.323,1.56]],s),.101,.016);
        }else if(kraken){
          const x=s*.81;
          pack.disc(TN,x,1.998,-.813,.316,1.664,-H,0,12,.049);
          for(const y of [1.553,2.429,2.793])pack.disc(y<2.6?K:A,x,y,-.813,.354,.135,-H,0,12,.021);
          pack.disc(M,x,2.901,-.813,.212,.185,-H);
          top(pack,TN,x,3.039,-.813,.416,.124,.371,1,1,.25,.112);
        }
        pack.commit();
      }
    }
    // Keep the eyes, jaw and inner helmet intact at zero armor. Bolt larger
    // silhouette pieces to the head so they turn and recoil with the neck.
    if(tusk){
      const h=put(head);
      h.box(K,0,.518,.019,1.348,.929,1.058,.159);
      h.box(P,0,.785,.054,1.402,.401,1.052,.084);
      h.box(N,0,.634,.488,1.311,.411,.405,.071);
      h.box(D,0,.305,.506,1.147,.477,.721,.079);
      h.box(P,0,.313,.773,.968,.381,.483,.049);
      h.box(K,0,.135,.831,.786,.142,.503,.038);
      for(const s of pair){
        h.box(E,.391*s,.661,.699,.437,.174,.126,.032,0,0,.258*s,1.37);
        h.box(core,.381*s,.661,.764,.288,.071,.026,.008,0,0,.258*s,1.27);
        h.box(B,.391*s,.828,.647,.621,.138,.325,.026,0,0,.258*s);
        h.disc(K,.262*s,.331,1.027,.119,.073,0,0,8,.012);
        h.disc(N,.262*s,.337,1.064,.079,.026,0,0,8,.01);
        h.disc(S,s*.661,.529,-.047,.241,.151,0,s*H,10,.026);
      }
      h.commit();
      const mask=put(head,.125);
      for(const s of pair){
        port(mask,P,s,.699,.379,.301,.189,.404,.716,2,.328,.11);
        mask.box(TN,.495*s,.204,.869,.165,.367,.286,.051,-.227,0,-s*.129);
        mask.disc(K,s*.735,.592,-.087,.382,.149,0,s*H,10,.028);
        mask.disc(B,s*.821,.596,-.087,.267,.115,0,s*H,10,.022);
        mask.disc(M,s*.885,.596,-.087,.129,.071,0,s*H,8);
      }
      mask.box(B,0,.561,.864,.526,.232,.546,.043);
      mask.box(M,0,.686,.899,.465,.113,.432,.025);
      // Upturned two-facet ivory ram with a dark steel mounting shoe.
      mask.plate(TN,0,0,0,[[.669,.685],[1.092,.685],[1.348,1.068],[1.021,1.17]],.373,.032,0,-H);
      mask.plate(TN,0,0,0,[[1.004,1.155],[1.335,1.039],[1.493,1.656],[1.444,1.692]],.251,.022,0,-H);
      mask.commit();
      const crown=put(head,.384);
      for(const s of pair){
        top(crown,P,.348*s,1.01,.021,.669,.244,1.027,2,3,.297,.093);
        crown.plate(K,0,0,-.236,mirror([[.363,.942],[.901,1.424],[.827,.949],[.595,.778]],s),.385,.031);
        crown.plate(B,0,0,-.036,mirror([[.481,.965],[.851,1.33],[.741,.907]],s),.074,.013);
      }
      crown.plate(B,0,0,.602,[[-.52,1.139],[.52,1.139],[.18,.738],[-.18,.738]],.303,.034);
      crown.studs(B,0,.987,.752,2,1,'front',.282,.089);
      crown.commit();
    }else if(rift){
      const h=put(head);
      h.plate(K,0,.57,0,[[-.681,.115],[-.351,.537],[.351,.537],[.681,.115],[.39,-.318],[0,-.584],[-.39,-.318]],.947,.076);
      h.disc(M,0,.624,.404,.51,.38,0,0,10,.029);
      h.disc(N,0,.624,.606,.465,.14,0,0,12,.024);
      h.disc(P,0,.624,.684,.321,.071,0,0,12,.021);
      h.disc(E,0,.624,.741,.265,.067,0,0,12,.014,1.49);
      h.disc(core,0,.624,.783,.149,.043,0,0,12,.011,1.72);
      h.disc(white,-.057,.69,.812,.052,.031,0,0,10,.008,1.41);
      h.plate(P,0,.273,.537,[[-.333,.066],[.333,.066],[0,-.327]],.283,.027);
      for(const s of pair)h.disc(E,s*.613,.656,.028,.153,.103,0,s*H,10,.018,.84);
      h.commit();
      const mask=put(head,.163);
      for(const s of pair){
        mask.plate(TN,0,0,.61,mirror([[.212,.204],[.651,.865],[.776,.696],[.614,.329],[.252,.028]],s),.246,.019);
        mask.plate(B,0,0,.75,mirror([[.179,.133],[.722,.765],[.636,.393],[.237,.052]],s),.088,.011);
        mask.disc(P,s*.685,.631,.013,.305,.187,0,s*H,12,.028);
        mask.disc(K,s*.798,.631,.013,.221,.089,0,s*H,12,.012);
        mask.disc(E,s*.842,.631,.013,.122,.052,0,s*H,12,.009,1.19);
        mask.plate(P,s*.705,0,0,[[-.254,.716],[1.04,1.312],[.527,.505],[.103,.324]],.172,.021,0,H);
        mask.plate(A,s*.807,0,0,[[.048,.715],[.954,1.247],[.593,.818],[.001,.591]],.067,.011,0,H);
      }
      mask.commit();
      const crown=put(head,.279);
      top(crown,TN,0,1.033,-.073,1.019,.222,.91,3,2,.302,.088);
      for(const s of pair){
        crown.plate(P,0,0,.503,mirror([[.013,.958],[.688,.776],[.938,1.25],[.032,1.167]],s),.451,.027);
        crown.plate(B,0,0,.736,mirror([[.038,1.085],[.909,1.24],[.659,1.021],[.068,.959]],s),.066,.012);
        crown.studs(B,s*.419,1.105,.771,1,1,'front',.21,.067);
      }
      crown.plate(P,0,0,0,[[-.52,1.094],[.243,1.603],[1.107,1.642],[.437,.946]],.252,.027,0,H);
      crown.plate(B,0,0,0,[[-.411,1.171],[.219,1.653],[1.144,1.707],[.258,1.473]],.166,.019,0,H);
      crown.commit();
    }else if(kraken){
      const h=put(head);
      h.disc(K,0,.638,.009,.722,.951,0,0,12,.089);
      h.disc(P,0,.651,.071,.697,.993,0,0,12,.065);
      h.disc(TN,0,.627,.443,.628,.39,0,0,12,.046);
      h.disc(A,0,.627,.652,.563,.112,0,0,12,.022);
      h.disc(N,0,.627,.711,.492,.092,0,0,14,.021);
      h.disc(D,0,.627,.763,.419,.052,0,0,14,.017);
      for(const s of pair){
        h.box(E,s*.188,.642,.797,.174,.304,.061,.037,0,0,s*.181,1.38);
        h.box(core,s*.191,.645,.832,.09,.208,.024,.01,0,0,s*.181,1.28);
        h.disc(TN,s*.661,.62,-.018,.285,.168,0,s*H,10,.02);
      }
      h.commit();
      const mask=put(head,.109);
      for(let j=0;j<8;j++)mask.disc(TN,.53*Math.cos(j*PI/4),.627+.53*Math.sin(j*PI/4),.719,.061,.077,0,0,8,.009);
      for(const s of pair){
        mask.box(TN,0,.627+s*.221,.838,.855,.069,.108,.016);
        mask.disc(TN,.722*s,.629,.004,.396,.202,0,s*H,12,.032);
        mask.disc(A,.836*s,.629,.004,.297,.084,0,s*H,12,.016);
        mask.disc(N,.903*s,.629,.004,.222,.09,0,s*H,12,.013);
        mask.disc(E,.95*s,.629,.004,.157,.046,0,s*H,12,.009,1.09);
        mask.disc(K,.697*s,.251,.379,.197,.403,0,0,10,.025);
        mask.disc(A,.697*s,.251,.603,.163,.089,0,0,10,.015);
        mask.disc(M,.697*s,.251,.655,.102,.058,0,0,10,.011);
      }
      mask.box(TN,0,.627,.841,.067,.968,.121,.014);
      mask.commit();
      const crown=put(head,.341);
      top(crown,TN,0,1.257,.022,.957,.206,.816,3,2,.272,.092);
      crown.disc(A,0,1.368,.022,.294,.11,-H,0,10);
      crown.disc(K,0,1.47,.022,.152,.194,-H,0,10);
      crown.disc(TN,0,1.551,.022,.338,.107,-H,0,10,.026);
      crown.disc(A,0,1.621,.022,.113,.06,-H,0,8);
      crown.commit();
    }else if(fresh){
      const h=put(head),mask=put(head,.14),crown=put(head,.3);
      if(frost){
        h.box(K,0,.5,0,1.36,.92,1.08,.12);h.box(P,0,.42,.3,1.24,.62,.74,.09);h.box(N,0,.66,.55,1.16,.3,.34,.05);
        for(const s of pair){h.box(E,.31*s,.66,.74,.31,.13,.07,.02,0,0,.22*s,1.4);h.box(core,.31*s,.66,.785,.16,.06,.02,.006,0,0,.22*s,1.4)}
        h.box(D,0,.22,.62,.86,.3,.3,.05);for(let j=0;j<4;j++)h.box(TN===0?A:0xffffff,-.27+j*.18,.15,.79,.1,.15,.05,.012);
        for(const s of pair){
          mask.box(P,.62*s,.3,.36,.34,.62,.6,.05,0,0,-.1*s);port(mask,B,s,.74,.55,-.05,.16,.46,.66,2,.3,.1);
          mask.plate(P,0,0,.62,mirror([[.3,.3],[.72,.42],[.6,-.32],[.34,-.2]],s),.24,.02);mask.studs(P,.5*s,.2,.75,1,1,'front',.2,.08);
        }
        top(mask,P,0,.86,.62,1.24,.16,.3,3,1,.32,.09);
        top(crown,P,0,1.0,-.05,1.3,.24,1.1,4,3,.3,.095);
        for(let j=-2;j<=2;j++){const t=1-Math.abs(j)*.2;crown.plate(j%2?A:B,j*.27,1.08,-.1+Math.abs(j)*.09,[[-.13,0],[.13,0],[.07+j*.05,.62*t],[j*.07,.95*t]],.3,.02)}
        for(const s of pair)crown.plate(A,.76*s,.86,-.05,mirror([[-.05,-.1],[.14,0],[.42,.62],[.03,.24]],s),.26,.02);
      }else if(wasp){
        h.plate(K,0,.56,0,[[-.6,.3],[-.32,.52],[.32,.52],[.6,.3],[.42,-.3],[0,-.6],[-.42,-.3]],.92,.07);
        h.plate(P,0,.6,.44,[[-.3,.42],[.3,.42],[.2,-.36],[0,-.56],[-.2,-.36]],.3,.03);
        for(const s of pair){h.disc(N,.42*s,.66,.48,.34,.24,-.1,.5*s,12,.03);h.disc(E,.45*s,.66,.57,.27,.13,-.1,.5*s,12,.03,1.15);h.disc(core,.42*s,.74,.66,.09,.05,-.1,.5*s,8,.01,1.5);
          h.plate(TN,0,0,.6,mirror([[.05,.18],[.3,.22],[.18,-.2],[.08,-.26]],s),.18,.014)}
        for(const s of pair){
          mask.plate(TN,0,.55,.22,mirror([[.5,.34],[.82,.1],[.6,-.42],[.38,-.3]],s),.6,.03);mask.disc(P,.72*s,.55,-.06,.28,.15,0,s*H,10,.02);mask.disc(A,.81*s,.55,-.06,.17,.07,0,s*H,10,.012);
          mask.plate(A,0,.1,.64,mirror([[.06,.12],[.28,.06],[.1,-.34]],s),.12,.012);
        }
        top(crown,P,0,1.1,.02,.62,.2,.86,2,2,.27,.085);top(crown,TN,0,1.05,-.44,.66,.24,.24,2,1,.27,.08);
        for(const s of pair){crown.box(TN,.28*s,1.46,.2,.09,.66,.09,.015,.5,0,-.32*s);crown.box(TN,.52*s,1.86,.5,.09,.5,.09,.015,1.15,0,-.5*s);crown.disc(E,.6*s,1.98,.76,.1,.16,0,0,8,.02,1);crown.box(P,.47*s,.98,.02,.2,.18,.74,.02,0,0,-.5*s)}
      }else if(tube){
        h.box(K,0,.62,.02,1.62,1.16,1.0,.12);h.box(P,0,.62,.06,1.68,1.0,.92,.09);h.box(D,0,.62,.5,1.5,1.06,.16,.06);
        h.box(N,0,.66,.56,1.22,.78,.1,.05);h.box(0x16382a,0,.66,.6,1.12,.68,.05,.03,0,0,0,.6);
        for(const s of pair){h.box(E,.27*s,.78,.64,.19,.25,.03,.01,0,0,0,1.5);h.box(E,.29*s,.43,.64,.14,.08,.03,.008,0,0,.4*s,1.3)}
        h.box(E,0,.39,.64,.48,.08,.03,.008,0,0,0,1.3);
        for(const s of pair){port(mask,TN,s,.83,.62,.1,.16,.7,.6,2,.28,.1);mask.disc(M,.9*s,.62,-.28,.2,.12,0,s*H,10)}
        mask.box(TN,0,.06,.52,1.5,.12,.22,.02);for(let j=-2;j<=2;j++)mask.disc(A,j*.24,.07,.65,.07,.06,0,0,8);
        mask.disc(TN,.64,.98,.62,.08,.08,0,0,8);
        top(crown,P,0,1.24,.02,1.34,.16,.78,4,2,.31,.095);crown.box(K,0,1.38,-.1,.44,.18,.34,.03);
        for(const s of pair){crown.box(S,.42*s,1.84,-.1,.06,1.06,.06,.008,0,0,-.52*s);crown.disc(TN,.69*s,2.3,-.1,.12,.16,0,0,10,.03)}
      }else if(shogun){
        h.box(K,0,.5,-.02,1.14,.9,1,.1);h.box(N,0,.6,.5,.98,.3,.2,.04);h.plate(A,0,.28,.62,[[-.42,.2],[.42,.2],[.34,-.24],[0,-.38],[-.34,-.24]],.24,.03);
        for(const s of pair){h.plate(E,0,.6,.63,mirror([[.06,-.02],[.46,.12],[.4,-.05]],s),.05,.006,0,0,0,1.5);h.box(TN,.2*s,.3,.77,.2,.05,.05,.01,0,0,.3*s);h.box(0xffffff,.14*s,.14,.76,.07,.14,.05,.01)}
        for(const s of pair){
          for(let j=0;j<3;j++)mask.plate(j===1?A:P,0,.62-j*.22,-.1,mirror([[.5,.16],[.72+j*.1,.06],[.82+j*.12,-.14],[.52,-.06]],s),.95,.018);
          mask.disc(TN,.7*s,.76,.24,.16,.12,0,s*H,10);mask.studs(P,.62*s,.5,.4,1,1,'front',.2,.07);
        }
        top(crown,P,0,1.02,-.02,1.1,.22,1.02,3,3,.3,.09);top(crown,B,0,1.2,-.06,.76,.18,.7,2,2,.3,.085);crown.box(TN,0,.94,.6,1.26,.12,.26,.02,-.25);
        for(const s of pair){crown.plate(TN,0,1.02,.66,mirror([[.03,-.08],[.3,.12],[.58,.52],[.66,1.06],[.42,.66],[.02,.24]],s),.12,.018);}
        crown.disc(E,0,1.12,.74,.14,.1,0,0,12,.014,1);crown.box(A,0,1.36,-.3,.14,.5,.3,.02,.4);
      }else{
        h.box(K,0,.5,0,1.3,.96,1.06,.1);h.box(N,0,.64,.5,1.14,.34,.24,.05);h.box(P,0,.24,.54,.92,.38,.36,.05);
        for(const s of pair){h.box(E,.28*s,.65,.64,.36,.1,.06,.014,0,0,.3*s,1.6);h.box(TN,.3*s,.83,.62,.52,.11,.2,.02,0,0,.28*s)}
        for(let j=0;j<5;j++)h.box(j===3?TN:S,-.28+j*.14,.24,.74,.1,.2,.05,.012);
        for(const s of pair){port(mask,P,s,.7,.48,.06,.2,.66,.72,2,.3,.1);mask.plate(TN,0,.3,.56,mirror([[.44,.3],[.74,.2],[.56,-.34],[.4,-.24]],s),.26,.02);mask.disc(TN,.82*s,.62,0,.2,.1,0,s*H,10)}
        mask.box(TN,0,.0,.62,.7,.12,.24,.02);
        crown.box(TN,0,1.02,0,1.36,.2,1.14,.03);crown.studs(TN,0,1.02,.57,4,1,'front',.3,.075);
        for(let j=0;j<5;j++){const x=-.54+j*.27,t=j===2?.78:j%2?.44:.6;crown.plate(TN,x,1.1,.47,[[-.13,0],[.13,0],[0,t]],.13,.016);crown.disc(j%2?A:E,x,1.1+t,.47,.07,.1,0,0,8,.014,j%2?0:1.2)}
        for(const s of pair)for(let j=0;j<2;j++)crown.plate(TN,.62*s,1.1,.18-j*.4,[[-.13,0],[.13,0],[0,.5]],.13,.016,0,H);
        for(let j=0;j<3;j++)crown.plate(TN,-.36+j*.36,1.1,-.47,[[-.13,0],[.13,0],[0,.5]],.13,.016);
        top(crown,D,0,1.16,0,.9,.16,.72,3,2,.3,.09);
      }
      h.commit();mask.commit();crown.commit();
    }else{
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
      const rise=hero?.139:brute?.048:ninja?.147:.008;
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
      arm.box(steel,.371*s,-.396,.225,.088,.374,.094,.014);
      arm.box(K,-.312*s,-.446,.013,.154,.366,.459,.022);
      arm.box(K,0,-.759,0,.465,.295,.494,.021);
      arm.disc(M,0,-.93,0,.278,.692,0,s*H,14,.018,0,true);
      arm.disc(K,s*.357,-.93,0,.188,.048,0,s*H,12,.013);
      arm.disc(steel,s*.39,-.93,0,.13,.052,0,s*H,12,.018);
      // Layered socket remains bolted to the frame behind the two shell sections.
      arm.disc(M,.021*s,0,0,.39,.709,0,s*H,12,.036,0,true);
      arm.disc(K,.385*s,0,0,.322,.14,0,s*H,12,.019);
      arm.disc(shell?M:D,.491*s,0,0,.25,.15,0,s*H,12,.029);
      arm.disc(K,.607*s,0,0,.169,.079,0,s*H,10,.012);
      arm.disc(E,.647*s,0,0,.102,.041,0,s*H,10,.007,.84);
      arm.box(M,.062*s,-.156,.407,.823,.208,.115,.021);
      arm.box(steel,.11*s,-.062,.422,.644,.069,.072,.009);
      arm.commit();
      const shoulder=put(upper,s<0?.612:.804);
      if(tusk){
        // A layered snowplow shell. The paired tusks angle out past the frame.
        shoulder.box(K,s*.161,.32,-.076,1.426,.68,1.433,.084);
        for(let j=-1;j<=1;j++){
          const z=j*.417;
          top(shoulder,j?P:B,s*.068,.646,z,1.161,.261,.405,4,1,.283,.094);
          shoulder.plate(P,0,0,z,mirror([[.598,.727],[.984,.388],[1.049,-.054],[.591,.025]],s),.395,.029);
          port(shoulder,K,s,.924,.228,z,.166,.327,.347,1,.31,.101);
        }
        shoulder.plate(B,0,0,.67,mirror([[-.503,.612],[.674,.647],[.952,.257],[.634,.091],[-.438,.181]],s),.258,.038);
        shoulder.studs(B,s*.003,.403,.798,3,1,'front',.305,.111);
        shoulder.box(M,.601*s,.416,.823,.479,.462,.261,.074);
        shoulder.disc(S,.601*s,.428,.946,.204,.094,0,0,8,.017);
        shoulder.plate(TN,0,0,1.038,mirror([[.411,.316],[.784,.329],[1.096,.95],[.824,.884],[.447,.593]],s),.325,.026);
        shoulder.plate(TN,0,0,1.045,mirror([[.805,.847],[1.101,.939],[1.107,1.467],[1.047,1.478]],s),.202,.022);
        for(let j=0;j<3;j++)shoulder.box(A,(-.231+j*.207)*s,.159,.821,.098,.118,.065,.012,0,0,-s*.472);
      }else if(rift){
        // Compact axial jet housings leave space for the swept-back wings.
        shoulder.disc(K,.132*s,.308,-.047,.527,1.473,0,0,10,.056);
        shoulder.disc(P,.132*s,.308,.072,.561,.806,0,0,10,.048);
        shoulder.disc(TN,.132*s,.308,.626,.51,.284,0,0,10,.03);
        shoulder.disc(B,.132*s,.308,.773,.427,.092,0,0,10,.017);
        shoulder.disc(N,.132*s,.308,.837,.354,.074,0,0,10,.017);
        shoulder.disc(E,.132*s,.308,.891,.251,.051,0,0,10,.013,1.18);
        shoulder.disc(TN,.132*s,.308,.923,.141,.058,0,0,8,.013);
        top(shoulder,P,.15*s,.802,.092,.663,.138,.836,2,3,.26,.082);
        shoulder.plate(K,0,0,-.141,mirror([[.322,.544],[.851,.522],[1.046,.132],[.552,-.122]],s),1.042,.036);
        shoulder.plate(P,0,0,.373,mirror([[.464,.515],[.861,.485],[1.031,.173],[.567,.224]],s),.222,.025);
        shoulder.plate(B,.881*s,0,0,[[-.425,.253],[.422,.661],[1.091,.781],[.481,.204]],.106,.012,0,H);
      }else if(kraken){
        // Riveted boiler bells with a three-part depth gauge on the front.
        shoulder.disc(TN,.192*s,.321,-.028,.719,.754,-H,0,12,.052);
        shoulder.disc(K,.192*s,.138,-.028,.757,.146,-H,0,12,.021);
        shoulder.disc(A,.192*s,.673,-.028,.713,.118,-H,0,12,.021);
        shoulder.disc(P,.192*s,.775,-.028,.562,.182,-H,0,12,.039);
        top(shoulder,B,.193*s,.876,-.023,.698,.131,.683,2,2,.318,.103);
        shoulder.disc(K,.192*s,.394,.629,.366,.181,0,0,12,.025);
        shoulder.disc(A,.192*s,.394,.724,.308,.085,0,0,12,.018);
        shoulder.disc(D,.192*s,.394,.778,.236,.066,0,0,12,.013);
        for(let j=-1;j<=1;j++)shoulder.box(E,(.192+.105*j)*s,.403,.817,.054,.207-.067*j,.053,.01,0,0,0,1.21);
        for(let j=-1;j<=1;j++)shoulder.disc(A,s*(.913-.09*Math.abs(j)),.411,.304*j,.085,.086,0,s*H,8,.011);
      }else if(fresh){
        if(frost){
          shoulder.box(K,.15*s,.3,-.03,1.2,.66,1.28,.06);top(shoulder,P,.12*s,.66,.0,1.24,.26,1.2,4,4,.29,.095);
          front(shoulder,P,.1*s,.3,.64,1.1,.5,.2,3,.32,.1);for(let j=-1;j<=1;j++)port(shoulder,B,s,.84,.28,j*.4,.16,.5,.36,1,.3,.1);
          for(let j=0;j<3;j++)shoulder.plate(j===1?A:B,(.02+j*.3)*s,.78,-.1+j*.06,mirror([[-.14,0],[.15,0],[.24,.74-.14*j],[.05,.38]],s),.34,.02);
        }else if(wasp){
          for(let j=0;j<4;j++)shoulder.plate(j%2?TN:P,0,.1+j*.17,-.02,mirror([[-.46+j*.06,-.06],[.78-j*.1,-.02],[.62-j*.1,.16],[-.38+j*.06,.13]],s),1.16-j*.14,.022);
          shoulder.plate(P,0,.3,.1,mirror([[.5,-.1],[.9,.02],[1.46,.66],[.66,.3]],s),.3,.02);shoulder.studs(P,.12*s,.44,.6,2,1,'front',.28,.085);
          shoulder.disc(E,.56*s,.2,.6,.13,.09,0,0,8,.012,1);
        }else if(tube){
          shoulder.box(K,.14*s,.34,-.02,1.14,.74,1.18,.05);shoulder.box(P,.14*s,.36,.02,1.2,.62,1.1,.05);top(shoulder,P,.14*s,.72,.02,1.06,.15,.98,3,3,.31,.1);
          shoulder.disc(N,.14*s,.36,.62,.34,.1,0,0,14,.02);shoulder.disc(TN,.14*s,.36,.67,.26,.07,0,0,14,.02);shoulder.disc(K,.14*s,.36,.72,.13,.06,0,0,12,.014);
          for(let j=-1;j<=1;j++)port(shoulder,j?D:TN,s,.79,.36,j*.34,.14,.44,.28,1,.3,.09);
        }else if(shogun){
          for(let j=0;j<4;j++){shoulder.box(j%2?A:P,(.1+j*.09)*s,.6-j*.24,.0,1.12,.15,1.24,.022,0,0,-.2*s);shoulder.box(TN,(.11+j*.09)*s,.52-j*.24,.0,1.15,.045,1.27,.008,0,0,-.2*s)}
          shoulder.studs(P,.1*s,.68,.0,3,3,'up',.31,.095);shoulder.plate(TN,0,.72,.1,mirror([[.4,-.04],[.74,-.1],[1.16,.5],[.84,.34]],s),.24,.02);
          front(shoulder,P,.08*s,.24,.62,.74,.34,.13,2,.3,.09);
        }else{
          shoulder.box(K,.16*s,.34,-.02,1.28,.72,1.36,.06);top(shoulder,P,.14*s,.72,0,1.3,.2,1.3,4,4,.3,.1);shoulder.box(TN,.15*s,.58,0,1.38,.1,1.42,.02);
          front(shoulder,P,.12*s,.26,.7,1.08,.44,.16,3,.32,.1);for(let j=-1;j<=1;j++){port(shoulder,P,s,.86,.24,j*.42,.18,.44,.38,1,.3,.1);shoulder.plate(TN,(.02+(j+1)*.28)*s,.84,.46-.2*(j+1),[[-.12,0],[.12,0],[0,.46]],.14,.016)}
          shoulder.box(TN,.12*s,-.02,.7,1.1,.09,.2,.016);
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
        fore.disc(steel,.34*s,-.273,.201*side,.081,.443,-H,0,8,.009);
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
      if(rift){
        cuff.plate(TN,.57*s,0,0,[[-.481,-.462],[.026,-.48],[1.106,.764],[.324,.351]],.178,.02,0,H);
        cuff.plate(B,.67*s,0,0,[[-.298,-.383],[.02,-.401],[1.068,.741],[.227,.043]],.066,.013,0,H);
      }else if(kraken){
        for(const y of [-.441,-.102])cuff.disc(TN,0,y,0,.649,.163,-H,0,12,.025);
      }else if(tusk){
        for(let j=0;j<3;j++)cuff.box(A,.629*s,-.181,-.309+j*.298,.086,.289,.111,.01,-.272);
      }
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
      if(kraken){
        // Opposed hook jaws carried by the individual wrist, open at the tips.
        gauntlet.disc(K,.605*s,-.31,0,.558,.207,0,s*H,12,.044);
        gauntlet.disc(TN,.718*s,-.31,0,.459,.142,0,s*H,12,.022);
        gauntlet.disc(A,.792*s,-.31,0,.341,.099,0,s*H,10,.017);
        gauntlet.disc(M,.851*s,-.31,0,.223,.086,0,s*H,10,.017);
        gauntlet.disc(E,.907*s,-.31,0,.118,.062,0,s*H,10,.012,1.03);
        for(const j of pair){
          gauntlet.plate(TN,.152*s,0,0,mirror([[.063,-.57],[.529,-.436],[.772,-.816],[.609,-1.134],[.355,-1.071]],j),.884,.045,0,H);
          gauntlet.plate(A,.152*s,0,0,mirror([[.358,-.98],[.654,-1.039],[.492,-1.311],[.143,-1.421],[.105,-1.334]],j),.579,.036,0,H);
          gauntlet.disc(K,.596*s,-.798,.485*j,.121,.093,0,s*H,8);
          gauntlet.disc(S,.658*s,-.798,.485*j,.073,.044,0,s*H,8);
        }
      }else if(tusk){
        gauntlet.box(K,.123*s,-.557,0,1.153,.294,1.316,.051);
        for(let j=-1;j<=1;j++){
          gauntlet.box(B,.128*s,-.693,j*.425,1.208,.254,.399,.042);
          gauntlet.box(M,.124*s,-.843,j*.425,1.164,.137,.374,.025);
          gauntlet.disc(K,.733*s,-.695,j*.425,.098,.062,0,s*H,10,.01);
          gauntlet.disc(S,.127*s,-.915,j*.425,.129,.058,H,0,8,.012);
        }
      }else if(rift){
        gauntlet.plate(TN,.681*s,0,0,[[-.555,.371],[.442,.346],[.623,.023],[-.192,-.706],[-.554,-.429]],.133,.021,0,H);
        for(let j=0;j<3;j++)gauntlet.box(j===1?E:B,.766*s,-.054,.219-j*.226,.068,.476,.118,.009,.48,0,0,j===1?1.24:0);
      }
      gauntlet.commit();
    }
    for(const s of pair){
      const upper=group(root,.65*s,2,0),lower=group(upper,0,-.8,0),foot=group(lower,0,-.8,0);
      legs.push({upper,lower,foot});
      const u=put(upper);
      u.box(K,0,-.338,0,.613,.772,.706,.046);
      u.box(M,0,-.334,0,.731,.444,.79,.031);
      for(const side of pair)u.disc(steel,.313*side,-.389,.33,.075,.515,-H,0,8,.01);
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
      knee.disc(steel,s*.402,-.8,0,.221,.102,0,s*H,14,.018);
      knee.disc(M,s*.451,-.8,0,.127,.073,0,s*H,12,.012);
      knee.disc(M,-s*.425,-.8,0,.192,.109,0,-s*H,10,.014);
      knee.disc(steel,-s*.472,-.8,0,.087,.054,0,-s*H,8,.012);
      knee.commit();
      const l=put(lower);
      l.box(K,0,-.388,-.017,.527,.72,.606,.048);
      l.box(D,0,-.356,-.106,.659,.374,.641,.032);
      l.box(M,0,-.613,0,.705,.148,.714,.022);
      for(const side of pair){
        l.disc(steel,.24*side,-.399,.295,.075,.538,-H,0,8,.01);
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
      if(tusk){
        for(const j of pair)greave.box(B,j*.235,-.103,.743,.44,.286,.121,.018,0,0,j*.113);
      }else if(kraken){
        for(const [r,c,z] of [[.318,TN,.696],[.236,A,.78],[.156,D,.831],[.087,E,.89]])
          greave.disc(c,0,.082,z,r,.113,0,0,10,.012,c===E?1.18:0);
      }else if(rift){
        greave.plate(TN,0,0,.728,[[-.41,.297],[.41,.297],[0,-.377]],.139,.023);
        greave.plate(E,0,0,.811,[[-.21,.191],[.21,.191],[0,-.177]],.057,.013,0,0,0,1.09);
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
      f.box(steel,.593*s,-.041,.118,.071,.084,.553,.01);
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
    // Cut real seams in the largest panels in their local coordinates.
    // Split studded carriers only between columns, retaining the full stud pitch.
    const frameCut=c=>c.structural||c.studs||(!c.emission&&c.volume>.0018);
    const capacity=window.Battle?.maxArmor||150;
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
            for(const [name,arr] of [['position',out.P],['normal',out.N],['color',out.C],['lamp',out.L]]){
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
    return {root,body,head,arms,legs,hinges,parts,pieces,batches,splitFrame,packArmor,looseMaterial:plastic,colors:[P,D,B,TN,A,K,S],material,faces,pupils,hatRotor};
  };
})(THREE);
