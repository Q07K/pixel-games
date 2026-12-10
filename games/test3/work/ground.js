const fs = require("fs");
const P = require("C:/Users/kgh07/AppData/Roaming/moru/skills/codixel/core/pixel.js");

// ---- palettes: same muted medieval tones as the tree and campfire ----------
// lighter and warmer than the tree foliage, so the tree reads against the ground
const grassCols = P.hueRamp(4, { hue: 86, shift: 12, sat: 0.38, light: [0.26, 0.52] });
const dirtCols = P.hueRamp(4, { hue: 26, shift: 10, sat: 0.32, light: [0.14, 0.34] });
const stoneCols = P.hueRamp(4, { hue: 210, sat: 0.09, light: [0.2, 0.5] });
const mortar = P.col([48, 42, 38]);
const mossC = P.hsl(96, 0.28, 0.3);

const S = 16; // tile size
const newTile = () => {
  const b = new P.Buf(S, S);
  b.ox = 0; b.oy = 0;
  return b;
};
// wrap-safe voronoi for 16x16 seamless tiles (lattice divides the tile)
const vwrap = (x, y, cell, s) => {
  const fx = x / cell, fy = y / cell, ix = Math.floor(fx), iy = Math.floor(fy);
  const N = Math.round(S / cell);
  let f1 = 9, f2 = 9, cx = 0, cy = 0;
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++) {
      const gx = ix + dx, gy = iy + dy;
      const hx = ((gx % N) + N) % N, hy = ((gy % N) + N) % N;
      const px = gx + P.hash(hx, hy, s), py = gy + P.hash(hx, hy, s + 1);
      const d = Math.hypot(fx - px, fy - py);
      if (d < f1) { f2 = f1; f1 = d; cx = gx; cy = gy; }
      else if (d < f2) f2 = d;
    }
  return { f1, f2, edge: f2 - f1, cx, cy, r: P.hash(((cx % N) + N) % N, ((cy % N) + N) % N, s + 2) };
};

// ---- 1. grass ---------------------------------------------------------------
const grass = newTile();
for (let y = 0; y < S; y++)
  for (let x = 0; x < S; x++) {
    const v = 0.5 + (P.noise(x * 0.45, y * 0.45, 5) - 0.5) * 1.6 + (P.hash(x, y, 9) - 0.5) * 0.5;
    grass.pset(x, y, grassCols[P.ditherIndex(P.clamp(v), grassCols.length, x, y, 0.3)]);
  }
// blade ticks: short light and dark strokes
for (let i = 0; i < 7; i++) {
  const x = Math.floor(P.hash(i, 2, 21) * S), y = Math.floor(P.hash(i, 3, 22) * S);
  const light = P.hash(i, 4, 23) < 0.5;
  const c = light ? grassCols[grassCols.length - 1] : grassCols[0];
  grass.pset(x, y, c);
  if (P.hash(i, 5, 24) < 0.6) grass.pset(x, y - 1, c);
}

// ---- 2. flower grass ----------------------------------------------------------
const flowers = newTile();
for (let i = 0; i < flowers.px.length; i++) flowers.px[i] = grass.px[i];
const petalA = [186, 70, 52], petalB = [216, 182, 96], petalC = [206, 202, 190];
for (let i = 0; i < 4; i++) {
  const x = 2 + Math.floor(P.hash(i, 7, 31) * 12), y = 2 + Math.floor(P.hash(i, 8, 32) * 12);
  const c = [petalA, petalB, petalC][Math.floor(P.hash(i, 9, 33) * 3)];
  flowers.pset(x, y, c);
  flowers.pset(x + 1, y, c);
  flowers.pset(x, y - 1, P.mix(c, grassCols[0], 0.35)); // shaded side
}

// ---- 3. dirt ------------------------------------------------------------------
const dirt = newTile();
for (let y = 0; y < S; y++)
  for (let x = 0; x < S; x++) {
    const v = 0.5 + (P.noise(x * 0.4, y * 0.4, 11) - 0.5) * 1.7 + (P.hash(x, y, 12) - 0.5) * 0.6;
    dirt.pset(x, y, dirtCols[P.ditherIndex(P.clamp(v), dirtCols.length, x, y, 0.3)]);
  }
for (let i = 0; i < 3; i++) { // pebbles
  const x = Math.floor(P.hash(i, 1, 41) * S), y = Math.floor(P.hash(i, 2, 42) * S);
  const c = stoneCols[2 + (i % 2)];
  dirt.pset(x, y, c);
  dirt.pset(x, y - 1, P.mix(c, stoneCols[3], 0.5)); // lit top
}

