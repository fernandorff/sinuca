# Shot lab: design

Dec 22 2026. Approved by Fernando the same day, screen and design; steps 1 to 4 are built. He also decided that the IDE lives in this repository, that a tested change goes straight to live, and that the bugs and the phone layout come before step 1. Marks: **[his]** he decided it, **[call]** a proposal he may change, **[checked]** verified today in a throwaway prototype or by a script.
Read with `docs/ide/game-status.md`. The picture is `docs/ide/mockup/final/shot-lab.png`.

## Intent

Fernando wants this game to have its own agentic IDE: agents change the game's data files and test them; he watches the game run and judges. **[his, Dec 22]** The shot lab is the first tool, because what a pool game is made of is the shot: how the cushion gives back, how long the ball rolls, what the spin does.

**Goal:** he tells an agent "the cushion is dead". The agent changes one number, plays the test shots by itself and answers with what changed. On his screen, without touching anything, the shot plays with the new number, with the path of the published game dotted beside it.

**How it is measured:** with the lab open in the browser, a script writes the cushion's return, 0.75 → 0.80, through the agents' server. Within 2 s and with no click the page shows the change, ball 3 of "Uma tabela para o meio" falls in the bottom middle pocket, and the published path stays as it was. A hash of every file of the repository shows that only the numbers and the history changed. No request of the page writes anything.

## What the lab is made of

| Piece | How |
|---|---|
| The table | The game's own `createScene`, in a page inside an iframe. No copy of it and no change in it |
| The shot | The game's own `simulate`. It returns the whole shot at once, so the lab can go to any moment, step back, and show the published path beside the new one |
| The test shots | A list with names: place of the balls, direction, force, spin, power. 19 were written and played today **[checked]** |
| The shell | React and Tailwind, only as development dependencies, with a Vite config of their own |
| The messages between them | `postMessage`, typed once |

### Time

`scene.ts` starts its effects with `performance.now()` and moves them with the time that `requestAnimationFrame` gives. The lab puts its own clock in **both**, before the scene loads. Replacing only one would leave the ball that falls, the flash and the cue out of step in slow motion. **[checked with the cue only: with the lab paused it stood still for 4 s, and hit after the clock was moved. In step 2: slow motion, the ball that falls and the flash too. A falling ball turns a little at every picture drawn, paused or not, so the lab also decides when the scene draws]**

### Traps already found

- `createScene` cannot be undone. Another table or another mode reloads the iframe.
- The camera leaves room for the game's bar and buttons. The lab makes the canvas larger than the page by the same amount, so the table stays in the middle with no change in the game. **[checked]**
- The scene lowers its quality when it reads less than 45 pictures a second, and it reads the lab's clock. At 2x it would do so for no reason, so the lab turns that off.
- The game shows 60 places a second. In slow motion the lab draws the places in between.
- The paths are drawn over the picture, using the game's `pickTable` to find each place. This works in the top view; in the aim view there are no paths. **[checked]**
- `main.ts` keeps the playing of a shot inside the network code, so the lab has its own, of about 40 lines. It is the only thing done twice.

## The screen

