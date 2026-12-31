/* Magma Jacks. The ram heads follow the fight's hydraulic circuit.
   A trolley delivers molten plastic from the back furnace to the casting bed. */
(function(host){
'use strict';
const {PI,sin,cos,min,max,abs,floor}=Math;
const iron='#302731',brass='#b2651d',gold='#ffaf14',yellow='#ffd445',rust='#90401c',
 orange='#ff5100',heat='#ffac14',lime='#fff398',chrome='#b9bdc9',steel='#565966',
 black='#16121f',red='#b3320d',pipe='#838695',ash='#644241';
const frac=n=>n-floor(n);
host.liveSets[1]=function(g,t,hit,battle){
 const {group,box,beam,brick,cyl,light,line,face,puff,low}=g;
 const kick=hit*sin(23*t);
 // Columns, concentric collars and sliding chrome pistons.
 function press(side){
   const target=battle.terrain.heights[side===1?1:0];
   const y=.55+.91*target+1.64*sin(t*1.21+side*1.21)+kick*.15;
   const x=side*(side===1?8.92:8.29),z=side<0?-6.78:-8.26;
   group(x,0,z,0,-side*.19,0,()=>{
     cyl(0,-8.25,0,1.66,10.1,iron,'y',18);
     for(let i=0;i<5;i++){
       const h=-7.6+i*1.23;
       cyl(0,h,0,1.72,.17,i%2?rust:gold,'y',16);
       if(!low)cyl(0,h-.17,0,1.68,.086,orange,'y',16,.86)
     }
     cyl(0,-3,0,1.88,.56,steel,'y',18);
     cyl(0,-2.67,0,1.51,.17,brass,'y',18);
     cyl(0,-2.54,0,1.31,.115,black,'y',18);
     cyl(0,(y-3.32)*.5,0,1.03,y+1.52,chrome,'y',low?16:26);
     for(let d of [-1,1]){
       cyl(d*1.31,(y-3.06)*.5,.37,.182,y+1.47,steel);
       cyl(d*1.31,-2.5,.37,.25,.28,black);
       cyl(d*1.31,y-1.05,.37,.238,.62,gold);
       const bx=d*2.33;
       box(bx,-5.23,-1.46,.66,17.6,.66,iron);
       for(let j=0;j<4;j++){
         box(bx,-5+j*2.35,-1.46,.77,.37,.77,steel);
         box(bx,-5.23+j*2.35,-1.07,.44,.067,.05,orange,.8)
       }
       for(let j=0;j<4;j++){
         const q=frac(t*.78+j*.25);
         puff(1.51*d+d*q*.45,-2.39+q*(1.3+target*.83),.61,.15+q*.6,'#ffb271',(.37+.2*hit)*(1-q),1.64)
       }
     }
     group(0,y,0,0,0,0,()=>{
       cyl(0,-1.04,0,1.21,.29,iron,'y',16);
       cyl(0,-.84,0,1.48,.14,heat,'y',16,.55);
       cyl(0,-.66,0,1.71,.33,steel,'y',16);
       box(0,-.32,0,4.64,.54,3.46,black);
       box(0,.028,0,5.1,.22,3.76,brass);
       for(let j=-2;j<=2;j++)brick(j, .267,0,.97,.25,3.73,j===0?yellow:gold,low?1:2,low?1:3);
       for(let d of [-1,1]){
         box(1.82*d,-.303,1.78,1.14,.29,.19,steel);
         box(1.82*d,-.27,1.893,.91,.112,.07,lime,.96);
         light(1.82*d,-.27,1.95,1.23,orange,.52);
         for(let j=0;j<4;j++){
           const x=d*(.18+j*.32);beam(x,.12,1.905,x+.16,.38,1.905,.143,iron)
         }
         for(let j=0;j<3;j++){
           const z=1.48-j*1.5;
           box(d*2.31,.746,z,.114,.81,.124,steel)
         }
         beam(d*2.31,1.15,-1.54,d*2.31,1.15,1.54,.124,gold)
       }
     })
   })
 }
 press(-1);press(1);
 // A conveyor of glowing ingots feeding the two end presses.
 group(0,-1.69,-13.8,0,.17,0,()=>{
   for(const d of [-1,1]){
     box(0,0,d,33,.39,.34,iron);
     box(0,.23,d,33,.12,.39,gold);
     box(0,-.74,d,33,.15,.23,steel);
     for(let i=-5;i<6;i++)beam(i*3,-.68,d,i*3+1.54,.12,d,.18,rust)
   }
   for(let j=-4;j<5;j++){
     box(j*3.66,-5.9,0,.92,10.97,1.98,iron);
     for(let n=0;n<3;n++)box(j*3.66,-1.28-n*1.29,0,1.36,.21,2.38,n===0?brass:steel);
     beam(j*3.66-.27,-1.55,1,j*3.66-1.51,-.24,1,.28,black);
     beam(j*3.66+.27,-1.55,1,j*3.66+1.51,-.24,1,.28,black);
     puff(j*3.66,-4.84,0,2.11,orange,.88,.41)
   }
   for(let j=0;j<12;j++){
     const x=32*(frac(t*.088+j/12)-.5);
     box(x,.42,0,2.31,.24,1.84,black);
     box(x,.81,0,1.96,.55,1.48,red,.84);
     box(x,1.118,0,1.93,.082,1.46,heat,1.38);
     puff(x,1.12,.78,1.8,orange,.62,.78)
   }
 });
 // Rail, drive wheels and a suspended crucible. The pivot rides with the trolley.
 const phase=.87*t,travel=sin(phase),cart=6.25*travel;
 group(0,8.92,-9.95,0,-.14,0,()=>{
   for(let z of [-.62,.62]){
     box(0,.53,z,37,.37,.4,brass);
     box(0,-.38,z,37,.25,.44,gold);
     for(let j=-8;j<8;j++)beam(2*j,-.32,z,2*j+1.95,.51,z,.165,iron)
   }
   for(let j=-5;j<=5;j++){
     box(j*3.12,.08,.62,.245,1.22,.56,iron);
     box(j*3.12,-.53,.84,.17,.11,.16,heat,.98);
     light(j*3.12,-.55,1.01,.65,orange,.7)
   }
   group(cart,-.55,0,0,0,0,()=>{
     box(0,-.37,0,2.95,.72,1.98,black);
     brick(0,-.51,1,2.15,.45,.31,gold,4,1);
     for(let d of [-1,1]){
       cyl(d*1.1,.064,.91,.38,.44,steel,'z');
       cyl(d*1.1,.064,1.15,.21,.13,black,'z');
       box(d*1.24,-.67,1,.27,.11,.09,orange,1);
       light(d*1.24,-.65,1.1,.54,orange,.84)
     }
     const drop=2.36+.64*sin(t*1.74)+.08*kick;
     group(0,-.56,0,0,0,.116*travel+.046*sin(2.63*t)+kick*.08,()=>{
       for(const d of [-1,1]){
         beam(d*.61,0,.13,d*.93,-drop,.13,.106,iron);
         beam(d*.73,0,-.38,d*.93,-drop,.13,.075,pipe);
         box(d*.96,-drop,.13,.22,.76,.48,black);
         cyl(d*.96,-drop,.13,.2,.65,chrome,'x')
       }
       const pour=max(0,(cos(phase*2)-.16)/.84);
       group(0,-drop,.13,pour*1.02,.23,-.04,()=>{
         cyl(0,-.07,0,.847,1.42,rust,'y',14);
         cyl(0,-.25,0,.867,.59,iron,'y',14);
         for(let h of [-.66,.29,.61])cyl(0,h,0,.92,.149,brass,'y',14);
         cyl(0,.705,0,.76,.079,heat,'y',16,1.5);
         light(0,.81,.08,2.13,orange,.86);
         for(let j=0;j<6;j++){
           const a=j*PI/6;
           box(.87*cos(a),-.22,.87*sin(a),.105,.265,.105,heat,.79)
         }
       });
       const width=max(0,pour-.2);
       if(width>0){
         for(let n=0;n<(low?5:10);n++){
           const x=.157*sin(30*n),z=.932+.095*cos(n*2.4),h=.63-.73*pour;
           const q=frac(n*.618+t*.95);
           const reach=4.15*width*(.9+.16*sin(n*6.47+11*t));
           line(x,h,z,x+.12*sin(2*n+t),h-reach,z+.21,width*.187,n%3?orange:lime,.87);
           const y=h-reach-.31-5.7*q*q;
           line(x+.12*sin(n),y,z+.2,x+.1*cos(n),y-.28*q-.1,z+.23,.071,heat,.92);
           light(x,y,z+.295,.33,orange,.85)
         }
       }
     })
   })
 });
 // Glowing lower pool and burst vents, visible when the camera looks down.

 for(let j=0;j<(low?19:42);j++){
   const x=43*(frac(j*.7628+t*.044)-.5),z=-5-12*frac(j*.19827);
   box(x,-6.58+.08*sin(4*t+j),z,.67+.42*cos(j),.125,.37,j%3?rust:iron,.28);
   if(j%3===0)puff(x,-6.34,z,2.64,orange,.93,.66)
 }
 for(let d of [-1,1])for(let n=0;n<(low?11:27);n++){
   const age=frac(n*.2876+t*(.26+.14*frac(n*.121)));
   const x=(1.8+9.28*frac(n*.772))*d+.51*sin(3*t+n),y=-4.7+age*(12+hit),z=-4.21-2.67*frac(.232*n);
   line(x,y,z,x+.03,y+.06+.22*frac(n*.341),z,.045,n%3?heat:lime,1-age);
   if(n%3===0)light(x,y,z,.38,orange,.74*(1-age))
 }
};
})(globalThis);
