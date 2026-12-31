/* Avalanche Express. Every car follows the track by arc length, including
   the trailing plume and the powder kicked up by the nose. */
(function(host){
'use strict';
const {sin,cos,abs,PI}=Math;
const red='#bb1325',verm='#f43322',cherry='#7d0c22',snow='#ebf8ff',
      blue='#344f76',ice='#b7d8ef',rail='#8399ab',steel='#435475',
      black='#0d182b',dark='#233553',brass='#ffa731',sun='#ffe198';
const R=92,bend=.388,dx=R*sin(bend),dz=R*cos(bend)+10.5;
const speed=13.2,spacing=77;
host.liveSets[4]=function(g,t,hit){
 const {box,cyl,brick,beam,light,line,puff,face,group,low}=g;
 const height=3.13+.074*hit*sin(t*49);
 function track(s,fn){
   const a=bend+s/R;
   group(R*sin(a)-dx,height,R*cos(a)-dz,0,a,0,fn)
 }
 const lead=13-speed*t,near=(lead+spacing/2)%spacing;
 const head=(near+spacing)%spacing-spacing/2;
 // Riveted trestles and inverted V braces. Snow collects along the outer lip.
 for(let n=-5;n<=7;n++){
   const s=n*8,far=abs(s)>24;
   track(s,()=>{
     box(0,-.54,0,8.05,.67,3.94,dark);
     box(0,-.32,1.985,8.24,.16,.14,ice);
     box(0,-.81,1.97,8.2,.12,.15,steel);
     for(let side of [-1,1])box(0,-.104,side*1.141,8.15,.223,.17,rail);
     if(!far&&!low){
       for(let j=-3;j<=3;j+=2)box(j,-.231,0,.27,.121,3.55,steel);
       for(let j of [-2.9,.1,2.9]){
         box(j,-.555,2.012,.56,.15,.09,brass,.28);
         if(j<0)light(j,-.55,2.12,.44,'#ffa052',.28+.25*hit)
       }
     }
     if(n%2===0){
       box(0,-8.53,.13,1.3,15.5,2.77,steel);
       box(0,-7.98,1.55,.81,13.43,.21,dark);
       box(0,-1.39,.21,3.59,1.11,3.24,blue);
       box(0,-6.1,.1,1.94,.46,3.5,steel);
       for(let d of [-1,1]){
         beam(.52*d,-5.95,1.24,6.65*d,-.88,1.49,.48,blue);
         if(!low&&!far){
           beam(1.93*d,-1.14,1.37,1.93*d,-4.73,1.37,.18,steel);
           beam(4.08*d,-.99,1.38,4.08*d,-3.08,1.38,.19,steel);
           line(.48*d,-5.62,1.65,.48*d,-1.98,1.65,.082,rail)
         }
       }
       if(!far){
         brick(0,-5.84,1.95,2.04,.2,.7,brass,4,1);
         for(let j=0;j<3;j++)beam(-.83,-5.49+j*.23,2.21,.82,-5.49+j*.23,2.21,.052,brass)
       }
     }
   })
 }
 // Signal lights switch as each consist reaches the block.
 for(const s of [-10,10,29]){
   const approach=(head-s+spacing)%spacing;
   const stop=approach<4||approach>spacing-35;
   track(s,()=>{
     const col=stop?'#fc3e1d':'#23ffbc';
     box(0,1.75,-1.84,.19,4.03,.25,steel);
     box(0,3.61,-1.84,.65,1.36,.45,black);
     box(0,4.32,-1.84,.83,.16,.88,snow);
     for(let j of [-1,1]){
       const on=j===(stop?1:-1);
       cyl(0,3.64+j*.295,-1.55,.199,.2,on?col:dark,'z',8,on?.96:0)
     }
     light(0,3.64+(stop?.295:-.295),-1.43,1.06,col,.83)
   })
 }
 const turn=-lead/.535;
 function runningGear(length,engine){
   const detailed=engine||!low;
   box(0,.893,0,length,.432,2.94,black);
   box(0,1.14,0,length+.04,.26,3.16,engine?red:verm);
   box(0,1.318,0,length,.115,3.08,engine?snow:brass);
   box(length*.5+.21,.856,0,.61,.24,.54,rail);
   for(let d of [-1,1]){
     const wheel=d*(length*.5-1.37);
     box(wheel,.62,0,2.39,.42,2.26,dark);
     for(let h of [-1,1]){
       const x=wheel+h*.63;
       if(engine&&!low)cyl(x,.535,-1.15,.535,.393,black,'z',10);
       cyl(x,.535,1.17,.535,.399,black,'z',12);
       cyl(x,.535,1.402,.37,.09,steel,'z',10);
       if(detailed){
         // One painted spoke and a contrasting bearing cap reveal rotation.
         const vx=.31*cos(turn),vy=.31*sin(turn);
         line(x-vx,.535-vy,1.472,x+vx,.535+vy,1.472,.093,ice);
         cyl(x,.535,1.498,.127,.095,engine?brass:rail,'z',8)
       }
     }
     if(detailed)box(wheel,.813,1.53,2,.116,.1,rail)
   }
 }
 function locomotive(){
   runningGear(7.87,true);
   const roll=.014*sin(16*t)+hit*.034*cos(21*t);
   group(0,.036*sin(19*t)+.067*hit,0,roll,0,0,()=>{
     // Diesel block, grated cooling ports, access rail and exhaust stacks.
     box(1.67,2.47,0,4.24,2.23,2.88,red);
     box(1.64,2.07,0,4.33,.424,2.95,snow);
     box(1.66,3.655,0,4.32,.196,3.06,cherry);
     brick(2.89,3.843,0,1.68,.218,2.63,snow,3,2);
     box(1.8,2.843,1.467,3.36,.938,.116,black);
     for(let j=0;j<4;j++)box(1.8,2.53+j*.205,1.554,3.29,.068,.1,steel);
     for(let j of [.22,1.74,3.3])box(j,2.88,1.62,.108,.99,.139,red);
     for(let j of [.38,1.27]){
       cyl(j,3.894,0,.326,.41,black,'y',10);
       cyl(j,4.125,0,.399,.146,rail,'y',10);
       cyl(j,4.21,0,.272,.048,black,'y',10)
     }
     beam(-.31,1.73,1.645,3.72,1.73,1.645,.087,ice);
     for(let j of [-.31,1.47,3.72])beam(j,1.27,1.645,j,1.78,1.645,.074,steel);
     // High cab. Warm interior light sits under a projecting snow visor.
     box(-1.676,2.515,0,2.56,2.32,3.12,verm);
     box(-1.706,2.302,0,2.6,.435,3.17,snow);
     box(-1.689,3.536,0,2.588,1.1,3.08,black);
     for(let j=0;j<2;j++){
       box(-2.275+j*1.13,3.541,1.576,.97,.769,.087,j?'#f69e38':'#ffcf7d',.58);
       box(-2.275+j*1.13,3.778,1.634,.945,.243,.047,'#7d9cb8',.28)
     }
     for(let j of [-2.89,-1.727,-.555])box(j,3.512,1.625,.13,1.09,.12,cherry);
     box(-1.82,4.17,0,2.98,.218,3.46,snow);
     brick(-1.66,4.343,0,2.55,.18,2.98,red,4,2);
     for(let d of [-1,1]){
       box(-3.021,3.53,d*.73,.14,.883,1.299,'#4b6786',.15);
       box(-3.119,3.267,d*.73,.065,.22,1.284,'#ffc162',.49);
       box(-3.242,4.27,d*.28,.452,.394,.532,cherry);
       cyl(-3.493,4.29,d*.28,.164,.118,sun,'x',10,1);
       light(-3.58,4.29,d*.28,1.34,'#ffbb49',.8);
       box(-3.474,2.359,d*1.12,.881,1.521,.88,red);
       box(-3.937,2.721,d*1.08,.139,.48,.784,black);
       box(-4.015,2.721,d*1.08,.081,.293,.607,'#fff6cd',1);
       light(-4.115,2.721,d*1.08,2.13,'#ffba41',.91);
       for(let k=0;k<3;k++)puff(-4.73-k,2.65-.14*k,d*(1.08+.121*k),1.22+k*.36,'#ffda84',.27-k*.054,.32)
     }
     // Swept wedge nose with white diagonal stripes and projecting studs.
     for(let d of [-1,1]){
       const a=[-4.87,.475,d*.198],b=[-3.962,1.16,d*1.645],
             c=[-3.942,2.608,d*1.645],e=[-3.699,2.991,d*.34];
       face([a,b,c,e],d>0?verm:cherry);
       face([a,[-4.453,1.354,d*.238],[-3.95,2.482,d*1.658],[-3.95,2.049,d*1.658]],snow);
       face([[-3.92,1.87,d*1.651],[-2.88,2.06,d*1.651],[-2.88,2.504,d*1.651],[-3.92,2.349,d*1.651]],snow);
       beam(...a,...b,.093,rail)
     }
     face([[-4.88,.48,.202],[-4.88,.48,-.202],[-3.7,3,-.357],[-3.7,3,.357]],verm);
     beam(-4.91,.52,0,-3.75,2.998,0,.28,'#f25123');
     for(let i=0;i<5;i++)cyl(-4.88+i*.213,.936+i*.427,0,.142,.224,verm,'x',8)
   })
 }
 function wagon(index){
   runningGear(6.58,false);
   const main=[blue,'#1b345d','#16497c','#712235'][index],lit=index===3?verm:'#6088b8';
   group(0,.026*sin(17*t+index)+.062*hit,0,.016*cos(t*8+index),0,0,()=>{
     box(0,2.485,0,6.262,2.25,2.852,main);
     box(0,3.66,0,6.375,.157,2.96,steel);
     brick(.055,3.786,-.05,5.77,.126,2.685,snow,low?3:6,1);
     for(let j=0;j<(low?6:10);j++){
       const x=(j+.5)*6.05/(low?6:10)-3.025;
       box(x,2.47,1.47,.12,2.126,.106,main)
     }
     for(let side of [-1,1]){
       const x=side*3.082;
       box(x,2.474,1.444,.155,2.275,.173,lit);
       for(let y of [1.502,3.489])box(x,y,1.554,.28,.194,.141,brass);
       if(!low)box(side*2.17,1.159,1.61,.518,.105,.07,sun,.64)
     }
     box(-2.176,2.486,1.573,1.05,.53,.08,ice);
     for(let j=0;j<3;j++)line(-2.502+.273*j,2.33,1.626,-2.357+.273*j,2.624,1.626,.136,main);
     if(index===3)light(3.46,1.19,1.64,.966,'#ff3322',.85)
   })
 }
 // Two periods cover a tail crossing one end and the next locomotive on the other.
 for(let i=-1;i<=1;i++){
   const pos=head+i*spacing;
   if(pos>59||pos< -69)continue;
   if(pos> -43&&pos<59){
     if(abs(pos)<26)track(pos,locomotive);
     else track(pos,()=>{
       box(0,.845,0,7.87,.68,2.85,black);
       box(0,2.472,0,7.89,2.56,3.02,red);
       box(-1.81,3.68,0,2.67,.75,3.12,black);
       box(-1.81,4.15,0,2.71,.24,3.31,snow);
       box(0,2.125,0,7.91,.47,3.14,snow);
       for(const d of [-1,1])light(-4.04,2.7,1.066*d,1.76,sun,.95)
     })
   }
   for(let j=0;j<4;j++){
     const car=pos+7.7+j*7.11;
     if(car> -43&&car<59){
       if(abs(car)<25)track(car,()=>wagon(j));
       else track(car,()=>{
         box(0,.86,0,6.58,.655,3.07,black);
         box(0,1.18,0,6.58,.39,3.11,verm);
         box(0,2.485,0,6.262,2.25,2.852,j===3?'#712235':blue);
         box(0,3.73,0,6.21,.19,2.68,snow)
       })
     }
   }
   if(pos<24&&pos> -39){
     for(let n=0;n<(low?10:22);n++){
       const age=(n/(low?10:22)+t*.725)%1;
       const s=pos+.83+age*15;
       track(s,()=>{
         const y=4.29+3.85*age+.34*age*sin(n*1.7+t*2.3);
         const z=.43*sin(n*4.3+t)*age;
         puff(0,y,z,.592+age*1.44,n%3?'#93abc5':'#dae9f4',.55*(1-age),1.19)
       })
     }
     track(pos,()=>{
       for(let n=0;n<(low?6:13);n++){
         const age=(n/(low?6:13)+t*1.83)%1;
         puff(-4.88+age*8.5,.33+age*(.93+.47*sin(11*n)),1.47+age*1.54,.33+.98*age,snow,(.63+.15*hit)*(1-age),.81)
       }
     })
   }
 }
};
})(globalThis);
