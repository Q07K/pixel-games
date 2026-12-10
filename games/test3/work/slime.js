const fs = require("fs");
const P = require("C:/Users/kgh07/AppData/Roaming/moru/skills/codixel/core/pixel.js");

// ---- palettes --------------------------------------------------------------------
const green = P.hueRamp(6, { hue: 128, shift: 32, sat: 0.62, light: [0.13, 0.6] });
const pale = P.hueRamp(5, { hue: 95, shift: 30, sat: 0.12, light: [0.28, 0.72] }); // hurt flash
const dark = [22, 28, 24];
const white = [236, 248, 240];

// ---- canvas: 44x48 like the knight, ground line at y = 45 -------------------------
// (44 wide so the lunge attack can travel further right inside the cell)
const W = 44, H = 48, G = 45;

const shear = (src, lean, bottomY, hgt) => {
  const out = new P.Buf(src.w, src.h);
  for (let y = 0; y < src.h; y++) {
    const sh = Math.round((lean * (bottomY - y)) / Math.max(1, hgt * 1.1));
    for (let x = 0; x < src.w; x++) {
      const xi = x - sh;
      if (xi < 0 || xi >= src.w) continue;
      out.px[y * src.w + x] = src.px[y * src.w + xi];
    }
  }
  return out;
};

const makeSlime = (o) => {
  const {
    cx = 18, dx = 0, bottomY = G, bw = 10, hgt = 9,
    pal = green, face = "open", mouth = false, gloss = 0.55, lean = 0,
    maw = 0, // open mouth for the lunge attack, 0..1
  } = o;
  const X = cx + dx;
  const b = new P.Buf(W, H);

  // translucent depth: darker toward the rim, lighter inside
  const shade = (x, y) => {
    const d = Math.hypot((x - X) / (bw * 0.95), (bottomY - y) / (hgt * 1.0));
    return 1 - 0.2 * P.clamp((d - 0.6) / 0.4);
  };

  // dome: ellipse centred on the ground line, plus a slight base flare
  P.solid(b, [
    P.ell(X, bottomY, bw, hgt),
    P.ell(X, bottomY - hgt * 0.08, bw * 1.04, Math.max(1.8, hgt * 0.34)),
  ], pal, { ambient: 0.3, k: 0.7, gloss, shine: 9, shade });

  // flat bottom on the ground
  for (let y = bottomY; y < H; y++) for (let x = 0; x < W; x++) b.pset(x, y, 0);

  // wet highlight, top-left
  const hx = X - bw * 0.42, hy = bottomY - hgt * 0.76;
  P.blend(b, hx, hy, white, 0.95);
  P.blend(b, hx + 1, hy, white, 0.75);
  P.blend(b, hx, hy + 1, white, 0.5);

  // ---- face (front, looking right) ----
  const ex1 = Math.round(X + bw * 0.14), ex2 = Math.round(X + bw * 0.54);
  const ey = Math.round(bottomY - Math.max(2, hgt * 0.62));
  if (face === "open") {
    for (const ex of [ex1, ex2]) { b.pset(ex, ey - 1, dark); b.pset(ex, ey, dark); }
    if (mouth) { b.pset(Math.round(X + bw * 0.4), ey + 2, dark); b.pset(Math.round(X + bw * 0.4) + 1, ey + 2, dark); }
  } else if (face === "closed") {
    for (const ex of [ex1, ex2]) { b.pset(ex, ey, dark); b.pset(ex + 1, ey, dark); }
  } else if (face === "x") {
    for (const ex of [ex1, ex2]) {
      b.pset(ex - 1, ey - 1, dark); b.pset(ex + 1, ey - 1, dark); b.pset(ex, ey, dark);
      b.pset(ex - 1, ey + 1, dark); b.pset(ex + 1, ey + 1, dark);
    }
  }
  // maw: dark opening at the front, below the eyes, with a goo drip at full open
  if (maw > 0) {
    const mr = 1.4 + 1.6 * maw;
    const mx = Math.round(X + bw * 0.5), my = ey + 2;
    P.solid(b, [P.ell(mx, my, mr, 0.8 + mr * 0.7)], [16, 22, 18], { ambient: 0.5, k: 0.4 });
    if (maw > 0.8) P.blend(b, mx, my + mr + 0.6, green[1], 0.85); // drool
  }

  return lean ? shear(b, lean, bottomY, hgt) : b;
};

