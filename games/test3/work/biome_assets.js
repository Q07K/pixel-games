const fs = require("fs");
const P = require("C:/Users/kgh07/AppData/Roaming/moru/skills/codixel/core/pixel.js");

// Geometry mirrors tree.js / campfire.js so the packs slot into the same anchors.
const TW = 110, TH = 88, TOX = -55, TOY = -78;   // tree pack
const FW = 96, FH = 84, FOX = -48, FOY = -76;    // fire/prop pack
const N = 48;                                    // tree frames
const NF = 28;                                   // prop frames

const mkTree = () => { const b = new P.Buf(TW, TH); b.ox = TOX; b.oy = TOY; return b; };
const mkFire = () => { const b = new P.Buf(FW, FH); b.ox = FOX; b.oy = FOY; return b; };

const unpack = (i) => P.unpack(i);
const glowPass = (buf, glow, cx, cy, rad, str) => {
  for (let y = buf.oy; y < buf.oy + buf.h; y++)
    for (let x = buf.ox; x < buf.ox + buf.w; x++) {
      const i = (y - buf.oy) * buf.w + (x - buf.ox);
      if (!(buf.px[i] >>> 24)) continue;
      const d = Math.hypot(x - cx, (y - cy) * 0.8);
      if (d > rad) continue;
      buf.px[i] = P.col(P.mix(unpack(buf.px[i]), glow, str * (1 - d / rad)));
    }
};
// soft radial glow that does NOT need existing pixels (for ground auras)
const aura = (buf, glow, cx, cy, rx, ry, a) => {
  for (let y = -ry; y <= ry; y++)
    for (let x = -rx; x <= rx; x++) {
      const q = (x / rx) ** 2 + (y / ry) ** 2;
      if (q > 1) continue;
      P.blend(buf, cx + x, cy + y, glow, a * (1 - q));
    }
};

// ------------------------------------------------------------------
// shared ground tufts (like tree.js) — tinted per biome
const tuftLayer = (pal, seed) => {
  const b = mkTree();
  const rng = P.rng(seed);
  for (let i = 0; i < 130; i++) {
    const x = -50 + rng() * 100, h = 2 + Math.floor(rng() * 3), lean = (rng() - 0.5) * 1.6;
    const c = pal[Math.floor(rng() * pal.length)];
    for (let k = 0; k <= h; k++) b.pset(Math.round(x + (lean * k) / h), -k, c);
  }
  return b;
};

// rising particles: each has a lane; position wraps over the N-frame loop
const particles = (n, seed, mk) => {
  const r = P.rng(seed);
  return Array.from({ length: n }, (_, i) => mk(r, i));
};
const drawRisers = (buf, list, k, N, mk) => {   // mk(p, part) -> {x,y,c,a} | null
  for (const pt of list) {
    const p = (k / N + pt.off) % 1;
    const d = mk(p, pt);
    if (d) P.blend(buf, Math.round(d.x), Math.round(d.y), d.c, d.a);
  }
};

