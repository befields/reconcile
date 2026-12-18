# Playing Reconcile: Tower Defense

The full rules and every control. The short version is in the [README](../README.md#how-to-play).

## How to play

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
- **Attract mode:** leave the title alone for 20 seconds and the game plays itself, like an arcade cabinet: Chapter 1's "Write the plan" wave, at ×2 speed, with a **DEMO · press any key** label. A scripted good player raises Towers I want to 4, presses Apply, lets the robot build, answers a quick question right and clears the wave, then the title comes back. Any key, click, tap or gamepad button ends it at once and does nothing else. The demo saves nothing. It doesn't start by itself with reduced motion (M or `prefers-reduced-motion`).
- **Recording the demo:** `reconcile.html?demo=1` starts it straight away and loops it (the title for 2 seconds, then the demo, again and again) with the sound off; add `&label=0` to hide the label. Input stops the loop; after that the page behaves as usual and the demo comes back after 20 idle seconds. `?idle=<seconds>` shortens the idle time, for tests only.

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
