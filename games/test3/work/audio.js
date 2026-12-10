// chiptune sfx + bgm generator — writes 22050Hz 16-bit mono WAVs into sheets/
const fs = require("fs");
const SR = 22050;

// ---- wav writer ----------------------------------------------------------------------
const wavBuf = (samples) => {
  const n = samples.length;
  const buf = Buffer.alloc(44 + n * 2);
  buf.write("RIFF", 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write("WAVE", 8);
  buf.write("fmt ", 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 2, 28);
  buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);
  buf.write("data", 36); buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) {
    const v = Math.max(-1, Math.min(1, samples[i]));
    buf.writeInt16LE(Math.round(v * 32767), 44 + i * 2);
  }
  return buf;
};
const saveWav = (name, samples) => {
  const buf = wavBuf(samples);
  fs.writeFileSync("sheets/" + name, buf);
  console.log(name, (samples.length / SR).toFixed(2) + "s");
  return buf;
};

// ---- synth helpers ---------------------------------------------------------------------
let seed = 1234;
const noise = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const midiHz = (m) => 440 * Math.pow(2, (m - 69) / 12);
const mk = (dur) => new Float32Array(Math.ceil(SR * dur));
// attack/release envelope: fast attack, exp decay, tail release
const envAD = (t, dur, atk = 0.004, dec = 6) => {
  const a = Math.min(1, t / atk);
  const rel = Math.min(1, (dur - t) / 0.01);
  return a * Math.exp(-dec * t / dur) * rel;
};
const wave = (ph, type, duty) => {
  const p = ph - Math.floor(ph);
  if (type === "pulse") return p < duty ? 1 : -1;
  if (type === "tri") return 4 * Math.abs(p - 0.5) - 1;
  if (type === "saw") return 2 * p - 1;
  return Math.sin(p * Math.PI * 2);            // sine
};
// render one voice; f0..f1 optional pitch glide, vib = vibrato depth (semitones)
const voice = (out, t0, dur, f0, o = {}) => {
  const { type = "pulse", duty = 0.5, vol = 0.3, f1 = null, vib = 0, vibHz = 7, dec = 5, atk = 0.004, detune = 0 } = o;
  const s = Math.floor(t0 * SR), n = Math.floor(dur * SR);
  let ph = 0, ph2 = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR, k = t / dur;
    const f = f1 == null ? f0 : f0 * Math.pow(f1 / f0, k);
    const vf = vib ? 1 + (vib / 12) * Math.sin(2 * Math.PI * vibHz * t) : 1;
    ph += (f * vf) / SR;
    let v = wave(ph, type, duty);
    if (detune) { ph2 += (f * vf * detune) / SR; v = (v + wave(ph2, type, duty)) / 2; }
    const idx = s + i;
    if (idx < out.length) out[idx] += v * vol * envAD(t, dur, atk, dec);
  }
};
const noiseBurst = (out, t0, dur, vol = 0.3, dec = 6, hp = false) => {
  const s = Math.floor(t0 * SR), n = Math.floor(dur * SR);
  let lp = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    let v = noise() * 2 - 1;
    if (hp) { lp += 0.15 * (v - lp); v -= lp; }
    const idx = s + i;
    if (idx < out.length) out[idx] += v * vol * envAD(t, dur, 0.001, dec);
  }
};

// peak-normalize a buffer so every sfx sits at the same loudness
const normed = (s, peak = 0.9) => {
  let m = 0;
  for (let i = 0; i < s.length; i++) m = Math.max(m, Math.abs(s[i]));
  if (!m) return s;
  const g = peak / m, out = new Float32Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s[i] * g;
  return out;
};

// ---- sfx ---------------------------------------------------------------------------------
const SFX = {};

