/* Floodgates. Two working turbines, their spillways and the rope crossing
   share the same world coordinates so the viaduct has real camera parallax. */
(function(host){
'use strict';
const {PI,cos,sin,sqrt,abs,min,max,atan2}=Math,TAU=2*PI;
const ivory='#f2eaca',stone='#cabf9e',shade='#8c9075',teal='#086960',deep='#083e40';
const gold='#dc9829',sun='#ffcd56',bronze='#995319',foam='#eeffff';
const frac=n=>n-Math.floor(n);
host.liveSets[3]=function(g,t,hit,battle){
 const {group,box,brick,beam,cyl,line,face,puff,light,low}=g;
 const kick=min(1,hit),wind=sin(1.66*t)*.054+sin(2.78*t)*.023+kick*.079;
 const palette=['#50a52d','#327b32','#247033','#70bb2c','#489325','#25612a'];
 function palm(x,y,z,dir,h,phase){
   const sway=wind+.021*cos(t*2.4+phase),bend=dir*.25+sway;
   const top=x+h*bend,end=y+h;
   for(let j=0;j<4;j++){
     const p=j*.25,q=p+.25;
     beam(x+h*bend*p*p,y+h*p,z,x+h*bend*q*q,y+h*q+.03,z,.18-.018*j,j%2?'#79511d':'#95682e')
   }
   for(let j=0;j<(low?6:9);j++){
     const a=phase+j*2.4,reach=h*(.62+.18*cos(j)),side=cos(a)*reach,depth=sin(a)*reach;
     const lift=reach*(.41+.13*cos(j*2.4)+.76*sway);
     const tip=end+lift-reach*(.77+.29*sin(j)+.1*cos(t*2.45+j*4));
     const mx=top+side*.49,mz=z+depth*.49,w=.13*reach,dx=sin(a)*w,dz=-cos(a)*w;
     const A=[top,end,z],B=[mx+dx,end+lift*.85,mz+dz],C=[mx-dx,end+lift*.86,mz-dz];
     const D=[top+side+sway*.8,tip,z+depth],M=[mx,end+lift,mz];
     face([A,B,M,C],palette[(j+2)%6]);
     face([B,D,M],palette[j%6]);face([M,D,C],palette[(j+1)%6]);
   }
 }
 function wheel(dir){
   // The paddles rotate around a stationary studded bearing housing.
   const angle=dir*(t*(dir===1?.82:.69)+.035*sin(t*2)+.075*kick),r=2.17;
   cyl(0,0,.08,2.36,.28,bronze,'z',24);
   cyl(0,0,.27,2.19,.18,deep,'z',24);
   const count=low?12:16;
   for(let j=0;j<count;j++){
     const a=angle+j*TAU/count,c=cos(a),s=sin(a);
     group(0,0,0,0,0,a,()=>{
       box(1.27,0,.50,1.61,.16,.26,j%2?'#19837a':'#0b675d');
       box(1.83,.1,.55,.51,.28,.38,'#209989');
       box(r,0,.52,.23,2*r*Math.tan(PI/count)*.99,.47,j%4===0?sun:gold);
       if(j%2===0)cyl(r,0,.83,.091,.133,sun,'z',8);
       if(!low)box(r+.116,0,.46,.093,.245,.34,bronze)
     });
     if(j%2===0){
       const bright=max(0,cos(a-2.33))**12;
       if(bright>.1)puff(c*r,s*r,.92,.51,'#ffe471',bright*.69)
     }
   }
   cyl(0,0,.72,.69,.23,bronze,'z',16);
   cyl(0,0,.88,.54,.19,sun,'z',16);
   cyl(0,0,1.05,.39,.22,teal,'z',12);
   cyl(0,0,1.2,.205,.1,'#44dfc2','z',10,.48);
   light(0,0,1.3,.54+kick*.9,'#5efff6',.33+.46*kick)
 }
 function falls(x,y,z,w,seed,strong){
   // An accelerating sheet leaves the lip horizontally. White streaks travel
   // with the same ballistic path so the crest always remains attached.
   const h=strong?28:25;
   g.spill?.(x,y,z,w);
   const pressure=(strong?5.2:3.77)+kick*.4;
   const count=low?3:4,steps=low?6:8;
   function point(v,u,bias=0){
     const push=pressure*(1-.14*abs(u))+.068*sin(seed+u*4+v*6-t*5);
     return [x+w*u*(.5+.097*v)+v*.09*cos(seed-t*2.1+v*5),
       y-h*v*v+.059*sin(t*4+seed+u*3)*(1-v),z+push*v+bias]
   }
   const tones=['#78c0ce','#c4e5ee','#8fd4df','#b4dce9','#94cbd7'];
   const grid=[];
   for(let j=0;j<=count;j++){
     const u=2*j/count-1,col=[];
     for(let i=0;i<=steps;i++)col.push(point(i/steps,u));
     grid.push(col);
     if(j>0)for(let i=0;i<steps;i++){
       const prev=grid[j-1];
       face([prev[i],col[i],col[i+1],prev[i+1]],tones[(j+seed)%5],.78+.052*cos(j+seed),
         {row:i,col:j-1,steps,count,seed})
     }
   }
   for(let j=0;j<(low?9:14);j++){
     const u=frac(j*.618+seed*.67)*2-1,p=frac(t*(.64+.11*cos(j*4))+.284*j+seed*.09);
     const A=point(p,u,.085),B=point(max(0,p-.042-.039*frac(j*.43)),u,.08);
     line(...A,...B,.023+.066*frac(j*.459),foam,.26+.42*abs(sin(j+seed)));
     if(j%3===0)puff(...A,.162+.13*p,foam,.36,1.33)
   }
   for(let j=0;j<(low?4:6);j++){
     const k=frac(j*.337+t*.51),u=sin(j*21+seed);
     puff(x+u*w*.48+.22*sin(j+t*2),y-.07+k*.31,z+.14+.45*k,
       .31+.32*k,foam,.63*(1-k),.61);
     const P=point(.64+.15*k,u,.19);
     puff(...P,1.22+.95*k,'#cbf4ff',.29*(1-k),.85)
   }
 }
 function overgrowth(x,y,z,j){
   for(let k=0;k<(low?3:6);k++){
     const p=x+.11*cos(j+k*1.32)+.05*k*wind;
     box(p,y-.191*k,z,.39-.042*k,.253,.33,palette[(j+k)%6])
   }
 }
 function station(dir){
   const inside=-3.53*dir,outer=3.13*dir;
   const drain=battle?.terrain?.drained?.[dir===1?4:0]||0;
   // Stepped, buttressed limestone with a brass sluice near the inner tower.
   box(0,-15.63,-1.26,8.8,36.75,2.35,'#526e63');
   // The sluices continue into the gorge. Staggered courses expose the
   // dark structural core between the limestone and jade retaining plates.
   for(let j=0;j<4;j++){
     const y=-2.59-j*1.87,split=j%2===0?.76:-.68;
     box((split-2.31)*.5,y,-.012,2.27+split,1.81,.19,j%2?deep:'#154b42');
     box((split+2.31)*.5,y,-.012,2.27-split,1.81,.19,j%2?'#1c5e4a':deep)
   }
   box(0,-21.15,-.015,4.62,23.93,.19,'#123838');
   for(const y of [-3.51,-7.25]){
     box(0,y,.065,8.83,.39,.39,teal);
     box(0,y+.244,.18,8.87,.097,.44,gold)
   }
   for(const d of [-1,1]){
     const x=d*2.65;
     box(x,-15.63,.065,.51,36.75,.65,shade);
     box(x,1.67,.47,.43,1.94,.38,ivory);
     box(x,1.71,.72,.14,1.88,.12,gold);
     box(x,2.56,.52,.76,.32,.61,sun);
     box(x,-.42,.46,.71,.51,.46,ivory);
     box(x,-.98,.44,.78,.21,.45,teal);
     for(let j=0;j<4;j++){
       const y=-2.28-1.87*j;
       box(x,y,.4,.65,1.822,.64,j%2===0?ivory:stone);
       if(j%2===0)box(x,y-.792,.36,.86,.281,.93,j===0?teal:gold)
     }
     box(x,-21.145,.4,.65,24.04,.64,stone);
     // Fluted brass struts at the edges of the turbine pit.
     box(d*2.14,-6.40,.113,.154,8.95,.24,bronze);
     box(d*2.14,-6.4,.28,.081,8.95,.16,gold);
     box(d*1.89,-4.5,.095,.234,1.25,.28,teal);
   }
   for(let i=0;i<5;i++){
     const x=(i-2)*1.79;
     box(x,2.47,-.02,1.785,.71,1.3,i%2?stone:ivory);
     box(x,2.94,-.38,1.79,.28,1.99,teal);
     box(x,3.12,-.46,1.8,.089,2.14,sun);
     brick(x,3.28,-.72,1.78,.22,2.94,ivory,low?2:4,1);
     if(i%2===0){
       box(x,3.68,.51,.36,.59,.38,ivory);
       box(x,4.01,.51,.46,.13,.49,gold);
       cyl(x,4.14,.51,.16,.15,sun,'y',8);
     }
     if(i!==2)beam(x,3.83,.49,x+(i<2?1:-1)*1.79,3.83,.49,.065,gold)
   }
   box(inside,.8,.03,1.48,3.12,.31,deep);
   for(const d of [-1,1]){
     box(inside+d*.72,-15.2,.21,.245,35.48,.73,stone);
     box(inside+d*.72,1.73,.61,.172,.89,.15,sun);
   }
   box(inside,1.96-.19*drain,.23,1.28,.84,.48,teal);
   box(inside,1.56-.19*drain,.33,1.29,.136,.49,sun);
   box(inside,1.15,.38,1.52,.18,.64,stone);
   box(0,-.79,.50,2.5,.33,1.06,teal);
   // Bridge ends are secured to capped stone piers.
   box(inside-dir*.44,3.74,-.39,.44,.9,.47,ivory);
   box(inside-dir*.44,4.21,-.39,.48,.158,.54,gold);
   if(!low)overgrowth(-dir*1.76,-3.22,.43,4);
   wheel(dir);
   falls(inside,1.23,.63,1.28,dir+3,false);
   falls(0,-.65,1.045,2.29,dir+7,true);
   palm(outer,3.34,-1.05,-dir,2.25,1+dir*.65);
   overgrowth(outer+.86*dir,3.29,.84,3);overgrowth(1.66*dir,3.31,.84,2);
   overgrowth(inside+.58*dir,3.36,.84,5);
 }
 // Offset the two banks along the canyon, leaving the sky open between them.
 group(-7.68,1.29,-8.46,0,.17,0,()=>station(-1));
 group(8.89,2.76,-12.04,0,-.21,0,()=>station(1));
 // A sagging plank footbridge links the inner parapets. Its recoil dampens
 // and propagates away from the fighting platform during a heavy landing.
 function span(u){
   return [-3.44+8.07*u,4.71+1.47*u-(1.82+.07*sin(2*t)+kick*.16)*sin(PI*u),
     -9.05-3.72*u+wind*sin(PI*u)]
 }
 const n=low?12:17;
 for(let k=0;k<n;k++){
   const a=span(k/n),b=span((k+1)/n);
   const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
   group((a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5,0,atan2(-dz,dx),atan2(dy,sqrt(dx*dx+dz*dz)),()=>{
     box(0,0,0,Math.hypot(dx,dy,dz)*.92,.117,.8,k%2?'#af7346':'#c79252')
   });
   for(let j of [-1,1]){
     const offset=.36*j;
     if(k%3===0||k===n-1)beam(a[0],a[1],a[2]+offset,a[0],a[1]+.63,a[2]+offset,.05,gold);
     line(a[0],a[1]+.58,a[2]+offset,b[0],b[1]+.58,b[2]+offset,.051,'#926138')
   }
 }
};
})(globalThis);
