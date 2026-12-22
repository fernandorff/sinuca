// The numbers of src/shared/data as they come from outside: what a file may hold, and what is wrong with one. The table page, the
// shell, the dev server and the agents all read with this. It takes only types from the game: Vite starts over when a file that
// its config imports changes, and those would bring the numbers along.
import type { Physics, Powers } from '../../src/shared/physics.ts';
import type { SnookerFile, TableFile } from '../../src/shared/table.ts';

export type Tables = { pool: TableFile; snooker: SnookerFile };
export type Modes = { maxSeats: number; seats: Record<string, number[]>; penalty: { sinuca: number; snookerMin: number }; powers: Powers; powerOfColor: Record<string, string> };
export type Data = { physics: Physics; tables: Tables; modes: Modes };
export type FileName = keyof Data;
export const FILES: FileName[] = ['physics', 'tables', 'modes'];

// one change of a number: who asks and why. The newest comes first in history.json
export type HistoryEntry = { date: string; file: FileName; field: string; before: number | string; after: number | string; request: string; reason: string };

// pending: not in the published game yet
export type HistoryLine = HistoryEntry & { pending: boolean };
// what the route /lab/data answers. published: null when origin/main has no such files
export type DataAnswer = { now: Data; published: Data | null; errors: Partial<Record<FileName | 'history', string>>; history: HistoryLine[] };

type Limit = [min: number, max: number];
type Limits<T> = { [K in keyof T]: T[K] extends number ? Limit : Limits<T[K]> };

// wide on purpose: they stop a slip (75 for 0.75) and what breaks the simulation, not a bold try. Above 10 m/s a ball moves
// more than its own radius in one step and may cross another without touching it
const PHYSICS: Limits<Physics> = {
  slideFriction: [0.02, 1], rollFriction: [0.002, 0.1], ballReturn: [0, 1], ballFriction: [0, 0.5], cushionReturn: [0, 1],
  cushionSpin: [0, 1], maxSpeed: [1, 10], followDraw: [0, 3], sideSpin: [0, 2], sideFade: [0.9, 1],
};
const POOL: Limits<TableFile> = {
  length: [1, 5], width: [0.5, 3], ball: [0.015, 0.05], cornerPocket: [0.02, 0.15], sidePocket: [0.02, 0.15], sideOut: [0, 0.1],
  sideMouth: [0.02, 0.15], cornerMouth: [0.03, 0.25],
};
const TABLES: Limits<Tables> = { pool: POOL, snooker: { ...POOL, baulk: [0.2, 2], d: [0.1, 0.6], blackFromEnd: [0.1, 1] } };
const MODES: Limits<Pick<Modes, 'penalty' | 'powers'>> & { maxSeats: Limit } = {
  maxSeats: [1, 8],
  penalty: { sinuca: [0, 7], snookerMin: [0, 7] },
  powers: { giantPocket: [1, 4], iceFriction: [0.05, 1], bombRadius: [0.05, 2], bombSpeed: [0, 8] },
};
// every number to tune, by its path. Not maxSeats: it goes with the lists of seats, that are a rule of each mode
export function limitsOf(file: FileName): { field: string; limit: Limit }[] {
  const walk = (x: object, path: string): { field: string; limit: Limit }[] =>
    Object.entries(x).flatMap(([k, v]) => (Array.isArray(v) ? [{ field: path + k, limit: v as Limit }] : walk(v, `${path}${k}.`)));
  const { penalty, powers } = MODES;
  return walk({ physics: PHYSICS, tables: TABLES, modes: { penalty, powers } }[file], '');
}

const SEATS = ['eightball', 'free', 'sinuca', 'snooker', 'powers', 'matamata'];
const COLORS = ['yellow', 'green', 'brown', 'blue', 'pink', 'black'];
const POWERS = ['giant', 'bomb', 'ice', 'double'];

type Json = Record<string, unknown>;
const show = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 6 });

function fieldsOf(x: unknown, keys: string[], path: string): Json {
  if (typeof x !== 'object' || x === null || Array.isArray(x)) throw new Error(`${path || 'o arquivo'}: não é um grupo de campos`);
  for (const k of keys) if (!(k in x)) throw new Error(`falta ${path}${k}`);
  for (const k of Object.keys(x)) if (!keys.includes(k)) throw new Error(`${path}${k}: campo desconhecido`);
  return x as Json;
}

function check(x: unknown, limits: object, path = '', more: string[] = []) {
  const values = fieldsOf(x, [...Object.keys(limits), ...more], path);
  for (const [key, limit] of Object.entries(limits) as [string, Limit | object][]) {
    const value = values[key];
    if (!Array.isArray(limit)) check(value, limit, `${path}${key}.`);
    else if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error(`${path}${key}: não é um número`);
    else if (value < limit[0] || value > limit[1]) throw new Error(`${path}${key}: ${show(value)} está fora do limite (de ${show(limit[0])} a ${show(limit[1])})`);
  }
}

function read(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new Error('não é um JSON válido');
  }
}

// throws with the name of the field and what is wrong with it
export function parseFile<F extends FileName>(file: F, text: string): Data[F] {
  const x = read(text);
  if (file === 'physics') check(x, PHYSICS);
  else if (file === 'tables') check(x, TABLES);
  else {
    check(x, MODES, '', ['seats', 'powerOfColor']);
    const { maxSeats, seats, powerOfColor } = x as Modes;
    const players = fieldsOf(seats, SEATS, 'seats.');
    for (const mode of SEATS) {
      const list = players[mode];
      if (!Array.isArray(list) || !list.length || !list.every((n) => Number.isInteger(n) && n >= 1 && n <= maxSeats)) throw new Error(`seats.${mode}: não é uma lista de números de jogadores`);
    }
    const colors = fieldsOf(powerOfColor, COLORS, 'powerOfColor.');
    for (const color of COLORS) if (!POWERS.includes(colors[color] as string)) throw new Error(`powerOfColor.${color}: não é um poder`);
  }
  return x as Data[F];
}

export function parseHistory(text: string): HistoryEntry[] {
  const x = read(text);
  if (!Array.isArray(x)) throw new Error('não é uma lista');
  x.forEach((e, i) => {
    const entry = fieldsOf(e, ['date', 'file', 'field', 'before', 'after', 'request', 'reason'], `mudança ${i + 1}, `);
    for (const k of ['date', 'field', 'request', 'reason']) if (typeof entry[k] !== 'string' || !entry[k]) throw new Error(`mudança ${i + 1}, ${k}: não é um texto`);
    for (const k of ['before', 'after']) if (!['number', 'string'].includes(typeof entry[k])) throw new Error(`mudança ${i + 1}, ${k}: não é um valor`);
    if (Number.isNaN(Date.parse(entry.date as string))) throw new Error(`mudança ${i + 1}, date: não é uma data`);
    if (!FILES.includes(entry.file as FileName)) throw new Error(`mudança ${i + 1}, file: não é um dos arquivos`);
  });
  return x as HistoryEntry[];
}

export type Change = { file: FileName; field: string; before: unknown; after: unknown };

// every value that is not the same, by its path: "cushionReturn", "pool.length"
export function changesOf(before: Data, after: Data): Change[] {
  const walk = (file: FileName, a: unknown, b: unknown, path: string): Change[] => {
    if (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a))
      return Object.keys(b).flatMap((k) => walk(file, (a as Json)[k], (b as Json)[k], path ? `${path}.${k}` : k));
    return JSON.stringify(a) === JSON.stringify(b) ? [] : [{ file, field: path, before: a, after: b }];
  };
  return FILES.flatMap((file) => walk(file, before[file], after[file], ''));
}
