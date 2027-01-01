// Decides whether the notes we are waiting for have been struck. It is fed the model's answers every 16 ms.
class Matcher {
  constructor() { this.want = []; this.hit = new Set(); this.ringing = new Map(); this.told = new Map(); this.t = 0; this.expect([]); }
  // Wait for these keys. Chord notes may arrive one after another.
  expect(midis) { this.want = midis; this.hit = new Set(); this.quiet = new Set(); this.peak = new Map(); this.began = this.latest = null; this.spoiled = false; }
  // sure: 88 chances that each key was just struck. sounding: 88 chances that it is ringing now.
  // guess: the model's first answer, about 30 ms before sure. On its own it is often wrong, but we know which note to expect.
  // Returns the keys newly hit, and confident wrong ones to hint at.
  hear(sure, sounding, guess) {
    const hits = [], wrong = [], big = this.want.length > 2;
    this.t++;
    // A key that has counted must fall quiet in the model before a new strike of it can count.
    // The guess can fade before sure rises for the same strike, so it is also held for a moment.
    for (const [m, t] of this.ringing) if (this.t - t > Matcher.HOLD && sure[m - 21] < Matcher.QUIET && !(guess && guess[m - 21] > Matcher.QUIET)) this.ringing.delete(m);
    const take = m => { this.hit.add(m); this.ringing.set(m, this.t); this.began = this.began || this.t; this.latest = this.t; hits.push(m); };
    for (const m of this.want) if (!this.hit.has(m) && !this.ringing.has(m) && (sure[m - 21] > Matcher.HEARD || guess && guess[m - 21] > Matcher.QUICK)) take(m);
    for (let k = 0; k < 88; k++) {
      const m = k + 21;
      if (sure[k] < Matcher.LIKELY || this.want.includes(m) || this.ringing.has(m)) continue;
      // The model often hears a note's overtones as extra notes, so those are never called wrong.
      if ([...this.want, ...this.ringing.keys()].some(w => [12, 19, 24, 28, 31, 36].includes(Math.abs(m - w)))) continue;
      this.spoiled = true;
      if (sure[k] < Matcher.CERTAIN || this.t - (this.told.get(m) || -99) < 30) continue;
      this.told.set(m, this.t); wrong.push(m);
    }
    // Notes hide behind each other in big chords, so once part of one is heard, two gentler tests apply to the rest.
    if (big && sounding) for (const m of this.want) {
      if (this.hit.has(m)) continue;
      const k = m - 21;
      if (sounding[k] < 0.3) this.quiet.add(m);
      this.peak.set(m, Math.max(sure[k], (this.peak.get(m) || 0) * 0.97));
      if (this.began && this.quiet.has(m) && sounding[k] > 0.5) take(m); // it was silent and now it rings
    }
    if (big && this.began && this.t - this.latest >= Matcher.PATIENCE && !this.spoiled && this.hit.size === this.want.length - 1) {
      const m = this.want.find(w => !this.hit.has(w)); // one note left: a faint trace is enough, if nothing wrong was heard
      if (this.peak.get(m) > Matcher.FAINT) take(m);
    }
    if (this.latest && this.t - this.latest > 60) this.spoiled = false; // a new try
    return { hits, wrong, done: this.want.length > 0 && this.hit.size === this.want.length };
  }
}
Matcher.HEARD = 0.2;   // low, because we already know which note to listen for
Matcher.QUICK = 0.85;  // for the first guess. At 0.5 more wrong notes get through
Matcher.QUIET = 0.1;
Matcher.FAINT = 0.03;
Matcher.HOLD = 7;      // about 0.1 s
Matcher.LIKELY = 0.5;
Matcher.CERTAIN = 0.8;
Matcher.PATIENCE = 12; // about 0.2 s
if (typeof module !== 'undefined') module.exports = Matcher;
