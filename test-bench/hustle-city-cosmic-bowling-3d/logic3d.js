/* Hustle City Cosmic Bowling — 3D REBUILD: pure game logic.
   Scoring (5 frames, 5th = 10th rules), lane physics (rigid-body pins on
   the lane plane), throw parsing, AI rivals, career, balls, economy.
   No DOM, no Three.js. Node-testable (see sim3d.js).
   Mechanics copied from the published design of the top bowling games
   (see ../compare/best-parts.md); all code, names and art are original
   J-Dawgs work. Throw integrity (parseThrow deadzone + dip averaging,
   needle centre snap) carried over verbatim from the proven v3 build.
   (c) 2026 J-Dawgs Industries. */
'use strict';

/* ================= lane & physics constants (metres) ================= */
const LANE = {
  width: 1.06, halfWidth: 0.53,
  gutterCentre: 0.615,
  headPinZ: 18.29, deckEndZ: 19.75, pitZ: 20.4,
  ballR: 0.108, pinR: 0.0605, pinMass: 1.58,
  pinSpacing: 0.3048, rowDepth: 0.2639,
};

function rackPositions() {
  const s = LANE.pinSpacing, d = LANE.rowDepth, z0 = LANE.headPinZ;
  return {
    1: [0, z0],
    2: [-s / 2, z0 + d], 3: [s / 2, z0 + d],
    4: [-s, z0 + 2 * d], 5: [0, z0 + 2 * d], 6: [s, z0 + 2 * d],
    7: [-1.5 * s, z0 + 3 * d], 8: [-s / 2, z0 + 3 * d], 9: [s / 2, z0 + 3 * d], 10: [1.5 * s, z0 + 3 * d],
  };
}
function makeRack(pinNums) {
  const pos = rackPositions();
  return (pinNums || [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]).map(n => ({
    n, x: pos[n][0], z: pos[n][1], ox: pos[n][0], oz: pos[n][1],
    vx: 0, vz: 0, spin: 0, down: false, gone: false, hit: false, peak: 0, maxSp: 0, inPit: false,
  }));
}

/* ================= balls =================
   Three stat types (Bowling Crew's published system): Power (heavy,
   drives through big sets), Bounce (pins leave at higher velocity —
   split medicine), Precise (light, maximum aim control). Stats 0..20:
   power -> mass & drive, spin -> hook potential, accuracy -> needle
   centre snap width, control -> needle sweep speed. No single best
   ball: the right ball depends on the shot. Upgrades raise all four
   working stats; everything is earned by playing — no paywalls. */
const BALLS = [
  { id: 'house-rock',     name: 'House Rock',      type: 'Precise', rarity: 'Common', stats: { power: 11, spin: 4,  accuracy: 10, control: 6  }, skin: { base: '#c8ccd4', glow: '#7fb2ff', swirl: '#5b7fa6' }, blurb: 'The chrome house ball. Honest and free — it just bowls.' },
  { id: 'chrome-comet',   name: 'Chrome Comet',    type: 'Power',   rarity: 'Common', stats: { power: 14, spin: 5,  accuracy: 6,  control: 4  }, skin: { base: '#dfe6ee', glow: '#38b6ff', swirl: '#1c6fd9' }, blurb: 'Polished chrome with a comet heart. Plows the rack and keeps driving.' },
  { id: 'nebula-bouncer', name: 'Nebula Bouncer',  type: 'Bounce',  rarity: 'Common', stats: { power: 11, spin: 6,  accuracy: 7,  control: 6  }, skin: { base: '#3a1150', glow: '#ff4fd8', swirl: '#8a2be2' }, blurb: 'Magenta nebula resin. Pins jump off it — splits beware.' },
  { id: 'starlight',      name: 'Starlight Sniper', type: 'Precise', rarity: 'Common', stats: { power: 10, spin: 3,  accuracy: 13, control: 8  }, skin: { base: '#101c3a', glow: '#bfe0ff', swirl: '#e8f4ff' }, blurb: 'Dead-eye accuracy. Built to pick off single pins.' },
  { id: 'gas-giant',      name: 'Gas Giant',       type: 'Power',   rarity: 'Rare',   stats: { power: 16, spin: 6,  accuracy: 6,  control: 5  }, skin: { base: '#4a2410', glow: '#ffb35c', swirl: '#d97b2b' }, blurb: 'A banded planet of a ball. The heaviest thing on the rack.' },
  { id: 'moonshot',       name: 'Moonshot',        type: 'Precise', rarity: 'Rare',   stats: { power: 11, spin: 4,  accuracy: 14, control: 9  }, skin: { base: '#8f97a3', glow: '#e8ecf2', swirl: '#5c6470' }, blurb: 'Cratered grey moonstone. A laser for ugly leaves.' },
  { id: 'void-walker',    name: 'Void Walker',     type: 'Power',   rarity: 'Epic',   stats: { power: 18, spin: 8,  accuracy: 7,  control: 6  }, skin: { base: '#05060a', glow: '#9d6bff', swirl: '#4b1d96' }, blurb: 'A black hole in ball form. Bends late and hits like a truck.' },
  { id: 'pulsar',         name: 'Pulsar',          type: 'Bounce',  rarity: 'Epic',   stats: { power: 12, spin: 7,  accuracy: 8,  control: 8  }, skin: { base: '#062a33', glow: '#3ff7e0', swirl: '#0e7f8c' }, blurb: 'A spinning neutron star. Pins leave the deck at escape velocity.' },
  { id: 'quasar-queen',   name: 'Quasar Queen',    type: 'Precise', rarity: 'Epic',   stats: { power: 12, spin: 6,  accuracy: 15, control: 10 }, skin: { base: '#2a0a3a', glow: '#e07bff', swirl: '#a03fd9' }, blurb: 'The brightest object in the alley. Control like a laser.' },
  { id: 'galaxy-chrome',  name: 'Galaxy Chrome',   type: 'Power',   rarity: 'Legendary', unlockCards: 12, stats: { power: 19, spin: 9,  accuracy: 13, control: 10 }, skin: { base: '#0b0d14', glow: '#e8f4ff', swirl: '#7a5cff', pattern: 'galaxy' }, blurb: 'Black chrome shot through with the whole colour mix — red, blue, green, purple, silver. The best ball in the building, and it looks like it.' },
  { id: 'skull-king',     name: 'Skull King',      type: 'Power',   rarity: 'Legendary', unlockCards: 20, stats: { power: 20, spin: 7,  accuracy: 8,  control: 5  }, skin: { base: '#e8eef2', glow: '#cfd8e2', swirl: '#8a97a5', pattern: 'clear', rough: 0.05 }, blurb: 'A full skull sealed inside solid clear resin. The biggest, heaviest ball in the building — the crown of the rack, priced like it.' },
];
/* Cards needed to unlock a ball (v18 progression): the roster
   standard is UNLOCK_CARDS; a ball may carry its own price
   (Galaxy Chrome, the top of the rack, costs more). */
function unlockCost(ball) { return (ball && ball.unlockCards) || UNLOCK_CARDS; }
const BALL_BY_ID = Object.fromEntries(BALLS.map(b => [b.id, b]));
const MAX_LEVEL = 10;
const UNLOCK_CARDS = 5;
const RARITY_MULT = { Common: 1, Rare: 1.6, Epic: 2.5, Legendary: 4 };