// ==================================================================
// 1) SWAMP — giant spotted mushroom, pulsing purple aura, drifting spores
// ==================================================================
const capCols = P.hueRamp(5, { hue: 286, shift: 30, sat: 0.32, light: [0.2, 0.5] });
const gillCols = P.hueRamp(3, { hue: 280, shift: 10, sat: 0.22, light: [0.12, 0.26] });
const stemCols = P.hueRamp(4, { hue: 64, shift: 8, sat: 0.1, light: [0.32, 0.6] });
const swampTuft = P.hueRamp(4, { hue: 130, shift: 18, sat: 0.2, light: [0.12, 0.26] });
const SPORE = [214, 236, 170];
const swampGround = tuftLayer(swampTuft, 4);
const spores = particles(12, 9, (r) => ({
  x0: -26 + r() * 52, y0: -6 - r() * 26, rise: 26 + r() * 26,
  off: r(), sway: 2 + r() * 3, ph: r() * 6.28,
}));
const swampTreeFrames = [];
for (let k = 0; k < N; k++) {
  const b = mkTree();
  b.px.set(swampGround.px);
  const pulse = 0.5 + 0.5 * Math.sin((k / N) * Math.PI * 2);
  aura(b, [150, 90, 190], 0, -2, 30, 9, 0.16 + 0.1 * pulse);   // ground aura
  // stem (slightly bent) + gill underside
  P.solid(b, [P.cap(-2, -1, 1, -30, 5.5, 4.2)], stemCols, { ambient: 0.24, k: 0.7 });
  P.solid(b, [P.ell(1, -31, 17, 4.5, 0)], gillCols, { ambient: 0.2, k: 0.7 });
  // big spotted cap
  P.solid(b, [P.ell(0, -36, 22, 9.5, 0)], capCols, { ambient: 0.26, k: 0.8 });
  const spotA = 0.65 + 0.35 * pulse;
  for (const [sx, sy, sr] of [[-11, -38, 2.6], [6, -41, 3], [13, -36, 2], [-2, -34, 1.8], [-16, -34, 1.6]])
    P.solid(b, [P.ell(sx, sy, sr, sr * 0.6, 0)], [[238, 228, 240]], { ambient: 0.1, k: 0.2 + spotA * 0.2 });
  // baby mushrooms at the base
  for (const [mx, s] of [[-20, 0.45], [17, 0.35], [22, 0.5]]) {
    P.solid(b, [P.cap(mx, 0, mx, -7 * s * 2, 2.4 * s + 1, 1.8 * s + 0.6)], stemCols, { ambient: 0.24, k: 0.6 });
    P.solid(b, [P.ell(mx, -8 * s * 2, 5.5 * s + 1.5, 3.4 * s + 1, 0)], capCols, { ambient: 0.24, k: 0.7 });
  }
  glowPass(b, [190, 120, 220], 0, -34, 30, 0.18 + 0.14 * pulse);
  drawRisers(b, spores, k, N, (p, pt) => ({
    x: pt.x0 + Math.sin(p * 6 + pt.ph) * pt.sway,
    y: pt.y0 - p * pt.rise,
    c: SPORE,
    a: 0.7 * (1 - p) * (p < 0.1 ? p / 0.1 : 1),
  }));
  swampTreeFrames.push(b);
}
P.save(P.pack(swampTreeFrames, { pad: 0 }), "sheets/tree_swamp.png");

// ==================================================================
// 2) EMBER — scorched dead tree, faint ember glow + rising embers
// ==================================================================
const emberLeaf = P.hueRamp(5, { hue: 14, shift: 28, sat: 0.55, light: [0.14, 0.42] });
const charBark = P.hueRamp(4, { hue: 12, shift: 8, sat: 0.16, light: [0.07, 0.2] });
const emberTuft = P.hueRamp(4, { hue: 24, shift: 12, sat: 0.14, light: [0.12, 0.26] });
const treeOpts = {
  x: 0, base: 0, trunk: 18, width: 2.6, depth: 3,
  spread: 0.62, up: 0.16, decay: 0.74, jitter: 0.5, three: 0.4,
  clumpR: [4, 6.5], tipClumps: 3, midLeaves: 1,
  cols: emberLeaf, bark: charBark, seed: 9,
  cell: 2.2, edge: 0.68, gaps: 0.17, ambient: 0.22,   // gappy = scorched
};
const emberGround = tuftLayer(emberTuft, 8);
const embers = particles(14, 21, (r) => ({
  x0: -22 + r() * 44, y0: -18 - r() * 34, rise: 30 + r() * 34,
  off: r(), sway: 1.5 + r() * 3, ph: r() * 6.28,
}));
const emberFrames = [];
for (let k = 0; k < N; k++) {
  const b = mkTree();
  b.px.set(emberGround.px);
  P.branchTree(b, { ...treeOpts, wind: { phase: k / N, amp: 1.2, flutter: 0.3 } });
  const pulse = 0.5 + 0.5 * Math.sin((k / N) * Math.PI * 2 + 1.3);
  glowPass(b, [240, 110, 40], 0, -40, 34, 0.12 + 0.09 * pulse);   // canopy smoulders
  aura(b, [230, 100, 40], 0, -1, 26, 7, 0.05 + 0.04 * pulse);
  drawRisers(b, embers, k, N, (p, pt) => ({
    x: pt.x0 + Math.sin(p * 7 + pt.ph) * pt.sway,
    y: pt.y0 - p * pt.rise,
    c: p < 0.5 ? [255, 190, 90] : [255, 120, 50],
    a: 0.85 * (1 - p) * (p < 0.08 ? p / 0.08 : 1),
  }));
  emberFrames.push(b);
}
P.save(P.pack(emberFrames, { pad: 0 }), "sheets/tree_ember.png");

