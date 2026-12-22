# The game today: what would improve it most

Dec 22 2026, commit `493051f`, run locally. All six modes were played in the browser, five shots each, with no error of the game on the page. The two type checks, the 139 tests and the build pass. Nothing in the game was changed.

Order: what hurts a match most comes first. Pictures are in `proof/`.

| # | What | Proof |
|---|---|---|
| 1 | **Fixed on Dec 22: the table now takes about half of the screen.** **On a phone the table is tiny and the messages cover it.** Upright, the table takes 21% of the screen in 8-ball and 9% in snooker with 8 people; lying down with 8 people, 8%. The option bar and the player list come first and the table gets what is left | `phone-eightball.webp`, `phone-full.webp`, `phone-full-land.webp`, `phone-mata.webp`. The camera starts below the player list: `src/client/scene.ts:479` |
| 2 | **Fixed on Dec 22.** **Bug: playing alone, a rematch after winning locks the table.** In 8-ball and in Mata-mata the turn goes to seat 1, which does not exist: the screen says "Vez de ." and nobody can shoot. "Nova partida" gets out of it | `solo-stuck.webp`. `nextBreaker`, `src/shared/rules/index.ts:55`, gives `1 - winner` with one seat |
| 3 | **Fixed on Dec 22.** **Bug: who is voted out of the first seat can never ask to come back.** The button answers "Mensagem inválida." With seats 2 and 3 it works | `kick-stuck.webp`. `!freeSeat(s)` in `src/shared/room.ts:299` reads seat 0 as "no seat" |
| 4 | **Fixed on Dec 22.** **Bug: on your turn the mouse wheel does not scroll the rules.** It changes the force instead: 50% became 53% and the rules stayed at the top | Measured in the page. `src/client/controls.ts:144` takes the wheel of the whole window |
| 5 | **Fixed on Dec 22.** **On the PC the messages cover the top left pocket.** It is worst on the last ball of Mata-mata: the box that asks for the pocket is on top of one of the six | `mataLast-top.webp` |
| 6 | **The pocket drawn is not the pocket played.** The drawn cushion ends 8.1 cm from the corner and the played one 6.1 cm (snooker: 6.3 and 4.8). The mouth has no edges in the physics, so a ball never rattles in it | Computed from `src/shared/table.ts` and `src/shared/physics.ts:222` |
| 7 | **On a phone, aiming from the top view is coarse.** With the finger 100 px from the cue ball, 1 px turns the aim 0.57° (0.23° at 250 px). A straight shot, 0.5 m to the ball and 0.7 m to the corner, only goes in inside 0.68° on the pool table and 0.39° on the snooker one. Fine aim exists in the aim view (0.17° for each px) and in the arrows of a keyboard, and nothing in the top view says so | Measured with `simulate`; `src/client/controls.ts:91` and `:178` |
| 8 | **Movement is drawn 60 times a second on any screen.** At 144 Hz, more than half of the pictures repeat the one before | Read in `src/client/main.ts:356`: the frame is rounded down, with nothing in between. Not measured on a 144 Hz screen |
| 9 | **An open menu closes when anything happens at the table.** Every change rebuilds the whole bar; a menu in use left the page and lost the focus | Measured in the page. `src/client/ui.ts:298` |
| 10 | **In the aim view more than a third of the screen, on top, is a dark wall** | `powersStock-aim.webp` |
| 11 | **Some shots stop dead at 20 s.** With "Mesa de gelo" and with "Bola explosiva", 4 of 400 random shots each reached the limit with a ball still moving, at up to 13 cm/s | Measured with `simulate`. `MAX_STEPS`, `src/shared/physics.ts:28` |

Measured and fine: 400 random shots a table last 7.5 s (pool) and 8.7 s (snooker) in the middle case; the simulation of one takes about 3 and 9 ms on this PC; the largest result of a shot (300 full-force breaks with powers) was 8 KB, and the server takes up to 64.

Not looked at: a real phone, a slow network, sound, the YouTube box.