function ballStatsAt(ball, level) {
  const s = ball.stats, lv = Math.max(1, Math.min(MAX_LEVEL, level || 1));
  if (ball.id === 'house-rock') return { ...s };
  const k = lv - 1;
  return {
    power: s.power + 0.35 * k, spin: s.spin + 0.30 * k,
    accuracy: s.accuracy + 0.25 * k, control: s.control + 0.20 * k,
  };
}
function upgradeCost(ball, level) {
  return { cards: level, chips: Math.round(25 * level * RARITY_MULT[ball.rarity]) };
}

/* ================= scoring — 5 frames, 5th plays like the 10th =========
   rolls: flat pin counts in throw order. Frames 1-4 standard; frame 5
   sums its own rolls (2 or 3). Perfect game = 150. */
function scoreGame5(rolls) {
  let total = 0, ri = 0;
  const frames = [];
  for (let f = 0; f < 5; f++) {
    const start = ri;
    if (f < 4) {
      if (rolls[ri] === 10) { total += 10 + (rolls[ri + 1] || 0) + (rolls[ri + 2] || 0); ri += 1; }
      else if ((rolls[ri] || 0) + (rolls[ri + 1] || 0) === 10) { total += 10 + (rolls[ri + 2] || 0); ri += 2; }
      else { total += (rolls[ri] || 0) + (rolls[ri + 1] || 0); ri += 2; }
    } else {
      const mine = rolls.slice(ri);
      total += mine.reduce((a, b) => a + b, 0);
      ri += mine.length;
    }
    frames.push({ rolls: rolls.slice(start, ri), cum: total });
  }
  return { total, frames };
}
/* Running score: a frame's cumulative shows only once every roll it
   depends on has been thrown (standard scoreboard behaviour). */
function scoreSoFar5(rolls) {
  let total = 0, ri = 0;
  const frames = [];
  for (let f = 0; f < 5; f++) {
    const start = ri;
    let cum = null;
    if (f < 4) {
      if (rolls[ri] === undefined) { frames.push({ rolls: [], cum: null }); break; }
      if (rolls[ri] === 10) {
        if (rolls[ri + 1] !== undefined && rolls[ri + 2] !== undefined) { total += 10 + rolls[ri + 1] + rolls[ri + 2]; cum = total; }
        ri += 1;
      } else if (rolls[ri + 1] === undefined) { frames.push({ rolls: rolls.slice(start), cum: null }); ri += 1; break; }
      else if (rolls[ri] + rolls[ri + 1] === 10) {
        if (rolls[ri + 2] !== undefined) { total += 10 + rolls[ri + 2]; cum = total; }
        ri += 2;
      } else { total += rolls[ri] + rolls[ri + 1]; cum = total; ri += 2; }
    } else {
      const mine = rolls.slice(ri);
      if (mine.length) { total += mine.reduce((a, b) => a + b, 0); cum = total; }
      ri += mine.length;
    }
    frames.push({ rolls: rolls.slice(start, ri), cum });
  }
  return { total, frames };
}

/* ================= match state machine =================
   One side's frame progression. feed(pins) records a throw of `pins`
   pins and reports what happens next. Rack rules:
   - Frames 1-4: fresh rack ball 1; strike ends the frame; else ball 2
     at the standing pins.
   - Frame 5 (like the 10th): strike -> fresh rack and keep going (max
     3 balls); after a ball-2 strike the rack resets again; if ball 2
     leaves pins, ball 3 shoots at those; a spare on balls 1+2 earns a
     third ball at a fresh rack; an open frame ends at 2 balls. */
function newSide() {
  return { rolls: [], frame: 0, ball: 0, standing: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], frameRolls: [], done: false };
}
function feedRoll(side, pinsDownNums) {
  const down = pinsDownNums.slice();
  side.rolls.push(down.length);
  side.frameRolls.push(down.length);
  side.standing = side.standing.filter(n => !down.includes(n));
  const ev = { frameEnded: false, matchEnded: false, newRack: false, pins: down.length };
  const f = side.frame, fr = side.frameRolls;
  if (f < 4) {
    if (side.ball === 0 && down.length === 10) { endFrame(side, ev); }
    else if (side.ball === 1) { endFrame(side, ev); }
    else { side.ball = 1; }
  } else {
    if (side.ball === 0) {
      if (down.length === 10) { resetRack(side); ev.newRack = true; }
      side.ball = 1;
    } else if (side.ball === 1) {
      const first = fr[0];
      if (first === 10) {
        if (down.length === 10) { resetRack(side); ev.newRack = true; }
        // else: ball 3 shoots at the pins ball 2 left standing
        side.ball = 2;
      } else if (first + down.length === 10) { resetRack(side); ev.newRack = true; side.ball = 2; }
      else { endFrame(side, ev); }
    } else { endFrame(side, ev); }
  }
  if (side.frame > 4) { side.done = true; ev.matchEnded = true; }
  return ev;
}
function resetRack(side) { side.standing = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]; }
function endFrame(side, ev) {
  ev.frameEnded = true;
  side.frame += 1; side.ball = 0; side.frameRolls = [];
  resetRack(side);
}

/* ================= generalized N-frame game (v11) =================
   The local 2-player game plays a FULL ten frames. These are the
   5-frame functions above generalized: frames 1..N-1 standard, frame
   N plays 10th-frame rules (strike -> fresh rack and keep going, max
   3 balls; spare on balls 1+2 earns a fill ball at a fresh rack).
   Standard bowling scoring throughout. The 5-frame originals above
   are untouched and still drive career/practice. */
