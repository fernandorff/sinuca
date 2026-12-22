/// <reference types="vite/client" />
// O laboratório de tacadas (tools/): o tempo, as 19 tacadas e o muro entre ele e o jogo.
import { describe, expect, it, vi } from 'vitest';
import history from '../src/shared/data/history.json' with { type: 'json' };
import modesToday from '../src/shared/data/modes.json' with { type: 'json' };
import physicsToday from '../src/shared/data/physics.json' with { type: 'json' };
import tablesToday from '../src/shared/data/tables.json' with { type: 'json' };
import { cueOk } from '../src/shared/room.ts';
import type { GameState } from '../src/shared/rules/index.ts';
import type { BallPos } from '../src/shared/table.ts';
import { onKey } from '../tools/ide/ide-keys.ts';
import { changeRow, errorText, numbersOf } from '../tools/ide/numbers.ts';
import { besideOf, compareAll, differenceOf, groupsOf, verdictBeside, whiteApart } from '../tools/lab/compare.ts';
import { changesOf, parseFile, parseHistory, type Data } from '../tools/lab/data.ts';
import { pathOf, placesAt, playShot as play, traced, verdict } from '../tools/lab/play.ts';
import { AFTER, BEFORE, STEP, createPlayer } from '../tools/lab/player.ts';
import { labShots, type LabShot } from '../tools/lab/shots.ts';
import { afterShot } from '../tools/lab/table.ts';
// os números de 22/12/2026, parados aqui: o ajuste de um número do jogo não pode quebrar o teste da ferramenta que ajusta
import fixed from './fixtures/lab-numbers.json' with { type: 'json' };

const code = import.meta.glob<string>(['../src/**/*.ts', '../index.html', '../vite.config.ts'], { query: '?raw', import: 'default', eager: true });
const NOW: Data = fixed;
const { physics, tables, modes } = NOW;
const LAB_SHOTS = labShots(tables);
const playShot = (shot: LabShot, data = NOW) => play(shot, data);
// a tabela mais viva da imagem aprovada: 0,75 para 0,80
const LIVELY: Data = { ...NOW, physics: { ...physics, cushionReturn: 0.8 } };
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

  it('em "Eu jogo" descansa no fim, e continuar é ver de novo', () => {
    const p = createPlayer(5, -0.2, false);
    p.seek(5);
    p.toggle();
    for (let i = 0; i < 100; i++) p.tick(16);
    p.seek(4.9);
    p.toggle();
    for (let i = 0; i < 200; i++) p.tick(16);
    expect([p.t, p.running, p.paused]).toEqual([5, true, true]);
    p.toggle();
    expect([p.t, p.paused]).toEqual([-0.2, false]);
  });
});

it('"Seguir daqui": quem caiu fica fora, e a branca que caiu volta para um lugar livre', () => {
  const { table } = playShot(shotOf('stun'));
  const next = (balls: BallPos[], home: { x: number; y: number }) =>
    afterShot(balls, table, home, (p) => cueOk({ mode: 'eightball', ballInHand: 'anywhere', balls } as GameState, p));
  const cue = { id: 0, x: 0, y: 0, pocketed: true };
  const one = { id: 1, x: 0.8, y: 0.635, pocketed: false };
  const two = { id: 2, x: 2.5, y: 0, pocketed: true };
  expect(next([cue, one, two], { x: 0.5, y: 0.5 })).toEqual([{ id: 0, x: 0.5, y: 0.5, pocketed: false }, one]);
  const [white] = next([cue, one, two], one);
  expect(cueOk({ mode: 'eightball', ballInHand: 'anywhere', balls: [one] } as GameState, white)).toBe(true);
  const stays = { ...cue, x: 1, y: 1, pocketed: false };
  expect(next([stays, one], { x: 0.5, y: 0.5 })).toEqual([stays, one]);
});

