# Piano Hero: plan

Written 31 December 2026.

## Decisions

- **Web app, not an iOS app.** One app for the computer and the iPad. No Apple signing, and the model already runs in a browser.
- **Public repo, hosted on GitHub Pages.** `.github/workflows/pages.yml` publishes `app/` on every push to `main`. Our own code is MIT; the model and `tables.js` belong to notepadd. Because it is public, only public domain songs go in it.
- **Acoustic piano, microphone only.** MIDI is dropped.
- **iPad:** an older one, model unknown. The listening model needs iPadOS 16.4 or newer, and Safari needs an https address to allow the microphone.

**Built so far:** eleven public domain songs at three levels, falling tiles, synced sheet music, streaks and scores, and a listening check. Tested only with sampled pianos, not measured on a real one. See `README.md` for what it does.

**Look and feel:** neon arcade. Tiles fly in along a runway, hits flash, and streaks raise a score multiplier (x2 at 5, x3 at 10, x4 at 20). Waiting never breaks a streak; a wrong note or a skip does. No sound effects, because the microphone would hear them. Glows are pre-made pictures so older iPads can keep up.

**Sheet music:** drawn by our own `app/sheet.js` with the Bravura music font, so notes can light up. It covers chords, key signatures, any simple or compound time, ties, dots, rests and sixteenths. Still missing: triplets, two rhythms at once in one hand, repeats and dynamics.

**Chords:** level 3 needed gentler listening rules for steps of three or more notes (`app/matcher.js`). On the unfamiliar test piano, chords that had to be played again fell from 105 to 21 in 492 steps. 9 of 178 wrong keys in big chords were still accepted, and none of 516 mistakes in one and two-note steps.

**Tried and dropped:** refusing a note when its octave sounds louder. It rejected more correct chords and barely reduced octave mistakes.

## What we are building

An app on an iPad or laptop that sits on a real piano. Notes fall toward a keyboard drawn on screen, with the same music on a staff above. You play the real piano, and the iPad listens. If you haven't played the right note when it lands, the music stops and waits for you. Songs come in several levels.

## The listening model