function scoreGameN(rolls, N) {
  let total = 0, ri = 0;
  const frames = [];
  for (let f = 0; f < N; f++) {
    const start = ri;
    if (f < N - 1) {
      if (rolls[ri] === 10) { total += 10 + (rolls[ri + 1] || 0) + (rolls[ri + 2] || 0); ri += 1; }
      else if ((rolls[ri] || 0) + (rolls[ri + 1] || 0) === 10) { total += 10 + (rolls[ri + 2] || 0); ri += 2; }
      else { total += (rolls[ri] || 0) + (rolls[ri + 1] || 0); ri += 2; }
    } else {
      const mine = rolls.slice(ri);
      total += mine.reduce((a, b) => a + b, 0);
      ri += mine.length;
    }
    frames.push({ rolls: rolls.slice(start, ri), cum: total });
  }
  return { total, frames };
}
function scoreSoFarN(rolls, N) {
  let total = 0, ri = 0;
  const frames = [];
  for (let f = 0; f < N; f++) {
    const start = ri;
    let cum = null;
    if (f < N - 1) {
      if (rolls[ri] === undefined) { frames.push({ rolls: [], cum: null }); break; }
      if (rolls[ri] === 10) {
        if (rolls[ri + 1] !== undefined && rolls[ri + 2] !== undefined) { total += 10 + rolls[ri + 1] + rolls[ri + 2]; cum = total; }
        ri += 1;
      } else if (rolls[ri + 1] === undefined) { frames.push({ rolls: rolls.slice(start), cum: null }); ri += 1; break; }
      else if (rolls[ri] + rolls[ri + 1] === 10) {
        if (rolls[ri + 2] !== undefined) { total += 10 + rolls[ri + 2]; cum = total; }
        ri += 2;
      } else { total += rolls[ri] + rolls[ri + 1]; cum = total; ri += 2; }
    } else {
      const mine = rolls.slice(ri);
      if (mine.length) { total += mine.reduce((a, b) => a + b, 0); cum = total; }
      ri += mine.length;
    }
    frames.push({ rolls: rolls.slice(start, ri), cum });
  }
  return { total, frames };
}
function newSideN(N) {
  const s = newSide();
  s.frames = N;
  return s;
}
function feedRollN(side, pinsDownNums) {
  const N = side.frames || 5, last = N - 1;
  const down = pinsDownNums.slice();
  side.rolls.push(down.length);
  side.frameRolls.push(down.length);
  side.standing = side.standing.filter(n => !down.includes(n));
  const ev = { frameEnded: false, matchEnded: false, newRack: false, pins: down.length };
  const f = side.frame, fr = side.frameRolls;
  if (f < last) {
    if (side.ball === 0 && down.length === 10) { endFrame(side, ev); }
    else if (side.ball === 1) { endFrame(side, ev); }
    else { side.ball = 1; }
  } else {
    if (side.ball === 0) {
      if (down.length === 10) { resetRack(side); ev.newRack = true; }
      side.ball = 1;
    } else if (side.ball === 1) {
      const first = fr[0];
      if (first === 10) {
        if (down.length === 10) { resetRack(side); ev.newRack = true; }
        side.ball = 2;
      } else if (first + down.length === 10) { resetRack(side); ev.newRack = true; side.ball = 2; }
      else { endFrame(side, ev); }
    } else { endFrame(side, ev); }
  }
  if (side.frame > last) { side.done = true; ev.matchEnded = true; }
  return ev;
}

/* ================= physics — rigid-body pins on the lane plane ========
   Ball and pins are rigid bodies in the lane plane (x across, z down
   the lane): impulse collisions with restitution, pin-on-pin chains,
   kickback bounces off the side walls, contact spin, and a pit box
   dead wood bounces in and settles in. A pin topples only when truly
   hit or shoved off its spot — no patterned faults, no scripted
   falls (the v19 pocket-rule outcome roll was removed in v29,
   Joshua 2026-12-08: pins fall because the physics says so).
   The 3D layer renders height/topple/spin from these states. */
function ballMass(stats) { return 3.4 + stats.power * 0.32; }
function pinExitBoost(ballDef) { return ballDef.type === 'Bounce' ? 1.30 : 1.10; }

/* Hard throws run straight (v15, Joshua 2026-12-04: "when you throw
   the ball hard it's easy to throw it straight"). Hook is a grip
   effect: past a hard-throw speed the ball outruns its grip and the
   lateral hook force fades to a whisper. The fade keys on the throw's
   power (initial ball speed is a fixed function of it in createThrow
   below): full hook at or below 0.86 power — every tuned line, the
   AI's line search and the needle game live at or under that — then a
   smoothstep fade to 3% at max power. Measured in sim3d: a max-power
   throw with full spin deviates ~0.07 m at the pins instead of ~2 m;
   a soft throw with the same spin keeps its full curve. */
function hookSpeedFactor(power) {
  const P0 = 0.86, FLOOR = 0.03;
  if (power <= P0) return 1;
  const t = Math.min(1, (power - P0) / (1 - P0));
  const s = t * t * (3 - 2 * t);
  return 1 - (1 - FLOOR) * s;
}

/* Down the middle = straight, forgivingly (v16, Joshua 2026-12-04:
   "make it easy when you throw it hard down the middle to throw it
   straight with a case on your phone... everybody has a screen
   protector"; v18: the forgiveness now works at EVERY power, not
   just max — a medium flick through a case carries the same slop).
   A real flick is never pixel-straight: a few degrees of lateral
   slop is in every human flick, and each degree is ~0.3 m at the
   pins. So when a HUMAN throw was aimed at the middle (|aimDeg|
   <= 2 — a deliberate angle set on the lane is never second-
   guessed) AND the total launch angle is small (full correction
   inside 3 deg, fading out by 5 deg), the residual angle is scaled
   toward zero: 45% at a soft throw, ramping to 96% at max power
   (a 2 deg slop at full power launches at 0.08 deg). Deliberate
   angles of 5 deg or more pass through untouched at any power.
   Applied by the human gesture path only (gestureEnd); the AI
   never routes through here. */
function launchStraighten(angleDeg, power, aimDeg) {
  if (Math.abs(aimDeg) > 2 || Math.abs(angleDeg) >= 5) return angleDeg;
  const s = Math.max(0, Math.min(1, (power - 0.3) / 0.7));
  const ss = s * s * (3 - 2 * s);
  const strength = 0.45 + 0.51 * ss;
  const a = Math.abs(angleDeg);
  const w = a <= 3 ? 1 : 1 - (a - 3) / 2;
  return angleDeg * (1 - strength * w);
}

/* params: { startX, angleDeg, power 0..1, hook -1..1, loft 0..1 }
   hookFactor: lane oil (1.0 neutral default). */
function createThrow(ballDef, stats, params, pins, hookFactor) {
  const v = (4.4 + 7.4 * params.power) * (0.92 + stats.power * 0.008);
  const ang = params.angleDeg * Math.PI / 180;
  return {
    ballDef, stats,
    ball: {
      x: params.startX, z: -0.4,
      vx: v * Math.sin(ang), vz: v * Math.cos(ang),
      r: LANE.ballR, spin: params.hook, loftZ: params.loft * 6.0,
      airborne: params.loft > 0.03, inGutter: false, done: false, dist: 0,
    },
    pins: pins.map(p => ({ ...p, spin: 0, maxSp: 0, inPit: false })),
    t: 0, events: [], hook: params.hook,
    maxHookAccel: (stats.spin / 10) * 2.7 * (hookFactor || 1) * hookSpeedFactor(params.power),
    /* v29 (Joshua, 2026-12-08 12:48 CT): NO scripted outcomes. The
       v19 pocket rule (an 85/15 roll on pocket contact that boosted
       the drive branch and made one corner pin un-fallable in the
       spare branch) is REMOVED — a pin falls only when the physics
       below moves it far enough with a real blow behind it. The
       pocket still strikes more than the nose or a graze, but only
       because the geometry and momentum say so. The sim is now
       deterministic: nothing in stepThrow reads an rng. */
    rng: Math.random, // legacy field (the game assigns it); unused by the physics
  };
}

/* Natural spin bite: tangential pin drag per unit of normal impulse
   at ball-pin contact, scaled by the ball's spin (see stepThrow). */
const SPIN_BITE = 0.35;
/* v29 pin-action constants: one rule set for every hit.
   TOPPLE_DIST / TOPPLE_PEAK: a pin goes down when it has been
   shoved this far off its spot with at least this hard a blow
   behind the shove. TOPPLE_FAR: a pin displaced this far is down
   too, but only if it once carried real pace of its own (maxSp
   over TOPPLE_CARRY_SPEED) — a pin shoved a third of a metre at
   half a metre a second has tipped and slid, while a feather
   touch that merely leans a pin slowly off its spot leaves it
   standing (it wobbles; both cases measured in the v29 tuning
   traces: pocket pin 4 carried at 0.52 m/s falls, nose-hit
   pin 7 leaned at 0.34 m/s stands).
   CHAIN_E: pin-on-pin restitution. PIT_*: the pit is a real box —
   dead wood bounces off its back and sides and settles there
   instead of vanishing at the pit line. */
