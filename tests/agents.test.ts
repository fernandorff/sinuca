// As ferramentas dos agentes (tools/agents), numa cópia dos arquivos: nada aqui toca nos números do jogo.
import { spawn, spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { run as runTool } from '../tools/agents/lab.ts';
import { FILES, changesOf, limitsOf, parseFile, parseHistory, type Data } from '../tools/lab/data.ts';
import { edit, valueAt, type Texts } from '../tools/lab/edit.ts';
import fixed from './fixtures/lab-numbers.json' with { type: 'json' };

const REAL = resolve('src/shared/data');
const published = { data: fixed as Data, history: [] };
let dir = '';
const text = (name: string) => readFileSync(join(dir, `${name}.json`), 'utf8');
const all = () => readdirSync(dir).map((f) => [f, readFileSync(join(dir, f), 'utf8')]);
// o arquivo do jogo, com o jeito dele de quebrar as linhas, e os números parados
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'lab-'));
  for (const f of FILES) {
    let texts = Object.fromEntries(FILES.map((x) => [x, readFileSync(join(REAL, `${x}.json`), 'utf8')])) as Texts;
    const today = Object.fromEntries(FILES.map((x) => [x, parseFile(x, texts[x])])) as Data;
    texts = edit(texts, today, changesOf(today, fixed as Data).map((c) => ({ file: c.file, field: c.field, value: c.after as number }))).texts;
    writeFileSync(join(dir, `${f}.json`), texts[f]);
  }
  writeFileSync(join(dir, 'history.json'), '[]\n');
});
afterEach(() => rmSync(dir, { recursive: true }));

const run = (tool: string, args: object = {}): Promise<any> => runTool(tool, args, dir, published);
const cushion = (value: number | string) => [{ file: 'physics', field: 'cushionReturn', value }];
const why = { request: 'a tabela está morta', reason: 'As bolas voltam da tabela com mais velocidade.' };

describe('trocar um número no texto', () => {
  it('cada número dos três arquivos troca sozinho, e só a linha dele muda', () => {
    const texts = Object.fromEntries(FILES.map((f) => [f, text(f)])) as Texts;
    for (const file of FILES) for (const { field, limit } of limitsOf(file)) {
      const before = valueAt(fixed as Data, file, field);
      const value = before === limit[1] ? limit[0] : limit[1];
      const next = edit(texts, fixed as Data, [{ file, field, value }]);
      expect(changesOf(fixed as Data, next.data)).toEqual([{ file, field, before, after: value }]);
      const lines = texts[file].split('\n');
      expect(next.texts[file].split('\n').filter((l, i) => l !== lines[i])).toHaveLength(1);
    }
  });
});

