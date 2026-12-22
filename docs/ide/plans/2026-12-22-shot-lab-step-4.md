# Shot lab, step 4: the agents' tools

**Goal:** an agent told "the cushion is dead" finds the number, tries values without writing, writes one with the request and the reason, and answers with what changed and a picture. On Fernando's screen the shot plays with the new number by itself (step 3).

**Done on Dec 22 2026.** Goal script, through the server and with the IDE open: the cushion 0.75 to 0.80, the text on the screen changed 0.7 s after the write and the table 1.2 s, with no click; the four expected shots on top; only `physics.json` and `history.json` changed; no request of the page but GET. `bring_back` left `physics.json` byte by byte as before, with two lines in the history. The official clients of both protocol eras (1.32.3 and 2.5.0) list and call the tools. With 0.80 on disk the only test that fails is `same-shots`, on purpose. The number was an example: the files went back to what they were.

**Approach:** one program, `tools/agents/lab.ts`, does everything: a tool name and a JSON in, a JSON out, a new process for each call. `tools/agents/server.ts` is only the MCP line protocol in front of it, so an agent with a shell and no MCP uses the same thing. A new process each time means the physics is always the one on disk, also after an agent changes `physics.ts` in the middle of a session.

Spec: `docs/ide/specs/2026-12-22-shot-lab-design.md`.

## Limits for every task

- Only `physics.json`, `tables.json`, `modes.json` and `history.json` are ever written. Nothing here commits, pushes or publishes.
- Same reader, limits, shots and comparison as the screen (`tools/lab/`). No second copy of a rule.
- `src/` does not change, so the game's bundle stays the same file and there is no deploy.
- What the player and Fernando read is in Portuguese; tool names, fields and errors for the agent in English, except the words that come from the reader and the comparison.

## Decisions made here

- **`play` takes numbers to try.** An agent looks for the right value without writing, so the history holds decisions and not guesses, and the screen does not jump.
- **The version is one hash of the four files.** `numbers` gives it, `change` and `bring_back` need it. A file moved since: refused, read again.
- **A value is replaced in the text of the file**, so the diff is one line and `modes.json` keeps its short lines. The result is read back and compared with what was asked before it is saved.
- **Only numbers and names that exist.** Lists of seats are refused: they are a rule of the mode, not tuning.
- **The picture has no browser of its own.** Fernando does not want a separate Chrome (Nov 12 2026), so nothing here starts one. `play` gives the address of the IDE with the shot paused at a moment (`?shot=one-rail&t=8.31`), and the agent takes the picture with the browser it already has. **[call, the spec said "take a picture" and not how]**
- **MCP by hand, with the handshake of 2025-11-25.** Clients of the 2026-07-28 revision ask `server/discover` first and fall back to it when the server answers "unknown method" (specification, stdio, Backward Compatibility). No dependency for 40 lines.
- `history.json` goes to a public repository: the tool says so, and the request is what he said about the game, with no name.

## Files

| File | Holds |
|---|---|
| `tools/lab/files.ts` | Node only: where the files are, `readPublished()` (numbers and history). Out of `data-server.ts`, which uses it |
| `tools/lab/edit.ts` | No disk: `edit(texts, data, edits)`, all or none, and `valueAt(data, file, field)` |
| `tools/agents/lab.ts` | `run(tool, args, dir, published)`: `numbers`, `play`, `change`, `bring_back`; and the command line |
| `tools/agents/server.ts` | the line protocol and the list of tools with their inputs |
| `.mcp.json` | the server for agents that open this repository |
| `tools/ide/app.tsx` | `?t=` in the address opens paused at that moment |
| `tests/agents.test.ts` | below, on a copy of the files. `tests/fixtures/lab-numbers.json` holds the numbers of Dec 22, so a real change does not break the tests of the tool |

## The tools

| Tool | In | Out |
|---|---|---|
| `numbers` | nothing | every number: file, field, name on the screen, unit, now, published, limits; the shots; the history; `version`; errors |
| `play` | `shot?`, `changes?: { file, field, value }[]` | without `shot`: each of the 19 with what changed from the published game; with it: the two sentences, each moment beside the published one, the address for the picture. `tried: true` when the numbers are not in the files |
| `change` | `changes`, `version`, `request`, `reason` | what `play` answers, and the new `version` |
| `bring_back` | `file`, `field`, `to: 'before' \| 'published'`, `version`, `request` | the same |

## Tasks

1. **Edit.** Test: every number of the three files, one by one, set to another value inside its limits: the text reads back with only that field different, one line changed. Unknown field, a list, a text in a number, out of the limits: refused with the field.
2. **`lab.ts`**, tested on a copy of the folder: `play` with the cushion at 0.80 names the four shots and writes nothing; `change` writes one line and one entry of history; an old version is refused and writes nothing; two changes with one bad write nothing; `bring_back` to before and to published; a broken file is told, and a change over it refused.
3. **The server**, tested as a process: handshake, list, one call, a tool error as `isError`, unknown method, a broken line.
4. **`?t=`** and the picture.
5. **Goal script:** through the server, with the IDE open: the cushion 0.75 to 0.80; within 2 s and with no click the screen shows it, ball 3 falls in the bottom middle pocket, the published path stays; only `physics.json` and `history.json` changed; no request of the page writes. Then `bring_back`, and the files as they were. An official MCP client lists and calls the tools.

## What could hurt

| Case | Expected |
|---|---|
| Two agents change at once | One writes at a time (a lock outside the folder), and the second is refused by the version |
| He or an agent edits by hand in between | Same |
| The history is broken | Nothing is written, and the error says it is the history |
| `origin/main` not there | Works; no comparison, and it says so |
| A change in the size of a table | Done, with a warning: balls saved in open matches may end outside |
