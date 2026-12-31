// REALISM CHECK. Fourteen items, one at a time, in the running game. Whoever is checking holds the switch.
// Nothing here fakes a difference: ON and OFF drive the same flags the game itself renders with.
const proof={on:false,drive:false,i:0,lit:true,seenOff:false,seenOn:false,text:'',t:0,freeze:false,keep:null,flat:null,chip:null,wall:null};
const proofSpots=[]; // brick walls, noted while the city is built
const proofItems=[
 {k:'pbr',name:'PBR materials',car:7,scene:1,r:6.1,h:1.15,y:.55,yaw:-2.35,see:'OFF: chrome, paint, glass and rubber all turn to the same flat plaster. ON: the bumper mirrors the street, the paint shines, the tire stays dull.'},
 {k:'noise',name:'Procedural noise',car:0,scene:1,r:4.6,h:1.5,y:-.35,yaw:-2.2,fov:44,see:'Look at the road and the sidewalk. OFF: smooth, even color. ON: mixed stone in the tar, oil and wear, chipped paint on the lines, stains and hairline cracks in the sidewalk.'},
 {k:'normal',name:'Normal mapping',scene:0,wall:1,see:'Look at the brick. OFF: the wall is a flat printed picture. ON: every joint is recessed and catches the low sun on one edge.'},
 {k:'rough',name:'Roughness map',car:2,scene:0,r:9,h:1.7,y:7.5,yaw:-2.55,fov:52,see:'Look at the building windows. OFF: glass and wall share one finish and the rooms behind the panes vanish. ON: panes are glossy with rooms behind, the wall around them stays matte.'},
 {k:'ao',name:'Ambient occlusion',car:0,scene:1,r:5,h:.85,y:.35,yaw:-2.3,see:'Look under the car, in the wheel arches and where the walls meet the ground. OFF: they glow. ON: they darken softly into the corner.'},
 {k:'shadow',name:'Soft directional shadows',car:0,scene:0,r:9.5,h:3,y:.5,yaw:-2.1,see:'OFF: the car, trees and buildings lose their shadows. ON: long shadows all point one way, away from the sun, with soft edges.'},
 {k:'sss',name:'Subsurface scattering',scene:0,face:1,see:'The sun is behind him. OFF: ears, nose and jaw are dull and flat at the edge. ON: a little warm red comes through the thin parts and the shade on the cheek softens.'},
 {k:'rim',name:'Fresnel rim light',car:24,scene:2,r:5.2,h:.8,y:.7,yaw:-2.5,see:'Look at the outline of the black car. OFF: its edges sink into the background. ON: a thin line of sky light runs along the roof and shoulders.'},
 {k:'hdri',name:'HDRI lighting',car:0,scene:0,r:5.4,h:2.1,y:.75,yaw:.75,see:'Look at the roof, deck and glass. OFF: the sky stops lighting and reflecting, so upward faces go dark and flat. ON: the high-range sky lights the whole scene and shows in every upward panel.'},
 {k:'coat',name:'Clearcoat',car:0,scene:1,r:4.6,h:1.15,y:.7,yaw:-2.35,see:'Look at the hood and door. OFF: satin color, no sharp reflection. ON: a hard clear layer on top with a crisp mirror image of the street.'},
 {k:'fog',name:'Volumetric fog, dry air only',scene:4,far:1,see:'Look down the street. OFF: the far blocks are as sharp as the near ones. ON: dry haze builds with distance and brightens toward the sun. No rain, no wet road.'},
 {k:'bloom',name:'Emissive bloom',car:0,scene:3,r:8,h:1.6,y:1.4,yaw:.5,fov:50,see:'Look at the shop signs, tail lamps and street lamps. OFF: hard cut-out colors. ON: the light spills into the air around each one.'},
 {k:'blur',name:'Motion blur',car:0,scene:1,move:1,see:'The car is moving at 67 mph. OFF: the road and shops are frozen sharp. ON: they streak while the car stays sharp.'},
 {k:'aces',name:'ACES filmic tone mapping',car:0,scene:0,r:7,h:1.2,y:1.6,yaw:.85,fov:50,see:'Look at the whole picture. OFF: greyish and low in contrast, like raw footage. ON: film contrast, with deeper darks, richer paint and a sun that reads as bright.'}
];
const proofSave=()=>{try{localStorage.setItem('hustle62-proof',JSON.stringify(proof.passed))}catch{}};
proof.passed=(()=>{try{return JSON.parse(localStorage.getItem('hustle62-proof'))||['Midas, 30 December']}catch{return ['Midas, 30 December']}})();
function proofSet(on){
 const it=proofItems[proof.i],k=it.k;proof.lit=on;if(on)proof.seenOn=true;else proof.seenOff=true;
 if(k==='pbr'){
  if(!on&&!proof.flat){proof.flat=new Map();s.traverse(o=>{for(const m of [].concat(o.material||[]))if(m.isMeshStandardMaterial&&!proof.flat.has(m)){proof.flat.set(m,[m.metalness,m.roughness,m.envMapIntensity,m.clearcoat]);m.metalness=0;m.roughness=1;m.envMapIntensity=0;if(m.clearcoat!=null)m.clearcoat=0;m.needsUpdate=true}});U62.pbr.value=0}
  else if(on&&proof.flat){for(const [m,v] of proof.flat){[m.metalness,m.roughness,m.envMapIntensity]=v;if(v[3]!=null)m.clearcoat=v[3];m.needsUpdate=true}proof.flat=null;U62.pbr.value=1}
 }else{look[k]=on?(k==='shadow'?2:1):0;applyLook();if(k==='hdri')buildEnvironment(scenes[sceneNow])}
}
function proofStage(i){
 proofSet(true);proof.i=i;proof.seenOff=proof.seenOn=false;proof.text='';proof.t=0;const it=proofItems[i];
 clearRun();started=ln=false;mode='select';showcase(jobs[it.car??0].car);showYaw=0;setScene(it.scene,true);if(it.wall||it.far)showCar.visible=false;
 if(it.face){showCar.visible=false;ee.visible=true;ee.position.copy(menuPos);ee.rotation.y=hi(-sunWay.x,-sunWay.z)}
 if(it.move)ie=showCar;proofSet(true);proof.seenOn=false
}
function proofOpen(i){
 if(!proof.on){proof.keep={quality,fx,shadow:look.shadow,scale:renderScale};proof.on=true;quality=2;fx=2;look.shadow=2;applyLook();resize()}
 proof.drive=false;proofChip();proofStage(i??Math.min(13,proof.passed.length));proofPanel()
}
const proofClose=()=>main();
function proofEnd(){
 proofSideClose(); e.clearViewOffset(); proofSet(true);proof.on=proof.drive=false;proofChip();const k=proof.keep;if(k){quality=k.quality;fx=k.fx;look.shadow=k.shadow;renderScale=k.scale;applyLook();resize()}proof.keep=null;ie=null
}
function proofPanel(){
 const it=proofItems[proof.i],done=proof.passed.length,here=proof.i,isNow=here===done,ready=proof.seenOn&&proof.seenOff;
 const old=pe('panel').scrollTop;
 panelUI('proof',heading('Realism check  /  '+(here+1)+' of 14  ·  '+done+' proven  ·  Drag to look around',it.name+'  /  '+(proof.lit?'ON':'OFF'),it.see+(proof.text?'<br><b>'+proof.text+'</b>':'')),[
  [proof.lit?'Turn OFF  ( T )':'Turn ON  ( T )',()=>{proofSet(!proof.lit);proofPanel()},'primary'],
  ['Measure side by side',proofMeasure],[it.face?'Walk with it':'Drive with it',proofDrive],
  [isNow?(ready?'I have proven it':'See ON and OFF first'):'Proven  '+(proof.passed[here]||''),()=>{if(isNow&&proof.seenOn&&proof.seenOff){proof.passed.push(new Date().toLocaleString());proofSave();proofOpen(Math.min(13,here+1))}}],
  ['‹ Back one',()=>{if(here)proofOpen(here-1)}],[here<done&&here<13?'Next ›':'Next is locked',()=>{if(here<done&&here<13)proofOpen(here+1)}],
  ['Start over',()=>{proof.passed=[];proofSave();proofOpen(0)}],['Menu',proofClose]],'pick proof');pe('panel').scrollTop=old
}
function proofView(h){
 const it=proofItems[proof.i],c=showCar.position,wide=e.aspect<1;if(!proof.freeze)proof.t+=h;e.near=.1;let fov=it.fov||36;
 if(it.wall){const w=proof.wall??=proofSpots.map(q=>({...q,k:q.nx*sunWay.x+q.nz*sunWay.z})).filter(q=>q.k>.12&&clearOf(q.x+q.nx*3.6,q.z+q.nz*3.6,.6)).sort((a,b)=>ot(a.k-.34)-ot(b.k-.34))[0]||proofSpots[0],a=.62+showYaw;const dx=w.nx*wt(a)-w.nz*ze(a),dz=w.nx*ze(a)+w.nz*wt(a);e.position.set(w.x+dx*3.1,1.6,w.z+dz*3.1);e.lookAt(w.x,1.5,w.z);fov=42}
 else if(it.far){e.position.set(4,2.2,170);e.lookAt(20+showYaw*60,14,60);fov=60}
 else if(it.face){const a=hi(-sunWay.x,-sunWay.z)+.30+showYaw;e.position.set(ee.position.x+ze(a)*1.35,1.66,ee.position.z+wt(a)*1.35);e.lookAt(ee.position.x,1.60,ee.position.z);fov=30}
 else if(it.move){const z=70-(proof.t*30)%130;c.set(6,0,z);showCar.rotation.y=0;showCar.spin(h*30,0,0);const a=.55+showYaw;e.position.set(6+ze(a)*6.6,1.7,z+wt(a)*6.6);e.lookAt(6,.9,z-1.5);fov=54}
 else{const a=it.yaw+showYaw;e.position.set(c.x+ze(a)*it.r,it.h,c.z+wt(a)*it.r);e.lookAt(c.x,it.y,c.z)}
 // Lift the picture clear of the panel.
 const low=innerHeight<520,up=proof.side?0:wide?.24:low?.27:.17;e.fov=wide?jt(88,fov*1.75):low?fov*1.35:fov*1.12;e.setViewOffset(innerWidth,innerHeight,0,innerHeight*up,innerWidth,innerHeight);e.updateProjectionMatrix();e.updateMatrixWorld()
}
// Same frozen instant, three pictures: ON, ON again as a control, and OFF. Read straight off the screen.
function proofShot(){
 const t=proof.t;draw(0);proof.t=t+1/60;draw(0);proof.t=t;const gl=renderer.getContext(),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,px=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,px);return px
}
function proofDiff(a,b){let n=0,sum=0;for(let i=0;i<a.length;i+=4){const d=lt(ot(a[i]-b[i]),ot(a[i+1]-b[i+1]),ot(a[i+2]-b[i+2]));if(d>5)n++;sum+=d}const c=a.length/4;return [100*n/c,sum/c/2.55]}
function proofRun(){
 const was=proof.lit,saw=[proof.seenOn,proof.seenOff];proof.freeze=true;proofSet(true);draw(0);const a=proofShot(),b=proofShot();proofSet(false);const c=proofShot();proofSet(was);[proof.seenOn,proof.seenOff]=saw;proof.freeze=false;const gl=renderer.getContext();
 return {lit:a,off:c,w:gl.drawingBufferWidth,h:gl.drawingBufferHeight,on:proofDiff(a,c),control:proofDiff(a,b)}
}
// Measure: both pictures side by side, taken at one frozen instant, with the count under them. Tap a picture to zoom both at that spot.
function proofMeasure(){
 proofSideClose();const box=proof.side=document.createElement('div');box.id='proofSide';const it=proofItems[proof.i];
 box.innerHTML='<header><b>'+(proof.i+1)+' / 14  '+it.name+'</b><span>Taking both pictures. This can take a few seconds.</span></header><main><figure><canvas></canvas><figcaption>OFF</figcaption></figure><figure><canvas></canvas><figcaption>ON</figcaption></figure></main><nav><button>Zoom</button><button>Save picture</button><button>Close</button></nav>';
 for(const type of ['pointerdown','pointerup','touchstart','touchend','wheel'])box.addEventListener(type,v=>v.stopPropagation());
 document.body.appendChild(box);const [zoom,save,shut]=box.querySelectorAll('button'),note=box.querySelector('span'),view=[...box.querySelectorAll('canvas')];shut.onclick=proofSideClose;
 setTimeout(()=>{if(proof.side!==box)return;
  try{
   const r=proofRun(),f=v=>v<10?v.toFixed(1):Ii(v),full=[r.off,r.lit].map(px=>{const c=document.createElement('canvas');c.width=r.w;c.height=r.h;const g=c.getContext('2d'),im=g.createImageData(r.w,r.h),row=r.w*4;for(let y=0;y<r.h;y++)im.data.set(px.subarray((r.h-1-y)*row,(r.h-y)*row),y*row);for(let i=3;i<im.data.length;i+=4)im.data[i]=255;g.putImageData(im,0,0);return c});
   proof.text='Measured on this screen: ON to OFF changes '+f(r.on[0])+'% of the picture. ON to ON changes '+f(r.control[0])+'%.';note.textContent=proof.text+'  Tap a picture to zoom.';
   let z=1,cx=.5,cy=.5;const paint=()=>view.forEach((c,i)=>{c.width=r.w;c.height=r.h;const w=r.w/z,h=r.h/z;const g=c.getContext('2d');g.imageSmoothingEnabled=z<3;g.drawImage(full[i],Dt(cx*r.w-w/2,0,r.w-w),Dt(cy*r.h-h/2,0,r.h-h),w,h,0,0,r.w,r.h);zoom.textContent='Zoom '+z+'x'});
   const spot=v=>{const b=v.currentTarget.getBoundingClientRect();return [Dt((v.clientX-b.x)/b.width,0,1),Dt((v.clientY-b.y)/b.height,0,1)]};
   for(const c of view){c.onclick=v=>{if(z===1){[cx,cy]=spot(v);z=4}else z=1;paint()};c.onpointermove=v=>{if(z>1){[cx,cy]=spot(v);paint()}}}
   zoom.onclick=()=>{z=z===1?2:z===2?4:1;paint()};
   save.onclick=()=>{const c=document.createElement('canvas'),g=c.getContext('2d');c.width=r.w*2+12;c.height=r.h+70;g.fillStyle='#07111e';g.fillRect(0,0,c.width,c.height);view.forEach((q,i)=>g.drawImage(q,i*(r.w+12),0));g.fillStyle='#fff';g.font='bold 26px Arial';g.fillText('OFF',14,r.h+44);g.fillText('ON',r.w+26,r.h+44);g.fillText((proof.i+1)+' / 14  '+it.name,110,r.h+44);const a=document.createElement('a');a.download='Realism-'+(proof.i+1)+'-'+it.k+'.png';a.href=c.toDataURL('image/png');a.click()};
   paint();box.dataset.ready=1;box.classList.add('ready')
  }catch(err){note.textContent='The pictures could not be read in this browser: '+err.message+'. The ON / OFF switch still works.'}
  proofPanel()},80)
}
function proofSideClose(){proof.side?.remove();proof.side=null}
function proofDrive(){
 e.clearViewOffset();const it=proofItems[proof.i],police=raceHeat;raceHeat=0;proof.drive=true;ie=null;freeScene=it.scene;
 if(it.face){launchRun(0);introT=0}else launchRun(0,'free',24);raceHeat=police;setScene(it.scene,true);proofSet(true);proofChip()
}
function proofChip(){
 proof.chip?.remove();proof.chip=null;if(!proof.drive)return;const d=proof.chip=document.createElement('div');d.id='proofChip';
 d.innerHTML='<b></b><button></button><button>Back to check</button>';const [flip,back]=d.querySelectorAll('button'),paint=()=>{d.querySelector('b').textContent=(proof.i+1)+' / 14  '+proofItems[proof.i].name;flip.textContent=proof.lit?'ON   ( T )':'OFF   ( T )';flip.className=proof.lit?'on':''};
 d.paint=paint;paint();flip.onclick=()=>{proofSet(!proof.lit);paint()};back.onclick=()=>{const a=proof.seenOn,b=proof.seenOff;proofOpen(proof.i);proof.seenOn=a;proof.seenOff=b;proofPanel()};
 for(const type of ['pointerdown','pointerup','touchstart','touchend'])d.addEventListener(type,v=>v.stopPropagation());document.body.appendChild(d)
}
if(!headless)window.addEventListener('keydown',v=>{if(!proof.on||v.repeat)return;if(proof.side){if(v.key==='Escape'){v.stopImmediatePropagation();proofSideClose()}return}if(v.key.toLowerCase()!=='t')return;proofSet(!proof.lit);if(proof.drive)proof.chip?.paint();else proofPanel()});
