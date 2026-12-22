# Shot lab, step 5: "Eu jogo"

**Goal:** Fernando aims and shoots on the lab's table with the numbers of now, sees his shot beside the published game, and a number that changes plays his same shot again.

**Approach:** the table page gets a second mode, `&mode=play`, with the game's own `createControls` (aim, power bar, spin, Mover branca, keys). A shot he takes becomes a `LabShot` like the test ones, so the timeline, slow motion, steps, moments, dotted path and verdict work on it with no change.

Spec: `docs/ide/specs/2026-12-22-shot-lab-design.md`.

## Limits for every task

- The controls, the camera, the scene and the physics are the game's. No second way of aiming.
- One change in `src/`: `createControls` takes where the aim starts (`start`, default as today). The bundle changes, so this step is published with the deploy.
- "Automático" stays as it is, and it is what opens.
- Words in Portuguese, no button for what does not work.

## Decisions made here

- **It starts on the chosen test shot:** its balls, aim, force, spin and power. Pressing Tacar at once plays the test shot; from there he moves what he wants. The cue ball can go anywhere (`ballInHand: 'anywhere'`), as in the game.
- **After the shot the picture stops at the end**, with the paths. Three buttons: **Mirar de novo** (same balls, same aim: also what Parar does), **Seguir daqui** (the balls where they stopped; a potted cue ball comes back to a free place) and **Arrumar a mesa** (the test shot again).
- **A number changed:** the page loads again, as in step 3. His place and aim are kept in `sessionStorage` by the table page: with a shot done, the same shot plays again with the new number; still aiming, he goes on aiming from the same place.
- **One button for the view.** The shell's; the game's "Vista de mira" button is hidden here and pressed by the shell's.
- While he aims, the keys are the game's (Espaço shoots, arrows and WASD aim); of the shell's only Ctrl+Enter (shoot) and F stay.
- No sound, rules, turns or score: it is a shot, not a match.

## Files

| File | Change |
|---|---|
| `src/client/controls.ts` | `start = { angle: 0, power: 0.5, spinX: 0, spinY: 0 }`, last argument |
| `tools/lab/protocol.ts` | `LabCommand` + `follow` (Seguir daqui); in this mode `stop` is Mirar de novo and `play` is Tacar; Arrumar a mesa loads the page again. `LabState` + `play`, `aiming`, `badCue`; `ShotMessage { lab: 'shot', balls, shot }` |
| `tools/lab/main.ts` | the shot can change without loading the page; the aiming |
| `tools/lab/table.ts` | no DOM: `afterShot(end, table, home, fits)`: the balls for the next shot, with a potted cue ball back in a free place |
| `tools/lab/index.html` | the room for the controls in this mode |
| `tools/ide/*` | Automático / Eu jogo in the top bar, his shot in the panels, the three buttons, the keys |

## Tasks

1. `start` in the controls. Proof: with no `start` the game opens as today.
2. The table page aims and shoots. Proof: by hand of a script, with real pointer and key events.
3. The shell.
4. **Same result as in the game:** shots taken by hand of a script in a real local room, two in a row on each table: from the same balls and the same shot, the lab gives the same end and the same events as the game's page sent to the server (`result`), digit by digit, and Seguir daqui gives the balls of the game's next shot. Pressing Tacar at once gives the very shot of each of the 19.
5. Two critiques, gates, deploy, live smoke.

## What could hurt

| Case | Expected |
|---|---|
| Cue ball potted, then Seguir daqui | Comes back to a free place, and he can drag it |
| Cue ball dragged over another ball, then Tacar | Nothing happens, as in the game |
| The number changes in the middle of his shot | The same shot plays again from the start |
| Another shot chosen in the list while in Eu jogo | Its balls and aim, still in Eu jogo |
| Slow motion chosen, then Tacar | His shot in slow motion |
