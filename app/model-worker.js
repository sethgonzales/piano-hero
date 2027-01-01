// Runs the note model beside the page. One step per 16 ms of sound; each step carries its state to the next.
importScripts('vendor/ort.wasm.min.js', 'tables.js');
ort.env.wasm.numThreads = 1;
// ONNX Runtime reserves 4 GB of address space up front, and some devices refuse: "RangeError: Out of memory".
// The model uses about 30 MB, so cap the reservation. Pages are 64 KB: 1024 is 64 MB.
const Memory = WebAssembly.Memory, MOST = 1024;
WebAssembly.Memory = function (d) { return new Memory(d.maximum > MOST ? { ...d, maximum: MOST } : d); };
WebAssembly.Memory.prototype = Memory.prototype; // so "instanceof" still works
ort.env.wasm.wasmPaths = new URL('vendor/', location.href).href;
const T = (data, dims) => new ort.Tensor('float32', data, dims);
let session, state, queue = [], busy = false;
function fresh() {
  state = { state0: T(new Float32Array(3840), [1, 3840]) };
  [2, 0, 1, 4, 0, 1, 8, 1, 2].forEach((n, i) => { state['state' + (i + 1)] = T(new Float32Array(80 * n * 88), [1, 80, n, 88]); });
}
async function run() {
  if (busy || !session) return;
  busy = true;
  while (queue.length) {
    const pcm = queue.shift(), t = performance.now(), feed = { pcm: T(pcm, [1, 256]) };
    for (const n of session.inputNames) if (n !== 'pcm') feed[n] = state[n];
    const out = await session.run(feed);
    for (const n of session.outputNames) if (n.startsWith('next')) state['state' + n.slice(4)] = out[n];
    let sum = 0;
    for (const v of pcm) sum += v * v;
    postMessage({ type: 'step', guess: out.guess.data.slice(), sure: out.sure.data.slice(), sounding: out.sounding.data.slice(), pcm, level: Math.sqrt(sum / 256), cost: performance.now() - t, behind: queue.length });
  }
  busy = false;
}
onmessage = async ({ data }) => {
  if (data.type === 'pcm') { queue.push(data.pcm); run(); }
  if (data.type === 'load') try {
    const bytes = n => new Uint8Array(table(n).buffer);
    session = await ort.InferenceSession.create(new URL('models/notes.onnx', location.href).href, { executionProviders: ['wasm'], externalData: [{ path: 'long', data: bytes(4096) }, { path: 'quick', data: bytes(512) }] });
    fresh();
    postMessage({ type: 'ready' });
  } catch (e) { postMessage({ type: 'error', message: String(e && e.message || e) }); }
};