// ---- idle: breathing, one blink at the end ----------------------------------------
const idlePhases = [0, 0.55, 1, 0.55, 0, 0];
const idle = idlePhases.map((s, i) => makeSlime({
  bw: 12.5 - 0.9 * s, hgt: 10.5 + 1.5 * s, face: "open",
}));
idle[5] = makeSlime({ bw: 12.5, hgt: 10.5, face: "closed" }); // blink

// ---- move: a hop forward, built from real gravity ------------------------------------
// scale: 1 px = 1 cm. Slime h0 = 11 cm; want a rise R = 11 cm.
// Cartoon-gel gravity g = 400 cm/s^2  ->  takeoff speed v0 = sqrt(2 g R) = 93.8 cm/s,
// flight time T = 2 v0 / g = 0.47 s, apex t_A = v0/g = 0.23 s (landing speed = takeoff
// speed, as it must be). Samples are symmetric about the apex: the slime hangs at the
// top and accelerates into the ground.
// Shape follows speed (water-drop stretch): hgt = h0 (1 + 0.28 r), bw = b0 (1 - 0.16 r)
// with r = |v|/v0, so it stretches at takeoff/landing and relaxes into a round dome at
// the apex. Horizontal travel: a few px forward per frame.
const B0 = 12.5, H0 = 11, GR = 400, V0 = Math.sqrt(2 * GR * 11);
const CX = 15;                       // start centre, leaving room to travel +4 px right
const TA = V0 / GR;                  // apex time
const hopPos = (t) => V0 * t - (GR * t * t) / 2;   // cm above ground
const hopVel = (t) => V0 - GR * t;                  // cm/s, + up
const dropShape = (t) => {
  const r = Math.abs(hopVel(t)) / V0;
  return { bw: B0 * (1 - 0.16 * r), hgt: H0 * (1 + 0.28 * r) };
};
const move = [];
move.push(makeSlime({ cx: CX, bw: 13.2, hgt: 9.8, bottomY: G, face: "open" })); // quick anticipation
const ts = [0.03, 0.10, 0.17, TA, TA + 0.08, TA + 0.15];  // symmetric around the apex
const dxs = [0, 1, 1.5, 2, 3, 4];
ts.forEach((t, i) => {
  const s = dropShape(t);
  move.push(makeSlime({
    cx: CX, dx: dxs[i], bw: s.bw, hgt: s.hgt,
    bottomY: G - Math.max(0, hopPos(t)), lean: t < TA ? 1 : 0.5, face: "open",
  }));
});
move.push(makeSlime({ cx: CX, dx: 4, bw: 13.5, hgt: 9.5, bottomY: G, lean: 0, face: "closed" })); // landing
// delays track the real per-frame dt: slow near the apex, quick through the fast phases
const moveDelay = [80, 60, 70, 70, 90, 80, 70, 60, 150];

// ---- attack: lunge — crouch, leap with a maw open, land --------------------------------
// same gravity as move; horizontal travel is bigger (+6.5 px) because it commits to the bite
const CXA = 14;
const attack = [];
attack.push(makeSlime({ cx: CXA, bw: 13.4, hgt: 9.6, maw: 0.25, face: "open" }));                    // notice
attack.push(makeSlime({ cx: CXA, bw: 14.2, hgt: 8.4, maw: 0.6, face: "open" }));                      // load
const at2 = dropShape(0.05), at3 = dropShape(TA), at4 = dropShape(2 * TA - 0.06);
attack.push(makeSlime({ cx: CXA, dx: 1.5, bw: at2.bw, hgt: at2.hgt, bottomY: G - hopPos(0.05), lean: 1.6, maw: 1, face: "open" }));
attack.push(makeSlime({ cx: CXA, dx: 4.5, bw: at3.bw, hgt: at3.hgt, bottomY: G - hopPos(TA), lean: 1.2, maw: 1, face: "open" }));
attack.push(makeSlime({ cx: CXA, dx: 6, bw: at4.bw, hgt: at4.hgt, bottomY: G - hopPos(2 * TA - 0.06), lean: 0.6, maw: 1, face: "open" }));
attack.push(makeSlime({ cx: CXA, dx: 6.5, bw: 14, hgt: 8.6, maw: 0.4, face: "open" }));               // landing bite

