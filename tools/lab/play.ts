// A test shot, played: the whole of it at once, its moments in words and how it ends. No DOM; the table page and the shell both
// call it, so only the time travels between them.
import { simulate, type SimEvent } from '../../src/shared/physics.ts';
import { COLOR_NAME } from '../../src/shared/log.ts';
import type { Mode } from '../../src/shared/rules/index.ts';
import { SNOOKER_COLOR_BASE, tableFrom, type BallPos, type Table } from '../../src/shared/table.ts';
import type { Data } from './data.ts';
import { tableOf, type LabShot } from './shots.ts';

export const STEPS = 240; // of the physics, in one second
const FRAMES = 60; // places kept by simulate, in one second

// one hit, rail or pocket. key: the same one in another game, by the balls themselves, since fifteen of them are called "Vermelha"
export type Single = { key: string; ball: number; t: number; x: number; y: number };
// speed: how fast the ball arrives, in m/s. all: the equal ones of the same instant, which are one line
export type Moment = { t: number; kind: SimEvent['kind']; text: string; speed: number; all: Single[] };
type Turn = { ball: number; t: number; x: number; y: number };
export type Played = {
  table: Table;
  frames: BallPos[][];
  events: SimEvent[];
  turns: Turn[]; // the exact place of a ball at each hit and rail
  duration: number; // seconds from the hit of the cue to the last ball standing still
  moments: Moment[];
  potted: { ball: number; pocket: number }[];
};

const POCKETS = ['no canto de cima, à esquerda', 'no canto de cima, à direita', 'no canto de baixo, à direita', 'no canto de baixo, à esquerda', 'no meio, em cima', 'no meio, embaixo'];
export const pocketName = (i: number) => POCKETS[i];

// "Branca", "Bola 3", "Vermelha", "Preta"
export function ballName(mode: Mode, id: number): string {
  if (id === 0) return 'Branca';
  if (mode === 'eightball' || mode === 'free') return `Bola ${id}`;
  if (mode === 'matamata') return id <= 4 ? 'Vermelha' : 'Amarela';
  const value = mode === 'sinuca' ? id : id <= 15 ? 1 : id - SNOOKER_COLOR_BASE;
  return COLOR_NAME[value][0].toUpperCase() + COLOR_NAME[value].slice(1);
}
const lower = (s: string) => s[0].toLowerCase() + s.slice(1);

function railName({ x, y }: { x: number; y: number }, { L, W }: Table): string {
  const near: [number, string][] = [[x, 'da esquerda'], [L - x, 'da direita'], [y, 'de cima'], [W - y, 'de baixo']];
  return near.sort((a, b) => a[0] - b[0])[0][1];
}

export function playShot({ mode, balls, shot }: LabShot, { physics, tables, modes }: Data): Played {
  const table = tableFrom(tables[tableOf(mode)]);
  const { events, frames, steps } = simulate(balls, shot, undefined, table, physics, modes.powers);
  // played again for what the result does not keep: the real speed of the balls (the `v` of an event is only the part of it that
  // goes against the other ball or the rail) and their exact place at each event, between two frames
  const name = (id: number) => ballName(mode, id);
  const moments: Moment[] = [];
  const turns: Turn[] = [];
  const todo = [...events];
  let before = new Map<number, number>(); // speed of each ball at the end of the step before: how it arrives
  simulate(balls, shot, (bodies, step) => {
    while (todo[0]?.step === step) {
      const e = todo.shift()!;
      const t = step / STEPS;
      const arrives = (id: number) => before.get(id) ?? 0;
      const place = (id: number) => bodies.find((b) => b.id === id)!;
      for (const id of e.kind === 'hit' ? [e.a, e.b] : e.kind === 'cushion' ? [e.ball] : []) turns.push({ ball: id, t, x: place(id).x, y: place(id).y });
      const add = (id: number, text: string, speed: number, key: string) => moments.push({ t, kind: e.kind, text, speed, all: [{ key: `${e.kind} ${key}`, ball: id, t, x: place(id).x, y: place(id).y }] });
      if (e.kind === 'hit') {
        const [by, on] = arrives(e.a) >= arrives(e.b) ? [e.a, e.b] : [e.b, e.a];
        // in a break the hit crosses several still balls in one step, and there only the event knows how strong it was
        add(by, `${name(by)} bateu na ${lower(name(on))}`, Math.max(arrives(by), e.v ?? 0), `${e.a} ${e.b}`);
      } else if (e.kind === 'cushion') {
        const rail = railName(place(e.ball), table);
        add(e.ball, `${name(e.ball)} na tabela ${rail}`, arrives(e.ball), `${e.ball} ${rail}`);
      }
      else add(e.ball, `${name(e.ball)} cai ${pocketName(e.pocket)}`, arrives(e.ball), `${e.ball}`);
    }
    before = new Map(bodies.map((b) => [b.id, Math.sqrt(b.vx * b.vx + b.vy * b.vy)]));
  }, table, physics, modes.powers);
  return {
    table,
    frames,
    events,
    turns,
    duration: steps / STEPS,
    moments: together(moments),
    potted: events.flatMap((e) => (e.kind === 'pocket' ? [{ ball: e.ball, pocket: e.pocket }] : [])),
  };
}

