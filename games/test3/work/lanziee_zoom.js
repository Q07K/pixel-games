const P = require("C:/Users/kgh07/AppData/Roaming/moru/skills/codixel/core/pixel.js");
const img = P.load("inputs/img_char_list_Lanziee.png");
const t = P.trim(img, 2);
// t bounds known: char at (108,17) 127x307 in original -> after trim starts 0,0
console.log("trim size", t.w, t.h);
// zoom sheets: head (top 40%), body, legs
const head = P.crop(t, 0, 0, t.w, Math.round(t.h * 0.42));
const body = P.crop(t, 0, Math.round(t.h * 0.38), t.w, Math.round(t.h * 0.32));
const legs = P.crop(t, 0, Math.round(t.h * 0.66), t.w, Math.round(t.h * 0.34));
P.save(P.sheet([{ buf: head, label: "head x6", scale: 6 }, { buf: body, label: "body x6", scale: 6 }, { buf: legs, label: "legs x6", scale: 6 }], { fit: 700 }), "work/lanziee_zoom.png");
// color census
P.save(P.sheet([{ buf: t, label: "trimmed x3", scale: 3 }], {}), "work/lanziee_trim.png");
const cc = P.colorCount(t).slice(0, 14);
console.log(cc.map(c => c.col.join(",") + " x" + c.n).join("\n"));