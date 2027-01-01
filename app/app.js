(() => {
  const $ = i => document.getElementById(i), full = (m, key) => Songs.name(m, key) + (Math.floor(m / 12) - 1);
  let view = 'play', costs = [], fonts = 0;

  function heard(step) { // every 16 ms while the microphone is on
    $('level').firstChild.style.transform = `scaleX(${Math.max(0, Math.min(1, (20 * Math.log10(step.level + 1e-6) + 75) / 67))})`;
    costs.push(step.cost); if (costs.length > 400) costs.shift();
    const late = step.behind > 30;
    $('micstate').textContent = late ? 'Falling behind' : 'Listening'; $('micstate').classList.toggle('late', late);
    if (view === 'play') Play.hear(step); else Check.hear(step);
  }
  async function micOn(say) {
    say('Starting the microphone...');
    try { await Listen.start(heard); return true; } catch (e) { say(e.message); return false; }
  }

  // ---------- play a song ----------
  const Play = (() => {
    const START = 'Play on your real piano. The song waits until you hit the right key.', GRACE = 400;
    const MULTI = n => n >= 20 ? 4 : n >= 10 ? 3 : n >= 5 ? 2 : 1, BIG = [5, 10, 20, 30, 40, 50];
    const HELP = { 1: START, 2: 'Tiles and keys still light up, but you read the note names yourself.', 3: 'Read from the sheet music. If you are stuck, the key lights up after a few seconds.' };
    let song = Songs.list[0], piece, level = 1, speed = .5, help = 1, music, page = null, seen = '', line = -1, oops = null, notes, steps, end, at, pos, playing = false, match, waitFrom = 0;
    let streak, longest, score, clean, slip, slipAt, lastHit;
    const say = t => { $('say').textContent = t; }, step = () => steps[at];
    const again = (el, cls) => { el.classList.remove('go', 'big', 'bump', 'lost', 'turn'); void el.offsetWidth; el.classList.add(cls); };
    const saved = id => { try { return JSON.parse(localStorage.getItem('best-' + id)) || null; } catch { return null; } };
    const key = () => `${song.id}-${level}`, head = () => $('hud').offsetHeight || 88; // the height of the top bar

    function load() {
      piece = Songs.arrange(song, level); ({ notes, steps, end } = piece);
      music = Sheet.engrave(notes, end, piece); seen = ''; line = -1; oops = null;
      at = 0; pos = steps[0].beat - 4; waitFrom = 0; streak = longest = score = clean = 0; slip = false; slipAt = lastHit = -1e9;
      match = new Matcher(); match.expect(step().notes.map(n => n.midi));
      say(''); hud();
    }
    function show(panel) { // menu, paused, done, or null while playing
      for (const p of ['menu', 'paused', 'done']) $(p).hidden = p !== panel;
      $('paper').hidden = $('hud').hidden = panel === 'menu' || panel === 'done';
      document.body.classList.toggle('menu', $('hud').hidden);
      playing = panel === null;
    }
    function hud() {
      const m = MULTI(streak), into = streak >= 20 ? 5 : streak >= 10 ? (streak - 10) / 2 : streak % 5;
      $('streak').textContent = streak; $('score').textContent = score.toLocaleString(); $('multi').textContent = 'x' + m;
      if (m > 1) $('combo').dataset.tier = m; else delete $('combo').dataset.tier;
      [...$('pips').children].forEach((p, i) => p.classList.toggle('on', i < Math.floor(into)));
      $('progress').style.transform = `scaleX(${at / steps.length})`;
    }
    function pop(text, color, big) { const p = $('pop'); p.textContent = text; p.style.setProperty('--k', color); again(p, big ? 'big' : 'go'); }
    function lose() { if (streak) again($('streak'), 'lost'); streak = 0; hud(); }

    function struck(midis) { for (const n of step().notes) if (midis.includes(n.midi)) {
      Draw.hit(n.midi, n.hand, MULTI(streak) - 1);
      if (page) { const p = Sheet.spot(music, page, n); Draw.flash(p.x, p.y + $('paper').offsetTop, n.hand); }
    } }
    const mistake = (m, now) => { Draw.wrong(m); oops = { m, until: now + 1800 }; };
    function finishStep(now) {
      // A phantom note often comes with the real strike, so a wrong note just before a right one is forgiven.
      if (slip && now - slipAt > GRACE) lose(); else if (slip) slip = false;
      if (!slip) clean++;
      streak++; longest = Math.max(longest, streak);
      // How close to the line it was: early by the clock, or late by how long the song waited (less the listening delay).
      const off = waitFrom ? Math.max(0, now - waitFrom - 80) : (step().beat - pos) * 60000 / song.bpm / speed;
      const [word, pts, color] = off < 200 ? ['Perfect!', 100, '#c9ff3d'] : off < 600 ? ['Great!', 75, '#22e6ff'] : ['Got it!', 50, '#b9c2ff'];
      score += pts * MULTI(streak); lastHit = now;
      if (BIG.includes(streak)) { pop(`${streak} in a row!`, '#ffd23d', true); Draw.party(); } else if (!BIG.includes(streak - 1)) pop(word, color);
      advance(); again($('streak'), 'bump');
    }
    function advance() {
      at++; waitFrom = 0; slip = false; oops = null; say('');
      match.expect(step() ? step().notes.map(n => n.midi) : []); hud();
    }
    function hear({ sure, sounding, guess }) {
      if (!playing || !step() || Piano.ringing) return; // the microphone is hearing a key tapped on screen
      const now = performance.now(), r = match.hear(sure, sounding, guess);
      if (r.hits.length) struck(r.hits);
      if (r.done) return finishStep(now);
      if (r.wrong.length && now - lastHit > GRACE) { if (!slip) slipAt = now; slip = true; mistake(r.wrong[0], now); say(`That sounded like ${full(r.wrong[0], song.key)}. ${retry()}`); }
    }
    const retry = () => help === 1 ? `Play ${left()}.` : 'Check the staff and try again.'; // do not give the answer away
    const left = () => step().notes.filter(n => !match.hit.has(n.midi)).map(n => full(n.midi, song.key)).join(' and ');
    function tap(m) { // the keys on screen work too, for trying it without a piano
      if (!playing || !step() || match.hit.has(m)) return;
      const now = performance.now();
      if (!match.want.includes(m)) { slip = true; slipAt = now - GRACE - 1; mistake(m, now); return say(`That was ${full(m, song.key)}. ${retry()}`); }
      match.hit.add(m); struck([m]);
      if (match.hit.size === match.want.length) finishStep(now);
    }
    function finish() {
      const share = clean / steps.length, stars = share >= .9 ? 3 : share >= .7 ? 2 : 1, old = saved(key()), best = !old || score > old.score;
      if (best) try { localStorage.setItem('best-' + key(), JSON.stringify({ score, stars: Math.max(stars, old ? old.stars : 0) })); } catch {}
      $('stars').innerHTML = [1, 2, 3].map(i => `<svg class="${i <= stars ? 'on' : ''}" viewBox="0 0 24 24"><path d="M12 1.8l3.1 6.6 7.1.9-5.2 5 1.3 7.1L12 17.9l-6.3 3.5L7 14.3l-5.2-5 7.1-.9z"/></svg>`).join('');
      $('stars').setAttribute('aria-label', `${stars} of 3 stars`);
      $('dtitle').textContent = best && old ? 'New best score!' : stars === 3 ? 'Brilliant!' : 'You finished it!';
      $('stats').innerHTML = [['Score', score.toLocaleString()], ['Longest streak', longest], ['Right first time', `${clean} of ${steps.length}`]].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
      show('done'); Draw.party();
    }

    // The staff stays still, like a printed page. Only the marker moves, until the line is finished and turns.
    function paper(now) {
      const w = $('fall').clientWidth, h = $('fall').clientHeight, only = help === 3, room = only ? h - head() - Math.min(180, h * .22) - 24 : h * .26, rows = only ? 2 : 1;
      if (oops && now > oops.until) oops = null;
      page = Sheet.plan(music, w, room, rows, only ? 17 : 13);
      const due = step() ? step().beat : end, sig = [w, h, help, due, [...match.hit], oops && oops.m, fonts, Draw.sharp].join();
      if (sig !== seen) {
        const now = page.lineOf(due);
        if (line >= 0 && now > line) again($('paper'), 'turn');
        line = now; seen = sig;
        Sheet.draw($('sheet'), { e: music, p: page, next: due, hit: match.hit, names: help === 1, wrong: oops ? oops.m : null, colors: Draw.HAND });
      }
      const from = line * page.per * music.bar, x = Math.min(w - 18, page.x(Math.max(from, Math.min(pos, end)), line));
      $('now').style.transform = `translateX(${x}px)`; $('now').style.height = page.h / rows + 'px';
      $('paper').classList.toggle('wait', !!waitFrom);
    }

    function frame(now, dt) {
      if (playing) {
        if (slip && streak && now - slipAt > GRACE) lose();
        const stop = step() ? step().beat : end, met = at ? steps[at - 1].beat : -9;
        // The song runs until the next note is due, then waits. If you play ahead, it hurries to catch up.
        pos = Math.min(stop, pos + dt * song.bpm / 60 * speed * (pos < met ? 5 : 1));
        if (step() && pos >= stop) {
          waitFrom = waitFrom || now;
          if (now - waitFrom > 4000 && !$('say').textContent) say(`Waiting for ${left()}. If you played it and it was not heard, press Skip note.`);
        }
        if (!step() && pos >= end) finish();
      }
      const demo = !$('menu').hidden; // behind the menu, the chosen song drifts past
      if (!demo) paper(now);
      const stuck = waitFrom && now - waitFrom > 4000; // sheet only: the key lights up if you need it
      Draw.stage($('fall'), { top: demo ? $('fall').clientHeight * .12 : head() + page.h, tiles: demo || help < 3, keys: help < 3 || stuck, notes, pos: demo ? now / 1400 % (end + 9) - 9 : pos, span: Draw.range(notes.map(n => n.midi)), next: !demo && step() ? step().notes : [], hit: match.hit, bar: piece.bar, ahead: piece.ahead, name: Songs.name, names: help === 1 || demo || !!stuck, demo, tier: MULTI(streak) - 1, waiting: !!waitFrom }, now, dt);
    }

    function menu() {
      load(); show('menu'); $('lvl').children[2].textContent = song.written ? 'Level 3: as written' : 'Level 3: chords'; $('note').textContent = HELP[help];
      $('songs').innerHTML = Songs.list.map(s => {
        const b = saved(`${s.id}-${level}`), first = Songs.arrange(s, 1).notes.slice(0, 24), from = first[0].beat, last = first[first.length - 1], wide = 160 / (last.beat + last.beats - from), low = Math.min(...first.map(n => n.midi));
        const shape = first.map(n => `<rect x="${(n.beat - from) * wide}" y="${28 - (n.midi - low) * 1.5}" width="${Math.max(2, n.beats * wide - 1.5)}" height="3.5" rx="1.7"/>`).join('');
        return `<button data-id="${s.id}" aria-pressed="${s === song}"><svg viewBox="0 0 160 32" preserveAspectRatio="none" aria-hidden="true">${shape}</svg><strong>${s.title}</strong><span>${s.by}</span><em class="${b ? 'best' : ''}">${b ? `${b.score.toLocaleString()}, ${b.stars} star${b.stars > 1 ? 's' : ''}` : s.grade}</em></button>`;
      }).join('');
    }
    $('songs').onclick = e => { const b = e.target.closest('[data-id]'); if (b) { song = Songs.list.find(s => s.id === b.dataset.id); menu(); $('songs').querySelector('[aria-pressed=true]').focus({ focusVisible: false }); } };
    const pick = (id, fn) => { $(id).onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; for (const q of $(id).children) q.setAttribute('aria-pressed', q === b); fn(+b.dataset.v); }; };
    pick('lvl', v => { level = v; menu(); }); pick('speed', v => { speed = v; }); pick('help', v => { help = v; $('note').textContent = HELP[v]; });
    async function begin() {
      $('go').disabled = true; Piano.load();
      const ok = await micOn(t => { $('note').textContent = t; }), why = $('note').textContent;
      $('go').disabled = false;
      load(); show(null); say(ok ? '' : `${why} You can still tap the keys on screen.`);
    }
    $('go').onclick = begin;
    $('pause').onclick = () => { if (playing) show('paused'); };
    $('resume').onclick = () => { waitFrom = 0; show(null); };
    $('skip').onclick = () => { if (playing && step()) { lose(); advance(); } };
    document.querySelectorAll('.again').forEach(b => b.onclick = () => { load(); show(null); });
    document.querySelectorAll('.songs').forEach(b => b.onclick = menu);
    $('fall').onpointerdown = e => { const b = $('fall').getBoundingClientRect(), m = Draw.keyAt(e.clientX - b.left, e.clientY - b.top); if (m === null) return; if (playing) Piano.down(m, e.pointerId); tap(m); };
    document.addEventListener('visibilitychange', () => { if (document.hidden && playing) show('paused'); });
    menu();
    return { hear, frame, tap, menu, get state() { return { at, of: steps.length, playing, pos, streak, longest, score, clean, want: match.want, text: $('say').textContent }; } };
  })();

  // ---------- listening check ----------
  const Check = (() => {
    const LIST = [60, 64, 67, 62, 65, 69, 71, 72, 59, 57, 55, 53, 52, 50, 48, 66, 61, 70, 74, 76, 79, 63, 68, 60].map(m => [m])
      .concat([[60, 64], [60, 67], [48, 64], [53, 69], [55, 71], [48, 60], [57, 60], [50, 65]], [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]]);
    const WINDOW = 25, span = { lo: 48, hi: 84 }; // answers are gathered for 0.4 s after a strike
    let at = -1, done = [], floor = [], quiet = 0, top = null, n = 0, rest = 0, hitAt = null, recent = [], pcm = [], marks = [];
    const say = t => { $('csay').textContent = t; };
    function show() {
      const w = LIST[at];
      $('want').textContent = w ? w.map(full).join(' + ') : at < 0 ? 'Ready' : 'Done';
      $('redo').disabled = !done.length; $('cskip').disabled = !w || at < 0;
      if (w) say(`${at + 1} of ${LIST.length}. Play ${w.length > 1 ? 'these together' : 'this key'} once, then let go.`);
    }
    async function start() {
      if (!await micOn(say)) return;
      at = 0; done = []; floor = []; quiet = 0; top = null; rest = 0; recent = []; pcm = []; marks = [];
      $('result').hidden = true; $('ask').hidden = false; $('verdict').textContent = ''; $('cgo').textContent = 'Start again';
      show(); say('Quiet for a moment, listening to the room...');
    }
    function hear({ sure, level, pcm: x }) {
      if (at < 0 || at >= LIST.length) return;
      pcm.push(x);
      if (floor.length < 60) { floor.push(level); if (floor.length === 60) { quiet = Math.max(1e-4, floor.slice().sort((a, b) => a - b)[30]); show(); } return; }
      const before = Math.max(quiet, ...recent.slice(0, -1)); recent.push(level); if (recent.length > 6) recent.shift();
      if (rest > 0) { rest--; return; }
      if (!top) {
        if (level < quiet * 5 || level < before * 1.6) return; // a strike is a sudden jump in loudness
        top = new Float32Array(88); n = 0; hitAt = null; marks.push({ want: LIST[at], sample: pcm.length * 256 });
      }
      n++;
      for (let k = 0; k < 88; k++) if (sure[k] > top[k]) top[k] = sure[k];
      const ok = LIST[at].every(m => top[m - 21] > Matcher.HEARD);
      if (ok && hitAt === null) { hitAt = n; $('verdict').textContent = LIST[at].map(full).join(' + ') + ' heard'; $('verdict').className = 'good'; }
      if (n < WINDOW) return;
      if (!ok) { $('verdict').textContent = LIST[at].map(full).join(' + ') + ' not heard'; $('verdict').className = 'bad'; }
      // Would this same sound have passed as a nearby key or the octave? Then the app would accept wrong notes.
      const fooled = LIST[at].length === 1 ? [-12, -2, -1, 1, 2, 12].filter(d => top[LIST[at][0] + d - 21] > Matcher.HEARD) : [];
      done.push({ want: LIST[at], ok, ms: hitAt === null ? null : hitAt * 16, fooled, chance: LIST[at].map(m => +top[m - 21].toFixed(3)) });
      top = null; rest = 45; at++; show();
      if (at === LIST.length) finish();
    }
    const median = a => a.length ? a.slice().sort((x, y) => x - y)[a.length >> 1] : null;
    function report() {
      const of = k => done.filter(d => d.want.length === k), pct = a => a.length ? Math.round(100 * a.filter(d => d.ok).length / a.length) : null, one = of(1);
      return { single: pct(one), pair: pct(of(2)), chord: pct(of(3)), fooled: one.length ? Math.round(100 * one.reduce((s, d) => s + d.fooled.length, 0) / (one.length * 6)) : null,
        ms: median(done.filter(d => d.ok).map(d => d.ms)), step: +(median(costs) || 0).toFixed(1), rate: 16, done, marks, device: navigator.userAgent };
    }
    function finish() {
      const r = report(), miss = done.filter(d => !d.ok).map(d => d.want.map(full).join(' + ')), cell = (v, u = '%') => v === null ? 'none played' : v + u;
      const good = r.single >= 98 && r.pair >= 95 && r.fooled <= 5 && r.step < 12;
      $('ask').hidden = true; $('result').hidden = false;
      say(good ? 'The app hears your piano well.' : 'Some results are short of the goal. Save both files so the listening can be improved.');
      $('result').innerHTML = `<table><tr><th></th><th>Your piano</th><th>Goal</th></tr>
        <tr><td>Single notes heard</td><td>${cell(r.single)}</td><td>98% or more</td></tr><tr><td>Pairs heard</td><td>${cell(r.pair)}</td><td>95% or more</td></tr>
        <tr><td>Three-note chords heard</td><td>${cell(r.chord)}</td><td>no goal yet</td></tr><tr><td>Would accept a wrong nearby key</td><td>${cell(r.fooled)}</td><td>5% or less</td></tr>
        <tr><td>Time from strike to answer</td><td>${cell(r.ms, ' ms')}</td><td>about 100 ms</td></tr><tr><td>Work per 16 ms of sound</td><td>${r.step} ms</td><td>under 12 ms</td></tr></table>
        <p>${miss.length ? 'Not heard: ' + miss.join(', ') : 'Every note was heard.'}</p><button id="sj">Save results</button> <button id="sw">Save recording</button>`;
      $('sj').onclick = () => save(new Blob([JSON.stringify(r, null, 1)], { type: 'application/json' }), 'listening-check.json');
      $('sw').onclick = () => save(wav(), 'listening-check.wav');
    }
    function save(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
    function wav() {
      const len = pcm.length * 256, b = new DataView(new ArrayBuffer(44 + len * 2)), s = (o, t) => [...t].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0)));
      s(0, 'RIFF'); b.setUint32(4, 36 + len * 2, true); s(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true);
      b.setUint32(24, 16000, true); b.setUint32(28, 32000, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); s(36, 'data'); b.setUint32(40, len * 2, true);
      pcm.forEach((x, i) => x.forEach((v, j) => b.setInt16(44 + (i * 256 + j) * 2, Math.max(-1, Math.min(1, v)) * 32767, true)));
      return new Blob([b.buffer], { type: 'audio/wav' });
    }
    $('cgo').onclick = start;
    $('cskip').onclick = () => { top = null; at++; show(); if (at === LIST.length) finish(); };
    $('redo').onclick = () => { const d = done.pop(); if (!d) return; at = LIST.lastIndexOf(d.want); top = null; rest = 30; $('result').hidden = true; $('ask').hidden = false; $('verdict').textContent = ''; show(); };
    return { hear, LIST, report, get state() { return { at, done: done.length }; },
      frame() { Draw.only($('keys'), span, new Map((LIST[at] || []).map(m => [m, { color: Draw.HAND.right }])), Songs.name); } };
  })();

  document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => {
    view = b.dataset.view;
    for (const v of ['play', 'check']) $(v).hidden = v !== view;
    if (view === 'play') Play.menu();
  });
  let last = 0, slow = 0;
  const loop = now => {
    const gap = now - last, dt = Math.min(.1, gap / 1000); last = now;
    // An older iPad that cannot keep up gets a simpler picture, so the listening always comes first.
    if (gap < 500) slow = Math.max(0, slow + (gap > 28 ? 1 : -.5));
    if (slow > 40 && Draw.sharp > 1) { Draw.simpler(); slow = 0; }
    if (view === 'play') Play.frame(now, dt); else Check.frame();
    requestAnimationFrame(loop);
  };
  for (const f of ['700 20px Oxanium', '40px Bravura']) document.fonts.load(f, f.includes('Bravura') ? '\uE050' : 'C').then(() => fonts++, () => {});
  requestAnimationFrame(loop);
  window.App = { Play, Check }; // for tests
})();
