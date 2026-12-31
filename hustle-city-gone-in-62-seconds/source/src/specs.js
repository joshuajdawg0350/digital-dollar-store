// Twenty-five models. Numbers are shape, not decoration: change one and the silhouette changes.
// belt: shoulder height along the car. front/topF/topR/rear: glasshouse corners. nose/tail: overhang past the arch.
const bodyBase={type:'sedan',minY:.185,w:.932,hipF:.030,hipR:.044,waist:.022,flare:0,tuck:.060,roll:.062,crease:.010,scallop:0,
 belt:[[-2.1,.905],[-1.35,.957],[-1.1,.957],[.6,.992],[1.45,1.08],[2.2,1.068]],
 nose:.55,noseN:2.75,tail:.53,tailN:3.3,lipF:.815,lipR:1.04,front:-1.10,rear:1.93,topF:-.40,topR:.83,roof:1.462,w0:.842,w1:.615,
 hoodArc:1.55,bulge:.030,peak:.018,doors:[[-1.0,.05],[.12,0],[1.015,-.22]],handles:[-.10,.80],glass:[[.018,.395],[.425,.68]],blink:[.80,.86],
 shape:(d,y,b,s)=>d<0?.030*b(y,.45,.12):.030*b(y,.52,.13),F:{lamps:[]},T:{loops:[]},kit:[]};
const chargerShape=(d,y,bump,smooth)=>d<0?.040*bump(y,.50,.10)+.030*bump(y,.20,.07)+.030*smooth(.64,.80,y)-.028*bump(y,.695,.045):.042*bump(y,.56,.13)-.030*bump(y,.885,.075)+.034*smooth(.96,1.02,y)-.02*smooth(.36,.2,y);
// A full-size four-door muscle sedan: the hood is a third of the car and nearly level, the nose is blunt,
// the cab sits back over the rear seat, the belt is high, and there are two doors a side.
const chargerBody={nose:.66,noseN:4.4,tail:.66,tailN:4.2,lipF:.895,lipR:1.075,front:-.84,topF:-.16,topR:1.24,rear:1.80,arcR:.030,roof:1.490,w0:.862,w1:.655,hoodArc:1.25,bulge:.020,peak:.016,hipR:.052,
 belt:[[-2.2,.955],[-1.35,.985],[-.9,.992],[.6,1.012],[1.35,1.085],[2.3,1.075]],glass:[[.018,.385],[.415,.735]],quarter:[.765,.850],doors:[[-.80,.03],[.30,0],[1.06,-.06]],handles:[.10,.90],cut:.013,frame:1};
