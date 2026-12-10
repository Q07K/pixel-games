const fs = require("fs");
const P = require("C:/Users/kgh07/AppData/Roaming/moru/skills/codixel/core/pixel.js");

// ---- palettes: hooded ranger in green + leather, same style as knight_anim.js ----
const cloak = P.hueRamp(4, { hue: 118, shift: 14, sat: 0.32, light: [0.16, 0.44] });
const cloakDark = P.hueRamp(3, { hue: 120, shift: 10, sat: 0.28, light: [0.11, 0.3] });
const leather = P.hueRamp(4, { hue: 24, shift: 10, sat: 0.42, light: [0.13, 0.38] });
const skin = P.hueRamp(3, { hue: 26, shift: 6, sat: 0.48, light: [0.44, 0.68] });
const hair = P.hueRamp(3, { hue: 28, shift: 4, sat: 0.5, light: [0.12, 0.3] });
const gold = P.hueRamp(3, { hue: 42, shift: 8, sat: 0.55, light: [0.3, 0.6] });
const steel = P.hueRamp(3, { hue: 212, shift: 12, sat: 0.16, light: [0.3, 0.62] });
const wood = [196, 168, 118];
const fletch = P.hueRamp(3, { hue: 4, shift: 10, sat: 0.52, light: [0.24, 0.54] });
const white = [236, 248, 240];
const dark = [22, 20, 24];

// ---- canvas: side view, facing right, ground at y = 45 ----
const W = 44, H = 48, GROUND = 45;
const newBuf = () => {
  const b = new P.Buf(W, H);
  b.ox = 0; b.oy = 0;
  return b;
};

// ---- leg: hip -> knee (ik) -> foot, leather boots ----
const drawLeg = (buf, hx, hy, fx, lift, cols) => {
  const fy = GROUND - lift;
  const k = P.ik(hx, hy, fx, fy, 8.8, 8.8, 1);
  P.solid(buf, [
    P.cap(hx, hy, k[0], k[1], 2.2, 1.9),
    P.cap(k[0], k[1], fx, fy - 1, 1.8, 1.5),
  ], cols, { ambient: 0.27, k: 0.78 });
  P.solid(buf, [P.ell(fx + 1, fy - 1.2, 2.6, 1.8)], leather, { ambient: 0.28, k: 0.75 }); // boot
};

// ---- bow: vertical recurve held in the far hand, string pulled by drawAmt (0..1) ----
const BOW_T = 7; // half span
const bowNock = (gx, gy, drawAmt) => ({ x: gx - 1.2 - 4.5 * drawAmt, y: gy });
const drawBow = (buf, gx, gy, drawAmt) => {
  for (let i = 0; i <= 18; i++) {
    const u = i / 18;
    const y = gy - BOW_T + u * 2 * BOW_T;
    const bulge = Math.sin(Math.PI * u); // 0 at the tips, 1 at the grip
    const x = gx - 1 + bulge * 4.2;
    P.blend(buf, x, y, leather[2], 1);
    P.blend(buf, x + 0.8, y, leather[3], 0.7); // lit belly of the limb
    if (bulge > 0.55 && (i & 1) === 0) P.blend(buf, x - 0.7, y, leather[1], 0.8); // grip wrap
  }
  const n = bowNock(gx, gy, drawAmt);
  const str = [214, 210, 196];
  const seg = (x1, y1, x2, y2) => {
    const steps = Math.max(2, Math.ceil(Math.hypot(x2 - x1, y2 - y1) * 2));
    for (let i = 0; i <= steps; i++)
      P.blend(buf, x1 + ((x2 - x1) * i) / steps, y1 + ((y2 - y1) * i) / steps, str, 0.85);
  };
  seg(gx - 1, gy - BOW_T, n.x, n.y);
  seg(gx - 1, gy + BOW_T, n.x, n.y);
};
const drawArrow = (buf, gx, gy, drawAmt) => {
  const n = bowNock(gx, gy, drawAmt);
  P.solid(buf, [P.cap(n.x, n.y, gx + 8.5, gy, 0.6, 0.6)], wood, { ambient: 0.3, k: 0.6 });
  P.blend(buf, gx + 9.3, gy, steel[2], 1); // head
  P.blend(buf, n.x + 0.5, gy - 1.1, fletch[2], 1);
  P.blend(buf, n.x + 1.5, gy + 1.1, fletch[2], 1);
};

