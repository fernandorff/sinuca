// The test shots of the lab: always the same ones, so that a change in a number shows by itself.
// Names are what Fernando reads in the list. Places in metres, as in src/shared/table.ts.
import type { Item, Shot } from '../../src/shared/physics.ts';
import { MODES, type Mode } from '../../src/shared/rules/index.ts';
import { SNOOKER, matamataRack, rack, sinucaRack, snookerRack, type BallPos } from '../../src/shared/table.ts';
import type { Tables } from './data.ts';

export type LabShot = { id: string; group: string; name: string; mode: Mode; balls: BallPos[]; shot: Shot };
type Point = { x: number; y: number };

const ball = (id: number, x: number, y: number): BallPos => ({ id, x, y, pocketed: false });

// which table of tables.json a mode is played on
export const tableOf = (mode: Mode): keyof Tables => (MODES[mode].table === SNOOKER ? 'snooker' : 'pool');

// the angle that sends `target` to `to`: aim at the place of the cue ball at the hit. R: radius of a ball
function cut(R: number, cue: Point, target: Point, to: Point): number {
  const d = Math.hypot(to.x - target.x, to.y - target.y);
  const ghost = { x: target.x - ((to.x - target.x) / d) * 2 * R, y: target.y - ((to.y - target.y) / d) * 2 * R };
  return Math.atan2(ghost.y - cue.y, ghost.x - cue.x);
}

type More = { spinX?: number; spinY?: number; item?: Item };
function make(id: string, group: string, name: string, mode: Mode, balls: BallPos[], angle: number, power: number, more: More = {}): LabShot {
  // rounded: sine and cosine may differ in the last bit from one machine to another
  const round = (n: number) => Math.round(n * 1e9) / 1e9;
  return { id, group, name, mode, balls, shot: { dx: round(Math.cos(angle)), dy: round(Math.sin(angle)), power, spinX: 0, spinY: 0, ...more } };
}

const corner = { x: 0, y: 0 };
const straight = [ball(0, 0.8, 0.635), ball(1, 1.4, 0.635)];

const BASIC = 'Básicas';
const RAIL = 'Tabelas';
const POCKET = 'Caçapas';
const BREAK = 'Saídas';
const POWER = 'Poderes';

// the balls of a break and the aim of a cut follow the measures of the table
export function labShots({ pool, snooker }: Tables): LabShot[] {
  const [cue, red] = sinucaRack(snooker);
  return [
    make('stun', BASIC, 'Parada no meio', 'eightball', straight, 0, 0.3),
    make('follow', BASIC, 'Seguida', 'eightball', straight, 0, 0.3, { spinY: 0.8 }),
    make('draw', BASIC, 'Puxada', 'eightball', straight, 0, 0.35, { spinY: -0.9 }),
    make('cut-30', BASIC, 'Corte de 30°', 'eightball', [ball(0, 1.5, 0.9), ball(2, 0.8, 0.5)], cut(pool.ball, { x: 1.5, y: 0.9 }, { x: 0.8, y: 0.5 }, corner), 0.35),
    make('thin-cut', BASIC, 'Corte fino', 'eightball', [ball(0, 1.1, 0.95), ball(4, 0.75, 0.3)], cut(pool.ball, { x: 1.1, y: 0.95 }, { x: 0.75, y: 0.3 }, corner), 0.4),
    make('one-rail', RAIL, 'Uma tabela para o meio', 'eightball', [ball(0, 0.8, 0.75), ball(3, 1.6, 0.6)], -0.22, 0.45),
    make('three-rails', RAIL, 'Branca em três tabelas', 'eightball', [ball(0, 0.6, 0.9)], -0.62, 0.6),
    make('rail-spin', RAIL, 'Tabela com efeito', 'eightball', [ball(0, 0.8, 0.9)], -1.3, 0.4, { spinX: 0.9 }),
    make('straight-corner', POCKET, 'Reta no canto', 'eightball', [ball(0, 0.85, 0.85), ball(5, 0.5, 0.5)], Math.PI * 1.25, 0.3),
    make('straight-side', POCKET, 'Reta no meio', 'eightball', [ball(0, 1.27, 0.9), ball(6, 1.27, 0.5)], -Math.PI / 2, 0.3),
    make('along-rail', POCKET, 'Rente à tabela', 'eightball', [ball(0, 1.3, 0.2), ball(7, 0.8, pool.ball)], cut(pool.ball, { x: 1.3, y: 0.2 }, { x: 0.8, y: pool.ball }, { x: 0, y: pool.ball }), 0.3),
    make('full-power', POCKET, 'Canto com força máxima', 'eightball', [ball(0, 0.85, 0.85), ball(5, 0.5, 0.5)], Math.PI * 1.25, 1),
    make('break-eightball', BREAK, 'Saída da Bola 8', 'eightball', rack(pool), 0.01, 1),
    make('break-matamata', BREAK, 'Saída do Mata-mata', 'matamata', matamataRack(pool), 0.01, 1),
    make('break-sinuca', BREAK, 'Saída da Sinuca', 'sinuca', sinucaRack(snooker), Math.atan2(red.y - cue.y, red.x - cue.x), 0.45),
    make('break-snooker', BREAK, 'Saída do Snooker', 'snooker', snookerRack(snooker), 0, 0.6),
    make('giant', POWER, 'Caçapa gigante', 'powers', [ball(0, 0.9, 0.9), ball(1, 0.5, 0.42)], cut(snooker.ball, { x: 0.9, y: 0.9 }, { x: 0.5, y: 0.42 }, corner) + 0.01, 0.35, { item: 'giant' }),
    make('bomb', POWER, 'Bola explosiva', 'powers', snookerRack(snooker), 0.02, 0.6, { item: 'bomb' }),
    make('ice', POWER, 'Mesa de gelo', 'powers', [ball(0, 0.6, 0.9), ball(1, 1.6, 0.9)], 0, 0.5, { item: 'ice' }),
  ];
}
