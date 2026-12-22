import { expect, test } from 'vitest';
import modes from '../src/shared/data/modes.json' with { type: 'json' };
import tables from '../src/shared/data/tables.json' with { type: 'json' };
import { ITEMS, PHYSICS, simulate, type Shot } from '../src/shared/physics.ts';
import { MODES } from '../src/shared/rules/index.ts';
import { POOL, SNOOKER, tableFrom } from '../src/shared/table.ts';

const TO_CUSHION: Shot = { dx: 1, dy: 0, power: 0.5, spinX: 0, spinY: 0 };
const ball = [{ id: 0, x: 1.5, y: 0.6, pocketed: false }];

test('simulate plays with the numbers it is given', () => {
  const now = simulate(ball, TO_CUSHION);
  expect(simulate(ball, TO_CUSHION, undefined, POOL, PHYSICS)).toEqual(now);
  const dead = simulate(ball, TO_CUSHION, undefined, POOL, { ...PHYSICS, cushionReturn: 0.5 });
  expect(dead.steps).toBeLessThan(now.steps);
});

test('tableFrom gives the tables of the game', () => {
  expect(tableFrom(tables.pool)).toEqual(POOL);
  expect(tableFrom(tables.snooker)).toEqual(SNOOKER);
  expect(POOL.pockets[4]).toEqual({ x: 1.27, y: -0.03, r: 0.042 });
});

test('every color of the powers mode gives a power that exists', () => {
  const powers = Object.values(modes.powerOfColor);
  expect(powers).toHaveLength(6);
  for (const p of powers) expect(ITEMS).toContain(p);
});

test('every mode has its number of players', () => {
  expect(Object.keys(modes.seats).sort()).toEqual(Object.keys(MODES).sort());
  for (const m of Object.values(MODES)) for (const n of m.seats) expect(n >= 1 && n <= modes.maxSeats).toBe(true);
});
