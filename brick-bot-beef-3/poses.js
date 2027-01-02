/* Brick Bot Beef 2. All joint solves are in the space of the limb's parent.
   Local +Z is the firing line. No camera-facing or screen-side assumptions. */
(function (T) {
  'use strict';
  const {PI,sin,cos,hypot,sqrt,acos,min,max,abs}=Math;
  const clamp=(x,a=0,b=1)=>max(a,min(b,x));
  function ease(x){x=clamp(x);return x*x*(3-2*x)}
  const mix=(a,b,u)=>a+(b-a)*u;
  const v=()=>new T.Vector3(), q=()=>new T.Quaternion();
  const dir=v(),pole=v(),across=v(),up=v(),front=v(),target=v(),aim=v();
  const bodyInv=q(),ankleInv=q(),basis=new T.Matrix4();
  const vertical=v().set(0,1,0),deckNormal=v(),surface=q();

  // Two rigid links with an explicit elbow or knee pole. Solve the full hinge
  // orientation so sidestepping doesn't roll a boot or twist a gauntlet.
  function joint(limb,delta,sign,arm,splay,poleY=0,poleSide=0){
    const a=arm?.93:.8, b=arm?.96:.8;
    const d=clamp(delta.length(),.39,a+b-.0005);
    dir.copy(delta).normalize();
    if(arm)pole.set(sign*splay,-1,-.18);
    else pole.set(sign*(.18+poleSide),poleY,1-.63*poleY);
    pole.addScaledVector(dir,-pole.dot(dir));
    if(pole.lengthSq()<.0001)pole.set(0,0,1).addScaledVector(dir,-dir.z);
    pole.normalize();
    across.crossVectors(dir,pole).multiplyScalar(arm?1:-1);
    const along=(d*d+a*a-b*b)/(2*d*a);
    up.copy(dir).multiplyScalar(-along).addScaledVector(pole,-sqrt(max(0,1-along*along)));
    front.crossVectors(across,up);
    limb.upper.quaternion.setFromRotationMatrix(basis.makeBasis(across,up,front));
    limb.lower.rotation.set((arm?-1:1)*acos(clamp((d*d-a*a-b*b)/(2*a*b),-1,1)),0,0);
  }

  // Keep impacts, lens targets and the rotating chassis on the same pivot.
  window.botPivotY=b=>b.y+b.size*(2.46-1.36*(b.fall?.prone||0)-1.3*(b.sink||0))+(b.fall?.correction||0);
  function seatFall(m,b,u,gx,gz){
    // At impact find the bottom of the remaining shell in the direction
    // of gravity. A stripped bot has a different depth from an intact one.
    const blend=ease((u-.455)/.15)*(1-ease((u-.92)/.08));
    if(!blend)return;
    let bottom=Infinity;
    m.root.traverseVisible(o=>{
      if(!o.isMesh)return;
      const g=o.geometry,e=o.matrixWorld.elements;
      if(!g.boundingBox)g.computeBoundingBox();
      const {min:p,max:q}=g.boundingBox;
      const dx=e[1]-gx*e[0]-gz*e[2],dy=e[5]-gx*e[4]-gz*e[6],dz=e[9]-gx*e[8]-gz*e[10];
      const plane=gx*(e[12]-b.x)+gz*(e[14]-b.z);
      const low=e[13]-plane+dx*(dx<0?q.x:p.x)+dy*(dy<0?q.y:p.y)+dz*(dz<0?q.z:p.z);
      bottom=min(bottom,low);
    });
    if(!Number.isFinite(bottom))return;
    const dy=blend*clamp(b.y-bottom,-.81*b.size,1.08*b.size);
    b.fall.correction=dy;
    m.root.position.y+=dy;
    m.root.updateMatrixWorld(true);
  }

  window.poseBot=function(m,b,rival,t,menu=false){
    const {root,body,head,material}=m;
    const side=b.side?-1:1, s=b.size||1, id=b.id|0, yaw=b.yaw||0;
    const phase=(b.held&&b.tumble!==undefined?b.tumble:(b.move?.cine?.clock??t)*(3.6+.19*id))+(b.side?2.76:0),breath=sin(phase),light=ease((.86-s)/.49);
    const move=menu?null:b.move, kind=move?.type;
    const cine=move?.cine,fall=menu?null:b.fall;
    const crane=cine?.crane;
    const vault=cine?.tuck||0,windup=cine?.windup||0,dive=cine?.dive||0;
    const frontKick=kind==='kick',wheel=kind==='round',scythe=kind==='sweep',hook=kind==='trip';
    const kicking=frontKick||wheel||scythe||hook;
    const fu=fall?.u||0,flat=fall?.prone||0;
    const flail=fall?ease(fu/.16)*(1-ease((fu-.44)/.18)):0;
    const impact=fall?ease((fu-.53)/.10)*(1-ease((fu-.63)/.075)):0;
    const rebound=fall?sin(PI*clamp((fu-.63)/.16)):0;
    const rise=fall?sin(PI*clamp((fu-.81)/.19)):0;
    const fallen=fall?ease(fu/.09)*(1-ease((fu-.82)/.18)):0;
    const jab=kind==='jab'||cine?.kind==='jab', finish=kind==='finish', burst=kind==='burst', grab=kind==='grab';
    const vortex=burst&&[2,9,14].includes(id), slam=!!move?.slam||burst&&[3,4,10,12,15].includes(id);
    const upper=cine?cine.upper:finish||move?.upper||burst&&id===1, both=cine?cine.both:grab||!!move?.slam||burst&&id!==1;
    const fire=b.arm===1?1:-1;
    const w=move?clamp(move.t/max(.001,move.wind)):0;
    const r=move?clamp((move.t-move.wind)/max(.001,move.total-move.wind)):0;
    // Chamber, drive, follow-through and return are separate phases.
    // The game can hold the extended leg without advancing a wall clock.
    const set=kicking?ease(w/.43)*(1-ease((r-.43)/.57)):0;
    const thrust=kicking?ease((w-.4)/.6)*(1-ease((r-.115)/.57)):0;
    const swing=kicking?sin(PI*clamp(r/.48)):0;
    const coil=set*(1-thrust),follow=swing*thrust;
    const stance=kicking?ease(w/.58)*(1-ease((r-.23)/.70)):0;
    // Hips lead the shoulder, then the hand snaps to the contact frame.
    const load=kicking?0:cine?cine.load:ease(w/(jab?.26:.39))*(1-ease((w-.42)/.44));
    const drive=kicking?0:cine?cine.strike:ease((w-(jab?.09:.34))/(jab?.91:.66))*(1-ease((r-.10)/.81));
    const strike=kicking?0:cine?cine.strike:ease((w-(jab?.18:.51))/(jab?.82:.49))*(1-ease((r-.08)/.72));
    const chase=kicking?0:cine?cine.follow:sin(PI*clamp(r/.51)),settle=cine||kicking?0:sin(PI*clamp((r-.42)/.58));
    const roll=(b.roll||0)+(b.settle||0),loose=!!(b.held||abs(roll)>.015);
    const flash=clamp(b.flash||0), shimmer=clamp(b.shimmer||0);
    const hurt=menu||loose?0:clamp((b.stun||0)*5.2+flash*.41);
    const guard=b.blocking&&!move&&!menu?1:0, dash=menu?0:clamp((b.dash||0)*1.55);
    const deck=menu?null:b.terrain, ground=menu?0:b.ground||0;
    const airborne=menu?0:loose&&!fall?1:ease(((b.y||0)-ground)/.85);
    const pace=menu||loose?0:cine?cine.travel*(1-airborne):clamp(b.pace||0)*(1-.55*drive)*(1-.65*hurt)*(1-set);
    const stride=cine?cine.phase*PI*12:b.walk||0, wave=sin(stride), cycle=cos(stride);
    const vx=b.vx||0,vz=b.vz||0,speed=max(.001,hypot(vx,vz));
    const lateral=(vx*cos(yaw)-vz*sin(yaw))/speed;
    const forward=cine?1:(vz*cos(yaw)+vx*sin(yaw))/speed;
    const gap=hypot(rival.x-b.x,rival.z-b.z), goalY=((rival.y||0)+3.04*rival.size-b.y)/s;
    const low=ease((2.8-goalY)/1.8);
    // Draw the guard up to reveal contact, keeping the receiving fighter's
    // shoulder plates and gauntlets out of the path of the shin.
    const incoming=rival.move;
    const raised=fall?.type==='kick'||fall?.type==='round';
    const guardLift=fall?(raised?1:.43)*(1-ease(fu/.18)):
        !menu&&!guard&&!move&&incoming&&(incoming.type==='kick'||incoming.type==='round')
        ?ease((incoming.t/incoming.wind-.39)/.58)*(1-ease((incoming.t-incoming.wind)/.09))
          *ease((4.12*rival.size+1.50*s-gap)/(1.2*s)):0;
    const sway=sin(phase*1.51)*(.055+.02*light)*(1-drive)*(1-hurt);
    // Vex turns through the back of the ring and arrives on the firing line
    // at impact. The other three specials wind up in their own silhouettes.
    const spin=vortex?fire*PI*2*ease(w):0;
    root.rotation.set(roll+(cine?.flip||0),yaw+spin,b.held?b.bank||0:0,'YXZ');
    // Bank the landed chassis into the local deck tangent on uneven stages.
    // Sample the footprint at shoulder width so small waves do not flip it.
    let slopeU=0,slopeV=0;
    if(deck&&fall&&flat>0){
      const h=1.67*s,lock=flat*ease((fu-.405)/.192);
      slopeU=clamp((deck.height(b.x+h,b.z)-deck.height(b.x-h,b.z))/(2*h),-.53,.53)*lock;
      slopeV=clamp((deck.height(b.x,b.z+h)-deck.height(b.x,b.z-h))/(2*h),-.53,.53)*lock;
      deckNormal.set(-slopeU,1,-slopeV).normalize();
      root.quaternion.premultiply(surface.setFromUnitVectors(vertical,deckNormal));
    }
    root.scale.setScalar(s);
    target.set(0,2.46*s,0).applyQuaternion(root.quaternion);
    if(fall)fall.correction=0;
    root.position.set(b.x-target.x,window.botPivotY(b)-target.y,b.z-target.z);
    const shift=(jab?.20:.32)*drive-(jab?.085:.18)*load+.054*chase-.066*settle-.18*hurt;
    const duck=(b.duck&&!move&&!menu?.57:0)+load*(upper?.32:jab?.065:.19)+.17*guard+.24*dash+.13*hurt
              +drive*(.25*low+(slam?.22:upper?-.04:.04))+.12*settle;
    // Twist the pelvis independently of the ribcage. Moving the socket
    // forward allows a high kick without stretching the leg to the target.
    const pivot=(wheel?1.03:scythe?1.13:hook?.55:.60)*thrust
               +(scythe||wheel?.25:.07)*follow-.16*coil;
    const compress=scythe?.71*set:hook?.37*set:wheel?.20*coil-.014*thrust:.18*coil+.04*thrust;
    let hipY=1.822-.092*light+.032*breath+.065*pace*abs(wave)-duck-compress
              -.29*rise-.07*impact;
    const hipX=.094*wave*pace+.09*dash*lateral-fire*(.29*coil+.21*thrust);
    let hipZ=.53*shift+.06*(pace+dash)*forward+(wheel?.41:scythe?.37:.38)*thrust-.11*coil;
    const idleTurn=-side*(menu?.25:.28);
    let turn=mix(idleTurn,both?0:-fire*(jab?.53:.71),drive)
       +fire*(jab?.13:both?.08:.36)*load+.105*pace*wave*(1-drive)-.23*side*hurt;
    if(cine&&cine.sweep)turn+=fire*(.43*load-.19*drive);
    if(kicking)turn=mix(turn,fire*(wheel?.44:scythe?.51:hook?-.18:.14),set)+fire*.19*coil;
    if(loose)turn=mix(turn,.18*sin(phase*2)*(1-flat),fall?fallen:1);
    let lean=.074+.022*breath+.106*guard+.115*pace*forward+.29*dash*forward
              +drive*(cine?cine.lean:upper?-.12:slam?.38:.18)+.23*drive*low
              +(upper?.19:slam?-.25:.025)*load-.39*hurt+.046*settle;
    lean+=(scythe?.35:hook?.24:wheel?-.45:-.36)*thrust+.13*coil+.22*rise;
    lean+=.42*vault-.29*windup+.37*dive-.245*guardLift;
    if(fall)lean=mix(lean,(b.roll>0?.06:-.045)+.13*rebound-.08*impact,flat);
    body.position.set(hipX,hipY+.049,shift+.064*(pace+dash)*forward+.85*hipZ*set-.14*guardLift);
    body.rotation.set(lean,turn,sway*side-(.14*pace+.33*dash)*lateral
                 +.125*side*hurt+.093*fire*load-.064*fire*chase
                 +fire*(wheel?.48:scythe?.38:hook?.11:.075)*thrust
                 +side*(.22*flail-.18*rise),'YXZ');
    if(crane){
      const {grip,pelvis,z}=crane;
      hipY=mix(hipY,pelvis-.049,grip);hipZ=mix(hipZ,z*.52,grip);
      lean=mix(lean,crane.lean,grip);turn=mix(turn,crane.turn,grip);
      body.position.set(hipX*(1-grip),hipY+.049,mix(body.position.z,z,grip));
      body.rotation.set(lean,turn,body.rotation.z*(1-grip),'YXZ');
    }
    head.scale.setScalar((id===0?.83:id===1?.80:.89)*(1+.275*light));
    head.position.z=.142+.087*light;
    head.rotation.set(-.035-.77*lean+.032*breath-.23*hurt+(menu?-.058:clamp((3-goalY)*.14,-.34,.34)),
              -.81*turn+.029*sin(phase*.73)-.19*side*hurt,
              -.56*body.rotation.z+.04*side*light*sin(phase*.8),'YXZ');
    if(fall)head.rotation.x+=.28*flail-.22*impact+.19*rise;
    bodyInv.copy(body.quaternion).invert();

    for(let i=0;i<2;i++){
      const sign=i?1:-1,lead=sign===side,leg=m.legs[i],arm=m.arms[i];
      // Both feet trace the actual travel vector, including reverse and orbit.
      // Keep their soles level and on the deck through torso turns and crouches.
      const step=sign*wave*pace, lift=max(0,sign*cycle)*pace;
      let ankleX=sign*(.905+.092*guard+.12*load)+step*lateral*.43;
      let ankleY=.401+.33*lift+airborne*(lead?.43:.22);
      let ankleZ=(lead?.38:-.36)*(1-.66*pace)+step*forward*.61
                  +(lead?.23:-.088)*drive+.20*airborne*(lead?1:-1);
      const firing=kicking&&sign===fire;
      let footPitch=0,footSpin=0,footBank=0;
      if(vault||windup||dive){
        ankleY+=(lead?.77:.53)*vault+(lead?.33:.07)*windup+.36*dive;
        ankleZ+=.23*vault+(lead?.11:-.45)*windup-.65*dive;
        footPitch=.53*vault+.46*dive;
      }
      if(firing){
        // The toe reaches the front of the opponent's shell, not its origin.
        // With a low hook the heel travels past the ankle and pulls back.
        const high=frontKick||wheel;
        const targetY=clamp((rival.y-b.y+rival.size*(wheel?3.12:frontKick?2.35:scythe?.52:.66))/s,
                            high?1.13:.53,wheel?3.11:frontKick?2.74:1.15);
        const depth=clamp((gap-rival.size*(high?.89:.73))/s-(hook?.23:wheel?.45:.68),1.28,2.63);
        const chamberX=wheel?1.89:scythe?1.92:hook?1.25:.57;
        const chamberZ=wheel?.33:scythe?-.03:hook?1.06:.53;
        const chamberY=wheel?1.57:scythe?.53:hook?.72:1.31;
        const lateralArc=(wheel||scythe)?1.48*sin(PI*thrust)*(.5-r)*set:0;
        const endX=wheel?.22-1.24*swing:scythe?.31-1.52*swing:hook?.84-.75*swing:.22;
        ankleX=mix(ankleX,sign*chamberX,set);
        ankleY=mix(ankleY,chamberY,set);
        ankleZ=mix(ankleZ,chamberZ,set);
        ankleX=mix(ankleX,sign*endX,thrust)+sign*lateralArc;
        ankleY=mix(ankleY,targetY+(wheel?.08:scythe?.052:hook?.14:-.10)*swing,thrust);
        ankleZ=mix(ankleZ,depth-(hook?.77:scythe?.32:wheel?.19:.03)*swing,thrust);
        footPitch=(wheel?-.21:frontKick?-.43:hook?.12:0)*thrust+.14*coil;
        footSpin=sign*((wheel?-.43:scythe?-.54:hook?-1.08:-.07)*thrust-.52*follow+.35*coil);
        footBank=sign*(wheel?-.84:scythe?-.13:hook?.11:.025)*thrust;
      }else if(kicking){
        footSpin=sign*(wheel?.89:scythe?.96:hook?.38:.29)*stance;
      }
      if(fall){
        const high=(sign===fire),tripFall=fall.type==='trip'||fall.type==='sweep';
        const curl=(high?.43:.16)*(tripFall?1.25:.86)*flail;
        ankleX+=sign*(.34*flail+.26*flat+.091*impact);
        ankleY+=curl+.27*rebound+.32*rise;
        ankleZ=mix(ankleZ,(high?.76:-.61)*(tripFall?1.18:.94),flail);
        ankleZ=mix(ankleZ,(b.roll>0?-.28:.1)+sign*.07,flat);
        ankleZ+=(high?.36:-.27)*rise;
        footPitch=(high?.49:-.31)*flail-.15*impact;
        footSpin=sign*(.28*flail+.56*flat-.17*rise);
        footBank=sign*.14*rebound;
      }
      // Solve boot contact at the individual ankle, after yaw. Fade to
      // tucked jumping legs and keep flat ground out of the menu preview.
      let slopeX=0,slopeZ=0;
      if(deck&&airborne<1){
        const co=cos(yaw),si=sin(yaw);
        const ax=b.x+s*(co*ankleX+si*ankleZ),az=b.z+s*(co*ankleZ-si*ankleX);
        const flat=(1-airborne)*(1-lift*.82)*(1-fallen);
        const dy=clamp((deck.height(ax,az)-ground)/s,-.29,.51);
        ankleY+=dy*flat*(firing?1-set:1);
        if(firing&&set)ankleY=max(ankleY,.40+dy*flat);
        const span=.43*s;
        const gx=(deck.height(ax+co*span,az-si*span)-deck.height(ax-co*span,az+si*span))/(2*span);
        const gz=(deck.height(ax+si*span,az+co*span)-deck.height(ax-si*span,az-co*span))/(2*span);
        slopeX=-clamp(Math.atan(gz),-.34,.34)*flat*(firing?1-set:1);
        slopeZ= clamp(Math.atan(gx),-.31,.31)*flat*(firing?1-set:1);
      }
      leg.upper.position.set(hipX+sign*.642*cos(pivot),hipY,hipZ+sign*fire*.642*sin(pivot));
      target.set(ankleX,ankleY,ankleZ).sub(leg.upper.position);
      // A short telescoping shin absorbs the last bit of reach on a running step.
      const extensionLimit=firing?1.15:kicking||fall?1.22:Infinity;
      const length=clamp(target.length()/1.599,1,extensionLimit);
      leg.upper.scale.setScalar(length);
      if(length>1)target.divideScalar(length);
      joint(leg,target,sign,false,0,firing?set*(wheel?1.47:1):0,firing&&(wheel||scythe)?set*.67:0);
      leg.foot.scale.setScalar(1/leg.upper.scale.x);
      ankleInv.copy(leg.upper.quaternion).multiply(leg.lower.quaternion).invert();
      leg.foot.rotation.set(slopeX+footPitch,sign*(.15+.12*load)+.16*lateral*pace+footSpin,slopeZ+footBank,'ZXY');
      leg.foot.quaternion.premultiply(ankleInv);

      const active=move&&!kicking&&(both||sign===fire);
      const extension=active?strike:0;
      const tuck=light*(1-extension);
      arm.upper.position.set(sign*(1.38-.12*tuck),1.45-.064*tuck,0);
      arm.upper.scale.setScalar(1-.15*tuck);
      // Rest position, draw-back and guard are shoulder-local. Contact is
      // solved in root space so the wrist lines up even when the torso turns.
      let x=sign*((menu?1.35:1.12)+.08*breath-.42*guard+.22*hurt+.15*dash),
          y=(lead?1.19:.91)+.068*breath+.77*guard-.28*hurt-.26*dash,
          z=(lead?1.49:1.24)+.19*guard-.16*step*forward-.65*dash-.48*hurt;
      if(menu){y+=(id===2?.22:id===3?-.21:0);z+=.09*breath}
      if(kicking){
        // Opposite guard at the visor, kicking-side shoulder and hand
        // drawn behind the hip. Never reuse the punching extension here.
        const same=sign===fire;
        x+=sign*((same?(wheel||scythe?1.25:.71):-.22)*thrust+.12*coil);
        y+=same?-.72*thrust-.13*coil:.47*set+.14*coil;
        z+=same?-(wheel||scythe?1.95:1.43)*thrust:-.38*set;
      }else if(active&&cine){
        const axe=cine.kind==='axe'||cine.kind==='press';
        x+=sign*(cine.sweep?.89:axe?-.27:.36)*load;
        y+=load*(axe?1.82:upper?-.76:cine.sweep?.35:.01);
        z-=load*(axe?.36:cine.sweep?.65:.74);
      }else if(active){
        x+=sign*(grab?.2:slam?.02:.45)*load;
        y+=load*(upper?-.88:slam?1.76:vortex?.61:jab?-.13:.11);
        z-=load*(jab?.46:grab?.24:.94);
      }else if(move){
        x-=sign*.14*(drive+load);y+=.29*(drive+load);z+=.21*drive;
      }
      if(vault||windup||dive){
        x=mix(x,sign*.85,vault);
        y=mix(y,.34,vault);
        x=mix(x,sign*.78,windup);
        y=mix(y,3.18,windup);
        z=mix(z,.50,windup);
        x+=sign*.86*dive;y+=.15*dive;z-=1.53*dive;
      }
      if(guardLift){
        x+=sign*.97*guardLift;y+=1.01*guardLift;z-=1.23*guardLift;
      }
      target.set(x,y,z).sub(arm.upper.position);
      if(extension>0){
        const extent=clamp((gap-1.02*rival.size)/s,1.61,jab?2.95:3.28);
        aim.set(sign*(both?.79:.15)+(vortex?sign*.32:0),
                clamp(goalY,1.31,4.18)+(upper?.30+1.86*chase:slam?-.66-.43*chase:.04),
                extent-(upper?.62*chase:0));
        if(cine){
          // Follow the rival's actual chest through deck changes, inverted
          // carries and orbital passes. Reach is bounded by the rigid links.
          const turnBack=rival.roll||0;
          const ledge=clamp(rival.size/s,.32,1.72);
          const center=(rival.y-b.y)/s+(2.46+.29*cos(turnBack))*ledge;
          const radius=clamp((gap-.90*rival.size)/s,.62,3.07);
          const vUp=cine.lift??(cine.kind==='hoist'?.38:upper?.15:cine.kind==='press'?-.15:0);
          aim.set(sign*(both?clamp(ledge*.76,.94,1.2):.11),
             clamp(center+vUp+chase*(upper?.81:-.34),1.03,5.23),radius);
        }
        aim.sub(body.position).applyQuaternion(bodyInv).sub(arm.upper.position);
        target.lerp(aim,extension);
      }
      if(crane){
        if(active){
          // Use the same analytic shoulder and wrist as the carried rival.
          aim.set(crane.wx,crane.wy,crane.wz).sub(body.position).applyQuaternion(bodyInv).sub(arm.upper.position);
          target.lerp(aim,crane.grip);
        }else{
          // Pull the free fist well behind the body throughout the carry.
          aim.set(sign*(1.62+.32*crane.rack),.58+.33*crane.rack,-.88-.52*crane.slam).sub(arm.upper.position);
          target.lerp(aim,crane.grip);
        }
      }
      if(vortex&&w<1){
        const sweep=sin(PI*w)**.7;
        target.lerp(aim.set(sign*1.83,.07,.27),sweep);
      }
      if(loose){
        const swing=b.tumble??phase;
        if(fall){
          const upArm=sign===fire;
          const ax=sign*(1.08+.32*flail+.32*impact-.46*rise);
          const ay=(upArm?.74:-.38)*flail+.26*flat-.66*rise+.18*rebound;
          const az=mix(.76+.17*sign*flail,b.roll>0?.15:.23,flat)+.23*rise;
          target.lerp(aim.set(ax,ay,az),fallen);
        }else target.set(sign*(1.21+.21*sin(swing*2.5)),.05+.75*sin(swing*1.9+sign),.68);
      }
      joint(arm,target,sign,true,.36+.12*guard+.13*load+.25*hurt);
      arm.fist.rotation.set(.025,-sign*.116,sign*(.14+.64*extension));
      arm.fist.scale.setScalar((menu?1:1.1)-.045*tuck+extension*(cine?.06:jab?.24:grab?.1:.34)+.05*(cine?.force||0));
    }
    material.userData.time=t;
    material.emissive.setRGB(.036*flash,.009*flash+.014*shimmer,.001*flash+.043*shimmer);
    material.userData.bodyScale=s; material.userData.wear=clamp(1-b.hp/(b.maxHP||150));
    material.userData.floorY=ground;
    for(const p of m.parts)p.mesh.visible=b.hp>=(p.battleRank??p.rank);
    root.updateMatrixWorld(true);
    if(fall)seatFall(m,b,fu,slopeU,slopeV);
    window.trackOccluders?.(m,s);
  };
})(THREE);
