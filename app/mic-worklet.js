// Audio thread: turns the microphone's own rate into the model's 16 kHz and hands it over 256 samples (16 ms) at a time.
// Converting here works the same everywhere. Asking the browser for 16 kHz can lose samples (WebKit bug 251350). Outputs silence.
const gcd = (a, b) => b ? gcd(b, a % b) : a, RATE = 16000, G = gcd(sampleRate, RATE);
const UP = RATE / G, DOWN = sampleRate / G; // 48000 is 1 and 3, 44100 is 160 and 441
const CUT = Math.min(1, .94 * RATE / sampleRate), HALF = Math.ceil(24 / CUT), TAPS = 2 * HALF;
// One smoothing filter for each place an output sample can fall between two input samples.
const FILTERS = Array.from({ length: UP }, (_, phase) => {
  const f = Float32Array.from({ length: TAPS }, (_, i) => {
    const x = i - HALF + 1 - phase / UP, w = Math.abs(x) / HALF, s = Math.PI * x * CUT;
    return w >= 1 ? 0 : (s ? Math.sin(s) / s : 1) * (.42 + .5 * Math.cos(Math.PI * w) + .08 * Math.cos(2 * Math.PI * w));
  }), sum = f.reduce((a, b) => a + b);
  return f.map(v => v / sum);
});
registerProcessor('mic', class extends AudioWorkletProcessor {
  constructor() {
    super();
    this.block = new Float32Array(256); this.n = 0;
    this.past = new Float32Array(TAPS * 2); this.at = 0; // written twice, so the last TAPS samples are always in one piece
    this.phase = 0; this.wait = 1;
  }
  out(v) {
    this.block[this.n++] = v;
    if (this.n === 256) { this.port.postMessage(this.block.slice()); this.n = 0; }
  }
  process([input]) {
    if (input && input[0]) for (const v of input[0]) {
      if (UP === DOWN) { this.out(v); continue; }
      this.past[this.at] = this.past[this.at + TAPS] = v;
      this.at = (this.at + 1) % TAPS;
      this.wait--;
      while (this.wait <= 0) {
        const f = FILTERS[this.phase];
        let sum = 0;
        for (let i = 0; i < TAPS; i++) sum += f[i] * this.past[this.at + i];
        this.out(sum);
        this.phase += DOWN;
        this.wait += Math.floor(this.phase / UP);
        this.phase %= UP;
      }
    }
    return true;
  }
});
