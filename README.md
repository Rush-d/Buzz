# Buzz

Multiplayer quiz show in the browser. Plain files, no build step: `index.html` loads everything below.

| To change | Edit |
| --- | --- |
| Questions | `questions/adults.js` (ages 35–55, mostly Greece), `questions/classic.js`, `questions/pop.js`. One question per line, with `level` 1 to 3; level 3 also goes to the "hard" pool |
| Survey and phrase rounds | `questions/surveys.js` (real published figures with their source, never invented), `questions/phrases.js` |
| Round order, number of questions, time limits | `js/config.js` |
| What the presenter writes and says | `js/narrator.js`, `js/ui/banter.js`; recordings: `js/voice-lines.js` + `assets/voice/` |
| Buzzers, music, audience | `js/audio.js` plays them, `tools/sounds/build.py` makes `assets/sounds/` |
| Scoring and how a round plays | `js/game/match.js`, `js/game/bonus-rounds.js` |
| Rooms and phones connecting | `js/game/network.js` |
| Studio, lights, cameras | `js/studio/` |
| Presenter and contestants | `js/characters/`; the 3D shapes: `tools/characters/` |
| What loads when, for speed | `js/studio/loader.js` and the lists in `index.html` |
| Screens | markup in `index.html`, looks in `css/` |

## Try it

    python3 -m http.server      # then open http://localhost:8000

## Check it

    node tools/check.mjs        # questions, missing files, syntax: instant
    node tools/smoke.mjs        # plays a whole match, a two-phone room, and the host dropping out: about 20 seconds, needs Playwright
    node tools/bundle.mjs       # the whole game as one file, dist/squizz.html, to send or open directly

    node tools/preview.mjs out.png   # close-ups of the cast in studio light: 5 seconds, needs Playwright

## Character shapes

Shapes are written in Python (`model.py` body and presenter, `heads.py` faces, hair and hats, `wear.py` clothes) and
baked by Blender, which installs as a Python package. `tools/characters/build.sh iris suit` rebuilds only those parts
into `assets/models/` (the wardrobe has one file per item in `parts/`), in seconds, and `build.sh host` rebuilds the presenter. Setup is at the top of that script.
Afterwards look at `tools/preview.mjs`. The pictures in `assets/portraits/` are renders of the same models, so renew
them when a face changes.

## Good to know

- **The 3D loads after the game.** Phones that only join a room never fetch it. Files outside `STAGE_FILES` in `index.html` must
  not use `THREE` or anything those files define while loading, and the game must play on without them. The smoke test checks that.
- **New question pool:** add `questions/<pool>.js`, list it in `index.html`, and add an option to the `pool8` menu there.
- **New file:** list it in `index.html`, 3D files in `STAGE_FILES`. Files share one global scope, and load order matters only for code that runs while loading.
- **Changed a file with a `?v=` stamp** (models, libraries, `css/base.css`): run `node tools/check.mjs --fix`.
- **Tailwind classes** are precompiled in `css/base.css`. A class that is not in there has no effect, so add its rule or write normal CSS.
- **Formatting:** `npx prettier@3 --write js css tools`. Questions stay one per line.
