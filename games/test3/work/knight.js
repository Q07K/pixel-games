const fs = require("fs");
const P = require("C:/Users/kgh07/AppData/Roaming/moru/skills/codixel/core/pixel.js");

// ---- palettes -----------------------------------------------------------------
const steel = P.hueRamp(5, { hue: 212, shift: 14, sat: 0.16, light: [0.18, 0.62] });
const darkSteel = P.hueRamp(4, { hue: 214, shift: 10, sat: 0.14, light: [0.12, 0.42] });
const leather = P.hueRamp(4, { hue: 24, shift: 10, sat: 0.4, light: [0.14, 0.38] });
const red = P.hueRamp(4, { hue: 4, shift: 10, sat: 0.52, light: [0.2, 0.52] });
const gold = P.hueRamp(3, { hue: 42, shift: 8, sat: 0.55, light: [0.3, 0.6] });
const dark = [22, 20, 24];

// ---- canvas: 32 x 48, ground at y = 45 -------------------------------------------
const W = 32, H = 48, GROUND = 45;
const newBuf = () => {
  const b = new P.Buf(W, H);
  b.ox = 0; b.oy = 0;
  return b;
};

// ---- the knight ------------------------------------------------------------------
const drawKnight = (buf) => {
  const cx = 16;

  // under-suit: torso and limbs, dark so gaps between parts read as shadow
  P.solid(buf, [
    P.cap(cx, 14, cx, 27, 4.8, 5.2),             // torso
    P.cap(13.8, 30, 13.8, 41, 2.2, 1.8),          // left leg
    P.cap(18.2, 30, 18.2, 41, 2.2, 1.8),          // right leg
  ], darkSteel, { ambient: 0.3, k: 0.7 });

  // red tabard: wide enough that the chest plate leaves red at the sides
  P.solid(buf, [
    P.ell(cx, 20, 5.8, 7.0),
    P.cap(cx, 26, cx, 36, 5.4, 4.4),
  ], red, { ambient: 0.26, k: 0.75 });
  // skirt split so the legs show through
  for (let y = 31; y <= 38; y++) for (const x of [15, 16, 17]) {
    const c = buf.get(x, y);
    if (c >>> 24) P.blend(buf, x, y, dark, 0.55);
  }

  // steel chest plate over the tabard, narrower than it
  P.solid(buf, [
    P.cap(cx, 15, cx, 22, 4.0, 3.8),
    P.ell(cx, 15, 4.5, 2.5),                     // chest top
  ], steel, { ambient: 0.26, k: 0.85 });
  // gold trim at the plate edge
  for (let x = 12; x <= 20; x++) P.blend(buf, x, 23, gold[1], 0.8);

  // belt
  P.solid(buf, [P.cap(11, 26, 21, 26, 1.4, 1.4)], leather, { ambient: 0.28, k: 0.7 });
  P.blend(buf, 16, 26, gold[2], 1);

  // arms over the tabard so the shoulders read continuous
  P.solid(buf, [
    P.cap(9.6, 16, 9.6, 27, 1.8, 1.5),
    P.cap(22.4, 16, 22.4, 27, 1.8, 1.5),
  ], darkSteel, { ambient: 0.3, k: 0.7 });

  // pauldrons
  P.solid(buf, [
    P.ell(9.6, 15.2, 3.2, 2.6, -0.25),
    P.ell(22.4, 15.2, 3.2, 2.6, 0.25),
  ], steel, { ambient: 0.26, k: 0.85 });

  // sword held point-down, drawn before the gauntlets so the hand closes over the grip
  P.solid(buf, [P.cap(23.4, 29, 23.4, 43, 1.0, 0.6)], steel, { ambient: 0.3, k: 0.85 });
  P.blend(buf, 24, 44, steel[1], 1); P.blend(buf, 23, 44, steel[1], 1); // tip
  P.solid(buf, [P.ell(23.4, 28.6, 2.8, 0.9)], gold, { ambient: 0.3, k: 0.7 }); // crossguard
  P.blend(buf, 23, 26, leather[2], 1); P.blend(buf, 23, 25, leather[2], 1);      // grip
  P.blend(buf, 23, 24, gold[2], 1);                                               // pommel

  // gauntlets
  P.solid(buf, [
    P.ell(9.6, 27.6, 1.7, 1.8),
    P.ell(23.0, 27.4, 1.9, 1.9),
  ], darkSteel, { ambient: 0.28, k: 0.7 });

  // cuisses (thigh plates) with a knee gap, then greaves
  P.solid(buf, [
    P.cap(13.8, 30, 13.8, 35, 2.3, 2.0),
    P.cap(18.2, 30, 18.2, 35, 2.3, 2.0),
  ], steel, { ambient: 0.26, k: 0.8 });
  P.solid(buf, [
    P.ell(13.8, 37.5, 1.9, 1.9),
    P.ell(18.2, 37.5, 1.9, 1.9),
  ], darkSteel, { ambient: 0.28, k: 0.7 });   // knee cops
  P.solid(buf, [
    P.cap(13.8, 40, 13.8, 43, 1.8, 1.7),
    P.cap(18.2, 40, 18.2, 43, 1.8, 1.7),
  ], steel, { ambient: 0.26, k: 0.8 });

  // sabatons (boots), slightly flared
  P.solid(buf, [
    P.ell(13.2, 44, 2.5, 1.9),
    P.ell(18.8, 44, 2.5, 1.9),
  ], leather, { ambient: 0.26, k: 0.75 });

  // helm
  P.solid(buf, [
    P.ell(cx, 8.4, 5.0, 5.2),
    P.cap(cx, 12, cx, 14, 3.0, 3.4),
  ], steel, { ambient: 0.26, k: 0.85 });
  for (let x = 12; x <= 20; x++) P.blend(buf, x, 8, dark, 0.9);   // visor slit
  P.blend(buf, 13, 9, dark, 0.5); P.blend(buf, 19, 9, dark, 0.5);
  P.blend(buf, 15, 11, dark, 0.5); P.blend(buf, 17, 11, dark, 0.5); // breath holes

  // red plume, a solid crest sweeping back-left, held by a gold socket
  P.blend(buf, 16, 3, gold[1], 1);
  const plume = [
    [15, 2], [14, 2], [13, 1], [12, 1], [11, 1],
    [10, 2], [9, 2], [8, 3], [7, 4], [7, 5], [6, 6],
  ];
  for (const [x, y] of plume) {
    P.blend(buf, x, y, red[3], 1);
    if (x > 9) P.blend(buf, x, y + 1, red[2], 0.9);
    else P.blend(buf, x, y + 1, red[1], 0.75);
  }
};

const knight = newBuf();
drawKnight(knight);

// ---- checks ------------------------------------------------------------------
console.log("edgeCheck:", JSON.stringify(P.edgeCheck(knight)));
console.log("colorCount:", JSON.stringify(P.colorCount(knight).map((c) => [c.col, +c.share.toFixed(2)])));

// ---- preview sheet --------------------------------------------------------------
const zoom = new P.Buf(W * 6, H * 6);
zoom.ox = 0; zoom.oy = 0;
P.blitScaled(zoom.px, W * 6, H * 6, knight, 0, 6);
P.save(P.sheet([
  { buf: knight, label: "1x", scale: 4 },
  { buf: zoom, label: "6x", scale: 1 },
], { cols: 2, gap: 8 }), "sheets/knight_1.png");