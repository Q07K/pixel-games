const fs = require("fs");
const P = require("C:/Users/kgh07/AppData/Roaming/moru/skills/codixel/core/pixel.js");

// ---- palettes (same as knight.js) ----------------------------------------------
const steel = P.hueRamp(5, { hue: 212, shift: 14, sat: 0.16, light: [0.18, 0.62] });
const darkSteel = P.hueRamp(4, { hue: 214, shift: 10, sat: 0.14, light: [0.12, 0.42] });
const leather = P.hueRamp(4, { hue: 24, shift: 10, sat: 0.4, light: [0.14, 0.38] });
const red = P.hueRamp(4, { hue: 4, shift: 10, sat: 0.52, light: [0.2, 0.52] });
const gold = P.hueRamp(3, { hue: 42, shift: 8, sat: 0.55, light: [0.3, 0.6] });
const white = [236, 248, 240];
const dark = [22, 20, 24];

// ---- canvas: side view, facing right, ground at y = 45 -------------------------
// 44 wide: the extra 8 px on the right give the long blades room during slashes
const W = 44, H = 48, GROUND = 45;
const newBuf = () => {
  const b = new P.Buf(W, H);
  b.ox = 0; b.oy = 0;
  return b;
};

// ---- leg: hip -> knee (ik) -> foot ------------------------------------------------
// leg length is tuned so the foot never exceeds the reach (max d 16.8 < 17.6)
// yet short enough that the knee only bows a little instead of jutting forward
const drawLeg = (buf, hx, hy, fx, lift, cols, l1 = 8.8, l2 = 8.8) => {
  const fy = GROUND - lift;
  const k = P.ik(hx, hy, fx, fy, l1, l2, 1); // knee bends forward (+x)
  P.solid(buf, [
    P.cap(hx, hy, k[0], k[1], 2.3, 2.0),
    P.cap(k[0], k[1], fx, fy - 1, 1.9, 1.6),
    P.ell(fx + 1, fy - 1.2, 2.6, 1.8), // sabaton
  ], cols, { ambient: 0.27, k: 0.78 });
};

// ---- weapons in the hand -------------------------------------------------------------------
// kinds: "sword" (장검, long blade), "axe" (도끼), "staff" (지팡이)
const WEAPONS = [
  { name: "장검", kind: "sword" },
  { name: "도끼", kind: "axe" },
  { name: "지팡이", kind: "staff" },
];
const WLEN = { sword: 20, axe: 17, staff: 19 };
const drawWeapon = (buf, hx, hy, ang, trail, kind = "sword") => {
  const len = WLEN[kind] ?? 20;
  const cs = Math.cos(ang), sn = Math.sin(ang);
  const px = -sn, py = cs;                        // perpendicular to the shaft
  if (kind === "axe") {
    // wooden haft, steel head with bright cutting edges at the far end
    P.solid(buf, [P.cap(hx - cs * 2.5, hy - sn * 2.5, hx + cs * (len - 4), hy + sn * (len - 4), 0.9, 0.8)], leather, { ambient: 0.3, k: 0.75 });
    const tx = hx + cs * (len - 2.5), ty = hy + sn * (len - 2.5);
    P.solid(buf, [
      P.ell(tx, ty, 2.2, 3.6, ang),
      P.cap(tx - cs * 1.5, ty - sn * 1.5, tx + px * 2.6, ty + py * 2.6, 1.4, 1.0),
      P.cap(tx - cs * 1.5, ty - sn * 1.5, tx - px * 2.6, ty - py * 2.6, 1.4, 1.0),
    ], steel, { ambient: 0.28, k: 0.85 });
    P.blend(buf, tx + px * 2.4, ty + py * 2.4, steel[4], 0.9);
    P.blend(buf, tx - px * 2.4, ty - py * 2.4, steel[4], 0.9);
    P.blend(buf, hx - cs * 3.2, hy - sn * 3.2, gold[2], 1);     // butt cap
  } else if (kind === "staff") {
    P.solid(buf, [P.cap(hx - cs * 2.5, hy - sn * 2.5, hx + cs * (len - 2.5), hy + sn * (len - 2.5), 0.9, 0.8)], leather, { ambient: 0.3, k: 0.72 });
    const tx = hx + cs * (len - 1.5), ty = hy + sn * (len - 1.5);
    P.solid(buf, [P.ell(tx, ty, 2.6, 2.6)], gold, { ambient: 0.3, k: 0.7 });  // socket
    P.solid(buf, [P.ell(tx, ty, 1.7, 1.7)], red, { ambient: 0.24, k: 0.8, gloss: 0.7, shine: 7 });
    P.blend(buf, tx - 0.5, ty - 0.8, white, 0.9);
  } else {
    // long sword: the old recipe with the blade stretched 15 -> 20 px
    const bx = hx + cs * len, by = hy + sn * len;
    P.solid(buf, [P.cap(hx + cs * 3, hy + sn * 3, bx, by, 1.0, 0.5)], steel, { ambient: 0.3, k: 0.85 });
    P.solid(buf, [P.cap(hx + px * 2.2 + cs * 1.5, hy + py * 2.2 + sn * 1.5,
      hx - px * 2.2 + cs * 1.5, hy - py * 2.2 + sn * 1.5, 0.8, 0.8)], gold, { ambient: 0.3, k: 0.7 });
    P.blend(buf, hx - cs * 2, hy - sn * 2, leather[2], 1);
    P.blend(buf, hx - cs * 3.4, hy - sn * 3.4, gold[2], 1);
  }
  // swing trail: bright arc behind the blade
  if (trail && trail.from !== undefined) {
    const tc = kind === "staff" ? red[3] : steel[4];
    for (let i = 0; i <= 18; i++) {
      const a = trail.from + (ang - trail.from) * (i / 18);
      const r = (len - 0.5) - (i / 18) * 3.5;
      P.blend(buf, hx + Math.cos(a) * r, hy + Math.sin(a) * r, tc, 0.12 + 0.4 * (i / 18));
    }
  }
};

