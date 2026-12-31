'use strict';
// Bodies in motion. Every bone is worked out each frame from where the feet stand and where the gun points.
const Anim=(()=>{
const {add,sub,mul,mad,dot,cross,nrm,len,dist,mix}=V3;
const B={HIPS:0,SPINE:1,CHEST:2,NECK:3,HEAD:4,CLAVL:5,UARML:6,FARML:7,HANDL:8,CLAVR:9,UARMR:10,FARMR:11,HANDR:12,THIGHL:13,SHINL:14,FOOTL:15,THIGHR:16,SHINR:17,FOOTR:18,BACK:19};
// rotation from a pair of directions in the rest pose to a pair in the world (12 numbers, no offset)
function basis(d,h){const y=nrm(d),x=nrm(cross(y,h)),z=cross(x,y);return[x,y,z]}
function turn(d0,h0,d1,h1){const a=basis(d0,h0),b=basis(d1,h1),o=[0,0,0,0,0,0,0,0,0,0,0,0];for(let r=0;r<3;r++)for(let c=0;c<3;c++)o[r*4+c]=b[0][r]*a[0][c]+b[1][r]*a[1][c]+b[2][r]*a[2][c];return o}
// skin matrix: turn about the rest joint j, and put that joint at p
function put(R,j,p){const o=R.slice();o[3]=p[0]-(R[0]*j[0]+R[1]*j[1]+R[2]*j[2]);o[7]=p[1]-(R[4]*j[0]+R[5]*j[1]+R[6]*j[2]);o[11]=p[2]-(R[8]*j[0]+R[9]*j[1]+R[10]*j[2]);return o}
// two bones from a to c; returns the bend point
function ik(a,c,l1,l2,hint){let d=sub(c,a),l=len(d);const L=(l1+l2)*.9995;if(l>L){c=mad(a,d,L/l);l=L;d=sub(c,a)}if(l<abs(l1-l2)+.02)l=abs(l1-l2)+.02;const u=mul(d,1/(len(d)||1)),x=(l1*l1-l2*l2+l*l)/(2*l),h=sqrt(max(0,l1*l1-x*x));let p=sub(hint,mul(u,dot(hint,u)));p=nrm(p);return{m:add(mad(a,u,x),mul(p,h)),c,h:p}}
// how each weapon is held. left: middle of the left fist, kind of hold; eye: sight line; stock: length behind the grip
const HOLD={
 meridian:{left:[0,.056,.325],under:1,eye:[0,.135,.0],muzzle:[0,.060,.69],stock:.272,eject:[-.025,.07,.10]},
 wasp:{left:[0,-.014,.1445],under:0,eye:[0,.1205,.03],muzzle:[0,.054,.33],stock:.272,eject:[-.027,.062,.08]},
 anvil:{left:[0,-.016,.346],under:0,eye:[0,.147,.05],muzzle:[0,.062,.75],stock:.285,eject:[-.034,.07,.12]},
 longshadow:{left:[0,.036,.315],under:1,eye:[0,.136,.0],muzzle:[0,.057,.89],stock:.31,eject:[-.025,.063,.10]},
 bulwark:{left:[0,.040,.365],under:1,eye:[0,.129,.05],muzzle:[0,.066,.60],stock:.288,eject:[-.034,.062,.10]}};
const Z=[0,0,1],Y=[0,1,0];
function handRest(J,s){const w=J[s>0?8:12],e=J[s>0?7:11],fd=nrm(sub(w,e)),U=nrm(mad(Z,fd,-fd[2])),Bk=mul(fd,-1),S=mul(cross(U,Bk),s>0?-1:1);return{U,Bk,S,fd,bar:.088}}
// put a fist round a bar: o middle, U thumb side, Bk palm side, all in the world. gives the hand's turn and the wrist
function fist(J,s,o,U,Bk){const r=handRest(J,s);Bk=nrm(mad(Bk,U,-dot(U,Bk)));const R=turn(r.U,r.Bk,U,Bk);const w=sub(o,M34.dir(R,mul(r.fd,r.bar)));return{R,w}}
function arm(J,b,s,sh,hand,elbow,out){const a=s>0?6:10,l1=dist(J[a],J[a+1]),l2=dist(J[a+1],J[a+2]),k=ik(sh,hand.w,l1,l2,elbow),d0=nrm(sub(J[a+1],J[a])),d1=nrm(sub(J[a+2],J[a+1]));
 out[a]=put(turn(d0,[0,0,-1],sub(k.m,sh),k.h),J[a],sh);out[a+1]=put(turn(d1,[0,0,-1],sub(k.c,k.m),k.h),J[a+1],k.m);out[a+2]=put(hand.R,J[a+2],k.c);return k}
/* The whole figure. s: {pos, yaw (body), aim (yaw), pitch, crouch 0..1, vel [x,z] m/s, phase, gun: name, ready 0..1 (1 = shouldered), recoil, hit, breath, gunOff}
   returns {b: bones, gun: matrix of the weapon, eye, head} */
function man(J,s,out=[]){
 const cr=s.crouch||0,yaw=s.yaw,sp=hypot(s.vel?s.vel[0]:0,s.vel?s.vel[1]:0),run=clamp(sp/5.2),ph=s.phase||0,t=s.time||0,br=sin(t*1.7+(s.seed||0))*.004;
 const mv=sp>.15?atan2(s.vel[0],s.vel[1]):yaw,rel=wrap(mv-yaw),back=abs(rel)>1.9,legYaw=yaw+clamp(back?wrap(rel+PI):rel,-.9,.9)*min(1,sp);
 const bob=(1-cos(ph*2))*.5*(.022+.03*run)*min(1,sp),lean=run*.20*(back?-.4:1);
 const hipH=lerp(.955,.60,cr)-bob*.9-.035*min(1,sp)+br*.5-(s.sink||0);
 const hp=[s.pos[0],s.pos[1]+hipH,s.pos[2]];const fw=[sin(mv),0,cos(mv)];const sway=sin(ph)*.022*min(1,sp);
 hp[0]+=cos(legYaw)*sway;hp[2]-=sin(legYaw)*sway;
 const tw=wrap(s.aim-yaw);
 const Hr=M34.rot(lean*.35+cr*.22,yaw+tw*.15+sin(ph)*.10*run,sin(ph)*.05*run);out[0]=put(Hr,J[0],hp);
 const sway2=sin(t*.9+(s.seed||0)*3)*.012;
 const blade=lerp(-.10,-.42,s.ready??1);
 const Sr=M34.rot(lean*.7+cr*.30-s.pitch*.18,yaw+tw*.45+blade*.4,sway2),sj=M34.pt(out[0],J[1]);out[1]=put(Sr,J[1],sj);
 const Cr=M34.rot(lean*.9+cr*.28-s.pitch*.48+(s.hit||0)*-.2+.04,yaw+tw*.85+blade-sin(ph)*.07*run,sway2*.6),cj=M34.pt(out[1],J[2]);out[2]=put(Cr,J[2],cj);out[19]=out[2];
 const Nr=M34.rot(-s.pitch*.7+.10,s.aim+blade*.3,(s.ready??1)*-.10*(s.tilt??1)),nj=M34.pt(out[2],J[3]);out[3]=put(Nr,J[3],nj);
 const hy=s.look!==undefined?s.look:s.aim,Hd=M34.rot(-(s.lookP??s.pitch)+.02,hy,(s.ready??1)*-.13*(s.tilt??1)),hj=M34.pt(out[3],J[4]);out[4]=put(Hd,J[4],hj);
 const eye=M34.pt(out[4],[0,1.652,.12]);
 // clavicles ride the chest
 for(const q of[5,9])out[q]=out[2];
 const shL=M34.pt(out[2],J[6]),shR=M34.pt(out[2],J[10]);
 // weapon: butt in the right shoulder, or carried low
 const h=HOLD[s.gun]||HOLD.meridian,rd=s.ready??1;
 const aimR=M34.rot(-s.pitch-(s.kick||0)*.10,s.aim,-.02),lowR=M34.rot(.62-s.pitch*.4,s.aim+.62,-.16);
 const qa=Q.of(aimR),qb=Q.of(lowR),G=Q.mat(Q.slerp(qb,qa,rd));const f=M34.col(G,2),u=M34.col(G,1),l=M34.col(G,0);
 const pocket=add(shR,add(mul(l,lerp(.10,.055,rd)),add(mul(u,lerp(-.10,-.012,rd)),mul(f,lerp(.06,.085,rd)-(s.kick||0)*.05))));
 let gp=mad(pocket,f,h.stock);if(rd<1)gp=mix(add(shR,M34.dir(Cr,[.05,-.27,.235])),gp,rd);if(rd>0){const g2=add(mad(eye,u,-h.eye[1]-.012),add(mul(l,-.03),mul(f,.115-(s.kick||0)*.05)));gp=mix(gp,g2,rd*rd)}if(s.gunOff)gp=add(gp,M34.dir(G,s.gunOff));G[3]=gp[0];G[7]=gp[1];G[11]=gp[2];
 const gd=v=>M34.dir(G,v),gpnt=v=>M34.pt(G,v);
 const rh=fist(J,-1,gpnt([0,-.020,-.0065]),gd(nrm([0,.955,.29])),gd([0,.05,-1]));
 const lh=s.leftTo?s.leftTo:h.under?fist(J,1,gpnt(h.left),gd(nrm([-.05,0,1])),gd(nrm([.42,-1,0]))):fist(J,1,gpnt(h.left),gd([0,1,.02]),gd([.35,0,-1]));
 arm(J,B,-1,shR,rh,nrm(add(gd([-.75,-.85,-.35]),[0,-.45,0])),out);arm(J,B,1,shL,lh,nrm(add(gd([.55,-1,0]),[0,-.4,0])),out);
 // legs
 const L1=dist(J[13],J[14]),L2=dist(J[14],J[15]);
 for(const q of[1,-1]){const a=q>0?13:16,hip=M34.pt(out[0],J[a]);let p=q>0?ph:ph+PI;const c=cos(p),sn=sin(p);const st=lerp(.30,.62,run)*min(1,sp/1.2),lift=max(0,sn)*lerp(.10,.24,run)*min(1,sp);
  const wd=lerp(.125,.10,run)+cr*.05,sg=s.stance??.17;const off=sp>.15?-c*st*.5*(1):(q>0?sg:-sg*1.15),yw=legYaw+(sp>.15?0:(q>0?.12:-.55));
  const sx=cos(legYaw)*q*wd,sz=-sin(legYaw)*q*wd;let ft=[s.pos[0]+sx+fw[0]*off*(sp>.15?1:0)+sin(yaw)*off*(sp>.15?0:1),s.pos[1]+.1+lift+(sp>.15?max(0,-c)*.05*run:0),s.pos[2]+sz+fw[2]*off*(sp>.15?1:0)+cos(yaw)*off*(sp>.15?0:1)];
  if(s.ground){const g=s.ground(ft[0],ft[2],s.pos[1]);ft[1]+=clamp(g-s.pos[1],-.35,.35)}
  const pitchF=sp>.15?(sn>0?.35*sn:0)+max(0,c)*-.25*run:0;const kf=[sin(yw),0,cos(yw)];
  const k=ik(hip,ft,L1,L2,add(kf,[0,.15,0]));const d0=nrm(sub(J[a+1],J[a])),d1=nrm(sub(J[a+2],J[a+1]));out[a]=put(turn(d0,Z,sub(k.m,hip),k.h),J[a],hip);out[a+1]=put(turn(d1,Z,sub(k.c,k.m),k.h),J[a+1],k.m);out[a+2]=put(M34.rot(pitchF,yw,0),J[a+2],k.c)}
 return{b:out,gun:G,eye,muzzle:gpnt(h.muzzle),f}}
return{man,turn,put,ik,fist,arm,handRest,basis,HOLD,B}
})();
