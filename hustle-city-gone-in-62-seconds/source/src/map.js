// Coordinates in metres. The city, traffic, GPS and mission planner share one road graph.
const avenues=[-510,-308,-151,0,139,319,510],streets=[-512,-307,-149,0,174,300,512];
const northNames=['West Breakwater','Kiln Avenue','Spoke Street','Crown Run','Marquee Way','Piston Road','East Breakwater'];
const eastNames=['North Express','Foundry Row','Slipstream','Market Row','Champion Drive','Starter Quay','South Express'];
const node=(i,j)=>nodes[j*7+i],nodes=[],roads=[],lots=[],structures=[];
const point=(x,z)=>Ci(x,0,z),lerp=(a,b,f)=>a+(b-a)*f;
function district(p){if(ot(p.x)>540||ot(p.z)>540)return p.z>560&&p.x>40?'Harbor Span':'Route 62';return p.z>295?'Starter Quay':p.z< -295?'North Works':p.x< -190?'Kiln District':p.x>205?'Marquee Hills':'Crown Center'}
for(let z of streets)for(let x of avenues){
 const q=point(x,z);q.adj=[];q.id=nodes.length;nodes.push(q)
}
function connect(a,b,width,name,cut=false){
 const length=Un(a,b),angle=hi(b.x-a.x,b.z-a.z),d={a,b,length,width,name,angle,cut};
 a.adj.push({to:b,length});b.adj.push({to:a,length});roads.push(d)
}
const widthAt=i=>i===0||i===6?34:i===3?30:i===2||i===4?16:23;
for(let j=0;j<=6;j++)for(let i=0;i<=6;i++){
 if(i<6)connect(node(i,j),node(i+1,j),widthAt(j),eastNames[j]);
 if(j<6)connect(node(i,j),node(i,j+1),widthAt(i),northNames[i])
}
const cuts=[[0,1,1,0,'Glass Cut'],[5,0,6,1,'The Slingshot'],[6,5,5,6,'East Chute'],[1,6,0,5,'Anchor Bend'],[1,2,2,3,'Kiln Alley'],[4,4,5,3,'Marquee Pass'],[3,1,4,2,'Spiral Link'],[2,4,3,5,'Service Cut']];
// ---- ROUTE 62. A rounded loop outside the grid. Every quarter runs from a gate
// to the next one: straight, 240 m radius sweeper, straight. Total 5.19 km.
const loop62={half:700,r:240,c:460,width:32,quarter:460*2+240*Ke/2,steps:24};
loop62.length=loop62.quarter*4;
// Position and heading at distance q from the north gate, clockwise (east first).
function loopAt(q,off=0){
 const L=loop62,Q=L.quarter;q=((q%L.length)+L.length)%L.length;
 const side=Math.floor(q/Q),f=q-side*Q;let x,z,a;
 if(f<L.c){x=f;z=-L.half;a=0}
 else if(f<L.c+L.r*Ke/2){a=(f-L.c)/L.r;x=L.c+L.r*ze(a);z=-L.c-L.r*wt(a)}
 else{x=L.half;z=-L.c+f-L.c-L.r*Ke/2;a=Ke/2}
 x+=ze(a)*off;z-=wt(a)*off;                 // outward normal
 let dx=wt(a),dz=ze(a);
 for(let i=0;i<side;i++){[x,z]=[-z,x];[dx,dz]=[-dz,dx]}
 return {x,z,dx,dz,y:loopHeight(q)}
}
// Inverse: distance along the loop and signed offset (+ is outward).
function loopNear(px,pz){
 const L=loop62,Q=L.quarter;let side=0,x=px,z=pz;
 while(side<4&&!(-z>=ot(x)-1e-6)){[x,z]=[z,-x];side++}
 if(side===4)side=0;
 let f,off;
 if(x<0){                                   // belongs to the end of the previous quarter
   side=(side+3)%4;[x,z]=[-z,x];
   if(z<=-L.c){const a=hi(x-L.c,-z-L.c);f=L.c+L.r*a;off=Hi(x-L.c,-z-L.c)-L.r}
   else{f=L.c+L.r*Ke/2+z+L.c;off=x-L.half}
 }else if(x<=L.c){f=x;off=-z-L.half}
 else{const a=hi(x-L.c,-z-L.c);f=L.c+L.r*a;off=Hi(x-L.c,-z-L.c)-L.r}
 return {q:side*Q+f,off}
}
const ease=(a,b,x)=>{const t=Dt((x-a)/(b-a),0,1);return t*t*t*(t*(6*t-15)+10)};
// Elevation profile in metres. Gates and yards stay level. The south-east leg is the
// Harbor Span, the north has a long hill, the west has three crests that unload the car.
function loopHeight(q){
 const Q=loop62.quarter,L=loop62.length;q=((q%L)+L)%L;
 const hill=(a,b,h,ramp=.42)=>q>a&&q<b?h*ease(0,ramp,(q-a)/(b-a))*ease(0,ramp,(b-q)/(b-a)):0;
 return hill(230,1050,13)+hill(Q+90,Q+520,6)+hill(2*Q-440,2*Q-60,15,.40)
  +hill(2*Q+430,2*Q+820,8)+hill(3*Q+110,3*Q+290,4.6,.5)+hill(3*Q+310,3*Q+490,5.2,.5)+hill(3*Q+520,3*Q+900,9)+hill(4*Q-360,4*Q-170,4.8,.5)
}
const loopNodes=[];
for(let i=0;i<4*loop62.steps;i++){
 const p=loopAt(i*loop62.quarter/loop62.steps),q=point(p.x,p.z);q.adj=[];q.id=nodes.length;q.loop=true;nodes.push(q);loopNodes.push(q)
}
for(let i=0;i<loopNodes.length;i++){
 connect(loopNodes[i],loopNodes[(i+1)%loopNodes.length],loop62.width,'Route 62');roads.at(-1).loop=true
}
const gateRoads=[[3,0,0],[6,3,1],[3,6,2],[0,3,3]].map(([i,j,k],n)=>{
 connect(node(i,j),loopNodes[k*loop62.steps],24,['North Gate','Marquee Gate','Harbor Gate','Kiln Gate'][n]);roads.at(-1).gate=true;return roads.at(-1)
});
for(const [a,b,c,d,name] of cuts)connect(node(a,b),node(c,d),name.includes('Cut')||name.includes('Alley')?11:22,name,true);
function projectRoad(p,r){
 const f=Dt(((p.x-r.a.x)*(r.b.x-r.a.x)+(p.z-r.a.z)*(r.b.z-r.a.z))/(r.length*r.length),0,1);
 return {p:r.a.clone().lerp(r.b,f),f,r}
}
function snap(p){
 let best=Infinity,q;
 for(const r of roads){
   const a=projectRoad(p,r),dist=Un(p,a.p);
   if(dist<best){best=dist;q=a}
 }
 return q
}
const cost=nodes.map(a=>nodes.map(b=>a===b?0:Infinity)),nextHop=nodes.map(a=>nodes.map(()=>-1));
for(let a of nodes)for(let {to,length} of a.adj){cost[a.id][to.id]=length;nextHop[a.id][to.id]=to.id}
const count=nodes.length;
for(let k=0;k<count;k++)for(let i=0;i<count;i++)for(let j=0;j<count;j++){
 const via=cost[i][k]+cost[k][j];
 if(cost[i][j]>via+.01){cost[i][j]=via;nextHop[i][j]=nextHop[i][k]}
}
function pathTo(p,g){
 const a=snap(p),b=snap(g);
 if(Un(p,g)<23)return [p.clone(),g.clone()];
 let path=[p.clone(),a.p];
 if(a.r!==b.r){
   let best=Infinity,from,to;
   for(let u of [a.r.a,a.r.b])for(let v of [b.r.a,b.r.b]){
     const d=Un(a.p,u)+cost[u.id][v.id]+Un(b.p,v);
     if(d<best){best=d;from=u;to=v}
   }
   for(let i=0;i<count;i++){
     path.push(from);if(from===to)break;from=nodes[nextHop[from.id][to.id]]
   }
 }
 path.push(b.p,g.clone());
 while(path.length>2&&Un(p,path[1])<11)path.splice(1,1);
 // Smooth the turn-in and turn-out at driveways.
 if(path.length>2&&Un(path.at(-2),g)<31){
    const last=path.at(-2),prev=path.at(-3);
    last.lerp(prev,jt(.7,4/(Un(last,prev)||1)))
 }
 return path
}
const distPath=path=>path.reduce((v,p,i)=>i?v+Un(p,path[i-1]):0,0);
const atPath=(path,m)=>{for(let i=1;i<path.length;i++){const n=Un(path[i-1],path[i]);if(m<n)return path[i-1].clone().lerp(path[i],m/n);m-=n}return path.at(-1).clone()};
const yards=[
 {label:'J AUTO',i:2,j:3,side:1,color:0x4affa9},
 {label:'NIGHT SHIFT',i:4,j:1,side:-1,color:0x56dcff},
 {label:'ANCHOR MOTORS',i:4,j:5,side:1,color:0xffba44},
 {label:'ROUTE 62 MOTORS',x:118,edge:-684-32,side:-1,color:0xff5f7c},
 {label:'PIER 62',x:-150,edge:684+32,side:1,color:0x9d8bff}
];
for(let d of yards){
 if(d.edge)d.z=d.edge+d.side*14;
 else{d.x=(avenues[d.i]+avenues[d.i+1])*.5;d.z=streets[d.j]+d.side*(widthAt(d.j)*.5+14)}
 d.p=point(d.x,d.z);d.gate=point(d.x,d.z-d.side*11);
}
const roster=[
 // Story code, body, finish, pickup avenue, block, side, receiver, pursuit, location, tip
 ['Firefly','Torque',0xff5a12,3,3,1,1,1,'SPARK DETAIL','First name on the list is a Charger. Orange, fresh off the wash, keys in the office.'],
 ['Lagoon','Estate',0x0f98a6,2,1,-1,3,1,'TIDAL GLASS','The night crew left a wagon by the glassworks. North Gate, then Route 62.'],
 ['Mercury','Regent',0x9ea7b0,5,4,1,1,1,'AZURE HOTEL','Pull the silver sedan off the hotel forecourt before the valet returns.'],
 ['Juno','Pickup',0x96402c,1,3,1,1,1,'KILN SUPPLY','That truck carries our lift parts. Bring the whole truck.'],
 ['Phantom','Sovereign',0xcfcbe0,4,0,1,2,2,'GHOST AUDIO','The alarm is wired straight to dispatch. Build a gap on Crown Run.'],
 ['Yellowjack','Cab',0xffba18,3,2,-1,3,1,'FLASH CAB CO','The cab company keeps two sets of keys. We only need one.'],
 ['Atlas','Summit',0x2f5c50,1,0,1,2,2,'ATLAS CRANES','A tall truck needs a wide turn. Give it room at the gate.'],
 ['Mercy','Lowline',0x6a0f38,4,3,-1,4,2,'THE MARQUEE','The band is still inside. Their driver left the sixty-four out back, sitting low.'],
 ['Halo','Pulse',0xff4fa0,2,5,-1,1,1,'HALO ARCADE','Small hatch. Tight alleys. Lose the cruiser between the warehouses.'],
 ['Vega','Coyote',0x1238a8,5,1,1,3,2,'VECTOR TRACK','The track marshal wants his coupe back. Beat him to the freeway.'],
 ['Cinder','Fang',0xb61e17,1,1,1,2,2,'EMBER CUSTOMS','Engine in the middle, nose on the floor. Let off the gas before you turn.'],
 ['Nova','Van',0x3a1f7a,4,2,1,4,2,'NOVA SOUND','The van holds the master tapes. Keep the doors straight.'],
 ['Violet','Kaido',0x7a1fa8,3,5,1,1,2,'VIOLET PIER','Security saw the crew. Take Crown Run north and keep it lit.'],
 ['Comet','Classic',0xb07c1e,2,0,-1,2,2,'APEX DYNO','A sixty-nine Charger, fresh off the rollers. The tail steps out, so be gentle.'],
 ['Jade','Baron',0x6fae92,5,2,1,3,2,'JADE TOWER','The owner bought the whole block. He forgot the back exit.'],
 ['Jet','Turbine',0x2c333c,1,4,-1,3,3,'TURBINE CLUB','The record car. Fastest thing on the list, fast response to match. Use the freeway and outrun them.'],
 ['Bishop','Limo',0xf4e3bb,3,0,-1,2,2,'CROWN RESERVE','The vault stays shut tonight. We came for the limousine outside.'],
 ['Raven','Patrol',0x112030,4,5,-1,3,3,'RAVEN IMPOUND','Pull the interceptor from the pound. The whole shift will follow.'],
 ['Pearl','Speedster',0xe4dfd6,2,3,-1,3,2,'PEARL AUCTION','The hammer just fell. It is an open car, so keep your head down.'],
 ['Roxy','Starfin',0xca2344,5,5,-1,3,3,'ROXY DRIVE IN','The last movie is over. Take the fins.'],
 ['Falcon','Baja',0xc2a270,3,1,-1,4,3,'FALCON HAULAGE','Long-travel truck. It will take a jump the others will not.'],
 ['Echo','Rally',0x2a9df0,1,5,1,3,3,'ECHO TERMINAL','A spotter called it in. Break sight behind the loading sheds.'],
 ['Midnight','Fastback',0x0b1140,5,0,-1,4,3,'MIDNIGHT MOTORS','The shop put a tracker in the two-door Charger. Take the Harbor Gate to Pier 62.'],
 ['Venom','Venom',0x5cb81c,3,4,1,3,3,'VIPER RACING','Ten cylinders and no manners. One more key before Eleanor. Keep the patrol off your bumper.'],
 ['Eleanor','Demon',0x020204,2,2,-1,4,3,'BLACK DIAMOND','The last name on the list. Bring Eleanor home and keep the keys.']
];
const siteExtra={'FLASH CAB CO':['Cab','Cab'],'RAVEN IMPOUND':['Estate','Pulse'],'PEARL AUCTION':['Sovereign','Classic'],'MIDNIGHT MOTORS':['Fastback','Regent'],'FALCON HAULAGE':['Pickup','Van'],'VECTOR TRACK':['Fang','Rally'],'VIPER RACING':['Coyote','Kaido'],'ROXY DRIVE IN':['Classic','Lowline'],'AZURE HOTEL':['Limo','Speedster'],'KILN SUPPLY':['Van'],'APEX DYNO':['Coyote'],'EMBER CUSTOMS':['Lowline'],'SPARK DETAIL':['Baron']};
const jobs=roster.map(([name,kind,paint,i,j,side,drop,heat,site,tip],id)=>{
 let x=avenues[i]+side*(widthAt(i)/2+9),z=lerp(streets[j],streets[j+1],.5);
 heat=[1,1,1,1,1,2,2,2,2,2,3,2,3,2,3,3,3,4,3,4,3,4,4,4,5][id];
 let job={name,kind,paint,i,j,side,drop,heat,site,tip,id,p:point(x,z),yard:yards[drop]};
 lots.push(job);return job
});
const solid=(x,z,w,d,h,kind='masonry')=>{
 const q=crashBox(x,z,w/2,d/2,kind);q.top=h;blocks.push(q);return q
};
// Perimeter wall with four gates, then the loop barriers as short rotated boxes.
const gap=13.5;
for(let d of [-1,1])for(let e of [-1,1]){
 solid(530*d,e*(gap+532)/2,1,532-gap,60,'rail').low=true;solid(e*(gap+532)/2,532*d,532-gap,1,60,'rail').low=true;
}
const barriers=[];
function barrier(ax,az,bx,bz){
 const l=Hi(bx-ax,bz-az),a=hi(bx-ax,bz-az),q=crashBox((ax+bx)/2,(az+bz)/2,.32,l/2,'rail');
 q.low=true;q.sn=ze(a);q.cs=wt(a);q.top=60;q.angle=a;q.length=l;blocks.push(q);barriers.push(q)
}
for(const g of gateRoads){
 const p=g.a,q=g.b,l=g.length,nx=-(q.z-p.z)/l,nz=(q.x-p.x)/l;
 for(const s of [-1,1])barrier(lerp(p.x,q.x,20/l)+nx*gap*s,lerp(p.z,q.z,20/l)+nz*gap*s,lerp(p.x,q.x,(l-16)/l)+nx*gap*s,lerp(p.z,q.z,(l-16)/l)+nz*gap*s)
}
for(let i=0,n=216,step=loop62.length/216;i<n;i++)for(const s of [-1,1]){
 const a=loopAt(i*step,s*16.4),b=loopAt((i+1)*step,s*16.4),mx=(a.x+b.x)/2,mz=(a.z+b.z)/2;
 if(s<0&&(ot(mx)<22||ot(mz)<22)){
   // Close the gap exactly to the gate walls.
   for(const e of [-1,1])if(i%54===0||i%54===53){const k=ot(mx)<22;const near=loopAt(Math.round((i*step)/loop62.quarter)*loop62.quarter+e*gap,s*16.4),far=loopAt(Math.round((i*step)/loop62.quarter)*loop62.quarter+e*step,s*16.4);if(e===(i%54===0?1:-1))barrier(near.x,near.z,far.x,far.z)}
   continue
 }
 if(s>0&&yards.some(d=>d.edge&&Math.sign(d.edge)===Math.sign(mz)&&ot(mz)>690&&ot(mx-d.x)<step))continue;
 barrier(a.x,a.z,b.x,b.z)
}
// Side walls that funnel into the two freeway bays.
for(const d of yards)if(d.edge){
 const y=Math.sign(d.edge)*716.4;let xs=[];
 for(const b of barriers)if(ot(b.z-y)<1)xs.push(b.x-b.length/2,b.x+b.length/2);
 const left=lt(...xs.filter(v=>v<d.x)),right=jt(...xs.filter(v=>v>d.x));
 if(left<d.x-12)barrier(left,y,d.x-12,y);if(right>d.x+12)barrier(d.x+12,y,right,y)
}
// Stunt ramps. Each one is a wedge on an avenue shoulder or a pier: x,z, heading, width, run, height.
const ramps=[];
function ramp(x,z,angle,w=6,l=13,h=2.1){
 const r={x,z,angle,sn:ze(angle),cs:wt(angle),w:w/2,l,h};ramps.push(r);
 for(const e of [-1,1]){const q=crashBox(x+e*(r.w+.1)*r.cs-r.l*.5*r.sn,z-e*(r.w+.1)*r.sn-r.l*.5*r.cs,.09,r.l/2,'steel');q.sn=r.sn;q.cs=r.cs;q.top=1.1;q.low=true;blocks.push(q)}
 const q=crashBox(x-r.l*r.sn,z-r.l*r.cs,r.w,.08,'steel');q.sn=r.sn;q.cs=r.cs;q.top=1.1;q.low=true;blocks.push(q)
}
for(const [x,z,a] of [[522,-70,0],[522,240,Ke],[-522,90,Ke],[-522,-230,0],[60,-524,Ke/2],[-230,524,-Ke/2]])ramp(x,z,a);
function groundAt(x,z){
 if(ot(x)<534&&ot(z)<534){
   for(const r of ramps){
     const dx=x-r.x,dz=z-r.z;if(ot(dx)>14||ot(dz)>14)continue;
     const side=dx*r.cs-dz*r.sn,run=-(dx*r.sn+dz*r.cs);      // run grows along the heading (-Z forward)
     if(ot(side)<r.w&&run>0&&run<r.l){const t=run/r.l;return r.h*t*t*(1.6-.6*t)}
   }
   return 0
 }
 const n=loopNear(x,z);return ot(n.off)<23?loopHeight(n.q):0
}
for(let yard of yards){
 let {x,z,side}=yard;
 for(let d of [-1,1])solid(x+d*10,z,4,22,7);
 solid(x,z+side*10,17,2,6)
}
const palette=[0xc9aa86,0x686e89,0x345771,0xb04936,0xb6976e,0x637977,0x526685,0xb57867];
function footprint(x,z,w,d,h,tag='',sign=1){
 if(x-w/2< -499||x+w/2>499||z-d/2< -500||z+d/2>500)return false;
 for(let r of roads){
   const near=projectRoad(point(x,z),r).p;
   if(Un(near,{x,z})<r.width*.5+2.7+(ot(w*wt(r.angle))+ot(d*ze(r.angle)))*.5)return false
 }
 for(let q of blocks)if(ot(q.x-x)<q.w+w/2+1.3&&ot(q.z-z)<q.h+d/2+1.3)return false;
 for(let q of lots)if(ot(q.p.x-x)<w/2+7&&ot(q.p.z-z)<d/2+13)return false;
 for(let r of ramps)if(ot(r.x-x)<w/2+16&&ot(r.z-z)<d/2+16)return false;
 for(let q of yards)if(ot(q.x-x)<w/2+17&&ot(q.z-z)<d/2+15)return false;
 const q=solid(x,z,w,d,h);q.tag=tag;q.face=sign;q.finish=Ii(Ai()*7);structures.push(q);return true
}
for(let q of jobs){
 q.building=footprint(q.p.x+q.side*18,q.p.z,17,31,7+q.id%3*2,q.site,q.side)
}
for(let i=0;i<6;i++)for(let j=0;j<6;j++){
 const x0=avenues[i]+widthAt(i)/2+4,x1=avenues[i+1]-widthAt(i+1)/2-4;
 const z0=streets[j]+widthAt(j)/2+4,z1=streets[j+1]-widthAt(j+1)/2-4;
 if(i===3&&j===2)continue;              // Crown Park
 const cols=lt(2,Math.floor((x1-x0)/39)),rows=lt(2,Math.floor((z1-z0)/40)),w=(x1-x0)/cols,d=(z1-z0)/rows;
 for(let a=0;a<cols;a++)for(let b=0;b<rows;b++){
   const x=x0+(a+.5)*w,z=z0+(b+.5)*d;
   if(Ai()<.12)continue;
   const downtown=Hi(x,z)<240;
   let h=7+Math.floor((downtown?Ai()**1.5*23:district({x,z})==='Marquee Hills'?Ai()*9:Ai()*4))*3.5;
   footprint(x,z,w-5-Ai()*7,d-5-Ai()*8,h)
 }
 // Infill: smaller buildings close the gaps the diagonals leave behind.
 for(let k=0;k<26;k++){const s=11+Ai()*8;footprint(lerp(x0+8,x1-8,Ai()),lerp(z0+8,z1-8,Ai()),s,11+Ai()*9,7+Math.floor(Ai()*4)*3.5)}
}
