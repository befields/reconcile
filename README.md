# Reconcile

A game about desired state, the big idea behind Kubernetes and OpenShift, for people who have never used either. First you keep a little online shop running by hand, starting copies as they stop and machines fail. It gets hectic. Then a robot (a controller) takes over: you only write down what you want in a plan and press Apply, and the robot keeps making it true. Each level shows one new idea in plain English, lets you try it, then challenges you. The real Kubernetes words appear as you earn them.

One offline HTML file. No network calls, no tracking, no libraries. A round takes about five minutes, or about two in the short (booth) round.

- `reconcile.html`: the Red Hat edition (shows the official Red Hat logo, unaltered)
- `reconcile-open.html`: the open edition (no Red Hat logo or branding)

## What you'll learn

You don't fix things by hand: you write down the desired state, and a controller keeps making the current state match it. You also learn what pods, nodes, replicas and Deployments are, which part of the plan fixes which kind of trouble, and how a bad update gets rolled back. No Kubernetes knowledge needed.

Each level's objectives:

1. **By hand**: Keep an app running by hand, and see how hard that gets. Notice what you keep doing over and over.
2. **Meet the robot**: Write a plan and let a robot keep it true. See the difference between what you want and what’s running.
3. **Machine down**: See what happens to copies on a machine that stops answering. Plan spare copies so losing a machine isn’t an outage.
4. **New version**: Watch a rolling update replace copies a few at a time. Undo a bad change by changing the plan back.
5. **Out of memory**: Read “out of memory” (OOMKilled) and “waiting to restart” (CrashLoopBackOff). Fix a crash in the plan, not on the copy.
6. **Ready or not**: See why a running copy isn’t always ready. Keep shoppers away from copies until they can serve them.
7. **Everything at once** (or **Second tries** in the short round): Use everything you learned. Get a second try at anything you missed.

The short round plays levels 1, 2 and 5, then second tries.

## How to play

- The cluster is in the middle: three machines (nodes), each with room for four copies (pods) of the shop. Each copy has a face and says how it is: ready, starting, out of memory, can't download version… Once you've earned a word, its Kubernetes name shows too (`Running`, `OOMKilled`, `ImagePullBackOff`).
- Level 1: tap an empty slot (＋) to start a copy. Keep 3 running.
- From level 2: the plan is on the right. **Copies**, then **Version**, **Memory per copy** and **Wait until ready** as levels unlock them. Change a value, then press **Apply**. The robot (top left) says what the plan asks for and what it's doing.
- Levels with a guide ("Show me") wait for you to try each step before the challenge starts.
- Keep the shop open. Each level ends with 1 to 3 stars and the words you just earned. The end screen shows what you can now do, every miss with the right move and why, one check question, and where to go next.

| | Keyboard | Touch | Gamepad |
|---|---|---|---|
| Pick a setting | ↑ ↓ | tap it | d-pad ↑ ↓ |
| Change it | ← → | − / + | d-pad ← → |
| Apply | Enter | Apply | A |
| Pause | P or Esc | Pause | Start |
| Pick a copy or slot / tap it | [ ] / X (on the cluster) | tap it | LB RB / X |
| Light or dark | L | Light/Dark | |
| Pause motion | M | Motion | |

`prefers-reduced-motion` is respected. `?booth=1` starts on the short round.

## Build and test

```bash
node tools/build.cjs          # src/reconcile.src.html -> reconcile.html and reconcile-open.html
node tools/build.cjs --check  # fail if the built files are out of date
npm install && npm test       # headless Chrome (puppeteer-core only): smoke, learning and ui groups (CHROME_PATH to choose Chrome)
```

## Accuracy

Every fact the game states is listed with its official source in [docs/facts.md](docs/facts.md), along with what the game simplifies. The design is in [docs/design.md](docs/design.md).

## Licence

Apache License 2.0 (see `LICENSE`). The Red Hat logo in `brand/` is Red Hat's trademark and appears only in the Red Hat edition.