const TOPPLE_DIST = 0.085, TOPPLE_PEAK = 1.10, TOPPLE_FAR = 0.14, TOPPLE_CARRY_SPEED = 0.45;
const CHAIN_E = 0.68;
const PIT_BACK_Z = 20.55, PIT_SIDE_X = 1.58, PIT_E = 0.34, PIT_SIDE_E = 0.42;

function stepThrow(st, dt) {
  const b = st.ball, ev = st.events;
  if (b.done) return st;
  st.t += dt;
  if (!b.inGutter) {
    if (b.airborne && b.z >= b.loftZ) { b.airborne = false; ev.push({ type: 'land', x: b.x, z: b.z }); }
    if (!b.airborne) {
      const zf = b.z / LANE.headPinZ;
      const phase = zf < 0.38 ? 0.12 : zf < 0.76 ? 1.0 : 0.30;
      b.vx += -st.hook * st.maxHookAccel * phase * dt;
      b.vz -= 0.55 * dt;
    }
    if (Math.abs(b.x) > LANE.halfWidth + 0.015 && !b.airborne) {
      b.inGutter = true; b.x = Math.sign(b.x) * LANE.gutterCentre; b.vx = 0;
      ev.push({ type: 'gutter', z: b.z });
    }
  } else {
    b.vz -= 0.10 * dt;
  }
  b.x += b.vx * dt; b.z += b.vz * dt; b.dist += Math.abs(b.vz) * dt;

  for (const p of st.pins) {
    if (p.gone) continue;
    const sp = Math.hypot(p.vx, p.vz);
    if (sp > p.maxSp) p.maxSp = sp; // the fastest this pin ever travelled — the carry test
    if (sp > 0.001) {
      p.x += p.vx * dt; p.z += p.vz * dt;
      // deck friction on the lane/deck; the pit floor grips harder
      const damp = Math.exp(-(p.inPit ? 2.3 : 1.05) * dt);
      p.vx *= damp; p.vz *= damp;
      if (Math.hypot(p.vx, p.vz) < 0.05) { p.vx = 0; p.vz = 0; }
    }
    if (p.spin) p.spin *= Math.exp(-1.7 * dt);
    if (!p.inPit && p.z > LANE.deckEndZ + LANE.pinR) p.inPit = true;
    if (p.inPit) {
      // the pit is a box: dead wood bounces off its back and side
      // walls and settles there — it does not vanish at the line
      if (p.z > PIT_BACK_Z) { p.z = PIT_BACK_Z; if (p.vz > 0) p.vz = -p.vz * PIT_E; }
      if (Math.abs(p.x) > PIT_SIDE_X) { p.x = Math.sign(p.x) * PIT_SIDE_X; p.vx = -p.vx * PIT_SIDE_E; }
      if (p.z < LANE.deckEndZ - 0.05) p.z = LANE.deckEndZ - 0.05; // dead wood stays in the pit
    } else if (Math.abs(p.x) > 0.60) {
      // the kickbacks alongside the deck
      p.x = Math.sign(p.x) * 0.60; p.vx = -p.vx * 0.66;
    }
    if (p.z > PIT_BACK_Z + 0.6 || Math.abs(p.x) > PIT_SIDE_X + 0.25) p.gone = true; // escape hatch only
    if (!p.down && ((Math.hypot(p.x - p.ox, p.z - p.oz) > TOPPLE_DIST && p.peak > TOPPLE_PEAK) ||
                    (Math.hypot(p.x - p.ox, p.z - p.oz) > TOPPLE_FAR && p.maxSp > TOPPLE_CARRY_SPEED) || p.gone)) {
      p.down = true; ev.push({ type: 'pinfall', pin: p.n });
    }
  }
  if (!b.inGutter) {
    const mb = ballMass(st.stats), mp = LANE.pinMass, boost = pinExitBoost(st.ballDef);
    for (const p of st.pins) {
      if (p.gone) continue;
      const dx = p.x - b.x, dz = p.z - b.z, rr = LANE.ballR + LANE.pinR;
      const d2 = dx * dx + dz * dz;
      if (d2 < rr * rr && d2 > 1e-9) {
        const d = Math.sqrt(d2), nx = dx / d, nz = dz / d;
        const rvn = (p.vx - b.vx) * nx + (p.vz - b.vz) * nz;
        if (rvn < 0) {
          const e = 0.64, j = -(1 + e) * rvn / (1 / mb + 1 / mp);
          b.vx -= j / mb * nx; b.vz -= j / mb * nz;
          p.vx += j / mp * nx * boost; p.vz += j / mp * nz * boost;
          /* v29: contact spins the pin — the tangential share of
             the blow twists it around its own axis, in the
             direction the contact face is moving. The view layer
             renders its fall rotation from this, not from a
             cosmetic guess. */
          const tx = -nz, tz = nx;
          const vt = (p.vx - b.vx) * tx + (p.vz - b.vz) * tz;
          p.spin = Math.max(-16, Math.min(16, p.spin + vt * 2.0));
          /* v19 NATURAL SPIN BITE (Joshua, 2026-12-04 22:35 CT):
             the ball's spin is a physical property of the throw —
             it comes from the flick's bend (params.hook), decays as
             the ball travels, and at contact the surface friction
             drags the struck pin TANGENTIALLY, in the spin's
             direction. That lateral drag is what slides an inside
             pin across a split gap into the far pin. A dead-
             straight ball (hook ~ 0) has almost no bite. */
          const spinNow = b.spin / (1 + 0.03 * b.dist);
          if (spinNow) {
            const bite = spinNow * (j / mp) * SPIN_BITE * (0.6 + st.stats.spin / 12);
            p.vx += -nz * bite; p.vz += nx * bite;
          }
          const overlap = rr - d;
          p.x += nx * overlap; p.z += nz * overlap;
          p.peak = Math.max(p.peak, Math.abs(rvn));
          if (!p.hit) { p.hit = true; ev.push({ type: 'pinhit', pin: p.n, speed: Math.abs(rvn) }); }
        }
      }
    }
  }
  const ps = st.pins;
  for (let i = 0; i < ps.length; i++) {
    if (ps[i].gone) continue;
    for (let k = i + 1; k < ps.length; k++) {
      if (ps[k].gone) continue;
      const a = ps[i], c = ps[k];
      // v29: dead wood in the pit lies below deck level — it cannot
      // chain back into a pin still on the deck, nor be re-hit by one
      if (a.inPit !== c.inPit) continue;
      const dx = c.x - a.x, dz = c.z - a.z, rr = LANE.pinR * 2;
      const d2 = dx * dx + dz * dz;
      if (d2 < rr * rr && d2 > 1e-9) {
        const d = Math.sqrt(d2), nx = dx / d, nz = dz / d;
        const rvn = (c.vx - a.vx) * nx + (c.vz - a.vz) * nz;
        if (rvn < 0) {
          const e = CHAIN_E, j = -(1 + e) * rvn / (2 / LANE.pinMass);
          a.vx -= j / LANE.pinMass * nx; a.vz -= j / LANE.pinMass * nz;
          c.vx += j / LANE.pinMass * nx; c.vz += j / LANE.pinMass * nz;
          // v29: a glancing chain contact twists both pins
          const tx = -nz, tz = nx;
          const vt = (c.vx - a.vx) * tx + (c.vz - a.vz) * tz;
          a.spin = Math.max(-16, Math.min(16, a.spin - vt * 0.9));
          c.spin = Math.max(-16, Math.min(16, c.spin + vt * 0.9));
          const push = (rr - d) / 2;
          a.x -= nx * push; a.z -= nz * push; c.x += nx * push; c.z += nz * push;
          a.peak = Math.max(a.peak, Math.abs(rvn)); c.peak = Math.max(c.peak, Math.abs(rvn));
          if (!c.hit) { c.hit = true; ev.push({ type: 'pinhit', pin: c.n, speed: Math.abs(rvn) }); }
          if (!a.hit) { a.hit = true; ev.push({ type: 'pinhit', pin: a.n, speed: Math.abs(rvn) }); }
        }
      }
    }
  }
  /* v29: positional separation — no two pins may end a step inside
     each other, even across the pit lip where impulses are
     level-blocked. A pin pinned against the pit's back wall gives
     its share of the push to the other pin. */
  for (let i = 0; i < ps.length; i++) {
    if (ps[i].gone) continue;
    for (let k = i + 1; k < ps.length; k++) {
      if (ps[k].gone) continue;
      const a = ps[i], c = ps[k];
      const dx = c.x - a.x, dz = c.z - a.z, rr = LANE.pinR * 2;
      const d2 = dx * dx + dz * dz;
      if (d2 < rr * rr && d2 > 1e-9) {
        const d = Math.sqrt(d2), nx = dx / d, nz = dz / d, push = (rr - d) / 2;
        const aPinned = a.inPit && a.z >= PIT_BACK_Z - 0.002, cPinned = c.inPit && c.z >= PIT_BACK_Z - 0.002;
        const aShare = aPinned ? 0 : cPinned ? 1 : 0.5, cShare = 1 - aShare;
        a.x -= nx * push * 2 * aShare; a.z -= nz * push * 2 * aShare;
        c.x += nx * push * 2 * cShare; c.z += nz * push * 2 * cShare;
      }
    }
  }
  const pinsMoving = st.pins.some(p => !p.gone && Math.hypot(p.vx, p.vz) > 0.09);
  if ((b.z > LANE.pitZ + 0.25 || (b.z > LANE.headPinZ && b.vz < 0.4) || st.t > 7) && !pinsMoving) b.done = true;
  if (st.t > 9) b.done = true;
  return st;
}