describe('as ferramentas', () => {
  it('interface: cada tela e cada peça, com o endereço de cada uma', async () => {
    const list: { id: string; address: string; uses?: string[] }[] = await run('interface');
    expect(list.find((e) => e.id === 'my-turn')!.address).toBe('http://127.0.0.1:5192/tools/ide/?show=my-turn');
    expect(list.find((e) => e.id === 'token')!.uses).toEqual(['powers']);
  });

  it('numbers: tudo que se ajusta, com nome, limite, publicado e versão', async () => {
    const { numbers, shots, version, history } = await run('numbers');
    expect(numbers.find((n: { field: string }) => n.field === 'cushionReturn')).toEqual({ file: 'physics', field: 'cushionReturn', name: 'Quanto a tabela devolve', now: 0.75, published: 0.75, limits: [0, 1], onScreen: '0,75' });
    expect(numbers.every((n: { name: string }) => !n.name.includes('.json'))).toBe(true);
    expect([shots.length, history, version.length]).toEqual([19, [], 10]);
  });

  it('play: experimenta sem gravar, e não dá imagem do que não está no arquivo', async () => {
    const before = all();
    const { tried, fromPublished, shots } = await run('play', { changes: cushion(0.8) });
    expect([tried, fromPublished]).toEqual([true, [{ file: 'physics', field: 'cushionReturn', published: 0.75, now: 0.8 }]]);
    expect(shots.filter((s: { result: string }) => /cai|caem/.test(s.result)).map((s: { id: string }) => s.id)).toEqual(['one-rail', 'rail-spin', 'along-rail', 'bomb']);
    const one = (await run('play', { shot: 'one-rail', changes: cushion(0.8) })).shots[0];
    expect(one.says).toBe('A bola 3 agora cai no meio, embaixo. No jogo publicado, não cai.');
    expect([one.moments[0], one.picture]).toEqual([{ t: 0.32, what: 'Branca bateu na bola 3', speed: 2.08, published: 'igual' }, undefined]);
    expect((await run('play', { shot: 'one-rail' })).shots[0].picture).toBe('http://127.0.0.1:5192/tools/ide/?shot=one-rail&t=9.02');
    expect(all()).toEqual(before);
  });

  it('change: uma linha no arquivo e uma no histórico; a versão antiga não grava', async () => {
    const { version } = await run('numbers');
    const [others, physics] = [[text('tables'), text('modes')], text('physics')];
    const done = await run('change', { changes: cushion(0.8), version, ...why });
    expect(text('physics')).toBe(physics.replace('"cushionReturn": 0.75', '"cushionReturn": 0.8'));
    expect([text('tables'), text('modes')]).toEqual(others);
    expect(parseHistory(text('history'))).toEqual([{ date: expect.stringMatching(/^\d{4}-\d\d-\d\dT\d\d:\d\d$/), file: 'physics', field: 'cushionReturn', before: 0.75, after: 0.8, ...why }]);
    expect([done.tried, done.version === version, done.version === (await run('numbers')).version]).toEqual([false, false, true]);
    const now = all();
    await expect(run('change', { changes: cushion(0.9), version, ...why })).rejects.toThrow('os arquivos mudaram');
    expect(all()).toEqual(now);
  });

  it('um número errado no meio não grava nenhum', async () => {
    const { version } = await run('numbers');
    const before = all();
    const refused = async (change: object, message: string) => expect(run('change', { changes: [...cushion(0.8), change], version, ...why })).rejects.toThrow(message);
    await refused({ file: 'physics', field: 'ballReturn', value: 95 }, 'ballReturn: 95 está fora do limite (de 0 a 1)');
    await refused({ file: 'physics', field: 'ballReturn', value: '0.9' }, 'ballReturn: não é um número');
    await refused({ file: 'physics', field: 'gravity', value: 1 }, 'gravity: campo desconhecido');
    await refused({ file: 'physics', field: '__proto__', value: 1 }, 'campo desconhecido');
    await refused({ file: 'modes', field: 'seats.free', value: 1 }, 'seats.free: não é um número que se ajusta');
    await refused({ file: 'history', field: 'x', value: 1 }, 'history: não é um dos arquivos');
    await refused({ file: 'physics', field: 'ballReturn', value: 0.95 }, 'ballReturn: já é 0.95');
    await expect(run('change', { changes: cushion(0.8), version, request: why.request })).rejects.toThrow('falta reason');
    await expect(run('play', { shot: 'nada' })).rejects.toThrow('não existe "nada"');
    expect(all()).toEqual(before);
  });

  it('bring_back: ao de antes e ao publicado, também com linha no histórico', async () => {
    const physics = text('physics');
    const field = { file: 'physics', field: 'cushionReturn', request: 'volta' };
    let { version } = await run('numbers');
    await expect(run('bring_back', { ...field, to: 'before', version })).rejects.toThrow('o histórico não diz');
    ({ version } = await run('change', { changes: cushion(0.8), version, ...why }));
    ({ version } = await run('change', { changes: cushion(0.85), version, ...why }));
    ({ version } = await run('bring_back', { ...field, to: 'before', version }));
    expect(text('physics')).toContain('"cushionReturn": 0.8,');
    const back = await run('bring_back', { ...field, to: 'published', version });
    expect([text('physics'), back.fromPublished]).toEqual([physics, []]);
    expect(parseHistory(text('history')).map((h) => [h.before, h.after])).toEqual([[0.8, 0.75], [0.85, 0.8], [0.8, 0.85], [0.75, 0.8]]);
  });

  it('avisa quando muda a medida da mesa, e funciona sem o jogo publicado', async () => {
    const { version } = await run('numbers');
    expect((await run('change', { changes: [{ file: 'tables', field: 'pool.length', value: 2.6 }], version, ...why })).warning).toMatch(/partidas abertas/);
    const alone = await runTool('play', { shot: 'one-rail' }, dir, null) as { shots: { result: string }[] };
    expect(alone.shots[0].result).toBe('sem comparação');
  });

  it('arquivo com erro: diz qual, mesmo o jogo lendo os números ao carregar', () => {
    // outro processo, com uma cópia do código: neste aqui o jogo já carregou os números bons
    const root = mkdtempSync(join(tmpdir(), 'lab-root-'));
    try {
      for (const f of ['src/shared', 'tools', 'package.json']) cpSync(resolve(f), join(root, f), { recursive: true });
      const lab = (tool: string) => spawnSync(process.execPath, [join(root, 'tools/agents/lab.ts'), tool], { encoding: 'utf8', windowsHide: true });
      expect(JSON.parse(lab('play').stdout).shots).toHaveLength(19);
      const physics = join(root, 'src/shared/data/physics.json');
      writeFileSync(physics, readFileSync(physics, 'utf8').slice(0, 60));
      const out = lab('play');
      expect([out.status, JSON.parse(out.stdout)]).toEqual([1, { error: 'arquivo com erro, conserte à mão: physics.json: não é um JSON válido' }]);
    } finally {
      rmSync(root, { recursive: true });
    }
  });
});

