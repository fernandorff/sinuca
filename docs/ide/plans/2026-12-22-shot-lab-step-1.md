# Shot lab, step 1: the numbers in files

**Done on Dec 22 2026.** 4,000 random shots and the 19 test shots, old code against new: no difference in any bit. What changed from the plan is marked **[as built]**.

**Goal:** every tunable number of the game is read from three JSON files, and no shot changes by a digit.

**Approach:** freeze the shots of today first, unrounded, as a hash. Then move the numbers in three moves (physics, tables, modes), running the comparison after each one. The code keeps the names it exports, so nothing outside `src/shared` changes.

Spec: `docs/ide/specs/2026-12-22-shot-lab-design.md`, section "The data" and step 1.

## Limits for every task

- `physics.ts` uses only `+ - * /` and `Math.sqrt`, step of 1/240 s. The order of the operations stays as it is: `a * b * c` and `a * (b * c)` can differ in the last bit.
- These stay in the code: `G`, `DT`, `REST`, `MAX_STEPS`, `5/7`, `2/7`, `1/7`, `2.5`, `3.5`.
- Import with `import x from './data/x.json' with { type: 'json' }`. TypeScript 7, Vite 8, Wrangler 4 and Node all have to accept it. No new dependency.
- Keys, file names and test names in English. Comments in the code in Portuguese, short, saying why. Each file keeps its line endings.
- Every existing test passes without being edited.
- Gates: `npx tsc --noEmit -p .`, `npx tsc --noEmit -p src/worker`, `npx vitest run`, `npx vite build`.

## Files

| File | Holds |
|---|---|
| `src/shared/data/physics.json` | new: the physics numbers |
| `src/shared/data/tables.json` | new: the two tables |
| `src/shared/data/modes.json` | new: seats, penalties, powers |
| `tests/same-shots.test.ts` | new: the comparison with today |
| `tests/fixtures/same-shots.json` | new: the hashes of today, written once |
| `src/shared/physics.ts`, `table.ts`, `rules/index.ts`, `rules/sinuca.ts`, `rules/snooker.ts` | read the files |

## Task 1. Freeze the shots of today

Runs before any number moves.

- `tests/same-shots.test.ts` plays, with the seeded generator `s = (s * 1103515245 + 12345) % 2147483648` (seed 42):
  - on `POOL` with `rack()` and on `SNOOKER` with `snookerRack()`, 500 shots for each of no power, `giant`, `bomb`, `ice`, `double`;
  - each shot: any angle, power 0.2 to 1, `spinX` and `spinY` from -0.6 to 0.6; the balls go on from the shot before, and the rack is set again every 25 shots;
  - the direction is `Math.cos` and `Math.sin` of the angle, rounded to 6 places, so it is the same on every machine.
- `hashOf(table, item): string` puts, for each step, the `Float64Array` of `x, y, vx, vy, wx, wy, side` of every ball in one SHA-256 (`node:crypto`), and the events as JSON at the end. No rounding.
- **[as built]** 500 shots of each case take 55 s, so the test that stays plays 30 (3 s) and the 500 ran once, before and after. The digest is a 64-bit one written in the test, because Node's types are not installed. `double` is left out: it does not touch the physics. No `UPDATE_SHOTS`: the new values are copied from the error message.
- Test `the shots are the same as before the numbers moved to files`: ten hashes equal to the fixture. With `UPDATE_SHOTS=1` it writes the fixture instead.
- Test `the comparison notices the last bit`: the same shots with `power` multiplied by `1 + 2 ** -52` give another hash.
- The 500 shots take about 1 s for each power on this machine; if the file takes more than 15 s, 200 shots are enough and the plan says so.

Run: `UPDATE_SHOTS=1 npx vitest run tests/same-shots.test.ts`, then without the variable: 2 passed. The fixture is written **only** from commit `1fc31c6` or a later one with no change in `src/shared/physics.ts` and `src/shared/table.ts`.

## Task 2. Physics

`physics.json`:

```json
{
  "slideFriction": 0.2,
  "rollFriction": 0.01,
  "ballReturn": 0.95,
  "ballFriction": 0.06,
  "cushionReturn": 0.75,
  "cushionSpin": 0.6,
  "maxSpeed": 6,
  "followDraw": 1.2,
  "sideSpin": 0.5,
  "sideFade": 0.995
}
```

