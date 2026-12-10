const fs = require("fs");
const P = require("C:/Users/kgh07/AppData/Roaming/moru/skills/codixel/core/pixel.js");

// ---- palettes -------------------------------------------------------------
const fireCols = [
  [64, 14, 8], [124, 28, 10], [182, 54, 14], [226, 96, 24],
  [248, 150, 40], [255, 206, 96], [255, 242, 190],
];
const stoneCols = P.hueRamp(5, { hue: 214, sat: 0.13, light: [0.18, 0.5] });
const barkCols = P.hueRamp(5, { hue: 26, shift: 16, sat: 0.42, light: [0.14, 0.4] });
const glow = [255, 150, 70];

// ---- scene size: 96 x 84, ground line at y = 0 -----------------------------
const W = 96, H = 84, OX = -48, OY = -76;

const rng = P.rng(7);
const stones = [];
// back ring (far side, above the ground line)
for (let i = 0; i < 5; i++) {
  const a = Math.PI * (1.1 + (i / 4) * 0.8);
  stones.push({
    x: Math.cos(a) * 24, y: -2 + Math.sin(a) * 6.5,
    rx: 5 + rng() * 2, ry: 4 + rng() * 1.5, rot: rng() * 3, back: true,
  });
}
// front ring (near side, in front of the fire)
for (let i = 0; i < 5; i++) {
  const a = Math.PI * (0.12 + (i / 4) * 0.76);
  stones.push({
    x: Math.cos(a) * 24, y: 1 + Math.sin(a) * 5.5,
    rx: 5 + rng() * 2.2, ry: 4 + rng() * 1.5, rot: rng() * 3, back: false,
  });
}

const drawStones = (buf, list) => {
  for (const s of list) {
    P.solid(buf, [P.ell(s.x, s.y, s.rx, s.ry, s.rot)], stoneCols, { ambient: 0.24, k: 0.7 });
  }
};

const backLogs = (buf) =>
  P.solid(
    buf,
    [
      P.cap(-17, -3, -3, -23, 3.6, 2.6),
      P.cap(16, -2, 3, -22, 3.6, 2.6),
      P.cap(-9, -2, 9, -13, 3.1, 2.4),
    ],
    barkCols,
    { ambient: 0.24, k: 0.7 }
  );

const frontLog = (buf) =>
  P.solid(buf, [P.cap(-15, -2, 13, -1, 3.8, 3.3)], barkCols, { ambient: 0.24, k: 0.7 });

// warm light from the fire on the wood and stones
const fireGlow = (buf) => {
  for (let y = buf.oy; y < buf.oy + buf.h; y++)
    for (let x = buf.ox; x < buf.ox + buf.w; x++) {
      const i = (y - buf.oy) * buf.w + (x - buf.ox);
      if (!(buf.px[i] >>> 24)) continue;
      const d = Math.hypot(x, (y + 8) * 0.8);
      if (d > 30) continue;
      const k = 0.3 * (1 - d / 30);
      buf.px[i] = P.col(P.mix(P.unpack(buf.px[i]), glow, k));
    }
};

// ---- flame ----------------------------------------------------------------
const mainFlame = new P.Flame({
  height: 34, width: 11, speed: 3.6, fx: 0.16, fy: 0.11,
  rough: 1.4, sway: 1.7, swayAmp: 6, bits: 0.3, cols: fireCols, seed: 11,
});
const sideL = new P.Flame({
  height: 15, width: 6, speed: 3.9, fx: 0.2, fy: 0.13,
  rough: 1.5, sway: 2, swayAmp: 4, bits: 0.12, cols: fireCols, seed: 23,
});
const sideR = new P.Flame({
  height: 17, width: 6, speed: 3.4, fx: 0.2, fy: 0.13,
  rough: 1.5, sway: 2, swayAmp: 4, bits: 0.12, cols: fireCols, seed: 37,
});

// ---- frames ---------------------------------------------------------------
const N = 28;
const frames = [];
for (let k = 0; k < N; k++) {
  const buf = new P.Buf(W, H);
  buf.ox = OX; buf.oy = OY;
  drawStones(buf, stones.filter((s) => s.back));
  backLogs(buf);
  frontLog(buf);
  drawStones(buf, stones.filter((s) => !s.back));
  fireGlow(buf);
  mainFlame.draw(buf, 0, -6, k);
  sideL.draw(buf, -10, -3, k + 9);
  sideR.draw(buf, 10, -3, k + 17);
  frames.push(buf);
}

// ---- preview sheet ----------------------------------------------------------
const items = [];
for (const k of [0, 4, 8, 13, 18, 23])
  items.push({ buf: frames[k], label: "f" + (k + 1), scale: 3 });
items.push({ buf: frames[0], label: "f1", scale: 3 }); // loop check
items.push({ buf: frames[N - 1], label: "f" + N, scale: 3 });
items.push({ buf: frames[10], label: "1x", scale: 1 });
P.save(P.sheet(items, { cols: 4, gap: 6 }), "sheets/fire_1.png");

fs.writeFileSync("sheets/fire_1.gif", P.gif(frames, { delay: 70, scale: 3, loop: true }));
console.log("colorCount:", JSON.stringify(P.colorCount(frames[10])));

module.exports = { frames, W, H, OX, OY };