function runThrow(ballDef, stats, params, pins, hookFactor) {
  const st = createThrow(ballDef, stats, params, pins, hookFactor);
  const dt = 1 / 300;
  while (!st.ball.done) stepThrow(st, dt);
  return st;
}
function pinsDown(st) { return st.pins.filter(p => p.down).map(p => p.n); }
function standingPins(st) { return st.pins.filter(p => !p.down && !p.gone); }

/* ================= gesture parsing (pure) =================
   parseThrow reads the WHOLE gesture from its shape: find the bottom
   of the backswing (the deepest sample), then measure how far and how
   fast the finger rose out of it. Power still comes from the peak
   rise speed (bestVy), as in the v3 build.
   Direction was REBUILT 2026-12-03 (touch-fidelity audit, Joshua's
   order: "it needs to be correct to your finger on the pad"). The v3
   read took the chord from the dip to the release point and passed it
   through a +/-4.5 deg deadzone at 0.55 gain — measured on real touch
   streams, a 10 deg finger flick launched at 3.0 deg and a 20 deg
   flick at 8.5 deg, and the chord made an early-curve flick and a
   late-curve flick parse identically. The new read fits the finger's
   direction over the decisive back half of the flick (least squares
   of x on y for samples between 40% and 92% of the rise, the peel-off
   sample excluded): an early curve that straightens before release
   now reads straight, a curve through the release reads its angle,
   and tremor averages out across the fit instead of being hidden by
   a deadzone. (v18: the deadzone is now +/-2.5 deg at 0.85 gain —
   see the grace note at the read itself; the fit is unchanged.)
   samples: [{x, y, t}] CSS px, y down, t in ms (event timeStamps).
   Returns { power, errDeg, loft, from, dipT } or null (not a throw).
   `from` (the peak-velocity sample) still drives power only; the
   hook needle is timed from dipT, the bottom of the backswing — the
   moment the player commits the flick — never from `from`, whose
   position inside the flick depends on the flick's speed profile. */