// ---- the knight, posed -------------------------------------------------------------
// pose: bob, lean, legs [ {fx, lift} x2 ], sword {ang, trail}, hand {x, y}, offSwing, plume
const drawKnightPose = (buf, pose) => {
  const bob = pose.bob ?? 0, lean = pose.lean ?? 0;
  const hipX = 16 + lean * 0.4, hipY = 29 + bob;
  const shX = 15 + lean, shY = 15.5 + bob;        // shoulder
  const headX = 15.5 + lean * 1.25, headY = 8.5 + bob;

  // far leg and far arm first, in the darker ramp
  const [fl, fr] = pose.legs;
  drawLeg(buf, hipX - 1.2, hipY, fl.fx, fl.lift, darkSteel);

  // far arm (off hand), swinging
  const offX = 14 + lean + (pose.offSwing ?? 0), offY = 25 + bob;
  P.solid(buf, [
    P.cap(shX - 1, shY + 1.5, offX - 1, offY - 2, 1.7, 1.5),
    P.ell(offX - 1, offY, 1.8, 1.9),
  ], darkSteel, { ambient: 0.28, k: 0.7 });

  // torso: tabard under, plate over
  P.solid(buf, [P.cap(hipX, hipY + 1, shX, shY, 4.6, 4.4)], red, { ambient: 0.26, k: 0.75 });
  // tabard skirt, sways with the bob; short enough that the legs read
  const sway = Math.sin(pose.plumePhase ?? 0) * 0.8;
  P.solid(buf, [P.cap(hipX, hipY - 1, hipX - 1 + sway, hipY + 5, 4.4, 4.1)], red, { ambient: 0.26, k: 0.75 });
  for (let y = 0; y <= 2; y++) P.blend(buf, hipX + sway * (y / 2) - 1, hipY + 3 + y, dark, 0.4);
  // chest plate
  P.solid(buf, [
    P.cap(shX, shY + 1, hipX, hipY - 4, 4.0, 3.9),
    P.ell(shX + 0.5, shY, 4.4, 2.5),
  ], steel, { ambient: 0.26, k: 0.85 });
  // belt
  P.solid(buf, [P.cap(hipX - 3.4, hipY - 1.5, hipX + 3.4, hipY - 1.5, 1.3, 1.3)], leather, { ambient: 0.28, k: 0.7 });
  P.blend(buf, hipX + 1, hipY - 1.5, gold[2], 1);

  // near leg over the tabard
  drawLeg(buf, hipX + 1.2, hipY, fr.fx, fr.lift, steel);

  // helm and plume
  P.solid(buf, [P.ell(headX, headY, 4.8, 5.0), P.cap(headX, headY + 4, headX - 0.5, headY + 6, 3.0, 3.4)], steel, { ambient: 0.26, k: 0.85 });
  for (let x = 0; x <= 3; x++) P.blend(buf, headX + x - 0.5, headY - 0.5, dark, 0.9); // visor slit (faces right)
  P.blend(buf, headX + 1, headY + 2, dark, 0.5);
  // plume sweeps back (-x), flutters with plumePhase
  const flut = Math.sin(pose.plumePhase ?? 0) * 1.2;
  P.blend(buf, headX - 1, headY - 4.5, gold[1], 1);
  const plume = [[-2, -5], [-3, -5.5], [-4, -5], [-5, -4], [-6, -3 + flut * 0.4], [-7, -1.5 + flut], [-7, 0 + flut], [-6, 0.5 + flut * 0.8]];
  for (const [dx, dy] of plume) {
    P.blend(buf, headX + dx, headY + dy, red[3], 1);
    P.blend(buf, headX + dx, headY + dy + 1, red[2], 0.85);
  }

  // sword arm over everything, gauntlet closes the hand
  const hand = pose.hand;
  P.solid(buf, [P.cap(shX + 1.5, shY + 2, hand.x, hand.y - 1, 1.9, 1.6)], darkSteel, { ambient: 0.3, k: 0.7 });
  drawWeapon(buf, hand.x, hand.y, pose.sword.ang, pose.sword.trail, pose.weapon ?? "sword");
  P.solid(buf, [P.ell(hand.x, hand.y, 1.9, 1.9)], darkSteel, { ambient: 0.28, k: 0.7 });
  P.solid(buf, [P.ell(shX + 2, shY + 1, 3.0, 2.4, 0.2)], steel, { ambient: 0.26, k: 0.85 }); // pauldron
};

