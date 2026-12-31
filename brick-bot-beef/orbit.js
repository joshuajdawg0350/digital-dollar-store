/* Gravity Wheel. A spinning habitation ring, zero-g freight and two
   separate shuttle lanes. All dimensions are in arena world space. */
(function(host){
'use strict';
const {PI,sin,cos,tan,abs}=Math,TAU=2*PI;
const navy='#142945',shadow='#0c1831',frame='#455c7d',steel='#819fbe',ceramic='#c4d8eb';
const blue='#2556b5',amber='#ec8422',gold='#ffb738',ice='#a2fff9',ion='#17ebef';

function wheel(g,t,h){
  const {group,box,cyl,beam,light,puff}=g;
  const r=12.9,n=48,da=TAU/n,len=2*r*tan(da/2);
  const sweep=.13*t+.034*sin(.49*t);
  group(-.32,-5,-11.9,-.135,-.29,0,()=>{
    // The axle stays fixed as the segmented race passes it. Brake stacks
    // and tether pylons are carried by the rotating inner member.
    group(0,0,0,0,0,sweep,()=>{
      for(let i=0;i<n;i++){
        const bay=i%6,connector=!bay;
        const a=i*da,phase=a+sweep;
        // Skip lower bays well below even the high cameras on slow devices.
        if(g.low&&cos(phase)<-.63)continue;
        const pulse=Math.pow(.5+.5*cos(3*a+3.45*t),6);
        group(0,0,0,0,0,a,()=>{
          box(0,r,-.16,len*1.028,1.38,1.58,navy);
          box(0,r+.44,.15,len*1.019,.56,1.62,connector?blue:bay===3?steel:ceramic);
          box(0,r-.46,.09,len*.96,.30,1.62,connector?amber:frame);
          if(!g.low)box(0,r-.66,-.21,len*.942,.115,1.70,bay===3?blue:steel);
          if(connector){
            // Keyed bearing shoe with two exposed coupling studs.
            box(0,r,.82,.95,1.66,.54,blue);
            box(0,r+.52,1.12,.96,.22,.12,amber);
            for(const side of [-1,1]){
              cyl(side*.223,r-.24,1.17,.155,.17,steel,'z',8);
              if(!g.low)cyl(side*.223,r-.24,1.275,.093,.05,shadow,'z',8)
            }
            light(0,r+.51,1.26,.53,gold,.29+.27*sin(4*t+a)+h*.46)
          }else{
            const w=len*(bay===3?.53:.73);
            box(0,r-.065,.69,w,.17,.15,pulse>.55?ice:ion,.54+.38*pulse);
            if(!g.low||pulse>.52)puff(0,r-.065,.81,.83,ion,.22+.48*pulse+.18*h,.56);
            if(!g.low&&bay!==3){
              box(-.64,r+.43,1.015,.136,.46,.11,frame);
              cyl(.51,r+.43,1.035,.145,.155,ceramic,'z',8)
            }else if(bay===3){
              box(0,r+.44,1.027,.96,.20,.15,shadow);
              if(!g.low)for(let j=-1;j<=1;j++)box(.29*j,r+.44,1.13,.15,.108,.07,gold,.63)
            }
          }
        })
      }
      // Open trusses leave long sight lines through the middle of the wheel.
      for(let arm=0;arm<4;arm++)group(0,0,0,0,0,arm*PI/2,()=>{
        for(const d of [-1,1]){
          beam(d*.96,1.22,-.64,d*.35,12.27,-.64,.155,frame);
          if(!g.low)beam(d*1.15,1.23,-.92,d*.73,11.9,-.92,.067,steel)
        }
        for(let j=0;j<7;j++){
          const d=j%2?1:-1,y=1.69+j*1.41,w=.91-j*.08;
          beam(d*w,y,-.65,-d*(w-.08),y+1.41,-.65,.102,navy)
        }
        box(0,11.49,-.39,1.37,1.53,1.21,frame);
        box(0,11.55,.29,.86,1.45,.27,steel);
        box(0,11.13,.49,1.07,.27,.16,amber);
        if(!g.low)for(const d of [-1,1])cyl(d*.19,11.77,.49,.13,.18,ceramic,'z',8);
        if(arm%2===0){
          // Inspection carriage running along opposite spokes.
          const pos=6.61+3.33*sin(.84*t+arm);
          box(0,pos,-.43,1.5,1.01,.78,navy);
          box(0,pos,.04,1.14,.85,.33,blue);
          box(0,pos,.26,.74,.14,.11,ice,.93);
          light(0,pos,.32,.51,ion,.56)
        }
      });
      cyl(0,0,-.25,2.27,1.68,navy,'z',24);
      cyl(0,0,.67,1.92,.36,steel,'z',24);
      cyl(0,0,.96,1.7,.28,shadow,'z',24);
      for(let j=0;j<12;j++)group(0,0,0,0,0,j*TAU/12,()=>{
        box(0,1.43,1.18,.43,.27,.21,j%3?amber:gold,.62)
      })
    });
    cyl(0,0,1.15,1.18,.53,frame,'z',16);
    cyl(0,0,1.47,.75,.18,amber,'z',16,.79);
    light(0,0,1.64,1.83,'#ff9a27',.76+.17*cos(t*4)+.33*h)
  })
}

function shuttle(g,t,h,far){
  const {box,cyl,group,light,puff,line,face}=g;
  const clock=(t/(far?10.7:8.48)+(far?.678:.29))%1;
  const dir=far?-1:1,x=dir*(clock-.5)*(far?57:43);
  const drift=clock*TAU;
  const y=far?3.61+1.62*sin(drift+.81):5.36+1.03*sin(drift-.68);
  const z=far?-16.3+2.08*sin(drift):-6.68+1.08*cos(drift+.4);
  const paint=far?amber:blue,shine=far?'#ffb75e':'#36dfff';
  const tilt=.24*sin(drift*2.0)+.25,roll=.18*cos(drift);
  group(x,y,z,tilt,(far?PI:0)+.12*sin(drift),roll,()=>{
    box(-.12,0,0,1.99,.36,.62,frame);
    box(-.14,.19,0,1.57,.205,.59,ceramic);
    box(.82,-.02,0,.75,.28,.51,ceramic);
    box(1.23,-.03,0,.17,.14,.31,paint);
    box(.33,.32,0,.57,.21,.50,navy);
    box(.43,.35,0,.34,.114,.523,'#2d98c6',.31);
    cyl(-.29,.337,0,.128,.1,ceramic,'y',8);
    for(const side of [-1,1]){
      const q=side*.69;
      group(-.30,0,q*.68,0,-side*.37,0,()=>{
        box(0,0,0,.83,.14,.89,steel);
        box(-.1,.107,side*.14,.52,.11,.55,paint)
      });
      if(!g.low)face([[-.75,.07,q],[-.95,.58,q],[-.62,.50,q],[-.26,.07,q]],paint);
      cyl(-.43,.025,q,.168,1.08,ceramic,'x',8);
      cyl(-.91,.025,q,.197,.35,navy,'x',8);
      cyl(-1.12,.025,q,.141,.13,shine,'x',8,1);
      light(-1.21,.026,q,.59,shine,.83+.13*sin(t*34));
      puff(-1.56,.03,q,.86,shine,.47,.175);
      line(-1.13,.028,q,-2.17,.028,q,.048,ice,.74);
      if(!g.low)line(-2.16,.028,q,-3.86,-.01,q,.028,shine,.3)
    }
    light(1.29,0,0,.31,'#efffff',.64+h*.25)
  })
}
function freight(g,t,h,i){
  const {group,box,brick}=g;
  const d=i%2?1:-1,small=i===2,ph=i*2.69+t*.48;
  const x=d*((small?4.9:8.77)+.84*sin(ph)+h*.39);
  const y=(small?5.59:i===0?2.9:.57)+.92*cos(ph*.81)+h*.42;
  const z=(small?-13.4:-5.61)+.96*sin(ph*.53);
  group(x,y,z,.57*t+ph,.39*t+d,-.29*t+i+h*.27,()=>{
    brick(0,0,0,1.55,.77,.86,i===1?amber:ceramic,3,2);
    for(const v of [-1,1]){
      box(.54*v,0,0,.137,.86,.921,frame);
      box(0,-.036,v*.443,.70,.28,.068,navy);
      if(!g.low)box(.075,-.039,v*.485,.36,.078,.024,gold,.52)
    }
  })
}
host.liveSets[2]=function(g,t,hit,battle){
  wheel(g,t,hit);
  shuttle(g,t,hit,false);shuttle(g,t,hit,true);
  for(let i=0;i<(g.low?2:3);i++)freight(g,t,hit,i)
};
})(globalThis);
