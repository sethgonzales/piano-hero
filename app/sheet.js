// Sheet music. engrave() works out what goes where; draw() paints one or two lines of it.
// Each hand has one rhythm at a time: single notes or chords, any key signature, ties, dots and sixteenths. No triplets yet.
const Sheet = (() => {
  const BOTTOM = { treble: 30, bass: 18 }; // the lowest line, E4 and G2, counted in white keys from C0
  const VALUES = [4, 3, 2, 1.5, 1, .75, .5, .25], DOTTED = [3, 1.5, .75];
  const SIG = { treble: { 1: [8, 5, 9, 6, 3, 7, 4], '-1': [4, 7, 3, 6, 2, 5, 1] }, bass: { 1: [6, 3, 7, 4, 1, 5, 2], '-1': [2, 5, 1, 4, 0, 3, -1] } };
  const ORDER = [3, 0, 4, 1, 5, 2, 6]; // F C G D A E B, the order sharps arrive in. Flats run backwards
  const signature = (key, letter) => key > 0 && ORDER.indexOf(letter) < key ? 1 : key < 0 && ORDER.indexOf(letter) >= 7 + key ? -1 : 0;
  const LETTER = { 1: [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6], '-1': [0, 1, 1, 2, 2, 3, 4, 4, 5, 5, 6, 6] };

  function engrave(notes, end, { bar, key, time }) {
    const bars = Math.round(end / bar), unit = time[1] === 8 ? 1.5 : 1, staves = [];
    for (const [hand, clef] of [['right', 'treble'], ['left', 'bass']]) {
      const mine = notes.filter(n => n.hand === hand), items = [];
      if (!mine.length) continue;
      const events = [...new Set(mine.map(n => n.beat))].sort((a, b) => a - b).map(b => mine.filter(n => n.beat === b).sort((a, c) => a.place - c.place));
      let at = 0;
      const room = () => bar - at % bar;
      const rest = to => { while (at < to - 1e-6) {
        if (at % bar === 0 && to - at >= bar) { items.push({ rest: true, full: true, beat: at, beats: bar }); at += bar; continue; }
        const len = [2, 1, .5, .25].find(v => v <= Math.min(to - at, room()) && at % bar % v === 0); if (!len) throw new Error('Cannot write a rest at beat ' + at);
        items.push({ rest: true, beat: at, beats: len }); at += len; } };
      const shown = {};
      for (const ev of events) {
        if (ev[0].beat < at) throw new Error(`Two ${hand}-hand rhythms overlap at beat ${ev[0].beat}`);
        if (ev.some(n => n.beats !== ev[0].beats)) throw new Error('A chord has uneven lengths at beat ' + ev[0].beat);
        rest(ev[0].beat);
        let left = ev[0].beats, first = true;
        while (left > 1e-6) { // split at bar lines, and into lengths that can be written, joined by ties
          const len = VALUES.find(v => v <= Math.min(left, room())); if (!len) throw new Error('No note value at beat ' + at);
          const n = Math.floor(at / bar), heads = ev.map(o => { const k = n + ':' + o.place, was = k in shown ? shown[k] : signature(key, o.place % 7), mark = first && was !== o.acc ? o.acc : null; if (first) shown[k] = o.acc; return { note: o, step: o.place - BOTTOM[clef], mark }; });
          const lo = heads[0].step, hi = heads[heads.length - 1].step;
          left -= len; items.push({ heads, from: ev[0].beat, beat: at, beats: len, first, tie: left > 1e-6, lo, hi, up: lo + hi < 8 }); at += len; first = false;
        }
      }
      rest(bars * bar);
      // Notes shorter than a quarter share a beam within one beat (or half bar in 6/8).
      const slot = i => Math.floor(i.beat / bar) * 100 + Math.floor(i.beat % bar / unit + 1e-6);
      for (let i = 0; i < items.length; i++) {
        const g = [items[i]];
        if (!g[0].rest && g[0].beats < 1) while (items[i + 1] && !items[i + 1].rest && items[i + 1].beats < 1 && slot(items[i + 1]) === slot(g[0])) g.push(items[++i]);
        if (g[0].rest) continue;
        const up = g.reduce((s, x) => s + x.lo + x.hi, 0) / g.length < 8;
        const tip = up ? Math.max(2, ...g.map(x => x.hi / 2 + 3.5)) : Math.min(2, ...g.map(x => x.lo / 2 - 3.5));
        for (const x of g) { x.up = up; x.tip = x.beats === 4 ? null : tip; if (g.length > 1) x.group = g; }
      }
      const real = items.filter(i => !i.rest), ends = real.flatMap(i => [i.lo / 2 - .5, i.hi / 2 + .5, ...(i.tip === null ? [] : [i.tip])]);
      staves.push({ clef, items, over: Math.max(2.1, Math.max(...ends) - 4 + .5), under: Math.max(1.7, .3 - Math.min(...ends)), names: Math.max(...real.map(i => i.heads.length)) });
    }
    return { bars, bar, key, time, staves, short: Math.min(1, ...notes.map(n => n.beats)) };
  }

  const G = { treble: '\uE050', bass: '\uE062', dot: '\uE1E7', brace: '\uE000' }, MARK = { 1: '\uE262', 0: '\uE261', '-1': '\uE260' };
  const REST = { full: '\uE4E3', 2: '\uE4E4', 1: '\uE4E5', .5: '\uE4E6', .25: '\uE4E7' }, FLAG = { .75: ['\uE240', '\uE241'], .5: ['\uE240', '\uE241'], .25: ['\uE242', '\uE243'] };
  const head = beats => beats === 4 ? '\uE0A2' : beats >= 2 ? '\uE0A3' : '\uE0A4';
  const LINE = 1.45, PAD = 18; // height of a note name in staff spaces, and the page margin
  const block = s => s.over + 4 + s.under + s.names * LINE + .4, tall = e => e.staves.reduce((t, s) => t + block(s), 0);

  // Where everything sits for a given size. rows: how many lines of music are on screen.
  function plan(e, w, h, rows, most) {
    const sp = Math.min(most, h / rows / tall(e)), lead = 2.3, first = 7.4 + Math.abs(e.key), later = 4.9 + Math.abs(e.key), need = Math.max(11, e.bar / e.short * 1.8) + lead;
    const per = Math.max(1, Math.min(e.bar < 3 ? 6 : 4, e.bars, Math.floor((w - 2 * PAD - first * sp) / (need * sp)))), lines = Math.ceil(e.bars / per);
    const start = line => PAD + sp * (line ? later : first), bar = line => (w - PAD - start(line)) / per;
    const x = (beat, line) => { const b = beat - line * per * e.bar, n = Math.max(0, Math.min(per - 1, Math.floor(b / e.bar + 1e-6))); return start(line) + n * bar(line) + lead * sp + (b - n * e.bar) / e.bar * (bar(line) - lead * sp); };
    const lineOf = beat => Math.max(0, Math.min(lines - 1, Math.floor(beat / e.bar / per + 1e-6)));
    const low = (staff, row) => sp * (row * tall(e) + e.staves.slice(0, staff).reduce((t, s) => t + block(s), 0) + e.staves[staff].over + 4); // y of a staff's bottom line
    return { sp, per, lines, start, bar, x, lineOf, low, rows, w, lead, h: sp * tall(e) * rows };
  }

  // s: { e, p (plan), next: beat due, hit: Set of midis, names: bool, wrong: midi or null, colors }
  function draw(cv, s) {
    const { e, p } = s, { sp } = p, r = Math.min(devicePixelRatio || 1, 2), W = Math.round(p.w * r), H = Math.round(p.h * r);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; cv.style.height = p.h + 'px'; }
    const g = cv.getContext('2d'), top0 = p.lineOf(Math.min(s.next, e.bars * e.bar - .01));
    g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, p.w, p.h);
    const text = (t, x, y, align = 'center') => { g.textAlign = align; g.font = `${4 * sp}px Bravura`; g.fillText(t, x, y); };
    const rule = (x1, y1, x2, y2, t) => { g.lineWidth = t; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
    const ledgers = (step, x, low) => { for (let k = -2; k >= step; k -= 2) rule(x - 1.1 * sp, low - k * sp / 2, x + 1.1 * sp, low - k * sp / 2, 1.4); for (let k = 10; k <= step; k += 2) rule(x - 1.1 * sp, low - k * sp / 2, x + 1.1 * sp, low - k * sp / 2, 1.4); };
    for (let row = 0; row < p.rows && top0 + row < p.lines; row++) {
      const line = top0 + row, from = line * p.per * e.bar, to = from + p.per * e.bar, bottom = p.low(e.staves.length - 1, row), top = p.low(0, row) - 4 * sp;
      const last = Math.min(p.per, e.bars - line * p.per), right = p.start(line) + last * p.bar(line);
      g.globalAlpha = row ? .5 : 1; g.strokeStyle = '#7d89d6';
      for (let b = 0; b <= last; b++) if (b || e.staves.length > 1) { const x = b ? p.start(line) + b * p.bar(line) : PAD; rule(x, top, x, bottom, 1.3); }
      if (line === p.lines - 1) rule(right - 3, top, right - 3, bottom, 5);
      e.staves.forEach((st, si) => {
        const low = p.low(si, row), Y = step => low - step * sp / 2;
        g.strokeStyle = '#5f6bb8'; for (let i = 0; i < 5; i++) rule(PAD, low - i * sp, right, low - i * sp, 1);
        g.fillStyle = '#c3caff';
        text(G[st.clef], PAD + .7 * sp, low - (st.clef === 'treble' ? 1 : 3) * sp, 'left');
        const sign = Math.sign(e.key);
        for (let i = 0; i < Math.abs(e.key); i++) text(MARK[sign], PAD + (4.3 + i) * sp, Y(SIG[st.clef][sign][i]));
        if (!line) for (const i of [0, 1]) text(String.fromCharCode(0xE080 + e.time[i]), PAD + (5.6 + Math.abs(e.key)) * sp, low - (3 - 2 * i) * sp);
        const seen = st.items.filter(i => i.beat >= from && i.beat < to), at = i => p.x(i.beat, line), stem = i => at(i) + (i.up ? .53 : -.53) * sp, done = i => i.from < s.next;
        for (const it of seen) {
          const x = at(it);
          if (it.rest) { g.fillStyle = '#8f99d8'; text(REST[it.full ? 'full' : it.beats], it.full ? x + (p.bar(line) - 2 * p.lead * sp) / 2 : x, low - (it.full ? 3 : 2) * sp); continue; }
          const due = it.from === s.next, color = h => done(it) || due && s.hit.has(h.note.midi) ? '#a6cf45' : due ? s.colors[h.note.hand] : '#eef1ff';
          if (due && it.first) for (const h of it.heads) { const c = color(h), y = Y(h.step), f = g.createRadialGradient(x, y, 0, x, y, 2.8 * sp); f.addColorStop(0, c + '99'); f.addColorStop(1, c + '00'); g.fillStyle = f; g.fillRect(x - 3 * sp, y - 3 * sp, 6 * sp, 6 * sp); }
          const open = it.heads.find(h => !s.hit.has(h.note.midi)) || it.heads[0], main = color(open); // stems stay lit until the whole chord is in
          g.fillStyle = g.strokeStyle = main;
          ledgers(it.lo, x, low); ledgers(it.hi, x, low);
          if (it.tip !== null) {
            const tip = low - it.tip * sp, group = it.group;
            rule(stem(it), Y(it.up ? it.lo : it.hi) + (it.up ? -.16 : .16) * sp, stem(it), tip, Math.max(1.2, .13 * sp));
            if (group) { // each note draws the beam back to the one before it
              const i = group.indexOf(it), was = group[i - 1], next = group[i + 1], thick = .5 * sp, bar = (a, b, n) => g.fillRect(a, it.up ? tip + n * .75 * sp : tip - thick - n * .75 * sp, b - a, thick);
              if (was) { bar(stem(was) - .06 * sp, stem(it) + .06 * sp, 0); if (it.beats === .25 && was.beats === .25) bar(stem(was) - .06 * sp, stem(it) + .06 * sp, 1); }
              if (it.beats === .25 && !(was && was.beats === .25) && !(next && next.beats === .25)) was ? bar(stem(it) - sp, stem(it), 1) : bar(stem(it), stem(it) + sp, 1);
            } else if (it.beats < 1) text(FLAG[it.beats][it.up ? 0 : 1], stem(it) - .06 * sp, tip, 'left');
          }
          let shift = false;
          it.heads.forEach((h, i) => {
            shift = i > 0 && h.step - it.heads[i - 1].step === 1 && !shift; // neighbours sit side by side
            const hx = x + (shift ? 1.1 * sp : 0), y = Y(h.step);
            g.fillStyle = g.strokeStyle = color(h);
            text(head(it.beats), hx, y);
            if (DOTTED.includes(it.beats)) text(G.dot, hx + .95 * sp, h.step % 2 ? y : y - sp / 2, 'left');
            if (h.mark !== null) text(MARK[h.mark], x - (1.35 + i % 2 * .9 * (it.heads.length > 1)) * sp, y);
            const curve = (a, b) => { const d = it.up ? 1 : -1; g.lineWidth = 1.6; g.beginPath(); g.moveTo(a, y + .6 * d * sp); g.quadraticCurveTo((a + b) / 2, y + 1.5 * d * sp, b, y + .6 * d * sp); g.stroke(); };
            if (it.tie) curve(hx + .5 * sp, it.beat + it.beats < to - 1e-6 ? p.x(it.beat + it.beats, line) - .5 * sp : right - 4); // to the next note, or off the end of the line
            if (!it.first && it.beat - from < 1e-6) curve(hx - 2 * sp, hx - .5 * sp);
            if (s.names && it.first) { g.textAlign = 'center'; g.font = `700 ${Math.max(11, LINE * sp)}px Oxanium, sans-serif`; g.fillText(h.note.label, x, low + (st.under + LINE * (it.heads.length - i)) * sp); }
          });
        }
      });
      if (!row && s.wrong !== null && s.next < to) { // where the note you played by mistake would sit
        const si = e.staves.length > 1 && s.wrong < 60 ? 1 : 0, low = p.low(si, 0), flat = e.key < 0 ? -1 : 1, letter = LETTER[flat][s.wrong % 12], place = (Math.floor(s.wrong / 12) - 1) * 7 + letter, step = place - BOTTOM[e.staves[si].clef], x = p.x(s.next, line);
        const acc = [1, 3, 6, 8, 10].includes(s.wrong % 12) ? flat : 0;
        if (step >= -7 && step <= 14) { g.fillStyle = g.strokeStyle = '#ff5264'; ledgers(step, x, low); text(head(1), x, low - step * sp / 2); if (acc !== signature(e.key, letter)) text(MARK[acc], x - 1.4 * sp, low - step * sp / 2); }
      }
    }
    g.globalAlpha = 1;
  }
  // Where a note's head is on screen, for the flash when it is hit. Always on the top line of music.
  const spot = (e, p, n) => { const si = e.staves.length > 1 && n.hand === 'left' ? 1 : 0; return { x: p.x(n.beat, p.lineOf(n.beat)), y: p.low(si, 0) - (n.place - BOTTOM[e.staves[si].clef]) * p.sp / 2 }; };
  return { engrave, plan, draw, spot, tall };
})();
if (typeof module !== 'undefined') module.exports = Sheet;
