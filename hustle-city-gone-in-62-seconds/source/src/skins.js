// ---- Skins. One picture wraps one car. The paint keeps its gloss, reflections, damage and dirt: only its colour comes from the picture.
// The sheet is 2048 x 2432 pixels, 365.7 pixels to the metre. See SKINS.md and the templates folder.
const skinNow=new Map(),skinTex=new Map();
function wearSkin(car,name,url=null){
 const u=car.paint?.userData.skin62;if(!u)return;
 if(!name){u.on.value=0;skinNow.delete(car);return}
 const src=url||skinFiles[name];if(!src)return;skinNow.set(car,name);let t=skinTex.get(url||name);
 if(!t){const im=new Image();t=new zi(im);t.colorSpace=dn;t.anisotropy=8;t.generateMipmaps=true;skinTex.set(url||name,t);im.onload=()=>{t.needsUpdate=true;for(const v of t.waiting||[])v.on.value=1;t.waiting=null;t.ready=true};im.onerror=()=>notify('That picture could not be read');im.src=src}
 u.map.value=t;if(t.ready)u.on.value=1;else{u.on.value=0;(t.waiting??=[]).push(u)}
}
const skinPicks=()=>{try{return JSON.parse(localStorage.getItem('hustle62-skins'))||{}}catch{return {}}};
function pickSkin(q,name){const p=skinPicks();p[q.name]=name||'';try{localStorage.setItem('hustle62-skins',JSON.stringify(p))}catch{}wearSkin(q.car,name)}
// ---- Everything else. A picture named after a surface replaces it: src/skins/world/road.png, facade-2.webp, sign-pixel-pit.png, sky.jpg.
// Police cars wear police, ordinary traffic wears traffic-cab, traffic-van and so on, on the same sheet as the 25.
const worldArt={};
function surfaceBook(){
 const M=cityMats,b={road:[M.asphalt.map],sidewalk:[M.paving.map],concrete:[M.concrete.map],grass:[M.grass.map],brick:[M.brick.map],block:[M.block.map],shops:[M.board.map],'shops-glow':[M.board.emissiveMap],rooms:[roomAtlas],posters:[M.paste.map],leaves:[M.leaf.map],palm:[M.frond.map],fence:[M.mesh.map],tire:[radialTire],bark:[M.bark.map],'palm-bark':[M.palmBark.map],blades:[M.blade.map]};
 M.facades.forEach((m,i)=>{b['facade-'+(i+1)]=[m.map];b['facade-'+(i+1)+'-glow']=[m.emissiveMap]});muralMats.forEach((m,i)=>b['mural-'+(i+1)]=[m.map]);
 for(const [n,L] of Object.entries(signBook)){b[n]=L.map(m=>m.map).filter(Boolean);const g=L.map(m=>m.emissiveMap).filter(Boolean);if(g.length)b[n+'-glow']=g}
 return b
}
const carSheets=()=>{const o={police:cops};for(const c of B)if(!c.job&&!c.own&&!c.cop)(o['traffic-'+c.lineName.toLowerCase()]??=[]).push(c);return o};
function wearWorld(name,src){
 return new Promise(done=>{
  const cars=carSheets()[name];if(cars){for(const c of cars)wearSkin(c,name,src);return done(true)}
  const im=new Image();im.onerror=()=>done(false);im.onload=()=>{
   if(name==='sky'){const t=skyU.uSky.value=new zi(im);t.colorSpace=dn;t.wrapS=m0;t.needsUpdate=true;skyU.uSkyOn.value=1;return done(true)}
   const L=surfaceBook()[name];if(!L?.length)return done(false);
   for(const t of new Set(L)){t.dispose();t.image=im;t.needsUpdate=true}
   if(name==='rooms'){U62b.atlas.value=roomAtlas}
   worldArt[name]=1;done(true)};im.src=src})
}
const wearWorldAll=()=>Promise.all(Object.entries(worldFiles).map(([n,u])=>wearWorld(n,u).then(ok=>ok||console.warn('No surface is called '+n))));
// Pick any number of pictures at once. Each goes where its file name says.
function loadPack(done){const f=document.createElement('input');f.type='file';f.multiple=true;f.accept='image/*';f.onchange=async()=>{let n=0;const miss=[];for(const file of f.files||[]){const name=file.name.replace(/\.\w+$/,'').toLowerCase(),url=URL.createObjectURL(file),q=jobs.find(q=>q.name.toLowerCase().replace(/ /g,'-')===name);
   if(q){wearSkin(q.car,name,url);n++}else if(await wearWorld(name,url))n++;else miss.push(file.name)}
  notify(n+' picture'+(n===1?'':'s')+' on'+(miss.length?'. No match for '+miss.slice(0,3).join(', '):''));done?.()};f.click()}