function parseThrow(samples) {
  if (!samples || samples.length < 3) return null;
  let di = 0;
  for (let i = 1; i < samples.length; i++) if (samples[i].y >= samples[di].y) di = i;
  const deep = samples[di], last = samples[samples.length - 1];
  const rise = deep.y - last.y;
  /* v18 thresholds: a throw used to need a 26 px rise at 170 px/s
     before the game would even admit it happened — a short, honest
     flick (the kind a casual player makes on a small phone) read
     as "not a throw" and the ball just sat there. 20 px / 130 px/s
     now registers, and the power curve below gives that flick a
     soft but real roll instead of nothing. */
  if (rise < 20) return null;
  let bestVy = 0, from = deep;
  for (let i = di; i < samples.length; i++) {
    const s = samples[i];
    const dt = Math.max(0.025, (last.t - s.t) / 1000);
    const vy = (s.y - last.y) / dt;
    if (vy > bestVy) { bestVy = vy; from = s; }
  }
  const mids = samples.length - 2 - di;
  if (mids <= 1) {
    const vyJump = rise / 0.28;
    if (vyJump > bestVy) { bestVy = vyJump; from = deep; }
  }
  if (bestVy < 130) return null;
  /* v18 power curve: (vy-100)/1650 — a medium phone flick
     (~900 px/s) now rolls at ~0.48 instead of ~0.37, and a strong
     flick reaches full power without needing a full-arm swipe. */
  const power = Math.min(1, Math.max(0.08, (bestVy - 100) / 1650));
  /* Direction: least-squares fit of x on y over the back half of the
     flick (rise fraction 0.40..0.92, final peel-off sample excluded).
     Falls back to the dip->release chord when the flick is too short
     or too sparse for a fit. */
  let rawDeg = null;
  let curveDeg = null;
  {
    const fit = (f0, f1, minPts, minDen) => {
      const pts = [];
      for (let i = di; i < samples.length - 1; i++) {
        const f = (deep.y - samples[i].y) / rise;
        if (f >= f0 && f <= f1) pts.push(samples[i]);
      }
      if (pts.length < minPts) return null;
      let mx = 0, my = 0;
      for (const s of pts) { mx += s.x; my += s.y; }
      mx /= pts.length; my /= pts.length;
      let num = 0, den = 0;
      for (const s of pts) { num += (s.x - mx) * (s.y - my); den += (s.y - my) * (s.y - my); }
      if (den <= minDen) return null;
      const slope = -num / den; // dx per px of rise
      // Trust the fit only when the finger actually travelled a line
      // in the window. A path that oscillates inside the window (a
      // wiggle, not a throw direction) leaves large residuals; for
      // those the honest read is the whole-flick chord below.
      let res = 0;
      for (const s of pts) res += Math.pow(s.x - (mx + slope * (my - s.y)), 2);
      if (Math.sqrt(res / pts.length) > 6) return null;
      return Math.atan2(slope, 1) * 180 / Math.PI;
    };
    // Preferred: >=3 samples across the back half. Sparse streams
    // (slow digitizers) degrade to a 2-sample fit over a wider span
    // before giving up on the fit entirely.
    rawDeg = fit(0.40, 0.92, 3, 900);
    if (rawDeg === null) rawDeg = fit(0.35, 0.95, 2, 2400);
    if (rawDeg === null) {
      rawDeg = Math.atan2(last.x - deep.x, Math.max(40, rise)) * 180 / Math.PI;
    }
    // v18: the flick's CURVE — how much the finger's direction
    // changed between the first part of the rise and the release
    // half. This is the new hook source (it replaces the pull-back
    // needle): bend your flick and the ball bends with it; flick
    // straight and the curve reads ~0 no matter how the gesture
    // was timed. Positive = bending toward screen-right.
    const earlyDeg = fit(0.05, 0.45, 3, 900);
    curveDeg = (earlyDeg === null || rawDeg === null) ? null : rawDeg - earlyDeg;
  }
  /* v25 (T, Joshua 2026-12-06) — SUPERSEDES the v18 grace: the
     flick read is TRUE. No deadzone, no gain: the fitted direction
     IS the launch error, degree for degree, so a slide straight
     down the gutter line goes down the gutter and a slide at any
     board goes down that board. The old +/-2.5 deg deadzone at
     0.85 gain (compounded by launchStraighten in the gesture path)
     ate every small deliberate angle and left only "the middle or
     off to the side" — Joshua's words for the bug. The least-
     squares fit already averages tremor across the flick; nothing
     else is forgiven or invented. */
  const errDeg = Math.max(-14, Math.min(14, rawDeg));
  /* v18: loft only on a genuinely hard throw (power > 0.85) — a
     medium flick used to start ballooning at 0.78, floating over
     the oil and landing who-knows-where. */
  const loft = Math.max(0, Math.min(1, (power - 0.85) / 0.15)) * 0.9;
  return { power, errDeg, loft, curveDeg, from: deep, dipT: deep.t };
}

/* ================= the world-line throw read (v25, Amendment T) ======
   Claude's mandated design (Joshua, 2026-12-06): unproject every
   flick sample onto the LANE PLANE and fit ONE straight line
   through the world points (PCA / total least squares). The ball
   takes the line the finger drew on the lane surface — a gutter
   slide IS the gutter line, a slide at any board is that board —
   with no snapping, no dead zones and no gains anywhere, by
   construction. The screen-space fit it replaces read the flick
   through perspective, so the same world line read differently
   depending on where on the screen it was drawn (the measured
   "middle or off to the side" nonlinearity). Power and loft keep
   the screen read (they are speed, not direction). */
function fitLinePCA(pts) {
  if (!pts || pts.length < 2) return null;
  let mx = 0, mz = 0;
  for (const p of pts) { mx += p.x; mz += p.z; }
  mx /= pts.length; mz /= pts.length;
  let sxx = 0, sxz = 0, szz = 0;
  for (const p of pts) { const dx = p.x - mx, dz = p.z - mz; sxx += dx * dx; sxz += dx * dz; szz += dz * dz; }
  if (sxx + szz < 1e-9) return null;
  const phi = 0.5 * Math.atan2(2 * sxz, sxx - szz);
  let ax = Math.cos(phi), az = Math.sin(phi);
  // atan2's branch can return the minor axis — keep the major one
  const vA = ax * ax * sxx + 2 * ax * az * sxz + az * az * szz;
  const vB = az * az * sxx - 2 * ax * az * sxz + ax * ax * szz;
  if (vB > vA) { const t = ax; ax = az; az = -t; }
  if (az < 0) { ax = -ax; az = -az; } // orient toward the pins (+z)
  let res = 0;
  for (const p of pts) { const dx = p.x - mx, dz = p.z - mz; const perp = dx * az - dz * ax; res += perp * perp; }
  return { angleDeg: Math.atan2(ax, az) * 180 / Math.PI, rms: Math.sqrt(res / pts.length), cx: mx, cz: mz };
}

/* v27: quadratic launch read — least-squares parabola x(z) over
   the launch window; returns the slope at the launch end (the
   direction the flick STARTED in) plus the fit rms. A straight
   line fit cannot see a launch direction on a curving path; the
   parabola's end slope can. */
function fitQuadLaunch(pts) {
  if (!pts || pts.length < 4) return null;
  let n = pts.length, sz = 0, sz2 = 0, sz3 = 0, sz4 = 0, sx = 0, sxz = 0, sxz2 = 0, zmin = Infinity, zmax = -Infinity;
  for (const p of pts) { const z = p.z, z2 = z * z; sz += z; sz2 += z2; sz3 += z2 * z; sz4 += z2 * z2; sx += p.x; sxz += p.x * z; sxz2 += p.x * z2; if (z < zmin) zmin = z; if (z > zmax) zmax = z; }
  if (zmax - zmin < 0.35) return null;
  const A = [[n, sz, sz2], [sz, sz2, sz3], [sz2, sz3, sz4]], B = [sx, sxz, sxz2];
  const det = (m) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  const D = det(A);
  if (Math.abs(D) < 1e-12) return null;
  const rep = (col) => A.map((row, i) => row.map((v, j) => j === col ? B[i] : v));
  const a = det(rep(0)) / D, b = det(rep(1)) / D, c = det(rep(2)) / D;
  let res = 0;
  for (const p of pts) { const e = p.x - (a + b * p.z + c * p.z * p.z); res += e * e; }
  return { angleDeg: Math.atan(b + 2 * c * pts[0].z) * 180 / Math.PI, rms: Math.sqrt(res / n) };
}

