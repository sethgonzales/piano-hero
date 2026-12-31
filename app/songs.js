// Songs as text. A note is letter, sharp or flat, octave, then /beats (a quarter note is 1, and the default).
// R is a rest, [G3 B3 D4]/2 a chord, ~ ties a note to the next one, and | ends a bar. Every bar is checked to be full.
// chords: the harmony, from which levels 2 and 3 are made. written: the composer's own left hand, used for level 3.
const Songs = (() => {
  const LET = 'CDEFGAB', PC = [0, 2, 4, 5, 7, 9, 11], ACC = { '#': 1, b: -1 }, SIGN = { 1: '♯', '-1': '♭', 0: '' };
  const SHARPS = 'C C♯ D D♯ E F F♯ G G♯ A A♯ B'.split(' '), FLATS = 'C D♭ D E♭ E F G♭ G A♭ A B♭ B'.split(' ');
  const name = (m, key = 0) => (key < 0 ? FLATS : SHARPS)[m % 12];
  // place: which white key's line or space it is written on, counted from C0. acc: -1 flat, 1 sharp.
  const pitch = (letter, acc, oct) => ({ midi: PC[letter] + acc + 12 * (oct + 1), place: oct * 7 + letter, acc, label: LET[letter] + SIGN[acc] });

  function read(text, bar, each) { // calls each(token, beat, beats) and checks the bars
    let beat = 0;
    text.split('|').forEach((part, i) => {
      const from = beat;
      for (const [, what, len, tie] of part.matchAll(/(\[[^\]]+\]|[A-GR][#b]?m?\d?)(?:\/([\d.]+))?(~?)/g)) { const beats = len ? +len : 1; each(what, beat, beats, !!tie); beat += beats; }
      if (Math.abs(beat - from - bar) > 1e-6) throw new Error(`Bar ${i + 1} has ${beat - from} beats, not ${bar}: ${part.trim()}`);
    });
    return beat;
  }
  function part(text, bar, hand, fingers = {}) {
    const notes = []; let held = null;
    const end = read(text, bar, (what, beat, beats, tie) => {
      if (what === 'R') { held = null; return; }
      const mine = what.replace(/[[\]]/g, '').trim().split(/\s+/).map(t => { const [, l, a, o] = t.match(/^([A-G])([#b]?)(\d)$/), p = pitch(LET.indexOf(l), ACC[a] || 0, +o); return { ...p, beat, beats, hand, finger: fingers[p.midi] || null }; });
      if (held) { // the second half of a tie is not struck again
        if (held.map(n => n.midi).join() !== mine.map(n => n.midi).join()) throw new Error('A tie joins different notes at beat ' + beat);
        held.forEach(n => { n.beats += beats; });
      } else { notes.push(...mine); held = mine; }
      if (!tie) held = null;
    });
    return { notes, end };
  }
  // Left hand from the harmony: roots alone, or three-note chords that move as little as possible.
  function harmony(text, bar, full, fingers) {
    const notes = []; let last = [48, 52, 55];
    read(text, bar, (what, beat, beats) => {
      if (what === 'R') return;
      const [, l, a, minor] = what.match(/^([A-G])([#b]?)(m?)$/), letter = LET.indexOf(l), acc = ACC[a] || 0, root = PC[letter] + acc;
      const tone = (n, semis) => { const i = (letter + n) % 7; let d = (root + semis - PC[i]) % 12; if (d > 6) d -= 12; if (d < -6) d += 12; return [i, d]; };
      const tones = [[letter, acc], tone(2, minor ? 3 : 4), tone(4, 7)];
      let use = [pitch(letter, acc, 3)];
      if (full) {
        const ways = [];
        for (let turn = 0; turn < 3; turn++) for (const oct of [2, 3]) { let from = 0, o = oct; const w = [0, 1, 2].map(i => { const [x, y] = tones[(turn + i) % 3]; let p = pitch(x, y, o); while (p.midi <= from) p = pitch(x, y, ++o); from = p.midi; return p; }); if (w[0].midi >= 47 && w[2].midi <= 59) ways.push(w); }
        const move = w => w.reduce((s, p, i) => s + Math.abs(p.midi - last[i]), 0);
        use = ways.sort((p, q) => move(p) - move(q))[0]; last = use.map(p => p.midi);
      }
      use.forEach(p => notes.push({ ...p, beat, beats, hand: 'left', finger: full ? null : fingers[p.midi] || null }));
    });
    return notes;
  }

  const RIGHT = { 60: 1, 62: 2, 64: 3, 65: 4, 67: 5 }, LEFT = { 48: 5, 53: 2, 55: 1 }; // thumb on middle C, hand stays put
  const ode = 'E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4', twinkle = 'C4 C4 G4 G4 | A4 A4 G4/2 | F4 F4 E4 E4 | D4 D4 C4/2', mid = 'G4 G4 F4 F4 | E4 E4 D4/2';
  const jingle = 'E4 E4 E4/2 | E4 E4 E4/2 | E4 G4 C4/1.5 D4/.5 | E4/4 | F4 F4 F4/1.5 F4/.5 | F4 E4 E4 E4/.5 E4/.5';
  const deck = 'C5/1.5 Bb4/.5 A4 G4 | F4 G4 A4 F4', hall = `${deck} | G4/.5 A4/.5 Bb4/.5 G4/.5 A4/1.5 G4/.5 | F4 E4 F4/2`;
  const night = 'G4/1.5 A4/.5 G4 | E4/3', child = 'C5 D5/.5 E5/.75 F#5/.25 E5/.5 | D5 B4/.5 G4/.75 A4/.25 B4/.5', close = 'C5/.75 B4/.25 A4/.5 G#4/.75 F#4/.25 G#4/.5', green = 'G5/1.5 G5/.75 F#5/.25 E5/.5 | D5 B4/.5 G4/.75 A4/.25 B4/.5';
  const min = 'D5 G4/.5 A4/.5 B4/.5 C5/.5 | D5 G4 G4 | E5 C5/.5 D5/.5 E5/.5 F#5/.5 | G5 G4 G4 | C5 D5/.5 C5/.5 B4/.5 A4/.5 | B4 C5/.5 B4/.5 A4/.5 G4/.5';
  const s = t => t.replace(/([A-G][#b]?\d|R)(?=\s|$)/g, '$1/.25'); // a run of sixteenths
  const el1 = `${s('E5 D#5 E5 B4 D5 C5')} | A4/.5 ${s('R C4 E4 A4')} | B4/.5 ${s('R E4 G#4 B4')} | C5/.5 ${s('R E4 E5 D#5')} | ${s('E5 D#5 E5 B4 D5 C5')} | A4/.5 ${s('R C4 E4 A4')} | B4/.5 ${s('R E4 C5 B4')}`;
  const am = 'A2/.25 E3/.25 A3/.25 R/.75', em = 'E2/.25 E3/.25 G#3/.25 R/.75', el2 = `R/1.5 | ${am} | ${em} | ${am} | R/1.5 | ${am} | ${em} | ${am}`, el3 = 'R/1.5 | Am/1.5 | E/1.5 | Am/1.5 | R/1.5 | Am/1.5 | E/1.5 | Am/1.5';

  const list = [
    { id: 'ode', title: 'Ode to Joy', by: 'Beethoven', grade: 'Starter', time: [4, 4], key: 0, bpm: 80, still: true,
      tune: `${ode} | E4/1.5 D4/.5 D4/2 | ${ode} | D4/1.5 C4/.5 C4/2`, chords: 'C/4 | G/4 | C/4 | G/4 | C/4 | G/4 | C/4 | G/2 C/2' },
    { id: 'twinkle', title: 'Twinkle, Twinkle', by: 'Traditional', grade: 'Starter', time: [4, 4], key: 0, bpm: 84,
      tune: `${twinkle} | ${mid} | ${mid} | ${twinkle}`, chords: 'C/4 | F/2 C/2 | F/2 C/2 | G/2 C/2 | C/2 F/2 | C/2 G/2 | C/2 F/2 | C/2 G/2 | C/4 | F/2 C/2 | F/2 C/2 | G/2 C/2' },
    { id: 'jingle', title: 'Jingle Bells', by: 'Pierpont', grade: 'Starter', time: [4, 4], key: 0, bpm: 100, still: true,
      tune: `${jingle} | E4 D4 D4 E4 | D4/2 G4/2 | ${jingle} | G4 G4 F4 D4 | C4/4`, chords: 'C/4 | C/4 | C/4 | C/4 | F/4 | C/4 | G/4 | G/4 | C/4 | C/4 | C/4 | C/4 | F/4 | C/4 | G/4 | C/4' },
    { id: 'saints', title: 'When the Saints', by: 'Traditional', grade: 'Starter', time: [4, 4], key: 0, bpm: 104, still: true,
      tune: 'R C4 E4 F4 | G4/4~ | G4 C4 E4 F4 | G4/4~ | G4 C4 E4 F4 | G4/2 E4/2 | C4/2 E4/2 | D4/4~ | D4 E4 E4 D4 | C4/3 C4 | E4/2 G4 G4 | F4/4~ | F4/2 E4 F4 | G4/2 E4/2 | C4/2 D4/2 | C4/4',
      chords: 'R/4 | C/4 | C/4 | C/4 | C/4 | C/4 | C/4 | G/4 | G/4 | C/4 | C/4 | F/4 | F/4 | C/4 | C/2 G/2 | C/4' },
    { id: 'grace', title: 'Amazing Grace', by: 'Traditional', grade: 'Easy', time: [3, 4], key: 1, bpm: 76,
      tune: 'R/2 D4 | G4/2 B4/.5 G4/.5 | B4/2 A4 | G4/2 E4 | D4/2 D4 | G4/2 B4/.5 G4/.5 | B4/2 A4 | D5/3~ | D5/2 B4 | D5/2 B4/.5 G4/.5 | B4/2 A4 | G4/2 E4 | D4/2 D4 | G4/2 B4/.5 G4/.5 | B4/2 A4 | G4/3~ | G4/3',
      chords: 'R/3 | G/3 | G/3 | C/3 | G/3 | G/3 | G/3 | D/3 | D/3 | G/3 | G/3 | C/3 | G/3 | G/3 | D/3 | G/3 | G/3' },
    { id: 'silent', title: 'Silent Night', by: 'Gruber', grade: 'Easy', time: [3, 4], key: 0, bpm: 84,
      tune: `${night} | ${night} | D5/2 D5 | B4/3 | C5/2 C5 | G4/3 | A4/2 A4 | C5/1.5 B4/.5 A4 | ${night} | A4/2 A4 | C5/1.5 B4/.5 A4 | ${night} | D5/2 D5 | F5/1.5 D5/.5 B4 | C5/3 | E5/3 | C5 G4 E4 | G4/1.5 F4/.5 D4 | C4/3~ | C4/3`,
      chords: 'C/3 | C/3 | C/3 | C/3 | G/3 | G/3 | C/3 | C/3 | F/3 | F/3 | C/3 | C/3 | F/3 | F/3 | C/3 | C/3 | G/3 | G/3 | C/3 | C/3 | C/3 | G/3 | C/3 | C/3' },
    { id: 'deck', title: 'Deck the Halls', by: 'Traditional', grade: 'Medium', time: [4, 4], key: -1, bpm: 96,
      tune: `${hall} | ${hall} | G4/1.5 A4/.5 Bb4 G4 | A4/1.5 Bb4/.5 C5 G4 | A4/.5 B4/.5 C5 D5/.5 E5/.5 F5 | E5 D5 C5/2 | ${deck} | D5/.5 D5/.5 D5/.5 D5/.5 C5/1.5 Bb4/.5 | A4 G4 F4/2`,
      chords: 'F/4 | F/4 | C/2 F/2 | F C F/2 | F/4 | F/4 | C/2 F/2 | F C F/2 | C/4 | F/4 | F/2 Dm/2 | C G C/2 | F/4 | F/4 | Bb/2 F/2 | F C F/2' },
    { id: 'joy', title: 'Joy to the World', by: 'Mason', grade: 'Medium', time: [2, 4], key: 2, bpm: 72,
      tune: 'D5 C#5/.75 B4/.25 | A4/1.5 G4/.5 | F#4 E4 | D4/1.5 A4/.5 | B4/1.5 B4/.5 | C#5/1.5 C#5/.5 | D5/1.5 D5/.5 | D5/.5 C#5/.5 B4/.5 A4/.5 | A4/.75 G4/.25 F#4/.5 D5/.5 | D5/.5 C#5/.5 B4/.5 A4/.5 | A4/.75 G4/.25 F#4/.5 F#4/.5 | F#4/.5 F#4/.5 F#4/.5 F#4/.25 G4/.25 | A4/1.5 G4/.25 F#4/.25 | E4/.5 E4/.5 E4/.5 E4/.25 F#4/.25 | G4/1.5 F#4/.25 E4/.25 | D4/.5 D5 B4/.5 | A4/.75 G4/.25 F#4/.5 G4/.5 | F#4 E4 | D4/2',
      chords: 'D/2 | D/2 | D A | D/2 | G/2 | A/2 | D/2 | D/2 | D/2 | D/2 | D/2 | D/2 | D/2 | A/2 | A/2 | D/2 | D/2 | D A | D/2' },
    { id: 'child', title: 'What Child Is This', by: 'Greensleeves', grade: 'Medium', time: [6, 8], key: 0, bpm: 72,
      tune: `R/2.5 A4/.5 | ${child} | C5 A4/.5 A4/.75 G#4/.25 A4/.5 | B4 G#4/.5 E4 A4/.5 | ${child} | ${close} | A4/3 | ${green} | C5 A4/.5 A4/.75 G#4/.25 A4/.5 | B4 G#4/.5 E4/1.5 | ${green} | ${close} | A4/3`,
      chords: 'R/3 | Am/3 | G/3 | Am/3 | E/3 | Am/3 | G/3 | Am/1.5 E/1.5 | Am/3 | C/3 | G/3 | Am/3 | E/3 | C/3 | G/3 | Am/1.5 E/1.5 | Am/3' },
    { id: 'minuet', title: 'Minuet in G', by: 'Petzold', grade: 'Harder', time: [3, 4], key: 1, bpm: 100,
      tune: `${min} | F#4 G4/.5 A4/.5 B4/.5 G4/.5 | A4/3 | ${min} | A4 B4/.5 A4/.5 G4/.5 F#4/.5 | G4/3`,
      chords: 'G/3 | G/3 | C/3 | G/3 | Am/3 | G/3 | D/3 | D/3 | G/3 | G/3 | C/3 | G/3 | Am/3 | G/3 | D/3 | G/3',
      written: '[G3 B3 D4]/2 A3 | B3/3 | C4/3 | B3/3 | A3/3 | G3/3 | D4 B3 G3 | D4 D3/.5 C4/.5 B3/.5 A3/.5 | B3/2 A3 | G3 B3 G3 | C4/3 | B3 C4/.5 B3/.5 A3/.5 G3/.5 | A3/2 F#3 | G3/2 B3 | C4 D4 D3 | G3/2 G2' },
    { id: 'elise', title: 'Für Elise', by: 'Beethoven, opening', grade: 'Harder', time: [3, 8], key: 0, bpm: 60,
      tune: `R ${s('E5 D#5')} | ${el1} | A4 ${s('E5 D#5')} | ${el1} | A4/1.5`,
      chords: `R/1.5 | ${el3} | ${el3}`, written: `R/1.5 | ${el2} | ${el2}` },
  ];
  // Level 1: the tune. 2: plus one left-hand note at a time. 3: plus chords, or the left hand as written.
  function arrange(song, level) {
    const bar = song.time[0] * 4 / song.time[1], { notes: right, end } = part(song.tune, bar, 'right', song.still ? RIGHT : {});
    const left = level < 2 ? [] : level > 2 && song.written ? part(song.written, bar, 'left').notes : harmony(song.chords, bar, level > 2, song.key ? {} : song.still ? LEFT : {});
    const notes = [...right, ...left].sort((a, b) => a.beat - b.beat || a.midi - b.midi), steps = [];
    for (const n of notes) { const s = steps[steps.length - 1]; if (s && s.beat === n.beat) s.notes.push(n); else steps.push({ beat: n.beat, notes: [n] }); }
    const short = Math.min(...notes.map(n => n.beats));
    return { notes, steps, end, bar, key: song.key, time: song.time, ahead: Math.min(9, bar < 2 ? 4 : short < .5 ? 6 : 9) };
  }
  return { list, arrange, name };
})();
if (typeof module !== 'undefined') module.exports = Songs;
