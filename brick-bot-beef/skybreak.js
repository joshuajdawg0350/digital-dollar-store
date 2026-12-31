/* Skybreak. Both express lanes, the moving guide lights and the speeders
   follow the same banked viaduct, from the distant city to the near bend. */
(function(host){
'use strict';
const {sin,cos,atan,abs,sqrt,PI}=Math,TAU=PI*2;
const ink='#101832',night='#172849',metal='#536a99',alloy='#8399bc',indigo='#303779';
const blue='#135fc0',cyan='#22deff',pink='#ff2692',rose='#ab1662',ice='#d6faff',gold='#ffac3c';
const routes=[
// lane, initial fraction travelled, base speed, livery
 [1,.408,8.57,alloy],[-1,.408,10.67,rose],[1,.905,8.57,blue],[-1,.917,10.67,gold]
];
function route(x){
 const a=.139*x+.38,dz=-.973*sin(a);
 const z=-13.84+7*cos(a);
 const y=4.35+.083*x+.96*sin(.189*x+.37);
 const dy=.083+.18144*cos(.189*x+.37);
 const bank=.19*cos(a)+.026;
 const inv=1/sqrt(1+dz*dz);
 return {x,y,z,bank,dy,dz,inv,point(side,rise=0){
   return [x-side*dz*inv,y+side*bank+rise,z+side*inv]
 }}
}
function roadway(g,t,h){
 const {face,line,box,beam,group,light,puff,brick}=g;
 const count=g.low?20:28,length=56/count,half=1.08;
 let a=route(-28);
 for(let i=0;i<count;i++){
   const b=route(-28+(i+1)*length);
   const A=a.point(-half),B=b.point(-half),C=b.point(half),D=a.point(half);
   const lo=a.point(half,-.46),hi=b.point(half,-.46);
   face([A,B,C,D],i%2?night:ink);
   face([D,C,hi,lo],i%2?indigo:night);
   line(...A,...B,.089,cyan,.8);
   line(...D,...C,.086,pink,.81);
   line(...lo,...hi,.096,metal,.87);
   if(!g.low){
     const left=a.point(0,.012),right=b.point(0,.012);
     line(...left,...right,.046,metal,.84);
     line(...D,...lo,.126,metal);
     line(...A,...D,.041,alloy,.49)
   }
   if(i%2===0){
     const center=a.point(half,-.275);
     box(...center,.27,.55,.29,metal);
     const pulse=.54+.42*sin(a.x*.76+t*5.94);
     light(...a.point(half+.149,.027),.44,pink,pulse+.17*h);
     if(!g.low)light(...a.point(-half,-.015),.35,cyan,1.06-pulse+.13*h)
   }
   a=b
 }
 // Lane guidance chases. Opposing ribbons travel at different speeds.
 for(let d of [-1,1]){
   const col=d>0?cyan:pink;
   for(let j=0;j<(g.low?4:6);j++){
     const x=d*((j*(g.low?14:56/6)+t*(d>0?9:11))%56-28);
     const p=route(x).point(-d*1.108,.052);
     line(...p,...route(x-d*.97).point(-d*1.108,.052),.095,ice,.92);
     puff(...p,.61,col,.58,.49)
   }
 }
 // Paired diagonal shock struts and gussets on the underside.
 for(let i=0;i<4;i++){
   const joint=route([-15,-6.22,6.7,15.5][i]),d=i<2?-1:1;
   const {x,y,z}=joint;
   group(x,y-.47,z,0,-atan(joint.dz),0,()=>{
     box(0,-.18,0,1.61,.35,2.34,indigo);
     box(0,-.32,.21,.92,.57,2.04,night);
     for(const side of [-1,1]){
       beam(.67*side,-.15,.89,side*.34,-1.7,.23,.176,metal);
       if(!g.low)beam(.67*side,-.15,-.89,side*.34,-1.7,-.23,.176,alloy)
     }
     if(!g.low){
       box(0,-.266,1.28,.56,.22,.17,gold);
       box(0,-1.62,0,.87,.24,.89,blue)
     }
   });
   beam(x,y-1.9,z,x+3.6*d,-9.5,z-3.18,.63,night);
   beam(x+.09,y-1.9,z+.31,x+.09+3.6*d,-9.5,z-2.88,.089,d>0?cyan:pink,.74)
 }
}
function speeder(g,t,h,index){
 const {box,group,light,puff,line,face}=g;
 const [d,start,rate,paint]=routes[index],accent=d===1?cyan:pink;
 const f=(start+t*rate/56)%1,x=d*(f*56-28),road=route(x);
 const lane=-d*.51;
 const lift=.66+.093*sin(2.46*t+index*3)+.13*h;
 const pos=road.point(lane,lift);
 // Bank into a turn, then level as the highway curves away.
 group(...pos,-road.bank,-atan(road.dz),atan(road.dy*road.inv),()=>{
   group(0,0,0,0,d>0?0:PI,0,()=>{
     box(0,-.069,0,1.79,.253,.67,ink);
     box(-.107,.083,0,1.83,.215,.69,paint);
     box(-.128,.249,0,.91,.209,.556,night);
     box(-.17,.372,0,.67,.091,.557,paint);
     box(.85,.029,0,.468,.184,.553,paint);
     box(1.082,.04,0,.067,.087,.446,ice,.91);
     if(!g.low){
       face([[.20,.389,-.257],[.54,.176,-.286],[.54,.176,.286],[.20,.389,.257]],'#426bb4',.94);
       box(-.898,.29,0,.152,.095,.974,alloy);
       box(-.762,.202,0,.074,.198,.39,ink)
     }
     for(const side of [-1,1]){
       const q=.37*side;
       box(-.12,-.04,q,1.58,.104,.14,paint);
       box(-.77,-.052,q,.37,.21,.23,night);
       box(-.98,-.047,q,.085,.135,.163,accent,.96);
       light(-1.064,-.055,q,.49,accent,.85);
       if(!g.low){
         box(.665,-.009,q,.44,.123,.114,alloy);
         box(-.11,.231,.287*side,.672,.097,.042,'#3e80b9',.31);
         light(.93,.042,.247*side,.38,ice,.7)
       }
     }
     puff(0,-.246,0,.91,accent,.57,.188)
   })
 });
 // Trails cling to the magnetic rails instead of pointing through a curve.
 for(const side of [-1,1]){
   const laneZ=lane+side*.35;
   let a=route(x-.95*d).point(laneZ,lift-.056);
   for(let j=0;j<(g.low?2:4);j++){
     const b=route(x-(1.59+j*.64)*d).point(laneZ,lift-.056);
     line(...a,...b,.053-j*.008,accent,.86-j*.21);a=b
   }
 }
}
function towers(g,t,h,d){
 const {brick,box,beam,group,face,light,puff}=g;
 const col=d<0?pink:cyan,paint=d<0?rose:blue;
 const x=d*9.77,z=d<0?-5.19:-5.8,y=d<0?1.73:1.18;
 group(x,y,z,0,-d*.25,0,()=>{
   box(0,-6,0,2.48,11.53,2.74,ink);
   box(-d*1.11,-5.57,1.31,.24,10.21,.28,paint);
   box(-d*1.25,-5.6,.035,.073,10.51,.169,col,.78);
   for(let j=0;j<(g.low?4:7);j++){
     box(.06,-1.05-j*.86,1.405,1.88,.29,.097,j%3===0?gold:indigo,j%3===0?.65:.17);
     if(!g.low)box(-d*1.258,-1.05-j*.86,.65,.115,.291,.625,j%2?metal:gold,.54)
   }
   box(0,-.33,0,2.96,.47,3.16,indigo);
   brick(0,0,0,3.09,.26,3.24,paint,g.low?3:5,g.low?1:2);
   box(0,-.16,1.58,2.76,.134,.13,col,.83);
   for(const side of [-1,1]){
     beam(1.07*side,.14,-.8,1.07*side,6.71,-.8,.207,metal);
     if(!g.low)beam(1.07*side,.14,-.679,1.07*side,6.71,-.679,.053,col,.88)
   }
   for(let k=0;k<4;k++){
     const b=k%2?1:-1;
     beam(-b,1.61*k+.18,-.8,b,1.61*(k+1)+.18,-.8,.133,indigo)
   }
   const lift=3.47+2.41*sin(t*.75+d*1.48)-.29*h;
   group(0,lift,-.04,0,0,0,()=>{
     box(0,0,0,2.39,.99,1.2,night);
     box(0,.52,0,2.59,.219,1.42,paint);
     box(0,-.48,0,2.57,.178,1.4,paint);
     box(0,.09,.616,1.91,.387,.06,col,.71);
     box(-d*1.21,.09,0,.065,.387,.91,col,.68);
     light(-d*1.0,.08,.67,.79,col,.6+.29*h)
   });
   const src=[-d*1.1,.41,1.11],end=[-d*(3.9+2.7*sin(t*.66+d)),10.3,-3.8];
   box(...src,.48,.36,.41,night);
   face([src,[end[0]-1.19,end[1],end[2]],[end[0]+1.19,end[1],end[2]]],'#b7ddff',.086);
   light(src[0],src[1]+.23,src[2],1.29,ice,.82+.13*sin(5*t+d));
   puff(src[0],src[1]+.23,src[2],2.1,col,.45,.8)
 })
}
host.liveSets[0]=function(g,t,h,battle){
  roadway(g,t,h);
  for(let n=0;n<routes.length;n++)speeder(g,t,h,n);
  towers(g,t,h,-1);towers(g,t,h,1)
};
})(globalThis);