function startSkins(){const p=skinPicks();for(const q of jobs){const own=q.name.toLowerCase().replace(/ /g,'-'),name=q.name in p?p[q.name]:own;if(name&&skinFiles[name])wearSkin(q.car,name)}}
function nextSkin(q){const all=['',...Object.keys(skinFiles).filter(n=>n===q.name.toLowerCase().replace(/ /g,'-')||!jobs.some(j=>j.name.toLowerCase().replace(/ /g,'-')===n))],i=all.indexOf(skinNow.get(q.car)||'');pickSkin(q,all[(i+1)%all.length])}
// Try a picture straight from this device, without rebuilding anything.
function loadSkin(q,done){const f=document.createElement('input');f.type='file';f.accept='image/*';f.onchange=()=>{const file=f.files?.[0];if(!file)return;const r=new FileReader();r.onload=()=>{wearSkin(q.car,file.name.replace(/\.\w+$/,''),r.result);done?.()};r.readAsDataURL(file)};f.click()}

// ---- Real car models. A .glb is scaled to the car's real length, set on its wheels and turned to face forward. Nodes with
// "wheel", "tire" or "rim" in their name turn with the road. Physics, police, damage rules and the far-away body stay the game's own.
async function wearModel(q,url){
 const car=q.car,asset=await new rl().setMeshoptDecoder(Zd).loadAsync(url),body=asset.scene,lo=Ci(1e9,1e9,1e9),hi2=Ci(-1e9,-1e9,-1e9),v=Ci();
 const wheels=[];body.updateMatrixWorld(true);body.traverse(o=>{if(!o.isMesh)return;o.geometry.computeBoundingBox();const b=o.geometry.boundingBox;for(let i=0;i<8;i++){v.set(i&1?b.max.x:b.min.x,i&2?b.max.y:b.min.y,i&4?b.max.z:b.min.z).applyMatrix4(o.matrixWorld);lo.min(v);hi2.max(v)}o.castShadow=o.receiveShadow=true});
 body.traverse(o=>{if(/wheel|tire|tyre|rim/i.test(o.name)&&!/steering/i.test(o.name)&&!wheels.some(w9=>{let p=o.parent;while(p){if(p===w9)return true;p=p.parent}return false}))wheels.push(o)});
 const size=hi2.clone().sub(lo),side=size.x>size.z,long=side?size.x:size.z,want=4.95*(car.tuneHC?.z||1),root=new pn(),turn=new pn();
 body.position.set(-(lo.x+hi2.x)/2,-lo.y,-(lo.z+hi2.z)/2);turn.add(body);turn.rotation.y=(side?Ke/2:Ke)+(modelTurn[q.name.toLowerCase()]||0);turn.scale.setScalar(want/long);root.add(turn);root.name='real body';
 for(const o of car.realParts||[])o.removeFromParent();car.realBody?.removeFromParent();car.add(root);car.realBody=root;car.realWheels=wheels.map(o=>[o,o.quaternion.clone()]);return root
}
const modelTurn={}; // turn a model round if it drives backwards: {firefly:Math.PI}
async function startModels(){for(const q of jobs){const url=modelFiles[q.name.toLowerCase().replace(/ /g,'-')];if(url)try{await wearModel(q,url)}catch(err){console.warn(q.name,err)}}}
function loadModel(q,done){const f=document.createElement('input');f.type='file';f.accept='.glb,model/gltf-binary';f.onchange=()=>{const file=f.files?.[0];if(!file)return;const url=URL.createObjectURL(file);wearModel(q,url).then(()=>done?.(),err=>{console.warn(err);notify('That model could not be read. It needs to be a .glb file')})};f.click()}
const spinAxis=Ci(1,0,0);
function showModel(c,near){
 const m=c.realBody;if(!m)return;m.visible=near&&!c.overturnedHidden;if(!m.visible)return;
 for(const p of c.panels||[])p.visible=false;c.lights.visible=false;for(const o of c.shell.children)if(o!==c.shell.fxLenses)o.visible=false;c.driver.visible=false;if(c.skirt)c.skirt.visible=false;
 m.position.copy(c.shell.position);m.rotation.copy(c.shell.rotation);const a=c.shell.axles?.[0]?.pivot.rotation.x||0;for(const [o,q0] of c.realWheels){o.quaternion.copy(q0);o.rotateOnAxis(spinAxis,a)}
}
