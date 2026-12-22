# Shot lab, step 2: the screen with the 19 shots

**Goal:** `npm run ide` opens a page where the 19 test shots play on the game's own table, with play, pause, stop, one step forward and back, a timeline to drag, slow motion and two views.

**Done on Dec 22 2026.** The 19 shots play to the end with no error; paused in the middle of a flash, a fall and the move of the cue, two pictures 2 s apart are equal; 0.1x, 0.25x, 1x and 2x measured 0.1, 0.25, 1 and 2.001 against the real clock; the game's bundle is the same file as before (`index-DapMdFm0.js`). **[as built]** The speeds on the screen are the real ones of the ball: the `v` of an event is only the part that goes against the rail or the other ball.

**Approach:** two pages. `tools/lab/` is the table: the game's `createScene` and `simulate`, plain TypeScript, inside an iframe. `tools/ide/` is the shell: React and Tailwind. They talk by `postMessage`, typed once. Both work out the shot by themselves with the same function, so only the time travels between them.

Spec: `docs/ide/specs/2026-12-22-shot-lab-design.md`. Picture: `docs/ide/mockup/final/shot-lab.png`.

## Limits for every task

- No change in `src/`. Nothing in `src/` imports `tools/`, and the pages stay in `tools/`, which the game's build does not read.
- React, Tailwind, clsx and lucide-react are development dependencies, used only in `tools/ide/`.
- Words on the screen in Portuguese. Blue is selected, green is running, red is Stop and errors; never red in the paths.
- View only, and no control for what does not work yet. So this step has no "Publicado", no marks of change, no "Histórico" and no "Eu jogo": they come in steps 3 and 5.
- Port 5192, only on this machine.

## Files

| File | Holds |
|---|---|
| `tools/lab/shots.ts` | the 19 shots (written in step 1) |
| `tools/lab/play.ts` | `playShot(shot)`: the simulation, its duration, the moments in words and the result. No DOM |
| `tools/lab/player.ts` | `createPlayer(duration)`: the time of the lab, with pause, speed, step, seek and the start over. No DOM |
| `tools/lab/clock-page.ts` | the lab's clock in place of the page's, for the effects of the scene. First import of the page |
| `tools/lab/protocol.ts` | the messages |
| `tools/lab/main.ts`, `index.html` | draws the table and the paths |
| `tools/ide/*` | the shell, `index.html` and its own `vite.config.ts` |
| `tools/tsconfig.json` | types of both, checked in the gates |
| `tests/lab.test.ts` | what is proved without a screen |

## Tasks

1. **Time and shots, without a screen.** Tests: the 19 shots stop before the limit of 20 s and have different ids; paused, `tick(1000)` moves nothing; at 0.1x, ten ticks of 100 ms move 0.1 s; a gap of 5 s counts as 250 ms; one step is 1/60 s, both ways; the time never leaves the shot; at the end it starts over. The moments of "Uma tabela para o meio" name the balls, the rails and the pockets.
2. **The table page.** Address `/tools/lab/?shot=one-rail&view=top&speed=1`. Another shot reloads the page, because a scene cannot be undone. A jump in time ends the effects under way, so a ball that fell is at the bottom of the pocket at once.
3. **The shell**, as in the picture, less what comes later.
4. **Proof on the screen:** each of the 19 plays to its end with no error; paused, two pictures 2 s apart are equal, the falling ball included; 0.1x measured against the real clock; the drawn path passes over the drawn ball; the two critics.
5. **Out of the game:** a test that no file of `src/` names `tools/`; `dist/` with no file of the IDE; the size of the game's bundle the same as before.

## What the spec does not say

| What could hurt | Expected |
|---|---|
| Break shots move 16 to 22 balls and the paths become a scribble | With more than 4 balls on the table, only the cue ball and the balls that fall get a path |
| The window is in the background and Chrome draws once a second | The time jumps at most 250 ms per picture; steps still work |
| Short window | The list and the moments scroll; the table shrinks and stays whole |
| The iframe fails to load | The error shows in red over the table, with its text |
