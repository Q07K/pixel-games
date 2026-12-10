// per-chapter bgm generator — writes 22050Hz 16-bit mono WAVs into sheets/
// bgm_ch0 forest, bgm_ch1 swamp, bgm_ch2 volcano, bgm_ch3 ice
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
  fs.writeFileSync(require("path").join(__dirname, "..", "sheets", name), buf);
  console.log(name, (samples.length / SR).toFixed(2) + "s");
};

// ---- synth helpers (same toolkit as audio.js) -------------------------------------------
let seed = 987654;
const noise = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const midiHz = (m) => 440 * Math.pow(2, (m - 69) / 12);
const mk = (dur) => new Float32Array(Math.ceil(SR * dur));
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
  return Math.sin(ph * Math.PI * 2);
};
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
const kickAt = (out, t0) => {
  const s = Math.floor(t0 * SR);
  for (let i = 0; i < SR * 0.09; i++) {
    const t = i / SR, f = 130 * Math.pow(0.35, t / 0.09);
    if (s + i < out.length) out[s + i] += Math.sin(2 * Math.PI * f * t) * 0.4 * Math.exp(-22 * t);
  }
};
const normed = (s, peak = 0.88) => {
  let m = 0;
  for (let i = 0; i < s.length; i++) m = Math.max(m, Math.abs(s[i]));
  if (!m) return s;
  const g = peak / m, out = new Float32Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s[i] * g;
  return out;
};

// ---- deterministic rng per track --------------------------------------------------------
const mul = (s0) => { let s = s0 >>> 0; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; };

const SCALES = {
  maj: [0, 2, 4, 5, 7, 9, 11],
  min: [0, 2, 3, 5, 7, 8, 10],
  dor: [0, 2, 3, 5, 7, 9, 10],
  phr: [0, 1, 3, 5, 7, 8, 10],
  lyd: [0, 2, 4, 6, 7, 9, 11],
};

