// The model's fixed table for turning sound into pitches: 291 pitches, three to a semitone from just under A0,
// as cosine and sine waves in a lopsided window. The same sums as bank() in ml/model.py, laid out [time, wave].
function table(longest) {
  const BINS = 291, out = new Float32Array(longest * BINS * 2);
  for (let b = 0; b < BINS; b++) {
    const f = 27.5 * 2 ** ((b - 1) / 36), n = Math.floor(Math.min(longest, Math.max(512, 34 * 16000 / f))), w = new Float64Array(n);
    let sum = 0;
    for (let t = 0; t < n; t++) {
      const u = (t + 0.5) / n;
      w[t] = (u < 0.8 ? Math.sin(Math.PI / 2 * u / 0.8) : Math.cos(Math.PI / 2 * (u - 0.8) / 0.2)) ** 2;
      sum += w[t];
    }
    for (let t = 0; t < n; t++) {
      const a = 2 * Math.PI * f / 16000 * t, i = (longest - n + t) * BINS * 2 + b, v = w[t] / sum * 2;
      out[i] = v * Math.cos(a); out[i + BINS] = v * Math.sin(a);
    }
  }
  return out;
}
if (typeof module !== 'undefined') module.exports = table;
