// Registro das tacadas do jogo, bit a bit: mover números de lugar ou arrumar a física não pode mudar nenhuma.
// Mudou um número de propósito? Copie os valores novos da mensagem de erro para o arquivo de fixtures.
import { expect, test } from 'vitest';
import { simulate, type Item, type Shot } from '../src/shared/physics.ts';
import { POOL, SNOOKER, rack, snookerRack, type Table } from '../src/shared/table.ts';
import recorded from './fixtures/same-shots.json' with { type: 'json' };

// 30 por caso: uns 3 s. Na mudança dos números para arquivos rodou com 500 (22/12/2026)
const SHOTS = 30;

// resumo de 64 bits de todos os lugares e velocidades de todos os passos, sem arredondar
function digest() {
  let a = 0x811c9dc5;
  let b = 0x1b873593;
  const f = new Float64Array(1);
  const u = new Uint32Array(f.buffer);
  const int = (n: number) => {
    a = Math.imul(a ^ n, 0x01000193);
    b = Math.imul((b ^ n) + (a >>> 15), 0x85ebca6b);
    b ^= b >>> 13;
  };
  return {
    num(n: number) {
      f[0] = n;
      int(u[0]);
      int(u[1]);
    },
    text(s: string) {
      for (let i = 0; i < s.length; i++) int(s.charCodeAt(i));
    },
    hex: () => [a, b].map((n) => (n >>> 0).toString(16).padStart(8, '0')).join(''),
  };
}

function play(table: Table, start: typeof rack, item: Item | undefined, shots: number, nudge = 1): string {
  let seed = 42;
  const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const h = digest();
  let balls = start();
  for (let i = 0; i < shots; i++) {
    if (i % 25 === 0) balls = start();
    // branca encaçapada volta para o lugar da saída
    balls = balls.map((b) => (b.id === 0 && b.pocketed ? start()[0] : b));
    // a direção é arredondada aqui: seno e cosseno podem diferir no último bit entre máquinas
    const angle = rnd() * 2 * Math.PI;
    const dx = Math.round(Math.cos(angle) * 1e6) / 1e6;
    const dy = Math.round(Math.sin(angle) * 1e6) / 1e6;
    const shot: Shot = { dx, dy, power: (0.2 + rnd() * 0.8) * nudge, spinX: rnd() * 1.2 - 0.6, spinY: rnd() * 1.2 - 0.6, ...(item ? { item } : {}) };
    const r = simulate(
      balls,
      shot,
      (bodies) => {
        for (const b of bodies) {
          h.num(b.x);
          h.num(b.y);
          h.num(b.vx);
          h.num(b.vy);
          h.num(b.wx);
          h.num(b.wy);
          h.num(b.side);
        }
      },
      table,
    );
    h.text(JSON.stringify(r.events));
    balls = r.final;
  }
  return h.hex();
}

// Pontos em dobro fica de fora: não mexe na física
const ITEMS = [undefined, 'giant', 'bomb', 'ice'] as const;
const TABLES = { pool: [POOL, () => rack()], snooker: [SNOOKER, () => snookerRack()] } as const;

test('the shots are the same as before the numbers moved to files', { timeout: 120_000 }, () => {
  const now: Record<string, string> = {};
  for (const [name, [table, start]] of Object.entries(TABLES)) for (const item of ITEMS) now[`${name}/${item ?? 'none'}`] = play(table, start, item, SHOTS);
  expect(now, 'uma tacada mudou; se foi de propósito, veja o alto deste arquivo').toEqual(recorded);
});

test('the comparison notices the last bit', () => {
  expect(play(POOL, rack, undefined, 3, 1 + 2 ** -52)).not.toBe(play(POOL, rack, undefined, 3));
});