// ---- track builder ---------------------------------------------------------------------
// prog: [{ root, arp: [chord midis], name }] — melody walks a scale-tone pool built from
// the current chord + scale, bass/drums come from presets.
const track = (name, cfg) => {
  const { bpm, bars, scale, prog, mel, bass, drums, seed: sd } = cfg;
  const BEAT = 60 / bpm, DUR = bars * 4 * BEAT;
  const out = mk(DUR + 0.05);
  const rng = mul(sd);
  const pick = (a) => a[Math.floor(rng() * a.length)];
  const bt = (b) => b * BEAT;
  const sc = SCALES[scale];

  // --- melody --------------------------------------------------------------------------
  let cur = mel.start, lastBarTones = [];
  for (let bar = 0; bar < bars; bar++) {
    const secB = bar >= bars * 0.5;                       // second half: higher + busier
    const ch = prog[bar % prog.length];
    // tone pool: chord tones + scale extensions around the melody register
    const pool = new Set();
    for (const m of ch.arp) for (let o = -12; o <= 12; o += 12) for (const iv of sc) pool.add(m + o + iv);
    for (const iv of sc) for (let o = -12; o <= 12; o += 12) pool.add(ch.root + 12 + o + iv);
    let tones = [...pool].sort((a, b) => a - b);
    if (secB) tones = tones.map((m) => m + 12);
    // nearest tone index to the previous note
    let ci = tones.reduce((best, m, i) => (Math.abs(m - cur) < Math.abs(tones[best] - cur) ? i : best), 0);
    const chordIdx = () =>
      tones.map((m, i) => [m, i]).filter(([m]) => {
        const cm = ch.arp.map((x) => ((x % 12) + 12) % 12);
        return cm.includes(((m % 12) + 12) % 12);
      }).map(([, i]) => i);
    let pos = 0;
    for (const len of pick(mel.rhythms)) {
      if (len > 0) {
        const strong = pos % 1 === 0;
        if (strong && rng() < (mel.chordP ?? 0.6)) {
          const opts = chordIdx();
          if (opts.length) {
            // snap to the chord tone closest to where we are
            opts.sort((a, b) => Math.abs(tones[a] - tones[ci]) - Math.abs(tones[b] - tones[ci]));
            ci = opts[0];
          }
        } else {
          ci += pick(mel.walk);
          ci = Math.max(0, Math.min(tones.length - 1, ci));
        }
        cur = tones[ci];
        const dur = len * BEAT * (mel.legato ?? 0.92);
        voice(out, bt(bar * 4 + pos), dur, midiHz(cur), {
          type: mel.wave, duty: mel.duty ?? 0.4, vol: mel.vol, dec: mel.dec ?? 3,
          vib: mel.vib ?? 0.6, vibHz: 6.5, atk: mel.atk ?? 0.006,
          detune: secB ? 1.005 : 1.004,
        });
        // echo: quiet delayed copy (space, not mush)
        if (mel.echo) voice(out, bt(bar * 4 + pos) + mel.echo, dur, midiHz(cur), {
          type: "tri", vol: mel.vol * 0.3, dec: 4,
        });
      }
      pos += len;
    }
  }

  // --- bass --------------------------------------------------------------------------------
  const BASS = {
    pump: (out, root, b0) => {                          // 8th root + octave jumps
      const pat = [0, 0, 7, 0, 0, 0, 12, 7];
      for (let e = 0; e < 8; e++)
        voice(out, bt(b0 + e / 2), (BEAT / 2) * 0.85, midiHz(root + pat[e]), { type: "tri", vol: 0.2, dec: 3.5 });
    },
    root5: (out, root, b0) => {                          // steady 8th roots
      for (let e = 0; e < 8; e++)
        voice(out, bt(b0 + e / 2), (BEAT / 2) * 0.8, midiHz(root + (e % 4 === 3 ? 7 : 0)), { type: "tri", vol: 0.19, dec: 3.5 });
    },
    wobble: (out, root, b0) => {                         // slow long notes with pitch droop
      for (const [p, l] of [[0, 2], [2, 1], [3, 1]])
        voice(out, bt(b0 + p), l * BEAT * 0.95, midiHz(root + (p === 3 ? 5 : 0)), {
          type: "saw", vol: 0.16, dec: 2.5, f1: midiHz(root) * 0.985, vib: 1.4, vibHz: 5,
        });
    },
    drive: (out, root, b0) => {                          // driving 8ths, volcano
      for (let e = 0; e < 8; e++)
        voice(out, bt(b0 + e / 2), (BEAT / 2) * 0.82, midiHz(root + (e % 2 ? 12 : 0)), { type: "saw", vol: 0.17, dec: 3 });
    },
    long: (out, root, b0) => {                           // one soft whole note (ice)
      voice(out, bt(b0), 4 * BEAT * 0.96, midiHz(root), { type: "sine", vol: 0.2, dec: 1.6, atk: 0.05 });
      voice(out, bt(b0), 4 * BEAT * 0.96, midiHz(root + 7), { type: "sine", vol: 0.08, dec: 1.6, atk: 0.08 });
    },
  };
  for (let bar = 0; bar < bars; bar++) BASS[bass.kind](out, prog[bar % prog.length].root, bar * 4);

  // --- drums ---------------------------------------------------------------------------------
  if (drums) {
    for (let bar = 0; bar < bars; bar++) {
      const b0 = bar * 4;
      for (const kb of drums.kick || []) kickAt(out, bt(b0 + kb));
      for (const sb of drums.snare || []) noiseBurst(out, bt(b0 + sb), 0.09, drums.snareVol ?? 0.16, 12, true);
      if (drums.hats) {
        const n = drums.hats, sw = drums.swing || 0;
        for (let e = 0; e < n; e++) {
          const off = (e % 2 ? sw : 0) * BEAT;
          noiseBurst(out, bt(b0 + (e / n) * 4) + off, 0.03, e % 2 ? drums.hatVol * 0.6 : drums.hatVol, 12, true);
        }
      }
    }
  }

  // --- optional quiet arp sparkle (ice chapter) ------------------------------------------------
  if (cfg.arp) {
    for (let bar = 0; bar < bars; bar++) {
      if (bar % 4 === 3) continue;
      const ch = prog[bar % prog.length];
      for (let e = 0; e < 16; e++)
        voice(out, bt(bar * 4 + e / 4), (BEAT / 4) * 0.8, midiHz(ch.arp[e % ch.arp.length] + 12), {
          type: "sine", vol: 0.05, dec: 4,
        });
    }
  }

  saveWav(name, normed(out));
};

// ---- the four chapters ---------------------------------------------------------------------

