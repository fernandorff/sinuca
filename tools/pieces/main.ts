// The pieces page: one piece or one whole screen for each load, told by the address (?show=lobby).
import { createLayer } from '../../src/client/ui3d/layer.ts';
import { CATALOG } from './catalog.ts';
import { SCREENS } from './screens.ts';
import { showPiece } from './specimens.ts';

createLayer();
const id = new URLSearchParams(location.search).get('show');
const entry = CATALOG.find((e) => e.id === id) ?? CATALOG[0];
if (entry.kind === 'screen') SCREENS[entry.id]();
else showPiece(document.querySelector<HTMLElement>('#ui')!, entry.id);
