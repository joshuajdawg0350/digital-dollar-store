  let A = new ss(),
    O = new Jo(1, 1, 1, 10),
    N = new Er(),
    F = {},
    Z = new Map(),
    R = [];
  function U(a) {
    return a.isMaterial ? a : (F[a] ?? (F[a] = new Vn({ color: a, roughness:.7 })));
  }
  function k(a, u, g, b, y, L, I, C, X, G = 0) {
    let K = new Dn(u, U(g));
    if ((K.position.set(b, y, L), K.scale.set(I, C, X), (K.rotation.y = G), a)) a.add(K);
    else {
      K.updateMatrix();
      let de = u.id + "_" + K.material.id;
      (Z.has(de) || Z.set(de, []), Z.get(de).push(K));
    }
    return K;
  }
  function Pt(a, u, g, b) {
    let y = new pn();
    return (s.add(y), y.position.set(a, 0, u), (k(y, N, nn, 0, 0.033, 0, g, b, 1).rotation.x = -Ke / 2), y);
  }
  function autoCoat(c,jet=false,vertex=false){
    const mat=new Li({
      name:jet?'Demon • Deep black tri-gloss':'HC • Tri-gloss',
      ...(vertex?{vertexColors:true}:{...lacquer,normalScale:new _t(.031,.031)}),
      color:jet?0x020204:c,side:Kn,metalness:jet?.20:.14,
      roughness:jet?.30:.40,clearcoat:1,clearcoatRoughness:jet?.049:.068,
      envMapIntensity:jet?.55:.62,ior:1.62
    });
    if(!jet)mat.color.multiplyScalar(.76);
    mat.userData.jetBlack=jet;
    mat.userData.factoryRough=mat.roughness;
    mat.userData.factoryTop=mat.clearcoatRoughness;
    return surface(mat,'auto')
  }
  // Paint for a car on the list: solid, metallic, candy, pearl, satin or flat, as its owner ordered it.
  function ownCoat(c,p){
    const m=autoCoat(c);if(p.black)m.color.setHex(0x050507);else m.color.setHex(c);m.name='HC • Custom';m.metalness=p.m;m.roughness=p.r;m.clearcoat=p.coat??1;m.clearcoatRoughness=.045;m.userData.own=p;
    m.userData.factoryRough=p.r;m.userData.factoryTop=.045;return m
  }
  function paintCondition(mat,health){
    const worn=1-Dt(health/100,0,1);
    mat.roughness=mat.userData.factoryRough+.59*worn;
    mat.clearcoatRoughness=mat.userData.factoryTop+.42*worn*worn;
    mat.clearcoat=(mat.userData.own?.coat??1)*(1-.73*worn*worn);
  }

  function printSurface(w,h,paint,linear=false){
    let target=document.createElement("canvas");target.width=w;target.height=h;
    paint(target.getContext("2d"),w,h);
    const texture=new zi(target); if(!linear)texture.colorSpace=dn;
    texture.anisotropy=4;return texture
  }
  // Axle is local X. Sweep the tire profile, turned metal and spokes into
  // shared buffers. The embossed sidewall and the tread rotate with the hub.
  const radialTire=printSurface(2048,512,(g,w,h)=>{
    g.fillStyle='#262830';g.fillRect(0,0,w,h);
    for(let row of [0,1]){
      g.save();if(row){g.translate(w,h);g.rotate(Ke)}
      for(let j of [5,13,31,91,96,110,145,198,231]){
        g.fillStyle='#0c0c12';g.fillRect(0,j,w,j<112?3:7);
        g.fillStyle='#41424a';g.fillRect(0,j+3,w,1.6)
      }
      for(let q=-1;q<79;q++){
        const p=q*27;
        g.beginPath();g.moveTo(p,104);g.lineTo(p+11,154);g.lineTo(p+3,188);g.lineTo(p+8,207);g.lineTo(p+23,231);
        g.strokeStyle='#101015';g.lineWidth=5;g.stroke();g.translate(3,0);g.strokeStyle='#3f4249';g.lineWidth=1.4;g.stroke();g.translate(-3,0);
        g.fillStyle='#464650';g.fillRect(p+6,82,16,3);
        g.fillRect(p+6,37,16,1)
      }
      g.textAlign='center';g.font='italic 900 32px Arial';
      for(let i=0;i<4;i++){
        let txt=['H C   //   S P O R T','R A D I A L    0 3','H U S T L E   C I T Y','Z R    •    X L'][i];
        g.fillStyle='#101016';g.fillText(txt,256+i*512,75);g.fillStyle='#60616a';g.fillText(txt,256+i*512,73)
      }g.restore()
    }
  });
  radialTire.wrapS=m0;
  const rubber=new Vn({map:radialTire,bumpMap:radialTire,bumpScale:.012,roughness:.77,side:Kn,envMapIntensity:.29});
  const forged=surface(new Vn({side:Kn,vertexColors:true,metalness:.78,roughness:.175,envMapIntensity:.62}),'alloy');
  const caliperMat=new Vn({color:0xda2811,roughness:.35,metalness:.21});
  const wheelLibrary=new Map(),attrType=N.attributes.position.constructor;
// Shared emblem geometry. Letter coordinates are viewed straight on, +Y up.
function jFace(emit){
 emit([[-.29,.67],[.81,.67],[.76,.405],[-.34,.405]]);
 emit([[.214,.46],[.55,.46],[.395,-.243],[.068,-.243]]);
 const hook=(a,r)=>[-.125+r*wt(a),-.233-r*.926*ze(a)];
 for(let i=0;i<12;i++){
   const a=i*Ke/12,b=a+Ke/12;
   emit([hook(a,.52),hook(a,.193),hook(b,.193),hook(b,.52)])
 }
}
const jMetal=surface(new Vn({side:Kn,vertexColors:true,metalness:.83,roughness:.16,envMapIntensity:1.16}),'alloy');
function jCrest(face=true){
 const points=[],idx=[],rgb=[];
 function quad(ps,color){
   const start=points.length/3;
   for(const [x,y,z] of ps){
     points.push(x,y,z);
     const c=new $e(typeof color==='function'?color(y):color);rgb.push(c.r,c.g,c.b)
   }
   idx.push(start,start+1,start+2,start,start+2,start+3)
 }
 const ring=(a,r,z)=>[1.14*r*wt(a),r*ze(a),z];
 for(let i=0;i<32;i++){
   let a=i*Ke/16,b=(i+1)*Ke/16;
   for(const [r,z,R,Z,c] of [[0,.025,.89,.025,0x08111d],[.89,.025,.933,.091,0x828fa1],[.933,.091,.98,.091,0xf2f7ff],[.98,.091,1,.01,0x8397a7],[1,.01,1,-.49,0x121a23]])
     quad([ring(a,r,z),ring(a,R,Z),ring(b,R,Z),ring(b,r,z)],c)
 }
 if(face)jFace(ps=>{
   const layer=(s,z)=>ps.map(([x,y])=>[s*x,s*y,z]);
   const low=layer(1.052,.035),high=layer(1,.139);
   for(let i=0;i<4;i++){let j=(i+1)%4;quad([low[i],low[j],high[j],high[i]],i%2?0x607088:0xe3efff)}
   quad(high,y=>y<-.43?0xe1f0ff:y<-.22?0x92a7bf:y<.44?0xf6ffff:0xcbdff5)
 });
 const g=new $n();
 g.setAttribute('position',new attrType(new Float32Array(points),3));g.setAttribute('color',new attrType(new Float32Array(rgb),3));
 g.setIndex(idx);g.computeVertexNormals();return g
}
const crestGeo=jCrest(),badgeGeo=jCrest(false),badgeMats={};
function badgeMat(kind){
 return badgeMats[kind]??=(()=>{const [bg,fg,paintIt]=emblemArt[kind];return new Vn({metalness:.35,roughness:.28,side:Kn,transparent:true,map:printSurface(192,192,g=>{
  g.translate(96,96);g.scale(94,94);g.beginPath();g.arc(0,0,1,0,7);g.clip();g.fillStyle=bg;g.fillRect(-1,-1,2,2);g.fillStyle=g.strokeStyle=fg;g.lineCap=g.lineJoin='round';
  paintIt(g,pts=>{g.beginPath();pts.forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p));g.closePath();g.fill()})})})})()
}
function fitBadge(parent,kind,x,y,z,r,yaw){
 k(parent,badgeGeo,jMetal,x,y,z,r,r,r,yaw);const f=k(parent,N,badgeMat(kind),x,y,z+(yaw?-1:1)*r*.05,r*2.03,r*1.78,1,yaw);f.renderOrder=1;return f
}
function fitCrest(parent,x,y,z,r,yaw){
 const mesh=k(parent,crestGeo,jMetal,x,y,z,r,r,r,yaw);mesh.name='Chrome J';return mesh
}

  function forge(style){
    if(wheelLibrary.has(style))return wheelLibrary.get(style);
    const bike=style===2,muscle=style===1, ring=bike?.67:muscle?.729:.773, count=[5,5,7,8,10,6,7,9,5][style]||5;
    let coords=[],colors=[],uvs=[],indices=[];
    function build(material){
      const mesh=new $n();
      mesh.setAttribute('position',new attrType(new Float32Array(coords),3));
      mesh.setAttribute('color',new attrType(new Float32Array(colors),3));
      mesh.setAttribute('uv',new attrType(new Float32Array(uvs),2));
      mesh.setIndex(indices);mesh.computeVertexNormals();
      coords=[];colors=[];uvs=[];indices=[];
      const part=new Dn(mesh,material);part.castShadow=true;part.receiveShadow=true;return part
    }
    function dot(a,r,d,side,c,u=0,v=0){
      coords.push(d,wt(a)*r-ze(a)*side,ze(a)*r+wt(a)*side);
      colors.push(c.r,c.g,c.b);uvs.push(u,v)
    }
    // Surface normals point outward along the axial profile.
    function lathe(points,paint,steps=64){
      let start=coords.length/3;
      const c=new $e(paint);
      for(let i=0;i<points.length;i++){
        let [d,r,v=0]=points[i];
        for(let q=0;q<=steps;q++){
          dot(2*Ke*q/steps,r,d,0,c,q/steps,v);
          if(q&&i){let end=start+i*(steps+1)+q,prev=end-steps-1;
            indices.push(prev-1,prev,end,prev-1,end,end-1)}
        }
      }
    }
    function facet(a,points,color){
      let first=coords.length/3,c=new $e(color);
      for(let pt of points)dot(a,...pt,c);
      for(let q=2;q<points.length;q++)indices.push(first,first+q-1,first+q);
    }
    function stamp(a,shape,depth,face,edge){
      facet(a,shape,face);
      for(let i=0;i<shape.length;i++){
        let p=shape[i],q=shape[(i+1)%shape.length];
        facet(a,[p,q,[q[0],q[1]-depth,q[2]],[p[0],p[1]-depth,p[2]]],edge)
      }
    }
    const lip=bike?.16:.364,bead=bike?.21:.37;
    let half=[[bead-.035,ring-.045,0],[bead,ring+.027,.034],[bead+.01,ring+.079,.114],[bead-.01,.922,.194],[bead-.045,.973,.236],[bead-.093,.994,.31],[0,1,.5]];
    if(bike)half=[[.14,.65,0],[.2,.735,.07],[.23,.819,.15],[.21,.88,.21],[.15,.951,.31],[.08,.989,.4],[0,1,.5]];
    lathe(half.map(([d,r,v])=>[-d,r,v]).concat(half.slice(0,-1).reverse().map(([d,r,v])=>[d,r,1-v])),0xffffff,72);
    const tire=build(rubber);
    for(let side of (bike?[1,-1]:[1])){
      let l=lip*side,inner=ring-.061;
      lathe([[-lip,ring-.018],[l,ring-.018],[l,inner]],0x363944);
      lathe([[l-side*.055,ring-.005],[l+side*.002,ring+.011],[l+side*.021,ring],[l+side*.025,ring-.02],[l+side*.008,ring-.04],[l-side*.027,inner]],bike?0xabc2cd:0xf9fcff);
      lathe([[l,inner+.009],[l+side*.009,inner],[l,inner-.014]],bike?0x39ddac:0x798191);
      let dr=side*(bike?.092:.178),rad=bike?.443:.567;
      lathe([[dr,.017],[dr,rad],[dr+side*.018,rad],[dr+side*.018,.018]],0x666973,48);
      for(let i=0;i<3;i++){
        let r=rad-.026-i*.059;
        lathe([[dr+side*.02,r],[dr+side*.02,r+.007]],0x97999d,48)
      }
      for(let q=0;q<24;q++)for(let r of [rad-.048,rad-.109]){
        let a=q*Ke/12+r*.75;
        facet(a,Array.from({length:6},(_,i)=>[r+.015*wt(i*Ke/3),dr+side*.021,.015*ze(i*Ke/3)]),0x171a20)
      }
      const hub=bike?.142:.199,hd=l-side*(bike?.023:.055);
      lathe([[0,hub],[hd,hub],[hd+.025*side,hub-.024],[hd+.025*side,.015]],0x7d8491,36);
      for(let i=0;i<count;i++){
        let a=i*2*Ke/count;
        for(let flip of [-1,1]){
          const root=hd+.013*side,tip=l-.007*side;
          let shape=style===5?[[.122,root,0],[.154,root,.058],[.354,root+.046,.094],[inner,tip,.217],[inner,tip,.133],[.371,tip,.02]]:
            style===8?[[.122,root,0],[.124,root,.078],[inner,tip,.147],[inner,tip,0]]:muscle?[[.16,root,0],[.16,root,.062],[.48,tip,.102],[inner,tip,.135],[inner,tip,.025],[.42,tip,0]]:
            [[hub*.72,root,0],[hub*.88,root,.064],[.375,tip-.025*side,.073],[inner,tip+.01*side,bike?.126:.163],[inner,tip+.01*side,bike?.073:.098],[.38,tip-.025*side,.017]];
          stamp(a,shape.map(([r,d,y])=>[r,d,y*flip]),.063*side,muscle?(flip===1?0x434952:0x22252c):flip===1?0xf4f5f6:0xb5c1d1,0x414759);
          if(!bike)facet(a,[[.38,tip-.019*side,flip*.023],[inner,tip+side*.015,flip*.102],[inner,tip+side*.015,flip*.116]],0xffffff)
        }
        const lug=hd+side*.031;
        facet(a+Ke/count,Array.from({length:8},(_,j)=>[hub*.697+.036*ze(j*Ke/4),lug,.036*wt(j*Ke/4)]),0x17181f);
        facet(a+Ke/count,Array.from({length:6},(_,j)=>[hub*.697+.021*ze(j*Ke/3),lug+side*.008,.021*wt(j*Ke/3)]),0xc8ced0)
      }
      lathe([[hd+side*.046,0],[hd+side*.046,.082],[hd+side*.033,.095]],muscle?0x142237:bike?0x253340:0x15304a,28);
      lathe([[hd+side*.05,.08],[hd+side*.041,.095]],0xffffff,28);
      jFace(poly=>facet(0,poly.map(([x,y])=>[y*.093,hd+side*.052,-x*.093*side]),0xeaf6ff));
      if(bike){
        lathe([[l+side*.026,inner+.017],[l+side*.027,inner+.028]],0x172733);
        for(let mark=0;mark<7;mark++)facet((mark+.36)*Ke*2/7,[[inner-.008,l+side*.024,-.03],[inner+.016,l+side*.032,-.026],[inner+.016,l+side*.031,.033],[inner-.011,l+side*.026,.058]],0xf7a844);
        stamp(.27,[[inner-.073,.164*side,.019],[inner,.163*side,.013],[inner,.163*side,-.011],[inner-.073,.164*side,-.014]],.033*side,0x181822,0x242935);
      }
      if(!bike)stamp(Ke*.25,[[inner-.063,l,.012],[inner,l,.014],[inner,l,-.014],[inner-.063,l,-.012]],.041,0x13151c,0x282731)
    }
    const rim=build(forged);
    wheelLibrary.set(style,[tire,rim]);return [tire,rim]
  }