// ---- hurt: pale flash, knocked back, X eyes ----------------------------------------
const hurt = [
  { bw: 12.8, hgt: 11, dx: 0 },
  { bw: 14.5, hgt: 8.5, dx: -1 },
  { bw: 13, hgt: 10, dx: -1 },
  { bw: 12.5, hgt: 10.5, dx: 0 },
].map((o) => makeSlime({ ...o, pal: pale, gloss: 0.2, face: "x" }));

// ---- die: squash into a puddle, X eyes ----------------------------------------------
const die = [
  { bw: 12.5, hgt: 10.5, face: "open" },
  { bw: 14, hgt: 8, face: "closed" },
  { bw: 15.5, hgt: 5.4, face: "x" },
  { bw: 17, hgt: 4, face: "x" },
  { bw: 18, hgt: 3.2, face: "x" },
].map((o) => makeSlime(o));

// ---- checks -------------------------------------------------------------------------
const c = P.colorCount(idle[0]);
console.log("idle color shares:", c.map((e) => e.share.toFixed(2)).join(" "));
const ec = P.edgeCheck(idle[0]);
console.log("edgeCheck:", ec.nubs.length, "nubs", ec.strips.length, "strips", ec.holes.length, "holes");
console.log("die last edgeCheck:", (() => { const e = P.edgeCheck(die[4]); return e.nubs.length + "/" + e.strips.length + "/" + e.holes.length; })());

// ---- preview sheet ------------------------------------------------------------------
const zoomOf = (b, S = 5) => {
  const z = new P.Buf(b.w * S, b.h * S);
  z.ox = 0; z.oy = 0;
  P.blitScaled(z.px, b.w * S, b.h * S, b, 0, S);
  return z;
};
P.save(P.sheet([
  ...idle.map((b, i) => ({ buf: zoomOf(b), label: "i" + (i + 1), scale: 1 })),
  ...move.map((b, i) => ({ buf: zoomOf(b), label: "m" + (i + 1), scale: 1 })),
  ...hurt.map((b, i) => ({ buf: zoomOf(b), label: "h" + (i + 1), scale: 1 })),
  ...die.map((b, i) => ({ buf: zoomOf(b), label: "d" + (i + 1), scale: 1 })),
  ...attack.map((b, i) => ({ buf: zoomOf(b), label: "a" + (i + 1), scale: 1 })),
  ...[idle[0], move[0], hurt[0], die[4]].map((b, i) => ({ buf: b, label: "1x" + (i + 1), scale: 1 })),
], { cols: 6, gap: 4 }), "sheets/slime_preview.png");

// ---- gifs ----------------------------------------------------------------------------
fs.writeFileSync("sheets/slime_idle.gif", P.gif(idle, { delay: 120, scale: 5, loop: true }));
fs.writeFileSync("sheets/slime_move.gif", P.gif(move, { delay: moveDelay, scale: 5, loop: true }));
fs.writeFileSync("sheets/slime_hurt.gif", P.gif(hurt, { delay: 80, scale: 5, loop: true }));
fs.writeFileSync("sheets/slime_attack.gif", P.gif([...attack, attack[0], attack[0], attack[0], attack[0]], { delay: [90, 80, 70, 90, 110, 300, 200, 150, 150, 150], scale: 5, loop: true }));
fs.writeFileSync("sheets/slime_die.gif", P.gif([...die, die[4], die[4]], {
  delay: [120, 120, 120, 150, 150, 500, 500], scale: 5, loop: true,
}));
console.log("frames: idle", idle.length, "move", move.length, "hurt", hurt.length, "die", die.length, "attack", attack.length);
module.exports = { idle, move, hurt, die, attack };