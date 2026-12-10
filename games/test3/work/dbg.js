const P = require("C:/Users/kgh07/AppData/Roaming/moru/skills/codixel/core/pixel.js");
const glow = [255, 150, 70];
const buf = new P.Buf(96, 84); buf.ox = -48; buf.oy = -76;
const stoneCols = P.hueRamp(5, { hue: 214, sat: 0.13, light: [0.18, 0.5] });
const barkCols = P.hueRamp(5, { hue: 26, shift: 16, sat: 0.42, light: [0.14, 0.4] });
P.solid(buf, [P.ell(-14, -2, 6, 4.5, 0.4), P.ell(0, -3, 6, 4.5, 1.2), P.ell(14, -2, 6, 4.5, 2.2)], stoneCols, {});
P.solid(buf, [P.cap(-17, -3, -3, -23, 3.6, 2.6), P.cap(16, -2, 3, -22, 3.6, 2.6)], barkCols, {});
P.solid(buf, [P.cap(-15, -2, 13, -1, 3.8, 3.3)], barkCols, {});
for (let y = buf.oy; y < buf.oy + buf.h; y++)
  for (let x = buf.ox; x < buf.ox + buf.w; x++) {
    const i = (y - buf.oy) * buf.w + (x - buf.ox);
    if (!(buf.px[i] >>> 24)) continue;
    const d = Math.hypot(x, (y + 8) * 0.8);
    if (d > 30) continue;
    const k = 0.3 * (1 - d / 30);
    buf.px[i] = P.col(P.mix(P.unpack(buf.px[i]), glow, k));
  }
P.save(P.sheet([{buf, label:"base+glow", scale:6}], {}), "work/dbg.png");
