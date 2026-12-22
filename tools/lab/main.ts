// The lab's table: the game's own scene and physics, with the lab's time. One test shot for each load of the page: a scene cannot
// be undone, so another one is another address. With &mode=play he aims and shoots from there, with the game's own controls.
import { advanceScene, drawScene, realFrame, realNow } from './clock-page.ts';
import { createControls } from '../../src/client/controls.ts';
import { createScene } from '../../src/client/scene.ts';
import { createLayer } from '../../src/client/ui3d/layer.ts';
import { cueOk } from '../../src/shared/room.ts';
import type { Shot } from '../../src/shared/physics.ts';
import type { GameState } from '../../src/shared/rules/index.ts';
import type { BallPos } from '../../src/shared/table.ts';
import { besideOf, differenceOf } from './compare.ts';
import type { DataAnswer } from './data.ts';
import { createPaths } from './paths.ts';
import { placesAt, playShot, STEPS, type Played } from './play.ts';
import { createPlayer } from './player.ts';
import { SPEEDS, type CmdMessage, type ShotMessage, type StateMessage, type View } from './protocol.ts';
import { labShots, tableOf, type LabShot } from './shots.ts';
import { afterShot } from './table.ts';

const tell = (m: StateMessage | ShotMessage) => parent.postMessage(m, location.origin);

const asked = new URLSearchParams(location.search);
const answer = await fetch('/lab/data');
if (!answer.ok) throw new Error(await answer.json());
const { now, published } = (await answer.json()) as DataAnswer;
const shots = labShots(now.tables);
const index = Math.max(0, shots.findIndex((s) => s.id === asked.get('shot')));
const test = shots[index]; // the test shot of the address
const playing = asked.get('mode') === 'play';
if (playing) {
  document.body.classList.add('play');
  createLayer(realFrame);
}
let view: View = asked.get('view') === 'aim' ? 'aim' : 'top';

const canvas = document.querySelector<HTMLCanvasElement>('#c')!;
const svg = document.querySelector<SVGSVGElement>('#paths')!;
const scene = createScene(canvas, test.mode);
// it goes down to the simple picture when it reads few frames a second, and here it reads the lab's clock
scene.lowQuality = () => {};

// the shot on the table: the test one, or his
let shot = test;
let played: Played;
let player: ReturnType<typeof createPlayer>;
let paths: ReturnType<typeof createPaths>;
let angle = 0;
let striking = false;
let next = 0; // the first moment not shown yet
// how long the cue takes from the start of its move to the ball: the numbers of `strike` in scene.ts
const strikeTime = (power: number) => (110 + 60 + (1 - power) * 70) / 1000;

function load(another: LabShot) {
  shot = another;
  played = playShot(shot, now);
  // the published path, only where there is something to see beside the new one
  const old = published && playShot(playing ? shot : labShots(published.tables)[index], published);
  const was = old && (!differenceOf(played, old).same || besideOf(played, old).some((x) => x !== 'igual')) ? old : null;
  const speed = player?.speed;
  // his shot starts with the move of the cue, or Tacar would feel late; and it rests on the end
  player = playing ? createPlayer(played.duration, -strikeTime(shot.shot.power) - 0.001, false) : createPlayer(played.duration);
  if (speed) player.speed = speed;
  svg.replaceChildren();
  paths = createPaths(svg, canvas, scene, shot, played, was);
  angle = Math.atan2(shot.shot.dy, shot.shot.dx);
  scene.setShotGiant(shot.shot.item === 'giant');
}
load(test);
const askedSpeed = Number(asked.get('speed'));
if (SPEEDS.includes(askedSpeed)) player!.speed = askedSpeed;
// loaded again because a number changed: it goes on paused or stopped, as it was
if (asked.get('run') === '0') player!.stop();
else if (asked.has('t')) player!.seek(Number(asked.get('t')) || 0);

// everything the picture needs for the time of now
function draw() {
  const { t } = player;
  scene.setBalls(placesAt(played, t));
  if (t >= 0) striking = false;
  // the cue rests on the aim until it moves; from there on the scene moves it
  const { power, spinX, spinY, item } = shot.shot;
  if (!striking) scene.setCue(t < 0, angle, power * 0.5, { power, spinX, spinY, item: item ?? null });
  const white = placesAt(played, t).find((b) => b.id === 0)!;
  scene.follow(t > 0 && !white.pocketed ? white : null);
  if (t <= 0) scene.setCamera(view, angle);
  paths.draw(t, view === 'top');
}