// ==================================================================
// 3) ICE — frosted conifer, twinkling frost glints + falling snow
// ==================================================================
const iceLeaf = P.hueRamp(5, { hue: 196, shift: 14, sat: 0.28, light: [0.3, 0.72] });
const iceBark = P.hueRamp(4, { hue: 212, shift: 10, sat: 0.1, light: [0.24, 0.44] });
const snowTuft = P.hueRamp(4, { hue: 200, shift: 14, sat: 0.12, light: [0.3, 0.58] });
const snowGround = tuftLayer(snowTuft, 15);
const flakes = particles(34, 33, (r) => ({
  x0: -46 + r() * 92, y0: -8 - r() * 62, fall: 66 + r() * 16,
  off: r(), sway: 1.5 + r() * 2.5, ph: r() * 6.28,
}));
const glints = particles(9, 41, (r) => ({ x: -18 + r() * 36, y: -14 - r() * 46, off: r() }));
const iceFrames = [];
for (let k = 0; k < N; k++) {
  const b = mkTree();
  b.px.set(snowGround.px);
  P.conifer(b, { x: 0, base: 0, h: 66, rx: 17, width: 1.5, bark: iceBark, cols: iceLeaf, seed: 12, bare: 8 });
  // snow caps: bright pixels along the top of each tier (deterministic hash)
  for (const g of glints) {
    const tw = Math.sin((k / N) * Math.PI * 2 + g.off * 6.28);
    if (tw > 0.55) P.blend(b, g.x, g.y, [240, 250, 255], 0.5 + 0.5 * tw);
  }
  drawRisers(b, flakes, k, N, (p, pt) => ({
    x: pt.x0 + Math.sin(p * 5 + pt.ph) * pt.sway,
    y: pt.y0 + p * pt.fall,                    // falls downward
    c: [238, 246, 252],
    a: 0.8 * (p < 0.08 ? p / 0.08 : 1 - p * 0.6),
  }));
  iceFrames.push(b);
}
P.save(P.pack(iceFrames, { pad: 0 }), "sheets/tree_ice.png");

// ==================================================================
// PROP BASE (campfire stones+logs, tinted per biome) — reused by the 3 prop packs
// ==================================================================
const propRng = P.rng(7);
const stones = [];
for (let i = 0; i < 5; i++) {
  const a = Math.PI * (1.1 + (i / 4) * 0.8);
  stones.push({ x: Math.cos(a) * 24, y: -2 + Math.sin(a) * 6.5, rx: 5 + propRng() * 2, ry: 4 + propRng() * 1.5, rot: propRng() * 3, back: true });
}
for (let i = 0; i < 5; i++) {
  const a = Math.PI * (0.12 + (i / 4) * 0.76);
  stones.push({ x: Math.cos(a) * 24, y: 1 + Math.sin(a) * 5.5, rx: 5 + propRng() * 2.2, ry: 4 + propRng() * 1.5, rot: propRng() * 3, back: false });
}
const drawStones = (buf, list, cols) => {
  for (const s of list) P.solid(buf, [P.ell(s.x, s.y, s.rx, s.ry, s.rot)], cols, { ambient: 0.24, k: 0.7 });
};
const propBase = (stoneCols, logCols) => {
  const b = mkFire();
  drawStones(b, stones.filter((s) => s.back), stoneCols);
  P.solid(b, [P.cap(-17, -3, -3, -23, 3.6, 2.6), P.cap(16, -2, 3, -22, 3.6, 2.6), P.cap(-9, -2, 9, -13, 3.1, 2.4)], logCols, { ambient: 0.24, k: 0.7 });
  P.solid(b, [P.cap(-15, -2, 13, -1, 3.8, 3.3)], logCols, { ambient: 0.24, k: 0.7 });
  drawStones(b, stones.filter((s) => !s.back), stoneCols);
  return b;
};

