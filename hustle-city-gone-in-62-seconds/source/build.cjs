const fs=require('node:fs'),read=f=>fs.readFileSync(__dirname+'/src/'+f,'utf8');
// Pictures in src/skins become skins. A file named after a car (firefly.png) is worn by that car; any other name can be picked on the car screen.
const dir=__dirname+'/src/skins',skins=fs.existsSync(dir)?fs.readdirSync(dir).filter(f=>/\.(png|jpe?g|webp)$/i.test(f)).sort():[];
const skinCode='const skinFiles='+JSON.stringify(Object.fromEntries(skins.map(f=>[f.replace(/\.\w+$/,'').toLowerCase(),'data:image/'+f.split('.').pop().toLowerCase().replace('jpg','jpeg')+';base64,'+fs.readFileSync(dir+'/'+f).toString('base64')])))+';\n';
// Pictures in src/skins/world replace city surfaces, signs, sky, police and traffic cars.
const wdir=dir+'/world',world=fs.existsSync(wdir)?fs.readdirSync(wdir).filter(f=>/\.(png|jpe?g|webp)$/i.test(f)).sort():[];
const worldCode='const worldFiles='+JSON.stringify(Object.fromEntries(world.map(f=>[f.replace(/\.\w+$/,'').toLowerCase(),'data:image/'+f.split('.').pop().toLowerCase().replace('jpg','jpeg')+';base64,'+fs.readFileSync(wdir+'/'+f).toString('base64')])))+';\n';
// Real 3D car models: a .glb file in src/models named after a car (firefly.glb) replaces that car's body up close.
const mdir=__dirname+'/src/models',models=fs.existsSync(mdir)?fs.readdirSync(mdir).filter(f=>/\.glb$/i.test(f)):[];
const modelCode='const modelFiles='+JSON.stringify(Object.fromEntries(models.map(f=>[f.replace(/\.glb$/i,'').toLowerCase(),'data:model/gltf-binary;base64,'+fs.readFileSync(mdir+'/'+f).toString('base64')])))+';\n';
const game=['engine','start','resources','specs','personal','bodies','cars','physics','track','map','game','chase','wear','nature','world','street','sites','look','proof','scene','art','canvas','skins','input'].map(x=>(x==='skins'?skinCode+worldCode+modelCode:'')+read(x+'.js')).join('\n')+'\n}\n';
const script=game+"hustle().catch(f=>{console.error(f);pe('message').hidden=false;pe('message').textContent='HUSTLE CITY  /  '+f.message});})();";
new Function(script);
if(require.main===module)fs.writeFileSync(__dirname+'/index.html',read('layout.html').replace('/*STYLE*/',()=>read('fonts.css')+read('track.css')+read('hud.css')).replace('/*GAME*/',()=>script));
module.exports=game;
