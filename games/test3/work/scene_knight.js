const fs = require("fs");
const P = require("C:/Users/kgh07/AppData/Roaming/moru/skills/codixel/core/pixel.js");
const scene = require("./scene.js");
const knight = require("./knight_anim.js");
const tree = require("./tree.js");
const fire = require("./campfire.js");

// ---- layout -------------------------------------------------------------------------
const W = scene.W, H = scene.H;
// the knight walks the dirt road from the tree towards the campfire,
// stops in the clearing and attacks there; the loop cut is at the start of the walk
const X0 = 78, X1 = 186, WALK_F = 32, ATTACK_F = 12;
const FOOT_Y = 152;

const blit = (dst, src, cx, footY, anchorX = 16, anchorY = 45) => {
  // src sprite: anchor point (cx, footY) lands on (anchorX, anchorY) inside the sprite
  const dx = Math.round(cx - anchorX), dy = Math.round(footY - anchorY);
  for (let y = 0; y < src.h; y++)
    for (let x = 0; x < src.w; x++) {
      const c = src.px[y * src.w + x];
      if (c >>> 24) dst.pset(dx + x, dy + y, c);
    }
};

const frames = [];
for (let k = 0; k < WALK_F + ATTACK_F; k++) {
  const buf = new P.Buf(W, H);
  buf.ox = 0; buf.oy = 0;
  buf.px.set(scene.base.px);

  let cx, src;
  if (k < WALK_F) {
    cx = X0 + ((X1 - X0) * k) / (WALK_F - 1);
    src = knight.walkFrames[k % knight.walkFrames.length];
  } else {
    cx = X1;
    src = knight.attackFrames[k - WALK_F];
  }

  // props first: the tree behind, the campfire in the clearing
  blit(buf, tree.frames[k % tree.frames.length], scene.TREE.x, scene.TREE.base, 55, 77);
  // shadow under the knight, on the road
  scene.shadeEll(buf, cx + 1, FOOT_Y + 1, 8, 2.6, [24, 26, 30], 0.3);
  blit(buf, src, cx, FOOT_Y);
  blit(buf, fire.frames[k % fire.frames.length], scene.FIRE.x, scene.FIRE.base, 48, 75);
  frames.push(buf);
}

// ---- preview ----------------------------------------------------------------------------
P.save(P.sheet([
  { buf: frames[8], label: "walk", scale: 2 },
  { buf: frames[38], label: "slash", scale: 2 },
], { cols: 2, gap: 8 }), "sheets/scene_knight.png");
fs.writeFileSync("sheets/scene_knight.gif", P.gif(frames, { delay: 85, scale: 2, loop: true }));
console.log("scene_knight frames:", frames.length);