- **List:** first the shots whose result changed ("agora cai", "não cai mais"), then the others by subject. "igual" marks the ones that did not change at all; in the rest the balls only stop somewhere else, by more than 1 cm.
- **Stage:** the shot plays over and over. Solid line, now, strong up to where the ball is and weak from there on; dotted, published. A dot is where a ball starts and a ring where it stops, with the distance between the two rings. Top view or aim view.
- **Verdict:** one sentence under the table, large: what changed in this shot, what the published game does, and which number an agent changed.
- **Timeline:** each hit, cushion and pocket is a mark, and he can drag to any moment.
- **What happens:** the same moments in words, with the speed and what the published game does.
- **Inspector:** what changed now, on top and large (`0,75 → 0,80`, published first), the result of the shot, then the other numbers of physics, cue and table. **Histórico**: each change with its date, the numbers, what he asked and why.
- **Colour:** blue is selected or changed, green is running, red is Stop. In the paths, the cue ball is white and the other one amber, never red: red on the green cloth reads badly and looks like an error.
- **View only:** no field and no Save. He asks an agent. **[call, the same he chose for his other game's IDE]**
- No search: the 19 shots fit in the list.
- Words in Portuguese, as the game. No button for what does not work yet.

In the picture the table, the paths, the times and the speeds are real, from two runs of `simulate`. The agent's change is an example.

## The data

Three files in `src/shared/data/`, read by the game, the lab and the agents.

| File | Holds |
|---|---|
| `physics.json` | friction sliding and rolling, ball to ball return and friction, cushion return, spin off the cushion, top speed, follow and draw, side spin and how fast it fades |
| `tables.json` | for pool and snooker: length, width, ball, radius and place of the pockets, drawn mouths, marks and "D" |
| `modes.json` | seats, penalties, powers (giant pocket, ice, bomb) and which colour gives which power |

- `history.json`, beside them, holds date, file, field, before, after, request and reason. The game does not import it, so players do not download it.
- **They stay in the code**, because they are facts and not tuning: gravity, the step of 1/240 s, and the fractions that come from a solid ball (5/7, 2/7, 1/7, 2.5, 3.5).
- `simulate` gets one more optional argument, the numbers, which defaults to the file. That is how the lab plays "now" and "published" with the same code. The calls that exist do not change.
- "Published" is the file in `origin/main`, since a push there publishes the game.
- An agent's write with an unknown field, a number out of its limits or an old version is refused, naming the field.
- JSON imports work in Node, Wrangler (dry run) and TypeScript with the settings of this repository, using `with { type: 'json' }`. **[checked]** Vite is checked in step 1.

**How a change reaches the open page.** Vite, left alone, reloads the page at each change; told to ignore the folder, it goes on serving the old file. So the lab does not depend on it: Vite ignores `src/shared/data/`, and the IDE's dev server has one read-only route that gives the files as they are on disk and the published ones. The server tells the pages when a file or `origin/main` moves, checks the files with the same reader the agents' server uses, and only then the lab plays with them. (Step 3: told by the server instead of asked once a second; same result with nothing running in between.) A broken file keeps the last good numbers and shows its error. `createScene` reads the size of the table from `MODES` when it is created, and the aim line reads the physics when its module loads, so any change reloads the iframe, which comes back at the same speed, view and moment. **[call]**

**Proof that nothing changed when the numbers move:** a script plays the same shots with the code before and after and compares every place and speed of every step, without rounding, plus the events. Both tables, no power and the four powers, 500 random shots each, and the 19 test shots. Comparing only the final places would hide a difference, because `simulate` rounds them.

**When a number changes in the live game:** the numbers go inside the game's bundle, so an open page reloads by itself within a minute, never in the middle of a shot, as today. In that minute, someone with the old page sees the old path and the balls slide to the result of who shot. Open tables go on. The exception is the size of a table: balls saved near the edge could end outside, so a change of size needs its own care.

## Approaches

| | Trade-off | |
|---|---|---|
| **The game's scene and physics in a lab page** | Whole shot known, so any moment, slow motion and comparison are cheap. Does not show the game's bar, messages or rules | **Recommended** |
| The whole game with a pretend server in the page | `room.ts` is pure, so a match with every rule and message runs with no server. No going back in time and no comparison | Not for this tool. It is the right base for the second one, "Telas" |
| A real room watched from outside | Shows the network. No pause and no slow motion | Refused |

## Steps

He sees each one running before the next.

| # | He sees | Done when |
|---|---|---|
| 1, done on Dec 22 | Nothing new: the numbers are in files | The comparison above finds no difference; all gates pass |
| 2, done on Dec 22 | The screen with the 19 shots playing: Play, Pause, Stop, step forward and back, timeline, slow motion, two views | Each shot plays to its end with no error; paused stands still; 0.1x measures 0.1 |
| 3, done on Dec 22 | A number changed in the file shows by itself, with the published path beside it, the marks in the list and the history | The goal script passes, writing by hand; a broken file keeps the last good numbers |
| 4, done on Dec 22 | Agents do it all: list, read, change, bring back, play a shot with no screen, and the address of the picture (taken with the browser the agent already has; he wants no separate Chrome) | The whole goal script passes |
| 5, done on Dec 22 | "Eu jogo": he aims and shoots in the lab with the numbers of now; a number that changes plays his same shot again | The same shot gives the same result as in the game |

A test keeps the IDE out of the game: nothing in `src/` imports `tools/`, and `dist/` has no file of it.

## After this one

Each gets its own design. **[call, the order is his]**

1. **Telas:** every screen of the game (waiting, my turn, last ball, 8 people, end) side by side as phone upright, phone lying down and PC. Item 1 of `game-status.md`, the worst of the list, is of this kind and no shot lab shows it.
2. **A shot of a real match:** open in the lab the exact shot somebody complained about. The page already receives what is needed (balls and shot).
3. **Table layouts:** new ways to place the balls, and new modes from them.

## Not in this design

- The list of improvements in `game-status.md`. They are fixes in the game and do not wait for the IDE.
- Changing a number on the screen, changing the rules of a mode, phones, publishing. The IDE never publishes.

**It would be a failure if** the game changed by a digit because of the move, if there were a second copy of the physics or the scene, if the page could write a file, or if he could not tell which numbers the shot is using.

## Left to the builder

Limits of each number, names of the messages, port of the dev server (a free one), and the exact places of the test shots.
