# Reconcile: Tower Defense, design (v0.9, 2026-12-17)

**Genre:** 3D tower defense, real time, in a glossy toy-diorama style (original art, three.js). **Who it's for:** someone new to tech and new to Kubernetes and OpenShift. **Round:** one chapter, about 5 minutes: 3–5 waves, the last one a boss, then a short knowledge check.

**Its one job (for the arcade table):** after playing you can say why you change the desired state instead of fixing pods by hand, and which kind of Kubernetes object or setting handles which kind of trouble.

**Not in this game:** choosing which node a pod lands on (requests, taints, affinity). That is the Scheduler game's job.

## Title screen (v0.9)

The name is "Red Hat Reconcile: Tower Defense" in the Red Hat edition and "Reconcile: Tower Defense" in the open edition. Behind the title, Ember Peak plays a wave on its own (towers, weapons and the robot, nothing saved, no cards or questions) while the camera drifts slowly; with motion paused or reduced motion it holds still. The arched logo, a "TOWER DEFENSE" ribbon that follows the same curve, one line on what you'll learn, and a menu sit on the left, all centred on the arch. Play (Enter, tap, or gamepad A/Start) starts the first chapter you haven't passed, Chapters opens the chapter list (what you'll learn, how to play, Easy mode), and Field Guide opens the book. Arrow keys or the d-pad move between the buttons; L, M and S work as everywhere else. On tall screens the column is centred and the text and buttons get bigger, so they stay at least 44 px to tap.

## How a chapter teaches

1. **Chapter card:** what you'll learn (3 lines).
2. **Each wave's build phase:** a banner with one new idea in plain words ("You'll learn…", three short steps), a preview of the next wave, and an optional question.
3. **The wave:** visitors walk the road; towers (copies of your app) serve them. The wave is built so that it can only be won by using the new idea. Our test player who leaves that idea out loses (see `tests/sim-test.mjs`).
4. **Win card:** names the Kubernetes word for what you just did ("You just used: crash. Kubernetes calls it a failed pod.").
5. **Lose card:** a why card that stays at least 5 seconds with play paused, then the wave restarts from where it began.
6. **Boss wave:** mixes everything in the chapter.
7. **Knowledge check:** every question of the chapter, right. A miss shows the right answer and why, then comes back at the end of the check. Passing it opens the next chapter. You only move on once you've shown you understood.
8. **End card:** "You can now…", every miss with its right answer and why, Go deeper links to the official docs, and the next chapter named.

## The Field Guide: teach first, then ask

- Every idea is introduced on a card before any question asks about it. Questions are tagged with the card they depend on and can't come up until that card has been shown (a rules test plays every chapter in order to check this).
- **Your tools:** each wave that teaches something opens its card at the start of its build phase (for example: Chapter 1 wave 1 "An app tower is a pod", wave 4 "The plan is a Deployment" and "The robot is a controller").
- **Arrivals:** the first time each visitor type walks through the gate, play pauses for a "New arrival" card saying what it stands for. Visitors are requests, runners a rush of traffic, chunky visitors heavy requests, raiders things that go wrong (failures), the mini-boss a big batch of work, the boss the busiest moment. They are game stand-ins, and each card says so plainly; pods stay what your towers are, so a beginner never meets two things called "pod".
- **📖 Field Guide** (button or G) lists every card seen. Cards are saved across chapters. A wrong answer's why card quotes the matching Field Guide card. If the knowledge check would ask about a card the player hasn't seen (possible in booth mode), it shows that card first as a quick recap.

## Building

- Towers go anywhere on the ground next to the road (not on it, not on top of another tower, not too far to reach it). The map has no fixed build spots.
- A machine (node) is room for 4 towers. Machines stand as server racks along the back of the map; each tower wears a ring in its machine's colour, and the rack's lights show how full it is. Buying a machine adds room.
- Once the plan is on, the robot builds the copies: on the machine with the most free room, at a spot you tapped to mark, or the best free spot it finds near the road.
- The build panel has two parts. **Your app:** App tower (pod), Catapult (Job, unlocks at 80 gold earned), Bell tower (CronJob, 260), and Beacon (DaemonSet) and Vault (StatefulSet) where the chapter teaches them. **Weapons:** 10 game-only towers that unlock by total gold earned (saved across chapters): Bolt 0, Goo 40, Cannon 120, Fire 200, Frost 300, Mortar 420, Lightning 560, Laser 720, Sniper 900, Bomber drone 1100.
- Weapons take no machine room, upgrade to level 3 (cost 80% of the price × level) and sell for 60% of what was spent. Their damage has a floor: they can't finish a visitor, only app towers, Vaults, catapults and bells serve. So weapons help but cannot replace the wave's lesson. The rules tests check the damage floor, and that skipping each lesson loses its wave.
- Towers break only when attacked: each scripted break is a raider. A raider stops within 6 of one of your app towers and lights its fuse for 2 s (a red line and ring show its target); shoot it down in time and nothing breaks. App towers aim at a raider with a lit fuse first, weapons can finish raiders (but not other visitors), and raiders never get tougher than 1.5× base. Two waves where a break is the lesson (Autumn Wood "Cold towers", Sky Isles "Vaults keep their gold") use a short 0.4 s fuse. Every non-boss wave ends with a slow mini-boss (a brute).
- Speed: only runners are fast. Walkers, chunky visitors, raiders, brutes and bosses are slow. Ember Peak's road is the longest, so its visitors walk 15% faster to keep the chapter under 5 minutes.
- Every chapter starts with at least 200 gold. Chapter 1 starts with two machines (room for 8 app towers); when the machines are full, the message says why (pods need room on a node) and points to weapons, which need no room.

## Rewards (game mechanics, not Kubernetes features)

- **Gold** from serving visitors pays for towers, machines, catapults and bells.
- **Big question:** one per build phase (from wave 2). A right answer gives a **star**, 80 + 15 × chapter gold and a **power-up**. A wrong one shows its why card and comes back later in the chapter.
- **Quick questions** pop up as a ❓ bubble during a wave (first after ~14 s, then about every 15 s; the bubble waits 10 s). Opening one pauses play. Each chapter has a bank of 9–10 questions (90 in the game). Both the big and the quick questions draw from it, and a question answered right isn't asked again in that chapter; a missed one comes back. When the bank runs out, quick questions review earlier chapters. The knowledge check goes over the chapter's 4 key questions. Right: 30 + 5 × chapter gold, and a power-up every second right answer. Wrong: a why card (5 s), and the question comes back within the next few.
- **Music:** each chapter has its own track (tempo 132–154 BPM, its own key, chord loop, lead sound and drum groove). Building time plays the groove; a wave adds the lead melody and full drums; a boss wave adds a high lead and tom fills.
- **Upgrades** cost stars and last all game: sharper crystals (damage), longer range, faster serving, bigger blasts, stronger slow, lucky coins.
- **Power-ups** are one-shot help during a wave: Time freeze (4 s), Robot boost (8 s), Golden hour (10 s of double gold).

## The 10 chapters

| # | Map | Topic | Waves → the word each one earns |
|---|---|---|---|
| 1 | Green Meadow | Copies and the plan | Your first copy → pod; More visitors → replicas; Copies break → failed pod; Write the plan → Deployment + controller; **Boss: The Big Lunch** (boss) → desired state |
| 2 | Red Canyon | Machines | Room to grow → node; Waiting for room → Pending; Machine down → node failure; **Boss: Sandstorm** (boss) → cluster capacity |
| 3 | Snowfield | New versions | A better model → rolling update; Update while busy → maxUnavailable and maxSurge; Scale is not an update → scaling; **Boss: Blizzard** (boss) → rollout |
| 4 | Misty Swamp | Bad versions | A model that won't arrive → ImagePullBackOff; The rollout protects you → progress deadline; **Boss: Bog Monster** (boss) → rollout undo |
| 5 | Ember Peak | Memory | Heavy orders → OOMKilled; Crash, wait, crash → CrashLoopBackOff; **Boss: Lava Golem** (boss) → resource limits |
| 6 | Autumn Wood | Warm-up checks | Cold towers → readiness probe; Warm swaps → Ready / available; **Boss: The Leaf Storm** (boss) → probes |
| 7 | Sunny Harbor | One-off jobs | The catapult job → Job; Ring the bell → CronJob; **Boss: The Pirate Parade** (boss) → workload resources |
| 8 | Crystal Caves | One on every machine | Slowing beacons → DaemonSet; New machine, new beacon → DaemonSet scheduling; **Boss: Crystal Wyrm** (boss) → DaemonSet uses |
| 9 | Sky Isles | Towers that remember | Vaults keep their gold → StatefulSet; One by one → ordinal index; **Boss: Storm Kraken** (boss) → PersistentVolume |
| 10 | Royal Keep | Autoscaling | The autoscaler → HorizontalPodAutoscaler; Slow to shrink → stabilization window; **Final Boss: The Royal Rush** (boss) → desired state |

Each map has its own theme, road shape and weather. Crystal Caves and Royal Keep have two roads.

## Easy, booth mode and the round

- **Easy** runs the whole game at 0.6× speed. Every rule and number stays the same, so a skipped lesson still loses the wave; you just get more time to read and react. (An earlier version gave Easy more hearts and weaker visitors, and the test player then won 11 of 14 lesson waves without the lesson.)
- **Booth mode** (`reconcile.html?booth`): every chapter is open and nothing is saved, so each visitor starts fresh and picks one 5-minute chapter.
- Wave play time per chapter is checked in `tests/sim-test.mjs` (at most 330 s of waves).

## Tower defense research (2026-12)

What the genre expects, and how Reconcile does it:

- Waves with build phases between them, the first one winnable with the starting money: wave 1 needs one tower and you start with enough gold for it.
- One new mechanic per wave, with the next wave previewed: the build banner names the idea and shows the coming visitor types.
- Bends are the strategic spots: you can build anywhere next to the road, so placing towers inside bends is the player's choice.
- A boss every few waves: the last wave of each chapter.
- Tower roles: single target (copy towers), splash (Job catapult, CronJob bell), slow (DaemonSet beacon), support/economy (StatefulSet vault).
- 2–3 upgrade levels per stat, bought with a currency you earn.
- Lives (hearts) as the dial for mistakes.

Sources read: tower defense design guides and wikis (abratabia.com, dev.to, promptblox.ai, claudeskills.info, the Roblox Tower Adventure fandom wiki, rocode.app, towerdefensehub.xyz, gameduddles), a public tower defense project's issue tracker on GitHub, lanefall-td.vercel.app, and a dungeonpath upgrade guide. They informed the structure only; no art, names or levels were taken.

## History

- v0.1 (mimic board) and v0.2 (2D levels for beginners) were rejected in review: hard to follow and not fun. v0.3 rebuilt the game as a real 3D tower defense with 10 chapters, placement, upgrades and a knowledge check per chapter.
- v0.4: free placement, sound, zoom, a menu you can leave. v0.8: the Field Guide (teach every idea on a card before asking about it; arrival cards for each visitor type), labels on stuck towers. v0.7: raiders light a 2 s fuse and can be shot down, Chapter 1 has room for 8, 90 questions with no repeats in a chapter. v0.6: 200 starting gold, bigger question rewards, only runners fast, 32 more questions. v0.5: 10 weapon towers unlocked by gold, quick questions during waves, raiders instead of random breaks, mini-bosses, slower visitors, bright projectiles, and energetic music that changes per chapter.