const flatShape=(d,y,b)=>.012*b(y,.5,.2);
const coupeDoors=[[-1.02,.05],[.42,-.05]];
const bodySpecs={
 // ---- Charger family
 Torque:{...chargerBody,flare:.026,scallop:1,shape:chargerShape},
 Demon:{...chargerBody,flare:.066,scallop:1,shape:chargerShape,archMat:'black'},
 Patrol:{...chargerBody,flare:.012,scallop:1,shape:chargerShape},
 // 1969: flying buttresses, hidden lamps in a full-width black mouth, long deck, double-bar tail.
 Classic:{type:'coupe',minY:.215,w:.925,hipF:.034,hipR:.060,waist:.036,roll:.075,belt:[[-2.2,.86],[-1.4,.93],[-.3,.90],[.4,.92],[1.35,1.03],[2.3,.955]],nose:.72,noseN:5.2,tail:.80,tailN:4.6,lipF:.84,lipR:.965,
  front:-.86,topF:-.30,topR:.52,rear:1.62,roof:1.33,w0:.80,w1:.60,arcR:.035,glass:[[.03,.50]],doors:[[-.92,.04],[.50,-.05]],handles:[.30],bulge:.020,peak:.030,chrome:1,seatY:-.12,
  shape:(d,y,b)=>d<0?.055*b(y,.72,.20)-.085*b(y,.66,.10):.02*b(y,.5,.2)-.05*b(y,.72,.09),F:{band:[.93,.545,.765],lamps:[],edge:1,crest:.655,bumper:[.47,.11,.055,'chrome'],plate:.35},
  T:{band:[.93,.61,.83,.05],loops:[[.16,.86,.655,.785,.055,.022]],bumper:[.50,.11,.055,'chrome'],pipes:[.58],crest:.90,plate:.40},kit:[['vents',.16,.36],['spear',.62,.012]]},
 // Two-door electric-age Charger: flow-through nose, one light bar, huge liftback.
 Fastback:{type:'coupe',w:.955,hipR:.066,flare:.030,belt:[[-2.2,.93],[-1.4,.985],[.2,1.0],[1.3,1.085],[2.2,1.06]],nose:.50,noseN:4.6,tail:.48,tailN:5,lipF:.90,lipR:1.05,front:-1.02,topF:-.24,topR:.66,rear:2.24,roof:1.445,w0:.86,w1:.63,arcR:.03,
  glass:[[.02,.53]],doors:coupeDoors,handles:[.18],back:'paint',bulge:.012,peak:.026,shape:(d,y,b,s)=>d<0?.05*b(y,.80,.10)-.03*b(y,.62,.08)+.03*b(y,.40,.12):.03*b(y,.52,.12)+.03*s(.95,1.05,y),
  F:{band:[.97,.66,.80],lamps:[{t:'line',p:[[0,.755],[.93,.755]],w:.020},{t:'rect',s0:.62,s1:.90,y0:.675,y1:.725,dark:1,r:.02}],lower:[.60,.24,.44],vents:[.68,.88,.27,.46],crest:.70,plate:.55},
  T:{band:[.95,.80,.94,.05],loops:[[-.92,.92,.815,.925,.05,.020]],diffuser:1,crest:.87,plate:.58},kit:[['lip','body']]},
 // ---- Sedans
 Regent:{w:.948,hipR:.030,waist:.008,roll:.042,tuck:.045,belt:[[-2.2,1.005],[-1.3,1.075],[.6,1.09],[2.2,1.10]],nose:.42,noseN:7.5,tail:.56,tailN:7,lipF:.975,lipR:1.09,front:-.98,topF:-.44,topR:.80,rear:1.40,roof:1.56,w0:.875,w1:.70,arcR:.03,
  glass:[[.02,.42],[.445,.80]],doors:[[-.98,.04],[.10,0],[1.0,-.16]],bulge:.022,shape:flatShape,F:{grille:[.36,.52,.90,.05,'egg'],rim:'chrome',lamps:[{t:'rect',s0:.46,s1:.84,y0:.73,y1:.885,dark:1,r:.03},{t:'line',p:[[.47,.73],[.84,.73],[.885,.81]],w:.014}],lower:[.62,.25,.37],plate:.42,badge:.07},
  T:{loops:[[.70,.92,.70,.985,.03]],pipes:[.52,.64],pipeR:.05,crest:.93,plate:.62},kit:[['spear',.10,.016]]},
 Limo:{w:.950,hipR:.022,waist:0,roll:.050,tuck:.030,belt:[[-2.2,.93],[-1.3,1.0],[1.5,1.03],[2.3,.98]],nose:.50,noseN:3.4,tail:.62,tailN:3.4,lipF:.93,lipR:.96,front:-1.02,topF:-.66,topR:1.24,rear:1.62,roof:1.60,w0:.86,w1:.72,arcR:.03,chrome:1,
  glass:[[.03,.27],[.30,.62],[.65,.93]],doors:[[-.94,.02],[-.14,0],[.92,-.06]],handles:[-.26,.76],bulge:.050,shape:flatShape,F:{grille:[.21,.44,.98,.05,'temple'],lamps:[{t:'round',s:.50,y:.76,r:.105},{t:'round',s:.72,y:.62,r:.055}],bumper:[.36,.12,.075,'chrome'],plate:.36,crest:1.02,badge:.045},
  T:{loops:[[.74,.86,.62,.86,.05]],bumper:[.42,.12,.07,'chrome'],pipes:[.60],crest:.90,plate:.58},kit:[['hoodMetal'],['mascot'],['spear',.16,.016],['steps','chrome']]},
 Cab:{w:.945,hipF:.012,hipR:.012,waist:0,roll:.050,tuck:.040,belt:[[-2.2,.86],[-1.1,.935],[1.2,.955],[2.3,.94]],nose:.66,noseN:5.2,tail:.74,tailN:5.2,lipF:.80,lipR:.93,front:-.96,topF:-.44,topR:.74,rear:1.24,roof:1.475,w0:.86,w1:.68,
  glass:[[.02,.43],[.455,.93]],doors:[[-.9,.03],[.16,0],[1.0,-.16]],seatY:-.04,bulge:.008,peak:.006,shape:flatShape,F:{grille:[.42,.575,.735,.02,'egg'],rim:'chrome',lamps:[{t:'rect',s0:.50,s1:.84,y0:.585,y1:.735,r:.015},{t:'amber',s0:.86,s1:.96,y0:.585,y1:.735}],bumper:[.40,.17,.06,'black'],plate:.40},
  T:{band:[.96,.66,.84,.02],loops:[[.40,.93,.675,.825,.02]],bumper:[.42,.17,.06,'black'],pipes:[.62],crest:.87,plate:.56}},
 Rally:{w:.905,hipF:.040,hipR:.055,flare:.050,belt:[[-2.2,.80],[-1.35,.90],[.2,.95],[1.4,1.02],[2.2,1.0]],nose:.50,noseN:2.6,tail:.50,tailN:3.6,lipF:.76,lipR:1.0,front:-1.22,topF:-.50,topR:.66,rear:1.42,roof:1.455,w0:.82,w1:.62,
  glass:[[.02,.42],[.45,.88]],doors:[[-1.0,.05],[.08,0],[1.0,-.2]],seatY:-.04,bulge:.026,shape:(d,y,b)=>.045*b(y,.42,.12),F:{grille:[.26,.55,.70,.06,'mesh'],lamps:[{t:'line',p:[[.40,.625],[.52,.60],[.86,.70],[.90,.76]],w:.020},{t:'rect',s0:.46,s1:.84,y0:.635,y1:.735,dark:1,r:.03}],lower:[.58,.23,.44],vents:[.66,.88,.24,.40],plate:.50},
  T:{loops:[[.58,.94,.78,.90,.035]],diffuser:1,pipes:[.44,.54],crest:.84,plate:.58},kit:[['scoop',.26,.075],['wing',.30,.76,.16],['fog']],archMat:'black',splitter:.10},
 // Sixty-four: a long flat hardtop slab.
 Lowline:{type:'coupe',minY:.150,w:.955,hipF:0,hipR:.008,waist:0,roll:.030,tuck:.050,crease:.018,belt:[[-2.3,.82],[-1.2,.865],[1.2,.885],[2.6,.86]],nose:.82,noseN:6.5,tail:1.02,tailN:6.5,lipF:.80,lipR:.86,front:-.88,topF:-.52,topR:.62,rear:1.06,roof:1.29,w0:.85,w1:.72,arcR:.02,chrome:1,seatY:-.20,
  glass:[[.03,.46],[.475,.86]],doors:[[-.80,.03],[.52,-.02]],handles:[.34],bulge:.004,peak:.022,roofMat:'white',shape:flatShape,F:{grille:[.62,.50,.70,.02,'egg'],lamps:[{t:'round',s:.72,y:.60,r:.070},{t:'round',s:.88,y:.60,r:.070}],bumper:[.37,.14,.07,'chrome'],plate:.36,crest:.745,badge:.04},
  T:{band:[.95,.52,.72,.02],loops:[[.42,.54,.56,.68,.06],[.59,.71,.56,.68,.06],[.76,.88,.56,.68,.06]],bumper:[.37,.14,.07,'chrome'],pipes:[.55],crest:.78,plate:.62},kit:[['spear',.12,.020],['spear',.34,.012],['skirtR']]},
 // Fifty-seven: tail fins and a wraparound screen.
 Starfin:{type:'coupe',w:.950,hipF:.010,hipR:.020,waist:.010,roll:.045,belt:[[-2.3,.90],[-1.2,.955],[.3,.93],[1.1,.955],[2.0,1.10],[2.6,1.20]],nose:.66,noseN:4.2,tail:.92,tailN:6,lipF:.88,lipR:.93,fin:1,front:-1.04,topF:-.66,topR:.70,rear:1.20,roof:1.47,w0:.84,w1:.69,arcR:.03,bowF:.24,bowR:.22,chrome:1,seatY:-.03,
  glass:[[.05,.47],[.485,.88]],doors:[[-.86,.03],[.46,-.02]],handles:[.28],bulge:.034,peak:.034,roofMat:'white',shape:(d,y,b)=>.03*b(y,.5,.15),F:{grille:[.60,.50,.66,.07,'egg'],rim:'chrome',lamps:[{t:'round',s:.78,y:.80,r:.092}],bumper:[.42,.15,.10,'chrome'],plate:.36,crest:.80,badge:.05},
  T:{loops:[[.85,.945,.62,1.02,.045]],bumper:[.42,.16,.10,'chrome'],pipes:[.66],crest:.80,plate:.60},kit:[['twotone',0xf3ede0],['mascot']]},
 // ---- Coupes and exotics
 Coyote:{type:'coupe',w:.925,hipF:.040,hipR:.064,waist:.026,scallop:.6,belt:[[-2.2,.82],[-1.4,.915],[-.9,.925],[.4,.93],[1.35,1.025],[2.2,.985]],nose:.60,noseN:2.9,tail:.44,tailN:4,lipF:.775,lipR:.975,front:-.96,topF:-.24,topR:.40,rear:1.78,roof:1.365,w0:.80,w1:.585,arcR:.03,
  glass:[[.02,.50]],quarter:[.60,.70],doors:[[-.96,.05],[.46,-.05]],handles:[.24],seatY:-.08,bulge:.046,peak:.020,shape:(d,y,b,s)=>d<0?.06*s(.55,.76,y)+.02*b(y,.25,.08)-.03*b(y,.60,.09):.035*b(y,.5,.12)+.03*s(.88,.97,y),
  F:{grille:[.52,.50,.70,.06,'mesh'],lamps:[{t:'rect',s0:.60,s1:.90,y0:.665,y1:.750,dark:1,r:.03},{t:'line',p:[[.66,.60],[.68,.645]],w:.026},{t:'line',p:[[.73,.61],[.75,.655]],w:.026},{t:'line',p:[[.80,.62],[.82,.665]],w:.026}],lower:[.50,.23,.38],plate:.44},
  T:{band:[.92,.72,.885,.03],loops:[[.50,.58,.735,.87,.012],[.64,.72,.735,.87,.012],[.78,.86,.735,.87,.012]],diffuser:1,pipes:[.50,.61],crest:.80,plate:.56},kit:[['vents',.30,.48],['lip']],splitter:.05},
 // Mid-engine wedge.
 Fang:{type:'coupe',minY:.125,w:.935,hipF:.030,hipR:.090,waist:.030,scoopSide:.070,belt:[[-2.3,.60],[-1.48,.815],[-.95,.79],[.3,.86],[1.40,.985],[2.2,.945]],nose:.62,noseN:2.3,tail:.40,tailN:4.6,lipF:.52,lipR:.94,front:-1.42,topF:-.44,topR:.16,rear:1.56,roof:1.155,w0:.80,w1:.55,arcR:.02,
  glass:[[.05,.52]],back:'paint',doors:[[-1.0,.10],[.42,.10]],handles:[.26],bulge:-.012,peak:.034,hoodArc:1.1,seatY:-.21,shape:(d,y,b)=>.02*b(y,.35,.1),F:{lamps:[{t:'rect',s0:.56,s1:.86,y0:.475,y1:.545,dark:1,r:.02},{t:'line',p:[[.54,.47],[.70,.462],[.90,.53],[.93,.60]],w:.014}],vents:[.44,.86,.20,.38],lower:[.34,.20,.34],plate:.40,crest:.47,badge:.045},
  T:{band:[.90,.70,.86,.03],loops:[[.50,.88,.755,.815,.028]],diffuser:1,pipes:[.10],pipeY:.40,pipeR:.075,crest:.88,plate:.60},kit:[['intake'],['engine'],['lip']],splitter:.07},
 // Long-tail record car with a dorsal fin.
 Turbine:{type:'coupe',minY:.105,w:.945,hipF:.045,hipR:.075,waist:.045,belt:[[-2.3,.58],[-1.45,.83],[-.8,.74],[.4,.80],[1.35,.95],[2.6,.80]],nose:.66,noseN:2.05,tail:1.02,tailN:2.5,lipF:.44,lipR:.76,front:-1.62,topF:-.62,topR:.10,rear:2.10,roof:1.085,w0:.74,w1:.46,arcR:.01,bowF:.28,barrel:.05,
  glass:[[.06,.46]],back:'black',doors:[[-1.0,.16],[.36,.12]],handles:[],bulge:-.02,peak:.040,hoodArc:1.05,seatY:-.27,backGlass:0,shape:(d,y,b)=>.015*b(y,.3,.1),F:{lamps:[{t:'line',p:[[.50,.45],[.66,.52],[.80,.62]],w:.020},{t:'line',p:[[.56,.42],[.72,.49],[.86,.58]],w:.014}],lower:[.66,.17,.30],plate:.36,crest:.41,badge:.04},
  T:{loops:[[-.86,.86,.665,.705,.018,.024]],diffuser:1,pipes:[.09],pipeY:.53,pipeR:.055,crest:.78,plate:.36},kit:[['fin',.20],['skirtR'],['wing',.16,.80,.10]],splitter:.10},
 // Front-engine monster: the cabin sits on the rear axle.
 Venom:{type:'coupe',minY:.150,w:.935,hipF:.075,hipR:.095,waist:.055,belt:[[-2.3,.72],[-1.45,.915],[-.4,.86],[.7,.90],[1.45,1.015],[2.2,.90]],nose:.70,noseN:2.3,tail:.34,tailN:3.2,lipF:.66,lipR:.89,front:-.40,topF:.14,topR:.62,rear:1.52,roof:1.235,w0:.77,w1:.54,arcR:.02,
  glass:[[.04,.62]],doors:[[-.34,.05],[.88,-.10]],handles:[.68],bulge:.060,peak:.030,hoodArc:1.35,seatY:-.16,seatZ:.46,rows:[.17],shape:(d,y,b)=>.03*b(y,.4,.12),F:{grille:[.34,.36,.58,.08,'split'],lamps:[{t:'rect',s0:.58,s1:.80,y0:.60,y1:.72,dark:1,r:.05},{t:'line',p:[[.56,.59],[.60,.73],[.80,.76]],w:.014}],vents:[.56,.84,.22,.38],plate:.29,crest:.62},
  T:{loops:[[.56,.88,.70,.80,.045]],diffuser:1,crest:.76,plate:.52},kit:[['scoop',.20,.055],['sidepipe'],['stripes',0x0d0f12],['lip']],splitter:.09},
 Kaido:{type:'coupe',minY:.160,w:.915,hipF:.050,hipR:.070,flare:.040,waist:.020,belt:[[-2.2,.70],[-1.4,.85],[-.6,.86],[.6,.89],[1.4,.965],[2.2,.94]],nose:.62,noseN:2.7,tail:.60,tailN:4.2,lipF:.66,lipR:.93,front:-1.10,topF:-.40,topR:.48,rear:1.50,roof:1.27,w0:.80,w1:.585,arcR:.03,
  glass:[[.03,.54]],quarter:[.60,.68],doors:[[-.96,.06],[.46,-.06]],handles:[.26],bulge:.012,peak:.018,seatY:-.15,shape:(d,y,b)=>.05*b(y,.36,.12),F:{lamps:[{t:'rect',s0:.52,s1:.84,y0:.575,y1:.655,r:.035,dark:1},{t:'amber',s0:.86,s1:.95,y0:.575,y1:.645}],lower:[.62,.20,.44],vents:[.70,.88,.22,.36],plate:.52,crest:.62,badge:.04},
  T:{band:[.92,.68,.86,.05],loops:[[.40,.56,.70,.84,.07],[.66,.82,.70,.84,.07]],diffuser:1,pipes:[.60],pipeR:.066,crest:.77,plate:.55},kit:[['vents',.12,.34],['wing',.27,.86,.12]],splitter:.11},
 Sovereign:{type:'coupe',minY:.215,w:.972,hipF:.020,hipR:.040,waist:.012,roll:.055,belt:[[-2.2,.99],[-1.3,1.055],[.4,1.06],[1.4,1.10],[2.4,.98]],nose:.60,noseN:5.4,tail:.76,tailN:3,lipF:.97,lipR:.975,front:-.74,topF:-.10,topR:.52,rear:1.86,roof:1.51,w0:.87,w1:.65,arcR:.02,
  glass:[[.03,.50]],quarter:[.56,.68],doors:[[-.70,-.02],[.76,.02]],handles:[-.50],bulge:.030,peak:.010,chrome:1,shape:flatShape,F:{grille:[.27,.46,.95,.025,'temple'],lamps:[{t:'rect',s0:.52,s1:.84,y0:.80,y1:.865,r:.012},{t:'round',s:.68,y:.62,r:.055}],lower:[.70,.24,.33],plate:.38,crest:1.0,badge:.04},
  T:{loops:[[.80,.92,.62,.88,.02]],pipes:[.52],pipeR:.05,crest:.90,plate:.60},kit:[['hoodMetal'],['mascot'],['spear',.42,.014]]},
 Speedster:{type:'open',minY:.165,w:.895,hipF:.080,hipR:.110,waist:.050,roll:.10,tuck:.080,belt:[[-2.2,.72],[-1.45,.90],[-.5,.80],[.4,.78],[1.40,.92],[2.2,.76]],nose:.58,noseN:2.2,tail:.62,tailN:2.3,lipF:.66,lipR:.74,front:-.62,topF:-.40,topR:.80,rear:.92,roof:1.13,w0:.70,w1:.56,arcR:.0,bowF:.16,
  glass:[],doors:[[-.52,.05],[.56,-.04]],handles:[.40],bulge:.030,peak:.052,hoodArc:1.3,seatY:-.20,seatZ:.12,rows:[.17],hide:0x8c3f26,chrome:1,shape:(d,y,b)=>.03*b(y,.45,.14),F:{grille:[.26,.42,.58,.075,'bars'],lamps:[{t:'round',s:.70,y:.72,r:.090}],bumper:[.34,.06,.075,'chrome'],plate:.30,crest:.64,badge:.04},
  T:{loops:[[.72,.80,.58,.68,.05],[.72,.80,.46,.54,.04]],bumper:[.36,.06,.07,'chrome'],pipes:[.36,.46],crest:.66,plate:.52},kit:[['humps'],['spear',.30,.012]]},
 // ---- Practical
 Estate:{type:'wagon',w:.948,hipF:.008,hipR:.010,waist:0,roll:.045,belt:[[-2.2,.87],[-1.1,.945],[2.3,.965]],nose:.64,noseN:5,tail:.56,tailN:7,lipF:.82,lipR:.94,front:-.98,topF:-.46,topR:2.06,rear:2.36,roof:1.475,w0:.86,w1:.70,arcR:.02,bowR:.05,
  glass:[[.02,.29],[.31,.58],[.61,.94]],doors:[[-.92,.03],[.10,0],[1.0,-.14]],seatY:-.04,bulge:.010,shape:flatShape,F:{grille:[.44,.56,.735,.015,'bars'],rim:'chrome',lamps:[{t:'round',s:.60,y:.65,r:.062},{t:'round',s:.76,y:.65,r:.062}],bumper:[.40,.15,.06,'chrome'],plate:.38},
  T:{loops:[[.80,.94,.60,.90,.02]],bumper:[.42,.15,.06,'chrome'],pipes:[.62],crest:.88,plate:.60},kit:[['wood'],['rack']]},
 Pulse:{type:'hatch',w:.905,hipF:.034,hipR:.042,flare:.012,belt:[[-2.2,.86],[-1.35,.945],[.6,.975],[1.4,1.0],[2.2,1.0]],nose:.36,noseN:2.9,tail:.30,tailN:4,lipF:.84,lipR:.99,front:-1.36,topF:-.60,topR:1.40,rear:2.08,roof:1.515,w0:.83,w1:.66,arcR:.05,bowR:.10,
  glass:[[.03,.46],[.48,.76]],quarter:[.79,.88],doors:[[-1.0,.05],[.40,-.04]],handles:[.18],bulge:.02,peak:.030,roofMat:'black',shape:(d,y,b)=>.05*b(y,.46,.14),F:{grille:[.40,.36,.52,.075,'mesh'],lamps:[{t:'round',s:.66,y:.72,r:.105}],vents:[.62,.84,.26,.36],plate:.60,crest:.745},
  T:{loops:[[.76,.93,.74,.93,.05]],diffuser:1,pipes:[.10,.20],crest:.90,plate:.58},kit:[['roofwing'],['stripes',0xf2f2ee]]},
 Summit:{type:'suv',minY:.275,w:.985,hipF:.020,hipR:.020,waist:0,roll:.045,tuck:.03,belt:[[-2.2,1.085],[-1.3,1.15],[2.3,1.175]],nose:.46,noseN:6,tail:.44,tailN:7,lipF:1.05,lipR:1.14,front:-1.18,topF:-.74,topR:2.06,rear:2.30,roof:1.885,w0:.90,w1:.74,arcR:.02,bowR:.06,
  glass:[[.02,.28],[.30,.56],[.59,.94]],doors:[[-1.0,.02],[.02,0],[1.0,-.05]],handles:[-.10,.86],bulge:.028,peak:.012,shape:flatShape,F:{grille:[.44,.52,1.0,.05,'egg'],rim:'chrome',lamps:[{t:'rect',s0:.54,s1:.80,y0:.90,y1:.99,dark:1,r:.02},{t:'line',p:[[.86,.98],[.86,.48],[.80,.44]],w:.026}],lower:[.66,.32,.42],plate:.40,badge:.08},
  T:{loops:[[.86,.94,.70,1.12,.02]],pipes:[.62,.74],crest:1.02,plate:.78},kit:[['rack'],['steps','chrome'],['spear',.14,.018]]},
 Baron:{type:'suv',minY:.36,w:.900,hipF:0,hipR:0,waist:0,roll:.012,tuck:.01,crease:0,rib:.012,flare:0,belt:[[-2.2,1.16],[2.3,1.18]],nose:.30,noseN:12,tail:.32,tailN:12,lipF:1.14,lipR:1.17,front:-1.02,topF:-.90,topR:2.16,rear:2.22,roof:1.965,w0:.865,w1:.80,arcR:.0,bowF:.05,bowR:.02,pinchR:.01,pinchF:.01,barrel:.004,
  glass:[[.03,.30],[.35,.62],[.67,.94]],doors:[[-.98,0],[.06,0],[1.0,0]],handles:[-.06,.86],bulge:.012,peak:0,archMat:'black',shape:()=>0,F:{grille:[.50,.80,.97,.01,'bars'],lamps:[{t:'round',s:.70,y:.885,r:.110},{t:'amber',s0:.66,s1:.74,y0:1.02,y1:1.06}],bumper:[.52,.24,.10,'black'],plate:.52},
  T:{loops:[[.80,.92,.56,.68,.01]],bumper:[.46,.16,.08,'black'],crest:.92,plate:.47},kit:[['spare'],['steps','black'],['bull'],['rack']]},
 Pickup:{type:'truck',minY:.285,w:.955,hipF:.024,hipR:.024,waist:0,roll:.050,tuck:.03,belt:[[-2.2,1.055],[-1.2,1.115],[2.3,1.125]],nose:.50,noseN:5,tail:.62,tailN:9,lipF:1.02,lipR:1.10,front:-1.06,topF:-.56,topR:.36,rear:.52,roof:1.80,w0:.86,w1:.70,arcR:.02,bowR:.03,
  glass:[[.04,.90]],doors:[[-.98,.03],[.44,0]],handles:[.26],rows:[.05],bulge:.034,shape:flatShape,F:{grille:[.52,.60,.93,.05,'bars'],rim:'chrome',lamps:[{t:'rect',s0:.62,s1:.88,y0:.74,y1:.93,r:.02},{t:'amber',s0:.90,s1:.97,y0:.74,y1:.92}],bumper:[.46,.17,.07,'chrome'],plate:.45,badge:.08},
  T:{loops:[[.86,.95,.72,1.04,.02]],bumper:[.50,.15,.07,'chrome'],pipes:[.66],crest:.92,plate:.52},kit:[['bed'],['spear',.30,.016]]},
 Baja:{type:'truck',minY:.45,w:.950,hipF:.05,hipR:.05,flare:.075,waist:0,roll:.050,tuck:.02,belt:[[-2.2,1.17],[-1.2,1.24],[2.3,1.25]],nose:.34,noseN:4.4,tail:.42,tailN:8,lipF:1.15,lipR:1.23,front:-1.20,topF:-.66,topR:.86,rear:1.0,roof:1.945,w0:.87,w1:.70,arcR:.02,bowR:.03,archMat:'black',
  glass:[[.03,.46],[.50,.93]],doors:[[-1.0,.02],[-.02,0],[.90,0]],handles:[-.14,.76],rows:[.10],seatY:.14,bulge:.045,shape:flatShape,F:{band:[.93,.84,1.08],lamps:[{t:'rect',s0:.60,s1:.86,y0:.90,y1:1.02,dark:1,r:.02},{t:'line',p:[[-.0,1.05],[.56,1.05]],w:.02}],bumper:[.62,.22,.09,'black'],plate:.62,crest:.95,badge:.09},
  T:{loops:[[.84,.95,.84,1.16,.02]],bumper:[.64,.18,.08,'black'],crest:1.05,plate:.68},kit:[['bed'],['bull'],['lightbar'],['rollbar'],['vents',.20,.44]]},
 Van:{type:'van',minY:.225,w:.955,hipF:0,hipR:0,waist:0,roll:.010,tuck:.03,rib:.010,belt:[[-2.2,1.02],[-1.6,1.12],[2.3,1.13]],nose:.42,noseN:4.2,tail:.62,tailN:12,lipF:.94,lipR:1.12,front:-1.90,topF:-1.22,topR:2.28,rear:2.36,roof:2.13,w0:.945,w1:.84,arcR:.01,bowR:.03,backLow:.34,pinchR:.0,pinchF:.02,barrel:.012,
  glass:[[.03,.21]],doors:[[-1.0,-.02],[-.28,0]],handles:[-.40,-.16],rows:[.17],seatY:.20,seatZ:-.72,bulge:.012,hoodArc:1.1,shape:flatShape,F:{grille:[.42,.56,.74,.03,'bars'],lamps:[{t:'rect',s0:.52,s1:.86,y0:.60,y1:.76,r:.03,dark:1}],bumper:[.38,.24,.06,'black'],plate:.44},
  T:{loops:[[.90,.97,.72,1.02,.01]],bumper:[.40,.16,.06,'black'],crest:.98,plate:.72},kit:[['slide'],['label','NOVA SOUND','#251a3c','#ffd35a']]}
};
const bodySpec=(kind,own)=>({...bodyBase,...bodySpecs[kind],...(own&&personal[kind]?.body)});
const modelNames={Torque:'Charger',Demon:'Charger Demon 170',Patrol:'Charger Pursuit',Classic:"Charger '69",Fastback:'Charger Fastback',Regent:'Chrysler 300',Limo:'Reserve Limousine',Cab:'City Cab',Rally:'Echo Rally',Lowline:'Lowline 64',Starfin:'Starfin 57',
 Coyote:'Coyote 5.0',Fang:'Fang GT',Turbine:'Turbine LT',Venom:'Venom V10',Kaido:'Kaido R',Sovereign:'Sovereign Coupe',Speedster:'Speedster',Estate:'Estate Woodside',Pulse:'Pulse',Summit:'Escalade',Baron:'Baron 4x4',Pickup:'Outrider',Baja:'Outrider Baja',Van:'Nova Van',Shuttle:'Metro Shuttle'};
