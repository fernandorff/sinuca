// Made-up tables for the pieces page: the game's own state, moved to the moment each screen needs.
import { simulate } from '../../src/shared/physics.ts';
import { createRoom, publicRoom, type PublicRoom } from '../../src/shared/room.ts';
import { MODES, newGameFor, type GameState, type Mode } from '../../src/shared/rules/index.ts';

const NAMES = ['Bia', 'Caio', 'Duda', 'Léo', 'Nina', 'Rafa', 'Tati', 'Zeca'];
export type You = { playerId: string; seat: number | null; voted: number[]; kicked: boolean; admitted: number[]; joinId: number | null };
export const YOU: You = { playerId: 'you', seat: 0, voted: [], kicked: false, admitted: [], joinId: null };

export function waiting(mode: Mode, players: number): PublicRoom {
  const s = createRoom('BOLA', 0, mode);
  for (let i = 0; i < players; i++) s.seats[i] = { playerId: `p${i}`, name: NAMES[i], connected: true };
  return publicRoom(s);
}

// a table some shots into the game: the break is the game's own physics, and `down` are the balls already in the pockets
export function playing(mode: Mode, players: number, down: number[] = [], patch: Partial<GameState> = {}): PublicRoom {
  const g = newGameFor(mode, players, 0);
  const shot = { dx: 0.9998, dy: 0.02, power: 0.9, spinX: 0, spinY: 0 };
  const after = simulate(g.balls, shot, undefined, MODES[mode].table).final;
  const cue = g.balls.find((b) => b.id === 0)!;
  const balls = after.map((b) => ({ ...(b.id === 0 && b.pocketed ? cue : b), pocketed: down.includes(b.id) }));
  const log = ['Bia tacou forte e abriu a mesa.', 'Caio não encaçapou.', 'Bia encaçapou uma bola e continua na mesa.', 'Bia não encaçapou.'];
  return { ...waiting(mode, players), phase: 'aiming', shotNo: 4, log, game: { ...g, balls: balls.map((b) => (b.pocketed && !down.includes(b.id) ? { ...b, pocketed: false } : b)), ballInHand: null, ...patch } as GameState };
}
