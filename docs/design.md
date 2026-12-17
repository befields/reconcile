# Reconcile: design (draft for review, 2026-12-16)

**Genre:** hands-off defense, real time. **Round:** about 2 minutes: 6 short waves and a boss wave. **Status:** v0.2 built (see "v0.2 redesign for complete beginners" at the end, which replaces the wave plan below; branch `build`). v0.1 notes: Changes from this draft while building: the autoscaler is left for a later wave; the score is served % minus pod taps, with the best score kept (no top-10 table); the boss wave is called "Second tries" in the short round and is skipped there when nothing was missed.

**Its one job (for the arcade table):** after playing you can say why you change the desired state instead of fixing pods by hand, and which field in a Deployment fixes which kind of trouble.

**What you'll learn (title screen):**
- You don't fix pods. You change the plan, and controllers make the cluster match it.
- Which part of the plan fixes what: replicas, image version, memory limit, readiness probe.
- Why a bad update doesn't take your app down, and how you roll it back.

**Not in this game:** choosing which node a pod lands on (requests vs node room, taints, affinity). That is the Scheduler game's job.

## Core loop

1. The screen has two halves: the **cluster** (3 nodes, the app's pods, a traffic line coming in) and the **plan card** (one Deployment, a few fields).
2. Chaos hits the cluster. Pods show real status words: `Running`, `0/1 Ready`, `OOMKilled`, `CrashLoopBackOff`, `ImagePullBackOff`, `Terminating`, `Pending`.
3. You **can't touch pods.** Tapping one opens a hands-off card: "You don't repair pods. Change the plan and the controllers replace them." The first time, play pauses for that lesson; after that a tap only counts as a wasted move.
4. You edit the plan and press **Apply**. A visible reconcile sweep runs: old pods drain, new ones start, the serving meter recovers.
5. **Score:** the share of requests served over the round (an SLO line, for example 99%), minus a little for each Apply (a calm operator changes the plan once, well). Local top 10, initials only.

## The plan card (the only controls)

| Field | Values | Unlocks |
|---|---|---|
| `replicas` | 1–8 | Wave 1 |
| `image` | `shop:1.4`, `shop:1.5`, `shop:1.5.1` | Wave 4 |
| `resources.limits.memory` | 128Mi, 256Mi, 512Mi | Wave 5 |
| `readinessProbe` | off / on | Wave 6 |
| autoscaler `min` / `max` (stretch goal) | 1–8 | Booth mode off, last wave |

The card looks like a short Deployment manifest. Nothing on it is highlighted when trouble comes: the player reads the pod status and decides which field matters (standard items 4 and 6).

## Waves: chaos and what each teaches

| Wave | Chaos | Right move | Wrong move that teaches | Concept |
|---|---|---|---|---|
| 1 | Someone deletes a pod | None needed: the ReplicaSet makes a new one. With `replicas: 1` the app is down until it does, so raise replicas | Tapping the pod | ReplicaSet self-healing; desired vs current state |
| 2 | Traffic spike | Raise `replicas` | Waiting it out; serving drops | Scaling is a plan change, not a pod action |
| 3 | A node dies | Have enough replicas that losing a third of them still serves; lost pods come back on the other nodes | `replicas: 1` | Pods on a failed node are replaced elsewhere |
| 4 | New version `1.5` ships, then `1.5.1` (bad tag) | Roll out 1.5; when 1.5.1 sits in `ImagePullBackOff`, set the image back to 1.5 | Waiting: the plan still says 1.5.1, so the controller keeps trying it | Rolling update, `maxUnavailable` keeps old pods serving, rollback = change the plan back |
| 5 | Bigger orders, pods hit `OOMKilled` then `CrashLoopBackOff` | Raise the memory limit | Raising replicas (every pod still dies) | Memory limits, OOM kills, restart back-off |
| 6 | Pods take a while to warm up; without a probe they get traffic too early and errors spike | Turn the readiness probe on | Raising replicas during warm-up | Readiness: no traffic until ready |
| Boss | Two of the above at once, plus any wave you missed | | | Mixed recall |

## How it meets the learning standard (11 items)

1. **Easy start:** wave 1 needs one decision. Playing in under 30 s.
2. **Says what you'll learn:** the three lines above on the title; each wave card has 2 objectives.
3. **How to play:** a 3-line card and a guided first Apply; Help is in the pause menu.
4. **Challenge:** the plan card never says which field to change. The player maps `OOMKilled` to memory, `ImagePullBackOff` to the image, and so on.
5. **Teaching end card, win or lose:** "You can now…" lines, every miss with the right field and why, links to the docs and the next game (Scheduler, then the OpenShift hub deck).
6. **Win only by understanding:** status words, not colours, carry the meaning. A test proves that tapping the brightest thing or the last-changed field doesn't win.
7. **Why card:** every wrong move (tapping a pod, raising replicas into an OOM) pauses play with a 1–2 line why. It stays until dismissed or 5 s minimum.
8. **Easy and booth mode:** 3 waves (delete a pod, bad image, OOM), the hands-off lesson, one check question, the same end card.
9. **Accurate:** `docs/facts.md` from day one. Sources below.
10. **Misses come back:** a wave you lost returns in the boss wave.
11. **Short loop:** a round is about 2 minutes; the end card names the next step.

## Look: C, the control-room mimic board (chosen 2026-12-16)

The other two options are kept below for the record.

### Options offered (all flat, 2D, no glow, no 3D)

- **A. Blueprint.** Deep blue drafting paper with a fine grid, white line art, dimension lines and callouts on the plan card ("replicas: 3 ← desired"). Pods are small outlined squares that fill in when ready. Light mode is a white print with blue ink. Calm and technical.
- **B. Graph-paper notebook.** Off-white squared paper, dark ink strokes, one red marker colour for trouble, the plan card as a sticky index card. Dark mode is a slate notebook with chalk-white ink. Friendly, hand-drawn feel (drawn in code, system fonts).
- **C. Control-room mimic board.** Flat grey-green panel like a power-grid wall board: nodes as framed bays, pods as round lamps with labels underneath, traffic as a thick bus line. Plan card as a row of flat rotary dials and a big Apply key. Dark mode is the panel at night with lit lamps. Most "game-like" of the three.

All three: meaning never depends on colour alone (every lamp/pod has a status word), slow pulses only, Pause motion (M) and `prefers-reduced-motion` stop the sweeps and pod animations.

## Controls

- **Keyboard:** ↑/↓ choose a field, ←/→ change it, Enter applies, P or Esc pauses, H help, L light/dark, M Pause motion. Tab order matches.
- **Touch:** tap a field's − / + buttons, tap Apply. Portrait puts the plan card under the cluster.
- **Gamepad:** d-pad as arrows, A applies, Start pauses.
- **Screen readers:** the plan card is a real form; pod changes go to a polite live region ("pod web-7 OOMKilled").

## Tech

One offline HTML file, plain HTML/CSS/JS. The cluster is a 2D `<canvas>` drawn as the mimic board; the plan card is ordinary HTML form controls. A small deterministic simulation (seeded) drives pods, traffic and controllers, so tests can replay a round. No libraries, no network, no fonts from a server; the Red Hat edition inlines official Red Hat fonts and logo, the open edition shows no Red Hat marks. Tests run headless only through the shared remote runner.

## Simplifications (will be listed in facts.md)

- Time is compressed: a node's pods are replaced after a few seconds, not the default 5 minutes; restart back-off is seconds, not up to 5 minutes.
- One Deployment, one Service, three nodes; node placement is automatic and not shown as a choice.
- Traffic and memory use are simple numbers per pod.

## Sources checked (2026-12-16)

| Fact the game uses | Source |
|---|---|
| A Deployment describes desired state; it creates replica sets that manage pods | [OpenShift 5.0: Deployments](https://docs.redhat.com/en/documentation/openshift_container_platform/5.0/develop-deployments_kube_deployments), [Kubernetes: Deployments](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/) |
| Controllers are control loops that move current state toward desired state; `spec` is desired, `status` is current | [Kubernetes: Controllers](https://kubernetes.io/docs/concepts/architecture/controller/), [Objects in Kubernetes](https://kubernetes.io/docs/concepts/overview/working-with-objects/) |
| A ReplicaSet replaces pods that are deleted or terminated for any reason, including node failure | [Kubernetes: ReplicaSet](https://kubernetes.io/docs/concepts/workloads/controllers/replicaset/), [OpenShift 5.0: Replica sets](https://docs.redhat.com/en/documentation/openshift_container_platform/5.0/develop-deployments_replicasets) |
| Pods stay bound to an unreachable/not-ready node for 5 minutes by default (`tolerationSeconds=300`) | [Kubernetes: Taints and tolerations](https://kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/) |
| A rollout starts only when the pod template changes (scaling doesn't); `maxUnavailable` and `maxSurge` default to 25%; the controller stops a bad rollout (`ImagePullBackOff` example); `kubectl rollout undo` rolls back; progress deadline defaults to 600 s | [Kubernetes: Deployments](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/) |
| `oc scale` sets replicas; `oc autoscale` sets up autoscaling | [OpenShift 5.0: Scaling manually](https://docs.redhat.com/en/documentation/openshift_container_platform/5.0/develop-deployments_scaling_manually) |
| Memory limits are enforced by OOM kills; CPU limits by throttling; the scheduler uses requests | [Kubernetes: Resource management](https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/) |
| A container over its memory limit is terminated and shows `OOMKilled` | [Kubernetes: Assign memory resources](https://kubernetes.io/docs/tasks/configure-pod-container/assign-memory-resource/) |
| Restarts back off 10 s, 20 s, 40 s…, capped at 5 minutes; that state shows as `CrashLoopBackOff` | [Kubernetes: Pod lifecycle](https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/) |
| A failing readiness probe removes the pod from Service endpoints; a liveness probe restarts the container | [Kubernetes: Probes](https://kubernetes.io/docs/concepts/configuration/liveness-readiness-startup-probes/) |
| An HPA scales a Deployment to match demand; utilization is measured against requests, and with no request set it takes no action; default sync 15 s | [Kubernetes: Horizontal Pod Autoscaling](https://kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/) |

Still to check before build: the OpenShift 5.0 rolling-strategy page (it was down for maintenance when checked) and an OpenShift page for health checks and the autoscaler.

---

# v0.2 redesign for complete beginners (2026-12-16)

Benny played v0.1: not fun, and it assumes you already know Kubernetes. v0.2 is for someone brand new to Kubernetes and OpenShift. It teaches by letting you do the job badly by hand first, then handing it to a controller.

**Arc (about 4–5 minutes; short round about 2½):**

| Level | Show (one picture, one or two sentences) | Try (guided) | Challenge (no hints about which setting) | Words you earn |
|---|---|---|---|---|
| 1. By hand | Your app runs as copies on machines. Imagine no automation: keep 3 running yourself | Tap the empty slot to start a copy | Copies stop faster and faster, then a machine goes down | (none yet) |
| 2. Meet the robot | Tell the robot what you want and it keeps it that way | Set copies to 3, press Apply, watch the robot start them | The same chaos, handled by the robot; then a rush of shoppers | pod, node, replicas, Deployment, desired state, controller |
| 3. Machine down | A machine stops answering; the robot waits, then replaces its copies elsewhere | Watch it happen | Another machine fails while shoppers need 4 lanes | NotReady, Unknown, eviction |
| 4. New version | Change the version in the plan; the robot swaps copies a few at a time | Ship shop:1.5 and watch the swap | A teammate changes the plan to a version that doesn't exist | image, rolling update, rollback, ImagePullBackOff |
| 5. Out of memory | Each copy gets a memory limit; go over it and it's stopped and restarted, slower each time | (the challenge is the try) | Bigger orders: copies keep crashing | limits.memory, OOMKilled, CrashLoopBackOff |
| 6. Ready or not | A started copy may still be loading; a ready check keeps shoppers away until it's done | (the challenge is the try) | Slow-starting copies and copies coming and going | readinessProbe |
| 7. Everything at once | | | Mixed trouble, plus a second try at every miss | |

**What changes from v0.1:**
- Plain English first: "Copies", "Version", "Memory per copy", "Wait until ready". Each label gains its Kubernetes name after its level ("Copies (replicas)"), and pod statuses read "out of memory" until you've learned "OOMKilled".
- A robot (the controller) sits on the board and says what it's doing: "Plan: 3 · Ready: 2 · starting 1". This makes the control loop visible.
- Copies are round tokens with faces (ready, loading, crashed, lost), plus the status word, so meaning never relies on colour.
- Level 1 is a tapping arcade with escalating chaos. It can't be lost, and it ends with the point: that was a lot of work for 3 copies.
- 1–3 stars per level. Misses still come back in the last level, and the end card still teaches.
