// The paths over the picture: solid up to where the ball is, faint from there on. A dot where a ball starts, a ring where it stops.
// Only from the top, where a place on the table and a place on the screen go together in a straight line.
import type { GameScene } from '../../src/client/scene.ts';
import type { LabShot } from './shots.ts';
import { ballName, pathOf, placesAt, traced, type Played } from './play.ts';

const NS = 'http://www.w3.org/2000/svg';
const DARK = '#0b2418'; // under every line, to stand out on the green and on the wood
const WHITE = '#f7f4ea';
const AMBER = '#ffc857'; // the other balls; never red, that reads badly on green and looks like an error
type Point = [number, number];

function make<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>, into: Element): SVGElementTagNameMap[K] {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  into.append(e);
  return e;
}

export function createPaths(svg: SVGSVGElement, canvas: HTMLCanvasElement, scene: GameScene, shot: LabShot, played: Played) {
  const ids = traced(shot, played);
  const line = (into: Element, stroke: string, width: number, opacity = 1) =>
    make('polyline', { fill: 'none', stroke, 'stroke-width': width, 'stroke-opacity': opacity, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, into);

  // the lines leave a hole for each ball, or they would hide it
  const defs = make('defs', {}, svg);
  const mask = make('mask', { id: 'balls', maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: '100%', height: '100%' }, defs);
  make('rect', { width: '100%', height: '100%', fill: '#fff' }, mask);
  const holes = shot.balls.map((b) => ({ id: b.id, el: make('circle', { fill: '#000' }, mask) }));
  const lines = make('g', { mask: 'url(#balls)' }, svg);
  const marks = make('g', {}, svg);
  // the cue ball last and thinner: where two paths are one on the other, both show
  const balls = [...ids].sort((a, b) => b - a).map((id) => {
    const colour = id === 0 ? WHITE : AMBER;
    const width = id === 0 ? 0 : 1.5;
    const path = pathOf(played, id);
    const rest = line(lines, colour, 2 + width, 0.55);
    const under = line(lines, DARK, 6.5 + width, 0.6);
    return { id, colour, path, rest, under, done: line(lines, colour, 3 + width) };
  });

  // table to screen, asked to the game's own pickTable at two places
  function projection(): ((p: { x: number; y: number }) => Point) | null {
    const w = innerWidth;
    const h = innerHeight;
    const at = (fx: number, fy: number) => ({ sx: w * fx, sy: h * fy, p: scene.pickTable(w * fx, h * fy) });
    const a = at(0.42, 0.42);
    const b = at(0.58, 0.58);
    if (!a.p || !b.p) return null;
    const kx = (b.sx - a.sx) / (b.p.x - a.p.x);
    const ky = (b.sy - a.sy) / (b.p.y - a.p.y);
    const { p } = a;
    return ({ x, y }) => [a.sx + (x - p.x) * kx, a.sy + (y - p.y) * ky];
  }

  let size = '';
  let points = new Map<number, Point[]>(); // each path on the screen
  let to: ((p: { x: number; y: number }) => Point) | null = null;
  let radius = 0;
  let taken: { at: Point; w: number }[] = []; // the labels already in place
  let starts: { id: number; at: Point; dot: SVGCircleElement }[] = [];

  // the part that does not change while the shot plays
  function layOut() {
    to = projection();
    if (!to) return;
    const place = to;
    const [x0] = place({ x: 0, y: 0 });
    const [x1] = place({ x: 1, y: 0 });
    radius = (x1 - x0) * played.table.R;
    marks.replaceChildren();
    points = new Map(balls.map(({ id, path }) => [id, path.map(place)]));
    starts = [];
    taken = [];
    const names = ids.map((id) => ballName(shot.mode, id));
    for (const { id, colour, rest } of balls) {
      const all = points.get(id)!;
      rest.setAttribute('points', all.join(' '));
      const start = all[0];
      const end = all[all.length - 1];
      const fell = played.potted.find((p) => p.ball === id);
      starts.push({ id, at: start, dot: make('circle', { cx: start[0], cy: start[1], r: 5, fill: colour, stroke: DARK, 'stroke-width': 2 }, marks) });
      // two balls in one pocket: a ring around the other, and one label
      const same = fell ? played.potted.filter((p) => p.pocket === fell.pocket) : [];
      const nth = same.findIndex((p) => p.ball === id);
      make('circle', { cx: end[0], cy: end[1], r: radius + 4 + Math.max(0, nth) * 5, fill: 'none', stroke: colour, 'stroke-width': 3 }, marks);
      // two reds in a break are "Vermelha" and "Vermelha": those names tell nothing
      const name = ballName(shot.mode, id);
      if (names.filter((n) => n === name).length === 1) label(start, name, colour);
      if (nth < 1) label(end, same.length > 1 ? 'caem aqui' : fell ? 'cai aqui' : 'para aqui', colour);
    }
  }
  // above, below or beside the mark: where it covers the least of the paths and of the other labels
  function label([x, y]: Point, text: string, colour: string) {
    const w = text.length * 8.5;
    const gap = radius + 16;
    const spots: Point[] = [[x, y - gap], [x, y + gap], [x + gap + w / 2 - 4, y], [x - gap - w / 2 + 4, y]];
    const covers = ([cx, cy]: Point) => {
      const inside = ([px, py]: Point) => Math.abs(px - cx) < w / 2 + 3 && Math.abs(py - cy) < 11;
      const outside = cx < w / 2 || cx > innerWidth - w / 2 || cy < 12 || cy > innerHeight - 12;
      const others = taken.filter((o) => Math.abs(o.at[0] - cx) < (o.w + w) / 2 && Math.abs(o.at[1] - cy) < 20).length;
      return [...points.values()].flat().filter(inside).length + (outside ? 1e4 : 0) + others * 1e3;
    };
    const at = spots.map((spot) => ({ spot, n: covers(spot) })).reduce((a, b) => (b.n < a.n ? b : a)).spot;
    taken.push({ at, w });
    make('text', { x: at[0], y: at[1] + 5, fill: colour, stroke: DARK, 'stroke-width': 4, 'paint-order': 'stroke', 'text-anchor': 'middle' }, marks).textContent = text;
  }

  return {
    draw(t: number, visible: boolean) {
      svg.style.display = visible ? '' : 'none';
      if (!visible) return;
      const now = `${canvas.clientWidth}x${canvas.clientHeight}`;
      if (now !== size || !to) {
        layOut();
        if (!to) return;
        size = now;
      }
      const places = placesAt(played, t);
      for (const { id, el } of holes) {
        const b = places.find((x) => x.id === id)!;
        const [x, y] = to(b);
        el.setAttribute('cx', String(x));
        el.setAttribute('cy', String(y));
        el.setAttribute('r', String(b.pocketed ? 0 : radius + 1.5));
      }
      // the dot of the start would cover the ball that is still there
      for (const { id, at, dot } of starts) {
        const b = places.find((x) => x.id === id)!;
        const [x, y] = to(b);
        dot.style.display = b.pocketed || Math.hypot(x - at[0], y - at[1]) > radius ? '' : 'none';
      }
      for (const { id, path, under, done } of balls) {
        const all = points.get(id)!;
        const b = places.find((x) => x.id === id)!;
        const part = b.pocketed ? all : [...all.slice(0, path.findLastIndex((p) => p.t <= t) + 1), to(b)];
        const value = t <= 0 ? '' : part.join(' ');
        under.setAttribute('points', value);
        done.setAttribute('points', value);
      }
    },
  };
}
