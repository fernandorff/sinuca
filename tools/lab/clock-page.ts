// The lab's clock in place of the page's. scene.ts reads performance.now() when an effect starts (the cue, a falling ball, a
// flash) and the time of requestAnimationFrame while it moves: both have to be the lab's, or an effect would run on its own.
// The scene draws only when the lab asks (drawScene), because a falling ball turns a little at every picture, paused or not.
// Must be the first import of the page, and import nothing, to be in place before the scene loads. It never goes back.
export const realNow = performance.now.bind(performance);
export const realFrame = window.requestAnimationFrame.bind(window);
let at = realNow();
let waiting: FrameRequestCallback[] = [];
performance.now = () => at;
window.requestAnimationFrame = (callback) => waiting.push(callback);
export const advanceScene = (ms: number) => void (at += ms);
export function drawScene() {
  const now = waiting;
  waiting = [];
  for (const callback of now) callback(at);
}
