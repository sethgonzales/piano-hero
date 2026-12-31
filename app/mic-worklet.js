// Audio thread: hands the microphone to the model, 256 samples (16 ms) at a time. Outputs silence.
registerProcessor('mic', class extends AudioWorkletProcessor {
  constructor() { super(); this.block = new Float32Array(256); this.n = 0; this.port.onmessage = e => { this.model = e.data; }; }
  process([input]) {
    if (input[0] && this.model) for (const v of input[0]) {
      this.block[this.n++] = v;
      if (this.n === 256) { this.model.postMessage(this.block.slice()); this.n = 0; }
    }
    return true;
  }
});
