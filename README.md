# Reconcile

A 3D tower defense game about desired state, the big idea behind Kubernetes and OpenShift, for people who have never used either. Visitors walk a winding road to your shop, and towers (copies of your app) serve them before they get there. At first you build towers yourself. Then a flying robot (a controller) takes over: you write down what you want in a plan, press Apply, and the robot builds and rebuilds towers to match. Ten chapters, each on its own map, add one idea at a time in plain words. The real Kubernetes words appear as you earn them.

One offline HTML file with original toy-style 3D art (three.js, bundled in). No network calls, no tracking. Each chapter takes about 5 minutes.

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

- Pick a chapter. Read the card for each wave: it explains one new idea and what to do.
- Tap a glowing stone circle to build a tower, or a dashed square to buy a machine. Once the plan arrives, change it and press **Apply**: the robot does the building. Tapping a tower by hand then only shows why that doesn't work.
- Press **Start wave**. Visitors who reach the shop unhappy cost a heart. Lose all ten and the wave starts again, after a card that explains why.
- Answer the question between waves to earn a **star**, gold and a **power-up**. Spend stars on **upgrades** that last all game.
- After the boss wave, pass the chapter's **knowledge check** (every question right; misses come back) to open the next chapter.
- **Easy** runs the whole game slower with the same rules. **Booth mode** (`reconcile.html?booth`) opens every chapter and saves nothing.

## Controls

| Action | Mouse / touch | Keyboard | Gamepad |
| --- | --- | --- | --- |
| Pick a spot on the map | Tap it | Arrows, then Enter | D-pad or stick, then A |
| Start the wave | Start wave | Space | Start |
| Towers I want −/+ | − / + | − / + | LB / RB |
| Apply the plan | Apply | A | X |
| Choose what to build | Build panel | 1, 2, 3 | |
| Question / upgrades | Buttons | Q / U | Y (question) |
| Power-ups | Ticker buttons | Z, X, C | |
| Speed / pause | ×1 / II | F / P | |
| Day or night / motion | Night / Motion | L / M | |
| Chapters | ≡ | Esc | |

The game respects `prefers-reduced-motion`; M turns motion off too.

## Building and testing

```bash
npm install
npm run build        # writes both HTML files
npm test             # rules tests in Node: good player wins, skipping a lesson loses, questions come back
npm run test:browser # headless Chrome: controls, why cards, knowledge check, screenshots in shots/
```

Every fact the game states is listed with its official source in [docs/facts.md](docs/facts.md), along with what the game simplifies. The design and research notes are in [docs/design.md](docs/design.md).

three.js is MIT licensed; its notice is kept in the built files.