// ---- walk cycle: 8 frames -------------------------------------------------------------
const A = 4, B = 3.2; // stride amplitude, lift — kept inside the leg's reach so the IK never stretches
const footAt = (ph0) => {
  const ph = ((ph0 % 1) + 1) % 1; // wrap: t+0.5 runs past 1.0 in the last frames
  if (ph < 0.6) { const u = ph / 0.6; return { fx: 16 + A * (1 - 2 * u), lift: 0 }; } // stance: pushes back
  const u = (ph - 0.6) / 0.4;
  return { fx: 16 - A + 2 * A * u, lift: B * Math.sin(Math.PI * u) }; // swing: returns forward, lifted
};
const buildSet = (weapon) => {
const walkFrames = [];
for (let k = 0; k < 8; k++) {
  const t = k / 8;
  const bob = -Math.round(Math.abs(Math.sin(2 * Math.PI * t)) * 1.2);
  const buf = newBuf();
  drawKnightPose(buf, {
    bob, lean: 0.5, weapon,
    legs: [footAt(t + 0.5), footAt(t)],
    hand: { x: 21, y: 25.5 + bob },
    sword: { ang: Math.PI * 0.34 }, // held out in front, clear of the legs
    offSwing: -Math.sin(2 * Math.PI * t) * 2,
    plumePhase: 2 * Math.PI * t,
  });
  walkFrames.push(buf);
}

// ---- attack: windup 4, slash 2, hold 2, recover 4 = 12 frames --------------------------
const REST = Math.PI * 0.34, WIND = -Math.PI * 0.88, SLASH = Math.PI * 0.08;
const ease = (u) => u * u * (3 - 2 * u);
const attackFrames = [];
for (let k = 0; k < 12; k++) {
  const buf = newBuf();
  let ang = REST, trail = null, hand = { x: 21, y: 25.5 }, lean = 0.5, bob = 0;
  let legs = [footAt(0.15), footAt(0.65)]; // standing split
  if (k < 4) { // windup: raise the sword back, coil
    const u = ease((k + 1) / 4);
    ang = REST + (WIND - REST) * u;
    hand = { x: 21 - 2 * u, y: 25.5 - 3.5 * u };
    lean = 0.5 - 1.5 * u; bob = Math.round(u);
    legs = [{ fx: 11, lift: 0 }, { fx: 20, lift: 0 }];
  } else if (k < 6) { // slash: fast swing down-forward with a trail
    const u = (k - 3) / 3;
    ang = WIND + (SLASH - WIND) * ease(u);
    trail = { from: WIND };
    hand = { x: 19 + 2 * u, y: 22 + 3 * u };
    lean = -1 + 2.5 * u; bob = 1;
    legs = [{ fx: 10, lift: 0 }, { fx: 22, lift: 0 }];
  } else if (k < 8) { // hold the follow-through
    ang = SLASH + 0.06;
    trail = { from: WIND + (SLASH - WIND) * 0.55 };
    hand = { x: 21, y: 24 };
    lean = 1.5; bob = 1;
    legs = [{ fx: 10, lift: 0 }, { fx: 22, lift: 0 }];
  } else { // recover
    const u = ease((k - 7) / 5);
    ang = SLASH + (REST - SLASH) * u;
    hand = { x: 21, y: 24 + 1.5 * u };
    lean = 1.5 - u; bob = 0;
    legs = [{ fx: 12 + 2 * u, lift: 0 }, { fx: 22 - 2 * u, lift: 0 }];
  }
  drawKnightPose(buf, {
    bob, lean,
    legs,
    hand,
    weapon,
    sword: { ang, trail },
    offSwing: -3,
    plumePhase: k * 0.5,
  });
  attackFrames.push(buf);
}

// ---- die: stagger back, buckle, kneel with the blade propping him up, head bows ----
const mkDie = (pose) => {
  const buf = newBuf();
  drawKnightPose(buf, { ...pose, weapon });
  return buf;
};
const dieFrames = [
  mkDie({ bob: 0, lean: -2.2, legs: [{ fx: 11, lift: 0 }, { fx: 21, lift: 0 }], hand: { x: 19, y: 24 }, sword: { ang: REST - 0.7 }, offSwing: 5, plumePhase: 3 }),
  mkDie({ bob: 3, lean: -1.4, legs: [{ fx: 10, lift: 0 }, { fx: 22, lift: 0 }], hand: { x: 21, y: 28 }, sword: { ang: REST + 0.55 }, offSwing: 7, plumePhase: 3.5 }),
  mkDie({ bob: 6, lean: 0.5, legs: [{ fx: 12, lift: 0 }, { fx: 21, lift: 0 }], hand: { x: 21, y: 33 }, sword: { ang: Math.PI * 0.2 }, offSwing: 2, plumePhase: 4 }),
  mkDie({ bob: 8, lean: 1.6, legs: [{ fx: 12, lift: 0 }, { fx: 21, lift: 0 }], hand: { x: 21, y: 34 }, sword: { ang: Math.PI * 0.17 }, offSwing: 1, plumePhase: 4.5 }),
];
return { walkFrames, attackFrames, dieFrames };
};

