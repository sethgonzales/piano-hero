// Microphone in, model answers out. Listen.start(onStep) must be called from a tap or click.
const Listen = (() => {
  let ctx, worker, stream, onStep = () => {};
  // A tiny WebAssembly program using SIMD, which the model needs. Browsers without it say it is invalid.
  const simd = () => WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]));
  function problem() {
    if (!window.isSecureContext || !navigator.mediaDevices) return 'The browser only allows the microphone on an https address, or on localhost.';
    if (typeof WebAssembly === 'undefined' || !window.AudioWorkletNode || !simd()) return 'This browser is too old for the listening model. On an iPad it needs iPadOS 16.4 or newer.';
    return null;
  }
  async function start(fn) {
    onStep = fn;
    if (ctx) return ctx.resume();
    const p = problem();
    if (p) throw new Error(p);
    const c = new AudioContext({ sampleRate: 16000, latencyHint: 'interactive' }); // the model's own rate
    c.resume();
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } });
      await c.audioWorklet.addModule('mic-worklet.js');
      worker = new Worker('model-worker.js');
      await new Promise((ok, no) => {
        worker.onmessage = ({ data }) => data.type === 'ready' ? ok() : data.type === 'error' ? no(new Error(data.message)) : onStep(data);
        worker.onerror = e => no(new Error(e.message || 'The model did not load.'));
        worker.postMessage({ type: 'load' });
      });
      const node = new AudioWorkletNode(c, 'mic', { outputChannelCount: [1] }), pipe = new MessageChannel();
      worker.postMessage({ type: 'port', port: pipe.port1 }, [pipe.port1]);
      node.port.postMessage(pipe.port2, [pipe.port2]);
      c.createMediaStreamSource(stream).connect(node).connect(c.destination);
      await c.resume();
      ctx = c;
    } catch (e) {
      if (stream) stream.getTracks().forEach(t => t.stop());
      if (worker) worker.terminate();
      c.close();
      throw e.name === 'NotAllowedError' ? new Error('The microphone was not allowed. Turn it on for this page in the browser settings.') : e;
    }
    if (navigator.wakeLock) { // keep the screen on: hands are on the piano
      const stay = () => { if (!document.hidden) navigator.wakeLock.request('screen').catch(() => {}); };
      stay();
      document.addEventListener('visibilitychange', () => { stay(); if (!document.hidden) ctx.resume(); });
    }
  }
  return { start, problem, get on() { return !!ctx; } };
})();
