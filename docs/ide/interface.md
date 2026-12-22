# The interface in 3D

Every element of the game's interface is a lit 3D body made of what a pool bar is made of: wood, felt, brass, chalk and ivory. The page still does the layout, the text, the typing, the touch and the screen reader; a layer behind the text draws the bodies.

See all of it live: `npm run ide`, tool **Interface** (http://127.0.0.1:5192/tools/ide/?show=my-turn, and `&size=phone` or `&size=phone-side`). The list is `tools/pieces/catalog.ts`; an agent gets it with the MCP tool `interface`, or with `window.gameInterface` in the open IDE.

## How it works

| File | What it does |
|---|---|
| `src/client/ui3d/materials.ts` | `TOKENS`: the colours, by the name of the material. The wood and felt textures and what brass reflects |
| `src/client/ui3d/shapes.ts` | The solids: slab, frame, well, shadow, letters |
| `src/client/ui3d/pieces.ts` | `PIECES`: what each `data-ui` becomes, with its states |
| `src/client/ui3d/icons.ts` | The figures, in place of emojis |
| `src/client/ui3d/layer.ts` | Finds the elements with `data-ui`, reads their place and draws. One renderer, two floors: one behind the text of the table and the lobby, one between that and the windows. It draws only when something changed |
| `src/client/style.css` | Layout and text. No background, border or shadow on an element with `data-ui` |

- **A new element:** give it `data-ui` with a piece from the list. A button is a `key` by itself.
- **A new piece:** add it to `PIECES`; the types then ask for its name in `tools/pieces/catalog.ts` and its states in `tools/pieces/specimens.ts`, and `tests/interface.test.ts` asks for a use in the game.
- **A new screen:** `ScreenId` in the catalogue, and how to build it in `tools/pieces/screens.ts`. The IDE says in red when the pieces listed are not the ones on the screen.
- **Colours:** green is the main action, blue is what is on, brass is whose turn it is, red is a warning.

## What is not 3D

The YouTube player (only its frame is), the open list of a select, which belongs to the device, and long texts, which stay flat to be read. Without WebGL the elements get a plain background.
