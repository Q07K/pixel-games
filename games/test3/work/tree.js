const fs = require("fs");
const P = require("C:/Users/kgh07/AppData/Roaming/moru/skills/codixel/core/pixel.js");

// ---- palettes: muted medieval greens and browns ----------------------------
const leafCols = P.hueRamp(5, { hue: 98, shift: 20, sat: 0.34, light: [0.15, 0.44] });
const barkCols = P.hueRamp(5, { hue: 22, shift: 14, sat: 0.3, light: [0.13, 0.36] });
const grassCols = P.hueRamp(4, { hue: 100, sat: 0.3, light: [0.12, 0.3] });
const appleD = [118, 30, 22], appleM = [176, 54, 34], appleL = [226, 100, 56];
const stem = [62, 44, 22];

// ---- scene: ground at y = 0 ------------------------------------------------
const W = 110, H = 88, OX = -55, OY = -78;

const treeOpts = {
  x: 0, base: 0, trunk: 18, width: 3.0, depth: 3,
  spread: 0.62, up: 0.16, decay: 0.74, jitter: 0.5, three: 0.4,
  clumpR: [4.5, 7.5], tipClumps: 4, midLeaves: 1,
  cols: leafCols, bark: barkCols, seed: 9,
  cell: 2.2, edge: 0.68, gaps: 0.07, ambient: 0.22,
};

const makeBuf = () => {
  const b = new P.Buf(W, H);
  b.ox = OX; b.oy = OY;
  return b;
};

// static ground layer (grass), drawn once and reused in every frame
const groundBuf = makeBuf();
const rng = P.rng(4);
const blades = [];
for (let i = 0; i < 130; i++) {
  const x = -50 + rng() * 100, h = 2 + Math.floor(rng() * 3), lean = (rng() - 0.5) * 1.6;
  blades.push({ x, h, lean, c: grassCols[Math.floor(rng() * grassCols.length)] });
}
for (const bl of blades)
  for (let k = 0; k <= bl.h; k++)
    groundBuf.pset(Math.round(bl.x + (bl.lean * k) / bl.h), -k, bl.c);

// wind sway: same seed every frame, only the wind phase changes.
// every frame starts as a copy of the ground layer, tree draws on top.
const drawTree = (phase) => {
  const b = makeBuf();
  b.px.set(groundBuf.px);
  P.branchTree(b, { ...treeOpts, wind: { phase, amp: 1.6, flutter: 0.45 } });
  return b;
};

// leaf flicker: extra pixels that pop out at crown edges (silhouette motion)
const still = drawTree(0);
const moved = drawTree(0.5);

const N = 48;
const swayFrames = [];
for (let k = 0; k < N; k++) swayFrames.push(drawTree(k / N));

const flick = P.leafFlicker(still, moved, N, { density: 0.09 });
for (let k = 0; k < N; k++)
  for (let i = 0; i < still.px.length; i++)
    if (flick[k].px[i] >>> 24 && flick[k].px[i] !== still.px[i])
      swayFrames[k].px[i] = flick[k].px[i];

// ---- apples ------------------------------------------------------------------
const anchors = [
  { x: -19, y: -40, ph: 0.1 },
  { x: 13, y: -44, ph: 0.6 },
  { x: 24, y: -36, ph: 0.35 }, // this one falls
  { x: -6, y: -33, ph: 0.8 },
];
const FALL = anchors[2];

const drawApple = (buf, x, y, alpha = 1) => {
  const dots = [
    [0, 0, appleM], [-1, 0, appleD], [1, 0, appleD], [0, -1, appleM],
    [0, 1, appleD], [-1, -1, appleL], [1, -1, appleD], [-1, 1, appleD], [1, 1, appleD],
  ];
  for (const [dx, dy, c] of dots) P.blend(buf, x + dx, y + dy, c, alpha);
  P.blend(buf, x, y - 2, stem, alpha); // stem
};

// falling apple timing
const START = 14, G = 0.3;
const restY = -1;
let landK = START;
while (FALL.y + G * (landK - START + 1) ** 2 < restY) landK++;
const fadeA = landK + 9, fadeB = landK + 12; // ground apple fades out
const growA = N - 4; // reappears on the tree at the end of the loop

const appleXY = (a) => {
  const dx = Math.sin(Math.PI * 2 * (0 - a.ph)) * 1.4; // sway like the leaves
  return [a.x + dx, a.y];
};

for (let k = 0; k < N; k++) {
  const buf = swayFrames[k]; // already has ground + tree

  for (const a of anchors) {
    if (a === FALL) {
      if (k >= START && k < fadeB) continue; // hanging apple is the falling one
      const al = k < START ? 1 : k >= fadeA && k < fadeB ? 1 - (k - fadeA) / (fadeB - fadeA) : k >= growA ? (k - growA) / (N - growA) : 1;
      const [x, y] = appleXY(a);
      drawApple(buf, x, y, al);
      continue;
    }
    const [x, y] = appleXY(a);
    drawApple(buf, x, y);
  }

  if (k >= START) {
    let x = FALL.x, y;
    if (k < landK) {
      y = FALL.y + G * (k - START + 1) ** 2;
    } else if (k < landK + 2) {
      y = restY;
    } else if (k === landK + 2) {
      y = restY - 2; x += 1; // small bounce
    } else if (k < landK + 4) {
      y = restY - 1; x += 1;
    } else if (k < landK + 5) {
      y = restY; x += 2;
    } else {
      y = restY; x += 2;
    }
    const al = k >= fadeA ? 1 - P.clamp((k - fadeA) / (fadeB - fadeA)) : 1;
    if (al > 0) drawApple(buf, x, y, al);
  }
}

// ---- preview sheet ------------------------------------------------------------
const items = [];
for (const k of [0, 10, 18, 22, 26, 34, 42, 47])
  items.push({ buf: swayFrames[k], label: "f" + (k + 1), scale: 3 });
items.push({ buf: swayFrames[0], label: "1x", scale: 1 });
P.save(P.sheet(items, { cols: 3, gap: 6 }), "sheets/tree_1.png");

fs.writeFileSync("sheets/tree_1.gif", P.gif(swayFrames, { delay: 85, scale: 3, loop: true }));
console.log("landK:", landK, "colorCount:", JSON.stringify(P.colorCount(swayFrames[0])));

module.exports = { frames: swayFrames, W, H, OX, OY };