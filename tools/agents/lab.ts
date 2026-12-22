// What an agent does with the numbers of the game: list, try, change and bring back. One tool a run, JSON in and JSON out:
//   node tools/agents/lab.ts numbers
//   node tools/agents/lab.ts interface
//   node tools/agents/lab.ts play '{"shot":"one-rail","changes":[{"file":"physics","field":"cushionReturn","value":0.8}]}'
// With "-" the JSON comes from stdin; server.ts calls it that way. A new process each time, so the physics is always the one on
// disk. It writes only in src/shared/data, and never commits nor publishes.
import { createHash } from 'node:crypto';
import { closeSync, openSync, readFileSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { FILES, changesOf, limitsOf, parseFile, parseHistory, type Data, type FileName, type HistoryEntry } from '../lab/data.ts';
import { edit, valueAt, type Edit, type Texts } from '../lab/edit.ts';
import { DIR, readPublished, type Published } from '../lab/files.ts';
import { CATALOG, addressOf, usesOf } from '../pieces/catalog.ts';

const IDE = 'http://127.0.0.1:5192/tools/ide/';
type Args = { shot?: string; changes?: Edit[]; version?: string; request?: string; reason?: string; file?: FileName; field?: string; to?: 'before' | 'published' };
type Disk = { texts: Texts; data: Data; historyText: string; history: HistoryEntry[]; version: string };

// not at the top: the game reads the number files when its modules load, and a broken one would end this program before it could
// say which. By here the files were read and checked
const game = async () => ({ ...(await import('../lab/shots.ts')), ...(await import('../lab/play.ts')), ...(await import('../lab/compare.ts')), ...(await import('../ide/numbers.ts')) });

function readDisk(dir: string): Disk {
  const wrong: string[] = [];
  const read = <T>(name: string, parse: (text: string) => T) => {
    const text = readFileSync(resolve(dir, `${name}.json`), 'utf8');
    try {
      return { text, value: parse(text) };
    } catch (e) {
      wrong.push(`${name}.json: ${(e as Error).message}`);
      return { text, value: null as T };
    }
  };
  const files = FILES.map((f) => [f, read<Data[FileName]>(f, (text) => parseFile(f, text))] as const);
  const history = read('history', parseHistory);
  if (wrong.length) throw new Error(`arquivo com erro, conserte à mão: ${wrong.join('; ')}`);
  const texts = Object.fromEntries(files.map(([f, x]) => [f, x.text])) as Texts;
  const hash = createHash('sha1');
  for (const text of [...Object.values(texts), history.text]) hash.update(text.replaceAll('\r\n', '\n'));
  return { texts, data: Object.fromEntries(files.map(([f, x]) => [f, x.value])) as Data, historyText: history.text, history: history.value, version: hash.digest('hex').slice(0, 10) };
}

const need = (args: Args, ...keys: (keyof Args)[]) => {
  for (const k of keys) if (typeof args[k] !== 'string' || !args[k]) throw new Error(`falta ${k}`);
};
const editsIn = ({ changes }: Args): Edit[] => {
  if (!Array.isArray(changes) || !changes.length || changes.some((c) => typeof c?.file !== 'string' || typeof c.field !== 'string' || !['number', 'string'].includes(typeof c.value)))
    throw new Error('changes: uma lista com { file, field, value }');
  return changes.map(({ file, field, value }) => ({ file, field, value }));
};

async function numbers(disk: Disk, published: Published | null) {
  const { changeRow, labShots } = await game();
  const list = FILES.flatMap((file) => limitsOf(file).map(({ field, limit }) => {
    const now = valueAt(disk.data, file, field);
    const row = changeRow({ file, field, before: now, after: now });
    return { file, field, name: row.name, now, published: published && valueAt(published.data, file, field), limits: limit, onScreen: `${row.value} ${row.unit}`.trim() };
  }));
  return { version: disk.version, numbers: list, shots: labShots(disk.data.tables).map(({ id, group, name }) => ({ id, group, name })), history: disk.history };
}

async function play(data: Data, published: Published | null, shot: string | undefined, tried: boolean) {
  const { besideOf, differenceOf, labShots, playShot, verdict, verdictBeside } = await game();
  const shots = labShots(data.tables);
  const old = published && labShots(published.data.tables);
  if (shot !== undefined && !shots.some((s) => s.id === shot)) throw new Error(`shot: não existe "${shot}". As tacadas: ${shots.map((s) => s.id).join(', ')}`);
  const about = shots.map((s, i) => ({ s, i })).filter(({ s }) => shot === undefined || s.id === shot).map(({ s, i }) => {
    const played = playShot(s, data);
    const was = old && playShot(old[i], published.data);
    const { same, result } = was ? differenceOf(played, was) : { same: false, result: '' };
    const says = was ? verdictBeside(s, played, was).filter(Boolean).join(' ') : verdict(s, played);
    const line = { id: s.id, name: s.name, result: result || (!was ? 'sem comparação' : same ? 'igual' : 'para em outro lugar'), says };
    if (shot === undefined) return line;
    const beside = was && besideOf(played, was);
    const moments = played.moments.map((m, k) => ({ t: Number(m.t.toFixed(2)), what: m.all.length > 1 ? `${m.text}, ${m.all.length} vezes` : m.text, speed: Number(m.speed.toFixed(2)), published: beside?.[k] }));
    // the screen shows the numbers of the files, so there is no picture of numbers only tried
    return { ...line, duration: Number(played.duration.toFixed(2)), moments, ...(tried ? {} : { picture: `${IDE}?shot=${s.id}&t=${played.duration.toFixed(2)}` }) };
  });
  return {
    tried,
    fromPublished: published ? changesOf(published.data, data).map(({ file, field, before, after }) => ({ file, field, published: before, now: after })) : 'sem origin/main: não há com o que comparar',
    shots: about,
  };
}

// one writer at a time on this machine; the version tells the second one that the files moved
function locked<T>(dir: string, work: () => T): T {
  const lock = resolve(tmpdir(), `sinuca-lab-${createHash('sha1').update(dir.toLowerCase()).digest('hex').slice(0, 10)}.lock`);
  const take = () => closeSync(openSync(lock, 'wx'));
  try {
    take();
  } catch {
    // a write takes a few ms: a lock of 10 s ago is from a process that died
    if (Date.now() - (statSync(lock, { throwIfNoEntry: false })?.mtimeMs ?? 0) < 10_000) throw new Error('outro agente está gravando agora: leia os números e tente de novo');
    unlinkSync(lock);
    take();
  }
  try {
    return work();
  } finally {
    unlinkSync(lock);
  }
}

// all or nothing. The history goes first: the screen then never shows the new number as one that nobody explained
function save(dir: string, version: string, request: string, plan: (disk: Disk) => { edits: Edit[]; reason: string }): Data {
  return locked(dir, () => {
    const disk = readDisk(dir);
    if (disk.version !== version) throw new Error(`os arquivos mudaram desde a versão ${version}: leia os números de novo (numbers)`);
    const { edits, reason } = plan(disk);
    const next = edit(disk.texts, disk.data, edits);
    // the time of this computer, "2026-12-22T15:20"
    const date = new Date().toLocaleString('sv-SE').replace(' ', 'T').slice(0, 16);
    const entries = edits.map(({ file, field, value }): HistoryEntry => ({ date, file, field, before: valueAt(disk.data, file, field), after: value, request, reason }));
    const historyText = `${JSON.stringify([...entries, ...disk.history], null, 2)}\n`;
    parseHistory(historyText);
    const write = (texts: Texts, history: string) => {
      writeFileSync(resolve(dir, 'history.json'), history);
      for (const f of FILES) if (texts[f] !== disk.texts[f] || history === disk.historyText) writeFileSync(resolve(dir, `${f}.json`), texts[f]);
    };
    try {
      write(next.texts, historyText);
    } catch (e) {
      write(disk.texts, disk.historyText);
      throw e;
    }
    return next.data;
  });
}

async function saved(dir: string, data: Data, published: Published | null, edits: Edit[]) {
  return {
    version: readDisk(dir).version,
    ...(edits.some((e) => e.file === 'tables') ? { warning: 'Mudou a medida de uma mesa: nas partidas abertas, bolas guardadas perto da borda podem ficar fora dela. Cuide disso antes de publicar.' } : {}),
    ...(await play(data, published, undefined, false)),
  };
}

export async function run(tool: string, args: Args, dir = DIR, published: Published | null = readPublished()): Promise<object> {
  if (tool === 'interface') return CATALOG.map((e) => ({ ...e, ...(e.kind === 'piece' && { uses: usesOf(e.id).map((x) => x.id) }), address: addressOf(e.id) }));
  if (tool === 'numbers') return numbers(readDisk(dir), published);
  if (tool === 'play') {
    const disk = readDisk(dir);
    const tried = args.changes !== undefined;
    return play(tried ? edit(disk.texts, disk.data, editsIn(args)).data : disk.data, published, args.shot, tried);
  }
  if (tool === 'change') {
    need(args, 'version', 'request', 'reason');
    const edits = editsIn(args);
    return saved(dir, save(dir, args.version!, args.request!, () => ({ edits, reason: args.reason! })), published, edits);
  }
  if (tool === 'bring_back') {
    need(args, 'file', 'field', 'version', 'request');
    const { file, field, to } = args as Required<Args>;
    if (to !== 'before' && to !== 'published') throw new Error('to: "before" ou "published"');
    let edits: Edit[] = [];
    const data = save(dir, args.version!, args.request!, (disk) => {
      const now = valueAt(disk.data, file, field);
      if (to === 'published') {
        if (!published) throw new Error('sem origin/main: não sei o número publicado');
        edits = [{ file, field, value: valueAt(published.data, file, field) }];
        return { edits, reason: 'Volta ao número do jogo publicado.' };
      }
      const last = disk.history.find((h) => h.file === file && h.field === field);
      if (last?.after !== now) throw new Error(`${file}.json, ${field}: o histórico não diz o que era antes de ${JSON.stringify(now)}`);
      edits = [{ file, field, value: last.before }];
      return { edits, reason: 'Volta ao que era antes da última mudança.' };
    });
    return saved(dir, data, published, edits);
  }
  throw new Error(`${tool}: não existe. Use numbers, play, change, bring_back ou interface`);
}

if (import.meta.main) {
  const [tool = '', json = '{}'] = process.argv.slice(2);
  try {
    console.log(JSON.stringify(await run(tool, JSON.parse(json === '-' ? readFileSync(0, 'utf8') || '{}' : json)), null, 1));
  } catch (e) {
    console.log(JSON.stringify({ error: (e as Error).message }));
    process.exitCode = 1;
  }
}
