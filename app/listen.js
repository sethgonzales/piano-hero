// Microphone in, model answers out. Listen.start(onStep) must be called from a tap or click.
const Listen = (() => {
  let ctx, worker, stream, source, node, ready = false, watching = false, onStep = () => {};
  // A tiny WebAssembly program using SIMD, which the model needs. Browsers without it say it is invalid.
  const simd = () => WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]));
  function problem() {
    if (!window.isSecureContext || !navigator.mediaDevices) return 'The browser only allows the microphone on an https address, or on localhost.';
    if (typeof WebAssembly === 'undefined' || !window.AudioWorkletNode || !simd()) return 'This browser is too old for the listening model. On an iPad it needs iPadOS 16.4 or newer.';
    return null;
  }
  const soon = (promise, ms) => Promise.race([promise, new Promise(r => setTimeout(r, ms))]);
  const wake = () => { if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {}); };
  function stop() {
    if (stream) stream.getTracks().forEach(t => t.stop());
    if (worker) worker.terminate();
    if (ctx) ctx.close().catch(() => {});
    ctx = worker = stream = source = node = null; ready = false;
  }
  async function start(fn) {
    onStep = fn;
    if (ready && stream.getAudioTracks()[0].readyState === 'live') { wake(); return; }
    stop();
    const p = problem();
    if (p) throw new Error(p);
    try {
      // The microphone comes first: opening it can change the device's sound setup and stall audio that is already running.
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } });
      ctx = new AudioContext({ latencyHint: 'interactive' }); // the device's own rate; mic-worklet.js converts it for the model
      soon(ctx.resume(), 0).catch(() => {});
      worker = new Worker('model-worker.js');
      await Promise.all([ctx.audioWorklet.addModule('mic-worklet.js'), new Promise((ok, no) => {
        worker.onmessage = ({ data }) => data.type === 'ready' ? ok() : data.type === 'error' ? no(new Error(data.message)) : onStep(data);
        worker.onerror = e => no(new Error(e.message || 'The model did not load.'));
        worker.postMessage({ type: 'load' });
      })]);
      // source and node are kept in variables, because a browser may drop a microphone nothing points to.
      node = new AudioWorkletNode(ctx, 'mic', { outputChannelCount: [1] });
      source = ctx.createMediaStreamSource(stream);
      let blocks = 0, sound = false;
      node.port.onmessage = ({ data }) => {
        blocks++; sound = sound || data.some(v => v !== 0);
        worker.postMessage({ type: 'pcm', pcm: data }, [data.buffer]);
      };
      source.connect(node).connect(ctx.destination);
      await soon(ctx.resume(), 1000);
      for (let i = 0; i < 30 && !sound; i++) { await soon(new Promise(() => {}), 100); wake(); }
      const track = stream.getAudioTracks()[0], facts = `(${ctx.state}, ${ctx.sampleRate} Hz, ${blocks} blocks${track.muted ? ', muted' : ''})`;
      if (!blocks) throw new Error(`The microphone is on, but no sound is reaching the app. Try again. ${facts}`);
      if (!sound) throw new Error(`The microphone is on but completely silent. Check that it isn't muted, covered or in use by another app, then try again. ${facts}`);
      ready = true;
    } catch (e) {
      stop();
      throw e.name === 'NotAllowedError' ? new Error('The microphone was not allowed. Turn it on for this page in the browser settings.') : e;
    }
    if (!watching) {
      watching = true;
      const stay = () => { if (navigator.wakeLock && ready && !document.hidden) navigator.wakeLock.request('screen').catch(() => {}); }; // hands are on the piano
      stay();
      document.addEventListener('visibilitychange', () => { stay(); if (!document.hidden) wake(); });
      document.addEventListener('pointerup', wake); // a device can pause sound, after a call for example, and may need a tap to go on
    }
  }
  return { start, problem, get on() { return ready; } };
})();