- `export type Physics = typeof physicsFile` and `export const PHYSICS: Physics = physicsFile`, in `physics.ts`.
- `simulate(start, shot, onStep?, table = POOL, physics: Physics = PHYSICS)`. The calls that exist do not change.
- `friction`, `collideBalls`, `cushionsAndPockets` and `cushion` receive `physics`. The old constants go away.
- Test `simulate plays with the numbers it is given`: a straight shot to the cushion with `{ ...PHYSICS, cushionReturn: 0.5 }` comes back slower than with `PHYSICS`, and a call with `PHYSICS` gives the same `final` as a call without the argument.

Run: `npx vitest run tests/same-shots.test.ts tests/physics.test.ts tests/aim.test.ts`, all pass.

## Task 3. Tables

`tables.json`, with the values of `table.ts` today:

```json
{
  "pool": { "length": 2.54, "width": 1.27, "ball": 0.028575, "cornerPocket": 0.062, "sidePocket": 0.042, "sideOut": 0.03, "sideMouth": 0.0635, "cornerMouth": 0.115 },
  "snooker": { "length": 3.569, "width": 1.778, "ball": 0.02625, "cornerPocket": 0.05, "sidePocket": 0.035, "sideOut": 0.028, "sideMouth": 0.0545, "cornerMouth": 0.089, "baulk": 0.737, "d": 0.292, "blackFromEnd": 0.324 }
}
```

- `tableFrom(t: TableFile): Table` in `table.ts` builds both. The lab uses it in step 3 with the numbers of the page.
- `L`, `W`, `R`, `POCKETS`, `POOL`, `HEAD_X`, `FOOT`, `SNOOKER`, `BAULK_X`, `D_R` keep their names and values.
- Marks that are a fraction of the table (`L / 4`, `SL / 2`, `(SL * 3) / 4`) and `0.6 * R` stay in the code.
- Test `tableFrom gives the tables of the game`: equal to `POOL` and `SNOOKER`; pocket 4 of the pool table is `{ x: 1.27, y: -0.03, r: 0.042 }`.

Run: `npx vitest run tests/same-shots.test.ts tests/physics.test.ts`, all pass.

## Task 4. Modes

`modes.json`:

```json
{
  "maxSeats": 8,
  "seats": { "eightball": [1, 2, 4, 6, 8], "free": [1, 2, 3, 4, 5, 6, 7, 8], "sinuca": [1, 2, 3, 4, 5, 6, 7, 8], "snooker": [1, 2, 3, 4, 5, 6, 7, 8], "powers": [1, 2, 3, 4, 5, 6, 7, 8], "matamata": [1, 2, 4] },
  "penalty": { "sinuca": 7, "snookerMin": 4 },
  "powers": { "giantPocket": 2, "iceFriction": 0.5, "bombRadius": 0.4, "bombSpeed": 3 },
  "powerOfColor": { "yellow": "double", "green": "ice", "brown": "giant", "blue": "bomb", "pink": "double", "black": "bomb" }
}
```

- `MAX_SEATS` and `MODES` in `rules/index.ts`, `PENALTY` in `rules/sinuca.ts`, the minimum of 4 and `ITEM_OF_COLOR` in `rules/snooker.ts`, and the numbers of the powers in `physics.ts` read it. Labels, tables and rules stay in the code.
- Test `every color of the powers mode gives a power that exists`: the six values are in `ITEMS`. TypeScript reads JSON values as `string`, so this test is what guards them.

Run: `npx vitest run`, all pass with no old test edited.

## Task 5. The published game is the same

- `npx vite build`: Vite accepts the import attribute. The JavaScript file grows by less than 2 KB.
- `npx wrangler dev` on port 8791 and `node scripts/smoke.mjs http://localhost:8791`: `SMOKE OK`.
- The map of the code in the repository's `CLAUDE.md` gets the line of `src/shared/data/`, and says that numbers are changed there.
- The step of the spec is marked as done.

## What the spec does not say

| What could hurt | Expected | Where |
|---|---|---|
| Node on GitHub is another build than here, and `Math.cos` may round another way | The direction is rounded before `simulate`; the physics itself uses nothing that varies | Task 1 |
| A key is misspelled in the JSON | `tsc` fails, because the types come from the file | Gates |
| Somebody changes a number on purpose later | The comparison fails and says to write it again with `UPDATE_SHOTS=1`; it is a record of the shots of the game, and the change is seen in the review | Task 1, message of the test |
| A table saved before the deploy | Nothing changes: the saved state holds balls and scores, not these numbers | Task 5, smoke test |
| The snooker table of the server and of the page differ | Both import the same file | Task 5 |