function parseThrowWorld(samples, unproject) {
  if (!samples || samples.length < 3 || typeof unproject !== 'function') return null;
  let di = 0;
  for (let i = 1; i < samples.length; i++) if (samples[i].y >= samples[di].y) di = i;
  const deep = samples[di], last = samples[samples.length - 1];
  const rise = deep.y - last.y;
  if (rise < 20) return null;
  let bestVy = 0, from = deep;
  for (let i = di; i < samples.length; i++) {
    const s = samples[i];
    const dt = Math.max(0.025, (last.t - s.t) / 1000);
    const vy = (s.y - last.y) / dt;
    if (vy > bestVy) { bestVy = vy; from = s; }
  }
  const mids = samples.length - 2 - di;
  if (mids <= 1) { const vyJump = rise / 0.28; if (vyJump > bestVy) { bestVy = vyJump; from = deep; } }
  if (bestVy < 130) return null;
  const power = Math.min(1, Math.max(0.08, (bestVy - 100) / 1650));
  const loft = Math.max(0, Math.min(1, (power - 0.85) / 0.15)) * 0.9;
  const wpts = [];
  for (let i = di; i < samples.length - 1; i++) {
    const s = samples[i];
    const w = unproject(s.x, s.y);
    if (w) wpts.push({ x: w.x, z: w.z, f: (deep.y - s.y) / rise });
  }
  const win = (f0, f1) => wpts.filter(p => p.f >= f0 && p.f <= f1);
  /* v27 (Joshua, 2026-12-07 — "I can only throw the ball in about
     three places"): the v25 read took the throw angle from the
     LATE window of the flick. A real flick arcs (the finger
     pivots), so the late direction is the launch direction
     rotated by the whole curl — strong flicks railed at the
     +/-9 deg clamp and every aim collapsed onto the two gutters
     and the middle (sweep-proven: one outcome bin on arced
     flicks). The fix blends two reads of the same world points:
       line read   — PCA over the whole flick: exact for straight
                     and bowed flicks, biased by ~half the curl
                     on arced flicks;
       launch read — the quadratic launch slope over f <= 0.6:
                     exact for arced flicks, dragged by a bow's
                     entry slope on bowed flicks.
     The gate tells them apart: on a true arc the mid-flick
     direction sits on the opposite side of the line read from
     the launch correction, so d1 = -sign(gap) * mid runs large
     positive only for arcs (sweep medians: straights <= -0.4 deg,
     arcs >= +2.5 deg). lam ramps 0..1 as d1 crosses [0, 2] deg,
     and the 1.05 factor trues the launch read's small measured
     perspective bias. No player-side gain or bias layer: at
     lam 0 the ball takes the fitted line, at lam 1 the fitted
     launch — the two honest reads of the gesture. */
  const full = fitLinePCA(wpts);
  const quad = fitQuadLaunch(win(0, 0.6));
  const launch = (quad && quad.rms <= 0.09) ? quad : null;
  const mid = fitLinePCA(win(0.31, 0.69));
  let angleDeg = null;
  if (full && launch && mid) {
    const gap = launch.angleDeg - full.angleDeg;
    const d1 = gap === 0 ? 0 : -Math.sign(gap) * mid.angleDeg;
    const lam = Math.max(0, Math.min(1, d1 / 2.0));
    angleDeg = full.angleDeg + lam * gap * 1.05;
  } else if (full) angleDeg = full.angleDeg;
  else if (launch) angleDeg = launch.angleDeg;
  else if (wpts.length >= 2) {
    const a = wpts[0], b = wpts[wpts.length - 1];
    if (b.z - a.z > 0.3) angleDeg = Math.atan2(b.x - a.x, b.z - a.z) * 180 / Math.PI;
  }
  if (angleDeg === null) {
    // last resort only: the legacy screen read, sign-converted —
    // the world fit owns every normal throw
    const legacy = parseThrow(samples);
    if (!legacy) return null;
    return { power: legacy.power, errDeg: legacy.errDeg, loft: legacy.loft, curveDeg: legacy.curveDeg, angleDeg: -legacy.errDeg, from: legacy.from, dipT: legacy.dipT };
  }
  const early = fitLinePCA(win(0.05, 0.45));
  // curve in the gesture layer's screen convention (positive = the
  // flick bends toward screen-right = world -x): early minus late
  const curveDeg = early ? (early.angleDeg - angleDeg) : null;
  return { power, errDeg: -angleDeg, loft, curveDeg, angleDeg, from: deep, dipT: deep.t };
}
/* Hook needle: sweeps while the player holds the pull-back. Slower
   sweep = higher Control. Value -1..1; 0 = dead centre = straight. */
function needleValue(tSec, control) {
  const hz = 1.18 - Math.min(20, control) * 0.026;
  return Math.sin(tSec * Math.PI * 2 * hz);
}
function effectiveHook(needle, stats) {
  /* Centre snap: inside the snap width the needle reads dead centre;
     past it the hook rescales smoothly to full strength. Accuracy
     widens the snap — a Precise ball forgives a hair-late flick. At
     accuracy 10 the snap is exactly the proven v3 width (+/-0.15). */
  const n = Math.max(-1, Math.min(1, needle));
  const snap = 0.10 + Math.min(20, stats.accuracy) * 0.005;
  const mag = Math.abs(n) <= snap ? 0 : Math.sign(n) * (Math.abs(n) - snap) / (1 - snap);
  return mag * (0.35 + stats.spin / 10 * 0.85);
}

/* ================= AI rivals & the career ladder =================
   PBA-style ladder: named rivals, each with a stat profile (power /
   hook / control) that drives their ball and their execution noise.
   The AI bowls honestly — it searches real lines through the same
   physics, keeps the best, then human execution noise scaled by its
   skill and control is applied. Its scores are earned, not scripted. */
const RIVALS = [
  { name: 'Nova Rex',       title: 'Rookie House Pro',  skill: 0.30, stats: { power: 12, spin: 5, accuracy: 8,  control: 5 }, type: 'Power'   },
  { name: 'Trixie Lane',    title: 'Neon Regular',      skill: 0.38, stats: { power: 11, spin: 6, accuracy: 10, control: 6 }, type: 'Precise' },
  { name: 'Big Sal Moretti', title: 'The Wrecking Ball', skill: 0.45, stats: { power: 15, spin: 4, accuracy: 6,  control: 4 }, type: 'Power'   },
  { name: 'Captain Comet',  title: 'League Captain',    skill: 0.52, stats: { power: 13, spin: 6, accuracy: 9,  control: 6 }, type: 'Bounce'  },
  { name: 'Pearl Delgado',  title: 'The Surgeon',       skill: 0.58, stats: { power: 11, spin: 5, accuracy: 13, control: 8 }, type: 'Precise' },
  { name: 'Vega Vance',     title: 'Hook Merchant',     skill: 0.64, stats: { power: 13, spin: 8, accuracy: 9,  control: 7 }, type: 'Bounce'  },
  { name: 'Johnny Knuckles', title: 'Barroom Legend',   skill: 0.70, stats: { power: 15, spin: 6, accuracy: 9,  control: 6 }, type: 'Power'   },
  { name: 'Halley Hart',    title: 'The Closer',        skill: 0.76, stats: { power: 12, spin: 7, accuracy: 12, control: 9 }, type: 'Precise' },
  { name: 'Old Man Ferris', title: '40 Years Unbeaten', skill: 0.82, stats: { power: 13, spin: 6, accuracy: 13, control: 10 }, type: 'Precise' },
  { name: 'Duchess Marlowe', title: 'House Royalty',    skill: 0.87, stats: { power: 14, spin: 8, accuracy: 12, control: 9 }, type: 'Bounce'  },
  { name: 'The Eclipse',    title: 'The Undefeated',    skill: 0.91, stats: { power: 15, spin: 8, accuracy: 13, control: 10 }, type: 'Power'  },
  { name: 'Kingpin Cole',   title: 'Cosmic Champion',   skill: 0.95, stats: { power: 16, spin: 9, accuracy: 14, control: 11 }, type: 'Power'  },
];
const LEAGUE_TIERS = [
  { name: 'Rookie', at: 0 }, { name: 'Bronze', at: 30 }, { name: 'Silver', at: 90 },
  { name: 'Gold', at: 180 }, { name: 'Platinum', at: 320 }, { name: 'Cosmic', at: 520 },
];
function leagueTier(trophies) {
  let r = LEAGUE_TIERS[0];
  for (const t of LEAGUE_TIERS) if (trophies >= t.at) r = t;
  return r.name;
}
function trophyDelta(win, rivalIdx) { return win ? 12 + rivalIdx * 2 : -(5 + Math.floor(rivalIdx / 2)); }

