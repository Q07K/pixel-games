const fs = require("fs");
const P = require("C:/Users/kgh07/AppData/Roaming/moru/skills/codixel/core/pixel.js");
const knight = require("./knight_anim.js");
const archer = require("./archer.js");
const slime = require("./slime.js");
const scene = require("./scene.js");
const tree = require("./tree.js");
const fire = require("./campfire.js");
const arrow = require("./arrow.js");

// ---- character pack -------------------------------------------------------------------------
// knight sets (sword / axe / staff) then slime sets, all frames 44x48
const chars = [
  ...knight.sets.sword.walkFrames, ...knight.sets.sword.attackFrames, ...knight.sets.sword.dieFrames,
  ...knight.sets.axe.walkFrames, ...knight.sets.axe.attackFrames, ...knight.sets.axe.dieFrames,
  ...knight.sets.staff.walkFrames, ...knight.sets.staff.attackFrames, ...knight.sets.staff.dieFrames,
  ...archer.walkFrames, ...archer.attackFrames, ...archer.dieFrames,
  ...slime.idle, ...slime.move, ...slime.hurt, ...slime.die, ...slime.attack,
];
const packed = P.pack(chars, { pad: 0 });
P.save(packed, "sheets/game_chars.png");
const map = {
  // knight per weapon: walk 8, attack 12, die 4 -> 24 frames each
  KW: 0, KA: 8, KD: 20,    // sword
  KW2: 24, KA2: 32, KD2: 44, // axe
  KW3: 48, KA3: 56, KD3: 68, // staff
  AW: 72, AA: 80, AD: 92,  // archer: walk 8, attack 12, die 4
  SI: 96, // slime idle      (6)
  SM: 102, // slime move     (8)
  SH: 110, // slime hurt     (4)
  SD: 114, // slime die      (5)
  SA: 118, // slime attack   (6)
};

// ---- arrow pack --------------------------------------------------------------------------------
const arrowPack = P.pack(arrow.frames, { pad: 0 });
P.save(arrowPack, "sheets/arrow_pack.png");

// ---- tree + fire packs ------------------------------------------------------------------------
const treePack = P.pack(tree.frames, { pad: 0 });
P.save(treePack, "sheets/tree_pack.png");
const firePack = P.pack(fire.frames, { pad: 0 });
P.save(firePack, "sheets/fire_pack.png");

// ---- static background ---------------------------------------------------------------------------
P.save(scene.base, "sheets/game_bg.png");

// ---- manifest ---------------------------------------------------------------------------------------
fs.writeFileSync("sheets/game_pack.js", `window.PACKS = {
  chars: { w: 44, h: 48, count: ${chars.length}, map: ${JSON.stringify(map)} },
  tree: { w: 110, h: 88, count: ${tree.frames.length}, anchor: [55, 77], pos: [${scene.TREE.x}, ${scene.TREE.base}] },
  fire: { w: 96, h: 84, count: ${fire.frames.length}, anchor: [48, 75], pos: [${scene.FIRE.x}, ${scene.FIRE.base}] },
  arrow: { w: ${arrow.W}, h: ${arrow.H}, count: ${arrow.frames.length}, anchor: [8, 3] },
  bg: { w: ${scene.W}, h: ${scene.H} },
};\n`);
console.log("chars:", chars.length, "tree:", tree.frames.length, "fire:", fire.frames.length);