// Combat contacts are field recordings. Movement, interface and arena beds are electronic.
// The full bank travels with the game. Nothing is fetched or decoded from a URL on hit.
(() => {
  'use strict';
  const tau = Math.PI*2, rnd = Math.random;
  const finishSounds={capture:.19,launch:.32,cyclone:.34,grind:.31,
    comboHit:.225,rebound:.32,drop:.558,rupture:.83};
  const lengths = {
    ...finishSounds,
    snap:.049, menu:.104, select:.19, start:.42, boing:.28, ready:.31, fight:.56,
    swing:.155, heavySwing:.285, jab:.255, smash:.48, burst:.66,
    slam:.56, spin:.59, pile:.65, bomb:.74, finish:.85,
    block:.28, jump:.235, land:.36, ko:1.08, win:.96, lose:1.16,
    bits:.57, scatter:1.1,
    chassis:.48, plate:.31, ricochet:.84,
    axle:.14, cable:.68, piston:.74, arc:.57, surge:.87, freight:.82
  };
  const stageSounds=['cable','piston','arc','surge','freight'];
  // Lift motion, resonant hardware and pitch for each move.
  const finishes=new Map([
    ['lastbrick',['cyclone','piston',.83]],
    ['hammer', ['launch','plate',.88]],
    ['rebound',['launch','piston',1.04]],
    ['comet',  ['launch','arc',1.19]],
    ['bridge', ['launch','cable',.95]],
    ['orbit',  ['cyclone','arc',1.02]],
    ['wheel',  ['cyclone','axle',1.15]],
    ['geyser', ['launch','surge',1.1]],
    ['whip',   ['cyclone','cable',1.23]],
    ['rail',   ['grind','plate',1.09]],
    ['freight',['grind','freight',.9]]
  ]);
  const bank = new Map(), voices = new Set();
  const clamp = (x,a,b) => Math.max(a,Math.min(x,b));
  let ctx, bus, muted=false, pending=false, lastHit=-10, combo=0;
  let lastCrash=-10,quietUntil=-10;
  // Embedded mono PCM keeps contact sample-accurate even offline. Decode each
  // field take once into a Web Audio buffer and reuse it on subsequent hits.
  const field=window.demolitionTakes;
  const families=['brick','masonry','ball','crush','rubble','wreck','clank'];
  const liveTakes=families.every(k=>field?.[k]?.length===4);
  const previous=Object.create(null);
  function take(name,p,level,rate=1,delay=0){
    const old=previous[name],n=field[name].length;
    let id=Math.floor(rnd()*(old===undefined?n:n-1));
    if(id>=old)id++;
    previous[name]=id;
    voice(name,p,level,rate,delay,id)
  }

  function sample(name, take) {
    const key = name+take;
    if (bank.has(key)) return bank.get(key);
    if(liveTakes&&families.includes(name)){
      const bytes=atob(field[name][take]);
      const clip=ctx.createBuffer(1,bytes.length/2,32000),ch=clip.getChannelData(0);
      for(let j=0,i=0;i<ch.length;i++,j+=2){
        const value=bytes.charCodeAt(j)|(bytes.charCodeAt(j+1)<<8);
        ch[i]=(value>32767?value-65536:value)/32768
      }
      bank.set(key,clip);return clip
    }
    const S = 24000;
    const b = ctx.createBuffer(1, Math.ceil(lengths[name]*S), S);
    const y = b.getChannelData(0);
    // Oscillator with an exponential pitch slide, independent rise and decay.
    function sweep(t,d,f0,f1,v,attack=.001,fall=6) {
      let phase = 0, step = tau*f0/S;
      const count = Math.floor(d*S), ratio = Math.pow(f1/f0,1/count);
      const k = Math.exp(-fall/count), a = 1/(S*attack), base = Math.floor(t*S);
      for(let i=0;i<count && base+i<y.length;i++) {
        y[base+i] += Math.sin(phase)*v*Math.min(1,i*a);
        step *= ratio; phase += step; v *= k;
      }
    }
    // Bandpass a fresh noise burst. Closed-form filter coefficients keep the
    // clattering and metallic echoes independent of Web Audio node counts.
    function air(t,d,hz,q,v,attack=.001,fall=6) {
      const w=tau*hz/S, alpha=Math.sin(w)/(2*q), sc=1/(1+alpha);
      const a=2*Math.cos(w)*sc, c=(alpha-1)*sc, g=alpha*sc;
      const count=Math.floor(d*S), k=Math.exp(-fall/count), rise=1/(S*attack);
      let prev=0, older=0, x1=0, x2=0;
      const base=Math.floor(t*S);
      for(let i=0;i<count && base+i<y.length;i++) {
        const x = 2*rnd()-1, z=g*(x-x2)+a*prev+c*older;
        x2=x1; x1=x; older=prev; prev=z;
        y[base+i] += z*v*Math.min(1,i*rise);
        v *= k;
      }
    }
    function knock(t,p,v) {
      air(t,.013,4400*p,1.1,.92*v,.00022);
      sweep(t,.024,910*p,760*p,.31*v,.00025);
      sweep(t,.019,1580*p,1560*p,.29*v,.0002);
      sweep(t,.013,3350*p,3110*p,.17*v,.0002);
      air(t+.003,.025,1800*p,2.6,.58*v);
    }
    function thump(d,p,v) {
      sweep(0,.087,290*p,64*p,.61*v,.0009);
      sweep(.004,d,110*p,40*p,.81*v,.003,4.7);
      air(0,d*.67,260*p,.73,1.12*v,.0012);
      air(0,.086,2440,1,1.21*v,.0004);
      knock(.002,p*.83,.91*v);
    }
    // The short upper partials carry a steel impact on smaller speakers.
    function steel(t,p,v) {
      sweep(t,.258,186*p,174*p,.46*v,.0018,5);
      sweep(t+.002,.217,431*p,420*p,.31*v,.0007,4.8);
      sweep(t,.166,778*p,760*p,.23*v,.0008);
      sweep(t+.003,.093,1573*p,1565*p,.19*v,.0006);
      air(t,.082,2350*p,1.47,.98*v,.00031);
    }
    // A fast crack, a buckling plate and a falling chassis resonance.
    // The locked harmonics keep the weight audible above a phone's bass cutoff.
    function strike(d,p,v) {
      const count=Math.min(y.length,Math.floor(S*d));
      let phase=0;
      for(let i=0;i<count;i++){
        const t=i/S;
        const hz=p*(55+68*Math.exp(-31*t)+150*Math.exp(-195*t));
        phase+=tau*hz/S;
        const body=Math.sin(phase)+.48*Math.sin(phase*2)+.28*Math.sin(phase*3.01)+.14*Math.sin(phase*5.03);
        const env=Math.min(1,i/(.00085*S))*Math.exp(-4.8*t/d);
        y[i]+=v*env*Math.tanh(1.26*body);
      }
      air(0,.026,3380*p,.75,1.93*v,.00019,5.2);
      air(.002,.069,860*p,.73,1.39*v,.00032,5.7);
      air(.006,d*.59,270*p,.84,1.46*v,.002,5);
      sweep(.001,.068,511*p,158*p,.76*v,.00032,4.8);
      sweep(.004,.097,296*p,208*p,.44*v,.00068,5.5);
      knock(.001,p,.88*v);
    }
    switch(name) {
      case 'boing': sweep(0,.145,485,1330,.31,.005,2);sweep(.079,.192,1330,185,.27,.003,4); break;
      case 'menu':
        knock(0,1.48,.49); sweep(0,.085,530,870,.23); break;
      case 'snap': knock(0,1.14,.26);knock(.012,1.49,.15);break;
      case 'select':
        knock(0,1.03,.76); knock(.042,1.2,.48);
        sweep(.008,.141,640,1420,.24,.002); break;
      case 'start':
        thump(.29,1.23,.72);
        air(.03,.38,950,.9,.58,.081,4);
        sweep(.045,.35,115,1310,.31,.012,4.8); break;
      case 'ready':
        sweep(0,.275,350,341,.29,.003,4.7);
        sweep(0,.19,704,671,.19); knock(0,1.55,.43); break;
      case 'fight':
        thump(.51,.94,1.1); air(0,.39,1900,.71,.69,.018);
        sweep(.005,.35,790,97,.38,.002);
        sweep(.018,.44,1570,290,.22,.004); break;
      case 'swing': case 'heavySwing': {
        const h = name==='heavySwing', d = h?.27:.143;
        air(0,d,490,.65,h?1.54:1.21,d*.36,3.6);
        air(.009,d*.85,2200,.92,.72,d*.23,4.3);
        sweep(0,d,h?217:450,74,h?.37:.22,d*.22,3.8);
        break;
      }
      case 'capture':
        // A rush of air, then two jaws locking onto the opponent.
        air(0,.135,690,.55,2.32,.039,3.1);
        sweep(0,.12,374,76,.82,.016,3);
        air(.018,.091,3650,.85,1.21,.024,3);
        knock(.059,.79,1.14);steel(.065,1.23,.87);knock(.081,1.16,.94);
        break;
      case 'launch':
        air(0,.302,343,.6,2.24,.042,3.3);
        air(.036,.238,2300,.68,1.24,.066,3.2);
        sweep(0,.251,82,636,.63,.022,3.7);
        sweep(.011,.183,172,1450,.28,.022,3.9);
        knock(.009,.76,.81);break;
      case 'cyclone':
        // Two increasingly quick passes across the listener.
        for(const t of [0,.154]){
          const d=t?.148:.19;
          air(t,d,610,.68,2.04,d*.27,2.9);
          air(t+.009,d*.82,2890,.73,1.24,d*.23,3.4);
          sweep(t,d,t?570:416,86,.72,d*.17,3.3)
        }
        break;
      case 'grind':
        air(0,.29,229,.61,2.3,.012,3.4);
        air(.013,.266,1840,2.7,1.61,.028,2.4);
        sweep(.007,.243,1205,394,.24,.027,2.9);
        for(let i=0;i<7;i++)knock(.008+i*.029+i*i*.0016,.78+.35*rnd(),.93-.079*i);
        break;
      case 'comboHit':
        strike(.18,1.19,1.26);steel(.005,1.44,.66);
        knock(.024,1.29,.8);air(.016,.13,1470,.79,.78,.005);break;
      case 'rebound':
        strike(.235,.97,1.22);steel(.011,.84,.98);
        sweep(.061,.236,87,572,.62,.009,4.2);
        air(.045,.226,2160,.61,1.26,.027,4.6);break;
      case 'drop':
        // Stretch the air movement with the slowed descent. Leave a short
        // gap at the end, before the field recordings enter at contact.
        air(.045,.502,286,.54,1.22,.371,1.4);
        air(.151,.379,2050,.81,.48,.295,1.6);
        sweep(.055,.477,334,68,.23,.26,1.95);
        air(0,.134,660,.53,2.33,.032,3.6);
        air(.017,.113,3410,.64,1.43,.028,3.9);
        sweep(0,.142,808,56,.44,.012,3.2);
        sweep(0,.143,287,44,.67,.013,3.5);break;
      case 'rupture':
        // Sharp initial fracture, buckling metal, then a second low pressure wave.
        strike(.51,.89,1.47);steel(.007,.83,1.08);
        knock(.016,.68,.94);knock(.034,1.18,.69);
        air(.034,.42,1476,.65,.89,.022,4.7);
        sweep(.109,.593,126,39,.91,.007,4.8);
        air(.108,.61,175,.69,1.85,.012,4.5);
        steel(.123,.63,.83);steel(.259,.54,.39);break;
      case 'jab':
        strike(.206,1.22,1.12);knock(.014,1.19,.77);
        air(.018,.079,1060,.92,.76,.0016);break;
      case 'smash':
        strike(.35,1.01,1.33);steel(.009,.89,.81);
        knock(.022,.78,.94);knock(.055,1.23,.52);
        air(.024,.32,578,.72,.82,.009);break;
      case 'burst':
        strike(.49,.92,1.46);steel(.011,.84,.97);
        air(.012,.59,1450,.62,.9,.024,4.6);
        sweep(.005,.32,1150,87,.48);
        sweep(.015,.35,1540,122,.24);
        air(.015,.61,163,.67,1.41,.018,4.8);break;
      case 'slam': case 'spin': case 'pile': case 'bomb': case 'finish': {
        // Each shape is cached as a single voice even in a fast combo.
        const [d,p,delay]=({slam:[.42,1.04,.057],spin:[.43,1.09,.038],
          pile:[.49,.93,.069],bomb:[.58,.86,.094],finish:[.64,.81,.118]})[name];
        strike(d,p,1.52);steel(.006,.91*p,.93);
        air(.012,d,1130*p,.64,.83,.013,5.7);
        sweep(delay,d*.75,157*p,47*p,.82,.0026,4.7);
        air(delay,d*.64,217*p,.73,1.58,.004,5.7);
        if(name==='spin'){
          for(let i=0;i<3;i++)steel(delay+i*.048,1.46-.27*i,.69-.15*i);
        }else if(name==='pile'||name==='finish'){
          steel(delay,.72,.82);knock(delay,.65,1.17);
          air(delay,.13,987,.87,1.15,.0006);
        }else if(name==='bomb'){
          air(.018,.69,128,.63,1.75,.032,4.9);
          sweep(.024,.49,449,62,.42,.003);
        }
        if(name==='finish'){steel(.24,.63,.54);air(.14,.61,150,.68,1.58,.01)}
        break;
      }
      case 'block':
        thump(.15,1.58,.51);
        sweep(0,.224,740,710,.31); sweep(.003,.26,1410,1380,.26);
        sweep(0,.112,2340,2300,.18); knock(.022,1.51,.68); break;
      case 'jump':
        air(0,.22,970,.61,.87,.035,4.6); sweep(.001,.22,119,545,.23,.014,5);
        knock(0,.75,.65); break;
      case 'land':
        thump(.34,.86,.69); knock(.03,.67,.69); air(.01,.33,620,.86,.71); break;
      case 'chassis': {
        // A mass settles after the direct punch. The overtone follows the
        // same pitch fall as the low end and stays audible on phone speakers.
        let phase=0;
        for(let i=0;i<y.length;i++){
          const t=i/S,env=Math.min(1,t/.009)*Math.exp(-11*t);
          phase+=tau/S*(51+35*Math.exp(-17*t)+69*Math.exp(-94*t));
          y[i]=env*(.91*Math.sin(phase)+.33*Math.sin(2*phase)+.18*Math.sin(3*phase));
        }
        air(.004,.36,153,.85,1.42,.012,4.7);
        steel(.018,.74,.58);steel(.077,.62,.23);break;
      }
      case 'plate':
        steel(0,1.31,.94);steel(.025,.89,.39);
        sweep(.002,.291,1170,1130,.14,.002,4.6);break;
      case 'ricochet': {
        // Separate the first spray of armor from the later, smaller impacts
        // as the loose bricks fall onto the deck and bounce.
        for(let i=0;i<13;i++){
          const pitch=.73+rnd()*.74;
          let t=.032+rnd()*.32,interval=.079+rnd()*.147,level=.32+rnd()*.32;
          for(let bounce=0;bounce<4;bounce++){
            knock(t,pitch*(.935+.13*rnd()),level);
            air(t,.047,414*pitch,2,.92*level);
            t+=interval;interval*=.57;level*=.57;
          }
        }
        break;
      }
      case 'axle':
        air(0,.046,1470,.85,1.04,.0004);
        sweep(0,.083,239,125,.88,.0007,5.2);
        sweep(.003,.135,966,814,.195,.0011,5.7);
        air(.026,.076,381,1,.6,.001); break;
      case 'cable':
        // Skybridge locking pins shear and a tension cable unwinds.
        steel(.004,1.1,.94);steel(.105,.77,.55);
        sweep(.033,.52,549,144,.24,.009,4.2);
        sweep(.036,.45,878,219,.153,.002,4.4);
        air(.071,.59,343,.82,1.32,.054,4.9);
        steel(.317,.57,.42);break;
      case 'piston':
        // Ram strike, a valve opens, then a second short pressure release.
        steel(.003,.59,.94);sweep(.009,.24,141,67,.55,.004);
        air(.035,.53,3240,.71,.96,.038,3.7);
        air(.054,.63,1010,.94,1.27,.093,4.4);
        air(.241,.48,4790,1.19,.71,.029,4.5);knock(.294,.73,.36);break;
      case 'arc':
        sweep(0,.23,128,53,.62,.004);
        sweep(.011,.42,1060,110,.25,.008,4.2);
        for(let i=0;i<16;i++){
          const t=.014+rnd()**2*.421, v=1-t*1.8;
          air(t,.03,5200,1.18,1.08*v,.00022);
          sweep(t,.049,2540+rnd()*1450,194,.32*v,.00016);
        }
        air(.028,.51,561,.8,1.27,.044);break;
      case 'surge':
        // Water moves as a low wall, breaks, then falls back as droplets.
        air(0,.59,252,.62,2.7,.068,4.4);
        air(.043,.72,2130,.61,.95,.108,4.35);
        air(.183,.63,678,1.16,1.18,.049,4.6);
        for(let i=0;i<21;i++){
          const t=.066+.561*rnd(),f=315+1080*rnd();
          sweep(t,.054,f,f*2.07,.23*(1-t),.003,5);
          air(t,.041,f*2,.83,.44*(1-t));
        }
        break;
      case 'freight':
        steel(.003,.81,1.12);steel(.122,.56,.92);steel(.297,.48,.63);
        air(.042,.72,171,.54,1.81,.027,4.3);
        air(.061,.49,1680,2.5,1.23,.058,4.1);
        sweep(.112,.44,833,466,.18,.039,4.7);
        sweep(.133,.39,1304,664,.09,.053,5);
        steel(.527,.88,.28);break;
      case 'ko':
        thump(.99,.81,1.3); air(.009,.8,390,.66,1.46,.017,4.6);
        sweep(.014,.74,670,44,.47,.003,4);
        sweep(.044,.85,1120,63,.24,.005,5);
        air(.094,.91,1800,.88,.74,.068,4.5); break;
      case 'win':
        thump(.62,1.06,.92);
        air(0,.8,1330,.87,.89,.074,4.3);
        sweep(.023,.59,210,1360,.26,.052,4);
        for(let i=0;i<15;i++) knock(.08+rnd()*.61,1.1+rnd()*.7,.17);
        break;
      case 'lose':
        thump(.48,.94,.74); air(.05,.82,540,.91,.63,.04);
        sweep(.016,1.08,329,41,.31,.04,3.6);
        sweep(.044,.88,651,67,.14,.03,4.3); knock(.77,.66,.29); break;
      case 'bits': case 'scatter': {
        const big=name==='scatter';
        for(let i=0;i<(big?17:7);i++){
          let t=.006+(big?.32:.126)*rnd(), dt=.045+rnd()*(big?.21:.095);
          let v=.45+rnd()*.48, p=.68+rnd()*.97;
          for(let j=0;j<(big?5:4);j++){
            knock(t,p*(.92+.16*rnd()),v);
            t+=dt; dt*=.61; v*=.61;
          }
        }
        break;
      }
    }
    for(let i=0;i<y.length;i++) {
      const v=y[i];
      y[i]=v/Math.sqrt(1+v*v)*Math.min(1,(y.length-i)/340);
    }
    bank.set(key,b);
    return b;
  }

  // Spread prewarming over idle frames after the first user gesture.
  function warm() {
    if(!window.requestIdleCallback) return;
    const queue=['swing','jab','bits','chassis','smash','heavySwing','fight','burst',
      'spin','pile','bomb','slam','finish',...Object.keys(finishSounds),
      'scatter','jump','block','land','plate','ricochet','ko','win','lose',...stageSounds];
    if(liveTakes){
      // Decode a single variation per idle turn. Never block the first input.
      const pcm=[];
      for(let i=0;i<4;i++)for(const name of families)pcm.push([name,i]);
      queue.unshift(...pcm)
    }
    function next(){
      if(!ctx || ctx.state==='closed') return;
      try { const item=queue.shift();if(Array.isArray(item))sample(...item);else sample(item,0); } catch (_) { return; }
      if(queue.length) window.requestIdleCallback(next);
    }
    window.requestIdleCallback(next);
  }

  function unlock() {
    if(muted || pending) return;
    try {
      if(!ctx || ctx.state==='closed') {
        const Audio=window.AudioContext || window.webkitAudioContext;
        if(!Audio) return;
        bank.clear();tracks.clear();setting=null;voices.clear();
        ctx=new Audio({latencyHint:'interactive'});
        const comp=ctx.createDynamicsCompressor();
        comp.threshold.value=-11; comp.knee.value=6; comp.ratio.value=6;
        comp.attack.value=.002; comp.release.value=.089;
        bus=ctx.createGain(); bus.gain.value=.8;
        bus.connect(comp);
        // A close fracture and a delayed piece of debris can peak together
        // faster than the compressor reacts. Round only the very top of the mix.
        const output=ctx.createGain();
        output.gain.value=ctx.createWaveShaper ? .94 : .74;
        if(ctx.createWaveShaper){
          const limit=ctx.createWaveShaper(),curve=new Float32Array(4097);
          for(let i=0;i<curve.length;i++){
            const x=i/2048-1,a=Math.abs(x);
            curve[i]=Math.sign(x)*(a<.66?a:.66+.27*Math.tanh((a-.66)/.27))
          }
          limit.curve=curve;
          comp.connect(limit);limit.connect(output)
        }else comp.connect(output);
        output.connect(ctx.destination);
        warm();
      }
      if(ctx.state!=='running') {
        pending=true;
        // A blocked resume can remain pending until the next genuine gesture.
        Promise.resolve(ctx.resume()).catch(()=>{}).then(()=>{pending=false;});
        setTimeout(()=>{pending=false;},220);
      }
    } catch (_) { pending=false; }
  }

  const throws=new Set(['spin','pile','bomb','finish','slam']);
  const direct=name=>name==='jab'||name==='smash'||name==='burst'||throws.has(name);
  function voice(name,pan,vol,rate,delay=0,take=0) {
    // Reserve the last slots for direct contact and knockout sounds.
    if(voices.size>=(direct(name)||name==='ko'||families.includes(name)||name==='rupture'?44:30))return;
    const source=ctx.createBufferSource(), gain=ctx.createGain();
    source.buffer=sample(name,take);
    source.playbackRate.value=rate;
    gain.gain.value=vol;
    source.connect(gain);
    let end=gain;const S=spot&&spot.f===window.soundFrame?spot:null;
    if(ctx.createPanner&&near3d<16&&(pan||S)){
      // Heard with two ears: which side, how high, in front or behind, and how far.
      end=ctx.createPanner();near3d++;end.panningModel='HRTF';end.distanceModel='inverse';end.refDistance=9;end.maxDistance=120;end.rolloffFactor=.75;
      const d=S?clamp(S.d,3,90):12,az=S?S.az+(pan-S.pan)*.9:clamp(pan,-1,1)*1.35,el=S?S.el:.05,x=Math.sin(az)*Math.cos(el)*d,y=Math.sin(el)*d,z=-Math.cos(az)*Math.cos(el)*d;
      if(end.positionX){end.positionX.value=x;end.positionY.value=y;end.positionZ.value=z}else end.setPosition(x,y,z);
      let head=gain;if(d>18){head=ctx.createBiquadFilter();head.type='lowpass';head.frequency.value=Math.max(1400,17000-d*190);gain.connect(head)}head.connect(end);
    }else if(ctx.createStereoPanner) {
      end=ctx.createStereoPanner(); end.pan.value=clamp(pan,-1,1);
      gain.connect(end);
    }
    end.connect(bus);if(echo&&vol>.16)end.connect(echo);const is3d=!!end.panningModel;
    const item={source,gain};
    source.onended=()=>{
      voices.delete(item);if(is3d)near3d--;
      source.disconnect(); gain.disconnect(); if(end!==gain) end.disconnect();
    };
    source.start(ctx.currentTime+delay);
    voices.add(item);
  }

  // One dispatch per actual collision, never on wind-up. A sweep and its landing
  // can be a second apart. Take their timing from the two physics contacts.
  // A falling sine under each blow. You feel it more than you hear it.
  // Real bricks landing on bricks, one small recorded clink per landing.
  let lastTick=0;
  // Put any sound at a real place in the arena. The camera is the listener.
  let spot=null,near3d=0,echo=null,echoZone=-1,songEl=null,songGain=null,songLevel=.5;
  window.soundFrame=0;
  window.hearAt=(x,y,z)=>{const m=window.earPose;if(!m)return 0;const a=m[0]*x+m[4]*y+m[8]*z+m[12],b=m[1]*x+m[5]*y+m[9]*z+m[13],c=m[2]*x+m[6]*y+m[10]*z+m[14],d=Math.hypot(a,b,c)||1,az=Math.atan2(a,-c);spot={f:window.soundFrame,d,az,el:Math.asin(clamp(b/d,-1,1)),pan:clamp(a/Math.max(6,Math.hypot(a,c)),-1,1)};return spot.pan};
  window.crashAt=(name,x,y,z,level,rate=1,delay=0)=>{if(!liveTakes||!ctx||ctx.state!=='running'||muted||voices.size>34)return;try{const p=window.hearAt(x,y,z);take(name,p,level,rate,delay)}catch{}};
  // Each arena answers back: short and hard in the vaults, long in the cavern, thin outdoors.
  window.roomEcho=zone=>{if(!ctx||zone===echoZone||!ctx.createConvolver)return;echoZone=zone;const [len,tone,wet]=({7:[1.5,.35,.30],10:[1.3,.30,.24],11:[2.4,.28,.36],14:[2.1,.18,.32],1:[1.4,.2,.24],2:[1.6,.4,.26],9:[.9,.25,.18],13:[.35,.1,.08]})[zone]||[.8,.3,.16];
    try{const n=ctx.sampleRate*len|0,ir=ctx.createBuffer(2,n,ctx.sampleRate);for(let c=0;c<2;c++){const q=ir.getChannelData(c);let l=0;for(let i=0;i<n;i++){const k=i/n;l+=(tone+.1)*(Math.random()*2-1-l);q[i]=l*Math.pow(1-k,3.2)*(i<400?i/400:1);}for(let t=0;t<7;t++){const j=(.011+.019*t+.008*Math.random()*t)*ctx.sampleRate|0;if(j<n)q[j]+=(.55-.06*t)*(Math.random()<.5?-1:1)}}
      const old=echo,cv=ctx.createConvolver(),inp=ctx.createGain(),out=ctx.createGain();cv.buffer=ir;out.gain.value=wet;inp.connect(cv);cv.connect(out);out.connect(bus);echo=inp;if(old)setTimeout(()=>{try{old.disconnect()}catch{}},2600)}catch{}};
  // Soundtrack: streams, loops, and ducks under the big hits.
  window.songDuck=(k=.5,hold=.25)=>{if(!songGain||!ctx)return;const t=ctx.currentTime,g=songGain.gain;g.cancelScheduledValues(t);g.setTargetAtTime(songLevel*(1-k),t,.02);g.setTargetAtTime(songLevel,t+hold,.35)};
  window.songSet=(level,on)=>{songLevel=level;if(!window.SOUNDTRACK||!ctx)return;try{if(!songEl){songEl=new window.Audio(window.SOUNDTRACK);songEl.loop=true;songEl.preload='auto';const s=ctx.createMediaElementSource(songEl);songGain=ctx.createGain();songGain.gain.value=0;s.connect(songGain);songGain.connect(ctx.destination)}
    if(on&&level>0){songEl.play().catch(()=>{});songGain.gain.setTargetAtTime(level,ctx.currentTime,.25)}else{songGain.gain.setTargetAtTime(0,ctx.currentTime,.08);setTimeout(()=>{if(songLevel===0||muted||document.hidden)songEl.pause()},400)}}catch{}};
  window.brickTick=(pan,level)=>{
    if(!liveTakes||!ctx||ctx.state!=='running'||muted||ctx.currentTime-lastTick<.055||voices.size>22)return;
    lastTick=ctx.currentTime;try{take(rnd()<.65?'clank':'brick',clamp(pan,-1,1),.1+.26*level,1.15+.5*rnd())}catch{}
  };
  window.brickBoom=w=>{
    window.songDuck(Math.min(.65,.3*w),.12+.2*w);
    if(!ctx||ctx.state!=='running'||muted||!bus)return;
    try{
      const t=ctx.currentTime,o=ctx.createOscillator(),g=ctx.createGain(),d=.16+.24*Math.min(2,w);
      o.type='sine';o.frequency.setValueAtTime(132+30*w,t);o.frequency.exponentialRampToValueAtTime(31,t+d*.8);
      g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.min(.6,.2*w),t+.006);g.gain.exponentialRampToValueAtTime(.0001,t+d);
      o.connect(g);g.connect(bus);o.onended=()=>{o.disconnect();g.disconnect()};o.start(t);o.stop(t+d+.02)
    }catch{}
  };
  function contact(event,pan=0,zone=0){
    if(!ctx||muted||ctx.state!=='running')return;
    const {move,landing,heavy,blocked,parry,kind,loss=0}=event;
    const p=Number.isFinite(pan)?clamp(pan,-1,1):0;
    if(!liveTakes){
      const alias=landing?'slam':({kick:'smash',round:'spin',trip:'plate',sweep:'comboHit',hazard:'slam',wall:'ricochet'})[move];
      play(blocked?'block':kind?.[0]||alias||move,p);
      impact(zone,heavy?1.11:.61,p,blocked?'guard':move);return
    }
    try{
      const now=ctx.currentTime, variation=.97+.06*rnd();
      if(blocked){
        // No shatter when the armor holds. A chipped guard loses just a few bricks.
        voice('block',p,parry?.73:.52,parry?1.21:.96);
        if(loss>0)take('brick',p,.59,variation*1.08);
        return
      }
      if(move==='wall'){
        take('clank',p,.75,variation*.84);
        take('masonry',p*.74,.6,variation*.98,.009);return
      }
      combo=now-lastHit<.64?Math.min(combo+1,5):0;lastHit=now;
      const jab=move==='jab',low=move==='trip'||move==='sweep';
      const power=move==='grab'||move==='burst',floor=landing||move==='hazard'||move==='grab';
      const slow=kind?.[0]==='pile'?.8:kind?.[0]==='spin'?.96:kind?.[0]==='bomb'?.86:.91;
      const weight=clamp(loss/18,0,1);
      if(jab||low&&!landing){
        const accent=!jab||combo%3===2;
        take('ball',p*.3,accent?.8:.55,variation*(accent?1.05:1.24));
        take('brick',p,accent?1.15:1.02,variation*(accent?.89:1.04),.002);
        if(accent)take('masonry',p*.67,.56,variation*.98,.005);
        if(loss>0)take('crush',p*.8,.29+.25*weight,variation*1.09,.025);
        return
      }
      // Body of the blow stays near center. The fracture follows the opponent.
      const big=floor||power,rate=variation*(big?slow:move==='round'?.94:1.02);
      take('ball',p*.34,power?1.25:big?1.12:.95,rate*.96);
      if(big||weight>.6)take('wreck',p*.2,.5+.35*weight,variation*(power?1:1.12),.01);
      take('masonry',p*.87,big?.78:.93,variation*(floor?.86:1.02),.004);
      if(loss>0){
        take('crush',p,.62+.35*weight,variation*(big?.86:.97),.016);take('clank',-p*.5,.2+.25*weight,variation*1.18,.11);
        if(big||move==='round'){
          const dir=p>=0?-1:1;
          take(big?'rubble':'clank',dir*(.26+.32*Math.abs(p)),power?.56:big?.44:.28,
               variation*(power?.94:1.09),floor?.061:.089);
        }
      }
      quietUntil=Math.max(quietUntil,now+(big?.48:.23))
    }catch(_){ /* A lost audio device must not stop a match. */ }
  }

  // The simulation owns timing. No delayed hit sequence can outlive a pause or reset.
  function finale(style,beat,pan=0,force=1) {
    if(muted||!ctx||ctx.state!=='running')return;
    const [motion,metal,pitch]=finishes.get(style)||finishes.get('orbit');
    const p=Number.isFinite(pan)?clamp(pan,-1,1):0;
    const now=ctx.currentTime;
    try {
      const last=style==='lastbrick';
      if(last&&beat==='lift')voice('launch',-p*.42,.29,1.16);
      if(beat==='start'){
        lastCrash=quietUntil=-10;
        voice('capture',p,.66,pitch);
      }else if(beat==='lift'){
        voice(motion,p*.77,.67,pitch);
        voice(metal,-p*.55,metal==='surge'?.62:.36,pitch*1.12,.014);
      }else if(beat==='hit'||beat==='bounce'){
        const bounce=beat==='bounce';
        if(liveTakes){
          const power=clamp(force,.68,1.75);
          const rate=clamp(1.05-.16*(power-.62)+.14*(pitch-1),.78,1.11);
          take('ball',p*.3,1+.14*power,rate*.95);take('masonry',p*.75,.9,rate,.003);if(power>1.3)take('wreck',-p*.2,.72,rate*1.04,.012);
          take(bounce?'masonry':'brick',p,.65,rate*1.02,.004);
          take('crush',p*.75,bounce?.76:.57,rate,.021);
          if(bounce)take('rubble',-p*.63,last?.53:.39,rate*1.14,.079);
          quietUntil=now+.37
        }else{
          voice(bounce?'rebound':'comboHit',p*.71,bounce?.73:.66,pitch);
          voice(bounce?metal:'axle',-p*.76,bounce?.38:.32,pitch,.043);
        }
      }else if(beat==='fall'){
        // Pull back ringing steel and arena before the release.
        quietUntil=now+1.67;
        for(const {gain} of voices)gain.gain.setTargetAtTime(0,now,.016);
        voice('drop',p*.74,.57,.522+(pitch-1)*.092);
      }else if(beat==='crash'){
        lastCrash=now;quietUntil=now+1.21;
        if(liveTakes){
          // Flare and initial break happen on the KO frame. Let fragments spread
          // past the bots before the distant debris rolls into the arena melt.
          for(const {gain} of voices)gain.gain.setTargetAtTime(0,now,.009);
          const rate=last?.8:.953+.13*(pitch-1);
          const side=p<0?-1:1;
          take('wreck',p*.3,last?1.39:1.27,rate);
          take('masonry',p*.8,.78,rate*1.12,.004);
          take('crush',p*.88,last?.98:.84,rate*1.06,.016);
          take('rubble',side*.52,.89,rate,.077);
          take('clank',-side*.71,.57,rate*1.12,.19);
          // A building coming down: a second ball, the wall, then bricks for two seconds.
          take('ball',0,1.35,.7,.02);take('wreck',-p*.3,1.05,rate*.78,.16);take('wreck',side*.6,.7,rate*1.15,.42);
          take('rubble',-side*.4,.85,rate*.82,.34);take('rubble',side*.7,.6,rate*1.1,.95);take('clank',side*.3,.5,rate*.9,.62);
          if(last)take('rubble',-side*.56,.57,.92,.36)
        }else{
          voice('rupture',p*.3,1.08,.94+.18*(pitch-1));
          voice(metal,-p*.88,.36,pitch*.78,.143)
        }
      }
    }catch(_){ /* Sound device loss must not interrupt a finishing move. */ }
  }

  function play(event,pan=0,power=1) {
    if(muted || !ctx || (!pending && ctx.state!=='running') ||
       !Object.prototype.hasOwnProperty.call(lengths,event)) return;
    // Don't accumulate a backlog if audio is gesture-blocked.
    if(ctx.state!=='running' && voices.size>0) return;
    try {
      const v=clamp(power,.5,2), p=clamp(pan,-1,1);
      let rate=.965+.07*rnd(), vol=.87*Math.sqrt(v);
      const hit=direct(event),heavy=throws.has(event)||event==='burst';
      if(hit) {
        combo=ctx.currentTime-lastHit<.64 ? Math.min(combo+1,5) : 0;
        lastHit=ctx.currentTime;
        // A third punch in a chain lands lower and heavier.
        const accent=event==='jab'&&combo%3===2;
        rate=(rate+(heavy?0:combo*.012))*(accent?.86:.985)*Math.pow(v,-.09);
        vol*=event==='jab'?(accent?1.31:1.19):heavy?1.07:1.14;
      }
      if(event==='menu'||event==='select') vol*=.79;
      // Leave the first transient to the physical crash. Bring the KO in behind it.
      const afterCrash=event==='ko'&&ctx.currentTime-lastCrash<.11;
      if(afterCrash&&liveTakes)return;
      if(liveTakes&&(event==='bits'||event==='scatter')){
        // Simulation-timed fragments on the transition and final deck bounce.
        take(event==='bits'?'clank':'crush',p,vol*.59,rate*.88);
        return
      }
      voice(event,p,afterCrash?vol*.56:vol,rate,afterCrash?.052:0);
      if(hit || event==='ko') {
        const big=event==='ko'||heavy;
        voice(big?'scatter':'bits',p*.79,event==='jab'?.44:.66,rate*(big?.88:1),big?.052:.035,Math.floor(rnd()*4));
        if(big) voice('bits',-p*.57,.45,.93+rnd()*.21,.195);
      }
    } catch (_) { /* A lost sound device must never interrupt play. */ }
  }

  // Layered under the immediate hit sample. Keep the low end near center,
  // pan the arena reaction to the strike, and let debris cross the stereo field.
  function impact(zone,force,pan=0,kind='jab') {
    if(muted || !ctx || ctx.state!=='running' || !Number.isFinite(force) ||
       force<=0 || voices.size>=22) return;
    if(kind==='finish'&&liveTakes&&ctx.currentTime-lastCrash<.12)return;
    const p=Number.isFinite(pan)?clamp(pan,-1,1):0;
    const f=clamp(force,0,1.4), weight=Math.sqrt(f/1.4);
    const guard=kind==='guard', wall=kind==='wall', ground=kind==='land';
    const rate=(1.29-.4*weight)*(.962+.076*rnd());
    try {
      if(guard||wall)voice('plate',p*.84,(guard?.46:.38)*weight,rate*(wall?.75:1),.004);
      if(!guard)voice('chassis',p*.28,(ground?.37:.47)*weight,rate,.011);
      if(guard || kind==='jab' || (f<.23&&!wall))return;
      const material=stageSounds[arenaBase(zone|0)]||stageSounds[0];
      voice(material,p*.79,(ground?.26:.43)*weight,rate,.039);
      if(!ground&&f>=.4){
        voice('ricochet',-p*.58,(kind==='finish'?.25:.36)*weight,
          .88+.23*rnd(),.076+.042*weight,rnd()<.5?0:1);
      }
    } catch (_) { /* A lost sound device must never interrupt play. */ }
  }

  // Short, phase-independent, seamless loops. Their envelopes, playback
  // speeds and stereo positions follow the objects on the rendered frame.
  const rooms=[['wind','drive','drive'],['roar','motor','mist'],['coil','drive','drive'],
               ['roar','mist','mist'],['wind','motor','mist'],['coil','motor','drive']];
  [0,0,3,1,3,4,2,2,5].forEach((b,i)=>rooms[i+6]=rooms[b]);
  const tracks=new Map();
  let setting=null;
  function loopBuffer(kind){
    if(tracks.has(kind))return tracks.get(kind);
    const sr=12000,n=3*sr,over=1200,data=ctx.createBuffer(1,n,sr),samples=data.getChannelData(0);
    let seed=34763,sub=0,bass=0,mid=0,high=0;
    for(let i=-over;i<n;i++){
      const white=(((seed=Math.imul(seed,1664525)+1013904223)>>>0)/2147483648)-1;
      sub+=.014*(white-sub);bass+=.073*(white-bass);mid+=.24*(white-mid);high+=.74*(white-high);
      const phase=tau*i/sr,low=bass-sub,body=mid-bass,hiss=high-mid;
      let v;
      switch(kind){
        case 'wind':v=low*1.3+body*.49+hiss*.086;break;
        case 'roar':v=low*1.12+body*.71+hiss*.24;break;
        case 'drive':v=low*1.29+body*.6+hiss*.12+.097*Math.sin(phase*216)+.052*Math.sin(phase*431);break;
        case 'coil':v=low*.86+body*.22+.16*Math.sin(phase*62)+.10*Math.sin(phase*124.333333333)+.05*Math.sin(phase*193);break;
        case 'motor':v=low*1.28+body*.26+.13*Math.sin(phase*71)+.081*Math.sin(phase*143)+.059*Math.sin(phase*213);break;
        default:v=body*.6+hiss*.47;
      }
      // Overlap the pre-roll with the tail so adjacent samples stay continuous.
      if(i<0)samples[i+n]=v;
      else if(i<n-over)samples[i]=v;
      else{
        const f=(n-i)/over;
        samples[i]=v*f+samples[i]*(1-f)
      }
    }
    tracks.set(kind,data);return data
  }
  function quiet(){
    if(!setting)return;
    const previous=setting;setting=null;
    const now=ctx.currentTime;
    for(const a of previous.channels){
      try{
        a.gain.gain.cancelScheduledValues(now);
        a.gain.gain.setTargetAtTime(0,now,.006);
        a.src.stop(now+.034);
      }catch(_){a.src.onended()}
    }
  }
  function install(zone){
    setting={zone,channels:[],clock:-10,last:null};
    for(const name of rooms[zone]){
      const src=ctx.createBufferSource(),gain=ctx.createGain();
      const panner=ctx.createStereoPanner?.();src.loop=true;src.buffer=loopBuffer(name);
      gain.gain.value=0;src.connect(gain);
      if(panner){gain.connect(panner);panner.connect(bus)}else gain.connect(bus);
      src.onended=()=>{src.disconnect();gain.disconnect();panner?.disconnect()};
      setting.channels.push({src,gain,panner});
      src.start(ctx.currentTime,setting.channels.length*.52);
    }
  }
  function venue(zone,t,mode){
    if(!ctx||ctx.state!=='running'||muted||window.document?.hidden||!rooms[zone]||
       !Number.isFinite(t)||(mode!=='tour'&&mode!=='lobby'&&mode!=='fight')){quiet();return}
    try{
      if(setting?.zone!==zone){quiet();install(zone)}
      const now=ctx.currentTime;
      if(now-setting.clock<.023&&setting.mode===mode)return;
      setting.mode=mode;setting.clock=now;
      const trim=mode==='tour'?1:mode==='lobby'?.29:now<quietUntil?.035:.55;
      function mix(i,amount,pan,rate){
        const {src,gain,panner}=setting.channels[i];
        gain.gain.setTargetAtTime(trim*amount,now,.065);
        panner?.pan.setTargetAtTime(clamp(pan,-.9,.9),now,.06);
        src.playbackRate.setTargetAtTime(rate,now,.083)
      }
      const {sin,abs}=Math;
      if(zone===0||zone===2){
        const city=zone===0;
        mix(0,city?.071:.082,0,city?.85:1+.024*sin(.94*t));
        for(let i=0;i<2;i++){
          const dir=i?-1:1;
          let d;
          if(city){
            const f=t*(i?10.67:8.57)/56;
            const a=((f+.408)%1-.5)*56,b=((f+(i?.917:.905))%1-.5)*56;
            d=abs(a)<abs(b)?a:b
          }else d=((t/(i?10.7:8.48)+(i?.678:.29))%1-.5)*(i?57:43);
          const near=1/(1+d*d/(city?19:31));
          mix(i+1,(i?.105:.143)*near,d*dir*.125,(i?1.25:.91)-.245*Math.tanh(.16*d))
        }
      }else if(zone===1){
        const left=sin(1.21*t-1.21),right=sin(1.21*t+1.21);
        mix(0,.081+.011*sin(1.63*t),.16*sin(.87*t),.81);
        mix(1,.067+.031*abs(right-left),.31*left,.74+.11*left);
        mix(2,.026+.098*Math.max(0,left,right)**8,left>right?-.65:.65,.81+.18*right)
      }else if(zone===3){
        mix(0,.116+.012*sin(.87*t),0,.89);
        mix(1,.051+.019*sin(1.38*t),-.72,.79);
        mix(2,.054+.017*sin(1.64*t),.72,1.09)
      }else if(zone===5){
        mix(0,.083+.017*sin(1.8*t),0,.74);
        mix(1,.062+.022*sin(t*1.3),-.63,.79);
        mix(2,.048+.034*Math.max(0,sin(t*2.3))**4,.63,.88);
      }else{
        // Arc length, speed and wheelbase agree with the train model.
        const s=13-t*13.2;
        const engine=((s%77)+115.5)%77-38.5;
        const near=1/(1+engine*engine/78);
        mix(0,.055+.023*sin(t*1.2),-.24,.92);
        mix(1,.023+.178*near,engine*.074,.92+.22*Math.tanh(.15*engine));
        mix(2,.019+.086*near,(engine+1.87)*.077,.97+.23*Math.tanh(.18*engine));
        if(setting.last!==null&&t>setting.last&&t-setting.last<.18){
          // A wheel striking the nearest rail joint has an independent sharp attack.
          for(let j=0;j<5;j++){
            const axle=engine+(j?7.7+(j-1)*7.11:0),gap=j?1.92:2.565;
            for(const side of [-gap,gap])for(const wheel of [-.63,.63]){
              const x=axle+side+wheel;
              if(x<=0&&x+13.2*(t-setting.last)>0)voice('axle',.04,trim*(j?.175:.215),.89+.04*j)
            }
          }
        }
        setting.last=t
      }
    }catch(_){quiet()}
  }

  function stop() {
    quiet();
    combo=0; lastHit=lastCrash=quietUntil=-10;
    if(!ctx) return;
    const now=ctx.currentTime;
    for(const {source,gain} of voices) {
      try {
        gain.gain.setTargetAtTime(0,now,.003);
        source.stop(now+.018);
      } catch (_) {}
    }
    voices.clear();
  }

  function setMuted(value) {
    muted=!!value;
    if(muted) stop(); else unlock();
  }
  window.fx={unlock,setMuted,play,contact,impact,venue,stop,finale};
})();
