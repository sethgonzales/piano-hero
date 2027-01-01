# Piano Hero

Learn songs on a real piano. Notes fly down a neon runway toward the keys, the same notes light up on real sheet music, and the app listens through the microphone. If you haven't played the right note yet, the song waits for you.

It runs in a web browser on a computer or an iPad.

> **Built on [notepadd](https://github.com/frankamp/notepadd) by Josh Frankamp.** The listening model that makes this possible, a small neural network that hears which piano keys were struck, comes from Josh's project. If you want to see how it works or train it on your own piano, start there.

![Playing Ode to Joy: notes fly down a neon runway to the keyboard, with the same notes lit on the sheet music above](screenshots/playing.png)

| Pick a song | Sheet only | Results |
| --- | --- | --- |
| ![Song menu with levels, speeds and help settings](screenshots/menu.png) | ![Minuet in G with sheet music and no tiles](screenshots/reading.png) | ![Three stars, score and longest streak](screenshots/results.png) |

## What it does

- **Listens to your piano.** No cables and nothing to tap. It hears single notes and chords, usually within a tenth of a second.
- **Waits for you.** The song stops at each note until you play it. Taking your time never costs you anything.
- **Teaches you to read music.** The next note lights up on the staff, on its tile and on the keyboard together. A wrong note shows in red on the staff, so you can see how far off it was.
- **Feels like a game.** Hits flash, streaks multiply your score, and each song ends with up to three stars. Best scores are saved on your device.

## Run it

**Play it online:** https://sethgonzales.github.io/piano-hero/

To run it on your own computer instead:

You need [Node.js](https://nodejs.org) and a recent browser. There is nothing to install or build.

```sh
node serve.js
```

Open http://localhost:8300, pick a song, press **Play** and allow the microphone. If the port is taken, run `PORT=8301 node serve.js`.

**On an iPad:** it needs iPadOS 16.4 or newer, and Safari only allows the microphone on an `https` address, so use the hosted version. It has not been tested on an iPad yet.

## How to play

Put the computer or iPad near the piano, and keep other sounds in the room low.

| Setting | Choices |
| --- | --- |
| **Level** | **1:** the tune, right hand only. **2:** adds one left-hand note at a time. **3:** adds left-hand chords, or the left hand as the composer wrote it |
| **Speed** | Half, slower (three quarters) or full |
| **Help** | **Full help:** note names everywhere. **No note names:** you read them yourself. **Sheet only:** no tiles, and the key lights up only if you are stuck for about four seconds |

Cyan is the right hand and pink is the left. Simple songs that stay in one hand position also show finger numbers, on the tune and on level 2's left hand.

A streak ends on a wrong note or a skip, never on a pause. Streaks of 5, 10 and 20 multiply your score by 2, 3 and 4.

No piano nearby? Tap the keys on screen. They sound like a real piano, and you can press several at once.

If a note you played isn't heard, play it again or press **Skip note**. The **Listening check** on the menu plays through 36 notes and chords and shows how well the app hears your piano.

## Songs

| Song | Grade | Practises |
| --- | --- | --- |
| Ode to Joy, Beethoven | Starter | One hand position |
| Twinkle, Twinkle, traditional | Starter | A small stretch |
| Jingle Bells, Pierpont | Starter | Repeated notes |
| When the Saints, traditional | Starter | Ties and coming in after a rest |
| Amazing Grace, traditional | Easy | 3/4 time, one sharp |
| Silent Night, Gruber | Easy | 3/4 time, bigger jumps |
| Deck the Halls, traditional | Medium | One flat, eighth notes |
| Joy to the World, Mason | Medium | Two sharps, dotted rhythms |
| What Child Is This (Greensleeves) | Medium | 6/8 time, extra sharps |
| Minuet in G, Petzold | Harder | Both hands moving. Level 3 is as written |
| Für Elise, Beethoven (opening) | Harder | Sixteenth notes, 3/8 time. Level 3 is as written |

All of these tunes are in the public domain, and the simplified arrangements were made for this project. Songs still under copyright, such as the Beatles, are not included.

### Add a song

Songs are short text entries in `app/songs.js`:

```js
{ id: 'ode', title: 'Ode to Joy', by: 'Beethoven', grade: 'Starter', time: [4, 4], key: 0, bpm: 80,
  tune: 'E4 E4 F4 G4 | G4 F4 E4 D4 | ...', chords: 'C/4 | G/4 | ...' }
```

`E4` is a quarter note, `E4/2` a half note, `E4/.5` an eighth, `R` a rest, `[C4 E4 G4]` a chord and `~` a tie. `key` counts sharps, or flats if negative. Levels 2 and 3 are made from `chords`. The app refuses a song if any bar has the wrong number of beats.

## How it works

1. The microphone's sound goes to the listening model 16 milliseconds at a time.
2. The model gives the chance that each of the 88 keys was just struck: a quick guess first, then a surer answer about 30 ms later. A confident guess at the right note is enough.
3. The app already knows which notes come next, so it only has to ask "were *these* played?". That is much easier than naming every note from scratch.
4. When they were, the song moves on.

Everything happens in the browser. No sound is saved or sent anywhere, unless you save a Listening check recording yourself.

| File | Job |
| --- | --- |
| `app/listen.js`, `mic-worklet.js`, `model-worker.js`, `tables.js` | Microphone in, model answers out |
| `app/matcher.js` | Decides whether the right notes were played |
| `app/songs.js` | The songs and their levels |
| `app/sheet.js` | Draws the sheet music |
| `app/draw.js` | The runway, keyboard and light effects |
| `app/piano.js`, `app/models/iowa.*` | The sound of the keys on screen |
| `app/app.js` | The game, menus and listening check |
| `serve.js` | A small local web server |
| `experiments/` | Tests. The listening ones also need piano samples, from notepadd's `prototypes` folder |

## Known limits

- Measured only with recorded piano samples so far. A real piano in a real room may be harder to hear.
- It sometimes accepts a note played in the wrong octave.
- In chords of three or more notes, it can miss one, or let a wrong one through (about 1 in 20 in tests).
- The sheet music doesn't handle triplets, repeats, or two different rhythms in one hand.
- There are no sound effects, because the microphone would hear them. Keys tapped on screen do sound, and the app stops listening to your piano until they fade.

## Planned

- Running on an iPad
- Opening your own sheet music files (MusicXML)
- Practising one hand at a time, and looping a few bars
- More songs

## Credits

- **[notepadd](https://github.com/frankamp/notepadd) by Josh Frankamp:** the listening model (`app/models/notes.onnx`), the code that prepares sound for it (`app/tables.js`), and the ideas behind waiting for the right note and showing wrong ones on the staff.
- **[Salamander Grand Piano](https://github.com/sfzinstruments/SalamanderGrandPiano) by Alexander Holm**, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/): the piano recordings the model was trained on. They are not included here.
- **[University of Iowa Musical Instrument Samples](https://theremin.music.uiowa.edu/MIS.html):** the piano you hear when you tap the keys on screen (`app/models/iowa.pcm`), shortened and resampled.
- **[ONNX Runtime Web](https://github.com/microsoft/onnxruntime) by Microsoft**, MIT: runs the model. License in `app/vendor/`.
- **[Bravura](https://github.com/steinbergmedia/bravura) by Steinberg** and **[Oxanium](https://github.com/sevmeyer/oxanium) by Severin Meyer**, SIL Open Font License: the music and text fonts. Licenses in `app/fonts/`.

## License

The code written for Piano Hero is under the [MIT License](LICENSE). It does not cover the parts from other projects listed in Credits: `app/models/notes.onnx` and `app/tables.js` belong to notepadd, and the fonts and ONNX Runtime keep their own licenses.
