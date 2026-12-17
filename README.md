# Reconcile

A hands-off defense game about desired state, the core idea behind Kubernetes and OpenShift. Trouble hits the cluster: someone deletes pods, traffic spikes, a node dies, a bad release goes out, pods run out of memory. You can't touch the pods. You can only change the plan (a Deployment) and press Apply, then watch the controllers make the cluster match it.

One offline HTML file. No network calls, no tracking, no libraries. A round takes about two minutes, or about one in the short (booth) round.

- `reconcile.html`: the Red Hat edition (shows the official Red Hat logo, unaltered)
- `reconcile-open.html`: the open edition (no Red Hat logo or branding)

## What you'll learn

You never fix pods by hand: you change the plan (the desired state), and controllers make the cluster match it. You also learn which part of a Deployment fixes which kind of trouble, and how a bad update gets rolled back.

Each wave's objectives:

1. **A pod goes missing**: See what a ReplicaSet does when a pod disappears. Find out why one replica is a risky plan.
2. **Rush hour**: Handle more traffic by changing the plan. Watch desired and current state differ while new pods start.
3. **Node down**: See what happens to pods on a node that stops responding. Plan spare replicas so losing a node isn’t an outage.
4. **Release day**: Watch a rolling update replace pods a few at a time. Undo a bad change by changing the plan back.
5. **Big orders**: Read OOMKilled and CrashLoopBackOff. Fix a crash loop in the plan, not on the pod.
6. **Cold starts**: See why a running pod isn’t always ready. Keep traffic away from pods until they can serve it.
7. **Everything at once** (or **Second tries** in the short round): Use everything from this round. Get a second try at anything you missed.

## How to play

- The cluster is on the left: three nodes, the shop's pods as lamps, each with its real status (`Running 1/1`, `OOMKilled`, `ImagePullBackOff`…).
- The plan is on the right: `replicas`, then `image`, `memory limit` and `readiness probe` as the waves unlock them. Change a value, then press **Apply**.
- Tapping a pod doesn't fix it. Try it once to see why.
- Keep the shop serving. The end screen shows what you can now do, every miss with the right move and why, one check question, and where to go next.

| | Keyboard | Touch | Gamepad |
|---|---|---|---|
| Pick a setting | ↑ ↓ | tap it | d-pad ↑ ↓ |
| Change it | ← → | − / + | d-pad ← → |
| Apply | Enter | Apply | A |
| Pause | P or Esc | Pause | Start |
| Pick a pod / try to fix it by hand | [ ] / X (on the cluster) | tap the pod | LB RB / X |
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