function rng(seedObj) { // mulberry32
  let a = seedObj.s >>> 0;
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function rivalBall(rival) {
  return { def: { id: 'rival', name: rival.name, type: rival.type }, stats: { ...rival.stats } };
}
function aiChooseParams(rival, rackPins, isFirstRoll, rand) {
  const skill = rival.skill;
  const g = () => (rand() + rand() + rand() - 1.5) / 1.5;
  const { def, stats } = rivalBall(rival);
  const standing = rackPins.filter(p => !p.down && !p.gone);
  const cands = [];
  if (isFirstRoll) {
    for (const hook of [0.35, 0.55, 0.75]) {
      for (const sx of [-0.40, -0.33, -0.26, -0.19]) {
        for (const ang of [1.6, 2.4, 3.2]) {
          cands.push({ startX: sx + g() * 0.012, angleDeg: ang + g() * 0.3, power: 0.74 + skill * 0.14 + g() * 0.03, hook: hook + g() * 0.05, loft: 0 });
        }
      }
    }
  } else {
    const cx = standing.reduce((a, p) => a + p.x, 0) / standing.length;
    for (const hook of [0, 0.15, -0.15]) {
      for (const off of [-0.05, 0, 0.05]) {
        const startX = Math.max(-0.45, Math.min(0.45, cx + off - hook * 0.1));
        const ang = Math.atan2(cx - startX + hook * 0.35, LANE.headPinZ) * 180 / Math.PI;
        cands.push({ startX, angleDeg: ang + g() * 0.25, power: 0.72 + g() * 0.04, hook, loft: 0 });
      }
    }
  }
  const scored = [];
  for (const c of cands) {
    const st = runThrow(def, stats, c, standing.map(p => ({ ...p })), 1.0);
    scored.push({ params: c, down: pinsDown(st).length });
  }
  scored.sort((a, b) => b.down - a.down);
  // weaker bowlers don't always find their best line — they settle for
  // one of the first few that looks good enough
  const K = 1 + Math.round((1 - skill) * 6);
  const pick = scored[Math.floor(rand() * Math.min(K, scored.length))];
  const n = (1 - skill) * (1.15 - Math.min(20, rival.stats.control) * 0.03);
  const p = { ...pick.params };
  p.startX += g() * 0.042 * n + g() * 0.006;
  p.angleDeg += g() * 1.05 * n + g() * 0.15;
  p.power = Math.max(0.3, Math.min(1, p.power + g() * 0.09 * n));
  p.hook = Math.max(-1, Math.min(1, p.hook + g() * 0.16 * n));
  return p;
}

/* ================= achievements, missions, cases ================= */
const ACHIEVEMENTS = [
  { id: 'first-strike', name: 'First Strike',        test: s => s.strikes >= 1 },
  { id: 'turkey',       name: 'Turkey',              test: s => s.bestStrikeRun >= 3 },
  { id: 'spare-pro',    name: 'Spare Pro',           test: s => s.spares >= 10 },
  { id: 'split-pickup', name: 'Split Pickup',        test: s => s.splitPickups >= 1 },
  { id: 'club-100',     name: '100 Club',            test: s => s.bestScore >= 100 },
  { id: 'club-130',     name: '130 Club',            test: s => s.bestScore >= 130 },
  { id: 'perfect',      name: 'Perfect 150',         test: s => s.bestScore >= 150 },
  { id: 'ladder-5',     name: 'Ladder Climber',      test: s => s.rivalsBeaten >= 5 },
  { id: 'champion',     name: 'Cosmic Champion',     test: s => s.rivalsBeaten >= RIVALS.length },
  { id: 'collector',    name: 'Ball Collector',      test: s => s.ballsOwned >= 5 },
  { id: 'maxed',        name: 'Fully Tuned',         test: s => s.maxBallLevel >= MAX_LEVEL },
  { id: 'pins-1000',    name: 'Pin Wrecker',         test: s => s.totalPins >= 1000 },
];
const MISSIONS = [
  { id: 'strikes3',  text: 'Throw 3 strikes',       goal: 3,   reward: { chips: 60 } },
  { id: 'wins2',     text: 'Win 2 matches',         goal: 2,   reward: { case: 1 } },
  { id: 'score100',  text: 'Score 100+ in a match', goal: 1,   reward: { chips: 80 } },
  { id: 'spares2',   text: 'Convert 2 spares',      goal: 2,   reward: { chips: 50 } },
  { id: 'pins300',   text: 'Knock down 300 pins',   goal: 300, reward: { case: 1 } },
  { id: 'play4',     text: 'Play 4 matches',        goal: 4,   reward: { chips: 45 } },
];
function openCase(rand) {
  const chips = 40 + Math.floor(rand() * 81);
  const ball = BALLS[1 + Math.floor(rand() * (BALLS.length - 1))];
  const cards = 2 + Math.floor(rand() * 3);
  return { chips, cards: { ballId: ball.id, count: cards } };
}

/* ================= save ================= */
/* v18: a new player starts with a few basic balls open (the three
   Commons below); the rest of the rack is earned. */
const STARTER_BALLS = ['house-rock', 'chrome-comet', 'starlight'];
function defaultSave() {
  const balls = {};
  for (const b of BALLS) balls[b.id] = { owned: STARTER_BALLS.includes(b.id), level: 1, cards: 0 };
  return {
    v: 1, chips: 150, trophies: 0,
    ladder: 0,               // next rival index to beat
    beaten: {},              // rivalIdx -> true
    balls, bag: ['house-rock'],
    achievements: {},
    missions: {},            // id -> progress (claimed removed)
    stats: { matches: 0, wins: 0, strikes: 0, spares: 0, splitPickups: 0, bestScore: 0, bestStrikeRun: 0, totalPins: 0 },
    lastDaily: '',
  };
}

const api = {
  LANE, rackPositions, makeRack,
  BALLS, BALL_BY_ID, MAX_LEVEL, UNLOCK_CARDS, unlockCost, STARTER_BALLS, ballStatsAt, upgradeCost,
  scoreGame5, scoreSoFar5, newSide, feedRoll,
  scoreGameN, scoreSoFarN, newSideN, feedRollN,
  ballMass, hookSpeedFactor, launchStraighten, createThrow, stepThrow, runThrow, pinsDown, standingPins,
  parseThrow, parseThrowWorld, fitLinePCA, fitQuadLaunch, needleValue, effectiveHook,
  RIVALS, LEAGUE_TIERS, leagueTier, trophyDelta, rng, rivalBall, aiChooseParams,
  ACHIEVEMENTS, MISSIONS, openCase, defaultSave,
};
if (typeof module !== 'undefined' && module.exports) module.exports = api;
if (typeof window !== 'undefined') window.BowlLogic3D = api;