// ---- 4) SWAMP PROP — glowing mushroom ring, spores, pulsing aura --------------------
const gShroomCap = P.hueRamp(5, { hue: 292, shift: 26, sat: 0.4, light: [0.24, 0.56] });
const gShroomStem = P.hueRamp(3, { hue: 70, shift: 6, sat: 0.08, light: [0.4, 0.66] });
const swampPropBase = propBase(
  P.hueRamp(5, { hue: 160, shift: 20, sat: 0.1, light: [0.16, 0.44] }),
  P.hueRamp(4, { hue: 40, shift: 10, sat: 0.18, light: [0.16, 0.38] }),
);
const propSpores = particles(8, 51, (r) => ({ x0: -14 + r() * 28, y0: -10 - r() * 10, rise: 18 + r() * 16, off: r(), sway: 2 + r() * 2, ph: r() * 6.28 }));
const shroomPropFrames = [];
for (let k = 0; k < NF; k++) {
  const b = mkFire();
  b.px.set(swampPropBase.px);
  const pulse = 0.5 + 0.5 * Math.sin((k / NF) * Math.PI * 2);
  aura(b, [150, 90, 190], 0, 0, 30, 9, 0.14 + 0.1 * pulse);
  for (const [mx, mh, cr] of [[0, 20, 9], [-13, 12, 6], [12, 10, 5]]) {
    P.solid(b, [P.cap(mx, 0, mx, -mh, 2.6, 1.8)], gShroomStem, { ambient: 0.24, k: 0.7 });
    P.solid(b, [P.ell(mx, -mh - 1, cr, cr * 0.55, 0)], gShroomCap, { ambient: 0.26, k: 0.8 });
    P.blend(b, mx - 1, -mh - 2, [240, 232, 244], 0.5 + 0.5 * pulse);
    P.blend(b, mx + 2, -mh - 1, [240, 232, 244], 0.4 + 0.4 * pulse);
  }
  glowPass(b, [190, 120, 220], 0, -16, 26, 0.2 + 0.14 * pulse);
  drawRisers(b, propSpores, k, NF, (p, pt) => ({
    x: pt.x0 + Math.sin(p * 6 + pt.ph) * pt.sway, y: pt.y0 - p * pt.rise,
    c: [206, 236, 170], a: 0.7 * (1 - p) * (p < 0.1 ? p / 0.1 : 1),
  }));
  shroomPropFrames.push(b);
}
P.save(P.pack(shroomPropFrames, { pad: 0 }), "sheets/fire_shroom.png");

// ---- 5) VOLCANO PROP — lava vent + embers + smoke -----------------------------------
const lavaCols = [
  [70, 10, 6], [130, 26, 8], [190, 56, 12], [230, 104, 24],
  [250, 164, 54], [255, 214, 110], [255, 246, 200],
];
const ventBase = propBase(
  P.hueRamp(5, { hue: 200, shift: 8, sat: 0.06, light: [0.1, 0.3] }),     // charred stones
  P.hueRamp(4, { hue: 16, shift: 8, sat: 0.2, light: [0.08, 0.22] }),     // charred logs
);
const mainFlame = new P.Flame({ height: 30, width: 10, speed: 3.8, fx: 0.16, fy: 0.11, rough: 1.4, sway: 1.6, swayAmp: 5, bits: 0.3, cols: lavaCols, seed: 13 });
const sideL = new P.Flame({ height: 13, width: 5, speed: 4.1, fx: 0.2, fy: 0.13, rough: 1.5, sway: 2, swayAmp: 3.5, bits: 0.1, cols: lavaCols, seed: 29 });
const sideR = new P.Flame({ height: 15, width: 5, speed: 3.5, fx: 0.2, fy: 0.13, rough: 1.5, sway: 2, swayAmp: 3.5, bits: 0.1, cols: lavaCols, seed: 37 });
const smoke = new P.Smoke({ height: 32, width: 3.5, speed: 1.8, fx: 0.12, fy: 0.09, rough: 1.3, calm: 0.03, sway: 0.7, swayAmp: 6, warp: 45, cut: 0.02, gain: 1.05, dither: 0.55, cols: [[70, 62, 60], [104, 94, 88], [142, 130, 120]], seed: 19 });
const ventSparks = particles(7, 57, (r) => ({ x0: -8 + r() * 16, y0: -14 - r() * 8, rise: 20 + r() * 14, off: r(), sway: 1.5 + r() * 2, ph: r() * 6.28 }));
const ventFrames = [];
for (let k = 0; k < NF; k++) {
  const b = mkFire();
  b.px.set(ventBase.px);
  smoke.draw(b, 0, -22, k + 5);
  mainFlame.draw(b, 0, -8, k);
  sideL.draw(b, -11, -4, k + 9);
  sideR.draw(b, 11, -4, k + 17);
  glowPass(b, [255, 140, 60], 0, -12, 30, 0.26);
  drawRisers(b, ventSparks, k, NF, (p, pt) => ({
    x: pt.x0 + Math.sin(p * 7 + pt.ph) * pt.sway, y: pt.y0 - p * pt.rise,
    c: p < 0.5 ? [255, 200, 100] : [255, 120, 50], a: 0.85 * (1 - p),
  }));
  ventFrames.push(b);
}
P.save(P.pack(ventFrames, { pad: 0 }), "sheets/fire_vent.png");

