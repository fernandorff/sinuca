/// <reference types="vite/client" />
// O laboratório de tacadas (tools/): o tempo, as 19 tacadas e o muro entre ele e o jogo.
import { describe, expect, it, vi } from 'vitest';
import modes from '../src/shared/data/modes.json' with { type: 'json' };
import physics from '../src/shared/data/physics.json' with { type: 'json' };
import tables from '../src/shared/data/tables.json' with { type: 'json' };
import { onKey } from '../tools/ide/ide-keys.ts';
import { numbersOf } from '../tools/ide/numbers.ts';
import { pathOf, placesAt, playShot, traced, verdict } from '../tools/lab/play.ts';
import { AFTER, BEFORE, STEP, createPlayer } from '../tools/lab/player.ts';
import { LAB_SHOTS } from '../tools/lab/shots.ts';

const code = import.meta.glob<string>(['../src/**/*.ts', '../index.html', '../vite.config.ts'], { query: '?raw', import: 'default', eager: true });
const shotOf = (id: string) => LAB_SHOTS.find((s) => s.id === id)!;

describe('as tacadas de teste', () => {
  it('são 19, cada uma com o seu nome no endereço', () => {
    expect(LAB_SHOTS).toHaveLength(19);
    expect(new Set(LAB_SHOTS.map((s) => s.id)).size).toBe(19);
  });

  it.each(LAB_SHOTS.map((s) => [s.name, s] as const))('%s: vai até o fim, com tudo em palavras', (_, shot) => {
    const played = playShot(shot);
    expect(played.duration).toBeGreaterThan(1);
    expect(played.duration).toBeLessThan(20); // 20 s é o limite da física: chegar nele é tacada que não parou
    expect(played.moments.map((m) => m.text).join()).not.toMatch(/undefined|NaN/);
    expect(verdict(shot, played)).not.toMatch(/undefined/);
    expect(traced(shot, played)).toContain(0);
    expect(placesAt(played, played.duration)).toEqual(played.frames[played.frames.length - 1]);
  });

  it('diz o que acontece em "Uma tabela para o meio"', () => {
    const played = playShot(shotOf('one-rail'));
    expect(played.moments.slice(0, 3).map((m) => m.text)).toEqual(['Branca bateu na bola 3', 'Bola 3 na tabela da direita', 'Branca na tabela de cima']);
    expect(verdict(shotOf('one-rail'), played)).toBe('Nenhuma bola cai.');
    expect(verdict(shotOf('straight-side'), playShot(shotOf('straight-side')))).toMatch(/bola 6 cai no meio/);
  });

  it('a velocidade é a da bola, não só a parte que vai contra a tabela: sem batida no meio, só diminui', () => {
    const three = playShot(shotOf('one-rail')).moments.filter((m) => m.text.startsWith('Bola 3'));
    expect(three.length).toBeGreaterThan(2);
    for (let i = 1; i < three.length; i++) expect(three[i].speed).toBeLessThan(three[i - 1].speed);
  });

  it('quem bate é a bola que vem mais depressa, e batidas iguais do mesmo instante são uma linha só', () => {
    for (const shot of LAB_SHOTS) expect(playShot(shot).moments.find((m) => m.kind === 'hit')?.text ?? 'Branca bateu').toMatch(/^Branca bateu/);
    const { moments } = playShot(shotOf('break-snooker'));
    for (let i = 1; i < moments.length; i++) expect(moments[i].text === moments[i - 1].text && moments[i].t - moments[i - 1].t < 0.01).toBe(false);
  });

  it('o caminho passa pelo ponto exato da batida e termina na caçapa', () => {
    const played = playShot(shotOf('straight-corner'));
    const path = pathOf(played, 5);
    expect(path[path.length - 1]).toMatchObject({ x: played.table.pockets[0].x, y: played.table.pockets[0].y });
    for (const { t, x, y } of played.turns.filter((c) => c.ball === 5)) expect(path).toContainEqual(expect.objectContaining({ t, x, y }));
  });

  it('entre dois quadros a bola está no meio do caminho', () => {
    const played = playShot(shotOf('stun'));
    const [a, half, b] = [10, 10.5, 11].map((n) => placesAt(played, n / 60)[0].x);
    expect(half).toBeCloseTo((a + b) / 2, 9);
    expect(b).toBeGreaterThan(a);
  });
});

