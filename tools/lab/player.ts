// The lab's time in one shot: pause, slow motion, one step, any moment, and the start over. No DOM.
// t = 0 is the cue touching the ball. Before it the cue shows the aim; after the last ball stops, the end stays on for a while.
export const BEFORE = 0.8;
export const AFTER = 1.4;
export const STEP = 1 / 60; // one place of the balls in the game
// a window that comes back from the background goes on from where it was, instead of jumping
export const MAX_GAP_MS = 250;

// from: where a shot starts. loop: it plays over and over; without it, it rests on the end
export function createPlayer(duration: number, from = -BEFORE, loop = true) {
  let t = from;
  let running = true;
  let paused = false;
  let speed = 1;
  const clamp = (x: number) => Math.min(duration + AFTER, Math.max(-BEFORE, x));
  return {
    // moves the time and says how much passed in the lab, in ms; `over` when the shot starts again
    tick(realMs: number): { ms: number; over: boolean } {
      if (!running || paused) return { ms: 0, over: false };
      const ms = Math.min(realMs, MAX_GAP_MS) * speed;
      t += ms / 1000;
      if (t <= duration + AFTER) return { ms, over: false };
      if (!loop) {
        t = duration;
        paused = true;
        return { ms, over: false };
      }
      t = from;
      return { ms, over: true };
    },
    play() {
      if (!running) t = from;
      running = true;
      paused = false;
    },
    stop() {
      running = false;
      paused = false;
      t = from;
    },
    toggle() {
      if (running) paused = !paused;
      // go on from the end is to see it again
      if (!loop && !paused && t >= duration) t = from;
    },
    // a step or a jump always leaves it paused, on the moment asked. A step stays between the hit of the cue and the last ball:
    // before and after nothing moves, and the button would look broken
    step(by: 1 | -1) {
      this.seek(Math.min(duration, Math.max(0, t + by * STEP)));
    },
    seek(to: number) {
      running = true;
      paused = true;
      t = clamp(to);
    },
    set speed(x: number) {
      speed = x;
    },
    get speed() {
      return speed;
    },
    get t() {
      return t;
    },
    get running() {
      return running;
    },
    get paused() {
      return paused;
    },
  };
}
