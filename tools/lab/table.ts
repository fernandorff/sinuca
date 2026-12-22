// The table for the next shot in "Eu jogo". No DOM.
import type { BallPos, Table } from '../../src/shared/table.ts';

type P = { x: number; y: number };

// the balls that fell stay out, but the cue ball comes back: to its place in the test shot (home) or, taken, to the first free
// one of a net of points
export function afterShot(end: BallPos[], table: Table, home: P, fits: (p: P) => boolean): BallPos[] {
  return end.filter((b) => b.id === 0 || !b.pocketed).map((b) => (b.pocketed ? { ...b, ...freePlace(table, home, fits), pocketed: false } : b));
}

function freePlace({ L, W, R }: Table, { x, y }: P, fits: (p: P) => boolean): P {
  if (fits({ x, y })) return { x, y };
  for (let x = R; x <= L - R; x += 2 * R) for (let y = R; y <= W - R; y += 2 * R) if (fits({ x, y })) return { x, y };
  return { x, y };
}