it('todo número da física, das mesas e dos poderes aparece na tela, com nome', () => {
  const count = (o: object) => Object.keys(o).length;
  const rows = (mode: 'eightball' | 'snooker') => numbersOf(NOW, null, mode).flatMap((g) => g.rows);
  expect(rows('eightball')).toHaveLength(count(physics) + count(tables.pool));
  expect(rows('snooker')).toHaveLength(count(physics) + count(tables.snooker));
  expect((['giant', 'ice', 'bomb'] as const).flatMap((item) => numbersOf(NOW, null, 'powers', item)[0].rows)).toHaveLength(count(modes.powers));
});

describe('um número mudou', () => {
  it('a tacada usa os números que recebe: com a tabela em 0,80 a bola 3 cai no meio', () => {
    const [now, old] = [LIVELY, NOW].map((d) => playShot(shotOf('one-rail'), d));
    expect([now.potted, old.potted]).toEqual([[{ ball: 3, pocket: 5 }], []]);
    expect(verdictBeside(shotOf('one-rail'), now, old)).toEqual(['A bola 3 agora cai no meio, embaixo.', 'No jogo publicado, não cai.']);
    expect(whiteApart(now, old)).toBeCloseTo(0.29, 2);
    // sem mudança no que cai, diz quanto as duas bolas se afastaram
    expect(verdictBeside(shotOf('follow'), playShot(shotOf('follow'), LIVELY), playShot(shotOf('follow')))[1]).toMatch(/^A branca para a [\d,]+ cm do ponto publicado, e a bola 1, a [\d,]+ cm\.$/);
    expect(besideOf(now, old).slice(0, 3)).toEqual(['igual', 'igual', 'igual']);
    expect(besideOf(now, old)[3]).toMatch(/cm ao lado/);
    expect(besideOf(now, old)[now.moments.findIndex((m) => m.kind === 'pocket')]).toBe('não cai');
  });

  it('diz igual ou não acontece pela bola, não pelo nome, também na linha que junta várias batidas', () => {
    for (const id of ['bomb', 'break-snooker']) {
      const [now, old] = [LIVELY, NOW].map((d) => playShot(shotOf(id), d));
      const there = old.moments.flatMap((m) => m.all);
      besideOf(now, old).forEach((text, i) => {
        const { all } = now.moments[i];
        if (text === 'igual') for (const one of all) expect(there.some((o) => o.key === one.key && Math.abs(o.t - one.t) <= 0.05)).toBe(true);
        // só não acontece se todas as vezes daquelas duas bolas já tiveram par antes
        if (text === 'não acontece') for (const one of all) expect(there.filter((o) => o.key === one.key).length).toBeLessThan(now.moments.slice(0, i + 1).flatMap((m) => m.all).filter((o) => o.key === one.key).length);
      });
    }
    const same = playShot(shotOf('break-snooker'));
    expect(new Set(besideOf(same, same))).toEqual(new Set(['igual']));
  });

  it('cair em outra caçapa também muda o resultado', () => {
    const shot = shotOf('one-rail');
    const now = playShot(shot, LIVELY);
    const old = { ...now, potted: [{ ball: 3, pocket: 2 }] };
    expect(differenceOf(now, old)).toEqual({ same: false, result: 'cai em outra caçapa' });
    expect(verdictBeside(shot, now, old)).toEqual(['A bola 3 agora cai no meio, embaixo.', 'No jogo publicado, cai no canto de baixo, à direita.']);
    expect(besideOf(now, old)[now.moments.findIndex((m) => m.kind === 'pocket')]).toBe('cai no canto de baixo, à direita');
  });

  it('a lista põe na frente só as quatro tacadas com outro resultado', () => {
    const marks = compareAll(LIVELY, NOW);
    const [first] = groupsOf(LAB_SHOTS, marks);
    expect([first.name, first.shots.map((s) => [s.id, marks.get(s.id)!.result])]).toEqual(['Mudou o resultado', [['one-rail', 'agora cai'], ['rail-spin', 'a branca não cai mais'], ['along-rail', 'não cai mais'], ['bomb', 'não caem mais']]]);
    expect(marks.get('full-power')).toEqual({ same: true, result: '' });
    expect([...compareAll(NOW, NOW).values()].every((m) => m.same && !m.result)).toBe(true);
    expect(groupsOf(LAB_SHOTS, null).flatMap((g) => g.shots)).toHaveLength(19);
  });

  it('a mesa e os poderes também vêm de fora', () => {
    const longer: Data = { ...NOW, tables: { ...tables, pool: { ...tables.pool, length: 2.84 } } };
    expect(labShots(longer.tables).find((s) => s.id === 'break-eightball')!.balls[0].x).toBeCloseTo(0.71, 9);
    expect(playShot(shotOf('one-rail'), longer).table.L).toBe(2.84);
    const quiet: Data = { ...NOW, modes: { ...modes, powers: { ...modes.powers, bombSpeed: 0 } } };
    expect(playShot(shotOf('bomb'), quiet).duration).not.toBe(playShot(shotOf('bomb')).duration);
  });

  it('diz o que mudou, com os dois números na mesma escrita', () => {
    expect(changesOf(NOW, NOW)).toEqual([]);
    const [change, ...others] = changesOf(NOW, LIVELY);
    expect([change, others]).toEqual([{ file: 'physics', field: 'cushionReturn', before: 0.75, after: 0.8 }, []]);
    expect(changeRow(change)).toEqual({ name: 'Quanto a tabela devolve', unit: '', was: '0,75', value: '0,80' });
    expect(changeRow({ file: 'tables', field: 'pool.length', before: 2.54, after: 2.84 }).name).toBe('Mesa de pool, comprimento');
    expect(changeRow({ file: 'modes', field: 'powers.bombRadius', before: 0.4, after: 0.5 })).toMatchObject({ name: 'Alcance da explosão', was: '40', value: '50', unit: 'cm' });
    expect(numbersOf(LIVELY, NOW, 'eightball').flatMap((g) => g.rows).filter((r) => r.was !== undefined)).toHaveLength(1);
  });
});

