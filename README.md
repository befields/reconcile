<div align="center">

<img src="docs/screenshots/title.webp" alt="Reconcile title screen in the Red Hat edition: the Red Hat logo, the arched Reconcile logo and Tower Defense ribbon, one line on what you'll learn, and the Play, Chapters and Field Guide buttons, in front of the Ember Peak island playing a wave by itself" width="800">

# Reconcile: Tower Defense

**Don't fix towers by hand: change the plan, and the robot builds until reality matches.**

[![Play in your browser](https://img.shields.io/badge/play-in_your_browser-a3441b)](https://befields.github.io/arcade-remix/#play=reconcile)
[![Licence: Apache-2.0](https://img.shields.io/badge/licence-Apache--2.0-blue)](LICENSE)
[![One HTML file](https://img.shields.io/badge/one-HTML_file-555)](reconcile.html)
[![Works offline](https://img.shields.io/badge/works-offline-2e7d32)](#run-build-test)

### [▶ Play now](https://befields.github.io/arcade-remix/#play=reconcile)

</div>

## What it is

A 3D tower defense about desired state, the big idea behind Kubernetes and OpenShift, for people who have never used either. Visitors walk a winding road to your shop, and towers (copies of your app) serve them. Then a flying robot takes over: you write down what you want, press Apply, and it builds and rebuilds towers to match. Ten chapters, ten islands, one new idea at a time, and no tech knowledge needed.

## What you'll learn

- You change the desired state, and controllers keep the real state matching it.
- Pods, replicas, Deployments, machines (nodes) and Pending.
- Rolling updates, ImagePullBackOff and rolling back, OOMKilled and CrashLoopBackOff.
- Readiness checks, Jobs, CronJobs, DaemonSets and StatefulSets.
- Autoscaling with a HorizontalPodAutoscaler.

<details>
<summary>Every chapter, one idea each</summary>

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

</details>

Every fact the game states has its official source in [`docs/facts.md`](docs/facts.md).

## How to play

| Do this | Mouse / touch | Keyboard | Gamepad |
| --- | --- | --- | --- |
| Play, Chapters, Field Guide | Tap the button | Enter, C, G | A or Start, d-pad |
| Build or tap on the map | Tap the ground next to the road | Arrows, then Enter | D-pad or stick, then A |
| Towers I want −/+, then Apply the plan | − / +, Apply | − / +, A | LB / RB, X |
| Start the wave | Start wave | Space | Start |
| Zoom and move the view | Wheel or pinch; right-drag or two fingers | | |
| Light or dark, motion, sound | Night, Motion, 🔊 | L, M, S | |

**The goal:** keep visitors happy until the boss wave is beaten, answer the questions for gold and stars, then pass the chapter's knowledge check to open the next island. Lose all ten hearts and the wave starts again after a card that explains why. **Modes:** *Easy* runs the whole game slower with the same rules, **booth mode** (`reconcile.html?booth`) opens every chapter and saves nothing, and **attract mode** plays a wave by itself after 20 s on the title (`reconcile.html?demo=1` starts and loops it, `&label=0` hides its label). Every rule, tower and control: [`docs/playing.md`](docs/playing.md).

## Screenshots

<table>
  <tr>
    <td align="center" width="33%"><img src="docs/screenshots/gameplay.webp" alt="A wave in Red Canyon: visitors walk the road past app towers and weapons, with the plan panel set to 8 towers and 8 of 8 running"><br><sub>Change the plan, the robot builds</sub></td>
    <td align="center" width="33%"><img src="docs/screenshots/learning.webp" alt="The first Field Guide card in Chapter 1: an app tower is a pod, with the Kubernetes word pod and two plain lines on what a pod is"><br><sub>Every idea gets a card before it's asked</sub></td>
    <td align="center" width="33%"><img src="docs/screenshots/results.webp" alt="The Chapter 1 mastered card: what you can now do, the missed question with the right answer, Go deeper links to the Kubernetes and OpenShift docs, and the button for Chapter 2, Red Canyon"><br><sub>Chapter mastered: what you can now do</sub></td>
  </tr>
</table>

## Editions

The Red Hat edition (`reconcile.html`) shows the official Red Hat logo; the general edition (`reconcile-open.html`) has none.

## Run, build, test

Open `reconcile.html` in a browser to play: no server, no network. To change it, edit `src/` and rebuild:

```bash
npm ci
npm run build          # writes reconcile.html and reconcile-open.html
npm run check          # fails if the built files are out of date
npm test               # rules tests in Node
npm run test:browser   # every browser check in headless Chrome
```

CI, the repo layout and the design notes: [`docs/development.md`](docs/development.md). To help, read [`CONTRIBUTING.md`](CONTRIBUTING.md); to report a security problem, see [`SECURITY.md`](SECURITY.md).

## Part of the Arcade Remix

One of the games in the [Red Hat Arcade Remix](https://befields.github.io/arcade-remix/): small open source games about Red Hat and open source tech that you play in the browser.

## Credits and license

Created by Benny Fields, with the help of AI tools.

Apache License 2.0 (see [`LICENSE`](LICENSE)) for the code and original content: the toy-style 3D art, the chapters and the music and sound, made in the browser. These keep their own terms:

- the official Red Hat logo (a Red Hat trademark), unaltered and in the Red Hat edition only (see [`brand/SOURCES.md`](brand/SOURCES.md));
- [three.js](https://threejs.org/), bundled into the game (MIT licence; its notice is kept in the built files).
