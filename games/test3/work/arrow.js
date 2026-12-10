const fs = require("fs");
const P = require("C:/Users/kgh07/AppData/Roaming/moru/skills/codixel/core/pixel.js");

// ---- palette: matches the archer's nocked arrow (archer.js) --------------------------------
const wood = [196, 168, 118];
const steel = P.hueRamp(3, { hue: 212, shift: 12, sat: 0.16, light: [0.3, 0.62] });
const fletch = P.hueRamp(3, { hue: 4, shift: 10, sat: 0.52, light: [0.24, 0.54] });
const white = [236, 248, 240];

// ---- canvas: 16x7, arrow points RIGHT, shaft on the centre line -----------------------------
const W = 16, H = 7, CY = 3.5;

// tail: fletch spread (0 = resting, 1 = fully flexed) — frames vibrate while the arrow flies
const drawArrowFrame = (tail) => {
  const b = new P.Buf(W, H);
  b.ox = 0; b.oy = 0;

  // shaft: continuous from the nock to the socket of the head
  P.solid(b, [P.cap(2.2, CY, 11.6, CY, 0.75, 0.7)], [wood], { ambient: 0.3, k: 0.65 });
  P.blend(b, 7, CY - 1, white, 0.3); // lit edge along the shaft

  // steel head, seated right against the shaft end
  P.solid(b, [P.cap(10.6, CY, 13.9, CY, 1.1, 0.55)], steel, { ambient: 0.26, k: 0.72 });
  P.blend(b, 13, CY - 1, white, 0.5);  // glint on the upper facet
  P.blend(b, 11, CY - 0.8, white, 0.4); // lit facet

  // fletching: short diagonal quills hugging the shaft, spread follows `tail`
  P.solid(b, [P.cap(2.6, CY, 4.8, CY - 1.6 - tail, 0.85, 0.45)], fletch, { ambient: 0.3, k: 0.7 });
  P.solid(b, [P.cap(2.6, CY, 4.8, CY + 1.6 + tail * 0.5, 0.85, 0.45)], fletch, { ambient: 0.32, k: 0.58 });
  P.blend(b, 3.6, CY - 1 - tail * 0.5, fletch[0], 0.9); // feather shadow line

  // nock
  P.blend(b, 1.7, CY, steel[1], 1);
  return b;
};

const frames = [drawArrowFrame(0), drawArrowFrame(1), drawArrowFrame(0.4), drawArrowFrame(0.8)];

// ---- packs ----------------------------------------------------------------------------------
const pack = P.pack(frames, { pad: 0 });
P.save(pack, "sheets/arrow_pack.png");

// zoomed preview so the sprite is readable
const zoomOf = (b, S = 8) => {
  const z = new P.Buf(b.w * S, b.h * S);
  z.ox = 0; z.oy = 0;
  P.blitScaled(z.px, b.w * S, b.h * S, b, 0, S);
  return z;
};
P.save(P.sheet(frames.map((b, i) => ({ buf: zoomOf(b), label: "f" + (i + 1), scale: 1 })),
  { cols: 2, gap: 4 }), "sheets/arrow_preview.png");

module.exports = { frames, W, H };