// Checks the microphone rate conversion in app/mic-worklet.js. Run: node experiments/rate-test.cjs
// Tones the model uses must pass unchanged, tones above 8 kHz must vanish, and no samples may be lost.
const fs = require('fs'), code = fs.readFileSync(__dirname + '/../app/mic-worklet.js', 'utf8');
let bad = 0;
for (const rate of [16000, 24000, 44100, 48000, 96000]) {
  let Mic; new Function('sampleRate', 'AudioWorkletProcessor', 'registerProcessor', code)(rate, class { constructor() { this.port = {}; } }, (_, c) => { Mic = c; });
  const line = [];
  for (const hz of [27.5, 440, 4186, 6500, 9500, 11000]) {
    if (hz >= rate / 2) continue;
    const mic = new Mic(), got = []; mic.port.postMessage = b => got.push(...b);
    for (let t = 0; t < rate; t += 128) mic.process([[Float32Array.from({ length: 128 }, (_, i) => Math.sin(2 * Math.PI * hz * (t + i) / rate))]]);
    const body = got.slice(2000, 14000), db = 10 * Math.log10(2 * body.reduce((a, v) => a + v * v, 0) / body.length + 1e-12);
    if (Math.abs(got.length - 16000) > 300 || (hz < 7000 ? Math.abs(db) > .2 : db > -60)) { bad++; line.push('FAIL'); }
    line.push(`${hz} Hz ${db.toFixed(1)} dB`);
  }
  console.log(rate, line.join(', '));
}
console.log(bad ? bad + ' failed' : 'all passed'); process.exitCode = bad ? 1 : 0;
