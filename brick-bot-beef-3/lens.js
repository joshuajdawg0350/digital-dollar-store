// Shoulder, ringside and crane positions use the actual line between the robots.
// Finale cuts are timed to the lifts, reversals and landings in finales.js.
(function(T){
'use strict';
const {PI,min,max,abs,atan2,hypot,cos,sin,tan,exp}=Math,V=T.Vector3,rad=PI/180;
const clamp=(v,l=0,h=1)=>max(l,min(h,v)),mix=(a,b,t)=>a+(b-a)*t;
const turn=x=>atan2(sin(x),cos(x)),smooth=x=>clamp(x)**2*(3-2*clamp(x));
const aim=new V(),lateral=new V(),up=new V(),out=new V(),pt=new V(),center=new V();
const names=['Side','Wide','Free','Ringside','Shoulder','Crane','Orbit','Chase','Hero','Fist cam','Drone','Dutch'];
// Cut times, pitch, offset from broadside, field of view, frame fill and tracking target.
const cuts=[
 [[0,13,-8,39,.99],[.23,6,12,35,.99],[.54,8,-15,36,.96],[.765,16,9,39,.99]],
 [[0,16,37,47,1],[.27,62,-27,37,1.01],[.47,9,-13,51,1.14,1],[.76,23,42,39,1]],
 [[0,14,16,41,.99],[.28,7,27,43,.98],[.55,33,14,40,1],[.81,13,19,37,.99]],
 [[0,20,-33,37,1.05],[.26,8,24,49,1.13],[.46,10,-42,44,.97],[.72,52,39,37,1.09,1],[.89,14,6,39,1]],
 [[0,17,-19,44,.98],[.23,78,14,35,.92],[.58,10,-38,48,1.03],[.75,61,29,42,1.15,1],[.9,16,8,35,1]],
 [[0,14,28,40,1.04],[.29,48,-26,34,1.03],[.52,8,14,48,1.13,1],[.81,24,-31,38,1.03]],
 [[0,24,11,37,.98],[.22,5,39,50,1.12],[.43,48,-21,34,.97,1],[.7,11,24,44,1.08],[.87,30,-12,40,1]],
 [[0,13,31,41,1.1],[.29,57,-16,32,.95],[.54,10,-25,52,1.03],[.76,38,35,42,1.08,1],[.89,15,0,40,1]],
 [[0,12,-40,48,.98],[.29,9,12,43,1.12,1],[.48,48,29,37,.98],[.7,13,-32,48,1.09],[.87,25,12,40,1]],
 [[0,24,27,39,1.02],[.25,5,-34,54,1.08],[.46,62,20,38,1,1],[.66,12,-17,44,1.1],[.86,30,23,36,.99]],
 [[0,15,18,36,.95],[.166,5,-20,47,.97],[.352,76,42,38,.96],
  [.575,-9,10,49,.98],[.69,11,-8,34,.93],[.835,54,-17,42,.98]]
];
function frameFight(view,duel,mode,dt){
 const c=view.camera,aspect=c.aspect,[a,b]=duel.bots,q=duel.combo,fin=!!q?.finish,s=max(a.size,b.size);
 const dx=b.x-a.x,dz=b.z-a.z,sep=hypot(dx,dz),profile=atan2(-dz,dx),narrow=clamp((1.16-aspect)/.67);
 const end=duel.winner!==null,win=end?duel.bots[duel.winner]:null;
 if(!end)view.lastBrick=fin&&q.id===10;
 const ultimate=view.lastBrick;
 const follow=end?ultimate?smooth(view.koTime/(.62+.5*narrow)):smooth((view.koTime-.53)/.93):0;
 const aMid=a.y+2.34*a.size,bMid=b.y+2.34*b.size,centerY=(aMid+bMid)*.5;
 const hasTouch=!document.getElementById('touch').hidden&&document.getElementById('touch').childElementCount>0;
 const tall=aspect<1,duo=hasTouch&&duel.local;
 const u=q?.knockdown?q.u:q?clamp(q.t/q.duration):0;
 if(q&&q!==view.lastCombo){
   view.enterYaw=view.bearing;view.comboSide=cos(profile-view.bearing)<0?PI:0;
   view.oldYaw=view.bearing;view.cut=-1;
 }
 if(!q&&view.lastCombo&&!end&&mode===2)view.bearing=view.oldYaw;
 let pitch=.37,desiredYaw=view.bearing,fill=1,fov=38,detail=0,snap=!view.focus;
 const sideOn=mode===0&&!fin&&!end;
 if(!fin)view.roll=(view.roll||0)*exp(-dt*7)+(mode===11&&!end?.13*sin(view.t*.7)*(1-exp(-dt*7)):0);
 const smallBias=clamp((a.size-b.size)*2.3,-1,1);
 if(fin){
   const edit=cuts[q.id]??window.finalShots[q.id-11];let index=0;
   while(index+1<edit.length&&edit[index+1][0]<=u)index++;
   const [start,tilt,azimuth,lens,amount,close,move]=edit[index];
   const v=(u-start)/((edit[index+1]?.[0]??1)-start);
   snap=!!(snap||index!==view.cut);view.cut=index;
   const axis=q.heading??q.theta,base=axis-PI/2+(q.a.side?PI:0)+view.comboSide;
   const worldLock=tilt>52||q.id===4&&index===1;
   const track=worldLock?view.enterYaw:base;
   desiredYaw=track+rad*(azimuth+((q.id+index)%2?1:-1)*(v-.5)*21);
   pitch=(tilt+v*(index%2?6:-4))*rad;fov=lens;fill=amount+.025*v;detail=ultimate&&mode!==0?close||0:0;
   if(q.id===2){
     // Follow the inverted captive from the open side of the gauntlets.
     desiredYaw=base+Math.sign(sin(axis-base))*rad*(azimuth+6*(v-.5));
   }
   if(ultimate){
     // Keep screen direction through the edits. Hold the crane fixed
     // through the full turn so the pair spin against the arena floor.
     const side=sin(axis-base)>0?1:-1;
     if(index===2)desiredYaw=base+q.theta-axis+rad*(azimuth+8*v);
     if(index===4){
       // Drive around the stopped fists while gravity is suspended.
       desiredYaw=base+side*rad*mix(-26,24,smooth(v));
       pitch=rad*mix(17,2,smooth(v));
     }
     if(index===5){
       // Chase the fall from above, swinging low toward the victor.
       const drop=smooth((v-.04)/.85);
       desiredYaw=base+side*rad*mix(22,33,drop);
       pitch=rad*mix(tilt,8,drop);
       fov=mix(42,37,drop);
     }
   }
   view.roll=0;
   if(move){
     const e=smooth(v),side=sin(axis-base)>0?1:-1;
     if(move.o)desiredYaw+=side*rad*move.o*(e-.5);
     if(move.p!==undefined)pitch=rad*mix(tilt,move.p,e);
     view.roll=rad*(move.r||0)*(1-.35*v)*side;
   }
   if(q.id>10){
     // Never let the winner's body hide the last brick from the lens.
     const face=atan2(b.x-a.x,b.z-a.z)+(q.a.side?PI:0),rel=turn(desiredYaw-face);
     if(snap)view.shotSide=rel<0?-1:1;
     // Stand in front of the winner, off one shoulder: his hands, his grip and
     // the little bot he is holding all stay in plain sight.
     const side2=view.shotSide||1;desiredYaw=face+side2*clamp(.42+.36*abs(rel),.5,1.02);
   }
   view.landYaw=desiredYaw;view.landPitch=pitch;
 }else if(end){
   const angle=win.yaw+(ultimate?(sin(view.bearing-win.yaw)<0?-.39:.39):win.side?-.45:.45);
   desiredYaw=(view.landYaw??view.bearing)+turn(angle-(view.landYaw??view.bearing))*follow;
   pitch=mix(view.landPitch??.36,.115,follow);fov=37;fill=.97;
 }else if(sideOn&&(!q||q.knockdown)){
   // The horizontal axis is the live line between the two fighters. Keep the
   // smaller rig slightly nearer without putting either behind the other.
   const rise=q?sin(PI*clamp(u/.63))*(q.repeat?.55:1):0;
   const arc=q?q.sign*(q.a.side?-1:1)*rise:0;
   desiredYaw=profile+(.145+.065*narrow)*smallBias+.085*arc;
   pitch=rad*(12+2*narrow+abs(smallBias)*2+rise*5);
   fov=36+3*narrow+1.5*rise;
   fill=tall?.989:1;
 }else if(q?.knockdown){
   // Stay broadside at contact, arc over the fall and dip for the bounce.
   const low=legMoves[q.type].low,dir=q.sign*(q.a.side?-1:1);
   const travel=q.repeat?.58:1,rise=sin(PI*clamp((u-.018)/.61));
   const arc=dir*(q.type==='round'?.45:low?.31:.21)*rise*travel;
   const track=profile+view.comboSide+arc+.22*smallBias;
   const broad=view.enterYaw+turn(track-view.enterYaw);
   const easeOut=smooth((u-.71)/.29);
   desiredYaw=mix(broad,mode===1||mode===2||mode===7?view.oldYaw:broad,easeOut);
   pitch=.145+.36*narrow+(low?.43:.28)*rise*travel+.24*easeOut;
   fov=39+3*rise;fill=.985;
 }else if(q){
   desiredYaw=profile+view.comboSide+(sideOn?.14:.30)*cos(PI*u);fill=1.05;
   pitch=sideOn?rad*(13+6*sin(u*PI)):.2+.12*sin(u*PI);fov=41;
 }else if(mode===6){
   // Bring the smaller opponent a little closer to the lens.
   desiredYaw=profile+mix(.1+.64*smallBias,mix(.99+.09*smallBias,-.96,smooth(-smallBias/.72)),narrow);
   pitch=.385+.31*narrow;fov=38+4*abs(smallBias);
 }else if(mode===7){
   // Ride behind player one and swing the whole way round with the fight.
   // Always take the nearer shoulder, and open up as the sizes split.
   const behind=atan2(a.x-b.x,a.z-b.z),off=duel.local?1.36:mix(1.24,.86,narrow)+clamp((a.size-b.size)*.95,0,.52)*(1-.35*narrow);
   const l=turn(behind-off-view.bearing),r=turn(behind+off-view.bearing);
   desiredYaw=view.bearing+(abs(l)<abs(r)?l:r);
   pitch=.27+.16*narrow;fov=42;fill=1.1;
 }else if(mode===8){
   // Boots-level hero shot that looms up at both bots.
   desiredYaw=profile+.62*sin(view.t*.33)-.3;pitch=.02+.3*narrow;fov=54;fill=1.08;
 }else if(mode===9){
   // Rides just over player one's gauntlet.
   desiredYaw=atan2(a.x-b.x,a.z-b.z)+.3+.1*narrow;pitch=.2+.14*narrow;fov=60;fill=1.1;
 }else if(mode===10){
   desiredYaw=view.bearing+.5*dt*9;pitch=.72+.3*sin(view.t*.5);fov=44;fill=1.02;
 }else if(mode===11){
   desiredYaw=profile-.5+.5*sin(view.t*.4);pitch=.2+.3*narrow;fov=50;fill=1.04;
 }else if(mode===1){pitch=1;fill=1.16;fov=38}
 else if(mode===2){pitch=view.pitch;fov=39}
 else if(mode===3){desiredYaw=profile-.22+.38*smallBias-.6*narrow;pitch=.124+.41*narrow;fov=35;fill=1.045}
 else if(mode===4){desiredYaw=profile-1.01;pitch=.515+.19*narrow;fov=46;fill=1.01}
 else if(mode===5){desiredYaw=profile+.5+.3*sin(view.t*.62);pitch=1.19;fov=33;fill=.98}
 // Limit lag with respect to the fighter axis, including a tight strafe by
 // two small bots, and keep the camera on its side of a pass-through.
 const trackSide=sideOn;
 if(trackSide&&!snap&&cos(desiredYaw-view.bearing)<0)desiredYaw+=PI;
 const rate=trackSide?6.4:q?10:mode===4?3.1:mode===7||mode===9?3.9:2.75;
 view.bearing+=snap?turn(desiredYaw-view.bearing):clamp(turn(desiredYaw-view.bearing)*(1-exp(-dt*(trackSide?17:q?21:9))),-rate*dt,rate*dt);
 if(trackSide){
   const lag=turn(desiredYaw-view.bearing);
   view.bearing+=lag-clamp(lag,-.245,.245)
 }
 const yaw=view.bearing,along=abs(dx*sin(yaw)+dz*cos(yaw))/max(.01,sep);
 // Avoid looking straight through either rig when the bots pass each other.
 if(!end&&!fin&&!trackSide)pitch=max(pitch,(mode===4?.83:1.1)*along**5+.12);
 if(!end&&!fin&&mode===6&&abs(smallBias)>.44&&narrow<.4)pitch=max(pitch,.47);
 // Never inherit a high manual angle when returning to the fight camera.
 if(trackSide){pitch=min(pitch,rad*18);view.elevation=min(view.elevation||pitch,rad*18)}
 view.elevation=snap||!view.elevation?pitch:mix(view.elevation,pitch,1-exp(-dt*(fin?17:10)));
 pitch=view.elevation;c.fov=fov;
 lateral.set(cos(yaw),0,-sin(yaw));out.set(sin(yaw)*cos(pitch),sin(pitch),cos(yaw)*cos(pitch));
 up.crossVectors(out,lateral);
 center.set((a.x+b.x)*.5,centerY,(a.z+b.z)*.5);
 if(end)center.lerp(pt.set(win.x,win.y+2.25*win.size,win.z),follow);
 let shift=tall?(duo?-.282:-.124):hasTouch?-.028:.046;
 if(trackSide&&hasTouch&&!tall)shift=.077;
 if(fin||end)shift=tall?-.024:.068;
 const marginY=(fin?.811:tall?(duo?.49:.67):hasTouch?(trackSide?.638:.689):.752)/fill;
 // The player's thumbs occupy both lower corners in landscape.
 const safeWidth=hasTouch&&!duo?clamp((.95-.76/aspect)/1.08,.54,.81):.832;
 const marginX=(trackSide?(tall?.931:hasTouch?safeWidth:.912):tall?.919:hasTouch&&!fin?.818:.916)/fill;
 const slope=tan(fov*rad*.5),fx=marginX*slope*aspect,fy=marginY*slope;
 let left=-1e3,right=-1e3,top=-1e3,bottom=-1e3;
 // A sphere per visible armor piece gives a tight lens fit even when the chassis
 // is almost stripped. Solve four perspective frustum inequalities directly.
 const nx=Math.sqrt(1+fx*fx),ny=Math.sqrt(1+fy*fy);
 function extend(r){
   const h=pt.dot(lateral),v=pt.dot(up),d=pt.dot(out);
   right=max(right,h+d*fx+r*nx);left=max(left,-h+d*fx+r*nx);
   top=max(top,v+d*fy+r*ny);bottom=max(bottom,-v+d*fy+r*ny)
 }
 for(const p of duel.bots){
   if(end&&p!==win){
     if(follow<1){pt.set(p.x,p.y+p.size,p.z).sub(center).multiplyScalar(1-follow);extend((1.77*p.size+2.1*narrow)*(1-follow))}
     continue
   }
   if(view.flow&&!p.hp){
     if(Duel.isBoss(p.id)&&p.side===1){
       const anticip=smooth((view.flow.lastTime-1.02)/.43);
       pt.set(p.x,p.y+2.3*p.size*anticip+.12,p.z).sub(center);
       extend(mix(.16,2.18*p.size,anticip));
     }else{pt.set(p.x,p.y+.12,p.z).sub(center);extend(.16)}
     continue
   }
   const model=view.bots[p.side];
   for(const piece of model.pieces){
     if(piece.mesh&&!piece.mesh.visible)continue;
     pt.copy(piece.center).applyMatrix4(piece.parent.matrixWorld).sub(center);
     extend(min(.87,piece.geom.boundingSphere.radius)*p.size);
   }
 }
 const sizeX=(left+right)*.5/fx,sizeY=(top+bottom)*.5/fy;
 let distance=max(sizeX,sizeY,4.6*s);
 aim.copy(center).addScaledVector(lateral,(right-left)*.5).addScaledVector(up,(top-bottom)*.5);
 if(detail&&fin){
   const v=q.b;
   aim.lerp(pt.set(v.x,v.y+2.25*v.size,v.z),.48);
   distance*=q.id===0?.92:tall?.85:.79;
 }
 if(!view.focus)view.focus=new V();
 if(snap)view.focus.copy(aim);else view.focus.lerp(aim,1-exp(-dt*(fin?(ultimate?48:23):17)));
 const offset=pt.subVectors(aim,view.focus);
 if(!detail)distance=max(distance,sizeX+abs(offset.dot(lateral))/fx,sizeY+abs(offset.dot(up))/fy)+offset.dot(out);
 // Rapid expansion keeps a launched bot on screen. Zoom in smoothly after recoil.
 view.distance=snap||!view.distance?distance:max(distance*.973,mix(view.distance,distance,1-exp(-dt*(fin?19:10))));

 c.position.copy(view.focus).addScaledVector(out,view.distance);

 // When the deck heaves near a low lens, raise the eye above the crest.
 c.position.y=max(c.position.y,duel.terrain.height(c.position.x,c.position.z)+.58*s);
 if(pitch<.49){
   for(let k=1;k<6;k++){
     const f=k/6;
     const ground=duel.terrain.height(mix(view.focus.x,c.position.x,f),mix(view.focus.z,c.position.z,f));
     c.position.y=max(c.position.y,(ground+.18*s-(1-f)*view.focus.y)/f);
   }
 }
 // A clear view of the midpoint can still put a raised piston between
 // the camera and a small fighter. Check each boot line independently.
 let needed=0;
 if((ultimate||!fin&&!end&&(!q||q.knockdown))&&pitch<.83){
   for(const actor of duel.bots){
     if(ultimate&&!actor.hp)continue;
     const travel=hypot(c.position.x-actor.x,c.position.z-actor.z);
     const feet=actor.y+.09*actor.size,near=min(.25,.84*actor.size/max(.001,travel));
     for(let k=1;k<19;k++){
       const f=k/19,point=near+f*(1-near);if(travel*point<1.42*actor.size)continue;
       const deck=duel.terrain.height(mix(actor.x,c.position.x,point),mix(actor.z,c.position.z,point));
       needed=max(needed,(deck+.09*actor.size-feet)/f+feet-c.position.y);
     }
   }
 }
 view.clearance=snap||end||q&&!q.knockdown?0:(view.clearance||0)*exp(-dt*6.4);
 view.clearance=max(view.clearance,min(needed,view.distance*.75));
 c.position.y+=view.clearance;
 if(trackSide){
   // Follow the action from the side. Only lift a little for a raised
   // platform. The foreground cutaway keeps tall pistons clear of kicks.
   const span=hypot(c.position.x-view.focus.x,c.position.z-view.focus.z);
   const extra=clamp(c.position.y-view.focus.y-span*tan(pitch),0,span*(tan(rad*20)-tan(pitch)));
   const raw=span>0?extra/span:0;
   view.lowLift=mix(snap?raw:(view.lowLift||0),raw,1-exp(-dt*7));
   c.position.y=view.focus.y+span*min(tan(rad*20),tan(pitch)+view.lowLift)
 }else view.lowLift=0;
 c.lookAt(view.focus);
 // Increase projected fighter size by 10%. Guard the edges when a kick
 // extends or someone flies high, without continually chasing every stud.
 c.zoom=1.10;
 if(!detail){
   c.updateMatrixWorld(true);
   const inv=c.matrixWorldInverse.elements;
   let fit=1.10;
   for(const p of duel.bots){
     if(!p.hp)continue;
     for(const piece of view.bots[p.side].pieces){
       if(piece.mesh&&!piece.mesh.visible)continue;
       pt.copy(piece.center).applyMatrix4(piece.parent.matrixWorld);
       // The gauntlets flare and boots swing toward the eye during
       // the finishing attacks. Include the animated joint scales for that close pass.
       const r=ultimate||fin?piece.geom.boundingSphere.radius*piece.parent.matrixWorld.getMaxScaleOnAxis():
         min(.48,piece.geom.boundingSphere.radius*.66)*p.size;
       const x=inv[0]*pt.x+inv[4]*pt.y+inv[8]*pt.z+inv[12];
       const y=inv[1]*pt.x+inv[5]*pt.y+inv[9]*pt.z+inv[13];
       const z=-(inv[2]*pt.x+inv[6]*pt.y+inv[10]*pt.z+inv[14]);
       fit=min(fit,.942*z*slope*aspect/(abs(x)+r),(.96+(y>0?shift:-shift))*z*slope/(abs(y)+r))
     }
   }
   c.zoom=clamp(fit,fin?.78:ultimate?.92:1,1.10)
 }
 view.lastCombo=q;
 return shift
}
// A render-only cutaway. Only a ridge between the lens and either
// fighter is lowered, never the physics surface supporting the bots.
function foregroundDeck(view,duel,mode){
 const terrain=duel.terrain;
 if((mode!==0&&mode!==7)||view.flow||duel.winner!==null||duel.combo?.finish)return terrain;
 const eye=view.camera.position;
 const rays=view.bootLines??=[{},{}];
 let mask=0;
 for(const b of duel.bots){
   const r=rays[b.side],dx=eye.x-b.x,dz=eye.z-b.z,len=max(.01,hypot(dx,dz));
   r.size=b.size;r.x=b.x;r.z=b.z;r.y=b.y+.052*b.size;
   r.ux=dx/len;r.uz=dz/len;r.d=len;r.slope=(eye.y-r.y)/len;
   r.width=1.25*b.size+.29;
   for(let i=1;i<=20;i++){
     const d=len*i/20;
     if(terrain.height(r.x+r.ux*d,r.z+r.uz*d)>r.y+r.slope*d-.045){
       mask|=1<<b.side;break
     }
   }
 }
 if(!mask)return terrain;
 const deck=view.cutaway??={
   get waves(){return this.live.waves},get lastHit(){return this.live.lastHit},
   height(x,z){
     let h=this.live.height(x,z);
     for(let i=0;i<2;i++){
       if(!(this.mask&(1<<i)))continue;
       const r=rays[i],dx=x-r.x,dz=z-r.z,d=dx*r.ux+dz*r.uz;
       if(d<.015||d>r.d+.75)continue;
       const gap=abs(dx*r.uz-dz*r.ux)-r.width*(1-.6*d/r.d);
       if(gap>2.3)continue;
       const cap=r.y+r.slope*d-.14*smooth(d/.68);
       if(h>cap){
         const other=rays[1-i],ax=x-other.x,az=z-other.z;
         const protect=smooth(((ax*ax+az*az)/(other.size*other.size)-.78)/1.26);
         h=mix(h,max(.01,cap),smooth(d/(.53+.19*r.size))*(1-smooth(gap/2.3))*protect)
       }
     }
     return h
   }
 };
 deck.live=terrain;deck.mask=mask;
 return deck
}
Object.assign(window,{frameFight,foregroundDeck,cameraNames:names});
})(THREE);