describe('o tempo do laboratório', () => {
  const played = (ms: number, times: number, speed = 1) => {
    const p = createPlayer(5);
    p.speed = speed;
    for (let i = 0; i < times; i++) p.tick(ms);
    return p.t + BEFORE;
  };

  it('0,1x anda 0,1 s em 1 s, e 2x anda 2 s', () => {
    expect(played(100, 10, 0.1)).toBeCloseTo(0.1, 9);
    expect(played(100, 10, 2)).toBeCloseTo(2, 9);
  });

  it('pausado e parado não andam; a janela que volta do fundo não dá salto', () => {
    const p = createPlayer(5);
    p.toggle();
    expect([p.tick(1000).ms, p.t]).toEqual([0, -BEFORE]);
    p.stop();
    expect([p.tick(1000).ms, p.t]).toEqual([0, -BEFORE]);
    expect(played(5000, 1)).toBeCloseTo(0.25, 9);
  });

  it('um passo vai e volta, sem sair da tacada, e deixa pausado', () => {
    const p = createPlayer(5);
    p.seek(1);
    p.step(1);
    expect([p.t, p.paused]).toEqual([1 + STEP, true]);
    p.step(-1);
    expect(p.t).toBeCloseTo(1, 9);
    p.stop();
    p.step(1);
    expect(p.t).toBe(0); // parado, o primeiro passo já é a batida do taco
    p.step(1);
    expect(p.t).toBe(STEP);
    p.seek(99);
    p.step(-1);
    expect(p.t).toBe(5);
    p.seek(99);
    expect(p.t).toBe(5 + AFTER);
    p.seek(-99);
    expect(p.t).toBe(-BEFORE);
  });

  it('no fim começa de novo', () => {
    const p = createPlayer(5);
    p.seek(5 + AFTER);
    p.toggle();
    expect(p.tick(16).over).toBe(true);
    expect(p.t).toBe(-BEFORE);
  });
});

it('todo número da física, das mesas e dos poderes aparece na tela, com nome', () => {
  const count = (o: object) => Object.keys(o).length;
  const rows = (mode: 'eightball' | 'snooker') => numbersOf(mode).flatMap((g) => g.rows);
  expect(rows('eightball')).toHaveLength(count(physics) + count(tables.pool));
  expect(rows('snooker')).toHaveLength(count(physics) + count(tables.snooker));
  expect((['giant', 'ice', 'bomb'] as const).flatMap((item) => numbersOf('powers', item)[0].rows)).toHaveLength(count(modes.powers));
});

it('nada em src/ nem na página do jogo fala de tools/: o laboratório fica fora do jogo publicado', () => {
  expect(Object.keys(code).length).toBeGreaterThan(20);
  expect(Object.keys(code).filter((f) => /tools\//.test(code[f]))).toEqual([]);
});

it('tecla presa age uma vez; as setas continuam', () => {
  const a = { playOrStop: vi.fn(), pause: vi.fn(), fullscreen: vi.fn(), step: vi.fn(), move: vi.fn() };
  const preventDefault = vi.fn();
  const press = (key: string, repeat: boolean) => onKey({ key, repeat, target: null, preventDefault } as unknown as KeyboardEvent, a);
  for (const key of [' ', 'ArrowRight', 'ArrowDown']) for (const repeat of [false, true, true]) press(key, repeat);
  expect([a.pause, a.step, a.move, preventDefault].map((f) => f.mock.calls.length)).toEqual([1, 3, 3, 9]);
});
