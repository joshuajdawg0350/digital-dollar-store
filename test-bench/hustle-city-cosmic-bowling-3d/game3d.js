/* Hustle City Cosmic Bowling — 3D REBUILD: renderer, input, game flow.
   True 3D (Three.js WebGL) on the proven logic core (logic3d.js).
   Looks: v4–v7 shipped the REGULAR white classic face; v8 added the
   COSMIC black-neon face. v10 (Joshua, 2026-12-03: "I like all ten.
   Make them options") makes the looks selectable: the ten cosmic
   faces (cosmic-10/SPECS.md) plus the ten regular lights-up faces
   (regular-10/SPECS.md) in one picker, saved with the career. Skin
   only — the same alley and the same game wearing the picked look,
   menus included. Every sign carries the unified Sign Spec: HUSTLE
   CITY 20% bigger in electric chrome, J-DAWGS across the top in
   near-black letters with a chrome outline, on every version.
   Sound is the standing synthesized WebAudio placeholder (flagged in
   the build record — bowling sound direction is Joshua's open call).
   (c) 2026 J-Dawgs Industries. */
'use strict';
const L = window.BowlLogic3D;
const $ = s => document.querySelector(s);

/* ================= save ================= */
const SAVE_KEY = 'cb3d-save-v1';
let save;
try { save = JSON.parse(localStorage.getItem(SAVE_KEY)) || L.defaultSave(); }
catch (e) { save = L.defaultSave(); }
if (!save.balls) save = L.defaultSave();
/* v18 migration: records for balls added since the save was made,
   and the starter rack is always open (never un-owns anything). */
for (const b of L.BALLS) if (!save.balls[b.id]) save.balls[b.id] = { owned: false, level: 1, cards: 0 };
for (const id of L.STARTER_BALLS) save.balls[id].owned = true;
if (typeof save.skin !== 'string') save.skin = null;
if (typeof save.ballDesign !== 'string') save.ballDesign = null;
if (typeof save.p1Name !== 'string' || !save.p1Name) save.p1Name = 'PLAYER 1';
if (typeof save.p2Name !== 'string' || !save.p2Name) save.p2Name = 'PLAYER 2';
if (typeof save.hintOff !== 'boolean') save.hintOff = false;
/* v25 (U, Joshua 2026-12-06): throw calibration REMOVED entirely —
   no setup flow, no profiles, no bias on throws. Any 'calib' field
   in an old device save is inert: nothing reads it, ever. */
let savedT = null;
function persist() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {}
  const el = $('#savedTag'); el.classList.add('on');
  clearTimeout(savedT); savedT = setTimeout(() => el.classList.remove('on'), 900);
}

/* ================= looks: lane skins + ball designs (v10) =================
   Joshua, 2026-12-03: "I like all ten. Make them options." — the ten
   cosmic faces (cosmic-10/SPECS.md) and the ten regular lights-up
   faces (regular-10/SPECS.md) as selectable lane skins, plus a ball
   DESIGN picker: 50 custom designs wear over the 9-ball roster's stat
   lines (the pick changes the look only; PWR/SPN/ACC/CTL stay the
   roster's). Both picks persist in the save. Skin-only: nothing here
   touches gameplay, physics, scoring, career, or input.
   Every skin def is a partial merged over SKIN_BASE (the exact v8
   values), so the default look stays pixel-faithful. The unified Sign
   Spec lives in signTexture(): HUSTLE CITY at size 110 (20% bigger)
   in electric chrome, J-DAWGS across the top in near-black letters
   with a chrome outline — every version, cosmic and regular alike. */
function hxA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`;
}
function mixHex(h1, h2, f) {
  const a = parseInt(h1.slice(1), 16), b = parseInt(h2.slice(1), 16);
  const ch = (s) => Math.round(((a >> s) & 255) * (1 - f) + ((b >> s) & 255) * f);
  return '#' + [16, 8, 0].map(s => ch(s).toString(16).padStart(2, '0')).join('');
}
function deepMerge(base, over) {
  const o = Array.isArray(base) ? base.slice() : { ...base };
  if (!over) return o;
  for (const k in over) {
    const v = over[k];
    if (v && typeof v === 'object' && !Array.isArray(v) && base && base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) o[k] = deepMerge(base[k], v);
    else o[k] = v;
  }
  return o;
}

const SKIN_BASE = {
  id: 'v8', name: 'House Cosmic', group: 'cosmic',
  desc: 'The original cosmic face — black lanes, electric blue and magenta under the black light.',
  css: { accent: '#38b6ff', accHi: '#7fd0ff', accPale: '#bfe6ff', btn: ['#57c8ff', '#1c6fd9', '#0f4d99', '#2f8fe8'], soft: '#8fb8dd', soft2: '#a9c6e2', hot: '#ffd75e' },
  lane: { mode: 'hsl', hsl: { h: 232, s: 32, l: 7 }, base: '#0a0d18', shade: 0.05, groove: 'rgba(56,182,255,0.28)', sheen: ['rgba(150,90,255,0.05)', 'rgba(120,80,255,0.025)'], foul: '#ff2bd6', foulGlow: 'rgba(255,43,214,0.35)', foulCore: false, arrow: 'rgba(64,224,255,0.95)', dot: 'rgba(64,224,255,0.95)', spot: 'rgba(255,43,214,0.8)', rough: 0.42, perLane: null, speckle: null },
  pins: { body: '#aef4ff', stripe: '#ff2bd6', glow: '#8fd8ff', glowI: 0.5 },
  rail: { color: '#9fd4ff', emissive: '#2255ff', emissiveI: 0.55 },
  gutter: '#14161c', seating: '#14273d', cushion: '#150a2e', approach: '#120e24', floor: '#05040c', wall: '#07040f', ret: '#1a2230',
  strips: ['#38b6ff', '#ff2bd6', '#38b6ff', '#ff2bd6'],
  cosmos: { mode: 'nebula', grad: ['#05020f', '#0a0620', '#030208'], blobs: [[240, 150, 300, 'rgba(124,58,255,0.20)'], [790, 120, 260, 'rgba(56,182,255,0.15)'], [560, 300, 320, 'rgba(255,43,214,0.10)']], stars: 420, aurora: ['#3dff9c', '#7df9ff'], sunBands: ['#ff7ad9', '#ff2bd6', '#c44dff', '#8a2bff'], checker: null, awning: null, halftonePanel: null, band: null, wallStars: false, panelLine: '#c9d4dc' },
  sign: { field: '#0a0e16', border: '#46536a', borderW: 6, sub: '#38b6ff', headlineStroke: null },
  monitor: { bg: '#0b1220', header: '#38b6ff', grid: '#46536a', foot: '#8fb8dd', emissive: '#223349', emissiveI: 0.7, variants: null },
  poster: { bg: '#0a0e16', border: '#38b6ff', small: '#38b6ff', tag: '#8fb8dd', motif: 'none', bigMode: 'chrome', bigColor: '#ffffff', emissive: '#111a26', emissiveI: 0.8, borderSide: null },
  returnSkins: null, returnGlowI: 0.3,
  ballGlow: { tint: null, i: 0.45 },
  lights: { hemiSky: '#8fb8ff', hemiGround: '#0a0618', hemiI: 0.5, key: '#cfe0ff', keyI: 1.6, fill: '#9fc4ff', fillI: 0.4, deck: '#7a4dff', deckI: 36, uv: '#38b6ff', uvI: 16 },
  bg: '#030208', fog: '#070312',
};

/* The lights-up conversion shared by all ten regular faces:
   the room runs on light instead of glow (regular-10/SPECS.md). */
const REG_CONV = {
  lane: { mode: 'flat', shade: 0.05, sheen: ['rgba(255,255,255,0.08)', 'rgba(255,255,255,0.04)'] },
  pins: { body: '#ffffff', glow: '#ffffff', glowI: 0.06 },
  rail: { color: '#c9d4de', emissive: '#ffffff', emissiveI: 0.06 },
  strips: ['#ffffff', '#ffffff', '#ffffff', '#ffffff'],
  cosmos: { mode: 'solid', stars: 0, blobs: [] },
  monitor: { emissiveI: 0.35 },
  poster: { emissiveI: 0.25 },
  returnGlowI: 0.08,
  ballGlow: { tint: null, i: 0.08 },
  lights: { hemiSky: '#ffffff', hemiGround: '#3a4a5f', hemiI: 1.05, key: '#ffffff', keyI: 1.9, fill: '#ffffff', fillI: 0.7, deck: '#ffffff', deckI: 18, uv: '#ffffff', uvI: 8 },
  bg: '#11151b', fog: '#9aa8b5',
};

const COSMIC_DEFS = [
  { id: 'high-roller', name: 'High Roller Nights', group: 'cosmic',
    desc: 'Casino-floor emerald and red neon. The family\'s #1 pick — three first-place votes.',
    css: { accent: '#00e676', hot: '#ff5a36' },
    lane: { mode: 'flat', base: '#04120c', groove: 'rgba(0,230,118,0.30)', sheen: ['rgba(0,230,118,0.04)', 'rgba(0,230,118,0.02)'], foul: '#ff2438', foulGlow: 'rgba(255,36,56,0.35)', foulCore: true, arrow: '#e8f4ff', dot: '#e8f4ff', spot: '#00e676' },
    pins: { body: '#ffffff', stripe: '#00b368', glow: '#00e676', glowI: 0.45 },
    rail: { emissive: '#ff2438' },
    gutter: '#0a1410', seating: '#06231a',
    strips: ['#00e676', '#ff2438', '#00e676', '#ff2438'],
    cosmos: { grad: ['#04120c', '#07040f', '#030208'], stars: 300, blobs: [[240, 150, 300, 'rgba(255,36,56,0.10)'], [790, 120, 260, 'rgba(124,58,255,0.10)'], [560, 300, 320, 'rgba(0,230,118,0.05)']] },
    sign: { border: 'chrome', borderW: 10, sub: '#ff2438' },
    monitor: { header: '#00e676' },
    poster: { border: '#00e676', small: '#00e676' },
    returnSkins: [{ base: '#06231a', swirl: '#00e676', glow: '#00e676' }, { base: '#06231a', swirl: '#ff2438', glow: '#00e676' }, { base: '#04150e', swirl: '#00e676', glow: '#ff2438' }],
    ballGlow: { tint: '#00e676', i: 0.4 },
    lights: { uv: '#2bffc4', deck: '#8a2bff' } },
  { id: 'aurora', name: 'Aurora Icehouse', group: 'cosmic',
    desc: 'Ice cyan lanes under a northern-lights sky — aurora ribbons on the back wall.',
    css: { accent: '#7df9ff', hot: '#3dff9c' },
    lane: { mode: 'flat', base: '#071318', groove: 'rgba(125,249,255,0.30)', sheen: ['rgba(61,255,156,0.05)', 'rgba(61,255,156,0.025)'], foul: '#3dff9c', foulGlow: 'rgba(61,255,156,0.35)', arrow: '#dffbff', dot: '#dffbff', spot: '#3dff9c' },
    pins: { body: '#f4feff', stripe: '#3dff9c', glow: '#7df9ff', glowI: 0.45 },
    rail: { emissive: '#7df9ff' },
    gutter: '#0c161c', seating: '#14222b',
    strips: ['#7df9ff', '#3dff9c', '#7df9ff', '#3dff9c'],
    cosmos: { mode: 'aurora', grad: ['#050a14', '#07182a', '#030208'], stars: 380, blobs: [] },
    sign: { border: '#bfe6f2', sub: '#3dff9c' },
    monitor: { header: '#7df9ff' },
    poster: { border: '#7df9ff', small: '#7df9ff', motif: 'aurora' },
    returnSkins: [{ base: '#0a2530', swirl: '#7df9ff', glow: '#7df9ff' }, { base: '#0a2530', swirl: '#3dff9c', glow: '#7df9ff' }, { base: '#081c26', swirl: '#7df9ff', glow: '#3dff9c' }],
    ballGlow: { tint: '#7df9ff', i: 0.45 },
    lights: { uv: '#38e1ff', deck: '#2bffb0' } },
  { id: 'nebula', name: 'Nebula Reef', group: 'cosmic',
    desc: 'Deep-space reef: teal water-light over a violet deep.',
    css: { accent: '#29f3e2', hot: '#ff4d6d' },
    lane: { mode: 'flat', base: '#04141c', groove: 'rgba(41,243,226,0.30)', sheen: ['rgba(15,181,166,0.05)', 'rgba(15,181,166,0.025)'], foul: '#ff4d6d', foulGlow: 'rgba(255,77,109,0.35)', arrow: '#29f3e2', dot: '#29f3e2', spot: '#29f3e2' },
    pins: { body: '#cfffee', stripe: '#0fb5a6', glow: '#29f3e2', glowI: 0.45 },
    rail: { emissive: '#29f3e2' },
    gutter: '#101820', seating: '#06222b',
    strips: ['#29f3e2', '#ff4d6d', '#29f3e2', '#ff4d6d'],
    cosmos: { grad: ['#04141c', '#0a0620', '#030208'], blobs: [[240, 150, 300, 'rgba(15,181,166,0.20)'], [790, 120, 260, 'rgba(124,58,255,0.16)'], [560, 300, 320, 'rgba(41,243,226,0.10)']] },
    sign: { border: '#29f3e2', borderW: 4, sub: '#29f3e2' },
    monitor: { header: '#29f3e2' },
    poster: { border: '#29f3e2', small: '#29f3e2' },
    returnSkins: [{ base: '#062a33', swirl: '#29f3e2', glow: '#29f3e2' }, { base: '#052029', swirl: '#7c3aff', glow: '#29f3e2' }, { base: '#062a33', swirl: '#0fb5a6', glow: '#29f3e2' }],
    ballGlow: { tint: '#29f3e2', i: 0.5 },
    lights: { uv: '#29f3e2' } },
  { id: 'blacklight', name: 'Blacklight Violet', group: 'cosmic',
    desc: 'Pure UV purple, darker than the house face — the room itself goes blacklight.',
    css: { accent: '#a35cff', hot: '#ff2bd6' },
    lane: { mode: 'flat', base: '#0d0518', groove: 'rgba(138,43,255,0.32)', sheen: ['rgba(124,58,255,0.07)', 'rgba(124,58,255,0.035)'], foul: '#ff2bd6', foulGlow: 'rgba(255,43,214,0.35)', arrow: '#c44dff', dot: '#c44dff', spot: '#ff2bd6' },
    pins: { body: '#b98cff', stripe: '#ff2bd6', glow: '#8a2bff', glowI: 0.55 },
    rail: { emissive: '#8a2bff' },
    gutter: '#120a20', seating: '#140a26',
    strips: ['#8a2bff', '#ff2bd6', '#8a2bff', '#ff2bd6'],
    cosmos: { grad: ['#0d0518', '#0a0420', '#030208'], blobs: [[240, 150, 300, 'rgba(124,58,255,0.24)'], [790, 120, 260, 'rgba(255,43,214,0.12)'], [560, 300, 320, 'rgba(138,43,255,0.14)']] },
    sign: { border: '#8a2bff', sub: '#ff2bd6' },
    monitor: { header: '#a35cff' },
    poster: { border: '#8a2bff', small: '#c44dff' },
    returnSkins: [{ base: '#1b0b33', swirl: '#8a2bff', glow: '#c44dff' }, { base: '#1b0b33', swirl: '#ff2bd6', glow: '#8a2bff' }, { base: '#12081f', swirl: '#8a2bff', glow: '#c44dff' }],
    ballGlow: { tint: '#8a2bff', i: 0.55 },
    lights: { uv: '#7a4dff', deck: '#5a2bd6', deckI: 44, hemiI: 0.42 } },
  { id: 'synthwave', name: 'Synthwave Strip', group: 'cosmic',
    desc: 'Cyan grid lanes, magenta rails, a banded sun going down over the pins.',
    css: { accent: '#ff2bd6', hot: '#ff7ad9' },
    lane: { mode: 'grid', base: '#0a0616', groove: 'rgba(0,229,255,0.55)', sheen: null, foul: '#ff5e3a', foulGlow: 'rgba(255,94,58,0.35)', arrow: '#ff2bd6', dot: '#ff2bd6', spot: '#00e5ff' },
    pins: { body: '#8ff6ff', stripe: '#ff2bd6', glow: '#ff2bd6', glowI: 0.5 },
    rail: { emissive: '#ff2bd6' },
    gutter: '#120a24', seating: '#1b0b33', approach: '#150a2e',
    strips: ['#00e5ff', '#ff2bd6', '#00e5ff', '#ff2bd6'],
    cosmos: { mode: 'sunset', grad: ['#2a0a4a', '#3d0a3a', '#0a0616'], stars: 200, blobs: [] },
    sign: { border: '#ff2bd6', sub: '#ff2bd6' },
    monitor: { header: '#00e5ff' },
    poster: { border: '#ff2bd6', small: '#00e5ff', motif: 'sunset' },
    returnSkins: [{ base: '#160a2e', swirl: '#00e5ff', glow: '#ff2bd6' }, { base: '#160a2e', swirl: '#ff2bd6', glow: '#00e5ff' }, { base: '#0f0620', swirl: '#00e5ff', glow: '#ff2bd6' }],
    ballGlow: { tint: '#ff2bd6', i: 0.5 },
    lights: { uv: '#38e1ff', deck: '#c44dff' } },
  { id: 'red-giant', name: 'Red Giant', group: 'cosmic',
    desc: 'Ember red and orange — white-hot pins under a dying star.',
    css: { accent: '#ff4a1f', hot: '#ff6a00' },
    lane: { mode: 'flat', base: '#160507', groove: 'rgba(255,106,0,0.30)', sheen: ['rgba(255,36,56,0.05)', 'rgba(255,36,56,0.025)'], foul: '#ff2438', foulGlow: 'rgba(255,36,56,0.35)', arrow: '#ff2438', dot: '#ff2438', spot: '#ff2438' },
    pins: { body: '#fff6ec', stripe: '#ff2438', glow: '#ff6a00', glowI: 0.5 },
    rail: { emissive: '#ff2438' },
    gutter: '#180a0a', seating: '#1a0508',
    strips: ['#ff2438', '#ff6a00', '#ff2438', '#ff6a00'],
    cosmos: { grad: ['#160507', '#12041a', '#030208'], blobs: [[240, 150, 300, 'rgba(255,36,56,0.20)'], [790, 120, 260, 'rgba(124,58,255,0.14)'], [560, 300, 320, 'rgba(255,106,0,0.12)']] },
    sign: { border: '#ff2438', sub: '#ff2438' },
    monitor: { header: '#ff4a1f' },
    poster: { border: '#ff4a1f', small: '#ff4a1f' },
    returnSkins: [{ base: '#2a0505', swirl: '#ff6a00', glow: '#ff2438' }, { base: '#2a0505', swirl: '#ff2438', glow: '#ff6a00' }, { base: '#1a0303', swirl: '#ff6a00', glow: '#ff2438' }],
    ballGlow: { tint: '#ff6a00', i: 0.5 },
    lights: { uv: '#ff3b30', deck: '#b04dff' } },
  { id: 'toxic', name: 'Toxic Orbit', group: 'cosmic',
    desc: 'Acid lime and teal — the loudest room in the building.',
    css: { accent: '#b6ff00', hot: '#d8ff3d' },
    lane: { mode: 'flat', base: '#061206', groove: 'rgba(182,255,0,0.30)', sheen: ['rgba(57,255,106,0.05)', 'rgba(57,255,106,0.025)'], foul: '#00e5a0', foulGlow: 'rgba(0,229,160,0.35)', arrow: '#d8ff3d', dot: '#d8ff3d', spot: '#00e5a0' },
    pins: { body: '#d9ff7a', stripe: '#0b6b5a', glow: '#b6ff00', glowI: 0.5 },
    rail: { emissive: '#b6ff00' },
    gutter: '#0a140a', seating: '#0a1a0e',
    strips: ['#b6ff00', '#00e5a0', '#b6ff00', '#00e5a0'],
    cosmos: { grad: ['#061206', '#04140a', '#030208'], blobs: [[240, 150, 300, 'rgba(57,255,106,0.18)'], [790, 120, 260, 'rgba(0,229,160,0.14)'], [560, 300, 320, 'rgba(182,255,0,0.10)']] },
    sign: { border: '#b6ff00', sub: '#b6ff00' },
    monitor: { header: '#b6ff00' },
    poster: { border: '#b6ff00', small: '#b6ff00' },
    returnSkins: [{ base: '#12290a', swirl: '#b6ff00', glow: '#b6ff00' }, { base: '#0a2018', swirl: '#00e5a0', glow: '#b6ff00' }, { base: '#12290a', swirl: '#39ff6a', glow: '#b6ff00' }],
    ballGlow: { tint: '#b6ff00', i: 0.5 },
    lights: { uv: '#2bff88' } },
  { id: 'candy', name: 'Candy Nebula', group: 'cosmic',
    desc: 'Pink, mint and lavender — a sweet shop at the edge of space.',
    css: { accent: '#ff7ad9', hot: '#7dffc4' },
    lane: { mode: 'flat', base: '#170a1e', groove: 'rgba(255,122,217,0.30)', sheen: ['rgba(185,140,255,0.06)', 'rgba(185,140,255,0.03)'], foul: '#b98cff', foulGlow: 'rgba(185,140,255,0.35)', arrow: '#7dffc4', dot: '#7dffc4', spot: '#b98cff' },
    pins: { body: '#ffd3f2', stripe: '#2be8b0', glow: '#ff7ad9', glowI: 0.5 },
    rail: { emissive: '#ff7ad9' },
    gutter: '#1c0e26', seating: '#241031',
    strips: ['#ff7ad9', '#7dffc4', '#ff7ad9', '#7dffc4'],
    cosmos: { grad: ['#170a1e', '#12041f', '#030208'], stars: 620, blobs: [[240, 150, 300, 'rgba(255,122,217,0.18)'], [790, 120, 260, 'rgba(185,140,255,0.16)'], [560, 300, 320, 'rgba(125,255,196,0.08)']] },
    sign: { border: '#b98cff', sub: '#7dffc4' },
    monitor: { header: '#ff7ad9' },
    poster: { border: '#ff7ad9', small: '#ff7ad9' },
    returnSkins: [{ base: '#2b1030', swirl: '#ff7ad9', glow: '#ff7ad9' }, { base: '#2b1030', swirl: '#7dffc4', glow: '#ff7ad9' }, { base: '#1e0a24', swirl: '#b98cff', glow: '#ff7ad9' }],
    ballGlow: { tint: '#ff7ad9', i: 0.5 },
    lights: { uv: '#ff9cf0', uvI: 14, deck: '#c44dff' } },
  { id: 'ghostlight', name: 'Ghostlight', group: 'cosmic',
    desc: 'Moonlight silver monochrome under a full moon — the quiet room.',
    css: { accent: '#b8cce0', hot: '#ffffff' },
    lane: { mode: 'flat', base: '#0a0d12', groove: 'rgba(184,204,224,0.30)', sheen: ['rgba(184,204,224,0.04)', 'rgba(184,204,224,0.02)'], foul: '#e8f4ff', foulGlow: 'rgba(232,244,255,0.30)', arrow: '#ffffff', dot: '#ffffff', spot: '#e8f4ff', rough: 0.55 },
    pins: { body: '#ffffff', stripe: '#9fb2c8', glow: '#dff2ff', glowI: 0.35 },
    rail: { emissive: '#a8c8e8', emissiveI: 0.15 },
    gutter: '#0e1218', seating: '#12161c',
    strips: ['#dff2ff', '#dff2ff', '#dff2ff', '#dff2ff'],
    cosmos: { mode: 'moon', grad: ['#04060a', '#0a0e16', '#04060a'], stars: 300, blobs: [] },
    sign: { border: '#9fb6cc', sub: '#b8cce0' },
    monitor: { header: '#b8cce0', emissive: '#141c26', emissiveI: 0.45 },
    poster: { border: '#b8cce0', small: '#b8cce0', motif: 'moon' },
    returnSkins: [{ base: '#1a222c', swirl: '#b8cce0', glow: '#dff2ff' }, { base: '#1a222c', swirl: '#8fa8c8', glow: '#dff2ff' }, { base: '#12161c', swirl: '#b8cce0', glow: '#dff2ff' }],
    ballGlow: { tint: '#dff2ff', i: 0.3 },
    lights: { hemiSky: '#bfd4ea', hemiGround: '#0a0c12', hemiI: 0.65, key: '#dfeaff', keyI: 1.7, uv: '#a8c8e8', uvI: 9, deck: '#6a7bd6', deckI: 30 } },
  { id: 'spectrum', name: 'Full Spectrum', group: 'cosmic',
    desc: 'Every lane its own colour family — the whole rainbow on the floor at once.',
    css: { accent: '#00e5ff', hot: '#f4feff' },
    lane: { mode: 'flat', base: '#07070d', groove: 'rgba(0,229,255,0.30)', sheen: ['rgba(255,255,255,0.03)', 'rgba(255,255,255,0.015)'], foul: '#ffffff', foulGlow: 'rgba(255,255,255,0.30)', arrow: '#ffffff', dot: '#ffffff', spot: '#ffffff', perLane: ['#ff2438', '#ff6a00', '#b6ff00', '#00e5ff', '#8a2bff'] },
    pins: { body: '#f4feff', stripe: '#ff2bd6', glow: '#ffffff', glowI: 0.5 },
    rail: { emissive: '#00e5ff' },
    gutter: '#0a0a12', seating: '#0c0c14',
    strips: ['#ff2438', '#ff6a00', '#b6ff00', '#00e5ff'],
    cosmos: { grad: ['#07070d', '#0a0616', '#030208'], blobs: [[200, 140, 280, 'rgba(255,36,56,0.12)'], [520, 110, 260, 'rgba(182,255,0,0.10)'], [820, 160, 280, 'rgba(0,229,255,0.12)'], [560, 320, 300, 'rgba(138,43,255,0.12)']] },
    sign: { border: 'spectrum', sub: '#ffffff' },
    monitor: { header: '#00e5ff', variants: ['#00e5ff', '#ff2bd6'] },
    poster: { border: '#ff6a00', borderSide: ['#ff6a00', '#00e5ff'], small: '#00e5ff' },
    returnSkins: [{ base: '#14060a', swirl: '#ff2438', glow: '#ff2438' }, { base: '#0a1406', swirl: '#b6ff00', glow: '#b6ff00' }, { base: '#0d0616', swirl: '#8a2bff', glow: '#8a2bff' }],
    ballGlow: { tint: '#ffffff', i: 0.5 },
    lights: { uv: '#00e5ff', deck: '#8a2bff' } },
];

const REGULAR_DEFS = [
  { id: 'pro-tour', name: 'Pro Tour White', group: 'regular',
    desc: 'The PBA TV-finals room: ice-white lanes under stadium light, deep navy walls.',
    css: { accent: '#4a7de0', hot: '#8fb8ff' },
    lane: { base: '#edf1f5', shade: 0.045, groove: 'rgba(37,99,235,0.20)', sheen: ['rgba(255,255,255,0.10)', 'rgba(255,255,255,0.05)'], foul: '#d32636', foulGlow: 'rgba(211,38,54,0.25)', arrow: '#2563eb', dot: '#2563eb', spot: '#2563eb', rough: 0.35 },
    pins: { stripe: '#d32636' },
    gutter: '#1a2230', seating: '#12283f', ret: '#2a3648', wall: '#12283f', approach: '#d8dee6', floor: '#0d1420',
    strips: ['#f4f8ff', '#f4f8ff', '#f4f8ff', '#f4f8ff'],
    cosmos: { grad: ['#0b1e3a', '#0b1e3a', '#081426'] },
    sign: { field: '#0a1424', border: '#38b6ff', sub: '#38b6ff' },
    monitor: { bg: '#f4f8ff', header: '#2563eb', grid: '#9fb6cc', foot: '#31517a', emissive: '#f4f8ff', emissiveI: 0.35 },
    poster: { bg: '#0b1e3a', border: '#d32636', small: '#38b6ff', tag: '#b9cce0' },
    returnSkins: [{ base: '#0b2a5b', swirl: '#38b6ff', glow: '#2563eb' }, { base: '#0b2a5b', swirl: '#7fb2ff', glow: '#2563eb' }, { base: '#081f42', swirl: '#38b6ff', glow: '#2563eb' }],
    lights: { hemiI: 1.1 } },
  { id: 'chrome-diner', name: 'Chrome Diner', group: 'regular',
    desc: '1950s diner chrome — teal, cherry red, checkerboard — in enamel and chrome, zero wood.',
    css: { accent: '#0fb5a6', hot: '#ff7a93' },
    lane: { base: '#f4f1ea', groove: 'rgba(15,181,166,0.20)', foul: '#e5324d', foulGlow: 'rgba(229,50,77,0.25)', arrow: '#0fb5a6', dot: '#0fb5a6', spot: '#e5324d', rough: 0.38 },
    pins: { stripe: '#e5324d' },
    gutter: '#14181c', seating: '#0e6e66', ret: '#2a3648', wall: '#14181c', approach: '#e6e1d4', floor: '#0b0d10',
    cosmos: { mode: 'checker', checker: ['#0c0e12', '#f5f6f7'] },
    sign: { field: '#0a0e12', border: '#e5324d', sub: '#e5324d' },
    monitor: { bg: '#f5f6f7', header: '#0fb5a6', grid: '#b9c6cc', foot: '#3a4a52', emissive: '#f5f6f7', emissiveI: 0.32 },
    poster: { bg: '#0c0e12', border: '#0fb5a6', small: '#e5324d', tag: '#b9cce0', motif: 'checker' },
    returnSkins: [{ base: '#3d0a14', swirl: '#e5324d', glow: '#ff7a93' }, { base: '#3d0a14', swirl: '#ff7a93', glow: '#e5324d' }, { base: '#2b0710', swirl: '#e5324d', glow: '#ff7a93' }],
    lights: { keyI: 1.85 } },
  { id: 'arctic', name: 'Arctic League', group: 'regular',
    desc: 'Scandinavian minimal: pale ash-grey lanes, a white room, ice-blue accents.',
    css: { accent: '#38b6ff', hot: '#7dd8ff' },
    lane: { base: '#dde3e8', groove: 'rgba(56,182,255,0.22)', foul: '#e88a96', foulGlow: 'rgba(232,138,150,0.28)', arrow: '#38b6ff', dot: '#38b6ff', spot: '#38b6ff', rough: 0.5 },
    pins: { stripe: '#9fb6cc' },
    gutter: '#14181c', seating: '#10151b', ret: '#8e9daa', wall: '#d8dee3', approach: '#cbd3da', floor: '#2a3138',
    strips: ['#eaf6ff', '#eaf6ff', '#eaf6ff', '#eaf6ff'],
    cosmos: { mode: 'panels', grad: ['#f2f5f7', '#f2f5f7', '#e4eaee'], panelLine: '#c9d4dc' },
    sign: { field: '#e8eef2', border: '#7e97a8', sub: '#38b6ff', headlineStroke: 'rgba(70,90,110,0.65)' },
    monitor: { bg: '#eff5f9', header: '#38b6ff', grid: '#c9d4dc', foot: '#5a7182', emissive: '#eff5f9', emissiveI: 0.3 },
    poster: { bg: '#e8eef2', border: '#38b6ff', small: '#38b6ff', tag: '#5a7182', motif: 'lines', bigMode: 'flat', bigColor: '#3a5a78' },
    returnSkins: [{ base: '#dce9f2', swirl: '#38b6ff', glow: '#bfe6ff' }, { base: '#dce9f2', swirl: '#7dd8ff', glow: '#bfe6ff' }, { base: '#c9dcea', swirl: '#38b6ff', glow: '#bfe6ff' }],
    lights: { hemiI: 1.15, hemiGround: '#b9c6d2', key: '#f4faff' },
    bg: '#141a20', fog: '#b9c6d2' },
  { id: 'stars-stripes', name: 'Stars & Stripes', group: 'regular',
    desc: 'Classic Americana league night — navy, red, white, carried as graphic bands.',
    css: { accent: '#3e6fb5', hot: '#ffffff' },
    lane: { base: '#eef0f2', groove: 'rgba(27,58,107,0.20)', foul: '#c8102e', foulGlow: 'rgba(200,16,46,0.25)', arrow: '#1b3a6b', dot: '#1b3a6b', spot: '#c8102e', rough: 0.4 },
    pins: { stripe: '#1b3a6b' },
    gutter: '#131a26', seating: '#14273d', ret: '#2a3648', wall: '#10264a', approach: '#e9edf1', floor: '#0b1220',
    cosmos: { grad: ['#10264a', '#10264a', '#0a1830'], wallStars: true, band: ['#c8102e', '#f5f6f7'] },
    sign: { field: '#0c1e3e', border: '#3e6fb5', sub: '#e8f4ff' },
    monitor: { bg: '#10264a', header: '#e8f4ff', grid: '#8fa8c8', foot: '#b9cce0', emissive: '#10264a', emissiveI: 0.35 },
    poster: { bg: '#10264a', border: '#c8102e', small: '#e8f4ff', tag: '#b9cce0', motif: 'stars' },
    returnSkins: [{ base: '#0e2247', swirl: '#3e6fb5', glow: '#7fa8dc' }, { base: '#0e2247', swirl: '#7fa8dc', glow: '#3e6fb5' }, { base: '#0a1830', swirl: '#3e6fb5', glow: '#7fa8dc' }] },
  { id: 'boardwalk', name: 'Boardwalk', group: 'regular',
    desc: 'Seaside daytime: sun-bleached lanes, aqua and coral, a sky on the back wall.',
    css: { accent: '#3fc6de', hot: '#ff6b57' },
    lane: { base: '#e9e7de', groove: 'rgba(30,155,181,0.20)', foul: '#ff6b57', foulGlow: 'rgba(255,107,87,0.28)', arrow: '#1e9bb5', dot: '#1e9bb5', spot: '#ff6b57', rough: 0.45 },
    pins: { stripe: '#ff6b57' },
    gutter: '#2a3438', seating: '#17707f', ret: '#c7d3d9', wall: '#7fb8cc', approach: '#d9d5c8', floor: '#14303a',
    cosmos: { mode: 'sky', grad: ['#aee3f5', '#eaf9ff', '#eaf9ff'] },
    sign: { field: '#0b3542', border: '#1e9bb5', sub: '#4fc6de' },
    monitor: { bg: '#eaf9ff', header: '#1e9bb5', grid: '#a8ccdc', foot: '#3a6a78', emissive: '#eaf9ff', emissiveI: 0.35 },
    poster: { bg: '#0b3542', border: '#ff6b57', small: '#7dd8e8', tag: '#b9dce6', motif: 'sun' },
    returnSkins: [{ base: '#5b1f16', swirl: '#ff6b57', glow: '#ff9a86' }, { base: '#5b1f16', swirl: '#ff9a86', glow: '#ff6b57' }, { base: '#42150e', swirl: '#ff6b57', glow: '#ff9a86' }],
    lights: { hemiI: 1.15, hemiGround: '#9fb6c4', key: '#fff6e8' } },
  { id: 'metro', name: 'Metro Glass', group: 'regular',
    desc: 'Downtown glass tower: speckled graphite lanes, a skyline on the back wall, chrome and steel.',
    css: { accent: '#9fd4ff', hot: '#c9d4dc', btn: ['#7fa8dc', '#6286a2', '#3a5a78', '#5b84b4'] },
    lane: { base: '#c9cdd2', groove: 'rgba(255,255,255,0.35)', sheen: ['rgba(255,255,255,0.08)', 'rgba(255,255,255,0.04)'], foul: '#6286a2', foulGlow: 'rgba(98,134,162,0.30)', arrow: '#ffffff', dot: '#ffffff', spot: '#6286a2', rough: 0.33, speckle: ['#9aa2ab', '#e8ebee', '#7a838d'] },
    pins: { stripe: '#6286a2' },
    gutter: '#23272c', seating: '#23272c', ret: '#3a434e', wall: '#31517a', approach: '#b4b9bf', floor: '#141a22',
    strips: ['#dff2ff', '#dff2ff', '#dff2ff', '#dff2ff'],
    cosmos: { mode: 'skyline', grad: ['#cfe6f5', '#eaf6ff', '#eaf6ff'] },
    sign: { field: '#171c22', border: '#6286a2', sub: '#9fd4ff' },
    monitor: { bg: '#eaf2ff', header: '#6286a2', grid: '#a8bccf', foot: '#41586e', emissive: '#eaf2ff', emissiveI: 0.35 },
    poster: { bg: '#171c22', border: '#6286a2', small: '#9fd4ff', tag: '#8fa4b8', motif: 'skyline' },
    returnSkins: [{ base: '#22262b', swirl: '#8e9daa', glow: '#c9d4dc' }, { base: '#22262b', swirl: '#c9d4dc', glow: '#8e9daa' }, { base: '#171a1e', swirl: '#8e9daa', glow: '#c9d4dc' }],
    lights: { hemiSky: '#f2f7ff', hemiGround: '#5a6b7c', key: '#eaf2ff' } },
  { id: 'candy-shoppe', name: 'Candy Shoppe', group: 'regular',
    desc: 'Soda-shoppe daytime: white lanes, cherry red and mint, an awning over the pins.',
    css: { accent: '#e5324d', hot: '#2be8b0' },
    lane: { base: '#f5f5f2', groove: 'rgba(229,50,77,0.18)', foul: '#e5324d', foulGlow: 'rgba(229,50,77,0.25)', arrow: '#e5324d', dot: '#2be8b0', spot: '#e5324d', rough: 0.38 },
    pins: { stripe: '#e5324d' },
    gutter: '#1c2126', seating: '#8e1b2e', ret: '#2a3648', wall: '#7e1224', approach: '#e4e4de', floor: '#14090c',
    cosmos: { mode: 'awning', grad: ['#efede8', '#efede8', '#e2e0d8'], awning: ['#e5324d', '#ffffff'] },
    sign: { field: '#7e1224', border: '#2be8b0', sub: '#2be8b0' },
    monitor: { bg: '#fff5f5', header: '#e5324d', grid: '#e8b9c0', foot: '#7e4250', emissive: '#fff5f5', emissiveI: 0.35 },
    poster: { bg: '#7e1224', border: '#2be8b0', small: '#ffffff', tag: '#ffd3dc', motif: 'stripes' },
    returnSkins: [{ base: '#3d0a14', swirl: '#e5324d', glow: '#2be8b0' }, { base: '#3d0a14', swirl: '#2be8b0', glow: '#e5324d' }, { base: '#2b0710', swirl: '#e5324d', glow: '#2be8b0' }],
    lights: { hemiI: 1.1 } },
  { id: 'racing-green', name: 'Racing Green Club', group: 'regular',
    desc: 'British sports club: white lanes under deep green walls, chrome, a crest over the pins.',
    css: { accent: '#35c48a', hot: '#7fe0b2' },
    lane: { base: '#edf0ea', groove: 'rgba(14,122,79,0.20)', foul: '#c8102e', foulGlow: 'rgba(200,16,46,0.25)', arrow: '#0e7a4f', dot: '#0e7a4f', spot: '#0e7a4f', rough: 0.4 },
    pins: { stripe: '#0e7a4f' },
    gutter: '#101613', seating: '#0c3527', ret: '#1e2a24', wall: '#0c3b2e', approach: '#dce2d8', floor: '#08120c',
    strips: ['#f2fff8', '#f2fff8', '#f2fff8', '#f2fff8'],
    cosmos: { grad: ['#0c3b2e', '#0c3b2e', '#07231a'] },
    sign: { field: '#07231a', border: '#0e7a4f', sub: '#e8f4ff' },
    monitor: { bg: '#0c3b2e', header: '#e8f4ff', grid: '#5a8a76', foot: '#b9d8c9', emissive: '#0c3b2e', emissiveI: 0.35 },
    poster: { bg: '#0c3b2e', border: '#0e7a4f', small: '#e8f4ff', tag: '#b9d8c9', motif: 'crest' },
    returnSkins: [{ base: '#07231a', swirl: '#0e7a4f', glow: '#35c48a' }, { base: '#07231a', swirl: '#35c48a', glow: '#0e7a4f' }, { base: '#051a12', swirl: '#0e7a4f', glow: '#35c48a' }] },
  { id: 'sunset-blvd', name: 'Sunset Boulevard', group: 'regular',
    desc: 'Retro California daytime: cream-white lanes, teal and coral, a banded sun over the pins.',
    css: { accent: '#ff5e3a', hot: '#ff9a86' },
    lane: { base: '#f6f2e9', groove: 'rgba(18,165,180,0.20)', foul: '#ff5e3a', foulGlow: 'rgba(255,94,58,0.28)', arrow: '#12a5b4', dot: '#12a5b4', spot: '#ff5e3a', rough: 0.42 },
    pins: { stripe: '#ff5e3a' },
    gutter: '#16202a', seating: '#0e5561', ret: '#2a3648', wall: '#0e5a66', approach: '#e8e2d2', floor: '#0a1e24',
    strips: ['#ffffff', '#ffe9d6', '#ffffff', '#ffe9d6'],
    cosmos: { mode: 'sunset', grad: ['#0e5a66', '#12a5b4', '#0a3540'], stars: 60, blobs: [], sunBands: ['#ff5e3a', '#ff7a59', '#ff7ad9', '#ff2bd6'] },
    sign: { field: '#08303a', border: '#12a5b4', sub: '#7df9ff' },
    monitor: { bg: '#eafbff', header: '#0e5a66', grid: '#a8d4dc', foot: '#3a6a72', emissive: '#eafbff', emissiveI: 0.35 },
    poster: { bg: '#08303a', border: '#ff5e3a', small: '#7df9ff', tag: '#b9dce6', motif: 'palms' },
    returnSkins: [{ base: '#4a1408', swirl: '#ff5e3a', glow: '#ff9a86' }, { base: '#4a1408', swirl: '#ff9a86', glow: '#ff5e3a' }, { base: '#330e05', swirl: '#ff5e3a', glow: '#ff9a86' }],
    lights: { key: '#fff3e2' } },
  { id: 'graphite', name: 'Graphite Broadcast', group: 'regular',
    desc: 'Black-and-white TV studio: light-grey lanes, black trim, one red accent.',
    css: { accent: '#d32636', hot: '#ff5a6e' },
    lane: { base: '#d8dbde', groove: 'rgba(16,18,22,0.25)', sheen: ['rgba(255,255,255,0.07)', 'rgba(255,255,255,0.03)'], foul: '#d32636', foulGlow: 'rgba(211,38,54,0.25)', arrow: '#101216', dot: '#101216', spot: '#101216', rough: 0.48 },
    pins: { stripe: '#101216' },
    gutter: '#0c0e11', seating: '#0e1013', ret: '#14161a', wall: '#14161a', approach: '#c6c9cd', floor: '#0a0b0d',
    cosmos: { mode: 'halftone', grad: ['#edeff1', '#edeff1', '#d8dbde'], halftonePanel: '#d32636' },
    sign: { field: '#07080a', border: '#d32636', sub: '#d32636' },
    monitor: { bg: '#1a1c20', header: '#f5f6f7', grid: '#f5f6f7', foot: '#9aa2ab', emissive: '#1a1c20', emissiveI: 0.3 },
    poster: { bg: '#edeff1', border: '#14161a', small: '#d32636', tag: '#4a5058', motif: 'halftone', bigMode: 'flat', bigColor: '#14161a' },
    returnSkins: [{ base: '#101216', swirl: '#4a5058', glow: '#b8cce0' }, { base: '#101216', swirl: '#b8cce0', glow: '#4a5058' }, { base: '#0a0b0d', swirl: '#4a5058', glow: '#b8cce0' }],
    lights: { hemiI: 1.1, keyI: 1.85, fillI: 0.8 } },
];

const SKINS = { v8: SKIN_BASE };
for (const d of COSMIC_DEFS) SKINS[d.id] = deepMerge(SKIN_BASE, d);
for (const d of REGULAR_DEFS) SKINS[d.id] = deepMerge(deepMerge(SKIN_BASE, REG_CONV), d);
/* Picker order — the family vote seats High Roller Nights first. */
const COSMIC_ORDER = ['high-roller', 'aurora', 'nebula', 'blacklight', 'synthwave', 'red-giant', 'toxic', 'candy', 'ghostlight', 'spectrum'];
const REGULAR_ORDER = ['pro-tour', 'chrome-diner', 'arctic', 'stars-stripes', 'boardwalk', 'metro', 'candy-shoppe', 'racing-green', 'sunset-blvd', 'graphite'];
let curSkin = SKINS[save.skin] || SKINS.v8;

/* Ball DESIGNS — looks only, worn over the roster's stat lines.
   PLACEHOLDERS: the roster's own nine finishes. The researched set of
   50 replaces this data block (and DESIGN_GROUPS) when its spec lands
   — the picker, persistence and QA hooks read only this table. */
/* Ball DESIGNS — looks only, worn over the roster's stat lines
   (PWR/SPN/ACC/CTL stay the roster's). pattern/rough ride inside
   the skin object; ballTexture() paints the pattern branch.
   HOME_DESIGN maps each roster line to its own original design, so
   every roster ball wears its corrected finish by default.
   v24 (Joshua, 2026-12-05): the researched set of 50 was cut in
   half — 25 finishes stay, 9 of them converted to the classic
   OLD-SCHOOL MARBLE swirl (pattern 'marble'), plus the Skull King
   flagship's clear finish. A save still wearing a retired design
   falls back to its ball's roster look (see effBallSkin + the boot
   migration) — nothing crashes, nothing is lost. The old
   clear-skull LOOK is retired: the Skull King ball is the real
   thing — a transparent shell with a 3D skull sealed inside. */
const BALL_DESIGNS = [
  { id: "house-rock", name: "House Rock", group: "REGULAR", line: "house-rock", desc: "House Rock line \u00b7 the original chrome house ball", skin: { base: "#c8ccd4", swirl: "#5b7fa6", glow: "#7fb2ff", pattern: "pearl", rough: 0.2 } },
  { id: "chrome-comet", name: "Chrome Comet", group: "REGULAR", line: "chrome-comet", desc: "Chrome Comet line \u00b7 the original", skin: { base: "#dfe6ee", swirl: "#1c6fd9", glow: "#38b6ff", pattern: "marble", rough: 0.2 } },
  { id: "moonshot", name: "Moonshot", group: "REGULAR", line: "moonshot", desc: "Moonshot line \u00b7 the original cratered moonstone", skin: { base: "#8f97a3", swirl: "#5c6470", glow: "#e8ecf2", pattern: "speckle", rough: 0.45 } },
  { id: "indigo-swirl", name: "Indigo Swirl", group: "REGULAR", line: "house-rock", desc: "Regular 04 \u00b7 TZone Indigo Swirl family \u2014 the #1 real-world seller look", skin: { base: "#2b2a72", swirl: "#7a5cff", glow: "#b9a8ff", pattern: "marble", rough: 0.28 } },
  { id: "night-sky", name: "Night Sky", group: "REGULAR", line: "starlight", desc: "Regular 05 \u00b7 TZone Night Sky family \u2014 top-selling spare ball look", skin: { base: "#0d1230", swirl: "#3d5a99", glow: "#cfe2ff", pattern: "marble", rough: 0.22 } },
  { id: "frozen-bliss", name: "Frozen Bliss", group: "REGULAR", line: "moonshot", desc: "Regular 07 \u00b7 TZone Frozen Bliss family \u2014 white ice pearl", skin: { base: "#eef4fb", swirl: "#a9c8ee", glow: "#ffffff", pattern: "pearl", rough: 0.3 } },
  { id: "scarlet-shadow", name: "Scarlet Shadow", group: "REGULAR", line: "chrome-comet", desc: "Regular 08 \u00b7 TZone Scarlet Shadow family", skin: { base: "#4a0510", swirl: "#c01625", glow: "#ff5a4d", pattern: "marble", rough: 0.22 } },
  { id: "spider-bite", name: "Spider Bite", group: "REGULAR", line: "chrome-comet", desc: "Regular 11 \u00b7 the Black Widow lesson \u2014 matte black, red web", skin: { base: "#0a0a0c", swirl: "#8f0f1d", glow: "#ff2438", pattern: "web", rough: 0.4 } },
  { id: "pro-dot", name: "Pro Dot", group: "REGULAR", line: "starlight", desc: "Regular 20 \u00b7 the White Dot classic \u2014 blue/black/silver", skin: { base: "#123a6e", swirl: "#101418", glow: "#e8f4ff", pattern: "marble", rough: 0.2 } },
  { id: "clear-rose", name: "Clear Rose", group: "REGULAR", line: "moonshot", desc: "Regular 23 \u00b7 the KR Clear Rose \u2014 a rose sealed in glass", skin: { base: "#dfe9ec", swirl: "#b03a4b", glow: "#ff8fa3", pattern: "motif", rough: 0.12, motif: "rose" } },
  { id: "eight-ball", name: "Eight Ball", group: "REGULAR", line: "chrome-comet", desc: "Regular 25 \u00b7 billiard 8-ball novelty \u2014 the OTB novelty shelf", skin: { base: "#0b0b0d", swirl: "#f2f2f2", glow: "#ffffff", pattern: "motif", rough: 0.18, motif: "eight" } },
  { id: "nebula-bouncer", name: "Nebula Bouncer", group: "COSMIC", line: "nebula-bouncer", desc: "Cosmic 01 \u00b7 the original magenta nebula", skin: { base: "#3a1150", swirl: "#8a2be2", glow: "#ff4fd8", pattern: "marble", rough: 0.2 } },
  { id: "starlight-sniper", name: "Starlight Sniper", group: "COSMIC", line: "starlight", desc: "Cosmic 02 \u00b7 the original starfield sniper", skin: { base: "#101c3a", swirl: "#e8f4ff", glow: "#bfe0ff", pattern: "speckle", rough: 0.2 } },
  { id: "gas-giant", name: "Gas Giant", group: "COSMIC", line: "gas-giant", desc: "Cosmic 03 \u00b7 the original, RECOLORED \u2014 vivid ember bands, no brown", skin: { base: "#b3401e", swirl: "#ff8a3d", glow: "#ffb35c", pattern: "band", rough: 0.24 } },
  { id: "void-walker", name: "Void Walker", group: "COSMIC", line: "void-walker", desc: "Cosmic 04 \u00b7 the original black-hole ball", skin: { base: "#05060a", swirl: "#4b1d96", glow: "#9d6bff", pattern: "marble", rough: 0.2 } },
  { id: "pulsar", name: "Pulsar", group: "COSMIC", line: "pulsar", desc: "Cosmic 05 \u00b7 the original neutron star", skin: { base: "#062a33", swirl: "#0e7f8c", glow: "#3ff7e0", pattern: "swirl", rough: 0.2 } },
  { id: "quasar-queen", name: "Quasar Queen", group: "COSMIC", line: "quasar-queen", desc: "Cosmic 06 \u00b7 the original \u2014 brightest object in the alley", skin: { base: "#2a0a3a", swirl: "#a03fd9", glow: "#e07bff", pattern: "swirl", rough: 0.2 } },
  { id: "blacklight-tiger", name: "Blacklight Tiger", group: "COSMIC", line: "chrome-comet", desc: "Cosmic 08 \u00b7 Bowling Crew's Black Tiger, blacklight cut", skin: { base: "#e85d04", swirl: "#0d0d12", glow: "#ff2bd6", pattern: "stripes", rough: 0.22 } },
  { id: "inferno", name: "Inferno", group: "COSMIC", line: "gas-giant", desc: "Cosmic 09 \u00b7 Bowling Crew's Inferno \u2014 flames up the back", skin: { base: "#2a0505", swirl: "#ff6a00", glow: "#ff2438", pattern: "flame", rough: 0.22 } },
  { id: "supernova", name: "Supernova", group: "COSMIC", line: "quasar-queen", desc: "Cosmic 12 \u00b7 a star going off \u2014 white-hot core burst", skin: { base: "#f7e8d8", swirl: "#ff7a1a", glow: "#ff4d6d", pattern: "speckle", rough: 0.26 } },
  { id: "aurora-veil", name: "Aurora Veil", group: "COSMIC", line: "moonshot", desc: "Cosmic 13 \u00b7 aurora bands \u2014 pairs with the Aurora Icehouse lanes", skin: { base: "#071318", swirl: "#3dff9c", glow: "#7df9ff", pattern: "band", rough: 0.22 } },
  { id: "event-horizon", name: "Event Horizon", group: "COSMIC", line: "void-walker", desc: "Cosmic 14 \u00b7 black hole with a burning accretion ring", skin: { base: "#030308", swirl: "#1b0b33", glow: "#ff6a00", pattern: "ring", rough: 0.18 } },
  { id: "ultraviolet", name: "Ultraviolet", group: "COSMIC", line: "quasar-queen", desc: "Cosmic 21 \u00b7 pure UV \u2014 pairs with Blacklight Violet lanes", skin: { base: "#1b0b33", swirl: "#8a2bff", glow: "#c44dff", pattern: "marble", rough: 0.2 } },
  { id: "plasma-storm", name: "Plasma Storm", group: "COSMIC", line: "chrome-comet", desc: "Cosmic 22 \u00b7 cyan plasma in a magenta storm", skin: { base: "#12082e", swirl: "#00e5ff", glow: "#ff2bd6", pattern: "marble", rough: 0.2 } },
  { id: "galaxy-chrome", name: "Galaxy Chrome", group: "COSMIC", line: "galaxy-chrome", desc: "Cosmic 26 \u00b7 black chrome, the whole colour mix \u2014 the Galaxy Chrome ball's own finish", skin: { base: "#0b0d14", swirl: "#7a5cff", glow: "#e8f4ff", pattern: "galaxy", rough: 0.15 } },

  { id: "skull-king", name: "Skull King", group: "COSMIC", line: "skull-king", desc: "The flagship \u00b7 a full skull sealed in clear resin \u2014 the biggest ball in the building", skin: { base: "#e8eef2", swirl: "#8a97a5", glow: "#cfd8e2", pattern: "clear", rough: 0.05 } },];
const DESIGN_GROUPS = ['REGULAR', 'COSMIC'];
const BALL_DESIGN_BY_ID = {};
for (const d of BALL_DESIGNS) BALL_DESIGN_BY_ID[d.id] = d;
const HOME_DESIGN = { "house-rock": "house-rock", "chrome-comet": "chrome-comet", "moonshot": "moonshot", "nebula-bouncer": "nebula-bouncer", "gas-giant": "gas-giant", "void-walker": "void-walker", "pulsar": "pulsar", "quasar-queen": "quasar-queen", "starlight": "starlight-sniper", "galaxy-chrome": "galaxy-chrome", "skull-king": "skull-king" };
function displaySkin(ball) {
  const d = BALL_DESIGN_BY_ID[HOME_DESIGN[ball.id]];
  return d ? d.skin : ball.skin;
}
function effBallSkin(ball) {
  // v24: the Skull King's clear shell IS the ball — a picked design
  // never covers it, and a retired design id in an old save simply
  // falls back to the roster look below.
  if (ball.id === 'skull-king') return displaySkin(ball);
  const d = BALL_DESIGN_BY_ID[save.ballDesign];
  return d ? d.skin : displaySkin(ball);
}

/* Material refs the alley build fills in; applySkin() dresses them. */
const laneRefs = [];
const stripMats = [];
const monMats = [];
const posterMats = [];
const returnBallMeshes = [];
const pinMats = [];
let approachMat = null, floorMat = null, cushionMat = null, signMat = null,
  cosmosMat = null, benchMat = null, retMat = null;
let sideWallMats = []; // v24: one material per side wall (UV murals)
/* billboard (v14): the 3D above-pin sign assembly + live display */
let maskingMat = null, maskingFarMat = null, liveMat = null, liveTex = null,
  reliefMat = null, reliefCtx = null, reliefTex = null, deckNeonMat = null,
  liveCtx = null, signFrameMat = null, bulbOnMat = null, bulbOffMat = null;
const bulbGroups = [[], [], []];
const liveState = { status: 'HUSTLE CITY', event: 'COSMIC BOWLING', score: '' };
let liveEventAt = -99, liveDraws = 0, chaseStep = -1;
let shownBallDef = null;


/* ================= audio (v25: ALL REAL RECORDINGS) =================
   Joshua (2026-12-06): "ALL actual sounds." Every noise this game
   makes is a real recording now (RealSfx below; sources + licenses
   in sfx/SOURCES.md). The v24 synthesized placeholder engine —
   oscillators, filtered noise, the synth pin-break bass — is GONE,
   deleted, not muted. AudioX survives only as the shared-context
   holder plus one-line delegates so the ~40 existing call sites
   keep working; each delegate plays its real recording, and any
   event whose recording is missing goes SILENT — never synth. */
const AudioX = {
  ctx: null,
  ensure() {
    if (!this.ctx) { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  },
  pinHit() { try { RealSfx.pinHit(); } catch (e) {} },
  gutter() { try { RealSfx.gutter(); } catch (e) {} },
  land() { try { RealSfx.land(); } catch (e) {} },
  strike() { try { RealSfx.cheer(1.0); } catch (e) {} },
  spare() { try { RealSfx.cheer(0.55); } catch (e) {} },
  ui() { try { RealSfx.click(); } catch (e) {} },
};

/* ================= REAL BOWLING SOUNDS (v25, Joshua 2026-12-06) =====
   Joshua: "it doesn't have the real bowling noises added." These
   are REAL recordings (CC0 — sources + licenses in sfx/SOURCES.md),
   decoded onto the shared AudioX context: roll = the ball rolling
   down the lane (loops while the ball travels), hit = the ball
   striking the pins, scatter = the pins clattering after impact,
   ambience = alley room tone looping low under play. They REPLACE
   the synthesized pin noise on the throw events; UI and strike
   jingles stay as they were. If a file fails to load the game
   plays without it — no synth substitute is snuck back in. */
const RealSfx = {
  bufs: {}, counts: { roll: 0, hit: 0, scatter: 0, amb: 0, gutter: 0, land: 0, cheer: 0, click: 0 },
  rollSrc: null, rollGain: null, ambSrc: null, hitDone: false, loading: false,
  FILES: { roll: 'sfx/roll.mp3', hit: 'sfx/hit.mp3', scatter: 'sfx/scatter.mp3', ambience: 'sfx/ambience.mp3', cheer: 'sfx/cheer.mp3', click: 'sfx/click.mp3' },
  init() {
    if (this.loading) return; this.loading = true;
    const ctx = AudioX.ensure(); if (!ctx) return;
    for (const [name, url] of Object.entries(this.FILES)) {
      fetch(url).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
        .then(ab => ctx.decodeAudioData(ab))
        .then(buf => { this.bufs[name] = buf; })
        .catch(() => {});
    }
  },
  play(name, gain, delay) {
    const ctx = AudioX.ensure(); if (!ctx || !this.bufs[name]) return false;
    const src = ctx.createBufferSource(); src.buffer = this.bufs[name];
    const g = ctx.createGain(); g.gain.value = gain;
    src.connect(g); g.connect(ctx.destination);
    src.start(ctx.currentTime + (delay || 0));
    return true;
  },
  throwStart() {
    this.init();
    this.hitDone = false;
    this.rollStop(true);
    const ctx = AudioX.ensure(); if (!ctx || !this.bufs.roll) return;
    const src = ctx.createBufferSource(); src.buffer = this.bufs.roll; src.loop = true;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.5, ctx.currentTime + 0.25);
    src.connect(g); g.connect(ctx.destination); src.start();
    this.rollSrc = src; this.rollGain = g; this.counts.roll++;
  },
  rollStop(now) {
    if (!this.rollSrc) return;
    const ctx = AudioX.ctx, src = this.rollSrc, g = this.rollGain;
    this.rollSrc = null; this.rollGain = null;
    if (!ctx) { try { src.stop(); } catch (e) {} return; }
    try {
      const t = ctx.currentTime;
      g.gain.cancelScheduledValues(t);
      g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + (now ? 0.05 : 0.3));
      src.stop(t + (now ? 0.08 : 0.35));
    } catch (e) {}
  },
  pinHit() {
    if (this.hitDone) return; this.hitDone = true;
    this.rollStop();
    if (this.play('hit', 0.9, 0)) this.counts.hit++;
    if (this.play('scatter', 0.75, 0.12)) this.counts.scatter++;
  },
  gutter() { this.counts.gutter++; }, // no clean gutter recording sourced — silent by the all-real rule
  land() { this.counts.land++; },
  cheer(g) { if (this.play('cheer', g || 0.8, 0)) this.counts.cheer++; },
  click() { if (this.play('click', 0.5, 0)) this.counts.click++; },
  ambStart() {
    this.init();
    if (this.ambSrc) return;
    const ctx = AudioX.ensure(); if (!ctx || !this.bufs.ambience) return;
    const src = ctx.createBufferSource(); src.buffer = this.bufs.ambience; src.loop = true;
    const g = ctx.createGain(); g.gain.value = 0.12;
    src.connect(g); g.connect(ctx.destination); src.start();
    this.ambSrc = src; this.counts.amb++;
  },
};
/* v25 fix: warm the recordings up at boot. init() used to fire
   only lazily (first throw / second turn's ambStart), so the
   first throw of a session rolled silent and the alley ambience
   missed the first frame entirely. init() is idempotent; the
   context resumes on the first real gesture (AudioX.ensure). */
RealSfx.init();

/* ================= haptics (v14) =================
   A buzz in the hand when the ball meets the pins — ONE per throw,
   scaled to the hit, and HARD (Joshua's live-test word on the first
   scale: "a lot harder"). The first pin contact opens a short
   gather window (0.25 s of game time); the pins touched inside it
   decide the pattern, and a latch guarantees exactly ONE buzz per
   throw (late pin-on-pin contacts never re-fire it): a crash of 7+ rumbles through a pulse train
   totalling over half a second, a solid 4–6 thumps twice, a firm
   2–3 lands 80 ms, and even a lone graze is a clearly-felt 45–60 ms
   — no tickles. Guarded — no Vibration API (desktop, iOS Safari) means a
   silent no-op, and pinHit() is only ever called out of the rolling
   physics drain, so menus and buttons never buzz. This build has no
   sound/settings toggle, so haptics ride always-on with the sound. */
/* Haptics (v19 rewrite — Joshua, 2026-12-04 22:39 CT): "Instead of
   a whole bunch of rumbles on the pin bust, make one big hard
   rumble — one big long one."
   AMENDED (v25-J, Joshua 2026-12-06): the rumble pattern is ONE
   LONG RUMBLE, THEN TWO TAP RUMBLES — vibrate [450, 120, 90, 120,
   90]: a long pulse, a pause, a tap, a pause, a tap — fired once
   at the moment the rack breaks (a bust, 3+ pins). Grazes and
   lone-pin knocks are not a bust and get nothing; nothing else in
   the game vibrates. The matching audio feel is the real recorded pin
   hit (AudioX 'hit'/'scatter') — never synthesized.
   Platform truth: the Vibration API is Android/Chrome — iOS Safari
   does not implement it, so iPhones feel nothing; that is a
   platform limit, not a bug. */
const Buzz = {
  fired: false, at: 0, pins: 0,
  PATTERN: [450, 120, 90, 120, 90], // v25 (J): long, pause, tap, pause, tap
  reset() { this.fired = false; this.pins = 0; this.at = 0; },
  pinHit(speed) {
    if (phase !== 'rolling' || this.fired) return;
    this.pins++;
    if (!this.at) this.at = gameTime + 0.22; // let the bust gather, then the pattern
  },
  poll() {
    if (this.fired || !this.at || gameTime < this.at) return;
    this.fired = true;
    if (this.pins < 3) return; // not a bust — no rumble
    if (!('vibrate' in navigator)) return;
    try { navigator.vibrate(this.PATTERN); } catch (e) {}
  },
};

/* ================= three setup ================= */
const canvas = $('#gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2.5)); // v25 (B): crisper deck at close range
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x030208);
scene.fog = new THREE.Fog(0x070312, 26, 46);
const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 80);

// COSMIC black-light rig (v8): dim ambient, cool key, UV deck light
const hemi = new THREE.HemisphereLight(0x8fb8ff, 0x0a0618, 0.5);
scene.add(hemi);
const key = new THREE.DirectionalLight(0xcfe0ff, 1.6);
key.position.set(3.5, 7.5, 10);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048); // v26: denser shadow texels over the deck
key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
key.shadow.camera.left = -3; key.shadow.camera.right = 3;
key.shadow.camera.top = 4.2; key.shadow.camera.bottom = -4.2; // v26: frustum tightened on the deck end
key.shadow.camera.near = 1; key.shadow.camera.far = 25;
key.target.position.set(0, 0, 18.6);
scene.add(key); scene.add(key.target);
const fill = new THREE.DirectionalLight(0x9fc4ff, 0.4);
fill.position.set(-4, 5, -2); scene.add(fill);
const deckGlow = new THREE.PointLight(0x7a4dff, 36, 12, 1.8);
deckGlow.position.set(0, 2.6, 18.8); scene.add(deckGlow);
const uvWash = new THREE.PointLight(0x38b6ff, 16, 24, 1.8);
uvWash.position.set(0, 3.1, 8); scene.add(uvWash);

/* ================= textures ================= */
// v7 fix: centred text that never touches its frame — shrink the font
// until the line fits maxW. Device fonts (e.g. Android's) render wider
// than the design font, and edge-to-edge text is what clipped the
// HUSTLE CITY lines at the screen/sign frame edges on a real phone.
function fitText(g, text, cx, y, weight, size, maxW) {
  let s = size;
  g.font = `${weight} ${s}px system-ui, sans-serif`;
  while (s > 10 && g.measureText(text).width > maxW) { s -= 2; g.font = `${weight} ${s}px system-ui, sans-serif`; }
  g.fillText(text, cx, y);
}
function laneTexture(sk, laneIdx) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 4096;
  const g = c.getContext('2d');
  g.scale(2, 2); // v25 (B): supersampled — all lane/deck drawing below stays in 256x2048 units
  const LT = sk.lane;
  // boards: v8 keeps its exact hsl striping; flat skins fill a base
  // colour with alternating per-board shading; the synthwave skin
  // redraws the boards as a glowing perspective grid
  if (LT.mode === 'hsl') {
    for (let i = 0; i < 39; i++) {
      const l = LT.hsl.l + Math.sin(i * 12.9898) * 1.5 + (i % 2) * 1;
      g.fillStyle = `hsl(${LT.hsl.h}, ${LT.hsl.s}%, ${l}%)`;
      g.fillRect(Math.floor(i * 256 / 39), 0, Math.ceil(256 / 39) + 1, 2048);
    }
  } else {
    g.fillStyle = LT.base; g.fillRect(0, 0, 256, 2048);
    for (let i = 0; i < 39; i++) {
      g.fillStyle = i % 2 ? `rgba(255,255,255,${LT.shade})` : `rgba(0,0,0,${LT.shade})`;
      g.globalAlpha = 0.5 + 0.5 * Math.abs(Math.sin(i * 12.9898));
      g.fillRect(Math.floor(i * 256 / 39), 0, Math.ceil(256 / 39) + 1, 2048);
      g.globalAlpha = 1;
    }
    if (LT.speckle) {
      let seed = 31 + (laneIdx || 0) * 7;
      const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      for (let i = 0; i < 900; i++) {
        g.fillStyle = LT.speckle[i % LT.speckle.length];
        g.globalAlpha = 0.5;
        g.beginPath(); g.arc(rnd() * 256, rnd() * 2048, 1 + rnd() * 1.6, 0, 7); g.fill();
      }
      g.globalAlpha = 1;
    }
    if (LT.mode === 'grid') {
      g.strokeStyle = LT.groove; g.lineWidth = 2;
      for (let i = 0; i <= 12; i++) { const x = i * 256 / 12; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 2048); g.stroke(); }
      for (let i = 0; i <= 16; i++) { const y = 2048 * Math.pow(i / 16, 1.7); g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); }
    }
  }
  const grooveCol = LT.perLane ? hxA(LT.perLane[laneIdx || 0], 0.30) : LT.groove;
  if (LT.mode !== 'grid') {
    g.fillStyle = grooveCol;
    for (let i = 0; i <= 39; i++) g.fillRect(Math.floor(i * 256 / 39), 0, 1, 2048);
  }
  if (LT.sheen) {
    const grad = g.createLinearGradient(0, 2048, 0, 700);
    grad.addColorStop(0, LT.sheen[0]);
    grad.addColorStop(0.55, LT.sheen[1]);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad; g.fillRect(0, 700, 256, 1348);
  }
  // z -> canvas y: lane spans z=-1.2..19.75 over the plane; foul line z=0
  const yOf = z => 2048 - ((z + 1.2) / 20.95) * 2048;
  // foul line with a soft under-glow (High Roller adds a white core so
  // the line reads by brightness, not hue — the accessibility fix)
  g.fillStyle = LT.foulGlow; g.fillRect(0, yOf(0) - 5, 256, 10);
  g.fillStyle = LT.foul; g.fillRect(0, yOf(0) - 2, 256, 4);
  if (LT.foulCore) { g.fillStyle = '#ffffff'; g.fillRect(0, yOf(0) - 0.75, 256, 1.5); }
  // range-finder arrows (boards 5,10,15,20,25,30,35 from the left edge of play)
  // v24 (Joshua): BLACK arrows on the regular lanes, WHITE arrows
  // on the cosmic lanes — every lane, both faces, like a real alley
  g.fillStyle = sk.group === 'regular' ? 'rgba(18,14,10,0.88)' : 'rgba(255,255,255,0.92)';
  const arrows = [
    [0.10, 3.4, 4.6], [0.24, 4.1, 5.5], [0.38, 4.8, 6.4], [0.50, 5.4, 7.2],
    [0.62, 4.8, 6.4], [0.76, 4.1, 5.5], [0.90, 3.4, 4.6]];
  for (const [xf, zn, zf] of arrows) {
    const x = xf * 256;
    g.beginPath();
    g.moveTo(x - 5, yOf(zn)); g.lineTo(x + 5, yOf(zn)); g.lineTo(x, yOf(zf));
    g.closePath(); g.fill();
  }
  // dots at ~2.3m and pin-deck spots
  g.fillStyle = LT.dot;
  for (const xf of [0.14, 0.32, 0.50, 0.68, 0.86]) {
    g.beginPath(); g.arc(xf * 256, yOf(2.3), 4, 0, 7); g.fill();
  }
  g.fillStyle = LT.spot;
  const pos = L.rackPositions();
  for (const n in pos) {
    const x = (pos[n][0] / L.LANE.width + 0.5) * 256;
    g.beginPath(); g.arc(x, yOf(pos[n][1]), 5, 0, 7); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16; // v25 (B): the deck stays sharp at the chase cam's glancing angle
  t.flipY = false; // plane v=1 sits at the foul end; yOf() is written for it
  return t;
}

function cosmosTexture(sk) {
  // Back-wall backdrop, painted per skin: cosmic nebula / aurora /
  // moon / banded sun, or the regular rooms (solid, checker, panels,
  // sky, skyline, awning, halftone) — all inside the one backdrop canvas.
  const c = document.createElement('canvas'); c.width = 3072; c.height = 1536;
  const g = c.getContext('2d');
  g.scale(3, 3); // v28: 3x supersample (was 2x) — drawing stays in 1024x512 units; the end wall is the sellable surface
  const CO = sk.cosmos;
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, CO.grad[0]); grad.addColorStop(0.6, CO.grad[1]); grad.addColorStop(1, CO.grad[2]);
  g.fillStyle = grad; g.fillRect(0, 0, 1024, 512);
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const stars = n => {
    for (let i = 0; i < n; i++) {
      const x = rnd() * 1024, y = rnd() * 512, r = rnd() * 1.6 + 0.4;
      g.fillStyle = rnd() > 0.8 ? 'rgba(160,220,255,0.9)' : `rgba(255,255,255,${0.35 + rnd() * 0.6})`;
      g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
  };
  if (CO.mode === 'nebula') {
    const neb = (x, y, r, col) => {
      const rg = g.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, col); rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2);
    };
    for (const [x, y, r, col] of CO.blobs) neb(x, y, r, col);
    stars(CO.stars);
  } else if (CO.mode === 'aurora') {
    for (let k = 0; k < 4; k++) {
      const x0 = 120 + k * 240, col = CO.aurora[k % CO.aurora.length];
      const lg = g.createLinearGradient(0, 0, 0, 360);
      lg.addColorStop(0, hxA(col, 0.22)); lg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = lg;
      g.beginPath();
      g.moveTo(x0, 380);
      for (let y = 380; y >= 0; y -= 38) g.lineTo(x0 + Math.sin(y * 0.02 + k * 1.7) * 34, y);
      for (let y = 0; y <= 380; y += 38) g.lineTo(x0 + 92 + Math.sin(y * 0.02 + k * 1.7) * 34, y);
      g.closePath(); g.fill();
    }
    stars(CO.stars);
  } else if (CO.mode === 'moon') {
    const rg = g.createRadialGradient(830, 108, 0, 830, 108, 150);
    rg.addColorStop(0, 'rgba(232,244,255,0.30)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg; g.fillRect(680, 0, 300, 260);
    g.fillStyle = '#e8f4ff';
    g.beginPath(); g.arc(830, 108, 44, 0, 7); g.fill();
    stars(CO.stars);
  } else if (CO.mode === 'sunset') {
    stars(CO.stars);
    // banded sun — coral/pink/violet bands only, zero amber/gold
    g.save();
    g.beginPath(); g.arc(512, 318, 118, 0, 7); g.clip();
    let y = 200, i = 0;
    while (y < 436) {
      const h = Math.max(8, 26 - i * 2);
      g.fillStyle = CO.sunBands[i % CO.sunBands.length];
      g.fillRect(394, y, 236, h);
      y += h + 4 + i * 2.2; i++;
    }
    g.restore();
  } else if (CO.mode === 'checker') {
    const [c1, c2] = CO.checker;
    for (let yy = 0; yy < 8; yy++) for (let xx = 0; xx < 16; xx++) {
      g.fillStyle = (xx + yy) % 2 ? c2 : c1;
      g.fillRect(xx * 64, yy * 64, 64, 64);
    }
  } else if (CO.mode === 'panels') {
    g.strokeStyle = CO.panelLine; g.lineWidth = 3;
    for (let x = 0; x <= 1024; x += 128) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 512); g.stroke(); }
    g.beginPath(); g.moveTo(0, 256); g.lineTo(1024, 256); g.stroke();
  } else if (CO.mode === 'sky') {
    for (let i = 0; i < 14; i++) {
      const x = rnd() * 1024, y = 30 + rnd() * 190;
      for (let k = 0; k < 3; k++) {
        const rg = g.createRadialGradient(x + k * 36 - 36, y, 0, x + k * 36 - 36, y, 44);
        rg.addColorStop(0, 'rgba(255,255,255,0.55)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = rg;
        g.beginPath(); g.ellipse(x + k * 36 - 36, y, 52, 20, 0, 0, 7); g.fill();
      }
    }
  } else if (CO.mode === 'skyline') {
    const layer = (hMin, hMax, col) => {
      g.fillStyle = col;
      let x = 0;
      while (x < 1024) { const w = 40 + rnd() * 70, h = hMin + rnd() * (hMax - hMin); g.fillRect(x, 512 - h, w, h); x += w + 4; }
    };
    layer(120, 210, 'rgba(91,132,180,0.85)');
    layer(60, 150, '#31517a');
    g.fillStyle = 'rgba(255,255,255,0.5)';
    for (let i = 0; i < 260; i++) g.fillRect(rnd() * 1024, 330 + rnd() * 170, 3, 4);
  } else if (CO.mode === 'awning') {
    const [a1, a2] = CO.awning;
    for (let x = 0, i = 0; x < 1024; x += 42, i++) { g.fillStyle = i % 2 ? a2 : a1; g.fillRect(x, 0, 42, 140); }
    g.fillStyle = '#2be8b0'; g.fillRect(0, 140, 1024, 8);
  } else if (CO.mode === 'halftone') {
    g.fillStyle = CO.halftonePanel; g.fillRect(700, 120, 324, 272);
    g.fillStyle = 'rgba(20,22,26,0.8)';
    for (let yy = 190; yy < 512; yy += 26) for (let xx = 13; xx < 680; xx += 26) {
      g.beginPath(); g.arc(xx, yy, 3, 0, 7); g.fill();
    }
  } else { // solid
    if (CO.wallStars) {
      g.fillStyle = 'rgba(255,255,255,0.9)';
      for (let i = 0; i < 44; i++) {
        const x = rnd() * 1024, y = 24 + rnd() * 300, r = 3 + rnd() * 3.5;
        g.beginPath();
        g.moveTo(x, y - r); g.lineTo(x + r * 0.32, y - r * 0.32); g.lineTo(x + r, y); g.lineTo(x + r * 0.32, y + r * 0.32);
        g.lineTo(x, y + r); g.lineTo(x - r * 0.32, y + r * 0.32); g.lineTo(x - r, y); g.lineTo(x - r * 0.32, y - r * 0.32);
        g.closePath(); g.fill();
      }
    }
    if (CO.band) {
      g.fillStyle = CO.band[1]; g.fillRect(0, 428, 1024, 84);
      g.fillStyle = CO.band[0]; g.fillRect(0, 428, 1024, 32);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* ================= side-wall UV murals (v24) =================
   Joshua's pick #3 of the five wall-lighting options (2026-12-05):
   the side walls of the cosmic rooms become wall-to-wall blacklight
   murals — glowing ringed planets, nebulae, constellations and
   starfields in UV violet / blue / pink / orange on a near-black
   base, glowing through the material's own emissive like a real
   blacklight room. Two different murals: the LEFT wall carries the
   great violet ringed planet over an asteroid field; the RIGHT wall
   carries the pink spiral nebula, the orange ringed planet and the
   green constellations. Painted once on 2400x500 canvases (the wall
   planes' own 24x5 aspect) and shared by every cosmic skin; the
   regular lights-up rooms keep their plain walls. */
const sideMuralTex = [null, null];
function sideMuralTexture(side) {
  const idx = side < 0 ? 0 : 1;
  if (sideMuralTex[idx]) return sideMuralTex[idx];
  const W = 2400, H = 500;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  let seed = side < 0 ? 1234567 : 7654321;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const base = g.createLinearGradient(0, 0, 0, H);
  base.addColorStop(0, '#05030f'); base.addColorStop(0.55, '#0a0620'); base.addColorStop(1, '#030208');
  g.fillStyle = base; g.fillRect(0, 0, W, H);
  const neb = (x, y, r, col) => {
    const rg = g.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, col); rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2);
  };
  const clouds = (cx, cy, sx, sy, cols, n, rMin, rMax) => {
    for (let i = 0; i < n; i++)
      neb(cx + (rnd() - 0.5) * sx, cy + (rnd() - 0.5) * sy, rMin + rnd() * (rMax - rMin), cols[i % cols.length]);
  };
  const sparkle = (x, y, r, col) => {
    g.strokeStyle = col; g.lineWidth = 2; g.globalAlpha = 0.9;
    g.beginPath();
    g.moveTo(x - r, y); g.lineTo(x + r, y); g.moveTo(x, y - r); g.lineTo(x, y + r);
    g.stroke(); g.globalAlpha = 1;
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x, y, 2.2, 0, 7); g.fill();
  };
  const starfield = n => {
    for (let i = 0; i < n; i++) {
      const x = rnd() * W, y = rnd() * H, r = rnd() * 1.7 + 0.4, p = rnd();
      g.fillStyle = p > 0.9 ? 'rgba(255,170,230,0.9)' : p > 0.78 ? 'rgba(160,220,255,0.9)' : `rgba(255,255,255,${0.3 + rnd() * 0.65})`;
      g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
    for (let i = 0; i < 26; i++) sparkle(rnd() * W, rnd() * H, 5 + rnd() * 7, 'rgba(190,230,255,0.9)');
  };
  const planet = (cx, cy, r, c1, c2) => {
    const rg = g.createRadialGradient(cx - r * 0.4, cy - r * 0.42, r * 0.1, cx, cy, r * 1.05);
    rg.addColorStop(0, c1); rg.addColorStop(1, c2);
    g.fillStyle = rg; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
  };
  const ringedPlanet = (cx, cy, r, bands, ringA, ringB, tilt) => {
    neb(cx, cy, r * 2.7, 'rgba(110,60,255,0.10)');
    g.save(); g.translate(cx, cy); g.rotate(tilt);
    const ring = front => {
      const grd = g.createLinearGradient(-r * 2.1, 0, r * 2.1, 0);
      grd.addColorStop(0, ringA); grd.addColorStop(0.5, ringB); grd.addColorStop(1, ringA);
      g.strokeStyle = grd; g.lineWidth = r * 0.30;
      g.beginPath(); g.ellipse(0, 0, r * 1.95, r * 0.56, 0, front ? 0.15 : Math.PI + 0.15, front ? Math.PI - 0.15 : Math.PI * 2 - 0.15); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 2.5;
      g.beginPath(); g.ellipse(0, 0, r * 2.12, r * 0.61, 0, front ? 0.15 : Math.PI + 0.15, front ? Math.PI - 0.15 : Math.PI * 2 - 0.15); g.stroke();
    };
    ring(false);
    g.save();
    g.beginPath(); g.arc(0, 0, r, 0, 7); g.clip();
    let by = -r;
    for (let i = 0; by < r; i++) {
      const bh = r * (0.16 + (i % 3) * 0.05);
      g.fillStyle = bands[i % bands.length];
      g.fillRect(-r, by, r * 2, bh + 1);
      by += bh;
    }
    const shade = g.createRadialGradient(-r * 0.38, -r * 0.42, r * 0.1, 0, 0, r * 1.25);
    shade.addColorStop(0, 'rgba(255,255,255,0.30)'); shade.addColorStop(0.45, 'rgba(0,0,0,0)'); shade.addColorStop(1, 'rgba(2,0,12,0.62)');
    g.fillStyle = shade; g.fillRect(-r, -r, r * 2, r * 2);
    g.restore();
    g.strokeStyle = 'rgba(190,220,255,0.25)'; g.lineWidth = 2;
    g.beginPath(); g.arc(0, 0, r - 1, 0, 7); g.stroke();
    ring(true);
    g.restore();
  };
  const galaxy = (cx, cy, R, cols) => {
    neb(cx, cy, R * 1.2, 'rgba(255,43,214,0.12)');
    for (let i = 0; i < 950; i++) {
      const t = Math.pow(rnd(), 0.6);
      const ang = t * 4.6 + (i % 2) * Math.PI;
      const rr = t * R * (0.92 + rnd() * 0.16);
      const x = cx + Math.cos(ang) * rr + (rnd() - 0.5) * R * 0.10;
      const y = cy + Math.sin(ang) * rr * 0.62 + (rnd() - 0.5) * R * 0.08;
      g.fillStyle = cols[i % cols.length];
      g.globalAlpha = 0.25 + rnd() * 0.6;
      g.beginPath(); g.arc(x, y, (1 - t) * 2.6 + rnd() * 1.4, 0, 7); g.fill();
    }
    g.globalAlpha = 1;
    const core = g.createRadialGradient(cx, cy, 0, cx, cy, R * 0.30);
    core.addColorStop(0, 'rgba(255,240,250,0.95)'); core.addColorStop(0.35, 'rgba(255,120,220,0.50)'); core.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = core; g.fillRect(cx - R * 0.3, cy - R * 0.3, R * 0.6, R * 0.6);
  };
  const constellation = (x0, y0, w, h, col) => {
    const pts = [];
    let x = x0, y = y0 + rnd() * h * 0.5;
    const n = 6 + Math.floor(rnd() * 3);
    for (let i = 0; i < n; i++) { pts.push([x, y]); x += (w / (n - 1)) * (0.7 + rnd() * 0.6); y = y0 + rnd() * h; }
    g.strokeStyle = col; g.lineWidth = 2;
    g.beginPath();
    pts.forEach(([px, py], i) => i ? g.lineTo(px, py) : g.moveTo(px, py));
    g.stroke();
    for (const [px, py] of pts) sparkle(px, py, 7 + rnd() * 6, '#dff6ff');
  };
  const rock = (x, y, r) => {
    g.beginPath();
    const n = 8;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2, rr = r * (0.7 + rnd() * 0.5);
      const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr * 0.8;
      i ? g.lineTo(px, py) : g.moveTo(px, py);
    }
    g.closePath();
    g.fillStyle = '#0b0916'; g.fill();
    g.strokeStyle = 'rgba(56,182,255,0.35)'; g.lineWidth = 2; g.stroke();
  };
  if (side < 0) {
    // LEFT WALL — the great violet ringed planet over an asteroid field
    clouds(650, 220, 900, 330, ['rgba(124,58,255,0.10)', 'rgba(56,120,255,0.09)', 'rgba(56,182,255,0.07)', 'rgba(90,40,220,0.10)'], 46, 90, 260);
    clouds(1950, 240, 800, 340, ['rgba(255,43,214,0.07)', 'rgba(124,58,255,0.09)', 'rgba(255,90,180,0.05)'], 30, 80, 220);
    clouds(300, 420, 500, 130, ['rgba(30,60,200,0.10)', 'rgba(20,20,80,0.12)'], 16, 60, 150);
    ringedPlanet(690, 205, 118, ['#7a3aff', '#4d7dff', '#38b6ff', '#8a5cff', '#2b9fff', '#6a3df0'], 'rgba(124,58,255,0.85)', 'rgba(56,220,255,0.95)', -0.30);
    planet(1480, 110, 34, '#bfefff', '#1c6fd9');
    planet(1870, 310, 48, '#ffd7f4', '#8a2bff');
    planet(2180, 130, 24, '#d8ffe8', '#0fb5a6');
    planet(1130, 95, 17, '#ffffff', '#7a86a8');
    for (let i = 0; i < 12; i++) rock(120 + rnd() * 520, 385 + rnd() * 80, 14 + rnd() * 26);
    constellation(1250, 46, 460, 120, 'rgba(61,255,156,0.55)');
    starfield(850);
  } else {
    // RIGHT WALL — pink spiral nebula, orange ringed planet, constellations
    clouds(820, 235, 1000, 360, ['rgba(255,43,214,0.09)', 'rgba(255,90,180,0.08)', 'rgba(160,40,220,0.09)', 'rgba(255,60,120,0.06)'], 44, 90, 260);
    clouds(150, 200, 320, 300, ['rgba(56,182,255,0.07)', 'rgba(41,243,226,0.06)'], 18, 70, 180);
    galaxy(820, 232, 290, ['rgba(255,170,225,0.9)', 'rgba(255,90,200,0.85)', 'rgba(200,120,255,0.85)', 'rgba(255,255,255,0.9)']);
    ringedPlanet(1760, 185, 86, ['#ff9a3c', '#ff6a00', '#ffc46b', '#ff7ad9', '#ff8a3c'], 'rgba(255,122,40,0.9)', 'rgba(255,210,120,0.95)', -0.26);
    planet(300, 105, 22, '#f4ffd8', '#7ab648');
    planet(1240, 385, 30, '#e3d4ff', '#5a2bd6');
    planet(2160, 330, 36, '#c8fff4', '#0e7a8a');
    planet(2060, 84, 15, '#ffe9c9', '#c96a1e');
    constellation(1080, 40, 520, 130, 'rgba(61,255,156,0.55)');
    constellation(1880, 250, 430, 150, 'rgba(80,220,255,0.5)');
    starfield(850);
  }
  // ground the mural at floor level
  const foot = g.createLinearGradient(0, H - 95, 0, H);
  foot.addColorStop(0, 'rgba(2,1,6,0)'); foot.addColorStop(1, 'rgba(2,1,6,0.55)');
  g.fillStyle = foot; g.fillRect(0, H - 95, W, 95);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16;
  sideMuralTex[idx] = t;
  return t;
}

/* v24: dress the two side walls for a skin. */
/* v24 FINAL (Joshua, DESIGN-FINAL.md, 21:45 CT): "the only
   things that change is the lanes." ONE alley for both modes —
   the room (walls, ceiling, monitor, back wall, jumbotron, rack)
   is IDENTICAL always, built from the regular reference room;
   switching modes changes ONLY the lane package.
   v28 (Joshua, 2026-12-07 17:24 CT) RESTORES that rule over the
   v25/v26 drift (cosmic walls became UV murals on both sides;
   the jumbotron went regular-only, then its ad rotation was
   retired outright, leaving a quiet strips wall): EVERY lane —
   cosmic and regular alike — wears the SAME picked walls: LEFT
   the sparse neon-emblem wall, RIGHT the jumbotron running the
   real thumbnail commercials (WallAds), warm running-light trim
   framing every ad.
   PLAYER-VIEW SIDES (proven from the approved reference picture
   + the v25 monitor note): the camera faces +z, so world -x is
   the player's RIGHT and world +x the player's LEFT.
   v29 (Joshua, 2026-12-08 12:44 CT — Amendment X, DESIGN-FINAL):
   THE SIDE WALLS SWAP. On the live v28 game the jumbotron sat
   behind the top-right scoreboard/monitor and clashed with it,
   so the pair trades walls, contents and behaviour unchanged:
   sideWallMats[0] stands at x=-3.4 (player's RIGHT -> the sparse
   neon emblems, the quiet wall behind the monitor);
   sideWallMats[1] stands at x=+3.4 (player's LEFT -> the
   jumbotron, WallAds rotation + warm trim, both modes). */
const ROOM = () => SKINS['pro-tour'];
function paintSideWalls(sk) {
  if (!sideWallMats.length) return;
  const room = ROOM();
  WallAds.ensure();
  sideWallMats.forEach((m, i) => {
    let map = null, glow = null;
    if (i === 1) { map = WallAds.current(); glow = map; } // v29: player's LEFT wall: the jumbotron, both modes
    else { const r = regularWallTextures(room, -1); map = r.map; glow = r.glow; } // v29: player's RIGHT wall: the neon emblems (side -1 = that wall's UV direction)
    if (m.map !== map) { m.map = map; m.emissiveMap = glow; }
    m.emissive.set('#ffffff');
    m.emissiveIntensity = 0.85;
    m.color.set('#ffffff');
    m.needsUpdate = true;
  });
}

/* v24 REGULAR FACE (Joshua's FINAL approved spec, 2026-12-05),
   v29 placement (Amendment X wall swap): plain warm walls — NO
   panels. The player's RIGHT wall (x=-3.4): sparse neon emblems —
   a big neon dollar sign, an HC monogram, and "J Dawgs" in
   cursive electric-blue neon (no chrome J — that version was
   cut). The player's LEFT wall is the JUMBOTRON (WallAds dresses
   it; the old quiet running-light-strips face is retired — the
   trim now frames every ad inside the ad art itself).
   Painted from the one reference room and cached; the glow
   canvas carries only what emits light. */
const REG_PIECES_L = [
  { kind: 'dollar', z: 1.5, y: 3.6, color: '#ffb52e' },
  { kind: 'script', z: 3.2, y: 1.15, color: '#3b8bff' },
  { kind: 'hc', z: 9.5, y: 3.1, color: '#39e75f' },
];
function neonText(g, txt, x, y, font, color, core) {
  g.save();
  g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.shadowColor = color; g.strokeStyle = color;
  g.globalAlpha = 0.8; g.shadowBlur = 30; g.lineWidth = 10;
  g.strokeText(txt, x, y); g.strokeText(txt, x, y);
  g.globalAlpha = 0.95; g.shadowBlur = 14; g.lineWidth = 5;
  g.strokeText(txt, x, y);
  g.shadowBlur = 7; g.lineWidth = 2.2; g.strokeStyle = core;
  g.strokeText(txt, x, y);
  g.restore();
}
const regWallTex = new Map();
function regularWallTextures(sk, side) {
  const key = sk.id + '|' + side;
  if (regWallTex.has(key)) return regWallTex.get(key);
  const W = 2400, H = 500;
  const base = mixHex(sk.wall, '#9a7f5e', 0.62);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, mixHex(base, '#ffffff', 0.10));
  bg.addColorStop(0.75, base);
  bg.addColorStop(1, mixHex(base, '#000000', 0.22));
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = `rgba(${Math.random() > 0.5 ? '255,246,230' : '20,14,8'},${(Math.random() * 0.05).toFixed(3)})`;
    g.fillRect(Math.random() * W, Math.random() * H, 2.2, 2.2);
  }
  const gc = document.createElement('canvas'); gc.width = W; gc.height = H;
  const gg = gc.getContext('2d');
  gg.fillStyle = '#000'; gg.fillRect(0, 0, W, H);
  // The sparse neon emblems. The canvas x of each piece follows
  // the dressing wall's own UV direction so the emblems sit at
  // their true z down the lane: the player's RIGHT wall (side -1,
  // x=-3.4 — the wall this texture dresses since the v29 swap)
  // reads u=(21-z)/24; the opposite wall would read u=(z+3)/24.
  for (const p of REG_PIECES_L) {
    const x = (side < 0 ? (21 - p.z) / 24 : (p.z + 3) / 24) * W;
    const y = (5 - p.y) / 5 * H;
    const font = p.kind === 'dollar' ? '900 190px Georgia, "Times New Roman", serif'
      : p.kind === 'hc' ? '900 118px Georgia, "Times New Roman", serif'
      : 'italic 700 84px "Segoe Script", "Brush Script MT", "Comic Sans MS", cursive';
    const txt = p.kind === 'dollar' ? '$' : p.kind === 'hc' ? 'HC' : 'J Dawgs';
    const core = mixHex(p.color, '#ffffff', 0.72);
    neonText(g, txt, x, y, font, p.color, core);
    neonText(gg, txt, x, y, font, p.color, core);
  }
  const map = new THREE.CanvasTexture(c);
  map.anisotropy = 16; // v26: the side walls are read at a glancing angle the whole game
  const glow = new THREE.CanvasTexture(gc);
  glow.anisotropy = 16;
  map.colorSpace = THREE.SRGBColorSpace; glow.colorSpace = THREE.SRGBColorSpace;
  const out = { map, glow };
  regWallTex.set(key, out);
  return out;
}

/* v24 HANGING SCORE MONITOR (Joshua's final spec): the DOM score
   strip is gone from the game screen — the live grid hangs INSIDE
   the alley on a scorer suspended over the lanes, drawn on a
   canvas from the same state refreshScore() uses (rollMarks +
   soFarOf + the same name logic), repainted on every refresh. */
let hangCanvas = null, hangCtx = null, hangScoreTex = null, hangScreenMat = null, fluorGrp = null;
let hangGrp = null, hangScreenMesh = null; // v25: refs for the size proof hook
function scoreNames() {
  if (mode === 'local2') return [[p1Name, 'PLAYER 1'], [p2Name, 'PLAYER 2']];
  return [
    [save.p1Char ? p1Name : 'YOU', L.leagueTier(save.trophies).toUpperCase()],
    [(mode === 'practice' || mode === 'solo') ? '—' : L.RIVALS[rivalIdx].name.toUpperCase(),
     mode === 'practice' ? 'PRACTICE' : mode === 'solo' ? 'SOLO' : L.RIVALS[rivalIdx].title.toUpperCase()],
  ];
}
/* v24 (Joshua, addendum 7): match length follows the face —
   the classic REGULAR alley plays five frames (its 5th plays
   like the 10th); the COSMIC alleys bowl the full ten. */
function matchFrames() { return curSkin.group === 'regular' ? 5 : 10; }

function drawHangScore() {
  if (!hangCtx) return;
  const g = hangCtx, W = 1180, H = 510;
  const mon = curSkin.monitor;
  // v24 (addendum 8): the REGULAR monitor is a plain black screen
  // with WHITE grid lines and WHITE writing — no colour at all.
  // The cosmic monitor keeps its neon finish (Joshua's word on
  // that is still to come — hold it as-is).
  const bw = true; // DESIGN-FINAL: the one monitor is black/white in BOTH modes
  const ink = bw ? '#ffffff' : mon.foot;
  const head = bw ? '#ffffff' : mon.header;
  const num = bw ? '#ffffff' : '#ffd94a';
  const grid = bw ? '#ffffff' : mon.grid;
  g.fillStyle = bw ? '#000000' : mixHex(mon.bg, '#05080e', 0.82); g.fillRect(0, 0, W, H);
  // v24: the full ten frames, stacked five on five — frames 1-5 on
  // the top band, 6-10 under it, the two players' blocks TIGHT
  // together (no gap band; Joshua) so every box is as big as the
  // monitor allows.
  const nF = sides && sides.you ? (sides.you.frames || matchFrames()) : matchFrames();
  const cols = Math.min(5, nF), bands = Math.ceil(nF / cols);
  const nameW = 178, totalW = 104, fx = nameW, fw = (W - nameW - totalW) / cols;
  const gridT = 8, gridB = H - 8;
  // two names only, ever (Joshua): a real opponent (career /
  // local 2P) gets the second block; practice and solo show the
  // one player's block full-height — no PRACTICE row
  const rows = (mode === 'career' || mode === 'local2') ? ['you', 'ai'] : ['you'];
  const blockH = (gridB - gridT) / rows.length, bandH = blockH / bands;
  const names = scoreNames();
  rows.forEach((who, ri) => {
    const side = sides ? sides[who] : null;
    const y0 = gridT + ri * blockH;
    const sc = side ? soFarOf(side) : null;
    let total = '';
    if (sc) for (const fr of sc.frames) if (fr.cum !== null && fr.cum !== undefined) total = fr.cum;
    g.fillStyle = ink; g.textAlign = 'left'; g.textBaseline = 'middle';
    // v25 (Q, Joshua 2026-12-06): a cleaner, nicer scoreboard face —
    // a proper font stack, tabular numbers so scores line up and read
    // at a glance, slightly larger key figures
    const FONT = '"Avenir Next","Segoe UI",system-ui,-apple-system,sans-serif';
    try { g.fontVariantNumeric = 'tabular-nums'; } catch (e) {}
    g.font = `900 32px ${FONT}`;
    g.fillText(names[ri][0], 22, y0 + blockH / 2 - 20);
    g.font = `800 19px ${FONT}`; g.globalAlpha = 0.75;
    g.fillText(names[ri][1], 22, y0 + blockH / 2 + 16); g.globalAlpha = 1;
    g.textAlign = 'center';
    g.fillStyle = head; g.font = `800 15px ${FONT}`;
    g.fillText('TOTAL', W - totalW / 2, y0 + 26);
    g.fillStyle = num; g.font = `900 56px ${FONT}`;
    g.fillText(String(total), W - totalW / 2, y0 + blockH / 2 + 18);
    for (let f = 0; f < nF; f++) {
      const band = Math.floor(f / cols), col = f % cols;
      const cx = fx + fw * col, cy = y0 + band * bandH;
      const cur = !!side && !side.done && side.frame === f && turn === who && phase !== 'over';
      if (cur) { g.fillStyle = 'rgba(255,255,255,0.10)'; g.fillRect(cx + 2, cy + 2, fw - 4, bandH - 4); }
      g.textAlign = 'left'; g.fillStyle = head; g.font = `800 16px ${FONT}`;
      g.fillText('FRAME ' + (f + 1), cx + 10, cy + 15);
      g.textAlign = 'center';
      g.fillStyle = '#ffffff'; g.font = `800 28px ${FONT}`;
      g.fillText(side ? rollMarks(null, f, side) : '', cx + fw / 2, cy + bandH / 2 + 2);
      g.fillStyle = num; g.font = `900 46px ${FONT}`;
      const cum = sc && sc.frames[f] && sc.frames[f].cum !== null ? sc.frames[f].cum : '';
      g.fillText(String(cum), cx + fw / 2, cy + bandH - 32);
    }
  });
  g.strokeStyle = grid; g.lineWidth = 2;
  g.strokeRect(6, gridT, W - 12, gridB - gridT);
  for (let c = 0; c <= cols; c++) { const x = fx + fw * c; g.beginPath(); g.moveTo(x, gridT); g.lineTo(x, gridB); g.stroke(); }
  g.beginPath(); g.moveTo(nameW, gridT); g.lineTo(nameW, gridB); g.stroke();
  g.beginPath(); g.moveTo(W - totalW, gridT); g.lineTo(W - totalW, gridB); g.stroke();
  if (rows.length === 2) { g.beginPath(); g.moveTo(6, gridT + blockH); g.lineTo(W - 6, gridT + blockH); g.stroke(); }
  for (let ri = 0; ri < rows.length; ri++) for (let b = 1; b < bands; b++) {
    const y = gridT + ri * blockH + b * bandH;
    g.beginPath(); g.moveTo(nameW, y); g.lineTo(W - totalW, y); g.stroke();
  }
  hangScoreTex.needsUpdate = true;
}
function buildHangMonitor() {
  hangCanvas = document.createElement('canvas'); hangCanvas.width = 3540; hangCanvas.height = 1530;
  hangCtx = hangCanvas.getContext('2d');
  hangCtx.scale(3, 3); // v25 (Q): supersampled x3 — drawHangScore keeps drawing in 1180x510 units, three times as crisp
  hangScoreTex = new THREE.CanvasTexture(hangCanvas);
  hangScoreTex.colorSpace = THREE.SRGBColorSpace;
  hangScoreTex.anisotropy = 16; // v25 (Q): the monitor hangs at an angle — full anisotropy keeps the score grid crisp edge to edge, no blurry upscale
  hangScreenMat = new THREE.MeshBasicMaterial({ map: hangScoreTex });
  const grp = new THREE.Group();
  // v25 MONITOR — LOCKED TO JOSHUA'S MOCKUP (2026-12-06 06:55 CT):
  // the ORIGINAL v24 monitor (same unit, same black/white grid
  // canvas 1180x510, undistorted), no second monitor, no CRT —
  // moved off to the RIGHT of the picture and sized to the mockup's
  // final step (~52% of the frame width, upper right, lane centre
  // open, jumbotron wall visible). NOTE the sign: the player
  // camera faces +z, so picture-right is world -x — the group sits
  // at x -1.22 and renders on the right of the screen (verified in
  // the v25 proof shots, not assumed).
  const frame = new THREE.Mesh(new THREE.BoxGeometry(3.39, 1.55, 0.10), // v25 (C): a little bigger per Joshua's latest word
    new THREE.MeshStandardMaterial({ color: 0x0a0d12, roughness: 0.4, metalness: 0.3 }));
  grp.add(frame);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(3.16, 1.37), hangScreenMat);
  screen.rotation.y = Math.PI;
  screen.position.z = -0.055;
  grp.add(screen);
  hangGrp = grp; hangScreenMesh = screen;
  const rodMat = new THREE.MeshBasicMaterial({ color: 0x11151c });
  for (const rx of [-1.10, 1.10]) {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.3, 6), rodMat);
    rod.position.set(rx, 1.3, 0);
    grp.add(rod);
  }
  grp.position.set(-1.16, 3.9, 6.5); // LOCKED (Joshua 2026-12-06 10:56 CT): this exact size + top-right placement approved from the 10:27 frame — do not resize or move again
  grp.rotation.x = 0.22;
  scene.add(grp);
  drawHangScore();
}
/* v24: fluorescent shop-light housings for the regular face — the
   glowing tubes are the ceiling strips (already white in the
   regular skins); these are the metal fixtures they sit in. */
function buildFluor() {
  fluorGrp = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xd4dbe2, roughness: 0.35, metalness: 0.55, emissive: 0xffffff, emissiveIntensity: 0.12 });
  for (const z of [2, 8, 14, 19]) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.07, 0.55), mat);
    box.position.set(0, 3.47, z);
    fluorGrp.add(box);
  }
  fluorGrp.visible = curSkin.group === 'regular';
  scene.add(fluorGrp);
}

/* v24 STAGE SCREEN: where the celebration clips play now. The
   <video> elements park offscreen in the DOM (still decoding); a
   small canvas relays the playing clip onto the target surface —
   REGULAR face: the right wall becomes the jumbotron; COSMIC
   face: the hanging score monitor takes the clip and hands the
   grid back when it ends. tick() pumps the relay while a clip is
   up; Celeb's own v23 timing decides when it ends. */
let celebCanvas = null, celebCtx = null, celebCanvasTex = null, celebVideoEl = null, screenBusy = null;
function drawCover(g, v, W, H) {
  const iw = v.videoWidth || 16, ih = v.videoHeight || 9;
  const sa = iw / ih, ta = W / H;
  let sw, sh, sx, sy;
  if (sa > ta) { sh = ih; sw = ih * ta; sx = (iw - sw) / 2; sy = 0; }
  else { sw = iw; sh = iw / ta; sx = 0; sy = (ih - sh) / 2; }
  g.drawImage(v, sx, sy, sw, sh, 0, 0, W, H);
}
/* v27: the celebration caption, painted into the monitor frame
   itself — a soft dark band along the frame's bottom edge with
   the word and the thrower's name inside it, so the whole
   celebration (clip + caption) lives inside the monitor. */
function paintCelebCaption(g, W, H) {
  const big = Celeb.capBig, who = Celeb.capWho;
  if (!big) return;
  const bandH = who ? H * 0.30 : H * 0.22;
  const grad = g.createLinearGradient(0, H - bandH, 0, H);
  grad.addColorStop(0, 'rgba(2,4,10,0)');
  grad.addColorStop(0.45, 'rgba(2,4,10,0.78)');
  grad.addColorStop(1, 'rgba(2,4,10,0.92)');
  g.fillStyle = grad;
  g.fillRect(0, H - bandH, W, bandH);
  g.textAlign = 'center';
  g.fillStyle = '#ffffff';
  g.shadowColor = '#35c5ff'; g.shadowBlur = 18;
  g.font = `900 ${Math.round(H * 0.16)}px system-ui, sans-serif`;
  g.fillText(big, W / 2, H - bandH + (who ? H * 0.145 : H * 0.15));
  if (who) {
    g.shadowBlur = 0;
    g.fillStyle = '#cfe9ff';
    g.font = `800 ${Math.round(H * 0.062)}px system-ui, sans-serif`;
    g.fillText(who, W / 2, H - H * 0.055);
  }
  g.shadowBlur = 0;
}
/* v24 REALISM (Joshua's standard — no default/flat materials):
   polished gloss on the lanes, pins and balls, lit by the room
   itself. A cube camera photographs the alley once per skin and
   its render becomes the environment map the glossy surfaces
   reflect — fluorescent streaks in the regular rooms, mural and
   neon glow in the cosmic ones. Pins already cast soft shadows
   (PCFSoft, key light); the gloss pass drops their emissive wash
   so real shading and highlights carry them. */
let envCam = null, envRT = null;
function captureEnv() {
  if (!renderer || !scene || !ballMesh) return;
  if (!envCam) {
    envRT = new THREE.WebGLCubeRenderTarget(512, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); // v26 (Joshua 19:03 CT): 512 cube — reflections in the pins' gloss resolve into real shapes
    envCam = new THREE.CubeCamera(0.1, 60, envRT);
    envCam.position.set(0, 1.0, 13.0); // v26: photographed from mid-lane, nearer the deck, so the pins mirror the bright end of the alley
    scene.add(envCam);
  }
  const wasBall = ballMesh.visible;
  ballMesh.visible = false; // the player's own ball stays out of the reflections
  envCam.update(renderer, scene);
  ballMesh.visible = wasBall;
  const targets = [];
  for (const k in laneRefs) if (laneRefs[k] && laneRefs[k].surf) targets.push([laneRefs[k].surf, 0.13, 1.15]);
  if (approachMat) targets.push([approachMat, 0.35, 0.5]);
  for (const m of pinMats) targets.push([m, 0.12, 1.0]); // v24 addendum 13: crisper pin shine
  targets.push([ballMesh.material, null, 1.0]); // the ball keeps its own per-skin roughness
  for (const [m, rough, inten] of targets) {
    if (rough !== null) m.roughness = rough;
    m.envMap = envRT.texture;
    m.envMapIntensity = inten;
    if ('clearcoat' in m) { m.clearcoat = 0.65; m.clearcoatRoughness = 0.28; }
    m.needsUpdate = true;
  }
  // v25: the pins override the shared pass — full polished lacquer
  // (roughness 0.08, clearcoat 1.0 @ 0.08, hotter env) so the deck
  // close-up reads as real glossy pins, not matte plastic
  for (const m of pinMats) { m.roughness = 0.05; m.clearcoat = 1.0; m.clearcoatRoughness = 0.04; m.envMapIntensity = 1.6; m.needsUpdate = true; } // v26: glassier — mirror-smooth lacquer, hotter env
}

/* v24 JUMBOTRON ADS (Joshua): while no celebration is running,
   the right wall rotates SILENT house ads — the real game
   thumbnail commercials; no audio element exists in this system,
   and game audio is never touched. The running-light strips live
   on as the trim framing every ad, top and bottom. v28: the
   rotation runs in the ONE room — both modes, every lane (the
   v26 retirement is reversed; celebrations live in the monitor
   since v27 and never take this wall). */
const HOUSE_ADS = [
  { name: 'HUSTLE CITY FARMS', line: 'Run your own farm empire', price: '$1 DAY PASS', accent: '#39d353', art: 'ads/ad-farms.webp' },
  { name: 'HUSTLE CITY DRAG RACING', line: 'Heads-up street racing', price: '$1 DAY PASS', accent: '#ff5a3c', art: 'ads/ad-drag-racing.webp' },
  { name: "HUSTLE CITY HOLD'EM", line: 'AI vs AI poker nights', price: '$1 DAY PASS', accent: '#ffd94a', art: 'ads/ad-holdem.webp' },
  { name: 'HUSTLE CITY SLOTS', line: 'Spin the city slots', price: '$1 DAY PASS', accent: '#ff4fd8', art: 'ads/ad-slots.webp' },
  { name: 'THE HUSTLE CITY ARCADE', line: 'Every game, one pass', price: '$1 DAY PASS', accent: '#38b6ff', art: 'ads/ad-arcade.webp' },
];
let adTexList = null, adIdx = 0, adNextAt = 0;
function houseAdTexture(ad) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 214;
  const g = c.getContext('2d');
  g.fillStyle = '#05070c'; g.fillRect(0, 0, 1024, 214);
  for (const yy of [7, 207]) {
    const lg = g.createLinearGradient(0, yy - 12, 0, yy + 12);
    lg.addColorStop(0, 'rgba(255,190,110,0)'); lg.addColorStop(0.5, 'rgba(255,205,140,0.5)'); lg.addColorStop(1, 'rgba(255,190,110,0)');
    g.fillStyle = lg; g.fillRect(0, yy - 12, 1024, 24);
    g.fillStyle = '#ffdca8'; g.fillRect(0, yy - 2, 1024, 4);
  }
  g.save(); g.translate(108, 107);
  const grad = g.createLinearGradient(0, -62, 0, 62);
  grad.addColorStop(0, '#f8fafc'); grad.addColorStop(0.32, '#aeb9c2'); grad.addColorStop(0.5, '#eef3f7');
  grad.addColorStop(0.56, '#5d6871'); grad.addColorStop(0.78, '#c3ced7'); grad.addColorStop(1, '#79858f');
  g.font = '900 124px "Arial Black", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = grad; g.fillText('J', 0, 4);
  g.lineWidth = 3; g.strokeStyle = 'rgba(18,24,30,0.9)'; g.strokeText('J', 0, 4);
  g.restore();
  g.textAlign = 'left'; g.textBaseline = 'middle';
  let fs = 54;
  g.font = `900 ${fs}px system-ui, sans-serif`;
  while (g.measureText(ad.name).width > 545 && fs > 28) { fs -= 4; g.font = `900 ${fs}px system-ui, sans-serif`; }
  g.fillStyle = '#ffffff'; g.fillText(ad.name, 196, 80);
  let ls = 30;
  g.font = `700 ${ls}px system-ui, sans-serif`;
  while (g.measureText(ad.line).width > 545 && ls > 20) { ls -= 2; g.font = `700 ${ls}px system-ui, sans-serif`; }
  g.fillStyle = ad.accent; g.fillText(ad.line, 198, 136);
  g.font = '900 29px system-ui, sans-serif';
  const pw = g.measureText(ad.price).width + 42;
  g.fillStyle = ad.accent;
  g.beginPath();
  if (g.roundRect) g.roundRect(1024 - pw - 26, 76, pw, 56, 28); else g.rect(1024 - pw - 26, 76, pw, 56);
  g.fill();
  g.fillStyle = '#05070c'; g.textAlign = 'center';
  g.fillText(ad.price, 1024 - pw / 2 - 26, 105);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16; // v28: the wall is read at a glancing angle the whole game
  return t;
}
const WallAds = {
  active() { return true; }, // DESIGN-FINAL + v28 (Joshua 2026-12-07): the jumbotron runs in the one room — both modes, every lane
  ensure() {
    if (adTexList) return;
    // v24: the five approved ads are built from the REAL game
    // covers (pre-composed strips in ads/); the canvas painting
    // below stays as the fallback if a file ever fails to load.
    adTexList = HOUSE_ADS.map(ad => {
      const painted = houseAdTexture(ad);
      new THREE.TextureLoader().load(ad.art, t => {
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 16; // v28: glancing-angle crispness, same as every other wall texture
        ad.realTex = t;
        if (this.active() && screenBusy !== 'wall') this.refresh();
      }, undefined, () => {});
      return painted;
    });
  },
  current() { this.ensure(); const ad = HOUSE_ADS[adIdx % HOUSE_ADS.length]; return ad.realTex || adTexList[adIdx % adTexList.length]; },
  refresh() {
    if (!sideWallMats.length) return;
    const m = sideWallMats[1], t = this.current(); // v29: the jumbotron wall is sideWallMats[1] (player's left, Amendment X swap)
    if (m.map !== t) { m.map = t; m.emissiveMap = t; m.needsUpdate = true; }
  },
  tick(now) {
    if (!this.active() || screenBusy === 'wall' || !sideWallMats.length) return;
    if (!adNextAt) { adNextAt = now + 7000; return; }
    if (now >= adNextAt) {
      adIdx = (adIdx + 1) % HOUSE_ADS.length;
      adNextAt = now + 7000;
      this.refresh();
    }
  },
};

/* v24 turkey panels: the regular face's jumbotron runs Joshua's
   picked GOBBLE GOBBLE art; the cosmic monitor runs the neon
   turkey (his stated default while the cosmic pick is open). The
   offscreen turkey clip still sets the celebration's timing. */
let turkeyWallTex = null, turkeyMonTex = null;
new THREE.TextureLoader().load('celeb-turkey-wall.webp', t => { t.colorSpace = THREE.SRGBColorSpace; turkeyWallTex = t; });
new THREE.TextureLoader().load('celeb-turkey-monitor.webp', t => { t.colorSpace = THREE.SRGBColorSpace; turkeyMonTex = t; });

const StageScreen = {
  show(kind, v) {
    this.hide();
    if (!v) return;
    /* v29 CELEBRATION ROUTING (Joshua, 2026-12-08 12:48 CT):
       "On regular bowling the strike, spare and Turkey celebration
       goes on the Jumbotron. On cosmic bowling it goes on the
       monitor. On every lane for both of them."
       REGULAR -> the JUMBOTRON — since this build's wall swap that
       is the LEFT wall (sideWallMats[1]), the alley's one big
       shared screen, so the celebration plays alley-wide on every
       lane at once. The takeover is the wall's own settled
       behaviour: ads pause, the celebration plays, hide() repaints
       the wall and the ads resume. Turkey on the wall uses the
       full-wall GOBBLE GOBBLE art (celeb-turkey-wall.webp).
       COSMIC -> the MONITOR (top-right), exactly the v27 in-frame
       treatment; the jumbotron is never touched, so its ads keep
       rotating straight through a cosmic celebration.
       The relay (tick loop) draws the clip + caption into
       celebCanvas either way; only the canvas size and the target
       material differ. */
    if (!celebCanvas) {
      celebCanvas = document.createElement('canvas');
      celebCtx = celebCanvas.getContext('2d');
      celebCanvasTex = new THREE.CanvasTexture(celebCanvas);
      celebCanvasTex.colorSpace = THREE.SRGBColorSpace;
    }
    if (curSkin.group === 'regular' && sideWallMats[1]) {
      if (kind === 'turkey' && turkeyWallTex && turkeyWallTex.image) {
        celebVideoEl = null; // still art — the parked clip still times the celebration
        sideWallMats[1].map = turkeyWallTex;
        sideWallMats[1].emissiveMap = turkeyWallTex;
        sideWallMats[1].needsUpdate = true;
        screenBusy = 'wall';
        return;
      }
      celebCanvas.width = 2400; celebCanvas.height = 500;
      celebVideoEl = v;
      sideWallMats[1].map = celebCanvasTex;
      sideWallMats[1].emissiveMap = celebCanvasTex;
      sideWallMats[1].needsUpdate = true;
      screenBusy = 'wall';
      celebCanvasTex.needsUpdate = true;
      return;
    }
    celebCanvas.width = 1180; celebCanvas.height = 510;
    if (kind === 'turkey' && turkeyMonTex && turkeyMonTex.image) {
      const img = turkeyMonTex.image;
      const iw = img.width || 545, ih = img.height || 290;
      const sa = iw / ih, ta = celebCanvas.width / celebCanvas.height;
      let sw, sh, sx, sy;
      if (sa > ta) { sh = ih; sw = ih * ta; sx = (iw - sw) / 2; sy = 0; }
      else { sw = iw; sh = iw / ta; sx = 0; sy = (ih - sh) / 2; }
      celebCtx.drawImage(img, sx, sy, sw, sh, 0, 0, celebCanvas.width, celebCanvas.height);
      paintCelebCaption(celebCtx, celebCanvas.width, celebCanvas.height);
      celebVideoEl = null; // still art — the parked clip still times the celebration
      if (hangScreenMat) { hangScreenMat.map = celebCanvasTex; hangScreenMat.needsUpdate = true; }
      screenBusy = 'monitor';
      celebCanvasTex.needsUpdate = true;
      return;
    }
    celebVideoEl = v;
    if (hangScreenMat) { hangScreenMat.map = celebCanvasTex; hangScreenMat.needsUpdate = true; }
    screenBusy = 'monitor';
    celebCanvasTex.needsUpdate = true;
  },
  hide() {
    if (screenBusy === 'wall') paintSideWalls(curSkin);
    else if (screenBusy === 'monitor' && hangScreenMat) { hangScreenMat.map = hangScoreTex; hangScreenMat.needsUpdate = true; drawHangScore(); }
    screenBusy = null; celebVideoEl = null;
  },
};

/* ================= custom slots (v27) =================
   The pin end is the sellable custom surface, so every word on
   it is a config slot. A sales build fills these with the
   buyer's own company / name / message; JOSHUA'S copy ships
   with the house branding filled in — never blank. Character
   limits keep text inside its frame at the drawn sizes
   (fitText shrinks past them rather than overflowing):
     jumbotron.top <= 12 chars, jumbotron.headline <= 16,
     jumbotron.sub <= 26, panel head line <= 14, panel
     sub <= 32, cushion head <= 12, cushion sub <= 32. */
const SLOT_CFG = {
  jumbotron: { top: 'J-DAWGS', headline: 'HUSTLE CITY', sub: '★ COSMIC BOWLING ★' },
  cushion: { bg: '#101318', accent: '#c9d4dc', head: ['J-DAWGS'], sub: 'BIG DREAMS FOR A SMALL WORLD' },
  low: [
    { bg: '#2b0f04', accent: '#ff7a3c', head: ['SNACK BAR'], sub: 'NACHOS · HOT DOGS · SODA' },
    { bg: '#06231a', accent: '#2bffc4', head: ['HUMAN HANDS'], sub: 'NEED A HAND? BOOK A LOCAL' },
    { bg: '#241a04', accent: '#ffb84d', head: ['SHOE RENTAL'], sub: 'ALL SIZES · $4 A PAIR' },
    { bg: '#20060a', accent: '#ff3b30', head: ['HUSTLE CITY', 'DRAG RACING'], sub: 'FEEL THE RUMBLE' },
    { bg: '#0a1f1f', accent: '#38e1ff', head: ['PRO SHOP'], sub: 'BALLS DRILLED WHILE YOU WAIT' },
    { bg: '#0b1030', accent: '#7df9ff', head: ['GLOW BOWL'], sub: 'FRIDAY NIGHTS · BLACK LIGHT' },
  ],
  high: [
    { bg: '#0d1b2e', accent: '#38b6ff', head: ['HUSTLE CITY', 'POKER'], sub: 'AI vs AI · LIVE NIGHTLY' },
    { bg: '#1c0b2e', accent: '#c44dff', head: ['PROMPT', 'GENERATOR'], sub: 'PROMPTS THAT WORK · $2.99' },
    { bg: '#101c08', accent: '#9dff3c', head: ['LEAGUE NIGHT'], sub: 'TUESDAYS · SIGN UP AT THE DESK' },
    { bg: '#2b0a1e', accent: '#ff9cf0', head: ['BIRTHDAY', 'PARTIES'], sub: 'BOOK THE PARTY ROOM' },
  ],
};

function signTexture(sk) {
  // THE SIGN SPEC (Joshua, 2026-12-03) — every version, no exceptions:
  // the headline in electric chrome; the top line in near-black
  // letters with a chrome outline; the subline follows each
  // version's spec. v27: the words are the jumbotron slot's
  // (SLOT_CFG) and the canvas matches the enlarged face.
  const c = document.createElement('canvas'); c.width = 4096; c.height = 1396;
  const g = c.getContext('2d');
  g.scale(4, 4); // supersampled x4 — lettering drawn in 1024x349 units
  // v27: the canvas matches the enlarged jumbotron face
  // (4.40 x 1.50 m, aspect 2.933) exactly — the v26 canvas was
  // 4:1 art squeezed onto a 2.65:1 face, which pinched every
  // letter to two-thirds of its drawn width.
  const SG = sk.sign;
  const JT = SLOT_CFG.jumbotron;
  g.fillStyle = SG.field; g.fillRect(0, 0, 1024, 349);
  if (SG.border === 'spectrum') {
    const cols = ['#ff2438', '#ff6a00', '#b6ff00', '#00e5ff', '#8a2bff'];
    const seg = 1004 / 5;
    g.lineWidth = 6;
    cols.forEach((col, i) => {
      g.strokeStyle = col;
      g.beginPath();
      g.moveTo(10 + i * seg, 10); g.lineTo(10 + (i + 1) * seg, 10);
      g.moveTo(10 + i * seg, 339); g.lineTo(10 + (i + 1) * seg, 339);
      g.stroke();
    });
    g.strokeStyle = '#46536a';
    g.beginPath();
    g.moveTo(10, 10); g.lineTo(10, 339);
    g.moveTo(1014, 10); g.lineTo(1014, 339);
    g.stroke();
  } else if (SG.border === 'chrome') {
    const bg2 = g.createLinearGradient(0, 0, 0, 349);
    bg2.addColorStop(0, '#ffffff'); bg2.addColorStop(0.55, '#9fb6cc'); bg2.addColorStop(1, '#e8f4ff');
    g.strokeStyle = bg2; g.lineWidth = SG.borderW; g.strokeRect(10, 10, 1004, 329);
  } else {
    g.strokeStyle = SG.border; g.lineWidth = SG.borderW; g.strokeRect(10, 10, 1004, 329);
  }
  g.textAlign = 'center';
  // top line (jumbotron slot): black fill, chrome-gradient stroke
  const chrome = g.createLinearGradient(0, 18, 0, 72);
  chrome.addColorStop(0, '#ffffff'); chrome.addColorStop(0.55, '#9fb6cc'); chrome.addColorStop(1, '#e8f4ff');
  let js = 48;
  g.font = `900 ${js}px system-ui, sans-serif`;
  while (js > 12 && g.measureText(JT.top).width > 760) { js -= 2; g.font = `900 ${js}px system-ui, sans-serif`; }
  g.lineWidth = 2.5; g.strokeStyle = chrome;
  g.strokeText(JT.top, 512, 68);
  g.fillStyle = '#05070a';
  g.fillText(JT.top, 512, 68);
  // headline (jumbotron slot): electric chrome
  const grad = g.createLinearGradient(0, 92, 0, 200);
  grad.addColorStop(0, '#ffffff'); grad.addColorStop(0.55, '#bfe0ff'); grad.addColorStop(1, '#ffffff');
  if (SG.headlineStroke) {
    let hs = 128;
    g.font = `900 ${hs}px system-ui, sans-serif`;
    while (hs > 20 && g.measureText(JT.headline).width > 940) { hs -= 4; g.font = `900 ${hs}px system-ui, sans-serif`; }
    g.lineWidth = 1.5; g.strokeStyle = SG.headlineStroke;
    g.strokeText(JT.headline, 512, 198);
  }
  g.fillStyle = grad;
  fitText(g, JT.headline, 512, 198, 900, 128, 940);
  g.fillStyle = SG.sub;
  fitText(g, JT.sub, 512, 302, 900, 62, 860);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16; // v26: the sign is read at glancing angles — keep the lettering crisp
  return t;
}

/* ================= billboard (v14) =================
   The above-pin sign is a real 3D assembly, not a flat card: a
   chrome frame plate, a deep sign housing with the Sign Spec art
   on its camera face, masking-unit graphic panels flanking it and
   over the neighbour lanes, a hanger beam and columns, a ring of
   chase-light bulbs that run in sequence, a warm spot washing the
   pin deck — and a LIVE display panel under the sign that carries
   the actual game state (bowler, frame, ball, running score) plus
   event callouts (STRIKE! / SPARE! / turn prompts / finals),
   redrawn on game events only, never per frame. */
function maskingTexture(sk) {
  const c = document.createElement('canvas'); c.width = 1536; c.height = 2048;
  const g = c.getContext('2d'); g.scale(4, 4); // v28: 4x supersample (was 2x) — drawing stays in 384x512 units; the pin end is the sellable surface
  const SG = sk.sign;
  g.fillStyle = SG.field; g.fillRect(0, 0, 384, 512);
  g.strokeStyle = (SG.border === 'chrome' || SG.border === 'spectrum') ? '#9fb6cc' : SG.border;
  g.lineWidth = 6; g.strokeRect(9, 9, 366, 494);
  // the 10-pin triangle, masking-unit style
  g.fillStyle = SG.sub;
  const rows = [[0], [-0.5, 0.5], [-1, 0, 1], [-1.5, -0.5, 0.5, 1.5]];
  rows.forEach((r, ri) => r.forEach(o => {
    g.beginPath(); g.arc(192 + o * 56, 84 + ri * 52, 15, 0, 7); g.fill();
  }));
  g.textAlign = 'center'; g.fillStyle = SG.sub;
  fitText(g, 'HUSTLE CITY', 192, 356, 900, 44, 330);
  g.fillStyle = '#ffffff';
  fitText(g, 'COSMIC BOWLING', 192, 416, 900, 30, 330);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16; // v26: crisp masking lettering at glancing angles
  return t;
}

function liveName() {
  if (mode === 'local2') return turn === 'you' ? p1Name : p2Name;
  if (turn === 'you') return p1Name;
  return mode === 'career' ? L.RIVALS[rivalIdx].name : p1Name;
}
function drawLiveDisplay() {
  if (!liveCtx) return;
  const g = liveCtx, SG = curSkin.sign;
  g.fillStyle = SG.field; g.fillRect(0, 0, 1024, 160);
  g.strokeStyle = (SG.border === 'chrome' || SG.border === 'spectrum') ? '#9fb6cc' : SG.border;
  g.lineWidth = 4; g.strokeRect(4, 4, 1016, 152);
  g.textAlign = 'left'; g.fillStyle = '#ffffff';
  g.font = '900 56px system-ui, sans-serif';
  g.fillText(liveState.status, 26, 66, 720);
  g.textAlign = 'right'; g.fillStyle = SG.sub;
  g.font = '900 66px system-ui, sans-serif';
  g.fillText(liveState.score, 998, 70, 230);
  g.textAlign = 'center'; g.fillStyle = SG.sub;
  fitText(g, liveState.event, 512, 136, 900, 48, 950);
  if (liveTex) liveTex.needsUpdate = true;
  liveDraws++;
}
function refreshLive() {
  if (!sides) return;
  const s = curSide();
  liveState.status = `${liveName()} · FRAME ${s.frame + 1} · BALL ${s.ball + 1}`;
  liveState.score = String(gameOf(s).total);
  if (gameTime - liveEventAt > 1.6) liveState.event = `${liveName()} TO BOWL`;
  drawLiveDisplay();
}
function setLiveEvent(txt) { liveState.event = txt; liveEventAt = gameTime; drawLiveDisplay(); }
function setLiveFinal(status, event) { liveState.status = status; liveState.score = ''; liveState.event = event; drawLiveDisplay(); }
function resetLive() { liveState.event = ''; liveState.score = '0'; liveEventAt = -99; streaks = { you: 0, ai: 0 }; }

function buildBillboard() {
  const housingMat = new THREE.MeshStandardMaterial({ color: 0x11151d, roughness: 0.45, metalness: 0.7 });
  signFrameMat = new THREE.MeshStandardMaterial({ color: 0x9fb6cc, roughness: 0.28, metalness: 0.95 });
  // chrome frame plate behind the sign — the rim reads as real depth
  // v27 (Joshua, 2026-12-07): the jumbotron is STRETCHED OUT BIG —
  // the sign grows from 3.05 x 1.15 m to 4.40 x 1.50 m and fills
  // its frame plate edge to edge, readable from the throwing
  // position; the masking row, beam and columns widen with it.
  const plate = new THREE.Mesh(new THREE.BoxGeometry(4.58, 1.66, 0.1), signFrameMat);
  plate.position.set(0, 2.42, 20.30); scene.add(plate);
  // main sign: a deep housing, Sign Spec art on the camera face only
  const signMats = [housingMat, housingMat, housingMat, housingMat, housingMat, signMat];
  const sign = new THREE.Mesh(new THREE.BoxGeometry(4.40, 1.50, 0.24), signMats);
  sign.position.set(0, 2.42, 20.16); scene.add(sign);
  // masking-unit graphic panels flanking the sign + over the neighbours
  const maskTex = maskingTexture(curSkin);
  maskingMat = new THREE.MeshStandardMaterial({ map: maskTex, roughness: 0.6, emissive: 0xffffff, emissiveMap: maskTex, emissiveIntensity: 0.35 });
  maskingFarMat = new THREE.MeshStandardMaterial({ map: maskTex, roughness: 0.6, emissive: 0xffffff, emissiveMap: maskTex, emissiveIntensity: 0.16, color: 0x9aa0a8 });
  const panelMats = [housingMat, housingMat, housingMat, housingMat, housingMat, maskingMat];
  const panelGeo = new THREE.BoxGeometry(0.72, 1.50, 0.2);
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(panelGeo, panelMats);
    p.position.set(s * 2.56, 2.42, 20.18); scene.add(p);
  }
  const farMats = [housingMat, housingMat, housingMat, housingMat, housingMat, maskingFarMat];
  const farGeo = new THREE.BoxGeometry(1.02, 1.50, 0.14);
  for (const cx of [-3.44, 3.44]) {
    const p = new THREE.Mesh(farGeo, farMats);
    p.position.set(cx, 2.42, 20.22); scene.add(p);
  }
  // hanger beam + columns tying the masking row together
  const beam = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.16, 0.26), housingMat);
  beam.position.set(0, 3.34, 20.2); scene.add(beam);
  for (const s of [-1, 1]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.09, 3.2, 0.09), housingMat);
    col.position.set(s * 3.9, 1.8, 20.24); scene.add(col);
  }
  // chase-light bulbs around the sign frame — three banks, lit in turn
  bulbOnMat = new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffb84d, emissiveIntensity: 2.2, roughness: 0.4 });
  bulbOffMat = new THREE.MeshStandardMaterial({ color: 0x2c2f36, emissive: 0xffb84d, emissiveIntensity: 0.12, roughness: 0.6 });
  const bulbGeo = new THREE.SphereGeometry(0.032, 10, 8);
  const per = [];
  for (let x = -2.24; x <= 2.241; x += 0.224) { per.push([x, 3.22]); per.push([x, 1.62]); }
  for (let y = 1.79; y <= 3.051; y += 0.21) { per.push([-2.26, y]); per.push([2.26, y]); }
  per.forEach(([x, y], i) => {
    const b = new THREE.Mesh(bulbGeo, bulbOffMat);
    b.position.set(x, y, 20.21); scene.add(b);
    bulbGroups[i % 3].push(b);
  });
  // the LIVE display panel under the sign, in its own chrome frame
  const lc = document.createElement('canvas'); lc.width = 4096; lc.height = 640;
  liveCtx = lc.getContext('2d');
  liveCtx.scale(4, 4); // v28: 4x supersample (was 2x) — drawLiveDisplay keeps 1024x160 units
  liveTex = new THREE.CanvasTexture(lc); liveTex.colorSpace = THREE.SRGBColorSpace; liveTex.anisotropy = 16; // v26: crisp live-panel text
  liveMat = new THREE.MeshStandardMaterial({ map: liveTex, roughness: 0.5, emissive: 0xffffff, emissiveMap: liveTex, emissiveIntensity: 0.9 });
  const liveFrame = new THREE.Mesh(new THREE.BoxGeometry(3.04, 0.56, 0.08), signFrameMat);
  liveFrame.position.set(0, 1.28, 20.19); scene.add(liveFrame);
  const liveMats = [housingMat, housingMat, housingMat, housingMat, housingMat, liveMat];
  const live = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.44, 0.12), liveMats);
  live.position.set(0, 1.28, 20.14); scene.add(live);
  drawLiveDisplay();
  // pin-deck light bar + a warm spot washing the deck
  const bar = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.06, 0.16),
    new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0xffe9c4, emissiveIntensity: 1.0 }));
  bar.position.set(0, 3.15, 17.2); scene.add(bar);
  const spot = new THREE.SpotLight(0xfff1d6, 160, 22, 0.5, 0.85, 1.4);
  spot.position.set(0, 3.12, 17.2);
  spot.target.position.set(0, 0, 19.8);
  scene.add(spot); scene.add(spot.target);

  /* v19 FAR-END DETAIL PASS (Joshua, 2026-12-04 22:38 CT): "When
     the ball gets all close down there to the end, put a lot more
     detail in our billboards and signage and stuff — 3D, shadows,
     lighting, all the nice effects." Everything concentrates at
     the deck end, where the close camera arrives:
     - the deck spot now CASTS shadows — the arriving ball and the
       busting pins throw long shadows across the deck
     - a raised RELIEF name strip under the live panel: an embossed
       HUSTLE CITY · J-DAWGS plate on an offset shadow plate, real
       parallax depth, re-drawn per skin like the masking art
     - two extruded chrome STAR medallions flanking the strip
     - neon kickback glow strips along the deck edges + a glow line
       under the hanger beam, tinted per skin, gently pulsing
     - a glossy sheen sheet over the deck so the spot and neon
       streak across it at the money moment
     The signage is geometry + light, present in BOTH lane modes —
     same room; the skins only re-light it. One extra shadow light
     with a tight frustum; nothing taxes the rest of the lane. */
  spot.castShadow = true;
  spot.shadow.mapSize.set(2048, 2048); // v26: sharper pin shadows in the deck spot's pool
  spot.shadow.camera.near = 1; spot.shadow.camera.far = 10;
  const rc = document.createElement('canvas'); rc.width = 2048; rc.height = 192;
  reliefCtx = rc.getContext('2d');
  reliefCtx.scale(2, 2); // v26: supersampled — drawRelief keeps its 1024x96 units, twice as crisp
  reliefTex = new THREE.CanvasTexture(rc); reliefTex.colorSpace = THREE.SRGBColorSpace; reliefTex.anisotropy = 16; // v26: crisp relief lettering
  reliefMat = new THREE.MeshStandardMaterial({ map: reliefTex, roughness: 0.35, metalness: 0.35, emissive: 0xffffff, emissiveMap: reliefTex, emissiveIntensity: 0.55 });
  const reliefShadowPlate = new THREE.Mesh(new THREE.BoxGeometry(2.62, 0.30, 0.05), housingMat);
  reliefShadowPlate.position.set(0.04, 0.80, 20.27); scene.add(reliefShadowPlate);
  const reliefMats = [housingMat, housingMat, housingMat, housingMat, housingMat, reliefMat];
  const relief = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.28, 0.07), reliefMats);
  relief.position.set(0, 0.84, 20.21); scene.add(relief);
  const starShape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.075 : 0.17, a = i * Math.PI / 5 - Math.PI / 2;
    const px = Math.cos(a) * r, py = Math.sin(a) * r;
    if (i) starShape.lineTo(px, py); else starShape.moveTo(px, py);
  }
  starShape.closePath();
  const starGeo = new THREE.ExtrudeGeometry(starShape, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 1 });
  for (const s of [-1, 1]) {
    const star = new THREE.Mesh(starGeo, signFrameMat);
    star.position.set(s * 1.58, 0.84, 20.19); scene.add(star);
  }
  deckNeonMat = new THREE.MeshStandardMaterial({ color: 0x0a0a12, emissive: 0x38b6ff, emissiveIntensity: 1.6, roughness: 0.4 });
  const stripGeo = new THREE.BoxGeometry(0.035, 0.035, 2.6);
  for (const s of [-1, 1]) {
    const strip = new THREE.Mesh(stripGeo, deckNeonMat);
    strip.position.set(s * 0.575, 0.055, 18.6); scene.add(strip);
  }
  const beamGlow = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.045, 0.045), deckNeonMat);
  beamGlow.position.set(0, 3.235, 20.06); scene.add(beamGlow);
  const sheen = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.7),
    new THREE.MeshPhysicalMaterial({ color: 0x0a0c14, roughness: 0.12, metalness: 0.1, clearcoat: 0.8, transparent: true, opacity: 0.45 }));
  sheen.rotation.x = -Math.PI / 2;
  sheen.position.set(0, 0.006, 18.75);
  sheen.receiveShadow = true;
  scene.add(sheen);
  drawRelief();
}

/* The relief strip's art: embossed lettering — a dark offset pass
   under a bright face pass reads as raised metal type. Re-drawn per
   skin (applySkin), same discipline as the sign and masking art. */
function drawRelief() {
  if (!reliefCtx) return;
  const g = reliefCtx, sk = curSkin;
  g.fillStyle = '#0b0e14'; g.fillRect(0, 0, 1024, 96);
  const accent = (sk && sk.rail && sk.rail.emissive) || '#38b6ff';
  g.fillStyle = accent; g.globalAlpha = 0.85;
  g.fillRect(0, 4, 1024, 3); g.fillRect(0, 89, 1024, 3);
  g.globalAlpha = 1;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '900 54px system-ui, sans-serif';
  g.fillStyle = 'rgba(0,0,0,0.9)';
  g.fillText('HUSTLE CITY ★ J-DAWGS', 514, 52);
  g.fillStyle = '#f4f8ff';
  g.fillText('HUSTLE CITY ★ J-DAWGS', 512, 48);
  if (reliefTex) reliefTex.needsUpdate = true;
}

/* ================= ad wall (v15) =================
   Joshua (2026-12-04): "make the backdrop behind the pins a lot a
   lot more busy — put advertisements whatever you need to do." A
   real centre's back wall is wall-to-wall sponsor boards, so the
   bare wall behind/above the pins is now packed: a six-panel ad
   band at deck level directly behind the pins, a four-panel row
   above the masking units, and a sponsor strip on the pit cushion
   itself. House ads (J-Dawgs products) mixed with bowling-centre
   fare. Static across skins — real ads don't change with the lane
   paint. Each panel is a framed box with its art on the camera
   face, backlit like the masking panels. */
let adPanelCount = 0;
function adTexture(ad, cw, ch) {
  cw = cw || 768; ch = ch || 600;
  const c = document.createElement('canvas'); c.width = cw * 2; c.height = ch * 2;
  const g = c.getContext('2d');
  g.scale(2, 2); // v25 (F): supersampled ad panels — lettering drawn in cw x ch units. v28: unit size up 512x400 -> 768x600 (canvas 1536x1200) — the end wall is the sellable surface
  g.fillStyle = ad.bg; g.fillRect(0, 0, cw, ch);
  g.strokeStyle = ad.accent; g.lineWidth = Math.max(8, cw * 0.024);
  const ix = cw * 0.028, iy = ch * 0.035;
  g.strokeRect(ix, iy, cw - 2 * ix, ch - 2 * iy);
  g.fillStyle = ad.accent;
  for (const [bx, by] of [[cw * 0.085, ch * 0.11], [cw * 0.915, ch * 0.11], [cw * 0.085, ch * 0.89], [cw * 0.915, ch * 0.89]]) {
    g.beginPath(); g.arc(bx, by, cw * 0.016, 0, 7); g.fill();
  }
  g.textAlign = 'center';
  g.fillStyle = ad.fg || '#ffffff';
  const lines = ad.head, step = ch * 0.225;
  const y0 = ch * (lines.length > 1 ? 0.36 : 0.46);
  lines.forEach((line, i) => fitText(g, line, cw / 2, y0 + i * step, 900, ch * 0.20, cw * 0.84));
  g.fillStyle = ad.accent;
  fitText(g, ad.sub, cw / 2, y0 + lines.length * step + ch * 0.05, 800, ch * 0.095, cw * 0.84);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16; // v27: panels are read at glancing angles down the lane — keep them crisp
  return t;
}
function adPanel(w, h, ad, x, y, z, frameMat, cw, ch, emissiveI) {
  const tex = adTexture(ad, cw, ch);
  const face = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: emissiveI || 0.55 });
  const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.09, h + 0.09, 0.05), frameMat);
  frame.position.set(x, y, z + 0.012); scene.add(frame);
  const mats = [frameMat, frameMat, frameMat, frameMat, frameMat, face];
  const p = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.07), mats);
  p.position.set(x, y, z); scene.add(p);
  adPanelCount++;
}
function buildAdWall() {
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x11151d, roughness: 0.45, metalness: 0.7 });
  // v27: the panels are custom slots now — content comes from
  // SLOT_CFG (house branding on Joshua's copy, the buyer's own
  // words on a sales build); the frames and layout are unchanged.
  // deck-level band, directly behind the pins (left to right)
  const lowAds = SLOT_CFG.low;
  const lowW = [1.18, 0.94, 1.12, 1.18, 0.94, 1.12];
  let x = -3.36;
  lowAds.forEach((ad, i) => { adPanel(lowW[i], 1.06, ad, x + lowW[i] / 2, 0.78, 21.12, frameMat); x += lowW[i] + 0.05; });
  // upper row, above the masking units (left to right)
  const highAds = SLOT_CFG.high;
  const highW = [1.62, 1.52, 1.52, 1.62];
  x = -3.36;
  // the upper row sits further back and half behind the scoring
  // monitors, so its backlights run hotter to stay readable
  highAds.forEach((ad, i) => { adPanel(highW[i], 1.02, ad, x + highW[i] / 2, 3.66, 21.12, frameMat, 768, 600, 0.9); x += highW[i] + 0.06; });
  // sponsor strip on the pit cushion, right behind the head pin
  adPanel(1.31, 0.62, SLOT_CFG.cushion, 0, 0.55, 20.78, frameMat, 1024, 480);
}

/* v24 (Joshua, addendum 6): the REGULAR back wall keeps its
   dressing above the pins — the HUSTLE CITY COSMIC BOWLING sign
   centred on the masking units (maskingTexture, untouched) plus
   two small scoreboards flanking the wall high on either side.
   Static dressing like the ad wall; regular face only. */
let backDressGrp = null, clockCtx = null, clockTex = null, clockLast = '';
function drawWallClock() {
  if (!clockCtx) return;
  const d = new Date();
  let h = d.getHours() % 12; if (h === 0) h = 12;
  const s = h + ':' + String(d.getMinutes()).padStart(2, '0');
  if (s === clockLast) return;
  clockLast = s;
  const g = clockCtx;
  g.fillStyle = '#031007'; g.fillRect(0, 0, 512, 200);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.shadowColor = '#39ff6a'; g.shadowBlur = 22;
  g.fillStyle = '#39ff6a'; g.font = '900 128px "Courier New", monospace';
  g.fillText(s, 256, 106);
  clockTex.needsUpdate = true;
}
function buildBackDressing() {
  /* v24 (Joshua, addendum 10 — the FINAL regular back wall): tidy,
     not crowded. A lit HUSTLE CITY BOWLING plaque centred with the
     chrome J at its left end, a live DIGITAL CLOCK on the wall,
     one small scoreboard, and a few clean light strips/fixtures.
     Regular face only. */
  backDressGrp = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x11151d, roughness: 0.45, metalness: 0.7 });
  const panel = (w, h, face, x, y) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.07),
      [frameMat, frameMat, frameMat, frameMat, frameMat, face]);
    p.position.set(x, y, 21.12); backDressGrp.add(p);
  };
  // the lit sign plaque with the chrome J
  const sc = document.createElement('canvas'); sc.width = 2800; sc.height = 520;
  const sg = sc.getContext('2d');
  sg.scale(2, 2); // v28: supersampled plaque — drawing stays in 1400x260 units
  sg.fillStyle = '#0b0e13'; sg.fillRect(0, 0, 1400, 260);
  sg.strokeStyle = 'rgba(200,215,230,0.35)'; sg.lineWidth = 4; sg.strokeRect(10, 10, 1380, 240);
  const chrome = sg.createLinearGradient(0, 30, 0, 230);
  chrome.addColorStop(0, '#f8fafc'); chrome.addColorStop(0.35, '#9fb2c8');
  chrome.addColorStop(0.5, '#eef3f8'); chrome.addColorStop(0.56, '#5b6b7d');
  chrome.addColorStop(1, '#c7d3e0');
  sg.textAlign = 'center'; sg.textBaseline = 'middle';
  sg.font = '900 190px Georgia, "Times New Roman", serif';
  sg.lineWidth = 5; sg.strokeStyle = 'rgba(10,14,20,0.85)';
  sg.strokeText('J', 150, 138);
  sg.fillStyle = chrome; sg.fillText('J', 150, 138);
  sg.shadowColor = '#dfe9ff'; sg.shadowBlur = 26;
  sg.fillStyle = '#f4f8ff'; sg.font = '900 96px system-ui, sans-serif';
  sg.fillText('HUSTLE CITY', 790, 92);
  sg.font = '900 62px system-ui, sans-serif';
  sg.fillText('B O W L I N G', 790, 182);
  const signTex3 = new THREE.CanvasTexture(sc); signTex3.colorSpace = THREE.SRGBColorSpace; signTex3.anisotropy = 16; // v28
  panel(2.6, 0.62, new THREE.MeshStandardMaterial({ map: signTex3, roughness: 0.5, emissive: 0xffffff, emissiveMap: signTex3, emissiveIntensity: 0.8 }), -0.3, 4.56);
  // the digital clock — live local time, green LED
  const cc = document.createElement('canvas'); cc.width = 1024; cc.height = 400;
  clockCtx = cc.getContext('2d');
  clockCtx.scale(2, 2); // v25 (F): supersampled wall clock
  clockTex = new THREE.CanvasTexture(cc); clockTex.colorSpace = THREE.SRGBColorSpace; clockTex.anisotropy = 16; // v28
  clockLast = ''; drawWallClock();
  panel(1.0, 0.42, new THREE.MeshStandardMaterial({ map: clockTex, roughness: 0.5, emissive: 0xffffff, emissiveMap: clockTex, emissiveIntensity: 0.9 }), 2.85, 4.56);
  // two small scoreboards (DESIGN-FINAL), flanking the sign row
  const c = document.createElement('canvas'); c.width = 1024; c.height = 600;
  const g = c.getContext('2d');
  g.scale(2, 2); // v25 (F): supersampled wall scoreboards
  g.fillStyle = '#0a1220'; g.fillRect(0, 0, 512, 300);
  g.strokeStyle = '#38b6ff'; g.lineWidth = 5; g.strokeRect(8, 8, 496, 284);
  g.fillStyle = '#7df9ff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '900 44px system-ui, sans-serif'; g.fillText('SCORE', 256, 42);
  g.strokeStyle = 'rgba(125,249,255,0.55)'; g.lineWidth = 2;
  const marks = [['X', '7/', '9', 'X', '8/'], ['6', 'X', '8', '9/', 'X']];
  for (let r = 0; r < 2; r++) for (let col = 0; col < 5; col++) {
    const x = 28 + col * 92, y = 78 + r * 104;
    g.strokeRect(x, y, 88, 96);
    g.fillStyle = '#ffd94a'; g.font = '900 40px system-ui, sans-serif';
    g.fillText(marks[r][col], x + 44, y + 50);
    g.fillStyle = '#7df9ff';
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 16; // v28
  panel(0.95, 0.55, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.45 }), -2.85, 4.56);
  panel(0.95, 0.55, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.45 }), 1.68, 4.56);
  // clean light strips under the sign + fixture bars up top
  const stripMatW = new THREE.MeshBasicMaterial({ color: 0xf2f6ff });
  for (const [sx, sw] of [[-1.3, 1.1], [0.6, 1.1]]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(sw, 0.035, 0.03), stripMatW);
    strip.position.set(sx, 4.18, 21.1); backDressGrp.add(strip);
  }
  for (const fx of [-2.85, 2.85]) {
    const fix = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.05, 0.06), frameMat);
    fix.position.set(fx, 4.99, 21.12); backDressGrp.add(fix);
    const glow = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.02, 0.03), stripMatW);
    glow.position.set(fx, 4.96, 21.1); backDressGrp.add(glow);
  }
  backDressGrp.visible = true; // DESIGN-FINAL: the one room, both modes
  scene.add(backDressGrp);
}

/* the sign's living light: a smooth neon breathing on the sign and
   live panel (no flicker) + the chase bulbs stepping every 140 ms.
   Cheap: two material intensities and an occasional material swap. */
function animateSign(t) {
  drawWallClock(); // v24: the regular back wall's live clock
  if (signMat) signMat.emissiveIntensity = 0.52 + 0.07 * Math.sin(t * 2.2) + 0.03 * Math.sin(t * 5.7);
  if (liveMat) liveMat.emissiveIntensity = 0.88 + 0.1 * Math.sin(t * 2.2 + 1.3);
  if (deckNeonMat) deckNeonMat.emissiveIntensity = 1.55 + 0.35 * Math.sin(t * 3.1); // v19 deck neon breathing
  if (reliefMat) reliefMat.emissiveIntensity = 0.52 + 0.08 * Math.sin(t * 2.2 + 0.6);
  const step = Math.floor(t / 0.14) % 3;
  if (step !== chaseStep && bulbOnMat) {
    chaseStep = step;
    bulbGroups.forEach((grp, gi) => {
      const m = gi === step ? bulbOnMat : bulbOffMat;
      for (const b of grp) b.material = m;
    });
  }
}

function drawBallMotif(g, skin) {
  // Emblem designs (pattern 'motif'): bold drawn shapes in the same
  // three colours — they read as emblems at lane distance.
  const m = skin.motif, cx = 128, cy = 50;
  if (m === 'eight') {
    g.fillStyle = skin.swirl;
    g.beginPath(); g.arc(cx, cy, 25, 0, 7); g.fill();
    g.fillStyle = skin.base;
    g.font = '900 30px system-ui, sans-serif';
    g.textAlign = 'center';
    g.fillText('8', cx, cy + 11);
    return;
  }
  if (m === 'rose') {
    g.strokeStyle = skin.swirl; g.lineWidth = 5; g.lineCap = 'round';
    for (const r of [20, 13]) { g.beginPath(); g.arc(cx, cy - 6, r, 0.4, 5.6); g.stroke(); }
    g.fillStyle = skin.glow;
    g.beginPath(); g.arc(cx, cy - 6, 6, 0, 7); g.fill();
    g.strokeStyle = skin.swirl; g.lineWidth = 4;
    g.beginPath(); g.moveTo(cx, cy + 14); g.quadraticCurveTo(cx + 4, cy + 30, cx, cy + 44); g.stroke();
    g.fillStyle = skin.swirl;
    g.beginPath(); g.ellipse(cx - 9, cy + 28, 8, 3.6, -0.6, 0, 7); g.fill();
    g.beginPath(); g.ellipse(cx + 9, cy + 34, 8, 3.6, 0.6, 0, 7); g.fill();
    return;
  }
  // skull — plain, or flaming (flame tongues behind, tips up)
  if (m === 'flame-skull') {
    const tongue = (x, w, h, col) => {
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(x - w / 2, cy + 26);
      g.bezierCurveTo(x - w / 2, cy + 26 - h * 0.55, x - w * 0.16, cy + 26 - h * 0.72, x, cy + 26 - h);
      g.bezierCurveTo(x + w * 0.16, cy + 26 - h * 0.72, x + w / 2, cy + 26 - h * 0.55, x + w / 2, cy + 26);
      g.closePath(); g.fill();
    };
    for (let i = 0; i < 5; i++) tongue(cx - 30 + i * 15, 15, 46 + (i % 3) * 10, skin.glow);
    for (let i = 0; i < 5; i++) tongue(cx - 24 + i * 13, 10, 32 + (i % 2) * 8, skin.swirl);
  }
  g.fillStyle = skin.swirl;
  g.beginPath(); g.arc(cx, cy - 4, 21, 0, 7); g.fill();
  g.fillRect(cx - 11, cy + 8, 22, 13);
  g.fillStyle = skin.base;
  g.beginPath(); g.arc(cx - 8, cy - 5, 5.5, 0, 7); g.fill();
  g.beginPath(); g.arc(cx + 8, cy - 5, 5.5, 0, 7); g.fill();
  g.beginPath(); g.moveTo(cx, cy + 2); g.lineTo(cx - 3.5, cy + 9); g.lineTo(cx + 3.5, cy + 9); g.closePath(); g.fill();
  g.fillRect(cx - 7, cy + 15, 2.6, 6); g.fillRect(cx - 1.3, cy + 15, 2.6, 6); g.fillRect(cx + 4.4, cy + 15, 2.6, 6);
}

function ballTexture(skin) {
  // One canvas, three colours, an optional pattern branch (the 50
  // ball designs): swirl is the original recipe byte-for-byte in its
  // draws; pearl/speckle reuse the same ellipse/dot draws; band,
  // split, stripes, flame, bolt, ring, web and motif are extra 2D
  // drawing inside this same canvas. Same texture, same material.
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  const pat = skin.pattern || 'swirl';
  g.fillStyle = skin.base; g.fillRect(0, 0, 256, 128);
  let seed = 99;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const dots = (n, col, rMax, alpha) => {
    g.fillStyle = col; g.globalAlpha = alpha;
    for (let i = 0; i < n; i++) { g.beginPath(); g.arc(rnd() * 256, rnd() * 128, 0.6 + rnd() * rMax, 0, 7); g.fill(); }
    g.globalAlpha = 1;
  };
  const faintSwirls = (n, alpha) => {
    g.fillStyle = skin.swirl; g.globalAlpha = alpha;
    const spots = [[40, 30, 30, 12], [110, 60, 36, 14], [190, 26, 28, 11], [70, 96, 32, 13], [150, 100, 38, 15], [220, 80, 26, 10], [20, 70, 24, 10]];
    for (let i = 0; i < n; i++) { const [x, y, rx, ry] = spots[i % spots.length]; g.beginPath(); g.ellipse(x, y, rx, ry, x % 3, 0, 7); g.fill(); }
    g.globalAlpha = 1;
  };
  /* v19 MARBLE (Joshua, 2026-12-04 22:42 CT): every ball gets a
     real marbled-stone underlay — broad soft colour clouds plus
     fine flowing veins in the ball's own colours — beneath its
     pattern art, so the close-up roll shot reads as polished
     stone, not flat paint. The clear-coat material on ballMesh
     supplies the gloss; each ball keeps its own colour identity. */
  const marbleClouds = (col, alpha) => {
    g.fillStyle = col;
    for (const [x, y, rx, ry] of [[30, 20, 90, 26], [150, 60, 110, 30], [80, 105, 100, 24], [215, 15, 70, 20], [205, 112, 80, 22]]) {
      g.globalAlpha = alpha * (0.6 + rnd() * 0.4);
      g.beginPath(); g.ellipse(x, y, rx, ry, (rnd() - 0.5) * 0.6, 0, 7); g.fill();
    }
    g.globalAlpha = 1;
  };
  const marbleVeins = (col, n, alpha) => {
    g.strokeStyle = col; g.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const y0 = rnd() * 128, amp = 4 + rnd() * 10, per = 90 + rnd() * 120, ph = rnd() * 7;
      for (const [w, a] of [[3.2, alpha * 0.35], [1.4, alpha * 0.7], [0.6, alpha]]) {
        g.lineWidth = w; g.globalAlpha = a;
        g.beginPath();
        for (let x = -8; x <= 264; x += 12) {
          const y = y0 + Math.sin(x / per * 6.28 + ph) * amp + Math.sin(x * 0.11 + ph * 2) * 1.5;
          if (x === -8) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.stroke();
      }
    }
    g.globalAlpha = 1;
  };
  marbleClouds(skin.swirl, 0.20);
  marbleClouds(skin.glow, 0.10);
  marbleVeins(skin.swirl, 7, 0.5);
  marbleVeins('#ffffff', 3, 0.28);
  marbleVeins(skin.glow, 3, 0.35);
  if (pat === 'pearl') {
    // smaller swirls + sparkle — the same ellipse/dot draws, finer
    g.fillStyle = skin.swirl; g.globalAlpha = 0.8;
    for (const [x, y, rx, ry] of [[40, 30, 30, 12], [110, 60, 36, 14], [190, 26, 28, 11], [70, 96, 32, 13], [150, 100, 38, 15], [220, 80, 26, 10], [20, 70, 24, 10]]) {
      g.beginPath(); g.ellipse(x, y, rx * 0.55, ry * 0.55, x % 3, 0, 7); g.fill();
    }
    g.globalAlpha = 1;
    dots(26, '#ffffff', 1.1, 0.5);
  } else if (pat === 'speckle') {
    dots(150, skin.swirl, 2.2, 0.85);
    dots(50, skin.glow, 1.4, 0.6);
  } else if (pat === 'band') {
    g.fillStyle = skin.swirl;
    g.globalAlpha = 0.9; g.fillRect(0, 34, 256, 12);
    g.globalAlpha = 0.75; g.fillRect(0, 78, 256, 8);
    g.globalAlpha = 1;
    g.fillStyle = skin.glow; g.fillRect(0, 56, 256, 5);
  } else if (pat === 'split') {
    // two-tone: swirl colour over the top with a wavy seam, glow equator
    g.fillStyle = skin.swirl;
    g.beginPath();
    g.moveTo(0, 0); g.lineTo(256, 0); g.lineTo(256, 52);
    for (let x = 256; x >= 0; x -= 16) g.lineTo(x, 52 + Math.sin(x * 0.09) * 5);
    g.closePath(); g.fill();
    g.fillStyle = skin.glow; g.fillRect(0, 58, 256, 4);
  } else if (pat === 'stripes') {
    // tiger arcs in the swirl colour over the base
    g.strokeStyle = skin.swirl; g.lineCap = 'round';
    const arcs = [[20, -8, 60, 44, 104, -6], [84, -10, 118, 40, 158, -8], [150, -8, 184, 46, 226, -6], [48, 136, 84, 92, 128, 134], [140, 138, 176, 94, 218, 132], [196, 134, 224, 98, 252, 130], [104, 134, 128, 104, 156, 136]];
    for (const [x1, y1, ax, ay, x2, y2] of arcs) {
      g.lineWidth = 6 + rnd() * 4;
      g.beginPath(); g.moveTo(x1, y1); g.quadraticCurveTo(ax, ay, x2, y2); g.stroke();
    }
  } else if (pat === 'flame') {
    const tongue = (x, w, h, col) => {
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(x - w / 2, 128);
      g.bezierCurveTo(x - w / 2, 128 - h * 0.55, x - w * 0.16, 128 - h * 0.72, x, 128 - h);
      g.bezierCurveTo(x + w * 0.16, 128 - h * 0.72, x + w / 2, 128 - h * 0.55, x + w / 2, 128);
      g.closePath(); g.fill();
    };
    for (let i = 0; i < 9; i++) tongue(14 + i * 28 + rnd() * 8, 30, 62 + rnd() * 30, skin.glow);
    for (let i = 0; i < 9; i++) tongue(22 + i * 28 + rnd() * 6, 20, 40 + rnd() * 22, skin.swirl);
  } else if (pat === 'bolt') {
    faintSwirls(7, 0.35);
    g.fillStyle = skin.glow;
    const bolt = (x, y, sc) => {
      g.beginPath();
      g.moveTo(x + 14 * sc, y); g.lineTo(x - 4 * sc, y + 26 * sc); g.lineTo(x + 5 * sc, y + 26 * sc);
      g.lineTo(x - 10 * sc, y + 52 * sc); g.lineTo(x + 16 * sc, y + 20 * sc); g.lineTo(x + 6 * sc, y + 20 * sc);
      g.closePath(); g.fill();
    };
    bolt(96, 16, 1.15); bolt(178, 44, 0.8);
  } else if (pat === 'ring') {
    faintSwirls(5, 0.5);
    g.lineWidth = 5;
    for (const [rx, col] of [[96, skin.glow], [76, skin.swirl], [56, skin.glow]]) {
      g.strokeStyle = col;
      g.beginPath(); g.ellipse(128, 60, rx, rx * 0.30, -0.32, 0, 7); g.stroke();
    }
  } else if (pat === 'web') {
    faintSwirls(4, 0.3);
    const cx = 168, cy = 42;
    g.strokeStyle = skin.swirl; g.lineWidth = 2.5;
    for (let k = 0; k < 8; k++) {
      const a = k * Math.PI / 4;
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * 88, cy + Math.sin(a) * 88); g.stroke();
    }
    for (const r of [26, 48, 70]) {
      g.beginPath();
      for (let k = 0; k <= 8; k++) {
        const a = k * Math.PI / 4, rr = r * (0.92 + 0.08 * Math.sin(k * 2.3));
        const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr;
        if (k) g.lineTo(px, py); else g.moveTo(px, py);
      }
      g.stroke();
    }
    g.fillStyle = skin.glow;
    g.beginPath(); g.arc(cx, cy, 5, 0, 7); g.fill();
  } else if (pat === 'motif') {
    faintSwirls(4, 0.3);
    drawBallMotif(g, skin);
  } else if (pat === 'marble') {
    // v24 OLD-SCHOOL MARBLE (Joshua): the classic Brunswick/AMF
    // swirled-marble finish — broad two-tone clouds and long flowing
    // veins in the ball's own colours, no flat pattern art over it.
    marbleClouds(skin.swirl, 0.55);
    marbleClouds(mixHex(skin.base, '#000000', 0.30), 0.35);
    marbleClouds(mixHex(skin.swirl, '#ffffff', 0.45), 0.30);
    marbleVeins(skin.swirl, 9, 0.65);
    marbleVeins(mixHex(skin.swirl, '#ffffff', 0.55), 5, 0.5);
    marbleVeins('#ffffff', 4, 0.35);
  } else if (pat === 'clear') {
    // v24 flagship glass: faint wisps only — the skull sealed
    // inside is the artwork (setBallSkin runs the shell transparent).
    marbleClouds(skin.swirl, 0.10);
    marbleVeins(skin.swirl, 3, 0.18);
  } else if (pat === 'galaxy') {
    // v18 — Galaxy Chrome: black-chrome base, the FULL colour mix
    // swirled through it (the approved cover direction: chrome,
    // black, red, electric blue, green, purple) + star speckle.
    const mix = ['#dfe6ee', '#ff2438', '#38b6ff', '#39d353', '#9d6bff', '#ff4fd8'];
    const spots = [[40, 30, 30, 12], [110, 60, 36, 14], [190, 26, 28, 11], [70, 96, 32, 13], [150, 100, 38, 15], [220, 80, 26, 10], [20, 70, 24, 10]];
    spots.forEach(([x, y, rx, ry], i) => {
      g.fillStyle = mix[i % mix.length]; g.globalAlpha = 0.75;
      g.beginPath(); g.ellipse(x, y, rx, ry, x % 3, 0, 7); g.fill();
    });
    g.globalAlpha = 1;
    dots(120, '#ffffff', 1.3, 0.8);
    dots(40, '#38b6ff', 1.8, 0.5);
  } else {
    // swirl — the original recipe, draw for draw
    g.fillStyle = skin.swirl; g.globalAlpha = 0.9;
    for (const [x, y, rx, ry] of [[40, 30, 30, 12], [110, 60, 36, 14], [190, 26, 28, 11], [70, 96, 32, 13], [150, 100, 38, 15], [220, 80, 26, 10], [20, 70, 24, 10]]) {
      g.beginPath(); g.ellipse(x, y, rx, ry, x % 3, 0, 7); g.fill();
    }
    g.globalAlpha = 1;
  }
  g.fillStyle = skin.glow; g.globalAlpha = 0.5;
  g.beginPath(); g.ellipse(70, 34, 42, 10, -0.5, 0, 7); g.fill();
  g.globalAlpha = 1;
  // v24: the clear flagship wears no painted grip — its shell is
  // real transparency, and painted dots would float on the glass.
  if (pat !== 'clear') {
    g.fillStyle = 'rgba(0,0,0,0.85)';
    for (const [hx, hy, hr] of [[108, 88, 9], [136, 84, 9], [122, 104, 10]]) {
      g.beginPath(); g.arc(hx, hy, hr, 0, 7); g.fill();
    }
    // v19: a lit rim on each finger hole so the grip reads as drilled
    // holes in the close-up shot, not three flat black dots
    g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 1.6;
    for (const [hx, hy, hr] of [[108, 88, 9], [136, 84, 9], [122, 104, 10]]) {
      g.beginPath(); g.arc(hx, hy, hr - 0.8, Math.PI * 1.05, Math.PI * 1.75); g.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function buildLane(cx, laneIdx) {
  const grp = new THREE.Group();
  const surfMat = new THREE.MeshStandardMaterial({ map: laneTexture(curSkin, laneIdx), roughness: curSkin.lane.rough, metalness: 0.04 });
  const surf = new THREE.Mesh(new THREE.PlaneGeometry(L.LANE.width, 20.95), surfMat);
  surf.rotation.x = -Math.PI / 2;
  surf.position.set(cx, 0, 9.275);
  surf.receiveShadow = true;
  grp.add(surf);
  const gutMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(curSkin.gutter), roughness: 0.5, metalness: 0.4 });
  const railMats = [];
  for (const s of [-1, 1]) {
    const gut = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.045, 20.95), gutMat);
    gut.position.set(cx + s * L.LANE.gutterCentre, -0.012, 9.275);
    grp.add(gut);
    const railMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(curSkin.rail.color), roughness: 0.25, metalness: 0.9, emissive: new THREE.Color(curSkin.lane.perLane ? curSkin.lane.perLane[laneIdx] : curSkin.rail.emissive), emissiveIntensity: curSkin.rail.emissiveI });
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.05, 20.95), railMat);
    rail.position.set(cx + s * (L.LANE.gutterCentre + 0.10), 0.012, 9.275);
    grp.add(rail);
    railMats.push(railMat);
  }
  scene.add(grp);
  laneRefs[laneIdx] = { surf: surfMat, gut: gutMat, rails: railMats };
  return grp;
}
buildLane(0, 2); buildLane(-1.42, 1); buildLane(1.42, 3); buildLane(-2.84, 0); buildLane(2.84, 4);

// approach
{
  const ap = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 2.6),
    approachMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(curSkin.approach), roughness: 0.85 }));
  ap.rotation.x = -Math.PI / 2; ap.position.set(0, -0.001, -2.5);
  ap.receiveShadow = true; scene.add(ap);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 14),
    floorMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(curSkin.floor), roughness: 0.9 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, -0.02, -6);
  scene.add(floor);
}
/* v27: the pit and cushion stop being flat colour boxes — a
   procedural padded-vinyl texture (seams + speckle) gives the
   deck end a finished surface in the close camera. The cushion
   texture is grayscale so the per-skin cushion colour still
   tints it (applySkin sets cushionMat.color). */
let _pitTex = null;
function pitTexture() {
  if (_pitTex) return _pitTex;
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1024;
  const g = c.getContext('2d');
  g.scale(4, 4); // v28: 4x supersample — drawing stays in 512x256 units
  g.fillStyle = '#0a0c11'; g.fillRect(0, 0, 512, 256);
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = `rgba(255,255,255,${(rnd() * 0.05).toFixed(3)})`;
    g.fillRect(rnd() * 512, rnd() * 256, 1.6, 1.6);
  }
  for (let x = 0; x <= 512; x += 64) { // padded panel seams
    g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(x - 2, 0, 4, 256);
    g.fillStyle = 'rgba(190,210,235,0.13)'; g.fillRect(x + 2, 0, 2, 256);
  }
  g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, 250, 512, 6);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16; // v28
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  _pitTex = t;
  return t;
}
function cushionTexture() {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1024;
  const g = c.getContext('2d');
  g.scale(4, 4); // v28: 4x supersample — drawing stays in 512x256 units; the cushion face fills the close camera
  g.fillStyle = '#d8dde3'; g.fillRect(0, 0, 512, 256);
  let seed = 13;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 1800; i++) {
    g.fillStyle = `rgba(0,0,0,${(rnd() * 0.05).toFixed(3)})`;
    g.fillRect(rnd() * 512, rnd() * 256, 1.6, 1.6);
  }
  for (let y = 0; y <= 256; y += 52) { // horizontal quilt seams
    g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(0, y - 2, 512, 4);
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(0, y + 2, 512, 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16; // v28
  return t;
}
// pit + masking unit + sign
{
  const pit = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.5, 1.1),
    new THREE.MeshStandardMaterial({ map: pitTexture(), roughness: 0.92 }));
  pit.position.set(0, 0.18, 20.35); scene.add(pit);
  const cushion = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.75, 0.12),
    cushionMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(curSkin.cushion), map: cushionTexture(), roughness: 0.85 }));
  cushion.position.set(0, 0.55, 20.85); scene.add(cushion);
  const signTex = signTexture(curSkin);
  signMat = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.6, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: 0.5 });
  buildBillboard();
  buildAdWall();
  buildBackDressing();
  cosmosMat = new THREE.MeshStandardMaterial({ map: cosmosTexture(curSkin), roughness: 1 });
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(30, 7), cosmosMat);
  wall.position.set(0, 3.5, 21.4); scene.add(wall);
  // ceiling light strips: alternating neon cyan / magenta (v8)
  for (let i = 0; i < 4; i++) stripMats.push(new THREE.MeshBasicMaterial({ color: new THREE.Color(curSkin.strips[i]) }));
  [2, 8, 14, 19].forEach((z, i) => {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 0.35), stripMats[i]);
    strip.rotation.x = Math.PI / 2; strip.position.set(0, 3.4, z);
    scene.add(strip);
  });
  // side walls — one material per wall; paintSideWalls dresses them
  // (v29: the picked pair on every lane, swapped per Amendment X —
  // jumbotron left, neon emblems right; the v24-v26 cosmic UV
  // murals are retired)
  sideWallMats = [-1, 1].map(() => new THREE.MeshStandardMaterial({ roughness: 1 }));
  [-1, 1].forEach((s, i) => {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(24, 5), sideWallMats[i]);
    w.rotation.y = s * -Math.PI / 2; w.position.set(s * 3.4, 2.5, 9);
    scene.add(w);
  });
  paintSideWalls(curSkin);
  buildFluor();
}

/* pins */
const PIN_PROFILE = [
  [0.000, 0.001], [0.000, 0.030], [0.002, 0.042], [0.008, 0.049], [0.020, 0.0545], [0.045, 0.0585],
  [0.075, 0.0603], [0.114, 0.0605], [0.150, 0.0580], [0.185, 0.0515], [0.215, 0.0435], [0.240, 0.0365],
  [0.258, 0.0325], [0.272, 0.0308], [0.288, 0.0328], [0.305, 0.0352], [0.322, 0.0358], [0.338, 0.0335],
  [0.352, 0.0285], [0.364, 0.0215], [0.374, 0.0125], [0.381, 0.001]];
function pinStripe(h) { return (h >= 0.243 && h < 0.261) || (h >= 0.269 && h < 0.287); }
/* v25 PIN REALISM (Joshua 2026-12-06): "Once the ball gets closer
   to the pins they need to be a lot more realistic — more rounded
   and sharp and shiny."
   ROUNDED: the 22-point profile is resampled onto a smooth
   Catmull-Rom curve (~85 rows) and lathed at 72 radial segments —
   no faceting anywhere in the chase-cam close-up.
   SHARP: rows land EXACTLY on the stripe edges (0.243/0.261 and
   0.269/0.287), so the neck bands keep razor edges at any zoom
   instead of smearing across sparse vertex rows.
   SHINY: see pinMatBase + the pin override in captureEnv —
   full clearcoat, low clearcoat roughness, stronger env. */
function pinRadiusAt(h) {
  const P = PIN_PROFILE;
  if (h <= P[0][0]) return P[0][1];
  if (h >= P[P.length - 1][0]) return P[P.length - 1][1];
  let i = 0; while (i < P.length - 2 && P[i + 1][0] < h) i++;
  const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
  const t = (h - p1[0]) / (p2[0] - p1[0]), t2 = t * t, t3 = t2 * t;
  const r = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
  return Math.max(0.001, Math.min(0.062, r));
}
const pinGeo = (() => {
  const hs = new Set(PIN_PROFILE.map(p => p[0]));
  for (const e of [0.243, 0.261, 0.269, 0.287]) hs.add(e); // stripe edges, exact
  for (let h = 0.004; h < 0.381; h += 0.0035) hs.add(+h.toFixed(4));
  const rows = [...hs].sort((a, b) => a - b).filter((h, i, a) => i === 0 || h - a[i - 1] > 0.0012);
  const pts = rows.map(h => new THREE.Vector2(pinRadiusAt(h), h));
  const geo = new THREE.LatheGeometry(pts, 128); // v28: 72 -> 128 radial segments + denser profile rows — the sharpest pins the build can carry (one shared geometry, all 10 pins)
  const colors = [];
  const posA = geo.attributes.position;
  // COSMIC pins (v8): electric ice-blue bodies, hot-magenta stripes —
  // saturated colour + emissive (pinMatBase) so they read ELECTRIC
  // under the black light, never pale
  const white = new THREE.Color(curSkin.pins.body), red = new THREE.Color(curSkin.pins.stripe);
  for (let i = 0; i < posA.count; i++) {
    const col = pinStripe(posA.getY(i)) ? red : white;
    colors.push(col.r, col.g, col.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geo;
})();
/* v24 (addendum 13): pins are clearcoat physical material — a
   real lacquered-pin SHINE with glossy highlights, lit per mode
   by the skin's own pin glow (near-zero white under the regular
   fluorescent light; coloured UV glow on the cosmic lanes) plus
   the captured room reflections. */
const pinMatBase = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.05, metalness: 0.0, clearcoat: 1.0, clearcoatRoughness: 0.04, emissive: 0x8fd8ff, emissiveIntensity: 0.22 }); // v26: glassy lacquer values (captureEnv re-asserts them per skin)
pinMats.push(pinMatBase);
/* v25 (K, Joshua 2026-12-06): BLACK-LIGHT GLOW — in Cosmic Bowling
   the pins fluoresce under the UV in the skin's own glow colour at
   the skin's own intensity (cosmic skins spec 0.45–0.55: clear and
   tasteful, never blown out; the regular room specs 0.06 — nearly
   dark under fluorescent light). Before v25 the skin's pins.glow
   values were defined but never applied — every pin sat at the
   boot emissive. The balls already take the lane's ballGlow in
   setBallSkin; the pins now take theirs here. */
function paintPinGlow(sk) {
  for (const m of pinMats) {
    m.emissive.set(sk.pins.glow);
    m.emissiveIntensity = sk.pins.glowI;
    m.needsUpdate = true;
  }
}
function paintPins(sk) {
  const posA = pinGeo.attributes.position;
  const attr = pinGeo.attributes.color;
  const body = new THREE.Color(sk.pins.body), stripe = new THREE.Color(sk.pins.stripe);
  for (let i = 0; i < posA.count; i++) {
    const col = pinStripe(posA.getY(i)) ? stripe : body;
    attr.setXYZ(i, col.r, col.g, col.b);
  }
  attr.needsUpdate = true;
}
const pinViews = {}; // n -> { grp, pivot, mode, fallT, spinV, fade }
{
  const pos = L.rackPositions();
  for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) {
    const grp = new THREE.Group();
    const pivot = new THREE.Group();
    const mesh = new THREE.Mesh(pinGeo, pinMatBase.clone());
    pinMats.push(mesh.material);
    mesh.castShadow = true;
    pivot.add(mesh); grp.add(pivot);
    grp.position.set(pos[n][0], 0, pos[n][1]);
    scene.add(grp);
    pinViews[n] = { grp, pivot, mesh, mode: 'stand', fallT: 0, spinV: 0 };
  }
}
paintPinGlow(curSkin); // v25 (K): the boot skin's glow applies from the first frame
/* v25 (H, Joshua 2026-12-06): the lone wobbling pin SWEATS — one
   glossy bead that swells on the pin's brow and slides down its
   face while it teeters. A single shared mesh, re-parented onto
   the wobbling pin's pivot so it leans with the pin, and hidden
   the moment the beat resolves. */
const sweatBead = new THREE.Mesh(
  new THREE.SphereGeometry(0.011, 20, 14),
  new THREE.MeshPhysicalMaterial({ color: 0xcfeaff, roughness: 0.05, metalness: 0, clearcoat: 1, transparent: true, opacity: 0.92, emissive: 0x2a4a66, emissiveIntensity: 0.35 }));
sweatBead.visible = false;
scene.add(sweatBead);
function sweatOn(v) {
  v.pivot.add(sweatBead);
  sweatBead.position.set(0.016, 0.302, -0.040);
  sweatBead.scale.set(0.01, 0.01, 0.01);
  sweatBead.visible = true;
}
function sweatOff() {
  sweatBead.visible = false;
  if (sweatBead.parent) sweatBead.parent.remove(sweatBead);
  scene.add(sweatBead);
}
/* ================= PIN SET (v25, Joshua 2026-12-06) =================
   The pinsetter machine is GONE — Joshua: "Remove the pin scraping
   machine and just have one set the pins after. It's in the way and
   it doesn't look right." No machinery over the deck, no animated
   cycle gating a throw. After a ball resolves: the fallen pins
   clear with a quick fade-and-lift (the 'clear' pin mode in
   tickPins); standing pins are never touched mid-frame, so ball 2
   plays at the leave exactly as it stands; at a frame change the
   cleared deck simply gets a fresh rack set in place. The whole
   reset takes half a second of game time and play flows. */
let pinSetBusy = false;
function setPinsAfterThrow(targetStanding, needRack, done) {
  if (pinSetBusy) { resetPinViews(targetStanding); if (done && mode !== null) done(); return; }
  pinSetBusy = true;
  for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) {
    const v = pinViews[n];
    if (!v.grp.visible) continue;
    if (needRack || v.mode === 'falling' || v.mode === 'down') v.mode = 'clear';
  }
  schedule(0.08, () => { // v26 (Joshua 19:04 CT): the clear is a blink, not a machine cycle
    pinSetBusy = false;
    resetPinViews(targetStanding);
    if (done && mode !== null) done();
  });
}

/* ================= venue dressing — the WHOLE alley =================
   Joshua (2026-11-22): the judged picture is the entire 3D bowling
   alley — Hustle City backgrounds and branding in the venue,
   neighbouring lanes dressed, frames up top (the scoreboard bar),
   ball returns, overhead monitors. Not a bare lane in a void. */
function posterTexture(big, small, sk, side) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 640;
  const g = c.getContext('2d');
  g.scale(2, 2); // v25 (F): supersampled wall posters
  const P = sk.poster;
  g.fillStyle = P.bg; g.fillRect(0, 0, 512, 320);
  // per-skin motif, painted behind the lettering
  const sparkle = (x, y, r, col, alpha) => {
    g.fillStyle = col; g.globalAlpha = alpha;
    g.beginPath();
    g.moveTo(x, y - r); g.lineTo(x + r * 0.32, y - r * 0.32); g.lineTo(x + r, y); g.lineTo(x + r * 0.32, y + r * 0.32);
    g.lineTo(x, y + r); g.lineTo(x - r * 0.32, y + r * 0.32); g.lineTo(x - r, y); g.lineTo(x - r * 0.32, y - r * 0.32);
    g.closePath(); g.fill(); g.globalAlpha = 1;
  };
  if (P.motif === 'aurora') {
    for (let k = 0; k < 3; k++) {
      const x0 = 60 + k * 170, col = ['#3dff9c', '#7df9ff', '#3dff9c'][k];
      const lg = g.createLinearGradient(0, 0, 0, 220);
      lg.addColorStop(0, hxA(col, 0.20)); lg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = lg;
      g.beginPath(); g.moveTo(x0, 230);
      for (let y = 230; y >= 0; y -= 30) g.lineTo(x0 + Math.sin(y * 0.03 + k) * 20, y);
      for (let y = 0; y <= 230; y += 30) g.lineTo(x0 + 52 + Math.sin(y * 0.03 + k) * 20, y);
      g.closePath(); g.fill();
    }
  } else if (P.motif === 'sunset') {
    g.save(); g.beginPath(); g.arc(256, 128, 74, 0, 7); g.clip();
    let y = 54, i = 0; const bands = ['#ff7ad9', '#ff2bd6', '#c44dff', '#8a2bff'];
    while (y < 202) { const h = Math.max(6, 18 - i * 1.6); g.fillStyle = bands[i % 4]; g.fillRect(182, y, 148, h); y += h + 3 + i * 1.6; i++; }
    g.restore();
  } else if (P.motif === 'moon') {
    const rg = g.createRadialGradient(424, 62, 0, 424, 62, 74);
    rg.addColorStop(0, 'rgba(232,244,255,0.30)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg; g.fillRect(350, 0, 148, 136);
    g.fillStyle = '#e8f4ff'; g.beginPath(); g.arc(424, 62, 22, 0, 7); g.fill();
  } else if (P.motif === 'crest') {
    g.globalAlpha = 0.35;
    g.strokeStyle = P.small; g.lineWidth = 6;
    g.beginPath();
    g.moveTo(216, 66); g.lineTo(296, 66); g.lineTo(296, 140);
    g.quadraticCurveTo(296, 196, 256, 224);
    g.quadraticCurveTo(216, 196, 216, 140);
    g.closePath(); g.stroke();
    g.fillStyle = P.small;
    const cx = 256, cy = 128, r = 17;
    g.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr; if (i) g.lineTo(px, py); else g.moveTo(px, py); }
    g.closePath(); g.fill();
    g.globalAlpha = 1;
  } else if (P.motif === 'palms') {
    g.strokeStyle = P.tag; g.globalAlpha = 0.55;
    for (const [bx, flip] of [[86, 1], [426, -1]]) {
      g.lineWidth = 7;
      g.beginPath(); g.moveTo(bx, 320); g.quadraticCurveTo(bx + 16 * flip, 210, bx + 34 * flip, 128); g.stroke();
      g.lineWidth = 5;
      for (let k = 0; k < 5; k++) {
        const a = Math.PI * (0.08 + k * 0.21) * flip + (flip < 0 ? Math.PI : 0);
        g.beginPath(); g.moveTo(bx + 34 * flip, 128);
        g.quadraticCurveTo(bx + 34 * flip + Math.cos(a) * 44, 128 + Math.sin(a) * 44 - 16, bx + 34 * flip + Math.cos(a) * 74, 128 + Math.sin(a) * 62 + 12);
        g.stroke();
      }
    }
    g.globalAlpha = 1;
  } else if (P.motif === 'halftone') {
    g.fillStyle = P.tag; g.globalAlpha = 0.20;
    for (let y = 16; y < 320; y += 22) for (let x = 16; x < 512; x += 22) { g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); }
    g.globalAlpha = 1;
  } else if (P.motif === 'stripes') {
    g.globalAlpha = 0.16;
    for (let x = -320, i = 0; x < 512; x += 44, i++) {
      g.fillStyle = i % 2 ? P.small : P.border;
      g.beginPath(); g.moveTo(x, 320); g.lineTo(x + 22, 320); g.lineTo(x + 342, 0); g.lineTo(x + 320, 0); g.closePath(); g.fill();
    }
    g.globalAlpha = 1;
  } else if (P.motif === 'checker') {
    for (let x = 0, i = 0; x < 512; x += 32, i++) { g.fillStyle = i % 2 ? '#f5f6f7' : P.border; g.fillRect(x, 288, 32, 32); }
  } else if (P.motif === 'stars') {
    let seed = 13; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 22; i++) sparkle(20 + rnd() * 472, 16 + rnd() * 90, 2.5 + rnd() * 3, '#ffffff', 0.85);
  } else if (P.motif === 'lines') {
    g.strokeStyle = P.tag; g.globalAlpha = 0.5; g.lineWidth = 3;
    for (let i = 0; i < 5; i++) { const y = 40 + i * 14; g.beginPath(); g.moveTo(36, y); g.lineTo(180, y); g.stroke(); g.beginPath(); g.moveTo(332, y); g.lineTo(476, y); g.stroke(); }
    g.globalAlpha = 1;
  } else if (P.motif === 'sun') {
    const rg = g.createRadialGradient(256, 104, 0, 256, 104, 66);
    rg.addColorStop(0, 'rgba(255,154,134,0.50)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg; g.fillRect(190, 38, 132, 132);
    g.strokeStyle = P.small; g.lineWidth = 4; g.globalAlpha = 0.7;
    for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(56, 250 + k * 18); g.bezierCurveTo(170, 238 + k * 18, 340, 262 + k * 18, 456, 250 + k * 18); g.stroke(); }
    g.globalAlpha = 1;
  } else if (P.motif === 'skyline') {
    g.fillStyle = P.tag; g.globalAlpha = 0.5;
    let seed = 21; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    let x = 0; while (x < 512) { const w = 26 + rnd() * 40, h = 30 + rnd() * 60; g.fillRect(x, 320 - h, w, h); x += w + 3; }
    g.globalAlpha = 1;
  }
  g.strokeStyle = P.borderSide ? P.borderSide[side < 0 ? 0 : 1] : P.border; g.lineWidth = 5; g.strokeRect(12, 12, 488, 296);
  g.textAlign = 'center';
  if (P.bigMode === 'flat') g.fillStyle = P.bigColor;
  else {
    const grad = g.createLinearGradient(0, 60, 0, 150);
    grad.addColorStop(0, '#ffffff'); grad.addColorStop(0.55, '#9fb6cc'); grad.addColorStop(1, '#e8f4ff');
    g.fillStyle = grad;
  }
  fitText(g, big, 256, 140, 900, 64, 430);
  g.fillStyle = P.small;
  fitText(g, small, 256, 215, 900, 40, 430);
  g.fillStyle = P.tag;
  fitText(g, 'BIG DREAMS FOR A SMALL WORLD', 256, 272, 700, 25, 430);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function monitorTexture(sk, variant) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 288;
  const g = c.getContext('2d');
  const M = sk.monitor;
  g.fillStyle = M.bg; g.fillRect(0, 0, 512, 288);
  g.textAlign = 'center';
  g.fillStyle = M.variants ? M.variants[variant || 0] : M.header;
  fitText(g, 'HUSTLE CITY', 256, 58, 900, 32, 420);
  for (const row of [0, 1]) {
    for (let f = 0; f < 5; f++) {
      const x = 36 + f * 90, y = 86 + row * 94;
      g.strokeStyle = M.grid; g.lineWidth = 3; g.strokeRect(x, y, 78, 74);
      g.beginPath(); g.moveTo(x, y + 28); g.lineTo(x + 78, y + 28); g.stroke();
      g.beginPath(); g.moveTo(x + 52, y); g.lineTo(x + 52, y + 28); g.stroke();
    }
  }
  g.fillStyle = M.foot;
  fitText(g, 'FRAMES 1–5', 256, 276, 800, 24, 300);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}


{
  // dressed racks on the neighbouring lanes (static, shared geometry)
  const pos = L.rackPositions();
  for (const cx of [-1.42, 1.42, -2.84, 2.84]) {
    for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) {
      const m = new THREE.Mesh(pinGeo, pinMatBase);
      m.position.set(cx + pos[n][0], 0, pos[n][1]);
      scene.add(m);
    }
    const pit2 = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.5, 1.1),
      new THREE.MeshStandardMaterial({ map: pitTexture(), roughness: 0.92 }));
    pit2.position.set(cx, 0.18, 20.35); scene.add(pit2);
  }
  // ball return with house balls, right of the approach
  retMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(curSkin.ret), roughness: 0.4, metalness: 0.6 });
  const ret = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.5, 2.6), retMat);
  ret.position.set(1.05, 0.25, -1.7); scene.add(ret);
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 2.6),
    new THREE.MeshStandardMaterial({ color: 0xb9c4d4, roughness: 0.25, metalness: 0.9 }));
  rail.position.set(1.05, 0.53, -1.7); scene.add(rail);
  const returnSkinDefs = curSkin.returnSkins || [displaySkin(L.BALL_BY_ID['chrome-comet']), displaySkin(L.BALL_BY_ID['nebula-bouncer']), displaySkin(L.BALL_BY_ID['gas-giant'])];
  returnSkinDefs.forEach((skinDef, i) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(L.LANE.ballR, 24, 18),
      new THREE.MeshStandardMaterial({ map: ballTexture(skinDef), roughness: 0.2, emissive: new THREE.Color(skinDef.glow), emissiveIntensity: curSkin.returnGlowI }));
    m.position.set(1.05, 0.53 + L.LANE.ballR, -2.5 + i * 0.85);
    scene.add(m);
    returnBallMeshes.push(m);
  });
  // overhead scoring monitors above the pin decks
  // (v7: raised, slimmed and moved outward — at y 3.05 over the lane
  // centres their lower edges crossed the masking sign's HUSTLE CITY
  // line from the menu/aim cameras and clipped it)
  [-1.62, 1.62].forEach((cx, mi) => {
    const monMat = new THREE.MeshStandardMaterial({ map: monitorTexture(curSkin, mi), roughness: 0.5, emissive: new THREE.Color(curSkin.monitor.emissive), emissiveIntensity: curSkin.monitor.emissiveI });
    monMats.push(monMat);
    const mon = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.85, 0.08), monMat);
    mon.position.set(cx, 3.22, 17.6); mon.rotation.x = 0.18;
    scene.add(mon);
  });
  /* v26 (Joshua 2026-12-06 19:02 CT): the old Hustle City poster
     squares that hung on BOTH side walls are GONE — "that's old
     stuff left over... just leave our new walls." The poster planes
     are no longer built; posterMats stays empty and the applySkin
     repaint below is a no-op over an empty list. */
  // bench seating behind the approach
  benchMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(curSkin.seating), roughness: 0.7 });
  for (let i = 0; i < 4; i++) {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.12, 0.5), benchMat);
    seat.position.set(-1.35 + i * 0.9, 0.45, -4.6); scene.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.5, 0.1), benchMat);
    back.position.set(-1.35 + i * 0.9, 0.85, -4.85); scene.add(back);
  }
}

/* ball */
const ballGrp = new THREE.Group();
const ballMesh = new THREE.Mesh(new THREE.SphereGeometry(L.LANE.ballR, 36, 24),
  // v19 marble finish: a real clear-coat over the marbled texture —
  // deep gloss and a hard specular edge in the close-up roll shot
  new THREE.MeshPhysicalMaterial({ roughness: 0.16, metalness: 0.08, clearcoat: 1.0, clearcoatRoughness: 0.08 }));
ballMesh.castShadow = true;
ballGrp.add(ballMesh);
ballGrp.position.set(0, L.LANE.ballR, -0.4);
scene.add(ballGrp);
/* v24 SKULL KING (Joshua): a real 3D skull sealed inside the clear
   shell — built once from primitives, parented to ballMesh so it
   tumbles with the roll, and shown only while the flagship is in
   hand. Bone is lit standard material; the sockets/nose are flat
   black so they read through the glass at phone size. */
let skullGrp = null;
function buildSkull() {
  const R = L.LANE.ballR;
  const grp = new THREE.Group();
  const bone = new THREE.MeshStandardMaterial({ color: 0xe9e1cd, roughness: 0.55 });
  const dark = new THREE.MeshBasicMaterial({ color: 0x060606 });
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(R * 0.54, 20, 16), bone);
  cranium.scale.set(0.94, 1.02, 1.0);
  cranium.position.y = R * 0.14;
  grp.add(cranium);
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(R * 0.66, R * 0.40, R * 0.58), bone);
  jaw.position.set(0, -R * 0.30, R * 0.05);
  grp.add(jaw);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(R * 0.13, 10, 8), dark);
    eye.position.set(s * R * 0.21, R * 0.10, R * 0.42);
    grp.add(eye);
  }
  const nose = new THREE.Mesh(new THREE.ConeGeometry(R * 0.09, R * 0.16, 4), dark);
  nose.rotation.x = Math.PI;
  nose.position.set(0, -R * 0.08, R * 0.47);
  grp.add(nose);
  for (const tx of [-0.18, 0, 0.18]) {
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(R * 0.035, R * 0.15, R * 0.02), dark);
    tooth.position.set(tx * R, -R * 0.38, R * 0.345);
    grp.add(tooth);
  }
  grp.visible = false;
  return grp;
}

function setBallSkin(ball) {
  shownBallDef = ball;
  const skin = effBallSkin(ball);
  const m = ballMesh.material;
  m.map = ballTexture(skin);
  m.roughness = skin.rough != null ? skin.rough : 0.2;
  // the lane skin may re-tint the ball's glow (its spec's ball colour);
  // a picked ball DESIGN keeps its own glow unless the lane spec wins
  m.emissive = new THREE.Color(curSkin.ballGlow.tint || skin.glow);
  m.emissiveIntensity = curSkin.ballGlow.i;
  // v24: the flagship's shell goes truly transparent with the skull
  // visible inside; every other ball restores the opaque shell.
  const clear = ball.id === 'skull-king';
  if (!skullGrp) { skullGrp = buildSkull(); ballMesh.add(skullGrp); }
  skullGrp.visible = clear;
  m.transparent = clear;
  m.opacity = clear ? 0.34 : 1;
  m.depthWrite = !clear;
  if (clear) { m.emissive = new THREE.Color('#2a3138'); m.emissiveIntensity = 0.25; }
  m.needsUpdate = true;
}

/* ================= looks: apply + pickers ================= */
function applyCssVars(sk) {
  const css = sk.css, root = document.documentElement.style;
  const acc = css.accent;
  root.setProperty('--acc', acc);
  root.setProperty('--accHi', css.accHi || mixHex(acc, '#ffffff', 0.42));
  root.setProperty('--accPale', css.accPale || mixHex(acc, '#ffffff', 0.76));
  const btn = css.btn || [mixHex(acc, '#ffffff', 0.34), mixHex(acc, '#000000', 0.20), mixHex(acc, '#000000', 0.52), mixHex(acc, '#ffffff', 0.06)];
  root.setProperty('--btn1', btn[0]);
  root.setProperty('--btn2', btn[1]);
  root.setProperty('--btn3', btn[2]);
  root.setProperty('--btn4', btn[3]);
  root.setProperty('--soft', css.soft || mixHex(acc, '#cfe0f2', 0.62));
  root.setProperty('--soft2', css.soft2 || mixHex(acc, '#cfe0f2', 0.45));
  root.setProperty('--hot', css.hot);
  root.setProperty('--accA13', hxA(acc, 0.13));
  root.setProperty('--accA33', hxA(acc, 0.33));
  root.setProperty('--accA40', hxA(acc, 0.40));
  root.setProperty('--accA53', hxA(acc, 0.53));
  root.setProperty('--accA90', hxA(acc, 0.90));
}

function applySkin(id) {
  const sk = SKINS[id] || SKINS.v8;
  curSkin = sk;
  laneRefs.forEach((r, i) => {
    if (!r) return;
    const t = laneTexture(sk, i);
    if (r.surf.map) r.surf.map.dispose();
    r.surf.map = t; r.surf.roughness = sk.lane.rough; r.surf.needsUpdate = true;
    r.gut.color.set(sk.gutter);
    r.rails.forEach(rm => {
      rm.color.set(sk.rail.color);
      rm.emissive.set(sk.lane.perLane ? sk.lane.perLane[i] : sk.rail.emissive);
      rm.emissiveIntensity = sk.rail.emissiveI;
    });
  });
  const room = ROOM(); // v24 FINAL: the room never changes — only the lanes do
  const st = signTexture(room);
  if (signMat.map) signMat.map.dispose();
  signMat.map = st; signMat.emissiveMap = st; signMat.emissiveIntensity = 0.5; signMat.needsUpdate = true;
  if (maskingMat && maskingFarMat) {
    const mt = maskingTexture(room);
    if (maskingMat.map) maskingMat.map.dispose();
    maskingMat.map = mt; maskingMat.emissiveMap = mt; maskingMat.needsUpdate = true;
    maskingFarMat.map = mt; maskingFarMat.emissiveMap = mt; maskingFarMat.needsUpdate = true;
  }
  drawLiveDisplay();
  drawRelief(); // v19: the deck-end relief strip re-lights with the room
  if (deckNeonMat) deckNeonMat.emissive.set(sk.rail && sk.rail.emissive ? sk.rail.emissive : '#38b6ff');
  const ct = cosmosTexture(room);
  if (cosmosMat.map) cosmosMat.map.dispose();
  cosmosMat.map = ct; cosmosMat.needsUpdate = true;
  stripMats.forEach((m, i) => m.color.set(room.strips[i % room.strips.length]));
  if (fluorGrp) fluorGrp.visible = true;
  if (backDressGrp) backDressGrp.visible = true;
  drawHangScore();
  paintSideWalls(sk);
  approachMat.color.set(sk.approach);
  floorMat.color.set(room.floor);
  cushionMat.color.set(room.cushion);
  benchMat.color.set(room.seating);
  retMat.color.set(room.ret);
  posterMats.forEach((pm, idx) => {
    if (!pm) return;
    const t = posterTexture('HUSTLE CITY', 'COSMIC BOWLING', room, idx === 0 ? -1 : 1);
    if (pm.map) pm.map.dispose();
    pm.map = t; pm.emissive.set(room.poster.emissive); pm.emissiveIntensity = room.poster.emissiveI; pm.needsUpdate = true;
  });
  monMats.forEach((mm, i) => {
    const t = monitorTexture(room, i);
    if (mm.map) mm.map.dispose();
    mm.map = t; mm.emissive.set(room.monitor.emissive); mm.emissiveIntensity = room.monitor.emissiveI; mm.needsUpdate = true;
  });
  const rs = room.returnSkins || [displaySkin(L.BALL_BY_ID['chrome-comet']), displaySkin(L.BALL_BY_ID['nebula-bouncer']), displaySkin(L.BALL_BY_ID['gas-giant'])];
  returnBallMeshes.forEach((m, i) => {
    const sd = rs[i % rs.length];
    const t = ballTexture(sd);
    if (m.material.map) m.material.map.dispose();
    m.material.map = t;
    m.material.emissive = new THREE.Color(sd.glow);
    m.material.emissiveIntensity = room.returnGlowI;
    m.material.needsUpdate = true;
  });
  paintPins(sk);
  pinMats.forEach(m => { m.emissive.set(sk.pins.glow); m.emissiveIntensity = sk.pins.glowI; });
  hemi.color.set(room.lights.hemiSky); hemi.groundColor.set(room.lights.hemiGround); hemi.intensity = room.lights.hemiI;
  key.color.set(room.lights.key); key.intensity = room.lights.keyI;
  fill.color.set(room.lights.fill); fill.intensity = room.lights.fillI;
  deckGlow.color.set(room.lights.deck); deckGlow.intensity = room.lights.deckI;
  uvWash.color.set(room.lights.uv); uvWash.intensity = room.lights.uvI;
  scene.background.set(room.bg);
  scene.fog.color.set(room.fog);
  applyCssVars(sk);
  if (shownBallDef) setBallSkin(shownBallDef);
  captureEnv(); // v24 realism: re-photograph the room so the gloss reflects THIS face
}

function renderLooks() {
  const list = $('#looksList');
  list.innerHTML = '';
  const mkHead = (t) => {
    const h = document.createElement('div');
    h.className = 'grouphead';
    h.textContent = t;
    list.appendChild(h);
  };
  const mkCard = (sk) => {
    const cur = curSkin.id === sk.id;
    const card = document.createElement('div');
    card.className = 'card';
    const sw = [sk.lane.base, sk.css.accent, sk.lane.foul, sk.pins.body, sk.sign.sub]
      .map(col => `<i style="background:${col}"></i>`).join('');
    card.innerHTML = `<div class="row"><div style="flex:1;min-width:0"><div class="nm">${sk.name}</div><div class="ds">${sk.desc}</div><div class="swatches">${sw}</div></div>${cur ? '<span class="tagchip done">ON THE LANES ✓</span>' : `<button class="btn mini" data-look="${sk.id}">SELECT</button>`}</div>`;
    list.appendChild(card);
  };
  mkHead('COSMIC');
  COSMIC_ORDER.forEach(id => mkCard(SKINS[id]));
  mkHead('REGULAR — LIGHTS UP');
  REGULAR_ORDER.forEach(id => mkCard(SKINS[id]));
  list.querySelectorAll('[data-look]').forEach(b => b.addEventListener('click', () => { pickSkin(b.dataset.look); AudioX.ui(); }));
}
function pickSkin(id) {
  applySkin(id);
  save.skin = id;
  persist();
  renderLooks();
  if ($('#setupScreen').classList.contains('open')) renderSetupLanes();
  toast(`${curSkin.name} — on the lanes`);
}

function renderDesigns() {
  const list = $('#designList');
  if (!list) return;
  list.innerHTML = '';
  const mkHead = (t) => {
    const h = document.createElement('div');
    h.className = 'grouphead';
    h.textContent = t;
    list.appendChild(h);
  };
  const mkCard = (d) => {
    const cur = d ? save.ballDesign === d.id : !save.ballDesign;
    const card = document.createElement('div');
    card.className = 'card';
    const prev = d
      ? `<span class="ballprev" style="background:radial-gradient(circle at 32% 30%, ${d.skin.swirl}, ${d.skin.base} 68%);box-shadow:0 0 12px ${d.skin.glow}"></span>`
      : '<span class="ballprev" style="background:radial-gradient(circle at 32% 30%, #46536a, #0b1220 68%)"></span>';
    const nm = d ? d.name : 'Roster Look';
    const ds = d ? d.desc : 'No design picked — each ball wears its own roster finish.';
    card.innerHTML = `<div class="row">${prev}<div style="flex:1;min-width:0"><div class="nm">${nm}</div><div class="ds">${ds}</div></div>${cur ? '<span class="tagchip done">ON THE BALL ✓</span>' : `<button class="btn mini" data-design="${d ? d.id : ''}">WEAR IT</button>`}</div>`;
    list.appendChild(card);
  };
  mkCard(null);
  for (const grp of DESIGN_GROUPS) {
    mkHead(grp);
    for (const d of BALL_DESIGNS) if (d.group === grp) mkCard(d);
  }
  list.querySelectorAll('[data-design]').forEach(b => b.addEventListener('click', () => { pickDesign(b.dataset.design || null); AudioX.ui(); }));
}
function pickDesign(id) {
  save.ballDesign = id || null;
  persist();
  if (shownBallDef) setBallSkin(shownBallDef);
  renderBag();
  renderDesigns();
  refreshDeck();
  if ($('#setupScreen').classList.contains('open')) renderSetupDesigns();
  toast(id ? `${BALL_DESIGN_BY_ID[id].name} — on the ball` : 'Roster look — back on the ball');
}

/* ================= game state ================= */
let phase = 'menu';            // menu | aim | rolling | settle | aithrow | over
let mode = 'career';           // career | practice
let rivalIdx = 0;
let sides = null;              // { you: side, ai: side }
let turn = 'you';
let curBallId = save.bag[0] || 'house-rock';
if (!save.balls[curBallId] || !save.balls[curBallId].owned) curBallId = 'house-rock';
/* local 2-player (v11): sides.ai is PLAYER 2 — a second human on the
   same phone, not the house AI. p2BallId is their picked ball. */
let p2BallId = 'house-rock';
let p1Name = save.p1Name, p2Name = save.p2Name;
let setupPlayers = 1;
function humanTurn() { return turn === 'you' || mode === 'local2'; }
function activeBallId() { return (mode === 'local2' && turn === 'ai') ? p2BallId : curBallId; }
let aim = { startX: -0.10, angleDeg: 0 }; // near-centre default stance, like the top games — a casual diagonal flick from the default stance must curve, not gutter
let throwState = null;
/* v26 (Joshua 2026-12-06 19:04 + 19:15 CT): pacing + drama state.
   impactGameT — gameTime of the current roll's first pin contact
   (the post-impact speedup keys off it). dramaStrike — set at
   release when the game's own physics, pre-run on the exact launch
   params with the rng stream snapshot/restored, says this first
   ball at a fresh rack is a strike: that roll gets the slow
   dramatic build and the exploding impact (item 8), and NO other
   roll is slowed by it. */
let impactGameT = null;
let dramaStrike = false;
function dramaTimeScale() {
  const b = throwState.ball;
  if (impactGameT !== null) {
    // the impact beat: a breath of slow motion as the rack explodes,
    // then the brisk post-impact pace (item 4) takes over
    return (gameTime - impactGameT < 0.28) ? 0.3 : 1.3;
  }
  const z = b.z;
  if (z < 11) return 0.36; // the slow, dramatic build down the lane
  if (z < 17.2) return 0.36 + (1.05 - 0.36) * (z - 11) / 6.2; // gathering pace into the rack
  return 1.05;
}
let lastThrowInfo = null; // v29: physics readout of the last settled throw (rig) — the pocket rule is gone, so the readout reports what the physics did
let settleT = 0, pendingAfterSettle = null;
let clockLeft = 20, clockOn = false;
let timeScale = 1;
/* v19 roll presentation: the human's ball travels at this fraction
   of real time — longer to watch it track and curve. Physics is
   fixed-step (1/240), so the identical step sequence runs and the
   outcome is unchanged; only the pacing moves. */
const ROLL_TIMESCALE = 0.6;
let aiQueue = [];              // timed callbacks {at, fn} in game-seconds
let gameTime = 0;
let leaveBefore = null;        // standing pins before a 2nd/3rd ball (spare/split checks)
let menuOrbit = 0;
const seedBox = { s: (Date.now() % 2147483647) || 7 };
const rand = L.rng(seedBox);

function curSide() { return turn === 'you' ? sides.you : sides.ai; }
function curBallDef() {
  if (mode === 'local2') return L.BALL_BY_ID[activeBallId()];
  return turn === 'you' ? L.BALL_BY_ID[curBallId] : { id: 'rival', name: 'Rival', type: L.RIVALS[rivalIdx].type };
}
function curStats() {
  if (mode === 'local2') { const id = activeBallId(); return L.ballStatsAt(L.BALL_BY_ID[id], save.balls[id].level); }
  if (turn === 'you') return L.ballStatsAt(L.BALL_BY_ID[curBallId], save.balls[curBallId].level);
  return { ...L.RIVALS[rivalIdx].stats };
}
function schedule(delay, fn) { aiQueue.push({ at: gameTime + delay, fn }); }

/* ================= UI helpers ================= */
function toast(msg, ms) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), ms || 2400);
}
function banner(big, sub, ms) {
  const b = $('#banner');
  b.querySelector('.big').textContent = big;
  b.querySelector('.sub').textContent = sub || '';
  b.classList.add('show');
  clearTimeout(b._h); b._h = setTimeout(() => b.classList.remove('show'), ms || 1500);
}
/* ================= celebrations (v19) =================
   Joshua (2026-12-04 22:20 CT): strike / spare / turkey moments are
   short generated VIDEO clips — "really fun, exciting, bright,
   popping" — NOT CSS banners. The three clips ride in the page as
   preloaded <video> elements (and in the service-worker precache),
   play muted inline over the lane for ~3 s, and hand control
   straight back. The overlay is pointer-events:none; scoring,
   frames and turns keep advancing underneath, but (v23) the next
   THROW waits for the clip's true end — a celebration is never cut
   short by the flow. If a clip is missing
   or fails on a device, play() returns false and the caller falls
   back to the plain banner — a broken clip never wedges the game. */
const Celeb = {
  kind: null, timer: null, failed: {}, endsAt: 0, waiters: [],
  plays: { strike: 0, spare: 0, turkey: 0 }, // lifetime firings (rig counter — back-to-back same-kind celebrations restart the clip without the overlay ever closing, so show/hide polling cannot count them)
  capBig: null, capWho: '', // v27: the live caption, painted into the monitor frame
  el(kind) { return kind === 'strike' ? $('#celebStrike') : kind === 'spare' ? $('#celebSpare') : $('#celebTurkey'); },
  ready(kind) { const v = this.el(kind); return !!v && !this.failed[kind] && v.readyState >= 2; },
  /* v23: a celebration owns the screen until the clip has played
     in FULL. active() is true from play() until the video's own
     'ended' (or the safety timer) — doThrow waits on onEnd instead
     of killing the clip. Joshua (2026-12-05): "It cuts the strike
     celebration off short" — the old flow hid the clip the moment
     the next throw started, and in a career game the rival's throw
     is auto-scheduled 0.75 game-seconds after your ball is scored,
     so your strike clip died ~half a second in. */
  active() { return this.kind !== null && performance.now() < this.endsAt; },
  onEnd(fn) { if (!this.active()) { fn(); return; } this.waiters.push(fn); },
  play(kind, big, who) {
    const v = this.el(kind);
    if (!v || this.failed[kind]) return false;
    this.plays[kind]++;
    this.hide();
    this.kind = kind;
    // v27: the caption rides INSIDE the monitor frame now —
    // painted onto the celebration canvas under the clip (see
    // paintCelebCaption + the tick relay). No DOM caption, no
    // camera swing: the celebration stays inside the monitor.
    this.capBig = big;
    this.capWho = who || '';
    v.classList.add('on');
    $('#celeb').classList.add('show');
    StageScreen.show(kind, v);
    try { v.currentTime = 0; } catch (e) { /* not seekable yet — plays from the top anyway */ }
    const p = v.play();
    // An AbortError here is benign — it means our own hide()/pause()
    // (a newer celebration, an exit) interrupted a still-pending
    // play(). Latching 'failed' on it would silence every later
    // celebration of this kind for the whole session — the bug the
    // v19 coverage rig caught (plays froze mid-game). Only a
    // genuine playback failure marks the clip failed.
    if (p && p.catch) p.catch(err => { if (!err || err.name !== 'AbortError') { this.failed[kind] = true; this.hide(); } });
    // The clip's own duration is the contract: 'ended' hides it the
    // moment it truly finishes; this timer is only a safety net for
    // a stalled element, and the 'playing' listener below re-arms
    // both from the video's own clock once playback really starts
    // (a cold seek can eat the first fraction of a second).
    const dur = isFinite(v.duration) && v.duration > 0 ? v.duration : 3.0;
    this.endsAt = performance.now() + dur * 1000 + 250;
    this.timer = setTimeout(() => this.hide(), dur * 1000 + 1500);
    return true;
  },
  hide() {
    jumboCam = false; // v25 (G): celebration over — the view returns to the aim/monitor framing
    clearTimeout(this.timer); this.timer = null; this.kind = null; this.endsAt = 0;
    const c = $('#celeb'); if (c) c.classList.remove('show');
    this.capBig = null; this.capWho = ''; // v27: caption lives on the canvas now
    StageScreen.hide();
    for (const id of ['#celebStrike', '#celebSpare', '#celebTurkey']) {
      const v = $(id); if (v) { v.classList.remove('on'); try { v.pause(); } catch (e) { /* noop */ } }
    }
    const w = this.waiters; this.waiters = [];
    for (const fn of w) { try { fn(); } catch (e) { /* a waiter never wedges the hide */ } }
  },
};
for (const [cid, ckind] of [['#celebStrike', 'strike'], ['#celebSpare', 'spare'], ['#celebTurkey', 'turkey']]) {
  const v = $(cid);
  if (!v) { Celeb.failed[ckind] = true; continue; }
  v.addEventListener('error', () => { Celeb.failed[ckind] = true; if (Celeb.kind === ckind) Celeb.hide(); }, true);
  v.addEventListener('ended', () => { if (Celeb.kind === ckind) Celeb.hide(); });
  // v23: once playback really starts, re-arm the end window from
  // the video's own clock, so a slow cold start cannot eat the tail.
  v.addEventListener('playing', () => {
    if (Celeb.kind !== ckind || !isFinite(v.duration) || v.duration <= 0) return;
    const rem = Math.max(0, v.duration - v.currentTime) * 1000;
    Celeb.endsAt = performance.now() + rem + 250;
    clearTimeout(Celeb.timer);
    Celeb.timer = setTimeout(() => Celeb.hide(), rem + 1500);
  });
  try { v.load(); } catch (e) { /* preload attribute already asks */ }
}

/* v25 (U, Joshua 2026-12-06): the throw-calibration feature that
   lived here (v20, the Advanced room) is REMOVED entirely — no
   sessions, no per-player profiles, no bias corrections on throws.
   Old device saves may still carry an inert data field from it;
   nothing reads it. The throw path is the pure base mapping. */
let lastParsed = null;        // parse of the latest human gesture (consumed by doThrow)
let lastThrowRec = null;      // {slot, mode, parsed, params, deckX} of the latest human throw
let deckCrossX = null;        // ball x where the live throw crosses the head pin
/* Whose throws are on the lane right now: in local 2P the 'ai'
   side is player 2; everywhere else a human throw is player 1's. */
function throwSlot() { return mode === 'local2' ? (turn === 'you' ? 1 : 2) : 1; }

function soFarOf(side) { return side.frames ? L.scoreSoFarN(side.rolls, side.frames) : L.scoreSoFar5(side.rolls); }
function gameOf(side) { return side.frames ? L.scoreGameN(side.rolls, side.frames) : L.scoreGame5(side.rolls); }
/* Rebuild the scoreboard grid for a match of nFrames frames (5 for
   career/practice, 10 for local 2-player). Same ids the renderers use. */
function buildScoreboard(nFrames) {
  const t = $('#scoreTable');
  let head = '<tr><th></th>';
  for (let f = 1; f <= nFrames; f++) head += `<th>FRAME ${f}</th>`;
  head += '</tr>';
  const row = (cls, nameHtml) => {
    let r = `<tr class="${cls}"><td class="name">${nameHtml}</td>`;
    for (let f = 0; f < nFrames; f++) r += `<td data-f="${f}"><div class="rolls"></div><div class="cum"></div></td>`;
    return r + '</tr>';
  };
  t.innerHTML = head
    + row('me', '<span id="meName">YOU</span><small id="myTier">ROOKIE</small>')
    + row('ai', '<span id="aiName">—</span><small id="aiTitle">PRACTICE</small>');
  t.classList.toggle('f10', nFrames > 5);
}
function rollMarks(rolls, frameIdx, side) {
  // display marks for one frame from the flat roll list
  const last = (side.frames || 5) - 1;
  const scored = soFarOf(side);
  const fr = scored.frames[frameIdx];
  if (!fr || !fr.rolls.length) return '';
  const r = fr.rolls;
  const rackOf = idx => { // pins available to roll idx within this frame (last frame resets)
    if (frameIdx < last) return idx === 0 ? 10 : 10 - r[0];
    if (idx === 0) return 10;
    if (r[0] === 10) return idx === 1 ? 10 : (r[1] === 10 ? 10 : 10 - r[1]);
    return idx === 1 ? 10 - r[0] : 10;
  };
  return r.map((v, i) => {
    if (v === 0) return '–';
    if (v === rackOf(i)) {
      if (i === 0) return 'X';
      // a full clear on a later ball of the last frame after a strike is a strike too
      if (frameIdx === last && (r[0] === 10) && (i === 1 || r[1] === 10)) return 'X';
      return '/';
    }
    return String(v);
  }).join(' ');
}
function refreshScore() {
  const rows = { you: $('#scoreTable tr.me'), ai: $('#scoreTable tr.ai') };
  for (const who of ['you', 'ai']) {
    const side = sides ? sides[who] : null;
    const cells = rows[who].querySelectorAll('td[data-f]');
    cells.forEach((td, f) => {
      td.querySelector('.rolls').textContent = side ? rollMarks(null, f, side) : '';
      const sc = side ? soFarOf(side) : null;
      td.querySelector('.cum').textContent = sc && sc.frames[f] && sc.frames[f].cum !== null ? sc.frames[f].cum : '';
      td.classList.toggle('cur', !!side && !side.done && side.frame === f && turn === who && phase !== 'over');
    });
  }
  if (mode === 'local2') {
    $('#meName').textContent = p1Name;
    $('#myTier').textContent = 'PLAYER 1';
    $('#aiName').textContent = p2Name;
    $('#aiTitle').textContent = 'PLAYER 2';
  } else {
    $('#meName').textContent = save.p1Char ? p1Name : 'YOU';
    $('#aiName').textContent = (mode === 'practice' || mode === 'solo') ? '—' : L.RIVALS[rivalIdx].name.toUpperCase();
    $('#aiTitle').textContent = mode === 'practice' ? 'PRACTICE' : mode === 'solo' ? 'SOLO' : L.RIVALS[rivalIdx].title.toUpperCase();
    $('#myTier').textContent = L.leagueTier(save.trophies).toUpperCase();
  }
  drawHangScore(); // v24: the hanging monitor mirrors every refresh
}
function refreshTop() {
  $('#chips').textContent = save.chips;
  $('#trophies').textContent = save.trophies;
}
const PIN_GRID = [7, 8, 9, 10, 4, 5, 6, null, 2, 3, null, null, 1, null, null, null];
function refreshPinDots() {
  const wrap = $('#pinDots');
  if (!wrap.children.length) {
    for (const n of PIN_GRID) {
      const i = document.createElement('i');
      if (n === null) i.className = 'sp';
      else i.dataset.pin = n;
      wrap.appendChild(i);
    }
  }
  const standing = new Set(sides ? curSide().standing : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  if (throwState) for (const p of throwState.pins) if (p.down) standing.delete(p.n);
  wrap.querySelectorAll('i[data-pin]').forEach(i => {
    i.classList.toggle('off', !standing.has(+i.dataset.pin));
  });
}
let skullOrb = null;
function skullOrbURL() {
  // v24: the flagship's picker orb — a little glass ball with the
  // skull showing through, painted once on a 96px canvas.
  if (skullOrb) return skullOrb;
  const c = document.createElement('canvas'); c.width = c.height = 96;
  const g = c.getContext('2d');
  const rg = g.createRadialGradient(34, 28, 4, 48, 48, 48);
  rg.addColorStop(0, 'rgba(255,255,255,0.95)'); rg.addColorStop(0.35, 'rgba(190,205,218,0.55)');
  rg.addColorStop(0.8, 'rgba(120,140,160,0.35)'); rg.addColorStop(1, 'rgba(70,85,100,0.5)');
  g.fillStyle = rg; g.beginPath(); g.arc(48, 48, 46, 0, 7); g.fill();
  g.fillStyle = '#ece3cb';
  g.beginPath(); g.arc(48, 42, 17, 0, 7); g.fill();
  g.fillRect(39, 52, 18, 11);
  g.fillStyle = '#0a0a0a';
  g.beginPath(); g.arc(41.5, 43, 4.4, 0, 7); g.fill();
  g.beginPath(); g.arc(54.5, 43, 4.4, 0, 7); g.fill();
  g.beginPath(); g.moveTo(48, 49); g.lineTo(45.5, 54); g.lineTo(50.5, 54); g.closePath(); g.fill();
  g.fillRect(43, 58, 2, 5); g.fillRect(47, 58, 2, 5); g.fillRect(51, 58, 2, 5);
  g.fillStyle = 'rgba(255,255,255,0.5)';
  g.beginPath(); g.ellipse(34, 26, 13, 7, -0.6, 0, 7); g.fill();
  skullOrb = c.toDataURL();
  return skullOrb;
}
function orbStyle(ball) {
  const s = displaySkin(ball);
  // v24: the Skull King orb shows the skull through the glass.
  if (ball.id === 'skull-king') return `background: url(${skullOrbURL()}) center/cover no-repeat;`;
  // Galaxy Chrome wears the full colour mix even as a flat orb.
  if (ball.id === 'galaxy-chrome') return 'background: radial-gradient(circle at 32% 28%, #ffffffcc 0%, #38b6ff 16%, #9d6bff 36%, #ff4fd8 54%, #39d353 72%, #0b0d14 96%), #0b0d14;';
  return `background: radial-gradient(circle at 32% 28%, #ffffffcc 0%, ${s.glow} 12%, ${s.swirl} 42%, ${s.base} 78%, #00000088 100%), ${s.base};`;
}
function refreshDeck() {
  const bid = activeBallId();
  const def = L.BALL_BY_ID[bid];
  const st = L.ballStatsAt(def, save.balls[bid].level);
  $('#curOrb').setAttribute('style', orbStyle(def));
  $('#ballName').textContent = def.name;
  $('#ballType').textContent = `${def.type.toUpperCase()} · Lv ${save.balls[bid].level}`;
  $('#ballStats').textContent = `PWR ${st.power.toFixed(0)} · SPN ${st.spin.toFixed(0)} · ACC ${st.accuracy.toFixed(0)} · CTL ${st.control.toFixed(0)}`;
  const bag = $('#bagRow'); bag.innerHTML = '';
  for (const b of L.BALLS) {
    if (!save.balls[b.id].owned || b.id === bid) continue;
    const o = document.createElement('div');
    o.className = 'orb'; o.style.cssText = orbStyle(b) + 'width:34px;height:34px;';
    o.title = b.name;
    o.addEventListener('click', () => { selectBall(b.id); AudioX.ui(); });
    bag.appendChild(o);
  }
}
function selectBall(id) {
  if (!save.balls[id] || !save.balls[id].owned) return;
  if (mode === 'local2' && turn === 'ai') p2BallId = id; else curBallId = id;
  setBallSkin(L.BALL_BY_ID[id]);
  refreshDeck();
  if ($('#setupScreen').classList.contains('open')) renderSetupBalls();
}

/* ================= pins: view sync ================= */
function resetPinViews(standingNums) {
  sweatOff(); // v25 (H): a reset never leaves a stray bead behind
  const pos = L.rackPositions();
  for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) {
    const v = pinViews[n];
    const on = standingNums.includes(n);
    v.grp.visible = on;
    v.mode = 'stand'; v.fallT = 0;
    v.pivot.rotation.set(0, 0, 0);
    v.grp.rotation.set(0, 0, 0);
    v.grp.position.set(pos[n][0], 0, pos[n][1]);
    v.mesh.material.opacity = 1; v.mesh.material.transparent = false;
  }
}
function pinFallStart(p) {
  const v = pinViews[p.n];
  if (!v || v.mode !== 'stand') return;
  const sp = Math.hypot(p.vx, p.vz);
  const dir = sp > 0.05 ? Math.atan2(p.vx, p.vz) : Math.atan2(p.x - p.ox, p.z - p.oz);
  v.grp.rotation.y = dir;
  v.mode = 'falling'; v.fallT = 0;
  /* v29 (Joshua 2026-12-08 12:48 CT): the fall renders the blow the
     pin actually took — rotation comes from the sim's contact spin
     (p.spin, imparted by ball and pin contacts), slide and hop from
     its launch velocity. The v26 drama-strike multipliers are GONE:
     on a strike the pins no longer get a synchronized cosmetic
     boost — the explosion reads because the physics scattered them,
     and the drama lives in the slow roll-up (dramaTimeScale), which
     is timing, not a physics shortcut. */
  v.spinV = Math.max(-5, Math.min(5, (p.spin || 0) * 0.5));
  v.svX = p.vx * 0.55; v.svZ = p.vz * 0.55;
  v.hop = Math.min(0.5, sp * 0.10); v.hopT = 0;
  v.fallRate = 3.6 + Math.min(1.8, sp * 0.45);
}
function tickPins(dt) {
  for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) {
    const v = pinViews[n];
    if (!v.grp.visible) continue;
    if (v.mode === 'falling') {
      v.fallT += dt * (v.fallRate || 3.4);
      const k = Math.min(1, v.fallT);
      const ease = 1 - Math.pow(1 - k, 3);
      let tilt = ease * 1.92 - Math.sin(k * Math.PI) * 0.05;
      if (k > 0.72) tilt -= Math.sin((k - 0.72) / 0.28 * Math.PI) * 0.09; // the settle bounce
      v.pivot.rotation.x = tilt;
      v.grp.rotation.y += v.spinV * dt * (1 - k * 0.6);
      if (v.hop > 0) { // launched pins leave the deck for a beat
        v.hopT += dt;
        v.grp.position.y = Math.max(0, v.hop * v.hopT - 2.6 * v.hopT * v.hopT);
      }
      if (throwState) {
        const p = throwState.pins.find(q => q.n === n);
        if (p) {
          // slide in the pin's local frame: grp is yawed, physics is world
          const c = Math.cos(-v.grp.rotation.y), s = Math.sin(-v.grp.rotation.y);
          const wx = p.x, wz = p.z;
          v.grp.position.x = wx; v.grp.position.z = wz;
        }
      } else if (v.svX || v.svZ) {
        // the sim has let go — the pin still carries its launch:
        // slide with friction, drop into the pit at the back
        v.grp.position.x += v.svX * dt;
        v.grp.position.z += v.svZ * dt;
        const damp = Math.exp(-2.4 * dt);
        v.svX *= damp; v.svZ *= damp;
        if (Math.abs(v.svX) < 0.02) v.svX = 0;
        if (Math.abs(v.svZ) < 0.02) v.svZ = 0;
        v.grp.position.x = Math.max(-1.6, Math.min(1.6, v.grp.position.x));
        v.grp.position.z = Math.min(20.55, v.grp.position.z);
        if (v.grp.position.z > 20.3 && v.hopT > 0.6) v.grp.position.y = Math.max(-0.15, v.grp.position.y - dt * 0.3);
      }
      if (k >= 1) { v.mode = 'down'; v.pivot.rotation.z = ((n * 37) % 9 - 4) * 0.014; }
    } else if (v.mode === 'wobble') {
      // the near-strike teeter: two rocking axes at incommensurate
      // rates, amplitude swelling then settling — a pin that can't
      // decide. Envelope peaks mid-beat at ~11 degrees.
      v.wobT += dt;
      const k = Math.min(1, v.wobT / WOBBLE_SECONDS);
      const amp = 0.04 + 0.15 * Math.sin(k * Math.PI);
      v.pivot.rotation.x = Math.sin(v.wobT * 11.0) * amp;
      v.pivot.rotation.z = Math.cos(v.wobT * 8.35) * amp * 0.85;
      // v25 (H): the bead swells on the brow, then slides down the face
      if (sweatBead.visible && sweatBead.parent === v.pivot) {
        const s = Math.min(1, v.wobT / 0.35) * (0.85 + 0.3 * k);
        sweatBead.scale.set(0.85 * s, 1.3 * s, 0.85 * s);
        const by = 0.302 - 0.052 * k;
        sweatBead.position.set(0.016 + Math.sin(v.wobT * 11.0) * 0.0025, by, -(pinRadiusAt(by) + 0.006));
      }
    } else if (v.mode === 'wobbleback') {
      const d = Math.max(0, 1 - dt * 9);
      v.pivot.rotation.x *= d; v.pivot.rotation.z *= d;
      if (Math.abs(v.pivot.rotation.x) < 0.002 && Math.abs(v.pivot.rotation.z) < 0.002) { v.pivot.rotation.set(0, 0, 0); v.mode = 'stand'; }
    } else if (v.mode === 'clear') {
      // v25: no machine — dead wood just lifts a touch and fades
      // out fast, gone in about a third of a second
      v.grp.position.y += dt * 0.35;
      v.mesh.material.transparent = true;
      v.mesh.material.opacity = Math.max(0, v.mesh.material.opacity - dt * 4.5); // v25 (W): faster fade-out
      if (v.mesh.material.opacity <= 0) { v.grp.visible = false; v.mode = 'gone'; }
    }
  }
}

/* ================= camera ================= */
const camPos = new THREE.Vector3(0, 1.6, -3.4);
const camLook = new THREE.Vector3(0, 0.2, 10);
let camMode = 'menu';
let jumboCam = false; // v25 (G): true while a strike/turkey celebration owns the jumbotron
function tickCamera(dt) {
  const desired = new THREE.Vector3(), look = new THREE.Vector3();
  const b = throwState ? throwState.ball : null;
  if (jumboCam && Celeb.active()) {
    // v25 (G+V): the celebration swing — turn off the deck and pull
    // BACK so the whole jumbotron wall (picture-left, x +3.4) and
    // the celebration are in frame together while the clip plays;
    // it starts the same tick the result lands (V: no beats in
    // between). When the clip ends Celeb.hide() drops the flag and
    // the flow's own camMode (aim — monitor in frame) resumes.
    desired.set(-3.1, 2.9, 0.6);
    look.set(3.4, 1.7, 10.8);
  } else if (camMode === 'menu') {
    menuOrbit += dt * 0.11;
    desired.set(Math.sin(menuOrbit) * 1.7, 1.5 + Math.sin(menuOrbit * 0.7) * 0.25, -2.9 + Math.cos(menuOrbit) * 0.5);
    look.set(0, 0.3, 12);
  } else if (camMode === 'aim') {
    // v15 — the aim camera holds the lane centre instead of chasing
    // the stance (it used to sit at 0.85 * startX with the look
    // target at 0.35 * startX, which compounded the inverted drag
    // mapping fixed in the input handler and swung the whole view
    // on every stance change). The pins stay centred,
    // laneMetersPerPx is stable through a drag, and with the
    // screen-true input sign the ball tracks the finger 1:1.
    desired.set(0, 1.52, -2.5);
    look.set(0, 0.22, 9);
  } else if (camMode === 'chase' && b) {
    // TRUE FOLLOW CAM (Joshua, 2026-11-22: "a camera that follows the
    // ball down the alley just like the good ones"): one continuous
    // travel with the ball from release into the pin action — the
    // camera rides behind the ball the whole way, easing to a stop
    // just short of the deck while the ball crashes the rack. No cuts.
    // v19 CLOSE ROLL (Joshua, 2026-12-04 22:31 CT — "a closer up
    // shot of the ball rolling... a little more dramatic"): down
    // the lane the chase rides TIGHT — low (0.72) and close (1.65 m
    // back), the lane rushing past — then over the last stretch it
    // eases up and back to the classic framing (1.34 high, 2.7 m
    // back) so the pin action, and the wobble beat after it, play
    // in the open. Still one continuous travel, no cuts.
    // v24 (addendum 12): the follow stays CLOSE right behind the
    // ball all the way into the pins — it no longer pulls back at
    // the deck, so the impact (in its touch of slow motion) plays
    // big and near
    const deckK = Math.min(1, Math.max(0, (b.z - 13.0) / 5.5));
    const ez = deckK * deckK * (3 - 2 * deckK);
    const back = 1.65 + 0.35 * ez;
    const camZ = Math.min(b.z - back, 16.6);
    desired.set(b.x * 0.92, 0.72 + 0.23 * ez, camZ);
    look.set(b.x * 0.7, 0.16 + 0.04 * ez, Math.min(b.z + 2.6 + 1.3 * ez, 19.6));
  } else if (camMode === 'wobble' && wobbleCamTarget) {
    // THE WOBBLE SCENE (Joshua, 2026-12-04 22:41 CT): the near-
    // strike gets its own dramatic moment — the camera drops to
    // deck level and pushes in tight on the lone pin while it
    // teeters; the resolve (fall or steady) plays inside the scene.
    desired.set(wobbleCamTarget.x * 0.45, 0.34, wobbleCamTarget.z - 1.45);
    look.set(wobbleCamTarget.x, 0.17, wobbleCamTarget.z);
  } else if (camMode === 'scatter') {
    desired.set(1.05, 0.85, 16.1);
    look.set(-0.1, 0.22, 18.9);
  } else {
    desired.set(0, 1.52, -2.5);
    look.set(0, 0.25, 12);
  }
  const jumbo = jumboCam && Celeb.active();
  /* v26: the return to the aim camera snaps home faster when it has
     far to travel (back from the deck after a roll) — the last of the
     dead air between throws (Joshua 2026-12-06 19:04 CT). */
  const farFromAim = camMode === 'aim' && !jumbo && camPos.distanceTo(desired) > 2.5;
  const kp = 1 - Math.exp(-dt * (jumbo ? 4.2 : camMode === 'chase' ? 7.5 : camMode === 'wobble' ? 5.5 : farFromAim ? 8.5 : 4.6));
  const kl = 1 - Math.exp(-dt * (jumbo ? 5.0 : camMode === 'chase' ? 9 : camMode === 'wobble' ? 6.5 : farFromAim ? 9.5 : 5.2)); // v25 (W): brisker returns out of the deck scene
  camPos.lerp(desired, kp); camLook.lerp(look, kl);
  camera.position.copy(camPos);
  camera.lookAt(camLook);
}
function project(x, z) {
  const v = new THREE.Vector3(x, 0.1, z).project(camera);
  const r = canvas.getBoundingClientRect();
  return { x: (v.x * 0.5 + 0.5) * r.width + r.left, y: (-v.y * 0.5 + 0.5) * r.height + r.top };
}
/* v25 (T): the inverse of project() onto the LANE PLANE (y = 0) —
   the ray through a screen point meets the lane surface here.
   parseThrowWorld fits the throw line through these world points,
   so the read is perspective-free by construction. */
function unprojectToLane(sx, sy) {
  const r = canvas.getBoundingClientRect();
  const nx = ((sx - r.left) / r.width) * 2 - 1;
  const ny = -((sy - r.top) / r.height) * 2 + 1;
  const v = new THREE.Vector3(nx, ny, 0.5).unproject(camera);
  const dir = v.sub(camera.position).normalize();
  if (dir.y >= -0.02) return null; // ray at/above the horizon — no lane point
  const t = -camera.position.y / dir.y;
  const px = camera.position.x + dir.x * t;
  const pz = camera.position.z + dir.z * t;
  if (pz < -2 || pz > 30) return null; // behind the foul line or past the pit — not lane the finger can mean
  return { x: px, z: pz };
}

/* ================= input — the throw =================
   Bowling Crew's documented scheme: drag the ball to position · drag
   the lane to angle · pull back and hold (hook needle sweeps) · flick
   up to throw. Every sample is recorded (coalesced events unpacked);
   a tremor accumulator with a deadband keeps aim from ratcheting
   while positioning. 2026-12-03 touch-fidelity pass (Joshua: the
   ball "needs to be correct to your finger on the pad"): once the
   flick begins the aim freezes — the flick's lateral motion is read
   once, by parseThrow's release-half fit, and no longer also drags
   the start position/angle through the carry path; the hook needle
   is timed from the bottom of the backswing; the visible ball
   follows a ball-drag 1:1 instead of easing behind the finger. */
let gesture = null;
function laneMetersPerPx() {
  const a = project(-L.LANE.halfWidth, -0.4), b = project(L.LANE.halfWidth, -0.4);
  return L.LANE.width / Math.max(40, Math.abs(b.x - a.x));
}
/* v16 — the gesture machine is factored out of the pointer handlers
   so a genuine Touch Events path can drive the SAME machine when
   Pointer Events never arrive (some webviews/browsers deliver
   touch without usable pointer events; v15 listened to pointer
   only, and its QA dispatched synthetic PointerEvents straight at
   the canvas, so the real touch pipeline was never exercised —
   Joshua's phone was the first real test, and it failed). The
   pointer path stays primary: a pointerdown stamps lastPointerT,
   and the touch path stays dormant for any touch that a
   pointerdown just claimed. */
let lastPointerT = -1e9;
function gestureStart(x, y, t, id, src) {
  if (phase !== 'aim' || !humanTurn() || gesture) return false;
  const bp = project(aim.startX, -0.4);
  // v16 zone rule: POSITION is the generous default low on the
  // stage — a press lands in the position zone when it is on the
  // ball (78 px, as before) OR anywhere in the bottom band of the
  // stage (from 64 px above the ball's row down to the bottom
  // edge, full width). v15 made everything outside the 78 px
  // circle an ANGLE drag, so a thumb starting beside or below the
  // ball — the natural spots, worse with a case lip in the way —
  // turned the arrows a few degrees and never moved the ball at
  // all: "throwing the ball side to side... none of it" (Joshua,
  // 2026-12-04). Angle drags still live where they belong, up the
  // lane toward the pins.
  const zone = (Math.hypot(x - bp.x, y - bp.y) < 78 || y > bp.y - 64) ? 'ball' : 'lane';
  gesture = {
    id, src, zone, samples: [{ x, y, t }],
    armed: false, armT: 0, carry: 0, lastX: x, startY: y,
    deepY: y, mpp: laneMetersPerPx(), flicked: false,
  };
  return true;
}
function gestureMoveSample(x, y, t) {
  // Meters-per-pixel from the CURRENT camera, once per sample: the
  // cached press-time value goes stale while the aim camera is
  // still flying in (measured up to ~5% gain error).
  const mppNow = laneMetersPerPx();
  {
    gesture.samples.push({ x, y, t });
    const dx = x - gesture.lastX;
    gesture.lastX = x;
    if (!gesture.armed && y - gesture.startY > 10) {
      gesture.armed = true; gesture.armT = t;
    }
    if (y > gesture.deepY) gesture.deepY = y;
    // Once the flick has begun the aim is committed: lateral finger
    // motion from here is the THROW, read by parseThrow — it must not
    // ALSO drag the start position / set angle through the carry path.
    // (2026-12-03 audit: a diagonal flick used to slide the start
    // position up to +/-0.44 m AND add its angle on top.)
    // v15: the freeze engages only on a REAL flick — risen >20 px off
    // the bottom of the backswing AND rising at flick speed (>700
    // px/s averaged over the last ~40 ms of samples; a throw's rise
    // peaks at 2000+ px/s, a positioning slide rises at a few hundred
    // at most). The old rule froze on ANY 20 px rise, so a
    // positioning drag that dipped into a pull and came back up
    // stopped moving the ball mid-drag — the rest of the slide was
    // silently eaten (Joshua, 2026-12-04: left/right move "isn't
    // working correctly"). Once latched it stays latched for the
    // whole gesture, so a true flick can never re-open the stance.
    if (!gesture.flicked && gesture.armed && (gesture.deepY - y) > 20) {
      const sm = gesture.samples, cur = sm[sm.length - 1];
      let ref = sm[0];
      for (let i = sm.length - 1; i >= 0; i--) { ref = sm[i]; if (cur.t - ref.t >= 40) break; }
      const vRise = (ref.y - cur.y) / Math.max(20, cur.t - ref.t) * 1000;
      if (vRise > 700) gesture.flicked = true;
    }
    if (gesture.flicked) return;
    const deadband = gesture.armed ? 7 : 2;
    gesture.carry += dx;
    if (Math.abs(gesture.carry) > deadband) {
      const apply = gesture.carry - Math.sign(gesture.carry) * deadband;
      gesture.carry = Math.sign(gesture.carry) * deadband;
      if (gesture.zone === 'ball') {
        // SCREEN-TRUE mapping (v15 root-cause fix): the camera looks
        // down +z in a right-handed world, so world +x renders on
        // the LEFT of the screen. This line used to ADD the finger's
        // dx to startX, so dragging right slid the ball LEFT on
        // screen and vice versa — the "move your ball left and right
        // isn't working correctly" Joshua reported (2026-12-04;
        // proven on the rig: a 170 px screen-left drag parked the
        // ball at the screen's right edge). The finger now moves the
        // ball the way the finger moves: drag right, ball goes right.
        // v25 (T): the stance reaches the GUTTER CENTRES (+/-0.615) —
        // a player can line the ball up over either gutter and slide
        // it straight down the channel; the old +/-0.44 clamp kept
        // every stance on the lane boards
        aim.startX = Math.max(-0.615, Math.min(0.615, aim.startX - apply * mppNow));
      } else {
        // same screen-true sign for the lane (angle) drag: drag
        // right, the aim angles toward the right of the screen
        aim.angleDeg = Math.max(-9, Math.min(9, aim.angleDeg - apply * 0.03));
      }
    }
  }
}
function gestureEnd(x, y, t, id, src, cancelled) {
  if (!gesture || gesture.id !== id || gesture.src !== src) return;
  const g = gesture; gesture = null;
  $('#needleWrap').style.visibility = 'hidden';
  if (cancelled || phase !== 'aim' || !humanTurn()) return;
  g.samples.push({ x, y, t });
  const parsed = L.parseThrowWorld(g.samples, unprojectToLane);
  if (!parsed) return; // a drag, not a throw — ball stays lined up
  /* v18 THROW MODEL — the needle is gone. Through v17 the hook was
     read off a ~1 Hz timing needle (needleValue sampled at the
     bottom of the backswing): how long your pull-back and hold
     happened to take decided how much — and WHICH WAY — the ball
     curved, so the same flick bowled a different ball depending on
     sub-second timing. That lottery is the heart of "the controls
     are totally whack" (Joshua, 2026-12-04). The throw is now the
     flick itself:
       direction — where the flick points, SCREEN-TRUE (flick right,
         ball goes right; the old read was world-signed, mirrored
         against the screen-true drag v15 fixed — a flick toward
         the right side launched at the left);
       hook — how much the flick itself bends (parseThrow's
         curveDeg, through the same effectiveHook shaping the
         needle used, so ball spin stats still matter);
       a straight flick hooks ~0 at any pull speed, any hold time.
     (v25/T: launchStraighten no longer touches human throws and
     parseThrow reads the flick true — see the notes at the read.) */
  /* v25 (U): NO bias layer — calibration is removed, so nothing
     corrects the flick after the read. The values below are the
     pure base mapping (T/Claude: the fitted lane line). */
  let hook = 0;
  let curveDeg = parsed.curveDeg;
  if (curveDeg !== null && curveDeg !== undefined) {
    hook = L.effectiveHook(Math.max(-1, Math.min(1, curveDeg / 7)), curStats());
  }
  // v25 (T, Claude's mandated mapping): ONE mapping function for
  // the flick — its launch direction is the fitted world line's
  // angle (unprojected to the lane plane, PCA fit): the ball takes
  // the line the finger drew on the lane surface. No
  // launchStraighten, no deadzone, no gain. The player's pre-set
  // aim angle (the lane-drag arrows) adds as a plain offset, and
  // the stance (aim.startX) is the drag's, untouched by the flick
  // read. The old v16/v18 middle-forgiveness and the screen-space
  // fit are superseded.
  let angleDeg = Math.max(-9, Math.min(9, aim.angleDeg + parsed.angleDeg));
  lastParsed = { errDeg: parsed.errDeg, curveDeg: parsed.curveDeg, power: parsed.power, loft: parsed.loft, aimDeg: aim.angleDeg, startX: aim.startX };
  doThrow({
    startX: aim.startX,
    angleDeg,
    power: parsed.power, hook, loft: parsed.loft,
  });
}
/* ---- pointer path (primary) ---- */
canvas.addEventListener('pointerdown', e => {
  lastPointerT = performance.now();
  AudioX.ensure();
  if (skipWobble()) return; // v25 (W): a tap skips the wobble insert
  if (gestureStart(e.clientX, e.clientY, e.timeStamp, e.pointerId, 'pointer')) {
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
  }
});
canvas.addEventListener('pointermove', e => {
  if (!gesture || gesture.src !== 'pointer' || e.pointerId !== gesture.id) return;
  const evs = (e.getCoalescedEvents && e.getCoalescedEvents().length) ? e.getCoalescedEvents() : [e];
  for (const ev of evs) gestureMoveSample(ev.clientX, ev.clientY, ev.timeStamp);
});
canvas.addEventListener('pointerup', e => gestureEnd(e.clientX, e.clientY, e.timeStamp, e.pointerId, 'pointer', false));
canvas.addEventListener('pointercancel', e => gestureEnd(e.clientX, e.clientY, e.timeStamp, e.pointerId, 'pointer', true));
/* ---- touch path (fallback: drives the same machine when pointer
   events never arrive for a touch). Dormant whenever a pointerdown
   just claimed the touch, so the two paths can never double-drive
   one gesture. preventDefault only while the touch path owns the
   gesture — that is also what stops the browser from treating the
   drag as a scroll/zoom on engines that fall back this far. ---- */
canvas.addEventListener('touchstart', e => {
  if (performance.now() - lastPointerT < 250) return; // pointer path owns it
  if (skipWobble()) { e.preventDefault(); return; } // v25 (W): tap to skip the wobble insert
  const t = e.changedTouches[0];
  if (t && gestureStart(t.clientX, t.clientY, e.timeStamp, 'touch' + t.identifier, 'touch')) e.preventDefault();
}, { passive: false });
canvas.addEventListener('touchmove', e => {
  if (!gesture || gesture.src !== 'touch') return;
  const t = e.changedTouches[0];
  if (!t || gesture.id !== 'touch' + t.identifier) return;
  gestureMoveSample(t.clientX, t.clientY, e.timeStamp);
  e.preventDefault();
}, { passive: false });
canvas.addEventListener('touchend', e => {
  if (!gesture || gesture.src !== 'touch') return;
  const t = e.changedTouches[0];
  if (t) gestureEnd(t.clientX, t.clientY, e.timeStamp, 'touch' + t.identifier, 'touch', false);
});
canvas.addEventListener('touchcancel', e => {
  if (!gesture || gesture.src !== 'touch') return;
  const t = e.changedTouches[0];
  if (t) gestureEnd(t.clientX, t.clientY, e.timeStamp, 'touch' + t.identifier, 'touch', true);
});

/* ================= throwing & flow ================= */
/* v23: a throw that comes due while a celebration clip is still
   playing waits for the clip's true end instead of cutting it —
   the params are complete and self-contained, so holding them is
   safe. Cleared whenever the match context changes (exit, forfeit,
   new match) so a stale throw can never fire into the wrong game. */
let pendingThrow = null;
/* v24 characters in play: whose hand is on the ball this throw,
   and the stance handedness currently in force. */
function activeChar() {
  const id = (mode === 'local2' && turn === 'ai') ? p2CharId : p1CharId;
  return CHAR_BY_ID[id] || CHARACTERS[0];
}
let aimHand = 'R';
function flushPendingThrow() {
  const p = pendingThrow; pendingThrow = null;
  if (!p) return;
  if (phase !== 'aim' && phase !== 'aithrow') return; // the match moved on without it
  doThrow(p);
}
function doThrow(params) {
  if (Celeb.active()) { pendingThrow = params; Celeb.onEnd(flushPendingThrow); return; }
  // v24: the character's hand and style shape the shot itself —
  // a STRAIGHT thrower's ball rolls flat whatever the needle
  // said; a lefty SPIN thrower's hook breaks the other way.
  // (Career rivals throw their own way via aiStep — humanTurn()
  // is false for them.)
  if (humanTurn()) {
    const ch = activeChar();
    if (ch.style === 'straight') params = { ...params, hook: 0 };
    else if (ch.hand === 'L') params = { ...params, hook: -params.hook };
  }
  deckCrossX = null;
  if (humanTurn()) {
    // measurement record: the parse this throw came from, the
    // exact params createThrow is about to consume, and — filled
    // in by the physics loop — where the ball crosses the head
    // pin. Exposed to the QA rigs via CB3D.lastThrow.
    lastThrowRec = { slot: throwSlot(), mode, parsed: lastParsed, params: { ...params }, deckX: null };
  }
  lastParsed = null;
  const side = curSide();
  leaveBefore = side.standing.slice();
  const pins = L.makeRack(side.standing);
  throwState = L.createThrow(curBallDef(), curStats(), params, pins, 1.0);
  /* v26 (Joshua 2026-12-06 19:15 CT): the strike drama. On a human
     first ball at a fresh rack, pre-run the game's OWN physics on
     the exact launch params, so the prediction IS the result the
     live throw will produce — the drama can never contradict the
     score. Only a predicted strike earns the slow build; every
     other roll keeps the fast cycle. (v29: the physics is
     deterministic — no rng stream to snapshot — so the pre-sim is
     exact by construction.) */
  impactGameT = null;
  dramaStrike = false;
  if (humanTurn() && side.standing.length === 10 && atFreshRack(side, side.ball)) {
    const sim = L.createThrow(curBallDef(), curStats(), params, L.makeRack(side.standing), 1.0);
    for (let i = 0; i < 2400 && !sim.ball.done; i++) L.stepThrow(sim, 1 / 240);
    dramaStrike = L.pinsDown(sim).length === 10;
  }
  Buzz.reset();
  RealSfx.throwStart();
  phase = 'rolling';
  clockOn = false;
  $('#clockWrap').style.visibility = 'hidden';
  $('#angleStrip').style.visibility = 'hidden';
  $('#mph').style.visibility = 'visible';
  camMode = 'chase';
  ballGrp.visible = true;
  ballGrp.position.set(params.startX, L.LANE.ballR, -0.4);
  setHint('');
}
/* The hint is a one-liner pinned to the TOP of the stage (v11 fix —
   it used to sit across the bottom, in front of the ball controls).
   Full instructions live in the help screen; the ✕ dismisses the
   hint for good (persisted), and it never shows during a roll. */
function setHint(t) {
  const h = $('#hint');
  if (!t || save.hintOff) { h.classList.remove('show'); return; }
  h.querySelector('.txt').innerHTML = t;
  h.classList.add('show');
}
$('#hintX').addEventListener('click', () => {
  save.hintOff = true; persist();
  $('#hint').classList.remove('show');
  AudioX.ui();
});
const AIM_HINT = '<b>Drag</b> to line up · <b>flick up</b> to throw · <b>curve the flick</b> to hook';

function isSplitLeave(standing) {
  if (standing.length < 2 || standing.length > 6 || standing.includes(1)) return false;
  const pos = L.rackPositions();
  const xs = standing.map(n => pos[n][0]).sort((a, b) => a - b);
  for (let i = 1; i < xs.length; i++) if (xs[i] - xs[i - 1] > 0.5) return true;
  return false;
}

/* ================= the wobble pin (v19) =================
   Joshua (2026-12-04 22:29 CT): "When you almost get a strike, have
   that last pin wobble dramatically at the end. And sometimes
   actually fall." On a first ball at a full rack that leaves exactly
   ONE pin standing (the near-strike — never a split or a multi-pin
   leave), the survivor teeters on its base for ~1.3 s of suspense
   after the pins settle. The game's own luck decides the outcome
   (rand, the same source the AI bowls with — never player input):
   WOBBLE_FALL_CHANCE of wobbles end with the pin toppling, and then
   it COUNTS — finalizeThrow simply receives it as a tenth down pin,
   so it scores as a strike and the strike celebration fires exactly
   as for a clean strike. If it holds, the spare attempt proceeds
   normally. The beat never holds the flow longer than itself. */
const WOBBLE_SECONDS = 1.8; // v26 (Joshua 19:15 CT): the scene runs ~2s, tap-to-skip unchanged
/* v26 (Joshua 2026-12-06 19:15 CT): the wobble close-up is an
   OCCASIONAL treat — "every now and then" — not an every-time
   insert. When a lone pin is left standing after a first ball at a
   fresh rack, the scene fires about one time in three (this draw);
   the other times the throw finalizes straight away. The QA rig's
   wobbleForce bypasses the draw so the proof stays deterministic. */
const WOBBLE_SCENE_CHANCE = 0.35;
const WOBBLE_FALL_CHANCE = 0.2; // v29: one rate for every one-pin leave — the pocket-spare branch that used to raise it is gone with the pocket rule
let wobble = null;              // { n, t, willFall, st }
let wobbleCount = 0;            // lifetime wobble scenes (rig counter — phase polling at 6x speed can miss the window)
let wobbleForce = null;         // rig hook: 'fall' | 'hold' | null
let wobbleCamTarget = null;     // deck position the wobble scene frames
function atFreshRack(side, wasBall) {
  if (wasBall === 0) return true;
  if (side.frame < (side.frames || 5) - 1) return false;
  // last-frame racks reset after a strike ball or a completed spare
  const fr = side.frameRolls;
  if (fr.length && fr[fr.length - 1] === 10) return true;
  if (fr.length >= 2 && fr[fr.length - 2] < 10 && fr[fr.length - 2] + fr[fr.length - 1] === 10) return true;
  return false;
}
function maybeWobble(st) {
  const down = L.pinsDown(st);
  const side = curSide();
  if (down.length === 9 && leaveBefore.length === 10 && atFreshRack(side, side.ball)) {
    const p = st.pins.find(q => !q.down && !q.gone);
    const v = p ? pinViews[p.n] : null;
    if (p && v && v.mode === 'stand') {
      if (!wobbleForce && rand() >= WOBBLE_SCENE_CHANCE) { finalizeThrow(down); return; } // v26: not this time — the treat stays occasional
      phase = 'wobble';
      wobbleCount++;
      camMode = 'wobble'; // the dramatic close-up scene (tickCamera)
      wobble = { n: p.n, t: 0, st, willFall: wobbleForce ? wobbleForce === 'fall' : rand() < WOBBLE_FALL_CHANCE };
      wobbleCamTarget = { x: p.x, z: p.z };
      v.mode = 'wobble'; v.wobT = 0;
      sweatOn(v); // v25 (H): the bead appears as the close-up cuts in
      return;
    }
  }
  finalizeThrow(down);
}
/* v25 (W, Joshua 2026-12-06): TAP TO SKIP the wobble insert — a tap
   anywhere during the beat resolves it on the spot (the fall/hold
   outcome is unchanged; the follow-on settle shrinks to a blink). */
function skipWobble() {
  if (phase !== 'wobble' || !wobble) return false;
  resolveWobble();
  settleT = Math.min(settleT, 0.05);
  return true;
}
function resolveWobble() {
  const w = wobble; wobble = null;
  sweatOff(); // v25 (H): the beat is over either way — fall or hold
  const v = pinViews[w.n];
  const p = w.st.pins.find(q => q.n === w.n);
  if (w.willFall && p) {
    p.down = true; // it counts — the roll feeds as a strike
    if (v) { // tip over out of the lean it died with
      v.grp.rotation.y = Math.atan2(v.pivot.rotation.z, v.pivot.rotation.x) || 0.6;
      v.mode = 'falling'; v.fallT = 0.12; v.spinV = 1.4;
    }
    phase = 'settle'; settleT = 0.25; // let the fall read before the clear (v25 A: tightened)
    pendingAfterSettle = () => finalizeThrow(L.pinsDown(w.st));
  } else {
    if (v) v.mode = 'wobbleback';
    phase = 'settle'; settleT = 0.15;
    pendingAfterSettle = () => finalizeThrow(L.pinsDown(w.st));
  }
}

function finalizeThrow(downNums) {
  const side = curSide();
  const throwerName = mode === 'local2' ? (turn === 'you' ? p1Name : p2Name)
    : turn === 'you' ? p1Name : (mode === 'career' ? L.RIVALS[rivalIdx].name : p1Name);
  const wasBall = side.ball, frameIdx = side.frame;
  const fr = side.frameRolls.slice();
  const downCount = downNums.length;
  const strike = downCount === 10 && leaveBefore.length === 10;
  const spare = !strike && wasBall >= 1 && fr[0] < 10 && fr[0] + downCount === 10 &&
    (frameIdx < (side.frames || 5) - 1 || wasBall === 1);
  const splitPickup = !strike && !spare && wasBall >= 1 && isSplitLeave(leaveBefore) && downCount === leaveBefore.length;
  if (turn === 'you' && mode !== 'local2') {
    save.stats.totalPins += downCount;
    if (strike) { save.stats.strikes++; matchStats.strikes++; matchStats.run++; save.stats.bestStrikeRun = Math.max(save.stats.bestStrikeRun, matchStats.run); }
    else matchStats.run = 0;
    if (spare) { save.stats.spares++; matchStats.spares++; }
    if (splitPickup) { save.stats.splitPickups++; toast('SPLIT PICKUP! 🎳'); }
    matchStats.pins += downCount;
  }
  // v19 celebrations: per-player consecutive-strike streaks. Only
  // the throwing side's streak moves — any non-strike ball of theirs
  // resets it, and the other player's balls never touch it (in 2P,
  // P1's strikes and P2's strikes run on separate streaks). A streak
  // of exactly 3 is a TURKEY and gets the big clip; the clip replaces
  // the text banner for the moment.
  if (strike) streaks[turn]++; else streaks[turn] = 0;
  const isTurkey = strike && streaks[turn] === 3;
  // Joshua (2026-12-04 22:45 CT): celebrations on EVERY event, no
  // exceptions — every strike, turkey and spare, every frame
  // including the 10th, for BOTH players (the career rival's events
  // celebrate too; the caption names whoever threw it). No
  // sampling, no first-time-only, no cooldowns.
  let clipped = false;
  if (isTurkey) clipped = Celeb.play('turkey', 'TURKEY!', throwerName);
  else if (strike) clipped = Celeb.play('strike', 'STRIKE!', throwerName);
  else if (spare) clipped = Celeb.play('spare', 'SPARE!', throwerName);
  if (strike) { if (!clipped) banner('STRIKE!', mode === 'local2' ? (turn === 'you' ? p1Name : p2Name) : (turn === 'you' ? '' : `${L.RIVALS[rivalIdx].name} strikes`), 1300); AudioX.strike(); }
  else if (spare) { if (!clipped) banner('SPARE!', '', 1100); AudioX.spare(); }
  else if (downCount === 0) banner('MISS', '', 800);
  // the billboard over the pins calls it too — same moment, real state
  if (strike) setLiveEvent(`${throwerName} — STRIKE!`);
  else if (spare) setLiveEvent(`${throwerName} — SPARE!`);
  else if (splitPickup) setLiveEvent(`${throwerName} — SPLIT PICKUP!`);
  else if (downCount === 0) setLiveEvent(`${throwerName} — MISS`);

  const ev = side.frames ? L.feedRollN(side, downNums) : L.feedRoll(side, downNums);
  throwState = null;
  $('#mph').style.visibility = 'hidden';
  refreshScore(); refreshPinDots(); persist();
  // v25: no machine — the fallen pins clear fast and the next
  // rack is simply set (see setPinsAfterThrow). The flow below is
  // held only for that half-second clear.
  const targetStanding = curSide().standing.slice();
  const proceed = () => {
    if (ev.matchEnded || side.done) {
      const other = turn === 'you' ? sides.ai : sides.you;
      if (mode === 'practice' || mode === 'solo' || other.done) { schedule(0.9, endMatch); phase = 'settle'; return; }
      turn = turn === 'you' ? 'ai' : 'you';
      beginTurn();
      return;
    }
    if (ev.frameEnded) {
      if (mode === 'practice' || mode === 'solo') { beginTurn(); return; }
      turn = turn === 'you' ? 'ai' : 'you';
      beginTurn();
      return;
    }
    // same side, next ball
    if (humanTurn()) beginAim();
    else { phase = 'aithrow'; schedule(0.65, aiStep); }
  };
  const anyDown = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].some(n => { const v = pinViews[n]; return v.grp.visible && v.mode !== 'stand'; });
  const curStanding = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].filter(n => { const v = pinViews[n]; return v.grp.visible && v.mode === 'stand'; }).length;
  const needRack = ev.frameEnded || ev.matchEnded || (targetStanding.length === 10 && curStanding < 10);
  if (needRack) { phase = 'settle'; setPinsAfterThrow(targetStanding, true, proceed); }
  else if (anyDown) { phase = 'settle'; setPinsAfterThrow(targetStanding, false, proceed); }
  else proceed();
}

function beginTurn() {
  RealSfx.ambStart();
  refreshScore(); refreshLive();
  if (mode === 'local2') {
    setBallSkin(L.BALL_BY_ID[activeBallId()]);
    banner(turn === 'you' ? p1Name : p2Name, `Frame ${curSide().frame + 1} of 10`, 900);
    beginAim();
    return;
  }
  if (turn === 'you') {
    setBallSkin(L.BALL_BY_ID[curBallId]);
    banner('YOUR THROW', `Frame ${curSide().frame + 1}`, 800);
    beginAim();
  } else {
    setBallSkin(L.BALL_BY_ID['chrome-comet']);
    banner(`${L.RIVALS[rivalIdx].name.toUpperCase()}`, `Frame ${curSide().frame + 1}`, 800);
    phase = 'aithrow';
    schedule(0.75, aiStep);
  }
}
function beginAim() {
  phase = 'aim';
  refreshExit();
  // v24: a lefty's stance mirrors — when the throwing hand
  // changes, the stance and aim line flip sides with it
  {
    const ch = activeChar();
    if (ch.hand !== aimHand) { aim.startX = -aim.startX; aim.angleDeg = -aim.angleDeg; aimHand = ch.hand; }
  }
  camMode = 'aim';
  clockLeft = 20; clockOn = true;
  $('#clockWrap').style.visibility = 'visible';
  $('#angleStrip').style.visibility = 'visible';
  ballGrp.visible = true;
  ballGrp.position.set(aim.startX, L.LANE.ballR, -0.4);
  $('#turnTag').textContent = mode === 'local2' ? `${turn === 'you' ? p1Name : p2Name} · FRAME ${curSide().frame + 1} · BALL ${curSide().ball + 1}` : mode === 'practice' ? `PRACTICE · FRAME ${curSide().frame + 1}` : mode === 'solo' ? `${p1Name} · FRAME ${curSide().frame + 1} · BALL ${curSide().ball + 1}` : `FRAME ${curSide().frame + 1} · BALL ${curSide().ball + 1}`;
  refreshLive();
  setHint(''); // v25 (D): no instruction strip across the lane during play
  refreshPinDots();
}
function aiStep() {
  if (phase !== 'aithrow' || !sides || sides.ai.done) return;
  const side = sides.ai;
  const pins = L.makeRack(side.standing);
  const params = L.aiChooseParams(L.RIVALS[rivalIdx], pins, side.ball === 0, rand);
  // v15: the AI's stance is its own — it used to overwrite aim.startX
  // here, so the player started every one of their turns standing
  // wherever the AI had just stood and had to re-drag from there.
  // doThrow takes params directly; the player's stance now survives
  // the AI's turn untouched.
  doThrow(params);
}
function forfeitThrow() {
  pendingThrow = null; // v23: a held throw dies with the forfeited one
  gesture = null;
  $('#needleWrap').style.visibility = 'hidden';
  banner('TOO SLOW', 'The shot clock ate that throw', 1200);
  leaveBefore = curSide().standing.slice();
  phase = 'settle'; settleT = 0.5;
  pendingAfterSettle = () => finalizeThrow([]);
}

let matchStats = { strikes: 0, spares: 0, pins: 0, run: 0 };
/* v19: consecutive-strike streak per side ('you' / 'ai' — in local
   2P, 'ai' is player 2). Reset at every match start via resetLive. */
let streaks = { you: 0, ai: 0 };
function startMatch(idx, practice) {
  mode = practice ? 'practice' : 'career';
  rivalIdx = practice ? 0 : Math.max(0, Math.min(L.RIVALS.length - 1, idx));
  // v24 (Joshua): every match is a FULL game now — ten frames,
  // standard 10th-frame rules (the N-frame engine local 2P and
  // solo already run on).
  sides = { you: L.newSideN(matchFrames()), ai: L.newSideN(matchFrames()) };
  turn = 'you';
  matchStats = { strikes: 0, spares: 0, pins: 0, run: 0 };
  aiQueue = [];
  pendingThrow = null;
  resetLive();
  buildScoreboard(matchFrames());
  resetPinViews([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  refreshScore(); refreshTop();
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('open'));
  if (practice) { banner('PRACTICE', matchFrames() + ' frames, just you and the pins', 1300); $('#turnTag').textContent = 'PRACTICE'; }
  else banner(`VS ${L.RIVALS[rivalIdx].name.toUpperCase()}`, L.RIVALS[rivalIdx].title, 1500);
  beginAim();
  $('#playBtn').disabled = true; $('#practiceBtn').disabled = true;
}
/* Local 2-player: two humans, one phone, a full ten frames each.
   sides.ai is PLAYER 2 (human — see humanTurn/activeBallId). No
   career booking: no chips, trophies, ladder or missions — just the
   game. Players bowl alternate frames, standard bowling scoring. */
function startLocal2() {
  mode = 'local2';
  rivalIdx = 0;
  sides = { you: L.newSideN(matchFrames()), ai: L.newSideN(matchFrames()) };
  turn = 'you';
  matchStats = { strikes: 0, spares: 0, pins: 0, run: 0 };
  aiQueue = [];
  pendingThrow = null;
  resetLive();
  buildScoreboard(matchFrames());
  resetPinViews([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  refreshScore(); refreshTop(); refreshDeck();
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('open'));
  $('#playBtn').disabled = true; $('#practiceBtn').disabled = true;
  beginTurn();
}
/* Solo game (v14 fix): the wizard's 1 PLAYER pick means ONE bowler.
   Through v13 that pick started a career match against a house pro
   who bowled every other frame — the pick only chose "vs computer"
   over "two humans", never a one-bowler game, so 1 PLAYER still
   played as two bowlers (Joshua's live-test catch, 2026-12-04).
   Solo honors the pick literally: one side, one row on the card,
   every frame yours, results yours alone. Career ladder fights
   still start from the CAREER screen via startMatch.
   v19 (Joshua, 2026-12-04 22:39 CT: "allow it to play all 10
   frames"): solo is now a FULL ten-frame game on the N-frame
   machine — the 10th plays by real rules (strike = two extra
   balls, spare = one, fresh racks where the rules call for them),
   exactly like the 2-player game. (v24, Joshua 2026-12-05:
   career ladder matches and practice are full ten-frame games
   too — every mode bowls the full game now.) */
function startSolo() {
  mode = 'solo';
  rivalIdx = 0;
  sides = { you: L.newSideN(matchFrames()), ai: L.newSideN(matchFrames()) };
  turn = 'you';
  matchStats = { strikes: 0, spares: 0, pins: 0, run: 0 };
  aiQueue = [];
  pendingThrow = null;
  resetLive();
  buildScoreboard(matchFrames());
  const aiRow = document.querySelector('#scoreTable tr.ai');
  if (aiRow) aiRow.style.display = 'none';
  resetPinViews([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  refreshScore(); refreshTop();
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('open'));
  banner(p1Name, 'Solo game — ' + matchFrames() + ' frames, just you and the pins', 1500);
  beginAim();
  $('#playBtn').disabled = true; $('#practiceBtn').disabled = true;
}
const escHtml = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function endLocal2() {
  const a = L.scoreGameN(sides.you.rolls, 10).total;
  const b = L.scoreGameN(sides.ai.rolls, 10).total;
  const rows = [];
  rows.push(`<div class="kv"><span>${escHtml(p1Name)}</span><b>${a}</b></div>`);
  rows.push(`<div class="kv"><span>${escHtml(p2Name)}</span><b>${b}</b></div>`);
  rows.push(`<div class="kv"><span>Frames</span><b>10</b></div>`);
  // v18: a finished 2P game earns ball cards too (both bowlers'
  // pins count — it's one phone, one rack to unlock).
  const pinsBoth = sides.you.rolls.reduce((s, r) => s + r, 0) + sides.ai.rolls.reduce((s, r) => s + r, 0);
  awardPlayCards(Math.floor(pinsBoth / 75), rows, 'pins + game');
  setLiveFinal(`${p1Name} ${a} — ${b} ${p2Name}`, a === b ? 'DEAD EVEN' : `${a > b ? p1Name : p2Name} WINS!`);
  $('#resTitle').textContent = a === b ? 'DEAD EVEN' : `${a > b ? p1Name : p2Name} WINS!`;
  $('#resSub').textContent = a === b ? 'Ten frames and nothing between you — run it back.' : 'Ten frames · same lane · no excuses.';
  $('#resRows').innerHTML = rows.join('');
  $('#resultsScreen').classList.add('open');
  $('#playBtn').disabled = false; $('#practiceBtn').disabled = false;
  refreshScore(); persist();
}
function applyCards(ballId, count) {
  const rec = save.balls[ballId];
  rec.cards += count;
  let unlocked = false;
  if (!rec.owned && rec.cards >= L.unlockCost(L.BALL_BY_ID[ballId])) { rec.owned = true; unlocked = true; }
  return unlocked;
}
/* v18: PLAYING earns ball cards in every mode (Joshua: "you have
   to earn better balls... lock a lot of the balls"). Each strike
   pays a card and finishing the game pays one more; cards pour
   into the next locked balls in rack order (cheapest tier first),
   and the results card shows exactly where they went. Career
   ladder case prizes stay as they were, on top of this. */
function awardPlayCards(strikes, rows, label) {
  const earned = Math.max(1, (strikes || 0) + 1);
  let n = earned;
  const got = [];
  for (const b of L.BALLS) {
    if (n <= 0) break;
    const rec = save.balls[b.id];
    if (rec.owned) continue;
    const give = Math.min(L.unlockCost(b) - rec.cards, n);
    if (give <= 0) continue;
    const un = applyCards(b.id, give);
    n -= give;
    got.push(`${b.name} ${rec.cards}/${L.unlockCost(b)}${un ? ' — UNLOCKED!' : ''}`);
  }
  rows.push(`<div class="kv"><span>🎴 Cards earned</span><b>+${earned} (${label})</b></div>`);
  for (const g of got) rows.push(`<div class="kv"><span>Card progress</span><b>${g}</b></div>`);
  persist();
}
function endMatch() {
  phase = 'over';
  refreshExit();
  clockOn = false;
  $('#clockWrap').style.visibility = 'hidden';
  if (mode === 'local2') { endLocal2(); return; }
  const youTotal = gameOf(sides.you).total; // dispatches 5- vs 10-frame by the side (v19: solo is 10)
  const aiTotal = (mode === 'practice' || mode === 'solo') ? null : gameOf(sides.ai).total;
  save.stats.matches++;
  save.stats.bestScore = Math.max(save.stats.bestScore, youTotal);
  const rows = [];
  rows.push(`<div class="kv"><span>Your score</span><b>${youTotal}</b></div>`);
  let title, sub = '';
  if (mode === 'practice') {
    title = 'PRACTICE DONE';
    sub = `Best score: ${save.stats.bestScore}`;
    save.chips += 10; rows.push(`<div class="kv"><span>Practice chips</span><b>+10</b></div>`);
  } else if (mode === 'solo') {
    title = 'GAME OVER';
    sub = `Best score: ${save.stats.bestScore}`;
    save.chips += 10; rows.push(`<div class="kv"><span>Solo chips</span><b>+10</b></div>`);
    rows.push(`<div class="kv"><span>Strikes</span><b>${matchStats.strikes}</b></div>`);
    rows.push(`<div class="kv"><span>Spares</span><b>${matchStats.spares}</b></div>`);
  } else {
    rows.push(`<div class="kv"><span>${L.RIVALS[rivalIdx].name}</span><b>${aiTotal}</b></div>`);
    const win = youTotal > aiTotal, push = youTotal === aiTotal;
    title = win ? 'YOU WIN!' : push ? 'PUSH — DEAD EVEN' : 'HOUSE TAKES IT';
    sub = win ? `${L.RIVALS[rivalIdx].name} is beaten` : push ? 'Nobody blinks. Run it back.' : `${L.RIVALS[rivalIdx].name} holds the house`;
    if (win) save.stats.wins++;
    const chips = win ? 60 : push ? 30 : 15;
    save.chips += chips;
    rows.push(`<div class="kv"><span>Chips</span><b>+${chips}</b></div>`);
    const td = push ? 0 : L.trophyDelta(win, rivalIdx);
    save.trophies = Math.max(0, save.trophies + td);
    rows.push(`<div class="kv"><span>Trophies</span><b>${td >= 0 ? '+' : ''}${td} (now ${save.trophies} · ${L.leagueTier(save.trophies)})</b></div>`);
    if (win && rivalIdx === save.ladder && !save.beaten[rivalIdx]) {
      save.beaten[rivalIdx] = true; save.ladder = Math.min(L.RIVALS.length, save.ladder + 1);
      const prize = L.openCase(rand);
      save.chips += prize.chips;
      const unlocked = applyCards(prize.cards.ballId, prize.cards.count);
      rows.push(`<div class="kv"><span>🏆 Ladder case</span><b>+${prize.chips} chips</b></div>`);
      rows.push(`<div class="kv"><span>Cards</span><b>+${prize.cards.count} ${L.BALL_BY_ID[prize.cards.ballId].name}${unlocked ? ' — UNLOCKED!' : ''}</b></div>`);
      if (save.ladder < L.RIVALS.length) rows.push(`<div class="kv"><span>Next up</span><b>${L.RIVALS[save.ladder].name}</b></div>`);
      else rows.push(`<div class="kv"><span>Ladder</span><b>COMPLETE — Cosmic Champion!</b></div>`);
    }
    // missions
    bumpMission('strikes3', matchStats.strikes); bumpMission('wins2', win ? 1 : 0);
    bumpMission('score100', youTotal >= 100 ? 1 : 0); bumpMission('spares2', matchStats.spares);
    bumpMission('pins300', matchStats.pins); bumpMission('play4', 1);
  }
  // v18: playing earns ball cards (strikes + finishing the game)
  awardPlayCards(matchStats.strikes, rows, 'strikes + game');
  // achievements
  const snap = {
    strikes: save.stats.strikes, bestStrikeRun: save.stats.bestStrikeRun, spares: save.stats.spares,
    splitPickups: save.stats.splitPickups, bestScore: save.stats.bestScore,
    rivalsBeaten: Object.keys(save.beaten).length,
    ballsOwned: L.BALLS.filter(b => save.balls[b.id].owned).length,
    maxBallLevel: Math.max(...L.BALLS.map(b => save.balls[b.id].level)),
    totalPins: save.stats.totalPins,
  };
  for (const a of L.ACHIEVEMENTS) {
    if (!save.achievements[a.id] && a.test(snap)) {
      save.achievements[a.id] = true;
      rows.push(`<div class="kv"><span>🏅 Achievement</span><b>${a.name}</b></div>`);
      setTimeout(() => toast(`🏅 ${a.name}`), 600);
    }
  }
  if (mode === 'practice') setLiveFinal(`${p1Name} · ${youTotal}`, 'PRACTICE COMPLETE');
  else if (mode === 'solo') setLiveFinal(`${p1Name} · ${youTotal}`, 'FINAL SCORE');
  else setLiveFinal(`${p1Name} ${youTotal} — ${aiTotal} ${L.RIVALS[rivalIdx].name}`, title);
  $('#resTitle').textContent = title;
  $('#resSub').textContent = sub;
  $('#resRows').innerHTML = rows.join('');
  $('#resultsScreen').classList.add('open');
  $('#playBtn').disabled = false; $('#practiceBtn').disabled = false;
  refreshTop(); refreshScore(); refreshDeck(); persist();
}
function bumpMission(id, by) {
  if (!by) return;
  if (save.missions[id] === -1) return;
  save.missions[id] = (save.missions[id] || 0) + by;
}

/* ================= characters (v12; roster v20) =================
   The bowler cast. Picking a character is picking who you play as:
   the character's name rides the scorecard, the results and the turn
   banner. v24 (Joshua, 2026-12-05, CHARACTERS.md): TEN bowlers —
   five right-handed, five left-handed; per hand two SPIN
   throwers and three STRAIGHT throwers. Hand and style are REAL
   in play: a lefty's stance mirrors and their hook breaks the
   other way; a straight thrower's ball rolls flat whatever the
   hook needle says, a spin thrower curves with it. The v20 cast
   (ACE..MAMA ROSE) is retired; an old save pointing at a dropped
   id falls back at load (the CHAR_BY_ID checks at the
   p1CharId/p2CharId init), so no save can land on a bowler who
   is no longer here. Portraits are initial discs — this cast
   has no photo files. */
const CHARACTERS = [
  { id: 'brad', name: 'Brad', hand: 'L', style: 'straight', accent: '#e05252', face: 'face-brad.webp', line: 'Straight power thrower, dead down the middle.' },
  { id: 'rocky', name: 'Rocky', hand: 'L', style: 'straight', accent: '#d9a441', face: 'face-rocky.webp', line: 'Straight power thrower.' },
  { id: 'luna', name: 'Luna', hand: 'L', style: 'spin', accent: '#ff7ac0', face: 'face-luna.webp', line: 'Spin specialist \u2014 big smooth curve.' },
  { id: 'kingpin', name: 'Kingpin', hand: 'L', style: 'straight', accent: '#ff5545', face: 'face-kingpin.webp', line: 'Straight heavy hitter.' },
  { id: 'rebel', name: 'Rebel', hand: 'L', style: 'spin', accent: '#ff3b30', face: 'face-rebel.webp', line: 'Spin \u2014 trick-shot curve.' },
  { id: 'duke', name: 'Duke', hand: 'R', style: 'straight', accent: '#7aa2ff', face: 'face-duke.webp', line: 'Straight \u2014 steady down the boards.' },
  { id: 'rosie', name: 'Rosie', hand: 'R', style: 'spin', accent: '#ff9ecb', face: 'face-rosie.webp', line: 'Spin \u2014 smooth curver.' },
  { id: 'axel', name: 'Axel', hand: 'R', style: 'straight', accent: '#ff8c42', face: 'face-axel.webp', line: 'Straight heavy hitter \u2014 flame ball.' },
  { id: 'vex', name: 'Vex', hand: 'R', style: 'straight', accent: '#c65bff', face: 'face-vex.webp', line: 'Straight \u2014 fast and flat.' },
  { id: 'rip', name: 'Rip the Spike', hand: 'R', style: 'spin', accent: '#4fc3ff', face: 'face-rip.webp', line: 'Spin \u2014 big bending hook.' },
];
const CHAR_BY_ID = {};
for (const c of CHARACTERS) CHAR_BY_ID[c.id] = c;

/* ================= match setup (v12, flow v23) =================
   PLAY opens this BEFORE the first ball, as a step-by-step wizard.
   v23 flow (Joshua, 2026-12-05): every pick gets its own screen —
   players, mode (cosmic or regular), lane, ball, ball design,
   character — then BOWL; in a 2-player game player 2's ball and
   character get their own screens too (see STEP_DEFS below). The
   BACK SCREEN button and the step pills let you revisit any pick
   before the first ball, and no pick is ever reset by moving
   around. Picks ride the same proven paths as the LOOKS/BALLS
   screens — pickSkin, selectBall, pickDesign — so what you pick
   is what the match wears, and the picks persist with the career. */
let setupStep = 1;
/* v17: STEP 2 is the world pick — COSMIC or REGULAR — its own
   screen, per Joshua's order. The world is the lane-skin family.
   Cosmic and regular render through the SAME scene: same lane mesh,
   same pin models, same depth and shadows — a family is palette,
   lighting and backdrop only (REG_CONV is a colour/light conversion
   over the shared base, never different geometry), which is the
   standing art direction for the two worlds. The lane step lists
   only the chosen world's alleys, and each world remembers the
   alley it was last left on. */
let setupMode = curSkin.group === 'regular' ? 'regular' : 'cosmic';
const setupLaneByMode = {
  cosmic: setupMode === 'cosmic' ? curSkin.id : 'v8',
  regular: setupMode === 'regular' ? curSkin.id : REGULAR_ORDER[0],
};
function skinFamily(id) { const sk = SKINS[id]; return sk && sk.group === 'regular' ? 'regular' : 'cosmic'; }
let p1CharId = CHAR_BY_ID[save.p1Char] ? save.p1Char : 'brad';
let p2CharId = CHAR_BY_ID[save.p2Char] ? save.p2Char : 'duke';
if (p2CharId === p1CharId) p2CharId = p1CharId === 'duke' ? 'brad' : 'duke';
/* v20 migration: a save left pointing at a retired bowler (GHOST /
   CHAMP) lands on the fallback above — rewrite the stored ids and
   resync the scorecard names now, so the dropped character's name
   never rides a game it is no longer in. */
if (!CHAR_BY_ID[save.p1Char] || !CHAR_BY_ID[save.p2Char]) {
  save.p1Char = p1CharId; save.p2Char = p2CharId; syncCharNames(); persist();
}
/* v23 (Joshua, 2026-12-05, "for the last time"): the start flow
   is SEPARATE SCREENS, one pick per screen — start → players →
   mode → lane → ball → ball design → character → bowl. The step
   list is built from the player count, so a 2-player game gives
   each bowler their OWN ball screen and their OWN character
   screen; no screen ever carries two picks. (Through v22 the
   players pick sat on the title screen and the wizard opened on
   step 2, player 2's ball and character shared player 1's screens,
   and the ball-design grid shared the ball screen.) */
const STEP_DEFS = [
  { key: 'players', panel: '#stepPlayers', pill: 'PLAYERS', label: () => 'Players' },
  { key: 'mode', panel: '#stepMode', pill: 'MODE', label: () => 'Cosmic or Regular' },
  { key: 'lane', panel: '#stepAlley', pill: 'LANES', label: () => 'Pick Your Lane' },
  { key: 'ball', panel: '#stepBall', pill: 'BALL', label: () => setupPlayers === 2 ? 'Player 1 — Pick Your Ball' : 'Pick Your Ball' },
  { key: 'ball2', panel: '#stepBall2', pill: 'BALL · P2', label: () => 'Player 2 — Pick Your Ball', two: true },
  { key: 'design', panel: '#stepDesign', pill: 'DESIGN', label: () => 'Ball Design' },
  { key: 'char', panel: '#stepChar', pill: 'CHARACTER', label: () => setupPlayers === 2 ? 'Player 1 — Pick Your Character' : 'Pick Your Character' },
  { key: 'char2', panel: '#stepChar2', pill: 'CHARACTER · P2', label: () => 'Player 2 — Pick Your Character', two: true },
];
function stepList() { return STEP_DEFS.filter(d => !d.two || setupPlayers === 2); }
function stepKey() { const l = stepList(); return l[Math.max(0, Math.min(l.length - 1, setupStep - 1))].key; }
function stepIndexOf(key) { return stepList().findIndex(d => d.key === key) + 1; }
function openSetup(players) {
  setupPlayers = players === 2 ? 2 : 1;
  setupMode = skinFamily(curSkin.id);
  setupLaneByMode[setupMode] = curSkin.id;
  renderSetup();
  $('#setupScreen').classList.add('open');
  showStep(1);
}
function renderPills() {
  const box = $('#stepPills'); if (!box) return;
  box.innerHTML = '';
  stepList().forEach((d, i) => {
    const b = document.createElement('button');
    b.className = 'btn mini stepPill' + (i + 1 === setupStep ? ' primary' : '');
    b.dataset.step = i + 1;
    b.textContent = `${i + 1} · ${d.pill}`;
    box.appendChild(b);
  });
}
function showStep(n) {
  const list = stepList();
  setupStep = Math.max(1, Math.min(list.length, n));
  const cur = list[setupStep - 1];
  for (const d of STEP_DEFS) { const el = $(d.panel); if (el) el.style.display = d === cur ? '' : 'none'; }
  renderPills();
  $('#setupStepLabel').textContent = `Step ${setupStep} of ${list.length} — ${cur.label()}`;
  $('#setupBack').style.display = '';
  const bt = $('#setupBackTop'); if (bt) bt.style.display = '';
  $('#setupNext').style.display = setupStep < list.length ? '' : 'none';
  $('#setupStart').style.display = setupStep === list.length ? '' : 'none';
  if (cur.key === 'mode') renderSetupMode();
  if (cur.key === 'lane') renderSetupLanes();
  if (cur.key === 'ball' || cur.key === 'ball2') renderSetupBalls();
  if (cur.key === 'design') renderSetupDesigns();
  if (cur.key === 'char' || cur.key === 'char2') { renderSetupChars(); renderSetupSummary(); }
  $('#setupScreen').scrollTop = 0;
}
/* v23 BACK SCREEN (Joshua, 2026-12-05): one press, one screen
   back — never out of the game. His landings: character → ball,
   ball → lane, lane → start; mode backs to players, and the
   players screen backs out to the start screen. Every pick
   already made is kept — picks live in state, not on screens.
   This is NOT the BACK TO ARCADE control: that stays where it
   always was, the deliberate exit to the arcade room. */
function exitSetupToTitle() {
  $('#setupScreen').classList.remove('open');
  showTitle();
}
function goBack() {
  const key = stepKey();
  if (key === 'players' || key === 'lane') { exitSetupToTitle(); return; }
  const back = { mode: 'players', ball: 'lane', ball2: 'ball',
    design: setupPlayers === 2 ? 'ball2' : 'ball', char: 'ball', char2: 'char' };
  showStep(stepIndexOf(back[key]));
}
function renderSetupMode() {
  const c = $('#modeCosmic'), r = $('#modeRegular');
  if (!c || !r) return;
  c.classList.toggle('sel', setupMode === 'cosmic');
  r.classList.toggle('sel', setupMode === 'regular');
}
function pickMode(m) {
  setupMode = m === 'regular' ? 'regular' : 'cosmic';
  if (skinFamily(curSkin.id) !== setupMode) pickSkin(setupLaneByMode[setupMode]);
  else renderSetupLanes();
  renderSetupMode();
  renderSetupSummary();
}
function renderSetup() {
  $('#sp1').classList.toggle('primary', setupPlayers === 1);
  $('#sp2').classList.toggle('primary', setupPlayers === 2);
  $('#setupOpp').style.display = setupPlayers === 1 ? '' : 'none';
  $('#setup2pNote').style.display = setupPlayers === 2 ? '' : 'none';
  $('#setupOppName').textContent = 'SOLO GAME — NO OPPONENT';
  $('#ballHead1').textContent = setupPlayers === 2 ? 'PLAYER 1 — PICK YOUR BALL' : 'PICK YOUR BALL';
  $('#charHead1').textContent = setupPlayers === 2 ? 'PLAYER 1 — PICK YOUR CHARACTER' : 'PICK YOUR CHARACTER';
  renderSetupMode();
  renderSetupLanes(); renderSetupBalls(); renderSetupDesigns(); renderSetupChars(); renderSetupSummary();
}
function syncCharNames() {
  p1Name = CHAR_BY_ID[p1CharId].name;
  p2Name = CHAR_BY_ID[p2CharId].name;
  save.p1Name = p1Name; save.p2Name = p2Name;
}
function pickChar(who, id) {
  if (!CHAR_BY_ID[id]) return;
  if (who === 1) {
    if (setupPlayers === 2 && id === p2CharId) p2CharId = p1CharId;
    p1CharId = id;
  } else {
    if (id === p1CharId) p1CharId = p2CharId;
    p2CharId = id;
  }
  syncCharNames();
  save.p1Char = p1CharId; save.p2Char = p2CharId; persist();
  renderSetupChars(); renderSetupSummary();
}
/* v24: the cast has no photo files — the portrait is an initial
   disc in the bowler's accent. The card itself carries the full
   listing (Joshua, addendum 15): name, RIGHT/LEFT hand, SPIN or
   STRAIGHT, and what they do — no digging needed. */
function charPortrait(ch) { return ch.face ? `<img src="${ch.face}" alt="${ch.name}">` : `<span class="portInit" style="background:#12161f;color:${ch.accent};">${ch.name.charAt(0)}</span>`; }
function charCard(ch, selected, otherTag, onPick) {
  const wrap = document.createElement('div');
  wrap.className = 'charCard' + (selected ? ' sel' : '');
  wrap.dataset.char = ch.id;
  if (selected) { wrap.style.borderColor = ch.accent; wrap.style.boxShadow = `0 0 10px ${ch.accent}`; }
  wrap.innerHTML = `<span class="port"${selected ? ` style="border-color:${ch.accent}"` : ''}>${charPortrait(ch)}</span>`
    + `<span style="flex:1;min-width:0;"><span class="cn" style="display:block;">${ch.name}</span>`
    + `<span class="cb" style="display:block;color:${ch.accent};">${ch.hand === 'L' ? 'LEFT' : 'RIGHT'} · ${ch.style === 'spin' ? 'SPIN' : 'STRAIGHT'}</span>`
    + `<span class="ct" style="display:block;">${ch.line}</span></span>`
    + (otherTag ? `<span class="who">${otherTag}</span>` : '');
  wrap.addEventListener('click', () => { onPick(ch.id); AudioX.ui(); });
  return wrap;
}
function renderSetupChars() {
  const a = $('#setupChars'); if (!a) return;
  a.innerHTML = '';
  for (const ch of CHARACTERS) {
    a.appendChild(charCard(ch, ch.id === p1CharId, setupPlayers === 2 && ch.id === p2CharId ? 'PLAYER 2' : null, id => pickChar(1, id)));
  }
  if (setupPlayers === 2) {
    const c = $('#setupChars2'); c.innerHTML = '';
    for (const ch of CHARACTERS) {
      c.appendChild(charCard(ch, ch.id === p2CharId, ch.id === p1CharId ? 'PLAYER 1' : null, id => pickChar(2, id)));
    }
  }
}
function renderSetupSummary() {
  const el = $('#setupSummaryText'); if (!el) return;
  const b1 = L.BALL_BY_ID[curBallId], c1 = CHAR_BY_ID[p1CharId];
  if (setupPlayers === 2) {
    const b2 = L.BALL_BY_ID[p2BallId], c2 = CHAR_BY_ID[p2CharId];
    el.textContent = `${c1.name} (${b1.name}) vs ${c2.name} (${b2.name}) · ${curSkin.name} · ${matchFrames()} frames`;
  } else {
    el.textContent = `${c1.name} with the ${b1.name} · ${curSkin.name} · solo · ${matchFrames()} frames`;
  }
}
function renderSetupLanes() {
  const el = $('#setupLanes'); if (!el) return;
  el.innerHTML = '';
  const head = $('#alleyHead');
  if (head) head.textContent = setupMode === 'regular' ? 'PICK YOUR LANE — REGULAR' : 'PICK YOUR LANE — COSMIC';
  const sub = $('#alleySub');
  if (sub) sub.textContent = setupMode === 'regular'
    ? 'Ten lights-up faces for the alley. Your pick wears everywhere: lanes, sign, menus, scoreboard.'
    : 'Ten cosmic faces plus the house original. Your pick wears everywhere: lanes, sign, menus, scoreboard.';
  const mk = (sk) => {
    const b = document.createElement('button');
    b.className = 'btn mini' + (curSkin.id === sk.id ? ' primary' : '');
    b.textContent = sk.name;
    b.dataset.skin = sk.id;
    b.addEventListener('click', () => { setupLaneByMode[skinFamily(sk.id)] = sk.id; pickSkin(sk.id); AudioX.ui(); });
    el.appendChild(b);
  };
  if (setupMode === 'regular') REGULAR_ORDER.forEach(id => mk(SKINS[id]));
  else { mk(SKINS.v8); COSMIC_ORDER.forEach(id => mk(SKINS[id])); }
  renderSetupSummary();
}
function ballChip(ball, selected, onPick) {
  const rec = save.balls[ball.id];
  const wrap = document.createElement('div');
  wrap.className = 'setupBall' + (selected ? ' sel' : '') + (!rec.owned ? ' locked' : '');
  wrap.innerHTML = `<div class="orb" style="${orbStyle(ball)}"></div><div class="bn">${ball.name}</div><div class="bt">${rec.owned ? `${ball.rarity.toUpperCase()} · ${ball.type.toUpperCase()}` : `🔒 ${rec.cards}/${L.unlockCost(ball)} CARDS TO EARN`}</div>`;
  if (rec.owned) wrap.addEventListener('click', () => { onPick(ball.id); AudioX.ui(); });
  return wrap;
}
function renderSetupBalls() {
  const a = $('#setupBalls'); if (!a) return;
  a.innerHTML = '';
  for (const b of L.BALLS) a.appendChild(ballChip(b, b.id === curBallId, id => { selectBall(id); }));
  if (setupPlayers === 2) {
    const c = $('#setupBalls2'); c.innerHTML = '';
    for (const b of L.BALLS) c.appendChild(ballChip(b, b.id === p2BallId, id => { p2BallId = id; renderSetupBalls(); }));
  }
  renderSetupSummary();
}
function renderSetupDesigns() {
  const el = $('#setupDesigns'); if (!el) return;
  el.innerHTML = '';
  const mk = (d) => {
    const cur = d ? save.ballDesign === d.id : !save.ballDesign;
    const b = document.createElement('button');
    b.className = 'dchip' + (cur ? ' sel' : '');
    b.title = d ? d.name : 'Roster Look';
    b.innerHTML = d
      ? `<span class="ballprev" style="background:radial-gradient(circle at 32% 30%, ${d.skin.swirl}, ${d.skin.base} 68%);box-shadow:0 0 10px ${d.skin.glow}"></span>`
      : '<span class="ballprev" style="background:radial-gradient(circle at 32% 30%, #46536a, #0b1220 68%)"></span>';
    b.addEventListener('click', () => { pickDesign(d ? d.id : null); AudioX.ui(); });
    el.appendChild(b);
  };
  mk(null);
  for (const d of BALL_DESIGNS) mk(d);
  $('#setupDesignName').textContent = (save.ballDesign && BALL_DESIGN_BY_ID[save.ballDesign]) ? BALL_DESIGN_BY_ID[save.ballDesign].name : 'Roster Look';
}
$('#sp1').addEventListener('click', () => { setupPlayers = 1; renderSetup(); showStep(setupStep); AudioX.ui(); });
$('#sp2').addEventListener('click', () => { setupPlayers = 2; renderSetup(); showStep(setupStep); AudioX.ui(); });
$('#modeCosmic').addEventListener('click', () => { pickMode('cosmic'); AudioX.ui(); });
$('#modeRegular').addEventListener('click', () => { pickMode('regular'); AudioX.ui(); });
/* v23: the step pills are rendered by showStep (the list depends
   on the player count), so clicks delegate from the container. */
$('#stepPills').addEventListener('click', e => {
  const b = e.target.closest('[data-step]');
  if (b) { showStep(+b.dataset.step); AudioX.ui(); }
});
$('#setupBack').addEventListener('click', () => { goBack(); AudioX.ui(); });
$('#setupBackTop').addEventListener('click', () => { goBack(); AudioX.ui(); });
$('#setupNext').addEventListener('click', () => { showStep(setupStep + 1); AudioX.ui(); });
$('#setupStart').addEventListener('click', () => {
  AudioX.ui();
  syncCharNames();
  save.p1Char = p1CharId; save.p2Char = p2CharId; persist();
  if (setupPlayers === 2) {
    startLocal2();
  } else {
    startSolo();
  }
});

/* ================= arcade title screen (v13, flow v23) =======
   The game opens like a regular old-school video game: a title
   screen with a blinking PRESS START — and nothing else to pick.
   (Through v22 the 1/2 PLAYER pick sat on this screen and the
   wizard opened past its own first step; Joshua's v23 order
   gives every pick its own screen, so PRESS START now opens the
   wizard on screen 1 — PLAYERS — and the flow runs players →
   mode → lane → ball → design → character → BOWL, one pick per
   screen. The wizard remembers the last player count, so backing
   out to here and starting again keeps it.) SKIP TO MENU drops
   to the deck (career, practice, balls, looks) without starting
   a match. */
let titlePlayers = 1; // legacy mirror of the wizard's player count (rig hooks)
function showTitle() {
  titlePlayers = setupPlayers;
  $('#titleScreen').classList.add('open');
  $('#titleScreen').scrollTop = 0;
}
$('#titleStart').addEventListener('click', () => {
  AudioX.ui();
  $('#titleScreen').classList.remove('open');
  openSetup(setupPlayers);
});
$('#titleMenu').addEventListener('click', () => {
  $('#titleScreen').classList.remove('open');
  AudioX.ui();
});
document.addEventListener('keydown', e => {
  if (!$('#titleScreen').classList.contains('open')) return;
  if (e.key === 'Enter') $('#titleStart').click();
});

/* ================= screens ================= */
function renderCareer() {
  const list = $('#ladderList'); list.innerHTML = '';
  L.RIVALS.forEach((r, i) => {
    const beaten = !!save.beaten[i];
    const isNext = i === save.ladder;
    const locked = i > save.ladder;
    const card = document.createElement('div'); card.className = 'card';
    card.innerHTML = `<div class="row">
      <div style="flex:1">
        <div class="nm">${i + 1}. ${r.name} <span class="tagchip ${beaten ? 'done' : isNext ? '' : 'lock'}">${beaten ? 'BEATEN ✓' : isNext ? 'NEXT UP' : 'LOCKED'}</span></div>
        <div class="ds">${r.title} · bowls a ${r.type} ball</div>
        <div class="st">PWR ${r.stats.power} · SPN ${r.stats.spin} · ACC ${r.stats.accuracy} · CTL ${r.stats.control}</div>
      </div>
      ${!locked ? `<button class="btn mini ${isNext ? 'primary' : ''}" data-fight="${i}">${beaten ? 'REMATCH' : 'BOWL'}</button>` : ''}
    </div>`;
    list.appendChild(card);
  });
  list.querySelectorAll('[data-fight]').forEach(b => b.addEventListener('click', () => { AudioX.ui(); startMatch(+b.dataset.fight, false); }));
  const ml = $('#missionList'); ml.innerHTML = '';
  for (const m of L.MISSIONS) {
    const prog = save.missions[m.id];
    const claimed = prog === -1;
    const done = !claimed && (prog || 0) >= m.goal;
    const card = document.createElement('div'); card.className = 'card';
    card.innerHTML = `<div class="row"><div style="flex:1">
        <div class="nm" style="font-size:13px;">${m.text} ${claimed ? '<span class="tagchip done">CLAIMED ✓</span>' : ''}</div>
        ${claimed ? '' : `<div class="prog"><i style="width:${Math.min(100, (prog || 0) / m.goal * 100)}%"></i></div>
        <div class="ds">${Math.min(prog || 0, m.goal)} / ${m.goal} · pays ${m.reward.chips ? m.reward.chips + ' chips' : 'a prize case'}</div>`}
      </div>
      ${done ? `<button class="btn mini primary" data-claim="${m.id}">CLAIM</button>` : ''}
    </div>`;
    ml.appendChild(card);
  }
  ml.querySelectorAll('[data-claim]').forEach(b => b.addEventListener('click', () => {
    const m = L.MISSIONS.find(x => x.id === b.dataset.claim);
    save.missions[m.id] = -1;
    if (m.reward.chips) { save.chips += m.reward.chips; toast(`+${m.reward.chips} chips`); }
    if (m.reward.case) {
      const prize = L.openCase(rand);
      save.chips += prize.chips;
      const un = applyCards(prize.cards.ballId, prize.cards.count);
      toast(`Case: +${prize.chips} chips, +${prize.cards.count} ${L.BALL_BY_ID[prize.cards.ballId].name} cards${un ? ' — UNLOCKED!' : ''}`, 3200);
    }
    refreshTop(); refreshDeck(); persist(); renderCareer();
  }));
  const al = $('#achList'); al.innerHTML = '';
  for (const a of L.ACHIEVEMENTS) {
    const got = !!save.achievements[a.id];
    const card = document.createElement('div'); card.className = 'card';
    card.innerHTML = `<div class="row"><div class="nm" style="font-size:13px;">${got ? '🏅' : '🔒'} ${a.name}</div>
      <span class="tagchip ${got ? 'done' : 'lock'}" style="margin-left:auto">${got ? 'EARNED' : 'LOCKED'}</span></div>`;
    al.appendChild(card);
  }
}
function renderBag() {
  const list = $('#bagList'); list.innerHTML = '';
  for (const b of L.BALLS) {
    const rec = save.balls[b.id];
    const st = L.ballStatsAt(b, rec.level);
    const cost = rec.level < L.MAX_LEVEL ? L.upgradeCost(b, rec.level) : null;
    const card = document.createElement('div'); card.className = 'card';
    let action = '';
    if (!rec.owned) action = rec.cards >= L.unlockCost(b)
      ? `<button class="btn mini primary" data-unlock="${b.id}">UNLOCK</button>`
      : `<span class="tagchip lock">${rec.cards}/${L.unlockCost(b)} CARDS</span>`;
    else if (b.id === curBallId) action = '<span class="tagchip done">IN HAND</span>';
    else action = `<button class="btn mini" data-select="${b.id}">SELECT</button>`;
    card.innerHTML = `<div class="row">
      <div class="orb" style="${orbStyle(b)}"></div>
      <div style="flex:1;min-width:0">
        <div class="nm">${b.name} <span class="tagchip">${b.type.toUpperCase()}</span> <span class="tagchip lock">${b.rarity.toUpperCase()}</span></div>
        <div class="ds">${b.blurb}</div>
        <div class="st">Lv ${rec.level} · PWR ${st.power.toFixed(0)} · SPN ${st.spin.toFixed(0)} · ACC ${st.accuracy.toFixed(0)} · CTL ${st.control.toFixed(0)}${rec.owned ? ` · ${rec.cards} cards` : ''}</div>
      </div>${action}</div>
      ${rec.owned && cost ? `<div class="row" style="margin-top:7px"><div class="ds" style="flex:1">Upgrade to Lv ${rec.level + 1}: ${cost.cards} cards + ${cost.chips} chips</div>
        <button class="btn mini" data-upgrade="${b.id}" ${rec.cards >= cost.cards && save.chips >= cost.chips ? '' : 'disabled'}>UPGRADE</button></div>` : ''}`;
    list.appendChild(card);
  }
  list.querySelectorAll('[data-select]').forEach(x => x.addEventListener('click', () => { selectBall(x.dataset.select); renderBag(); AudioX.ui(); }));
  list.querySelectorAll('[data-unlock]').forEach(x => x.addEventListener('click', () => {
    const rec = save.balls[x.dataset.unlock];
    rec.cards -= L.unlockCost(L.BALL_BY_ID[x.dataset.unlock]); rec.owned = true;
    toast(`${L.BALL_BY_ID[x.dataset.unlock].name} unlocked!`);
    persist(); renderBag(); refreshDeck();
  }));
  list.querySelectorAll('[data-upgrade]').forEach(x => x.addEventListener('click', () => {
    const b = L.BALL_BY_ID[x.dataset.upgrade], rec = save.balls[b.id];
    const cost = L.upgradeCost(b, rec.level);
    if (rec.cards < cost.cards || save.chips < cost.chips) return;
    rec.cards -= cost.cards; save.chips -= cost.chips; rec.level++;
    toast(`${b.name} → Lv ${rec.level}`);
    persist(); renderBag(); refreshDeck(); refreshTop(); AudioX.ui();
  }));
}
document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => {
  b.closest('.screen').classList.remove('open'); AudioX.ui();
}));
$('#careerBtn').addEventListener('click', () => { renderCareer(); $('#careerScreen').classList.add('open'); AudioX.ui(); });
$('#bagBtn').addEventListener('click', () => { renderBag(); renderDesigns(); $('#bagScreen').classList.add('open'); AudioX.ui(); });
$('#lookBtn').addEventListener('click', () => { renderLooks(); $('#looksScreen').classList.add('open'); AudioX.ui(); });
$('#lookReset').addEventListener('click', () => { pickSkin('v8'); AudioX.ui(); });
$('#helpBtn').addEventListener('click', () => { $('#helpScreen').classList.add('open'); AudioX.ui(); });
/* v25 (U): the Advanced room and its buttons are GONE with the
   calibration feature — no handlers remain to wire. */
$('#curOrb').addEventListener('click', () => { renderBag(); renderDesigns(); $('#bagScreen').classList.add('open'); });
$('#playBtn').addEventListener('click', () => { showTitle(); AudioX.ui(); });
$('#practiceBtn').addEventListener('click', () => { startMatch(0, true); });
$('#resClose').addEventListener('click', () => { $('#resultsScreen').classList.remove('open'); phase = 'menu'; camMode = 'menu'; $('#turnTag').textContent = 'COSMIC BOWLING'; setHint(''); });
$('#resAgain').addEventListener('click', () => {
  if (mode === 'local2') { $('#resultsScreen').classList.remove('open'); startLocal2(); }
  else if (mode === 'solo') { $('#resultsScreen').classList.remove('open'); startSolo(); }
  else startMatch(mode === 'practice' ? 0 : rivalIdx, mode === 'practice');
});
/* v18: mid-game EXIT (Joshua, 2026-12-04: the game "needs a way
   to back out once you're playing"). The topbar EXIT button shows
   whenever a game is live; one tap quits the match from any phase
   — aim, roll, even the rival's turn — records nothing, awards
   nothing, and lands back on the title/start flow. */
function refreshExit() {
  // explicit 'block': the stylesheet default is display:none, so an
  // empty inline value would leave the button hidden mid-game.
  $('#exitBtn').style.display = (mode && phase !== 'over') ? 'block' : 'none';
}
function exitMatch() {
  gesture = null;
  aiQueue = [];
  pendingAfterSettle = null;
  if (wobble) { const v = pinViews[wobble.n]; if (v && (v.mode === 'wobble' || v.mode === 'wobbleback')) { v.mode = 'stand'; v.pivot.rotation.set(0, 0, 0); } wobble = null; }
  pendingThrow = null; // v23: dropped BEFORE the hide, so the hide's waiter flush cannot launch it into a dead match
  Celeb.hide();
  throwState = null;
  clockOn = false;
  mode = null;
  phase = 'menu';
  camMode = 'menu';
  $('#clockWrap').style.visibility = 'hidden';
  $('#angleStrip').style.visibility = 'hidden';
  $('#mph').style.visibility = 'hidden';
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('open'));
  buildScoreboard(matchFrames());
  resetPinViews([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  $('#playBtn').disabled = false; $('#practiceBtn').disabled = false;
  $('#turnTag').textContent = 'COSMIC BOWLING';
  setHint('');
  refreshExit();
  showTitle();
  AudioX.ui();
}
$('#exitBtn').addEventListener('click', exitMatch);

/* ================= main loop ================= */
function resize() {
  const st = $('#stage');
  const w = st.clientWidth, h = st.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);

let lastT = performance.now();
let physAcc = 0;
let ballLog = null;
let renderPaused = false;
function tick(now) {
  requestAnimationFrame(tick);
  // v24: pump the celebration relay — the playing clip is drawn
  // onto the jumbotron wall / hanging monitor canvas every frame
  if (screenBusy && celebVideoEl && celebCtx && celebVideoEl.readyState >= 2) {
    drawCover(celebCtx, celebVideoEl, celebCanvas.width, celebCanvas.height);
    paintCelebCaption(celebCtx, celebCanvas.width, celebCanvas.height); // v27: caption inside the frame
    celebCanvasTex.needsUpdate = true;
  }
  WallAds.tick(now); // v24/v28: the jumbotron rotation — silent, canvas only, both modes
  // wall-clock dt with a generous cap: on a 60 fps phone this changes
  // nothing; on a slow frame (tab switch, weak GPU) the game still
  // advances in real time instead of slow-motion.
  let dt = Math.min(0.25, (now - lastT) / 1000);
  lastT = now;
  // v24 (addendum 12): as the ball reaches the pins the last
  // stretch eases into a touch of slow motion, so the crash into
  // the rack plays up close and readable
  let slowmo = 1;
  if (!window.__fast && phase === 'rolling' && throwState) {
    const bz = throwState.ball.z;
    const pinsFlying = throwState.pins.some(p => p.down && !p.gone);
    // v26: the slow-mo beat ENDS 0.22 game-s after first pin contact —
    // v25 let it run through the whole pin action (0.6 x 0.55 = 0.33x),
    // which was most of the drag Joshua named (2026-12-06 19:04 CT)
    if ((bz > 15.6 || (bz > 13 && pinsFlying)) && (impactGameT === null || gameTime - impactGameT < 0.22)) slowmo = 0.55;
  }
  timeScale = (window.__fast ? 6
    : (phase === 'rolling' && (mode === 'local2' || turn === 'you')) ? ROLL_TIMESCALE
    : (mode !== 'local2' && turn === 'ai' && (phase === 'rolling' || phase === 'aithrow') ? 1.6 : 1)) * slowmo;
  /* v26 PACING (Joshua 2026-12-06 19:04 CT): once the pins are met and
     the slow-mo beat has played, the rest of the roll runs BRISK
     (1.3x) — pins finish, the ball exits, and the cycle back to the
     next throw stops dragging. A drama strike (19:15 CT) runs its
     own profile instead: slow build, exploding impact, then this
     same brisk finish. The approach itself keeps the settled 0.6. */
  if (!window.__fast && phase === 'rolling' && throwState && (mode === 'local2' || turn === 'you')) {
    if (dramaStrike) timeScale = dramaTimeScale();
    else if (impactGameT !== null && gameTime - impactGameT >= 0.22) timeScale = 1.3;
  }
  const sdt = dt * timeScale;
  gameTime += sdt;
  // scheduled callbacks
  for (let i = aiQueue.length - 1; i >= 0; i--) {
    if (gameTime >= aiQueue[i].at) { const f = aiQueue[i].fn; aiQueue.splice(i, 1); f(); }
  }
  // shot clock (real time)
  if (clockOn && phase === 'aim') {
    clockLeft -= dt;
    const el = $('#clockNum');
    el.textContent = Math.max(0, Math.ceil(clockLeft));
    $('#clockWrap').classList.toggle('low', clockLeft <= 5.5);
    if (clockLeft <= 0) { clockOn = false; forfeitThrow(); }
  }
  // physics
  if (phase === 'rolling' && throwState) {
    physAcc += sdt;
    const step = 1 / 240;
    let guard = 0;
    while (physAcc >= step && guard++ < 2400) {
      L.stepThrow(throwState, step);
      if (deckCrossX === null && throwState.ball.z >= L.LANE.headPinZ) {
        deckCrossX = throwState.ball.x;
        if (lastThrowRec) lastThrowRec.deckX = deckCrossX;
      }
      physAcc -= step;
      if (ballLog) ballLog.push({ x: throwState.ball.x, z: throwState.ball.z, vx: throwState.ball.vx, vz: throwState.ball.vz });
      const evs = throwState.events.splice(0);
      for (const ev of evs) {
        if (ev.type === 'pinhit') { if (impactGameT === null) impactGameT = gameTime; RealSfx.pinHit(); Buzz.pinHit(ev.speed || 0); }
        else if (ev.type === 'pinfall') { const p = throwState.pins.find(q => q.n === ev.pin); if (p) pinFallStart(p); }
        else if (ev.type === 'gutter') RealSfx.gutter();
        else if (ev.type === 'land') RealSfx.land();
      }
      if (throwState.ball.done) break;
    }
    Buzz.poll();
    const b = throwState.ball;
    // ball visual
    let y = L.LANE.ballR;
    if (b.airborne && b.loftZ > 0) {
      const prog = Math.max(0, Math.min(1, b.z / b.loftZ));
      y = L.LANE.ballR + Math.sin(prog * Math.PI) * 0.34 * (b.loftZ / 6);
    }
    ballGrp.position.set(b.x, y, b.z);
    ballMesh.rotation.x += (b.vz * sdt) / L.LANE.ballR * 0.9;
    ballMesh.rotation.z -= (b.vx * sdt) / L.LANE.ballR * 0.9;
    ballMesh.rotation.y += b.spin * sdt * 1.5;
    $('#mph').textContent = `${Math.max(0, Math.round(b.vz * 2.237))} MPH`;
    refreshPinDots();
    if (b.done) {
      RealSfx.rollStop();
      phase = 'settle'; settleT = 0.10; // v26 (Joshua 19:04 CT): tighter still — the deck scene resolves fast, no lingering close-up
      camMode = L.pinsDown(throwState).length ? 'scatter' : 'aim';
      lastThrowInfo = { down: L.pinsDown(throwState), standing: throwState.pins.filter(p => !p.down).map(p => p.n) };
      const st2 = throwState;
      pendingAfterSettle = () => maybeWobble(st2);
    }
  } else if (phase === 'settle') {
    Buzz.poll();
    settleT -= sdt;
    if (settleT <= 0 && pendingAfterSettle) { const f = pendingAfterSettle; pendingAfterSettle = null; f(); }
  } else if (phase === 'wobble' && wobble) {
    wobble.t += sdt;
    if (wobble.t >= WOBBLE_SECONDS) resolveWobble();
  } else if (phase === 'aim' && humanTurn()) {
    // While the player is dragging the ball, the visible ball follows
    // the drag 1:1 — the eased follow (tau ~71 ms) left it trailing
    // the finger by centimetres on a fast drag. Easing stays for
    // non-drag changes (AI setups, ball switches).
    const followK = (gesture && gesture.zone === 'ball') ? 1 : Math.min(1, dt * 14);
    ballGrp.position.x += (aim.startX - ballGrp.position.x) * followK;
    ballGrp.position.z = -0.4;
    ballGrp.position.y = L.LANE.ballR;
    const strip = $('#angleStrip');
    strip.querySelector('.deg').textContent = `${aim.angleDeg.toFixed(1)}°`;
  }
  // (v18: the hook needle UI is retired with the needle itself —
  //  hook now comes from the flick's own curve, see gestureEnd.)
  tickPins(sdt);
  tickCamera(dt);
  animateSign(now / 1000);
  updateHudMon();
  if (!renderPaused && !document.hidden) renderer.render(scene, camera);
}

/* v26 MONITOR LAW (Joshua 2026-12-06 19:13 CT): the scoreboard
   monitor stays visible in EVERY game state. The physical monitor
   hangs at z 6.5; the follow camera rides to the deck and leaves it
   behind — that is why it vanished mid-roll. So: every frame, if
   the hanging monitor is not framed by the camera (off-screen or
   shrunk below its locked size), its HUD twin — fed from the very
   same scoreboard canvas, at the monitor's exact locked screen
   place and size — takes over. The player always has the monitor;
   no state hides it, shrinks it, or leaves it behind. */
const hudMonEl = () => document.getElementById('hudMon');
let hudFrame = 0;
function updateHudMon() {
  const el = hudMonEl();
  if (!el) return;
  if (!hangScreenMesh || !hangCanvas || phase === 'menu') { el.style.display = 'none'; return; }
  hangScreenMesh.updateWorldMatrix(true, false);
  const pos = hangScreenMesh.geometry.attributes.position;
  const v = new THREE.Vector3();
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(hangScreenMesh.matrixWorld).project(camera);
    if (v.x < x0) x0 = v.x; if (v.x > x1) x1 = v.x;
    if (v.y < y0) y0 = v.y; if (v.y > y1) y1 = v.y;
  }
  const wFrac = (x1 - x0) / 2;
  // a monitor BEHIND the camera can project back inside the frame —
  // check the view-space depth of its centre so it never fakes "framed"
  const centre = new THREE.Vector3();
  hangScreenMesh.getWorldPosition(centre);
  centre.applyMatrix4(camera.matrixWorldInverse);
  const inFront = centre.z < -0.1;
  const framed = inFront && x0 > -1.02 && x1 < 1.06 && y0 > -1.02 && y1 < 1.06 && wFrac > 0.45;
  if (framed) { el.style.display = 'none'; return; }
  el.style.display = 'block';
  // v27: while a celebration owns the monitor, the twin shows
  // the celebration canvas (every frame — it's video); otherwise
  // the score grid at ~10 Hz is plenty.
  const celebBusy = screenBusy === 'monitor' && celebCanvas;
  if (celebBusy || (hudFrame++ % 6) === 0) {
    const g = el.getContext('2d');
    g.drawImage(celebBusy ? celebCanvas : hangCanvas, 0, 0, el.width, el.height);
  }
}

/* ================= boot ================= */
// v24 save migration: a finish retired by the design cull falls
// back to the ball's roster look — no crash, no progress lost.
if (save.ballDesign && !BALL_DESIGN_BY_ID[save.ballDesign]) { save.ballDesign = null; persist(); }
buildHangMonitor(); // v24: built here — drawHangScore reads match state declared above the boot
applySkin(curSkin.id);
setBallSkin(L.BALL_BY_ID[curBallId]);
buildScoreboard(matchFrames());
refreshTop(); refreshDeck(); refreshScore(); refreshPinDots();
resetPinViews([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
resize();
setTimeout(resize, 60);
$('#turnTag').textContent = 'COSMIC BOWLING';
setHint('<b>PLAY</b> sets up your match · <b>?</b> = full how-to');
requestAnimationFrame(tick);

/* debug / test hooks (used by the drift + match harnesses) */
window.CB3D = {
  L, save: () => save,
  version: 'v29-joshua',
  lastThrowRec: () => lastThrowRec,
  celeb: () => ({ kind: Celeb.kind, streaks: { ...streaks }, failed: { ...Celeb.failed },
    ready: { strike: Celeb.ready('strike'), spare: Celeb.ready('spare'), turkey: Celeb.ready('turkey') },
    plays: { ...Celeb.plays },
    showing: $('#celeb').classList.contains('show') }),
  wobble: () => wobble ? { pin: wobble.n, t: +wobble.t.toFixed(2), willFall: wobble.willFall } : null,
  wobbleCount: () => wobbleCount,
  setWobbleForce: m => { wobbleForce = (m === 'fall' || m === 'hold') ? m : null; return wobbleForce; },
  adWall: () => adPanelCount,
  murals: () => sideWallMats.map(m => ({ map: !!m.map, emissiveI: m.emissiveIntensity })),
  room: () => ({ rightEI: sideWallMats[0] ? sideWallMats[0].emissiveIntensity : null, leftAds: !!(sideWallMats[1] && sideWallMats[1].map === WallAds.current()), dressing: backDressGrp ? backDressGrp.visible : null, fluor: fluorGrp ? fluorGrp.visible : null }),
  // v24 rig hooks: the ball census + the flagship shell state
  balls: () => ({ roster: L.BALLS.map(b => b.id), designs: BALL_DESIGNS.length, marble: BALL_DESIGNS.filter(d => d.skin.pattern === 'marble').map(d => d.id) }),
  ballMat: () => ({ transparent: ballMesh.material.transparent, opacity: ballMesh.material.opacity, skull: !!(skullGrp && skullGrp.visible) }),
  screen: () => ({ busy: screenBusy, celebKind: Celeb.kind, turkeyWall: !!(turkeyWallTex && sideWallMats[1] && sideWallMats[1].map === turkeyWallTex), turkeyMon: !!(turkeyMonTex && hangScreenMat && hangScreenMat.map === turkeyMonTex) }),
  camState: () => ({ mode: camMode, jumbo: jumboCam, celeb: Celeb.kind, pos: camera.position.toArray().map(v => +v.toFixed(2)), look: camLook.toArray().map(v => +v.toFixed(2)) }),
  wobbleInfo: () => ({ active: !!wobble, count: wobbleCount, sweat: sweatBead.visible, secs: WOBBLE_SECONDS, chance: WOBBLE_SCENE_CHANCE }),
  drama: () => ({ strike: dramaStrike, impactGameT }), // v26: strike-drama proof hook
  texSizes: () => ({ sign: signMat && signMat.map ? signMat.map.image.width : 0, mask: maskingMat && maskingMat.map ? maskingMat.map.image.width : 0, live: liveTex ? liveTex.image.width : 0, hang: hangCanvas ? hangCanvas.width : 0 }),
  testCeleb: k => Celeb.play(k, k.toUpperCase() + '!', 'TEST'),
  /* v25 (T): the sweep rig — synthesizes the finger stream a player
     would produce for the world line from (stanceX, -0.4) to
     (deckTarget, headPinZ) and runs it through the REAL gesture
     pipeline (gestureStart/Move/End), returning the launch params
     the game actually produced. */
  testSlide: (stanceX, deckTarget) => {
    if (phase !== 'aim' || !humanTurn()) return null;
    aim.startX = stanceX; aim.angleDeg = 0;
    const bp = project(stanceX, -0.4);
    const t0 = 100000 + (performance.now() % 100000);
    const S = [{ x: bp.x, y: bp.y, t: t0 }, { x: bp.x, y: bp.y + 55, t: t0 + 90 }, { x: bp.x, y: bp.y + 95, t: t0 + 180 }];
    const N = 14;
    for (let i = 1; i <= N; i++) {
      const f = i / N;
      const wz = -0.4 + 18.69 * Math.pow(f, 1.6) * 0.55;
      const wx = stanceX + (deckTarget - stanceX) * ((wz + 0.4) / 18.69);
      const sp = project(wx, wz);
      S.push({ x: sp.x, y: sp.y, t: t0 + 180 + f * 170 });
    }
    if (!gestureStart(S[0].x, S[0].y, S[0].t, 'rig', 'pointer')) return null;
    for (let i = 1; i < S.length - 1; i++) gestureMoveSample(S[i].x, S[i].y, S[i].t);
    const last = S[S.length - 1];
    gestureEnd(last.x, last.y, last.t, 'rig', 'pointer', false);
    return lastThrowRec ? { startX: lastThrowRec.params.startX, angleDeg: lastThrowRec.params.angleDeg, hook: lastThrowRec.params.hook, power: lastThrowRec.params.power } : null;
  },
  /* v25 (T): the physics half of the sweep — steps the REAL sim on
     given params and returns the ball's x at the head pin. */
  simDeckX: (params) => {
    const st = L.createThrow(curBallDef(), curStats(), params, L.makeRack([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]), 1.0);
    const dt = 1 / 300;
    for (let i = 0; i < 3600; i++) {
      L.stepThrow(st, dt);
      if (st.ball.z >= L.LANE.headPinZ || st.ball.done) break;
    }
    return +st.ball.x.toFixed(4);
  },
  buzzState: () => ({ fired: Buzz.fired, pins: Buzz.pins, pattern: Buzz.PATTERN }),
  lastThrow: () => lastThrowRec,
  aimState: () => ({ startX: aim.startX, angleDeg: aim.angleDeg }),
  ballScreen: () => project(aim.startX, -0.4),
  glowState: () => ({ skin: curSkin.id, group: curSkin.group, pinGlowI: pinMats[1].emissiveIntensity, pinGlow: pinMats[1].emissive.getHexString(), ballGlowI: ballMesh.material.emissiveIntensity }),
  wallState: () => ({ leftMural: !!(sideWallMats[1] && sideWallMats[1].map === sideMuralTexture(1)), rightMural: !!(sideWallMats[0] && sideWallMats[0].map === sideMuralTexture(-1)), leftAds: !!(sideWallMats[1] && sideWallMats[1].map === WallAds.current()), rightAds: !!(sideWallMats[0] && sideWallMats[0].map === WallAds.current()), adsActive: WallAds.active() }),
  skinIds: () => Object.values(SKINS).map(s => ({ id: s.id, group: s.group })),
  hangTex: () => ({ w: hangCanvas.width, h: hangCanvas.height, aniso: hangScoreTex.anisotropy }),
  machine: () => ({ present: false, busy: pinSetBusy, kind: null }),
  hudMon: () => { const el = document.getElementById('hudMon'); return el ? { display: el.style.display, visible: el.style.display === 'block' } : null; }, // v26: monitor-law proof hook
  monitorBox: () => {
    if (!hangScreenMesh) return null;
    hangScreenMesh.updateWorldMatrix(true, false);
    const r = canvas.getBoundingClientRect();
    const geo = hangScreenMesh.geometry, pos = geo.attributes.position;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (let i = 0; i < pos.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(hangScreenMesh.matrixWorld).project(camera);
      x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y);
    }
    return { wFrac: (x1 - x0) / 2, hFrac: (y1 - y0) / 2,
             x0: x0 * 0.5 + 0.5, x1: x1 * 0.5 + 0.5, y0: -y1 * 0.5 + 0.5, y1: -y0 * 0.5 + 0.5,
             cw: r.width, ch: r.height };
  },
  pinSet: () => ({ busy: pinSetBusy }),
  pinView: () => [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => ({ n, visible: pinViews[n].grp.visible, mode: pinViews[n].mode })),
  sfx: () => ({ loaded: { roll: !!RealSfx.bufs.roll, hit: !!RealSfx.bufs.hit, scatter: !!RealSfx.bufs.scatter, ambience: !!RealSfx.bufs.ambience, cheer: !!RealSfx.bufs.cheer, click: !!RealSfx.bufs.click },
                counts: { ...RealSfx.counts }, rollPlaying: !!RealSfx.rollSrc, ambPlaying: !!RealSfx.ambSrc }),
  chars: () => CHARACTERS.map(c => ({ id: c.id, name: c.name, hand: c.hand, style: c.style })),
  pickChar: (who, id) => { pickChar(who, id); return { p1: p1CharId, p2: p2CharId }; },
  ads: () => ({ idx: adIdx, count: HOUSE_ADS.length, active: WallAds.active(), audioEls: document.querySelectorAll('audio').length, onWall: !!(sideWallMats[1] && sideWallMats[1].map === WallAds.current()) }),
  gloss: () => ({ env: !!envRT, laneRough: laneRefs[2] && laneRefs[2].surf ? laneRefs[2].surf.roughness : null, pinRough: pinMats[0] ? pinMats[0].roughness : null, pinClearcoat: pinMats[0] ? pinMats[0].clearcoat : null, pinCC: pinMats[0] ? pinMats[0].clearcoatRoughness : null, pinEnv: pinMats[0] ? pinMats[0].envMapIntensity : null }),
  phase: () => phase,
  state: () => ({
    phase, mode, turn, skin: curSkin.id, ballDesign: save.ballDesign,
    p1Name, p2Name, p2BallId, curBallId,
    setupStep, setupPlayers, setupMode, skinGroup: curSkin.group, p1Char: p1CharId, p2Char: p2CharId,
    frame: sides ? curSide().frame : -1,
    ballInFrame: sides ? curSide().ball : -1,
    aim: { ...aim },
    ball: throwState ? { x: throwState.ball.x, z: throwState.ball.z, vx: throwState.ball.vx, vz: throwState.ball.vz, done: throwState.ball.done } : null,
    standing: sides ? curSide().standing.slice() : null,
    scores: sides ? { you: gameOf(sides.you).total, ai: gameOf(sides.ai).total } : null,
    rolls: sides ? { you: sides.you.rolls.slice(), ai: sides.ai.rolls.slice() } : null,
    lastThrow: lastThrowInfo,
  }),
  project,
  startMatch: i => startMatch(i, false),
  startPractice: () => startMatch(0, true),
  startSolo: () => { startSolo(); return true; },
  toMenu: () => { exitMatch(); return true; },
  billboard: () => ({ status: liveState.status, event: liveState.event, score: liveState.score, draws: liveDraws }),
  openSetup: () => { openSetup(setupPlayers); return true; },
  titleOpen: () => $('#titleScreen').classList.contains('open'),
  titlePlayers: () => titlePlayers,
  setTitlePlayers: n => { setupPlayers = n === 2 ? 2 : 1; titlePlayers = setupPlayers; return titlePlayers; },
  pressStart: () => { $('#titleStart').click(); return true; },
  showTitle: () => { showTitle(); return true; },
  setupStep: () => setupStep,
  setStep: n => { showStep(n); return setupStep; },
  setupMode: () => setupMode,
  pickMode: m => { pickMode(m); return setupMode; },
  /* v17 art-direction proof: geometry census of the live scene.
     Pins share ONE lathe geometry across every skin (paintPins only
     rewrites vertex colours); lanes share one plane geometry. A
     family swap must move colours/lights only — never these counts. */
  sceneStats: () => {
    let meshes = 0, verts = 0;
    scene.traverse(o => { if (o.isMesh) { meshes++; const p = o.geometry && o.geometry.attributes && o.geometry.attributes.position; if (p) verts += p.count; } });
    const ca = pinGeo.attributes.color;
    return { meshes, verts, pinVerts: pinGeo.attributes.position.count,
             pinSample: [ +ca.getX(120).toFixed(3), +ca.getY(120).toFixed(3), +ca.getZ(120).toFixed(3) ] };
  },
  laneChoices: () => [...document.querySelectorAll('#setupLanes [data-skin]')].map(b => b.dataset.skin),
  pickChar: (who, id) => { pickChar(who, id); return { p1: p1CharId, p2: p2CharId }; },
  startLocal2: (n1, n2, b2) => {
    if (n1) { p1Name = String(n1).toUpperCase().slice(0, 12); save.p1Name = p1Name; }
    if (n2) { p2Name = String(n2).toUpperCase().slice(0, 12); save.p2Name = p2Name; }
    if (b2 && save.balls[b2] && save.balls[b2].owned) p2BallId = b2;
    persist();
    startLocal2();
    return true;
  },
  setSkin: (id) => { if (!SKINS[id]) return false; pickSkin(id); return true; },
  skinId: () => curSkin.id,
  setBallDesign: (id) => { if (id !== null && !BALL_DESIGN_BY_ID[id]) return false; pickDesign(id); return true; },
  debugThrow: p => { if (phase === 'aim' && humanTurn()) { doThrow({ loft: 0, ...p }); return true; } return false; },
  setFast: v => { window.__fast = !!v; },
  startBallLog: () => { ballLog = []; },
  ballLogLen: () => (ballLog || []).length,
  ballLog: () => { const l = ballLog; ballLog = null; return l || []; },
  pauseRender: v => { renderPaused = !!v; },
  renderOnce: () => { renderer.render(scene, camera); return canvas.toDataURL('image/png'); },
};