describe('o leitor dos arquivos', () => {
  const broken = (file: 'physics' | 'tables' | 'modes', change: object) => () => parseFile(file, JSON.stringify({ ...NOW[file], ...change }));
  it('aceita os de hoje', () => {
    const today = { physics: physicsToday, tables: tablesToday, modes: modesToday };
    for (const file of ['physics', 'tables', 'modes'] as const) expect(parseFile(file, JSON.stringify(today[file]))).toEqual(today[file]);
    expect(parseHistory(JSON.stringify(history))).toEqual(history);
  });

  it('recusa o resto dizendo o campo', () => {
    expect(broken('physics', { cushionReturn: 75 })).toThrow('cushionReturn: 75 está fora do limite (de 0 a 1)');
    expect(broken('physics', { cushionReturn: '0.8' })).toThrow('cushionReturn: não é um número');
    expect(broken('physics', { cushionReturn: undefined })).toThrow('falta cushionReturn');
    expect(broken('physics', { cushion: 1 })).toThrow('cushion: campo desconhecido');
    expect(broken('tables', { pool: { ...tables.pool, ball: 0 } })).toThrow('pool.ball: 0 está fora');
    expect(broken('modes', { seats: { ...modes.seats, free: [9] } })).toThrow('seats.free');
    expect(broken('modes', { powerOfColor: { ...modes.powerOfColor, blue: 'fire' } })).toThrow('powerOfColor.blue');
    expect(errorText('physics', 'cushionReturn: 75 está fora')).toBe('Quanto a tabela devolve (cushionReturn): 75 está fora');
    expect(errorText('physics', 'falta cushionReturn')).toBe('falta cushionReturn');
    expect(() => parseFile('physics', '{ "slideFriction": 0.')).toThrow('JSON');
    expect(() => parseHistory('[{ "date": "2026-12-22" }]')).toThrow('mudança 1');
  });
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
  // mirando, estas teclas são do jogo
  for (const key of [' ', 'ArrowRight', 'ArrowDown']) onKey({ key, repeat: false, target: null, preventDefault } as unknown as KeyboardEvent, a, true);
  expect([a.pause, a.step, a.move, preventDefault].map((f) => f.mock.calls.length)).toEqual([1, 3, 3, 9]);
});
