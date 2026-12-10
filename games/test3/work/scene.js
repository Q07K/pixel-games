const fs = require("fs");
const P = require("C:/Users/kgh07/AppData/Roaming/moru/skills/codixel/core/pixel.js");
const tree = require("./tree.js");
const fire = require("./campfire.js");
const ground = require("./ground.js");

const T = { grass: ground.tiles[0], flowers: ground.tiles[1], dirt: ground.tiles[2], gravel: ground.tiles[3], cobble: ground.tiles[4], mud: ground.tiles[5] };
const S = ground.S;

// ---- scene layout ----------------------------------------------------------------
const W = 640, H = 200, HORIZON = 96;
const TREE = { x: 110, base: 158 };     // apple tree ground point
const FIRE = { x: 430, base: 164 };     // campfire ground point

const newBuf = () => {
  const b = new P.Buf(W, H);
  b.ox = 0; b.oy = 0;
  return b;
};
const blit = (dst, src, dx, dy) => { // src buffer drawn with its world offset
  for (let y = 0; y < src.h; y++)
    for (let x = 0; x < src.w; x++) {
      const c = src.px[y * src.w + x];
      if (c >>> 24) dst.pset(dx + x, dy + y, c);
    }
};
const shadeEll = (buf, x, y, rx, ry, col, a) => {
  for (let j = -ry; j <= ry; j++)
    for (let i = -rx; i <= rx; i++) {
      const q = (i / rx) ** 2 + (j / ry) ** 2;
      if (q > 1) continue;
      P.blend(buf, x + i, y + j, col, a * (q > 0.55 ? 0.55 : 1));
    }
};

// ---- sky and distant treeline ---------------------------------------------------------
const skyTop = [74, 88, 106], skyMid = [124, 138, 146], skyLow = [176, 180, 160], skyHaze = [206, 200, 172];
const sky = newBuf();
P.sky(sky, { cols: [skyTop, skyMid, skyLow, skyHaze], y0: 0, y1: HORIZON, dither: 0.2 });
P.clouds(sky, {
  base: 74, h: 40, cols: [[196, 200, 198], [214, 216, 208], [232, 230, 216]],
  hazeCol: skyLow, haze: 0.3, seed: 7, amount: 0.5, t: 0, T: 1,
});
// haze band at the horizon, fading into the sky
for (let y = HORIZON - 10; y < HORIZON; y++) {
  const a = ((y - (HORIZON - 10)) / 10) * 0.7;
  for (let x = 0; x < W; x++) P.blend(sky, x, y, skyHaze, a);
}

// far trees sit just below the horizon, hazed toward the sky colour
// P.hueRamp returns packed ints; P.tree's haze mixes with array access, so unpack
const farCols = [
  P.hueRamp(4, { hue: 100, sat: 0.22, light: [0.26, 0.42] }).map(P.unpack),
  P.hueRamp(4, { hue: 92, sat: 0.2, light: [0.23, 0.39] }).map(P.unpack),
];
const farBark = P.hueRamp(3, { hue: 22, shift: 8, sat: 0.2, light: [0.16, 0.3] }).map(P.unpack);
const farTrees = [];
{
  const r = P.rng(31);
  for (let i = 0; i < 9; i++)
    farTrees.push({
      x: 8 + i * 72 + r() * 22, base: HORIZON + 6 + r() * 6, h: 15 + r() * 11,
      rx: 11 + r() * 6, ry: 9 + r() * 5, cols: farCols[i % 2], seed: 40 + i,
    });
}

// ---- ground layout (which tile at which pixel) --------------------------------------
const rng = P.rng(17);
const noiseWob = (x, k) => Math.sin(x * 0.045 + k) * 4 + Math.sin(x * 0.013 + k * 2) * 7;
// dirt road: a wavy horizontal band across the lower third
const roadY = (x) => 172 + noiseWob(x, 1.3);
// gravel: a clearing ring around the campfire
const inClear = (x, y) => Math.hypot((x - FIRE.x) / 52, (y - FIRE.base) / 20) < 1;
const inRoad = (x, y) => Math.abs(y - roadY(x)) < 8;
const flowerPatches = [];
for (let i = 0; i < 5; i++)
  flowerPatches.push({
    x: 12 + Math.floor(rng() * (W - 40)), y: HORIZON + 8 + Math.floor(rng() * 52),
  });
