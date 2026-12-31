/* Brick-by-brick inspection. The view reads this state after each animation step. */
(function(host){
'use strict';
const robots=[
 ['Volt','#62ebff','#0c4ddd'],['Inferno','#ffb14b','#c82319'],
 ['Vex','#6cffcf','#772edd'],['Titan','#e3ff54','#d28b00']
];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const glyphs={
 back:'<path d="M20 12H4m7-7-7 7 7 7"/>',
 left:'<path d="m15.5 4-8 8 8 8" stroke-width="3.3"/>',
 right:'<path d="m8.5 4 8 8-8 8" stroke-width="3.3"/>',
 explode:'<path d="m2.5 6 9.5-4 9.5 4-9.5 4zM3 12l9 4 9-4M3 18l9 4 9-4"/>',
 solid:'<path d="m3 7 9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5m-9 5v10"/>',
 play:'<path d="M5 3.3v17.4q0 1.4 1.4.8L21 12.7q1-.7 0-1.4L6.4 2.5Q5 1.9 5 3.3Z" fill="currentColor" stroke="none"/>',
 pause:'<path d="M5 4h5v16H5zm9 0h5v16h-5z" stroke="none" fill="currentColor"/>',
 replay:'<path d="M4 10a8.3 8.3 0 1 1 .9 6M3.5 4.8V10h5.4" stroke-width="2.6"/>',
 brick:'<path d="M1 7h22v13H1zM4 3h6v3H4zm10 0h6v3h-6z" stroke="none" fill="currentColor"/>',
 rewind:'<path d="M6 5v14m12-1-8-6 8-6z" stroke-width="2.4" fill="currentColor"/>',
 advance:'<path d="M18 5v14M6 18l8-6-8-6z" stroke-width="2.4" fill="currentColor"/>',
 turn:'<path d="M6 9c-2.5.8-4 2.1-4 3.8 0 3 5.3 5.2 10 5.2s10-2.2 10-5.2c0-2.5-4-4.8-9.4-4.8M16 4l-4 4 4 4"/>',
 minus:'<path d="M5 12h14" stroke-width="2.8"/>',
 plus:'<path d="M5 12h14M12 5v14" stroke-width="2.8"/>',
 frame:'<path d="M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5"/>'
};
const svg=id=>'<svg aria-hidden="true" viewBox="0 0 24 24">'+glyphs[id]+'</svg>';
const btn=(action,icon,label,key='',visible='')=>'<button type="button" class="ws-'+action+'" data-ws="'+action+'" aria-label="'+label+'" title="'+label+(key?' ('+key+')':'')+'">'+(icon?svg(icon):'')+(visible?'<span>'+visible+'</span>':'')+'</button>';
const el=document.createElement('section');
el.id='workshop';el.hidden=true;el.tabIndex=-1;
el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-labelledby','wsName');
el.innerHTML=
 '<div class="ws-surface" role="group" aria-label="Robot view" aria-describedby="wsGesture"></div>'+
 '<header class="ws-head">'+btn('back','back','Back to fighters','Esc','Back')+
 '<div class="ws-identity"><div class="ws-kicker">Build <span></span></div><h2 id="wsName"></h2></div>'+
 btn('explode','explode','Exploded view','X','Explode')+'</header>'+
 btn('prev','left','Previous fighter','Q')+btn('next','right','Next fighter','E')+
 '<div class="ws-dock">'+
  '<div class="ws-transport">'+btn('run','pause','Pause build','Space')+
   '<div class="ws-playhead">'+
    '<div class="ws-info"><span class="ws-count">'+svg('brick')+'<b>0</b><i>/</i><span></span> bricks</span>'+
    btn('rate','','Change build speed','','1×')+btn('restart','replay','Restart build','R')+'</div>'+
    '<div class="ws-timeline">'+btn('prior','rewind','Remove one brick','Left')+
    '<input type="range" aria-label="Bricks assembled" min="0" value="0" step="1">'+
    btn('more','advance','Add one brick','Right')+'</div>'+
   '</div>'+
  '</div>'+
  '<div class="ws-inspector">'+
   '<div id="wsGesture"></div>'+
   '<div class="ws-tools">'+btn('ccw','turn','Rotate left','A')+btn('cw','turn','Rotate right','D')+
    '<i aria-hidden="true"></i>'+btn('out','minus','Zoom out','−')+btn('reset','frame','Reset view','0','1.0×')+btn('in','plus','Zoom in','+')+
   '</div>'+
  '</div>'+
 '</div>';
document.getElementById('game').appendChild(el);
const $=s=>el.querySelector(s);
const rail=$('input'),surface=$('.ws-surface'),toggle=$('.ws-run'),split=$('.ws-explode');
const count=$('.ws-count b'),goal=$('.ws-count span'),name=$('#wsName'),index=$('.ws-kicker span');
const rate=$('.ws-rate span'),zoom=$('.ws-reset span'),hint=$('#wsGesture');
const prior=$('.ws-prior'),more=$('.ws-more'),plus=$('.ws-in'),minus=$('.ws-out');
const points=new Map(),speeds=[.25,.5,1,2];
const fmt=n=>Math.round(n*100)/100+'×';
let fraction=0,returnTo,callback,gesture,previous='',previousView='',previousProgress='';
function disable(button,disabled){
 if(button.disabled===disabled)return;
 if(disabled&&document.activeElement===button)el.focus({preventScroll:true});
 button.disabled=disabled
}
function present(w){
 const marker=[w.id,w.playing,w.count===w.total,w.explode,w.speed].join('/');
 if(marker!==previous){
  previous=marker;
  const [title,accent,tone]=robots[w.id];
  el.style.setProperty('--ws-accent',accent);el.style.setProperty('--ws-tone',tone);
  name.textContent=title;index.textContent=String(w.id+1).padStart(2,'0')+' / 04';
  const icon=w.playing?'pause':w.count===w.total?'replay':'play';
  const text=icon==='pause'?'Pause build':icon==='replay'?'Replay build':'Play build';
  toggle.setAttribute('aria-label',text);toggle.title=text+' (Space)';toggle.innerHTML=svg(icon);
  split.setAttribute('aria-pressed',String(w.explode));
  split.innerHTML=svg(w.explode?'solid':'explode')+'<span>'+(w.explode?'Join':'Explode')+'</span>';
  split.title=w.explode?'Join parts (X)':'Exploded view (X)';
  rate.textContent=fmt(w.speed);rate.parentNode.setAttribute('aria-label','Build speed '+w.speed+' times. Change speed');
 }
 const progress=w.count+'/'+w.total;
 if(progress!==previousProgress){
   previousProgress=progress;rail.max=w.total;rail.value=w.count;
   rail.setAttribute('aria-valuetext',w.count+' of '+w.total+' bricks assembled');
   rail.style.setProperty('--ws-fill',(100*w.count/w.total)+'%');
   count.textContent=w.count;goal.textContent=w.total;
   disable(prior,w.count===0);disable(more,w.count===w.total)
 }
 const currentView=w.zoom.toFixed(3);
 if(previousView!==currentView){
   previousView=currentView;zoom.textContent=fmt(w.zoom);
   disable(plus,w.zoom>=2.7);disable(minus,w.zoom<=1);
   hint.textContent=w.zoom>1?'Drag to pan':'Drag to rotate';
   hint.textContent+=host.matchMedia?.('(pointer: coarse)').matches?'  ·  Pinch to zoom':'  ·  Scroll to zoom'
 }
}
function constrain(w){
 const span=(w.zoom-1)*.53;
 w.panX=clamp(w.panX,-span,span);w.panY=clamp(w.panY,-span,span)
}
function cancel(){
 for(const key of points.keys())if(surface.hasPointerCapture(key))surface.releasePointerCapture(key);
 points.clear();gesture=null;surface.classList.remove('ws-moving')
}
const model=host.workshop={
 active:false,id:0,total:Battle.maxArmor,count:0,speed:1,playing:false,yaw:.36,zoom:1,panX:0,panY:0,explode:false,
 open(id,onClose){
   if(!this.active)returnTo=document.activeElement;
   this.active=true;callback=onClose;this.id=clamp(id|0,0,3);this.speed=1;this.explode=false;
   el.hidden=false;this.reset();this.replay();el.focus({preventScroll:true})
 },
 close(){
   if(!this.active)return;
   const after=callback,back=returnTo;callback=returnTo=null;
   cancel();this.active=false;this.playing=false;el.hidden=true;
   if(typeof after==='function')after(this.id);
   if(back?.isConnected&&document.activeElement===document.body)back.focus({preventScroll:true})
 },
 setTotal(n){
   const value=Math.max(1,Math.round(n)||1);
   if(value===this.total)return;
   this.total=value;this.count=Math.min(value,Math.floor(fraction*value+1e-8));present(this)
 },
 step(dt){
   if(!this.active)return;
   if(this.playing){
     fraction=clamp(fraction+Math.max(0,dt)*this.speed/12,0,1);
     this.count=Math.floor(fraction*this.total+1e-8);
     if(this.count>=this.total){fraction=1;this.count=this.total;this.playing=false}
   }
   present(this)
 },
 seek(n){
   this.playing=false;this.count=clamp(Math.round(n),0,this.total);fraction=this.count/this.total;
   present(this)
 },
 toggle(){if(this.count===this.total)this.replay();else{this.playing=!this.playing;present(this)}},
 replay(){fraction=0;this.count=0;this.playing=true;present(this)},
 cycle(dir){
   this.id=(this.id+dir+4)%4;this.reset();this.replay()
 },
 toggleExplode(){this.explode=!this.explode;present(this)},
 nextSpeed(){this.speed=speeds[(speeds.indexOf(this.speed)+1)%speeds.length];present(this)},
 turn(radians){this.yaw+=radians},
 zoomBy(delta){
   const next=clamp(this.zoom+delta,1,2.7);
   this.panX*=next/this.zoom;this.panY*=next/this.zoom;
   this.zoom=next;constrain(this);present(this)
 },
 pan(dx,dy){this.panX+=dx;this.panY+=dy;constrain(this)},
 reset(){
   cancel();this.yaw=.36;this.zoom=1;this.panX=this.panY=0;present(this)
 }
};
const actions={
 back:()=>model.close(),explode:()=>model.toggleExplode(),prev:()=>model.cycle(-1),next:()=>model.cycle(1),
 run:()=>model.toggle(),rate:()=>model.nextSpeed(),restart:()=>model.replay(),
 prior:()=>model.seek(model.count-1),more:()=>model.seek(model.count+1),
 ccw:()=>model.turn(-Math.PI/8),cw:()=>model.turn(Math.PI/8),
 out:()=>model.zoomBy(-.25),in:()=>model.zoomBy(.25),reset:()=>model.reset()
};
el.addEventListener('click',e=>{
 e.stopPropagation();const action=e.target.closest('[data-ws]')?.dataset.ws;
 if(action)actions[action]()
});
rail.addEventListener('pointerdown',()=>{model.playing=false;present(model)});
rail.addEventListener('input',()=>model.seek(+rail.value));
function anchor(){
 const a=[...points.values()];
 if(!a.length){gesture=null;surface.classList.remove('ws-moving');return}
 const b=a[1]||a[0];
 gesture={x:(a[0].x+b.x)*.5,y:(a[0].y+b.y)*.5,
   gap:Math.max(10,Math.hypot(a[0].x-b.x,a[0].y-b.y)),zoom:model.zoom,yaw:model.yaw,
   px:model.panX,py:model.panY,rotate:a[0].special?model.zoom>1:model.zoom===1};
}
surface.addEventListener('pointerdown',e=>{
 if(points.size>=2)return;
 e.preventDefault();el.focus({preventScroll:true});surface.setPointerCapture(e.pointerId);
 points.set(e.pointerId,{x:e.clientX,y:e.clientY,special:e.shiftKey||e.button===2});
 surface.classList.add('ws-moving');anchor()
});
surface.addEventListener('pointermove',e=>{
 const point=points.get(e.pointerId);if(!point||!gesture)return;
 point.x=e.clientX;point.y=e.clientY;
 const g=gesture,w=innerWidth,h=innerHeight;
 if(points.size===2){
   const [a,b]=points.values();
   const x=(a.x+b.x)*.5,y=(a.y+b.y)*.5;
   model.zoom=clamp(g.zoom*Math.hypot(a.x-b.x,a.y-b.y)/g.gap,1,2.7);
   const k=model.zoom/g.zoom;
   model.panX=g.px*k+(x/w-.5)-(g.x/w-.5)*k;
   model.panY=g.py*k+(y/h-.45)-(g.y/h-.45)*k;
   constrain(model);present(model)
 }else if(g.rotate)model.yaw=g.yaw+6.28*(point.x-g.x)/Math.min(w,1.23*h);
 else{
   model.panX=g.px+(point.x-g.x)/w;model.panY=g.py+(point.y-g.y)/h;constrain(model)
 }
});
for(const type of ['pointerup','pointercancel','lostpointercapture'])surface.addEventListener(type,e=>{
 if(points.delete(e.pointerId))anchor()
});
surface.addEventListener('wheel',e=>{
 e.preventDefault();
 const k=Math.exp(-clamp(e.deltaY*(e.deltaMode?16:1),-180,180)*.0022);
 const before=model.zoom,x=e.clientX/innerWidth-.5,y=e.clientY/innerHeight-.45;
 model.zoomBy(before*(k-1));
 model.pan(x*(1-model.zoom/before),y*(1-model.zoom/before))
},{passive:false});
surface.addEventListener('dblclick',()=>model.reset());
el.addEventListener('keydown',e=>{
 if(!model.active||e.altKey||e.metaKey||e.ctrlKey)return;
 e.stopPropagation();
 if(e.code==='Tab'){
   const items=[...el.querySelectorAll('button:not(:disabled),input')];
   const i=e.shiftKey&&document.activeElement===el?0:items.indexOf(document.activeElement);
   e.preventDefault();items[(i+(e.shiftKey?-1:1)+items.length)%items.length].focus();return
 }
 if(e.code==='Enter'&&e.target.closest('button'))return;
 if(e.target===rail&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','PageUp','PageDown'].includes(e.code))return;
 const key={Escape:'back',Space:'run',Enter:'run',KeyX:'explode',KeyR:'restart',KeyQ:'prev',KeyE:'next',
   KeyA:'ccw',KeyD:'cw',Minus:'out',NumpadSubtract:'out',Equal:'in',NumpadAdd:'in',
   Digit0:'reset',KeyW:'in',KeyS:'out',ArrowLeft:'prior',ArrowRight:'more',KeyV:'rate'}[e.code];
 if(key){
   e.preventDefault();
   if(e.repeat&&!['ccw','cw','prior','more','out','in'].includes(key))return;
   actions[key]();return
 }
 if(e.code==='Home'||e.code==='End'){e.preventDefault();model.seek(e.code==='Home'?0:model.total)}
});
el.addEventListener('keyup',e=>e.stopPropagation());
})(window);
