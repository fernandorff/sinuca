// The lab's table: the game's own scene and physics, with the lab's time. One shot for each load of the page: a scene cannot be
// undone, so another shot is another address.
import { advanceScene, drawScene, realFrame, realNow } from './clock-page.ts';
import { createScene } from '../../src/client/scene.ts';
import { besideOf, differenceOf } from './compare.ts';
import type { DataAnswer } from './data.ts';
import { createPaths } from './paths.ts';
import { placesAt, playShot, STEPS } from './play.ts';
import { createPlayer } from './player.ts';
import { SPEEDS, type CmdMessage, type StateMessage, type View } from './protocol.ts';
import { labShots } from './shots.ts';

const tell = (m: StateMessage) => parent.postMessage(m, location.origin);

const asked = new URLSearchParams(location.search);
const answer = await fetch('/lab/data');
if (!answer.ok) throw new Error(await answer.json());
const { now, published } = (await answer.json()) as DataAnswer;
const shots = labShots(now.tables);
const index = Math.max(0, shots.findIndex((s) => s.id === asked.get('shot')));
const shot = shots[index];
let view: View = asked.get('view') === 'aim' ? 'aim' : 'top';
const played = playShot(shot, now);
// the published path, only where there is something to see beside the new one
const old = published && playShot(labShots(published.tables)[index], published);
const was = old && (!differenceOf(played, old).same || besideOf(played, old).some((x) => x !== 'igual')) ? old : null;
const player = createPlayer(played.duration);
const askedSpeed = Number(asked.get('speed'));
if (SPEEDS.includes(askedSpeed)) player.speed = askedSpeed;
// loaded again because a number changed: it goes on paused or stopped, as it was
if (asked.get('run') === '0') player.stop();
else if (asked.has('t')) player.seek(Number(asked.get('t')) || 0);

const canvas = document.querySelector<HTMLCanvasElement>('#c')!;
const scene = createScene(canvas, shot.mode);
// it goes down to the simple picture when it reads few frames a second, and here it reads the lab's clock
scene.lowQuality = () => {};
scene.setShotGiant(shot.shot.item === 'giant');
const paths = createPaths(document.querySelector<SVGSVGElement>('#paths')!, canvas, scene, shot, played, was);

const { dx, dy, power, spinX, spinY, item } = shot.shot;
const angle = Math.atan2(dy, dx);
// how long the cue takes from the start of its move to the ball: the numbers of `strike` in scene.ts
const STRIKE = (110 + 60 + (1 - power) * 70) / 1000;
let striking = false;
let next = 0; // the first moment not shown yet

// everything the picture needs for the time of now
function draw() {
  const { t } = player;
  scene.setBalls(placesAt(played, t));
  if (t >= 0) striking = false;
  // the cue rests on the aim until it moves; from there on the scene moves it
  if (!striking) scene.setCue(t < 0, angle, power * 0.5, { power, spinX, spinY, item: item ?? null });
  const white = placesAt(played, t).find((b) => b.id === 0)!;
  scene.follow(t > 0 && !white.pocketed ? white : null);
  if (t <= 0) scene.setCamera(view, angle);
  paths.draw(t, view === 'top');
}

function tellState() {
  const { t, running, paused, speed } = player;
  tell({ lab: 'state', shot: shot.id, running, paused, speed, view, t, fps });
}

// a jump: what was under way ends at once, so a ball that fell is already at the bottom of the pocket
function jumped() {
  striking = false;
  const places = placesAt(played, player.t);
  // the scene drops a ball in the pocket nearest to where it last saw it, so each one goes by its own pocket first
  scene.setBalls(places.map((b) => (b.pocketed ? { ...b, ...played.table.pockets[played.potted.find((p) => p.ball === b.id)!.pocket], pocketed: false } : b)));
  scene.setBalls(places);
  advanceScene(1000);
  next = played.events.findIndex((e) => e.step / STEPS > player.t);
  if (next < 0) next = played.events.length;
  // after the scene has ended its effects: the end of a strike hides the cue
  drawScene();
  draw();
  drawScene();
}

function flashes() {
  for (; next < played.events.length && played.events[next].step / STEPS <= player.t; next++) {
    const e = played.events[next];
    if (e.kind !== 'hit') continue;
    const now = placesAt(played, e.step / STEPS);
    const a = now.find((b) => b.id === e.a)!;
    const b = now.find((x) => x.id === e.b)!;
    scene.flash((a.x + b.x) / 2, (a.y + b.y) / 2, Math.min(1, (e.v ?? 1) / 2.5));
  }
}

let last = realNow();
let told = 0;
let fps = 0;
let count = 0;
let counted = last;
function frame() {
  realFrame(frame);
  const now = realNow();
  const gap = now - last;
  last = now;
  count++;
  if (now - counted >= 1000) {
    fps = Math.round((count * 1000) / (now - counted));
    count = 0;
    counted = now;
  }
  const before = player.t;
  const { ms, over } = player.tick(gap);
  if (ms) {
    advanceScene(ms);
    if (over) jumped();
    else {
      if (before < -STRIKE && player.t >= -STRIKE && player.t < 0) {
        striking = true;
        void scene.strike(angle, power);
      }
      draw();
      flashes();
      drawScene();
    }
  }
  // the time on the shell's bar moves 20 times a second
  if (now - told >= 50 && (ms || now - told >= 1000)) {
    told = now;
    tellState();
  }
}

addEventListener('message', (e: MessageEvent<CmdMessage>) => {
  if (e.origin !== location.origin || e.data?.lab !== 'cmd') return;
  const m = e.data;
  if (m.cmd === 'speed') player.speed = m.value;
  else if (m.cmd === 'toggle') player.toggle();
  else if (m.cmd === 'view') {
    view = m.value;
    scene.setCamera(view, angle);
    drawScene(); // the paths ask the camera, so it moves first
    draw();
  } else {
    if (m.cmd === 'play') player.play();
    else if (m.cmd === 'stop') player.stop();
    else if (m.cmd === 'step') player.step(m.by);
    else if (m.cmd === 'seek') player.seek(m.t);
    jumped();
  }
  tellState();
});
// after the scene's own observer, that gives the canvas its new size
new ResizeObserver(() => {
  drawScene();
  draw();
}).observe(canvas);

scene.setCue(true, angle, power * 0.5, { power, spinX, spinY, item: item ?? null });
scene.setCamera(view, angle);
scene.follow(null);
jumped();
tellState();
frame();