it('o servidor fala MCP: apresentação, lista, chamada, erro de ferramenta e linha quebrada', async () => {
  const child = spawn(process.execPath, [resolve('tools/agents/server.ts')], { windowsHide: true });
  let out = '';
  child.stdout.on('data', (d) => (out += d));
  const line = (x: unknown) => child.stdin.write(`${typeof x === 'string' ? x : JSON.stringify({ jsonrpc: '2.0', ...(x as object) })}\n`);
  line({ id: 0, method: 'server/discover' });
  line({ id: 1, method: 'initialize', params: { protocolVersion: '2025-11-25' } });
  line({ method: 'notifications/initialized' });
  line({ id: 2, method: 'tools/list' });
  line({ id: 3, method: 'tools/call', params: { name: 'play', arguments: { shot: 'one-rail' } } });
  line({ id: 4, method: 'tools/call', params: { name: 'play', arguments: { shot: 'nada' } } });
  line({ id: 5, method: 'ping' });
  line('{ quebrada');
  child.stdin.end();
  // fecha sozinho quando a entrada acaba, depois de responder o que faltava
  expect(await new Promise((done) => child.on('close', done))).toBe(0);
  const answers = out.trim().split('\n').map((l) => JSON.parse(l));
  const of = (id: number | null) => answers.find((a) => a.id === id);
  expect(answers).toHaveLength(7);
  expect([of(0).error.code, of(1).result.protocolVersion, of(5).result, of(null).error.code]).toEqual([-32601, '2025-11-25', {}, -32700]);
  expect(of(2).result.tools.map((t: { name: string }) => t.name)).toEqual(['numbers', 'play', 'change', 'bring_back', 'interface']);
  expect(JSON.parse(of(3).result.content[0].text).shots[0].id).toBe('one-rail');
  expect([of(4).result.isError, of(4).result.content[0].text]).toEqual([true, expect.stringContaining('não existe')]);
});
