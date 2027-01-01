# Piano Hero

A browser app that teaches songs on a real piano. `README.md` explains it, and `PLAN.md` holds decisions and next steps.

- Keep `README.md` true: update it in the same change whenever features, songs, settings, files or limits change.
- The README credits notepadd by Josh Frankamp, with a link. Keep that credit and the third-party license files.
- Seth edits the README by hand. Read it before changing it, edit only the lines that need it, and never undo or reword those changes.
- README screenshots are in `screenshots/`. Retake them when the look of the app changes.
- Plain HTML, CSS and JavaScript in `app/`. No build step, no CDN. It must stay fast on an older iPad.
- No sounds from the app while it is listening. The one exception is a key tapped on screen (`app/piano.js`): the game ignores the microphone while it rings.
- Never put songs still under copyright in the repo.
- One code path for computers and iPads: no device checks. Test in Safari as well as Chrome.
- After changing `mic-worklet.js` run `node experiments/rate-test.cjs`. After changing songs or notation run `node experiments/sheet-test.cjs`. After changing `matcher.js` run `play-song.cjs` and `wrong-notes.cjs` in `experiments/`.