// The Demon keeps platinum metal through the center and lip, with a separate faceted stone setting.
const metalHC=(color,metalness,roughness,vertexColors=true)=>surface(new Vn({color,vertexColors,metalness,roughness,side:Kn,envMapIntensity:1.19}),'alloy');
const platinumHC=metalHC(0xfffcf3,.84,.137),chromeHC=metalHC(0xecf6ff,.89,.105),onyxHC=metalHC(0x3a3e46,.86,.24);
// Wheel finishes. Black is the exception, not the rule: machined faces, gunmetal, bronze, gold and polished lips.
const rimMetal={chrome:chromeHC,black:onyxHC,machined:metalHC(0xb9bec5,.92,.20),gunmetal:metalHC(0x6d747d,.92,.26),platinum:platinumHC,cream:metalHC(0xe6dcc0,.04,.55),crimson:metalHC(0xb4161e,.70,.24),mint:metalHC(0x24d8c4,.55,.24),acid:metalHC(0xcdf22a,.10,.35),cobalt:metalHC(0x3450d8,.88,.20),bronze:metalHC(0xa8764a,.92,.27),gold:metalHC(0xd9a441,.95,.20),white:metalHC(0xe9ebee,.18,.30)};
const rimPick={Torque:'gunmetal',Demon:'platinum',Estate:'chrome',Regent:'chrome',Pickup:'machined',Sovereign:'chrome',Cab:'machined',Summit:'chrome',Lowline:'gold',Pulse:'white',Coyote:'gunmetal',Fang:'machined',Van:'bronze',Kaido:'bronze',Classic:'chrome',Baron:'black',Turbine:'gunmetal',Limo:'chrome',Patrol:'machined',Speedster:'chrome',Starfin:'chrome',Baja:'bronze',Rally:'gold',Fastback:'machined',Venom:'black'};
const jewelHC=new Li({vertexColors:true,metalness:.16,roughness:.085,clearcoat:1,clearcoatRoughness:.035,ior:2.33,side:Kn,envMapIntensity:1.9});
const aeroMat=new Vn({vertexColors:true,roughness:.28,metalness:.36,side:Kn});
const glowKit=printSurface(192,320,(g,w,h)=>{
 const p=g.createImageData(w,h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const u=Math.abs((x-w/2)/46),v=Math.abs((y-h/2)/112);
   const side=Math.exp(-4.6*(u-.93)**2-4.3*v**4),bumper=Math.exp(-13*(v-.97)**2-2.1*u**4);
   let n=4*(y*w+x);p.data.set([255,255,255,Math.round(255*Math.min(.92,side+.8*bumper)*Math.min(1,(1.42-v)*3.4))],n)
 }
 g.putImageData(p,0,0)
},true);
const rimGrades={};
function finishWheel(car,style,axle){
 const demon=car.lineName==='Demon',limo=false;
 const black=car.darkRim??(!demon&&((car.profileIndex%4===1||car.profileIndex%4===2)||car.lineName==='Patrol'||limo));
 const mine=car.own;car.wheelFinish=(demon?'Platinum and diamond':({chrome:'Chrome',black:'Black',machined:'Machined alloy',gunmetal:'Gunmetal',bronze:'Bronze',gold:'Gold',white:'White',cream:'Cream steel',crimson:'Crimson',mint:'Mint',acid:'Acid yellow',cobalt:'Cobalt blue'})[mine?.rim[1]||rimPick[car.lineName]||(black?'gunmetal':'chrome')])+' wheels';
 let [rub,hub]=forge(style);axle.add(rub.clone());
 if(demon){
   const metal=new Dn(partHC('platinum'),platinumHC),diamonds=new Dn(partHC('diamonds'),jewelHC);
   axle.add(metal,diamonds);metal.scale.set(1,.966,.966);diamonds.scale.copy(metal.scale);
   const disc=k(axle,O,0x737b85,.165,0,0,.54,.087,.54);disc.rotation.z=Ke/2
 }else{
   let stock=hub.clone();stock.material=rimMetal[mine?.rim[1]]||rimMetal[rimPick[car.lineName]]||(black?rimMetal.gunmetal:chromeHC);axle.add(stock)
 }
 if(mine?.wall){const w=k(axle,sideRing(mine.wall[1],mine.wall[2]),tone(mine.wall[0],.6,0),0,0,0,1,1,1);w.castShadow=false}
 if(mine?.cap){const o=k(axle,O,tone(mine.cap[0],.22,mine.cap[1]>.5?.6:.85),.34,0,0,mine.cap[1],.07,mine.cap[1]);o.rotation.z=Ke/2}
}
const sideRings={};
function sideRing(a,b){return sideRings[a+'/'+b]??=(()=>{const p=[],ix=[],n=48;for(let i=0;i<=n;i++){const t=i/n*2*Ke;p.push(.376,a*wt(t),a*ze(t),b>.895?.374:.376,b*wt(t),b*ze(t));if(i)ix.push(2*i-2,2*i-1,2*i+1,2*i-2,2*i+1,2*i)}const g=new $n();g.setAttribute('position',new An(p,3));g.setIndex(ix);g.computeVertexNormals();return g})()}
function fitAero(car){
 if(car.lineName!=='Demon')return;
 const demon=true;
 const col=demon?0xff1929:car.lineName==="Torque"?0x8bcaff:[0x13edda,0x5461ff,0xed31c8,0xff7738][car.profileIndex%4];
 let mat=rimGrades[col]??=pool(glowKit,col);
 const splash=k(car,N,mat,0,.027,0,demon?4.68:4.22,7.25,1);splash.rotation.x=-Ke/2;
 splash.renderOrder=2;car.kitLight=splash;splash.visible=false
}
function showKit(car,d,day,indoors=false){
 if(!car.skirt)return;
 const on=!car.burnt&&d<(tier===0?13:22);
 car.skirt.visible=on;const light=car.kitLight;
 light.visible=on&&(indoors||ie===car||car.lineName==='Demon'||car.profileIndex%6===0);
 if(light.visible){
    light.material.opacity=indoors?.48:(.09+.57*(1-day))*(.84+.16*skyscape.skyWet.value);
    light.position.y=.049
 }
}

  function runningGear(car,group,wheels,hiRes){
    let style=car.bike?2:car.rim??(car.muscle?1:0);
    group.axles=[];
    for(let [index,pivot] of wheels.entries()){
      const stock=pivot.children.slice(),axle=new pn(),side=car.bike?1:Math.sign(pivot.position.x);
      if(car.bike){
          stock[0].scale.set(1.004,1.004,index?1.36:1.02);
          for(let i=4;i<stock.length;i++){let o=stock[i];o.scale.x*=.89;o.scale.z*=.89}
      }
      const r=car.bike?.333:car.tuneHC?.r??(style===3?.408:car.muscle?.368:.358);
      pivot.add(axle);axle.scale.set(r*side*(car.bike?(index?1.41:1):car.muscle?1.025:index<2?.934:1.036),r,r);
      axle.position.x=car.muscle?side*.021:0;
      if(car.bike||!car.lineName)for(let shape of forge(style))axle.add(shape.clone());else finishWheel(car,style,axle);
      const brake=k(axle,new g0(.56,10,8),car.own?tone(car.own.brake,.35,.2):caliperMat,car.bike?.117:.238,0,.468,car.bike?.04:.078,car.bike?.254:.415,car.bike?.098:.153);
      group.axles.push({pivot,stock,axle,brake})
    }
  }
  function extraWheels(model,close){
    if(!model?.axles)return;
    for(let a of model.axles){
      a.axle.visible=close;
      for(let part of a.stock)part.visible=!close;
      if(close){
        const ang=a.pivot.rotation.x,r=model.axles.length===2?.39:.466;
        a.brake.position.set(a.brake.position.x,r*ze(ang),r*wt(ang));a.brake.rotation.x=-ang
      }
    }
  }
  const shadowStamp=printSurface(256,512,(g,w,h)=>{
    g.fillStyle='black';g.filter='blur(16px)';g.fillRect(43,54,170,404);
    g.filter='blur(7px)';g.fillRect(61,78,134,356);
    for(let x of [49,207])for(let y of [132,380])g.fillRect(x-18,y-27,36,54)
  },true);
  const contactMat=new Gn({map:shadowStamp,opacity:.84,transparent:true,depthWrite:false});
  function pool(map,color){return new Gn({map,color,transparent:true,depthWrite:false,blending:xr})}
  const fanMap=beamTexture(),frontPool=pool(fanMap,0xa3ceff),tailPool=pool(lightDisc,0xff1322),stopPool=pool(lightDisc,0xff1c0f);
  function halo(color){
    const mat=new D0({map:lightDisc,color,transparent:true,blending:xr,depthWrite:false,fog:false});
    return mat
  }
  const lowBeam=halo(0x9acfff),rearLamp=halo(0xff1725),stopLamp=halo(0xff2e22);
  const emitter=H(0xf2ffff),ruby=H(0xff2333);
  // The 23 m automotive spots use a finite near field in getSpotLightInfo.
  // This protects clothing by the grille and leaves the 15 m shop lights alone.
  function refineVehicle(car,body,wheels,high){
    const bike=car.bike,ssCar=car.muscle;
    
    runningGear(car,body,wheels,high);
    body.traverse(o=>{if(o.isMesh&&!o.material.isMeshBasicMaterial){o.receiveShadow=true;o.castShadow=true}});
    if(!car.pools){
      const patch=car.children[0];patch.material=contactMat;
      patch.scale.set(bike?1.08:2.78,bike?2.63:5.88,1);patch.renderOrder=1;car.footprint=patch;
      car.pools=new pn();car.add(car.pools);
      for(let side of [-1,1]){
        let beam=k(car.pools,N,frontPool,side*(bike?.27:1.15),.029,bike?-5.85:-7.7,5.5,bike?10:11.8,1);
        beam.rotation.set(-Ke/2,side*-.075,0,"YXZ");beam.renderOrder=2;
        let red=k(car.pools,N,tailPool,side*(bike?.14:.68),.032,bike?1.18:2.62,bike?.91:1.69,bike?1.64:2.51,1);
        red.rotation.x=-Ke/2;red.renderOrder=2;
      }
    }
    body.fxLenses=new pn();body.add(body.fxLenses);
    function bloom(x,y,z,w,h,rear=false){
      let lamp=new rs(rear?rearLamp:lowBeam);lamp.position.set(x,y,z);lamp.scale.set(w,h,1);
      lamp.renderOrder=4;body.fxLenses.add(lamp);
      if(!rear){let streak=new rs(lowBeam);streak.position.copy(lamp.position);streak.scale.set(w*1.47,h*.123,1);streak.renderOrder=4;body.fxLenses.add(streak)}
    }
    if(bike){
      // One curved row of emitters per bike. Share the box geometry,
      // but let each rider operate their own brake circuit.
      const row=new as(A,H(0xff4934),10),tile=new pn();
      for(let j=0;j<10;j++){
        const step=j-4.5,u=step/4.5;
        tile.position.set(.0206*step,.862+.009*u*u,.972-.016*u*u);
        tile.rotation.set(0,.31*u,.19*u);
        tile.scale.set(.015,.015+.008*ot(u),.009);
        tile.updateMatrix();row.setMatrixAt(j,tile.matrix)
      }
      car.stopStrip=row;body.fxLenses.add(row);
    }
    for(let side of [-1,1]){
      if(bike){
        bloom(side*.13,.85,-.959,.44,.23);bloom(side*.057,.865,.985,.43,.274,true);


      }else if(ssCar){
        bloom(side*.687,.682,-2.26,1.28,.87);
        for(let num of [0,1]){
          const dx=side*(.468+num*.242);
          bloom(dx,.745,2.62,.76,.5,true);
          for(let y of [-.035,.035])k(body.fxLenses,A,ruby,dx,.744+y,2.599,.165,.012,.012);
        }
      }else{
        bloom(side*.697,.615,-1.952,1.36,1.02);
        bloom(side*.756,.875,2.072,1.15,.87,true);
        k(body.fxLenses,new g0(1,16,10),emitter,side*.684,.615,-1.93,.057,.031,.032);
        for(let j=0;j<6;j++){
          const led=k(body.fxLenses,A,emitter,side*(.723+j*.012),.637+j*.016,-1.893+j*.044,.036,.016,.027);
          led.rotation.x=-.35
        }
      }
    }
  }