// "Vermelha bateu na vermelha" six times in the same hundredth of a second is one line
function together(moments: Moment[]): Moment[] {
  const out: Moment[] = [];
  for (const m of moments) {
    const same = out.find((o) => o.text === m.text && m.t - o.t < 0.01);
    if (same) {
      same.all.push(...m.all);
      same.speed = Math.max(same.speed, m.speed);
    } else out.push({ ...m });
  }
  return out;
}

// where a ball goes, from the start until it stops or falls, with the exact corners at the hits
export function pathOf({ frames, turns, potted, table }: Played, ball: number): { t: number; x: number; y: number }[] {
  const j = frames[0].findIndex((b) => b.id === ball);
  const seen = frames.map((f, i) => ({ ...f[j], t: i / FRAMES })).filter((b) => !b.pocketed).map(({ t, x, y }) => ({ t, x, y }));
  const path = [...seen, ...turns.filter((c) => c.ball === ball)].sort((a, b) => a.t - b.t);
  const fell = potted.find((p) => p.ball === ball);
  return fell ? [...path, { ...table.pockets[fell.pocket], t: Infinity }] : path;
}

// where every ball is at a moment, between two frames too, for slow motion
export function placesAt({ frames, duration }: Played, t: number): BallPos[] {
  if (t >= duration) return frames[frames.length - 1];
  const at = Math.max(0, t) * FRAMES;
  const i = Math.min(Math.floor(at), frames.length - 1);
  const next = frames[Math.min(i + 1, frames.length - 1)];
  return frames[i].map((b, j) => (b.pocketed || next[j].pocketed ? b : { ...b, x: b.x + (next[j].x - b.x) * (at - i), y: b.y + (next[j].y - b.y) * (at - i) }));
}

// the balls worth a path: all of them on a table with few, and only the cue ball and the ones that fall in a break
export function traced({ balls }: LabShot, { frames, potted }: Played): number[] {
  const last = frames[frames.length - 1];
  const moved = balls.filter((b, j) => last[j].pocketed || Math.abs(last[j].x - b.x) + Math.abs(last[j].y - b.y) > 0.002).map((b) => b.id);
  return balls.length <= 4 ? moved : moved.filter((id) => id === 0 || potted.some((p) => p.ball === id));
}

// one sentence: what falls
export function verdict({ mode }: LabShot, { potted }: Played): string {
  if (!potted.length) return 'Nenhuma bola cai.';
  const cue = potted.some((p) => p.ball === 0);
  const others = potted.filter((p) => p.ball !== 0);
  const first = others.length === 1 ? `${withArticle(ballName(mode, others[0].ball))} cai ${pocketName(others[0].pocket)}` : others.length ? `Caem ${others.length} bolas` : '';
  return [first, cue ? 'A branca cai: falta' : ''].filter(Boolean).map((s) => s + '.').join(' ');
}
export const withArticle = (name: string) => 'A ' + lower(name);
