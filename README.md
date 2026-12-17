# Reconcile: Tower Defense

[![CI](https://github.com/befields/reconcile/actions/workflows/ci.yml/badge.svg)](https://github.com/befields/reconcile/actions/workflows/ci.yml) [![CodeQL](https://github.com/befields/reconcile/actions/workflows/codeql.yml/badge.svg)](https://github.com/befields/reconcile/actions/workflows/codeql.yml) [![Security](https://github.com/befields/reconcile/actions/workflows/security.yml/badge.svg)](https://github.com/befields/reconcile/actions/workflows/security.yml) [![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/befields/reconcile/badge)](https://scorecard.dev/viewer/?uri=github.com/befields/reconcile)

A 3D tower defense game about desired state, the big idea behind Kubernetes and OpenShift, for people who have never used either. Visitors walk a winding road to your shop, and towers (copies of your app) serve them before they get there. At first you build towers yourself. Then a flying robot (a controller) takes over: you write down what you want in a plan, press Apply, and the robot builds and rebuilds towers to match. Ten chapters, each on its own map, add one idea at a time in plain words. The real Kubernetes words appear as you earn them.

![The title screen: the arched Reconcile logo and Tower Defense ribbon, with Play, Chapters and Field Guide, in front of the Ember Peak island](docs/screenshots/title.webp)

The title screen shows Ember Peak playing itself behind the logo. Press Enter (or tap Play, or press Start on a gamepad) to start your next unfinished chapter. Chapters lists all ten, and Field Guide opens every idea you have learned so far.

One offline HTML file with original toy-style 3D art (three.js, bundled in) and music and sound made in the browser. No network calls, no tracking. Each chapter takes about 5 minutes.

- `reconcile.html`: the Red Hat edition (shows the official Red Hat logo, unaltered)
- `reconcile-open.html`: the open edition (no Red Hat logo or branding)

## What you'll learn

You don't fix things by hand: you write down the desired state, and controllers keep making the real state match it. Along the way:

1. **Green Meadow:** an app runs as copies (pods); a plan (Deployment) and a robot (controller) keep them running.
2. **Red Canyon:** copies run on machines (nodes); copies with no room wait (Pending); a machine that goes down loses its copies until they are replaced.
3. **Snowfield:** a new version rolls out a few copies at a time (rolling update); scaling is not an update.
4. **Misty Swamp:** a version that can't be downloaded (ImagePullBackOff) stalls the rollout safely; you roll back.
5. **Ember Peak:** too little memory gets a copy killed (OOMKilled) and restarted with growing waits (CrashLoopBackOff); you fix the limit in the plan.
6. **Autumn Wood:** a running copy isn't always ready; a readiness check keeps visitors away until it is.
7. **Sunny Harbor:** one-off work (Job) and work on a schedule (CronJob).
8. **Crystal Caves:** one helper on every machine, even new ones (DaemonSet).
9. **Sky Isles:** towers that keep their name and their stored gold when replaced (StatefulSet and persistent storage).
10. **Royal Keep:** an autoscaler changes how many copies you want to match demand (HorizontalPodAutoscaler).

No tech knowledge needed.

## How to play

![A wave in Red Canyon: visitors walk the road past app towers and weapons, with the plan panel set to 8 towers](docs/screenshots/wave.webp)

- Press **Play** on the title screen to start your next unfinished chapter, or open **Chapters** to pick one. Read the card for each wave: it explains one new idea and what to do.
- **Field Guide:** every new idea gets a card before any question asks about it, and each new kind of visitor gets a card the first time it walks in (visitors are requests, raiders are failures, and so on). Press 📖 or G to reread them.
- Tap the ground anywhere next to the road (not on it) to build a tower. Each machine has room for 4 towers; **Buy a machine** for more room. Once the plan arrives, change it and press **Apply**: the robot builds the towers, picking good spots itself, or the spots you tap to mark. Tapping a tower by hand then only shows why that doesn't work.
- **Your app:** the **App tower** (a pod) from the start; the **Catapult** (Job) and **Bell tower** (CronJob) unlock by gold earned; the **Beacon** (DaemonSet) and **Vault** (StatefulSet) come from the plan in Chapters 8 and 9.
- **Weapons:** ten more towers unlock as your total gold earned grows: Bolt, Goo (slows), Cannon (splash), Fire (burns), Frost (slows everyone near), Mortar (long range), Lightning (chains), Laser, Sniper and the Bomber drone that flies and drops bombs. Weapons need no machine room, upgrade to level 3 and can be sold. They wear visitors down, but only your app's towers serve them, so the Kubernetes lesson still decides each wave.
- Raiders are the only thing that breaks towers. A raider stops near one of your app towers and lights a 2-second fuse: shoot it down in time (your towers aim at it first, and weapons help) and nothing breaks. Every wave ends with a slow, tough mini-boss, and each chapter ends with a boss wave. Stronger visitors pay more gold.
- Press **Start wave**. Visitors who reach the shop unhappy cost a heart. Lose all ten and the wave starts again, after a card that explains why.
- Every chapter starts with at least 200 gold. Only runners are fast; everyone else walks slowly.
- During a wave, a ❓ **quick question** pops up now and then (90 questions in all; one you answered right isn't asked again in that chapter): answer it for gold (and a power-up every second right answer). A wrong answer shows why and comes back soon.
- The **big question** between waves gives a **star**, a big gold reward and a **power-up**. Spend stars on **upgrades** that last all game.
- After the boss wave, pass the chapter's **knowledge check** (every question right; misses come back) to open the next chapter.
- **Easy** runs the whole game slower with the same rules. **Booth mode** (`reconcile.html?booth`) opens every chapter and saves nothing.

Every idea is explained on a card like this before any question asks about it:

![The first Field Guide card in Chapter 1: an app tower is a pod](docs/screenshots/guide.webp)

## Controls

| Action | Mouse / touch | Keyboard | Gamepad |
| --- | --- | --- | --- |
| Title screen: Play / Chapters / Field Guide | Tap the button | Enter (Play), arrows to move, C, G | A or Start (Play), d-pad to move |
| Build or tap on the map | Tap it | Arrows, then Enter | D-pad or stick, then A |
| Zoom / move the view | Wheel or pinch; right-drag or two fingers; ＋/－ | | |
| Start the wave | Start wave | Space | Start |
| Towers I want −/+ | − / + | − / + | LB / RB |
| Apply the plan | Apply | A | X |
| Choose what to build | Build panel | 1–9, 0 | |
| Question (quick question in a wave) / upgrades | Buttons, ❓ bubble | Q / U | Y (question) |
| Power-ups | Ticker buttons | Z, X, C | |
| Speed / pause | ×1 / II | F / P | |
| Sound and music (a different track each chapter) | 🔊 | S | |
| Field Guide | 📖 | G | |
| Day or night / motion | Night / Motion | L / M | |
| Chapters (and back to the game) | ☰ | Esc | |

The game respects `prefers-reduced-motion`; M turns motion off too.

## Building and testing

```bash
npm ci
npm run build        # writes both HTML files
npm test             # rules tests in Node: good player wins, skipping a lesson loses, questions come back
npm run test:browser # headless Chrome: controls, why cards, knowledge check, screenshots in shots/
```

CI runs the build check, the rules tests and every browser test on each pull request, along with CodeQL, a dependency review, a gitleaks secret scan and a check that no tool attribution slips into commits. See [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md).

Every fact the game states is listed with its official source in [docs/facts.md](docs/facts.md), along with what the game simplifies. The design and research notes are in [docs/design.md](docs/design.md).

three.js is MIT licensed; its notice is kept in the built files.
