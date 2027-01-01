// The sound of the keys on screen: a recorded piano, every third key, the rest made by playing those faster or slower.
// The microphone hears it too, so the game ignores the microphone while `ringing` is true.
const Piano = (() => {
  const RATE = 16000, GAIN = .5, SHORTEST = .35, FADE = .08, ECHO = .3; // seconds, apart from the first two
  const voices = new Map(); // finger -> the note it holds
  let ctx, out, bank, loading, until = 0;
  // From a tap or click, so the browser allows sound.
  function load() {
    if (!ctx) { ctx = new AudioContext({ latencyHint: 'interactive' }); out = ctx.createDynamicsCompressor(); out.connect(ctx.destination); }
    wake();
    loading = loading || Promise.all([fetch('models/iowa.json').then(r => r.json()), fetch('models/iowa.pcm').then(r => r.arrayBuffer())]).then(([keys, raw]) => {
      const pcm = new Int16Array(raw);
      bank = keys.map(k => {
        const sound = ctx.createBuffer(1, k.size, RATE), to = sound.getChannelData(0);
        for (let i = 0; i < k.size; i++) to[i] = pcm[k.start + i] / 32768;
        return { midi: k.midi, sound };
      });
    }).catch(() => { loading = null; }); // the game works without sound, and the next song tries again
  }
  const wake = () => { if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {}); };
  function down(midi, finger) {
    up(finger); wake();
    if (!bank || ctx.state !== 'running') return;
    const k = bank.reduce((a, b) => Math.abs(b.midi - midi) < Math.abs(a.midi - midi) ? b : a), src = ctx.createBufferSource(), gain = ctx.createGain(), at = ctx.currentTime;
    src.buffer = k.sound; src.playbackRate.value = 2 ** ((midi - k.midi) / 12); gain.gain.value = GAIN;
    src.connect(gain).connect(out); src.start();
    voices.set(finger, { src, gain, at, ends: at + k.sound.duration / src.playbackRate.value });
  }
  function up(finger) { // the damper falls, but even a quick tap rings for a moment
    const v = voices.get(finger);
    if (!v) return;
    voices.delete(finger);
    const from = Math.max(ctx.currentTime, v.at + SHORTEST), end = Math.min(v.ends, from + FADE * 5);
    v.gain.gain.setTargetAtTime(0, from, FADE); v.src.stop(end);
    until = Math.max(until, end);
  }
  const hush = () => { for (const f of [...voices.keys()]) up(f); };
  for (const e of ['pointerup', 'pointercancel']) window.addEventListener(e, ({ pointerId }) => { up(pointerId); wake(); });
  document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) { hush(); ctx.suspend().catch(() => {}); } else wake(); });
  return { load, down, up, get ringing() {
    if (!ctx || ctx.state !== 'running') return false;
    const now = ctx.currentTime - ECHO - (ctx.outputLatency || 0);
    return now < until || [...voices.values()].some(v => now < v.ends);
  } };
})();
