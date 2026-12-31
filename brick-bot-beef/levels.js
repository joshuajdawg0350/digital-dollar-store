/* Each duel owns its moving arena. Physics, scenery and shadows all sample the
   same continuous cross-section. Distances are in combat-world units. */
(function(host){
'use strict';
const {sin,cos,abs,min,max,PI}=Math;
const names=['Skybreak','Magma Jacks','Gravity Wheel','Floodgates','Avalanche Express'];
const kinds=['bridge','piston','tilt','gate','container'];
const clamp=(v,a=0,b=1)=>max(a,min(b,v)),lerp=(a,b,t)=>a+(b-a)*t;
function smooth(t){t=clamp(t);return t*t*(3-2*t)}
function ramp(x,left,right){return smooth((x-left)/(right-left))}
const centers=[-6.4,-3.2,0,3.2,6.4];
const transition=1.09;
// Four samples across each visible deck panel. Both loose parts and planted
// feet query the same field, in the deck's unscaled coordinate system.
const density=8,mid=9*density,count=mid*2+1;
const speed=13.6,peak=.105,recovery=.38,crest=.145;
function sample(field,x){
  const u=clamp(mid+x*density,0,count-1),i=min(u|0,count-2);
  return lerp(field[i],field[i+1],u-i)
}
function terraces(x,heights){
  // Flat sections joined by short ramps. These are walkable in both directions.
  const j=clamp(Math.floor((x+6.4)/3.2),0,3);
  const edge=centers[j]+1.6;
  return lerp(heights[j],heights[j+1],ramp(x,edge-transition,edge+transition))
}
class ArenaTerrain {
  constructor(stage){
    this.stage=names[stage]?stage:0;this.scale=1;
    this.name=names[this.stage];this.time=0;this.last=-100;
    this.stack=[2,3,2,3,2];this.drained=[0,0,0,0,0];
    this.heights=[0,0,0,0,0];this.from=this.heights.slice();this.target=this.heights.slice();
    this.pulses=[];this.dents=new Float32Array(count);
    this.flex=new Float32Array(count);this.previous=new Float32Array(count);
    this.inverseStep=0;
    this.tick(0)
  }
  tick(dt){
    this.time+=dt;
    if(dt>0&&this.pulses.length)this.flexStep(dt);
    const t=this.time,age=t-this.last,id=this.stage,h=this.heights;
    // Use the actual pose at the instant of impact, so a second hit can
    // reverse a cylinder while it is returning to its normal cycle.
    if(id===0){
      const closing=ramp(age,2.27,3.86);
      const fall=clamp(age/.376)**2;
      h[0]=lerp(lerp(this.from[0],.10,fall),2.83,closing);
      h[1]=lerp(lerp(this.from[1],1.14,smooth(age/.48)),.57,closing)
    }else if(id===1){
      const cycle=sin(t*1.29)*1.19;
      for(let i=0;i<2;i++){
        const natural=1.84+(i?cycle:-cycle);
        const thrust=smooth(age/(this.target[i]<this.from[i]?.35:.48));
        h[i]=lerp(lerp(this.from[i],this.target[i],thrust),natural,ramp(age,1.06,2.32))
      }
    }else if(id===2){
      const swing=.95*sin(t*1.08+.33);
      h[0]=lerp(lerp(this.from[0],this.target[0],smooth(age/.49)),swing,ramp(age,.86,2.68))
    }else if(id===3){
      const refill=ramp(age,3.7,5.9);
      for(let i=0;i<5;i++){
        const rest=.8+.61*i;
        const surface=rest-.66*this.drained[i];
        h[i]=lerp(lerp(this.from[i],surface,smooth(age/.49)),rest,refill)
      }
      if(refill===1)this.drained.fill(0)
    }else{
      for(let i=0;i<5;i++){
        // Containers knocked off a train stay gone for the rest of the round.
        const target=.18+.91*this.stack[i];
        h[i]=lerp(this.from[i],target,clamp(age/.265)**2)
      }
    }
  }
  strike(x,force,direction,type){
    if(!Number.isFinite(x)||!Number.isFinite(force)||force<=0)return;
    const center=clamp(x/this.scale,-8.65,8.65),load=min(force,1.5);
    const yieldable=load>=.55&&(type==='grab'||type==='slam'||type==='finish'||type==='burst');
    const radius=1.02+.48*load;
    const lo=Math.ceil(mid+(center-radius)*density),hi=Math.floor(mid+(center+radius)*density);
    const first=max(0,lo),last=min(count-1,hi),span=last-first+1;
    const profile=new Float32Array(span*2);
    for(let i=0;i<span;i++){
      const j=i+first,f=smooth(1-abs((j-mid)/density-center)/radius);
      profile[i]=.24*load*f;
      if(!yieldable)continue;
      // Successive blows work-harden the same plate. Reserve its new set
      // now so overlapping waves cannot leave a sharp lip or a velocity jump.
      const depth=-this.dents[j],added=clamp(.08*load*f-.5*depth,0,.215-depth);
      this.dents[j]-=added;profile[span+i]=added
    }
    this.pulses.push({center,load,dir:Math.sign(direction)||0,time:this.time,first,span,profile})
  }
  flexStep(dt){
    const old=this.flex,field=this.previous;
    this.flex=field;this.previous=old;this.inverseStep=1/dt;
    field.set(this.dents);
    let kept=0;
    for(const p of this.pulses){
      const age=this.time-p.time;
      // Indent smoothly, then spring back to the yielded shape.
      if(age<recovery){
        const pressure=smooth(age/peak),elastic=1-ramp(age,peak,recovery);
        for(let i=0;i<p.span;i++){
          field[i+p.first]+=(p.profile[p.span+i]-pressure*p.profile[i])*elastic
        }
      }
      // A low ridge and its weaker trailing trough disperse toward the ends
      // of the deck. The forward wave carries slightly more of the momentum.
      if(age>=1.31)continue;
      this.pulses[kept++]=p;
      const reach=min(11.5,(age-crest+.108)*speed);
      if(reach<=.28)continue;
      const lo=max(0,Math.ceil(mid+(p.center-reach)*density));
      const hi=min(count-1,Math.floor(mid+(p.center+reach)*density));
      for(let j=lo;j<=hi;j++){
        const dx=(j-mid)/density-p.center,d=abs(dx),time=age-crest-d/speed;
        if(time>.30||d<=.28)continue;
        const wave=smooth(1-abs(time)/.108)-.28*smooth(1-abs(time-.155)/.145);
        const envelope=ramp(d,.28,1.63)*(1-smooth(d/11.5))*(1+.1*p.dir*Math.sign(dx));
        field[j]+=.095*p.load*wave*envelope
      }
    }
    this.pulses.length=kept;
    // Limit overlapping impacts without permanently lowering the supports.
    for(let j=0;j<count;j++)field[j]=clamp(field[j],-.48,.22)
  }
  flexVelocity(x){
    if(!this.pulses.length)return 0;
    const u=x/this.scale;
    return (sample(this.flex,u)-sample(this.previous,u))*this.inverseStep*this.scale
  }
  // Simulate mechanisms in deck coordinates and resolve collision in world coordinates.
  height(x){return this.localHeight(x/this.scale)*this.scale}
  localHeight(x){return this.mechanismHeight(x)+sample(this.flex,x)}
  mechanismHeight(x){
    const h=this.heights,r=abs(x);
    switch(this.stage){
      case 0:return lerp(h[0],h[1],ramp(r,2.11,5.04));
      case 1:return lerp(.118,h[x>=0?1:0],ramp(r,.38,3.94))-.075*ramp(r,6.7,8.5);
      case 2:{
        const u=clamp(x/7.95,-1.03,1.03);
        return .82+.92*u*u+h[0]*u
      }
      case 3:return terraces(x,h);
      default:return terraces(x,h)+.048*sin(this.time*6.15+x*.79)+.036*cos(this.time*3.55-x*.6)
    }
  }
  smash(x,energy){
    x/=this.scale;
    const id=this.stage,h=this.heights,age=this.time-this.last;
    if(energy<64||age<[3.36,.63,.69,.64,.51][id])return false;
    let dir=x<0?-1:1,section=clamp(Math.floor((x+8)/3.2),0,4);
    let cx=centers[section],width=3.15,drop=0,layers=1;
    switch(id){
      case 0:{
        // A hard throw at the outer support can snap the bridge too.
        if(abs(x)>4.8&&energy<180)return false;
        cx=0;section=0;width=5.2;drop=h[0]-.10;
        break
      }
      case 1:{
        section=x>=0?1:0;
        // A piston at its lower end stop has to rebound before another blow.
        if(h[section]<.40)return false;
        dir=section?1:-1;cx=dir*5.2;width=4.4;
        this.target[section]=.265;this.target[1-section]=3.38;
        drop=h[section]-this.target[section];break
      }
      case 2:{
        if(h[0]*dir< -1.43)return false;
        section=dir===1?1:0;cx=dir*5.95;width=4.62;
        this.target[0]=-dir*1.59;
        drop=(h[0]-this.target[0])*cx/7.95;
        break
      }
      case 3:{
        // Release one gate at a time. A fully open gate transfers pressure
        // to the nearest one that still has water behind it.
        let best=Infinity,found=-1;
        for(let i=0;i<5;i++){
          const distance=abs(x-centers[i]);
          if(this.drained[i]>=min(i+1,3)||distance>=best)continue;
          best=distance;found=i
        }
        if(found<0)return false;
        section=found;cx=centers[section];
        this.drained[section]++;
        drop=h[section]-(.8+.61*section-.66*this.drained[section]);break
      }
      default:{
        if(!this.stack[section])return false;
        layers=min(energy>=230?2:1,this.stack[section]);
        this.stack[section]-=layers;drop=.91*layers;break
      }
    }
    const y=this.localHeight(cx);
    this.from=h.slice();this.last=this.time;
    return {kind:kinds[id],x:cx,y,width,drop,energy,dir,section,layers,scale:this.scale}
  }
}
host.createTerrain=stage=>new ArenaTerrain(stage)
})(globalThis);