// ---- the archer, posed ----------------------------------------------------------
// pose: bob, lean, legs [{fx, lift} x2], grip {x, y}, hand {x, y}, drawAmt, arrow
const drawArcherPose = (buf, pose) => {
  const bob = pose.bob ?? 0, lean = pose.lean ?? 0;
  const hipX = 16 + lean * 0.4, hipY = 29 + bob;
  const shX = 15 + lean, shY = 15.5 + bob;
  const headX = 15.5 + lean * 1.25, headY = 8.5 + bob;
  const grip = pose.grip;
  const drawAmt = pose.drawAmt ?? 0;

  // far leg first, in the darker ramp
  const [fl, fr] = pose.legs;
  drawLeg(buf, hipX - 1.2, hipY, fl.fx, fl.lift, cloakDark);

  // quiver on the back, arrows peeking over the shoulder line
  P.solid(buf, [P.cap(hipX - 4.5, hipY - 2, hipX - 6.2, hipY - 8.5, 1.7, 1.4)], leather, { ambient: 0.28, k: 0.7 });
  for (const [dx, dy] of [[-6.8, -9.6], [-5.8, -10.1], [-4.9, -9.4]]) {
    P.blend(buf, hipX + dx, hipY + dy, wood, 1);
    P.blend(buf, hipX + dx - 0.6, hipY + dy - 1, fletch[2], 1);
  }

  // far arm (bow arm) reaches to the grip
  P.solid(buf, [P.cap(shX + 1, shY + 1.5, grip.x - 1, grip.y, 1.7, 1.4)], cloakDark, { ambient: 0.28, k: 0.7 });

  // torso: green cloak over, leather jerkin panel, chest strap
  P.solid(buf, [P.cap(hipX, hipY + 1, shX, shY, 4.5, 4.3)], cloak, { ambient: 0.26, k: 0.75 });
  P.solid(buf, [P.cap(hipX + 0.6, hipY - 2, shX + 0.8, shY + 1, 3.2, 3.2)], leather, { ambient: 0.26, k: 0.78 });
  P.solid(buf, [P.cap(shX - 2.4, shY + 0.5, hipX + 2.8, hipY - 1, 0.8, 0.8)], [leather[0]], { ambient: 0.3, k: 0.6 });
  // belt
  P.solid(buf, [P.cap(hipX - 3.4, hipY - 1.5, hipX + 3.4, hipY - 1.5, 1.3, 1.3)], leather, { ambient: 0.28, k: 0.7 });
  P.blend(buf, hipX + 1, hipY - 1.5, gold[2], 1);

  // near leg over the tabard
  drawLeg(buf, hipX + 1.2, hipY, fr.fx, fr.lift, leather);

  // hood, then the face peeking out of it (faces right)
  P.solid(buf, [
    P.ell(headX - 0.6, headY - 0.4, 5.0, 5.2),
    P.cap(headX - 1, headY - 2, headX - 4.5, headY + 3, 2.6, 1.8), // hood drapes back
  ], cloak, { ambient: 0.26, k: 0.8 });
  P.solid(buf, [P.ell(headX + 1.4, headY + 0.4, 3.1, 3.5)], skin, { ambient: 0.26, k: 0.8 });
  P.blend(buf, headX + 2.7, headY - 0.4, dark, 0.9);   // eye
  P.blend(buf, headX + 1.2, headY - 2.4, hair[2], 1);  // fringe
  P.blend(buf, headX - 2, headY + 3.4, cloakDark[1], 0.9); // shadow under the hood

  // the bow itself
  drawBow(buf, grip.x, grip.y, drawAmt);
  P.solid(buf, [P.ell(grip.x - 0.6, grip.y, 1.7, 1.7)], skin, { ambient: 0.28, k: 0.7 }); // bow hand

  // near arm to the string hand
  const hand = pose.hand;
  P.solid(buf, [P.cap(shX + 1.2, shY + 2, hand.x, hand.y - 1, 1.8, 1.5)], cloak, { ambient: 0.3, k: 0.7 });
  P.solid(buf, [P.ell(hand.x, hand.y, 1.8, 1.8)], skin, { ambient: 0.28, k: 0.7 });

  // nocked arrow rides the string
  if (pose.arrow) drawArrow(buf, grip.x, grip.y, drawAmt);
};

// ---- walk cycle: 8 frames (bow lowered in hand) ------------------------------------
const A = 4, B = 3.2;
const footAt = (ph0) => {
  const ph = ((ph0 % 1) + 1) % 1;
  if (ph < 0.6) { const u = ph / 0.6; return { fx: 16 + A * (1 - 2 * u), lift: 0 }; }
  const u = (ph - 0.6) / 0.4;
  return { fx: 16 - A + 2 * A * u, lift: B * Math.sin(Math.PI * u) };
};