function tellState() {
  document.body.classList.toggle('bad-cue', badCue);
  const { t, running, paused, speed } = player;
  tell({ lab: 'state', shot: test.id, play: playing, aiming, badCue, running: running && !aiming, paused: paused && !aiming, speed, view, t: aiming ? 0 : t, fps });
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

// "Eu jogo". Everything of the aim is the game's: this only says from where, and takes the shot
const KEPT = 'lab-play';
type Kept = { id: string; table: string; balls: BallPos[]; aim: { angle: number; power: number; spinX: number; spinY: number }; shot: Shot | null };
const tableNow = JSON.stringify(now.tables[tableOf(test.mode)]);
let aiming = false;
let badCue = false;
const kept: Kept = { id: test.id, table: tableNow, balls: test.balls, aim: { angle, power: test.shot.power, spinX: test.shot.spinX, spinY: test.shot.spinY }, shot: null };
if (playing && asked.get('keep') === '1') {
  // a number changed under him: he goes on from where he was, unless the table has another size
  const before: Kept | null = JSON.parse(sessionStorage.getItem(KEPT) ?? 'null');
  if (before?.id === test.id && before.table === tableNow) Object.assign(kept, before);
}
const keep = () => sessionStorage.setItem(KEPT, JSON.stringify(kept));
const cueFits = (balls: BallPos[]) => (p: { x: number; y: number }) => cueOk({ mode: test.mode, ballInHand: 'anywhere', balls } as GameState, p);
const first = { ...kept.aim };
const controls = playing
  ? createControls(canvas, document.querySelector<HTMLElement>('#controls')!, scene, {
      onAim({ angle, power, spinX, spinY }) {
        kept.aim = { angle, power, spinX, spinY };
        keep();
      },
      onMoveCue(p, valid) {
        const balls = kept.balls.map((b) => (b.id === 0 ? { ...b, ...p } : b));
        badCue = !valid;
        scene.setBalls(balls);
        // only a place where it can be is kept
        if (valid) {
          kept.balls = balls;
          keep();
        }
        tellState();
      },
      onShoot(his) {
        // nothing moved from the test shot: that very shot, because the angle and back changes the last digits
        const { dx, dy, power, spinX, spinY } = his;
        const t = test.shot;
        const untouched = Math.abs(his.dx - t.dx) + Math.abs(his.dy - t.dy) < 1e-8 && his.power === t.power && his.spinX === t.spinX && his.spinY === t.spinY && his.item === t.item;
        kept.aim = { angle: Math.atan2(dy, dx), power, spinX, spinY };
        kept.shot = untouched ? t : his;
        keep();
        take();
      },
      onCall() {},
    }, first)
  : null;

function take() {
  aiming = false;
  controls!.enable(null);
  load({ ...test, balls: kept.balls, shot: kept.shot! });
  tell({ lab: 'shot', balls: kept.balls, shot: kept.shot! });
  jumped();
  tellState();
}

function aim() {
  aiming = true;
  badCue = false;
  kept.shot = null;
  keep();
  striking = false;
  svg.style.display = 'none';
  scene.setShotGiant(false);
  scene.follow(null);
  scene.setBalls(kept.balls);
  advanceScene(1000); // a ball still falling ends its fall
  drawScene();
  controls!.enable({ ballInHand: 'anywhere', cue: kept.balls.find((b) => b.id === 0)!, cueValid: cueFits(kept.balls), mustCall: false });
  // enable lets go of the power
  if (test.shot.item) controls!.setItem(test.shot.item);
  drawScene();
  tellState();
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
  if (aiming) {
    advanceScene(Math.min(gap, 250));
    drawScene();
    if (now - told >= 1000) {
      told = now;
      tellState();
    }
    return;
  }
  const before = player.t;
  const STRIKE = strikeTime(shot.shot.power);
  const { ms, over } = player.tick(gap);
  if (ms) {
    advanceScene(ms);
    if (over) jumped();
    else {
      if (before < -STRIKE && player.t >= -STRIKE && player.t < 0) {
        striking = true;
        void scene.strike(angle, shot.shot.power);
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
  else if (aiming && m.cmd !== 'view') {
    if (m.cmd === 'play') document.querySelector<HTMLButtonElement>('#shoot')!.click();
    return;
  } else if (playing && m.cmd === 'stop') return aim();
  else if (playing && m.cmd === 'follow') {
    // the shot ends at once, or a ball still on the way to its pocket would stay on the table
    player.seek(played.duration);
    jumped();
    const end = placesAt(played, Infinity);
    kept.balls = afterShot(end, played.table, test.balls.find((b) => b.id === 0)!, cueFits(end));
    return aim();
  } else if (m.cmd === 'toggle') {
    const { t } = player;
    player.toggle();
    if (player.t < t) jumped(); // it went back to the start
  } else if (m.cmd === 'view') {
    view = m.value;
    // the controls have a view of their own: the shell's button presses theirs, that is hidden here
    if (controls && controls.camMode !== view) document.querySelector<HTMLButtonElement>('#cam')!.click();
    if (!aiming) {
      scene.setCamera(view, angle);
      drawScene(); // the paths ask the camera, so it moves first
      draw();
    }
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
  if (!aiming) draw();
}).observe(canvas);

scene.setCamera(view, angle);
scene.follow(null);
if (controls && view === 'aim') document.querySelector<HTMLButtonElement>('#cam')!.click();
if (!playing) {
  jumped();
  tellState();
} else if (kept.shot) take();
else aim();
frame();
