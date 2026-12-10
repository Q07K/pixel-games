const P = require("C:/Users/kgh07/AppData/Roaming/moru/skills/codixel/core/pixel.js");
const t = P.trim(P.load("inputs/img_char_list_Lanziee.png"), 2);
const W = t.w, H = t.h;
const px = (x, y) => { const c = t.px[y * W + x]; const u = P.unpack(c); return [u[0], u[1], u[2], u[3]]; };
// region dominant colors
const dom = (x0, y0, x1, y1) => {
  const m = new Map();
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const c = px(x, y); if (c[3] < 200) continue;
    const k = c.slice(0, 3).join(",");
    m.set(k, (m.get(k) || 0) + 1);
  }
  return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
};
const regions = {
  hair: [20, 20, 110, 60],
  face: [50, 80, 90, 105],
  eyeL: [40, 100, 58, 120],
  eyeR: [78, 100, 96, 120],
  shirt: [30, 140, 50, 165],
  tie: [58, 135, 72, 165],
  coat: [8, 160, 30, 210],
  book: [55, 175, 85, 195],
  pants: [60, 225, 85, 255],
  boot: [30, 265, 95, 300],
  gold: [62, 255, 85, 268],
};
for (const [k, r] of Object.entries(regions)) {
  console.log(k.padEnd(7), dom(r[0], r[1], Math.min(r[2], W), Math.min(r[3], H)).map(e => e[0] + " x" + e[1]).join("  "));
}
console.log("size", W, H);