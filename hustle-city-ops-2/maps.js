'use strict';
// The districts of Hustle City. Each is 48 m square, Springfield 72 m (m.half: from the middle to the outer edge). Cover is listed as [kind, x, z, width (x), depth (z), height, quarter turn, extras].
// The same table feeds the rules (where you can walk, what stops a bullet) and the offline model builder.
const MAPS=(()=>{
const TAU=Math.PI*2,rotate=(x,z,n)=>{for(let i=0;i<n;i++)[x,z]=[z,-x];return[x,z]};
// ------------------------------------------------------------------ Springfield: Astra's arena in the middle, a ring of back lots around it.
// One quarter is written down and turned four times, so every base has the same ground in front of it.
function springfield(m){
 m.half=36;
 for(let i=0;i<4;i++){
  const wall=(x,z,w,d,h,k,t=0,o={})=>{const p=rotate(x,z,i);m.box(k,p[0],p[1],i%2?d:w,i%2?w:d,h,(i+t)%4,o)}; // t: a quarter turn more, for things longer than wide
  m.base(...rotate(-30.4,-30.4,i));m.med(...rotate(-3,-18,i));
  wall(0,-35.55,72,1.1,4.2,'edge');
  // the old outer wall, opened: the street, a gap by the container yard, and the corner court
  wall(-11.35,-23.55,12.3,1.1,3.2,'edge');wall(8.2,-23.55,6,1.1,3.2,'edge');wall(19.35,-23.55,9.5,1.1,3.2,'edge');
  // the hall behind the shops: two rooms, a store cupboard, three ways in
  wall(-15.3,-26.4,3.4,.4,4.15,'wall');wall(-10.3,-26.4,3.2,.4,4.15,'wall');wall(-6.25,-26.4,1.7,.4,4.15,'wall');
  wall(-16.8,-28.1,.4,3,4.15,'wall');wall(-16.8,-33.1,.4,3.7,4.15,'wall');wall(-5.6,-29.2,.4,5.2,4.15,'wall');wall(-5.6,-34.2,.4,1.5,4.15,'wall');
  wall(-11.2,-32.6,.35,4.7,4.15,'wall');wall(-14.6,-31.1,1.9,.35,4.15,'wall');
  wall(-13.7,-33.9,2.2,1.15,2.45,'rack');wall(-8.2,-28.6,2.6,1.15,2.45,'rack');wall(-8.6,-34.2,2.35,1.1,1.25,'desk');wall(-14.2,-28.6,1.5,1.5,1.32,'crate');
  m.solid(i,-17,4.15,-34.95,-5.4,4.46,-26.2,0);
  m.solid(i,-13.6,2.75,-26.6,-11.9,4.15,-26.2,1);m.solid(i,-8.7,2.75,-26.6,-7.1,4.15,-26.2,1);m.solid(i,-17,2.75,-31.25,-16.6,4.15,-29.6,1);m.solid(i,-5.8,2.75,-33.45,-5.4,4.15,-31.8,1);
  // corner court: home ground, a kiosk to duck behind, a parked car
  wall(-25.6,-31.2,.5,5,3,'blast');wall(-31.6,-25.4,4.6,.5,3,'blast');wall(-27.2,-26.6,1.5,1.5,1.32,'crate');
  wall(-20.8,-28.4,2.3,2.3,2.6,'booth');wall(-20.8,-33.2,4.3,1.9,1.42,'car');wall(-20.6,-20.4,1.4,2.2,1.18,'crate');
  // end of the street. The middle 3 m stay clear: that is where the Repo Truck comes in
  wall(3.2,-30.4,2.3,5.6,2.6,'truck',1);wall(-2.95,-26.6,2.3,.82,1.25,'barricade');wall(-2.8,-32.4,2.2,1.4,1.18,'crate');
  // container yard: a cargo deck, a tall watch tower on its own legs, and a hidden yard behind three boxes
  wall(8.3,-33.7,5.2,1.8,4.72,'stack');wall(8.5,-30.5,4.8,1.8,2.38,'container');wall(6.6,-26.9,2.2,1.4,1.18,'crate');wall(11,-27.2,1.4,2.2,1.18,'crate');
  for(const a of[-1.68,1.68])for(const b of[-1.68,1.68])wall(14.9+a,-29.6+b,.3,.3,5.6,'post');
  wall(14.9,-33.4,3.9,.82,1.25,'barricade');wall(12.6,-32.2,1.5,1.5,1.32,'crate');
  wall(20.1,-33.9,4.8,1.8,2.38,'container');wall(22.3,-30.2,1.8,4.8,2.38,'container');wall(19.4,-27,4.8,1.8,2.38,'container');wall(19.6,-31.2,1.5,1.5,1.32,'crate');
  m.med(...rotate(-8.4,-31.6,i));m.med(...rotate(20.4,-29.6,i));
  wall(-11,-18.1,7.2,.45,4.15,'wall');wall(-14.4,-16.5,.4,3.2,4.15,'wall');wall(-7.6,-14.4,.4,7.4,4.15,'wall');wall(-12.5,-10.9,4,.45,4.15,'wall');
  wall(-10.8,-14.1,2.35,1.1,1.25,'desk');wall(-18.8,-12,4.8,1.8,2.38,'container');wall(-15.7,-6.7,1.4,2.2,1.18,'crate');wall(-18.7,-3,5.6,2.3,2.6,'tram');
  wall(-11.4,-5.2,5.2,2.9,4.65,'store');wall(-5.4,-9.6,1.55,4.2,2.32,'container');wall(-3.7,-15.6,2.4,1.25,1.27,'crate');wall(1.05,-12.3,4.15,.74,1.16,'barricade');
  wall(-1.3,-6.15,3.9,.82,1.33,'barricade');wall(-6.85,-5.9,1.55,1.3,1.32,'crate');wall(-4,-3.7,1.2,1.2,2.12,'pillar');
  m.solid(i,-14.78,4.15,-18.5,-7.22,4.46,-10.62,0);m.solid(i,-14.6,2.95,-14.9,-14.2,4.15,-10.9,1);m.solid(i,-10.5,2.95,-11.12,-7.6,4.15,-10.68,1);
  for(const x of[-4.12,4.12])m.solid(i,x-.08,0,-22.98,x+.08,6.3,-22.82,2);
  for(const x of[-23.2,17.2])m.solid(i,x-.08,0,-24.6,x+.08,6.3,-24.44,2);
 }
}
const edges=(m,k,h)=>{for(let i=0;i<4;i++){const p=rotate(0,-23.55,i);m.box(k[i],p[0],p[1],i%2?1.1:48,i%2?48:1.1,h[i],i)}};
// ------------------------------------------------------------------ Pier 9: container yard, shed and quay, in three stretches
function harbor(m){
 edges(m,['edge','corr','hull','edge'],[3.2,5.6,8.4,3.2]);
 // two rows of stacked containers cut the yard in three; one gate through each
 [-20.3,-15,-9.7,-4.4,.9,6.2,11.5].forEach((x,i)=>{m.box('stack',x,-7.5,5.2,1.8,4.72,0,{c:i%4});m.box('stack',-x,7.5,5.2,1.8,4.72,2,{c:(i+2)%4})});
 m.box('stack',21.6,-7.5,2.8,1.8,4.72,0,{c:1});m.box('stack',-21.6,7.5,2.8,1.8,4.72,2,{c:3});
 m.gate(17.15,-7.5,6.1,.5,3.1);m.gate(-17.15,7.5,6.1,.5,3.1);
 // south yard
 m.box('container',-12.2,-13.2,4.8,1.8,2.38,0,{c:0});m.box('container',-4.2,-18.4,1.8,4.8,2.38,1,{c:2});m.box('container',3.4,-12.6,4.8,1.8,2.38,0,{c:1});m.box('container',10.6,-18.6,4.8,1.8,2.38,0,{c:3});m.box('container',19.6,-14.6,1.8,4.8,2.38,1,{c:0});
 m.box('truck',-19.6,-13.4,2.3,5.6,2.6,1,{c:1});m.box('lift',-8.2,-19.4,2.5,1.25,2.1,0);m.box('crate',-15.2,-18.2,2.2,1.4,1.18,0);m.box('crate',-7.3,-10.9,1.4,2.2,1.18,1);m.box('crate',.2,-15.6,2.4,1.25,1.27,0);m.box('crate',14.4,-11,1.5,1.5,1.32,0);m.box('crate',7.4,-15.4,1.4,2.2,1.18,1);
 m.box('barricade',-11,-16.9,3.9,.82,1.25,0);m.box('barricade',4.4,-19.8,4.1,.78,1.18,0);m.box('barricade',14.8,-15.6,.8,3.9,1.18,1);
 // the shed in the middle
 for(const x of[-11,-3.7,3.7,11])for(const z of[-5.2,5.2])m.box('post',x,z,.5,.5,5.1,0);
 m.solid(0,-11.9,5.1,-5.9,11.9,5.5,5.9,2);
 m.box('rack',-7.3,-2.4,4.4,1.15,2.45,0);m.box('rack',-7.3,2.4,4.4,1.15,2.45,0);m.box('rack',0,-2.9,4.4,1.15,2.45,0);m.box('rack',7.3,2.6,4.4,1.15,2.45,0);m.box('rack',7.3,-2.2,4.4,1.15,2.45,0);
 m.box('crate',0,2.6,2.4,1.25,1.27,0);m.box('crate',3.4,.2,1.4,2.2,1.18,1);m.box('lift',-3.6,.1,1.25,2.5,2.1,1);
 m.box('container',16.4,-1.2,4.8,1.8,2.38,0,{c:2});m.box('crate',20.6,2.7,1.5,1.5,1.32,0);m.box('barricade',15.2,3.9,3.9,.82,1.25,0);m.box('container',-16.4,.8,4.8,1.8,2.38,0,{c:0});m.box('barricade',-15.6,-3.6,3.9,.82,1.25,0);m.box('crate',-20.9,4,1.4,2.2,1.18,1);
 // the quay under the crane
 for(const x of[-10.5,7.5])for(const z of[11.2,20.6])m.box('leg',x,z,1.1,1.1,9.2,0);
 m.box('container',-4.3,12.6,4.8,1.8,2.38,0,{c:3});m.box('container',2.2,18.2,1.8,4.8,2.38,1,{c:0});m.box('container',13.2,14.2,4.8,1.8,2.38,0,{c:1});m.box('container',-15.4,17.8,4.8,1.8,2.38,0,{c:2});
 m.box('truck',18.9,18.6,5.6,2.3,2.6,0,{c:2});m.box('crate',-1.2,16.4,2.2,1.4,1.18,0);m.box('crate',8,15.6,1.4,2.2,1.18,1);m.box('crate',-8.4,18.2,1.5,1.5,1.32,0);m.box('barricade',-6.6,15.6,3.9,.82,1.25,0);m.box('barricade',12.4,18.9,.8,3.9,1.18,1);m.box('barricade',4.6,12.2,3.9,.82,1.25,0);m.box('crate',18.6,12.6,1.5,1.5,1.32,0);
 [[-16.6,-10.2],[9,-9.9],[-13.6,-1.4],[13.4,1.3],[-2,20.9],[20.6,10.4]].forEach(p=>m.med(...p));
 m.start(-18.6,-19.6,.9);m.start(19.6,21.2,-2.4);
}
// ------------------------------------------------------------------ Level P2: a parking garage under the tower, three bays
function garage(m){
 edges(m,['deck','deck','deck','deck'],[3.4,3.4,3.4,3.4]);m.roof=3.4;
 m.solid(0,-24,3.4,-24,24,3.9,24,0);
 m.box('wallc',-7.7,-4.3,.45,37.4,3.4,1);m.box('wallc',-7.7,21.95,.45,2.1,3.4,1);m.box('wallc',7.7,4.3,.45,37.4,3.4,1);m.box('wallc',7.7,-21.95,.45,2.1,3.4,1);
 m.gate(-7.7,17.65,.5,6.5,3.05);m.gate(7.7,-17.65,.5,6.5,3.05);
 for(const x of[-15.4,0,15.4])for(const z of[-15.4,-7.7,0,7.7,15.4])m.box('column',x,z,.78,.78,3.4,0);
 const car=(x,z,t,c)=>m.box('car',x,z,t%2?1.9:4.3,t%2?4.3:1.9,1.42,t,{c});
 // bay one
 car(-20.4,-14.6,0,0);car(-20.4,-11.2,0,1);car(-20.4,-3.6,2,2);car(-20.4,3.2,0,3);car(-20.4,10.2,0,1);car(-10.4,-18.2,2,2);car(-10.4,-11.4,0,3);car(-10.4,-4.2,2,0);car(-10.4,3.8,0,2);car(-10.4,11.6,2,1);
 m.box('barricade',-15.4,-11.5,3.9,.82,1.2,0);m.box('crate',-16.6,-3.9,2.2,1.4,1.18,0);m.box('barricade',-15.6,4.2,3.9,.82,1.2,0);m.box('truck',-15.6,20.4,5.6,2.3,2.6,0,{c:0});m.box('crate',-14.6,11.4,1.4,2.2,1.18,1);m.box('crate',-18.6,7,1.5,1.5,1.32,0);
 // bay two
 car(-4.9,12.2,2,3);car(-4.9,5.4,0,0);car(-4.9,-3.2,2,1);car(-4.9,-10.6,0,2);car(4.9,16.6,2,1);car(4.9,9,0,2);car(4.9,1.6,2,3);car(4.9,-6.4,0,0);m.box('truck',5.1,-12.6,2.3,5.6,2.6,1,{c:3});
 m.box('barricade',.6,12.2,.82,3.9,1.2,1);m.box('crate',-.6,4.4,2.2,1.4,1.18,0);m.box('barricade',.2,-3.8,3.9,.82,1.2,0);m.box('booth',-1.2,-18.8,2.3,2.3,2.6,0);m.box('crate',-.8,-11.6,1.4,2.2,1.18,1);
 // bay three
 car(20.4,14.6,0,1);car(20.4,7.6,2,2);car(20.4,.8,0,0);car(20.4,-6.2,2,3);car(20.4,-13.4,0,2);car(10.6,-11.8,2,1);car(10.6,-4.6,0,3);car(10.6,4,2,2);car(10.6,11.2,0,0);
 m.box('barricade',15.4,11.6,3.9,.82,1.2,0);m.box('crate',16.4,4,2.2,1.4,1.18,0);m.box('barricade',15.6,-4,3.9,.82,1.2,0);m.box('crate',17,-11.4,1.4,2.2,1.18,1);m.box('crate',12.6,17.4,1.5,1.5,1.32,0);m.box('booth',20.6,19.4,2.3,2.3,2.6,2);
 [[-13.2,-8.4],[-18,14.4],[2.6,18.8],[-3,-15],[12.6,-15.8],[17.8,9.2]].forEach(p=>m.med(...p));
 m.start(-18.4,-20.2,.2);m.start(16.6,20.6,3.3);
}
// ------------------------------------------------------------------ Eastside Power: switchyard round a control house
function power(m){
 edges(m,['edge','edge','brick','edge'],[3.2,3.2,5.2,3.2]);
 // control house in the north, one door
 m.box('wall',-6.35,9.6,7.3,.45,4.15,0,{o:1});m.box('wall',6.35,9.6,7.3,.45,4.15,0,{o:1});m.box('wall',-10,16.2,.4,13.6,4.15,1,{o:1});m.box('wall',10,16.2,.4,13.6,4.15,1,{o:0});
 m.gate(0,9.6,5.4,.45,2.95);m.solid(0,-2.7,2.95,9.38,2.7,4.15,9.82,1);m.solid(0,-10.2,4.15,9.35,10.2,4.46,23,0);
 m.box('desk',-4.6,15,2.35,1.1,1.25,0);m.box('desk',4.6,15,2.35,1.1,1.25,0);m.box('cabinet',-8.6,18.6,1.1,4.8,2.3,1);m.box('cabinet',8.6,18.6,1.1,4.8,2.3,1);m.box('cabinet',0,20.9,4.8,1.1,2.3,0);m.box('crate',-6,11.6,1.5,1.5,1.32,0);m.box('crate',0,17.6,2.4,1.25,1.27,0);
 // three breaker stands, west, east and south-west, each behind blast walls
 for(const s of[-1,1]){m.box('xfmr',s*18.2,1.4,3.4,2.5,3.2,0);m.box('xfmr',s*18.2,-7.6,3.4,2.5,3.2,0);m.box('blast',s*14.6,-3.1,.5,5.2,3,1);m.box('blast',s*17.4,5.9,5.2,.5,3,0);m.box('drum',s*20.8,-2.9,1.1,1.7,1.7,1)}
 m.box('tank',-13.6,16.8,3.4,3.4,4.6,0);m.box('tank',-18.6,19.4,3.4,3.4,4.6,0);m.box('cabinet',-18.8,11.8,4.8,1.1,2.3,0);m.box('crate',-14.2,10.6,1.4,2.2,1.18,1);m.box('drum',-19,15.4,1.7,1.1,1.7,0);
 m.box('xfmr',16.8,17.6,2.5,3.4,3.2,1);m.box('cabinet',18.8,11.8,4.8,1.1,2.3,0);m.box('crate',14.2,11.6,1.4,2.2,1.18,1);m.box('blast',13.4,20.6,.5,4.4,3,1);m.box('drum',20.4,20.6,1.7,1.1,1.7,0);
 // hub
 m.box('barricade',-5.2,4.6,3.9,.82,1.25,0);m.box('barricade',5.2,4.6,3.9,.82,1.25,0);m.box('cabinet',-8.6,-1.2,1.1,4.8,2.3,1);m.box('cabinet',8.6,-1.2,1.1,4.8,2.3,1);m.box('crate',0,.6,2.4,1.25,1.27,0);m.box('barricade',-3.4,-4.2,3.9,.82,1.25,0);m.box('crate',4.2,-4.6,1.5,1.5,1.32,0);
 m.box('drum',-11.4,2.6,1.7,1.1,1.7,0);m.box('drum',11.4,2.6,1.7,1.1,1.7,0);
 // south
 m.box('xfmr',-10.8,-14.6,2.5,3.4,3.2,1);m.box('xfmr',10.8,-14.6,2.5,3.4,3.2,1);m.box('blast',-6,-11.4,5.2,.5,3,0);m.box('blast',6,-11.4,5.2,.5,3,0);m.box('truck',18.8,-17.4,2.3,5.6,2.6,1,{c:2});m.box('container',-18.6,-14.6,1.8,4.8,2.38,1,{c:1});
 m.box('barricade',0,-15,3.9,.82,1.25,0);m.box('crate',-4.8,-17.4,1.4,2.2,1.18,1);m.box('crate',5.2,-18.2,2.2,1.4,1.18,0);m.box('drum',14.8,-20.6,1.7,1.1,1.7,0);m.box('barricade',-14.4,-20,3.9,.82,1.25,0);m.box('crate',14.6,-10.6,1.5,1.5,1.32,0);m.box('crate',-14.8,-10.4,1.5,1.5,1.32,0);
 [[-20.8,3.6],[20.8,3.6],[-8.6,-18.6],[9.4,-19.4],[-11.6,20.8],[7.4,12.4],[0,-8]].forEach(p=>m.med(...p));
 m.start(0,-20.6,0);
}
// ------------------------------------------------------------------ The Landlord's roof
function roof(m){
 edges(m,['parapet','parapet','parapet','parapet'],[1.15,1.15,1.15,1.15]);
 // stair house in the south-west, where you come out
 m.box('wall',-18.6,-14.4,8.6,.4,3.4,0,{o:0,p:1});m.box('wall',-14.4,-19.9,.4,6.6,3.4,1,{o:0,p:1});m.solid(0,-23,3.4,-23,-14,3.75,-14.2,0);
 // penthouse, north-west
 m.box('wall',-15.2,2.2,3.8,.4,3.9,0,{o:1,p:1});m.box('wall',-21.6,2.2,2.8,.4,3.9,0,{o:1,p:1});m.box('wall',-8.4,5,.4,6,3.9,1,{o:0,p:1});m.box('wall',-8.4,18.6,.4,8.8,3.9,1,{o:0,p:1});
 m.solid(0,-23,3.9,2,-8.2,4.25,23,0);m.box('bar',-15.4,8.4,4.6,1,1.15,0);m.box('sofa',-19.6,13.6,1.2,3.4,.95,1);m.box('sofa',-13.4,14.4,3.4,1.2,.95,0);m.box('column',-15.6,18.6,.6,.6,3.9,0);m.box('column',-15.6,5,.6,.6,3.9,0);m.box('desk',-19.4,20.4,2.35,1.1,1.25,0);
 // machines on the roof
 m.box('hvac',-9,-10.4,3.4,2.2,2,0);m.box('hvac',-2.4,-16.4,2.2,3.4,2,1);m.box('hvac',5.2,-11.4,3.4,2.2,2,0);m.box('hvac',12.6,-17.8,3.4,2.2,2,0);m.box('hvac',18.4,-10.6,2.2,3.4,2,1);m.box('hvac',-2.6,-3.2,3.4,2.2,2,0);
 m.box('sky',-8.4,-19.4,3.2,2.2,.95,0);m.box('sky',4,-19.6,3.2,2.2,.95,0);m.box('sky',12,-6,2.2,3.2,.95,1);m.box('sky',-18.4,-6,2.2,3.2,.95,1);m.box('sky',19.4,-19.6,2.2,3.2,.95,1);
 m.box('crate',-13.4,-3.8,2.2,1.4,1.18,0);m.box('crate',.6,-8,1.5,1.5,1.32,0);m.box('barricade',8.6,-15.2,.82,3.9,1.18,1);m.box('crate',16.2,-3.4,2.4,1.25,1.27,0);m.box('barricade',-6.4,-6.4,.82,3.9,1.18,1);
 // helipad and what stands round it
 m.box('barricade',.2,4.2,.82,3.9,1.18,1);m.box('barricade',16.4,5.6,.82,3.9,1.18,1);m.box('crate',3,14.4,2.2,1.4,1.18,0);m.box('crate',14.2,14.8,1.5,1.5,1.32,0);m.box('barricade',8.4,18.2,3.9,.82,1.18,0);m.box('barricade',8.4,-1,3.9,.82,1.18,0);m.box('hvac',-3.4,18.6,2.2,3.4,2,1);m.box('hvac',19.4,19.4,3.4,2.2,2,0);m.box('hvac',20.4,10.4,2.2,3.4,2,1);m.box('crate',-3.2,10.2,1.4,2.2,1.18,1);
 m.pad=[8.4,8.6,6.2];
 [[-20.6,-10],[1.6,-13.4],[19.8,-5.6],[-11,20.8],[1.4,20.2],[20.6,4]].forEach(p=>m.med(...p));
 m.start(-18.6,-18.6,.6);
}
const list={springfield,harbor,garage,power,roof};
// What each kind is made of, for bullets. Heights are measured from the floor.
// 0 stone, 1 brick, 2 metal, 3 glass, 4 ground
function shell(b,P,panes){
 const s=b.side%2,W=(s?b.d:b.w)/2,D=(s?b.w:b.d)/2,h=b.h;
 switch(b.kind){
  case'edge':case'deck':case'wallc':case'column':case'blast':case'parapet':case'leg0':P(-W,0,-D,W,h,D,0);break;
  case'wall':case'brick':P(-W,0,-D,W,h,D,1);break;
  case'tram':case'truck':P(-W,0,-D,W,1.42,D,2);panes.push(P(-W+.04,1.42,-D+.04,W-.04,2.24,D-.04,3));P(-W,2.24,-D,W,h,D,2);break;
  case'booth':P(-W,0,-D,W,1.05,D,2);panes.push(P(-W+.04,1.05,-D+.04,W-.04,2.3,D-.04,3));P(-W,2.3,-D,W,h,D,2);break;
  case'store':P(-W,0,-D,W,.56,D,1);for(const[a,c]of[[-W,-2.24],[-.58,.58],[2.24,W]])P(a,.56,-D,c,2.42,D,1);
   for(const[a,c]of[[-2.24,-.58],[.58,2.24]])panes.push(P(a,.56,-D+.1,c,2.42,D-.1,3));P(-W,2.42,-D,W,h,D,1);break;
  case'barricade':P(-W,0,-D,W,.14,D,0);P(-W,.14,-D*.76,W,.36,D*.76,0);P(-W,.36,-D*.46,W,h,D*.46,0);break;
  case'pillar':P(-W,0,-D,W,h,D,0);P(-.09,h,-.09,.09,5.3,.09,2);break;
  case'car':P(-W,.16,-D,W,.86,D,2);P(-W*.62,.86,-D*.86,W*.42,h-.06,D*.86,3);P(-W*.55,h-.06,-D*.84,W*.34,h,D*.84,2);break;
  case'lift':P(-W*.55,.1,-D,W,1.1,D,2);P(-W*.5,1.1,-D*.8,W*.8,h,D*.8,2);P(-W,0,-D*.5,-W*.55,.2,D*.5,2);break;
  case'tank':for(const[a,c]of[[1,.38],[.38,1],[.72,.72],[.92,.6],[.6,.92]])P(-W*a,0,-D*c,W*a,h,D*c,2);break;
  case'sky':P(-W,0,-D,W,.4,D,0);panes.push(P(-W+.06,.4,-D+.06,W-.06,h,D-.06,3));break;
  case'sofa':P(-W,0,-D,W,h*.5,D,1);P(-W,h*.5,-D,W,h,D,1);break;
  case'bar':P(-W,0,-D,W,h,D,0);break;
  default:P(-W,0,-D,W,h,D,2)
 }
}
return{list,shell,rotate}
})();
if(typeof module!=='undefined')module.exports=MAPS;