// sword swing: air "whoosh" — noise through a closing lowpass, swell-then-fall envelope
SFX.swing = () => {
  const o = mk(0.2);
  let lp = 0, lp2 = 0;
  for (let i = 0; i < o.length; i++) {
    const k = i / o.length;
    const cut = 0.5 * Math.pow(1 - k, 1.6) + 0.03;      // filter closes as the swing ends
    const v = noise() * 2 - 1;
    lp += cut * (v - lp); lp2 += cut * (lp - lp2);      // 2-pole = smoother air, less "pop"
    const env = k < 0.2 ? k / 0.2 : Math.pow(1 - (k - 0.2) / 0.8, 1.5);
    o[i] += lp2 * 2.4 * env;
  }
  return o;
};
// bow: quick twang up + noise
SFX.shoot = () => {
  const o = mk(0.14);
  voice(o, 0, 0.06, 500, { type: "tri", f1: 950, vol: 0.4, dec: 4 });
  voice(o, 0.05, 0.09, 950, { type: "tri", f1: 320, vol: 0.3, dec: 5 });
  noiseBurst(o, 0, 0.05, 0.25, 8, true);
  return o;
};
// slime hit: punchy "tok" — short low thump + tiny click
SFX.hit = () => {
  const o = mk(0.09);
  voice(o, 0, 0.07, 210, { type: "sine", f1: 62, vol: 0.9, dec: 6, atk: 0.001 });
  noiseBurst(o, 0, 0.018, 0.35, 10);
  return o;
};
// slime die: wobbly pop down
SFX.die = () => {
  const o = mk(0.28);
  voice(o, 0, 0.24, 520, { type: "tri", f1: 70, vol: 0.5, dec: 3, vib: 3, vibHz: 13 });
  voice(o, 0.02, 0.2, 260, { type: "pulse", duty: 0.2, f1: 60, vol: 0.2, dec: 4, vib: 4, vibHz: 11 });
  noiseBurst(o, 0, 0.06, 0.2, 8);
  return o;
};
// knight hurt: harsh buzz
SFX.hurt = () => {
  const o = mk(0.16);
  voice(o, 0, 0.14, 160, { type: "pulse", duty: 0.45, f1: 90, vol: 0.5, dec: 3, detune: 1.01 });
  noiseBurst(o, 0, 0.05, 0.25, 8);
  return o;
};
// coin: classic two-note ding
SFX.coin = () => {
  const o = mk(0.3);
  voice(o, 0, 0.06, midiHz(83), { vol: 0.32, dec: 2 });
  voice(o, 0.06, 0.22, midiHz(88), { vol: 0.32, dec: 3.5 });
  return o;
};
// level up: rising arpeggio + sparkle
SFX.level = () => {
  const o = mk(0.6);
  [72, 76, 79, 84].forEach((m, i) => voice(o, i * 0.09, 0.14, midiHz(m), { vol: 0.3, dec: 2.5 }));
  voice(o, 0.36, 0.2, midiHz(88), { type: "tri", vol: 0.18, dec: 3, vib: 2, vibHz: 9 });
  return o;
};
// buy upgrade: soft two-step confirm
SFX.buy = () => {
  const o = mk(0.2);
  voice(o, 0, 0.07, midiHz(76), { type: "tri", vol: 0.4, dec: 2.5 });
  voice(o, 0.07, 0.1, midiHz(83), { type: "tri", vol: 0.4, dec: 2.5 });
  return o;
};
// boss spawn: low swell + rumble
SFX.boss = () => {
  const o = mk(0.7);
  voice(o, 0, 0.6, 65, { type: "saw", f1: 50, vol: 0.4, dec: 2.5, detune: 1.007 });
  voice(o, 0, 0.6, 130, { type: "tri", f1: 100, vol: 0.25, dec: 3, vib: 1, vibHz: 6 });
  noiseBurst(o, 0, 0.5, 0.2, 3);
  return o;
};
// game over: slow minor descent
SFX.over = () => {
  const o = mk(1.3);
  [69, 65, 62, 57].forEach((m, i) => voice(o, i * 0.28, 0.34, midiHz(m), { type: "tri", vol: 0.4, dec: 2.5 }));
  voice(o, 0.84, 0.45, midiHz(57), { vol: 0.3, dec: 3, vib: 2, vibHz: 5 });
  return o;
};
// weapon swap: metallic tick — click + short high ring
SFX.swap = () => {
  const o = mk(0.09);
  noiseBurst(o, 0, 0.015, 0.5, 12, true);
  voice(o, 0.01, 0.07, 1500, { type: "pulse", duty: 0.25, vol: 0.5, dec: 4 });
  voice(o, 0.01, 0.05, 2250, { type: "tri", vol: 0.25, dec: 5 });
  return o;
};

// sfx: write .wav files AND a base64 manifest (game_sfx.js) so game.html works over file:// too
const sfxB64 = {};
for (const k of Object.keys(SFX))
  sfxB64[k] = "data:audio/wav;base64," + saveWav("sfx_" + k + ".wav", normed(SFX[k]())).toString("base64");
fs.writeFileSync(
  "sheets/game_sfx.js",
  "window.SFX = " + JSON.stringify(sfxB64) + ";\n"
);
console.log("game_sfx.js", (fs.statSync("sheets/game_sfx.js").size / 1024).toFixed(0) + "KB");

// ---- bgm: 16-bar chiptune loop, 138bpm, Am–F–C–G ---------------------------------------
const BPM = 138, BEAT = 60 / BPM, BARS = 16, DUR = BARS * 4 * BEAT;
const bgm = mk(DUR + 0.05);
const bt = (b) => b * BEAT;                       // beat -> sec