A small pre-trained network from [notepadd](https://github.com/frankamp/notepadd) (`app/models/notes.onnx`, 0.45 MB) that hears several piano notes at once, live and offline. It can be fine-tuned on recordings of our own piano, which is stage 4.

## Can it hear well enough? A first test

Naming every note played, with no hints, is hard. Our app asks an easier question: "were *these* notes played?", because it knows the song.

I tested that on the Iowa piano, which the model was not trained on. For each size there were 150 correct plays and 150 with one mistake (wrong key, wrong octave or a missing note).

| Notes together | Correct play accepted, knowing the song | Every note right, no hints | Mistake wrongly accepted |
| --- | --- | --- | --- |
| 1 | 100% | 87% | 3% |
| 2 | 97% | 74% | 3% |
| 3 | 93% | 67% | 4% |
| 4 | 78% | 48% | 2% |

What this tells us:

- **Knowing the song helps a lot.** Beginner levels, with one or two notes at a time, look realistic now.
- **Big chords need help.** The app keeps notes already heard while waiting, so a learner only adds the missing one.
- **Octaves are the main weak spot.** Of 17 wrongly accepted plays, 13 were octave mistakes (13 of 167 octave mistakes tried).

**Limits:** these were clean piano samples played by a program, with slight mistuning and faint noise. There was no room echo, pedal, iPad microphone or human playing. Expect real results to be worse until measured.

"Knowing the song" uses a threshold of 0.2 on the model's sure answer, and "no hints" uses 0.5. The scripts are in `experiments/`.

## How the app works

```
 microphone -> note model ---\
                              >--> matcher ("is this step done?") --> song clock --> falling notes
                                        ^                                       \-> sheet music
                                        |
                              song file (steps, hands, levels)
```

### The waiting rules

A song is a list of **steps**: the notes that start at the same moment.

1. The song clock runs until the next step reaches the line, then stops until that step is complete.
2. A step is complete when every note in it has been struck. Notes of a chord may arrive one after another.
3. A repeated note needs a **new strike**. A note still ringing doesn't count.
4. A note played early counts, and the song hurries to catch up.
5. Extra sounds never block progress, because the model sometimes hears notes that aren't there. We show a gentle "you played E" only when it is sure.
6. If the learner is stuck, show the key and finger, then offer **Skip**. A listening mistake must never trap someone.

### The screen

- **Top:** sheet music, with the current notes highlighted.
- **Middle:** falling notes. Length shows how long to hold, color shows the hand.
- **Bottom:** a keyboard. The next key lights up *before* it is due, with its finger number.

The sheet and falling notes always show the same moment, which is what connects "this dot" with "this key".

**Learning to read:** let help fade as someone improves.

| Stage | Falling notes | Note names | Staff |
| --- | --- | --- | --- |
| Follow | full | on | small |
| Connect | full | on the staff only | large |
| Read | appear only when stuck | off | large |

Also useful early on: one hand at a time, slower speed, and looping a few bars.

### Levels

| Level | What you play |
| --- | --- |
| 1 | Melody, one note at a time, right hand, little movement |
| 2 | Melody plus single low notes in the left hand |
| 3 | Both hands, simple chords |
| 4 | Full arrangement, or the original for classical pieces |

Each level is its own arrangement. Software can draft one, but a pianist should play and correct it. Levels 1 and 2 also suit what the model hears best.

## Technical choices

| Part | Choice |
| --- | --- |
| App | Plain HTML and JavaScript in `app/`, no build step |
| Listening | The note model in ONNX Runtime Web, in a worker, 16 ms at a time. About 2.5 ms per step in Chrome on this Mac |
| Waiting rules | `app/matcher.js` |
| Songs | Short text format in `app/songs.js`. Add a MusicXML converter when songs get longer |
| Sheet music | `app/sheet.js`, our own drawing with the Bravura font |

**Watch out:** if the app ever plays sound through the iPad speaker, the microphone hears it too.

## Songs and permission

This is general information, not legal advice.

| Music | Can we ship it? |
| --- | --- |
| Classical (Bach, Mozart, Beethoven, Chopin) | Yes, the music is public domain. A modern *edition or arrangement* may not be, so use CC0 files or make our own |
| Older Christmas (Jingle Bells, Silent Night, Deck the Halls, Joy to the World) | Yes, with our own arrangements. Check any English translation |
| Modern Christmas (Rudolph, All I Want for Christmas) | Needs a license |
| Beatles | Needs a license from the publishers, mainly Sony Music Publishing for Lennon and McCartney |
| Contemporary | Needs a license, song by song |

- In the US, music published in 1931 or earlier is public domain from 1 January 2027. Other countries differ.
- Our own simplified Beatles arrangement still needs permission: the song itself is protected.
- **Recommended:** ship public domain songs, and add **Import a MusicXML file** so people can use scores they already have the right to use. Pursue licenses once the app works.
- Sources to try: [OpenScore](https://creativecommons.org/2017/06/30/openscores-plans-liberate-sheet-music/) (CC0, MusicXML, but much of it is songs with voice) and [Mutopia](https://www.ibiblio.org/mutopia/legal.html) (lots of piano, but LilyPond, PDF and MIDI, and the license varies by piece). Record the source and license of every song.

**First songs:** Ode to Joy, Twinkle Twinkle, Jingle Bells, Silent Night, Minuet in G (Petzold), Für Elise (opening).

## Build order

Each stage ends with something to try. Don't start the next until it passes.

### 1. Prove the listening on a real iPad
Built: the Listening check page. Still to do: run it on the real piano, first on the computer, then on the iPad.
- **Passes when:** on your piano, correct single notes are accepted at least 98% of the time and pairs at least 95%, wrong keys are accepted under 5%, and the response feels immediate.
- **If it fails:** do stage 4 next.

### 2. One song, start to finish
Built, with Jingle Bells and Twinkle too.
- **Passes when:** someone who doesn't play piano finishes it without help and without getting stuck.

### 3. Sheet music and both hands
Synced staff, two hands, one-hand practice, speed, looping, levels 1 to 3, and the first six songs through the converter.
- **Passes when:** adding a song means adding a file, with no code changes.

### 4. Teach it your piano
A guided setup on the iPad. Start with the Cs, then every key. Export the recordings to the Mac, fine-tune there, and load the new model into the app.
- **Passes when:** the stage 1 numbers improve on your piano, using recordings the model never trained on.
- **Later:** training on a mix of pianos could make a better model for everyone, so setup becomes optional. Ask permission before collecting anyone's recordings.

### 5. Make it a teacher
Help that fades, progress per song, trouble spots to repeat, MusicXML import, more songs.

## Next step

1. Run the Listening check on the real piano, then put the app on an https address for the iPad.
2. Import a MusicXML file from the device, for songs we may not include in the repo (Beatles, contemporary). Needs triplets and several rhythms in one hand.
3. Practice tools: one hand at a time, and looping a few bars.
4. Add screenshots to the README when the look is finished.