const walkFrames = [];
for (let k = 0; k < 8; k++) {
  const t = k / 8;
  const bob = -Math.round(Math.abs(Math.sin(2 * Math.PI * t)) * 1.2);
  const buf = newBuf();
  drawArcherPose(buf, {
    bob, lean: 0.5,
    legs: [footAt(t + 0.5), footAt(t)],
    grip: { x: 21.5, y: 24.5 + bob },
    hand: { x: 20, y: 26 + bob },
    drawAmt: 0, arrow: false,
    offSwing: -Math.sin(2 * Math.PI * t) * 2,
  });
  walkFrames.push(buf);
}

// ---- attack: nock+draw 4, aim 2, release 1, recover 5 = 12 frames ------------------
const ease = (u) => u * u * (3 - 2 * u);
const attackFrames = [];
for (let k = 0; k < 12; k++) {
  const buf = newBuf();
  let grip = { x: 20.5, y: 22.5 }, hand, drawAmt = 0, arrow = false, lean = 0.5;
  let legs = [{ fx: 11, lift: 0 }, { fx: 21, lift: 0 }]; // standing split
  if (k < 4) {            // nock and draw the string
    const u = ease((k + 1) / 4);
    drawAmt = 0.15 + 0.85 * u;
    hand = { x: 21 - 5 * u, y: 25 - 2.5 * u };
    lean = 0.5 - 0.9 * u;
    arrow = true;
    legs = [{ fx: 11, lift: 0 }, { fx: 20, lift: 0 }];
  } else if (k < 6) {    // full draw, hold and aim
    drawAmt = 1; hand = { x: 15.5, y: 22.5 }; lean = -0.4; arrow = true;
    legs = [{ fx: 10, lift: 0 }, { fx: 21, lift: 0 }];
  } else if (k === 6) {  // release
    drawAmt = 0.12; hand = { x: 17.5, y: 23 }; lean = 0.3; arrow = false;
    legs = [{ fx: 10, lift: 0 }, { fx: 22, lift: 0 }];
  } else {               // recover: lower the bow
    const u = ease((k - 6) / 5);
    drawAmt = 0;
    hand = { x: 17.5 + 3.5 * u, y: 23 + 2.5 * u };
    lean = 0.3 + 0.2 * u;
    legs = [{ fx: 11 + u, lift: 0 }, { fx: 22 - u, lift: 0 }];
  }
  drawArcherPose(buf, { bob: 0, lean, legs, grip, hand, drawAmt, arrow });
  attackFrames.push(buf);
}

// ---- die: stagger back, buckle, kneel, crumple — the bow droops with him -----------
const mkDie = (pose) => {
  const buf = newBuf();
  drawArcherPose(buf, pose);
  return buf;
};
const dieFrames = [
  mkDie({ bob: 0, lean: -2.2, legs: [{ fx: 11, lift: 0 }, { fx: 21, lift: 0 }], grip: { x: 20, y: 26 }, hand: { x: 22, y: 28 }, drawAmt: 0, arrow: false }),
  mkDie({ bob: 3, lean: -1.4, legs: [{ fx: 10, lift: 0 }, { fx: 22, lift: 0 }], grip: { x: 17, y: 29 }, hand: { x: 21, y: 31 }, drawAmt: 0, arrow: false }),
  mkDie({ bob: 6, lean: 0.5, legs: [{ fx: 12, lift: 0 }, { fx: 21, lift: 0 }], grip: { x: 15, y: 33 }, hand: { x: 20, y: 35 }, drawAmt: 0, arrow: false }),
  mkDie({ bob: 8, lean: 1.6, legs: [{ fx: 12, lift: 0 }, { fx: 21, lift: 0 }], grip: { x: 13, y: 36 }, hand: { x: 19, y: 37 }, drawAmt: 0, arrow: false }),
];

// ---- preview sheets -------------------------------------------------------------------
const zoomOf = (b, S = 5) => {
  const z = new P.Buf(b.w * S, b.h * S);
  z.ox = 0; z.oy = 0;
  P.blitScaled(z.px, b.w * S, b.h * S, b, 0, S);
  return z;
};
P.save(P.sheet([
  ...attackFrames.map((b, i) => ({ buf: zoomOf(b), label: "a" + (i + 1), scale: 1 })),
], { cols: 4, gap: 4 }), "sheets/archer_attack.png");
fs.writeFileSync("sheets/archer_attack.gif", P.gif([...attackFrames, ...attackFrames], { delay: 90, scale: 5, loop: true }));
fs.writeFileSync("sheets/archer_walk.gif", P.gif(walkFrames, { delay: 90, scale: 5, loop: true }));

module.exports = { walkFrames, attackFrames, dieFrames, W, H, GROUND };