const nearFlower = (x, y) => flowerPatches.some((p) => Math.abs(x - p.x) < 9 && Math.abs(y - p.y) < 9);

const tileAt = (buf, x, y) => {
  let t = T.grass;
  if (inRoad(x, y)) t = T.dirt;
  if (inClear(x, y)) t = Math.hypot((x - FIRE.x) / 52, (y - FIRE.base) / 20) > 0.82 ? T.gravel : T.cobble;
  if (nearFlower(x, y) && t === T.grass) t = T.flowers;
  buf.pset(x, y, t.get(((x % S) + S) % S, ((y % S) + S) % S));
};

// ---- static layer: sky + treeline + ground + grass tufts -------------------------------
const base = newBuf();
for (let y = 0; y < HORIZON; y++)
  for (let x = 0; x < W; x++) base.pset(x, y, sky.get(x, y));
for (const t of farTrees)
  P.tree(base, {
    x: t.x, base: t.base, h: t.h, rx: t.rx, ry: t.ry,
    cols: t.cols, bark: farBark, seed: t.seed, ambient: 0.34,
    haze: 0.5, hazeCol: skyLow, clumps: 26, trunk: 2, clumpR: [3, 5],
  });
for (let y = HORIZON; y < H; y++)
  for (let x = 0; x < W; x++) tileAt(base, x, y);

// break the tile grid with large-scale light and shade
const sunLit = [150, 150, 96], shadowed = [24, 32, 26];
for (let y = HORIZON; y < H; y++)
  for (let x = 0; x < W; x++) {
    const v = P.fbm(x * 0.018, y * 0.022, 2, 77) - 0.5;
    if (v > 0.06) P.blend(base, x, y, sunLit, v * 0.4);
    else P.blend(base, x, y, shadowed, -v * 0.42);
  }
// the ground darkens slightly with distance from the camera
for (let y = HORIZON; y < H; y++)
  for (let x = 0; x < W; x++)
    P.blend(base, x, y, [40, 44, 60], (1 - (y - HORIZON) / (H - HORIZON)) * 0.16);

// soft shadows under the two big props
shadeEll(base, TREE.x + 4, TREE.base + 1, 26, 6, [26, 30, 24], 0.34);
shadeEll(base, FIRE.x + 3, FIRE.base + 1, 15, 5, [26, 30, 24], 0.3);

// grass tufts in front of the props so they sit in the ground
const tuftBuf = newBuf();
const grassPal = P.hueRamp(4, { hue: 86, shift: 12, sat: 0.38, light: [0.26, 0.52] });
P.grass(tuftBuf, {
  x0: TREE.x - 30, x1: TREE.x + 30, count: 46, ground: () => TREE.base + 1,
  hmin: 2, hmax: 4, cols: grassPal, t: 0, sway: 0.4, freq: 0,
});
P.grass(tuftBuf, {
  x0: FIRE.x - 22, x1: FIRE.x + 22, count: 26, ground: () => FIRE.base + 1,
  hmin: 2, hmax: 3, cols: grassPal, t: 0, sway: 0.4, freq: 0, seed: 5,
});
for (let i = 0; i < tuftBuf.px.length; i++) if (tuftBuf.px[i] >>> 24) base.px[i] = tuftBuf.px[i];

// ---- frames ----------------------------------------------------------------------------
const N = 48;
const frames = [];
for (let k = 0; k < N; k++) {
  const buf = new P.Buf(W, H);
  buf.ox = 0; buf.oy = 0;
  buf.px.set(base.px);
  blit(buf, tree.frames[k], TREE.x + tree.OX, TREE.base + tree.OY + 1);
  blit(buf, fire.frames[k % fire.frames.length], FIRE.x + fire.OX, FIRE.base + fire.OY + 1);
  frames.push(buf);
}

// ---- preview ---------------------------------------------------------------------------
P.save(P.sheet([{ buf: frames[0], label: "f1", scale: 2 }, { buf: frames[18], label: "f19", scale: 2 }, { buf: frames[30], label: "f31", scale: 2 }, { buf: frames[0], label: "1x", scale: 1 }], { cols: 2, gap: 8 }), "sheets/scene_1.png");
fs.writeFileSync("sheets/scene_1.gif", P.gif(frames, { delay: 85, scale: 2, loop: true }));
console.log("scene frames:", frames.length);

module.exports = { base, frames, W, H, HORIZON, TREE, FIRE, roadY, shadeEll };