// chord table: [bassMidi, arpMidis]
const CH = {
  Am: [45, [57, 60, 64, 67]], F: [41, [53, 57, 60, 64]],
  C: [48, [60, 64, 67, 72]], G: [43, [55, 59, 62, 65]],
};
const prog = ["Am", "F", "C", "G", "Am", "F", "G", "G", "Am", "F", "C", "G", "Am", "F", "G", "G"];

// melody: [midi, beat, lenBeats] — bars 1-8
const melA = [
  [69,0,.5],[72,.5,.5],[76,1,.5],[81,1.5,.5],[79,2,1],[76,3,1],
  [77,4,.5],[81,4.5,.5],[84,5,.5],[81,5.5,.5],[77,6,1],[72,7,1],
  [76,8,.5],[79,8.5,.5],[84,9,.5],[79,9.5,.5],[76,10,1],[74,11,1],
  [74,12,.5],[79,12.5,.5],[83,13,.5],[86,13.5,.5],[83,14,1],[79,15,1],
  [69,16,.5],[72,16.5,.5],[76,17,.5],[79,17.5,.5],[76,18,1],[72,19,1],
  [72,20,.5],[77,20.5,.5],[81,21,.5],[77,21.5,.5],[72,22,1],[69,23,1],
  [72,24,.5],[74,24.5,.5],[76,25,.5],[77,25.5,.5],[79,26,.5],[81,26.5,.5],[83,27,.5],[86,27.5,.5],
  [86,28,1.5],[83,29.5,.5],[79,30,2],
];
// bars 9-16: same shape, higher climax + long ending
const melB = [
  [81,32,.5],[84,32.5,.5],[88,33,.5],[93,33.5,.5],[91,34,1],[88,35,1],
  [89,36,.5],[93,36.5,.5],[96,37,.5],[93,37.5,.5],[89,38,1],[84,39,1],
  [88,40,.5],[91,40.5,.5],[96,41,.5],[91,41.5,.5],[88,42,1],[86,43,1],
  [86,44,.5],[91,44.5,.5],[95,45,.5],[98,45.5,.5],[95,46,1],[91,47,1],
  [81,48,.5],[84,48.5,.5],[88,49,.5],[91,49.5,.5],[88,50,1],[84,51,1],
  [84,52,.5],[89,52.5,.5],[93,53,.5],[89,53.5,.5],[84,54,1],[81,55,1],
  [83,56,.5],[84,56.5,.5],[86,57,.5],[88,57.5,.5],[90,58,.5],[91,58.5,.5],[93,59,.5],[95,59.5,.5],
  [95,60,2],[91,62,1],[86,63,1],
];

const MEL = 0.16;
for (const [m, b, l] of melA.concat(melB)) {
  voice(bgm, bt(b), bt(l) * 0.92, midiHz(m), {
    vol: MEL, dec: 3, atk: 0.006, vib: 0.6, vibHz: 6.5, detune: 1.004, duty: 0.35,
  });
}
// bass: eighth-note root pump + octave jumps
for (let bar = 0; bar < BARS; bar++) {
  const [root] = CH[prog[bar]];
  const pat = [0, 0, 7, 0, 0, 0, 12, 7];
  for (let e = 0; e < 8; e++)
    voice(bgm, bt(bar * 4 + e / 2), BEAT / 2 * 0.85, midiHz(root + pat[e]), { type: "tri", vol: 0.2, dec: 3.5 });
}
// arp: quiet triangle 16ths on chord tones (skips bar 8/16 endings for space)
for (let bar = 0; bar < BARS; bar++) {
  if (bar % 8 === 7) continue;
  const arp = CH[prog[bar]][1];
  for (let e = 0; e < 16; e++)
    voice(bgm, bt(bar * 4 + e / 4), BEAT / 4 * 0.8, midiHz(arp[e % arp.length]), { type: "tri", vol: 0.045, dec: 4 });
}
// drums: kick 0/2.5, snare 1/3, hats 8ths
for (let bar = 0; bar < BARS; bar++) {
  const b0 = bar * 4;
  for (const kb of [0, 2.5]) {
    const s = Math.floor(bt(b0 + kb) * SR);
    for (let i = 0; i < SR * 0.09; i++) {
      const t = i / SR, f = 130 * Math.pow(0.35, t / 0.09);
      if (s + i < bgm.length) bgm[s + i] += Math.sin(2 * Math.PI * f * t) * 0.4 * Math.exp(-22 * t);
    }
  }
  for (const sb of [1, 3]) noiseBurst(bgm, bt(b0 + sb), 0.09, 0.16, 12, true);
  for (let e = 0; e < 8; e++) noiseBurst(bgm, bt(b0 + e / 2), 0.03, e % 2 ? 0.05 : 0.08, 12, true);
}
saveWav("bgm.wav", bgm);
console.log("done");