// every weapon: its own walk + attack set
const sets = {};
for (const wp of WEAPONS) sets[wp.kind] = buildSet(wp.kind);
const walkFrames = sets.sword.walkFrames;         // aliases for the scene scripts
const attackFrames = sets.sword.attackFrames;

// ---- preview sheets -------------------------------------------------------------------
const zoomOf = (b, S = 5) => {
  const z = new P.Buf(b.w * S, b.h * S);
  z.ox = 0; z.oy = 0;
  P.blitScaled(z.px, b.w * S, b.h * S, b, 0, S);
  return z;
};
P.save(P.sheet([
  ...walkFrames.map((b, i) => ({ buf: zoomOf(b), label: "w" + (i + 1), scale: 1 })),
  { buf: walkFrames[0], label: "w1", scale: 1 },
], { cols: 5, gap: 4 }), "sheets/knight_walk.png");
P.save(P.sheet([
  ...attackFrames.map((b, i) => ({ buf: zoomOf(b), label: "a" + (i + 1), scale: 1 })),
], { cols: 4, gap: 4 }), "sheets/knight_attack.png");

fs.writeFileSync("sheets/knight_walk.gif", P.gif(walkFrames, { delay: 90, scale: 5, loop: true }));
fs.writeFileSync("sheets/knight_attack.gif", P.gif([...attackFrames, ...attackFrames], { delay: 90, scale: 5, loop: true }));
for (const kind of ["axe", "staff"])
  fs.writeFileSync("sheets/knight_attack_" + kind + ".gif",
    P.gif([...sets[kind].attackFrames, ...sets[kind].attackFrames], { delay: 90, scale: 5, loop: true }));
console.log("walk:", walkFrames.length, "attack:", attackFrames.length, "weapon sets:", Object.keys(sets).join(","));

// game packing: walk + attack + die in one sheet
const packed = P.pack([...walkFrames, ...attackFrames, ...sets.sword.dieFrames], { pad: 0 });
P.save(packed, "sheets/knight_pack.png");
console.log("packed:", JSON.stringify(packed.frame));

module.exports = { walkFrames, attackFrames, sets, WEAPONS, W, H, GROUND };