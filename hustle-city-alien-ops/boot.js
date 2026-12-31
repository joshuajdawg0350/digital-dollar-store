'use strict';
// The page itself: canvases, fingers, keys, full screen, and going to sleep when you look away.
(()=>{const $=i=>document.getElementById(i),c3=$('scene'),c2=$('glass');let on=true,last=0;
const dpr=()=>Math.min(window.devicePixelRatio||1,Main.quality==='ultra'?2.5:Main.quality==='high'?2:3);
const fit=()=>{const w=innerWidth,h=innerHeight;if(!w||!h)return;if(Main.ready)Main.size(w,h,dpr());else UI.size(w,h,Math.min(window.devicePixelRatio||1,2),In.xbox)};
// turning the phone or going full screen sends a burst of size changes: wait until they settle, then change the picture once, right before it is drawn
let turnT=0;const later=()=>{if(!Main.ready)return fit();turnT=performance.now()+140};addEventListener('resize',later);window.visualViewport?.addEventListener('resize',later);Main.dpr=dpr;Main.onRe=fit;
UI.grab=()=>{try{if(In.kind==='mouse'&&c2.requestPointerLock){const p=c2.requestPointerLock();p&&p.catch&&p.catch(()=>{UI.free=true})}else if(In.kind==='touch')wantFull=true}catch{}};
// phones only allow sound and full screen once a finger lifts
let wantFull=false;for(const k of['touchend','pointerup','click','keyup'])addEventListener(k,()=>{Sound.open();if(wantFull){wantFull=false;try{const d=document.documentElement;if(d.requestFullscreen&&!document.fullscreenElement)d.requestFullscreen({navigationUI:'hide'}).then(()=>screen.orientation?.lock?.('landscape').catch(()=>{})).catch(()=>{})}catch{}}},true);
UI.release=()=>{try{document.exitPointerLock&&document.exitPointerLock()}catch{}};UI.onQuality=()=>{clearTimeout(UI.qt);UI.qt=setTimeout(()=>Main.requality(),1400)};
document.addEventListener('pointerlockchange',()=>{In.lock=document.pointerLockElement===c2;if(!In.lock&&G.state==='play'&&!UI.page&&In.kind==='mouse'&&!UI.free)UI.pause()});document.addEventListener('pointerlockerror',()=>{UI.free=true});
const ts=(e,f)=>{e.preventDefault();for(const t of e.changedTouches)f(t.identifier,t.clientX,t.clientY)};
c2.addEventListener('touchstart',e=>ts(e,In.tDown),{passive:false});c2.addEventListener('touchmove',e=>ts(e,In.tMove),{passive:false});for(const k of['touchend','touchcancel'])c2.addEventListener(k,e=>ts(e,In.tUp),{passive:false});
let tAt=-1e4;c2.addEventListener('touchstart',()=>{tAt=performance.now()},{passive:true});const real=()=>performance.now()-tAt>900;
c2.addEventListener('mousedown',e=>{if(real()){e.preventDefault();window.focus();In.mDown(e.button,e.clientX,e.clientY)}});addEventListener('mouseup',e=>{if(real())In.mUp(e.button)});addEventListener('mousemove',e=>{if(real())In.mMove(e.movementX||0,e.movementY||0,e.clientX,e.clientY)});addEventListener('contextmenu',e=>e.preventDefault());
const typing=e=>e.target&&e.target.closest&&e.target.closest('#family');addEventListener('keydown',e=>{if(!typing(e))In.key(e,true)});addEventListener('keyup',e=>{if(!typing(e))In.key(e,false)});
document.addEventListener('visibilitychange',()=>{if(document.hidden){UI.pause();Sound.pause(true)}else{last=0;Sound.pause(false)}});
// B on an Xbox controller must not leave the page
if(In.xbox){try{history.replaceState({g:1},'');history.pushState({g:2},'')}catch{}addEventListener('popstate',()=>{try{history.pushState({g:2},'')}catch{}})}
c3.addEventListener('webglcontextlost',e=>{e.preventDefault();on=false;UI.fail('The picture was lost, most likely because the device ran out of memory. Reload the page, and choose a lighter picture in Settings.');UI.draw(0)});
let seen=0;function loop(t){requestAnimationFrame(loop);if(seen)Main.beat(t-seen);seen=t;if(!on||!Main.ready||document.hidden){last=0;return}const ms=last?t-last:1000/Main.hz;if(last&&!Main.due(ms))return;last=t;if(turnT&&t>turnT){turnT=0;fit()}Main.frame(Math.min(.066,Main.even(ms)/1000));if(ms<400)Main.pace(ms)}
UI.init(c2);UI.page="load";fit();Main.load(c3,c2).then(ok=>{if(!ok)return;fit();try{if(sessionStorage.getItem('hcao_page')==='set'){sessionStorage.removeItem('hcao_page');UI.go('set','title')}}catch{}requestAnimationFrame(loop)});
})();
