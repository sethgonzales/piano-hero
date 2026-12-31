// The stage: a neon runway whose lanes line up with the keyboard, and the light shows on top of it.
// Glows are ready-made pictures, because live canvas blur is too slow for older iPads.
const Draw = (() => {
  const HAND = { right: '#22e6ff', left: '#ff4fa3' }, HIT = '#c9ff3d', BAD = '#ff3b4e', FONT = 'Oxanium, system-ui, sans-serif';
  const TIERS = ['#5b6bff', '#22e6ff', '#ff4fa3', '#ffd23d']; // the stage's own light, brighter with the streak
  const DEEP = 1.9; // how strongly the runway narrows
  const black = m => [1, 3, 6, 8, 10].includes(m % 12), calm = matchMedia('(prefers-reduced-motion: reduce)');
  let sharp = 2, view = null, sparks = [], rings = [], beams = [], bad = null, stars = null;

  function fit(cv) {
    const r = Math.min(devicePixelRatio || 1, sharp), w = cv.clientWidth, h = cv.clientHeight;
    if (cv.width !== Math.round(w * r) || cv.height !== Math.round(h * r)) { cv.width = Math.round(w * r); cv.height = Math.round(h * r); }
    const g = cv.getContext('2d');
    g.setTransform(r, 0, 0, r, 0, 0);
    return { g, w, h };
  }
  const glows = {};
  function glow(g, color, x, y, w, h, alpha) {
    if (alpha <= 0.01) return;
    if (!glows[color]) {
      const c = glows[color] = document.createElement('canvas'), q = c.getContext('2d'), f = q.createRadialGradient(64, 64, 0, 64, 64, 64);
      c.width = c.height = 128;
      f.addColorStop(0, color); f.addColorStop(.35, color + '66'); f.addColorStop(1, color + '00');
      q.fillStyle = f; q.fillRect(0, 0, 128, 128);
    }
    g.globalAlpha = Math.min(1, alpha); g.drawImage(glows[color], x - w / 2, y - h / 2, w, h);
  }
  // Whole octaves around the notes used, at least two. One-octave tunes get the octave below too, so middle C sits in the center.
  function range(midis) {
    const lo = Math.floor(Math.min(...midis) / 12) * 12, hi = Math.ceil((Math.max(...midis) + 1) / 12) * 12;
    if (hi - lo <= 24) return { lo: Math.min(lo, hi - 24), hi };
    let a = Math.min(...midis), b = Math.max(...midis); // wider: start on C or F and end on E, B or C, to keep the keys as big as we can
    while (![0, 5].includes(a % 12)) a--;
    while (![0, 4, 11].includes(b % 12)) b++;
    return { lo: a, hi: b };
  }
  function layout({ lo, hi }, w) {
    const keys = new Map(); let whites = 0, i = 0;
    for (let m = lo; m <= hi; m++) if (!black(m)) whites++;
    const kw = w / whites;
    for (let m = lo; m <= hi; m++) if (black(m)) keys.set(m, { x: i * kw - kw * .3, w: kw * .6, black: true }); else keys.set(m, { x: i++ * kw, w: kw, black: false });
    return keys;
  }
  // lit: midi -> { color, finger, glow }
  function keyboard(g, keys, y, h, lit, name) {
    for (const top of [false, true]) for (const [m, k] of keys) if (k.black === top) {
      const l = lit.get(m), kh = top ? h * .62 : h, mid = k.x + k.w / 2;
      g.fillStyle = l ? l.color : top ? '#0a0c22' : '#cfd6f5';
      g.beginPath(); g.roundRect(k.x + 1, y, k.w - 2, kh - 2, [0, 0, 7, 7]); g.fill();
      if (top) { g.strokeStyle = l ? '#fff' : '#3a4390'; g.lineWidth = 1; g.stroke(); }
      else if (!l) { g.fillStyle = '#9fa9d8'; g.fillRect(k.x + 1, y + kh - 14, k.w - 2, 6); }
      if (l && l.glow) { g.globalCompositeOperation = 'lighter'; glow(g, l.color, mid, y + 4, k.w * 3, 110, l.glow); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; }
      g.textAlign = 'center'; g.fillStyle = '#0a0c22';
      const size = Math.min(26, k.w * .5);
      if (l) { g.font = `800 ${size}px ${FONT}`; g.fillText(l.label === undefined ? name(m) : l.label, mid, y + kh - 18); if (l.finger) { g.font = `600 ${size * .8}px ${FONT}`; g.fillText(l.finger, mid, y + kh - 24 - size); } }
      else if (m % 12 === 0) { g.font = `600 ${Math.min(14, k.w * .4)}px ${FONT}`; g.fillStyle = '#59628f'; g.fillText('C' + (m / 12 - 1), mid, y + kh - 20); }
    }
  }

  // s: { notes, pos, span, next, hit, name, tier 0..3, waiting }
  function stage(cv, s, now, dt) {
    const { g, w, h } = fit(cv), keys = layout(s.span, w), kh = Math.min(180, h * .22), line = h - kh, sky = s.top + 14, cx = w / 2, color = TIERS[s.tier];
    view = { keys, line, w, h, tiles: s.tiles };
    const beat = 1 + Math.sin(now / 260) * .5; // slow breathing while it waits
    // depth 0 is the line, 1 the horizon
    const near = d => 1 / (1 + Math.max(-.1, d) * DEEP), far = 1 / (1 + DEEP), Y = d => line - (line - sky) * (1 - near(d)) / (1 - far), X = (x, d) => cx + (x - cx) * near(d);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#060714'; g.fillRect(0, 0, w, h);
    if (!stars) stars = Array.from({ length: 60 }, () => [Math.random(), Math.random(), Math.random()]);
    g.fillStyle = '#aab4ff';
    for (const [a, b, c] of stars) { g.globalAlpha = .15 + .45 * Math.abs(Math.sin(now / 1500 + c * 9)); g.fillRect(a * w, b * line * .8, 1 + c * 1.5, 1 + c * 1.5); }
    g.globalCompositeOperation = 'lighter';
    glow(g, color, cx, s.tiles ? sky : line * .8, w * 1.3, h * .5, .3 + s.tier * .12);

    if (s.tiles) runway(); else beams = [];
    function runway() {
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = .82; g.fillStyle = '#090b22';
    g.beginPath(); g.moveTo(X(0, 1), sky); g.lineTo(X(w, 1), sky); g.lineTo(w, line); g.lineTo(0, line); g.fill();
    g.strokeStyle = color; g.lineWidth = 1;
    for (const [m, k] of keys) if (!k.black) { g.globalAlpha = m % 12 === 0 ? .55 : .16; g.beginPath(); g.moveTo(X(k.x, 1), sky); g.lineTo(k.x, line); g.stroke(); }
    const tick = s.bar % 1 ? .5 : 1;
    for (let b = Math.ceil(s.pos / tick) * tick; b < s.pos + s.ahead; b += tick) { const d = (b - s.pos) / s.ahead; g.globalAlpha = (b % s.bar === 0 ? .6 : .2) * (1 - d * .7); g.lineWidth = b % s.bar === 0 ? 2 : 1; g.beginPath(); g.moveTo(X(0, d), Y(d)); g.lineTo(X(w, d), Y(d)); g.stroke(); }

    // light shooting up the lane of a note just hit
    g.globalCompositeOperation = 'lighter';
    beams = beams.filter(b => (b.life -= dt * 2.6) > 0);
    for (const b of beams) { const k = keys.get(b.midi); if (!k) continue; g.globalAlpha = b.life * .55; g.fillStyle = b.color; g.beginPath(); g.moveTo(k.x, line); g.lineTo(X(k.x, 1), sky); g.lineTo(X(k.x + k.w, 1), sky); g.lineTo(k.x + k.w, line); g.fill(); }
    g.globalCompositeOperation = 'source-over';

    // tiles, farthest first
    g.save(); g.beginPath(); g.rect(0, 0, w, line); g.clip(); g.lineJoin = 'round';
    const due = s.demo ? -Infinity : s.next.length ? s.next[0].beat : Infinity;
    for (let i = s.notes.length - 1; i >= 0; i--) {
      const n = s.notes[i], a = (n.beat - s.pos) / s.ahead, z = Math.min(1, (n.beat + n.beats - .08 - s.pos) / s.ahead);
      if (a > 1 || z < 0) continue;
      const k = keys.get(n.midi), isNext = n.beat === due, got = isNext ? s.hit.has(n.midi) : n.beat < due, c = got ? HIT : HAND[n.hand];
      const d = Math.max(a, 0), x1 = k.x + 4, x2 = k.x + k.w - 4, y1 = Y(d), y2 = Y(z), show = Math.min(1, (1 - a) * 5); // fades in as it flies in
      g.beginPath(); g.moveTo(X(x1, d), y1); g.lineTo(X(x1, z), y2); g.lineTo(X(x2, z), y2); g.lineTo(X(x2, d), y1); g.closePath();
      g.globalAlpha = show; g.fillStyle = '#090b22'; g.fill();
      g.globalAlpha = show * (isNext || got ? .92 : .3); g.fillStyle = c; g.fill();
      g.strokeStyle = c; g.globalAlpha = show * .25; g.lineWidth = 9 * near(d); g.stroke();
      g.globalAlpha = show; g.lineWidth = 2; g.strokeStyle = isNext ? '#fff' : c; g.stroke();
      const size = Math.min(30, k.w * .52) * near(d);
      if (s.names && size > 9 && y1 - y2 > size * .8) { g.fillStyle = isNext || got ? '#060714' : '#fff'; g.font = `800 ${size}px ${FONT}`; g.textAlign = 'center'; g.fillText(n.label, X(k.x + k.w / 2, d), y1 - size * .35); }
    }
    g.restore();
    }
    g.globalCompositeOperation = 'source-over';

    // the line, and the keys
    g.globalAlpha = 1; g.fillStyle = '#fff'; g.fillRect(0, line - 2, w, 3);
    const lit = new Map((s.keys ? s.next : []).map(n => [n.midi, { color: s.hit.has(n.midi) ? HIT : HAND[n.hand], finger: n.finger, label: s.names ? n.label : '', glow: s.waiting && !calm.matches ? .35 + beat * .35 : .4 }]));
    if (bad && (bad.life -= dt * 2) > 0) lit.set(bad.midi, { color: BAD, glow: bad.life }); else bad = null;
    keyboard(g, keys, line, kh, lit, s.name);
    g.globalCompositeOperation = 'lighter'; glow(g, color, cx, line, w * 1.4, 60, .5);

    // rings and sparks
    rings = rings.filter(r => (r.life -= dt * 2.4) > 0);
    for (const r of rings) {
      const t = 1 - r.life;
      glow(g, r.color, r.x, r.y, r.w * (2 + t * 3), r.w * (2 + t * 2), r.life);
      g.globalAlpha = r.life; g.strokeStyle = '#fff'; g.lineWidth = 4 * r.life; g.beginPath(); g.ellipse(r.x, r.y, r.w * (.4 + t * 1.5), r.w * (.18 + t * .7), 0, 0, 7); g.stroke();
    }
    sparks = sparks.filter(p => (p.life -= dt * p.fade) > 0);
    for (const p of sparks) {
      p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      g.globalAlpha = Math.min(1, p.life * 1.5); g.strokeStyle = p.color; g.lineWidth = p.size; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * .03, p.y - p.vy * .03); g.stroke();
    }
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  }

  function spray(x, y, n, colors, force) {
    if (calm.matches) return;
    if (sharp < 2) n >>= 1;
    for (let i = 0; i < n && sparks.length < 220; i++) { const a = -Math.PI / 2 + (Math.random() - .5) * 2.2, v = force * (.35 + Math.random()); sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, fade: 1.2 + Math.random() * 1.2, size: 1.5 + Math.random() * 2.5, color: colors[i % colors.length] }); }
  }
  function hit(midi, hand, tier) { // a right note
    const k = view && view.keys.get(midi); if (!k) return;
    const x = k.x + k.w / 2, c = HAND[hand];
    beams.push({ midi, color: c, life: calm.matches ? .5 : 1 });
    if (!calm.matches) rings.push({ x, y: view.line, w: Math.max(40, k.w), color: c, life: 1 });
    spray(x, view.line, 14 + tier * 7, [c, HIT, '#fff'], 430 + tier * 60);
  }
  function flash(x, y, hand) { if (!calm.matches) rings.push({ x, y, w: 34, color: HAND[hand], life: 1 }); spray(x, y, 8, [HAND[hand], '#fff'], 240); } // on the sheet music
  const party = () => { if (view) for (let i = 1; i < 6; i++) spray(view.w * i / 6, view.line, 34, [HAND.right, HAND.left, HIT, '#ffd23d'], 820); };
  const wrong = midi => { bad = { midi, life: 1 }; };
  function only(cv, span, lit, name) { const { g, w, h } = fit(cv); g.globalAlpha = 1; g.clearRect(0, 0, w, h); keyboard(g, layout(span, w), 0, h, lit, name); }
  function keyAt(x, y) {
    if (!view || y < view.line) return null;
    let f = null;
    for (const [m, k] of view.keys) if (x >= k.x && x < k.x + k.w && (!k.black || y < view.line + (view.h - view.line) * .62) && (f === null || k.black)) f = m;
    return f;
  }
  return { stage, only, range, keyAt, hit, flash, wrong, party, HAND, simpler() { sharp = 1; }, get sharp() { return sharp; } };
})();