const fleetForms=new Map(), tags=[], fleetSerial={i:0};
 function batch(details,shell){
    const bins=new Map();
    for(let o of details.children){
      o.updateMatrix();const m=o.material;
      if(!bins.has(m))bins.set(m,{p:[],n:[],uv:[],ix:[]});
      let part=bins.get(m),off=part.p.length/3,geom=o.geometry.clone().applyMatrix4(o.matrix);
      if(o.geometry.gridHC&&m.name==='Glass_Gray'){
        const [nu,nv]=o.geometry.gridHC,p=geom.attributes.position,j=Math.floor(nv/2)*(nu+1),mid=j+Math.floor(nu/2);
        const z=p.getZ(mid),x=p.getX(mid);
        const face=ot(p.getX(j)-p.getX(j+nu))>1?(z<0?'front':'rear'):(x<0?'left':'right');
        (part.panes??=[]).push({face,z,nu,nv,base:off,start:part.ix.length,end:part.ix.length+geom.index.count})
      }
      for(let a of ['position','normal','uv']){
        let dest=a==='position'?part.p:a==='normal'?part.n:part.uv;
        for(let v of geom.attributes[a].array)dest.push(v)
      }
      if(geom.index)for(let idx of geom.index.array)part.ix.push(off+idx);
      else for(let j=0;j<geom.attributes.position.count;j++)part.ix.push(off+j)
    }
    for(let [material,{p,n,uv,ix}] of bins){
      let g=new $n();for(let [id,data,size] of [['position',p,3],['normal',n,3],['uv',uv,2]])g.setAttribute(id,new attrType(new Float32Array(data),size));
      g.setIndex(ix);g.userData.panes=bins.get(material).panes||[];shell.add(new Dn(g,material))
    }
    }
