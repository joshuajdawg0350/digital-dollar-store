/* Brick Bot Beef 3: twelve new Super Hypers and the shots that film them. */
(function(host){
'use strict';
// [sound style, name, seconds]
const {list,tracks:T,shots:S}=host.brickMoves;
host.finalShots=S;
const F=host.Finals;
F.newFrom=F.list.length;F.list.push(...list);host.addTracks(T);F.extra=T;
// Everyday grabs use the same rig, so the hands stay on him all the way down.
F.grabTrack=F.list.length;
host.addTracks([
 [[.18,'lift',.9,'scoop',0,.1,0,-.45,0,.2,-.04,0,0],[.50,'',0,'hoist',0,.1,0,-1.1,0,3.9,-.2,0,.4],[.68,'',0,'hold',0,.15,0,-1.05,0,4.1,-.22,0,0,.5],[1,'',0,'press',0,.5,0,.15,0,0,-.25,.2,.2,1.7]],
 [[.18,'lift',.9,'scoop',0,.1,0,-.45,0,.2,-.04,0,0],[.45,'',0,'hold',0,0,.45,.15,0,1.1,-.25,0,.1],[.82,'',0,'hold',0,0,1.6,.3,0,1.7,-.25,0,.1,1.2],[1,'',0,'hoist',0,.1,2,1.3,0,0,-.25,0,.7,1.3]],
 [[.18,'lift',.9,'scoop',0,.1,0,-.45,0,.3,-.06,0,0],[.48,'',0,'hoist',0,.1,0,-.75,0,2.2,-.5,0,.6],[.64,'',0,'hold',0,.1,0,-.75,.05,2,-.5,0,0,.5],[1,'',0,'hold',0,.2,0,-.75,0,0,-.5,1.9,1.2,1.7]],
 [[.20,'lift',1,'rise',0,.2,0,-.2,0,.7,0,0,.1],[.52,'',0,'rise',0,.2,0,-.2,0,2.8,.02,0,0],[.70,'',0,'rise',0,.2,0,-.2,0,2.9,.02,0,0,.5],[1,'',0,'press',0,.6,0,.15,0,0,-.25,.1,.1,1.7]]
]);
// What each pair of hands is doing, in plain words.
F.words={rise:'Uppercut',cross:'Straight punch',hook:'Big hook',elbow:'Elbow smash',axe:'Double axe handle',jab:'Jab',rush:'Shoulder charge',clamp:'One-hand grab'};
F.calls={};host.brickMoves.calls.forEach((c,i)=>F.calls[F.newFrom+i]=c);
// Read the fight first: no spinning lens, few cuts, both bodies and all four
// hands in frame, and never a straight-down angle that hides the arms.
for(let n=0;n<S.length;n++){
 const keep=[];
 for(const k of S[n]){const last=keep[keep.length-1];if(last&&k[0]-last[0]<.13&&k[0]<.9)continue;keep.push(k)}
 for(const k of keep){
  if(k[1]>34){k[1]=26;if(k[6])k[6].p=14}
  k[2]=Math.max(-34,Math.min(34,k[2]));k[3]=Math.min(54,k[3]);k[5]=0;
  if(k[6]){if(k[6].r)k[6].r*=.3;if(k[6].o)k[6].o=Math.max(-38,Math.min(38,k[6].o))}
 }
 S[n]=keep
}
host.finalShots=S;
// Each fighter owns a signature. Anyone else's comes up as the armor allows.
F.signature={0:14+7-3,1:12,2:13,3:17,4:11,5:16,6:14,7:19,8:20,9:20,10:17,11:15,12:14,13:21,14:16,15:22};
Object.assign(F.signature,{3:23,10:24,4:25});
F.signature[0]=18;
let bag=[];
F.choose=w=>{
 if(Math.random()<.42&&F.signature[w.id])return F.signature[w.id];
 if(!bag.length)bag=Array.from({length:list.length},(_,i)=>i+F.newFrom).sort(()=>Math.random()-.5);
 return bag.pop()
};
})(window);