// ---- 6) ICE PROP — frost brazier, pale-blue fire + ground mist -----------------------
const frostCols = [
  [18, 46, 86], [32, 80, 136], [64, 132, 190], [116, 186, 228],
  [172, 220, 244], [220, 240, 252], [246, 252, 255],
];
const frostBase = propBase(
  P.hueRamp(5, { hue: 208, shift: 12, sat: 0.12, light: [0.22, 0.54] }),
  P.hueRamp(4, { hue: 210, shift: 10, sat: 0.1, light: [0.24, 0.42] }),
);
const frostFlame = new P.Flame({ height: 26, width: 9, speed: 2.8, fx: 0.14, fy: 0.1, rough: 1.2, sway: 1.1, swayAmp: 4, bits: 0.22, cols: frostCols, seed: 23 });
const frostWisp = new P.Flame({ height: 14, width: 5, speed: 3.2, fx: 0.2, fy: 0.13, rough: 1.4, sway: 2.2, swayAmp: 4, bits: 0.1, cols: frostCols, seed: 31 });
const frostFrames = [];
for (let k = 0; k < NF; k++) {
  const b = mkFire();
  b.px.set(frostBase.px);
  frostFlame.draw(b, 0, -8, k);
  frostWisp.draw(b, -9, -3, k + 7);
  frostWisp.draw(b, 9, -3, k + 15);
  glowPass(b, [150, 210, 250], 0, -12, 28, 0.22);
  P.mist(b, { x: 0, y: 2, w: 34, h: 9, below: 3, t: k / NF, T: 1, rise: 0.2, col: [208, 228, 244], alpha: [0.08, 0.16, 0.26, 0.36] });
  frostFrames.push(b);
}
P.save(P.pack(frostFrames, { pad: 0 }), "sheets/fire_frost.png");

// ---- preview sheet + manifest --------------------------------------------------------
const items = [];
for (const [lbl, fr] of [["tree_swamp", swampTreeFrames[8]], ["tree_ember", emberFrames[8]], ["tree_ice", iceFrames[8]],
  ["fire_shroom", shroomPropFrames[6]], ["fire_vent", ventFrames[10]], ["fire_frost", frostFrames[6]]])
  items.push({ buf: fr, label: lbl, scale: 3 });
P.save(P.sheet(items, { cols: 3, gap: 8 }), "sheets/biome_props.png");

const treeMeta = (file) => `{ src: "${file}", w: ${TW}, h: ${TH}, count: ${N}, anchor: [55, 77] }`;
const fireMeta = (file) => `{ src: "${file}", w: ${FW}, h: ${FH}, count: ${NF}, anchor: [48, 75] }`;
fs.writeFileSync("sheets/game_pack_biome.js", `window.BPACKS = {
  tree: [${treeMeta("tree_pack.png")}, ${treeMeta("tree_swamp.png")}, ${treeMeta("tree_ember.png")}, ${treeMeta("tree_ice.png")}],
  fire: [${fireMeta("fire_pack.png")}, ${fireMeta("fire_shroom.png")}, ${fireMeta("fire_vent.png")}, ${fireMeta("fire_frost.png")}],
};\n`);
console.log("ok");