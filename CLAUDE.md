# BassPractice

A browser app for bass practice: exercises and grooves, each tied to a tone recipe
for a Zoom bass pedal from BassFXGen (github.com/onnihanski/BassFXGen). Sister app of
BassFXGen, same owner, same look (the "Editor" layout: content on top, inspector below,
transport bar at the bottom).

Plan (approved 2026-12-10): https://claude.ai/artifact/6KH226GCCWeNvN4yiGbMP5

## Working style

- Working language (replies, commit messages, code, comments, UI text) is English.
- One small working step per PR. Say briefly what changed and why.
- Track work in GitHub issues (milestones "Practice MVP", "Practice Phase 2"). Reference the issue
  in the commit ("Closes #N").
- Ask before adding dependencies (npm packages) or build tools.

## Technology

- Plain HTML + CSS + JavaScript ES modules. No framework, no build step, no server, no API keys.
- Local server: `python -m http.server 8000` → http://localhost:8000 (modules don't work from file://).
- Hosting: GitHub Pages from main, at onnihanski.github.io/BassPractice/. BassFXGen is on the same
  origin (onnihanski.github.io), so localStorage is shared: every key here starts with `bpractice.`,
  and BassFXGen's keys are only ever READ, never written.
- Tests: Node's own runner, `npm test` (= `node --test`). One file: `node --test tests/lesson.test.js`.
  (`node --test tests/` doesn't work on Node 22.)
- The owner develops in Firefox (Windows).

## Code from BassFXGen

- `vendor/bassfxgen/` holds files copied UNCHANGED from BassFXGen (effect data, rules, share links,
  learn texts, drums, takes, A/B). Never edit them here: tests/vendor.test.js checks their SHA-256
  against vendor/bassfxgen/SOURCE.json. Change them in BassFXGen, then copy again:
  `node scripts/vendor-bassfxgen.mjs <path to a BassFXGen checkout>` (the list is scripts/vendor-files.json).
- A later shared library (msplus-kit) will replace the pedal-format part of these copies.

## Structure

```
index.html            the whole app; views by location.hash
css/style.css         Editor look (palette and sizes from BassFXGen)
js/main.js            start-up, routing between views
js/route.js           which view a page address shows (pure, tested)
js/lesson.js          exercise format: tab tokens → notes, checks (pure, tested); format described at the top
js/catalog.js         tracks + exercises from data/, filters (pure, tested)
js/tab-layout.js      tab lane layout: rows of bars, notes, holds, marks, playhead, loop boxes; tab as text (pure, tested)
js/tab-view.js        draws the layout as SVG, moves playhead and loop box
js/player-ui.js       exercise view (#l1/<id>): tab lane, inspector (Practice, About; tabs under 960 px) + transport (play, tempo, demo/drums/count-in, keys Space [ ])
js/loop.js            loop bars: click/Shift-click a bar number, menus; tempo meter (pure, tested)
js/trainer.js         speed trainer: tempo steps, which tempo a pass plays, length (pure, tested)
js/store.js           localStorage with the bpractice. prefix, safely; per-exercise settings (key bpractice.exercises)
js/tone.js            tone panel logic: recipe for the player's pedal (MS-60B+ borrows B2 recipes via pedal-data fitValues), chain, BassFXGen link (pure, tested)
js/tone-ui.js         Tone panel; pedal choice in bpractice.settings.pedal, else BassFXGen's bassfxgen.pedal (read only)
js/player.js          Web Audio player: renders each pass just before it is due (tempo can change between passes)
js/schedule.js        pass timeline, playhead position, played time (pure, tested)
js/pass-render.js     one pass as audio: demo bass + BassFXGen drums + count-in (pure, tested)
js/bass-synth.js      demo bass: Karplus-Strong pluck per note, dead notes, ghost/accent/slap voices (pure, tested); a sketch, not a real bass
js/library-ui.js      Library view: search, level, my bass (4/5-string, bpractice.settings.strings)
js/routine.js         Today's routine: ~15 min from the tracks, same all day, unplayed first (pure, tested)
js/today-ui.js        Today view: routine and Continue (bpractice.settings.lastExercise)
js/log.js             practice log: time per day/exercise, best clean BPM + history, goal, opt-in streak, backup merge (pure, tested)
js/practice-store.js  log in localStorage (bpractice.log, bpractice.progress, settings goal/streak); fires "bp-log"
js/progress-ui.js     Today's Practice card and the Progress view (figures, 30 days, exercises, settings, backup file)
js/takes.js           takes: input ch 0 + drums/count-in ch 1 into BassFXGen's worklet, aligned by the latency offset (typed or browser estimate), WAV in memory
js/tone-match.js      #tone/<BassFXGen v2 link>: reads the link, ranks exercises that teach or use its effects (pure, tested)
js/tone-link-ui.js    the #tone view: the recipe's chain and the matching exercises
js/offline.js         registers sw.js, Offline chip
sw.js                 service worker: network first (no-cache), stored copy offline; cache names bpractice-*, never touches BassFXGen's
manifest.webmanifest, icons/  installable app; PNG icons made once from icons/icon.svg
js/takes-ui.js        Takes view: list, download, delete, A/B of two takes at matched loudness (blind option), input and offset settings
vendor/bassfxgen/     copied BassFXGen files (see above)
data/tracks.json      tracks in Library order
data/lessons/<track>.json  that track's exercises, in order
scripts/              vendor-bassfxgen.mjs + vendor-files.json; recipe-link.mjs makes and checks an exercise's recipe link from readable JSON
tests/                node tests; tests/fixtures/lesson-ids.json locks exercise ids (add, never remove)
precache.json         every file the app needs offline (tests/precache.test.js keeps it complete)
```

## Lesson content rules (copyright)

- Exercises are written for this app: techniques, scales, arpeggios, common patterns and
  grooves that teach a style's feel, in our own arrangements. Inspiration from existing
  exercise books and sites is fine; copying their text or exact exercises is not.
- Never: transcribed bass lines, riffs or tab of copyrighted songs (even short), lyrics,
  recordings, or artist/brand names in exercise titles. Song names only as in BassFXGen's
  song-tones.json ("for this tone, open this recipe").
- Every exercise has `source` ("original" or "traditional") and `author`, and a B2 Four recipe in
  `recipes.b2four` (a BassFXGen v2 link without '#'; make it with scripts/recipe-link.mjs).
  The MS-60B+ uses the B2 recipe when it has the effects; add `recipes.ms60bplus` only to override.
- Effect and knob names stay as on the pedal (Zoom's PDFs). Knob meanings come from
  BassFXGen's learn.json (paraphrased, never copied from Zoom).
- The owner decided (2026-12-10) exercises don't need his approval before merge.

## Decisions (2026-12-10)

- Separate repo, MIT for code and lessons, name BassPractice.
- Levels: beginner to early intermediate first.
- Tab only (no standard notation, no notation library).
- 4-string and 5-string bass in the MVP.
- Practice streak is opt-in; minutes and goal days are always shown and never reset.
- Guitar lessons not planned, not ruled out: keep the instrument a field, not an assumption.
- Audio code (drums, takes, A/B) is copied from BassFXGen, not a separate package (yet).
