const P = require("C:/Users/kgh07/AppData/Roaming/moru/skills/codixel/core/pixel.js");
const img = P.load("inputs/img_char_list_Lanziee.png");
console.log("size", img.w, img.h);
// corner pixels (alpha check)
const at = (b, x, y) => { const i = (y * b.w + x); return [b.px[i * 4], b.px[i * 4 + 1], b.px[i * 4 + 2], b.px[i * 4 + 3]]; };
console.log("corners", at(img, 2, 2), at(img, img.w - 3, 2), at(img, 2, img.h - 3), at(img, img.w - 3, img.h - 3));
console.log("bounds", P.bounds(img));