# Shot lab, step 3: a changed number shows by itself

**Goal:** a number changes in a file of `src/shared/data/` and, with no click, the shot on the screen plays with it, with the path of the published game dotted beside it, the shots whose result changed on top of the list, and the history of the numbers.

**Done on Dec 22 2026.** Goal script: `cushionReturn` written 0.75 to 0.80 from outside, the text changed 0.5 s later and the table right after, with no click; ball 3 falls in the bottom middle pocket, the four expected shots go to the top of the list, only that file changed and no page request was anything but GET. The 19 shots play to the end with 0.75 and with 0.80. The game itself: 4,000 random shots and the 19 test shots, 0 differences from before. **[as built]** A ball that falls in another pocket also counts as another result, and hits joined in one line are compared by the balls themselves, since fifteen of them are called "Vermelha".

**Approach:** the IDE's dev server gives one read-only route, `/lab/data`, with the numbers on disk and the published ones, both checked by the same reader. It tells the pages when a file or `origin/main` moves. The shell plays both sets with the same `playShot`; the table page is loaded again, so every module of the game in it has the new numbers.

Spec: `docs/ide/specs/2026-12-22-shot-lab-design.md`. Picture: `docs/ide/mockup/final/shot-lab.png`.

## Limits for every task

- View only: no request of a page writes, and the route answers 405 to anything but GET.
- A broken file keeps the last good numbers and says in red which field is wrong.
- `src/` changes only where the numbers must come from outside, as optional arguments that default to the files. The hashes of `tests/same-shots.test.ts` stay the same.
- "Publicado" is `origin/main`.
- Blue is selected or changed. The paths are white and amber, never red.

## Decisions made here

- **Told by the server, not asked every second.** Same result with nothing running while nothing changes. The spec said once a second.
- **The table page always loads again after a change.** The aim line of the game reads the numbers when its module loads. Changing only the shot in place would leave the aim line with the old ones. It comes back at the same speed, view and moment if it was paused.
- **`history.json` starts empty.** The tools that fill it come in step 4; until then whoever changes a number by hand writes the line too. A change with no line still shows, as "Ainda não publicado".

## Files

| File | Holds |
|---|---|
| `src/shared/physics.ts`, `table.ts` | `simulate(…, physics, powers)`, `tableFor(table, item, powers)`, and the racks with the measures of the table as an optional argument |
| `src/shared/data/history.json` | `[]`: `{ date, file, field, before, after, request, reason }`, newest first. The game does not import it |
| `tools/lab/data.ts` | `Data = { physics, tables, modes }`, the limits of each number, `parseFile(name, text)`, `parseHistory(text)`. Types only from the game: Vite starts over when a file its config imports changes |
| `tools/ide/data-server.ts` | the Vite plugin: the route, the event, the last good numbers for the modules of the page |
| `tools/lab/shots.ts`, `play.ts` | `labShots(tables)`, `playShot(shot, data)` |
| `tools/lab/compare.ts` | `outcomes(data)`, `compareAll(now, published)`, `beside(played, published)`: what each moment is in the published game |
| `tools/lab/paths.ts`, `main.ts` | the dotted paths, the dashed rings and the distance |
| `tools/ide/use-data.ts`, `numbers.ts`, `history.tsx` and the panels | the marks, `0,75 → 0,80`, the two columns, the tabs |

## Tasks

1. **Numbers from outside.** Test: `playShot` with the cushion at 0.80 makes ball 3 of "Uma tabela para o meio" fall in the bottom middle pocket; a longer table moves the racks; the hashes of the game stay.
2. **The reader.** Test: the files of today pass; a missing field, an unknown one, a text, a number out of its limits and a half-written file are refused with the name of the field.
3. **Compare.** Test: with 0.80 the result changes in exactly four shots (`one-rail`, `rail-spin`, `along-rail`, `bomb`); with equal numbers nothing is marked; the moments of `one-rail` say "igual" until 1.10 s.
4. **Server and screen.**
5. **Proof:** the goal script of the spec, writing by hand: 0.75 → 0.80 in the file, the screen says so within 2 s with no click, the published path stays, only that file changed on disk, no request writes. Then the cases below, and back to 0.75.

## What could hurt

| Case | Expected |
|---|---|
| File saved half written | Read again before calling it broken; then the numbers stay and the field shows in red |
| The page is opened with a file already broken | Opens with the published numbers and says so |
| Changed while paused, stopped or in slow motion | Stays that way |
| Changed back to the published number | Marks, dots and dotted path go away |
| `origin/main` moves (a push) | The comparison follows by itself |