// Headlamp glass: a fluted silver bowl behind clear glass. Tail glass: moulded ribs over a red bowl.
// Real depth: the eye's ray is followed through the glass to a bowl set behind it, so flutes and bulb slide as you walk past.
const lampSeen=[];
function deepLamp(m,kind){
 m.userData.patched=true;m.userData.lamp=kind;lampSeen.push(m);const lit=m.userData.lit={value:.25};
 m.onBeforeCompile=sh=>{sh.uniforms.uLit=lit;
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vR62,vE62;').replace('#include <begin_vertex>','#include <begin_vertex>\nvR62=position;vE62=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz-position;');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vR62,vE62;uniform float uLit;').replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
  {bool ball=abs(vR62.z)<1.06;vec3 d=-normalize(vE62);float deep=ball?.85:.085,t=min(deep/max(abs(d.z),.25),deep*3.);vec3 B=vR62+d*t;vec3 bowl;float core;
   if(ball){float r=length(B.xy),a=atan(B.y,B.x);float cup=smoothstep(1.05,.15,r);float flute=.72+.28*cos(a*22.);float ring=.80+.20*sin(r*30.);bowl=vec3(.16+.62*cup*cup)*flute*ring*(1.-.75*smoothstep(.80,1.02,r));core=1.-smoothstep(.13,.24,r);}
   else{vec2 c=fract(B.xy*vec2(26.,40.))-.5;float cell=1.-dot(c,c)*2.2;vec2 l=normalize(vec2(-.4,.8));bowl=vec3(.20+.55*cell*cell+.30*max(0.,dot(c,l)));core=smoothstep(.10,.0,length(fract(B.xy*vec2(6.5,1.)+vec2(0.,.30))-.5)-.02)*.5;}
   ${kind==='red'?`vec3 tint=vec3(.62,.012,.016);bowl*=tint*(.55+.9*cos(vR62.y*210.)*cos(vR62.y*210.));diffuseColor.rgb=bowl*.9;totalEmissiveRadiance=tint*(.16+.75*core+.25*bowl.r)*(.55+uLit*1.5);`
    :kind==='amber'?`vec3 tint=vec3(.95,.30,.02);diffuseColor.rgb=bowl*tint;totalEmissiveRadiance=tint*bowl*.28;`
    :`diffuseColor.rgb=bowl*vec3(.88,.94,1.);totalEmissiveRadiance=vec3(.92,.96,1.)*(core*(.35+uLit*5.)+bowl*bowl*(.05+uLit*.9));`}}`)};
 m.customProgramCacheKey=()=>'lamp62'+kind;return m}
const lampLens=(kind,color)=>deepLamp(new Li({name:'Lamp '+kind,color,metalness:0,roughness:.35,clearcoat:1,clearcoatRoughness:.02,ior:1.55,envMapIntensity:1.5,side:Kn}),kind);
const bulbHC=new Li({name:'Projector',color:0x9fb0c0,metalness:.75,roughness:.06,clearcoat:1,clearcoatRoughness:.02,envMapIntensity:1.7,emissive:0xdfeaff,emissiveIntensity:.12});bulbHC.userData.patched=true;
function ribbed(m,code){m.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vR62;').replace('#include <begin_vertex>','#include <begin_vertex>\nvR62=position;');sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vR62;').replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n{'+code+'}')};m.customProgramCacheKey=()=>'rib'+code.length;return m}
function fleetForm(kind,own=false){
    const formKey=kind+(own?'*':'');if(fleetForms.has(formKey))return fleetForms.get(formKey);
    const truck=kind==="Pickup",bus=kind==="Shuttle",tall=bus||truck||kind==="Summit",fast=kind==="Torque";
    const black=autoCoat(0x1d2834),ivory=black;
    const Ci=(...xyz)=>new Sn(...xyz);    const glass=surface(new Vn({name:'Glass_Gray',color:0x13202c,roughness:.12,metalness:.47,side:Kn,envMapIntensity:.38}),'glass');
    const graphite=new Vn({color:0x161a20,metalness:.29,roughness:.45,side:Kn}),
      joint=new Vn({color:0x05070c,roughness:.76,side:Kn}),
      bezel=surface(new Vn({color:0xd3dae0,metalness:.96,roughness:.10,side:Kn}),'alloy'),
      darkChrome=surface(new Vn({color:0x313946,metalness:.84,roughness:.25,side:Kn}),'alloy'),
      redGlass=lampLens('red',0x9e0010),
      lens=lampLens('clear',0xe8f0f6),amber=lampLens('amber',0xff902c),led=H(own&&personal[kind].body.drl||0xf2fbff),scarlet=H(0xff2230);
led.side=scarlet.side=amber.side=Kn;
const door=black;glass.transparent=true;glass.opacity=tall?.23:.13;glass.depthWrite=false;
    const shell=new pn(),details=new pn(),ellipsoid=new g0(1,10,7);
    const group=(m,geo,x,y,z,w,h,l,yaw=0)=>k(details,geo,m,x,y,z,w,h,l,yaw);
    const box=(m,...a)=>group(m,A,...a),oval=(m,...a)=>group(m,ellipsoid,...a);
    const bar=(m,a,b,r)=>{
      const d=Ci(...b).sub(Ci(...a)),center=Ci(...a).addScaledVector(d,.5);
      let rod=group(m,O,center.x,center.y,center.z,r,d.length(),r);
      rod.quaternion.setFromUnitVectors(Ci(0,1,0),d.normalize());return rod
    };
    // Continuous parametric sheets for stamped metal, side glass and the hood.
    function sheet(mat,nu,nv,f){
      const xyz=[],uv=[],ix=[];
      for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
        let u=i/nu,v=j/nv,p=f(u,v);
        xyz.push(...p.slice(0,3));uv.push(p[3]??u,p[4]??v);
        let end=j*(nu+1)+i,beg=end-nu-1;
        if(i&&j)ix.push(beg-1,beg,end,end,end-1,beg-1)
      }
      const geom=new $n();
      geom.setAttribute('position',new attrType(new Float32Array(xyz),3));
      geom.setAttribute('uv',new attrType(new Float32Array(uv),2));
      geom.gridHC=[nu,nv];geom.setIndex(ix);geom.computeVertexNormals();
      // Panels face out of the car. A panel wound the other way would shadow itself.
      {const N0=geom.attributes.normal.array;let out=0;for(let i=0;i<xyz.length;i+=3)out+=N0[i]*xyz[i]+N0[i+1]*(xyz[i+1]-.6)+N0[i+2]*xyz[i+2]*.6;if(out<0){for(let i=0;i<ix.length;i+=3){const q=ix[i];ix[i]=ix[i+1];ix[i+1]=q}geom.setIndex(ix);for(let i=0;i<N0.length;i++)N0[i]=-N0[i]}}
      details.add(new Dn(geom,mat))
    }
    let belt,cabin,cityCharger=null;
    if(!bus){
      cityCharger=loftBody(kind,{sheet,box,oval,bar,label:(mat,x,y,z,w,h,yaw)=>{const o=k(details,N,mat,x,y,z,w,h,1,yaw);o.nearOnly=true},m:{paint:black,glass,graphite,joint,bezel,darkChrome,redGlass,amber,led,scarlet,lens}},own);
      belt=cityCharger.belt;cabin=cityCharger.cabin
    }else{
    const width=z=>.992-.018*wt(z*2.24)-.052*(z/2.5)**4-.215*(Math.abs(z)/2.5)**26;
    belt=z=>.942+.037*z-.043*(z/2.5)**4+.025*Math.exp(-((z+1.53)**2)*7);
    const lip=z=>{let a=Math.abs(z)-1.48;return Math.abs(a)<.427?.369+Math.sqrt(.427**2-a*a):.17};
    const flank=(z,v)=>width(z)-.047*(1-v)**5-.032*v**8+.018*ze(v*Ke)-.012*Math.exp(-((v-.79)**2)*400);
    for(let side of [-1,1]){
      for(let [a,b,m] of [[-2.5,-1.023,black],[-1.023,1.053,door],[1.053,2.5,black]]){
        sheet(m,44,10,(u,v)=>{
          let z=a+(b-a)*u,y=lip(z)+(belt(z)-lip(z))*v;
          return [side*flank(z,v),y,z,u,v]
        })
      }
      for(let z of [-1.023,1.053]){
        sheet(joint,1,21,(u,v)=>[side*(flank(z,v)+.004),.17+(belt(z)-.17)*v,z+(u-.5)*.009])
      }
      for(let z of [-1.48,1.48]){
        sheet(joint,42,1,(u,v)=>{
          let a=Ke*u;return [side*(width(z+.427*wt(a))-.014-.26*v),.37+.427*ze(a),z+.427*wt(a)]
        });
        sheet(black,42,4,(u,v)=>{
          let a=Ke*u,d=.415+.03*v,z1=z+d*wt(a);
          return [side*(width(z1)+.013+.017*ze(Ke*v)),.365+d*ze(a),z1]
        });
        for(let q of [-1,1])box(joint,side*.895,.263,z+q*.418,.135,.224,.017)
      }
      box(graphite,side*.927,.189,0,.084,.074,2.13);
      box(darkChrome,side*.975,.224,0,.022,.025,2.09);
      for(let z of [-.14,.81]){
        oval(graphite,side*(width(z)-.001),belt(z)-.117,z,.018,.042,.135);
        oval(darkChrome,side*(width(z)+.014),belt(z)-.105,z,.026,.025,.118);
        box(bezel,side*(width(z)+.037),belt(z)-.097,z,.009,.009,.164)
      }
    }
    box(joint,0,.32,0,1.65,.34,4.76);
    // Crown the horizontal panels and roll their outside edges into the wings.
    sheet(black,30,36,(u,v)=>{
      let a=u*2-1,z=-2.5+v*5;
      return [a*(width(z)-.032),((ot(a)<.82&&z>-1.05&&z<(truck?.55:1.49))?.46:belt(z))+.061*(1-a**8)+.014*(1-a*a)+.02*Math.exp(-((ot(a)-.58)**2)*196)*(1-a**12),z]
    });
    for(let side of [-1,1]){
      sheet(joint,1,20,(u,v)=>{
        let a=.68+.008*u,z=-2.5+v*1.47;
        return [side*a*(width(z)-.032),belt(z)+.061*(1-a**8)+.014*(1-a*a)+.02*Math.exp(-((a-.58)**2)*196)*(1-a**12)+.002,z]
      });
      // Bumpers, valances and plates recess into the front and rear fascias.
      const front=side<0;
      sheet(black,22,7,(u,v)=>{
        let a=u*2-1;return [.723*a,.17+v*(belt(side*2.5)-.17),side*(2.5+.036*(1-a*a)-.048*(1-v)**8)]
      });
      box(graphite,0,.245,side*2.49,1.49,.114,.061);
      box(meshGrille,0,.365,side*2.525,front?1.21:1.14,.134,.044);
      box(darkChrome,0,.274,side*2.538,1.29,.027,.025)
    }
    // Greenhouse. Rounded, swept windshields, slim roof rails and four door frames.
    cabin=(u,v,d)=>{
      if(bus)return [d*(.926-.034*v),1.031+1.378*v,-2.383+4.779*u+.216*v*(1-2*u)];let z=(-1.225+(tall?.46:.837)*v)*(1-u)+((truck?.61:tall?2.32:1.735)-(truck?.15:tall?.22:.82)*v)*u;
      return [d*(.886-(tall?.089:.174)*v+.012*ze(Ke*v)-.033*(2*u-1)**4),belt(z)+.049+((bus?1.34:tall?.815:fast?.442:.51)-.033*z)*v+.026*(1-(u*2-1)**2)*v,z]
    };
    for(let side of [-1,1]){
      const edges=[0,.036,.062,.455,.493,.79,.813,.895,1];
      for(let j=1;j<edges.length;j++){
        sheet([0,ivory,joint,glass,graphite,glass,graphite,glass,ivory][j],14,7,(u,v)=>cabin(edges[j-1]+u*(edges[j]-edges[j-1]),v,side))
      }
      sheet(bezel,30,1,(u,v)=>{let q=cabin(u,.025*v,side);q[0]+=.004*side;return q});
      sheet(joint,30,1,(u,v)=>{let q=cabin(u,.95+.05*v,side);q[0]+=.004*side;return q});
      sheet(glass,28,10,(u,v)=>{
        let a=u*2-1,[w,y,z]=cabin(+(side>0),v,1);
        return [a*w,y+.043*(1-a*a),z+side*(.132-.056*v)*(1-a*a)]
      });
      // Roof and rocker details.
      box(graphite,side*.899,1.019,-.784,.198,.043,.071);
      oval(black,side*1.045,1.071,-.786,.137,.081,.096);
      oval(bezel,side*1.045,1.078,-.719,.111,.059,.023);;
    }
    sheet(ivory,18,9,(u,v)=>{
      let a=u*2-1,[w,y,z]=cabin(v,1,1);
      return [a*w,y+.047*(1-a*a)+.014*ze(Ke*v),z+(2*v-1)*.076*(1-a*a)]
    });
    for(let side of [-1,1]){
      // Wraparound lamps and reflectors.
      box(graphite,side*.672,.693,-2.506,.505,.212,.078);
      box(darkChrome,side*.671,.693,-2.546,.467,.168,.017);
      box(joint,side*.678,.694,-2.56,.444,.134,.024);
      box(led,side*.68,.767,-2.577,.441,.017,.013);
      box(led,side*.886,.707,-2.577,.025,.121,.012);
      for(let p of [.55,.735]){
        oval(bezel,side*p,.688,-2.581,.078,.069,.034);
        oval(led,side*p,.693,-2.608,.06,.053,.019)
      }
      box(amber,side*.905,.71,-2.428,.043,.11,.185,side*-.23);
      box(led,side*.718,.382,-2.526,.151,.029,.017);
      box(graphite,side*.634,.833,2.507,.594,.215,.1);
      box(redGlass,side*.635,.833,2.554,.566,.177,.021);
      box(joint,side*.622,.823,2.563,.44,.089,.014);
      box(scarlet,side*.637,.891,2.572,.534,.023,.014);
      box(scarlet,side*.637,.766,2.572,.534,.022,.014);
      box(scarlet,side*.891,.828,2.572,.031,.136,.014);
      box(redGlass,side*.909,.825,2.385,.032,.163,.288,side*.225);
      for(let q=0;q<6;q++)box(scarlet,side*(.423+q*.024),.824,2.578,.014,.063,.017);
      box(ruby,side*.729,.389,2.529,.191,.028,.018);
      oval(bezel,side*.67,.217,2.516,.102,.065,.08);
      oval(joint,side*.67,.217,2.558,.089,.053,.05);
    }
    box(darkChrome,0,.681,-2.54,.966,.327,.04);
    box(meshGrille,0,.687,-2.568,.916,.273,.024);
    box(graphite,0,.824,2.535,.683,.185,.05);
    box(scarlet,0,.891,2.57,.774,.019,.015);
    box(scarlet,0,.765,2.57,.78,.016,.015);
    box(graphite,0,.599,2.547,.523,.25,.028);
    box(bezel,0,.583,2.565,.365,.154,.012);
    box(led,0,.688,2.567,.127,.012,.017);
    for(let d of [-1,1]){
      for(let j=0;j<2;j++){
        
        sheet(joint,32,1,(u,v)=>{
          let a=u*2-1,[w,y,z]=cabin(+(d>0),j,1);
          return [a*w,y+.043*(1-a*a)-.021+.042*v,z+d*((.132-.056*j)*(1-a*a)+.012)]
        })
      }
      for(let i=0;i<9;i++){
        let v=.089+i*.095;
        if(d>0)sheet(darkChrome,20,1,(u,t)=>{
          let a=u*2-1,[w,y,z]=cabin(1,v,1);
          return [a*w,y+.043*(1-a*a)+t*.003,z+(.132-.056*v)*(1-a*a)+.007]
        })
      }
    }
    const trim=U(0x423936),hide=U(0x786657),mist=U(0x9d8173);
    if(fast){
      box(black,0,.994,-1.69,.79,.128,.76).rotation.x=-.095;
      box(joint,0,.963,-2.067,.72,.084,.056);
      for(let i=-5;i<=5;i++) box(bezel,i*.059,.966,-2.099,.006,.064,.011)
    }
    if(kind==='Regent'){
      for(let i=-10;i<=10;i++)box(bezel,i*.041,.689,-2.591,.011,.246,.013);
      for(let side of [-1,1])for(let i=0;i<5;i++)box(led,side*.86,.49+i*.03,-2.558,.054,.014,.023);
    }
    if(truck){
      box(graphite,0,1.063,1.51,1.57,.075,1.73);
      for(let r=-6;r<=6;r++)box(darkChrome,r*.117,1.12,1.51,.021,.046,1.69);
      for(let side of [-1,1])box(black,side*.823,1.18,1.51,.16,.34,1.85);
      box(black,0,1.16,2.392,1.82,.38,.12);box(joint,0,1.24,2.465,.33,.054,.038)
    }
    if(kind==='Cab'||kind==='Patrol'){
      box(joint,0,1.589,.18,.8,.08,.32);
      if(kind==='Cab')box(amber,0,1.69,.18,.64,.174,.25)
    }
    if(bus){
      for(let side of [-1,1]){
        box(black,side*.762,1.22,-1.37,.095,.71,.12);
        box(bezel,side*.78,1.589,-1.37,.174,.08,.22)
      }
      box(graphite,0,2.42,.93,1.3,.183,1.47)
    }
    for(let d of [-1,1]){


      bar(darkChrome,[d*.63,.206,1.72],[d*.66,.206,2.51],.067);
      // Door reveal, sill, rain streaks, leather bolsters and headrests.
      for(let j=0;j<10;j++){let y=.225+j*.069;box(joint,d*(flank(-.01,(y-.17)/.774)+.003),y,-.012,.007,.072,.009)}

      for(let pos of truck?[.19]:[.19,1.12]){
        box(trim,d*.409,.73,pos-.215,.619,.17,.588);
        box(trim,d*.409,.937,pos,.602,.611,.133).rotation.x=.14;
        for(let i of [-1,1])oval(hide,d*.409+i*.235,.954,pos-.07,.067,.27,.112);
        for(let i=-3;i<=3;i++)box(hide,d*.409+i*.056,.999,pos-.074,.048,.369,.02).rotation.x=.14;
        for(let i of [-1,1])box(bezel,d*.409+i*.091,1.245,pos+.044,.013,.146,.013);
        oval(trim,d*.409,1.365,pos+.045,.194,.121,.091)
      }
      if(tall&&!truck)bar(bezel,[d*.659,bus?2.506:1.897,-.71],[d*.659,bus?2.506:1.897,1.98],.025)
    }
    bar(graphite,[.555,1.095,2.12],[.565,1.803,2.292],.008);

    }
    const luxury=['Regent','Cab','Limo','Sovereign','Lowline','Starfin'].includes(kind),suv=['Summit','Baron','Baja','Van'].includes(kind),drag=['Demon','Venom','Turbine'].includes(kind),compactCar=['Pulse','Rally'].includes(kind),
    trim=U(luxury?0x65402b:suv?0x51342b:drag?0x95121a:kind==='Estate'?0x986d45:0x384451),
    hide=U(luxury?0x8f6b51:suv?0xb69976:drag?0x341519:kind==='Fang'?0x733328:0x222834);
    // Coved binnacle, vents, real controls, cut lines and passenger-side latch.
    const dy=bus?.27:cityCharger.seat[0],dz=bus?-1.033:cityCharger.seat[1];
    const dash=(m,x,y,z,w,h,d)=>box(m,x,y+dy,z+dz,w,h,d);
    const knob=(m,x,y,z,r,h)=>group(m,O,x,y+dy,z+dz,r,h,r).rotation.x=Ke/2;
    dash(trim,.492,1.016,-.57,.626,.068,.02);
    dash(bezel,.492,.982,-.554,.627,.005,.015);
    if(suv||kind==='Coyote'){
      dash(joint,-.21,1.06,-.516,.9,.209,.069);
      dash(bezel,-.21,.952,-.484,.896,.006,.009);
      dash(trim,0,.895,-.423,.345,.06,.02);
      for(let j=0;j<4;j++)dash(darkChrome,0,.906-.01*j,-.409,.328,.006,.014)
    }else if(luxury){
      dash(trim,0,1.064,-.498,.348,.071,.055);
      knob(bezel,0,1.067,-.46,.045,.021);knob(joint,0,1.067,-.444,.038,.014);
      for(let i=0;i<12;i++)dash(led,.032*ze(i*Ke/6),1.067+.032*wt(i*Ke/6),-.435,.003,.005,.002).rotation.z=-i*Ke/6;
      if(kind==='Cab'){dash(joint,.271,1.098,-.579,.19,.082,.093);for(let i=0;i<7;i++)dash(amber,.215+i*.018,1.099,-.531,.011,.023,.003)}
    }else if(drag||kind==='Fang'){
      for(let x of [-.526,-.282]){
        knob(trim,x,1.054,-.529,.126,.044);knob(joint,x,1.054,-.502,.119,.014)
      }
      for(let x of [-.084,.084]){
        knob(bezel,x,1.103,-.531,.055,.023);knob(joint,x,1.103,-.516,.049,.014);
        for(let n=-2;n<=2;n++)dash(darkChrome,x,1.103+n*.014,-.507,.078,.006,.006)
      }
    }else if(compactCar||kind==='Estate'){
      dash(joint,0,1.084,-.511,compactCar?.237:.32,.158,.035);
      dash(bezel,0,1.004,-.493,compactCar?.237:.32,.005,.01)
    }else{
      for(let d of [-1,1]){
       dash(bezel,d*.151,.995,-.433,.05,.179,.028);
       for(let n=0;n<9;n++)dash(joint,d*.151,.924+n*.018,-.417,.039,.015,.014)
      }
      if(kind==='Patrol')dash(joint,.29,1.04,-.48,.24,.187,.045)
    }
    dash(graphite,0,.899,-.879,1.68,.299,.545);
    dash(joint,0,1.046,-.838,1.682,.031,.464);
    if(truck){
       dash(bezel,.494,1.012,-.591,.647,.037,.024);
       for(let x of [.212,.77])knob(joint,x,1.013,-.574,.009,.008);
       for(let i=0;i<7;i++)dash(joint,.415+.027*i,1.013,-.577,.009,.018,.005).rotation.z=-.37
    }else if(kind==='Summit'){
       dash(darkChrome,.493,1.009,-.599,.674,.047,.018);
       dash(bezel,.493,.989,-.588,.674,.006,.009);
       for(let d of [-1,1])dash(darkChrome,d*.159,.965,-.454,.008,.208,.027)
    }else dash(darkChrome,.493,1.001,-.599,.66,.015,.018);
    dash(joint,.476,.904,-.599,.448,.159,.02);
    dash(graphite,.476,.904,-.583,.437,.147,.017);
    dash(bezel,.476,.956,-.57,.104,.012,.013);
    for(let x of [-.724,.739]){
      dash(joint,x,.99,-.588,.151,.121,.04);
      for(let i=0;i<5;i++)dash(darkChrome,x,.95+i*.02,-.566,.127,.008,.027).rotation.x=-.34;
      dash(bezel,x,.99,-.549,.043,.012,.017)
    }
    dash(joint,-.404,1.011,-.566,.446,.243,.095);
    dash(graphite,-.404,1.149,-.605,.475,.026,.189);
    for(let d of [-1,1]){
      dash(darkChrome,-.404+d*.22,1.019,-.556,.013,.183,.067);
      bar(joint,[-.405,.944+dy,-.436+dz],[-.405+d*.162,.964+dy,-.401+dz],.011);
      dash(graphite,-.405+d*.162,.964,-.401,.051,.031,.031);
    }
    knob(graphite,-.404,.935,-.464,.052,.187);
    dash(graphite,0,.875,-.547,.359,.367,.137);
    dash(joint,0,.945,-.472,.334,.181,.021);
    dash(darkChrome,0,1.036,-.463,.338,.008,.023);
    for(let side of [-1,1]){
      let x=side*.14;
      knob(bezel,x,.958,-.456,.024,.022);knob(joint,x,.958,-.442,.021,.014);
      dash(led,x,.972,-.434,.003,.008,.003);
      for(let j=0;j<3;j++)dash(darkChrome,x,.874+.017*j,-.456,.044,.012,.016);
      for(let j=0;j<4;j++)dash(joint,side*.078,1.073+j*.012,-.536,.145,.007,.083)
    }
    for(let i=-2;i<3;i++)dash(darkChrome,i*.043,.876,-.45,.039,.016,.017);
    for(let j=-1;j<=1;j++){
      knob(darkChrome,j*.09,.799,-.467,.034,.027);knob(graphite,j*.09,.799,-.448,.031,.018);
      dash(j===-1?led:j===1?scarlet:bezel,j*.09,.821,-.437,.006,.013,.004);
    }
    dash(graphite,0,.633,.07,.235,.331,.963);
    dash(joint,0,.804,-.208,.189,.021,.308);
    dash(darkChrome,0,.821,-.208,.047,.014,.177);
    if(luxury){
      group(bezel,O,0,.835,-.231,.056,.042,.056);group(joint,O,0,.86,-.231,.05,.014,.05)
    }else if(!suv){
    if(drag||fast)dash(trim,0,.902,-.235,.093,.041,.058);
    knob(graphite,0,.896,-.235,.037,.061);
    dash(joint,0,.856,-.235,.028,.078,.037)}

        if(bus){
      // Low-floor shuttle, front door on curb side and a full-height destination box.
      box(black,0,.977,-1.982,1.868,.236,1.031);
      box(graphite,0,1.272,-1.924,1.776,.28,.49);
      box(black,0,2.376,-2.175,1.884,.366,.264);
      box(joint,0,2.355,-2.316,1.789,.294,.033);
      box(black,0,1.06,2.312,1.888,.15,.36);
      box(graphite,0,2.579,.53,1.34,.191,1.848);
      for(let i=0;i<11;i++)box(darkChrome,0,2.685,i*.123-.18,1.24,.017,.027);
      for(let d of [-1,1]){
        box(black,d*.923,1.066,0,.111,.271,4.846);
        box(graphite,d*.936,1.768,0,.029,.059,4.496);
        box(black,d*.927,2.414,0,.101,.165,4.63);
        for(let i=0;i<6;i++){
          let z=-1.843+i*.742;
          box(glass,d*.956,1.784,z,.014,1.003,.692);
          box(darkChrome,d*.968,1.938,z,.015,.023,.696);
          box(bezel,d*.96,1.745,z-.362,.015,1.12,.02);
          if(i>=3){box(trim,d*.526,1.112,z,.557,.725,.132);box(hide,d*.526,.891,z-.18,.544,.21,.462)}
        }
        for(let i of [0,1,2])box(amber,d*(.363+i*.218),2.516,-2.317,.124,.042,.032);
        for(let z of [-1.96,0,1.966])box(amber,d*.986,1.094,z,.034,.068,.125);
        for(let z of [-2.265,2.246])box(black,d*.898,1.846,z,.136,1.38,.108);
        box(bezel,d*.975,1.154,.09,.065,.073,4.677);
        box(joint,d*.959,1.256,0,.028,.147,4.487);
        box(led,d*.965,2.254,0,.014,.025,4.419);

        bar(graphite,[d*.896,2.146,-2.136],[d*1.21,2.144,-2.279],.029);
        box(graphite,d*1.204,1.914,-2.273,.218,.469,.113);
        box(bezel,d*1.204,1.914,-2.212,.201,.415,.021);
        box(black,d*.96,1.832,2.348,.129,1.18,.182);
        for(let y of [1.88,2.142])box(redGlass,d*.843,y,2.444,.139,.202,.039)
      }
      for(let j=0;j<2;j++){
        let z=.27+j*.461;
        box(joint,1.008,1.356,z,.042,1.975,.461);
        box(glass,1.036,1.442,z,.033,1.674,.391);
        box(amber,1.054,.424,z,.019,.083,.396);
        box(bezel,1.059,1.257,z,.04,.051,.431)
      }
    }
    if(!bus){
      // Instrument stack, turn stalk, vent louvers and stitched seat edges.
      box(joint,0,.931,-.538,.313,.157,.018);
      box(H(0x146286),0,.93,-.524,.281,.141,.011);
      for(let r=0;r<5;r++)box(H(0x99e2e2),-.121,.9+r*.012,-.517,.018+r*.005,.005,.006);
      for(let j=0;j<3;j++)box(led,.073,.902+j*.017,-.515,.09-.011*j,.004,.005);
      for(let d of [-1,1]){
        box(joint,.21*d,.96,-.579,.076,.136,.047);
        for(let r=0;r<7;r++)box(darkChrome,.21*d,.906+r*.017,-.551,.072,.007,.009);
        for(let y of [.74,.786,.832])oval(bezel,.117*d,y,-.526,.014,.014,.019);
        bar(graphite,[-.404,1,-.454],[-.404+d*.216,1.05,-.501],.016)
      }
    }

    // Stamp the brightwork into the shared model along with the lamp housings.
    if(bus){
       for(let d of [-1,1])for(let i of [0,1,2]){
         const z=-.33+i*.828;
         box(amber,d*.347,1.593,z,.027,1.56,.027);
         box(amber,d*.347,2.225,z,.037,.027,.83)
       }
    }

    // Far shells use the same control surfaces, silhouette and wheel openings.
    // Store one reduced template per body style, then reuse it across the fleet.
    function distantForm(){
       let bins=[0,1,2].map(()=>({p:[],ix:[],colors:[],normal:[]}));
       const softBall=new g0(1,7,4);
       for(let o of details.children){
         if(o.nearOnly)continue;
         const m=o.material,g=o.geometry,a=m===black?0:m===glass?1:2;
         const tile=bins[a],c=m.color,grid=g.gridHC;
         const mid=o.position,sc=o.scale;
         if(!grid){
            // Keep glazing, lights, mirrors, seats and substantial metalwork.
            let big=Math.max(sc.x,sc.y,sc.z),size=sc.x*sc.y*sc.z;
            if(big<.105&&m!==led&&m!==scarlet&&m!==amber)continue;
            if(size<.00053&&big<.36&&m!==led&&m!==scarlet&&m!==amber&&m!==ruby)continue;
            if(g===O&&sc.x<.025||g===ellipsoid&&big<.12&&m!==led&&m!==joint)continue;
            if(ot(mid.z)<1.36&&ot(mid.x)<.35&&big<.38)continue
         }
         const scalar=tile.p.length/3;
         if(grid){
            const [nx,ny]=grid,cols=nx>36?18:nx>15?12:nx>5?6:nx,rows=ny>27?17:ny>6?6:ny;
            let pos=g.attributes.position.array,nor=g.attributes.normal.array;
            for(let row=0;row<=rows;row++)for(let col=0;col<=cols;col++){
               let v=3*(Ii(row*ny/rows)*(nx+1)+Ii(col*nx/cols));
               tile.p.push(pos[v],pos[v+1],pos[v+2]);tile.normal.push(nor[v],nor[v+1],nor[v+2]);
               if(row&&col){
                 let end=scalar+row*(cols+1)+col,beg=end-cols-1;
                 tile.ix.push(beg-1,beg,end,end,end-1,beg-1)
               }
            }
         }else{
            o.updateMatrix();
            const geom=(g===ellipsoid?softBall:g).clone().applyMatrix4(o.matrix);
            for(let v of geom.attributes.position.array)tile.p.push(v);
            for(let v of geom.attributes.normal.array)tile.normal.push(v);
            if(geom.index)for(let j of geom.index.array)tile.ix.push(scalar+j);
            else for(let j=0;j<geom.attributes.position.count;j++)tile.ix.push(scalar+j)
         }
         if(a===2){
            const gain=m===bezel?2.12:m===led||m===scarlet||m===redGlass||m===amber?1.62:1;
            for(let n=scalar;n<tile.p.length/3;n++)tile.colors.push(c.r*gain,c.g*gain,c.b*gain)
         }
       }
       let compact=new pn();
       const materials=[black,surface(new Vn({name:'Glass_Gray',color:0x101c27,roughness:.14,metalness:.4,side:Kn}),'privacy'),new Vn({vertexColors:true,side:Kn,roughness:.42,metalness:.35})];
       for(let [i,data] of bins.entries()){
          let g=new $n();
          g.setAttribute("position",new attrType(new Float32Array(data.p),3));
          g.setAttribute("normal",new attrType(new Float32Array(data.normal),3));
          if(i===0){
            const uv=new Float32Array(data.p.length/3*2);
            for(let j=0,v=0;j<data.p.length;j+=3,v+=2){
              const nx=Math.abs(data.normal[j]),ny=Math.abs(data.normal[j+1]),nz=Math.abs(data.normal[j+2]);
              uv[v]=data.p[j+(nx>ny&&nx>nz?2:0)]*.34;
              uv[v+1]=data.p[j+(ny>=nx&&ny>=nz?2:1)]*.34
            }
            g.setAttribute('uv',new attrType(uv,2))
          }
          if(i===2)g.setAttribute("color",new attrType(new Float32Array(data.colors),3));
          g.setIndex(data.ix);
          let body=new Dn(g,materials[i]);body.receiveShadow=true;body.castShadow=i===0;
          compact.add(body)
       }
       return compact
    }

    batch(details,shell);
    for(const d of [-1,1]){
      const c=cityCharger;if(c&&c.crestSize>0){const at=[0,c.crestY[d<0?0:1],d*c.crest[d<0?0:1],d>0&&own&&personal[kind].body.T?.badge||c.crestSize,d<0?Ke:0];own?fitBadge(shell,kind,...at):fitCrest(shell,...at)}
      if(!c)fitCrest(shell,0,d<0?.704:.837,d*2.655,.098,d<0?Ke:0)
    }
    let result={shell,black,glass,cabin,belt,charger:cityCharger,compact:distantForm()};fleetForms.set(formKey,result);return result
}
const padGeo=new g0(1,14,10);
// Cache seated occupants as one mesh per combination of clothes and skin.
const cabinCache=new Map(),cabinMat=new Vn({vertexColors:true,roughness:.72});
  // Rigid clothing and belts are cached separately from the articulated arms.
  function bakeSeat(seat,key){
    let geometry=cabinCache.get(key);
    if(!geometry){
      const pos=[],norm=[],colour=[],idx=[];
      for(const mesh of seat.children){
        mesh.updateMatrix();
        const local=mesh.geometry.clone().applyMatrix4(mesh.matrix),offset=pos.length/3,c=mesh.material.color;
        for(const v of local.attributes.position.array)pos.push(v);
        for(const v of local.attributes.normal.array)norm.push(v);
        for(let i=0;i<local.attributes.position.count;i++)colour.push(c.r,c.g,c.b);
        if(local.index)for(const i of local.index.array)idx.push(offset+i);
        else for(let i=0;i<local.attributes.position.count;i++)idx.push(offset+i)
      }
      geometry=new $n();
      for(const [name,values] of [['position',pos],['normal',norm],['color',colour]])geometry.setAttribute(name,new An(values,3));
      geometry.setIndex(idx);cabinCache.set(key,geometry)
    }
    seat.clear();seat.add(new Dn(geometry,cabinMat))
  }
// One indexed draw per distant wheel. Keep the spoke openings, dark barrel and machined rim.
const commuterRimsHC=new Map();
function roadWheelHC(style,dark){
 const key=style*2+Number(dark);
 if(commuterRimsHC.has(key))return commuterRimsHC.get(key);
 const p=[],colors=[],ix=[];
 function quad(color,points){
   let base=p.length/3,t=new $e(color);
   for(let [x,r,a] of points){p.push(x,r*wt(a),r*ze(a));colors.push(t.r,t.g,t.b)}
   ix.push(base,base+1,base+2,base,base+2,base+3)
 }
 const spoke=dark?0x384052:0xcad3df,lip=dark?0x6b7587:0xf6fcff;
 const n=[5,5,7,8,10,6,7,9,5][style]||6;
 for(let j=0;j<28;j++){
   const a=j*Ke/14,b=(j+1)*Ke/14;
   for(let [x,r,y,t,c] of [[-.33,.89,-.28,1,0x16191c],[-.28,1,.283,1,0x141519],[.283,1,.368,.913,0x242428],[.368,.913,.368,.745,0x17191e],[.368,.745,.372,.697,lip],[.212,.697,.212,.01,0x23272e],[.379,.165,.379,0,spoke],[-.33,0,-.33,.89,0x191a1d]])
    quad(c,[[x,r,a],[y,t,a],[y,t,b],[x,r,b]])
 }
 for(let j=0;j<n;j++)for(let dir of [-1,1]){
    let a=2*Ke*j/n;
    quad(dir===1?spoke:dark?0x222730:0x828d9f,[[.363,.114,a],[.363,.114,a+dir*.35],[.364,.719,a+.118*dir],[.37,.719,a+.033*dir]])
 }
 const g=new $n();
 g.setAttribute('position',new attrType(new Float32Array(p),3));g.setAttribute('color',new attrType(new Float32Array(colors),3));
 g.setIndex(ix);g.computeVertexNormals();
 const m=new Dn(g,new Vn({vertexColors:true,side:Kn,roughness:.43,metalness:.23}));
 commuterRimsHC.set(key,m);return m
}

const streetTypesHC=['Regent','Cab','Fang','Estate','Summit','Torque','Pulse','Regent','Pickup','Pulse','Torque','Shuttle','Estate','Fang','Regent','Summit','Torque','Pickup','Cab','Summit','Fang','Regent','Torque','Cab','Pulse','Estate','Regent','Pickup','Summit','Cab','Torque','Pulse','Fang','Regent','Estate','Summit','Torque','Cab','Pickup','Pulse','Regent','Torque','Estate','Cab','Summit','Fang','Torque','Estate','Pulse','Cab','Pickup','Torque','Regent','Summit','Fang','Torque','Pulse','Regent','Estate','Summit'];
function tt(xp,zp,shade,angle=0,model,own=false){
 let num=fleetSerial.i++,kind=model||(num<60?streetTypesHC[num%streetTypesHC.length]:null)||(num===60||num===89?'Torque':num>=61&&num%10===1?'Shuttle':['Regent','Summit','Torque','Cab','Regent','Torque','Regent','Summit'][num%8]);
 let car=Pt(xp,zp,3,6),form=fleetForm(kind,own),body=form.shell.clone(),wh=[];
 car.profileIndex=num;car.lineName=kind;car.muscle=['Coyote','Demon','Torque','Classic','Fastback','Regent','Limo','Lowline','Starfin','Venom','Sovereign','Pickup','Baja','Summit','Baron','Estate','Patrol'].includes(kind);car.rim=kind==="Demon"?1:kind==="Fang"?1:kind==="Pulse"?0:kind==="Summit"?3:kind==="Torque"||kind==="Patrol"?1:kind==="Shuttle"?0:4;
 if(own)car.own=personal[kind];const spec=tuneHC(car);car.rim=own?car.own.rim[0]:spec.style;body.scale.z=spec.z;
 car.modelName=modelNames[kind]||kind;
 if(form.charger){const h=form.charger.hull;spec.half=form.charger.half;spec.hullH=(h[0]+h[1])/2*spec.z;spec.hullO=(h[1]-h[0])/2*spec.z;car.roofY=form.charger.roofY}else car.roofY=2.5;
 // model labels

 let color=({Patrol:0x101a29,Shuttle:0xe0e6ef,Cab:0xffb614,Torque:num===60||num===89?0x0c101a:shade})[kind]??shade;
 const paint=car.paint=own?ownCoat(color,car.own.paint):autoCoat(color,kind==="Demon");car.ogColor=paint.color.clone();car.shell=body;car.add(body);
 for(let item of body.children){
   if(item.material===form.black)item.material=paint;
   if(item.material===form.glass){item.material=car.smoke=surface(item.material.clone(),'privacy');item.material.wind=car.wind=new Sn();item.material.opacity=kind==='Shuttle'?.82:.70;item.material.transparent=true;item.material.depthWrite=false;item.material.forceSinglePass=true;item.material.side=Kn;item.material.envMapIntensity=1.64;item.renderOrder=3}
 }
 const motor=k.bind(null,body),trim=0x141924;
 car.panels=body.children.slice();
 car.roadModel=form.compact.clone();car.roadModel.visible=false;
 car.roadModel.children[0].material=paint;
 body.add(car.roadModel);
 for(let name of ['fl','fr','rl','rr']){
   let pivot=new pn(),side=name[1]==='l'?-1:1;
   const axis=new pn();
   axis.position.set(spec.track*side*(name[0]==='r'&&(bodySpecs[kind]?.kit||[]).some(h=>h[0]==='skirtR')?.86:1),spec.r,name[0]==='f'?-1.48:1.48);
   axis.scale.z=1/spec.z;body.add(axis);axis.add(pivot);
   pivot.name='wheel_'+name;pivot.position.x=.00001*side;pivot.rotation.order='YXZ';wh.push(pivot);
   car.darkRim=!['Demon','Torque','Limo','Lowline','Starfin','Speedster','Regent','Sovereign','Summit','Estate','Classic'].includes(kind);
   let wheel=roadWheelHC(car.rim,car.darkRim).clone();
   wheel.scale.set(spec.r*side*(car.muscle?1.025:name[0]==='f'?.934:1.036),spec.r,spec.r);
   wheel.position.x=car.muscle?side*.021:0;pivot.add(wheel)
 }
 refineVehicle(car,body,wh,true);fitAero(car);body.fxLenses.clear();
 if(kind==="Demon")for(const [index,pivot] of wh.entries())pivot.scale.x=index>=2?1.24:1.10;
 car.footprint.scale.y=5.88*spec.z;car.pools.scale.z=spec.z;
 if(car.skirt)car.skirt.scale.z=1;
 let lights=car.lights=new pn();body.add(lights);
 const suv=kind==="Summit",sport=kind==="Torque"||kind==="Patrol";

 car.plateCode="HC "+String(130+num*7);
 const plate=new Gn({map:printSurface(384,148,(g,w,h)=>{
   g.fillStyle="#e6e9dd";g.fillRect(0,0,w,h);g.lineWidth=8;g.strokeStyle="#131d32";g.strokeRect(5,5,w-10,h-10);
   g.textAlign="center";g.fillStyle="#254278";g.font="bold 22px Arial";g.fillText("H U S T L E    C I T Y",192,33);
   g.fillStyle="#0c1b32";g.font="bold 94px Arial";g.fillText(car.plateCode,192,124,340);
   for(let x of [32,352]){
     g.beginPath();g.arc(x,25,8,0,7);g.fill();g.fillStyle="#778393";g.fillRect(x-5,24,10,2);g.fillStyle="#0c1b32"
   }
   g.fillStyle=["#a9322c","#215a4a","#03579b"][num%3];g.fillRect(302,14,33,23);
   g.fillStyle="#fef8e8";g.font="bold 18px sans-serif";g.fillText(String(1+num%12).padStart(2,'0'),318,32);
   g.fillStyle="#a58c58";g.fillRect(17,131,350,4);
 })});
 const ch=form.charger;
 car.tag=motor(N,plate,0,ch?ch.plateY[1]:kind==="Shuttle"?.573:.514,ch?ch.plateRear:2.621,ch?.40:.476,ch?.146:.174,1);
 motor(N,plate,0,ch?ch.plateY[0]:.341,ch?-ch.plateFront:-2.627,ch?.34:.448,ch?.118:.155,1,Ke);
 const stop=car.stopMat=H(0x990e16),rev=car.reverseMat=H(0x363b42);car.blinkers=[];
 if(ch){
   // Brake light follows the racetrack. Turn signals share the outer corners.
   const xyz=[],ix=[];for(const path of ch.track){const base0=xyz.length/3;
   for(let i=0;i<=path.length;i++){const a=path[i%path.length],b=path[(i+1)%path.length],c=path[(i-1+path.length)%path.length],dx=(b[0]-c[0])*1.32,dy=b[1]-c[1],l=Hi(dx,dy)||1;
     const n=i&&ot(path[(i-1)%path.length][0]-a[0])>.3?16:1,z=path[(i-1+path.length)%path.length];
     for(let k=1;k<=n;k++){const f=k/n,s0=z[0]+(a[0]-z[0])*f,y0=z[1]+(a[1]-z[1])*f;if(!i&&k<n)continue;
       for(const q of [-1,1]){xyz.push(...ch.cap(1,s0-dy/l*.0135*q/1.32*(n>1?0:1),y0+(n>1?Math.sign(dx):dx/l)*.0135*q,.026))}
       const e=xyz.length/3;if(e-base0>2)ix.push(e-4,e-3,e-1,e-4,e-1,e-2)}}}
   const g=new $n();g.setAttribute('position',new attrType(new Float32Array(xyz),3));g.setIndex(ix);g.computeVertexNormals();stop.side=Kn;
   const loop=new Dn(g,stop);loop.name='racetrack';lights.add(loop);
   for(const d of [-1,1]){
     const orange=H(0x592509);car.blinkers.push(orange);
     const L=ch.track[0],my=L.reduce((a,p)=>a+p[1],0)/L.length,mx=ot(ch.track.at(-1).reduce((a,p)=>a+p[0],0)/ch.track.at(-1).length),far=mx<.1?.74:mx,charger=['Torque','Demon','Patrol'].includes(kind)&&!bodySpec(kind,own).dress,F0y=charger?.70:my-.02;
     for(const [e,sx,y] of charger?[[1,.80,.870],[-1,.895,.70]]:[[1,jt(.93,far+.03),my-.075],[-1,.955,F0y]]){const p=ch.cap(e,d*sx,y,.028);k(lights,A,orange,p[0],y,p[2],.075,.022,.012,e*d*.5)}
     const p=ch.cap(1,d*(charger?.50:lt(.30,far-.16)),my,.026);k(lights,A,rev,p[0],my,p[2],.10,.024,.012);
     const lamp=bodySpec(kind,own).F.lamps.find(q=>q.t!=='amber'),ls=charger?.70:!lamp?.7:lamp.s??(lamp.s0!=null?(lamp.s0+lamp.s1)/2:lamp.p.at(-1)[0]),ly=charger?.708:!lamp?.7:lamp.y??(lamp.y0!=null?(lamp.y0+lamp.y1)/2:lamp.p[0][1]);car.lampY=ly;
     for(const [e,s,y,mat] of [[-1,ls,ly,lowBeam],[1,far,my,rearLamp]]){const q=ch.cap(e,d*s,y,.07),sp=new rs(mat);sp.position.set(...q);sp.scale.set(e<0?.62:.5,e<0?.42:.34,1);body.fxLenses.add(sp)}
     if(kind==='Cab'){motor(N,j('TAXI','#ffde54','#050608'),0,1.60,d*.14,.60,.17,1,d>0?0:Ke);motor(N,j('CITY CAB','#122137','#f5fbff'),d*.972,.60,0,1.5,.25,1,d*Ke/2);if(d>0)motor(A,H(0xffb52c),0,1.60,0,.62,.18,.26)}
     if(kind==='Patrol'){motor(N,j('CITY POLICE','#e9edf2','#0c1830'),d*.985,.62,.02,1.35,.235,1,d*Ke/2);
       const flash=H(d>0?0x127aff:0xfb1a19);motor(A,flash,d*.25,1.575,.05,.38,.085,.22);(car.strobes??=[]).push(flash)}
   }
 }else for(let d of [-1,1]){
   const orange=H(0x592509);car.blinkers.push(orange);
   const side=suv?.876:sport?.707:.751;
   for(let z of [-1,1]) k(lights,A,orange,d*(suv?.866:.815),z>0?.874:suv?.929:.728,z*(suv?2.521:2.517),.067,.026,.012);
   k(lights,A,stop,d*side,suv?.875:.827,suv?2.563:sport?2.568:2.551,suv?.031:sport?.217:.135,suv?.22:.045,.012);
   k(lights,A,rev,d*(suv?.691:sport?.458:.648),suv?.786:.837,suv?2.569:sport?2.601:2.577,.065,.033,.012);
   for(let [z,m] of [[-2.643,lowBeam],[2.622,rearLamp]]){
      let sp=new rs(m);sp.position.set(d*side,z>0?.851:suv?.942:.721,z);sp.scale.set(.835,.524,1);body.fxLenses.add(sp)
   }
   if(kind==='Cab')motor(N,j('TAXI','#ffde54','#050608'),0,1.688,d*.317,.64,.188,1,d>0?0:Ke);
   if(kind==="Shuttle")motor(N,j("03  /  MARKET ROW","#112b40","#f4fafe"),d*1.026,.656,-.553,.908,.201,1,d*Ke/2);if(kind==='Patrol'||kind==='Cab')motor(N,j(({Shuttle:'03  /  MARKET ROW',Cab:'CITY CAB',Patrol:'CITY POLICE'})[kind],'#122137','#f5fbff'),d*1.025,.612,0,1.615,.279,1,d*Ke/2);
   if(kind==='Patrol'||kind==='Coyote'&&num===62){let flash=H(d>0?0x127aff:0xfb1a19);motor(A,flash,d*.344,kind==="Coyote"?1.551:1.68,.18,.681,.113,.29);(car.strobes??=[]).push(flash)}
 }
 if(kind==='Shuttle'){motor(N,j("03 • MARKET ROW","#0b1b24","#ffcc54"),0,2.348,-2.339,1.703,.238,1,Ke)}
 car.driver=new pn();body.add(car.driver);
 car.driver.position.set(-.406,ch?ch.seat[0]:0,ch?ch.seat[1]:0);if(kind==='Shuttle')car.driver.position.set(-.406,.27,-1.033);
 function occupant(base,xx,cc,skin,moving=false){
   let cacheId=[xx,cc,skin,moving].join('/');if(cabinCache.has(cacheId)){bakeSeat(base,cacheId);return}
   const oval=(c,x,y,z,w,h,d,geo=padGeo)=>k(base,geo,c,x+xx,y,z,w,h,d);
   const Ci=(...args)=>new Sn(...args),blue=!!xx;
   oval(cc,0,.964,-.061,.229,.276,.138);
   oval(cc,0,1.093,-.073,.237,.108,.112);
   oval(skin,0,1.15,-.072,.079,.107,.076);
   oval(skin,0,1.279,-.102,.109,.141,.117);
   oval(0x221e21,0,1.355,-.077,.114,.082,.123);
   oval(0x221e21,0,1.306,-.044,.113,.106,.081);
   oval(skin,0,1.27,-.217,.023,.034,.023);
   for(let d of [-1,1]){
     oval(skin,d*.108,1.276,-.081,.014,.033,.022);
     oval(0x0a1422,d*.05,1.293,-.21,.054,.024,.013)
   }
   oval(0x16202e,0,1.163,-.064,.138,.036,.125);
   const shoulder=(x,y,z)=>[x+xx,y,z];
   function edge(a,b,r,col){
     let c=Ci(...a),end=Ci(...b),dir=end.clone().sub(c);c.lerp(end,.5);
     let rod=k(base,O,col,c.x,c.y,c.z,r,dir.length(),r);rod.quaternion.setFromUnitVectors(Ci(0,1,0),dir.normalize())
   }
   for(let side of [-1,1]){
      function fitted(x,y){
        const contour=(xm,ym,rx,ry,rz)=>xm+rz*Math.sqrt(Math.max(0,1-(x/rx)**2-((y-ym)/ry)**2));
        return shoulder(side*x,y,-.004-Math.max(contour(.061,.964,.229,.276,.138),contour(.073,1.093,.237,.108,.112)))
      }
      let lapel=[fitted(.101,1.148),fitted(.074,1.115),fitted(.035,1.077),fitted(.009,1.042)];
      for(let i=0;i<3;i++)edge(lapel[i],lapel[i+1],.008,0x151d2c);
      let cord=[fitted(.102,1.12),fitted(.115,1.088),fitted(.11,1.026),fitted(.114,.994)];
      for(let i=0;i<3;i++)edge(cord[i],cord[i+1],.004,i===2?0xb7b9ba:0xe5decf);
      oval(0xb7b9ba,.102*side,1.12,cord[0][2],.009,.009,.004);
      for(let i=0;i<5;i++)edge(fitted(.008,1.044-i*.032),fitted(.008,1.014-i*.032),.003,0xbfc8dc)
   }
   const dir=xx?1:-1;
   for(let [x,y,z,x2,y2,z2] of [[.236,1.267,.087,.195,1.187,-.139],[.195,1.187,-.139,.166,1.132,-.198],[.166,1.132,-.198,-.081,.934,-.218],[-.081,.934,-.218,-.204,.788,-.157]]){
     let a=Ci(dir*x+xx,y,z),b=Ci(dir*x2+xx,y2,z2),v=b.clone().sub(a);a.lerp(b,.5);
     let belt=k(base,A,0x242731,a.x,a.y,a.z,.049,v.length()+.017,.014);belt.quaternion.setFromUnitVectors(Ci(0,1,0),v.normalize())
   }
   if(!moving)for(let d of [-1,1]){
    oval(skin,d*.17,xx?.899:.951,xx?-.309:-.354,.047,.06,.045);
    oval(cc,d*.195,xx?.937:1.005,-.192,.068,.078,.177).rotation.x=xx?-.469:-.33;
   }
   bakeSeat(base,cacheId);
 }
 car.fitSeat=(base,x,actor)=>{
   const skin=actor.body.getObjectByName('Wolf3D_Body')?.material.color.getHex()??0xb87652,
      color=actor.body.cabinColor??0x253144;
   base.clear();base.handColor=skin;base.coatColor=color;
   occupant(base,x,color,skin);
   if(!x){
     base.rest=base.children[0].geometry;
     base.clear();occupant(base,x,color,skin,true);
     base.driving=base.children[0].geometry
   }
 };
 occupant(car.driver,0,num%2?0x184460:0x78342a,[0xb07556,0xde987a,0x653921][num%3]);
 car.passenger=new pn();body.add(car.passenger);occupant(car.passenger,.407,0x214793,0xb87652);
 if(ch)car.passenger.position.set(0,ch.seat[0],ch.seat[1]);if(kind==="Shuttle")car.passenger.position.set(0,.26,-1.031);car.occupied=false;car.driver.visible=car.occupied;car.passenger.visible=car.occupied&&num%3===0;
 car.nos=new pn();body.add(car.nos);
 for(let side of [-1,1]){
   let jet=new rs(halo(0x3bcbff));jet.scale.set(.42,.85,1);jet.position.set(side*.666,.234,2.74);car.nos.add(jet);
   let plume=k(car.nos,new g0(1,9,5),H(0x61d8ff),side*.668,.22,2.72,.06,.052,.23);
 }
 car.nos.visible=false;car.rotation.y=angle;
 car.upgrade=on=>{car.driver.visible=on||car.occupied;car.passenger.visible=(on&&S.midas)||car.occupied&&num%3===0;};
 car.spin=(speed,steer=0,slip=0)=>(car.cabinSteer=steer,wh.forEach((wheel,i)=>{const curvature=Math.tan(steer)/(2.96*spec.z);
   const factor=1+(i%2?1:-1)*spec.track*curvature;
   wheel.rotation.y=i<2?Math.atan(Math.tan(steer)/factor):0;
   const locked=i>1&&car===ie&&(kt[' ']||kt.shift)&&ot(nt)>1;
   wheel.rotation.x-=(locked?0:speed*factor/wt(wheel.rotation.y)+(i>1?slip:0))/spec.r}));
 car.brake=on=>{car.litBrake=!!on;stop.color.set(on?0xff3229:0x971114)};
 car.roll=(a,b)=>{const m=chassis(car);m.rollBase=a;m.pitchBase=b;springPose(car,a,b)};
 return car
}
function carRange(car,compact){
 if(car.hcDynamics?.window||crashWorld.trial)compact=false;
 if(!car.roadModel||car.roadModel.visible===compact)return;
 for(let panel of car.panels)panel.visible=!compact;
 car.roadModel.visible=compact
}
