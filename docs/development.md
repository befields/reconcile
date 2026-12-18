# Developing Reconcile: Tower Defense

How the game is built, tested and laid out. The [README](../README.md) has the short version.

## Build and test

```bash
npm ci
npm run build        # writes both HTML files
npm run check        # fails if the built files are out of date
npm test             # rules tests in Node: good player wins, skipping a lesson loses, questions come back
npm run test:browser # headless Chrome: controls, why cards, knowledge check, screenshots in shots/
```

CI runs the build check, the rules tests and every browser test on each pull request, along with CodeQL, a dependency review, a gitleaks secret scan and a check that no tool attribution slips into commits. See [CONTRIBUTING.md](../CONTRIBUTING.md) and [SECURITY.md](../SECURITY.md).

Every fact the game states is listed with its official source in [docs/facts.md](facts.md), along with what the game simplifies. The design and research notes are in [docs/design.md](design.md).

three.js is MIT licensed; its notice is kept in the built files. Booth mode (`reconcile.html?booth`) opens every chapter and saves nothing. Attract mode (`reconcile.html?demo=1`, `&label=0`; see [playing.md](playing.md)) plays a wave by itself; while it runs, `save()` returns at once (`demoActive`), and the browser tests check storage is byte-for-byte the same after a demo. The tests drive its clock with `RC.hold` and `RC.tick`, the same frame code, so a busy machine can't time them out.

## Layout

```
src/sim.js          the rules: waves, towers, the plan and the robot (controller)
src/chapters.js     the ten chapters, their waves, every question and the Field Guide cards
src/scene.js        the 3D world (three.js)
src/main.js         the screen: title, cards, panels, controls, saving
src/sound.js        music and sound, made in the browser
src/index.html      the page
tools/build.cjs     bundles src/ with esbuild into reconcile.html and reconcile-open.html (--check: fails if they are out of date)
brand/              the official Red Hat logo, unaltered (see brand/SOURCES.md)
tests/              sim-test.mjs (rules, in Node), players.mjs (scripted players), browser-test.cjs (headless Chrome)
docs/               facts.md, design.md, playing.md, this file and the README screenshots
```
