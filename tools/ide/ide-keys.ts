// The IDE's keys. The table page hands its own here too (app.tsx), so they work wherever the focus is.
export type Actions = { playOrStop: () => void; pause: () => void; fullscreen: () => void; step: (by: 1 | -1) => void; move: (by: 1 | -1) => void };

// aiming: with the focus on the table and in "Eu jogo" the other keys are the game's (Espaço shoots, arrows and WASD aim)
export function onKey(e: KeyboardEvent, a: Actions, aiming = false) {
  const at = e.target as Element | null; // may belong to the table's document: no instanceof across the two
  const ctrl = e.ctrlKey || e.metaKey;
  const key = e.key.toLowerCase();
  let act: (() => void) | undefined;
  if (ctrl && key === 'enter') act = a.playOrStop;
  else if (!ctrl && !e.altKey && key === 'f') act = a.fullscreen;
  else if (!ctrl && !e.altKey && !aiming) {
    // Space presses a button reached by the keyboard. One only clicked with the mouse keeps an unseen focus, and there it pauses
    if (key === ' ' && !at?.matches?.('button:focus-visible')) act = a.pause;
    else if (key === 'arrowright') act = () => a.step(1);
    else if (key === 'arrowleft') act = () => a.step(-1);
    else if (at?.closest?.('#inspector, #moments')) act = undefined; // there up and down scroll the panel
    else if (key === 'arrowdown') act = () => a.move(1);
    else if (key === 'arrowup') act = () => a.move(-1);
  }
  if (!act) return;
  e.preventDefault();
  if (!e.repeat || key.startsWith('arrow')) act(); // a key held down would play and stop, play and stop
}
