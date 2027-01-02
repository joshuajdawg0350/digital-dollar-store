/* Brick Bot Beef 2 — world-space stunt tracks. The last landing is left to Duel. */
(function(host){
'use strict';
const {sin,cos,PI,abs,min,max,hypot}=Math, tau=2*PI;
const clamp=(n,l=0,h=1)=>min(h,max(l,n)),mix=(a,b,s)=>a+s*(b-a);
const smooth=n=>{n=clamp(n);return n*n*(3-2*n)};
const list=[
 ['comet','Crane Slam',4.32],['bridge','Span Snapper',3.70],
 ['hammer','Anvil Driver',3.82],['rebound','Triple Ignition',4.01],
 ['orbit','Event Horizon',4.27],['wheel','Axis Reversal',3.95],
 ['geyser','Riptide Rocket',4.02],['whip','Maelstrom',3.89],
 ['rail','Switchback',3.72],['freight','Terminal Velocity',4.25],
 ['lastbrick','Last Brick Standing',4.3]
];
// Each stunt has its own travel path and launch velocities. Columns are
// time, sound, force, fist action, lateral / forward run, turns, extra reach,
// A/B flight heights, victim pitch in turns, arc heights into this beat
// and optional playback rate at contact.
// Negative reach draws a captive against the attacker's shoulder.
const tracks=[
 [
 // Crane Slam uses these sound / time marks. Its wrist carries the
 // opponent's center of mass instead of interpolating two separate arcs.
 [.15,'hit',1.12,'clamp'],[.24,'lift',1.08,'hoist'],
 [.54,'',0,'hold'],[.72,'',0,'hold'],[.76,'fall',1,'drive'],[1,'',0,'']
 ],[
 [.15,'lift',1,'scoop', 0,0,0,-.4, 0,.34,-.08, 0,0],
 [.29,'',0,'hold', .5,-.76,.25,-1.15, .93,3.88,-.45, .31,.91],
 [.42,'bounce',1.24,'press', .57,-1.32,.5,-.66, .17,0,-.75, .34,.71],
 [.76,'hit',1.58,'elbow', -.83,-.43,.88,-.38, 2.91,3.04,-1.57, 1.08,2.17],
 [.84,'fall',.68,'', -.91,-.18,.94,.38, 2.65,2.67,-1.64, .04,.15],
 [1,'',0,'', -.96,.04,.98,1.12, 0,0,-2.23, .51,.65]
 ],[
 [.14,'lift',.86,'scoop', 0,.37,0,.06, 0,.13,.05, 0,0],
 [.44,'lift',1.26,'hoist', .52,.98,.15,.23, 2.89,4.64,.51, 1.25,1.62],
 [.73,'hit',1.56,'press', 1.18,1.12,.31,.17, 4.01,3.88,.51, 1.82,1.2],
 [.81,'fall',.72,'hold', 1.41,1.11,.33,.09, 3.49,3.19,.51, .05,.12],
 [1,'',0,'', 1.85,.84,.34,.05, 0,0,.5, .71,.61]
 ],[
 [.12,'hit',.74,'jab', -.1,.41,0,-.12, 0,.24,-.02, 0,0],
 [.30,'hit',.99,'cross', .36,1.58,-.065,0, 0,.27,.05, .19,.54],
 [.49,'lift',1.25,'rise', .09,2.38,-.033,-.14, .15,.55,-.04, .13,.39],
 [.78,'hit',1.53,'hook', -.48,3.17,.15,.08, 4.67,4.86,-1, 1.17,2.19],
 [.85,'fall',.66,'', -.29,3.26,.2,.86, 3.97,4.56,-1.12, .11,.19],
 [1,'',0,'', -.12,3.34,.23,2.18, 0,0,-1.75, .62,.66]
 ],[
 [.14,'lift',.88,'scoop', 0,.17,0,-.34, 0,.45,-.2, 0,0],
 [.32,'',0,'hold', .41,.61,.5,-.22, .12,1.58,-.29, .19,.46],
 [.47,'',0,'hold', -.28,.68,1.12,-.2, .18,1.07,-.23, .17,.29],
 [.59,'',0,'hold', .27,.97,1.73,-.13, .46,1.55,-.26, .09,.38],
 [.69,'hit',1.51,'hoist', .14,1.12,2.08,-.42, .66,2.38,-.35, .26,.33],
 [.81,'fall',.81,'', .04,1.2,2.27,.42, .24,5.19,-.71, .24,.79],
 [1,'',0,'', -.03,1.06,2.49,1.82, 0,0,-1.48, .23,.99]
 ],[
 [.14,'lift',.95,'rise', .18,.34,.02,-.07, 0,.45,-.12, 0,0],
 [.45,'hit',1.29,'hook', 1.13,1.22,.47,-.1, 2.21,2.39,-.82, .84,2.17],
 [.75,'hit',1.5,'axe', .54,.15,-.23,-.29, 3.52,3.18,.04, 1.52,1.71],
 [.83,'fall',.71,'', .09,.23,-.3,.52, 2.76,2.61,.19, .11,.14],
 [1,'',0,'', -.33,.29,-.33,1.54, 0,0,.76, .52,.37]
 ],[
 [.15,'bounce',1.15,'press', 0,.45,0,-.48, .34,0,.24, .62,.64],
 [.33,'lift',1.03,'hoist', .44,1.15,.04,-.41, .13,1.48,.04, .18,.28],
 [.72,'hit',1.54,'axe', 1.62,1.95,.18,-.31, 6.3,5.29,-1.54, 2.66,4.42],
 [.82,'fall',.76,'', 1.96,1.91,.22,.23, 5.14,4.56,-1.75, .1,.27],
 [1,'',0,'', 2.57,1.95,.24,.72, 0,0,-2.26, .58,.53]
 ],[
 [.16,'lift',.86,'scoop', 0,.04,0,-.32, .12,.61,-.14, .09,.19],
 [.37,'bounce',1.04,'press', -.81,.69,-.37,-.36, .05,0,-.24, .07,1.17],
 [.56,'bounce',1.17,'press', -.46,.02,-.79,-.31, 0,0,-.72, .16,1.41],
 [.76,'hit',1.53,'hook', .18,.42,-1.21,-.07, 1.65,1.77,-1.13, .83,1.19],
 [.85,'fall',.76,'', -.12,.61,-1.39,1.14, 1.29,2.56,-1.39, .19,.54],
 [1,'',0,'', -.48,.49,-1.51,2.33, 0,0,-1.74, .24,.75]
 ],[
 [.16,'hit',1.08,'rush', 0,.83,0,-.43, .17,.48,-.08, .2,.14],
 [.41,'bounce',.99,'press', .05,4.16,0,-.21, .21,0,-.24, .28,.36],
 [.66,'hit',1.43,'cross', .55,5.48,.5,.02, .81,1.12,-.94, .52,1.84],
 [.80,'fall',.79,'', .55,3.01,.5,.54, .58,1.68,-1.34, .2,.63],
 [1,'',0,'', .55,.62,.5,2.43, 0,0,-1.75, .47,.81]
 ],[
 [.15,'lift',.88,'rush', 0,.74,0,-.42, .16,.67,-.09, .27,.24],
 [.36,'hit',1.06,'cross', -.51,2.18,.12,.09, 1.73,2.19,-.77, .74,1.19],
 [.55,'hit',1.27,'rise', .56,3.61,-.09,.03, 2.92,3.39,-1.06, .34,.78],
 [.76,'hit',1.6,'axe', -.11,4.65,.02,-.42, 4.59,4.07,-1.68, 1.38,1.33],
 [.84,'fall',.72,'', .03,5.35,.02,.36, 3.7,3.37,-1.97, .07,.23],
 [1,'',0,'', .22,6.05,.02,1.36, 0,0,-2.51, .59,.39]
 ],[
 // Last Brick Standing. Clash, throw into the deck, wind both bodies
 // around the grip, then vault over the rival into a two-fist spike.
 [.10,'hit',1.12,'cross', .06,.39,-.015,.04, 0,.05,-.014, 0,.03],
 [.235,'lift',1.42,'rise', -.18,.82,.05,-.09, .06,.32,-.065, .02,.23],
 [.323,'',0,'', -.42,1.42,.09,.46, 1.76,2.61,-.61, .13,.61],
 [.405,'bounce',1.52,'press', -.5,1.7,.12,-.16, .3,0,-1.47, .55,.48],
 [.49,'',0,'hold', -.29,1.85,.64,-.12, .05,.5,-1.82, .03,.37],
 [.555,'lift',1.65,'hoist', -.08,1.9,1.12,-.21, .16,.76,-2.05, 0,.05],
 [.692,'',0,'', .32,2.09,1.17,.72, 8.73,8.17,-2.91, 1.88,1.94,.62],
 [.765,'hit',1.86,'axe', .49,2.36,1.18,-.09, 9.13,8.78,-3.06, .21,.26,.048],
 [.86,'fall',1,'press', .57,2.58,1.20,.16, 8.47,7.68,-3.45, .17,.22,.64],
 [1,'',0,'', .73,3.09,1.22,.57, 0,0,-4.50, 1.78,1.42,1.24]
 ]
];
// Velocity at the exact point of contact is a fraction of normal speed.
// Hermite time interpolation pays back that time between the strikes.
function rate(k){return k[13]??(k[0]===1?.37:k[1]==='fall'?.77:k[2]>1.34?.05:k[2]>.9?.12:k[2]?.28:1)}
function init(q){
 const {a,b,ax,az,bx,bz,theta}=q;
 const floor=(x,z)=>q.terrain?.height(x,z)||0;
 const heightA=(q.ay??a.y)-floor(ax,az),heightB=(q.by??b.y)-floor(bx,bz);
 const S=.56+.44*max(a.size,b.size);
 const grip=2.17*a.size+1.02*b.size;
 const A=[0,'',0,'',0,0,0,(hypot(bx-ax,bz-az)-grip)/S,heightA/S,heightB/S,0,0,0];
 A[14]=0;const keys=[A,...tracks[q.track??q.id]];
 const yawDelta=y=>Math.atan2(sin(y),cos(y));
 return q.stunt={keys,S,grip,floor,level:(floor(ax,az)+floor(bx,bz))*.5,idx:1,beat:1,active:a.arm||0,
   front:yawDelta(a.yaw-theta),rear:yawDelta(b.yaw-theta-PI),entryA:a.flash||0,entryB:b.flash||0};
}
// One continuous shoulder-to-gauntlet arc. The torso is explicit here so
// both the simulation and either draw order can use the same wrist position.
function crane(q,st,u){
 const {a,b,ax,az,bx,bz,theta}=q,{floor}=st;
 const s=a.size,ratio=b.size/s,hand=a.side?1:0,sign=hand?1:-1;
 const grip=smooth(u/.15),lift=smooth((u-.20)/.355),hang=smooth((u-.502)/.258);
 const dive=clamp((u-.76)/.24),slam=dive**2.75,rack=lift*(1-slam);
 const stride=sin(PI*grip),power=sin(PI*dive);
 const heading=q.heading=theta+sign*(.105*lift-.28*slam);
 const facing=heading+st.front*(1-grip),sy=sin(facing),cy=cos(facing);
 // The free arm counterbalances the stroke. Lean back just far enough to
 // silhouette the captured bot over the helmet, then drive the hips through.
 const turn=-sign*(.49-.23*rack+.17*slam),lean=.46-.626*rack+.18*slam;
 const z=.20-.185*rack+.21*slam,arm=1.74+.138*rack+.117*slam;
 const swing=.59+2.06*rack+.145*hang*(1-slam)-.13*slam;
 const tilt=.083+1.17*rack-1.29*slam;
 const offset=.575+.86*ratio;
 // Rotating (±1.38,1.45,0) by the torso's YXZ angles gives the shoulder.
 const wx=sign*1.38*cos(turn)+1.45*sin(lean)*sin(turn)+sign*.094;
 const wz=z-sign*1.38*sin(turn)+1.45*sin(lean)*cos(turn)+arm*sin(swing);
 const wy=1.45*cos(lean)-arm*cos(swing);
 const fwd=wz+offset*cos(tilt),ahead=(hypot(bx-ax,bz-az)-3.16*s)*.78*grip;
 const pull=grip*clamp((hypot(ax,az)-6)/5)*.24;
 const drive=ahead+s*(.085*lift+.4*slam);
 let x=ax*(1-pull)+sin(theta)*drive,z0=az*(1-pull)+cos(theta)*drive;
 const dx=mix(bx-x,s*(wx*cy+fwd*sy),grip),dz=mix(bz-z0,s*(fwd*cy-wx*sy),grip);
 // Move both fighters together when the swing brushes the arena boundary.
 for(let i=0;i<4;i++){
   const r=hypot(x,z0);if(r>11.38){x*=11.38/r;z0*=11.38/r}
   const k=hypot(x+dx,z0+dz);if(k<=11.38)break;
   x=(x+dx)*11.38/k-dx;z0=(z0+dz)*11.38/k-dz;
 }
 a.x=x;a.z=z0;b.x=x+dx;b.z=z0+dz;
 a.ground=floor(x,z0);b.ground=floor(b.x,b.z);
 a.y=max(a.ground,mix(q.ay??a.ground,a.ground,grip));
 a.yaw=facing;b.yaw=facing+PI+st.rear*(1-grip);
 // The wrist closes at waist level on the actual deck. Keep the planted
 // stance low through the scoop; the backswing straightens the knees.
 const low=(b.ground-a.y)/s+2.46*ratio-wy-offset*sin(tilt);
 const pelvis=mix(clamp(low,1.17,1.78),1.916+.033*sin((u-.54)*17),rack);
 const captive=a.y+s*(pelvis+wy+offset*sin(tilt))-2.46*b.size;
 b.y=max(b.ground,mix(q.by??b.ground,captive,grip));
 b.y=mix(b.y,b.ground,smooth((u-.979)/.021));
 b.roll=-(.16*grip+.96*lift+.19*hang+.155*sin(PI*lift))*(1-slam);
 b.bank=.11*sign*rack*sin(8*u);
 b.tumble=q.motion*q.duration*3.4;
 const cine=a.move.cine||(a.move.cine={});
 Object.assign(cine,{kind:'crane',upper:true,both:false,strike:grip,force:grip*(.9+.38*power),load:0,
    follow:0,sweep:false,travel:.52*stride,phase:q.motion,clock:q.duration*q.motion,lean:0,lift:0});
 const rig=cine.crane||(cine.crane={});
 Object.assign(rig,{grip,turn,lean,pelvis,z,wx,wy:pelvis+wy,wz,rack,slam});
 a.arm=hand;a.move.t=q.t;a.shimmer=.025+.082*rack+.23*power;
 a.flash=st.entryA*(1-grip);b.shimmer=0;
 b.flash=max(st.entryB*(1-grip),u<.15?0:.79*max(0,1-(u-.15)*q.duration*8));
}
function pose(q,dt,beat){
 const {a,b,theta,ax,az}=q;
 const st=q.stunt||init(q),{keys,S,grip,floor}=st;
 const u=clamp(q.t/q.duration);
 while(st.idx<keys.length-1&&keys[st.idx][0]<u)st.idx++;
 const i=st.idx,l=keys[i-1],r=keys[i],dur=r[0]-l[0],p=clamp((u-l[0])/dur);
 const k0=rate(l)-1,k1=rate(r)-1,h=k0*(1-p)-k1*p;
 const t=p+p*(1-p)*h;
 q.rate=1+(1-2*p)*h-p*(1-p)*(k0+k1);
 q.motion=l[0]+dur*t;
 if(q.id===0){
   crane(q,st,u);
   while(st.beat<keys.length&&keys[st.beat][0]<=u){
     const key=keys[st.beat++];if(key[1])beat(key[1],key[2]);
   }
   return
 }
 const arch=4*t*(1-t);
 // Shape-preserving tangents avoid overshoot when the swing reverses.
 function tangent(j,c){
   if(j<=0||j===keys.length-1)return 0;
   const prev=keys[j-1],n=keys[j],next=keys[j+1];
   const x=(n[c]-prev[c])/(n[0]-prev[0]),y=(next[c]-n[c])/(next[0]-n[0]);
   return x*y<=0?0:2*x*y/(x+y);
 }
 function spline(c){
   return mix(l[c],r[c],t*t*(3-2*t))+dur*t*(1-t)*((1-t)*tangent(i-1,c)-t*tangent(i,c));
 }
 // One curve through the whole move. The last stretch falls and only gets faster.
 const flow=q.id>10,rise=c=>r[0]===1?mix(l[c],r[c],t**2.1):spline(c);
 const dir=q.heading=theta+tau*spline(6);
 const lead=S*spline(5),lat=S*spline(4),d=grip+spline(7)*S;
 // A timeout can begin on opposite sides of the arena. Close the gap
 // with a lunging winner and recoil, then circle the point of contact.
 const rush=q.id===10?max(0,keys[0][7]*S)*.64:0;
 const driveIn=lead+rush*smooth(q.motion/.10);
 // Carry the entire pair through the same wall constraint. Neither hand
 // separation nor the landing point snaps when a throw starts at the rail.
 const easeIn=smooth(u/.37)*clamp((hypot(ax,az)-4)/7)*.33;
 let x=ax*(1-easeIn)+driveIn*sin(theta)+lat*cos(theta),z=az*(1-easeIn)+driveIn*cos(theta)-lat*sin(theta);
 const dx=d*sin(dir),dz=d*cos(dir);
 if(q.id===10){
   // Pivot around the shared center of mass instead of sliding one
   // entire body around the other. Ease in after the opening charge.
   const pivot=smooth((q.motion-.10)/.26)*b.size/(a.size+b.size);
   x+=(grip*sin(theta)-dx)*pivot;z+=(grip*cos(theta)-dz)*pivot;
 }
 const R=q.id===10?max(11.49,d*.5):q.id===16?12.2:11.49;
 for(let pass=0;pass<4;pass++){
   const ar=hypot(x,z);if(ar>R){x*=R/ar;z*=R/ar}
   const br=hypot(x+dx,z+dz);
   if(br<=R)break;
   x=(x+dx)*R/br-dx;z=(z+dz)*R/br-dz;
 }
 a.x=x;a.z=z;b.x=x+dx;b.z=z+dz;
 a.ground=floor(x,z);b.ground=floor(b.x,b.z);
 // Keep the high parts of the ballistic arcs independent of passing
 // pistons, tilted surfaces or terraces. Blend into the deck on landing.
 const altitude=(ground,h)=>ground+h+clamp(st.level-ground,-1.05,1.05)*smooth(h/2.65)*smooth(u/.15);
 a.y=altitude(a.ground,max(0,S*(flow?rise(8):mix(l[8],r[8],t)+arch*r[11])));
 b.y=altitude(b.ground,max(0,S*(flow?rise(9):mix(l[9],r[9],t)+arch*r[12])));
 if(i===1&&rush>0)a.y+=min(.96,.17*rush)*arch;
 const align=1-smooth(u/(q.id===10?.073:.13));
 a.yaw=dir+st.front*align;b.yaw=dir+PI+st.rear*align;
 b.roll=tau*spline(10);b.tumble=q.motion*q.duration*3.95;
 // Lying flat, the body rests on the deck instead of floating at its center.
 if(q.finish&&q.id!==0&&q.id!==10)b.size=mix(st.size0??=b.size,max(st.size0,.56*max(1,a.size)),smooth(u/.14));
 b.sink=(q.track||q.id>10)?max(abs(sin(b.roll)),q.id>10?abs(sin(tau*spline(14))):0)*(1-smooth((b.y-b.ground)/(1.5*b.size))):0;
 b.bank=q.id>10?tau*spline(14):q.track?0:sin(PI*u)*(.14+.27*sin(q.motion*tau*2.7))*(q.id%2?1:-1);
 // Only one hand change occurs in a recovery, when the first arm has
 // returned to rest. Both hands stay engaged in a continuous grapple.
 let j=t<.48?i-1:i;
 const action=keys[j][3],f=j===i?clamp((t-.48)/.52):clamp(1-t/.48);
 const pinned=l[3]&&r[3]&&(l[3]==='hold'||r[3]==='hold'||q.id===7&&i<=3||q.id===8&&i===2||q.id>9&&l[3]==='axe'||q.track||q.id>10);
 const strength=pinned?1:smooth(f);
 const load=!pinned&&j===i?sin(PI*f):0;
 const drive=action?strength:0;
 const different=j===i?1:-1;
 const carry=action==='hold'||action==='scoop'||action==='hoist'||action==='press';
 const hand=(st.active+j+1)&1;
 const cine=a.move.cine||(a.move.cine={});
 cine.kind=action;cine.upper=action==='rise'||action==='hoist'||action==='scoop';
 cine.both=carry||action==='axe'||action==='rush';
 cine.strike=drive;cine.force=drive*keys[j][2];cine.load=action?load:0;
 cine.follow=!pinned&&action&&different<0?sin(PI*f)*drive:0;
 cine.sweep=action==='hook'||action==='elbow';
 cine.travel=clamp(hypot(r[4]-l[4],r[5]-l[5])/(dur*12))*arch;
 const lean=k=>k==='press'||k==='axe'?.47:k==='rush'?.35:k==='scoop'||k==='hoist'||k==='rise'?-.21:.16;
 cine.phase=q.motion;cine.clock=q.motion*q.duration;
 cine.lean=pinned?mix(lean(l[3]),lean(r[3]),smooth(t)):lean(action);
 cine.lift=pinned?mix(l[3]==='hoist'?.38:l[3]==='press'?-.15:0,r[3]==='hoist'?.38:r[3]==='press'?-.15:0,smooth(t)):null;
 a.arm=hand;a.move.t=q.t;
 a.shimmer=.006+.040*drive+.045*load;
 if(q.id===10){
   const m=q.motion;
   // Lead with the knees, tuck through the inversion and open the
   // gauntlets overhead before the long, suspended contact frame.
   const vault=smooth((m-.58)/.12);
   cine.flip=tau*vault;
   cine.tuck=sin(PI*vault);
   cine.windup=smooth((m-.65)/.063)*(1-smooth((m-.722)/.043));
   cine.dive=smooth((m-.82)/.115)*(1-smooth((m-.96)/.04));
   a.shimmer+=.16*max(cine.windup,cine.tuck)+.10*cine.dive;
 }
 b.shimmer=0;a.flash=st.entryA*align;
 const flash=l[1]&&l[1]!=='fall'?max(0,1-(u-l[0])*q.duration*8)*l[2]*.66:0;
 b.flash=max(st.entryB*align,flash);
 while(st.beat<keys.length&&keys[st.beat][0]<=u){
   const event=keys[st.beat++];if(event[1])beat(event[1],event[2]);
 }
}
host.Finals={list,pose};
host.addTracks=t=>tracks.push(...t);
})(globalThis);