// ---- 4. gravel --------------------------------------------------------------------
const gravel = newTile();
for (let i = 0; i < gravel.px.length; i++) gravel.px[i] = dirt.px[i];
for (let i = 0; i < 10; i++) {
  const x = Math.floor(P.hash(i, 5, 51) * S), y = Math.floor(P.hash(i, 6, 52) * S);
  const c = stoneCols[2 + Math.floor(P.hash(i, 7, 53) * 2)];
  gravel.pset(x, y, c);
  gravel.pset(x + 1, y, P.mix(c, stoneCols[0], 0.45));
  gravel.pset(x, y - 1, P.mix(c, stoneCols[3], 0.4));
}

// ---- 5. cobblestone -----------------------------------------------------------------
const cobble = newTile();
for (let y = 0; y < S; y++)
  for (let x = 0; x < S; x++) {
    const v = vwrap(x, y, 4, 61);
    if (v.edge < 0.22) cobble.pset(x, y, mortar); // mortar line
    else {
      const lum = 0.35 + v.r * 0.5 + (P.hash(v.cx, v.cy, 62) - 0.5) * 0.3 + (P.noise(x * 0.5, y * 0.5, 63) - 0.5) * 0.5;
      const k = v.edge > 0.5 ? 0.85 : 0; // lit upper edge of each stone
      cobble.pset(x, y, stoneCols[P.ditherIndex(P.clamp(lum + k * 0.2), stoneCols.length, x, y, 0.25)]);
    }
  }
for (let i = 0; i < 4; i++) { // moss in the cracks
  const x = Math.floor(P.hash(i, 1, 71) * S), y = Math.floor(P.hash(i, 2, 72) * S);
  if (cobble.get(x, y) === mortar) cobble.pset(x, y, mossC);
}

// ---- 6. mud (wet, dark) ------------------------------------------------------------------
const mud = newTile();
const mudCols = P.hueRamp(4, { hue: 28, shift: 8, sat: 0.3, light: [0.13, 0.3] });
for (let y = 0; y < S; y++)
  for (let x = 0; x < S; x++) {
    const v = 0.42 + (P.noise(x * 0.35, y * 0.35, 81) - 0.5) * 1.6 + (P.hash(x, y, 82) - 0.5) * 0.5;
    mud.pset(x, y, mudCols[P.ditherIndex(P.clamp(v), mudCols.length, x, y, 0.3)]);
  }
for (let i = 0; i < 3; i++) { // wet glints
  const x = Math.floor(P.hash(i, 3, 91) * S), y = Math.floor(P.hash(i, 4, 92) * S);
  mud.pset(x, y, P.mix(mudCols[3], [150, 160, 150], 0.45));
  mud.pset(x + 1, y, P.mix(mudCols[2], [150, 160, 150], 0.3));
}

// ---- preview sheet ----------------------------------------------------------------------
const tiles = [
  { b: grass, label: "grass" },
  { b: flowers, label: "flowers" },
  { b: dirt, label: "dirt" },
  { b: gravel, label: "gravel" },
  { b: cobble, label: "cobble" },
  { b: mud, label: "mud" },
];
const items = tiles.map((t) => ({ buf: t.b, label: t.label, scale: 6 }));

// seam check: 3x3 repeat of each tile
const rep = (buf) => {
  const b = new P.Buf(S * 3, S * 3);
  b.ox = 0; b.oy = 0;
  for (let ty = 0; ty < 3; ty++)
    for (let tx = 0; tx < 3; tx++)
      for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++) b.pset(tx * S + x, ty * S + y, buf.get(x, y));
  return b;
};
for (const t of [0, 2, 4])
  items.push({ buf: rep(tiles[t].b), label: tiles[t].label + " 3x3", scale: 3 });
P.save(P.sheet(items, { cols: 6, gap: 6 }), "sheets/ground_1.png");

// also export the six tiles packed, for the game
const packed = P.pack(tiles.map((t) => t.b), { pad: 0 });
packed.frame && Object.assign(packed, {});
P.save(packed, "sheets/ground_tiles.png");
console.log("saved; colors per tile:", tiles.map((t) => P.colorCount(t.b).length).join(","));

module.exports = { tiles: tiles.map((t) => t.b), S };