// CH0 숲 — bright C-major march, 132bpm, bouncing pulse melody, pumped bass, four-on-floor
track("bgm_ch0.wav", {
  bpm: 132, bars: 16, scale: "maj", seed: 1101,
  prog: [
    { root: 48, arp: [60, 64, 67, 72], name: "C" },
    { root: 43, arp: [55, 59, 62, 67], name: "G" },
    { root: 45, arp: [57, 60, 64, 69], name: "Am" },
    { root: 41, arp: [53, 57, 60, 65], name: "F" },
  ],
  mel: {
    start: 72, vol: 0.16, wave: "pulse", duty: 0.35, dec: 3, vib: 0.6, legato: 0.9,
    chordP: 0.65, walk: [-3, -2, -1, -1, 1, 1, 2, 3],
    rhythms: [
      [1, 0.5, 0.5, 1, 1], [0.5, 0.5, 1, 1, 1], [1, 1, 0.5, 0.5, 1],
      [0.5, 0.5, 0.5, 0.5, 1, 1], [1, 0.5, 0.5, 2], [2, 1, 1],
    ],
  },
  bass: { kind: "pump" },
  drums: { kick: [0, 2.5], snare: [1, 3], hats: 8, hatVol: 0.07 },
});

// CH1 늪 — slow A-dorian creep, 104bpm, wobbly low melody with echoes, drooping saw bass
track("bgm_ch1.wav", {
  bpm: 104, bars: 16, scale: "dor", seed: 2202,
  prog: [
    { root: 45, arp: [57, 60, 64, 69], name: "Am" },
    { root: 41, arp: [53, 57, 60, 65], name: "F" },
    { root: 38, arp: [50, 53, 57, 62], name: "Dm" },
    { root: 40, arp: [52, 56, 59, 64], name: "E" },
  ],
  mel: {
    start: 64, vol: 0.15, wave: "pulse", duty: 0.2, dec: 2.6, vib: 2.2, vibHz: 5, atk: 0.02,
    chordP: 0.5, walk: [-2, -1, -1, 1, 1, 2], echo: 0.28, legato: 0.98,
    rhythms: [
      [2, 1, 1], [1.5, 0.5, 2], [3, 1], [2, 2], [1, 1, 2], [2, 0.5, 0.5, 1, 1],
    ],
  },
  bass: { kind: "wobble" },
  drums: { kick: [0, 2.5], snare: [3], snareVol: 0.1, hats: 4, swing: 0.06, hatVol: 0.05 },
});

// CH2 화산 — fast E-phrygian burn, 152bpm, saw drive bass, relentless 16th hats
track("bgm_ch2.wav", {
  bpm: 152, bars: 16, scale: "phr", seed: 3303,
  prog: [
    { root: 40, arp: [52, 55, 59, 64], name: "Em" },
    { root: 41, arp: [53, 57, 60, 65], name: "F" },
    { root: 38, arp: [50, 53, 57, 62], name: "Dm" },
    { root: 40, arp: [52, 55, 59, 64], name: "E" },
  ],
  mel: {
    start: 71, vol: 0.14, wave: "pulse", duty: 0.5, dec: 3.4, vib: 0.4, legato: 0.85,
    chordP: 0.55, walk: [-2, -1, -1, 1, 1, 2, 3],
    rhythms: [
      [0.5, 0.5, 0.5, 0.5, 1, 1], [0.5, 0.5, 1, 0.5, 0.5, 1], [1, 0.5, 0.5, 0.5, 0.5, 1],
      [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1], [1, 1, 0.5, 0.5, 1],
    ],
  },
  bass: { kind: "drive" },
  drums: { kick: [0, 1, 2.5, 3.5], snare: [1, 3], snareVol: 0.19, hats: 16, hatVol: 0.06 },
});

// CH3 빙원 — dreamy C-lydian glide, 92bpm, soft sine bass + quiet arp sparkles
track("bgm_ch3.wav", {
  bpm: 92, bars: 16, scale: "lyd", seed: 4404,
  prog: [
    { root: 48, arp: [60, 64, 67, 71], name: "C" },
    { root: 45, arp: [57, 60, 64, 67], name: "Am" },
    { root: 41, arp: [53, 57, 60, 64], name: "F" },
    { root: 43, arp: [55, 59, 62, 66], name: "G" },
  ],
  arp: true,
  mel: {
    start: 76, vol: 0.15, wave: "tri", dec: 2.2, vib: 1.6, vibHz: 4.5, atk: 0.03,
    chordP: 0.7, walk: [-2, -1, 1, 2], echo: 0.34, legato: 1.0,
    rhythms: [
      [2, 2], [3, 1], [2, 1, 1], [4], [2, 0.5, 0.5, 1, 1], [1, 1, 2],
    ],
  },
  bass: { kind: "long" },
  drums: { kick: [0], snare: [], hats: 4, hatVol: 0.035 },
});

console.log("done");