async function hustle(headless){
"use strict";
const Ci=(...v)=>new Sn(...v),H=c=>new Gn({color:c}),s=new Ls(),e=new Hn(58,1,.2,3200);
const skyscape={skyRain:{value:0},skyWet:{value:0}};
const B=[],Pe=[],blocks=[],targets=[],walkFrames=[],localPosts=()=>[],nearFrames=()=>[],indexPosts=()=>{},lastBlock=new Sn();
const ee=new pn(),avatar=ee.body=new pn();ee.add(avatar);s.add(ee);ee.visible=false;
const allCars=()=>B.concat(Pe),Mn=()=>ie?ie.position:ee.position;
let kt={},ie=null,Ae=0,nt=0,rt=0,un=.12,started=false,ln=false,arcadeRace=false,ended=false,kick=0,Hs=false,gn=null,Fe={},boost=100;
let S={rideHP:{},street:{current:0},health:100,midas:false},W='',Ru=null,lastContact=-10;
const _=new pn(),walkerPool=[],Va=[],Xs=new pn(),El=new pn(),eventsFX=[],impacts=[],Fr={},on=null,It=null,Xn=null,Bt=null,Yt=null,table={active:false};
const contactOnFoot=()=>false,boostGas=v=>v,boostActive=()=>kt.n&&boost>.04&&nt>4;
function uu(h,g){
 Hs=!!(boostActive()&&g>.2);
 boost=Dt(boost+(Hs?-29:kt.n?0:record.pilot===0?6:3.6)*h,0,100);return Hs
}
const nn=H(0),lacquer={},surface=(m,type)=>{if(type==='auto'){m.envMapIntensity=m.userData.jetBlack?1.23:1.06}
 if(type==='privacy'){m.metalness=.28;m.roughness=.105}
 return m};
function beamTexture(){return printSurface(128,256,(g,w,h)=>{let t=g.createLinearGradient(0,0,0,h);t.addColorStop(0,'#fff0');t.addColorStop(.89,'#ffffff8c');t.addColorStop(1,'#fff0');g.fillStyle=t;g.beginPath();g.moveTo(0,0);g.lineTo(w,0);g.lineTo(w*.56,h);g.lineTo(w*.44,h);g.fill()})}
const lightDisc=printSurface(128,128,g=>{let t=g.createRadialGradient(64,64,0,64,64,64);for(const [x,a] of [[0,1],[.15,.65],[.46,.155],[1,0]])t.addColorStop(x,'rgba(255,255,255,'+a+')');g.fillStyle=t;g.fillRect(0,0,128,128)});
function spr(scene,map,order,color,bright=false){
 const mat=new D0({map,color,transparent:true,depthWrite:false});if(bright)mat.blending=xr;
 const o=new rs(mat);o.renderOrder=order;scene.add(o);return o
}
const signBook={},slug62=t=>String(t).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''),signArt=(t,m)=>{(signBook['sign-'+slug62(t)]??=[]).push(m);return m};
const j=(txt,bg,fg)=>signArt(txt,new Gn({map:printSurface(512,128,g=>{g.fillStyle=bg;g.fillRect(0,0,512,128);g.fillStyle=fg;g.textAlign="center";g.font="900 78px Arial";g.fillText(txt,256,94,484)})}));
const meshGrille=new Vn({map:printSurface(256,128,g=>{g.fillStyle='#0a0c0f';g.fillRect(0,0,256,128);g.strokeStyle='#505860';for(let a=-128;a<=384;a+=9)for(let b of [-1,1]){g.beginPath();g.moveTo(a,0);g.lineTo(a+b*128,128);g.stroke()}}),side:Kn,metalness:.46,roughness:.37});
meshGrille.map.wrapS=meshGrille.map.wrapT=m0;
const activeTarget=q=>q.hp>0,curGun=()=>({power:[14,23,60,12][S.street.current]});
const playAt=()=>{},Jt=()=>{},bloodAt=()=>{},Op=power=>S.health-=power,endRun=()=>fail('Intercepted');
const xi=c=>S.rideHP[c.idKey]??100;
function yl(c,d,at){if(!c||!xi(c))return;const before=xi(c);S.rideHP[c.idKey]=lt(c===ie&&ln&&raceSafe&&!crashWorld.trial?45:0,xi(c)-d*(c===ie?(record.pilot===2?.20:.28):1));ms(c);if(at)showWear(c,at,before-xi(c));if(!xi(c))ignition(c)}
function ms(c){if(xi(c)===100)repairShell(c);paintCondition(c.paint,xi(c));c.paint.color.copy(c.ogColor).multiplyScalar(.72+.0028*xi(c))}
function setWreck(c,d){c.burnt=d;c.shell.visible=true;c.paint.color.copy(c.ogColor)}
function cleanupFx(o){o?.removeFromParent()}
function reportFX(start,enemy){
 // Core, star and side glow, then a curl of smoke. Bright enough for bloom to catch.
 for(const [size,life,tint,hot] of [[.62,.085,0xfff0c4,3],[1.5,.07,0xff9a3c,1.5]]){const o=spr(s,lightDisc,8,tint,true);o.material.color.multiplyScalar(hot);o.position.copy(start);o.scale.setScalar(size);roundEffect(o,life,null)}
 const star=spr(s,lightDisc,8,0xffd27a,true);star.material.color.multiplyScalar(3);star.position.copy(start);star.scale.set(2.1,.13,1);star.material.rotation=Ai()*3;roundEffect(star,.075,null);
 const smoke=spr(s,tireMist(),6,0xd8d4cc);smoke.material.color.setRGB(...smokeLight());smoke.position.copy(start);smoke.scale.setScalar(.26);smoke.material.opacity=.4;roundEffect(smoke,.5,Ci(0,.7,0),3.2);kr('pistol',enemy?.9:.55,enemy?start:null)
}
function hitMark(solid){if(headless)return;const o=pe('reticle');o.classList.remove('hit','car');void o.offsetWidth;o.classList.add('hit');if(solid)o.classList.add('car')}
